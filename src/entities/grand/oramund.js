import { Matrix4, Quaternion, Vector3 } from 'three';
import { after, bendy, ripple, rippling } from '../adrift.js';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { ends } from '../crabLegs.js';
import { clock } from '../elfRig.js';
import { dropHeld, hangCloth, placeOf, poseFighter } from '../fighterMoves.js';
import { placed } from '../handTo.js';
import { buildMan, drift, stance } from '../man.js';
import { monsterEvents } from '../monsterDice.js';
import { plumb } from '../plumb.js';
import { mix } from '../tornBlock.js';
import { armTo, bladeTo, closeOn, turnedAs, wayTo } from './bladeArms.js';
import { along } from './fighterBody.js';
import { BLIND, CRADLE, CROWN, FEATHER_AT, GAVEL, HEART_AT, JAW, LOCKS, NEEDLE, ORAMUND_BONES, ORAMUND_U, oramundForm, SCALES, TAILS, TASSET } from './oramundForm.js';

/**
 * How Oramund the Weigher goes about it (his body is src/entities/grand/oramundForm.js; what he calls down into the hall is
 * src/entities/grand/bosses/weigher.js).
 *
 * He goes by weight. Whatever he does, the balance in his hand tips first, and the one on his crown and the needle on his belt go after it; the pans hang
 * straight down whatever becomes of him, and swing, and come to rest. The gavel he has over his shoulder until it is wanted, and then all of him goes with it, for it is
 * heavier than he is. When he wants both hands for it the balance goes on a hook at his belt. Where either of them is, is worked out first, and his arm goes to it.
 *
 * Left alone, he holds the balance up and listens to it; he calls the hall to order with the butt of the gavel; he feels whether the steel is still tight over his
 * eyes, and has his beard through his hand down to the weight; and he hears somebody, on the one side of him and then the other. Struck down, he lifts the steel off
 * his eyes, for once, and looks: and it has come out even.
 */
const { abs, exp, max, min, PI, sin } = Math;
const U = ORAMUND_U;
const B0 = ORAMUND_BONES;
const SIDES = [['L', -1], ['R', 1]];
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

/** Set down like a safe. */
const CALM = stance({ lean: 0.02, twist: 0.04, turn: 0.02, crouch: 0.02, x0: -0.06, z0: 0.06, x1: 0.06, z1: -0.08, hx: 0.04 });
const UP = stance({ lean: 0.12, twist: 0.3, turn: 0.18, crouch: 0.1, x0: -0.08, z0: 0.24, x1: 0.1, z1: -0.24, hx: 0 }, CALM);
const STRUCK = stance({ lean: -0.26, twist: 0.2, turn: 0.1, crouch: 0.12, x0: -0.08, z0: 0.16, x1: 0.12, z1: -0.42, hx: -0.2 }, UP);

/** He holds the balance out, and hears it go the one way, and the other; the gavel goes up behind him, and his foot with it; and down. */
const HOLDS = stance({ lean: -0.04, twist: 0.36, turn: 0.2, crouch: 0.12, z0: 0.28, z1: -0.28, hx: 0.06, hz: 0.16 }, UP);
const HEARS = stance({ lean: -0.12, twist: 0.5, turn: 0.26, crouch: 0.2, z0: 0.24, z1: -0.34, hx: 0.04, hz: -0.18 }, UP);
const HEAVES = stance({ lean: -0.42, twist: 0.34, turn: 0.16, crouch: 0.02, fwd: -0.14, z0: 0.46, u0: 0.4, z1: -0.3, hx: -0.16 }, UP);
const JUDGES = stance({ lean: 0.66, tip: 0.2, twist: -0.42, turn: -0.2, crouch: 0.34, fwd: 0.08, x0: -0.14, z0: 0.6, x1: 0.1, z1: -0.5, hx: 0.1, jaw: 0.3 }, UP);
/** His arms are the beam of it: level; down on the one side; down on the other; up with them both; and down. */
const LEVEL = stance({ lean: 0, twist: 0, turn: 0, crouch: 0.08, x0: -0.2, z0: 0.02, x1: 0.2, z1: -0.02, hx: 0.04 }, UP);
const TIPS = (s) => stance({ roll: 0.36 * s, side: -0.1 * s, crouch: 0.16, hz: 0.2 * s, u0: s < 0 ? 0.2 : 0, u1: s > 0 ? 0.2 : 0 }, LEVEL);
const GATHERS = stance({ lean: -0.26, crouch: -0.04, hx: -0.3 }, LEVEL);
const POUNDS = stance({ lean: 0.4, tip: 0.1, crouch: 0.42, x0: -0.26, x1: 0.26, hx: 0.06, jaw: 0.3 }, LEVEL);
/** Right round behind him with it; across; and as far as that takes him. */
const DRAWS = stance({ lean: 0.24, twist: 0.86, turn: 0.42, crouch: 0.28, side: 0.08, x0: -0.14, z0: 0.3, x1: 0.16, z1: -0.24, hx: 0.04 }, UP);
const DRAWN = stance({ lean: 0.3, twist: 1.2, turn: 0.56, crouch: 0.36, side: 0.14, x0: -0.14, z0: 0.34, x1: 0.16, z1: -0.24, hx: 0.04 }, UP);
const SWEEPS = stance({ lean: 0.5, twist: 0, turn: 0, crouch: 0.32, fwd: 0.12, x0: -0.16, z0: 0.46, x1: 0.16, z1: -0.34, hx: 0.04 }, UP);
const CARRIED = stance({ lean: 0.34, twist: -1.16, turn: -0.5, crouch: 0.28, fwd: 0.14, side: -0.1, x0: -0.2, z0: 0.34, x1: 0.1, z1: -0.1, u1: 0.12, hx: 0 }, UP);
/** Down with it; up on his toes with the balance as high as it will go; and down with that. */
const DIPS = stance({ lean: 0.34, twist: 0.1, turn: 0.06, crouch: 0.36, x0: -0.14, z0: 0.16, x1: 0.14, z1: -0.16, hx: 0.24 }, UP);
const RAISES = stance({ lean: -0.2, twist: 0.5, turn: 0.2, roll: 0.12, crouch: -0.03, x0: -0.1, z0: 0.14, x1: 0.1, z1: -0.16, hx: -0.42, hy: -0.2 }, UP);
const DECREES = stance({ lean: 0.34, twist: 0.06, turn: 0.04, crouch: 0.32, x0: -0.16, z0: 0.26, x1: 0.16, z1: -0.26, hx: 0.2, jaw: 0.3 }, UP);
/** Down on his haunches; off the floor, which nobody expects of him; hung there; and down. */
const SINKS = stance({ lean: 0.56, twist: 0, turn: 0, crouch: 0.42, x0: -0.14, z0: 0.14, x1: 0.14, z1: -0.14, hx: 0.06 }, UP);
const LEAPS = stance({ lean: -0.14, twist: 0, turn: 0, crouch: -0.02, x0: -0.06, z0: 0.02, x1: 0.06, z1: -0.3, u0: 0.2, u1: 0.34, hx: -0.34 }, UP);
const HANGS = stance({ lean: -0.4, twist: 0, turn: 0, crouch: 0.1, x0: -0.1, z0: -0.1, x1: 0.1, z1: -0.4, u0: 0.5, u1: 0.56, hx: 0.1 }, UP);
const SENTENCES = stance({ lean: 0.86, tip: 0.24, twist: 0, turn: 0, crouch: 0.42, fwd: 0.08, x0: -0.2, z0: 0.4, x1: 0.2, z1: -0.34, hx: 0.06, jaw: 0.34 }, UP);
/** The end of it. */
const KNEELS = stance({ lean: 0.12, twist: 0, turn: 0, crouch: 0.4, tip: 0.02, x0: -0.06, z0: -0.42, x1: 0.06, z1: -0.42, hx: 0.24 }, UP);

/**
 * Where he has them. The gavel's hand (R) and the balance's (L), out to its own side being up: `a` round from straight ahead and `e` up, `r` how far of his arm's whole length;
 * `o` how high the elbow is. Which way the gavel goes from his fist: `y` round and `p` up (past PI / 2 it is over behind him), and `c` how far it is rolled about itself.
 * `sh`: it lies in the fork on his shoulder; `two`: his other hand is on it too, `g` units along it; `hook`: the balance is on his belt.
 * `w`: how far the balance is turned from square to him; `tip`: how it goes, over 0 with the heart; `lit`: how bright his marks are.
 */
const hand = (k, o) => Object.fromEntries(Object.entries(o).map(([q, v]) => [k + q, v]));
const has = (r, l, more) => ({ ...hand('R', r), ...hand('L', l), ...more });
const EASY = { ...has({ a: -0.1, e: -0.42, r: 0.6, y: 0.5, p: 2, c: 0, o: 0 }, { a: 0.36, e: -0.36, r: 0.72, o: 0 }), sh: 1, two: 0, g: -7.4, hook: 0, w: 0.1, tip: 0, lit: 1 };
const READY = { ...EASY, ...has({ a: 0.7, e: -0.2, r: 0.7, y: 0.5, p: 1.96, c: 0, o: 0.2 }, { a: 0.24, e: -0.1, r: 0.8, o: 0.1 }), sh: 0, lit: 1.2 };
/** At a run it is on his shoulder, and the balance goes before him. */
const RUNS = { sh: 1, Ra: 0, Re: -0.36, Rr: 0.6, La: 0.7, Le: -0.24, Lr: 0.86 };
const JARRED = { ...has({ a: 1.1, e: 0.1, r: 0.8, y: 1, p: 1.7 }, { a: 1.2, e: 0.34, r: 0.92, o: 0.3 }), sh: 0, tip: 2.2, lit: 1.6 };

const both = (o) => ({ two: 1, hook: 1, ...o });
export const MOVES = {
  verdict: {
    wind: 1,
    rows: [[-1, null], [-0.7, HOLDS], [-0.44, HEARS], [-0.14, HEAVES], [0, JUDGES, 'in'], [0.42, JUDGES], [0.95, null]],
    more: [
      [-1, null], [-0.7, { ...has({ a: 0.8, e: 0, r: 0.66, y: 0.6, p: 1.9 }, { a: 0, e: 0.1, r: 0.96, o: 0.1 }), sh: 0, tip: -1.5 }], [-0.44, { ...has({ a: 0.95, e: 0.5, r: 0.72, y: 0.5, p: 2.3, o: 0.4 }, { a: 0, e: 0.14, r: 0.97, o: 0.1 }), sh: 0, tip: 1.6, lit: 1.6 }],
      [-0.14, { ...has({ a: 0.5, e: 1.2, r: 0.9, y: 0.16, p: 2.75, o: 0.6 }, { a: 0.5, e: 0, r: 0.92 }), sh: 0, tip: 1.9, lit: 2.2 }], [0, { ...has({ a: -0.36, e: -0.62, r: 0.94, y: -0.1, p: -0.16, o: 0.1 }, { a: 1.7, e: 0.24, r: 0.9, o: 0.3 }), sh: 0, tip: 2, lit: 3 }, 'in'],
      [0.4, { ...has({ a: -0.36, e: -0.62, r: 0.94, y: -0.1, p: -0.14, o: 0.1 }, { a: 1.5, e: 0.1, r: 0.9, o: 0.2 }), sh: 0, tip: 1.4, lit: 1.8 }], [0.66, { ...has({ a: 0.5, e: -0.6, r: 0.8, y: 0.3, p: 1.3, o: 0.2 }, { a: 0.7, e: -0.1, r: 0.8 }), sh: 0, tip: 0.2 }], [0.95, null],
    ],
  },
  scalestip: {
    wind: 1.1,
    rows: [[-1.1, null], [-0.8, LEVEL], [-0.54, TIPS(1)], [-0.28, TIPS(-1)], [-0.1, GATHERS], [0, POUNDS, 'in'], [0.44, POUNDS], [1.05, null]],
    more: [
      [-1.1, null], [-0.8, { ...has({ a: 1.5, e: 0, r: 0.92, y: 1.5, p: 0.5, o: 0.2 }, { a: 1.5, e: 0, r: 0.94, o: 0.2 }), sh: 0, w: 0, tip: 0 }],
      [-0.54, { ...has({ a: 1.5, e: 0.5, r: 0.96, y: 1.54, p: 0.56, o: 0.3 }, { a: 1.5, e: -0.46, r: 0.96, o: 0.2 }), sh: 0, w: 0, tip: -1.9, lit: 1.5 }], [-0.28, { ...has({ a: 1.5, e: -0.44, r: 0.96, y: 1.54, p: 0.1, o: 0.2 }, { a: 1.5, e: 0.62, r: 0.96, o: 0.3 }), sh: 0, w: 0, tip: 1.9, lit: 1.8 }],
      [-0.1, { ...has({ a: 1.4, e: 0.96, r: 0.96, y: 1.4, p: 1.2, o: 0.4 }, { a: 1.4, e: 1, r: 0.96, o: 0.4 }), sh: 0, w: 0, tip: 0, lit: 2.2 }], [0, { ...has({ a: 0.8, e: -0.64, r: 0.96, y: 0.06, p: -0.12, o: 0.2 }, { a: 1.3, e: -0.2, r: 0.96, o: 0.2 }), sh: 0, w: 0, tip: 0, lit: 3 }, 'in'],
      [0.44, { ...has({ a: 0.8, e: -0.64, r: 0.95, y: 0.06, p: -0.1, o: 0.2 }, { a: 1.3, e: -0.2, r: 0.94, o: 0.2 }), sh: 0, w: 0, tip: 0, lit: 1.6 }], [0.72, { ...has({ a: 0.9, e: -0.5, r: 0.8, y: 0.8, p: 1.3 }, { a: 0.7, e: -0.2, r: 0.8 }), sh: 0, tip: 0 }], [1.05, null],
    ],
  },
  measure: {
    wind: 0.9,
    rows: [[-0.9, null], [-0.5, DRAWS], [-0.12, DRAWN], [0, SWEEPS, 'in'], [0.14, CARRIED, 'out'], [0.38, CARRIED], [0.92, null]],
    more: [
      [-0.9, null], [-0.66, { ...hand('R', { a: 0.9, e: -0.2, r: 0.7, y: 1, p: 1.2, c: 0.6 }), sh: 0, hook: 1, two: 0.3, tip: 0.6 }], [-0.5, both({ ...hand('R', { a: 0.5, e: -0.5, r: 0.82, y: 1.5, p: 0.1, c: 1.57 }), sh: 0, g: -5.4, lit: 1.4 })], [-0.12, both({ ...hand('R', { a: 0.7, e: -0.5, r: 0.86, y: 2, p: 0.02, c: 1.57 }), sh: 0, g: -5.4, lit: 1.9 })],
      [0, both({ ...hand('R', { a: -0.52, e: -0.62, r: 0.78, y: -0.06, p: -0.12, c: 1.57 }), sh: 0, g: -5.4, lit: 3 }), 'in'], [0.13, { ...has({ a: -0.86, e: -0.5, r: 0.84, y: -0.95, p: -0.02, c: 1.57 }, { a: 1.3, e: -0.1, r: 0.86, o: 0.2 }), sh: 0, hook: 1, lit: 2 }, 'out'], [0.36, { ...has({ a: -0.92, e: -0.44, r: 0.8, y: -1.2, p: 0.12, c: 1.4 }, { a: 1.4, e: -0.2, r: 0.84, o: 0.2 }), sh: 0, hook: 1, lit: 1.4 }],
      [0.6, { ...hand('R', { a: 0.1, e: -0.3, r: 0.76, y: -0.6, p: 1.3, c: 0.3 }), sh: 0, hook: 1, two: 0.4 }], [0.92, null],
    ],
  },
  balance: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.8, DIPS], [-0.42, RAISES, 'out'], [-0.1, RAISES], [0, DECREES, 'in'], [0.46, DECREES], [1.05, null]],
    more: [
      [-1.2, null], [-0.8, { ...has({ a: 0.8, e: -0.7, r: 0.86, y: 0.3, p: 1.5 }, { a: 0.1, e: -0.44, r: 0.8 }), sh: 0, w: 0, tip: -1.4 }], [-0.42, { ...has({ a: 0.9, e: -0.96, r: 0.92, y: 0.4, p: 1.48 }, { a: 0.3, e: 1.2, r: 0.98, o: 0.5 }), sh: 0, w: 0, tip: 1.2, lit: 1.8 }, 'out'],
      [-0.1, { ...has({ a: 0.9, e: -0.9, r: 0.94, y: 0.4, p: 1.48 }, { a: 0.24, e: 1.3, r: 1, o: 0.5 }), sh: 0, w: 0, tip: 0, lit: 2.4 }], [0, { ...has({ a: 0.7, e: -1, r: 0.84, y: 0.3, p: 1.5 }, { a: 0.2, e: 0, r: 0.86, o: 0.2 }), sh: 0, w: 0, tip: 2.6, lit: 3 }, 'in'],
      [0.46, { ...has({ a: 0.7, e: -1, r: 0.84, y: 0.3, p: 1.5 }, { a: 0.2, e: -0.04, r: 0.86, o: 0.2 }), sh: 0, w: 0, tip: 1.6, lit: 1.8 }], [1.05, null],
    ],
  },
  sentence: {
    wind: 1.2, airs: [-0.56, 0], high: 1.15,
    rows: [[-1.2, null], [-0.76, SINKS], [-0.6, SINKS], [-0.42, LEAPS, 'out'], [-0.14, HANGS], [0, SENTENCES, 'in'], [0.5, SENTENCES], [1.15, null]],
    more: [
      [-1.2, null], [-0.94, { ...hand('R', { a: 0.4, e: -0.5, r: 0.7, y: 0.3, p: 1.5 }), sh: 0, hook: 1, two: 0.3, tip: 0.8 }], [-0.76, both({ ...hand('R', { a: -0.3, e: -0.7, r: 0.8, y: 0, p: 0.7 }), sh: 0, lit: 1.4 })], [-0.6, both({ ...hand('R', { a: -0.3, e: -0.72, r: 0.82, y: 0, p: 0.64 }), sh: 0, lit: 1.6 })],
      [-0.42, both({ ...hand('R', { a: -0.4, e: 0.9, r: 0.78, y: 0, p: 1.9, o: 0.4 }), sh: 0, lit: 2 }), 'out'], [-0.14, both({ ...hand('R', { a: -0.7, e: 1.16, r: 0.64, y: 0, p: 2.7, o: 0.5 }), sh: 0, lit: 2.6 })],
      [0, both({ ...hand('R', { a: -0.44, e: -0.56, r: 0.98, y: 0, p: -0.12, o: 0.2 }), sh: 0, lit: 3.4 }), 'in'], [0.5, both({ ...hand('R', { a: -0.44, e: -0.56, r: 0.98, y: 0, p: -0.1, o: 0.2 }), sh: 0, lit: 1.8 })],
      [0.8, { ...hand('R', { a: 0.2, e: -0.5, r: 0.76, y: 0.2, p: 1.2 }), sh: 0, hook: 1, two: 0.4 }], [1.15, null],
    ],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to himself, by how far into it he is, 0 to 1 ------------------------------------------------------------ */

/** He has it up before his face; and it goes down with the heart, and up, and less, and less. */
const weighs = within(0.06, 0.22, 0.76, 0.93);
const settling = (u) => 2.2 * sin((u - 0.2) * 24) * ramp(0.2, 0.26, u) * exp(-max(0, u - 0.26) * 5.4);
/** Three times on the floor with the butt of it. */
const orders = within(0.05, 0.22, 0.78, 0.94);
export const KNOCKS = [0.36, 0.47, 0.58];
const lifted = (u) => { for (const at of KNOCKS) if (u > at - 0.085 && u < at) return sin(((u - at + 0.085) / 0.085) ** 1.6 * PI) ** 0.8; return 0; };
/** One hand to the steel, and pulls it straight; and then to his beard, and down. */
const free = within(0.03, 0.16, 0.8, 0.95);
const feels = within(0.14, 0.24, 0.36, 0.46);
const strokes = within(0.38, 0.5, 0.74, 0.86);
const down = (u) => smooth(clamp((u - 0.5) / 0.22, 0, 1));
/** Somebody is on the one side of him; no, on the other. */
const [hearsOne, hearsOther] = [within(0.08, 0.13, 0.42, 0.5), within(0.52, 0.57, 0.82, 0.93)];

export const ORAMUND_KIND = {
  calm: CALM, up: UP,
  poses: { HOLDS, HEARS, HEAVES, JUDGES, LEVEL, GATHERS, POUNDS, DRAWS, DRAWN, SWEEPS, CARRIED, DIPS, RAISES, DECREES, SINKS, LEAPS, HANGS, SENTENCES, KNEELS, STRUCK },
  run: { lean: 0.26, twist: 0.06, turn: 0.02, crouch: 0.08, hx: -0.06 },
  habits: [
    ({ into: u }) => { const k = weighs(u); const h = clamp(settling(u), -1, 1); return { lean: 0.02 - 0.06 * k, twist: 0.04 + 0.2 * k, hx: 0.04 + 0.14 * k + 0.3 * within(0.66, 0.7, 0.74, 0.8)(u), hy: -0.24 * k, hz: 0.22 * k * h, roll: 0.05 * k * h }; },
    ({ into: u }) => { const [k, l] = [orders(u), lifted(u)]; return { lean: 0.02 + 0.2 * k - 0.1 * l, twist: 0.04 - 0.2 * k, turn: 0.02 - 0.1 * k, roll: -0.06 * k, crouch: 0.02 + 0.26 * k - 0.08 * l, hx: 0.04 - 0.2 * k + 0.16 * l, jaw: 0.4 * within(0.6, 0.63, 0.7, 0.74)(u) }; },
    ({ into: u }) => { const [f, s] = [feels(u), strokes(u)]; return { lean: 0.02 + 0.06 * f, hx: 0.04 + 0.26 * f - 0.24 * s, hz: 0.12 * f - 0.08 * s, twist: 0.04 + 0.12 * (f + s), hy: 0.1 * f }; },
    ({ into: u }) => { const [a, b] = [hearsOne(u), hearsOther(u)]; return { hy: 0.86 * a - 0.9 * b, twist: 0.04 + 0.26 * a - 0.36 * b, turn: 0.02 + 0.24 * a - 0.3 * b, hz: -0.14 * a + 0.16 * b, lean: 0.02 + 0.08 * (a + b), x1: 0.06 + 0.36 * a, z1: -0.08 + 0.12 * a, x0: -0.06 - 0.36 * b, z0: 0.06 + 0.1 * b, side: 0.12 * a - 0.12 * b, crouch: 0.02 + 0.05 * (a + b) }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, [UP, UP, { hold: overAt(o), back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 0.85, every: 7.8, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const own = habitsOf(m);
    const T = clock(m);
    const u = C.into ?? 0;
    const O = s != null ? MOVES[blow] : null;
    // (Its windup may be shorter in a rage: what is written for before the landing is squeezed as his poses are.)
    const w = O && s < 0 ? (s * O.wind) / wind : s;
    const rest = blend(EASY, READY, m.man?.up || 0);
    toward(rest, RUNS, smooth(clamp(C.pace, 0, 1)));
    // It is never quite still, if nobody else would see it.
    rest.tip = 0.34 * sin(T * 0.83) + 0.2 * sin(T * 1.9 + 1) + 0.5 * C.pace * sin(C.a);
    const want = O ? along(O.more, rest, s, wind, O.wind) : rest;
    if (!O) {
      const h = smooth(clamp(C.hk || 0, 0, 1));
      for (const q in JARRED) want[q] = lerp(want[q], JARRED[q], h);
      const [a, o, f, l] = own;
      if (a > 0) toward(want, { ...hand('L', { a: -0.2, e: 0.16, r: 0.9, o: 0.2 }), w: 0, tip: settling(u) }, a * weighs(u));
      if (o > 0) toward(want, { ...hand('R', { a: 0.5, e: -1.06 + 0.24 * lifted(u), r: 0.98 - 0.16 * lifted(u), y: 0.4, p: 1.5, o: 0 }), sh: 0 }, o * orders(u));
      if (f > 0) {
        want.hook = lerp(want.hook, 1, f * free(u));
        toward(want, hand('L', { a: -0.72 - 0.1 * sin(u * 90) * feels(u), e: 0.58, r: 0.72, o: 0.5 }), f * feels(u));
        toward(want, { ...hand('L', { a: -0.76, e: lerp(0.1, -0.52, down(u)), r: lerp(0.78, 0.86, down(u)), o: 0.1 }) }, f * strokes(u));
        want.beard = f * strokes(u);
      }
      if (l > 0) want.tip += l * 2 * (hearsOther(u) - hearsOne(u));
    }
    const now = (B.now ||= { ...want });
    for (const q in want) now[q] = (now[q] ?? want[q]) + (want[q] - (now[q] ?? want[q])) * soon(dt, O || B.was ? 60 : own[1] > 0 ? 40 : 9);
    if (want.beard === undefined) now.beard = (now.beard || 0) * (1 - soon(dt, 9));
    B.was = O ? 0.12 : max(0, (B.was || 0) - dt);
    // (His hands give a little with each step, and each breath.)
    const give = O ? 0 : 0.05 * C.pace * sin(C.a * 2) + 0.014 * sin(T * 1.7);
    B.air = O?.airs && w > O.airs[0] && w < O.airs[1] ? (w - O.airs[0]) / (O.airs[1] - O.airs[0]) : 0;
    B.high = O?.high || 0;
    arms(m, { ...now, Re: now.Re + give, Le: now.Le - give, Rp: now.Rp + give });
    balances(m, dt, C, now);
    hangs(m, dt, C, { now, busy: !!O });
    lamps(m, now.lit, { t: T, rage: m.raging ? 1 : 0, dt });
    if (!O) knocks(m, own[1] > 0.5 ? u : 0);
  },
  fall: { gone: 6.6 },
};
const blend = (a, b, k) => { const out = {}; for (const q in a) out[q] = lerp(a[q], b[q], k); return out; };
const toward = (o, to, k) => { for (const q in to) o[q] = lerp(o[q], to[q], k); };
/** How far he has gone over to each of his habits, 0 to 1. */
const habitsOf = (m) => ORAMUND_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
const bodyOf = (m) => (m.oramund ||= { on: {}, knocked: 0, at: null });

/* ------------------------------------------------------------ the gavel, and his hands ------------------------------------------------------------ */

const _c = new Vector3();
const _d = new Vector3();
const _h = new Vector3();
const _o = new Vector3();
const _p = new Vector3();
const _s = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const units = (v, x, y, z) => v.set(x * U, y * U, z * U);
const LIMB = [B0.arm * U, B0.grip * U];
const REACH = (LIMB[0] + LIMB[1]) * 0.985;
const floorOf = (m) => (m.model.walk?.drop || 0) / (m.baseScale || 1);
/** Where a hand of his would be, by its own numbers. */
const reaches = (m, k, q, now, v) => { const { parts: p } = m.model; const arm = p[`arm${k}`]; placed(m, p.body, v, arm.position.x, arm.position.y, arm.position.z); return v.addScaledVector(wayTo(_v, q * now[`${k}a`], now[`${k}e`]), REACH * now[`${k}r`]); };
const elbow = (q, o) => _v.set(q * (0.8 + 0.3 * o), lerp(-0.7, 0.6, o), -0.4);

/** Puts the gavel where it belongs, and his arms to it. */
function arms(m, now) {
  const { parts: p, fighter: F } = m.model;
  const B = bodyOf(m);
  const floor = floorOf(m);
  // The shoulder goes some of the way with the arm, and what is on it with that.
  for (const [k] of SIDES) { const q = p[`arm${k}`].quaternion; p[`pauldron${k}`].quaternion.identity().slerp(q, 0.58 + 0.2 * ramp(-0.2, 0.8, _v.set(0, -1, 0).applyQuaternion(q).y)); }
  const at = reaches(m, 'R', 1, now, _p);
  const d = wayTo(_d, now.Ry, now.Rp);
  if (now.sh > 0.002) d.lerp(placed(m, p.pauldronR, _w, CRADLE[0] * U, CRADLE[1] * U, CRADLE[2] * U).sub(at).normalize(), smooth(now.sh)).normalize();
  if (!B.lets) {
    // Neither end of it goes into the floor: he has it up as far as that.
    bladeTo(_r, d, now.Rc);
    const z = _w.set(0, 0, 1).applyQuaternion(_r);
    const low = min(at.y + d.y * GAVEL.up * U - (GAVEL.half * abs(z.y) + GAVEL.r * Math.sqrt(max(0, 1 - z.y * z.y))) * U, at.y + d.y * GAVEL.butt * U);
    at.y += max(0, floor + 0.01 - low);
  }
  armTo(m, 'R', LIMB, at, elbow(1, now.Ro));
  closeOn(m, 'R', d);
  if (!B.lets) {
    const node = p.hand;
    turnedAs(m, p.elbowR, _q);
    node.position.copy(F.weapon.at);
    node.quaternion.copy(_q.invert().multiply(bladeTo(_r, d, now.Rc)));
  }
  /* The other: to where the balance is, or to the haft. */
  const on = reaches(m, 'L', -1, now, _s);
  if (now.hook < 1) on.y = max(on.y, floor + (LOWEST + SCALES.out * U * abs(sin(B.on.tip?.x || 0))) * (1 - now.hook));
  const two = smooth(clamp(now.two, 0, 1));
  if (two > 0) {
    // As far along the haft from there as it takes for him to close his hand on it.
    const haft = placed(m, p.hand, _h, 0, 1, 0).sub(placed(m, p.hand, _w, 0, 0, 0));
    const out = placed(m, p.body, _o, p.armL.position.x, p.armL.position.y, p.armL.position.z).sub(_w);
    const near = out.dot(haft);
    const far = Math.sqrt(max(0, REACH * REACH - out.lengthSq() + near * near));
    on.lerp(_w.addScaledVector(haft, clamp(clamp(now.g * U, near - far, near + far), (GAVEL.butt + 1) * U, (GAVEL.up - GAVEL.r - 2) * U)), two);
  }
  armTo(m, 'L', LIMB, on, elbow(-1, now.Lo));
  _w.set(1, 0, 0).lerp(_c.set(0.1, -1, 0.2), now.beard || 0).lerp(d, two).normalize();
  closeOn(m, 'L', _w);
}
/** What there is of the balance under his hand, with the pans hanging down. */
const LOWEST = (-SCALES.beam + SCALES.low + SCALES.r * 0.34 + 0.9) * U;

/* ------------------------------------------------------------ the balance ------------------------------------------------------------ */

/** Where it hangs when it is on its hook, from his hips, and how it lies there. */
const HOOK = [-9.6, -0.8, 7.6];
/** `tilt` of the beam `o`, and where its pans are then, `out` from the middle of it and hung from `y`. */
function level(beam, pans, tilt, [x, y, z], out) {
  beam.rotation.z = tilt;
  for (const [i, o] of pans.entries()) { const k = i ? -1 : 1; o.position.set((x + k * out * Math.cos(tilt)) * U, (y + k * out * sin(tilt)) * U, z * U); }
}
function balances(m, dt, C, now) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  const tilt = clamp(after(B.on, 'tip', -0.26 * now.tip, 34, now.heavy || 3, dt), -0.62, 0.62);
  /* Where it is. */
  const g = p.scales;
  const k = smooth(clamp(now.hook, 0, 1));
  placed(m, p.handL, _p, 0, 0, 0);
  // (The ring of it goes from his hand to the hook and back, round the outside of him.)
  if (k > 0) _p.lerp(placed(m, p.hip, _w, HOOK[0] * U, HOOK[1] * U, HOOK[2] * U), k).add(units(_v, -3 * sin(k * PI), 0, 2 * sin(k * PI)));
  if (k > 0 && !m.dead) _p.y = max(_p.y, floorOf(m) + (LOWEST + SCALES.out * U * abs(sin(tilt))) * (1 - 0.24 * k));
  if (B.set) _p.copy(B.set);
  // What it hangs from goes on, and it comes after: that is what swings it.
  B.at ||= _p.clone();
  const [vx, vz] = [clamp((_p.x - B.at.x) / max(dt, 1e-3), -4, 4), clamp((_p.z - B.at.z) / max(dt, 1e-3), -4, 4)];
  B.at.copy(_p);
  g.position.copy(_p);
  const yaw = lerp(now.w, 0.9, k) + (p.body.rotation.y + p.hip.rotation.y) * 0.5;
  const [sx, sz] = [after(B.on, 'sx', clamp(0.2 * vz + 0.9 * fb, -0.5, 0.6), 30, 2.6, dt), after(B.on, 'sz', clamp(-0.2 * vx + 0.8 * lr, -0.5, 0.5), 30, 2.6, dt)];
  g.rotation.set(sx * 0.4, yaw, sz * 0.3, 'YXZ');
  /* On the hook it is out of the way: he is not using it. */
  g.scale.setScalar(1 - 0.24 * k);
  const pans = [p.panH, p.panF];
  level(p.beam, pans, tilt * (1 - 0.5 * k), [0, SCALES.beam, 0], SCALES.out);
  const floor = floorOf(m);
  for (const [i, o] of pans.entries()) {
    const q = i ? -1 : 1;
    o.rotation.set(sx * 0.6 + 0.04 * sin(t * 2.3 + i), 0, sz * 0.6 + 0.3 * k * q);
    // Set down, a pan stands on the floor, and its chains come down on it in a heap.
    const high = g.position.y + o.position.y * g.scale.x;
    o.scale.y = clamp((high - floor) / (LOW * g.scale.x), 0.16, 1);
  }
  /* The heart goes on beating; the feather would be off if it could. */
  const rate = m.dead ? 0 : m.raging ? 1.9 : 1.05;
  const w = (((t * rate) % 1) + 1) % 1;
  const beat = rate ? exp(-(((w - 0.1) / 0.05) ** 2)) + 0.6 * exp(-(((w - 0.3) / 0.06) ** 2)) : 0;
  B.beat = beat;
  p.heart.scale.set(1 + 0.16 * beat, (1 + 0.12 * beat) / p.panH.scale.y, 1 + 0.2 * beat);
  p.quill.scale.y = 1 / p.panF.scale.y;
  p.quill.position.y = (FEATHER_AT[1] + 0.5 + 0.4 * sin(t * 1.3)) * U;
  p.quill.rotation.set(0.1 * sin(t * 1.7), 0.2 * sin(t * 0.9) + t * 0.1, 0.12 * sin(t * 1.1 + 2) - sz * 0.6);
  /* And whatever has a needle or a beam on him goes after it. */
  const crown = clamp(after(B.on, 'crown', -0.2 * now.tip - 0.6 * p.head.rotation.z, 26, (now.heavy || 2.6) - 0.4, dt), -0.42, 0.42);
  level(p.crownBeam, [p.crownPanR, p.crownPanL], crown, CROWN.at, CROWN.out);
  p.crownBeam.position.y = CROWN.at[1] * U;
  for (const [i, o] of [p.crownPanR, p.crownPanL].entries()) plumb(m, `crown${i}`, o, dt, { x: 0.7 * fb, z: 0.7 * lr, low: -0.8, high: 0.8, stiff: 46, damp: 3.4 });
  p.needle.rotation.z = clamp(after(B.on, 'needle', 0.42 * now.tip, 60, 5, dt), -0.95, 0.95);
}
const LOW = SCALES.low * U;

/* ------------------------------------------------------------ what else hangs from him ------------------------------------------------------------ */

const BENDS = [
  (x, y, z, out) => { const h = clamp(-y / TAILS.long, 0, 1.1); out[2] = -TAILS.long * 0.4 * h * h; out[1] = TAILS.long * 0.1 * h * h; },
  ...rippling((x, y, z, out) => { const h = clamp(-y / TAILS.long, 0, 1.1); out[2] = -0.7 * h; return h * 5 + (x > 0 ? 1.4 : 0); }),
];
function hangs(m, dt, C, { now, busy }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  const go = C.run * C.pace;
  const air = B.air > 0 ? 1 : 0;
  /* His beard hangs straight down before him when he bends, but never into his chest. */
  const head = p.head.rotation.x + (p.jaw?.rotation.x || 0);
  const most = 0.04 - head;
  for (const [i, [o, at]] of [[p.lockM, 0], [p.lockR, 1], [p.lockL, -1]].entries()) {
    plumb(m, `lock${i}`, o, dt, { x: 0.4 * fb - 0.3 * air - 0.02 * abs(at), z: at * 0.05 + lr * 0.6, low: -1.2 - head, high: most, stiff: 66 - 8 * i, damp: 6 });
    o.rotation.x = min(o.rotation.x, most);
  }
  if (now.beard > 0.01) p.lockM.rotation.x = min(most, p.lockM.rotation.x - 0.12 * now.beard);
  /* The ends of what is over his eyes. */
  plumb(m, 'tails', p.tails, dt, { x: 0.06 + 0.7 * max(0, fb) + 0.5 * go + 0.8 * air, z: lr * 0.8, low: 0.02 - p.head.rotation.x, high: 1.5, stiff: 48, damp: 4.4 });
  p.tails.rotation.x = max(p.tails.rotation.x, 0.02);
  for (const o of p.tails.cloths) { o.morphTargetInfluences[0] = after(B.on, 'tc', 0.1 + 0.8 * go + 0.6 * air + max(0, fb), 40, 4.4, dt); ripple(o, 1, 0.3 + 0.8 * C.pace + 0.4 * (busy ? 1 : 0), t * 2.4 + C.a); }
  /* And the plates by his thighs, which those push out of their way. */
  for (const [k, q] of SIDES) {
    const leg = p[`leg${k}`].rotation;
    p[`tasset${k}`].rotation.set(clamp(leg.x * 0.55, -1, 0.3), 0, q * (0.3 + 0.34 * clamp(abs(leg.x) - 0.2, 0, 1)) + 0.5 * max(0, q * leg.z) * q);
  }
}

/** How bright a light is: past its own brightness it goes white. */
const bright = (mat, k) => { const h = max(0, k - 1); mat.color.setScalar(min(k, 1) + 0.9 * h); };
function lamps(m, k, { rage = 0, dt = 0 } = {}) {
  const { fire, lit } = m.model;
  const B = bodyOf(m);
  const by = 0.86 + 0.16 * (k - 1) + 0.12 * rage;
  bright(fire, by);
  bright(lit.gavel, by + 0.12 * max(0, k - 1.4));
  bright(lit.heart, 0.72 + 0.5 * (B.beat || 0));
  // There is a light behind the steel, and it is hardly to be seen until he is angry.
  B.burns = (B.burns || 0) + (max(rage, clamp((k - 1.4) * 0.5, 0, 0.7)) - (B.burns || 0)) * soon(dt, 4);
  bright(lit.blind, 0.3 + 0.85 * B.burns);
}

/** Each time the butt of it comes down there is dust, and everything on him jumps. */
function knocks(m, u) {
  const B = bodyOf(m);
  const n = KNOCKS.filter((at) => u >= at && u < 0.74).length;
  if (n > B.knocked) {
    const { parts: p } = m.model;
    p.hand.localToWorld(units(_v, 0, GAVEL.butt, 0));
    m.game?.fx?.burst?.(_v.x, _v.y + 0.1, _v.z, 0xc9a86a, 9, 2);
    if (B.on.tip) B.on.tip.v += n % 2 ? 1.6 : -1.6;
    if (B.on.crown) B.on.crown.v += n % 2 ? -1.8 : 1.8;
    B.rang = (B.rang || 0) + 1;
  }
  B.knocked = n;
}

/** Where the drum of the gavel is, in the world. */
export const drumAt = (m, v) => m.model.parts.hand.localToWorld(units(v, 0, GAVEL.up, 0));

/* ------------------------------------------------------------ off the floor ------------------------------------------------------------ */

function flies(m) {
  const { root, walk: W } = m.model;
  const B = m.oramund;
  const u = B?.air || 0;
  if (m.dead) return;
  // (Down, he is down: there is nobody like him for that.)
  if (!(u > 0)) { if (B?.flew) W.free = 0; if (B) B.flew = false; return; }
  B.flew = true;
  W.free = 1;
  root.position.y = B.high * 4 * u * (1 - u);
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/**
 * By seconds since: he is on his knees, and the gavel goes out of his hand. He still has the balance up; and he takes hold of the steel and lifts it off his eyes, and they are open.
 * He looks. It goes down, and up, and less, and stands level: heart and feather. He nods. It is set down before him; his chin goes down on his chest, and the light out of his eyes; and he goes over
 * on his side like something that has been pushed off a shelf.
 */
export const DONE = { kneels: [0.12, 0.56], lets: 0.42, takes: [0.8, 1.25], lifts: [1.3, 1.6], looks: [1.5, 1.9], even: 3, nods: [3.05, 3.2, 3.3, 3.45], sets: [3.4, 3.95], bows: [3.7, 4.25], topples: [4.25, 4.85], out: [4.9, 5.7], gone: ORAMUND_KIND.fall.gone };
const OVER = 1.34;
const LIES_AT = Math.asin((GAVEL.r - 1.4) / (GAVEL.up - GAVEL.butt));
/** How far over he is: slowly at first, and then all at once; and he rocks. */
const toppling = (u) => { const [a, b] = DONE.topples; const w = clamp((u - a) / (b - a), 0, 1); return w ** 2.6 + (u > b ? exp(-(u - b) * 9) * abs(sin((u - b) * 15)) * -0.05 : 0); };
/** What of him he can lie on. */
let lies = null;
const LIES = { chest: 'body', head: 'head', pauldronL: 'pauldronL', pauldronR: 'pauldronR', armL: 'armL', armR: 'armR', foreL: 'elbowL', foreR: 'elbowR', hips: 'hip', shinL: 'kneeL', shinR: 'kneeR', footL: 'footL', footR: 'footR', tassetL: 'tassetL', skirt: 'hip' };
function rests(m) {
  const { geos } = oramundForm();
  lies ||= Object.entries(LIES).map(([id, joint]) => [joint, ends([geos[id].solid], 30)]);
  let low = 1e9;
  for (const [joint, balls] of lies) {
    const e = placeOf(m.model.parts[joint], m.model.root, _m).elements;
    for (const [x, y, z] of balls) low = min(low, (() => { _v.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]).applyQuaternion(m.model.root.quaternion); return _v.y; })());
  }
  return low;
}
export function goesDown(m, dt, u) {
  const { parts: p, root, walk: W } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  B.air = 0;
  const over = toppling(u);
  const looks = ramp(...DONE.looks, u);
  const bows = ramp(...DONE.bows, u);
  const [n0, n1, n2, n3] = DONE.nods;
  const nod = max(within(n0, (n0 + n1) / 2, (n0 + n1) / 2, n1)(u), within(n2, (n2 + n3) / 2, (n2 + n3) / 2, n3)(u));
  const pose = mix(STRUCK, KNEELS, ramp(...DONE.kneels, u));
  pose.hx += 0.1 * looks + 0.26 * nod + 0.4 * bows;
  pose.hy = -0.3 * looks * (1 - bows);
  pose.lean += 0.3 * bows * (1 - 0.7 * over);
  const C = poseFighter(m, dt, pose, { t: T, hk: 0, look: 0, rate: 12, calm: 0, breaths: 0.8 * (1 - bows) });
  C.hk = 0;
  /* His arms: the one lets go, and goes to his eyes, and down. The other has the balance. */
  const now = { ...EASY, ...JARRED, beard: 0 };
  toward(now, { ...has({ a: 0.7, e: -0.8, r: 0.9, y: 0.8, p: 0.4 }, { a: 0.06, e: -0.02, r: 0.9, o: 0.1 }), w: 0.1 }, ramp(0.1, 0.6, u));
  const up = smooth(clamp((u - DONE.lifts[0]) / (DONE.lifts[1] - DONE.lifts[0]), 0, 1));
  toward(now, hand('R', { a: -0.7, e: 0.56, r: 0.7, y: 0, p: 0.2, o: 0.5 }), ramp(...DONE.takes, u));
  toward(now, hand('R', { a: -0.6, e: 0.82, r: 0.78 }), up);
  toward(now, hand('R', { a: 0.5, e: -0.8, r: 0.8, o: 0 }), ramp(2, 2.6, u));
  toward(now, hand('L', { a: 0.1, e: -0.9, r: 0.94 }), ramp(...DONE.sets, u));
  toward(now, hand('L', { a: 0.5, e: -0.7, r: 0.7 }), ramp(DONE.sets[1], DONE.topples[1], u));
  toward(now, hand('R', { a: -0.3, e: -0.7, r: 0.8 }), clamp(over, 0, 1));
  // Down with the heart, and up; and less; and there it stands.
  now.tip = u < DONE.even ? 2.3 * Math.cos((u - 0.2) * 5.2) * (1 - ramp(0.6, DONE.even, u)) : 0;
  now.heavy = 3 + 6 * ramp(DONE.even - 0.7, DONE.even - 0.1, u);
  now.hook = 0;
  now.sh = 0;
  B.lets = u >= DONE.lets;
  const sat = u >= DONE.sets[0];
  // (His hand may go lower than it can, once it is standing on its pans.)
  arms(m, { ...now, hook: sat ? 1 : 0, two: 0 });
  if (u >= DONE.sets[1] && !B.set) B.set = B.at.clone();
  balances(m, dt, C, now);
  hangs(m, dt, C, { now, busy: false });
  hangCloth(m, dt);
  p.blind.position.y = (BLIND[1] + 3.1 * up) * U;
  p.blind.rotation.x = -0.12 * up;
  /* Lying, his knees are not under him any more. */
  if (over > 0) for (const L of W.legs) [[L.hip, -0.5], [L.knee, 1], [L.foot, 0.5]].forEach(([o, x]) => { _q.setFromAxisAngle(_v.set(1, 0, 0), x); o.quaternion.slerp(_q, clamp(over * 1.2, 0, 1)); });
  /* Over on to the shoulder with the weights on it, and that is what stops him. */
  root.rotation.z = OVER * over;
  if (u > DONE.kneels[1]) { const low = rests(m); root.position.y = -low; root.position.x = -over * 6 * U; }
  if (B.set) {
    // It stays where it was put.
    root.updateMatrix();
    _m.copy(root.matrix).invert();
    p.scales.position.copy(B.set).applyMatrix4(_m);
    p.scales.quaternion.premultiply(_q.copy(root.quaternion).invert());
  }
  if (u >= DONE.lets) {
    dropHeld(m, p.hand, dt, u, { from: DONE.lets, long: 0.4, to: [1.05, 0.5], turn: 0.5, over: PI / 2 });
    // The drum is a great deal thicker than the haft: that goes down to the floor behind it.
    p.hand.translateY(GAVEL.up * U).rotateZ(-LIES_AT * ramp(DONE.lets + 0.34, DONE.lets + 0.56, u)).translateY(-GAVEL.up * U);
  }
  /* His lights. */
  const { lit } = m.model;
  const left = 1 - ramp(...DONE.out, u);
  lamps(m, 1 + 1.2 * within(DONE.even - 0.1, DONE.even + 0.05, DONE.even + 0.2, DONE.even + 1)(u), { dt });
  bright(m.model.fire, max(0.12, 0.86 * left + 0.3 * within(DONE.even - 0.1, DONE.even + 0.05, DONE.even + 0.3, DONE.even + 0.9)(u)));
  bright(lit.gavel, max(0.12, 0.86 * (1 - ramp(0.6, 1.4, u))));
  bright(lit.blind, 0.3 * (1 - up));
  bright(lit.eyes, up * (0.95 + 0.2 * within(DONE.even, DONE.even + 0.1, DONE.even + 0.4, DONE.even + 0.8)(u)) * (1 - ramp(DONE.bows[0], DONE.bows[1], u)));
  bright(lit.heart, max(0.16, 0.8 * (1 - ramp(DONE.even, DONE.sets[1], u))));
  gleams(m, u);
}
/** As it comes level a light goes up from either pan. */
function gleams(m, u) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { parts: p } = m.model;
  for (const { R } of monsterEvents(m, 'even', 30, u > DONE.even - 0.1 && u < DONE.sets[1])) {
    const o = R() < 0.5 ? p.panH : p.panF;
    o.localToWorld(units(_v, (R() - 0.5) * 5, -SCALES.low + 1, (R() - 0.5) * 5));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.2, 0.5 + R() * 0.7, (R() - 0.5) * 0.2, o === p.panH ? 0xff8a5e : 0xfff0b4, 0.05 + 0.05 * R(), 0.9, -0.2);
  }
}

/* ------------------------------------------------------------ putting him together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: B0, burns: true, fists: true, kind: ORAMUND_KIND, held: 'gavel', jaw: JAW, skirts: 'skirt', skirtTop: -1.4,
  hem: { stiff: 60, damp: 6.5, long: {} },
  weapon: { grip: 0, slide: 0 }, gait: { stride: 0.66, lift: 0.07, swing: 0.6, wide: 0.05 },
  extra(p, hang) {
    p.scales = hang(p.hip.parent, [-12, 24, 12], 'hanger');
    p.beam = hang(p.scales, [0, SCALES.beam, 0], 'beam');
    p.panH = hang(p.scales, [SCALES.out, SCALES.beam, 0], 'pan');
    p.panF = hang(p.scales, [-SCALES.out, SCALES.beam, 0], 'pan');
    p.heart = hang(p.panH, HEART_AT, 'heart');
    p.quill = hang(p.panF, FEATHER_AT, 'quill');
    p.blind = hang(p.head, BLIND, 'blind');
    p.tails = hang(p.head, TAILS.at, 'tails');
    p.crownBeam = hang(p.head, CROWN.at, 'crownBeam');
    p.crownPanR = hang(p.head, [CROWN.out, CROWN.at[1], 0], 'crownPanR');
    p.crownPanL = hang(p.head, [-CROWN.out, CROWN.at[1], 0], 'crownPanL');
    p.needle = hang(p.hip, NEEDLE, 'needle');
    p.lockM = hang(p.jaw, LOCKS.M.at, 'lockM');
    for (const [k, q] of SIDES) {
      const { at } = LOCKS.S;
      p[`lock${k}`] = hang(p.jaw, [at[0] * q, at[1], at[2]], `lockS${k}`);
      p[`tasset${k}`] = hang(p.hip, [TASSET[0] * q, TASSET[1], TASSET[2]], `tasset${k}`);
      p[`pauldron${k}`] = hang(p.body, [q * B0.shoulder[0], B0.shoulder[1], B0.shoulder[2]], `pauldron${k}`);
    }
    p.tails.cloths = [];
    p.tails.traverse((o) => { if (o.isMesh) p.tails.cloths.push(bendy(o, U, BENDS)); });
  },
};
export function buildOramund() {
  const model = buildMan(oramundForm(), LOOK);
  const { root, fire, parts: p, walk } = model;
  fire.toneMapped = false;
  const own = (o) => { const mat = fire.clone(); o.traverse((n) => { if (n.isMesh && n.material === fire) n.material = mat; }); return mat; };
  model.lit = { blind: own(p.blind), heart: own(p.heart), gavel: own(p.hand), eyes: null };
  // (Of his head only his eyes are alight, and nobody sees them.)
  model.lit.eyes = own(p.head);
  model.lit.eyes.color.setScalar(0);
  walk.busy = /wind|verdict|scalestip|measure|balance|sentence|recover|stagger/;
  walk.air = { test: () => (model.up || 0) > 0 };
  const planted = model.settle;
  model.settle = (m, dt) => { flies(m); model.up = m.oramund?.air || 0; planted(m, dt); };
  p.strikers = [{ node: p.hand, kind: 'blunt' }];
  p.bust = p.head.children.find((o) => o.isMesh);
  p.bustRoom = 0.95;
  // A picture of him is taken as he is built.
  const him = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, y: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 60; i++) model.kind.each(him, 0.05, poseFighter(him, 0.05, CALM, { t: 0 }), null, 1, null);
  return model;
}
