import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { specialKeys } from '../bossSpecials.js';
import { clock } from '../elfRig.js';
import { hangCloth, poseFighter } from '../fighterMoves.js';
import { placed } from '../handTo.js';
import { buildMan, poseMan, stance } from '../man.js';
import { monsterEvents } from '../monsterDice.js';
import { mix } from '../tornBlock.js';
import { armTo, bladeTo, closeOn, turnedAs, wayTo } from './bladeArms.js';
import { along } from './fighterBody.js';
import { letFall } from './letFall.js';
import { END_ROWS } from './specials/unfinished.js';
import { AUTHOR_BONES as B0, AUTHOR_U as U, QUILL, WICK_AT, unfinishedForm } from './unfinishedForm.js';

/**
 * How the Unfinished Author goes about it (their body is src/entities/grand/unfinishedForm.js; what they do to the hall is src/entities/grand/bosses/unfinished.js).
 *
 * Everything that they do is done with the quill, and it is all something that is done to a page: a thing is underlined, or it is struck out, or the whole of it is wiped and
 * begun again. Where the quill is and which way it points is worked out first, and the hand goes to it. The other arm is only drawn, and there is nothing at the end of it but a
 * note; they use it all the same, when they forget.
 *
 * Left alone they write a line in the air, and read it, and strike it out; go to the ink; or have another try at the hand. Struck down, they let go of the quill, and it
 * stays where it is. What was only drawn is rubbed out; what was there goes down into a heap of paper; and then the quill puts in the full stop.
 */
const { abs, cos, max, min, PI, sin } = Math;
const TAU = PI * 2;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how they stand ------------------------------------------------------------ */

/** Leaning over you, as people do over a page. */
const CALM = stance({ lean: 0.2, twist: 0.06, crouch: 0.05, x0: -0.02, z0: 0.02, x1: 0.02, z1: -0.06, hx: 0.16, hz: 0.06 });
const UP = stance({ lean: 0.28, twist: -0.12, turn: -0.06, crouch: 0.08, z0: 0.14, z1: -0.14, hx: 0.02, hz: 0 }, CALM);
const STRUCK = stance({ lean: -0.16, twist: 0.3, turn: 0.1, crouch: 0.08, z0: 0.06, z1: -0.34, hx: -0.34, hz: -0.24 }, UP);

/** Up over it with the quill; and right down to the paper, and along. */
const OVER = stance({ lean: -0.14, twist: 0.34, turn: 0.1, crouch: -0.02, z0: 0.22, z1: -0.2, hx: 0.3, hz: 0.1 }, UP);
const BENDS = (q) => stance({ lean: 0.72, twist: -0.34 * q, turn: -0.1 * q, crouch: 0.24, fwd: 0.05, z0: 0.42, z1: -0.3, hx: -0.34, hz: -0.1 * q }, UP);
/** Right back with it at their shoulder; and behind it, all the way out. */
const COUCHED = stance({ lean: -0.06, twist: 0.8, turn: 0.34, crouch: 0.16, fwd: -0.12, z0: 0.24, z1: -0.34, hx: 0.06, hy: -0.5 }, UP);
const THRUSTS = stance({ lean: 0.5, twist: -0.5, turn: -0.24, crouch: 0.24, fwd: 0.22, z0: 0.62, z1: -0.46, hx: -0.34, hy: 0.3 }, UP);
/** Wound up to the left of it; and a line through the lot. */
const WINDS = stance({ lean: 0.16, twist: -0.86, turn: -0.3, crouch: 0.14, z0: 0.1, z1: -0.16, hx: 0.1, hy: 0.6 }, UP);
const SLASHES = stance({ lean: 0.24, twist: 0.7, turn: 0.26, crouch: 0.14, z0: 0.34, z1: -0.24, hx: -0.04, hy: -0.3 }, UP);
/** It is no good. It is none of it any good. */
const SCRIBES = (q) => stance({ lean: 0.06, twist: 0.16 * q, turn: 0, crouch: 0.02, x0: -0.03, x1: 0.03, z0: 0.08, z1: -0.1, hx: -0.44, hz: 0.1 * q }, UP);
const DESPAIRS = stance({ lean: 0.44, twist: 0, turn: 0, crouch: 0.22, z0: 0.18, z1: -0.2, hx: 0.5, hz: 0 }, UP);
/** The feather of it along the floor, and round. */
const STOOPS = stance({ lean: 0.2, twist: 0.5, turn: 0.2, crouch: 0.16, x0: -0.06, x1: 0.06, z0: 0.06, z1: -0.1, hx: 0.16, hz: 0.1 }, UP);
const WIPES = stance({ lean: 0.24, twist: 0, turn: 0, crouch: 0.14, x0: -0.06, x1: 0.06, z0: 0.06, z1: -0.1, hx: 0.06, hz: 0.1 }, UP);
/** Everything they have left, on the point of it. */
const LAST = stance({ lean: -0.24, twist: 0.1, turn: 0, crouch: -0.05, x0: -0.05, x1: 0.05, z0: 0.06, z1: -0.1, hx: -0.3, hz: 0 }, UP);
const STOPS = stance({ lean: 0.62, twist: 0, turn: 0, crouch: 0.34, x0: -0.06, x1: 0.06, z0: 0.3, z1: -0.24, hx: 0.3, hz: 0 }, UP);

/**
 * Where their hands are. `a` round to its own side from straight ahead and `e` up, `r` how far of the whole reach, `o` how high the elbow is; for the one that is there, which way
 * the quill points as well: `y` round to that side and `p` up, `c` how far it is rolled. And `lit`: the candle; `wet`: how much is running off the point; `dark`: how hard the pencil is pressed.
 */
const hand = (k, o) => Object.fromEntries(Object.entries(o).map(([q, v]) => [k + q, v]));
const has = (r, l, more) => ({ ...hand('R', r), ...hand('L', l), ...more });
const ALONE = { lit: 1, wet: 0 };
/** As a stick, with the point of it on the floor; and the other as if there were something to it. */
const EASY = { ...has({ a: 0.84, e: -0.72, r: 0.9, y: 0.6, p: -1.36, c: 0, o: 0 }, { a: 0.5, e: -0.7, r: 0.84, o: 0 }), ...ALONE };
const GUARD = { ...has({ a: 0.7, e: -0.3, r: 0.8, y: -0.1, p: 0.24, c: 0.3, o: 0.2 }, { a: 0.34, e: -0.26, r: 0.8, o: 0.1 }), ...ALONE };
const RUNS = { ...has({ a: 1.3, e: -0.56, r: 0.86, y: 0.2, p: 0.2, c: 0.5, o: 0 }, { a: 1.2, e: -0.7, r: 0.94, o: 0 }) };
const JARRED = { ...has({ a: 1.3, e: 0.2, r: 0.9, y: 0.9, p: 1, c: 0, o: 0.3 }, { a: 1.1, e: 0.3, r: 0.9, o: 0.2 }), lit: 0.4 };

const ALOFT = { a: 0.74, e: 0.86, r: 0.96, y: -0.1, p: 0.9, c: 0, o: 0.4 };
const DRAWS = (a, r = 1) => ({ a, e: -0.62, r, y: a * 1.15 - 0.1, p: -0.72, c: 1.2, o: 0.5 });
const AT_EAR = { a: 1.9, e: 0.1, r: 0.66, y: 0, p: -0.05, c: 1.57, o: 0.4 };
const RUN_IN = { a: 0.04, e: 0.02, r: 1, y: -0.04, p: -0.14, c: 1.57, o: 0.3 };
const ACROSS = { a: -0.7, e: 0.16, r: 0.72, y: -1.5, p: 0.3, c: 1.2, o: 0.5 };
const STRUCK_OUT = { a: 1.3, e: 0.06, r: 1, y: 1.5, p: 0.06, c: 1.4, o: 0.2 };
const AIR = (q) => ({ a: 0.5 + 0.16 * q, e: 0.9, r: 0.92 + 0.06 * q, y: 0.5 * q, p: 1.16, c: 0, o: 0.4 });
const DUSTS = { a: 1.36, e: -0.36, r: 0.98, y: 1.36 + PI, p: 1, c: 0.6, o: 0.2 };
const PLANTS = { a: -0.1, e: -0.44, r: 0.9, y: 0, p: -1.34, c: 0, o: 0.5 };

export const MOVES = {
  underline: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.5, OVER, 'out'], [-0.2, OVER], [-0.04, BENDS(-0.8), 'in'], [0.14, BENDS(1), 'out'], [0.24, BENDS(0.9)], [0.36, BENDS(-0.7), 'io'], [0.5, BENDS(-0.7)], [1.05, null]],
    more: [
      [-1.2, null], [-0.5, { ...has(ALOFT, { a: 0.3, e: 0.1, r: 0.8, o: 0.2 }), lit: 1.4 }, 'out'], [-0.2, { ...has({ ...ALOFT, a: 0.9 }, { a: 0.3, e: 0.1, r: 0.8, o: 0.2 }), wet: 1, lit: 1.6 }], [-0.04, { ...hand('R', DRAWS(0.66)), wet: 2, lit: 1.8 }, 'in'],
      [0.14, { ...hand('R', DRAWS(-0.5)), wet: 2 }, 'out'], [0.22, { ...hand('R', DRAWS(-0.46, 0.84)), wet: 1 }], [0.36, { ...hand('R', DRAWS(0.56, 0.86)), wet: 1 }, 'io'], [0.5, hand('R', DRAWS(0.6, 0.86))], [1.05, null],
    ],
  },
  quillthrust: {
    wind: 1.1,
    rows: [[-1.1, null], [-0.5, COUCHED], [-0.1, COUCHED], [0, THRUSTS, 'in'], [0.34, THRUSTS], [0.9, null]],
    more: [[-1.1, null], [-0.5, { ...has(AT_EAR, { a: -0.1, e: 0.06, r: 0.98, o: 0.2 }), lit: 1.4 }], [-0.1, { ...has({ ...AT_EAR, r: 0.74, a: 2.1 }, { a: -0.1, e: 0.06, r: 0.98, o: 0.2 }), wet: 1, lit: 1.7 }], [0, { ...has(RUN_IN, { a: 1.4, e: -0.3, r: 0.9, o: 0 }), wet: 2, lit: 2 }, 'in'], [0.34, { ...has(RUN_IN, { a: 1.5, e: -0.3, r: 0.9, o: 0 }), wet: 1 }], [0.9, null]],
  },
  strikeout: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.56, WINDS], [-0.12, WINDS], [0.02, SLASHES, 'in'], [0.3, SLASHES], [1, null]],
    more: [[-1.2, null], [-0.56, { ...has(ACROSS, { a: 1, e: -0.5, r: 0.8, o: 0 }), lit: 1.4 }], [-0.12, { ...has({ ...ACROSS, a: -0.8, e: 0.24 }, { a: 1.1, e: -0.5, r: 0.8, o: 0 }), wet: 1, lit: 1.7 }], [-0.03, { ...hand('R', { a: 0, e: 0.02, r: 1, y: 0, p: -0.1, c: 1.4, o: 0.3 }), wet: 2 }, 'in'], [0.08, { ...has(STRUCK_OUT, { a: 0.5, e: -0.2, r: 0.9, o: 0 }), wet: 2 }, 'out'], [0.3, { ...has(STRUCK_OUT, { a: 0.5, e: -0.2, r: 0.9, o: 0 }) }], [1, null]],
  },
  crumple: {
    wind: 1.5,
    rows: [[-1.5, null], [-1.1, SCRIBES(1)], [-0.86, SCRIBES(-1)], [-0.62, SCRIBES(1)], [-0.38, SCRIBES(-1)], [-0.16, SCRIBES(0.4)], [0, DESPAIRS, 'in'], [0.46, DESPAIRS], [1.1, null]],
    more: [[-1.5, null], ...[1, -1, 1, -1, 1].map((q, i) => [-1.1 + 0.22 * i, { ...has(AIR(q), { a: 0.5, e: 0.5 + 0.12 * i, r: 0.9, o: 0.3 }), wet: 0.6, lit: 1.2 + 0.16 * i }]), [0, { ...has({ a: 1.1, e: -0.3, r: 0.86, y: 0.8, p: -0.7, c: 0, o: 0.2 }, { a: -0.2, e: -0.2, r: 0.6, o: 0.4 }), lit: 2 }, 'in'], [0.46, { ...has({ a: 1.1, e: -0.34, r: 0.86, y: 0.8, p: -0.8, c: 0, o: 0.2 }, { a: -0.3, e: -0.1, r: 0.56, o: 0.4 }), lit: 0.6 }], [1.1, null]],
  },
  blankpage: {
    wind: 1.45, turns: [[-1.45, 0], [-0.5, 0.9], [-0.14, 1], [0, 0.4], [0.72, -TAU]],
    rows: [[-1.45, null], [-0.7, STOOPS], [-0.1, STOOPS], [0.04, WIPES], [0.66, WIPES], [1.3, null]],
    more: [[-1.45, null], [-0.94, { ...has({ ...ALOFT, p: 1.5 }, { a: 1, e: -0.4, r: 0.9, o: 0 }) }], [-0.6, { ...has({ ...DUSTS, a: 1.5 }, { a: 1.2, e: -0.2, r: 0.96, o: 0 }), lit: 1.3 }], [0, { ...has(DUSTS, { a: 1.4, e: 0, r: 1, o: 0.2 }), lit: 1.8 }], [0.66, { ...has({ ...DUSTS, e: -0.3 }, { a: 1.4, e: 0, r: 1, o: 0.2 }), lit: 1.6 }], [0.96, { ...has({ ...ALOFT, p: 1.5, e: 0.3 }, { a: 1, e: -0.5, r: 0.9, o: 0 }) }], [1.3, null]],
  },
};
/** The End: they write it all out, the four lines; go through them, this way and then that; and put in the full stop. */
const SWIPE = [0.1, 0.4, 0.7, 1];
Object.assign(END_ROWS, {
  rows: [[-1.4, null], ...[1, -1, 1, -1].map((q, i) => [-1.1 + 0.28 * i, BENDS(q * 0.6)]), [-0.04, WINDS, 'io'], ...SWIPE.map((t, i) => [t, i % 2 ? WINDS : SLASHES, 'in']), [1.3, LAST, 'out'], [1.6, LAST], [1.75, STOPS, 'in'], [2.2, STOPS], [2.9, null]],
  more: [
    [-1.4, null], ...[1, -1, 1, -1].map((q, i) => [-1.1 + 0.28 * i, { ...has(DRAWS(0.5 * q, 0.9), { a: 0.9, e: -0.4, r: 0.9, o: 0 }), wet: 1, lit: 1.2 + 0.2 * i }]), [-0.04, { ...has(ACROSS, { a: 1.1, e: -0.5, r: 0.8, o: 0 }), wet: 1, lit: 2 }, 'io'],
    ...SWIPE.map((t, i) => [t, { ...has(i % 2 ? { ...ACROSS, r: 0.9, e: -0.1 } : { ...STRUCK_OUT, e: -0.06 }, { a: 1.1, e: -0.5, r: 0.8, o: 0 }), wet: 2, lit: 2 }, 'in']),
    [1.3, { ...has({ a: 0.2, e: 1.16, r: 0.98, y: 0, p: -1.2, c: 0, o: 0.6 }, { a: 0.1, e: 1.1, r: 0.98, o: 0.5 }), wet: 1, lit: 2.4 }, 'out'], [1.6, { ...has({ a: 0.2, e: 1.24, r: 1, y: 0, p: -1.3, c: 0, o: 0.6 }, { a: 0.1, e: 1.2, r: 1, o: 0.5 }), wet: 2, lit: 2.8 }],
    [1.75, { ...has(PLANTS, { a: 0.2, e: -0.4, r: 0.8, o: 0.2 }), wet: 2, lit: 1 }, 'in'], [2.2, { ...has(PLANTS, { a: 0.2, e: -0.4, r: 0.8, o: 0.2 }), lit: 0.6 }], [2.9, null],
  ],
});

/* ------------------------------------------------------------ what they get up to ------------------------------------------------------------ */

const writes = within(0.06, 0.16, 0.84, 0.94);
const dips = within(0.08, 0.24, 0.7, 0.86);
const tries = within(0.06, 0.2, 0.74, 0.86);
/** Where the ink is: at their right hand, a step off, in units. */
const WELL_AT = [19, 0, 0];
export const UNFINISHED_KIND = {
  calm: CALM, up: UP, run: { lean: 0.36, crouch: 0.05 },
  habits: [
    // So: and no. And through it.
    ({ into: u }) => { const k = writes(u); return { lean: 0.2 - 0.12 * k, hx: 0.16 - 0.3 * k, hy: k * lerp(-0.24, 0.3, ramp(0.16, 0.5, u)) * (u < 0.56 ? 1 : 0.2), hz: 0.06 + 0.24 * k * ramp(0.5, 0.56, u) * (1 - ramp(0.64, 0.7, u)) }; },
    ({ into: u }) => { const k = dips(u); return { twist: 0.06 + 0.3 * k, lean: 0.2 + 0.1 * k, hy: 0.4 * k, hx: 0.16 + 0.1 * k }; },
    ({ into: u }) => { const k = tries(u); const no = ramp(0.6, 0.64, u) * (1 - ramp(0.8, 0.86, u)); return { lean: 0.2 + 0.06 * k, hx: 0.16 + 0.14 * k, hy: -0.5 * k + 0.24 * no * sin(u * 60), twist: 0.06 - 0.2 * k }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: O.rows.at(-1)[0], back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 0.5, every: 9, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const u = C.into ?? 0;
    const T = clock(m);
    const O = s != null ? MOVES[blow] : null;
    const rest = blend(EASY, GUARD, m.man?.up || 0);
    toward(rest, RUNS, smooth(clamp(C.pace * (0.3 + C.run), 0, 1)));
    const cast = m.special && !m.special.broken ? specialKeys(m, END_ROWS.more) : null;
    const want = O ? along(O.more, rest, s, wind, O.wind) : cast ? blend({ ...rest, ...cast[0] }, { ...rest, ...cast[1] }, cast[2]) : rest;
    const busy = O || cast;
    B.spin = O?.turns && s < O.turns.at(-1)[0] ? along(O.turns.map(([at, v]) => [at, { v }]), { v: 0 }, s, wind, O.wind).v : 0;
    B.writes = B.drawing = 0;
    if (!busy) {
      toward(want, JARRED, smooth(clamp(C.hk || 0, 0, 1)));
      const [w, d, t] = UNFINISHED_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
      if (w > 0.002) {
        const along1 = ramp(0.16, 0.5, u), through = ramp(0.7, 0.76, u);
        const at = u < 0.6 ? lerp(-0.3, 0.6, along1) : lerp(0.6, -0.4, through);
        const jots = u > 0.16 && u < 0.5 ? 0.05 * sin(u * 150) : 0;
        B.writes = (along1 > 0 && along1 < 1) || (through > 0 && through < 1) ? w : 0;
        toward(want, { ...hand('R', { a: at, e: 0.1 + jots, r: 0.84, y: at * 0.9, p: 0.3 + jots * 2, c: 0, o: 0.3 }), lit: 1.3 }, w * writes(u));
      }
      // Right down into it, twice.
      if (d > 0.002) { const in1 = ramp(0.26, 0.36, u) * (1 - 0.5 * ramp(0.42, 0.48, u) + 0.5 * ramp(0.5, 0.56, u)) * (1 - ramp(0.62, 0.7, u)); toward(want, { ...hand('R', { a: 1.36, e: -0.2 - 0.44 * in1, r: 0.93, y: 0.6, p: -1.5, c: 0, o: 0.5 }) }, d * dips(u)); B.dipped = in1 * d; } else B.dipped = 0;
      if (t > 0.002) {
        B.drawing = u > 0.2 && u < 0.6 ? t : 0;
        const j = B.drawing * 0.07;
        toward(want, { ...hand('L', { a: 0.1, e: -0.1, r: 0.94, o: 0 }), ...hand('R', { a: 0.34 + j * sin(u * 110), e: 0.02 + j * cos(u * 170), r: 0.7, y: -1.14, p: -0.24 + j * sin(u * 90), c: 0.5, o: 0.5 }) }, t * tries(u));
      }
    }
    const now = (B.now ||= { ...want });
    const k = soon(dt, busy || B.was > 0 ? 60 : 8);
    for (const q in want) now[q] = (now[q] ?? want[q]) + (want[q] - (now[q] ?? want[q])) * k;
    B.was = busy ? 0.12 : (B.was || 0) - dt;
    arms(m, now, busy ? 0 : 0.03 * sin(T * 0.9) + 0.04 * C.pace * sin(C.a));
    hangs(m, dt, C, now, T);
    drips(m, now, B);
  },
  fall: { gone: 0 },
};
const blend = (a, b, k) => { const out = {}; for (const q in a) out[q] = lerp(a[q], b[q], k); return out; };
const toward = (o, to, k) => { if (k > 0) for (const q in to) o[q] = lerp(o[q], to[q], k); };
const bodyOf = (m) => (m.author ||= {});

/* ------------------------------------------------------------ the hand that is there, and the one that is not ------------------------------------------------------------ */

const _c = new Vector3();
const _d = new Vector3();
const _v = new Vector3();
const _q = new Quaternion();
const _r = new Quaternion();
const LIMB = [B0.arm * U, B0.grip * U];
const REACH = (LIMB[0] + LIMB[1]) * 0.985;
/** Neither end of it in the floor. */
const clears = (d, y) => {
  const least = -(y - 0.6 * U) / (QUILL.point * U), most = (y - 1.6 * U) / (-QUILL.end * U);
  const to = clamp(d.y, clamp(least, -1, 1), clamp(most, -0.2, 1));
  if (to === d.y) return;
  const flat = Math.hypot(d.x, d.z) || 1, k = Math.sqrt(max(0, 1 - to * to)) / flat;
  d.set(d.x * k, to, d.z * k);
};
function arms(m, now, give = 0) {
  const { parts: p, walk: W } = m.model;
  const floor = (W?.drop || 0) / (m.baseScale || 1);
  for (const [k, q] of [['L', -1], ['R', 1]]) {
    const [a, e, r, o] = ['a', 'e', 'r', 'o'].map((n) => now[k + n]);
    const arm = p[`arm${k}`];
    const at = placed(m, p.body, _c, arm.position.x, arm.position.y, arm.position.z).addScaledVector(wayTo(_v, q * a, e + give), REACH * r);
    at.y = max(at.y, floor + 3 * U);
    armTo(m, k, LIMB, at, _v.set(q * (0.7 + 0.3 * o), lerp(-0.75, 0.6, o), -0.4));
    turnedAs(m, p[`elbow${k}`], _q).invert();
    if (k === 'L') { p.note.quaternion.copy(_q).multiply(_r.setFromAxisAngle(_v.set(0, 0, 1), 0.06 * sin(clock(m) * 1.1))); continue; }
    const d = wayTo(_d, now.Ry, now.Rp + give);
    clears(d, at.y - floor);
    closeOn(m, k, d);
    turnedAs(m, p.elbowR, _q).invert();
    bladeTo(_r, d, now.Rc);
    p.hand.quaternion.copy(_q).multiply(_r);
  }
}

/* ------------------------------------------------------------ the candle, the ink, and the rest of it ------------------------------------------------------------ */

function hangs(m, dt, C, now, T) {
  const p = m.model.parts;
  const gut = 0.9 + 0.08 * sin(T * 9) + 0.06 * sin(T * 23 + 1);
  m.model.fire.color.setScalar(max(0.05, (now.lit + (m.raging ? 0.5 : 0)) * gut));
  p.wick.scale.set(1, clamp(0.7 + 0.3 * now.lit, 0.2, 1.7) * gut, 1);
  p.wick.rotation.z = 0.12 * sin(T * 3.1) - 0.3 * C.pace;
  // The bottle comes along after them, a hop at a time.
  const a = C.a * 2;
  const hop = C.pace * abs(sin(a));
  p.well.position.set(WELL_AT[0] * U, hop * 0.16, WELL_AT[2] * U);
  p.well.rotation.set(0.16 * C.pace * sin(a), 0, 0.1 * C.pace * cos(a) + 0.05 * sin(T * 30) * clamp(C.hk || 0, 0, 1));
}
const INKS = [0x101830, 0x2a3a66, 0x06070e];
function drips(m, now, B) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const nib = () => p.hand.localToWorld(_v.set(0, QUILL.point * U, 0));
  const wet = now.wet + 0.05;
  for (const { R } of monsterEvents(m, 'drips', 26 * wet)) { nib(); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * (0.3 + wet), 0.1, (R() - 0.5) * (0.3 + wet), INKS[(R() * 3) | 0], 0.06 + 0.05 * R(), 0.8, 8); }
  if (B.writes > 0.5) for (const { R } of monsterEvents(m, 'line', 50)) { nib(); g.fx.emit(_v.x, _v.y + 0.16 * (R() - 0.5), _v.z, 0, 0, 0, INKS[(R() * 2) | 0], 0.07, 1.9, 0.02); }
  if (B.drawing > 0.5) for (const { R } of monsterEvents(m, 'lead', 24)) { nib(); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.6, 0.4, (R() - 0.5) * 0.6, [0x9a9aa6, 0x50505a][(R() * 2) | 0], 0.05, 0.7, 2); }
}
/** Where the point of it is in the world. */
export const nibOf = (m, out) => m.model.parts.hand.localToWorld(out.set(0, QUILL.point * U, 0));

/* ------------------------------------------------------------ their end ------------------------------------------------------------ */

/** When: the quill is let go of, and stands; the drawing goes, a piece at a time; what is left goes down; the candle is out; and the full stop. */
export const DONE = { lets: 0.3, stands: 1.1, rubs: [0.8, 0.96, 1.12, 1.3, 1.5, 1.72], sinks: [1.9, 3], out: 2.9, dots: 3.5, falls: 3.9, gone: 5.2 };
const LOOKS = stance({ lean: 0.34, twist: -0.3, turn: -0.1, crouch: 0.1, z0: 0.16, z1: -0.2, hx: 0.3, hy: -0.5, hz: 0.1 }, UP);
const DOWN = stance({ lean: 0.9, twist: 0, turn: 0, crouch: 0.3, z0: 0.1, z1: -0.1, hx: 0.24, hz: 0.14 }, UP);
const QUILL_AT = [0.5, 1.5];
const LEAVES = Array.from({ length: 9 }, (_, i) => [(i * 2.4) % TAU, 0.3 + 0.1 * (i % 4), 2.5 + 0.16 * i]);
export function goesDown(m, dt, u, { sfx, safe }) {
  const { parts: p, root } = m.model;
  const g = m.game;
  const B = bodyOf(m);
  const T = clock(m);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  const down = ramp(...DONE.sinks, u);
  const pose = mix(mix(STRUCK, LOOKS, ramp(0.5, 0.9, u)), DOWN, down);
  const C = poseFighter(m, dt, pose, { t: T, hk: 0, look: 0, rate: 9, calm: 0, breaths: 1 - down });
  const now = { ...EASY, ...JARRED };
  // They look at it, and hold it up; and it goes from the far end.
  toward(now, { ...has({ a: 0.5, e: -0.7, r: 0.7, y: 0.4, p: -0.6, c: 0, o: 0 }, { a: 0.2, e: 0.06, r: 0.94, o: 0 }), lit: 0.9 }, ramp(0.5, 0.86, u));
  toward(now, { ...hand('R', { a: 0.1, e: -0.9, r: 0.66, o: 0 }), lit: 0.5 }, down);
  B.now ||= { ...now };
  for (const q in now) B.now[q] = (B.now[q] ?? now[q]) + (now[q] - (B.now[q] ?? now[q])) * soon(dt, 9);
  arms(m, B.now);
  hangCloth(m, dt);
  hangs(m, dt, { a: 0, pace: 0, hk: 0 }, B.now, T);
  const beat = (key, at, f) => { if (B[key] || u < at) return; B[key] = true; safe(f); };
  // The quill does not fall. It was never them that was holding it up.
  letFall(m, 'quill', p.hand, u, { from: DONE.lets, long: DONE.stands - DONE.lets, to: [QUILL_AT[0], 23 * U, QUILL_AT[1]], turn: [0, 0.5, PI], over: 0.3, rock: 0 });
  if (u > DONE.stands) {
    const dot = ramp(DONE.dots - 0.24, DONE.dots, u) * (1 - ramp(DONE.dots + 0.12, DONE.dots + 0.3, u));
    const over = ramp(DONE.falls, DONE.falls + 0.5, u) ** 2;
    p.hand.position.set(QUILL_AT[0], lerp((23 + 2 * sin(T * 1.6) * (1 - dot)) * U + 0.3 * ramp(DONE.dots - 0.7, DONE.dots - 0.3, u) * (1 - ramp(DONE.dots - 0.24, DONE.dots, u)) - 1.8 * U * dot, 3 * U, over), QUILL_AT[1]);
    p.hand.rotation.set(0.05 * sin(T * 1.3) * (1 - over), 0.5, PI + (PI / 2) * over, 'YXZ');
  }
  // What was only drawn is rubbed out.
  [p.note, p.elbowL, p.armL, p.headDrawn, p.chestDrawn, p.skirtsDrawn].forEach((o, i) => {
    const at = DONE.rubs[i];
    o.visible = u < at;
    beat(`rub${i}`, at, () => { o.getWorldPosition(_v); for (let k = 0; k < 3; k++) g.fx.burst(_v.x + 0.4 * (k - 1), _v.y - 0.5 * k + 0.4, _v.z, [0x9a9aa6, 0x50505a, 0xd8a8a0], 7, 1.6, 0.07, 0.9); sfx(g, 300 + 40 * i, 0.14, 'sawtooth', 0.05, 160); sfx(g, 340 + 40 * i, 0.12, 'sawtooth', 0.04, -140); });
  });
  p.footL.visible = u < DONE.rubs[5];
  p.legL.visible = p.legR.visible = down < 0.02;
  // And what was there goes down into it, and it is paper.
  const hip = lerp(1, 0.24, down);
  p.hip.position.y *= hip;
  p.skirts.scale.set(1 + 0.24 * down, max(0.13, hip), 1 + 0.24 * down);
  const flat = ramp(DONE.sinks[1] - 0.5, DONE.sinks[1] + 0.3, u);
  p.body.position.y = B0.waist * U + 0.16 * down;
  p.body.scale.set(1 + 0.1 * flat, 1 - 0.66 * flat, 1 + 0.1 * flat);
  p.hips0.visible = down < 0.3;
  const lit = 1 - ramp(DONE.out - 0.3, DONE.out, u);
  m.model.fire.color.setScalar(max(0.02, lit * B.now.lit));
  p.wick.visible = lit > 0.02;
  beat('smokes', DONE.out, () => { p.wick.getWorldPosition(_v); g.vfx.plume(_v.x, _v.y + 0.1, _v.z, { color: [0x8a8a92, 0xb8b4ac], count: 5, spread: 0.1, out: 0.1, up: 1.4, size: 0.24, life: 1.6, grow: 2, alpha: 0.4, lift: 0.5, drag: 1 }); sfx(g, 900, 0.3, 'triangle', 0.05, -500); });
  beat('sighs', DONE.sinks[0], () => { sfx(g, 180, 1.3, 'triangle', 0.1, -90); g.shake(0.3); });
  p.leaves.forEach((o, i) => {
    const [a, r, at] = LEAVES[i];
    const t = u - at;
    o.visible = t > 0;
    if (t > 0) { const far = r + 1.5 * t; o.position.set(sin(a + t * 0.8) * far, 0.12 + 0.9 * t - 0.16 * t * t + 0.1 * sin(t * 5 + i), cos(a + t * 0.8) * far); o.rotation.set(t * 2.2 + i, a, 1.4 * sin(t * 2.4 + i)); }
  });
  beat('dots', DONE.dots, () => { root.localToWorld(_v.set(QUILL_AT[0], 0, QUILL_AT[1])); g.fx.burst(_v.x, _v.y + 0.1, _v.z, INKS, 14, 2.4, 0.09, 0.7); g.vfx.ring(_v.x, _v.y + 0.06, _v.z, { color: 0x28345e, r0: 0.1, r1: 1.1, life: 0.4, thick: 0.3 }); sfx(g, 72, 0.5, 'square', 0.16, -20); sfx(g, 1400, 0.06, 'triangle', 0.06, -600); });
  p.dot.visible = u > DONE.dots;
  p.dot.scale.setScalar(0.16 * ramp(DONE.dots, DONE.dots + 0.12, u) + 0.001);
  beat('lies', DONE.falls + 0.5, () => { sfx(g, 260, 0.2, 'triangle', 0.08, -120); });
  return C;
}

export function buildUnfinished() {
  const model = buildMan(unfinishedForm(), {
    unit: U, bones: B0, burns: true, kind: UNFINISHED_KIND, held: 'quill', skirts: 'skirts', skirtTop: -1,
    hem: { stiff: 34, damp: 5, wide: 0.24, long: true }, gait: { stride: 0.62, lift: 0.05, swing: 0.1, round: 0.6 },
    extra(p, hang) {
      p.hips0 = p.hip.children.find((o) => o.isMesh) || p.hip;
      p.chestDrawn = hang(p.body, [0, 0, 0], 'chestDrawn');
      p.skirtsDrawn = hang(p.skirts, [0, 0, 0], 'skirtsDrawn');
      p.headDrawn = hang(p.head, [0, 0, 0], 'headDrawn');
      p.wick = hang(p.head, WICK_AT, 'wick');
      p.head.scale.setScalar(1.22);
      p.note = hang(p.elbowL, [0, -B0.grip - 0.4, 0], 'note');
      const floor = p.hip.parent;
      p.well = hang(floor, WELL_AT, 'well');
      p.leaves = LEAVES.map(() => hang(floor, [0, 4, 0], 'leaf'));
      p.dot = hang(floor, [QUILL_AT[0] / U, 0.4, QUILL_AT[1] / U], 'stop');
      for (const o of [...p.leaves, p.dot]) o.visible = false;
      for (const o of p.leaves) o.scale.setScalar(0.8);
    },
  });
  const { parts: p, walk } = model;
  model.fire.toneMapped = false;
  walk.busy = new RegExp(`wind|${Object.keys(MOVES).join('|')}|theend|recover|stagger`);
  p.strikers = [{ node: p.hand, kind: 'blade' }];
  p.bust = p.head;
  // A picture of them is taken as they are built.
  const them = { model, obj: model.root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, y: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 40; i++) poseMan(them, 0.05, { t: 0 });
  return model;
}
