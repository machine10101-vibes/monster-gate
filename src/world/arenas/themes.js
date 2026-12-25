import { VoxelModel, fbm, hash2, hash3, jitter, mix, shade } from '../../engine/voxel.js';
import { cone, cyl, masonry, ringV } from '../keepKit.js';
import { ironAt, lavaAt } from '../demonFortress.js';
import { goldAt, MARBLE } from '../holyCastle.js';
import { mossify, vines } from '../jungleModels.js';
import * as floors from './floors.js';
import { crucibleLamp, frostLamp, grandLamp, graveLamp, verdantLamp } from './lamps.js';
import { BASALT, ICE, MOSSROCK, SANDSTONE, SLATE, SNOW } from './pieces.js';

/**
 * What makes each coliseum itself: its stone, its towers, its crowd and the light it stands in. Layouts are in
 * src/data/arenas.js, the stands are raised by src/world/arenas/shell.js, and beside this file are the floors
 * (floors.js), the wall's face and the cloth on it (walls.js), the gates (gates.js), the braziers (lamps.js), what is on
 * the horizon (skyline.js) and what stands on the sand (pieces.js).
 */

const TAU = Math.PI * 2;
const pickOf = (pal, seed, k = 0.04) => (x, y, z) => jitter(pal[Math.floor(hash3(x, y, z, seed) * pal.length)], k, hash3(x, y, z, seed + 1));

/** The benches: slabs of `stone` nine voxels long, a joint between each two, and here and there a cushion somebody left. */
const bench = (stone, edging, cushions, seed) => (x, y, d, tier, edge) => {
  const n = Math.floor((x + tier * 4) / 9);
  const u = x + tier * 4 - n * 9;
  if (edge) return u === 0 ? shade(edging(x, y, d), 0.8) : edging(x, y, d);
  if (u === 0) return shade(stone(x, y, d), 0.68);
  const pick = hash2(n, tier, seed);
  if (tier >= 0 && pick > 0.72 && u > 1 && u < 8) return shade(cushions[Math.floor(pick * 97) % cushions.length], u === 2 || u === 7 ? 0.8 : 1);
  return shade(stone(n * 3, tier, d >> 1), 0.9 + hash2(n, tier, seed + 1) * 0.2);
};

/* ---------------------------------------------------- the Grand Coliseum ---------------------------------------------------- */

const sandBrick = masonry(SANDSTONE, 0xab8b58, 101, 9, 4);
const sandstone = pickOf(SANDSTONE, 102, 0.03);
const marble = pickOf(MARBLE, 103, 0.03);
const gilt = (x, y, z) => goldAt(x, y, z, 20);

const GRAND = {
  cloth: 0xb03026,
  pole: 0x6b4a2a,
  mood: { fog: 0xd9c8a4, bg: 0x8fc4ea, near: 46, far: 150, sky: 0xe4f0ff, ground: 0xc09a5c, hemi: 1.32, sun: 0xffe9bc, sunI: 2.6, dir: [0.46, 0.82, 0.34] },
  dome: { top: 0x3f8edc, low: 0xcfe6f4, clouds: 0xffffff, cloud: 0.75 },
  fire: 'ember', fireHex: 0xffa24a,
  wall: sandBrick,
  trim: marble,
  seat: bench(sandstone, marble, [0xb03a2e, 0x2f5fae, 0xc79a3a], 104),
  // Two storeys of open arches against the sky.
  back(x, y, d) {
    const h = y - 24;
    if (h < 0) return sandstone(x, y, d);
    const u = ((x % 11) + 11) % 11 - 5;
    for (const [at, tall] of [[2, 7]]) {
      const v = h - at;
      if (v >= 0 && v < tall && Math.abs(u) <= (v > tall - 3 ? 3 - (v - tall + 3) : 3)) return null;
      if (v >= -1 && v <= tall && Math.abs(u) === 4) return marble(x, y, d);
    }
    if (h === 11 || h === 12) return gilt(x, y, d);
    if (h > 14) return ((x % 4) + 4) % 4 < 2 ? sandstone(x, y, d) : null;
    return sandBrick(x, y, d);
  },
  backTop: () => 18,
  // Awnings slung out over the top rows, striped in the city's colours.
  dress(M, kind, G) {
    if (kind.startsWith('gate') || kind === 'box') return;
    const red = kind === 'cloth0' ? 0xb8332a : kind === 'cloth1' ? 0x2b63c4 : 0xc89a34;
    const z0 = G.LAST + 5 + G.OUT;
    for (let k = 0; k < 13; k++) for (let x = G.MID - 24; x < G.MID + 24; x++) {
      const y = 43 - Math.round(k * 0.62 + Math.sin(((x - G.MID) / 48) * Math.PI) ** 2 * 0 + (Math.abs(((x - G.MID + 48) % 12) - 6) < 1 ? 0 : 0.8));
      if (k === 12 && ((x + 60) % 6) > 2) continue;
      M.set(x, y, z0 - k, Math.floor((x - G.MID + 48) / 4) % 2 ? 0xf2e6c6 : red);
    }
    for (const x of [G.MID - 24, G.MID - 1, G.MID + 22]) M.line(x, 44, z0, x, 34, z0 - 12, 0x7a5130, 1);
  },
  post: grandLamp,
  deck: [0xdcc79a, 0x8f7344],
  towerTop: 56,
  tower() {
    const M = new VoxelModel(17, 60, 17);
    const c = 8.5;
    M.box(1, 0, 1, 16, 46, 16, sandBrick);
    for (const y of [22, 34]) M.box(0, y, 0, 17, y + 2, 17, (a, b, e) => (b === y ? marble(a, b, e) : gilt(a, b, e)));
    M.box(0, 44, 0, 17, 48, 17, marble);
    for (const s of [1, 15]) for (let y = 36; y < 42; y++) for (let k = 6; k < 11; k++) { if (y > 40 && (k === 6 || k === 10)) continue; M.set(k, y, s, 0x3a2a1c); M.set(s, y, k, 0x3a2a1c); }
    for (let i = 0; i < 17; i += 4) for (const e of [0, 15]) { M.box(i, 48, e, Math.min(17, i + 2), 50, e + 2, marble); M.box(e, 48, i, e + 2, 50, Math.min(17, i + 2), marble); }
    cone(M, c, c, 48, 7, 6, 1, (x, y, z) => ((x + z) % 3 ? 0xb8442e : 0xa23a26));
    M.box(8, 55, 8, 9, 57, 9, gilt);
    return M;
  },
  crowd: {
    full: 0.82,
    looks: [
      [0xc23b30, 0xe0a878, 0x4a3020, 0xe8c050], [0x2f66c4, 0xc98d5e, 0x20160f, 0xf0e6c8], [0xe8dcc0, 0xe8b88a, 0x8a5a30, 0xb8332a],
      [0x5a9a4a, 0x9a6a44, 0xc8a868, null, 'brim'], [0xd89a30, 0xdca27a, 0xf0ead8, null, 'hood'], [0x7a4a8a, 0x7a4c30, 0x1c1410, 0xe8c050], [0x8a8f9a, 0xd89a70, 0xc4ccd6, 0xc23b30, 'helm'],
    ],
  },
  motes: { color: 0xffe2a0, n: 70, rise: 3, size: 0.07, speed: 0.06 },
  floor: floors.grand,
};

/* ---------------------------------------------------- the Molten Crucible ---------------------------------------------------- */

const blackBrick = masonry(BASALT, 0x100e12, 111, 8, 4);
const basalt = pickOf(BASALT, 112, 0.05);
const iron = (x, y, z) => ironAt(x, y, z, 30);

const CRUCIBLE = {
  cloth: 0x7a1812,
  pole: 0x2c2a30,
  mood: { fog: 0x2a0f0b, bg: 0x180806, near: 34, far: 118, sky: 0xffdcc4, ground: 0xc86a38, hemi: 2.15, sun: 0xffcf9e, sunI: 2.3, dir: [-0.42, 0.84, 0.3] },
  dome: { top: 0x160709, low: 0x8a2a12, clouds: 0x3a1410, cloud: 0.9 },
  fire: 'ember', fireHex: 0xff7a2a,
  wall: blackBrick,
  trim: iron,
  seat: bench((x, y, z) => shade(basalt(x, y, z), 1.25), iron, [0x7a2418, 0x5a4636], 114),
  back(x, y, d, kind) {
    const h = y - 24;
    if (h < 0) return basalt(x, y, d);
    const u = ((x % 14) + 14) % 14 - 7;
    // Furnace mouths behind iron bars.
    if (h >= 2 && h < 10 && Math.abs(u) < 4 - Math.max(0, h - 7)) {
      if (d < 35) return null;
      if (d === 35) return u % 2 === 0 || h === 5 ? iron(x, y, d) : null;
      if (d === 36) return { glow: h < 4 ? 0xffc24a : h < 7 ? 0xff8a24 : 0xe8480f };
    }
    if (h === 11 || h === 12 || h === 0) return iron(x, y, d);
    if (h > 13) return Math.abs(u) < 6 - (h - 13) * 0.75 ? shade(basalt(x, y, d), 1.1) : null;
    void kind;
    return blackBrick(x, y, d);
  },
  backTop: () => 22,
  post: crucibleLamp,
  deck: [0x56515a, 0x121014],
  towerTop: 58,
  tower() {
    const M = new VoxelModel(19, 62, 19);
    const c = 9.5;
    for (let y = 0; y < 58; y++) {
      const r = 9 - y * 0.055 + (y % 12 < 2 ? 0.6 : 0);
      ringV(M, c, c, y, y + 1, y > 50 ? r - 3 : 0, r, (a, b, e) => {
        const seam = Math.abs(fbm((a + e) * 0.12, b * 0.1, 31, 3) - 0.5) < 0.02 && b % 12 > 2;
        return b % 12 < 2 ? iron(a, b, e) : seam ? 0xff7a1e : blackBrick(a, b, e);
      });
    }
    cyl(M, c, c, 50, 52, 6, (x, y, z) => lavaAt(x, y, z, 5), true);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; M.box(Math.round(c + Math.cos(a) * 5.6) - 1, 56, Math.round(c + Math.sin(a) * 5.6) - 1, Math.round(c + Math.cos(a) * 5.6) + 1, 62, Math.round(c + Math.sin(a) * 5.6) + 1, iron); }
    for (const s of [0, 18]) for (let y = 36; y < 44; y++) for (let k = 8; k < 11; k++) { M.set(k, y, s === 0 ? 1 : 17, lavaAt(k, y, s, 6), true); M.set(s === 0 ? 1 : 17, y, k, lavaAt(s, y, k, 6), true); }
    return M;
  },
  lampK: 1.3,
  chimneys: { low: 0x3a2622, high: 0x18100f, k: 0.55 },
  crowd: {
    full: 0.68,
    looks: [
      [0x4a383a, 0xb87850, 0x1e1a1e, 0xd06a1e], [0x7a2a1a, 0x8a5434, 0x2c2226, 0xe8a040, 'hood'], [0x585864, 0xc08a60, 0x7a7e88, 0xe06a20, 'helm'],
      [0x9a5422, 0x7a4a2e, null, 0x2a1e1a], [0x3a4450, 0xd09a70, 0x6a2a14, null], [0x8a7a5a, 0x9a6440, 0x4a3a30, 0x7a2a1a, 'brim'],
    ],
  },
  motes: { color: 0xff8a2a, n: 190, rise: 9, size: 0.08, speed: 0.1 },
  floor: floors.crucible,
};

/* ---------------------------------------------------- Frostfang Rink ---------------------------------------------------- */

const iceBrick = masonry(ICE.map((c) => mix(c, 0xe8f6ff, 0.25)), 0x4f8fb8, 121, 10, 5);
/** Snow trodden and in shade: white only where a light falls on it. */
const snowOf = pickOf(SNOW.map((c) => mix(c, 0x8fb2d6, 0.42)), 122, 0.02);
const iceOf = pickOf(ICE, 123, 0.04);
const hide = pickOf([0x7a5a40, 0x6a4c34, 0x8a6a4c], 124, 0.05);

const FROST = {
  cloth: 0x2a4f86,
  pole: 0xd8cdb0,
  mood: { fog: 0x21406a, bg: 0x0c1a34, near: 38, far: 130, sky: 0xbfe0ff, ground: 0x6aa0cc, hemi: 1.3, sun: 0xd4e8ff, sunI: 1.7, dir: [0.4, 0.8, -0.44] },
  dome: { top: 0x081430, low: 0x2a5a8a, stars: 1, aurora: 1 },
  // Snow gives back nearly all the light it gets: a full lamp there is only a white glare.
  fire: 'ember', fireHex: 0xffb060, lightHex: 0x38240f,
  wall: (x, y, d) => (y > 10 + Math.sin(x * 0.4) ? snowOf(x, y, d) : iceBrick(x, y, d)),
  trim: snowOf,
  seat: (x, y, d, tier, edge) => (edge ? iceOf(x, y, d) : tier >= 0 && hash2(x >> 3, tier, 5) > 0.45 ? hide(x, y, d) : snowOf(x, y, d)),
  back(x, y, d) {
    const h = y - 24;
    if (h < 1) return snowOf(x, y, d);
    const n = Math.floor(x / 7);
    return (hash3(x, y, d, 126) > 0.86 ? shade(iceOf(x, y, d), 1.12) : shade(ICE[Math.floor(hash2(n, 0, 6) * 5)], 0.86 + (((x % 7) + 7) % 7) * 0.05));
  },
  // A palisade of ice, every stake its own height and point.
  backTop(x) {
    const n = Math.floor(x / 7);
    const u = Math.abs((((x % 7) + 7) % 7) - 3);
    return 13 + Math.round(hash2(n, 1, 7) * 9) - u * 2;
  },
  dress(M, kind, G) {
    // Icicles off the coping.
    for (let x = 0; x < M.sx; x++) {
      if (!M.has(x, 12, G.OUT - 1) || hash2(x, 3, 8) < 0.45) continue;
      for (let k = 0; k < 1 + hash2(x, 4, 8) * 4; k++) if (!M.has(x, 11 - k, G.OUT - 1)) M.set(x, 11 - k, G.OUT - 1, 0xd8f4ff);
    }
    void kind;
  },
  post: frostLamp,
  deck: [0xb4cbe2, 0x6f98b8],
  towerTop: 56,
  tower() {
    const M = new VoxelModel(21, 60, 21);
    const c = 10.5;
    for (const [dx, dz, h, r] of [[0, 0, 58, 6.5], [-5, 3, 40, 4], [5, 2, 45, 4.2], [0, -5, 36, 4], [3, 6, 30, 3.5], [-4, -4, 48, 3.6]]) {
      for (let y = 0; y < h; y++) {
        const t = y / h;
        const rr = t < 0.7 ? r * (1 - t * 0.2) : r * 0.86 * (1 - (t - 0.7) / 0.3);
        for (let z = 0; z < 21; z++) for (let x = 0; x < 21; x++) {
          const ax = x + 0.5 - c - dx * (0.6 + t * 0.7);
          const az = z + 0.5 - c - dz * (0.6 + t * 0.7);
          if (Math.max(Math.abs(ax), Math.abs(ax) * 0.5 + Math.abs(az) * 0.87) > Math.max(0.5, rr)) continue;
          const f = Math.floor(((Math.atan2(az, ax) + Math.PI) / TAU) * 6) % 6;
          M.set(x, y, z, jitter(mix(ICE[4], 0xe6f8ff, [0.1, 0.45, 0.9, 0.7, 0.3, 0][f] * 0.8 + t * 0.2), 0.04, hash3(x, y, z, 9)));
        }
      }
    }
    M.box(4, 0, 4, 17, 25, 17, snowOf);
    return M;
  },
  crowd: {
    full: 0.74,
    looks: [
      [0x7a5a40, 0xe8b890, 0x9a7a58, 0xe8e0d0, 'hood'], [0xd8dee6, 0xd89a70, 0xf2f6fa, 0x4a6a9a, 'hood'], [0x3a5a8a, 0xe0a880, 0xd8b070, null],
      [0x8a3a30, 0xc8885c, 0x6a4c34, 0xe8e0d0, 'brim'], [0x4a6a5a, 0xf0c0a0, 0xc06a30, 0xe8e0d0], [0x5a5f6e, 0xd8a078, 0x9aa4b4, 0x2a5aa4, 'helm'],
    ],
  },
  motes: { color: 0xbfeaff, n: 60, rise: 5, size: 0.06, speed: 0.05 },
  lampK: 0.1,
  haloK: 0.16,
  snow: true,
  floor: floors.frostfang,
};

/* ---------------------------------------------------- the Verdant Ruins ---------------------------------------------------- */

const ruinBrick = masonry(MOSSROCK, 0x47523d, 131, 9, 5);
const ruin = pickOf(MOSSROCK, 132, 0.05);
const LEAVES = [0x2f7f3a, 0x378a40, 0x459644, 0x2a7236];
const leafy = pickOf(LEAVES, 133, 0.04);
const jade = pickOf([0x3fae94, 0x358f7c, 0x56c8ac], 134, 0.05);

const VERDANT = {
  cloth: 0x2f7a4a,
  pole: 0x6b4c30,
  mood: { fog: 0x9fc4a0, bg: 0x86c4c0, near: 36, far: 125, sky: 0xe4f2e4, ground: 0x7a9458, hemi: 1.35, sun: 0xfff2b8, sunI: 2.2, dir: [0.5, 0.78, -0.36] },
  dome: { top: 0x4aa4c8, low: 0xdcf0c8, clouds: 0xf8fff0, cloud: 0.6 },
  fire: 'ember', fireHex: 0xffb04a,
  wall: ruinBrick,
  trim: (x, y, z) => (fbm(x * 0.16 + y, z * 0.2, 135, 2) > 0.56 ? leafy(x, y, z) : ruin(x >> 1, y >> 1, z >> 1)),
  seat: (x, y, d, tier, edge) => (fbm(x * 0.11 + tier * 5, d * 0.16, 136, 2) > 0.57 ? leafy(x, y, d) : edge ? shade(ruin(x >> 2, y, d), 1.14) : ruin(x >> 2, y, d >> 1)),
  back(x, y, d) {
    const h = y - 24;
    const u = ((x % 13) + 13) % 13 - 6;
    if (h >= 2 && h < 12 && Math.abs(u) <= (h > 8 ? 4 - (h - 8) : 4)) return d < 38 ? null : h < 5 && hash2(x, h, 9) > 0.4 ? leafy(x, y, d) : null;
    if (h === 13) return jade(x, y, d);
    return ruinBrick(x, y, d);
  },
  backTop: (x, d, kind) => 9 + Math.round(fbm(x * 0.1 + kind.length * 3.7, 2.5, 137, 3) * 20 + hash2(x >> 1, d, 138) * 2),
  dress(M, kind, G) {
    mossify(M, 41 + kind.length, 0.2, 0.05, 1);
    vines(M, 43 + kind.length, 16, 6, 18, 6, (x, y, z) => z >= G.LAST + G.OUT || z < G.OUT + 3);
    // Creeper down the podium, thick in places, with a flower here and there.
    for (let x = 0; x < M.sx; x++) for (let y = 2; y < 14; y++) {
      const grow = fbm(x * 0.13 + kind.length, 1, 139, 2) * 17 - 1.5;
      if (13 - y > grow || !M.has(x, y, G.OUT) || hash3(x, y, 1, 140) > 0.82) continue;
      if (!M.has(x, y, G.OUT - 1)) M.set(x, y, G.OUT - 1, hash3(x, y, 2, 140) > 0.96 ? [0xff7ab0, 0xffd24a, 0xffffff][x % 3] : leafy(x, y, 1));
    }
  },
  post: verdantLamp,
  deck: [0x98a388, 0x46582f],
  towerTop: 48,
  tower() {
    const M = new VoxelModel(19, 54, 19);
    for (let y = 0; y < 46; y++) for (let z = 1; z < 18; z++) for (let x = 1; x < 18; x++) {
      if (y > 34 && hash2(x >> 2, z >> 2, 141) * 14 + 34 < y) continue;
      if (x > 2 && x < 16 && z > 2 && z < 16 && y < 45) continue;
      M.set(x, y, z, y % 14 === 0 ? jade(x, y, z) : ruinBrick(x, y, z));
    }
    // A face on every side.
    for (const s of [0, 17]) {
      for (const [a, b, w, h] of [[4, 27, 3, 3], [12, 27, 3, 3]]) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { M.set(a + i, b + j, s ? 18 : 0, j === 1 && i === 1 ? 0xffc24a : 0x23301f, j === 1 && i === 1); M.set(s ? 18 : 0, b + j, a + i, j === 1 && i === 1 ? 0xffc24a : 0x23301f, j === 1 && i === 1); }
      for (let i = 5; i < 14; i++) { M.set(i, 20 + (i % 2), s ? 18 : 0, 0x23301f); M.set(s ? 18 : 0, 20 + (i % 2), i, 0x23301f); }
    }
    mossify(M, 53, 0.7, 0.14);
    vines(M, 54, 14, 10, 26, 8);
    return M;
  },
  crowd: {
    full: 0.4,
    looks: [
      [0x3a8a4a, 0x8a5a34, 0xd8a83a, 0xe8dcc0, 'brim'], [0xb87a30, 0xa87048, 0x2f7a4a, null, 'hood'], [0x7a4a9a, 0xc08a60, 0x2a1a14, 0xffc24a],
      [0xe0d8b8, 0x6a4228, 0x1c1410, 0xc8503a], [0x2f8f8a, 0xb07a50, 0xe0b040, 0xf0e8d0, 'helm'],
    ],
  },
  motes: { color: 0xd8ff8a, n: 120, rise: 3.4, size: 0.1, speed: 0.07 },
  shafts: 0xfff0b0,
  floor: floors.verdant,
};

/* ---------------------------------------------------- Gravehollow ---------------------------------------------------- */

const cryptBrick = masonry(SLATE, 0x211f2b, 151, 9, 5);
const slate = pickOf(SLATE, 152, 0.05);
const ghost = (x, y) => (y % 5 < 2 ? 0x2f9a74 : 0x6affc4);

const GRAVE = {
  cloth: 0x4a2a6a,
  pole: 0x2a2834,
  mood: { fog: 0x1c2436, bg: 0x0c101c, near: 32, far: 112, sky: 0xc4cff4, ground: 0x4f7a78, hemi: 1.45, sun: 0xc8d8ff, sunI: 1.55, dir: [-0.44, 0.8, -0.38] },
  dome: { top: 0x070914, low: 0x27344e, stars: 1, moon: 1, clouds: 0x1a2236, cloud: 0.6 },
  fire: 'grave', fireHex: 0x5affb0,
  wall: cryptBrick,
  trim: (x, y, z) => shade(slate(x, y, z), 1.28),
  seat: bench(slate, (x, y, z) => shade(slate(x, y, z), 1.35), [0x3c2a58, 0x2a4440], 154),
  back(x, y, d) {
    const h = y - 24;
    const u = ((x % 15) + 15) % 15 - 7;
    // Tall pointed windows with a cold light behind them.
    const half = h < 9 ? 3 : 3 - (h - 9) * 0.7;
    if (h >= 2 && h < 14 && Math.abs(u) <= half) {
      if (d < 35) return null;
      if (d === 35) return u === 0 || h === 6 || h === 10 ? 0x17151e : null;
      if (d === 36) return { glow: ghost(u + 8, h) };
    }
    if (h >= 1 && h < 15 && Math.abs(u) <= half + 1.2) return shade(slate(x, y, d), 1.35);
    if (h > 17) return Math.abs(u) === 7 || (h < 20 && x % 2 === 0) ? shade(slate(x, y, d), 0.8) : null;
    if (h === 16 || h === 17) return shade(slate(x, y, d), 1.2);
    return cryptBrick(x, y, d);
  },
  backTop: () => 24,
  post: graveLamp,
  deck: [0x6f6b82, 0x211f29],
  towerTop: 66,
  tower() {
    const M = new VoxelModel(19, 72, 19);
    M.box(2, 0, 2, 17, 46, 17, cryptBrick);
    for (const x of [1, 15]) for (const z of [1, 15]) {
      M.box(x, 0, z, x + 3, 48, z + 3, (a, y, e) => shade(slate(a, y, e), 1.1));
      cone(M, x + 1.5, z + 1.5, 48, 7, 1.8, 0.4, (a, y, e) => shade(slate(a, y, e), 1.25));
    }
    for (const s of [1, 17]) for (let y = 28; y < 42; y++) for (let k = -2; k <= 2; k++) {
      if (y > 38 && Math.abs(k) > 41 - y) continue;
      M.set(9 + k, y, s, k === 0 || y === 34 ? 0x17151e : ghost(k + 4, y), !(k === 0 || y === 34));
      M.set(s, y, 9 + k, k === 0 || y === 34 ? 0x17151e : ghost(k + 4, y), !(k === 0 || y === 34));
    }
    for (let k = 0; k < 20; k++) {
      const h = 7.4 * (1 - k / 20);
      M.box(Math.round(9.5 - h), 46 + k, Math.round(9.5 - h), Math.round(9.5 + h), 47 + k, Math.round(9.5 + h), (x, y, z) => (y % 3 === 0 ? 0x2c2a3a : shade(slate(x, y, z), 0.8)));
    }
    M.box(9, 66, 9, 10, 70, 10, iron);
    return M;
  },
  crowd: { full: 0.62, ghosts: true, looks: [[0x1c6a58, 0x9af0d0], [0x2a5a7a, 0xa8dcf0], [0x4a4a86, 0xc0c4f4], [0x2f7a4a, 0xc0f4b8]] },
  motes: { color: 0x5affb4, n: 90, rise: 4.4, size: 0.1, speed: 0.06 },
  lampK: 1.2,
  mist: { from: 0x7f9ab0, to: 0x9ad8c0, k: 0.34 },
  floor: floors.gravehollow,
};

export const THEMES = { grand: GRAND, crucible: CRUCIBLE, frostfang: FROST, verdant: VERDANT, gravehollow: GRAVE };
