import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { hash3 } from '../engine/voxel.js';
import { HEN, henForm } from './henForm.js';
import { giveFeet, poseFoot, strideOf } from './footfall.js';
import { monsterEvents } from './monsterDice.js';

/**
 * The hen: how her pieces (src/entities/henForm.js) hang together, and how she carries herself. She walks as hens do, her
 * head held still over the ground while her body goes on beneath it and then thrown forward for the next step; she looks
 * about in jerks, pecks, scratches the ground and looks again; and she runs from a hunter with her neck out and her wings
 * going. World 1 says which of these she is at (`wander`, `peck`, `flee`), so every hunter sees the same.
 */
const U = 0.05;
const { sin, cos, min, max, PI, floor } = Math;
const TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (u) => u * u * (3 - 2 * u);
const ramp = (a, b, v) => smooth(clamp((v - a) / (b - a), 0, 1));

export function buildHen() {
  const { geos } = henForm();
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const joint = (parent, [x, y, z], id) => {
    const g = new THREE.Group();
    g.position.set(x * U, y * U, z * U);
    if (id) {
      const m = new THREE.Mesh(geos[id].solid, mat);
      m.castShadow = true;
      m.userData.sharedGeo = true;
      g.add(m);
    }
    parent.add(g);
    return g;
  };
  const root = new THREE.Group();
  const body = joint(root, [0, HEN.body, 0], 'body');
  const tail = joint(body, HEN.tail, 'tail');
  const neck = joint(body, HEN.neck, 'neck');
  const head = joint(neck, HEN.head, 'head');
  const bill = joint(head, HEN.beak, 'bill');
  const wattle = joint(head, HEN.wattle, 'wattle');
  const wings = [1, -1].map((side) => {
    const at = (p) => [p[0] * side, p[1], p[2]];
    // Opened from the shoulder and beaten there; the blade of it turns flat as it opens.
    const shoulder = joint(body, at(HEN.wing));
    shoulder.rotation.order = 'ZYX';
    const blade = joint(shoulder, [0, 0, 0], side > 0 ? 'wingL' : 'wingR');
    const tip = joint(blade, at(HEN.tip), side > 0 ? 'tipL' : 'tipR');
    return { shoulder, blade, tip, side };
  });
  const legs = [1, -1].map((side) => {
    const hip = joint(body, [HEN.hip[0] * side, HEN.hip[1], HEN.hip[2]], 'drum');
    const knee = joint(hip, [0, -HEN.drum, 0], 'shank');
    const foot = joint(knee, [0, -HEN.shank, 0], 'foot');
    return { hip, knee, foot, bend: -1, sole: HEN.sole * U, toe: 3.1 * U, heel: 1.6 * U };
  });
  const model = { root, body, mat, parts: { body, tail, neck, head, bill, wattle, wings, legs: legs.map((l) => l.hip) } };
  giveFeet(model, { legs, lift: 0.34, soft: 0, stride: 0.92, stay: [0.62, 0.4], roll: 1.1, busy: /peck/, air: /^$/ });
  // Carved with her legs straight, she stands with her hocks bent and her feet under her breast.
  for (const [i, L] of model.walk.legs.entries()) {
    L.rest.set(L.rest.x * 0.92, HEN.sole * U, 0.5 * U);
    poseFoot(model, i);
  }
  return model;
}

/** What she looks at while she stands: somewhere else every second or so, all at once. */
function glance(m, t, out) {
  const n = floor(t * 0.95);
  const id = hash3(floor((m.phase || 0) * 977), 7, 1, 88);
  const r = (k) => hash3(n, floor(id * 9973), k, 91);
  out.yaw = (r(1) - 0.5) * 2.1;
  out.tilt = (r(2) - 0.5) * 0.7;
  out.high = r(3);
  out.shake = r(4) > 0.86 ? 1 - ramp(0.45, 0.62, t * 0.95 - n) : 0;
  return out;
}
const LOOK = {};

/** Her pose this frame. Returns how far her whole body is off the ground. */
export function poseHen(m, dt, { t, hk = 0, look = 0 }) {
  const { parts: p, walk: W } = m.model;
  const H = (m.hen ||= { fear: 0, down: 0, open: 0, beat: 0, yaw: 0, tilt: 0, neck: 0, was: 0 });
  strideOf(m, dt);
  const flee = m.state === 'flee';
  const peck = m.state === 'peck' && !W.going;
  const k = (rate) => 1 - Math.exp(-dt * rate);
  H.fear += ((flee ? 1 : 0) - H.fear) * k(flee ? 12 : 4);
  const { fear } = H;

  /* Pecking: down, three quick taps, up to swallow and look about; every other time she scratches first. */
  const go = peck ? m.t * 0.62 : 0;
  const round = floor(go);
  const u = go - round;
  const dig = peck && (round & 1) === 1;
  const low = peck ? ramp(0.02, 0.16, u) * (1 - ramp(0.66, 0.8, u)) : 0;
  H.down += (low - H.down) * k(18);
  const tap = low > 0.9 ? max(0, sin(u * TAU * 5.5)) ** 2 : 0;
  // She digs with one foot, then steps back to see.
  const rake = dig ? ramp(0.2, 0.26, u) * (1 - ramp(0.56, 0.62, u)) : 0;
  const side = (round >> 1) & 1;
  for (const i of [0, 1]) {
    if (rake > 0 && i === side) {
      const s = (u * 9) % 1;
      const back = s < 0.4 ? lerp(-1, 1, smooth(s / 0.4)) : lerp(1, -1, smooth((s - 0.4) / 0.6));
      poseFoot(m.model, i, 0, (2.3 + (s < 0.4 ? 0.5 : 1.6 + sin(((s - 0.4) / 0.6) * PI) * 1.2)) * U * rake, back * 3 * U * rake, s < 0.4 ? 0.5 : 0.9);
    } else poseFoot(m.model, i);
  }

  /* The walk: the head waits where it is while the body goes on, and is thrown forward for the next step. */
  const n = (W.phase * 2) % 1;
  const bob = (n < 0.68 ? lerp(1, -1, n / 0.68) : lerp(-1, 1, smooth((n - 0.68) / 0.32))) * W.pace * (1 - 0.75 * W.run);
  const roll = sin(W.phase * TAU + 0.6) * W.pace;
  const quiet = (1 - H.down) * (1 - W.pace) * (1 - fear);
  const G = glance(m, t, LOOK);
  const turn = k(20);
  H.yaw += ((peck && H.down < 0.4 ? G.yaw : quiet * G.yaw * 0.9 + clamp(look, -0.8, 0.8) * 0.4 * (1 - quiet)) - H.yaw) * turn;
  H.tilt += (quiet * G.tilt - H.tilt) * turn;
  const shake = G.shake * quiet;
  const breath = sin(t * 3.1);

  const b = p.body;
  const lean = 0.03 + 0.5 * H.down + 0.2 * fear * W.pace + bob * 0.03 - hk * 0.35;
  b.rotation.x += (lean - b.rotation.x) * k(14);
  b.rotation.z = roll * lerp(0.085, 0.13, W.run) + shake * sin(t * 46) * 0.07 + rake * (side ? 0.16 : -0.16);
  b.rotation.y = sin(W.phase * TAU) * 0.07 * W.pace;
  b.position.y = (HEN.body + breath * 0.06 - H.down * 0.7 - rake * 0.2 + sin(W.phase * 2 * TAU - 0.8) * lerp(0.16, 0.5, W.run) * W.pace) * U;
  b.position.z = -H.down * 1.2 * U;
  b.scale.set(1 + breath * 0.008 + shake * 0.06, 1, 1);

  /* Neck and head: the head keeps its own level whatever the neck does. */
  const bend = -0.02 + 0.3 * bob - 0.09 * quiet * (G.high - 0.4) + H.down * (1.62 + tap * 0.24) + fear * 0.62 - hk * 0.5;
  H.neck += (bend - H.neck) * k(tap || low ? 34 : 26);
  p.neck.rotation.set(H.neck, H.yaw * 0.3, H.tilt * 0.3);
  const gaze = 0.06 + quiet * (0.3 - G.high * 0.45) + H.down * 0.72 + tap * 0.16;
  p.head.rotation.set(gaze - H.neck - b.rotation.x, H.yaw * 0.9, H.tilt + shake * sin(t * 46 + 1) * 0.3, 'YXZ');
  p.bill.rotation.x = max(fear * (0.24 + 0.2 * sin(t * 13)), tap * 0.3, ramp(0.75, 0.95, sin(t * 0.83 + (m.phase || 0) * 3)) * 0.26 * max(0, sin(t * 11)), hk * 0.5);
  // The red of her swings after her head.
  const swing = clamp((H.was - H.neck) / max(dt, 0.004), -6, 6) * 0.07;
  H.was = H.neck;
  H.swing = (H.swing || 0) + (swing - (H.swing || 0)) * k(9);
  p.wattle.rotation.x = -(p.head.rotation.x + H.neck + b.rotation.x) * 0.7 + H.swing + sin(t * 9) * 0.04;

  p.tail.rotation.x = -0.08 * bob - 0.22 * H.down + 0.3 * fear + hk * 0.4 + breath * 0.012;
  p.tail.rotation.y = -roll * 0.1 + shake * sin(t * 46 + 2) * 0.35;

  /* Wings: shut, shrugged out as she shakes herself, half open and beating as she runs. */
  const open = max(0.85 * fear, 0.85 * hk, shake * 0.14);
  H.open += (open - H.open) * k(16);
  H.beat += dt * (17 + 5 * fear);
  const o = H.open;
  const flap = sin(H.beat) * o * 0.62;
  for (const w of p.wings) {
    w.shoulder.rotation.set(0, -w.side * o * 1.45, w.side * (0.2 * o + flap + 0.02 * breath * (1 - o)));
    w.blade.rotation.z = w.side * -o * 1.15;
    w.blade.scale.x = 1;
    w.tip.rotation.set(0, -w.side * o * 0.25, w.side * cos(H.beat) * -0.3 * o);
  }

  // Down shaken loose.
  const { x, y, z } = m;
  for (const { R } of monsterEvents(m, 'down', 5, flee && W.pace > 0.5)) m.game?.fx?.emit?.(x + (R() - 0.5) * 0.6, y + 0.5 + R() * 0.3, z + (R() - 0.5) * 0.6, (R() - 0.5) * 0.8, 0.7 + R() * 0.6, (R() - 0.5) * 0.8, [0xffffff, 0xf4f0ea, 0x212a33][floor(R() * 2.4)], 0.05, 1.1, 1.4);
  return max(0, sin(min(1, hk * 1.2) * PI)) * 0.12;
}

/** Struck down: her wings thrown open, over on her side, a last kick, and still. `u` seconds in; `side` which way she falls. Returns how high she lies. */
export function fallHen(m, dt, u, side) {
  const { root, parts: p, walk: W } = m.model;
  const over = ramp(0.05, 0.34, u);
  const limp = ramp(0.3, 0.75, u);
  const kick = max(0, 1 - u / 0.95);
  const flap = sin(u * 34) * kick;
  const k = 1 - Math.exp(-dt * 16);
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  const b = p.body;
  b.rotation.x += (0.1 - b.rotation.x) * k;
  b.rotation.y += (0 - b.rotation.y) * k;
  b.rotation.z += (0 - b.rotation.z) * k;
  // Lying down, not hanging: brought to the ground about the middle of her.
  b.position.y += ((HEN.body * (1 - over) + 2.2 * over) * U - b.position.y) * k;
  b.position.z += (0 - b.position.z) * k;
  p.neck.rotation.x += (lerp(-0.7, 0.62, limp) - p.neck.rotation.x) * k;
  p.neck.rotation.y += (0 - p.neck.rotation.y) * k;
  p.neck.rotation.z += (-side * 0.3 * limp - p.neck.rotation.z) * k;
  p.head.rotation.x += (lerp(-0.3, 0.7, limp) - p.head.rotation.x) * k;
  p.head.rotation.y += (0 - p.head.rotation.y) * k;
  p.head.rotation.z += (-side * 0.24 * limp - p.head.rotation.z) * k;
  p.bill.rotation.x += (0.32 - p.bill.rotation.x) * k;
  p.tail.rotation.x += (0.3 * limp - p.tail.rotation.x) * k;
  for (const w of p.wings) {
    // The upper one falls open over her.
    const upper = w.side === side;
    const o = max(kick * 0.8, 0.14) * (upper ? 1 : 1 - over);
    w.shoulder.rotation.set(0, -w.side * o * 1.3, w.side * (0.2 * o + flap * 0.6 * (upper ? 1 : 1 - over)));
    w.blade.rotation.z = -w.side * o * 1.05;
  }
  W.legs.forEach((L, i) => {
    const run = sin(u * 26 + i * PI) * kick * 0.6;
    L.hip.rotation.x += (0.1 + run + 0.25 * i * limp - L.hip.rotation.x) * k;
    L.hip.rotation.z += (0 - L.hip.rotation.z) * k;
    L.knee.rotation.x += (-0.45 - run * 0.6 - L.knee.rotation.x) * k;
    // Her toes close.
    L.foot.rotation.x += (0.95 * limp - L.foot.rotation.x) * k;
  });
  return sin(min(1, u / 0.3) * PI) * 0.14 + over * 0.27;
}
