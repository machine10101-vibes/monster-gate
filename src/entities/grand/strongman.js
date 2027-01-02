import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { specialKeys } from '../bossSpecials.js';
import { clock } from '../elfRig.js';
import { hangCloth, poseFighter } from '../fighterMoves.js';
import { handTo, placed } from '../handTo.js';
import { buildMan, poseMan, stance } from '../man.js';
import { mix } from '../tornBlock.js';
import { UPRIGHT, bothHands, pointed } from './bothHands.js';
import { along } from './fighterBody.js';
import { letFall } from './letFall.js';
import { RINGS } from './specials/strongman.js';
import { BAR, BOLO_BONES as B, BOLO_U, TACHE, strongmanForm } from './strongmanForm.js';

/**
 * How the Great Bolo goes about it (his body is src/entities/grand/strongmanForm.js; what his attacks do to the hall is src/entities/grand/bosses/strongman.js).
 *
 * He has it up over his head in both hands, and it is thrown down in front of you, and it rolls back to him. He has it out at the length of his arms
 * and goes round with it. He puts it behind his neck, where it is out of the way, and there are six cannon shot in the air. He gets
 * his head down behind it like a bull. And he picks it up off the floor, all the way up, and lets go, and holds his arms out.
 *
 * Left alone he puts it up once in the one hand, and looks along his other arm to see how that is coming on; sees to his moustache; stands it on
 * its end, and there are the both of them; and looks up at the bell for some time, with his hand over his eyes. At the end he lets it down behind him, and
 * sits on it, and listens for the bell.
 *
 * (Where the barbell is stands in what are his right arm's channels: src/entities/grand/bothHands.js.)
 */
const { abs, cos, max, min, PI, sin } = Math;
const U = BOLO_U;
const TAU = PI * 2;
/** How many of his units there are to a metre of the hall. */
const M = 1 / (U * 1.95);
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

/** It hangs from the one hand at his side; the other is on his hip. */
const CALM = stance({ lean: -0.05, twist: -0.06, turn: -0.04, roll: -0.03, crouch: 0.01, rx: 1.76, ry: 1.6, rz: 0.1, rb: 0, ra: 0.04, rr: 0.4, lx: 0.3, ly: -0.4, lz: 0.75, le: -1.6, x0: -0.06, z0: 0.08, x1: 0.06, z1: -0.04, hx: -0.08, hz: 0.04 });
/** And hitched up a little, out of the way of his knees: he would not want you to miss the moustache. */
const UP = stance({ lean: 0.1, twist: 0.06, turn: 0.08, roll: 0, crouch: 0.08, rx: 1.76, ry: 2.02, rz: 0.2, rb: -0.1, ra: 0.03, rr: 0.4, lx: -0.75, ly: -0.3, lz: 0.6, le: -1.5, x0: -0.1, z0: 0.2, x1: 0.12, z1: -0.16, hx: -0.04, hz: 0 }, CALM);
const STRUCK = stance({ lean: -0.2, twist: 0.26, turn: 0.12, crouch: 0.1, rx: 1.9, ry: 3.6, rz: 0.2, rb: -0.3, ra: 0.2, lx: -0.9, ly: -0.3, lz: 1.1, le: -0.8, z0: 0.18, z1: -0.34, hx: -0.2, hz: 0.14 }, UP);

const ACROSS = -PI / 2;
const wide = { twist: 0, turn: 0, roll: 0, rx: 0, ra: ACROSS, lx: -0.9, ly: 0, lz: 0.4, le: -1, x0: -0.14, x1: 0.14, hy: 0, hz: 0 };
/** On the floor before him; at his collar bones; and all the way up. */
const PICK = stance({ ...wide, lean: 0.92, crouch: 0.36, fwd: -0.1, ry: 0.78, rz: 2.0, z0: 0.1, z1: 0.06, hx: 0.1 }, UP);
const CLEAN = stance({ ...wide, lean: -0.04, crouch: 0.12, ry: 3.02, rz: 1.34, z0: 0.12, z1: -0.12, hx: 0.02 }, UP);
const DIPS = stance({ lean: 0.02, crouch: 0.26, ry: 2.78, hx: 0.06 }, CLEAN);
const LIFT = stance({ ...wide, lean: -0.1, crouch: 0.02, ry: 5.22, rz: 0.42, z0: 0.2, z1: -0.24, hx: -0.16 }, UP);
/** It has gone; and he has not, quite. */
const HURLS = stance({ lean: 0.66, tip: 0.12, crouch: 0.22, fwd: 0.1, ry: 2.4, rz: 2.4, z0: 0.42, z1: -0.36, hx: -0.12 }, LIFT);
const TADA = stance({ ...wide, lean: -0.2, crouch: 0.03, ry: 4, rz: 1.6, z0: 0.08, z1: -0.06, hx: -0.24 }, LIFT);
/** Out at the length of his arms, leaning back from it. */
const HEAVES = stance({ ...wide, lean: 0.24, twist: 0.3, turn: 0.5, crouch: 0.24, ry: 1.9, rz: 1.9, z0: 0.16, z1: -0.1, hx: 0.06, hy: -0.4 }, UP);
const WHIRLS = stance({ ...wide, lean: -0.26, crouch: 0.16, fwd: -0.06, ry: 2.9, rz: 1.86, z0: 0.06, z1: -0.04, hx: 0.1 }, UP);
/** Over the back of his neck, with a hand to each end of it, or to neither. */
const RACK = stance({ ...wide, lean: 0.1, crouch: 0.06, ry: 3.66, rz: -0.52, ra: PI / 2, z0: 0.1, z1: -0.08, hx: -0.1 }, UP);
const WATCHES = stance({ lean: -0.02, crouch: 0.04, hx: -0.5 }, RACK);
/** Head down; a foot goes back along the boards, and again; and he is off. */
const BULL = stance({ ...wide, lean: 0.62, crouch: 0.2, fwd: -0.1, ry: 2.5, rz: 2.3, x1: 0.16, z0: 0.3, z1: -0.3, hx: 0.16 }, UP);
const PAWS = stance({ z1: -0.66, u1: 0.03, fwd: -0.14, hx: 0.24 }, BULL);
const LIFTS = stance({ z1: 0.02, u1: 0.16, hx: 0.1 }, BULL);
const CHARGES = stance({ lean: 0.72, crouch: 0.16, fwd: 0.06, ry: 2.6, rz: 2.5, z0: 0, z1: 0, hx: -0.1 }, BULL);
const PULLSUP = stance({ lean: -0.14, crouch: 0.24, fwd: -0.14, ry: 2.9, rz: 1.5, z0: 0.46, z1: -0.24, hx: 0 }, BULL);

/* And what there is at the end of the lane (src/entities/grand/specials/strongman.js has when). */
const LOOKS = stance({ lean: -0.16, twist: -0.1, turn: -0.1, crouch: 0.03, rx: 1.74, ry: 1.66, rz: 0.1, rb: 0, lx: -2.2, ly: 0, lz: 0.3, le: -0.1, hx: -0.44, z0: 0.14, z1: -0.1 }, CALM);
const HOISTS = stance({ lean: -0.2, twist: 0.36, turn: 0.26, crouch: 0.1, fwd: -0.06, rx: 1.5, ry: 5.0, rz: -0.1, rb: -2.25, ra: 0, lx: -1.6, ly: 0, lz: 0.2, le: -0.3, z0: 0.42, z1: -0.32, hx: -0.16 }, UP);
const SLAMS = stance({ lean: 0.66, tip: 0.14, twist: -0.16, turn: -0.06, crouch: 0.3, fwd: 0.12, rx: 1.5, ry: 1.7, rz: 1.5, rb: 0.56, ra: -0.06, lx: 0.7, ly: 0, lz: 0.8, le: -0.3, x0: -0.16, z0: 0.46, x1: 0.16, z1: -0.36, hx: -0.34 }, HOISTS);
const WAITS = stance({ lean: -0.02, tip: 0, twist: 0.1, turn: 0, crouch: 0.04, fwd: 0, rx: 1.78, ry: 1.72, rz: 0.5, rb: 0.5, lx: 0.3, ly: -0.4, lz: 0.75, le: -1.6, z0: 0.2, z1: -0.14, hx: -0.44 }, SLAMS);
const PROUD = stance({ lean: -0.16, lx: -2.5, ly: 0, lz: 0.5, le: -0.9, hx: -0.2 }, WAITS);
Object.assign(RINGS, {
  rows: [[-1.2, null], [-0.9, LOOKS], [-0.5, LOOKS], [-0.2, HOISTS], [-0.02, HOISTS], [0.1, SLAMS, 'in'], [0.42, SLAMS], [0.74, WAITS], [0.9, WAITS], [1.02, PROUD, 'out'], [1.4, PROUD], [1.9, null]],
  more: [[-1.2, null], [1.9, null]],
});

/**
 * And what is not in a stance. `right`, `left`: how far along the bar his hands are; `one`, `two`: how much each of them has hold of it. `rg` and `lg`: how
 * much his right hand and his left are instead at (gx, gy, gz), the left one on its own side. `juggles`; `runs`; `tash`: how high the ends of
 * it are; `brow`: a hand over his eyes.
 */
const REST = { right: 0, left: 0, one: 1, two: 0, rg: 0, lg: 0, gx: 14, gy: 30, gz: 10, juggles: 0, runs: 0, tash: 0, brow: 0 };
const BOTH = { right: -9.6, left: 9.6, two: 1 };
const EITHER = { right: 9.6, left: -9.6, two: 1 };
const FREE = { one: 0, two: 0, rg: 1, lg: 1 };
const DONEIT = { ...BOTH, ...FREE, gx: 21, gy: 46, gz: 4, tash: 1 };
export const MOVES = {
  barbelldrop: {
    wind: 1.15,
    rows: [[-1.15, null], [-0.74, CLEAN], [-0.56, DIPS], [-0.3, LIFT], [-0.15, LIFT], [0, HURLS, 'in'], [0.3, HURLS], [0.78, PICK], [0.98, PICK], [1.24, CLEAN], [1.7, null]],
    more: [[-1.15, null], [-0.8, BOTH], [-0.15, { ...BOTH, tash: 0.5 }], [-0.08, { ...BOTH, ...FREE, gx: 11, gy: 42, gz: 14 }], [0.02, { ...BOTH, ...FREE, gx: 12, gy: 21, gz: 22 }], [0.5, { ...BOTH, ...FREE, gx: 11, gy: 16, gz: 20 }], [0.9, { ...BOTH, ...FREE, gx: 10, gy: 8, gz: 20 }], [0.98, BOTH], [1.3, BOTH], [1.7, null]],
  },
  giantswing: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.76, HEAVES], [-0.34, HEAVES], [-0.06, WHIRLS], [0.74, WHIRLS], [1.0, CLEAN], [1.5, null]],
    more: [[-1.2, null], [-0.8, BOTH], [1.1, BOTH], [1.5, null]],
  },
  cannonballs: {
    wind: 1.5,
    rows: [[-1.5, null], [-1.16, RACK], [-0.44, RACK], [-0.3, WATCHES], [0.1, WATCHES], [0.5, RACK], [1.0, null]],
    more: [[-1.5, null], [-1.2, EITHER], [-1.06, { ...EITHER, one: 0, two: 0, juggles: 1 }], [-0.42, { ...EITHER, one: 0, two: 0, juggles: 1 }], [-0.34, { ...EITHER, ...FREE, gx: 15, gy: 48, gz: 9 }, 'out'], [0.06, { ...EITHER, ...FREE, gx: 21, gy: 40, gz: 5, tash: 1 }], [0.4, { ...EITHER, ...FREE, gx: 21, gy: 38, gz: 5, tash: 1 }], [0.56, EITHER], [1.0, null]],
  },
  bullcharge: {
    wind: 1.25,
    rows: [[-1.25, null], [-0.95, BULL], [-0.8, LIFTS], [-0.66, PAWS], [-0.5, LIFTS], [-0.36, PAWS], [-0.2, PAWS], [0, CHARGES, 'in'], [0.52, CHARGES], [0.7, PULLSUP, 'out'], [0.9, PULLSUP], [1.4, null]],
    more: [[-1.25, null], [-0.95, BOTH], [-0.1, BOTH], [0, { ...BOTH, runs: 1 }], [0.5, { ...BOTH, runs: 1 }], [0.62, BOTH], [1.1, BOTH], [1.4, null]],
  },
  deadlift: {
    wind: 1.35,
    rows: [[-1.35, null], [-0.94, PICK], [-0.78, PICK], [-0.5, CLEAN], [-0.42, DIPS], [-0.26, LIFT], [-0.14, LIFT], [0.02, TADA, 'out'], [0.56, TADA], [0.94, PICK], [1.1, PICK], [1.34, CLEAN], [1.8, null]],
    more: [[-1.35, null], [-0.95, BOTH], [-0.14, BOTH], [-0.09, { ...BOTH, ...FREE, gx: 14, gy: 52, gz: 4 }], [0.04, DONEIT, 'out'], [0.56, DONEIT], [1.0, { ...BOTH, ...FREE, gx: 10, gy: 8, gz: 20 }], [1.1, BOTH], [1.4, BOTH], [1.8, null]],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/** Let go of, where the bar is: [up, ahead, how far it has rolled, how much of that is so]. The one is thrown, and comes back; the other falls where he stands. */
const FLOOR = BAR.r + 0.1;
const LET = {
  barbelldrop: { from: -0.12, top: 52, at: 4, lands: 4.5 * M, home: [0.34, 0.9], ends: 20, has: [0.94, 1] },
  deadlift: { from: -0.12, top: 52, at: 5, lands: 17, home: [0.5, 0.9], ends: 20, has: [1.04, 1.1] },
};
export function letGo(name, s) {
  const o = LET[name];
  if (!o || s < o.from || s > o.has[1]) return null;
  const k = clamp((s - o.from) / -o.from, 0, 1);
  const z = s < 0 ? lerp(o.at, o.lands, k) : lerp(o.lands, o.ends, smooth(ramp(...o.home, s)));
  const hop = s > 0 ? 5 * max(0, sin(PI * min(1, s / 0.2))) + 1.4 * max(0, sin(PI * clamp((s - 0.2) / 0.1, 0, 1))) : 0;
  return { y: s < 0 ? lerp(o.top, FLOOR, k * k) : FLOOR + hop, z, roll: (z - o.lands) / BAR.r, k: 1 - ramp(...o.has, s) };
}
/** How far round he has gone with it: back a little, and twice. */
const TURNS = 2;
export const roundAt = (s) => { const k = ramp(-0.28, 0.1, s) ** 1.6 * 0.24 + 0.76 * (1 - (1 - clamp((s + 0.02) / 0.86, 0, 1)) ** 1.5); return s < -0.28 || s > 0.84 ? 0 : -TURNS * TAU * k; };

/* ------------------------------------------------------------ the shot ------------------------------------------------------------ */

export const SHOTS = 6;
const EACH = 0.78;
/** When he first has them, when they go up, and when the first of them is out of sight. */
export const TOSS = { from: -1.08, up: -0.4, gone: -0.16 };
/** Where the one of them is, in units from between his feet, and how big it is yet: from hand to hand, over and over. */
export function shotAt(i, s) {
  if (s < TOSS.from || s > TOSS.gone) return null;
  const a = ((min(s, TOSS.up) + 9) / EACH + i / SHOTS) * 2;
  const n = Math.floor(a);
  const u = a - n;
  const side = n & 1 ? -1 : 1;
  const k = clamp((s - TOSS.up) / (TOSS.gone - TOSS.up), 0, 1);
  return { x: side * (9 - 18 * u), y: 27.5 + 22 * 4 * u * (1 - u) + 150 * k * k + 20 * k, z: 15 + 1.5 * sin(n * 2.1), s: ramp(TOSS.from, TOSS.from + 0.14, s) };
}
/** His hands under them: the one goes up as the other comes down. */
const under = (s, side) => { const a = ((s + 9) / EACH) * SHOTS * 2; return [side * (9.4 + 0.9 * cos(a)), 26 + 2.4 * sin(a + (side > 0 ? 0 : PI)), 14.6]; };

/* ------------------------------------------------------------ left to himself, by how far into it he is, 0 to 1 ------------------------------------------------------------ */

/** Once, in the one hand. */
const puts = within(0.16, 0.36, 0.7, 0.86);
const PRESSED = stance({ lean: -0.1, twist: -0.1, turn: 0, roll: -0.08, crouch: 0.02, rx: 1.16, ry: 5.16, rz: 0.1, ra: 0, x0: -0.12, z0: 0.14, x1: 0.1, z1: -0.1, hx: -0.06, hy: -0.7 }, CALM);
/** His moustache: the end of it, between finger and thumb. */
const twirls = within(0.1, 0.24, 0.78, 0.92);
/** It stands on its end, and here are the both of them. */
const stands = within(0.08, 0.24, 0.84, 0.95);
const shows = within(0.28, 0.42, 0.7, 0.82);
const STOOD = stance({ lean: -0.12, twist: 0, turn: 0, crouch: 0.03, rx: 1.96, ry: 2.58, rz: 0.24, rb: UPRIGHT, ra: 0, hx: -0.04 }, CALM);
/** And the bell. */
const gazes = within(0.1, 0.28, 0.72, 0.92);
const GAZES = stance({ lean: -0.14, twist: 0.04, roll: 0, crouch: 0.01, hx: -0.5, hy: 0.1, hz: 0 }, CALM);
const mixed = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));

export const BOLO_KIND = {
  calm: CALM, up: UP, run: { lean: 0.24, crouch: 0.05 },
  habits: [
    ({ into: u }) => { const k = puts(u); const o = mixed(PRESSED, k); o.rx += 0.34 * sin(PI * k); return o; },
    ({ into: u }) => { const k = twirls(u); return { hx: lerp(CALM.hx, -0.16, k), hy: 0.16 * k, hz: lerp(CALM.hz, 0.12 * sin(u * 20), k) }; },
    ({ into: u }) => { const k = stands(u); const o = mixed(STOOD, k); return { ...o, twist: o.twist + 0.3 * shows(u) * sin((u - 0.3) * PI * 4.4), hy: 0.8 * shows(u) * sin((u - 0.3) * PI * 4.4) }; },
    ({ into: u }) => mixed(GAZES, gazes(u)),
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 1.1, every: 8, slouch: 0 },
  each: (m, dt, C, s, wind, blow) => his(m, dt, C, now(m, C, s, wind, blow), s, blow),
  fall: { gone: 0 },
};
const NONE = [0, 0, 0, 0];
function now(m, C, s, wind, blow) {
  const k = smooth(clamp(m.man?.up || 0, 0, 1));
  const rest = { ...REST, right: lerp(0, 5, k) };
  const O = MOVES[blow];
  if (O && s != null) return { ...along(O.more, rest, s, wind, O.wind), own: NONE, u: 0, s };
  if (m.special && !m.special.broken) { const c = specialKeys(m, RINGS.more); if (c) return { ...rest, right: 0, tash: ramp(0.9, 1, m.special.s) * (1 - ramp(1.5, 1.8, m.special.s)), own: NONE, u: 0, s: m.special.s }; }
  const own = BOLO_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
  return { ...rest, own, u: C.into ?? 0 };
}

const [_a, _b, _v, _w] = [0, 1, 2, 3].map(() => new Vector3());
const [_q, _r] = [new Quaternion(), new Quaternion()];
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const units = (o, x, y, z) => o.set(x * U, y * U, z * U);
const { grips, nearer, sways } = bothHands(U, B);
const groundOf = (m) => (m.model.walk?.drop || 0) / (m.baseScale || 1);

/* ------------------------------------------------------------ his barbell, and his hands ------------------------------------------------------------ */

function wields(m, N, s, blow, C) {
  const { parts: p, walk: W, fighter: F } = m.model;
  const { sp } = m.fighting;
  const { pole } = p;
  const t = clock(m);
  units(pole.position, sp.rx * 10, sp.ry * 10, sp.rz * 10).add(sways(m, _a));
  // It is heavy, and goes on for a little when he has stopped; and it bends.
  const pace = N.s == null ? C.pace || 0 : 0;
  const strain = blow === 'deadlift' && s != null ? ramp(-0.8, -0.6, s) * (1 - ramp(-0.3, -0.2, s)) : N.own[0] * ramp(0.16, 0.24, N.u) * (1 - ramp(0.34, 0.4, N.u));
  pointed(sp, 0.05 * sin((C.a || 0) * 2) * pace + 0.014 * strain * sin(t * 43), pole.quaternion);
  const reaches = [['R', N.right, N.one], ...(N.two > 0.02 ? [['L', N.left, N.two]] : [])];
  nearer(m, reaches, true);
  const L = s != null ? letGo(blow, s) : null;
  if (L) {
    pole.position.lerp(units(_a, 0, L.y, L.z), L.k);
    _q.setFromAxisAngle(Y, ACROSS).multiply(_r.setFromAxisAngle(X, -UPRIGHT));
    pole.quaternion.slerp(_q, L.k).premultiply(_r.setFromAxisAngle(X, L.roll * L.k));
  }
  // The balls of it stay on the floor, and not in it.
  const tip = abs(_a.set(0, 1, 0).applyQuaternion(pole.quaternion).y) * BAR.at;
  pole.position.y = max(pole.position.y, groundOf(m) + (FLOOR + tip) * U);

  /* Round he goes, and it goes with him. */
  const spin = blow === 'giantswing' && s != null ? roundAt(s) : 0;
  if (spin) for (const o of [F.base, pole]) { o.position.applyAxisAngle(Y, spin); if (o === F.base) o.rotation.y += spin; else o.quaternion.premultiply(_q.setFromAxisAngle(Y, spin)); }
  const round = spin < -0.2 && spin > -TURNS * TAU + 0.05 ? 1 : 0;
  const runs = N.runs > 0.01 ? 1 : 0;
  // He bounces as he goes: his toes would be in the floor if he did not.
  if (runs) for (const o of [F.base, pole]) o.position.y += min(1, N.runs) * (1.6 + 1.1 * abs(sin(N.s * 15))) * U;
  W.soft = round || runs ? 0 : 0.02;
  W.legs.forEach((G, i) => {
    G.held = round || runs;
    G.tilt = p.hip.rotation.x;
    const k = i ? 'R' : 'L';
    if (round) { const a = max(0, sin(spin * 1.5 + i * PI)); p[`leg${k}`].rotation.x -= 0.42 * a; p[`knee${k}`].rotation.x += 0.7 * a; }
    if (runs) { const a = N.s * 15 + i * PI; p[`leg${k}`].rotation.x += N.runs * (0.62 * sin(a) - 0.2); p[`knee${k}`].rotation.x += N.runs * (0.16 + 0.8 * max(0, cos(a))); p[`foot${k}`].rotation.x = lerp(p[`foot${k}`].rotation.x, -0.7 * (p.hip.rotation.x + p[`leg${k}`].rotation.x + p[`knee${k}`].rotation.x), min(1, N.runs)); }
  });

  /* His hands. */
  grips(m, 'R', N.right, N.one * (1 - N.own[2] * shows(N.u)), 0.8);
  grips(m, 'L', N.left, N.two, 0.8);
  if (N.rg > 0) handTo(m, 'R', turned(units(_v, N.gx, N.gy, N.gz), spin), smooth(min(1, N.rg)), 0.9, 0);
  if (N.lg > 0) handTo(m, 'L', turned(units(_v, -N.gx, N.gy, N.gz), spin), smooth(min(1, N.lg)), 0.9, 0);
  if (N.juggles > 0) for (const [k, side] of [['R', 1], ['L', -1]]) handTo(m, k, units(_v, ...under(s, side)), smooth(min(1, N.juggles)), 0.7, 0);
  alone(m, N);
}
const turned = (v, a) => (a ? v.applyAxisAngle(Y, a) : v);
function alone(m, N) {
  const { parts: p } = m.model;
  const [presses, tash, poses, looks] = N.own;
  const t = clock(m);
  // On his hip, when he has nothing better to do with it.
  const hip = N.s == null ? 1 - (m.man?.up || 0) : 0;
  if (hip > 0) handTo(m, 'L', placed(m, p.hip, _v, -10.4 * U, 2.6 * U, 2.6 * U), smooth(hip), 1, 0);
  // The other arm, while the one of them is busy: and he looks along it.
  const flex = presses * puts(N.u);
  if (flex > 0) handTo(m, 'L', placed(m, p.body, _v, -17 * U, (21 + 0.7 * sin(t * 5)) * U, 3 * U), smooth(flex), 1, 0);
  const both = poses * shows(N.u);
  if (both > 0) for (const [k, s] of [['R', 1], ['L', -1]]) handTo(m, k, placed(m, p.body, _v, s * (16.4 + 0.5 * sin(t * 6)) * U, 22.4 * U, 2.4 * U), smooth(both), 1, 0);
  const tw = tash * twirls(N.u);
  if (tw > 0) { const a = N.u * 74; handTo(m, 'L', placed(m, p.head, _v, (-8.2 - 0.7 * cos(a)) * U, (6.4 + 0.8 * sin(a)) * U, 3.2 * U), smooth(tw), 1, 0.6 * U); }
  const shade = max(looks * gazes(N.u), 0);
  if (shade > 0) handTo(m, 'L', placed(m, p.head, _v, -3.4 * U, 6.4 * U, 7.6 * U), smooth(shade), 1, 0);
}

/** The two halves of it: they go up when he is pleased, and down when he is not. */
function tash(m, dt, N, droop = 0) {
  const { parts: p } = m.model;
  const S = (m.waxed ||= { k: 0 });
  const t = clock(m);
  S.k = lerp(S.k, 0.26 * N.tash + 0.1 * (N.own[2] * shows(N.u) + N.own[0] * puts(N.u)) - 1.15 * droop, soon(dt, droop ? 3 : 12));
  const spun = N.own[1] * twirls(N.u) * 0.1 * sin(N.u * 74);
  p.tacheR.rotation.z = S.k + 0.02 * sin(t * 1.9);
  p.tacheL.rotation.z = -S.k - 0.02 * sin(t * 1.9) - spun;
}

function his(m, dt, C, N, s, blow) {
  wields(m, N, s, blow, C);
  tash(m, dt, N);
}

/* ------------------------------------------------------------ and sits down ------------------------------------------------------------ */

/** He lets it down behind him; he sits on it; he looks up, and there is the bell, a long way off; and he nods. */
export const DONE = { drops: 0.34, lands: 0.78, sits: [0.8, 1.3], looks: [1.45, 1.85], rings: 2.05, nods: [2.5, 3], gone: 3.9 };
const BEHIND = stance({ lean: 0.1, twist: 0.1, turn: 0, crouch: 0.12, rx: 1.5, ry: 2.9, rz: -0.8, rb: 0, ra: 0.5, lx: -0.5, lz: 0.5, le: -0.6, z0: 0.16, z1: -0.1, hx: 0.16 }, STRUCK);
const SAT = stance({ ...wide, lean: 0.34, tip: -0.1, crouch: 0.33, fwd: -0.38, ry: 1, rz: 0, lx: -0.9, lz: 0.2, le: -0.9, x0: -0.16, z0: 0.14, x1: 0.16, z1: 0.18, hx: 0.3 }, UP);
const HEARS = stance({ lean: 0.1, hx: -0.42 }, SAT);
const NODS = stance({ lean: 0.5, hx: 0.42 }, SAT);
const SEAT = { to: [0, FLOOR * U, -10.5 * U], turn: [PI / 2, PI / 2, 0] };
export function sitsDown(m, dt, u) {
  const { parts: p, root } = m.model;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (m.model.walk) { m.model.walk.drop = 0; for (const L of m.model.walk.legs) L.held = L.tilt = 0; }
  if (m.man) m.man.up = 1;
  let pose = mix(STRUCK, BEHIND, ramp(0.06, DONE.drops, u));
  pose = mix(pose, SAT, smooth(ramp(...DONE.sits, u)));
  pose = mix(pose, HEARS, smooth(ramp(...DONE.looks, u)));
  pose = mix(pose, NODS, smooth(ramp(...DONE.nods, u)));
  const C = poseFighter(m, dt, pose, { t: clock(m) + u, hk: 0, look: 0, rate: 14, calm: 0, breaths: 0.9 * (1 - ramp(3, 3.5, u)) });
  Object.assign(C, { hk: 0, pace: 0 });
  hangCloth(m, dt);
  const N = { ...REST, own: NONE, u: 0, s: 0, one: 1 - ramp(DONE.drops - 0.08, DONE.drops + 0.04, u) };
  const lies = m.letGo?.bar ? [p.pole.position.clone(), p.pole.quaternion.clone()] : null;
  wields(m, N, null, null, C);
  if (lies) { p.pole.position.copy(lies[0]); p.pole.quaternion.copy(lies[1]); }
  letFall(m, 'bar', p.pole, u, { from: DONE.drops, long: DONE.lands - DONE.drops, ...SEAT, rock: 0.03 });
  // A hand on each knee.
  const rests = smooth(ramp(DONE.sits[0] - 0.1, DONE.sits[1], u));
  if (rests > 0) for (const [k, s] of [['R', 1], ['L', -1]]) handTo(m, k, placed(m, p[`knee${k}`], _v, s * 0.8 * U, 1.6 * U, 5.4 * U), rests, 0.8, 0);
  tash(m, dt, N, smooth(ramp(1.2, 2, u) - 0.5 * ramp(DONE.rings, DONE.rings + 0.15, u) * (1 - ramp(2.5, 3, u))));
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: B, fists: true, kind: BOLO_KIND, gait: { stride: 0.94, lift: 0.14, wide: 0.05, swing: 0.5 },
  extra(p, hang) {
    p.tacheR = hang(p.head, TACHE, 'tacheR');
    p.tacheL = hang(p.head, [-TACHE[0], TACHE[1], TACHE[2]], 'tacheL');
    p.pole = hang(p.hip.parent, [CALM.rx * 10, CALM.ry * 10, CALM.rz * 10], 'bar');
  },
};
export function buildStrongman() {
  const model = buildMan(strongmanForm(), LOOK);
  const { parts: p, root } = model;
  model.walk.busy = /wind|barbelldrop|giantswing|cannonballs|bullcharge|deadlift|recover|stagger/;
  p.strikers = [{ node: p.pole, kind: 'blade' }];
  p.bust = p.head;
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
