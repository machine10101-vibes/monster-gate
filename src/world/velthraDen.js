import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { bundle } from './models.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { VELTHRA_DEN as V } from '../data/velthraDen.js';
import { VEL } from '../data/velthra.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));

/** Loam, root and moss. */
const EARTH = { loam: 0x3a2a1c, loamLo: 0x261a12, root: 0x5a4028, rootLo: 0x3a2818, moss: 0x3e6a26 };

const entryHall = (x, z) => x >= 39 && x < 52 && z >= 165 && z < D;

/**
 * The hollow's floor plan: open ground (the root tunnel, its chambers, the great hollow and the entry hall), with the
 * root columns standing in the hollow, and the shallow sap pools. Pure, so tests can check it.
 */
export function planVelthraDen() {
  const open = new Uint8Array(W * D);
  const hall = new Uint8Array(W * D);
  const pool = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 91);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.9;
      for (const [px, pz, pr] of V.hollows) if (Math.hypot(cx - px, cz - pz) < pr + n * 0.9) isOpen = true;
      if (entryHall(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, (cz - hz) * 1.05) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        hall[i] = 1;
      }
      for (const [px, pz, pr] of V.pillars) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) hall[i] = 0;
      for (const [px, pz, pr] of V.pools) if (isOpen && Math.hypot(cx - px, cz - pz) < pr) pool[i] = 1;
    }
  }
  return { open, hall, pool };
}

/* ------------------------------- voxel helpers ------------------------------- */

/** A round solid swept along points [x, y, z] (voxel units); r(t) radius, col(t, d, x, y, z) colour or null. */
function tubeM(M, pts, r, col, glow = false) {
  const n = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0;
    const [cx, cy, cz] = pts[i];
    const rr = typeof r === 'function' ? r(t) : r;
    const m = Math.ceil(rr) + 1;
    for (let z = Math.floor(cz - m); z <= cz + m; z++)
      for (let y = Math.floor(cy - m); y <= cy + m; y++)
        for (let x = Math.floor(cx - m); x <= cx + m; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy, z + 0.5 - cz);
          if (d > rr) continue;
          const v = col(t, d / rr, x, y, z);
          if (v == null) continue;
          if (typeof v === 'object') M.set(x, y, z, v.c, !!v.g);
          else M.set(x, y, z, v, glow);
        }
  }
}

const bezier = (a, b, c, n) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  const u = 1 - t;
  return [0, 1, 2].map((k) => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k]);
});

/** Elm bark: grey-brown with dark vertical fissures, a silvered crown on each plate, moss on the upper side. */
function bark(x, y, z, up = 0, seed = 1) {
  const fiss = Math.abs(Math.sin(x * 0.9 + Math.sin(y * 0.21 + z * 0.3) * 2.2 + z * 0.7)) < 0.22;
  if (fiss) return J(VEL.barkLo, x, y, z, seed, 0.05);
  if (up > 0.55 && hash3(x >> 1, y >> 1, z >> 1, seed + 1) > 0.45) return J(hash3(x, y, z, seed + 2) > 0.7 ? VEL.mossHi : VEL.moss, x, y, z, seed + 3, 0.06);
  const h = hash3(x >> 1, y >> 2, z >> 1, seed + 4);
  return J(h > 0.85 ? VEL.barkSilver : h > 0.55 ? VEL.barkMid : h > 0.2 ? VEL.bark : VEL.barkHi, x, y, z, seed + 5, 0.05);
}

/** A briar vine spiralling round a tube centre line, with rose-tipped thorns. */
function briar(M, pts, R, turns, phase, seed) {
  const n = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [cx, cy, cz] = pts[i];
    const a = phase + t * turns * Math.PI * 2;
    const rr = typeof R === 'function' ? R(t) : R;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr * 0.9;
    const z = cz + Math.sin(a) * rr * 0.4;
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]]) M.set(x + dx, y + dy, z + dz, J(i % 7 === 0 ? VEL.thornHi : VEL.thorn, x, y, z, seed, 0.05));
    if (hash3(i, seed, 3, 701) > 0.86) {
      const ox = Math.cos(a) * 1.5;
      const oy = Math.sin(a) * 1.5;
      M.set(x + ox, y + oy, z, VEL.thornHi);
      M.set(x + ox * 2, y + oy * 2, z, VEL.rose);
    }
  }
}

/** A hanging flower: a crimson bell of petals with a glowing amber heart, on a thin stem. */
function hangingBloom(M, x, y, z, len, seed) {
  for (let k = 0; k < len; k++) M.set(x + Math.round(Math.sin(k * 0.6 + seed) * 0.6), y - k, z, k % 3 ? VEL.leaf : VEL.leafLo);
  const by = y - len;
  for (let dy = -3; dy <= 0; dy++)
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        const r = 1.4 + (-dy) * 0.55;
        const d = Math.hypot(dx, dz);
        if (d > r || d < r - 1.3) continue;
        const lip = dy === -3;
        M.set(x + dx, by + dy, z + dz, lip ? VEL.petalLip : J(hash3(dx, dy, dz, seed) > 0.6 ? VEL.petalHi : VEL.petal, dx, dy, dz, seed, 0.05));
      }
  M.set(x, by - 1, z, VEL.sapHi, true);
  M.set(x, by - 2, z, VEL.sap, true);
}

/* ------------------------------- voxel props ------------------------------- */

/**
 * A briar arch over the root tunnel: two gnarled elm roots climb from the floor on either side, cross overhead and
 * twist together, wound in thorn vines, with crimson flowers hanging from the crown and amber sap weeping from the bark.
 */
function buildRootArch(seed) {
  const L = 76;
  const H = 52;
  const T = 18;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const sides = [
    bezier([6, 0, zc - 2], [2 + seed, H * 0.9, zc + 1], [L * 0.62, H - 7, zc], 70),
    bezier([L - 6, 0, zc + 2], [L - 2 - seed, H * 0.95, zc - 1], [L * 0.38, H - 6, zc], 70),
  ];
  sides.forEach((pts, s) => {
    tubeM(M, pts, (t) => 5.2 - t * 2.6 + (t < 0.06 ? (0.06 - t) * 40 : 0), (t, d, x, y, z) => (d < 0.6 ? null : bark(x, y, z, y > H * 0.7 ? 0.8 : 0.2, 710 + s)));
    briar(M, pts, (t) => 5.4 - t * 2.4, 4.5, s * 1.7, 711 + s);
    // Sap weeping from a split in the bark.
    for (let i = 8; i < pts.length; i += 17) {
      const [x, y, z] = pts[i];
      for (let k = 0; k < 4; k++) M.set(x + (s ? -4 : 4) * (1 - i / 140), y - k, z + 3.2, k < 2 ? VEL.sapHi : VEL.sap, true);
    }
  });
  // Smaller rootlets hanging from the crown, some ending in flowers.
  for (let k = 0; k < 9; k++) {
    const x = 16 + k * 5.5 + hash3(k, seed, 1, 712) * 3;
    const top = H - 8 - Math.abs(x - L / 2) * 0.25;
    const len = 5 + Math.round(hash3(k, seed, 2, 713) * 9);
    const z = zc + (hash3(k, seed, 3, 714) - 0.5) * 8;
    for (let y = 0; y < len; y++) M.set(x + Math.sin(y * 0.4 + k) * 0.8, top - y, z, J(y > len - 2 ? VEL.root : VEL.barkLo, x, y, z, 715, 0.06));
    if (k % 2 === 0) hangingBloom(M, Math.round(x), Math.round(top - len), Math.round(z), 3, seed * 10 + k);
  }
  // Leaves along the top.
  for (let k = 0; k < 60; k++) {
    const x = 10 + hash3(k, seed, 4, 716) * (L - 20);
    const y = H - 6 - Math.abs(x - L / 2) * 0.22 + hash3(k, seed, 5, 717) * 5;
    const z = 2 + hash3(k, seed, 6, 718) * (T - 4);
    const c = hash3(k, seed, 7, 719) > 0.6 ? VEL.leafHi : VEL.leaf;
    M.set(x, y, z, c);
    M.set(x + 1, y, z, c);
    M.set(x, y, z + 1, VEL.leafLo);
  }
  return bundle([[M, 0.16, L / 2, 0, T / 2]]);
}

/**
 * One of the great roots that vault the hollow: it climbs out of the wall, arches up and in toward the trunk overhead
 * and thins as it goes, bark crusted in moss on its back, a briar wound round it and flowers hanging off its belly.
 */
function buildVaultRib(seed) {
  const L = 100;
  const H = 82;
  const T = 22;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const pts = bezier([4, 0, zc], [8 + seed * 3, H * 0.92, zc + (seed % 2 ? 3 : -3)], [L - 4, H - 8, zc], 120);
  tubeM(M, pts, (t) => 7.2 - t * 4.4 + (t < 0.05 ? (0.05 - t) * 70 : 0), (t, d, x, y, z) => (d < 0.55 ? null : bark(x, y, z, d > 0.75 && t > 0.35 ? 0.9 : 0.3, 720 + seed)));
  briar(M, pts, (t) => 7.4 - t * 4.2, 6, seed, 721 + seed);
  for (let i = 30; i < pts.length - 6; i += 13) {
    const [x, y, z] = pts[i];
    const r = 7.2 - (i / 120) * 4.4;
    if (hash3(i, seed, 1, 722) > 0.4) hangingBloom(M, Math.round(x), Math.round(y - r), Math.round(z + (hash3(i, seed, 2, 723) - 0.5) * 6), 3 + Math.round(hash3(i, seed, 3, 724) * 8), i + seed);
    else for (let k = 0; k < 6; k++) M.set(x, y - r - k, z, k > 3 ? VEL.sap : VEL.sapHi, k > 2);
  }
  return bundle([[M, 0.25, 0, 0, T / 2]]);
}

/**
 * Velthra's throne of thorns: a great seat woven of blackthorn briar on a dais of roots, its back a fan of huge
 * thorns tipped in rose-red, hung with crimson blooms whose hearts weep glowing sap.
 */
function buildThrone() {
  const L = 96;
  const H = 96;
  const T = 60;
  const M = new VoxelModel(L, H, T);
  const cx = L / 2;
  // The dais: a mound of tangled roots.
  for (let z = 0; z < T; z++)
    for (let x = 0; x < L; x++) {
      const d = Math.hypot((x + 0.5 - cx) / 46, (z + 0.5 - 30) / 28);
      if (d > 1) continue;
      const top = Math.round((1 - d * d) * 9 + vnoise(x * 0.2, z * 0.2, 731) * 3);
      for (let y = 0; y < top; y++) M.set(x, y, z, bark(x, y, z, y === top - 1 ? 0.8 : 0, 732));
    }
  // The seat and its arms.
  for (let z = 18; z < 44; z++)
    for (let x = 26; x < 70; x++)
      for (let y = 9; y < 22; y++) {
        const arm = x < 31 || x > 64;
        if (!arm && y > 15) continue;
        if (arm && y > 21 - (z < 22 ? 0 : 0)) continue;
        M.set(x, y, z, (x + y + z) % 5 === 0 ? J(VEL.thornHi, x, y, z, 733) : J(VEL.thorn, x, y, z, 734, 0.05));
      }
  // A cushion of moss and petals in the seat.
  for (let z = 22; z < 42; z++) for (let x = 32; x < 64; x++) M.set(x, 16, z, hash3(x, 16, z, 735) > 0.75 ? VEL.petal : J(VEL.moss, x, 16, z, 736));
  // The back: woven briars rising in a fan of great thorns.
  for (let k = 0; k < 13; k++) {
    const a = -1.25 + (k / 12) * 2.5;
    const len = 52 + Math.cos(a * 1.2) * 26 + hash3(k, 1, 1, 737) * 8;
    const base = [cx + Math.sin(a) * 10, 14, 20];
    const tip = [cx + Math.sin(a) * len * 0.62, 14 + Math.cos(a) * len, 12 - Math.abs(a) * 4];
    const mid = [(base[0] + tip[0]) / 2, (base[1] + tip[1]) / 2, 22];
    const pts = bezier(base, mid, tip, 60);
    tubeM(M, pts, (t) => 4.2 * (1 - t) + 0.6, (t, d, x, y, z) => (t > 0.9 ? VEL.roseHi : t > 0.8 ? VEL.rose : d > 0.7 && (x + y) % 6 === 0 ? VEL.thornHi : J(VEL.thorn, x, y, z, 738, 0.05)));
    // Smaller thorns off each great one.
    for (let i = 10; i < 50; i += 9) {
      const [x, y, z] = pts[i];
      const s = i % 18 ? 1 : -1;
      tubeM(M, bezier([x, y, z], [x + s * 4, y + 2, z + 1], [x + s * 7, y + 6, z + 2], 10), (t) => 1.6 * (1 - t) + 0.4, (t) => (t > 0.7 ? VEL.rose : VEL.thornHi));
    }
  }
  // Crimson blooms on the back and the arms, their hearts full of glowing sap.
  const bloom = (bx, by, bz, r, seed) => {
    for (let z = -r; z <= r; z++)
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
          const d = Math.hypot(x, y * 1.1, z);
          if (d > r) continue;
          const a = Math.atan2(y, x);
          const petal = Math.cos(a * 5 + seed) > -0.2 || d < r * 0.45;
          if (!petal) continue;
          if (z < -1 && d > r * 0.5) continue;
          const heart = d < r * 0.32;
          M.set(bx + x, by + y, bz + z, heart ? (d < r * 0.18 ? VEL.sapHi : VEL.sap) : d > r * 0.85 ? VEL.petalLip : J(d > r * 0.6 ? VEL.petalHi : VEL.petal, x, y, z, seed, 0.05), heart);
        }
  };
  bloom(cx, 62, 22, 8, 1);
  bloom(cx - 20, 48, 20, 6, 2);
  bloom(cx + 20, 48, 20, 6, 3);
  bloom(cx - 32, 30, 22, 5, 4);
  bloom(cx + 32, 30, 22, 5, 5);
  bloom(28, 24, 40, 4, 6);
  bloom(68, 24, 40, 4, 7);
  // Sap running down from the great bloom.
  for (let y = 20; y < 54; y++) if (y % 4) M.set(cx + Math.round(Math.sin(y * 0.3) * 1.5), y, 26, y % 4 === 1 ? VEL.sapHi : VEL.sap, true);
  return bundle([[M, 0.14, cx, 0, 30]]);
}

/** A pool of glowing sap: a flat amber disc with a brighter heart and a few bubbles. */
function buildSapPool(r, seed) {
  const S = Math.ceil(r * 2 / 0.2) + 4;
  const M = new VoxelModel(S, 2, S);
  const c = S / 2;
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c) * 0.2;
      const edge = r + (vnoise(x * 0.15, z * 0.15, seed) - 0.5) * 0.6;
      if (d > edge) continue;
      const rim = d > edge - 0.3;
      M.set(x, 0, z, rim ? J(VEL.sapLo, x, 0, z, seed) : d < r * 0.4 ? VEL.sapHi : VEL.sap, !rim);
      if (!rim && hash3(x, 1, z, seed) > 0.985) M.set(x, 1, z, VEL.sapHi, true);
    }
  return bundle([[M, 0.2, c, 0, c]]);
}

/* ------------------------------- the den ------------------------------- */

/**
 * The Briarheart Hollow. A map of its own, far from the overworld: a tunnel of elm roots under briar arches, lit
 * by glowing sap, fungi and fireflies, guarded by Thornlings, winds north into the great hollow inside the elm's
 * root bowl. Velthra, the Briar Queen, waits there before her throne of thorns.
 */
export function buildVelthraDen(world) {
  const { open, hall, pool } = planVelthraDen();
  const H = new Float32Array(W * D);
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 92);
      const patch = vnoise(x * 0.17, z * 0.17, 93) * 0.7 + vnoise(x * 0.5, z * 0.5, 94) * 0.3;
      let h = FLOOR + n * 0.06;
      // A mossy loam floor, matted with fallen petals near the hollow.
      let tile = patch > 0.58 ? TILE.GRASS : patch < 0.3 ? TILE.DIRT : TILE.MOSS_STONE;
      let r = 0.62 + patch * 0.12;
      let g = 0.7 + patch * 0.2;
      let b = 0.5;
      if (tile === TILE.DIRT) {
        r = 0.8;
        g = 0.68;
        b = 0.56;
      }
      if (hall[i]) {
        // Under the shaft of light the floor is bright moss and flowers.
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const lit = Math.max(0, 1 - cd / 12);
        if (lit > 0.2 && patch > 0.4) tile = TILE.FLOWER_GRASS;
        r += lit * 0.25;
        g += lit * 0.32;
        b += lit * 0.12;
      }
      if (pool[i]) {
        h = FLOOR - 0.12;
        tile = TILE.DIRT;
        r = 1.3;
        g = 0.8;
        b = 0.3;
      }
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        const strata = vnoise(x * 0.13, z * 0.11, 95) * 0.65 + vnoise(x * 0.45, z * 0.45, 96) * 0.35;
        h = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 97) * 1.4;
        // Round the hollow the root bowl climbs in tiers to the trunk; the root columns stand as tall.
        if (cd < V.hall.r) h = 15 + n * 1.5;
        else if (z < hz + V.hall.r + 6 && beyond < 14) h = (beyond < 2 ? 9 : beyond < 5 ? 13 : 17) + vnoise(x * 0.3, z * 0.3, 98) * 1.2;
        // Packed earth threaded with roots, mossy on the ledges.
        tile = strata > 0.64 ? TILE.MOSS_STONE : strata < 0.34 ? TILE.GRASS : TILE.DIRT;
        r = tile === TILE.DIRT ? 0.66 + strata * 0.1 : 0.5;
        g = tile === TILE.DIRT ? 0.54 + strata * 0.08 : 0.66 + strata * 0.1;
        b = tile === TILE.DIRT ? 0.44 : 0.4;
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
  group.name = 'velthra-den';
  group.add(land);
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return WALL;
    return H[lz * W + lx];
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
  const m = world.models;

  /* ------------------------------ briar arches ------------------------------ */
  // An arch of roots and thorns spans the tunnel every dozen strides or so, set square across the way (spaced out so
  // the follow camera is seldom behind one).
  const arches = [buildRootArch(1), buildRootArch(2)];
  let archN = 0;
  const archGroups = [];
  const archSight = [];
  for (let k = 0; k < V.path.length - 1; k++) {
    const [ax, az] = V.path[k];
    const [bx, bz] = V.path[k + 1];
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = 5; s < len - 2; s += 14) {
      const t = s / len;
      const lx = ax + (bx - ax) * t;
      const lz = az + (bz - az) * t;
      if (V.hollows.some(([px, pz, pr]) => Math.hypot(lx - px, lz - pz) < pr + 1)) continue;
      const along = Math.atan2(bx - ax, bz - az);
      const g = add(arches[archN % 2], OX + lx, FLOOR - 0.3, OZ + lz, along, 1);
      g.name = 'velthra-briar-arch';
      archGroups.push(g);
      archSight.push({ g, line: archLine(g) });
      // The arch's feet stand just inside the tunnel walls.
      const nx = Math.cos(along);
      const nz = -Math.sin(along);
      for (const sd of [-1, 1]) world.circle(OX + lx + nx * sd * 5.4, OZ + lz + nz * sd * 5.4, 0.9);
      if (archN % 2 === 0) lights.push({ x: OX + lx, y: FLOOR + 4.5, z: OZ + lz, color: 0xff6a7a });
      archN++;
    }
  }

  /* --------------------------- fungi and undergrowth --------------------------- */
  // Giant fungi grow from the foot of the walls; small glowing ones cluster round them. Ferns and roots fill the rest.
  let fungi = 0;
  let small = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i] || pool[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge) continue;
      const n = noise(x, z, 99);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (n < 0.06 && fungi < 34) {
        const big = m.bigMush[(fungi * 3) % m.bigMush.length];
        add(big, wx, sample(wx, wz), wz, n * 80, 1.4 + (fungi % 3) * 0.45);
        world.circle(wx, wz, 0.8);
        if (fungi % 3 === 0) lights.push({ x: wx, y: FLOOR + 2.4, z: wz, color: fungi % 2 ? 0x9a7aff : 0x7aff9a });
        fungi++;
      } else if (n < 0.2 && small < 120) {
        const list = small % 3 === 0 ? m.mushGlow : small % 3 === 1 ? m.ferns : m.tuftsForest;
        add(list[small % list.length], wx, sample(wx, wz), wz, n * 40, 1 + (small % 4) * 0.25);
        small++;
      }
    }
  }
  // Old stumps and fallen logs in the chambers, and a scatter of glow caps in the middle of each.
  for (const [px, pz, pr] of V.hollows) {
    for (let k = 0; k < 5; k++) {
      const a = k * 1.4 + px * 0.2;
      const lx = Math.floor(px + Math.cos(a) * (pr - 2.4));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 2.4));
      if (!cellOpen(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      const kind = k % 3 === 0 ? m.stumps : k % 3 === 1 ? m.mushGlow : m.logs;
      add(kind[k % kind.length], x, sample(x, z), z, a, k % 3 === 1 ? 1.6 : 1);
      if (k % 3 !== 1) world.circle(x, z, 0.7);
    }
    lights.push({ x: OX + px, y: FLOOR + 2, z: OZ + pz, color: 0xc8ff7a });
  }

  /* ------------------------------ the great hollow ------------------------------ */
  // The roots that vault the hollow, climbing from its rim toward the trunk overhead.
  const ribs = [buildVaultRib(1), buildVaultRib(2)];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3;
    // Not across the mouth of the tunnel (south).
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI / 2) < 0.45) continue;
    const rr = V.hall.r + 1.5;
    const x = V.hall.x + Math.cos(a) * rr;
    const z = V.hall.z + Math.sin(a) * rr;
    // Each rib's local +x runs inward, toward the middle.
    const g = add(ribs[k % 2], x, FLOOR - 0.5, z, Math.atan2(-Math.sin(a), -Math.cos(a)) - Math.PI / 2 + Math.PI / 2, 1);
    g.rotation.y = -a + Math.PI;
    g.name = 'velthra-vault-rib';
  }
  // The root columns that come down to the floor.
  for (const [lx, lz, pr] of V.pillars) {
    world.circle(OX + lx, OZ + lz, pr + 0.9);
    lights.push({ x: OX + lx, y: FLOOR + 2.4, z: OZ + lz + pr + 1, color: VEL.sap });
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + lx;
      add(m.mushGlow[k % m.mushGlow.length], OX + lx + Math.cos(a) * (pr + 0.6), FLOOR, OZ + lz + Math.sin(a) * (pr + 0.6), a, 1.4);
    }
  }
  // Sap pools in the floor.
  for (const [lx, lz, pr] of V.pools) {
    add(buildSapPool(pr, Math.round(lx * 7 + lz)), OX + lx + 0.5, FLOOR - 0.08, OZ + lz + 0.5, lx, 1);
    lights.push({ x: OX + lx, y: FLOOR + 1.2, z: OZ + lz, color: VEL.sap });
  }
  // Pools along the tunnel too.
  for (const [lx, lz] of [[46, 158], [61, 132], [33, 97], [42, 72]]) {
    if (!cellOpen(lx, lz)) continue;
    add(buildSapPool(1.4, lx + lz), OX + lx + 0.5, FLOOR - 0.04, OZ + lz + 0.5, lz, 1);
    lights.push({ x: OX + lx, y: FLOOR + 1, z: OZ + lz, color: VEL.sap });
  }

  /* ------------------------------- the throne ------------------------------- */
  const throne = add(buildThrone(), V.throne.x, FLOOR - 0.6, V.throne.z, 0, 1);
  throne.name = 'velthra-throne';
  for (let dx = -5; dx <= 5; dx += 2) world.circle(V.throne.x + dx, V.throne.z + 0.4, 1.7);
  lights.push({ x: V.throne.x, y: FLOOR + 6, z: V.throne.z + 4, color: 0xff4a5a });
  lights.push({ x: V.throne.x - 6, y: FLOOR + 3, z: V.throne.z + 4, color: VEL.sap });
  lights.push({ x: V.throne.x + 6, y: FLOOR + 3, z: V.throne.z + 4, color: VEL.sap });

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'velthra-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  const exitGate = group.getObjectByName('velthra-den-gate');
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xd8ffb0 });

  /* ------------------------------ the shaft of light ------------------------------ */
  // Green-gold light falls through the hollow trunk overhead in a broad shaft.
  const shaftMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      void main(){
        float ray = 0.55 + 0.45 * sin(vUv.x * 36.0 + sin(uTime * 0.25 + vUv.x * 7.0) * 2.0);
        float a = smoothstep(0.0, 0.25, vUv.y) * (1.0 - vUv.y * 0.35) * ray * 0.11;
        gl_FragColor = vec4(vec3(0.82, 1.0, 0.55) * a, a);
      }`,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(6, 10, 28, 24, 1, true), shaftMat);
  shaft.position.set(V.hall.x, FLOOR + 14, V.hall.z - 2);
  shaft.name = 'velthra-light-shaft';
  shaft.renderOrder = 5;
  group.add(shaft);
  lights.push({ x: V.hall.x, y: FLOOR + 7, z: V.hall.z - 2, color: 0xd8ff9a });

  /* ------------------------------- particles ------------------------------- */
  // Fireflies blinking through the tunnel, and pollen drifting down the shaft of light.
  const BITS = 280;
  const openCells = [];
  const hallCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i]) continue;
    openCells.push(i);
    if (hall[i] && Math.hypot((i % W) + 0.5 - hx, Math.floor(i / W) + 0.5 - hz) < 11) hallCells.push(i);
  }
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x7e17);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.pollen = k % 3 === 0;
    const cells = s.pollen ? hallCells : openCells;
    const i = cells[Math.floor(R() * cells.length)];
    s.x = OX + (i % W) + R();
    s.z = OZ + Math.floor(i / W) + R();
    s.y = s.pollen ? FLOOR + 8 + R() * 14 : FLOOR + 0.5 + R() * 3.5;
    s.vy = s.pollen ? -(0.5 + R() * 0.7) : (R() - 0.5) * 0.4;
    s.max = s.pollen ? 9 + R() * 5 : 3 + R() * 5;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    col.set(k % 3 === 0 ? [1.0, 0.9, 0.45] : k % 3 === 1 ? [0.7, 1.0, 0.35] : [1.0, 0.78, 0.3], k * 3);
    size[k] = k % 3 === 0 ? 0.05 + F() * 0.05 : 0.1 + F() * 0.1;
    state[k].phase = F() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  const bitMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: 600 } },
    vertexShader: `
      attribute vec3 color; attribute float aSize; attribute float aLife; uniform float uScale;
      varying vec3 vCol; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aSize * uScale / -mv.z; vCol = color; vA = aLife; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying vec3 vCol; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard; float a = vA * (1.0 - d * 1.6); gl_FragColor = vec4(vCol * a, a); }`,
  });
  const bits = new THREE.Points(geo, bitMat);
  bits.frustumCulled = false;
  bits.renderOrder = 6;
  group.add(bits);

  const minimap = paintBriarMap(open, hall, pool);

  return {
    kind: 'velthra',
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
    area: 'Elmstead Wood',
    areaBanner: ['Falenstine Marches', 'Elmstead Wood'],
    hint: `The Briarheart Hollow — the lair of Velthra, the Briar Queen. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Thornlings nest among the roots. Velthra, the Briar Queen, waits in the hollow under the elm. Read the ground: her thorns come up out of it.',
    /** What stands where: the Thornlings along the root tunnel, then Velthra in the great hollow. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'thornling', x, z, delay: 30 })),
      { type: 'velthra', x: V.nest.x, z: V.nest.z, delay: 120 },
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
      return open[lz * W + lx] === 1;
    },
    /**
     * Drifts the fireflies and the pollen. Called every frame while the hollow is on screen. `at` is the hunter: the
     * briar arch over them (and the next one back, where the follow camera looks down through it) steps aside.
     */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      // And one that stands between the camera and the hunter further off.
      if (at && game?.camera) stepAside(archSight, game.camera.position, at, 3.6);
      // The exit gate stands between a hunter who has just arrived and the camera behind them: it steps aside
      // while the camera is on its far side (as in the Drowned Fen).
      if (exitGate && game?.camera) exitGate.visible = game.camera.position.z < gateZ - 0.6;
      shaftMat.uniforms.uTime.value += dt;
      const T = worldSeconds();
      const move = (s, dt) => {
        s.age += dt;
        const wob = s.pollen ? 0.3 : 0.7;
        s.x += Math.sin(s.age * 1.7 + s.phase) * wob * dt;
        s.y += (s.vy + (s.pollen ? 0 : Math.sin(s.age * 2.3 + s.phase) * 0.3)) * dt;
        s.z += Math.cos(s.age * 1.3 + s.phase) * wob * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if (s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const fade = Math.sin(Math.min(1, s.age / s.max) * Math.PI);
        // Fireflies blink; pollen just glints.
        life[k] = s.pollen ? fade * 0.55 : fade * (0.35 + 0.65 * Math.max(0, Math.sin(s.age * 5 + s.phase * 3)));
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

function paintBriarMap(open, hall, pool) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = pool[i] ? [255, 170, 60] : hall[i] ? [120, 160, 80] : open[i] ? [92, 120, 64] : [40, 30, 22];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#c4243e';
  ctx.fillRect(V.throne.x - OX - 3, V.throne.z - OZ - 1, 6, 3);
  ctx.fillStyle = '#ffa424';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}

