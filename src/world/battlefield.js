import * as THREE from 'three';
import { keepPainted } from '../engine/graphicsLoss.js';
import { RNG, VoxelModel, fbm, hash2, hash3, jitter, mix, shade, valueNoise } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { fireField, haloField, moteField, poolSheet, smokeField } from './denCraft.js';
import { cone, cyl, masonry, ringV } from './keepKit.js';
import { partsOf, V } from './arenas/pieces.js';
import { skyDome } from './arenas/arena.js';
import { CAMPS, COMPANIES, FIELD, FIELD_CENTRE, FIELD_HALF, FIELD_SPAN, MOAT, STANDARD_REACH, WAYS, WAY_NODES, WORKS, fieldGround, fieldRise } from '../data/battlefield.js';

/**
 * Glassfall Vale as a hunter sees it (src/data/battlefield.js has the lie of it, server/pvpField.js the battle): the
 * highland ground with its crag, its dig and its moat, the five works and the two camps, the standards whose cloth
 * shows who holds what, and the hearthfires that burn for whoever does. `weather` 'snow' is the Long Snow.
 */

const { x: CX, y: FLOOR, z: CZ } = FIELD_CENTRE;
const HALF = FIELD_SPAN / 2;
/** The ground is drawn this much wider at the edge of a ramp, the Crag's top and the Delve's floor (see fieldRise). */
const WIDE = 0.9;
const TAU = Math.PI * 2;
/** Gateglass: what came down out of the Ninth Gate, and what the whole vale is fought for. */
const GLASS = [0x5ff2d6, 0x8afbe6, 0x3fd8c4, 0xc8fff4];
const CLOTH = [COMPANIES[0].color, COMPANIES[1].color];
const UNHELD = 0xcfc8b4;

const pickOf = (pal, seed, k = 0.04) => (x, y, z) => jitter(pal[Math.floor(hash3(x, y, z, seed) * pal.length)], k, hash3(x, y, z, seed + 1));
const WOODS = [0x7a5130, 0x8a5e38, 0x6b4527, 0x946a42];
const STONES = [0x8d8a84, 0x7f7c78, 0x9a968e, 0x74726e];
const GATESTONE = [0xd9dce6, 0xc8ccd8, 0xe6e8f0, 0xb8bccb];
const wood = pickOf(WOODS, 11);
const darkWood = pickOf([0x4f3520, 0x5a3d26, 0x46301c], 12);
const stone = pickOf(STONES, 13, 0.03);
const iron = pickOf([0x3c3f48, 0x4a4e58, 0x33363e], 14, 0.03);
const glass = pickOf(GLASS, 15, 0.05);
const gatestone = pickOf(GATESTONE, 16, 0.02);
const snowAt = pickOf([0xf2f6fb, 0xe6eef6, 0xffffff], 17, 0.01);
const clothOf = (hex, seed) => pickOf([hex, shade(hex, 0.9), shade(hex, 1.08)], seed, 0.03);

/* ------------------------------------------------- what stands in the vale ------------------------------------------------- */

/** A length of palisade: four stakes with their points cut, two rails behind them. */
function stakes(snow) {
  const M = new VoxelModel(8, 23, 4);
  for (let k = 0; k < 4; k++) {
    const top = 18 + Math.floor(hash2(k, 3, 7) * 3);
    M.box(k * 2, 0, 1, k * 2 + 2, top, 3, (x, y, z) => shade(wood(x + k * 9, y, z), y > top - 3 ? 1.18 : 0.9 + hash2(k, 1, 9) * 0.2));
    M.box(k * 2, top, 1, k * 2 + 1, top + 1, 3, snow ? snowAt : (x, y, z) => shade(wood(x, y, z), 1.3));
    if (snow) M.box(k * 2, top - 1, 1, k * 2 + 2, top, 3, snowAt);
  }
  for (const y of [5, 13]) M.box(0, y, 0, 8, y + 2, 1, darkWood);
  return M;
}

/** A round campaign tent in its company's colours, a pennant on the pole. */
function tent({ r }, hex, snow) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 4;
  const c = n / 2;
  const M = new VoxelModel(n, 34, n);
  const canvas = pickOf([0xe8dcc0, 0xdccfb0, 0xf0e6cc], 21, 0.03);
  const dye = clothOf(hex, 22);
  const panel = (x, z) => Math.floor(((Math.atan2(z + 0.5 - c, x + 0.5 - c) / TAU + 1) % 1) * 12);
  // The wall, and the door a hunter ducks out of.
  cyl(M, c, c, 0, 9, R - 1, (x, y, z) => (y === 8 ? dye(x, y, z) : panel(x, z) % 2 ? canvas(x, y, z) : shade(canvas(x, y, z), 0.92)));
  M.box(Math.round(c) - 2, 0, Math.round(c + R) - 3, Math.round(c) + 2, 7, Math.round(c + R), 0x2a2018);
  // The roof, striped, running up to the pole.
  cone(M, c, c, 9, 15, R, 1.2, (x, y, z) => (snow && hash3(x, y, z, 3) > 0.35 ? snowAt(x, y, z) : panel(x, z) % 3 === 0 ? dye(x, y, z) : canvas(x, y, z)));
  M.box(Math.round(c), 24, Math.round(c), Math.round(c) + 1, 33, Math.round(c) + 1, darkWood);
  for (let k = 0; k < 5; k++) M.box(Math.round(c) + 1, 29 + (k > 2 ? 1 : 0), Math.round(c), Math.round(c) + 2 + k, 32 - (k > 2 ? 1 : 0), Math.round(c) + 1, dye);
  return M;
}

/** Supply crates, stacked. */
function crates({ hw, hd }, hex) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V);
  const M = new VoxelModel(w, 14, d);
  const crate = (x0, y0, z0, x1, y1, z1, k) => {
    M.box(x0, y0, z0, x1, y1, z1, (x, y, z) => shade(wood(x, y + k, z), 0.95 + ((y - y0) % 2) * 0.08));
    for (const [a, b, e, f] of [[x0, z0, x0 + 1, z1], [x1 - 1, z0, x1, z1]]) M.box(a, y0, b, e, y1, f, darkWood);
    M.box(x0, y1 - 1, z0, x1, y1, z1, darkWood);
  };
  crate(0, 0, 1, Math.floor(w / 2) - 1, 7, d - 1, 1);
  crate(Math.floor(w / 2) + 1, 0, 0, w, 6, d - 2, 2);
  crate(3, 7, 2, Math.floor(w / 2) + 3, 13, d - 2, 3);
  // The company's mark, burnt into the top one.
  M.box(5, 9, d - 2, Math.floor(w / 2) + 1, 11, d - 1, hex);
  return M;
}

/** A charcoal kiln: a beehive of sooty brick, an ember at its vent and at its door. */
function kiln({ r }, snow) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 4;
  const c = n / 2;
  const M = new VoxelModel(n, 26, n);
  const brick = masonry([0x7a4a38, 0x6d4030, 0x855440, 0x5e382a], 0x3a2a24, 31, 5, 3);
  for (let y = 0; y < 22; y++) {
    const k = y / 22;
    const rr = (R - 1) * Math.sqrt(Math.max(0.03, 1 - k ** 2.6));
    cyl(M, c, c, y, y + 1, rr, (x, yy, z) => {
      const soot = Math.max(0, k - 0.45) * 1.5 + hash3(x, yy, z, 4) * 0.2;
      return snow && k > 0.7 && k < 0.9 && hash3(x, yy, z, 5) > 0.5 ? snowAt(x, yy, z) : mix(brick(x, yy, z), 0x1c1816, Math.min(0.85, soot));
    });
  }
  // The vent, glowing, and the stoke door with its iron lintel.
  cyl(M, c, c, 21, 23, 2.2, 0x1c1816);
  cyl(M, c, c, 22, 23, 1.2, 0xff8a2a, true);
  const z1 = Math.round(c + R) - 1;
  M.box(Math.round(c) - 2, 0, z1 - 3, Math.round(c) + 2, 6, z1 + 1, 0x1c1816);
  M.box(Math.round(c) - 1, 0, z1 - 2, Math.round(c) + 1, 4, z1 + 1, (x, y, z) => (hash3(x, y, z, 6) > 0.4 ? 0xff7a1a : 0xffc24a), true);
  M.box(Math.round(c) - 3, 6, z1 - 3, Math.round(c) + 3, 7, z1 + 1, iron);
  // Iron hoops, to keep it standing through the burn.
  for (const y of [5, 12]) for (let a = 0; a < 80; a++) {
    const rr = (R - 1) * Math.sqrt(Math.max(0.03, 1 - (y / 22) ** 2.6)) + 0.4;
    const x = Math.floor(c + Math.cos((a / 80) * TAU) * rr);
    const z = Math.floor(c + Math.sin((a / 80) * TAU) * rr);
    if (!M.has(x, y, z)) M.set(x, y, z, iron(x, y, z));
  }
  return M;
}

/** A salt boiler: a brick furnace with a wide iron pan of brine on it and a stack behind. */
function boiler({ r }, snow) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 4;
  const c = n / 2;
  const M = new VoxelModel(n, 34, n);
  const brick = masonry([0xa8a096, 0x989088, 0xb4aca0, 0x8c847c], 0x5a5650, 41, 5, 3);
  cyl(M, c, c, 0, 8, R - 2, brick);
  const z1 = Math.round(c + R) - 2;
  M.box(Math.round(c) - 2, 0, z1 - 3, Math.round(c) + 2, 5, z1 + 1, 0x1c1816);
  M.box(Math.round(c) - 1, 0, z1 - 2, Math.round(c) + 1, 3, z1 + 1, (x, y, z) => (hash3(x, y, z, 6) > 0.4 ? 0xff7a1a : 0xffc24a), true);
  // The pan: iron, crusted white at the rim, the brine in it pale.
  ringV(M, c, c, 8, 12, R - 2, R - 0.6, (x, y, z) => (y === 11 && hash3(x, y, z, 7) > 0.4 ? 0xf2f0e8 : iron(x, y, z)));
  cyl(M, c, c, 8, 9, R - 2, iron);
  cyl(M, c, c, 9, 11, R - 2, (x, y, z) => (y === 10 ? jitter(0xcfe6e2, 0.03, hash3(x, y, z, 8)) : 0xf2f0e8));
  // Salt drying in a heap on the lip, and the stack.
  M.ellipsoid(c - R * 0.45, 12, c - R * 0.2, 3.2, 2.2, 2.6, pickOf([0xffffff, 0xf0f0ea, 0xe4e6e2], 42, 0.01));
  const sx = Math.round(c);
  const sz = Math.round(c - R) + 3;
  M.box(sx - 2, 0, sz - 2, sx + 2, 30, sz + 2, (x, y, z) => mix(brick(x, y, z), 0x2a2624, Math.max(0, (y - 18) / 14)));
  M.box(sx - 3, 30, sz - 3, sx + 3, 32, sz + 3, snow ? snowAt : brick);
  M.carve(sx - 1, 30, sz - 1, sx + 1, 33, sz + 1);
  return M;
}

/** Cordwood for the kilns, split and stacked between two posts. */
function stack({ hw, hd }, snow) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V);
  const M = new VoxelModel(w, 12, d);
  const ends = pickOf([0xd8b888, 0xcaa878, 0xe2c498], 51, 0.03);
  for (let y = 0; y < 9; y++) for (let x = 1 + (y > 6 ? y - 6 : 0); x < w - 1 - (y > 6 ? y - 6 : 0); x++) {
    const log = Math.floor((x + (Math.floor(y / 3) % 2)) / 3) + Math.floor(y / 3) * 31;
    M.box(x, y, 0, x + 1, y + 1, d, (a, b, z) => (z === 0 || z === d - 1 ? ((x + (Math.floor(y / 3) % 2)) % 3 === 1 && y % 3 === 1 ? shade(ends(log, 0, z), 0.8) : ends(log, 0, z)) : shade(wood(log, 0, z), 0.85 + hash2(log, 2, 5) * 0.3)));
  }
  for (const x of [0, w - 1]) M.box(x, 0, Math.floor(d / 2) - 1, x + 1, 11, Math.floor(d / 2) + 1, darkWood);
  if (snow) for (let x = 2; x < w - 2; x++) for (let z = 0; z < d; z++) if (hash2(x, z, 9) > 0.3) for (let y = 11; y > 0; y--) if (M.has(x, y - 1, z)) { M.set(x, y, z, snowAt(x, y, z)); break; }
  return M;
}

/** Salt raked into heaps, a shovel left standing in one. */
function saltheap({ hw, hd }) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V);
  const M = new VoxelModel(w, 14, d);
  const salt = (x, y, z) => (hash3(x, y, z, 61) > 0.93 ? GLASS[1] : jitter(y < 2 ? 0xdcdcd4 : 0xf6f6f0, 0.02, hash3(x, y, z, 62)));
  M.ellipsoid(w * 0.3, 0, d / 2, w * 0.28, 7, d * 0.48, salt);
  M.ellipsoid(w * 0.7, 0, d / 2, w * 0.26, 5.4, d * 0.44, salt);
  M.box(Math.round(w * 0.7), 4, Math.round(d / 2), Math.round(w * 0.7) + 1, 13, Math.round(d / 2) + 1, wood);
  M.box(Math.round(w * 0.7) - 1, 12, Math.round(d / 2), Math.round(w * 0.7) + 2, 13, Math.round(d / 2) + 1, wood);
  return M;
}

/** A hand cart: charcoal sacks for the Cinderguard, salt for the Stormwake. */
function cart({ hw, hd }, load) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V);
  const M = new VoxelModel(w + 6, 14, d + 2);
  M.box(1, 4, 1, w - 1, 5, d + 1, wood);
  for (const z of [1, d]) M.box(1, 5, z, w - 1, 9, z + 1, (x, y, zz) => (x % 3 === 0 ? darkWood(x, y, zz) : wood(x, y, zz)));
  for (const x of [1, w - 2]) M.box(x, 5, 1, x + 1, 9, d + 1, wood);
  // Wheels, spoked.
  for (const z of [0, d + 1]) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
    const r = Math.hypot(a, b);
    if (r <= 4.4 && (r > 3.2 || a === 0 || b === 0 || r < 1.2)) M.set(Math.round(w / 2) + a, 4 + b, z, r > 3.2 ? iron(a, b, z) : darkWood(a, b, z));
  }
  // The shafts it is pulled by, down on the ground.
  for (const z of [2, d - 1]) M.line(w - 1, 5, z, w + 5, 0, z, wood, 1);
  M.ellipsoid(w * 0.32, 9, d / 2 + 1, w * 0.2, 3, d * 0.36, load);
  M.ellipsoid(w * 0.62, 9, d / 2 + 1, w * 0.2, 3.6, d * 0.36, load);
  return M;
}

/** Highland stone, lichened, with a little gateglass bedded in it where the rain of it struck. */
function rock({ r }, seed, snow) {
  const R = r / V;
  const n = Math.ceil(R) * 2 + 4;
  const c = n / 2;
  const tall = Math.ceil(R * 1.5) + 4;
  const M = new VoxelModel(n, tall, n);
  const rng = new RNG(seed * 13 + 5);
  const face = (x, y, z) => {
    const band = valueNoise(x * 0.18 + seed, y * 0.5, 71);
    const base = shade(stone(x, y, z), 0.82 + band * 0.34);
    return hash3(x, y, z, 72 + seed) > 0.9 ? mix(base, 0x8a9a58, 0.5) : base;
  };
  M.ellipsoid(c, 0, c, R * 0.86, R * 1.1, R * 0.8, face);
  for (let k = 0; k < 4; k++) {
    const a = rng.range(0, TAU);
    M.ellipsoid(c + Math.cos(a) * R * 0.4, rng.range(0, R * 0.5), c + Math.sin(a) * R * 0.4, R * rng.range(0.36, 0.56), R * rng.range(0.5, 0.95), R * rng.range(0.36, 0.56), face);
  }
  // Square it off: these are frost-split, not river-worn.
  for (let k = 0; k < 3; k++) {
    const a = rng.range(0, TAU);
    const x = Math.round(c + Math.cos(a) * R * 0.9);
    const z = Math.round(c + Math.sin(a) * R * 0.9);
    M.carve(Math.min(x, x + Math.round(Math.cos(a) * 6)), Math.round(R * 0.5), Math.min(z, z + Math.round(Math.sin(a) * 6)), Math.max(x, x + Math.round(Math.cos(a) * 6)) + 1, tall, Math.max(z, z + Math.round(Math.sin(a) * 6)) + 1);
  }
  const a = rng.range(0, TAU);
  crystal(M, c + Math.cos(a) * R * 0.5, Math.round(R * 0.5), c + Math.sin(a) * R * 0.5, 2, 6 + (seed % 3) * 2, Math.cos(a) * 0.5, Math.sin(a) * 0.5);
  if (snow) capWithSnow(M, 0.5, seed);
  return M;
}

/** Snow on whatever looks up: the top voxel of each column, more often than not. */
function capWithSnow(M, chance = 0.6, seed = 1, from = 3) {
  for (let x = 0; x < M.sx; x++) for (let z = 0; z < M.sz; z++) {
    if (hash2(x, z, 80 + seed) > chance) continue;
    for (let y = M.sy - 2; y >= from; y--) {
      if (!M.has(x, y, z)) continue;
      M.set(x, y + 1, z, snowAt(x, y, z));
      break;
    }
  }
}

/** One spar of gateglass, leaning as `lx, lz` says. */
function crystal(M, x, y, z, w, tall, lx = 0, lz = 0) {
  for (let k = 0; k < tall; k++) {
    const t = k / tall;
    const half = Math.max(0.5, (w / 2) * (1 - t * t));
    const cx = x + lx * k;
    const cz = z + lz * k;
    for (let a = Math.floor(cx - half); a < Math.ceil(cx + half); a++) for (let b = Math.floor(cz - half); b < Math.ceil(cz + half); b++) M.set(a, y + k, b, t > 0.7 ? GLASS[3] : glass(a, k, b), true);
  }
}

/** A highland pine: a bare trunk, then boughs in dark tiers. */
function pine(seed, snow) {
  const n = 24;
  const c = n / 2;
  const M = new VoxelModel(n, 46, n);
  const needle = pickOf([0x2f5a3c, 0x274e34, 0x386846, 0x214430], 90 + seed, 0.04);
  const bark = pickOf([0x5a4030, 0x4c3628, 0x664a38], 91, 0.04);
  M.box(c - 1, 0, c - 1, c + 1, 38, c + 1, bark);
  M.box(c - 2, 0, c - 1, c + 2, 2, c + 1, bark);
  M.box(c - 1, 0, c - 2, c + 1, 2, c + 2, bark);
  const tiers = [[11, 9.5], [17, 8.5], [23, 7.2], [29, 5.6], [34, 4], [39, 2.4]];
  tiers.forEach(([y, r], k) => {
    for (let dy = 0; dy < 7; dy++) {
      const rr = r * (1 - dy / 7.5) + hash2(k, dy, seed) * 0.8;
      for (let x = Math.floor(c - rr); x <= Math.ceil(c + rr); x++) for (let z = Math.floor(c - rr); z <= Math.ceil(c + rr); z++) {
        const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
        // Ragged at the tips, as boughs are.
        if (d > rr - hash3(x, k, z, seed + 3) * 1.8) continue;
        const lit = 0.8 + (dy / 7) * 0.3 + (d / r) * 0.12;
        M.set(x, y + dy, z, snow && dy === Math.max(0, Math.floor((1 - d / r) * 5)) && hash3(x, y, z, 6) > 0.25 ? snowAt(x, y, z) : shade(needle(x, y + dy, z), lit));
      }
    }
  });
  M.box(c - 1, 44, c - 1, c + 1, 46, c + 1, snow ? snowAt : needle);
  return M;
}

/** A drystone wall, waist high: enough to stop a step, not a shot. */
function wall({ hw, hd }, seed, snow) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V);
  const M = new VoxelModel(w, 9, d);
  const face = masonry(STONES, 0x4c4a48, 100 + seed, 4, 2);
  for (let x = 0; x < w; x++) {
    // Lower where it has slumped, and broken down at one end.
    const top = Math.round(7 - valueNoise(x * 0.3, seed, 101) * 2.4 - Math.max(0, x - (w - 7)) * 0.7);
    M.box(x, 0, x % 5 === 0 ? 1 : 0, x + 1, Math.max(2, top), d - (x % 7 === 3 ? 1 : 0), (a, y, z) => (hash3(a, y, z, 102) > 0.92 ? mix(face(a, y, z), 0x7a8a50, 0.6) : face(a, y, z)));
    if (snow && hash2(x, seed, 103) > 0.25) M.box(x, Math.max(2, top), 1, x + 1, Math.max(2, top) + 1, d - 1, snowAt);
  }
  return M;
}

/** Stones of the Ninth Gate where they fell, their runes still alight. */
function rubble({ hw, hd }) {
  const w = Math.round((hw * 2) / V);
  const d = Math.round((hd * 2) / V);
  const M = new VoxelModel(w, 10, d);
  const block = (x0, z0, x1, z1, h, k) => {
    M.box(x0, 0, z0, x1, h, z1, (x, y, z) => shade(gatestone(x, y + k, z), y === h - 1 ? 1.06 : 0.9));
    for (let x = x0 + 1; x < x1 - 1; x += 2) M.set(x, h - 1, Math.round((z0 + z1) / 2), glass(x, k, 0), true);
  };
  block(0, 1, Math.round(w * 0.55), d - 1, 5, 1);
  block(Math.round(w * 0.45), 0, w, Math.round(d * 0.6), 8, 2);
  block(Math.round(w * 0.62), Math.round(d * 0.6), w - 1, d, 3, 3);
  return M;
}

/** One pier of the Ninth Gate: leaning, its arch broken off overhead, gateglass grown down the break. */
function gatepier(GV) {
  const n = 30;
  const tall = 52;
  const M = new VoxelModel(n, tall + 4, n);
  const c = n / 2;
  const R = 1.5 / GV;
  for (let y = 0; y < tall; y++) {
    const t = y / tall;
    // It leans in over the way, and narrows.
    const cx = c + t * t * 5;
    const half = R * (1 - t * 0.28);
    const jag = y > tall - 7 ? hash2(y, 1, 5) * 3 : 0;
    for (let x = Math.floor(cx - half); x < Math.ceil(cx + half - jag); x++) for (let z = Math.floor(c - half * 0.8); z < Math.ceil(c + half * 0.8); z++) {
      const edge = x === Math.floor(cx - half) || x === Math.ceil(cx + half) - 1 || z === Math.floor(c - half * 0.8) || z === Math.ceil(c + half * 0.8) - 1;
      const course = y % 7 === 0;
      // The rune channel up the inner face, and the bands the Gate was dressed with.
      const rune = !edge ? false : x === Math.ceil(cx + half) - 1 && Math.abs(z + 0.5 - c) < 1 && y > 4;
      if (rune) M.set(x, y, z, hash3(x, y, z, 7) > 0.25 ? glass(x, y, z) : GLASS[3], true);
      else M.set(x, y, z, shade(gatestone(x, y, z), course ? 0.74 : edge ? 1 : 0.9));
    }
  }
  M.box(Math.floor(c - R - 1), 0, Math.floor(c - R), Math.ceil(c + R + 1), 3, Math.ceil(c + R), (x, y, z) => shade(gatestone(x, y, z), 0.8));
  // The spring of the arch, and what has grown where it broke.
  for (let k = 0; k < 9; k++) M.box(Math.round(c + 5 + k), tall - 12 + Math.round(Math.sqrt(k) * 3.4), c - 3, Math.round(c + 7 + k), tall - 6 + Math.round(Math.sqrt(k) * 3.4), c + 3, (x, y, z) => shade(gatestone(x, y, z), 0.86));
  crystal(M, c + 14, tall - 14, c, 3, 9, 0.5, 0.1);
  crystal(M, c + 12, tall - 16, c + 1, 2, 6, 0.2, 0.4);
  crystal(M, c - R + 1, 3, c + R - 2, 3, 8, -0.3, 0.3);
  return M;
}

/** The beacon: a round watch tower with an iron basket on its roof. */
function beacon(GV, snow) {
  const R = 2.5 / GV;
  const n = Math.ceil(R) * 2 + 6;
  const c = n / 2;
  const M = new VoxelModel(n, 46, n);
  const face = masonry(STONES, 0x55524e, 111, 5, 3);
  cyl(M, c, c, 0, 3, R + 1, (x, y, z) => shade(face(x, y, z), 0.8));
  cyl(M, c, c, 3, 32, R, face);
  cyl(M, c, c, 32, 34, R + 1.4, (x, y, z) => shade(face(x, y, z), 1.1));
  // Merlons.
  for (let a = 0; a < 10; a++) {
    const x = c + Math.cos((a / 10) * TAU) * (R + 0.6);
    const z = c + Math.sin((a / 10) * TAU) * (R + 0.6);
    M.box(Math.round(x - 1.5), 34, Math.round(z - 1.5), Math.round(x + 1.5), 37, Math.round(z + 1.5), snow ? (p, y, q) => (y === 36 ? snowAt(p, y, q) : face(p, y, q)) : face);
  }
  // A door facing the standard, and slits up the stair.
  M.box(Math.round(c) - 2, 3, Math.round(c + R) - 2, Math.round(c) + 2, 11, Math.round(c + R) + 1, 0x1a1614);
  for (const [a, y] of [[1.2, 14], [3.6, 20], [5.4, 26]]) M.box(Math.round(c + Math.cos(a) * R) - 1, y, Math.round(c + Math.sin(a) * R) - 1, Math.round(c + Math.cos(a) * R) + 1, y + 4, Math.round(c + Math.sin(a) * R) + 1, 0x1a1614);
  // The basket: iron legs, a ring, and the wood laid in it.
  for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) M.box(Math.round(c + dx), 34, Math.round(c + dz), Math.round(c + dx) + 1, 41, Math.round(c + dz) + 1, iron);
  ringV(M, c, c, 40, 43, 3.6, 5, iron);
  cyl(M, c, c, 40, 41, 3.6, iron);
  cyl(M, c, c, 41, 43, 3.4, (x, y, z) => (hash3(x, y, z, 8) > 0.6 ? 0x2a1c14 : wood(x, y, z)));
  return M;
}

/** The headframe over the Delve's shaft: four legs, a sheave wheel, a kibble on its rope. */
function headframe(GV, snow) {
  const n = 28;
  const c = n / 2;
  const M = new VoxelModel(n, 46, n);
  ringV(M, c, c, 0, 3, 5.5, 8, stone);
  cyl(M, c, c, 0, 1, 5.5, 0x0e0c0c);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    M.line(c + sx * 10, 0, c + sz * 10, c + sx * 3, 36, c + sz * 3, wood, 2);
    M.line(c + sx * 10, 0, c + sz * 10, c - sx * 6, 20, c + sz * 6, darkWood, 1);
  }
  for (const y of [12, 24]) {
    const half = Math.round(10 - (y / 36) * 7);
    for (const s of [-1, 1]) {
      M.box(c - half, y, c + s * half - (s > 0 ? 1 : 0), c + half, y + 1, c + s * half + (s > 0 ? 0 : 1), darkWood);
      M.box(c + s * half - (s > 0 ? 1 : 0), y, c - half, c + s * half + (s > 0 ? 0 : 1), y + 1, c + half, darkWood);
    }
  }
  M.box(c - 5, 36, c - 5, c + 5, 38, c + 5, snow ? (x, y, z) => (y === 37 ? snowAt(x, y, z) : wood(x, y, z)) : wood);
  // The wheel, and the rope down the shaft.
  for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
    const r = Math.hypot(a, b);
    if (r <= 5.3 && (r > 4 || a === 0 || b === 0 || Math.abs(a) === Math.abs(b))) M.set(c + a, 41 + b, c, r > 4 ? iron(a, b, 0) : darkWood(a, b, 0));
  }
  M.box(c - 1, 38, c - 2, c + 1, 42, c + 2, wood);
  M.box(c + 4, 8, c, c + 5, 38, c + 1, 0xc8b890);
  M.box(c + 2, 3, c - 2, c + 7, 8, c + 3, iron);
  M.box(c + 3, 7, c - 1, c + 6, 9, c + 2, glass, true);
  return M;
}

/** A standard: stone steps, a tall pole with a crossbar for the cloth to hang from, a gilt ring over it. */
function standardPole() {
  const n = 12;
  const c = n / 2;
  const M = new VoxelModel(n, 50, n);
  const gold = pickOf([0xe6c060, 0xd4ac48, 0xf2d47c], 121, 0.03);
  M.box(0, 0, 0, n, 2, n, (x, y, z) => shade(stone(x, y, z), 0.84));
  M.box(2, 2, 2, n - 2, 4, n - 2, stone);
  M.box(4, 4, 4, n - 4, 6, n - 4, (x, y, z) => shade(stone(x, y, z), 1.1));
  M.box(c - 1, 6, c - 1, c + 1, 46, c + 1, darkWood);
  for (const y of [10, 22, 34]) M.box(c - 1, y, c - 1, c + 1, y + 1, c + 1, gold);
  M.box(0, 44, c - 1, n, 45, c, darkWood);
  for (const x of [0, n - 1]) M.box(x, 43, c - 1, x + 1, 46, c, gold);
  ringV(M, c, c, 46, 47, 1, 2.4, gold);
  M.box(c - 1, 47, c - 1, c + 1, 50, c + 1, gold);
  return M;
}

/** A hearthfire: a ring of stones round split logs, a hook over it. */
function hearth() {
  const n = 16;
  const c = n / 2;
  const M = new VoxelModel(n, 6, n);
  for (let a = 0; a < 11; a++) {
    const x = c + Math.cos((a / 11) * TAU) * 6;
    const z = c + Math.sin((a / 11) * TAU) * 6;
    M.ellipsoid(x, 0, z, 1.7, 1.4 + hash2(a, 1, 3), 1.7, (p, y, q) => shade(stone(p, y, q), 0.7 + hash2(a, 2, 3) * 0.4));
  }
  cyl(M, c, c, 0, 1, 4.6, 0x2a2420);
  M.line(c - 3, 1, c - 2, c + 3, 2, c + 2, wood, 1);
  M.line(c - 3, 1, c + 2, c + 3, 3, c - 2, darkWood, 1);
  M.line(c, 1, c - 3, c, 3, c + 3, wood, 1);
  return M;
}

/** Gateglass standing up out of the ground. */
function shards(seed) {
  const M = new VoxelModel(12, 12, 12);
  const rng = new RNG(seed * 31 + 3);
  for (let k = 0; k < 3 + (seed % 2); k++) crystal(M, 6 + rng.range(-2.5, 2.5), 0, 6 + rng.range(-2.5, 2.5), 2, Math.round(rng.range(4, 10)), rng.range(-0.25, 0.25), rng.range(-0.25, 0.25));
  return M;
}

/** Heather and rough grass. */
function tuft(seed, snow) {
  const M = new VoxelModel(6, 5, 6);
  const leaf = pickOf(seed % 2 ? [0x6b7a44, 0x7a8a50, 0x5c6a3a] : [0x7a5a7a, 0x8a6688, 0x6b7a44], 130 + seed, 0.05);
  for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) {
    const h = Math.round(hash2(x, z, seed) * 4.4 * (1 - Math.hypot(x - 2.5, z - 2.5) / 4.6));
    for (let y = 0; y < h; y++) M.set(x, y, z, snow && y === h - 1 && hash2(x, z, 9) > 0.4 ? snowAt(x, y, z) : shade(leaf(x, y, z), 0.8 + y * 0.1));
  }
  return M;
}

/** A company's banner on a pole, for the gates of its camp. */
function campBanner(hex) {
  const M = new VoxelModel(12, 40, 2);
  const dye = clothOf(hex, 141);
  M.box(0, 0, 0, 1, 40, 1, darkWood);
  M.box(0, 37, 0, 11, 38, 1, darkWood);
  for (let x = 2; x < 11; x++) for (let y = 16 + Math.abs(x - 6); y < 37; y++) M.set(x, y, 0, y > 33 || x === 2 || x === 10 ? shade(dye(x, y, 0), 0.72) : Math.abs(x - 6) < 2 && Math.abs(y - 27) < 3 ? 0xf2e6c0 : dye(x, y, 0));
  return M;
}

/* ------------------------------------------------------- the ground ------------------------------------------------------- */

/** How far (metres) a place lies from the nearest of the companies' ways, read off a field worked out once. */
let WAY_FIELD = null;
function wayField() {
  if (WAY_FIELD) return WAY_FIELD;
  const n = FIELD_SPAN + 1;
  const far = new Float32Array(n * n).fill(9);
  for (const [a, b] of WAYS) {
    const A = WAY_NODES[a];
    const B = WAY_NODES[b];
    // The ways round the back of the vale are not trodden: only a hunter with a plan goes that way.
    if ([a, b].some((id) => /^(wild|far|delveback)/.test(id))) continue;
    const dx = B.x - A.x;
    const dz = B.z - A.z;
    const len2 = dx * dx + dz * dz || 1;
    for (let z = Math.floor(Math.min(A.z, B.z) - 4); z <= Math.ceil(Math.max(A.z, B.z) + 4); z++) for (let x = Math.floor(Math.min(A.x, B.x) - 4); x <= Math.ceil(Math.max(A.x, B.x) + 4); x++) {
      const i = (z + HALF) * n + x + HALF;
      if (x < -HALF || z < -HALF || x > HALF || z > HALF) continue;
      const t = Math.min(1, Math.max(0, ((x - A.x) * dx + (z - A.z) * dz) / len2));
      // The way wanders a little, as a path does.
      const d = Math.hypot(x - A.x - dx * t, z - A.z - dz * t) + (valueNoise(x * 0.13, z * 0.13, 151) - 0.5) * 1.6;
      if (d < far[i]) far[i] = d;
    }
  }
  WAY_FIELD = far;
  return far;
}
const wayNear = (lx, lz) => {
  const n = FIELD_SPAN + 1;
  const x = Math.min(FIELD_SPAN, Math.max(0, Math.round(lx + HALF)));
  const z = Math.min(FIELD_SPAN, Math.max(0, Math.round(lz + HALF)));
  return wayField()[z * n + x];
};

/** The hills that shut the vale in, past where anyone can walk. */
const hills = (lx, lz) => {
  const out = Math.max(Math.abs(lx), Math.abs(lz)) - (FIELD_HALF + 1.5);
  if (out <= 0) return 0;
  const k = Math.min(1, out / 13);
  return k * k * (3 - 2 * k) * (9 + fbm(lx * 0.045 + 9, lz * 0.045 + 9, 161, 3) * 9) + out * 0.12;
};

/** The ground as it is drawn, in metres over the vale's open ground. */
export const valeRise = (lx, lz) => fieldRise(lx, lz, WIDE) + hills(lx, lz);
/** The height of the drawn ground at a point of the world: what the camera keeps clear of. */
export const valeHeight = (x, z) => (Math.max(Math.abs(x - CX), Math.abs(z - CZ)) <= FIELD_HALF + 1 ? fieldGround(x, z) : FLOOR + valeRise(x - CX, z - CZ));

const WORK_AT = Object.fromEntries(WORKS.map((w) => [w.id, w]));
const far = (p, lx, lz) => Math.hypot(lx - p.x, lz - p.z);
const blend = (a, b, v) => Math.min(1, Math.max(0, (v - a) / (b - a)));

/** The colour of the ground at a place (hex), for the mesh and for the map alike. */
export function valeColour(lx, lz, snow = false, slope = null) {
  const h = valeRise(lx, lz);
  const steep = slope ?? Math.hypot(valeRise(lx + 0.6, lz) - valeRise(lx - 0.6, lz), valeRise(lx, lz + 0.6) - valeRise(lx, lz - 0.6)) / 1.2;
  const n = fbm(lx * 0.06 + 40, lz * 0.06 + 40, 171, 3);
  const fine = valueNoise(lx * 0.7, lz * 0.7, 172);
  // Rough highland grass, heather in drifts across it.
  let c = mix(mix(0x6f8a4a, 0x87a058, n), 0x5d7740, fine * 0.5);
  const heather = fbm(lx * 0.035 - 7, lz * 0.035 + 3, 173, 3);
  if (heather > 0.56) c = mix(c, 0x80607c, Math.min(0.6, (heather - 0.56) * 4));
  let snowK = snow ? 0.86 : 0;
  // Trodden ways.
  const way = 1 - blend(1.1, 2.6, wayNear(lx, lz));
  if (way > 0) { c = mix(c, mix(0x8f7a58, 0x7d6a4c, fine), way * 0.9); snowK *= 1 - way * 0.55; }
  // The camps, and the yards of the two home works.
  for (const camp of CAMPS) {
    const k = 1 - blend(11, 15.5, far(camp, lx, lz));
    if (k > 0) { c = mix(c, mix(0x86704e, 0x77643f, fine), k); snowK *= 1 - k * 0.6; }
  }
  const ash = 1 - blend(10, 15, far(WORK_AT.kilns, lx, lz));
  if (ash > 0) { c = mix(c, mix(0x4c4640, 0x39342f, fine), ash * 0.92); snowK *= 1 - ash * 0.7; }
  const salt = 1 - blend(10, 15, far(WORK_AT.saltpans, lx, lz));
  if (salt > 0) { c = mix(c, mix(0xd9d6cb, 0xc2beb0, fine), salt * 0.92); snowK *= 1 - salt * 0.3; }
  // The isle of the Gate: its old flags, cracked, and gateglass in the cracks.
  const d = Math.hypot(lx, lz);
  if (d < MOAT.r1 + 3) {
    const flag = (Math.floor(lx / 1.6) + Math.floor(lz / 1.6)) % 2 ? 0x9a9aa6 : 0x8a8a98;
    if (h >= -0.05) c = mix(c, mix(flag, 0x6f7f72, fine > 0.72 ? 0.6 : 0), d < MOAT.r0 + 0.5 ? 0.95 : 0.8 * (1 - blend(MOAT.r1 - 1, MOAT.r1 + 3, d)));
    else { c = mix(0x5a5f50, 0x3f4a44, Math.min(1, -h / 1.4)); snowK = 0; }
  }
  // The Crag's bare top and the Delve's dark floor.
  const crag = far({ x: -52, z: 52 }, lx, lz);
  if (crag < 20 && h > 0.4) { c = mix(c, mix(0x9a978c, 0x86837a, fine), blend(0.4, 2.5, h)); snowK *= 0.92; }
  const delve = far({ x: 52, z: -52 }, lx, lz);
  if (delve < 19 && h < -0.3) { c = mix(c, fine > 0.8 ? 0x3f6a62 : mix(0x5c4c42, 0x4a3c36, fine), blend(-0.3, -2.5, h)); snowK *= 1 - blend(-0.3, -2, h) * 0.5; }
  // Rock wherever it is too steep to hold turf.
  if (steep > 0.55) {
    const strata = valueNoise(lx * 0.2, (FLOOR + h) * 1.7, 174);
    c = mix(c, mix(0x77726a, 0x5f5a54, strata), blend(0.55, 1.1, steep));
    snowK *= 1 - blend(0.55, 1.2, steep) * 0.85;
  }
  // The hills go grey and then white as they climb.
  const high = hills(lx, lz);
  if (high > 0) c = mix(c, mix(0x7e7a72, 0xdfe6ee, blend(9, 17, high)), blend(2, 11, high) * 0.85);
  return snowK > 0 ? mix(c, fine > 0.5 ? 0xeef3f9 : 0xe2eaf3, snowK * (0.8 + fine * 0.2)) : c;
}

/** Fine grain for the ground, so a metre of it is not one flat colour. */
function grainTexture() {
  const n = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const blade = hash2(i >> 1, j, 181) > 0.82 ? -26 : 0;
    const speck = hash2(i, j, 182) > 0.965 ? 22 : 0;
    const v = 226 + Math.round(hash2(i, j, 183) * 24) + blade + speck + Math.round(valueNoise(i * 0.2, j * 0.2, 184) * 14 - 7);
    for (let k = 0; k < 3; k++) img.data[(j * n + i) * 4 + k] = Math.min(255, v);
    img.data[(j * n + i) * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = keepPainted(new THREE.CanvasTexture(canvas), img);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

function buildGround(snow) {
  const n = FIELD_SPAN;
  const vw = n + 1;
  const H = new Float32Array(vw * vw);
  for (let z = 0; z <= n; z++) for (let x = 0; x <= n; x++) H[z * vw + x] = valeRise(x - HALF, z - HALF);
  const pos = new Float32Array(vw * vw * 3);
  const col = new Float32Array(vw * vw * 3);
  const uv = new Float32Array(vw * vw * 2);
  const c = new THREE.Color();
  const at = (x, z) => H[Math.min(n, Math.max(0, z)) * vw + Math.min(n, Math.max(0, x))];
  for (let z = 0; z <= n; z++) for (let x = 0; x <= n; x++) {
    const i = z * vw + x;
    pos[i * 3] = x - HALF;
    pos[i * 3 + 1] = H[i];
    pos[i * 3 + 2] = z - HALF;
    uv[i * 2] = x / 8;
    uv[i * 2 + 1] = z / 8;
    const slope = Math.hypot(at(x + 1, z) - at(x - 1, z), at(x, z + 1) - at(x, z - 1)) / 2;
    c.setHex(valeColour(x - HALF, z - HALF, snow, slope));
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  const idx = new Uint32Array(n * n * 6);
  let k = 0;
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const a = z * vw + x;
    // Split each square along the diagonal its heights agree on best, so cliffs and ramps keep a clean edge.
    if (Math.abs(H[a] - H[a + vw + 1]) <= Math.abs(H[a + 1] - H[a + vw])) { idx[k++] = a; idx[k++] = a + vw; idx[k++] = a + vw + 1; idx[k++] = a; idx[k++] = a + vw + 1; idx[k++] = a + 1; }
    else { idx[k++] = a; idx[k++] = a + vw; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = a + vw; idx[k++] = a + vw + 1; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, toonMaterial({ vertexColors: true, map: grainTexture() }));
  mesh.position.set(CX, FLOOR, CZ);
  mesh.receiveShadow = true;
  mesh.name = 'vale-ground';
  return mesh;
}

/** The moat: still water, a metre-square sheet wherever the bed lies under it. */
function buildMoat(time) {
  const cells = [];
  for (let z = -MOAT.r1 - 2; z < MOAT.r1 + 2; z++) for (let x = -MOAT.r1 - 2; x < MOAT.r1 + 2; x++) {
    const low = Math.min(valeRise(x, z), valeRise(x + 1, z), valeRise(x, z + 1), valeRise(x + 1, z + 1));
    if (low < MOAT.level - 0.03) cells.push({ x: CX + x, y: FLOOR + MOAT.level, z: CZ + z });
  }
  return poolSheet(cells, 'water', time, 'vale-moat');
}

/* ------------------------------------------------- the cloth and the fires ------------------------------------------------- */

/** The cloth on a standard: it hangs from the crossbar, as far down as `uUp` says, in `uColor`, stirring. */
function clothMesh(time) {
  const geo = new THREE.PlaneGeometry(1.7, 4.4, 6, 14).translate(0, -2.2, 0);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: time, uColor: { value: new THREE.Color(UNHELD) }, uUp: { value: 0.3 }, uFlash: { value: 0 }, uSeed: { value: 0 }, ...THREE.UniformsLib.fog },
    fog: true,
    vertexShader: `uniform float uTime; uniform float uUp; uniform float uSeed; varying vec2 vUv; varying float vShade;
      #include <fog_pars_vertex>
      void main(){ vUv = uv; vec3 p = position; p.y *= uUp;
        float hang = 1.0 - uv.y;
        float wave = sin(uTime * 2.1 + hang * 5.0 + uSeed) * 0.16 + sin(uTime * 3.3 + p.x * 3.0 + uSeed * 2.0) * 0.06;
        p.z += wave * hang; vShade = 0.84 + wave * hang * 1.4;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uFlash; uniform float uTime; varying vec2 vUv; varying float vShade;
      #include <fog_pars_fragment>
      void main(){
        vec2 px = floor(vUv * vec2(14.0, 36.0));
        // Swallow-tailed at the foot, a pale border, and a ring for the Gate in the middle of it.
        float tail = abs(vUv.x - 0.5) * 2.0;
        if (vUv.y < 0.12 * (1.0 - tail)) discard;
        vec3 col = uColor * vShade;
        float edge = step(vUv.x, 0.08) + step(0.92, vUv.x) + step(0.94, vUv.y);
        col = mix(col, uColor * 0.62, clamp(edge, 0.0, 1.0));
        float ring = length((vUv - vec2(0.5, 0.62)) * vec2(1.0, 2.5));
        col = mix(col, vec3(0.94, 0.9, 0.76) * vShade, step(0.2, ring) * step(ring, 0.29));
        col *= 0.94 + 0.06 * mod(px.x + px.y, 2.0);
        // Colours going up are not yet colours flown: they beat.
        col = mix(col, vec3(1.0), uFlash * (0.5 + 0.5 * sin(uTime * 7.0)) * 0.55);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'vale-colours';
  return mesh;
}

/** The mark on the ground a hunter stands inside to raise colours. */
function reachRing() {
  const geo = new THREE.RingGeometry(STANDARD_REACH - 0.28, STANDARD_REACH, 48).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: UNHELD, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  mesh.name = 'vale-reach';
  return mesh;
}

/** Snow falling wherever the eye is: every flake is a sum of the clock, so it is the same snow on every screen. */
function longSnow(time, n = 2600) {
  const pos = [];
  const move = [];
  for (let k = 0; k < n; k++) {
    pos.push(hash2(k, 1, 191) * 50, hash2(k, 2, 191) * 20, hash2(k, 3, 191) * 50);
    move.push(1.2 + hash2(k, 4, 191) * 1.5, hash2(k, 5, 191), 0.07 + hash2(k, 6, 191) * 0.08);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aMove', new THREE.Float32BufferAttribute(move, 3));
  const at = { value: new THREE.Vector3(CX, FLOOR, CZ) };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: time, uAt: at },
    vertexShader: `attribute vec3 aMove; varying float vA; uniform float uTime; uniform vec3 uAt;
      void main(){ vec3 p = position;
        p.y = mod(p.y - uTime * aMove.x, 20.0);
        // It drives across the vale on the wind, and wraps round whoever is watching.
        p.x += uTime * 2.6 + sin(uTime * 0.7 + aMove.y * 40.0) * 0.8; p.z += uTime * 0.9 + cos(uTime * 0.55 + aMove.y * 60.0) * 0.7;
        p.xz = mod(p.xz - uAt.xz, 50.0) - 25.0 + uAt.xz; p.y += uAt.y - 4.0;
        vec4 mv = viewMatrix * vec4(p, 1.0); vA = smoothstep(1.5, 5.0, -mv.z) * (1.0 - smoothstep(20.0, 25.0, length(p.xz - uAt.xz)));
        gl_PointSize = clamp(aMove.z * 900.0 / -mv.z, 1.5, 9.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(0.95, 0.98, 1.0, vA * 0.85); }',
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  pts.name = 'vale-snow';
  pts.userData.at = at.value;
  return pts;
}

/* ------------------------------------------------------- the whole ------------------------------------------------------- */

const MOODS = {
  clear: { fog: 0xc4d4dc, bg: 0xa8c8e4, near: 70, far: 236, sky: 0xe6f0ff, ground: 0x8a9a6a, hemi: 1.34, sun: 0xfff0d0, sunI: 2.5, dir: [0.42, 0.8, 0.44] },
  snow: { fog: 0xdce4ec, bg: 0xdce4ec, near: 5, far: 38, sky: 0xeef4ff, ground: 0xc4d0dc, hemi: 1.62, sun: 0xdfe8f4, sunI: 0.9, dir: [0.3, 0.86, 0.4] },
};
const DOMES = {
  clear: { top: 0x4a90d4, low: 0xcfe2ee, clouds: 0xffffff, cloud: 0.7 },
  snow: { top: 0xc8d2dc, low: 0xdce4ec, clouds: 0xf2f6fa, cloud: 0.95 },
};

/** Many copies of a model, as instances: `spots` are [x, z, yaw, scale, lift] from the middle of the vale, feet on its ground. */
function scatter(group, mats, parts, spots, name) {
  if (!spots.length) return;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (const part of parts) {
    if (!part.geo) continue;
    const mesh = new THREE.InstancedMesh(part.geo, mats[part.kind] || mats.solid, spots.length);
    spots.forEach(([x, z, yaw = 0, scale = 1, lift = 0], k) => {
      q.setFromAxisAngle(up, yaw);
      mesh.setMatrixAt(k, m4.compose(p.set(CX + x, FLOOR + valeRise(x, z) + lift, CZ + z), q, s.setScalar(scale)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = mesh.receiveShadow = part.kind === 'solid';
    mesh.frustumCulled = false;
    mesh.name = name;
    group.add(mesh);
  }
}

function place(group, mats, parts, x, z, yaw = 0, scale = 1, lift = 0) {
  for (const part of parts) {
    if (!part.geo) continue;
    const m = new THREE.Mesh(part.geo, mats[part.kind] || mats.solid);
    m.position.set(CX + x, FLOOR + valeRise(x, z) + lift, CZ + z);
    m.rotation.y = yaw;
    m.scale.setScalar(scale);
    m.castShadow = m.receiveShadow = part.kind === 'solid';
    m.name = 'vale-piece';
    group.add(m);
  }
}

/**
 * Raises the vale. Returns what the Colosseum's ground returns for a coliseum (src/world/colosseum.js), and `tell`,
 * which sets the standards and the hearthfires by what World 1 says of the five works.
 */
export function buildVale(world, time, weather = 'clear') {
  const snow = weather === 'snow';
  const { mats } = world;
  const group = new THREE.Group();
  group.name = 'glassfall-vale';
  group.add(buildGround(snow), buildMoat(time), skyDome(DOMES[snow ? 'snow' : 'clear'], time));

  const fires = [];
  const halos = [];
  const lights = [];
  const smokes = [];
  const steams = [];
  const motes = [];
  const yAt = (x, z) => FLOOR + valeRise(x, z);
  const GV = 0.2;
  const big = (M) => partsOf(M, GV);

  /* What is in the way: every obstacle of src/data/battlefield.js that is a thing and not a lie of the ground. */
  const made = new Map();
  const model = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };
  const spots = { stakes: [], pine0: [], pine1: [] };
  FIELD.obstacles.forEach((o, k) => {
    const team = o.x + o.z < 0 ? 0 : 1;
    const seed = 1 + (k % 5);
    if (o.piece === 'palisade') {
      const r = (o.r0 + o.r1) / 2;
      const count = Math.max(1, Math.round(((o.a1 - o.a0) * r) / (8 * V)));
      for (let i = 0; i < count; i++) {
        const a = o.a0 + ((i + 0.5) / count) * (o.a1 - o.a0);
        spots.stakes.push([o.x + Math.cos(a) * r, o.z + Math.sin(a) * r, -(a + Math.PI / 2), 1, -0.05]);
      }
    } else if (o.piece === 'tree') spots[`pine${k % 2}`].push([o.x, o.z, k * 1.7, 0.92 + (k % 4) * 0.07]);
    else if (o.piece === 'tent') place(group, mats, model(`tent${team}`, () => partsOf(tent(o, CLOTH[team], snow))), o.x, o.z, Math.atan2(CAMPS[team].x - o.x, CAMPS[team].z - o.z));
    else if (o.piece === 'crates') place(group, mats, model(`crates${team}`, () => partsOf(crates(o, CLOTH[team]))), o.x, o.z, o.a || 0);
    else if (o.piece === 'kiln') {
      place(group, mats, model('kiln', () => partsOf(kiln(o, snow))), o.x, o.z, Math.atan2(WORK_AT.kilns.x - o.x, WORK_AT.kilns.z - o.z));
      smokes.push({ x: CX + o.x, y: yAt(o.x, o.z) + 3.6, z: CZ + o.z, r: 0.4, n: 6, rise: 9, size: 2.6, speed: 0.1 });
      lights.push({ x: CX + o.x, y: yAt(o.x, o.z) + 1.2, z: CZ + o.z + 2.4, color: 0xff8a2a });
      halos.push({ x: CX + o.x, y: yAt(o.x, o.z) + 3.7, z: CZ + o.z, r: 1.6, color: 0xff8a2a, k: 0.3, flicker: 0.3 });
    } else if (o.piece === 'boiler') {
      place(group, mats, model('boiler', () => partsOf(boiler(o, snow))), o.x, o.z, Math.atan2(WORK_AT.saltpans.x - o.x, WORK_AT.saltpans.z - o.z));
      steams.push({ x: CX + o.x, y: yAt(o.x, o.z) + 1.9, z: CZ + o.z, r: 1.4, n: 5, rise: 5, size: 2.4, speed: 0.12 });
      lights.push({ x: CX + o.x, y: yAt(o.x, o.z) + 1, z: CZ + o.z, color: 0xff8a2a });
    } else if (o.piece === 'stack') place(group, mats, model('stack', () => partsOf(stack(o, snow))), o.x, o.z, o.a || 0);
    else if (o.piece === 'saltheap') place(group, mats, model('saltheap', () => partsOf(saltheap(o))), o.x, o.z, o.a || 0);
    else if (o.piece === 'cart') place(group, mats, model('cart', () => partsOf(cart(o, pickOf([0x2c2826, 0x383230, 0x221e1c], 201)))), o.x, o.z, o.a || 0);
    else if (o.piece === 'barrow') place(group, mats, model('barrow', () => partsOf(cart(o, pickOf([0xf4f4ee, 0xe6e6de, 0xffffff], 202)))), o.x, o.z, o.a || 0);
    else if (o.piece === 'rock') place(group, mats, model(`rock${o.r}:${seed}`, () => partsOf(rock(o, seed, snow))), o.x, o.z, k * 0.9, 1, -0.1);
    else if (o.piece === 'wall') place(group, mats, model(`wall${o.hw}:${seed}`, () => partsOf(wall(o, seed, snow))), o.x, o.z, o.a || 0, 1, -0.06);
    else if (o.piece === 'rubble') place(group, mats, model('rubble', () => partsOf(rubble(o))), o.x, o.z, o.a || 0);
    // Each pier leans in over the standard between them.
    else if (o.piece === 'gatepier') place(group, mats, model('gatepier', () => big(gatepier(GV))), o.x, o.z, Math.atan2(-o.z, -o.x) * -1);
    else if (o.piece === 'beacon') place(group, mats, model('beacon', () => big(beacon(GV, snow))), o.x, o.z, Math.atan2(WORK_AT.crag.x - o.x, WORK_AT.crag.z - o.z));
    else if (o.piece === 'headframe') place(group, mats, model('headframe', () => big(headframe(GV, snow))), o.x, o.z, 0.6);
  });
  scatter(group, mats, partsOf(stakes(snow)), spots.stakes, 'vale-palisade');
  for (const k of [0, 1]) {
    // More pines up the hills, past where anyone walks: the vale is in a forest's lap.
    const wild = [];
    for (let i = 0; i < 90; i++) {
      const edge = hash2(i, k, 211) * 4;
      const along = (hash2(i, k, 212) * 2 - 1) * (HALF - 3);
      const out = FIELD_HALF + 2.5 + hash2(i, k, 213) * 11;
      const [x, z] = edge < 1 ? [along, -out] : edge < 2 ? [along, out] : edge < 3 ? [-out, along] : [out, along];
      wild.push([x, z, i * 2.1, 1 + hash2(i, k, 214) * 0.6]);
    }
    scatter(group, mats, partsOf(pine(k + 1, snow)), [...spots[`pine${k}`], ...wild], 'vale-pines');
  }

  /* The camps: a fire in the middle of each, and the company's colours at its gate. */
  const hearthParts = partsOf(hearth());
  CAMPS.forEach((camp, team) => {
    place(group, mats, hearthParts, camp.x, camp.z, team, 1.3);
    fires.push({ x: CX + camp.x, y: yAt(camp.x, camp.z) + 0.2, z: CZ + camp.z, w: 1.7, h: 2.3 });
    halos.push({ x: CX + camp.x, y: yAt(camp.x, camp.z) + 1, z: CZ + camp.z, r: 3, color: 0xffa040, k: 0.3, flicker: 0.3 });
    lights.push({ x: CX + camp.x, y: yAt(camp.x, camp.z) + 1.6, z: CZ + camp.z, color: 0xffa040 });
    const out = Math.atan2(camp.gate.z - camp.z, camp.gate.x - camp.x);
    const flag = partsOf(campBanner(CLOTH[team]));
    for (const side of [-1, 1]) {
      const a = out + side * 0.4;
      place(group, mats, flag, camp.x + Math.cos(a) * 14.4, camp.z + Math.sin(a) * 14.4, -out + Math.PI / 2 + (side > 0 ? Math.PI : 0));
    }
  });

  /* The Gate itself: what is left of its light, between the piers. */
  halos.push({ x: CX, y: FLOOR + 4.6, z: CZ, r: 4.2, color: GLASS[0], k: 0.34, flicker: 0.16 });
  motes.push({ x: CX, y: FLOOR + 0.6, z: CZ, r: 3.4, rise: 9, n: 70, color: GLASS[1], size: 0.11, speed: 0.12 });
  lights.push({ x: CX, y: FLOOR + 3, z: CZ, color: GLASS[0] });
  motes.push({ x: CX + WORK_AT.delve.x, y: yAt(WORK_AT.delve.x, WORK_AT.delve.z) + 0.2, z: CZ + WORK_AT.delve.z, r: 13, rise: 5, n: 60, color: GLASS[0], size: 0.09, speed: 0.07 });
  lights.push({ x: CX + WORK_AT.delve.x, y: yAt(WORK_AT.delve.x, WORK_AT.delve.z) + 2, z: CZ + WORK_AT.delve.z, color: GLASS[0] });

  /* Gateglass up out of the ground, thickest where the works are; heather and rough grass everywhere else. */
  const glassSpots = [[], []];
  const tufts = [[], []];
  const open = (x, z, pad) => !FIELD.near(x, z).some((o) => Math.hypot(x - o.x, z - o.z) < (o.r1 || o.r || Math.hypot(o.hw, o.hd)) + pad && !(o.r1 && Math.hypot(x - o.x, z - o.z) < o.r0 - pad));
  for (let i = 0; i < 520; i++) {
    const x = (hash2(i, 1, 221) * 2 - 1) * (FIELD_HALF + 6);
    const z = (hash2(i, 2, 221) * 2 - 1) * (FIELD_HALF + 6);
    if (wayNear(x, z) < 2.4 || !open(x, z, 0.6) || valeRise(x, z) < -0.2 && Math.hypot(x, z) < MOAT.r1 + 1) continue;
    tufts[i % 2].push([x, z, i * 1.3, 0.8 + hash2(i, 3, 221) * 0.9]);
  }
  const seams = [...WORKS.map((w) => [w.x, w.z, 15, 12]), [0, 0, 60, 26], [52, -52, 13, 16]];
  seams.forEach(([sx, sz, r, count], s) => {
    for (let i = 0; i < count; i++) {
      const a = hash2(i, s, 231) * TAU;
      const d = 4.4 + hash2(i, s, 232) * (r - 4.4);
      const [x, z] = [sx + Math.cos(a) * d, sz + Math.sin(a) * d];
      if (Math.max(Math.abs(x), Math.abs(z)) > FIELD_HALF || wayNear(x, z) < 1.8 || !open(x, z, 1) || WORKS.some((w) => Math.hypot(x - w.x, z - w.z) < STANDARD_REACH + 0.8)) continue;
      if (valeRise(x, z) < -0.2 && Math.hypot(x, z) < MOAT.r1 + 1) continue;
      glassSpots[i % 2].push([x, z, i * 2.3, 0.5 + hash2(i, s, 233) * 0.5, -0.04]);
    }
  });
  for (const k of [0, 1]) {
    scatter(group, mats, partsOf(shards(k + 1)), glassSpots[k], 'vale-gateglass');
    scatter(group, mats, partsOf(tuft(k, snow)), tufts[k], 'vale-heather');
  }

  /* The five standards, and the hearthfires of the works. */
  const pole = partsOf(standardPole());
  const standards = WORKS.map((w, k) => {
    place(group, mats, pole, w.x, w.z, k === 2 ? Math.PI / 4 : 0);
    const cloth = clothMesh(time);
    cloth.material.uniforms.uSeed.value = k * 1.7;
    cloth.position.set(CX + w.x, yAt(w.x, w.z) + 44 * V, CZ + w.z + (k === 2 ? 0 : 0.14));
    cloth.rotation.y = k === 2 ? Math.PI / 4 : 0;
    const ring = reachRing();
    ring.position.set(CX + w.x, yAt(w.x, w.z) + 0.06, CZ + w.z);
    group.add(cloth, ring);
    const hearths = (w.fires || [w.fire, w.fire]).map((f, team) => {
      if (w.fire && team) return null;
      place(group, mats, hearthParts, f.x, f.z, k + team);
      const at = { x: CX + f.x, y: yAt(f.x, f.z), z: CZ + f.z };
      const flame = fireField([{ ...at, y: at.y + 0.15, w: 1.3, h: 1.8 }], time, 'vale-hearthfire');
      const glow = haloField([{ ...at, y: at.y + 0.9, r: 2.6, color: 0xffa040, k: 0.32, flicker: 0.3 }], time, 'vale-hearthglow');
      flame.visible = glow.visible = false;
      group.add(flame, glow);
      return { flame, glow, light: { ...at, y: at.y + 1.4, color: 0xffa040 } };
    });
    return { work: w, cloth, ring, hearths, shown: '' };
  });
  // The beacon burns for whoever holds the Crag.
  const beaconAt = FIELD.obstacles.find((o) => o.piece === 'beacon');
  const top = { x: CX + beaconAt.x, y: yAt(beaconAt.x, beaconAt.z) + 41 * GV, z: CZ + beaconAt.z };
  const beaconFire = fireField([{ ...top, w: 2.4, h: 3.2 }], time, 'vale-beacon');
  const beaconGlow = haloField([{ ...top, y: top.y + 1.4, r: 5.5, color: 0xffa040, k: 0.4, flicker: 0.3 }], time, 'vale-beaconglow');
  beaconFire.visible = beaconGlow.visible = false;
  group.add(beaconFire, beaconGlow);

  group.add(fireField(fires, time, 'vale-fires'), haloField(halos, time, 'vale-halos'), moteField(motes, time, 'vale-motes'));
  if (smokes.length) group.add(smokeField(smokes, { low: 0x4a4440, high: 0x8a8684, k: 0.75 }, time, 'vale-smoke'));
  if (steams.length) group.add(smokeField(steams, { low: 0xf2f4f6, high: 0xffffff, k: 0.45 }, time, 'vale-steam'));
  const flakes = snow ? longSnow(time) : null;
  if (flakes) group.add(flakes);

  const colour = new THREE.Color();
  const lit = [];
  const all = { list: lights };
  /** What World 1 says of the works: `{ id, owner, claim }` each (owner and claim a team, or null). */
  const tell = (works) => {
    lit.length = 0;
    for (const s of standards) {
      const w = works?.find((x) => x.id === s.work.id) || { owner: null, claim: null };
      const key = `${w.owner}/${w.claim}`;
      const flying = w.claim ?? w.owner;
      if (s.shown !== key) {
        s.shown = key;
        const u = s.cloth.material.uniforms;
        u.uColor.value.setHex(flying == null ? UNHELD : CLOTH[flying]);
        // Half up while they are only claimed, right up once the works are held, hanging slack with nobody's on it.
        u.uUp.value = w.claim != null ? 0.62 : w.owner != null ? 1 : 0.34;
        u.uFlash.value = w.claim != null ? 1 : 0;
        s.ring.material.color.copy(colour.setHex(flying == null ? UNHELD : CLOTH[flying]));
        s.ring.material.opacity = w.claim != null ? 0.85 : 0.5;
        s.hearths.forEach((h, team) => {
          if (!h) return;
          const on = w.owner != null && w.claim == null && (s.work.fire ? true : w.owner === team);
          h.flame.visible = h.glow.visible = on;
        });
        if (s.work.id === 'crag') beaconFire.visible = beaconGlow.visible = w.owner != null;
      }
      for (const h of s.hearths) if (h?.flame.visible) lit.push(h.light);
    }
    all.list = lit.length ? [...lights, ...lit] : lights;
  };
  tell(null);

  return {
    id: FIELD.id, group, weather, mood: MOODS[snow ? 'snow' : 'clear'],
    get lights() { return all.list; },
    tell,
    /** Called every frame: the snow keeps round whoever is watching. */
    tick(dt, at) { if (flakes && at) flakes.userData.at.set(at.x, at.y, at.z); },
    // What a coliseum has and the vale has not: power shrines, and a crowd.
    shrines: { lamps: [], tell() {}, tick() {}, group: null },
  };
}

/** The vale from over it, for the map a hunter carries: a square canvas, north up. */
export function paintValeMap(size = 192, snow = false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const span = FIELD_HALF * 2 + 8;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const lx = ((i + 0.5) / size - 0.5) * span;
    const lz = ((j + 0.5) / size - 0.5) * span;
    let c = valeColour(lx, lz, snow);
    const h = valeRise(lx, lz);
    if (Math.hypot(lx, lz) < MOAT.r1 + 1 && h < MOAT.level) c = 0x4f8fb4;
    else c = shade(c, 0.86 + Math.max(-0.2, Math.min(0.3, h * 0.045)));
    for (const o of FIELD.near(lx, lz)) {
      if (o.kind === 'pit' || o.piece === 'tree') continue;
      const d = Math.hypot(lx - o.x, lz - o.z);
      if (o.r1 ? d >= o.r0 && d <= o.r1 && inTurn(o, lx, lz) : d < (o.r || Math.min(o.hw, o.hd) + 0.4)) c = o.piece === 'palisade' ? 0x5a4028 : 0x4a4844;
    }
    const k = (j * size + i) * 4;
    img.data[k] = (c >> 16) & 255;
    img.data[k + 1] = (c >> 8) & 255;
    img.data[k + 2] = c & 255;
    img.data[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
/** How many metres of the vale the map shows, edge to edge. */
export const VALE_MAP_SPAN = FIELD_HALF * 2 + 8;

const inTurn = (o, lx, lz) => {
  const a = ((Math.atan2(lz - o.z, lx - o.x) - o.a0) % TAU + TAU) % TAU;
  return a <= o.a1 - o.a0;
};
