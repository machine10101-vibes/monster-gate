import { Group, Matrix4, Quaternion, Vector3 } from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../data/grandBosses.js';
import { after, bendy, ripple, rippling } from '../adrift.js';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { specialKeys } from '../bossSpecials.js';
import { clock } from '../elfRig.js';
import { poseFighter } from '../fighterMoves.js';
import { layHand, placed } from '../handTo.js';
import { buildMan, drift, poseMan, stance } from '../man.js';
import { many } from '../manyLegs.js';
import { mix } from '../tornBlock.js';
import { UPRIGHT, bothHands } from './bothHands.js';
import { along } from './fighterBody.js';
import { carriedOn, landsAt } from './leap.js';
import { place } from './longbow.js';
import { LANDS, NIGHT, SWALLOWS } from './specials/undyinglord.js';
import { BAT, BLADE, CROWN, CUP, GORE, HEART, JAW, LORD_BONES, LORD_U, MANE, TABARD, TASSET, folds, sangraveForm } from './sangraveForm.js';

/**
 * How Lord Vorkhail Sangrave, the Undying, goes about it (his body is src/entities/grand/sangraveForm.js; what he does to the hall is
 * src/entities/grand/bosses/undyinglord.js).
 *
 * He has kept his manners, and he is never in a hurry. The cloak is his two wings: folded it hangs to the floor and comes after him, he can draw it round himself, and he can
 * open it. There are always one or two out and about round him, and they go in under it when he means to do something. The glass in his breast beats twice and rests; it is not his own.
 *
 * Left alone he has something brought him in a cup, and it is not what it was, and he pours it away; one of them comes to his finger with the news; the heart stops, and he raps on it,
 * and it goes; and he bows to the chair on his left, and waits to be answered. Struck down he goes on one knee behind his sword. The cloak shuts, and he did not do that; and
 * when it is let fall there is nobody in it. They go up into the roof, all of them, and there is his sword, standing in the floor.
 */
const { abs, cos, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
const U = LORD_U;
const B0 = LORD_BONES;
const HIP = B0.hip;
const KIT = GRAND_KITS.undyinglord.kit;
/** The mist: World 1 brings him along behind it, and he is there before that. */
const DRIFTS = { boss: GRAND_BOSSES.undyinglord, kit: GRAND_KITS.undyinglord, skill: GRAND_BOSSES.undyinglord.skills.throughmist };
/** How far down the hall it takes him, in metres of it. */
export const steps = (m) => landsAt(m, DRIFTS);
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

/**
 * Where each of his hands is stands in what are the channels of that arm: rx, ry, rz (and lx, ly, lz) in tens of units from his hips; and how the sword points: rb 0 level before him and
 * less than that up, ra how far round to his right, rr how it is turned about its own length. sp, sy, sr are the same for the fingers of his left (sr 0: the palm of it down); `two`: that has hold of the sword as well.
 */
const CALM = stance({ lean: -0.05, twist: 0.1, turn: 0.06, roll: 0, side: 0.01, crouch: 0.006, rx: 1.36, ry: 0.1, rz: 0.72, rb: -1.86, ra: -0.36, rr: 0.1, lx: -0.42, ly: 0.36, lz: 0.86, sp: 0.16, sy: 1.1, sr: 0.7, two: 0, z0: 0.06, z1: -0.05, x1: 0.02, hx: 0.02, hy: -0.1 });
const UP = stance({ lean: 0.06, twist: 0.22, turn: 0.16, roll: 0, side: 0, crouch: 0.05, rx: 1.02, ry: 0.52, rz: 1.2, rb: -0.62, ra: -0.32, rr: 0.5, lx: -1.24, ly: 0.96, lz: 1.12, sp: -0.7, sy: 0.12, sr: 0.5, z0: 0.4, z1: -0.46, x0: -0.02, x1: 0.05, hx: 0.04, hy: 0 }, CALM);
const HIT = stance({ lean: -0.26, twist: 0.4, roll: 0.06, crouch: 0.1, rx: 1.5, ry: 0.9, rz: 0.6, rb: -1.05, ra: 0.8, lx: -0.2, ly: 0.86, lz: 1, sp: -0.1, sy: 1.2, sr: 1.3, z0: 0.12, z1: -0.3, hx: -0.24, hz: 0.14, jaw: 0.6 }, UP);

/** The blade up before his face; the foot goes back; and he bows to them, and it reaches a long way. */
const SALUTES = stance({ lean: -0.08, twist: 0, turn: 0, crouch: 0, rx: 0.16, ry: 0.72, rz: 1.24, rb: UPRIGHT, ra: 0, rr: 0, lx: -0.8, ly: 0.14, lz: -0.7, sp: 0.5, sy: 1.6, sr: 0, x0: -0.01, z0: 0.02, x1: 0.01, z1: 0, hx: 0.1 }, UP);
/** (By way of his shoulder, and not of his knee.) */
const CARRIES = stance({ lean: -0.04, twist: 0.4, turn: 0.16, crouch: 0.06, rx: 1.3, ry: 1.2, rz: 0.6, rb: -1, ra: 1.1, rr: 0, lx: -0.6, ly: 0.6, lz: 0.4, sp: 0.1, sy: 1, sr: 0.3, z0: 0.14, z1: -0.14, hx: 0.04 }, UP);
const DRAWS = stance({ lean: 0.02, twist: 0.95, turn: 0.4, roll: -0.05, crouch: 0.16, fwd: -0.05, rx: 1.5, ry: 1.05, rz: -0.7, rb: -0.24, ra: 2.2, rr: 0, lx: -0.2, ly: 1.1, lz: 1.5, sp: -0.2, sy: 0.4, sr: 0.5, z0: 0.3, z1: -0.34, hx: 0 }, UP);
const SWEEPS = stance({ lean: 0.42, twist: -0.1, turn: -0.06, crouch: 0.24, fwd: 0.08, rx: 0.8, ry: 0.4, rz: 2.2, rb: 0.03, ra: 0.12, rr: 0, lx: -1.5, ly: 0.9, lz: -0.2, sp: 0, sy: -1, sr: 0, z0: 0.46, z1: -0.42, hx: -0.04 }, UP);
const BOWS = stance({ lean: 0.78, twist: -0.6, turn: -0.24, crouch: 0.3, fwd: 0.1, rx: -0.9, ry: 0.5, rz: 1.7, rb: -0.03, ra: -1.5, rr: 0, lx: -1.7, ly: 1.4, lz: -1.1, sp: -0.4, sy: -2.2, sr: 0, z0: 0.48, z1: -0.46, hx: 0.16, hy: -0.1 }, SWEEPS);
const BOWED = stance({ lean: 0.92, twist: -0.66, crouch: 0.32, rx: -1, ry: 0.4, rz: 1.5, ra: -1.62, hx: 0.42 }, BOWS);
/** The cloak across his face; and down; and there is nobody there. Then there is, and it is through them. */
const DRAPES = stance({ lean: 0.12, twist: 0.4, turn: 0.2, roll: 0.05, crouch: 0.1, rx: 1.1, ry: 0.6, rz: 0.7, rb: -1.36, ra: 1.1, lx: 0.24, ly: 1.62, lz: 0.96, sp: -0.2, sy: 1.5, sr: 1.4, z0: 0.12, z1: -0.16, hx: 0.12, hy: -0.4 }, UP);
const SINKS = stance({ lean: 0.4, twist: 0.5, crouch: 0.34, fwd: -0.04, rx: 1.4, ry: 1.02, rz: 0.72, hx: 0.5 }, DRAPES);
const NOCKS = stance({ lean: 0.1, twist: 0.8, turn: 0.46, crouch: 0.24, rx: 1.2, ry: 1.1, rz: -0.6, rb: -0.05, ra: 0, rr: PI / 2, lx: -1.1, ly: 1.5, lz: 1.3, sp: -0.2, sy: -0.3, sr: 0.3, z0: 0.3, z1: -0.34, hx: 0 }, UP);
const THRUSTS = stance({ lean: 0.5, twist: -0.62, turn: -0.4, crouch: 0.26, fwd: -0.12, rx: 0.5, ry: 1, rz: 2.8, rb: 0, ra: 0, rr: PI / 2, lx: -2.1, ly: 1.7, lz: -0.3, sp: -0.4, sy: -1.6, sr: 0, z0: -0.52, z1: 0.52, x1: 0, hx: -0.2 }, UP);
/** The table, if you please; and all of him goes up on his toes behind the sword; and comes down with it. */
const BIDS = stance({ lean: -0.08, twist: 0.3, turn: 0.1, crouch: 0.02, rx: 1.6, ry: 0.4, rz: 0.4, rb: -0.95, ra: 1.1, lx: -0.5, ly: 0.3, lz: 1.9, sp: -0.3, sy: 0, sr: PI, z0: 0.16, z1: -0.16, hx: 0.12 }, UP);
const LIFTS = stance({ ly: 1.5, sp: -0.7, lean: -0.14, hx: -0.02 }, BIDS);
const RAISES = stance({ lean: -0.26, twist: 0.12, turn: 0.06, crouch: 0, fwd: -0.04, rx: 0.36, ry: 2.96, rz: 0.36, rb: -2.2, ra: 0, rr: PI / 2, two: 1, z0: 0.3, z1: -0.28, hx: -0.2, jaw: 0.4 }, UP);
const TOWERS = stance({ lean: -0.36, crouch: -0.04, ry: 3.1, rz: 0.1, rb: -2.46, hx: -0.3, jaw: 0.7 }, RAISES);
const SPLITS = stance({ lean: 0.62, twist: -0.06, turn: 0, crouch: 0.27, fwd: 0.12, rx: 0.2, ry: 0.5, rz: 2.24, rb: 0.3, ra: 0, rr: PI / 2, two: 1, z0: 0.46, z1: -0.4, hx: -0.16, jaw: 1 }, UP);
const SPLIT = stance({ lean: 0.72, crouch: 0.32, ry: 0.42, rz: 2.1, rb: 0.34, jaw: 0.3 }, SPLITS);
/** Something in there wants to be let out; and it is. */
const HOLDSIN = stance({ lean: 0.24, twist: 0, turn: 0, crouch: 0.14, rx: 1.2, ry: 0.8, rz: 0.72, rb: -1.3, ra: 1.2, lx: 0.3, ly: 1.02, lz: 0.96, sp: -0.4, sy: 1.5, sr: 1.4, x0: -0.02, z0: 0.05, x1: 0.02, z1: -0.05, hx: 0.36 }, UP);
const CROUCHES = stance({ lean: 0.56, crouch: 0.32, rx: 1.46, ry: 1.1, rz: 0.9, rb: -1.2, hx: 0.6 }, HOLDSIN);
const OPENS = stance({ lean: -0.3, twist: 0, turn: 0, crouch: 0.06, fwd: 0.03, rx: 2.2, ry: 1.9, rz: 0.4, rb: -0.62, ra: 1.1, rr: 0, lx: -2.2, ly: 1.9, lz: 0.5, sp: -0.7, sy: -0.9, sr: 0.5, x0: -0.08, z0: 0.06, x1: 0.08, z1: -0.06, hx: -0.44, jaw: 1 }, UP);
const OPENED = stance({ lean: -0.38, crouch: 0.1, ry: 2.2, ly: 2.2, hx: -0.54 }, OPENS);
/** To the house; and he does drink it. */
const PRESENTS = stance({ lean: 0.04, twist: -0.1, turn: 0, crouch: 0.03, rx: 1.5, ry: 0.3, rz: 0.3, rb: -1, ra: 1.1, lx: -0.5, ly: 0.8, lz: 1.6, z0: 0.12, z1: -0.12, hx: 0.12 }, UP);
const TOASTS = stance({ lean: -0.16, twist: -0.24, crouch: -0.02, rx: 1.7, ry: 0.4, rz: 0.1, lx: -0.9, ly: 2.9, lz: 1, hx: -0.36, hy: -0.12 }, PRESENTS);
const DRINKS = stance({ lean: -0.36, twist: 0.06, crouch: 0.08, fwd: -0.04, rx: 2, ry: 1, rz: -0.1, rb: -0.7, ra: 1.5, lx: -0.2, ly: 1.7, lz: 1.1, hx: -0.4, jaw: 0.5 }, PRESENTS);
const DRAINS = stance({ lean: -0.46, hx: -0.56, crouch: 0.1 }, DRINKS);
const LOWERS = stance({ lean: 0.1, twist: 0.2, crouch: 0.05, lx: -1.2, ly: 0.7, lz: 1.1, hx: 0.14 }, PRESENTS);
/** The night: shut up in it, and out of the top of it, and down behind the point of his sword. */
const OVER = stance({ lean: -0.14, twist: 0, turn: 0, crouch: 0.06, rx: -0.1, ry: 2.7, rz: 1.4, rb: PI / 2, ra: 0, rr: 0, two: 1, x0: -0.02, z0: 0.16, x1: 0.02, z1: -0.24, u0: 0.24, u1: 0.12, hx: 0.24, jaw: 1 }, UP);
const KNEELS = stance({ lean: 0.3, twist: 0, turn: 0, crouch: 0.46, fwd: -0.04, rx: -0.1, ry: 2.2, rz: 1.7, rb: PI / 2, ra: 0, rr: 0, two: 1, x0: -0.04, z0: 0.34, x1: 0.02, z1: -0.34, hx: 0.24, jaw: 0.4 }, UP);
const KNEELT = stance({ lean: 0.4, crouch: 0.48, hx: 0.44, jaw: 0 }, KNEELS);

/**
 * What a stance has no channel for. `open`: his cloak, 0 as it hangs, 1 as wide as it goes, -1 shut round him; `cups`: how much of the cup there is in his left hand; `sips`: it is at his mouth; `tip`: and tipped;
 * `housed`: those that go about with him are in under it; `plant`: the sword is in the floor; `gone`: he is not there; `quake`: how it shakes; `cupped`: his wings are bent forward round what is before him
 */
const REST = { open: 0, cups: 0, sips: 0, tip: 0, housed: 0, plant: 0, gone: 0, quake: 0, cupped: 0 };
/** Between these he is not in the hall, or not as himself, as the mist carries him down it. */
export const MIST = [0.05, 0.4];
/** (And in his great one: src/entities/grand/specials/undyinglord.js.) */
export { LANDS, NIGHT };
export const MOVES = {
  courtesy: {
    wind: 0.9,
    rows: [[-0.9, null], [-0.62, SALUTES], [-0.42, SALUTES], [-0.27, CARRIES], [-0.12, DRAWS], [0, SWEEPS, 'in'], [0.12, BOWS, 'out'], [0.24, BOWED], [0.5, BOWED], [1, null]],
    more: [[-0.9, null], [-0.6, { open: 0 }], [-0.4, { open: 0 }], [-0.13, { open: 0.3 }], [0, { open: 0.8 }, 'in'], [0.14, { open: 0.95 }], [0.5, { open: 0.7 }], [1, null]],
  },
  throughmist: {
    wind: 0.95,
    rows: [[-0.95, null], [-0.52, DRAPES], [-0.12, DRAPES], [0, SINKS, 'in'], [0.05, SINKS], [0.24, NOCKS], [0.4, NOCKS], [0.5, THRUSTS, 'in'], [0.86, THRUSTS], [1.35, null]],
    more: [[-0.95, null], [-0.5, { open: -1, housed: 1 }], [0.05, { open: -1.05, housed: 1 }], [0.24, { open: 0.2, housed: 1 }], [0.4, { open: 0.3, housed: 1 }], [0.52, { open: 0.45, housed: 1 }, 'in'], [0.86, { open: 0.45, housed: 1 }], [1.35, null]],
  },
  longtable: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.96, BIDS], [-0.72, LIFTS], [-0.38, RAISES], [-0.12, TOWERS], [0, SPLITS, 'in'], [0.1, SPLIT, 'out'], [0.6, SPLIT], [1.3, null]],
    more: [[-1.2, null], [-0.72, { open: 0.4 }], [-0.38, { open: 0.8 }], [-0.12, { open: 1 }], [0, { open: 1, cupped: 0.5 }, 'in'], [0.6, { open: 0.7, cupped: 0.2 }], [1.3, null]],
  },
  letthemout: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.74, HOLDSIN], [-0.2, CROUCHES], [-0.1, CROUCHES], [0.03, OPENS, 'in'], [0.16, OPENED, 'out'], [0.72, OPENS], [1.45, null]],
    more: [[-1.2, null], [-0.74, { open: -1, housed: 1 }], [-0.4, { open: -1, housed: 1, quake: 0.3 }], [-0.05, { open: -1.05, housed: 1, quake: 1 }], [0.04, { open: 1.05, housed: 1, cupped: -0.2 }, 'in'], [0.16, { open: 1.12, housed: 1, cupped: -0.3 }], [0.72, { open: 1, housed: 1 }], [1.45, null]],
  },
  drink: {
    wind: 1.3,
    rows: [[-1.3, null], [-0.92, PRESENTS], [-0.42, TOASTS], [-0.14, TOASTS], [0, DRINKS, 'in'], [0.5, DRAINS], [0.82, LOWERS], [1.45, null]],
    more: [[-1.3, null], [-1.14, { cups: 0 }], [-0.96, { cups: 1, open: 0.3 }], [-0.42, { cups: 1, open: 0.7 }], [-0.14, { cups: 1, open: 0.8 }], [0, { cups: 1, sips: 1, tip: 0.9, open: 1 }, 'in'], [0.5, { cups: 1, sips: 1, tip: 1.35, open: 1.05 }], [0.78, { cups: 1, sips: 0, tip: 0, open: 0.5 }], [1, { cups: 1 }], [1.12, { cups: 0 }], [1.45, null]],
  },
};
/** The Night Swallows (src/data/bossSpecials.js), by the seconds of its strike. */
Object.assign(SWALLOWS, {
  rows: [[-1.2, null], [-0.6, HOLDSIN], [-0.06, CROUCHES], [0.1, CROUCHES], [0.86, OVER], [1.06, OVER], [LANDS, KNEELS, 'in'], [1.38, KNEELT], [1.5, KNEELT], [1.9, null]],
  more: [[-1.2, null], [-0.6, { open: -1, housed: 1 }], [0.1, { open: -1.05, housed: 1 }], [0.86, { open: 1.1, housed: 1 }], [1.1, { open: 1.15, housed: 1 }], [LANDS, { open: 0.9, housed: 1, plant: 1 }, 'in'], [1.38, { open: 0.8, housed: 1, plant: 1 }], [1.5, { open: 0.7, plant: 1 }], [1.62, { open: 0.5 }], [1.9, null]],
});
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to himself, by how far into it he is, 0 to 1 ------------------------------------------------------------ */

/** It is in under his cloak; round and round; he has the nose for it; no; and what there was of it goes on the floor. */
export const CUPS = { takes: [0.06, 0.17], out: [0.18, 0.28], swirls: [0.29, 0.44], sniffs: [0.45, 0.5, 0.56, 0.6], side: [0.62, 0.69], pours: [0.7, 0.8], home: [0.83, 0.92], lets: [0.92, 0.98] };
/** His finger; it comes; what is it? He sees; and it goes once about his head, and in. */
export const NEWS = { lifts: [0.07, 0.18], comes: [0.12, 0.29], hangs: [0.29, 0.66], asks: [0.36, 0.44, 0.58, 0.64], goes: [0.66, 0.9], lowers: [0.72, 0.84] };
/** It has stopped; three raps on the glass; is there anybody? There it goes. */
export const STOPS = { at: 0.18, looks: [0.22, 0.29], reaches: [0.28, 0.35], raps: [0.38, 0.44, 0.5], listens: [0.54, 0.59, 0.65, 0.69], again: 0.67, lets: [0.75, 0.87] };
/** After you; he waits; and he goes on waiting; and that is that. */
export const ASKS = { bows: [0.08, 0.24], rises: [0.4, 0.5], waits: [0.48, 0.74], lets: [0.8, 0.92] };
const cupping = (u) => within(CUPS.takes[0], CUPS.takes[1], ...CUPS.lets)(u);
const cupOut = (u) => within(...CUPS.out, ...CUPS.home)(u);
const sniffs = within(...CUPS.sniffs);
const aside = within(...CUPS.side, CUPS.pours[1] + 0.01, CUPS.home[0] + 0.03);
const pours = within(CUPS.pours[0], CUPS.pours[0] + 0.03, CUPS.pours[1] - 0.02, CUPS.pours[1] + 0.02);
const lifted = within(...NEWS.lifts, ...NEWS.lowers);
const asksIt = within(...NEWS.asks);
const looks = within(STOPS.looks[0], STOPS.looks[1], STOPS.lets[0], STOPS.lets[1]);
const atGlass = within(STOPS.reaches[0], STOPS.reaches[1], STOPS.lets[0], STOPS.lets[1]);
const hears = within(...STOPS.listens);
const raps = (u) => STOPS.raps.reduce((k, at) => max(k, 1 - min(1, abs(u - at) / 0.022)), 0);
const bowsTo = within(ASKS.bows[0], ASKS.bows[1], ...ASKS.rises);
const offers = within(ASKS.bows[0], ASKS.bows[1], ...ASKS.lets);
const waits = within(ASKS.waits[0], ASKS.waits[0] + 0.08, ASKS.waits[1], ASKS.waits[1] + 0.06);

export const LORD_KIND = {
  calm: CALM, up: UP,
  poses: { SALUTES, CARRIES, DRAWS, SWEEPS, BOWS, BOWED, DRAPES, SINKS, NOCKS, THRUSTS, BIDS, LIFTS, RAISES, TOWERS, SPLITS, SPLIT, HOLDSIN, CROUCHES, OPENS, OPENED, PRESENTS, TOASTS, DRINKS, DRAINS, LOWERS, OVER, KNEELS, KNEELT, HIT },
  run: { lean: 0.26, twist: 0.12, turn: 0.06, crouch: 0.05, rx: 1.3, ry: 0.34, rz: 0.5, rb: -0.86, ra: 0.5, lx: -1.24, ly: 0.36, lz: -0.3, sp: 0.5, sy: -0.4 },
  habits: [
    ({ into: u }) => { const [k, n, a] = [cupOut(u), sniffs(u), aside(u)]; return { hx: 0.02 + 0.2 * k * (1 - a) - 0.3 * ramp(0.57, 0.6, u) * (1 - ramp(0.62, 0.68, u)) + 0.16 * a, hy: -0.1 - 0.12 * k * (1 - a) - 0.44 * a, hz: 0.1 * n, lean: -0.05 + 0.1 * n, twist: 0.1 - 0.26 * a, roll: 0.03 * a }; },
    ({ into: u }) => { const [k, a] = [lifted(u), asksIt(u)]; return { hx: 0.02 - 0.12 * k + 0.1 * a, hy: -0.1 - 0.3 * k, hz: -0.16 * a, lean: -0.05 + 0.06 * a, twist: 0.1 - 0.16 * k, jaw: a * 0.6 * max(0, sin(u * 130)) * within(0.38, 0.4, 0.48, 0.5)(u) }; },
    ({ into: u }) => { const [k, l] = [looks(u), hears(u)]; return { hx: 0.02 + 0.56 * k * (1 - l) - 0.06 * l, hy: -0.1 + 0.1 * k + 0.34 * l, hz: 0.24 * l, lean: -0.05 + 0.08 * k, twist: 0.1 - 0.08 * k }; },
    ({ into: u }) => { const [k, w] = [bowsTo(u), waits(u)]; return { lean: -0.05 + 0.6 * k, tip: 0.1 * k, twist: 0.1 - 0.3 * w, turn: 0.06 - 0.1 * w, crouch: 0.006 + 0.07 * k, hx: 0.02 + 0.22 * k + 0.04 * w, hy: -0.1 - 0.4 * w, hz: 0.16 * w * (1 - ramp(0.68, 0.72, u)), z0: 0.06 + 0.1 * k, z1: -0.05 - 0.13 * k, rx: 1.36 - 0.2 * k, ry: 0.1 + 0.2 * k, rz: 0.72 + 0.7 * k, rb: -1.86 + 0.3 * k }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, [UP, UP, { hold: overAt(o), back: 0 }]])),
  stagger: HIT,
  beat: { breaths: 0.55, every: 9.4, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const O = s != null ? MOVES[blow] : null;
    const c = m.special && !m.special.broken ? m.special : null;
    const up = smooth(clamp(m.man?.up || 0, 0, 1));
    const rest = { ...REST, open: 0.02 + 0.2 * up + (m.raging ? 0.16 : 0) + 0.12 * C.pace };
    let N = rest;
    if (c) {
      const [a, b, k] = specialKeys(m, SWALLOWS.more);
      N = { ...rest, ...a };
      const to = { ...rest, ...b };
      for (const q in N) N[q] += (to[q] - N[q]) * k;
      N.gone = c.s > NIGHT[0] && c.s < NIGHT[1] ? 1 : 0;
    } else if (O) {
      N = along(O.more, rest, s, wind, O.wind);
      N.gone = blow === 'throughmist' && s > MIST[0] && s < MIST[1] ? 1 : 0;
    }
    // (Its windup may be shorter in a rage: what is written for before the landing is squeezed as his poses are.)
    his(m, dt, C, { ...N, s: c ? c.s : O && s < 0 ? (s * O.wind) / wind : s, blow: c ? 'nightswallow' : O ? blow : null, own: O || c || m.state === 'stagger' ? NONE : habitsOf(m), u: C.into ?? 0, up });
  },
  fall: { gone: 5 },
};
const NONE = [0, 0, 0, 0];
/** How far he has gone over to each of his habits, 0 to 1. */
const habitsOf = (m) => LORD_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
/** `alone`: he is having his picture taken, and there are none of them before his face. */
const fresh = () => ({ on: {}, out: 0, still: 0, lit: 1, flown: 0, ahead: 0, alone: false });
export const bodyOf = (m) => (m.sangrave ||= fresh());

/* ------------------------------------------------------------ places and ways ------------------------------------------------------------ */

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _d = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _e = new Vector3();
const _o = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _t = new Quaternion();
const _u = new Quaternion();
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const ONE = new Vector3(1, 1, 1);
const NOT = new Quaternion();
/** Where a piece goes that is not to be seen. */
const AWAY = new Matrix4().compose(new Vector3(0, 30 * U, 0), new Quaternion(), new Vector3(1e-4, 1e-4, 1e-4));
const units = (v, x, y, z) => v.set(x * U, y * U, z * U);
const sizeOf = (m) => m.baseScale || 1;
/** How high the floor is for what hangs on the model: his knees give as he goes. */
const groundOf = (m) => max(0, -(m.model.root.position.y || 0)) + (m.model.walk?.drop || 0) / sizeOf(m);
const { shoulder, sways, grips, nearer } = bothHands(U, B0);
/** How a thing that is made along y is turned to point `pitch` (0 level, less than that up) and `yaw` round to his right. */
const pointing = (q, pitch, yaw, roll) => q.setFromAxisAngle(Y, yaw).multiply(_r.setFromAxisAngle(X, pitch - UPRIGHT)).multiply(_r.setFromAxisAngle(Y, roll));
/** A place in the hall, as it is from him. */
function fromHall(m, v) {
  const yaw = m.vyaw ?? m.yaw;
  const [x, y, z] = [v.x - m.x, v.y - m.y, v.z - m.z];
  const by = 1 / sizeOf(m);
  return v.set((x * cos(yaw) - z * sin(yaw)) * by, y * by + groundOf(m), (x * sin(yaw) + z * cos(yaw)) * by);
}
/** Where a blow of his was laid out from. */
const laidFrom = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.vyaw ?? m.yaw };

/* ------------------------------------------------------------ Sangrave, and what else is in his hands ------------------------------------------------------------ */

const _mid = new Vector3();
/** He is where the mist has set him down, ahead of where World 1 has him yet; and his feet do not come after him over the floor. */
function comesOut(m, N) {
  const { fighter: F, walk: W } = m.model;
  const B = bodyOf(m);
  const part = N.blow === 'throughmist' && N.s > MIST[0] ? smooth(ramp(MIST[0], 0.24, N.s)) : 0;
  B.ahead = part > 0 ? carriedOn(m, DRIFTS, part, N.s) / sizeOf(m) : 0;
  F.base.position.z += B.ahead;
  for (const L of W.legs) L.held = part > 0 && N.gone ? 1 : 0;
}
/** In under his cloak, on the left of him; before his face; under his nose; and out to the side of him. */
const INSIDE = [-9, 2, -2];
const BEFORE = [-6.4, 10.6, 15];
const NOSE = [-1.4, -2.6, 8.8];
const BESIDE = [-17.6, 6, 9];
/** Where his finger is held up for it; and it hangs from there. */
const PERCH = [-15, 25.6, 13];
function wields(m, dt, C, N) {
  const { fighter: F, parts: p } = m.model;
  const { sp } = m.fighting;
  const T = clock(m);
  const ground = groundOf(m);
  const mid = _mid.set(F.at.x + sp.side * F.H, F.at.y - sp.crouch * F.H, F.at.z + sp.fwd * F.H + (bodyOf(m).ahead || 0)).add(sways(m, _w));
  const go = N.s == null ? C.pace : 0;
  const hurt = clamp(C.hk || 0, 0, 1);
  const { pole } = p;
  pole.position.copy(mid).add(units(_w, sp.rx * 10, sp.ry * 10 + 0.5 * sin(C.a * 2) * go, sp.rz * 10));
  pointing(pole.quaternion, sp.rb - 0.4 * hurt + 0.03 * sin(T * 1.1) * (1 - go) + 0.04 * go * sin(C.a * 2), sp.ra + 0.3 * hurt, sp.rr);
  const two = smooth(clamp(sp.two, 0, 1));
  nearer(m, [['R', 0, 1], ['L', BLADE.left, two]], true);
  if (N.plant > 0) pole.position.y = lerp(pole.position.y, ground + (BLADE.tip - 9) * U, smooth(clamp(N.plant, 0, 1)));
  else {
    // It does not go into the floor unless he means it to.
    const up = _a.set(0, 1, 0).applyQuaternion(pole.quaternion).y;
    const low = min(up * BLADE.tip, up * BLADE.foot) * U - 1.6 * U + pole.position.y;
    if (low < ground + 0.02) pole.position.y += ground + 0.02 - low;
  }
  return two;
}

/** His left hand put at `at` in the model, with its fingers along `dir` and its palm to `palm`: `w` of the way. */
const lays = (m, at, dir, palm, w, out = 0.7) => layHand(m, 'L', _c.copy(at), _d.copy(dir), _e.copy(palm), w, 0, out);
const DROPS = 14;
/** How far over it is before anything runs out of it. */
const POURS = 0.55;
const _at = new Vector3();
const _dir = new Vector3();
const _palm = new Vector3();
function hands(m, N, two) {
  const { parts: p } = m.model;
  const { sp } = m.fighting;
  const T = clock(m);
  const { own, u } = N;
  grips(m, 'R', 0, 1, 0.5);
  /* Where his stance has the other; and then whatever else that has to do. */
  _at.copy(_mid).add(units(_w, sp.lx * 10, sp.ly * 10, sp.lz * 10));
  pointing(_u, sp.sp, sp.sy, sp.sr);
  _dir.set(0, 1, 0).applyQuaternion(_u);
  _palm.set(0, 0, 1).applyQuaternion(_u);
  const [cu, ne, st, as] = [own[0] * cupping(u), own[1] * lifted(u), own[2] * atGlass(u), own[3] * offers(u)].map((v) => smooth(clamp(v, 0, 1)));
  let has = clamp(N.cups, 0, 1);
  let [tipX, tipZ] = [-N.tip, 0];
  let fist = has > 0.02 || two > 0.4;
  if (cu > 0) {
    const [o, n, a, f] = [smooth(cupOut(u)), smooth(sniffs(u)), smooth(aside(u)), pours(u)];
    placed(m, p.body, _a, INSIDE[0] * U, INSIDE[1] * U, INSIDE[2] * U);
    _a.lerp(placed(m, p.body, _b, BEFORE[0] * U, BEFORE[1] * U, BEFORE[2] * U), o);
    const w = (u - CUPS.swirls[0]) / (CUPS.swirls[1] - CUPS.swirls[0]);
    const swirl = within(CUPS.swirls[0], CUPS.swirls[0] + 0.03, CUPS.swirls[1] - 0.03, CUPS.swirls[1])(u);
    _a.add(units(_b, 0.9 * swirl * sin(w * TAU * 3.5), 0, 0.9 * swirl * cos(w * TAU * 3.5)));
    tipX = 0.2 * swirl * cos(w * TAU * 3.5 + 0.7) - 0.16 * n;
    tipZ = 0.2 * swirl * sin(w * TAU * 3.5 + 0.7) + 2 * smooth(f);
    _a.lerp(placed(m, p.head, _b, NOSE[0] * U, NOSE[1] * U, NOSE[2] * U), n);
    _a.lerp(_b.copy(_mid).add(units(_w, ...BESIDE)), a);
    _at.lerp(_a, cu);
    has = u > CUPS.takes[1] && u < CUPS.home[1] && own[0] > 0.5 ? 1 : 0;
    fist ||= cu > 0.5;
  }
  if (N.sips > 0) {
    // To his mouth with it: the lip of it is there whichever way it is tipped.
    placed(m, p.head, _b, 0, 1.2 * U, 4.4 * U);
    _q.setFromAxisAngle(X, tipX);
    _b.sub(_a.set(0, CUP.lip * U, -2.6 * U).applyQuaternion(_q));
    _at.lerp(_b, smooth(clamp(N.sips, 0, 1)));
  }
  if (ne > 0) {
    _at.lerp(_a.copy(_mid).add(units(_w, ...PERCH)), ne);
    _dir.lerp(_a.set(0.74, 0.1, 0.66), ne).normalize();
    _palm.lerp(_a.set(0.1, -0.96, 0.1), ne);
  }
  if (st > 0) {
    // One nail, on the glass.
    const rap = raps(u);
    placed(m, p.body, _a, (HEART[0] - 3.4) * U, (HEART[1] + 1.2) * U, (HEART[2] + 10.4 - 2 * rap) * U);
    _at.lerp(_a, st);
    _dir.lerp(_a.set(0.52, 0.04, -0.85).normalize(), st).normalize();
    _palm.lerp(_a.set(-0.3, -0.9, -0.3), st);
  }
  if (as > 0) {
    // To his heart, such as it is; and then the chair on his left, if they would be so good.
    const w = smooth(waits(u));
    placed(m, p.body, _a, -1.5 * U, 11 * U, 10 * U).lerp(_b.copy(_mid).add(units(_w, -14, 6.4, 14)), w);
    _at.lerp(_a, as);
    _dir.lerp(_a.set(0.9, 0.3, -0.2).lerp(_b.set(-0.6, 0.12, 0.78), w).normalize(), as).normalize();
    _palm.lerp(_a.set(0.1, -0.3, -0.9).lerp(_b.set(0.2, 0.95, 0.1), w), as);
  }
  if (has > 0.02) { _dir.set(0.9, 0.05, 0.42).normalize(); _palm.set(0.42, 0.1, -0.9); }
  lays(m, _at, _dir, _palm, 1, 0.7);
  grips(m, 'L', BLADE.left, two, 0.7);
  p.claw.visible = !fist;
  for (const o of p.fistL) o.visible = fist;
  /* The cup, that is the way up it was until he tips it. */
  const { cup } = p;
  cup.visible = has > 0.02;
  if (cup.visible) {
    placed(m, p.handL, cup.position, 0, 0, 0);
    cup.quaternion.setFromAxisAngle(X, tipX).multiply(_r.setFromAxisAngle(Z, tipZ));
    cup.scale.setScalar(lerp(0.3, 1, smooth(has)));
  }
  /* What is poured out of it. */
  const f = cu > 0.5 ? pours(u) : 0;
  for (let i = 0; i < DROPS; i++) {
    const k = (T * 1.7 + i / DROPS) % 1;
    if (f < POURS || !cup.visible) { place(p.drops, i, AWAY); continue; }
    _a.set(0, CUP.lip * U, 0).applyQuaternion(cup.quaternion).add(cup.position);
    _a.x -= (1.4 + 1.6 * k + 0.4 * sin(i * 2.4)) * U;
    _a.z += 0.4 * U * sin(i * 1.7);
    const down = groundOf(m) + 0.8 * U;
    _a.y = max(down, lerp(_a.y, down, k * k));
    const size = 0.9 + 0.5 * ((i * 0.37) % 1);
    place(p.drops, i, _n.compose(_a, NOT, _w.set(size, size * (1 + 1.1 * k), size)));
  }
  for (const o of p.drops) o.visible = f >= POURS;
}

/* ------------------------------------------------------------ the cloak ------------------------------------------------------------ */

const SIDES = [['L', -1], ['R', 1]];
/** For each of the five, from his back round to the front of him: how far round it hangs; how far round it is when he is shut in it; how far out from his side when it is open; and how long it is. */
const HANG = [0.2, 0.56, 0.94, 1.32, 1.7];
const SHUT = [0.5, 1.16, 1.82, 2.46, 3.06];
const FAN = [0.3, 0.8, 1.31, 1.82, 2.32];
const SIZE = [0.97, 1, 1, 0.97, 0.88];
const FULL = (GORE.long + GORE.claw) * U;
const mirrored = (q) => q.set(q.x, -q.y, -q.z, q.w);
/** Lays `q` so that something `long` that hangs along `way` of it from `y` over the floor does not go through that. */
function lifts(q, way, y, long, back) {
  _d.copy(way).applyQuaternion(q);
  const most = clamp(y / long, 0.03, 1);
  if (-_d.y <= most) return;
  _e.set(_d.x, 0, _d.z);
  if (_e.lengthSq() < 1e-4) _e.set(back, 0, -1);
  _e.normalize().multiplyScalar(Math.sqrt(1 - most * most));
  _e.y = -most;
  q.premultiply(_t.setFromUnitVectors(_d, _e));
}
const DOWN = new Vector3(0, -1, 0);
/** One gore of it: its bone, and the inner edge of its skin, that is further round the more it is spread. */
function overFloor(o, s, size, spread, ground) {
  const y = o.position.y - ground - 0.03;
  const a = GORE.wide * spread;
  for (let i = 0; i < 3; i++) {
    if (spread > 0.05) lifts(o.quaternion, _o.set(-s * sin(a), -cos(a), 0), y, GORE.long * 0.98 * U * size, s * 0.6);
    lifts(o.quaternion, DOWN, y, FULL * size, s * 0.6);
  }
}
function cloaks(m, dt, C, N) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const { sp } = m.fighting;
  const S = (k, to, stiff, damp) => after(B.on, k, to, stiff, damp, dt);
  const [fb, lr] = drift(m, C, T);
  const turns = clamp(-(m.yawRate || 0) * 0.12, -0.6, 0.6);
  const open = S('open', N.open, N.s == null ? 40 : 420, N.s == null ? 11 : 34);
  const wide = clamp(open, 0, 1.2);
  const shut = clamp(-open, 0, 1.1);
  B.wide = wide;
  // How fast it is going out, or in: the ends of it are behind.
  const rush = clamp((open - (B.was ?? open)) / max(dt, 1e-3) * 0.06, -0.7, 0.7);
  B.was = open;
  const late = S('late', rush, 90, 9);
  const back = S('back', clamp(0.05 + 0.62 * fb + 0.1 * C.pace, -0.24, 1.1), 34, 6.4);
  const side = S('side', turns * 1.2 + 0.5 * lr, 34, 6);
  const cupped = S('cupped', N.cupped, 200, 22);
  const ground = groundOf(m) + 0.012;
  const turned = sp.twist * 0.8;
  p.cloak.visible = !N.gone;
  for (const [k, s] of SIDES) {
    for (let i = 0; i < GORE.each; i++) {
      const o = p[`gore${k}`][i];
      const go = smooth(clamp(wide * 1.12 - 0.05 * i, 0, 1)) + max(0, wide - 1) * 0.6;
      /* From where it hangs: round his shoulders, and further round when he shuts it. */
      const round = lerp(HANG[i], SHUT[i], smooth(min(1, shut)));
      const breath = sin(T * 1.05 + i * 0.8 + s * 0.6);
      _a.set(s * sin(round) * lerp(7.2, 6.4, shut), 13.4 + 0.12 * i, -0.4 - cos(round) * lerp(4.3, 5.2, shut) - 0.12 * i);
      _b.set(s * (3.4 + 0.5 * i), 13.6, -3.9 - 0.3 * i);
      _a.lerp(_b, min(1, go));
      placed(m, p.body, o.position, _a.x * U, _a.y * U, _a.z * U);
      const hem = 0.075 + 0.05 * i * 0.4 + 0.02 * breath + 0.1 * C.pace * abs(sin(C.a + i * 0.6)) + 0.2 * shut * smooth(ramp(1.2, 2.6, round));
      _q.setFromAxisAngle(Y, -round).multiply(_r.setFromAxisAngle(X, hem));
      /* And open: like the fingers of a hand, each a little before the last. */
      const beat = 0.05 * sin(T * 1.7 - i * 0.5) * min(1, wide) + 0.42 * late * (0.3 + 0.2 * i);
      _t.setFromAxisAngle(Y, 0.24 - (cupped * 0.7 + 0.1) * (0.4 + 0.2 * i) - 0.3 * late).multiply(_r.setFromAxisAngle(Z, FAN[i] * (1 + 0.1 * max(0, wide - 1)) + beat)).multiply(_r.setFromAxisAngle(X, 0.08 - 0.05 * i));
      _q.slerp(_t, min(1, go));
      if (s < 0) mirrored(_q);
      o.quaternion.copy(_q).premultiply(_r.setFromAxisAngle(Y, turned));
      // Hanging, it comes after him; open, it leans as he does.
      const hangs = 1 - min(1, go);
      o.quaternion.premultiply(_r.setFromAxisAngle(X, back * hangs * (1 - 0.6 * shut) + (0.5 * sp.lean + 0.12 * fb) * min(1, go))).premultiply(_r.setFromAxisAngle(Z, side * (hangs * 0.8 + 0.2)));
      o.scale.setScalar(SIZE[i]);
      const folded = clamp(1 - go, 0, 1) * (1 - 0.56 * shut);
      overFloor(o, s, SIZE[i], 1 - folded, ground);
      for (const q of p[`goring${k}`][i]) {
        q.morphTargetInfluences[0] = folded;
        q.morphTargetInfluences[1] = clamp(-0.6 * late + 0.16 * C.pace * hangs, -0.6, 0.6);
        ripple(q, 2, (0.3 + 0.6 * C.pace + 0.5 * abs(late)) * (1 - 0.4 * min(1, go)) + 2.4 * N.quake * abs(sin(T * 31 + i * 2)), T * 1.5 + i * 0.9 + s + C.a);
      }
    }
  }
}
const GORE_BENDS = (s) => [
  folds(s),
  // The ends of it forward, or back.
  (x, y, z, out) => { const t = clamp(Math.hypot(x, y) / GORE.long, 0, 1); out[2] = 12 * t * t; out[1] = 2.6 * t * t; },
  ...rippling((x, y, z, out) => { const t = clamp(Math.hypot(x, y) / GORE.long, 0, 1); out[2] = 1.5 * t; return t * 5.4 + Math.atan2(-x * s, -y) * 2; }),
];

/* ------------------------------------------------------------ what else hangs on him ------------------------------------------------------------ */

const MANE_BENDS = [
  (x, y, z, out) => { const t = clamp(-y / MANE.long, 0, 1); out[2] = -t * t * 9; out[1] = t * t * 2.4; },
  ...rippling((x, y, z, out) => { const t = clamp(-y / MANE.long, 0, 1); out[2] = 0.8 * t; out[0] = 0.5 * t; return t * 4 + x * 0.6; }),
];
const TABARD_BENDS = [
  // Over his knee, and down again.
  (x, y, z, out) => { const t = clamp((-y - 7) / (TABARD.long - 7), 0, 1); out[2] = -t * t * 12; out[1] = -t * t * 1.6; },
  ...rippling((x, y, z, out) => { const t = clamp(-y / TABARD.long, 0, 1); out[2] = 0.9 * t; return t * 4.6 + x * 0.4; }),
];
function hangs(m, dt, C, N) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const { sp } = m.fighting;
  const [fb, lr] = drift(m, C, T);
  const S = (k, to, stiff, damp) => after(B.on, k, to, stiff, damp, dt);
  const lean = sp.lean + sp.tip;
  /* The plates go with what is under them. */
  for (const [k, s] of SIDES) {
    const leg = p[`leg${k}`].rotation;
    p[`tasset${k}`].rotation.set(leg.x * 0.84, 0, s * 0.06 + leg.z * 0.6);
    p[`paul${k}`].quaternion.copy(NOT).slerp(p[`arm${k}`].quaternion, 0.3);
  }
  const front = min(p.legL.rotation.x, p.legR.rotation.x);
  const x = min(front * 0.92, -0.04 - 0.2 * max(0, lean - 0.2), S('tab', clamp(0.3 * fb - 0.1 - lean * 0.2, -0.7, 0.05), 60, 7));
  p.tabard.rotation.set(max(-1.5, x), 0, S('tabs', 0.5 * lr, 60, 6), 'YXZ');
  for (const q of p.tabbing) { q.morphTargetInfluences[0] = clamp(-1.1 * (x + 0.1), 0, 1.4); ripple(q, 1, 0.3 + 0.6 * C.pace, T * 1.7 + C.a); }
  p.mane.rotation.set(clamp(S('mane', 0.06 + 0.3 * fb - 0.75 * (lean + sp.hx), 60, 6), -0.1, 0.8), 0, S('maned', 0.6 * lr - 0.5 * sp.hz, 60, 6));
  for (const q of p.maning) { q.morphTargetInfluences[0] = clamp(0.1 + 0.8 * fb + 0.3 * abs(B.on.late?.x || 0), -0.2, 1.2); ripple(q, 1, 0.4 + 0.6 * C.pace, T * 1.4 + C.a); }
}

/** Twice, and a rest: how far it is swollen at `v` beats. */
export const beatAt = (v) => { const u = v - floor(v); return max(0, 1 - abs(u - 0.1) * 11) + 0.7 * max(0, 1 - abs(u - 0.3) * 12); };
/** How many have gone by of it: at its own pace, and at another when he is angry. */
const PACES = [0.92, 1.5];
function shines(m, dt, N, stopped = 0) {
  const B = bodyOf(m);
  const T = clock(m);
  const { parts: p } = m.model;
  // (It does not stop in a moment.)
  B.still = stopped >= 1 && B.still > 0.99 ? 1 : B.still + (stopped - B.still) * soon(dt, 18);
  stopped = B.still;
  const beats = (1 - stopped) * beatAt(T * PACES[m.raging ? 1 : 0]);
  const on = 1 - 0.72 * stopped;
  p.heart.scale.setScalar((0.86 + 0.24 * beats) * (1 - 0.14 * stopped));
  B.lit += ((0.8 + 0.4 * beats + (m.raging ? 0.24 : 0) + (N.s != null ? 0.16 : 0)) * on - B.lit) * soon(dt, 16);
  m.model.fire.color.setRGB(min(1.5, B.lit), min(1.2, B.lit * B.lit * 0.9), min(1.2, B.lit * B.lit * 0.9));
}

/* ------------------------------------------------------------ those that go about with him ------------------------------------------------------------ */

export const FLOCK = 50;
const bat = { p: new Vector3(), q: new Quaternion(), s: 0, flap: 0 };
/** How its wings are at `T`, for the `i`th of them: up, and down. */
const flapAt = (i, T, quick = 21) => 0.1 + 0.8 * sin(T * quick + i * 1.7);
/** Puts one where `bat` has it, as it is from him. */
function shows(p, i) {
  if (!(bat.s > 0.01)) { for (const o of p.bats) place(o, i, AWAY); return; }
  _m.compose(bat.p, bat.q, _w.setScalar(bat.s));
  place(p.bats[0], i, _m);
  for (const [k, s] of SIDES) place(p.bats[s < 0 ? 1 : 2], i, _n.compose(units(_a, s * BAT.wing[0], BAT.wing[1], BAT.wing[2]), _q.setFromAxisAngle(Z, s * bat.flap), ONE).premultiply(_m));
}
/** Turned to fly `yaw` round and `pitch` down, leaning `roll` into it. */
const flies = (yaw, pitch, roll) => bat.q.setFromAxisAngle(Y, yaw).multiply(_r.setFromAxisAngle(X, pitch)).multiply(_r.setFromAxisAngle(Z, roll));

/** Round him, one way and the other, at the height of his head; and they are let in under the cloak. */
function goesAbout(m, i, T, housed) {
  const way = i % 2 ? 1 : -1;
  const a = i * 2.4 + way * T * (0.8 + 0.12 * (i % 3));
  const far = lerp(27 + 5 * (i % 3) + 4 * sin(T * 0.6 + i), 5, housed);
  units(bat.p, sin(a) * far, lerp(50 + 6 * (i % 4) + 4 * sin(T * 1.3 + i * 2), 42, housed), cos(a) * far - 3);
  flies(a + way * (PI / 2 + 0.7 * housed * (1 - housed) * 4), -0.1, -way * 0.4);
  bat.flap = flapAt(i, T, 15);
  return 0.62;
}
/** The one that has something to tell him: in, and round his hand, and hung from his finger; and off. */
function tells(m, u, T) {
  const { parts: p } = m.model;
  placed(m, p.handL, _v, 1.1 * U, -5.6 * U, -0.4 * U);
  const from = units(_c, -11, 40, -9);
  if (u < NEWS.hangs[0]) {
    const k = smooth(ramp(...NEWS.comes, u));
    const a = -2.4 + 4.6 * k;
    bat.p.copy(from).lerp(_v, k).add(units(_a, 11 * sin(a * 1.4) * sin(k * PI), 5 * sin(k * PI), 13 * sin(k * PI)));
    flies(0.5 + 1.4 * k, -0.3 * k, 0.3);
    bat.flap = flapAt(0, T, 24);
    return 0.8 * ramp(NEWS.comes[0], NEWS.comes[0] + 0.03, u);
  }
  if (u < NEWS.hangs[1]) {
    // Upside down, with its wings shut; and it turns its head to him.
    bat.p.copy(_v).add(units(_a, 0, -3.6, 0));
    bat.q.setFromAxisAngle(Y, 0.4 + 0.3 * sin(T * 1.2)).multiply(_r.setFromAxisAngle(X, 1.36)).multiply(_r.setFromAxisAngle(Z, 0.08 * sin(T * 2.3)));
    bat.flap = -1.32 + 0.1 * sin(T * 3) + 0.9 * ramp(NEWS.hangs[1] - 0.03, NEWS.hangs[1], u);
    return 0.8;
  }
  const k = ramp(...NEWS.goes, u);
  const a = -0.9 - TAU * 1.1 * k;
  const r = 15 * (1 - 0.7 * ramp(0.7, 1, k));
  units(_a, sin(a) * r, 62 - 22 * smooth(ramp(0.55, 1, k)), cos(a) * r);
  bat.p.copy(_v).lerp(_a, smooth(ramp(0, 0.24, k)));
  flies(a - PI / 2, 0.5 * ramp(0.6, 0.9, k), 0.4);
  bat.flap = flapAt(0, T, 22);
  return 0.8 * (1 - ramp(0.94, 1, k));
}
/** In the hall: `x`, `y`, `z` of it, and it is flying round to `yaw`. */
function inHall(m, x, y, z, yaw, pitch, roll) {
  fromHall(m, bat.p.set(x, y, z));
  flies(yaw - (m.vyaw ?? m.yaw), pitch, roll);
}
/** What he has become, from there to here: they stream along with that, and are out past it when he is there. */
function streams(m, i, s) {
  const at = laidFrom(m);
  const [fx, fz] = [sin(at.yaw), cos(at.yaw)];
  const u = clamp((s - 0.02) / 0.42, 0, 1);
  const lag = (i % 6) * 0.05;
  const d = smooth(clamp(u - lag * 0.6, 0, 1)) * 12 + 0.5 - (i % 6) * 0.35;
  const a = i * 2.4 + s * 9;
  const past = max(0, s - 0.42);
  const r = 0.5 + 1.3 * sin(min(1, s / 0.5) * PI) + (i % 3) * 0.2 + past * 9;
  const across = cos(a) * r;
  inHall(m, at.x + fx * d + fz * across, m.y + max(0.6, 2 + sin(a) * r * 0.8 + past * 7), at.z + fz * d - fx * across, at.yaw + sin(a) * 0.3, -0.1 - past, cos(a) * 0.4);
  bat.flap = flapAt(i, s, 34);
  return (0.62 + (i % 4) * 0.1) * clamp((0.75 - s) / 0.16, 0, 1) * clamp((s + 0.02) / 0.08, 0, 1);
}
/** Ten to a lane, one behind another, and all of them are out in the time the blow takes. */
function pourOut(m, i, s) {
  const at = laidFrom(m);
  const { l } = KIT.skills.letthemout;
  const a = KIT.lines('letthemout', at.yaw)[i % 5];
  const d = (s + 0.02 - floor(i / 5) * 0.045) * 30;
  if (d < 0 || d > l - 0.6) return 0;
  const off = sin(i * 1.9 + s * 10) * min(1, d / 5) * 0.75;
  const y = 2.9 - 1.7 * clamp(d / 6, 0, 1) + sin(i * 2.7 + s * 12) * 0.45;
  inHall(m, at.x + sin(a) * (d + 0.8) + cos(a) * off, m.y + y, at.z + cos(a) * (d + 0.8) - sin(a) * off, a + cos(i * 1.9 + s * 10) * 0.18, 0.05, sin(i + s * 11) * 0.45);
  bat.flap = flapAt(i, s, 34);
  return (0.92 + (i % 4) * 0.13) * clamp(d / 2 + 0.3, 0, 1) * clamp((l - 0.6 - d) / 2, 0, 1);
}
export const RING = 34;
/** The night: round whoever it was he looked at, in from the outer ring to the inner one, and shut on the middle. `b` is where it was cast from and at (m.special). */
export function closesIn(m, i, s, b, y0) {
  if (i >= RING) return 0;
  const u = smooth(clamp((s - NIGHT[0] - (i % 5) * 0.012) / 0.24, 0, 1));
  const a = i * 2.39996 + s * (3.4 + (i % 3) * 0.5) * (i % 2 ? 1 : 0.86);
  const lane = i % 2;
  // The outer ring has gone by at .15, the next at .55, and they are on him at 1.25.
  const r = max(0.6, 11 - lane * 2.4 - (s < 0.4 ? 0 : smooth(clamp((s - 0.3) / 0.35, 0, 1)) * 4 + smooth(clamp((s - 0.75) / 0.5, 0, 1)) * (6.4 - lane * 2.2)));
  const y = y0 + 1.1 + (i % 7) * 0.62 + sin(s * 7 + i) * 0.35 + smooth(clamp((s - 0.8) / 0.4, 0, 1)) * 2.2;
  inHall(m, lerp(b.x, b.ax + sin(a) * r, u), lerp(y0 + 2.2 + (i % 6) * 0.6, y, u), lerp(b.z, b.az + cos(a) * r, u), a + PI / 2, sin(s * 9 + i) * 0.16, -0.4 - lane * 0.2);
  bat.flap = flapAt(i, s, 34);
  return u > 0.02 && s < LANDS + 0.06 ? 0.86 + (i % 4) * 0.15 : 0;
}
function flock(m, dt, N) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const { s, blow, own, u } = N;
  const out = blow && s > -0.02 ? { throughmist: [30, () => (i) => streams(m, i, s)], letthemout: [FLOCK, () => (i) => pourOut(m, i, s)], nightswallow: [RING, () => (i) => closesIn(m, i, s, m.special.b, m.special.y)] }[blow] : null;
  // Two of them as he stands about; four when there is somebody; and eight.
  B.out += ((B.alone ? 0 : m.raging ? 8 : 2 + 2 * N.up) - B.out) * soon(dt, 1.4);
  const told = own[1] > 0.4 && u > NEWS.comes[0] && u < NEWS.goes[1];
  const at = out?.[1]();
  const n = out ? max(8, out[0]) : 8;
  for (let i = 0; i < n; i++) {
    bat.s = 0;
    if (out) { if (i < out[0]) bat.s = at(i); } else if (i === 0 && told) bat.s = tells(m, u, T);
    else { const here = clamp(B.out - i, 0, 1) * (1 - ramp(0.55, 1, N.housed)); if (here > 0) bat.s = goesAbout(m, i, T, smooth(clamp(N.housed, 0, 1))) * here * (i === 0 ? 1 - smooth(clamp(own[1] * 2, 0, 1)) : 1); }
    shows(p, i);
  }
  for (let i = n; i < B.flown; i++) { bat.s = 0; shows(p, i); }
  B.flown = n;
}

/** Everything of his that is not a man's, this frame. */
function his(m, dt, C, N) {
  const { parts: p } = m.model;
  if (N.quake > 0) p.hip.rotation.y += 0.05 * N.quake * sin(clock(m) * 58);
  comesOut(m, N);
  hands(m, N, wields(m, dt, C, N));
  cloaks(m, dt, C, N);
  hangs(m, dt, C, N);
  shines(m, dt, N, N.own[2] > 0.3 && N.u > STOPS.at && N.u < STOPS.again ? 1 : 0);
  flock(m, dt, N);
  p.hip.visible = p.pole.visible = !N.gone;
  if (N.gone) p.cup.visible = false;
}

/* ------------------------------------------------------------ and his last ------------------------------------------------------------ */

/** He goes down on one knee behind it; and looks up; the glass stops; it is shut on him; and let fall; and they go up. */
export const DONE = { plants: [0.34, 0.66], kneels: [0.5, 1], looks: [1.05, 1.3, 1.5, 1.7], stops: 1.62, shuts: [1.5, 2], falls: [2.3, 2.78], up: 2.26, gone: 4.9 };
const PLANTS = stance({ lean: 0.1, twist: 0, turn: 0, crouch: 0.06, rx: 0.2, ry: 1.2, rz: 1.6, rb: PI / 2, ra: 0, rr: 0, two: 1, x0: -0.03, z0: 0.12, x1: 0.02, z1: -0.14, hx: 0.1 }, UP);
const DOWNED = stance({ lean: 0.36, fwd: -0.05, rx: 0.1, ry: 2.2, rz: 1.56, hx: 0.5, jaw: 0 }, KNEELS);
const LOOKSUP = stance({ lean: 0.2, hx: -0.44, jaw: 0.5 }, DOWNED);
/** Each gore of it, on the floor: how far round it lies. */
const LIES = [0.5, 1.02, 1.5, 2.02, 2.6];
export function letsGo(m, dt, u) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = B.ahead = 0;
  if (m.model.walk) { m.model.walk.drop = 0; for (const L of m.model.walk.legs) L.held = 0; }
  let pose = mix(HIT, PLANTS, smooth(ramp(0.12, DONE.plants[1], u)));
  pose = mix(pose, DOWNED, smooth(ramp(...DONE.kneels, u)));
  pose = mix(pose, LOOKSUP, smooth(within(...DONE.looks)(u)));
  const C = poseFighter(m, dt, pose, { t: clock(m) + u, hk: 0, look: 0, rate: 20, calm: 0, breaths: 0.7 });
  C.hk = 0;
  C.pace = 0;
  const shut = smooth(ramp(...DONE.shuts, u));
  const N = { ...REST, s: 0, blow: null, own: NONE, u: 0, up: 0, open: lerp(0.5 * smooth(ramp(0, 0.3, u)) * (1 - ramp(0.5, 1, u)) + 0.12, -1.05, shut), housed: smooth(ramp(0, 0.6, u)), plant: smooth(ramp(...DONE.plants, u)) };
  p.hip.visible = p.pole.visible = true;
  hands(m, N, wields(m, dt, C, N));
  /* It is let fall. Nobody holds it now, and nothing. */
  const k = smooth(ramp(...DONE.falls, u)) ** 1.5;
  cloaks(m, dt, C, N);
  hangs(m, dt, C, N);
  if (k > 0) {
    p.hip.visible = false;
    p.cup.visible = false;
    const floorAt = 1.3 * U;
    for (const [q, s] of SIDES) p[`gore${q}`].forEach((o, i) => {
      const far = LIES[i] * s;
      _a.set(sin(far) * 3 * U, floorAt + 0.4 * U * (GORE.each - i), (-cos(far) * 3 + 2) * U);
      o.position.lerp(_a, k);
      // Along the floor, with its lining under.
      _q.setFromAxisAngle(Y, PI - far).multiply(_r.setFromAxisAngle(X, -PI / 2 - 0.012 + 0.012 * i));
      o.quaternion.slerp(_q, k);
      o.scale.setScalar(SIZE[i] * lerp(1, 0.72, k));
      if (k < 0.98) overFloor(o, s, SIZE[i] * lerp(1, 0.72, k), 0.8, 0);
      for (const g of p[`goring${q}`][i]) { g.morphTargetInfluences[0] = lerp(g.morphTargetInfluences[0], 0.16, k); g.morphTargetInfluences[1] = 0; ripple(g, 2, 0.5 * (1 - k) + 0.3, i * 1.3 + s); }
    });
  }
  /* What he had on his head comes down after it, and goes round, and lies still. */
  const { crown } = p;
  if (k > 0) {
    if (crown.parent !== root) root.attach(crown);
    const from = (B.fell ||= { p: crown.position.clone(), q: crown.quaternion.clone() });
    const f = clamp((u - DONE.falls[0]) / 0.42, 0, 1);
    const r = ramp(DONE.falls[0] + 0.42, DONE.falls[0] + 1.3, u);
    const a = 3.4 * (1 - (1 - r) ** 2);
    units(_a, 10 + 5 * sin(a), 5.7 - 1.4 * smooth(r), 15 + 5 * (1 - cos(a)));
    crown.position.copy(from.p).lerp(_a, smooth(f));
    crown.position.y = lerp(from.p.y, _a.y, f * f) + 3 * U * abs(sin(r * PI * 3)) * (1 - r) ** 2;
    _q.setFromAxisAngle(Y, a).multiply(_r.setFromAxisAngle(Z, -PI / 2 + 0.42));
    crown.quaternion.copy(from.q).slerp(_q, smooth(f));
  }
  shines(m, dt, N, smooth(ramp(DONE.stops - 0.1, DONE.stops, u)));
  /* And they go up. */
  const T = clock(m) + u;
  for (let i = 0; i < FLOCK; i++) {
    bat.s = 0;
    const v = u - DONE.up - (i % 10) * 0.05;
    if (v > 0) {
      const a = i * 2.39996 + v * (2.6 + (i % 3) * 0.5) * (i % 2 ? 1 : -1);
      const r = 5 + 20 * (1 - Math.exp(-v * 1.6)) + (i % 4) * 3;
      units(bat.p, sin(a) * r, 24 + (i % 5) * 4 + 34 * v + 22 * v * v, 5 + cos(a) * r);
      flies(a + (i % 2 ? 1 : -1) * 1.2, -0.7, (i % 2 ? -1 : 1) * 0.4);
      bat.flap = flapAt(i, T, 26);
      bat.s = (0.66 + (i % 4) * 0.1) * ramp(0, 0.1, v) * (1 - ramp(1.7, 2.1, v));
    } else if (i < B.out && N.housed < 1) bat.s = goesAbout(m, i, clock(m), N.housed) * (1 - ramp(0.55, 1, N.housed));
    shows(p, i);
  }
  B.flown = FLOCK;
  if (k > 0) m.model.fire.color.multiplyScalar(1);
}

/* ------------------------------------------------------------ putting him together ------------------------------------------------------------ */

/** Each foot, as it is set down. */
function tread(m, L) { m.game?.fx?.dust?.(L.x, L.y, L.z, 1, 0.7, 0x4a3a44); }
const meshesOf = (o) => { const out = []; o.traverse((q) => q.isMesh && out.push(q)); return out; };
const LOOK = {
  unit: U, bones: B0, jaw: JAW, burns: true, fists: true, kind: LORD_KIND, gait: { stride: 0.94, lift: 0.09, swing: 0.3, wide: 0.012, round: 0.7 },
  extra(p, hang) {
    const root = p.hip.parent;
    hang(p.body, [0, 0, 0], 'collar');
    p.heart = hang(p.body, HEART, 'heart');
    hang(p.head, [0, 0, 0], 'hair');
    p.mane = hang(p.head, MANE.at, 'mane');
    p.maning = meshesOf(p.mane).map((o) => bendy(o, U, MANE_BENDS));
    p.crown = hang(p.head, CROWN, 'crown');
    p.tabard = hang(p.hip, TABARD.at, 'tabard');
    p.tabbing = meshesOf(p.tabard).map((o) => bendy(o, U, TABARD_BENDS));
    p.cloak = new Group();
    p.cloak.name = 'cloak';
    root.add(p.cloak);
    for (const [k, s] of SIDES) {
      p[`paul${k}`] = hang(p.body, [B0.shoulder[0] * s, B0.shoulder[1], B0.shoulder[2]], `paul${k}`);
      p[`tasset${k}`] = hang(p.hip, [TASSET.at[0] * s, TASSET.at[1], TASSET.at[2]], `tasset${k}`);
      p[`gore${k}`] = Array.from({ length: GORE.each }, () => hang(p.cloak, [0, HIP, 0], `gore${k}`));
      p[`goring${k}`] = p[`gore${k}`].map((o) => meshesOf(o).map((q) => bendy(q, U, GORE_BENDS(s))));
    }
    p.pole = hang(root, [11, HIP, 9], 'sword');
    p.cup = hang(root, [0, HIP, 0], 'cup');
    p.cup.visible = false;
    p.fistL = meshesOf(p.handL);
    p.claw = hang(p.handL, [0, 0, 0], 'claw');
  },
};
export function buildSangrave() {
  const form = sangraveForm();
  const model = buildMan(form, LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  model.walk.busy = /wind|courtesy|throughmist|longtable|letthemout|drink|nightswallow|recover|stagger/;
  model.walk.tread = tread;
  p.strikers = [{ node: p.pole, kind: 'blade' }];
  p.bust = p.head;
  p.bats = [many(root, form, 'bat', model.mat, model.fire, FLOCK), many(root, form, 'wingL', model.mat, model.fire, FLOCK), many(root, form, 'wingR', model.mat, model.fire, FLOCK)];
  p.drops = many(root, form, 'drop', model.mat, model.fire, DROPS);
  for (let i = 0; i < FLOCK; i++) for (const o of p.bats) place(o, i, AWAY);
  for (let i = 0; i < DROPS; i++) place(p.drops, i, AWAY);
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0, sangrave: { ...fresh(), alone: true } };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
/** Where the cup is, in the hall. */
export const cupAt = (m, out) => m.model.parts.cup.getWorldPosition(out);
