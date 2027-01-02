import { Matrix4, Quaternion, Vector3 } from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../data/grandBosses.js';
import { clamp, lerp, ramp, smooth } from '../beastMoves.js';
import { specialKeys } from '../bossSpecials.js';
import { clock } from '../elfRig.js';
import { hangCloth, placeOf, poseFighter, stance } from '../fighterMoves.js';
import { handTo, placed } from '../handTo.js';
import { buildMan, poseMan } from '../man.js';
import { mix } from '../tornBlock.js';
import { CLUB, FARROW_U, STANDS, TICK_BONES as B, TUMBLE as T, farrowsForm } from './farrowsForm.js';
import { along } from './fighterBody.js';
import { carriedOn, landsAt } from './leap.js';
import { letFall } from './letFall.js';
import { FLIES, GONE } from './specials/farrows.js';

/**
 * How Tick and Tumble go about it (they are carved in src/entities/grand/farrowsForm.js; what their attacks do to the hall is src/entities/grand/bosses/farrows.js).
 *
 * He is the fighter's man, and goes as one. She stands on him: where the pads on his shoulders are this frame, there are her feet, and her knees take up whatever he does; the rest
 * of her is set from there, hands first. The six clubs go round the two of them in a ring, up from his right hand to hers, over her head, down from her left to his, and across; until there
 * is something to be done with them, and then they are in the hands, two and two and one and one.
 *
 * Left alone they stop, sometimes, both at once, and look up into the dark over the middle of the ring. She stands on the one foot; she goes round with the fire over her head; they take
 * a bow. And at the end she comes off his shoulders, and he catches her.
 */
const { abs, atan2, cos, floor, max, min, PI, sin, sqrt } = Math;
const TAU = PI * 2;
const U = FARROW_U;
/** How many of their units there are to a metre of the hall. */
const M = 1 / (U * GRAND_BOSSES.farrows.scale);
export const CLUBS = 6;
const LEAP = { boss: GRAND_BOSSES.farrows, kit: GRAND_KITS.farrows, skill: GRAND_BOSSES.farrows.skills.somersault };
export const reaches = (m) => landsAt(m, LEAP);
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));

/* ------------------------------------------------------------ how he stands ------------------------------------------------------------ */

const CALM = stance({ lean: -0.02, crouch: 0.02, rx: -0.5, ry: 0, rz: 0.5, re: -0.9, lx: -0.5, ly: 0, lz: 0.5, le: -0.9, x0: -0.11, z0: 0.02, x1: 0.11, z1: -0.02, hx: -0.06 });
const UP = stance({ lean: 0.05, crouch: 0.1, twist: 0.08, x0: -0.12, z0: 0.14, x1: 0.13, z1: -0.14, hx: 0 }, CALM);
const STRUCK = stance({ lean: -0.16, twist: 0.2, roll: 0.06, crouch: 0.16, z0: 0.2, z1: -0.3, hx: -0.1, hz: 0.1 }, UP);
const square = { twist: 0, turn: 0, roll: 0, hy: 0, hz: 0 };
const COILS = stance({ ...square, lean: 0.14, twist: 0.5, turn: 0.3, crouch: 0.24, hy: -0.3 }, UP);
const WHIRLS = stance({ ...square, lean: -0.04, crouch: 0.06, x0: -0.1, z0: 0.05, x1: 0.1, z1: -0.05 }, UP);
const BRACED = stance({ ...square, lean: -0.1, crouch: 0.14, fwd: -0.03, x0: -0.2, z0: 0.12, x1: 0.2, z1: -0.16, hx: -0.16 }, UP);
const DIPS = stance({ lean: 0.18, crouch: 0.22, hx: -0.1 }, BRACED);
const READY = stance({ ...square, lean: 0.2, crouch: 0.34, fwd: -0.04, z0: 0.06, z1: 0.02, hx: -0.14 }, UP);
const OVER = stance({ ...square, lean: 0.42, crouch: 0.1, z0: 0.02, z1: -0.02, hx: 0.3 }, UP);
const LANDS = stance({ ...square, lean: 0.24, crouch: 0.38, x0: -0.2, z0: 0.16, x1: 0.2, z1: -0.14, hx: -0.16 }, UP);
/** One foot before the other, and his eye on the far end of it. */
const ONWIRE = stance({ ...square, lean: -0.02, crouch: 0.06, x0: -0.01, z0: 0.3, x1: 0.01, z1: -0.24, hx: 0.06 }, UP);
const WOBBLE = stance({ roll: 0.16, side: 0.03, hz: -0.14 }, ONWIRE);
const WOBBLES = stance({ roll: -0.16, side: -0.03, hz: 0.14 }, ONWIRE);
const TROTS = stance({ lean: 0.14, crouch: 0.08, z0: 0, z1: 0 }, ONWIRE);
const TADA = stance({ ...square, lean: -0.12, crouch: 0.03, x0: -0.08, z0: 0.1, x1: 0.08, z1: -0.1, hx: -0.16 }, UP);

/* And the one they are known for (src/entities/grand/specials/farrows.js has when she is where). */
const CUPS = stance({ ...square, lean: 0.06, crouch: 0.3, x0: -0.18, z0: 0.06, x1: 0.18, z1: -0.04, hx: -0.1 }, UP);
const SINKS = stance({ lean: 0.1, crouch: 0.4 }, CUPS);
const THROWS = stance({ lean: -0.16, crouch: 0, hx: -0.5 }, CUPS);
const RUNS = stance({ ...square, lean: 0.26, crouch: 0.06, x0: -0.06, z0: 0, x1: 0.06, z1: 0, hx: -0.66 }, UP);
const UNDER = stance({ lean: -0.1, crouch: 0.04, hx: -0.56 }, CUPS);
const CATCHES = stance({ lean: 0.16, crouch: 0.42, x0: -0.22, z0: 0.16, x1: 0.22, z1: -0.14, hx: 0.1 }, UNDER);
Object.assign(FLIES, {
  rows: [[-1.15, null], [-0.74, CUPS], [-0.4, CUPS], [-0.1, SINKS], [0.05, THROWS, 'in'], [0.14, THROWS], [0.24, RUNS], [0.7, RUNS], [0.79, UNDER], [0.85, UNDER], [0.93, CATCHES, 'out'], [1.08, CATCHES], [1.3, TADA], [1.75, TADA], [2.2, null]],
  more: [
    [-1.15, null], [-0.78, { jug: 0, bend: 0.3, armx: 12, army: 13, ank: 1 }], [-0.4, { jug: 0, bend: 0.34, armx: 9, army: 17, ank: 1, hx: -0.4 }], [-0.1, { jug: 0, bend: 0.5, armx: 13, army: 2, armz: -4, ank: 1, hx: -0.5 }],
    [0.04, { jug: 0, bend: 0, armx: 5, army: 23, ank: 0.6, hx: -0.5 }, 'in'], [GONE[0], { jug: 0, rise: 200, armx: 4, army: 23, reach: 1, hx: -0.6 }, 'out'], [0.24, { jug: 0, rise: 200, armx: 4, army: 23, runs: 1 }], [GONE[1], { jug: 0, rise: 200, armx: 16, army: 12, runs: 1 }], [0.72, { jug: 0, rise: 110, armx: 16, army: 13, runs: 0.5, reach: 0.6 }, 'lin'],
    [0.85, { jug: 0, armx: 17, army: 13, reach: 1 }, 'lin'], [0.93, { jug: 0, bend: 0.5, lean: 0.3, armx: 16, army: 7, ank: 1 }, 'out'], [1.08, { jug: 0, bend: 0.46, lean: 0.26, armx: 16, army: 7, ank: 1 }], [1.3, { jug: 0, armx: 13, army: 18, th: 1, hx: -0.2 }], [1.75, { jug: 0, armx: 13, army: 18, th: 1 }], [2.2, null],
  ],
});

/* ------------------------------------------------------------ and how she does ------------------------------------------------------------ */

/**
 * What is not in a stance of his. Hers: `rise`, how far off his shoulders she is; `bend` her knees; `lean`, `twist`, `roll`; `hx`, `hy` her head; her hands at (armx, army, armz) from her waist,
 * either side alike; `puff`: her right one is before her mouth; `tuck`; `one`: she is on her left foot. His hands: `th`, at (tx, ty, tz); `ank`, about her ankles; `reach`, up for
 * her. Both of them: `jug` the clubs go round; `wheel` they are out in a ring, `wr` off and `wh` up, and `wa` round; `spin`; `flip`, `hop`, `far`; `runs`.
 */
const REST = { rise: 0, bend: 0.06, lean: 0, twist: 0, roll: 0, hx: 0, hy: 0, armx: 16, army: 11, armz: 1, puff: 0, tuck: 0, one: 0, th: 0, tx: 18, ty: 36, tz: 1, ank: 0, reach: 0, jug: 1, wheel: 0, wr: 20, wh: 50, flip: 0, hop: 0, far: 0, runs: 0 };
const HELD = { jug: 0 };
const OUT = { jug: 0, armx: 18, army: 10, armz: 0, th: 1 };
const FLUNG = { ...OUT, wheel: 1, wr: 4 * M, wh: 1.5 * M };
export const MOVES = {
  pinwheel: {
    wind: 1.15,
    rows: [[-1.15, null], [-0.72, COILS], [-0.3, COILS], [-0.04, WHIRLS], [0.7, WHIRLS], [0.86, LANDS, 'out'], [1.3, null]],
    more: [[-1.15, null], [-0.76, { ...HELD, twist: 0.7, bend: 0.34, armx: 7, army: 7, armz: 6, th: 1, tx: 9, ty: 27, tz: 9 }], [-0.3, { ...HELD, twist: 0.9, bend: 0.38, armx: 6, army: 7, armz: 6, th: 1, tx: 8, ty: 27, tz: 9 }], [-0.1, { ...OUT, wheel: 0.3, wh: 46 }], [0.06, FLUNG, 'out'], [0.52, FLUNG], [0.82, { ...OUT, wheel: 0, wh: 46 }, 'io'], [0.9, OUT], [1.3, null]],
  },
  clubtoss: {
    wind: 1.4,
    rows: [[-1.4, null], [-0.96, BRACED], [-0.62, BRACED], [-0.42, DIPS, 'out'], [-0.1, DIPS], [0.3, BRACED], [0.9, BRACED], [1.3, null]],
    more: [[-1.4, null], [-0.98, { ...HELD, ank: 0.9, lean: -0.22, bend: 0.16, armx: 11, army: 18, armz: -6, hx: 0.1 }], [-0.62, { ...HELD, ank: 0.9, lean: -0.3, bend: 0.24, armx: 10, army: 18, armz: -8, hx: 0.16 }], [-0.44, { ...HELD, ank: 1, lean: 0.34, bend: 0.1, armx: 9, army: 12, armz: 13 }, 'in'], [-0.1, { ...HELD, ank: 1, lean: 0.3, bend: 0.12, armx: 13, army: 6, armz: 9 }], [0.34, { ...HELD, ank: 0.9, armx: 15, army: 14, armz: 4, hx: -0.3 }], [0.92, { ...HELD, ank: 0.9, armx: 13, army: 15, armz: 3, hx: -0.3 }], [1.3, null]],
  },
  somersault: {
    wind: 1.3,
    rows: [[-1.3, null], [-0.94, TADA], [-0.78, TADA], [-0.5, READY], [-0.4, READY], [-0.3, OVER, 'in'], [-0.06, OVER], [0.03, LANDS, 'in'], [0.26, LANDS], [0.5, TADA, 'out'], [0.72, TADA], [1.2, null]],
    more: [
      [-1.3, null], [-0.94, { ...HELD, armx: 11, army: 20, th: 1, tx: 17, ty: 44 }], [-0.78, { ...HELD, armx: 11, army: 20, th: 1, tx: 17, ty: 44 }], [-0.5, { ...HELD, bend: 0.46, lean: 0.3, armx: 13, army: 3, armz: -6, th: 1, tx: 14, ty: 24, tz: -8 }], [-0.4, { ...HELD, bend: 0.5, lean: 0.34, armx: 13, army: 3, armz: -7, th: 1, tx: 14, ty: 24, tz: -8 }],
      [-0.3, { ...HELD, bend: 0.3, lean: 0.4, armx: 9, army: 9, armz: 9, ank: 1, tuck: 0.3, hop: 16, flip: 0.1, far: 0.12 }], [-0.02, { ...HELD, bend: 0.44, lean: 0.4, armx: 11, army: 8, armz: 8, ank: 1, tuck: 0.3, hop: 3, flip: 0.98, far: 0.98 }, 'lin'], [0.01, { ...HELD, bend: 0.5, lean: 0.3, armx: 14, army: 9, ank: 1, flip: 1, far: 1 }, 'lin'],
      [0.26, { ...HELD, bend: 0.5, lean: 0.24, armx: 16, army: 8, ank: 1, flip: 1, far: 1 }], [0.5, { ...HELD, armx: 13, army: 18, th: 1, tx: 17, ty: 44, flip: 1, far: 1 }, 'out'], [0.72, { ...HELD, armx: 13, army: 18, th: 1, tx: 17, ty: 44, flip: 1, far: 1 }], [1.2, { flip: 1, far: 1 }],
    ],
  },
  firebreath: {
    wind: 1.25,
    rows: [[-1.25, null], [-0.8, BRACED], [-0.1, BRACED], [0.04, DIPS, 'in'], [0.62, DIPS], [1.2, null]],
    more: [[-1.25, null], [-0.84, { ...HELD, ank: 1, armx: 15, army: 12 }], [-0.56, { ...HELD, ank: 1, puff: 1, lean: -0.24, hx: -0.5, armx: 14, army: 5 }], [-0.12, { ...HELD, ank: 1, puff: 1, lean: -0.4, hx: -0.56, bend: 0.2, armx: 14, army: 5 }], [0.02, { ...HELD, ank: 1, puff: 1, lean: 0.44, hx: 0.3, armx: 15, army: 8, armz: -5 }, 'in'], [0.6, { ...HELD, ank: 1, puff: 1, lean: 0.5, hx: 0.3, armx: 15, army: 8, armz: -5 }], [0.8, { ...HELD, ank: 0.6, armx: 15, army: 11 }], [1.2, null]],
  },
  tightrope: {
    wind: 1.2,
    rows: [[-1.2, null], [-0.86, ONWIRE], [-0.66, WOBBLE], [-0.4, WOBBLES], [-0.18, ONWIRE], [0, TROTS], [0.5, TROTS], [0.62, WOBBLE, 'out'], [0.78, WOBBLES], [0.94, ONWIRE], [1.4, null]],
    more: [[-1.2, null], [-0.88, OUT], [-0.66, { ...OUT, roll: -0.2, army: 12 }], [-0.4, { ...OUT, roll: 0.2, army: 12 }], [-0.18, OUT], [0, { ...OUT, runs: 1 }], [0.5, { ...OUT, runs: 1 }], [0.62, { ...OUT, roll: -0.24, lean: -0.14 }], [0.78, { ...OUT, roll: 0.2 }], [0.94, OUT], [1.4, null]],
  },
};
const overAt = ({ rows }) => rows[rows.length - 1][0];
/** How far round they have gone: back a little, and twice. */
const TURNS = 2;
export const spunAt = (s) => { const k = ramp(-0.3, 0.08, s) ** 1.6 * 0.24 + 0.76 * (1 - (1 - clamp((s + 0.02) / 0.8, 0, 1)) ** 1.5); return s < -0.3 || s > 0.78 ? 0 : TURNS * TAU * k; };
/** The four that are thrown: when they leave her hands, and when they are in them again. */
export const TOSS = { leaves: -0.44, turns: 0.2, back: 0.74 };

/* ------------------------------------------------------------ left to themselves, by how far into it they are, 0 to 1 ------------------------------------------------------------ */

const points = within(0.14, 0.3, 0.74, 0.9);
const goesRound = within(0.1, 0.22, 0.8, 0.92);
const bows = (u) => ramp(0.2, 0.36, u) * (1 - ramp(0.56, 0.72, u));
const shows = within(0.06, 0.18, 0.84, 0.95);
const looksUp = within(0.12, 0.34, 0.72, 0.9);
const mixed = (to, k) => Object.fromEntries(Object.keys(to).map((c) => [c, lerp(CALM[c], to[c], k)]));
const BOWED = stance({ lean: 0.2, crouch: 0.2, hx: 0.3 }, CALM);
const HEARS = stance({ lean: -0.12, hx: -0.62 }, CALM);
/** What she does, and the clubs, in each of them. */
const ALONE = [
  (u) => { const k = looksUp(u); return { jug: 1 - ramp(0.02, 0.1, u) * (1 - ramp(0.92, 0.99, u)), hx: -0.62 * k, lean: -0.08 * k, roll: 0.07 * k * sin(u * 31), armx: 13, army: 11 - 9 * k, th: 1, tx: 13, ty: 27 - 4 * k, tz: 5 }; },
  (u) => { const k = points(u); return { jug: 1 - shows(u), one: k, lean: 0.62 * k, hx: -0.5 * k, bend: 0.06, armx: 17, army: 12, armz: 1 + 5 * k, ank: shows(u) }; },
  (u) => { const k = goesRound(u); return { jug: 1 - shows(u), twist: TAU * 3 * smooth(ramp(0.2, 0.82, u)), armx: lerp(16, 5, k), army: lerp(11, 21, k), bend: 0.06, hx: -0.16 * k, ank: shows(u) }; },
  (u) => { const k = bows(u); return { jug: 1 - shows(u), lean: 0.66 * k, bend: 0.06 + 0.2 * k, hx: 0.3 * k, armx: 17, army: lerp(13, 6, k), armz: lerp(1, -5, k), th: 1, tx: 17, ty: lerp(40, 30, k), tz: 2 }; },
];

export const FARROWS_KIND = {
  calm: CALM, up: UP, run: { lean: 0.16, crouch: 0.1 },
  habits: [({ into: u }) => mixed(HEARS, looksUp(u)), ({ into: u }) => ({ hx: lerp(CALM.hx, 0.06, points(u)) }), ({ into: u }) => ({ crouch: CALM.crouch + 0.06 * goesRound(u) }), ({ into: u }) => mixed(BOWED, bows(u))],
  blows: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, [UP, UP, { hold: overAt(O), back: 0 }]])),
  stagger: STRUCK, beat: { breaths: 1.4, every: 9, slouch: 0 },
  each: (m, dt, C, s, wind, blow) => both(m, now(m, C, s, wind, blow), s, blow, C),
  fall: { gone: 0 },
};
function now(m, C, s, wind, blow) {
  const O = MOVES[blow];
  if (O && s != null) { const N = { ...along(O.more, REST, s, wind, O.wind), s, blow }; if (s >= 0.01 && N.flip >= 0.999) N.flip = 0; return N; }
  if (m.special && !m.special.broken) {
    const c = specialKeys(m, FLIES.more);
    if (c) { const [a, b, k] = c; const N = { ...REST, ...a }; const to = { ...REST, ...b }; for (const q in N) N[q] += (to[q] - N[q]) * k; return { ...N, s: m.special.s, flies: true }; }
  }
  const i = FARROWS_KIND.habits.indexOf(m.fighting?.one);
  const k = i < 0 ? 0 : min(1, (m.fighting.habit || 0) * 1.02);
  const N = { ...REST };
  if (k > 0.01) { const to = ALONE[i](C.into ?? 0); for (const q in to) N[q] = lerp(N[q], to[q], k); if (i === 2) N.twist = to.twist; }
  if (m.state === 'stagger') Object.assign(N, { jug: 0, roll: 0.22, lean: -0.2, bend: 0.24, armx: 17, army: 15, ank: 0 });
  return N;
}

/* ------------------------------------------------------------ where a limb goes ------------------------------------------------------------ */

const [_v, _w, _d, _e, _f, _g, _x, _y, _z] = Array.from({ length: 9 }, () => new Vector3());
const [_q, _r, _inv] = [new Quaternion(), new Quaternion(), new Quaternion()];
const _m = new Matrix4();
const [X, Y, Z] = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
/** Turned so that its length (which is down) goes along `down`, and its front the way of `ahead` as near as that lets it. */
function along2(out, down, ahead) {
  _y.copy(down).negate().normalize();
  _z.copy(ahead).addScaledVector(_y, -ahead.dot(_y));
  if (_z.lengthSq() < 1e-6) _z.set(0, 0, 1).addScaledVector(_y, -_y.z);
  _z.normalize();
  return out.setFromRotationMatrix(_m.makeBasis(_x.crossVectors(_y, _z), _y, _z));
}
/** Two bones of `l1` and `l2` from `from` to `to`, the joint between them the way of `bends` (all in the model); `turn`: 1 where they bend forward, -1 where back. Gives how the second is turned, and leaves where it ends in `to`. */
function limb(upper, lower, held, from, to, l1, l2, bends, turn, out) {
  _d.copy(to).sub(from);
  const far = clamp(_d.length(), abs(l1 - l2) + 0.01 * U, (l1 + l2) * 0.998);
  _d.normalize();
  const c = clamp((l1 * l1 + far * far - l2 * l2) / (2 * l1 * far), -1, 1);
  _e.copy(bends).addScaledVector(_d, -bends.dot(_d)).normalize();
  _f.copy(_d).multiplyScalar(l1 * c).addScaledVector(_e, l1 * sqrt(1 - c * c));
  to.copy(from).addScaledVector(_d, far);
  _g.copy(to).sub(from).sub(_f);
  _e.multiplyScalar(turn);
  along2(_q, _f, _e);
  along2(out, _g, _e);
  upper.quaternion.copy(_inv.copy(held).invert()).multiply(_q);
  lower.quaternion.copy(_inv.copy(_q).invert()).multiply(out);
  return out;
}
/** A fist round something that goes the way of `dir`: `held` is how its forearm is turned in the model. */
function fistOn(hand, held, dir) {
  _v.set(0, -1, 0).applyQuaternion(held);
  _y.copy(_v).negate().addScaledVector(dir, _v.dot(dir));
  if (_y.lengthSq() < 0.01) return;
  _y.normalize();
  _q.setFromRotationMatrix(_m.makeBasis(_x.crossVectors(_y, dir), _y, _z.copy(dir)));
  hand.quaternion.copy(_inv.copy(held).invert()).multiply(_q);
}

/* ------------------------------------------------------------ the ring of six ------------------------------------------------------------ */

/** How long it takes one of them to go all the way round; and where in that it leaves each hand, and comes to the next: his right, her right, her left, his left. */
const ROUND = 3;
const LEGS = [[0.04, 0.3, 0, 1, 10, 11], [0.34, 0.56, 1, 2, 18, 0], [0.6, 0.86, 2, 3, 10, 11], [0.9, 1, 3, 0, 3, 0]];
/** What a hand does about it: a small round, and up as it throws. */
const beat = (t, i) => { const a = (t / ROUND) * CLUBS * TAU + [0, -2, 2.2, 1][i]; return [1.1 * cos(a), 2 * sin(a)]; };
/** Where club `i` is, out of the four hands (`H`, in the model) and the way that what they hold points. */
function ringAt(i, t, H, out, dir) {
  const u = (((t / ROUND + i / CLUBS) % 1) + 1) % 1;
  const leg = LEGS.find(([a, b]) => u >= a && u < b);
  if (!leg) { const h = H[u < 0.04 ? 0 : u < 0.34 ? 1 : u < 0.6 ? 2 : 3]; dir.copy(h.dir); return out.copy(h.at); }
  const [a, b, from, to, high, wide] = leg;
  const k = (u - a) / (b - a);
  out.copy(H[from].at).lerp(H[to].at, k);
  out.y += 4 * high * k * (1 - k) * U;
  out.x += (from === 0 ? 1 : -1) * wide * sin(PI * k) * U;
  out.z += 3 * sin(PI * k) * U;
  // Once over on the way, whichever way it is going.
  const tilt = (h) => atan2(h.dir.x, h.dir.y);
  const a0 = tilt(H[from]), a1 = tilt(H[to]);
  const r = lerp(a0, a1 - TAU, smooth(k));
  dir.set(sin(r), cos(r), lerp(H[from].dir.z, H[to].dir.z, k)).normalize();
  return out;
}

/* ------------------------------------------------------------ the two of them ------------------------------------------------------------ */

const HANDS = [0, 1, 2, 3].map(() => ({ at: new Vector3(), dir: new Vector3() }));
/** Which hand each of them is in, when it is in one, and how far over. */
const HAS = [[1, 0.52], [1, 0.02], [2, 0.52], [2, 0.02], [0, 0.34], [3, 0.34]];
const LEG = (T.thigh + T.shin) * U;
const [_hip, _chest] = [new Vector3(), new Vector3()];
const [_hipQ, _bodyQ, _fore] = [new Quaternion(), new Quaternion(), new Quaternion()];
const _feet = [new Vector3(), new Vector3()];
const _dir = new Vector3();
const _pos = new Vector3();
const _sum = new Vector3();

/** Stands her on him. `lies`: how far she is instead in his arms. */
function stands(m, N, t, lies = 0) {
  const { parts: p } = m.model;
  STANDS_AT.forEach((x, i) => placed(m, p.body, _feet[i], x * U, STANDS[1] * U, STANDS[2] * U));
  const face = atan2(-(_feet[1].z - _feet[0].z), _feet[1].x - _feet[0].x);
  // She is upright whatever he is, or nearly: she goes a third of the way with him.
  const tips = (p.hip.rotation.x + p.body.rotation.x) * 0.3;
  const sway = 0.02 * sin(t * 1.7) + 0.012 * sin(t * 2.9);
  _hipQ.setFromAxisAngle(Y, face * 0.8 + N.twist).multiply(_r.setFromAxisAngle(X, 0.45 * (N.lean + tips))).multiply(_r.setFromAxisAngle(Z, N.roll + sway));
  const both = 1 - N.one * 0.999;
  const wide = (STANDS[0] - T.leg[0]) * both;
  const tall = sqrt(max(1, ((LEG / U) * (1 - 0.72 * N.bend)) ** 2 - wide * wide));
  _hip.copy(_feet[0]).lerp(_feet[1], 0.5 * both);
  _hip.y += (T.sole - T.leg[1] + tall + N.rise) * U;
  _v.set(0.5 * sin(t * 1.7) + 6 * N.roll, 0, -5.5 * sin(N.lean) - 1.5 * N.bend).multiplyScalar(U).applyAxisAngle(Y, face * 0.8);
  _hip.add(_v);
  if (lies > 0) {
    // Across his arms, her head to his right, her knees over the other one.
    _pos.copy(placed(m, p.body, _v, 3.4 * U, 6.4 * U, 9.6 * U));
    _q.setFromRotationMatrix(_m.makeBasis(_x.set(0, 0, 1), _y.set(0.84, 0.54, 0).normalize(), _z.crossVectors(_x, _y).normalize()));
    _pos.addScaledVector(_y, -5 * U);
    _hipQ.slerp(_q, lies);
    _hip.lerp(_pos, lies);
  }
  p.tHip.position.copy(_hip);
  p.tHip.quaternion.copy(_hipQ);
  _bodyQ.setFromAxisAngle(X, 0.55 * (N.lean + tips) * (1 - lies) + 0.3 * lies);
  p.tBody.quaternion.copy(_bodyQ);
  _bodyQ.premultiply(_hipQ);
  _chest.copy(_y.set(0, T.waist * U, 0)).applyQuaternion(_hipQ).add(_hip);
  p.tHead.rotation.set(N.hx - 0.5 * tips, N.hy, 0.03 * sin(t * 1.3));

  /* Her feet: on the pads; or under her, in the air; or the one of them behind her. */
  const air = max(ramp(0, 5, N.rise), lies);
  for (const [i, k, s] of [[0, 'L', -1], [1, 'R', 1]]) {
    const from = _w.set(s * T.leg[0] * U, T.leg[1] * U, 0).applyQuaternion(_hipQ).add(_hip);
    const on = _feet[i].add(_v.set(0, T.sole * U, 0));
    const tuck = max(0.14 * air, N.tuck, lies * (i ? 0.5 : 0.42));
    _v.set(s * T.leg[0] * U, T.leg[1] * U - LEG * (1 - 1.1 * tuck), LEG * (lies ? 0.5 * lies : 0.06 - 0.16 * (i ? 1 : 0))).applyQuaternion(_hipQ).add(_hip);
    on.lerp(_v, air);
    if (i && N.one > 0) on.lerp(_v.set(2.2 * U, 2.6 * U, -LEG * 0.97).applyQuaternion(_r.setFromAxisAngle(Y, face * 0.8 + N.twist)).add(_hip), N.one);
    const ahead = _g.set(s * 0.25, 0, 1).applyQuaternion(_hipQ).clone();
    limb(p[`tLeg${k}`], p[`tKnee${k}`], _hipQ, from, on, T.thigh * U, T.shin * U, ahead, 1, _fore);
    // Flat on him; pointed when it is not.
    const point = max(air, i ? N.one : 0);
    _q.setFromAxisAngle(Y, face * 0.8 + N.twist + s * 0.14);
    p[`tFoot${k}`].quaternion.copy(_inv.copy(_fore).invert()).multiply(_q).slerp(_r.setFromAxisAngle(X, 1.1), point);
  }

  /* And her hands. */
  for (const [i, k, s] of [[1, 'R', 1], [2, 'L', -1]]) {
    const from = _w.set(s * T.shoulder[0] * U, T.shoulder[1] * U, 0).applyQuaternion(_bodyQ).add(_chest);
    const [a, b] = beat(t, i);
    _pos.set(lerp(N.armx, 14 + a, N.jug), lerp(N.army, 12 + b, N.jug), lerp(N.armz, 5, N.jug));
    if (s > 0 && N.puff > 0) _pos.lerp(_v.set(2.6, 13.2, 10.5), N.puff);
    if (lies > 0) _pos.lerp(s < 0 ? _v.set(7, 13, 3) : _v.set(-1, 3.4, 4), lies);
    const to = _pos.set(s * _pos.x, _pos.y, _pos.z).multiplyScalar(U).applyQuaternion(_bodyQ).add(_chest);
    const bends = _g.set(s * 0.45, -0.7, -0.6).applyQuaternion(_bodyQ).clone();
    limb(p[`tArm${k}`], p[`tElbow${k}`], _bodyQ, from, to, T.arm * U, T.fore * U, bends, -1, _fore);
    const H = HANDS[i];
    H.at.copy(to);
    // What is in it goes up, and out a little; before her mouth it goes ahead.
    H.dir.set(s * 0.36, 1, 0.1);
    if (s > 0 && N.puff > 0) H.dir.lerp(_v.set(0.1, 0.3, 1), N.puff);
    H.dir.applyQuaternion(_bodyQ).normalize();
    fistOn(p[`tHand${k}`], _fore, H.dir);
  }
}
const STANDS_AT = [-STANDS[0], STANDS[0]];

/** His hands: under the clubs; or out; or about her ankles; or up, for her. */
function hands(m, N, t) {
  const { parts: p } = m.model;
  const jug = smooth(clamp(N.jug, 0, 1));
  for (const [i, k, s] of [[0, 'R', 1], [3, 'L', -1]]) {
    const [a, b] = beat(t, i);
    if (N.th > 0) handTo(m, k, placed(m, p.hip, _v, s * N.tx * U, (N.ty - B.hip) * U, N.tz * U), smooth(min(1, N.th)), 0.5, 0);
    if (N.ank > 0) handTo(m, k, placed(m, p.body, _v, s * (STANDS[0] + 3) * U, (STANDS[1] + 2.4) * U, 2.4 * U), smooth(min(1, N.ank)), 1, 0);
    if (N.reach > 0) handTo(m, k, placed(m, p.body, _v, s * 7 * U, 28 * U, 2 * U), smooth(min(1, N.reach)), 0.6, 0);
    if (jug > 0) handTo(m, k, placed(m, p.body, _v, s * (10.6 + a) * U, (4.6 + b) * U, 8.6 * U), jug, 0.3, 0);
  }
}
/** And what they have hold of. */
function holds(m, N) {
  const { root, parts: p } = m.model;
  for (const [i, k, s] of [[0, 'R', 1], [3, 'L', -1]]) {
    const H = HANDS[i];
    placeOf(p[`elbow${k}`], root, _m);
    _fore.setFromRotationMatrix(_m);
    H.at.set(0, -B.grip * U, 0).applyMatrix4(_m);
    H.dir.set(s * (0.42 + 0.5 * N.ank), 1, 0.16 - 0.1 * N.th).normalize();
    fistOn(p[`hand${k}`], _fore, H.dir);
  }
}

/** How far round and over the whole of them has gone, about the middle of them. */
const _mid = new Vector3();
function carries(m, N, spin) {
  const { parts: p, fighter: F } = m.model;
  const over = N.flip * TAU;
  const far = N.far > 0 && N.blow === 'somersault' ? (carriedOn(m, LEAP, N.far, N.s) / GRAND_BOSSES.farrows.scale) : 0;
  const k = clamp(N.flip, 0, 1);
  const hop = (N.hop + 15 * sin(PI * k)) * U;
  if (!spin && !over && !far && !hop) return 0;
  _mid.set(0, 38 * U, 0);
  _q.setFromAxisAngle(Y, spin).multiply(_r.setFromAxisAngle(X, over));
  for (const o of [F.base, p.tHip, ...p.clubs]) {
    o.position.sub(_mid).applyQuaternion(_q).add(_mid);
    o.position.y += hop;
    o.position.z += far;
    o.quaternion.premultiply(_q);
  }
  return far;
}

function both(m, N, s, blow, C) {
  const { parts: p, walk: W } = m.model;
  const t = clock(m);
  const spin = blow === 'pinwheel' && s != null ? spunAt(s) : 0;
  hands(m, N, t);
  stands(m, N, t);
  holds(m, N);
  const gone = N.flies && N.s > GONE[0] - 0.06 && N.s < GONE[1];
  p.tHip.visible = !gone;
  clubs(m, N, t, spin, N.flies ? N.s : null, blow === 'clubtoss' ? s : null);

  /* His feet, when they are not simply on the floor. */
  const flown = N.hop > 0.5 || (N.flip > 0 && N.flip < 1);
  if (flown) for (const k of ['L', 'R']) { p[`leg${k}`].rotation.x -= 0.7 * min(1, N.hop / 10 + sin(PI * clamp(N.flip, 0, 1))); p[`knee${k}`].rotation.x += 1.1 * min(1, N.hop / 10 + sin(PI * clamp(N.flip, 0, 1))); }
  const round = spin > 0.3 && spin < TURNS * TAU - 0.05 ? 1 : 0;
  const runs = N.runs > 0.01 ? 1 : 0;
  W.legs.forEach((G, i) => {
    const k = i ? 'R' : 'L';
    if (round) { const a = max(0, sin(spin * 1.5 + i * PI)); p[`leg${k}`].rotation.x -= 0.4 * a; p[`knee${k}`].rotation.x += 0.7 * a; }
    if (runs) { const a = N.s * 17 + i * PI; p[`leg${k}`].rotation.x += N.runs * (0.58 * sin(a) - 0.16); p[`knee${k}`].rotation.x += N.runs * (0.14 + 0.8 * max(0, cos(a))); }
  });
  const far = carries(m, N, spin);
  p.clubs.forEach((o, i) => burns(o, i, t, 1));
  const free = flown || round || runs || far > 0.05 ? 1 : 0;
  W.soft = free ? 0 : 0.02;
  for (const G of W.legs) { G.held = free; G.tilt = p.hip.rotation.x; }
}

const _out = new Vector3();
function clubs(m, N, t, spin, flies, tossed) {
  const { parts: p } = m.model;
  const jug = clamp(N.jug, 0, 1);
  const wheel = smooth(clamp(N.wheel, 0, 1));
  p.clubs.forEach((o, i) => {
    const [h, over] = HAS[i];
    const H = HANDS[h];
    const s = h < 2 ? 1 : -1;
    // In the hand: two of them lie a little apart.
    _dir.copy(H.dir).applyAxisAngle(Z, -s * (over - 0.3) * (i < 4 ? 1 : 0));
    _pos.copy(H.at).addScaledVector(_dir, 0.4 * U);
    if (jug > 0) { ringAt(i, t, HANDS, _sum, _out); _pos.lerp(_sum, smooth(jug)); _dir.lerp(_out, smooth(jug)); if (_dir.lengthSq() < 1e-4) _dir.set(0, 1, 0); _dir.normalize(); }
    if (wheel > 0) {
      const a = (i / CLUBS) * TAU;
      _pos.lerp(_sum.set(sin(a) * N.wr * U, N.wh * U, cos(a) * N.wr * U), wheel);
      _dir.lerp(_out.set(sin(a), 0.16, cos(a)), wheel).normalize();
    }
    o.position.copy(_pos);
    o.quaternion.setFromUnitVectors(Y, _dir);
    const away = (flies != null && flies > GONE[0] - 0.06 && flies < GONE[2]) || (tossed != null && i < 4 && tossed > TOSS.leaves && tossed < TOSS.back);
    o.visible = !away;
  });
}
function burns(o, i, t, k) {
  const f = o.userData.fire;
  f.visible = k > 0.02;
  f.scale.set(k * (1 + 0.1 * sin(t * 23 + i)), max(0.02, k * (1 + 0.2 * sin(t * 17 + i * 2) + 0.1 * sin(t * 41 + i))), k * (1 + 0.1 * cos(t * 21 + i)));
  // Fire goes up, whatever it is on the end of; or nearly.
  _dir.set(0, 1, 0).applyQuaternion(o.quaternion).multiplyScalar(0.55).add(Y).normalize();
  f.quaternion.copy(_inv.copy(o.quaternion).invert()).multiply(_q.setFromUnitVectors(Y, _dir)).multiply(_r.setFromAxisAngle(Y, floor(t * 9 + i * 0.4) * 2.4));
}

/* ------------------------------------------------------------ and how it ends ------------------------------------------------------------ */

/** Her foot goes; she is in the air; she is not on the floor. He goes down on his knee with her, and it is a while before either of them looks up. */
export const DONE = { slips: 0.3, caught: 0.92, kneels: [0.86, 1.5], looks: [1.7, 2.2], out: [1.2, 3.1], gone: 4 };
const REELS = stance({ lean: -0.06, roll: -0.08, crouch: 0.08, x0: -0.14, z0: 0.16, x1: 0.16, z1: -0.16, hx: -0.5 }, STRUCK);
const HAS_HER = stance({ ...square, lean: -0.06, crouch: 0.16, x0: -0.16, z0: 0.14, x1: 0.16, z1: -0.12, hx: 0.3 }, UP);
const KNEELS = stance({ ...square, lean: 0.06, crouch: 0.44, fwd: -0.06, x0: -0.14, z0: 0.3, x1: 0.14, z1: -0.34, hx: 0.3 }, UP);
const LOOKS = stance({ lean: 0.12, hx: 0.44, hy: -0.34, hz: -0.1 }, KNEELS);
const DROPS = [[30, 26], [38, -14], [-36, 20], [-29, -22], [27, 2], [-30, -2]];
export function catches(m, dt, u) {
  const { parts: p, root } = m.model;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  m.avx = m.avz = m.yawRate = 0;
  if (m.model.walk) { m.model.walk.drop = 0; for (const L of m.model.walk.legs) L.held = L.tilt = 0; }
  if (m.man) m.man.up = 1;
  let pose = mix(STRUCK, REELS, smooth(ramp(0, 0.3, u)));
  pose = mix(pose, HAS_HER, smooth(ramp(0.4, 0.86, u)));
  pose = mix(pose, KNEELS, smooth(ramp(...DONE.kneels, u)));
  pose = mix(pose, LOOKS, smooth(ramp(...DONE.looks, u)));
  const C = poseFighter(m, dt, pose, { t: clock(m) + u, hk: 0, look: 0, rate: 16, calm: 0, breaths: 1 });
  Object.assign(C, { hk: 0, pace: 0 });
  hangCloth(m, dt);
  const t = clock(m);
  const lies = smooth(ramp(DONE.slips, DONE.caught, u));
  const k = ramp(DONE.slips, DONE.caught, u);
  const N = { ...REST, jug: 0, bend: 0.2 * ramp(0, 0.2, u), roll: 0.2 * sin(u * 16) * (1 - k), lean: 0.3 * k * (1 - k), armx: 17, army: 14, hx: lerp(-0.3, 0.2, k), hy: -0.6 * lies, rise: 16 * sin(PI * k) };
  p.tHip.visible = true;
  stands(m, N, t, lies);
  // One arm under her shoulders, the other under her knees.
  const has = smooth(ramp(0.5, DONE.caught - 0.04, u));
  handTo(m, 'R', placed(m, p.tBody, _v, 0, 6 * U, -3.6 * U), has, 0.5, 0);
  handTo(m, 'L', placed(m, p.tKneeR, _v, -2 * U, 0.6 * U, -2.6 * U), has, 0.5, 0);
  for (const h of ['handR', 'handL']) p[h].quaternion.slerp(_q.identity(), has);
  /* And nobody has the clubs: they come down, and go out, one after the other. */
  p.clubs.forEach((o, i) => {
    o.visible = true;
    const at = 0.06 + 0.05 * i;
    if (u < at && !m.letGo?.[`club${i}`]) return;
    letFall(m, `club${i}`, o, u, { from: at, long: 0.6 + 0.04 * i, to: [DROPS[i][0] * U, 2.3 * U, DROPS[i][1] * U], turn: [PI / 2, i * 1.3, 0], over: 8 * U, spins: 1 + (i & 1), rock: 0.1 });
  });
  p.clubs.forEach((o, i) => burns(o, i, t + u, 1 - ramp(0, 0.3, u - lerp(...DONE.out, i / (CLUBS - 1)))));
}

/* ------------------------------------------------------------ put together ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: B, fists: true, kind: FARROWS_KIND, gait: { stride: 0.9, lift: 0.13, wide: 0.05, swing: 0.3 },
  extra(p, hang) {
    const root = p.hip.parent;
    p.tHip = hang(root, [0, 60, 0], 'tHips');
    p.tBody = hang(p.tHip, [0, T.waist, 0], 'tChest');
    p.tHead = hang(p.tBody, T.neck, 'tHead');
    for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
      p[`tArm${k}`] = hang(p.tBody, [s * T.shoulder[0], T.shoulder[1], T.shoulder[2]], `tArm${k}`);
      p[`tElbow${k}`] = hang(p[`tArm${k}`], [0, -T.arm, 0], 'tFore');
      p[`tHand${k}`] = hang(p[`tElbow${k}`], [0, -T.fore, 0], `tHand${k}`);
      p[`tLeg${k}`] = hang(p.tHip, [s * T.leg[0], T.leg[1], 0], `tThigh${k}`);
      p[`tKnee${k}`] = hang(p[`tLeg${k}`], [0, -T.thigh, 0], 'tShin');
      p[`tFoot${k}`] = hang(p[`tKnee${k}`], [0, -T.shin, 0], `tFoot${k}`);
    }
    p.clubs = Array.from({ length: CLUBS }, (_, i) => { const o = hang(root, [0, 40, 0], 'club'); o.name = `club${i}`; o.userData.fire = hang(o, [0, CLUB.wick, 0], 'flame'); return o; });
  },
};
export function buildFarrows() {
  const model = buildMan(farrowsForm(), LOOK);
  const { parts: p, root } = model;
  model.walk.busy = /wind|pinwheel|clubtoss|somersault|firebreath|tightrope|recover|stagger/;
  p.strikers = p.clubs.map((node) => ({ node, kind: 'blade' }));
  p.bust = p.tHead;
  const still = { model, obj: root, t: 0, phase: 0, state: 'idle', baseScale: 1, avx: 0, avz: 0, yaw: 0, x: 0, y: 0, z: 0 };
  for (let i = 0; i < 40; i++) poseMan(still, 0.05, { t: 0 });
  return model;
}
