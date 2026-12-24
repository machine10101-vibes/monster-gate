import { VoxelModel, fbm, hash2, hash3, jitter, mix, shade } from '../../engine/voxel.js';
import { cone, cyl, masonry, ringV } from '../keepKit.js';
import { FANG, ironAt, lavaAt } from '../demonFortress.js';
import { goldAt, MARBLE } from '../holyCastle.js';
import { mossify, vines } from '../jungleModels.js';
import { BASALT, ICE, MOSSROCK, SANDSTONE, SLATE, SNOW } from './pieces.js';

/**
 * What makes each coliseum itself: its stone, its towers, its crowd, the light it stands in and the floor under foot.
 * Layouts are in src/data/arenas.js, the stands are raised by src/world/arenas/shell.js and what stands on the sand is
 * carved in src/world/arenas/pieces.js.
 */

const TAU = Math.PI * 2;
const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const blend = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dim = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const pickOf = (pal, seed, k = 0.04) => (x, y, z) => jitter(pal[Math.floor(hash3(x, y, z, seed) * pal.length)], k, hash3(x, y, z, seed + 1));
/** True on one of `n` rays round a circle, `wide` metres across at distance d. */
const rayAt = (a, d, n, wide, turn = 0) => {
  const t = ((a / TAU) * n + turn + n * 2) % 1;
  return (Math.min(t, 1 - t) * d * TAU) / n < wide / 2;
};
const ringAt = (d, at, wide) => Math.abs(d - at) < wide / 2;
/** Nearest edge between scattered plates `size` metres across, and the plate's number. */
function plates(x, z, size, seed) {
  const px = x / size;
  const pz = z / size;
  const ix = Math.floor(px);
  const iz = Math.floor(pz);
  let a = 9;
  let b = 9;
  let id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ix + i + 0.15 + 0.7 * hash2(ix + i, iz + j, seed);
    const cz = iz + j + 0.15 + 0.7 * hash2(ix + i, iz + j, seed + 1);
    const d = Math.hypot(px - cx, pz - cz);
    if (d < a) { b = a; a = d; id = hash2(ix + i, iz + j, seed + 2); } else if (d < b) b = d;
  }
  return [(b - a) * size, id];
}

const CRIMSON = rgb(0xb5342a);
const AZURE = rgb(0x2f66c4);
const teamOf = (z) => (z > 0 ? CRIMSON : AZURE);

/** A lamp post on the podium: the bowl's fire is lit by the builder. */
function post(stone, trim, top = 18) {
  return () => {
    const M = new VoxelModel(9, top + 4, 9);
    M.box(1, 0, 1, 8, top - 3, 8, stone);
    M.box(0, 0, 0, 9, 3, 9, (x, y, z) => shade(stone(x, y, z), 0.85));
    M.box(0, top - 3, 0, 9, top - 1, 9, trim);
    cone(M, 4.5, 4.5, top - 1, 3, 2, 4.4, (x, y, z) => ironAt(x, y, z, 1));
    ringV(M, 4.5, 4.5, top + 2, top + 3, 3.2, 4.4, trim);
    return M;
  };
}
export const POST_TOP = 20.5;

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
  seat: (x, y, d, tier, edge) => (edge ? marble(x, y, d) : shade(sandstone(x, y >> 1, d), tier % 2 ? 0.92 : 1)),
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
  post: post(sandBrick, gilt),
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
  crowd: { full: 0.82, looks: [[0xc23b30, 0xe0a878, 0x4a3020, 0xe8c050], [0x2f66c4, 0xc98d5e, null, 0xf0e6c8], [0xe8dcc0, 0xe8b88a, 0x8a5a30, 0xb8332a], [0x5a9a4a, 0x9a6a44, 0x2a2018, null], [0xd89a30, 0xdca27a, 0xf0ead8, null]] },
  motes: { color: 0xffe2a0, n: 70, rise: 3, size: 0.07, speed: 0.06 },
  floor({ x, z, d, a, stand, px, pz }) {
    const ripple = Math.sin(d * 5.2 + fbm(x * 0.5, z * 0.5, 5, 3) * 9);
    const patch = fbm(x * 0.22 + 9, z * 0.22, 6, 3);
    let c = blend(rgb(0xe0b870), rgb(0xc4934e), patch * 1.3 - 0.2);
    c = dim(c, 0.98 + ripple * 0.035);
    // Boots and wheels have been over it.
    if (fbm(x * 0.9, z * 0.9, 8, 3) > 0.62) c = dim(c, 0.9);
    if (hash2(px, pz, 3) > 0.985) c = hash2(px, pz, 4) > 0.5 ? rgb(0xf6e2b2) : rgb(0xa27c46);
    if (d < 5.1) {
      // The Champion stands on a sun of marble and gold.
      const tile = blend(rgb(0xefe9da), rgb(0xd9d1bf), hash2(Math.floor(x * 2), Math.floor(z * 2), 9));
      c = tile;
      if (rayAt(a, d, 12, 1.55 * (1 - (d - 1.9) / 2.7)) && d < 4.6) c = rayAt(a, d, 12, 0.16) ? rgb(0xf8dc86) : rgb(0xd6a53e);
      else if (rayAt(a, d, 12, 0.7 * (1 - (d - 1.9) / 2.7), 0.5) && d < 4.6) c = teamOf(z);
      if (ringAt(d, 4.78, 0.28)) c = rgb(0xc4933a);
      if (ringAt(d, 5.0, 0.16)) c = rgb(0x8a6a34);
      if ((Math.floor(px) % 8 === 0 || Math.floor(pz) % 8 === 0) && d < 4.6) c = dim(c, 0.9);
    } else if (ringAt(d, 12.6, 0.62)) {
      const k = ((a / TAU) * 96 + 96) % 1;
      c = k < 0.06 ? rgb(0x9a7a44) : ringAt(d, 12.6, 0.36) ? (Math.floor((a / TAU) * 96 + 96) % 2 ? rgb(0xe9dfc8) : rgb(0xbfa06a)) : rgb(0xcdb68a);
      if (fbm(x, z, 12, 2) > 0.62) c = blend(c, rgb(0xd8b878), 0.7);
    }
    return paving({ x, z, d, a, c, px, pz, slab: 0xd9c496, joint: 0x9a7d4e, stand });
  },
};

/** What every floor has: the walk of slabs under the wall, and each team's colours laid before its own gate. */
function paving({ x, z, d, a, c, e, px, pz, slab, joint, over }) {
  const s = rgb(slab);
  if (d > 17.9) {
    const n = 60;
    const k = ((a / TAU) * n + n) % 1;
    const row = d > 18.8 ? 1 : 0;
    const j = Math.min(k, 1 - k) * d * (TAU / n) < 0.07 || ringAt(d, 18.8, 0.13) || d < 18.04;
    c = j ? rgb(joint) : dim(s, 0.86 + hash2(Math.floor((a / TAU) * n + n), row, 14) * 0.24);
    e = null;
  }
  const off = Math.abs(x);
  const far = Math.abs(z);
  // The way in from the gate, and the mark each team is called to.
  if (far > 15 && off < 1.9 && d < 19.8) {
    const t = teamOf(z);
    c = off > 1.62 ? rgb(0xe0b04a) : off > 1.45 ? dim(t, 0.6) : (Math.floor(far * 2) % 2 ? dim(t, 1.02) : dim(t, 0.9));
    const chev = Math.abs((far - 15) % 1.6 - 0.35 - off * 0.45) < 0.14;
    if (chev && off < 1.2) c = rgb(0xf4e2b0);
    e = null;
  } else if (ringAt(d, 14.9, 0.42) && far > 12.2) {
    c = ringAt(d, 14.9, 0.18) ? teamOf(z) : rgb(0xd9a93e);
    e = null;
  }
  if (over) c = over(c);
  return { c, e, px, pz };
}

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
  wall(x, y, d) {
    // Fire running down inside the wall shows at its joints.
    const vein = Math.abs(fbm(x * 0.09, y * 0.14, 21, 3) - 0.5) < 0.016;
    if (d < 1 && vein && y > 1 && y < 11) return { glow: lavaAt(x, y, d, 2) };
    return blackBrick(x, y, d);
  },
  trim: iron,
  seat: (x, y, d, tier, edge) => (edge ? iron(x, y, d) : shade(basalt(x >> 1, y, d >> 1), tier % 2 ? 1.05 : 1.25)),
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
  post: post(blackBrick, iron),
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
  crowd: { full: 0.68, looks: [[0x3a2a2c, 0xb87850, 0x1e1a1e, 0xd06a1e], [0x6b2418, 0x8a5434, 0x2c2226, 0xe8a040], [0x4a4a54, 0xc08a60, 0x6a6e78, null], [0x8a4a1e, 0x7a4a2e, null, 0x2a1e1a]] },
  motes: { color: 0xff8a2a, n: 190, rise: 9, size: 0.08, speed: 0.1 },
  floor({ x, z, d, a, stand, px, pz, pit }) {
    const [edge, id] = plates(x, z, 1.5, 41);
    let c = blend(rgb(0x4a444c), rgb(0x2e2b32), id);
    c = dim(c, 0.92 + fbm(x * 1.4, z * 1.4, 42, 2) * 0.22);
    let e = null;
    // Cracks: cold far out, and lit from below nearer the ring of fire.
    const heat = Math.max(0, 1 - Math.abs(pit) / 2.4) + Math.max(0, fbm(x * 0.2, z * 0.2, 43, 2) - 0.6) * 5;
    if (edge < 0.11) {
      c = rgb(0x121014);
      if (heat > 0.25) { const k = Math.min(1, heat); e = blend(rgb(0x3a0a02), rgb(0xe85a0c), k * (0.6 + hash2(px, pz, 44) * 0.4)); c = rgb(0x1c0c08); }
    } else if (edge < 0.22) c = dim(c, 1.2);
    // The lip of the lava: iron plates, riveted, in warning black and gold.
    if (pit < 0.62) {
      e = null;
      const n = Math.floor((a / TAU) * 120 + 240);
      c = pit < 0.2 ? rgb(0x1c1a1e) : pit > 0.52 ? rgb(0x2a272c) : (Math.floor((a / TAU) * 72 + 144 + d * 1.2) % 2 ? rgb(0xc08a2a) : rgb(0x3a3438));
      if (pit > 0.3 && pit < 0.44 && n % 5 === 0) c = rgb(0x8f929c);
      if (pit < 0.12) e = [90, 26, 6];
    } else if (d > 5 && d < 8.3) {
      // The bridges: grating over the glow.
      const gx = ((px % 4) + 4) % 4 === 0;
      const gz = ((pz % 4) + 4) % 4 === 0;
      c = gx || gz ? rgb(0x6d6a74) : rgb(0x241a1a);
      if (!gx && !gz) e = [96, 24, 4];
    }
    if (d < 4.9) {
      // The master smith's own floor: iron, with the rune of the forge let into it in gold.
      c = blend(rgb(0x55525c), rgb(0x3d3a42), hash2(Math.floor(d * 1.2), Math.floor((a / TAU) * 16 + 16), 45));
      e = null;
      if (ringAt(d, 4.6, 0.14) || ringAt(d, 3.1, 0.1) || rayAt(a, d, 16, 0.07)) c = rgb(0x1e1c20);
      const w = Math.abs(((a / TAU) * 6 + 6.5) % 1 - 0.5);
      if (d > 3.2 && d < 4.45 && w < 0.08 + (d - 3.2) * 0.12 && w > (d - 3.2) * 0.1) { c = rgb(0xe08a24); e = [150, 60, 8]; }
      if (ringAt(d, 2.5, 0.2)) { c = rgb(0xe8922a); e = [170, 66, 8]; }
    }
    return paving({ x, z, d, a, c, e, px, pz, slab: 0x4d4850, joint: 0x141216, stand });
  },
};

/* ---------------------------------------------------- Frostfang Rink ---------------------------------------------------- */

const iceBrick = masonry(ICE.map((c) => mix(c, 0xe8f6ff, 0.25)), 0x4f8fb8, 121, 10, 5);
const snowOf = pickOf(SNOW, 122, 0.02);
const iceOf = pickOf(ICE, 123, 0.04);
const hide = pickOf([0x7a5a40, 0x6a4c34, 0x8a6a4c], 124, 0.05);
const tusk = pickOf(FANG, 125, 0.04);

const FROST = {
  cloth: 0x2a4f86,
  pole: 0xd8cdb0,
  mood: { fog: 0x21406a, bg: 0x0c1a34, near: 38, far: 130, sky: 0xbfe0ff, ground: 0x6aa0cc, hemi: 1.3, sun: 0xd4e8ff, sunI: 1.7, dir: [0.4, 0.8, -0.44] },
  dome: { top: 0x081430, low: 0x2a5a8a, stars: 1, aurora: 1 },
  // Snow gives back nearly all the light it gets: a full lamp there is only a white glare.
  fire: 'ember', fireHex: 0xffb060, lightHex: 0x6b4522,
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
  post: () => {
    const M = post(iceBrick, snowOf)();
    M.box(0, 15, 0, 9, 18, 9, snowOf);
    return M;
  },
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
  crowd: { full: 0.74, looks: [[0x7a5a40, 0xe8b890, 0x9a7a58, 0xe8e0d0], [0xd8dee6, 0xd89a70, 0xf2f6fa, 0x4a6a9a], [0x4a5a78, 0xe0a880, 0xd8d0c0, null], [0x8a3a30, 0xc8885c, 0x6a4c34, 0xe8e0d0]] },
  motes: { color: 0xbfeaff, n: 60, rise: 5, size: 0.06, speed: 0.05 },
  lampK: 0.3,
  snow: true,
  floor({ x, z, d, a, stand, px, pz, pit }) {
    const deep = fbm(x * 0.12 + 3, z * 0.12, 51, 3);
    let c = blend(rgb(0x3f86bc), rgb(0x9ad2ee), deep * 1.6 - 0.32);
    // Sheets of old ice, and the white breaks between them.
    const [edge, id] = plates(x + fbm(x * 0.3, z * 0.3, 52, 2) * 2, z, 5.2, 53);
    c = dim(c, 0.95 + id * 0.1);
    if (edge < 0.1) c = rgb(0xf4fcff);
    else if (edge < 0.3) c = blend(c, rgb(0xe4f6ff), 0.5);
    const hair = Math.abs(fbm(x * 0.55, z * 0.55, 54, 3) - 0.5);
    if (hair < 0.012) c = blend(c, rgb(0xffffff), 0.6);
    // Air caught in it, and the cut of skates.
    if (hash2(px >> 1, pz >> 1, 55) > 0.984) c = blend(c, rgb(0xffffff), 0.55);
    if (Math.abs(Math.sin(x * 1.1 + z * 0.4 + fbm(x * 0.2, z * 0.2, 56, 2) * 12)) < 0.02) c = blend(c, rgb(0xe8f8ff), 0.5);
    // The rink's painted rings, a wolf's claws raked across the middle one.
    if (ringAt(d, 4.6, 0.3) || ringAt(d, 5.05, 0.12)) c = rgb(0x1f4f96);
    if (ringAt(d, 12.6, 0.24)) c = Math.floor((a / TAU) * 72 + 72) % 2 ? rgb(0x1f4f96) : c;
    if (d < 4.4 && d > 2.2 && rayAt(a, d, 6, 0.75 * (1 - Math.abs(d - 3.2) / 1.2))) c = rgb(0x2a66b4);
    if (Math.abs(z) < 0.16 && d > 5.2 && d < 17.8) c = rgb(0xb83a34);
    if (pit < 0.55) c = pit < 0.16 ? rgb(0xffffff) : blend(rgb(0xe8f8ff), c, pit * 1.2);
    // Snow blown up against whatever stands here and all round the wall.
    const drift = Math.max(1 - stand / 0.95, (d - 16.4) / 1.7) + (fbm(x * 0.7, z * 0.7, 57, 3) - 0.5) * 1.1;
    const snowy = (k) => dim(blend(rgb(0xf6fbff), rgb(0xd6e6f4), fbm(x * 1.6, z * 1.6, 58, 2)), k);
    if (drift > 0.32) c = snowy(1);
    else if (drift > 0.22) c = snowy(0.88);
    return paving({ x, z, d, a, c, px, pz, slab: 0xd4e8f6, joint: 0x8fb8d4, stand, over: (q) => (d > 17.4 && drift > 0.62 ? snowy(1) : q) });
  },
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
  post: () => {
    const M = post(ruinBrick, jade)();
    mossify(M, 51, 0.35, 0.1);
    vines(M, 52, 5, 4, 10, 3);
    return M;
  },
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
  crowd: { full: 0.34, looks: [[0x3a8a4a, 0x8a5a34, 0xd8a83a, 0xe8dcc0], [0xb87a30, 0xa87048, 0x2f7a4a, null], [0x7a4a9a, 0xc08a60, 0xe8dcc0, 0xffc24a]] },
  motes: { color: 0xd8ff8a, n: 120, rise: 3.4, size: 0.1, speed: 0.07 },
  shafts: 0xfff0b0,
  floor({ x, z, d, a, stand, px, pz, pit }) {
    const wild = fbm(x * 0.28 + 4, z * 0.28, 61, 3);
    const [edge, id] = plates(x, z, 1.25, 62);
    const grass = dim(blend(rgb(0x3f7f34), rgb(0x79ad48), fbm(x * 1.3, z * 1.3, 63, 2)), 0.88 + hash2(px, pz, 64) * 0.26);
    let c = blend(rgb(0x8f9a80), rgb(0x747f6a), id);
    c = dim(c, 0.92 + fbm(x * 2.2, z * 2.2, 65, 2) * 0.18);
    if (edge < 0.13) c = hash2(px >> 1, pz >> 1, 66) > 0.35 ? grass : rgb(0x4c4a34);
    else if (hash2(Math.floor(x * 1.5), Math.floor(z * 1.5), 67) > 0.8 && hash2(px, pz, 68) > 0.5) c = blend(c, rgb(0x5d8a3e), 0.7);
    // What is left of a floor of jade and gold.
    if (d < 6.2 && d > 1.4) {
      const broken = fbm(x * 0.7, z * 0.7, 69, 2) < 0.42;
      if (!broken) {
        if (ringAt(d, 5.9, 0.34)) c = Math.floor((a / TAU) * 60 + 60) % 2 ? rgb(0x2f8f7c) : rgb(0xc9a24a);
        else if (ringAt(d, 4.1, 0.24)) c = rgb(0xc9a24a);
        else if (d > 4.2 && d < 5.7) {
          const k = ((a / TAU) * 12 + 12) % 1;
          const v = (d - 4.2) / 1.5;
          c = Math.abs(k - 0.5) < 0.34 * Math.sin(v * Math.PI) ? (Math.abs(k - 0.5) < 0.12 * Math.sin(v * Math.PI) ? rgb(0xe4c46a) : rgb(0x49b89c)) : rgb(0x5a6a5c);
        } else if (d < 4) c = rayAt(a, d, 8, 0.5) ? rgb(0x3fa48c) : rgb(0x82907a);
        c = dim(c, 0.92 + hash2(px, pz, 70) * 0.12);
      }
    }
    // The jungle floor takes it all back in patches, and always round the feet of things.
    const green = wild + Math.max(0, 0.32 - stand * 0.3) + Math.max(0, (d - 16.4) * 0.12);
    if (green > 0.62) c = grass;
    else if (green > 0.585) c = dim(grass, 0.72);
    if (green > 0.62 && hash2(px >> 1, pz >> 1, 71) > 0.985) c = [[250, 216, 90], [255, 255, 255], [240, 120, 170]][Math.floor(hash2(px >> 1, pz >> 1, 72) * 3)];
    if (pit < 0.7) c = pit < 0.34 ? dim(rgb(0xa8b29a), 0.8 + hash2(Math.floor((a * d) / 0.5), 1, 73) * 0.3) : pit < 0.46 ? rgb(0x4c5a3c) : c;
    return paving({ x, z, d, a, c, px, pz, slab: 0x8f9a80, joint: 0x46582f, stand, over: (q) => (green > 0.72 ? grass : q) });
  },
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
  wall(x, y, d) {
    // Niches with somebody in them.
    const u = ((x % 12) + 12) % 12 - 6;
    if (d < 1 && y > 3 && y < 10 && Math.abs(u) < 3) return null;
    if (d === 1 && y > 3 && y < 10 && Math.abs(u) < 3) {
      if (y >= 5 && y < 8 && Math.abs(u) < 2) return y === 6 && Math.abs(u) === 1 ? 0x120f18 : FANG[(x + y) % 3];
      return 0x17151e;
    }
    return cryptBrick(x, y, d);
  },
  trim: (x, y, z) => shade(slate(x, y, z), 1.28),
  seat: (x, y, d, tier, edge) => (edge ? shade(slate(x, y, d), 1.35) : shade(slate(x >> 1, y, d >> 1), tier % 2 ? 0.95 : 1.1)),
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
  post: post(cryptBrick, (x, y, z) => shade(slate(x, y, z), 1.3)),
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
  crowd: { full: 0.7, ghosts: true, looks: [[0x1f8a68, 0x4fc49c, null, null], [0x1c7a80, 0x58c0b8, 0x1f8a68, null], [0x35589a, 0x7a9ccc, null, 0x4fc49c]] },
  motes: { color: 0x5affb4, n: 90, rise: 4.4, size: 0.1, speed: 0.06 },
  lampK: 1.2,
  mist: { from: 0x7f9ab0, to: 0x9ad8c0, k: 0.34 },
  floor({ x, z, d, a, stand, px, pz, pit }) {
    const wild = fbm(x * 0.25 + 7, z * 0.25, 81, 3);
    const turf = dim(blend(rgb(0x3f4a44), rgb(0x5c6a54), fbm(x * 1.2, z * 1.2, 82, 2)), 0.86 + hash2(px, pz, 83) * 0.28);
    let c = turf;
    if (hash2(px, pz, 84) > 0.972) c = rgb(0x7c8468);
    if (hash2(px >> 1, pz >> 1, 85) > 0.986) c = [[122, 84, 48], [150, 104, 52], [98, 60, 44]][Math.floor(hash2(px >> 1, pz >> 1, 86) * 3)];
    // The cobbled way from gate to gate, round the reaper and across.
    const lane = Math.min(Math.abs(x) - 1.7, Math.abs(z) - 1.2, Math.abs(d - 4.2) - 1.5, Math.abs(d - 12.6) - 0.9) + (wild - 0.5) * 1.3;
    let e = null;
    if (lane < 0) {
      const [edge, id] = plates(x, z, 0.72, 87);
      c = edge < 0.09 ? rgb(0x26252f) : dim(blend(rgb(0x6c6a7e), rgb(0x524f62), id), 0.95 + hash2(px, pz, 88) * 0.12);
      if (edge > 0.09 && edge < 0.2) c = dim(c, 1.12);
    } else if (lane < 0.16) c = dim(c, 0.72);
    // A clock of bone let into the ground under Death's feet, its hours burning.
    if (d < 5.5) {
      if (ringAt(d, 5.2, 0.24) || ringAt(d, 3.7, 0.14)) c = rgb(0xc4bba4);
      else if (d > 3.8 && d < 5.05) {
        c = blend(rgb(0x35323f), rgb(0x2a2834), hash2(Math.floor((a / TAU) * 24 + 24), 1, 89));
        const hour = ((a / TAU) * 12 + 12.5) % 1 - 0.5;
        if (Math.abs(hour) * d * (TAU / 12) < (Math.floor((a / TAU) * 12 + 12.5) % 3 === 0 ? 0.2 : 0.1) && d > 4 && d < 4.85) { c = rgb(0x6affc4); e = [40, 190, 130]; }
      } else if (d < 3.6 && (rayAt(a, d, 5, 0.12) || Math.abs(d * Math.cos((((a / TAU) * 5 + 5) % 1 - 0.5) * (TAU / 5)) - 2.4) < 0.07)) { c = rgb(0x4ad8a0); e = [24, 130, 90]; }
      else c = d < 3.6 ? dim(rgb(0x3b3848), 0.9 + hash2(px, pz, 90) * 0.2) : c;
    }
    if (pit < 0.6) c = pit < 0.42 ? dim(rgb(0x5a4636), 0.8 + hash2(px, pz, 91) * 0.4) : rgb(0x3a3028);
    else if (stand < 0.5 && d < 17) c = blend(c, rgb(0x3c3730), 0.5);
    return paving({ x, z, d, a, c, e, px, pz, slab: 0x666278, joint: 0x24222e, stand });
  },
};

export const THEMES = { grand: GRAND, crucible: CRUCIBLE, frostfang: FROST, verdant: VERDANT, gravehollow: GRAVE };
