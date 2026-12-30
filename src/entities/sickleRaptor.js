import * as THREE from 'three';
import { SICKLE_FORM, SICKLE_U, sickleRaptorForm } from './sickleRaptorForm.js';
import { buildTheropod, carryTheropod, fallTheropod, REST } from './theropod.js';
import { hangQuills } from './quills.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring } from './beastMoves.js';
import { monsterEvents, ownPhase } from './monsterDice.js';

/**
 * The Sickleclaw Raptor: how it goes. It is a hawk that hunts on foot. Its head ticks from one thing to the next and is
 * held dead still between; its crest says what it thinks; its wings lie shut along its sides until it wants them, and
 * then it mantles over what it has caught, beats them to stay up, and throws them wide to stop. It springs with both
 * feet before it, or stands on one and tears down with the other, or darts its head in. src/entities/sickleRaptorAI.js
 * says what it wants; its body is in sickleRaptorForm.js and its feathers hang by quills.js.
 */
const U = SICKLE_U;
const { sin, cos, abs, max, min, floor, PI } = Math;
const ALWAYS = { test: () => true };
const NEVER = { test: () => false };
const AT_IT = /wind|pounce|recover|call/;

/** A wing: folded along its side (0), or thrown `open` from it (1). `lift` raises it over its back, or below 0 brings it down before it. Each may be told its own, `to`. */
export function holdWing({ up, fore, hand, side, to }, both, high, swing, k) {
  const [open, lift] = to || [both, high];
  const o = clamp(open, 0, 1);
  ease(up, lerp(1.2, -0.15, o) + swing * (1 - o), side * lerp(0.12, -0.3, o), side * (0.32 + 0.9 * o + 0.6 * lift), k);
  ease(fore, lerp(-2.3, -0.42, o), 0, side * (-0.18 * (1 - o) + 0.12 * o + 0.3 * lift), k);
  ease(hand, lerp(1.5, 0.05, o), 0, side * (0.1 * o + 0.34 * lift), k);
}

const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
const about = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
const SECOND = 6;
const FIRST = 6;
const FAN = 11;
const CREST = 9;

export function buildSickleclaw() {
  const form = sickleRaptorForm();
  const model = buildTheropod(form, SICKLE_FORM, U, { stand: 1.7, wide: 1, arm: holdWing, feet: { lift: 0.26, hang: 0.3, soft: 0.03, stride: 1.04, roll: 0.9, busy: AT_IT, air: NEVER } });
  hangSickle(model, form);
  // It strikes with its feet; its jaw is found by itself.
  setQuills(model, REST_WING, 0, 0);
  return model;
}
/** Hangs its quills on it: those of its wings (`wing` as long as they grew: one that is ridden has them clipped), its tail and its crest. */
export function hangSickle(model, form, { wing = 1 } = {}) {
  const { root, mat, parts: p } = model;
  const list = [];
  /* The wings: quills along the back of the forearm, and longer ones on the hand. */
  p.arms.forEach(({ fore, hand, side }, w) => {
    const lie = about(Z, 0);
    for (let i = 0; i < SECOND; i++) list.push({ joint: fore, at: [side * (0.5 - i * 0.05) * U, (-0.2 - i * 0.98) * U, -0.5 * U], size: (0.66 + i * 0.045) * wing, lie, wing: w, side, i, far: false });
    for (let i = 0; i < FIRST; i++) list.push({ joint: hand, at: [side * (0.2 - i * 0.05) * U, (-0.1 - i * 0.34) * U, -0.4 * U], size: [0.94, 1, 1.05, 1.03, 0.97, 0.86][i] * wing, lie, wing: w, side, i, far: true });
  });
  /* The fan at the end of its tail: one straight behind, the rest in pairs up both sides of it. */
  const tail = p.tail[3];
  const flat = [1, -1].map((side) => about(Z, (side * PI) / 2));
  for (let i = 0; i < FAN; i++) {
    const n = Math.ceil(i / 2);
    const side = i === 0 ? 0 : i % 2 ? 1 : -1;
    list.push({ joint: tail, at: [side * 0.5 * U, (0.1 - n * 0.05) * U, (-6.4 + n * 1.15) * U], size: 1.02 - n * 0.06, lie: flat[side < 0 ? 1 : 0], fan: true, side, i: n });
  }
  const flight = hangQuills(root, form.flight, mat, list);
  /* The crest: a row of plumes down the middle of its skull, each leaning a little to one side of the last. */
  const crest = hangQuills(root, form.crest, mat, Array.from({ length: CREST }, (_, i) => ({
    joint: p.head, at: [(i % 2 ? 0.34 : -0.34) * U * (i ? 1 : 0), (2.2 - (i > 5 ? (i - 5) * 0.4 : 0)) * U, (1.7 - i * 0.5) * U], size: [0.6, 0.74, 0.84, 0.94, 1, 0.96, 0.88, 0.76, 0.62][i], lie: about(X, 0), i,
  })));
  model.quills = { flight, crest };
}
const REST_WING = { open: [0, 0], drag: [0, 0], fan: 0, crest: 0.2, ruffle: 0 };

/** Lays every quill: how far open each wing is, how its feathers trail as it beats (`drag`), its `fan`, its `crest`, and how its plumage stands on end. `ground` is the floor under one that lies on it. */
export function setQuills({ quills: { flight, crest } }, w, t, lean, ground) {
  for (const f of flight.quills) {
    const r = f.turn;
    if (f.fan) {
      const out = lerp(0.045, 0.2, w.fan);
      // Its blade lies flat, each on its own side's edge: `x` spreads it, `y` lets it droop.
      r.x = -f.i * out - f.side * lean * 0.3;
      r.y = (f.side < 0 ? -1 : 1) * (0.02 + 0.03 * f.i * w.fan + sin(t * 2.3 + f.i) * 0.012);
      r.z = -f.side * 0.16;
      continue;
    }
    const open = w.open[f.wing];
    const drag = w.drag[f.wing];
    if (f.far) {
      r.x = lerp(-0.74 + f.i * 0.05, -0.32 - f.i * 0.2, open);
      r.y = f.side * (drag * (0.12 + f.i * 0.05) - 0.13 * (1 - open));
    } else {
      r.x = lerp(0.66 + f.i * 0.05, 0.2 - f.i * 0.085, open);
      r.y = f.side * (drag * 0.09 - 0.13 * (1 - open));
    }
    r.x += w.ruffle * sin(t * 40 + f.i * 1.7) * 0.06;
    r.z = f.side * lerp(0.1, 0.2, open);
  }
  for (const f of crest.quills) {
    const u = f.i / (CREST - 1);
    f.turn.x = lerp(0.1 - u * 0.24, 1.72 - u * 1.36, w.crest) + sin(t * 3.1 + f.i) * 0.02 + w.ruffle * sin(t * 44 + f.i * 2) * 0.08;
    f.turn.y = (f.i % 2 ? -1 : 1) * (f.i ? 1 : 0) * lerp(0.04, 0.2 + 0.26 * sin(u * PI), w.crest);
    f.turn.z = 0;
  }
  flight.draw(ground);
  crest.draw(ground);
}

/*
 * The numbers of src/entities/theropod.js, and its own: `crest` (up), `cock` (the sickles drawn back, or below 0 brought
 * down), `open` (its wings), `lift` (raised over its back), `one` (its left wing more than its right), `fan` (its tail).
 */
const SPRING = [
  [-0.55, { low: 1 }],
  [-0.4, { low: 5, pitch: 0.12, fwd: -0.22, out: 0.5, neck: 0.1, jaw: 0.35, crest: 1, open: 0.55, grab: 0.5, tail: 0.5, fan: 0.6, cock: 1 }, 'out'],
  [-0.32, { low: 5.6, pitch: 0.12, fwd: -0.26, out: 0.5, neck: 0.1, jaw: 0.45, crest: 1, open: 0.7, grab: 0.9, tail: 0.55, fan: 0.7, cock: 1 }],
  [-0.2, { low: -0.6, pitch: -0.36, fwd: 0.04, out: 0.1, jaw: 0.8, crest: 1, open: 1, grab: -0.6, tail: -0.3, fan: 1, cock: 1, Lz: -0.2, Ly: 0.16, Lt: 0.6, Rz: -0.1, Ry: 0.2, Rt: 0.6 }, 'out'],
  [-0.08, { low: 0, pitch: -0.74, fwd: 0.1, out: 0.5, jaw: 1, crest: 1, open: 1, grab: 0.9, tail: -0.5, fan: 1, cock: 1.2, Lz: 0.66, Ly: 0.6, Lt: -0.7, Rz: 0.54, Ry: 0.7, Rt: -0.7 }],
  [0, { low: 0, pitch: -0.7, fwd: 0.16, out: 0.6, jaw: 0.9, crest: 1, open: 1, grab: 1.1, tail: -0.5, fan: 1, cock: -0.9, Lz: 0.94, Ly: 0.34, Lt: -0.3, Rz: 0.82, Ry: 0.44, Rt: -0.3 }, 'in'],
  [0.1, { low: 4, pitch: 0.12, fwd: 0.2, out: 0.5, neck: 0.2, jaw: 0.6, crest: 0.9, open: 1, grab: -0.5, tail: 0.3, fan: 1, cock: -0.6, Lz: 0.36, Ly: 0.1, Rz: 0.26, Ry: 0.1 }, 'out'],
  [0.34, { low: 3, pitch: 0.1, fwd: 0.12, out: 0.4, neck: 0.3, jaw: 0.3, crest: 0.8, open: 0.75, grab: -0.2, fan: 0.6, Lz: 0.2, Rz: 0.1 }],
  [0.95, {}],
];
/** Off the ground from when to when, and how high. */
const FLY = [-0.3, 0.08, 0.55];
/** Up on one leg with its wings beating, and the other foot brought down the front of whoever is there. */
const RAKE = [
  [-0.55, {}],
  [-0.34, { low: 0.4, pitch: -0.3, fwd: -0.1, shift: -0.12, out: 0.1, jaw: 0.5, crest: 1, open: 0.8, grab: 0.7, tail: -0.1, fan: 0.7, cock: 0.8, Lz: 0.1, Ly: 0.34, Lt: 0.4 }, 'out'],
  [-0.14, { low: -0.6, pitch: -0.56, twist: -0.12, fwd: -0.06, shift: -0.16, out: 0.3, jaw: 0.9, crest: 1, open: 1, grab: 1, tail: -0.3, fan: 1, cock: 1.2, Lz: 0.5, Ly: 0.86, Lt: -0.5, Lx: -0.04 }],
  [0, { low: 1, pitch: -0.3, twist: 0.14, fwd: 0.12, shift: -0.1, out: 0.5, jaw: 0.7, crest: 1, open: 1, grab: -0.4, tail: 0, fan: 1, cock: -1, Lz: 0.84, Ly: 0.3, Lt: 0.3, Lx: -0.08 }, 'in'],
  [0.12, { low: 2.6, pitch: 0.06, twist: 0.22, fwd: 0.22, shift: -0.02, out: 0.5, neck: 0.1, jaw: 0.4, crest: 0.8, open: 0.8, grab: -0.4, tail: 0.2, fan: 0.6, cock: -0.8, Lz: 0.44, Ly: 0.02, Lx: -0.06 }, 'out'],
  [0.36, { low: 1.6, pitch: 0.04, fwd: 0.12, out: 0.2, jaw: 0.2, crest: 0.7, open: 0.3, fan: 0.3, Lz: 0.24 }],
  [0.95, {}],
];
/** Its head drawn back over its shoulders like a heron's, and shot out; one wing thrown wide against the twist of it. */
const DART = [
  [-0.55, {}],
  [-0.26, { low: 1.2, pitch: -0.16, twist: 0.2, fwd: -0.16, out: -0.7, neck: -0.12, head: 0.14, jaw: 0.6, crest: 1, open: 0.3, one: 0.4, tail: -0.1, fan: 0.3 }, 'out'],
  [-0.1, { low: 1.6, pitch: -0.18, twist: 0.24, fwd: -0.2, out: -0.84, neck: -0.14, head: 0.12, jaw: 1, crest: 1, open: 0.36, one: 0.5, tail: -0.1, fan: 0.3 }],
  [0, { low: 2.4, pitch: 0.24, twist: -0.12, fwd: 0.42, out: 1.2, neck: 0.12, head: -0.04, jaw: 0.08, crest: 0.2, open: 0.5, one: -0.5, grab: -0.2, tail: 0.3, fan: 0.5, Rz: 0.36, Lz: -0.06 }, 'in'],
  [0.1, { low: 2.2, pitch: 0.2, twist: -0.12, fwd: 0.42, out: 1.05, neck: 0.18, tilt: 0.2, jaw: 0.04, crest: 0.4, open: 0.6, one: -0.4, tail: 0.3, fan: 0.5, Rz: 0.36, Lz: -0.06 }],
  [0.3, { low: 1.6, pitch: 0.04, fwd: 0.26, out: 0.1, neck: -0.2, jaw: 0.12, crest: 0.7, open: 0.2, fan: 0.2, Rz: 0.3 }],
  [0.95, {}],
];
const BLOWS = [SPRING, RAKE, DART];

/* What it does as it stands about. */
/** Its beak run through the feathers of one wing, held out for it. */
const PREEN = { low: 0.6, neck: -0.1, out: -0.2, head: 0.4, jaw: 0.12, yaw: 1.5, tilt: 0.5, one: 0.8, crest: 0 };
/** Everything shaken out from its crest to its tail. */
const SHAKE = { low: 0.8, neck: 0.2, out: 0.3, open: 0.42, fan: 0.7, crest: 0.8 };
const CALL = { low: -0.6, pitch: -0.3, neck: -0.5, out: 0.1, head: -0.36, jaw: 0.95, crest: 1, open: 0.55, grab: 0.2, tail: -0.1, fan: 0.8 };
/** A sickle tapped on the stones while it thinks. */
const TAP = { low: 0.8, neck: 0.14, head: 0.1, crest: 0.45, tilt: 0.3 };

/** Which blow this is, and how far into it: { way, s } or null. */
function blowOf(m, B) {
  const s = blowTime(m);
  if (s == null) return null;
  if (worldBlow(m)) B.way = BLOWS[strokeOf(m, BLOWS.length)];
  else if (/^(pounce|pouncewind)$/.test(m.state)) B.way = SPRING;
  return { way: B.way || SPRING, s };
}

/** Its pose this frame. Returns how far its whole body is off the ground. */
export function poseSickleclaw(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.sickle ||= { P: {}, v: { ...REST }, does: 0, cry: m.hp < m.maxHp * 0.5 ? 9 : -1, saw: 9, crest: { x: 0.2, v: 0 }, fan: { x: 0, v: 0 }, wings: [{ x: 0, v: 0 }, { x: 0, v: 0 }], low: 0, out: 0, wing: { open: [0, 0], drag: [0, 0] } });
  const st = m.state || 'idle';
  const calm = /^(idle|wander)$/.test(st);
  const C = carriage(m, dt, { t, look, breaths: 2.8, every: 1.7 });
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
    for (const n in P) P[n] *= ramp(0, 0.4, B.seen) * (hit.way !== DART && /^[LR]/.test(n) ? 0 : 1);
  }

  /* It screams for the pack as it catches sight of someone, and once more when it is half dead. */
  if (B.was && /^(idle|wander)$/.test(B.was) && !calm) B.saw = 0;
  B.was = st;
  B.saw += dt;
  if (B.cry < 0 && m.hp < m.maxHp * 0.5) B.cry = 0;
  if (B.cry >= 0 && B.cry < 1.2) B.cry += dt;
  const roar = st === 'call' ? ramp(0, 0.14, m.t) * (1 - ramp(0.5, 0.7, m.t)) : hit ? 0 : max(ramp(0, 0.14, B.cry) * (1 - ramp(0.75, 1.05, B.cry)), pace < 0.6 ? ramp(0, 0.12, B.saw) * (1 - ramp(0.5, 0.8, B.saw)) : 0);

  /* Its habits: it preens, shakes itself out, calls, or taps a sickle on the stones. */
  let habit = 0;
  const G = glance(m, t + 30, 5.2);
  if (calm) {
    const way = G.what < 0.22 ? TAP : G.what < 0.46 ? PREEN : G.what < 0.6 ? SHAKE : G.what > 0.84 ? CALL : null;
    B.habit = way || B.habit;
    const [on, off] = B.habit === PREEN ? [0.05, 0.66] : [0.05, 0.36];
    habit = way ? ramp(0.02, on + 0.04, G.into) * (1 - ramp(off, off + 0.08, G.into)) * ramp(0.7, 1, C.still) : 0;
    B.side = G.yaw > 0 ? 1 : -1;
  }
  B.does += (habit - B.does) * soon(dt, 11);
  const own = B.does > 0.004 && B.habit && !hit ? B.habit : null;
  const cry = max(roar, own === CALL ? B.does : 0);
  const shake = own === SHAKE ? B.does : 0;
  if (roar > 0.004) for (const n in CALL) P[n] = lerp(P[n] || 0, CALL[n], roar);
  else if (own) for (const n in own) P[n] = own[n] * B.does * (/yaw|tilt|one/.test(n) && own === PREEN ? B.side : 1);

  const v = B.v;
  for (const n in v) v[n] = 0;
  for (const n in P) v[n] = P[n];

  /* How it carries itself between: low and long as it hunts, and longer as it runs. */
  const hunting = !calm && !hit ? 1 - roar : 0;
  B.low += (hunting * (2 - 1 * run) - B.low) * soon(dt, 7);
  B.out += (hunting * lerp(0.4, 1.05, run) + (calm ? 0.12 * pace : 0) - B.out) * soon(dt, 7);
  v.low += B.low;
  v.out += B.out;
  v.pitch += 0.06 * hunting + 0.08 * run - hk * 0.14;
  // Its head goes from one thing to another all at once, and is held still between, tipped to bring one eye round.
  B.yaw = (B.yaw || 0) + (C.yaw - (B.yaw || 0)) * soon(dt, 20);
  const mine = own === PREEN ? 1 - B.does : 1 - B.does * 0.7;
  v.yaw = B.yaw * mine + (own === PREEN ? v.yaw : 0);
  B.tilt = (B.tilt || 0) + (C.tilt * 2.6 - (B.tilt || 0)) * soon(dt, 20);
  v.tilt = B.tilt * mine + (v.tilt || 0) * (calm || hit ? 1 : 0) + shake * sin(t * 38) * 0.5;
  // As it walks its head is thrown forward and held, step by step, like any bird's.
  v.out += sin(2 * a + 0.9) * 0.2 * pace * (1 - run);
  v.neck += -0.12 * C.high * C.still * (calm ? 1 : 0) + sin(2 * a + 0.5) * 0.05 * pace * (1 - run) - hk * 0.3;
  v.head += 0.1 + hk * 0.2 + (own === PREEN ? sin(t * 19) * 0.1 * B.does : 0);
  v.roll += shake * sin(t * 38 - 0.9) * 0.05;
  v.twist += shake * sin(t * 38 - 0.5) * 0.05;
  // Worrying at what it has hold of.
  const worry = hit && hit.way === DART && B.whole ? ramp(0.02, 0.07, hit.s) * (1 - ramp(0.24, 0.34, hit.s)) : 0;
  if (worry) {
    v.yaw += worry * sin(hit.s * 46) * 0.5;
    v.tilt += worry * sin(hit.s * 46 + 1) * 0.4;
  }
  v.tail += 0.1 * run + 0.05;
  v.wag = shake * sin(t * 38 - 1.6) * 0.8;
  const pant = C.tired * (0.1 + 0.07 * C.breath);
  v.jaw = max(v.jaw * 0.92 + cry * 0.05 * sin(t * 50), pant, 0.15 + 0.02 * sin(t * 1.3) + hunting * 0.12, hk * 0.6);

  /* Its wings. Thrown a little open into a run and wide on the inside of a turn; beating while it is in the air or on one leg. */
  const turning = clamp((m.yawRate || 0) / 4, -1, 1) * (hit ? 0 : 1);
  const beating = hit && hit.way !== DART ? ramp(-0.34, -0.2, hit.s) * (1 - ramp(0.2, 0.42, hit.s)) * (B.whole ? 1 : 0) : 0;
  const base = v.open + 0.12 * run + 0.34 * abs(turning) + hk * 0.5;
  const lift = v.grab + beating * sin((hit?.s || 0) * 34) * 0.55 + shake * sin(t * 40) * 0.3 + cry * sin(t * 9) * 0.12;
  const w = B.wing;
  p.arms.forEach((arm, i) => {
    const side = i ? -1 : 1;
    const own1 = clamp(base + side * ((v.one || 0) + turning * 0.3), 0, 1);
    const at = spring(B.wings[i], own1, hit ? 420 : 130, hit ? 34 : 17, dt);
    const up = lift - (side * (v.one || 0) > 0.05 ? 0.1 : 0);
    arm.to = [at, up];
    // The feathers trail behind the beat.
    const was = arm.was ?? up;
    const speed = dt > 1e-4 ? clamp((up - was) / dt, -14, 14) : 0;
    arm.was = up;
    w.drag[i] += (speed * 0.32 - w.drag[i]) * soon(dt, 24);
    w.open[i] = clamp(at, 0, 1.08);
  });

  const fly = hit && hit.way === SPRING && B.whole ? clamp((hit.s - FLY[0]) / (FLY[1] - FLY[0]), 0, 1) : 0;
  const flying = fly > 0 && fly < 1;
  W.air = flying ? ALWAYS : NEVER;
  const fan = v.fan || 0;
  const up = v.crest || 0;
  const cock = v.cock || 0;
  carryTheropod(m, dt, C, v, { hit: !!hit });

  /* The crest: up when it is roused, shut along its neck as it runs. */
  const mood = max(up, cry, hk * 0.9, calm ? (own === PREEN ? 0 : 0.2 + 0.5 * (C.what > 0.6 ? 1 - ramp(0, 0.5, C.into) : 0)) : lerp(0.62, 0.16, run));
  w.crest = spring(B.crest, mood, 170, 14, dt);
  w.fan = spring(B.fan, max(fan, cry * 0.8, 0.3 * abs(turning), 0.12 * run), 120, 15, dt);
  w.ruffle = max(shake, cry * 0.3, hk * 0.6);
  setQuills(m.model, w, t + ownPhase(m), clamp(m.yawRate || 0, -3, 3) * 0.1);

  /* The sickles: held up off the ground, tapped as it thinks, drawn back and brought down as it strikes. */
  const tap = own === TAP ? B.does * max(0, sin(t * 11)) ** 2 : 0;
  p.sickles.forEach((s, i) => {
    const does = i === (B.side > 0 ? 0 : 1) ? tap : 0;
    const k = hit?.way === RAKE && i ? 0 : cock;
    ease(s, 0.72 * does - 0.5 * max(0, k) + 1.15 * max(0, -k), 0, 0, soon(dt, 40));
  });

  const beat = floor(a / PI);
  if (beat !== B.beat) {
    B.beat = beat;
    B.stepped = true;
  } else B.stepped = false;
  for (const { R } of monsterEvents(m, 'scrape', 7, abs(tap) > 0.5)) m.game?.fx?.dust?.(m.x + sin(m.yaw) * 0.4 + (R() - 0.5) * 0.3, m.y, m.z + cos(m.yaw) * 0.4 + (R() - 0.5) * 0.3, 1, 0.4);
  Object.assign(B, { shake, cryNow: cry, beating, run, pace });
  // By itself (the landing tour), the spring is flown by its brain; World 1 leaves the height of it to the screen.
  return flying && worldBlow(m) ? sin(fly * PI) * FLY[2] : 0;
}

/** Struck down. `roll` is how far over on its side the whole of it is turned. Returns how far it is off the ground. */
export function fallSickleclaw(m, dt, u, side, roll) {
  const { arms, sickles } = m.model.parts;
  const k = soon(dt, 12);
  const w = (m.sickle?.wing || { open: [0, 0], drag: [0, 0], crest: 0.2, fan: 0 });
  sickles.forEach((s) => ease(s, 0.3, 0, 0, k));
  // Its wings beat twice as it goes over, and then the upper one slides open over it and lies.
  const beat = max(0, 1 - u / 0.8);
  arms.forEach((arm, i) => {
    const upper = (i ? 1 : -1) === side;
    const open = clamp(beat * 0.9 + (upper ? 0.5 * ramp(0.5, 1, u) : 0.06), 0, 1);
    w.open[i] += (open - w.open[i]) * k;
    w.drag[i] = beat * cos(u * 22) * 2;
    arm.to = [w.open[i], beat * sin(u * 22) * 0.7 - (upper ? 0.35 * ramp(0.5, 1, u) : 0)];
  });
  const y = fallTheropod(m, dt, u, side, { over: 0.55, lie: 5.4, out: 10 });
  w.crest += ((u < 0.35 ? 1 : 0.05) - w.crest) * soon(dt, u < 0.35 ? 16 : 4);
  w.fan += ((u < 0.5 ? 0.9 : 0.25) - w.fan) * soon(dt, 5);
  w.ruffle = beat * 0.6;
  // It lies on its feathers, not through the floor with them.
  setQuills(m.model, w, u, 0, { x: sin(roll), y: cos(roll), d: y });
  return y;
}
