import { Matrix4, Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon, spring } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { cornersOf, hangCloth, placeOf, poseFighter } from '../fighterMoves.js';
import { placed } from '../handTo.js';
import { buildMan, drift, poseMan, stance } from '../man.js';
import { many } from '../manyLegs.js';
import { monsterEvents } from '../monsterDice.js';
import { plumb } from '../plumb.js';
import { mix } from '../tornBlock.js';
import { armTo, closeOn } from './bladeArms.js';
import { UPRIGHT, bothHands, pointed } from './bothHands.js';
import { along } from './fighterBody.js';
import { place } from './longbow.js';
import { AXE, BLOCK, ENDS, KEY, LINK, LOCK, MORDRAKE_BONES, MORDRAKE_U, mordrakeForm } from './mordrakeForm.js';

/**
 * How Mordrake, the Headsman of Castle Sangrave, goes about it (his body is src/entities/grand/mordrakeForm.js; what his work does to the hall is
 * src/entities/grand/bosses/headsman.js).
 *
 * He is in no hurry. The axe stands beside him, as tall as he is, and goes where he goes with his hand on it; when somebody has come in he has it over his shoulder in the one hand, and
 * takes the other to it for the work. The block is on his back, but for when he wants it.
 *
 * Left alone he sits down on that and sees to the edge; he takes a measure, down, and up, and down, to where a neck would be; he tries a key in the lock on his chest, and it is not that
 * one; and he knocks at the door of his axe, and the light in there goes out, and he listens at it for a while. Struck down, he puts the block before him. He throws the axe up, and
 * gets down on his knees, and lays his head where he has laid all theirs, with his hands behind him; and waits for it to come down. There is nobody in the hood.
 *
 * (Where his axe is stands in what are his right arm's channels: src/entities/grand/bothHands.js.)
 */
const { ceil, cos, floor, hypot, max, min, PI, sin } = Math;
const TAU = PI * 2;
const U = MORDRAKE_U;
const B0 = MORDRAKE_BONES;
const HIP = B0.hip;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
/** The edge of it out to his right, as it stands by him; and ahead of it as it goes round to his left. */
const OUT = PI / 2;
const LEADS = -PI / 2;

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

/** It stands on its foot, and his hand is on it. */
const CALM = stance({ lean: 0.12, twist: 0.04, turn: 0.02, crouch: 0.03, rx: 1.86, ry: 2.42, rz: 0.56, rb: UPRIGHT, ra: 0, rr: OUT, lx: 0.02, ly: 0, lz: 0.32, le: -0.5, two: 0, x0: -0.06, z0: 0.03, x1: 0.04, z1: -0.03, hx: 0.12 });
/** Over his shoulder, a long way down the haft of it, and his other hand is free. */
const UP = stance({ lean: 0.24, twist: -0.1, turn: -0.04, crouch: 0.1, rx: 1.3, ry: 2.7, rz: 1.76, rb: -2.14, ra: -0.8, rr: OUT + 1, two: 0, lx: -0.5, ly: 0, lz: 0.44, le: -0.9, x0: -0.08, z0: 0.24, x1: 0.1, z1: -0.22, hx: 0.04 }, CALM);
/** Upright before him, on its way from one to the other. */
const RIGHTS = stance({ lean: 0.2, twist: 0.1, turn: 0, crouch: 0.14, rx: 0.5, ry: 2.9, rz: 2, rb: -1.36, ra: 0.3, rr: 0.3, two: 1, hx: 0.06 }, UP);
/** On its foot, further out from him: there it goes past him. */
const BESIDE = stance({ lean: 0.16, crouch: 0.06, rx: 2.4, ry: 2.6, rz: 0.9, rr: OUT, two: 0 }, CALM);
const STRUCK = stance({ lean: -0.08, twist: 0.44, turn: 0.16, roll: 0.06, crouch: 0.14, fwd: -0.06, rx: 1.5, ry: 2.9, rz: 1.6, rb: -2.34, ra: -0.7, two: 0, lx: -0.6, lz: 1, le: -0.9, z0: 0.14, z1: -0.34, hx: -0.1, hy: 0.3, hz: 0.14 }, UP);

/** To where it is going; up, and there it stays, so that there is time to look at it; and he lets go of the weight of it. */
const MEASURES = stance({ lean: 0.42, twist: 0, turn: 0, crouch: 0.14, fwd: -0.02, rx: 0.3, ry: 2.7, rz: 2.36, rb: 0.03, ra: 0, rr: 0, two: 1, x0: -0.08, z0: 0.2, x1: 0.1, z1: -0.18, hx: 0.1 }, UP);
const RAISED = stance({ lean: -0.12, twist: 0.06, turn: 0, crouch: 0.02, fwd: -0.04, rx: 0.4, ry: 5, rz: 0.7, rb: -2.05, ra: 0, rr: 0, two: 1, x0: -0.08, z0: 0.24, x1: 0.1, z1: -0.24, hx: -0.12 }, UP);
const HANGS = stance({ lean: -0.18, crouch: -0.02, ry: 5.2, rz: 0.5, rb: -2.25, hx: -0.04 }, RAISED);
/** Down past his face, and not through it. */
const OVER = stance({ lean: 0.1, crouch: 0.1, ry: 4.5, rz: 2.3, rb: -1.24, hx: -0.1 }, HANGS);
const SUNK = stance({ lean: 0.62, tip: 0.1, twist: 0, turn: 0, crouch: 0.32, fwd: -0.04, rx: 0.2, ry: 1.9, rz: 2.8, rb: 0.1, ra: 0, rr: 0, two: 1, x0: -0.14, z0: 0.42, x1: 0.14, z1: -0.34, hx: 0.02 }, UP);
const HEAVES = stance({ lean: 0.24, crouch: 0.22, fwd: -0.1, rx: 0.3, ry: 2.6, rz: 2.3, rb: -0.24, hx: 0.1 }, SUNK);
/** Round behind him, as far as he goes; and out, flat, and the whole of him after it. */
const COILS = stance({ lean: 0.16, twist: 0.84, turn: 0.4, crouch: 0.24, fwd: -0.04, rx: 1.84, ry: 2.5, rz: 0.2, rb: -0.08, ra: 2.1, rr: LEADS, two: 1, x0: -0.1, z0: 0.24, x1: 0.12, z1: -0.24, hx: 0.04, hy: -0.4 }, UP);
const TIGHT = stance({ twist: 1, turn: 0.5, crouch: 0.3, ra: 2.36, hy: -0.5 }, COILS);
const FLAT = stance({ lean: 0.04, twist: 0.2, turn: 0.04, crouch: 0.2, rx: 0.3, ry: 2.6, rz: 2.36, rb: 0.02, ra: -0.16, rr: LEADS, two: 1, x0: -0.12, z0: 0.12, x1: 0.12, z1: -0.1, hx: 0.06 }, UP);
const LATE = stance({ lean: 0.34, twist: -0.5, turn: -0.3, crouch: 0.26, rx: -0.8, ry: 2.4, rz: 2, rb: 0.06, ra: -0.9, x0: -0.1, z0: 0.34, x1: 0.12, z1: -0.3, hx: 0.1, hy: 0.2 }, FLAT);
/** His hand goes up into the dark, and finds it; and he sits down on it. */
const REACHES = stance({ lean: -0.14, twist: -0.24, turn: -0.08, roll: -0.08, crouch: -0.02, rx: 1.96, ry: 2.5, rz: 0.5, x0: -0.04, z0: 0.06, x1: 0.08, z1: -0.06, hx: -0.5, hy: -0.3 }, CALM);
const HAULS = stance({ lean: 0.5, twist: -0.36, turn: -0.12, crouch: 0.32, fwd: -0.06, rx: 2.04, ry: 2.5, rz: 0.8, x0: -0.14, z0: 0.22, x1: 0.14, z1: -0.1, hx: -0.04, hy: 0.1 }, CALM);
/** Off his back and out behind; and across, low, from that side to this. */
const SLINGS = stance({ lean: 0.34, twist: -0.7, turn: -0.34, roll: -0.08, crouch: 0.26, rx: 1.7, ry: 3, rz: 1.5, rb: -1.9, ra: -1, rr: OUT + 1, two: 0, x0: -0.14, z0: -0.1, x1: 0.14, z1: 0.16, hx: 0, hy: 0.5 }, UP);
const DRAGS = stance({ lean: 0.4, twist: 0, turn: 0, roll: 0, crouch: 0.28, fwd: 0.02, rx: 1.9, ry: 3.1, rz: 0.1, rb: -1.9, ra: -0.9, z0: 0.06, z1: 0.04, hy: -0.1 }, SLINGS);
const ACROSS = stance({ lean: 0.34, twist: 0.7, turn: 0.4, roll: 0.06, crouch: 0.26, fwd: 0.04, rx: 1.9, ry: 3, rz: 0.2, rb: -1.9, ra: -0.7, z0: 0.34, z1: -0.26, hy: -0.4 }, SLINGS);
/** Everything on him has a hook at the end of it: he shuts his fists on them; out; and in, all of it, whatever it has found. */
const STANDS = stance({ lean: 0.3, twist: 0, turn: 0, crouch: 0.1, rx: 2.1, ry: 2.3, rz: -1.3, two: 0, x0: -0.1, z0: 0.02, x1: 0.1, z1: 0, hx: 0.2 }, CALM);
const GATHERS = stance({ lean: 0.6, crouch: 0.3, hx: 0.36 }, STANDS);
const FLINGS = stance({ lean: -0.16, crouch: 0.12, x0: -0.14, x1: 0.14, hx: -0.34 }, STANDS);
const DRAWS_IN = stance({ lean: -0.3, twist: 0.1, crouch: 0.24, fwd: -0.14, x0: -0.14, z0: 0.3, x1: 0.14, z1: 0.14, hx: 0.24 }, STANDS);

/**
 * And what is not a man's. `left`: how far up the axe his left hand has it. `right`: his right one has hold of it at all. `sunk`: how deep in the floor it may be. `spin`: how far he has gone round.
 * `hold`: how far up the haft his right hand is: 0 as it stands beside him, SHOULDERED as he has it on his shoulder.
 * `arm`: his left fist goes to lx, ly, lz (units); `arms`: both do, the right one to ax, ay, az, and the left one as much to its own side. `off`: the block is not on his back; it is `br`
 * metres of the hall out from him, at `ba` round to his right, and `bh` over the floor. `hauls`: how much there is of the chain that goes up. `out`: how far the six have gone. `lamp`: how bright it is in there.
 */
const SHOULDERED = -12;
const REST = { left: AXE.left, hold: SHOULDERED, right: 1, sunk: 0, spin: 0, arm: 0, gx: -9, gy: 40, gz: 14, arms: 0, ax: 4, ay: 31, az: 17, off: 0, ba: PI, br: 1.6, bh: 1.4, hauls: 0, out: 0, lamp: 1 };
/** Where the block goes: from behind him on his left, out to the end of its chain, across three ways, and home along the floor. */
const SWEEPS = { from: -0.53, to: 0.52, far: 11.2 };
export const MOVES = {
  thedrop: {
    wind: 1.05,
    rows: [[-1.05, null], [-0.76, MEASURES], [-0.66, MEASURES], [-0.38, RAISED], [-0.14, HANGS], [-0.055, OVER, 'in'], [0, SUNK, 'lin'], [0.1, SUNK], [0.46, SUNK], [0.66, HEAVES, 'out'], [0.84, RIGHTS], [1.1, null]],
    more: [[-1.05, null], [-0.76, { hold: -8, left: -18 }], [-0.66, { hold: -8, left: -18 }], [-0.38, { hold: -3, left: -17, lamp: 1.5 }], [-0.14, { hold: -5, left: -18, lamp: 2 }], [-0.02, { hold: -9, left: -19, sunk: 5, lamp: 2.2 }], [0.46, { hold: -9, left: -19, sunk: 5, lamp: 1.4 }], [0.66, { hold: -6, left: -18 }], [0.84, { hold: -3, left: -15 }], [1.1, null]],
  },
  fullround: {
    wind: 1,
    rows: [[-1, null], [-0.6, COILS], [-0.22, TIGHT], [-0.1, FLAT, 'in'], [0.4, FLAT], [0.52, LATE, 'out'], [0.7, LATE], [0.94, RIGHTS], [1.25, null]],
    more: [[-1, null], [-0.6, { hold: -2, left: -14 }], [-0.2, { hold: -7, left: -18, spin: 0.3, lamp: 1.6 }], [0, { hold: -9, left: -19, spin: -0.9, lamp: 2 }, 'in'], [0.16, { hold: -9, left: -19, spin: -3.5, lamp: 2 }, 'lin'], [0.32, { hold: -9, left: -19, spin: -5.5, lamp: 2 }, 'lin'], [0.48, { hold: -9, left: -19, spin: -TAU, lamp: 1.8 }, 'out'], [0.7, { hold: -7, left: -18, spin: -TAU }], [0.94, { hold: -3, left: -15, spin: -TAU }], [1.25, { spin: -TAU }]],
  },
  gibbets: {
    wind: 1.25,
    rows: [[-1.25, null], [-0.84, REACHES], [-0.2, REACHES], [0, HAULS, 'in'], [0.5, HAULS], [1.2, null]],
    more: [[-1.25, null], [-0.84, { hold: 0, arm: 1, gx: -10, gy: 57, gz: 9, hauls: 1 }], [-0.5, { hold: 0, arm: 1, gx: -10, gy: 55.6, gz: 9, hauls: 1 }], [-0.2, { hold: 0, arm: 1, gx: -10, gy: 58, gz: 9, hauls: 1 }], [0, { hold: 0, arm: 1, gx: -9, gy: 20, gz: 17, hauls: 1, lamp: 1.8 }, 'in'], [0.44, { hold: 0, arm: 1, gx: -9, gy: 21, gz: 17, hauls: 1 }], [0.62, { hold: 0, arm: 0.6, gx: -9, gy: 34, gz: 15, hauls: 0 }], [1.2, null]],
  },
  dragblock: {
    wind: 1,
    rows: [[-1, null], [-0.62, SLINGS], [-0.16, SLINGS], [0, DRAGS, 'in'], [0.24, ACROSS, 'lin'], [0.5, ACROSS], [1.24, null]],
    more: [
      [-1, null], [-0.8, { hold: -6 }], [-0.6, { hold: -6, off: 1, ba: -2.5, br: 3.4, bh: 0.5 }], [-0.4, { hold: -6, off: 1, ba: -2.3, br: 4.6, bh: 0 }], [-0.14, { hold: -6, off: 1, ba: -2, br: 5.4, bh: 0 }], [0, { hold: -6, off: 1, ba: SWEEPS.from, br: 11.15, bh: 0.3, lamp: 1.7 }, 'in'],
      [0.12, { hold: -6, off: 1, ba: 0, br: SWEEPS.far, bh: 0.3, lamp: 1.7 }, 'lin'], [0.24, { hold: -6, off: 1, ba: SWEEPS.to, br: 11.15, bh: 0.2, lamp: 1.7 }, 'lin'], [0.42, { hold: -6, off: 1, ba: 0.5, br: 9, bh: 0 }, 'out'], [0.86, { hold: -6, off: 1, ba: 0.4, br: 3, bh: 0.2 }], [1.16, { hold: -8 }], [1.24, null],
    ],
  },
  rackchains: {
    wind: 1.1,
    rows: [[-1.1, null], [-0.92, BESIDE], [-0.72, STANDS], [-0.34, GATHERS], [-0.14, GATHERS], [0, FLINGS, 'in'], [0.14, FLINGS], [0.5, DRAWS_IN], [0.8, DRAWS_IN], [0.98, STANDS], [1.12, BESIDE], [1.35, null]],
    more: [
      [-1.1, null], [-0.72, { hold: 0, right: 0.9, sunk: 4 }], [-0.54, { hold: 0, right: 0, sunk: 4, arms: 1 }], [-0.18, { hold: 0, right: 0, sunk: 4, arms: 1, ax: 3.4, ay: 28, az: 18 }], [0, { hold: 0, right: 0, sunk: 4, arms: 1, ax: 30, ay: 43, az: 7, out: 1, lamp: 1.8 }, 'in'], [0.14, { hold: 0, right: 0, sunk: 4, arms: 1, ax: 31, ay: 44, az: 4, out: 1, lamp: 1.6 }],
      [0.42, { hold: 0, right: 0, sunk: 4, arms: 1, ax: 14, ay: 33, az: 19, out: 0.6 }], [0.72, { hold: 0, right: 0, sunk: 4, arms: 1, ax: -4, ay: 32, az: 16, out: 0 }], [0.84, { hold: 0, right: 0, sunk: 4, arms: 1, ax: 2, ay: 31, az: 17 }], [0.98, { hold: 0, right: 1, sunk: 4 }], [1.12, { hold: 0 }], [1.35, null],
    ],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to himself, by how far into it he is, 0 to 1 ------------------------------------------------------------ */

/** Off comes the block; down he goes on it; so many strokes; and up. */
export const SITS = { off: [0.04, 0.14], down: [0.09, 0.35], up: [0.71, 0.94], on: [0.88, 0.99], first: 0.4, last: 0.68, strokes: 6 };
const unslung = within(...SITS.off, ...SITS.on);
const sits = within(...SITS.down, ...SITS.up);
const hones = within(0.34, SITS.first, SITS.last, 0.72);
/** His right hand lets go of it as it goes over to his left. */
const leaves = within(0.15, 0.2, 0.86, 0.9);
const strokeOf = (u) => clamp((u - SITS.first) / (SITS.last - SITS.first), 0, 0.9999) * SITS.strokes;
/** To where a neck would be; up; and to where it would be again. */
const measures = within(0.06, 0.26, 0.76, 0.94);
const lifted = (u) => within(0.36, 0.46, 0.5, 0.6)(u);
const thinks = within(0.62, 0.66, 0.72, 0.78);
/** One key of the four: down to it, into the lock, this way, and that way; and a look at it. */
export const TRIES = { to: [0.05, 0.2], has: 0.2, in: [0.24, 0.36], turns: [0.4, 0.58], out: [0.6, 0.66], back: [0.76, 0.88], left: 0.88, home: [0.88, 0.98] };
const reaches = within(...TRIES.to, ...TRIES.home);
const unlocks = within(...TRIES.in, ...TRIES.out);
const eyes = within(...TRIES.out, ...TRIES.back);
const turned = (u) => 0.62 * sin(ramp(...TRIES.turns, u) * TAU * 1.5) * (1 - ramp(0.56, 0.6, u));
/** Three knocks; and an ear to it. */
export const KNOCKS = { to: [0.06, 0.26], at: [0.36, 0.41, 0.46], out: 0.48, lit: [0.86, 0.96], back: [0.78, 0.94] };
const calls = within(...KNOCKS.to, ...KNOCKS.back);
const lifts = within(0.2, 0.32, 0.5, 0.6);
const raps = (u) => KNOCKS.at.reduce((a, t) => a + max(0, 1 - Math.abs(u - t) / 0.02), 0);
const listens = within(0.5, 0.6, 0.74, 0.82);
const dark = within(KNOCKS.out, KNOCKS.out + 0.01, ...KNOCKS.lit);

/** On his block, the door across his knees, and the edge of it to his right hand. */
const SAT = stance({ lean: 0.3, twist: 0.12, turn: 0, crouch: 0.38, fwd: -0.32, rx: -1.2, ry: 2.26, rz: -1.2, rb: -0.02, ra: 0.03, rr: OUT, two: 1, x0: -0.14, z0: 0.24, x1: 0.16, z1: 0.18, hx: 0.36, hy: 0.24 }, CALM);
/** It goes round before him to get there. */
const PASSES = stance({ lean: 0.2, twist: 0.2, crouch: 0.12, rx: -1.5, ry: 2.9, rz: 2.5, rb: UPRIGHT, ra: 0, rr: 0.6, two: 1 }, CALM);
const ASIDE = stance({ lean: 0.2, twist: 0.1, crouch: 0.24, fwd: -0.14, rx: -2.5, ry: 2.9, rz: 1, rb: UPRIGHT + 0.3, ra: 0, rr: 1.2, two: 1 }, SAT);
const sitting = (k) => (k < 0.36 ? mix(CALM, PASSES, smooth(k / 0.36)) : k < 0.66 ? mix(PASSES, ASIDE, smooth((k - 0.36) / 0.3)) : mix(ASIDE, SAT, smooth((k - 0.66) / 0.34)));
const MEASURED = stance({ ...MEASURES, lean: 0.36, crouch: 0.12, hx: 0.16 }, CALM);
/** It stands before him, with its door to his face. */
const CALLER = stance({ lean: 0.14, twist: 0.02, turn: 0, crouch: 0.03, rx: 1.24, ry: 2.5, rz: 1.96, rb: UPRIGHT, ra: 0, rr: LEADS, hx: 0.02 }, CALM);
const mixed = (to, k, more = {}) => Object.fromEntries(Object.keys(to).filter((c) => to[c] !== CALM[c] || c in more).map((c) => [c, lerp(CALM[c], to[c], k) + (more[c] || 0)]));

export const MORDRAKE_KIND = {
  calm: CALM, up: UP,
  poses: { RIGHTS, BESIDE, STRUCK, MEASURES, RAISED, HANGS, OVER, SUNK, HEAVES, COILS, TIGHT, FLAT, LATE, REACHES, HAULS, SLINGS, DRAGS, ACROSS, STANDS, GATHERS, FLINGS, DRAWS_IN, SAT, MEASURED, CALLER },
  run: { lean: 0.36, crouch: 0.06, rb: -2.1 },
  habits: [
    ({ into: u }) => { const s = strokeOf(u); const h = hones(u); return mixed(sitting(sits(u)), 1, { lean: 0.05 * sin(s * TAU) * h, hx: 0.08 * h, hy: 0.06 * sin(s * TAU) * h }); },
    ({ into: u }) => { const [k, l, q] = [measures(u), lifted(u), thinks(u)]; return mixed(MEASURED, k, { ry: 0.9 * l * k, rz: -0.3 * l * k, rb: -0.24 * l * k, lean: -0.12 * l * k, hz: 0.2 * q, hx: 0.06 * q, hy: 0.1 * sin(u * 120) * q }); },
    ({ into: u }) => { const [k, n, e] = [reaches(u), unlocks(u), eyes(u)]; return { hx: CALM.hx + 0.34 * n + 0.12 * e, hy: -0.12 * k, hz: 0.12 * n - 0.16 * e, lean: CALM.lean - 0.05 * n, twist: 0.04 + 0.06 * k }; },
    ({ into: u }) => { const [k, l] = [calls(u), listens(u)]; return mixed(CALLER, k, { lean: 0.12 * l * k, hy: 0.86 * l * k, hz: 0.14 * l * k, hx: 0.1 * l * k - 0.03 * raps(u), twist: 0.08 * lifts(u) }); },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 1.5, every: 9.4, slouch: 0.04 },
  each: (m, dt, C, s, wind, blow) => his(m, dt, C, now(m, C, s, wind, blow)),
  fall: { gone: 0 },
};
const habitsOf = (m) => MORDRAKE_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
const NONE = [0, 0, 0, 0];
/** What he has in hand. */
function now(m, C, s, wind, blow) {
  const O = MOVES[blow];
  const u = C.into ?? 0;
  if (O && s != null) return { ...along(O.more, REST, s, wind, O.wind), O, blow, own: NONE, u, s, w: s < 0 ? (s * O.wind) / wind : s };
  const own = habitsOf(m);
  const N = { ...REST, s: null, own, u };
  const sat = own[0] * ramp(0.2, 0.6, sits(u));
  N.left = lerp(N.left, 9.4, sat);
  N.right = 1 - own[0] * leaves(u);
  N.hold = SHOULDERED * smooth(clamp(m.man?.up || 0, 0, 1)) - 8 * own[1] * measures(u);
  N.left = lerp(N.left, -18, own[1] * measures(u));
  N.lamp = 1 - 0.96 * own[3] * dark(u);
  return N;
}
/** What he keeps from one frame to the next. */
export const bodyOf = (m) => (m.scaffold ||= { up: 0, sway: { x: { x: 0, v: 0 }, z: { x: 0, v: 0 } }, shook: 0, lit: 0.9, lamp: 1, roll: 0, ahead: 0, hold: 0, out: 0, cages: [] });

const _a = new Vector3();
const _b = new Vector3();
const _d = new Vector3();
const _p = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _t = new Quaternion();
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const ONE = new Vector3(1, 1, 1);
const units = (o, x, y, z) => o.set(x * U, y * U, z * U);
const { grips, nearer, sways } = bothHands(U, B0);
const LIMB = [B0.arm * U, B0.grip * U];
const groundOf = (m) => (m.model.walk?.drop || 0) / (m.baseScale || 1);
/** How many metres of him there are to one of the hall's. */
const sizeOf = (m) => m.baseScale || 2.2;
const AWAY = new Matrix4().makeScale(0, 0, 0).setPosition(0, HIP * U, 0);

/* ------------------------------------------------------------ his axe ------------------------------------------------------------ */

/**
 * What of him it is not to go through, going from one hold to the next: [whose, how high the middle of it is, half as wide, as high, as deep], in units. Wherever the haft of it, or the
 * near corner of its head, would be in there, all of it is as far before him as it has to be not to.
 */
const KEEP = [['head', 5, 6.6, 9.6, 7.2], ['body', 6, 9.8, 12, 9], ['legL', -4, 5.4, 9, 6], ['legR', -4, 5.4, 9, 6]];
const HAFT = [];
for (let y = AXE.foot; y <= AXE.head[1]; y += 2) HAFT.push([y, 0], ...(y > AXE.head[0] ? [[y, -6], [y, 8]] : []));
function before(m, dt, pole, w) {
  const { root, parts: p } = m.model;
  const B = bodyOf(m);
  let all = 0;
  for (let turn = 0; turn < 2; turn++) {
    let most = 0;
    for (const [who, up, a, b, c] of KEEP) {
      placeOf(p[who], root, _m).invert();
      for (const [y, z] of HAFT) {
        const q = units(_a, 0, y, z).applyQuaternion(pole.quaternion).add(pole.position).applyMatrix4(_m).divideScalar(U);
        const k = 1 - (q.x / a) ** 2 - ((q.y - up) / b) ** 2;
        // (Behind him it may be.)
        if (k > 0) most = max(most, (c * k ** 0.5 - q.z) * ramp(-1.7 * c, -c, q.z));
      }
    }
    if (most <= 0) break;
    most = min(most, 14) * w;
    pole.position.z += most * U;
    all += most;
  }
  // It gets there soon, and not at once.
  B.ahead = lerp(B.ahead, all, soon(dt, all > B.ahead ? 40 : 20));
  pole.position.z += (B.ahead - all) * U;
}
function wields(m, dt, C, N) {
  const B = bodyOf(m);
  const { parts: p, fighter: F, walk: W } = m.model;
  const { sp } = m.fighting;
  const { pole } = p;
  const hurt = clamp(C.hk || 0, 0, 1);
  const ground = groundOf(m);
  units(pole.position, sp.rx * 10, sp.ry * 10, sp.rz * 10);
  // While he has hold of it, it goes with him; and on its foot it stays where it was put.
  const holds = smooth(clamp(N.right, 0, 1));
  pole.position.addScaledVector(sways(m, _a), holds);
  // From where it stands to his shoulder it comes up and round before that.
  const over = N.s == null && !m.dead ? sin(smooth(clamp(B.up, 0, 1)) * PI) : 0;
  pole.position.add(units(_a, 3 * over, 2 * over, 3 * over));
  // He takes it up off its foot to go anywhere, and it sways as he does; and he has it clear of his knees.
  const goes = N.s == null && !m.dead ? smooth(clamp(C.pace * 3, 0, 1)) : 0;
  pole.position.add(units(_a, 1.4 * goes * (1 - B.up), lerp(2.6, 0.6, B.up) * goes, 0));
  if (hurt > B.shook + 0.2) { B.sway.x.v -= 2.4; B.sway.z.v += 2; }
  B.shook = hurt;
  // The head of it is a door: it starts late, and stops late.
  const late = clamp((m.accAlong || 0) * 0.02 + 0.05 * sin(C.a * 2) * C.pace * goes, -0.2, 0.2);
  const side = clamp(-(m.yawRate || 0) * 0.05 - 0.05 * sin(C.a) * C.pace * goes, -0.2, 0.2);
  pointed(sp, 0, pole.quaternion).premultiply(_q.setFromAxisAngle(X, clamp(spring(B.sway.x, late, 70, 9, dt), -0.4, 0.4))).premultiply(_q.setFromAxisAngle(Z, clamp(spring(B.sway.z, side, 70, 9, dt), -0.4, 0.4)));
  // Where he has hold of it is where that is to be.
  if (N.hold) pole.position.addScaledVector(_a.set(0, 1, 0).applyQuaternion(pole.quaternion), -N.hold * U);
  const two = smooth(clamp(sp.two, 0, 1)) * (1 - N.arm) * (1 - N.arms);
  nearer(m, [['L', N.left, two], ['R', N.hold, holds]], true);
  // (Over his knee it is beside him, and as near as it gets.)
  before(m, dt, pole, 1 - N.own[0] * ramp(0.62, 0.8, sits(N.u)));
  let low = Infinity;
  for (const v of m.model.pole) low = min(low, _a.copy(v).applyQuaternion(pole.quaternion).y);
  pole.position.y = max(pole.position.y, ground + 0.01 - N.sunk * U - low);
  /* Round he goes, and it goes with him. */
  if (N.spin) {
    const b = F.base;
    b.rotation.y += N.spin;
    b.position.applyAxisAngle(Y, N.spin);
    pole.position.applyAxisAngle(Y, N.spin);
    pole.quaternion.premultiply(_q.setFromAxisAngle(Y, N.spin));
  }
  const round = N.spin < -0.35 && N.spin > -TAU + 0.05 ? 1 : 0;
  const tip = p.hip.rotation.x;
  W.soft = round || W.legs[0].held ? 0 : 0.02;
  W.legs.forEach((L, i) => {
    L.held = round;
    L.tilt = tip;
    // One foot, and the other.
    if (round) { const up = max(0, sin(N.spin * 1.5 + i * PI)); p[i ? 'legR' : 'legL'].rotation.x -= 0.55 * up; p[i ? 'kneeR' : 'kneeL'].rotation.x += 0.9 * up; }
  });
  grips(m, 'R', N.hold, holds);
  grips(m, 'L', N.left, two);
}

/* ------------------------------------------------------------ his hands, when they have something else to do ------------------------------------------------------------ */

/** Along the edge of it, from the near end to the far one: where his stone goes, on the axe. */
const honed = (k, out) => units(out, 0, lerp(13, 27, k), AXE.edge[2] - ((lerp(13, 27, k) - 27) / 19.6) ** 2 * 6.6);
const SPARE = 1;
function hands(m, N) {
  const { parts: p } = m.model;
  const { own, u } = N;
  const T = clock(m);
  p.stone.visible = false;
  p.held.visible = false;
  if (N.arm > 0.002) {
    const w = smooth(clamp(N.arm, 0, 1));
    armTo(m, 'L', LIMB, units(_v, N.gx, N.gy, N.gz), _w.set(-1, -0.3, -0.4), w);
    closeOn(m, 'L', _w.set(0, 1, 0.05), w);
  }
  if (N.arms > 0.002) {
    const w = smooth(clamp(N.arms, 0, 1));
    const wide = ramp(8, 26, N.ax);
    for (const [k, s] of [['R', 1], ['L', -1]]) {
      // One goes over the other as he folds them.
      armTo(m, k, LIMB, units(_v, s * N.ax, N.ay + (N.ax < 3 ? s * 1.6 : 0), N.az + (N.ax < 3 ? s * 1.4 : 0)), _w.set(s, -0.5 + 0.6 * wide, -0.5), k === 'R' ? w * (1 - N.right) : w);
      closeOn(m, k, _w.set(0.2 * s, 0.3 + 0.7 * wide, 1 - wide), w * (k === 'R' ? 1 - N.right : 1));
    }
  }
  if (N.off > 0.3 && N.s != null) {
    // The chain has his arm out straight the way the block is.
    const w = smooth(ramp(0.3, 1, N.off));
    placed(m, p.body, _a, p.armL.position.x, p.armL.position.y, p.armL.position.z);
    _d.copy(p.block.position).sub(_a);
    _d.y -= 2 * U;
    _d.normalize();
    armTo(m, 'L', LIMB, _v.copy(_a).addScaledVector(_d, 21 * U), _w.set(-1, -0.4, 0), w);
    closeOn(m, 'L', _w.copy(_d), w);
  }
  /* The stone, down the edge and back. */
  const h = own[0] * hones(u);
  const near = own[0] * within(0.32, 0.36, 0.7, 0.74)(u);
  if (near > 0.002) {
    const s = strokeOf(u);
    const f = s - floor(s);
    // Away from him it bites; it is lifted to come back.
    const down = f < 0.6;
    const k = down ? smooth(f / 0.6) : 1 - smooth((f - 0.6) / 0.4);
    honed(k, _a).applyQuaternion(p.pole.quaternion).add(p.pole.position);
    _d.set(0, 1, 0).applyQuaternion(p.pole.quaternion);
    _p.set(0, 0, 1).applyQuaternion(p.pole.quaternion);
    p.stone.visible = near > 0.5;
    p.stone.position.copy(_a).addScaledVector(_p, (0.6 + (down ? 0 : 1.6 * sin(((f - 0.6) / 0.4) * PI))) * U).y += 0.8 * U;
    _q.setFromUnitVectors(Y, _d);
    p.stone.quaternion.copy(_q);
    armTo(m, 'R', LIMB, _v.copy(p.stone.position).add(units(_w, 0.8, 1.2, -0.6)), _w.set(1, 0.4, -0.5), smooth(h));
    closeOn(m, 'R', _w.copy(_d), smooth(h));
    sparks(m, p.stone.position, down && h > 0.6 && f > 0.06);
  }
  /* A key: from the end of its chain, into the lock, and before his eyes. */
  const w = own[2] * reaches(u);
  if (w > 0.002) {
    const [n, e, g] = [smooth(unlocks(u)), smooth(eyes(u)), smooth(1 - ramp(...TRIES.home, u))];
    placed(m, p.keys[SPARE], _a, 0, -1.4 * U, 0);
    placed(m, p.lock, _b, 0, -2.7 * U, (KEY + 0.6 - 2.6 * n) * U);
    _v.copy(_a).lerp(_b, n);
    placed(m, p.head, _b, -3 * U, 1 * U, 13 * U);
    _v.lerp(_b, e);
    // From the one to the other it comes out round him.
    _v.add(units(_w, -2.4, 0, 5).multiplyScalar(4 * n * (1 - n) + 4 * e * (1 - e) * (1 - n)));
    armTo(m, 'L', LIMB, _v, _w.set(-1, -0.6, 0), smooth(clamp(w, 0, 1)) * g);
    const has = own[2] > 0.5 && u > TRIES.has && u < TRIES.left;
    if (has) {
      const hand = placed(m, p.handL, _a, 0, 0, 0);
      p.held.visible = true;
      p.held.position.copy(hand);
      // In the lock it points at him; before his eyes it hangs, and turns.
      p.held.quaternion.setFromAxisAngle(Y, 0.5 * sin(T * 2.4) * e).multiply(_q.setFromAxisAngle(X, (PI / 2) * n * (1 - e)));
      p.held.quaternion.multiply(_q.setFromAxisAngle(Y, turned(u)));
      closeOn(m, 'L', _w.set(0, 0, 1).applyQuaternion(p.held.quaternion), w * 0.7);
    }
    p.keys[SPARE].visible = !has;
  } else p.keys[SPARE].visible = true;
  /* His knuckles, on the door. */
  const k = own[3] * lifts(u);
  if (k > 0.002) {
    const hit = raps(u);
    _a.set(AXE.ring[0], (AXE.ring[1] - 3.4) * U, 9 * U).applyMatrix4(_m.compose(p.pole.position, p.pole.quaternion, ONE));
    _d.set(-1, 0, 0).applyQuaternion(p.pole.quaternion);
    if (_d.z > 0) _d.negate();
    _a.set(0, (AXE.ring[1] - 3.4) * U, 8 * U).applyMatrix4(_m).addScaledVector(_d, (4.4 + 5 * (1 - hit)) * U);
    armTo(m, 'L', LIMB, _a, _w.set(-1, -0.8, -0.1), smooth(clamp(k, 0, 1)));
    closeOn(m, 'L', _w.set(0.2, 1, 0.3), k);
  }
}
const HOT = [0xfff0c0, 0xffb048, 0xff7a28];
function sparks(m, at, on) {
  const g = m.game;
  if (!on || !g?.fx?.emit) return;
  for (const { R } of monsterEvents(m, 'hones', 34, true)) {
    m.model.root.localToWorld(_v.copy(at));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.2) * 1.6, 0.4 + R() * 1.2, 0.8 + R() * 1.6, HOT[(R() * 3) | 0], 0.05 + 0.05 * R(), 0.4, 7);
  }
}

/* ------------------------------------------------------------ the block ------------------------------------------------------------ */

const SLUNG = new Quaternion().setFromAxisAngle(X, -PI / 2);
/** Behind him on the floor, for him to sit on. */
const STOOL = [0, BLOCK.high / 2, -9.6];
/** Before him, for his neck. */
const LAID = [0, BLOCK.high / 2, 21.4];
function blocks(m, dt, N) {
  const { root, parts: p } = m.model;
  const B = bodyOf(m);
  const { block } = p;
  const ground = groundOf(m);
  placeOf(p.body, root, _m).multiply(_n.compose(units(_v, ...BLOCK.back), SLUNG, ONE));
  _m.decompose(block.position, block.quaternion, _w);
  block.scale.setScalar(1);
  const sat = N.own[0] * unslung(N.u);
  if (sat > 0) {
    // Round his left side, and down.
    const k = smooth(clamp(sat, 0, 1));
    block.position.lerp(units(_v, ...STOOL).setY(_v.y + ground), k).add(units(_w, -11 * sin(k * PI), 1.5 * sin(k * PI), -5 * sin(k * PI)));
    block.quaternion.slerp(_q.identity(), k);
  }
  if (N.off > 0) {
    const k = smooth(clamp(N.off, 0, 1));
    const by = 1 / sizeOf(m);
    const r = N.br * by;
    // On its side, to run; and it rolls, as far as it goes.
    const goes = hypot(r * sin(N.ba) - (B.bx ?? 0), r * cos(N.ba) - (B.bz ?? 0));
    B.bx = r * sin(N.ba);
    B.bz = r * cos(N.ba);
    B.roll += clamp(goes / (BLOCK.wide * U), 0, 1.2) * (N.br > 9 ? 1 : 0.5);
    _v.set(B.bx, ground + (BLOCK.wide + 0.9) * U + N.bh * by, B.bz);
    const arc = sin(k * PI);
    block.position.lerp(_v, k).add(units(_w, -9 * arc, 2 * arc, 0));
    _q.setFromAxisAngle(Y, N.ba).multiply(_r.setFromAxisAngle(Z, PI / 2)).multiply(_t.setFromAxisAngle(Y, B.roll));
    block.quaternion.slerp(_q, k);
  } else B.roll = 0;
}

/* ------------------------------------------------------------ chains ------------------------------------------------------------ */

const LINKS = 216;
/** How big the great ones are to those he wears. */
const GREAT = 1.35;
/** Links from `a` to `b`, from the `i`th on, hung down by `sag`; how many have been used. */
function strung(m, i, a, b, { size = GREAT, sag = 0, most = LINKS } = {}) {
  const { links } = m.model.parts;
  const long = a.distanceTo(b) + 2 * sag;
  const n = min(most, ceil(long / (LINK * size * U)), LINKS - i);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    _d.copy(b).sub(a);
    _d.y -= sag * 4 * (1 - 2 * t);
    _q.setFromUnitVectors(Y, _d.normalize());
    if ((i + k) % 2) _q.multiply(_r.setFromAxisAngle(Y, PI / 2));
    _p.copy(a).lerp(b, t).y -= sag * 4 * t * (1 - t);
    place(links, i + k, _n.compose(_p, _q, _w.setScalar(size)));
  }
  return i + n;
}
/** From where the six go to where they end, `out` of the way: each as [how far round to his right, x, y, z]. */
const _ends = Array.from({ length: 6 }, () => new Vector3());
export const RACK = { n: 6, far: 13.4 };
export function rackAt(m, k, out, v) {
  const a = (k / RACK.n) * TAU;
  const by = 1 / sizeOf(m);
  const r = (1.5 + (RACK.far - 1.5) * out) * by;
  return v.set(sin(a) * r, groundOf(m) + (2.3 * (1 - out) + 0.24) * by, cos(a) * r);
}
const _f = new Vector3();
const _g = new Vector3();
function chains(m, N) {
  const { root, parts: p } = m.model;
  const B = bodyOf(m);
  const by = 1 / sizeOf(m);
  let i = 0;
  const fist = (k, v) => placed(m, p[`hand${k}`], v, 0, 0, 0);
  if (N.hauls > 0.01) {
    // Up into the dark; and what he has pulled down of it lies by his foot.
    fist('L', _f);
    _g.copy(_f).add(_v.set(-0.5 * by, (9.4 - 1) * by, 0));
    _g.lerpVectors(_f, _g, clamp(N.hauls, 0, 1));
    i = strung(m, i, _f, _g);
    const slack = clamp((58 * U - _f.y) / (38 * U), 0, 1);
    if (slack > 0.1) i = strung(m, i, _f, _g.set(_f.x - 3 * U, max(groundOf(m) + 1.2 * U, _f.y - 40 * U * slack), _f.z + 2 * U), { sag: 0.6 * U * slack });
  }
  // Five more, and they are what it goes to.
  if (N.blow === 'gibbets') for (const c of B.cages || []) { root.worldToLocal(_f.copy(c)); i = strung(m, i, _f, _g.copy(_f).setY(max(_f.y + 0.1, 13 * by))); }
  if (N.off > 0.1) {
    fist('L', _f);
    _g.copy(p.block.position);
    _v.copy(_f).sub(_g).normalize();
    i = strung(m, i, _f, _g.addScaledVector(_v, (BLOCK.wide + 0.6) * U));
  }
  if (N.own[0] * unslung(N.u) > 0.02 && N.own[0] * unslung(N.u) < 0.98) { fist('L', _f); i = strung(m, i, _f, p.block.position, { size: 1 }); }
  if (p.held.visible) { placed(m, p.body, _f, ENDS[SPARE][0] * U, ENDS[SPARE][1] * U, ENDS[SPARE][2] * U); i = strung(m, i, _f, p.held.position, { size: 0.6, sag: 3 * U }); }
  if (N.out > 0.01) {
    for (let k = 0; k < RACK.n; k++) {
      rackAt(m, k, N.out, _ends[k]);
      fist(sin((k / RACK.n) * TAU) > -0.01 ? 'R' : 'L', _f);
      i = strung(m, i, _f, _ends[k], { sag: 2 * U * (1 - N.out) });
    }
  }
  for (let k = i; k < max(i, B.strung || 0); k++) place(p.links, k, AWAY);
  B.strung = i;
  for (const o of p.links) o.visible = i > 0;
}

/* ------------------------------------------------------------ what hangs on him ------------------------------------------------------------ */

function hangs(m, dt, C) {
  const { fighter: F, parts: p } = m.model;
  const T = clock(m);
  const [fb, lr] = drift(m, C, T);
  p.keys.forEach((o, i) => plumb(m, `key${i}`, o, dt, { x: fb * (1.3 + 0.2 * i), z: lr * (1.6 + 0.2 * i) + 0.03 * sin(T * 1.1 + i * 2), low: i < 2 ? -1.6 : -0.3, high: i < 2 ? 0.2 : 1.4, stiff: 70 + i * 9, damp: 3.6 }));
  plumb(m, 'lock', p.lock, dt, { x: fb * 0.5, z: lr * 0.9 + 0.02 * sin(T * 0.9), low: -1.3, high: 0.05, stiff: 90, damp: 5 });
  plumb(m, 'rag', p.rag, dt, { x: fb * 1.2 + 0.05, z: lr * 1.2 + 0.04 * sin(T * 0.8), low: 0, high: 1.4, stiff: 40, damp: 4.4 });
  // The plate on his shoulder rides on it, and goes some of the way with his arm.
  p.pad.quaternion.identity().slerp(p.armR.quaternion, 0.36);
  const high = F.base.position.y / U - groundOf(m) / U;
  p.skirts.scale.y = clamp((high - 1.2) / 17, 0.36, 1);
}
function shines(m, dt, N) {
  const B = bodyOf(m);
  const T = clock(m);
  const { fire, parts: p } = m.model;
  const rage = m.raging ? 0.4 : 0;
  B.lit = lerp(B.lit, 0.8 + 0.12 * B.up + rage + (N.s != null ? 0.24 : 0) + 0.04 * sin(T * 1.7), soon(dt, 12));
  fire.color.setRGB(min(1.5, B.lit), B.lit * B.lit * 0.9, B.lit * B.lit * 0.9);
  // Somebody is walking about in there with a candle.
  const walks = 0.09 * sin(T * 0.9) + 0.06 * sin(T * 2.3 + 1);
  B.lamp = lerp(B.lamp, (N.lamp + walks * min(1, N.lamp)) * (1 + rage * 0.6), soon(dt, N.lamp < 0.5 ? 40 : 14));
  p.lamp.color.setRGB(min(1.7, B.lamp), min(1.4, 0.88 * B.lamp), min(1.4, 0.88 * B.lamp));
}

/** Everything of his that is not a man's, this frame. */
function his(m, dt, C, N) {
  const B = bodyOf(m);
  B.up = m.man?.up || 0;
  // (His hand slides; it is not somewhere else.)
  if (N.s == null) N.hold = lerp(B.hold, N.hold, soon(dt, 14));
  B.hold = N.hold;
  B.out = N.out;
  wields(m, dt, C, N);
  blocks(m, dt, N);
  hands(m, N);
  hangs(m, dt, C);
  chains(m, N);
  shines(m, dt, N);
}
/** Each foot, as it is set down. */
function tread(m, L) {
  const g = m.game;
  g?.fx?.dust?.(L.x, L.y, L.z, m.model.walk.speed > 1 ? 3 : 1, 1.1, 0x6a5e5a);
}

/* ------------------------------------------------------------ and lets go ------------------------------------------------------------ */

/** The block before him; up with the axe, and it goes on; down on his knees; his head on it, and his hands behind him; and he waits. */
export const DONE = { off: [0.12, 0.5], dips: [0.5, 0.72], throws: [0.72, 0.92], flies: 0.9, kneels: [0.98, 1.5], bows: [1.5, 2.1], binds: [1.36, 2.06], falls: [2.66, 3], rolls: [3, 4.05], slumps: [3.04, 3.6], gone: 4.7 };
const DIPS = stance({ lean: 0.4, twist: 0, turn: 0, crouch: 0.26, rx: 0.7, ry: 2.2, rz: 2.2, rb: UPRIGHT + 0.1, ra: 0, rr: 0.5, two: 1, x0: -0.1, z0: 0.02, x1: 0.1, z1: -0.02, hx: 0.1 }, UP);
const THROWS = stance({ lean: -0.18, crouch: -0.03, ry: 5.2, rz: 1.7, rb: UPRIGHT, hx: -0.6 }, DIPS);
const KNEELS = stance({ lean: 0.14, twist: 0, turn: 0, tip: 0.02, crouch: 0.49, two: 0, x0: -0.04, z0: -0.44, x1: 0.04, z1: -0.42, hx: -0.3 }, UP);
const BOWS = stance({ lean: 1.2, tip: 0.24, crouch: 0.47, fwd: 0, hx: 0.5 }, KNEELS);
const SLUMPS = stance({ lean: 1.26, tip: 0.2, crouch: 0.52, roll: 0.05 }, BOWS);
/** Where the axe ends up: across the block, and how far in. */
const FELL = { x: 27, y: BLOCK.high + 23.4, z: 20.6, from: 150 };
export function letsGo(m, dt, u) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (m.model.walk) { m.model.walk.drop = 0; for (const L of m.model.walk.legs) L.held = 0; }
  B.up = 1;
  let pose = mix(STRUCK, DIPS, ramp(...DONE.off, u));
  pose = mix(pose, THROWS, smooth(ramp(...DONE.throws, u)));
  pose = mix(pose, KNEELS, smooth(ramp(...DONE.kneels, u)));
  pose = mix(pose, BOWS, smooth(ramp(...DONE.bows, u)));
  pose = mix(pose, SLUMPS, smooth(ramp(...DONE.slumps, u)));
  const C = poseFighter(m, dt, pose, { t: clock(m) + u, hk: 0, look: 0, rate: 16, calm: 0, breaths: 0.9 * (1 - ramp(2.9, 3, u)) });
  C.hk = 0;
  C.pace = 0;
  hangCloth(m, dt);
  /* Off his back, over his left shoulder, and down before him. */
  placeOf(p.body, root, _m).multiply(_n.compose(units(_v, ...BLOCK.back), SLUNG, ONE));
  _m.decompose(p.block.position, p.block.quaternion, _w);
  const k = smooth(ramp(...DONE.off, u));
  p.block.position.lerp(units(_v, ...LAID), k).add(units(_w, -26 * sin(k * PI), 12 * sin(k * PI), 0));
  p.block.quaternion.slerp(_q.identity(), k);
  const had = u < 0.6;
  /* The axe. */
  const { pole } = p;
  const N = { ...REST, hold: lerp(B.hold, 0, k), s: null, own: NONE, u: 0, lamp: u < DONE.falls[1] ? 1.5 : 0.06 };
  p.stone.visible = p.held.visible = false;
  if (u < DONE.flies) {
    wields(m, dt, C, N);
    B.flung = pole.position.clone();
  } else {
    const from = B.flung || units(new Vector3(), 7, 52, 17);
    const t = u - DONE.flies;
    pole.visible = true;
    if (u < DONE.falls[0]) {
      pole.position.copy(from).y += (190 * t - 20 * t * t) * U;
      pole.quaternion.setFromAxisAngle(Y, 0.5 + t * 3);
      pole.visible = t < 0.95;
    } else {
      const f = clamp((u - DONE.falls[0]) / (DONE.falls[1] - DONE.falls[0]), 0, 1);
      units(pole.position, FELL.x, FELL.y + FELL.from * (1 - f * f), FELL.z);
      // It turns as it comes, and is edge down when it is there; and shakes.
      const rest = u > DONE.falls[1] ? 0.06 * Math.exp(-(u - DONE.falls[1]) * 6) * sin((u - DONE.falls[1]) * 60) : 0;
      pole.quaternion.setFromAxisAngle(Y, -PI / 2).multiply(_q.setFromAxisAngle(X, PI / 2 - 0.05 + rest + TAU * (1 - f)));
    }
    for (const L of m.model.walk?.legs || []) L.tilt = p.hip.rotation.x;
  }
  /* His arms: with the block; up after the axe; and behind his back. */
  if (had) armTo(m, 'L', LIMB, _v.copy(p.block.position).add(units(_a, -4, 6, 0)), _w.set(-1, -0.2, -0.3), smooth(clamp(u / 0.12, 0, 1)) * (1 - ramp(0.48, 0.6, u)));
  const looks = ramp(DONE.flies, DONE.flies + 0.04, u) * (1 - smooth(ramp(1, 1.4, u)));
  const binds = smooth(ramp(...DONE.binds, u));
  const drops = smooth(ramp(...DONE.slumps, u));
  for (const [q, s] of [['R', 1], ['L', -1]]) {
    if (looks > 0) armTo(m, q, LIMB, units(_v, s * 9, 56, 12), _w.set(s, -0.4, 0), looks);
    if (binds > 0) {
      placed(m, p.body, _v, s * 3.4 * U, (4.6 + s * 1.2) * U, -11.2 * U);
      armTo(m, q, LIMB, _v.lerp(units(_a, s * 15, 2.2, 9), drops), _w.set(s, 0.7 * (1 - drops) + 0.1, 0.2), binds);
      closeOn(m, q, _w.set(s, 0.2, 0.1), binds);
    }
  }
  hangs(m, dt, C);
  chains(m, { ...N, off: 0, hauls: 0 });
  /* There is nobody in the hood. */
  const r = clamp((u - DONE.rolls[0]) / (DONE.rolls[1] - DONE.rolls[0]), 0, 1);
  const gone = u > DONE.rolls[0];
  p.head.visible = !gone;
  p.hood.visible = gone;
  if (gone) {
    if (!B.hood) { placeOf(p.head, root, _m); B.hood = { at: new Vector3(), q: new Quaternion() }; _m.decompose(B.hood.at, B.hood.q, _w); }
    // Off the edge of the block, and round, and it stops with its open end to whoever is there.
    const go = 1 - (1 - r) ** 2;
    _q.copy(B.hood.q).slerp(_r.setFromAxisAngle(X, PI / 2), smooth(clamp(r * 4, 0, 1)));
    _q.premultiply(_r.setFromAxisAngle(X, PI * go));
    p.hood.quaternion.copy(_q).multiply(_r.setFromAxisAngle(Y, 0.16 * go));
    p.hood.position.copy(B.hood.at).lerp(units(_v, -2, 0, 52), go);
    let low = Infinity;
    for (const v of m.model.brim) low = min(low, _a.copy(v).applyQuaternion(p.hood.quaternion).y);
    const hop = max(0, sin(clamp(r / 0.34, 0, 1) * PI)) * 3 * U;
    p.hood.position.y = max(lerp(B.hood.at.y, 0, ramp(0.08, 0.34, r)) + hop, 0.004 - low);
  }
  shines(m, dt, N);
  if (gone) m.model.fire.color.setScalar(max(0.06, 1 - (u - DONE.rolls[0]) * 4));
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: B0, burns: true, fists: true, kind: MORDRAKE_KIND, skirts: 'apron', skirtTop: -1.2,
  hem: { stiff: 76, damp: 7.5, wide: 0.2 }, gait: { stride: 0.9, lift: 0.12, swing: 0.5, wide: 0.05, round: 0.6 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.hip.rotation.order = 'YXZ';
    p.pad = hang(p.body, B0.shoulder, 'pauldron');
    p.lock = hang(p.body, LOCK, 'lock');
    p.bow = hang(p.lock, [0, 0, 0], 'shackle');
    p.keys = ENDS.map((at, i) => { const o = hang(p.body, at, 'key'); o.scale.setScalar(i < 2 ? 1.1 : 0.95); return o; });
    p.rag = hang(p.hip, [8.6, 1, -5.4], 'rag');
    p.pole = hang(root, [CALM.rx * 10, CALM.ry * 10, CALM.rz * 10], 'axe');
    p.block = hang(root, [0, HIP, 0], 'block');
    p.stone = hang(root, [0, HIP, 0], 'stone');
    p.held = hang(root, [0, HIP, 0], 'key');
    p.held.scale.setScalar(1.1);
    p.hood = hang(root, [0, HIP, 0], 'head');
    p.stone.visible = p.held.visible = p.hood.visible = false;
  },
};
export function buildMordrake() {
  const form = mordrakeForm();
  const model = buildMan(form, LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  model.walk.busy = /wind|thedrop|fullround|gibbets|dragblock|rackchains|recover|stagger/;
  model.walk.tread = tread;
  // The light behind that window is its own.
  p.lamp = model.fire.clone();
  p.pole.traverse((o) => { if (o.isMesh && o.material === model.fire) o.material = p.lamp; });
  p.strikers = [{ node: p.pole, kind: 'blade' }];
  p.bust = p.head;
  model.pole = cornersOf(p.pole);
  model.brim = cornersOf(p.hood);
  p.links = many(root, form, 'link', model.mat, model.fire, LINKS);
  for (let i = 0; i < LINKS; i++) place(p.links, i, AWAY);
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
