import { Matrix4, Quaternion, Vector3 } from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../data/grandBosses.js';
import { clamp, lerp, ramp, smooth, soon, spring } from '../beastMoves.js';
import { lights } from '../bossFire.js';
import { clock } from '../elfRig.js';
import { cornersOf, hangCloth, placeOf, poseFighter } from '../fighterMoves.js';
import { handTo, layHand, placed } from '../handTo.js';
import { buildMan, poseMan, stance, swing } from '../man.js';
import { many } from '../manyLegs.js';
import { monsterDice, monsterEvents } from '../monsterDice.js';
import { plumb } from '../plumb.js';
import { mix } from '../tornBlock.js';
import { along } from './fighterBody.js';
import { APPLE, COOKS, EAR, GRISTLE_BONES, GRISTLE_U, HAT, HATCH, HOOK, HUNG, JARS, JAW, LINK, PAUNCH, gristleForm } from './gristleForm.js';
import { carriedOn, landsAt } from './leap.js';

/**
 * How Gristle, the Stitched Larder, goes about it (its body is src/entities/grand/gristleForm.js; what its attacks do to the hall is
 * src/entities/grand/bosses/larderthing.js).
 *
 * It does not so much walk as fall from one foot to the other, with the cleaver on its shoulder and an apple in its mouth, as it was served; and when somebody has come in the apple is
 * gone. All of it is heavy, and comes after the rest: its belly, its hat, what hangs on its yoke. The left hand is the cook's, and knows things that the rest of it does not: it eats the
 * apple, and finds another in its pocket; it opens the larder and counts what is on the shelf, and there are three; it puts the hat straight. Now and then all of it sits down on the floor
 * and is asleep, until it is not.
 *
 * Struck down it sits. The larder comes open. They go out, one, and two, and three. Then the twine draws, and there are some hams, and a goose, and two sacks of flour, and cheese; and the hat.
 */
const { abs, ceil, cos, exp, floor, hypot, max, min, PI, sin, sqrt } = Math;
const TAU = PI * 2;
const U = GRISTLE_U;
const H = GRISTLE_BONES.hip;
const BIG = GRAND_BOSSES.larderthing.scale;

/* ------------------------------------------------------------ how it stands ------------------------------------------------------------ */

const CALM = stance({ lean: 0.13, twist: 0.06, turn: 0.04, crouch: 0.05, rx: -0.3, ry: 0, rz: 0.34, re: -1.7, rb: -2.72, ra: 0.1, rr: 0, lx: -0.24, ly: 0.2, lz: 0.2, le: -1.36, hx: 0, x0: -0.05, z0: 0.05, x1: 0.05, z1: -0.04 });
const UP = stance({ lean: 0.2, twist: 0.16, turn: 0.08, crouch: 0.12, rx: -0.5, rz: 0.5, re: -1.5, rb: -1.24, ra: 0.2, lx: -0.7, ly: 0, lz: 0.5, le: -1.2, hx: -0.02, x0: -0.1, z0: 0.2, x1: 0.1, z1: -0.2, jaw: 0.1 }, CALM);
const STRUCK = stance({ lean: -0.16, twist: 0.36, turn: 0.12, roll: 0.08, crouch: 0.14, fwd: -0.08, rx: -0.2, rz: 0.9, re: -1, rb: -0.7, lx: -0.6, lz: 1.1, le: -0.8, hx: -0.24, hy: 0.3, hz: 0.22, z0: 0.14, z1: -0.34, jaw: 0.5 }, UP);

/* It chops: up and over, and there it hangs; and down, as it has ten thousand times; and has to be got out of the floor. */
const HEAVES = stance({ lean: -0.04, twist: 0.5, turn: 0.2, roll: 0.06, crouch: 0.16, fwd: -0.08, rx: -2.2, rz: 0.4, re: -1.1, rb: -2.1, ra: 0, lx: -1.3, lz: 0.3, le: -0.5, hx: 0.06, z0: 0.24, z1: -0.28, jaw: 0.24 }, UP);
const HANGS = stance({ lean: -0.16, twist: 0.6, turn: 0.26, roll: 0.1, crouch: 0.08, fwd: -0.12, rx: -2.7, rz: 0.3, re: -0.8, rb: -2.05, lx: -1.5, lz: 0.24, le: -0.3, hx: 0.14, z0: 0.3, z1: -0.26, jaw: 0.42 }, HEAVES);
const CHOPS = stance({ lean: 0.72, twist: -0.42, turn: -0.16, tip: 0.24, crouch: 0.32, fwd: 0.18, rx: -1.62, rz: 0.06, re: -0.12, rb: 0.36, ra: 0.1, lx: 0.5, lz: 0.6, le: -0.7, hx: -0.12, z0: 0.46, z1: -0.34, jaw: 0.5 }, UP);
const STUCK = stance({ ...CHOPS, lean: 0.78, crouch: 0.36, rx: -1.56, rb: 0.42, jaw: 0.3 }, UP);
const TUGS = stance({ ...CHOPS, lean: 0.52, crouch: 0.4, fwd: 0.04, rx: -1.5, re: -0.3, rb: 0.36, lx: -1.2, lz: 0.2, le: -0.5, hx: 0.12, jaw: 0.1 }, UP);
/* The hook: round, and round at its side; and away with it; and home, with everything it weighs. */
const WINDS = stance({ lean: 0.1, twist: -0.3, turn: -0.12, crouch: 0.16, rx: -0.3, rz: 0.7, re: -1.2, rb: -1.1, lx: -1.0, ly: 0, lz: 0.9, le: -0.5, hy: 0.24, hx: 0.02, z0: -0.24, z1: 0.24, jaw: 0.2 }, UP);
const WHIRLS = stance({ ...WINDS, lean: 0, twist: -0.46, crouch: 0.2, fwd: -0.06, lx: -1.2, lz: 1, jaw: 0.4 }, UP);
const THROWS = stance({ lean: 0.5, twist: 0.52, turn: 0.2, tip: 0.1, crouch: 0.26, fwd: 0.2, rx: 0.3, rz: 0.8, re: -1, rb: -0.6, lx: -1.7, lz: 0.06, le: -0.04, hy: -0.14, hx: -0.1, z0: 0.5, z1: -0.34, jaw: 0.5 }, UP);
const HAULS = stance({ lean: -0.34, twist: -0.36, turn: -0.2, crouch: 0.4, fwd: -0.24, rx: -1.1, rz: 0.5, re: -1.2, rb: -1.2, lx: -0.5, lz: 0.4, le: -1.9, hx: 0.24, hy: 0.2, z0: 0.44, z1: -0.24, jaw: 0.24 }, UP);
const REACHES = stance({ ...HAULS, lean: 0.14, twist: 0.2, crouch: 0.32, fwd: -0.06, lx: -1.5, lz: 0.1, le: -0.3, hx: 0 }, UP);
/* It is not well. */
const HOLDS = stance({ lean: 0.44, twist: 0.06, turn: 0, tip: 0.04, crouch: 0.2, rx: -0.5, rz: 0.36, re: -1.3, rb: -1.1, hx: 0.3, hz: 0.12, x0: -0.08, z0: 0.04, x1: 0.08, z1: 0, jaw: 0 }, UP);
const SWALLOWS = stance({ ...HOLDS, lean: 0.52, crouch: 0.26, hx: 0.42, hz: -0.14 }, UP);
const REARS = stance({ ...HOLDS, lean: -0.3, crouch: 0.1, fwd: -0.08, hx: -0.5, hz: 0, jaw: 0.1 }, UP);
const SPEWS = stance({ lean: 0.66, twist: 0, turn: 0, tip: 0.16, crouch: 0.3, fwd: 0.06, rx: 0.4, rz: 1.1, re: -0.8, rb: -0.7, hx: -0.2, x0: -0.14, z0: 0.12, x1: 0.14, z1: -0.08, jaw: 0.5 }, UP);
/* Down on its hams; and up; and it opens its arms to you. */
const SQUATS = stance({ lean: 0.58, twist: 0, turn: 0, tip: 0.3, crouch: 0.38, fwd: -0.08, rx: 0.8, rz: 0.6, re: -0.7, rb: -0.7, lx: 0.9, lz: 0.6, le: -0.6, hx: -0.24, x0: -0.1, z0: 0.06, x1: 0.1, z1: 0.02, jaw: 0.2 }, UP);
const FLIES = stance({ lean: 0.5, twist: 0, turn: 0, tip: 0.5, crouch: 0, rx: -2.3, rz: 0.9, re: -0.3, rb: -1.1, ra: 0.6, lx: -2.3, lz: 0.9, le: -0.3, hx: -0.3, x0: -0.06, z0: -0.4, u0: 0.24, x1: 0.06, z1: -0.56, u1: 0.3, jaw: 0.5 }, UP);
const SPREAD = stance({ lean: 1.02, twist: 0, turn: 0, tip: 1.1, crouch: 0, rx: -1.7, rz: 1.24, re: -0.24, rb: 0.4, ra: 1.1, lx: -1.7, lz: 1.24, le: -0.24, hx: -0.8, x0: -0.14, z0: -0.72, u0: 0.4, x1: 0.14, z1: -0.76, u1: 0.44, jaw: 0.5 }, UP);
const FLAT = stance({ ...SPREAD, lean: 1.4, tip: 1.42, crouch: 0.13, rx: -1.62, rz: 1.12, rb: 1.1, ra: 1.2, lx: -1.62, lz: 1.16, hx: -0.9, z0: -0.8, u0: 0.08, z1: -0.82, u1: 0.08 }, UP);
const SPLAT = stance({ ...FLAT, crouch: 0.19, hx: -0.6, jaw: 0.5 }, UP);
const SHOVES = stance({ lean: 0.96, twist: 0, turn: 0, tip: 0.7, crouch: 0.36, fwd: -0.3, rx: -1.2, rz: 0.5, re: -0.7, rb: 0.3, ra: 0.8, lx: -1.2, lz: 0.4, le: -0.7, hx: -0.4, x0: -0.12, z0: 0.02, x1: 0.12, z1: -0.24, jaw: 0.3 }, UP);
/* The rail: the hook goes up over it, and then all of it hangs on the chain. */
const LETS = stance({ lean: 0.06, twist: -0.2, turn: 0, crouch: 0.22, rx: -0.2, rz: 0.7, re: -1.3, rb: -1.2, lx: 0.5, lz: 0.5, le: -0.3, hx: -0.3, z0: 0.1, z1: -0.12, jaw: 0.2 }, UP);
const LOFTS = stance({ lean: -0.26, twist: 0.1, turn: 0, crouch: 0, rx: -0.3, rz: 0.9, re: -1, rb: -1.2, lx: -2.7, lz: 0.16, le: -0.1, hx: -0.6, z0: 0.12, z1: -0.1, jaw: 0.4 }, UP);
const DANGLES = stance({ ...LOFTS, lean: -0.2, twist: 0.16, rx: -1.7, rz: 0.5, re: -0.8, rb: -1.6, x0: -0.04, z0: 0.16, u0: 0.12, x1: 0.06, z1: -0.24, u1: 0.18, hx: -0.5 }, UP);
const PULLS = stance({ lean: 0.62, twist: 0.1, turn: 0, tip: 0.14, crouch: 0.4, fwd: -0.04, rx: -1.2, rz: 0.5, re: -1.3, rb: -1.3, lx: -0.8, lz: 0.2, le: -1.5, hx: 0.3, x0: -0.14, z0: 0.18, x1: 0.14, z1: 0.02, jaw: 0.5 }, UP);
const DUCKS = stance({ ...PULLS, lean: 0.74, rx: -2, re: -1.7, rb: -1.5, hx: 0.5, jaw: 0 }, UP);

/**
 * And what no man has: `w` how much its left hand is at gx, gy, gz (units); `pay` how many links it lets out; `wh` how hard it swings them, `wa` round to where (0 hangs, a quarter
 * ahead); `far` how many metres of the hall the hook is out, and `out` how much that holds; `up` how far the hook is over the rail; `sunk` how deep the cleaver is in; `lift` how far off
 * the floor it is, in units, `gone` how much of its leap; `door` how far that is open; `swell`, `squash`: its belly.
 */
const REST = { w: 0, gx: -8, gy: 25, gz: 17, pay: 1.5, wh: 0, wa: 0, far: 0, out: 0, up: 0, sunk: 0, lift: 0, gone: 0, door: 0, swell: 0, squash: 0 };
const TURNED = TAU * 2 + PI / 2;
const BELLY = { w: 1, gx: -7, gy: 23, gz: 18.4 };
/** When it lets go of the hook, and takes hold again. */
export const CAST = { out: 0.17, takes: 0.3, home: 0.74, far: 17.6 };
/** When the hook is over the rail. */
export const HAUL = { up: -0.6, hangs: -0.34 };
export const MOVES = {
  slabchop: {
    wind: 0.95,
    rows: [[-0.95, null], [-0.52, HEAVES, 'out'], [-0.12, HANGS], [0, CHOPS, 'in'], [0.1, STUCK, 'out'], [0.3, STUCK], [0.42, TUGS], [0.5, TUGS], [0.62, HOLDS, 'out'], [1.1, null]],
    more: [[-0.95, null], [-0.03, null], [0, { sunk: 7, door: 0.5 }], [0.12, { sunk: 8, squash: 0.4 }], [0.48, { sunk: 8 }], [0.56, null]],
  },
  meathook: {
    wind: 1.1,
    rows: [[-1.1, null], [-0.8, WINDS], [-0.12, WHIRLS], [0, THROWS, 'in'], [CAST.takes, THROWS], [0.46, HAULS, 'out'], [0.56, REACHES], [0.7, HAULS, 'out'], [0.84, HAULS], [1.3, null]],
    more: [
      [-1.1, null], [-0.86, { pay: 3, wh: 0.5, wa: -0.5 }], [-0.7, { pay: 4.6, wh: 1, wa: 1 }], [-0.02, { pay: 5, wh: 1, wa: TURNED - 0.5 }], [0, { pay: 5, wh: 1, wa: TURNED, far: 3.4, out: 1 }, 'lin'], [CAST.out, { wa: TURNED, far: CAST.far, out: 1 }, 'out'], [CAST.takes, { wa: TURNED, far: CAST.far, out: 1 }],
      [0.46, { wa: TURNED, far: 11, out: 1 }], [0.55, { wa: TURNED, far: 9.4, out: 1 }], [CAST.home, { wa: TAU * 2, far: 2.6, out: 1 }, 'io'], [0.94, { wa: TAU * 2 }], [1.3, { wa: TAU * 2 }],
    ],
  },
  retch: {
    wind: 1.1,
    rows: [[-1.1, null], [-0.74, HOLDS, 'out'], [-0.42, SWALLOWS], [-0.1, REARS], [0, SPEWS, 'in'], [0.2, stance({ ...SPEWS, twist: 0.36, hy: 0.3 }, UP)], [0.5, stance({ ...SPEWS, twist: -0.36, hy: -0.3 }, UP)], [0.8, SWALLOWS], [1.35, null]],
    more: [[-1.1, null], [-0.74, BELLY], [-0.42, { ...BELLY, gy: 22, swell: 0.4 }], [-0.1, { ...BELLY, gy: 27, gz: 17, swell: 1 }], [0, { w: 0.6, gx: -14, gy: 24, gz: 12, swell: 0, squash: 0.5, door: 1.9 }, 'in'], [0.5, { door: 1.7, squash: 0.4 }], [0.8, { ...BELLY, door: 0.6 }], [1.35, null]],
  },
  bellyflop: {
    wind: 1.15,
    rows: [[-1.15, null], [-0.72, SQUATS, 'out'], [-0.46, stance({ ...SQUATS, crouch: 0.45, lean: 0.66 }, UP)], [-0.32, FLIES, 'in'], [-0.13, SPREAD], [0, FLAT, 'in'], [0.07, SPLAT, 'out'], [0.2, FLAT], [0.34, SPLAT], [0.6, FLAT], [0.98, SHOVES], [1.55, null]],
    more: [[-1.15, null], [-0.46, { squash: 0.5 }], [-0.38, { lift: 4, gone: 0.1 }], [-0.2, { lift: 21, gone: 0.62 }, 'out'], [-0.14, { lift: 21, gone: 0.74 }], [0, { gone: 1 }, 'in'], [0.07, { gone: 1, squash: 1.6 }, 'out'], [0.2, { gone: 1, squash: -0.3, lift: 1.6 }], [0.34, { gone: 1, squash: 0.8 }], [0.6, { gone: 1, squash: 0.3 }], [1.55, { gone: 1 }]],
  },
  pantry: {
    wind: 1.15,
    rows: [[-1.15, null], [-0.86, LETS, 'out'], [HAUL.up, LOFTS, 'io'], [-0.44, LOFTS], [HAUL.hangs + 0.04, DANGLES], [-0.1, DANGLES], [0, PULLS, 'in'], [0.16, DUCKS, 'out'], [0.62, DUCKS], [1.25, null]],
    more: [
      [-1.15, null], [-0.86, { pay: 4, wh: 1, wa: -0.9 }], [-0.7, { pay: 6, wh: 1, wa: 1.4, up: 0.12 }], [HAUL.up, { wa: 1.4, up: 1 }], [HAUL.hangs - 0.06, { up: 1, w: 1, gx: -5, gy: 51, gz: 11 }], [HAUL.hangs + 0.04, { up: 1, w: 1, gx: -5, gy: 53, gz: 10, lift: 5 }],
      [-0.1, { up: 1, w: 1, gx: -5, gy: 53, gz: 10, lift: 6 }], [-0.05, { up: 1, w: 1, gx: -15, gy: 41, gz: 22, lift: 3 }, 'lin'], [0, { up: 1, w: 1, gx: -7, gy: 25, gz: 20, squash: 1.2 }, 'lin'], [0.14, { up: 0.5, w: 0.5, gx: -6, gy: 26, gz: 16, squash: 0.4 }], [0.34, null], [1.25, null],
    ],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];
const LEAP = { boss: GRAND_BOSSES.larderthing, kit: GRAND_KITS.larderthing, skill: GRAND_BOSSES.larderthing.skills.bellyflop };
/** How far its leap takes it, in metres of the hall. */
export const reaches = (m) => landsAt(m, LEAP);
/** Where the rail is, `s` seconds from its coming down: [how far before it, how high], in metres of the hall. */
export function railAt(s) {
  const comes = ramp(-0.8, HAUL.up, s);
  const shakes = s > HAUL.hangs - 0.05 && s < -0.02 ? 0.09 * sin(s * 52) - 0.25 * ramp(HAUL.hangs - 0.05, HAUL.hangs + 0.05, s) : 0;
  const down = clamp((s + 0.07) / 0.13, 0, 1) ** 1.7;
  const hop = s > 0.06 ? 0.42 * max(0, sin(min(1, (s - 0.06) / 0.22) * PI)) : 0;
  return [lerp(1.1, 3.1, smooth(clamp((s + 0.05) / 0.16, 0, 1))), lerp(6.9 + 5 * (1 - comes) + shakes, 0.24, down) + hop];
}

/* ------------------------------------------------------------ left to itself, by how far into it it is, 0 to 1 ------------------------------------------------------------ */

const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** The apple: he has hold of it; it is out; bites; and there is another in his pocket, and that goes where the first was. */
export const EATS = { takes: [0.08, 0.2], out: [0.22, 0.3], bites: [0.38, 0.46, 0.54], pocket: [0.58, 0.68], back: [0.7, 0.82], lets: [0.86, 0.95] };
/** The larder: he has the ring of the door; it is open; one, and two, and three; and shut. */
export const COUNTS = { takes: [0.08, 0.18], opens: [0.2, 0.32], one: 0.38, each: 0.09, shuts: [0.68, 0.8], lets: [0.82, 0.93] };
/** The hat. */
export const TIDIES = { up: [0.08, 0.26], sets: [0.32, 0.56], pats: [0.58, 0.72], down: [0.76, 0.92] };
/** Down it goes; it is asleep; it is not. */
export const SITS = { down: [0.06, 0.2], nods: [0.3, 0.48], wakes: [0.68, 0.72], up: [0.76, 0.94] };
const eats = within(...EATS.takes, ...EATS.lets);
const chews = (u) => EATS.bites.reduce((k, b) => max(k, within(b - 0.03, b, b + 0.02, b + 0.07)(u)), 0);
const counts = within(...COUNTS.takes, ...COUNTS.lets);
const opens = within(...COUNTS.opens, ...COUNTS.shuts);
const tidies = within(...TIDIES.up, ...TIDIES.down);
const pats = (u) => max(0, sin((u - TIDIES.pats[0]) / (TIDIES.pats[1] - TIDIES.pats[0]) * TAU * 1.5)) * within(TIDIES.pats[0], TIDIES.pats[0] + 0.02, TIDIES.pats[1] - 0.02, TIDIES.pats[1])(u);
const sits = within(...SITS.down, ...SITS.up);
const nods = within(...SITS.nods, ...SITS.wakes);
const SAT = stance({ lean: 0.2, twist: 0, turn: 0, tip: -0.06, crouch: 0.6, fwd: -0.24, x0: -0.14, z0: 0.42, x1: 0.16, z1: 0.36, rx: -0.5, rz: 0.36, re: -1.6, rb: -2.6, lx: -0.5, lz: 0.24, le: -1.5, hx: 0.06 }, CALM);
const mixed = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));

export const GRISTLE_KIND = {
  calm: CALM, up: UP,
  poses: { STRUCK, HEAVES, HANGS, CHOPS, STUCK, TUGS, WINDS, WHIRLS, THROWS, HAULS, REACHES, HOLDS, SWALLOWS, REARS, SPEWS, SQUATS, FLIES, SPREAD, FLAT, SPLAT, SHOVES, LETS, LOFTS, DANGLES, PULLS, DUCKS, SAT },
  run: { lean: 0.34, crouch: 0.1, rb: -1.5, lz: 0.7 },
  habits: [
    ({ into: u }) => { const [k, b] = [eats(u), chews(u)]; return { hx: CALM.hx + 0.14 * k * (1 - b) - 0.06 * b, hy: -0.16 * within(...EATS.out, ...EATS.back)(u) + 0.2 * within(...EATS.pocket, ...EATS.back)(u), hz: -0.1 * k + 0.12 * b, lean: CALM.lean + 0.04 * k, jaw: b * 0.5 }; },
    ({ into: u }) => { const [k, o] = [counts(u), opens(u)]; return { hx: CALM.hx + 0.34 * k + 0.2 * o, hy: -0.1 * k, lean: CALM.lean + 0.1 * o, twist: CALM.twist - 0.12 * k, crouch: CALM.crouch + 0.03 * o }; },
    ({ into: u }) => { const [k, p] = [tidies(u), pats(u)]; return { hx: CALM.hx - 0.12 * k + 0.1 * p, hy: -0.3 * k, hz: 0.16 * k * within(...TIDIES.sets, 0.9, 1)(u), lean: CALM.lean - 0.06 * k - 0.0 * p, crouch: CALM.crouch + 0.03 * p }; },
    ({ into: u }) => { const [k, n] = [sits(u), nods(u)]; const start = within(SITS.wakes[0], SITS.wakes[1], 0.74, 0.8)(u); return { ...mixed(SAT, k), hx: lerp(CALM.hx, 0.06 + 0.54 * n - 0.4 * start, k), hz: 0.24 * n, lean: lerp(CALM.lean, 0.2 + 0.18 * n - 0.16 * start, k), lx: lerp(CALM.lx, -0.5 + 0.4 * n, k), le: lerp(CALM.le, -1.5 + 0.5 * n, k) }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 2.3, every: 7.6, slouch: 0.05 },
  each: (m, dt, C, s, wind, blow) => its(m, dt, C, now(m, C, s, wind, blow)),
  fall: { gone: 0 },
};
const habitsOf = (m) => GRISTLE_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
const NONE = [0, 0, 0, 0];
const raging = (m) => !!(m.enraged || m.raging);
const bodyOf = (m) => (m.larder ||= { door: { x: 0, v: 0 }, sway: { x: { x: 0, v: 0 }, z: { x: 0, v: 0 } }, belly: { x: 0, v: 0 }, off: new Vector3(), apple: 1, beat: [0, 0, 0], shook: 0, lit: 0.8 });
/** What it is at. */
function now(m, C, s, wind, blow) {
  const O = MOVES[blow];
  const N = O && s != null ? along(O.more, REST, s, wind, O.wind) : { ...REST };
  return Object.assign(N, { s: O ? s : null, wind, blow: O && s != null ? blow : null, own: O && s != null ? NONE : habitsOf(m), u: C.into ?? 0, left: 0 });
}

const [_m, _n, _o] = [new Matrix4(), new Matrix4(), new Matrix4()];
const [_q, _r, _k] = [new Quaternion(), new Quaternion(), new Quaternion()];
const [_v, _w, _t, _d, _s, _a, _b, _c, _x, _y, _z] = Array.from({ length: 11 }, () => new Vector3());
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const units = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => placed(m, o, v, x * U, y * U, z * U);
/** Puts a part of it, whatever that hangs on, at `at` in the model, turned `q`, `k` of the way. */
function putIn(m, o, at, q, k = 1) {
  placeOf(o.parent, m.model.root, _o).invert();
  o.position.lerp(_c.copy(at).applyMatrix4(_o), k);
  o.quaternion.slerp(_k.setFromRotationMatrix(_o).multiply(q), k);
}

function its(m, dt, C, N) {
  lands(m, dt, C, N);
  faces(m, dt, C, N);
  opensUp(m, dt, C, N);
  cooks(m, dt, C, N);
  sways(m, dt, C, N);
  lays(m, dt, C, N);
  beats(m, dt, N);
  sheds(m, C, N);
}

/* ------------------------------------------------------------ where all of it is ------------------------------------------------------------ */

const floorOf = (m) => max(0, -m.model.root.position.y) + (m.model.walk?.drop || 0) / (m.baseScale || 1);
/** From one foot to the other; and off the ground, which nobody expects. */
function lands(m, dt, C, N) {
  const { fighter: F, walk: W, parts: p } = m.model;
  const B = bodyOf(m);
  const over = sin(C.a + lerp(0.44, -0.44, C.run)) * C.pace * F.side0;
  F.base.rotation.z -= 0.06 * over;
  p.body.rotation.z -= 0.05 * over;
  F.base.position.x -= 0.9 * U * over;
  const far = N.gone > 0 && N.blow === 'bellyflop' ? carriedOn(m, LEAP, N.gone, N.s) / (m.baseScale || BIG) : 0;
  B.off.set(0, N.lift * U, far);
  F.base.position.add(B.off);
  const flown = N.lift > 0.5 ? 1 : 0;
  // On its belly its legs are out behind it, and stay as they fell.
  const flat = N.blow === 'bellyflop' && N.s != null && N.s > -0.4 ? 1 - ramp(0.62, 0.9, N.s) : 0;
  W.soft = flown || flat ? 0 : 0.02;
  W.lies = !!flown || flat > 0;
  for (const L of W.legs) { L.held = max(flown, flat > 0.02 ? 1 : 0, far > 0.05 && N.s < 0.02 ? 1 : 0); L.tilt = p.hip.rotation.x; }
  F.weapon.sunk = N.sunk * U;
  /* What it weighs goes on after it has stopped. */
  const step = 0.5 * C.pace * sin(C.a * 2) * (1 + C.run);
  B.wob = spring(B.belly, N.squash + 0.5 * clamp(C.hk || 0, 0, 1) + step * 0.5, 130, 7, dt);
  const [k, s] = [clamp(B.wob, -0.6, 1.8), N.swell];
  p.body.scale.set(1 + 0.05 * k + 0.07 * s, 1 - 0.045 * k + 0.03 * s, 1 + 0.06 * k + 0.1 * s);
}

/* ------------------------------------------------------------ its head, and the hat ------------------------------------------------------------ */

function faces(m, dt, C, N) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const { s, blow, own, u } = N;
  const low = p.body.rotation.x + p.hip.rotation.x;
  p.head.rotation.x -= 0.5 * ramp(0.9, 1.4, low);
  // It is coming up.
  if (blow === 'retch' && s != null) {
    const gulp = ramp(-0.8, -0.5, s) * (1 - ramp(-0.12, -0.04, s));
    p.head.rotation.z += 0.05 * sin(s * 44) * gulp;
    p.body.rotation.x += 0.025 * sin(s * 44) * gulp;
    if (s > 0 && s < 0.6) p.jaw.rotation.x += 0.06 * sin(s * 70);
  }
  // It chews on nothing.
  const cud = own[0] + own[3] > 0.1 || (m.man?.up || 0) < 0.4 ? 0 : max(0, sin(t * 5)) * 0.08;
  p.jaw.rotation.x += cud;
  // What is in its mouth holds that open.
  const held = B.apple * (1 - ramp(EATS.takes[1], EATS.out[1], u) * own[0]) + own[0] * ramp(EATS.back[1] - 0.04, EATS.back[1], u);
  p.jaw.rotation.x = max(p.jaw.rotation.x, 0.36 * clamp(held, 0, 1));
  const blink = (t * 0.17 + (B.wink ??= monsterDice(m, 'blink', 0)())) % 1;
  const shut = blink < 0.03 || nods(u) * own[3] > 0.4 || (C.hk || 0) > 0.4 || (blow === 'retch' && s > -0.5 && s < -0.06) || (blow === 'bellyflop' && s > 0 && s < 0.4) || N.shut;
  p.lids.visible = !!shut;
  [p.earL, p.earR].forEach((o, i) => { o.rotation.z += (i ? 1 : -1) * 0.12 * nods(u) * own[3]; });
  /* The hat is always a little behind the rest of it. */
  const [tidy, pat] = [own[2] * tidies(u), own[2] * pats(u)];
  const set = own[2] * ramp(...TIDIES.sets, u) * (1 - ramp(0.94, 1, u));
  const v = min(4, hypot(m.avx || 0, m.avz || 0));
  swing(m, 'hat', p.hat, dt, { x: -0.1 * v * 0.5 - p.head.rotation.x * 0.3 + 0.3 * nods(u) * own[3] + 0.14 * C.pace * sin(C.a * 2) - 0.2 * clamp(N.lift / 20, 0, 1), z: 0.16 - 0.26 * set + 0.05 * sin(t * 1.3) - p.head.rotation.z * 0.6 + 0.12 * C.pace * sin(C.a) + 0.08 * tidy * sin(u * 90) * within(...TIDIES.sets, 0.56, 0.6)(u), stiff: 60, damp: 5 });
  p.hat.scale.set(1 + 0.05 * pat, 1 - 0.16 * pat - 0.1 * clamp(B.wob * 0.5, 0, 1), 1 + 0.05 * pat);
}

/* ------------------------------------------------------------ the larder door ------------------------------------------------------------ */

const WIDE = 2.1;
function opensUp(m, dt, C, N) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  // When it is past itself it does not shut.
  const rage = raging(m) ? 0.72 + 0.12 * sin(t * 2.3) + 0.3 * C.pace * sin(C.a) : 0;
  const to = max(N.door, rage, 1.75 * N.own[1] * opens(N.u), N.open || 0);
  const bump = 0.5 * clamp(C.hk || 0, 0, 1) + 0.1 * C.pace * max(0, sin(C.a * 2));
  spring(B.door, to + bump, 90, to > 0.05 ? 7 : 12, dt);
  // It comes up against the frame, and against as far as it goes.
  if (B.door.x < 0) { B.door.x = 0; B.door.v = abs(B.door.v) * 0.3; }
  if (B.door.x > WIDE) { B.door.x = WIDE; B.door.v = -abs(B.door.v) * 0.3; }
  p.hatch.rotation.set(-HATCH.tilt, B.door.x, 0);
}

/* ------------------------------------------------------------ the cook's hand ------------------------------------------------------------ */

/** To the front of his wrist from the middle of his fist. */
const FIST = 1.6 * U;
/** Which way his elbow goes: it is a great deal of body to have on a small arm. */
const OUTWARD = -1.5;
function cooks(m, dt, C, N) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const { own, u } = N;
  if (N.w > 0.002) handTo(m, 'L', units(_a, N.gx, N.gy + N.lift, N.gz).add(_b.set(0, 0, B.off.z)), smooth(clamp(N.w, 0, 1)), OUTWARD);
  /* The apple. */
  const bitten = (m.man?.up || 0) > 0.35 || m.dead ? 0 : 1;
  if (bitten < B.apple && B.apple > 0.9) B.crunch = (B.crunch || 0) + 1;
  B.apple += (bitten - B.apple) * soon(dt, bitten ? 3 : 26);
  let size = B.apple;
  p.apple.position.copy(units(_t, ...APPLE));
  p.apple.quaternion.set(0.2, 0, 0.1, 0.97).normalize();
  const eat = own[0] * eats(u);
  if (eat > 0.002) {
    const mouth = on(m, p.jaw, _a, APPLE[0] - 1.4, APPLE[1] - 0.6, APPLE[2] + 1.2);
    const pocket = on(m, p.hip, _v, -3.5, -7, 15);
    const before = units(_w, -9, 31, 24);
    const [out, bite, dips, back] = [ramp(...EATS.out, u), chews(u), ramp(...EATS.pocket, u), ramp(...EATS.back, u)];
    const at = _s.copy(mouth).lerp(before, out * (1 - bite * 0.86));
    at.lerp(pocket, dips).lerp(on(m, p.jaw, _a, APPLE[0] - 1.4, APPLE[1] - 0.6, APPLE[2] + 1.2), back);
    layHand(m, 'L', _b.copy(at), _d.set(0.5, 0.3 - 0.9 * dips * (1 - back), 0.2), _x.set(0.3, 0.2, -1), smooth(clamp(eat, 0, 1)), FIST, OUTWARD);
    // It is in his hand from his mouth till it is eaten, and then so is the next.
    const taken = ramp(EATS.takes[1] - 0.01, EATS.takes[1] + 0.01, u) * (1 - ramp(EATS.back[1] - 0.01, EATS.back[1] + 0.01, u)) * own[0];
    if (taken > 0.01) { on(m, p.handL, _t, 1.8, -0.6, 1.4); putIn(m, p.apple, _t, _q.identity(), taken); }
    const left = 1 - EATS.bites.reduce((k, b) => k + ramp(b, b + 0.02, u) / EATS.bites.length, 0);
    size = lerp(size, u < EATS.pocket[1] ? left : 1, own[0]);
  }
  p.apple.scale.setScalar(max(1e-3, size));
  p.apple.visible = size > 0.02;
  /* The door, and what is on the shelf. */
  const count = own[1] * counts(u);
  if (count > 0.002) {
    const k = ramp(COUNTS.one - 0.05, COUNTS.one, u) * (1 - ramp(COUNTS.one + 3 * COUNTS.each, COUNTS.one + 3 * COUNTS.each + 0.05, u));
    const n = clamp((u - COUNTS.one) / COUNTS.each, 0, 2.999);
    const i = floor(n);
    // From the cook's side: that is where he begins.
    const x = lerp(JARS[i][0], JARS[min(2, i + 1)][0], ramp(0.7, 1, n - i));
    const tap = max(0, sin((n - i) * PI * 1.4)) * 2.4;
    // He goes with it as far as his arm does, and gives it a push.
    const wide = min(B.door.x, 0.7);
    _s.set(-10.6 * cos(wide) + 3.4 * sin(wide), 6.6, 10.6 * sin(wide) + 3.4 * cos(wide)).multiplyScalar(U).applyAxisAngle(X, -HATCH.tilt);
    on(m, p.body, _a, _s.x / U + HATCH.at[0], _s.y / U + HATCH.at[1], _s.z / U + HATCH.at[2]).lerp(on(m, p.body, _b, x - 1.5, 6.4, 17.6 - tap), k);
    layHand(m, 'L', _a, _d.set(lerp(0.5, 0.2, k), 0, -1), _x.set(0.6, -0.6, 0), smooth(count), 2.6 * U, OUTWARD);
    B.sees = k > 0.5 ? i : -1;
  } else B.sees = -1;
  /* The hat. */
  const tidy = own[2] * tidies(u);
  if (tidy > 0.002) {
    const [k, pat] = [ramp(TIDIES.sets[1], TIDIES.pats[0] + 0.02, u), pats(u)];
    // By the band of it first; and then the flat of his hand on the top.
    on(m, p.hat, _a, lerp(-6.2, -5, k) + 0.9 * sin(ramp(...TIDIES.sets, u) * PI), lerp(2.6, 9.6, k) - 1.7 * pat, lerp(4.4, 2.4, k));
    layHand(m, 'L', _a, _d.set(lerp(0.5, 1, k), lerp(0.8, -0.3, k), 0.1), _x.set(lerp(1, 0.2, k), lerp(-0.3, -1, k), 0), smooth(tidy), 2 * U, -1.8);
  }
}

/* ------------------------------------------------------------ what hangs on it ------------------------------------------------------------ */

function sways(m, dt, C, N) {
  const { parts: p, fighter: F } = m.model;
  const t = clock(m);
  const v = min(4, hypot(m.avx || 0, m.avz || 0));
  const jolt = clamp(C.hk || 0, 0, 1);
  p.goods.forEach((o, i) => plumb(m, `goods${i}`, o, dt, { x: 0.05 * v + 0.22 * C.pace * sin(C.a * 2 + i) * 0.5 + 0.02 * sin(t * 1.1 + i * 2) + 0.5 * jolt + 0.03 * N.lift, z: 0.2 * C.pace * sin(C.a + i * 0.5) - 0.1 * (m.yawRate || 0), low: -0.05, high: 1.5, stiff: 46 - i * 3, damp: 3.6 }));
  const wob = bodyOf(m).wob || 0;
  swing(m, 'paunch', p.paunch, dt, { x: -0.05 * wob - 0.05 * C.pace * sin(C.a * 2 - 0.8), z: 0.06 * C.pace * sin(C.a - 0.7) - 0.02 * (m.yawRate || 0), stiff: 110, damp: 6 });
  // Sat on the floor it spreads.
  const sat = 1 - ramp(6, 11, F.base.position.y / U - floorOf(m) / U);
  p.paunch.scale.set(1 + 0.04 * wob + 0.1 * sat, 1 - 0.05 * wob - 0.26 * sat, 1 + 0.03 * wob + 0.06 * N.swell);
  // The apron is as long as there is room for over the floor, however far forward it leans; and it lies on that when it lies on its front.
  const tilt = max(0, F.base.rotation.x);
  const flat = lerp(1, 0.55, ramp(0.15, 0.8, tilt));
  p.skirts.scale.z = flat;
  p.skirts.scale.y = clamp((F.base.position.y / U - floorOf(m) / U - 1.4 - 17 * flat * sin(tilt)) / (12 * max(0.3, cos(tilt))), 0.2, 1);
}

/* ------------------------------------------------------------ the hook, and the chain ------------------------------------------------------------ */

const LINKS = 60;
const BELT = [-14, -0.4, 6.4];
const NOWHERE = new Matrix4().makeScale(1e-4, 1e-4, 1e-4).setPosition(0, H * U, 0);
const TURNS = [0, 1].map((i) => new Quaternion().setFromAxisAngle(Y, i * PI / 2));
const DOWN = new Vector3(0, -1, 0);
const OUT = new Vector3(-0.8, -0.5, 0.35).normalize();
/** From the cook's fist: down, with the hook on the end of it; or round; or out along the floor of the hall; or up over the rail. */
function lays(m, dt, C, N) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  on(m, p.handL, _a, 0, -0.6, 1.2);
  const under = floorOf(m);
  if (N.left > 0) _a.lerp(units(_t, -19, 1.2, 9), N.left);
  const jolt = clamp(C.hk || 0, 0, 1);
  if (jolt > B.shook + 0.2) { B.sway.x.v += 2.4; B.sway.z.v -= 2; }
  B.shook = jolt;
  const t = clock(m);
  const back = clamp(spring(B.sway.x, 0.1 * hypot(m.avx || 0, m.avz || 0) + 0.2 * C.pace * sin(C.a) + 0.03 * sin(t * 1.2), 30, 2.6, dt), -0.9, 0.9);
  const side = clamp(spring(B.sway.z, 0.1 * C.pace * sin(C.a * 2) - 0.12 * (m.yawRate || 0), 30, 2.6, dt), -0.7, 0.7);
  /* The way it goes from his hand. */
  _d.set(sin(side), -1, -sin(back)).normalize();
  if (N.wh > 0) _d.lerp(_w.set(-0.16, -cos(N.wa), sin(N.wa)), clamp(N.wh, 0, 1)).normalize();
  _b.copy(_a).addScaledVector(_d, N.pay * LINK * U);
  let [slack, lie, sag] = [0, 0, 0];
  // When he wants the hand for something else the hook goes on his belt.
  const belt = smooth(ramp(0.25, 0.8, N.own[0] + N.own[1] + N.own[2]));
  if (belt > 0) { _b.lerp(on(m, p.hip, _t, ...BELT), belt); sag = 4.6 * belt; }
  const k = m.baseScale || BIG;
  if (N.out > 0) {
    // Where it was thrown, whichever way he has turned since.
    const w = m.windAt || m;
    const yaw = w.yaw - (m.vyaw ?? m.yaw ?? 0);
    const flies = N.s < CAST.out ? clamp(N.s / CAST.out, 0, 1) : 1;
    const high = lerp(1.9, 0.1, flies ** 1.6) + 0.5 * sin(flies * PI);
    _t.set(sin(yaw) * N.far, high, cos(yaw) * N.far).divideScalar(k);
    _t.y = max(_t.y, 1.2 * U) + under;
    _t.z -= root.position.z;
    _b.lerp(_t, clamp(N.out * 1.6, 0, 1));
    slack = N.s < CAST.takes ? 1 - ramp(CAST.out, CAST.takes, N.s) : 0;
    lie = N.out;
  }
  if (N.up > 0) {
    const [x, h] = railAt(N.s ?? 0);
    _t.set(-3 * U, (h - 0.1) / k + under + 3.4 * U, x / k + 2.2 * U - root.position.z);
    _b.lerp(_t, smooth(clamp(N.up, 0, 1)));
    slack = max(slack, 0.8 * (1 - ramp(HAUL.up, HAUL.hangs, N.s ?? 0)));
  }
  _d.subVectors(_b, _a);
  let l = max(1e-6, _d.length());
  _d.divideScalar(l);
  /* The hook hangs from the end of it, and does not go into the floor. */
  _y.copy(_d);
  const down = max(belt, clamp(N.up * 1.4 - 0.4, 0, 1));
  if (down > 0) _y.lerp(DOWN, down).normalize();
  const room = (_b.y - under) / U - 2.2;
  if (_y.y < 0 && -_y.y * HOOK > room) {
    const c = clamp(room / HOOK, -0.02, 1);
    _w.set(_y.x, 0, _y.z);
    if (_w.lengthSq() < 0.02) _w.set(0.2, 0, -1);
    _y.copy(_w.normalize()).multiplyScalar(sqrt(max(0, 1 - c * c)));
    _y.y = -c;
  }
  // Its point is ahead of it as it hangs; upward as it lies.
  _z.set(0, 0, 1).applyAxisAngle(Y, 0.5);
  if (abs(_y.y) < 0.75) _z.set(0, 1, 0);
  _z.addScaledVector(_y, -_z.dot(_y)).normalize();
  _y.negate();
  _x.crossVectors(_y, _z);
  _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  p.hook.quaternion.slerp(_q, lie || N.wh > 0.5 || B.hung !== true ? 1 : soon(dt, 16));
  // Whichever way up it is.
  let least = 0;
  for (const c of p.hookPoints) least = min(least, _w.copy(c).applyQuaternion(p.hook.quaternion).y);
  _b.y = max(_b.y, under + 0.3 * U - least);
  p.hook.position.copy(_b);
  _d.subVectors(_b, _a);
  l = max(1e-6, _d.length());
  _d.divideScalar(l);
  B.hung = true;
  /* Whole links of it back from the hook; what is left over is in his fist. */
  const n = min(LINKS, ceil(l / (LINK * U)));
  _z.set(0, 1, 0).addScaledVector(_d, -_d.y);
  if (_z.lengthSq() < 0.02) _z.set(0, 0, 1);
  _z.normalize();
  // A short length of it does not shake as a long one does.
  const wave = min(slack * 3.2 * U, l * 0.05);
  const at = (f, v) => { const g = max(0, f); v.copy(_a).addScaledVector(_d, g * l).addScaledVector(_z, wave * sin(g * PI * 5 - t * 26) * sin(g * PI)).addScaledVector(OUT, sag * U * sin(g * PI)); v.y = max(v.y, under + 0.9 * U); return v; };
  for (let i = 0; i < LINKS; i++) {
    const [f1, f0] = [1 - (i * LINK * U) / l, 1 - ((i + 1) * LINK * U) / l];
    if (i >= n || f0 * l < -0.6 * LINK * U) _m.copy(NOWHERE);
    else {
      at(f0, _s);
      at(f1, _t).sub(_s).normalize();
      _m.compose(f0 < 0 ? _s.copy(at(f1, _w)).addScaledVector(_t, -LINK * U) : _s, _q.setFromUnitVectors(DOWN, _t).multiply(TURNS[i & 1]), _w.set(1, 1, 1));
    }
    for (const o of p.links) o.setMatrixAt(i, _m);
  }
  for (const o of p.links) o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ the three of them ------------------------------------------------------------ */

function beats(m, dt, N, out = NONE) {
  const { parts: p, fire } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const rage = raging(m) ? 1 : 0;
  const does = N.s == null ? 0 : N.s < 0 ? clamp(1 + N.s / (N.wind || 1), 0, 1) : 1 - ramp(0.2, 1, N.s);
  let all = 0;
  p.jars.forEach((o, i) => {
    // They do not agree.
    const f = ((1.15 + i * 0.17) * (1 + rage * 0.8) * t + i * 0.31) % 1;
    const beat = exp(-(((f - 0.08) / 0.05) ** 2)) + 0.6 * exp(-(((f - 0.26) / 0.05) ** 2));
    B.beat[i] += (beat - B.beat[i]) * soon(dt, 30);
    const gone = out[i] || 0;
    const k = (0.72 + 0.26 * B.beat[i] + 0.2 * rage + 0.3 * does + (B.sees === i ? 0.4 : 0)) * (1 - gone) + 0.06 * gone;
    lights(p.glows[i], k);
    all += k / 3;
    o.scale.setScalar(1 + 0.035 * B.beat[i] * (1 - gone));
    o.rotation.y = 0.05 * sin(t * 9 + i) * (rage + does) * (1 - gone);
  });
  B.lit = all;
  lights(fire, lerp(0.5, 1, clamp(all, 0, 1.4)));
}

/* ------------------------------------------------------------ what comes off it ------------------------------------------------------------ */

const FLOUR = [0xe8dcc4, 0xd2c4a8, 0xf4ecd8];
const EMBERS = [0xffb45a, 0xff7a2c, 0xffd890];
const CRUMBS = [0xc43324, 0xf2e6c0, 0xec7a50];
function sheds(m, C, N) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const big = m.baseScale || 1;
  // It is warm in there; with the door open it comes out.
  const open = clamp(B.door.x, 0, 2);
  for (const { R } of monsterEvents(m, 'warm', 3 + 9 * open + (raging(m) ? 8 : 0))) {
    p.body.localToWorld(units(_v, (R() - 0.5) * 9, 5 + R() * 7, 15.4));
    _w.set((R() - 0.5) * 0.5, 0.5, 1).transformDirection(p.body.matrixWorld);
    g.fx.emit(_v.x, _v.y, _v.z, _w.x * 0.6, 0.7 + R() * 0.7, _w.z * 0.6, EMBERS[(R() * 3) | 0], (0.02 + 0.016 * R()) * big, 0.8, -0.7);
  }
  if (B.crunch && B.crunch !== B.crunched) {
    B.crunched = B.crunch;
    p.jaw.getWorldPosition(_v);
    const R = monsterDice(m, 'crunch');
    for (let i = 0; i < 12; i++) g.fx.emit(_v.x + sin(m.yaw) * 0.7, _v.y - 0.1, _v.z + cos(m.yaw) * 0.7, (R() - 0.5) * 3 + sin(m.yaw) * 2, 1 + R() * 2, (R() - 0.5) * 3 + cos(m.yaw) * 2, CRUMBS[(R() * 3) | 0], 0.03 * big, 0.7, 9);
  }
  for (const { R } of monsterEvents(m, 'crumbs', 26, N.own[0] * chews(N.u) > 0.5)) { on(m, p.jaw, _v, 0, -1, 7); m.model.root.localToWorld(_v); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.4, 0.2, (R() - 0.5) * 1.4, CRUMBS[(R() * 3) | 0], 0.022 * big, 0.6, 8); }
}
/** Each foot, as it is set down: it is not light. */
function tread(m, L) {
  const B = bodyOf(m);
  B.belly.v += 2.2;
  m.game?.fx?.dust?.(L.x, L.y, L.z, m.model.walk.speed > 1.6 ? 4 : 2, 1.1, 0x8a7c68);
}

/* ------------------------------------------------------------ and only a larder again ------------------------------------------------------------ */

/** By seconds: it sits; the cleaver falls out of its hand; the door swings open; out goes one, and two, and three; the twine draws; it comes down; the hat comes down on that; and something that was in there rolls out over the floor. */
export const DONE = { sits: [0.14, 0.6], drops: [0.5, 0.86], opens: 0.66, out: [1.02, 1.36, 1.7], nods: [0.9, 1.9], draws: [1.8, 2.3], comes: 2.12, hat: [2.12, 3.3], rolls: [2.5, 4.1], gone: 4.8 };
const SLUMPS = stance({ lean: 0.34, twist: 0, turn: 0, tip: 0, crouch: 0.6, fwd: -0.2, roll: 0.05, x0: -0.16, z0: 0.44, x1: 0.18, z1: 0.38, rx: -0.3, rz: 0.4, re: -0.5, rb: -0.2, ra: 0.5, lx: -0.3, lz: 0.4, le: -0.9, hx: 0.1, jaw: 0.24 }, UP);
const DROOPS = stance({ ...SLUMPS, lean: 0.5, hx: 0.62, hz: 0.2, rx: -0.1, re: -0.3, lx: -0.1, le: -0.5, jaw: 0.4 }, UP);
/** What there is of it, in units: [which, where in it it was, where it lies, how it lies, how long after the first, how big]. */
export const STOCK = [
  ['sack', [0, 13, 0], [-7.5, 0, -1], [0, 0.4, 0], 0, 1.3], ['sack', [4, 11, 2], [4, 0, -5], [0.06, 2.6, 0], 0.03, 1.36], ['barrel', [-2, 10, -6], [-5, 5.3, -19], [PI / 2, 0.8, 0], 0, 1], ['cheese', [6, 8, 4], [10, 0, 6], [0, 1.1, 0], 0.02, 1.25], ['cheese', [-5, 18, 2], [9.4, 4.7, 5.4], [0.02, 2.7, 0.03], 0.14, 1],
  ['pot', [0, 16, 8], [-1, 0, 11], [0, 0.5, 0], 0.05, 1.05], ['ham', [15, 24, 0], [18, 4.6, 0], [PI / 2, 2.3, 0.3], 0.05, 1.1], ['ham', [-13, 24, 0], [-2.4, 12.6, 4.4], [1.16, 0.5, 0.2], 0.2, 1.1], ['goose', [5, 27, -8], [-19, 4.6, 0], [PI / 2, 0.7, 0], 0.08, 1.05], ['string', [-5, 28, -8], [6, 1.9, 22], [PI / 2, -1.9, 0], 0.12, 1], ['pan', [-12, 26, -8], [-15.5, 1.5, 12.5], [-PI / 2, 0.6, 0], 0.16, 1.05],
];
const THREADS = [[-9, 14, 10, 0.9], [9, 16, 9, -0.8], [0, 24, 8, 0.2], [2, 20, -9, -2.6]];
/** Where the hat comes to lie, and where the ring does. */
const TOP = [4.6, 14.2, -4.6];
const LOST = [13, 1.1, 27];
/** When each part of it goes, after the twine is out. */
const LEAVES = [['skirts', 0], ['paunch', 0.02], ['hatch', 0.04], ['jars', 0.04], ['goods', 0.02], ['foot', 0.02], ['knee', 0.05], ['leg', 0.08], ['hand', 0.03], ['elbow', 0.06], ['arm', 0.1], ['head', 0.12], ['hip', 0.14]];
export function comesApart(m, dt, u) {
  const { parts: p, root, walk: W } = m.model;
  const B = bodyOf(m);
  const t = clock(m) + u;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (W) W.drop = 0;
  const pose = mix(mix(STRUCK, SLUMPS, smooth(ramp(...DONE.sits, u))), DROOPS, smooth(ramp(...DONE.nods, u)));
  const C = poseFighter(m, dt, pose, { t, hk: 0, look: 0, rate: 16, calm: 0, breaths: 1.6 * (1 - ramp(1.2, 1.9, u)) });
  C.hk = 0;
  C.pace = 0;
  const sat = smooth(ramp(...DONE.sits, u));
  const N = { ...REST, s: null, own: NONE, u: 0, open: u > DONE.opens ? 1.95 : 0, squash: u > DONE.sits[1] - 0.04 && u < DONE.sits[1] + 0.12 ? 1.7 : 0, shut: u > DONE.out[2], left: ramp(DONE.comes, DONE.comes + 0.3, u) };
  // Wherever it was when it came to it, it comes down to the floor there.
  const off = (B.fell ||= { off: B.off.clone() });
  lands(m, dt, C, N);
  B.off.copy(off.off).multiplyScalar(1 - ramp(0, 0.4, u));
  m.model.fighter.base.position.add(B.off);
  faces(m, dt, C, N);
  opensUp(m, dt, C, N);
  hangCloth(m, dt);
  cooks(m, dt, C, N);
  sways(m, dt, C, N);
  lays(m, dt, C, N);
  beats(m, dt, N, DONE.out.map((a) => ramp(a, a + 0.14, u)));
  if (u < DONE.comes) sheds(m, C, N);
  /* The cleaver lies where it fell. */
  const drop = clamp((u - DONE.drops[0]) / (DONE.drops[1] - DONE.drops[0]), 0, 1);
  if (drop > 0) {
    if (!B.lets) { placeOf(p.hand, root, _m); B.lets = { at: new Vector3().setFromMatrixPosition(_m), q: new Quaternion().setFromRotationMatrix(_m) }; root.attach(p.hand); }
    _q.setFromAxisAngle(Y, 0.9).multiply(_r.setFromAxisAngle(X, PI / 2)).multiply(_r.setFromAxisAngle(Y, PI / 2));
    _v.copy(B.lets.at).lerp(units(_t, 21, 1, 7), drop);
    _v.y = max(lerp(B.lets.at.y, U, drop * drop), U);
    p.hand.position.copy(_v);
    p.hand.quaternion.copy(B.lets.q).slerp(_q, smooth(min(1, drop * 1.2)));
  }
  goes(m, u, sat);
}
function goes(m, u) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const g = m.game;
  /* The twine draws out of it, and whips, and lies down. */
  p.threads.forEach((o, i) => {
    const k = clamp((u - DONE.draws[0] - i * 0.05) / 0.3, 0, 1);
    const down = clamp((u - DONE.comes - 0.1 - i * 0.04) / 0.3, 0, 1);
    o.visible = k > 0;
    const [x, y, z, yaw] = THREADS[i];
    units(_v, x + sin(yaw) * 9 * down, lerp(y, 1.8, down * down), z + cos(yaw) * (z < 0 ? -9 : 9) * down);
    o.position.copy(_v);
    o.rotation.set((0.9 + 0.5 * sin(u * 30 + i) * (1 - down)) * (1 - down) + (PI / 2) * down, yaw + i * down, 0, 'YXZ');
    o.scale.set(1, max(1e-3, smooth(k)), 1);
  });
  /* What was sewn. */
  const since = u - DONE.comes;
  for (const [k, from] of LEAVES) {
    const s = 1 - smooth(clamp((since - from) / 0.12, 0, 1));
    for (const o of p[`${k}L`] ? [p[`${k}L`], p[`${k}R`]] : [p[k]].flat()) { if (since > from) o.scale.setScalar(max(1e-3, s)); o.visible = s > 0.002; }
  }
  /* And what was sewn together. */
  p.stock.forEach((o, i) => {
    const [, was, lies, turn, late, big] = STOCK[i];
    const a = since - late * 0.8;
    o.visible = a > 0;
    if (a <= 0) return;
    // Down, and up again a little, and down.
    const T = sqrt(max(0.02, (was[1] - lies[1]) * U * m.baseScale / 13)) + 0.06;
    const f = min(1, a / T);
    const hop = a > T ? max(0, sin(min(1, (a - T) / 0.22) * PI)) * 1.6 : 0;
    units(o.position, lerp(was[0], lies[0], f), lerp(was[1], lies[1], f * f) + hop, lerp(was[2], lies[2], f));
    const spin = (1 - smooth(min(1, a / (T + 0.12)))) * (i % 2 ? 1.6 : -1.6);
    o.rotation.set(turn[0] + spin, turn[1] + spin * 0.4, turn[2] + spin * 0.3, 'YXZ');
    o.scale.setScalar(big * lerp(0.4, 1, smooth(min(1, a / 0.12))));
  });
  /* The hat takes its time. */
  if (since > 0) {
    if (!B.doffs) { placeOf(p.hat, root, _m); B.doffs = { at: new Vector3().setFromMatrixPosition(_m), q: new Quaternion().setFromRotationMatrix(_m) }; root.attach(p.hat); p.hat.scale.setScalar(1); }
    const k = clamp((u - DONE.hat[0]) / (DONE.hat[1] - DONE.hat[0]), 0, 1);
    units(_t, ...TOP);
    p.hat.position.lerpVectors(B.doffs.at, _t, smooth(k));
    const up = sin(min(1, k * 1.5) * PI) * 9 * U * (k < 0.667 ? 1 : 0);
    p.hat.position.y = lerp(B.doffs.at.y, _t.y, k ** 1.6) + up;
    p.hat.position.x += 5 * U * sin(k * 9) * (1 - k);
    _q.setFromAxisAngle(Y, 0.5 + 1.4 * (1 - k)).multiply(_r.setFromAxisAngle(Z, 0.2 + 0.5 * sin(k * 9 + 1.5) * (1 - k)));
    p.hat.quaternion.copy(B.doffs.q).slerp(_q, smooth(min(1, k * 2.5)));
    const squash = k >= 1 ? 0.14 * exp(-(u - DONE.hat[1]) * 9) : 0;
    p.hat.scale.set(1 + squash, 1 - squash, 1 + squash);
  }
  /* And a ring: round, and round; and it lies down. */
  const r = clamp((u - DONE.rolls[0]) / (DONE.rolls[1] - DONE.rolls[0]), 0, 1);
  p.ring.visible = r > 0;
  if (r > 0) {
    const run = 1 - (1 - r) ** 2;
    const a = lerp(-2.6, 2.2, run);
    const R = 7 * (1 - run);
    const lean = r < 0.7 ? 0.16 : lerp(0.16, PI / 2, clamp((r - 0.7) / 0.3, 0, 1) ** 1.4);
    // A coin going down spins faster the flatter it is.
    const reel = r < 0.7 ? 0 : (r - 0.7) * 60 * (1.3 - r);
    units(p.ring.position, LOST[0] - 9 * (1 - run) + sin(a) * R, lerp(LOST[1], 3.1, cos(lean)), LOST[2] - 15 * (1 - run) + cos(a) * R);
    p.ring.quaternion.setFromAxisAngle(Y, a + 0.6 + reel).multiply(_q.setFromAxisAngle(X, lean)).multiply(_r.setFromAxisAngle(Z, -run * 22 - reel));
  }
  if (!g?.fx?.emit) return;
  // There was flour in it.
  for (const { R } of monsterEvents(m, 'flour', 130, since > 0 && since < 0.5)) {
    const a = R() * TAU;
    root.localToWorld(units(_v, sin(a) * 12 * R(), 4 + R() * 22, cos(a) * 12 * R()));
    g.fx.emit(_v.x, _v.y, _v.z, sin(a) * 2.4, 0.6 + R() * 1.4, cos(a) * 2.4, FLOUR[(R() * 3) | 0], (0.03 + 0.05 * R()) * (m.baseScale || 1), 1.1, 0.5);
  }
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: GRISTLE_BONES, burns: true, fists: true, jaw: JAW, held: 'cleaver', kind: GRISTLE_KIND, skirts: 'apron', skirtTop: -1,
  hem: { stiff: 46, damp: 5.4, wide: 0.26 }, gait: { stride: 0.94, lift: 0.13, swing: 0.6, wide: 0.02, round: 0.7 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.hip.rotation.order = 'YXZ';
    units(p.armL.position, ...COOKS);
    p.paunch = hang(p.body, PAUNCH, 'paunch');
    p.hatch = hang(p.body, HATCH.at, 'hatch');
    p.jars = JARS.map((at) => hang(p.body, at, 'jar'));
    p.goods = HUNG.map(([id, at]) => hang(p.body, at, id));
    p.hat = hang(p.head, HAT, 'hat');
    p.lids = hang(p.head, [2.6, 5.5, 5], 'lids');
    p.lids.visible = false;
    p.apple = hang(p.jaw, APPLE, 'apple');
    for (const [k, s] of [['R', 1], ['L', -1]]) p[`ear${k}`] = hang(p.head, [EAR[0] * s, EAR[1], EAR[2]], `ear${k}`);
    p.hook = hang(root, [-14, 18, 6], 'hook');
    p.hookPoints = cornersOf(p.hook);
    p.stock = STOCK.map(([id]) => hang(root, [0, H, 0], id));
    p.threads = THREADS.map(() => hang(root, [0, H, 0], 'thread'));
    p.ring = hang(root, [0, H, 0], 'ring');
    for (const o of [...p.stock, ...p.threads, p.ring]) o.visible = false;
    p.ring.scale.setScalar(1.35);
  },
};
export function buildGristle() {
  const form = gristleForm();
  const model = buildMan(form, LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  model.walk.busy = /wind|slabchop|meathook|retch|bellyflop|pantry|recover|stagger/;
  model.walk.tread = tread;
  // Each of the three has a light of its own.
  p.glows = p.jars.map((o) => { const mat = model.fire.clone(); o.traverse((c) => { if (c.isMesh && c.material === model.fire) c.material = mat; }); return mat; });
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  p.bust = p.head;
  p.bustYaw = 0.4;
  p.links = many(root, form, 'link', model.mat, model.fire, LINKS);
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
