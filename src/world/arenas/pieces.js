import { RNG, VOXEL_GLOW, VoxelModel, hash3, jitter, mix, shade } from '../../engine/voxel.js';
import { blob, clump, greedyBuild, mossify, tube, vines } from '../jungleModels.js';
import { cone, cyl, masonry, ringV } from '../keepKit.js';
import { FANG, ironAt, lavaAt } from '../demonFortress.js';
import { MARBLE, goldAt } from '../holyCastle.js';
import { buildForge } from '../throneProps.js';

/**
 * Everything that stands on the sand of the five coliseums (src/data/arenas.js), carved in voxels. Each piece is made to
 * the measure of its obstacle, so what a hunter sees is what they walk into: `r` for round ones, `hw` and `hd` for boxes
 * (long along x), its foot at y 0 and its middle at the origin.
 */

/** One voxel of a piece, in metres. */
export const V = 0.16;

const pickOf = (pal, seed, k = 0.04) => (x, y, z) => jitter(pal[Math.floor(hash3(x, y, z, seed) * pal.length)], k, hash3(x, y, z, seed + 1));

export function partsOf(M, size = V, ox = M.sx / 2, oy = 0, oz = M.sz / 2, tol = 7) {
  const g = greedyBuild(M, size, ox, oy, oz, tol);
  return ['solid', 'glow', 'window'].filter((k) => g[k]).map((kind) => ({ kind, geo: g[kind] }));
}

/** A solid bar between two points, `t` voxels thick. */
const bar = (M, a, b, color, t = 1, glow = false) => M.line(...a, ...b, color, t, glow);

/* ---------------------------------------------------- the Grand Coliseum ---------------------------------------------------- */

export const SANDSTONE = [0xe6cc98, 0xdcc08a, 0xd2b47c, 0xecd6a8, 0xd8ba84];
const SAND_JOINT = 0xa88a58;
const WOODS = [0x7a5130, 0x8a5e38, 0x6b4527, 0x946a42];
const woodAt = pickOf(WOODS, 11);
const marble = pickOf(MARBLE, 13, 0.03);
const sandstone = pickOf(SANDSTONE, 15, 0.03);

/** A bronze gladiator, sword to the sky, on a drum of marble and gold. */
function champion({ r }) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 4;
  const M = new VoxelModel(n, 52, n);
  const c = n / 2;
  cyl(M, c, c, 0, 2, R, marble);
  cyl(M, c, c, 2, 3, R - 0.8, (x, y, z) => goldAt(x, y, z, 1));
  cyl(M, c, c, 3, 9, R - 1.6, (x, y, z) => {
    // A frieze of shields round the drum.
    const a = ((Math.atan2(z + 0.5 - c, x + 0.5 - c) / (Math.PI * 2)) * 12 + 12) % 1;
    return Math.abs(a - 0.5) < 0.17 && y > 3 && y < 8 ? goldAt(x, y, z, 2) : a < 0.05 || a > 0.95 ? shade(marble(x, y, z), 0.8) : marble(x, y, z);
  });
  cyl(M, c, c, 9, 11, R - 0.8, (x, y, z) => (y === 10 ? marble(x, y, z) : goldAt(x, y, z, 3)));
  const BRONZE = [0xb9813c, 0xa8722f, 0xc9924a, 0x966428];
  const bz = pickOf(BRONZE, 21, 0.03);
  const dark = pickOf([0x7a4f22, 0x6b441c], 22);
  const red = pickOf([0xa82c22, 0x94241c, 0xbb382c], 23);
  const y0 = 11;
  const m = Math.round(c);
  // Legs in a wide stance, greaves, a kilt of bronze leaves.
  for (const [sx, dz] of [[-4, 1], [2, -2]]) {
    M.box(m + sx, y0, m - 1 + dz, m + sx + 3, y0 + 9, m + 2 + dz, (x, y, z) => (y < y0 + 6 && z === m + 1 + dz ? goldAt(x, y, z, 4) : bz(x, y, z)));
    M.box(m + sx, y0, m - 1 + dz, m + sx + 3, y0 + 1, m + 4 + dz, dark);
  }
  M.box(m - 5, y0 + 8, m - 3, m + 5, y0 + 12, m + 3, (x, y, z) => ((x + m) % 2 ? bz(x, y, z) : dark(x, y, z)));
  M.box(m - 5, y0 + 11, m - 3, m + 5, y0 + 13, m + 3, (x, y, z) => goldAt(x, y, z, 5));
  // The chest, broad at the shoulder.
  M.box(m - 4, y0 + 13, m - 2, m + 4, y0 + 16, m + 2, bz);
  M.box(m - 5, y0 + 16, m - 3, m + 5, y0 + 21, m + 3, (x, y, z) => (z === m + 2 && Math.abs(x - m + 0.5) < 1 ? dark(x, y, z) : bz(x, y, z)));
  M.box(m - 7, y0 + 19, m - 2, m - 4, y0 + 22, m + 2, (x, y, z) => goldAt(x, y, z, 6));
  M.box(m + 4, y0 + 19, m - 2, m + 7, y0 + 22, m + 2, (x, y, z) => goldAt(x, y, z, 6));
  // A cloak down the back.
  for (let y = y0 + 3; y < y0 + 21; y++) M.box(m - 4, y, m - 4 - (y < y0 + 10 ? 1 : 0), m + 4, y + 1, m - 3, red);
  // The helm, its grille and its crest.
  M.box(m - 3, y0 + 22, m - 2, m + 3, y0 + 28, m + 3, bz);
  M.box(m - 4, y0 + 24, m - 3, m + 4, y0 + 25, m + 4, (x, y, z) => goldAt(x, y, z, 7));
  for (let x = m - 2; x < m + 2; x++) M.box(x, y0 + 22, m + 3, x + 1, y0 + 24, m + 4, (x + m) % 2 ? 0x2a1c10 : 0xc9924a);
  M.box(m - 1, y0 + 28, m - 5, m + 1, y0 + 31, m + 3, red);
  M.box(m - 1, y0 + 25, m - 5, m + 1, y0 + 29, m - 2, red);
  // The sword arm up, the shield arm out.
  M.box(m - 8, y0 + 20, m - 1, m - 5, y0 + 28, m + 2, bz);
  M.box(m - 9, y0 + 28, m - 1, m - 5, y0 + 29, m + 2, (x, y, z) => goldAt(x, y, z, 8));
  M.box(m - 8, y0 + 29, m, m - 6, y0 + 40, m + 1, pickOf([0xe8eef4, 0xd4dce6, 0xf6fafc], 24, 0.02));
  M.set(m - 8, y0 + 40, m, 0xffffff);
  M.box(m + 5, y0 + 15, m - 1, m + 8, y0 + 20, m + 2, bz);
  for (let y = -5; y <= 5; y++) for (let z = -5; z <= 5; z++) {
    const d = Math.hypot(y, z);
    if (d <= 5.3) M.set(m + 8, y0 + 16 + y, m + 1 + z, d > 4.2 || d < 1.6 ? goldAt(y + 9, 3, z + 9, 9) : red(y + 9, 2, z + 9));
  }
  return M;
}

function column({ r }) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 4;
  const h = 38;
  const M = new VoxelModel(n, h + 6, n);
  const c = n / 2;
  const sq = (y0, y1, half, col) => M.box(Math.round(c - half), y0, Math.round(c - half), Math.round(c + half), y1, Math.round(c + half), col);
  sq(0, 3, R, sandstone);
  cyl(M, c, c, 3, 5, R - 0.6, (x, y, z) => goldAt(x, y, z, 1));
  cyl(M, c, c, 5, h - 4, R - 1.6, (x, y, z) => {
    const a = ((Math.atan2(z + 0.5 - c, x + 0.5 - c) / (Math.PI * 2)) * 12 + 12) % 1;
    const drum = y % 11 === 5;
    return shade(sandstone(x, y, z), drum ? 0.72 : a < 0.3 ? 0.84 : 1);
  });
  // A band of crimson cloth wound high on the shaft, with a gilded wreath over it.
  cyl(M, c, c, 23, 27, R - 1, (x, y, z) => (y === 23 || y === 26 ? goldAt(x, y, z, 2) : jitter(0xa8281f, 0.07, hash3(x, y, z, 5))));
  cyl(M, c, c, h - 4, h - 2, R - 0.8, (x, y, z) => goldAt(x, y, z, 3));
  cone(M, c, c, h - 2, 3, R - 1, R, sandstone);
  sq(h + 1, h + 4, R, (x, y, z) => (y === h + 2 ? goldAt(x, y, z, 4) : sandstone(x, y, z)));
  return M;
}

/** A column that came down: its foot still stands, a drum of it lies against it. */
function stump({ r }) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 4;
  const M = new VoxelModel(n, 24, n);
  const c = n / 2;
  M.box(Math.round(c - R), 0, Math.round(c - R), Math.round(c + R), 3, Math.round(c + R), sandstone);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
    if (d > R - 1.6) continue;
    const top = 17 + Math.round((x - c) * 0.6 + hash3(x >> 1, 0, z >> 1, 6) * 5);
    const a = ((Math.atan2(z + 0.5 - c, x + 0.5 - c) / (Math.PI * 2)) * 12 + 12) % 1;
    for (let y = 3; y < top; y++) M.set(x, y, z, shade(sandstone(x, y, z), y >= top - 1 ? 1.08 : a < 0.3 ? 0.84 : y % 11 === 5 ? 0.74 : 1));
  }
  for (let k = 0; k < 9; k++) M.box(Math.floor(hash3(k, 1, 1, 7) * (n - 3)), 0, Math.floor(hash3(k, 2, 1, 7) * (n - 3)), Math.floor(hash3(k, 1, 1, 7) * (n - 3)) + 2, 4, Math.floor(hash3(k, 2, 1, 7) * (n - 3)) + 2, sandstone);
  return M;
}

/** Sharpened stakes lashed over a beam. */
function barricade({ hw, hd }) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V) + 4;
  const M = new VoxelModel(w + 2, 12, d);
  const c = d / 2;
  M.box(0, 4, Math.round(c) - 1, w + 2, 6, Math.round(c) + 1, woodAt);
  for (let x = 1; x < w; x += 3) {
    const s = x % 2 ? 1 : -1;
    const lean = hash3(x, 0, 0, 3) * 1.5;
    bar(M, [x, 0, c - s * 2.6], [x + 0.4, 6 + lean, c + s * 2.6], woodAt, 2);
    M.set(x, Math.round(7 + lean), Math.round(c + s * 2.8), 0xe6d2a4);
    M.box(x - 1, 4, Math.round(c) - 2, x + 2, 6, Math.round(c) - 1, 0xc9b184);
    M.box(x - 1, 4, Math.round(c) + 1, x + 2, 6, Math.round(c) + 2, 0xc9b184);
  }
  for (const x of [0, w]) M.box(x, 0, Math.round(c) - 2, x + 2, 7, Math.round(c) + 2, (a, y, z) => ironAt(a, y, z, 1));
  return M;
}

/** Spears, swords and shields left out for whoever needs them. */
function rack({ hw, hd }) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V) + 2;
  const M = new VoxelModel(w + 2, 18, d);
  const c = Math.round(d / 2);
  for (const x of [0, w]) M.box(x, 0, c - 2, x + 2, 9, c + 1, woodAt);
  M.box(0, 7, c - 1, w + 2, 9, c + 1, woodAt);
  M.box(0, 2, c - 1, w + 2, 3, c + 1, woodAt);
  const steel = pickOf([0xc8d0da, 0xb4bcc8, 0xdde4ec], 31, 0.03);
  for (let x = 3, k = 0; x < w; x += 3, k++) {
    if (k % 3 === 2) {
      for (let y = -3; y <= 3; y++) for (let u = -3; u <= 3; u++) if (Math.hypot(y, u) <= 3.3) M.set(x + u, 5 + y, c + 1, Math.hypot(y, u) > 2.3 ? goldAt(u + 5, y + 5, 1, 1) : k % 2 ? 0x2f5fb8 : 0xa8281f);
      x += 2;
    } else {
      bar(M, [x, 0, c + 1], [x, 9, c - 1], woodAt, 1);
      M.box(x, 9, c - 2, x + 1, 13, c, steel);
      M.box(x - 1, 10, c - 1, x + 2, 11, c, steel);
    }
  }
  return M;
}

/* ---------------------------------------------------- the Molten Crucible ---------------------------------------------------- */

export const BASALT = [0x35323a, 0x2b2930, 0x403c46, 0x26242b, 0x4a4550];
const basaltAt = pickOf(BASALT, 41, 0.05);

/** The anvil the coliseum was built round: a blade on it still white from the fire, the hammer standing by. */
function anvil({ r }) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 4;
  const M = new VoxelModel(n, 34, n);
  const c = Math.round(n / 2);
  cyl(M, c, c, 0, 3, R, (x, y, z, d) => (y === 1 && d > R - 1.4 ? lavaAt(x, y, z, 1) : basaltAt(x, y, z)));
  ringV(M, c, c, 1, 2, R - 1.1, R + 0.1, (x, y, z) => lavaAt(x, y, z, 2), true);
  cyl(M, c, c, 3, 5, R - 1.4, (x, y, z) => ironAt(x, y, z, 1));
  const iron = pickOf([0x4c4f58, 0x5a5e68, 0x42454d], 42, 0.03);
  M.box(c - 5, 5, c - 3, c + 5, 8, c + 3, iron);
  M.box(c - 3, 8, c - 2, c + 3, 12, c + 2, iron);
  M.box(c - 6, 12, c - 3, c + 5, 16, c + 3, (x, y, z) => (y === 15 ? shade(iron(x, y, z), 1.3) : iron(x, y, z)));
  for (let k = 0; k < 4; k++) M.box(c + 5 + k, 13 + (k > 2 ? 1 : 0), c - 2 + (k >> 1), c + 6 + k, 16, c + 2 - (k >> 1), iron);
  M.box(c - 7, 16, c - 1, c + 4, 17, c + 1, (x, y, z) => (x > c + 1 ? 0xffb236 : x > c - 3 ? 0xffe08a : 0xfff6d0), true);
  M.box(c - 9, 16, c - 1, c - 7, 17, c + 1, 0x2a1c10);
  // The hammer, as tall as a house.
  bar(M, [c + 1, 5, c - 5], [c + 1, 26, c - 5], woodAt, 2);
  M.box(c - 4, 24, c - 8, c + 6, 31, c - 2, (x, y, z) => (x === c - 4 || x === c + 5 ? shade(iron(x, y, z), 1.25) : y === 27 ? ironAt(x, y, z, 2) : iron(x, y, z)));
  M.box(c - 1, 26, c - 2, c + 3, 29, c - 1, (x, y, z) => lavaAt(x, y, z, 3), true);
  return M;
}

/** Basalt as it cools: six-sided columns of every height, with the fire still in the joints. */
function basalt({ r }, seed = 1) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 4;
  const M = new VoxelModel(n, 38, n);
  const c = n / 2;
  const cells = [];
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) cells.push([c + (i + (j & 1) * 0.5) * 4.2, c + j * 3.7]);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    if (Math.hypot(x + 0.5 - c, z + 0.5 - c) > R) continue;
    const near = cells.map(([cx, cz], k) => [Math.hypot(x + 0.5 - cx, z + 0.5 - cz), k]).sort((a, b) => a[0] - b[0]);
    const k = near[0][1];
    const from = Math.hypot(cells[k][0] - c, cells[k][1] - c) / R;
    const top = Math.round(12 + (1 - from) * 18 + hash3(k, 1, seed, 2) * 7);
    const joint = near[1][0] - near[0][0] < 0.75;
    for (let y = 0; y < top; y++) {
      const hot = joint && hash3(x >> 1, y >> 2, z >> 1, seed + 5) > 0.35 + y * 0.03;
      M.set(x, y, z, hot ? lavaAt(x, y, z, seed) : joint ? 0x17151a : shade(basaltAt(x, y, z), y === top - 1 ? 1.35 : 0.9 + (k % 3) * 0.12), hot);
    }
  }
  return M;
}

/** Iron and gold just out of the mould, stacked to cool. */
function ingots({ hw, hd }) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V);
  const M = new VoxelModel(w, 11, d);
  M.box(0, 0, 0, w, 1, d, (x, y, z) => ironAt(x, y, z, 5));
  for (const [x, z] of [[0, 0], [w - 1, 0], [0, d - 1], [w - 1, d - 1]]) M.box(x, 0, z, x + 1, 8, z + 1, (a, b, e) => ironAt(a, b, e, 6));
  for (let layer = 0; layer < 3; layer++) {
    const y = 1 + layer * 3;
    const inset = layer;
    const along = layer % 2 === 0;
    for (let a = inset; a + 3 <= (along ? w : d) - inset; a += 4) for (let b = inset; b + 5 <= (along ? d : w) - inset; b += along ? d - inset * 2 > 9 ? 5 : 9 : 6) {
      const heat = hash3(a, layer, b, 7);
      const pal = heat > 0.72 ? null : heat > 0.4 ? [0xd89a2e, 0xc4861f, 0xf0b84a] : [0x6d717c, 0x5c606b, 0x7d828e];
      for (let u = 0; u < 3; u++) for (let v = 0; v < 4; v++) for (let q = 0; q < 2; q++) {
        if (q === 1 && (v === 0 || v === 3)) continue;
        const [x, z] = along ? [a + u, b + v] : [b + v, a + u];
        M.set(x, y + q, z, pal ? jitter(pal[(u + v) % 3], 0.05, hash3(x, y, z, 8)) : lavaAt(x, y + q, z, 4), !pal);
      }
    }
  }
  return M;
}

/* ---------------------------------------------------- Frostfang Rink ---------------------------------------------------- */

export const ICE = [0x8fd0f0, 0xa8dcf6, 0x74bfe6, 0xc4ebfc, 0x5eacd8];
export const SNOW = [0xf2f7fc, 0xe4eef8, 0xfafdff, 0xd8e6f4];
const iceAt = pickOf(ICE, 51, 0.04);
const snowAt = pickOf(SNOW, 52, 0.02);

/** A shard of ice: a leaning six-sided prism coming to a point, its lit side pale. */
function shard(M, x, z, h, r, lx, lz, seed, core = false) {
  for (let y = 0; y < h; y++) {
    const t = y / h;
    const rr = t < 0.62 ? r * (1 - t * 0.18) : r * 0.89 * (1 - (t - 0.62) / 0.38);
    const cx = x + lx * y;
    const cz = z + lz * y;
    for (let k = Math.floor(cz - rr - 1); k <= cz + rr + 1; k++) for (let i = Math.floor(cx - rr - 1); i <= cx + rr + 1; i++) {
      const dx = i + 0.5 - cx;
      const dz = k + 0.5 - cz;
      const hex = Math.max(Math.abs(dx), Math.abs(dx) * 0.5 + Math.abs(dz) * 0.87);
      if (hex > Math.max(0.55, rr)) continue;
      const face = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * 6);
      const c = mix(ICE[4], ICE[3], [0.15, 0.5, 0.95, 0.75, 0.35, 0.05][face % 6] * 0.8 + t * 0.2);
      M.set(i, y, k, jitter(c, 0.04, hash3(i, y, k, seed)), core && hex < rr * 0.3);
    }
  }
}

function spire({ r }, seed = 1) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 10;
  const M = new VoxelModel(n, 34, n);
  const c = n / 2;
  blob(M, c, 0, c, R, 4, R, snowAt, seed, 0.2);
  shard(M, c, c, 31, R * 0.5, 0.02, -0.03, seed);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + seed;
    shard(M, c + Math.cos(a) * R * 0.5, c + Math.sin(a) * R * 0.5, 13 + Math.round(hash3(k, 1, seed, 1) * 10), R * 0.3, Math.cos(a) * 0.12, Math.sin(a) * 0.12, seed + k);
  }
  return M;
}

/** The tusks the place is named for, frozen where the beast went down, with something still cold burning between them. */
function fang({ r }) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 10;
  const M = new VoxelModel(n, 40, n);
  const c = n / 2;
  blob(M, c, 0, c, R, 6, R, (x, y, z) => (hash3(x >> 1, y >> 1, z >> 1, 3) > 0.7 ? iceAt(x, y, z) : snowAt(x, y, z)), 5, 0.2);
  const ivory = (x, y, z, t) => jitter(mix(mix(0x9c8358, 0xefe3c4, Math.min(1, t * 2.2)), 0xffffff, Math.max(0, t - 0.7)), 0.03, hash3(x, y, z, 6));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.6;
    const [ca, sa] = [Math.cos(a), Math.sin(a)];
    const tall = k % 2 ? 26 : 34;
    tube(M, [c + ca * R * 0.62, 1, c + sa * R * 0.62], [c + ca * R * 1.18, tall * 0.6, c + sa * R * 1.18], [c + ca * R * 0.28, tall, c + sa * R * 0.28], 2.7, 0.7, ivory);
    // Frost rings round each root.
    for (let q = 0; q < 14; q++) M.set(Math.round(c + ca * R * 0.7 + Math.cos(q) * 3), 5 + (q % 2), Math.round(c + sa * R * 0.7 + Math.sin(q) * 3), snowAt(q, 1, k));
  }
  shard(M, c, c, 22, 2.8, 0, 0, 9);
  for (let y = 5; y < 19; y++) for (const [dx, dz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) M.set(Math.round(c) + dx, y, Math.round(c) + dz, 0xd8f8ff, true);
  for (let y = 7; y < 17; y++) for (const [dx, dz] of [[3, -1], [-4, 0], [0, 3], [-1, -4]]) if (hash3(dx + 5, y, dz + 5, 4) > 0.3) M.set(Math.round(c) + dx, y, Math.round(c) + dz, 0x7fe0ff, true);
  return M;
}

/** Packed snow over stakes: the sort of wall children build, if the children were bears. */
function snowwall({ hw, hd }) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V);
  const M = new VoxelModel(w + 2, 14, d + 2);
  for (let x = 0; x < w + 2; x++) for (let z = 0; z < d + 2; z++) {
    const ez = Math.abs(z + 0.5 - (d + 2) / 2) / (d / 2);
    const ex = Math.max(0, Math.abs(x + 0.5 - (w + 2) / 2) - w / 2 + 3) / 3;
    const top = 6.6 + Math.sin(x * 0.7) * 0.7 + (Math.floor(x / 5) % 2 ? 1.6 : 0) - ez * ez * 3 - ex * 3;
    for (let y = 0; y < top; y++) {
      const joint = y % 3 === 2 || (x + (Math.floor(y / 3) % 2) * 3) % 6 === 0;
      M.set(x, y, z, y > top - 1.5 ? snowAt(x, y, z) : joint ? 0xb9d4ea : shade(snowAt(x, y, z), 0.93));
    }
  }
  for (let x = 3; x < w; x += 6) {
    bar(M, [x, 2, d / 2], [x + 1, 9, d / 2 - 1], woodAt, 1);
    M.set(x + 1, 10, Math.round(d / 2 - 1), 0xe6d2a4);
  }
  return M;
}

/** Blocks sawn out of the lake for the ice house. */
function iceblocks({ hw, hd }) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V);
  const M = new VoxelModel(w, 13, d);
  const block = (x0, y0, z0, x1, y1, z1, s) => M.box(x0, y0, z0, x1, y1, z1, (x, y, z) => {
    const edge = [x === x0 || x === x1 - 1, y === y0 || y === y1 - 1, z === z0 || z === z1 - 1].filter(Boolean).length > 1;
    return edge ? 0xdff5ff : y === y1 - 1 ? snowAt(x, y, z) : shade(ICE[s % ICE.length], 0.96 + hash3(x >> 1, y >> 1, z >> 1, s) * 0.08);
  });
  const m = Math.round(d / 2);
  block(0, 0, 0, w, 5, m - 1, 0);
  block(0, 0, m, w - 1, 6, d, 2);
  block(2, 5, 2, w - 1, 9, m + 2, 1);
  return M;
}

/* ---------------------------------------------------- the Verdant Ruins ---------------------------------------------------- */

export const MOSSROCK = [0x7f8d78, 0x6f7d6a, 0x909c86, 0x647060, 0x88947e];
const ruinBrick = masonry(MOSSROCK, 0x49543f, 61, 7, 4);
const barkAt = pickOf([0x6b4c30, 0x5a3f28, 0x7a583a, 0x4c3521], 62, 0.05);

/** One very old tree: a bole like a tower, roots that broke the flags, its crown long gone but for a few boughs. */
function oldtree({ r }) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 18;
  const M = new VoxelModel(n, 50, n);
  const c = n / 2;
  for (let y = 0; y < 34; y++) {
    const t = y / 34;
    const rr = R * (0.52 + 0.4 * Math.exp(-y / 3.2) - t * 0.1);
    const ox = Math.sin(t * 2.4) * 2.2;
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - c - ox;
      const dz = z + 0.5 - c;
      const a = Math.atan2(dz, dx);
      const lobes = 1 + 0.17 * Math.sin(a * 5 + y * 0.07) + 0.07 * Math.sin(a * 11 - y * 0.1);
      if (Math.hypot(dx, dz) > rr * lobes) continue;
      if (y > 27 && hash3(x >> 1, 0, z >> 1, 4) * 8 + 27 < y) continue;
      const groove = Math.sin(a * 5 + y * 0.07) < -0.45;
      M.set(x, y, z, shade(barkAt(x, y >> 1, z), groove ? 0.62 : 1));
    }
  }
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + 0.3;
    tube(M, [c + Math.cos(a) * R * 0.45, 7, c + Math.sin(a) * R * 0.45], [c + Math.cos(a) * R * 0.8, 4, c + Math.sin(a) * R * 0.8], [c + Math.cos(a + 0.3) * R * 1.02, 0, c + Math.sin(a + 0.3) * R * 1.02], 2.6, 0.8, (x, y, z) => barkAt(x, y, z));
  }
  const pal = [0x1f6b34, 0x2f8a3e, 0x54a946, 0x8fce5a];
  for (const [a, y, len, up] of [[0.4, 22, 9, 12], [2.6, 25, 8, 14], [4.4, 20, 9, 9]]) {
    const end = [c + Math.cos(a) * (R * 0.5 + len), y + up, c + Math.sin(a) * (R * 0.5 + len)];
    tube(M, [c + Math.cos(a) * R * 0.3, y, c + Math.sin(a) * R * 0.3], [c + Math.cos(a) * (R * 0.5 + len * 0.7), y + 2, c + Math.sin(a) * (R * 0.5 + len * 0.7)], end, 2, 0.9, (x, yy, z) => barkAt(x, yy, z));
    clump(M, end[0], end[1], end[2], 5, 3.4, 5, pal, Math.round(a * 10), 0.6);
  }
  // A hollow in the bole with a light in it, and shelves of glowing fungus up one side.
  for (let y = 5; y < 14; y++) for (let x = -2; x <= 2; x++) {
    if (Math.abs(x) > 2.4 - Math.abs(y - 9) * 0.4) continue;
    for (let z = n - 1; z > c; z--) if (M.has(Math.round(c) + x, y, z)) { M.clear(Math.round(c) + x, y, z); M.clear(Math.round(c) + x, y, z - 1); M.set(Math.round(c) + x, y, z - 2, y < 9 ? 0xffd27a : 0xffb04a, true); break; }
  }
  for (let k = 0; k < 9; k++) {
    const y = 6 + k * 2;
    const a = 3.6 + k * 0.35;
    for (let q = R; q > 0; q--) {
      const x = Math.round(c + Math.cos(a) * q);
      const z = Math.round(c + Math.sin(a) * q);
      if (!M.has(x, y, z)) continue;
      for (const [i, j] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) if (!M.has(x + i, y, z + j)) M.set(x + i, y, z + j, 0x7affc8, true);
      break;
    }
  }
  mossify(M, 7, 0.7, 0.14);
  vines(M, 5, 7, 8, 18, 12);
  return M;
}

/** A length of wall with its top gone, the jungle well into it. */
function ruinwall({ hw, hd }, seed = 1) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V);
  const M = new VoxelModel(w + 4, 30, d + 4);
  const top = (x) => 15 + Math.round(Math.sin(x * 0.21 + seed) * 4 + hash3(x >> 2, 0, seed, 2) * 6);
  M.box(1, 0, 1, w + 3, 2, d + 3, ruinBrick);
  for (let x = 2; x < w + 2; x++) for (let z = 2; z < d + 2; z++) for (let y = 2; y < top(x) - (hash3(x, 1, z, seed) > 0.7 ? 2 : 0); y++) {
    const face = z === 2 || z === d + 1;
    // A carved course of keys half way up.
    const key = face && y >= 9 && y <= 12 && [0b1110, 0b1010, 0b1011, 0b0010][((x % 4) + 4) % 4] & (1 << (y - 9));
    M.set(x, y, z, key ? shade(ruinBrick(x, y, z), 0.6) : y === 8 || y === 13 ? shade(ruinBrick(x, y, z), 1.12) : ruinBrick(x, y, z));
  }
  const rng = new RNG(seed);
  for (let k = 0; k < 6; k++) {
    const x = rng.int(1, w);
    const z = rng.chance(0.5) ? 0 : d + 2;
    M.box(x, 0, z, x + 3, 2, z + 2, ruinBrick);
  }
  mossify(M, seed + 3, 0.75, 0.16);
  vines(M, seed + 4, 9, 6, 16, 2);
  return M;
}

function boulder({ r }) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 4;
  const M = new VoxelModel(n, 12, n);
  const stone = pickOf(MOSSROCK, 63, 0.05);
  blob(M, n / 2, 1.5, n / 2, R, 6.4, R * 0.92, (x, y, z) => shade(stone(x >> 1, y >> 1, z >> 1), 0.92 + hash3(x, y, z, 2) * 0.12), 3, 0.3);
  mossify(M, 9, 0.85, 0.12);
  return M;
}

/** A trunk down across the sand, hollow at one end. */
function log({ hw, hd }) {
  const w = Math.round((hw * 2) / V);
  const R = hd / V;
  const n = Math.ceil(R) * 2 + 4;
  const M = new VoxelModel(w, n + 4, n);
  const c = n / 2;
  for (let x = 0; x < w; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) {
    const d = Math.hypot(y + 0.5 - R, z + 0.5 - c);
    if (d > R + Math.sin(x * 0.5) * 0.25) continue;
    const end = x === 0 || x === w - 1;
    if (x > w - 6 && d < R - 1.4) continue;
    M.set(x, y, z, end ? (Math.floor(d) % 2 ? 0xc9a06a : 0xb08850) : shade(barkAt(x >> 1, y, z), (Math.atan2(y - R, z - c) * 6) % 2 > 1 ? 0.8 : 1));
  }
  bar(M, [Math.round(w * 0.3), R * 1.6, c], [Math.round(w * 0.36), R * 2 + 4, c + 1], barkAt, 2);
  mossify(M, 12, 0.7, 0.1);
  for (const [x, z] of [[4, 2], [6, 1], [w - 9, n - 2]]) {
    M.set(x, Math.round(R * 1.4), z, 0xf0e8d4);
    M.box(x - 1, Math.round(R * 1.4) + 1, z - 1, x + 2, Math.round(R * 1.4) + 2, z + 2, 0xe0553c);
  }
  return M;
}

/** A god nobody remembers, still watching: a great stone head on its own shoulders. */
function idol({ r }) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 2;
  const M = new VoxelModel(n, 26, n);
  const c = Math.round(n / 2);
  const s = pickOf(MOSSROCK, 64, 0.04);
  const b = (x0, y0, z0, x1, y1, z1, k = 1) => M.box(c + x0, y0, c + z0, c + x1, y1, c + z1, (x, y, z) => shade(s(x >> 1, y >> 1, z >> 1), k));
  b(-6, 0, -5, 6, 3, 5);
  b(-5, 3, -4, 5, 18, 4);
  b(-6, 6, -3, 6, 14, 2);
  b(-5, 13, 4, 5, 16, 6, 1.1);
  b(-1, 7, 4, 1, 13, 6, 1.05);
  b(-2, 7, 4, 2, 9, 6, 1.05);
  b(-4, 4, 4, 4, 6, 5, 1.05);
  M.box(c - 3, 5, c + 5, c + 3, 6, c + 6, 0x2b3226);
  for (const x of [-4, 2]) {
    M.box(c + x, 10, c + 4, c + x + 2, 13, c + 5, 0x2b3226);
    M.box(c + x, 11, c + 4, c + x + 2, 12, c + 5, 0xffc24a, true);
  }
  b(-6, 18, -4, 6, 20, 5, 1.12);
  b(-4, 20, -3, 4, 23, 3);
  for (const x of [-3, 0, 2]) M.box(c + x, 20, c + 3, c + x + 1, 23, c + 4, (a, y, z) => goldAt(a, y, z, 1));
  mossify(M, 14, 0.7, 0.16);
  vines(M, 15, 4, 5, 12, 3);
  return M;
}

/* ---------------------------------------------------- Gravehollow ---------------------------------------------------- */

export const SLATE = [0x4c4a5c, 0x423f50, 0x575568, 0x3a3848, 0x605e72];
const slateAt = pickOf(SLATE, 71, 0.05);
const cryptBrick = masonry(SLATE, 0x24222e, 72, 8, 4);
const wisp = (x, y, z) => [0x6affc4, 0x9affdc, 0x46e6a8][Math.floor(hash3(x, y, z, 73) * 3)];

function skull(M, x, y, z, s = 1) {
  const bone = pickOf(FANG, 74, 0.04);
  M.box(x - 2 * s, y, z, x + 2 * s, y + 3 * s, z + 2 * s, bone);
  M.box(x - s, y - s, z, x + s, y, z + 2 * s, bone);
  for (const e of [-2 * s + 1, s - 0]) M.set(x + e - (e > 0 ? 1 : 0), y + s, z + 2 * s - 1, 0x181420);
}

/** Grey-green bloom over the tops of old slabs. */
function lichen(M, seed) {
  for (let z = 0; z < M.sz; z++) for (let x = 0; x < M.sx; x++) {
    if (hash3(x >> 1, 0, z >> 1, seed) < 0.74) continue;
    for (let y = M.sy - 1; y >= 0; y--) if (M.has(x, y, z)) { if (y > 1 && !(M.get(x, y, z) & VOXEL_GLOW)) M.set(x, y, z, jitter(0x66765f, 0.08, hash3(x, y, z, seed))); break; }
  }
}

/** Death himself in black stone, scythe across his shoulder, a green lantern held out for the next one. */
function reaper({ r }) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 8;
  const M = new VoxelModel(n, 46, n);
  const c = Math.round(n / 2);
  cyl(M, n / 2, n / 2, 0, 3, R, slateAt);
  cyl(M, n / 2, n / 2, 3, 4, R - 0.8, (x, y, z) => (hash3(x >> 1, 0, z >> 1, 6) > 0.72 ? wisp(x, y, z) : shade(slateAt(x, y, z), 0.7)));
  cyl(M, n / 2, n / 2, 4, 7, R - 2, cryptBrick);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    skull(M, Math.round(c + Math.cos(a) * (R - 1.6)), 5, Math.round(c + Math.sin(a) * (R - 1.6)));
  }
  const robe = pickOf([0x262330, 0x1f1c28, 0x302c3c], 75, 0.05);
  // The robe: a bell of folds, narrowing to the shoulders.
  for (let y = 7; y < 29; y++) {
    const t = (y - 7) / 22;
    const rr = 6.8 * (1 - t) ** 1.2 + 3.1;
    for (let z = -9; z <= 9; z++) for (let x = -9; x <= 9; x++) {
      const a = Math.atan2(z, x);
      if (Math.hypot(x, z * 1.15) > rr * (1 + 0.09 * Math.sin(a * 9 + t * 2))) continue;
      M.set(c + x, y, c + z, shade(robe(x + 9, y, z + 9), Math.sin(a * 9 + t * 2) < -0.2 ? 0.66 : 1.1));
    }
  }
  M.box(c - 5, 26, c - 3, c + 5, 30, c + 3, robe);
  // The hood and the dark in it.
  M.box(c - 4, 30, c - 4, c + 4, 37, c + 4, robe);
  M.box(c - 3, 37, c - 4, c + 3, 39, c + 3, robe);
  M.box(c - 1, 39, c - 5, c + 1, 40, c + 1, robe);
  M.carve(c - 3, 30, c + 1, c + 3, 36, c + 4);
  M.box(c - 2, 30, c + 1, c + 2, 35, c + 2, pickOf(FANG, 76, 0.04));
  for (const x of [-2, 1]) M.box(c + x, 32, c + 2, c + x + 1, 34, c + 3, 0x7affc8, true);
  // Arms, the scythe and the lantern.
  M.box(c - 9, 22, c, c - 4, 26, c + 4, robe);
  M.box(c + 4, 21, c, c + 9, 25, c + 5, robe);
  bar(M, [c - 8, 6, c + 4], [c - 8, 42, c + 2], woodAt, 2);
  const steel = pickOf([0xc4ccd8, 0xaab4c2, 0xe0e8f0], 77, 0.03);
  for (let k = 0; k <= 15; k++) {
    const t = k / 15;
    const x = c - 9 + Math.round(t * 15);
    const y = 42 + Math.round(Math.sin(t * Math.PI * 0.62) * 3 - t * t * 5);
    M.box(x, y - Math.round(3 * (1 - t)), c + 2, x + 1, y + 1, c + 4, steel);
  }
  bar(M, [c + 9, 22, c + 4], [c + 9, 17, c + 4], (x, y, z) => ironAt(x, y, z, 1), 1);
  M.box(c + 7, 12, c + 3, c + 11, 17, c + 7, (x, y, z) => ironAt(x, y, z, 2));
  M.box(c + 8, 13, c + 3, c + 10, 16, c + 7, wisp, true);
  M.box(c + 7, 13, c + 4, c + 11, 16, c + 6, wisp, true);
  return M;
}

/** A house for the dead: pitched slate, barred door, a light on inside. */
function crypt({ hw, hd }) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V);
  const M = new VoxelModel(w, 32, d);
  const m = w / 2;
  M.box(0, 0, 0, w, 2, d, slateAt);
  M.box(1, 2, 1, w - 1, 16, d - 1, cryptBrick);
  for (const x of [1, w - 4]) for (const z of [1, d - 4]) M.box(x - 1, 2, z - 1, x + 4, 17, z + 4, (a, y, e) => (y > 14 ? shade(slateAt(a, y, e), 1.25) : slateAt(a, y, e)));
  M.box(0, 16, 0, w, 18, d, (x, y, z) => shade(slateAt(x, y, z), 1.18));
  for (let k = 0; k < 10; k++) {
    const x0 = Math.round((k * m) / 10);
    M.box(x0, 18 + k, 0, w - x0, 19 + k, d, (x, y, z) => ((z + k) % 4 === 0 ? 0x2a2836 : shade(slateAt(x, y, z >> 1), x < x0 + 1 || x > w - x0 - 2 ? 1.1 : 0.85)));
  }
  // Both gables have a barred door with light behind the bars, so neither side of the ring has the better view.
  for (const [z, out] of [[d - 2, 1], [1, -1]]) {
    for (let y = 2; y < 14; y++) for (let x = -4; x < 4; x++) {
      if (y > 10 && Math.abs(x + 0.5) > 4 - (y - 10) * 0.95) continue;
      const lit = y < 5 ? 0x2fae80 : y < 9 ? 0x55e0a8 : 0x9affdc;
      M.set(Math.round(m) + x, y, z, x % 2 === 0 || y === 8 ? 0x17151f : lit, !(x % 2 === 0 || y === 8));
    }
    const s = z + (out > 0 ? 1 : -1);
    M.box(Math.round(m) - 1, 20, s, Math.round(m) + 1, 26, s + 1, pickOf(FANG, 78, 0.04));
    M.box(Math.round(m) - 2, 23, s, Math.round(m) + 2, 24, s + 1, pickOf(FANG, 78, 0.04));
  }
  lichen(M, 21);
  return M;
}

function deadtree({ r }, seed = 1) {
  const n = 40;
  const M = new VoxelModel(n, 40, n);
  const c = n / 2;
  const bark = pickOf([0x2c2630, 0x38303c, 0x231e28], 81, 0.06);
  const b = (x, y, z) => bark(x, y >> 1, z);
  tube(M, [c, 0, c], [c + 2, 12, c - 1], [c - 1, 24, c + 1], (r / V) * 0.72, 1.6, b);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    tube(M, [c, 4, c], [c + Math.cos(a) * 3, 2, c + Math.sin(a) * 3], [c + Math.cos(a) * (r / V), 0, c + Math.sin(a) * (r / V)], 1.6, 0.8, b);
  }
  const rng = new RNG(seed * 7 + 2);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const y = 13 + k * 1.7;
    const L = rng.range(8, 15);
    const end = [c + Math.cos(a) * L, y + rng.range(6, 12), c + Math.sin(a) * L];
    tube(M, [c, y, c], [c + Math.cos(a) * L * 0.6, y + 1, c + Math.sin(a) * L * 0.6], end, 1.5, 0.6, b);
    tube(M, [c + Math.cos(a) * L * 0.6, y + 3, c + Math.sin(a) * L * 0.6], [c + Math.cos(a + 0.5) * L * 0.8, y + 4, c + Math.sin(a + 0.5) * L * 0.8], [c + Math.cos(a + 0.7) * L, y + 4 + rng.range(2, 5), c + Math.sin(a + 0.7) * L], 0.9, 0.5, b);
  }
  // A lantern on the lowest bough.
  bar(M, [c + 7, 17, c + 2], [c + 7, 13, c + 2], (x, y, z) => ironAt(x, y, z, 1), 1);
  M.box(c + 6, 9, c + 1, c + 9, 13, c + 4, (x, y, z) => ((x === c + 7 || z === c + 2) && y > 9 && y < 12 ? wisp(x, y, z) : ironAt(x, y, z, 3)));
  M.box(c + 6, 10, c + 2, c + 9, 12, c + 3, wisp, true);
  M.box(c + 7, 10, c + 1, c + 8, 12, c + 4, wisp, true);
  return M;
}

/** A grave: a slab long enough for its owner, and the stone that says who. */
function tomb({ hw, hd }, seed = 1) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V);
  const M = new VoxelModel(w, 18, d);
  M.box(0, 0, 0, w, 3, d, slateAt);
  M.box(1, 3, 3, w - 1, 5, d - 1, (x, y, z) => shade(cryptBrick(x, y, z), 0.95));
  M.box(0, 5, 2, w, 6, d, (x, y, z) => shade(slateAt(x, y, z), 1.25));
  // The effigy's crossed sword, laid along the lid.
  M.box(Math.round(w / 2) - 1, 6, 5, Math.round(w / 2) + 1, 7, d - 2, (x, y, z) => shade(slateAt(x, y, z), 1.5));
  M.box(2, 6, 7, w - 2, 7, 8, (x, y, z) => shade(slateAt(x, y, z), 1.5));
  for (let y = 3; y < 12; y++) for (let x = 0; x < w; x++) {
    const dx = Math.abs(x + 0.5 - w / 2);
    if (y > 8 && Math.hypot(dx, (y - 8) * 1.3) > w / 2) continue;
    M.box(x, y, 0, x + 1, y + 1, 2, (a, b, z) => shade(slateAt(a, b, z), dx > w / 2 - 1 ? 1.25 : 1.05));
  }
  M.box(Math.round(w / 2) - 1, 7, 2, Math.round(w / 2) + 1, 11, 3, pickOf(FANG, 82, 0.05));
  M.box(Math.round(w / 2) - 2, 8, 2, Math.round(w / 2) + 2, 9, 3, pickOf(FANG, 82, 0.05));
  // Candles somebody still lights.
  for (const [x, z, h] of [[1, 4, 2], [w - 2, 3, 3], [w - 3, d - 2, 1]]) {
    M.box(x, 6, z, x + 1, 6 + h, z + 1, 0xe8dcc0);
    M.set(x, 6 + h, z, 0x9affdc, true);
  }
  lichen(M, seed + 30);
  return M;
}

function fence({ hw, hd }) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V) + 2;
  const M = new VoxelModel(w + 2, 12, d);
  const c = Math.round(d / 2);
  const iron = (x, y, z) => ironAt(x, y, z, 7);
  for (const y of [2, 7]) M.box(0, y, c - 1, w + 2, y + 1, c, iron);
  for (let x = 2; x < w; x += 2) {
    const bent = hash3(x, 0, 0, 5) > 0.8 ? 1 : 0;
    M.box(x, 0, c - 1, x + 1, 9 - bent * 2, c, iron);
    M.set(x, 9 - bent * 2, c - 1, 0x9aa0ac);
  }
  for (const x of [0, Math.round(w / 2), w]) {
    M.box(x, 0, c - 2, x + 2, 9, c + 1, slateAt);
    M.box(x - (x ? 1 : 0), 9, c - 2, x + 2, 10, c + 1, (a, y, z) => shade(slateAt(a, y, z), 1.3));
  }
  skull(M, Math.round(w / 2) + 1, 10, c - 2);
  return M;
}

/* ---------------------------------------------------- all of them ---------------------------------------------------- */

const CARVED = { champion, column, stump, barricade, rack, anvil, basalt, ingots, spire, fang, snowwall, iceblocks, oldtree, ruinwall, boulder, log, idol, reaper, crypt, deadtree, tomb, fence };
/** Pits are cut in the floor and filled there (src/world/arenas/floor.js). */
export const SUNK = ['lava', 'icewater', 'pool', 'grave'];

/** The parts of one obstacle, `seed` telling copies of the same piece apart. */
export function buildPiece(o, seed = 1) {
  if (o.piece === 'forge') return buildForge(o.r);
  return partsOf(CARVED[o.piece](o, seed));
}
