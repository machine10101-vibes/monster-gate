import { AdditiveBlending, Euler, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../data/grandBosses.js';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { lights } from '../bossFire.js';
import { clock } from '../elfRig.js';
import { hangCloth, placeOf, poseFighter } from '../fighterMoves.js';
import { handTo, layHand } from '../handTo.js';
import { buildMan, poseMan, stance, swing } from '../man.js';
import { many } from '../manyLegs.js';
import { monsterDice, monsterEvents } from '../monsterDice.js';
import { mix } from '../tornBlock.js';
import { along } from './fighterBody.js';
import { carriedOn, landsAt } from './leap.js';
import { EAR, FINGER, HORN, HORN_AT, JAW, LID_AT, LINK, LUPHARR_BONES, LUPHARR_U, STAPLE, TAIL, TAIL_AT, TOES, lupharrForm } from './lupharrForm.js';

/**
 * How Lupharr, the Moonbound, goes about it (his body is src/entities/grand/lupharrForm.js). He was master of the hunt, and goes on two feet, as a man does, until he
 * has something to go after. He tears across with one hand and back with the other; goes down on his hands, and is where you were standing; calls the moon up, and she
 * comes; forgets himself, and tears at everything there is in front of him, a step to each; and lets out the chain that is wound on his arm, and goes round with it.
 * Left alone he is down on one knee over a trail; puts his horn to his mouth, and has not the mouth for it any more; worries at the cuff they left on him; and stands
 * up straight in what there is of his coat, as he used to before them all, with one hand on his hip, and his tail gives him away. In the end the moon sets.
 */
const { atan2, cos, exp, floor, hypot, max, min, PI, sin, sqrt } = Math;
const TAU = PI * 2;
const U = LUPHARR_U;
const H = LUPHARR_BONES.hip;

/* His hands are put where they are to go: `two` is how far that holds (0: his arms hang); rb, rr and ra are where the pads of the right one's fingers are and sp, sy and
   sr the left's: how far round to that side, in radians, how high, and how far out, both in tens of his units. ry and ly: how far the palm is turned from inward (0) to
   back, or down (1); and at 1 a hand that low is flat on the floor. */
const CALM = stance({ lean: 0.26, twist: 0.05, turn: 0.03, tip: 0.08, crouch: 0.13, rx: -0.34, ry: 0.2, rz: 0.17, re: -0.46, lx: -0.28, ly: 0.2, lz: 0.19, le: -0.56, two: 0, rb: 0.5, rr: 1.9, ra: 1.8, sp: 0.5, sy: 1.9, sr: 1.8, hx: 0.06, x0: -0.02, z0: 0.08, x1: 0.02, z1: -0.06 });
const UP = stance({ lean: 0.62, twist: -0.12, turn: -0.08, tip: 0.2, crouch: 0.22, two: 1, rb: 0.8, rr: 2.4, ra: 2.5, ry: 0.5, sp: 0.62, sy: 3, sr: 2.5, ly: 0.5, hx: -0.02, x0: -0.06, z0: 0.24, x1: 0.08, z1: -0.18, jaw: 0.16 }, CALM);
const STRUCK = stance({ lean: 0.08, twist: 0.4, turn: 0.1, crouch: 0.2, z0: 0.16, z1: -0.34, two: 0, rx: 0.2, rz: 0.9, re: -0.7, lx: -0.2, lz: 1, le: -0.9, hx: -0.3, hy: 0.4, hz: 0.4, jaw: 0.5 }, UP);

/* Rake: up behind him, and across; and the other, back. */
const COILS = stance({ lean: 0.14, twist: 0.66, turn: 0.2, tip: 0.02, crouch: 0.2, z0: 0.3, z1: -0.3, rb: 1.2, rr: 7.1, ra: 1.9, ry: 0.4, sp: 0.2, sy: 3.6, sr: 2.5, hy: -0.3, hx: 0.1, jaw: 0.4 }, UP);
const RIGHTS = stance({ lean: 0.86, twist: -0.56, turn: -0.2, tip: 0.3, crouch: 0.28, fwd: 0.16, z0: 0.5, z1: -0.34, rb: -0.5, rr: 1.8, ra: 3.2, ry: 0.2, sp: 1.2, sy: 6.8, sr: 2, ly: 0.4, hy: 0.24, jaw: 0.5 }, UP);
const LEFTS = stance({ lean: 0.9, twist: 0.52, turn: 0.2, tip: 0.3, crouch: 0.3, fwd: 0.2, z0: 0.5, z1: -0.34, rb: 1.5, rr: 3, ra: 2.7, ry: 0.6, sp: -0.5, sy: 1.8, sr: 3, ly: 0.2, hy: -0.2, jaw: 0.4 }, UP);
/* Moonleap. */
const LOWERS = stance({ lean: 1.24, twist: 0, turn: 0, tip: 0.92, crouch: 0.5, fwd: -0.1, x0: -0.04, z0: 0.2, x1: 0.04, z1: 0.14, rb: 0.36, rr: 0.2, ra: 2.5, ry: 1, sp: 0.36, sy: 0.2, sr: 2.5, ly: 1, hx: -0.34, jaw: 0.1 }, UP);
const SPRINGS = stance({ lean: 0.9, twist: 0, turn: 0, tip: 0.7, crouch: 0, x0: -0.02, x1: 0.02, z0: -0.5, z1: -0.66, u0: 0.12, u1: 0.2, rb: 0.3, rr: 6, ra: 3.6, ry: 0.3, sp: 0.3, sy: 6.2, sr: 3.4, ly: 0.3, hx: -0.1, jaw: 0.4 }, UP);
const HANGS = stance({ lean: 0.34, twist: 0, turn: 0, tip: 0.1, crouch: 0.1, z0: 0.24, z1: -0.02, u0: 0.34, u1: 0.26, rb: 0.6, rr: 7.6, ra: 1.6, ry: 0.5, sp: 0.6, sy: 7.7, sr: 1.5, ly: 0.5, hx: 0.4, jaw: 0.5 }, UP);
const LANDS = stance({ lean: 1.16, twist: 0, turn: 0, tip: 0.6, crouch: 0.48, fwd: 0.02, x0: -0.14, z0: 0.24, x1: 0.14, z1: -0.18, rb: 0.3, rr: 0.34, ra: 2.9, ry: 1, sp: 0.3, sy: 0.34, sr: 2.9, ly: 1, hx: -0.24, jaw: 0.5 }, UP);
/* Howl: over it, with his arms round it; and it is let out. */
const BOWS = stance({ lean: 1.02, twist: 0, turn: 0, tip: 0.36, crouch: 0.36, z0: 0.18, z1: -0.1, rb: -0.3, rr: 2.8, ra: 2.7, ry: 0.1, sp: -0.36, sy: 3.3, sr: 2.5, ly: 0.1, hx: 0.6, jaw: 0 }, UP);
const HOWLS = stance({ lean: -0.24, twist: 0, turn: 0, tip: -0.1, crouch: 0.07, x0: -0.08, z0: 0.16, x1: 0.08, z1: -0.16, rb: 1.42, rr: 2.9, ra: 2.7, ry: -0.6, sp: 1.42, sy: 3, sr: 2.7, ly: -0.6, hx: -0.84, jaw: 0.44 }, UP);
/* Frenzy: right, left, right; and his teeth. */
const WIDE = stance({ lean: 0.5, twist: 0.2, turn: 0, tip: 0.14, crouch: 0.32, fwd: -0.08, x0: -0.08, z0: 0.12, x1: 0.08, z1: -0.24, rb: 1.36, rr: 6.4, ra: 2.5, ry: 0.4, sp: 1.36, sy: 5.8, sr: 2.6, ly: 0.4, hx: -0.06, jaw: 0.5 }, UP);
const ONE = stance({ ...RIGHTS, fwd: 0.12, z0: 0.12, z1: 0.42, rr: 2.8 }, UP);
const TWO = stance({ ...LEFTS, fwd: 0.26, z0: 0.68, z1: 0.36, rb: 1.3, rr: 6.4, ra: 2.2, sy: 2.6 }, UP);
const THREE = stance({ ...RIGHTS, fwd: 0.42, z0: 0.62, z1: 0.9, rr: 1.7, ra: 3.5 }, UP);
/** What they pass each other with, from one to the next: clear of his chest. */
const BEFORE = stance({ ...mix(ONE, TWO, 0.5), rb: 0.75, rr: 3.4, ra: 3.6, sp: 0.6, sy: 5.4, sr: 3.9 }, UP);
const UNDER = stance({ ...mix(TWO, THREE, 0.5), rb: 0.5, rr: 3, ra: 3.9, sp: 0.7, sy: 1.5, sr: 3.4 }, UP);
const LUNGES = stance({ lean: 1.2, twist: 0, tip: 0.46, crouch: 0.34, fwd: 0.52, z0: 0.62, z1: 0.92, rb: 1.5, rr: 3.4, ra: 2.8, ry: 0.6, sp: 1.5, sy: 3.4, sr: 2.8, ly: 0.6, hx: -0.4, jaw: 0.5 }, UP);
const OPENS = stance({ ...mix(THREE, LUNGES, 0.5), rb: 0.6, rr: 1.4, ra: 3.5 }, UP);
const SHUTS = stance({ ...LUNGES, lean: 1.28, hx: -0.16, hz: 0.24, jaw: 0 }, UP);
/* The broken chain: up over his head, and round; and all of him after it. */
const WHIRLS = stance({ lean: 0.06, twist: 0.1, turn: 0, tip: 0, crouch: 0.12, x0: -0.08, z0: 0.12, x1: 0.08, z1: -0.12, rb: 0.5, rr: 8, ra: 0.9, ry: 0, sp: 1.1, sy: 3, sr: 2.4, ly: 0.4, hx: 0.1, jaw: 0.3 }, UP);
const SWINGS = stance({ lean: 0.4, twist: -0.24, turn: 0, tip: 0.12, crouch: 0.28, roll: -0.12, x0: -0.1, z0: 0.06, x1: 0.1, z1: -0.02, rb: 1.5, rr: 3.4, ra: 3.2, ry: 0.1, sp: 1.5, sy: 4, sr: 2.6, ly: 0.4, hx: 0.02, hy: 0.4, jaw: 0.5 }, UP);

/** What is his alone: `pay` how many links of his chain are let out, `out` how far it is flung (0 it hangs), `wa` which way (0 ahead, + to his right), `wr` how it rises, `bent` how far the end of it is behind; `spin` how far round he has gone; `grip` how far his fingers are shut; `lift` how high off the floor, in units; `gone` how much of the leap. */
const LINKS = 34;
const HUNG = 5;
const REST = { pay: HUNG, out: 0, wa: PI, wr: 0, bent: 0, spin: 0, gr: 0.2, gl: 0.2, lift: 0, gone: 0 };
const SPREAD = -0.5;
const OFF = -0.42;
export const MOVES = {
  rake: {
    wind: 0.65,
    rows: [[-0.65, null], [-0.3, COILS], [-0.12, COILS], [0, RIGHTS, 'in'], [0.05, RIGHTS], [0.17, LEFTS, 'io'], [0.42, LEFTS], [0.95, null]],
    more: [[-0.65, null], [-0.3, { gr: SPREAD, gl: 0.1 }], [0, { gr: 0.1, gl: SPREAD }], [0.06, { gr: 0.9, gl: SPREAD }], [0.17, { gr: 0.4, gl: 0.1 }], [0.24, { gr: 0.3, gl: 0.9 }], [0.6, null]],
  },
  moonleap: {
    wind: 1,
    rows: [[-1, null], [-0.7, LOWERS, 'out'], [OFF - 0.04, LOWERS], [OFF + 0.06, SPRINGS, 'in'], [-0.2, HANGS, 'io'], [-0.09, HANGS], [0, LANDS, 'in'], [0.4, LANDS], [0.95, null]],
    more: [[-1, null], [-0.7, { gr: 0, gl: 0 }], [OFF, { gr: 0, gl: 0 }], [-0.2, { gr: SPREAD, gl: SPREAD, out: 0.9, pay: 12, wa: PI, wr: -0.2, lift: 44, gone: 0.62 }, 'out'], [0, { gr: 0, gl: 0, out: 0.7, pay: 12, wa: PI, wr: 0.2, gone: 1 }, 'in'], [0.4, { gr: 0, gl: 0, gone: 1 }], [0.95, { gone: 1 }]],
  },
  howl: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.74, BOWS, 'out'], [-0.24, stance({ ...BOWS, lean: 1.12, crouch: 0.42 }, UP)], [0, HOWLS, 'in'], [0.8, stance({ ...HOWLS, lean: -0.3, hx: -0.88 }, UP)], [1.35, null]],
    more: [[-1.2, null], [-0.74, { gr: 1.2, gl: 1.2 }], [-0.24, { gr: 1.3, gl: 1.3 }], [0, { gr: SPREAD, gl: SPREAD }], [0.8, { gr: SPREAD, gl: SPREAD }], [1.35, null]],
  },
  frenzy: {
    wind: 0.9,
    rows: [[-0.9, null], [-0.5, WIDE, 'out'], [-0.1, stance({ ...WIDE, crouch: 0.38, lean: 0.42 }, UP)], [0, ONE, 'in'], [0.05, ONE], [0.115, BEFORE, 'in'], [0.18, TWO, 'out'], [0.23, TWO], [0.29, UNDER, 'in'], [0.36, THREE, 'out'], [0.4, THREE], [0.46, OPENS, 'in'], [0.53, LUNGES, 'out'], [0.6, SHUTS, 'in'], [0.76, SHUTS], [1.3, null]],
    more: [[-0.9, null], [-0.5, { gr: SPREAD, gl: SPREAD }], [0, { gr: 0.1, gl: SPREAD }], [0.06, { gr: 0.9, gl: SPREAD }], [0.18, { gr: SPREAD, gl: 0.1 }], [0.24, { gr: SPREAD, gl: 0.9 }], [0.36, { gr: 0.1, gl: 0.4 }], [0.44, { gr: 0.9, gl: 0.2 }], [0.6, { gr: 0, gl: 0 }], [1.3, null]],
  },
  brokenchain: {
    wind: 1.05,
    rows: [[-1.05, null], [-0.8, WHIRLS, 'out'], [-0.12, WHIRLS], [0, SWINGS, 'in'], [0.3, SWINGS], [0.44, SWINGS], [1.15, null]],
    more: [
      [-1.05, { pay: HUNG, wa: PI }], [-0.86, { pay: 8, out: 0.6, wa: PI, gr: 1.3 }], [-0.7, { pay: 10, out: 1, wa: PI - 1.3, wr: 0.02, bent: -0.5, gr: 1.3 }], [-0.08, { pay: 15, out: 1, wa: PI - TAU * 2.3, wr: -0.05, bent: -0.7, gr: 1.3 }], [0, { pay: LINKS, out: 1, wa: PI - TAU * 2.6, wr: -0.24, bent: -0.5, spin: -0.3, gr: 1.3 }, 'lin'],
      [0.36, { pay: LINKS, out: 1, wa: PI - TAU * 3.6, wr: -0.26, bent: -0.7, spin: -TAU, gr: 1.3 }, 'out'], [0.56, { pay: 20, out: 0.8, wa: PI - TAU * 4, wr: -0.4, bent: -0.4, spin: -TAU, gr: 1.3 }], [0.84, { pay: 10, out: 0, wa: PI - TAU * 4, spin: -TAU, gr: 0.8 }], [1.15, { wa: PI - TAU * 4, spin: -TAU }],
    ],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];
const LEAP = { boss: GRAND_BOSSES.moonbound, kit: GRAND_KITS.moonbound, skill: GRAND_BOSSES.moonbound.skills.moonleap };
/** How far his leap takes him, in metres of the hall. */
export const reaches = (m) => landsAt(m, LEAP);

/* ------------------------------------------------------------ left to himself, by how far into it he is, 0 to 1 ------------------------------------------------------------ */

const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** Down over a trail; and he looks up along it. */
export const TRAIL = { down: [0.06, 0.26], casts: [0.28, 0.54], sees: [0.54, 0.6, 0.72, 0.78], up: [0.76, 0.94] };
const kneels = within(...TRAIL.down, ...TRAIL.up);
const casts = (u) => sin((u - TRAIL.casts[0]) * 26) * ramp(TRAIL.casts[0], TRAIL.casts[0] + 0.05, u) * (1 - ramp(TRAIL.casts[1] - 0.04, TRAIL.casts[1], u));
const sees = within(...TRAIL.sees);
/** He takes hold of it; it is at his mouth; he blows; and looks at it; and lets it down. */
export const CALL = { takes: [0.1, 0.2], up: [0.22, 0.34], blows: [0.4, 0.44, 0.56, 0.6], looks: [0.62, 0.7], down: [0.78, 0.9], lets: [0.9, 0.96] };
const holds = within(...CALL.takes, ...CALL.lets);
const lifts = within(...CALL.up, ...CALL.down);
const blows = within(...CALL.blows);
const puzzles = within(...CALL.looks, ...CALL.down);
/** The cuff: up to his teeth with it; and it burns; and he shakes his hand. */
export const GNAW = { up: [0.08, 0.24], bites: [0.3, 0.62], off: [0.62, 0.68], shakes: [0.68, 0.84], down: [0.82, 0.94] };
const gnaws = within(...GNAW.up, ...GNAW.off);
const bites = within(GNAW.bites[0], GNAW.bites[0] + 0.03, GNAW.bites[1] - 0.03, GNAW.bites[1]);
const shaken = within(GNAW.off[0], GNAW.shakes[0], GNAW.shakes[1] - 0.05, GNAW.shakes[1]);
/** Up straight, both hands to his coat, a pull at it; and the one on his hip, and he looks them over. */
export const PROUD = { up: [0.06, 0.24], pulls: [0.32, 0.36, 0.4, 0.44], rests: [0.44, 0.56], looks: [0.54, 0.8], down: [0.8, 0.95] };
const proud = within(...PROUD.up, ...PROUD.down);
const rests = within(...PROUD.rests, ...PROUD.down);
const surveys = (u) => sin((u - PROUD.looks[0]) * 14) * within(PROUD.looks[0], PROUD.looks[0] + 0.05, PROUD.looks[1] - 0.05, PROUD.looks[1])(u);

const TRACKS = stance({ lean: 1.06, twist: 0.1, turn: 0.06, tip: 0.42, crouch: 0.5, fwd: 0.04, two: 1, x0: -0.05, z0: 0.42, x1: 0.06, z1: -0.34, rb: 0.5, rr: 1.9, ra: 2, ry: 0.2, sp: 0.3, sy: 0.2, sr: 2.8, ly: 1, hx: 0.5 }, CALM);
const STANDS = stance({ lean: -0.02, twist: 0, turn: 0, tip: 0, crouch: 0.02, two: 1, x0: 0.03, z0: 0.02, x1: -0.03, z1: 0.02, rb: -0.05, rr: 5.1, ra: 1.55, ry: 0.1, sp: -0.05, sy: 5.1, sr: 1.55, ly: 0.1, hx: -0.06 }, CALM);
const mixed = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));

export const LUPHARR_KIND = {
  calm: CALM, up: UP,
  poses: { STRUCK, COILS, RIGHTS, LEFTS, LOWERS, SPRINGS, HANGS, LANDS, BOWS, HOWLS, WIDE, ONE, BEFORE, TWO, UNDER, THREE, OPENS, LUNGES, SHUTS, WHIRLS, SWINGS, TRACKS, STANDS },
  // After something he is low, and his hands are nearly on the floor.
  run: { lean: 0.82, tip: 0.3, crouch: 0.24, rb: 0.5, rr: 1.7, ra: 2.7, sp: 0.5, sy: 1.7, sr: 2.7, ry: 0.7, ly: 0.7, hx: -0.12 },
  habits: [
    ({ into: u }) => { const [k, c, a] = [kneels(u), casts(u), sees(u)]; return { ...mixed(TRACKS, k), two: min(1, k * 4), hx: lerp(CALM.hx, 0.52 - 0.9 * a, k), hy: k * (0.4 * c + 0.5 * a), twist: lerp(CALM.twist, 0.1 + 0.12 * c, k) }; },
    ({ into: u }) => { const [k, b, l] = [lifts(u), blows(u), puzzles(u)]; return { lean: CALM.lean - 0.18 * k - 0.1 * b, crouch: CALM.crouch - 0.05 * b, tip: 0.04, hx: CALM.hx - 0.1 * k - 0.12 * b + 0.34 * l, hz: 0.42 * l, hy: -0.12 * l, jaw: 0.1 * k * (1 - l) }; },
    ({ into: u }) => { const k = gnaws(u); const b = bites(u); const s = shaken(u); return { two: max(k, s), rb: lerp(-0.42, 0.7, s), rr: lerp(5.3, 3.6, s), ra: lerp(2.3, 2.6, s), ry: 0, lean: CALM.lean + 0.16 * k, hx: CALM.hx + 0.16 * k, hy: 0.3 * k + 0.1 * b, twist: -0.12 * k, sp: 0.5, sy: 2.4, sr: 1.8 }; },
    ({ into: u }) => { const k = proud(u); const h = rests(u); const pull = within(...PROUD.pulls)(u); return { ...mixed(STANDS, k), two: min(1, k * 4), rb: lerp(-0.05, 1.2, h), rr: lerp(5.1 - 0.5 * pull, 2.7, h), ra: lerp(1.55, 1.2, h) + 0.7 * sin(h * PI), sp: lerp(-0.05, 0.5, h), sy: lerp(5.1 - 0.5 * pull, 3.3, h), sr: lerp(1.55, 1.7, h), hy: 0.5 * surveys(u) * k, hx: lerp(CALM.hx, -0.08 + 0.2 * pull, k) }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 1.6, every: 7.6, slouch: 0.03 },
  each: (m, dt, C, s, wind, blow) => his(m, dt, C, now(m, C, s, wind, blow)),
  fall: { gone: 0 },
};
const habitsOf = (m) => LUPHARR_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
const NONE = [0, 0, 0, 0];
const raging = (m) => !!(m.enraged || m.raging);
const bodyOf = (m) => (m.moon ||= { lag: 0, ears: 0, lit: raging(m) ? 1 : 0, off: new Vector3(), spin: 0, way: PI });
/** What he and his chain are at. */
function now(m, C, s, wind, blow) {
  const O = MOVES[blow];
  const own = habitsOf(m);
  const N = O && s != null ? along(O.more, REST, s, wind, O.wind) : { ...REST };
  const u = C.into ?? 0;
  N.gl = lerp(N.gl, 1.25, own[1] * holds(u));
  N.gr = lerp(N.gr, 1.2, own[2] * gnaws(u));
  N.gl = lerp(N.gl, 1.1, own[3] * proud(u));
  N.gr = lerp(N.gr, 1.1, own[3] * proud(u));
  return Object.assign(N, { s, wind, blow, own, u, dead: 0 });
}

const _m = new Matrix4();
const _n = new Matrix4();
const _o = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const [_v, _w, _t, _d, _s, _a, _b] = Array.from({ length: 7 }, () => new Vector3());
const UP_Y = new Vector3(0, 1, 0);
const units = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => units(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));

function his(m, dt, C, N) {
  lands(m, C, N);
  paws(m, C, N);
  faces(m, dt, C, N);
  wags(m, dt, C, N);
  carries(m, dt, C, N);
  lays(m, dt, C, N);
  shows(m, dt, C, N);
  sheds(m, C, N);
}

/* ------------------------------------------------------------ where all of him is ------------------------------------------------------------ */

/** In a leap he is carried to where it comes down, and with his chain he goes round: `off` and `spin` are what his hands have to know of it. */
function lands(m, C, N) {
  const { fighter: F, walk: W, parts: p } = m.model;
  const B = bodyOf(m);
  const far = N.gone > 0 && N.blow === 'moonleap' ? carriedOn(m, LEAP, N.gone, N.s) / (m.baseScale || LEAP.boss.scale) : 0;
  B.off.set(0, N.lift * U, far);
  B.spin = N.spin;
  const b = F.base;
  if (B.spin) {
    const [c, n] = [cos(B.spin), sin(B.spin)];
    b.rotation.y += B.spin;
    b.position.set(b.position.x * c + b.position.z * n, b.position.y, b.position.z * c - b.position.x * n);
  }
  b.position.add(B.off);
  const flown = N.lift > 0.5 ? 1 : 0;
  const round = B.spin < -0.35 && B.spin > -TAU + 0.05;
  W.soft = W.legs[0].held || flown ? 0 : 0.02;
  // How far over his haunches are tipped, for his knees to know which way is forward.
  const tip = p.hip.rotation.x;
  for (const L of W.legs) { L.held = max(flown, round ? 1 : 0, far > 0.05 && N.s < 0.02 ? 1 : 0); L.tilt = tip; }
}
/** How far under where he is put the floor is, as he goes down to reach it (src/entities/footfall.js): in metres before he is made as big as he is. */
const floorOf = (m) => max(0, -m.model.root.position.y) + (m.model.walk?.drop || 0) / (m.baseScale || 1);
/** From where he would be standing to where he is. */
const into = (B, v) => v.applyAxisAngle(UP_Y, B.spin).add(B.off);

/* ------------------------------------------------------------ his hands ------------------------------------------------------------ */

/** From his wrist to the pads of his fingers. */
const PAD_AT = 7.6 * U;
const SIDES = [['R', 1], ['L', -1]];
function paws(m, C, N) {
  const { parts: p } = m.model;
  const { sp } = m.fighting;
  const B = bodyOf(m);
  const under = floorOf(m) / U;
  const w = clamp(sp.two * 2.4, 0, 1);
  const paced = N.s == null ? C.pace * (m.man?.up ?? 1) : 0;
  const t = clock(m);
  for (const [k, side] of SIDES) {
    const [round, high, out, palm] = side > 0 ? [sp.rb, sp.rr, sp.ra, sp.ry] : [sp.sp, sp.sy, sp.sr, sp.ly];
    // Going, they reach with the foot across from them.
    const step = sin(C.a + (side > 0 ? 0 : PI)) * paced;
    let [x, y, z] = [side * sin(round) * out * 10, max(0.24, high) * 10, cos(round) * out * 10 + 6.5 * step];
    y += 2.6 * max(0, cos(C.a + (side > 0 ? 0 : PI))) * paced;
    if (side > 0 && N.own[2] > 0) { const b = N.own[2] * bites(N.u); y += 0.6 * sin(t * 21) * b; x += 0.8 * sin(t * 13) * b; const q = N.own[2] * shaken(N.u); y += 3 * sin(t * 34) * q; }
    const flat = ramp(0.8, 1, palm) * (1 - ramp(4, 9, y));
    y = max(y, 2.2 + 5 * sqrt(1 - flat)) + under;
    units(_t, x, y, z);
    handTo(m, k, into(B, _t), w, 0.62, PAD_AT);
    p[`hand${k}`].rotation.set(0, -side * (PI / 2) * palm * w, -side * 0.16 * w, 'YXZ');
    if (flat > 0) {
      units(_t, x, y, z);
      layHand(m, k, into(B, _t), _d.set(side * 0.08, 0, 1).applyAxisAngle(UP_Y, B.spin), _w.set(0, -1, 0), w * flat, PAD_AT, 0.25);
    }
    // His fingers: flat on the floor, shut on something, or as they hang.
    const g = lerp(side > 0 ? N.gr : N.gl, 0, w * flat) + 0.05 * sin(t * 1.6 + side) * (1 - w * flat);
    p[`claws${k}`].rotation.set(0, 0, -side * g);
  }
}

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const LID = { open: -1.15, shut: 0 };
function faces(m, dt, C, N) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const { s, blow, own, u } = N;
  const low = p.body.rotation.x + p.hip.rotation.x;
  // His neck goes further back than a man's: whatever his back does, he looks where he is going.
  p.head.rotation.x -= 0.4 * ramp(0.7, 1.2, low) * (1 - own[0] * kneels(u) * (1 - sees(u)));
  const howls = blow === 'howl' && s != null ? ramp(-0.1, 0.06, s) * (1 - ramp(0.8, 1.2, s)) : 0;
  p.head.rotation.x -= 0.42 * howls;
  if (howls > 0) {
    p.jaw.rotation.x += 0.05 * sin(t * 31) * howls;
    p.head.rotation.z += 0.12 * sin(s * 7) * howls;
    p.body.rotation.z += 0.012 * sin(t * 43) * howls;
  }
  const b = own[2] * bites(u);
  if (b > 0) { p.jaw.rotation.x += b * (0.2 + 0.2 * sin(t * 21)); p.head.rotation.z += b * 0.2 * sin(t * 13); }
  if (own[1] > 0) p.head.rotation.x += 0.02 * sin(t * 40) * own[1] * blows(u);
  // His ears: forward for what he hears, flat for what he is about to do to you.
  const fierce = s == null ? 0.4 * (m.man?.up || 0) : 1;
  const ears = max(own[0] * sees(u), own[1] * puzzles(u), own[3] * proud(u) * 0.7);
  B.ears += (ears - fierce * (1 - ears) - B.ears) * soon(dt, 12);
  const flicks = max(0, sin(t * 0.9 + 2 * sin(t * 0.37)) - 0.93) * 9;
  [p.earL, p.earR].forEach((o, i) => { o.rotation.x += 0.24 * max(0, B.ears) - 0.9 * max(0, -B.ears); o.rotation.z += (i ? 1 : -1) * (0.2 * max(0, -B.ears) - (i ? 0.3 * flicks : 0)); });
  const blink = (t * 0.21 + (B.wink ??= monsterDice(m, 'blink', 0)())) % 1;
  const shut = max(blink < 0.035 ? sin((blink / 0.035) * PI) : 0, 0.7 * own[1] * blows(u), 0.8 * b, 0.8 * clamp(C.hk, 0, 1), 0.75 * howls);
  p.lids.rotation.x = lerp(LID.open, LID.shut, shut);
  B.eyes = 0.86 + 0.05 * sin(t * 2.1) + 0.24 * (raging(m) ? 1 : 0) + (s != null && s < 0 ? 0.24 * clamp(1 + s / N.wind, 0, 1) : 0) + 0.3 * howls;
  lights(m.model.fire, B.eyes);
}

/* ------------------------------------------------------------ his tail ------------------------------------------------------------ */

function wags(m, dt, C, N) {
  const { parts: p, root } = m.model;
  const t = clock(m);
  // It is carried by the floor and not by his haunches, whichever way those are tipped.
  const e = placeOf(p.hip, root, _m).elements;
  const tip = atan2(e[6], e[5]);
  const glad = N.own[3] * proud(N.u);
  const wag = glad * 0.42 * sin(t * 11) + 0.3 * N.own[0] * sees(N.u) * sin(t * 9);
  const does = N.s == null ? 0 : N.s < 0 ? clamp(1 + N.s / N.wind, 0, 1) : 1 - ramp(0.3, 1, N.s);
  const hung = 0.5 + 0.34 * C.pace + 0.3 * glad + 0.5 * does;
  const out = [hung - tip, 0.1, 0.2, 0.26];
  p.tail.forEach((o, i) => {
    const idle = 0.11 * sin(t * 1.2 - i * 0.9) + 0.13 * C.pace * sin(C.a - i * 0.8);
    swing(m, `tail${i}`, o, dt, { x: out[i] + 0.05 * C.pace * sin(C.a * 2 - i) + 0.3 * max(0, N.lift / 44), z: idle - (m.yawRate || 0) * 0.1 + wag * (1 + i * 0.3) + (N.spin < -0.3 && N.spin > -TAU + 0.1 ? 0.4 : 0), stiff: 140 - i * 22, damp: 14 - i * 2 });
  });
}

/* ------------------------------------------------------------ his horn ------------------------------------------------------------ */

const HANGS_AT = new Quaternion();
/** On his hip, by its strap; or in his left hand, and he has it to his mouth. */
function carries(m, dt, C, N) {
  const { parts: p, root } = m.model;
  const o = p.huntHorn;
  const t = clock(m);
  const [mine, up] = [N.own[1] * holds(N.u), N.own[1] * lifts(N.u)];
  on(m, p.hip, _a, ...HORN_AT);
  const e = placeOf(p.hip, root, _m).elements;
  const yaw = atan2(e[8], e[10]);
  // It keeps off his thigh as that comes up, and swings.
  const knocks = C.pace * (0.1 + 0.1 * sin(C.a * 2));
  swing(m, 'horn', o, dt, { x: 0.12 * C.pace * sin(C.a) - 0.06 * hypot(m.avx || 0, m.avz || 0) + 0.02 * sin(t * 1.3), z: -(0.1 + knocks) + 0.1 * (m.yawRate || 0), stiff: 40, damp: 3.4 });
  o.quaternion.premultiply(_q.setFromAxisAngle(UP_Y, yaw));
  o.position.copy(_a);
  HANGS_AT.copy(o.quaternion);
  if (up > 0) {
    // The mouth of it to the end of his nose, and the bell out before him; and then he has it off, and looks into it.
    const l = N.own[1] * puzzles(N.u);
    placeOf(p.head, root, _o);
    _q.setFromRotationMatrix(_m.extractRotation(_o)).multiply(_r.setFromEuler(_e.set(0.2 + 0.5 * l, PI + 0.5 * l, 0, 'YXZ')));
    units(_b, lerp(0, -1, l), lerp(4.9, 0.4, l), lerp(16.9, 23, l)).applyMatrix4(_o).sub(units(_t, ...HORN.mouth).applyQuaternion(_q));
    const k = smooth(up);
    o.position.lerp(_b, k).add(units(_t, 0, 0, 7 * sin(k * PI)));
    o.quaternion.slerp(_q, k);
  }
  if (mine > 0) {
    o.updateMatrix();
    units(_t, ...HORN.grip).applyMatrix4(o.matrix);
    _d.set(0.7, -0.1, 0.5).lerp(_w.set(0.2, -0.9, 0.3), 1 - up);
    layHand(m, 'L', _t, _d, _w.set(0.2, 1, 0.1).lerp(_v.set(1, 0, 0), 1 - up), mine, 4.4 * U, 0.7);
  }
}

/* ------------------------------------------------------------ his chain ------------------------------------------------------------ */

const PTS = Array.from({ length: LINKS + 3 }, () => new Vector3());
const NOWHERE = new Matrix4().makeScale(1e-4, 1e-4, 1e-4).setPosition(0, H * U, 0);
const TURNS = [0, 1].map((i) => new Quaternion().setFromAxisAngle(UP_Y, i * PI / 2));
const DOWN = new Vector3(0, -1, 0);
/** From the staple of his cuff: down to the floor and after him along it; or out, on the end of his arm. */
function lays(m, dt, C, N, left = 0) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  on(m, p.elbowR, _a, ...STAPLE);
  const under = floorOf(m);
  // It has come off him, and is where his hand was.
  if (left > 0) _a.lerp(units(_t, 13, 1.6, 25), left);
  const least = 0.95 * U;
  // It is left behind as he turns, and comes round after him.
  B.lag = clamp((B.lag - (m.yawRate || 0) * dt) * exp(-dt * (0.9 + 2.2 * C.pace)), -1.3, 1.3);
  B.sway = (B.sway || 0) + (0.05 * hypot(m.avx || 0, m.avz || 0) + 0.07 * sin(C.a) * C.pace - B.sway || 0) * soon(dt, 6);
  const way = PI + 0.5 + B.lag;
  const len = N.pay * LINK * U;
  const drop = max(0, _a.y - under - least);
  const r = min(6 * U, drop);
  const arc = (r * PI) / 2;
  const back = [sin(way), cos(way)];
  const at = (s, v) => {
    // Hanging.
    const down = drop - r;
    let [y, run] = [_a.y - s, 0];
    if (s > down) { const q = min(1, (s - down) / max(1e-6, arc)); y = under + least + r * (1 - sin(q * PI / 2)); run = r * (1 - cos(q * PI / 2)) + max(0, s - down - arc); }
    run += B.sway * min(s, drop);
    const far = max(0, s - down - arc);
    const wave = 1.6 * U * sin(far / (4.6 * U) + 0.6) * min(1, far / (8 * U));
    v.set(_a.x + back[0] * run + back[1] * wave, max(under + least, y), _a.z + back[1] * run - back[0] * wave);
    if (N.out > 0) {
      const k = s / max(1e-6, len);
      const a = N.wa + N.spin * 0 + N.bent * k * k;
      const flat = s * cos(N.wr);
      v.lerp(_s.set(_a.x + sin(a) * flat, max(under + least, _a.y + s * sin(N.wr) - 3 * U * k * k + 1.1 * U * sin(k * 9 - t * 16) * k), _a.z + cos(a) * flat), N.out);
    }
    return v;
  };
  const first = N.pay - floor(N.pay) - 1;
  const n = min(LINKS, floor(N.pay) + 1);
  at(max(0, first * LINK * U), PTS[0]);
  _b.copy(PTS[0]);
  for (let i = 1; i <= n; i++) {
    // No link of it is longer than another, however it is flung.
    at(max(0, (first + i) * LINK * U), _t);
    _d.subVectors(_t, _b);
    PTS[i].copy(PTS[i - 1]).addScaledVector(_d, min(1, (LINK * U) / max(1e-6, _d.length())));
    _b.copy(_t);
  }
  // The other cuff is on the end of it, and is bigger than a link is: it, and what is next to it, lie so much higher.
  _d.subVectors(PTS[n], PTS[n - 1]).normalize();
  const up = under + (8.6 * max(0, -_d.y) + 2.1 * hypot(_d.x, _d.z)) * U - PTS[n].y;
  if (up > 0) for (let j = 0; j < 7 && j < n; j++) PTS[n - j].y += up * (1 - j / 7);
  for (let i = 0; i < LINKS; i++) {
    // What of the first is not out yet is in under the cuff still.
    if (i >= n || (!i && PTS[0].distanceTo(PTS[1]) < 0.4 * LINK * U)) _m.copy(NOWHERE);
    else {
      _d.subVectors(PTS[i + 1], PTS[i]).normalize();
      _q.setFromUnitVectors(DOWN, _d).multiply(TURNS[(LINKS - n + i) & 1]);
      _m.compose(i ? PTS[i] : _s.copy(PTS[1]).addScaledVector(_d, -LINK * U), _q, _w.set(1, 1, 1));
    }
    for (const o of p.links) o.setMatrixAt(i, _m);
  }
  for (const o of p.links) o.instanceMatrix.needsUpdate = true;
  // Hanging, it faces as he does; and it lies flat.
  _d.subVectors(PTS[n], PTS[n - 1]).normalize();
  _s.set(-_d.z, 0, _d.x);
  _s.x += 1 - _s.length();
  _s.addScaledVector(_d, -_s.dot(_d)).normalize();
  _d.negate();
  p.cuff.position.copy(PTS[n]);
  p.cuff.quaternion.setFromRotationMatrix(_m.makeBasis(_s, _d, _w.crossVectors(_s, _d)));
}

/* ------------------------------------------------------------ the light that he is in ------------------------------------------------------------ */

/** What of the window is on the floor: under him when he is past himself, and when he calls it. It lies as the window has it, however he turns. */
function shows(m, dt, C, N) {
  const B = bodyOf(m);
  const calls = N.blow === 'howl' && N.s != null ? ramp(-0.9, -0.1, N.s) * (1 - ramp(0.8, 1.3, N.s)) : 0;
  B.lit += ((raging(m) ? 0.8 : 0) - B.lit) * soon(dt, 1.6);
  sheen(m, max(B.lit, calls), B.off.z);
}
function sheen(m, k, ahead = 0) {
  const { window: o } = m.model.parts;
  const t = clock(m);
  o.visible = k > 0.01;
  o.rotation.y = 0.5 - (m.vyaw ?? m.yaw ?? 0);
  o.position.set(0, floorOf(m) + 0.012, ahead);
  o.scale.set(1.5, 1, 1.5);
  o.material.opacity = k * (0.34 + 0.03 * sin(t * 1.7));
}

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const BREATH = [0xd8e4f4, 0xaebbd4];
const MOTES = [0xf4f9ff, 0xb4c8e6, 0x7fa4dc];
const SMOKE = [0xc8ccd8, 0x8e94a6];
function sheds(m, C, N) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { parts: p } = m.model;
  const big = m.baseScale || 1;
  const { s, blow, own, u } = N;
  const howls = blow === 'howl' && s != null && s > -0.04 && s < 0.85;
  // His breath stands before him; when he howls it goes up like smoke; and what goes into the horn comes out at the sides of it.
  for (const { R } of monsterEvents(m, 'breath', howls ? 46 : (raging(m) ? 12 : 5) + 26 * own[1] * blows(u))) {
    p.jaw.localToWorld(units(_v, (R() - 0.5) * 2, 0.6, 11));
    _w.set((R() - 0.5) * (own[1] * blows(u) > 0.4 ? 2.4 : 0.3), 0.1, 1).transformDirection(p.jaw.matrixWorld);
    const v = howls ? 4 + 3 * R() : 1.1 + R();
    g.fx.emit(_v.x, _v.y, _v.z, _w.x * v, _w.y * v + 0.2, _w.z * v, BREATH[(R() * 2) | 0], (howls ? 0.05 : 0.032) * big, howls ? 0.9 : 0.6, -0.4);
  }
  // Silver, on what he is now.
  for (const { R } of monsterEvents(m, 'burns', 16, own[2] * gnaws(u) > 0.6 && u > GNAW.bites[0])) { p.elbowR.localToWorld(units(_v, (R() - 0.5) * 5, -12 + R() * 2, (R() - 0.5) * 5)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, 0.7 + R() * 0.6, (R() - 0.5) * 0.4, SMOKE[(R() * 2) | 0], 0.03 * big, 0.9, -0.5); }
  // He has his nose to it.
  for (const { R } of monsterEvents(m, 'sniffs', 7, own[0] * kneels(u) > 0.7 && u < TRAIL.casts[1])) { p.head.localToWorld(units(_v, (R() - 0.5) * 2, 5, 18)); g.fx.emit(_v.x, m.y + 0.08, _v.z, (R() - 0.5) * 1.6, 0.3, (R() - 0.5) * 1.6, 0x8f939c, 0.018 * big, 0.5, 0.4); }
  if (s == null || s < 0 || m.pounded === m.stateN) return;
  m.pounded = m.stateN;
  if (blow === 'moonleap') for (const h of [p.handL, p.handR]) { h.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 10, 1.4 * big, 0x5a5c68); }
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/** By seconds: he is down on his hands; he looks up at her; lies down; what he was goes off him, from the tail to the head; and there is a man there, asleep; and she sets. */
export const DONE = { drops: [0.12, 0.8], looks: [0.8, 1.05, 1.5, 1.75], lies: [1.6, 2.2], goes: [2.1, 3.1], cuff: 2.7, sets: [3.4, 4.3], gone: 4.9 };
const FALLEN = stance({ lean: 1.22, twist: 0, turn: 0, tip: 0.94, crouch: 0.6, fwd: -0.04, two: 1, x0: -0.08, z0: 0.3, x1: 0.08, z1: 0.3, rb: 0.36, rr: 0.2, ra: 2.4, ry: 1, sp: 0.36, sy: 0.2, sr: 2.4, ly: 1, hx: 0.3, jaw: 0.2 }, UP);
const LIES = stance({ lean: 1.32, twist: 0, turn: 0, tip: 1.24, crouch: 0.76, two: 1, x0: -0.1, z0: 0.38, x1: 0.1, z1: 0.38, rb: 0.2, rr: 0.2, ra: 2.9, ry: 1, sp: 0.2, sy: 0.2, sr: 2.9, ly: 1, hx: 0.7, jaw: 0 }, UP);
/** When each part of him begins to go, of the time it takes. */
const LEAVES = [['tail', 0], ['ears', 0.12], ['claws', 0.16], ['tails', 0.2], ['toes', 0.24], ['foot', 0.3], ['knee', 0.36], ['hand', 0.3], ['elbow', 0.4], ['leg', 0.44], ['arm', 0.5], ['jaw', 0.46], ['head', 0.56], ['hip', 0.68]];
export function sets(m, dt, u) {
  const { parts: p, root, walk: W } = m.model;
  const B = bodyOf(m);
  const t = clock(m) + u;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (W) W.drop = 0;
  const [down, lie] = [ramp(...DONE.drops, u), ramp(...DONE.lies, u)];
  const looks = ramp(DONE.looks[0], DONE.looks[1], u) * (1 - ramp(DONE.looks[2], DONE.looks[3], u));
  const pose = mix(mix(STRUCK, FALLEN, down), LIES, lie);
  pose.hx -= 1.1 * looks;
  const C = poseFighter(m, dt, pose, { t, hk: 0, look: 0, rate: 13, calm: 0, breaths: 1.1 });
  C.hk = 0;
  C.pace = 0;
  const N = { ...REST, s: null, own: NONE, u: 0, gr: 0, gl: 0 };
  // Wherever he was when it came to him, he comes to stand on the floor there.
  const off = (B.fell ||= { off: B.off.clone(), spin: B.spin % TAU });
  B.off.copy(off.off).multiplyScalar(1 - ramp(0, 0.4, u));
  B.spin = 0;
  m.model.fighter.base.position.add(B.off);
  const tip = p.hip.rotation.x;
  for (const L of W.legs) { L.lean = -1.1 * lie; L.tilt = tip; L.held = 0; }
  paws(m, C, N);
  hangCloth(m, dt);
  p.head.rotation.x -= 0.4 * down * (1 - lie) + 0.4 * looks;
  p.jaw.rotation.x *= 1 - lie;
  p.tail.forEach((o, i) => swing(m, `tail${i}`, o, dt, { x: [lerp(0.8, 1.3, lie) - tip, 0.2 * (1 - lie) + 0.03, 0.16 * (1 - lie), 0.2 * (1 - lie)][i], z: (0.1 + 0.3 * lie) * (i ? 1 : 0.6), stiff: 150, damp: 15 }));
  [p.earL, p.earR].forEach((o, i) => { o.rotation.x += 0.2 * looks - 0.5 * lie; o.rotation.z += (i ? 1 : -1) * 0.3 * lie; });
  p.lids.rotation.x = lerp(LID.open, LID.shut, ramp(DONE.lies[0], DONE.lies[1], u));
  const set = ramp(...DONE.sets, u);
  sheen(m, max(B.lit * (1 - down), 0.9 * ramp(0.7, 1.1, u)) * (1 - set), 0.3);
  lights(m.model.fire, lerp(B.eyes || 0.9, 1.3, looks) * (1 - 0.9 * lie));
  lies(m, dt, C, N, u);
  leaves(m, u);
}
/** His horn, and the cuffs, on the floor. */
function lies(m, dt, C, N, u) {
  const { parts: p } = m.model;
  carries(m, dt, C, N);
  const k = smooth(ramp(1.2, 1.9, u));
  p.huntHorn.position.lerp(units(_t, -24, 2.5, 14), k);
  p.huntHorn.quaternion.slerp(_q.setFromEuler(_e.set(0, 0.5, PI / 2, 'YXZ')), k);
  if (k > 0 && k < 1) p.huntHorn.position.y = max(p.huntHorn.position.y, (12 * (1 - k) + 2.5) * U);
  const off = smooth(ramp(DONE.goes[0] + 0.2, DONE.cuff, u));
  lays(m, dt, C, N, off);
  p.fetter.visible = off > 0;
  p.fetter.position.copy(_a).add(units(_t, 0, 0.2, 1));
}
/** He was no bigger than another. */
const MAN = 0.68;
function leaves(m, u) {
  const { parts: p } = m.model;
  const goes = clamp((u - DONE.goes[0]) / (DONE.goes[1] - DONE.goes[0]), 0, 1);
  const left = (from) => 1 - smooth(clamp((goes - from) / 0.32, 0, 1));
  for (const [k, from] of LEAVES) {
    const s = left(from);
    for (const o of k === 'tail' ? [p.tail[0]] : k === 'ears' ? [p.earL, p.earR] : p[k] ? [p[k]] : k === 'tails' ? [p.skirts] : [p[`${k}L`], p[`${k}R`]]) { o.scale.setScalar(max(1e-3, s)); o.visible = s > 0.002; }
  }
  const man = p.sleeper;
  man.visible = goes > 0.02;
  // He breathes.
  man.scale.set(MAN, MAN * (1 + 0.025 * sin(u * 2.4)) * lerp(0.4, 1, ramp(0.02, 0.4, goes)), MAN);
  const g = m.game;
  if (g?.fx?.emit) for (const { R } of monsterEvents(m, 'leaves', 90, goes > 0 && goes < 1)) {
    const z = lerp(-20, 34, clamp(goes * 1.2 - 0.1 + (R() - 0.5) * 0.3, 0, 1));
    m.model.root.localToWorld(units(_v, (R() - 0.5) * 18, 2 + R() * 14, z));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.7, 0.8 + R() * 1.6, (R() - 0.5) * 0.7, MOTES[(R() * 3) | 0], (0.014 + 0.018 * R()) * (m.baseScale || 1), 1.3, -0.5);
  }
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: LUPHARR_BONES, burns: true, fists: true, jaw: JAW, toes: TOES, kind: LUPHARR_KIND, held: null, skirts: 'tails', skirtTop: -1,
  hem: { stiff: 46, damp: 5.4, wide: 0.24, behind: true }, gait: { stride: 1, lift: 0.14, swing: 0.7, wide: 0.02, round: 0.6, hang: 0.15 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.hip.rotation.order = 'YXZ';
    p.lids = hang(p.head, LID_AT, 'lids');
    for (const [k, s] of SIDES) {
      p[`ear${k}`] = hang(p.head, [EAR[0] * s, EAR[1], EAR[2]], `ear${k}`);
      p[`claws${k}`] = hang(p[`hand${k}`], FINGER, `claws${k}`);
    }
    p.tail = [];
    TAIL.forEach((_, i) => p.tail.push(hang(i ? p.tail[i - 1] : p.hip, i ? [0, -TAIL[i - 1], 0] : TAIL_AT, `tail${i}`)));
    p.huntHorn = hang(root, [HORN_AT[0], HORN_AT[1] + H, HORN_AT[2]], 'huntHorn');
    p.cuff = hang(root, [12, 10, 0], 'cuff');
    p.fetter = hang(root, [12, 10, 0], 'cuff');
    p.fetter.rotation.set(PI / 2, -0.7, 0, 'YXZ');
    p.fetter.visible = false;
    p.sleeper = hang(root, [0, 0, 8], 'sleeper');
    p.sleeper.rotation.y = PI / 2;
    p.sleeper.visible = false;
    // He fights with his hands: the ribbon behind a stroke comes off his claws (src/entities/strikeFx.js).
    p.strikers = [p.clawsR, p.clawsL].map((node) => ({ node, kind: 'claw' }));
  },
};
export function buildLupharr() {
  const form = lupharrForm();
  const model = buildMan(form, LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  model.walk.busy = /wind|rake|moonleap|howl|frenzy|brokenchain|recover|stagger/;
  p.bust = p.head;
  p.bustYaw = 0.5;
  p.bustRoom = 0.78;
  p.window = many(root, form, 'window', model.mat, new MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending }), 1)[0];
  p.window.setMatrixAt(0, _m.identity());
  p.window.visible = false;
  p.links = many(root, form, 'link', model.mat, model.fire, LINKS);
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
