import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { specialKeys } from '../bossSpecials.js';
import { clock } from '../elfRig.js';
import { hangCloth, placeOf, poseFighter } from '../fighterMoves.js';
import { poseFoot } from '../footfall.js';
import { handTo, placed } from '../handTo.js';
import { looseChain, swingChain } from '../looseChain.js';
import { buildMan, poseMan, stance } from '../man.js';
import { mix } from '../tornBlock.js';
import { along } from './fighterBody.js';
import { letFall } from './letFall.js';
import { HAT, MASK, RING_BONES as B, RING_U, WHIP, ringmasterForm } from './ringmasterForm.js';
import { SHOW_ROWS } from './specials/ringmaster.js';

/**
 * How Mister Midnight goes about it (his body is src/entities/grand/ringmasterForm.js; what his attacks do to the tent is src/entities/grand/bosses/ringmaster.js).
 *
 * Everything he does he does to the back row. The cane goes twice round his fingers before it comes down on you; the whip goes back over his shoulder and is
 * out to the end of the lane before you hear it. He takes his hat off to you, and turns it over, and it is not empty. He waits with his head down for his
 * light. He takes hold of something in the air and walks it round you, and it is the curtain.
 *
 * Left alone he has a look at his watch, and shakes it; bows to the left, and to the right, where there is nobody; and puts his mask straight. At the end he
 * takes off the hat, and then he takes off the mask, and there is only a man there, who asks his watch what time it is, and sits down.
 */
const { cos, max, min, PI, sin } = Math;
const U = RING_U;
const TAU = PI * 2;
const UPRIGHT = -PI / 2;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

/** The cane on the floor beside him, and all of him up straight. */
const CALM = stance({ lean: -0.04, twist: 0.06, turn: 0.1, roll: 0.02, crouch: 0.002, rx: -0.46, rz: 0.26, re: -0.32, rb: UPRIGHT, lx: 0.16, ly: -0.3, lz: 0.42, le: -0.72, sp: 2.2, sr: -0.2, x0: -0.01, z0: 0.07, x1: 0.04, z1: -0.05, hx: -0.04, hz: 0.05 });
/** At an angle, like one who has an audience behind him too. */
const UP = stance({ lean: 0.02, twist: 0.3, turn: 0.24, roll: -0.03, crouch: 0.035, rx: -0.72, rz: 0.56, re: -1, rb: -1.02, ra: -0.1, lx: -0.5, ly: 0, lz: 0.86, le: -1.1, sp: 0.5, sr: 0.3, x0: -0.05, z0: 0.2, x1: 0.06, z1: -0.16, hx: 0, hz: 0.04 }, CALM);
const STRUCK = stance({ lean: -0.26, twist: 0.3, turn: 0.1, roll: 0.1, crouch: 0.09, fwd: -0.08, rx: -0.6, rz: 1.1, re: -0.6, rb: -0.6, lx: -2.4, lz: 0.5, le: -1.3, sp: 1, z0: 0.24, z1: -0.34, hx: -0.16, hy: -0.2, hz: 0.2 }, UP);

const TWIRLS = stance({ lean: -0.06, twist: 0.5, turn: 0.3, crouch: 0.03, rx: -1.5, rz: 0.9, re: -0.35, rb: -0.9, lx: 0.3, lz: 0.9, le: -1.2, hx: -0.06, hz: 0.12, z0: 0.16, z1: -0.2 }, UP);
const OVER = stance({ lean: -0.3, tip: -0.06, twist: 0.3, turn: 0.2, crouch: -0.01, fwd: -0.08, rx: -2.95, rz: 0.16, re: -0.5, rb: -2.5, lx: -1.2, lz: 1.3, le: -0.3, sp: 1.2, z0: 0.26, z1: -0.24, hx: -0.16, hz: 0 }, UP);
const DOWN = stance({ lean: 0.72, tip: 0.24, twist: -0.3, turn: -0.1, crouch: 0.2, fwd: 0.14, rx: -1.2, rz: -0.08, re: -0.05, rb: 0.3, lx: 1, lz: 0.9, le: -0.3, sp: 0.6, x0: -0.08, z0: 0.64, x1: 0.08, z1: -0.36, hx: 0 }, UP);

/** His left hand over his shoulder, and the whip gone back; and the length of the lane. */
const DRAWS = stance({ lean: -0.16, twist: -0.9, turn: -0.4, crouch: 0.08, fwd: -0.1, rx: -1.3, rz: 0.24, re: -0.16, rb: -0.1, lx: -2.3, lz: 0.9, le: -0.9, sp: -1.1, sr: 0, x0: -0.08, z0: -0.3, x1: 0.06, z1: 0.3, hx: 0, hy: 0.1 }, UP);
const CRACKS = stance({ lean: 0.36, tip: 0.12, twist: 0.9, turn: 0.4, crouch: 0.16, fwd: 0.12, rx: 0.6, rz: 1, re: -0.5, rb: -1, lx: -1.66, lz: -0.34, le: -0.04, sp: 1.5, sr: 0, x0: -0.06, z0: 0.6, x1: 0.08, z1: -0.34, hx: 0.02 }, UP);

/** It comes off; it goes up, and over; and he bows, and everything in it comes down. */
const TIPS = stance({ lean: 0, twist: -0.1, turn: 0, crouch: 0.01, rx: -0.5, rz: 0.5, re: -0.5, rb: -1.3, lx: -2.5, lz: 0.5, le: -1.6, sp: 0.6, x0: -0.02, z0: 0.08, x1: 0.03, z1: -0.06, hx: -0.06 }, UP);
const SHOWS = stance({ lean: -0.14, twist: -0.3, roll: 0.06, lx: -2.7, lz: 0.62, le: -0.16, sp: 0.4, rx: -1.7, rz: 1.2, re: -0.5, rb: -1.9, ra: 0.3, hx: -0.34, hy: -0.24 }, TIPS);
const BOWS = stance({ lean: 1.0, tip: 0.34, twist: -0.24, turn: -0.06, crouch: 0.07, fwd: -0.14, rx: 0.9, rz: 0.7, re: -0.3, rb: -0.5, ra: 0, lx: -0.5, ly: 0, lz: 1.5, le: -0.1, sp: 1.4, x0: -0.03, z0: 0.34, x1: 0.05, z1: -0.1, hx: 0.5 }, TIPS);

/** He waits for it with his head down; and there it is. */
const WAITS = stance({ lean: 0.3, twist: 0, turn: 0, crouch: 0.11, rx: -1.5, rz: -0.5, re: -1.75, rb: UPRIGHT, lx: -0.95, ly: 0.6, lz: -0.1, le: -2, sp: 0.5, sr: -0.4, x0: 0.03, z0: 0.05, x1: -0.03, z1: -0.04, hx: 0.6, hz: 0 }, UP);
const LIT = stance({ lean: -0.24, tip: -0.06, twist: 0.1, turn: 0, crouch: 0, fwd: 0.02, rx: -2.84, rz: 0.62, re: -0.04, rb: UPRIGHT - 0.3, lx: -2.1, ly: 0, lz: 1.5, le: -0.05, sp: 0.2, sr: 0.7, x0: -0.12, z0: 0.06, x1: 0.13, z1: -0.04, hx: -0.5 }, UP);

/** Both hands up to one side, and hold of the edge of it; and round. */
const TAKES = stance({ lean: -0.02, twist: 1, turn: 0.44, roll: -0.1, crouch: 0.1, rx: -2.2, rz: 0.7, re: -0.5, rb: -1.9, lx: -1.9, lz: -0.66, le: -0.5, sp: 0.5, x0: -0.06, z0: 0.24, x1: 0.1, z1: -0.24, hx: -0.16, hy: 0.4 }, UP);
const PULLS = stance({ lean: 0.1, twist: -0.24, turn: 0, crouch: 0.05, rx: -1.5, rz: 1.4, re: -0.1, rb: -0.2, lx: -1.5, lz: 1.44, le: -0.1, sp: 1.3, x0: -0.02, z0: 0.06, x1: 0.02, z1: -0.06, hx: 0, hy: -0.3 }, UP);
const DRAWN = stance({ lean: 0.16, twist: -0.9, turn: -0.4, crouch: 0.13, rx: -1.2, rz: -0.66, re: -0.6, rb: -0.5, lx: 0.5, lz: 1, le: -0.2, sp: 1.8, x0: -0.1, z0: 0.3, x1: 0.08, z1: -0.3, hx: 0.06, hy: 0.3 }, UP);

/** The whole company, then: the whip round over his hat; the cane on the floor; the whip; and his arms as wide as they go. */
const CALLS = stance({ lean: -0.16, twist: -0.1, turn: 0, crouch: 0, rx: -2.7, rz: 0.5, re: -0.2, rb: UPRIGHT - 0.2, lx: -2.86, lz: 0.3, le: -0.3, sp: 0.1, x0: -0.08, z0: 0.1, x1: 0.1, z1: -0.1, hx: -0.3 }, UP);
const STRIKES = stance({ lean: 0.4, tip: 0.1, twist: -0.4, turn: -0.16, crouch: 0.15, rx: -1.06, rz: 0.2, re: -0.1, rb: 0.5, lx: -2.5, lz: 0.9, le: -0.4, sp: -0.4, x0: -0.08, z0: 0.3, x1: 0.1, z1: -0.28, hx: 0.06 }, UP);
const LASHES = stance({ lean: 0.34, tip: 0.1, twist: 0.7, turn: 0.3, crouch: 0.15, rx: -2.4, rz: 0.9, re: -0.5, rb: -1.9, lx: -1.15, lz: 0.5, le: -0.05, sp: 1.8, x0: -0.1, z0: 0.34, x1: 0.1, z1: -0.28, hx: 0.06 }, UP);
const GATHERS = stance({ lean: 0.5, twist: 0, turn: 0, crouch: 0.22, rx: -1, rz: -0.5, re: -1.3, rb: -1.6, lx: -1, lz: -0.4, le: -1.3, sp: 0.4, x0: -0.06, z0: 0.08, x1: 0.06, z1: -0.06, hx: 0.3, hz: 0 }, UP);
const THERE = stance({ lean: -0.3, tip: -0.08, twist: 0, turn: 0, crouch: 0.02, fwd: 0.04, rx: -1.9, rz: 1.5, re: -0.04, rb: -0.5, ra: 0.9, lx: -1.9, lz: 1.5, le: -0.04, sp: 0.9, sr: 0.9, x0: -0.14, z0: 0.12, x1: 0.15, z1: -0.1, hx: -0.36, hz: 0 }, UP);

/**
 * And what is not a man's. `reach`: his left hand is at the brim of his hat; `hat`: that is in his hand, turned over by `over`; `twirl`: how far round his fingers
 * the cane has gone; `back`: how far the whip is drawn back, and `whirl`, how fast it goes round over him; `crack`: how far down the lane it is out, and `has`, how much it is
 * held so; `spin`: how far round he has gone; `lit`: how bright his bulbs are, and `runs`, how fast those of the cane go round.
 */
const REST = { reach: 0, hat: 0, over: 0, twirl: 0, back: 0, whirl: 0, crack: 0, has: 0, spin: 0, lit: 0, runs: 1 };
export const MOVES = {
  caneflourish: {
    wind: 1.15,
    rows: [[-1.15, null], [-0.86, TWIRLS], [-0.44, TWIRLS], [-0.2, OVER], [-0.08, OVER], [0.02, DOWN, 'in'], [0.34, DOWN], [0.95, null]],
    more: [[-1.15, null], [-0.94, { runs: 3 }], [-0.36, { twirl: 2, runs: 4, lit: 0.5 }], [-0.05, { twirl: 2, runs: 6, lit: 1 }], [0.3, { twirl: 2, runs: 6, lit: 1 }], [0.95, { twirl: 2 }]],
  },
  whipcrack: {
    wind: 1.1,
    rows: [[-1.1, null], [-0.6, DRAWS], [-0.13, DRAWS], [0, CRACKS, 'in'], [0.3, CRACKS], [0.9, null]],
    more: [[-1.1, null], [-0.7, { back: 1 }], [-0.14, { back: 1 }], [-0.1, { back: 0.5, has: 0.1 }], [0.02, { crack: 1, has: 1 }, 'in'], [0.2, { crack: 1, has: 1 }], [0.5, { crack: 0.3, has: 0.9 }], [0.62, null]],
  },
  hattrick: {
    wind: 1.5,
    rows: [[-1.5, null], [-1.14, TIPS], [-1, TIPS], [-0.66, SHOWS], [-0.14, SHOWS], [0.04, BOWS, 'in'], [0.5, BOWS], [0.86, TIPS], [1.3, null]],
    more: [[-1.5, null], [-1.14, { reach: 1 }], [-1.02, { reach: 1 }], [-0.84, { hat: 1 }], [-0.6, { hat: 1, over: 0.2 }], [-0.2, { hat: 1, over: 1, lit: 0.6 }], [0.04, { hat: 1, over: 1.1, lit: 1 }], [0.5, { hat: 1, over: 1.1 }], [0.76, { hat: 1 }], [0.88, { reach: 1 }], [1, { reach: 0.9 }], [1.26, null]],
  },
  limelight: {
    wind: 1.45,
    rows: [[-1.45, null], [-0.8, WAITS], [-0.16, WAITS], [0.02, LIT, 'in'], [0.56, LIT], [1.15, null]],
    more: [[-1.45, null], [-0.8, { runs: 0.3, lit: -0.5 }], [-0.16, { runs: 0.3, lit: -0.6 }], [0, { runs: 7, lit: 1.3 }, 'in'], [0.6, { runs: 7, lit: 1 }], [1.15, null]],
  },
  curtaincall: {
    wind: 1.4,
    rows: [[-1.4, null], [-0.8, TAKES], [-0.1, TAKES], [0.06, PULLS, 'in'], [0.44, PULLS], [0.62, DRAWN, 'out'], [0.84, DRAWN], [1.25, null]],
    more: [[-1.4, null], [-0.1, { spin: 0.16 }], [0.56, { spin: -TAU, lit: 0.6 }, 'io'], [1.24, { spin: -TAU }]],
  },
};
Object.assign(SHOW_ROWS, {
  rows: [[-1.35, null], [-0.9, CALLS], [-0.1, CALLS], [0.1, STRIKES, 'in'], [0.34, STRIKES], [0.62, DRAWS], [0.74, DRAWS], [0.85, LASHES, 'in'], [1.06, LASHES], [1.36, GATHERS], [1.52, GATHERS], [1.66, THERE, 'in'], [2.3, THERE], [2.9, null]],
  more: [[-1.35, null], [-0.9, { whirl: 1, runs: 3, lit: 0.5 }], [-0.1, { whirl: 1, runs: 6, lit: 1 }], [0.1, { lit: 1, runs: 6 }], [0.5, { back: 1, lit: 0.6, runs: 5 }], [0.78, { back: 1, lit: 0.6, runs: 5 }], [0.86, { lit: 1, runs: 6 }], [1.5, { lit: 0.2, runs: 8 }], [1.66, { lit: 1.5, runs: 9 }], [2.3, { lit: 1, runs: 6 }], [2.9, null]],
});
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to himself, by how far into it he is, 0 to 1 ------------------------------------------------------------ */

const looks = within(0.08, 0.24, 0.8, 0.94);
const shakes = within(0.46, 0.5, 0.6, 0.64);
const hears = within(0.5, 0.6, 0.7, 0.78);
const LOOKS_AT = { lean: 0.04, twist: 0.1, lx: -0.86, ly: 0.5, lz: 0.02, le: -1.66, hx: 0.34, hy: -0.16, hz: -0.06, sp: 1.9 };
const bows1 = within(0.1, 0.24, 0.32, 0.44);
const bows2 = within(0.5, 0.62, 0.72, 0.86);
const BOW = { lean: 0.6, tip: 0.2, crouch: 0.03, rx: -0.9, rz: 1.1, re: -0.15, lx: -0.5, ly: 0.7, lz: -0.1, le: -1.7, sp: 1.2, hx: 0.4, z0: 0.2, z1: -0.1, fwd: -0.06 };
const straightens = within(0.14, 0.3, 0.66, 0.84);
const MENDS = { lean: 0.02, lx: -1.5, lz: 0.2, le: -1.9, hx: 0.16, hy: 0.24, hz: 0.1, twist: 0.2 };
const blend = (k, to) => { const o = {}; for (const c in to) o[c] = lerp(CALM[c] ?? 0, to[c], k); return o; };

export const RING_KIND = {
  calm: CALM, up: UP, run: { lean: 0.16, crouch: 0.02, rb: -1.3, sp: 1 },
  habits: [
    ({ into: u }) => { const k = looks(u); const o = blend(k, LOOKS_AT); return { ...o, lx: o.lx - 0.5 * hears(u) + 0.1 * shakes(u) * sin(u * 190), lz: o.lz + 0.3 * hears(u), hz: o.hz - 0.24 * hears(u) }; },
    ({ into: u }) => { const [a, b] = [bows1(u), bows2(u)]; const k = max(a, b); return { ...blend(k, BOW), turn: CALM.turn + (a > b ? 0.5 : -0.5) * k, twist: CALM.twist + (a > b ? 0.66 : -0.66) * k }; },
    ({ into: u }) => blend(straightens(u), MENDS),
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 1.3, every: 8, slouch: 0.02 },
  each: (m, dt, C, s, wind, blow) => his(m, dt, C, now(m, s, wind, blow), blow),
  fall: { gone: 0 },
};
const NONE = [0, 0, 0];
function now(m, s, wind, blow) {
  const cast = m.special && !m.special.broken && specialKeys(m, SHOW_ROWS.more);
  if (cast) { const [a, b, k] = cast; const [from, to] = [{ ...REST, ...a }, { ...REST, ...b }]; for (const q in from) from[q] += (to[q] - from[q]) * k; return { ...from, own: NONE, u: 0, s: m.special.s }; }
  const O = MOVES[blow];
  if (O && s != null) return { ...along(O.more, REST, s, wind, O.wind), own: NONE, u: 0, s };
  return { ...REST, own: RING_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0)), u: null, s: null };
}

const [_a, _b, _v, _w] = [0, 1, 2, 3].map(() => new Vector3());
const [_q, _r] = [new Quaternion(), new Quaternion()];
const [_m, _n] = [new Matrix4(), new Matrix4()];
const _e = new Euler();
const Y = new Vector3(0, 1, 0);

/* ------------------------------------------------------------ what comes off him, and goes back on ------------------------------------------------------------ */

/** What is his head's, in the hand `k` of him: `at` is the place on it he has hold of, and (rx, ry, rz) how he holds it, to somebody looking at him. */
function carried(m, o, rest, k, at, [rx, ry, rz], w) {
  o.position.set(rest.at[0] * U, rest.at[1] * U, rest.at[2] * U);
  o.rotation.set(...(rest.tilt || NONE));
  if (!(w > 0.001)) return;
  const { root, parts: p } = m.model;
  const head = placeOf(p.head, root, _m);
  _a.copy(o.position).applyMatrix4(head);
  _r.setFromRotationMatrix(_n.extractRotation(head));
  _q.copy(_r).multiply(o.quaternion);
  const hand = placed(m, p[`hand${k}`], _b, 0, -0.8 * U, 0);
  const held = _r.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
  hand.sub(_v.set(at[0] * U, at[1] * U, at[2] * U).applyQuaternion(held));
  const s = smooth(min(1, w));
  _a.lerp(hand, s).applyMatrix4(_n.copy(head).invert());
  o.position.copy(_a);
  _q.slerp(held, s);
  o.quaternion.copy(_r.setFromRotationMatrix(_m.extractRotation(head))).invert().multiply(_q);
}
export const BRIM = [-HAT.brim + 0.6, 0.2, 0];

/* ------------------------------------------------------------ the whip ------------------------------------------------------------ */

const LINKS = 14;
/** How long it is, let hang: the world's metres. */
const lengthOf = (m) => LINKS * WHIP.link * 0.7 * U * (m.obj.scale.x || 1);
const LINK = WHIP.link * 0.7;
/** Lays it along `at`, whatever each length of it comes to. */
function strung(m, joints, at) {
  const size = m.obj.scale.x || 1;
  joints.forEach((j, i) => {
    const len = _v.subVectors(at[i + 1], at[i]).length() || 1e-6;
    j.parent.getWorldQuaternion(_q).invert();
    j.quaternion.setFromUnitVectors(_w.set(0, -1, 0), _v.divideScalar(len).applyQuaternion(_q));
    j.children[0].scale.y = (len / (WHIP.link * U * size)) * 1.02;
    if (joints[i + 1]) joints[i + 1].position.y = -len / size;
    j.updateWorldMatrix(false, false);
  });
}
const TRAIL = Array.from({ length: LINKS + 1 }, () => new Vector3());
/** Where it lies when he has let it be: behind him, in a curve. */
function trails(tip, floor, yaw, len) {
  TRAIL[0].copy(tip);
  for (let i = 1; i <= LINKS; i++) {
    const a = yaw + PI * 0.72 + i * 0.22;
    const q = TRAIL[i - 1];
    const y = max(floor + 0.02, q.y - len);
    const out = Math.sqrt(max(0, len * len - (q.y - y) ** 2));
    TRAIL[i].set(q.x + sin(a) * out, y, q.z + cos(a) * out);
  }
  return TRAIL;
}
function lashes(m, dt, N) {
  const { lash } = m.model.parts;
  if (!(dt > 0)) return;
  const first = !m.lash;
  const rope = (m.lash ||= looseChain(lash, LINK * U, { drag: 1.9, thick: 0.02, turns: 12 }));
  const size = m.obj.scale.x || 1;
  const floor = (m.y || 0) + (m.model.walk?.drop || 0);
  lash[0].parent.updateWorldMatrix(true, false);
  const tip = _a.copy(lash[0].position).applyMatrix4(lash[0].parent.matrixWorld);
  const [fx, fz] = [sin(m.yaw), cos(m.yaw)];
  if (first || rope.from.distanceToSquared(tip) > 4) {
    rope.at = trails(tip, floor, m.yaw, LINK * U * size).map((q) => q.clone());
    rope.was = rope.at.map((p) => p.clone());
    rope.from.copy(tip);
  }
  if (N.has > 0.5 || (rope.taut && N.has > 0.02)) {
    /* Out along the lane: a loop that runs to the end of it, and then it is straight. */
    rope.taut = true;
    const W = m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
    const to = N.whipTo ?? 14.9;
    const [wx, wz] = [sin(W.yaw), cos(W.yaw)];
    const start = (tip.x - W.x) * wx + (tip.z - W.z) * wz;
    const back = (N.s ?? 0) > 0.06;
    const whole = lerp(lengthOf(m), to - start, back ? N.crack : min(1, 0.35 + N.crack));
    const f = back ? 1 : N.crack;
    for (let i = 0; i <= LINKS; i++) {
      const u = i / LINKS;
      const gone = u <= f ? u : f - (u - f) * 0.8;
      const d = start + gone * whole;
      const loop = u > f ? 1.9 * (1 - f) + 1.3 * sin(min(1, (u - f) * 3) * PI / 2) : 0;
      const drop = back ? ramp(0.06, 0.34, N.s) : 0;
      const ahead = lerp(tip.y, floor + 0.5, ramp(0, 0.9, u)) + 0.16 * sin(u * 9 - f * 5) * (1 - drop);
      const y = max(floor + 0.03, lerp(ahead, lerp(tip.y, floor + 0.03, min(1, u * 5)), drop) + loop);
      const side = back ? 0.22 * sin(u * 8) * drop : 0;
      const off = (tip.x - W.x) * wz - (tip.z - W.z) * wx;
      const e = lerp(off, 0, min(1, u * 1.6)) + side;
      _b.set(W.x + wx * d + wz * e, y, W.z + wz * d - wx * e);
      rope.was[i].copy(rope.at[i]);
      if (i) rope.at[i].lerp(_b, back ? soon(dt, 26) : 1); else rope.at[0].copy(tip);
    }
    rope.from.copy(tip);
    strung(m, lash, rope.at);
    return;
  }
  if (rope.taut) {
    rope.taut = false;
    rope.was = rope.at.map((p) => p.clone());
    lash.forEach((j, i) => { j.children[0].scale.y = 0.72; if (i) j.position.y = -LINK * U; });
  }
  /* Or it hangs, and comes after his hand; and what he means it to do pulls at the end of it. */
  const t = clock(m);
  const pull = N.whirl > 0.02 ? [cos(t * 13) * 150 * N.whirl, 30 * N.whirl, sin(t * 13) * 150 * N.whirl] : N.back > 0.02 ? [-fx * 70 * N.back, 34 * N.back, -fz * 70 * N.back] : null;
  // Let be, it comes round to where it lies, so that it lies there for everybody.
  if (!pull) { const k = soon(dt, 1.5); trails(tip, floor, m.yaw, LINK * U * size).forEach((q, i) => { if (i) for (const list of [rope.at, rope.was]) list[i].lerp(q, k); }); }
  // (What lies on him he is not in: it goes round his coat.)
  swingChain(rope, dt, { size, floor, pull, body: [m.model.parts.hip, 0, -4 * U, -0.6 * U, 9 * U] });
}

/* ------------------------------------------------------------ and all of it ------------------------------------------------------------ */

function his(m, dt, C, N, blow) {
  const { parts: p, walk: W, fighter: F, fire } = m.model;
  const t = clock(m);
  const u = N.u ?? (C.into ?? 0);
  const [watch, , mends] = N.own;

  /* Round he goes, on his toes, and his tails go out. */
  const turning = N.spin < -0.3 && N.spin > -TAU + 0.02;
  if (N.spin) { F.base.position.applyAxisAngle(Y, N.spin); F.base.rotation.y += N.spin; }
  W.legs.forEach((L, i) => {
    L.held = turning ? 1 : 0;
    if (!turning) return;
    const beat = max(0, sin(N.spin * 2 + i * PI)) ** 2;
    const [x, z] = [L.rest.x * (1 - 0.3 * beat), L.rest.z];
    poseFoot(m.model, i, x * cos(N.spin) + z * sin(N.spin) - L.rest.x, 0.09 * beat, -x * sin(N.spin) + z * cos(N.spin) - L.rest.z, 0.3 * beat);
  });

  /* The cane: round his fingers; and at a walk it goes out with every other step, and comes down with it. */
  if (N.twirl > 0 && N.twirl < 2) p.hand.rotation.x -= TAU * (N.twirl % 1);
  p.hand.rotation.x += 0.42 * C.pace * (N.s == null ? 1 : 0) * sin(C.a) * (1 - (m.man?.up || 0));

  /* His hat, and his mask. */
  const mask = N.mask || 0;
  carried(m, p.hat, { at: HAT.at, tilt: [HAT.tilt[0], HAT.tilt[1] + 0.02 * sin(t * 1.1), HAT.tilt[2]] }, 'L', BRIM, [0.3 - 2.3 * N.over - (N.hatx || 0), 0.3, 0.1], N.hat);
  const shift = mends * within(0.34, 0.42, 0.5, 0.58)(u);
  carried(m, p.mask, { at: [MASK.at[0] + 0.35 * shift, MASK.at[1] - 0.5 * shift, MASK.at[2] + 0.5 * shift], tilt: [0.12 * shift, 0, 0.16 * shift] }, 'R', [3.9, 0, 1.6], [0.35, -0.5, 0.2], mask);
  if (N.reach > 0) handTo(m, 'L', placed(m, p.hat, _w, BRIM[0] * U - 0.6 * U, 0.2 * U, 1.6 * U), smooth(N.reach), 0.9, 0);
  if (N.takes > 0) handTo(m, 'R', placed(m, p.mask, _w, 4.6 * U, -0.4 * U, 2 * U), smooth(N.takes), 0.9, 0);
  const at = mends * straightens(u);
  if (at > 0) handTo(m, 'L', placed(m, p.mask, _w, -4.4 * U, -1.2 * U, 2.8 * U), smooth(at), 0.8, 0);

  /* His watch: out of the pocket and into his hand. */
  const out = max(N.watch || 0, watch * looks(u));
  const pocket = placed(m, p.body, _a, 2 * U, 2.6 * U, 5.4 * U);
  p.watch.visible = out > 0.12;
  p.watch.position.copy(pocket).lerp(placed(m, p.handL, _b, 1.6 * U, -3.3 * U, 0.6 * U), smooth(ramp(0.3, 0.6, out)));
  p.watch.quaternion.setFromEuler(_e.set(-0.75, F.base.rotation.y + p.body.rotation.y + PI - 0.3, 0.14 * sin(t * 3), 'YXZ'));

  /* His lights. */
  const L = (m.bulbs ||= { lit: 0.8, a: 0 });
  L.lit = lerp(L.lit, (0.8 + 0.3 * N.lit + (m.raging ? 0.12 : 0)) * (N.out ?? 1), soon(dt, 12));
  L.a += dt * 3.2 * N.runs * (m.raging ? 1.5 : 1);
  fire.color.setScalar(L.lit * (1 + 0.05 * sin(t * 17) * sin(t * 5)));
  const on = Math.floor(L.a) % 3;
  p.chase.forEach((o, i) => { o.visible = (i === on || N.lit > 0.9) && L.lit > 0.2; });
  lashes(m, dt, N);
  m.midnight = { ...N, blow };
}

/* ------------------------------------------------------------ and who he was ------------------------------------------------------------ */

/** He leans on the cane and it goes; the hat; the mask; he looks at the time, and then at you; and he sits down where he is. */
export const DONE = { cane: 0.32, whip: 0.6, reach: [0.3, 0.55], hat: [0.55, 0.8], drops: 1.15, takes: [1.1, 1.35], mask: [1.35, 1.7], lets: 1.95, watch: [2, 2.35], asks: [2.9, 3.15], sits: [3.3, 3.85], gone: 4.7 };
const TAKEN = stance({ lean: -0.08, twist: 0.1, turn: 0, crouch: 0.05, rx: -0.9, rz: 0.5, re: -0.7, rb: -1.2, lx: -2.2, lz: 0.6, le: -1.5, sp: 1.6, x0: -0.04, z0: 0.12, x1: 0.05, z1: -0.14, hx: 0.06 }, UP);
const HATLESS = stance({ lean: 0.1, lx: -0.5, lz: 0.5, le: -0.4, rx: -0.2, rz: 0.24, re: -0.4, hx: 0.2 }, TAKEN);
const MASKLESS = stance({ lean: 0.14, twist: 0, crouch: 0.03, lx: 0, lz: 0.14, le: -0.25, rx: -0.3, rz: 0.24, re: -0.7, hx: 0.26, x0: 0, z0: 0.04, x1: 0, z1: -0.03 }, TAKEN);
const TIME = stance({ lean: 0.1, lx: -0.86, ly: 0.5, lz: 0.02, le: -1.66, rx: -0.05, rz: 0.1, re: -0.2, hx: 0.4, hy: -0.14 }, MASKLESS);
const ASKS = stance({ lean: -0.02, lx: -1.1, ly: 0.2, lz: 0.16, le: -1, hx: -0.16, hy: 0, hz: 0.14 }, TIME);
const SAT = stance({ lean: 0.3, tip: -0.06, crouch: 0.835, fwd: -0.24, rx: -0.62, rz: 0.2, re: -0.85, lx: -0.7, ly: 0.3, lz: 0.06, le: -0.9, x0: -0.05, z0: 0.62, x1: 0.06, z1: 0.52, hx: 0.3, hy: -0.1, hz: 0.06 }, TIME);
export function takesItOff(m, dt, u) {
  const { parts: p, root } = m.model;
  const D = DONE;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (m.model.walk) m.model.walk.drop = 0;
  if (m.man) m.man.up = 1;
  const to = (pose, next, [a, b]) => mix(pose, next, smooth(ramp(a, b, u)));
  let pose = to(STRUCK, TAKEN, [0.1, D.reach[1]]);
  pose = to(pose, HATLESS, [D.hat[0] + 0.05, D.drops - 0.05]);
  pose = to(pose, MASKLESS, [D.mask[0] + 0.05, D.lets - 0.1]);
  pose = to(pose, TIME, D.watch);
  pose = to(pose, ASKS, D.asks);
  pose = to(pose, SAT, D.sits);
  const C = poseFighter(m, dt, pose, { t: clock(m) + u, hk: 0, look: 0, rate: 15, calm: 0, breaths: 0.8 });
  C.hk = 0;
  C.pace = 0;
  // (The tails of it go out behind him on the floor.)
  p.skirts.rotation.x = 1.15 * smooth(ramp(D.sits[0], D.sits[1], u));
  hangCloth(m, dt);
  const N = {
    ...REST, own: NONE, u: 0, s: 0, runs: 0.4, out: 1 - 0.94 * ramp(0.9, 2.6, u), lit: -0.3,
    reach: smooth(ramp(...D.reach, u)) * (1 - ramp(D.hat[0], D.hat[1], u)), hat: ramp(...D.hat, u), takes: smooth(ramp(...D.takes, u)) * (1 - ramp(D.mask[0], D.mask[0] + 0.2, u)), mask: ramp(...D.mask, u), watch: ramp(...D.watch, u),
  };
  const gone = (k) => m.letGo?.[k];
  const kept = [['hat', p.hat], ['mask', p.mask], ['cane', p.hand], ['whip', p.shield]].filter(([k]) => gone(k)).map(([, o]) => [o, o.position.clone(), o.quaternion.clone()]);
  const back = () => kept.forEach(([o, a, q]) => { o.position.copy(a); o.quaternion.copy(q); });
  back();
  his(m, dt, C, N, null);
  back();
  letFall(m, 'cane', p.hand, u, { from: D.cane, long: 0.55, to: [0.72, 0.1, 0.3], turn: [PI / 2, 0.5, 0], over: 0.02, rock: 0.1 });
  letFall(m, 'whip', p.shield, u, { from: D.whip, long: 0.5, to: [-0.62, 0.06, 0.1], turn: [PI / 2, -0.7, 0], over: 0.02, rock: 0.1 });
  // (On its crown's side, and it rolls in a little.)
  letFall(m, 'hat', p.hat, u, { from: D.drops, long: 0.5, to: [-1.02, 0.2, 0.3], turn: [PI / 2 - 0.1, 0.5, 0], over: 0.05, rock: 0.22 });
  letFall(m, 'mask', p.mask, u, { from: D.lets, long: 0.5, to: [0.3, 0.05, 0.92], turn: [-PI / 2 + 0.16, 0.3, 0], over: 0.06, rock: 0.3 });
  p.hand.visible = p.shield.visible = true;
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: B, burns: true, fists: true, kind: RING_KIND, held: 'cane', shield: 'stock', second: true, skirts: 'skirts', skirtTop: -1,
  hem: { stiff: 50, damp: 6, wide: 0.1, long: { shin: 2.4 * U, room: 0.05 } }, gait: { stride: 1.06, lift: 0.13, wide: 0, swing: 0.8, round: 0.6 }, weapon: { slide: 2.4 * U },
  extra(p, hang) {
    p.hat = hang(p.head, HAT.at, 'hat');
    p.mask = hang(p.head, MASK.at, 'mask');
    for (const [s, k] of [[1, 'R'], [-1, 'L']]) hang(p.body, [s * 7.2, 13.4, -0.1], `pad${k}`);
    p.chase = [0, 1, 2].map((i) => hang(p.hand, [0, 0, 0], `chase${i}`));
    p.watch = hang(p.hip.parent, [0, 0, 0], 'watch');
    p.lash = [];
    let on = p.shield;
    for (let i = 0; i < LINKS; i++) p.lash.push((on = hang(on, i ? [0, -LINK, 0] : [0, WHIP.top, 0], i < LINKS - 2 ? 'lash' : 'cracker')));
    p.lash.forEach((j) => { j.children[0].scale.y = 0.72; });
    // (It is no part of the stock, when that is kept off the floor.)
    p.lash[0].removeFromParent();
  },
};
export function buildRingmaster() {
  const model = buildMan(ringmasterForm(), LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  p.shield.add(p.lash[0]);
  model.walk.busy = /wind|caneflourish|whipcrack|hattrick|limelight|curtaincall|greatestshow|recover|stagger/;
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  p.bust = p.head;
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
export const caneTop = (m, y, o = _a) => m.model.parts.hand.localToWorld(o.set(0, y * U, 0)).clone();
