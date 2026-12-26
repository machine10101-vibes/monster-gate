import { finfish } from './fishModels.js';
import { VoxelModel, hash3, jitter, mix, shade, smoothstep } from '../engine/voxel.js';
import { buildStump, bundle } from './models.js';
import { greedyMesh } from '../entities/greedyMesh.js';
import { STONE, carveCrags, cragPlanes, creaseCrags, norm, rnd, scatter, surfaceOf } from './rockSculpt.js';
import { METALS } from '../data/metals.js';
import { SPECIAL_ORE_LIST } from '../data/specialOres.js';
import { PRECIOUS_LIST } from '../data/preciousMetals.js';
import { arrowIdFor, headIdFor } from '../data/fletching.js';
import { plateIdFor } from '../data/plates.js';
import { ESSENCE_GRADES } from '../data/enchanting.js';
import { GRAND_FLASKS } from '../data/grandGear.js';
import { LEATHER_MODELS } from './leatherModels.js';
import { TEXTILE_MODELS } from './textileModels.js';
import { bottleHeight, paintPotion, potionStyle } from './potionModels.js';
import { ORES } from './oreRocks.js';
import { arrowVoxels, featherVoxels, headVoxels, shaftVoxels } from './arrowPartModels.js';

const J = (c, x, y, z, s = 0, a = 0.07) => jitter(c, a, hash3(x, y, z, s));

function blob(m, cx, cy, cz, rx, ry, rz, color, seed, noise = 0.3) {
  for (let z = Math.floor(cz - rz - 1); z <= Math.ceil(cz + rz + 1); z++)
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++)
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const dz = (z + 0.5 - cz) / rz;
        const d = dx * dx + dy * dy + dz * dz;
        if (d <= 1 + (hash3(x, y, z, seed) - 0.5) * noise) {
          const c = typeof color === 'function' ? color(x, y, z, d) : color;
          if (c !== null && c !== undefined) m.set(x, y, z, c);
        }
      }
}

/* ------------------------------------------------------------------ */
/* Raw ore, as it is carried (the rocks themselves are in oreRocks.js)  */
/* ------------------------------------------------------------------ */

// The crag sculpting itself (planes, flat-lit facets, creases) lives in rockSculpt.js, shared with the scenery rocks.

/** A lump of raw metal bedded in the stone: it bulges out of the face, lit on top, dark below. */
function nugget(M, ore, bx, by, bz, r, out, seed, stain = true) {
  const R = Math.ceil(r) + 1;
  const cx = bx + out[0] * r * 0.25, cy = by + out[1] * r * 0.25, cz = bz + out[2] * r * 0.25;
  for (let dz = -R; dz <= R; dz++)
    for (let dy = -R; dy <= R; dy++)
      for (let dx = -R; dx <= R; dx++) {
        const x = Math.round(cx + dx), y = Math.round(cy + dy), z = Math.round(cz + dz);
        if (!M.inside(x, y, z) || y < 1) continue;
        // A blocky lump, not a ball: the corners are knocked off unevenly.
        const d = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) * 0.55 + Math.hypot(dx, dy, dz) * 0.45;
        const lim = r * (0.82 + hash3(x >> 1, y >> 1, z >> 1, seed) * 0.36);
        if (d > lim) {
          // Stain the stone around it with the ore's tarnish.
          if (stain && d < lim + 1.6 && M.has(x, y, z) && hash3(x, y, z, seed + 3) > 0.45) M.set(x, y, z, mix(M.get(x, y, z) & 0xffffff, ore.patina, 0.38));
          continue;
        }
        const up = dy / (r || 1);
        let c = up > 0.3 ? ore.hi : up < -0.3 ? ore.lo : ore.vein;
        const h = hash3(x, y, z, seed + 1);
        if (h > 0.9) c = ore.hi; else if (h < 0.12) c = ore.lo;
        M.set(x, y, z, J(c, x, y, z, seed + 2, 0.05));
      }
  M.set(Math.round(cx + out[0] * r * 0.7), Math.round(cy + out[1] * r * 0.7 + 0.4), Math.round(cz + out[2] * r * 0.7), ore.spark, true);
}

/** A shard of metal driven out of the rock along `dir`: a tapering four-sided spike, one side bright, one dark. */
function shard(M, ore, bx, by, bz, dir, len, width, seed) {
  const [ux, uy, uz] = dir;
  // Two axes across the shard.
  const a = norm(-uz, 0, ux + 0.001);
  const b = [uy * a[2] - uz * a[1], uz * a[0] - ux * a[2], ux * a[1] - uy * a[0]];
  for (let t = -2; t <= len; t += 0.5) {
    const k = Math.max(0, t) / len;
    // Widest a little above the root, then a long taper to the point; the tip is cut on a slant.
    const w = width * (k < 0.18 ? 0.8 + k * 1.1 : 1 - Math.pow((k - 0.18) / 0.82, 1.5));
    if (w <= 0.05) continue;
    for (let i = -Math.ceil(w); i <= Math.ceil(w); i++)
      for (let j = -Math.ceil(w); j <= Math.ceil(w); j++) {
        if (Math.abs(i) + Math.abs(j) * 0.8 > w + 0.25) continue;
        const x = Math.round(bx + ux * t + a[0] * i + b[0] * j);
        const y = Math.round(by + uy * t + a[1] * i + b[1] * j);
        const z = Math.round(bz + uz * t + a[2] * i + b[2] * j);
        if (!M.inside(x, y, z) || y < 1) continue;
        const lit = (a[1] * i + b[1] * j) * 0.9 + (a[0] * i + b[0] * j) * 0.5;
        let c = lit > 0.35 ? ore.hi : lit < -0.35 ? ore.lo : ore.vein;
        if (Math.abs(i) + Math.abs(j) < 0.5 && w > 1.2 && hash3(x, y, z, seed) > 0.6) c = ore.hi;
        M.set(x, y, z, J(c, x, y, z, seed + 1, 0.045));
      }
  }
  const tx = Math.round(bx + ux * (len - 1)), ty = Math.round(by + uy * (len - 1)), tz = Math.round(bz + uz * (len - 1));
  if (M.inside(tx, ty, tz)) M.set(tx, ty, tz, ore.spark, true);
}

/** A thin seam of ore wandering across the rock face along a tilted plane. */
function seam(M, ore, surface, c, n, off, seed) {
  for (const [x, y, z] of surface) {
    const d = (x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2] - off + Math.sin(x * 0.5 + z * 0.37 + seed) * 1.3;
    if (Math.abs(d) > 0.75) continue;
    const h = hash3(x, y, z, seed + 50);
    if (h < 0.22) continue; // broken, not a painted line
    M.set(x, y, z, J(h > 0.82 ? ore.hi : h < 0.4 ? ore.lo : ore.vein, x, y, z, seed + 51, 0.05), h > 0.97);
  }
}

/* ------------------------------------------------------------------ */
/* Goods                                                               */
/* ------------------------------------------------------------------ */

function oreChunk(kind) {
  const ore = ORES[kind] || ORES.iron;
  const M = new VoxelModel(22, 20, 22);
  const seed = { copper: 4, iron: 14, coal: 19, mithril: 24, adamite: 29, titanium: 34, platinum: 39 }[kind] || 9;
  // A fist of broken stone with the metal showing: lumps in the faces, a seam, and two small shards.
  const crags = [
    cragPlanes(11, 5.5, 11, 8, 6.5, 7.4, seed * 5 + 1, 11),
    cragPlanes(6.5, 3.5, 12.5, 5, 4.2, 4.6, seed * 5 + 2, 8),
  ];
  carveCrags(M, crags, STONE, seed);
  creaseCrags(M, crags, seed);
  const surface = surfaceOf(M, 2);
  seam(M, ore, surface, [11, 6, 11], norm(0.4, 0.8, 0.3), 1, seed);
  const out = ([x, y, z]) => norm(x - 11, y - 4, z - 11);
  scatter(surface, 6, 4.5, seed + 20, (p) => p[1] >= 3).forEach((p, i) => nugget(M, ore, p[0], p[1], p[2], 1.5 + rnd(i, seed, 68) * 1.1, out(p), seed + 30 + i));
  scatter(surface, 2, 6, seed + 40, (p) => p[1] >= 8).forEach((p, i) => {
    const o = out(p);
    shard(M, ore, p[0], p[1], p[2], norm(o[0] * 0.8, Math.max(0.5, o[1]) + 0.4, o[2] * 0.8), 5 + i * 2, 1.4, seed + 50 + i);
  });
  return [M, 0.045, 11, 0, 11];
}

/**
 * A potion as a carried or dropped good (and its bag picture): the bottle from src/world/potionModels.js with its
 * glass painted as pale, brew-tinted voxels, since goods are drawn as voxels only.
 */
function potionBottle(kind) {
  const res = 2;
  const half = 5 * res + 1;
  const M = new VoxelModel(half * 2 + 1, Math.ceil(bottleHeight(potionStyle(kind)) * res) + 2, half * 2 + 1);
  paintPotion((a, b, h, c, glow) => M.set(half + a, h, half - 1 - b, c, glow), kind, { res, glass: 'voxel' });
  return [M, 0.035, half, 0, half];
}

function tuskWhistle(band, gem) {
  const M = new VoxelModel(18, 19, 10);
  for (let y = 0; y < 18; y++) {
    const r = Math.min(3.6, 0.6 + y * 0.29);
    const cx = 5 + 7 * (1 - y / 17) ** 3;
    for (let x = 0; x < 18; x++) for (let z = 0; z < 10; z++) {
      if (Math.hypot(x - cx, z - 5) > r) continue;
      const c = [8, 9, 14, 16].includes(y) ? 0xf8b648 : y > 9 ? band : 0xf9ddb1;
      M.set(x, y, z, J(c, x, y, z, 17, 0.08));
    }
  }
  M.set(5, 12, 9, gem);
  return [M, 0.07, 8, 0, 5];
}

/** Two crossed bones: what every monster leaves behind. */
function bonesModel() {
  const M = new VoxelModel(20, 8, 16);
  const bone = (x0, z0, x1, z1, seed) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = Math.round(x0 + (x1 - x0) * t);
      const z = Math.round(z0 + (z1 - z0) * t);
      for (let y = 0; y < 2; y++) M.set(x, y, z, J(y ? 0xeae0c8 : 0xc8b890, x, y, z, seed, 0.05));
    }
    for (const [kx, kz] of [[x0, z0], [x1, z1]]) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dz) > 1 && (dx || dz) && (kx + dx + kz + dz) % 2) continue;
        for (let y = 0; y < 3; y++) M.set(kx + dx, y, kz + dz, J(y === 2 ? 0xf4ecd6 : 0xdacfb0, kx + dx, y, kz + dz, seed + 1, 0.05));
      }
    }
  };
  bone(3, 3, 16, 12, 81);
  bone(3, 12, 16, 3, 83);
  return [M, 0.07, 10, 0, 8];
}

function shrimpModel() {
  const M = new VoxelModel(34, 23, 12);
  const body = 0xe6b49a;
  const band = 0xb96448;
  const belly = 0xffd9c8;
  const n = 26;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = -0.35 + t * 3.0;
    const cx = 11 + Math.cos(a) * 6.6;
    const cy = 9 + Math.sin(a) * 6.2;
    const r = 2.9 - t * 1.5;
    for (let z = 0; z < 10; z++)
      for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++)
        for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
          const dz = z + 0.5 - 5;
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy, dz * 1.15);
          if (d > r) continue;
          const seg = Math.floor(t * 9) % 2 === 0;
          let c = seg ? body : band;
          if (y + 0.5 < cy - r * 0.35 && t > 0.2) c = belly;
          if (t > 0.9) c = 0xff8a5a;
          M.set(x, y, z, J(c, x, y, z, 31, 0.05));
        }
  }
  for (const side of [-1, 1]) {
    limb(M, [18, 8, 5 + side], [32, 15 + side * 3, 5 + side * 4], 1, .91, band);
    blob(M, 19, 8, 5 + side * 2, 1.5, 1.5, 1.5, 0x211811, 32);
    M.set(19, 8, side > 0 ? 8 : 1, 0xffe5c4);
  }
  const tx = 11 + Math.cos(2.65) * 6.6;
  const ty = 9 + Math.sin(2.65) * 6.2;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      blob(M, tx - k * .4, ty - k, 5 + side * k * .48, 1.5, 1.2, 1.6, band, 32);
      if (k % 2 === 0) limb(M, [18-k, 8+k, 5+side], [20-k, 3+k, 5+side*3], 1, .95, 0xd68e71);
    }
  }
  return [M, 0.045, 15, 10, 5];
}

function fishEyes(M, x, y, ring = 0x15120f, white = 0xffffff) {
  for (const dir of [-1, 1]) {
    for (let z = dir < 0 ? 0 : M.sz - 1; z >= 0 && z < M.sz; z -= dir) {
      if (!M.has(x, y, z)) continue;
      M.set(x, y, z, white);
      M.set(x + 1, y, z, ring);
      break;
    }
  }
}

/** A filled, forked tail. `up` and `down` are the lobe heights; a taller upper lobe makes it shark-like. */
function fishTail(M, x, cy, zs, len, up, down, col, seed) {
  for (let k = 0; k < len; k++) {
    const f = (k + 1) / len;
    const hu = Math.max(1, Math.round(1 + (up - 1) * f));
    const hd = Math.max(1, Math.round(1 + (down - 1) * f));
    const cut = k > len * 0.45 ? Math.round(((k - len * 0.45) / (len * 0.55)) * Math.min(up, down) * 0.7) : 0;
    for (let d = cut; d < hu; d++) for (const z of zs) M.set(x + k, cy + d, z, J(col, k, d, z, seed, 0.06));
    for (let d = cut; d < hd; d++) for (const z of zs) M.set(x + k, cy - 1 - d, z, J(shade(col, 0.92), k, d, z, seed + 1, 0.06));
  }
}

function tigerSharkModel() {
  const L = 46;
  const x0 = 8;
  const sy = 40;
  const sz = 16;
  const tailLen = 16;
  const M = new VoxelModel(x0 + L + tailLen + 4, sy, sz);
  const cy = 15;
  const cz = sz / 2;
  const BACK = 0x445763;
  const GREY = 0x87999e;
  const BELLY = 0xf3f6f4;
  const BAR = 0x23272b;
  const FIN = 0x4c565c;
  const FIN_EDGE = 0x1a2024;

  const prof = (t) => {
    if (t < 0.07) return 4.8;
    if (t < 0.2) return 5.4 + (t - 0.07) * 12;
    if (t < 0.5) return 7.2;
    if (t < 0.74) return 7.2 - (t - 0.5) * 16;
    return Math.max(1.4, 3.3 - (t - 0.74) * 7);
  };
  const wideAt = (t) => (t < 0.16 ? 0.95 : t > 0.8 ? 0.4 : 0.56);
  const barred = (x, y) => {
    const bars = [16, 22, 28, 34, 40];
    const shift = Math.round(1.6 * Math.sin((y - cy) * .48 + x * .16) - (y - cy) * .22);
    return bars.some((b) => Math.abs(x - (b + shift)) <= (hash3(x, y, 3, 141) > 0.88 ? 1 : 0));
  };

  for (let x = 0; x < L; x++) {
    const t = x / (L - 1);
    const rh = prof(t);
    const rz = Math.max(1.2, rh * wideAt(t));
    for (let y = 0; y < sy; y++)
      for (let z = 0; z < sz; z++) {
        const dy = y + 0.5 - cy;
        const dz = z + 0.5 - cz;
        if ((dy / rh) ** 2 + (dz / rz) ** 2 > 1) continue;
        const u = dy / rh;
        const spot = x > 28 && u > -0.1 && u < 0.75 && hash3(x, y, z, 121) > 0.86;
        const bar = (barred(x, y) || spot) && u > -0.22 && u < 0.95;
        let c;
        if (u > 0.38) c = bar ? BAR : hash3(x, y, z, 122) > 0.88 ? 0x8a9094 : BACK;
        else if (u > -0.02) c = bar ? BAR : GREY;
        else if (u > -0.42) c = 0xd5ddda;
        else c = BELLY;
        M.set(x + x0, y, z, J(c, x, y, z, 101, 0.03));
      }
  }

  // Flat snout over an underslung jaw. The nose is a block, not a fish point.
  for (let k = 1; k <= 3; k++) {
    const rh = 3.1 - k * 0.28;
    const rz = 3.6 - k * 0.3;
    for (let y = cy; y <= cy + 4; y++)
      for (let z = 0; z < sz; z++) {
        const dy = y + 0.5 - (cy + 1.4);
        const dz = z + 0.5 - cz;
        if ((dy / rh) ** 2 + (dz / rz) ** 2 > 1) continue;
        M.set(x0 - k, y, z, J(dy > 0 ? BACK : BELLY, k, y, z, 130, 0.03));
      }
  }
  for (let z = 5; z <= 10; z++) {
    M.set(x0 - 1, cy - 1, z, 0x16181a);
    M.set(x0, cy - 2, z, 0x121416);
    if ((z & 1) === 0) {
      M.set(x0 - 1, cy - 2, z, 0xf4f1e4);
      M.set(x0, cy - 3, z, 0xe7e2d0);
    }
  }
  M.set(x0 - 2, cy, 6, 0x1a1e22);
  M.set(x0 - 2, cy, 9, 0x1a1e22);

  for (let i = 0; i < 5; i++) {
    const gx = x0 + 5 + i * 2;
    for (const dir of [-1, 1]) {
      for (let z = dir < 0 ? 0 : sz - 1; z >= 0 && z < sz; z -= dir) {
        let n = 0;
        for (let y = cy - 2; y <= cy + 3; y++) {
          if (!M.has(gx, y, z)) continue;
          M.set(gx, y, z, 0x1c2226);
          n += 1;
        }
        if (n) break;
      }
    }
  }

  // Tall triangular first dorsal, set back on the shoulder, with a dark leading edge.
  for (let k = 0; k < 13; k++) {
    const h = Math.round(10 * (1 - k / 13) ** 1.12);
    const lean = Math.floor(k * 0.4);
    for (let d = 0; d < h; d++) {
      const x = x0 + 16 + k + Math.floor(d * 0.48) - lean;
      const y = cy + 6 + d;
      const edge = k === 0 || d > h - 2;
      for (const z of [7, 8]) M.set(x, y, z, J(edge ? FIN_EDGE : FIN, k, d, z, 104, 0.04));
    }
  }
  for (let k = 0; k < 5; k++) {
    const h = 4 - Math.floor(k * 0.55);
    for (let d = 0; d < h; d++)
      for (const z of [7, 8]) M.set(x0 + L - 12 + k, cy + 2 + d, z, J(d === h - 1 ? FIN_EDGE : FIN, k, d, z, 105, 0.04));
  }
  for (let k = 0; k < 5; k++) {
    const h = 4 - Math.floor(k * 0.5);
    for (let d = 0; d < h; d++)
      for (const z of [7, 8]) M.set(x0 + L - 11 + k, cy - 2 - d, z, J(FIN, k, d, z, 109, 0.04));
  }

  // Long sickle pectorals, one each flank, swept back.
  for (const zEdge of [1, sz - 2]) {
    const inward = zEdge < cz ? 1 : -1;
    for (let k = 0; k < 13; k++) {
      const span = Math.max(1, 4 - Math.floor(k * 0.3));
      for (let w = 0; w < span; w++) {
        const x = x0 + 11 + k;
        const y = cy - 2 - Math.floor(k * 0.28) - w;
        const edge = w === span - 1 || k > 9;
        M.set(x, y, zEdge, J(edge ? FIN_EDGE : 0x667076, k, w, zEdge, 106, 0.04));
        M.set(x, y, zEdge + inward, J(0x8d9598, k, w, zEdge, 111, 0.03));
      }
    }
  }
  for (const z of [3, sz - 4]) {
    for (let k = 0; k < 5; k++) {
      const h = 3 - Math.floor(k * 0.4);
      for (let d = 0; d < h; d++) M.set(x0 + 24 + k, cy - 5 - d, z, J(FIN, k, d, z, 107, 0.04));
    }
  }

  fishTail(M, x0 + L, cy + 1, [7, 8], 14, 15, 6, 0x465056, 108);
  // Subterminal notch on the long upper lobe, the requiem-shark tail rather than a fish fork.
  for (const z of [7, 8]) {
    M.clear(x0 + L + 11, cy + 12, z);
    M.clear(x0 + L + 12, cy + 11, z);
    M.set(x0 + L + 10, cy + 13, z, FIN_EDGE);
  }

  fishEyes(M, x0 + 3, cy + 2, 0x0a0a0a, 0xe4d08a);
  return [M, 0.048, x0 + Math.floor(L / 2), cy, cz];
}

function stingrayModel() {
  const M = new VoxelModel(62, 12, 38);
  const cx = 17;
  const cz = 19;
  for (let z = 0; z < 38; z++)
    for (let x = 0; x < 36; x++) {
      const dx = (x + 0.5 - cx) / (x < cx ? 13 : 17);
      const dz = (z + 0.5 - cz) / 18;
      const d2 = Math.abs(dx) ** 1.55 + Math.abs(dz) ** 1.55;
      const wob = (hash3(x, 0, z, 111) - 0.5) * 0.08;
      if (d2 > 1 + wob) continue;
      const wing = Math.abs(dz);
      const lift = wing > 0.62 ? Math.round((wing - 0.62) * 5) : 0;
      const top = 3 + Math.round(3 * Math.max(0, 1 - d2) ** 0.8) + lift - (wing > 0.9 ? 1 : 0);
      for (let y = 1; y <= top; y++) {
        let c;
        if (y === 1) c = hash3(x >> 1, 0, z >> 1, 112) > 0.88 ? 0xd9cfba : 0xf1ecde;
        else if (y < top) c = 0xb8a98c;
        else {
          const spot = hash3(x >> 1, y, z >> 1, 113) > 0.86;
          const ring = d2 > 0.8;
          c = spot ? 0x59cbe4 : ring ? 0x6a5a44 : hash3(x, y, z, 114) > 0.5 ? 0x8a7656 : 0x7d6a4c;
        }
        M.set(x, y, z, J(c, x, y, z, 115, 0.04));
      }
    }
  for (const side of [-1, 1]) {
    const z = cz + side * 3;
    blob(M, 9, 5, z, 3, 3, 2, 0x857256, 110);
    for (let dy = 0; dy < 2; dy++) {
      M.set(6, 7 + dy, z, 0xf0e8c8);
      M.set(7, 7 + dy, z, 0x0e0e0e);
    }
    M.set(11, 7, cz + side * 5, 0x3a2e22);
    M.set(11, 6, cz + side * 5, 0x3a2e22);
  }
  for (let k = 0; k < 26; k++) {
    const t = k / 25;
    const w = t < 0.5 ? 2 : 1;
    const ring = Math.floor(k / 2) % 2 === 0;
    for (let z = cz - w; z < cz + w; z++) M.set(34 + k, 3 - (k > 12 ? 1 : 0), z, J(ring ? 0x3a2e22 : 0x8a7656, k, 0, z, 116, 0.04));
    if (w === 2) for (let z = cz - w; z < cz + w; z++) M.set(34 + k, 2, z, 0xe8e0cc);
  }
  for (let k = 0; k < 6; k++) M.set(41 + k, 4 + (k > 3 ? 1 : 0), cz, 0x20201a);
  M.set(42, 5, cz, 0x20201a);
  for (let z = cz - 2; z < cz + 2; z++) M.set(6, 1, z, 0x3a2418);
  return [M, 0.05, 26, 3, cz];
}

const WOOD = {
  birch: { bark: 0xf3eee4, barkHi: 0xfffaf0, cut: 0xf6e7c0, heart: 0xe7c98a, ring: 0x2a2622 },
  oak: { bark: 0x6a4529, barkHi: 0x8a5a34, cut: 0xd9b27a, heart: 0xc49555, ring: 0x8a5a30 },
  maple: { bark: 0x6e3824, barkHi: 0x8a4630, cut: 0xe2b070, heart: 0xc48448, ring: 0x5a2818 },
  pine: { bark: 0x5a3a24, barkHi: 0x74502e, cut: 0xe6c890, heart: 0xc89a58, ring: 0x6a4424 },
  willow: { bark: 0x5e5a3a, barkHi: 0x7a7450, cut: 0xe8d8a8, heart: 0xcab47a, ring: 0x6a6040 },
  palm: { bark: 0x8a6a44, barkHi: 0xa8865a, cut: 0xe9d3a0, heart: 0xc8a870, ring: 0x7a5a38 },
  acacia: { bark: 0x7a5232, barkHi: 0x946644, cut: 0xd8a868, heart: 0xb87a40, ring: 0x6a4024 },
  mangrove: { bark: 0x5a4030, barkHi: 0x705240, cut: 0xc89868, heart: 0xa8703e, ring: 0x4a3020 },
  baobab: { bark: 0x9a8068, barkHi: 0xb49a80, cut: 0xe8d0a8, heart: 0xd0b07a, ring: 0x8a6a4a },
  redwood: { bark: 0x8a3a24, barkHi: 0xa44a2e, cut: 0xd88a58, heart: 0xb05a34, ring: 0x6a2414 },
  frostwillow: { bark: 0xc8d8e8, barkHi: 0xeef6ff, cut: 0xeef6ff, heart: 0xa8d0f0, ring: 0x7aa0c8 },
  emberwood: { bark: 0x3a1a12, barkHi: 0x5a2416, cut: 0xff8a3a, heart: 0xffd24a, ring: 0xb83a14 },
  ironbark: { bark: 0x5a6068, barkHi: 0x7a828c, cut: 0xb8a888, heart: 0x8a8070, ring: 0x4a4e54 },
  sporecap: { bark: 0x6a5a7a, barkHi: 0x8a7a9a, cut: 0xd8c8a8, heart: 0xb85aa8, ring: 0x5a4a68 },
  bloodthorn: { bark: 0x6a1418, barkHi: 0x8a2024, cut: 0xc84a4a, heart: 0x8a1018, ring: 0x4a0a0e },
  soulroot: { bark: 0x3a3448, barkHi: 0x524a64, cut: 0xa8c8d8, heart: 0x7ae0d0, ring: 0x2a2438 },
  stormcrown: { bark: 0x4a5468, barkHi: 0x66728a, cut: 0xd8e0f0, heart: 0x8ac8ff, ring: 0x3a4458 },
  crystalheart: { bark: 0x8aa8c8, barkHi: 0xb8d0e8, cut: 0xe8f4ff, heart: 0x9ae8ff, ring: 0x6a88a8 },
  voidshade: { bark: 0x1a1424, barkHi: 0x2a2238, cut: 0x5a4a7a, heart: 0x8a5aff, ring: 0x120e1a },
  worldheart: { bark: 0x7a5a34, barkHi: 0x96723e, cut: 0xf0d890, heart: 0x8ae07a, ring: 0x5a4024 },
};

/** Fresh-cut stump left when a tree is felled. */
export function buildWoodStump(kind, seed = 1) {
  return buildStump(seed, WOOD[kind] || WOOD.oak);
}

/** A low crib of split wood over tinder and banked coals. Each fire owns its geometry. */
export function buildHunterFire(kind = 'birch') {
  const wood = WOOD[kind] || WOOD.oak;
  const bed = new VoxelModel(48, 18, 48);
  const center = 24;
  // A broken ash margin around a hotter, uneven core.
  for (let x = 3; x < 45; x++) for (let z = 3; z < 45; z++) {
    const r = Math.hypot(x + .5 - center, z + .5 - center);
    const grain = hash3(x, 0, z, 61);
    const lump = hash3(x >> 1, 0, z >> 1, 64);
    if (r > 14 + 4 * lump + 2 * grain) continue;
    const h = Math.floor((1 - r / 22) * (2 + 3 * lump));
    const heat = grain + .55 * lump - r * .046;
    for (let y = 0; y <= h; y++) {
      const lit = heat > .49 && y === h;
      const coal = heat > .95 ? 0xffb32e : heat > .7 ? 0xff5811 : 0xbe2509;
      const ash = r > 12 && grain > .53 ? 0x88776a : grain > .65 ? 0x483733 : 0x211919;
      bed.set(x, y, z, lit ? coal : shade(ash, .72 + .55 * lump), lit);
    }
  }

  // Work in the local frame of each log so cracks follow the grain and
  // growth rings stay perpendicular to the cut, even at oblique angles.
  function log(angle, offset, lift, length, radius, seed) {
    const c = Math.cos(angle), s = Math.sin(angle);
    for (let x = 0; x < 48; x++) for (let z = 0; z < 48; z++) {
      const dx = x + .5 - center, dz = z + .5 - center;
      const along = c * dx + s * dz;
      const across = c * dz - s * dx - offset;
      if (Math.abs(across) > radius + .6 || Math.abs(along) > length + 1) continue;
      for (let y = 0; y < 18; y++) {
        const up = y + .5 - lift - along * .035;
        const d = Math.hypot(across, up);
        const ridge = Math.floor(5 * Math.atan2(up, across));
        const bark = hash3(ridge, seed, Math.floor(along / 9));
        const edge = length + hash3(Math.floor(across), seed, Math.floor(up));
        const tip = edge - Math.abs(along);
        if (tip < 0 || d > radius + (bark - .5) * .9) continue;
        const char = smoothstep(0, 1, 1.2 - Math.hypot(dx, dz) / 15 + .3 * bark);
        const split = hash3(ridge, seed, 43) < .21;
        const hot = split && char > .58 && d > radius - 1.1;
        let color = mix(wood.bark, wood.barkHi, bark * .78);
        if (tip < 1.35 && d < radius - .78) {
          color = d < 1 ? wood.heart : Math.floor(d * 1.55) % 2 ? wood.cut : shade(wood.cut, .73);
          if (split && d > 1) color = wood.ring;
        } else {
          color = mix(color, split ? 0x100d0c : 0x281b18, char);
          if (char > .45 && bark > .8) color = 0x716259;
        }
        bed.set(x, y, z, hot ? (char > .8 ? 0xff9c22 : 0xf5480f) : J(color, x, y, z, seed, .12), hot);
      }
    }
  }
  log(.18, -6, 4, 19, 3.9, 31);
  log(.06, 6, 4, 18, 4.1, 42);
  log(1.84, -6, 10.6, 16.5, 3.4, 53);
  log(1.38, 5, 10.4, 17, 3.3, 64);
  return { logs: bundle([[bed, .029, center, 0, center]]) };
}

function logStack(kind) {
  const w = WOOD[kind];
  const seed = kind === 'birch' ? 11 : kind === 'maple' ? 13 : kind === 'oak' ? 12 : 14 + Object.keys(WOOD).indexOf(kind);
  const M = new VoxelModel(24, 16, 16);
  const one = (y0, z0) => {
    for (let x = 2; x < 22; x++)
      for (let y = 0; y < 5; y++)
        for (let z = 0; z < 5; z++) {
          const dy = y - 2;
          const dz = z - 2;
          if (dy * dy + dz * dz > 5.3) continue;
          const end = x < 4 || x > 19;
          const ring = Math.hypot(dy, dz);
          let c = end ? (ring < 1.15 ? w.heart : ring < 2 ? w.cut : w.ring) : y === 4 ? w.barkHi : w.bark;
          if (!end && kind === 'birch' && y === 1 && z === 2 && x % 4 === 0) c = 0x2a2622;
          M.set(x, y0 + y, z0 + z, J(c, x, y, z, seed, 0.06));
        }
  };
  one(0, 5);
  one(3, 1);
  one(3, 8);
  return [M, 0.045, 12, 0, 8];
}


/** New coastal and charter catches: each silhouette reads distinctly in the bag and catch view. */
// Tapered, articulated limbs. Sample at half-voxel spacing for connected joints.
function limb(M, a, b, r, tip, color) {
  const steps = Math.ceil(2 * Math.hypot(...a.map((v, i) => v - b[i])));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x,y,z] = a.map((v, j) => v + (b[j] - v) * t);
    const w = r + (tip - r) * t;
    blob(M, x, y, z, w, w, w, shade(color, .84 + .24 * t), i, 0);
  }
}

function crustaceanModel(crab = false) {
  const M = new VoxelModel(61, 22, 62);
  const shell = crab ? 0xc7522d : 0x654336;
  const joint = crab ? 0xffb077 : 0xc48153;
  const cx = 30, cz = 30;
  blob(M, cx, 10, cz, crab ? 11 : 7, 6, 10, (x,y,z) =>
    J(y < 8 ? joint : hash3(x,y,z) > .86 ? shade(shell, 1.5) : shell, x,y,z,121), 121, .08);
  if (!crab) {
    for (let k = 0; k < 6; k++) {
      const z = 38 + k * 3;
      blob(M, cx, 10 - k * .6, z, 6 - k * .46, 4 - k * .25, 3,
        (x,y,d) => d === z + 1 ? joint : shell, 122 + k, 0);
    }
    for (let i = -2; i <= 2; i++) limb(M, [30,7,51], [30+i*3,6,59-Math.abs(i)], 1.6, 2, 0x9a5038);
  } else {
    for (let i = 0; i < 12; i++) {
      const x = 30 + 8 * Math.cos(i * Math.PI / 6), z = 30 + 7 * Math.sin(i * Math.PI / 6);
      limb(M, [x,12,z], [x,16,z], 1.7, .9, joint);
    }
  }
  for (const side of [-1, 1]) {
    const pt = (x,y,z) => [cx + side*x,y,z];
    for (let i = 0; i < (crab ? 3 : 4); i++) {
      const z = 25 + i * 4, offset = (i - 1) * 7;
      const knee = pt(crab ? 19 : 12, 13, z + offset);
      const foot = pt(crab ? 26 : 17, 5, z + offset * 1.4);
      limb(M, pt(4,10,z), knee, 2, 1.5, shell);
      limb(M, knee, foot, 1.7, 1.2, joint);
      limb(M, foot, pt(crab ? 28 : 19,1,z + offset * 1.45), 1.3, .94, shell);
    }
    const reach = crab ? 11 : 14;
    limb(M, pt(4,9,25), pt(reach,10,19), 2.4, 2, shell);
    blob(M, ...pt(reach,10,15), crab ? 4 : 5, 3, 6, shell, 133, .06);
    for (const finger of [-1,1])
      limb(M, pt(reach+finger*3,10,13), pt(reach-2+finger*1.6,10,5), 2.3, 1, joint);
    limb(M, pt(3,11,23), pt(4,14,20), 1.5, 1.3, shell);
    blob(M, ...pt(4,14,20), 1.4, 1.4, 1.4, 0x171315, 138);
    if (!crab) limb(M, pt(2,12,22), pt(8,16,2), 1.1, .96, joint);
  }
  return [M, crab ? .031 : .034, cx, 9, cz];
}

function jellyfishModel() {
  const M = new VoxelModel(35, 44, 35);
  for (let x = -14; x <= 14; x++) for (let z = -14; z <= 14; z++) {
    const angle = Math.atan2(z, x);
    const d = Math.hypot(x,z) / (13 + .6 * Math.cos(12 * angle));
    if (d > 1) continue;
    const top = 24 + Math.round(11 * Math.sqrt(1 - d*d));
    const rib = Math.cos(angle * 12) > .84;
    for (let y = 23; y <= top; y++)
      M.set(17+x, y, 17+z, d > .94 ? 0x9754aa : rib ? 0xffdbed : mix(0x88cee1, 0xce7ac7, d));
  }
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8, r = i % 4 ? 11 : 4;
    for (let y = 23; y >= 2 + i % 5 * 2; y--) {
      const x = 17 + r * Math.cos(angle) + 1.6 * Math.sin(y * .34 + i);
      const z = 17 + r * Math.sin(angle) + Math.cos(y * .38 + i);
      if (r === 4) blob(M, x,y,z, 2,1.3,1.6, y % 3 ? 0xe8afda : 0xc97bb9, i);
      else M.set(x,y,z, i % 2 ? 0xe3b1df : 0x8ccbd9);
    }
  }
  return [M, .05, 17, 19, 17];
}

function seaTurtleModel() {
  const M = new VoxelModel(50, 21, 55);
  blob(M, 24, 10, 27, 15, 7, 12, (x,y,z) => {
    if (y < 9) return 0xe5c889;
    const d = Math.abs(z + .5 - 27);
    const seam = (x + (d > 4 ? 4 : 0) + Math.floor(Math.abs(d - 4) * .4)) % 8;
    if (y === 9 || d === 4.5 || seam === 0) return 0xbba159;
    return J(seam < 3 ? 0x5c522a : 0x796931, x,y,z,151);
  }, 151, .02);
  limb(M, [11,9,27], [5,10,27], 3, 3.8, 0x95994e);
  limb(M, [36,9,27], [42,8,27], 2, 1, 0x797b43);
  for (const side of [-1, 1]) {
    blob(M, 4,11,27 + side*3, 1.4,1.4,1, 0x151c15, 152);
    for (let i = 0; i <= 18; i++) {
      const w = 1 + 4 * Math.sin(Math.PI * (i + 3) / 22);
      blob(M, 14 + .044*i*i - .4*i, 8 - .21*i, 27 + side*(7+i), w, 1.55, 1.4,
        (x,y,z) => hash3(x >> 1,y,z >> 1) > .75 ? 0xb5aa62 : 0x69733b, 153, 0);
      if (i <= 9) blob(M, 32+i, 8, 27+side*(6+i*.7), 2,1.4,3-i*.17, 0x818748,154);
    }
  }
  return [M, .039, 23, 9, 27];
}

function giantSquidModel() {
  const M = new VoxelModel(94, 33, 39);
  for (let x = 2; x <= 41; x++) {
    const r = 1 + 8 * Math.sin((x-2) * .054);
    blob(M, x,17,19, 1.3,r,r, (a,y,z) => J(y < 14 ? 0xd78878 : 0xa83747,a,y,z,161,.14), 161, 0);
    if (x < 20) blob(M, x,17,19, 1.2,1.8,2 + 13*Math.sin((x-2)*.17), 0xce6264,162,0);
  }
  blob(M, 46,16,19, 7,7,7, 0xbf5358, 163);
  for (const side of [-1,1]) {
    blob(M, 47,17,19+side*6, 4,4,2, 0xf4cc95,164);
    blob(M, 48,17,19+side*7, 2.7,2.7,2, 0x151324,165);
  }
  for (let i = 0; i < 10; i++) {
    const long = i >= 8, angle = long ? (i - 7.5) * Math.PI : i * Math.PI / 4;
    const length = long ? 40 : 19 + i % 3 * 3;
    for (let k = 0; k <= length; k++) {
      const r = long ? 4 + 8 * Math.sin(k * .064) : 4 + 6 * Math.sin(k * .09);
      const z = 19 + r * Math.cos(angle) + Math.sin(k*.3+i)*2;
      const y = 16 + r * Math.sin(angle) + Math.cos(k*.32+i)*2;
      const w = long ? (k > 33 ? 2 : 1.1) : 2.2 - k / length;
      blob(M, 49+k,y,z,1.3,w,w,i % 2 ? 0x983246 : 0xc45959,166,0);
      if (k % 3 === 0 && (!long || k > 33)) M.set(49+k,y-w,z,0xffc4a1);
    }
  }
  return [M, .034, 43, 16, 19];
}

/** Recolour a fresh fish model: gold-brown for the grill, charcoal when it burns. */
function tintFish(id, mode) {
  const [M, size, ox, oy, oz] = GOODS_MODELS[id]();
  const data = M.data;
  for (let i = 0; i < data.length; i++) {
    const v = data[i];
    if (!v) continue;
    const r0 = (v >> 16) & 255;
    const g0 = (v >> 8) & 255;
    const b0 = v & 255;
    const l = r0 * 0.3 + g0 * 0.5 + b0 * 0.2;
    let r;
    let g;
    let b;
    if (mode === 'cooked') {
      r = Math.min(255, Math.round(l * 1.05 + 68));
      g = Math.min(255, Math.round(l * 0.55 + 28));
      b = Math.min(255, Math.round(l * 0.16 + 8));
    } else {
      const z = Math.floor(i / (M.sx * M.sy));
      const rem = i - z * M.sx * M.sy;
      const y = Math.floor(rem / M.sx);
      const x = rem - y * M.sx;
      const crack = hash3(x, y, z, 91);
      if (crack > 0.9) {
        r = 22;
        g = 16;
        b = 12;
      } else if (crack > 0.84 && l > 120) {
        r = 168;
        g = 64;
        b = 22;
      } else {
        const ash = 58 + l * 0.22;
        r = Math.round(ash + 16);
        g = Math.round(ash * 0.72 + 10);
        b = Math.round(ash * 0.48 + 6);
      }
    }
    data[i] = (v & ~0xffffff) | (r << 16) | (g << 8) | b;
  }
  return [M, size, ox, oy, oz];
}

const GOODS_MODELS = {
  ...Object.fromEntries(METALS.filter((m) => m.ore).map((m) => [m.oreId, () => oreChunk(m.id)])),
  ...Object.fromEntries(SPECIAL_ORE_LIST.map((ore) => [ore.ore, () => oreChunk(ore.id)])),
  ...Object.fromEntries(PRECIOUS_LIST.map((p) => [p.ore, () => oreChunk(p.id)])),
  coal: () => oreChunk('coal'),
  beetlewhistle: () => tuskWhistle(0x681c36, 0xff3456),
  raptorwhistle: () => tuskWhistle(0x125253, 0x61ffde),
  bones: bonesModel,
  potion_medium: () => potionBottle('potion_medium'),
  potion_large: () => potionBottle('potion_large'),
  potion_great: () => potionBottle('potion_great'),
  ...Object.fromEntries(Object.keys(GRAND_FLASKS).map((id) => [id, () => potionBottle(id)])),
  shrimp: shrimpModel,
  ...Object.fromEntries(['trout', 'pikeminnow', 'salmon', 'pike', 'sturgeon', 'tuna', 'baitfish', 'grouper', 'giant_eel']
    .map((id) => [id, () => finfish(id)])),
  stingray: stingrayModel,
  tigershark: tigerSharkModel,
  lobster: () => crustaceanModel(false),
  king_crab: () => crustaceanModel(true),
  jellyfish: jellyfishModel,
  sea_turtle: seaTurtleModel,
  giant_squid: giantSquidModel,
  cooked_shrimp: () => tintFish('shrimp', 'cooked'),
  cooked_trout: () => tintFish('trout', 'cooked'),
  cooked_pikeminnow: () => tintFish('pikeminnow', 'cooked'),
  cooked_salmon: () => tintFish('salmon', 'cooked'),
  cooked_pike: () => tintFish('pike', 'cooked'),
  cooked_sturgeon: () => tintFish('sturgeon', 'cooked'),
  cooked_tuna: () => tintFish('tuna', 'cooked'),
  cooked_stingray: () => tintFish('stingray', 'cooked'),
  cooked_tigershark: () => tintFish('tigershark', 'cooked'),
  burnt_shrimp: () => tintFish('shrimp', 'burnt'),
  burnt_trout: () => tintFish('trout', 'burnt'),
  burnt_pikeminnow: () => tintFish('pikeminnow', 'burnt'),
  burnt_salmon: () => tintFish('salmon', 'burnt'),
  burnt_pike: () => tintFish('pike', 'burnt'),
  burnt_sturgeon: () => tintFish('sturgeon', 'burnt'),
  burnt_tuna: () => tintFish('tuna', 'burnt'),
  burnt_stingray: () => tintFish('stingray', 'burnt'),
  burnt_tigershark: () => tintFish('tigershark', 'burnt'),
  ...Object.fromEntries(['baitfish','grouper','giant_eel','lobster','king_crab','jellyfish','sea_turtle','giant_squid'].flatMap((id) => [
    [`cooked_${id}`, () => tintFish(id, 'cooked')],
    [`burnt_${id}`, () => tintFish(id, 'burnt')],
  ])),
  burnt_fish: () => tintFish('trout', 'burnt'),
  birch_logs: () => logStack('birch'),
  oak_logs: () => logStack('oak'),
  maple_logs: () => logStack('maple'),
  ...Object.fromEntries(Object.keys(WOOD).filter((k) => !['birch', 'oak', 'maple'].includes(k)).map((k) => [`${k}_logs`, () => logStack(k)])),
  bloodthorn_sap: () => potionBottle('bloodthorn_sap'),
  ...Object.fromEntries(METALS.map((m) => [m.barId, () => ingot(m)])),
  ...Object.fromEntries(PRECIOUS_LIST.map((p) => [p.bar, () => ingot(p)])),
  ...Object.fromEntries(METALS.map((m) => [plateIdFor(m.id), () => plateStack(m)])),
  ...Object.fromEntries(METALS.flatMap((m) => [
    [headIdFor(m.id), () => headVoxels(m)],
    [arrowIdFor(m.id), () => arrowVoxels(m)],
  ])),
  feather: featherVoxels,
  birch_shaft: () => shaftVoxels(WOOD.birch, 'birch'),
  oak_shaft: () => shaftVoxels(WOOD.oak, 'oak'),
  maple_shaft: () => shaftVoxels(WOOD.maple, 'maple'),
  arrow_shaft: () => shaftVoxels(WOOD.birch, 'birch'),
  quiver: quiverModel,
  ...TEXTILE_MODELS,
  ...LEATHER_MODELS,
  __debug_pouch: trophyPouch,
  ...Object.fromEntries(ESSENCE_GRADES.map((e) => [e.id, () => essenceCrystal(e.hi, e.lo, e.grade)])),
};

/** An essence crystal: a double-pointed shard, taller and brighter with each grade. */
function essenceCrystal(hi, lo, grade = 1) {
  const h = 8 + grade * 2;
  const M = new VoxelModel(12, h + 2, 12);
  const mid = Math.floor(h / 2);
  for (let y = 0; y < h; y++) {
    const r = Math.max(0, Math.round(4 - (Math.abs(y - mid) * 4) / mid));
    M.box(6 - r, y + 1, 6 - r, 7 + r, y + 2, 7 + r, (x, yy, z) => J(x + z > 12 || yy > mid + 1 ? hi : mix(hi, lo, 0.55), x, yy, z, 5, 0.06), true);
  }
  M.box(5, mid, 5, 8, mid + 2, 8, 0xffffff, true);
  return [M, 0.06, 6, 0, 6];
}

function trophyPouch() {
  const M = new VoxelModel(16, 16, 14);
  M.box(3, 1, 3, 13, 10, 11, (x, y, z) => J(y > 8 ? 0xd4a84a : 0x8a4a1c, x, y, z, 9, 0.05));
  M.box(5, 10, 5, 11, 13, 9, 0x5a3010);
  M.box(7, 12, 6, 9, 15, 8, 0xffd23f);
  return [M, 0.055, 8, 0, 7];
}

/**
 * A cast ingot: a tapered block with bevelled edges, a poured top with shrink pits along its spine, sides darkening
 * to the foot, bright rims where the light catches, and the smith's stamp sunk in the top. Rune bars carry glowing
 * runes in the stamp; dragonite smoulders through cracks in its top.
 */
function ingot(metal) {
  const t = metal.theme;
  const hi = t.plateHi;
  const lo = t.plateLo;
  const mid = t.plate ?? mix(hi, lo, 0.5);
  const L = 20;
  const W = 6;
  const H = 8;
  const M = new VoxelModel(L * 2 + 2, H + 1, W * 2 + 2);
  const seed = 40 + metal.id.length * 7;
  const stamp = (x, z) => Math.abs(x + 0.5) <= 5 && Math.abs(z + 0.5) <= 2.2;
  const mark = (x, z) => {
    // The stamp's raised mark: a bar between two dots, the same on every bar of a metal, turned by its rank.
    const k = METALS.indexOf(metal);
    const xx = x + 0.5;
    const zz = z + 0.5;
    if (k % 2 === 0) return (Math.abs(zz) < 0.6 && Math.abs(xx) < 2.6) || (Math.abs(zz) < 0.6 && Math.abs(Math.abs(xx) - 4) < 0.6);
    return (Math.abs(xx) < 0.6 && Math.abs(zz) < 1.6) || (Math.abs(zz) < 0.6 && Math.abs(Math.abs(xx) - 2.5) < 0.6);
  };
  for (let y = 0; y < H; y++) {
    const f = y / (H - 1);
    const hl = L - 0.5 - 3.5 * f;
    const hw = W - 0.3 - 1.6 * f;
    for (let z = -W; z < W; z++) {
      for (let x = -L; x < L; x++) {
        const dx = hl - Math.abs(x + 0.5);
        const dz = hw - Math.abs(z + 0.5);
        if (dx < 0 || dz < 0) continue;
        const rim = y === H - 1 || y === 0;
        if (dx + dz < (rim ? 1.6 : 0.9)) continue;
        const top = y === H - 1;
        if (top && stamp(x, z) && !mark(x, z)) continue;
        let c;
        if (top) {
          // The poured face: bright, with a grain across it, shrink pits down its spine and bright rims.
          const pit = Math.abs(z + 0.5) < 1.2 && hash3(x, y, z, seed) > 0.82;
          c = pit ? shade(mid, 0.78) : mix(hi, mid, 0.18 + 0.18 * hash3(x >> 1, 0, z, seed + 1));
          if (dx < 1.4 || dz < 1.4) c = mix(hi, 0xffffff, 0.22);
          if (stamp(x, z)) c = mix(hi, 0xffffff, 0.35);
        } else if (y === H - 2 && stamp(x, z)) {
          c = shade(lo, 0.62);
        } else {
          // The sides: lit near the top, darkening toward the foot; the ends a shade darker than the long sides.
          c = mix(lo, mid, 0.25 + 0.75 * f);
          // A soft band of reflected light along the long sides.
          if (y >= H - 4 && y <= H - 3 && dx > 3) c = mix(c, hi, 0.3);
          if (dx < 1.1) c = shade(c, 0.86);
          if (y === H - 2 && (dx < 1.2 || dz < 1.2)) c = mix(c, hi, 0.45);
        }
        let glow = false;
        if (metal.id === 'rune' && top && stamp(x, z)) {
          c = 0xd8c8ff;
          glow = true;
        }
        if (metal.id === 'dragonite' && top && !stamp(x, z) && Math.abs(Math.sin(x * 0.7 + z * 1.3)) < 0.12 && hash3(x, 0, z, seed + 3) > 0.35) {
          c = 0xff7a1a;
          glow = true;
        }
        M.set(x + L + 1, y, z + W + 1, glow ? c : J(c, x, y, z, seed + 2, 0.035), glow);
      }
    }
  }
  return [M, 0.025, L + 1, 0, W + 1];
}

/**
 * Metal plates (src/data/plates.js): three of them stood one behind another, beaten to a curve, their corners cut, a
 * rolled rim round each and a hole in every corner to sew it on by.
 */
function plateStack(metal) {
  const hi = metal.theme.plateHi;
  const lo = metal.theme.plateLo;
  const mid = metal.theme.plate ?? mix(hi, lo, 0.5);
  const seed = 70 + metal.id.length * 5;
  const W = 9;
  const H = 21;
  const M = new VoxelModel(32, H + 4, 28);
  const one = (cx, z0, top, s) => {
    for (let y = 0; y < top; y++) for (let x = -W; x <= W; x++) {
      const du = W - Math.abs(x);
      const dv = Math.min(y, top - 1 - y);
      if (du + dv < 3) continue;
      // Bowed round the body it will sit on, and leaning back a little.
      const z = z0 + Math.round((x * x) / 22 + y * 0.18);
      const rim = du === 0 || dv === 0 || du + dv === 3;
      const hole = Math.abs(du - 3) + Math.abs(dv - 3) === 0;
      const rivet = Math.abs(du - 3) <= 1 && Math.abs(dv - 3) <= 1;
      const dent = Math.sin(x * 0.8 + s) * Math.sin(y * 0.9 + s * 2);
      const ridge = x === 0 && dv > 4;
      let c = mix(mid, hi, 0.3 + 0.3 * dent + (x < 0 ? 0.22 : -0.12));
      let glow = false;
      if (rim) c = mix(hi, 0xffffff, 0.3);
      else if (du === 1 || dv === 1) c = mix(mid, lo, 0.45);
      else if (hole) c = mix(lo, 0x000000, 0.7);
      else if (rivet) c = mix(mid, lo, 0.25);
      else if (ridge) c = mix(hi, 0xffffff, 0.2);
      if (metal.id === 'rune' && !rim && dv > 5 && Math.abs(x) + Math.abs(y - top / 2) < 4.5 && Math.abs(x) + Math.abs(y - top / 2) > 2.4) { c = 0xd8c8ff; glow = true; }
      if (metal.id === 'dragonite' && !rim && du > 1 && dv > 1 && dent < -0.8) { c = 0xff7a1a; glow = true; }
      M.set(cx + x, y, 25 - z, J(c, x + 9, y, z, seed + s, 0.03), glow);
      M.set(cx + x, y, 24 - z, J(mix(lo, mid, 0.3), x + 9, y, z, seed + s, 0.03));
      if (rim) M.set(cx + x, y, 26 - z, J(mix(hi, 0xffffff, 0.15), x + 9, y, z, seed + s, 0.03));
    }
  };
  one(20, 15, H + 2, 3);
  one(16, 9, H, 2);
  one(11, 3, H - 3, 1);
  return [M, 0.045, 15.5, 0, 16];
}

function quiverModel() {
  const M = new VoxelModel(16, 22, 12);
  M.box(4, 1, 3, 12, 18, 9, (x, y, z) => J(y % 3 === 0 ? 0x8a5a32 : 0x6a4328, x, y, z, 8, 0.05));
  M.box(5, 16, 4, 11, 20, 8, 0xf4efe4);
  for (let i = 0; i < 4; i++) M.box(6 + i, 18, 5, 6 + i, 21, 6, 0xd7dee6);
  M.box(3, 8, 4, 4, 12, 8, 0x9aa3ab);
  M.box(12, 8, 4, 13, 12, 8, 0x9aa3ab);
  return [M, 0.045, 8, 0, 6];
}


/** Animate a catch mesh during its flight from water to hunter; u runs from 0 to 1. */
export function poseFishingCatch(mesh, fishId, u, time = 0) {
  if (!mesh) return;
  const a = Math.sin(u * Math.PI), phase = time * 12;
  switch (fishId) {
    case 'baitfish':
      mesh.rotation.z = Math.sin(phase * 2) * 0.42 * a;
      mesh.rotation.y += Math.sin(phase) * 0.25 * a;
      break;
    case 'sturgeon':
      mesh.rotation.x = Math.sin(phase * 0.7) * 0.3 * a;
      mesh.rotation.z = Math.sin(phase * 1.4) * 0.36 * a;
      mesh.position.y += 0.22 * Math.sin(phase * 0.6) * a;
      break;
    case 'grouper':
      mesh.rotation.z = Math.sin(phase * 0.7) * 0.25 * a;
      mesh.position.y += Math.sin(phase) * 0.12 * a;
      break;
    case 'lobster':
      mesh.rotation.x = Math.sin(phase * 1.4) * 0.2 * a;
      mesh.rotation.z = Math.sin(phase) * 0.3 * a;
      break;
    case 'king_crab':
      mesh.rotation.y += Math.sin(phase * 0.9) * 0.32 * a;
      mesh.rotation.z = Math.sin(phase * 1.5) * 0.18 * a;
      break;
    case 'giant_eel':
      mesh.rotation.z = Math.sin(phase * 1.1) * 0.55 * a;
      mesh.rotation.x = Math.sin(phase * 0.6) * 0.25 * a;
      break;
    case 'jellyfish':
      mesh.userData.catchBaseScale ??= mesh.scale.x;
      mesh.scale.setScalar(mesh.userData.catchBaseScale * (1 + Math.sin(phase) * 0.13 * a));
      mesh.position.y += Math.sin(phase * 0.5) * 0.16 * a;
      break;
    case 'sea_turtle':
      mesh.rotation.z = Math.sin(phase * 0.45) * 0.2 * a;
      mesh.rotation.x = Math.sin(phase * 0.9) * 0.15 * a;
      break;
    case 'giant_squid':
      mesh.rotation.z = Math.sin(phase * 0.8) * 0.4 * a;
      mesh.rotation.x = Math.sin(phase * 1.3) * 0.24 * a;
      break;
    default:
      break;
  }
}

export function hasGoodsModel(id) {
  return !!GOODS_MODELS[id];
}

/** [model, size, ox, oy, oz] for a carried good, so callers pick the mesh builder. */
export function goodsVoxels(id) {
  const fn = GOODS_MODELS[id] || GOODS_MODELS.__debug_pouch;
  const out = fn();
  return Array.isArray(out) ? out : GOODS_MODELS.__debug_pouch();
}

/** A carried good as a mesh on `mat`, in the size it is drawn everywhere; flat runs of one tone share a face. */
export function goodsMesh(id, mat) {
  const [m, size, ox, oy, oz] = goodsVoxels(id);
  return greedyMesh(m, ox, oy, oz, mat, size);
}
