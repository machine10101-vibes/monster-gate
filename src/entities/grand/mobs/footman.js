import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon, spring } from '../../beastMoves.js';
import { fallApart } from '../../boneFall.js';
import { clock } from '../../elfRig.js';
import { keyedPose, placeOf, poseFighter } from '../../fighterMoves.js';
import { poseFoot } from '../../footfall.js';
import { layHand } from '../../handTo.js';
import { buildMan, drift, stance, swing } from '../../man.js';
import { monsterEvents } from '../../monsterDice.js';
import { FOOT_BONES, FOOT_U, JAW, SABRE, SALVER, TIPS, WICK, footmanForm } from '../footmanForm.js';

/**
 * How a Sangrave Footman goes about it (his body is src/entities/grand/footmanForm.js). Whatever he is doing he is carrying a full glass
 * on a salver, and it stays level: at his shoulder as he waits, high behind him as he fences, and he has not spilt any yet.
 *
 * He bows, and the cut comes out of the bow. He goes down in a lunge as long as he is, the salver up behind him. Or he carves; and
 * while he does that he looks the other way, for it is not a thing one watches. When nobody has come he bows to them all the same, looks for
 * himself in the flat of his sabre, has a look at what is in the glass, and puts his chin back, which has run. Struck down, his wig is off and his wick is
 * alight; he puts the salver on the floor first, and nothing is spilt; and then he goes out.
 *
 * (Where the salver is stands in what are his left arm's channels, lx, ly and lz: tens of units from between his feet. The arm goes to it.)
 */
const { atan2, cos, exp, max, min, PI, sin } = Math;
const U = FOOT_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** 0 to 1 and back once, over `long`, from `a`. */
const pulse = (u, a, long) => (u > a && u < a + long ? sin(((u - a) / long) * PI) : 0);

const CALM = stance({ lean: -0.03, twist: 0, turn: 0, crouch: 0.004, rx: 0.34, ry: -0.3, rz: 0.24, re: -1.36, rb: -1.66, ra: 0.04, rr: 0, lx: -1.12, ly: 4.42, lz: 0.62, le: -1, x0: 0.02, z0: 0, x1: -0.02, z1: 0.02 });
const UP = stance({ lean: 0.02, twist: -0.62, turn: -0.42, crouch: 0.09, rx: -1.02, ry: 0, rz: 0.1, re: -0.62, rb: -0.42, ra: 0.02, rr: 0, lx: -1.12, ly: 5.75, lz: -0.66, x0: -0.02, z0: -0.27, x1: 0, z1: 0.27 }, CALM);

/** His right arm, and what is in the hand of it: from how he stands to `to`, `k` of the way. */
const arm = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));
/** The sabre before his face; and his knuckles under his chin, with the blade past his ear. */
const GLASS = { rx: -0.1, ry: -0.88, rz: 0.86, re: -1.97, rb: -1.46, ra: 0.02 };
const KNUCKLES = { rx: -0.9, ry: -0.44, rz: -0.5, re: -2.1, rb: -1.73, ra: 0.79 };

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

/** To somebody who is not there: as low as one does for a duke. */
const bows = within(0.14, 0.32, 0.58, 0.78);
/** (With the salver out of the way of his shoulder, before and after.) */
const clear = within(0.08, 0.24, 0.74, 0.92);
/** The sabre up before his face, flat on. He leans one way and the other; and has a look at the back of it. */
const mirror = within(0.12, 0.26, 0.74, 0.86);
/** The salver round before his face. First a look to the one side and the other. */
const thirsts = within(0.26, 0.42, 0.6, 0.65);
/** His chin goes down and down; and he puts it back with the back of his hand. */
export const CHIN = { runs: [0.06, 0.4], hand: [0.4, 0.5], shut: [0.54, 0.58], back: [0.64, 0.76] };
const sags = (u) => ramp(...CHIN.runs, u) * (1 - ramp(...CHIN.shut, u));

export const FOOTMAN_KIND = {
  calm: CALM, up: UP, plain: ['side', 'lunge', 'overhead'],
  run: { lean: 0.16, twist: -0.1, turn: 0, crouch: 0.05, rx: 0.1, rz: 0.2, re: -1.5, rb: -1.35, lx: -1.06, ly: 4.6, lz: 0.5 },
  habits: [
    ({ into: u }) => { const k = bows(u); const out = clear(u); return { lean: lerp(CALM.lean, 1.02, k), tip: 0.42 * k, fwd: -0.1 * k, crouch: 0.05 * k, hx: 0.45 * k, z0: 0.16 * k, z1: -0.2 * k, lx: lerp(CALM.lx, -1.7, out), ly: lerp(CALM.ly, 3.7, k), lz: lerp(CALM.lz, 0.72, k), rx: lerp(CALM.rx, 0.75, k), rz: lerp(CALM.rz, 0.3, k), re: lerp(CALM.re, -1.7, k) }; },
    ({ into: u }) => { const k = mirror(u); const side = 0.3 * pulse(u, 0.3, 0.16) - 0.3 * pulse(u, 0.44, 0.16); const back = within(0.6, 0.65, 0.7, 0.74)(u); return { ...arm(GLASS, k), rr: 0.8 * k + 1.5 * back, hz: side, hx: 0.06 * k, hy: 0.1 * k - side * 0.7 + 0.3 * back, lean: CALM.lean + 0.06 * k, roll: 0.1 * back }; },
    ({ into: u }) => { const k = thirsts(u); const looks = 0.7 * pulse(u, 0.06, 0.1) - 0.7 * pulse(u, 0.16, 0.1); return { hy: looks - 0.12 * k, hx: 0.46 * k, lean: lerp(CALM.lean, 0.3, k), twist: 0.2 * k, lx: lerp(CALM.lx, -0.36, k), ly: lerp(CALM.ly, 4.24, k), lz: lerp(CALM.lz, 1.36, k) }; },
    ({ into: u }) => { const k = ramp(...CHIN.hand, u) * (1 - ramp(...CHIN.back, u)); const up = pulse(u, CHIN.shut[0] - 0.02, 0.1); return { ...arm(KNUCKLES, k), jaw: 0.5 * sags(u), hx: 0.12 * sags(u) - 0.2 * up }; },
  ],
  blows: {
    // He bows; and it comes up out of that, from his left hip to over his right shoulder.
    side: [
      stance({ lean: 1.16, tip: 0.42, twist: 0.1, turn: 0.1, crouch: 0.15, fwd: -0.08, rx: -0.72, ry: 0.5, rz: -0.42, re: -1.3, rb: -0.1, ra: -1.35, rr: -1.4, lx: -1.5, ly: 3.7, lz: 0.2, z0: 0.24, z1: -0.24, hx: 0.3 }, UP),
      stance({ lean: -0.02, twist: 0.5, turn: 0.2, crouch: 0.08, fwd: 0.06, rx: -1.9, ry: 0, rz: 0.72, re: -0.3, rb: -0.7, ra: 0.75, rr: -1.4, lx: -1.5, ly: 4.5, lz: 0.3, z0: 0.1, z1: 0.1, hx: -0.1 }, UP), { swing: 0.19, late: 0.03, past: 0.1, hold: 0.3, back: 0.5 },
    ],
    // As it is in the book.
    lunge: [
      stance({ lean: -0.06, twist: -0.5, turn: -0.4, crouch: 0.16, fwd: -0.18, rx: -0.51, ry: 0.28, rz: 0.05, re: -1.72, rb: -0.2, ra: 0.27, rr: 0, lx: -1.05, ly: 5.7, lz: -0.8, z0: -0.27, z1: 0.24 }, UP),
      stance({ lean: 0.34, tip: 0.16, twist: -0.95, turn: -0.6, crouch: 0.34, fwd: 0.21, rx: -1.98, ry: 0.25, rz: 0.61, re: -0.25, rb: -0.45, ra: 0.8, rr: 0, lx: -0.9, ly: 5, lz: -1, z0: -0.56, z1: 0.68, hx: 0 }, UP), { swing: 0.13, late: 0.01, past: 0.05, hold: 0.34, back: 0.5 },
    ],
    // He carves, and looks at the wall.
    overhead: [
      stance({ lean: -0.14, twist: 0.4, turn: 0.2, crouch: 0.02, rx: -2.55, ry: 0, rz: 0.2, re: -1.2, rb: -2.5, ra: 0.1, rr: 0, lx: -1.5, ly: 4.6, lz: 0.1, z0: 0.2, z1: -0.2, hy: 0.2, hx: -0.12 }, UP),
      stance({ lean: 0.4, tip: 0.14, twist: -0.6, turn: -0.3, crouch: 0.2, fwd: 0.08, rx: -1.0, ry: 0, rz: -0.06, re: -0.24, rb: 0.36, ra: 0, rr: 0, lx: -1.3, ly: 4.6, lz: -0.5, z0: -0.2, z1: 0.36, hy: 0.95, hx: -0.16, hz: -0.08 }, UP), { swing: 0.17, late: 0.03, past: 0.05, hold: 0.36, back: 0.5 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.3, turn: 0.12, crouch: 0.12, rx: -0.5, rz: 0.7, re: -1.1, rb: -1.1, ra: 0.5, lx: -1.2, ly: 4.4, lz: 0.5, z0: 0.16, z1: -0.32, hx: 0.2, hy: 0.3, jaw: 0.4 }, CALM),
  // He does not breathe; he only burns.
  beat: { breaths: 0, every: 7.6, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const B = houseOf(m);
    B.up = m.man?.up || 0;
    const sp = m.fighting.sp;
    serves(m, dt, C, sp.lx, sp.ly, sp.lz);
    hangs(m, dt, C, s);
    hems(m);
    burns(m, dt, C, s, wind);
    sheds(m, C, s, blow);
  },
  fall: { way: -1, flat: 0.165, first: 1.3, knees: 0.3, down: 2.06, gone: 3.1, drop: { from: 0.26, to: [1.15, 0.5], turn: 0.7, over: PI / 2 }, settle: (m, dt, u, over) => sinks(m, dt, over), pose: (over) => ({ by: 0, armR: [lerp(-0.9, 0.02, over), 0, lerp(0.7, 1.2, over)], armL: [lerp(-1.2, 0.02, over), 0, -lerp(0.7, 1, over)] }) },
  sees: (m, dt, u, side) => setsDown(m, dt, u, side),
  fallen: (m, dt, u, D) => goesOut(m, dt, u, D),
};
/** What he keeps from one frame to the next. */
const houseOf = (m) => (m.house ||= { up: 0, tip: { x: { x: 0, v: 0 }, z: { x: 0, v: 0 } }, wet: { x: { x: 0, v: 0 }, z: { x: 0, v: 0 } }, wig: { x: 0, v: 0 }, lean: { x: { x: 0, v: 0 }, z: { x: 0, v: 0 } }, lit: 0.9, at: new Vector3() });

const _a = new Vector3();
const _b = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const REACH = (FOOT_BONES.arm + FOOT_BONES.wrist) * 0.98 * U;

/* ------------------------------ the salver ------------------------------ */

/** Puts the salver at (x, y, z), in tens of units from between his feet, and his hand under it. */
function serves(m, dt, C, x, y, z) {
  const B = houseOf(m);
  const { salver } = m.model.parts;
  const hurt = clamp(C.hk || 0, 0, 1);
  B.at.set(x, y, z).multiplyScalar(10 * U);
  // It goes down a very little under each step, and that is all.
  B.at.y -= 0.12 * U * C.pace * (1 - cos(2 * C.a));
  // No further off than he can reach.
  const over = holds(m, 0) - REACH;
  if (over > 0) B.at.addScaledVector(_w.normalize(), -over);
  holds(m, 1);
  salver.position.copy(B.at);
  // Struck, it tips, and he has it again.
  if (hurt > (B.was || 0) + 0.2) { B.tip.x.v += 3.4; B.tip.z.v -= 2.6; }
  B.was = hurt;
  salver.rotation.set(clamp(spring(B.tip.x, 0, 150, 11, dt), -0.3, 0.3), 0, clamp(spring(B.tip.z, 0, 150, 11, dt), -0.3, 0.3));
  slops(m, dt, C, hurt);
}
const _v = new Vector3();
const _w = new Vector3();
/** His hand under the middle of it, `k` of the way there; near the floor he has it by the rim. How far off that is from his shoulder. */
function holds(m, k) {
  const { parts: p, root } = m.model;
  const { at } = houseOf(m);
  const low = 1 - ramp(2.4, 7, at.y / U);
  placeOf(p.armL, root, _m);
  _b.setFromMatrixPosition(_m);
  // The way his fingers point: from his shoulder to it, and a little to his left.
  _d.set(at.x - _b.x - 2 * U, 0, at.z - _b.z + 0.5 * U).normalize();
  _p.set(0, 1, 0);
  // (To his wrist: under the middle of it, or behind the rim.)
  _w.copy(at).addScaledVector(_d, -(TIPS.along + low * (SALVER.r - 0.6)) * U).y += lerp(-TIPS.up, 1.3, low) * U;
  if (k > 0) layHand(m, 'L', _a.copy(_w).addScaledVector(_d, TIPS.along * U), _d, _p, k, TIPS.along * U, 0.4);
  return _w.sub(_b).length();
}
/** However he leans as he goes, it is level: this is done once he is where he is to be. */
function levels(m) {
  const { parts: { salver }, root } = m.model;
  if (salver.parent !== root) return;
  _v.set(0, 1, 0).applyQuaternion(_q.copy(root.quaternion).invert());
  salver.quaternion.premultiply(_q.setFromUnitVectors(UP_Y, _v));
}
const UP_Y = new Vector3(0, 1, 0);
/** What is in the glass goes from side to side as he starts and stops; the flame leans as he goes. */
function slops(m, dt, C, hurt = 0) {
  const B = houseOf(m);
  const p = m.model.parts;
  const [c, s] = [cos(m.yaw || 0), sin(m.yaw || 0)];
  const [vx, vz] = [(m.avx || 0) * c - (m.avz || 0) * s, (m.avx || 0) * s + (m.avz || 0) * c];
  const [ax, az] = [vx - (B.vx ?? vx), vz - (B.vz ?? vz)];
  [B.vx, B.vz] = [vx, vz];
  if (dt > 0) { B.wet.x.v -= clamp(az * 5, -3, 3); B.wet.z.v += clamp(ax * 5, -3, 3); }
  if (hurt > 0.9) B.wet.x.v += 0.8;
  const step = 0.05 * C.pace * sin(C.a);
  p.blood.rotation.set(clamp(spring(B.wet.x, step, 190, 5, dt), -0.34, 0.34), 0, clamp(spring(B.wet.z, 0, 190, 5, dt), -0.34, 0.34));
  const t = clock(m);
  p.flame.rotation.set(clamp(spring(B.lean.x, -0.16 * vz, 90, 8, dt), -0.9, 0.9) + 0.05 * sin(t * 9.3), 0, clamp(spring(B.lean.z, 0.16 * vx, 90, 8, dt), -0.9, 0.9) + 0.06 * sin(t * 7.1 + 1));
  p.flame.scale.setScalar((0.9 + 0.12 * sin(t * 11.7) * sin(t * 5.3) + 0.1 * B.up) * (1 - 0.35 * hurt) * (1 - (B.snuffed || 0)) + 1e-3);
}

/* ------------------------------ the rest of what hangs on him ------------------------------ */

function hangs(m, dt, C, s) {
  const p = m.model.parts;
  const B = houseOf(m);
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  const head = p.head.rotation.x + p.body.rotation.x + p.hip.rotation.x;
  swing(m, 'bag', p.bag, dt, { x: clamp(0.1 + fb - head, -0.5, 1.1), z: lr - p.head.rotation.z, stiff: 60, damp: 5 });
  // The tassel of his sabre hangs straight down, whichever way that is.
  placeOf(p.hand, m.model.root, _m);
  _v.set(0, -1, 0).applyQuaternion(_q.setFromRotationMatrix(_m.extractRotation(_m)).invert());
  swing(m, 'tassel', p.tassel, dt, { x: clamp(atan2(-_v.z, -_v.y), -2.2, 2.2) + fb * 0.6, z: clamp(Math.asin(clamp(_v.x, -1, 1)), -1.2, 1.2) + lr, stiff: 80, damp: 5 });
  // Struck, his wig jumps, and one sees what is under it.
  const hurt = clamp(C.hk || 0, 0, 1);
  const up = clamp(spring(B.wig, 1.5 * smooth(hurt), 320, 17, dt), 0, 2);
  p.wig.position.y = up * U;
  p.wig.rotation.set(-0.12 * up, 0, 0.1 * up);
}
/** The skirts of his coat are as long as there is room for over the floor; and lie flat under him, when he does. */
function hems(m, over = 0) {
  const { fighter: F, parts: p } = m.model;
  p.skirts.scale.set(1, lerp(clamp((F.base.position.y / U - 0.5) / 22.5, 0.4, 1), 1, over), lerp(1, 0.56, over));
}
/** The light in his head: it is a candle's, and it goes up as he means something by it. */
function burns(m, dt, C, s, wind) {
  const B = houseOf(m);
  const t = clock(m);
  const coil = s == null ? 0 : s < 0 ? ramp(-wind, -0.08, s) : 1 - ramp(0, 0.35, s);
  const own = 0.86 + 0.1 * sin(t * 8.3) * sin(t * 3.1 + 1) + 0.05 * sin(t * 19);
  B.lit = lerp(B.lit, own + 0.14 * B.up + 0.45 * coil - 0.4 * clamp(C.hk || 0, 0, 1), soon(dt, 20));
  m.model.fire.color.setScalar(max(0.03, B.lit));
}

const DROPS = [0xd01c34, 0x8c0a20, 0xff6a70];
const SMOKE = [0x8a8494, 0xb8b2c0, 0x5c5868];
function sheds(m, C, s, blow) {
  const g = m.game;
  if (!g?.fx) return;
  const p = m.model.parts;
  // Very nearly.
  for (const { R } of monsterEvents(m, 'slops', 26, (C.hk || 0) > 0.55)) { p.blood.getWorldPosition(_v); g.fx.emit?.(_v.x, _v.y, _v.z, (R() - 0.5) * 1.2, 1.4 + R(), (R() - 0.5) * 1.2, DROPS[(R() * 3) | 0], 0.045, 0.45, 9); }
  if (s == null) { m.struckAt = null; return; }
  if (s < 0.01 || s > 0.3 || m.struckAt === m.stateN) return;
  m.struckAt = m.stateN;
  p.hand.localToWorld(_v.set(0, (SABRE.point - 1) * U, 0));
  g.fx.burst?.(_v.x, max(_v.y, m.y + 0.1), _v.z, [0xf8faff, 0xccd4e4, 0xd01c34], blow === 'lunge' ? 8 : 12, 2.6, 0.06, 0.35);
}

/* ------------------------------ his end ------------------------------ */

/** By seconds since: his wig is off; the salver is down, and he lets go of it; he is on his back; he goes out; and so does the other candle. */
export const END = { wig: 0.07, down: 0.86, lets: [0.94, 1.24], out: [2.3, 2.56], snuffed: [2.72, 2.84] };
const HIT = stance({ lean: -0.26, twist: 0.35, turn: 0.1, crouch: 0.1, rx: -0.6, rz: 0.8, re: -0.7, rb: -0.9, ra: 0.6, lx: -1.25, ly: 4.5, lz: 0.5, z0: 0.12, z1: -0.24, hx: 0.3, jaw: 0.45 }, CALM);
const KNEEL = stance({ lean: 1, tip: 0.4, twist: 0.2, turn: 0.2, roll: 0.24, crouch: 0.48, fwd: 0.02, rx: 0.3, rz: 0.34, re: -0.7, rb: 0, lx: -1.6, ly: 0.09, lz: 1.1, z0: 0.24, z1: -0.42, hx: 0.24, hy: -0.35, jaw: 0.3 }, CALM);
const DONE = stance({ lean: 0.02, twist: 0, crouch: 0.48, fwd: -0.04, rx: 0.1, rz: 0.24, re: -0.5, rb: 0, lx: -1.6, ly: 0.09, lz: 1.1, z0: 0.24, z1: -0.42, hx: -0.16, hy: 0, jaw: 0.36 }, CALM);
const LAST = [[0, null, 'io'], [0.14, HIT, 'out'], [0.3, HIT, 'io'], [END.down, KNEEL, 'io'], [END.down + 0.1, KNEEL, 'io'], [1.3, DONE, 'io']];
function setsDown(m, dt, u) {
  const B = houseOf(m);
  const stand = (B.stood ||= { ...m.fighting?.sp || CALM });
  // What the last blow did to him is over as he goes down.
  const { root } = m.model;
  root.rotation.x *= max(0, 1 - dt * 12);
  root.rotation.z *= max(0, 1 - dt * 12);
  const T = keyedPose(LAST, stand, u, 0.55, 0.55);
  const C = poseFighter(m, dt, T, { t: m.t, rate: 60, calm: 0, breaths: 0 });
  C.hk = 0;
  hems(m);
  const { salver, armL, elbowL, handL } = m.model.parts;
  if (!B.stands) { serves(m, dt, C, T.lx, T.ly, T.lz); levels(m); }
  // It stands on the floor of itself now, wherever he goes; and he lets go of it as he gets up.
  if (u > END.down + 0.04 && !B.stands) {
    B.stands = true;
    m.obj.attach(salver);
    salver.rotation.set(0, 0, 0);
    // (Clear of the flagstones, which are drawn a little over the ground he walks on.)
    salver.getWorldPosition(_v);
    const ground = m.game?.world?.heightAt?.(_v.x, _v.z);
    salver.position.y = (Number.isFinite(ground) ? clamp(ground - m.y, -0.2, 0.2) : 0) / m.obj.scale.y + 0.6 * U;
  }
  if (B.stands) {
    armL.rotation.set(-0.62, 0, -0.24);
    elbowL.rotation.set(-0.95, 0, 0);
    handL.rotation.set(0.2, 0, 0);
    holds(m, 1 - ramp(...END.lets, u));
    slops(m, dt, C);
  }
  return { over: 0, give: 0, limp: 0 };
}
const TOES = 0.95;
/** How his legs lie, by hip and knee. */
const LIES = [[0.09, 0.04], [-0.36, 0.95]];
/** He is on his knees already as he goes over; and he lies flat on his back, clear of what he has put down. */
function sinks(m, dt, over) {
  const { fighter: F, root } = m.model;
  root.rotation.z *= 0.2;
  F.base.rotation.y *= 0.4;
  root.position.x = 0.12 * over;
  F.base.position.y = min(F.base.position.y, F.at.y - KNEEL.crouch * F.H * (1 - over));
  // The one foot is before him, and he is on the other knee, with the toes of it under him; and as he goes back it comes out from there.
  if (over < 0.55) {
    root.updateMatrix();
    _m.copy(root.matrix).invert();
    const comes = ramp(0.04, 0.5, over);
    for (const i of [0, 1]) {
      const { rest } = m.model.walk.legs[i];
      const tip = i ? TOES * (1 - comes) : 0;
      _v.set(rest.x + root.position.x, rest.y + (5.9 * sin(tip) + 2.4 * cos(tip) - 2.4) * U + 0.1 * F.H * i * sin(comes * PI), rest.z + (i ? lerp(KNEEL.z1, 0.1, comes) : KNEEL.z0) * F.H).applyMatrix4(_m).sub(rest);
      poseFoot(m.model, i, _v.x, _v.y, _v.z, tip - root.rotation.x);
    }
  }
  const lies = ramp(0.6, 1, over);
  LIES.forEach(([hip, knee], i) => { const L = m.model.walk.legs[i]; L.hip.rotation.x = lerp(L.hip.rotation.x, hip, lies); L.knee.rotation.x = lerp(L.knee.rotation.x, knee, lies); });
  hems(m, over);
}
function goesOut(m, dt, u, { over = 0 } = {}) {
  const { parts: p } = m.model;
  const B = houseOf(m);
  const g = m.game;
  const side = m.deadSide || 1;
  const once = (key, when) => u >= when && !B[key] && (B[key] = true);
  if (B.stands && u >= FOOTMAN_KIND.fall.first) { B.snuffed = ramp(...END.snuffed, u); slops(m, dt, { a: 0, pace: 0 }); }
  /* His wig comes off, and there it is. */
  const lit = ramp(END.wig, END.wig + 0.12, u) * (1 - ramp(...END.out, u));
  const t = clock(m);
  p.wick.visible = lit > 0.01;
  p.wick.scale.setScalar(max(1e-3, lit * (1 + 0.5 * exp(-(u - END.wig) * 4) + 0.12 * sin(t * 13) * sin(t * 6.1)) * lerp(1, 0.62, over)));
  // A flame goes up, whichever way he lies.
  placeOf(p.head, m.obj, _m);
  p.wick.quaternion.setFromRotationMatrix(_m.extractRotation(_m)).invert();
  m.model.fire.color.setScalar(max(0.02, lerp(B.lit * (1 + 0.1 * sin(t * 17)), 0, ramp(...END.out, u))));
  p.jaw.rotation.x = max(p.jaw.rotation.x, 0.3 * ramp(1.3, 1.8, u));
  p.bag.rotation.x += (lerp(0.2, 2, ramp(0.5, 0.9, u)) - p.bag.rotation.x) * soon(dt, 9);
  p.tassel.rotation.x += (0 - p.tassel.rotation.x) * soon(dt, 6);
  m.obj.updateMatrixWorld(true);
  fallApart(m, u, (B.falls ||= [{ o: p.wig, soft: [p.bag], at: END.wig, v: [1.9 * side, 1.9, -0.5], spin: [-4, 0, -5 * side], lie: 'top', big: true, bounce: 0.2 }]));
  if (!g?.fx) return;
  if (once('put', END.down)) { p.salver.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 5, 0.8, 0xb8b2c0); }
  for (const { R } of monsterEvents(m, 'smokes', 30, u > END.out[0] + 0.1 && u < END.out[1] + 0.7)) { p.wick.getWorldPosition(_v); g.fx.emit?.(_v.x, _v.y, _v.z, (R() - 0.5) * 0.3, 0.8 + R() * 0.6, (R() - 0.5) * 0.3, SMOKE[(R() * 3) | 0], 0.09 + R() * 0.05, 1.1, -0.4); }
}

/* ------------------------------ put together ------------------------------ */

const LOOK = {
  unit: U, bones: FOOT_BONES, burns: true, kind: FOOTMAN_KIND, held: 'sabre', skirts: 'skirts', skirtTop: -1.5, jaw: JAW,
  weapon: { grip: -0.05 }, gait: { stride: 0.94, lift: 0.12, wide: 0.01 },
  extra(p, hang) {
    p.wig = hang(p.head, [0, 0, 0], 'wig');
    p.bag = hang(p.wig, [0, 0.2, -5], 'bag');
    p.wick = hang(p.head, [WICK[0], WICK[1], WICK[2]], 'flame');
    p.tassel = hang(p.hand, [0, -2.2, 2.4], 'tassel');
    p.salver = hang(p.hip.parent, [CALM.lx * 10, CALM.ly * 10, CALM.lz * 10], 'salver');
    p.blood = hang(p.salver, [SALVER.glass[0], SALVER.full - 0.1, SALVER.glass[2]], 'blood');
    p.flame = hang(p.salver, SALVER.flame, 'flame');
  },
};
export function buildPaleFootman() {
  const model = buildMan(footmanForm(), LOOK);
  const { parts: p, fire } = model;
  fire.toneMapped = false;
  p.wick.visible = false;
  const { settle } = model;
  model.settle = (m, dt) => { settle?.(m, dt); if (!m.dead) levels(m); };
  // For a picture of him as he is built: at his post, with the salver at his shoulder.
  const still = { model, obj: model.root, yaw: 0, avx: 0, avz: 0, phase: 0, t: 0, fighting: { sp: CALM } };
  serves(still, 0, { hk: 0, pace: 0, a: 0 }, CALM.lx, CALM.ly, CALM.lz);
  model.parts.salver.rotation.set(0, 0, 0);
  p.blood.rotation.set(0, 0, 0);
  p.flame.rotation.set(0, 0, 0);
  p.flame.scale.setScalar(1);
  return model;
}
