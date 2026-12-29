import * as THREE from 'three';
import { BEETLE } from './tuskBeetleForm.js';
import { BEETLE_IRON, BEETLE_SEAT, BIT, LAMP, battleBeetleForm } from './battleBeetleForm.js';
import { buildTuskBeetle, carry, plant } from './tuskBeetle.js';
import { carriage, clamp, ease, lerp, ramp, soon, spring } from './beastMoves.js';
import { during, hostMount } from '../world/wildMount.js';

/**
 * The Battle Beetle a hunter rides: the wild Tusk Beetle's body (tuskBeetle.js) in a rider's harness (battleBeetleForm.js), and how
 * it goes under one. It walks on two sets of three legs, turn and turn about. Past a trot it throws its wing cases open behind
 * its rider, and its wings take the weight: at a full run it is half flying, and its feet only touch here and there. Pulled
 * up, it stands the cases on end against the air. Left standing it smells about it with its fans, draws a feeler clean, digs, shakes
 * its wings out, or rears before whoever is there with everything spread and claps its tusks together.
 */
const U = 0.05;
const { sin, cos, max } = Math;
/** How much bigger than its model it is drawn. */
const SCALE = 1.02;
const NEVER = { test: () => false };

/** What a habit may lay on it: low, pitch (nose down), neck and nod (the shield's and the head's own), yaw and roll of its head, tusk (apart), open and buzz (cases and wings), smell, clean and dig. */
const NONE = { low: 0, pitch: 0, neck: 0, nod: 0, yaw: 0, tilt: 0, tusk: 0, open: 0, buzz: 0, smell: 0, clean: 0, dig: 0, turn: 0, up: 0 };
const WAYS = {
  stand() {},
  look(v, s, side) {
    const k = during(s, 0.4, 5.8, 0.5);
    v.neck -= 0.06 * k;
    v.nod -= 0.12 * k;
    v.yaw += side * (0.5 * during(s, 0.6, 2.8, 0.4) - 0.55 * during(s, 3, 5.4, 0.4));
    v.tilt += side * (0.16 * during(s, 1.2, 2.8, 0.3) - 0.16 * during(s, 3.8, 5.4, 0.3));
    v.smell = max(v.smell, 0.4 * k);
  },
  /** Its fans spread wide to catch what is on the air. */
  smell(v, s) {
    const k = during(s, 0.4, 5.8, 0.7);
    v.smell = k;
    v.neck -= 0.1 * k;
    v.nod -= (0.2 + 0.07 * sin(s * 1.9)) * k;
    v.yaw += 0.3 * sin(s * 1.1) * k;
    v.pitch -= 0.03 * k;
  },
  clean(v, s) {
    const k = during(s, 0.5, 5.4, 0.6);
    v.clean = k;
    v.nod += 0.12 * k;
    v.yaw += 0.18 * k;
    v.tilt -= 0.1 * k;
  },
  dig(v, s, side, r) {
    const k = during(s, 0.6, 4.8, 0.5);
    v.dig = k;
    v.low += 0.25 * k;
    v.pitch += 0.05 * k;
    v.nod += (0.12 + 0.06 * sin(s * 5.2)) * k;
    if (s > 4.7 && s < 5.4 && !r.blown) r.gone.snort = true;
    r.blown = s > 4.7 && s < 5.4;
  },
  /** The wings out from under the cases, shaken, and folded away again. */
  shake(v, s) {
    const k = during(s, 0.6, 4.4, 0.4, 0.5);
    v.open = max(v.open, (0.56 + 0.05 * sin(s * 17)) * k);
    v.buzz = max(v.buzz, 0.8 * max(during(s, 1.2, 2.2, 0.2), during(s, 2.6, 3.7, 0.2)));
    v.low -= 0.1 * k;
    v.nod -= 0.06 * k;
  },
  /** Up on its hinder legs with its cases thrown wide, its wings roaring and its tusks clapped together, once, twice, and a third time as it comes down. */
  boast(v, s, side, r) {
    const k = during(s, 0.7, 5, 0.6, 0.55);
    const clap = (at) => ramp(at - 0.3, at - 0.09, s) * (1 - ramp(at - 0.07, at, s));
    v.up = k;
    v.pitch -= 0.3 * k;
    v.neck -= 0.06 * k;
    v.nod -= 0.14 * k;
    v.yaw += side * 0.22 * sin((s - 0.7) * 1.9) * k;
    v.open = max(v.open, 0.95 * k);
    v.buzz = max(v.buzz, (0.6 + 0.4 * sin(s * 5)) * k);
    v.tusk += 0.42 * (clap(1.9) + clap(2.7) + clap(4.1)) - 0.12 * k;
    v.smell = max(v.smell, k);
    const n = (s > 1.88 ? 1 : 0) + (s > 2.68 ? 1 : 0) + (s > 4.08 ? 1 : 0);
    if (n > (r.claps ?? 0) && s < 4.4) Object.assign(r.gone, { thud: max(r.gone.thud, 0.3) });
    // It comes down hard on its forelegs.
    if (s > 4.8 && s < 5.6 && !r.fell) r.gone.thud = 1;
    r.fell = s > 4.8 && s < 5.6;
    r.claps = s > 5.6 ? 0 : n;
  },
};
const HABITS = { stand: 1.8, look: 2.2, smell: 1.8, clean: 1.5, dig: 1.2, shake: 1, boast: 1 };

export function buildBeetleMount(size = 1) {
  const form = battleBeetleForm();
  const model = buildTuskBeetle(form, { swivels: true, busy: NEVER, stay: [0.66, 0.24], lift: 0.3, sinks: 12 });
  const { chest } = model.parts;
  const on = ([x, y, z], side = 1) => [side * x, y - BEETLE.chest[1], z - BEETLE.chest[2]];
  model.irons = [1, -1].map((side) => model.joint(chest, on(BEETLE_IRON.at, side), 'iron'));
  model.lamps = [1, -1].map((side) => model.joint(chest, on(LAMP, side), 'lamp'));
  const bit = BIT.map((v, i) => (v - BEETLE.head[i]) * U);
  model.bit = (s) => new THREE.Vector3(s * bit[0], bit[1] - 0.8 * U, bit[2]);
  const seat = on([0, BEETLE_SEAT.y, BEETLE_SEAT.z]).map((v) => v * U);
  hostMount(model, {
    pose: poseRidden, ways: WAYS, habits: HABITS, scale: SCALE * size,
    seat: [chest, ...seat], rest: [chest, 1.4 * U, (28 - BEETLE.chest[1]) * U, (12.6 - BEETLE.chest[2]) * U], nose: new THREE.Vector3(0, -2 * U, 12 * U),
    // One foot out of each set of three: they come down together.
    heard: [2, 3],
  });
  const { at, tread } = BEETLE_IRON;
  model.stirrups = [-1, 1].map((s) => new THREE.Vector3(s * at[0] * U, model.seat.y + (at[1] + tread - BEETLE_SEAT.y) * U, model.seat.z + (at[2] - BEETLE_SEAT.z) * U));
  return model;
}

/** Its pose this frame, under a rider or waiting for one. */
function poseRidden(m, dt, r) {
  const { parts: p, walk: W, irons, lamps } = m.model;
  const B = (m.beetle ||= { own: 0, open: 0, spread: 0, tusk: 0, fly: 0, yaw: 0, sway: { x: 0, v: 0 }, brake: { x: 0, v: 0 }, iron: { x: 0, v: 0 }, tip: [0, 1, 2, 3].map(() => ({ x: 0, v: 0 })), lamp: [0, 1].map(() => [{ x: 0, v: 0 }, { x: 0, v: 0 }]), w: {}, c: { gone: r.gone } });
  const { t, slope, fast } = r;
  const C = carriage(m, dt, { t: t + 30, breaths: 1.3, every: 3.4 });
  const { pace, run, a } = C;
  const v = Object.assign(B.w, NONE);
  if (r.way && r.on > 0) {
    r.way(v, r.s, r.side, B.c);
    for (const n in v) v[n] *= r.on;
  }
  B.own += ((r.way && r.way !== WAYS.stand ? r.on : 0) - B.own) * soon(dt, 5);
  const calm = 1 - 0.8 * B.own;
  const scrape = sin(t * 5.2);
  const brake = spring(B.brake, max(0, -r.acc) * ramp(1, 4, r.v + 2), 80, 13, dt);
  const push = max(0, r.acc) * ramp(0.3, 2, r.v);
  // Half flying: past a trot its wings take the weight.
  B.fly += (ramp(7, 11, r.v) - B.fly) * soon(dt, 5);
  const { fly } = B;
  W.aloft = run > 0.5 ? 6 : undefined;
  const turning = clamp(r.turn / 4, -1, 1) * pace;

  /* Its body rides low between its legs, and rolls with them; on the wing it is steadier, and hums. */
  const b = p.body;
  const quick = soon(dt, 14);
  const pitch = v.pitch - 0.05 * fly - 0.05 * push + 0.03 * run - 0.17 * brake - slope * 0.75 + C.pitch * 0.4 * (1 - fly);
  const low = v.low + 0.14 * run * (1 - fly) + 0.3 * push * (1 - fly) + 0.3 * brake;
  const hum = fly * (0.006 * sin(t * 9.1) + 0.004 * sin(t * 13.7));
  b.position.x += (-C.roll * 0.4 * (1 - fly) - b.position.x) * soon(dt, 18);
  b.position.y += ((BEETLE.body[1] - low * 4.4 + max(0, -v.pitch) * 9 + 1.1 * fly) * U + C.rise * 0.6 * (1 - 0.7 * fly) + C.breath * 0.006 + hum - b.position.y) * soon(dt, 18);
  b.position.z += (v.dig * scrape * 0.02 - 0.05 * brake - b.position.z) * soon(dt, 12);
  ease(b, pitch, C.yaw0 * 0.5 * (1 - fly), C.roll * 0.7 * (1 - 0.7 * fly) - turning * (0.1 + 0.12 * fly), soon(dt, 16));
  const sway = spring(B.sway, clamp(r.turn * 0.1, -0.28, 0.28) * pace, 60, 9, dt);
  // What its rider sits on turns as little as it can.
  ease(p.chest, v.neck - C.pitch * 0.3 * (1 - fly) + C.breath * 0.008 + 0.05 * fly + 0.06 * brake, sway * 0.5 - C.yaw0 * 0.4 * (1 - fly), 0, quick);
  B.yaw += (C.yaw * 0.8 * calm - B.yaw) * soon(dt, 8);
  const nod = v.nod + C.nod * 0.6 * calm - pitch * 0.5 + 0.1 * fly - 0.1 * brake - 0.1 - 0.05 * C.high * C.still * calm;
  ease(p.head, nod, v.yaw + B.yaw + sway * 1.1 + v.dig * 0.1 * sin(t * 2.1), C.tilt * 0.7 * calm + v.tilt - v.dig * 0.06 * sin(t * 2.1), quick);
  p.belly.scale.set(1 + C.breath * 0.012, 1 + C.breath * 0.02, 1 + C.breath * 0.014);
  ease(p.belly, C.breath * 0.012 - v.pitch * 0.4 + 0.12 * brake + 0.02 * fly * sin(t * 9.1 - 1), -sway * 0.6, 0, quick);

  /* The wing cases and the wings under them. */
  const wants = max(v.open, 0.74 * fly, 0.98 * brake, 0.3 * push, 0.012 + C.breath * 0.012 + 0.03 * pace * run);
  B.open += (wants - B.open) * soon(dt, wants > B.open ? 13 : 8);
  const drawn = max(v.buzz > 0.02 ? 1 : 0, fly > 0.25 ? 1 : 0) * ramp(0.22, 0.46, B.open);
  B.spread += (drawn - B.spread) * soon(dt, drawn > B.spread ? 14 : 10);
  const buzz = max(v.buzz, fly * (0.62 + 0.24 * push + 0.1 * sin(t * 3.1)));
  B.tusk = lerp(B.tusk, v.tusk + 0.04 * (1 + sin(t * 0.9)) * calm + 0.1 * fly + 0.14 * brake, soon(dt, 26));
  carry(m.model, { open: B.open, spread: B.spread, flap: sin(t * 88) * buzz, tusk: B.tusk, buzz });
  p.fire.color.setScalar(0.86 + 0.14 * sin(t * 1.7 + m.lookPhase * 6) + 0.4 * buzz);

  /* Its feelers go before it, each to its own time, and stream back as it runs. */
  p.feelers.forEach((f, i) => {
    const mine = f.side;
    const by = mine > 0 ? v.clean : 0;
    const wave = sin(t * (1.3 + v.smell * 2.2 + 1.2 * pace) + i * 2.1);
    const back = max(0.75 * fly, brake * 0.4);
    const up = spring(B.tip[i], -0.1 * wave - v.smell * 0.2 + back * 0.1 + by * (0.5 + 0.18 * scrape), 90, 10, dt);
    const out = spring(B.tip[i + 2], -mine * (0.16 * wave * (1 - by) + v.smell * 0.1 - 0.2 * by) + mine * back * 0.8, 80, 12, dt);
    ease(f, up, out, 0, 1);
    const fan = p.fans[i];
    const spread = clamp(0.66 + 0.5 * v.smell + 0.14 * wave - back * 0.4 - by * 0.4, 0.2, 1.25);
    fan.scale.y += (spread - fan.scale.y) * soon(dt, 9);
    fan.rotation.x = 0.2 * sin(t * 2.3 + i) * (1 - back);
  });

  /* Its legs. Cleaning, the left foreleg is drawn down over the feeler; digging, the shovels go turn and turn about; rearing, they paw the air. */
  const o = m.obj;
  const k = o.scale.y;
  const face = o.rotation.y;
  W.legs.forEach((L, i) => {
    let [x, y, z] = [0, 0, 0];
    L.held = 0;
    if (i < 2) {
      const side = i ? -1 : 1;
      if (v.up > 0.02) {
        L.held = ramp(0.06, 0.4, v.up);
        const paw = sin(t * 7 + i * Math.PI);
        [x, y, z] = [-side * 0.1 * v.up, (0.5 + 0.09 * paw) * v.up, (0.22 + 0.08 * cos(t * 7 + i * Math.PI)) * v.up];
      } else if (i === 0 && v.clean > 0.02) {
        L.held = ramp(0.1, 0.4, v.clean);
        [x, y, z] = [-0.2 * v.clean, (0.5 + 0.12 * scrape) * v.clean, (0.3 + 0.12 * scrape) * v.clean];
      } else if (v.dig > 0.02) {
        L.held = ramp(0.1, 0.5, v.dig);
        [x, y, z] = [-L.rest.x * 0.24 * v.dig, max(0, side * cos(t * 5.2)) * 0.13 * v.dig, (0.04 + (i ? -scrape : scrape) * 0.17) * v.dig];
      }
    }
    let to = null;
    if (L.set && !L.held) {
      const [dx, dz] = [(L.x - o.position.x) / k, (L.z - o.position.z) / k];
      to = [dx * cos(face) - dz * sin(face), dx * sin(face) + dz * cos(face)];
    }
    plant(m.model, i, x, y, z, to);
  });

  /* The lamps hang plumb, and swing; so do the irons when nobody has a foot in them. */
  const lean = p.chest.rotation.x + b.rotation.x;
  lamps.forEach((g, i) => {
    const [fore, side] = B.lamp[i];
    const sx = spring(fore, clamp(r.acc * 0.7 + 0.5 * fast + pace * sin(2 * a + i) * 0.16, -0.8, 0.8), 46, 2.6 + 3 * fast, dt);
    const sz = spring(side, clamp(turning * 0.5 + pace * sin(a + i * 1.3) * 0.14, -0.6, 0.6), 46, 2.6 + 3 * fast, dt);
    g.rotation.set(sx - lean, 0, sz - b.rotation.z);
  });
  const swing = r.ridden ? 0 : spring(B.iron, clamp(r.acc * 0.5 + pace * sin(2 * a) * 0.1, -0.5, 0.5), 60, 4, dt);
  irons.forEach((g) => g.rotation.set(swing - lean, 0, 0));
  return 0;
}
