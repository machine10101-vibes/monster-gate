import { Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { cornersOf, hangCloth, poseFighter } from '../fighterMoves.js';
import { layHand, placed } from '../handTo.js';
import { buildMan, drift, poseMan, stance } from '../man.js';
import { monsterEvents } from '../monsterDice.js';
import { plumb } from '../plumb.js';
import { mix } from '../tornBlock.js';
import { BEARD_AT, BELL_LOW, BOLETE_BONES as B0, BOLETE_U as U, CHIMNEY, LAMPS, LAMP_LOW, POST, SHELF_AT, boleteForm } from './boleteForm.js';
import { bothHands, pointed } from './bothHands.js';
import { along } from './fighterBody.js';
import { letFall } from './letFall.js';

/**
 * How Grandfather Bolete, the Reeve of Mossbury, goes about it (his body is src/entities/grand/boleteForm.js; what he does to the hall is
 * src/entities/grand/bosses/bolete.js).
 *
 * He has done all of it before, and he does not hurry. He brings the gatepost down; he lays about him with it, one way and then the other, as one lays a hedge; he puts
 * one hand flat on the floor, and what is under the floor does as it is told; he knocks three times for what he is owed; and he takes the bell from his belt and calls
 * last orders. Smoke goes up from his chimney all the while, and his lanterns swing.
 *
 * Left alone, he reads the roll, and looks up after every name, and waits; he puts up a hand to still one of his lanterns; or he rocks on his heels with a hand on his
 * waistcoat, and blows rings. Struck down he lets the post go, and sits; his lanterns go out one after another, and last of all the window; and he is a hill, and things grow on him.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const units = (v, x, y, z) => v.set(x * U, y * U, z * U);

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

/** The post stands on its head at his right hand, and he has that hand on it. */
const STOOD = { rx: 2.02, ry: 2.64, rz: 0.7, re: 0, rb: PI / 2 - 0.2, ra: -PI / 2, rr: 0, two: 0 };
const CALM = stance({ lean: 0.02, crouch: -0.04, ...STOOD, lx: -0.1, ly: 0, lz: 0.46, le: -0.7, x0: -0.07, z0: 0.16, x1: 0.07, z1: -0.1, hx: 0.06 });
/** Across him in both hands, the heavy end low and out to his right. */
const UP = stance({ lean: 0.1, twist: 0.2, turn: 0.1, crouch: 0.03, rx: 0.3, ry: 1.9, rz: 2, re: -1.1, rb: 0.16, ra: 1, rr: PI / 2, two: 1, lx: -1.1, lz: 0.5, le: -1, x0: -0.1, z0: 0.24, x1: 0.1, z1: -0.2, hx: 0 }, CALM);
const ONE = { ...STOOD, rr: 0, rx: 2.1, rz: 0.9 };
const STRUCK = stance({ lean: -0.16, twist: 0.26, turn: 0.1, roll: 0.06, crouch: 0.06, ...ONE, lx: -0.9, lz: 1, le: -0.6, x0: -0.14, z0: 0.3, x1: 0.16, z1: -0.5, hx: -0.16, hz: 0.12 }, UP);

/** Up beside his cap, and as far back as it goes; down; and he has to get it out again. */
const HEFTS = stance({ lean: -0.12, tip: -0.03, twist: 0.86, turn: 0.4, roll: -0.08, crouch: 0.04, fwd: -0.1, rx: 1.8, ry: 2.7, rz: 1.5, re: -1.15, rb: -0.94, ra: 1.75, two: 1, x0: -0.2, z0: 0.5, x1: 0.24, z1: -0.5, hx: 0.06, hy: -0.4, hz: -0.1 }, UP);
const FELLS = stance({ lean: 0.43, tip: 0.06, twist: -0.24, turn: -0.1, crouch: 0.13, fwd: 0.3, rx: 0.2, ry: 1.66, rz: 2.3, re: -1.1, rb: 0.44, ra: 0, two: 1, x0: -0.24, z0: 0.72, x1: 0.24, z1: -0.34, hx: -0.2 }, UP);
const DRAGS = stance({ lean: 0.2, twist: 0.1, crouch: 0.14, fwd: 0.1, rx: 0.3, ry: 1.8, rz: 2, rb: 0.28, ra: 0.3, z0: 0.56, hx: 0.06 }, FELLS);
/** Round behind him; across; and back the other way with it. */
const REACHED = stance({ lean: 0.14, twist: 0.92, turn: 0.46, crouch: 0.14, fwd: -0.1, rx: 1.2, ry: 1.9, rz: 1.6, re: -1.1, rb: -0.1, ra: 2.3, two: 1, x0: -0.24, z0: 0.6, x1: 0.26, z1: -0.5, hx: 0, hy: -0.5 }, UP);
const LAYS = stance({ lean: 0.34, twist: -0.8, turn: -0.4, crouch: 0.18, fwd: 0.16, rx: -0.8, ry: 1.6, rz: 1.96, re: -1.1, rb: 0.06, ra: -1.2, two: 1, x0: -0.26, z0: 0.4, x1: 0.26, z1: 0.1, hx: -0.06, hy: 0.3 }, UP);
const LAYS_BACK = stance({ lean: 0.3, twist: 0.6, turn: 0.26, rx: 0.9, ry: 1.7, rz: 1.9, rb: 0, ra: 1.5, hy: -0.2, z0: 0.2, z1: -0.4 }, LAYS);
/** His left hand up, for quiet; and down on the floor. */
const HUSHES = stance({ lean: -0.14, twist: -0.3, turn: -0.12, crouch: 0, ...ONE, lx: -2.5, ly: 0, lz: 0.66, le: -0.24, x0: -0.14, z0: 0.3, x1: 0.16, z1: -0.3, hx: -0.14 }, UP);
const PRESSES = stance({ lean: 0.58, tip: 0.1, twist: 0.3, turn: 0.1, crouch: 0.16, fwd: 0.1, ...ONE, rz: 1.3, rx: 2.2, lx: -1, lz: 0.2, le: -0.1, x0: -0.3, z0: 0.46, x1: 0.3, z1: -0.4, hx: -0.44 }, UP);
/** Knocking: the post up, in his one hand, and down; and a look at the roof. */
const LIFTS = stance({ lean: -0.04, twist: 0.1, turn: 0.04, crouch: -0.02, ...ONE, ry: 3.5, rb: PI / 2, lx: -0.5, lz: 0.5, le: -0.9, hx: -0.1 }, UP);
const KNOCKS = stance({ lean: 0.1, twist: -0.04, turn: 0, crouch: 0.12, ...ONE, rb: PI / 2, lx: -0.6, lz: 0.5, le: -1, hx: -0.16 }, UP);
const OWED = stance({ lean: -0.14, twist: -0.3, turn: -0.14, crouch: 0.2, ...ONE, rb: PI / 2, lx: -1.3, ly: 0, lz: 0.6, le: -0.5, x0: -0.2, z0: 0.5, x1: 0.2, z1: -0.4, hx: -0.5 }, UP);
/** He takes it from his belt; up; and it is time. */
const FEELS = stance({ lean: 0.16, twist: 0.16, turn: 0.06, crouch: 0.06, ...ONE, hx: 0.24, hy: 0.3 }, UP);
const HOLDS_UP = stance({ lean: -0.1, twist: -0.24, turn: -0.1, roll: 0.07, crouch: -0.02, ...ONE, x0: -0.14, z0: 0.2, x1: 0.14, z1: -0.2, hx: -0.16, hy: 0.16 }, UP);
const CALLS = stance({ lean: 0.24, twist: 0.3, turn: 0.14, crouch: 0.2, ...ONE, x0: -0.24, z0: 0.6, x1: 0.22, z1: -0.4, hx: -0.24 }, UP);

/**
 * And what is not a man's. `down`: his left hand is flat on the floor; `bell`: it has the bell, at (bx, by, bz), `bt` how far that is swung; `roll`: it has the roll; `lit`: how
 * bright his lights are; `smoke`: how hard his chimney goes; `shake`: how his roof shakes.
 */
const REST = { down: 0, bell: 0, bx: -14, by: 15, bz: 11, bt: 0, lit: 0.9, smoke: 1, shake: 0 };
const AT_BELT = { bx: -13.4, by: 15, bz: 11 };
export const MOVES = {
  gatepost: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.56, HEFTS], [-0.12, HEFTS], [0, FELLS, 'in'], [0.36, FELLS], [0.7, DRAGS], [1.15, null]],
    more: [[-1.2, null], [-0.5, { lit: 1.2, smoke: 2 }], [-0.12, { lit: 1.5, smoke: 3 }], [0, { lit: 1.9, smoke: 6, shake: 1 }], [0.3, { smoke: 2 }], [1.15, null]],
  },
  hedgelayer: {
    wind: 1.25,
    rows: [[-1.25, null], [-0.6, REACHED], [-0.14, REACHED], [0.04, LAYS, 'in'], [0.24, LAYS], [0.5, LAYS_BACK], [0.68, LAYS_BACK], [1.15, null]],
    more: [[-1.25, null], [-0.14, { lit: 1.5, smoke: 2 }], [0.04, { lit: 1.8, smoke: 4, shake: 0.4 }], [1.15, null]],
  },
  roothold: {
    wind: 1.4,
    rows: [[-1.4, null], [-0.8, HUSHES], [-0.2, HUSHES], [0, PRESSES, 'in'], [0.6, PRESSES], [1.2, null]],
    more: [[-1.4, null], [-0.3, { lit: 1.6, smoke: 0.3 }], [-0.14, { down: 0.3, lit: 1.7 }], [0, { down: 1, lit: 2, shake: 1, smoke: 5 }], [0.6, { down: 1, lit: 1.6 }], [0.84, { down: 0 }], [1.2, null]],
  },
  sporetithe: {
    wind: 1.5,
    rows: [[-1.5, null], [-1.16, LIFTS], [-1.04, KNOCKS, 'in'], [-0.72, LIFTS], [-0.6, KNOCKS, 'in'], [-0.14, LIFTS], [0, OWED, 'in'], [0.6, OWED], [1.2, null]],
    more: [[-1.5, null], [-1.06, {}], [-1.03, { shake: 1, smoke: 5, lit: 1.3 }], [-0.7, { smoke: 2 }], [-0.59, { shake: 1, smoke: 6, lit: 1.5 }], [-0.14, { smoke: 2, lit: 1.6 }], [0, { shake: 1.4, smoke: 9, lit: 2 }], [0.6, { lit: 1.2 }], [1.2, null]],
  },
  lastorders: {
    wind: 1.4,
    rows: [[-1.4, null], [-1.06, FEELS], [-0.94, FEELS], [-0.5, HOLDS_UP], [-0.1, HOLDS_UP], [0, CALLS, 'in'], [0.5, CALLS], [1.15, null]],
    more: [
      [-1.4, null], [-1.04, { ...AT_BELT, bell: 1 }], [-0.94, { ...AT_BELT, bell: 1 }], [-0.56, { bell: 1, bx: -23, by: 34, bz: 16, bt: -0.1, lit: 1.3 }], [-0.14, { bell: 1, bx: -24, by: 35, bz: 14, bt: 0.4, lit: 1.7 }], [0, { bell: 1, bx: -14, by: 24, bz: 23, bt: -1, lit: 2.2, shake: 0.8 }, 'in'],
      [0.16, { bell: 1, bx: -17, by: 30, bz: 17, bt: 0.9 }], [0.32, { bell: 1, bx: -14, by: 25, bz: 22, bt: -0.8 }], [0.48, { bell: 1, bx: -16, by: 28, bz: 18, bt: 0.5 }], [0.82, { ...AT_BELT, bell: 1 }], [0.94, { ...AT_BELT, bell: 0 }], [1.15, null],
    ],
  },
};

/* ------------------------------------------------------------ what he gets up to ------------------------------------------------------------ */

/** A name; and he looks up; and nobody says anything; and the next. */
const reads = within(0.08, 0.2, 0.84, 0.94);
const waits = (u) => within(0.3, 0.34, 0.42, 0.46)(u) + within(0.5, 0.54, 0.62, 0.66)(u) + within(0.7, 0.74, 0.8, 0.84)(u);
const stills = within(0.12, 0.28, 0.72, 0.88);
const rocks = within(0.1, 0.24, 0.8, 0.92);
export const BOLETE_KIND = {
  calm: CALM, up: UP, run: { lean: 0.16, crouch: 0.02 },
  habits: [
    ({ into: u }) => { const k = reads(u), w = waits(u); return { hx: 0.06 + k * (0.26 - 0.34 * w), hy: k * (0.26 - 0.3 * w + 0.05 * sin(u * 50) * (1 - w)), lean: 0.02 + 0.04 * k, twist: 0.1 * k }; },
    ({ into: u }) => { const k = stills(u); return { twist: -0.16 * k, hy: 0.5 * k, hx: 0.06 - 0.14 * k, hz: -0.06 * k, roll: 0.04 * k }; },
    ({ into: u }) => { const k = rocks(u), w = sin(u * 30) * k; return { lean: 0.02 - 0.08 * k + 0.05 * w, fwd: 0.05 * w, hx: 0.06 - 0.24 * k, u0: 0.03 * max(0, w), u1: 0.03 * max(0, w) }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: O.rows[O.rows.length - 1][0], back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 1.2, every: 8.6, slouch: 0.02 },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const O = s != null ? MOVES[blow] : null;
    const want = O ? along(O.more, REST, s, wind, O.wind) : REST;
    const now = (B.now ||= { ...REST });
    for (const q in want) now[q] += (want[q] - now[q]) * soon(dt, O ? 60 : 9);
    const own = BOLETE_KIND.habits.map((h) => (!O && m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
    his(m, dt, C, { ...now, own, u: C.into ?? 0, s, hurt: clamp(C.hk || 0, 0, 1) });
  },
  fall: { gone: 0 },
};
const bodyOf = (m) => (m.reeve ||= { stands: 1, lifts: [0, 0] });

/* ------------------------------------------------------------ his hands ------------------------------------------------------------ */

const _a = new Vector3();
const _b = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _v = new Vector3();
const { grips, nearer, sways } = bothHands(U, B0);
const groundOf = (m) => (m.model.walk?.drop || 0) / (m.baseScale || 1);
/** How far apart his fists are on it. */
const APART = 12;
function wields(m, dt, C, N) {
  const B = bodyOf(m);
  const { pole } = m.model.parts;
  const { sp } = m.fighting;
  const up = smooth(clamp(m.man?.up || 0, 0, 1));
  B.stands += ((N.s == null && m.state !== 'stagger' ? 1 - up : 0) - B.stands) * soon(dt, 12);
  const hold = sp.re * 10;
  const two = smooth(clamp(sp.two, 0, 1));
  pointed(sp, 0, pole.quaternion);
  _v.set(0, 1, 0).applyQuaternion(pole.quaternion);
  units(pole.position, sp.rx * 10, sp.ry * 10, sp.rz * 10).addScaledVector(_v, -hold * U).addScaledVector(sways(m, _a), two);
  // Going about his business he sets it down at every other step.
  pole.position.y += B.stands * 2.6 * U * C.pace * (1 - max(0, cos(C.a)) ** 4);
  nearer(m, [['L', hold - APART / 2, two], ['R', hold + (APART / 2) * two, 1]], true);
  let low = Infinity;
  for (const v of m.model.pole) low = min(low, _a.copy(v).applyQuaternion(pole.quaternion).y);
  pole.position.y = max(pole.position.y, groundOf(m) + 0.01 - low);
  grips(m, 'R', hold + (APART / 2) * two, 1, 0.8);
  grips(m, 'L', hold - APART / 2, two, 0.8);
  return two;
}
/** His left hand, when it is not on that. */
function left(m, N, two) {
  const { parts: p } = m.model;
  const t = clock(m);
  const [r, l, b] = N.own;
  const free = 1 - two;
  p.fistL.visible = true;
  // Flat on the floor, with his weight on it.
  if (N.down > 0.002) layHand(m, 'L', units(_a, -9, 2 + groundOf(m) / U, 22.5), _d.set(0.1, -0.12, 1), _p.set(0, -1, 0), smooth(N.down), 3.4 * U, 0.7);
  const has = N.bell > 0.4;
  p.bell.visible = has;
  p.bellAt.visible = !has;
  if (N.bell > 0.002) {
    units(p.bell.position, N.bx, N.by, N.bz);
    p.bell.rotation.set(0.5 * N.bt, 0, 0.8 * N.bt);
    grips(m, 'L', 0, smooth(N.bell), 0.9, p.bell);
  }
  const k = r * reads(N.u);
  p.roll.visible = k > 0.3;
  if (k > 0.002) {
    const w = waits(N.u);
    units(p.roll.position, -6.6, 27 - 2 * w, 23 - w);
    p.roll.rotation.set(-0.5, PI - 0.16, 0);
    layHand(m, 'L', units(_a, -13, 26 - 2 * w, 20 - w), _d.set(0.5, 0.5, 0.7), _p.set(1, 0, 0.3), smooth(k), 1 * U, 0.9);
  }
  if (l > 0.002) { const q = smooth(l * stills(N.u)); layHand(m, 'L', placed(m, p.lamps[2], _a, 0.6 * U, (LAMP_LOW + 1.4) * U, 2.6 * U), _d.set(-0.3, 1, -0.3), _p.set(-0.3, 0, -1), q, 4 * U, 0.7); }
  if (b > 0.002) layHand(m, 'L', placed(m, p.body, _a, -5.6 * U, (3 + 0.5 * sin(t * 4)) * U, 15 * U), _d.set(0.9, 0.1, 0.3), _p.set(0.1, 0, -1), smooth(b * rocks(N.u)), 3 * U, 0.9);
  const closed = two > 0.5 || has || k > 0.5;
  p.fistL.visible = closed;
  p.openL.visible = !closed;
  return free;
}

/* ------------------------------------------------------------ and what is hung on him ------------------------------------------------------------ */

function hangs(m, dt, C, N) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  const jar = N.shake * sin(t * 47);
  const calm = N.own[1] * stills(N.u);
  p.lamps.forEach((o, i) => plumb(m, `lamp${i}`, o, dt, { x: clamp(fb * 1.3, -0.5, 0.5) + 0.4 * jar + 0.06 * sin(t * 1.4 + i * 1.9), z: (lr * 1.4 + 0.07 * sin(t * 1.1 + i * 2.3)) * (i === 2 ? 1 - calm : 1), low: -1.2, high: 1.2, stiff: 46, damp: 2.6 }));
  plumb(m, 'beard', p.beard, dt, { x: clamp(fb * 0.4, -0.24, 0.24) - 0.05 + 0.02 * sin(t * 1.2), z: lr * 0.5 + 0.08 * jar, low: -1.1, high: 0.06, stiff: 70, damp: 6 });
  plumb(m, 'bellAt', p.bellAt, dt, { x: fb, z: lr, low: -0.9, high: 0.2, stiff: 60, damp: 3.4 });
  // The shelves give way to his arms when he puts them up.
  [['L', -1], ['R', 1]].forEach(([k, q], i) => {
    placed(m, p[`elbow${k}`], _a, 0, 0, 0).sub(placed(m, p[`arm${k}`], _b, 0, 0, 0));
    const up = clamp(atan2(_a.y, hypot(_a.x, _a.z)) + 0.5, 0, 1.7);
    B.lifts[i] += (up - B.lifts[i]) * soon(dt, 16);
    p[`shelf${k}`].rotation.z = q * 0.42 * B.lifts[i] + 0.02 * jar;
  });
  p.head.position.y += 0.25 * U * jar;
}
const SMOKE = [0xb8b4ac, 0x8e8a86, 0xd0ccc4];
const LIGHT = [0xffe09a, 0xffb850, 0xf2bc74];
function lights(m, dt, N) {
  const B = bodyOf(m);
  const t = clock(m);
  B.lit = lerp(B.lit ?? 0.9, N.lit * (1 - 0.5 * N.hurt) + (m.raging ? 0.3 : 0), soon(dt, 12));
  m.model.fire.color.setScalar(B.lit * (1 + 0.05 * sin(t * 7) * sin(t * 2.3)));
  m.model.wicks.forEach((w, i) => w.color.setScalar(B.lit * (1 + 0.1 * sin(t * 9 + i * 2) * sin(t * 3.1 + i))));
}
function sheds(m, N, at = 1) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { parts: p } = m.model;
  const top = () => p.head.localToWorld(units(_v, CHIMNEY[0], CHIMNEY[1] + 1.4, CHIMNEY[2]));
  const rings = N.own[2] * rocks(N.u);
  for (const { R } of monsterEvents(m, 'smoke', 7 * at * (1 + N.smoke) * 0.5 * (1 - 0.8 * rings))) { top(); g.fx.emit(_v.x + (R() - 0.5) * 0.1, _v.y, _v.z + (R() - 0.5) * 0.1, (R() - 0.5) * 0.3 + 0.16, 0.9 + 0.4 * R() + 0.14 * N.smoke, (R() - 0.5) * 0.3, SMOKE[(R() * 3) | 0], 0.14 + 0.14 * R(), 1.9, -0.3); }
  for (const _e of monsterEvents(m, 'rings', 1.1, rings > 0.5)) { top(); g.vfx?.ring?.(_v.x, _v.y + 0.3, _v.z, { color: 0xc8c4bc, r0: 0.16, r1: 0.9, life: 1.5, thick: 0.14, gain: 0.6, rise: 1 }); }
  for (const { R } of monsterEvents(m, 'moths', 2.4)) { const o = p.lamps[(R() * 4) | 0]; o.localToWorld(units(_v, 0, -5, 0)); const a = R() * PI * 2; g.fx.emit(_v.x + 0.3 * sin(a), _v.y + (R() - 0.5) * 0.3, _v.z + 0.3 * cos(a), cos(a) * 0.6, 0.2, -sin(a) * 0.6, LIGHT[(R() * 3) | 0], 0.05, 0.8, 0); }
  for (const { R } of monsterEvents(m, 'straws', 22, N.shake > 0.4)) { const a = R() * PI * 2; p.head.localToWorld(units(_v, 19 * sin(a), 13, 19 * cos(a))); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5), 0.2, (R() - 0.5), [0xa37c42, 0x7e5c2c, 0x658036][(R() * 3) | 0], 0.07, 1.2, 4); }
  p.lamps.forEach((o) => { if (B0.hip) { o.localToWorld(units(_v, 0, -5.3, 0)); g.vfx?.glowNow?.(_v.x, _v.y, _v.z, 0xffb850, 0.9, 0.16 * (bodyOf(m).lit || 1) * at); } });
}
/** A name; the post on the floor, behind a knock; the bell, in his hand. */
function his(m, dt, C, N) {
  const two = wields(m, dt, C, N);
  left(m, N, two);
  hangs(m, dt, C, N);
  lights(m, dt, N);
  sheds(m, N);
}

/* ------------------------------------------------------------ his end ------------------------------------------------------------ */

/** When: the post goes; he sits; each of the lanterns; the last of the smoke; they come up round him; the window; and the whole of it. */
export const DONE = { lets: 0.5, sits: [0.7, 1.5], nods: [1.7, 2.6], lamps: [1.9, 2.3, 2.7, 3.1], grows: 2.9, window: [3.9, 4.3], gone: 5.4 };
const SITS = stance({ lean: -0.06, twist: 0, turn: 0, roll: 0, crouch: 0, ...STOOD, lx: -0.5, lz: 0.5, le: -0.7, x0: -0.1, z0: 0.2, x1: 0.1, z1: 0.2, hx: 0 }, UP);
const SLEEPS = stance({ lean: 0.1, lx: -0.36, lz: 0.34, le: -0.9, hx: 0.34, hz: 0.06 }, SITS);
const ROUND = [[0.5, 25, 1], [1.1, 29, 0.7], [1.9, 24, 1.2], [2.6, 27, 0.8], [3.5, 25, 1], [4.3, 28, 0.7], [5, 24, 1.1], [5.7, 28, 0.8]];
export function goesDown(m, dt, u, { sfx, safe }) {
  const { parts: p, root, walk } = m.model;
  const B = bodyOf(m);
  const g = m.game;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (walk) walk.drop = 0;
  const [sits, nods] = [smooth(ramp(...DONE.sits, u)), smooth(ramp(...DONE.nods, u))];
  const C = poseFighter(m, dt, mix(mix(STRUCK, SITS, sits), SLEEPS, nods), { t: clock(m), hk: 0, look: 0, rate: 12, calm: 0, breaths: 1.4 * (1 - nods) });
  C.hk = C.pace = 0;
  // Down he goes, with his legs out in front of him.
  const falls = ramp(...DONE.sits, u) ** 2;
  p.hip.position.y = lerp(p.hip.position.y, 6.4 * U, falls);
  for (const [k, q] of [['L', -1], ['R', 1]]) { p[`leg${k}`].rotation.set(lerp(p[`leg${k}`].rotation.x, -1.42, falls), 0, lerp(p[`leg${k}`].rotation.z, q * 0.3, falls)); p[`knee${k}`].rotation.x = lerp(p[`knee${k}`].rotation.x, 0.1, falls); p[`foot${k}`].rotation.x = lerp(p[`foot${k}`].rotation.x, 0.1, falls); }
  hangCloth(m, dt);
  const N = { ...REST, own: [0, 0, 0], u: 0, s: 0, hurt: 0, smoke: 1, lit: 1 };
  if (!m.letGo?.post) wields(m, dt, C, N);
  left(m, N, 0);
  const jolt = u > DONE.sits[1] ? Math.exp(-(u - DONE.sits[1]) * 5) : 0;
  N.shake = jolt;
  hangs(m, dt, C, N);
  letFall(m, 'post', p.pole, u, { from: DONE.lets, long: 0.62, to: [1.5, 0.2, 0.3], turn: [0, 0.5, PI / 2], rock: 0.05 });
  const beat = (key, at, f) => { if (B[key] || u < at) return; B[key] = true; safe(f); };
  beat('post', DONE.lets + 0.6, () => { p.pole.getWorldPosition(_v); for (let i = -2; i < 3; i++) g.fx.dust(_v.x + i * 0.5, m.y, _v.z, 4, 1.6, 0x8a7a60); sfx(g, 90, 0.3, 'square', 0.16, -40); g.shake(0.3); });
  beat('sat', DONE.sits[1] - 0.04, () => { for (let i = 0; i < 12; i++) g.fx.dust(m.x + sin(i * 0.524) * 2, m.y, m.z + cos(i * 0.524) * 2, 5, 2.4, 0x8a7a60); g.vfx.plume(m.x, m.y + 0.4, m.z, { color: [0xc8b88a, 0x8a7a60], count: 12, spread: 2, out: 2.4, up: 1.4, size: 1, life: 1.6, grow: 2, alpha: 0.4, lift: 0.3, drag: 1.4 }); sfx(g, 46, 0.8, 'square', 0.2, -16); g.shake(0.9); });
  // One after another; and the last light is the one in his roof.
  lights(m, dt, N);
  m.model.wicks.forEach((w, i) => { const k = 1 - ramp(DONE.lamps[i], DONE.lamps[i] + 0.16, u); w.color.multiplyScalar(0.06 + 0.94 * k); beat(`lamp${i}`, DONE.lamps[i], () => { p.lamps[i].localToWorld(units(_v, 0, -5.3, 0)); g.fx.burst(_v.x, _v.y, _v.z, [0xffb850, 0x8e8a86], 8, 1, 0.05, 0.6); sfx(g, 520 - 50 * i, 0.18, 'triangle', 0.06, -200); }); });
  const shut = 1 - ramp(...DONE.window, u);
  m.model.fire.color.multiplyScalar(0.05 + 0.95 * shut);
  beat('bell', DONE.nods[0], () => { sfx(g, 1046, 1.6, 'triangle', 0.09, -12); sfx(g, 1568, 1.1, 'sine', 0.05, -10); });
  ROUND.forEach(([a, r, k], i) => {
    const at = DONE.grows + 0.12 * ((i * 3) % 8), up = ramp(at, at + 0.4, u);
    const o = p.round[i];
    o.visible = up > 0.01;
    units(o.position, sin(a) * r, 0, cos(a) * r);
    o.scale.setScalar(max(0.01, k * (up + 0.18 * sin(up * PI))));
    o.rotation.y = a;
  });
  sheds(m, N, max(0, 1 - ramp(1.4, 3.8, u)));
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

export function buildBolete() {
  const model = buildMan(boleteForm(), {
    unit: U, bones: B0, burns: true, fists: true, kind: BOLETE_KIND, gait: { stride: 0.9, lift: 0.12, wide: 0.02, swing: 0.4 },
    extra(p, hang) {
      p.beard = hang(p.head, BEARD_AT, 'beard');
      p.shelfR = hang(p.body, SHELF_AT, 'shelfR');
      p.shelfL = hang(p.body, [-SHELF_AT[0], SHELF_AT[1], SHELF_AT[2]], 'shelfL');
      p.lamps = [['R', 1], ['L', -1]].flatMap(([k, q]) => LAMPS.map(([x, y, z]) => hang(p[`shelf${k}`], [q * x, y, z], 'lantern')));
      p.fistL = p.handL.children.find((o) => o.isMesh);
      p.openL = hang(p.handL, [0, 0, 0], 'openL');
      p.pole = hang(p.hip.parent, [CALM.rx * 10, CALM.ry * 10, CALM.rz * 10], 'post');
      p.bell = hang(p.hip.parent, [-14, 15, 11], 'bell');
      p.bellAt = hang(p.hip, [-13.2, 1.6, 7.6], 'bell');
      p.roll = hang(p.hip.parent, [0, 30, 20], 'roll');
      p.round = ROUND.map(() => hang(p.hip.parent, [0, 0, 0], 'young'));
      for (const o of [p.bell, p.roll, ...p.round]) o.visible = false;
    },
  });
  const { parts: p, fire, walk } = model;
  fire.toneMapped = false;
  model.wicks = p.lamps.map((g) => { const own = fire.clone(); g.traverse((o) => { if (o.isMesh && o.material === fire) o.material = own; }); return own; });
  walk.busy = new RegExp(`wind|${Object.keys(MOVES).join('|')}|recover|stagger`);
  p.strikers = [{ node: p.pole, kind: 'blunt' }];
  p.bust = p.head;
  model.pole = cornersOf(p.pole);
  // A picture of him is taken as he is built.
  const him = { model, obj: model.root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, y: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 40; i++) poseMan(him, 0.05, { t: 0 });
  return model;
}
