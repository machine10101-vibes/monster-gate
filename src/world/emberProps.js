import { RNG, VoxelModel, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { MAGMA } from '../data/magmaLord.js';
import { vnoise } from '../data/denPlans.js';
import { ball, curveSolid, outcrop, prism, ribCage } from './denStone.js';
import { J, blob, bundle } from './models.js';

/**
 * What stands in the Emberdeep (src/world/emberdeep.js), as voxel models: basalt that cooled in columns with the fire
 * still in its joints, black glass, brimstone, ash, and the iron the cinderkin have hung in it. Shaped by seed alone.
 */

const CRUST = { lo: 0x2e2729, hi: 0x776a6a };
const ASH = { lo: 0x5a5458, hi: 0xa9a2a4 };
const IRON = { lo: 0x26242a, hi: 0x6a6872 };
const CHAR = { lo: 0x2c2624, hi: 0x8a7a6a };
const FIRE = MAGMA.fire;
const HI = MAGMA.fireHi;
const DEEP = MAGMA.fireDeep;
const WHITE = MAGMA.white;

const crust = (x, y, z, seed, t = 0.5) => J(mix(CRUST.lo, CRUST.hi, clamp(hash3(x >> 1, y >> 1, z >> 1, seed) * 0.35 + t * 0.6, 0, 1)), x, y, z, seed, 0.09);
const iron = (x, y, z) => J(hash3(x, y, z, 5) > 0.9 ? 0x6a3c24 : mix(IRON.lo, IRON.hi, hash3(x >> 1, y >> 1, z >> 1, 6)), x, y, z, 7, 0.06);
/** Fire at `k` from its cool edge (0) to its heart (1). */
const heatOf = (k) => (k > 0.85 ? WHITE : k > 0.6 ? HI : k > 0.3 ? FIRE : DEEP);

export const buildEmberOutcrop = (seed) => outcrop(seed, { rock: crust, glow: FIRE, glowHi: HI, cover: 0x8a8286 });
export const buildCharredRibs = (seed) => ribCage(seed, { ...CHAR, worn: DEEP, drift: (x, y, z, s) => J(mix(ASH.lo, ASH.hi, hash3(x >> 1, y, z >> 1, s)), x, y, z, s, 0.1), sprout: null });

/** One hexagonal column of cooled rock from y0 to `top`, its joints alight near the foot. */
function column(M, cx, cz, r, y0, top, seed, fire = 1) {
  const joints = [];
  for (let y = y0 + 4 + hash3(seed, 1, 1, 1) * 5; y < top - 2; y += 5 + hash3(seed, Math.floor(y), 2, 1) * 6) joints.push([Math.round(y), hash3(seed, Math.floor(y), 3, 1)]);
  for (let y = y0; y < top; y++) {
    const t = (y - y0) / (top - y0);
    const joint = joints.find(([j]) => j === y);
    const lit = joint && joint[1] < fire * (0.9 - t * 0.75);
    const block = joints.filter(([j]) => j <= y).length;
    const slip = (hash3(block, 4, 4, seed) - 0.5) * 0.8;
    for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const dx = x + 0.5 - cx - slip;
      const dz = z + 0.5 - cz - slip * 0.6;
      const h = Math.max(Math.abs(dz), Math.abs(dx) * 0.866 + Math.abs(dz) * 0.5);
      if (h > r) continue;
      if (h < r - 2 && y < top - 1) continue;
      const cap = y === top - 1;
      if (cap && h > r - 0.9 && hash3(x, z, 2, seed) > 0.6) continue;
      if (joint && h > r - 0.9) {
        if (lit) M.set(x, y, z, heatOf(0.75 - t * 0.5 + (hash3(x, y, z, seed) - 0.5) * 0.4), true);
        else M.set(x, y, z, shade(CRUST.lo, 0.7));
        continue;
      }
      const split = fire > 0.4 && t < 0.62 && Math.abs(vnoise((x + z) * 0.24, y * 0.12, seed + 9) - 0.5) < 0.026;
      if (split) M.set(x, y, z, heatOf(0.55 - t * 0.6 + hash3(x, y, z, seed) * 0.3), true);
      else M.set(x, y, z, J(cap ? mix(CRUST.hi, 0xa89c9a, hash3(x >> 1, z >> 1, 3, seed)) : mix(CRUST.lo, CRUST.hi, clamp(0.2 + hash3(block, 6, 1, seed) * 0.4 + (dx + dz > 0 ? 0.16 : 0) + t * 0.12, 0, 1)), x, y, z, seed, 0.07));
    }
  }
}

/** A stand of basalt columns, the tallest in the middle, broken steps of them round it. */
export function buildBasalt(seed, tall = 7) {
  const V = 0.15;
  const H = Math.round(tall / V);
  const S = 34;
  const M = new VoxelModel(S, H + 2, S);
  const c = S / 2;
  const R = 4.3;
  const spots = [[0, 0, 1]];
  for (let k = 0; k < 6; k++) spots.push([Math.cos(k * 1.0472 + 0.5236) * R * 1.75, Math.sin(k * 1.0472 + 0.5236) * R * 1.75, 0.2 + hash3(k, 1, 1, seed) * 0.62]);
  for (let k = 0; k < 5; k++) {
    const a = hash3(k, 2, 1, seed) * 6.283;
    spots.push([Math.cos(a) * R * 2.9, Math.sin(a) * R * 2.9, 0.05 + hash3(k, 3, 1, seed) * 0.1]);
  }
  spots.sort((a, b) => a[2] - b[2]);
  spots.forEach(([dx, dz, h], k) => column(M, c + dx, c + dz, R * (h < 0.16 ? 0.7 : 0.94), 0, Math.max(3, Math.round(H * h)), seed * 13 + k, h < 0.16 ? 0 : 1));
  return bundle([[M, V, c, 0.5, c]]);
}

/** A smoking chimney of crust: a cone built up out of its own spatter, fire in its throat and running down its side. */
export function buildVent(seed, tall = 1.9) {
  const V = 0.115;
  const S = 30;
  const H = Math.round(tall / V);
  const M = new VoxelModel(S, H + 4, S);
  const c = S / 2;
  const run = hash3(seed, 1, 1, 1) * 6.283;
  for (let y = 0; y < H + 3; y++) {
    const t = y / H;
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const a = Math.atan2(z + 0.5 - c, x + 0.5 - c);
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      const lump = (vnoise(a * 2.6 + 9, y * 0.4, seed) - 0.5) * 2.6;
      const r = 12.6 * (1 - Math.min(1, t)) ** 1.35 + 3.6 + lump * (1 - t * 0.4);
      const rim = H + (hash3(Math.floor(a * 3), 1, 1, seed) - 0.6) * 4;
      if (d > r || y > rim) continue;
      const hole = d < r - 1.8;
      if (hole) {
        if (y === H - 3) M.set(x, y, z, heatOf(1 - d / r), true);
        continue;
      }
      const off = Math.abs(((a - run + Math.sin(y * 0.4) * 0.16 + 9.4248) % 6.2832) - 3.1416);
      const flow = off < 0.16 + (1 - t) * 0.1;
      if (flow || (y > rim - 1.4 && hash3(x, y, z, seed) > 0.5)) M.set(x, y, z, heatOf(0.35 + t * 0.5 + (hash3(x, y, z, seed) - 0.5) * 0.3), true);
      else M.set(x, y, z, crust(x, y, z, seed, 0.25 + (1 - t) * 0.4 + lump * 0.1));
    }
  }
  return bundle([[M, V, c, 0.5, c]]);
}

/** Tall thin chimneys standing together, each with a coal in its mouth. */
export function buildSmokers(seed) {
  const V = 0.13;
  const M = new VoxelModel(28, 40, 28);
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + hash3(k, 1, 1, seed);
    const o = k ? 5 + hash3(k, 2, 1, seed) * 4 : 0;
    const h = k ? 10 + hash3(k, 3, 1, seed) * 18 : 35;
    const lean = (hash3(k, 4, 1, seed) - 0.5) * 0.16;
    for (let y = 0; y < h; y++) {
      const r = 3.6 * (1 - y / h) ** 0.8 + 1.5 + (hash3(y >> 1, k, 1, seed) - 0.5) * 0.9;
      const cx = 14 + Math.cos(a) * o + lean * y;
      const cz = 14 + Math.sin(a) * o - lean * y * 0.7;
      ball(M, cx, y, cz, r, y > h - 2 ? (x, yy, z) => crust(x, yy, z, seed, 0.8) : (x, yy, z) => crust(x, yy, z, seed + k, 0.2 + (y / h) * 0.4));
      if (y > h - 2) M.box(cx - 1, y + 1, cz - 1, cx + 1, y + 2, cz + 1, HI, true);
      else if (hash3(y, k, 7, seed) > 0.8) M.set(cx + r * 0.9, y, cz + 1, FIRE, true);
    }
  }
  return bundle([[M, V, 14, 1, 14]]);
}

const GLASS = { lo: 0x15101e, mid: 0x2c2142, hi: 0x5a4880, tip: 0xb6a0dc, dull: true };
/** Lights the fire caught in black glass: thin seams through whatever is in `M` above `from`. */
function catchFire(M, seed, wide = 0.03, from = 3) {
  for (let z = 0; z < M.sz; z++) for (let y = from; y < M.sy; y++) for (let x = 0; x < M.sx; x++) {
    if (!M.get(x, y, z)) continue;
    const v = Math.abs(vnoise((x + z * 0.8) * 0.2, y * 0.11, seed + 60) - 0.5);
    if (v < wide) M.set(x, y, z, heatOf(0.9 - v / wide * 0.6 - (y / M.sy) * 0.3), true);
  }
}

/** Blades of obsidian taller than a hunter, splayed from one root, fire caught in the thick of them. */
export function buildObsidian(seed, tall = 4.6) {
  const V = 0.12;
  const H = Math.round(tall / V);
  const S = 40;
  const M = new VoxelModel(S, H + 4, S);
  const rng = new RNG(seed * 71 + 5);
  const c = S / 2;
  for (let k = 0; k < 9; k++) {
    const a = (k / 8) * 6.283 + rng.range(-0.3, 0.3);
    const main = k === 0;
    prism(M, c + Math.cos(a) * (main ? 0 : 4), 0, c + Math.sin(a) * (main ? 0 : 4), { h: main ? H : H * rng.range(0.3, 0.72), r: main ? 4.2 : rng.range(1.8, 3), dx: main ? 0.05 : Math.cos(a) * rng.range(0.2, 0.52), dz: main ? 0.02 : Math.sin(a) * rng.range(0.2, 0.52), spin: rng.range(0, 3), cut: 0.4 }, GLASS, seed + k);
  }
  catchFire(M, seed);
  blob(M, c, 0, c, 11, 3, 11, (x, y, z) => crust(x, y, z, seed, 0.3), seed, 0.4);
  return bundle([[M, V, c, 0.6, c]]);
}

/** A tree of black glass: the garden's own growth, its boughs all facets and its leaves live coals. */
export function buildGlassTree(seed) {
  const V = 0.13;
  const S = 56;
  const M = new VoxelModel(S, 54, S);
  const rng = new RNG(seed * 97 + 11);
  const c = S / 2;
  const limb = (x, y, z, dx, dy, dz, r, len, deep) => {
    for (let k = 0; k < len; k++) {
      const t = k / len;
      if (k % 5 === 4) {
        dx += rng.range(-0.22, 0.22);
        dz += rng.range(-0.22, 0.22);
      }
      x += dx;
      y += dy;
      z += dz;
      const rr = r * (1 - t * 0.45);
      ball(M, x, y, z, rr, (a, b, d) => J(shade(mix(GLASS.lo, GLASS.hi, clamp(0.25 + (a - x + (d - z)) / rr * 0.3 + (b / 54) * 0.35, 0, 1)), (a + b + d) % 5 === 0 ? 1.5 : 1), a, b, d, seed, 0.06));
      if (hash3(k, deep, 5, seed) > 0.86) M.set(x + rr, y, z, FIRE, true);
    }
    if (deep > 0) for (let k = 0; k < (deep > 1 ? 4 : 3); k++) {
      const a = (k / (deep > 1 ? 4 : 3)) * 6.283 + rng.range(-0.5, 0.5);
      limb(x, y, z, Math.cos(a) * 0.72, rng.range(0.45, 0.85), Math.sin(a) * 0.72, r * 0.56, len * rng.range(0.5, 0.7), deep - 1);
    } else for (let k = 0; k < 7; k++) {
      // Leaves: slivers of glass gone red at the edge, a coal at the heart.
      const a = k * 0.9;
      const lx = x + Math.cos(a) * 2;
      const lz = z + Math.sin(a) * 2;
      M.box(lx, y + (k % 3) - 1, lz, lx + 1, y + (k % 3) + 1, lz + 1, k % 3 ? FIRE : HI, true);
      M.set(lx + Math.cos(a), y + (k % 3), lz + Math.sin(a), DEEP, true);
    }
  };
  limb(c, 0, c, 0.05, 1, -0.03, 3.9, 19, 2);
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + 0.4;
    M.line(c + Math.cos(a) * 2, 5, c + Math.sin(a) * 2, c + Math.cos(a) * 9, 0, c + Math.sin(a) * 9, (x, y, z) => J(GLASS.mid, x, y, z, seed, 0.1), 2);
  }
  blob(M, c, 0, c, 9, 2.4, 9, (x, y, z) => crust(x, y, z, seed, 0.3), seed, 0.5);
  return bundle([[M, V, c, 0.4, c]]);
}

/** Brimstone: crystals of it standing thick on a crust, yellow at the point and rust at the root. */
export function buildBrimstone(seed, tall = 26) {
  const S = 34;
  const M = new VoxelModel(S, tall + 6, S);
  const rng = new RNG(seed * 59 + 3);
  const P = { lo: 0x9a4408, mid: 0xe09a18, hi: 0xffd83a, tip: 0xfff8b4, dull: true };
  const c = S / 2;
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4;
    const o = Math.sqrt(k) * 2.9;
    prism(M, c + Math.cos(a) * o, 1, c + Math.sin(a) * o, { h: tall * (1 - o / 15) * rng.range(0.6, 1.05) + 3, r: rng.range(1.5, 3) * (k ? 1 : 1.2), dx: Math.cos(a) * o * 0.036, dz: Math.sin(a) * o * 0.036, spin: rng.range(0, 3), cut: 0.72 }, P, seed + k);
  }
  // The hearts of the thickest ones are alight.
  for (let z = 0; z < S; z++) for (let y = 1; y < tall * 0.4; y++) for (let x = 0; x < S; x++) if (M.get(x, y, z) && vnoise(x * 0.35 + z * 0.3, y * 0.2, seed + 4) > 0.66 + y * 0.012) M.set(x, y, z, y > 5 ? 0xffc428 : 0xff8a1a, true);
  blob(M, c, 0, c, 14, 3, 14, (x, y, z) => (hash3(x, y, z, seed) > 0.72 ? 0xd8b030 : crust(x, y, z, seed, 0.4)), seed, 0.45);
  return bundle([[M, 0.115, c, 0.8, c]]);
}

/** A drift of ash as high as a hunter's knee or his head, coals winking in it, burnt bones and a burnt hunter's blade. */
export function buildAshHeap(seed) {
  const S = 38;
  const M = new VoxelModel(S, 24, S);
  const c = S / 2;
  const tall = 7 + hash3(seed, 1, 1, 1) * 5;
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const d = Math.hypot((x + 0.5 - c) * 0.95, z + 0.5 - c) / 17;
    const h = Math.max(0, 1 - d) ** 0.9 * tall + (vnoise(x * 0.2, z * 0.2, seed) - 0.45) * 3 * clamp((1.06 - d) * 3, 0, 1);
    if (d > 1.04) continue;
    for (let y = Math.max(0, Math.floor(h) - 2); y < h; y++) {
      const coal = vnoise(x * 0.42, z * 0.42, seed + 3) > 0.7 && hash3(x, y, z, seed) > 0.4;
      M.set(x, y, z, coal ? heatOf(hash3(x, z, 2, seed) * 0.7) : J(mix(ASH.lo, ASH.hi, clamp(y / tall + (vnoise(x * 0.3, z * 0.3, seed + 6) - 0.5) * 0.6, 0, 1)), x, y, z, seed, 0.07), coal);
    }
  }
  const bone = (x, y, z) => J(mix(CHAR.lo, CHAR.hi, clamp(y / 16, 0, 1)), x, y, z, seed, 0.08);
  if (seed % 2) {
    for (let k = 0; k < 5; k++) for (const s of [-1, 1]) for (let q = 0; q < 10; q++) {
      const a = q * 0.24;
      M.set(c - 6 + k * 3, tall * 0.55 + Math.sin(a) * 9, c + s * Math.cos(a - 0.4) * 4.6, bone(k, 6 + q, s));
    }
    M.line(c - 7, tall * 0.6, c, c + 9, tall * 0.7, c, bone, 2);
  } else {
    M.line(c + 5, 2, c + 3, c + 1, 19, c - 1, (x, y, z) => J(0x54525c, x, y, z, seed, 0.06), 2);
    M.line(c - 2, 14, c, c + 5, 16, c, iron, 1);
    ball(M, c + 1, 20, c - 1, 1.4, iron);
  }
  ball(M, c - 7, tall * 0.55, c + 7, 3, bone);
  M.set(c - 8, tall * 0.55, c + 10, DEEP, true);
  M.set(c - 6, tall * 0.55, c + 10, DEEP, true);
  return bundle([[M, 0.105, c, 0.4, c]]);
}

/** A cage on a chain from a crook of iron, what was left in it still smouldering. It hangs to +z. */
export function buildGibbet(seed) {
  const V = 0.115;
  const M = new VoxelModel(26, 66, 40);
  for (let k = 0; k < 9; k++) ball(M, 13 + Math.cos(k * 0.7) * 5, 1.5, 9 + Math.sin(k * 0.7) * 5, 3, (x, y, z) => crust(x, y, z, seed + k, 0.4));
  // The post: a horn of iron, bent over at the top.
  curveSolid(M, (t) => (t < 0.7 ? [13, t * 80, 9 - Math.sin(t * 3) * 1.4] : [13, 56 + Math.sin((t - 0.7) * 5.2) * 6, 9 + (t - 0.7) * 66]), (t) => 2.3 - t * 1.1, ({ x, y, z, t }) => (Math.floor(t * 22) % 5 === 0 ? 0x7a7884 : iron(x, y, z)), 120);
  const cz = 27;
  for (let k = 0; k < 7; k++) {
    const y = 58 - k * 2.4;
    if (k % 2) M.box(12, y - 2, cz - 1, 14, y + 1, cz + 2, iron);
    else M.box(11, y - 2, cz, 16, y + 1, cz + 1, iron);
  }
  for (const [y, r] of [[42, 3], [38, 7], [26, 8], [16, 6]]) for (let k = 0; k < 60; k++) M.set(13 + Math.cos(k * 0.1047) * r, y, cz + Math.sin(k * 0.1047) * r, iron(k, y, 1));
  for (let k = 0; k < 10; k++) {
    const a = k * 0.628;
    for (let y = 16; y < 43; y++) {
      const r = y > 38 ? 7 - (y - 38) : y > 26 ? 7 + (38 - y) / 12 : 6 + (y - 16) / 5;
      M.set(13 + Math.cos(a) * r, y, cz + Math.sin(a) * r, iron(k, y, 2));
    }
  }
  for (let x = 7; x < 20; x++) for (let z = cz - 6; z < cz + 7; z++) if (Math.hypot(x - 13, z - cz) < 6) M.set(x, 16, z, iron(x, 1, z));
  const bone = (x, y, z) => J(mix(0x5a4c40, 0xb8a48a, hash3(x >> 1, y >> 1, z >> 1, seed)), x, y, z, seed, 0.07);
  M.line(13, 18, cz, 12, 29, cz - 1, bone, 1);
  for (let k = 0; k < 4; k++) for (let q = -3; q <= 3; q++) M.set(13 + q, 22 + k * 2, cz + 2 - Math.abs(q) * 0.6, bone(q, k, 1));
  ball(M, 13, 32, cz + 0.5, 2.6, bone);
  for (const s of [-1, 1]) {
    M.set(13 + s, 32, cz + 3, FIRE, true);
    M.line(13 + s * 3, 28, cz, 13 + s * 6, 21, cz + 5, bone, 1);
    M.line(13 + s, 18, cz, 13 + s * 3, 10, cz + 4, bone, 1);
  }
  return bundle([[M, V, 13, 0.5, 9]]);
}

/** Where slag comes down: a buttress of crust split from lip to foot, a basin under it. Its back is to -z; the fall is drawn apart. */
export function buildSlagChute(seed) {
  const V = 0.18;
  const Wd = 34;
  const H = 46;
  const T = 26;
  const M = new VoxelModel(Wd, H, T);
  const c = Wd / 2;
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const wide = 15 - t * 5 + (vnoise(y * 0.2, 1, seed) - 0.5) * 4;
    for (let z = 0; z < 12; z++) for (let x = 0; x < Wd; x++) {
      const dx = x + 0.5 - c;
      const groove = Math.abs(dx) < 4.4 + (1 - t) * 1.4;
      const deep = (groove ? 3.4 : 8.6 - t * 3.4) + (hash3(x >> 1, y >> 2, 1, seed) - 0.5) * 2;
      if (Math.abs(dx) > wide || z > deep || (z < deep - 3 && y < H - 3)) continue;
      if (y > H - 5 && !groove && hash3(x >> 1, 1, z >> 1, seed) > 0.5) continue;
      const lip = !groove && Math.abs(dx) < 6.6 + (1 - t) * 1.4 && z > deep - 2;
      if (lip && hash3(x, y >> 1, z, seed) > 0.45) M.set(x, y, z, heatOf(0.2 + hash3(x, y, z, seed) * 0.5), true);
      else M.set(x, y, z, crust(x, y, z, seed, 0.2 + (y % 7 < 1 ? -0.2 : 0.15) + t * 0.2));
    }
  }
  // The lip it spills over, and the basin it falls in, crusted at the rim.
  for (let x = c - 7; x < c + 7; x++) for (let z = 0; z < 7; z++) M.set(x, H - 5 + (hash3(x, z, 1, seed) > 0.5 ? 1 : 0), z, z > 4 ? heatOf(0.6) : crust(x, 1, z, seed, 0.7), z > 4);
  for (let z = 4; z < T; z++) for (let x = 0; x < Wd; x++) {
    const d = Math.hypot((x + 0.5 - c) / 12.4, (z + 0.5 - 13) / 11);
    if (d > 1.12 + (hash3(x >> 1, z >> 1, 2, seed) - 0.5) * 0.2) continue;
    if (d < 0.78) {
      const v = vnoise(x * 0.3, z * 0.3, seed + 8);
      M.set(x, 2, z, v > 0.68 ? 0x3a1a10 : heatOf(clamp(1.05 - d + (v - 0.5) * 0.8, 0, 1)), v <= 0.68);
    } else for (let y = 0; y < 3 + hash3(x >> 1, z >> 1, 4, seed) * 3.4; y++) M.set(x, y, z, crust(x, y, z, seed, 0.5));
  }
  return bundle([[M, V, c, 0.5, 2]]);
}

/** The rim of a pool of fire four metres across: slabs of crust heaved up round it. The fire is drawn apart. */
export function buildPoolRim(seed) {
  const S = 56;
  const M = new VoxelModel(S, 10, S);
  const c = S / 2;
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const a = Math.atan2(z + 0.5 - c, x + 0.5 - c);
    const d = Math.hypot(x + 0.5 - c, z + 0.5 - c) * 0.125;
    const slab = Math.floor((a + 3.1416) * 2.4 + seed);
    const inner = 1.55 + hash3(slab, 1, 1, seed) * 0.22;
    const outer = 2.72 + hash3(slab, 2, 1, seed) * 0.62;
    if (d < inner || d > outer) continue;
    const gap = Math.abs(((a + 3.1416) * 2.4 + seed) % 1 - 0.5) > 0.44;
    const h = gap ? 1 : 2 + hash3(slab, 3, 1, seed) * 4 * (1 - (d - inner) / (outer - inner)) + 1;
    for (let y = 0; y < h; y++) M.set(x, y, z, gap && d < inner + 0.7 ? heatOf(0.45) : crust(x, y, z, seed + slab, y > h - 1.2 ? 0.75 : 0.35), gap && d < inner + 0.7);
  }
  return bundle([[M, 0.125, c, 0.4, c]]);
}

/** A standing stone of basalt split by the fire from foot to crown, the marks of the cinderkin burning on it. Faces +z. */
export function buildMonolith(seed, tall = 9) {
  const V = 0.16;
  const H = Math.round(tall / V);
  const M = new VoxelModel(26, H + 14, 22);
  const c = 13;
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const hw = 7.6 - t * 2.2 + (hash3(Math.floor(y / 6), 1, 1, seed) - 0.5) * 1.4;
    const hd = 5.6 - t * 1.6;
    for (let z = 0; z < 22; z++) for (let x = 0; x < 26; x++) {
      const dx = (x + 0.5 - c) / hw;
      const dz = (z + 0.5 - 10) / hd;
      const h = Math.max(Math.abs(dx), Math.abs(dx) * 0.5 + Math.abs(dz) * 0.92);
      if (h > 1 || (h < 0.6 && y < H - 3)) continue;
      const seam = Math.abs(x + 0.5 - c - (vnoise(y * 0.16, 2, seed) - 0.5) * 6);
      const front = dz > 0.3;
      if (front && seam < 1.5 - t * 0.6 && t > 0.04 && t < 0.95) M.set(x, y, z - 1, heatOf(1 - seam * 0.4 - Math.abs(t - 0.4) * 0.5), true);
      else M.set(x, y, z, J(mix(CRUST.lo, CRUST.hi, clamp(0.18 + hash3(Math.floor(y / 6), 3, 1, seed) * 0.4 + (y % 6 === 0 ? -0.25 : 0) + (dx > 0.3 ? 0.18 : 0), 0, 1)), x, y, z, seed, 0.07));
    }
  }
  // Marks burnt either side of the split.
  const face = (x, y) => {
    for (let z = 21; z >= 0; z--) if (M.get(x, y, z)) return z;
    return null;
  };
  const MARKS = ['101111101', '111100111', '010111010', '111010111', '101010101', '110111011'];
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const m = MARKS[(k + seed + (s > 0 ? 2 : 0)) % 6];
    for (let q = 0; q < 9; q++) {
      const X = Math.round(c + s * 4 - 1.5 + (q % 3));
      const Y = Math.round(H * (0.2 + k * 0.14)) + 2 - Math.floor(q / 3);
      const z = face(X, Y);
      if (m[q] === '1' && z !== null) M.set(X, Y, z, k % 2 ? FIRE : HI, true);
    }
  }
  // Horns of crust at the crown.
  for (const s of [-1, 1]) for (let k = 0; k < 20; k++) ball(M, c + s * (3 + Math.sin(k * 0.13) * 6 - k * 0.12), H - 3 + k * 0.75, 10, 2.5 * (1 - k / 22) + 0.4, (x, y, z) => (k % 5 === 4 ? shade(CRUST.lo, 0.8) : crust(x, y, z, seed, 0.5)));
  for (let k = 0; k < 8; k++) ball(M, c + Math.cos(k * 0.785) * 9, 1.4, 10 + Math.sin(k * 0.785) * 7.6, 2.4 + hash3(k, 1, 2, seed), (x, y, z) => crust(x, y, z, seed + k, 0.4));
  return bundle([[M, V, c, 0.5, 10]]);
}

/** A great iron bowl on three clawed legs, chains slung between them, coals heaped in it. The flame is drawn apart, at 2 m. */
export function buildBrazier(seed) {
  const V = 0.095;
  const S = 30;
  const M = new VoxelModel(S, 27, S);
  const c = S / 2;
  for (let k = 0; k < 3; k++) {
    const a = k * 2.0944 + 0.5236;
    curveSolid(M, (t) => [c + Math.cos(a) * (12 - Math.sin(t * 3) * 4.5 - t * 3), t * 15, c + Math.sin(a) * (12 - Math.sin(t * 3) * 4.5 - t * 3)], (t) => 1.5 - t * 0.3, ({ x, y, z }) => iron(x, y, z), 40);
    for (let q = 0; q < 12; q++) {
      const b = a + (q / 11) * 2.0944;
      M.set(c + Math.cos(b) * 7.4, 9 - Math.sin((q / 11) * 3.1416) * 3.4, c + Math.sin(b) * 7.4, iron(q, k, 3));
    }
    // A horned face on the bowl over each leg.
    const [fx, fz] = [c + Math.cos(a) * 10.6, c + Math.sin(a) * 10.6];
    ball(M, fx, 18, fz, 2, 0x7a7884);
    const [px, pz] = [-Math.sin(a), Math.cos(a)];
    for (const s of [-1, 1]) {
      M.set(fx + px * s + Math.cos(a) * 1.8, 18, fz + pz * s + Math.sin(a) * 1.8, HI, true);
      M.line(fx + px * s * 2, 19, fz + pz * s * 2, fx + px * s * 3.4, 23, fz + pz * s * 3.4, 0x8a8894, 1);
    }
  }
  for (let y = 0; y < 7; y++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
    const r = 5.4 + Math.sqrt(y) * 2.35;
    if (d > r) continue;
    if (d > r - 1.5 || y === 0) M.set(x, 14 + y, z, y === 6 ? 0x807e8a : iron(x, y, z));
    else if (y === 5) for (let q = 0; q < 1 + hash3(x >> 1, z >> 1, 1, seed) * 3; q++) M.set(x, 14 + y + q, z, hash3(x >> 1, q, z >> 1, seed) > 0.42 ? heatOf(1 - d / 12) : 0x2a1a16, hash3(x >> 1, q, z >> 1, seed) > 0.42);
  }
  return bundle([[M, V, c, 0, c]]);
}

/** The Magma Lord's anvil: a block a hunter could not see over, a blade on it still white from the fire, tongs and a quench trough. */
export function buildAnvil(seed) {
  const V = 0.12;
  const M = new VoxelModel(44, 26, 26);
  const box = (x0, y0, z0, x1, y1, z1, tone) => {
    for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const e = (x === x0 || x === x1 - 1) + (y === y0 || y === y1 - 1) + (z === z0 || z === z1 - 1);
      if (e === 0 || (e === 3 && y1 - y0 > 2)) continue;
      M.set(x, y, z, J(shade(mix(IRON.lo, IRON.hi, tone), e > 1 ? 1.25 : 1), x, y, z, seed, 0.06));
    }
  };
  for (let k = 0; k < 9; k++) ball(M, 13 + (k % 3) * 8, 2, 7 + Math.floor(k / 3) * 6, 5, (x, y, z) => crust(x, y, z, seed + k, 0.35));
  box(13, 5, 7, 31, 8, 19, 0.3);
  box(16, 8, 9, 28, 13, 17, 0.2);
  box(11, 13, 6, 33, 18, 20, 0.6);
  for (let k = 0; k < 11; k++) for (let y = 0; y < 5 - k * 0.3; y++) for (let z = 0; z < 12 - k; z++) M.set(33 + k, 17 - y, 7 + k * 0.5 + z, J(mix(IRON.lo, IRON.hi, 0.55), k, y, z, seed, 0.06));
  // The blade: white at the point, red at the tang, sparks of scale round it.
  for (let x = 4; x < 34; x++) for (let z = -2; z <= 2; z++) if (Math.abs(z) < 2.4 - Math.max(0, x - 27) * 0.34) M.set(x, 18, 13 + z, heatOf(clamp((x - 3) / 26, 0.1, 1)), x > 6);
  for (let k = 0; k < 20; k++) M.set(10 + hash3(k, 1, 1, seed) * 24, 18, 7 + hash3(k, 2, 1, seed) * 12, k % 2 ? FIRE : 0x1c1818, k % 2 === 1);
  M.line(2, 19, 13, 9, 19, 12, iron, 2);
  // The hammer leant on it.
  M.line(8, 0, 22, 12, 19, 20, 0x5a3a28, 2);
  M.box(8, 17, 17, 17, 23, 24, (x, y, z) => iron(x, y, z));
  M.box(16, 18, 18, 18, 22, 23, HI, true);
  return bundle([[M, V, 22, 0.4, 13]]);
}

/** Chains as thick as a hunter's arm, hung over a wall's edge with hooks on them. Hangs from y 0, its back to -z. */
export function buildChains(seed) {
  const H = 48;
  const M = new VoxelModel(24, H, 7);
  for (let k = 0; k < 3; k++) {
    const x = 5 + k * 7;
    const len = 18 + hash3(k, 1, 1, seed) * 26;
    for (let y = 0; y < len; y++) {
      const link = Math.floor(y / 4);
      const q = y % 4;
      const Y = H - 1 - y;
      if (link % 2) M.box(x, Y, 1, x + 1, Y + 1, 4, (a, b, c) => (q === 0 || q === 3 || c === 1 || c === 3 ? iron(a, b, c) : null));
      else for (let a = -1; a <= 1; a++) if (q === 0 || q === 3 || a) M.set(x + a, Y, 2, iron(a, Y, 2));
    }
    const Y = H - 1 - Math.floor(len);
    if (k % 2) {
      M.box(x - 2, Y - 6, 1, x + 3, Y, 4, (a, b, c) => (b === Y - 3 ? HI : iron(a, b, c)));
    } else for (let a = 0; a < 9; a++) M.set(x + Math.sin(a * 0.5) * 3, Y - 1 - (1 - Math.cos(a * 0.5)) * 2.4, 2, iron(a, 1, 1));
  }
  return bundle([[M, 0.1, 12, H - 1, 1]]);
}

/** One horn of a fire curtain's gateway: columns of basalt grown up into a hooked tusk, bands of fire round it. Hooks toward +x, looks to -z. */
export function buildWardHorn(seed) {
  const V = 0.16;
  const M = new VoxelModel(34, 60, 28);
  for (let k = 0; k < 7; k++) {
    const a = k * 0.898;
    column(M, 12 + Math.cos(a) * 7.4, 14 + Math.sin(a) * 7.4, 3.9, 0, Math.round(9 + hash3(k, 1, 1, seed) * 17), seed * 5 + k, 1);
  }
  curveSolid(M, (t) => [12 + Math.sin(t * 1.7) ** 3 * 15, 2 + t * 54 - t * t * 4, 14], (t) => 6.6 * (1 - t) ** 0.72 + 0.7, ({ x, y, z, t, d, r, dz }) => {
    const band = [0.26, 0.44, 0.6, 0.74].some((k) => Math.abs(t - k) < 0.013);
    if (band) return [heatOf(0.7 - t * 0.3 + hash3(x, y, z, seed) * 0.3), true];
    const seam = dz < -r * 0.4 && Math.abs(vnoise(x * 0.2, y * 0.12, seed + 3) - 0.5) < 0.05;
    if (seam && d > r - 1.5) return [heatOf(0.5 + hash3(x, y, z, seed) * 0.4), true];
    return J(mix(CRUST.lo, CRUST.hi, clamp(0.25 + (Math.floor(t * 26) % 2) * 0.16 + t * 0.35, 0, 1)), x, y, z, seed, 0.08);
  }, 120);
  // Thorns of black glass up its back.
  for (let k = 0; k < 5; k++) for (let q = 0; q < 8; q++) ball(M, 12 + Math.sin((0.36 + k * 0.11) * 1.7) ** 3 * 15 - 6 * (0.64 - k * 0.11) ** 0.72 - q * 0.8 + 1, 21 + k * 5.4 + q * 0.7, 14 + (k % 2 ? 2 : -2), 1.9 - q * 0.21, (x, y, z) => J(mix(GLASS.mid, GLASS.tip, q / 9), x, y, z, seed, 0.06));
  return bundle([[M, V, 12, 0.6, 14]]);
}

/** The skull hung between the horns: basalt, tusked, fire in its eyes and behind its teeth. Looks to -z; hangs from its middle. */
export function buildWardSkull(seed) {
  const V = 0.13;
  const M = new VoxelModel(40, 30, 24);
  const c = 20;
  const S = (x, y, z) => crust(x, y, z, seed, clamp(0.35 + (y - 8) / 34, 0, 1));
  ball(M, c, 17, 13, 9, S);
  M.box(c - 6, 4, 4, c + 6, 12, 14, S);
  M.box(c - 8, 14, 3, c + 8, 17, 7, S);
  for (const s of [-1, 1]) {
    ball(M, c + s * 4, 12.4, 5, 2.4, (x, y, z) => heatOf(1 - Math.hypot(x - c - s * 4, y - 12) * 0.24), true);
    curveSolid(M, (t) => [c + s * (8 + Math.sin(t * 2.2) * 9), 20 + t * 9 - Math.sin(t * 3) * 3, 13 - t * 4], (t) => 2.8 * (1 - t) + 0.5, ({ x, y, z, t }) => J(Math.floor(t * 14) % 3 ? 0x5a4c4a : 0x2c2426, x, y, z, seed, 0.06), 40);
    for (let k = 0; k < 6; k++) ball(M, c + s * (5 + k * 0.2), 5 + k, 3 - k * 0.1, 1.2 - k * 0.1, 0xa8988a);
  }
  for (let x = c - 5; x < c + 5; x++) M.box(x, 4, 3, x + 1, x % 2 ? 6 : 8, 4, x % 2 ? HI : 0x8a7c72, x % 2 === 1);
  M.box(c - 1, 8, 3, c + 1, 10, 4, DEEP, true);
  return bundle([[M, V, c, 14, 12]]);
}

/**
 * The Crucible: a basin of basalt eleven metres across, stepped and ribbed, teeth of crust round its lip and channels
 * cut through it for the fire to run out by. The fire in it is drawn apart, at 1.5 m. Faces +z.
 */
export function buildCrucible() {
  const V = 0.17;
  const Wd = 72;
  const T = 60;
  const M = new VoxelModel(Wd, 30, T);
  const cx = Wd / 2;
  const cz = T / 2;
  const seed = 5;
  const spouts = [0.5, 1.1, Math.PI / 2, Math.PI - 1.1, Math.PI - 0.5];
  for (let z = 0; z < T; z++) for (let x = 0; x < Wd; x++) {
    const ex = (x + 0.5 - cx) / 33;
    const ez = (z + 0.5 - cz) / 27;
    const d = Math.hypot(ex, ez);
    if (d > 1) continue;
    const a = Math.atan2(ez, ex);
    const spout = spouts.some((s) => Math.abs(a - s) < 0.07);
    const seg = Math.floor(((a + Math.PI) / 6.2832) * 24);
    const high = d < 0.72 ? 0 : d < 0.86 ? 11 + (seg % 2) : d < 0.94 ? 7 : 3;
    if (!high) {
      if (d > 0.66) M.set(x, 7, z, DEEP, true);
      continue;
    }
    const h = spout ? Math.min(high, 8) : high;
    for (let y = 0; y < h; y++) {
      const joint = y === 6 || Math.abs(((a + Math.PI) / 6.2832) * 24 - seg) < 0.05;
      if (spout && y === h - 1) M.set(x, y, z, heatOf(0.55 + hash3(x, z, 1, seed) * 0.4), true);
      else if (joint && d > 0.86 && hash3(seg, y >> 2, 1, seed) > 0.4) M.set(x, y, z, heatOf(0.2 + hash3(x, y, z, seed) * 0.4), true);
      else M.set(x, y, z, crust(x, y, z, seed, y === h - 1 ? 0.8 : 0.25 + (seg % 2) * 0.2));
    }
  }
  for (let k = 0; k < 24; k += 1) {
    const a = -Math.PI + ((k + 0.5) / 24) * 6.2832;
    if (spouts.some((s) => Math.abs(a - s) < 0.17)) continue;
    const bx = cx + Math.cos(a) * 33 * 0.8;
    const bz = cz + Math.sin(a) * 27 * 0.8;
    const n = k % 2 ? 11 : 16;
    for (let q = 0; q < n; q++) {
      const t = q / n;
      ball(M, bx + Math.cos(a) * Math.sin(t * 2) * 3.4 - Math.cos(a) * t * t * 4, 10 + q * 0.95, bz + Math.sin(a) * Math.sin(t * 2) * 3.4 - Math.sin(a) * t * t * 4, 2.5 * (1 - t) + 0.4, (x, y, z) => (q === 3 ? FIRE : crust(x, y, z, seed + k, 0.3 + t * 0.5)), q === 3);
    }
  }
  return bundle([[M, V, cx, 0.4, cz]]);
}

/** Ash and cinders on the floor, flat enough to walk over. */
export function buildCinders(seed) {
  const S = 34;
  const M = new VoxelModel(S, 3, S);
  for (let k = 0; k < 120; k++) {
    const a = hash3(k, 1, 1, seed) * 6.283;
    const r = Math.sqrt(hash3(k, 2, 1, seed)) * 15;
    const x = S / 2 + Math.cos(a) * r;
    const z = S / 2 + Math.sin(a) * r;
    const lit = hash3(k, 3, 1, seed) > 0.84;
    const w = 1 + Math.floor(hash3(k, 4, 1, seed) * 2.4);
    M.box(x, 0, z, x + w, 1 + (w > 2 ? 1 : 0), z + w, lit ? heatOf(hash3(k, 5, 1, seed) * 0.8) : (a1, b1, c1) => J(mix(ASH.lo, ASH.hi, hash3(k, 6, 1, seed)), a1, b1, c1, seed, 0.1), lit);
  }
  return bundle([[M, 0.09, S / 2, 0, S / 2]]);
}
