import { Matrix4, Quaternion, Vector3 } from 'three';
import { GRAND_KITS } from '../../data/grandBosses.js';
import { after, bendy, ripple, rippling } from '../adrift.js';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { placeOf, poseFighter } from '../fighterMoves.js';
import { poseFoot } from '../footfall.js';
import { layHand, placed } from '../handTo.js';
import { buildMan, drift, poseMan, stance } from '../man.js';
import { many } from '../manyLegs.js';
import { mix } from '../tornBlock.js';
import { armTo, closeOn } from './bladeArms.js';
import { UPRIGHT, bothHands } from './bothHands.js';
import { along } from './fighterBody.js';
import { place } from './longbow.js';
import { GUEST, HAT, MASKS, PLUMES, QUEUE, RAPIER, RIBBON, SHEATH, TAIL, VEY_BONES, VEY_U, veyForm } from './veyForm.js';

/**
 * How Count Lucent Vey, the Masked Duellist, goes about it (his body is src/entities/grand/veyForm.js; what he does to the ballroom is
 * src/entities/grand/bosses/maskedcount.js).
 *
 * It is all in three. The six he has danced with go round him in time; when somebody comes in they draw up behind him and look over his shoulders. Any of them will do for a
 * face: he has one of his own on, for choice, and in a temper it is the red one. The blade of the Compliment bends, and rings after.
 *
 * Left alone he tries another face on; he has one of them out on the floor, and goes once round with her; he bends his blade to see that it will come back; and he looks
 * to see how late it is, and it is midnight. Struck down he stands his blade in the floor and hangs his hat on it. He bows; his face stays where it was; and
 * nobody comes up again. They go once more round his hat, all seven, slower, and lie down.
 */
const { abs, cos, exp, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
const U = VEY_U;
const B0 = VEY_BONES;
const HIP = B0.hip;
const LIMB = [B0.arm * U, B0.grip * U];
const REACH = (B0.arm + B0.grip) * 0.985 * U;
const KIT = GRAND_KITS.maskedcount.kit;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

/**
 * Where each of his hands is stands in what are the channels of that arm: rx, ry, rz (and lx, ly, lz) in tens of units from his hips; and how what is in it points: rb (sp) 0 level before him and
 * less than that up, ra (sy) how far round to his right, rr (sr) how it is turned about its own length.
 */
const CALM = stance({ lean: -0.04, twist: 0.12, turn: 0.08, roll: 0.02, side: 0.02, crouch: 0.008, rx: 1.16, ry: 0.2, rz: 0.6, rb: -1.98, ra: -0.5, rr: 0.4, lx: -1, ly: 0.9, lz: 0.9, sp: -0.6, sy: -0.4, z0: 0.08, z1: -0.04, x1: 0.02, hx: 0.02, hy: -0.12 });
const UP = stance({ lean: 0.06, twist: -0.62, turn: -0.5, roll: 0, side: 0, crouch: 0.12, rx: 0.4, ry: 1.02, rz: 1.76, rb: -0.36, ra: -0.05, rr: 0, lx: -1.05, ly: 2.14, lz: -0.6, sp: -0.34, sy: 0.16, sr: 0, z0: -0.27, z1: 0.28, x0: -0.02, x1: 0.02, hx: 0.02, hy: 0 }, CALM);
const STRUCK = stance({ lean: -0.24, twist: -0.24, roll: 0.06, crouch: 0.09, rx: 1.4, ry: 1.3, rz: 1, rb: -1, ra: 0.7, lx: -1.5, ly: 1, lz: 0.6, sp: -0.9, sy: -0.9, z0: -0.3, z1: 0.1, hx: -0.2, hz: 0.16 }, UP);

/** To whom it may concern; then all of it from his other hip to the far side of the room; and he holds that. */
const SALUTES = stance({ lean: -0.08, twist: -0.1, turn: -0.08, crouch: -0.01, rx: 0.12, ry: 1.52, rz: 1.05, rb: UPRIGHT, ra: 0, rr: 0, lx: -1.5, ly: 0.36, lz: -0.6, sp: -0.4, sy: -2.3, x0: -0.02, z0: -0.04, x1: 0.02, z1: 0.05, hx: 0.12 }, UP);
const CROSSES = stance({ lean: 0.1, twist: -1.1, turn: -0.5, crouch: 0.17, fwd: -0.06, rx: -1, ry: 0.86, rz: 0.9, rb: -0.2, ra: -2, lx: -1.5, ly: 1.5, lz: -1, sp: -0.4, sy: -2.4, z0: -0.32, z1: 0.3, hx: 0 }, UP);
const OPENS = stance({ lean: 0.22, twist: -0.8, turn: -0.44, crouch: 0.24, fwd: 0.06, rx: -0.1, ry: 1.16, rz: 2.2, rb: -0.04, ra: -0.56, lx: -1.7, ly: 1.3, lz: -1, sp: -0.3, sy: -2.3, z0: -0.46, z1: 0.44, hx: -0.06 }, UP);
const CLOSES = stance({ lean: 0.14, twist: 0.06, turn: -0.1, crouch: 0.24, fwd: 0.08, rx: 1.6, ry: 1.24, rz: 1.7, rb: -0.08, ra: 0.74, lx: -1.7, ly: 0.9, lz: -0.7, sp: -0.4, sy: -1.8 }, OPENS);
const HOLDS = stance({ lean: -0.16, twist: 0.2, turn: 0, roll: -0.05, crouch: 0.1, fwd: 0.04, rx: 1.9, ry: 2.3, rz: 0.6, rb: -1.02, ra: 0.86, lx: -1.6, ly: 0.5, lz: -0.7, sp: -0.5, sy: -1.8, z0: -0.4, z1: 0.3, hx: -0.12, hy: -0.2 }, OPENS);
/** His hand to his heart; down on the back leg of him; and there he is. */
const HEART = stance({ lean: 0.36, twist: 0.12, turn: 0.04, roll: 0, crouch: 0.05, rx: 1.86, ry: 0.66, rz: -0.5, rb: -0.42, ra: 1.9, lx: 0.16, ly: 1.02, lz: 1.1, sp: -1, sy: -0.7, z0: 0.16, z1: -0.18, hx: 0.26 }, UP);
const SITS = stance({ lean: -0.12, twist: -0.95, turn: -0.56, crouch: 0.35, fwd: -0.12, rx: 0.56, ry: 1.2, rz: 0.36, rb: -0.05, ra: -0.02, lx: -1.2, ly: 2, lz: -0.9, sp: -0.3, sy: 0.1, z0: -0.38, z1: 0.3, hx: 0.05 }, UP);
const LUNGES = stance({ lean: 0.5, twist: -1.24, turn: -0.74, crouch: 0.47, fwd: 0.1, rx: 0.2, ry: 1.5, rz: 3, rb: -0.04, ra: -0.01, lx: -0.7, ly: 1.3, lz: -2.1, sp: -0.5, sy: -3.1, z0: -0.68, z1: 0.64, hx: -0.16 }, UP);
/** May he; and they go up on their toes; and he is let go of, and comes down. */
const BIDS = stance({ lean: 0.34, twist: 0.1, turn: 0.04, crouch: 0.05, rx: 1.76, ry: 0.7, rz: -0.4, rb: -0.5, ra: 1.9, lx: -0.8, ly: 0.9, lz: 1.9, sp: -0.7, sy: -1.3, z0: 0.14, z1: -0.16, hx: 0.12 }, UP);
const FRAMES = stance({ lean: -0.1, twist: 0.1, turn: 0, crouch: -0.02, rx: 1, ry: 1.36, rz: 1.24, rb: -1.24, ra: 0.9, lx: -1.6, ly: 1.5, lz: 1, sp: -1, sy: -1.2, x0: -0.02, z0: 0.02, x1: 0.02, z1: 0.02, hx: -0.06, hy: -0.2 }, UP);
const WHIRLS = stance({ lean: -0.08, twist: 0, turn: 0, crouch: -0.04, rx: 2.3, ry: 1.36, rz: 0.3, rb: -0.06, ra: 1.4, lx: -2.3, ly: 1.4, lz: 0.3, sp: -0.06, sy: -1.4, x0: -0.02, z0: 0.02, x1: 0.02, z1: 0.02, hx: -0.12 }, UP);
const STAMPS = stance({ lean: 0.12, twist: -0.5, turn: -0.3, crouch: 0.2, rx: 1.1, ry: 2.7, rz: 0.7, rb: -0.7, ra: 0.1, lx: -1.8, ly: 0.7, lz: -0.6, sp: -0.4, sy: -2, z0: -0.42, z1: 0.4, hx: 0 }, UP);
/** Behind his sleeve; and out from behind it, and it is not him. */
const COVERS = stance({ lean: 0.16, twist: 0.3, turn: 0.16, crouch: 0.08, rx: 1.36, ry: 0.4, rz: -0.6, rb: -2.3, ra: -0.6, lx: 0.3, ly: 1.7, lz: 1.35, sp: -1.25, sy: -0.6, z0: 0.1, z1: -0.14, hx: 0.24, hy: -0.1 }, UP);
const PASSES = stance({ lx: -1.35, ly: 1.4, lz: 1.1, sp: -1.2, sy: -0.8, lean: 0.12, twist: -0.1, hx: 0.16 }, UP);
const HIDES = stance({ lean: 0.34, twist: 0.42, crouch: 0.17, lx: 0.4, ly: 1.62, lz: 1.4, hx: 0.34 }, COVERS);
const FLINGS = stance({ lean: -0.26, twist: -0.04, turn: 0, crouch: 0.02, rx: 2.05, ry: 1.7, rz: 0.5, rb: -0.6, ra: 1.2, lx: -2.05, ly: 1.7, lz: 0.5, sp: -0.6, sy: -1.2, x0: -0.05, z0: -0.1, x1: 0.05, z1: 0.12, hx: -0.3 }, UP);
/** For the applause; and the bow; and there is a blade at the end of his arm. */
const ARISES = stance({ lean: -0.26, twist: 0, turn: 0, crouch: -0.035, rx: 1.3, ry: 3.1, rz: 0.4, rb: -1.5, ra: 0.6, lx: -1.3, ly: 3.1, lz: 0.4, sp: -1.5, sy: -0.6, x0: -0.02, z0: 0, x1: 0.02, z1: 0.03, hx: -0.44 }, UP);
const TURNS = stance({ lean: -0.24, twist: -0.6, turn: -0.2, crouch: 0, rx: -0.5, ry: 2.9, rz: 0.7, rb: -0.8, ra: -1.7, lx: -1.7, ly: 2.4, lz: -0.3, sp: -0.8, sy: -1.8, z0: -0.1, z1: 0.12, hx: -0.3 }, ARISES);
const SWEEPS = stance({ lean: 0.66, twist: -0.66, turn: -0.2, crouch: 0.15, rx: 0, ry: 0.8, rz: 2.5, rb: -0.02, ra: -0.6, lx: -1.5, ly: 1.2, lz: -1.1, sp: -0.5, sy: -2.4, z0: 0.24, z1: -0.24, hx: 0.1 }, UP);
const BOWS = stance({ lean: 1, twist: 0.3, turn: 0.1, crouch: 0.19, rx: 1.9, ry: 0.8, rz: 1.4, rb: -0.1, ra: 1.46, lx: -0.7, ly: 1.4, lz: -0.8, sp: -0.6, sy: -2.6, z0: 0.36, z1: -0.26, hx: 0 }, SWEEPS);
const BOWED = stance({ lean: 1.1, twist: 0.36, crouch: 0.21, rx: 1.8, ry: 0.7, rz: 1.2, ra: 1.7, hx: 0.16 }, BOWS);
/** With somebody in his arms; with his blade across him; with his watch. */
const HELD = stance({ lean: -0.07, twist: 0.06, turn: 0.02, crouch: 0.005, rx: 1, ry: 1, rz: 1.3, rb: -1.9, ra: -0.8, hx: 0.05, hy: -0.06, x0: 0, z0: 0, x1: 0, z1: 0 }, CALM);
const TESTS = stance({ lean: 0.02, twist: 0.02, turn: 0.04, rx: 1.24, ry: 0.72, rz: 1.35, rb: -0.05, ra: -1.42, rr: 0, hx: 0.3, hy: -0.1 }, CALM);

/**
 * What a stance has no channel for. `spin`: how far he has turned, all of him; `flex`: how far the Compliment is bent; `tremble`: how it is shaken; `wide`: how far the six behind him stand apart; `lent`: how far they
 * have gone to where an attack has them; `drawn`: the Reply is in his hand, and not at his hip; `flare`: his skirts and his cloak go out; `toes`: up on them, on the one foot, with the other at his knee; `gown`: how much there is of those he has called up
 */
const REST = { spin: 0, flex: 0, tremble: 0, wide: 1, lent: 0, drawn: 1, flare: 0, toes: 0 };
export const MOVES = {
  flourish: {
    wind: 0.8,
    rows: [[-0.8, null], [-0.5, SALUTES], [-0.38, SALUTES], [-0.12, CROSSES], [0, OPENS, 'in'], [0.2, CLOSES, 'lin'], [0.42, HOLDS, 'out'], [0.66, HOLDS], [1.02, null]],
    more: [[-0.8, null], [-0.5, { wide: 0.7 }], [-0.12, { wide: 0.6, flare: 0.3 }], [0, { wide: 1.3, tremble: 1, flare: 0.8 }, 'in'], [0.2, { wide: 1.3, tremble: 1, flare: 0.8 }], [0.32, { wide: 1.2, flare: 0.3 }], [1.02, null]],
  },
  compliment: {
    wind: 0.75,
    rows: [[-0.75, null], [-0.5, HEART], [-0.38, HEART], [-0.12, SITS], [-0.03, SITS], [0.05, LUNGES, 'in'], [0.42, LUNGES], [0.72, SALUTES], [0.84, SALUTES], [1.16, null]],
    more: [[-0.75, null], [-0.46, { lent: 0.5 }], [-0.2, { lent: 1 }], [0.03, { lent: 1, flex: 0, flare: 0.9 }, 'in'], [0.09, { lent: 1, flex: 0.5, flare: 0.9 }], [0.24, { lent: 1, flex: 0.36, flare: 0.3 }], [0.44, { lent: 1, flex: 0.32 }], [0.5, { lent: 0.8 }], [1.16, null]],
  },
  waltz: {
    wind: 0.95,
    rows: [[-0.95, null], [-0.66, BIDS], [-0.52, BIDS], [-0.2, FRAMES], [0, WHIRLS, 'in'], [0.36, WHIRLS], [0.52, STAMPS, 'in'], [0.8, STAMPS], [1.12, null]],
    more: [[-0.95, null], [-0.6, { lent: 1 }], [-0.36, { lent: 1, toes: 0.4, spin: 0 }], [-0.14, { lent: 1, toes: 1, spin: -0.7, flare: 0.4 }], [0, { lent: 1, toes: 1, spin: 0.8 - 0.4 * PI, flare: 1.1 }, 'in'], [0.36, { lent: 1, toes: 1, spin: -TAU * 2 + 0.7, flare: 1.4 }, 'lin'], [0.5, { lent: 1, toes: 0, spin: -TAU * 2, flare: 0.7 }, 'out'], [0.7, { lent: 1, spin: -TAU * 2 }], [0.9, { spin: -TAU * 2 }], [1.12, { spin: -TAU * 2 }]],
  },
  everymask: {
    wind: 1.1,
    rows: [[-1.1, null], [-0.92, PASSES], [-0.7, COVERS], [-0.14, HIDES], [0, FLINGS, 'in'], [0.5, FLINGS], [1.05, null]],
    more: [[-1.1, null], [-0.86, { lent: 0 }], [-0.52, { lent: 1 }], [-0.14, { lent: 1, flare: -0.4 }], [0, { lent: 1, flare: 1.5 }, 'in'], [0.3, { lent: 1, flare: 0.6 }], [0.56, { lent: 1 }], [0.94, { lent: 0 }], [1.05, null]],
  },
  lastbow: {
    wind: 1.1,
    rows: [[-1.1, null], [-0.68, ARISES], [-0.44, ARISES], [-0.16, TURNS], [0, SWEEPS, 'in'], [0.2, BOWS, 'lin'], [0.42, BOWED], [0.72, BOWED], [1.2, null]],
    more: [[-1.1, null], [-0.6, { lent: 1, wide: 1.3 }], [-0.14, { lent: 1, flare: 0.2 }], [0.1, { lent: 1, flare: 0.8 }], [0.72, { lent: 1 }], [1.2, null]],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];
/** Which of the six slots go to whom, when he has four of them called up; and whose face he has on while they are at it. */
const CALLED = [0, 3, 4, 5];
const [DEVIL, TEAR, CAT] = [MASKS.indexOf('devil'), MASKS.indexOf('tear'), MASKS.indexOf('cat')];

/* ------------------------------------------------------------ left to himself, by how far into it he is, 0 to 1 ------------------------------------------------------------ */

/** His face off, and out to where the next one comes by; that on; and it does not suit him. */
export const TRIES = { touch: [0.12, 0.24], off: 0.26, away: [0.28, 0.37], swaps: 0.39, brings: [0.41, 0.5], on: 0.51, lets: [0.53, 0.6], again: [0.66, 0.72], gone: 0.74, back: 0.82, home: [0.8, 0.92] };
/** She is asked, and is there; once round, in three; and he is obliged to her. */
export const DANCES = { asks: [0.06, 0.2], round: [0.3, 0.72], thanks: [0.74, 0.8, 0.84, 0.9], leaves: [0.82, 0.94], steps: 9 };
/** The point of it between his fingers; as far as it will go; and he lets go of it. */
export const FLEXES = { takes: [0.2, 0.3], bends: [0.33, 0.5], lets: 0.6, listens: [0.6, 0.66, 0.78, 0.86] };
/** Out of his pocket; it is midnight; is it going? It is; and it is midnight. */
export const LATE = { takes: [0.08, 0.2], out: [0.18, 0.3], shakes: [0.42, 0.5], ear: [0.5, 0.56, 0.64, 0.68], home: [0.76, 0.86], lets: [0.86, 0.95] };
const touches = (u) => max(within(...TRIES.touch, TRIES.lets[0], TRIES.lets[1])(u), within(...TRIES.again, ...TRIES.home)(u));
const holdsHer = within(DANCES.asks[0], DANCES.asks[1], ...DANCES.leaves);
const thanks = within(...DANCES.thanks);
const tips = (u) => within(FLEXES.takes[0], FLEXES.takes[1], FLEXES.lets + 0.03, FLEXES.lets + 0.14)(u);
const bent = (u) => (u < FLEXES.lets ? smooth(ramp(...FLEXES.bends, u)) : 0);
const listens = within(...FLEXES.listens);
const looksAt = within(LATE.out[0] + 0.04, LATE.out[1], ...LATE.home);
const hears = within(...LATE.ear);
const reaches = within(...LATE.takes, ...LATE.lets);

export const VEY_KIND = {
  calm: CALM, up: UP,
  poses: { SALUTES, CROSSES, OPENS, CLOSES, HOLDS, HEART, SITS, LUNGES, BIDS, FRAMES, WHIRLS, STAMPS, PASSES, COVERS, HIDES, FLINGS, ARISES, TURNS, SWEEPS, BOWS, BOWED, HELD, TESTS, STRUCK },
  run: { lean: 0.26, twist: -0.24, turn: -0.12, crouch: 0.05, rx: 1.3, ry: 0.56, rz: 0.5, rb: -0.5, ra: 0.1, lx: -1.4, ly: 0.6, lz: -0.7, sp: -0.5, sy: -2.4 },
  habits: [
    ({ into: u }) => { const k = touches(u); const w = within(0.5, 0.56, 0.68, 0.74)(u); return { hx: 0.02 + 0.12 * k + 0.1 * w, hz: 0.24 * w * sin((u - 0.5) * 46), hy: -0.12 - 0.3 * within(0.28, 0.34, 0.4, 0.46)(u) + 0.26 * w, lean: -0.04 + 0.05 * w, roll: 0.02 - 0.05 * k, twist: 0.12 - 0.12 * k }; },
    ({ into: u }) => { const k = thanks(u); const s = stepOf(u); return { ...HELD, lean: HELD.lean + 0.42 * k, hx: 0.05 + 0.2 * k, crouch: 0.012 + 0.03 * k - 0.022 * s.high, side: 0.02 * s.over, roll: 0.05 * s.over }; },
    ({ into: u }) => { const [k, l] = [bent(u), listens(u)]; return { ...TESTS, hz: 0.24 * l, hx: 0.3 - 0.16 * l, hy: -0.1 + 0.3 * l, lean: 0.02 + 0.05 * k, rz: 1.35 + 0.1 * k }; },
    ({ into: u }) => { const [k, e] = [looksAt(u), hears(u)]; return { hx: 0.02 + 0.26 * k * (1 - e), hy: -0.12 - 0.06 * k + 0.1 * e, hz: -0.26 * e, lean: -0.04 + 0.04 * k }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, [UP, UP, { hold: overAt(o), back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 0.6, every: 8.8, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const O = s != null ? MOVES[blow] : null;
    // (Its windup may be shorter in a rage: what is written for before the landing is squeezed as his poses are.)
    const w = O && s < 0 ? (s * O.wind) / wind : s;
    const N = { ...(O ? along(O.more, REST, s, wind, O.wind) : REST), s: w, blow: O ? blow : null, own: O || m.state === 'stagger' ? NONE : habitsOf(m), u: C.into ?? 0 };
    if (!O) N.drawn = smooth(clamp(m.man?.up || 0, 0, 1));
    his(m, dt, C, N);
  },
  fall: { gone: 5 },
};
const NONE = [0, 0, 0, 0];
/** How far he has gone over to each of his habits, 0 to 1. */
const habitsOf = (m) => VEY_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
/** Where he is in the figure: how far round, and which foot is about it. */
function stepOf(u) {
  const t = ramp(...DANCES.round, u) * 0.5 + 0.5 * clamp((u - DANCES.round[0]) / (DANCES.round[1] - DANCES.round[0]), 0, 1);
  const p = t * DANCES.steps;
  const going = t > 0 && t < 1 ? 1 : 0;
  // Down on the one, up on the two and the three.
  return { t, p, high: going * sin(((p % 3) / 3) * PI) ** 2, over: going * sin(p * PI) };
}
export const bodyOf = (m) => (m.vey ||= { on: {}, at: MASKS.map(() => ({ p: new Vector3(), q: new Quaternion(), s: 1, set: false, lent: { p: new Vector3(), q: new Quaternion(), s: 1 }, w: 0, hold: 0 })), worn: MASKS.map((_, i) => (i ? 0 : 1)), slot: MASKS.map((_, i) => max(0, i - 1)), tapes: null, spin: 0, lit: 1 });

/* ------------------------------------------------------------ places and ways ------------------------------------------------------------ */

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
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
const DOWN = new Vector3(0, -1, 0);
/** Where a piece goes that is not to be seen. */
const AWAY = new Matrix4().compose(new Vector3(0, 30 * U, 0), new Quaternion(), new Vector3(1e-4, 1e-4, 1e-4));
const units = (v, x, y, z) => v.set(x * U, y * U, z * U);
const sizeOf = (m) => m.baseScale || 1;
/** How high the floor is for what hangs on the model: his knees give as he goes. */
const groundOf = (m) => max(0, -(m.model.root.position.y || 0)) + (m.model.walk?.drop || 0) / sizeOf(m);
const { shoulder, sways } = bothHands(U, B0);
/** How a thing that is made along y is turned to point `pitch` (0 level, less than that up) and `yaw` round to his right. */
const pointing = (q, pitch, yaw, roll) => q.setFromAxisAngle(Y, yaw).multiply(_r.setFromAxisAngle(X, pitch - UPRIGHT)).multiply(_r.setFromAxisAngle(Y, roll));
/** A place in the hall, as it is from him. */
function fromHall(m, v) {
  const yaw = (m.vyaw ?? m.yaw) + bodyOf(m).spin;
  const [x, y, z] = [v.x - m.x, v.y - m.y, v.z - m.z];
  const by = 1 / sizeOf(m);
  return v.set((x * cos(yaw) - z * sin(yaw)) * by, y * by + groundOf(m), (x * sin(yaw) + z * cos(yaw)) * by);
}

/* ------------------------------------------------------------ the Compliment and the Reply ------------------------------------------------------------ */

const SHEATHED = new Quaternion().setFromUnitVectors(Y, new Vector3(...SHEATH.way).normalize());
/** Its hilt, in his fist, `w` of the way: his elbow is `out` to the side. */
function grasps(m, k, o, w, out) {
  if (w < 0.002) return;
  _p.set(0, 1, 0).applyQuaternion(o.quaternion);
  // (In a thrust it lies along his arm: his fist is under it then.)
  _d.copy(o.position).sub(shoulder(m, k, _b)).normalize().addScaledVector(DOWN, 0.4);
  _d.addScaledVector(_p, -_d.dot(_p)).normalize();
  _c.crossVectors(_d, _p).multiplyScalar(k === 'R' ? 1 : -1);
  layHand(m, k, _a.copy(o.position), _d, _c, w, 0, out);
}
/** Brings it no further off than he can reach. */
function nearer(m, k, o) {
  const over = _a.copy(o.position).sub(shoulder(m, k, _b)).length() - REACH;
  if (over > 0) o.position.addScaledVector(_a.normalize(), -over);
}
function wields(m, dt, C, N) {
  const { fighter: F, parts: p } = m.model;
  const { sp } = m.fighting;
  const B = bodyOf(m);
  const T = clock(m);
  const ground = groundOf(m);
  const mid = _v.set(F.at.x + sp.side * F.H, F.at.y - sp.crouch * F.H, F.at.z + sp.fwd * F.H).add(sways(m, _w));
  const go = N.s == null ? C.pace : 0;
  p.rapier.position.copy(mid).add(units(_w, sp.rx * 10, sp.ry * 10 + 0.5 * sin(C.a * 2) * go, sp.rz * 10));
  nearer(m, 'R', p.rapier);
  const hurt = clamp(C.hk || 0, 0, 1);
  const beat = sin(T * 2.1);
  // Between the five of them the point goes up, and down.
  const shaken = N.tremble * 0.34 * sin(clamp(N.s ?? 0, 0, 0.2) * 5 * PI * 5);
  pointing(p.rapier.quaternion, sp.rb + shaken - 0.62 * N.own[2] * bent(N.u) - 0.5 * hurt + 0.03 * beat * (1 - go) + 0.05 * go * sin(C.a * 2), sp.ra + 0.4 * hurt, sp.rr);
  /* The blade of it comes after, and rings. */
  const was = (B.blade ||= p.rapier.quaternion.clone());
  _q.copy(was).invert().multiply(p.rapier.quaternion);
  const turn = _q.w < 0 ? -2 : 2;
  const rate = dt > 0 ? 1 / dt : 0;
  const by = clamp(-_q.x * turn * rate * 0.02, -0.5, 0.5);
  const aside = clamp(-_q.z * turn * rate * 0.02, -0.5, 0.5);
  was.copy(p.rapier.quaternion);
  const bows = N.flex + 1.3 * N.own[2] * bent(N.u);
  const f = after(B.on, 'flex', by + bows, 2600, 13, dt);
  const g = after(B.on, 'sway', aside, 2600, 13, dt);
  p.steel.forEach((o, i) => o.rotation.set((f * [0.8, 1.05, 1.15][i]) / 3, 0, (g * [0.8, 1.05, 1.15][i]) / 3));

  /* The Reply, at his hip or in his other hand. */
  const d = p.dagger;
  placeOf(p.hip, m.model.root, _m).multiply(_n.compose(units(_a, ...SHEATH.at), SHEATHED, ONE)).decompose(d.position, d.quaternion, _w);
  const k = smooth(clamp(N.drawn, 0, 1));
  if (k > 0) {
    _c.copy(mid).add(units(_w, sp.lx * 10, sp.ly * 10 + 0.5 * sin(C.a * 2 + 1) * go, sp.lz * 10));
    // Up out of it first, and round.
    const arc = sin(k * PI);
    d.position.lerp(_c, k).add(units(_w, -3 * arc, 6 * arc, 5 * arc));
    d.quaternion.slerp(pointing(_t, sp.sp - 0.4 * hurt - 0.03 * beat, sp.sy, sp.sr), k);
    nearer(m, 'L', d);
  }
  // Neither goes into the floor.
  for (const [o, tip] of [[p.rapier, RAPIER.tip], [d, k > 0.6 ? 19.6 : 0]]) {
    const low = min(0, _a.set(0, tip * U, 0).applyQuaternion(o.quaternion).y) + o.position.y;
    if (low < ground + 0.03) o.position.y += ground + 0.03 - low;
  }
}

/* ------------------------------------------------------------ his hands, when they have something else to do ------------------------------------------------------------ */

/** Where a face is on him, in his head; the pocket of his waistcoat; and where he has his watch to look at it, and to hear it. */
const ONHIM = [0, 4.1, 2.7];
const CHEEK = [-3.6, 2.6, 3.6];
const POCKET = [-2.4, 3.2, 4];
const LINKED = 16;
function hands(m, N) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const { own, u } = N;
  const T = clock(m);
  grasps(m, 'R', p.rapier, 1, 0.5);
  /* Which of what his other hand might do it is at, and how much. */
  const [f, h, t, l] = [own[0] * touches(u), own[1] * holdsHer(u), own[2] * tips(u), own[3] * reaches(u)];
  grasps(m, 'L', p.dagger, 1, N.drawn > 0.5 ? 0.6 : 0.9);
  const calls = N.s == null && !m.dead ? 1 - smooth(clamp(N.drawn * 2, 0, 1)) : 0;
  p.watch.visible = false;
  if (calls <= 0) { for (let i = 0; i < LINKED; i++) place(p.fob, i, AWAY); for (const o of p.fob) o.visible = false; return; }
  if (f > 0.002) {
    placed(m, p.head, _a, CHEEK[0] * U, CHEEK[1] * U, CHEEK[2] * U);
    // Out with it, to where the next comes by.
    const o = smooth(within(TRIES.away[0], TRIES.away[1], ...TRIES.brings)(u)) + smooth(within(TRIES.gone, TRIES.gone + 0.05, ...TRIES.home)(u));
    _a.lerp(units(_b, -19, 45, 11), min(1, o));
    armTo(m, 'L', LIMB, _a, _w.set(-1, -0.6, -0.1), smooth(clamp(f, 0, 1)) * calls);
    closeOn(m, 'L', _w.set(0.3, 1, 0.2), f * calls);
  }
  if (h > 0.002) {
    armTo(m, 'L', LIMB, units(_a, -17.4, 46 + 1.4 * stepOf(u).high, 13), _w.set(-1, -0.7, -0.2), smooth(clamp(h, 0, 1)) * calls);
    closeOn(m, 'L', _w.set(0.7, 0.7, 0.2), h * calls);
  }
  if (t > 0.002) {
    // To the point of it, wherever that has been bent to.
    placed(m, p.steel[2], _a, 0, (RAPIER.tip - RAPIER.bends[2] - 1.2) * U, 0);
    if (u < FLEXES.lets) (B.held ||= new Vector3()).copy(_a);
    else if (B.held) _a.copy(B.held).add(units(_b, -3 * ramp(FLEXES.lets, FLEXES.lets + 0.02, u), 3.4 * ramp(FLEXES.lets, FLEXES.lets + 0.03, u), 0));
    armTo(m, 'L', LIMB, _a, _w.set(0, -1, -0.5), smooth(clamp(t, 0, 1)) * calls);
    closeOn(m, 'L', _w.set(0.4, 0.2, 1), t * calls);
  }
  if (l > 0.002) {
    const [k, e] = [looksAt(u), hears(u)];
    placed(m, p.body, _a, POCKET[0] * U, POCKET[1] * U, POCKET[2] * U);
    placed(m, p.head, _b, -3.4 * U, 0.6 * U, 14 * U);
    _a.lerp(_b, k).lerp(placed(m, p.head, _b, -5.6 * U, 3.6 * U, 1.4 * U), e);
    const shake = own[3] * within(LATE.shakes[0], LATE.shakes[0] + 0.01, LATE.shakes[1] - 0.01, LATE.shakes[1])(u);
    _a.y += 1.6 * U * shake * sin(T * 34);
    armTo(m, 'L', LIMB, _a, _w.set(-1, -0.7, 0), smooth(clamp(l, 0, 1)) * calls);
    closeOn(m, 'L', _w.set(0.2, 1, 0.1), l * calls);
    const has = own[3] > 0.6 && u > LATE.out[0] && u < LATE.home[1];
    if (has) {
      p.watch.visible = true;
      placed(m, p.handL, p.watch.position, 1.2 * U, 1 * U, 2 * U);
      placed(m, p.handL, _w, 0, 0, 0);
      p.watch.position.copy(_w).add(units(_v, 1.6, 1.7, -1.4));
      // Its face to his.
      _d.copy(placed(m, p.head, _b, 0, 4 * U, 3 * U)).sub(p.watch.position).normalize();
      _q.setFromUnitVectors(Z, _d);
      p.watch.quaternion.copy(_q);
    }
  }
  /* The chain it is on. */
  for (const o of p.fob) o.visible = p.watch.visible;
  if (p.watch.visible) {
    placed(m, p.body, _a, POCKET[0] * U, POCKET[1] * U, POCKET[2] * U);
    _b.set(0, 2.4 * U, 0).applyQuaternion(p.watch.quaternion).add(p.watch.position);
    const long = _a.distanceTo(_b);
    const sag = 2.4 * U;
    for (let i = 0; i < LINKED; i++) {
      const at = i / LINKED;
      _d.copy(_b).sub(_a).y -= sag * 4 * (1 - 2 * at);
      _q.setFromUnitVectors(Y, _d.normalize());
      _p.copy(_a).lerp(_b, at).y -= sag * 4 * at * (1 - at);
      place(p.fob, i, _n.compose(_p, _q, _w.set(1, (long / LINKED / U) * 1.25, 1)));
    }
  }
}

/* ------------------------------------------------------------ those he has danced with ------------------------------------------------------------ */

/** Going round him, the `k`th of the six: lower as it goes by before him, and higher behind. How far out they go; and they rise and fall in three. */
const ROUND = { far: 37, high: 34, tip: 14, pace: 0.5 };
function goesRound(m, k, T, far, out) {
  const a = (k / 6) * TAU + T * ROUND.pace - bodyOf(m).spin;
  const lilt = sin(T * 2.1 + k * 2.1);
  units(out.p, sin(a) * far, ROUND.high - ROUND.tip * cos(a) + 1.3 * lilt, cos(a) * far * 0.94);
  // Each of them looks out from him, and to one side and the other.
  out.q.setFromAxisAngle(Y, a + 0.36 * sin(T * 0.7 + k * 1.7)).multiply(_r.setFromAxisAngle(X, 0.1)).multiply(_r.setFromAxisAngle(Z, 0.16 * lilt));
  out.s = 0.94;
}
/** Behind him, when there is somebody to look at: three to a side, over his shoulders. */
const BEHIND = [-1.5, -1.02, -0.54, 0.54, 1.02, 1.5];
function lookOn(m, k, T, wide, out) {
  const a = BEHIND[k] * lerp(0.86, 1.14, (wide - 0.6) / 0.7);
  const lilt = sin(T * 2.1 + k * 2.1);
  units(out.p, sin(a) * 28 * wide, 41 + cos(a) * 25 * wide + 1.2 * lilt, -13 + 1.5 * sin(T * 1.3 + k));
  out.q.setFromAxisAngle(Y, -0.34 * sin(a) + 0.1 * sin(T * 0.9 + k * 1.3)).multiply(_r.setFromAxisAngle(X, 0.16)).multiply(_r.setFromAxisAngle(Z, -0.3 * sin(a) + 0.12 * lilt));
  out.s = 0.94;
}
/** Where a blow of his was laid out from. */
const laidFrom = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.vyaw ?? m.yaw };
/**
 * The `n`th of the four he has called up, in the hall, `s` seconds from the landing of `blow` (as it is written): where the middle of its face is, how it is turned (`ry`) and bent (`rx`), and how much of its gown
 * there is (`gown`). They are made from the face down.
 */
export function guestAt(m, blow, n, s) {
  const { x, z, yaw } = laidFrom(m);
  const size = sizeOf(m);
  const high = m.y + (GUEST.long + 3.6) * U * size;
  if (blow === 'everymask') {
    const q = KIT.spots('everymask', x, z, yaw)[n];
    const [mx, mz] = [x + sin(yaw) * 4, z + cos(yaw) * 4];
    const ry = Math.atan2(mx - q.x, mz - q.z);
    const hit = smooth(clamp((s + 0.13) / 0.15, 0, 1)) * (1 - smooth(ramp(0.4, 0.7, s)));
    const back = 1.9 * (1 - hit) + 0.95 * hit;
    return { x: q.x - sin(ry) * back, z: q.z - cos(ry) * back, y: high - 0.34 * hit * size * 0.5, ry, rx: 0.24 * hit, gown: smooth(ramp(-0.62 + n * 0.03, -0.3 + n * 0.03, s)) * (1 - smooth(ramp(0.5, 0.78, s))) };
  }
  const q = KIT.blastAt('waltz', x, z, yaw);
  // Slowly, and then not; and each pair of them goes round about itself.
  const turn = s < 0 ? 1.1 * clamp(1 + s / MOVES.waltz.wind, 0, 1) ** 2 : 1.1 + 5.6 * (1 - (1 - clamp(s / 0.72, 0, 1)) ** 2);
  const a = (n / 4) * TAU + PI / 4 + yaw - turn;
  const d = KIT.skills.waltz.r * 0.74;
  return { x: q.x + sin(a) * d, z: q.z + cos(a) * d, y: high + 0.1 * abs(sin(turn * 3 + n)), ry: a - turn * 2.2, rx: 0.05, gown: smooth(ramp(-0.66 + n * 0.04, -0.3 + n * 0.04, s)) * (1 - smooth(ramp(0.44, 0.72, s))) };
}
const _face = new Vector3();
/** Where an attack has the `k`th of them. False if it wants nothing of it. */
function isLent(m, k, N, out) {
  const { blow, s } = N;
  const size = sizeOf(m);
  const { x, z, yaw } = laidFrom(m);
  const turned = (ry, rx, rz = 0) => out.q.setFromAxisAngle(Y, ry - (m.vyaw ?? m.yaw) - bodyOf(m).spin).multiply(_r.setFromAxisAngle(X, rx)).multiply(_r.setFromAxisAngle(Z, rz));
  if (blow === 'everymask' || blow === 'waltz') {
    const n = CALLED.indexOf(k);
    if (n < 0) return false;
    const g = guestAt(m, blow, n, s);
    turned(g.ry, g.rx);
    _face.set(0, GUEST.face[1] * U * size, GUEST.face[2] * U * size).applyAxisAngle(X, g.rx).applyAxisAngle(Y, g.ry);
    fromHall(m, out.p.set(g.x, g.y, g.z).add(_face));
    out.s = 1;
    return true;
  }
  if (blow === 'compliment') {
    // To either side of the way he is coming, to see him go by.
    const i = floor(k / 2);
    const side = k % 2 ? 1 : -1;
    const d = 3.4 + i * 4;
    const by = 1.75;
    const past = clamp((s * 60 - d) / 6 + 0.5, 0, 1);
    turned(yaw - side * (PI / 2 + lerp(0.7, -0.9, smooth(past))), 0.06, side * 0.12);
    fromHall(m, out.p.set(x + sin(yaw) * d + cos(yaw) * by * side, m.y + 1.62 * size + 0.12 * sin(s * 5 + k), z + cos(yaw) * d - sin(yaw) * by * side));
    out.s = 1.1;
    return true;
  }
  if (blow === 'lastbow') {
    // Round the edge of the floor, looking in; and they bow to him.
    const { r } = KIT.skills.lastbow;
    const a = yaw + (k / 6) * TAU + TAU / 12;
    const down = smooth(clamp((s + 0.1) / 0.3, 0, 1)) * (1 - smooth(ramp(0.66, 0.9, s)));
    turned(a + PI, 0.1 + 1 * down);
    fromHall(m, out.p.set(x + sin(a) * (r - 0.7), m.y + (1.5 - 0.62 * down) * size, z + cos(a) * (r - 0.7)));
    out.s = 1.2;
    return true;
  }
  return false;
}
/** Where a face is on him. */
function onHim(m, out) {
  placeOf(m.model.parts.head, m.model.root, _m).multiply(_n.makeTranslation(ONHIM[0] * U, ONHIM[1] * U, ONHIM[2] * U)).decompose(out.p, out.q, _w);
  out.s = 1;
}
const _on = { p: new Vector3(), q: new Quaternion(), s: 1 };
const _to = { p: new Vector3(), q: new Quaternion(), s: 1 };
const _else = { p: new Vector3(), q: new Quaternion(), s: 1 };
const goOver = (a, b, k) => { a.p.lerp(b.p, k); a.q.slerp(b.q, k); a.s = lerp(a.s, b.s, k); };
/** Where she stands, that he has out on the floor: before him, and looking at him. */
const PARTNER = { slot: 4, at: [0, 50.6, 21] };
function faces(m, dt, C, N) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const { own, u } = N;
  const calm = 1 - smooth(clamp(m.man?.up || 0, 0, 1));
  /* Whose he has on. */
  let wears = m.raging ? DEVIL : 0;
  if (N.blow === 'everymask' && N.s > -0.4 && N.s < 0.86) wears = TEAR;
  const tries = calm > 0.6 ? own[0] : 0;
  let [bare, inHand] = [false, null];
  if (tries > 0.7) {
    if (u > TRIES.off && u < TRIES.swaps) { bare = true; inHand = 0; } else if (u >= TRIES.swaps && u < TRIES.on) { bare = true; inHand = CAT; } else if (u >= TRIES.on && u < TRIES.again[1]) wears = CAT; else if (u >= TRIES.again[1] && u < TRIES.gone + 0.05) { bare = true; inHand = CAT; } else if (u >= TRIES.gone + 0.05 && u < TRIES.back) bare = true;
  }
  // His own goes where that came from.
  if (wears) B.slot[0] = B.slot[wears]; else if (inHand === CAT || (bare && inHand == null)) B.slot[0] = B.slot[CAT];
  /* As he goes round they do not. */
  const round = (B.seen ?? B.spin) - B.spin;
  B.seen = B.spin;
  MASKS.forEach((_, i) => {
    const o = p.masks[i];
    const K = B.at[i];
    if (round) { K.p.applyAxisAngle(Y, round); K.q.premultiply(_r.setFromAxisAngle(Y, round)); }
    const k = B.slot[i];
    const quick = N.s != null ? 0.2 : 0.42;
    B.worn[i] = clamp(B.worn[i] + (dt / quick) * (i === wears && !bare ? 1 : -1), 0, 1);
    if (inHand === i || (tries > 0.7 && (i === 0 || i === CAT) && (u - TRIES.on) ** 2 < 1e-3)) B.worn[i] = i === wears && !bare ? 1 : 0;
    /* Where it would be, if he had not got it on. */
    goesRound(m, k, T, ROUND.far + 9 * own[1] * holdsHer(u), _to);
    lookOn(m, k, T, N.wide, _else);
    goOver(_to, _else, 1 - calm);
    if (m.fighting) { const hurt = clamp(C.hk || 0, 0, 1); _to.p.x *= 1 + 0.5 * hurt; _to.p.y += 5 * U * hurt * sin(k * 2.2); }
    if (k === PARTNER.slot && own[1] > 0) {
      units(_else.p, ...PARTNER.at).y += 1.2 * U * stepOf(u).high - 5 * U * thanks(u);
      _else.q.setFromAxisAngle(Y, PI).multiply(_r.setFromAxisAngle(X, 0.06 + 0.5 * thanks(u)));
      _else.s = 1;
      goOver(_to, _else, smooth(clamp(own[1] * holdsHer(u) * 1.2, 0, 1)));
    }
    // It has some way to go, and takes the time for it.
    if (!K.set) { K.p.copy(_to.p); K.q.copy(_to.q); K.s = _to.s; K.set = true; } else if (inHand !== i) goOver(K, _to, soon(dt, N.s != null ? 26 : 9));
    if (K.had && inHand !== i) { K.p.copy(o.position); K.q.copy(o.quaternion); K.s = o.scale.x; K.hold = 0; K.had = false; }
    /* One that a blow has a use for is where that has it, and nowhere behind. */
    const lent = N.lent > 0 && isLent(m, k, N, K.lent) ? smooth(clamp(N.lent, 0, 1)) : 0;
    K.w = lent < K.w ? max(lent, K.w - dt / 0.3) : min(lent, K.w + dt / 0.1);
    _on.p.copy(K.p); _on.q.copy(K.q); _on.s = K.s;
    if (inHand === i) {
      // By the edge of it.
      K.hold = min(1, K.hold + dt / 0.22);
      placed(m, p.handL, _else.p, 0, 0, 0).add(units(_w, 3.4, -1.4, 0.6));
      _else.q.setFromAxisAngle(Y, 0.5).multiply(_r.setFromAxisAngle(Z, -0.2));
      _else.s = 1;
      goOver(_on, _else, smooth(K.hold));
      K.had = true;
    }
    if (K.w > 0) goOver(_on, K.lent, K.w);
    const on = smooth(B.worn[i]);
    if (on > 0) { onHim(m, _else); goOver(_on, _else, on); if (on === 1) { K.p.copy(_else.p); K.q.copy(_else.q); K.s = 1; } if (on < 1) _on.p.add(units(_w, (i ? -1 : 1) * 5 * sin(on * PI), 4 * sin(on * PI), 6 * sin(on * PI))); }
    o.position.copy(_on.p);
    o.quaternion.copy(_on.q);
    o.scale.setScalar(_on.s);
  });
  /* And the one that is out on the floor. */
  const w = own[1] > 0 && calm > 0.6 ? own[1] * holdsHer(u) : 0;
  const { partner } = p;
  partner.visible = w > 0.3;
  if (partner.visible) {
    const her = B.at[1 + PARTNER.slot];
    const gown = smooth(ramp(0.3, 0.95, w));
    partner.quaternion.copy(her.q);
    partner.position.copy(her.p).sub(_w.set(0, GUEST.face[1] * U, GUEST.face[2] * U).applyQuaternion(her.q));
    partner.scale.set(0.3 + 0.7 * gown, max(0.03, gown) * ((PARTNER.at[1] - 0.6) / GUEST.long), 0.3 + 0.7 * gown);
  }
  tapes(m, dt);
}

/** The ribbons: two to each, and each length of one comes after the last. */
const LONG = 4;
const TIED = [[-3.1, 0.9, -1.9], [3.1, 0.9, -1.9]];
function tapes(m, dt) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const yaw = (m.vyaw ?? m.yaw) + B.spin;
  const by = 1 / sizeOf(m);
  const [vx, vz] = [(m.avx || 0) * by * dt, (m.avz || 0) * by * dt];
  const [bx, bz] = [vx * cos(yaw) - vz * sin(yaw), vx * sin(yaw) + vz * cos(yaw)];
  const floorAt = groundOf(m) + 0.3 * U;
  const first = !B.tapes;
  B.tapes ||= MASKS.map(() => TIED.map(() => Array.from({ length: LONG + 1 }, () => new Vector3())));
  let i = 0;
  MASKS.forEach((_, n) => {
    const o = p.masks[n];
    const gone = B.worn[n] > 0.5;
    TIED.forEach((at, side) => {
      const list = B.tapes[n][side];
      list[0].set(at[0] * U, at[1] * U, at[2] * U).multiplyScalar(o.scale.x).applyQuaternion(o.quaternion).add(o.position);
      for (let k = 1; k <= LONG; k++, i++) {
        const q = list[k];
        if (first || q.distanceTo(list[k - 1]) > 1) q.copy(list[k - 1]).y -= RIBBON * U;
        // They hang as a thing hangs that weighs nothing.
        q.x -= bx;
        q.z -= bz;
        q.y -= 1.5 * dt;
        q.x += 1.3 * dt * sin(T * 2.3 - k * 1.5 + n * 2 + side);
        q.z += 1.1 * dt * cos(T * 1.9 - k * 1.3 + n + side * 2);
        _d.copy(q).sub(list[k - 1]);
        if (_d.lengthSq() < 1e-9) _d.set(0, -1, 0);
        q.copy(list[k - 1]).addScaledVector(_d.normalize(), RIBBON * U);
        q.y = max(q.y, floorAt);
        if (gone) { place(p.ribbons, i, AWAY); continue; }
        _q.setFromUnitVectors(DOWN, _d.copy(q).sub(list[k - 1]).normalize()).multiply(_r.setFromAxisAngle(Y, side ? 0.5 : -0.5));
        place(p.ribbons, i, _n.compose(list[k - 1], _q, _w.set(1 - 0.1 * k, 1, 1)));
      }
    });
  });
}

/* ------------------------------------------------------------ his feet, when he dances ------------------------------------------------------------ */

function dances(m, N) {
  const { parts: p, walk: W } = m.model;
  const B = bodyOf(m);
  B.spin = N.spin;
  let held = 0;
  const w = N.s == null ? N.own[1] : 0;
  const { t, p: at } = stepOf(N.u);
  if (w > 0.6 && t > 0 && t < 1) {
    /* Once round with her: a foot is where it was set down until it is its turn; and as it is lifted it goes to where he will be over it. */
    B.spin = -TAU * t;
    held = 1;
    const n = DANCES.steps;
    for (const i of [0, 1]) {
      const q = (at + i) / 2;
      const j = floor(q);
      const f = clamp((q - j) / 0.46, 0, 1);
      const round = (c) => -TAU * clamp((2 * c - i + 1) / n, 0, 1);
      const to = lerp(round(j - 1), round(j), smooth(f)) - B.spin;
      const s = i ? -m.model.fighter.side0 : m.model.fighter.side0;
      const wide = B0.leg[0] * 1.15 * s;
      // (From where it is at rest under him.)
      const [x, z] = [wide * cos(to), -wide * sin(to)];
      const up = sin(f * PI) * 2.6 * (j < 0 ? 0 : 1);
      poseFoot(m.model, i, (x - B0.leg[0] * s) * U, up * U, z * U, 0.5 * sin(f * PI));
      p[i ? 'footR' : 'footL'].quaternion.multiply(_q.setFromAxisAngle(Y, to));
    }
  }
  if (N.toes > 0) {
    /* On the toes of the one, and the other at his knee. */
    const k = smooth(clamp(N.toes, 0, 1));
    const s = m.model.fighter.side0;
    held = max(held, k > 0.3 ? 1 : 0);
    poseFoot(m.model, 0, -s * 1.6 * k * U, 2.6 * k * U, 0, 0.75 * k);
    poseFoot(m.model, 1, s * 0.6 * k * U, 13.4 * k * U, 1.5 * k * U, 1.1 * k);
  }
  W.soft = held ? 0 : 0.02;
  // His feet go round with him; and not with a blow.
  W.aside = B.spin !== 0;
  for (const L of W.legs) L.held = held;
}

/* ------------------------------------------------------------ what hangs on him ------------------------------------------------------------ */

/** A place `t` of the way down it goes back, out, or away from him. */
const CLOAK_BENDS = [
  (x, y, z, out) => { const t = clamp((12 - y) / 38, 0, 1); out[2] = -t * t * 24; },
  (x, y, z, out) => { out[1] = clamp((12 - y) / 38, 0, 1) ** 2 * 10; },
  (x, y, z, out) => { const t = clamp((12 - y) / 38, 0, 1); out[0] = t * t * 20; },
  (x, y, z, out) => { const t = clamp((12 - y) / 38, 0, 1); const r = Math.hypot(x, z) || 1; const k = t ** 1.5 * 15; out[0] = (x / r) * k; out[2] = (z / r) * k; out[1] = t * t * 7; },
  ...rippling((x, y, z, out) => { const t = clamp((12 - y) / 38, 0, 1); const r = Math.hypot(x, z) || 1; out[0] = (x / r) * 1.5 * t; out[2] = (z / r) * 1.5 * t; return t * 6.4 + Math.atan2(x, -z) * 1.4; }),
];
const TAIL_BENDS = [
  (x, y, z, out) => { const t = clamp(-y / TAIL.long, 0, 1); out[2] = -t * t * 9; out[1] = t * t * 3; },
  ...rippling((x, y, z, out) => { const t = clamp(-y / TAIL.long, 0, 1); out[2] = 1.2 * t; return t * 4.4 + x * 0.3; }),
];
function hangs(m, dt, C, N) {
  const { parts: p } = m.model;
  const B = bodyOf(m);
  const T = clock(m);
  const [fb, lr] = drift(m, C, T);
  const { sp } = m.fighting;
  const S = (k, to, stiff, damp) => after(B.on, k, to, stiff, damp, dt);
  const spins = dt > 0 ? clamp(abs(N.spin - (B.spun ?? N.spin)) / dt / 14, 0, 1.4) : 0;
  B.spun = N.spin;
  const turns = clamp(-(m.yawRate || 0) * 0.1, -0.5, 0.5);
  const lean = sp.lean + sp.tip;
  /* The cloak: straight down, whichever way his back is bent; behind him as he goes; and out, as he goes round. */
  const back = S('back', clamp(0.06 + 0.5 * fb - 0.86 * lean + 0.3 * max(0, N.flare), -1, 1.4), 38, 5.2);
  const side = S('side', turns * 1.4 + 0.5 * lr - 0.7 * sp.roll, 38, 5);
  const out = S('out', clamp(0.75 * N.flare + spins, -0.4, 1.7), 60, 6.4);
  for (const o of p.cloaking) { o.morphTargetInfluences[0] = back; o.morphTargetInfluences[1] = min(2, back * back + side * side + 2.4 * max(0, sp.crouch - 0.08)); o.morphTargetInfluences[2] = side; o.morphTargetInfluences[3] = out; ripple(o, 4, 0.35 + 0.7 * C.pace + 0.5 * max(0, out), T * 1.7 + C.a); }
  /* The tails of his coat: never through his legs. */
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    const o = p[`tail${k}`];
    const e = p[`leg${k}`].rotation.x;
    const legs = max(0, e);
    const rest = 0.1 + 0.4 * fb + 0.7 * max(0, N.flare) + 0.7 * spins + 0.5 * max(0, lean - 0.1) + 2.2 * max(0, sp.crouch - 0.08);
    const x = S(`tail${k}`, clamp(max(rest, legs * 0.94 + 0.06), -0.1, 1.5), 70, 7.4);
    o.rotation.set(max(x, legs * 0.9 + 0.04, 2.1 * (sp.crouch - 0.08)), 0, s * (0.05 + 0.24 * max(0, out)) + S(`wag${k}`, 0.7 * lr + turns * 0.4, 50, 5), 'YXZ');
    for (const q of p[`tailing${k}`]) { q.morphTargetInfluences[0] = S(`curl${k}`, clamp(0.12 + 0.7 * fb + 0.7 * spins + 0.4 * N.flare - 0.3 * max(0, lean), -0.5, 1.3), 30, 4.6); ripple(q, 1, 0.3 + 0.6 * C.pace, T * 1.9 + s + C.a); }
  }
  /* What is tied behind; and his feathers. */
  p.queue.rotation.set(clamp(S('queue', 0.12 + 0.5 * fb - 0.5 * (lean + sp.hx) + 0.6 * spins, 60, 5), -0.2, 1.3), 0, S('queued', 0.8 * lr - 0.4 * sp.hz, 60, 5));
  p.plumes.rotation.set(S('plumes', -0.3 * fb - 0.12 * C.pace + 0.05 * sin(T * 1.7) - 0.2 * spins, 90, 5.4), 0, S('plumed', -0.7 * lr + 0.04 * sin(T * 1.3), 90, 5.4));
}
function shines(m, dt, N) {
  const B = bodyOf(m);
  const T = clock(m);
  B.lit = lerp(B.lit, 0.86 + 0.14 * sin(T * 2.1) ** 2 + (m.raging ? 0.36 : 0) + (N.s != null ? 0.2 : 0), soon(dt, 10));
  m.model.fire.color.setRGB(min(1.5, B.lit), min(1.2, B.lit * B.lit * 0.9), min(1.2, B.lit * B.lit * 0.9));
}

/** Everything of his that is not a man's, this frame. */
function his(m, dt, C, N) {
  dances(m, N);
  wields(m, dt, C, N);
  hands(m, N);
  hangs(m, dt, C, N);
  faces(m, dt, C, N);
  shines(m, dt, N);
}

/* ------------------------------------------------------------ and his last ------------------------------------------------------------ */

/** He has himself in hand; stands his blade in the floor; his hat, on that; he bows, and his face does not; and goes down, what there is of him; they go round, and lie down. */
export const DONE = { salutes: [0.24, 0.56], stands: [0.72, 1.02], doffs: [1.28, 1.42], hung: [1.5, 1.78], bows: [1.8, 2.22], parts: 2.06, falls: [2.34, 2.72], round: [2.3, 4.3], lies: [3.2, 4.3], gone: 4.9 };
const PLANTS = stance({ lean: 0.1, twist: -0.1, turn: -0.06, crouch: 0.04, rx: 1.4, ry: 0.9, rz: 1.5, rb: PI / 2, ra: 0, rr: 0, lx: -1.3, ly: 0.4, lz: 0.2, sp: -0.4, sy: -2, z0: -0.05, z1: 0.06, hx: 0.12 }, UP);
const STANDS = stance({ lean: -0.02, twist: 0, turn: 0, crouch: 0, x0: 0, z0: 0, x1: 0, z1: 0, hx: 0.04 }, PLANTS);
/** Where it stands in the floor, and how its hat is on it. */
const STOOD = { at: [17.4, 36.4, 7] };
export function letsGo(m, dt, u) {
  const { parts: p, root, fighter: F } = m.model;
  const B = bodyOf(m);
  root.position.set(0, 0, 0);
  // (If it found him half round, he finishes.)
  root.rotation.set(0, (B.left ??= B.spin - TAU * Math.round(B.spin / TAU)) * (1 - smooth(ramp(0, 0.4, u))), 0);
  m.avx = m.avz = m.yawRate = 0;
  if (m.model.walk) { m.model.walk.drop = 0; for (const L of m.model.walk.legs) L.held = 0; }
  let pose = mix(STRUCK, SALUTES, smooth(ramp(...DONE.salutes, u)));
  pose = mix(pose, PLANTS, smooth(ramp(...DONE.stands, u)));
  pose = mix(pose, STANDS, smooth(ramp(DONE.stands[1], DONE.doffs[0], u)));
  pose = mix(pose, BOWED, smooth(ramp(...DONE.bows, u)));
  const C = poseFighter(m, dt, pose, { t: clock(m) + u, hk: 0, look: 0, rate: 18, calm: 0, breaths: 0.9 });
  C.hk = 0;
  C.pace = 0;
  const N = { ...REST, s: null, blow: null, own: NONE, u: 0, drawn: 1 - smooth(ramp(0.5, 0.9, u)) };
  B.spin = 0;
  const T = clock(m) + u;
  p.partner.visible = p.watch.visible = false;
  for (const o of p.silk) o.visible = u < DONE.falls[0] + 0.1;
  for (const o of p.fob) o.visible = false;
  wields(m, dt, C, N);
  /* Into the floor with it; and it is left to ring. */
  const { rapier } = p;
  const s = smooth(ramp(...DONE.stands, u));
  if (s > 0) {
    units(_a, STOOD.at[0], STOOD.at[1] + 9 * (1 - ramp(0.8, 1, (u - DONE.stands[0]) / (DONE.stands[1] - DONE.stands[0]))), STOOD.at[2]);
    rapier.position.lerp(_a, s);
    rapier.quaternion.slerp(_t.setFromAxisAngle(X, PI - 0.05), s);
    const since = u - DONE.stands[1];
    const rings = since > 0 ? 0.2 * exp(-3 * since) * sin(since * 50) : 0;
    p.steel.forEach((o) => o.rotation.set(rings + 0.02, 0, 0));
  }
  /* His right hand: on that; up for his hat; and that on it; and out to the side. */
  const [hat, hung] = [smooth(ramp(DONE.stands[1] + 0.04, DONE.doffs[0], u)), smooth(ramp(...DONE.hung, u))];
  grasps(m, 'R', rapier, 1 - hat, 0.5);
  placed(m, p.head, _b, 6.4 * U, (HAT[1] + 1) * U, 1.2 * U);
  units(_c, STOOD.at[0] + 5.4, STOOD.at[1] + 6.4, STOOD.at[2] + 2);
  const off = smooth(ramp(DONE.doffs[0] + 0.06, DONE.hung[0], u));
  _p.copy(_b).lerp(units(_w, 19, 51, 9), off).lerp(_c, hung);
  const lets = smooth(ramp(DONE.hung[1], DONE.hung[1] + 0.12, u));
  if (hat > 0) {
    const { sp } = m.fighting;
    _v.set(F.at.x, F.at.y - sp.crouch * F.H, F.at.z).add(units(_w, sp.rx * 10, sp.ry * 10, sp.rz * 10));
    armTo(m, 'R', LIMB, _d.copy(_p).lerp(_v, lets), _w.set(1, -0.4, -0.2), hat);
    closeOn(m, 'R', _w.set(0, 0.2, 1), hat);
  }
  const g = smooth(ramp(DONE.doffs[0] + 0.05, DONE.doffs[0] + 0.08, u));
  if (g > 0) {
    if (p.hat.parent !== root) root.attach(p.hat);
    const tip = off * (1 - hung);
    _q.setFromAxisAngle(Z, -0.7 * tip).multiply(_r.setFromAxisAngle(X, 0.3 * tip));
    const swung = u > DONE.hung[1] ? 0.12 * exp(-4 * (u - DONE.hung[1])) * sin((u - DONE.hung[1]) * 14) : 0;
    p.hat.quaternion.copy(_q).multiply(_r.setFromAxisAngle(Z, swung + 0.1 * hung)).multiply(_r.setFromAxisAngle(Y, 0.3 * hung));
    if (u < DONE.hung[1]) p.hat.position.copy(_p).sub(units(_a, 6.2, 0.4, 1.2).applyQuaternion(p.hat.quaternion));
    else units(p.hat.position, STOOD.at[0], STOOD.at[1] + 5.4, STOOD.at[2]);
  }
  grasps(m, 'L', p.dagger, 1, 0.8);
  /* And there is nobody in it. */
  const k = smooth(ramp(...DONE.falls, u)) ** 1.6;
  N.flare = 1.5 * k;
  hangs(m, dt, C, N);
  if (k > 0) {
    const { hip } = p;
    hip.scale.set(1 + 0.1 * k, lerp(1, 0.26, k), 1 + 0.1 * k);
    // It comes down as fast as what is under it does.
    hip.position.y = lerp(hip.position.y, 4.4 * U, k);
    // There is as much in his sleeves, and in his breeches.
    for (const [q, s] of [['L', -1], ['R', 1]]) {
      p[`arm${q}`].quaternion.slerp(_t.setFromAxisAngle(Z, s * 1.35), k);
      p[`elbow${q}`].quaternion.slerp(_t.setFromAxisAngle(X, -0.7), k);
      p[`leg${q}`].quaternion.slerp(_t.setFromAxisAngle(Y, s * 0.5).multiply(_r.setFromAxisAngle(X, -1.5)), k);
      p[`knee${q}`].quaternion.slerp(_t.setFromAxisAngle(X, 1.1 + 0.8 * (s > 0 ? 1 : 0)), k);
    }
  } else p.hip.scale.setScalar(1);
  // What was at his hip lies on him.
  if (k > 0) { placeOf(p.hip, root, _m).multiply(_n.compose(units(_a, ...SHEATH.at), SHEATHED, ONE)).decompose(p.dagger.position, p.dagger.quaternion, _w); p.dagger.position.y = max(p.dagger.position.y, 1.4 * U); p.dagger.quaternion.slerp(_t.setFromAxisAngle(Z, PI / 2).multiply(_r.setFromAxisAngle(Y, PI / 2)), k); p.dagger.visible = true; }
  /* All seven of them, round it, slower and lower; and one after another they are on the floor. */
  const parts_ = smooth(ramp(DONE.parts, DONE.parts + 0.5, u));
  const gone = B.fell ||= { from: p.masks.map((o) => ({ p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.x })), wears: B.worn.findIndex((v) => v > 0.5) };
  const on = max(0, gone.wears);
  const spun = 2.6 * (1 - (1 - clamp(u / DONE.lies[1], 0, 1)) ** 2);
  MASKS.forEach((_, i) => {
    const o = p.masks[i];
    const last = i === on ? 6 : [...MASKS.keys()].filter((q) => q !== on).indexOf(i);
    const a = (last / 7) * TAU + spun;
    const f = clamp((u - lerp(DONE.lies[0], DONE.lies[1] - 0.34, last / 6)) / 0.34, 0, 1);
    const fell = f * f;
    const far = 15.5 + 11 * (1 - smooth(ramp(DONE.round[0], DONE.lies[0], u)));
    units(_to.p, STOOD.at[0] * smooth(ramp(1.7, 2.7, u)) + sin(a) * far, lerp(44 - 14 * ramp(1, 3.2, u) + 1.2 * sin(u * 4 + i * 2), 3.4, fell), STOOD.at[2] * smooth(ramp(1.7, 2.7, u)) + cos(a) * far);
    // Face up; and it rocks once.
    const rock = f >= 1 ? 0.16 * exp(-5 * (u - lerp(DONE.lies[0], DONE.lies[1] - 0.34, last / 6) - 0.34)) * sin((u - DONE.lies[0]) * 22) : 0;
    _to.q.setFromAxisAngle(Y, a).multiply(_r.setFromAxisAngle(X, 0.12 - (PI / 2 + 0.12) * fell + rock));
    _to.s = 0.94;
    const K = B.at[i];
    if (i === on && u < DONE.parts) { onHim(m, _on); K.p.copy(_on.p); K.q.copy(_on.q); K.s = 1; B.worn[i] = 1; } else {
      if (i === on) B.worn[i] = 0;
      const w = i === on ? parts_ : smooth(ramp(0.1, 1, u));
      const F0 = i === on ? (gone.left ||= { p: K.p.clone(), q: K.q.clone(), s: K.s }) : gone.from[i];
      K.p.copy(F0.p).lerp(_to.p, w);
      K.q.copy(F0.q).slerp(_to.q, w);
      K.s = lerp(F0.s, _to.s, w);
    }
    o.position.copy(K.p);
    o.quaternion.copy(K.q);
    o.scale.setScalar(K.s);
  });
  tapes(m, dt);
  shines(m, dt, N);
  // The music stops.
  m.model.fire.color.multiplyScalar(1 - 0.94 * ramp(3.6, 4.4, u));
}

/* ------------------------------------------------------------ putting him together ------------------------------------------------------------ */

/** Each foot, as it is set down. */
function tread(m, L) { m.game?.fx?.dust?.(L.x, L.y, L.z, 1, 0.7, 0x6a5a60); }
const LOOK = {
  unit: U, bones: B0, burns: true, fists: true, kind: VEY_KIND, gait: { stride: 0.98, lift: 0.1, swing: 0.5, wide: 0.006, round: 0.7 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.hip.rotation.order = 'YXZ';
    p.silk = meshesOf(p.head);
    hang(p.head, [0, 0, 0], 'wig');
    p.queue = hang(p.head, QUEUE, 'queue');
    p.hat = hang(p.head, HAT, 'hat');
    p.plumes = hang(p.hat, PLUMES, 'plumes');
    p.cloak = hang(p.body, [0, 0, 0], 'cloak');
    p.cloaking = meshesOf(p.cloak).map((o) => bendy(o, U, CLOAK_BENDS));
    for (const [k, s] of [['L', -1], ['R', 1]]) { p[`tail${k}`] = hang(p.hip, [TAIL.at[0] * s, TAIL.at[1], TAIL.at[2]], `tail${k}`); p[`tailing${k}`] = meshesOf(p[`tail${k}`]).map((o) => bendy(o, U, TAIL_BENDS)); }
    p.rapier = hang(root, [11, HIP, 6], 'hilt');
    p.steel = [];
    RAPIER.bends.forEach((y, i) => p.steel.push(hang(i ? p.steel[i - 1] : p.rapier, [0, y - (i ? RAPIER.bends[i - 1] : 0), 0], `steel${i}`)));
    p.dagger = hang(root, [-5, HIP, 2], 'dagger');
    p.masks = MASKS.map((id) => hang(root, [0, HIP + 20, 0], id));
    p.watch = hang(root, [0, HIP, 0], 'watch');
    p.partner = hang(root, [0, HIP + 20, 20], 'guest');
    p.watch.visible = p.partner.visible = false;
  },
};
function meshesOf(o) { const out = []; o.traverse((q) => q.isMesh && out.push(q)); return out; }
export function buildVey() {
  const form = veyForm();
  const model = buildMan(form, LOOK);
  const { parts: p, root } = model;
  model.fire.toneMapped = false;
  model.walk.busy = /wind|flourish|compliment|waltz|everymask|lastbow|recover|stagger/;
  model.walk.tread = tread;
  p.strikers = [{ node: p.rapier, kind: 'blade' }];
  p.swords = [p.rapier, p.dagger];
  p.bust = p.head;
  p.ribbons = many(root, form, 'ribbon', model.mat, model.fire, MASKS.length * TIED.length * LONG);
  p.fob = many(root, form, 'fob', model.mat, model.fire, LINKED);
  for (let i = 0; i < LINKED; i++) place(p.fob, i, AWAY);
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
export const spinOf = (m) => bodyOf(m).spin;
