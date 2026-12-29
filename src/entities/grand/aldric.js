import { Group, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon, spring } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { cornersOf, hangCloth, placeOf, poseFighter } from '../fighterMoves.js';
import { layHand, placed } from '../handTo.js';
import { plates } from '../knightRig.js';
import { buildMan, poseMan, stance, swing } from '../man.js';
import { groundAt, many } from '../manyLegs.js';
import { monsterEvents } from '../monsterDice.js';
import { plumb } from '../plumb.js';
import { mix } from '../tornBlock.js';
import { ALDRIC_AT, ALDRIC_BONES, ALDRIC_U, CAPE, SWORD, aldricForm } from './aldricForm.js';
import { UPRIGHT, bothHands, pointed } from './bothHands.js';
import { along } from './fighterBody.js';

/**
 * How Ser Aldric Vane, the Bleeding Knight, goes about it (his body is src/entities/grand/aldricForm.js; what his attacks do to the hall is
 * src/entities/grand/bosses/bleedingknight.js).
 *
 * He swore to keep the gate until his lord was dead. He walks it with his sword on his shoulder and red in every step; and when somebody has come in he has it before him, with both
 * hands, and would rather not. He goes down on a knee and holds the sword out to his lord on his two hands, and nobody takes it; counts them on his cord, a bead to each; puts his hand to
 * the rose over his heart, and looks at it; and does the honours of the gate, for no one. He breaks it over his knee. It mends.
 *
 * Struck down, he stands it before him and goes on his knee to it. He puts up his visor. It stops.
 *
 * (Where his sword is stands in what are his right arm's channels: src/entities/grand/bothHands.js.)
 */
const { abs, acos, cos, floor, max, min, PI, sin } = Math;
const U = ALDRIC_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** To his left, level: how one holds a thing out to be looked at, or to be broken. */
const ACROSS = -PI / 2;

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

/** On his shoulder. */
const CALM = stance({ lean: -0.02, twist: 0.04, turn: 0.02, crouch: 0.006, rx: 1.02, ry: 3.06, rz: 1.0, rb: -2.02, ra: 0.1, rr: 0, lx: 0.06, ly: 0, lz: 0.17, le: -0.42, two: 0, x0: 0.02, z0: 0.02, x1: -0.02, z1: -0.02, hx: 0.05 });
/** Across him, the point of it up and to his left: he cannot help it. */
const UP = stance({ lean: 0.1, twist: 0.12, turn: 0.1, crouch: 0.07, rx: 0.6, ry: 3.3, rz: 1.36, rb: -0.95, ra: -0.6, rr: 0, two: 1, x0: -0.04, z0: 0.2, x1: 0.05, z1: -0.22, hx: 0.05 }, CALM);
const STRUCK = stance({ lean: -0.2, twist: 0.3, turn: 0.14, roll: 0.05, crouch: 0.1, fwd: -0.06, rx: 1.3, ry: 3.2, rz: 0.9, rb: -1.1, ra: 0.6, two: 0, lx: -0.7, lz: 0.9, le: -0.8, z0: 0.16, z1: -0.34, hx: -0.22, hy: 0.3, hz: 0.16 }, UP);

/** Back behind his right shoulder, laid flat; through whoever it is; and round. */
const BACK = stance({ lean: 0.06, twist: 0.85, turn: 0.42, crouch: 0.17, fwd: -0.05, rx: 1.81, ry: 3.72, rz: 0.25, rb: -0.44, ra: 2.34, rr: ACROSS, two: 1, x0: -0.06, z0: 0.3, x1: 0.1, z1: -0.3, hx: 0.02 }, UP);
const THROUGH = stance({ lean: 0.36, twist: -0.13, turn: -0.06, crouch: 0.2, fwd: 0.09, rx: -0.12, ry: 2.68, rz: 2.26, rb: -0.05, ra: 0.16, rr: ACROSS, two: 1, x0: -0.08, z0: 0.4, x1: 0.1, z1: -0.34, hx: 0.02 }, UP);
const ROUND = stance({ lean: 0.3, twist: -0.94, turn: -0.42, crouch: 0.2, fwd: 0.08, rx: -1.33, ry: 2.97, rz: 1.63, rb: -0.41, ra: -1.66, rr: ACROSS, two: 1, x0: -0.08, z0: 0.4, x1: 0.1, z1: -0.34, hx: 0.04 }, UP);
/** Under his arm, and his other one before him as if there were a shield on it. */
const COUCHED = stance({ lean: 0.22, twist: 0.5, turn: 0.3, crouch: 0.24, fwd: -0.14, rx: 1.28, ry: 3.24, rz: -0.1, rb: -0.02, ra: -0.1, rr: 0, two: 0, lx: -1, ly: 0, lz: 0.2, le: -1.35, x0: -0.05, z0: 0.34, x1: 0.08, z1: -0.4, hx: 0.04 }, UP);
const RIDES = stance({ lean: 0.46, tip: 0.16, twist: 0.2, turn: 0.1, crouch: 0.12, fwd: 0.08, rx: 1.24, ry: 3.1, rz: 1.1, rb: 0.03, ra: -0.09, rr: 0, two: 0, lx: -0.9, ly: 0, lz: 0.24, le: -1.4, hx: -0.02 }, UP);
const HOME = stance({ lean: 0.5, tip: 0.2, twist: -0.5, turn: -0.24, crouch: 0.22, fwd: 0.16, rx: 0.7, ry: 3.2, rz: 2.5, rb: -0.02, ra: 0, rr: 0, two: 0, lx: 0.6, ly: 0, lz: 0.5, le: -0.6, x0: -0.06, z0: -0.4, x1: 0.08, z1: 0.5, hx: -0.02 }, UP);
/** Point down, as high as he can; and in, and him on his knee behind it. */
const RAISES = stance({ lean: -0.12, twist: 0, turn: 0, crouch: 0.01, fwd: 0.02, rx: 0.1, ry: 5.5, rz: 1.2, rb: PI / 2, ra: 0, rr: 0, two: 1, x0: -0.03, z0: 0.12, x1: 0.05, z1: -0.16, hx: -0.34 }, UP);
const DRIVES = stance({ lean: 0.42, tip: 0.08, twist: 0, turn: 0, crouch: 0.44, fwd: -0.02, rx: 0.02, ry: 2.6, rz: 1.62, rb: PI / 2, ra: 0, rr: 0, two: 1, x0: -0.05, z0: 0.36, x1: 0.06, z1: -0.44, hx: 0.22 }, UP);
const LEANS = stance({ lean: 0.44, rz: 1.74, hx: 0.42 }, DRIVES);
const DRAWN = stance({ lean: 0.16, crouch: 0.2, rx: 0.3, ry: 3.9, rz: 2, rb: 0.5, ra: -0.3, hx: 0.1 }, DRIVES);
/** Level before him on both hands; over his head, and his knee up; down across it; and there are two of them. */
const LEVEL = stance({ lean: -0.02, twist: 0, turn: 0, crouch: 0.01, rx: 1.9, ry: 3.9, rz: 1.35, rb: 0, ra: ACROSS, rr: 0, two: 1, x0: 0, z0: 0.02, x1: 0.02, z1: -0.04, hx: 0.24 }, UP);
const HIGH = stance({ lean: -0.16, twist: 0, turn: 0, crouch: 0, fwd: -0.02, rx: 1.86, ry: 5.7, rz: 0.96, rb: 0, ra: ACROSS, rr: 0, two: 1, x0: 0.02, z0: 0.22, u0: 0.24, x1: 0.02, z1: -0.04, hx: -0.26 }, UP);
const BREAKS = stance({ lean: 0.36, twist: 0, turn: 0, crouch: 0.05, fwd: 0, rx: 1.76, ry: 2.96, rz: 1.35, rb: -0.24, ra: ACROSS, rr: 0, two: 1, x0: 0.02, z0: 0.44, u0: 0.5, x1: 0.02, z1: -0.06, hx: 0.3 }, UP);
const APART = stance({ lean: -0.06, twist: 0.04, turn: 0, crouch: 0.12, fwd: 0.03, rx: 1.9, ry: 3.9, rz: 1.2, rb: -0.5, ra: 0.9, rr: 0, two: 1, x0: -0.06, z0: 0.26, x1: 0.08, z1: -0.22, hx: -0.2 }, UP);
/** End to end again, before his eyes. */
const MEETS = stance({ lean: 0.04, crouch: 0.1, rx: 1.9, ry: 3.76, rz: 1.5, rb: 0, ra: ACROSS, hx: 0.3 }, APART);
/** Three, and there is no more than a breath between them. */
const ONE = stance({ lean: 0.12, twist: 0.8, turn: 0.4, crouch: 0.18, rx: 1.8, ry: 3.4, rz: 0.4, rb: -0.3, ra: 2.28, rr: ACROSS, two: 1, x0: -0.06, z0: 0.26, x1: 0.1, z1: -0.28, hx: 0.02 }, UP);
const TWO = stance({ lean: 0.2, twist: -0.94, turn: -0.36, crouch: 0.18, rx: -1.33, ry: 3.4, rz: 1.6, rb: -0.6, ra: -1.6, rr: ACROSS, two: 1, x0: -0.06, z0: 0.3, x1: 0.1, z1: -0.28, hx: 0.02 }, UP);
const THREE = stance({ lean: 0.02, twist: 0.7, turn: 0.32, crouch: 0.14, rx: 1.7, ry: 4.2, rz: 1, rb: -1.1, ra: 1.9, rr: ACROSS, two: 1, x0: -0.06, z0: 0.3, x1: 0.1, z1: -0.28, hx: 0 }, UP);
const LIFTS = stance({ lean: 0.14, twist: 0, turn: 0, crouch: 0.16, rx: 0.1, ry: 3.8, rz: 2.2, rb: -0.7, ra: 0, rr: ACROSS, two: 1, x0: -0.06, z0: 0.3, x1: 0.1, z1: -0.28, hx: 0 }, UP);
const LOOSE = stance({ lean: 0.34, twist: -0.12, turn: -0.04, crouch: 0.2, fwd: 0.08, rx: -0.12, ry: 2.8, rz: 2.3, rb: 0.02, ra: 0.12, rr: -1.2, two: 1, x0: -0.08, z0: 0.42, x1: 0.1, z1: -0.36, hx: 0 }, UP);

/**
 * And of his sword: `left`, how far up it his left hand is; `sunk`, how deep in the floor it may be; `snap`, how far it is bent where it breaks; `part`, how far the rest of it has gone
 * with his other hand: its broken end at tx, ty, tz (tens of units), pointing tb and ta. `runs`: how hard it does.
 */
const REST = { left: SWORD.left, sunk: 0, snap: 0, part: 0, tx: 0, ty: 3, tz: 1.4, tb: 0, ta: ACROSS, runs: 0 };
export const MOVES = {
  redcleave: {
    wind: 0.85,
    rows: [[-0.85, null], [-0.42, BACK], [-0.15, BACK], [0, THROUGH, 'in'], [0.13, ROUND, 'out'], [0.38, ROUND], [0.95, null]],
    more: [[-0.85, null], [-0.3, { runs: 0.6 }], [0, { runs: 1 }], [0.6, null]],
  },
  tilt: {
    wind: 0.95,
    rows: [[-0.95, null], [-0.5, COUCHED], [-0.06, COUCHED], [0.06, RIDES, 'out'], [0.4, RIDES], [0.56, HOME, 'in'], [0.72, HOME], [1.15, null]],
    more: [[-0.95, null], [0, { runs: 0.7 }], [0.5, { runs: 1 }], [1, null]],
  },
  bleedground: {
    wind: 1.15,
    rows: [[-1.15, null], [-0.6, RAISES], [-0.16, RAISES], [0, DRIVES, 'in'], [0.2, LEANS, 'out'], [0.6, LEANS], [0.76, DRIVES], [1, DRAWN], [1.35, null]],
    more: [[-1.15, null], [-0.6, { runs: 0.5 }], [-0.1, { runs: 0.8 }], [-0.03, { sunk: 26, runs: 1 }], [0.76, { sunk: 26, runs: 1 }], [0.94, null]],
  },
  brokenoath: {
    wind: 1.15,
    rows: [[-1.15, null], [-0.74, LEVEL], [-0.5, LEVEL], [-0.2, HIGH], [-0.13, HIGH], [0, BREAKS, 'in'], [0.05, BREAKS], [0.2, APART, 'out'], [0.38, APART], [0.62, MEETS], [0.8, MEETS], [1.3, null]],
    more: [
      [-1.15, null], [-0.74, { left: 31 }], [-0.012, { left: 31, runs: 1 }], [0, { left: 31, snap: 0.5, runs: 1 }], [0.012, { left: 31, part: 1, tx: -0.36, ty: 3.5, tz: 1.35, tb: 0.3, runs: 1 }], [0.05, { left: 31, part: 1, tx: -0.36, ty: 3.4, tz: 1.35, tb: 0.36, runs: 1 }],
      [0.2, { left: 31, part: 1, tx: -1.4, ty: 3.6, tz: 1.3, tb: -0.5, ta: -1.1, runs: 1 }], [0.38, { left: 31, part: 1, tx: -1.4, ty: 3.6, tz: 1.3, tb: -0.5, ta: -1.1, runs: 1 }], [0.62, { left: 31, part: 1, tx: -0.8, ty: 3.76, tz: 1.5, runs: 1 }],
      [0.76, { left: 31, runs: 1 }], [0.84, { left: 31, runs: 1 }], [1.1, { runs: 0.6 }], [1.3, null],
    ],
  },
  crescent: {
    wind: 1,
    rows: [[-1, null], [-0.7, ONE], [-0.64, ONE], [-0.54, LOOSE, 'in'], [-0.45, TWO, 'out'], [-0.4, TWO], [-0.31, LIFTS, 'in'], [-0.22, THREE, 'out'], [-0.14, THREE], [0, LOOSE, 'in'], [0.12, ROUND, 'out'], [0.34, ROUND], [0.95, null]],
    more: [[-1, null], [-0.7, { runs: 0.6 }], [0, { runs: 1 }], [0.6, null]],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to himself, by how far into it he is, 0 to 1 ------------------------------------------------------------ */

/** Down on his knee, and it is on his two hands before him; and he waits for it to be taken. */
export const OFFERS = { down: [0.06, 0.24], up: [0.74, 0.94], out: [0.24, 0.36, 0.64, 0.72] };
const kneels = within(...OFFERS.down, ...OFFERS.up);
const offers = within(...OFFERS.out);
/** Bead by bead. */
export const BEADS = { up: [0.1, 0.28], first: 0.32, each: 0.065, n: 6, down: [0.74, 0.92] };
const prays = within(...BEADS.up, ...BEADS.down);
const beadAt = (u) => clamp((u - BEADS.first) / BEADS.each, 0, BEADS.n);
/** To where it comes from; and before his eyes. */
export const HEART = { to: [0.1, 0.28], looks: [0.4, 0.5], down: [0.74, 0.92] };
const touches = within(...HEART.to, ...HEART.looks);
const looks = within(...HEART.looks, ...HEART.down);
/** Up before his face, and he bows to them; and there is nobody. */
export const HONOURS = { up: [0.1, 0.26], bows: [0.36, 0.46, 0.54, 0.64], down: [0.74, 0.92] };
const honours = within(...HONOURS.up, ...HONOURS.down);
const bows = within(...HONOURS.bows);

const OFFERED = stance({ lean: 0.12, tip: 0.04, twist: 0, turn: 0, crouch: 0.45, fwd: -0.02, rx: 1.86, ry: 2.6, rz: 1.5, rb: 0, ra: ACROSS, rr: PI / 2, two: 1, x0: -0.04, z0: 0.36, x1: 0.05, z1: -0.44, hx: 0.3 }, CALM);
const SALUTE = stance({ lean: -0.03, twist: 0, turn: 0, crouch: 0, rx: 0.2, ry: 4.1, rz: 1.25, rb: UPRIGHT, ra: 0, rr: PI / 2, two: 1, x0: 0.05, z0: 0, x1: -0.05, z1: 0, hx: 0 }, CALM);
const mixed = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));

export const ALDRIC_KIND = {
  calm: CALM, up: UP,
  poses: { STRUCK, BACK, THROUGH, ROUND, COUCHED, RIDES, HOME, RAISES, DRIVES, LEANS, DRAWN, LEVEL, HIGH, BREAKS, APART, MEETS, ONE, TWO, LIFTS, THREE, LOOSE, OFFERED, SALUTE },
  run: { lean: 0.2, crouch: 0.04, ry: 3.7, rz: 1.5, rb: -1.05 },
  habits: [
    ({ into: u }) => { const k = kneels(u); const o = offers(u); return { ...mixed(OFFERED, k), ry: lerp(CALM.ry, 2.6 + 0.5 * o, k), rz: lerp(CALM.rz, 1.5 + 0.35 * o, k), hx: lerp(CALM.hx, 0.2 + 0.4 * o, k), lean: lerp(CALM.lean, 0.12 + 0.12 * o, k) }; },
    ({ into: u }) => { const k = prays(u); const b = beadAt(u); return { hx: CALM.hx + (0.36 + 0.07 * sin((b % 1) * PI)) * k, hy: -0.16 * k, lean: CALM.lean + 0.05 * k, lz: 0.17, crouch: 0.01 }; },
    ({ into: u }) => { const [a, b] = [touches(u), looks(u)]; return { hx: CALM.hx + 0.42 * b + 0.16 * a, hy: -0.24 * b, lean: CALM.lean + 0.08 * a + 0.04 * b, twist: 0.04 - 0.08 * b }; },
    ({ into: u }) => { const k = honours(u); const b = bows(u); return { ...mixed(SALUTE, k), lean: lerp(CALM.lean, -0.03 + 0.24 * b, k), hx: CALM.hx + 0.3 * b, rz: lerp(CALM.rz, 1.25 + 0.25 * b, k) + 1.1 * sin(k * PI), rb: lerp(CALM.rb, UPRIGHT + 0.12 * b, k) }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 1.9, every: 7, slouch: 0.05 },
  each: (m, dt, C, s, wind, blow) => his(m, dt, C, now(m, C, s, wind, blow)),
  fall: { gone: 0 },
};
const habitsOf = (m) => ALDRIC_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
const NONE = [0, 0, 0, 0];
/** What his sword is at. */
function now(m, C, s, wind, blow) {
  const O = MOVES[blow];
  const own = habitsOf(m);
  const u = C.into ?? 0;
  if (!O || s == null) return { ...REST, left: lerp(REST.left, 31, own[0] * smooth(clamp(kneels(u) * 1.6, 0, 1))), s: null, own, u };
  return { ...along(O.more, REST, s, wind, O.wind), O, blow, own: NONE, u, s, w: s < 0 ? (s * O.wind) / wind : s };
}
/** What he keeps from one frame to the next. */
const bodyOf = (m) => (m.vigil ||= { up: 0, sway: { x: { x: 0, v: 0 }, z: { x: 0, v: 0 } }, shook: 0, lit: 0.9, trail: [], age: 0, bead: 0 });

const _a = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _s = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const units = (o, x, y, z) => o.set(x * U, y * U, z * U);
const { grips, nearer, sways, upHaft } = bothHands(U, ALDRIC_BONES);

/* ------------------------------------------------------------ his sword ------------------------------------------------------------ */

function wields(m, dt, C, now) {
  const B = bodyOf(m);
  const { parts: p, walk: W } = m.model;
  const { sp } = m.fighting;
  const { pole, tip } = p;
  const hurt = clamp(C.hk || 0, 0, 1);
  const ground = (W?.drop || 0) / (m.baseScale || 1);
  units(pole.position, sp.rx * 10, sp.ry * 10, sp.rz * 10).add(sways(m, _a));
  // From his shoulder to where he wants it, it comes over before him.
  const over = now.s == null ? sin(smooth(clamp(B.up, 0, 1)) * PI) : 0;
  pole.position.add(units(_a, 2 * over, 5 * over, 5 * over));
  // Clear of his knees as he comes.
  const goes = now.s == null && !m.dead ? smooth(clamp(C.pace * 3, 0, 1)) * B.up : 0;
  pole.position.add(units(_a, 0, 4 * goes, 2.4 * goes));
  if (hurt > B.shook + 0.2) { B.sway.x.v -= 3; B.sway.z.v += 2.4; }
  B.shook = hurt;
  pointed(sp, 0, pole.quaternion).premultiply(_q.setFromAxisAngle(X, clamp(spring(B.sway.x, 0, 120, 11, dt), -0.4, 0.4))).premultiply(_q.setFromAxisAngle(Z, clamp(spring(B.sway.z, 0, 120, 11, dt), -0.4, 0.4)));
  const two = smooth(clamp(sp.two, 0, 1));
  const whole = now.part < 0.5;
  nearer(m, [['L', now.left, whole ? two : 0], ['R', 0, 1]]);
  let low = Infinity;
  for (const v of whole ? m.model.pole : m.model.hilt) low = min(low, _a.copy(v).applyQuaternion(pole.quaternion).y);
  pole.position.y = max(pole.position.y, ground + 0.01 - now.sunk * U - low);
  /* The rest of it. */
  upHaft(m, SWORD.breaks, tip.position);
  tip.quaternion.copy(pole.quaternion).multiply(_q.setFromAxisAngle(X, now.snap));
  if (now.part > 0) {
    units(_v, now.tx * 10, now.ty * 10, now.tz * 10).add(sways(m, _a));
    tip.position.lerp(_v, now.part);
    tip.quaternion.slerp(pointed({ rb: now.tb, ta: 0, ra: now.ta, rr: sp.rr }, 0, _r), now.part);
  }
  grips(m, 'R', 0, 1);
  if (now.part > 0 || now.snap > 0) grips(m, 'L', now.left - SWORD.breaks, two, 0.5, tip); else grips(m, 'L', now.left, two);
}

/** By habits: with the cord; at his heart; and before his eyes. */
function hands(m, dt, { own, u }) {
  const { root, parts: p } = m.model;
  const pray = own[1] * prays(u);
  if (pray > 0.002) layHand(m, 'L', units(_a, -3.2, 38.4, 13), _d.set(0.35, 1, 0.1), _p.set(0.9, -0.2, -0.5), smooth(pray), 0, 0.5);
  const at = own[2] * touches(u);
  const see = own[2] * looks(u);
  if (at + see > 0.002) {
    const k = see / (at + see);
    placed(m, p.rose, _a, 0, -0.4 * U, 3.4 * U).lerp(units(_v, -5, 39, 16.5), smooth(k)).z += 2 * U * sin(k * PI);
    layHand(m, 'L', _a, _d.set(lerp(0.7, 0.3, k), lerp(0.5, 1, k), lerp(-0.2, 0.2, k)), _p.set(lerp(0.2, 0.3, k), 0, -1), smooth(clamp(at + see, 0, 1)), 0, 0.7);
  }
  // The cord hangs from his wrist, and goes on by a bead.
  const B = bodyOf(m);
  const b = beadAt(u);
  B.bead = own[1] > 0.5 ? floor(b) + smooth(clamp(((b % 1) - 0.6) / 0.4, 0, 1)) : 0;
}

/* ------------------------------------------------------------ what hangs on him ------------------------------------------------------------ */

/** How far his visor goes up. */
const OPEN = -1.2;
const CAPS = 0.5;
function hangs(m, dt, C, { own }) {
  const { root, parts: p, walk: W } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const [fb, lr] = plates(m, dt, C);
  for (const cap of [p.capL, p.capR]) { const a = 2 * acos(clamp(abs(cap.quaternion.w), 0, 1)); if (a > CAPS) cap.quaternion.slerp(_q.identity(), 1 - CAPS / a); }
  const back = p.hip.rotation.x + p.body.rotation.x;
  const head = p.head.rotation.x + back;
  swing(m, 'plume', p.plume, dt, { x: clamp(max(0, fb) * 1.2 - head * 0.6 + 0.03 * sin(t * 1.2), -0.5, 0.9), z: lr * 1.2 - p.head.rotation.z * 0.7, stiff: 50, damp: 5 });
  // His cloak: straight down however he leans, out behind him as he goes; and as much of it on the floor as there is no room for.
  swing(m, 'cape', p.cape, dt, { x: clamp(-back * 0.94 + max(0, fb) * 0.7 + 0.03 + 0.02 * sin(t * 0.8), -0.95, 0.8), z: clamp(lr * 0.8 - (p.hip.rotation.z + p.body.rotation.z) * 0.9, -0.4, 0.4), stiff: 40, damp: 7 });
  const ground = (W?.drop || 0) / (m.baseScale || 1);
  placeOf(p.body, root, _m);
  const high = (_v.copy(p.cape.position).applyMatrix4(_m).y - ground) / U;
  p.cape.scale.y = clamp((high - 1.2) / (CAPE.long * max(0.5, cos(p.cape.rotation.x + back))), 0.3, 1);
  plumb(m, 'cord', p.cord, dt, { x: fb * 0.8, z: lr * 1.4, low: -2.6, high: 2.6, stiff: 80, damp: 5 });
  p.cord.quaternion.multiply(_q.setFromAxisAngle(Y, 0.42 * B.bead + 0.3 * sin(t * 0.7)));
  hems(m);
}
/** What is left of his surcoat is as long as there is room for over the floor. */
const hems = (m) => { const { fighter: F, parts: p } = m.model; const high = F.base.position.y / U; p.skirts.scale.y = clamp((high - 0.8) / 25.6, 0.36, 1); p.tail.scale.y = clamp((high - 0.8) / 19.4, 0.4, 1); };

/* ------------------------------------------------------------ and what does not stay on him ------------------------------------------------------------ */

const PRINTS = 14;
const NOWHERE = new Matrix4().makeScale(0, 0, 0);
/** Where he has stood. They stay a good while. */
function steps(m, dt) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  if (!p.prints) return;
  const t = (B.age += dt);
  p.hip.getWorldPosition(_s);
  NOWHERE.setPosition(_s);
  for (let i = 0; i < PRINTS; i++) {
    const q = B.trail[i];
    let at = NOWHERE;
    if (q) {
      const k = (m.baseScale || 1) * (1 - ramp(7, 10, t - q.t)) * ramp(-0.01, 0.1, t - q.t);
      if (k > 0.01) at = _n.compose(_v.set(q.x, q.y + 0.012, q.z), _q.setFromAxisAngle(Y, q.yaw), _w.set(k, k, k));
    }
    for (const o of p.prints) { o.setMatrixAt(i, at); o.instanceMatrix.needsUpdate = true; }
  }
}
/** Each foot, as it is set down. */
function tread(m, L) {
  const B = bodyOf(m);
  const z = Math.sign(L.x - m.x || 1);
  B.trail[(B.next = ((B.next ?? -1) + 1) % PRINTS)] = { x: L.x, y: groundAt(m, L.x, L.z), z: L.z, yaw: (m.vyaw ?? m.yaw) + 0.08 * z, t: B.age };
  const g = m.game;
  if (m.model.walk.speed > 1) g?.fx?.dust?.(L.x, L.y, L.z, 2, 0.9, 0x5a2a30);
}
const REDS = [0xa80c20, 0x6a0612, 0xe02838];
/** Where it comes from: [the part, where on it]. */
const JOINTS = [['elbowL', -1, -3, -2], ['elbowR', 1, -3, -2], ['kneeL', 0, -3, 2.6], ['kneeR', 0, -3, 2.6], ['rose', 0, -2, 1.6], ['handL', 0, -2, 0]];
function sheds(m, now) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { parts: p } = m.model;
  const more = m.raging ? 2 : 1;
  for (const { R } of monsterEvents(m, 'bleeds', 7 * more, true)) {
    const [k, x, y, z] = JOINTS[(R() * JOINTS.length) | 0];
    p[k].localToWorld(units(_v, x, y, z));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.2, -0.4, (R() - 0.5) * 0.2, REDS[(R() * 3) | 0], 0.06 + 0.05 * R(), 0.9, 6);
  }
  for (const { R } of monsterEvents(m, 'weeps', 5 + 30 * now.runs, true)) {
    const y = SWORD.guard + 4 + R() * 38;
    (y > SWORD.breaks ? p.tip : p.pole).localToWorld(units(_v, 0, y > SWORD.breaks ? y - SWORD.breaks : y, 1.6));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, -0.3, (R() - 0.5) * 0.4, REDS[(R() * 3) | 0], 0.06 + 0.05 * R(), 0.8, 6);
  }
}
function shines(m, dt, now) {
  const B = bodyOf(m);
  const t = clock(m);
  const rage = m.raging ? 0.3 : 0;
  // It goes as his heart does; and that is slow, till it is not.
  const beat = max(0, sin(t * (m.raging ? 7 : 3.4))) ** 6;
  const { fire, parts: p } = m.model;
  B.lit = lerp(B.lit, 0.84 + 0.1 * B.up + rage + 0.42 * now.runs + 0.12 * beat, soon(dt, 14));
  fire.color.setRGB(min(1.5, B.lit), B.lit * B.lit * 0.9, B.lit * B.lit * 0.9);
  const k = 1 + 0.07 * beat + 0.05 * rage;
  p.rose.scale.setScalar(k);
}

/** Everything of his that is not a man's, this frame. */
function his(m, dt, C, now) {
  const B = bodyOf(m);
  B.up = m.man?.up || 0;
  wields(m, dt, C, now);
  hands(m, dt, now);
  hangs(m, dt, C, now);
  shines(m, dt, now);
  steps(m, dt);
  sheds(m, now);
}

/* ------------------------------------------------------------ and lets go ------------------------------------------------------------ */

/** Stands it on its point; goes down to it; his hand goes to his visor, and puts it up; he looks; it stops, and his rose has no more red in it; he shuts his eyes, and has it in both hands. */
export const DONE = { plants: [0.12, 0.46], sinks: [0.46, 0.62], kneels: [0.5, 1], goes: [1.1, 1.42], opens: [1.46, 1.86], leaves: [2, 2.4], looks: [1.7, 2.2], stops: [2.3, 3], pales: [2.5, 3.1], shuts: 3.1, bows: [3.15, 3.9], gone: 4.5 };
const PLANTED = stance({ lean: 0.06, twist: 0, turn: 0, crouch: 0.06, rx: 0.1, ry: 4.9, rz: 1.5, rb: PI / 2, ra: 0, rr: 0, two: 1, x0: -0.03, z0: 0.18, x1: 0.05, z1: -0.2, hx: 0.16 }, UP);
const KNELT = stance({ lean: 0.16, tip: 0.04, twist: 0, turn: 0, crouch: 0.45, fwd: -0.03, rx: 0.02, ry: 2.7, rz: 1.62, rb: PI / 2, ra: 0, rr: 0, two: 1, x0: -0.05, z0: 0.36, x1: 0.06, z1: -0.44, hx: 0.12 }, PLANTED);
const LOOKS_UP = stance({ lean: 0.04, hx: -0.3 }, KNELT);
const DOWN = stance({ lean: 0.24, hx: 0.5 }, KNELT);
/** How deep it goes. */
const DEEP = 21;
export function letsGo(m, dt, u) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (m.model.walk) m.model.walk.drop = 0;
  B.up = 1;
  let pose = mix(STRUCK, PLANTED, ramp(...DONE.plants, u));
  pose = mix(pose, KNELT, smooth(ramp(...DONE.kneels, u)));
  pose = mix(pose, LOOKS_UP, ramp(...DONE.looks, u));
  pose = mix(pose, DOWN, smooth(ramp(...DONE.bows, u)));
  // It hurts him to go down; and after that it does not.
  const C = poseFighter(m, dt, pose, { t: clock(m) + u, hk: 0, look: 0, rate: 14, calm: 0, breaths: 0.7 * (1 - ramp(3.4, 4, u)) });
  C.hk = 0;
  C.pace = 0;
  hangCloth(m, dt);
  const stops = ramp(...DONE.stops, u);
  const now = { ...REST, sunk: DEEP * ramp(...DONE.sinks, u), runs: 0.8 * (1 - ramp(0.8, 2, u)), s: null, own: NONE, u: 0 };
  p.visor.rotation.x = OPEN * smooth(ramp(...DONE.opens, u));
  wields(m, dt, C, now);
  /* His left hand, to his visor and with it; and back. */
  const w = smooth(ramp(...DONE.goes, u)) * (1 - smooth(ramp(...DONE.leaves, u)));
  if (w > 0.002) layHand(m, 'L', placed(m, p.visor, _a, -3.2 * U, -2.6 * U, 5.4 * U), _d.set(0.5, 0.8, 0.3), _p.set(0.7, 0.1, -0.7), w, 0, 0.8);
  hangs(m, dt, C, now);
  /* It stops. */
  if (stops < 1) { shines(m, dt, now); sheds(m, now); }
  const lit = B.lit * (1 - stops) + 0.1 * stops;
  if (stops > 0) m.model.fire.color.setRGB(min(1.5, lit), lit * lit * 0.9, lit * lit * 0.9);
  const pale = smooth(ramp(...DONE.pales, u));
  p.rose.visible = pale < 0.98;
  p.rose.scale.setScalar(1 - 0.5 * pale);
  p.white.visible = pale > 0.02;
  p.white.scale.setScalar(0.5 + 0.54 * pale);
  p.lids.visible = u > DONE.shuts;
  steps(m, dt);
  /* What there was of it is under him. */
  const wide = (m.baseScale || 1) * 1.5 * smooth(ramp(0.7, 3, u));
  p.hip.getWorldPosition(_s);
  if (wide > 0.01) _n.compose(_v.set(_s.x, groundAt(m, _s.x, _s.z) + 0.02, _s.z), _q.setFromAxisAngle(Y, m.yaw || 0), _w.set(wide, m.baseScale || 1, wide)); else _n.copy(NOWHERE.setPosition(_s));
  for (const o of p.pools) { o.setMatrixAt(0, _n); o.instanceMatrix.needsUpdate = true; }
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

const FLAP = { stiff: 52, damp: 6 };
const LOOK = {
  unit: U, bones: ALDRIC_BONES, burns: true, fists: true, kind: ALDRIC_KIND, skirts: 'skirts', skirtTop: -1.5, hem: FLAP,
  cloths: { tail: { ...FLAP, top: -1.5, behind: true }, cape: { top: -2, wide: 0.5, stiff: 34, damp: 5.5, behind: true } }, gait: { stride: 0.96, lift: 0.11, wide: 0.02 },
  extra(p, hang) {
    for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
      const mine = ([x, y, z]) => [x * s, y, z];
      p[`cap${k}`] = hang(p.body, mine(ALDRIC_AT.pauldron), `pauldron${k}`);
      p[`tas${k}`] = hang(p.hip, mine(ALDRIC_AT.tasset), `tasset${k}`);
    }
    p.tail = hang(p.hip, [0, 0, 0], 'tail');
    p.cape = hang(p.body, ALDRIC_AT.cape, 'cape');
    p.rose = hang(p.body, ALDRIC_AT.rose, 'rose');
    p.white = hang(p.body, ALDRIC_AT.rose, 'roseWhite');
    for (const o of [p.rose, p.white]) o.rotation.set(-0.06, -0.42, 0, 'YXZ');
    p.white.visible = false;
    p.visor = hang(p.head, ALDRIC_AT.visor, 'visor');
    p.lids = hang(p.head, [0, 5, 2.75], 'lids');
    p.lids.visible = false;
    p.plume = hang(p.head, ALDRIC_AT.plume, 'plume');
    p.cord = hang(p.handL, ALDRIC_AT.cord, 'cord');
    p.pole = hang(p.hip.parent, [CALM.rx * 10, CALM.ry * 10, CALM.rz * 10], 'sword');
    p.tip = hang(p.hip.parent, [CALM.rx * 10, CALM.ry * 10 + SWORD.breaks, CALM.rz * 10], 'point');
  },
};
/** What stays where it is put, whatever he does: it is hung on him, but keeps to the hall's own places. */
function fixed(root) {
  const g = new Group();
  g.updateMatrixWorld = () => { g.matrixWorld.identity(); for (const c of g.children) c.updateMatrixWorld(true); };
  root.add(g);
  return g;
}
export function buildAldric() {
  const form = aldricForm();
  const model = buildMan(form, LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  model.walk.busy = /wind|redcleave|bleedground|brokenoath|crescent|recover|stagger/;
  model.walk.tread = tread;
  // He turns on his heels, not on his spurs.
  for (const L of model.walk.legs) L.heel = 2.2 * U;
  p.strikers = [{ node: p.pole, kind: 'blade' }];
  p.bust = p.head;
  model.hilt = cornersOf(p.pole);
  model.pole = [...model.hilt, ...cornersOf(p.tip).map((v) => v.clone().add(units(_v, 0, SWORD.breaks, 0)))];
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  p.prints = many(fixed(root), form, 'print', model.mat, model.fire, PRINTS);
  p.pools = many(fixed(root), form, 'pool', model.mat, model.fire, 1);
  NOWHERE.setPosition(0, ALDRIC_BONES.hip * U, 0);
  for (const o of [...p.prints, ...p.pools]) for (let i = 0; i < o.count; i++) o.setMatrixAt(i, NOWHERE);
  return model;
}
