import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { placeOf, poseFighter } from '../fighterMoves.js';
import { buildMan, poseMan, stance } from '../man.js';
import { mix } from '../tornBlock.js';
import { ANVIL, BANG_BONES as B, BANG_U, BIT, FIRE, GAUGE, HANDLE, HAT, LEVERS, MORTARS, PAINTS, PILOT, SMALL, STACKS, bangbottleForm } from './bangbottleForm.js';
import { along } from './fighterBody.js';
import { HEAD } from './squibPaint.js';

/**
 * How Grand Fusemaster Bangbottle goes about it (his suit is src/entities/grand/bangbottleForm.js; what it does to the hall is src/entities/grand/bosses/bangbottle.js).
 *
 * He works it with two levers, and what he does with them it does a moment later. The fist goes up, and sticks half way, and he hits it, and it goes the rest, and comes
 * down, and the arm of it is longer than it was. The drill comes forward and the rest follows. It folds its arms and the gauge goes past the red, and he gets his head down,
 * and it lets go of all of it at once. It gets down on its fists, and the four on its back play a tune, and he conducts. And there is the big red handle.
 *
 * Left alone he taps the gauge, which has stuck; waves to you with it, and it stops in the middle, and he sees to that; and lifts his hat, and lets the steam out. Struck down, it
 * sits, and its arms come down, and the fire goes out; and he takes off his hat to the last white rocket, and holds it where a hat is held.
 *
 * (Its fists go to places, in units from between its feet: p the right one, q the left.)
 */
const { abs, acos, cos, max, min, PI, sin } = Math;
const U = BANG_U;
const TAU = PI * 2;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how it stands, and where its fists are ------------------------------------------------------------ */

const CALM = stance({ lean: 0.03, twist: 0, turn: 0, crouch: 0.03, x0: -0.07, z0: 0.05, x1: 0.07, z1: -0.03 });
const UP = stance({ lean: 0.1, twist: 0.12, turn: 0.06, crouch: 0.09, x0: -0.1, z0: 0.14, x1: 0.1, z1: -0.12 }, CALM);
const STRUCK = stance({ lean: -0.16, twist: 0.2, turn: 0.1, roll: 0.07, crouch: 0.1, z0: 0.08, z1: -0.28, hx: -0.2, hz: 0.2, jaw: 0.5 }, UP);
const COCKS = stance({ lean: -0.12, twist: 0.7, turn: 0.28, crouch: 0.07, z0: 0.24, z1: -0.24, hx: 0.06 }, UP);
const POUNDS = stance({ lean: 0.62, tip: 0.1, twist: -0.5, turn: -0.2, crouch: 0.3, fwd: 0.06, z0: 0.34, z1: -0.3, hx: -0.3, jaw: 0.5 }, UP);
const AIMS = stance({ lean: 0.24, twist: -0.66, turn: -0.3, crouch: 0.22, fwd: -0.08, z0: -0.3, z1: 0.3, hx: 0, hy: 0.5 }, UP);
const DRILLS = stance({ lean: 0.5, tip: 0.1, twist: 0.5, turn: 0.2, crouch: 0.15, fwd: 0.1, z0: 0.3, z1: -0.4, hx: -0.2, hy: -0.4, jaw: 0.6 }, UP);
const FOLDS = stance({ lean: 0.3, twist: 0, turn: 0, crouch: 0.34, x0: -0.14, z0: 0.06, x1: 0.14, z1: -0.02, hx: 0.3 }, UP);
const VENTS = stance({ lean: -0.16, crouch: 0.02, hx: 0.3, jaw: 0.3 }, FOLDS);
const GUNS = stance({ lean: 0.78, tip: 0.1, twist: 0, turn: 0, crouch: 0.34, fwd: -0.06, x0: -0.16, z0: 0.02, x1: 0.16, z1: -0.12, hx: -0.5 }, UP);
const PULLS = stance({ lean: -0.04, twist: 0, turn: 0, crouch: 0.1, x0: -0.16, z0: 0.06, x1: 0.16, z1: -0.04, hx: 0, hy: -0.5 }, UP);
const ALL = stance({ lean: -0.02, crouch: 0.17, hx: -0.3, hy: 0, jaw: 0.7 }, PULLS);

/**
 * And what is no man's. p, q: the fists; `ex`, `el`: how far each has been let out on its rod. `turn2`: how far round the top of it has gone; `bit`: and the drill. `door`: how far open the furnace is;
 * `press`: what the gauge says, 1 the last of the white; `jolt`: how it shakes; `caps`: how high the lids are; `slides`: it goes on its heels. And his: `duck`: how far down inside he is; `tap`, `beats`, `grabs`,
 * `hat`, `airs`: which his hands are about; `red`: how far the handle is over.
 */
const REST = { px: 19, py: 19.4, pz: 9, ex: 0, qx: -19.4, qy: 23, qz: 9, el: 0, turn2: 0, bit: 0, door: 0, press: 0.4, jolt: 0, caps: 0, slides: 0, lit: 0, duck: 0, tap: 0, beats: 0, grabs: 0, hat: 0, airs: 0, red: 0 };
const READY = { ...REST, px: 20.5, py: 25, pz: 12, qx: -18, qy: 25.6, qz: 13, press: 0.55 };
const hi = { door: 0.5, press: 0.9, lit: 0.5 };
/** When each of the four goes, by the seconds from the blow. */
export const SONG = [-0.7, -0.57, -0.44, -0.31];
/** Where it sticks; and when he hits it. */
export const STICKS = [-0.86, -0.6];
export const MOVES = {
  kettlefist: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.86, COCKS], [-0.14, COCKS], [0, POUNDS, 'in'], [0.34, POUNDS], [0.95, null]],
    more: [[-1.2, null], [-0.9, { px: 25, py: 40, pz: -2, qx: -18, qy: 27, qz: 14, ...hi }], [-0.84, { px: 25, py: 37, pz: -1, qx: -18, qy: 27, qz: 14, ...hi, jolt: 1, beats: 0.4 }, 'out'], [-0.6, { px: 25, py: 37, pz: -1, qx: -18, qy: 27, qz: 14, ...hi, jolt: 1, beats: 1 }], [-0.42, { px: 17, py: 56, pz: -7, qx: -20, qy: 27, qz: 12, door: 1, press: 1.1, lit: 1 }, 'out'], [-0.1, { px: 17, py: 56, pz: -9, qx: -20, qy: 27, qz: 12, door: 1, press: 1.1, lit: 1 }], [0, { px: 5, py: 7, pz: 27, ex: 10, qx: -25, qy: 26, qz: 0, door: 0.3, press: 0.7, lit: 1, jolt: 1 }, 'in'], [0.34, { px: 5, py: 7, pz: 27, ex: 10, qx: -25, qy: 26, qz: 0, press: 0.4 }], [0.6, { px: 12, py: 16, pz: 24, ex: 4, qx: -20, qy: 26, qz: 8 }], [0.95, null]],
  },
  drillrush: {
    wind: 1.25,
    rows: [[-1.25, null], [-0.8, AIMS], [-0.1, AIMS], [0.02, DRILLS, 'in'], [0.52, DRILLS], [0.72, stance({ lean: -0.06, crouch: 0.16, z0: 0.36, z1: -0.2 }, DRILLS), 'out'], [0.84, stance({ lean: 0.1, crouch: 0.14, z0: 0.28, z1: -0.2 }, DRILLS)], [1.25, null]],
    more: [[-1.25, null], [-0.8, { qx: -17, qy: 24, qz: -1, px: 27, py: 31, pz: 2, bit: 1, ...hi }], [-0.1, { qx: -17, qy: 24, qz: -4, px: 27, py: 31, pz: 2, bit: 17, door: 1, press: 1.1, lit: 1, jolt: 1 }, 'in'], [0.02, { qx: -6, qy: 27.5, qz: 31, el: 8, px: 25, py: 24, pz: -4, bit: 23, slides: 1, door: 1, press: 1.1, lit: 1, jolt: 1 }, 'in'], [0.52, { qx: -6, qy: 27.5, qz: 31, el: 8, px: 25, py: 24, pz: -4, bit: 48, slides: 1, door: 0.6, press: 1, lit: 1, jolt: 1 }, 'lin'], [0.72, { qx: -8, qy: 26, qz: 24, el: 4, px: 24, py: 28, pz: 2, bit: 54, slides: 1, press: 0.6 }, 'out'], [0.86, { qx: -12, qy: 26, qz: 20, px: 22, py: 27, pz: 6, bit: 55, press: 0.5 }], [1.25, { ...READY, bit: 55 }]],
  },
  steamvent: {
    wind: 1.35,
    rows: [[-1.35, null], [-0.8, FOLDS], [-0.1, FOLDS], [0.03, VENTS, 'out'], [0.56, VENTS], [1.1, null]],
    more: [[-1.35, null], [-0.8, { px: 6, py: 21, pz: 17, qx: -10, qy: 17, qz: 15, duck: 0, press: 0.9, lit: 0.3 }], [-0.4, { px: 5, py: 20, pz: 17, qx: -9, qy: 16, qz: 15, duck: 1, press: 1.25, jolt: 1, caps: 0.4, lit: 0.6 }], [-0.06, { px: 5, py: 20, pz: 16, qx: -9, qy: 16, qz: 15, duck: 1, press: 1.4, jolt: 2, caps: 0.5, lit: 1 }], [0.04, { px: 33, py: 37, pz: 4, qx: -33, qy: 37, qz: 4, duck: 1, press: 1.3, jolt: 1.6, caps: 1, door: 1, lit: 1 }, 'out'], [0.5, { px: 32, py: 35, pz: 5, qx: -32, qy: 35, qz: 5, duck: 0.8, press: 0.1, jolt: 0.6, caps: 0.8, door: 1 }], [1.1, { ...READY, press: 0.2 }]],
  },
  mortarsong: {
    wind: 1.45,
    rows: [[-1.45, null], [-0.9, GUNS], [-0.16, GUNS], [0.3, GUNS], [1.1, null]],
    more: [[-1.45, null], [-0.9, { px: 17, py: 8, pz: 21, qx: -17, qy: 20, qz: 20, airs: 1, press: 0.8, lit: 0.5 }], [-0.16, { px: 17, py: 8, pz: 21, qx: -17, qy: 20, qz: 20, airs: 1, press: 0.9, lit: 1 }], [0.3, { px: 17, py: 8, pz: 21, qx: -17, qy: 20, qz: 20, airs: 1, duck: 0.5, press: 0.5, lit: 0.4 }], [1.1, null]],
  },
  grandfinale: {
    wind: 1.5,
    rows: [[-1.5, null], [-1.1, PULLS], [-0.5, PULLS], [-0.08, ALL], [0.72, ALL], [1.35, null]],
    more: [[-1.5, null], [-1.1, { px: 24, py: 22, pz: 10, qx: -24, qy: 24, qz: 10, grabs: 1, press: 0.7, lit: 0.2 }], [-0.86, { px: 24, py: 22, pz: 10, qx: -24, qy: 24, qz: 10, grabs: 1, press: 0.7, lit: 0.2 }], [-0.7, { px: 24, py: 22, pz: 10, qx: -24, qy: 24, qz: 10, grabs: 1, red: 1, press: 1, jolt: 0.6, lit: 0.6 }, 'in'], [-0.3, { px: 31, py: 38, pz: 5, ex: 4, qx: -31, qy: 38, qz: 5, el: 4, grabs: 1, red: 1, press: 1.3, jolt: 1.8, caps: 0.7, door: 1, lit: 1, bit: 6 }], [0, { px: 32, py: 31, pz: 4, ex: 8, qx: -32, qy: 31, qz: 4, el: 8, turn2: -0.4, grabs: 1, red: 1, duck: 0.2, press: 1.4, jolt: 1.6, caps: 1, door: 1, lit: 1, bit: 16 }, 'in'], [0.72, { px: 32, py: 31, pz: 4, ex: 8, qx: -32, qy: 31, qz: 4, el: 8, turn2: -TAU, grabs: 1, red: 1, duck: 0.3, press: 0.9, jolt: 1, caps: 1, door: 0.7, lit: 1, bit: 40 }], [0.95, { px: 26, py: 22, pz: 10, qx: -26, qy: 24, qz: 10, turn2: -TAU, grabs: 0.6, red: 0.2, press: 0.2, bit: 42 }], [1.35, { ...READY, turn2: -TAU, press: 0.3, bit: 42 }]],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to itself, by how far into it they are, 0 to 1 ------------------------------------------------------------ */

const taps = within(0.14, 0.26, 0.66, 0.8);
export const TAPS = [0.36, 0.44, 0.52];
const beat = (list, u, w = 0.03) => list.reduce((k, a) => max(k, ramp(a - w, a, u) * (1 - ramp(a, a + w, u))), 0);
const waves = within(0.1, 0.3, 0.82, 0.95);
/** It stops in the middle of that; he hits it, and it goes on, and he has to get out of the way. */
export const SEIZED = [0.3, 0.56];
export const THUMPS = [0.42, 0.49, 0.56];
const lifts = within(0.14, 0.34, 0.66, 0.84);
export const LETS = [0.4, 0.62];

export const BANG_KIND = {
  calm: CALM, up: UP, run: { lean: 0.24, crouch: 0.1 },
  habits: [
    ({ into: u }) => { const k = taps(u); return { hx: 0.34 * k, hy: 0.55 * k, hz: -0.1 * k, jaw: 0.2 * k * ramp(0.52, 0.6, u), twist: CALM.twist - 0.05 * k }; },
    ({ into: u }) => { const k = waves(u); const stuck = ramp(SEIZED[0], SEIZED[0] + 0.02, u) * (1 - ramp(SEIZED[1], SEIZED[1] + 0.02, u)); return { roll: -0.05 * k, twist: 0.12 * k, hy: 0.5 * stuck, hx: 0.1 * stuck - 0.2 * k * (1 - stuck), jaw: 0.4 * k * (1 - stuck) }; },
    ({ into: u }) => { const k = lifts(u); return { hx: -0.12 * k, hz: 0.08 * k, jaw: 0.2 * k }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 0.5, every: 7.8, slouch: 0 },
  each: (m, dt, C, s, wind, blow) => works(m, dt, C, now(m, C, s, wind, blow), blow),
  fall: { gone: 0 },
};
const NONE = [0, 0, 0];
function now(m, C, s, wind, blow) {
  const O = MOVES[blow];
  const up = smooth(clamp(m.man?.up || 0, 0, 1));
  const N = {};
  for (const k in REST) N[k] = lerp(REST[k], READY[k], up);
  if (O && s != null) return { ...along(O.more, N, s, wind, O.wind), own: NONE, u: 0, s };
  const u = C.into ?? 0;
  const own = BANG_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
  const t = clock(m);
  // It swings them as it goes, the one and then the other.
  const go = clamp((C.pace || 0) * 1.6, 0, 1);
  const a = C.a || 0;
  N.pz += 4 * sin(a) * go;
  N.qz -= 4 * sin(a) * go;
  N.jolt = 0.4 * go + 1.6 * clamp(C.hk || 0, 0, 1);
  N.press += 0.05 * sin(t * 1.3) + 0.03 * sin(t * 7.1);
  N.tap = own[0] * taps(u);
  // (It had stuck at nothing at all.)
  N.press = lerp(N.press, u < TAPS[2] ? 0.04 : 0.8 - 0.4 * ramp(0.56, 0.8, u), N.tap);
  const k = own[1] * waves(u);
  if (k > 0) {
    const go2 = ramp(0.1, SEIZED[0], u) * 0.5 + 0.5 * ramp(SEIZED[1], SEIZED[1] + 0.05, u);
    const stuck = u > SEIZED[0] && u < SEIZED[1] + 0.02 ? 1 : 0;
    N.px = lerp(N.px, 27 + (stuck ? 0 : 5 * sin(u * 60) * ramp(0.62, 0.66, u)), k);
    N.py = lerp(N.py, lerp(24, 52, go2), k);
    N.pz = lerp(N.pz, 6, k);
    N.jolt += stuck * 0.9;
    N.beats = stuck * ramp(SEIZED[0] + 0.02, 0.4, u);
    N.duck = 0.5 * ramp(SEIZED[1], SEIZED[1] + 0.03, u) * (1 - ramp(0.66, 0.72, u));
  }
  N.hat = own[2] * lifts(u);
  return { ...N, own, u, s: null };
}

const [_a, _b, _d, _e, _v, _w, _x, _y, _z] = Array.from({ length: 9 }, () => new Vector3());
const [_q, _r] = [new Quaternion(), new Quaternion()];
const [_m, _n, _o] = [new Matrix4(), new Matrix4(), new Matrix4()];
const Y = new Vector3(0, 1, 0);

/** Bends an arm (`a` to the elbow and `b` from there) so that the end of it is `d` from its shoulder, and its elbow on the side of `e`; both as its shoulder is turned. */
function bends(arm, elbow, a, b, d, e) {
  const far = clamp(d.length(), abs(a - b) + 0.02 * a, (a + b) * 0.998);
  d.normalize();
  e.addScaledVector(d, -e.dot(d)).normalize();
  const bent = acos(clamp((far * far - a * a - b * b) / (2 * a * b), -1, 1));
  _q.setFromRotationMatrix(_o.makeBasis(d, e, _x.crossVectors(d, e)));
  const [hy, hz] = [(-a - b * cos(bent)) / far, (b * sin(bent)) / far];
  _r.setFromRotationMatrix(_o.makeBasis(_y.set(0, hy, hz).normalize(), _z.set(0, -hz, hy).normalize(), _x.set(1, 0, 0)));
  arm.quaternion.copy(_q.multiply(_r.invert()));
  elbow.rotation.set(-bent, 0, 0);
}

/* ------------------------------------------------------------ the suit ------------------------------------------------------------ */

const REACH = { R: [ANVIL, 1.2], L: [BIT, 0.4] };
/** Its fist, at a place in the model; and what is on the end of that no lower than the floor. */
function fistTo(m, k, place, out, ground) {
  const { parts: p, root } = m.model;
  const side = k === 'R' ? 1 : -1;
  const b = (B.grip + out) * U;
  p[`hand${k}`].position.y = -b;
  _m.copy(placeOf(p.body, root, _n)).invert();
  const [long] = REACH[k];
  for (let i = 0; i < 4; i++) {
    _d.copy(place).applyMatrix4(_m).sub(p[`arm${k}`].position);
    _e.set(side * 0.9, -0.1, -1).transformDirection(_m);
    bends(p[`arm${k}`], p[`elbow${k}`], B.arm * U, b, _d, _e);
    placeOf(p[`elbow${k}`], root, _n);
    const end = _v.set(0, -b - long * U, 0).applyMatrix4(_n).y;
    // (The anvil is as long as it is deep: as it leans, its horn goes down.)
    const lean = k === 'R' ? 6 * U * Math.sqrt(max(0, 1 - _n.elements[5] ** 2)) : 0;
    const low = ground + 0.02 - (end - lean);
    if (low <= 0) break;
    place.y += low * 1.15;
  }
}
const _rest = new Vector3();
/** How far its shoulders have gone from where they were built, in the model. */
function sways(m, o) {
  const { parts: p, root } = m.model;
  return o.set(0, B.shoulder[1] * U, 0).applyMatrix4(placeOf(p.body, root, _n)).sub(_rest.set(0, (B.hip + B.waist + B.shoulder[1]) * U, 0));
}
function works(m, dt, C, N, blow) {
  const { parts: p, walk: W, root } = m.model;
  const t = clock(m);
  // It is never quite still: there is an engine in it.
  const beats = 0.06 * sin(t * 31) + N.jolt * (0.16 * sin(t * 67) + 0.1 * sin(t * 43 + 1));
  p.body.position.y = B.waist * U + beats * U;
  p.body.rotation.z += N.jolt * 0.008 * sin(t * 53);
  if (N.turn2) p.body.quaternion.premultiply(_q.setFromAxisAngle(Y, N.turn2));
  const ground = (W?.drop || 0) / (m.baseScale || 1);
  const own = N.s == null ? 1 : 0;
  sways(m, _w).multiplyScalar(own * 0.8);
  _a.set(N.px * U, N.py * U, N.pz * U).applyAxisAngle(Y, N.turn2).add(_w);
  _b.set(N.qx * U, N.qy * U, N.qz * U).applyAxisAngle(Y, N.turn2).add(_w);
  fistTo(m, 'R', _a, N.ex, ground);
  fistTo(m, 'L', _b, N.el, ground);
  p.rodL.visible = N.el > 0.5;
  p.bit.rotation.y = N.bit * 2.2 + (N.dead ? 0 : t * 0.5);

  const s = N.slides > 0.02 ? 1 : 0;
  if (W) {
    W.soft = s ? 0 : 0.02;
    W.legs.forEach((L) => { L.held = s; L.tilt = p.hip.rotation.x; });
  }

  p.door.rotation.y = -1.9 * smooth(clamp(N.door, 0, 1)) - 0.03 * (1 + sin(t * 23)) * min(1, N.jolt + 0.3);
  p.needle.rotation.z = 2.2 - 4.4 * clamp(N.press, 0, 1.05) - (N.press > 1 ? 0.1 * sin(t * 50) : 0);
  p.caps.forEach((o, i) => { o.rotation.x = -1.15 * smooth(clamp(N.caps, 0, 1)) - (N.dead ? 0 : 0.26 * max(0, sin(t * (7 + i) + i * 2)) ** 3); });
  p.handle.rotation.x = 0.16 - 1.3 * smooth(clamp(N.red, 0, 1));
  p.mortars.forEach((o, i) => {
    const at = MORTARS[i];
    const kick = N.s == null ? 0 : blow === 'mortarsong' ? ramp(SONG[i] - 0.01, SONG[i] + 0.01, N.s) * (1 - ramp(SONG[i] + 0.02, SONG[i] + 0.22, N.s)) : blow === 'grandfinale' ? max(0, sin(N.s * 22 + i * 1.6)) * ramp(0, 0.03, N.s) * (1 - ramp(0.55, 0.7, N.s)) : 0;
    o.position.set(at[0] * U, at[1] * U, at[2] * U).addScaledVector(_v.set(0, 1, 0).applyQuaternion(o.quaternion), -2.6 * kick * U);
  });
  drives(m, dt, C, N, t, blow);
  glows(m, dt, N, t);
}
const lamp = (m) => (m.boiler ||= { lit: 0.8 });
function glows(m, dt, N, t) {
  const L = lamp(m);
  L.lit = lerp(L.lit, 0.72 + 0.4 * N.lit + (m.raging ? 0.14 : 0), soon(dt, 12));
  m.model.fire.color.setScalar(L.lit * (1 + 0.08 * sin(t * 19) * sin(t * 7)));
}

/* ------------------------------------------------------------ and him in it ------------------------------------------------------------ */

const spot = (o, [x, y, z]) => o.set(x * U, y * U, z * U);
const _s = new Vector3();
function drives(m, dt, C, N, t, blow) {
  const { parts: p } = m.model;
  const P = PILOT;
  // Down inside; or over to the side that what he wants is on.
  const duck = smooth(clamp(N.duck, 0, 1));
  const o = p.pilot;
  o.rotation.set(0.24 * N.tap + 0.1 * N.airs - 0.24 * N.red + 0.2 * duck, 0, -0.3 * N.tap - 0.12 * N.beats + 0.14 * N.grabs * (1 - N.red));
  spot(o.position, [0, 15 - 4.6 * duck + 0.16 * sin(t * 31 + 1) * min(2, 0.4 + N.jolt), 0]).sub(_s.set(0, 15 * U, 0).applyQuaternion(o.quaternion));
  p.head.position.copy(spot(_s, B.neck).applyQuaternion(o.quaternion).add(o.position));
  p.head.rotation.z += o.rotation.z * 0.5;
  p.hat.rotation.set(HAT.tilt[0], 0, HAT.tilt[2] + 0.02 * N.jolt * sin(t * 47));
  spot(p.hat.position, HAT.at).y += 0.3 * U * max(0, sin(t * 47)) * min(1.4, N.jolt);

  /* The levers go over as the fists go, a moment before them. */
  const L = [clamp((N.qz - 9) * 0.03, -0.5, 0.5), clamp((N.pz - 9) * 0.03, -0.5, 0.5)];
  p.levers.forEach((l, i) => { l.rotation.x = lerp(l.rotation.x, L[i] + 0.05 * sin(t * 2.1 + i), soon(dt, 20)); });

  /* His hat, off his head. */
  const hat = smooth(clamp(N.hat, 0, 1));
  if (hat > 0) {
    p.hat.position.add(spot(_s, N.holds ? [1.6 * N.holds, -8 * N.holds + 4.6 * (1 - N.holds), 8.6 * N.holds] : [3.4, 4.8, 1.4]).multiplyScalar(hat));
    p.hat.rotation.z -= 0.5 * hat * (1 - (N.holds || 0));
    p.hat.rotation.x += 1.2 * hat * (N.holds || 0);
  }
  for (const [k, side, i] of [['L', -1, 0], ['R', 1, 1]]) {
    const up = p[`up${k}`];
    // On its lever, but for when it is not.
    const at = spot(_v, [side * LEVERS[0], LEVERS[1], LEVERS[2]]).add(spot(_s, [0, P.knob * cos(p.levers[i].rotation.x), P.knob * sin(p.levers[i].rotation.x)]));
    const over = (w, x, y, z) => { if (w > 0) at.lerp(spot(_s, [x, y, z]), smooth(clamp(w, 0, 1))); };
    if (side > 0) {
      over(N.tap, GAUGE[0] - 1 , GAUGE[1] + 3.2, GAUGE[2] - 1.4 + 1.6 * beat(TAPS, N.u));
      over(N.beats, 6.8, 19.8 + 4.4 * abs(cos(t * 15)), 1.6);
    } else over(N.grabs, HANDLE[0], HANDLE[1] + P.pull * cos(p.handle.rotation.x), HANDLE[2] + P.pull * sin(p.handle.rotation.x));
    if (N.airs > 0) { const c = (N.s - SONG[0]) * (PI / (SONG[1] - SONG[0])); over(N.airs, side * (6.4 + 1.6 * cos(c)), 24.6 + 2.6 * sin(c * 2 + (side > 0 ? 0 : 1)), 5); }
    // (By the brim.)
    if (hat > 0 && (side > 0 || N.holds)) at.lerp(_s.set(side * 6.6 * U, 0.4 * U, 2 * U).applyQuaternion(p.hat.quaternion).add(p.hat.position).multiplyScalar(SMALL).applyQuaternion(p.head.quaternion).add(p.head.position), hat);
    // From the boiler to him, as he leans.
    at.sub(o.position).applyQuaternion(_r.copy(o.quaternion).invert());
    _d.copy(at).sub(up.position);
    bends(up, p[`low${k}`], P.up * U, P.low * U, _d, _e.set(side, -0.8, -0.5));
  }
}

/* ------------------------------------------------------------ and that is that ------------------------------------------------------------ */

/** It shakes; sits; its arms come down; the last one goes up, and his hat comes off to it; and he is not looking any more. */
export const DONE = { stops: 0.55, sits: [0.5, 1.1], arms: [0.7, 1.15], out: [0.6, 1.5], white: 1.5, hat: [1.45, 1.8], holds: [2.5, 2.9], bows: [2.6, 3.1], gone: 4 };
const SHAKES = stance({ lean: 0.06, twist: 0.1, turn: 0.04, crouch: 0.1, hx: -0.1, jaw: 0.5 }, UP);
const SAT = stance({ lean: 0.1, tip: 0, twist: 0, turn: 0, crouch: 0.66, fwd: -0.2, x0: -0.2, z0: 0.56, x1: 0.2, z1: 0.5, hx: 0.24 }, UP);
const SEES = stance({ lean: 0.06, hx: -0.6, jaw: 0.3 }, SAT);
const BOWS = stance({ lean: 0.14, hx: 0.5 }, SAT);
export function sits(m, dt, u) {
  const { root } = m.model;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (m.model.walk) m.model.walk.drop = 0;
  if (m.man) m.man.up = 1;
  const k = ramp(...DONE.sits, u) ** 1.6;
  let pose = mix(STRUCK, SHAKES, smooth(ramp(0, 0.4, u)));
  pose = mix(pose, SAT, k);
  pose = mix(pose, SEES, smooth(ramp(DONE.white - 0.1, DONE.white + 0.3, u)));
  pose = mix(pose, BOWS, smooth(ramp(...DONE.bows, u)));
  const C = poseFighter(m, dt, pose, { t: clock(m) + u, hk: 0, look: 0, rate: 16, calm: 0, breaths: 0 });
  C.hk = C.pace = 0;
  const a = ramp(...DONE.arms, u) ** 2;
  const shakes = (1 - ramp(0.4, DONE.stops + 0.3, u));
  const N = {
    ...REST, px: lerp(24, 24, a), py: lerp(30, 8, a), pz: lerp(10, 15, a), qx: lerp(-24, -25, a), qy: lerp(30, 10, a), qz: lerp(8, 10, a),
    bit: 3 * ramp(0, 1.1, u), jolt: 2 * shakes + 1.4 * ramp(1.04, 1.1, u) * (1 - ramp(1.1, 1.3, u)), caps: 0.9 * shakes, press: 1.3 * shakes, door: 0.6 * ramp(0.9, 1.1, u), lit: shakes,
    hat: smooth(ramp(...DONE.hat, u)), holds: smooth(ramp(...DONE.holds, u)), own: NONE, u: 0, s: 0, dead: true,
  };
  works(m, dt, C, N, null);
  m.model.fire.color.multiplyScalar(1 - 0.97 * ramp(...DONE.out, u));
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: B, burns: true, fists: true, kind: BANG_KIND, jaw: HEAD.jaw, gait: { stride: 0.84, lift: 0.14, swing: 0, wide: 0.03, round: 0.5 },
  extra(p, hang) {
    const b = p.body;
    p.head.scale.setScalar(SMALL);
    p.earR = hang(p.head, HEAD.ear, 'earR');
    p.earL = hang(p.head, [-HEAD.ear[0], HEAD.ear[1], HEAD.ear[2]], 'earL');
    p.hat = hang(p.head, HAT.at, 'hat');
    p.pilot = hang(b, [0, 0, 0], 'pilot');
    for (const [k, s] of [['L', -1], ['R', 1]]) { p[`up${k}`] = hang(p.pilot, [s * PILOT.shoulder[0], PILOT.shoulder[1], PILOT.shoulder[2]], 'upArm'); p[`low${k}`] = hang(p[`up${k}`], [0, -PILOT.up, 0], 'loArm'); }
    p.door = hang(b, FIRE.hinge, 'door');
    hang(b, GAUGE, 'gauge').rotation.set(-0.5, 0.5, 0, 'YXZ');
    p.needle = hang(b.children[b.children.length - 1], [0, 0, 0.9], 'needle');
    p.handle = hang(b, HANDLE, 'handle');
    p.levers = [-1, 1].map((s) => hang(b, [s * LEVERS[0], LEVERS[1], LEVERS[2]], 'lever'));
    p.stacks = hang(b, [0, 0, 0], 'stacks');
    p.caps = STACKS.map(([x, y, z]) => hang(b, [x, y, z - 2.3], 'cap'));
    p.mortars = PAINTS.map((_, i) => { const [x, y, z, rx, rz] = MORTARS[i]; const o = hang(b, [x, y, z], `mortar${i}`); o.rotation.set(rx, 0, rz); return o; });
    p.rodR = hang(p.handR, [0, 0, 0], 'rod');
    p.rodL = hang(p.handL, [0, 0, 0], 'rod');
    p.bit = hang(p.handL, [0, -1.6, 0], 'bit');
  },
};
export function buildBangbottle() {
  const model = buildMan(bangbottleForm(), LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  model.walk.busy = /wind|kettlefist|drillrush|steamvent|mortarsong|grandfinale|recover|stagger/;
  p.strikers = [{ node: p.handR, kind: 'blunt' }, { node: p.bit, kind: 'blade' }];
  p.bust = p.head;
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 20; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
