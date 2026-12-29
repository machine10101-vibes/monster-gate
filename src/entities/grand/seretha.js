import { Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { after, bendy, ripple, rippling } from '../adrift.js';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { lights } from '../bossFire.js';
import { clock } from '../elfRig.js';
import { dropHeld, hangCloth, placeOf, poseFighter } from '../fighterMoves.js';
import { placed, wayOf } from '../handTo.js';
import { looseChain, swingChain } from '../looseChain.js';
import { buildMan, drift, poseMan, stance } from '../man.js';
import { many } from '../manyLegs.js';
import { monsterEvents } from '../monsterDice.js';
import { mix } from '../tornBlock.js';
import { along } from './fighterBody.js';
import { ARROW, BOW, GLASS, NEXT, PLAIT, QUIVER, SERETHA_BONES, SERETHA_U, SEVEN, TAILS, flex, serethaForm } from './serethaForm.js';

/**
 * How Seretha Farshot, the Star Archer, goes about it (her body is src/entities/grand/serethaForm.js; what her arrows do to the hall is
 * src/entities/grand/bosses/stararcher.js).
 *
 * The bow comes first: where it is, which way it looks and how far it is drawn is worked out before anything else, and her two arms go to it, so that the
 * string is always in her fingers and comes back to the same place by her ear; the limbs bend, the string stays as long as it is, and once it is let go it
 * hums. After every shot she reaches down for the next arrow, and has it on the string before she looks at you again. At rest the bow stands on its foot by
 * her, taller than she is; walking, she carries it level at her side.
 *
 * Left alone she follows something across the sky that is not there any more, takes an arrow out and looks along it, plucks the string to hear it, and draws
 * on a far corner and lets it down. Struck down, she has one left.
 */
const { abs, acos, asin, atan2, cos, max, min, PI, round, sin, sqrt } = Math;
const TAU = PI * 2;
const U = SERETHA_U;
const B0 = SERETHA_BONES;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how she stands ------------------------------------------------------------ */

const CALM = stance({ lean: -0.03, twist: 0.1, turn: 0.06, crouch: 0.012, lx: 0.32, ly: 0.2, lz: 0.42, le: -1.35, z0: 0.05, z1: -0.02, x1: 0.02, hx: 0.04, hy: -0.1 });
const UP = stance({ lean: 0.08, twist: -0.52, turn: -0.3, crouch: 0.06, lx: -0.1, ly: 0, lz: 0.5, le: -1.4, z0: -0.17, z1: 0.17, hx: 0.02 }, CALM);
const STRUCK = stance({ lean: -0.2, twist: -0.2, roll: -0.06, crouch: 0.08, lx: 0.3, lz: 1.1, le: -0.8, z0: -0.28, z1: 0.06, hx: -0.12, hy: 0.24, hz: -0.14 }, UP);

/* What she does with herself, blow by blow. */
/** Low, side on, and three of them off a bow laid flat. */
const PICKS = stance({ lean: 0.2, twist: -0.42, turn: -0.3, roll: -0.04, crouch: 0.16, z0: -0.26, z1: 0.26, hx: 0.06 }, UP);
const LOW = stance({ lean: 0.24, twist: -0.9, turn: -0.5, crouch: 0.27, fwd: -0.03, z0: -0.42, z1: 0.38, hx: -0.02 }, UP);
const LOOSED = stance({ lean: 0.28, twist: -1.04, turn: -0.56, crouch: 0.3, fwd: 0.03, lx: 0.1, ly: 0, lz: 1.6, le: -0.5, z0: -0.42, z1: 0.38, hx: -0.06 }, UP);
/** The long one: up, down onto its mark, and she is as still as the string is. */
const LIFTS = stance({ lean: -0.06, twist: -0.8, turn: -0.46, crouch: 0.03, z0: -0.22, z1: 0.24, hx: -0.12 }, UP);
const DRAWN = stance({ lean: -0.04, twist: -1.2, turn: -0.66, roll: 0.02, crouch: 0.11, fwd: -0.06, z0: -0.34, z1: 0.34, hx: 0.05, hy: 0.06 }, UP);
const FLOWN = stance({ lean: 0.02, twist: -1.3, turn: -0.68, crouch: 0.1, fwd: 0.02, lx: 0.32, ly: 0, lz: 1.62, le: -0.42, z0: -0.34, z1: 0.34, hx: 0.02, hy: 0.06 }, UP);
/** A handful, straight up; and she has turned away by the time they are down. */
const SKYWARD = stance({ lean: -0.34, twist: -0.62, turn: -0.4, crouch: 0.08, fwd: 0.05, z0: -0.2, z1: 0.2, hx: -0.62 }, UP);
const LET_FLY = stance({ lean: -0.36, twist: -0.7, turn: -0.42, crouch: 0.02, fwd: 0.05, lx: -0.2, ly: 0, lz: 1.75, le: -0.35, z0: -0.2, z1: 0.2, hx: -0.66 }, UP);
const TURNS = stance({ lean: 0.1, twist: 0.7, turn: 0.42, roll: -0.05, crouch: 0.09, lx: 0.24, ly: 0.2, lz: 0.62, le: -1.5, z0: 0.24, z1: -0.24, hx: 0.24, hy: -0.5 }, UP);
/** Down like a cat; over backward; and down again. */
const COILS = stance({ lean: 0.52, twist: -0.72, turn: -0.3, crouch: 0.42, fwd: -0.06, z0: -0.36, z1: 0.26, hx: -0.12 }, UP);
const SPRINGS = stance({ lean: -0.1, twist: -0.4, turn: -0.1, crouch: 0.02, lx: -1.2, ly: 0, lz: 0.9, le: -0.4, z0: -0.1, z1: 0.14, u0: 0.03, u1: 0.03, hx: -0.4 }, UP);
const TUCKS = stance({ lean: 0.62, twist: -0.12, turn: 0, tip: 0.34, crouch: 0.12, lx: -1, ly: 0, lz: 0.5, le: -1, x0: 0.02, x1: -0.02, z0: 0.2, z1: 0.26, u0: 0.5, u1: 0.56, hx: 0.5 }, UP);
const OPENS = stance({ lean: 0.12, twist: -0.3, turn: -0.1, crouch: 0.1, lx: -0.2, ly: 0, lz: 1.5, le: -0.3, z0: -0.18, z1: 0.24, u0: 0.12, u1: 0.16, hx: -0.1 }, UP);
const LANDS = stance({ lean: 0.5, twist: -0.44, turn: -0.2, crouch: 0.4, lx: -0.5, ly: 0, lz: 1.2, le: -0.5, z0: -0.44, z1: 0.32, hx: -0.2 }, UP);
/** One in her hand, up where the light is; and down on a knee with it into the floor. */
const RAISES = stance({ lean: -0.1, twist: 0.06, turn: 0, crouch: 0.02, lx: -2.5, ly: -0.2, lz: 0.06, le: -0.7, z0: -0.08, z1: 0.1, hx: -0.44, hy: -0.12 }, UP);
const HIGHEST = stance({ lean: -0.22, twist: 0.24, turn: 0.06, roll: 0.06, crouch: -0.04, lx: -2.8, ly: -0.2, lz: 0.1, le: -0.24, z0: -0.12, z1: 0.14, hx: -0.62, hy: -0.16 }, UP);
const PLANTS = stance({ lean: 0.56, twist: -0.12, turn: 0, tip: 0.1, crouch: 0.45, lx: -1, ly: 0, lz: 0, le: -0.3, z0: -0.44, z1: 0.32, u0: 0.02, hx: 0.24 }, UP);
const HOLDS = stance({ lean: 0.46, twist: -0.16, turn: 0, tip: 0.08, crouch: 0.47, lx: -1, ly: 0, lz: 0, le: -0.3, z0: -0.44, z1: 0.32, u0: 0.02, hx: -0.3 }, UP);
/** The end of her: on her knees; the last of them, straight up; and she looks to see where it goes. */
const KNEELS = stance({ lean: 0.2, twist: -0.3, turn: -0.12, crouch: 0.47, tip: 0.04, z0: -0.42, z1: -0.38, hx: 0.3 }, UP);
const LAST = stance({ lean: -0.22, twist: -0.5, turn: -0.16, crouch: 0.45, tip: 0, z0: -0.42, z1: -0.38, hx: -0.6 }, UP);
const WATCHES = stance({ lean: -0.16, twist: -0.06, turn: 0, crouch: 0.52, tip: 0, lx: 0.1, ly: 0.1, lz: 0.4, le: -0.6, rx: 0.1, ry: -0.1, rz: 0.42, re: -0.5, z0: -0.42, z1: -0.4, hx: -0.66 }, UP);
const DROOPS = stance({ lean: 0.4, twist: 0, turn: 0, crouch: 0.53, tip: 0.05, lx: -0.2, ly: 0.1, lz: 0.2, le: -0.5, rx: -0.2, ry: -0.1, rz: 0.24, re: -0.5, z0: -0.42, z1: -0.4, hx: 0.62 }, UP);

/**
 * And her bow. The way the arrow looks: `yaw` to her left, `pitch` up; `cant`: how far over the top of it leans, to her right. Where her arm holds it: `ay`, `ap` the same for the
 * arm, `reach` how far out; or as far before her ear as a whole draw is, `anchor` of the way. `draw`: how far it is drawn. Her other hand: on the string (`hold`), at the quiver
 * (`quiver`), or down on the arrow she has planted (`plant`). `fan`: how far those on the string are spread; `pin`: how far the one in her hand is turned point down; `glass`: whether
 * the glass is before her eye; `stars` how bright those of the bow are.
 */
const REST = { yaw: 0.16, pitch: -0.5, cant: 0.72, ay: 0.52, ap: -0.66, reach: 0.8, anchor: 0, draw: 0.1, hold: 1, quiver: 0, plant: 0, fan: 0, pin: 0, glass: 0, stars: 1 };
const FREE = { hold: 0, draw: 0 };
export const MOVES = {
  threestars: {
    wind: 0.95, looses: 0, again: 0.36, shafts: [[-9, 1, 0], [-0.7, 1, 2], [-0.5, 3, 0], [0, 0, 0]],
    rows: [[-0.95, null], [-0.7, PICKS], [-0.16, LOW], [0, LOW], [0.08, LOOSED, 'out'], [0.36, LOOSED], [0.95, null]],
    more: [
      [-0.95, null], [-0.7, { yaw: 0, pitch: -0.24, cant: 1.2, ay: 0.3, ap: -0.55, reach: 0.84, draw: 0, hold: 0, quiver: 1 }], [-0.48, { yaw: 0, pitch: -0.06, cant: 1.48, ay: 0.26, ap: -0.44, reach: 0.92, draw: 0.14, fan: 1 }],
      [-0.14, { yaw: 0, pitch: -0.02, cant: 1.54, ay: 0.06, ap: -0.3, reach: 1, draw: 0.88, fan: 1, stars: 1.7 }], [0, { yaw: 0, pitch: -0.02, cant: 1.54, ay: 0.06, ap: -0.3, reach: 1, draw: 0.94, fan: 1, stars: 2 }],
      [0.012, { ...FREE, yaw: 0, pitch: -0.02, cant: 1.54, ay: 0.06, ap: -0.28, reach: 1, stars: 2.2 }], [0.36, { ...FREE, yaw: 0.16, pitch: -0.12, cant: 1.36, ay: 0.36, ap: -0.32, reach: 0.96, stars: 1 }], [0.95, null],
    ],
  },
  farshot: {
    wind: 1.2, looses: 0, again: 0.52, shafts: [[-9, 1, 0], [0, 0, 0]],
    rows: [[-1.2, null], [-0.84, LIFTS], [-0.42, DRAWN], [0, DRAWN], [0.07, FLOWN, 'out'], [0.5, FLOWN], [1.15, null]],
    more: [
      [-1.2, null], [-0.84, { yaw: 0, pitch: 0.42, cant: 0.12, ay: 0.12, ap: 0.4, reach: 0.94, draw: 0.24, glass: 1 }], [-0.42, { yaw: 0, pitch: 0.02, cant: 0.1, ay: 0, ap: 0.04, reach: 1, anchor: 1, draw: 0.94, glass: 1, stars: 1.6 }],
      [0, { yaw: 0, pitch: 0.02, cant: 0.1, ay: 0, ap: 0.02, reach: 1, anchor: 1, draw: 1, glass: 1, stars: 2.4 }], [0.012, { ...FREE, yaw: 0, pitch: 0.02, cant: 0.1, ay: 0.02, ap: 0.02, reach: 1, anchor: 1, glass: 1, stars: 2.6 }],
      [0.16, { ...FREE, yaw: 0, pitch: -0.3, cant: 0.12, ay: 0.02, ap: 0, reach: 1, glass: 1, stars: 1.2 }], [0.5, { ...FREE, yaw: 0, pitch: -0.42, cant: 0.16, ay: 0.06, ap: -0.06, reach: 0.98, glass: 1, stars: 1 }], [0.72, { ...FREE, yaw: 0.1, pitch: -0.46, cant: 0.5, ay: 0.3, ap: -0.4, reach: 0.9 }], [1.15, null],
    ],
  },
  starfall: {
    wind: 1.3, looses: -0.54, again: 0.42, shafts: [[-9, 1, 0], [-1.04, 1, 4], [-0.84, 5, 0], [-0.54, 0, 0]],
    rows: [[-1.3, null], [-1.04, PICKS], [-0.64, SKYWARD], [-0.54, SKYWARD], [-0.46, LET_FLY, 'out'], [-0.3, LET_FLY], [0, TURNS], [0.42, TURNS], [1, null]],
    more: [
      [-1.3, null], [-1.04, { yaw: 0.1, pitch: 0.1, cant: 0.8, ay: 0.4, ap: -0.2, reach: 0.84, draw: 0, hold: 0, quiver: 1 }], [-0.84, { yaw: 0, pitch: 0.8, cant: 0.5, ay: 0.16, ap: 0.6, reach: 0.96, draw: 0.2, fan: 0.4 }],
      [-0.6, { yaw: 0, pitch: 1.3, cant: 0.2, ay: 0, ap: 1.2, reach: 1, anchor: 0.7, draw: 0.94, fan: 0.4, stars: 2 }], [-0.54, { yaw: 0, pitch: 1.32, cant: 0.2, ay: 0, ap: 1.22, reach: 1, anchor: 0.7, draw: 0.98, fan: 0.4, stars: 2.2 }],
      [-0.528, { ...FREE, yaw: 0, pitch: 1.32, cant: 0.2, ay: 0, ap: 1.22, reach: 1, anchor: 0.7, stars: 2.4 }], [-0.3, { ...FREE, yaw: 0, pitch: 1.1, cant: 0.3, ay: 0.1, ap: 1.1, reach: 1, stars: 1 }],
      [0, { ...FREE, yaw: 0.6, pitch: -0.5, cant: 0.86, ay: 0.7, ap: -0.7, reach: 0.9, stars: 1.5 }], [0.42, { ...FREE, yaw: 0.6, pitch: -0.56, cant: 0.9, ay: 0.7, ap: -0.74, reach: 0.88 }], [1, null],
    ],
  },
  vault: {
    wind: 0.8, looses: 0, again: 0.62, shafts: [[-9, 1, 0], [0, 0, 0]], leaps: [0.02, 0.5],
    rows: [[-0.8, null], [-0.36, COILS], [-0.02, COILS], [0.07, SPRINGS, 'out'], [0.2, TUCKS], [0.33, TUCKS], [0.46, OPENS], [0.58, LANDS, 'out'], [0.7, LANDS], [1.15, null]],
    more: [
      [-0.8, null], [-0.36, { yaw: 0, pitch: -0.7, cant: 1.4, ay: 0.1, ap: -0.5, reach: 0.92, draw: 0.6 }], [-0.1, { yaw: 0, pitch: -0.86, cant: 1.52, ay: 0, ap: -0.62, reach: 1, draw: 0.88, stars: 1.8 }], [0, { yaw: 0, pitch: -0.9, cant: 1.54, ay: 0, ap: -0.62, reach: 1, draw: 0.94, stars: 2.2 }],
      [0.012, { ...FREE, yaw: 0, pitch: -0.9, cant: 1.54, ay: 0, ap: -0.6, reach: 1, stars: 2.4 }], [0.16, { ...FREE, yaw: 0, pitch: -0.2, cant: 1.56, ay: 0.3, ap: -0.1, reach: 0.9, stars: 1.6 }], [0.34, { ...FREE, yaw: 0, pitch: -0.1, cant: 1.56, ay: 0.4, ap: -0.3, reach: 0.8, stars: 1.4 }],
      [0.56, { ...FREE, yaw: 0.2, pitch: -0.1, cant: 1.44, ay: 0.7, ap: -0.1, reach: 1 }], [0.7, { ...FREE, yaw: 0.2, pitch: -0.14, cant: 1.4, ay: 0.7, ap: -0.14, reach: 0.98 }], [1.15, null],
    ],
  },
  pinning: {
    wind: 1.1, looses: -0.98, again: 0.66, shafts: [[-9, 1, 0], [-0.98, 0, 1], [0.58, 0, 0]],
    rows: [[-1.1, null], [-0.62, RAISES], [-0.2, HIGHEST], [0, PLANTS, 'in'], [0.3, HOLDS], [0.56, HOLDS], [1.15, null]],
    more: [
      [-1.1, null], [-0.98, { draw: 0, hold: 1 }], [-0.62, { ...FREE, yaw: 0.5, pitch: -0.4, cant: 0.8, ay: 0.9, ap: -0.7, reach: 0.9, pin: 1, stars: 0.8 }], [-0.2, { ...FREE, yaw: 0.7, pitch: -0.3, cant: 0.9, ay: 1.1, ap: -0.6, reach: 0.96, pin: 1, stars: 1.6 }],
      [0, { ...FREE, yaw: 1.2, pitch: 0, cant: 1.3, ay: 1.4, ap: 0.1, reach: 1, pin: 1, plant: 1, stars: 2.2 }, 'in'], [0.56, { ...FREE, yaw: 1.2, pitch: 0, cant: 1.3, ay: 1.3, ap: 0, reach: 0.98, pin: 1, plant: 1, stars: 1 }], [0.7, { ...FREE, yaw: 0.8, pitch: -0.3, cant: 1, ay: 1, ap: -0.4, reach: 0.92, pin: 1 }], [1.15, null],
    ],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];
/** How many are on the string `s` seconds from the landing, and how many in her hand. */
const shaftsAt = (list, s) => { let at = list[0]; for (const row of list) if (s >= row[0]) at = row; return at; };

/* ------------------------------------------------------------ left to herself, by how far into it she is, 0 to 1 ------------------------------------------------------------ */

/** Something goes by overhead, from one side to the other, and her hand goes with it; and there is nothing there. */
const points = within(0.1, 0.22, 0.7, 0.82);
const across = (u) => ramp(0.2, 0.68, u);
/** She has one out of the quiver, looks along it through her glass, turns it, and puts it back. */
const takes = within(0.06, 0.18, 0.8, 0.92);
const sights = within(0.22, 0.34, 0.64, 0.76);
/** She stands it before her, and puts two fingers to the string; and she listens until it has done. */
const stands = within(0.03, 0.16, 0.7, 0.86);
const plucks = within(0.14, 0.27, 0.5, 0.62);
const PLUCK = 0.38;
const hears = within(0.34, 0.42, 0.72, 0.86);
/** Up with it, and drawn, on something at the far end; and let down again. */
const marks = within(0.08, 0.26, 0.74, 0.9);
const pulls = within(0.24, 0.42, 0.58, 0.74);

export const SERETHA_KIND = {
  calm: CALM, up: UP,
  poses: { PICKS, LOW, LOOSED, LIFTS, DRAWN, FLOWN, SKYWARD, LET_FLY, TURNS, COILS, SPRINGS, TUCKS, OPENS, LANDS, RAISES, HIGHEST, PLANTS, HOLDS, KNEELS, LAST, WATCHES, DROOPS, STRUCK },
  run: { lean: 0.2, twist: -0.36, turn: -0.12, crouch: 0.04, hx: -0.04 },
  habits: [
    ({ into: u }) => { const [k, a] = [points(u), across(u)]; return { lean: -0.03 - 0.16 * k, twist: 0.1 + k * lerp(-0.3, 0.3, a), hx: 0.04 - 0.62 * k * (0.7 + 0.3 * sin(a * PI)), hy: -0.1 + k * lerp(0.7, -0.6, a), lx: lerp(CALM.lx, -2.2 - 0.5 * sin(a * PI), k), ly: lerp(CALM.ly, 0, k), lz: lerp(CALM.lz, lerp(-0.5, 0.7, a), k), le: lerp(CALM.le, -0.12, k), crouch: 0.012 - 0.01 * k }; },
    ({ into: u }) => { const k = sights(u); return { twist: 0.1 - 0.16 * k, hx: 0.04 + 0.1 * k, hy: -0.1 + 0.02 * k, hz: -0.12 * k, lean: -0.03 + 0.03 * k }; },
    ({ into: u }) => { const [k, h] = [plucks(u), hears(u)]; return { twist: 0.1 + 0.3 * k, hx: 0.04 + 0.14 * k + 0.05 * h, hy: -0.1 + 0.4 * max(k, h), hz: 0.24 * h, lean: -0.03 + 0.06 * k }; },
    ({ into: u }) => { const [k, d] = [marks(u), pulls(u)]; return { lean: lerp(-0.03, -0.03, k), twist: lerp(0.1, -1 - 0.16 * d, k), turn: lerp(0.06, -0.6, k), crouch: 0.012 + 0.07 * k, z0: lerp(CALM.z0, -0.26, k), z1: lerp(CALM.z1, 0.26, k), hx: 0.04, hy: lerp(-0.1, 0.06, k) }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, [UP, UP, { hold: overAt(o), back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 0.55, every: 8.4, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const own = habitsOf(m);
    const u = C.into ?? 0;
    const O = s != null ? MOVES[blow] : null;
    // (Its windup may be shorter in a rage: what is written for before the landing is squeezed as her poses are.)
    const w = O && s < 0 ? (s * O.wind) / wind : s;
    const quick = O || B.was ? 60 : 9;
    const want = O ? along(O.more, REST, s, wind, O.wind) : { ...REST };
    if (!O) {
      const h = smooth(clamp(C.hk || 0, 0, 1));
      Object.assign(want, { ap: want.ap + 0.3 * h, ay: want.ay + 0.5 * h, pitch: want.pitch + 0.5 * h, reach: want.reach + 0.1 * h, cant: want.cant + 0.3 * h, stars: 1 - 0.6 * h });
      const go = smooth(clamp(C.pace * C.run, 0, 1));
      want.cant = lerp(want.cant, 1.05, go);
      const k = own[3] * marks(u);
      const d = pulls(u);
      if (k > 0) for (const [q, v] of Object.entries({ yaw: 0, pitch: 0.04, cant: 0.1, ay: 0, ap: 0.04, reach: 1, anchor: d, draw: 0.94 * d + 0.06, stars: 1 + d })) want[q] = lerp(want[q], v, k);
      want.glass = max(k, own[1] * sights(u));
    }
    const now = (B.now ||= { ...want });
    for (const q in REST) now[q] += (want[q] - now[q]) * (O && (q === 'draw' || q === 'hold') ? 1 : soon(dt, quick));
    B.was = O ? 0.12 : max(0, (B.was || 0) - dt);

    /* What she has in hand, and on the string. */
    let [on, held] = [0, 0];
    const calm = !O && C.what != null && /^(idle|wander)$/.test(m.state || 'idle');
    const hunts = m.man?.up || 0;
    if (O && w < O.looses) { B.load = 1; } else if (O) B.load = min(B.load, clamp((s - O.again) / LOADS, 0, 1));
    else B.load = clamp((B.load ?? 0) + (dt / LOADS) * ((calm ? own[3] * marks(u) > 0.12 : hunts > 0.3) ? 1 : -1), 0, 1);
    if (O) { const [, a, b] = shaftsAt(O.shafts, w); [on, held] = [a, b]; }
    if (!O || s >= O.again) [on, held] = B.load > SET ? [1, 0] : B.load > OUT ? [0, 1] : [on && O ? on : 0, held && O ? held : 0];
    B.hums = O && w >= O.looses && blow !== 'pinning' ? s - O.looses * (wind / O.wind) : null;
    // The bow is up for as long as she means something by it.
    const lifted = calm ? own[3] * marks(u) : 1;
    B.up = (B.up ?? 0) + (lifted - (B.up ?? 0)) * (O ? 1 : soon(dt, 7));
    if (calm && own[2] > 0.02) {
      const f = (u - PLUCK) * 8.4;
      if (f > 0 && f < 2.4) B.hums = f;
    }
    const leap = O?.leaps ? clamp((s - O.leaps[0]) / (O.leaps[1] - O.leaps[0]), 0, 1) : 0;
    B.leap = leap < 1 ? leap : 0;
    hers(m, dt, C, { ...now, s, w, blow, O, own, u, on, held, calm });
  },
  fall: { gone: 5 },
};
/** How long she is about getting one out and onto the string, and when in that it is out, and on it. */
const LOADS = 0.62;
const [OUT, SET] = [0.4, 0.86];
/** How far she has gone over to each of her habits, 0 to 1. */
const habitsOf = (m) => SERETHA_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
const bodyOf = (m) => (m.seretha ||= { on: {}, load: 0, up: 0, kinks: 0 });

/* ------------------------------------------------------------ places and ways ------------------------------------------------------------ */

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _v = new Vector3();
const _w = new Vector3();
const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _s = new Vector3();
const _m = new Matrix4();
const _n = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _t = new Quaternion();
const ONE = new Vector3(1, 1, 1);
const SIDES = [['L', -1], ['R', 1]];
const units = (v, x, y, z) => v.set(x * U, y * U, z * U);
/** The way that is `yaw` to her left and `pitch` up. */
const wayTo = (v, yaw, pitch) => v.set(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch));
/** How a thing is turned whose front is `z` and whose top is as nearly `up` as it can be. */
const faced = (q, z, up) => {
  _z.copy(z).normalize();
  _y.copy(up).addScaledVector(_z, -up.dot(_z)).normalize();
  _x.crossVectors(_y, _z);
  return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
};
const TOP = new Vector3(0, 1, 0);
const turnedAs = (m, o, q) => q.setFromRotationMatrix(_n.extractRotation(placeOf(o, m.model.root, _n)));

/** Bends arm `k` so that its hand is at `place` and its elbow on the side of `pole`, both in the model; `w` of the way there. */
function armTo(m, k, place, pole, w) {
  const { parts: p, root } = m.model;
  const [arm, elbow] = [p[`arm${k}`], p[`elbow${k}`]];
  const [a, b] = [B0.arm * U, B0.grip * U];
  _m.copy(placeOf(p.body, root, _n)).invert();
  const d = _a.copy(place).applyMatrix4(_m).sub(arm.position);
  const e = _b.copy(pole).transformDirection(_m);
  const far = clamp(d.length(), abs(a - b) + 0.03, (a + b) * 0.996);
  d.normalize();
  e.addScaledVector(d, -e.dot(d)).normalize();
  const bent = acos(clamp((far * far - a * a - b * b) / (2 * a * b), -1, 1));
  _q.setFromRotationMatrix(_m.makeBasis(d, e, _x.crossVectors(d, e)));
  // As it hangs: along its hand, and to its elbow, which is behind.
  const [hy, hz] = [(-a - b * cos(bent)) / far, (b * sin(bent)) / far];
  _r.setFromRotationMatrix(_m.makeBasis(_y.set(0, hy, hz).normalize(), _z.set(0, -hz, hy).normalize(), _x.set(1, 0, 0)));
  arm.quaternion.slerp(_q.multiply(_r.invert()), w);
  elbow.rotation.set(lerp(elbow.rotation.x, -bent, w), 0, 0);
}
/** Turns its hand to close round something that lies along `bar`, its thumb to the end of that. */
function closeOn(m, k, bar, w) {
  const { parts: p } = m.model;
  turnedAs(m, p[`elbow${k}`], _q);
  _y.set(0, 1, 0).applyQuaternion(_q);
  _z.copy(bar);
  _y.addScaledVector(_z, -_y.dot(_z));
  if (_y.lengthSq() < 1e-3) return;
  _y.normalize();
  _r.setFromRotationMatrix(_m.makeBasis(_x.crossVectors(_y, _z), _y, _z));
  p[`hand${k}`].quaternion.slerp(_q.invert().multiply(_r), w);
}

/* ------------------------------------------------------------ her bow ------------------------------------------------------------ */

/** As it is drawn `k` of the way: where the end of a limb is, and how far behind the grip the string is where the nock is. The string itself is never longer or shorter. */
const tipAt = (k) => [BOW.tip[0] - BOW.down * k, BOW.tip[1] - BOW.back * k];
const nockAt = (k) => { const [y, z] = tipAt(max(0, k)); return z - sqrt(max(0, BOW.tip[0] ** 2 - y * y)); };
const ARM = (B0.arm + B0.grip) * U * 0.985;
/** Where by her ear the string comes to, on her head. */
const CHEEK = [-4.4, 2.3, 0.2];
/** Standing by her, and carried level at her side: where her fist is, and how the bow is turned. */
const STOOD = { at: [10.4, 0, 3.4], yaw: 0.9, cant: 0.05 };
/** And before her, to be listened to. */
const HEARD = { at: [6.4, 0, 19], yaw: 0.2 };
const LEVEL = { at: [2.2, -19.4, 1.4], up: [0.05, 0.3, 1], front: [0.12, -1, 0.3] };
const _P = new Vector3();
const _Q = new Quaternion();
const _d = new Vector3();
const _up = new Vector3();

/** Puts it where it belongs, and her arm to it. */
function holds(m, dt, C, now) {
  const { root, parts: p, walk: W } = m.model;
  const B = bodyOf(m);
  const floor = (W?.drop || 0) / (m.baseScale || 1) / U;
  /* As she aims it. */
  const d = wayTo(_d, now.yaw, now.pitch);
  faced(_Q, d, TOP);
  _Q.premultiply(_r.setFromAxisAngle(d, -now.cant));
  const S = placed(m, p.body, _c, p.armR.position.x, p.armR.position.y, p.armR.position.z);
  _P.copy(S).addScaledVector(wayTo(_v, now.ay, now.ap), ARM * now.reach);
  if (now.anchor > 0.002) {
    placed(m, p.head, _w, CHEEK[0] * U, CHEEK[1] * U, CHEEK[2] * U);
    _w.addScaledVector(d, -nockAt(0.96) * U).addScaledVector(_up.set(0, 1, 0).applyQuaternion(_Q), -BOW.rest * U);
    _w.sub(S);
    const far = _w.length();
    _w.multiplyScalar(min(1, ARM / far)).add(S);
    _P.lerp(_w, now.anchor);
  }
  /* As she carries it, or leaves it standing. */
  const low = 1 - smooth(B.up);
  if (low > 0.002) {
    const goes = smooth(clamp(C.pace * 1.7 + abs(m.yawRate || 0) * 0.2, 0, 1));
    const near = now.calm ? now.own[2] * stands(now.u) : 0;
    faced(_t, wayTo(_v, lerp(STOOD.yaw, HEARD.yaw, near), 0), TOP);
    _t.premultiply(_r.setFromAxisAngle(_v, STOOD.cant));
    units(_w, lerp(STOOD.at[0], HEARD.at[0], near), BOW.long + 0.35 + 1.6 * sin(near * PI) + floor, lerp(STOOD.at[2], HEARD.at[2], near));
    if (goes > 0.002) {
      _s.copy(S).add(units(_v, ...LEVEL.at));
      _s.z += 0.09 * sin(C.a) * C.pace;
      _w.lerp(_s, goes);
      _w.y += 0.05 * sin(goes * PI);
      faced(_q, _v.set(...LEVEL.front), _s.set(...LEVEL.up));
      _t.slerp(_q, goes);
    }
    _P.lerp(_w, low);
    _Q.slerp(_t, low);
  }
  /* And never into the floor: it is laid over until it clears it. */
  for (let i = 0; i < 40; i++) {
    let least = 99;
    for (const s of [-1, 1]) for (const [y, z] of ENDS) least = min(least, _v.set(0, y * s, z).applyQuaternion(_Q).y);
    const over = _P.y / U + least - floor - 0.25;
    if (over > 0) break;
    if (i > 34) { _P.y -= (over - 0.01) * U; break; }
    _x.set(1, 0, 0).applyQuaternion(_Q);
    _y.set(0, 1, 0).applyQuaternion(_Q);
    // Round the way it looks, whichever way is the shorter to lying level.
    _Q.premultiply(_r.setFromAxisAngle(_z.set(0, 0, 1).applyQuaternion(_Q), (_x.y * _y.y > 0 ? -1 : 1) * 0.05));
  }
  /* Her arm. */
  _up.set(0, 1, 0).applyQuaternion(_Q);
  armTo(m, 'R', _P, _v.set(0.85, -0.7, -0.35), 1);
  closeOn(m, 'R', _up, 1);
  turnedAs(m, p.elbowR, _q);
  p.hand.position.copy(m.model.fighter.weapon.at);
  p.hand.quaternion.copy(_q.invert().multiply(_Q));
}
const ENDS = [[BOW.long, -5.4], [31, -9]];

/** Bends it, and strings it: `k` of the way drawn. What it hums with goes on after that. */
function strung(m, k) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const f = B.hums;
  const hum = f != null && f >= 0 && f < 1.2 ? Math.exp(-f * 5.5) * sin(f * 74) : 0;
  const bent = k - 0.06 * hum;
  for (const o of p.limbs) o.morphTargetInfluences[0] = bent;
  const [ty, tz] = tipAt(bent);
  B.nock = nockAt(k) + 1.5 * hum;
  p.strings.forEach((o, i) => {
    const s = i ? -1 : 1;
    units(o.position, 0, ty * s, tz);
    units(_v, 0, BOW.rest, B.nock).sub(o.position);
    const long = _v.length();
    o.quaternion.setFromUnitVectors(_w.set(0, -1, 0), _v.divideScalar(long));
    o.scale.set(1, long / U, 1);
  });
  return bent;
}
/** How brightly star `i` of a limb is alight. */
function starry(m, bent, by) {
  const { parts: p, lit } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const go = [0, 0, 0];
  SEVEN.forEach(([y, z, big], i) => {
    for (const s of [0, 1]) {
      const q = s ? -1 : 1;
      flex(0, y * q, z, go);
      // Out from her hand to the ends they go, one after another, as it is drawn; and in again.
      const up = clamp(by * 1.6 - 0.5 - (by - 1) * i * 0.09, 0, 2.4) * (B.out ? 1 - ramp(B.out[0] + i * B.out[1], B.out[0] + (i + 1) * B.out[1], B.u) : 1);
      const k = big * (0.62 + 0.2 * up + 0.06 * sin(T * 2.3 + i * 1.7 + s * 2)) * (up > 0 ? 1 : 0.35);
      _n.compose(units(_v, 0, y * q + go[1] * bent, z + go[2] * bent), _q.identity(), _s.set(k, k, k));
      for (const o of p.sparks) { o.setMatrixAt(i * 2 + s, _n); o.instanceMatrix.needsUpdate = true; }
    }
  });
  bright(lit.stars, 0.74 + 0.16 * (by - 1));
}

/* ------------------------------------------------------------ her other hand, and what is in it ------------------------------------------------------------ */

/** Where she plants one, before her; how high up it her hand is, from the nock; and where she holds one to look along it. */
const SPOT = { at: [-1.6, 15.5], deep: 3.4, grip: 9 };
const LOOKS = { at: [-3.6, 46.4, 9.6], way: [0.34, -0.04, 1] };
const _H = new Vector3();
const _N = new Vector3();
const _A = new Quaternion();
const _E = new Quaternion();
function nocks(m, now) {
  const { root, parts: p, walk: W } = m.model;
  const B = bodyOf(m);
  const { O, s, w, own, u } = now;
  const floor = (W?.drop || 0) / (m.baseScale || 1);
  placed(m, p.hand, _N, 0, BOW.rest * U, B.nock * U);
  const from = placed(m, p.quiver, _c, ...NEXT.nock.map((v) => v * U));
  /* How much each of the places she might have it has of it. */
  const by = O && w < O.looses ? { string: now.hold, quiver: now.quiver } : { string: ramp(0.44, 0.84, B.load), quiver: ramp(0, 0.34, B.load) * (1 - ramp(0.44, 0.8, B.load)) };
  by.plant = now.plant;
  by.look = 0;
  let eye = 0;
  if (now.calm) {
    const [t, e] = [own[1] * takes(u), own[1] * sights(u)];
    by.look = e;
    by.quiver = max(by.quiver, t * (1 - e));
    by.string = max(by.string, own[2] * plucks(u) * (u < PLUCK ? 1 : 1 - ramp(PLUCK, PLUCK + 0.03, u)));
    eye = e;
  }
  const all = by.string + by.quiver + by.plant + by.look;
  if (all > 0.002) {
    _H.set(0, 0, 0).addScaledVector(_N, by.string).addScaledVector(from, by.quiver);
    if (by.plant > 0) _H.addScaledVector(units(_v, SPOT.at[0], ARROW - SPOT.deep - SPOT.grip, SPOT.at[1]).setY(_v.y + floor), by.plant);
    if (by.look > 0) _H.addScaledVector(units(_v, ...LOOKS.at), by.look);
    _H.divideScalar(all);
    // From the one to the other it goes out round her, and not through.
    const between = (by.string * by.quiver + by.look * by.quiver) / (all * all);
    _H.add(units(_v, -9, 5, 3).multiplyScalar(between * 2));
    const k = min(1, all);
    // Her elbow is behind the string, and a little over it, and beside her if she only plucks it; for the quiver it goes back; and out, for the rest.
    if (now.calm && own[2] > 0.002) _v.set(-1, -0.45, 0.5); else _v.copy(_d).multiplyScalar(-1.2).add(_w.set(-0.55, 0.12, 0));
    _v.multiplyScalar(by.string);
    _v.add(_w.set(-0.7, 0.05, -0.9).multiplyScalar(by.quiver)).add(_w.set(-1, 0.1, -0.3).multiplyScalar(by.plant)).add(_w.set(-0.9, -0.5, -0.4).multiplyScalar(by.look));
    armTo(m, 'L', _H, _v, k);
    if (by.string > 0.002) closeOn(m, 'L', _w.copy(_up), (k * by.string) / all);
  }
  /* The arrows. */
  const hand = placed(m, p.handL, _H, 0, -0.2 * U, 0);
  units(_v, 1.1, BOW.rest, 0.4).sub(units(_w, 0, BOW.rest, B.nock)).normalize();
  turnedAs(m, p.hand, _q);
  _A.setFromUnitVectors(_z.set(0, 0, 1), _v).premultiply(_q);
  const n = now.on;
  for (let i = 0; i < SHEAF; i++) {
    let k = i < n + now.held ? 1 : 0;
    if (eye > 0 || (now.calm && own[1] * takes(u) > 0.9)) k = i ? 0 : 1;
    if (!k) { place(p.arrows, i, AWAY); continue; }
    if (i < n && !eye) {
      const a = (i - (n - 1) / 2) * 0.3 * now.fan;
      _r.copy(_A).multiply(_t.setFromAxisAngle(_x.set(1, 0, 0), a));
      _v.copy(_N);
    } else {
      // In her hand, the way it came out of the quiver; and as it is wanted by the time it is there.
      const total = all || 1;
      _r.copy(_A);
      faced(_E, wayOf(m, p.quiver, _w, ...NEXT.way), _s.set(1, 0, 0));
      _r.slerp(_E, by.quiver / total);
      if (eye) { faced(_E, _w.set(...LOOKS.way), TOP); _E.multiply(_t.setFromAxisAngle(_z.set(0, 0, 1), u * 40)); _r.slerp(_E, by.look / total); }
      if (now.pin > 0.002) { faced(_E, _w.set(0.04, -1, 0.1), _s.set(0, 0, 1)); _r.slerp(_E, now.pin); }
      const grip = lerp(eye * 5, SPOT.grip, now.pin) * U;
      _v.copy(hand).addScaledVector(_w.set(0, 0, 1).applyQuaternion(_r), -grip);
      _v.x += ((i - n) % 2 ? -1 : 1) * ((i - n) >> 1) * 0.6 * U;
      // Once it is in the floor that is where it is.
      if (now.plant > 0 && O && s >= 0) units(_v, SPOT.at[0], 0, SPOT.at[1]).setY(floor).addScaledVector(_w, -(ARROW - SPOT.deep) * U);
    }
    place(p.arrows, i, _n.compose(_v, _r, ONE));
  }
}
const SHEAF = 5;
/** Where those are that she has not got out: at her hip, and no size at all. */
const AWAY = new Matrix4().makeScale(0, 0, 0).setPosition(0, B0.hip * U, 0);
const place = (meshes, i, at) => { for (const o of meshes) { o.setMatrixAt(i, at); o.instanceMatrix.needsUpdate = true; } };

/* ------------------------------------------------------------ what hangs from her ------------------------------------------------------------ */

/** How her tails bend, in units: out behind her, and to a side; and a ripple down them. */
const BENDS = [
  (x, y, z, out) => { const h = clamp(-y / TAILS.long, 0, 1.1); out[2] = -TAILS.long * 0.3 * h * h; out[1] = TAILS.long * 0.06 * h * h; },
  (x, y, z, out) => { const h = clamp(-y / TAILS.long, 0, 1.1); out[0] = TAILS.long * 0.24 * h * h; },
  ...rippling((x, y, z, out) => { const h = clamp(-y / TAILS.long, 0, 1.1); out[2] = -TAILS.long * 0.03 * h * (0.5 + h); return h * 5 + abs(x) * 0.12; }),
];
const _body = new Matrix4();
function hangs(m, dt, C, now) {
  const { root, parts: p, walk: W } = m.model;
  const B = bodyOf(m);
  const t = clock(m);
  const size = m.baseScale || 1;
  const [fb, lr] = drift(m, C, t);
  const air = B.leap || 0;
  const floor = (W?.drop || 0) / size / U;
  placeOf(p.body, root, _body);
  // Down, however her back is bent.
  _v.set(0, -1, 0).transformDirection(_m.copy(_body).invert());
  const down = [atan2(-_v.z, -_v.y), asin(clamp(_v.x, -1, 1))];
  for (const [k, q] of SIDES) {
    const g = p[`tail${k}`];
    const want = {
      x: clamp(down[0] * (1 - air) + 0.1 + 0.5 * max(0, fb) + 0.34 * C.run * C.pace + 0.02 * sin(t * 1.1 + q), 0.1, 1.5), z: clamp(down[1] * 0.7 + lr * 0.5 + q * (0.03 + 0.1 * C.run * C.pace + 0.3 * (now.s != null ? 0.4 : 0)), -0.5, 0.5),
      curl: max(-0.05, fb) * 0.9 + 0.1 + 0.4 * C.run * C.pace, side: lr * 0.5 + 0.05 * sin(t * 0.9 + q * 0.8) + q * 0.1 * C.pace,
    };
    const S = (f) => after(B.on, k + f, want[f], f === 'x' ? 64 : 44, f === 'x' ? 9 : 5, dt);
    const at = { x: max(0.08, S('x')), z: S('z'), curl: S('curl'), side: S('side') };
    const lay = () => {
      g.rotation.set(at.x, 0, at.z);
      g.updateMatrix();
      _m.multiplyMatrices(_body, g.matrix);
      let least = 99;
      for (const [x, y, z] of TAILS.low) { const h = min(1.1, -y / TAILS.long); least = min(least, units(_v, x * q, y + TAILS.long * 0.06 * h * h * at.curl, z - TAILS.long * 0.3 * h * h * at.curl).applyMatrix4(_m).y / U); }
      return least - floor;
    };
    // Low as she may go, the ends of them trail on the floor and not in it.
    for (let i = 0; i < 26 && !air; i++) {
      const over = lay();
      if (over > 0.4) break;
      if (at.curl < 1.4) at.curl += 0.12; else at.x += 0.07;
    }
    lay();
    for (const o of g.cloths) { o.morphTargetInfluences[0] = at.curl; o.morphTargetInfluences[1] = at.side; ripple(o, 2, 0.5 + 0.9 * C.pace, t * 2.1 + q + C.a); }
  }
  B.plait ||= looseChain(p.plait, PLAIT.long * U, { drag: 5, thick: 0.04 });
  swingChain(B.plait, dt, { size, floor: m.y || 0, body: [p.body, 0, -5 * U, 90 * U, 96 * U] });
  // Her shoulder goes some of the way with her arm.
  p.guard.quaternion.identity().slerp(p.armR.quaternion, 0.24);
  p.glass.rotation.x = lerp(GLASS.up, 0, smooth(clamp(now.glass || 0, 0, 1)));
}

/** How bright a light is: past its own brightness it goes white. */
const bright = (mat, k) => { const h = max(0, k - 1); mat.color.setRGB(min(k, 1) + 1.5 * h, min(k, 1) + 0.8 * h, min(k, 1) + 0.3 * h); };

/** Everything of hers that is not a man's, this frame. */
function hers(m, dt, C, now) {
  const { lit, fire } = m.model;
  const T = clock(m);
  const rage = m.raging ? 0.3 : 0;
  // The string follows her fingers: with none on it, it is as it was made.
  const plucked = now.calm ? now.own[2] * plucks(now.u) * (now.u < PLUCK ? 0.13 : 0) : 0;
  const B = bodyOf(m);
  const drawn = now.O && now.w < now.O.looses ? now.draw : now.O ? 0 : now.draw * ramp(SET, 1, B.load);
  holds(m, dt, C, now);
  const bent = strung(m, max(drawn * smooth(B.up), plucked));
  starry(m, bent, now.stars + rage * 1.4);
  nocks(m, now);
  hangs(m, dt, C, now);
  lights(fire, 0.94 + rage + 0.04 * sin(T * 1.7), 0);
  lights(lit.string, 0.86 + rage + 0.3 * bent, 0);
  sheds(m, now);
}

const DUST = [0xffffff, 0xcfe6ff, 0x8fc4ff];
/** Light, down along the limbs of it as it is drawn. */
function sheds(m, { O, w, draw }) {
  const g = m.game;
  if (!g?.fx?.emit || !m.obj) return;
  const { parts: p } = m.model;
  for (const { R } of monsterEvents(m, 'shed', 30, !!O && w < O.looses && draw > 0.4)) {
    const y = (R() < 0.5 ? -1 : 1) * (8 + R() * 22);
    p.hand.localToWorld(units(_v, 0, y, 1));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, -0.2 - R() * 0.4, (R() - 0.5) * 0.4, DUST[(R() * 3) | 0], 0.05 + 0.05 * R(), 0.8, 0.2);
  }
}

/* ------------------------------------------------------------ over, backward ------------------------------------------------------------ */

const HIGH = 0.8;
/** While she is off the floor her legs are her own, and she goes round about her middle. */
function flies(m) {
  const { root, walk: W } = m.model;
  const u = m.seretha?.leap || 0;
  if (m.dead || !(u > 0)) { m.seretha && (m.seretha.flying = false); return; }
  m.seretha.flying = true;
  W.free = 1;
  const a = -TAU * lerp(u, smooth(u), 0.6);
  const mid = (B0.hip + 3) * U * 0.94;
  root.rotation.set(a, 0, 0);
  root.position.set(0, HIGH * 4 * u * (1 - u) + mid - mid * cos(a), -mid * sin(a));
}

/* ------------------------------------------------------------ the end of her ------------------------------------------------------------ */

/**
 * By seconds since: she is on her knees; she has one more, and it goes the way they all went, straight up; she looks to see; the bow goes over, and the stars of it go out from
 * her hand to the ends; and then it comes down, and stands in the floor before her, and her head goes down with it.
 */
export const DONE = { kneels: [0.12, 0.5], draws: [0.55, 1.2], looses: 1.3, watches: [1.6, 2], lets: 1.75, lies: 2.35, stars: [1.9, 0.13], lands: 3.1, droops: [3.1, 3.7], out: [3.4, 4], gone: SERETHA_KIND.fall.gone };
const FELL = { from: DONE.lets, long: DONE.lies - DONE.lets, to: [0.72, 0.5], turn: 0.34, over: PI / 2 };
/** Where the last of them comes down, in units before her. */
const STANDS = [-4, 21];
export function looksUp(m, dt, u) {
  const { parts: p, root, lit, fire } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  B.leap = 0;
  B.u = u;
  B.out = DONE.stars;
  const up = ramp(...DONE.draws, u);
  let pose = mix(STRUCK, KNEELS, ramp(...DONE.kneels, u));
  pose = mix(pose, LAST, up);
  pose = mix(pose, WATCHES, ramp(...DONE.watches, u));
  pose = mix(pose, DROOPS, ramp(...DONE.droops, u));
  const C = poseFighter(m, dt, pose, { t: T, hk: 0, look: 0, rate: 12, calm: 0, breaths: 0.4 });
  C.hk = 0;
  hangCloth(m, dt);
  const now = { ...REST, pitch: lerp(-0.4, 1.3, up), ap: lerp(-0.4, 1.15, up), ay: lerp(0.5, 0.05, up), yaw: 0, cant: lerp(1.2, 0.3, up), reach: lerp(0.8, 1, up), draw: ramp(0.7, 1.24, u) * 0.94, glass: 0, stars: 1, s: null, w: 0, O: null, own: [0, 0, 0, 0], u: 0, on: u < DONE.looses ? 1 : 0, held: 0, calm: false };
  B.up = 1;
  B.load = u < DONE.looses ? 1 : 0;
  B.hums = u > DONE.looses ? u - DONE.looses : null;
  if (u < DONE.lets) holds(m, dt, C, { ...now, pitch: lerp(now.pitch, 0.2, ramp(1.5, DONE.lets, u)), ap: lerp(now.ap, -0.3, ramp(1.5, DONE.lets, u)) });
  const bent = strung(m, u < DONE.looses ? now.draw : 0);
  starry(m, bent, 1);
  nocks(m, now);
  if (u >= DONE.lets) dropHeld(m, p.hand, dt, u, FELL);
  hangs(m, dt, C, now);
  /* The one she sent up, on its way; and down again. */
  const [at, i] = [_v, 0];
  if (u >= DONE.looses) {
    const f = u - DONE.looses;
    const back = u - DONE.lands;
    if (f < 0.7) { units(at, 0, 62 + f * 900, 8 + f * 60); faced(_r, _w.set(0, 1, 0.07), _s.set(0, 0, 1)); } else { units(at, STANDS[0], ARROW - 6.4 + max(0, -back) * 1100, STANDS[1] + max(0, -back) * 90); faced(_r, _w.set(0, -1, -0.09), _s.set(0, 0, 1)); }
    if (f < 0.7 || back > -0.5) place(p.arrows, i, _n.compose(at, _r, ONE));
    // It shakes, and is still.
    if (back > 0 && back < 0.5) { _r.multiply(_t.setFromAxisAngle(_x.set(1, 0, 0), 0.05 * Math.exp(-back * 8) * sin(back * 60))); place(p.arrows, i, _n.compose(at, _r, ONE)); }
  }
  const out = max(0.2, 1 - ramp(...DONE.out, u));
  lights(fire, out);
  lights(lit.string, max(0.3, 1 - ramp(DONE.lies, DONE.lies + 0.5, u)), 0);
  bright(lit.stars, max(0.24, 0.74 * (1 - ramp(DONE.stars[0] + 0.7, DONE.stars[0] + 1.1, u))));
  const g = m.game;
  if (g?.fx?.emit && u > DONE.lands && !m.starDown) {
    m.starDown = true;
    root.localToWorld(units(_v, STANDS[0], 1, STANDS[1]));
    g.vfx?.ring?.(_v.x, _v.y + 0.05, _v.z, { color: 0x8fc4ff, r0: 0.1, r1: 1.5, life: 0.6, thick: 0.2 });
    g.fx.burst?.(_v.x, _v.y + 0.2, _v.z, 0xcfe6ff, 14, 2.4);
  }
}

/* ------------------------------------------------------------ putting her together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: SERETHA_BONES, burns: true, fists: true, kind: SERETHA_KIND, held: 'bow', skirts: 'skirts', skirtTop: -1.5,
  weapon: { grip: 0, slide: 0 }, hem: { stiff: 62, damp: 6.5 }, gait: { stride: 0.82, lift: 0.12, swing: 0.7, wide: 0.05 },
  extra(p, hang) {
    p.mantle = hang(p.body, [0, 0, 0], 'mantle');
    p.guard = hang(p.body, B0.shoulder, 'pauldron');
    p.hood = hang(p.head, [0, 0, 0], 'hood');
    p.glass = hang(p.head, GLASS.at, 'glass');
    p.quiver = hang(p.hip, QUIVER.at, 'quiver');
    for (const [k] of SIDES) {
      const g = (p[`tail${k}`] = hang(p.body, TAILS.at, `tail${k}`));
      g.cloths = [];
      g.traverse((o) => { if (o.isMesh) g.cloths.push(bendy(o, U, BENDS)); });
    }
    p.plait = [];
    for (let i = 0; i < PLAIT.links; i++) p.plait.push(hang(i ? p.plait[i - 1] : p.head, i ? [0, -PLAIT.long, 0] : PLAIT.at, 'plait'));
    hang(p.plait[PLAIT.links - 1], [0, -PLAIT.long, 0], 'tuft');
    p.limbs = [];
    p.hand.traverse((o) => { if (o.isMesh) p.limbs.push(bendy(o, U, [flex])); });
    p.strings = [0, 1].map(() => hang(p.hand, [0, 0, 0], 'string'));
  },
};
/** What of `o` is alight has a light of its own. */
function ownLight(o, fire) {
  const mat = fire.clone();
  o.traverse((q) => { if (q.isMesh && q.material === fire) q.material = mat; });
  return mat;
}
export function buildSeretha() {
  const form = serethaForm();
  const model = buildMan(form, LOOK);
  const { root, fire, mat, parts: p } = model;
  fire.toneMapped = false;
  model.lit = { string: ownLight(p.strings[0], fire), stars: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }) };
  p.strings[1].traverse((q) => { if (q.isMesh) q.material = model.lit.string; });
  p.sparks = many(p.hand, form, 'spark', mat, model.lit.stars, SEVEN.length * 2);
  p.arrows = many(root, form, 'arrow', mat, fire, SHEAF);
  const { walk } = model;
  walk.busy = /wind|threestars|farshot|starfall|vault|pinning|recover|stagger/;
  const planted = model.settle;
  model.settle = (m, dt) => { flies(m); walk.air = { test: () => !!m.seretha?.flying }; planted(m, dt); };
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  // A picture of her face is of that, and not of all her hair.
  p.bust = p.head.children.find((o) => o.isMesh);
  // A picture of her is taken as she is built.
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, y: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
