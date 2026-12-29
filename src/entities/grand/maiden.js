import { Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { after, bendy, ripple, rippling } from '../adrift.js';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { lights } from '../bossFire.js';
import { clock } from '../elfRig.js';
import { dropHeld, hangCloth, placeOf, poseFighter } from '../fighterMoves.js';
import { grounded } from '../grounded.js';
import { buildMan, drift, poseMan, stance, swing } from '../man.js';
import { many } from '../manyLegs.js';
import { monsterEvents } from '../monsterDice.js';
import { lay, plumb } from '../plumb.js';
import { mix } from '../tornBlock.js';
import { along } from './fighterBody.js';
import { BROW, CROOK, FALL, FEELER, LAMPS, MAIDEN_BONES, MAIDEN_U, TRESS, WINGS, lightOf, maidenForm } from './maidenForm.js';

/**
 * How Ilvane, the Lantern Maiden, goes about it (her body is src/entities/grand/maidenForm.js; what her attacks do to the hall is
 * src/entities/grand/bosses/lanternmaiden.js).
 *
 * She does not walk so much as arrive: short steps, and nothing of her above the hem that shows them. Her staff stands on the floor by her
 * and the lamp swings from the crook of it; her wings lie folded for a mantle, and open for everything she means. Left alone she says good
 * evening, has a moth come to her finger, blows her lamp low and lets it come up again, and shakes her wings out and folds them, one and
 * then the other. Struck down she kneels, and it is she who goes out, a light at a time.
 */
const { abs, cos, max, min, PI, sin } = Math;
const TAU = PI * 2;
const U = MAIDEN_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };

/* ------------------------------------------------------------ how she stands ------------------------------------------------------------ */

const CALM = stance({ lean: -0.04, twist: -0.06, crouch: 0.01, rx: 0.47, ry: 0.6, rz: 0.56, re: -2.05, rb: -1.66, ra: 0.22, rr: -1.09, lx: 0.11, ly: 0.32, lz: 0.61, le: -2.09, z0: 0.03, z1: -0.03, hx: 0.08, hy: 0.06 });
const UP = stance({ lean: 0.02, twist: 0.08, turn: 0.04, crouch: 0.03, rx: 0.08, ry: 0.49, rz: 0.5, re: -2.02, rb: -1.41, ra: 0.08, rr: -0.71, lx: -0.18, ly: -0.23, lz: 0.55, le: -1.97, z0: 0.14, z1: -0.12, hx: 0.1, hy: -0.04 }, CALM);
const STRUCK = stance({ lean: -0.2, twist: 0.26, roll: 0.06, crouch: 0.06, rx: -0.01, ry: 0.23, rz: 0.42, re: -1.89, rb: -1.5, ra: 0.23, rr: -0.7, lx: -0.94, ly: 0.09, lz: 0.49, le: -1.97, z0: 0.1, z1: -0.26, hx: -0.1, hy: 0.3, hz: 0.16 }, CALM);

/* What she does with herself, blow by blow. */
/** The lamp brought before her, and a hand over it; the hand comes down on it; and out go her arms, and all of her wings. */
const HUSH = stance({ lean: 0.02, twist: 0.1, crouch: 0.04, rx: -0.56, ry: 0.9, rz: 0.22, re: -0.12, rb: -1.88, ra: -0.41, rr: -3.14, lx: -0.78, ly: 0.72, lz: 1.5, le: -1.7, z0: 0.16, z1: -0.14, hx: -0.04 }, UP);
const SHUT = stance({ lean: 0.3, twist: 0.14, crouch: 0.16, rx: -0.2, ry: -0.13, rz: 0.17, re: -0.72, rb: -1.56, ra: -0.05, rr: 0.65, lx: -0.88, ly: 0.68, lz: 1.5, le: -2.07, z0: 0.22, z1: -0.2, hx: 0.34 }, UP);
const FLUNG = stance({ lean: -0.12, twist: -0.04, crouch: 0.02, rx: -0.04, ry: 0.46, rz: 1.16, re: -1.4, rb: -0.72, ra: 0.31, rr: 0.02, lx: -0.14, ly: 0.11, lz: 1.5, le: -0.57, z0: 0.26, z1: -0.24, hx: -0.3 }, UP);
const SHOWN = stance({ lean: 0.1, twist: -0.04, crouch: 0.12, rx: 0.08, ry: 0.43, rz: 1.13, re: -1.47, rb: -1.28, ra: 0.3, rr: -0.76, lx: -0.85, ly: -0.63, lz: 0.87, le: -1.05, z0: 0.26, z1: -0.24, hx: 0.16 }, UP);
/** Her sleeve goes back, with what is asleep in it; and comes through. */
const DRAWN = stance({ lean: 0, twist: -0.56, turn: -0.2, roll: -0.05, crouch: 0.06, rx: 0.59, ry: 0.9, rz: 0.74, re: -2.07, rb: -1.76, ra: 0.54, rr: -1.58, lx: -0.46, ly: -0.41, lz: 1.25, le: -0.1, z0: -0.16, z1: 0.2, hx: 0.04, hy: 0.4 }, UP);
const BEHIND = stance({ lean: 0.02, twist: -0.8, turn: -0.28, roll: -0.08, crouch: 0.12, rx: 0.8, ry: 0.9, rz: 0.77, re: -1.96, rb: -2.2, ra: 0.95, rr: -2.44, lx: -0.48, ly: -0.24, lz: 1.35, le: -0.1, z0: -0.24, z1: 0.24, hx: 0.06, hy: 0.6 }, UP);
const SENT = stance({ lean: 0.22, twist: 0.6, turn: 0.24, roll: 0.04, crouch: 0.1, fwd: 0.08, rx: 0.12, ry: 0.27, rz: 0.17, re: -0.59, rb: -1.48, ra: 0.27, rr: -0.46, lx: -1.27, ly: 0.05, lz: 0.61, le: -1.06, z0: 0.4, z1: -0.34, hx: -0.12, hy: -0.4 }, UP);
/** Up for the chain, on her toes; and down with it, as her staff goes up; and the foot of that on the floor. */
const REACHES = stance({ lean: -0.08, twist: -0.1, roll: 0.08, crouch: 0, rx: 0.45, ry: 0.73, rz: 0.3, re: -1.99, rb: -1.5, ra: 0.27, rr: -0.8, lx: -1.93, ly: 0.09, lz: 0.03, le: -1.37, z0: 0.08, z1: -0.08, hx: -0.42 }, UP);
const HAS_IT = stance({ lean: -0.12, twist: -0.16, roll: 0.14, crouch: -0.04, rx: 0.48, ry: 0.87, rz: 0.07, re: -1.85, rb: -1.38, ra: 0.33, rr: -0.61, lx: -1.91, ly: 1.2, lz: 0.85, le: -0.86, z0: 0.06, z1: -0.06, hx: -0.6 }, UP);
const PULLS = stance({ lean: 0.08, twist: 0.2, roll: -0.12, crouch: 0.1, rx: -1.78, ry: 0.07, rz: -0.29, re: -1.49, rb: -1.52, ra: -0.25, rr: -0.94, lx: -1.16, ly: -0.29, lz: 0.76, le: -2.1, z0: 0.18, z1: -0.18, hx: -0.34 }, UP);
const DOWN = stance({ lean: 0.34, twist: -0.06, crouch: 0.2, rx: -0.41, ry: 0.68, rz: -0.17, re: -1, rb: -1.61, ra: -0.1, rr: -0.24, lx: -0.38, ly: -0.63, lz: 0.79, le: -1.25, z0: 0.36, z1: -0.3, hx: 0.12 }, UP);
/** Both hands on it before her; held up; and she is down on one knee behind it, with her head bowed. */
const OFFERS = stance({ lean: -0.03, twist: 0.06, crouch: 0.02, rx: -0.24, ry: 0.1, rz: -0.53, re: -1.23, rb: -1.53, ra: -0.07, rr: -0.1, two: 1, z0: 0.06, z1: -0.06, hx: -0.1, hy: 0 }, UP);
const LIFTS = stance({ lean: -0.1, twist: 0.06, crouch: -0.03, rx: -0.8, ry: -0.79, rz: 0.18, re: -1.45, rb: -1.63, ra: 0.57, rr: -0.42, two: 1, z0: 0.08, z1: -0.08, hx: -0.4, hy: 0 }, UP);
const KNEELS = stance({ lean: 0.18, twist: 0.04, crouch: 0.47, tip: 0.04, rx: -0.86, ry: -0.46, rz: -0.21, re: -1.68, rb: -1.63, ra: 0.23, rr: -0.51, two: 1, z0: 0.3, z1: -0.44, u1: 0.02, hx: 0.36, hy: 0 }, UP);
const BOWS = stance({ lean: 0.3, twist: 0.04, crouch: 0.49, tip: 0.05, rx: -1.07, ry: -0.6, rz: -0.1, re: -1.71, rb: -1.66, ra: 0.35, rr: -0.53, two: 1, z0: 0.3, z1: -0.44, u1: 0.02, hx: 0.56, hy: 0 }, UP);
/** The staff level under her arm; back; and the lamp is out before her at the end of it, to see by. */
const LEVELS = stance({ lean: 0.02, twist: 0.5, turn: 0.2, crouch: 0.08, rx: 0.59, ry: -0.14, rz: 0.39, re: -1.96, rb: -0.05, ra: -0.32, rr: 3.14, two: 1, z0: 0.24, z1: -0.22, hx: 0, hy: -0.36 }, UP);
const COCKS = stance({ lean: -0.06, twist: 0.7, turn: 0.85, crouch: 0.14, fwd: -0.08, rx: 0.48, ry: 0.73, rz: -0.32, re: -2.06, rb: 0.53, ra: -1.4, rr: 3.14, two: 1, z0: 0.26, z1: -0.3, hx: -0.04, hy: -0.54 }, UP);
const SHOWS = stance({ lean: 0.24, twist: -0.24, turn: -0.08, crouch: 0.12, fwd: 0.16, rx: 0.27, ry: 0.3, rz: -1.1, re: -1.74, rb: 0.27, ra: -0.02, rr: 2.92, two: 1, z0: 0.5, z1: -0.42, hx: -0.14, hy: 0.16 }, UP);
/** The end of her: on her staff; on her knees by it; and her head down. */
const LEANS = stance({ lean: 0.16, twist: 0.1, roll: -0.06, crouch: 0.12, rx: -0.16, ry: -0.04, rz: -0.13, re: -1.33, rb: -1.53, ra: -0.08, rr: -1.24, two: 1, z0: 0.12, z1: -0.16, hx: 0.3, hy: 0.1 }, UP);
const SUNK = stance({ lean: 0.06, twist: 0.04, crouch: 0.49, tip: 0.02, rx: -0.78, ry: -0.55, rz: 0.59, re: -1.96, rb: -1.37, ra: 0.35, rr: -1.22, two: 1, z0: -0.4, z1: -0.42, hx: -0.16, hy: 0.1 }, UP);
const OVER = stance({ lean: 0.34, twist: 0, crouch: 0.52, tip: 0.05, rx: 0.42, ry: -0.83, rz: 1, re: -2.1, rb: -0.25, ra: -0.73, rr: 0, lx: 0.19, ly: 0.3, lz: 0.44, le: -2.1, z0: -0.4, z1: -0.42, hx: 0.6, hy: 0 }, UP);

/**
 * And with what is hers alone. `post`: how much of her staff's weight is on the floor, `turn` which way the crook of it looks (out from her); her wings: `fo`, `ho`
 * how far the fore and the hind ones are open, `fwd` brought forward, `tilt` their tails out behind her, `cup` and `curl` how they bend, `skew` more of the left
 * one back and of the right one forward, `shiver`; and how brightly `big`, the lamp on her staff, the `small` ones and the `eyes` of her wings burn.
 */
const REST = { post: 0, turn: 1.25, fo: -0.1, ho: -0.2, fwd: 0.3, tilt: 0.04, cup: 0.6, curl: 0, skew: 0, shiver: 0, big: 1, small: 1, eyes: 1 };
export const MOVES = {
  snuff: {
    wind: 0.9,
    rows: [[-0.9, null], [-0.5, HUSH], [-0.12, SHUT], [0, FLUNG, 'in'], [0.26, SHOWN, 'out'], [0.46, SHOWN], [0.95, null]],
    more: [
      [-0.9, null], [-0.5, { turn: -0.7, fo: -0.2, ho: -0.3, fwd: 0.5, big: 1.25 }], [-0.2, { turn: -0.7, fo: -0.3, ho: -0.4, fwd: 0.8, cup: 1, big: 1.1, small: 0.8, eyes: 0.4 }], [-0.1, { turn: -0.7, fo: -0.3, ho: -0.4, fwd: 0.8, cup: 1, big: 0, small: 0, eyes: 0 }],
      [0.02, { turn: 1.25, fo: 1.7, ho: 0.95, fwd: 0.1, cup: 0, curl: 0.3, big: 0, small: 0, eyes: 1.7 }, 'in'], [0.3, { turn: 1.25, fo: 1.8, ho: 1, fwd: -0.2, cup: 0, curl: -0.3, shiver: 1, big: 0, small: 0, eyes: 1.5 }],
      [0.5, { turn: 1.25, fo: 1.4, ho: 0.8, fwd: 0, cup: 0.1, big: 0, small: 0.4, eyes: 1.2 }], [0.62, { fo: 0.9, ho: 0.5, big: 1.5, small: 1.2 }, 'in'], [0.95, null],
    ],
  },
  moths: {
    wind: 1.1,
    rows: [[-1.1, null], [-0.7, DRAWN], [-0.15, BEHIND], [0, SENT, 'in'], [0.5, SENT], [1.05, null]],
    more: [
      [-1.1, null], [-0.7, { fo: 0.8, ho: 0.5, fwd: -0.3, skew: 0.5, cup: 0.2 }], [-0.15, { fo: 1.25, ho: 0.7, fwd: -0.5, skew: 0.8, cup: 0, curl: -0.3, shiver: 0.6, eyes: 1.4 }],
      [0.02, { fo: 1.3, ho: 0.7, fwd: 0.5, skew: -0.6, cup: 0.4, curl: 0.5, eyes: 1.6 }, 'in'], [0.5, { fo: 1.1, ho: 0.6, fwd: 0.2, skew: -0.5, cup: 0.2, eyes: 1.2 }], [1.05, null],
    ],
  },
  lampfall: {
    wind: 1.25,
    rows: [[-1.25, null], [-0.86, REACHES], [-0.5, HAS_IT], [-0.28, PULLS, 'in'], [-0.12, PULLS], [0, DOWN, 'in'], [0.36, DOWN], [0.95, null]],
    more: [
      [-1.25, null], [-0.86, { post: 1, fo: 0.3, ho: 0.1, fwd: 0, cup: 0.3 }], [-0.5, { post: 1, fo: 0.9, ho: 0.5, fwd: -0.2, cup: 0.1, big: 0.7, small: 1.3 }], [-0.28, { fo: 1.5, ho: 0.9, fwd: -0.2, cup: 0, curl: -0.3 }, 'in'], [-0.12, { fo: 1.6, ho: 0.95, fwd: -0.3, cup: 0, big: 1.3 }],
      [0, { post: 1, turn: 0.85, fo: 0.8, ho: 0.5, fwd: 0.4, cup: 0.2, curl: 0.5, big: 1.8 }, 'in'], [0.36, { post: 1, turn: 0.85, fo: 0.5, ho: 0.3, fwd: 0.2, cup: 0.4, big: 1.3 }], [0.95, null],
    ],
  },
  gutter: {
    wind: 1.15,
    rows: [[-1.15, null], [-0.72, OFFERS], [-0.22, LIFTS], [0, KNEELS, 'in'], [0.6, BOWS], [0.75, BOWS], [1.25, null]],
    more: [
      [-1.15, null], [-0.72, { turn: 0.1, fo: 0.1, ho: 0, fwd: 0.2, big: 1.1 }], [-0.22, { turn: 0, fo: 1.1, ho: 0.7, fwd: -0.1, cup: 0, big: 1.6, small: 1.3, eyes: 1.4 }],
      [0, { post: 1, turn: 0, fo: 0.7, ho: 0.4, fwd: -0.1, tilt: 0.7, cup: 0, curl: -0.5, big: 2, small: 1.5, eyes: 1.8 }, 'in'], [0.3, { post: 1, turn: 0, fo: 0.75, ho: 0.44, fwd: -0.1, tilt: 0.95, cup: 0, curl: -0.8, big: 0.3, small: 0.4, eyes: 0.5 }],
      [0.75, { post: 1, turn: 0, fo: 0.7, ho: 0.4, tilt: 0.95, cup: 0.1, curl: -0.8, big: 0.4, small: 0.5, eyes: 0.6 }], [1.25, null],
    ],
  },
  longwick: {
    wind: 1.05,
    rows: [[-1.05, null], [-0.64, LEVELS], [-0.14, COCKS], [0, SHOWS, 'in'], [0.6, SHOWS], [1.1, null]],
    more: [
      [-1.05, null], [-0.64, { fo: 0.3, ho: 0.1, fwd: 0, cup: 0.3 }], [-0.14, { fo: 0.9, ho: 0.5, fwd: -0.5, cup: 0, big: 1.4 }], [0, { fo: 0.6, ho: 0.35, fwd: -0.9, cup: 0, curl: -0.4, big: 2.2, eyes: 1.3 }, 'in'], [0.6, { fo: 0.5, ho: 0.3, fwd: -0.7, cup: 0, curl: -0.2, big: 1.9, eyes: 1.2 }], [1.1, null],
    ],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to herself, by how far into it she is, 0 to 1 ------------------------------------------------------------ */

/** She lifts the lamp to see who it is, and is glad, and inclines to them. */
const looks = within(0.1, 0.22, 0.62, 0.78);
const bobs = within(0.34, 0.44, 0.5, 0.6);
const LOOKS = stance({ rx: -0.82, ry: 0.46, rz: -0.16, re: -1.86, rb: -1.03, ra: -0.52, rr: -0.27 }, CALM);
/** One of the three comes down to her finger. She does not breathe; and it goes. */
const holds = within(0.12, 0.24, 0.74, 0.86);
export const LANDS = [0.24, 0.36];
export const LEAVES = [0.68, 0.76];
const perched = within(...LANDS, ...LEAVES);
const FINGER = stance({ lx: -0.41, ly: 0.25, lz: 0.34, le: -1.76 }, CALM);
/** She brings it round before her, and blows; it is very nearly out; and it comes up again, better. */
const brings = within(0.1, 0.22, 0.7, 0.84);
const blows = within(0.3, 0.38, 0.42, 0.48);
export const low = (u) => ramp(0.36, 0.44, u) * (1 - ramp(0.52, 0.66, u));
const TRIMS = stance({ rx: -0.32, ry: 0.19, rz: 0.18, re: -0.18, rb: -1.59, ra: -0.1, lx: -0.69, ly: 0.44, lz: 0.42, le: -1.96, rr: 0.64 }, CALM);
/** All four of them out, and shaken; and laid back, the left, and then the right. */
const shakes = within(0.2, 0.3, 0.44, 0.52);
const [leftOut, rightOut] = [within(0.08, 0.2, 0.52, 0.66), within(0.08, 0.2, 0.66, 0.8)];

export const MAIDEN_KIND = {
  calm: CALM, up: UP,
  poses: { HUSH, SHUT, FLUNG, SHOWN, DRAWN, BEHIND, SENT, REACHES, HAS_IT, PULLS, DOWN, OFFERS, LIFTS, KNEELS, BOWS, LEVELS, COCKS, SHOWS, LEANS, SUNK, OVER, STRUCK, LOOKS, FINGER, TRIMS },
  run: { lean: 0.2, crouch: 0.03, hx: -0.06 },
  habits: [
    ({ into: u }) => { const [k, b] = [looks(u), bobs(u)]; return { ...blend(k, CALM, LOOKS), lean: -0.04 + 0.16 * b, crouch: 0.01 + 0.09 * b, hx: 0.08 - 0.14 * k + 0.44 * b, hy: 0.06 - 0.1 * k, z1: -0.03 - 0.16 * b, lx: lerp(CALM.lx, -0.3, k), lz: lerp(CALM.lz, 0.6, b) }; },
    ({ into: u }) => { const [k, p] = [holds(u), perched(u)]; return { ...blend(k, CALM, FINGER), hx: 0.08 + 0.2 * p, hy: 0.06 + 0.3 * k, hz: -0.14 * p, twist: -0.06 - 0.08 * k, lean: -0.04 + 0.04 * p }; },
    ({ into: u }) => { const [k, b] = [brings(u), blows(u)]; return { ...blend(k, CALM, TRIMS), lean: -0.04 + 0.14 * b + 0.06 * k, hx: 0.08 + 0.1 * k + 0.08 * b, hy: 0.06 - 0.3 * k, jaw: 0, twist: -0.06 - 0.1 * k }; },
    ({ into: u }) => { const k = rightOut(u); const l = leftOut(u); return { twist: -0.06 + 0.16 * (k - l), lean: -0.04 - 0.08 * k, hx: 0.08 - 0.2 * l, hy: 0.06 + 0.4 * (l - k) + 0.02 * shakes(u) * sin(u * 300), lz: lerp(CALM.lz, 0.6, k), crouch: 0.01 - 0.02 * k }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, [UP, UP, { hold: overAt(o), back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 0.55, every: 8.6, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const own = habitsOf(m);
    const u = C.into ?? 0;
    const calm = s == null && /^(idle|wander)$/.test(m.state || 'idle');
    const now = s != null ? along(MOVES[blow].more, REST, s, wind, MOVES[blow].wind) : { ...REST };
    if (s == null) {
      now.post = 1;
      now.turn = lerp(now.turn, -0.5, own[2] * brings(u));
      now.post *= 1 - own[0] * looks(u);
      now.big = 1 + 0.35 * own[0] * looks(u) - 0.86 * own[2] * low(u);
      const [l, r] = [own[3] * leftOut(u), own[3] * rightOut(u)];
      now.shiver = own[3] * shakes(u);
      Object.assign(now, { left: l, right: r });
      if (!calm) Object.assign(now, { post: 0, fo: 0.02, ho: -0.08 });
      // At a run they stream out behind her.
      const go = smooth(clamp(C.pace * C.run, 0, 1));
      now.fo += 0.24 * go; now.ho += 0.16 * go; now.tilt += 0.5 * go; now.cup *= 1 - 0.6 * go;
      const h = smooth(clamp(C.hk || 0, 0, 1));
      now.fo += 0.7 * h; now.ho += 0.4 * h; now.fwd -= 0.3 * h; now.big -= 0.6 * h;
    }
    hers(m, dt, C, { ...now, s, wind, blow, own, u });
  },
  fall: { gone: 4.4 },
};
/** How far she has gone over to each of her habits, 0 to 1. */
const habitsOf = (m) => MAIDEN_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
const bodyOf = (m) => (m.ilvane ||= { on: {}, post: 1, turn: REST.turn });

const _a = new Vector3();
const _b = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _s = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));
const SIDES = [['L', -1], ['R', 1]];

/** Everything of hers that is not a man's, this frame. */
function hers(m, dt, C, now) {
  const B = bodyOf(m);
  B.post += (now.post - B.post) * (now.s != null ? 1 : soon(dt, 7));
  B.turn += (now.turn - B.turn) * (now.s != null ? soon(dt, 20) : soon(dt, 6));
  if (B.post > 0.002) grounded(m, smooth(B.post), 0.07 * smooth(clamp(C.pace * 1.6, 0, 1)) * max(0, sin(C.a)), B.turn);
  hangs(m, dt, C, now);
  wings(m, dt, C, now);
  swarm(m, dt, now);
  burns(m, dt, now);
  sheds(m, now);
}

/* ------------------------------------------------------------ what hangs from her ------------------------------------------------------------ */

function hangs(m, dt, C, { s }) {
  const { parts: p } = m.model;
  const t = clock(m);
  const [fb, lr] = drift(m, C, t);
  for (const [k, q] of SIDES) {
    plumb(m, `sleeve${k}`, p[`sleeve${k}`], dt, { x: 0.05 + fb * 0.8 + 0.03 * sin(t * 1.2 + q), z: lr * 0.6, low: -1.9, high: 2.2, stiff: 46, damp: 4.6 });
    plumb(m, `tress${k}`, p[`tress${k}`], dt, { x: -0.12 + fb * 0.5 + 0.02 * sin(t * 1.5 + q), z: lr * 0.5 + q * 0.06, low: -0.5, high: 0.06, stiff: 60, damp: 5 });
    const lift = 0.16 * sin(t * 0.9 + q * 0.7) + 0.12 * sin(t * 2.3 + q * 2);
    swing(m, `feeler${k}`, p[`feeler${k}`], dt, { x: -0.1 * lift - 0.6 * fb - 0.7 * (C.hk || 0), z: -q * (0.06 * lift + 0.12 * (m.man?.up || 0)), stiff: 90, damp: 7, rest: [-0.2, 0, -q * 0.12] });
  }
  plumb(m, 'fall', p.fall, dt, { x: 0.1 + fb + 0.03 * sin(t * 1.1), z: lr * 0.7, low: 0.02, high: 1.2, stiff: 40, damp: 4.4 });
  plumb(m, 'lamp', p.lamp, dt, { x: fb * 0.7 + 0.03 * sin(t * 1.3), z: lr * 1.2 + 0.05 * sin(t * 0.9 + 1), low: -3, high: 3, stiff: s == null ? 52 : 190, damp: s == null ? 2.6 : 15 });
  plumb(m, 'brow', p.brow, dt, { x: fb * 0.6 + 0.03 * sin(t * 2.1), z: lr + 0.05 * sin(t * 1.7), low: -0.8, high: 0.5, stiff: 120, damp: 4 });
  GIRDLE.forEach(([x], i) => {
    // They lie against her skirts, that stand further out than her hips.
    const o = p.girdle[i];
    plumb(m, `girdle${i}`, o, dt, { x: -0.3 + fb * 0.4 + 0.02 * sin(t * 1.9 + i * 2), z: Math.sign(x) * 0.3 + lr * 0.8 + 0.02 * sin(t * 1.4 + i), low: -0.9, high: -0.26, stiff: 100, damp: 4 });
    o.children[1].rotation.set(-0.7 * o.rotation.x, 0, -0.7 * o.rotation.z);
  });
}

/* ------------------------------------------------------------ her wings ------------------------------------------------------------ */

/** How they bend, in units, by the size of one: round her shoulders; the tails of them forward; and a ripple down. */
const bends = (long) => [
  (x, y, z, out) => { const e = clamp((abs(x) - 2) / (long * 0.42), 0, 1.2); const h = 0.35 + 0.65 * clamp(-y / (long * 0.5), 0, 1); out[2] = long * 0.27 * e * e * h; out[0] = -Math.sign(x) * long * 0.1 * e * e * h; },
  (x, y, z, out) => { const h = clamp(-y / long, 0, 1); out[2] = long * 0.28 * h * h; },
  ...rippling((x, y, z, out) => { const h = clamp(-y / long, 0, 1); const e = clamp(abs(x) / (long * 0.42), 0, 1); out[2] = long * 0.03 * (0.2 + h) * (0.4 + e); return h * 5 + e * 2.2; }),
];
const BENDS = { fore: bends(WINGS.fore.long), hind: bends(WINGS.hind.long) };
/** What of each would be the first through the floor. */
const LOWEST = { fore: [[17.8, -34.4], [15, -37.6], [11, -34.6], [6, -32.4], [1.6, -29], [17, -27], [14.4, -17], [-1.4, -21]], hind: [[11.8, -24.6], [8.4, -28.4], [3.6, -27.4], [-0.6, -23], [12.8, -18], [11, -10.6]] };
const WAY = ['open', 'fwd', 'tilt', 'cup', 'curl'];

function spread({ g, side, cloths, at: a }, wave, w) {
  g.rotation.set(a.tilt, -side * a.fwd, side * a.open, 'YXZ');
  for (const c of cloths) {
    c.morphTargetInfluences[0] = a.cup;
    c.morphTargetInfluences[1] = a.curl;
    ripple(c, 2, wave, w);
  }
}
/** How far the lowest of it is off the floor, in units. */
function clearOf({ g, side, kind, at: a }, body) {
  g.updateMatrix();
  _m.multiplyMatrices(body, g.matrix);
  let least = 99;
  const go = [0, 0, 0];
  for (const [x, y] of LOWEST[kind]) {
    _v.set(x, y, 0);
    BENDS[kind].slice(0, 2).forEach((bend, i) => { go[0] = go[1] = go[2] = 0; bend(x, y, 0, go); const k = i ? a.curl : a.cup; _v.x += go[0] * k; _v.z += go[2] * k; });
    _v.x *= side;
    least = min(least, _v.multiplyScalar(U).applyMatrix4(_m).y / U);
  }
  return least;
}
const SPARE = 0.5;
function wings(m, dt, C, now) {
  const { root, parts: p, walk: W } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const breath = 0.03 * sin(t * 0.9);
  const [fb, lr] = drift(m, C, t);
  placeOf(p.body, root, _body);
  const floor = (W?.drop || 0) / (m.baseScale || 1) / U;
  for (const w of p.wings) {
    const { side, kind, key } = w;
    const fore = kind === 'fore';
    const out = (side < 0 ? now.left : now.right) || 0;
    const rigid = now.s != null;
    const want = {
      open: (fore ? now.fo : now.ho) + breath + out * (fore ? 1.7 : 1.1) + 0.05 * lr * side + now.shiver * 0.05 * sin(t * 46 + side),
      fwd: now.fwd + now.skew * side * 0.7 - out * 0.35 + now.shiver * 0.16 * sin(t * 38 + (fore ? 0 : 1.4)),
      tilt: now.tilt + (fore ? 0.03 : 0) + max(0, fb) * 0.5,
      cup: now.cup * (1 - out) * (fore ? 1 : 0.8),
      curl: now.curl - fb * 0.8,
    };
    for (const q of WAY) w.at[q] = after(B.on, key + q, want[q], rigid ? 260 : 60, rigid ? 26 : 11, dt);
    const [wave, go] = [0.5 + 0.8 * C.pace + 0.8 * now.shiver, t * 2.2 + side + (fore ? 0 : 1)];
    spread(w, wave, go);
    // However low she is, a wing does not go through the floor: the tail of it goes out along it.
    for (let i = 0; i < 24; i++) {
      const over = clearOf(w, _body) - floor;
      if (over > SPARE) break;
      if (w.at.tilt < 1.15) w.at.tilt += clamp((SPARE + 0.2 - over) / 24, 0.02, 0.2);
      else w.at.open += 0.06;
      spread(w, wave, go);
    }
  }
}
const _body = new Matrix4();

/* ------------------------------------------------------------ what flies round her ------------------------------------------------------------ */

/** Three moths that never leave her, each on a round of its own: how wide, how fast, how high, how far up and down, and where it begins. */
const ROUNDS = [[0.92, 0.7, 1.86, 0.16, 0], [0.74, -0.9, 1.5, 0.22, 2.1], [1.08, 0.56, 1.16, 0.2, 4.4]];
const SIZE = 1.15;
/** How bright a light is: past its own brightness it goes white, as they do, and not green. */
const bright = (mat, k) => { const h = max(0, k - 1); mat.color.setRGB(min(k, 1) + 1.9 * h, min(k, 1) + 0.6 * h, min(k, 1) + 0.1 * h); };
/** How far up its wings are, `beat` turns into their stroke. */
const strokes = (beat) => sin(beat * TAU) * 0.85 + 0.25;
/** Puts one of them where it is to be, with its wings as far up as `flap`. */
function putMoth({ model }, i, place, yaw, pitch, size, flap) {
  _q.setFromAxisAngle(_w.set(0, 1, 0), yaw).multiply(_r.setFromAxisAngle(_w.set(1, 0, 0), pitch));
  for (const [k, q] of SIDES) {
    _n.compose(place, _q, _s.setScalar(max(1e-4, size))).multiply(_m.makeRotationZ(q * flap));
    for (const o of model.moths[k]) { o.setMatrixAt(i, _n); o.instanceMatrix.needsUpdate = true; }
  }
}
function swarm(m, dt, { s, blow, own, u }) {
  const { parts: p, root } = m.model;
  const T = clock(m);
  // They go down the hall with the others, and there are always three more.
  const out = blow === 'moths' && s != null ? ramp(-0.5, -0.1, s) * (1 - ramp(0.6, 0.95, s)) : 0;
  ROUNDS.forEach(([r, w, h, dip, a0], i) => {
    const a = a0 + T * w * 1.5;
    _a.set(sin(a) * r, h + sin(T * 1.9 + i * 2) * dip - root.position.y, cos(a) * r);
    let [yaw, pitch, flap] = [a + (w > 0 ? PI / 2 : -PI / 2), -0.2, strokes(T * 3.4 + i * 0.31)];
    if (!i && own[1] > 0.002) {
      const k = own[1] * perched(u);
      const from = _b.copy(_a);
      on(m, p.handL, _a, -0.2, -4.6, 0.6);
      _a.y += 0.02;
      // It comes in from over her, and slows.
      _a.lerp(from, 1 - smooth(k));
      _a.y += 0.24 * sin(k * PI);
      const round = 2.6 - yaw;
      yaw += (round - TAU * Math.round(round / TAU)) * smooth(k);
      pitch = lerp(-0.2, -0.5, k);
      // Sitting, it only opens them and shuts them.
      flap = lerp(flap, 0.75 + 0.45 * sin(T * 2.4), smooth(clamp((k - 0.8) / 0.2, 0, 1)));
    }
    putMoth(m, i, _a, yaw, pitch, SIZE * (1 - out), flap);
  });
}

/* ------------------------------------------------------------ her lights ------------------------------------------------------------ */

function burns(m, dt, now) {
  const { lit, fire } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const rage = m.raging ? 0.16 : 0;
  const quick = now.s != null ? 30 : 9;
  const k = (key, to) => (B.on[key] = (B.on[key] ?? to) + (to - (B.on[key] ?? to)) * soon(dt, quick));
  const flick = (i, by) => by * (sin(T * 7.1 + i * 2) * 0.5 + sin(T * 13.7 + i) * 0.5);
  lights(fire, 1 + rage, 0);
  bright(lit.big, max(0.03, 0.98 * k('big', now.big) + rage + flick(0, 0.05)));
  lights(lit.brow, max(0.03, 0.98 * k('small', now.small) + rage + flick(1, 0.05)), 0);
  lit.girdle.forEach((o, i) => lights(o, max(0.03, 0.94 * B.on.small + rage + flick(i + 2, 0.06)), 0));
  bright(lit.eyes, max(0.03, (0.84 + 0.1 * sin(T * 1.1)) * k('eyes', now.eyes) + rage));
}

const GOLD = [0xffffff, 0xcfe6ff, 0x8fc4ff];
/** Dust, off her wings as they open; and the smoke of a wick that is out. */
function sheds(m, { s, blow, shiver, own, u }) {
  const g = m.game;
  if (!g?.fx?.emit || !m.obj) return;
  const { parts: p } = m.model;
  const wide = max(shiver, own[3] * shakes(u));
  for (const { R } of monsterEvents(m, 'dust', 26, wide > 0.1)) {
    const w = p.wings[(R() * 4) | 0];
    w.g.localToWorld(at(_v, w.side * (4 + R() * 12), -8 - R() * 24, 0));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.8, -0.1 - R() * 0.4, (R() - 0.5) * 0.8, GOLD[(R() * 3) | 0], 0.05 + 0.05 * R(), 1.3, 0.3);
  }
  const out = blow === 'snuff' && s != null && s > -0.08 && s < 0.45 ? 1 : own[2] * low(u);
  for (const { R } of monsterEvents(m, 'wick', 14, out > 0.5)) {
    p.lamp.localToWorld(at(_v, (R() - 0.5) * 3, lightOf(LAMPS.big) + 6, (R() - 0.5) * 3));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.3, 0.7 + R() * 0.6, (R() - 0.5) * 0.3, R() < 0.5 ? 0x5a6488 : 0x8a94b0, 0.09 + 0.08 * R(), 1.2, -0.3);
  }
}

/* ------------------------------------------------------------ the end of her ------------------------------------------------------------ */

/**
 * By seconds since: she has her staff to hold her; she is on her knees by it; it goes over; her wings come round her; and out they go: the lamp on her staff, the three at
 * her girdle, the one before her brow, and the eyes of her wings. The moths were never hers to keep: they go up. She is still kneeling when she goes to dust.
 */
export const DONE = { leans: 0.42, sinks: [0.5, 1.2], lets: 1.5, lies: 2.05, folds: [1.5, 2.5], bows: [1.7, 2.5], big: [0.9, 1.35], girdle: [2.1, 2.4, 2.7], brow: 3.05, eyes: [3.2, 3.8], flies: 1.2, gone: MAIDEN_KIND.fall.gone };
/** Where the staff lies: across before her, from her right. */
const FELL = { from: DONE.lets, long: DONE.lies - DONE.lets, to: [0.86, 0.62], turn: 0.5, over: PI / 2 };

export function goesOut(m, dt, u) {
  const { parts: p, root, lit, fire } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  const pose = mix(mix(mix(STRUCK, LEANS, ramp(0.1, DONE.leans, u)), SUNK, ramp(...DONE.sinks, u)), OVER, ramp(...DONE.bows, u));
  const C = poseFighter(m, dt, pose, { t: T, hk: 0, look: 0, rate: 12, calm: 0, breaths: 0.4 });
  C.hk = 0;
  hangCloth(m, dt);
  const k = ramp(...DONE.folds, u);
  const props = ramp(0.1, 0.4, u) * (1 - ramp(DONE.lets - 0.05, DONE.lets + 0.05, u));
  if (props > 0.002) grounded(m, props, 0, REST.turn);
  hangs(m, dt, C, { s: null });
  wings(m, dt, C, { ...REST, s: null, fo: lerp(0.7 * (1 - ramp(0, 0.5, u)), 0.3, k), ho: lerp(0.2, 0.3, k), fwd: lerp(0, 1.15, k), tilt: 0.3, cup: lerp(0.2, 0.8, k), curl: lerp(-0.2, -0.4, k) });
  dropHeld(m, p.hand, dt, u, FELL);
  // The lamp goes down with it, and rolls on its side.
  const down = ramp(DONE.lets, DONE.lies, u);
  if (down > 0) {
    placeOf(p.hand, root, _m);
    _a.set(0, 1, 0).transformDirection(_m);
    _a.y = 0;
    lay(m, p.lamp, _a.normalize(), _b.set(0, 1, 0), down ** 2);
    at(_v, ...CROOK.hook).applyMatrix4(_m);
    _v.y = max(_v.y, lerp(_v.y, LAMPS.big * 1.42 * U, down ** 2));
    p.lamp.position.copy(_v.applyMatrix4(_n.copy(_m).invert()));
  }
  /* The lights. */
  const out = (from, secs = 0.3) => { const f = clamp((u - from) / secs, 0, 1); return max(0.03, (1 - f) * (1 + (f > 0 ? 0.6 * sin(u * 60) * (1 - f) : 0))); };
  lights(lit.big, out(DONE.big[0], DONE.big[1] - DONE.big[0]));
  lit.girdle.forEach((o, i) => lights(o, out(DONE.girdle[i])));
  lights(lit.brow, out(DONE.brow));
  const eyes = out(DONE.eyes[0], DONE.eyes[1] - DONE.eyes[0]);
  lights(lit.eyes, eyes);
  lights(fire, max(0.05, eyes));
  B.on.big = 0;
  /* And the moths. */
  ROUNDS.forEach(([r, w, h, dip, a0], i) => {
    const f = max(0, u - DONE.flies - i * 0.35);
    const a = a0 + T * w * (1.5 + f);
    _a.set(sin(a) * r * (1 + 0.3 * f), h - 0.3 * min(1, u) + 0.9 * f * f + sin(T * 1.9 + i * 2) * dip, cos(a) * r * (1 + 0.3 * f));
    putMoth(m, i, _a, a + (w > 0 ? PI / 2 : -PI / 2), -0.2 - 0.6 * min(1, f), SIZE * (1 - ramp(1.5, 2.3, f)), strokes(T * 3.4 + i * 0.31));
  });
  const g = m.game;
  if (g?.fx?.emit) for (const { R } of monsterEvents(m, 'smokes', 12, u > DONE.big[0] && u < DONE.gone)) {
    const o = u < DONE.girdle[0] ? p.lamp : u < DONE.brow ? p.girdle[(R() * 3) | 0] : p.brow;
    o.getWorldPosition(_v);
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.2, 0.6 + R() * 0.6, (R() - 0.5) * 0.2, R() < 0.5 ? 0x5a6488 : 0x8a94b0, 0.08 + 0.08 * R(), 1.3, -0.3);
  }
}

/* ------------------------------------------------------------ putting her together ------------------------------------------------------------ */

/** Where her girdle lamps hang from, round her hips, and how long the chain of each is. */
const GIRDLE = [[2.4, 0.4, 2.3, 7.4], [-2.8, 0.4, 1.9, 4.4], [-1.9, 0.4, 2.6, 8.8]];
const LOOK = {
  unit: U, bones: MAIDEN_BONES, burns: true, kind: MAIDEN_KIND, held: 'crook', skirts: 'skirts', skirtTop: -1,
  weapon: { grip: 0.26, palm: 0.02, slide: 0.5 }, hem: { stiff: 40, damp: 5.5, wide: 0.24, long: true }, gait: { stride: 0.7, lift: 0.04, swing: 0.16, round: 0.5 },
  extra(p, hang) {
    p.ruff = hang(p.body, [0, 0, 0], 'ruff');
    for (const k of ['hair', 'circlet']) p[k] = hang(p.head, [0, 0, 0], k);
    p.fall = hang(p.head, FALL.at, 'fall');
    p.brow = hang(p.head, BROW, 'small');
    p.wings = Object.entries(WINGS).flatMap(([kind, { at: [x, y, z] }]) => SIDES.map(([k, side]) => {
      const g = hang(p.body, [x * side, y, z], `${kind === 'fore' ? 'wing' : 'hind'}${k}`);
      const cloths = [];
      g.traverse((o) => { if (o.isMesh) cloths.push(bendy(o, U, BENDS[kind])); });
      return { g, side, kind, key: `${kind}${k}`, cloths, at: { open: 0, fwd: 0, tilt: 0, cup: 0, curl: 0 } };
    }));
    for (const [k, q] of SIDES) {
      p[`feeler${k}`] = hang(p.head, [FEELER.at[0] * q, FEELER.at[1], FEELER.at[2]], `feeler${k}`);
      p[`tress${k}`] = hang(p.head, [TRESS.at[0] * q, TRESS.at[1], TRESS.at[2]], `tress${k}`);
      p[`sleeve${k}`] = hang(p[`elbow${k}`], [0, 0, 0], 'sleeve');
    }
    p.lamp = hang(p.hand, CROOK.hook, 'lamp');
    p.girdle = GIRDLE.map(([x, y, z, long]) => {
      const o = hang(p.hip, [x, y, z], null);
      hang(o, [0, 0, 0], 'link').scale.y = long;
      hang(o, [0, -long, 0], 'small').scale.setScalar(LAMPS.girdle / LAMPS.brow);
      return o;
    });
  },
};
/** What of `o` is alight has a light of its own. */
function ownLight(o, fire) {
  const mat = fire.clone();
  o.traverse((q) => { if (q.isMesh && q.material === fire) q.material = mat; });
  return mat;
}
export function buildMaiden() {
  const form = maidenForm();
  const model = buildMan(form, LOOK);
  const { root, fire, mat, parts: p } = model;
  fire.toneMapped = false;
  model.lit = { big: ownLight(p.lamp, fire), brow: ownLight(p.brow, fire), girdle: p.girdle.map((o) => ownLight(o, fire)), eyes: fire.clone() };
  for (const w of p.wings) w.g.traverse((q) => { if (q.isMesh && q.material === fire) q.material = model.lit.eyes; });
  const pale = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  model.moths = Object.fromEntries(SIDES.map(([k]) => [k, many(root, form, `flit${k}`, mat, pale, ROUNDS.length)]));
  model.walk.busy = /wind|snuff|moths|lampfall|gutter|longwick|recover|stagger/;
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  // A picture of her is taken as she is built.
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.1, { t: 0 });
  return model;
}
