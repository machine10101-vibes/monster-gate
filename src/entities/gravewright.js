import { Euler, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { COURT } from '../data/greatMobs.js';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { flares, lights, plants, turned } from './bossFire.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { placeOf, strokePose } from './fighterMoves.js';
import { COFFIN, COFFIN_AT, CROWN, DEAD, DEAD_AT, GRAVE_BONES, GRAVE_U, gravewrightForm, HAT, HAT_AT, HINGE, JAW, SPADE, WEEP, WICKS } from './gravewrightForm.js';
import { handTo, layHand } from './handTo.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { mix } from './tornBlock.js';

/**
 * How Mortimer Vane, the Gravewright, goes about it (his body is src/entities/gravewrightForm.js). He walks as one walks behind a coffin,
 * and there is always a coffin: he has it on his back. He digs, he mows, he knocks on the ground until somebody answers, and he takes his
 * hat off to you, and the three lights on the brim of it go and find you. When he has thrown one coffin the next comes up out of the ground.
 * Left alone he takes your measure, gives you good day, turns a sod to see what is under it, and knocks at the lid behind him; and somebody
 * knocks back. When he is hard pressed they put their arms out. In the end he puts up his own spade and hangs his hat on it, and it is them
 * that take him in.
 */
const { sin, cos, max, min, abs, exp, PI } = Math;
const U = GRAVE_U;

const CALM = stance({ lean: 0.2, twist: 0.04, turn: 0.02, crouch: 0.03, rx: -0.01, ry: 0.02, rz: 0.40, re: -2.20, rb: -2.28, lx: -0.5, ly: 0.2, lz: 0.2, le: -1.9, x0: -0.02, z0: 0.05, x1: 0.02, z1: -0.05, hx: 0.06, hz: 0.04, ra: 0.11, rr: -0.26 });
const UP = stance({ lean: 0.34, twist: 0.3, turn: 0.14, crouch: 0.07, rx: -0.67, ry: 0, rz: -0.01, re: -1.05, rb: -0.88, two: 1, x0: -0.06, z0: 0.22, x1: 0.08, z1: -0.22, hx: -0.06, hy: -0.16, ra: 0.67, rr: 1.15, ly: 0.26 }, CALM);

/* What is more than a coil and a stroke. */
/** His hand is over his shoulder for it; it is over his head; and he has thrown it. */
export const REACH = stance({ lean: 0.3, tip: 0.08, twist: 0.1, turn: 0.04, crouch: 0.1, z0: 0.2, z1: -0.16, hx: 0.1, hy: 0.3, lx: -2.6, ly: 0, lz: 0.1, le: -1.6, rx: 0.10, rz: 0.65, re: -2.08, rb: -1.53, two: 0, ry: 0.18, ra: 0.25, rr: 0 }, UP);
const ALOFT = stance({ lean: -0.1, tip: -0.04, twist: -0.24, turn: -0.1, crouch: 0.02, z0: 0.28, z1: -0.24, hx: -0.1, hy: 0.2, lx: -2.9, ly: 0, lz: 0.1, le: -0.3, rx: 1.05, rz: -0.22, re: -1.97, rb: -0.63, two: 0, ry: 0.98, ra: 1.08, rr: 0 }, UP);
const CAST = stance({ lean: 0.56, tip: 0.18, twist: 0.5, turn: 0.28, crouch: 0.18, fwd: 0.08, z0: 0.46, z1: -0.32, hx: -0.2, hy: -0.2, lx: -1.4, ly: 0, lz: 0, le: -0.2, rx: 0.85, rz: 0.91, re: -0.10, rb: -2.09, two: 0, ry: -0.53, ra: 0.40, rr: 0 }, UP);
/** Down on one knee, his weight on the spade; and up a little, to see who is coming. */
const KNEELS = stance({ lean: 0.86, tip: 0.3, twist: 0.3, turn: 0.1, crouch: 0.42, fwd: 0.04, z0: 0.36, z1: -0.34, hx: -0.06, hy: 0.1, lx: -1.2, ly: 0, lz: 0.1, le: -0.4, rx: -0.68, rz: 0.24, re: -1.97, rb: -1.68, two: 0, ry: 0.13, ra: 0.19, rr: 0.34 }, UP);
const CALLS = stance({ lean: 0.4, tip: 0.14, twist: 0.1, turn: 0.04, crouch: 0.36, z0: 0.36, z1: -0.34, hx: -0.3, lx: -1.4, ly: -0.3, lz: 0.3, le: -0.6, rx: -0.49, rz: 0.38, re: -1.41, rb: -1.50, two: 0, ry: 0.05, ra: 0.01, rr: 0.18 }, UP);
/** His hat off, at the length of his arm; and as low a bow as anybody ever had from him. */
const DOFFS = stance({ lean: 0.04, tip: 0, twist: 0.14, turn: 0.04, crouch: 0.02, z0: 0.12, z1: -0.12, hx: 0, lx: -1.5, ly: 0, lz: 0.2, le: -0.6, rx: -0.27, rz: 0.25, re: -0.14, rb: -1.62, two: 0, ry: -0.24, ra: 0.06, rr: -0.04 }, UP);
const BOWS = stance({ lean: 0.98, tip: 0.36, twist: -0.24, turn: -0.1, crouch: 0.12, fwd: -0.06, z0: 0.34, z1: -0.2, hx: 0.26, lx: -0.6, ly: 0, lz: 0.9, le: -0.3, rx: 0.12, rz: 0.36, re: -1.92, rb: -1.45, two: 0, ry: 0.40, ra: 0.15, rr: -0.31 }, UP);
/** The blade is in; he puts his weight on the other end of it, and it comes up with what was over it. */
export const WRENCH = stance({ lean: 0.3, tip: 0.08, twist: 0.06, turn: 0, crouch: 0.24, fwd: -0.08, z0: 0.46, z1: -0.34, hx: -0.1, rx: -1.16, ry: -0.51, rz: -0.21, re: -0.17, rb: -0.53, two: 1, ra: 0.31, rr: 0.01, ly: 0.43 }, UP);

/** Half way round, and as far out as he can get it. */
export const MOWN = stance({ lean: 0.62, tip: 0.18, twist: 0.1, turn: 0, crouch: 0.2, fwd: 0.06, two: 1, z0: 0.36, z1: -0.16, hx: -0.1, rx: -1.55, ry: 0.48, rz: -0.62, re: -0.10, rb: 0.37, ra: -0.06, rr: 0.94, ly: 0.60 }, UP);

/* What he gets up to by himself, by how far into it he is, 0 to 1. */
/** How tall you are: his hand is out, at your knee, over your head; and he has it. */
const SIZES = [0.3, 0.38, 0.54, 0.6];
/** He has him by the brim; it is off; he is down; he comes up; it is on again. */
const GREETS = [0.24, 0.3, 0.42, 0.5, 0.6, 0.72];
/** The point is on the ground; his foot is on it; it is in; it is out; he has it before his eyes; and he tips it off. */
const DIGS = [0.24, 0.3, 0.4, 0.48, 0.56, 0.72, 0.78];
/** One, two, three; and one, two. */
const RAPS = [0.36, 0.41, 0.46];
const ANSWERS = [0.6, 0.64];
const bows = (u) => ramp(GREETS[2] - 0.02, GREETS[3], u) * (1 - ramp(GREETS[4] - 0.06, GREETS[4] + 0.02, u));
export const [PUTS, TREADS, LIFTS] = [
  stance({ lean: 0.5, tip: 0.16, twist: 0.2, turn: 0.1, crouch: 0.06, two: 1, rx: -0.50, ry: -0.22, rz: 1.10, re: -2.20, rb: 1.51, ra: -0.13, rr: -0.65, ly: 0.69, hx: 0.3, z0: 0.05, z1: 0.1 }, CALM),
  stance({ lean: 0.56, tip: 0.16, twist: 0.1, turn: 0.04, crouch: 0.12, two: 1, rx: -0.65, ry: -0.06, rz: 1.37, re: -2.20, rb: 1.50, ra: -0.11, rr: -0.33, ly: 0.45, hx: 0.34, z0: 0.0, x1: 0.06, z1: 0.3, u1: 0.5 }, CALM),
  stance({ lean: 0.12, twist: 0.2, turn: 0.08, crouch: 0.03, two: 1, rx: 0.39, ry: -0.30, rz: 0.94, re: -2.20, rb: -0.14, ra: -0.08, rr: -1.04, ly: -0.25, hx: 0.16, hy: -0.1, z0: 0.1, z1: -0.08 }, CALM),
];

export const GRAVEWRIGHT_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.44, crouch: 0.07, hx: -0.12 },
  habits: [
    (C) => { const k = ramp(SIZES[1], SIZES[2], C.into); const n = max(0, sin((C.into - SIZES[3]) * 60)) * ramp(SIZES[3], SIZES[3] + 0.01, C.into) * (1 - ramp(0.7, 0.71, C.into)); return { lean: 0.26 - 0.16 * k, twist: 0.24, turn: 0.1, lx: -1.3, ly: 0, lz: 0.1, le: -0.4, hx: 0.24 - 0.3 * k + 0.24 * n, hz: 0.16 * (1 - n), hy: -0.1 }; },
    (C) => { const k = bows(C.into); return { ...mix(DOFFS, BOWS, k), lean: lerp(0.06, 0.7, k), tip: 0.24 * k, two: 0, rx: CALM.rx, ry: CALM.ry, rz: CALM.rz, re: CALM.re, rb: CALM.rb, ra: CALM.ra, rr: CALM.rr }; },
    (C) => { const u = C.into; const T = mix(mix(PUTS, TREADS, ramp(DIGS[1], DIGS[1] + 0.05, u)), LIFTS, ramp(DIGS[3], DIGS[4], u)); T.u1 *= 1 - 0.74 * ramp(DIGS[1] + 0.05, DIGS[2], u); T.crouch += 0.05 * ramp(DIGS[1] + 0.05, DIGS[2], u) * (1 - ramp(DIGS[2], DIGS[3], u)); T.rr = (T.rr || 0) + 1.5 * ramp(DIGS[5], DIGS[6], u); return T; },
    (C) => { const w = ramp(0.48, 0.54, C.into) * (1 - ramp(0.68, 0.74, C.into)); return { lean: 0.14, twist: 0.2 * w, lx: -2.4, ly: 0, lz: 0.1, le: -1.8, hx: 0.02 - 0.1 * w, hy: -0.7 * w - 0.24, hz: 0.24 * w }; },
  ],
  blows: {
    // From over his hat to the ground two strides ahead of him, edge first.
    gravecleave: [
      stance({ lean: -0.16, tip: -0.08, twist: 0.2, turn: 0.1, crouch: 0.0, two: 1, z0: 0.24, z1: -0.24, hx: -0.12, hy: -0.16, rx: -1.94, ry: 0.36, rz: -0.24, re: -0.78, rb: -2.19, ra: -0.20, rr: -0.01, ly: 0.21 }, UP),
      stance({ lean: 0.72, tip: 0.2, twist: 0.06, turn: 0, crouch: 0.24, fwd: 0.08, two: 1, z0: 0.46, z1: -0.34, hx: -0.16, rx: -1.68, ry: -0.04, rz: -0.57, re: -0.44, rb: 0.61, ra: 0.00, rr: -0.01, ly: 0.48 }, UP), { swing: 0.2, late: 0.02, past: 0.02, hold: 0.4, back: 0.7 },
    ],
    // A scythe, as near as makes no matter.
    sodscythe: [
      stance({ lean: 0.36, tip: 0.1, twist: 0.9, turn: 0.46, crouch: 0.16, two: 1, fwd: -0.04, z0: 0.34, z1: -0.28, hy: -0.7, hx: 0, rx: -0.59, ry: -0.33, rz: -0.23, re: -1.62, rb: 1.61, ra: 0.95, rr: 0.04, ly: 0.76 }, UP),
      stance({ lean: 0.5, tip: 0.12, twist: -0.62, turn: -0.44, crouch: 0.2, two: 1, fwd: 0.08, z0: 0.12, z1: 0.26, hy: 0.4, hx: -0.04, rx: -1.08, ry: 0.41, rz: -0.26, re: -0.47, rb: 0.78, ra: -0.93, rr: 0.61, ly: 0.98 }, UP), { swing: 0.26, late: 0.04, past: 0.14, hold: 0.34, back: 0.7 },
    ],
    coffintoss: [ALOFT, CAST, { swing: 0.2, late: 0, past: 0.04, hold: 0.34, back: 0.8 }],
    restlesshands: [KNEELS, CALLS, { swing: 0.1, late: 0, past: 0, hold: 0.8, back: 0.7 }],
    corpsecandle: [DOFFS, BOWS, { swing: 0.16, late: 0.04, past: 0.04, hold: 0.86, back: 0.7 }],
  },
  stagger: stance({ lean: -0.2, twist: 0.3, turn: 0.14, crouch: 0.12, z0: 0.2, z1: -0.36, hx: 0.3, hy: 0.24, jaw: 0.4, two: 0, lx: -1.2, lz: 0.7, le: -0.9, rx: 0.24, rz: 0.87, re: -1.74, rb: -1.10, ry: -0.22, ra: 0.28, rr: 0 }, UP),
  beat: { breaths: 0.8, every: 8.4, slouch: 0.03 },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const does = { s, wind, blow, k: s == null ? null : clamp(1 + s / wind, 0, 1) };
    digs(m, C, does);
    boxes(m, dt, C, does);
    hats(m, dt, C, does);
    hands(m, dt, C, does);
    wakes(m, dt, C, does);
    burns(m, dt, C, does);
    hangs(m, dt, C);
    sheds(m, dt, C, does);
    B.pace = C.pace;
  },
};

/** What his way round is drawn toward, that it goes through `MOWN` when it is half way. */
const AHEAD = (() => { const [a, b] = GRAVEWRIGHT_KIND.blows.sodscythe; const o = {}; for (const k in a) o[k] = 2 * MOWN[k] - (a[k] + b[k]) / 2; return o; })();
/** Which of its three parts a throw is in: for `track` of poseMan, `s` seconds from its landing. */
const TOSS = { reach: 0.2, takes: 0.3, up: 0.56, held: 0.66, thrown: 0.72, cast: 0.8 };
/** From when to when his blade is on its way round. */
const MOWS = [-0.24, 0.12];
/** When, through the windup, he knocks; the third time is the landing. */
const KNOCKS = [0.46, 0.73, 1];
export function graveTrack(stand, s, wind, blow) {
  const k = clamp(1 + s / wind, 0, 1);
  const { blows } = GRAVEWRIGHT_KIND;
  if (blow === 'coffintoss' && s < 0) {
    if (k < TOSS.takes) return mix(stand, REACH, ramp(0, TOSS.reach, k));
    return k < TOSS.held ? mix(REACH, ALOFT, ramp(TOSS.takes, TOSS.up, k)) : mix(ALOFT, CAST, clamp((k - TOSS.held) / (TOSS.cast - TOSS.held), 0, 1) ** 2);
  }
  if (blow === 'restlesshands' && s < 0.7) return s < 0 ? mix(stand, KNEELS, ramp(0, KNOCKS[0] - 0.08, k)) : mix(KNEELS, CALLS, ramp(0.12, 0.6, s));
  if (blow === 'gravecleave' && s > 0.18 && s < 1.08) return mix(strokePose(stand, blows.gravecleave, s, wind), WRENCH, ramp(0.18, 0.36, s) * (1 - ramp(0.62, 1.06, s)));
  if (blow === 'sodscythe' && s > MOWS[0] && s < MOWS[1]) {
    // Out before him and round, not across his own feet.
    const q = clamp((s - MOWS[0]) / (MOWS[1] - MOWS[0]), 0, 1) ** 1.4;
    const [coil, end] = blows.sodscythe;
    const T = mix(mix(coil, AHEAD, q), mix(AHEAD, end, q), q);
    // (Held down to the grass on the far side: his arms by themselves would lift it.)
    T.rb += 0.24 * sin(PI * ramp(0.3, 1, q));
    return T;
  }
  return null;
}

/* ------------------------------------------------------------ what he keeps in mind ------------------------------------------------------------ */

/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === GRAVEWRIGHT_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
/** The same for what begins and ends by itself: all of the way, for as long as he is at it at all. */
const doing = (m, n) => min(1, habitOf(m, n) * 8);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
const bodyOf = (m) => (m.vane ||= { box: { p: new Vector3(), q: new Quaternion(), w: 0 }, hat: { p: new Vector3(), q: new Quaternion(), w: 0 }, wake: 0, ajar: 0, next: 9, flame: [1, 1, 1], soul: 1 });

const _m = new Matrix4();
const _n = new Matrix4();
const _o = new Matrix4();
const _q = new Quaternion();
const _r = new Quaternion();
const _e = new Euler();
const _v = new Vector3();
const _w = new Vector3();
const _t = new Vector3();
const _s = new Vector3();
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));
const wayIn = (m, o, v, x, y, z) => v.set(x, y, z).transformDirection(placeOf(o, m.model.root, _n));

/** Along `keys` ([when, x, y, z, its turns]), `t` of the way: where a thing is, in the model, and how it is turned. */
function along(keys, t, L) {
  let i = 1;
  while (i < keys.length - 1 && keys[i][0] < t) i++;
  const [a, b] = [keys[i - 1], keys[i]];
  const k = smooth(clamp((t - a[0]) / (b[0] - a[0]), 0, 1));
  L.p.set(lerp(a[1], b[1], k) * U, lerp(a[2], b[2], k) * U, lerp(a[3], b[3], k) * U);
  L.q.setFromEuler(_e.set(a[4], a[5], a[6])).slerp(_q.setFromEuler(_e.set(b[4], b[5], b[6])), k);
}
/** Puts `o` where `L` says, in the model, `L.w` of the way from where it is kept. */
function leaves(m, o, L) {
  o.position.copy(o.userData.kept.p);
  o.quaternion.copy(o.userData.kept.q);
  if (!(L.w > 0.001)) return;
  _m.copy(placeOf(o.parent, m.model.root, _n)).invert().multiply(_o.compose(L.p, L.q, ONE)).decompose(_v, _q, _s);
  o.position.lerp(_v, L.w);
  o.quaternion.slerp(_q, L.w);
}
const ONE = new Vector3(1, 1, 1);

/* ------------------------------------------------------------ his spade ------------------------------------------------------------ */

function digs(m, C, { s, blow }) {
  const p = m.model.parts;
  const u = C.into;
  const d = habitOf(m, 2);
  const goes = ramp(DIGS[1] + 0.05, DIGS[2], u) * (1 - ramp(DIGS[2] + 0.02, DIGS[3], u));
  m.model.fighter.weapon.sunk = max(d * (3 + 11 * goes) * ramp(DIGS[0] - 0.04, DIGS[0], u) * (1 - ramp(DIGS[3], DIGS[3] + 0.03, u)), s != null && blow === 'gravecleave' ? 7 * ramp(-0.04, 0.01, s) * (1 - ramp(0.26, 0.4, s)) : 0) * U;
  // What was on it stays on it, until he has seen it.
  p.sod.visible = d > 0.4 && u > DIGS[2] && u < DIGS[6];
}

/* ------------------------------------------------------------ the coffin ------------------------------------------------------------ */

/** Where it goes, through the windup: off his back, up past his hat, over his head; [when, x, y, z in units, how it is turned]. */
const CARRY = [[TOSS.takes - 0.04, -2, 40, -15, 0, 0, COFFIN.tilt], [0.43, -13, 58, -16, 0.5, 0, 0.14], [TOSS.up, -14, 63.4, 0, 1.5, 0, 0], [TOSS.held, -14, 62.6, -5, 1.4, 0, 0], [TOSS.thrown, -10, 61, 14, 1.7, 0, 0]];
/** The next one: seconds from the landing of the last. The ground heaves; it is coming up; he has it on. */
const NEXT = { heaves: 0.36, rises: 0.5, up: 1.12, on: 1.32 };
function boxes(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const L = B.box;
  const tosses = s != null && blow === 'coffintoss';
  if (tosses && s >= 0 && !B.tossed) B.next = s;
  B.tossed = tosses && s >= 0;
  B.next += dt;
  p.coffin.visible = true;
  if (tosses && s < 0) {
    B.next = 9;
    if (k < TOSS.thrown) along(CARRY, k, L);
    else {
      const u = (k - TOSS.thrown) / (1 - TOSS.thrown);
      const [, x, y, z, turn] = CARRY[4];
      at(L.p, lerp(x, 0, u), lerp(y, 20, u) + 30 * sin(u * PI), lerp(z, (m.throwTo ?? 4) / U, u));
      L.q.setFromEuler(_e.set(lerp(turn, PI * 2, u), 0, 0));
    }
    L.w = ramp(TOSS.takes - 0.04, TOSS.takes + 0.06, k);
  } else if (B.next < NEXT.on) {
    // Out of the ground behind him, and on to his back.
    const u = ramp(NEXT.rises, NEXT.up, B.next);
    at(L.p, 0, lerp(-24, 33, u), -19);
    L.q.setFromEuler(_e.set(0, 0, COFFIN.tilt * u));
    L.w = 1 - ramp(NEXT.up, NEXT.on, B.next);
    p.coffin.visible = B.next > NEXT.rises;
  } else L.w = max(0, L.w - dt * 6);
  // (For the tests that look for what is under the floor.)
  p.coffin.userData.rises = B.next < NEXT.up;
  leaves(m, p.coffin, L);
  // It rides on its straps: at every step it comes down after he does.
  if (L.w < 0.5) {
    const lands = B.next < 3 ? exp(-(B.next - NEXT.on) * 7) * sin((B.next - NEXT.on) * 26) * (B.next > NEXT.on ? 1 : 0) : 0;
    p.coffin.position.y += (0.5 * sin(C.a * 2 - 0.9) * C.pace - 1.4 * lands) * U;
    p.coffin.rotateZ(0.035 * sin(C.a - 0.4) * C.pace);
    p.coffin.rotateX(0.05 * C.pace * max(0, sin(C.a * 2)) + 0.05 * lands);
  }
}

/** Somebody has the lid, from the inside; and when he is hard pressed they put out their arms. Where they take hold of it, and where they reach. */
const GRIPS = [[[-7.4, 6.4, -3.4], [-7.6, 9, 6]], [[1.4, 18.2, -4.6], [2.4, 23, 5]]];
function wakes(m, dt, C, { s, wind }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const u = C.into;
  B.wake += ((raging(m) ? 1 : 0) - B.wake) * soon(dt, 2.4);
  const knocks = habitOf(m, 3) * ANSWERS.reduce((k, a) => max(k, u > a ? exp(-(u - a) * 60) : 0), 0);
  const strikes = s == null ? 0 : s < 0 ? 0.4 * ramp(-wind, 0, s) : 1 - ramp(0.1, 0.8, s);
  const want = B.wake * (0.42 + 0.1 * sin(T * 2.3) + 0.4 * strikes) + 0.24 * knocks + 0.12 * clamp(C.hk, 0, 1) + 0.1 * C.pace * max(0, sin(C.a * 2 + 0.7)) * B.wake;
  B.ajar += (want - B.ajar) * soon(dt, want > B.ajar ? 26 : 9);
  p.lid.rotation.set(0, -B.ajar, 0);
  const out = B.wake * (B.box.w > 0.4 ? 0 : 1);
  [p.deadL, p.deadR].forEach((arm, i) => {
    const fore = p[i ? 'deadForeR' : 'deadForeL'];
    arm.visible = out > 0.05;
    if (!arm.visible) return;
    const [hold, reach] = GRIPS[i];
    const g = clamp(strikes * 1.2 + 0.5 * max(0, sin(T * 0.9 + i * 2.4)) ** 6, 0, 1);
    _v.set(lerp(hold[0], reach[0], g) + 0.9 * g * sin(T * 7 + i), lerp(hold[1], reach[1], g) + 0.9 * g * sin(T * 9 + i * 2), lerp(hold[2], reach[2], g)).multiplyScalar(U);
    arm.quaternion.identity();
    fore.quaternion.identity();
    plants(DEADS, arm, fore, _v, 1, i ? 2.4 : -1.2);
    arm.scale.setScalar(max(0.05, out));
  });
}
const DEADS = { fighter: { upper: DEAD.arm * U, fore: (DEAD.fore + 3) * U } };

/* ------------------------------------------------------------ his hat ------------------------------------------------------------ */

/** Where it goes. From his head, out before him, and round and down; and on again. By how far through the windup, and after that by seconds (from 1). */
const OFF = [[0.12, 0, 53, 4, 0, 0, 0], [0.26, -3, 62, 8, -0.24, 0, 0.1], [0.46, -9, 52, 24, 0.3, 0.1, 0.06], [0.86, -8, 53, 25, 0.24, 0.1, 0.04], [1, -9, 40, 32, 0.6, 0, 0.1], [1.2, -23, 24, 25, 1.0, -0.5, 0.36], [1.9, -24, 23, 24, 1.0, -0.5, 0.4], [2.2, -6, 62, 14, -0.1, 0, 0.1], [2.4, 0, 53.5, 5, 0, 0, 0]];
const DAY = [[GREETS[1], 0, 53, 4, 0, 0, 0], [GREETS[1] + 0.05, -4, 62, 9, -0.2, 0, 0.1], [GREETS[2], -7, 38, 18, 0.9, 0.1, 0.1], [GREETS[4], -7, 34, 19, 1.0, 0.1, 0.1], [GREETS[4] + 0.06, -4, 61, 10, -0.1, 0, 0.06], [GREETS[5], 0, 53, 4, 0, 0, 0]];
function hats(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const L = B.hat;
  const u = C.into;
  const greets = doing(m, 1);
  let w = 0;
  if (s != null && blow === 'corpsecandle') {
    const t = s < 0 ? k : 1 + s;
    along(OFF, t, L);
    w = ramp(OFF[0][0], OFF[1][0], t) * (1 - ramp(2.3, 2.42, t));
    B.holds = ramp(0.02, OFF[0][0], t) * (1 - ramp(2.4, 2.54, t));
  } else if (greets > 0) {
    along(DAY, u, L);
    w = greets * ramp(GREETS[1], GREETS[1] + 0.04, u) * (1 - ramp(GREETS[5] - 0.03, GREETS[5], u));
    B.holds = greets * ramp(GREETS[0] - 0.08, GREETS[1] - 0.01, u) * (1 - ramp(GREETS[5], GREETS[5] + 0.05, u));
  } else { B.holds = max(0, (B.holds || 0) - dt * 5); }
  L.w = w > 0 ? w : max(0, L.w - dt * 6);
  leaves(m, p.hat, L);
}

/* ------------------------------------------------------------ his left hand ------------------------------------------------------------ */

const PALM = 3.4 * U;
function hands(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const { sp } = m.fighting;
  const u = C.into;
  let shut = clamp(sp.two, 0, 1) > 0.5;
  // With nothing else to do, he has hold of what the coffin hangs by.
  const idle = (1 - clamp(sp.two, 0, 1)) * (s == null ? 1 : 0) * (1 - (m.man?.up || 0)) * (1 - max(habitOf(m, 0), B.holds > 0 ? 1 : 0, habitOf(m, 2), doing(m, 3)));
  B.strap = (B.strap ?? 1) + (idle - (B.strap ?? 1)) * soon(dt, 8);
  if (B.strap > 0.01) { layHand(m, 'L', on(m, p.body, _t, -5, 8.4, 7.4), wayIn(m, p.body, _w, 0.62, 0.7, -0.2), wayIn(m, p.body, _v, 0.1, 0, -1), B.strap, 0.4 * U, 0.3); shut ||= B.strap > 0.5; }
  if (B.holds > 0) {
    // By the brim, his thumb over it.
    layHand(m, 'L', on(m, p.hat, _t, -HAT.brim + 1.4, 1.2, 1.6), wayIn(m, p.hat, _w, 0.94, 0.1, 0.2), wayIn(m, p.hat, _v, 0, 1, 0), B.holds, 3 * U, 0.5);
    shut = false;
  }
  if (s != null && blow === 'coffintoss' && s < 0) {
    const w = ramp(0.06, TOSS.reach, k) * (1 - ramp(TOSS.thrown, TOSS.cast, k));
    const over = ramp(TOSS.takes, TOSS.up, k);
    on(m, p.coffin, _t, lerp(-1, 0, over), lerp(COFFIN.top + 0.6, 1, over), lerp(-2, 0.8, over));
    layHand(m, 'L', _t, _w.set(0, lerp(-0.2, 0.1, over), -1), _v.set(0, lerp(-1, 1, over), 0.2), w, PALM, 0.5);
    shut = false;
  }
  if (s != null && blow === 'restlesshands') {
    const t = s < 0 ? k : 1;
    const lift = KNOCKS.reduce((h, a, i) => { const from = i ? KNOCKS[i - 1] : a - 0.24; return t > from && t < a ? sin(((t - from) / (a - from)) ** 1.8 * PI) : h; }, 0);
    const w = ramp(0.12, KNOCKS[0] - 0.12, t) * (1 - ramp(0.1, 0.3, s));
    handTo(m, 'L', at(_t, -5.4, 3.1 + 9 * lift, 27), w, 0.5, 0);
    if (w > 0.5) p.handL.rotation.set(0.3, 0, 0);
    // And then as one asks a congregation to stand.
    const asks = ramp(0.16, 0.4, s) * (1 - ramp(1.1, 1.5, s));
    layHand(m, 'L', at(_t, -14, lerp(10, 34, ramp(0.2, 0.8, s)), 25), _w.set(-0.3, 0.2, 1), _v.set(0, 1, 0.1), asks, PALM, 0.4);
    shut = s < 0.16;
  }
  const sizes = habitOf(m, 0);
  if (sizes > 0) {
    const high = lerp(14, 42, ramp(SIZES[1], SIZES[2], u)) - 4 * ramp(SIZES[2], SIZES[3], u);
    layHand(m, 'L', at(_t, -5, high, 28), _w.set(0.25, 0.05, 1), _v.set(0, -1, 0), sizes, PALM, 0.4);
    shut = false;
  }
  const raps = doing(m, 3);
  if (raps > 0) {
    const w = raps * ramp(0.16, 0.32, u) * (1 - ramp(0.66, 0.76, u));
    const hit = RAPS.reduce((h, a) => max(h, exp(-(((u - a) / 0.012) ** 2))), 0);
    on(m, p.coffin, _t, -2.6, COFFIN.top + 2.6 + 2.6 * (1 - hit), -2.4);
    handTo(m, 'L', _t, w, 0.7, 0);
    shut = w > 0.4;
  }
  p.fistL.visible = shut;
  for (const o of p.openL) o.visible = !shut;
}

/* ------------------------------------------------------------ his candles ------------------------------------------------------------ */

function burns(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  const up = m.man?.up || 0;
  const lash = s != null && blow === 'corpsecandle';
  const coil = s != null && s < 0 ? k : 0;
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.6, s);
  p.flames.forEach((o, i) => {
    // They go where he has sent them; and one after another they are lit again.
    const gone = lash && s > -0.02 && s < 0.9 + i * 0.16;
    const to = gone ? 0 : 0.86 + 0.2 * up + 0.3 * coil + (lash && s < 0 ? 1.5 * ramp(0.3, 0.9, k) : 0) - 0.3 * habitOf(m, 1);
    B.flame[i] += (to - B.flame[i]) * soon(dt, gone ? 40 : 8);
    o.visible = B.flame[i] > 0.04;
    flares(m, o, 0.94 * B.flame[i], 0.7 + 0.4 * min(1.6, B.flame[i]), i * 2.1, T);
  });
  // There is one that he has not told anybody about.
  const bare = B.hat.w;
  p.ember.visible = bare > 0.04;
  flares(m, p.ember, 0.3 + 0.7 * bare, 0.8, 5, T);
  B.soul += (0.8 + 0.16 * up + 0.4 * coil + 0.5 * lands + 0.3 * clamp(C.hk, 0, 1) - B.soul) * soon(dt, 10);
  lights(m.model.fire, B.soul + 0.05 * sin(T * 2.1) + 0.03 * sin(T * 11), clamp(0.4 * coil + 0.6 * lands, 0, 1));
}

/* ------------------------------------------------------------ what hangs from him ------------------------------------------------------------ */

function hangs(m, dt, C) {
  const p = m.model.parts;
  const t = clock(m);
  const [x, z] = drift(m, C, t, 1);
  const { sp } = m.fighting;
  swing(m, 'lantern', p.lantern, dt, { x: x * 1.4 - sp.tip, z: z * 1.2 - 0.12, stiff: 42, damp: 2.6 });
  // The tails of the band hang from the hat, wherever that is; and blow about after him.
  _q.setFromRotationMatrix(_m.extractRotation(placeOf(p.hat, m.model.root, _m))).invert();
  _v.set(0, -1, -0.3 - 0.1 * C.pace).normalize().applyQuaternion(_q);
  p.weeps[0].quaternion.slerp(_r.setFromUnitVectors(DOWN, _v), soon(dt, 14));
  swing(m, 'weep', p.weeps[1], dt, { x: x * 1.2 + 0.1 + 0.06 * sin(t * 1.3), z: z + 0.06 * sin(t * 1.7), stiff: 30, damp: 3 });
}
const DOWN = new Vector3(0, -1, 0);

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const SOUL = [COURT.soulHi, COURT.soul, 0xffffff, COURT.soulDeep];
const DIRT = [0x2e2014, 0x453220, 0x5e4630, 0x1c130c];
function sheds(m, dt, C, { s, wind, blow }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const B = bodyOf(m);
  const u = C.into;
  const clod = (R, x, y, z, v, up) => g.fx.emit(x, y, z, (R() - 0.5) * v, up * (0.4 + R()), (R() - 0.5) * v, DIRT[(R() * 4) | 0], 0.1 + R() * 0.16, 0.9, 11);
  // Something gets out through the top of his hat.
  for (const { R } of monsterEvents(m, 'wisp', 3 + 3 * B.wake, true)) { p.hat.localToWorld(at(_v, 1.6 + (R() - 0.5) * 2.4, HAT.high, (R() - 0.5) * 2.4)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.4, 0.6 + R() * 0.8, (R() - 0.5) * 0.4, SOUL[(R() * 4) | 0], 0.07 + R() * 0.08, 1.4, -0.4); }
  for (const { R } of monsterEvents(m, 'seam', 14 * B.ajar, B.ajar > 0.06)) { p.coffin.localToWorld(at(_v, -5 + R() * 4, -8 + R() * 22, -COFFIN.deep)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.6, 0.3 + R() * 0.6, (R() - 0.5) * 0.6, SOUL[(R() * 4) | 0], 0.07 + R() * 0.07, 1, -0.3); }
  for (const { R } of monsterEvents(m, 'crumbs', 1 + 4 * C.pace)) { p.skirts.localToWorld(at(_v, (R() - 0.5) * 14, -20, (R() - 0.5) * 12)); clod(R, _v.x, _v.y, _v.z, 0.6, 0.1); }
  const once = (key, when) => { const now = when && B[key] !== true; B[key] = when; return now; };
  const heap = (key, x, z, n, v) => { const R = monsterDice(m, key, m.stateN || 0); m.obj.localToWorld(at(_v, x, 0, z)); g.fx.dust?.(_v.x, m.y, _v.z, 6, 2.2, 0x6a5a44); for (let i = 0; i < n; i++) clod(R, _v.x + (R() - 0.5) * 1.4, m.y + 0.1, _v.z + (R() - 0.5) * 1.4, v, v * 0.9); };
  // Up it comes.
  if (once('wrenched', s != null && blow === 'gravecleave' && s > 0.24 && s < 0.4)) heap('wrench', 0, 52, 46, 7);
  if (once('heaved', B.next > NEXT.heaves && B.next < NEXT.up)) heap('heave', 0, -20, 30, 5);
  if (once('shut', B.next > NEXT.on && B.next < 3)) { p.coffin.getWorldPosition(_v); g.fx.dust?.(_v.x, _v.y, _v.z, 7, 1.6, 0x6a5a44); }
  if (once('tipped', habitOf(m, 2) > 0.4 && u > DIGS[6] - 0.01 && u < DIGS[6] + 0.1)) { p.hand.localToWorld(at(_v, 0, 28, 0)); const R = monsterDice(m, 'sod', 0); for (let i = 0; i < 26; i++) clod(R, _v.x + (R() - 0.5) * 0.7, _v.y, _v.z + (R() - 0.5) * 0.7, 1.4, 0.4); }
  // At each knock of his the ground gives a little.
  if (s != null && blow === 'restlesshands') {
    const t = s < 0 ? 1 + s / wind : 1;
    KNOCKS.forEach((a, i) => { if (once(`knock${i}`, t >= a && s < 0.3)) { m.obj.localToWorld(at(_v, -5.4, 0, 27)); g.fx.ring?.(_v.x, m.y + 0.12, _v.z, COURT.soul, 16 + i * 8, 3 + i * 1.6, 0.12, 0.5); heap(`rap${i}`, -5.4, 27, 6 + i * 5, 2.4); } });
  }
  if (s != null && blow === 'corpsecandle' && s < 0 && s > -0.5) for (const { R } of monsterEvents(m, 'lit', 46)) { const o = p.flames[(R() * 3) | 0]; o.getWorldPosition(_v); g.fx.emit(_v.x + (R() - 0.5) * 0.5, _v.y + 0.5 + R() * 0.6, _v.z + (R() - 0.5) * 0.5, (R() - 0.5) * 0.8, 1 + R() * 1.4, (R() - 0.5) * 0.8, SOUL[(R() * 4) | 0], 0.09 + R() * 0.1, 0.7, -0.5); }
  if (once('sent', s != null && blow === 'corpsecandle' && s >= -0.02 && s < 0.3)) p.flames.forEach((o, i) => {
    const R = monsterDice(m, 'sent', i);
    o.getWorldPosition(_v);
    const a = m.yaw + (i - 1) * -0.44;
    for (let j = 0; j < 18; j++) { const v = 12 + R() * 20; g.fx.emit(_v.x, _v.y, _v.z, sin(a) * v + (R() - 0.5) * 2, -1 + R() * 1.4, cos(a) * v + (R() - 0.5) * 2, SOUL[(R() * 4) | 0], 0.14 + R() * 0.16, 0.36, 0.4); }
  });
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/**
 * By seconds since: he has put up his spade, and hung his hat on it; the coffin is off his back, and stands behind him; it is open; he has folded
 * his arms; they have him by the shoulders; he is in; it is shut; they knock; it goes over; and down.
 */
export const DONE = { strain: 0.26, plants: 0.66, hung: 1.12, off: 0.72, stands: 1.3, opens: 1.54, folds: 1.5, takes: 1.6, has: 1.84, hauls: 1.92, in: 2.34, shuts: 2.26, shut: 2.46, raps: [2.72, 2.88, 3.04], tips: 3.2, over: 3.72, sinks: 3.9, under: 5.0, out: [4.4, 4.72, 5.04], gone: 5.3 };
const JOINTS = {
  base: [turned(-0.06), turned(0.02), turned(-0.1)], body: [turned(-0.3, 0.1), turned(0.1), turned(-0.06)], head: [turned(-0.4), turned(0.3), turned(0.46)],
  legL: [turned(-0.24, 0, -0.06), turned(0, 0, 0.02), turned(-0.16, 0, 0.03)], legR: [turned(0.2, 0, 0.06), turned(0, 0, -0.02), turned(-0.1, 0, -0.03)],
  kneeL: [turned(0.3), turned(0), turned(0.1)], kneeR: [turned(0.3), turned(0), turned(0.06)], footL: [turned(0), turned(0), turned(0.3)], footR: [turned(0), turned(0), turned(0.3)],
  armL: [turned(-0.4, 0, -0.9), turned(-0.3, 0, -0.1), turned(-0.4, 0, -0.1)], armR: [turned(-0.6, 0, 0.6), turned(-0.3, 0, 0.1), turned(-0.4, 0, 0.1)], elbowL: [turned(-0.6), turned(-1), turned(-1.6)], elbowR: [turned(-0.8), turned(-1), turned(-1.6)],
};
/** It fits whoever goes into it: how many times as wide, as high and as deep; and where it stands behind him, and where in it he is. */
const FITS = [1.95, 1.76, 2.5];
const STANDS = [0, 33.6, -33];
const WITHIN = -22.4;
/** The spade, by his fist: before him to his right, with its point down. */
const MARK = [21, SPADE.tip - 12.5, 13];
const GRIP = 1.75;

/** They have him: `u` seconds from his death. */
export function taken(m, dt, u, side = 1) {
  const { root, parts: p, walk: W, fighter: F, mat, fire } = m.model;
  const o = m.obj;
  const B = bodyOf(m);
  const T = clock(m);
  const { base } = F;
  m.lasts = DONE.gone + 0.9;
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.taking ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), flame: [...B.flame], R: monsterDice(m, 'taken', 0),
    balls: W.legs.flatMap((L) => [[L.foot, 0, -1, 4.6, 1.2], [L.foot, 0, -1, -1.4, 1.2]]).map(([j, ...v]) => [j, ...v.map((n) => n * U)]),
  });
  const loose = (key, node) => { if (!D[key]) { o.attach(node); D[key] = [node.position.clone(), node.quaternion.clone()]; } return D[key]; };
  const strain = smooth(clamp(u / DONE.strain, 0, 1));
  const stands = ramp(DONE.strain + 0.04, DONE.plants, u);
  const hauled = clamp((u - DONE.hauls) / (DONE.in - DONE.hauls), 0, 1) ** 2;
  const gives = ramp(DONE.has, DONE.hauls + 0.12, u);
  for (const [k, j] of Object.entries(joints)) j.quaternion.copy(D.from[k]).slerp(JOINTS[k][0], strain).slerp(JOINTS[k][1], stands).slerp(JOINTS[k][2], gives);
  p.body.scale.setScalar(1);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  // On his heels, all the way back.
  base.position.set(lerp(D.at.x, F.at.x, strain), lerp(D.at.y, F.at.y, strain), lerp(D.at.z, F.at.z, strain) + WITHIN * hauled * U);
  base.position.y += under(o, D.balls, 0.01);
  if (p.jaw) p.jaw.rotation.x += (0.3 * strain * (1 - stands) - p.jaw.rotation.x) * soon(dt, 9);

  /* His spade, before him; and he hangs his hat on it. */
  const spade = loose('spade', p.hand);
  const plant = ramp(DONE.strain - 0.06, DONE.plants, u);
  p.hand.position.copy(spade[0]).lerp(at(_v, ...MARK), plant);
  p.hand.position.y += sin(plant * PI) * 9 * U;
  p.hand.quaternion.copy(spade[1]).slerp(MARKED, plant);
  const rings = u > DONE.plants ? 0.05 * exp(-(u - DONE.plants) * 7) * sin((u - DONE.plants) * 44) : 0;
  p.hand.rotateX(rings);
  const top = MARK[1] - SPADE.butt;
  const hat = loose('hat', p.hat);
  const goes = clamp((u - DONE.plants + 0.12) / (DONE.hung - DONE.plants + 0.12), 0, 1);
  const L = { p: _t, q: _r };
  along([[0, 0, 56, 2, 0, 0, 0], [0.32, -1, 68, 10, -0.1, 0, 0.1], [0.76, MARK[0], top + 7, MARK[2] - 1, 0.2, 0.2, 0], [1, MARK[0], top - 7.6, MARK[2], 0.06, 0.3, -0.12]], goes, L);
  p.hat.position.copy(hat[0]).lerp(L.p, ramp(0, 0.2, goes));
  p.hat.quaternion.copy(hat[1]).slerp(L.q, ramp(0, 0.2, goes));
  const hung = ramp(DONE.hung - 0.1, DONE.hung, u);

  /* His hands: the one on the spade, the other at his hat; and then both of them on his breast. */
  const folds = ramp(DONE.hung, DONE.folds, u);
  const leans = plant * (1 - ramp(DONE.hung + 0.04, DONE.hung + 0.2, u));
  if (leans > 0) handTo(m, 'R', at(_v, MARK[0], top - 1, MARK[2]), leans, 0.6, 0);
  const brims = ramp(DONE.strain, DONE.plants - 0.1, u) * (1 - hung);
  p.handR.rotation.set(0, 0, 0);
  p.handL.rotation.set(0, 0, 0);
  if (brims > 0) layHand(m, 'L', on(m, p.hat, _t, -HAT.brim + 1.4, 1.2, 1.6), wayIn(m, p.hat, _w, 0.94, 0.1, 0.2), wayIn(m, p.hat, _v, 0, 1, 0), brims, 3 * U, 0.5);
  if (folds > 0) {
    layHand(m, 'R', on(m, p.body, _t, -4, 9.4, 8.6), wayIn(m, p.body, _w, -0.8, 0.6, 0), wayIn(m, p.body, _v, 0, 0, -1), folds, 1.2 * U, 0.4);
    layHand(m, 'L', on(m, p.body, _t, 4, 8.6, 10), wayIn(m, p.body, _w, 0.8, 0.6, 0), wayIn(m, p.body, _v, 0, 0, -1), folds, PALM, 0.4);
  }
  p.fistL.visible = false;
  for (const q of p.openL) q.visible = true;
  p.sod.visible = false;

  /* What was on his back. It stands behind him, and it is his size. */
  const box = loose('box', p.coffin);
  p.coffin.visible = true;
  const off = clamp((u - DONE.off) / (DONE.stands - DONE.off), 0, 1);
  const big = ramp(0.2, 1, off);
  const tip = clamp((u - DONE.tips) / (DONE.over - DONE.tips), 0, 1) ** 2.4;
  const rap = DONE.raps.reduce((k, a) => max(k, u > a ? exp(-(u - a) * 26) * abs(sin((u - a) * 60)) : 0), 0);
  const slam = u > DONE.shut ? exp(-(u - DONE.shut) * 9) * sin((u - DONE.shut) * 40) : 0;
  const sunk = clamp((u - DONE.sinks) / (DONE.under - DONE.sinks), 0, 1);
  p.coffin.position.copy(box[0]).lerp(at(_v, ...STANDS), smooth(off));
  p.coffin.position.y += sin(off * PI) * 6 * U;
  p.coffin.scale.set(lerp(1, FITS[0], big), lerp(1, FITS[1], big), lerp(1, FITS[2], big));
  // Over on its back, about the edge of its foot that is behind.
  const lean = -(PI / 2) * tip + 0.03 * slam + 0.02 * rap - (u > DONE.over ? -0.05 * exp(-(u - DONE.over) * 9) * abs(sin((u - DONE.over) * 24)) : 0);
  const foot = COFFIN.foot * FITS[1];
  if (off >= 1) {
    p.coffin.position.set(rap * 0.4 * U, (-foot * cos(lean) + 0.4) * U, (STANDS[2] - foot * sin(lean)) * U);
    p.coffin.position.y += (0.6 * tip - 26 * sunk ** 1.5) * U;
  }
  p.coffin.quaternion.copy(box[1]).slerp(_q.setFromEuler(_e.set(0, PI, 0)), smooth(off)).premultiply(_r.setFromAxisAngle(_w.set(1, 0, 0), lean));
  const open = ramp(DONE.stands - 0.04, DONE.opens, u) * (1 - clamp((u - DONE.shuts) / (DONE.shut - DONE.shuts), 0, 1) ** 2);
  p.lid.rotation.set(0, -2.1 * open - 0.1 * rap, 0);
  p.within.scale.set(GRIP / p.coffin.scale.x, GRIP / p.coffin.scale.y, GRIP / p.coffin.scale.z);

  /* And who is in it. */
  const out = ramp(DONE.takes, DONE.has, u);
  [p.deadL, p.deadR].forEach((arm, i) => {
    const fore = p[i ? 'deadForeR' : 'deadForeL'];
    arm.visible = out > 0.02 && open > 0.02;
    if (!arm.visible) return;
    arm.scale.setScalar(max(0.05, out));
    // (It has been turned about: his left is their right.)
    const q = i ? -1 : 1;
    const from = _t.set(q * 9 * U, 46 * U, (STANDS[2] + 16) * U);
    on(m, p.body, _v, q * 7.4, 11, 8);
    from.lerp(_v, out);
    from.applyMatrix4(placeOf(p.within, o, _m).invert());
    arm.quaternion.identity();
    fore.quaternion.identity();
    plants(DEADS, arm, fore, from, 1, q * 0.9);
  });
  if (u > DONE.shut && base.visible) base.visible = false;

  /* His lights go up; and on his hat, one after another, out. */
  const flare = ramp(0, 0.2, u) * (1 - ramp(0.5, 1, u));
  lights(fire, max(0.2, lerp(0.95, 1.5, flare) * (1 - 0.7 * ramp(DONE.folds, DONE.in, u))), flare);
  p.flames.forEach((q, i) => {
    const k = lerp(D.flame[i], 0.9, stands) * (1 - ramp(DONE.out[i] - 0.5, DONE.out[i], u) * 0.7);
    q.visible = u < DONE.out[i];
    flares(m, q, max(0.05, k), 0.7 + 0.3 * k, i * 2.1, T);
  });
  p.ember.visible = u > DONE.strain && u < DONE.shut;
  flares(m, p.ember, 0.9 - 0.5 * ramp(DONE.folds, DONE.in, u), 0.8, 5, T);
  hangsStill(m, dt, T);
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0.5 * hauled * (u < DONE.in ? 1 : 0), open: 0 });
  p.skirts.scale.x = lerp(1, 0.8, hauled);
  mat.emissive?.setRGB(0, 0, 0);
  falls(m, u, D);
}
const MARKED = new Quaternion().setFromEuler(new Euler(PI, PI / 2, 0));

function hangsStill(m, dt, t) {
  const p = m.model.parts;
  p.lantern.rotation.x += (0.1 * sin(t * 5) - p.lantern.rotation.x) * soon(dt, 6);
  _q.setFromRotationMatrix(_m.extractRotation(placeOf(p.hat, m.obj, _m))).invert();
  p.weeps[0].quaternion.slerp(_r.setFromUnitVectors(DOWN, _v.set(0, -1, -0.12).normalize().applyQuaternion(_q)), soon(dt, 10));
  p.weeps[1].rotation.x += (0.08 * sin(t * 1.3) - p.weeps[1].rotation.x) * soon(dt, 5);
}

/** What the ground makes of it. */
function falls(m, u, D) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  const { R } = D;
  const heap = (x, z, n, v) => { m.obj.localToWorld(at(_v, x, 0, z)); g.fx.dust?.(_v.x, m.y, _v.z, 8, 2.8, 0x6a5a44); for (let i = 0; i < n; i++) g.fx.emit(_v.x + (R() - 0.5) * 1.6, m.y + 0.1, _v.z + (R() - 0.5) * 1.6, (R() - 0.5) * v, v * (0.3 + R() * 0.7), (R() - 0.5) * v, DIRT[(R() * 4) | 0], 0.12 + R() * 0.16, 1, 11); };
  if (once('stuck', DONE.plants)) heap(MARK[0], MARK[2], 20, 4);
  if (once('stood', DONE.stands)) { heap(-8, STANDS[2] + 10, 14, 4); heap(8, STANDS[2] + 10, 14, 4); }
  if (once('slam', DONE.shut)) { m.obj.localToWorld(at(_v, 0, 40, STANDS[2] + 20)); g.fx.burst?.(_v.x, _v.y, _v.z, SOUL, 26, 5, 0.14, 0.7); g.fx.dust?.(_v.x, _v.y, _v.z, 12, 3, 0x6a5a44); }
  if (once('fell', DONE.over)) for (const z of [-45, -65, -85]) for (const x of [-12, 12]) heap(x, z, 12, 5);
  for (const { R: r } of monsterEvents(m, 'sinks', 70, u > DONE.sinks - 0.1 && u < DONE.under)) {
    const [a, z] = [r() < 0.5 ? -1 : 1, STANDS[2] - 4 - r() * 58];
    m.obj.localToWorld(at(_v, a * (9 + 5 * r()), 0, z));
    g.fx.emit(_v.x, m.y + 0.1, _v.z, (r() - 0.5) * 2.4, 1.6 + r() * 3.4, (r() - 0.5) * 2.4, DIRT[(r() * 4) | 0], 0.12 + r() * 0.18, 0.9, 10);
  }
  DONE.out.forEach((at0, i) => { if (once(`out${i}`, at0)) { p.flames[i].getWorldPosition(_v); g.vfx?.puff?.(_v.x, _v.y + 0.2, _v.z, 0, 0.9, 0, 0x9ab4ac, 0.5, 1.1); g.fx.burst?.(_v.x, _v.y + 0.2, _v.z, [0x9ab4ac, 0x6c8078, COURT.soul], 10, 1.2, 0.12, 0.9); } });
}

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

/** His head is as much bigger than it is carved. */
const BIG = 1.12;
const LOOK = {
  unit: U, bones: GRAVE_BONES, burns: true, kind: GRAVEWRIGHT_KIND, held: 'spade', jaw: JAW, skirts: 'skirts', skirtTop: -1,
  weapon: { grip: -0.42, palm: 0.02, out: 0.5, span: [-0.5, -0.14] }, hem: { stiff: 56, damp: 6.4, wide: 0.16, long: true }, gait: { stride: 0.86, lift: 0.1, swing: 0.5, wide: 0.03 },
  extra(p, hang) {
    p.head.scale.setScalar(BIG);
    p.openL = p.handL.children.filter((o) => o.isMesh);
    p.fistL = hang(p.handL, [0, 0, 0], 'fistL');
    p.hat = hang(p.head, HAT_AT, 'hat');
    p.hat.rotation.set(-0.2, 0, 0.06);
    p.flames = WICKS.map((w) => hang(p.hat, w, 'flame'));
    p.ember = hang(p.head, CROWN, 'flame');
    p.weeps = [hang(p.hat, [2.6, 1.6, -6.2], 'weep')];
    p.weeps.push(hang(p.weeps[0], [0, -WEEP, 0], 'weepEnd'));
    p.lantern = hang(p.hip, [-6.8, -1.2, 1.4], 'lantern');
    p.coffin = hang(p.body, COFFIN_AT, 'coffin');
    p.coffin.rotation.set(0.06, 0, COFFIN.tilt);
    p.lid = hang(p.coffin, HINGE, 'lid');
    p.within = hang(p.coffin, [0, 0, 0], null);
    for (const [i, k] of ['L', 'R'].entries()) {
      p[`dead${k}`] = hang(p.within, DEAD_AT[i], 'deadArm');
      p[`deadFore${k}`] = hang(p[`dead${k}`], [0, -DEAD.arm, 0], 'deadFore');
      p[`dead${k}`].scale.setScalar(0.05);
    }
    p.sod = hang(p.hand, [0.8, 29.5, 0], 'sod');
    p.sod.rotation.set(0, PI / 2, 0);
    p.sod.visible = p.deadL.visible = p.deadR.visible = p.ember.visible = p.fistL.visible = false;
    for (const o of [p.hat, p.coffin]) o.userData.kept = { p: o.position.clone(), q: o.quaternion.clone() };
  },
};
export function buildGravewright() {
  const model = buildMan(gravewrightForm(), LOOK);
  model.fire.toneMapped = false;
  // His candles burn by themselves.
  model.candles = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  for (const o of [...model.parts.flames, model.parts.ember]) o.traverse((n) => { if (n.material === model.fire) n.material = model.candles; });
  model.walk.busy = /wind|gravecleave|sodscythe|coffintoss|restlesshands|corpsecandle|recover|stagger/;
  return model;
}
