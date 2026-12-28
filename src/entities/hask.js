import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { COURT } from '../data/greatMobs.js';
import { clamp, lerp, ramp, smooth, soon, under } from './beastMoves.js';
import { lights, turned } from './bossFire.js';
import { stirDrape } from './drape.js';
import { clock } from './elfRig.js';
import { placeOf, strokePose } from './fighterMoves.js';
import { handTo, layHand } from './handTo.js';
import { AXE, BLOCK, BLOCK_AT, CHAIN, HASK_BONES, HASK_U, haskForm, MUZZLE, PEAK, PEAK_AT } from './haskForm.js';
import { buildMan, drift, stance, swing } from './man.js';
import { monsterDice, monsterEvents } from './monsterDice.js';
import { turning } from './strokes.js';
import { mix } from './tornBlock.js';

/**
 * How Hask, the Red Headsman, goes about it (his body is src/entities/haskForm.js). He is not cruel, and he is never in a hurry: he lays
 * the edge where it is to go, and looks along it, and lifts it up, and lets it down. The block he has by the haft of the axe that is in it,
 * and sends it round his head before he lets go; and what they have hung over his yard for him comes down when he pulls. Left alone he
 * hones, and reads his list, and wipes his hands, and makes sure of his own neck: with some reason, for since the Duke's bargain the heads do
 * not stay off, nor altogether on, and when he is hard pressed there is a light under his. In the end his is the last name on it. He puts
 * down the block and kneels to it, and his axe has never needed to be told twice.
 */
const { sin, cos, max, min, abs, exp, sqrt, PI } = Math;
const U = HASK_U;

const CALM = stance({ lean: 0.1, twist: 0.06, turn: 0.02, crouch: 0.02, rx: -0.18, ry: -0.27, rz: 0.27, re: -1.62, rb: -2.27, lx: 0.1, ly: 0.2, lz: 0.5, le: -1.2, x0: -0.05, z0: 0.05, x1: 0.05, z1: -0.05, hx: 0.04, ra: -0.06, rr: -0.33 });
const UP = stance({ lean: 0.24, twist: 0.56, turn: 0.14, crouch: 0.07, rx: -1.93, ry: -1.09, rz: -0.8, re: -0.52, rb: -0.27, two: 1, x0: -0.08, z0: 0.2, x1: 0.1, z1: -0.2, hx: -0.02, hy: 0.1, ly: 0.38, ra: 0.96, rr: 0.94 }, CALM);

/* What is more than a coil and a stroke. */
/** Its edge on the ground, where the neck would be; and he looks along it. */
export const MEASURES = stance({ lean: 0.64, tip: 0.14, twist: 0.18, turn: 0.04, crouch: 0.12, two: 1, z0: 0.34, z1: -0.26, hx: 0.1, rx: -1.79, rz: -0.43, re: -0.5, rb: 0.46, ry: -0.34, ra: -0.33, rr: 0.28, ly: 0.11 }, UP);
/** It is out of the floor again. */
export const WRENCH = stance({ lean: 0.41, tip: 0.06, twist: -0.14, turn: 0.04, crouch: 0.16, fwd: -0.05, z0: 0.4, z1: -0.3, hx: 0, two: 1, rx: -1.54, rz: -0.1, re: -1.3, rb: -0.01, ry: -0.17, ra: 0.11, rr: 0, ly: 0.33 }, UP);
/** Half way round, and as far out as it goes. */
export const SWEPT = stance({ lean: 0.52, tip: 0.14, twist: 0.09, turn: 0, crouch: 0.16, fwd: 0.05, two: 1, z0: 0.3, z1: -0.14, hx: -0.06, rx: -1.59, rz: -0.48, re: -0.64, rb: 0.26, rr: 1.44, ry: -0.06, ra: -0.29, ly: 0.69 }, UP);
/** His hand behind his head for it; it is going round; and it has gone. */
export const REACH = stance({ lean: 0.24, tip: 0.06, twist: -0.2, turn: -0.08, crouch: 0.08, z0: 0.14, z1: -0.14, hx: 0.16, hy: 0.2, lx: -2.6, ly: 0, lz: 0.2, le: -1.7, rx: 0.64, rz: 0.9, re: -1.92, rb: -1.72, two: 0, ry: 0.04, ra: 0.23, rr: -0.94 }, UP);
const ALOFT = stance({ lean: -0.04, tip: -0.02, twist: -0.1, turn: -0.04, crouch: 0.05, z0: 0.24, z1: -0.24, hx: -0.06, hy: 0.06, lx: -2.9, ly: 0, lz: 0.1, le: -0.3, rx: 0.3, rz: 0.41, re: -1.54, rb: -1.31, two: 0, ry: 0.12, ra: 0.21, rr: 0 }, UP);
const CAST = stance({ lean: 0.5, tip: 0.16, twist: 0.44, turn: 0.26, crouch: 0.16, fwd: 0.07, z0: 0.42, z1: -0.3, hx: -0.16, hy: -0.16, lx: -1.5, ly: 0, lz: 0, le: -0.2, rx: 1.2, rz: 1.12, re: -1.48, rb: -2.02, two: 0, ry: -0.11, ra: 0.83, rr: 0 }, UP);
/** He has hold of the chain; and all of his weight is on it. */
const HANGS = stance({ lean: -0.02, tip: -0.02, twist: -0.24, turn: -0.08, crouch: 0.0, z0: 0.12, z1: -0.1, hx: -0.3, hy: 0.2, lx: -2.8, ly: 0, lz: 0.1, le: -0.3, rx: 0.56, rz: 0.55, re: -1.66, rb: -1.45, two: 0, ry: 0.08, ra: 0.24, rr: -0.4 }, UP);
const HAULS = stance({ lean: 0.62, tip: 0.24, twist: 0.2, turn: 0.1, crouch: 0.32, z0: 0.26, z1: -0.28, hx: -0.2, hy: 0, lx: -1.1, ly: 0, lz: 0.1, le: -1.2, rx: 0.89, rz: 0.07, re: -2.09, rb: -1.89, two: 0, ry: 0.62, ra: 0.93, rr: -0.03 }, UP);
/** At the end of his arms, and he is hanging back from it. */
export const WHEELS = stance({ lean: -0.16, tip: -0.1, twist: 0.07, turn: 0, crouch: 0.12, two: 1, x0: -0.16, z0: 0.14, x1: 0.16, z1: -0.06, hx: 0.12, rx: -1.32, rz: -0.28, re: -0.1, rb: -0.07, rr: 1.47, ry: 0, ra: 0.85, ly: 0.23 }, UP);

/* What he gets up to by himself, by how far into it he is, 0 to 1. */
/** How often he draws the stone along the edge, and from when to when. */
const HONES = { from: 0.3, to: 0.7, n: 6 };
/** He has it off his belt; it is let out; he has seen who is next; he looks up; and it is put away. */
const READS = [0.24, 0.28, 0.4, 0.58, 0.66, 0.7, 0.78];
/** Down his apron, twice; and he looks at it. */
const WIPES = [0.28, 0.4, 0.5, 0.56, 0.74];
/** This way; and the other; and so far, so good. */
const FEELS = [0.26, 0.34, 0.44, 0.52, 0.62, 0.66, 0.74];
const honing = (u) => clamp((u - HONES.from) / (HONES.to - HONES.from), 0, 1) * HONES.n;
export const HONED = stance({ lean: 0.34, tip: 0.1, twist: 0.3, turn: 0.1, crouch: 0.05, two: 0, hx: 0.56, hy: 0.2, rx: -0.53, rz: 0.22, re: -0.1, rb: -1.23, lx: -1, lz: 0.2, le: -1.2, ry: 0.53, ra: -1.4, rr: -1.7 }, CALM);

export const HASK_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.4, crouch: 0.06, hx: -0.1 },
  habits: [
    (C) => ({ ...HONED, hx: HONED.hx - 0.5 * ramp(0.71, 0.76, C.into) }),
    ({ into: u }) => { const k = ramp(READS[1], READS[2], u) * (1 - ramp(READS[4], READS[5], u)); const sees = ramp(READS[3], READS[3] + 0.03, u) * (1 - ramp(READS[4] - 0.03, READS[4], u)); return { lean: 0.12, twist: -0.06, lx: -0.9, ly: 0, lz: 0.2, le: -1.5, hx: 0.04 + 0.34 * k * (1 - sees), hy: 0.16 * k * (1 - sees) + 0.09 * k * (1 - sees) * sin(u * 90), hz: 0.05 * k }; },
    ({ into: u }) => { const looks = ramp(WIPES[3] - 0.02, WIPES[3] + 0.03, u) * (1 - ramp(WIPES[4], WIPES[4] + 0.04, u)); return { lean: 0.16 + 0.05 * (1 - looks), lx: -0.8, ly: 0, lz: 0.2, le: -1.4, hx: 0.24 + 0.08 * looks, hy: 0.22 * looks, hz: 0.14 * looks }; },
    ({ into: u }) => { const a = ramp(FEELS[0], FEELS[1], u) * (1 - ramp(FEELS[2], FEELS[3], u)) - ramp(FEELS[2], FEELS[3], u) * (1 - ramp(FEELS[4], FEELS[5], u)); return { lean: 0.06, lx: -1.6, ly: 0, lz: 0.3, le: -2, hz: 0.42 * a, hy: 0.24 * a, hx: -0.06 + 0.1 * abs(a) }; },
  ],
  blows: {
    // Straight up, and a moment there; and straight down.
    execution: [
      stance({ lean: -0.14, tip: -0.06, twist: 0.22, turn: 0.06, crouch: 0.0, two: 1, z0: 0.26, z1: -0.24, hx: 0, hy: -0.08, rx: -2.5, rz: -0.53, re: -0.65, rb: -2.45, ry: -0.92, ra: 0.95, rr: 0.15, ly: 0.21 }, UP),
      stance({ lean: 0.8, tip: 0.24, twist: 0.14, turn: 0, crouch: 0.26, fwd: 0.08, two: 1, z0: 0.46, z1: -0.34, hx: -0.12, rx: -2.1, rz: -0.5, re: -0.18, rb: 0.63, ry: -0.13, ra: -0.35, rr: 0.14, ly: 0.03 }, UP), { swing: 0.18, late: 0.02, past: 0.02, hold: 0.4, back: 0.8 },
    ],
    wideswing: [
      stance({ lean: 0.24, tip: 0.06, twist: 0.88, turn: 0.42, crouch: 0.12, two: 1, fwd: -0.04, z0: 0.32, z1: -0.28, hy: -0.7, hx: 0, rx: -1.43, rz: -0.41, re: -0.1, rb: 0.2, ra: 1.4, rr: 1.7, ry: -0.04, ly: 0.38 }, UP),
      stance({ lean: 0.36, tip: 0.08, twist: -0.33, turn: -0.42, crouch: 0.16, two: 1, fwd: 0.06, z0: 0.1, z1: 0.24, hy: 0.4, hx: 0, rx: -1.96, rz: -0.65, re: -0.1, rb: -0.02, ra: -0.88, rr: 1.65, ry: -0.14, ly: 0.65 }, UP), { swing: 0.26, late: 0.04, past: 0.05, hold: 0.24, back: 0.7 },
    ],
    blockthrow: [ALOFT, CAST, { swing: 0.18, late: 0, past: 0.04, hold: 0.34, back: 0.8 }],
    gallowsdrop: [HANGS, HAULS, { swing: 0.3, late: 0, past: 0.02, hold: 0.36, back: 0.8 }],
    redwheel: [
      stance({ lean: 0.3, tip: 0.1, twist: 0.7, turn: 0.4, crouch: 0.16, two: 1, z0: 0.24, z1: -0.24, hy: -0.5, hx: 0, rx: -1.4, rz: -0.26, re: -0.86, rb: 0.23, ra: 1.4, rr: 1.7, ry: 0.01, ly: 0.41 }, UP),
      WHEELS, { swing: 0.22, late: 0, past: 0, hold: 0.86, back: 0.6 },
    ],
  },
  stagger: stance({ lean: -0.18, twist: 0.28, turn: 0.14, crouch: 0.1, z0: 0.2, z1: -0.36, hx: 0.26, hy: 0.22, jaw: 0.4, two: 0, lx: -1.2, lz: 0.7, le: -0.9, rx: -0.39, rz: 0.39, re: -1.46, rb: -1.17, ry: -0.16, ra: 0.34, rr: 0.19 }, UP),
  beat: { breaths: 0.7, every: 8.8, slouch: 0.03 },
  each(m, dt, C, s, wind, blow) {
    const B = bodyOf(m);
    const does = { s, wind, blow, k: s == null ? null : clamp(1 + s / wind, 0, 1) };
    wheels(m, does);
    cuts(m, C, does);
    blocks(m, dt, C, does);
    chains(m, dt, does);
    keepsHisHead(m, dt, C, does);
    hands(m, dt, C, does);
    lit(m, dt, C, does);
    hangs(m, dt, C);
    sheds(m, dt, C, does);
    B.pace = C.pace;
  },
};

/** What his way round is drawn toward, that it goes through `SWEPT` when it is half way. */
const AHEAD = () => { const [a, b] = HASK_KIND.blows.wideswing; const o = {}; for (const k in a) o[k] = 2 * SWEPT[k] - (a[k] + b[k]) / 2; return o; };
let ahead = null;
/** From when to when the axe is on its way round. */
const SWEEPS = [-0.24, 0.12];
/** Through the windup of his stroke: it is laid there; he has looked along it; it is up. */
export const TAKES = { laid: 0.3, looked: 0.42, up: 0.74 };
/** And of his throw: his hand is on the old haft; it has it out of its straps; it is thrown; and he sees it go. */
export const TOSS = { reach: 0.16, takes: 0.22, thrown: 0.76, cast: 0.86 };
/** And of the chains: it comes down to him; he has it; he pulls. */
export const PULL = { comes: 0.04, there: 0.26, has: 0.36, pulls: 0.74, lets: 0.36, up: 0.8 };
/** How far round his head the block is, `k` of the way through the windup: once, and half of it again. */
const goesRound = (k) => 3 * PI * clamp((k - TOSS.takes - 0.06) / (TOSS.thrown - TOSS.takes - 0.06), 0, 1) ** 1.35;

export function haskTrack(stand, s, wind, blow) {
  const k = clamp(1 + s / wind, 0, 1);
  const { blows } = HASK_KIND;
  if (blow === 'execution') {
    if (k < TAKES.looked) return mix(stand, MEASURES, ramp(0, TAKES.laid - 0.04, k));
    if (s < -0.24) return mix(MEASURES, blows.execution[0], ramp(TAKES.looked, TAKES.up, k));
    if (s > 0.2 && s < 1.2) return mix(strokePose(stand, blows.execution, s, wind), WRENCH, ramp(0.24, 0.42, s) * (1 - ramp(0.7, 1.18, s)));
  }
  if (blow === 'wideswing' && s > SWEEPS[0] && s < SWEEPS[1]) {
    const q = clamp((s - SWEEPS[0]) / (SWEEPS[1] - SWEEPS[0]), 0, 1) ** 1.4;
    const [coil, end] = blows.wideswing;
    ahead ||= AHEAD();
    return mix(mix(coil, ahead, q), mix(ahead, end, q), q);
  }
  if (blow === 'blockthrow' && s < 0) {
    if (k < TOSS.takes) return mix(stand, REACH, ramp(0, TOSS.reach, k));
    if (k >= TOSS.thrown - 0.06) return mix(ALOFT, CAST, clamp((k - TOSS.thrown + 0.06) / (TOSS.cast - TOSS.thrown + 0.06), 0, 1) ** 1.6);
    // He leans away from it, wherever it is.
    const T = mix(REACH, ALOFT, ramp(TOSS.takes, TOSS.takes + 0.12, k));
    const a = goesRound(k);
    const g = ramp(TOSS.takes, TOSS.takes + 0.12, k);
    T.lean += 0.14 * cos(a) * g;
    T.roll += 0.14 * sin(a) * g;
    T.twist -= 0.2 * sin(a) * g;
    T.side += 0.03 * sin(a) * g;
    return T;
  }
  if (blow === 'gallowsdrop' && s < 0) return k < PULL.pulls ? mix(stand, HANGS, ramp(0.06, PULL.has, k)) : mix(HANGS, HAULS, clamp((k - PULL.pulls) / (1 - PULL.pulls), 0, 1) ** 1.7);
  if (blow === 'redwheel' && s > -0.16 && s < WHEEL * 0.92) {
    const T = { ...mix(strokePose(stand, blows.redwheel, s, wind), WHEELS, ramp(-0.16, 0, s)) };
    // One foot after the other, to keep up with it.
    const a = -turning(s, WHEEL);
    T.u0 = 0.09 * max(0, sin(a * 1.5));
    T.u1 = 0.09 * max(0, -sin(a * 1.5));
    return T;
  }
  return null;
}
/** How long the strike of his wheel is (src/data/greatBosses.js). */
const WHEEL = 0.85;

/* ------------------------------------------------------------ what he keeps in mind ------------------------------------------------------------ */

/** How far he has gone over to the habit `n`, 0 to 1. */
const habitOf = (m, n) => (m.fighting?.one === HASK_KIND.habits[n] ? min(1, m.fighting.habit || 0) : 0);
/** The same for what begins and ends by itself: all of the way, for as long as he is at it at all. */
const doing = (m, n) => min(1, habitOf(m, n) * 8);
const raging = (m) => !!(m.enraged || m.hp < m.maxHp / 2);
const bodyOf = (m) => (m.hask ||= { box: { p: new Vector3(), q: new Quaternion(), w: 0 }, next: 9, spin: 0, rope: { x: 0, y: 60, z: 0, on: 0 }, loose: 0, lift: 0, belt: 1, glow: 1 });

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
const _d = new Vector3();
const ONE = new Vector3(1, 1, 1);
const at = (o, x, y, z) => o.set(x * U, y * U, z * U);
const on = (m, o, v, x, y, z) => at(v, x, y, z).applyMatrix4(placeOf(o, m.model.root, _n));
const wayIn = (m, o, v, x, y, z) => v.set(x, y, z).transformDirection(placeOf(o, m.model.root, _n));
/** Puts `o` where `L` says, in the model, `L.w` of the way from where it is kept. */
function leaves(m, o, L) {
  o.position.copy(o.userData.kept.p);
  o.quaternion.copy(o.userData.kept.q);
  if (!(L.w > 0.001)) return;
  _m.copy(placeOf(o.parent, m.model.root, _n)).invert().multiply(_o.compose(L.p, L.q, ONE)).decompose(_v, _q, _s);
  o.position.lerp(_v, L.w);
  o.quaternion.slerp(_q, L.w);
}

/* ------------------------------------------------------------ his axe ------------------------------------------------------------ */

/** He goes round with it, twice; and his feet go round under him. */
function wheels(m, { s, blow }) {
  const { fighter: F, walk: W } = m.model;
  const B = bodyOf(m);
  B.spin = s != null && blow === 'redwheel' ? turning(s, WHEEL) : 0;
  const goes = B.spin < -0.02 && B.spin > -PI * 4 + 0.05;
  if (B.spin) {
    const b = F.base;
    const [c, n] = [cos(B.spin), sin(B.spin)];
    b.rotation.y += B.spin;
    b.position.set(b.position.x * c + b.position.z * n, b.position.y, b.position.z * c - b.position.x * n);
  }
  W.soft = goes ? 0 : 0.02;
  for (const g of W.legs) g.held = goes ? 1 : 0;
}

/** How far it is in the floor. */
function cuts(m, C, { s, blow, k }) {
  let deep = 0;
  if (s != null && blow === 'execution') deep = s < 0 ? 0.8 * ramp(TAKES.laid - 0.06, TAKES.laid, k) * (1 - ramp(TAKES.looked, TAKES.looked + 0.04, k)) : 0;
  if (s != null && blow === 'execution') deep = max(deep, 5 * ramp(-0.05, 0.01, s) * (1 - ramp(0.24, 0.36, s)));
  m.model.fighter.weapon.sunk = deep * U;
}

/* ------------------------------------------------------------ the block ------------------------------------------------------------ */

/** From the middle of the block to his hand, when he has it by the old haft. */
const HOLD = new Vector3(...BLOCK.haft[1]);
const ARM = HOLD.length() - 1.4;
const HOLDS = HOLD.clone().normalize();
/** Where his hand is as it goes round; and what is on the end of it. */
const handAt = (k, v) => {
  const a = goesRound(k);
  const up = ramp(TOSS.takes, TOSS.takes + 0.14, k);
  return at(v, lerp(-10, -4 + 2.4 * sin(a), up), lerp(45, 52, up), lerp(-11.4, 3 + 2.4 * cos(a), up));
};
const wayOut = (k, v) => {
  const a = goesRound(k);
  const up = ramp(TOSS.takes, TOSS.takes + 0.16, k);
  return v.set(lerp(0.46, -sin(a), up), lerp(-0.88, 0.16, up), lerp(-0.1, -cos(a), up)).normalize();
};
/** The next one: seconds from the landing of the last. It comes down to him; it is on his back; and the chain has gone up again. */
export const NEXT = { comes: 0.5, down: 1.16, on: 1.4, gone: 2.1 };
function blocks(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const L = B.box;
  const tosses = s != null && blow === 'blockthrow';
  if (tosses && s >= 0 && !B.tossed) B.next = s;
  B.tossed = tosses && s >= 0;
  B.next += dt;
  p.block.visible = true;
  if (tosses && s < 0) {
    B.next = 9;
    if (k < TOSS.thrown) {
      wayOut(k, _d);
      handAt(k, L.p).addScaledVector(_d, ARM * U);
      L.q.setFromUnitVectors(HOLDS, _d.negate());
    } else {
      const u = (k - TOSS.thrown) / (1 - TOSS.thrown);
      wayOut(TOSS.thrown, _d);
      handAt(TOSS.thrown, _t).addScaledVector(_d, ARM * U);
      L.p.set(lerp(_t.x, 0, u), lerp(_t.y, 8 * U, u) + 22 * U * sin(u * PI), lerp(_t.z, m.throwTo ?? 4, u));
      L.q.setFromUnitVectors(HOLDS, _d.negate()).premultiply(_q.setFromAxisAngle(_v.set(1, 0, 0), u * PI * 2));
    }
    L.w = ramp(TOSS.takes - 0.02, TOSS.takes + 0.04, k);
  } else if (B.next < NEXT.on) {
    // Down out of the dark behind him, on the end of a chain.
    const u = 1 - (1 - clamp((B.next - NEXT.comes) / (NEXT.down - NEXT.comes), 0, 1)) ** 2;
    at(L.p, 0, lerp(104, HASK_BONES.hip + HASK_BONES.waist + BLOCK_AT[1] + 3, u), BLOCK_AT[2] - 2);
    L.q.setFromEuler(_e.set(0, 0.7 * (1 - u), 0));
    L.w = 1 - ramp(NEXT.down, NEXT.on, B.next);
    p.block.visible = B.next > NEXT.comes;
  } else L.w = max(0, L.w - dt * 6);
  leaves(m, p.block, L);
  if (L.w < 0.5) {
    // It is a weight, and he feels it at every step.
    const lands = B.next < 3 && B.next > NEXT.on ? exp(-(B.next - NEXT.on) * 7) * sin((B.next - NEXT.on) * 26) : 0;
    p.block.position.y += (0.4 * sin(C.a * 2 - 0.9) * C.pace - 1.2 * lands) * U;
    p.block.rotateZ(0.03 * sin(C.a - 0.4) * C.pace);
    p.block.rotateX(0.04 * C.pace * max(0, sin(C.a * 2)) + 0.04 * lands);
  }
}

/* ------------------------------------------------------------ the chains over his yard ------------------------------------------------------------ */

/** The one he pulls: how high its ring is as it hangs there, and when he has pulled it. */
const RING = [-8, 54, 13];
const HAULED = 25;
function chains(m, dt, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const R = B.rope;
  R.on = 0;
  if (s != null && blow === 'gallowsdrop' && s < PULL.up) {
    const t = s < 0 ? k : 1;
    R.on = 1;
    const pulled = clamp((t - PULL.pulls) / (1 - PULL.pulls), 0, 1) ** 1.7;
    const gone = clamp((s - PULL.lets) / (PULL.up - PULL.lets), 0, 1) ** 2;
    at(_v, RING[0], lerp(RING[1] + 70 * (1 - smooth(clamp((t - PULL.comes) / (PULL.there - PULL.comes), 0, 1))), HAULED, pulled) + 90 * gone + (s > 0 ? 1.6 * exp(-s * 8) * sin(s * 40) : 0), RING[2]);
  } else if (B.next > NEXT.comes && B.next < NEXT.gone) {
    // On the end of it, the block.
    R.on = 1;
    on(m, p.block, _v, 0, BLOCK.half + 6, 0);
    if (B.next > NEXT.on - 0.06) { R.y0 ??= _v.y; _v.set(0, R.y0 + 90 * U * ((B.next - NEXT.on + 0.06) / (NEXT.gone - NEXT.on)) ** 2, (BLOCK_AT[2] - 2) * U); } else R.y0 = null;
  }
  p.pull.visible = !!R.on;
  p.pull.scale.setScalar(R.on ? 1 : 0.001);
  if (!R.on) { p.pull.position.copy(p.pull.userData.kept.p); return; }
  p.pull.position.copy(_v);
  const T = clock(m);
  p.pull.rotation.set(0.02 * sin(T * 3), 0.5 * sin(T * 1.4), 0.025 * sin(T * 2.3));
}

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** It is on. When he is hard pressed it is not altogether on, and there is something under it. */
function keepsHisHead(m, dt, C, { s }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const T = clock(m);
  B.loose += ((raging(m) ? 1 : 0) - B.loose) * soon(dt, 2.4);
  const jolts = s != null && s >= 0 ? exp(-s * 7) * max(0, sin(s * 14)) : 0;
  const want = B.loose * (0.8 + 0.24 * sin(T * 2.2) + 2.2 * jolts + 1.5 * clamp(C.hk, 0, 1) + 0.5 * C.pace * max(0, sin(C.a * 2 + 0.6)));
  B.lift += (want - B.lift) * soon(dt, 20);
  p.head.position.set(HASK_BONES.neck[0] * U, (HASK_BONES.neck[1] + B.lift) * U, HASK_BONES.neck[2] * U);
  p.head.rotateZ(0.07 * B.loose * sin(T * 1.7));
  p.seam.visible = B.loose > 0.02;
  p.edges.visible = B.loose > 0.02;
}

/* ------------------------------------------------------------ his left hand ------------------------------------------------------------ */

const PALM = 3.6 * U;
const FIST = 1 * U;
/** Along the edge that he has turned up, from the heel of it to the toe. */
const edgeAt = (m, v, d) => on(m, m.model.parts.hand, v, 0.4, AXE.head + d, sqrt(max(0, (AXE.wide + 6) ** 2 - d * d)) - 6);
function hands(m, dt, C, { s, blow, k }) {
  const p = m.model.parts;
  const B = bodyOf(m);
  const { sp } = m.fighting;
  const u = C.into;
  let shut = clamp(sp.two, 0, 1) > 0.5;
  const [hones, reads, wipes, feels] = [0, 1, 2, 3].map((n) => doing(m, n));
  // With nothing else to do, his thumb is in his belt.
  const idle = (1 - clamp(sp.two, 0, 1)) * (s == null ? 1 : 0) * (1 - (m.man?.up || 0)) * (1 - max(hones, reads, wipes, feels));
  B.belt += (idle - B.belt) * soon(dt, 8);
  if (B.belt > 0.01) { layHand(m, 'L', on(m, p.body, _t, -6.4, 0.6, 9.4), wayIn(m, p.body, _w, 0.8, -0.5, 0.1), wayIn(m, p.body, _v, 0, -0.1, -1), B.belt, 1.4 * U, 0.7); shut ||= B.belt > 0.5; }
  if (s != null && blow === 'blockthrow' && s < 0) {
    const w = ramp(0.03, TOSS.reach, k) * (1 - ramp(TOSS.thrown, TOSS.cast, k));
    handTo(m, 'L', k < TOSS.takes ? on(m, p.block, _t, HOLD.x * 0.93, HOLD.y * 0.93, HOLD.z * 0.93) : handAt(min(k, TOSS.thrown), _t), w, 0.5, FIST);
    shut = k > TOSS.reach - 0.03 && k < TOSS.thrown;
  }
  if (s != null && blow === 'gallowsdrop') {
    const w = s < 0 ? ramp(0.1, PULL.has - 0.04, k) : 1 - ramp(PULL.lets - 0.04, PULL.lets + 0.14, s);
    handTo(m, 'L', on(m, p.pull, _t, 0, -4.8, 0), B.rope.on ? w : 0, 0.5, FIST);
    shut = w > 0.7;
  }
  p.stone.visible = hones > 0 && u > 0.16 && u < 0.8;
  if (hones > 0) {
    const n = honing(u);
    const q = (n % 1) / 0.7;
    // Along it, and off it, and back.
    edgeAt(m, _t, q < 1 ? lerp(-7, 7, q) : lerp(7, -7, smooth((q - 1) / 0.43)));
    _t.addScaledVector(wayIn(m, p.hand, _w, 0.2, 0, 1), (1.6 + (q > 1 ? 3 * sin(((q - 1) / 0.43) * PI) : 0)) * U);
    const w = hones * ramp(0.2, HONES.from, u) * (1 - ramp(HONES.to, HONES.to + 0.08, u));
    layHand(m, 'L', _t, wayIn(m, p.hand, _w, -0.3, 0.9, 0.2), wayIn(m, p.hand, _v, 0, 0, -1), w, 2.2 * U, 0.5);
    shut = true;
  }
  p.list.visible = reads > 0 && u > READS[0] && u < READS[6];
  if (reads > 0) {
    // Off his belt, and out before him.
    const out = ramp(READS[0], READS[1] + 0.02, u) * (1 - ramp(READS[5], READS[6], u));
    on(m, p.skirts, _t, 7, -1, 10).lerp(on(m, p.body, _d, -5.6, 8.4, 19), out);
    layHand(m, 'L', _t, _w.set(lerp(0.6, 1, out), lerp(-0.6, 0.1, out), 0.2), _v.set(0.1, 0, -1), reads * ramp(0.1, READS[0] - 0.02, u) * (1 - ramp(READS[6], READS[6] + 0.08, u)), PALM, 0.4);
    shut = u > READS[0];
    // It hangs by its stick, however he has his hand.
    p.list.quaternion.setFromRotationMatrix(_m.extractRotation(placeOf(p.handL, m.model.root, _m))).invert().multiply(_r.setFromEuler(_e.set(0.1, 0, 0.03 * sin(u * 50))));
    p.list.scale.set(1, max(0.06, ramp(READS[1], READS[2], u) * (1 - ramp(READS[4], READS[5], u))), 1);
  }
  if (wipes > 0) {
    const w = wipes * ramp(0.14, WIPES[0], u) * (1 - ramp(WIPES[4], WIPES[4] + 0.08, u));
    const looks = ramp(WIPES[2], WIPES[3], u);
    const t = u < WIPES[1] ? clamp((u - WIPES[0]) / (WIPES[1] - WIPES[0] - 0.03), 0, 1) : clamp((u - WIPES[1]) / (WIPES[2] - WIPES[1]), 0, 1);
    const back = u > WIPES[1] - 0.03 && u < WIPES[1] ? 1 : 0;
    const down = back ? 0 : smooth(t);
    on(m, p.body, _t, -2.6, lerp(7, -4.4, down), 10.9 + 1.9 * min(1, down * 2.4) + 3 * back);
    _t.lerp(on(m, p.body, _d, -4.6, 13, 17), looks);
    // Its fingers down, and its palm to him; and then up, and he has a look at the palm of it.
    layHand(m, 'L', _t, _w.set(lerp(0.5, 0.2, looks), lerp(-0.86, 0.95, looks), lerp(0.1, 0.2, looks)), _v.set(0.1 + 0.8 * sin((u - WIPES[3]) * 30) * ramp(WIPES[3] + 0.04, WIPES[3] + 0.08, u), 0.1 * looks, -1), w, PALM, 0.5);
    shut = false;
  }
  if (feels > 0) {
    const w = feels * ramp(0.12, FEELS[0], u) * (1 - ramp(FEELS[6], FEELS[6] + 0.08, u));
    const pats = u > FEELS[5] && u < FEELS[6] ? 1.4 * abs(sin(((u - FEELS[5]) / (FEELS[6] - FEELS[5])) * PI * 2)) : 0;
    layHand(m, 'L', on(m, p.body, _t, -7 - pats, 17, 3.6), wayIn(m, p.body, _w, 0.24, 0.7, -0.6), wayIn(m, p.body, _v, 1, -0.1, 0), w, PALM, 0.8);
    shut = false;
  }
  p.fistL.visible = shut;
  for (const o of p.openL) o.visible = !shut;
}

/* ------------------------------------------------------------ what is alight ------------------------------------------------------------ */

function lit(m, dt, C, { s, k }) {
  const B = bodyOf(m);
  const T = clock(m);
  const up = m.man?.up || 0;
  const coil = s != null && s < 0 ? k : 0;
  const lands = s == null || s < 0 ? 0 : 1 - ramp(0.05, 0.6, s);
  B.glow += (0.74 + 0.16 * up + 0.4 * coil + 0.5 * lands + 0.3 * clamp(C.hk, 0, 1) + 0.24 * B.loose - B.glow) * soon(dt, 10);
  lights(m.model.fire, B.glow + 0.05 * sin(T * 2.1) + 0.04 * sin(T * 13) * B.loose, clamp(0.4 * coil + 0.6 * lands, 0, 1));
}

/* ------------------------------------------------------------ what hangs from him ------------------------------------------------------------ */

function hangs(m, dt, C) {
  const p = m.model.parts;
  const t = clock(m);
  const [x, z] = drift(m, C, t, 1);
  const { sp } = m.fighting;
  const nods = p.head.rotation.x;
  swing(m, 'peak', p.peak, dt, { x: x * 0.5 + 0.1 * sin(C.a * 2 + 0.6) * C.pace - 0.3 * B2(m), z: z * 0.7, stiff: 60, damp: 4, rest: PEAKED });
  swing(m, 'tail', p.tail, dt, { x: x * 1.4 - 0.4 * nods, z: z * 1.6 + 0.06 * sin(t * 1.3), stiff: 34, damp: 2.8, rest: FOLDED });
  // (The end of the rope hangs before him: it goes away from him as he bends, and never into him.)
  swing(m, 'noose', p.noose, dt, { x: min(0.02, x * 0.5 - 0.95 * (sp.lean + 0.3 * sp.tip) + 0.1), z: z - sp.roll, stiff: 46, damp: 3 });
  swing(m, 'nooseEnd', p.nooseEnd, dt, { x: min(0.1, x * 0.8), z: z * 1.2, stiff: 30, damp: 2.6 });
}
const B2 = (m) => min(1, abs(bodyOf(m).spin) * 0.4);
/** The first length of his hood stands up and back; the second has folded over. */
const PEAKED = [-0.62, 0, 0.1];
const FOLDED = [-1.5, 0, 0.34];

/* ------------------------------------------------------------ what comes off him ------------------------------------------------------------ */

const BLOOD = [COURT.blood, COURT.bloodHi, COURT.bloodDeep, 0x3a0a0e];
const SPARK = [0xffe8a8, 0xffc050, 0xff8a2a, 0xffffff];
const CHIPS = [0x8a6244, 0x543622, 0xa87c54, 0x3a2416];
function sheds(m, dt, C, { s, wind, blow }) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const B = bodyOf(m);
  const u = C.into;
  const once = (key, when) => { const now = when && B[key] !== true; B[key] = when; return now; };
  // The light there is under his head gets out.
  for (const { R } of monsterEvents(m, 'neck', 26 * B.loose, B.loose > 0.1)) { const a = R() * PI * 2; p.seam.localToWorld(at(_v, sin(a) * 4, 0.6, cos(a) * 4)); g.fx.emit(_v.x, _v.y, _v.z, sin(a) * 0.8, 0.8 + R() * 1.2, cos(a) * 0.8, BLOOD[(R() * 3) | 0], 0.08 + R() * 0.1, 0.8, -0.4); }
  for (const { R } of monsterEvents(m, 'edge', 14 * B.loose, B.loose > 0.1)) { edgeAt(m, _v, (R() - 0.5) * 16); m.model.root.localToWorld(_v); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.5, -0.2 - R() * 0.4, (R() - 0.5) * 0.5, BLOOD[(R() * 2) | 0], 0.08 + R() * 0.08, 0.7, 5); }
  // Each time the stone goes along it.
  if (habitOf(m, 0) > 0.4 && u > HONES.from && u < HONES.to && (honing(u) % 1) < 0.7) for (const { R } of monsterEvents(m, 'hones', 60)) { p.stone.localToWorld(at(_v, 0, -3, 0)); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 3, 1 + R() * 2.4, (R() - 0.5) * 3, SPARK[(R() * 4) | 0], 0.05 + R() * 0.06, 0.4, 9); }
  const heap = (key, v, n, pal, by) => { const R = monsterDice(m, key, m.stateN || 0); for (let i = 0; i < n; i++) g.fx.emit(v.x + (R() - 0.5) * 1.4, v.y + 0.1, v.z + (R() - 0.5) * 1.4, (R() - 0.5) * by, by * (0.3 + R() * 0.7), (R() - 0.5) * by, pal[(R() * pal.length) | 0], 0.1 + R() * 0.14, 0.9, 11); };
  if (once('landed', B.next > NEXT.on && B.next < 3)) { p.block.getWorldPosition(_v); g.fx.dust?.(_v.x, _v.y, _v.z, 8, 1.8, 0x6a5a50); }
  if (once('broke', B.next >= 0 && B.next < 0.2)) { m.obj.localToWorld(_v.set(0, 0, m.throwTo ?? 4)); _v.y = m.y; heap('broke', _v, 40, CHIPS, 8); }
  if (once('laid', s != null && blow === 'execution' && s < 0 && s > -wind * (1 - TAKES.laid) && s < -wind * (1 - TAKES.looked))) { on(m, p.hand, _v, 0, AXE.head, 0); m.model.root.localToWorld(_v); g.fx.dust?.(_v.x, m.y, _v.z, 4, 1, 0x6a5a50); }
  if (once('hauled', s != null && blow === 'gallowsdrop' && s > -0.02 && s < 0.2)) { p.pull.getWorldPosition(_v); heap('hauled', _v, 14, SPARK, 4); }
}

/* ------------------------------------------------------------ the end of him ------------------------------------------------------------ */

/**
 * By seconds since: he has put up his axe; the block is off his back, and before him; he is on his knees to it; his neck is in it. His axe has got up by
 * itself; it is as high as it goes; it falls; it is down. His head comes to rest; it looks at you; and is out. And he is gone.
 */
export const DONE = { strain: 0.24, plants: 0.6, unloads: 0.46, down: 1.14, kneels: 0.9, knelt: 1.6, bows: 1.5, bowed: 2.06, rises: 1.3, high: 2.3, falls: 2.66, cut: 2.8, rolls: 3.7, looks: 3.9, dims: 4.2, out: 4.6, gone: 5.2 };
const JOINTS = {
  base: [turned(-0.05), turned(0.06), turned(0.5)], body: [turned(-0.26, 0.1), turned(0.1), turned(0.94)], head: [turned(-0.3), turned(0.24), turned(0.16)],
  legL: [turned(-0.24, 0, -0.08), turned(-0.16, 0, -0.16), turned(-0.66, 0, -0.2)], legR: [turned(0.14, 0, 0.08), turned(-0.16, 0, 0.16), turned(-0.66, 0, 0.2)],
  kneeL: [turned(0.3), turned(1.6), turned(1.66)], kneeR: [turned(0.2), turned(1.6), turned(1.66)], footL: [turned(0), turned(0.9), turned(0.9)], footR: [turned(-0.29), turned(0.9), turned(0.9)],
  armL: [turned(-0.4, 0, -0.8), turned(-0.6, 0, -0.2), turned(-1.2, 0, -0.3)], armR: [turned(-0.5, 0, 0.6), turned(-0.6, 0, 0.2), turned(-1.2, 0, 0.3)], elbowL: [turned(-0.6), turned(-1), turned(-0.8)], elbowR: [turned(-0.8), turned(-1), turned(-0.8)],
};
/** Where he puts it down; and his axe: as it stands beside him, up, and down. [x, y, z of the grip, and how far it has come over] */
const BEFORE = [0, BLOCK.half, 23];
const STANDS = [21, 17.6, 6, 0];
const HIGH = [22, 47, 25, -0.5];
const DOWN = [24, 25, 24, PI / 2];
/** How it is turned in those: its edges to the two sides of him, and over by `a`. */
const over = (q, a) => q.setFromAxisAngle(_s.set(0, 0, 1), a).multiply(_r.setFromAxisAngle(_s.set(0, 1, 0), PI / 2));
/** His head, from the cut: [how far through it, x, y, z, how it is turned]. */
const ROLLS = [[0.16, -1, 11, 33, 2.6, 0, 0], [0.32, -3, 5.6, 38, 4.1, -0.1, 0], [0.5, -5.4, 8, 42, 5.4, -0.2, 0.1], [0.68, -7.4, 5, 45, 6.6, -0.3, 0.1], [0.84, -8.4, 5.2, 46.6, 6.16, -0.4, 0.06], [1, -8.8, 4.6, 47, 6.34, -0.4, 0.1]];

export function beheaded(m, dt, u, side = 1) {
  const { root, parts: p, walk: W, fighter: F, mat, fire } = m.model;
  const o = m.obj;
  const B = bodyOf(m);
  const T = clock(m);
  const { base } = F;
  m.lasts = DONE.gone + 0.9;
  const joints = { base, body: p.body, head: p.head, legL: W.legs[0].hip, legR: W.legs[1].hip, kneeL: W.legs[0].knee, kneeR: W.legs[1].knee, footL: W.legs[0].foot, footR: W.legs[1].foot, armL: p.armL, armR: p.armR, elbowL: p.elbowL, elbowR: p.elbowR };
  const D = (m.ending ||= {
    from: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.quaternion.clone()])), at: base.position.clone(), R: monsterDice(m, 'beheaded', 0), lift: B.lift, loose: B.loose,
    balls: W.legs.flatMap((L) => [[L.foot, 0, -1.7, 6.4, 0.8], [L.foot, 0, -1.7, -2.6, 0.8], [L.foot, 0, -0.7, 5.4, 1.8], [L.knee, 0, 0, 1, 3.2]]).map(([j, ...v]) => [j, ...v.map((n) => n * U)]),
  });
  const loose = (key, node) => { if (!D[key]) { o.attach(node); D[key] = [node.position.clone(), node.quaternion.clone()]; } return D[key]; };
  const strain = smooth(clamp(u / DONE.strain, 0, 1));
  const kneels = ramp(DONE.kneels, DONE.knelt, u);
  const bows = ramp(DONE.bows, DONE.bowed, u);
  const slumps = ramp(DONE.cut, DONE.cut + 0.5, u);
  for (const [k, j] of Object.entries(joints)) if (k !== 'head' || u < DONE.cut) j.quaternion.copy(D.from[k]).slerp(JOINTS[k][0], strain).slerp(JOINTS[k][1], kneels).slerp(JOINTS[k][2], bows);
  p.body.scale.setScalar(1);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.updateMatrixWorld(true);
  base.position.set(lerp(D.at.x, F.at.x, strain), lerp(lerp(D.at.y, F.at.y, strain), 8 * U, kneels), lerp(lerp(D.at.z, F.at.z, strain), (6 - 1 * bows) * U, kneels));
  base.position.y += under(o, D.balls, 0.01);
  base.position.y -= 0.6 * slumps * U;
  if (p.jaw) p.jaw.rotation.x += (0.3 * strain * (1 - kneels) - p.jaw.rotation.x) * soon(dt, 9);

  /* The block: off his back, round by his left, and down before him. */
  const box = loose('box', p.block);
  p.block.visible = true;
  const off = clamp((u - DONE.unloads) / (DONE.down - DONE.unloads), 0, 1);
  const sets = smooth(off);
  p.block.position.copy(box[0]).lerp(at(_v, ...BEFORE), sets);
  p.block.position.x -= 21 * sin(sets * PI) * U;
  p.block.position.y += 5 * sin(sets * PI) * U;
  const thud = u > DONE.down ? exp(-(u - DONE.down) * 12) * abs(sin((u - DONE.down) * 26)) : 0;
  const hit = u > DONE.cut ? exp(-(u - DONE.cut) * 14) * sin((u - DONE.cut) * 50) : 0;
  p.block.position.y += (0.5 * thud) * U;
  p.block.quaternion.copy(box[1]).slerp(_q.identity(), sets).premultiply(_r.setFromAxisAngle(_v.set(1, 0, 0), 0.03 * thud + 0.03 * hit));

  /* (It is off his back, and no part of him any more: this is where a place on it is.) */
  const onBox = (x, y, z) => at(_t, x, y, z).applyQuaternion(p.block.quaternion).add(p.block.position);
  /* His hands: the one lets the axe stand; both of them put it down; and take hold of it. */
  const lets = ramp(DONE.plants, DONE.plants + 0.16, u);
  const carries = ramp(DONE.unloads - 0.06, DONE.unloads + 0.1, u) * (1 - ramp(DONE.down, DONE.down + 0.14, u));
  p.handL.rotation.set(0, 0, 0);
  p.handR.rotation.set(0, 0, 0);
  if (carries > 0) { handTo(m, 'L', onBox(-7.6, 2, 1.4), carries, 0.6, FIST); handTo(m, 'R', onBox(7.6, 2, 1.4), carries * lets * ramp(0.4, 0.7, off), 0.4, FIST); }
  const holds = ramp(DONE.bows - 0.1, DONE.bowed - 0.1, u) * (1 - 0.86 * slumps);
  if (holds > 0) for (const [k, q] of [['L', -1], ['R', 1]]) layHand(m, k, onBox(q * 7.8, 1.6, -1), _w.set(0, -0.3, 1), _v.set(-q, 0, 0), holds, PALM, 0.7);
  p.fistL.visible = carries > 0.3;
  for (const q of p.openL) q.visible = !(carries > 0.3);

  /* His axe: beside him; and up, nobody's hands on it; and down. */
  const axe = loose('axe', p.hand);
  const plant = ramp(DONE.strain - 0.06, DONE.plants, u);
  const up = ramp(DONE.rises, DONE.high, u);
  const fall = clamp((u - DONE.falls) / (DONE.cut - DONE.falls), 0, 1) ** 2;
  const spot = (a, b, k, i) => lerp(a[i], b[i], k);
  const rings = u > DONE.plants && u < DONE.rises ? 0.05 * exp(-(u - DONE.plants) * 7) * sin((u - DONE.plants) * 44) : 0;
  at(_t, ...[0, 1, 2].map((i) => lerp(spot(STANDS, HIGH, up, i), DOWN[i], fall)));
  _t.y += 0.5 * U * up * (1 - fall) * sin(u * 9);
  over(_q, lerp(lerp(STANDS[3], HIGH[3], up), DOWN[3], fall) + rings + 0.02 * hit);
  p.hand.position.copy(axe[0]).lerp(_t, plant);
  p.hand.position.y += sin(plant * PI) * 6 * U;
  p.hand.quaternion.copy(axe[1]).slerp(_q, plant);

  /* His head. */
  if (u < DONE.cut) p.head.position.y = (HASK_BONES.neck[1] + D.lift * (1 - kneels)) * U;
  else {
    const head = loose('head', p.head);
    const t = clamp((u - DONE.cut) / (DONE.rolls - DONE.cut), 0, 1);
    let i = 0;
    while (i < ROLLS.length - 1 && ROLLS[i][0] < t) i++;
    const b = ROLLS[i];
    const a = ROLLS[i - 1];
    const k = clamp((t - (a ? a[0] : 0)) / (b[0] - (a ? a[0] : 0)), 0, 1);
    if (a) { at(_t, a[1], a[2], a[3]); _q.setFromEuler(_e.set(a[4], a[5], a[6])); } else { _t.copy(head[0]); _q.copy(head[1]); }
    p.head.position.copy(_t).lerp(at(_v, b[1], b[2], b[3]), k);
    p.head.quaternion.copy(_q).slerp(_r.setFromEuler(_e.set(b[4], b[5], b[6])), k);
    // It has a look at who has come to see it.
    p.head.rotateY(0.34 * ramp(DONE.looks - 0.1, DONE.looks + 0.1, u));
  }

  /* What is under it comes out; and his lights go up, and out. */
  p.seam.visible = D.loose > 0.02 || u >= DONE.cut;
  p.edges.visible = u > DONE.rises && u < DONE.cut + 0.6;
  const flare = ramp(DONE.rises, DONE.high, u) * (1 - ramp(DONE.cut + 0.1, DONE.cut + 0.7, u));
  const blinks = u > DONE.looks + 0.16 && u < DONE.looks + 0.24 ? 0.2 : 1;
  lights(fire, max(0.05, (0.9 + 0.5 * flare) * blinks * (1 - 0.94 * ramp(DONE.dims, DONE.out, u))), flare);
  for (const [q, x] of [[p.peak, PEAKED], [p.tail, FOLDED]]) q.rotation.x += (x[0] - 0.4 * bows * (u < DONE.cut ? 1 : 0) - q.rotation.x) * soon(dt, 5);
  p.noose.rotation.x += (-1.3 * bows - p.noose.rotation.x) * soon(dt, 8);
  p.stone.visible = p.list.visible = false;
  p.pull.visible = false;
  p.pull.scale.setScalar(0.001);
  for (const d of F.drapes) stirDrape(d, dt, { limbs: W.legs, fwd: 0, open: 0.4 * kneels });
  mat.emissive?.setRGB(0, 0, 0);
  spills(m, u, D);
}

/** What the ground makes of it, and the air. */
function spills(m, u, D) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const once = (key, when) => u >= when && !D[key] && (D[key] = true);
  const { R } = D;
  const heap = (x, y, z, n, v, pal) => { m.obj.localToWorld(at(_v, x, y, z)); g.fx.dust?.(_v.x, _v.y, _v.z, 6, 2.4, 0x6a5a50); for (let i = 0; i < n; i++) g.fx.emit(_v.x + (R() - 0.5) * 1.4, _v.y + 0.1, _v.z + (R() - 0.5) * 1.4, (R() - 0.5) * v, v * (0.3 + R() * 0.7), (R() - 0.5) * v, pal[(R() * pal.length) | 0], 0.1 + R() * 0.14, 0.9, 10); };
  if (once('stuck', DONE.plants)) heap(STANDS[0], 0, STANDS[2], 14, 3, CHIPS);
  if (once('set', DONE.down)) for (const x of [-7, 7]) heap(x, 0, BEFORE[2], 14, 4, CHIPS);
  if (once('knees', DONE.knelt - 0.1)) for (const x of [-5, 5]) heap(x, 0, 12, 8, 2.4, CHIPS);
  if (once('cut', DONE.cut)) { heap(0, BLOCK.half * 2, BEFORE[2], 30, 6, CHIPS); m.obj.localToWorld(at(_v, 0, 16, 24)); g.fx.burst?.(_v.x, _v.y, _v.z, BLOOD, 30, 5, 0.14, 0.8); m.game.shake?.(0.3); }
  if (once('bumps', DONE.cut + (DONE.rolls - DONE.cut) * 0.32)) heap(-3, 0, 38, 8, 2, CHIPS);
  // What has hold of his axe.
  for (const { R: r } of monsterEvents(m, 'nobody', 60, u > DONE.rises && u < DONE.cut)) { p.hand.localToWorld(at(_v, (r() - 0.5) * 3, -14 + r() * 20, (r() - 0.5) * 3)); g.fx.emit(_v.x, _v.y, _v.z, (r() - 0.5) * 0.7, 0.3 + r() * 0.7, (r() - 0.5) * 0.7, BLOOD[(r() * 4) | 0], 0.12 + r() * 0.16, 0.6, -0.2); }
  for (const { R: r } of monsterEvents(m, 'neck', 70, u > DONE.cut && u < DONE.out)) { p.seam.localToWorld(at(_v, (r() - 0.5) * 6, 1, (r() - 0.5) * 6)); g.fx.emit(_v.x, _v.y, _v.z, (r() - 0.5) * 1.2, 1.2 + r() * 2.4, 0.4 + r() * 1.4, BLOOD[(r() * 3) | 0], 0.1 + r() * 0.14, 1, -0.6); }
}

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const LOOK = {
  unit: U, bones: HASK_BONES, burns: true, kind: HASK_KIND, held: 'axe', jaw: MUZZLE, skirts: 'skirts', skirtTop: -1,
  weapon: { grip: -0.25, palm: 0.02, out: 0.5, span: [-0.62, 0.3] }, hem: { stiff: 60, damp: 6.4, wide: 0.2 }, gait: { stride: 0.82, lift: 0.1, swing: 0.55, wide: 0.05 },
  extra(p, hang) {
    p.openL = p.handL.children.filter((o) => o.isMesh);
    p.fistL = hang(p.handL, [0, 0, 0], 'fistL');
    p.edges = hang(p.hand, [0, 0, 0], 'edges');
    p.block = hang(p.body, BLOCK_AT, 'block');
    p.seam = hang(p.body, HASK_BONES.neck, 'seam');
    p.peak = hang(p.head, PEAK_AT, 'peak');
    p.tail = hang(p.peak, [0, PEAK, -0.2], 'tail');
    p.peak.rotation.set(...PEAKED);
    p.tail.rotation.set(...FOLDED);
    p.noose = hang(p.body, [1.2, 12.2, 8.9], 'noose');
    p.nooseEnd = hang(p.noose, [0, -5.6, 0], 'nooseEnd');
    p.stone = hang(p.handL, [0.4, -1, 0], 'stone');
    p.list = hang(p.handL, [0, -1.6, 0], 'list');
    p.pull = hang(p.hip.parent, [0, 24, 0], 'pull');
    for (let i = 0; i < 6; i++) hang(p.pull, [0, 0.6 + i * CHAIN, 0], 'chain');
    p.pull.scale.setScalar(0.001);
    p.stone.visible = p.list.visible = p.edges.visible = p.seam.visible = p.pull.visible = p.fistL.visible = false;
    for (const o of [p.block, p.pull]) o.userData.kept = { p: o.position.clone(), q: o.quaternion.clone() };
  },
};
export function buildHask() {
  const model = buildMan(haskForm(), LOOK);
  model.fire.toneMapped = false;
  model.walk.busy = /wind|execution|wideswing|blockthrow|gallowsdrop|redwheel|recover|stagger/;
  return model;
}
