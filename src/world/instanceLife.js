import * as THREE from 'three';
import { VoxelModel, RNG, hash3, mix } from '../engine/voxel.js';
import { bundle, cyl, blob, J, buildCrystal, buildRock, buildMushroom, buildOrcBones, buildPot } from './models.js';
import { worldSeconds, CLOUD_WRAP_S } from './worldClock.js';
import { buildSculptedRock } from './rockSculpt.js';

/*
 * The life of the instances: what makes a den feel lived in, besides its own build. Every den gets, in its own
 * theme, stalagmites, crystals, coral or reeds along the foot of its walls; a scatter of small things (bones,
 * pebbles, mushrooms, candles) a step or two in from them; the boss's hoard heaped against the wall nearest
 * its lair; and the air itself moving: embers rising over lava, snow falling on ice, spores and motes drifting.
 *
 * Everything here is worked out from the den's own map and a fixed seed, and the air moves on the shared world
 * clock (worldSeconds), so every hunter in World 1 sees the same stalagmite in the same place and the same
 * ember at the same height. None of it collides: the walls and props a den was built with still decide where a
 * hunter can walk, and nothing here is placed on the open floor a hunter crosses or in a boss's arena.
 *
 * A den's layer is built the first time it is shown (den.prepare), so no den costs anything until someone goes in.
 */

/** Where a den's decor may not go, in metres: around the arrival point, the way out and the boss's floor. */
export const CLEAR = { spawn: 5, gate: 7, nest: 8 };
const WALL_CAP = 260;
const CLUTTER_CAP = 110;
const HOARD_CAP = 6;
const MOTE_CAP = 900;

/** Particle styles: how the air moves. */
const RISE = 0;
const FALL = 1;
const DRIFT = 2;

/**
 * Each den's look. `wall` is what grows along the foot of its walls, `clutter` what lies a step or two in,
 * `hoard` whether its boss keeps treasure, `motes` its air (size in metres), `life` the creatures that move in it ([kind, count]), `sigil` the rune
 * ring round the boss's floor. Keys are den kinds (den.kind).
 */
export const INSTANCE_THEMES = {
  darksycle: {
    life: [['bat', 14]], sigil: { r: 2.4, color: 0xb86bff },
    rock: [0x221d2c, 0x5e4f74],
    wall: ['stalag', 'stalag', 'crystal:0xb86bff', 'crystal:0x7f4dff', 'pebbles'],
    clutter: ['pebbles', 'bones', 'mush:purple', 'mush:glow'],
    wallRate: 0.34, clutterRate: 0.05, hoard: true,
    motes: { style: DRIFT, color: 0xc690ff, density: 0.5, size: 0.11, span: 3.2, speed: 0.35, additive: true },
  },
  volcano: {
    sigil: { r: 3.4, color: 0xff7a2a },
    rock: [0x1c1514, 0x4a302a],
    // The den lays its own lava, glass and hoards (volcanoDen.js): only loose rock is added here.
    wall: ['stalag', 'rock', 'stalag', 'pebbles'],
    clutter: ['pebbles'],
    wallRate: 0.08, clutterRate: 0.01, hoard: false,
    motes: { style: RISE, color: 0xff8c3a, density: 0.35, size: 0.08, span: 7, speed: 0.55, additive: true },
  },
  ice: {
    sigil: { r: 3.4, color: 0x9fe8ff },
    rock: [0x6f8fae, 0xdff4ff],
    wall: ['crystal:0x9fe8ff', 'stalag', 'crystal:0xd4f6ff', 'stalag'],
    clutter: ['pebbles', 'crystal:0xbff0ff', 'bones'],
    wallRate: 0.24, clutterRate: 0.03, hoard: true,
    motes: { style: FALL, color: 0xf4fbff, density: 0.45, size: 0.1, span: 9, speed: 0.32, additive: false },
  },
  budge: {
    life: [['gull', 5]], sigil: { r: 3.4, color: 0xffd27a },
    rock: [0x5a4a3e, 0xa08870],
    // The nest grows its own grass, bones and eggs (budgeNest.js): only loose rock is added here.
    wall: ['rock', 'pebbles'],
    clutter: ['pebbles'],
    wallRate: 0.06, clutterRate: 0.01, hoard: false,
    motes: { style: DRIFT, color: 0xfff1d8, density: 0.25, size: 0.11, span: 4, speed: 0.5, additive: true },
  },
  tide: {
    life: [['jelly', 22], ['fish', 5]], waterY: 0.6, sigil: { r: 7.6, color: 0x4fe8d8 },
    // The grotto grows its own reefs (tideDen.js): only what the tide drops along the stones is added here.
    rock: [0x1d3a44, 0x4f8a94],
    wall: ['shells', 'pebbles', 'shells', 'crystal:0x4fe8d8'],
    clutter: ['shells', 'pebbles'],
    wallRate: 0.2, clutterRate: 0.03, hoard: true, offset: 0.55,
    motes: { style: RISE, color: 0x8ff6ff, density: 0.3, size: 0.07, span: 5, speed: 0.28, additive: true },
  },
  varkarn: {
    life: [['bat', 7]], sigil: { r: 3.4, color: 0xffa04a },
    rock: [0x7e4320, 0xd09356],
    wall: ['stalag', 'stalag', 'bones', 'crystal:0xffa04a'],
    clutter: ['pebbles', 'bones', 'urn'],
    wallRate: 0.24, clutterRate: 0.04, hoard: true,
    motes: { style: DRIFT, color: 0xffd9a8, density: 0.3, size: 0.11, span: 3.5, speed: 0.3, additive: true },
  },
  morrowgaunt: {
    life: [['bat', 9]], sigil: { r: 3.4, color: 0x9dffb0 },
    rock: [0x2c3530, 0x6f8274],
    wall: ['candles', 'bones', 'candles', 'pebbles'],
    clutter: ['bones', 'candles', 'urn', 'pebbles'],
    wallRate: 0.26, clutterRate: 0.045, hoard: true,
    motes: { style: DRIFT, color: 0x9dffb0, density: 0.35, size: 0.1, span: 3, speed: 0.25, additive: true },
  },
  bellwarden: {
    life: [['bat', 6]], sigil: { r: 3.4, color: 0x5fd8ff },
    rock: [0x203038, 0x5f7c84],
    wall: ['candles', 'shells', 'candles', 'crystal:0x5fd8ff'],
    clutter: ['candles', 'shells', 'pebbles'],
    wallRate: 0.24, clutterRate: 0.04, hoard: true,
    motes: { style: RISE, color: 0x9fe4ff, density: 0.3, size: 0.07, span: 5, speed: 0.25, additive: true },
  },
  velthra: {
    sigil: { r: 3.4, color: 0xc8ff7a },
    rock: [0x2c3a24, 0x6c8a4a],
    wall: ['mush:glow', 'mush:purple', 'mush:red', 'rock', 'stalag'],
    clutter: ['mush:glow', 'mush:brown', 'pebbles'],
    wallRate: 0.28, clutterRate: 0.05, hoard: true,
    motes: { style: DRIFT, color: 0xc8ff7a, density: 0.45, size: 0.11, span: 3.5, speed: 0.3, additive: true },
  },
  skyrend: {
    life: [['gull', 7]], sigil: { r: 3.4, color: 0x8fd8ff },
    rock: [0x3c4250, 0x9aa4b8],
    wall: ['rock', 'crystal:0x8fd8ff', 'stalag'],
    clutter: ['pebbles', 'bones'],
    wallRate: 0.14, clutterRate: 0.02, hoard: true,
    motes: { style: DRIFT, color: 0xbfe9ff, density: 0.3, size: 0.11, span: 5, speed: 0.6, additive: true },
  },
  quagmaw: {
    sigil: { r: 3.4, color: 0xeaff6a },
    // The fen is already heavy with reeds and water: a lighter hand here.
    rock: [0x2e3424, 0x6a7350],
    wall: ['mush:brown', 'mush:glow', 'rock'],
    clutter: ['mush:glow', 'pebbles'],
    wallRate: 0.08, clutterRate: 0.015, hoard: true,
    motes: { style: DRIFT, color: 0xeaff6a, density: 0.3, size: 0.11, span: 3, speed: 0.35, additive: true },
  },
  grimthresh: {
    life: [['bat', 7]], sigil: { r: 3.4, color: 0xffb347 },
    rock: [0x34281e, 0x7a6248],
    wall: ['stalag', 'bones', 'candles', 'stalag'],
    clutter: ['bones', 'pebbles', 'urn'],
    wallRate: 0.22, clutterRate: 0.04, hoard: true,
    motes: { style: FALL, color: 0xb9aea2, density: 0.35, size: 0.08, span: 7, speed: 0.22, additive: false },
  },
  sobekar: {
    sigil: { r: 3.4, color: 0x7ae8c8 },
    // The basin is already thick with fern, bone and water: a lighter hand here.
    rock: [0x4a4034, 0x9a8a6a],
    wall: ['mush:brown', 'rock', 'bones'],
    clutter: ['bones', 'pebbles'],
    wallRate: 0.07, clutterRate: 0.012, hoard: true,
    motes: { style: DRIFT, color: 0xd8ffb0, density: 0.25, size: 0.1, span: 4, speed: 0.3, additive: true },
  },
  piratecove: {
    life: [['bat', 8]], sigil: { r: 3.4, color: 0xffc040 },
    // The camps, the wreck and the gold are the cove's own: only the rock's edge is dressed here.
    rock: [0x1e2228, 0x566068],
    wall: ['stalag', 'coral', 'stalag', 'crystal:0x46d8c0'],
    clutter: ['shells', 'pebbles', 'bones'],
    wallRate: 0.2, clutterRate: 0.03, hoard: false,
    motes: { style: DRIFT, color: 0xffd98a, density: 0.2, size: 0.09, span: 4, speed: 0.25, additive: true },
  },
  sunlesscourt: {
    sigil: { r: 3.4, color: 0xb06aff },
    // The columns, the wells and the throne are the Court's own: only the foot of its walls is dressed here.
    rock: [0x16141f, 0x4a4660],
    wall: ['crystal:0xb06aff', 'stalag', 'crystal:0x6a4ad8', 'candles'],
    clutter: ['pebbles', 'candles'],
    wallRate: 0.14, clutterRate: 0.012, hoard: false,
    motes: { style: RISE, color: 0xc9a2ff, density: 0.22, size: 0.08, span: 6, speed: 0.2, additive: true },
  },
  dawnthrone: {
    sigil: { r: 3.4, color: 0xffe2a0 },
    // A hall in use, swept and polished: its columns, banners and pools are its own, so nothing lies about in it.
    rock: [0x9aa0ac, 0xe4e6ea],
    wall: ['candles'],
    clutter: ['candles'],
    wallRate: 0.03, clutterRate: 0, hoard: false,
    motes: { style: DRIFT, color: 0xffe9b0, density: 0.2, size: 0.07, span: 6, speed: 0.18, additive: true },
  },
  hellthrone: {
    sigil: { r: 3.4, color: 0xff5a1a },
    // The lava, the chains and the skulls are the fortress's own: bones lie along the foot of its walls.
    rock: [0x16121a, 0x4a3c44],
    wall: ['bones', 'candles', 'rock'],
    clutter: ['bones', 'pebbles'],
    wallRate: 0.07, clutterRate: 0.008, hoard: false,
    motes: { style: RISE, color: 0xff8a3a, density: 0.26, size: 0.08, span: 6, speed: 0.4, additive: true },
  },
  blackdelve: {
    life: [['bat', 10]], sigil: { r: 3.4, color: 0xff7a1a },
    // The pillars, the forges and the throne are the delve's own: only the foot of its walls is dressed here.
    rock: [0x1c1a20, 0x504c58],
    wall: ['stalag', 'candles', 'bones', 'rock'],
    clutter: ['pebbles', 'bones'],
    wallRate: 0.1, clutterRate: 0.012, hoard: false,
    motes: { style: RISE, color: 0xffb060, density: 0.2, size: 0.07, span: 6, speed: 0.35, additive: true },
  },
  titanfold: {
    life: [['bat', 12]], sigil: { r: 3.4, color: 0xffc83a },
    // The pens, the racks and the King's hearth are the Fold's own: only the foot of its walls is dressed here.
    rock: [0x5c4e40, 0xa8947a],
    wall: ['stalag', 'bones', 'rock', 'pebbles'],
    clutter: ['pebbles', 'bones'],
    wallRate: 0.12, clutterRate: 0.014, hoard: false,
    motes: { style: DRIFT, color: 0xffe2b8, density: 0.12, size: 0.1, span: 4, speed: 0.25, additive: true },
  },
  emberdeep: {
    sigil: { r: 3.4, color: 0xff6a12 },
    // The columns, the vents and the crucible are the deep's own: only the foot of its walls is dressed here.
    rock: [0x2e2729, 0x776a6a],
    wall: ['stalag', 'rock', 'stalag', 'pebbles'],
    clutter: ['pebbles'],
    wallRate: 0.1, clutterRate: 0.01, hoard: false,
    motes: { style: RISE, color: 0xff9a40, density: 0.3, size: 0.08, span: 6, speed: 0.5, additive: true },
  },
  hellmaw: {
    life: [['bat', 8]], sigil: { r: 3.4, color: 0xff2a3c },
    // The horn, the cells and the throne are the Hellmaw's own: only the foot of its walls is dressed here.
    rock: [0x2a1a1e, 0x6e5050],
    wall: ['bones', 'rock', 'pebbles'],
    clutter: ['pebbles', 'bones'],
    wallRate: 0.08, clutterRate: 0.012, hoard: false,
    motes: { style: RISE, color: 0xff5a4a, density: 0.3, size: 0.08, span: 6, speed: 0.45, additive: true },
  },
  riddletomb: {
    sigil: { r: 3.4, color: 0xffc84a },
    // The pillars, the kings and the dais are the tomb's own: only the foot of its walls is dressed here.
    rock: [0x8a6a42, 0xd0aa70],
    wall: ['pebbles', 'urn'],
    clutter: ['pebbles', 'urn'],
    wallRate: 0.05, clutterRate: 0.008, hoard: false,
    motes: { style: DRIFT, color: 0xffe6b0, density: 0.24, size: 0.08, span: 5, speed: 0.18, additive: true },
  },
  orrery: {
    sigil: { r: 3.4, color: 0xffd27a },
    // The wheels, the glass and the Engine are the Orrery's own: only the foot of its walls is dressed here.
    rock: [0x3a4260, 0x8a92b0],
    wall: ['pebbles', 'rock'],
    clutter: ['pebbles'],
    wallRate: 0.03, clutterRate: 0.004, hoard: false,
    motes: { style: DRIFT, color: 0xffe9b0, density: 0.3, size: 0.07, span: 6, speed: 0.2, additive: true },
  },
  sangrave: {
    life: [['bat', 14]], sigil: { r: 3.4, color: 0xff3048 },
    // The hedges, the tables and the bells are the castle's own: only the foot of its walls is dressed here.
    rock: [0x2a262c, 0x665c62],
    wall: ['candles', 'bones', 'pebbles', 'candles'],
    clutter: ['pebbles', 'bones'],
    wallRate: 0.07, clutterRate: 0.006, hoard: false,
    motes: { style: DRIFT, color: 0xffc8b0, density: 0.22, size: 0.07, span: 5, speed: 0.16, additive: true },
  },
  hollowmere: {
    life: [['bat', 18]], sigil: { r: 3.4, color: 0xff3a44 },
    // Everything on its floors is the castle's own: only the foot of its walls is dressed here.
    rock: [0x363b46, 0x7c8492],
    wall: ['candles', 'bones', 'pebbles'],
    clutter: ['pebbles', 'bones'],
    wallRate: 0.04, clutterRate: 0.005, hoard: false,
    motes: { style: DRIFT, color: 0xffd8a8, density: 0.12, size: 0.07, span: 6, speed: 0.16, additive: true },
  },
  loomdeep: {
    life: [['bat', 12]], sigil: { r: 3.4, color: 0xc8a8ff },
    // Everything on its floors is the deep's own: only the foot of its walls is dressed here.
    rock: [0x2e2840, 0x6c6488],
    wall: ['bones', 'rock', 'pebbles'],
    clutter: ['pebbles', 'bones'],
    wallRate: 0.05, clutterRate: 0.005, hoard: false,
    motes: { style: DRIFT, color: 0xd8c8ff, density: 0.2, size: 0.07, span: 6, speed: 0.14, additive: true },
  },
  deeps: {
    life: [['bat', 16]],
    rock: [0x2a2a30, 0x6c6c78],
    wall: ['stalag', 'stalag', 'crystal:0x6fb8ff', 'pebbles'],
    clutter: ['pebbles', 'bones'],
    wallRate: 0.12, clutterRate: 0.012, hoard: false,
    motes: { style: DRIFT, color: 0xffe2b8, density: 0.08, size: 0.11, span: 3.5, speed: 0.25, additive: true },
  },
  sewers: {
    life: [['bat', 10]],
    rock: [0x262c22, 0x5c6a4a],
    wall: ['stalag', 'mush:glow', 'mush:brown', 'pebbles'],
    clutter: ['pebbles', 'bones', 'urn'],
    wallRate: 0.12, clutterRate: 0.012, hoard: false,
    motes: { style: DRIFT, color: 0xb2f08a, density: 0.08, size: 0.11, span: 3, speed: 0.25, additive: true },
  },
  deepmine: {
    life: [['bat', 12]],
    rock: [0x30261e, 0x7a6450],
    wall: ['stalag', 'stalag', 'crystal:0xffc24a', 'crystal:0x6fe0a0'],
    clutter: ['pebbles', 'urn'],
    wallRate: 0.12, clutterRate: 0.012, hoard: false,
    motes: { style: DRIFT, color: 0xffcf8a, density: 0.08, size: 0.11, span: 3.5, speed: 0.25, additive: true },
  },
  // Castle Falenstine and the charter boat keep their own furnishings: only their air moves.
  falenstine: {
    motes: { style: DRIFT, color: 0xffe6a8, density: 0.12, size: 0.11, span: 3, speed: 0.2, additive: true },
  },
  charter: {
    life: [['gull', 5], ['fish', 8]], waterY: 0.28,
    motes: { style: DRIFT, color: 0xffffff, density: 0.9, size: 0.11, span: 2.5, speed: 0.7, additive: true },
  },
};

/* ------------------------------------------------------------------ */
/* Models                                                              */
/* ------------------------------------------------------------------ */

/** A stone spire, sometimes with a smaller one or two at its foot, shading from `lo` at the base to `hi` at the tip. */
export function buildStalagmite(seed, lo, hi) {
  const rng = new RNG(seed * 7 + 3);
  const M = new VoxelModel(12, 26, 12);
  const spires = rng.int(1, 3);
  for (let s = 0; s < spires; s++) {
    const cx = 6 + (s ? rng.range(-3, 3) : 0);
    const cz = 6 + (s ? rng.range(-3, 3) : 0);
    const h = s ? rng.int(7, 13) : rng.int(15, 25);
    const r0 = s ? rng.range(1.3, 1.9) : rng.range(2.4, 3.3);
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const r = Math.max(0.55, r0 * Math.pow(1 - t, 0.85));
      cyl(M, cx, cz, y, y + 1, r, (x, yy, z) => J(mix(lo, hi, t * 0.75 + hash3(x >> 1, yy >> 2, z >> 1, seed) * 0.25), x, yy, z, seed, 0.05));
    }
  }
  return bundle([[M, 0.08, 6, 0, 6]]);
}

/** A low heap of gold coins with a few gems, for a boss's hoard. */
export function buildCoinHeap(seed) {
  const M = new VoxelModel(20, 9, 20);
  blob(M, 10, 0.5, 10, 8, 4.2, 8, (x, y, z) => {
    if (hash3(x, y, z, seed) > 0.94) return 0xfff3b8;
    return J(mix(0xb8801a, 0xffd23f, hash3(x, y, z, seed + 1)), x, y, z, seed, 0.05);
  }, seed, 0.55);
  const gems = [0xff3b5c, 0x3bd1ff, 0x5cff7a, 0xb86bff];
  const rng = new RNG(seed + 9);
  for (let i = 0; i < 5; i++) {
    const x = rng.int(5, 14);
    const z = rng.int(5, 14);
    let y = 8;
    while (y > 0 && !M.has(x, y - 1, z)) y--;
    M.set(x, y, z, gems[i % gems.length], true);
  }
  return bundle([[M, 0.09, 10, 0, 10]]);
}

/** A few loose stones. */
function buildPebbles(seed, lo, hi) {
  const M = new VoxelModel(16, 5, 16);
  const rng = new RNG(seed * 5 + 1);
  for (let i = 0; i < 5; i++) {
    const r = rng.range(1, 2.4);
    blob(M, rng.range(3, 13), 0.4, rng.range(3, 13), r, r * 0.7, r, (x, y, z) => J(mix(lo, hi, 0.3 + hash3(x, y, z, seed) * 0.5), x, y, z, seed, 0.06), seed + i, 0.4);
  }
  return bundle([[M, 0.07, 8, 0, 8]]);
}

/** Stubby candles of different heights, lit. */
function buildCandles(seed) {
  const M = new VoxelModel(10, 10, 10);
  const rng = new RNG(seed * 11 + 4);
  for (let i = 0; i < 4; i++) {
    const x = rng.int(1, 8);
    const z = rng.int(1, 8);
    const h = rng.int(2, 6);
    M.box(x, 0, z, x + 1, h, z + 1, (xx, y, zz) => J(0xeee4c8, xx, y, zz, seed, 0.04));
    M.set(x, h, z, i % 2 ? 0xffd27a : 0xffb347, true);
  }
  return bundle([[M, 0.07, 5, 0, 5]]);
}

/** A rock with glowing cracks: cooling lava, its black crust broken into blocks. */
export function buildMagmaRock(seed) {
  return buildSculptedRock({ seed, shape: ['slab', 'boulder', 'rubble'][Math.abs(seed | 0) % 3], w: 0.96, d: 0.96, h: 0.48, vox: 0.0625, look: 'magma' });
}

/** Branching coral, pink, orange or sea-green. */
function buildCoral(seed) {
  const M = new VoxelModel(12, 16, 12);
  const rng = new RNG(seed * 13 + 2);
  const base = [0xff6f91, 0xff9a4a, 0x4fd8b0][seed % 3];
  const tip = [0xffc0d0, 0xffd49a, 0xb8ffe8][seed % 3];
  for (let b = 0; b < 4; b++) {
    let x = 6;
    let z = 6;
    const h = rng.int(7, 14);
    for (let y = 0; y < h; y++) {
      if (y > 2 && rng.chance(0.35)) x += rng.int(-1, 1);
      if (y > 2 && rng.chance(0.35)) z += rng.int(-1, 1);
      M.set(x, y, z, mix(base, tip, y / h), y === h - 1);
    }
  }
  return bundle([[M, 0.08, 6, 0, 6]]);
}

/** Shells and a starfish on the sand. */
function buildShells(seed) {
  const M = new VoxelModel(14, 4, 14);
  const rng = new RNG(seed * 3 + 8);
  for (let i = 0; i < 4; i++) {
    const x = rng.int(2, 11);
    const z = rng.int(2, 11);
    const c = [0xf6e6d0, 0xffc8b0, 0xe8d8ff][i % 3];
    M.box(x, 0, z, x + 2, 1, z + 2, c);
    M.set(x, 1, z, mix(c, 0xffffff, 0.4));
  }
  const sx = rng.int(4, 9);
  const sz = rng.int(4, 9);
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) M.set(sx + dx, 0, sz + dz, 0xff7a4a);
  return bundle([[M, 0.07, 7, 0, 7]]);
}

/** A cave bat, wings spread along x, nose to +z, red eyes. */
function buildBat() {
  const M = new VoxelModel(15, 5, 8);
  const fur = (x, y, z) => J(0x2c2432, x, y, z, 5, 0.06);
  M.box(6, 1, 2, 9, 4, 6, fur);
  M.box(6, 2, 6, 9, 4, 7, fur);
  M.set(6, 4, 6, 0x2c2432);
  M.set(8, 4, 6, 0x2c2432);
  M.set(6, 3, 7, 0xff3b3b, true);
  M.set(8, 3, 7, 0xff3b3b, true);
  for (let i = 0; i < 6; i++) {
    const z0 = 2 + Math.floor(i / 2);
    const z1 = 6 - Math.floor(i / 3);
    for (const x of [5 - i, 9 + i]) for (let z = z0; z < z1; z++) M.set(x, 3, z, i === 5 ? 0x1a141e : J(0x463a4e, x, 3, z, 6, 0.05));
  }
  return bundle([[M, 0.05, 7.5, 0, 4]]);
}

/** A gull gliding, wings along x, beak to +z. */
function buildGull() {
  const M = new VoxelModel(21, 4, 10);
  M.box(9, 1, 1, 12, 3, 8, 0xf4f4f0);
  M.box(9, 2, 8, 12, 4, 9, 0xf4f4f0);
  M.set(10, 2, 9, 0xff9a2a);
  M.set(10, 3, 8, 0x202020);
  M.box(9, 1, 0, 12, 2, 1, 0xd8d8d8);
  for (let i = 0; i < 9; i++) {
    const c = i > 6 ? 0x2a2a2a : 0xb8bec4;
    for (const x of [8 - i, 12 + i]) for (let z = 3; z < 6 - (i > 5 ? 1 : 0); z++) M.set(x, 2, z, c);
  }
  return bundle([[M, 0.06, 10.5, 0, 5]]);
}

/** A glowing jellyfish: a soft dome and trailing threads. */
function buildJelly(seed) {
  const M = new VoxelModel(11, 10, 11);
  const [lo, hi] = [[0xff6fd8, 0xffc8f0], [0x4fe8d8, 0xc8fff6], [0x8f8bff, 0xd8d6ff]][seed % 3];
  blob(M, 5.5, 6, 5.5, 4.4, 3.2, 4.4, (x, y) => (y < 6 ? null : mix(lo, hi, (y - 6) / 3)), seed, 0.15, true);
  for (const [x, z] of [[3, 3], [7, 3], [5, 5], [3, 7], [7, 7], [5, 2], [5, 8]]) {
    const h = 2 + ((x * 7 + z * 3 + seed) % 3);
    for (let y = 6 - h; y < 6; y++) M.set(x + ((y + seed) % 2), y, z, mix(lo, 0x202040, 0.35), true);
  }
  return bundle([[M, 0.075, 5.5, 6, 5.5]]);
}

/** A silver fish, nose to +z. */
function buildFish() {
  const M = new VoxelModel(3, 3, 10);
  M.box(0, 0, 2, 3, 3, 8, (x, y, z) => (y === 2 ? 0x4a6f8f : J(0xc8d4dc, x, y, z, 2, 0.05)));
  M.box(1, 1, 8, 2, 2, 9, 0xc8d4dc);
  M.set(0, 2, 7, 0x101010);
  M.set(2, 2, 7, 0x101010);
  M.box(1, 0, 0, 2, 3, 2, 0x6a8fa8);
  return bundle([[M, 0.07, 1.5, 1.5, 5]]);
}

const CREATURES = { bat: () => [buildBat()], gull: () => [buildGull()], jelly: () => [buildJelly(0), buildJelly(1), buildJelly(2)], fish: () => [buildFish()] };

/** Model variants for one decor key, built once per den. */
function makeModels(key, theme, seed) {
  const [lo, hi] = theme.rock || [0x3a3a40, 0x8a8a94];
  const [name, arg] = key.split(':');
  const seeds = [seed, seed + 17, seed + 31];
  switch (name) {
    case 'stalag': return seeds.map((s) => buildStalagmite(s, lo, hi));
    case 'crystal': return seeds.slice(0, 2).map((s) => buildCrystal(s, Number(arg)));
    case 'rock': return seeds.slice(0, 2).map((s) => buildRock(s));
    case 'mush': return seeds.slice(0, 2).map((s) => buildMushroom(s, arg));
    case 'bones': return seeds.slice(0, 2).map((s) => buildOrcBones(s));
    case 'pebbles': return seeds.slice(0, 2).map((s) => buildPebbles(s, lo, hi));
    case 'candles': return seeds.slice(0, 2).map((s) => buildCandles(s));
    case 'magma': return seeds.slice(0, 2).map((s) => buildMagmaRock(s));
    case 'coral': return seeds.map((s, i) => buildCoral(s + i));
    case 'shells': return seeds.slice(0, 2).map((s) => buildShells(s));
    case 'urn': return [0, 1].map((k) => buildPot(seed + k, k));
    case 'coins': return seeds.slice(0, 2).map((s) => buildCoinHeap(s));
    default: return [];
  }
}

/* ------------------------------------------------------------------ */
/* Planning (pure: no THREE)                                           */
/* ------------------------------------------------------------------ */

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) % 100000;
}

/** The den's boss floor, if it has one: its nest, or the Grotto's platform. */
export function lairOf(den) {
  if (den.nest) return den.nest;
  if (den.lairFloor) return den.lairFloor;
  return null;
}

/**
 * Where everything goes in a den, worked out from its map alone: a list of { key, x, y, z, rot, scale } for the
 * decor and the cells the air is drawn over. Deterministic: the same den gives the same plan on every machine.
 * `blocked(x, z, pad)` says whether something solid already stands there (the den's own props).
 */
export function planInstance(den, theme, blocked = () => false) {
  const plan = { decor: [], air: [], life: [], sigil: null, glint: null };
  if (!den?.origin || !den.w || !den.d) return plan;
  const { x: OX, z: OZ } = den.origin;
  const W = Math.ceil(den.w);
  const D = Math.ceil(den.d);
  const seed = hashStr(den.kind || den.name || 'den');
  // Which cells are floor, and how far each floor cell is from the nearest wall (1 = against it, up to 4).
  const open = new Uint8Array(W * D);
  for (let j = 0; j < D; j++)
    for (let i = 0; i < W; i++) if (den.walkable(OX + i + 0.5, OZ + j + 0.5)) open[j * W + i] = 1;
  const dist = new Uint8Array(W * D);
  let frontier = [];
  for (let j = 0; j < D; j++)
    for (let i = 0; i < W; i++) {
      if (!open[j * W + i]) continue;
      for (const [di, dj] of STEPS) {
        const a = i + di;
        const b = j + dj;
        if (a < 0 || b < 0 || a >= W || b >= D || !open[b * W + a]) {
          dist[j * W + i] = 1;
          frontier.push(j * W + i);
          break;
        }
      }
    }
  for (let k = 2; k <= 4; k++) {
    const next = [];
    for (const c of frontier) {
      const i = c % W;
      const j = (c / W) | 0;
      for (const [di, dj] of STEPS) {
        const a = i + di;
        const b = j + dj;
        if (a < 0 || b < 0 || a >= W || b >= D) continue;
        const n = b * W + a;
        if (open[n] && !dist[n]) {
          dist[n] = k;
          next.push(n);
        }
      }
    }
    frontier = next;
  }

  const lair = lairOf(den);
  const away = (x, z, nestR) => {
    if (den.spawn && Math.hypot(x - den.spawn.x, z - den.spawn.z) < CLEAR.spawn) return false;
    if (Number.isFinite(den.exitZ) && Number.isFinite(den.gateX) && Math.hypot(x - den.gateX, z - den.exitZ) < CLEAR.gate) return false;
    if (nestR && lair && Math.hypot(x - lair.x, z - lair.z) < nestR) return false;
    // A den may keep the shared decor off part of itself (the deck of a wreck, say).
    if (den.noDecor?.(x, z)) return false;
    return true;
  };
  const pick = (list, h) => list[Math.floor(h * list.length) % list.length];

  const walls = [];
  const clutter = [];
  const air = [];
  for (let j = 0; j < D; j++)
    for (let i = 0; i < W; i++) {
      const c = j * W + i;
      if (!open[c]) continue;
      const cx = OX + i + 0.5;
      const cz = OZ + j + 0.5;
      air.push(c);
      const h = hash3(i, j, 7, seed);
      if (dist[c] === 1) {
        // Lean the piece toward the wall it stands against.
        let nx = 0;
        let nz = 0;
        for (const [di, dj] of STEPS) {
          const a = i + di;
          const b = j + dj;
          if (a < 0 || b < 0 || a >= W || b >= D || !open[b * W + a]) {
            nx += di;
            nz += dj;
          }
        }
        const len = Math.hypot(nx, nz) || 1;
        const off = theme.offset ?? 0.35;
        const x = cx + (nx / len) * off;
        const z = cz + (nz / len) * off;
        if (!away(x, z, 0) || blocked(x, z, 1.1)) continue;
        walls.push({ c, x, z, y: den.heightAt(cx, cz), h, nx: nx / len, nz: nz / len });
      } else if (dist[c] === 2 || dist[c] === 3) {
        const x = cx + (hash3(i, j, 3, seed) - 0.5) * 0.6;
        const z = cz + (hash3(i, j, 4, seed) - 0.5) * 0.6;
        if (!away(x, z, CLEAR.nest) || blocked(x, z, 0.9)) continue;
        clutter.push({ c, x, z, y: den.heightAt(cx, cz), h });
      }
    }

  const take = (list, rate, cap) =>
    list.filter((e) => e.h < rate).sort((a, b) => a.h - b.h).slice(0, cap);

  if (theme.wall) {
    // No two wall pieces in neighbouring cells.
    const used = new Set();
    for (const e of take(walls, theme.wallRate ?? 0.2, WALL_CAP * 2)) {
      const i = e.c % W;
      const j = (e.c / W) | 0;
      let near = false;
      for (let b = j - 1; b <= j + 1 && !near; b++) for (let a = i - 1; a <= i + 1; a++) if (used.has(b * W + a)) near = true;
      if (near) continue;
      used.add(e.c);
      const key = pick(theme.wall, hash3(i, j, 11, seed));
      plan.decor.push({ key, x: e.x, y: e.y, z: e.z, rot: hash3(i, j, 12, seed) * Math.PI * 2, scale: 0.75 + hash3(i, j, 13, seed) * 0.6, role: 'wall' });
      if (plan.decor.length >= WALL_CAP) break;
    }
  }
  if (theme.clutter) {
    for (const e of take(clutter, theme.clutterRate ?? 0.03, CLUTTER_CAP)) {
      const i = e.c % W;
      const j = (e.c / W) | 0;
      const key = pick(theme.clutter, hash3(i, j, 21, seed));
      plan.decor.push({ key, x: e.x, y: e.y, z: e.z, rot: hash3(i, j, 22, seed) * Math.PI * 2, scale: 0.5 + hash3(i, j, 23, seed) * 0.35, role: 'clutter' });
    }
  }
  if (theme.hoard && lair) {
    // The boss's hoard: heaped against the wall nearest its lair, never on its floor.
    const near = walls
      .map((e) => ({ ...e, r: Math.hypot(e.x - lair.x, e.z - lair.z) }))
      .filter((e) => e.r >= CLEAR.nest - 1)
      .sort((a, b) => a.r - b.r);
    const r0 = near.length ? near[0].r : 0;
    const spots = [];
    for (const e of near) {
      if (e.r > r0 + 8 || spots.length >= HOARD_CAP) break;
      if (spots.some((s) => Math.hypot(s.x - e.x, s.z - e.z) < 2.6)) continue;
      spots.push(e);
    }
    spots.forEach((e, k) => {
      const key = k === 1 ? 'chest' : k % 3 === 2 ? 'bones' : 'coins';
      // A chest faces out from its wall.
      const rot = key === 'chest' ? Math.atan2(-e.nx, -e.nz) : hash3(k, 5, 9, seed) * Math.PI * 2;
      plan.decor.push({ key, x: e.x - e.nx * 0.25, y: e.y, z: e.z - e.nz * 0.25, rot, scale: key === 'coins' ? 0.9 + hash3(k, 2, 2, seed) * 0.4 : 1, role: 'hoard' });
    });
  }

  if (theme.motes) {
    const n = Math.min(MOTE_CAP, Math.round(air.length * theme.motes.density));
    const rng = new RNG(seed + 99);
    for (let k = 0; k < n; k++) {
      const c = air[rng.int(0, air.length - 1)];
      const i = c % W;
      const j = (c / W) | 0;
      const x = OX + i + rng.next();
      const z = OZ + j + rng.next();
      plan.air.push({ x, z, y: den.heightAt(OX + i + 0.5, OZ + j + 0.5), phase: rng.next(), speed: 0.6 + rng.next() * 0.8, sway: 0.2 + rng.next() * 0.6, size: 0.6 + rng.next() * 0.8 });
    }
  }

  // The creatures: bats looping under the cave roof, gulls wheeling over open sky, jellyfish drifting in the
  // grotto's water and fish leaping round the charter boat. Each follows a fixed path on the world clock.
  plan.life = [];
  if (theme.life && air.length) {
    const rng = new RNG(seed + 333);
    const swims = theme.life.some(([k]) => k === 'jelly' || k === 'fish');
    // Water: cells off the floor, counted out from its edge (2 to 14 cells), for the swimmers.
    const water = [];
    if (swims) {
      const wd = new Uint8Array(W * D);
      let ring = [];
      for (let c = 0; c < W * D; c++) if (dist[c] === 1) ring.push(c);
      for (let k = 1; k <= 14; k++) {
        const next = [];
        for (const c of ring) {
          const i = c % W;
          const j = (c / W) | 0;
          for (const [di, dj] of STEPS) {
            const a = i + di;
            const b = j + dj;
            if (a < 0 || b < 0 || a >= W || b >= D) continue;
            const n = b * W + a;
            if (open[n] || wd[n]) continue;
            wd[n] = k;
            next.push(n);
            if (k >= 2) water.push(n);
          }
        }
        ring = next;
      }
    }
    const cellXZ = (c) => [OX + (c % W) + 0.5, OZ + ((c / W) | 0) + 0.5];
    const spin = () => (rng.next() < 0.5 ? -1 : 1);
    for (const [kind, count] of theme.life) {
      for (let k = 0; k < count; k++) {
        const swimmer = kind === 'jelly' || kind === 'fish';
        if (swimmer && !water.length) break;
        const c = swimmer ? water[rng.int(0, water.length - 1)] : air[rng.int(0, air.length - 1)];
        const [x, z] = cellXZ(c);
        const floor = swimmer ? theme.waterY ?? 0 : den.heightAt(x, z);
        const e = { kind, x, z, phase: rng.next() * Math.PI * 2, size: 0.8 + rng.next() * 0.45 };
        if (kind === 'bat') Object.assign(e, { y: floor + 2.4 + rng.next() * 1.8, r: 1.6 + rng.next() * 2.6, w: (0.9 + rng.next() * 0.9) * spin(), bob: 0.3 });
        else if (kind === 'gull') Object.assign(e, { y: floor + 9 + rng.next() * 5, r: 5 + rng.next() * 9, w: (0.22 + rng.next() * 0.18) * spin(), bob: 0.6 });
        else if (kind === 'jelly') Object.assign(e, { y: floor - 0.12, r: 0.5 + rng.next() * 1.4, w: (0.05 + rng.next() * 0.08) * spin(), bob: 0.1 });
        else if (kind === 'fish') Object.assign(e, { y: floor, period: 5 + rng.next() * 7, heading: rng.next() * Math.PI * 2 });
        plan.life.push(e);
      }
    }
  }

  // The boss's sigil: a ring of runes on its floor, where that floor is level and open all the way round.
  plan.sigil = null;
  if (theme.sigil && lair) {
    const r = theme.sigil.r;
    let lo = Infinity;
    let hi = -Infinity;
    let ok = true;
    for (let k = 0; k <= 24 && ok; k++) {
      const a = (k / 24) * Math.PI * 2;
      const x = k === 24 ? lair.x : lair.x + Math.cos(a) * (r + 0.4);
      const z = k === 24 ? lair.z : lair.z + Math.sin(a) * (r + 0.4);
      if (!den.walkable(x, z)) ok = false;
      const h = den.heightAt(x, z);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    if (ok && hi - lo <= 0.35) plan.sigil = { x: lair.x, z: lair.z, y: hi + 0.05, r, color: theme.sigil.color };
  }

  // The hoard catches the light: one warm lamp over it, taken into the den's own torch lights.
  plan.glint = null;
  const hoard = plan.decor.filter((d) => d.role === 'hoard');
  if (hoard.length) {
    const x = hoard.reduce((t, d) => t + d.x, 0) / hoard.length;
    const z = hoard.reduce((t, d) => t + d.z, 0) / hoard.length;
    const y = Math.max(...hoard.map((d) => d.y));
    plan.glint = { x, y: y + 1.1, z, color: 0xffc456 };
  }
  return plan;
}

/**
 * Where a creature is at world time `t` (seconds): position, heading, wing beat (1 = open) and whether it shows.
 * The same `t` gives the same pose on every screen.
 */
export function lifePose(c, t) {
  if (c.kind === 'fish') {
    const u = (((t + c.phase * c.period) % c.period) + c.period) % c.period / 1.1;
    if (u > 1) return { x: c.x, y: c.y - 1, z: c.z, yaw: c.heading, pitch: 0, flap: 1, show: false };
    const dx = Math.sin(c.heading);
    const dz = Math.cos(c.heading);
    const along = (u - 0.5) * 2.4;
    return { x: c.x + dx * along, y: c.y - 0.15 + Math.sin(u * Math.PI) * 1.1, z: c.z + dz * along, yaw: c.heading, pitch: -Math.cos(u * Math.PI) * 0.9, flap: 1, show: true };
  }
  const a = c.phase + t * c.w;
  if (c.kind === 'bat') {
    // A loose figure of eight.
    const x = c.x + Math.cos(a) * c.r;
    const z = c.z + Math.sin(2 * a) * c.r * 0.55;
    const vx = -Math.sin(a) * c.w;
    const vz = Math.cos(2 * a) * 1.1 * c.w;
    return { x, y: c.y + Math.sin(t * 2.3 + c.phase) * c.bob, z, yaw: Math.atan2(vx, vz), pitch: 0, flap: 0.3 + 0.7 * Math.abs(Math.sin(t * 13 + c.phase * 3)), show: true };
  }
  const x = c.x + Math.cos(a) * c.r;
  const z = c.z + Math.sin(a) * c.r;
  const yaw = Math.atan2(-Math.sin(a) * c.w, Math.cos(a) * c.w);
  if (c.kind === 'gull') return { x, y: c.y + Math.sin(t * 0.7 + c.phase) * c.bob, z, yaw, pitch: 0, flap: 0.8 + 0.2 * Math.abs(Math.sin(t * 3.2 + c.phase)), show: true };
  // Jellyfish: drift and pulse.
  return { x, y: c.y + Math.sin(t * 1.1 + c.phase) * c.bob, z, yaw: t * 0.2 + c.phase, pitch: 0, flap: 0.9 + 0.12 * Math.sin(t * 2.2 + c.phase), show: true };
}

/* ------------------------------------------------------------------ */
/* Building                                                            */
/* ------------------------------------------------------------------ */

const MOTE_VS = `
uniform float uTime;
uniform float uSize;
uniform float uSpan;
uniform float uSpeed;
uniform float uStyle;
uniform float uScale;
attribute vec4 seed;
varying float vAlpha;
void main() {
  vec3 p = position;
  float run = uTime * uSpeed * seed.y + seed.x * uSpan;
  float k = mod(run, uSpan);
  float f = k / uSpan;
  if (uStyle < 0.5) {
    p.y += 0.2 + k;
    vAlpha = sin(f * 3.14159);
  } else if (uStyle < 1.5) {
    p.y += uSpan - k;
    vAlpha = smoothstep(0.0, 0.15, f) * smoothstep(1.0, 0.8, f);
  } else {
    p.y += 0.6 + uSpan * (0.5 + 0.4 * sin(uTime * 0.31 * seed.y + seed.x * 6.2832));
    vAlpha = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 1.3 * seed.y + seed.x * 40.0));
  }
  p.x += sin(uTime * 0.6 * seed.y + seed.x * 12.0) * seed.z;
  p.z += cos(uTime * 0.47 * seed.y + seed.x * 9.0) * seed.z;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = min(28.0, uSize * seed.w * uScale / max(0.5, -mv.z));
  gl_Position = projectionMatrix * mv;
}`;

const MOTE_FS = `
uniform vec3 uColor;
uniform float uAdd;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.05, d) * vAlpha;
  gl_FragColor = uAdd > 0.5 ? vec4(uColor * a, a) : vec4(uColor, a * 0.85);
}`;

const SIGIL_VS = `
varying vec2 vP;
void main() {
  vP = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SIGIL_FS = `
uniform float uTime;
uniform float uR;
uniform vec3 uColor;
varying vec2 vP;
void main() {
  float r = length(vP);
  float a = atan(vP.y, vP.x) / 6.2832 + 0.5;
  float line = smoothstep(0.07, 0.0, abs(r - uR - 0.32)) + smoothstep(0.07, 0.0, abs(r - uR + 0.32));
  float cell = floor(a * 18.0);
  float seg = fract(a * 18.0);
  float glyph = step(0.2, seg) * step(seg, 0.8) * step(0.35, fract(sin(cell * 91.7) * 4375.5));
  float bar = step(0.5, fract(sin(cell * 12.9 + floor((r - uR) * 9.0) * 7.3) * 931.7));
  float rune = glyph * mix(1.0, bar, 0.6) * smoothstep(0.24, 0.18, abs(r - uR));
  float wave = 0.5 + 0.5 * sin(uTime * 1.4 - a * 12.5664);
  float alpha = (line * 0.75 + rune * 0.8) * (0.45 + 0.55 * wave);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(uColor * alpha, alpha);
}`;

function buildSigil(sigil) {
  const size = (sigil.r + 0.6) * 2;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uR: { value: sigil.r }, uColor: { value: new THREE.Color(sigil.color) } },
    vertexShader: SIGIL_VS,
    fragmentShader: SIGIL_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(sigil.x, sigil.y, sigil.z);
  mesh.name = 'instance-sigil';
  mesh.renderOrder = 1;
  return mesh;
}

/** The creatures, one instanced mesh per model part, posed every frame from the world clock. */
function buildLife(world, plan) {
  const flocks = [];
  const byKind = new Map();
  for (const c of plan.life) {
    if (!byKind.has(c.kind)) byKind.set(c.kind, []);
    byKind.get(c.kind).push(c);
  }
  const group = new THREE.Group();
  group.name = 'instance-creatures';
  for (const [kind, list] of byKind) {
    const variants = CREATURES[kind]?.() || [];
    variants.forEach((parts, v) => {
      const mine = list.filter((_, k) => k % variants.length === v);
      if (!mine.length) return;
      const meshes = [];
      for (const part of parts) {
        if (!part.geo) continue;
        const mat = part.kind === 'glow' ? world.mats.glow : part.kind === 'window' ? world.mats.window : world.mats.solid;
        const mesh = new THREE.InstancedMesh(part.geo, mat, mine.length);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.name = `instance-${kind}`;
        meshes.push(mesh);
        group.add(mesh);
      }
      flocks.push({ kind, list: mine, meshes });
    });
  }
  return { group, flocks };
}

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/** Pose every creature for world time `t`. */
export function poseLife(flocks, t) {
  for (const f of flocks) {
    f.list.forEach((c, k) => {
      const p = lifePose(c, t);
      _e.set(p.pitch, p.yaw, 0);
      _q.setFromEuler(_e);
      const s = p.show ? c.size : 0;
      if (f.kind === 'jelly') _s.set(s * p.flap, s / p.flap, s * p.flap);
      else _s.set(s * p.flap, s, s);
      _p.set(p.x, p.y, p.z);
      _m4.compose(_p, _q, _s);
      for (const mesh of f.meshes) mesh.setMatrixAt(k, _m4);
    });
    for (const mesh of f.meshes) mesh.instanceMatrix.needsUpdate = true;
  }
}

function buildAir(plan, motes) {
  const n = plan.air.length;
  if (!n) return null;
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n * 4);
  plan.air.forEach((a, k) => {
    pos.set([a.x, a.y, a.z], k * 3);
    seed.set([a.phase, a.speed, a.sway, a.size], k * 4);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: motes.size },
      uSpan: { value: motes.span },
      uSpeed: { value: motes.speed },
      uStyle: { value: motes.style },
      uScale: { value: 1 },
      uColor: { value: new THREE.Color(motes.color) },
      uAdd: { value: motes.additive ? 1 : 0 },
    },
    vertexShader: MOTE_VS,
    fragmentShader: MOTE_FS,
    transparent: true,
    depthWrite: false,
    blending: motes.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'instance-air';
  points.frustumCulled = false;
  points.renderOrder = 2;
  return points;
}

/** Turn a den's plan into meshes: one instanced mesh per model part. */
export function buildInstanceLayer(world, den, theme, plan) {
  const group = new THREE.Group();
  group.name = 'instance-life';
  const seed = hashStr(den.kind || den.name || 'den');
  const byKey = new Map();
  for (const d of plan.decor) {
    if (!byKey.has(d.key)) byKey.set(d.key, []);
    byKey.get(d.key).push(d);
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (const [key, list] of byKey) {
    const variants = key === 'chest' ? [world.models?.chest].filter(Boolean) : makeModels(key, theme, seed + hashStr(key));
    if (!variants.length) continue;
    variants.forEach((parts, v) => {
      const mine = list.filter((_, k) => k % variants.length === v);
      if (!mine.length) return;
      for (const part of parts) {
        if (!part.geo) continue;
        const mat = part.kind === 'glow' ? world.mats.glow : part.kind === 'window' ? world.mats.window : world.mats.solid;
        const mesh = new THREE.InstancedMesh(part.geo, mat, mine.length);
        mine.forEach((d, k) => {
          q.setFromAxisAngle(up, d.rot);
          s.setScalar(d.scale);
          p.set(d.x, d.y, d.z);
          m4.compose(p, q, s);
          mesh.setMatrixAt(k, m4);
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.receiveShadow = part.kind === 'solid';
        mesh.matrixAutoUpdate = false;
        mesh.computeBoundingSphere();
        mesh.name = `instance-${key}`;
        mesh.userData.instanceLife = true;
        group.add(mesh);
      }
    });
  }
  const air = theme.motes ? buildAir(plan, theme.motes) : null;
  if (air) group.add(air);
  const sigil = plan.sigil ? buildSigil(plan.sigil) : null;
  if (sigil) group.add(sigil);
  const life = plan.life?.length ? buildLife(world, plan) : null;
  if (life) {
    group.add(life.group);
    poseLife(life.flocks, 0);
  }
  return { group, air, sigil, flocks: life?.flocks || [] };
}

/** The theme key of a den. */
export function themeKeyOf(world, den) {
  if (den === world.fishingCharter) return 'charter';
  return den.kind;
}

/** Whether a collider or a gathering node already stands within `pad` of (x, z). */
function blockedIn(world) {
  return (x, z, pad) => {
    const bx = Math.floor(x / 4);
    const bz = Math.floor(z / 4);
    for (let b = bz - 1; b <= bz + 1; b++)
      for (let a = bx - 1; a <= bx + 1; a++) {
        const list = world.buckets?.get(a + ',' + b);
        if (!list) continue;
        for (const c of list) {
          if (c.type === 'c' ? Math.hypot(x - c.x, z - c.z) < c.r + pad : Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad) return true;
        }
      }
    for (const n of world.rockNodes || []) if (Math.abs(n.x - x) < 2 && Math.abs(n.z - z) < 2) return true;
    return false;
  };
}

/**
 * Give every den its layer, built the first time the den is shown. Returns the handle World.update ticks.
 */
export function attachInstanceLife(world) {
  const layers = new Map();
  const blocked = blockedIn(world);
  const ensure = (den) => {
    if (layers.has(den)) return layers.get(den);
    const theme = INSTANCE_THEMES[themeKeyOf(world, den)];
    let layer = null;
    if (theme) {
      try {
        const plan = planInstance(den, theme, blocked);
        layer = { ...buildInstanceLayer(world, den, theme, plan), plan };
        den.group.add(layer.group);
        if (plan.glint && Array.isArray(den.lights)) den.lights.push(plan.glint);
      } catch (e) {
        console.warn('MG instance detail skipped', den.kind, e);
      }
    }
    layers.set(den, layer);
    return layer;
  };
  for (const den of world.dens) {
    const before = den.prepare;
    den.prepare = function prepare(...args) {
      const r = before?.apply(this, args);
      ensure(den);
      return r;
    };
  }
  return {
    layers,
    ensure,
    /** The air moves on the world clock, so every hunter sees the same ember at the same height. */
    tick(now = Date.now()) {
      const den = world.realm === 'cave' ? world.den : null;
      const layer = den && layers.get(den);
      if (!layer) return;
      const t = worldSeconds(now) % CLOUD_WRAP_S;
      if (layer.sigil) layer.sigil.material.uniforms.uTime.value = t;
      if (layer.flocks.length) poseLife(layer.flocks, t);
      if (!layer.air) return;
      const u = layer.air.material.uniforms;
      u.uTime.value = t;
      // Pixels per metre at one metre away, for a camera of about 50° (sizes are in metres).
      if (typeof window !== 'undefined') u.uScale.value = (window.innerHeight || 800) * Math.min(2, window.devicePixelRatio || 1) * 1.07;
    },
  };
}
