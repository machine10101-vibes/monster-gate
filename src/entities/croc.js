import * as THREE from 'three';
import { CROC, crocForm } from './crocForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { blowTime, strokeOf, worldBlow } from './blow.js';
import { carriage, clamp, ease, glance, lerp, poseAt, ramp, soon, spring } from './beastMoves.js';
import { monsterDice } from './monsterDice.js';
import { DUR, inPool, tailWave } from './oasiscrocAI.js';

/**
 * The Oasis Crocodile: how its pieces (src/entities/crocForm.js) hang together, and how it goes. At rest it lies on its
 * belly with its legs folded, as often as not with its mouth wide open; to go anywhere on land it gets up off the ground
 * and walks high on bent legs, its body swinging against its tail, or gallops. In the pool the legs lie back along it and
 * the tail drives it, with no more than its eyes, its nostrils and the plates of its back out of the water. It bites from
 * the side and wrenches; throws itself out of a crouch, jaws first; or takes hold and rolls right over, legs in.
 */
const U = 0.05;
const { sin, cos, abs, max, min, PI, asin } = Math;
const TAU = PI * 2;
const AT_IT = /wind|bite|lunge|tail|recover/;
const _q = new THREE.Quaternion();
const _f = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const _e = new THREE.Euler(0, 0, 0, 'ZXY');

export function buildOasisCrocodile() {
  const { mat, joint } = hangForm(crocForm(), U);
  const root = new THREE.Group();
  const body = joint(root, CROC.chest, 'chest');
  const rump = joint(body, CROC.rump, 'rump');
  const neck = joint(body, CROC.neck, 'neck');
  const head = joint(neck, CROC.head, 'head');
  const jaw = joint(head, CROC.jaw, 'jaw');
  const tail = [];
  let from = rump;
  let p = CROC.tail;
  CROC.links.forEach((long, i) => {
    tail.push(from = joint(from, p, `tail${i}`));
    p = [0, 0, -long];
  });
  const legs = [['arm', body, 'fore', 'hand', -1], ['thigh', rump, 'shank', 'foot', 1]].flatMap(([a, on, b, c, bend]) => [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const [x, y, z] = CROC[a];
    const hip = joint(on, [x * side, y, z], `${a}${s}`);
    const knee = joint(hip, [0, -CROC[b], 0], `${b}${s}`);
    const foot = joint(knee, [0, -CROC[c], 0], `${c}${s}`);
    const front = a === 'arm';
    const sole = (front ? CROC.handSole : CROC.footSole) * U;
    return { hip, knee, foot, bend, wide: 1.3, sole, toe: (front ? 6 : 7.8) * U, heel: (front ? 2.2 : 3.2) * U, rest: [side * (x + (front ? 2.8 : 3.2)), front ? CROC.chest[2] + z - 0.9 : CROC.chest[2] + CROC.rump[2] + z + 1.4] };
  }));
  const model = { root, body, mat, tris: crocForm().tris, loose: false, parts: { body, rump, neck, head, jaw, tail, legs: legs.map((l) => l.hip), strikers: [{ node: head, kind: 'jaw' }, { node: tail[4], kind: 'tail' }] } };
  giveFeet(model, { legs, lift: 0.26, soft: 0.03, stride: 0.7, stay: [0.7, 0.4], roll: 0.5, give: 0.12, busy: AT_IT, air: { test: () => model.loose } });
  model.walk.legs.forEach((L, i) => {
    L.rest.set(legs[i].rest[0] * U, L.sole, legs[i].rest[1] * U);
    poseFoot(model, i);
  });
  layTail(model, {});
  return model;
}

/**
 * Lays the tail down behind it, from however high and at whatever slope the body holds the root of it to the ground:
 * `up` lifts it clear at the end, `free` 0 to 1 lets it trail instead, `roll` is how far the body is rolled over and
 * `twist` how much further each link is, and `wave(i)` how far each swings to the side. `k` eases it there.
 */
function layTail(model, { up = 0, free = 0, roll = 0, twist = 0, wave = null, k = 1, over = 0 }) {
  const { body, rump, tail } = model.parts;
  const [P, R] = [body.rotation.x, rump.rotation.x];
  const c = cos(roll);
  // How high the root of it is, in units.
  const high = body.position.y / U + c * (8 * sin(P) + 13.4 * sin(P + R));
  let was = c * (P + R);
  let turned = roll;
  const under = (i) => lerp(CROC.under[i], OVER[i], over) + over * (1 - over) * 13;
  const spare = high - under(0);
  const at = (i) => under(i) + spare * (1 - i / 6) ** 1.7 + up * (i / 6) ** 1.5;
  tail.forEach((g, i) => {
    const lie = asin(clamp((at(i + 1) - at(i)) / CROC.links[i], -0.9, 0.9));
    const slope = lerp(lie, was * 0.7, free);
    const bend = slope - was;
    const y = wave ? wave(i) : 0;
    // It may be on its side or its back by now: which way up and down are, for this link.
    ease(g, bend * cos(turned) + y * sin(turned), -bend * sin(turned) + y * cos(turned), twist, k);
    was = slope;
    turned += twist;
  });
}
/** Its girth when it lies on its back and its tail has gone over on its side. */
const OVER = [3.7, 3.4, 2.6, 1.7, 1.2, 0.8, 0.4];

/* What it does with its body in a blow: low (0 to 1, belly down), fwd and up (metres), pitch (nose down), swing (its head
   and neck out to the side it strikes from), neck and head (nose down), jaw (open), arch (its back), air (off its legs),
   worry (wrenching at what it has hold of). */
const BITE = [
  [-0.55, {}],
  [-0.3, { low: 0.16, fwd: -0.1, swing: 0.42, neck: -0.16, head: -0.1, jaw: 0.4 }, 'out'],
  [-0.12, { low: 0.2, fwd: -0.15, swing: 0.56, neck: -0.24, head: -0.2, jaw: 0.72 }],
  [-0.01, { low: 0.2, fwd: 0.4, swing: -0.06, neck: 0.02, head: -0.08, jaw: 0.86 }, 'in'],
  [0.05, { low: 0.2, fwd: 0.46, swing: -0.1, neck: 0.06, head: 0.04, jaw: 0.07 }, 'lin'],
  [0.14, { low: 0.24, fwd: 0.4, neck: 0.04, jaw: 0.07, worry: 1 }],
  [0.48, { low: 0.2, fwd: 0.08, neck: -0.04, jaw: 0.07, worry: 0.8 }],
  [0.66, { low: 0.1, neck: -0.1, jaw: 0.16 }, 'out'],
  [0.95, {}],
];
const LUNGE = [
  [-0.55, {}],
  [-0.32, { low: 0.5, fwd: -0.16, neck: 0.04, head: -0.06, jaw: 0.16, arch: 0.1 }, 'out'],
  [-0.14, { low: 0.66, fwd: -0.22, neck: 0.06, head: -0.1, jaw: 0.28, arch: 0.16 }],
  [-0.05, { air: 1, up: 0.36, fwd: 0.24, pitch: -0.42, neck: -0.12, head: -0.24, jaw: 0.9, arch: -0.16 }, 'in'],
  [0, { air: 1, up: 0.46, fwd: 0.66, pitch: -0.2, neck: -0.04, head: -0.2, jaw: 0.92, arch: -0.12 }, 'lin'],
  [0.06, { air: 1, up: 0.32, fwd: 0.84, pitch: 0.06, neck: 0.08, head: 0.02, jaw: 0.07 }, 'lin'],
  [0.17, { low: 0.42, fwd: 0.8, pitch: 0.02, neck: 0, jaw: 0.07, worry: 0.3 }, 'in'],
  [0.42, { low: 0.36, fwd: 0.4, jaw: 0.07, worry: 0.9 }],
  [0.66, { low: 0.2, fwd: 0.04, jaw: 0.12 }, 'out'],
  [0.95, {}],
];
const ROLL = [
  [-0.55, {}],
  [-0.3, { low: 0.24, fwd: -0.12, swing: -0.24, neck: -0.1, head: -0.12, jaw: 0.5 }, 'out'],
  [-0.12, { low: 0.3, fwd: -0.17, swing: -0.3, neck: -0.12, head: -0.2, jaw: 0.78 }],
  [-0.01, { low: 0.4, fwd: 0.4, neck: 0.02, head: -0.08, jaw: 0.86 }, 'in'],
  [0.05, { low: 0.5, fwd: 0.46, neck: 0.04, head: 0.02, jaw: 0.07 }, 'lin'],
  [0.12, { low: 0.4, fwd: 0.44, jaw: 0.07, air: 1 }],
  [0.56, { low: 0.75, fwd: 0.3, jaw: 0.07, air: 1 }],
  [0.67, { low: 0.1, fwd: 0.16, jaw: 0.1 }, 'out'],
  [0.78, { low: 0.14, fwd: 0.04, jaw: 0.1 }],
  [0.95, {}],
];
/** On the landing tour only: its tail comes round at someone beside it. */
const LASH = [[-0.5, {}], [-0.1, { low: 0.4, twist: -0.3, lash: -0.34 }, 'out'], [0.02, { low: 0.2, twist: 0.5, lash: 0.5 }, 'in'], [0.2, { low: 0.2, twist: 0.3, lash: 0.3 }], [0.6, {}]];
const WAYS = [BITE, LUNGE, ROLL];
/** When in it it turns over, from its jaws closing. */
const OVER_AT = [0.13, 0.66];

/** Which side it strikes from and rolls to: 1 the left, -1 the right. The same for the windup and the blow, on every screen. */
export const biteSide = (m) => (monsterDice(m, 'side', m.blow?.n || 0)() < 0.5 ? 1 : -1);
/** Which blow this is, how far into it, and from which side: { way, s, side } or null. */
export function blowOf(m) {
  if (worldBlow(m)) return { way: WAYS[strokeOf(m, 3)], s: blowTime(m), side: biteSide(m) };
  // On the landing tour it runs its own times (src/entities/oasiscrocAI.js), and wounds a little into the strike.
  const st = m.state;
  if (st === 'bitewind') return { way: BITE, s: m.t - DUR.bitewind - 0.07, side: 1 };
  if (st === 'bite') return { way: BITE, s: m.t - 0.07, side: 1 };
  if (st === 'lungewind') return { way: LUNGE, s: m.t - DUR.lungewind - 0.2, side: 1 };
  if (st === 'lunge') return { way: LUNGE, s: min(0.06, m.t - 0.2), side: 1 };
  if (st === 'tailwind') return { way: LASH, s: m.t - DUR.tailwind - 0.1, side: -(m.tailDir || 1) };
  if (st === 'tail') return { way: LASH, s: m.t - 0.1, side: -(m.tailDir || 1) };
  return null;
}

/** What it does when there is nobody to hunt: lies with its mouth open to cool, or lifts its head and its tail and bellows. */
const GAPE = { neck: -0.14, head: -0.5, jaw: 0.72 };
const BELLOW = { neck: -0.42, head: -0.16, jaw: 0.2, tail: 9, shiver: 1 };

/** Its pose this frame. */
export function poseCroc(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const B = (m.croc ||= { lie: 0, swim: 0, tuck: 0, does: 0, ph: 0, sway: { x: 0, v: 0 }, P: {}, roll: 0 });
  const C = carriage(m, dt, { t, look, breaths: 1, every: 5 });
  const { pace, run, gallop, a } = C;
  const st = m.state || 'idle';
  const calm = /^(idle|wander)$/.test(st);
  const hit = blowOf(m);
  const P = hit ? poseAt(hit.way, hit.s, m.blow?.wind || 0.55, B.P) : B.P;
  if (!hit) for (const k in P) P[k] = 0;
  // One first seen in the middle of a blow has not gathered itself for it: it comes into it by degrees.
  if (hit && (B.s == null || hit.s < B.s - 0.2)) Object.assign(B, { whole: hit.s < -0.3, seen: 0 });
  B.s = hit ? hit.s : null;
  if (hit && !B.whole) {
    B.seen += dt;
    for (const k in P) P[k] *= ramp(0, 0.4, B.seen);
  }
  const v = (k) => P[k] || 0;
  const side = hit ? hit.side : 1;
  const wet = inPool(m.x, m.z) && !hit;
  B.swim += ((wet ? 1 : 0) - B.swim) * soon(dt, hit ? 9 : 3);

  let habit = 0;
  const G = glance(m, t + 20, 9);
  if (calm) {
    const way = G.what < 0.5 ? GAPE : G.what > 0.8 ? BELLOW : null;
    B.habit = way || B.habit;
    habit = way ? ramp(0.04, 0.2, G.into) * (1 - ramp(0.7, 0.8, G.into)) * ramp(0.7, 1, C.still) * (1 - B.swim) : 0;
  }
  B.does += (habit - B.does) * soon(dt, 5);
  const own = B.does > 0.004 && B.habit && !hit ? B.habit : null;
  if (own) for (const k in own) P[k] = own[k] * B.does;

  const quick = soon(dt, hit ? 46 : 12);
  B.lie += ((calm && !wet ? C.still : 0) - B.lie) * soon(dt, C.still > 0.5 ? 2.6 : 9);
  const low = max(clamp(v('low'), 0, 1), B.lie, 0.28 * run * (1 - gallop));
  const worry = v('worry') * sin(t * 27);
  const spin = hit?.way === ROLL && B.whole ? ramp(OVER_AT[0], OVER_AT[1], hit.s) * TAU * side : 0;
  const swing = v('swing') * side;
  const pitch = v('pitch') + C.pitch * (1 - B.swim) - hk * 0.06;

  /* Its body: on its belly, up on its legs, or afloat; and the long swing of it from side to side as it goes. */
  const b = p.body;
  const lying = CROC.belly + 0.25;
  const stand = lerp(CROC.chest[1], lying, low) + (C.rise * (1 - low)) / U;
  const float = 2.6 + sin(t * 1.1) * 0.4;
  // On its side it is twice as thick as it is on its belly.
  const thick = abs(sin(spin)) * 7 + (1 - cos(spin)) * 0.5;
  b.position.x += (0 - b.position.x) * soon(dt, 20);
  B.y = (B.y ?? b.position.y) + ((lerp(stand, float, B.swim) + thick) * U + v('up') - (B.y ?? b.position.y)) * soon(dt, hit ? 60 : 24);
  const home = CROC.chest[2] * U;
  b.position.z += (home + v('fwd') - b.position.z) * soon(dt, hit ? 46 : 12);
  B.ph += dt * lerp(lerp(1.1, max(1.1, W.rate * TAU), pace), 2.4 + 4 * pace, B.swim);
  const snake = sin(B.ph) * lerp(0.1 * pace * (1 - 0.6 * gallop), 0.05, B.swim);
  const sway = spring(B.sway, clamp((m.yawRate || 0) * -0.14, -0.4, 0.4), 40, 8, dt);
  B.roll += (C.roll * 0.8 + worry * 0.2 - B.roll) * soon(dt, 22);
  const r = (B.R ||= { rotation: new THREE.Euler() });
  ease(r, pitch, v('twist') * side + snake * 0.6 - swing * 0.2, 0, soon(dt, hit ? 44 : 20));
  b.rotation.set(r.rotation.x, r.rotation.y, B.roll + spin);
  // It gets up off its hips, and goes down off its shoulders.
  b.position.y = B.y + max(0, sin(C.pitch - r.rotation.x)) * 17 * U + max(0, sin(r.rotation.x - C.pitch)) * 5 * U;
  // Its back bends the other way behind, and doubles and stretches at a gallop.
  const arch = v('arch') + C.spine * 0.26 + C.breath * 0.008;
  ease(p.rump, arch - pitch * 0.5, -snake * 1.5 + sway * 0.4 + swing * 0.2 - v('lash') * side * 0.6 - worry * 0.08, 0, soon(dt, hit ? 40 : 18));

  /* Its tail. */
  const amp = lerp(0.035 + 0.13 * pace, 0.2 + 0.12 * pace, B.swim);
  const lash = v('lash') * side;
  layTail(m.model, {
    up: v('tail') + 2.4 * gallop, free: max(B.swim, B.tuck * 0.7), roll: B.roll + spin,
    wave: (i) => tailWave(B.ph - 1, amp, i) + sway * (0.3 + 0.1 * i) - lash * (0.6 + 0.12 * i) + worry * 0.05 * i - swing * 0.12,
  });

  /* Its neck and its head: level whatever the body does, and swung out to one side to strike across. */
  const shiver = v('shiver') * sin(t * 46) * 0.02;
  const reach = -pitch * 0.7 - C.high * 0.05 * (1 - pace);
  ease(p.neck, v('neck') + reach * 0.5 + shiver, swing * 0.55 + C.yaw * 0.35 - snake * 0.5 + worry * 0.22, worry * 0.1, quick);
  const breath = 0.03 + 0.02 * max(0, C.breath) + 0.1 * run;
  const open = clamp(v('jaw') || breath, 0, 0.95) + hk * 0.22;
  // However wide it opens, its lower jaw stays off the ground: the rest of its head goes up instead.
  const [P0, P1] = [b.rotation.x, b.rotation.x + p.neck.rotation.x];
  const hinge = b.position.y / U - 8.6 * sin(P0) - 6.4 * sin(P1);
  const most = asin(clamp((hinge - 2.6) / 21, -0.3, 1)) - P1 - max(open, p.jaw.rotation.x);
  ease(p.head, min(v('head') + reach * 0.5 - C.nod - 0.04 * B.lie - hk * 0.16 - shiver, spin ? 9 : most), swing * 0.6 + C.yaw * 0.4 - snake * 0.4 + worry * 0.3, worry * 0.24 + C.tilt * 0.4, quick);
  p.jaw.rotation.x += (open - p.jaw.rotation.x) * (hit && hit.s > -0.02 ? soon(dt, 90) : soon(dt, hit ? 26 : 9));

  /* Its legs: under it on land, laid back along it in the water, in the air and as it rolls. */
  const off = v('air') > 0.4 || B.swim > 0.4;
  m.model.loose = off;
  B.tuck += ((off ? 1 : 0) - B.tuck) * soon(dt, off ? 20 : 22);
  W.legs.forEach((L, i) => {
    // Its feet go with it as it throws itself forward, and are planted again under it.
    poseFoot(m.model, i, 0, 0, (b.position.z - home) * 0.85);
    if (B.tuck < 0.01) return;
    const mine = i & 1 ? -1 : 1;
    const front = i < 2;
    const paddle = 0.24 * B.swim * sin(B.ph + (i % 3 ? PI : 0)) * (0.3 + pace);
    tuck(L, front, mine, B.tuck, paddle, spin ? 0.08 : 0.4);
  });
}

/** Lays a leg back along its side, `k` of the way: the toes swing out and round behind it, the sole still down. */
function tuck(L, front, mine, k, paddle = 0, out = 0.4) {
  L.hip.quaternion.slerp(_q.setFromEuler(_e.set(1.4 + paddle, 0, mine * out)), k);
  // Folded on its way there and back: straight, it would go through the ground under it.
  L.knee.quaternion.slerp(_q.setFromEuler(_e.set((front ? -1 : 1) * (0.18 + 1.6 * sin(k * PI)), 0, 0)), k);
  _q.copy(L.hip.quaternion).multiply(L.knee.quaternion).invert().multiply(_f.setFromAxisAngle(UP, mine * 2.5 * k));
  L.foot.quaternion.slerp(_q, min(1, k * 3));
}

/** Struck down: it heaves over on its back, its legs fall open, and its tail goes over on its side behind it. */
export function fallCroc(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const k = soon(dt, 16);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const over = ramp(0.06, 0.62, u);
  const land = u > 0.62 ? Math.exp(-(u - 0.62) * 9) * abs(sin((u - 0.62) * 15)) * 0.9 : 0;
  const still = 1 - ramp(0.8, 1.4, u);
  const b = p.body;
  const roll = side * PI * 0.97 * over;
  b.position.x += (0 - b.position.x) * k;
  b.position.z += (CROC.chest[2] * U - b.position.z) * k;
  b.position.y += ((lerp(CROC.belly + 0.4, 3.9, over) + 2.6 * (1 - ramp(0.05, 0.3, u)) + 6 * abs(sin(roll)) + land) * U - b.position.y) * soon(dt, 30);
  b.rotation.set(0, 0.06 * side * over, roll);
  ease(p.rump, 0, 0.1 * side * sin(over * PI), 0, k);
  // On its back the top of its head is what it lies on: its neck gives that much, and its jaws fall open.
  ease(p.neck, 0.1 * over, 0.12 * side * over, 0.06 * side * over, k);
  ease(p.head, 0.02 * over, 0.1 * side * over + sin(u * 21) * 0.08 * still, 0, k);
  p.jaw.rotation.x += (lerp(0.3, 0.12 + 0.1 * sin(u * 17) * still, over) - p.jaw.rotation.x) * k;
  layTail(m.model, { roll, twist: -side * 0.34 * over, over, k: lerp(soon(dt, 14), 1, ramp(0.02, 0.24, u)), wave: (i) => side * 0.07 * over + sin(u * 15 - i * 0.8) * 0.14 * still });
  W.legs.forEach((L, i) => {
    const mine = i & 1 ? -1 : 1;
    const front = i < 2;
    const kick = sin(u * (14 + i * 2) + i * 2) * 0.3 * still;
    // Folded back along it while it goes over them, and then let fall.
    const fold = 1 - ramp(0.6, 1, over);
    if (fold > 0.5) {
      // From wherever it was standing.
      L.hip.quaternion.slerp(_q.setFromEuler(_e.set(1.4, 0, mine * 0.1)), soon(dt, 26));
      L.knee.quaternion.slerp(_q.setFromEuler(_e.set((front ? -1 : 1) * (0.18 + 1.6 * (1 - ramp(0.05, 0.22, u))), 0, 0)), soon(dt, 34));
      _q.copy(L.hip.quaternion).multiply(L.knee.quaternion).invert().multiply(_f.setFromAxisAngle(UP, mine * 2.5 * ramp(0, 0.2, u)));
      L.foot.quaternion.slerp(_q, soon(dt, 60));
      return;
    }
    const q = soon(dt, 12);
    ease(L.hip, 0.2 + kick, 0, mine * 1.75, q);
    ease(L.knee, front ? -0.5 - kick * 0.5 : 0.6 + kick * 0.5, 0, 0, q);
    ease(L.foot, 0.5, 0, 0, q);
  });
}

/* ------------------------------ what World 1 and the landing tour call (src/entities/desertAI.js) ------------------------------ */
export function animate(m, dt, { t, hk, lookSm }) {
  poseCroc(m, dt, { t, hk, look: lookSm });
  if (/^(bitewind|lungewind|tailwind)$/.test(m.state)) {
    const pulse = 0.1 + sin(t * 26) * 0.05;
    m.model.mat.emissive.setRGB(pulse, pulse * 0.55, 0.01);
  }
  return { rootY: 0, level: true };
}

export function dead(m, dt, { u, side, bs, dissolve }) {
  const o = m.obj;
  o.rotation.set(0, m.yaw, 0);
  o.position.set(m.x, m.y, m.z);
  fallCroc(m, dt, u, side);
  if (u > 0.6 && !m.croc?.fell) {
    (m.croc ||= {}).fell = true;
    m.game?.fx?.dust?.(m.x, m.y, m.z, 10, 1.8);
  }
  const k = dissolve(1.15, 0.5, [0x454626, 0x202013, 0xc4b78b, 0xffffff], 5);
  o.scale.setScalar(bs * (1 - k * k));
}
