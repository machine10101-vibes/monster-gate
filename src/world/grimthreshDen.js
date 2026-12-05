import * as THREE from 'three';
import { ClockBits } from './ambientClock.js';
import { worldSeconds } from './worldClock.js';
import { TILE } from '../engine/materials.js';
import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { buildTerrainMeshes } from './terrain.js';
import { placeRuneGate } from './runeGate.js';
import { markGateDressing } from './gateClearing.js';
import { bundle } from './models.js';
import { noise, vnoise, segDist } from './volcanoDen.js';
import { GRIMTHRESH_DEN as V } from '../data/grimthreshDen.js';
import { GRIM as C } from '../data/grimthresh.js';

const W = V.w;
const D = V.d;
const OX = V.ox;
const OZ = V.oz;
const FLOOR = V.floor;
const WALL = V.wall;
const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];

/** Cellar earth, old stone and dead corn. */
const EARTH = { loam: 0x3a2c1e, loamLo: 0x261c12, stone: 0x6a645a, stoneLo: 0x4a4540, stoneHi: 0x8a8478 };
const CORN = { lo: 0x4e4230, mid: 0x7a6844, hi: 0x9c8a5e, pale: 0xb8a878, leaf: 0x8a7a52, leafLo: 0x5e5238, cob: 0xc8a050, cobLo: 0x8a6a30 };
const CHARS = [C.char, C.charHi, C.char, C.woodLo];

const entryHall = (x, z) => x >= 39 && x < 52 && z >= 165 && z < D;

/**
 * The cellars' floor plan: open ground (the way down, its threshing floors, the harvest hall and the entry hall),
 * with the charred posts standing in the hall and the effigy pit before the altar left closed. Pure, so tests can
 * check it.
 */
export function planGrimthreshDen() {
  const open = new Uint8Array(W * D);
  const hall = new Uint8Array(W * D);
  const floor = new Uint8Array(W * D);
  const hx = V.hall.x - OX;
  const hz = V.hall.z - OZ;
  const px = V.pit.x - OX;
  const pz = V.pit.z - OZ;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = noise(x, z, 191);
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
      }
      for (const [qx, qz, qr] of V.posts) if (Math.hypot(cx - qx, cz - qz) < qr) isOpen = false;
      if (Math.hypot(cx - px, cz - pz) < V.pit.r) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !entryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen) {
        hall[i] = 0;
        floor[i] = 0;
      }
    }
  }
  return { open, hall, floor };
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

/** Charred oak: black and split along the grain, the odd crack still glowing deep orange. */
function charred(x, y, z, seed = 1, glowing = 0.012) {
  const r = hash3(x, y, z, seed);
  if (r < glowing) return { c: r < glowing * 0.4 ? C.flame : C.ember, g: true };
  const grain = Math.abs(Math.sin(x * 0.7 + z * 0.9 + Math.sin(y * 0.15) * 1.5)) < 0.2;
  if (grain) return J(0x140e0a, x, y, z, seed + 1, 0.04);
  return J(pick(CHARS, hash3(x >> 1, y >> 2, z >> 1, seed + 2)), x, y, z, seed + 3, 0.05);
}
/** Old oak, smoke-darkened but sound. */
function oak(x, y, z, seed = 1) {
  const grain = Math.abs(Math.sin(x * 0.6 + z * 0.8 + Math.sin(y * 0.2) * 1.2)) < 0.18;
  if (grain) return J(C.woodLo, x, y, z, seed, 0.04);
  return J(hash3(x >> 1, y >> 2, z >> 1, seed + 1) > 0.7 ? C.woodHi : C.wood, x, y, z, seed + 2, 0.05);
}
/** Straw for bales and sheaves: streaks running one way. */
function strawCol(a, b, seed = 1) {
  const r = hash3(Math.floor(a), Math.floor(b / 4), 0, seed);
  return J(r > 0.85 ? C.strawPale : r > 0.6 ? C.strawHi : r > 0.25 ? C.straw : r > 0.08 ? C.strawMid : C.strawLo, a, b, seed, seed + 1, 0.06);
}

/** One drying sheaf hung head-down on twine: a tied bundle of stalks with the grain heads drooping below. */
function hungSheaf(M, x, y, z, len, seed) {
  for (let k = 0; k < len; k++) M.set(x, y - k, z, k % 2 ? C.twine : C.twineLo);
  const top = y - len;
  for (let k = 0; k < 9; k++) {
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const flare = k > 4 ? 1 : 0;
        if (Math.abs(dx) + Math.abs(dz) > 1 + flare) continue;
        M.set(x + dx * (1 + (k > 6 ? 1 : 0)), top - k, z + dz * (1 + (k > 6 ? 1 : 0)), k === 2 ? C.twine : k > 5 ? (hash3(dx, k, dz, seed) > 0.5 ? C.grainHi : C.grain) : strawCol(dx + k, k, seed));
      }
  }
}

/* ------------------------------- voxel props ------------------------------- */

/**
 * A granary frame across the way down: two charred oak posts with knee braces and a heavy crossbeam, hung with
 * sheaves set to dry head-down and, on some, a corn dolly and a candle lantern; a crow or two on the beam.
 */
function buildTimberArch(seed) {
  const L = 72;
  const H = 60;
  const T = 12;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  // The posts: square, scorched black on the side the fire came from.
  for (const px of [6, L - 7]) {
    for (let y = 0; y < H - 5; y++)
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) {
          const v = charred(px + dx, y, zc + dz, 800 + seed, 0.008);
          if (dx * (px < L / 2 ? 1 : -1) > 0 && hash3(px + dx, y >> 2, dz, 801) > 0.5) M.set(px + dx, y, zc + dz, oak(px + dx, y, zc + dz, 802));
          else if (typeof v === 'object') M.set(px + dx, y, zc + dz, v.c, v.g);
          else M.set(px + dx, y, zc + dz, v);
        }
    // An iron strap and a peg.
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (Math.abs(dx) === 3 || Math.abs(dz) === 3) M.set(px + dx, 20, zc + dz, J(C.rust, dx, 20, dz, 803));
  }
  // The crossbeam, sagging a little, and the knee braces.
  for (let x = 2; x < L - 2; x++) {
    const sag = Math.round(Math.sin(((x - 2) / (L - 4)) * Math.PI) * 1.4);
    for (let y = H - 9 - sag; y < H - 3 - sag; y++)
      for (let dz = -2; dz <= 2; dz++) {
        const v = charred(x, y, zc + dz, 804 + seed, 0.006);
        if (typeof v === 'object') M.set(x, y, zc + dz, v.c, v.g);
        else M.set(x, y, zc + dz, v);
      }
  }
  for (const [ax, bx] of [[8, 20], [L - 9, L - 21]]) tubeM(M, line([ax, H - 24, zc], [bx, H - 9, zc], 30), 1.6, (t, d, x, y, z) => oak(x, y, z, 805));
  // Sheaves drying head-down along the beam.
  const n = 5 + (seed % 2);
  for (let k = 0; k < n; k++) {
    const x = 14 + Math.round((k / (n - 1)) * (L - 28));
    hungSheaf(M, x, H - 10, zc + ((k % 2) * 2 - 1), 3 + Math.round(hash3(k, seed, 1, 806) * 6), seed * 10 + k);
  }
  // A corn dolly or a lantern in the middle.
  const mx = Math.round(L / 2);
  if (seed % 2) {
    for (let k = 0; k < 6; k++) M.set(mx, H - 10 - k, zc, C.twine);
    for (let y = -10; y <= 0; y++)
      for (let dz = -2; dz <= 2; dz++)
        for (let dx = -2; dx <= 2; dx++) {
          const w = y > -3 ? 1.3 : y > -6 ? 2 : 2.5 - (y + 10) * 0.1;
          if (Math.hypot(dx, dz) > w) continue;
          M.set(mx + dx, H - 17 + y, zc + dz, y === -3 || y === -6 ? C.twine : strawCol(dx + dz, y, 807));
        }
  } else {
    for (let k = 0; k < 4; k++) M.set(mx, H - 10 - k, zc, C.ironLo);
    M.box(mx - 2, H - 20, zc - 2, mx + 3, H - 14, zc + 3, (x, y, z) => ((x === mx - 2 || x === mx + 2) && (z === zc - 2 || z === zc + 2) ? C.ironLo : y === H - 20 || y === H - 15 ? C.iron : null));
    M.set(mx, H - 18, zc, C.wax);
    M.set(mx, H - 17, zc, C.flameHi, true);
    M.set(mx, H - 16, zc, C.flame, true);
  }
  // A crow on the beam.
  const cx = 10 + Math.round(hash3(seed, 2, 3, 808) * (L - 20));
  crowAt(M, cx, H - 2 - Math.round(Math.sin(((cx - 2) / (L - 4)) * Math.PI) * 1.4), zc, seed);
  return bundle([[M, 0.16, L / 2, 0, T / 2]]);
}

/** A small perched crow in a prop: body, head, beak, a glinting eye. */
function crowAt(M, x, y, z, seed, dir = 1) {
  M.box(x - 1, y, z - 2, x + 2, y + 3, z + 2, (xx, yy, zz) => (hash3(xx, yy, zz, seed) > 0.75 ? C.crowHi : C.crow));
  M.box(x - 1, y + 2, z + 2 * dir, x + 2, y + 4, z + 2 * dir + 1, C.crow);
  M.set(x, y + 3, z + 3 * dir, C.beak);
  M.set(x, y + 3, z + 4 * dir, C.beak);
  M.set(x - 1, y + 3, z + 2 * dir, C.crowEye, true);
  M.box(x, y, z - 4 * dir, x + 1, y + 2, z - 2 * dir, C.crowLo);
}

/** A clump of dead corn standing higher than a man: grey-gold stalks, drooping ragged leaves, a few blighted cobs. */
function buildCornClump(seed) {
  const L = 26;
  const H = 34;
  const M = new VoxelModel(L, H, L);
  const c = L / 2;
  const n = 6 + (seed % 4);
  for (let k = 0; k < n; k++) {
    const a = hash3(k, seed, 1, 811) * Math.PI * 2;
    const r = hash3(k, seed, 2, 812) * 8;
    const bx = c + Math.cos(a) * r;
    const bz = c + Math.sin(a) * r;
    const h = 20 + Math.round(hash3(k, seed, 3, 813) * 12);
    const lean = (hash3(k, seed, 4, 814) - 0.5) * 0.25;
    const lz = (hash3(k, seed, 5, 815) - 0.5) * 0.25;
    for (let y = 0; y < h; y++) {
      const x = bx + lean * y;
      const z = bz + lz * y;
      const col = y % 5 === 0 ? CORN.lo : y > h - 4 ? CORN.pale : hash3(k, y, seed, 816) > 0.5 ? CORN.mid : CORN.hi;
      M.set(x, y, z, col);
      if (y < 6) M.set(x + 1, y, z, CORN.lo);
      // Leaves from the nodes, hanging down and out like rags.
      if (y % 5 === 0 && y > 3 && y < h - 3) {
        const la = a + y * 1.3 + k;
        const len = 5 + Math.round(hash3(k, y, 3, 817) * 4);
        for (let s = 1; s <= len; s++) {
          const droop = (s / len) ** 2 * 5;
          M.set(x + Math.cos(la) * s, y + 1 - droop, z + Math.sin(la) * s, s > len - 2 ? CORN.leafLo : hash3(s, y, k, 818) > 0.6 ? CORN.pale : CORN.leaf);
        }
      }
    }
    // A tassel, and a cob for some.
    const tx = bx + lean * h;
    const tz = bz + lz * h;
    for (let s = 0; s < 4; s++) M.set(tx + (s - 1.5) * 0.7, h + 1 - Math.abs(s - 1.5), tz, CORN.pale);
    if (hash3(k, seed, 6, 819) > 0.45) {
      const cy = Math.round(h * 0.5);
      for (let y = 0; y < 5; y++) {
        M.set(bx + lean * cy + 1, cy - y, bz + lz * cy, y === 0 ? CORN.leafLo : hash3(y, k, seed, 820) > 0.4 ? CORN.cob : CORN.cobLo);
        M.set(bx + lean * cy + 2, cy - y, bz + lz * cy, y < 2 ? CORN.leaf : CORN.cobLo);
      }
    }
  }
  return bundle([[M, 0.15, c, 0, c]]);
}

/** Hay bales stacked two or three high, twine round each, loose straw at the foot. */
function buildBaleStack(seed) {
  const L = 40;
  const H = 26;
  const T = 18;
  const M = new VoxelModel(L, H, T);
  const bale = (x0, y0, z0, w, h, d, s) => M.box(x0, y0, z0, x0 + w, y0 + h, z0 + d, (x, y, z) => {
    const bx = x - x0;
    if (bx === 3 || bx === w - 4) return y === y0 + h - 1 || z === z0 || z === z0 + d - 1 ? C.twine : strawCol(z * 3, y, s);
    if (x === x0 || x === x0 + w - 1) return hash3(x, y, z, s) > 0.6 ? C.strawLo : C.straw;
    return strawCol(z + y * 7, x, s);
  });
  bale(0, 0, 1, 13, 8, 16, seed);
  bale(13, 0, 0, 13, 8, 16, seed + 1);
  bale(26, 0, 2, 13, 8, 15, seed + 2);
  bale(6, 8, 1, 13, 8, 16, seed + 3);
  if (seed % 2) bale(20, 8, 2, 13, 8, 15, seed + 4);
  if (seed % 3 === 0) bale(12, 16, 2, 13, 8, 15, seed + 5);
  for (let k = 0; k < 40; k++) {
    const x = hash3(k, seed, 1, 821) * L;
    const z = hash3(k, seed, 2, 822) * T;
    M.set(x, 0, z, hash3(k, 3, seed, 823) > 0.5 ? C.strawHi : C.straw);
  }
  return bundle([[M, 0.15, L / 2, 0, T / 2]]);
}

/** A stook: sheaves of grain leaned together heads-up, tied round the middle. */
function buildStook(seed) {
  const L = 22;
  const H = 26;
  const M = new VoxelModel(L, H, L);
  const c = L / 2;
  const n = 6 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + seed;
    const base = [c + Math.cos(a) * 6, 0, c + Math.sin(a) * 6];
    const tip = [c + Math.cos(a) * 1.5, 22, c + Math.sin(a) * 1.5];
    tubeM(M, line(base, tip, 26), (t) => 2.2 - t * 0.4, (t, d, x, y, z) => (Math.abs(t - 0.45) < 0.04 ? C.twine : t > 0.78 ? (hash3(x, y, z, 831) > 0.5 ? C.grainHi : C.grain) : strawCol(x + z, y, 832)));
    // Grain heads nodding out over the top.
    for (let s = 0; s < 4; s++) M.set(tip[0] + Math.cos(a) * (s + 1), tip[1] + 2 - s * 0.6, tip[2] + Math.sin(a) * (s + 1), s > 1 ? C.grainHi : C.grain);
  }
  return bundle([[M, 0.15, c, 0, c]]);
}

/** Harvest candles: thick tallow stubs on an upturned crate, wax run down its sides, every one alight. */
function buildCandles(seed) {
  const L = 20;
  const H = 18;
  const M = new VoxelModel(L, H, L);
  const c = L / 2;
  M.box(4, 0, 5, 16, 6, 15, (x, y, z) => (x === 4 || x === 15 || z === 5 || z === 14 || y === 5 ? (y === 5 && (x + z) % 4 === 0 ? C.woodLo : oak(x, y, z, 841)) : null));
  const n = 4 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const x = 6 + Math.round(hash3(k, seed, 1, 842) * 8);
    const z = 7 + Math.round(hash3(k, seed, 2, 843) * 6);
    const h = 3 + Math.round(hash3(k, seed, 3, 844) * 6);
    for (let y = 6; y < 6 + h; y++) {
      M.set(x, y, z, J(C.wax, x, y, z, 845, 0.04));
      if (k % 2 === 0) M.set(x + 1, y, z, J(C.waxLo, x, y, z, 846, 0.04));
    }
    M.set(x, 6 + h, z, C.charHi);
    M.set(x, 7 + h, z, C.flameHi, true);
    M.set(x, 8 + h, z, C.flameCore, true);
    // Wax run down over the crate's edge.
    if (k % 2) for (let y = 2; y < 6; y++) M.set(x, y, 14, C.waxLo);
  }
  // A few on the ground round it.
  for (const [x, z] of [[1, 3], [18, 16], [2, 17]]) {
    for (let y = 0; y < 3; y++) M.set(x, y, z, C.wax);
    M.set(x, 3, z, C.flameHi, true);
  }
  return bundle([[M, 0.12, c, 0, c]]);
}

/** A crow perch: a tall crooked pole with a crossbar, crows along it and a rag of a flag. */
function buildCrowPerch(seed) {
  const L = 30;
  const H = 70;
  const T = 12;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  tubeM(M, bezier([15, 0, zc], [13 + (seed % 3), 32, zc], [15, H - 6, zc], 60), 1.3, (t, d, x, y, z) => oak(x, y, z, 851));
  for (let x = 3; x < L - 3; x++) M.set(x, H - 14 + Math.round(Math.sin(x * 0.3) * 0.6), zc, oak(x, 0, zc, 852));
  for (let x = 3; x < L - 3; x++) M.set(x, H - 15, zc, C.woodLo);
  crowAt(M, 5, H - 13, zc, seed + 1);
  crowAt(M, L - 8, H - 13, zc, seed + 2, -1);
  crowAt(M, 14, H - 5, zc, seed + 3);
  // A strip of sackcloth tied on, hanging.
  for (let y = 0; y < 10; y++) for (let w = 0; w < 3; w++) if (hash3(w, y, seed, 853) > 0.1) M.set(22 + w, H - 16 - y, zc + 1, y > 7 ? C.sackLo : C.sack);
  return bundle([[M, 0.14, L / 2, 0, T / 2]]);
}

/**
 * One of the great charred posts that hold the barn floor up over the hall: a squared trunk of oak with knee braces
 * at the head and the stubs of burned joists, a rusted ring and chain hanging from it.
 */
function buildPost(seed) {
  const L = 44;
  const H = 96;
  const T = 44;
  const M = new VoxelModel(L, H, T);
  const c = L / 2;
  for (let y = 0; y < H - 8; y++)
    for (let z = c - 5; z < c + 5; z++)
      for (let x = c - 5; x < c + 5; x++) {
        const v = charred(x, y, z, 860 + seed, 0.014);
        if (typeof v === 'object') M.set(x, y, z, v.c, v.g);
        else M.set(x, y, z, v);
      }
  // A stone pad at the foot.
  M.box(c - 8, 0, c - 8, c + 8, 4, c + 8, (x, y, z) => J(hash3(x >> 1, y, z >> 1, 861) > 0.5 ? EARTH.stone : EARTH.stoneLo, x, y, z, 862));
  // Knee braces and the burned stubs of joists.
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    tubeM(M, line([c + dx * 4, H - 30, c + dz * 4], [c + dx * 17, H - 10, c + dz * 17], 30), 2, (t, d, x, y, z) => charred(x, y, z, 863, 0.01));
    const len = 10 + Math.round(hash3(dx, dz, seed, 864) * 10);
    M.box(Math.min(c, c + dx * len) - (dx ? 0 : 3), H - 10, Math.min(c, c + dz * len) - (dz ? 0 : 3), Math.max(c, c + dx * len) + (dx ? 1 : 3), H - 4, Math.max(c, c + dz * len) + (dz ? 1 : 3), (x, y, z) => {
      const v = charred(x, y, z, 865, 0.02);
      return typeof v === 'object' ? v.c : v;
    });
  }
  // A ring and a length of chain, with a sheaf hung from it.
  for (let k = 0; k < 14; k++) M.set(c + 6, H - 34 - k, c, k % 2 ? C.iron : C.rust);
  hungSheaf(M, c + 6, H - 48, c, 2, seed);
  return bundle([[M, 0.16, c, 0, c]]);
}

/**
 * The harvest altar against the far wall of the hall: steps of old field stone up to a long oak board heaped with
 * the harvest (gourds, sheaves, corn, apples, loaves) and candles, a carved gourd glowing in the middle, and behind it
 * a great wheel of woven wicker ringed with sheaves, like the sun.
 */
function buildAltar() {
  const L = 96;
  const H = 96;
  const T = 44;
  const M = new VoxelModel(L, H, T);
  const cx = L / 2;
  const stone = (x, y, z) => J(hash3(x >> 2, y >> 1, z >> 2, 871) > 0.6 ? EARTH.stoneHi : hash3(x >> 2, y >> 1, z >> 2, 872) > 0.3 ? EARTH.stone : EARTH.stoneLo, x, y, z, 873, 0.05);
  // Three stone steps.
  for (let s = 0; s < 3; s++) M.box(8 + s * 4, s * 3, 4 + s * 3, L - 8 - s * 4, s * 3 + 3, T - 4, stone);
  // The board, on trestles.
  M.box(14, 9, 14, L - 14, 20, 32, (x, y, z) => (y > 17 ? oak(x, y, z, 874) : (x < 18 || x > L - 19 || (x > cx - 2 && x < cx + 2)) ? oak(x, y, z, 875) : null));
  M.box(12, 20, 12, L - 12, 22, 34, (x, y, z) => oak(x, y, z, 876));
  // The wicker sun-wheel behind it.
  const wy = 58;
  const wz = 8;
  for (let y = 20; y < H; y++)
    for (let x = 0; x < L; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - wy);
      const a = Math.atan2(y + 0.5 - wy, x + 0.5 - cx);
      const rim = d > 30 && d < 36;
      const hub = d < 7;
      const spoke = d < 31 && Math.abs(((a / (Math.PI * 2)) * 12 + 120) % 1 - 0.5) > 0.42;
      if (!rim && !hub && !spoke) continue;
      for (let z = wz - 2; z <= wz + 2; z++) {
        const u = rim ? a * 30 : d;
        const row = Math.floor((rim ? d : a * 8) * 0.9);
        const over = (Math.floor(u / 3) + row) % 2 === 0;
        M.set(x, y, z, hub ? (d < 3.5 ? C.flameHi : C.wickerMid) : over ? C.wickerHi : C.wicker, hub && d < 3.5);
      }
    }
  // Sheaves round the rim, heads out.
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    const p0 = [cx + Math.cos(a) * 34, wy + Math.sin(a) * 34, wz + 3];
    const p1 = [cx + Math.cos(a) * 44, wy + Math.sin(a) * 44, wz + 4];
    tubeM(M, line(p0, p1, 12), (t) => 1.8 + t * 0.8, (t, d, x, y, z) => (t > 0.65 ? (hash3(x, y, z, 877) > 0.5 ? C.grainHi : C.grain) : t > 0.25 && t < 0.33 ? C.twine : strawCol(x, y, 878)));
  }
  // The harvest heaped on the board.
  const gourd = (x, y, z, r, col) => M.ellipsoid(x, y, z, r, r * 0.8, r, (xx, yy, zz) => {
    const a = Math.atan2(zz + 0.5 - z, xx + 0.5 - x);
    return Math.cos(a * 6) > 0.7 ? C.gourdLo : yy > y + r * 0.3 ? col.hi : col.c;
  });
  const ORANGE = { c: C.gourd, hi: C.gourdHi };
  const PALE = { c: 0xd8c890, hi: 0xf0e4b0 };
  const GREEN = { c: 0x5e7a3a, hi: 0x86a050 };
  for (const [x, z, r, col] of [[22, 22, 4, ORANGE], [30, 26, 3, GREEN], [36, 20, 3.4, PALE], [60, 21, 3.4, ORANGE], [66, 26, 3, PALE], [74, 22, 4.2, GREEN], [44, 28, 2.6, ORANGE], [53, 28, 2.4, GREEN]]) gourd(x, 22 + r * 0.8, z, r, col);
  // Apples and loaves.
  for (let k = 0; k < 16; k++) {
    const x = 18 + Math.round(hash3(k, 1, 2, 879) * 60);
    const z = 16 + Math.round(hash3(k, 2, 2, 879) * 16);
    if (k % 3) M.ellipsoid(x, 23.5, z, 1.4, 1.3, 1.4, hash3(k, 3, 3, 880) > 0.4 ? 0xa82a1e : 0xc8a030);
    else M.ellipsoid(x, 23.5, z, 3, 1.6, 2, (xx, yy) => (yy > 23 ? 0xb07a3a : 0x8a5a28));
  }
  // Sheaves leaning at the ends and corn cobs piled.
  for (const ex of [16, L - 17]) for (let k = 0; k < 3; k++) tubeM(M, line([ex + (k - 1) * 3, 22, 30], [ex + (k - 1) * 2, 42, 22], 20), 1.8, (t, d, x, y, z) => (t > 0.75 ? C.grainHi : Math.abs(t - 0.5) < 0.05 ? C.twine : strawCol(x, y, 881)));
  for (let k = 0; k < 10; k++) M.box(40 + k * 2, 22, 30 + (k % 2), 41 + k * 2, 23, 34 + (k % 2), k % 2 ? CORN.cob : CORN.cobLo);
  // Candles all along the front of the board.
  for (let k = 0; k < 13; k++) {
    const x = 16 + k * 5.4;
    const h = 3 + Math.round(hash3(k, 7, 7, 882) * 5);
    for (let y = 22; y < 22 + h; y++) M.set(x, y, 33, C.wax);
    M.set(x, 22 + h, 33, C.flameHi, true);
    M.set(x, 23 + h, 33, C.flameCore, true);
    for (let y = 14; y < 21; y++) if (k % 3 === 0 && y > 21 - (k % 5) - 2) M.set(x, y, 34, C.waxLo);
  }
  // In the middle, a great carved gourd with a fire in it, grinning at the hall.
  const gx = cx;
  const gy = 32;
  const gz = 22;
  M.ellipsoid(gx, gy, gz, 9, 8, 8, (x, y, z) => {
    const dx = x + 0.5 - gx;
    const dy = y + 0.5 - gy;
    const dz = z + 0.5 - gz;
    const d = Math.hypot(dx / 9, dy / 8, dz / 8);
    if (d < 0.78) return d < 0.6 ? C.flame : null;
    if (dz > 4) {
      const eye = [-3.6, 3.6].some((ex) => Math.abs(dx - ex) < 2.2 - (dy - 1) * 0.5 && dy > 0 && dy < 3.5);
      const mouth = Math.abs(dx) < 5.5 && dy < -1.5 + (dx / 5.5) ** 2 * 2 && dy > -4.5 + (dx / 5.5) ** 2 * 2.5 && !(Math.abs(Math.abs(dx) - 2.4) < 0.8 && dy > -3);
      if (eye || mouth) return C.flameHi;
    }
    return Math.cos(Math.atan2(dz, dx) * 8) > 0.75 ? C.gourdLo : dy > 3 ? C.gourdHi : C.gourd;
  });
  for (let y = 0; y < 5; y++) M.set(gx, gy + 7 + y, gz - y * 0.4, C.stalk);
  // Glow inside the eyes and mouth.
  for (let z = gz + 4; z < gz + 9; z++)
    for (let y = gy - 5; y < gy + 4; y++)
      for (let x = gx - 6; x < gx + 6; x++) {
        const cur = M.get(x, y, z);
        if (cur && (cur & 0xffffff) === C.flameHi) M.set(x, y, z, C.flameHi, true);
      }
  return bundle([[M, 0.16, cx, 0, T / 2]]);
}

/**
 * The effigy pit before the altar: a ring of field stones round a bed of ash, and in it what is left of the great
 * wicker man they burned there: a fallen cage of ribs, a leg, a burst wicker head, all charred and still glowing.
 */
function buildEffigyPit(r) {
  const S = Math.ceil((r * 2 + 1.4) / 0.14) + 6;
  const H = 30;
  const M = new VoxelModel(S, H, S);
  const c = S / 2;
  const R = r / 0.14;
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      if (d < R + 2 && d > R - 3) {
        const a = Math.atan2(z + 0.5 - c, x + 0.5 - c);
        const stoneN = Math.floor((a / (Math.PI * 2)) * 22 + 22);
        const sh = 3 + Math.round(hash3(stoneN, 1, 1, 891) * 3);
        for (let y = 0; y < sh; y++) M.set(x, y, z, J(hash3(stoneN, y >> 1, 0, 892) > 0.5 ? EARTH.stone : EARTH.stoneLo, x, y, z, 893, 0.05));
      } else if (d <= R - 3) {
        const e = hash3(x, 0, z, 894);
        M.set(x, 0, z, e > 0.9 ? C.ember : e > 0.82 ? C.emberLo : J(e > 0.4 ? C.ash : 0x3a342e, x, 0, z, 895, 0.05), e > 0.82);
        if (vnoise(x * 0.2, z * 0.2, 896) > 0.55) M.set(x, 1, z, hash3(x, 1, z, 897) > 0.92 ? C.ember : C.ashHi, hash3(x, 1, z, 897) > 0.92);
      }
    }
  // The fallen ribcage of the wicker man, arching out of the ash.
  for (let k = 0; k < 6; k++) {
    const x = c - 10 + k * 3.6;
    tubeM(M, bezier([x, 1, c - 8], [x + 1, 16 - Math.abs(k - 2.5) * 1.5, c], [x, 1, c + 8], 30), 0.9, (t, d, xx, yy, zz) => (hash3(xx, yy, zz, 898) > 0.86 ? { c: C.ember, g: true } : charred(xx, yy, zz, 899, 0.05)));
  }
  tubeM(M, line([c - 12, 7, c], [c + 10, 6, c], 40), 1.4, (t, d, x, y, z) => charred(x, y, z, 900, 0.05));
  // A leg, and the burst cage of its head.
  tubeM(M, bezier([c + 12, 1, c + 6], [c + 15, 6, c + 2], [c + 18, 2, c - 6], 20), 1.6, (t, d, x, y, z) => charred(x, y, z, 901, 0.06));
  const hx = c - 15;
  const hz = c - 6;
  M.ellipsoid(hx, 5, hz, 6, 5, 6, (x, y, z) => {
    const d = Math.hypot(x + 0.5 - hx, y - 5, z + 0.5 - hz);
    if (d < 4.7) return null;
    const lat = Math.floor((y + 40) / 2) % 2 === 0;
    const lon = Math.floor(Math.atan2(z - hz, x - hx) * 3 + 20) % 2 === 0;
    if (!lat && !lon) return null;
    return hash3(x, y, z, 902) > 0.85 ? C.ember : C.char;
  });
  // Embers glowing in the ash heaped against the ribs.
  for (let k = 0; k < 40; k++) {
    const x = c + (hash3(k, 1, 1, 903) - 0.5) * R * 1.4;
    const z = c + (hash3(k, 2, 1, 903) - 0.5) * R * 1.4;
    M.set(x, 1, z, k % 3 ? C.ember : C.flame, true);
  }
  return bundle([[M, 0.14, c, 0, c]]);
}

/** A broken joist leaning down out of the hall's rim, where the barn floor burned through and fell in. */
function buildFallenJoist(seed) {
  const L = 80;
  const H = 66;
  const T = 10;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const pts = line([2, 0, zc], [L - 6, H - 6, zc], 90);
  for (const [x, y, z] of pts)
    for (let dy = -3; dy <= 3; dy++)
      for (let dz = -2; dz <= 2; dz++) {
        const v = charred(Math.round(x), Math.round(y + dy), z + dz, 910 + seed, 0.02);
        if (typeof v === 'object') M.set(x, y + dy, z + dz, v.c, v.g);
        else M.set(x, y + dy, z + dz, v);
      }
  // Splintered end, and straw that fell through with it hanging off.
  for (let k = 0; k < 8; k++) M.set(L - 6 + (k % 4), H - 6 + Math.floor(k / 4) * 2 + (k % 3), zc + (k % 2), C.char);
  for (let k = 0; k < 10; k++) {
    const t = 0.3 + hash3(k, seed, 1, 911) * 0.6;
    const [x, y] = pts[Math.round(t * 90)];
    const len = 3 + Math.round(hash3(k, seed, 2, 912) * 6);
    for (let s = 0; s < len; s++) M.set(x + (k % 3) - 1, y - 4 - s, zc + (k % 2) * 2 - 1, s > len - 2 ? C.strawPale : C.straw);
  }
  return bundle([[M, 0.2, 0, 0, T / 2]]);
}

/** A threshing floor: a round of worn oak boards laid on the earth, grain and chaff trodden into it, a flail on it. */
function buildThreshingFloor(r, seed) {
  const S = Math.ceil((r * 2) / 0.2) + 4;
  const M = new VoxelModel(S, 3, S);
  const c = S / 2;
  for (let z = 0; z < S; z++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c) * 0.2;
      if (d > r + (vnoise(x * 0.2, z * 0.2, seed) - 0.5) * 0.5) continue;
      const board = Math.floor(x / 3);
      const seam = x % 3 === 0;
      const col = seam ? C.woodLo : hash3(board, z >> 3, 0, seed) > 0.6 ? C.woodHi : C.wood;
      M.set(x, 0, z, J(col, x, 0, z, seed + 1, 0.05));
      const g = hash3(x, 1, z, seed + 2);
      if (g > 0.86) M.set(x, 1, z, g > 0.95 ? C.grainHi : g > 0.9 ? C.husk : C.straw);
    }
  // A flail left lying on the boards.
  for (let k = 0; k < 14; k++) M.set(c - 8 + k, 1, c + 2 + Math.round(k * 0.15), k < 9 ? C.woodHi : k === 9 ? C.twine : C.wood);
  return bundle([[M, 0.2, c, 0, c]]);
}

/* ------------------------------- the den ------------------------------- */

/**
 * The Last Sheaf. A map of its own, far from the overworld: a way down through the cellars and the granary under the
 * burned tithe barn, walled in dead corn and stacked bales under charred granary frames, lit by harvest candles and
 * the ember-glow of burned timber, with Strawlings standing on its threshing floors. It opens into the harvest hall,
 * its roof held up on charred posts and pierced by shafts of dusk light where the barn floor burned through.
 * Grimthresh, the Wicker Harvester, stands there before the harvest altar and the pit where the wicker man burned.
 */
export function buildGrimthreshDen(world) {
  const { open, hall, floor } = planGrimthreshDen();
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
      const n = noise(x, z, 192);
      const patch = vnoise(x * 0.17, z * 0.17, 193) * 0.7 + vnoise(x * 0.5, z * 0.5, 194) * 0.3;
      let h = FLOOR + n * 0.06;
      // Beaten earth strewn with straw and chaff, darker where the fire went through.
      let tile = patch > 0.55 ? TILE.PATH : patch < 0.3 ? TILE.DIRT : TILE.FARMLAND;
      let r = 0.95 + patch * 0.1;
      let g = 0.82 + patch * 0.1;
      let b = 0.55;
      if (tile === TILE.DIRT) {
        r = 0.78;
        g = 0.66;
        b = 0.52;
      }
      if (floor[i]) {
        tile = TILE.PATH;
        r = 1.05;
        g = 0.92;
        b = 0.6;
      }
      if (hall[i]) {
        // The hall's floor: trodden straw, gold under the shafts of light, scorched round the pit.
        const pd = Math.hypot(x + 0.5 - (V.pit.x - OX), z + 0.5 - (V.pit.z - OZ));
        const scorch = Math.max(0, 1 - pd / 9);
        if (scorch > 0.1) tile = TILE.ASH;
        r += 0.12 - scorch * 0.4;
        g += 0.06 - scorch * 0.4;
        b -= scorch * 0.25;
      }
      if (!open[i]) {
        const cd = Math.hypot(x + 0.5 - hx, z + 0.5 - hz);
        const beyond = cd - V.hall.r;
        const strata = vnoise(x * 0.13, z * 0.11, 195) * 0.65 + vnoise(x * 0.45, z * 0.45, 196) * 0.35;
        h = WALL + n * 0.9 + vnoise(x * 0.3, z * 0.3, 197) * 1.4;
        // Round the hall the cellar walls climb in old stone footings to the barn floor.
        if (cd < V.hall.r) h = 12 + n * 1.2;
        else if (z < hz + V.hall.r + 6 && beyond < 14) h = (beyond < 2 ? 8 : beyond < 5 ? 11 : 14) + vnoise(x * 0.3, z * 0.3, 198) * 1.2;
        tile = strata > 0.62 ? TILE.STONE : strata < 0.32 ? TILE.DIRT : TILE.GRAVEL;
        r = tile === TILE.DIRT ? 0.7 + strata * 0.1 : 0.7;
        g = tile === TILE.DIRT ? 0.56 + strata * 0.08 : 0.64;
        b = tile === TILE.DIRT ? 0.44 : 0.56;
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
  group.name = 'grimthresh-den';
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

  /* ------------------------------ granary frames ------------------------------ */
  // A charred granary frame spans the way down every dozen strides or so, set square across it (spaced out so the
  // follow camera is seldom behind one; the one over the hunter steps aside, see update).
  const arches = [buildTimberArch(1), buildTimberArch(2)];
  let archN = 0;
  const archGroups = [];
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
      const g = add(arches[archN % 2], OX + lx, FLOOR - 0.3, OZ + lz, along + Math.PI / 2, 1);
      g.name = 'grimthresh-granary-arch';
      archGroups.push(g);
      // The posts stand just inside the walls of the way.
      const nx = Math.cos(along);
      const nz = -Math.sin(along);
      for (const sd of [-1, 1]) world.circle(OX + lx + nx * sd * 5.2, OZ + lz + nz * sd * 5.2, 0.6);
      if (archN % 2 === 1) lights.push({ x: OX + lx, y: FLOOR + 5.5, z: OZ + lz, color: 0xffa040 });
      archN++;
    }
  }

  /* --------------------------- dead corn, bales and candles --------------------------- */
  // Dead corn stands higher than a man along every wall of the way; bales are stacked against it here and there,
  // and harvest candles burn among them.
  const corn = [1, 2, 3, 4].map((s) => buildCornClump(s));
  const bales = [buildBaleStack(1), buildBaleStack(2), buildBaleStack(3)];
  const stooks = [buildStook(1), buildStook(2)];
  const candles = [buildCandles(1), buildCandles(2), buildCandles(3)];
  let cornN = 0;
  let baleN = 0;
  let candleN = 0;
  for (let z = 3; z < D - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!open[i]) continue;
      const edge = !open[i - 1] || !open[i + 1] || !open[i - W] || !open[i + W];
      if (!edge) continue;
      const n = noise(x, z, 199);
      const wx = OX + x + 0.5;
      const wz = OZ + z + 0.5;
      if (entryHall(x, z) && z > D - 8) continue;
      if (n < 0.05 && baleN < 26) {
        add(bales[baleN % 3], wx, sample(wx, wz), wz, n * 90 + x, 1);
        world.circle(wx, wz, 1.3);
        baleN++;
      } else if (n > 0.93 && candleN < 30) {
        add(candles[candleN % 3], wx, sample(wx, wz), wz, n * 60, 1);
        if (candleN % 2 === 0) lights.push({ x: wx, y: FLOOR + 1.4, z: wz, color: 0xffb050 });
        candleN++;
      } else if (n < 0.5 && cornN < 170 && (x + z) % 2 === 0) {
        add(corn[cornN % 4], wx, sample(wx, wz) - 0.1, wz, n * 70, 0.95 + (cornN % 3) * 0.12);
        cornN++;
      }
    }
  }
  // The threshing floors: a round of boards in each, stooks round the edge and a crow perch.
  const perches = [buildCrowPerch(1), buildCrowPerch(2)];
  V.hollows.forEach(([px, pz, pr], h) => {
    add(buildThreshingFloor(pr - 2.4, 920 + h), OX + px, FLOOR + 0.02, OZ + pz, h, 1);
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + px * 0.2 + 0.6;
      const lx = Math.floor(px + Math.cos(a) * (pr - 1.6));
      const lz = Math.floor(pz + Math.sin(a) * (pr - 1.6));
      if (!cellOpen(lx, lz)) continue;
      const x = OX + lx + 0.5;
      const z = OZ + lz + 0.5;
      if (k === 1) add(perches[h % 2], x, sample(x, z), z, a, 1);
      else if (k === 3) add(candles[h % 3], x, sample(x, z), z, a, 1.2);
      else add(stooks[k % 2], x, sample(x, z), z, a, 1);
      world.circle(x, z, 0.7);
    }
    lights.push({ x: OX + px, y: FLOOR + 3, z: OZ + pz, color: 0xffc070 });
  });

  /* ------------------------------ the harvest hall ------------------------------ */
  // Broken joists leaning down out of the rim, where the barn floor burned through and fell in.
  const joists = [buildFallenJoist(1), buildFallenJoist(2)];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.2;
    // Not across the mouth of the way in (south), nor over the altar (north).
    const s = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(s - Math.PI / 2) < 0.5 || Math.abs(s + Math.PI / 2) < 0.45) continue;
    const rr = V.hall.r + 1.5;
    const x = V.hall.x + Math.cos(a) * rr;
    const z = V.hall.z + Math.sin(a) * rr;
    const g = add(joists[k % 2], x, FLOOR + 3, z, 0, 1);
    g.rotation.y = -a + Math.PI;
    g.name = 'grimthresh-joist';
  }
  // The charred posts that hold the floor up.
  const posts = [buildPost(1), buildPost(2)];
  V.posts.forEach(([lx, lz, pr], k) => {
    const g = add(posts[k % 2], OX + lx, FLOOR - 0.2, OZ + lz, k * 0.4, 1);
    g.name = 'grimthresh-post';
    world.circle(OX + lx, OZ + lz, pr + 0.4);
    add(candles[k % 3], OX + lx + pr + 1, FLOOR, OZ + lz + 1, k, 1.3);
    lights.push({ x: OX + lx, y: FLOOR + 2.2, z: OZ + lz + pr + 1.4, color: 0xff9a3a });
  });
  // Bales and stooks round the hall's rim, between the joists.
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + 0.11;
    const s = Math.atan2(Math.sin(a), Math.cos(a));
    if (Math.abs(s - Math.PI / 2) < 0.4 || Math.abs(s + Math.PI / 2) < 0.5) continue;
    const rr = V.hall.r - 2.6;
    const x = V.hall.x + Math.cos(a) * rr;
    const z = V.hall.z + Math.sin(a) * rr;
    if (!cellOpen(Math.floor(x - OX), Math.floor(z - OZ))) continue;
    add(k % 3 === 0 ? stooks[k % 2] : bales[k % 3], x, FLOOR, z, -a + Math.PI / 2, 1);
    world.circle(x, z, 1.2);
  }

  /* ------------------------------- altar and pit ------------------------------- */
  const altar = add(buildAltar(), V.altar.x, FLOOR - 0.4, V.altar.z - 1.5, 0, 1);
  altar.name = 'grimthresh-altar';
  for (let dx = -6; dx <= 6; dx += 2) world.circle(V.altar.x + dx, V.altar.z - 0.5, 1.6);
  lights.push({ x: V.altar.x, y: FLOOR + 5, z: V.altar.z + 3, color: 0xff8a2a });
  lights.push({ x: V.altar.x - 6, y: FLOOR + 3, z: V.altar.z + 2, color: 0xffc060 });
  lights.push({ x: V.altar.x + 6, y: FLOOR + 3, z: V.altar.z + 2, color: 0xffc060 });
  const pit = add(buildEffigyPit(V.pit.r), V.pit.x, FLOOR - 0.05, V.pit.z, 0.3, 1);
  pit.name = 'grimthresh-effigy-pit';
  lights.push({ x: V.pit.x, y: FLOOR + 1.6, z: V.pit.z, color: 0xff5a1a });

  // The way out is a rune gate across the entry hall. Walk into its opening to leave.
  const gateX = V.gate.x;
  const gateZ = V.gate.z;
  placeRuneGate(world, { name: 'grimthresh-den-gate', parent: group, x: gateX, z: gateZ, y: FLOOR, yaw: Math.PI, collide: false });
  for (const lx of [-3.3, 3.3]) world.circle(gateX + lx, gateZ, 0.9);
  lights.push({ x: gateX, y: FLOOR + 2.5, z: gateZ - 4, color: 0xffd8a0 });

  /* ------------------------------ shafts of light ------------------------------ */
  // Dusk light falls in through the holes the fire burned in the barn floor overhead.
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
        float ray = 0.55 + 0.45 * sin(vUv.x * 30.0 + sin(uTime * 0.3 + vUv.x * 9.0) * 2.0);
        float a = smoothstep(0.0, 0.3, vUv.y) * (1.0 - vUv.y * 0.4) * ray * 0.1;
        gl_FragColor = vec4(vec3(1.0, 0.74, 0.42) * a, a);
      }`,
  });
  const shafts = [];
  for (const [dx, dz, r0, r1] of [[0, -2, 4, 7], [-13, 8, 2, 3.6], [12, 12, 2.4, 4], [9, -14, 1.8, 3]]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, 24, 20, 1, true), shaftMat);
    shaft.position.set(V.hall.x + dx, FLOOR + 12, V.hall.z + dz);
    shaft.rotation.z = 0.1;
    shaft.name = 'grimthresh-light-shaft';
    shaft.renderOrder = 5;
    group.add(shaft);
    shafts.push(shaft);
    lights.push({ x: V.hall.x + dx, y: FLOOR + 6, z: V.hall.z + dz, color: 0xffc890 });
  }

  /* ------------------------------- particles ------------------------------- */
  // Chaff and dust drifting in the air down the way, and embers rising from the pit and floating up the shafts.
  const BITS = 300;
  const openCells = [];
  const hallCells = [];
  for (let i = 0; i < W * D; i++) {
    if (!open[i]) continue;
    openCells.push(i);
    if (hall[i] && Math.hypot((i % W) + 0.5 - hx, Math.floor(i / W) + 0.5 - hz) < 16) hallCells.push(i);
  }
  const pos = new Float32Array(BITS * 3);
  const col = new Float32Array(BITS * 3);
  const size = new Float32Array(BITS);
  const life = new Float32Array(BITS);
  const state = Array.from({ length: BITS }, () => ({}));
  // The bits run on World 1's clock with fixed dice (ClockBits), so every hunter in here sees the same ones.
  const clock = new ClockBits(BITS, 0x7e25);
  const R = clock.r;
  const respawn = (k) => {
    const s = state[k];
    s.ember = k % 3 === 0;
    if (s.ember && k % 2 === 0) {
      // From the pit.
      s.x = V.pit.x + (R() - 0.5) * V.pit.r * 1.6;
      s.z = V.pit.z + (R() - 0.5) * V.pit.r * 1.6;
      s.y = FLOOR + 0.3;
    } else {
      const cells = s.ember ? hallCells : openCells;
      const i = cells[Math.floor(R() * cells.length)];
      s.x = OX + (i % W) + R();
      s.z = OZ + Math.floor(i / W) + R();
      s.y = s.ember ? FLOOR + 0.5 + R() * 6 : FLOOR + 0.4 + R() * 4;
    }
    s.vy = s.ember ? 0.6 + R() * 1.1 : (R() - 0.5) * 0.3;
    s.max = s.ember ? 3 + R() * 4 : 4 + R() * 5;
  };
  for (let k = 0; k < BITS; k++) {
    const F = clock.fixed(k);
    col.set(k % 3 === 0 ? [1.0, 0.5, 0.15] : k % 3 === 1 ? [0.95, 0.82, 0.5] : [0.8, 0.7, 0.5], k * 3);
    size[k] = k % 3 === 0 ? 0.06 + F() * 0.06 : 0.07 + F() * 0.08;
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

  const minimap = paintSheafMap(open, hall, floor);

  return {
    kind: 'grimthresh',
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
    area: 'Hollin Fields',
    areaBanner: ['Falenstine Marches', 'Hollin Fields'],
    hint: `The Last Sheaf — the lair of Grimthresh, the Wicker Harvester, under the burned tithe barn. For hunters of level ${V.level} and up. Walk into the gate to enter.`,
    enterNote: 'Strawlings stand on the threshing floors. Grimthresh, the Wicker Harvester, waits in the harvest hall. Mind his scythe: it reaps all the way round.',
    /** What stands where: the Strawlings down the way, then Grimthresh in the harvest hall. */
    posts: [
      ...V.guards.map(([x, z]) => ({ type: 'strawling', x, z, delay: 30 })),
      { type: 'grimthresh', x: V.nest.x, z: V.nest.z, delay: 120 },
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
     * Drifts the chaff and the embers. Called every frame while the cellars are on screen. `at` is the hunter: the
     * granary frame over them (and the next one back, where the follow camera looks down through it) steps aside.
     */
    update(dt, at = null) {
      if (!group.visible) return;
      if (at) for (const a of archGroups) a.visible = Math.hypot(a.position.x - at.x, a.position.z - at.z) > 9;
      shaftMat.uniforms.uTime.value += dt;
      const T = worldSeconds();
      const move = (s, dt) => {
        s.age += dt;
        const wob = s.ember ? 0.4 : 0.5;
        s.x += Math.sin(s.age * 1.5 + s.phase) * wob * dt;
        s.y += (s.vy + (s.ember ? 0 : Math.sin(s.age * 1.9 + s.phase) * 0.2)) * dt;
        s.z += Math.cos(s.age * 1.2 + s.phase) * wob * dt;
      };
      for (let k = 0; k < BITS; k++) {
        const s = state[k];
        clock.tick(k, s, T, respawn, move);
        if (s.y < FLOOR) s.gone = true;
        pos[k * 3] = s.x;
        pos[k * 3 + 1] = s.y;
        pos[k * 3 + 2] = s.z;
        const fade = Math.sin(Math.min(1, s.age / s.max) * Math.PI);
        // Embers flicker; chaff just glints as it turns.
        life[k] = s.ember ? fade * (0.5 + 0.5 * Math.max(0, Math.sin(s.age * 9 + s.phase * 3))) : fade * 0.32;
        if (s.gone) life[k] = 0;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

function paintSheafMap(open, hall, floor) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = D;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, D);
  for (let i = 0; i < W * D; i++) {
    const rgb = floor[i] ? [176, 140, 80] : hall[i] ? [150, 122, 70] : open[i] ? [122, 100, 62] : [36, 28, 20];
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.fillStyle = '#ff6a1a';
  ctx.fillRect(V.altar.x - OX - 4, V.altar.z - OZ - 1, 8, 3);
  ctx.fillStyle = '#ff3a10';
  ctx.fillRect(V.pit.x - OX - 2, V.pit.z - OZ - 2, 4, 4);
  ctx.fillStyle = '#ffd27a';
  ctx.fillRect(V.nest.x - OX - 2, V.nest.z - OZ - 2, 4, 4);
  return c;
}

/* ------------------------------- the gate in Hollin Fields ------------------------------- */

/**
 * The burned tithe barn: a frame of charred oak posts and wall planks burned to ragged heights, a ridge beam fallen
 * across it, a few rafters standing like ribs and burned hay heaped inside, still smouldering. The doorway in its
 * front wall is left open: the rune gate stands in it. Model +z is out through the doorway; origin at the doorway.
 */
function buildBarnRuin() {
  const L = 64;
  const H = 30;
  const T = 52;
  const M = new VoxelModel(L, H, T);
  const cx = L / 2;
  const front = T - 3;
  const back = 2;
  const left = 2;
  const right = L - 3;
  const door = 15;
  const ruin = (x, z, base) => base - Math.round(vnoise(x * 0.18 + z * 0.18, 0, 941) * base * 0.75 + hash3(x, 0, z, 942) * 2);
  const wallAt = (x, y, z, hgt, seed) => {
    if (y >= hgt) return;
    const plank = (x + z) % 3 === 0;
    const v = charred(x, y, z, seed, y > hgt - 3 ? 0.06 : 0.01);
    if (typeof v === 'object') M.set(x, y, z, v.c, v.g);
    else M.set(x, y, z, plank ? 0x140e0a : y < 3 ? oak(x, y, z, seed + 1) : v);
  };
  // Stone footings all round.
  for (let z = back; z <= front; z++)
    for (let x = left; x <= right; x++) {
      const edge = x === left || x === right || z === back || z === front;
      if (!edge) continue;
      if (z === front && Math.abs(x + 0.5 - cx) < door) continue;
      for (let y = 0; y < 2; y++) M.set(x, y, z, J(hash3(x >> 1, y, z >> 1, 943) > 0.5 ? EARTH.stone : EARTH.stoneLo, x, y, z, 944));
    }
  // The walls: planks burned to ragged heights, the front wall highest beside the door.
  for (let x = left; x <= right; x++) {
    const nearDoor = Math.abs(x + 0.5 - cx) - door;
    if (nearDoor >= 0) for (let y = 2; y < H; y++) wallAt(x, y, front, ruin(x, front, nearDoor < 6 ? 26 : 18), 945);
    for (let y = 2; y < H; y++) wallAt(x, y, back, ruin(x, back, 14), 946);
  }
  for (let z = back; z <= front; z++)
    for (const x of [left, right]) for (let y = 2; y < H; y++) wallAt(x, y, z, ruin(x, z, 16 - (z < 20 ? 6 : 0)), 947);
  // The corner posts and the door posts stand tallest.
  for (const [px, pz, ph] of [[left, back, 22], [right, back, 18], [left, front, 26], [right, front, 24], [cx - door - 1, front, 29], [cx + door, front, 28], [left, 26, 24], [right, 26, 20]])
    for (let y = 0; y < ph; y++)
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const v = charred(px + dx, y, pz + dz, 948, 0.015);
          if (typeof v === 'object') M.set(px + dx, y, pz + dz, v.c, v.g);
          else M.set(px + dx, y, pz + dz, v);
        }
  // A lintel beam over the door, burned through and hanging down on one side.
  tubeM(M, line([cx - door - 1, 28, front], [cx + 4, 27, front], 30), 1.2, (t, d, x, y, z) => charred(x, y, z, 949, 0.03));
  tubeM(M, line([cx + 4, 27, front], [cx + 9, 17, front + 1], 20), 1.1, (t, d, x, y, z) => charred(x, y, z, 950, 0.05));
  // Rafters standing like ribs, and the ridge beam fallen across inside.
  for (const z of [12, 22, 34]) {
    tubeM(M, line([left, 16, z], [cx, 29, z], 30), 1, (t, d, x, y, zz) => (t > 0.7 && z === 22 ? null : charred(x, y, zz, 951, 0.02)));
    if (z !== 34) tubeM(M, line([right, 14, z], [cx + 6, 25, z], 24), 1, (t, d, x, y, zz) => charred(x, y, zz, 952, 0.02));
  }
  tubeM(M, line([cx - 18, 2, 8], [cx + 14, 13, 38], 60), 1.6, (t, d, x, y, z) => charred(x, y, z, 953, 0.03));
  // Burned hay heaped inside, smouldering, and ash.
  for (let z = back + 1; z < front; z++)
    for (let x = left + 1; x < right; x++) {
      const v = vnoise(x * 0.15, z * 0.15, 954);
      const hgt = v > 0.5 ? Math.round((v - 0.5) * 12) : 0;
      M.set(x, 0, z, J(hash3(x, 0, z, 955) > 0.5 ? C.ash : 0x4a443e, x, 0, z, 956, 0.05));
      for (let y = 1; y <= hgt; y++) {
        const e = hash3(x, y, z, 957);
        if (y === hgt && e > 0.93) M.set(x, y, z, C.ember, true);
        else M.set(x, y, z, y === hgt && e > 0.5 ? C.ashHi : e > 0.6 ? C.strawLo : C.char);
      }
    }
  // The broken floor inside the door, falling away into the dark under the barn: the way down.
  for (let z = front - 14; z < front - 1; z++)
    for (let x = cx - 9; x < cx + 9; x++) {
      if (Math.hypot((x + 0.5 - cx) / 9, (z + 0.5 - (front - 7)) / 6.5) > 1) continue;
      M.set(x, 0, z, 0x0c0806);
      for (let y = 1; y < 6; y++) M.clear(x, y, z);
    }
  return bundle([[M, 0.25, cx, 0, front + 3.5]]);
}

/** A scarecrow on its pole at the field's edge, arms out, a crow on its hat: a hint of what waits below. */
function buildScarecrow() {
  const L = 30;
  const H = 46;
  const T = 10;
  const M = new VoxelModel(L, H, T);
  const zc = T / 2;
  const cx = L / 2;
  for (let y = 0; y < 40; y++) M.set(cx, y, zc, oak(cx, y, zc, 961));
  for (let x = 2; x < L - 2; x++) M.set(x, 28, zc, oak(x, 28, zc, 962));
  // A sack coat, straw at the cuffs and the hem.
  M.box(cx - 4, 18, zc - 2, cx + 5, 30, zc + 3, (x, y, z) => (y === 21 ? C.twine : hash3(x, y, z, 963) > 0.8 ? C.patch : C.coat));
  for (let x = 3; x < L - 3; x++) for (const dy of [-1, 0, 1]) if (Math.abs(x - cx) > 4) M.set(x, 28 + dy, zc, Math.abs(x - cx) > 11 ? C.straw : C.coatMid);
  for (let x = cx - 4; x <= cx + 4; x++) for (let y = 14; y < 18; y++) if (hash3(x, y, 0, 964) > 0.3) M.set(x, y, zc, C.strawHi);
  // A sack head with button eyes, and a hat.
  M.ellipsoid(cx + 0.5, 34, zc + 0.5, 3.5, 3.8, 3.2, (x, y, z) => (z > zc + 2 && y === 35 && (x === cx - 1 || x === cx + 2) ? C.button : C.sack));
  for (let z = zc - 6; z <= zc + 6; z++) for (let x = cx - 6; x <= cx + 6; x++) if (Math.hypot(x - cx, z - zc) < 6.2) M.set(x, 38, z, C.hat);
  M.box(cx - 2, 39, zc - 2, cx + 3, 43, zc + 3, C.hat);
  crowAt(M, cx - 1, 43, zc, 965);
  return bundle([[M, 0.14, cx, 0, zc]]);
}

/**
 * The rune gate in Hollin Fields: it stands in the burned doorway of the old tithe barn north of the Farm Road,
 * between Hollin Farm and Marrow Farm, facing the lane up from the road. Burned hay and bales lie in the yard, a
 * scarecrow stands at the field's edge with a crow on its hat, and an overturned hay cart lies by the barn wall.
 */
export function placeTitheBarn(world) {
  const g = V.outer.gate;
  placeRuneGate(world, { name: 'sheaf-gate', x: g.x, z: g.z, yaw: g.yaw });
  const fx = Math.sin(g.yaw);
  const fz = Math.cos(g.yaw);
  // Back and to the side, in the gate's frame.
  const at = (back, side) => ({ x: g.x - fx * back + fz * side, z: g.z - fz * back - fx * side });
  // The barn, round and behind the gate; the gate is its doorway. It is the gate's own dressing.
  const barn = at(0, 0);
  world.putAt(buildBarnRuin(), barn.x, barn.z, g.yaw, 1);
  markGateDressing(world, barn.x, barn.z);
  // Its walls: the front wall either side of the door, the sides and the back.
  for (let s = 4.6; s <= 7.6; s += 1) for (const sd of [-1, 1]) {
    const p = at(0.4, sd * s);
    world.circle(p.x, p.z, 0.55);
  }
  for (let b = 0.4; b <= 12; b += 1) for (const sd of [-1, 1]) {
    const p = at(b, sd * 7.6);
    world.circle(p.x, p.z, 0.55);
  }
  for (let s = -7.6; s <= 7.6; s += 1) {
    const p = at(12.5, s);
    world.circle(p.x, p.z, 0.55);
  }
  // Out in the yard: an overturned stack of bales by the wall, a stook, and the scarecrow at the field's edge.
  const bale = at(-1.5, 10.5);
  world.putAt(buildBaleStack(4), bale.x, bale.z, g.yaw + 0.3, 1);
  world.circle(bale.x, bale.z, 1.4);
  const stook = at(-4, -10);
  world.putAt(buildStook(3), stook.x, stook.z, g.yaw, 1.1);
  world.circle(stook.x, stook.z, 0.7);
  const crow = at(-7, 11);
  world.putAt(buildScarecrow(), crow.x, crow.z, g.yaw - 0.5, 1.15);
  world.circle(crow.x, crow.z, 0.4);
  world.lightSpots.push({ x: g.x + fx * 2, y: world.heightAt(g.x, g.z) + 2.4, z: g.z + fz * 2, color: 0xff8a3a });
  const inside = at(4, 0);
  world.lightSpots.push({ x: inside.x, y: world.heightAt(inside.x, inside.z) + 1.2, z: inside.z, color: 0xff5a1a });
}
