import { Matrix4, Quaternion, Vector3 } from 'three';
import { after, bendy, ripple, rippling } from '../adrift.js';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { lights } from '../bossFire.js';
import { clock } from '../elfRig.js';
import { dropHeld, hangCloth, placeOf, poseFighter } from '../fighterMoves.js';
import { placed } from '../handTo.js';
import { looseChain, swingChain } from '../looseChain.js';
import { buildMan, drift, poseMan, stance } from '../man.js';
import { many } from '../manyLegs.js';
import { monsterEvents } from '../monsterDice.js';
import { mix } from '../tornBlock.js';
import { armTo, closeOn, faced, turnedAs } from './bladeArms.js';
import { along } from './fighterBody.js';
import { limbBend, longbow, place, shaftsAt } from './longbow.js';
import { BOUGH, BOW, BUSH, CROWNED, GRIP, HOUND, PLAIT, ROSALINE_BONES, ROSALINE_U, ROSES, rosalineForm } from './rosalineForm.js';

/**
 * How Rosaline Thorne, the Red Huntress, goes about it (her body is src/entities/grand/rosalineForm.js; what comes up out of the garden is
 * src/entities/grand/bosses/redhuntress.js).
 *
 * What grows out of her back has moods, and they are hers: it leans in when she is thinking of something, opens when she is pleased, closes round what she is
 * aiming, and is thrown wide when she lets it go; the roses on it open and shut with that. What she shoots she picks off it, over her shoulder. Her bow is alive too
 * (src/entities/grand/longbow.js): it is where it is, and her arms go to it.
 *
 * Left alone she draws down the one rose that has stayed white and kisses it, and it is not white; she reads over what she has written down; she goes down on a knee
 * and puts her hand to the ground, and something comes up to it; and one of the pack comes up beside her to have its head scratched. Struck down, she kneels, and it
 * closes over her; and there is a rose bush there with her hood on it, and all the roses it has are white.
 */
const { atan2, cos, max, min, PI, sin } = Math;
const U = ROSALINE_U;
const B0 = ROSALINE_BONES;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how she stands ------------------------------------------------------------ */

const CALM = stance({ lean: -0.02, twist: 0.12, turn: 0.1, roll: 0.03, side: 0.015, crouch: 0.014, lx: 0.3, ly: 0.2, lz: 0.44, le: -1.35, z0: 0.07, z1: -0.03, x1: 0.02, hx: 0.05, hy: -0.12, hz: 0.05 });
const UP = stance({ lean: 0.2, twist: -0.5, turn: -0.34, roll: 0, crouch: 0.13, lx: -0.1, ly: 0, lz: 0.5, le: -1.4, z0: -0.22, z1: 0.22, hx: -0.1, hz: 0 }, CALM);
const STRUCK = stance({ lean: -0.22, twist: -0.1, roll: 0.08, crouch: 0.1, lx: -0.7, lz: 0.9, le: -1.5, z0: -0.28, z1: 0.06, hx: -0.16, hy: -0.3, hz: 0.16 }, UP);

/** A hand over her shoulder for what she wants; it is held to her face; and they go five ways, low. */
const PICKS = stance({ lean: -0.1, twist: 0.22, turn: 0.1, roll: -0.05, crouch: 0.03, z0: -0.1, z1: 0.14, hx: -0.12, hy: -0.62 }, UP);
const BREATHES = stance({ lean: 0.02, twist: -0.1, turn: -0.06, crouch: 0.05, z0: -0.12, z1: 0.16, hx: 0.3, hy: -0.05 }, UP);
const LAID = stance({ lean: 0.3, twist: -1, turn: -0.5, crouch: 0.24, fwd: 0.02, z0: -0.4, z1: 0.4, hx: -0.08 }, UP);
const THROWN = stance({ lean: 0.36, twist: -0.62, turn: -0.4, roll: -0.05, crouch: 0.28, fwd: 0.08, lx: -0.9, ly: 0, lz: 1.35, le: -0.24, z0: -0.44, z1: 0.42, hx: -0.12 }, UP);
/** Up; and down on a knee behind it, and all her briars lean in to look along it. */
const RISES = stance({ lean: -0.1, twist: -0.7, turn: -0.4, crouch: 0.02, z0: -0.2, z1: 0.24, hx: -0.14 }, UP);
const KNEELS = stance({ lean: 0.1, twist: -1.14, turn: -0.56, crouch: 0.44, fwd: -0.02, z0: -0.44, z1: 0.3, u0: 0.02, hx: 0.02, hy: 0.04 }, UP);
const FREED = stance({ lean: -0.06, twist: -1.24, turn: -0.58, crouch: 0.42, fwd: -0.05, lx: 0.5, ly: 0, lz: 1.5, le: -0.3, z0: -0.44, z1: 0.3, u0: 0.02, hx: -0.08, hy: 0.04 }, UP);
/** Straight up, one foot off the ground; she puts a hand out to feel for the first of it; and shuts it. */
const SKYWARD = stance({ lean: -0.38, twist: -0.5, turn: -0.3, crouch: 0.06, fwd: 0.05, z0: -0.24, z1: 0.24, hx: -0.6 }, UP);
const LET_GO = stance({ lean: -0.4, twist: -0.5, turn: -0.3, crouch: 0, fwd: 0.06, lx: -0.2, ly: 0, lz: 1.8, le: -0.35, z0: -0.2, z1: 0.3, u1: 0.12, hx: -0.66 }, UP);
const FEELS = stance({ lean: -0.16, twist: 0.3, turn: 0.1, crouch: 0.02, lx: -1.55, ly: -0.2, lz: 0.42, le: -0.3, z0: -0.1, z1: 0.12, hx: -0.5, hy: -0.2 }, UP);
const SHUTS = stance({ lean: 0.24, twist: 0.2, turn: 0.08, roll: 0.05, crouch: 0.14, lx: -1.1, ly: -0.2, lz: 0.3, le: -1.9, z0: -0.22, z1: 0.16, hx: 0.4, hy: -0.24 }, UP);
/** Everything drawn in, arms and all; and then let go. */
const SHUT = stance({ lean: 0.56, twist: 0, turn: 0, tip: 0.1, crouch: 0.36, lx: -1.15, ly: -0.5, lz: -0.3, le: -2, z0: -0.16, z1: 0.2, hx: 0.66 }, UP);
const TIGHT = stance({ lean: 0.66, twist: 0.14, turn: 0, tip: 0.12, crouch: 0.45, lx: -1.1, ly: -0.5, lz: -0.34, le: -2.1, z0: -0.16, z1: 0.2, hx: 0.78 }, UP);
const WIDE = stance({ lean: -0.3, twist: 0.04, turn: 0, crouch: -0.02, lx: -0.5, ly: 0, lz: 2.05, le: -0.16, x0: -0.05, x1: 0.05, z0: -0.05, z1: 0.06, hx: -0.5 }, UP);
/** Two fingers to her lips; and out goes her arm. */
const LIPS = stance({ lean: 0.04, twist: 0.02, turn: 0, crouch: 0.05, z0: -0.1, z1: 0.12, hx: 0.06 }, UP);
const CALLS = stance({ lean: -0.26, twist: 0.12, turn: 0.04, crouch: 0, fwd: -0.02, z0: -0.12, z1: 0.14, hx: -0.34, hy: 0.06 }, UP);
const SENDS = stance({ lean: 0.34, twist: 0.86, turn: 0.4, roll: -0.05, crouch: 0.2, fwd: 0.12, lx: -1.62, ly: 0, lz: 0.02, le: -0.06, z0: 0.46, z1: -0.4, hx: -0.1, hy: -0.3 }, UP);
/** The end of her. */
const SINKS = stance({ lean: 0.1, twist: 0, turn: 0, crouch: 0.5, tip: 0.04, lx: -0.8, ly: -0.3, lz: 0.1, le: -1.5, rx: -0.7, ry: 0.3, rz: 0.16, re: -1.3, z0: -0.42, z1: -0.4, hx: 0.24, hy: 0 }, UP);
const FOLDS = stance({ lean: 0.62, twist: 0, turn: 0, crouch: 0.54, tip: 0.08, lx: -1.05, ly: -0.5, lz: -0.2, le: -2.1, rx: -1.05, ry: 0.5, rz: -0.2, re: -2.1, z0: -0.42, z1: -0.4, hx: 0.7, hy: 0 }, UP);

/**
 * And her bow, as src/entities/grand/longbow.js has it: `yaw`, `pitch`, `cant`, `ay`, `ap`, `reach`, `anchor`, `draw`. Her other hand: on the string (`hold`), over her shoulder
 * where the roses are (`picks`), before her face with them (`nose`), at her lips (`lips`), or straight out before her (`points`). `fan`: how far those on the string are spread. `open`: what grows out of her,
 * 1 thrown wide and -1 shut; `aims`: how far it leans in to see along the arrow; `bloom` how open its roses are.
 */
const REST = { yaw: 0.14, pitch: -0.42, cant: 0.8, ay: 0.5, ap: -0.6, reach: 0.84, anchor: 0, draw: 0.12, hold: 1, picks: 0, nose: 0, lips: 0, points: 0, fan: 0, open: 0.1, aims: 0, bloom: 0.86 };
const FREE = { hold: 0, draw: 0 };
export const MOVES = {
  bouquet: {
    wind: 0.9, looses: 0, again: 0.4, shafts: [[-9, 1, 0], [-0.62, 1, 4], [-0.24, 5, 0], [0, 0, 0]],
    rows: [[-0.9, null], [-0.62, PICKS], [-0.4, BREATHES], [-0.12, LAID], [0, LAID], [0.09, THROWN, 'out'], [0.4, THROWN], [0.98, null]],
    more: [
      [-0.9, null], [-0.62, { yaw: 0.2, pitch: -0.3, cant: 0.9, ay: 0.5, ap: -0.6, reach: 0.84, ...FREE, picks: 1, open: -0.3 }], [-0.4, { yaw: 0.2, pitch: -0.3, cant: 1.1, ay: 0.44, ap: -0.62, reach: 0.86, ...FREE, nose: 1, open: 0.4, bloom: 1 }],
      [-0.24, { yaw: 0, pitch: -0.08, cant: 1.46, ay: 0.2, ap: -0.44, reach: 0.94, draw: 0.2, fan: 1 }], [-0.05, { yaw: 0, pitch: -0.02, cant: 1.52, ay: 0.06, ap: -0.32, reach: 1, draw: 0.92, fan: 1, open: -0.5, bloom: 0.5 }], [0, { yaw: 0, pitch: -0.02, cant: 1.52, ay: 0.06, ap: -0.32, reach: 1, draw: 0.94, fan: 1, open: -0.5, bloom: 0.5 }],
      [0.012, { ...FREE, yaw: 0, pitch: -0.02, cant: 1.52, ay: 0.06, ap: -0.3, reach: 1, open: 0.4 }], [0.12, { ...FREE, yaw: 0.1, pitch: -0.1, cant: 1.44, ay: 0.3, ap: -0.34, reach: 0.98, open: 1, bloom: 1 }], [0.4, { ...FREE, yaw: 0.16, pitch: -0.14, cant: 1.36, ay: 0.4, ap: -0.38, reach: 0.96, open: 0.7, bloom: 1 }], [0.98, null],
    ],
  },
  briarshot: {
    wind: 1.05, looses: 0, again: 0.56, shafts: [[-9, 1, 0], [0, 0, 0]],
    rows: [[-1.05, null], [-0.74, RISES], [-0.4, KNEELS], [0, KNEELS], [0.08, FREED, 'out'], [0.52, FREED], [1.15, null]],
    more: [
      [-1.05, null], [-0.74, { yaw: 0, pitch: 0.4, cant: 0.3, ay: 0.12, ap: 0.36, reach: 0.94, draw: 0.24, open: 0.7, bloom: 1 }], [-0.4, { yaw: 0, pitch: 0.02, cant: 0.62, ay: 0, ap: 0.04, reach: 1, anchor: 1, draw: 0.9, open: -0.2, aims: 0.8, bloom: 0.4 }],
      [0, { yaw: 0, pitch: 0.02, cant: 0.62, ay: 0, ap: 0.02, reach: 1, anchor: 1, draw: 1, open: -0.3, aims: 1, bloom: 0.24 }], [0.012, { ...FREE, yaw: 0, pitch: 0.02, cant: 0.62, ay: 0.02, ap: 0.02, reach: 1, anchor: 1, open: 0, aims: 0.7, bloom: 0.5 }],
      [0.12, { ...FREE, yaw: 0, pitch: -0.1, cant: 0.8, ay: 0.02, ap: 0, reach: 1, open: 1.3, bloom: 1 }], [0.52, { ...FREE, yaw: 0, pitch: -0.24, cant: 0.94, ay: 0.06, ap: -0.06, reach: 0.98, open: 0.9, bloom: 1 }], [1.15, null],
    ],
  },
  roserain: {
    wind: 1.25, looses: -0.56, again: 0.46, shafts: [[-9, 1, 0], [-0.98, 1, 4], [-0.82, 5, 0], [-0.56, 0, 0]],
    rows: [[-1.25, null], [-0.98, PICKS], [-0.66, SKYWARD], [-0.56, SKYWARD], [-0.47, LET_GO, 'out'], [-0.34, LET_GO], [-0.14, FEELS], [-0.05, FEELS], [0.04, SHUTS, 'in'], [0.44, SHUTS], [1.02, null]],
    more: [
      [-1.25, null], [-0.98, { yaw: 0.1, pitch: 0.1, cant: 0.8, ay: 0.4, ap: -0.2, reach: 0.84, ...FREE, picks: 1, open: -0.3 }], [-0.82, { yaw: 0, pitch: 0.8, cant: 0.5, ay: 0.16, ap: 0.6, reach: 0.96, draw: 0.2, fan: 0.4 }],
      [-0.62, { yaw: 0, pitch: 1.3, cant: 0.2, ay: 0, ap: 1.2, reach: 1, anchor: 0.7, draw: 0.94, fan: 0.4, open: -0.6, bloom: 0.3 }], [-0.56, { yaw: 0, pitch: 1.32, cant: 0.2, ay: 0, ap: 1.22, reach: 1, anchor: 0.7, draw: 0.98, fan: 0.4, open: -0.6, bloom: 0.3 }],
      [-0.548, { ...FREE, yaw: 0, pitch: 1.32, cant: 0.2, ay: 0, ap: 1.22, reach: 1, anchor: 0.7, open: 0 }], [-0.34, { ...FREE, yaw: 0, pitch: 1.1, cant: 0.3, ay: 0.1, ap: 1.1, reach: 1, open: 1.1, bloom: 1 }],
      [-0.08, { ...FREE, yaw: 0.4, pitch: -0.3, cant: 0.8, ay: 0.9, ap: -0.6, reach: 0.9, open: 1, bloom: 1 }], [0.05, { ...FREE, yaw: 0.4, pitch: -0.5, cant: 0.9, ay: 0.8, ap: -0.74, reach: 0.88, open: -0.9, bloom: 0.2 }, 'in'], [0.44, { ...FREE, yaw: 0.4, pitch: -0.5, cant: 0.9, ay: 0.8, ap: -0.74, reach: 0.88, open: -0.7, bloom: 0.3 }], [1.02, null],
    ],
  },
  thicket: {
    wind: 1.1, looses: -1, again: 0.6, shafts: [[-9, 1, 0], [-1, 0, 0]],
    rows: [[-1.1, null], [-0.6, SHUT], [-0.1, TIGHT], [0, WIDE, 'in'], [0.14, WIDE], [0.5, WIDE], [1.1, null]],
    more: [
      [-1.1, null], [-0.6, { ...FREE, yaw: 1.1, pitch: 0.1, cant: 0.3, ay: -0.1, ap: -0.6, reach: 0.62, open: -1, bloom: 0.1 }], [-0.1, { ...FREE, yaw: 1.2, pitch: 0.1, cant: 0.2, ay: -0.3, ap: -0.7, reach: 0.56, open: -1.4, bloom: 0 }],
      [0, { ...FREE, yaw: 0.9, pitch: 0, cant: -0.5, ay: 1.3, ap: 0.6, reach: 1, open: 1.3, bloom: 1 }, 'in'], [0.14, { ...FREE, yaw: 0.9, pitch: 0, cant: -0.7, ay: 1.4, ap: 0.5, reach: 1, open: 1.6, bloom: 1.12 }], [0.5, { ...FREE, yaw: 0.9, pitch: 0, cant: -0.6, ay: 1.36, ap: 0.46, reach: 1, open: 1.3, bloom: 1.05 }], [1.1, null],
    ],
  },
  callthepack: {
    wind: 1.15, looses: -1.05, again: 0.6, shafts: [[-9, 1, 0], [-1.05, 0, 0]],
    rows: [[-1.15, null], [-0.76, LIPS], [-0.5, CALLS], [-0.16, CALLS], [0, SENDS, 'in'], [0.44, SENDS], [1.06, null]],
    more: [
      [-1.15, null], [-0.76, { ...FREE, lips: 1, yaw: 0.4, pitch: -0.2, cant: 0.4, ay: 0.9, ap: -0.7, reach: 0.9 }], [-0.16, { ...FREE, lips: 1, yaw: 0.5, pitch: -0.1, cant: 0.2, ay: 1, ap: -0.6, reach: 0.92, open: 0.6, bloom: 1 }],
      [0, { ...FREE, points: 1, yaw: 0.9, pitch: 0, cant: -0.3, ay: 1.7, ap: -0.3, reach: 0.96, open: 0.9, bloom: 1 }, 'in'], [0.44, { ...FREE, points: 1, yaw: 0.9, pitch: 0, cant: -0.4, ay: 1.8, ap: -0.3, reach: 0.96, open: 0.7, bloom: 1 }], [1.06, null],
    ],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];

/* ------------------------------------------------------------ left to herself, by how far into it she is, 0 to 1 ------------------------------------------------------------ */

/** The one that is still white: down it comes to her lips; and it is not, any more; and it has shut, and opened again, by the time she next looks. */
const draws = within(0.06, 0.26, 0.58, 0.8);
const kisses = within(0.3, 0.38, 0.52, 0.6);
const blushes = (u) => ramp(0.4, 0.54, u);
const fades = (u) => ramp(0.86, 0.93, u);
const again = (u) => ramp(0.94, 1, u);
/** Her notes: out, open; down one page of them, and the other; and a look at whoever it is about. */
const takes = within(0.05, 0.2, 0.8, 0.94);
const opens = within(0.14, 0.26, 0.74, 0.86);
const looks = within(0.5, 0.56, 0.68, 0.76);
/** Down on a knee, a hand to the ground. */
const downs = within(0.04, 0.24, 0.74, 0.94);
const feels = within(0.16, 0.3, 0.72, 0.84);
const comes = within(0.32, 0.56, 0.86, 0.97);
const blooms = within(0.5, 0.66, 0.82, 0.9);
/** One of them is there, and wants its head scratched. */
const rises = within(0.05, 0.2, 0.84, 0.96);
const scratches = within(0.2, 0.32, 0.72, 0.84);

export const ROSALINE_KIND = {
  calm: CALM, up: UP,
  poses: { PICKS, BREATHES, LAID, THROWN, RISES, KNEELS, FREED, SKYWARD, LET_GO, FEELS, SHUTS, SHUT, TIGHT, WIDE, LIPS, CALLS, SENDS, SINKS, FOLDS, STRUCK },
  run: { lean: 0.24, twist: -0.2, turn: -0.06, crouch: 0.05, hx: -0.1 },
  habits: [
    ({ into: u }) => { const [k, q] = [draws(u), kisses(u)]; return { lean: -0.02 - 0.05 * k, twist: 0.12 + 0.1 * k, hx: 0.05 + 0.1 * k + 0.1 * q, hy: -0.12 - 0.62 * k, hz: 0.05 - 0.14 * k, roll: 0.03 - 0.05 * k }; },
    ({ into: u }) => { const [k, o] = [opens(u), looks(u)]; const down = k * (1 - o); return { hx: 0.05 + 0.42 * down - 0.04 * o, hy: -0.12 + k * (0.02 + 0.09 * sin(u * 62) * (1 - o)) + 0.1 * o, hz: 0.05 - 0.1 * o, lean: -0.02 + 0.05 * k }; },
    ({ into: u }) => { const [k, f] = [downs(u), blooms(u)]; return mixed(CALM, DOWN, k, { hx: 0.2 * f, hy: -0.1 * f }); },
    ({ into: u }) => { const k = rises(u); const s = scratches(u); return { lean: -0.02 + 0.1 * k, roll: 0.03 - 0.07 * s, twist: 0.12 + 0.12 * k, hx: 0.05 + 0.34 * k, hy: -0.12 - 0.44 * k, hz: 0.05 - 0.16 * s, crouch: 0.014 + 0.02 * k }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, [UP, UP, { hold: overAt(o), back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 0.5, every: 8.8, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const own = habitsOf(m);
    const u = C.into ?? 0;
    const O = s != null ? MOVES[blow] : null;
    // (Its windup may be shorter in a rage: what is written for before the landing is squeezed as her poses are.)
    const w = O && s < 0 ? (s * O.wind) / wind : s;
    const quick = O || B.was ? 60 : 9;
    const want = O ? along(O.more, REST, s, wind, O.wind) : { ...REST };
    const calm = !O && C.what != null && /^(idle|wander)$/.test(m.state || 'idle');
    if (!O) {
      const h = smooth(clamp(C.hk || 0, 0, 1));
      Object.assign(want, { ap: want.ap + 0.3 * h, ay: want.ay + 0.5 * h, pitch: want.pitch + 0.4 * h, reach: want.reach + 0.08 * h, open: want.open - 1.1 * h, bloom: want.bloom - 0.5 * h });
      want.cant = lerp(want.cant, 1.05, smooth(clamp(C.pace * C.run, 0, 1)));
      if (m.state === 'stagger') Object.assign(want, { open: -0.8, bloom: 0.3 });
      else if (calm) want.open = 0.24 * own[0] * draws(u) + 0.5 * own[2] * comes(u) - 0.1 * own[1] * opens(u);
    }
    if (m.raging) { want.open += 0.3; want.bloom = min(1.12, want.bloom + 0.2); }
    const now = (B.now ||= { ...want });
    for (const q in REST) now[q] += (want[q] - now[q]) * (O && (q === 'draw' || q === 'hold') ? 1 : soon(dt, quick));
    B.was = O ? 0.12 : max(0, (B.was || 0) - dt);

    /* What she has in hand, and on the string. */
    let [on, held] = [0, 0];
    const hunts = m.man?.up || 0;
    if (O && w < O.looses) B.load = 1; else if (O) B.load = min(B.load, clamp((s - O.again) / LOADS, 0, 1));
    else B.load = clamp((B.load ?? 0) + (dt / LOADS) * (!calm && hunts > 0.3 ? 1 : -1), 0, 1);
    if (O) [, on, held] = shaftsAt(O.shafts, w);
    if (!O || s >= O.again) [on, held] = B.load > SET ? [1, 0] : B.load > OUT ? [0, 1] : [on && O ? on : 0, held && O ? held : 0];
    B.hums = O?.shafts.length && O.looses > -0.9 && w >= O.looses ? s - O.looses * (wind / O.wind) : null;
    B.up = (B.up ?? 0) + ((calm ? 0 : 1) - (B.up ?? 0)) * (O ? 1 : soon(dt, 7));
    hers(m, dt, C, { ...now, s, w, blow, O, own, u, on, held, calm, pace: C.pace });
  },
  fall: { gone: 5 },
};
/** How she is down on a knee with a hand to the ground. */
const DOWN = stance({ lean: 0.62, twist: 0.22, turn: 0, roll: 0, crouch: 0.47, z0: -0.4, z1: 0.3, u0: 0.02, lx: -0.9, ly: 0, lz: 0.3, le: -0.6, hx: 0.36, hy: -0.2 }, CALM);
function mixed(a, b, k, more) { const out = {}; for (const q in b) if (a[q] !== b[q]) out[q] = lerp(a[q], b[q], k) + (more[q] || 0); return out; }
/** How long she is about getting one out and onto the string, and when in that it is out, and on it. */
const LOADS = 0.62;
const [OUT, SET] = [0.4, 0.86];
/** How far she has gone over to each of her habits, 0 to 1. */
const habitsOf = (m) => ROSALINE_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
const bodyOf = (m) => (m.rosaline ||= { on: {}, load: 0, up: 0 });

/* ------------------------------------------------------------ places and ways ------------------------------------------------------------ */

const _v = new Vector3();
const _w = new Vector3();
const _x = new Vector3();
const _s = new Vector3();
const _n = new Matrix4();
const _bough = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _t = new Quaternion();
const ONE = new Vector3(1, 1, 1);
const TOP = new Vector3(0, 1, 0);
const FRONT = new Vector3(0, 0, 1);
const SIDES = [['L', -1], ['R', 1]];
const units = (v, x, y, z) => v.set(x * U, y * U, z * U);

/** Her bow: at ease it is before her, the top of it leaned out from her; on the way it is level at her side. */
const HERS = longbow({
  unit: U, bones: B0, bow: BOW, ends: [[BOW.long, -5.6], [30, -9.4]], cheek: [-4.4, 2.3, 0.2], stood: { at: [11, 27.4, 5], yaw: 1, cant: -0.86 },
  level: { at: [2.4, -19.4, 1.4], up: [0.05, 0.3, 1], front: [0.12, -1, 0.3] },
});
const { limb: LIMB, way: _d, up: _up } = HERS;

/* ------------------------------------------------------------ what grows out of her ------------------------------------------------------------ */

/** Which of the roses is the white one, that she sees to: [side, which of ROSES]. */
const WHITE = [0, 2];
/** How it goes: the bough and its sprig on either side, each after the last; and there is always something moving in it. */
function grows(m, dt, C, now) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const [fb, lr] = drift(m, C, T);
  const near = now.calm ? now.own[0] * draws(now.u) : 0;
  const [o, a] = [now.open, now.aims];
  const shut = max(0, -o);
  const wide = max(0, o);
  _v.copy(_d).transformDirection(_n.copy(placeOf(p.body, m.model.root, _bough)).invert());
  _x.set(_v.z, 0, -_v.x).normalize();
  for (const [k, q] of SIDES) {
    const i = q > 0 ? 1 : 0;
    const mine = i ? 0 : near;
    const S = (f, to, stiff = 60, damp = 7) => after(B.on, k + f, to, stiff, damp, dt);
    const bough = p[`bough${k}`];
    bough.rotation.set(
      S('x', 0.62 * shut - 0.14 * wide - 0.3 * fb + 0.02 * sin(T * 0.9 + i * 1.3) + 0.55 * mine),
      q * S('y', -0.2 * shut - 0.1 * wide + 0.02 * sin(T * 0.7 + i * 2) - 0.1 * mine),
      q * S('z', 0.2 * shut + 0.1 * a - 0.3 * wide + 0.03 * sin(T * 0.8 + i * 1.9) + q * 0.5 * lr - 0.05 * mine),
    );
    // Whichever way she has turned to draw it, they lean the way it looks.
    if (a > 0.002) bough.quaternion.premultiply(_t.setFromAxisAngle(_x, 0.8 * a));
    p[`sprig${k}`].rotation.set(
      S('u', 0.9 * shut + 0.3 * a - 0.3 * wide - 0.6 * fb + 0.05 * sin(T * 1.1 + i * 1.7 + 0.8), 40, 4.4),
      0,
      q * S('w', 0.3 * shut + 0.3 * a - 0.34 * wide + 0.05 * sin(T * 1 + i * 2.3 + 0.6) + q * 0.9 * lr, 40, 4.4),
    );
  }
}
/** The roses, where they are and how open: those on the boughs, that on her bow, those of her crown; one that comes up to her hand; and those on what closes over her. */
const SPARE = SIDES.length * ROSES.length + 1 + CROWNED.length;
const TOPS = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4 + 0.4; const y = 12 + i * 2.7; const r = BUSH.wide * Math.sqrt(1 - (y / (BUSH.high + 5)) ** 2) - 0.6; return { at: [sin(a) * r, y, cos(a) * r], way: [sin(a), 0.5 + 0.05 * i, cos(a)], big: 1 + 0.12 * (i % 3) }; });
/** Rose `i` of them: on `o` (or standing in the model) at `at`, looking `way`; `open` 0 a bud, 1 as it was carved; white if it is. */
function rose(m, i, on, at, way, big, open, white, q = 1) {
  const { parts: p } = m.model;
  const k = clamp(open, 0, 1.2);
  _r.setFromUnitVectors(TOP, _w.set(way[0] * q, way[1], way[2]).normalize());
  const s = big * (0.62 + 0.38 * k);
  _n.compose(units(_v, at[0] * q, at[1], at[2]), _r, _s.set(s * (0.5 + 0.5 * k), s * (1.2 - 0.2 * k), s * (0.5 + 0.5 * k)));
  if (on) _n.premultiply(on);
  place(p.reds, i, white ? AWAY : _n);
  place(p.whites, i, white ? _n : AWAY);
}
function roses(m, now) {
  const { root, parts: p } = m.model;
  const T = clock(m);
  const { own, u, calm } = now;
  let i = 0;
  SIDES.forEach(([k, q], side) => ROSES.forEach(([on, at, way, big], n) => {
    placeOf(p[`${on}${k}`], root, _bough);
    let [white, open] = [side === WHITE[0] && n === WHITE[1], now.bloom + 0.07 * sin(T * 0.8 + n * 1.9 + side)];
    if (white && calm && own[0] > 0) { const red = u > 0.47 && u < 0.935; white = !red; open = min(open, red ? 1 - fades(u) : u > 0.9 ? again(u) : 1) + 0.24 * blushes(u) * (1 - fades(u)); }
    // It goes on being a little further than they are.
    rose(m, i++, _bough, at, way, big * (n === WHITE[1] && !side ? 1.25 : 1), open, white, q);
  }));
  // That on her bow opens as it is drawn.
  rose(m, i++, placeOf(p.hand, root, _bough), GRIP.rose, GRIP.way, 0.66, 0.5 + 0.6 * now.pulled, false);
  placeOf(p.hood, root, _bough);
  for (const [at, way, big] of CROWNED) rose(m, i++, _bough, at, way, big, now.bloom, false);
}

/* ------------------------------------------------------------ her other hand, and what is in it ------------------------------------------------------------ */

/** On her hip; over her shoulder, where she picks them; before her face; her lips; her belt; where she has her notes open; and the ground. */
const HIP = [-5.2, 0.6, 0.6];
const PICK = [-6.6, 18.4, -4.2];
const NOSE = [-1.6, 3.4, 8.4];
const LIP = [-1.4, 1.4, 5.2];
const BELT = [-6.2, -4.4, 1.6];
const PAGE = { at: [-3.4, 38.4, 12], turn: [0.62, 0.16, 0.1] };
const GROUND = [-6.4, 2.2, 15];
const SPROUT = [-9.6, 0, 17.4];
/** Where the one that comes to her stands, and how big it is. */
const BESIDE = { at: [-13.6, 0, 1], turn: 0.24, big: 0.94 };
const _H = new Vector3();
const _N = new Vector3();
const _A = new Quaternion();
const _E = new Quaternion();
const _to = new Vector3();
function hands(m, now) {
  const { root, parts: p, walk: W } = m.model;
  const B = bodyOf(m);
  const { O, w, own, u } = now;
  const floor = (W?.drop || 0) / (m.baseScale || 1);
  const T = clock(m);
  placed(m, p.hand, _N, 0, BOW.rest * U, B.nock * U);
  /* How much each of the places she might have it has of it, and which side its elbow is for each. */
  const by = O && w < O.looses ? { string: now.hold, picks: now.picks } : { string: ramp(0.44, 0.84, B.load), picks: ramp(0, 0.34, B.load) * (1 - ramp(0.44, 0.8, B.load)) };
  Object.assign(by, { nose: now.nose, lips: now.lips, points: now.points, rose: 0, belt: 0, page: 0, ground: 0, ear: 0 });
  if (now.calm) {
    by.rose = own[0] * draws(u);
    by.page = own[1] * opens(u);
    by.belt = max(0, own[1] * takes(u) - by.page);
    by.ground = own[2] * feels(u);
    by.ear = own[3] * scratches(u);
  }
  by.hip = now.calm ? (1 - smooth(B.up)) * (1 - smooth(clamp(now.pace * 1.7, 0, 1))) * max(0, 1 - by.string - by.picks - by.rose - by.page - by.belt - by.ground - by.ear) : 0;
  let all = 0;
  _H.set(0, 0, 0);
  _to.set(0, 0, 0);
  const put = (k, at, x, y, z) => { if (k <= 0) return; all += k; _H.addScaledVector(at, k); _to.addScaledVector(_w.set(x, y, z), k); };
  // Her elbow is behind the string, and a little over it; and up, and out, for what is over her shoulder.
  put(by.string, _N, -0.55 - 1.2 * _d.x, 0.12 - 1.2 * _d.y, -1.2 * _d.z);
  put(by.picks, placed(m, p.body, _v, PICK[0] * U, PICK[1] * U, PICK[2] * U), -1, 0.7, 0.4);
  put(by.nose, placed(m, p.head, _v, NOSE[0] * U, NOSE[1] * U, NOSE[2] * U), -1, -0.7, 0);
  put(by.lips, placed(m, p.head, _v, LIP[0] * U, LIP[1] * U, LIP[2] * U), -1, -0.2, 0.2);
  put(by.points, placed(m, p.body, _v, p.armL.position.x, p.armL.position.y, p.armL.position.z).add(units(_x, 1, 1.4, 20.6)), -1, -0.3, 0);
  const [, at, , big] = ROSES[WHITE[1]];
  put(by.rose, placed(m, p.boughL, _v, -at[0] * U, (at[1] - 2.4 * big) * U, (at[2] + 1) * U), -1, -0.5, 0.2);
  put(by.hip, placed(m, p.hip, _v, HIP[0] * U, HIP[1] * U, HIP[2] * U), -1, 0.15, -0.7);
  put(by.belt, placed(m, p.hip, _v, BELT[0] * U, BELT[1] * U, BELT[2] * U), -1, 0.2, -0.6);
  put(by.page, units(_v, PAGE.at[0], PAGE.at[1] - 1.6 + 0.3 * sin(T * 0.9), PAGE.at[2]), -0.8, -0.8, -0.2);
  put(by.ground, units(_v, ...GROUND).setY(_v.y + floor), -1, 0.4, -0.3);
  put(by.ear, headOf(m, _v, 0.6 * sin(T * 7) * by.ear), -1, 0, -0.5);
  if (all > 0.002) {
    _H.divideScalar(all);
    const mixes = (a, b) => (4 * a * b) / (all * all);
    // From the one to the other it goes out round her, and not through.
    _H.add(units(_v, -5, 2, 5).multiplyScalar(mixes(by.string, by.picks))).add(units(_v, -3, 0, 5).multiplyScalar(mixes(by.nose, by.picks))).add(units(_v, -3, 0, 4).multiplyScalar(mixes(by.belt, by.page)));
    armTo(m, 'L', LIMB, _H, _to, min(1, all));
    if (by.string > 0.002) closeOn(m, 'L', _w.copy(_up), (min(1, all) * by.string) / all);
  }
  /* What she shoots. */
  const hand = placed(m, p.handL, _H, 0, -0.2 * U, 0);
  units(_v, 1.1, BOW.rest, 0.4).sub(units(_w, 0, BOW.rest, B.nock)).normalize();
  turnedAs(m, p.hand, _q);
  _A.setFromUnitVectors(FRONT, _v).premultiply(_q);
  const n = now.on;
  for (let i = 0; i < SHEAF; i++) {
    if (i >= n + now.held) { place(p.arrows, i, AWAY); continue; }
    if (i < n) {
      _r.copy(_A).multiply(_t.setFromAxisAngle(_x.set(1, 0, 0), (i - (n - 1) / 2) * 0.19 * now.fan));
      _v.copy(_N);
    } else {
      // In her hand they are the way they grew, a bunch of them; and as they are wanted, by the time they are there.
      const total = all || 1;
      const j = i - n - (now.held - 1) / 2;
      _r.copy(_A);
      faced(_E, _w.set(0.12 * j - 0.1, 1, 0.1 - 0.05 * j * j), _s.set(0, 0, 1));
      _r.slerp(_E, min(1, (by.picks + by.nose) / total));
      _v.copy(hand).addScaledVector(_w.set(0, 0, 1).applyQuaternion(_r), -lerp(3, 9, by.nose / total) * U);
    }
    place(p.arrows, i, _n.compose(_v, _r, ONE));
  }
  /* Her notes. */
  const out = now.calm ? own[1] * takes(u) : 0;
  p.shut.visible = out < 0.9 || by.page < 0.02;
  p.book.visible = !p.shut.visible;
  if (p.book.visible) {
    const k = smooth(clamp(by.page * 1.2, 0, 1));
    p.book.position.copy(hand).add(units(_v, 0.4, 1.7, 0.4));
    p.book.rotation.set(PAGE.turn[0] * k, PAGE.turn[1], PAGE.turn[2]);
    p.book.scale.set(0.24 + 0.76 * k, 1, 1);
  }
  /* What came up to her hand. */
  const up = now.calm ? own[2] * comes(u) : 0;
  p.sprout.visible = up > 0.01;
  units(p.sprout.position, ...SPROUT).y += floor;
  p.sprout.scale.set(0.4 + 0.6 * up, max(0.02, up), 0.4 + 0.6 * up);
  if (up > 0.01) rose(m, SPARE, null, [SPROUT[0] + 0.2 * up, 10.2 * up + 1.4 + floor / U, SPROUT[2] + 1.4 * up], [0.4, 0.7, -0.6], 0.9 * ramp(0.2, 0.9, up), blooms(u), false);
  else { place(p.reds, SPARE, AWAY); place(p.whites, SPARE, AWAY); }
}
/** Where the top of its head is, that she scratches. */
function headOf(m, out, along) {
  const { parts: p } = m.model;
  return placed(m, p.muzzle, out, along * U, 5.4 * U, 0.2 * U);
}
/** The one that comes up beside her: it grows, shakes itself, and leans into it. */
function heels(m, now) {
  const { parts: p, walk: W } = m.model;
  const T = clock(m);
  const k = now.calm ? now.own[3] * rises(now.u) : 0;
  const s = now.calm ? now.own[3] * scratches(now.u) : 0;
  p.hound.visible = k > 0.02;
  units(p.hound.position, ...BESIDE.at).y += (W?.drop || 0) / (m.baseScale || 1);
  p.hound.rotation.y = BESIDE.turn;
  const b = BESIDE.big;
  p.hound.scale.set(b * (0.3 + 0.7 * k), b * max(0.02, k), b * (0.3 + 0.7 * k));
  const shakes = within(0.16, 0.19, 0.22, 0.27)(now.u) * k;
  p.muzzle.rotation.set(-0.42 * s + 0.05 * sin(T * 1.7), 0.3 * k + 0.5 * shakes * sin(T * 30), 0.3 * s + 0.06 * s * sin(T * 7));
  p.mandible.rotation.x = 0.1 + 0.24 * s + 0.05 * sin(T * 9) * s;
}

const SHEAF = 5;
/** Where those are that she has not got: up among the briars, and no size at all. */
const AWAY = new Matrix4().makeScale(0, 0, 0).setPosition(0, B0.hip * U, 0);

/* ------------------------------------------------------------ what hangs from her ------------------------------------------------------------ */

/** How her cape goes, in units: up with the one arm and with the other, out behind her, and a ripple through it. */
const lifted = (s) => (x, y, z, out) => { const h = clamp((x * s - 1.5) / 7, 0, 1) * clamp((14 - y) / 9, 0, 1); out[0] = s * 1.6 * h; out[1] = 5 * h; };
const CAPED = [lifted(-1), lifted(1), (x, y, z, out) => { const h = clamp((14 - y) / 10, 0, 1.1) * clamp((2 - z) / 6, 0, 1); out[2] = -3 * h * h; out[1] = 2.4 * h * h; }, ...rippling((x, y, z, out) => { const h = clamp((14 - y) / 10, 0, 1.1); out[0] = 0.3 * h * h * Math.sign(x); out[2] = 0.3 * h * h * Math.sign(z); return atan2(x, z) * 3 + y * 0.3; })];
function hangs(m, dt, C) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const [fb] = drift(m, C, T);
  const size = m.baseScale || 1;
  SIDES.forEach(([k], i) => {
    // As high as her elbow is, so high goes the cape over it.
    _v.copy(p[`elbow${k}`].position).applyQuaternion(p[`arm${k}`].quaternion);
    B[k] = after(B.on, `cape${k}`, clamp(0.72 + _v.y / _v.length(), 0, 1.3), 90, 11, dt);
    for (const o of p.capes) o.morphTargetInfluences[i] = B[k];
  });
  const back = after(B.on, 'cape', max(0, 0.05 + 1.2 * max(0, fb) + 0.5 * C.run * C.pace), 50, 6, dt);
  for (const o of p.capes) { o.morphTargetInfluences[2] = back; ripple(o, 3, 0.6 + 1.2 * C.pace, T * 1.7 + C.a); }
  // It lies over the front of her cape.
  B.plait ||= looseChain(p.plait, PLAIT.long * U, { drag: 8, thick: 0.02 });
  swingChain(B.plait, dt, { size, floor: m.y || 0, body: [p.body, -2 * U, 7 * U, -23 * U, 30 * U] });
}

/** Everything of hers that is not a man's, this frame. */
function hers(m, dt, C, now) {
  const { fire } = m.model;
  const T = clock(m);
  const B = bodyOf(m);
  const drawn = now.O && now.w < now.O.looses ? now.draw : now.O ? 0 : now.draw * ramp(SET, 1, B.load);
  HERS.holds(m, C, now, B);
  now.pulled = HERS.strung(m, drawn * smooth(B.up), B);
  grows(m, dt, C, now);
  roses(m, now);
  heels(m, now);
  hands(m, now);
  hangs(m, dt, C);
  lights(fire, 0.9 + (m.raging ? 0.3 : 0) + 0.06 * sin(T * 1.7) + 0.2 * now.pulled, 0);
  sheds(m);
}
const PETALS = [0xc31420, 0x960a15, 0xe4323a];
/** Something is always coming off it. */
function sheds(m) {
  const g = m.game;
  if (!g?.fx?.emit || !m.obj) return;
  const { root, parts: p } = m.model;
  for (const { R } of monsterEvents(m, 'petal', m.raging ? 5 : 2.2, true)) {
    const [on, at] = ROSES[(R() * ROSES.length) | 0];
    const [k, q] = SIDES[(R() * 2) | 0];
    root.localToWorld(placed(m, p[`${on}${k}`], _v, at[0] * q * U, at[1] * U, at[2] * U));
    g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.7, -0.1 - R() * 0.3, (R() - 0.5) * 0.7, PETALS[(R() * 3) | 0], 0.07 + 0.05 * R(), 2, 0.5);
  }
}

/* ------------------------------------------------------------ the end of her ------------------------------------------------------------ */

/**
 * By seconds since: she is on her knees, and lets go of the bow; what grows out of her shuts over her, and the ground comes up to meet it; there is nobody in it; and one after
 * another it has roses.
 */
export const DONE = { kneels: [0.1, 0.55], lets: 0.5, lies: 1.15, folds: [0.6, 1.3], shuts: [0.5, 1.5], comes: [0.85, 1.9], hides: 1.95, first: 2.1, each: 0.2, out: [4, 4.6], gone: ROSALINE_KIND.fall.gone };
const FELL = { from: DONE.lets, long: DONE.lies - DONE.lets, to: [0.86, 0.34], turn: 0.5, over: PI / 2 };
/** Where her hood is, on top of it. */
const HUNG = { at: [3, 31.6, 5], turn: [0.5, 0.3, -0.24] };
export function closesOver(m, dt, u) {
  const { parts: p, root, fire } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  let pose = mix(STRUCK, SINKS, ramp(...DONE.kneels, u));
  pose = mix(pose, FOLDS, ramp(...DONE.folds, u));
  const C = poseFighter(m, dt, pose, { t: T, hk: 0, look: 0, rate: 14, calm: 0, breaths: 0.4 });
  C.hk = 0;
  hangCloth(m, dt);
  const shut = ramp(...DONE.shuts, u);
  const now = { ...REST, open: lerp(0.4, -1.7, shut), aims: 0, bloom: 1 - shut, pitch: -0.4, ap: -0.7, ay: 0.7, cant: 1, draw: 0, hold: 0, s: null, w: 0, O: null, own: [0, 0, 0, 0], u: 0, on: 0, held: 0, calm: false, pulled: 0 };
  B.up = 1;
  B.load = 0;
  B.hums = null;
  if (u < DONE.lets) HERS.holds(m, C, now, B);
  HERS.strung(m, 0, B);
  grows(m, dt, C, now);
  for (const [k] of SIDES) p[`bough${k}`].scale.setScalar(1 - 0.5 * ramp(DONE.comes[0], DONE.hides, u));
  roses(m, now);
  heels(m, now);
  hands(m, now);
  if (u >= DONE.lets) dropHeld(m, p.hand, dt, u, FELL);
  hangs(m, dt, C);
  /* What comes up round her. */
  const k = ramp(...DONE.comes, u);
  const settles = 0.05 * Math.exp(-3 * max(0, u - DONE.comes[1])) * sin(max(0, u - DONE.comes[1]) * 13);
  p.bush.visible = k > 0;
  p.bush.scale.set(0.8 + 0.2 * k - settles, max(0.02, k) + settles, 0.8 + 0.2 * k - settles);
  if (u >= DONE.hides && !B.hid) {
    B.hid = true;
    root.attach(p.hood);
    const bow = new Set();
    p.hand.traverse((o) => bow.add(o));
    p.hip.traverse((o) => { if (o.isMesh && !bow.has(o)) o.visible = false; });
    for (let i = 0; i < SPARE; i++) { place(p.reds, i, AWAY); place(p.whites, i, AWAY); }
  }
  if (B.hid) {
    for (let i = 0; i < SPARE; i++) { if (i !== SPARE - 1 - CROWNED.length) { place(p.reds, i, AWAY); place(p.whites, i, AWAY); } }
    const f = ramp(DONE.hides, DONE.hides + 0.4, u);
    units(p.hood.position, HUNG.at[0], HUNG.at[1] - 3 * (1 - f) + 30 * settles, HUNG.at[2]);
    p.hood.rotation.set(...HUNG.turn);
    p.hood.scale.setScalar(1);
  }
  TOPS.forEach(({ at, way, big }, i) => { const o = ramp(DONE.first + i * DONE.each, DONE.first + i * DONE.each + 0.5, u); rose(m, SPARE + 1 + i, null, at, way, big * min(1, o * 3), o, true); if (!o) place(p.whites, SPARE + 1 + i, AWAY); });
  lights(fire, max(0.16, 0.9 * (1 - ramp(DONE.shuts[0], DONE.hides, u))));
  const g = m.game;
  if (g?.fx?.burst && u > DONE.hides && !m.closedOver) {
    m.closedOver = true;
    root.localToWorld(units(_v, 0, BUSH.high * 0.7, 0));
    g.fx.burst(_v.x, _v.y, _v.z, PETALS[0], 26, 3);
  }
}

/* ------------------------------------------------------------ putting her together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: B0, burns: true, fists: true, kind: ROSALINE_KIND, held: 'bow', skirts: 'skirts', skirtTop: -1.5,
  weapon: { grip: 0, slide: 0 }, hem: { stiff: 62, damp: 6.5 }, gait: { stride: 0.86, lift: 0.1, swing: 0.66, wide: 0.01 },
  extra(p, hang) {
    p.mantle = hang(p.body, [0, 0, 0], 'mantle');
    p.capes = [];
    p.mantle.traverse((o) => { if (o.isMesh) p.capes.push(bendy(o, U, CAPED)); });
    p.hood = hang(p.head, [0, 0, 0], 'hood');
    p.shut = hang(p.hip, [-5, -1.2, 0.8], 'shut');
    for (const [k, q] of SIDES) {
      p[`bough${k}`] = hang(p.body, [BOUGH.at[0] * q, BOUGH.at[1], BOUGH.at[2]], `bough${k}`);
      p[`sprig${k}`] = hang(p[`bough${k}`], [BOUGH.tip[0] * q, BOUGH.tip[1], BOUGH.tip[2]], `sprig${k}`);
    }
    p.plait = [];
    for (let i = 0; i < PLAIT.links; i++) p.plait.push(hang(i ? p.plait[i - 1] : p.head, i ? [0, -PLAIT.long, 0] : PLAIT.at, `plait${i}`));
    hang(p.plait[PLAIT.links - 1], [0, -PLAIT.long, 0], 'tuft');
    // As she was carved it is over her cape already.
    [-0.95, 0.75, 0.2, 0.04, 0.02].forEach((x, i) => { p.plait[i].rotation.x = x; });
    p.limbs = [];
    p.hand.traverse((o) => { if (o.isMesh) p.limbs.push(bendy(o, U, [limbBend(BOW)])); });
    p.strings = [0, 1].map(() => hang(p.hand, [0, 0, 0], 'string'));
    p.elsewhere = (root) => {
      p.book = hang(root, [0, 30, 6], 'book');
      p.sprout = hang(root, SPROUT, 'sprout');
      p.bush = hang(root, [0, 0, 0], 'bush');
      p.hound = hang(root, BESIDE.at, 'hound');
      p.muzzle = hang(p.hound, HOUND.head, 'muzzle');
      p.mandible = hang(p.muzzle, HOUND.jaw, 'mandible');
      for (const q of [-1, 1]) { hang(p.hound, [HOUND.fore[0] * q, HOUND.fore[1], HOUND.fore[2]], 'forepaw'); hang(p.hound, [HOUND.hind[0] * q, HOUND.hind[1], HOUND.hind[2]], 'hindpaw'); }
      for (const k of ['book', 'sprout', 'bush', 'hound']) { p[k].visible = false; if (k === 'sprout' || k === 'bush') p[k].scale.set(0.4, 0.02, 0.4); }
    };
  },
};
export function buildRosaline() {
  const form = rosalineForm();
  const model = buildMan(form, LOOK);
  const { root, fire, mat, parts: p } = model;
  fire.toneMapped = false;
  p.elsewhere(root);
  p.reds = many(root, form, 'bloom', mat, fire, SPARE + 1 + TOPS.length);
  p.whites = many(root, form, 'white', mat, fire, SPARE + 1 + TOPS.length);
  p.arrows = many(root, form, 'arrow', mat, fire, SHEAF);
  for (let i = 0; i <= SPARE + TOPS.length; i++) { place(p.reds, i, AWAY); place(p.whites, i, AWAY); }
  model.walk.busy = /wind|bouquet|briarshot|roserain|thicket|callthepack|recover|stagger/;
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  p.bust = p.head.children.find((o) => o.isMesh);
  // A picture of her is taken as she is built.
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, y: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
