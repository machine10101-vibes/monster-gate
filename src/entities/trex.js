import { TREX_FORM, trexForm } from './trexForm.js';
import { buildTheropod, carryTheropod, fallTheropod, REST } from './theropod.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, glance, lerp, poseAt, ramp, soon } from './beastMoves.js';
import { monsterEvents } from './monsterDice.js';

/**
 * The Tyrant Rex: how it goes. All of it is heavy: it leans its whole weight over one foot and then the other, the ground
 * jumps as each comes down, its skull swings slowly round and everything else follows. It draws its head back and drives
 * its jaws down on what is before it, and tears; rears over on one leg and brings the other down; or turns right round on
 * one foot with its tail held out. src/entities/trexAI.js says what it wants; its body is in trexForm.js.
 */
const U = 0.05;
const { sin, abs, max, hypot, PI } = Math;
const TAU = PI * 2;
const NEVER = { test: () => false };
const AT_IT = /wind|bite|stomp|tail|roar|recover/;

/** Each foot as it comes down: the ground jumps, near it, and the dust goes up. */
function tread(m, L) {
  const g = m.game;
  const P = g?.player?.pos;
  if (!g || !P) return;
  const far = hypot(P.x - m.x, P.z - m.z);
  if (far < 26) g.shake?.(0.06 + (26 - far) * 0.004);
  if (far < 30) g.audio?.tone?.(42, 0.12, 'sine', 0.06, -10);
  g.fx?.dust?.(L.x, L.y, L.z, 4, 1.6);
}

export function buildTyrantRex() {
  return buildTheropod(trexForm(), TREX_FORM, U, { stand: 2.4, wide: 0.86, feet: { lift: 0.2, soft: 0.03, stride: 0.98, hang: 0.4, roll: 0.8, busy: AT_IT, air: NEVER, tread } });
}

/* The numbers of src/entities/theropod.js. */
const CHOMP = [
  [-0.55, {}],
  [-0.26, { low: 0.6, pitch: -0.2, fwd: -0.16, neck: -0.42, head: -0.06, jaw: 0.95, open: 0.5, tail: -0.1 }, 'out'],
  [-0.15, { low: 0.9, pitch: -0.24, fwd: -0.2, neck: -0.5, head: -0.1, jaw: 1.2, open: 0.6, tail: -0.1 }],
  [0, { low: 2.6, pitch: 0.28, fwd: 0.32, out: 0.5, neck: 0.06, head: 0.04, jaw: 0.16, open: 0.3, tail: 0.3, Rz: 0.3 }, 'in'],
  [0.09, { low: 2.8, pitch: 0.28, fwd: 0.34, out: 0.5, neck: 0.08, head: 0.04, jaw: 0.08, open: 0.3, tail: 0.3, Rz: 0.3 }],
  [0.34, { low: 1.4, pitch: -0.06, fwd: 0.2, out: 0.2, neck: -0.3, head: -0.2, jaw: 0.12, open: 0.5, tail: 0, Rz: 0.26 }],
  [0.95, {}],
];
const STOMP = [
  [-0.55, {}],
  [-0.28, { low: -0.6, pitch: -0.3, shift: -0.2, roll: -0.08, neck: -0.05, jaw: 0.6, open: 0.7, tail: -0.05, Ly: 0.42, Lz: 0.4, Lt: -0.2 }, 'out'],
  [-0.14, { low: -1, pitch: -0.4, shift: -0.24, roll: -0.1, neck: -0.05, jaw: 1, open: 0.9, tail: -0.1, Ly: 0.56, Lz: 0.56, Lt: -0.28 }],
  [0, { low: 2, pitch: 0.12, shift: 0.05, roll: 0.05, fwd: 0.1, neck: 0.1, head: 0.2, jaw: 1, open: 0.5, tail: 0.2, Lz: 0.4 }, 'in'],
  [0.1, { low: 3.2, pitch: 0.16, shift: 0.06, roll: 0.05, fwd: 0.12, neck: 0.08, head: 0.14, jaw: 0.8, open: 0.4, tail: 0.1, Lz: 0.4 }, 'out'],
  [0.4, { low: 1.4, pitch: 0.06, neck: 0, jaw: 0.4, open: 0.2, Lz: 0.24 }],
  [0.95, {}],
];
/** How long before the tail comes round to its mark it begins to turn, and how long it takes to go right round. */
const TURN = [0.28, 0.6];
const SWEEP = [
  [-0.55, {}],
  [-0.36, { low: 2.2, twist: -0.42, wag: -0.6, neck: 0.1, yaw: 0.4, jaw: 0.5, tail: -0.1 }, 'out'],
  [-0.28, { low: 2.4, twist: -0.46, wag: -0.7, neck: 0.1, yaw: 0.4, jaw: 0.6, tail: -0.1 }],
  [-0.12, { low: 1.6, twist: 0.1, wag: -1.3, roll: 0.03, shift: 0.02, jaw: 1, open: 0.6, tail: -0.2, Lx: -0.18, Ry: 0.24, Rz: 0.1 }],
  [0.02, { low: 1.4, twist: 0.2, wag: -1.2, roll: 0.03, shift: 0.02, jaw: 1, open: 0.6, tail: -0.25, Lx: -0.18, Ry: 0.28, Rz: 0.16 }],
  [0.2, { low: 1.8, twist: 0.16, wag: -0.4, roll: 0.02, jaw: 0.8, open: 0.4, tail: -0.1, Lx: -0.12, Ry: 0.12, Rz: 0.1 }],
  [0.32, { low: 2.6, twist: 0.2, wag: 0.7, jaw: 0.5 }, 'out'],
  [0.5, { low: 1.4, wag: 0.4, jaw: 0.3 }],
  [0.95, {}],
];

/* A roar: a breath drawn in with its head up, and then its whole neck thrown out behind it. */
const DRAW = { low: 0.4, pitch: -0.18, neck: -0.45, head: -0.2, jaw: 0.35, open: 0.3, tail: -0.1 };
const ROAR = { low: 2.2, pitch: 0.06, neck: -0.2, out: 0.6, head: -0.34, jaw: 1.3, open: 1, tail: 0.2 };
/* What it does as it stands about. */
const SCENT = { pitch: -0.1, neck: -0.34, head: -0.24, jaw: 0.12 };
const GROWL = { low: 1.8, pitch: 0.12, neck: 0.2, out: 0.3, head: 0.14, jaw: 0.42, tail: 0.2 };
/* Its charge: gathered, and then gone. */
const GATHER = { low: 2.6, pitch: 0.12, fwd: -0.16, neck: 0.12, out: 0.3, head: 0.06, jaw: 0.5, tail: 0.3 };
const CHARGE = { low: 0.8, pitch: 0.08, neck: 0, out: 0.5, head: 0, jaw: 0.8, open: 0.3, tail: 0.25 };

/** Which blow this is, and how far into it: { way, s } or null. By itself (the landing tour) it turns after its windup, not before. */
function blowOf(m, B) {
  const s = blowTime(m);
  if (s == null || /^charge/.test(m.state)) return null;
  if (worldBlow(m)) return { way: [CHOMP, STOMP, SWEEP][strokeOf(m, 3)], s };
  if (/bite|stomp|tail/.test(m.state)) B.way = /bite/.test(m.state) ? CHOMP : /stomp/.test(m.state) ? STOMP : SWEEP;
  return { way: B.way || CHOMP, s: B.way === SWEEP ? s - TURN[0] : s - 0.1 };
}
const mix = (P, pose, k) => {
  for (const n in pose) P[n] = lerp(P[n] || 0, pose[n], k);
};

/** Its pose this frame. Returns how far round it has turned with its tail out, in radians. */
export function poseTrex(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.rex ||= { P: {}, v: { ...REST }, does: 0, roar: 9, spent: m.hp < m.maxHp * 0.5, low: 0, out: 0, yaw: 0, calm: true });
  const st = m.state || 'idle';
  const calm = /^(idle|wander|roam)$/.test(st);
  const C = carriage(m, dt, { t, look, breaths: 1.15, every: 4.4 });
  C.t = t;
  const { pace, run, a } = C;
  const hit = blowOf(m, B);
  const P = hit ? poseAt(hit.way, hit.s, m.blow.wind, B.P) : B.P;
  if (!hit) for (const n in P) P[n] = 0;
  // One first seen in the middle of a blow comes into it by degrees, and does not turn.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { whole: hit.s < -TURN[0], seen: 0 });
  B.s = hit ? hit.s : null;
  if (hit && !B.whole) {
    B.seen += dt;
    for (const n in P) P[n] *= ramp(0, 0.5, B.seen) * (/^[LR]/.test(n) ? 0 : 1);
  }

  /* It roars as it sees something to kill, and again when it is half dead; walking or standing. */
  if (B.calm && !calm && !hit && m.serverAuthoritative && !(t - B.last < 14)) B.roar = 0;
  if (!B.spent && m.hp < m.maxHp * 0.5) Object.assign(B, { spent: true, roar: hit ? 9 : 0 });
  if (B.roar === 0) {
    B.last = t;
    m.game?.audio?.tone?.(55, 1.3, 'sawtooth', 0.16, -25);
  }
  B.calm = calm;
  if (B.roar < 1.7) B.roar += dt;
  const into = st === 'roar' ? m.t : hit ? 9 : B.roar;
  const draw = ramp(0, 0.24, into) * (1 - ramp(0.28, 0.42, into));
  const roar = ramp(0.28, 0.42, into) * (1 - ramp(1.15, 1.5, into));
  mix(P, DRAW, draw);
  mix(P, ROAR, roar);

  /* Its habits: it lifts its head and tastes the air, or growls low at nothing. */
  let habit = 0;
  const G = glance(m, t + 20, 7);
  if (calm) {
    const way = G.what < 0.36 ? SCENT : G.what > 0.72 ? GROWL : null;
    B.habit = way || B.habit;
    habit = way ? ramp(0.04, 0.16, G.into) * (1 - ramp(0.5, 0.62, G.into)) * ramp(0.7, 1, C.still) : 0;
  }
  B.does += (habit - B.does) * soon(dt, 5);
  const own = B.does > 0.004 && B.habit && !hit ? B.habit : null;
  if (own && roar + draw < 0.01) mix(P, own, B.does);
  const charging = st === 'charge' ? 1 : 0;
  B.charge = (B.charge || 0) + (charging - (B.charge || 0)) * soon(dt, 8);
  B.gather = (B.gather || 0) + ((st === 'chargewind' ? 1 : 0) - (B.gather || 0)) * soon(dt, 8);
  if (B.gather > 0.004) mix(P, GATHER, B.gather);
  if (B.charge > 0.004) mix(P, CHARGE, B.charge);

  const v = B.v;
  for (const n in v) v[n] = 0;
  for (const n in P) v[n] = P[n];

  /* Between: hunting, its head goes down and out in front of it. */
  const hunting = !calm && !hit ? 1 - max(roar, draw) : 0;
  B.low += (hunting * 1.1 - B.low) * soon(dt, 4);
  B.out += (hunting * lerp(0.3, 0.6, run) - B.out) * soon(dt, 4);
  v.low += B.low;
  v.out += B.out;
  v.neck += 0.05 + 0.1 * B.out - hk * 0.16 - 0.1 * C.high * C.still * (calm ? 1 : 0) + sin(2 * a + 0.4) * 0.035 * pace;
  v.pitch += 0.03 * hunting - hk * 0.05;
  v.head += 0.12 + hk * 0.12;
  B.yaw += (C.yaw - B.yaw) * soon(dt, 4);
  v.yaw += B.yaw * 1.1 * (1 - B.does * 0.5) - hk * 0.1;
  v.tilt = C.tilt + sin(a) * 0.05 * pace;
  // As it roars its whole head shakes; as it bites it worries at what it has hold of.
  const shake = roar * 0.03 + (own === GROWL ? B.does * 0.008 : 0);
  v.head += sin(t * 47) * shake;
  v.yaw += sin(t * 41 + 1) * shake;
  const worry = hit && hit.way === CHOMP && B.whole ? ramp(0.03, 0.1, hit.s) * (1 - ramp(0.3, 0.44, hit.s)) : 0;
  if (worry) {
    v.yaw += worry * sin(hit.s * 27) * 0.4;
    v.tilt += worry * sin(hit.s * 27 + 1) * 0.3;
  }
  v.tail += 0.05;
  v.open += 0.1 * C.breath * 0.4;
  const pant = C.tired * (0.1 + 0.06 * C.breath);
  v.jaw = max(v.jaw * 0.84 + roar * 0.05 * sin(t * 40), pant, 0.24 + 0.05 * sin(t * 1.1) + hunting * 0.14, hk * 0.4);

  // It turns on one foot, and the other comes round with it.
  const round = hit && hit.way === SWEEP && B.whole ? clamp((hit.s + TURN[0]) / TURN[1], 0, 1) : 0;
  const turning = round > 0 && round < 1 ? 1 : 0;
  for (const L of W.legs) L.held = turning;
  carryTheropod(m, dt, C, v, { hit: !!hit, stiff: hit ? 0.9 : 0.6 });

  for (const { R } of monsterEvents(m, 'roardust', 26, roar > 0.2)) {
    const [s, c] = [sin(m.yaw), Math.cos(m.yaw)];
    m.game?.fx?.emit?.(m.x + s * 6.4, m.y + 5.4, m.z + c * 6.4, s * 5 + (R() - 0.5) * 4, (R() - 0.3) * 2.4, c * 5 + (R() - 0.5) * 4, 0xd9c9a0, 0.14, 0.6, -0.5);
  }
  if (roar > 0.5 && !(B.shook > t - 0.12)) {
    B.shook = t;
    const P0 = m.game?.player?.pos;
    if (P0 && hypot(P0.x - m.x, P0.z - m.z) < 30) m.game.shake?.(0.08);
  }
  // By itself its brain turns it; World 1 leaves that to the screen.
  return worldBlow(m) ? (round < 0.5 ? 2 * round * round : 1 - 2 * (1 - round) ** 2) * TAU * (round < 1 ? 1 : 0) : 0;
}

export function fallTrex(m, dt, u, side) {
  return fallTheropod(m, dt, u, side, { over: 0.95, lie: 12, out: 12, hop: 8 });
}
