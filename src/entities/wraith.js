import * as THREE from 'three';
import { WRAITH, wraithForm } from './wraithForm.js';
import { hangForm } from './formRig.js';
import { hangRags, stirRags } from './rags.js';
import { blowShape, clamp, ease, lerp, ramp, soon, spring } from './beastMoves.js';
import { ownPhase } from './monsterDice.js';

/**
 * The Gate Wraith: how its pieces (src/entities/wraithForm.js) hang together, and how it moves. It has no feet: it hangs
 * in the air and drifts, its rags always a little behind it; rears up with its arms spread to gather itself; and comes
 * down with both hands raking across one another.
 */
const U = WRAITH.unit;
const { sin, cos, max, min, PI, abs } = Math;

export function buildWraith() {
  const { mat, joint } = hangForm(wraithForm(), U);
  const root = new THREE.Group();
  const body = joint(root, [0, WRAITH.chest, 0], 'chest');
  const head = joint(body, WRAITH.head, 'hood');
  const eyes = joint(head, WRAITH.eyes, 'eyes');
  const jaw = joint(head, WRAITH.jaw, 'jaw');
  const arms = [1, -1].map((side) => {
    const s = side > 0 ? 'L' : 'R';
    const shoulder = joint(body, [WRAITH.shoulder[0] * side, WRAITH.shoulder[1], WRAITH.shoulder[2]], `sleeve${s}`);
    shoulder.rotation.order = 'ZXY';
    const elbow = joint(shoulder, WRAITH.elbow, `cuff${s}`);
    const hand = joint(elbow, WRAITH.wrist, `hand${s}`);
    const fingers = joint(hand, WRAITH.knuckle, `fingers${s}`);
    const chain = joint(hand, WRAITH.shackle, 'chain');
    return { shoulder, elbow, hand, fingers, chain, side, swing: [{ x: 0, v: 0 }, { x: 0, v: 0 }] };
  });
  let up = body;
  const skirts = WRAITH.skirts.map((at, i) => (up = joint(up, at, `skirt${'ABC'[i]}`)));
  // Rags round its waist, and longer ones from its shoulders down its back.
  const rags = hangRags(joint, [
    ...[0.85, 1.35, 1.95, 2.6, -0.85, -1.35, -1.95, -2.6].map((a, i) => ({ on: skirts[0], at: [sin(a) * 4.1, -1.2, cos(a) * 3], turn: a, long: 0.86 + (i % 3) * 0.13 })),
    ...[[0, 1], [3.4, 0.9], [-3.4, 0.94]].map(([x, long], i) => ({ on: body, at: [x, 0.4, -5.1 + abs(x) * 0.3], turn: PI + (i ? (x > 0 ? -0.4 : 0.4) : 0), long: 1.5 * long, wide: 1.5 })),
  ], ['ragA', 'ragB'], WRAITH.ragLong);
  // As it hangs in the air when nothing moves it (a picture of it in the codex).
  body.rotation.x = 0.08;
  head.rotation.x = 0.04;
  for (const A of arms) {
    A.shoulder.rotation.set(A.side > 0 ? -0.5 : -0.85, 0, A.side * 0.3);
    A.elbow.rotation.x = A.side > 0 ? -0.8 : -1.05;
    A.hand.rotation.x = 0.4;
    A.fingers.rotation.x = 0.2;
    A.chain.rotation.x = A.side > 0 ? 0.85 : 1.4;
  }
  skirts.forEach((q, i) => (q.rotation.x = 0.06 + 0.12 * i));
  return { root, body, mat, parts: { body, head, eyes, jaw, arms, skirts, rags } };
}

/** Its pose this frame. */
export function poseWraith(m, dt, { t, hk = 0, look = 0, winding = false }) {
  const { parts: p } = m.model;
  const G = (m.gloom ||= { trail: [0, 1, 2].map(() => [{ x: 0, v: 0 }, { x: 0, v: 0 }]), up: 0, was: 0, yaw: 0, fear: 0 });
  const S = blowShape(m, { swing: 0.2, hold: 0.14, back: 0.55, coilBy: 0.55 });
  const gather = S.on ? S.coil : winding ? min(1, m.t / 0.6) : 0;
  const [s, c] = [sin(m.yaw), cos(m.yaw)];
  const fore = (m.avx || 0) * s + (m.avz || 0) * c;
  const side = (m.avx || 0) * c - (m.avz || 0) * s;
  const calm = /^(idle|wander)$/.test(m.state || 'idle');
  const seek = clamp(fore * 0.36, 0, 1);
  const k = soon(dt, S.on ? 20 : hk > 0.05 ? 24 : 7);
  // The swoop tips all of it forward (dragonBlow.js): its arms and its eyes stay on whoever it is after.
  const dive = max(0, m.model.root.rotation.x);
  const ph = ownPhase(m) * 6.28;
  const sway = sin(t * 1.1 + ph);

  /* Its body: hanging, leaning after whoever it hunts; thrown back to gather, thrown forward to strike. */
  const b = p.body;
  ease(b, 0.05 + 0.26 * seek - 0.42 * gather + 0.12 * S.hit + sin(t * 1.7 + ph) * 0.03 - hk * 0.7, sway * 0.07 + S.hit * 0.1, sway * 0.045 - clamp(side * 0.06, -0.24, 0.24), k);
  b.position.y += ((WRAITH.chest + sin(t * 2.2 + 0.7) * 0.5 + gather * 1.6 - S.hit * 1.2) * U - b.position.y) * soon(dt, 14);
  const breath = sin(t * 1.9 + ph);
  b.scale.set(1 + 0.012 * breath + 0.06 * gather, 1, 1 + 0.02 * breath);

  /* Its head: tilted like a listening thing; the jaw falls open and the eyes burn up as it gathers. */
  G.yaw += ((calm ? sin(t * 0.53 + ph) * 0.5 + look * 0.4 : look * 0.8) - G.yaw) * soon(dt, 4);
  ease(p.head, 0.1 - (b.rotation.x + dive) * 0.72 - 0.3 * gather + (calm ? 0.12 * sin(t * 0.8 + ph) : 0) + hk * 0.3, G.yaw, sin(t * 0.61 + ph) * 0.17 * (calm ? 1 : 0.4) + (S.hit ? sin(t * 40) * 0.03 * S.hit : 0), soon(dt, S.on || hk > 0.05 ? 22 : 8));
  const open = max(gather * 0.62 + (gather > 0.5 ? sin(t * 38) * 0.05 : 0), S.hit * 0.5, hk * 0.5, calm ? 0.05 + 0.05 * breath : 0.12);
  p.jaw.rotation.x += (open - p.jaw.rotation.x) * soon(dt, 20);
  p.jaw.position.y = (WRAITH.jaw[1] - open * 0.7) * U;
  const flare = 1 + 0.1 * sin(t * 9 + ph) * sin(t * 5.3) + 0.55 * gather + 0.25 * S.hit;
  p.eyes.scale.set(1 + (flare - 1) * 0.35, flare, 1 + (flare - 1) * 0.5);

  /* Its arms: before it, the fingers never still; spread wide over its head; and raked down across one another. */
  const reach = 0.42 + 0.5 * seek;
  p.arms.forEach((A, i) => {
    const o = A.side;
    const idle = sin(t * 1.3 + i * 2.1 + ph);
    const late = i ? 0.82 : 1;
    const x = lerp(lerp(-reach - 0.16 * i * (1 - seek) + idle * 0.1, -2.35, gather * late), -1.18 + (i ? 0.16 : 0) - dive * 0.9, S.hit) - hk * 0.7;
    const z = lerp(lerp(0.16 + 0.05 * idle, 0.98, gather * late), -0.5, S.hit) + hk * 0.95;
    const quick = hk > 0.05 ? 22 : 7;
    ease(A.shoulder, x, 0, o * z, soon(dt, S.on ? 30 : quick));
    ease(A.elbow, lerp(lerp(-0.92 - 0.12 * idle, -0.72, gather), -0.12, S.hit) + hk * 0.5, 0, 0, soon(dt, S.on ? 32 : quick));
    ease(A.hand, lerp(lerp(0.42 + 0.14 * sin(t * 1.7 + i), -0.5, gather), 0.3, S.hit) - hk * 0.7, o * 0.2, 0, soon(dt, S.on ? 34 : quick));
    const grip = 0.28 + 0.2 * sin(t * 2.6 + i * 1.7) + seek * 0.1;
    ease(A.fingers, lerp(lerp(grip, -0.42, gather), 0.5, S.hit) - hk * 0.6, 0, 0, soon(dt, 24));
    // The chain hangs straight down whatever the arm does, and swings.
    const pitch = A.shoulder.rotation.x + A.elbow.rotation.x + A.hand.rotation.x + b.rotation.x;
    A.chain.rotation.set(-pitch + spring(A.swing[0], clamp(fore * 0.12, -0.5, 0.5) + sin(t * 1.9 + i) * 0.08, 50, 4, dt), 0, spring(A.swing[1], clamp(-side * 0.1, -0.4, 0.4), 50, 4, dt));
  });

  /* The shroud after it: each length of it a little later than the one above. */
  const lift = ((m.hover || 0) - G.was) / max(dt, 1e-3);
  G.was = m.hover || 0;
  G.up += (clamp(lift, -5, 5) - G.up) * soon(dt, 10);
  const back = 0.1 + clamp(fore * 0.13, -0.2, 0.5) + gather * -0.22 + S.hit * 0.36;
  p.skirts.forEach((q, i) => {
    const wave = sin(t * 2.4 - i * 1.1 + ph) * (0.05 + 0.035 * i);
    const x = spring(G.trail[i][0], back * (0.7 + 0.35 * i) + wave - b.rotation.x * (i ? 0 : 0.7) - G.up * 0.02, 46 - i * 9, 7, dt);
    const z = spring(G.trail[i][1], clamp(-side * 0.09 + (m.yawRate || 0) * 0.07, -0.5, 0.5) + cos(t * 1.7 - i * 1.2 + ph) * (0.035 + 0.03 * i), 46 - i * 9, 7, dt);
    q.rotation.set(x, 0, z);
  });
  stirRags(p.rags, m, dt, { t, x: -side * 0.13 + (m.yawRate || 0) * 0.06, z: -fore * 0.16 - S.hit * 0.7 + gather * 0.35 + hk * 0.8, up: -G.up * 0.05 + S.hit * 0.3, wild: 1 + seek + gather * 1.4 });
}

/** Struck down: a last shriek with its arms flung wide, and then there is nothing in the shroud. It comes down on its face. Returns how far down it has come, 0 to 1. */
export function fallWraith(m, dt, u) {
  const { root, parts: p } = m.model;
  const cry = ramp(0, 0.12, u) * (1 - ramp(0.24, 0.42, u));
  const w = clamp((u - 0.22) / 0.5, 0, 1);
  const down = w * w * (3 - 2 * w);
  const flat = ramp(0.5, 0.95, u);
  const k = soon(dt, 16);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  ease(b, lerp(-0.5 * cry, 1.46, down), 0, 0, k);
  b.position.y += (lerp(WRAITH.chest, 5.3, down) * U - b.position.y) * k;
  // Empty cloth lies flat.
  b.scale.set(1 + 0.1 * flat, 1, lerp(1, 0.62, flat));
  ease(p.head, lerp(-0.6 * cry, -0.16, down), 0.5 * flat, 0.12 * flat, k);
  p.jaw.rotation.x += (0.7 * (1 - flat * 0.6) - p.jaw.rotation.x) * k;
  p.eyes.scale.setScalar(max(0.001, (1 + 0.9 * cry) * (1 - ramp(0.4, 0.8, u))));
  p.arms.forEach((A, i) => {
    ease(A.shoulder, lerp(-2.4 * cry - 0.5, -2.5 - 0.3 * i, down), 0, A.side * lerp(1.1 * cry + 0.2, 0.5 + 0.3 * i, down), k);
    ease(A.elbow, lerp(-0.5, -0.12 - 0.35 * i, down), 0, 0, k);
    ease(A.hand, -0.2 * flat, 0, 0, k);
    ease(A.fingers, lerp(-0.4, 0.5, flat), 0, 0, k);
    ease(A.chain, 0.4, 0, 0, k);
  });
  p.skirts.forEach((q, i) => ease(q, lerp(0.35 * (1 - down), 0.02, flat), 0, (i - 1) * 0.12 * flat, k));
  stirRags(p.rags, m, dt, { t: u * 3, x: 0, z: 0, up: (1 - flat) * 1.2, wild: 2 * (1 - flat), limp: flat });
  return down;
}
