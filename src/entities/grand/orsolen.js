import { Matrix4, Quaternion, Vector3 } from 'three';
import { hash3 } from '../../engine/voxel.js';
import { after, bendy, ripple, rippling } from '../adrift.js';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { ends } from '../crabLegs.js';
import { clock } from '../elfRig.js';
import { dropHeld, hangCloth, placeOf, poseFighter } from '../fighterMoves.js';
import { placed } from '../handTo.js';
import { buildMan, drift, stance } from '../man.js';
import { plumb } from '../plumb.js';
import { mix } from '../tornBlock.js';
import { armTo, bladeTo, closeOn, turnedAs, wayTo } from './bladeArms.js';
import { along } from './fighterBody.js';
import { BEARD, CHART, DIAL, EYES, GLOBE, JAW, LENSES, ORSOLEN_BONES, ORSOLEN_U, orsolenForm, SPANNER, STAFF, WORK } from './orsolenForm.js';

/**
 * How Orsolen, the Mad Starwright, goes about it (his body is src/entities/grand/orsolenForm.js; what he does to the hall is
 * src/entities/grand/bosses/starwright.js).
 *
 * He was tall once. He goes on three legs, the Armillary being the third of them, and in a hurry; and he is never doing only one thing. Wheels and worlds go
 * round him whichever way he is facing, and come after him when he moves; his collar goes on by a tooth to the second; the two eyes behind his glasses do not always
 * look at the same thing, and he has three more glasses to bring down before them. Where the staff and the spanner are is worked out first, and his arms go to them.
 *
 * Left alone, he counts something on the ceiling and loses his place; he gets at an itch under his cap with the spanner; he stops one of his worlds in front of
 * his nose, has a look at it, and sends it off again; and he gives the Armillary a turn by its wheel, to see it go. Struck down, he goes through his robe, for he has
 * just thought where it is; and there it is; and he reads it, and is delighted.
 */
const { abs, cos, exp, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
const U = ORSOLEN_U;
const B0 = ORSOLEN_BONES;
const SIDES = [['L', -1], ['R', 1]];
const fract = (v) => v - floor(v);
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const bump = (at, wide, u) => { const v = abs(u - at) / wide; return v < 1 ? (1 - v * v) ** 2 : 0; };

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

/** Bent, with his head stuck out before him. */
const CALM = stance({ lean: 0.3, tip: 0.06, twist: 0.06, turn: 0.04, crouch: 0.045, fwd: -0.02, x0: -0.04, z0: 0.06, x1: 0.04, z1: -0.08, hx: 0.02 });
const UP = stance({ lean: 0.36, tip: 0.1, twist: 0.16, turn: 0.1, crouch: 0.1, x0: -0.08, z0: 0.2, x1: 0.08, z1: -0.2, hx: -0.04 }, CALM);
const STRUCK = stance({ lean: -0.1, twist: 0.24, turn: 0.1, crouch: 0.16, x0: -0.12, z0: 0.14, x1: 0.12, z1: -0.36, hx: -0.3, hz: 0.24, jaw: 0.3 }, UP);

/** All of it down low; up, and round over his head; as high as he goes; and down with the end of it. */
const WINDS = stance({ lean: 0.62, twist: 0.6, turn: 0.3, crouch: 0.3, z0: 0.24, z1: -0.24, hx: 0.1, hy: 0.2 }, UP);
const STIRS = stance({ lean: 0.02, twist: -0.34, turn: -0.16, roll: 0.14, crouch: 0.04, z0: 0.2, z1: -0.16, hx: -0.3, hy: -0.2 }, UP);
const REACHES = stance({ lean: -0.2, twist: 0.1, turn: 0, crouch: -0.04, x0: -0.1, z0: 0.06, x1: 0.1, z1: -0.1, hx: -0.5, jaw: 0.24 }, UP);
const STAMPS = stance({ lean: 0.44, twist: -0.1, turn: 0, crouch: 0.3, x0: -0.26, z0: 0.2, x1: 0.24, z1: -0.2, hx: -0.1, jaw: 0.3 }, UP);
const TURNS = stance({ lean: 0.34, twist: 0.4, turn: 0.2, hy: 0.7, crouch: 0.22 }, STAMPS);
/** Out with the spanner and a hold on it; right back; through; and he goes after it on one leg; and that was the wrong one. */
const HOOKS = stance({ lean: 0.6, twist: -0.5, turn: -0.24, crouch: 0.2, x0: -0.1, z0: 0.46, x1: 0.1, z1: -0.24, hx: -0.16 }, UP);
const HAULS = stance({ lean: 0.1, twist: 1, turn: 0.46, crouch: 0.32, fwd: -0.14, x0: -0.14, z0: 0.3, x1: 0.16, z1: -0.4, hx: -0.06, hy: -0.2 }, UP);
const HEAVES = stance({ lean: 0.62, twist: -0.4, turn: -0.2, crouch: 0.26, fwd: 0.2, x0: -0.12, z0: 0.6, x1: 0.1, z1: -0.42, hx: -0.2, jaw: 0.3 }, UP);
const CARRIED = stance({ lean: 0.5, twist: -0.9, turn: -0.4, crouch: 0.08, fwd: 0.34, x0: -0.06, z0: 0.6, x1: 0.1, z1: -0.24, u1: 0.4, hx: -0.3 }, UP);
const DISMAY = stance({ lean: 0.16, twist: -0.1, turn: 0, crouch: 0.12, fwd: 0.12, x0: -0.08, z0: 0.5, x1: 0.1, z1: -0.1, hx: -0.16, hz: 0.12, jaw: 0.36 }, UP);
/** Up for the chain; down on it with all he weighs; nothing, and up he looks; and down under his staff, as small as he can be. */
const STRETCHES = stance({ lean: -0.12, twist: -0.3, turn: -0.12, roll: 0.16, crouch: -0.05, x0: -0.08, z0: 0.08, x1: 0.08, z1: -0.04, hx: -0.6 }, UP);
const HANGS = stance({ lean: 0.5, twist: -0.2, turn: -0.1, crouch: 0.34, x0: -0.14, z0: 0.1, x1: 0.14, z1: -0.06, u1: 0.16, hx: -0.5 }, UP);
const LISTENS = stance({ lean: 0.02, twist: 0.1, turn: 0.06, crouch: 0.06, hx: -0.66, hz: 0.2, jaw: 0.4 }, UP);
const COWERS = stance({ lean: 0.72, tip: 0.2, twist: 0, turn: 0, crouch: 0.46, fwd: -0.12, x0: -0.16, z0: 0.16, x1: 0.16, z1: -0.24, hx: 0.4, jaw: 0.1 }, UP);
const PEEPS = stance({ lean: 0.6, hx: -0.36, hz: -0.16, crouch: 0.4 }, COWERS);
/** The staff is stood down; the spanner comes across to it; and then he is part of it; and then he is not. */
const SETS = stance({ lean: 0.24, twist: 0.4, turn: 0.2, crouch: 0.12, x0: -0.14, z0: 0.24, x1: 0.14, z1: -0.22, hx: 0 }, UP);
const AIMS = stance({ lean: 0.4, twist: 0.7, turn: 0.3, roll: -0.12, crouch: 0.18, x0: -0.2, z0: 0.3, x1: 0.18, z1: -0.22, hx: 0.1, hy: 0.24, hz: 0.14 }, UP);
const STRUNG = stance({ lean: -0.28, twist: 0.1, turn: 0.04, crouch: -0.05, x0: -0.24, z0: 0, x1: 0.26, z1: 0, u0: 0.14, u1: 0.14, hx: -0.5, jaw: 0.5 }, UP);
const THROWN = stance({ lean: 0.56, twist: 0.1, turn: 0, crouch: 0.4, fwd: -0.2, x0: -0.24, z0: 0.24, x1: 0.24, z1: -0.34, hx: 0.24, jaw: 0.3 }, UP);
/** Down for an armful of it; up, and over that way; and over this; and there it goes. */
const SCOOPS = stance({ lean: 0.84, tip: 0.2, twist: 0, turn: 0, crouch: 0.44, x0: -0.24, z0: 0.16, x1: 0.24, z1: -0.12, hx: 0 }, UP);
const TOTTERS = (s) => stance({ lean: -0.14, twist: 0.16 * s, turn: 0.1 * s, roll: 0.24 * s, side: 0.12 * s, crouch: 0.1, x0: -0.14, z0: 0.1, x1: 0.14, z1: -0.06, u0: s > 0 ? 0.2 : 0, u1: s < 0 ? 0.2 : 0, hx: -0.4, hz: -0.2 * s }, UP);
const FLINGS = stance({ lean: -0.36, twist: 0, turn: 0, crouch: 0.02, fwd: 0.06, x0: -0.12, z0: 0.4, x1: 0.12, z1: -0.24, u0: 0.24, hx: -0.4, jaw: 0.46 }, UP);
const SHRUGS = stance({ lean: 0.26, twist: 0, turn: 0, crouch: 0.14, x0: -0.14, z0: 0.12, x1: 0.14, z1: -0.1, hx: 0.06, hz: 0.24, jaw: 0.1 }, UP);
/** The end of it. */
const KNEELS = stance({ lean: 0.24, twist: 0, turn: 0, crouch: 0.6, tip: 0.02, x0: -0.06, z0: -0.4, x1: 0.06, z1: -0.4, hx: 0.16 }, UP);

/**
 * Where he has them: the staff's hand (R) and the spanner's (L), out to its own side being up: `a` round from straight ahead and `e` up, `r` how far of his arm's whole
 * length; `o` how high the elbow is. Which way each goes from his fist: `y` round (out to that hand's side being up) and `p` up; `c`: how far it is rolled about itself.
 * `st`: the staff is stood on the floor, `fx` and `fz` units from him; `sw`: he walks with it. `A`, `B`, `C`: how far down each of his other glasses is; `gx`, `gy`:
 * where he looks behind them; `big`: how wide his eyes are; `br`: how far up his brows; `on`: how far his hair stands on end; `lit`: how bright his lights are; `off`: how far
 * his work is off doing something else. `js`: the jaw of the spanner is up under his cap; `jc`: it is on the wheel of the staff, lying `jt` round from straight ahead.
 */
const hand = (k, o) => Object.fromEntries(Object.entries(o).map(([q, v]) => [k + q, v]));
const has = (r, l, more) => ({ ...hand('R', r), ...hand('L', l), ...more });
const EASY = { ...has({ a: 1.05, e: -0.34, r: 0.76, y: 0, p: PI / 2, c: 0, o: 0.1 }, { a: 0.7, e: -0.62, r: 0.72, y: 0.9, p: 0.94, c: 0, o: 0 }), st: 1, fx: 14.5, fz: 5, sw: 1, A: 0, B: 0, C: 0, gx: 0, gy: 0, big: 1, br: 0, on: 0, lit: 1, off: 0, js: 0, jc: 0, jt: 1.3 };
const READY = { ...EASY, ...has({ a: 1.05, e: -0.2, r: 0.82, y: 0, p: 1.4, c: 0, o: 0.2 }, { a: 0.8, e: -0.3, r: 0.76, y: 0.4, p: 0.9, c: 0, o: 0.2 }), fz: 6, A: 1, br: 0.3, big: 1.1, lit: 1.15 };
/** In a hurry the spanner is up, for whoever is in the way. */
const RUNS = { La: 0.6, Le: 0.02, Lr: 0.72, Lp: 1.36, Lo: 0.4, br: 0.5 };
const JARRED = { ...has({ a: 0.9, e: 0, r: 0.84, y: 0.7, p: 1.5 }, { a: 1.2, e: 0.3, r: 0.86, y: 0.8, p: 1.2, o: 0.3 }), st: 0, A: 0.4, B: 0.5, C: 0.6, big: 1.24, br: 1, on: 0.3, lit: 1.5 };

export const MOVES = {
  gearorbit: {
    wind: 1.15,
    rows: [[-1.15, null], [-0.84, WINDS], [-0.5, STIRS], [-0.14, REACHES], [0, STAMPS, 'in'], [0.44, TURNS], [0.7, TURNS], [1.15, null]],
    more: [
      [-1.15, null], [-0.84, { ...has({ a: 1.1, e: -0.3, r: 0.86, y: 1.5, p: 0.5, o: 0.2 }, { a: 0.2, e: -0.5, r: 0.6, y: -0.3, p: 0.8 }), st: 0, off: 1 }], [-0.6, { ...has({ a: 0.8, e: 0.9, r: 0.92, y: 0.6, p: 0.5, o: 0.4 }, { a: 0.8, e: 0, r: 0.8, y: 0.6, p: 0.7 }), st: 0, off: 1 }],
      [-0.44, { ...has({ a: 0.4, e: 1.1, r: 0.96, y: -1, p: 0.5, o: 0.5 }, { a: 1.1, e: 0.2, r: 0.88, y: 1, p: 0.6 }), st: 0, lit: 1.8, off: 1, gy: 0.6 }], [-0.26, { ...has({ a: 0.5, e: 1.24, r: 0.98, y: -2.6, p: 0.7, o: 0.5 }, { a: 1.4, e: 0.5, r: 0.94, y: 1.4, p: 0.7, o: 0.3 }), st: 0, lit: 2.2, off: 1, gy: 0.8 }],
      [-0.12, { ...has({ a: 0.6, e: 1.24, r: 1, y: -3.4, p: 1.4, o: 0.5 }, { a: 1.5, e: 0.7, r: 0.98, y: 1.5, p: 0.9, o: 0.4 }), st: 0, lit: 2.4, off: 1, gy: 0.8, br: 1, big: 1.2 }], [0, { ...has({ a: 0.5, e: -0.1, r: 0.9, y: 0, p: 1.5, o: 0.3 }, { a: 1.5, e: 0, r: 0.98, y: 1.5, p: 0.3, o: 0.3 }), st: 1, fx: 11, fz: 17, sw: 0, lit: 2.6, off: 1, br: 1 }, 'in'],
      [0.44, { ...has({ a: 0.5, e: -0.1, r: 0.9, y: 0, p: 1.5, o: 0.3 }, { a: 1.3, e: 0.2, r: 0.96, y: 1.2, p: 0.7, o: 0.3 }), st: 1, fx: 11, fz: 17, sw: 0, lit: 1.6, off: 1, br: 0.8, C: 1 }], [0.8, { st: 1, fx: 11, fz: 15, sw: 0, off: 1 }], [1.15, null],
    ],
  },
  loosegear: {
    wind: 1.05,
    rows: [[-1.05, null], [-0.68, HOOKS], [-0.52, HOOKS], [-0.16, HAULS], [0, HEAVES, 'in'], [0.14, CARRIED, 'out'], [0.34, CARRIED], [0.62, DISMAY], [0.84, DISMAY], [1.25, null]],
    more: [
      [-1.05, null], [-0.7, { ...has({ a: 1, e: -0.3, r: 0.84, y: 0.6, p: 1.4 }, { a: -0.1, e: 0.06, r: 0.9, y: 0, p: 0.14, o: 0.2 }), st: 0, B: 1, gy: 0 }], [-0.54, { ...has({ a: 1, e: -0.3, r: 0.84, y: 0.6, p: 1.4 }, { a: -0.1, e: -0.02, r: 0.94, y: 0, p: 0.04, o: 0.2 }), st: 0, B: 1 }],
      [-0.16, { ...has({ a: 0.7, e: 0, r: 0.9, y: 0.3, p: 1.3, o: 0.2 }, { a: 1.3, e: -0.66, r: 0.9, y: 1.2, p: -0.1, o: 0 }), st: 0, lit: 1.6, br: -0.6 }], [0, { ...has({ a: 1.5, e: -0.2, r: 0.9, y: 1.4, p: 1, o: 0.2 }, { a: -0.1, e: -0.1, r: 0.99, y: 0, p: 0.3, o: 0.1 }), st: 0, lit: 2.4, br: -0.6 }, 'in'],
      [0.14, { ...has({ a: 1.7, e: 0, r: 0.92, y: 1.6, p: 0.9, o: 0.2 }, { a: -0.5, e: 0.9, r: 0.94, y: -0.4, p: 1.8, o: 0.4 }), st: 0, lit: 1.8, br: 0.6 }, 'out'], [0.36, { ...has({ a: 1.6, e: 0, r: 0.92, y: 1.5, p: 0.9, o: 0.2 }, { a: -0.5, e: 0.9, r: 0.9, y: -0.4, p: 1.9, o: 0.4 }), st: 0, br: 0.8, A: 0 }],
      // One look at it from under his hand; and it was not that wheel.
      [0.62, { ...has({ a: 0.5, e: -0.2, r: 0.8, y: 0, p: 1.4 }, { a: -0.1, e: 0.86, r: 0.62, y: -1, p: 1.1, o: 0.6 }), st: 1, fx: 11, fz: 16, sw: 0, A: 0, br: 1.2, big: 1.24 }], [0.84, { ...has({ a: 0.5, e: -0.2, r: 0.8, y: 0, p: 1.4 }, { a: -0.1, e: 0.86, r: 0.62, y: -1, p: 1.1, o: 0.6 }), st: 1, fx: 11, fz: 16, sw: 0, A: 0, br: 1.2, big: 1.24 }], [1.25, null],
    ],
  },
  fallingsphere: {
    wind: 1.3,
    rows: [[-1.3, null], [-0.92, STRETCHES], [-0.82, STRETCHES], [-0.6, HANGS, 'in'], [-0.38, LISTENS], [-0.24, LISTENS], [-0.06, COWERS], [0.3, COWERS], [0.62, PEEPS], [0.8, PEEPS], [1.25, null]],
    more: [
      [-1.3, null], [-0.92, { ...has({ a: 0.5, e: -0.3, r: 0.8, y: 0, p: 1.5 }, { a: 0.2, e: 1.2, r: 0.99, y: 0, p: 1.4, o: 0.4 }), st: 1, fx: 13, fz: 10, sw: 0, gy: 1 }], [-0.82, { ...has({ a: 0.5, e: -0.3, r: 0.8, y: 0, p: 1.5 }, { a: 0.2, e: 1.24, r: 1, y: 0, p: 1.4, o: 0.4 }), st: 1, fx: 13, fz: 10, sw: 0, gy: 1 }],
      [-0.6, { ...has({ a: 0.5, e: -0.2, r: 0.8, y: 0, p: 1.5 }, { a: 0.1, e: 0.7, r: 0.78, y: 0, p: 1.5, o: 0.2 }), st: 1, fx: 13, fz: 11, sw: 0, gy: 1, lit: 1.5 }, 'in'], [-0.38, { ...has({ a: 0.4, e: -0.2, r: 0.8, y: 0, p: 1.5 }, { a: 0.6, e: 0.1, r: 0.76, y: 0.5, p: 1.1, o: 0.1 }), st: 1, fx: 12, fz: 12, sw: 0, gy: 1, br: 1.2, big: 1.3, A: 0 }],
      [-0.24, { ...has({ a: 0.4, e: -0.2, r: 0.8, y: 0, p: 1.5 }, { a: 0.6, e: 0.1, r: 0.76, y: 0.5, p: 1.1, o: 0.1 }), st: 1, fx: 12, fz: 12, sw: 0, gy: 1, br: 1.4, big: 1.4, A: 0 }],
      // The staff across over his head, and the spanner over that.
      [-0.06, { ...has({ a: 0.4, e: 0.84, r: 0.76, y: -1.5, p: 0.1, o: 0.5 }, { a: 0.1, e: 0.9, r: 0.8, y: -1.2, p: 0.5, o: 0.5 }), st: 0, br: 0.6, big: 0.7, lit: 2 }], [0.3, { ...has({ a: 0.4, e: 0.84, r: 0.76, y: -1.5, p: 0.1, o: 0.5 }, { a: 0.1, e: 0.9, r: 0.8, y: -1.2, p: 0.5, o: 0.5 }), st: 0, br: 0.4, big: 0.7, lit: 1.8 }],
      [0.62, { ...has({ a: 0.5, e: 0.7, r: 0.8, y: -1.4, p: 0.3, o: 0.4 }, { a: 0.3, e: 0.6, r: 0.8, y: -0.9, p: 0.6, o: 0.4 }), st: 0, br: 1, big: 1.2, gy: 0.4 }], [0.8, { ...has({ a: 0.5, e: 0.6, r: 0.8, y: -1.2, p: 0.4, o: 0.4 }, { a: 0.4, e: 0.4, r: 0.8, y: -0.7, p: 0.7, o: 0.4 }), st: 0, br: 1, big: 1.2, gy: 0.4 }], [1.25, null],
    ],
  },
  sparkgap: {
    wind: 1.1, shakes: [0, 0.42],
    rows: [[-1.1, null], [-0.76, SETS], [-0.2, AIMS], [0, STRUNG, 'in'], [0.42, STRUNG], [0.58, THROWN, 'in'], [0.9, THROWN], [1.35, null]],
    more: [
      [-1.1, null], [-0.76, { ...has({ a: 0.24, e: -0.04, r: 0.86, y: 0, p: 1.5, o: 0.2 }, { a: 1, e: 0, r: 0.8, y: 0.8, p: 1 }), st: 1, fx: 6, fz: 19, sw: 0, B: 1, A: 1 }], [-0.2, { ...has({ a: 0.24, e: -0.04, r: 0.88, y: 0, p: 1.5, o: 0.2 }, { a: 1, e: 0.5, r: 0.86, y: 0, p: 0.5, o: 0.4 }), st: 1, fx: 6, fz: 19, sw: 0, B: 1, A: 1, C: 0.4, lit: 1.8, gx: 0.6, gy: 0.4 }],
      [-0.03, { ...has({ a: 0.24, e: 0, r: 0.9, y: 0, p: 1.5, o: 0.2 }, { a: 0.1, e: 0.3, r: 0.9, y: -0.8, p: 0.3, o: 0.4 }), st: 1, fx: 6, fz: 19, sw: 0, B: 1, A: 1, lit: 2.4, gx: 0.6 }, 'in'],
      [0, { ...has({ a: 0.3, e: 0.06, r: 0.98, y: 0, p: 1.5, o: 0.3 }, { a: 0.2, e: 0.44, r: 0.98, y: -0.9, p: 0.3, o: 0.5 }), st: 1, fx: 6, fz: 19, sw: 0, lit: 3.4, on: 1.2, big: 1.6, br: 1.6, B: 0, A: 0 }], [0.42, { ...has({ a: 0.3, e: 0.06, r: 0.98, y: 0, p: 1.5, o: 0.3 }, { a: 0.2, e: 0.44, r: 0.98, y: -0.9, p: 0.3, o: 0.5 }), st: 1, fx: 6, fz: 19, sw: 0, lit: 3, on: 1.4, big: 1.6, br: 1.6, B: 0, A: 0 }],
      [0.58, { ...has({ a: 0.6, e: -0.2, r: 0.8, y: 0, p: 1.3, o: 0 }, { a: 1, e: -0.7, r: 0.9, y: 0.6, p: 0.1, o: 0 }), st: 1, fx: 11, fz: 13, sw: 0, lit: 0.7, on: 1.3, big: 0.8, B: 0.6, A: 0.3 }], [0.9, { ...has({ a: 0.6, e: -0.2, r: 0.8, y: 0, p: 1.3, o: 0 }, { a: 0.9, e: -0.8, r: 0.88, y: 0.5, p: 0.2, o: 0 }), st: 1, fx: 11, fz: 13, sw: 0, lit: 0.8, on: 1.1, big: 0.9, B: 0.6, A: 0.3 }], [1.35, null],
    ],
  },
  unfinished: {
    wind: 1.15,
    rows: [[-1.15, null], [-0.8, SCOOPS], [-0.54, TOTTERS(1)], [-0.3, TOTTERS(-1)], [-0.18, TOTTERS(-1)], [0, FLINGS, 'out'], [0.18, FLINGS], [0.42, SHRUGS], [0.72, SHRUGS], [1.2, null]],
    more: [
      [-1.15, null], [-0.8, { ...has({ a: 0.5, e: -0.6, r: 0.96, y: 1.1, p: 0.5, o: 0.1 }, { a: 0.4, e: -0.7, r: 0.96, y: 1, p: 0.3, o: 0 }), st: 0, off: 1, B: 1 }], [-0.54, { ...has({ a: 0.34, e: -0.3, r: 0.86, y: 0.8, p: 0.9, o: 0 }, { a: 0.3, e: -0.2, r: 0.86, y: 0.7, p: 0.7, o: 0 }), st: 0, off: 1, gy: 1, br: 0.6 }],
      [-0.3, { ...has({ a: 0.34, e: -0.14, r: 0.86, y: 0.7, p: 1, o: 0 }, { a: 0.3, e: -0.4, r: 0.86, y: 0.8, p: 0.6, o: 0 }), st: 0, off: 1, gy: 1, br: 1, big: 1.2 }], [-0.18, { ...has({ a: 0.34, e: -0.24, r: 0.84, y: 0.7, p: 1, o: 0 }, { a: 0.3, e: -0.5, r: 0.84, y: 0.8, p: 0.6, o: 0 }), st: 0, off: 1, gy: 1, br: 1.2, big: 1.3 }],
      [0, { ...has({ a: 0.9, e: 1, r: 1, y: 1.1, p: 1, o: 0.4 }, { a: 0.9, e: 1.06, r: 1, y: 1, p: 1, o: 0.4 }), st: 0, off: 1, lit: 2.4, gy: 1, br: 1.5, big: 1.4, A: 0, B: 0 }, 'out'], [0.18, { ...has({ a: 1.1, e: 0.8, r: 0.98, y: 1.2, p: 0.9, o: 0.4 }, { a: 1.1, e: 0.84, r: 0.98, y: 1.1, p: 0.9, o: 0.4 }), st: 0, off: 1, gy: 0.6, br: 1.5, big: 1.4, A: 0 }],
      // Well. There it is.
      [0.42, { ...has({ a: 1.1, e: -0.36, r: 0.8, y: 1, p: 1, o: 0 }, { a: 1.1, e: -0.3, r: 0.8, y: 0.9, p: 0.7, o: 0 }), st: 0, off: 1, br: 1.2, A: 0, C: 1 }], [0.72, { ...has({ a: 1.1, e: -0.36, r: 0.8, y: 1, p: 1, o: 0 }, { a: 1.1, e: -0.3, r: 0.8, y: 0.9, p: 0.7, o: 0 }), st: 0, off: 1, br: 1.2, A: 1, C: 1 }], [1.2, null],
    ],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to himself, by how far into it he is, 0 to 1 ------------------------------------------------------------ */

/** One, two, three, four, five on the ceiling; and one of them has moved. */
const counts = within(0.05, 0.16, 0.76, 0.9);
const COUNTED = [[0.16, -0.5], [0.24, -0.1], [0.32, 0.36], [0.4, 0.1], [0.48, 0.62], [0.57, -0.1], [0.62, 0.36]];
const upTo = (u) => { let y = COUNTED[0][1]; for (const [at, to] of COUNTED) y = lerp(y, to, ramp(at - 0.035, at, u)); return y; };
const tallied = (u) => COUNTED.reduce((n, [at]) => n + bump(at + 0.02, 0.025, u), 0);
const lost = within(0.66, 0.69, 0.75, 0.8);
/** The jaw of it goes up under his cap. */
const itches = within(0.06, 0.2, 0.76, 0.92);
const scratch = (u) => sin(u * 95) * within(0.2, 0.24, 0.66, 0.72)(u);
/** A world stops in front of him. One glass, two glasses; and a tap, and off it goes. */
const studies = within(0.05, 0.2, 0.74, 0.92);
export const TAPS = 0.7;
const taps = within(0.6, TAPS, 0.71, 0.8);
/** The staff comes over; the spanner goes on the wheel of it; three turns. */
const cranks = within(0.05, 0.18, 0.78, 0.94);
const cranked = (u) => smooth(clamp((u - 0.22) / 0.42, 0, 1));

export const ORSOLEN_KIND = {
  calm: CALM, up: UP,
  poses: { WINDS, STIRS, REACHES, STAMPS, TURNS, HOOKS, HAULS, HEAVES, CARRIED, DISMAY, STRETCHES, HANGS, LISTENS, COWERS, PEEPS, SETS, AIMS, STRUNG, THROWN, SCOOPS, FLINGS, SHRUGS, KNEELS, STRUCK },
  run: { lean: 0.44, twist: 0.02, turn: 0, crouch: 0.1, hx: -0.12 },
  habits: [
    ({ into: u }) => { const [k, n, l] = [counts(u), tallied(u), lost(u)]; return { lean: 0.3 - 0.3 * k, twist: 0.06 - 0.2 * k * upTo(u), hx: 0.02 - 0.5 * k + 0.14 * n + 0.5 * l, hy: 0.5 * k * upTo(u) * (1 - l) + 0.24 * l * sin(u * 110), jaw: 0.24 * n, crouch: 0.045 - 0.03 * k }; },
    ({ into: u }) => { const k = itches(u); return { lean: 0.3 + 0.06 * k, hx: 0.02 + 0.1 * k, hz: 0.34 * k + 0.05 * scratch(u), hy: 0.24 * k, roll: 0.06 * k, twist: 0.06 - 0.16 * k, crouch: 0.045 + 0.03 * k }; },
    ({ into: u }) => { const [k, t] = [studies(u), taps(u)]; return { lean: 0.3 + 0.22 * k - 0.1 * t, hx: 0.02 - 0.04 * k - 0.1 * t, hz: 0.2 * k * sin(u * 16), hy: -0.06 * k, crouch: 0.045 + 0.1 * k, twist: 0.06 - 0.14 * k, fwd: -0.02 + 0.04 * k, jaw: 0.2 * t }; },
    ({ into: u }) => { const k = cranks(u); const w = cranked(u) * TAU * 3; return { lean: 0.3 + 0.08 * k, twist: 0.06 + 0.3 * k + 0.06 * k * sin(w), turn: 0.04 + 0.12 * k, hy: 0.34 * k, hx: 0.02 - 0.24 * k * ramp(0.5, 0.64, u), crouch: 0.045 + 0.05 * k + 0.03 * k * cos(w), jaw: 0.3 * k * within(0.62, 0.66, 0.74, 0.8)(u) }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, [UP, UP, { hold: overAt(o), back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 1.2, every: 7.4, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const own = habitsOf(m);
    const T = clock(m);
    const u = C.into ?? 0;
    const O = s != null ? MOVES[blow] : null;
    const rest = blend(EASY, READY, m.man?.up || 0);
    toward(rest, RUNS, smooth(clamp(C.pace, 0, 1)) * (m.man?.up || 0));
    looks(m, rest, T, C, own);
    const want = O ? along(O.more, rest, s, wind, O.wind) : rest;
    const h = O ? 0 : smooth(clamp(C.hk || 0, 0, 1));
    if (!O) {
      for (const q in JARRED) want[q] = lerp(want[q], JARRED[q], h);
      const [a, o, f, l] = own;
      if (a > 0) toward(want, { ...hand('L', { a: 0.4 - upTo(u) * 0.5, e: 0.62 + 0.16 * tallied(u), r: 0.94, y: 0.2 - upTo(u) * 0.8, p: 0.86 + 0.24 * tallied(u), o: 0.2 }), gy: 0.8, gx: 0, C: lost(u), br: 0.4 + 0.8 * lost(u) }, a * counts(u));
      if (o > 0) toward(want, { Lo: 0.3, js: 1, jt: scratch(u), B: 1, big: 0.8, br: 0.4 * scratch(u) }, o * itches(u));
      if (f > 0) toward(want, { ...hand('L', { a: lerp(0.5, 0.2, taps(u)), e: -0.24 + 0.1 * taps(u), r: lerp(0.66, 0.8, taps(u)), y: lerp(0.3, -0.5, taps(u)), p: 0.9, o: 0.2 }), A: ramp(0.24, 0.3, u), B: ramp(0.38, 0.44, u), gx: 0, gy: 0, big: 1.1 + 0.4 * ramp(0.44, 0.5, u), br: 1.2 * ramp(0.44, 0.5, u) }, f * studies(u));
      if (l > 0) {
        const w = cranked(u) * TAU * 3;
        toward(want, { ...hand('R', { a: 0.1, e: -0.2, r: 0.8, o: 0.1 }), Lo: 0.5, jc: 1, jt: 1.3 + 0.3 * sin(w), fx: 5, fz: 19, sw: 0, A: 1, gy: 0.6 * ramp(0.5, 0.6, u), big: 1 + 0.3 * ramp(0.6, 0.66, u), br: 1.2 * ramp(0.6, 0.66, u), lit: 1 + 1.4 * within(0.3, 0.62, 0.72, 0.9)(u) }, l * cranks(u));
      }
    }
    const now = (B.now ||= { ...want });
    const keen = soon(dt, O || B.was ? 60 : own[1] > 0 || own[3] > 0 || own[0] > 0 ? 36 : 10);
    for (const q in want) now[q] += (want[q] - now[q]) * (q === 'gx' || q === 'gy' ? soon(dt, 34) : keen);
    B.was = O ? 0.12 : max(0, (B.was || 0) - dt);
    // As long as it goes through him nothing on him keeps still.
    const [f0, f1] = O?.shakes || [1, 0];
    B.jolt = O && s > f0 && s < f1 ? sin(s * 170) : 0;
    if (B.jolt) shaken(m, B.jolt);
    /* How far round everything has been sent, over and above its own way of going. */
    B.sent = O ? sentBy(blow, s, wind) : own[3] > 0.02 ? TAU * 4 * smooth(clamp((u - 0.24) / 0.6, 0, 1)) : 0;
    B.wrath = (B.wrath || 0) + (m.raging && !m.dead ? dt : 0);
    arms(m, now, C);
    hangs(m, dt, C, now, { T, busy: !!O });
    turns(m, T, now);
    face(m, dt, now, T);
    works(m, dt, C, now, { T, u, studied: own[2] * studies(u), tap: own[2] > 0.5 ? u - TAPS : -1, h });
    lamps(m, now.lit, { T });
    if (!O) tapped(m, own[2] > 0.5 && u > TAPS && u < 0.9);
  },
  fall: { gone: 7 },
};
const blend = (a, b, k) => { const out = {}; for (const q in a) out[q] = lerp(a[q], b[q], k); return out; };
const toward = (o, to, k) => { for (const q in to) o[q] = lerp(o[q], to[q], k); };
/** How far he has gone over to each of his habits, 0 to 1. */
const habitsOf = (m) => ORSOLEN_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
const bodyOf = (m) => (m.orsolen ||= { on: {} });
/** So many whole turns by the end of each of them, and so back where they were. */
const SENT = { gearorbit: 4, loosegear: 2, fallingsphere: 1, sparkgap: 6, unfinished: 2 };
const sentBy = (blow, s, wind) => { const O = MOVES[blow]; return O ? TAU * SENT[blow] * smooth(clamp((s + wind) / (wind + overAt(O)), 0, 1)) : 0; };

/** What his eyes are on, when it is not you: something else all the time, and not always the two of them. */
function looks(m, rest, T, C, own) {
  const calm = 1 - (m.man?.up || 0);
  const at = T / 0.8;
  const n = floor(at);
  const r = (k, i = n) => hash3(i, k, 3, 57) * 2 - 1;
  const k = ramp(0, 0.16, at - n);
  rest.gx = calm * lerp(r(1, n - 1), r(1), k) * 0.8;
  rest.gy = calm * lerp(r(2, n - 1), r(2), k) * 0.6;
  // Every so often he brings a glass down to it, and has it up again.
  const w = T / 5.3;
  if (!own.some((v) => v > 0.1)) rest.C = max(rest.C, calm * within(0.1, 0.13, 0.3, 0.33)(w - floor(w)) * (hash3(floor(w), 4, 3, 58) > 0.4 ? 1 : 0));
}

/* ------------------------------------------------------------ the staff, the spanner, and his hands ------------------------------------------------------------ */

const _d = new Vector3();
const _e = new Vector3();
const _f = new Vector3();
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
const elbow = (q, o) => _v.set(q * (0.7 + 0.3 * o), lerp(-0.8, 0.5, o), -0.5);
/** The part of its length it is off the floor for, and when it is set down, by the stride. */
const STICK = { off: 0.36, at: 0.06, high: 3.2 };

/** Where the foot of it is before him, walking: it stands where it was put while he goes by it, and is put on ahead. */
function strides(m, C) {
  const W = m.model.walk;
  if (!(C.pace > 0.02) || !W.going || !(W.rate > 0)) return [0, 0, 0];
  const long = min(W.speed / (m.baseScale || 1) / W.rate, 2.2);
  const stands = min(1 - STICK.off, (24 * U) / long);
  const ph = fract(W.phase + STICK.at);
  const half = (stands * long) / 2;
  const v = (ph - stands) / (1 - stands);
  const on = ph < stands ? lerp(half, -half, ph / stands) : lerp(-half, half, smooth(v));
  const up = ph < stands ? 0 : sin(v * PI) * STICK.high * U;
  // (The way he is going, by the way he faces.)
  const speed = max(W.speed, 0.01);
  const [fwd, out] = [(m.avx * sin(m.yaw) + m.avz * cos(m.yaw)) / speed, (m.avx * cos(m.yaw) - m.avz * sin(m.yaw)) / speed];
  return [on * out * C.pace, up * C.pace, on * fwd * C.pace];
}

function arms(m, now, C) {
  const { parts: p, fighter: F } = m.model;
  const B = bodyOf(m);
  const floorY = floorOf(m);
  /* The staff: from the foot of it, if that is on the floor. */
  if (!B.lets) {
    const at = reaches(m, 'R', 1, now, _p);
    const d = wayTo(_d, now.Ry, now.Rp);
    const st = smooth(clamp(now.st, 0, 1));
    if (st > 0) {
      const [sx, sy, sz] = C ? strides(m, C).map((v) => v * now.sw) : [0, 0, 0];
      const foot = _f.set(now.fx * U + sx, floorY + 0.004 + sy, now.fz * U + sz);
      const up = _w.copy(at).sub(foot).normalize();
      at.lerp(_s.copy(foot).addScaledVector(up, -STAFF.butt * U), st);
      d.lerp(up, st).normalize();
    }
    // Neither end of it goes into the floor.
    const low = min(at.y + (d.y * STAFF.up - STAFF.r - 1.6) * U, at.y + d.y * STAFF.butt * U);
    at.y += max(0, floorY + 0.004 - low);
    armTo(m, 'R', LIMB, at, elbow(1, now.Ro));
    closeOn(m, 'R', d);
    turnedAs(m, p.elbowR, _q);
    p.hand.position.copy(F.weapon.at);
    p.hand.quaternion.copy(_q.invert().multiply(bladeTo(_r, d, now.Rc)));
  } else {
    armTo(m, 'R', LIMB, reaches(m, 'R', 1, now, _p), elbow(1, now.Ro));
    closeOn(m, 'R', wayTo(_d, now.Ry, now.Rp));
  }
  /* The spanner. */
  const on = reaches(m, 'L', -1, now, _p);
  const e = wayTo(_e, -now.Ly, now.Lp);
  const [js, jc] = [clamp(now.js, 0, 1), clamp(now.jc, 0, 1)];
  if (js > 0) {
    // The tip of it is to be under his cap, over the ear.
    const d = _w.set(0.46, 0.88, 0.02).normalize();
    on.lerp(placed(m, p.head, _s, -4.4 * U, (8.6 + 0.7 * now.jt) * U, 0.6 * U).addScaledVector(d, -(SPANNER.up + 4.6) * U), smooth(js));
    e.lerp(d, smooth(js)).normalize();
  }
  if (jc > 0) {
    // It lies on the wheel of the staff, with the staff between its jaws.
    const d = _w.set(sin(now.jt), 0, cos(now.jt));
    on.lerp(placed(m, p.hand, _s, 0, (STAFF.up - 10.4) * U, 0).addScaledVector(d, -(SPANNER.up + 1.4) * U), smooth(jc));
    e.lerp(d, smooth(jc)).normalize();
  }
  if (!B.letsGo) {
    const low = min(on.y + (e.y * SPANNER.up - SPANNER.jaw - 1) * U, on.y + (e.y * SPANNER.butt - 2.4) * U);
    on.y += max(0, floorY + 0.004 - low);
  }
  armTo(m, 'L', LIMB, on, elbow(-1, now.Lo));
  closeOn(m, 'L', e);
  if (!B.letsGo) {
    turnedAs(m, p.elbowL, _q);
    p.shield.position.copy(F.second.at);
    p.shield.quaternion.copy(_q.invert().multiply(bladeTo(_r, e, now.Lc).slerp(flatWay(e), smooth(jc))));
  }
  // The shoulder goes some of the way with the arm, and the globe on it with that; and the bows over it go up out of its way.
  const T = clock(m);
  for (const [k, q] of SIDES) {
    const arm = p[`arm${k}`].quaternion;
    const high = ramp(-0.4, 0.7, _v.set(0, -1, 0).applyQuaternion(arm).y);
    p[`globe${k}`].quaternion.identity().slerp(arm, 0.4 + 0.3 * high);
    const i = q > 0 ? 0 : 2.4;
    p[`bowA${k}`].rotation.z = -q * (lerp(0.75, 0, high) + 0.5 * sin(T * 0.9 + i + (B.sent || 0)));
    p[`bowB${k}`].rotation.z = -q * (lerp(0.6, 0.1, high) + 0.56 * sin(T * 0.62 + 1.3 + i + (B.sent || 0)));
  }
}
/** Turned so that it points along `e` and lies flat. */
const _b = [new Vector3(), new Vector3(), new Vector3()];
const _k = new Quaternion();
function flatWay(e) {
  const [x, y, z] = _b;
  y.copy(e);
  x.set(0, 1, 0).cross(y).negate().normalize();
  z.crossVectors(x, y);
  return _k.setFromRotationMatrix(_m.makeBasis(x, y, z));
}
/** Everything he has, one way and the other, as fast as it can go. */
function shaken(m, j) {
  const { parts: p } = m.model;
  p.body.rotation.z += j * 0.07;
  p.head.rotation.z -= j * 0.16;
  p.hip.rotation.y += j * 0.05;
  for (const [k, q] of SIDES) { p[`leg${k}`].rotation.z += j * q * 0.09; p[`knee${k}`].rotation.x += abs(j) * 0.2; }
}

/** Where the middle of the rings is, and the jaw of the spanner, in the world. */
export const sunAt = (m, v) => m.model.parts.hand.localToWorld(units(v, 0, STAFF.up, 0));
export const jawAt = (m, v) => m.model.parts.shield.localToWorld(units(v, 1.4, SPANNER.up + 3, 0));

/* ------------------------------------------------------------ what turns ------------------------------------------------------------ */

/** The beat of a clock: on by one, and it shivers. */
const tick = (t) => { const v = t - floor(t); return floor(t) + min(1, v / 0.12) + (v > 0.12 ? 0.14 * exp(-(v - 0.12) * 16) * sin((v - 0.12) * 60) : 0); };
function turns(m, T, now, k = 1) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = B.stops ?? T + (B.wrath || 0) * 1.6;
  const round = B.sent || 0;
  p.collar.rotation.set(NECK.tilt, tick(t) * (TAU / 18) + round * 0.5, 0);
  // They go the wrong way.
  p.hands.rotation.z = tick(t * 0.5) * (TAU / 12) + round;
  p.ringA.rotation.x = t * 0.7 + round;
  p.ringB.rotation.set(-t * 1.1 - round, 0, PI / 2, 'ZXY');
  p.ringC.rotation.set(t * 1.7 + round * 2, 0, 1.1, 'ZXY');
  p.mobile.rotation.y = t * 0.5 + round;
  p.capWorld.rotation.set(0.14, -t * 1.1 - round * 2, 0.08);
  p.sun.scale.setScalar(1 + (0.05 * sin(T * 5.3) + 0.14 * max(0, now.lit - 1)) * k);
}
const NECK = { at: [0, 12.6, 1.4], tilt: 0.42 };

/** His eyes, his brows, his other glasses, and his hair. */
function face(m, dt, now, T) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const blinks = (() => { const w = T / 3.7; const v = (w - floor(w)) * 3.7; return hash3(floor(w), 9, 3, 59) > 0.3 && v < 0.14 ? 1 - abs(v - 0.07) / 0.07 : 0; })();
  for (const [i, o] of [p.irisR, p.irisL].entries()) {
    const E = EYES[i];
    const calm = 1 - (m.man?.up || 0);
    // (The great one is late, and overdoes it.)
    const [gx, gy] = i ? [after(B.on, 'gx', now.gx * 1.1 + 0.2 * calm * sin(T * 0.7), 60, 7, dt), after(B.on, 'gy', now.gy * 1.1, 60, 7, dt)] : [now.gx, now.gy];
    const by = clamp(1 + (now.big - 1) * (i ? 1 : 0.7), 0.5, 1.5);
    const room = (E.r * 0.9 - (i ? 1.25 : 0.78) * by * 0.8);
    units(o.position, E.x + clamp(gx, -1, 1) * room, E.y + clamp(gy, -1, 1) * room * 0.8, E.z - 0.08);
    o.scale.set(by, by * (1 - 0.9 * (B.shut ?? blinks)), 1);
  }
  for (const [k, q] of SIDES) {
    const up = now.br + 0.1 * blinks;
    const o = p[`brow${k}`];
    units(o.position, q * 1.95, 7.1 + 0.8 * clamp(up, -1, 1.8), 4.2 - 0.3 * max(0, up));
    o.rotation.set(0, 0, q * (0.14 * up - 0.06));
    const tuft = p[`tuft${k}`];
    const on = clamp(now.on, 0, 1.6);
    tuft.scale.setScalar(1 + 0.42 * on);
    tuft.rotation.z = q * (0.5 * on + 0.06 * sin(T * 1.3 + q) + 0.16 * on * sin(T * 71 + q)) - 0.3 * (B.on.lr?.x || 0);
    tuft.rotation.y = q * 0.2 * (B.on.fb?.x || 0);
  }
  p.mane.scale.setScalar(1 + 0.4 * clamp(now.on, 0, 1.6));
  p.mane.rotation.x = 0.5 * clamp(now.on, 0, 1.6) - 0.24 * (B.on.fb?.x || 0) + 0.12 * now.on * sin(T * 63);
  // Each of them comes down like something let go of, and swings.
  const [a, b, c] = ['A', 'B', 'C'].map((k) => after(B.on, `lens${k}`, clamp(now[k], 0, 1), 150, 11, dt));
  p.lensA.rotation.x = lerp(-2.5, 0, a);
  p.lensB.rotation.x = lerp(-2.3, 0, b);
  p.lensC.rotation.set(-0.3 * c, 0, lerp(-1.9, -0.5, c));
}

/* ------------------------------------------------------------ what goes round him ------------------------------------------------------------ */

/** Where the one he stops is held, before his glasses. */
const STUDIED = 1;
const SPUN = [-2.1, 0.9, 1.7, -1.6, 0.7, 2.4, -0.8];
function works(m, dt, C, now, { T, u, studied, tap, h }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const t = T + (B.wrath || 0) * 1.4;
  const yaw = m.vyaw ?? m.yaw;
  // They come after him when he goes, and all go wide when he is struck.
  const v = 1 / (m.baseScale || 1);
  const [vx, vz] = [clamp((m.avx || 0) * v, -4, 4), clamp((m.avz || 0) * v, -4, 4)];
  const [lx, lz] = [after(B.on, 'lx', -0.16 * vx, 22, 6, dt), after(B.on, 'lz', -0.16 * vz, 22, 6, dt)];
  const lag = [lx * cos(yaw) - lz * sin(yaw), lx * sin(yaw) + lz * cos(yaw)];
  const wide = after(B.on, 'wide', h, 70, 6, dt);
  const gone = smooth(clamp(now.off, 0, 1));
  p.works.position.y = p.hip.position.y;
  WORK.forEach(([, out, up, size], n) => {
    const g = p.work[n];
    if (B.lies?.[n]) return;
    const a = (n / WORK.length) * TAU + t * 0.6 - yaw;
    const r = out * (1 + 0.3 * wide) * (1 + 0.3 * gone);
    g.position.set(sin(a) * r * U + lag[0], (up + 1.3 * sin(t * 1.3 + n * 2) + 5 * wide * sin(n * 2.4)) * U, cos(a) * r * U + lag[1]);
    g.rotation.set(0.24, a + 0.5, t * SPUN[n] + (B.sent || 0) * (n % 2 ? 1 : -1));
    if (n === STUDIED && studied > 0) {
      // It comes to him by itself, and hangs there; tapped, it goes like a top.
      placed(m, p.head, _w, EYES[1].x * U, (EYES[1].y - 0.4) * U, 15.5 * U);
      p.works.worldToLocal(m.model.root.localToWorld(_w));
      g.position.lerp(_w, smooth(studied));
      if (tap > 0) g.rotation.z += 14 * (1 - exp(-tap * 9)) * studied;
    }
    g.scale.setScalar(max(0.001, size * (1 - gone)));
    g.visible = gone < 0.995;
  });
}
function tapped(m, on) {
  const B = bodyOf(m);
  if (on && !B.rang) {
    p0(m, _v);
    m.game?.fx?.burst?.(_v.x, _v.y, _v.z, 0xffd860, 8, 1.6);
    B.taps = (B.taps || 0) + 1;
  }
  B.rang = on;
}
const p0 = (m, v) => m.model.parts.work[STUDIED].getWorldPosition(v);

/* ------------------------------------------------------------ what hangs from him ------------------------------------------------------------ */

const BENDS = [
  (x, y, z, out) => { const h = clamp(-y / CHART.long, 0, 1.1); out[2] = CHART.long * 0.4 * h * h; out[1] = CHART.long * 0.1 * h * h; },
  ...rippling((x, y, z, out) => { const h = clamp(-y / CHART.long, 0, 1.1); out[2] = 0.7 * h; return h * 5; }),
];
function hangs(m, dt, C, now, { T, busy }) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const [fb, lr] = drift(m, C, T);
  after(B.on, 'fb', fb, 40, 5, dt);
  after(B.on, 'lr', lr, 40, 5, dt);
  /* His beard hangs straight down before him when he bends, but never into his chest. */
  const tip = p.head.rotation.x + (p.jaw?.rotation.x || 0) + p.body.rotation.x;
  const most = 0.16 - p.head.rotation.x - (p.jaw?.rotation.x || 0);
  for (const [k, q] of SIDES) {
    const o = p[`beard${k}`];
    plumb(m, `beard${k}`, o, dt, { x: 0.36 * fb - 0.12 - 0.5 * clamp(now.on, 0, 1), z: q * (0.06 + 0.3 * clamp(now.on, 0, 1)) + lr * 0.7, low: -1.2 - tip, high: most, stiff: q > 0 ? 54 : 66, damp: 5.4 });
    o.rotation.x = min(o.rotation.x, most);
    o.scale.setScalar(1 + 0.16 * clamp(now.on, 0, 1));
  }
  /* The chart, which his leg goes behind. */
  const leg = p.legL.rotation;
  plumb(m, 'chart', p.chart, dt, { x: 0.5 * fb - 0.12, z: lr * 0.7 - 0.1, low: -1.5, high: min(0.1, -0.1 + 0.8 * leg.x), stiff: 44, damp: 4.6 });
  p.chart.rotation.x = min(p.chart.rotation.x, 0.02 + 0.8 * leg.x);
  for (const o of p.chart.cloths) { o.morphTargetInfluences[0] = after(B.on, 'cc', 0.12 + 0.5 * max(0, -fb) + 0.4 * C.pace, 40, 4.4, dt); ripple(o, 1, 0.24 + 0.7 * C.pace + 0.3 * (busy ? 1 : 0), T * 2.2 + C.a); }
  p.plans.rotation.set(0.05 * fb, 0, 0.1 * lr);
}

/** How bright a light is: past its own brightness it goes white. */
const bright = (mat, k) => { const h = max(0, k - 1); mat.color.setScalar(min(k, 1) + 0.9 * h); };
function lamps(m, k, { T = 0 } = {}) {
  const { fire, lit } = m.model;
  const rage = m.raging && !m.dead ? 1 : 0;
  bright(fire, 0.86 + 0.1 * (k - 1) + 0.1 * rage);
  bright(lit.sun, 0.94 + 0.22 * (k - 1) + 0.14 * rage + 0.03 * sin(T * 5.3));
  bright(lit.eyes, 0.86 + 0.16 * (k - 1) + 0.24 * rage);
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/**
 * By seconds since: he is on his knees, and the staff goes, and then the spanner. He feels in the one side of his robe, and the other; and there it is. He holds it up before
 * his glasses, and has them all down to it, and reads it to the end; and up it goes, for everybody to see. What was going round him comes down meanwhile, one thing after another.
 * Then he has read it, and that was all; it goes out of his hand and he goes over on his side; and the paper comes down last.
 */
export const DONE = { kneels: [0.12, 0.6], lets: 0.4, letsGo: 0.6, feels: [0.8, 1.45], finds: 1.62, holds: [1.66, 2.05], reads: [2.1, 3.2], shows: [3.25, 3.55], sinks: [4, 4.5], loses: 4.3, topples: [4.3, 4.95], lands: 5.9, out: [4.7, 5.6], gone: ORSOLEN_KIND.fall.gone };
const OVER = 1.3;
/** When each of the things that go round him comes down. */
const DROPS = [0.45, 4.75, 0.8, 1.2, 2.3, 1.7, 3.3];
const toppling = (u) => { const [a, b] = DONE.topples; const w = clamp((u - a) / (b - a), 0, 1); return w ** 2.2 + (u > b ? exp(-(u - b) * 9) * abs(sin((u - b) * 15)) * -0.05 : 0); };
/** The staff lies on the foot of it and on its rings. */
const LAID = { roll: 'y', tips: [[0, STAFF.butt, 0], ...Array.from({ length: 24 }, (_, i) => { const [a, b] = [(i % 8) * (PI / 4), (floor(i / 8) - 1) * 0.7]; return [cos(a) * cos(b) * STAFF.r, STAFF.up + sin(b) * STAFF.r, sin(a) * cos(b) * STAFF.r]; })].map(([x, y, z]) => new Vector3(x, y, z).multiplyScalar(U)) };
/** What of him he can lie on. */
let lies = null;
const LIES = { chest: 'body', head: 'head', collar: 'collar', globeL: 'globeL', globeR: 'globeR', armL: 'armL', armR: 'armR', foreL: 'elbowL', foreR: 'elbowR', handL: 'handL', handR: 'handR', hips: 'hip', shinL: 'kneeL', shinR: 'kneeR', footL: 'footL', footR: 'footR', plans: 'plans' };
function rests(m) {
  const { geos } = orsolenForm();
  lies ||= Object.entries(LIES).map(([id, joint]) => [joint, ends([geos[id].solid], 30)]);
  let low = 1e9;
  for (const [joint, balls] of lies) {
    const e = placeOf(m.model.parts[joint], m.model.root, _m).elements;
    for (const [x, y, z] of balls) low = min(low, _v.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]).applyQuaternion(m.model.root.quaternion).y);
  }
  return low;
}
export function goesDown(m, dt, u) {
  const { parts: p, root, walk: W, fighter: F } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  B.jolt = 0;
  B.sent = 0;
  const over = toppling(u);
  const [reads, shows, sinks] = [ramp(DONE.reads[0], DONE.reads[0] + 0.1, u) * (1 - ramp(...DONE.shows, u)), ramp(...DONE.shows, u), ramp(...DONE.sinks, u)];
  const feels = within(...[DONE.feels[0], DONE.feels[0] + 0.12, DONE.feels[1] + 0.1, DONE.finds + 0.1])(u);
  const pose = mix(STRUCK, KNEELS, ramp(...DONE.kneels, u));
  // (Line by line.)
  const line = fract((u - DONE.reads[0]) / 0.28);
  pose.hx += 0.24 * feels - 0.02 * reads - 0.5 * shows * (1 - sinks) + 0.44 * sinks;
  pose.hy = -0.34 * feels + reads * (0.16 - 0.32 * line) * (u > DONE.reads[0] ? 1 : 0);
  pose.lean += 0.14 * feels - 0.34 * shows * (1 - sinks) + 0.26 * sinks * (1 - over);
  pose.jaw = 0.1 + 0.4 * shows * (1 - sinks);
  const C = poseFighter(m, dt, pose, { t: T, hk: 0, look: 0, rate: 12, calm: 0, breaths: 1 - sinks });
  C.hk = 0;
  /* His hands: in one side of his robe; in the other; out; up before his nose; and as high as it will go. */
  const now = { ...EASY, ...JARRED, st: 0, sw: 0 };
  toward(now, { ...has({ a: 0.7, e: -0.8, r: 0.9, y: 0.8, p: 0.4 }, { a: 0.5, e: -0.6, r: 0.8 }), on: 0, br: 0.2, big: 1, A: 0, B: 0, C: 0 }, ramp(0.1, 0.6, u));
  const pat = 0.03 * sin(u * 34);
  toward(now, hand('L', { a: 0.1, e: -0.96, r: 0.5 + pat, y: 0, p: 0, o: 0.2 }), ramp(DONE.feels[0], DONE.feels[0] + 0.16, u));
  toward(now, hand('L', { a: -0.7, e: -0.8, r: 0.52 + pat, y: -0.6, p: 0.2, o: 0.3 }), ramp(DONE.feels[0] + 0.32, DONE.feels[0] + 0.46, u));
  toward(now, { ...hand('L', { a: -0.44, e: 0.02, r: 0.7, y: 0, p: 1.4, o: 0.1 }), A: 1 }, ramp(...DONE.holds, u));
  toward(now, { B: 1, C: 1, big: 1.3, br: 0.8 }, ramp(DONE.reads[0] + 0.2, DONE.reads[0] + 0.34, u));
  toward(now, { ...hand('L', { a: -0.1, e: 1.1, r: 1, y: 0, p: 1.5, o: 0.3 }), A: 0, B: 0, C: 0, br: 1.5, big: 1.4, gy: 0.8 }, shows);
  toward(now, { ...hand('L', { a: 0.4, e: -0.5, r: 0.8, y: 0.4, p: 0.4, o: 0 }), br: 0, big: 1, gy: -0.6 }, sinks);
  toward(now, hand('R', { a: 0.2, e: -0.8, r: 0.86, o: 0 }), clamp(over, 0, 1));
  now.gx = reads * (0.9 - 1.8 * line);
  now.gy = lerp(now.gy, -0.3, reads);
  B.lets = u >= DONE.lets;
  B.letsGo = u >= DONE.letsGo;
  B.shut = u > DONE.out[0] ? ramp(...DONE.out, u) * 0.9 : undefined;
  // What turns goes slower, and slower.
  B.stops = (B.stops ?? T + (B.wrath || 0) * 1.6) + dt * (1 - ramp(0.4, 4.9, u));
  arms(m, now, null);
  hangs(m, dt, C, now, { T, busy: false });
  hangCloth(m, dt);
  turns(m, T, now);
  face(m, dt, now, T);
  if (over > 0) for (const L of W.legs) [[L.hip, -0.6], [L.knee, 1.2], [L.foot, 0.4]].forEach(([o, x]) => { _q.setFromAxisAngle(_v.set(1, 0, 0), x); o.quaternion.slerp(_q, clamp(over * 1.2, 0, 1)); });
  // His robe goes flat with him.
  p.skirts.scale.x = lerp(1, 0.66, clamp(over, 0, 1));
  root.rotation.z = OVER * over;
  if (u > DONE.kneels[1]) { const low = rests(m); root.position.y = -low; root.position.x = -over * 6 * U; }
  if (B.lets) dropHeld(m, p.hand, dt, u, { from: DONE.lets, long: 0.5, to: [0.95, 0.5], turn: 0.7, tilt: Math.asin(STAFF.r / (STAFF.up - STAFF.butt)), weapon: LAID });
  if (B.letsGo) dropHeld(m, p.shield, dt, u, { from: DONE.letsGo, long: 0.34, to: [-0.9, 0.62], turn: -0.7, over: PI / 2, weapon: F.second, as: 'dropped2' });
  comesDown(m, u, T);
  sheet(m, u);
  const left = 1 - ramp(...DONE.out, u);
  bright(m.model.fire, max(0.14, 0.86 * left));
  bright(m.model.lit.sun, max(0.12, 0.96 * left * (0.8 + 0.2 * sin(T * 13))));
  bright(m.model.lit.eyes, max(0.1, (0.86 + 0.5 * shows) * left));
}

/** Each of the things that went round him: it goes on a little, and drops, and rings on the floor, and lies down. All of it stays level with the floor however he lies. */
function comesDown(m, u, T) {
  const { parts: p, root } = m.model;
  const B = bodyOf(m);
  const t = T + (B.wrath || 0) * 1.4;
  B.lies ||= [];
  // (They are the hall's now, not his.)
  p.works.position.set(0, 0, 0);
  root.updateMatrix();
  _m.copy(root.matrix).invert();
  p.works.matrixAutoUpdate = true;
  _m.decompose(p.works.position, p.works.quaternion, _s);
  const yaw = m.vyaw ?? m.yaw;
  WORK.forEach(([id, out, up, size], n) => {
    const g = p.work[n];
    const wheel = !/ringed|green|ember/.test(id);
    const from = DROPS[n];
    const a0 = (n / WORK.length) * TAU - yaw;
    const L = (B.lies[n] ||= { a: a0 + t * 0.6, was: T, turn: t * SPUN[n] });
    const w = u - from;
    if (w < 0) { L.a += (T - L.was) * 0.6 * (1 - 0.7 * ramp(0, from, u)); L.turn += (T - L.was) * SPUN[n]; }
    L.was = T;
    const r = max(out, 21) * U;
    const high = (B0.hip + up + 1.3 * sin(t * 1.3 + n * 2)) * U;
    const thick = (wheel ? 1.1 : ROUND[id]) * size * U;
    if (w < 0) { L.high = high; g.position.set(sin(L.a) * r, high, cos(L.a) * r); g.rotation.set(0.24, L.a + 0.5, L.turn); g.scale.setScalar(size); g.visible = true; return; }
    // Down like a stone; up again a little, twice; and what is a wheel goes round on its edge and over.
    const fall = Math.sqrt((2 * max(0.01, (L.high ?? high) - thick)) / 9.8);
    const rest = w - fall;
    const hop = rest < 0 ? 0 : abs(sin(rest * 9)) * 0.16 * exp(-rest * 4.2);
    const y = rest < 0 ? (L.high ?? high) - 4.9 * w * w : thick + hop;
    const roll = rest > 0 ? (1 - exp(-rest * 2.4)) * 0.3 : 0;
    g.position.set(sin(L.a) * (r + roll), y, cos(L.a) * (r + roll));
    const flat = wheel ? ramp(0, 0.7, rest) : 0;
    // (A wheel lies across x: on its side that is up.)
    g.rotation.set(0.24 * (1 - flat), L.a + 0.5, lerp(L.turn, wheel ? PI / 2 : L.turn + roll * 6, wheel ? flat : 1) + (wheel ? 0.12 * sin(rest * 24) * exp(-max(0, rest) * 4) * flat : 0));
    g.scale.setScalar(size);
    if (rest > 0 && !L.rang) { L.rang = true; g.getWorldPosition(_v); m.game?.fx?.burst?.(_v.x, _v.y + 0.05, _v.z, 0xc9a86a, 6, 1.4); }
  });
}
const ROUND = { ringed: 2.4, green: 1.9, ember: 2.2 };

/** The paper: in his fingers from when he finds it; and when they let it go, from side to side to the floor. */
function sheet(m, u) {
  const { parts: p, root } = m.model;
  const o = p.paper;
  const B = bodyOf(m);
  o.visible = u >= DONE.finds;
  if (!o.visible) return;
  if (u < DONE.loses) {
    // It stands up out of his fist, and the side with the writing on it is to him, till he holds it out for the rest of them.
    placed(m, p.handL, _p, 0, 0, 0);
    turnedAs(m, p.handL, _q);
    _d.set(0, 0, 1).applyQuaternion(_q);
    if (_d.y < 0) _d.negate();
    o.position.copy(_p).addScaledVector(_d, 3.4 * U);
    const show = ramp(...DONE.shows, u);
    o.rotation.set(-0.3 + 0.3 * show, lerp(PI - 0.2, 0, show), 0.08 * sin(u * 9));
    root.updateMatrix();
    (B.sheet ||= new Vector3()).copy(o.position).applyMatrix4(root.matrix);
    return;
  }
  const k = clamp((u - DONE.loses) / (DONE.lands - DONE.loses), 0, 1);
  const sway = sin(k * 11) * (1 - k);
  _p.set(B.sheet.x + 0.16 * sway - 0.1 * k, lerp(B.sheet.y, 0.24 * U, k ** 0.9), B.sheet.z + 0.3 * k);
  root.updateMatrix();
  _m.copy(root.matrix).invert();
  o.position.copy(_p).applyMatrix4(_m);
  o.rotation.set(lerp(-0.4, -PI / 2, smooth(k)), 0, 0.4 * sway + 0.5 * k);
  o.quaternion.setFromEuler(o.rotation).premultiply(_q.copy(root.quaternion).invert());
}

/* ------------------------------------------------------------ putting him together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: B0, burns: true, fists: true, kind: ORSOLEN_KIND, held: 'staff', shield: 'spanner', second: true, jaw: JAW, skirts: 'skirt', skirtTop: -1.6,
  hem: { stiff: 52, damp: 5.6, long: {} },
  weapon: { grip: 0, slide: 0 }, gait: { stride: 0.72, lift: 0.1, swing: 0.5, wide: 0.02 },
  extra(p, hang) {
    p.collar = hang(p.body, NECK.at, 'collar');
    p.plans = hang(p.body, [0, 0, 0], 'plans');
    p.hands = hang(p.hip, [DIAL[0], DIAL[1], DIAL[2] + 0.2], 'hands');
    p.chart = hang(p.hip, CHART.at, 'chart');
    p.irisR = hang(p.head, [EYES[0].x, EYES[0].y, EYES[0].z], 'irisR');
    p.irisL = hang(p.head, [EYES[1].x, EYES[1].y, EYES[1].z], 'irisL');
    p.mane = hang(p.head, [0, 4.8, -3.6], 'mane');
    p.capWorld = hang(p.head, [0, 10.6, -0.9], 'capWorld');
    for (const k of ['A', 'B', 'C']) p[`lens${k}`] = hang(p.head, LENSES[k].at, `lens${k}`);
    for (const [k, q] of SIDES) {
      const at = ([x, y, z]) => [x * q, y, z];
      p[`ear${k}`] = hang(p.head, [3 * q, 4, -0.6], `ear${k}`);
      p[`brow${k}`] = hang(p.head, [1.95 * q, 7.1, 4.2], `brow${k}`);
      p[`tuft${k}`] = hang(p.head, [2.9 * q, 5.4, -1.6], `tuft${k}`);
      p[`beard${k}`] = hang(p.jaw, BEARD[k].at, `beard${k}`);
      p[`globe${k}`] = hang(p.body, at(B0.shoulder), `globe${k}`);
      for (const b of ['A', 'B']) p[`bow${b}${k}`] = hang(p[`globe${k}`], at([GLOBE.at[0], GLOBE.at[1], 0]), `bow${b}${k}`);
    }
    const rings = [0, STAFF.up, 0];
    p.sun = hang(p.hand, rings, 'sun');
    p.ringA = hang(p.hand, rings, 'ringA');
    p.ringB = hang(p.ringA, [0, 0, 0], 'ringB');
    p.ringC = hang(p.ringB, [0, 0, 0], 'ringC');
    p.mobile = hang(p.hand, [0, STAFF.up + STAFF.pin, 0], 'mobile');
    p.works = hang(p.hip.parent, [0, B0.hip, 0], null);
    p.work = WORK.map(([id]) => hang(p.works, [0, 0, 0], id));
    p.paper = hang(p.hip.parent, [0, 0, 0], 'paper');
    p.paper.visible = false;
    p.chart.cloths = [];
    p.chart.traverse((o) => { if (o.isMesh) p.chart.cloths.push(bendy(o, U, BENDS)); });
  },
};
export function buildOrsolen() {
  const model = buildMan(orsolenForm(), LOOK);
  const { root, fire, parts: p, walk } = model;
  fire.toneMapped = false;
  const own = (...list) => { const mat = fire.clone(); for (const g of list) g.traverse((n) => { if (n.isMesh && n.material === fire) n.material = mat; }); return mat; };
  model.lit = { sun: own(p.sun), eyes: own(p.irisL, p.irisR) };
  walk.busy = /wind|gearorbit|loosegear|fallingsphere|sparkgap|unfinished|recover|stagger/;
  p.strikers = [{ node: p.hand, kind: 'blunt' }, { node: p.shield, kind: 'blunt' }];
  p.bust = p.head.children.find((o) => o.isMesh);
  p.bustRoom = 1.2;
  // A picture of him is taken as he is built.
  const him = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, y: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 60; i++) model.kind.each(him, 0.05, poseFighter(him, 0.05, CALM, { t: 0 }), null, 1, null);
  return model;
}
