import { Quaternion, Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../beastMoves.js';
import { clock } from '../elfRig.js';
import { hangCloth, poseFighter } from '../fighterMoves.js';
import { placed } from '../handTo.js';
import { buildMan, drift, poseMan, stance } from '../man.js';
import { monsterEvents } from '../monsterDice.js';
import { plumb } from '../plumb.js';
import { mix } from '../tornBlock.js';
import { AMANITA_BONES as B0, AMANITA_U as U, BELTED, KNIFE, RING_AT, VEIL_AT, amanitaForm } from './amanitaForm.js';
import { armTo, bladeTo, closeOn, turnedAs, wayTo } from './bladeArms.js';
import { along } from './fighterBody.js';
import { letFall } from './letFall.js';

/**
 * How Amanita, the Veiled Bride, goes about it (her body is src/entities/grand/amanitaForm.js; what she does to the hall is
 * src/entities/grand/bosses/amanita.js).
 *
 * Everything she does is from a wedding, and she does it well: she turns on the point of one foot with her arms out; she lifts the veil away from her face, with two
 * knives; she takes somebody who is not there by the hand and waltzes them down the hall, in three time; she turns her back and throws the bouquet; she curtsies. Where
 * her knives are, and which way they lie, is worked out first, and her arms go to them.
 *
 * Left alone, she asks whoever it is if they are for the bride or the groom, and waits; she dances a little, by herself; or she puts the veil aside with the flat of a
 * knife to see who has come in. Struck down, she lets go of them both, holds out the ring to nobody, and goes down into her gown until there is only the cap of her.
 */
const { abs, cos, max, min, PI, sin } = Math;
const TAU = PI * 2;
const SIDES = [['L', -1], ['R', 1]];
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how she stands ------------------------------------------------------------ */

/** Very straight, with her head bowed. */
const CALM = stance({ lean: 0.02, twist: 0, crouch: 0.01, x0: 0.02, z0: 0.06, x1: -0.02, z1: -0.05, hx: 0.2, hz: 0.05 });
const UP = stance({ lean: 0.06, twist: 0.3, turn: 0.16, crouch: 0.05, z0: 0.16, z1: -0.16, hx: 0.06, hz: -0.08 }, CALM);
const STRUCK = stance({ lean: -0.24, twist: -0.2, turn: -0.1, crouch: 0.08, z0: 0.1, z1: -0.3, hx: -0.3, hz: 0.2 }, UP);

/** Down, and wound round herself; up on the point of one foot; and out of it. */
const COILS = stance({ lean: 0.2, twist: 0.8, turn: 0.4, crouch: 0.24, z0: 0.1, z1: -0.12, hx: 0.16 }, UP);
const TURNS = stance({ lean: -0.04, twist: 0, turn: 0, crouch: -0.03, x0: 0.06, z0: 0, x1: -0.1, z1: 0.12, u1: 0.34, hx: -0.06, hz: 0 }, UP);
const ENDS = stance({ lean: 0.2, twist: -0.24, turn: -0.12, crouch: 0.2, z0: 0.34, z1: -0.34, hx: 0.1 }, UP);
/** Both of them crossed before her face, and she goes back from it; and apart. */
const HIDES = stance({ lean: -0.2, twist: 0, turn: 0, crouch: 0.1, fwd: -0.08, z0: 0.1, z1: -0.28, hx: 0.24, hz: 0 }, UP);
const LIFTS = stance({ lean: 0.36, tip: 0.06, twist: 0, turn: 0, crouch: 0.22, fwd: 0.14, z0: 0.5, z1: -0.4, hx: -0.4, hz: 0 }, UP);
/** With her arms round over her head; and down to the floor in it. */
const CROWNS = stance({ lean: -0.12, twist: 0, turn: 0, crouch: -0.05, x0: 0.05, z0: 0.03, x1: -0.05, z1: -0.03, hx: -0.34, hz: 0 }, UP);
const CURTSIES = stance({ lean: 0.5, twist: 0, turn: 0, crouch: 0.46, x0: -0.04, z0: 0.3, x1: 0.06, z1: -0.36, hx: 0.34, hz: 0.06 }, UP);
/** She bows to them; takes hold; and a one, two, three. */
const BOWS = stance({ lean: 0.46, twist: -0.2, turn: -0.1, crouch: 0.3, z0: 0.24, z1: -0.3, hx: 0.3, hz: 0.1 }, UP);
const HOLDS = stance({ lean: -0.16, twist: 0.24, turn: 0.1, roll: -0.1, crouch: 0.02, z0: 0.1, z1: -0.16, hx: -0.16, hz: -0.26 }, UP);
const SWEEPS = (q) => stance({ lean: 0.06, twist: 0.12 * q, turn: 0, roll: 0.17 * q, crouch: 0.06 + 0.06 * q, x0: -0.06, z0: 0.16 * q, x1: 0.06, z1: -0.16 * q, u0: q > 0 ? 0 : 0.14, u1: q > 0 ? 0.14 : 0, hx: -0.1, hz: -0.24 * q }, UP);
/** With her back to them all; over her head with it; and a look over her shoulder. */
const KISSES = stance({ lean: 0.2, twist: 0, turn: 0, crouch: 0.14, z0: 0.1, z1: -0.1, hx: 0.3, hz: 0.1 }, UP);
const TOSSES = stance({ lean: -0.34, twist: 0, turn: 0, crouch: -0.03, z0: 0.06, z1: -0.1, hx: -0.5, hz: 0 }, UP);
const LOOKS = stance({ lean: 0.1, twist: 0.1, turn: 0, crouch: 0.16, z0: 0.24, z1: -0.24, hx: -0.06, hz: 0.24 }, UP);

/**
 * Where her hands are. For either, out to its own side being up: `a` round from straight ahead and `e` up, `r` how far of her whole reach; which way the knife in it
 * goes, `y` round and `p` up; `c` how far it is rolled; `o` how high the elbow is. And `flare`: how far her veil stands off her face; `full`: how full her gown is;
 * `posy`: the bouquet is in her left hand, and that knife in her sash; `lit`: her eyes; `ring`: how far up it is held.
 */
const hand = (k, o) => Object.fromEntries(Object.entries(o).map(([q, v]) => [k + q, v]));
const two = (r, l) => ({ ...hand('R', r), ...hand('L', { ...r, ...l }) });
const has = (r, l, more) => ({ ...hand('R', r), ...hand('L', l), ...more });
const ALONE = { flare: 0, full: 0, posy: 0, lit: 0.8 };
/** Folded before her, as if it were flowers that she had. */
const EASY = { ...two({ a: 0.02, e: -0.68, r: 0.66, y: -0.62, p: -0.84, c: 0, o: 0 }), ...ALONE };
const GUARD = { ...has({ a: 1.1, e: 0.34, r: 0.86, y: 0.3, p: 1.2, c: 0, o: 0.5 }, { a: 0.16, e: -0.36, r: 0.78, y: -0.5, p: 0.5, c: 0, o: 0.1 }), ...ALONE, lit: 1 };
const RUNS = { ...two({ a: 1.5, e: -0.5, r: 0.94, y: 2.2, p: 0.1, c: 0.4, o: 0 }), flare: 0.3 };
const JARRED = { ...two({ a: 1, e: 0, r: 0.8, y: 1.2, p: 1, o: 0.3 }), flare: 0.5, lit: 1.6 };

const WOUND = { a: -0.5, e: -0.16, r: 0.72, y: -1.5, p: 0.16, c: 0.8, o: 0.2 };
const WIDE = { a: 1.5, e: 0.02, r: 1, y: 1.56, p: 0.02, c: 1.57, o: 0.1 };
const CROSSED = { a: -0.5, e: 0.16, r: 0.7, y: -0.72, p: 0.98, c: 0.3, o: 0.2 };
const PARTED = { a: 1.16, e: 0.08, r: 1, y: 1.3, p: 0.1, c: 1.4, o: 0.3 };
const ARCH = { a: 1.5, e: 0.98, r: 0.99, y: -1.5, p: 0.56, c: 0, o: 0.4 };
const SPREAD = { a: 1.16, e: -0.62, r: 0.98, y: 1.24, p: 0.02, c: 1.2, o: 0 };
/** One hand out to the side, where the other's would be; and one about where his back would be. */
const HAND = { a: 0.98, e: 0.2, r: 0.92, y: 0.8, p: 0.8, c: 0, o: 0.3 };
const WAIST = { a: -0.1, e: 0, r: 0.72, y: -1, p: 0.06, c: 1.2, o: 0.5 };
const AT_SASH = { a: 0.44, e: -1.16, r: 0.62, y: 0, p: 1.2, c: 0, o: 0 };

export const MOVES = {
  pirouette: {
    wind: 1.15, turns: [[-1.15, 0], [-0.3, 0.7], [-0.1, 0.8], [0, -0.6], [0.66, -TAU * 2]],
    rows: [[-1.15, null], [-0.5, COILS], [-0.1, COILS], [0, TURNS, 'out'], [0.6, TURNS], [0.76, ENDS, 'out'], [0.92, ENDS], [1.35, null]],
    more: [
      [-1.15, null], [-0.5, { ...has(WOUND, { ...WOUND, a: 0.9, e: -0.4, y: 1.9 }), lit: 1.4 }], [-0.1, { ...has({ ...WOUND, a: -0.66 }, { ...WOUND, a: 1.1, e: -0.36, y: 2.2 }), lit: 1.9 }],
      [0, { ...two(WIDE), full: 0.5, flare: 0.5, lit: 2 }, 'out'], [0.24, { ...two({ ...WIDE, e: 0.16 }, { e: -0.1 }), full: 1, flare: 1, lit: 1.6 }], [0.6, { ...two({ ...WIDE, e: -0.06 }, { e: 0.12 }), full: 0.9, flare: 0.8 }], [0.8, { ...has({ a: 1.2, e: -0.3, r: 0.94, y: 1.4, p: 0, c: 1, o: 0 }, { a: 0.5, e: 0.5, r: 0.9, y: 0.2, p: 1, c: 0, o: 0.3 }), full: 0.1 }], [1.35, null],
    ],
  },
  veilcut: {
    wind: 1.15,
    rows: [[-1.15, null], [-0.6, HIDES], [-0.08, HIDES], [0, LIFTS, 'in'], [0.4, LIFTS], [0.95, null]],
    more: [
      [-1.15, null], [-0.6, { ...two(CROSSED), lit: 1.2 }], [-0.1, { ...two({ ...CROSSED, a: -0.62, e: 0.22, r: 0.66 }), lit: 2.4 }], [0, { ...two({ ...PARTED, a: 0.6, y: 0.7 }), flare: 0.8, lit: 2.8 }, 'in'], [0.08, { ...two(PARTED), flare: 1.5, full: 0.3, lit: 2.8 }, 'out'],
      [0.4, { ...two({ ...PARTED, a: 1.3 }), flare: 1.1, lit: 2 }], [0.95, null],
    ],
  },
  fairyring: {
    wind: 1.4, turns: [[-1.4, 0], [-1, 0], [-0.14, -TAU]],
    rows: [[-1.4, null], [-0.96, CROWNS, 'out'], [-0.12, CROWNS], [0, CURTSIES, 'in'], [0.56, CURTSIES], [1.15, null]],
    more: [[-1.4, null], [-0.96, { ...two(ARCH), full: 0.2, lit: 1.4 }], [-0.14, { ...two({ ...ARCH, e: 1.02 }), full: 0.5, flare: 0.3, lit: 2.2 }], [0, { ...two({ ...SPREAD, e: -0.3 }), full: 0.4, flare: 0.5, lit: 2.4 }, 'in'], [0.12, { ...two(SPREAD), full: 0.6 }], [0.56, { ...two(SPREAD), full: 0.4 }], [1.15, null]],
  },
  bridalwaltz: {
    wind: 1.25, turns: [[-0.02, 0], [0.64, TAU * 2]],
    rows: [[-1.25, null], [-0.84, BOWS], [-0.66, BOWS], [-0.3, HOLDS], [-0.06, HOLDS], [0.02, SWEEPS(1), 'out'], [0.22, SWEEPS(-1)], [0.42, SWEEPS(1)], [0.62, SWEEPS(-1)], [0.84, ENDS], [1.3, null]],
    more: [
      [-1.25, null], [-0.84, { ...has({ ...SPREAD, a: 1.3 }, { ...HAND, a: 0.1, e: -0.14, r: 0.98, y: 0.1, p: 0.3 }) }], [-0.66, { ...has({ ...SPREAD, a: 1.3 }, { ...HAND, a: 0.1, e: -0.1, r: 0.98, y: 0.1, p: 0.3 }), lit: 1.3 }], [-0.3, { ...has(WAIST, HAND), lit: 1.6 }], [-0.06, { ...has(WAIST, { ...HAND, e: 0.26 }), lit: 1.8 }],
      [0.04, { ...has({ ...WAIST, a: 0.5, r: 0.94, y: 0.9, c: 1.57 }, { ...HAND, r: 1, y: 1.2, p: 0.3, c: 1.57 }), full: 0.9, flare: 0.7, lit: 2 }, 'out'], [0.62, { ...has({ ...WAIST, a: 0.6, r: 0.94, y: 1, c: 1.57 }, { ...HAND, r: 1, y: 1.3, p: 0.2, c: 1.57 }), full: 1, flare: 0.9 }], [0.84, { ...two({ ...SPREAD, e: -0.4 }), full: 0.2 }], [1.3, null],
    ],
  },
  bouquet: {
    wind: 1.45, turns: [[-1.45, 0], [-1, 0], [-0.62, PI], [-0.1, PI], [0.34, TAU]],
    rows: [[-1.45, null], [-1.1, KISSES], [-0.66, KISSES], [-0.5, KISSES], [-0.34, TOSSES, 'in'], [-0.1, TOSSES], [0.2, LOOKS], [0.66, LOOKS], [1.2, null]],
    more: [
      [-1.45, null], [-1.16, { ...has({ ...SPREAD, e: -0.5, a: 0.9 }, AT_SASH) }], [-1.08, { ...has({ ...SPREAD, e: -0.5, a: 0.9 }, AT_SASH), posy: 1 }], [-0.8, { ...has({ a: 1.2, e: -0.4, r: 0.9, y: 1.2, p: 0.2, c: 0, o: 0 }, { a: -0.3, e: 0.06, r: 0.62, y: 0, p: 1.5, c: 0, o: 0.2 }), posy: 1, lit: 1.3 }],
      [-0.52, { ...has({ a: 1.2, e: -0.5, r: 0.9, y: 1.2, p: 0, c: 0, o: 0 }, { a: -0.1, e: -0.7, r: 0.8, y: 0, p: 1.2, c: 0, o: 0 }), posy: 1, lit: 1.6 }], [-0.34, { ...has({ a: 1.4, e: 0.1, r: 0.96, y: 1.5, p: 0.3, c: 0, o: 0.2 }, { a: 1.3, e: 1.1, r: 1, y: 1.4, p: 1.5, c: 0, o: 0.5 }), posy: 1, flare: 0.5, lit: 1.8 }, 'in'],
      [-0.1, { ...has({ a: 1.4, e: 0.2, r: 0.96, y: 1.5, p: 0.5, c: 0, o: 0.2 }, { a: 1.5, e: 1.1, r: 1, y: 1.4, p: 1.9, c: 0, o: 0.5 }), posy: 1, full: 0.4 }], [0.12, { ...has({ a: 1.1, e: -0.3, r: 0.9, y: 1.2, p: 0, c: 0, o: 0 }, { a: 0.9, e: -0.3, r: 0.9, y: 0.8, p: 0.6, c: 0, o: 0 }), posy: 1, full: 0.5, flare: 0.4, lit: 2 }],
      [0.5, { ...has({ a: 1, e: -0.5, r: 0.9, y: 1, p: 0, c: 0, o: 0 }, { a: -0.3, e: 0.06, r: 0.66, y: 0, p: 1.5, c: 0, o: 0.2 }), posy: 1 }], [0.74, { ...has({ a: 0.9, e: -0.5, r: 0.9, y: 0.9, p: 0, c: 0, o: 0 }, AT_SASH), posy: 1 }], [0.8, { ...has({ a: 0.9, e: -0.5, r: 0.9, y: 0.9, p: 0, c: 0, o: 0 }, AT_SASH) }], [1.2, null],
    ],
  },
};
/** When it leaves her hand, and when there is another in her sash. */
export const TOSS = { goes: -0.3, parts: -0.16, back: 1.3 };

/* ------------------------------------------------------------ what she gets up to ------------------------------------------------------------ */

/** She asks; and waits; and it is neither. */
const asks = within(0.08, 0.2, 0.6, 0.76);
const sinks = within(0.56, 0.72, 0.86, 0.96);
const dances = within(0.08, 0.2, 0.8, 0.92);
const peeps = within(0.08, 0.22, 0.74, 0.88);
export const AMANITA_KIND = {
  calm: CALM, up: UP, run: { lean: 0.26, crouch: 0.06 },
  habits: [
    ({ into: u }) => ({ hx: 0.2 - 0.34 * asks(u) + 0.16 * sinks(u), hz: 0.05 + 0.3 * asks(u) * (1 - 2 * ramp(0.36, 0.44, u)), lean: 0.02 + 0.1 * asks(u) + 0.06 * sinks(u), fwd: 0.05 * asks(u) }),
    ({ into: u }) => { const k = dances(u), q = sin(u * TAU * 3); return { roll: 0.12 * q * k, hz: 0.05 - 0.2 * q * k, hx: 0.2 - 0.3 * k, lean: 0.02 - 0.08 * k, u0: 0.1 * max(0, q) * k, u1: 0.1 * max(0, -q) * k }; },
    ({ into: u }) => { const k = peeps(u); return { hx: 0.2 - 0.3 * k, hy: k * (0.5 - 1 * ramp(0.42, 0.54, u)), lean: 0.02 + 0.08 * k, hz: 0.05 - 0.12 * k }; },
  ],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: O.rows[O.rows.length - 1][0], back: 0 }]])),
  stagger: STRUCK,
  beat: { breaths: 0.6, every: 7.8, slouch: 0 },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const u = C.into ?? 0;
    const T = clock(m);
    const O = s != null ? MOVES[blow] : null;
    const rest = blend(EASY, GUARD, m.man?.up || 0);
    toward(rest, RUNS, smooth(clamp(C.pace * C.run, 0, 1)));
    const want = O ? along(O.more, rest, s, wind, O.wind) : rest;
    let spin = O?.turns ? turning(O.turns, s, wind, O.wind) : 0;
    if (!O) {
      toward(want, JARRED, smooth(clamp(C.hk || 0, 0, 1)));
      const [a, d, l] = AMANITA_KIND.habits.map((h) => (m.fighting?.one === h ? min(1, m.fighting.habit || 0) : 0));
      // For the bride; or for the groom.
      if (a > 0.002) { const q = ramp(0.36, 0.46, u); toward(want, hand('L', { a: 0.9, e: -0.2, r: 0.92, y: 0.9, p: 0.2, o: 0.1 }), a * asks(u) * (1 - q)); toward(want, hand('R', { a: 0.9, e: -0.2, r: 0.92, y: 0.9, p: 0.2, o: 0.1 }), a * asks(u) * q); }
      if (d > 0.002) { toward(want, { ...has(WAIST, HAND), full: 0.34, flare: 0.2, lit: 1.2 }, d * dances(u)); spin = TAU * smooth(ramp(0.18, 0.8, u)) * (d > 0.5 ? 1 : 0); }
      if (l > 0.002) toward(want, { ...hand('R', { a: -0.06, e: 0.16, r: 0.84, y: -0.5, p: 1.24, c: 0.6, o: 0.3 }), flare: 0.5, lit: 1.5 }, l * peeps(u));
    }
    const now = (B.now ||= { ...want });
    for (const q in want) now[q] = (now[q] ?? want[q]) + (want[q] - (now[q] ?? want[q])) * soon(dt, O || B.was > 0 ? 60 : 9);
    B.was = O ? 0.12 : (B.was || 0) - dt;
    B.spin = spin;
    // (On her way down the hall neither of her feet stays where it is put.)
    m.model.glides = blow === 'bridalwaltz' && s != null && s > -0.03 && s < 0.74;
    arms(m, now, O ? 0 : 0.03 * sin(T * 1.1) + 0.05 * C.pace * sin(C.a));
    hangs(m, dt, C, now, T, abs(O?.turns ? spin : 0) > 0.01 ? 1 : 0);
    // What is in her left hand, and what is in her sash.
    const swapped = want.posy > 0.5;
    const thrown = O?.turns && blow === 'bouquet' && s > (TOSS.goes * wind) / O.wind;
    shows(m, { knife: !swapped, posy: swapped && !thrown, belted: !swapped, sash: swapped });
    m.model.fire.color.setScalar(max(0.05, now.lit + (m.raging ? 0.4 : 0) + 0.06 * sin(T * 2.3)));
    sheds(m, C);
  },
  fall: { gone: 0 },
};
const blend = (a, b, k) => { const out = {}; for (const q in a) out[q] = lerp(a[q], b[q], k); return out; };
const toward = (o, to, k) => { if (k > 0) for (const q in to) o[q] = lerp(o[q], to[q], k); };
/** How far round she is, `s` seconds from the landing; what is whole turns is none. */
const turning = (rows, s, wind, wrote) => (s > rows[rows.length - 1][0] ? 0 : along(rows.map(([at, v]) => [at, { v }]), { v: 0 }, s, wind, wrote).v);
const bodyOf = (m) => (m.bride ||= {});
const shows = (m, { knife, posy, belted, sash }) => { const p = m.model.parts; p.shield.visible = knife; p.posy.visible = posy; p.belted.visible = belted; p.sheathed.visible = sash; };

/* ------------------------------------------------------------ her hands ------------------------------------------------------------ */

const _c = new Vector3();
const _d = new Vector3();
const _v = new Vector3();
const _q = new Quaternion();
const _r = new Quaternion();
const LIMB = [B0.arm * U, B0.grip * U];
const REACH = (LIMB[0] + LIMB[1]) * 0.985;
function arms(m, now, give = 0) {
  const { parts: p, walk: W } = m.model;
  const floor = (W?.drop || 0) / (m.baseScale || 1);
  for (const [k, q] of SIDES) {
    const [a, e, r, y, pitch, c, o] = ['a', 'e', 'r', 'y', 'p', 'c', 'o'].map((n) => now[k + n]);
    const arm = p[`arm${k}`];
    const at = placed(m, p.body, _c, arm.position.x, arm.position.y, arm.position.z).addScaledVector(wayTo(_v, q * a, e + give), REACH * r);
    at.y = max(at.y, floor + 3 * U);
    // (Not into the floor with it.)
    const d = wayTo(_d, q * y, pitch + give);
    const least = (floor + 1.2 * U - at.y) / (KNIFE.point * U);
    if (d.y < least) { const flat = Math.hypot(d.x, d.z) || 1; const to = Math.sqrt(1 - min(1, least * least)) / flat; d.set(d.x * to, least, d.z * to); }
    armTo(m, k, LIMB, at, _v.set(q * (0.7 + 0.3 * o), lerp(-0.75, 0.6, o), -0.4));
    closeOn(m, k, d);
    turnedAs(m, p[`elbow${k}`], _q).invert();
    bladeTo(_r, d, q * c);
    const node = k === 'R' ? p.hand : p.shield;
    node.quaternion.copy(_q).multiply(_r);
    if (k === 'L') p.posy.quaternion.copy(node.quaternion);
  }
}

/* ------------------------------------------------------------ what hangs from her ------------------------------------------------------------ */

function hangs(m, dt, C, now, T, whirls) {
  const p = m.model.parts;
  const [fb, lr] = drift(m, C, T);
  const f = now.flare;
  plumb(m, 'veil', p.veil, dt, { x: clamp(fb * 0.5, -0.3, 0.3) - 0.3 * f * (1 - whirls) + 0.016 * sin(T * 1.1), z: lr * 0.5, low: -0.5, high: 0.5, stiff: 60, damp: 6 });
  p.veil.scale.set(1 + 0.3 * f, 1 - 0.1 * f, 1 + 0.3 * f);
  plumb(m, 'ring', p.ring, dt, { x: clamp(fb, -0.5, 0.5) + 0.06 * sin(T * 1.7), z: lr + 0.1 * sin(T * 1.3), low: -1.4, high: 0.2, stiff: 80, damp: 3.4 });
  // It stands out as she goes round.
  const wide = 1 + 0.2 * now.full;
  p.skirts.scale.set(wide, 1 - 0.035 * now.full, wide);
}
const FLECKS = [0xffffff, 0xeadfcc, 0xe8b8b0];
function sheds(m, C) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  for (const { R } of monsterEvents(m, 'flecks', 2.4 + 5 * C.pace)) { const a = R() * TAU, r = 11 * R(); p.head.localToWorld(_v.set(r * sin(a) * U, 7.4 * U, r * cos(a) * U)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, -0.2, (R() - 0.5) * 0.4, FLECKS[(R() * 3) | 0], 0.04 + 0.03 * R(), 2, 0.12); }
}

/* ------------------------------------------------------------ her end ------------------------------------------------------------ */

/** When: the knives go; she has the ring out before her; nobody takes it; she goes down; they come up round her; her eyes shut; and the whole of it. */
export const DONE = { lets: [0.3, 0.44], takes: [0.7, 1.15], offers: [1.3, 1.7], sinks: [2.15, 3.7], drops: 2.3, grows: 2.9, shuts: [3.5, 4], gone: 5.4 };
const GIVES = stance({ lean: 0.24, twist: 0, turn: 0, crouch: 0.16, z0: 0.24, z1: -0.2, hx: 0.06, hz: 0.1 }, UP);
const BOWED = stance({ lean: 1.28, twist: 0, turn: 0, crouch: 0.3, z0: 0.1, z1: -0.1, hx: -0.8, hz: 0.14 }, UP);
/** Where they come up, round what is left of her: [which way, how far out, which of them, how big]. */
const ROUND = [[0.3, 23, 'toad1', 0.9], [1.1, 25, 'toad2', 1.1], [1.9, 22, 'toad1', 1], [2.7, 25, 'toad2', 1.2], [3.5, 23, 'toad1', 0.8], [4.3, 25, 'toad2', 1], [5, 22, 'toad1', 1.1], [5.8, 25, 'toad2', 0.9]];
export function goesDown(m, dt, u, { sfx, safe }) {
  const { parts: p, root } = m.model;
  const g = m.game;
  const B = bodyOf(m);
  const T = clock(m);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  const gives = ramp(...DONE.takes, u);
  const down = ramp(...DONE.sinks, u);
  const pose = mix(mix(STRUCK, GIVES, gives), BOWED, down);
  const C = poseFighter(m, dt, pose, { t: T, hk: 0, look: 0, rate: 9, calm: 0, breaths: 1 - down });
  const now = { ...EASY, ...JARRED, posy: 0 };
  toward(now, { ...has({ a: 0.5, e: -0.9, r: 0.8, y: 0.4, p: 0, c: 0, o: 0 }, { a: -0.5, e: -0.26, r: 0.5, y: 0, p: 0.4, c: 0, o: 0.1 }), flare: 0.1, lit: 1 }, gives);
  toward(now, { ...hand('L', { a: 0.02, e: 0, r: 0.96, y: 0, p: 0.3 }), lit: 1.5 }, ramp(...DONE.offers, u));
  toward(now, { ...two({ a: 0.5, e: -0.9, r: 0.66, y: 0.4, p: 0, c: 0, o: 0 }) }, down);
  B.now ||= { ...now };
  for (const q in now) B.now[q] = (B.now[q] ?? now[q]) + (now[q] - (B.now[q] ?? now[q])) * soon(dt, 9);
  arms(m, B.now);
  hangCloth(m, dt);
  hangs(m, dt, { a: 0, pace: 0, run: 0 }, { ...B.now, full: 0 }, T, 0);
  shows(m, { knife: true, posy: false, belted: true, sash: false });
  // Down through it, and it comes down round her.
  const hip = lerp(1, 0.17, down);
  p.hip.position.y *= hip;
  p.skirts.scale.set(1 + 0.3 * down, max(0.16, hip * 1.02), 1 + 0.3 * down);
  p.legL.visible = p.legR.visible = down < 0.02;
  p.hips0.visible = p.belted.visible = down < 0.3;
  const beat = (key, at, f) => { if (B[key] || u < at) return; B[key] = true; safe(f); };
  const dust = (o, n) => { o.getWorldPosition(_v); g.fx.burst(_v.x, _v.y + 0.1, _v.z, [0xf4f8f6, 0xb8c6ca], n, 2, 0.05, 0.4); };
  if (letFall(m, 'knifeR', p.hand, u, { from: DONE.lets[0], long: 0.42, to: [0.86, 0.03, 0.3], turn: [0, 0.9, PI / 2], over: 0.1, rock: 0.1 })) beat('rangR', 0, () => { dust(p.hand, 8); sfx(g, 2100, 0.3, 'triangle', 0.07, -300); });
  if (letFall(m, 'knifeL', p.shield, u, { from: DONE.lets[1], long: 0.46, to: [-0.78, 0.03, 0.46], turn: [0, -2.3, PI / 2], over: 0.1, rock: 0.1 })) beat('rangL', 0, () => { dust(p.shield, 8); sfx(g, 1860, 0.34, 'triangle', 0.07, -300); });
  // The ring is in that hand until it is clear that it will not be wanted.
  const had = ramp(...DONE.takes, u);
  if (u < DONE.drops) { if (had > 0) { placed(m, p.handL, _c, 0, -2.6 * U, 1.2 * U); p.ring.parent.worldToLocal(root.localToWorld(_c)); p.ring.position.lerpVectors(_d.set(RING_AT[0] * U, RING_AT[1] * U, RING_AT[2] * U), _c, smooth(clamp((had - 0.6) / 0.4, 0, 1))); } }
  else if (letFall(m, 'ring', p.ring, u, { from: DONE.drops, long: 0.5, to: [0.1, 0.03, 1.22], turn: [0.5, 0, 0], over: 0.05, rock: 0.5 })) p.ring.rotation.x = 0.5 + 1.05 * ramp(DONE.drops + 0.5, DONE.drops + 1.1, u);
  beat('rolls', DONE.drops + 0.5, () => { sfx(g, 2600, 0.7, 'triangle', 0.06, -500); });
  ROUND.forEach(([a, r, , k], i) => {
    const o = p.round[i];
    const at = DONE.grows + 0.11 * ((i * 3) % 8);
    const up = ramp(at, at + 0.34, u);
    o.visible = up > 0.01;
    o.position.set(sin(a) * r * U, 0, cos(a) * r * U);
    o.scale.setScalar(max(0.01, k * (up + 0.2 * sin(up * PI))));
    o.rotation.y = a - PI / 2;
    beat(`grew${i}`, at + 0.1, () => { o.getWorldPosition(_v); g.fx.burst(_v.x, _v.y + 0.3, _v.z, [0xe2402c, 0xffffff, 0x8a6a4a], 7, 1.8, 0.06, 0.6); sfx(g, 420 + 60 * i, 0.12, 'triangle', 0.06, 90); });
  });
  const lit = 1 - ramp(...DONE.shuts, u);
  m.model.fire.color.setScalar(max(0.03, B.now.lit * lit));
  beat('sighs', DONE.sinks[0], () => { sfx(g, 620, 1.4, 'triangle', 0.08, -380); });
  beat('down', DONE.sinks[1] - 0.2, () => { for (let i = 0; i < 10; i++) g.fx.dust(m.x + sin(i * 0.63) * 1.6, m.y, m.z + cos(i * 0.63) * 1.6, 3, 1.4, 0xe8dcc8); g.vfx.plume(m.x, m.y + 0.5, m.z, { color: FLECKS, count: 10, spread: 1.2, out: 1, up: 1.4, size: 0.8, life: 1.8, grow: 1.8, alpha: 0.4, lift: 0.5, drag: 1.4 }); });
  return C;
}

export function buildAmanita() {
  const model = buildMan(amanitaForm(), {
    unit: U, bones: B0, burns: true, fists: true, kind: AMANITA_KIND, held: 'knife', shield: 'knife', second: true, skirts: 'skirts', skirtTop: -1,
    hem: { stiff: 40, damp: 5, wide: 0.24, long: true }, gait: { stride: 0.7, lift: 0.05, swing: 0.1 },
    extra(p, hang) {
      p.hips0 = p.hip.children.find((o) => o.isMesh) || p.hip;
      p.veil = hang(p.head, VEIL_AT, 'veil');
      p.ring = hang(p.body, RING_AT, 'ring');
      p.posy = hang(p.elbowL, [0, -B0.grip, 0], 'bouquet');
      p.belted = hang(p.hip, BELTED, 'bouquet');
      p.belted.rotation.set(0.5, 0, 0.7);
      p.sheathed = hang(p.hip, BELTED, 'knife');
      p.sheathed.rotation.set(-0.5, 0.4, PI - 0.5);
      p.round = ROUND.map(([, , id]) => hang(p.hip.parent, [0, 0, 0], id));
      for (const o of p.round) o.visible = false;
    },
  });
  const { parts: p, walk } = model;
  model.fire.toneMapped = false;
  p.posy.visible = p.sheathed.visible = false;
  walk.busy = new RegExp(`wind|${Object.keys(MOVES).join('|')}|recover|stagger`);
  walk.air = { test: () => !!model.glides };
  p.strikers = [{ node: p.hand, kind: 'blade' }, { node: p.shield, kind: 'blade' }];
  p.bust = p.head;
  // A picture of her is taken as she is built.
  const her = { model, obj: model.root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, y: 0, hp: 1, maxHp: 1 };
  for (let i = 0; i < 40; i++) poseMan(her, 0.05, { t: 0 });
  return model;
}
