import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { archLine, stepAside } from './denSight.js';
import { markGateDressing } from './gateClearing.js';
import { bundle } from './models.js';
import { buildSculptedRock } from './rockSculpt.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { SOBEKAR_DEN as V } from '../data/sobekarDen.js';
import { SOBEK as C } from '../data/sobekar.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const WATER = FLOOR + V.water;
const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];

/** Old bone, moss, fern, mud, sandstone and egg colours of the basin. */
const BONE = { lo: 0x8a7c5c, mid: 0xb8aa84, hi: 0xd8ccaa, pale: 0xeee6cc, crack: 0x4a4030, stain: 0x6e6a44 };
const MOSS = { lo: 0x1e4a22, mid: 0x2e6e2c, hi: 0x4c9a3a, pale: 0x86c24e };
const FERN = { lo: 0x14401e, mid: 0x1f6a2c, hi: 0x38963a, tip: 0x7cc84c };
const MUD = { lo: 0x2a2018, mid: 0x44321f, hi: 0x5e482c, stick: 0x7a6038, stickLo: 0x4c3a22 };
const EGG = { lo: 0xb4a888, mid: 0xdcd2b4, hi: 0xf4eeda, speck: 0x3a8a80, speckLo: 0x285a58, yolk: 0xe8b040 };
const TRUNK = { lo: 0x2e2416, mid: 0x4a3a22, hi: 0x6a5632, scale: 0x1e1810 };

const entryHall = (x, z) => x >= 39 && x < 52 && z >= 165 && z < D;

/**
 * The basin's floor plan: open ground (the gorge, its nesting grounds, the flooded basin and the entry hall), with
 * the great fossil ribs standing in the basin and the deep pool under the falls left closed. Pure, so tests can check
 * it. `wet` marks the flooded cells (the basin floor and the pool).
 */
export function planSobekarDen() {
  const open = new Uint8Array(W * D);
  const hall = new Uint8Array(W * D);
  const floor = new Uint8Array(W * D);
  const wet = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const px = V.pool.x - OX;
  const pz = V.pool.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 291);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 0.9;
      for (const [fx, fz, fr] of V.hollows) {
        const d = Math.hypot(cx - fx, cz - fz);
        if (d < fr + n * 0.9) isOpen = true;
        if (d < fr - 2.2) floor[i] = 1;
      }
      if (entryHall(x, z)) isOpen = true;
      if (Math.hypot(cx - hx, (cz - hz) * 1.05) < V.hall.r + (n - 0.5) * 1.4) {
        isOpen = true;
        hall[i] = 1;
        wet[i] = 1;
      }
      for (const [qx, qz, qr] of V.posts) if (Math.hypot(cx - qx, cz - qz) < qr) isOpen = false;
      const inPool = Math.hypot(cx - px, cz - pz) < V.pool.r;
      if (inPool) {
        isOpen = false;
        wet[i] = 1;
      }
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) {
        hall[i] = 0;
        floor[i] = 0;
        if (!inPool) wet[i] = 0;
      }
    }
  }
  return { open, hall, floor, wet };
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
const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * (i / n)));

/** Fossil bone: cream gone tan, hairline cracks, a green stain of algae low down and moss on what faces the sky. */
function bone(x, y, z, seed = 1, mossAbove = 999) {
  const crack = Math.abs(Math.sin(x * 0.9 + y * 0.35 + Math.sin(z * 0.6 + seed) * 1.8)) < 0.07;
  if (crack && hash3(x >> 1, y >> 1, z >> 1, seed) > 0.35) return J(BONE.crack, x, y, z, seed + 1, 0.05);
  if (y >= mossAbove && hash3(x, y >> 1, z, seed + 2) > 0.45) return J(pick([MOSS.lo, MOSS.mid, MOSS.hi], hash3(x, y, z, seed + 3)), x, y, z, seed + 4, 0.06);
  const n = vnoise(x * 0.16, y * 0.1, seed + z * 0.13);
  if (y < 7 && hash3(x, y, z, seed + 5) > 0.5 + y * 0.06) return J(BONE.stain, x, y, z, seed + 6, 0.05);
  return J(n > 0.66 ? BONE.pale : n > 0.45 ? BONE.hi : n > 0.24 ? BONE.mid : BONE.lo, x, y, z, seed + 7, 0.04);
}

/** A fern frond laid along pts: a dark rib with leaflets either side that shorten toward the tip. */
function frond(M, pts, reach, seed, cols = FERN) {
  const n = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [x, y, z] = pts[i];
    const a = pts[Math.min(n, i + 1)];
    const b = pts[Math.max(0, i - 1)];
    const dx = a[0] - b[0];
    const dz = a[2] - b[2];
    const l = Math.hypot(dx, dz) || 1;
    const sx = -dz / l;
    const sz = dx / l;
    M.set(x, y, z, J(cols.lo, x, y, z, seed, 0.05));
    if (i % 2) continue;
    const len = reach * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI) * (1 - t * 0.25);
    for (let s = 1; s <= len; s++) {
      const k = s / Math.max(1, len);
      const c = k > 0.75 ? cols.tip : t > 0.6 ? cols.hi : hash3(i, s, seed, 31) > 0.5 ? cols.mid : cols.hi;
      for (const sd of [-1, 1]) M.set(x + sx * s * sd, y - k * k * 1.6, z + sz * s * sd, J(c, x + s * sd, y, z, seed + 1, 0.06));
    }
  }
}

/* --------------------------------- props --------------------------------- */

/**
 * A pair of fossil ribs arching over the gorge: each climbs from the foot of a wall and curves in to a great
 * vertebra overhead, moss on their backs and creepers hanging from them. Model x across the way.
 */
function buildRibArch(seed) {
  const L = 76;
  const H = 64;
  const T = 22;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  for (const dz of [-5, 5]) {
    for (const sd of [-1, 1]) {
      const x0 = L / 2 + sd * (L / 2 - 5);
      const rib = bezier([x0, 0, zc + dz], [x0 + sd * 2, H * 0.95, zc + dz * 0.8], [L / 2 + sd * 5, H - 9, zc + dz * 0.5], 90);
      tubeM(M, rib, (t) => 3.1 - t * 1.2 + Math.sin(t * 20 + seed) * 0.15, (t, d, x, y, z) => bone(x, y, z, 300 + seed, 30 + Math.round(vnoise(x * 0.2, z * 0.2, seed) * 14)));
    }
  }
  // The vertebra: a drum with a tall spine standing on it and a wing either side.
  for (let z = -8; z <= 8; z++)
    for (let y = -5; y <= 5; y++)
      for (let x = -6; x <= 6; x++) {
        if (Math.hypot(x / 6, y / 5) > 1 || Math.abs(z) > 8) continue;
        if (Math.hypot(x, y) < 1.6) continue;
        M.set(L / 2 + x, H - 9 + y, zc + z, bone(L / 2 + x, H - 9 + y, zc + z, 310 + seed, H - 8));
      }
  tubeM(M, line([L / 2, H - 6, zc], [L / 2, H - 1, zc - 2], 10), 1.8, (t, d, x, y, z) => bone(x, y, z, 311 + seed, H - 5));
  for (const sd of [-1, 1]) tubeM(M, line([L / 2 + sd * 5, H - 8, zc], [L / 2 + sd * 11, H - 5, zc + 1], 12), (t) => 2 - t, (t, d, x, y, z) => bone(x, y, z, 312 + seed, H - 7));
  // Creepers hanging off the ribs and the vertebra, some with a pale flower at the end.
  for (let k = 0; k < 11; k++) {
    const x = 14 + Math.round(hash3(k, seed, 1, 313) * (L - 28));
    const z = zc + Math.round((hash3(k, seed, 2, 314) - 0.5) * 12);
    let top = -1;
    for (let y = H - 1; y > H * 0.45; y--) if (M.has(x, y, z)) { top = y; break; }
    if (top < 0) continue;
    const len = 5 + Math.round(hash3(k, seed, 3, 315) * 16);
    for (let s = 1; s <= len; s++) {
      const sway = Math.round(Math.sin(s * 0.5 + k) * 0.7);
      M.set(x + sway, top - s, z, J(s % 4 === 0 ? FERN.tip : s % 2 ? FERN.mid : FERN.lo, x, top - s, z, 316));
      if (s % 3 === 0) M.set(x + sway + (s % 2 ? 1 : -1), top - s, z, J(FERN.hi, x, s, z, 317));
    }
    if (k % 3 === 0) M.set(x + Math.round(Math.sin(len * 0.5 + k) * 0.7), top - len - 1, z, k % 2 ? 0xf6e6f0 : 0xf2c040);
  }
  return bundle([[M, 0.16, L / 2, 0, T / 2]]);
}

/** A raptor nest: a ring of mud, sticks and fern, lined with down, a clutch of speckled eggs in it (one hatched). */
function buildNest(seed) {
  const S = 46;
  const H = 18;
  const M = new VoxelModel(S, H, S);
  const c = S / 2;
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      const a = Math.atan2(z - c, x - c);
      const rim = 16 + Math.sin(a * 5 + seed) * 1.2;
      const h = d < rim - 5 ? 2 : d < rim + 4 ? Math.round(2 + 5 * Math.max(0, 1 - Math.abs(d - rim) / 4.5)) : 0;
      for (let y = 0; y < h; y++) {
        const r = hash3(x, y, z, 320 + seed);
        const stick = Math.abs(Math.sin(a * 9 + y * 1.3 + d * 0.4)) < 0.22;
        M.set(x, y, z, d < rim - 5 ? J(r > 0.6 ? 0xd8c8a0 : r > 0.3 ? 0xb8a67c : MUD.hi, x, y, z, 321) : stick ? J(r > 0.5 ? MUD.stick : MUD.stickLo, x, y, z, 322) : J(r > 0.7 ? MUD.hi : r > 0.3 ? MUD.mid : MUD.lo, x, y, z, 323));
      }
    }
  // Fern laid round the rim.
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + seed;
    const p0 = [c + Math.cos(a) * 14, 7, c + Math.sin(a) * 14];
    const p1 = [c + Math.cos(a + 0.3) * 22, 3, c + Math.sin(a + 0.3) * 22];
    frond(M, bezier(p0, [(p0[0] + p1[0]) / 2, 9, (p0[2] + p1[2]) / 2], p1, 12), 3, 324 + k);
  }
  // The clutch.
  const eggs = 3 + (seed % 3);
  for (let k = 0; k < eggs; k++) {
    const a = (k / eggs) * Math.PI * 2 + seed * 0.7;
    const ex = c + Math.cos(a) * (eggs > 3 ? 5.5 : 4.2);
    const ez = c + Math.sin(a) * (eggs > 3 ? 5.5 : 4.2);
    const hatched = k === 0 && seed % 2 === 1;
    for (let y = 0; y < 9; y++)
      for (let z = -4; z <= 4; z++)
        for (let x = -4; x <= 4; x++) {
          const yy = (y - 3.6) / (y > 3.6 ? 5.2 : 3.8);
          const e = Math.hypot(x / 3.4, yy, z / 3.4);
          if (e > 1) continue;
          if (hatched && (y > 4 + ((x + z + 8) % 3) || e < 0.72)) continue;
          const r = hash3(x + k * 9, y, z, 330 + seed);
          const speck = r > 0.86;
          const lit = x + y * 0.8 - z;
          M.set(ex + x, 2 + y, ez + z, speck ? (r > 0.93 ? EGG.speckLo : EGG.speck) : hatched && e < 0.8 ? EGG.yolk : lit > 3 ? EGG.hi : lit > -2 ? EGG.mid : EGG.lo);
        }
  }
  return bundle([[M, 0.12, c, 0, c]]);
}

/**
 * A boss of amber broken out of the gorge wall: honey-gold lobes, lit from inside, with something small and dark
 * caught in the biggest of them.
 */
function buildAmber(seed) {
  const S = 30;
  const H = 34;
  const M = new VoxelModel(S, H, S);
  const c = S / 2;
  M.ellipsoid(c, 2, c, 11, 4, 10, (x, y, z) => J(hash3(x, y, z, 340) > 0.5 ? 0x5a5040 : 0x443c30, x, y, z, 341));
  const lobes = 3 + (seed % 3);
  for (let k = 0; k < lobes; k++) {
    const a = (k / lobes) * Math.PI * 2 + seed;
    const r = k === 0 ? 0 : 6;
    const h = k === 0 ? 20 + (seed % 3) * 3 : 9 + hash3(k, seed, 1, 342) * 8;
    const w = k === 0 ? 6.5 : 4 + hash3(k, seed, 2, 343) * 1.6;
    const lx = c + Math.cos(a) * r;
    const lz = c + Math.sin(a) * r;
    const lean = [Math.cos(a) * 0.18 * (k ? 1 : 0), Math.sin(a) * 0.18 * (k ? 1 : 0)];
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const rr = w * (0.75 + Math.sin(t * Math.PI) * 0.35) * (t > 0.8 ? 1 - (t - 0.8) * 3.2 : 1);
      for (let z = -8; z <= 8; z++)
        for (let x = -8; x <= 8; x++) {
          // Faceted: a hexagon, not a round.
          const ang = Math.atan2(z, x);
          const hex = Math.hypot(x, z) * Math.cos(((ang + 100 * Math.PI) % (Math.PI / 3)) - Math.PI / 6);
          if (hex > rr) continue;
          const e = hex / rr;
          const px = lx + x + lean[0] * y;
          const pz = lz + z + lean[1] * y;
          const core = e < 0.45;
          const col = core ? (e < 0.2 ? C.amberCore : C.amberHi) : e > 0.85 ? (x - z + y > 2 ? C.amberHi : C.amberLo) : C.amber;
          M.set(px, 3 + y, pz, J(col, x, y, z, 344 + k, 0.04), core || hash3(x, y, z, 345) > 0.6);
        }
    }
    if (k === 0) {
      // The thing caught in it: a long-legged fly, wings spread.
      const fy = 3 + Math.round(h * 0.5);
      for (const [dx, dy] of [[0, 0], [0, 1], [0, -1], [0, 2], [-1, 1], [1, 1], [-2, 2], [2, 2], [-1, -1], [1, -1], [-2, -2], [2, -2]]) M.set(lx + dx, fy + dy, lz + 4, 0x1a120a);
    }
  }
  return bundle([[M, 0.12, c, 0, c]]);
}

/** A cycad: a squat trunk armoured in old leaf scars, a crown of long stiff fronds and an orange cone at the heart. */
function buildCycad(seed) {
  const S = 84;
  const H = 62;
  const M = new VoxelModel(S, H, S);
  const c = S / 2;
  const th = 16 + (seed % 3) * 6;
  for (let y = 0; y < th; y++) {
    const r = 5.2 + Math.sin((y / th) * Math.PI) * 1.1 + (y < 3 ? 1.5 : 0);
    for (let z = -8; z <= 8; z++)
      for (let x = -8; x <= 8; x++) {
        const d = Math.hypot(x, z);
        if (d > r) continue;
        const a = Math.atan2(z, x);
        const dia = (Math.round(a * 5 + y * 0.7) + Math.round(a * 5 - y * 0.7)) % 2 === 0;
        const edge = Math.abs(Math.sin(a * 5 + y * 0.7)) < 0.25 || Math.abs(Math.sin(a * 5 - y * 0.7)) < 0.25;
        M.set(c + x, y, c + z, J(edge ? TRUNK.scale : dia ? TRUNK.hi : TRUNK.mid, x, y, z, 350 + seed, 0.06));
      }
  }
  const n = 12 + (seed % 3) * 2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + seed * 0.4;
    const up = k % 3 === 0 ? 0.9 : k % 3 === 1 ? 0.45 : 0.1;
    const len = 30 + hash3(k, seed, 1, 351) * 8;
    const p0 = [c, th - 1, c];
    const p2 = [c + Math.cos(a) * len, th + up * 16 - (1 - up) * 10, c + Math.sin(a) * len];
    const p1 = [c + Math.cos(a) * len * 0.45, th + 12 + up * 14, c + Math.sin(a) * len * 0.45];
    frond(M, bezier(p0, p1, p2, 54), 5.5, 352 + k + seed * 20, k % 4 === 0 ? { lo: 0x2a4a1a, mid: 0x4a7a2a, hi: 0x76a83a, tip: 0xb8c860 } : FERN);
  }
  // The cone.
  for (let y = 0; y < 9; y++) {
    const r = 3 * Math.sin(((y + 1) / 10) * Math.PI) + 0.6;
    for (let z = -4; z <= 4; z++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, z) <= r) M.set(c + x, th + y, c + z, J((x + z + y) % 2 ? 0xd8782a : 0xa8501a, x, y, z, 359));
  }
  return bundle([[M, 0.13, c, 0, c]]);
}

/** A stand of giant horsetails: jointed green stems taller than a hunter, a whorl of needles at every joint. */
function buildHorsetails(seed) {
  const S = 34;
  const H = 70;
  const M = new VoxelModel(S, H, S);
  const n = 5 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const x = 6 + Math.round(hash3(k, seed, 1, 360) * (S - 12));
    const z = 6 + Math.round(hash3(k, seed, 2, 361) * (S - 12));
    const h = 30 + Math.round(hash3(k, seed, 3, 362) * 36);
    const lean = (hash3(k, seed, 4, 363) - 0.5) * 0.12;
    for (let y = 0; y < h; y++) {
      const joint = y % 7 === 0;
      const px = x + Math.round(lean * y);
      M.set(px, y, z, joint ? 0x1a2a14 : J(y > h - 6 ? 0x9a7a3a : y % 7 < 3 ? 0x3e8a3a : 0x56a848, px, y, z, 364));
      if (y < h - 8) M.set(px + 1, y, z, joint ? 0x1a2a14 : J(0x2e6e30, px, y, z, 365));
      if (joint && y > 6 && y < h - 6) {
        const reach = Math.round(5 * Math.sin((y / h) * Math.PI) + 1);
        for (let s = 1; s <= reach; s++)
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
            if ((dx && dz) && s > reach * 0.7) continue;
            M.set(px + dx * s, y + Math.round(s * 0.55), z + dz * s, J(s === reach ? 0x9ad058 : 0x4c9a3e, px + dx * s, y, z + dz * s, 366));
          }
      }
    }
    // The spore cone at the tip.
    for (let y = 0; y < 5; y++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (Math.abs(dx) + Math.abs(dz) < 2 - (y > 3 ? 1 : 0) + (y === 2 ? 1 : 0)) M.set(x + Math.round(lean * h) + dx, h + y, z + dz, J((y + dx + dz) % 2 ? 0xc89a4a : 0x8a6428, dx, y, dz, 367));
  }
  return bundle([[M, 0.11, S / 2, 0, S / 2]]);
}

/**
 * The skull of a three-horned giant, half sunk in the mud: a broad bony frill, a long brow horn over each empty eye,
 * a short one on the nose and a hooked beak, moss on the frill and fern growing through an eye.
 */
function buildHornSkull(seed) {
  const L = 70;
  const H = 46;
  const T = 60;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const B = (x, y, z) => bone(x, y, z, 370 + seed, 24 + Math.round(vnoise(x * 0.15, z * 0.15, seed + 3) * 12));
  // The frill: a dished shield leaning back, scalloped along its rim.
  for (let z = -27; z <= 27; z++)
    for (let y = 0; y <= 40; y++) {
      const a = Math.atan2(y - 6, z);
      const r = Math.hypot(z / 27, (y - 6) / 34);
      const rim = 1 + Math.sin(a * 11) * 0.035;
      if (r > rim || y < 0) continue;
      const x = 14 - Math.round(r * r * 9) + Math.round(y * 0.22);
      for (let k = 0; k < 3; k++) M.set(x + k, y, zc + z, r > rim - 0.08 ? J(BONE.lo, x, y, z, 371) : B(x + k, y, zc + z));
      // Two windows in the frill, as the real ones had.
      if (Math.hypot((Math.abs(z) - 12) / 6, (y - 20) / 9) < 1) for (let k = 0; k < 3; k++) M.clear(x + k, y, zc + z);
    }
  // The skull proper, running forward to the beak.
  M.ellipsoid(28, 9, zc, 15, 10, 11, B);
  M.ellipsoid(44, 7, zc, 12, 7.5, 7.5, B);
  tubeM(M, bezier([52, 8, zc], [60, 9, zc], [64, 1, zc], 20), (t) => 4.2 - t * 3, (t, d, x, y, z) => B(x, y, z));
  // Eye sockets and nostril.
  for (const sd of [-1, 1]) {
    for (let z = -3; z <= 3; z++) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Math.hypot(x / 4, y / 4, z / 3.4) < 1) M.clear(31 + x, 12 + y, zc + sd * 9.5 + z);
    for (let y = -2; y <= 2; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x / 3, y / 2) < 1) for (let z = 0; z < 3; z++) M.clear(48 + x, 8 + y, zc + sd * (5 + z));
    // Brow horns.
    tubeM(M, bezier([30, 17, zc + sd * 8], [40, 30, zc + sd * 11], [56, 38, zc + sd * 13], 44), (t) => 3.3 - t * 2.9, (t, d, x, y, z) => (t > 0.86 ? J(BONE.pale, x, y, z, 372) : B(x, y, z)));
  }
  tubeM(M, bezier([50, 11, zc], [53, 17, zc], [58, 20, zc], 16), (t) => 2.4 - t * 2, (t, d, x, y, z) => B(x, y, z));
  // Fern growing out through one eye.
  for (let k = 0; k < 4; k++) {
    const a = k * 1.3 + seed;
    frond(M, bezier([31, 12, zc + 10], [33 + Math.cos(a) * 5, 22, zc + 14], [34 + Math.cos(a) * 12, 14 + k * 2, zc + 20 + Math.sin(a) * 6], 20), 3, 373 + k);
  }
  return bundle([[M, 0.15, L / 2, 3, T / 2]]);
}

/** A drift of old bones against the wall: ribs, a thigh bone, vertebrae and a small skull. */
function buildBonePile(seed) {
  const L = 44;
  const H = 22;
  const T = 30;
  const M = new VoxelModel(L, H, T);
  const B = (x, y, z) => bone(x, y, z, 380 + seed);
  for (let k = 0; k < 5; k++) {
    const x = 6 + k * 7 + hash3(k, seed, 1, 381) * 3;
    const lean = (hash3(k, seed, 2, 382) - 0.5) * 8;
    tubeM(M, bezier([x, 0, 6], [x + lean, 16 + hash3(k, seed, 3, 383) * 5, 15], [x + lean * 0.3, 2, 25], 34), (t) => 1.4 - Math.abs(t - 0.5) * 0.8, (t, d, xx, y, z) => B(xx, y, z));
  }
  // A thigh bone lying across the front.
  tubeM(M, line([5, 2, 4], [36, 3, 9], 40), (t) => 1.6 + Math.pow(Math.abs(t - 0.5) * 2, 3) * 1.6, (t, d, x, y, z) => B(x, y, z));
  for (let k = 0; k < 4; k++) M.ellipsoid(9 + k * 8, 1.5, 20 + (k % 2) * 3, 2.4, 1.8, 2.4, B);
  // A small raptor skull.
  M.ellipsoid(30, 3, 22, 4, 3, 3, B);
  tubeM(M, line([33, 3, 22], [40, 2, 22], 8), (t) => 2 - t * 1.2, (t, d, x, y, z) => B(x, y, z));
  M.clear(30, 4, 19);
  M.clear(30, 4, 25);
  return bundle([[M, 0.13, L / 2, 0, T / 2]]);
}

/**
 * One of the great ribs that stand out of the basin floor: thick as a tree at the root, curving up and in toward the
 * middle of the basin, weed on its foot and moss on its back. Model +x is toward the middle.
 */
function buildGreatRib(seed) {
  const L = 62;
  const H = 86;
  const T = 26;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const rib = bezier([13, 0, zc], [4, H * 0.75, zc], [L - 6, H - 5, zc + (seed % 2 ? 3 : -3)], 120);
  tubeM(M, rib, (t) => 10.5 - t * 8 + Math.sin(t * 16 + seed) * 0.3, (t, d, x, y, z) => {
    if (y < 9 && hash3(x, y, z, 390 + seed) > 0.25 + y * 0.07) return J(pick([0x1c3a24, 0x264a2a, 0x18301e], hash3(x, y, z, 391)), x, y, z, 392, 0.05);
    return bone(x, y, z, 393 + seed, 26 + Math.round(vnoise(x * 0.12, z * 0.2, seed) * 20));
  });
  // A broken stub of a second rib beside it.
  tubeM(M, bezier([19, 0, zc + 8], [15, 14, zc + 9], [20, 22, zc + 8], 28), (t) => 4.4 - t * 1.6, (t, d, x, y, z) => (t > 0.9 ? J(BONE.crack, x, y, z, 394) : bone(x, y, z, 395 + seed, 16)));
  // Creepers off the top.
  for (let k = 0; k < 7; k++) {
    const [x, y, z] = rib[Math.round(70 + k * 7)];
    const len = 6 + Math.round(hash3(k, seed, 1, 396) * 14);
    for (let s = 1; s <= len; s++) M.set(x + Math.round(Math.sin(s * 0.4 + k)), y - 3 - s, z, J(s % 3 ? FERN.mid : FERN.tip, x, y - s, z, 397));
  }
  return bundle([[M, 0.2, 13, 0, T / 2]]);
}

/** A flat-topped boulder standing out of the shallows, wet and dark at the waterline and furred with moss on top. */
export function buildBasinRock(seed) {
  const h = 9 + (seed % 3) * 4;
  const w = (13 - (seed % 2) * 2) * 0.32 + 0.1;
  const d = (11 + (seed % 3)) * 0.32 + 0.1;
  return buildSculptedRock({ seed, shape: ['ledges', 'slab', 'slab'][seed % 3], w, d, h: Math.min(3.04, h * 0.216 - 0.16), vox: 0.125, look: 'basin' });
}

/* ------------------------------- shaders ------------------------------- */

/** The basin's water: clear and green over pale sand, ripples running out from the falls, bright where the sky falls on it. */
function basinWaterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uRage: { value: 0 }, uFalls: { value: new THREE.Vector2(V.pool.x, V.pool.z) } },
    vertexShader: `
      attribute float aEdge; attribute float aDeep; varying vec2 vP; varying float vEdge; varying float vDeep;
      void main(){ vP = position.xz; vEdge = aEdge; vDeep = aDeep; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vP; varying float vEdge; varying float vDeep; uniform float uTime; uniform float uRage; uniform vec2 uFalls;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        vec2 p = vP * 0.5;
        float a = n(p + vec2(uTime * 0.11, uTime * 0.07));
        float b = n(p * 2.1 - vec2(uTime * 0.13, -uTime * 0.09));
        float caustic = smoothstep(0.1, 0.0, abs(a - b));
        float d = distance(vP, uFalls);
        float rings = sin(d * 1.6 - uTime * 2.6) * 0.5 + 0.5;
        rings = smoothstep(0.75, 1.0, rings) * smoothstep(30.0, 3.0, d);
        vec3 shallow = vec3(0.2, 0.52, 0.44);
        vec3 deep = vec3(0.03, 0.2, 0.24);
        vec3 col = mix(shallow, deep, vDeep);
        col = mix(col, col * 1.25, a * 0.4);
        col += vec3(0.7, 0.95, 0.8) * caustic * 0.22;
        col += vec3(0.85, 1.0, 0.95) * rings * 0.2;
        col = mix(col, vec3(1.0, 0.45, 0.14), uRage * (caustic * 0.55 + 0.07));
        float edge = smoothstep(0.45, 0.0, vEdge);
        float foam = edge * smoothstep(0.35, 0.75, n(vP * 2.4 + vec2(uTime * 0.3, 0.0)));
        col = mix(col, vec3(0.92, 0.99, 0.96), foam * 0.7);
        float alpha = mix(0.42, 0.86, vDeep) + caustic * 0.1 + foam * 0.3 + rings * 0.1 - edge * 0.18;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
      }`,
  });
}

/** Falling water: white streaks running down a sheet, thin at the lip, breaking into spray at the foot. */
function fallsMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){
        float fall = uTime * (1.6 + vUv.y * 0.6);
        float s = n(vec2(vUv.x * 26.0, vUv.y * 5.0 + fall * 2.2));
        float s2 = n(vec2(vUv.x * 60.0 + 3.0, vUv.y * 9.0 + fall * 3.4));
        float streak = smoothstep(0.35, 0.9, s * 0.65 + s2 * 0.45);
        float side = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float foot = smoothstep(0.16, 0.0, vUv.y);
        vec3 col = mix(vec3(0.42, 0.78, 0.8), vec3(0.96, 1.0, 1.0), streak);
        col = mix(col, vec3(1.0), foot);
        float a = (0.5 + streak * 0.45) * side + foot * 0.5 * side;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.96));
      }`,
  });
}

/* ------------------------------- the den ------------------------------- */

/**
 * The Primeval Basin. A map of its own, far from the overworld: a fern-choked gorge winds north under fossil ribs,
 * past raptor nests, to a flooded basin under the open sky where a waterfall comes down the far wall.
 */
export function buildSobekarDen(world) {
  const { open, hall, floor, wet } = planSobekarDen();
  const H = new Float32Array(W * D);
  const zone = new Uint8Array(W * D);
  const top = new Uint8Array(W * D);
  const tint = new Float32Array(W * D * 3);
  const pathMask = new Float32Array(W * D);
  const slope = new Float32Array(W * D);
  const forest = new Float32Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const plx = V.pool.x - OX;
  const plz = V.pool.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n = noise(x, z, 292);
      const patch = vnoise(x * 0.17, z * 0.17, 293) * 0.7 + vnoise(x * 0.5, z * 0.5, 294) * 0.3;
      let h = FLOOR + n * 0.06;
      // The gorge floor: black jungle mud, leaf litter and moss, trodden bare down the middle.
      let tile = patch > 0.58 ? TILE.GRASS : patch < 0.3 ? TILE.DIRT : TILE.MOSS_STONE;
      let r = 0.62 + patch * 0.2;
      let g = 0.82 + patch * 0.18;
      let b = 0.5;
      if (tile === TILE.DIRT) {
        r = 0.62;
        g = 0.52;
        b = 0.4;
      }
      if (floor[i]) {
        // The nesting grounds: scratched bare earth, pale with old shell and down.
        tile = patch > 0.6 ? TILE.SAND : TILE.DIRT;
        r = 0.9;
        g = 0.8;
        b = 0.6;
      }
      if (hall[i]) {
        // The basin floor under the water: pale river sand, darker and greener toward the pool.
        const pd = Math.hypot(x + 0.5 - plx, z + 0.5 - plz);
        const deep = Math.max(0, 1 - (pd - V.pool.r) / 10);
        tile = patch > 0.64 ? TILE.GRAVEL : TILE.SAND;
        r = 0.86 - deep * 0.4;
        g = 0.92 - deep * 0.22;
        b = 0.72 - deep * 0.1;
        h = FLOOR + n * 0.04 - deep * 0.06;
      }
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        const pd = Math.hypot(x + 0.5 - plx, z + 0.5 - plz);
        if (pd < V.pool.r) {
          // The plunge pool: its bed drops away under the falls.
          h = FLOOR - 1.4 - (1 - pd / V.pool.r) * 1.6;
          tile = TILE.DARK_STONE;
          r = 0.5;
          g = 0.7;
          b = 0.66;
        } else {
          // The walls: sandstone laid down in bands, red over ochre over grey, moss on every ledge.
          h = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 297) * 1.6;
          // Round the basin the sinkhole's walls climb in broken steps to the jungle floor far above.
          if (cd < V.hall.r) h = 13 + n * 1.2;
          else if (z < hz + V.hall.r + 6 && beyond < 16) h = (beyond < 2 ? 8.5 : beyond < 5 ? 12 : beyond < 9 ? 15.5 : 18) + vnoise(x * 0.3, z * 0.3, 298) * 1.4;
          const band = Math.floor(h * 0.9 + vnoise(x * 0.08, z * 0.08, 295) * 2.2);
          const mossy = vnoise(x * 0.4, z * 0.4, 296) > 0.56;
          tile = mossy ? TILE.MOSS_STONE : band % 3 === 0 ? TILE.STONE : band % 3 === 1 ? TILE.DIRT : TILE.GRAVEL;
          r = mossy ? 0.7 : band % 3 === 1 ? 1.0 : band % 3 === 2 ? 0.96 : 0.82;
          g = mossy ? 0.95 : band % 3 === 1 ? 0.66 : band % 3 === 2 ? 0.8 : 0.76;
          b = mossy ? 0.6 : band % 3 === 1 ? 0.44 : band % 3 === 2 ? 0.56 : 0.64;
        }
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
  group.name = 'sobekar-den';
  group.add(land);
  group.visible = false;

  const sample = (x, z) => {
    const lx = Math.floor(x - OX);
    const lz = Math.floor(z - OZ);
    if (lx < 0 || lz < 0 || lx >= W || lz >= D) return WALL;
    return H[lz * W + lx];
  };
  const cellOpen = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && open[lz * W + lx] === 1;
  const wetCell = (lx, lz) => lx >= 0 && lz >= 0 && lx < W && lz < D && wet[lz * W + lx] === 1;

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
  const jm = world.models?.jungle || {};
  const some = (list, k) => (list && list.length ? list[k % list.length] : null);

  /* ------------------------------ fossil ribs over the gorge ------------------------------ */
  // A pair of fossil ribs spans the gorge every dozen strides or so, set square across it (spaced out so the follow
  // camera is seldom behind one; the one over the hunter steps aside, see update).
  const arches = [buildRibArch(1), buildRibArch(2)];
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
      g.name = 'sobekar-rib-arch';
      archGroups.push(g);
      archSight.push({ g, line: archLine(g) });
      // The ribs' feet stand just inside the walls of the gorge.
      const nx = Math.cos(along);
      const nz = -Math.sin(along);
      for (const sd of [-1, 1]) world.circle(OX + lx + nx * sd * 5.4, OZ + lz + nz * sd * 5.4, 0.7);
      if (archN % 2 === 1) lights.push({ x: OX + lx, y: FLOOR + 5.5, z: OZ + lz, color: 0xbfe89a });
      archN++;
    }
  }

  /* --------------------------- fern, cycads, amber and bones --------------------------- */
  // Fern and broad leaves crowd the foot of every wall; cycads and horsetails stand among them, amber breaks out of
  // the stone here and there and old bones lie drifted against it.
  const cycads = [1, 2, 3].map((s) => buildCycad(s));
  const horsetails = [1, 2, 3].map((s) => buildHorsetails(s));
  const ambers = [1, 2, 3].map((s) => buildAmber(s));
  const bonePiles = [1, 2].map((s) => buildBonePile(s));
  const rocks = [1, 2, 3].map((s) => buildBasinRock(s));
  let fernN = 0;
  let cycadN = 0;
  let amberN = 0;
  let boneN = 0;
  let tailN = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge) continue;
      const n = noise(x, z, 299);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (entryHall(x, z) && z > D - 8) continue;
      // Not round the plunge pool: the falls and their spray stand there.
      if (Math.hypot(x + 0.5 - plx, z + 0.5 - plz) < V.pool.r + 2.5) continue;
      if (n < 0.045 && cycadN < 30) {
        add(cycads[cycadN % 3], wx, sample(wx, wz) - 0.05, wz, n * 90 + x, 1 + (cycadN % 3) * 0.14);
        world.circle(wx, wz, 0.75);
        cycadN++;
      } else if (n > 0.955 && amberN < 26) {
        add(ambers[amberN % 3], wx, sample(wx, wz) - 0.1, wz, n * 60, 1 + (amberN % 2) * 0.35);
        world.circle(wx, wz, 0.9);
        if (amberN % 2 === 0) lights.push({ x: wx, y: FLOOR + 1.6, z: wz, color: 0xffb040 });
        amberN++;
      } else if (n > 0.9 && n < 0.925 && boneN < 14 && !hall[i]) {
        add(bonePiles[boneN % 2], wx, sample(wx, wz), wz, n * 300, 1);
        world.circle(wx, wz, 1.3);
        boneN++;
      } else if (n > 0.6 && n < 0.67 && tailN < 44) {
        add(horsetails[tailN % 3], wx, sample(wx, wz) - 0.05, wz, n * 50, 1 + (tailN % 3) * 0.2);
        tailN++;
      } else if (n < 0.56 && fernN < 230 && (x + z) % 2 === 0) {
        const list = fernN % 5 === 0 ? jm.bigLeaves : fernN % 5 === 3 ? (jm.heliconia || jm.tropBush) : jm.ferns || world.models?.ferns;
        const parts = some(list, fernN);
        if (parts) add(parts, wx, sample(wx, wz) - 0.05, wz, n * 70, 0.9 + (fernN % 4) * 0.18);
        fernN++;
      }
    }
  }
  // Curtains of vine down the gorge walls, a pace back from the open ground.
  if (jm.vineCurtain?.length) {
    let vines = 0;
    for (let z = 4; z < D - 4 && vines < 46; z += 3) {
      for (let x = 4; x < W - 4 && vines < 46; x += 2) {
        const i = z * W + x;
        if (open[i] || !(open[i - 1] || open[i + 1] || open[i - W] || open[i + W])) continue;
        if (noise(x, z, 300) > 0.4) continue;
        const face = open[i - 1] ? -Math.PI / 2 : open[i + 1] ? Math.PI / 2 : open[i - W] ? Math.PI : 0;
        add(jm.vineCurtain[vines % jm.vineCurtain.length], OX + x + 0.5 + Math.sin(face) * 0.55, FLOOR + 3.2 + (vines % 3) * 0.5, OZ + z + 0.5 + Math.cos(face) * 0.55, face, 1.1);
        vines++;
      }
    }
  }

  /* ------------------------------ the nesting grounds ------------------------------ */
  const nests = [1, 2, 3].map((s) => buildNest(s));
  const skulls = [buildHornSkull(1), buildHornSkull(2)];
  V.hollows.forEach(([px, pz, pr], h) => {
    // Nests in a loose ring, the biggest in the middle; a horned skull lies against the wall.
    add(nests[h % 3], OX + px, FLOOR, OZ + pz, h, 1.25);
    world.circle(OX + px, OZ + pz, 2.2);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257 + px * 0.2 + 0.6;
      const lx = Math.floor(px + Math.cos(a) * (pr - 2.2));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 2.2));
      if (!cellOpen(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      if (k === 1) {
        const g = add(skulls[h % 2], x, sample(x, z) - 0.2, z, -a + Math.PI / 2, 1);
        g.name = 'sobekar-horn-skull';
        world.circle(x, z, 2.4);
      } else if (k === 3) {
        add(ambers[(h + k) % 3], x, sample(x, z) - 0.1, z, a, 1.5);
        world.circle(x, z, 1);
        lights.push({ x, y: FLOOR + 1.8, z, color: 0xffb040 });
      } else {
        add(nests[(h + k) % 3], x, sample(x, z), z, a, 0.9);
        world.circle(x, z, 1.5);
      }
    }
    lights.push({ x: OX + px, y: FLOOR + 3.4, z: OZ + pz, color: 0xd8f0a8 });
  });

  /* ------------------------------ the flooded basin ------------------------------ */
  // One sheet over every wet cell; it deepens to green over the plunge pool and foams where it laps rock.
  const waterMat = basinWaterMaterial();
  {
    const pos = [];
    const edge = [];
    const deep = [];
    const idx = [];
    const edgeAt = (x, z) => {
      let best = 3;
      for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) if (!wetCell(x + dx, z + dz)) best = Math.min(best, Math.hypot(dx, dz));
      return best / 3;
    };
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        if (!wetCell(x, z)) continue;
        const base = pos.length / 3;
        for (const [cx, cz] of [[x, z], [x, z + 1], [x + 1, z + 1], [x + 1, z]]) {
          pos.push(OX + cx, WATER, OZ + cz);
          edge.push(edgeAt(cx, cz));
          deep.push(Math.max(0, Math.min(1, 1 - (Math.hypot(cx - plx, cz - plz) - V.pool.r * 0.6) / 7)));
        }
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
    geo.setAttribute('aDeep', new THREE.Float32BufferAttribute(deep, 1));
    geo.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const water = new THREE.Mesh(geo, waterMat);
    water.name = 'sobekar-water';
    water.renderOrder = 3;
    group.add(water);
  }
  // The falls: three sheets down the far wall, the middle one widest, into the plunge pool.
  const fallsMat = fallsMaterial();
  const fallTop = 15.5;
  for (const [dx, w, back, lean] of [[0, 6.4, 0, 0], [-4.6, 2.4, 0.5, 0.08], [4.9, 2, 0.6, -0.07]]) {
    const hgt = fallTop - WATER;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt, 1, 1), fallsMat);
    sheet.position.set(V.falls.x + dx, WATER + hgt / 2, V.falls.z + 1.2 - back);
    sheet.rotation.set(-0.06, 0, lean);
    sheet.name = 'sobekar-falls';
    sheet.renderOrder = 4;
    group.add(sheet);
  }
  lights.push({ x: V.falls.x, y: FLOOR + 5, z: V.falls.z + 4, color: 0xbff4ff });
  lights.push({ x: V.pool.x, y: FLOOR + 1.5, z: V.pool.z + 3, color: 0x8ae8e0 });

  // The great ribs that stand out of the floor, each leaning in toward the middle.
  const ribs = [buildGreatRib(1), buildGreatRib(2)];
  V.posts.forEach(([lx, lz, pr], k) => {
    const toMid = Math.atan2(hz - lz, hx - lx);
    const g = add(ribs[k % 2], OX + lx, FLOOR - 0.4, OZ + lz, -toMid, 1);
    g.name = 'sobekar-great-rib';
    world.circle(OX + lx, OZ + lz, pr + 0.5);
    lights.push({ x: OX + lx + Math.cos(toMid) * 3, y: FLOOR + 3, z: OZ + lz + Math.sin(toMid) * 3, color: 0xcfe8b0 });
  });
  // Cycads, horsetails and boulders round the rim, standing in the shallows; lotus out on the water.
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2 + 0.11;
    const s = Math.atan2(Math.sin(a), Math.cos(a));
    // Not across the mouth of the gorge (south), nor in front of the falls (north).
    if (Math.abs(s - Math.PI / 2) < 0.38 || Math.abs(s + Math.PI / 2) < 0.5) continue;
    const rr = V.hall.r - 2.4 - (k % 3) * 0.6;
    const x = V.hall.x + Math.cos(a) * rr;
    const z = V.hall.z + Math.sin(a) * rr;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    const kind = k % 4;
    if (kind === 0) add(rocks[k % 3], x, FLOOR - 0.1, z, a * 3, 1.3 + (k % 3) * 0.3);
    else if (kind === 2) add(cycads[k % 3], x, FLOOR, z, a * 5, 1.5);
    else add(horsetails[k % 3], x, FLOOR - 0.1, z, a * 2, 1.5);
    world.circle(x, z, kind === 0 ? 1.7 : 0.8);
  }
  if (jm.lotus?.length) {
    for (let k = 0; k < 26; k++) {
      const a = hash3(k, 1, 2, 301) * Math.PI * 2;
      const rr = 8 + hash3(k, 3, 4, 302) * (V.hall.r - 12);
      const x = V.hall.x + Math.cos(a) * rr;
      const z = V.hall.z + Math.sin(a) * rr;
      if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
      add(jm.lotus[k % jm.lotus.length], x, WATER + 0.01, z, a * 4, 0.9 + (k % 3) * 0.25);
    }
  }
  // A horned skull and a drift of bones on the basin's rim, either side of the way in.
  for (const [sd, k] of [[-1, 0], [1, 1]]) {
    const x = V.hall.x + sd * 15;
    const z = V.hall.z + V.hall.r - 9;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    add(skulls[k], x, FLOOR - 0.35, z, sd > 0 ? Math.PI * 0.75 : Math.PI * 0.25, 1.25).name = 'sobekar-horn-skull';
    world.circle(x, z, 2.8);
  }

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'sobekar-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  const exitGate = group.getObjectByName('sobekar-den-gate');
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xd8ffd0 });

  /* ------------------------------ shafts of light ------------------------------ */
  // Daylight falls green and gold through the canopy far overhead onto the water.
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
        float ray = 0.55 + 0.45 * sin(vUv.x * 34.0 + sin(uTime * 0.25 + vUv.x * 8.0) * 2.2);
        float a = smoothstep(0.0, 0.3, vUv.y) * (1.0 - vUv.y * 0.4) * ray * 0.085;
        gl_FragColor = vec4(vec3(0.82, 1.0, 0.62) * a, a);
      }`,
  });
  for (const [dx, dz, r0, r1] of [[0, 0, 5, 9], [-14, 9, 2.2, 4], [13, 11, 2.6, 4.4], [10, -13, 2, 3.4], [-11, -10, 2.4, 4]]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 26, 20, 1, true), shaftMat);
    shaft.position.set(V.hall.x + dx, FLOOR + 13, V.hall.z + dz);
    shaft.rotation.z = 0.09;
    shaft.name = 'sobekar-light-shaft';
    shaft.renderOrder = 5;
    group.add(shaft);
    lights.push({ x: V.hall.x + dx, y: FLOOR + 6, z: V.hall.z + dz, color: 0xe8ffc0 });
  }

  /* ------------------------------- particles ------------------------------- */
  // Dragonflies and fireflies down the gorge, leaves drifting down into the basin, and spray off the foot of the falls.
  const BITS = 320;
  const openCells = [];
  const hallCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i]) continue;
    openCells.push(i);
    if (hall[i]) hallCells.push(i);
  }
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x50be);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.kind = k % 4;
    if (s.kind === 0) {
      // Spray: thrown up and out from the foot of the falls.
      const a = R() * Math.PI;
      s.x = V.falls.x + (R() - 0.5) * 7;
      s.z = V.falls.z + 1.6 + R() * 1.2;
      s.y = WATER + 0.2;
      s.vx = Math.cos(a) * 1.6;
      s.vz = 0.6 + Math.sin(a) * 1.8;
      s.vy = 1.6 + R() * 2.4;
      s.max = 0.9 + R() * 0.9;
    } else if (s.kind === 1) {
      // A leaf turning as it comes down into the basin.
      const i = hallCells[Math.floor(R() * hallCells.length)];
      s.x = OX + (i % W) + R();
      s.z = OZ + Math.floor(i / W) + R();
      s.y = FLOOR + 9 + R() * 7;
      s.vx = 0;
      s.vz = 0;
      s.vy = -0.9 - R() * 0.6;
      s.max = 8 + R() * 5;
    } else {
      // A dragonfly or a firefly, low over the ground.
      const i = openCells[Math.floor(R() * openCells.length)];
      s.x = OX + (i % W) + R();
      s.z = OZ + Math.floor(i / W) + R();
      s.y = FLOOR + 0.6 + R() * 2.6;
      s.vx = 0;
      s.vz = 0;
      s.vy = 0;
      s.max = 4 + R() * 5;
    }
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    const kind = k % 4;
    col.set(kind === 0 ? [0.9, 1.0, 1.0] : kind === 1 ? [0.5, 0.8, 0.28] : kind === 2 ? [0.3, 0.95, 0.85] : [0.95, 1.0, 0.5], k * 3);
    size[k] = kind === 0 ? 0.08 + F() * 0.08 : kind === 1 ? 0.1 + F() * 0.06 : 0.06 + F() * 0.05;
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

  const minimap = paintBasinMap(open, hall, floor, wet);
  let rage = 0;

  return {
    kind: 'sobekar',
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
    area: 'Southmead',
    areaBanner: ['Noreldin', 'Southmead Jungle'],
    hint: `The Primeval Basin — the lair of Sobekar, the River King, at the bottom of a sinkhole in the jungle. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Sickleclaw Raptors guard their nests along the gorge. Sobekar, the River King, lies in the flooded basin. Mind his tail: it sweeps all the way round.',
    /** What stands where: the raptors down the gorge, then Sobekar in the basin. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'sickleraptor', x, z, delay: 30 })),
      { type: 'sobekar', x: V.nest.x, z: V.nest.z, delay: 120 },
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
    /** True over the basin's water (for splashes). */
    wet(x, z) {
      return wetCell(Math.floor(x - OX), Math.floor(z - OZ));
    },
    waterY: WATER,
    /** Tints the water toward fire while Sobekar's sail burns (0..1). */
    setRage(k) {
      rage = Math.max(0, Math.min(1, k));
    },
    /**
     * Moves the water, the falls and the drifting bits. Called every frame while the basin is on screen. `at` is the
     * hunter: the fossil ribs over them (and the next back, where the follow camera looks down through them) step aside.
     */
    update(dt, at = null, game = null) {
      if (!group.visible) return;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      // And one that stands between the camera and the hunter further off.
      if (at && game?.camera) stepAside(archSight, game.camera.position, at, 3.6);
      // The exit gate stands between a hunter who has just arrived and the camera behind them: it steps aside
      // while the camera is on its far side (as in the Drowned Fen).
      if (exitGate && game?.camera) exitGate.visible = game.camera.position.z < gateZ - 0.6;
      const T = worldSeconds();
      // The shaders get the shared clock wrapped to an hour: a float cannot hold the whole of it and still move.
      const ST = T % 3600;
      shaftMat.uniforms.uTime.value = ST;
      waterMat.uniforms.uTime.value = ST;
      fallsMat.uniforms.uTime.value = ST;
      waterMat.uniforms.uRage.value += (rage - waterMat.uniforms.uRage.value) * Math.min(1, dt * 3);
      const move = (s, dt) => {
        s.age += dt;
        if (s.kind === 0) {
          s.vy -= 6 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.z += s.vz * dt;
        } else if (s.kind === 1) {
          s.x += Math.sin(s.age * 1.3 + s.phase) * 0.9 * dt;
          s.z += Math.cos(s.age * 1.1 + s.phase) * 0.9 * dt;
          s.y += s.vy * dt;
        } else {
          // Dragonflies dart and hang; fireflies wander.
          const dart = s.kind === 2 ? 2.4 : 0.5;
          s.x += Math.sin(s.age * (s.kind === 2 ? 3.1 : 1.1) + s.phase) * dart * dt;
          s.z += Math.cos(s.age * (s.kind === 2 ? 2.3 : 0.9) + s.phase * 1.7) * dart * dt;
          s.y += Math.sin(s.age * 1.9 + s.phase) * 0.25 * dt;
        }
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if (s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const fade = Math.sin(Math.min(1, s.age / s.max) * Math.PI);
        life[k] = s.kind === 0 ? fade * 0.6 : s.kind === 1 ? fade * 0.5 : s.kind === 2 ? fade * 0.55 : fade * (0.35 + 0.65 * Math.max(0, Math.sin(s.age * 5 + s.phase * 3)));
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

function paintBasinMap(open, hall, floor, wet) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = wet[i] && !open[i] ? [20, 78, 92] : hall[i] ? [62, 140, 128] : floor[i] ? [170, 150, 104] : open[i] ? [70, 104, 58] : [30, 34, 24];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#eafcff';
  ctx.fillRect(V.falls.x - OX - 4, V.falls.z - OZ - 1, 8, 2);
  ctx.fillStyle = '#ffd27a';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}

/* ------------------------------- the gate in the Southmead jungle ------------------------------- */

/**
 * The rune gate in the Southmead jungle and its dressing: two great fossil ribs standing behind it like tusks, a
 * horned skull half buried beside it, amber breaking the ground and a raptor nest with a clutch of eggs at its foot.
 */
export function placeBasinGate(world) {
  const g = V.outer.gate;
  placeRuneGate(world, { name: 'basin-gate', x: g.x, z: g.z, yaw: g.yaw });
  const side = (d, f) => [g.x + Math.cos(g.yaw) * d + Math.sin(g.yaw) * f, g.z - Math.sin(g.yaw) * d + Math.cos(g.yaw) * f];
  const put = (parts, d, f, rot, scale, r) => {
    const [x, z] = side(d, f);
    world.putAt(parts, x, z, rot, scale);
    if (r) world.circle(x, z, r);
    markGateDressing(world, x, z);
    return [x, z];
  };
  const ribs = [buildGreatRib(1), buildGreatRib(2)];
  // The ribs stand behind the arch, one either side, leaning in over it.
  put(ribs[0], -5.4, -3.4, -g.yaw + Math.PI, 0.62, 1.2);
  put(ribs[1], 5.4, -3.4, -g.yaw, 0.62, 1.2);
  put(buildHornSkull(1), -7.5, 1.5, g.yaw + 0.7, 0.95, 2.4);
  const ambers = [1, 2, 3].map((s) => buildAmber(s));
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.62;
    const [x, z] = put(ambers[i % 3], Math.sin(a) * 6.6 + (i === 2 ? 0 : 0), -4.2 - Math.cos(a) * 1.8, a * 3, 1.3 + (i % 2) * 0.5, 0.5);
    if (i % 2 === 0) world.lightSpots.push({ x, y: world.heightAt(x, z) + 1.4, z, color: 0xffb040 });
  }
  put(buildNest(2), 6.2, 2.4, 0.4, 1, 1.6);
  put(buildCycad(2), 8.6, -1, 1.2, 1.2, 0.7);
  put(buildCycad(1), -9.4, -2.6, 0.3, 1.1, 0.7);
  put(buildBonePile(1), 4.2, -4.6, g.yaw, 1, 1.2);
  world.lightSpots.push({ x: g.x + Math.sin(g.yaw) * 2, y: world.heightAt(g.x, g.z) + 2.4, z: g.z + Math.cos(g.yaw) * 2, color: 0xbff4d0 });
}
