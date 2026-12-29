import { Matrix4, Quaternion, Vector3 } from 'three';
import { after, bendy, ripple, rippling } from '../adrift.js';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { keysAt } from '../blow.js';
import { rigPose } from '../bossSpecials.js';
import { clock } from '../elfRig.js';
import { dropHeld, hangCloth, keyedPose, placeOf, poseFighter } from '../fighterMoves.js';
import { placed } from '../handTo.js';
import { buildMan, drift, poseMan, stance } from '../man.js';
import { monsterEvents } from '../monsterDice.js';
import { mix } from '../tornBlock.js';
import { armTo, bladeTo, closeOn, turnedAs, wayTo } from './bladeArms.js';
import { along } from './fighterBody.js';
import { CAPES, FALL, TIP, VAELIS_BONES, VAELIS_U, vaelisForm } from './vaelisForm.js';

/**
 * How Vaelis Twainblade goes about it (his body is src/entities/grand/vaelisForm.js; what his swords do to the hall is
 * src/entities/grand/bosses/twainblade.js).
 *
 * There are two of him, and they have one pair of legs. The halves are never quite shut: each breathes when the other does not, a blow jolts them open,
 * and what they do together they do by coming apart. They run at a hunter and go by on either side; they turn round each other back to back; they come down
 * out of the air a stride from one another; and each time they shut again. Where a sword is and which way it lies is worked out first, and the arm goes to it.
 *
 * Left alone, one of them sets out and the other stays where he is; they knock their swords together to hear which rings; the two halves of the face turn
 * round and have it out; and one of them holds forth until the other puts a blade across his and presses it down. Struck down, they come apart for good.
 */
const { abs, asin, atan2, exp, max, min, PI, sin } = Math;
const TAU = PI * 2;
const U = VAELIS_U;
const B0 = VAELIS_BONES;
const SIDES = [['L', -1], ['R', 1]];
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

const CALM = stance({ lean: -0.02, twist: 0.06, turn: 0.04, crouch: 0.014, x0: -0.01, z0: 0.08, x1: 0.03, z1: -0.09, hx: 0.02 });
const UP = stance({ lean: 0.1, twist: 0.46, turn: 0.26, crouch: 0.09, x0: -0.02, z0: 0.18, x1: 0.04, z1: -0.18, hx: 0.02 }, CALM);
const STRUCK = stance({ lean: -0.24, twist: 0.1, turn: 0.06, crouch: 0.1, x0: -0.06, z0: 0.12, x1: 0.08, z1: -0.34, hx: -0.18 }, UP);

/** Everything open to you; and shut. */
const OPENS = stance({ lean: -0.24, twist: 0, turn: 0, crouch: 0.1, fwd: -0.05, z0: 0.14, z1: -0.24, hx: 0.12 }, UP);
const SHUTS = stance({ lean: 0.44, tip: 0.06, twist: 0, turn: 0, crouch: 0.22, fwd: 0.08, z0: 0.44, z1: -0.38, hx: -0.08 }, UP);
/** Down over his knees with both swords behind him; by on both sides of you; and past. */
const SETS = stance({ lean: 0.72, tip: 0.16, twist: 0.1, turn: 0.06, crouch: 0.36, fwd: -0.04, z0: 0.28, z1: -0.44, hx: -0.44 }, UP);
const GOES_BY = stance({ lean: 0.92, tip: 0.34, twist: 0, turn: 0, crouch: 0.16, z0: 0.46, z1: -0.62, u0: 0.16, u1: 0.3, hx: -0.62 }, UP);
const SKIDS = stance({ lean: 0.36, twist: -0.1, turn: -0.06, crouch: 0.44, x0: -0.1, z0: 0.5, x1: 0.1, z1: -0.46, hx: -0.02 }, UP);
const PAST = stance({ lean: 0.04, twist: 0, turn: 0, crouch: 0.2, z0: 0.32, z1: -0.34, hx: 0.16 }, UP);
/** Wound up round himself; round, and round again; and down out of it. */
const WINDS = stance({ lean: 0.2, twist: 0.86, turn: 0.46, crouch: 0.32, z0: 0.2, z1: -0.2, hx: 0.1, hy: -0.1 }, UP);
const WHEELS = stance({ lean: 0.03, twist: 0, turn: 0, crouch: -0.02, x0: 0.05, z0: 0.02, x1: -0.05, z1: -0.02, u0: 0.1, u1: 0.16, hx: 0 }, UP);
const SETTLES = stance({ lean: 0.26, twist: -0.16, turn: -0.1, crouch: 0.32, x0: -0.08, z0: 0.24, x1: 0.08, z1: -0.28, hx: -0.08 }, UP);
/** The points together before him; up, with both over his head; and down, each on his own. */
const GATHERS = stance({ lean: 0.3, twist: 0, turn: 0, crouch: 0.4, z0: 0.1, z1: -0.14, hx: 0.2 }, UP);
const RISES = stance({ lean: -0.2, twist: 0, turn: 0, crouch: -0.02, z0: 0.06, z1: -0.24, u0: 0.18, u1: 0.3, hx: -0.44 }, UP);
const HANGS = stance({ lean: -0.38, twist: 0, turn: 0, crouch: 0.06, z0: -0.12, z1: -0.34, u0: 0.4, u1: 0.5, hx: -0.3 }, UP);
const LANDS = stance({ lean: 0.56, tip: 0.12, twist: 0, turn: 0, crouch: 0.43, z0: 0.36, z1: -0.4, hx: 0.02 }, UP);
/** Both of them back over his shoulders; and gone; and he waits, with his hands out. */
const COCKS = stance({ lean: -0.32, twist: 0, turn: 0, crouch: 0.1, fwd: -0.1, z0: 0.18, z1: -0.32, hx: 0.16 }, UP);
const CASTS = stance({ lean: 0.5, tip: 0.08, twist: 0, turn: 0, crouch: 0.24, fwd: 0.1, z0: 0.42, z1: -0.38, hx: -0.26 }, UP);
const WAITS = stance({ lean: 0.02, twist: 0, turn: 0, crouch: 0.1, z0: 0.26, z1: -0.24, hx: 0 }, UP);
const CATCHES = stance({ lean: -0.16, twist: 0, turn: 0, crouch: 0.16, z0: 0.24, z1: -0.32, hx: -0.04 }, UP);
/** The end of them. */
const KNEELS = stance({ lean: 0.16, twist: 0, turn: 0, crouch: 0.425, tip: 0.02, x0: -0.02, z0: -0.4, x1: 0.02, z1: -0.4, hx: 0.36 }, UP);

/**
 * Where his swords are. For either hand, out to its own side being up: where the arm holds it, `a` round from straight ahead and `e` up, `r` how far of its
 * whole length; which way the point goes, `y` round and `p` up (past PI / 2 it is over behind him); `c` how far the edge is turned in; `o` how high the elbow is.
 *
 * And the two of him: `gap`, how far each is from the middle beyond what he always is, in units; `part`, how far each has gone off, legs and all; `bank`, how he leans as he does;
 * `lift`, off the floor; `lit`, how bright it is in there; `away`: the swords are not in his hands.
 */
const hand = (k, o) => Object.fromEntries(Object.entries(o).map(([q, v]) => [k + q, v]));
const both = (r, l) => ({ ...hand('R', r), ...hand('L', { ...r, ...l }) });
const ALONE = { gap: 0.12, part: 0, bank: 0, lift: 0, lit: 1, away: 0 };
const EASY = { ...both({ a: 0.4, e: -0.82, r: 0.68, y: 0.5, p: 1.2, c: 0, o: 0 }, { a: 0.3, e: -1, r: 0.86, y: 0.26, p: 0.16 }), ...ALONE };
/** The moon's sword out before him, and the sun's up over his shoulder. */
const GUARD = { ...both({ a: 1.15, e: 0.5, r: 0.74, y: 0.3, p: 2.05, c: 0, o: 0.6 }, { a: 0.1, e: -0.3, r: 0.84, y: -0.1, p: 0.4, o: 0 }), ...ALONE, gap: 0.3 };
/** Running, they stream out behind him. */
const TRAILS = both({ a: 1.75, e: -0.62, r: 0.92, y: 2.5, p: 0.24, c: 0, o: 0 });
const JARRED = { ...both({ a: 1.2, e: -0.1, r: 0.8, y: 1.3, p: 0.8, c: 0, o: 0.2 }, { a: 1, e: -0.3, y: 1.1, p: 0.6 }), gap: 2.4, lit: 1.6 };

export const MOVES = {
  crosscut: {
    wind: 0.75,
    rows: [[-0.75, null], [-0.4, OPENS], [-0.1, OPENS], [0, SHUTS, 'in'], [0.34, SHUTS], [0.86, null]],
    more: [
      [-0.75, null], [-0.4, { ...both({ a: 1.35, e: 0.3, r: 0.92, y: 1.8, p: 0.7, c: 0.6, o: 0.4 }), gap: 1.4, lit: 1.4 }], [-0.1, { ...both({ a: 1.62, e: 0.34, r: 0.98, y: 2.3, p: 0.62, c: 0.9, o: 0.4 }), gap: 3, lit: 2 }],
      [0, { ...both({ a: 0.12, e: -0.06, r: 0.96, y: 0.06, p: 0.04, c: 1.3, o: 0.3 }, { e: -0.34 }), gap: 0.4, lit: 2.2 }, 'in'], [0.08, { ...both({ a: -0.5, e: -0.1, r: 0.88, y: -1.05, p: -0.04, c: 1.4, o: 0.2 }, { e: -0.46 }), gap: 0, lit: 1.4 }, 'out'],
      [0.3, { ...both({ a: -0.56, e: -0.12, r: 0.86, y: -1.2, p: -0.06, c: 1.4, o: 0.2 }, { e: -0.5 }), gap: 0 }], [0.46, { ...both({ a: 0.7, e: -0.4, r: 0.92, y: 0.8, p: 0, c: -0.8, o: 0 }), gap: 0.6 }, 'out'], [0.86, null],
    ],
  },
  passing: {
    wind: 0.85, airs: [-0.02, 0.44], high: 0.2,
    rows: [[-0.85, null], [-0.46, SETS], [-0.02, SETS], [0.08, GOES_BY, 'out'], [0.36, GOES_BY], [0.5, SKIDS, 'out'], [0.72, SKIDS], [0.94, PAST], [1.3, null]],
    more: [
      [-0.85, null], [-0.46, { ...both({ a: 1.9, e: -0.5, r: 0.9, y: 2.72, p: 0.34, c: 0, o: 0.2 }), gap: 0.8, lit: 1.3 }], [-0.02, { ...both({ a: 2.05, e: -0.36, r: 0.96, y: 2.84, p: 0.42, c: 0, o: 0.2 }), gap: 1.6, lit: 1.9 }],
      // Whoever it is goes through between them, and both the swords are in there.
      [0.1, { ...both({ a: 0.7, e: -0.2, r: 0.96, y: 0.5, p: 0, c: 1.4, o: 0.3 }, { e: -0.5 }), part: 13, bank: 0.16, gap: 0, lit: 2.2 }], [0.22, { ...both({ a: -0.3, e: -0.16, r: 0.94, y: -1.2, p: 0, c: 1.5, o: 0.3 }, { e: -0.52 }), part: 14, bank: 0.2, gap: 0, lit: 2.4 }],
      [0.38, { ...both({ a: 0.5, e: -0.2, r: 0.96, y: 0.6, p: 0, c: -1.2, o: 0.2 }, { e: -0.4 }), part: 6, bank: 0.06, gap: 0, lit: 1.8 }], [0.5, { ...both({ a: 1.5, e: -0.12, r: 1, y: 1.72, p: 0.06, c: -1.3, o: 0.1 }), gap: 0, lit: 1.2 }, 'out'],
      [0.72, { ...both({ a: 1.62, e: -0.16, r: 0.98, y: 1.9, p: 0.1, c: -1.2, o: 0.1 }), gap: 0 }], [0.94, { ...both({ a: 0.9, e: -0.7, r: 0.9, y: 0.9, p: 0.1, c: 0, o: 0 }), gap: 0 }], [1.3, null],
    ],
  },
  twinwheel: {
    wind: 0.95, airs: [-0.04, 0.54], high: 0.16, turns: [[-0.95, 0], [-0.5, 0.5], [-0.08, 0.85], [0, 0.2], [0.54, -TAU * 2]],
    rows: [[-0.95, null], [-0.5, WINDS], [-0.06, WINDS], [0.02, WHEELS, 'out'], [0.46, WHEELS], [0.6, SETTLES, 'out'], [0.78, SETTLES], [1.2, null]],
    more: [
      [-0.95, null], [-0.5, { ...both({ a: -0.42, e: -0.2, r: 0.7, y: -1.5, p: 0.3, c: 0.6, o: 0.3 }, { e: -0.5 }), gap: 0, lit: 1.4 }], [-0.08, { ...both({ a: -0.62, e: -0.16, r: 0.68, y: -1.9, p: 0.34, c: 0.6, o: 0.3 }, { e: -0.46 }), gap: 0, lit: 2 }],
      [0.03, { ...both({ a: 1.4, e: 0.02, r: 1, y: 1.6, p: 0, c: 1.57, o: 0.2 }, { c: -1.57, e: -0.1 }), part: 7, gap: 0, lit: 2.4 }, 'out'], [0.42, { ...both({ a: 1.5, e: 0.06, r: 1, y: 1.66, p: 0.04, c: 1.57, o: 0.2 }, { c: -1.57, e: -0.06 }), part: 8.5, gap: 0, lit: 2 }],
      [0.56, { ...both({ a: 1.3, e: -0.2, r: 0.96, y: 1.5, p: 0.1, c: 1.2, o: 0.1 }, { c: -1.2 }), gap: 0.4, lit: 1.2 }], [0.78, { ...both({ a: 1.2, e: -0.5, r: 0.92, y: 1.3, p: 0.16, c: 0.4, o: 0 }, { c: -0.4 }), gap: 0 }], [1.2, null],
    ],
  },
  bothhalves: {
    wind: 1.15, airs: [-0.56, 0], high: 1.2,
    rows: [[-1.15, null], [-0.72, GATHERS], [-0.58, GATHERS], [-0.4, RISES, 'out'], [-0.14, HANGS], [0, LANDS, 'in'], [0.44, LANDS], [0.66, SETTLES], [1.15, null]],
    more: [
      [-1.15, null], [-0.72, { ...both({ a: -0.16, e: -0.5, r: 0.72, y: -0.1, p: 1.2, c: 0, o: 0 }), gap: 0, lit: 1.6 }], [-0.58, { ...both({ a: -0.18, e: -0.4, r: 0.74, y: -0.1, p: 1.36, c: 0, o: 0 }), gap: 0, lit: 1.9 }],
      [-0.4, { ...both({ a: -0.2, e: 1.24, r: 0.94, y: 0, p: 1.56, c: 0, o: 0.5 }), gap: 0, lit: 2 }], [-0.14, { ...both({ a: 0.1, e: 1.5, r: 0.9, y: 0, p: 2.3, c: 0, o: 0.5 }), gap: 1, lit: 2.4 }],
      [0, { ...both({ a: 0.34, e: -0.44, r: 0.98, y: 0.3, p: -0.2, c: 0, o: 0.2 }), part: 11, gap: 0, lit: 2.6 }, 'in'], [0.4, { ...both({ a: 0.4, e: -0.5, r: 0.98, y: 0.36, p: -0.1, c: 0, o: 0.2 }), part: 11.6, gap: 0, lit: 1.6 }],
      [0.52, { ...both({ a: 0.7, e: -0.4, r: 0.92, y: 0.8, p: 0.3, c: 0, o: 0.1 }), part: 5.6, lift: 1.8, gap: 0, lit: 1.6 }], [0.64, { ...both({ a: 1, e: -0.5, r: 0.9, y: 1.1, p: 0.4, c: 0, o: 0 }), gap: 0, lit: 1.8 }, 'in'], [1.15, null],
    ],
  },
  bladetoss: {
    wind: 0.95, throws: [0.02, 0.62],
    rows: [[-0.95, null], [-0.5, COCKS], [-0.08, COCKS], [0.02, CASTS, 'in'], [0.2, CASTS], [0.46, WAITS], [0.6, WAITS], [0.7, CATCHES, 'out'], [0.86, CATCHES], [1.3, null]],
    more: [
      [-0.95, null], [-0.5, { ...both({ a: 0.95, e: 0.7, r: 0.66, y: 0.3, p: 2.5, c: 0, o: 0.7 }), gap: 0.8, lit: 1.4 }], [-0.08, { ...both({ a: 1.15, e: 0.84, r: 0.7, y: 0.3, p: 2.9, c: 0, o: 0.8 }), gap: 1.8, lit: 2 }],
      [0.02, { ...both({ a: 0.26, e: 0.12, r: 1, y: 0.3, p: 0.1, c: 0, o: 0.3 }), gap: 0, lit: 2 }, 'in'], [0.14, { ...both({ a: 0.5, e: -0.3, r: 0.98, y: 0.5, p: -0.1, c: 0, o: 0.2 }), gap: 0, lit: 1.4 }, 'out'],
      [0.44, { ...both({ a: 0.5, e: 0.1, r: 0.86, y: 0.5, p: 1.1, c: 0, o: 0.1 }), gap: 0.4 }], [0.62, { ...both({ a: 0.44, e: 0.2, r: 0.92, y: 0.4, p: 1.1, c: 0, o: 0.1 }), gap: 0.4 }], [0.72, { ...both({ a: 0.8, e: 0.36, r: 0.72, y: 0.4, p: 1.7, c: 0, o: 0.3 }), gap: 1.2, lit: 1.5 }, 'out'],
      [0.86, { ...both({ a: 0.86, e: 0.2, r: 0.74, y: 0.5, p: 1.5, c: 0, o: 0.2 }), gap: 0.4 }], [1.3, null],
    ],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to themselves, by how far into it they are, 0 to 1 ------------------------------------------------------------ */

/** The sun's sets out, and the moon's does not; and then the other way about. */
const [sunGoes, moonGoes] = [within(0.08, 0.2, 0.4, 0.5), within(0.52, 0.64, 0.82, 0.94)];
/** Their swords crossed before them; and the three times they knock. */
const crosses = within(0.08, 0.24, 0.72, 0.9);
export const KNOCKS = [0.34, 0.44, 0.54];
const knocking = (u) => max(...KNOCKS.map((at) => max(0, 1 - abs(u - at) / 0.045)));
/** The two halves of the face come round to one another; each has the word by turns. */
const argues = within(0.08, 0.24, 0.8, 0.93);
const wordOf = (u) => sin(u * TAU * 2.5);
/** One lays down the law, with his sword; and the other puts his across it. */
const holdsForth = within(0.06, 0.2, 0.74, 0.9);
const hushes = within(0.4, 0.54, 0.76, 0.92);
const pressed = within(0.52, 0.66, 0.78, 0.92);

export const VAELIS_KIND = {
  calm: CALM, up: UP,
  poses: { OPENS, SHUTS, SETS, GOES_BY, SKIDS, PAST, WINDS, WHEELS, SETTLES, GATHERS, RISES, HANGS, LANDS, COCKS, CASTS, WAITS, CATCHES, KNEELS, STRUCK },
  run: { lean: 0.34, twist: 0.1, turn: 0.04, crouch: 0.07, hx: -0.08 },
  // (A step is a whole step: one that is hardly more than a foot stands off anyway, one screen would see and another not.)
  habits: [
    ({ into: u }) => { const [a, b] = [sunGoes(u), moonGoes(u)]; return { side: 0.12 * a - 0.12 * b, x1: 0.03 + 0.34 * a, x0: -0.01 - 0.34 * b, z1: -0.09 + 0.1 * a, z0: 0.08 + 0.1 * b, roll: 0.08 * b - 0.08 * a, turn: 0.04 + 0.2 * a - 0.2 * b, twist: 0.06 + 0.34 * a - 0.34 * b, hy: 0.4 * a - 0.4 * b, crouch: 0.014 + 0.04 * max(a, b) }; },
    ({ into: u }) => { const k = crosses(u); return { lean: -0.02 + 0.06 * k, twist: 0.06 * (1 - k), hx: 0.02 + 0.16 * k, hz: 0.12 * k * sin(u * 14) }; },
    ({ into: u }) => { const k = argues(u); return { lean: -0.02, twist: 0.06 + 0.1 * k * wordOf(u), hx: 0.02, hy: 0, hz: 0 }; },
    ({ into: u }) => { const [k, h] = [holdsForth(u), pressed(u)]; return { lean: -0.02 + 0.05 * k, twist: 0.06 - 0.16 * k + 0.2 * h, hx: 0.02 - 0.12 * k + 0.34 * h, hy: 0.2 * k - 0.1 * h }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, [UP, UP, { hold: overAt(o), back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 0.7, every: 7.6, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const own = habitsOf(m);
    const T = clock(m);
    const u = C.into ?? 0;
    const O = s != null ? MOVES[blow] : null;
    // (Its windup may be shorter in a rage: what is written for before the landing is squeezed as his poses are.)
    const w = O && s < 0 ? (s * O.wind) / wind : s;
    const hunts = m.man?.up || 0;
    const rest = blend(EASY, GUARD, hunts);
    const runs = smooth(clamp(C.pace * C.run, 0, 1));
    for (const q in TRAILS) rest[q] = lerp(rest[q], TRAILS[q], runs);
    const want = O ? along(O.more, rest, s, wind, O.wind) : rest;
    if (!O) {
      const h = smooth(clamp(C.hk || 0, 0, 1));
      for (const q in JARRED) want[q] = lerp(want[q], JARRED[q], h);
      const [t, f, a, y] = own;
      if (t > 0.002) want.gap = lerp(want.gap, 0.2 + 2 * max(sunGoes(u), moonGoes(u)), t);
      if (f > 0) { const k = f * crosses(u); toward(want, { ...both({ a: 0.02, e: -0.3, r: 0.72, y: -0.42 - 0.24 * knocking(u), p: 1, c: 0.3, o: 0 }) }, k); }
      if (a > 0) want.gap = lerp(want.gap, 1.3, a * argues(u));
      if (y > 0) {
        const d = pressed(u);
        toward(want, hand('R', { a: 0.16, e: lerp(0.02 + 0.08 * sin(u * 60) * (1 - hushes(u)), -0.62, d), r: 0.86, y: -0.06, p: lerp(0.7 + 0.16 * sin(u * 60) * (1 - hushes(u)), 0.12, d), c: 0, o: 0 }), y * holdsForth(u));
        toward(want, hand('L', { a: 0.2, e: lerp(0.3, -0.42, d), r: 0.8, y: -1.1, p: lerp(0.3, 0.02, d), c: 0, o: 0.4 }), y * hushes(u));
      }
    }
    const now = (B.now ||= { ...want });
    for (const q in want) now[q] = (now[q] ?? want[q]) + (want[q] - (now[q] ?? want[q])) * soon(dt, O || B.was ? 60 : 10);
    B.was = O ? 0.12 : max(0, (B.was || 0) - dt);
    // (They give a little with each step, and with each breath.)
    const give = O ? 0 : 0.055 * C.pace * sin((m.model.walk.phase || 0) * TAU * 2) + 0.018 * sin(T * 1.25);
    B.away = !!O?.throws && s > O.throws[0] && s < O.throws[1];
    /* How they lie to one another: each breathes as the other does not. */
    const rage = m.raging ? 0.5 : 0;
    const quiet = 1 - clamp(now.part / 4, 0, 1);
    const breath = sin(T * 1.25);
    const said = own[2] * argues(u) * (O ? 0 : 1);
    for (const [k, q] of SIDES) {
      const h = B.half[k];
      h.gap = max(0, now.gap + rage * 0.6 + 0.1 * breath) * quiet;
      h.rise = q * 0.32 * breath * quiet;
      h.fore = q * 0.2 * sin(T * 0.8 + 1) * quiet;
      h.face = { gap: 2.5 * said, yaw: -q * 0.92 * said, nod: said * 0.24 * max(0, q * wordOf(u)), tilt: -q * 0.12 * said };
      h.spin = O?.turns ? turning(O.turns, w) : 0;
      h.part = q * now.part;
      h.bank = -q * now.bank;
      h.lift = now.lift;
    }
    B.air = O?.airs && w > O.airs[0] && w < O.airs[1] ? (w - O.airs[0]) / (O.airs[1] - O.airs[0]) : 0;
    B.high = O?.high || 0;
    B.lit = now.lit + rage * 0.6;
    blades(m, { ...now, Rp: now.Rp + give, Lp: now.Lp - give, Re: now.Re + give * 0.6, Le: now.Le - give * 0.6 });
    hangs(m, dt, C, { s, O });
    seam(m);
    lamps(m, B.lit + 0.05 * sin(T * 2.1), O && w > -0.3 && w < 0.6 ? 0.5 : 0);
    if (!O) knocks(m, own[1] > 0.5 ? u : 0);
    sheds(m, now);
  },
  fall: { gone: 6.2 },
};
const blend = (a, b, k) => { const out = {}; for (const q in a) out[q] = lerp(a[q], b[q], k); return out; };
const toward = (o, to, k) => { for (const q in to) o[q] = lerp(o[q], to[q], k); };
const turning = (rows, w) => { const [a, b, k] = keysAt(rows.map(([at, v]) => [at, { v }]), w, 1, 1); return w > rows[rows.length - 1][0] ? 0 : lerp(a.v, b.v, k); };
/** How far he has gone over to each of his habits, 0 to 1. */
const habitsOf = (m) => VAELIS_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
const still = () => ({ gap: 0, rise: 0, fore: 0, part: 0, bank: 0, lift: 0, spin: 0, face: { gap: 0, yaw: 0, nod: 0, tilt: 0 }, falls: null });
const bodyOf = (m) => (m.vaelis ||= { on: {}, half: { L: still(), R: still() }, lit: 1, knocked: 0 });

/* ------------------------------------------------------------ his swords ------------------------------------------------------------ */

const _c = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _o = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const units = (v, x, y, z) => v.set(x * U, y * U, z * U);
const LIMB = [B0.arm * U, B0.grip * U];
const REACH = (LIMB[0] + LIMB[1]) * 0.985;
const sword = (p, k) => (k === 'R' ? p.hand : p.offhand);

/** Puts either of them where it belongs, and the arm to it. */
function blades(m, now) {
  const { parts: p, walk: W, fighter: F } = m.model;
  const B = bodyOf(m);
  const floor = (W?.drop || 0) / (m.baseScale || 1);
  for (const [k, q] of SIDES) {
    const [a, e, r, y, pitch, c, o] = ['a', 'e', 'r', 'y', 'p', 'c', 'o'].map((n) => now[k + n]);
    const arm = p[`arm${k}`];
    const at = placed(m, p.body, _c, arm.position.x, arm.position.y, arm.position.z);
    _p.copy(at).addScaledVector(wayTo(_v, q * a, e), REACH * r);
    _p.y = max(_p.y, floor + 3 * U);
    // It is turned up as it nears the floor, and never goes into it.
    const d = wayTo(_d, q * y, pitch);
    const least = (floor + 0.5 * U - _p.y) / (TIP[0] * U + 0.4 * U);
    if (d.y < least && !(m.dead && B.lets)) { const flat = Math.hypot(d.x, d.z) || 1; const to = Math.sqrt(1 - min(1, least * least)) / flat; d.set(d.x * to, least, d.z * to); }
    armTo(m, k, LIMB, _p, _v.set(q * (0.7 + 0.3 * o), lerp(-0.75, 0.6, o), -0.4));
    closeOn(m, k, d);
    const node = sword(p, k);
    if (B.lets) continue;
    turnedAs(m, p[`elbow${k}`], _q);
    node.position.copy(F.weapon.at);
    node.quaternion.copy(_q.invert().multiply(bladeTo(_r, d, q * c)));
    node.visible = !B.away;
  }
}

/** Where the points of the two swords are, half way between them, in the model (and off the floor as he is). */
export function pointsMeet(m, v) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  v.set(0, 0, 0);
  for (const [k] of SIDES) { const at = placed(m, sword(p, k), _w, 0, TIP[0] * U, TIP[1] * U); v.x += at.x / 2; v.y += at.y / 2; v.z += at.z / 2; }
  v.y += B.high * 4 * B.air * (1 - B.air);
  return v;
}

/* ------------------------------------------------------------ the two halves ------------------------------------------------------------ */

/** Everything that is cut in two, on side `k`: what hangs from the middle of him and goes with that half. */
const CUT = ['chest', 'hips', 'face', 'arm', 'leg'];
/** Sets every half where it is as they stand: before anything else is worked out this frame. */
export function whole(m) {
  const { parts: p, rests } = m.model;
  const B = bodyOf(m);
  for (const [k, q] of SIDES) {
    const h = B.half[k];
    for (const c of CUT) {
      const o = p[c + k];
      units(o.position, q * h.gap, c === 'leg' ? 0 : h.rise, c === 'leg' ? 0 : h.fore).add(rests[c + k]);
      if (c === 'arm' || c === 'leg') continue;
      o.quaternion.identity();
    }
    const f = h.face;
    p[`face${k}`].position.x += q * f.gap * U;
    p[`face${k}`].rotation.set(f.nod, f.yaw, f.tilt);
  }
}
/** Takes joint `o` along with `how`, which is a move of the whole model. */
function carry(root, o, how) {
  placeOf(o.parent, root, _n);
  o.updateMatrix();
  _o.copy(_n).invert().multiply(how).multiply(_n).multiply(o.matrix);
  _o.decompose(o.position, o.quaternion, _w);
}
/** And has them go off, each his own way, once he is posed and his feet are down. */
export function parts(m) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  for (const [k] of SIDES) {
    const h = B.half[k];
    if (!h.falls && abs(h.part) < 0.01 && !h.spin && h.lift < 0.01) continue;
    if (h.falls) _m.copy(h.falls); else {
      // Round the middle of the pair of them; out to his own side; and leaning over from the hips.
      _m.makeRotationY(h.spin).multiply(_o.makeTranslation(h.part * U, h.lift * U, 0));
      if (h.bank) _m.multiply(_o.makeTranslation(0, B0.hip * U, 0)).multiply(_o.makeRotationZ(h.bank)).multiply(_o.makeTranslation(0, -B0.hip * U, 0));
    }
    const how = _m.clone();
    for (const c of CUT) carry(root, p[c + k], how);
  }
}
/** The light there is between them: as wide as they are apart, until they are too far. */
function seam(m) {
  const { parts: p } = m.model;
  const { L, R } = bodyOf(m).half;
  const apart = abs(R.part) + abs(L.part);
  const g = (R.gap + L.gap) / 2;
  for (const [o, wide] of [[p.lightC, g], [p.lightH, g], [p.lightF, g + R.face.gap]]) {
    o.visible = apart < 1 && wide < 2.2;
    // (A line of light, and then a sheet of it, and as it is stretched it goes thin again.)
    o.scale.set((0.62 + 2 * wide) * 2.4 * (1 - 0.8 * ramp(1, 2.2, wide)), 1, 1);
  }
}

/* ------------------------------------------------------------ what hangs from them ------------------------------------------------------------ */

const bends = (long) => [
  (x, y, z, out) => { const h = clamp(-y / long, 0, 1.1); out[2] = -long * 0.3 * h * h; out[1] = long * 0.06 * h * h; },
  (x, y, z, out) => { const h = clamp(-y / long, 0, 1.1); out[0] = long * 0.24 * h * h; },
  ...rippling((x, y, z, out) => { const h = clamp(-y / long, 0, 1.1); out[2] = -long * 0.035 * h * (0.5 + h); return h * 5 + abs(x) * 0.16; }),
];
const BENDS = { cape: bends(CAPES.long), fall: bends(FALL.long) };
function hangs(m, dt, C, { s, limp = 0 }) {
  const { root, parts: p, walk: W } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  const air = B.air > 0 ? 1 : 0;
  const floor = (W?.drop || 0) / (m.baseScale || 1) / U;
  const go = C.run * C.pace;
  const spin = air && B.half.R.spin ? 1 : 0;
  for (const [k, q] of SIDES) {
    const g = p[`cape${k}`];
    placeOf(g.parent, root, _n);
    // Down, however his back is bent.
    _v.set(0, -1, 0).transformDirection(_m.copy(_n).invert());
    const down = [atan2(-_v.z, -_v.y), asin(clamp(_v.x, -1, 1))];
    const want = {
      x: clamp(down[0] + 0.08 + 0.5 * max(0, fb) + 0.4 * go + 0.9 * air + 0.02 * sin(t * 1.1 + q), 0.08, air ? 0.5 : 1.4), z: clamp(down[1] * 0.7 + lr * 0.4 + q * (0.02 + 0.1 * go + 0.5 * spin + (s != null ? 0.08 : 0)), -0.7, 0.7),
      curl: clamp(fb * 0.9 + 0.08 + 0.4 * go + 0.2 * air, -0.05, 0.7), side: lr * 0.4 + 0.05 * sin(t * 0.9 + q * 0.8) + q * (0.1 * C.pace + 0.7 * spin),
    };
    const S = (f, stiff, damp) => after(B.on, k + f, want[f], stiff, damp, dt);
    const at = { x: max(0.06, S('x', 64, 9)), z: S('z', 64, 9), curl: S('curl', 44, 5), side: S('side', 44, 5) };
    const lay = () => {
      g.rotation.set(at.x, 0, at.z);
      g.updateMatrix();
      _m.multiplyMatrices(_n, g.matrix);
      let least = 99;
      for (const [x, y, z] of CAPES.low) { const h = min(1.1, -y / CAPES.long); least = min(least, units(_v, x * q, y + CAPES.long * 0.06 * h * h * at.curl, z - CAPES.long * 0.3 * h * h * at.curl).applyMatrix4(_m).y / U); }
      return least - floor;
    };
    // Low as he may go, the ends of them trail on the floor and not in it.
    for (let i = 0; i < 30 && !air && !limp; i++) {
      if (lay() > 0.4) break;
      if (at.curl < 1.4) at.curl += 0.12; else at.x += 0.07;
    }
    lay();
    for (const o of g.cloths) { o.morphTargetInfluences[0] = at.curl; o.morphTargetInfluences[1] = at.side; ripple(o, 2, 0.5 + 0.9 * C.pace, t * 2.1 + q + C.a); }
    // The shoulder goes some of the way with the arm.
    p[`guard${k}`].quaternion.identity().slerp(p[`arm${k}`].quaternion, 0.2);
  }
  /* The one's hair. */
  placeOf(p.fall.parent, root, _n);
  _v.set(0, -1, 0).transformDirection(_n.invert());
  const x = after(B.on, 'hx', clamp(atan2(-_v.z, -_v.y) * (1 - 0.5 * limp) + 0.04 + 0.5 * max(0, fb) + 0.5 * go + 0.4 * air, -0.1, 1.5), 60, 6, dt);
  p.fall.rotation.set(max(-0.02, x), 0, after(B.on, 'hz', clamp(asin(clamp(_v.x, -1, 1)) + lr * 0.5 - 0.5 * spin, -0.8, 0.8), 50, 5, dt));
  for (const o of p.fall.cloths) { o.morphTargetInfluences[0] = after(B.on, 'hc', 0.1 + 0.5 * go + 0.4 * air + max(0, fb), 40, 4.4, dt); o.morphTargetInfluences[1] = lr * 0.6; ripple(o, 2, 0.4 + 0.5 * C.pace, t * 1.8 + C.a); }
}

/** How bright a light is: past its own brightness it goes white. */
const bright = (mat, k) => { const h = max(0, k - 1); mat.color.setRGB(min(k, 1) + 0.9 * h, min(k, 1) + 0.9 * h, min(k, 1) + 0.9 * h); };
function lamps(m, k, more = 0) {
  const { fire, lit } = m.model;
  const by = 0.86 + 0.24 * (k - 1);
  bright(fire, by);
  for (const [q] of SIDES) { bright(lit[q], by); bright(lit[`blade${q}`], by + more); }
}

const DUST = { R: [0xfff0b4, 0xffd25e, 0xffaa2a], L: [0xffffff, 0xaacfff, 0x6ca4f4] };
/** What comes off the edges of them where they were cut: gold on the one side of it and silver on the other. */
function sheds(m, { gap, part, lit }) {
  const g = m.game;
  if (!g?.fx?.emit || !m.obj) return;
  const { parts: p } = m.model;
  for (const { R } of monsterEvents(m, 'seam', 26, gap > 0.8 || part > 2 || lit > 1.5)) {
    const [k, q] = SIDES[(R() * 2) | 0];
    p[`chest${k}`].localToWorld(units(_v, q * 0.4, -14 + R() * 32, (R() - 0.5) * 5));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.5, 0.2 + R() * 0.6, (R() - 0.5) * 0.5, DUST[k][(R() * 3) | 0], 0.05 + 0.05 * R(), 0.8, -0.2);
  }
}
/** Each time they knock there is a spark. */
function knocks(m, u) {
  const B = bodyOf(m);
  const n = KNOCKS.filter((at) => u >= at && u < 0.7).length;
  if (n > B.knocked) {
    const { parts: p } = m.model;
    p.hand.localToWorld(units(_v, 0, 15, 0));
    m.game?.fx?.burst?.(_v.x, _v.y, _v.z, n % 2 ? 0xffd25e : 0xaacfff, 9, 2.2);
    B.rang = (B.rang || 0) + 1;
  }
  B.knocked = n;
}

/** His pose this frame, for `carvedBody` (src/entities/grand/fighterBody.js): the two of him put together first, or he would be posed as he was last apart. */
export function goesOn(m, dt, { t, ctx, atk, s, windS }, move) {
  whole(m);
  poseMan(m, dt, { t, hk: ctx.hk, look: ctx.lookSm, s: atk ? s : null, wind: windS, blow: atk, track: (stand) => rigPose(m, stand) || (move && keyedPose(move.rows, stand, s, windS, move.wind)) });
}

/* ------------------------------------------------------------ off the floor ------------------------------------------------------------ */

function flies(m) {
  const { root, walk: W } = m.model;
  const B = m.vaelis;
  const u = B?.air || 0;
  if (m.dead || !(u > 0)) return;
  W.free = 1;
  root.position.y = B.high * 4 * u * (1 - u);
}

/* ------------------------------------------------------------ the end of them ------------------------------------------------------------ */

/**
 * By seconds since: he is on his knees, and the swords go out of his hands to either side. The two of them come apart, and their faces come round, and they look at
 * one another. The sun's goes over on his side, with the light in him to the sky. The moon's goes to him on his knees, and lies down where he used to be; and there
 * they are shut, for the first time. A light goes all along between them, and out.
 */
export const DONE = { kneels: [0.14, 0.56], lets: 0.72, parts: [0.95, 1.6], looks: [1.4, 1.9], sun: [2.15, 2.8], goes: [2.95, 3.85], moon: [3.95, 4.55], shut: 4.55, out: [4.75, 5.7], gone: VAELIS_KIND.fall.gone };
/** How far each goes, in units; where the moon's kneels down by the other; how far over they are, lying; and how high the middle of them is then. */
export const [APART, BESIDE, OVER, LAID] = [6.4, 7, 1.46, 10.3];
/** How far over he is, `u` seconds into it: faster and faster, and he comes to rest. */
const topples = ([a, b], u) => { const w = clamp((u - a) / (b - a), 0, 1); return w * w * (1.7 - 0.7 * w) - (u > b ? exp(-(u - b) * 9) * abs(sin((u - b) * 16)) * 0.03 : 0); };
const DROPS = { R: { from: DONE.lets, long: 0.4, to: [0.62, 1], turn: 1.25, over: PI / 2 }, L: { from: DONE.lets + 0.08, long: 0.4, to: [-0.98, 0.36], turn: -0.62, over: PI / 2 } };
export function comesApart(m, dt, u) {
  const { parts: p, root, walk: W, fighter: F } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  B.air = 0;
  B.away = false;
  const [open, looks] = [ramp(...DONE.parts, u), ramp(...DONE.looks, u)];
  const over = { R: topples(DONE.sun, u), L: topples(DONE.moon, u) };
  const goes = clamp((u - DONE.goes[0]) / (DONE.goes[1] - DONE.goes[0]), 0, 1);
  const jolt = ramp(0, 0.12, u) * (1 - ramp(0.2, 0.6, u));
  for (const [k, q] of SIDES) {
    const h = Object.assign(B.half[k], still());
    const up = 1 - clamp(over[k], 0, 1);
    h.gap = 2 * jolt + 0.5 * ramp(0.7, 1, u) * (1 - over.L);
    h.face = { gap: 0, yaw: -q * 1.05 * looks * up, nod: looks * up * (k === 'L' ? 0.1 + 0.4 * goes : 0.1), tilt: q * 0.1 * looks * up };
  }
  whole(m);
  const C = poseFighter(m, dt, mix(STRUCK, KNEELS, ramp(...DONE.kneels, u)), { t: T, hk: 0, look: 0, rate: 12, calm: 0, breaths: 0.4 * (1 - over.L) });
  C.hk = 0;
  /* Their arms: out with the blow; low, to let go; and then before the one as he lies, and out to him, and over him, the other's. */
  const now = blend({ ...EASY, ...JARRED }, { ...EASY, ...both({ a: 1, e: -0.95, r: 0.9, y: 0.9, p: 0.1, c: 0, o: 0 }) }, ramp(0.1, 0.6, u));
  toward(now, both({ a: 0.5, e: -1.25, r: 0.86 }), ramp(DONE.lets, DONE.lets + 0.4, u));
  toward(now, hand('R', { a: 0.14, e: -0.24, r: 0.94, o: 0.2, y: 0.2 }), clamp(over.R * 1.3, 0, 1));
  toward(now, hand('L', { a: -0.8, e: -0.66, r: 0.94, o: 0.3 }), ramp(DONE.goes[0] - 0.3, DONE.goes[0] + 0.3, u));
  toward(now, hand('L', { a: -0.42, e: -0.4, r: 0.9, o: 0.4, y: -0.6 }), clamp(over.L, 0, 1));
  B.lets = u >= DONE.lets;
  blades(m, now);
  // Lying, their knees are not under them any more, and they are drawn up alike.
  for (const [i, k] of ['L', 'R'].entries()) {
    const w = smooth(clamp(over[k] * 1.3, 0, 1));
    const L = W.legs[i];
    [[L.hip, -0.5], [L.knee, 0.9], [L.foot, 0.6]].forEach(([o, x]) => { _q.setFromAxisAngle(_v.set(1, 0, 0), x); o.quaternion.slerp(_q, w); });
  }
  hangCloth(m, dt);
  B.half.R.part = open * APART;
  B.half.L.part = -open * APART;
  hangs(m, dt, C, { s: null, limp: max(over.R, over.L) });
  /* The rays on his shoulder lie along the floor, and not in it. */
  p.guardR.quaternion.slerp(_q.setFromAxisAngle(_v.set(0, 0, 1), 1.5), clamp(over.R, 0, 1));
  for (const [k, q] of SIDES) p[`cape${k}`].rotation.z -= q * 0.16 * clamp(over[k], 0, 1);
  /* And where each has got to: over on his outer side; and by two goes on his knees to him, and over on to him. */
  const hop = sin(clamp(open, 0, 1) * PI) * 1.4;
  const step = goes < 0.5 ? smooth(goes * 2) / 2 : 0.5 + smooth(goes * 2 - 1) / 2;
  const rocks = abs(sin(goes * TAU));
  lies(B.half.R.falls ||= new Matrix4(), APART * open, hop, 0, over.R);
  lies(B.half.L.falls ||= new Matrix4(), lerp(lerp(-APART * open, BESIDE, step), APART, clamp(over.L, 0, 1)), hop + 0.7 * rocks, 0.07 * sin(goes * TAU), over.L);
  parts(m);
  for (const [k] of SIDES) if (u >= DROPS[k].from) dropHeld(m, sword(p, k), dt, u, { ...DROPS[k], weapon: F.blades[k], as: `let${k}` });
  seam(m);
  /* Their lights. */
  const flare = 1 + 1.4 * ramp(0.6, 1.2, u) * (1 - 0.7 * ramp(1.7, 2.3, u)) + 2.2 * ramp(DONE.shut - 0.04, DONE.shut + 0.06, u) * (1 - ramp(DONE.shut + 0.1, DONE.out[0] + 0.3, u));
  lamps(m, flare);
  const left = max(0.14, 1 - ramp(...DONE.out, u));
  for (const [k] of SIDES) {
    bright(m.model.lit[k], (0.86 + 0.24 * (flare - 1)) * left);
    bright(m.model.lit[`blade${k}`], max(0.2, 1 - ramp(1.1, 1.8, u)));
  }
  bright(m.model.fire, (0.86 + 0.24 * (flare - 1)) * left);
  sheds(m, { gap: 0, part: (u > DONE.parts[0] && u < DONE.moon[1]) || (u > DONE.shut && u < DONE.out[0]) ? 3 : 0, lit: 0 });
}
/** A half that is `x` units over and `y` up, rocking by `rock`, and `w` of the way down on the sun's side, over the outside of the knee. */
function lies(M, x, y, rock, w) {
  const foot = 4.5;
  M.makeTranslation(x * U, (y + (LAID - foot) * w + 3 * sin(clamp(w, 0, 1) * PI)) * U, 0);
  return M.multiply(_o.makeTranslation(foot * U, 0, 0)).multiply(_o.makeRotationZ(-OVER * w + rock)).multiply(_o.makeTranslation(-foot * U, 0, 0));
}

/* ------------------------------------------------------------ putting them together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: B0, burns: true, fists: true, kind: VAELIS_KIND, held: 'swordR',
  weapon: { grip: 0, slide: 0 }, gait: { stride: 0.86, lift: 0.13, swing: 0.7, wide: 0.05 },
  cloths: { skirtR: { top: -1.5, stiff: 60, damp: 6.5 }, skirtL: { top: -1.5, stiff: 60, damp: 6.5 } },
  extra(p, hang) {
    p.offhand = hang(p.elbowL, [0, -B0.grip, 0], 'swordL');
    p.face = hang(p.head, [0, 0, 0], null);
    p.lightC = hang(p.body, [0, 0, 0], 'lightC');
    p.lightH = hang(p.hip, [0, 0, 0], 'lightH');
    p.lightF = hang(p.head, [0, 0, 0], 'lightF');
    const bent = (g, how) => { g.cloths = []; g.traverse((o) => { if (o.isMesh) g.cloths.push(bendy(o, U, how)); }); return g; };
    for (const [k, q] of SIDES) {
      p[`chest${k}`] = hang(p.body, [0, 0, 0], `chest${k}`);
      p[`hips${k}`] = hang(p.hip, [0, 0, 0], `hips${k}`);
      p[`face${k}`] = hang(p.face, [0, 0, 0], `head${k}`);
      p[`skirt${k}`] = hang(p[`hips${k}`], [0, 0, 0], `skirt${k}`);
      p[`guard${k}`] = hang(p[`chest${k}`], [q * B0.shoulder[0], B0.shoulder[1], B0.shoulder[2]], `pauldron${k}`);
      p[`cape${k}`] = bent(hang(p[`chest${k}`], CAPES.at, `cape${k}`), BENDS.cape);
    }
    p.fall = bent(hang(p.faceL, FALL.at, 'fall'), BENDS.fall);
  },
};
export function buildVaelis() {
  const form = vaelisForm();
  // (What the kit would hang whole on him is hung in halves.)
  const model = buildMan({ ...form, geos: { ...form.geos, hips: {}, chest: {}, head: {} } }, LOOK);
  const { root, fire, parts: p, fighter: F, walk } = model;
  fire.toneMapped = false;
  model.lit = {};
  const own = (list) => { const mat = fire.clone(); for (const g of list) g.traverse((o) => { if (o.isMesh && o.material === fire) o.material = mat; }); return mat; };
  model.rests = {};
  F.blades = {};
  for (const [k] of SIDES) {
    model.lit[`blade${k}`] = own([sword(p, k)]);
    model.lit[k] = own(CUT.map((c) => p[c + k]));
    for (const c of CUT) model.rests[c + k] = p[c + k].position.clone();
    F.blades[k] = { node: sword(p, k), roll: 'y', tips: F.weapon.tips };
  }
  F.shield = p.offhand;
  F.second = { ...F.blades.L, at: p.offhand.position.clone() };
  walk.busy = /wind|crosscut|passing|twinwheel|bothhalves|bladetoss|recover|stagger/;
  walk.air = { test: () => (model.up || 0) > 0 };
  const planted = model.settle;
  model.settle = (m, dt) => { flies(m); model.up = m.vaelis?.air || 0; planted(m, dt); parts(m); };
  p.strikers = [{ node: p.hand, kind: 'blade' }, { node: p.offhand, kind: 'blade' }];
  // (Not all of his hair, or a picture of his face would be one of his back.)
  p.bust = p.lightF;
  p.bustRoom = 1.6;
  // A picture of him is taken as he is built.
  const him = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, y: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 40; i++) { whole(him); poseMan(him, 0.05, { t: 0 }); }
  return model;
}
