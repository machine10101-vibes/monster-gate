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

function leg(p, run, amount, out, side) {
  const stance = mix(0.6, 0.36, run);
  const forward = mix(0.46, 0.6, run) * amount;
  const back = mix(0.42, 0.58, run) * amount;
  let hip;
  let knee;
  if (p < stance) {
    // Planted: the foot travels back under the body at ground speed, the knee giving as it takes the weight.
    const u = p / stance;
    hip = mix(-forward, back, u);
    const load = Math.sin(Math.PI * Math.min(1, u / 0.5)) * mix(0.24, 0.42, run);
    const push = smooth01((u - 0.72) / 0.28) * mix(0.4, 0.55, run);
    knee = 0.1 + (load + push) * amount;
  } else {
    // Swinging: the knee folds, the thigh drives forward and up with it, the shin reaches for the ground.
    const u = (p - stance) / (1 - stance);
    const reach = -forward * (1 + 0.16 * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.5) / 0.5))));
    // The thigh lifts once it has passed the planted leg, holds up through the late swing, and settles for the strike.
    const drive = smooth01((u - 0.22) / 0.45) * (1 - smooth01((u - 0.72) / 0.28)) * mix(0.18, 0.55, run) * amount;
    hip = mix(back, reach, smooth01(u)) - drive;
    const fold = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 1.3) * mix(0.75, 1.3, run);
    knee = 0.1 + (mix(0.4, 0.55, run) * (1 - u) * (1 - u) + fold) * amount;
  }
  out['leg' + side] = hip;
  out['knee' + side] = knee;
}

const OUT = {};

/**
 * @param cycle  gait phase in radians
 * @param move   0 standing, about 0.5 walking, 1 running
 */
export function gait(cycle, move, out = OUT) {
  const amount = Math.min(1, move * 3.4);
  const run = runOf(move);
  const p = frac(cycle / TAU);
  // The left foot strikes at three quarters of the cycle, the right half a cycle later.
  leg(frac(p - 0.75), run, amount, out, 'L');
  leg(frac(p - 0.25), run, amount, out, 'R');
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
