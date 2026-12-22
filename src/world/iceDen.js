import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { bundle, buildTorch } from './models.js';
import { noise, vnoise, segDist, planIceDen } from '../data/denPlans.js';
import { ICE_DEN as V } from '../data/iceDen.js';

// The floor plan lives in src/data/denPlans.js, so World 1 can read it too.
export { planIceDen };

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const LAKE_H = FLOOR - 0.12;
const DEEP_H = -9;
/** Height of the crack in the roof above the lake: where the light and the snow come in. */
const ROOF = 34;
const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

const ICE = { white: 0xeef8ff, frost: 0xd4ecfa, pale: 0xa9dcf5, blue: 0x6fbde8, deep: 0x2f7fb8, abyss: 0x16466e, glow: 0x7fe8ff, glowHi: 0xd8fbff, rock: 0x56606e, rockLo: 0x3a414c };

/* ------------------------------- voxel props ------------------------------- */

/** A great column of ice from floor to roof: thick at the foot and the head, waisted in the middle, banded blue and white. */
function buildIcePillar(seed) {
  const M = new VoxelModel(30, 112, 30);
  for (let y = 0; y < 112; y++) {
    const t = y / 111;
    const waist = 0.62 + 0.38 * Math.pow(Math.abs(t - 0.45) / 0.55, 1.6);
    const r = 13 * waist + (t < 0.06 ? (0.06 - t) * 60 : 0);
    for (let z = 0; z < 30; z++) {
      for (let x = 0; x < 30; x++) {
        const dx = x + 0.5 - 15;
        const dz = z + 0.5 - 15;
        const a = Math.atan2(dz, dx);
        // Fluted, like ice that ran and froze.
        const flute = Math.sin(a * 7 + t * 5 + seed) * 1.1 + (hash3(x >> 1, y >> 2, z >> 1, seed) - 0.5) * 1.3;
        const d = Math.hypot(dx, dz);
        if (d > r + flute) continue;
        const band = vnoise(a * 2 + seed, y * 0.09, seed + 3);
        const skin = d > r + flute - 1.6;
        let c;
        if (!skin) c = ICE.deep;
        else if (band > 0.72) c = ICE.white;
        else if (band > 0.5) c = ICE.frost;
        else if (band > 0.3) c = ICE.pale;
        else c = ICE.blue;
        // Deep facets, chased metal collars and an inlaid diagonal lattice.
        const facet = Math.cos(a * 12 + t * 4);
        const bandY = Math.min(y, 111 - y);
        if (skin && (bandY === 8 || bandY === 16)) c = 0xe3b478;
        else if (skin && bandY > 8 && bandY < 16) c = 0x142a50;
        else if (skin && facet < -0.3) c = ICE.deep;
        else if (skin && facet < 0.25) c = ICE.abyss;
        if (skin && bandY > 9 && bandY < 15 && Math.abs(bandY - 12 - 2 * Math.sin(a * 8)) < 0.8) M.set(x, y, z, ICE.glow, true);
        else if (skin && hash3(x, y, z, seed + 9) > 0.985) M.set(x, y, z, ICE.glowHi, true);
        else M.set(x, y, z, J(c, x, y, z, seed, 0.04));
      }
    }
  }
  return bundle([[M, 0.25, 15, 0, 15]]);
}

/** A fringe of icicles for the lip of a wall: no ledge, just ice hanging down the face, longest in the middle. */
function buildIcicleFringe(seed) {
  const M = new VoxelModel(16, 30, 3);
  for (let x = 0; x < 16; x++) {
    if (hash3(x, seed, 1, 31) < 0.3) continue;
    const len = 4 + Math.floor(hash3(x, seed, 2, 31) * 16 * (1 - Math.abs(x - 7.5) / 12));
    for (let k = 0; k < len; k++) {
      const y = 29 - k;
      const tip = k >= len - 2;
      M.set(x, y, 1, tip ? ICE.glowHi : J(k < 3 ? ICE.white : k < len * 0.6 ? ICE.pale : ICE.blue, x, y, 1, seed), tip);
      if (k < len * 0.4) M.set(x, y, 2, J(ICE.frost, x, y, 2, seed + 1));
    }
  }
  return bundle([[M, 0.1, 8, 30, 2]]);
}

/** The Yeti King's throne: a block of blue ice for a seat, a tall back split into jagged spires, frost runes glowing in the arms. */
function buildIceThrone() {
  const M = new VoxelModel(56, 76, 30);
  const iceAt = (x, y, z, s = 0) => {
    const v = hash3(Math.floor((x + y * 0.38) / 5), Math.floor((y - x * 0.6) / 9), z >> 2, 70 + s);
    return J(v > 0.88 ? ICE.pale : v > 0.5 ? ICE.blue : v > 0.22 ? ICE.deep : ICE.abyss, x, y, z, 71 + s, 0.035);
  };
  // Three steps up to it.
  for (let k = 0; k < 3; k++) M.box(4 + k * 3, k * 3, 0, 52 - k * 3, k * 3 + 3, 30 - k * 2, (x, y, z) => (y === k * 3 + 2 ? J(ICE.frost, x, y, z, 72) : J(ICE.rock, x, y, z, 73, 0.07)));
  // The seat.
  M.box(12, 9, 6, 44, 22, 26, (x, y, z) => iceAt(x, y, z));
  M.box(13, 22, 8, 43, 24, 25, (x, y, z) => J(0xf2f4f6, x, y, z, 74, 0.03)); // a pelt thrown over it
  // Arms, each ending in a fist of ice with a rune.
  for (const ax of [8, 44]) {
    M.box(ax, 9, 8, ax + 6, 30, 28, (x, y, z) => iceAt(x, y, z, 1));
    M.box(ax + 1, 30, 20, ax + 5, 34, 28, (x, y, z) => iceAt(x, y, z, 2));
    for (let y = 14; y < 27; y += 4) M.box(ax + 2, y, 27, ax + 4, y + 2, 28, ICE.glow, true);
  }
  // The back: a wall of ice rising into spires of different heights, like a crown.
  M.box(10, 22, 2, 46, 52, 9, (x, y, z) => iceAt(x, y, z, 3));
  const spires = [[11, 60], [17, 68], [23, 63], [28, 76], [33, 63], [39, 68], [45, 60]];
  for (const [sx, top] of spires) {
    for (let y = 50; y < top; y++) {
      const t = (y - 50) / (top - 50);
      const r = 3.4 * (1 - t) + 0.4;
      for (let z = 1; z < 10; z++) for (let x = Math.floor(sx - 4); x <= sx + 4; x++) {
        if (Math.hypot(x + 0.5 - sx, (z + 0.5 - 5.5) * 1.4) > r) continue;
        M.set(x, y, z, t > 0.82 ? ICE.glowHi : iceAt(x, y, z, 4), t > 0.82);
      }
    }
  }
  // Radiating ribs around a six-armed snowflake, cut into the backrest.
  const gold = 0xe1b17a, basalt = 0x102342;
  for (let x = 10; x < 46; x++) for (let y = 24; y < 52; y++) {
    const u = x - 27.5, v = y - 38, d = Math.hypot(u, v);
    const a = Math.atan2(u, v);
    const spoke = Math.abs(Math.sin(3 * a));
    const rim = Math.abs(d - 12) < 0.65;
    const ray = spoke * d < 2 || Math.abs(d - 7) < 0.7 && spoke < 0.8;
    const inlay = d < 10 && ray;
    const facet = Math.cos(12 * a) > 0 ? 0x1d4a78 : 0x102948;
    M.set(x, y, 9, rim ? gold : d < 12 ? facet : Math.cos(a * 24) > 0 ? ICE.deep : ICE.abyss);
    if (inlay) M.set(x, y, 10, d < 3 ? ICE.glowHi : ICE.glow, true);
    if (d < 3) M.set(x, y, 11, u > 0 ? ICE.glow : ICE.glowHi, true);
  }
  for (const side of [-1, 1]) {
    const at = x => side > 0 ? x : 55 - x;
    // Fan of translucent blades flanking the crest.
    for (let k = 0; k < 3; k++) for (let y = 24; y < 65 - k * 6; y++) {
      const h = (y - 24) / (41 - k * 6);
      const mid = 13 - k * 3 - h * (4 + k);
      for (let x = 0; x < 18; x++) {
        if (Math.abs(x - mid) > 2.8 * (1 - h) + 0.55) continue;
        const col = h > 0.86 ? ICE.glowHi : x < mid ? ICE.blue : ICE.abyss;
        M.box(at(x), y, 4 + k, at(x) + 1, y + 1, 11 + k, col);
        if (Math.abs(x - mid) < 0.55) M.set(at(x), y, 11 + k, ICE.glow, true);
      }
    }
    for (let y = 9; y < 35; y++) for (let x = 6; x <= 13; x++) {
      const d = Math.abs(x - 9.5) + Math.abs(y - 23) * 0.47;
      const edge = x === 6 || x === 13 || y === 10 || y === 33;
      M.set(at(x), y, 28, edge || Math.abs(d - 4) < 0.6 ? gold : basalt);
      if (d < 2.8) M.set(at(x), y, 29, d < 1.5 ? ICE.glowHi : ICE.glow, true);
    }
  }
  for (let x = 14; x < 42; x++) {
    const drop = 5 + Math.floor(hash3(x, 0, 0, 77) * 5) - Math.floor(Math.abs(x - 28) * 0.35);
    for (let i = 0; i < drop; i++) M.set(x, 23 - i, 26, J(i < 3 ? ICE.white : ICE.pale, x, i, 26, 78));
  }
  for (let k = 0; k < 3; k++) for (let x = 4 + 3 * k; x < 52 - 3 * k; x++) {
    M.set(x, 3 * k, 29 - k * 2, basalt);
    M.set(x, 3 * k + 1, 29 - k * 2, x % 6 === 0 ? gold : ICE.abyss);
  }
  return bundle([[M, 0.15, 28, 0, 15]]);
}

/** A cold-fire brazier: a bowl of dark stone full of blue flame. */
function buildFrostBrazier() {
  const M = new VoxelModel(14, 22, 14);
  M.box(5, 0, 5, 9, 12, 9, (x, y, z) => J(ICE.rockLo, x, y, z, 80, 0.08));
  M.box(3, 0, 3, 11, 2, 11, (x, y, z) => J(ICE.rock, x, y, z, 81, 0.08));
  for (let y = 12; y < 17; y++) {
    const r = 3.5 + (y - 12) * 0.7;
    for (let z = 0; z < 14; z++) for (let x = 0; x < 14; x++) {
      const d = Math.hypot(x + 0.5 - 7, z + 0.5 - 7);
      if (d > r) continue;
      if (d > r - 1.2 || y === 12) M.set(x, y, z, J(y === 16 ? ICE.frost : ICE.rock, x, y, z, 82, 0.07));
      else if (y >= 14) M.set(x, y, z, hash3(x, y, z, 83) > 0.5 ? ICE.glow : ICE.glowHi, true);
    }
  }
  for (let y = 2; y < 12; y++) for (let x = 4; x <= 9; x++) {
    const rim = y === 2 || y === 11;
    const rune = Math.abs(Math.abs(x - 6.5) + Math.abs(y - 6.5) * 0.5 - 2) < 0.55;
    M.set(x, y, 9, rim ? 0xd7aa6d : rune ? ICE.glow : ICE.abyss, !rim && rune);
  }
  for (let i = 0; i < 7; i++) for (let j = 0; j < 7 - i % 4; j++) {
    const a = i * 2.4;
    M.set(Math.round(6.5 + Math.cos(a) * (i % 4)), 15 + j, Math.round(6.5 + Math.sin(a) * (i % 4)), j < 3 ? ICE.glowHi : ICE.glow, true);
  }
  return bundle([[M, 0.13, 7, 0, 7]]);
}

/** A hunter who came for the King and stayed: bones locked in a block of ice. */
function buildFrozenBlock(seed) {
  const M = new VoxelModel(16, 22, 12);
  // The figure inside: legs, body, a raised arm and a head. Where it lies behind a face of the block, the
  // ice there shows it as a darker shape, so it reads through the ice from any side.
  const figure = (x, y) => (x >= 6 && x < 10 && y >= 1 && y < 9) || (x >= 5 && x < 11 && y >= 9 && y < 15)
    || (x >= 6 && x < 10 && y >= 15 && y < 18) || (x >= 3 && x < 5 && y >= 10 && y < 15) || (x >= 11 && x < 13 && y >= 12 && y < 20);
  const top = 20 + (seed % 2) * 2;
  M.box(0, 0, 0, 16, top, 12, (x, y, z) => {
    const face = z === 0 || z === 11;
    if (face && figure(x, y)) return J(y >= 15 && y < 18 && x >= 6 && x < 10 ? 0x8aa4bc : 0x56708c, x, y, z, 95 + seed, 0.05);
    if ((x === 0 || x === 15) && figure(z + 2, y)) return J(0x6f88a2, x, y, z, 97 + seed, 0.05);
    const edge = x === 0 || x === 15 || z === 0 || z === 11 || y >= top - 1;
    return J(edge ? (hash3(x, y, z, 99) > 0.8 ? ICE.white : ICE.frost) : ICE.pale, x, y, z, 90 + seed, 0.04);
  });
  return bundle([[M, 0.12, 8, 0, 6]]);
}

/**
 * The Frozen Throne. A map of its own, far from the overworld. A long winding ice cave runs from the
 * entry gate to a vast frozen hall: a lake of solid ice under a crack in the roof, where light and snow
 * fall in; crevasses that drop away into blue dark; pillars of ice holding up the roof; frozen
 * waterfalls down the far wall; and the Ravenous Snow Yeti King on a throne of ice.
 */
export function buildIceDen(world) {
  const { open, lake, deep, dais } = planIceDen();
  const H = new Float32Array(W * D);
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  // Distance to open ground, so walls grow taller the deeper they are and the edges carry the icicles.
  const depth = new Float32Array(W * D).fill(99);
  for (let i = 0; i < W * D; i++) if (open[i]) depth[i] = 0;
  for (let pass = 0; pass < 8; pass++) {
    for (let z = 1; z < D - 1; z++) {
      for (let x = 1; x < W - 1; x++) {
        const i = z * W + x;
        depth[i] = Math.min(depth[i], depth[i - 1] + 1, depth[i + 1] + 1, depth[i - W] + 1, depth[i + W] + 1);
      }
    }
  }
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 6);
      const patch = vnoise(x * 0.15, z * 0.15, 21) * 0.7 + vnoise(x * 0.5, z * 0.5, 22) * 0.3;
      let h = FLOOR + n * 0.07;
      // Packed snow, blue ice showing through, and patches of frost-dusted rock.
      let tile = patch < 0.4 ? TILE.SNOW : patch < 0.66 ? TILE.ICE : TILE.STONE;
      let r = patch < 0.4 ? 0.96 : patch < 0.66 ? 0.8 : 0.72;
      let g = patch < 0.4 ? 0.99 : patch < 0.66 ? 0.92 : 0.8;
      let b = 1.06;
      if (!open[i]) {
        // The far wall of the hall climbs in glacier terraces behind the throne.
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        const back = z < hz + 6 && beyond < 14;
        // Low enough at the lip for the follow camera to see over, climbing further back into the ice.
        h = WALL + Math.min(2.6, Math.max(0, depth[i] - 1) * 0.55) + n * 0.7;
        if (back) h = beyond < 2.5 ? 9 : beyond < 5.5 ? 12.5 : beyond < 9 ? 16 : 19.5;
        h += vnoise(x * 0.3, z * 0.3, 23) * 0.9;
        const strata = vnoise(x * 0.22, z * 0.55, 24);
        const cap = depth[i] > 2.5 && hash3(x >> 1, 0, z >> 1, 25) > 0.35;
        tile = cap ? TILE.SNOW : TILE.ICE;
        r = cap ? 0.82 : 0.13 + strata * 0.38;
        g = cap ? 0.92 : 0.33 + strata * 0.44;
        b = cap ? 1.1 : 0.67 + strata * 0.39;
      } else if (deep[i]) {
        h = DEEP_H;
        tile = TILE.ICE;
        r = 0.3;
        g = 0.5;
        b = 0.85;
      } else if (lake[i]) {
        h = LAKE_H;
        tile = TILE.ICE;
        r = 0.7;
        g = 0.88;
        b = 1.1;
      } else if (dais[i]) {
        h = FLOOR + 0.45;
        tile = TILE.ICE;
        r = 0.86;
        g = 0.95;
        b = 1.1;
      }
      H[i] = h;
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  const data = { H, zone, top, tint, pathMask, slope, forest };
  const land = buildTerrainMeshes(data, world.mats.terrain, { width: W, depth: D, ox: OX, oz: OZ });
  const group = new THREE.Group();
  group.name = 'ice-den';
  group.add(land);
  group.visible = false;

  // Heights for standing on. A crevasse reads as its lip, so a World 1 monster that the server walks
  // across one stays at floor level instead of sinking into the dark (hunters cannot step in at all).
  const stand = H.map((h, i) => (deep[i] ? FLOOR : h));
  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return 30;
    return stand[lz * W + lx];
  };
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;

  const add = (parts, x, y, z, rot = 0, scale = 1) => {
    const g = new THREE.Group();
    for (const p of parts) {
      const mat = p.kind === 'glow' ? world.mats.glow : p.kind === 'window' ? world.mats.window : world.mats.solid;
      if (!p.geo) continue;
      g.add(new THREE.Mesh(p.geo, mat));
    }
    g.position.set(x, y, z);
    g.rotation.y = rot;
    g.scale.setScalar(scale);
    group.add(g);
    return g;
  };

  const lights = [];
  const A = world.models.arctic;
  const torch = buildTorch(5, [0x5ad8ff, 0xd8f6ff]);
  const brazier = buildFrostBrazier();
  const flames = [];

  // The light from the roof falls on the lake; the crevasses glow from far below.
  lights.push({ x: V.lake.x, y: 7, z: V.lake.z, color: 0xbfeaff });
  lights.push({ x: V.lake.x - 10, y: 5, z: V.lake.z - 2, color: 0x7fd0ff });
  lights.push({ x: V.lake.x + 10, y: 5, z: V.lake.z - 2, color: 0x7fd0ff });
  for (const [cx, cz] of V.crevasses) lights.push({ x: OX + cx, y: 1, z: OZ + cz, color: 0x3aa8ff });

  // Blue-flame torches along the cave, at the bends, so the way is lit.
  const torches = [[28, 140], [36, 140], [36, 125], [42, 112], [49, 100], [40, 90], [29, 82], [18, 75], [17, 62], [25, 55], [28, 50], [36, 50]];
  for (const [lx, lz] of torches) {
    if (!cellOpen(lx, lz)) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    add(torch, x, sample(x, z), z, noise(lx, lz) * 6, 1.25);
    world.circle(x, z, 0.2);
    lights.push({ x, y: sample(x, z) + 2, z, color: 0x5ad8ff });
  }

  /* ------------------------------ ice dressing ------------------------------ */
  // Ice crystals, spires, frosted rocks and drifts along the edges of the open ground, never in the walking line.
  let crystals = 0;
  let rocks = 0;
  let drifts = 0;
  const edgeCells = [];
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i] || deep[i] || lake[i] || dais[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge) continue;
      edgeCells.push(i);
      const n = noise(x, z, 19);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (n > 0.9 && crystals < 60) {
        const big = crystals % 4 === 0;
        add(big ? A.iceSpires[crystals % 3] : A.iceClusters[crystals % 4], wx, sample(wx, wz), wz, n * 40, big ? 0.9 : 1.1 + (crystals % 3) * 0.2);
        world.circle(wx, wz, big ? 0.7 : 0.5);
        if (crystals % 3 === 0) lights.push({ x: wx, y: sample(wx, wz) + 1.2, z: wz, color: 0x7fe8ff });
        crystals++;
      } else if (n < 0.08 && rocks < 50) {
        add(rocks % 3 === 0 ? A.snowBoulders[rocks % 2] : A.snowRocks[rocks % 3], wx, sample(wx, wz), wz, n * 60, 0.7 + (rocks % 3) * 0.18);
        world.circle(wx, wz, 0.5);
        rocks++;
      } else if (n > 0.45 && n < 0.5 && drifts < 50) {
        add(A.snowMounds[drifts % 4], wx, sample(wx, wz), wz, n * 30, 0.9);
        drifts++;
      }
    }
  }

  // Icicles hang from the lip of every wall, down its face.
  const fringes = [buildIcicleFringe(1), buildIcicleFringe(2), buildIcicleFringe(3)];
  let rows = 0;
  for (const i of edgeCells) {
    const x = i % W;
    const z = Math.floor(i / W);
    if (noise(x, z, 27) < 0.45 || rows >= 220) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const j = (z + dz) * W + (x + dx);
      if (open[j]) continue;
      const wx = OX + x + 0.5 + dx * 0.42;
      const wz = OZ + z + 0.5 + dz * 0.42;
      // The fringe runs along the wall, its back against the face.
      const rot = dx !== 0 ? Math.PI / 2 : 0;
      add(fringes[rows % 3], wx, H[j] - 0.05, wz, rot, 1).name = 'ice-den-icicles';
      rows++;
      break;
    }
  }

  // Ice ribs grow from the outside wall of each hollow, clear of the path.
  for (const [cx, cz, radius] of V.hollows) {
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const x = Math.floor(cx + Math.cos(a) * (radius + 0.6));
      const z = Math.floor(cz + Math.sin(a) * (radius + 0.6));
      if (cellOpen(x, z)) continue;
      add(A.iceSpires[i % 3], OX + x + 0.5, FLOOR, OZ + z + 0.5, a, 1.35 + noise(x, z, 59));
    }
  }

  // Bones in the wolf hollows: the packs have been fed here a long time.
  for (const [lx, lz, k] of [[49, 108, 0], [21, 86, 1], [17, 70, 0], [42, 100, 1]]) {
    if (!cellOpen(lx, lz)) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    add(A.ribCage[k], x, sample(x, z), z, lx, 0.55);
    world.circle(x, z, 0.9);
  }
  for (const [lx, lz] of [[41, 108], [28, 86], [24, 64]]) {
    if (!cellOpen(lx, lz)) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    add(A.tusks[lx % 2], x, sample(x, z), z, lz, 0.6);
  }
  // Hunters who came before, frozen where they fell.
  const frozen = [buildFrozenBlock(1), buildFrozenBlock(2)];
  for (const [lx, lz, k] of [[11, 33, 0], [53, 34, 1], [25, 46, 1], [40, 46, 0], [47, 112, 0]]) {
    if (!cellOpen(lx, lz)) continue;
    const x = OX + lx + 0.5;
    const z = OZ + lz + 0.5;
    add(frozen[k], x, sample(x, z), z, noise(lx, lz) * 6, 1);
    world.circle(x, z, 0.9);
  }

  /* ------------------------------ pillars & throne ------------------------------ */
  const pillarModels = [buildIcePillar(1), buildIcePillar(2)];
  V.pillars.forEach(([px, pz, pr], k) => {
    const x = OX + px;
    const z = OZ + pz;
    add(pillarModels[k % 2], x, FLOOR - 0.2, z, k * 1.3, 0.78);
    world.circle(x, z, pr * 1.3);
    lights.push({ x, y: 3.5, z, color: 0x9fe4ff });
  });

  add(buildIceThrone(), V.throne.x, FLOOR + 0.45, V.throne.z, 0, 1);
  world.circle(V.throne.x, V.throne.z - 0.6, 3.2);
  lights.push({ x: V.throne.x, y: 6, z: V.throne.z + 1.5, color: 0x7fe8ff });
  for (const dx of [-6.5, 6.5]) {
    const x = V.throne.x + dx;
    const z = V.throne.z + 3;
    add(brazier, x, sample(x, z), z, 0, 1.3);
    world.circle(x, z, 0.6);
    lights.push({ x, y: sample(x, z) + 2.8, z, color: 0x5ad8ff });
    flames.push({ x, y: sample(x, z) + 2.15, z, r: 0.45 });
  }
  for (let k = 0; k < 7; k++) {
    const a = Math.PI + 0.35 + (k / 6) * (Math.PI - 0.7);
    const x = V.throne.x + Math.cos(a) * 10;
    const z = V.throne.z + 2 + Math.sin(a) * 5;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    add(A.iceSpires[k % 3], x, sample(x, z), z, a * 3, 1.1 + (k % 3) * 0.3);
    world.circle(x, z, 0.8);
  }
  // The King's leavings around the dais.
  for (const [dx, dz, kind, s] of [[-4.2, 6.5, 'ribCage', 0.5], [4.6, 7, 'tusks', 0.7], [-7, 9, 'tusks', 0.6]]) {
    const x = V.throne.x + dx;
    const z = V.throne.z + dz;
    add(A[kind][0], x, sample(x, z), z, dx, s);
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'ice-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);

  /* ------------------------------ shared clock ------------------------------ */
  const uTime = { value: 0 };

  /* -------------------------------- frozen lake -------------------------------- */
  // Clear blue ice with white cracks running through it, darker where it is deep, and a glint that moves with the light.
  const lakePos = [];
  const lakeIdx = [];
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (!lake[i]) continue;
      const y = H[i] + 0.03;
      const k = lakePos.length / 3;
      lakePos.push(OX + x, y, OZ + z, OX + x + 1, y, OZ + z, OX + x + 1, y, OZ + z + 1, OX + x, y, OZ + z + 1);
      lakeIdx.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
  }
  const lakeGeo = new THREE.BufferGeometry();
  lakeGeo.setAttribute('position', new THREE.Float32BufferAttribute(lakePos, 3));
  lakeGeo.setIndex(lakeIdx);
  const lakeMat = new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: { uTime, uC: { value: new THREE.Vector2(V.lake.x, V.lake.z) }, uR: { value: V.lake.r } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying vec3 vW; uniform float uTime; uniform vec2 uC; uniform float uR;
      vec2 hh(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
      float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }
      // Distance to the nearest edge between cells: the cracks.
      float crack(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); float d1 = 8.0; float d2 = 8.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec2 o = hh(i + g);
          float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
        return d2 - d1; }
      void main(){
        vec2 p = vW.xz;
        float r = length(p - uC) / uR;
        vec3 deep = vec3(0.018, 0.07, 0.22); vec3 clear = vec3(0.08, 0.54, 0.78); vec3 frost = vec3(0.86, 0.95, 1.0);
        vec3 c = mix(deep, clear, smoothstep(0.1, 1.0, r) * 0.8 + vn(p * 0.35) * 0.25);
        // Bubbles and flaws frozen deep in the ice.
        float flaw = smoothstep(0.82, 0.95, vn(p * 2.6 + 7.0)); c = mix(c, vec3(0.65, 0.88, 1.0), flaw * 0.35);
        vec2 warp = p + 0.28 * vec2(vn(p * 1.6), vn(p * 2.8));
        float big = crack(warp * 0.42); float small = crack(warp * 1.3 + 3.1);
        // Light trapped below the surface and a feathered shadow under each fracture.
        float veil = sin(dot(p - uC, vec2(0.75, 0.34)) + vn(p * 0.42) * 3.0 + 0.22 * uTime);
        c += vec3(0.0, 0.32, 0.36) * pow(max(veil, 0.0), 4.0) * (1.0 - min(r, 1.0));
        c *= 0.68 + 0.32 * smoothstep(0.02, 0.15, big);
        c = mix(c, frost, (1.0 - smoothstep(0.0, 0.05, big)) * 0.85);
        c = mix(c, frost, (1.0 - smoothstep(0.0, 0.03, small)) * 0.45);
        // Frost creeps in from the shore.
        c = mix(c, frost, smoothstep(0.78, 1.05, r + (vn(p * 1.7) - 0.5) * 0.25) * 0.8);
        // A slow glint where the roof light catches the surface.
        float glint = pow(max(0.0, sin(p.x * 0.35 + p.y * 0.22 - uTime * 0.6)), 24.0) * (1.0 - r * 0.6);
        c += vec3(0.6, 0.85, 1.0) * glint * 0.22;
        c += vec3(0.5, 0.75, 0.95) * pow(max(0.0, 1.0 - r), 3.0) * 0.25;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  lakeMesh.frustumCulled = false;
  group.add(lakeMesh);

  /* ------------------------------- crevasses ------------------------------- */
  // A blue glow far down in every crevasse, so they read as bottomless.
  const abyssPos = [];
  const abyssIdx = [];
  for (let i = 0; i < W * D; i++) {
    if (!deep[i]) continue;
    const x = i % W;
    const z = Math.floor(i / W);
    const y = DEEP_H + 0.6;
    const k = abyssPos.length / 3;
    abyssPos.push(OX + x, y, OZ + z, OX + x + 1, y, OZ + z, OX + x + 1, y, OZ + z + 1, OX + x, y, OZ + z + 1);
    abyssIdx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  const abyssGeo = new THREE.BufferGeometry();
  abyssGeo.setAttribute('position', new THREE.Float32BufferAttribute(abyssPos, 3));
  abyssGeo.setIndex(abyssIdx);
  const abyssMat = new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms: { uTime },
    vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vP; uniform float uTime;
      void main(){ float p = 0.5 + 0.5 * sin(uTime * 0.8 + vP.x * 0.6 + vP.y * 0.4);
        gl_FragColor = vec4(mix(vec3(0.02, 0.1, 0.24), vec3(0.12, 0.45, 0.85), p * 0.6), 1.0); }`,
  });
  const abyss = new THREE.Mesh(abyssGeo, abyssMat);
  abyss.frustumCulled = false;
  group.add(abyss);

  /* ------------------------------- frozen falls ------------------------------- */
  // Waterfalls that froze as they fell: ribbons of ice down the terraced wall, with light running down inside them.
  const fallMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: { uTime },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        // Frozen streaks run down the fall; a slow shimmer moves through them.
        float streak = noise(vec2(vUv.x * 14.0, vUv.y * 1.5)) * 0.6 + noise(vec2(vUv.x * 30.0, vUv.y * 3.0)) * 0.4;
        float edge = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        float shimmer = pow(max(0.0, sin(vUv.y * 9.0 + uTime * 0.9 + vUv.x * 3.0)), 8.0);
        vec3 c = mix(vec3(0.45, 0.74, 0.92), vec3(0.92, 0.98, 1.0), smoothstep(0.35, 0.75, streak));
        c += vec3(0.5, 0.85, 1.0) * shimmer * 0.35;
        float a = edge * (0.72 + streak * 0.25);
        if (a < 0.08) discard;
        gl_FragColor = vec4(c, a);
      }`,
  });
  const FALLS = V.icefalls.map(([fx, fz]) => ({ x: OX + fx, z: OZ + fz }));
  for (const f of FALLS) {
    const geo = new THREE.BufferGeometry();
    const topY = 19;
    const w0 = 2.2;
    const w1 = 1.3;
    const z0 = f.z + 0.6;
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      f.x - w0, FLOOR, z0, f.x + w0, FLOOR, z0, f.x + w1, topY, z0 - 6.5, f.x - w1, topY, z0 - 6.5,
    ], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const fall = new THREE.Mesh(geo, fallMat);
    fall.renderOrder = 4;
    fall.frustumCulled = false;
    group.add(fall);
    // A frozen splash at the foot.
    add(A.iceClusters[3], f.x, FLOOR, f.z + 1.2, f.x, 1.3);
    world.circle(f.x, f.z + 1.2, 1.1);
    lights.push({ x: f.x, y: 3, z: f.z + 1.5, color: 0xa8e6ff });
  }

  /* ------------------------------- roof light ------------------------------- */
  // Daylight falls through a crack in the roof onto the lake: a soft shaft, brightest at its heart.
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: { uTime },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uTime;
      void main(){ float face = pow(abs(dot(vN, vV)), 2.2);
        float fall = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y));
        float a = face * fall * (0.16 + 0.03 * sin(uTime * 0.7 + vUv.x * 12.0));
        gl_FragColor = vec4(vec3(0.75, 0.9, 1.0) * a, a); }`,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 7.5, ROOF - FLOOR, 24, 1, true), shaftMat);
  shaft.position.set(V.lake.x, FLOOR + (ROOF - FLOOR) / 2, V.lake.z);
  shaft.renderOrder = 8;
  group.add(shaft);
  const poolMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: { uTime },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime;
      void main(){ float d = length(vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.6) * (0.32 + 0.04 * sin(uTime));
        gl_FragColor = vec4(vec3(0.7, 0.88, 1.0) * a, a); }`,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(17, 17), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(V.lake.x, LAKE_H + 0.08, V.lake.z);
  pool.renderOrder = 5;
  group.add(pool);

  /* ------------------------------- particles ------------------------------- */
  // One additive cloud: snow falling through the roof light, snow drifting everywhere, frost
  // glinting on the walls and the blue flames of the braziers.
  const SNOW_SHAFT = 160;
  const SNOW_DRIFT = 140;
  const SPARKS = 150;
  const PER_FLAME = 30;
  const sparkCells = edgeCells.filter((i) => noise(i % W, Math.floor(i / W), 33) > 0.35);
  const openCells = [];
  for (let i = 0; i < W * D; i++) if (open[i] && !deep[i]) openCells.push(i);
  const kinds = [
    ...Array.from({ length: SNOW_SHAFT }, () => ({ kind: 'shaft' })),
    ...Array.from({ length: SNOW_DRIFT }, () => ({ kind: 'snow' })),
    ...Array.from({ length: sparkCells.length ? SPARKS : 0 }, () => ({ kind: 'spark' })),
    ...Array.from({ length: flames.length * PER_FLAME }, (_, k) => ({ kind: 'flame', src: k % flames.length })),
  ];
  const N = kinds.length;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const life = new Float32Array(N);
  const state = kinds;
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(N, 0x1ce0);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    if (s.kind === 'shaft') {
      const a = R() * Math.PI * 2;
      const r = Math.sqrt(R()) * 5.5;
      s.x = V.lake.x + Math.cos(a) * r;
      s.z = V.lake.z + Math.sin(a) * r;
      s.y = ROOF - R() * 3;
      s.vy = -(1.2 + R() * 1.2);
      s.vx = 0;
      s.vz = 0;
      s.max = (s.y - LAKE_H) / -s.vy;
    } else if (s.kind === 'snow') {
      const i = openCells[Math.floor(R() * openCells.length)];
      s.x = OX + (i % W) + R();
      s.z = OZ + Math.floor(i / W) + R();
      s.y = FLOOR + 3 + R() * 9;
      s.vy = -(0.4 + R() * 0.5);
      s.vx = 0;
      s.vz = 0;
      s.max = 8 + R() * 8;
    } else if (s.kind === 'spark') {
      const i = sparkCells[Math.floor(R() * sparkCells.length)];
      s.x = OX + (i % W) + R();
      s.z = OZ + Math.floor(i / W) + R();
      s.y = FLOOR + 0.3 + R() * 4.5;
      s.vx = 0;
      s.vy = 0;
      s.vz = 0;
      s.max = 0.6 + R() * 1.6;
    } else {
      const f = flames[s.src];
      const a = R() * Math.PI * 2;
      const r = R() * f.r;
      s.x = f.x + Math.cos(a) * r;
      s.z = f.z + Math.sin(a) * r;
      s.y = f.y;
      s.vx = (R() - 0.5) * 0.3;
      s.vz = (R() - 0.5) * 0.3;
      s.vy = 1.2 + R() * 1.4;
      s.max = 0.5 + R() * 0.5;
    }
  };
  const SIZE = { shaft: [0.16, 0.14], snow: [0.12, 0.12], spark: [0.16, 0.22], flame: [0.7, 0.5] };
  const COLOR = { shaft: [0.85, 0.94, 1.0], snow: [0.7, 0.82, 0.92], spark: [0.75, 0.95, 1.0] };
  for (let k = 0; k < N; k++) {
    const F = clock.fixed(k);
    const kind = state[k].kind;
    col.set(kind === 'flame' ? (k % 3 === 0 ? [0.75, 0.97, 1.0] : [0.25, 0.7, 1.0]) : COLOR[kind], k * 3);
    const [s0, s1] = SIZE[kind];
    size[k] = s0 + F() * s1;
    state[k].phase = F() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  const glowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    uniforms: { uScale: { value: 600 } },
    vertexShader: `
      attribute vec3 color; attribute float aSize; attribute float aLife; uniform float uScale;
      varying vec3 vCol; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; vCol = color; vA = aLife; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; float a = pow(max(0.0, 1.0 - d), 1.5) * vA; gl_FragColor = vec4(vCol * a, a); }`,
  });
  const glitter = new THREE.Points(geo, glowMat);
  glitter.frustumCulled = false;
  glitter.renderOrder = 6;
  group.add(glitter);

  // A faint glow along every crevasse lip, from the light far below.
  const lipPos = [];
  for (let i = 0; i < W * D; i++) {
    if (!deep[i]) continue;
    lipPos.push(OX + (i % W) + 0.5, FLOOR - 0.6, OZ + Math.floor(i / W) + 0.5);
  }
  const lipGeo = new THREE.BufferGeometry();
  lipGeo.setAttribute('position', new THREE.Float32BufferAttribute(lipPos, 3));
  lipGeo.setAttribute('color', new THREE.Float32BufferAttribute(lipPos.map((_, k) => [0.2, 0.55, 1.0][k % 3]), 3));
  lipGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(new Array(lipPos.length / 3).fill(1.7), 1));
  lipGeo.setAttribute('aLife', new THREE.Float32BufferAttribute(new Array(lipPos.length / 3).fill(0.35), 1));
  const lip = new THREE.Points(lipGeo, glowMat);
  lip.renderOrder = 5;
  group.add(lip);

  /* -------------------------------- cold mist -------------------------------- */
  // Mist rises out of the crevasses and creeps across the lake and the floor of the hall.
  const mistSrc = [
    ...V.crevasses.flatMap(([cx, cz, cr]) => [0, 1, 2].map(() => ({ x: OX + cx, z: OZ + cz, r: cr * 0.8, y: FLOOR - 1.5, rise: 0.9 }))),
    ...Array.from({ length: 6 }, () => ({ x: V.lake.x, z: V.lake.z, r: V.lake.r, y: LAKE_H + 0.2, rise: 0.12 })),
    ...FALLS.map((f) => ({ x: f.x, z: f.z + 1.5, r: 1.5, y: FLOOR + 0.2, rise: 0.25 })),
    { x: V.throne.x, z: V.throne.z + 5, r: 6, y: FLOOR + 0.3, rise: 0.1 },
  ];
  const MIST = 80;
  const mPos = new Float32Array(MIST * 3);
  const mSize = new Float32Array(MIST);
  const mLife = new Float32Array(MIST);
  const mState = Array.from({ length: MIST }, (_, k) => ({ src: mistSrc[k % mistSrc.length] }));
  const mistBits = new ClockBits(MIST, 0x1ce1);
  const mistRespawn = (k) => {
    const s = mState[k];
    const R = mistBits.r;
    const a = R() * Math.PI * 2;
    const r = R() * s.src.r;
    s.x = s.src.x + Math.cos(a) * r;
    s.z = s.src.z + Math.sin(a) * r;
    s.y = s.src.y;
    s.vx = (R() - 0.5) * 0.6;
    s.vz = (R() - 0.5) * 0.6;
    s.vy = s.src.rise * (0.6 + R() * 0.8);
    s.max = 7 + R() * 6;
  };
  // Mist drifts in straight lines, so it is placed outright.
  const mistMove = (s, dt) => {
    s.age += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
  };
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  mistGeo.setAttribute('aSize', new THREE.BufferAttribute(mSize, 1));
  mistGeo.setAttribute('aLife', new THREE.BufferAttribute(mLife, 1));
  const mistMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uScale: { value: 600 } },
    vertexShader: `
      attribute float aSize; attribute float aLife; uniform float uScale; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; vA = aLife; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.0) * vA;
        gl_FragColor = vec4(vec3(0.86, 0.94, 1.0), a); }`,
  });
  const mist = new THREE.Points(mistGeo, mistMat);
  mist.frustumCulled = false;
  mist.renderOrder = 7;
  group.add(mist);

  const walk = new Uint8Array(W * D);
  for (let i = 0; i < W * D; i++) walk[i] = open[i] && !deep[i] ? 1 : 0;

  const minimap = paintIceMap(open, lake, deep);

  return {
    kind: 'ice',
    name: V.name,
    banner: V.banner,
    group,
    origin: { x: OX, z: OZ },
    w: W,
    d: D,
    minimap,
    lights,
    nest: { x: V.nest.x, z: V.nest.z },
    spawn: { x: V.spawn.x, z: V.spawn.z },
    exitZ: gateZ,
    gateX,
    outside: { x: V.outer.landing.x, y: 0, z: V.outer.landing.z },
    outerGate: V.outer.gate,
    /** Where a hunter is when they come back out, for the area banner. */
    area: 'Rimefang Mesa',
    areaBanner: ['Home of the Yetis', 'Rimefang Mesa'],
    hint: 'The Frozen Throne — walk into the gate',
    enterNote: 'Giant Snow Wolves guard the ice cave. The Yeti King waits on his frozen throne.',
    /** What stands where: the Giant Snow Wolves along the cave, then the Yeti King before his throne. */
    posts: [
      ...V.wolves.map(([x, z]) => ({ type: 'giantsnowwolf', x, z, delay: 45 })),
      { type: 'yetiking', x: V.nest.x, z: V.nest.z, delay: 120 },
    ],
    state: [],
    cool: 0,
    respawn: 0,
    hinted: false,
    heightAt: sample,
    contains(x, z) {
      return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
    },
    walkable(x, z) {
      const lx = Math.floor(x - OX);
      const lz = Math.floor(z - OZ);
      if (lx < 0 || lz < 0 || lx >= W || lz >= D) return false;
      return walk[lz * W + lx] === 1;
    },
    /** Moves the snow, the glints, the flames and the mist. Called every frame while the den is on screen. */
    update(dt) {
      if (!group.visible) return;
      uTime.value += dt;
      const T = worldSeconds();
      const move = (s, dt) => {
        s.age += dt;
        if (s.kind === 'shaft' || s.kind === 'snow') {
          // Flakes sway as they fall.
          s.x += Math.sin(s.age * 1.3 + s.phase) * 0.35 * dt;
          s.z += Math.cos(s.age * 1.1 + s.phase) * 0.35 * dt;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
      };
      for (let k = 0; k < N; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if ((s.kind === 'shaft' || s.kind === 'snow') && s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const u = Math.min(1, s.age / s.max);
        life[k] = s.kind === 'spark' ? Math.pow(Math.sin(u * Math.PI), 3) * 0.95
          : s.kind === 'flame' ? (1 - u) * 0.9
            : s.kind === 'shaft' ? Math.min(1, u * 6) * 0.85
              : Math.sin(u * Math.PI) * 0.6;
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
      for (let k = 0; k < MIST; k++) {
        const s = mState[k];
        mistBits.tick(k, s, T, mistRespawn, mistMove);
        const u = s.age / s.max;
        mPos[k * 3] = s.x;
        mPos[k * 3 + 1] = s.y;
        mPos[k * 3 + 2] = s.z;
        mSize[k] = 2.4 + u * 6;
        mLife[k] = Math.sin(u * Math.PI) * 0.26;
      }
      mistGeo.attributes.position.needsUpdate = true;
      mistGeo.attributes.aSize.needsUpdate = true;
      mistGeo.attributes.aLife.needsUpdate = true;
    },
  };
}

function paintIceMap(open, lake, deep) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    let rgb = [34, 52, 74];
    if (deep[i]) rgb = [8, 18, 36];
    else if (lake[i]) rgb = [120, 196, 236];
    else if (open[i]) rgb = [196, 222, 240];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#7fe8ff';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}

export const ICE_COLORS = ICE;
