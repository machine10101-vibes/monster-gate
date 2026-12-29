import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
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
import { BELL, EAR, EGG, EYES, FINGER, JAW, LID, LOOSE, NEST, NOCT_BONES, NOCT_U, RING, TAIL, TAIL_AT, TOES, TONGUE, WING, noctharyxForm } from './noctharyxForm.js';

/**
 * How Noctharyx, the Belfry Fiend, goes about it (its body is src/entities/grand/noctharyxForm.js). With nobody there it is what it was made to be: down on its heels
 * on the corner of something, its hands between its feet, looking out. It pulls the face it was cut to pull; it has a mouthful of rain, and spouts it, as is its work; it has
 * an egg out of the nest on its head, listens to it, and puts it back; and it holds quite still, and the pigeon walks up its nose. Hunting, it rakes with one hand and then the
 * other; gets up on the air and comes down the length of the tower behind the bell; holds that up and hits it; beats its wings, and what comes off them is slate; and puts its
 * head back and calls, and the tower lets go of some of itself. At the end the chain parts: the bell has its last say, and it gets back into the shape that it was cut in.
 */
const { acos, atan2, cos, floor, max, min, PI, sin } = Math;
const U = NOCT_U;
const H = NOCT_BONES.hip;

/* As with Lupharr (src/entities/grand/lupharr.js) its hands are put where they are to go: `two` how far that holds; rb, rr, ra how far round to its right the right one is, in
   radians, how high, and how far out, both in tens of its units, sp, sy, sr the left's; ry and ly how far the palm is turned from inward (0) to down (1: flat on the floor). */
const CALM = stance({ lean: 0.5, twist: 0.04, turn: 0.03, tip: 0.14, crouch: 0.17, rx: -0.62, ry: 0.2, rz: 0.24, re: -0.42, lx: -0.56, ly: 0.2, lz: 0.26, le: -0.5, two: 0, rb: 0.6, rr: 0.2, ra: 1.8, sp: 0.6, sy: 0.2, sr: 1.8, hx: 0.02, x0: -0.05, z0: 0.08, x1: 0.05, z1: -0.06 });
/** On its heels, as it was set there. */
const PERCH = stance({ lean: 0.6, twist: 0, turn: 0, tip: 0.2, crouch: 0.58, fwd: -0.17, two: 1, rb: 0.62, rr: 0.2, ra: 1.66, ry: 1, sp: 0.62, sy: 0.2, sr: 1.66, ly: 1, hx: 0.02, x0: -0.25, z0: 0.15, x1: 0.25, z1: 0.15, jaw: 0.1 }, CALM);
const UP = stance({ lean: 0.62, twist: -0.1, turn: -0.06, tip: 0.18, crouch: 0.26, two: 1, rb: 0.8, rr: 2.5, ra: 2.5, ry: 0.5, sp: 0.74, sy: 2.9, sr: 2.4, ly: 0.5, hx: 0, x0: -0.09, z0: 0.24, x1: 0.1, z1: -0.18, jaw: 0.14 }, CALM);
const STRUCK = stance({ lean: 0.1, twist: -0.4, turn: -0.12, crouch: 0.24, z0: -0.3, z1: 0.18, two: 0, rx: -0.3, rz: 1.1, re: -0.8, lx: 0.2, lz: 0.9, le: -0.8, hx: -0.3, hy: -0.4, hz: -0.36, jaw: 0.5 }, UP);

/* Talons: one hand, and as that is noticed the other. */
const COILS = stance({ lean: 0.22, twist: 0.72, turn: 0.24, tip: 0.04, crouch: 0.3, z0: 0.36, z1: -0.34, rb: 1.5, rr: 6.4, ra: 2.2, ry: 0.4, sp: 0.1, sy: 3.2, sr: 2.7, hy: -0.34, hx: 0.06, jaw: 0.4 }, UP);
const RIGHTS = stance({ lean: 0.94, twist: -0.6, turn: -0.22, tip: 0.34, crouch: 0.36, fwd: 0.2, z0: 0.54, z1: -0.36, rb: -0.56, rr: 1.5, ra: 3.1, ry: 0.2, sp: 1.36, sy: 6, sr: 2.1, ly: 0.4, hy: 0.26, jaw: 0.5 }, UP);
const LEFTS = stance({ lean: 0.98, twist: 0.56, turn: 0.22, tip: 0.34, crouch: 0.38, fwd: 0.24, z0: 0.54, z1: -0.36, rb: 1.6, rr: 2.8, ra: 2.6, ry: 0.6, sp: -0.56, sy: 1.5, sr: 3.1, ly: 0.2, hy: -0.22, jaw: 0.4 }, UP);
/* The dive: down on its hams; up; over; and down behind the bell. */
const HAMS = stance({ lean: 1, twist: 0, turn: 0, tip: 0.6, crouch: 0.62, fwd: -0.16, x0: -0.12, z0: 0.16, x1: 0.12, z1: 0.1, rb: 0.7, rr: 0.2, ra: 2.2, ry: 1, sp: 0.7, sy: 0.2, sr: 2.2, ly: 1, hx: -0.3, jaw: 0.2 }, UP);
const RISES = stance({ lean: 0.34, twist: 0, turn: 0, tip: 0.2, crouch: 0, x0: -0.02, x1: 0.02, z0: -0.22, z1: -0.4, u0: 0.1, u1: 0.16, rb: 1.1, rr: 2.2, ra: 2, ry: 0.6, sp: 1.1, sy: 2.2, sr: 2, ly: 0.6, hx: -0.34, jaw: 0.4 }, UP);
const DIVES = stance({ lean: 1.52, twist: 0, turn: 0, tip: 1.3, crouch: 0.08, x0: 0.02, x1: -0.02, z0: -0.96, z1: -1.06, u0: 0.76, u1: 0.68, rb: 0.3, rr: 3, ra: 5, ry: 0.4, sp: 0.3, sy: 3, sr: 5, ly: 0.4, hx: -0.5, jaw: 0.5 }, UP);
const LANDS = stance({ lean: 1.2, twist: 0, turn: 0, tip: 0.62, crouch: 0.5, fwd: 0.06, x0: -0.17, z0: 0.34, x1: 0.17, z1: 0.06, rb: 0.4, rr: 2, ra: 3, ry: 0.6, sp: 0.4, sy: 2, sr: 3, ly: 0.6, hx: -0.3, jaw: 0.5 }, UP);
const PLOUGHS = stance({ ...LANDS, lean: 0.94, crouch: 0.56, fwd: -0.1, z0: 0.44, z1: 0.3, hx: -0.2, jaw: 0.36 }, UP);
/* The bell: held off its breast with the one hand, and the other back; and hit. */
const OFFERS = stance({ lean: 0.24, twist: 0.16, turn: 0.1, tip: 0.08, crouch: 0.2, z0: 0.24, z1: -0.24, x0: -0.08, x1: 0.1, rb: 1.3, rr: 5.6, ra: 2.2, ry: 0.1, sp: 0.3, sy: 3, sr: 2.4, ly: 0, hx: 0.34, hy: 0.1, jaw: 0 }, UP);
const DRAWS = stance({ ...OFFERS, lean: 0.08, twist: 0.86, turn: 0.3, tip: 0, crouch: 0.26, rb: 1.9, rr: 6, ra: 2.5, hx: 0.24, hy: -0.44 }, UP);
const HITS = stance({ lean: 0.46, twist: -0.34, turn: -0.16, tip: 0.16, crouch: 0.3, fwd: 0.06, z0: 0.3, z1: -0.24, x0: -0.08, x1: 0.1, rb: 0.3, rr: 2.8, ra: 2, ry: 0.1, sp: 1.1, sy: 4, sr: 2.6, ly: 0.2, hx: -0.1, jaw: 0.4 }, UP);
const RINGS = stance({ lean: 0.02, twist: 0, turn: 0, tip: -0.02, crouch: 0.16, z0: 0.22, z1: -0.22, x0: -0.12, x1: 0.12, rb: 1.24, rr: 4.4, ra: 2.7, ry: -0.3, sp: 1.24, sy: 4.4, sr: 2.7, ly: -0.3, hx: -0.44, jaw: 0.5 }, UP);
/* The gale: up on its toes, its breast out; and round it all comes; and again. */
const SWELLS = stance({ lean: -0.16, twist: 0, turn: 0, tip: -0.08, crouch: 0.12, fwd: -0.1, x0: -0.12, z0: 0.2, x1: 0.12, z1: -0.24, rb: 1.5, rr: 3.4, ra: 2.7, ry: -0.2, sp: 1.5, sy: 3.4, sr: 2.7, ly: -0.2, hx: 0.16, jaw: 0.06 }, UP);
const BEATS = stance({ lean: 0.9, twist: 0, turn: 0, tip: 0.36, crouch: 0.36, fwd: 0.16, x0: -0.12, z0: 0.5, x1: 0.12, z1: -0.34, rb: 1.9, rr: 2.4, ra: 2.5, ry: 0.4, sp: 1.9, sy: 2.4, sr: 2.5, ly: 0.4, hx: -0.34, jaw: 0.5 }, UP);
const AGAIN = stance({ ...mix(SWELLS, BEATS, 0.55), z0: 0.5, z1: -0.34, x0: -0.12, x1: 0.12, jaw: 0.3 }, UP);
/* And it calls to the tower; and brings both fists down. */
const CALLS = stance({ lean: -0.12, twist: 0, turn: 0, tip: -0.04, crouch: 0.1, x0: -0.14, z0: 0.1, x1: 0.14, z1: 0.02, rb: 1.05, rr: 6.4, ra: 2.5, ry: -0.5, sp: 1.05, sy: 6.4, sr: 2.5, ly: -0.5, hx: -0.8, jaw: 0.5 }, UP);
const LIFTS = stance({ ...CALLS, lean: -0.2, crouch: 0.04, rb: 0.3, rr: 7.6, ra: 0.8, ry: 0, sp: 0.3, sy: 7.6, sr: 0.8, ly: 0, hx: -0.1, jaw: 0.3 }, UP);
const FISTS = stance({ lean: 1.14, twist: 0, turn: 0, tip: 0.5, crouch: 0.54, fwd: 0, x0: -0.17, z0: 0.16, x1: 0.17, z1: 0.06, rb: 0.44, rr: 0.36, ra: 2.7, ry: 0, sp: 0.44, sy: 0.36, sr: 2.7, ly: 0, hx: -0.34, jaw: 0.5 }, UP);

/** What is its alone. Its wings: `wo` how far open (0 shut behind it), `wu` how far up, `wf` how far round to the front. The bell: `bh` how far that is held, tipped `bt` forward; `lh`, `rh` how far each hand is on
 *  it. `hit`: its fist, on the way to it. `lift` how high off the floor, in units; `gone` how much of the way it has been carried; `gr`, `gl` how far its fingers are shut; `off` how many of its slates are; `hum`; `flow` whether water comes; `bird` how far up the pigeon is. */
const REST = { wo: 0.12, wu: 0.02, wf: 0, bh: 0, bt: 0, lh: 0, rh: 0, hit: 0, lift: 0, gone: 0, gr: 0.2, gl: 0.2, off: 0, hum: 0, bird: 0 };
const OPEN = -0.45;
const FIST = 1.35;
const JUMPS = -0.42;
export const MOVES = {
  talons: {
    wind: 0.7,
    rows: [[-0.7, null], [-0.34, COILS, 'out'], [-0.12, stance({ ...COILS, crouch: 0.34, twist: 0.8 }, UP)], [0, RIGHTS, 'in'], [0.05, RIGHTS], [0.16, LEFTS, 'io'], [0.38, LEFTS], [0.95, null]],
    more: [[-0.7, null], [-0.34, { gr: OPEN, gl: 0.1, wo: 0.62, wu: 0.5 }], [0, { gr: 0.1, gl: OPEN, wo: 0.8, wu: -0.2, wf: 0.24 }, 'in'], [0.06, { gr: 0.9, gl: OPEN, wo: 0.8, wu: -0.1, wf: 0.24 }], [0.16, { gr: 0.4, gl: 0.1, wo: 0.8, wu: 0.2, wf: 0.1 }], [0.24, { gr: 0.3, gl: 0.9, wo: 0.7, wu: 0.2 }], [0.95, null]],
  },
  belldive: {
    wind: 1.05,
    rows: [[-1.05, null], [-0.74, HAMS, 'out'], [JUMPS - 0.04, stance({ ...HAMS, crouch: 0.66 }, UP)], [JUMPS + 0.08, RISES, 'in'], [-0.24, RISES], [-0.12, DIVES, 'io'], [-0.05, DIVES], [0, LANDS, 'in'], [0.1, LANDS], [0.3, PLOUGHS, 'out'], [0.55, PLOUGHS], [1.2, null]],
    more: [
      [-1.05, null], [-0.74, { wo: 1, wu: 0.6, wf: -0.2, gr: 0, gl: 0 }], [JUMPS, { wo: 1, wu: 0.86, wf: -0.2, gr: 0, gl: 0 }], [-0.3, { wo: 1, wu: -0.5, wf: 0.1, lift: 46, gone: 0.2, bird: 0.8, bh: 1, bt: 0.8, lh: 1, rh: 1 }, 'out'],
      [-0.2, { wo: 0.6, wu: -0.5, wf: -0.1, lift: 52, gone: 0.4, bird: 1, bh: 1, bt: 1.5, lh: 1, rh: 1 }], [-0.08, { wo: 0.3, wu: -1.3, wf: -0.2, lift: 32, gone: 0.74, bird: 1, bh: 1, bt: 2, lh: 1, rh: 1 }], [0, { wo: 0.8, wu: 0.7, wf: -0.2, gone: 1, bird: 1, bh: 1, bt: 0.5, lh: 1, rh: 1 }, 'in'],
      [0.14, { wo: 1, wu: 0.8, wf: 0.4, gone: 1, bird: 0.9, bh: 1, bt: 0.8, lh: 1, rh: 1 }, 'out'], [0.55, { wo: 0.9, wu: 0.6, wf: 0.2, gone: 1, bird: 0.5, bh: 1, bt: 0.7, lh: 0.9, rh: 0.9 }], [1.2, { gone: 1 }],
    ],
  },
  toll: {
    wind: 1.25,
    rows: [[-1.25, null], [-0.86, OFFERS, 'out'], [-0.6, OFFERS], [-0.3, DRAWS, 'io'], [-0.12, stance({ ...DRAWS, twist: 0.96 }, UP)], [0, HITS, 'in'], [0.06, HITS], [0.24, RINGS, 'out'], [0.7, RINGS], [1.25, null]],
    more: [
      [-1.25, null], [-0.86, { wo: 0.4, wu: 0.3, bh: 1, bt: 0.42, lh: 1, gr: 0.6, gl: 0.3 }], [-0.3, { wo: 0.7, wu: 0.5, wf: -0.2, bh: 1, bt: 0.5, lh: 1, gr: FIST, gl: 0.3 }], [-0.1, { wo: 0.8, wu: 0.56, wf: -0.3, bh: 1, bt: 0.5, lh: 1, gr: FIST, gl: 0.3 }],
      [0, { wo: 0.8, wu: 0.1, wf: 0.2, bh: 1, bt: 0.4, lh: 0.6, hit: 1, gr: FIST, gl: 0.2 }, 'in'], [0.07, { wo: 0.9, wu: 0.2, wf: 0.1, hit: 0.4, gr: FIST, gl: OPEN, hum: 1 }], [0.24, { wo: 1, wu: 0.4, gr: 0.2, gl: OPEN, hum: 1 }], [0.7, { wo: 1, wu: 0.46, gr: OPEN, gl: OPEN, hum: 0.4 }], [1.25, null],
    ],
  },
  stonegale: {
    wind: 1.1,
    rows: [[-1.1, null], [-0.6, SWELLS, 'out'], [-0.12, stance({ ...SWELLS, lean: -0.24, crouch: 0.08 }, UP)], [0, BEATS, 'in'], [0.05, BEATS], [0.2, AGAIN, 'io'], [0.34, stance({ ...BEATS, lean: 1, fwd: 0.22 }, UP), 'in'], [0.5, BEATS], [1.15, null]],
    more: [
      [-1.1, null], [-0.6, { wo: 1, wu: 0.4, wf: -0.5, gr: OPEN, gl: OPEN }], [-0.12, { wo: 1, wu: 0.76, wf: -0.86, gr: OPEN, gl: OPEN }], [0, { wo: 1, wu: 0, wf: 1, gr: 0.4, gl: 0.4 }, 'in'], [0.05, { wo: 1, wu: -0.12, wf: 1.1, off: 0.5, gr: 0.4, gl: 0.4 }],
      [0.2, { wo: 1, wu: 0.66, wf: -0.3, off: 0.5, gr: OPEN, gl: OPEN }], [0.34, { wo: 1, wu: 0, wf: 1, off: 0.5, gr: 0.4, gl: 0.4 }, 'in'], [0.4, { wo: 1, wu: -0.12, wf: 1.1, off: 1, gr: 0.4, gl: 0.4 }], [0.72, { wo: 0.8, wu: 0.4, wf: 0.1, off: 1 }], [1.15, { off: 1 }], [1.55, null],
    ],
  },
  masonry: {
    wind: 1.25,
    rows: [[-1.25, null], [-0.84, CALLS, 'out'], [-0.36, stance({ ...CALLS, lean: -0.2, hx: -0.88 }, UP)], [-0.14, LIFTS, 'io'], [0, FISTS, 'in'], [0.4, FISTS], [1.15, null]],
    more: [[-1.25, null], [-0.84, { wo: 1, wu: 0.6, gr: OPEN, gl: OPEN }], [-0.36, { wo: 1, wu: 0.8, gr: OPEN, gl: OPEN, hum: 0.8 }], [-0.14, { wo: 0.9, wu: 0.9, wf: -0.3, gr: FIST, gl: FIST }], [0, { wo: 0.8, wu: 0, wf: 0.4, gr: FIST, gl: FIST }, 'in'], [0.4, { wo: 0.6, wu: 0.3, wf: 0.3, gr: FIST, gl: FIST }], [1.15, null]],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];
const DIVE = { boss: GRAND_BOSSES.belfryfiend, kit: GRAND_KITS.belfryfiend, skill: GRAND_BOSSES.belfryfiend.skills.belldive };
/** How far its dive takes it, in metres of the hall. */
export const reaches = (m) => landsAt(m, DIVE);

/* ------------------------------------------------------------ left to itself, by how far into it it is, 0 to 1 ------------------------------------------------------------ */

const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** Two fingers in the corners of its mouth, and pull; and what it thinks of you after. */
export const FACE = { up: [0.08, 0.26], pulls: [0.28, 0.38, 0.66, 0.72], down: [0.74, 0.92] };
const faces = within(...FACE.up, ...FACE.down);
const pulls = within(...FACE.pulls);
/** A mouthful of rain: its head goes back; it gargles that; and leans out, and lets it go. */
export const RAIN = { back: [0.06, 0.2], gargles: [0.22, 0.27, 0.46, 0.5], out: [0.5, 0.58], spouts: [0.56, 0.8], up: [0.84, 0.96] };
const gargles = within(...RAIN.gargles);
const tipsBack = within(...RAIN.back, ...RAIN.out);
const spouts = within(...RAIN.out, ...RAIN.up);
/** The egg: up for it; has it; it is at its ear; and back in it goes. */
export const EGGED = { up: [0.06, 0.2], has: 0.22, listens: [0.28, 0.4, 0.6, 0.7], puts: 0.8, down: [0.82, 0.95] };
const reachesUp = within(...EGGED.up, ...EGGED.down);
const listens = within(...EGGED.listens);
/** It is a statue; and the pigeon goes for a walk; and is on the end of its nose; and goes back. */
export const STONE = { still: [0.04, 0.12, 0.84, 0.9], walks: [0.16, 0.4], looks: [0.44, 0.5, 0.62, 0.66], back: [0.66, 0.84], sneeze: [0.88, 0.9, 0.92, 0.95] };
const still = within(...STONE.still);
const onNose = within(...STONE.walks, ...STONE.back);
const crossed = within(...STONE.looks);

const from = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(PERCH[c], to[c], k)]));
const SITS_UP = stance({ ...PERCH, lean: 0.34, tip: 0.12, crouch: 0.56, fwd: -0.14 }, PERCH);
const LEANS = stance({ ...PERCH, lean: 0.86, fwd: 0, crouch: 0.52, hx: -0.12 }, PERCH);

export const NOCTHARYX_KIND = {
  calm: CALM, up: UP,
  poses: { PERCH, STRUCK, COILS, RIGHTS, LEFTS, HAMS, RISES, DIVES, LANDS, PLOUGHS, OFFERS, DRAWS, HITS, RINGS, SWELLS, BEATS, AGAIN, CALLS, LIFTS, FISTS, SITS_UP, LEANS },
  run: { lean: 0.86, tip: 0.3, crouch: 0.24, rb: 0.6, rr: 1.4, ra: 2.7, sp: 0.6, sy: 1.4, sr: 2.7, ry: 0.7, ly: 0.7, hx: -0.12 },
  habits: [
    ({ into: u }) => { const [k, p] = [faces(u), pulls(u)]; return { ...from(SITS_UP, k), hx: 0.02 - 0.06 * k, hz: 0.2 * p * sin(u * 40), jaw: 0.1 + 0.24 * p }; },
    ({ into: u }) => { const [b, o] = [tipsBack(u), spouts(u)]; return { ...from(SITS_UP, b), ...(o > 0.01 ? from(LEANS, o) : null), hx: 0.02 - 0.86 * b - 0.02 * o, jaw: 0.1 + 0.36 * max(b, o) }; },
    ({ into: u }) => { const [k, l] = [reachesUp(u), listens(u)]; return { ...from(SITS_UP, k), ry: 1 - k, sp: PERCH.sp, sy: PERCH.sy, sr: PERCH.sr, ly: PERCH.ly, hx: 0.02 + 0.1 * k, hz: -0.34 * l, hy: 0.14 * l, jaw: 0.1 * (1 - l) }; },
    ({ into: u }) => { const s = within(...STONE.sneeze)(u); return { hx: -0.02 + 0.2 * s, hy: 0, hz: 0, jaw: 0.02 + 0.44 * s }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 1.5, every: 7.8, slouch: 0.03 },
  // With nobody there, and nowhere to go, it gets down on its heels.
  after(stand, m, dt, s) {
    const B = bodyOf(m);
    const sits = s == null && /^(idle|wander)$/.test(m.state || 'idle') && !(m.model.walk?.going);
    B.sits += ((sits ? 1 : 0) - B.sits) * soon(dt, sits ? 3 : 6);
    if (B.sits > 0.001) for (const k in stand) stand[k] = lerp(stand[k], PERCH[k], smooth(B.sits));
  },
  each: (m, dt, C, s, wind, blow) => its(m, dt, C, now(m, C, s, wind, blow)),
  fall: { gone: 0 },
};
const habitsOf = (m) => NOCTHARYX_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
const NONE = [0, 0, 0, 0];
const raging = (m) => !!(m.enraged || m.raging);
const bodyOf = (m) => (m.stone ||= { sits: m.model.stands ? 0 : 1, off: new Vector3(), ran: 9, dry: 9, wing: { ...REST }, ears: 0 });
/** What its wings, its bell and its hands are at. */
function now(m, C, s, wind, blow) {
  const O = MOVES[blow];
  const own = habitsOf(m);
  const N = O && s != null ? along(O.more, REST, s, wind, O.wind) : { ...REST };
  const u = C.into ?? 0;
  if (s == null) {
    const up = m.man?.up ?? 0;
    N.wo = lerp(0.03, 0.26, up);
    N.wu = lerp(0.04, 0.16, up);
    N.gr = N.gl = 0.2;
  }
  N.gr = lerp(N.gr, 1, own[0] * faces(u));
  N.gl = lerp(N.gl, 1, own[0] * faces(u));
  N.gr = lerp(N.gr, u > EGGED.has && u < EGGED.puts ? 0.62 : 0.2, own[2] * reachesUp(u));
  return Object.assign(N, { s, wind, blow, own, u });
}

const _m = new Matrix4();
const _n = new Matrix4();
const _o = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const [_v, _w, _t, _d, _s, _a, _b] = Array.from({ length: 7 }, () => new Vector3());
const UP_Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const ONE = new Vector3(1, 1, 1);
const units = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => units(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));

function its(m, dt, C, N) {
  sinks(m);
  lands(m, C, N);
  looks(m, dt, C, N);
  hangs(m, dt, C, N);
  paws(m, C, N);
  wags(m, dt, C, N);
  spreads(m, dt, C, N);
  keeps(m, C, N);
  runs(m, dt, C, N);
  sheds(m, C, N);
}

/* ------------------------------------------------------------ where all of it is ------------------------------------------------------------ */

function lands(m, C, N) {
  const { fighter: F, walk: W, parts: p } = m.model;
  const B = bodyOf(m);
  const far = N.gone > 0 && N.blow === 'belldive' ? carriedOn(m, DIVE, N.gone, N.s) / (m.baseScale || DIVE.boss.scale) : 0;
  B.off.set(0, N.lift * U, far);
  F.base.position.add(B.off);
  const flown = N.lift > 0.5 ? 1 : 0;
  // Behind the bell it ploughs on a way with its feet dug in; and only then takes a step.
  const digs = N.blow === 'belldive' && N.s != null && N.s > JUMPS && N.s < 0.6 ? 1 : 0;
  W.soft = digs || flown ? 0 : 0.02;
  // How far over its haunches are tipped, for its knees to know which way is forward.
  const tip = p.hip.rotation.x;
  for (const L of W.legs) { L.held = max(flown, digs); L.tilt = tip; }
}
/** How far under where it is put the floor is, as it goes down to reach it (src/entities/footfall.js), which is said after this: in metres before it is made as big as it is. */
const floorOf = (m) => ((m.model.walk?.drop || 0) + (bodyOf(m).sinks || 0)) / (m.baseScale || 1);
/** So: as much further as it went since the last time. */
function sinks(m) {
  const B = bodyOf(m);
  const { drop } = m.model.walk;
  B.sinks = max(0, drop - (B.dropped ?? drop));
  B.dropped = drop;
}

/* ------------------------------------------------------------ its face ------------------------------------------------------------ */

const LIDS = { open: -1.2, shut: 0 };
/** It was cut with its mouth open: so far, less what a pose has opened it already. */
const gapes = (jaw) => { jaw.rotation.x += 0.22 * clamp((0.44 - jaw.rotation.x) / 0.3, 0, 1); };
function looks(m, dt, C, N) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const { s, blow, own, u } = N;
  // Its neck goes further back than a man's: whatever its back does, it looks where it is going.
  const low = p.body.rotation.x + p.hip.rotation.x;
  p.head.rotation.x -= 0.4 * ramp(0.7, 1.2, low);
  if (N.lift > 1) p.head.rotation.x -= 0.4 * ramp(0.9, 1.4, low);
  gapes(p.jaw);
  const calls = blow === 'masonry' && s != null ? ramp(-1, -0.8, s) * (1 - ramp(-0.36, -0.2, s)) : 0;
  p.head.rotation.x -= 0.3 * calls;
  if (calls > 0 || N.hum > 0) {
    // Being stone, all of it hums.
    const k = 0.03 * calls + 0.024 * N.hum;
    p.head.rotation.z += k * sin(t * 61);
    p.jaw.rotation.x += 1.4 * k * sin(t * 47);
    p.body.rotation.z += 0.4 * k * sin(t * 53);
  }
  const gargle = own[1] * gargles(u);
  if (gargle > 0) { p.jaw.rotation.x += 0.09 * gargle * sin(t * 26); p.head.rotation.z += 0.06 * gargle * sin(t * 9); }
  const pull = own[0] * pulls(u);
  // Out, when that is wanted; and it is never quite in.
  const out = max(pull, own[1] * spouts(u), calls, s != null && s > 0 ? 0.6 * (1 - ramp(0.3, 0.9, s)) : 0, raging(m) ? 0.5 : 0);
  p.tongue.position.z = (TONGUE[2] - 4.4 * (1 - out)) * U;
  p.tongue.rotation.set(0.05 + 0.16 * pull + 0.05 * out - 0.4 * own[1] * tipsBack(u), 0.14 * pull * sin(t * 7), 0);
  // Its eyes: to one side and the other; and in, to see what is on the end of its nose.
  const cross = max(own[3] * crossed(u), 0.8 * pull);
  const fierce = s == null ? m.man?.up || 0 : 1;
  const glance = (1 - fierce) * 0.44 * sin(floor(t / 1.7) * 12.9898) * (1 - cross);
  p.pupils.scale.set(1 - 0.24 * cross, 1 - 0.3 * fierce, 1);
  p.pupils.position.set(glance * U, (EYES[1] - 0.44 * cross) * U, (EYES[2] + 0.02) * U);
  const blink = (t * 0.17 + (B.wink ??= monsterDice(m, 'blink', 0)())) % 1;
  const stone = own[3] * still(u);
  const shut = max(blink < 0.03 ? sin((blink / 0.03) * PI) * (1 - stone) : 0, 0.8 * clamp(C.hk, 0, 1), 0.34 * fierce, own[2] * listens(u), 0.6 * gargle, own[3] * within(...STONE.sneeze)(u));
  p.lids.rotation.x = lerp(LIDS.open, LIDS.shut, shut);
  // Its ears: up for what it hears, and flat for what it is about to do.
  const hears = max(own[2] * listens(u), own[3] * crossed(u));
  B.ears += (hears - 0.8 * fierce - B.ears) * soon(dt, 12);
  const flick = max(0, sin(t * 0.8 + 2 * sin(t * 0.31)) - 0.93) * 9 * (1 - stone);
  [p.earL, p.earR].forEach((o, i) => { o.rotation.x += 0.3 * max(0, B.ears) - 0.7 * max(0, -B.ears); o.rotation.z += (i ? 1 : -1) * (0.3 * max(0, B.ears) - 0.34 * max(0, -B.ears) + (i ? 0 : 0.4 * flick)); });
  // Its eyes and its windows have the one light.
  B.eyes = 0.74 + 0.05 * sin(t * 1.9) + (raging(m) ? 0.4 : 0) + (s != null && s < 0 ? 0.24 * clamp(1 + s / N.wind, 0, 1) : 0) + 0.24 * N.hum;
  lights(m.model.fire, B.eyes);
  if (stone > 0) p.body.scale.lerp(ONE, stone);
}

/* ------------------------------------------------------------ the bell ------------------------------------------------------------ */

const LONG = Math.hypot(BELL.lip, BELL.wide);
const EDGE = atan2(BELL.wide, -BELL.lip);
/** How far forward it has to be tipped to clear a floor `h` units under what it hangs by: at `a` it does, or further. */
export const clears = (a, h) => (LONG * cos(a - EDGE) <= h ? a : a > EDGE + PI / 2 ? a : max(a, EDGE + acos(clamp(h / LONG, 0, 1))));
/** On its chain from its breast, where it swings; or held; and where its fist goes in it rings. */
function hangs(m, dt, C, N) {
  const { parts: p, root } = m.model;
  const o = p.bell;
  const t = clock(m);
  const B = bodyOf(m);
  on(m, p.body, _a, ...RING);
  const e = placeOf(p.body, root, _m).elements;
  const yaw = atan2(e[8], e[10]);
  const lean = atan2(e[6], e[5]);
  // Once it has been struck it goes out, and comes back, and each time not so far; past itself, it does that by itself.
  const rung = N.blow === 'toll' && N.s > 0 ? sin(N.s * 11) * Math.exp(-N.s * 1.9) * 0.9 : 0;
  const tolls = raging(m) ? 0.3 * sin(t * 3.2) : 0;
  const v = min(5, Math.hypot(m.avx || 0, m.avz || 0));
  const rests = max(0, 0.3 - 0.9 * lean);
  swing(m, 'bell', o, dt, { x: -(rests + max(0, rung) * 1.1 - 0.1 * min(0, rung) + 0.04 * v * (lean > 0.3 ? -1 : 0) + 0.1 * C.pace * sin(C.a * 2) + max(0, tolls) + 0.02 * sin(t * 1.3)), z: 0.16 * C.pace * sin(C.a) + 0.12 * rung + 0.1 * (m.yawRate || 0) + 0.4 * tolls, stiff: rung ? 90 : 40, damp: rung ? 7 : 3.4 });
  const h = (_a.y - floorOf(m)) / U - 0.5;
  o.rotation.x = lerp(o.rotation.x, -N.bt, N.bh);
  o.rotation.z *= 1 - N.bh;
  o.rotation.x = -clears(-o.rotation.x, h);
  // What there is of it that way: how far it is from what holds it to its lowest edge.
  const drop = LONG * cos(-o.rotation.x - EDGE);
  o.quaternion.premultiply(_q.setFromAxisAngle(UP_Y, yaw));
  o.position.copy(_a);
  o.position.y += max(0, drop - h) * U;
  // The clapper comes after.
  const S = (B.clap ||= { x: 0, z: 0, vx: 0, vz: 0, was: o.rotation.x });
  const tilt = o.rotation.x;
  S.vx += (-34 * (S.x + tilt) - 1.6 * S.vx) * dt;
  S.x = clamp(S.x + S.vx * dt, -0.36, 0.36);
  if (S.x >= 0.36 || S.x <= -0.36) S.vx *= -0.3;
  S.was = tilt;
  p.clapper.rotation.set(S.x, 0, 0.1 * sin(t * 2.1));
}

/* ------------------------------------------------------------ its hands ------------------------------------------------------------ */

/** From its wrist to the pads of its fingers; and to the front of its fist. */
const PAD_AT = 7.4 * U;
const KNUCKLE = 6 * U;
const SIDES = [['R', 1], ['L', -1]];
/** Where on its mouth its fingers go; and, in its hand, where an egg is. */
const CORNER = [4.7, 3.2, 9.4];
export const HELD_EGG = [-1.6, -8.4, 0.4];
const LISTEN = [10.6, 8.4, 4.6];
function paws(m, C, N) {
  const { parts: p } = m.model;
  const { sp } = m.fighting;
  const B = bodyOf(m);
  const under = floorOf(m) / U;
  // Its hands stay on the floor until it is up off its heels.
  const w = max(clamp(sp.two * 2.4, 0, 1), ramp(0, 0.3, B.sits));
  const paced = N.s == null ? C.pace * (m.man?.up ?? 1) : 0;
  const t = clock(m);
  for (const [k, side] of SIDES) {
    const [round, high, out, palm] = side > 0 ? [sp.rb, sp.rr, sp.ra, sp.ry] : [sp.sp, sp.sy, sp.sr, sp.ly];
    // Going, they reach with the foot across from them.
    const step = sin(C.a + (side > 0 ? 0 : PI)) * paced;
    let [x, y, z] = [side * sin(round) * out * 10, max(0.37, high) * 10, cos(round) * out * 10 + 6 * step];
    y += 2.4 * max(0, cos(C.a + (side > 0 ? 0 : PI))) * paced;
    const flat = ramp(0.8, 1, palm) * (1 - ramp(4, 9, y));
    const fist = ramp(0.9, 1.3, side > 0 ? N.gr : N.gl);
    y = max(y, lerp(3.7 + 5 * Math.sqrt(1 - flat), 3.6, fist)) + under;
    units(_t, x, y, z).add(B.off);
    handTo(m, k, _v.copy(_t), w, 0.66, PAD_AT);
    if (w < 1) {
      // However far a step takes it down, its hands are not in the floor.
      const least = (6.4 + under) * U;
      placeOf(p[`hand${k}`], m.model.root, _n);
      if (_v.set(0, -PAD_AT, 0).applyMatrix4(_n).y < least) { _v.y = least; handTo(m, k, _v, 1, 0.66, PAD_AT); }
    }
    p[`hand${k}`].rotation.set(0, -side * (PI / 2) * palm * w, -side * 0.16 * w, 'YXZ');
    if (flat > 0) layHand(m, k, _t, _d.set(side * 0.16, 0, 1), _w.set(0, -1, 0), w * flat, PAD_AT, 0.3);
    does(m, k, side, N, t);
    const g = lerp(side > 0 ? N.gr : N.gl, 0, w * flat * (1 - N.own[0] * faces(N.u)) * (side > 0 ? 1 - N.own[2] * reachesUp(N.u) : 1)) + 0.04 * sin(t * 1.4 + side) * (1 - w * flat);
    p[`claws${k}`].rotation.set(0, 0, -side * g);
  }
}
/** What it has in hand: the corners of its mouth, an egg, the bell. */
function does(m, k, side, N, t) {
  const { parts: p, root } = m.model;
  const { own, u } = N;
  const f = own[0] * faces(u);
  if (f > 0) {
    const e = own[0] * pulls(u);
    on(m, p.head, _t, side * (CORNER[0] + 1.9 * e + 0.2 * e * sin(t * 9)), CORNER[1] - 0.5 * e, CORNER[2] - 0.6 * e);
    const o = placeOf(p.head, root, _o);
    layHand(m, k, _t, _d.set(-side * 0.8, 0.5, 0.24).transformDirection(o), _w.set(-side * 0.3, -0.6, -0.8).transformDirection(o), f, PAD_AT + 1.2 * U, 0.95);
  }
  if (side > 0 && own[2] > 0) {
    const r = own[2] * reachesUp(u);
    const l = listens(u);
    // Over the horn, not through it.
    const over = 1 - within(0.24, 0.34, 0.62, 0.72)(u);
    on(m, p.head, _t, lerp(NEST[0] + EGG[0] + 0.6, LISTEN[0], l), lerp(NEST[1] + EGG[1] + 1.4, LISTEN[1], l) + 7 * sin(PI * l) * over, lerp(NEST[2] + EGG[2], LISTEN[2], l));
    const o = placeOf(p.head, root, _o);
    layHand(m, k, _t, _d.set(-0.7, lerp(-0.7, 0.6, l), 0.1).transformDirection(o), _w.set(lerp(-0.6, -0.8, l), lerp(-0.6, -0.5, l), 0).transformDirection(o), smooth(clamp(r, 0, 1)), PAD_AT, 0.9);
  }
  const b = side > 0 ? N.rh : N.lh;
  if (b > 0) {
    // Its palm on the side of it, low, where that is widest.
    const o = p.bell;
    o.updateMatrix();
    units(_t, side * 5.6, -12.4, 1.4).applyMatrix4(o.matrix);
    layHand(m, k, _t, _d.set(side * 0.1, -0.9, 0.4).transformDirection(o.matrix), _w.set(-side, 0, -0.1).transformDirection(o.matrix), b, 4.6 * U, 0.9);
  }
  if (side > 0 && N.hit > 0) {
    const o = p.bell;
    o.updateMatrix();
    units(_t, 5.8, BELL.strikes, 2.4).applyMatrix4(o.matrix);
    layHand(m, k, _t, _d.set(-1, -0.1, 0.1).transformDirection(o.matrix), _w.set(0, -1, 0), smooth(N.hit), KNUCKLE, 0.8);
  }
}

/* ------------------------------------------------------------ its tail ------------------------------------------------------------ */

function wags(m, dt, C, N, lie = 0) {
  const { parts: p, root } = m.model;
  const t = clock(m);
  const B = bodyOf(m);
  // It is carried by the floor and not by its haunches, whichever way those are tipped.
  const e = placeOf(p.hip, root, _m).elements;
  const tip = atan2(e[6], e[5]);
  const does = N.s == null ? 0 : N.s < 0 ? clamp(1 + N.s / N.wind, 0, 1) : 1 - ramp(0.3, 1, N.s);
  const sat = max(lie, smooth(B.sits)) * (1 - does);
  const calm = 1 - N.own[3] * still(N.u);
  // Sitting, it is laid along the floor and round to the one side.
  const hung = lerp(0.62 + 0.3 * C.pace + 0.6 * does, 0.45, sat);
  const out = [hung - tip, lerp(0.16, 0.4, sat), lerp(0.24, 0.32, sat), lerp(0.3, 0.1, sat)];
  p.tail.forEach((o, i) => {
    const idle = (0.1 * sin(t * 1.1 - i * 0.9) + 0.13 * C.pace * sin(C.a - i * 0.8)) * calm * (1 - 0.7 * sat);
    const [x, z] = [out[i] + 0.4 * max(0, N.lift / 50) * (i ? 0.4 : 1), idle + sat * [0.1, 0.36, 0.5, 0.5][i]];
    // The first that is seen of it, it is there already.
    (m.swings ||= {})[`tail${i}`] ||= { x: { x, v: 0 }, z: { x: z, v: 0 } };
    swing(m, `tail${i}`, o, dt, { x, z: z - (m.yawRate || 0) * 0.1, stiff: 140 - i * 22, damp: 14 - i * 2 });
    // It lies on the floor: it is not swung into it.
    const [len, fat] = [TAIL[i] * U, [2.6, 2.4, 2.4, 4.4][i] * U];
    const y = _v.set(0, -len, 0).applyMatrix4(placeOf(o, root, _n)).y;
    const lack = floorOf(m) + fat - y;
    if (lack > 0) o.rotation.x += min(0.7, lack / len);
  });
}

/* ------------------------------------------------------------ its wings ------------------------------------------------------------ */

const NOWHERE = new Matrix4().makeScale(1e-4, 1e-4, 1e-4).setPosition(0, H * U, 0);
/** How it lies, shut: its arms up behind its shoulders and the fingers together, straight down. */
const SHUT = { arm: 0.46, fore: 0.1, back: 1.12, bent: 0.34, fingers: [-1.36, -1.44, -1.52] };
function spreads(m, dt, C, N, left = 1) {
  const { parts: p, root } = m.model;
  const t = clock(m);
  const W = bodyOf(m).wing;
  const calm = 1 - N.own[3] * still(N.u);
  // It has them ready, and shifts them; now and then it settles them; and they are out for its balance as it goes.
  const shrug = max(0, sin(t * 0.7) - 0.84) * 6 * (N.s == null ? 1 : 0) * calm;
  const k = N.s == null ? soon(dt, 7) : 1;
  for (const q of ['wo', 'wu', 'wf']) W[q] += (N[q] - W[q]) * k;
  const wo = clamp(W.wo + 0.16 * shrug + 0.05 * C.pace + 0.12 * (C.hk || 0), 0, 1);
  for (const w of p.wings) {
    const s = w.side;
    const beat = (0.06 * C.pace * sin(C.a + (s > 0 ? 0 : PI)) + 0.016 * sin(t * 1.2 + s)) * calm + 0.03 * N.hum * sin(t * 57 + s);
    const up = W.wu + beat + 0.14 * shrug;
    const a = lerp(SHUT.arm, 0, wo) + up;
    const f = lerp(SHUT.fore, 0, wo) + 0.35 * up;
    w.arm.rotation.set(0, s * (lerp(SHUT.back, 0, wo) - 0.8 * W.wf), s * a);
    w.fore.rotation.set(0, s * (lerp(SHUT.bent, 0, wo) - 0.45 * W.wf), s * f);
    // They bend as the air takes them.
    w.fingers.forEach((o, i) => { o.rotation.set(0, -s * (0.26 * W.wf + 0.1 * i * W.wf * wo), s * lerp(SHUT.fingers[i] - a - f, WING.fingers[i] + 0.2 * up, wo)); });
    // However low it is, the ends of them keep off the floor.
    for (let n = 0; n < 3; n++) {
      let low = 1e3;
      for (const [i, o] of w.fingers.entries()) {
        const M = placeOf(o, root, _m);
        for (const q of [0, WING.span]) low = min(low, units(_v, s * (WING.long[i] + 4) * cos(q), -(WING.long[i] + 1) * sin(q), 0).applyMatrix4(M).y);
      }
      const lack = U + floorOf(m) - low;
      if (lack <= 0) break;
      w.arm.rotation.z += s * min(0.5, lack / ((14 + 34 * wo) * U));
    }
  }
  if (left) slates(m, N);
}
/** Where the `i`th of those that come off is, on the wing: in the model, left in `_o`. */
function slateAt(m, i) {
  const w = m.model.parts.wings[i < LOOSE.length ? 0 : 1];
  const [f, r, k] = LOOSE[i % LOOSE.length];
  const s = w.side;
  _o.copy(placeOf(w.fingers[f], m.model.root, _n));
  _q.setFromAxisAngle(Z, s * (PI / 2 - k));
  return _o.multiply(_m.compose(units(_v, s * r * cos(k), -r * sin(k), 0.3), _q, ONE));
}
/** When the `i`th goes, of all of them. */
const turnOf = (i) => ((i * 7) % (LOOSE.length * 2)) / (LOOSE.length * 2);
function slates(m, N) {
  const { slates: S } = m.model.parts;
  for (let i = 0; i < LOOSE.length * 2; i++) {
    const has = N.off >= 1 ? 0 : 1 - ramp(turnOf(i) + 0.001, turnOf(i) + 0.03, N.off * 1.03);
    const M = has > 0.01 ? slateAt(m, i).multiply(_m.makeScale(has, has, has)) : NOWHERE;
    for (const o of S) o.setMatrixAt(i, M);
  }
  for (const o of S) o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ who lives on it ------------------------------------------------------------ */

/** The pigeon's way, in its head: from the top of its left horn, over its brow, and down to the end of its nose. */
const WAY = [[-6, 17.3, -1.9], [-4.6, 16.6, 1], [-0.9, 11.6, 5.4], [0, 9.6, 8.2], [0, 9.4, 11.6]];
const wayAt = (q, v) => { const n = clamp(q, 0, 1) * (WAY.length - 1.0001); const i = floor(n); return v.set(...WAY[i]).lerp(_w.set(...WAY[i + 1]), n - i).multiplyScalar(U); };
function keeps(m, C, N) {
  const { parts: p, root } = m.model;
  const t = clock(m);
  const { own, u } = N;
  const walks = own[3] * onNose(u);
  const o = p.bird;
  wayAt(walks, o.position);
  const goes = walks > 0.01 && walks < 0.99 ? 1 : 0;
  o.position.y += 0.4 * U * Math.abs(sin(walks * 34)) * goes;
  // It looks at one thing, and then at another; and on the end of the nose, at it.
  const looks = 0.9 * sin(floor(t * 0.9) * 7.13);
  o.rotation.set(0.1 * goes * sin(walks * 68), lerp(-0.5 + looks, PI * ramp(0.86, 1, walks) + (walks > 0.02 && u > STONE.back[0] ? PI : 0) * (1 - ramp(0.86, 1, walks)), ramp(0.02, 0.1, walks)), 0);
  // Whatever that does, it only opens its wings a little, and is still there; but it lets it dive by itself.
  const busy = N.s == null ? 0.3 * C.pace * (m.man?.up || 0) : 0.5;
  flies(p, t, max(busy, N.bird), N.bird);
  // The egg is in the nest; or it is in its hand.
  const has = own[2] > 0.4 && u > EGGED.has && u < EGGED.puts;
  const e = p.egg;
  e.position.copy(on(m, p.head, _a, NEST[0] + EGG[0], NEST[1] + EGG[1], NEST[2] + EGG[2]));
  if (has) e.position.lerp(on(m, p.handR, _b, ...HELD_EGG), ramp(EGGED.has, EGGED.has + 0.03, u) * (1 - ramp(EGGED.puts - 0.03, EGGED.puts, u)));
  e.quaternion.setFromRotationMatrix(_m.extractRotation(placeOf(p.head, root, _n)));
}
/** Its wings: 0 shut on its back; and `up`, how far it has gone. */
function flies(p, t, open, up) {
  const o = p.bird;
  o.position.add(units(_v, -4 * up, 20 * up, -16 * up));
  const beat = open * (0.3 + 0.9 * sin(t * (20 + 6 * up)));
  p.birdWings.forEach((w, i) => { const s = i ? -1 : 1; w.rotation.set(0, s * 1.36 * (1 - ramp(0, 0.4, open)), s * (beat * 0.8 - 0.5 * (1 - ramp(0, 0.3, open)))); });
}

/* ------------------------------------------------------------ what it is for ------------------------------------------------------------ */

const DROPS = 26;
const FALLS = 96 * U;
const FLIGHT = 0.95;
/** The rain that comes out by it, in one arc: `B.ran` seconds since that began and `B.dry` since it left off. */
function runs(m, dt, C, N) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const { own, u } = N;
  const spouting = own[1] > 0.5 && u > RAIN.spouts[0] && u < RAIN.spouts[1];
  const flows = spouting || raging(m);
  B.far = lerp(B.far ?? 0.4, spouting ? 1 : 0.24, soon(dt, 8));
  if (flows) { B.ran = B.dry > 0 ? 0 : B.ran + dt; B.dry = 0; } else { B.dry += dt; B.ran += dt; }
  const M = placeOf(p.tongue, root, _o);
  units(_a, 0, 0.1, 11.4).applyMatrix4(M);
  _d.set(0, 0, 1).transformDirection(M);
  const v = lerp(12, 46, B.far) * U;
  const under = U + floorOf(m);
  for (let i = 0; i < DROPS; i++) {
    const age = ((t * 1.05 + i / DROPS) % 1) * FLIGHT;
    // Now and then there is one all the same.
    const drips = i === 0 && !flows && B.dry > FLIGHT && t % 3.4 < FLIGHT && own[1] * tipsBack(u) < 0.1;
    const a = drips ? t % 3.4 : age;
    const there = drips || (age < B.ran && age > B.dry);
    _t.copy(_a).addScaledVector(_d, drips ? 0 : v * a);
    _t.y -= 0.5 * FALLS * a * a;
    if (!there || _t.y < under) _m.copy(NOWHERE);
    else {
      _w.copy(_d).multiplyScalar(drips ? 0 : v);
      _w.y -= FALLS * a;
      _q.setFromUnitVectors(Z, _w.normalize());
      const k = drips ? 0.8 : 0.8 + 0.5 * ((i * 5) % 3) / 2;
      _m.compose(_t, _q, _s.set(k, k, k * (1 + a)));
    }
    for (const o of p.drops) o.setMatrixAt(i, _m);
  }
  for (const o of p.drops) o.instanceMatrix.needsUpdate = true;
}

/* ------------------------------------------------------------ what comes off it ------------------------------------------------------------ */

const WET = [0x9cc4d8, 0xcfe8f4];
const GRIT = [0x9a9d98, 0x6d6f70, 0xbdb9a8];
function sheds(m, C, N) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const { parts: p } = m.model;
  const big = m.baseScale || 1;
  const { s, blow, own, u } = N;
  // It gargles.
  for (const { R } of monsterEvents(m, 'gargles', 26, own[1] * gargles(u) > 0.5)) { p.jaw.localToWorld(units(_v, (R() - 0.5) * 3, 2, 6)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 1.2, 1.6 + R() * 1.4, (R() - 0.5) * 1.2, WET[(R() * 2) | 0], 0.026 * big, 0.5, 8); }
  // And where the water comes down.
  const B = bodyOf(m);
  for (const { R } of monsterEvents(m, 'splash', 18, B.ran > 0.6 && B.dry < 0.1)) {
    const far = (11 + lerp(12, 46, B.far) * 0.8) * U * big;
    p.head.getWorldPosition(_v);
    g.fx.emit(_v.x + sin(m.yaw) * far, m.y + 0.06, _v.z + cos(m.yaw) * far, (R() - 0.5) * 1.8, 0.8 + R(), (R() - 0.5) * 1.8, WET[(R() * 2) | 0], 0.024 * big, 0.4, 7);
  }
  // It has been up there three hundred years: grit runs out of the joints of it when it moves.
  for (const { R } of monsterEvents(m, 'joints', (s != null ? 16 : 4 * C.pace + 1.5) * (1 - own[3] * still(u)))) {
    const o = [p.armL, p.armR, p.kneeL, p.kneeR, p.head][(R() * 5) | 0];
    o.getWorldPosition(_v);
    g.fx.emit(_v.x + (R() - 0.5) * 0.4, _v.y, _v.z + (R() - 0.5) * 0.4, (R() - 0.5) * 0.3, -0.2, (R() - 0.5) * 0.3, GRIT[(R() * 3) | 0], (0.016 + 0.016 * R()) * big, 0.9, 8);
  }
  if (s == null || s < 0 || m.pounded === m.stateN) return;
  m.pounded = m.stateN;
  if (blow === 'masonry' || blow === 'belldive') for (const h of [p.handL, p.handR]) { h.getWorldPosition(_v); g.fx.dust?.(_v.x, m.y, _v.z, 9, 1.3 * big, 0x8d8b84); }
}

/* ------------------------------------------------------------ the end of it ------------------------------------------------------------ */

/** By seconds: the chain parts; the bell is down, and rolls, and is quiet; it has got back on its heels; the slates go; its eyes do; and the pigeon comes home. */
export const DONE = { parts: 0.3, sits: [0.55, 1.5], slates: [1.1, 2.3], shuts: [1.9, 2.5], home: [2.9, 3.9], gone: 4.8 };
const LIE = 0.28;
const LAID = 2.8;
const REELS = stance({ ...STRUCK, twist: 0.1, turn: 0, lean: -0.1, z0: 0.2, z1: -0.24, hy: 0, hz: 0.1, hx: -0.5 }, UP);
const CUT = stance({ ...PERCH, hx: 0.1, jaw: 0.2 }, PERCH);
export function endsAsCut(m, dt, u) {
  const { parts: p, root, walk: W } = m.model;
  const B = bodyOf(m);
  const t = clock(m) + u;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (W) W.drop = 0;
  const sat = ramp(...DONE.sits, u);
  const stone = ramp(1.7, 2.3, u);
  // Wherever it was when that came to it, it comes to stand on the floor there.
  const off = (B.fell ||= B.off.clone());
  B.off.copy(off).multiplyScalar(1 - ramp(0, 0.4, u));
  const C = poseFighter(m, dt, mix(REELS, CUT, sat), { t, hk: 0, look: 0, rate: 12, calm: 0, breaths: 1.1 });
  C.hk = 0;
  C.pace = 0;
  if (stone > 0) p.body.scale.lerp(ONE, stone);
  m.model.fighter.base.position.add(B.off);
  const tip = p.hip.rotation.x;
  for (const L of W.legs) { L.tilt = tip; L.held = 0; }
  B.sits = sat;
  const N = { ...REST, s: null, own: NONE, u: 0, gr: lerp(OPEN, 0, sat), gl: lerp(OPEN, 0, sat), wo: lerp(1, 0.03, ramp(0.5, 1.7, u)), wu: lerp(0.7, 0.04, ramp(0.4, 1.4, u)), wf: lerp(-0.3, 0, sat) };
  p.head.rotation.x -= 0.4 * (1 - sat);
  gapes(p.jaw);
  p.tongue.position.z = (TONGUE[2] - 4.4 * sat) * U;
  p.tongue.rotation.set(0.05, 0, 0);
  p.pupils.position.set(0, EYES[1] * U, (EYES[2] + 0.02) * U);
  p.pupils.scale.set(1, 1, 1);
  p.lids.rotation.x = lerp(LIDS.open, LIDS.shut, ramp(...DONE.shuts, u));
  [p.earL, p.earR].forEach((o, i) => { o.rotation.z += (i ? -1 : 1) * 0.3 * (1 - sat); });
  lights(m.model.fire, (B.eyes || 0.8) * (1 - 0.94 * ramp(DONE.shuts[0] - 0.2, DONE.shuts[1] + 0.2, u)));
  if (u < DONE.parts) hangs(m, dt, C, N);
  else rolls(m, u);
  paws(m, C, N);
  hangCloth(m, dt);
  wags(m, dt, C, N, sat);
  spreads(m, dt, C, N, 0);
  slips(m, u);
  B.ran = 9;
  B.dry += dt;
  if (B.dry < 0.2) B.dry = 0.2;
  dries(m);
  roosts(m, t, u);
}
/** The bell: down on its lip, over, and round it goes, less and less. */
export const rollOf = (u) => { const s = max(0, u); return 1.5 * (1 - Math.exp(-1.5 * s)) + 0.5 * sin(5.2 * s) * Math.exp(-1.25 * s); };
function rolls(m, u) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const o = p.bell;
  const A = (B.chain ||= (() => { on(m, p.body, _a, ...RING); return { at: _a.clone(), q: o.quaternion.clone(), way: atan2(placeOf(p.body, root, _m).elements[8], _m.elements[10]) }; })());
  const s = u - DONE.parts;
  const high = A.at.y - 18.6 * U;
  const falls = Math.sqrt((2 * max(0, high)) / (120 * U));
  const f = clamp(s / max(0.01, falls), 0, 1);
  const over = smooth(clamp((s - falls) / 0.34, 0, 1));
  const r = rollOf(s - falls - 0.2);
  const pitch = lerp(0, PI / 2 + LIE, over) + 0.1 * sin(PI * clamp((s - falls - 0.34) / 0.2, 0, 1));
  // It stands on the edge of itself as it goes over.
  const y = max(LONG * cos(pitch - EDGE), LAID);
  o.position.set(A.at.x + 5 * U * over, max(A.at.y - 60 * U * (f * falls) ** 2, 0) * (f < 1 ? 1 : 0) + (f < 1 ? 0 : y * U), A.at.z + 9 * U * over);
  if (f < 1) o.position.y = max(o.position.y, lerp(LONG, -BELL.lip, f) * U);
  o.quaternion.slerpQuaternions(A.q, _q.setFromEuler(_e.set(-pitch, A.way + 0.2 + r * 0.7, 0, 'YXZ')), f);
  // Rolling, it turns about its own length by as much as its lip has gone.
  o.quaternion.multiply(_r.setFromAxisAngle(UP_Y, -r * 0.7 * 2.4 * over));
  p.clapper.rotation.set(lerp(0, 0.36, over) * cos(r * 1.7), 0, 0.36 * over * sin(r * 1.7));
}
/** The slates, one after another: off, and on to the floor. */
function slips(m, u) {
  const { slates: S } = m.model.parts;
  const B = bodyOf(m);
  const n = LOOSE.length * 2;
  const went = (B.went ||= []);
  for (let i = 0; i < n; i++) {
    const when = lerp(...DONE.slates, turnOf(i));
    if (u < when) _o.copy(slateAt(m, i));
    else {
      const A = (went[i] ||= (() => { const M = slateAt(m, i); const [at, q] = [new Vector3(), new Quaternion()]; M.decompose(at, q, _s); return { at, q, to: new Quaternion().setFromEuler(new Euler(PI / 2, i * 2.4, 0, 'YXZ')) }; })());
      const s = u - when;
      const lies = (0.5 + 0.24 * (i % 4)) * U;
      const falls = Math.sqrt((2 * max(0, A.at.y - lies)) / (100 * U));
      const f = clamp(s / max(0.01, falls), 0, 1);
      _t.copy(A.at);
      _t.y = max(lies, A.at.y - 50 * U * s * s);
      _t.x += ((i % 5) - 2) * 1.6 * U * f;
      _t.z += (((i * 3) % 5) - 2.4) * 1.6 * U * f;
      // It does not lie in the floor for having come down on a corner.
      _q.slerpQuaternions(A.q, A.to, smooth(f));
      if (f < 1) _t.y = max(_t.y, lies + 5.4 * U * (1 - smooth(f)));
      _o.compose(_t, _q, ONE);
    }
    for (const o of S) o.setMatrixAt(i, _o);
  }
  for (const o of S) o.instanceMatrix.needsUpdate = true;
}
function dries(m) {
  for (const o of m.model.parts.drops) { for (let i = 0; i < DROPS; i++) o.setMatrixAt(i, NOWHERE); o.instanceMatrix.needsUpdate = true; }
}
/** The pigeon is off at the first of it; and when it is quiet, comes back. */
function roosts(m, t, u) {
  const { parts: p, root } = m.model;
  const [away, back] = [ramp(0.05, 1, u), ramp(...DONE.home, u)];
  const far = away * (1 - back);
  const o = p.bird;
  o.visible = far < 0.97;
  // It comes down in the nest.
  wayAt(0, o.position).lerp(units(_w, NEST[0] - 0.4, NEST[1] + 1.4, NEST[2]), back);
  flies(p, t, clamp(far * 6, 0, 1), 0);
  o.position.add(units(_v, (back > 0 ? 40 : -44) * far, 54 * far + 4 * sin(PI * far), (back > 0 ? 26 : -30) * far));
  o.rotation.set(0, back > 0 ? lerp(-2.2, 0.5, ramp(0.7, 1, back)) : -2.2, 0);
  p.egg.position.copy(on(m, p.head, _a, NEST[0] + EGG[0], NEST[1] + EGG[1], NEST[2] + EGG[2]));
  p.egg.quaternion.setFromRotationMatrix(_m.extractRotation(placeOf(p.head, root, _n)));
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: NOCT_BONES, burns: true, fists: true, jaw: JAW, toes: TOES, kind: NOCTHARYX_KIND, held: null,
  gait: { stride: 0.92, lift: 0.17, swing: 0.6, wide: 0.03, round: 0.6, hang: 0.2 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.hip.rotation.order = 'YXZ';
    p.tongue = hang(p.jaw, TONGUE, 'tongue');
    p.lids = hang(p.head, LID, 'lids');
    p.pupils = hang(p.head, [0, EYES[1], EYES[2]], 'pupils');
    p.wings = [];
    for (const [k, s] of SIDES) {
      p[`ear${k}`] = hang(p.head, [EAR[0] * s, EAR[1], EAR[2]], `ear${k}`);
      p[`claws${k}`] = hang(p[`hand${k}`], FINGER, `claws${k}`);
      const arm = hang(p.body, [WING.at[0] * s, WING.at[1], WING.at[2]], `wingArm${k}`);
      const fore = hang(arm, [WING.bend[0] * s, WING.bend[1], 0], `wingFore${k}`);
      const fingers = WING.fingers.map((_, i) => hang(fore, [WING.wrist[0] * s, WING.wrist[1], (i - 1) * -0.95], `finger${i}${k}`));
      for (const o of [arm, fore, ...fingers]) o.rotation.order = 'YZX';
      p.wings.push({ side: s, arm, fore, fingers });
    }
    p.tail = [];
    TAIL.forEach((_, i) => p.tail.push(hang(i ? p.tail[i - 1] : p.hip, i ? [0, -TAIL[i - 1], 0] : TAIL_AT, `tail${i}`)));
    p.bell = hang(root, [RING[0], RING[1] + H, RING[2]], 'bell');
    p.clapper = hang(p.bell, [0, BELL.clapper, 0], 'clapper');
    p.egg = hang(root, [0, H + 30, 0], 'egg');
    p.bird = hang(p.head, WAY[0], 'bird');
    p.birdWings = SIDES.map(([k, s]) => hang(p.bird, [1.7 * s, 4.4, 0.8], `birdWing${k}`));
    for (const o of p.birdWings) o.rotation.order = 'YZX';
    // It fights with its hands: the ribbon behind a stroke comes off its claws (src/entities/strikeFx.js).
    p.strikers = [p.clawsR, p.clawsL].map((node) => ({ node, kind: 'claw' }));
  },
};
export function buildNoctharyx() {
  const form = noctharyxForm();
  const model = buildMan(form, LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  model.walk.busy = /wind|talons|belldive|toll|stonegale|masonry|recover|stagger/;
  // When it is off the floor is seen to here (`lands`): it is down again before that blow is over.
  model.walk.air = /(?!)/;
  // On its heels, its knees are out to either side, further than a man's go.
  for (const L of model.walk.legs) L.wide = 1.45;
  p.bust = p.head;
  p.bustYaw = 0.46;
  p.bustRoom = 0.86;
  p.slates = many(root, form, 'slate', model.mat, model.fire, LOOSE.length * 2);
  p.drops = many(root, form, 'drop', model.mat, model.fire, DROPS);
  const quiet = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(quiet, 0.05, { t: 0 });
  return model;
}
