import { RAPTOR_FORM, raptorForm } from './raptorForm.js';
import { buildTheropod, carryTheropod, fallTheropod, REST } from './theropod.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring } from './beastMoves.js';
import { monsterEvents } from './monsterDice.js';

/**
 * The Battle Raptor: how it goes. Everything about it is quick and then quite still: its head snaps from one thing to
 * the next, its crest opens and shuts, it taps the sickle of one foot on the ground while it thinks. Hunting, it goes low
 * with its neck out and its tail straight behind it. It strikes like a snake with its jaws, or springs with both feet
 * before it and the sickles brought down. src/entities/raptorAI.js says what it wants; its body is in raptorForm.js.
 */
const U = 0.05;
const { sin, abs, max, floor, PI } = Math;
const ALWAYS = { test: () => true };
const NEVER = { test: () => false };
const AT_IT = /wind|bite|roar|recover|land/;

export function buildBattleRaptor() {
  return buildTheropod(raptorForm(), RAPTOR_FORM, U, { feet: { lift: 0.24, hang: 0.3, soft: 0.03, stride: 1.02, roll: 0.9, busy: AT_IT, air: NEVER } });
}

/* The numbers of src/entities/theropod.js, and `crest` (open), `cock` (the sickles drawn back, or below 0 brought down). */
const SNAP = [
  [-0.55, {}],
  [-0.24, { low: 1.4, pitch: -0.12, fwd: -0.18, out: -0.5, neck: -0.1, head: 0.12, jaw: 0.7, crest: 1, open: 0.35, tail: -0.1 }, 'out'],
  [-0.12, { low: 1.7, pitch: -0.14, fwd: -0.22, out: -0.62, neck: -0.12, head: 0.1, jaw: 1, crest: 1, open: 0.45, tail: -0.1 }],
  [0, { low: 2.4, pitch: 0.24, fwd: 0.42, out: 1.1, neck: 0.12, head: -0.04, jaw: 0.1, crest: 0.4, open: 0.9, grab: 0.4, tail: 0.3, Rz: 0.36, Lz: -0.06 }, 'in'],
  [0.1, { low: 2.3, pitch: 0.22, fwd: 0.44, out: 1, neck: 0.16, jaw: 0.04, crest: 0.4, open: 0.6, grab: 0.5, tail: 0.3, Rz: 0.36, Lz: -0.06 }],
  [0.3, { low: 1.8, pitch: 0.06, fwd: 0.3, out: 0.3, neck: -0.2, jaw: 0.1, crest: 0.6, open: 0.4, grab: 0.2, tail: 0.1, Rz: 0.3 }],
  [0.95, {}],
];
const LEAP = [
  [-0.55, { low: 1 }],
  [-0.4, { low: 4, pitch: 0.06, fwd: -0.2, out: 0.2, jaw: 0.4, crest: 1, open: 0.2, tail: 0.3, cock: 1 }, 'out'],
  [-0.32, { low: 4.4, pitch: 0.06, fwd: -0.24, out: 0.2, jaw: 0.5, crest: 1, open: 0.2, tail: 0.4, cock: 1 }],
  [-0.2, { low: -0.6, pitch: -0.3, fwd: 0.06, out: 0.1, jaw: 0.8, crest: 1, open: 0.8, tail: -0.3, cock: 1, Lz: -0.2, Ly: 0.16, Lt: 0.6, Rz: -0.1, Ry: 0.2, Rt: 0.6 }, 'out'],
  [-0.08, { low: 0, pitch: -0.62, fwd: 0.12, out: 0.4, jaw: 1, crest: 1, open: 1, tail: -0.5, cock: 1.2, Lz: 0.62, Ly: 0.62, Lt: -0.7, Rz: 0.5, Ry: 0.72, Rt: -0.7 }],
  [0, { low: 0, pitch: -0.6, fwd: 0.16, out: 0.5, jaw: 0.9, crest: 1, open: 1, tail: -0.5, cock: -0.8, Lz: 0.92, Ly: 0.36, Lt: -0.3, Rz: 0.8, Ry: 0.46, Rt: -0.3 }, 'in'],
  [0.1, { low: 3.6, pitch: 0.1, fwd: 0.2, out: 0.4, jaw: 0.6, crest: 0.8, open: 0.7, grab: 0.2, tail: 0.3, cock: -0.6, Lz: 0.36, Ly: 0.1, Rz: 0.26, Ry: 0.1 }, 'out'],
  [0.34, { low: 2.6, pitch: 0.06, fwd: 0.1, out: 0.1, jaw: 0.3, crest: 0.8, open: 0.3, Lz: 0.2, Rz: 0.1 }],
  [0.95, {}],
];
/** Off the ground from when to when, and how high. */
const FLY = [-0.3, 0.08, 0.5];

/* What it does as it stands about. */
const SNIFF = { low: 3, pitch: 0.34, neck: 0.7, out: 0.55, head: 0.5, jaw: 0.06, tail: 0.1 };
const CALL = { low: -0.6, pitch: -0.26, neck: -0.5, out: 0.1, head: -0.3, jaw: 0.9, crest: 1, open: 0.4, tail: -0.1 };
const TAP = { low: 0.8, neck: 0.12, head: 0.1, crest: 0.35 };

/** Which blow this is, and how far into it: { way, s } or null. */
function blowOf(m, B) {
  const s = blowTime(m);
  if (s == null) return null;
  if (worldBlow(m)) return { way: strokeOf(m, 2) ? LEAP : SNAP, s };
  if (/bite|windup|leap/.test(m.state)) B.way = /bite/.test(m.state) ? SNAP : LEAP;
  return { way: B.way || SNAP, s };
}

/** Its pose this frame. Returns how far its whole body is off the ground. */
export function poseRaptor(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.raptor ||= { P: {}, v: { ...REST }, does: 0, roar: m.hp < m.maxHp * 0.5 ? 9 : -1, crest: { x: 0, v: 0 }, cock: 0, low: 0, out: 0 });
  const st = m.state || 'idle';
  const calm = /^(idle|wander)$/.test(st);
  const C = carriage(m, dt, { t, look, breaths: 2.6, every: 1.9 });
  C.t = t;
  const { pace, run, a } = C;
  const hit = blowOf(m, B);
  const P = hit ? poseAt(hit.way, hit.s, m.blow.wind, B.P) : B.P;
  if (!hit) for (const n in P) P[n] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees, and does not fly.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { whole: hit.s < FLY[0], seen: 0 });
  B.s = hit ? hit.s : null;
  if (hit && !B.whole) {
    B.seen += dt;
    for (const n in P) P[n] *= ramp(0, 0.4, B.seen) * (hit.way === LEAP && /^[LR]/.test(n) ? 0 : 1);
  }

  /* Half dead, it screams for the rest of them, once. */
  if (B.roar < 0 && m.hp < m.maxHp * 0.5) B.roar = 0;
  if (B.roar >= 0 && B.roar < 1.2) B.roar += dt;
  const roar = st === 'roar' ? ramp(0, 0.16, m.t) * (1 - ramp(0.62, 0.85, m.t)) : hit ? 0 : ramp(0, 0.14, B.roar) * (1 - ramp(0.75, 1.05, B.roar));

  /* Its habits: a sickle tapped on the ground, a sniff along it, a call. */
  let habit = 0;
  const G = glance(m, t + 30, 5.4);
  if (calm) {
    const way = G.what < 0.34 ? TAP : G.what < 0.52 ? SNIFF : G.what > 0.8 ? CALL : null;
    B.habit = way || B.habit;
    habit = way ? ramp(0.04, 0.1, G.into) * (1 - ramp(0.5, 0.58, G.into)) * ramp(0.7, 1, C.still) : 0;
  }
  B.does += (habit - B.does) * soon(dt, 11);
  const own = B.does > 0.004 && B.habit && !hit ? B.habit : null;
  const cry = max(roar, own === CALL ? B.does : 0);
  if (roar > 0.004) for (const n in CALL) P[n] = lerp(P[n] || 0, CALL[n], roar);
  else if (own) for (const n in own) P[n] = own[n] * B.does;

  const v = B.v;
  for (const n in v) v[n] = 0;
  for (const n in P) v[n] = P[n];

  /* How it carries itself between: low and long as it hunts, and longer as it runs. */
  const hunting = !calm && !hit ? 1 - roar : 0;
  const circling = st === 'circle' ? 1 : 0;
  B.low += (hunting * (1.5 + 1.2 * circling - 0.8 * run) - B.low) * soon(dt, 7);
  B.out += (hunting * lerp(0.35, 0.95, run) + (calm ? 0.12 * pace : 0) - B.out) * soon(dt, 7);
  v.low += B.low;
  v.out += B.out;
  v.pitch += 0.05 * hunting + 0.07 * run - hk * 0.12;
  // Its head goes from one thing to another all at once, and is held still between.
  B.yaw = (B.yaw || 0) + (C.yaw - (B.yaw || 0)) * soon(dt, 16);
  v.yaw = B.yaw * (1 - B.does * 0.7);
  v.tilt = C.tilt * 1.8 + (v.tilt || 0);
  v.neck += -0.12 * C.high * C.still * (calm ? 1 : 0) + sin(2 * a + 0.5) * 0.07 * pace * (1 - run) - hk * 0.3;
  v.head += 0.12 + (own === SNIFF ? sin(t * 17) * 0.05 * B.does : 0) + hk * 0.2;
  v.open += 0.12 * run + 0.4 * circling + hk * 0.5;
  // Worrying at what it has hold of.
  const worry = hit && hit.way === SNAP && B.whole ? ramp(0.02, 0.07, hit.s) * (1 - ramp(0.24, 0.34, hit.s)) : 0;
  if (worry) {
    v.yaw += worry * sin(hit.s * 46) * 0.5;
    v.tilt += worry * sin(hit.s * 46 + 1) * 0.4;
  }
  v.tail += 0.1 * run + 0.04;
  v.wag = circling * sin(t * 4.6) * 0.5;
  const pant = C.tired * (0.12 + 0.07 * C.breath);
  v.jaw = max(v.jaw * 0.92 + cry * 0.05 * sin(t * 44), pant, 0.17 + 0.03 * sin(t * 1.3) + hunting * 0.16, hk * 0.6);

  const fly = hit && hit.way === LEAP && B.whole ? clamp((hit.s - FLY[0]) / (FLY[1] - FLY[0]), 0, 1) : 0;
  const flying = fly > 0 && fly < 1;
  W.air = flying ? ALWAYS : NEVER;
  carryTheropod(m, dt, C, v, { hit: !!hit });

  /* The crest: up when it is roused, shut along its neck as it runs, and never quite still. */
  const up = max(v.crest || 0, cry, 0.55 * circling, hk * 0.9, calm ? 0.3 + 0.4 * (C.what > 0.6 ? 1 - ramp(0, 0.5, C.into) : 0) : 0.4);
  const fan = spring(B.crest, up, 160, 13, dt);
  p.crest.rotation.x = lerp(-0.95, 0.1, fan) + sin(t * 31) * 0.03 * cry;
  p.crest.scale.set(1, lerp(0.62, 1.08, clamp(fan, 0, 1.2)), 1);

  /* The sickles: held up off the ground, tapped as it thinks, drawn back and brought down as it springs. */
  const tap = own === TAP ? B.does * max(0, sin(t * 11)) ** 2 : 0;
  p.sickles.forEach((s, i) => {
    const mine = i === (G.yaw > 0 ? 0 : 1) ? tap : 0;
    const cock = v.cock || 0;
    ease(s, 0.62 * mine - 0.5 * max(0, cock) + 1.1 * max(0, -cock), 0, 0, soon(dt, 40));
  });

  const beat = floor(a / PI);
  if (beat !== B.beat) {
    B.beat = beat;
    if (run > 0.4) m.game?.fx?.dust?.(m.x, m.y, m.z, 1, 0.8);
  }
  for (const { R } of monsterEvents(m, 'scrape', 7, abs(tap) > 0.5)) m.game?.fx?.dust?.(m.x + sin(m.yaw) * 0.4 + (R() - 0.5) * 0.3, m.y, m.z + Math.cos(m.yaw) * 0.4 + (R() - 0.5) * 0.3, 1, 0.4);
  // By itself (the landing tour), the leap is flown by its brain; World 1 leaves the height of it to the screen.
  return flying && worldBlow(m) ? sin(fly * PI) * FLY[2] : 0;
}

export function fallRaptor(m, dt, u, side) {
  const { crest, sickles } = m.model.parts;
  const k = soon(dt, 12);
  crest.rotation.x += (-0.9 - crest.rotation.x) * k;
  crest.scale.y += (0.62 - crest.scale.y) * k;
  sickles.forEach((s) => ease(s, 0.3, 0, 0, k));
  return fallTheropod(m, dt, u, side, { over: 0.55, lie: 6.6, out: 11 });
}
