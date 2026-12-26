import * as THREE from 'three';
import { LAVA_BUDGE, lavaBudgeForm } from './lavaBudgeForm.js';
import { buildDragon, litFrom } from './dragonBody.js';
import { BLOWS, HOW, STAND, WAYS } from './dragonMoves.js';
import { dragonStroke } from './dragonBlow.js';
import { blowTime } from './blow.js';
import { monsterEvents } from './monsterDice.js';
import { mouthOf } from './volcanumAI.js';

/**
 * The Lava Budge Dragon of Cinderfall and the Durnhal Deeps: its pieces are carved in src/entities/lavaBudgeForm.js and
 * hung together in src/entities/dragonBody.js; here is what is its own in how it moves (src/entities/dragonMoves.js). It
 * is half grown and all temper: it goes low, with its horns ahead of it, throws the whole of itself into everything it
 * does, and smokes from three chimneys, harder the angrier it is.
 */
const { sin, cos, max, min, floor, PI } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const U = 0.05;
/** The way its fire goes, from its belly to its jaws. */
const FLUE = ['haunch', 'chest', 'neck0', 'neck1', 'neck2', 'neck3', 'neck4', 'head', 'jaw'];
const FIRE = [0xfff0b0, 0xffb03a, 0xff6a14, 0xd8340a];

const _v = new THREE.Vector3();
/** Where the smoke comes out of it, in the world: chimney 0 and 1 behind its shoulders, 2 over its hips. */
export function ventOf(m, i) {
  const { parts: p, kin: { frame } } = m.model;
  const [[x, y, z]] = frame.vents[i < 2 ? 0 : 1];
  const o = i < 2 ? frame.at.chest : [0, 0, 0];
  return (i < 2 ? p.chest : p.bodyG).localToWorld(_v.set((i ? x : -x) - o[0], y - o[1] + 0.6, z - o[2]).multiplyScalar(U));
}
/** All three at once: `hard` 0 to 1. */
function blast(m, hard = 1) {
  const g = m.game;
  for (let i = 0; i < 3; i++) {
    const { x, y, z } = ventOf(m, i);
    g?.vfx?.plume?.(x, y, z, { color: [0x2a201e, 0x453430, 0x6a3a20], count: 3 + 3 * hard, spread: 0.12, out: 0.5, up: 2.2 + hard, size: 0.4 + 0.2 * hard, life: 1.1, grow: 2.2, alpha: 0.5 });
    g?.fx?.burst?.(x, y, z, FIRE, 4 + 5 * hard, 2.4, 0.07, 0.5, -3);
  }
}

const HOT_WAYS = {
  ...WAYS,
  stand: { ...STAND, y: 0.2, up: 0.03, jaw: 0.08, fold: 0.84 },
  breath: 1.7, stride: 0.38, stay: [0.66, 0.52], trail: [-1, -1.1], lifts: 0.8, sway: 1.15, wince: 0.06, every: 5.2,
  // Low, its horns ahead of it and its wings half up like a cat's back.
  hunt: { y: 0.9, coil: -0.02, reach: 0.44, high: 0.62, fold: 0.05, beat: 0.5, rate: 6.4 },
  strokes: ['bite', 'lash', 'slam', 'spit'],
  blows: {
    ...BLOWS,
    // In under the chin with its horns, and the jaws shut on what they lift.
    bite: [
      { y: -2, lean: 0.14, chX: -0.1, coil: 0.62, reach: 0, up: 0.34, jaw: 0.4, fold: 0.05, high: 0.95, lift: 0.3, tail: 0.12 },
      { y: 0.1, lean: -0.08, chX: 0.06, coil: -0.4, reach: 0.86, up: -0.3, jaw: 0.02, fold: 0.4, high: 0.3, lift: -0.1, tail: 0.02 },
    ],
    // Round on its feet with that torch of a tail.
    lash: [
      { y: -1.2, lean: 0.05, chY: -0.3, coil: 0.42, nY: -0.6, up: -0.05, jaw: 0.4, fold: 0.3, high: 0.62, lift: 0.14, tail: 0.12 },
      { y: -1, lean: 0.06, coil: 0, reach: 0.32, jaw: 0.66, fold: 0.18, high: 0.1, lift: 0.12, tail: 0.05 },
    ],
    slam: [
      { y: 1.1, lean: -0.82, chX: -0.1, coil: 0.3, up: -0.24, jaw: 0.72, fold: 0, high: 0.75, lift: 0.52, tail: 0.21, fore: 1, fy: -6.6, fz: 4.8 },
      { y: -2.2, lean: 0.14, chX: 0.06, coil: -0.1, reach: 0.5, up: -0.2, jaw: 0.76, fold: 0.04, high: 0, lift: -0.52, tail: 0.06, fore: 0, fy: -9.8, fz: 3.4 },
    ],
    // Its throat fills; then it coughs up what is in it, over its own forefeet.
    spit: [
      { y: 0.5, lean: -0.26, chX: -0.18, coil: 0.9, up: -0.34, jaw: 0.14, fold: 0, high: 0.95, lift: 0.36, tail: 0.13 },
      { y: -0.8, lean: 0.05, chX: 0.06, coil: -0.2, reach: 0.56, up: -0.2, jaw: 0.92, fold: 0.06, high: 0.3, lift: -0.24, tail: 0.04 },
    ],
  },
  how: { ...HOW, bite: { swing: 0.14, past: 0.14, hold: 0.2 }, lash: { ...HOW.lash, hold: 0.34 }, slam: { ...HOW.slam, swing: 0.18, hold: 0.34 }, spit: { swing: 0.13, past: 0.06, hold: 0.42, back: 0.4 } },
  // Its feet as it spins on them.
  spun: { fy: -9.4, fz: 0.4, hy: -9, hz: 1 },
  own: { bite: ['bite', 0.34], spit: ['spit', 0.75] }, fury: 1.3,
  /** Left alone. Each is [how long, the pose `u` seconds in]. */
  habits: [
    // It shakes itself from the horns to the tail, and the sparks fly.
    [1.9, (u) => {
      const k = sin(clamp((u - 0.2) / 1.5, 0, 1) * PI);
      return { y: -0.4, lean: 0.05, roll: sin(u * 25) * 0.13 * k, chZ: sin(u * 25 - 0.7) * 0.11 * k, tilt: sin(u * 25 + 0.9) * 0.5 * k, look: sin(u * 25 + 0.6) * 0.22 * k, up: 0.24, reach: 0.4, jaw: 0.2 * k, fold: 1 - 0.3 * k, lift: 0.12 * k, tail: 0.06 };
    }],
    // Nose to the ground, and a snort at what it finds there.
    [3.4, (u) => ({ y: -1.5, lean: 0.16, chX: 0.1, reach: 0.86, coil: -0.25, up: 0.5 - 0.3 * sin(clamp((u - 2.2) / 0.5, 0, 1) * PI), nY: sin(u * 1.7) * 0.7, look: sin(u * 1.7) * 0.2, jaw: 0.1 + 0.36 * sin(clamp((u - 2.2) / 0.4, 0, 1) * PI), tail: 0.07 })],
    // Up on its haunches with its wings out, letting off steam.
    [3.6, (u) => {
      const k = sin(clamp((u - 1) / 2, 0, 1) * PI);
      return { y: 0.5, lean: -0.2, chX: -0.1, coil: 0.55, up: -0.42 - 0.12 * k, jaw: 0.12 + 0.5 * k, fold: 0.1, high: 0.6, lift: 0.22 + 0.06 * sin(u * 9) * k, tail: 0.1 };
    }],
  ],
  /** First sight of a hunter: World 1 only says that it has given chase. */
  wakes(m, g) {
    m.roarT = 1.05;
    blast(m, 1);
    const P = g?.player?.pos;
    if (!P || Math.hypot(P.x - m.x, P.z - m.z) > 32) return;
    g.audio?.tone?.(118, 0.7, 'sawtooth', 0.12, -46);
    g.audio?.tone?.(236, 0.45, 'square', 0.05, -110);
  },
  light(m, p, { gather, strain, t }) {
    // It smoulders: up and down as a coal does when the air moves over it, further along it a moment later.
    const coal = (late) => 0.5 + 0.5 * sin(t * 1.7 - late) * sin(t * 0.73 - late * 0.6);
    const roused = (m.enraged ? 0.2 + 0.08 * sin(t * 9) : 0) + (m.roarT > 0 ? 0.24 : 0) + strain * 0.16;
    p.mats[0].userData.glow.value = 0.2 + coal(0) * 0.12 + roused * 0.6;
    p.mats[1].userData.glow.value = 0.34 + coal(0.8) * 0.16 + roused * 0.5;
    p.hem.color.setScalar(min(1, 0.62 + coal(1.6) * 0.26 + roused));
    p.glowMats[0].color.setScalar(min(1, 0.68 + coal(1) * 0.2 + roused));
    // What it is about to bring up climbs it a bone at a time.
    p.flue.forEach((f, i) => f.color.setScalar(min(1, 0.62 + coal(i * 0.28) * 0.22 + roused + 0.5 * clamp(gather * (FLUE.length + 1) - i, 0, 1))));
  },
  out(p, flick, dim) {
    p.mats[0].userData.glow.value = 0.02 + 0.3 * flick * dim;
    p.mats[1].userData.glow.value = 0.03 + 0.36 * dim;
    // Its belly is the last of it to go cold.
    p.flue.forEach((f, i) => f.color.setScalar(0.07 + 0.9 * flick * clamp(dim * 2.2 - i * 0.15, 0, 1)));
    p.glowMats[0].color.setScalar(0.07 + 0.8 * flick * dim);
    p.hem.color.setScalar(0.06 + 0.8 * dim);
  },
  /** Smoke from its chimneys, sparks off its back, and what it coughs up. */
  seen(m, { gather }) {
    const g = m.game;
    if (!g?.fx?.emit) return;
    const hot = m.enraged ? 1 : m.state === 'idle' || m.state === 'wander' ? 0 : 0.5;
    const habit = m.drake?.habit;
    const steam = habit?.i === 2 && habit.u > 1 && habit.u < 3 ? 1 : 0;
    for (const { R } of monsterEvents(m, 'smoke', 2.2 + hot * 3 + (gather > 0 ? 6 : 0) + steam * 9, true)) {
      const i = floor(R() * 3);
      const { x, y, z } = ventOf(m, i);
      const away = R();
      g.vfx?.plume?.(x, y, z, { color: hot ? 0x3a2a26 : 0x574c49, count: 1, spread: 0.05, out: 0.25, up: 1.3 + hot + steam, size: 0.3 + 0.12 * hot + 0.1 * steam, life: 1.3 + away * 0.6, grow: 2.4, alpha: 0.4 });
      if (R() < 0.35 + hot * 0.4) g.fx.emit(x, y, z, (R() - 0.5) * 0.8, 1.7 + R() * 1.4, (R() - 0.5) * 0.8, FIRE[1 + floor(R() * 3)], 0.06, 0.7 + R() * 0.4, 0.9);
    }
    const [s, c] = [sin(m.yaw), cos(m.yaw)];
    // Shaken off it.
    const shaking = habit?.i === 0 && habit.u > 0.35 && habit.u < 1.6;
    for (const { R } of monsterEvents(m, 'shaken', 46, shaking)) {
      const [side, along] = [R() < 0.5 ? -1 : 1, (R() - 0.5) * 2.4];
      g.fx.emit(m.x + c * side * 0.4 + s * along, m.y + 0.9 + R() * 0.7, m.z - s * side * 0.4 + c * along, c * side * (1.5 + R() * 2), 0.8 + R() * 1.6, -s * side * (1.5 + R() * 2), R() < 0.3 ? 0x2a1a18 : FIRE[floor(R() * 4)], 0.07, 0.5 + R() * 0.3, 5);
    }
    // The snort.
    const snort = habit?.i === 1 && habit.u > 2.25 && habit.u < 2.6;
    // Drool, that hisses where it falls.
    const drool = m.model.parts.jaw.rotation.x > 0.22 ? 3.4 : 0.7;
    if (hot || snort) for (const { R } of monsterEvents(m, 'drool', snort ? 40 : drool, true)) {
      const { x, y, z } = mouthOf(m, 11 + R() * 3);
      g.fx.emit(x, y - 0.12, z, s * (snort ? 2.4 : 0.2) + (R() - 0.5) * 0.6, snort ? -0.4 : 0, c * (snort ? 2.4 : 0.2) + (R() - 0.5) * 0.6, FIRE[floor(R() * 4)], 0.07, 0.6, 6);
    }
    const kind = dragonStroke(m) || (m.drake?.own === 'spit' ? 'spit' : null);
    const at = kind === 'spit' ? blowTime(m) : -9;
    if (gather > 0) {
      const { x, y, z } = mouthOf(m, 10);
      g.vfx?.glowNow?.(x, y, z, 0xff6a12, 0.4 + gather * 1.7, 0.85);
    }
    // A gout of it, out over its own feet and no further than World 1 has it reach.
    for (const { R } of monsterEvents(m, 'gout', 150, at > -0.05 && at < 0.3)) {
      const { x, y, z } = mouthOf(m, 13);
      const [a, v] = [m.yaw + (R() - 0.5) * 0.7, 3.4 + R() * 3.6];
      const r = R();
      g.fx.emit(x, y - 0.05, z, sin(a) * v, 0.3 - R() * 1.7, cos(a) * v, r > 0.92 ? 0x2a1612 : FIRE[floor(r * 4.3)], 0.1 + R() * 0.13, 0.26 + R() * 0.2, 2.6);
    }
  },
  /** What the ground feels of a blow, once, as it lands (src/entities/dragonBlow.js). */
  landed(m, kind) {
    const g = m.game;
    const [s, c] = [sin(m.yaw), cos(m.yaw)];
    if (kind === 'slam') {
      g.fx?.burst?.(m.x + s * 1.9, m.y + 0.15, m.z + c * 1.9, FIRE, 18, 4.4, 0.1, 0.6);
      blast(m, 0.8);
    } else if (kind === 'spit') {
      g.vfx?.scorch?.(m.x + s * 2.6, m.z + c * 2.6, 0.9, 0x1a0a04, 0.5, 4);
      g.vfx?.glow?.(m.x + s * 2, m.y + 0.8, m.z + c * 2, 0xff6a14, 2.6, 0.32, { grow: 0.6 });
      g.audio?.tone?.(150, 0.35, 'sawtooth', 0.08, -90);
    }
  },
  tread(m, F, run) {
    const fx = m.game?.fx;
    fx?.dust?.(F.x, F.y + 0.04, F.z, 1, 0.5 + run * 0.3);
    if (run > 0.3) fx?.dust?.(F.x, F.y + 0.05, F.z, 1, 0.5, 0xff6a12);
  },
};

export function buildLavaBudgeDragon() {
  const ember = (from, glow, opts) => litFrom('r', 'b', from, glow, opts);
  return buildDragon({
    form: lavaBudgeForm(), frame: LAVA_BUDGE, ways: HOT_WAYS, flue: FLUE, hem: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }),
    hide: ember([0.3, 0.8], 0.24), sail: ember([0.08, 0.4], 0.36, { side: THREE.DoubleSide }),
  });
}
