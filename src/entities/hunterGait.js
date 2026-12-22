/**
 * The hunter's walk and run, shared by the local hunter and other players.
 *
 * One cycle is two steps. Each leg plants (stance) and swings; a walk keeps a
 * foot on the ground for most of the cycle, a run for less than half. Angles
 * follow the rig: a negative hip angle reaches forward, a positive knee bends.
 */
import { smooth01 } from '../engine/motion.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const frac = (x) => x - Math.floor(x);

const runOf = (move) => smooth01((move - 0.15) / 0.55);

/**
 * Cycle radians per unit travelled. Strides lengthen with speed, so a walk
 * takes more steps over the same ground; matched to the leg's sweep, this
 * keeps the planted foot from sliding.
 */
export const gaitRate = (move) => mix(5.5, 3.2, runOf(move));

const LEG = { along: 0, drive: 0, knee: 0 };

/** One leg at phase p of a forward stride: the thigh's sweep, its extra lift in the swing, and the knee. */
function stridePose(p, stance, run, amount, out) {
  const forward = mix(0.46, 0.6, run) * amount;
  const back = mix(0.42, 0.58, run) * amount;
  if (p < stance) {
    // Planted: the foot travels back under the body at ground speed, the knee giving as it takes the weight.
    const u = p / stance;
    out.along = mix(-forward, back, u);
    out.drive = 0;
    const load = Math.sin(Math.PI * Math.min(1, u / 0.5)) * mix(0.24, 0.42, run);
    const push = smooth01((u - 0.72) / 0.28) * mix(0.4, 0.55, run);
    out.knee = 0.1 + (load + push) * amount;
  } else {
    // Swinging: the knee folds, the thigh drives forward and up with it, the shin reaches for the ground.
    const u = (p - stance) / (1 - stance);
    const reach = -forward * (1 + 0.16 * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.5) / 0.5))));
    // The thigh lifts once it has passed the planted leg, holds up through the late swing, and settles for the strike.
    out.drive = smooth01((u - 0.22) / 0.45) * (1 - smooth01((u - 0.72) / 0.28)) * mix(0.18, 0.55, run) * amount;
    out.along = mix(back, reach, smooth01(u));
    const fold = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 1.3) * mix(0.75, 1.3, run);
    out.knee = 0.1 + (mix(0.4, 0.55, run) * (1 - u) * (1 - u) + fold) * amount;
  }
  return out;
}

function leg(p, run, amount, out, side, ahead, across) {
  const stance = mix(0.6, 0.36, run);
  const f = stridePose(p, stance, run, amount, LEG);
  const { along, drive, knee } = f;
  // The foot sweeps along the way the hunter travels: ahead, back or across under the body. A thigh only ever lifts forward.
  const on = Math.max(0, ahead);
  let hip = along * on - drive * (0.35 + 0.65 * Math.abs(ahead));
  let bend = knee;
  if (ahead < 0) {
    // Backing off is the same stride run the other way: the foot reaches back, lands on its ball and is left in front.
    const b = stridePose(frac(stance - p), stance, run, amount, LEG);
    const w = Math.min(1, -ahead);
    hip = b.along * w - mix(drive * 0.35, b.drive, w);
    bend = mix(knee, b.knee, w);
  }
  out['leg' + side] = hip;
  out['knee' + side] = bend;
  out['leg' + side + 'z'] = -along * across * 0.85;
}

const OUT = {};

/**
 * @param cycle  gait phase in radians
 * @param move   0 standing, about 0.5 walking, 1 running
 * @param ahead  travel along the way the hips face: 1 forward, -1 backing away
 * @param across travel to the side the hips' x axis points: 1 or -1 is a pure sidestep
 */
export function gait(cycle, move, out = OUT, ahead = 1, across = 0) {
  const amount = Math.min(1, move * 3.4);
  const run = runOf(move);
  const p = frac(cycle / TAU);
  // The left foot strikes at three quarters of the cycle, the right half a cycle later.
  leg(frac(p - 0.75), run, amount, out, 'L', ahead, across);
  leg(frac(p - 0.25), run, amount, out, 'R', ahead, across);
  const side = -Math.cos(cycle); // +1 while the left leg swings past
  // Arms answer the legs a moment late.
  out.arm = Math.sin(cycle - 0.3) * amount;
  out.run = run;
  out.amount = amount;
  // The pelvis turns with the stride, drops toward the swinging leg and rides over the planted one.
  out.pelvisYaw = -Math.sin(cycle) * mix(0.07, 0.11, run) * amount;
  out.pelvisList = side * mix(0.05, 0.03, run) * amount;
  out.sway = side * mix(0.02, 0.008, run) * amount;
  // A run leaves the ground between steps.
  out.flight = Math.pow(Math.abs(Math.sin(cycle)), 3) * 0.035 * run * amount;
  return out;
}

/** The furthest the hips turn off the facing to stride toward the way travelled. */
const HIP_TURN = 0.55;

/**
 * Which way the legs work while the hunter faces one way and travels another (keeping an aim on a foe): the hips turn
 * part of the way toward the travel, or away from it when backing off, and the feet do the rest.
 * `way` = { ahead, across, back, turn } is kept by the caller; vx, vz are the travel in the hunter's own frame.
 */
export function steerLegs(way, vx, vz, dt) {
  const speed = Math.hypot(vx, vz);
  const moving = speed > 0.35;
  const k = Math.min(1, dt * 13);
  way.ahead += ((moving ? vz / speed : 1) - way.ahead) * k;
  way.across += ((moving ? vx / speed : 0) - way.across) * k;
  const angle = Math.atan2(way.across, way.ahead);
  // Backing off begins well behind the shoulder and ends well in front of it, so a sidestep never flips between the two.
  if (Math.abs(angle) > 1.9) way.back = true;
  else if (Math.abs(angle) < 1.25) way.back = false;
  const off = way.back ? angle - Math.sign(angle) * Math.PI : angle;
  way.turn += ((moving ? off * HIP_TURN : 0) - way.turn) * Math.min(1, dt * 10);
  return way;
}
