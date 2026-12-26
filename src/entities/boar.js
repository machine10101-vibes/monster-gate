import * as THREE from 'three';
import { BOAR, boarForm } from './boarForm.js';
import { hangForm } from './formRig.js';
import { giveFeet, poseFoot } from './footfall.js';
import { blowShape, carriage, clamp, ease, falling, lerp, ramp, soon, spring } from './beastMoves.js';
import { monsterEvents, ownPhase } from './monsterDice.js';

/**
 * The Thorn Boar: how his pieces (src/entities/boarForm.js) hang together, and how he goes. He roots and sniffs about,
 * trots, and gallops with his whole back bending; paws the ground with his crest on end before he comes; and hooks his
 * tusks up through whoever is in front of him.
 */
const U = 0.05;
const { sin, max, min, PI, floor, abs } = Math;

export function buildBoar() {
  const { mat, joint } = hangForm(boarForm(), U);
  const root = new THREE.Group();
  const body = joint(root, [0, BOAR.chest, 0], 'chest');
  const rump = joint(body, BOAR.rump, 'rump');
  const crests = BOAR.crests.map((p, i) => joint(i < 2 ? body : rump, p, `crest${'ABC'[i]}`));
  const tail = joint(rump, BOAR.tail, 'tail');
  const head = joint(body, BOAR.head, 'head');
  const jaw = joint(head, BOAR.jaw, 'jaw');
  const at = ([x, y, z], side) => [x * side, y, z];
  const ears = [1, -1].map((side) => joint(head, at(BOAR.ear, side), side > 0 ? 'earL' : 'earR'));
  const legs = [[1, 1], [-1, 1], [1, 0], [-1, 0]].map(([side, fore]) => {
    const hip = joint(fore ? body : rump, at(fore ? BOAR.fore : BOAR.hind, side), fore ? 'arm' : 'thigh');
    const knee = joint(hip, [0, -BOAR.upper, 0], 'shin');
    const foot = joint(knee, [0, -BOAR.shin, 0], 'hoof');
    return { hip, knee, foot, bend: fore ? 1 : -1, sole: BOAR.sole * U, toe: 2 * U, heel: 0.65 * U };
  });
  const model = { root, body, mat, parts: { body, crests, rump, tail, head, jaw, ears, legs: legs.map((l) => l.hip) } };
  giveFeet(model, { legs, lift: 0.2, soft: 0.01, stride: 1, busy: /wind|charge|attack|recover/ });
  model.walk.legs.forEach((L, i) => {
    L.rest.set(L.rest.x * 0.86, BOAR.sole * U, L.rest.z + (i < 2 ? 0 : -0.8) * U);
    poseFoot(model, i);
  });
  return model;
}

/** His pose this frame. Returns how far his whole body is off the ground. */
export function poseBoar(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p } = m.model;
  const B = (m.boar ||= { root: 0, rage: 0, tail: { x: 0, v: 0 }, wag: { x: 0, v: 0 }, crest: { x: 0, v: 0 } });
  const C = carriage(m, dt, { t, look, breaths: 2.3, every: 2.2 });
  const S = blowShape(m, { swing: 0.17, hold: 0.1, back: 0.42 });
  const { pace, run, gallop, a } = C;
  const winding = S.on ? S.s < -0.17 : m.state === 'windup';
  const charging = m.state === 'charge' && !S.on;
  const spent = m.state === 'recover';
  const k = soon(dt, S.on ? 24 : 12);

  /* Between times he roots: his snout goes down into the turf and shoves through it. */
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const dig = calm && C.what > 0.42 ? ramp(0.05, 0.3, C.into) * (1 - ramp(0.8, 0.98, C.into)) * C.still : 0;
  B.root += (dig - B.root) * soon(dt, 7);
  const shove = B.root * max(0, sin(t * 5.2));
  B.rage += ((winding || charging ? 1 : S.hit > 0.2 ? 1 : calm ? 0 : 0.35) - B.rage) * soon(dt, 9);

  /* His weight: back on his haunches to gather himself, then through his shoulders and up. */
  const lunge = -0.24 * S.coil + 0.62 * S.hit;
  const hook = S.on ? ramp(-0.1, 0.05, S.s) * (1 - ramp(0.16, 0.5, S.s)) : 0;
  const down = 0.1 * S.coil + 0.05 * S.hit * (1 - hook);
  const b = p.body;
  b.position.y += ((BOAR.chest - B.root * 1.1) * U + C.rise - down - b.position.y) * soon(dt, 30);
  b.position.z += (lunge - B.root * 0.03 + shove * 0.035 - b.position.z) * soon(dt, S.on ? 34 : 14);
  const pitch = C.pitch + 0.1 * S.coil + 0.12 * S.hit * (1 - hook) - 0.24 * hook + 0.1 * B.root - hk * 0.1 + (charging ? 0.06 : 0);
  ease(b, pitch, C.yaw0 + S.hit * 0.1 * hook, C.roll + (winding ? sin(t * 47) * 0.012 : 0) + hook * 0.09, soon(dt, 26));
  b.scale.set(1 + C.breath * (0.008 + 0.014 * C.tired), 1 + C.breath * 0.006, 1);
  // The loins bunch and stretch at a gallop, and swing from side to side at a walk.
  ease(p.rump, -0.3 * C.spine + 0.1 * S.coil + 0.12 * hook - pitch * 0.3, -C.yaw0 * 1.7, -C.roll * 1.4, soon(dt, 24));

  /* Feet: planted, but for the one that paws the ground. */
  const paw = winding ? m.t * 3.4 : 0;
  const u = paw % 1;
  for (const i of [0, 1, 2, 3]) {
    if (winding && i === 1 && S.coil > 0.2) {
      const up = u < 0.36;
      poseFoot(m.model, i, 0, (up ? sin((u / 0.36) * PI) * 0.2 + 0.05 : 0.01) * min(1, S.coil * 2), up ? lerp(-0.2, 0.26, u / 0.36) : lerp(0.26, -0.2, (u - 0.36) / 0.64), up ? 0.5 : 0.1);
    } else poseFoot(m.model, i, 0, 0, (i < 2 ? 0.42 : 0.24) * S.hit);
  }
  for (const { R } of monsterEvents(m, 'paw', 9, winding && u > 0.4 && u < 0.8)) {
    const [s, c] = [sin(m.yaw), Math.cos(m.yaw)];
    m.game?.fx?.dust?.(m.x + s * 0.3 - c * 0.2 + (R() - 0.5) * 0.2, m.y, m.z + c * 0.3 + s * 0.2, 2, 1.2);
  }

  /* Head and jaw: low before he comes, and hooked up through them. */
  const nose = 0.16 + C.nod * 0.8 - pitch * 0.7 + 0.62 * B.root + shove * 0.14 + 0.36 * S.coil + (S.hit - hook) * 0.42 - hook * 0.95 + (charging ? 0.3 : 0) + (calm ? -0.1 * C.high : 0) + (spent ? 0.12 : 0) - hk * 0.3;
  const shake = spent && !S.hit ? max(0, 1 - m.t / 0.55) * sin(t * 30) : 0;
  ease(p.head, nose, C.yaw * (1 - 0.7 * B.root) * 0.7 + shake * 0.16 + B.root * sin(t * 1.7) * 0.18, C.tilt + shake * 0.24 + hook * 0.3, soon(dt, S.on ? 34 : 13));
  const chomp = winding ? 0.16 + 0.12 * sin(t * 24) : 0;
  p.jaw.rotation.x += (max(chomp, hook * 0.3, C.tired * (0.14 + 0.06 * C.breath), B.root * 0.1 * (1 + sin(t * 11)), hk * 0.4) - p.jaw.rotation.x) * k;
  p.ears.forEach((e, i) => {
    const side = i ? -1 : 1;
    // Back along his neck when he is angry.
    ease(e, -0.1 - 0.85 * B.rage + C.ears[i] * 0.3 + sin(a * 2) * 0.09 * pace, side * (0.2 + C.ears[i] * 0.4), -side * (0.1 + 0.3 * B.rage + 0.16 * run), soon(dt, 18));
  });

  /* The crest gets up, and the tail with it. */
  const up = spring(B.crest, clamp(B.rage, 0, 1), 130, 13, dt);
  for (const c of p.crests) c.scale.set(1 + 0.16 * up, 0.66 + 0.6 * up, 1);
  const lift = spring(B.tail, -0.1 - 1.5 * max(run, B.rage * 0.7), 60, 9, dt);
  const wag = spring(B.wag, calm ? sin(t * 5.5) * 0.4 * (sin(t * 0.7 + ownPhase(m)) > 0 ? 1 : 0.2) : sin(a) * 0.3, 90, 10, dt);
  p.tail.rotation.set(-lift * 0.9, 0, wag);

  // Dust from under him at a run.
  const beat = floor((a / PI) * (gallop > 0.5 ? 1 : 2));
  if (beat !== B.beat) {
    B.beat = beat;
    if (run > 0.4) m.game?.fx?.dust?.(m.x, m.y, m.z, gallop > 0.5 ? 2 : 1, gallop > 0.5 ? 1.2 : 0.7);
  }
  if (abs(shove) > 0.9 && !B.dug) m.game?.fx?.dust?.(m.x + sin(m.yaw) * 1.2, m.y, m.z + Math.cos(m.yaw) * 1.2, 1, 0.5);
  B.dug = shove > 0.9;
  return 0;
}

/** Struck down: his forelegs go, he ploughs over on his side, kicks and is still. Returns how high he lies. */
export function fallBoar(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const F = falling(u, 0.42);
  const k = soon(dt, 18);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  ease(b, 0.3 * F.buckle * (1 - F.over), 0, 0, k);
  b.position.y += (lerp(BOAR.chest - 3.4 * F.buckle, 8, min(1, F.over)) * U - b.position.y) * k;
  b.position.z += (0.24 * F.buckle - b.position.z) * k;
  ease(p.rump, 0.16 * F.limp, side * 0.1 * F.limp, 0, k);
  ease(p.head, lerp(-0.42, 0.3, F.limp), side * 0.22 * F.limp, side * -0.16 * F.limp, k);
  p.jaw.rotation.x += (0.34 - p.jaw.rotation.x) * k;
  p.ears.forEach((e, i) => ease(e, -0.5 * (1 - F.limp), 0, (i ? 1 : -1) * 0.3, k));
  for (const c of p.crests) c.scale.y += (0.66 - c.scale.y) * k;
  ease(p.tail, 0.1, 0, 0, k);
  W.legs.forEach((L, i) => {
    const run = sin(u * 27 + i * 1.7) * F.kick * 0.55;
    const fore = i < 2;
    ease(L.hip, (fore ? -0.35 : 0.28) * F.limp + run + (fore ? 0.7 * F.buckle * (1 - F.over) : 0), 0, 0, k);
    ease(L.knee, (fore ? 0.6 : -0.5) + run * 0.5 + (fore ? 0.9 * F.buckle * (1 - F.over) : 0), 0, 0, k);
    ease(L.foot, 0.3 * F.limp, 0, 0, k);
  });
  return min(1, F.over) * 0.31;
}
