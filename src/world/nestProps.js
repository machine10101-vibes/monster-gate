import { RNG, VoxelModel, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { BUDGE } from '../data/budge.js';
import { vnoise } from '../data/denPlans.js';
import { ball, castCalm, curveSolid, outcrop, ribCage, rootFall } from './denStone.js';
import { J, blob } from './models.js';
import * as K from './treeKit.js';

/**
 * What stands on the Budge Nest's mountain: the nest itself, woven of whole trees, its eggs and the horns over its
 * mouth; wind-bent pines, stone lanterns and claw-marked rock along the climb; the ranges beyond the cloud.
 * Everything is drawn from fixed seeds, so it is the same for every hunter.
 */

const BARK = { lo: 0x35241a, mid: 0x6a4a2e, hi: 0xa07c50, pale: 0xcdb084 };
const MOSS = { lo: 0x2c4a22, mid: 0x55802e, hi: 0x9cc04a };
const HORN = { lo: 0x5e4a30, hi: 0xf0e2ba };
const ROCK = { lo: 0x565a60, mid: 0x82868a, hi: 0xb4b4ae };
const JADE = { lo: 0x0e4a3e, mid: 0x1f8a68, hi: 0x6cd49a };

const bark = (x, y, z, seed, t = 0.5) => {
  const furrow = vnoise((x + z) * 0.55, y * 0.12 + x * 0.05, seed);
  return J(furrow < 0.3 ? BARK.lo : mix(BARK.mid, BARK.hi, clamp(t * 0.7 + (furrow - 0.5) * 0.8, 0, 1)), x, y, z, seed, 0.06);
};
const mossy = (x, y, z, seed) => J(mix(mix(MOSS.lo, MOSS.mid, vnoise(x * 0.4, z * 0.4, seed)), MOSS.hi, hash3(x >> 1, y >> 1, z >> 1, seed + 3) * 0.7), x, y, z, seed, 0.08);
/** Grey mountain rock in thin beds, paler toward the top. */
const stone = (x, y, z, seed, t = 0.5) => {
  const bed = Math.floor((y + vnoise(x * 0.1, z * 0.1, seed) * 5) / 3);
  const c = mix(mix(ROCK.lo, ROCK.mid, hash3(bed, 1, 2, seed)), ROCK.hi, clamp(t * 0.6, 0, 1));
  return J((y + Math.floor(vnoise(x * 0.12, z * 0.12, seed) * 4)) % 5 === 0 ? shade(c, 0.76) : c, x, y, z, seed, 0.05);
};
const horn = (x, y, z, seed, t) => J(mix(HORN.lo, HORN.hi, clamp(t, 0, 1)), x, y, z, seed, 0.05);

/** One long feather from (x, y, z), lying along (dx, dy, dz) and arched by its own weight. */
function feather(M, x, y, z, dx, dy, dz, len, seed) {
  const sx = -dz;
  const sz = dx;
  const n = Math.hypot(sx, sz) || 1;
  for (let k = 0; k <= len * 2; k++) {
    const t = k / (len * 2);
    const px = x + dx * len * t;
    const py = y + dy * len * t - t * t * len * 0.28;
    const pz = z + dz * len * t;
    const wide = Math.sin(Math.min(1, t * 1.2 + 0.08) * Math.PI) ** 0.7 * len * 0.15;
    for (let w = -Math.ceil(wide); w <= wide; w++) {
      const split = Math.abs(w) > 0 && hash3(k >> 1, w, 3, seed) > 0.9;
      if (split) continue;
      const c = w === 0 ? 0xf4ecd0 : t > 0.76 ? JADE.lo : t > 0.6 ? JADE.hi : mix(0xf2f4e4, 0xb8dcae, Math.abs(w) / (wide + 0.5));
      M.set(px + (sx / n) * w, py, pz + (sz / n) * w, J(c, k, w, 1, seed, 0.05));
    }
  }
}

/**
 * A length of the nest's wall: whole boughs wound over and under one another round a core of packed twigs, mossed on
 * top, broken ends and feathers standing out of it. Runs along x with its bow outward, to +z; `R` is the ring's radius in metres.
 */
export function buildNestRun(seed, R = 11.5) {
  const V = 0.125;
  const L = 52;
  const H = 42;
  const T = 44;
  const M = new VoxelModel(L, H, T);
  const zc = 22;
  const bow = (x) => ((x - L / 2) * V) ** 2 / (2 * R) / V;
  const ry = (x) => 14 + (vnoise(x * 0.09, 2, seed) - 0.5) * 3;
  // The core: twigs and mud, dark, so nothing shows through the weave.
  for (let x = 0; x < L; x++) for (let z = 0; z < T; z++) for (let y = 0; y < H; y++) {
    const u = (z + 0.5 - zc + bow(x)) / 11;
    const v = (y - 10) / (ry(x) * 0.86);
    if (u * u + (v > 0 ? v * v : 0) > 1) continue;
    const twig = hash3((x + y) >> 2, (y - z) >> 1, z >> 2, seed);
    M.set(x, y, z, J(twig > 0.7 ? 0x7c5c36 : twig > 0.4 ? 0x4a3422 : 0x2e2016, x, y, z, seed, 0.08));
  }
  // The boughs, wound both ways.
  for (let k = 0; k < 17; k++) {
    const way = k % 2 ? 1 : -1;
    const start = (k / 17) * Math.PI * 2 + hash3(k, 1, 1, seed) * 0.3;
    const turn = way * (1.5 + hash3(k, 2, 1, seed) * 1.3);
    const fat = 2 + hash3(k, 3, 1, seed) * 1.6;
    const over = 0.8 + (k % 3) * 1.5;
    const tone = 0.2 + hash3(k, 4, 1, seed) * 0.8;
    curveSolid(M, (t) => {
      const x = t * (L + 4) - 2;
      const a = start + t * turn;
      const rise = Math.sin(t * Math.PI * 3 + k) * 0.8;
      return [x, 10 + Math.sin(a) * (ry(x) + over + rise), zc - bow(x) + Math.cos(a) * (11.6 + over + rise)];
    }, (t) => fat * (0.86 + Math.sin(t * 9 + k) * 0.14), ({ x, y, z, t, d, r, dy, dz }) => {
      if (d > r) return null;
      const lit = clamp(0.5 + dy / (r * 2), 0, 1);
      if (dy > r * 0.3 && y > 15 && vnoise(x * 0.13 + 4, z * 0.13, seed + 30) > 0.52) return mossy(x, y, z, seed);
      // Lit along its back and dark where it dips under the next, so each bough reads by itself.
      const grain = vnoise(t * 40, Math.atan2(dy, dz) * 1.6, seed + k) > 0.66 ? 0.72 : 1;
      return J(shade(mix(BARK.lo, mix(0x8a5c34, 0xc09a68, tone), clamp(lit * 1.25 - 0.12, 0, 1)), grain), x, y, z, seed, 0.04);
    }, 90);
  }
  const rng = new RNG(seed * 137 + 9);
  // Broken ends, some still in leaf.
  for (let k = 0; k < 9; k++) {
    const x0 = rng.range(5, L - 5);
    const a = rng.range(0.5, 2.6);
    const side = rng.range(-0.6, 0.6);
    const y0 = 9 + Math.sin(a) * 13;
    const z0 = zc - bow(x0) + Math.cos(a) * 11;
    const len = rng.range(7, 13);
    const tip = [x0 + side * len, y0 + Math.sin(a) * len * 0.8 + 1, z0 + Math.cos(a) * len * 0.7];
    M.line(x0, y0, z0, ...tip, (x, y, z) => bark(x, y, z, seed + 60 + k, 0.7), 2);
    if (k % 3 === 0) blob(M, tip[0], tip[1], tip[2], 3.4, 2.2, 3.4, (x, y, z) => mossy(x, y, z, seed + k), seed + k, 0.8);
    else M.set(...tip, BARK.pale);
  }
  for (let k = 0; k < 3; k++) {
    const x0 = rng.range(8, L - 8);
    feather(M, x0, 24, zc - bow(x0) + rng.range(-3, 6), rng.range(-0.5, 0.5), 0.8, rng.range(-0.5, 0.5), rng.range(9, 13), seed + k);
  }
  return castCalm(M, V, L / 2, 0.5, zc, { near: 17, clump: 3 });
}

/** A whole tree torn up and laid into the nest: root plate and all, broken boughs, its crown gone to a few green sprays. Leans along +z and up. */
export function buildUproot(seed) {
  const H = 62;
  const S = 40;
  const T = 46;
  const M = new VoxelModel(S, H, T);
  const c = S / 2;
  const at = (t) => [c + Math.sin(t * 3 + seed) * 2, 6 + t * 46, 8 + t * 20 + Math.sin(t * 3.1) * 3];
  curveSolid(M, at, (t) => 4.2 - t * 2.5, ({ x, y, z, d, r, dy, t }) => (d > r ? null : dy > r * 0.2 && vnoise(x * 0.2, y * 0.1, seed) > 0.58 ? mossy(x, y, z, seed) : t > 0.97 ? BARK.pale : bark(x, y, z, seed, 0.4 + (dy / r) * 0.3)), 120);
  // The root plate, earth still in it.
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * 6.283;
    const len = 9 + hash3(k, 1, 1, seed) * 7;
    curveSolid(M, (t) => [c + Math.cos(a) * len * t, 7 + Math.sin(a) * len * 0.75 * t, 8 - t * 4 + Math.sin(t * 4 + k) * 1.4], (t) => 2.1 * (1 - t) + 0.5, ({ x, y, z, d, r }) => (d > r ? null : bark(x, y, z, seed + k, 0.25)), 30);
  }
  blob(M, c, 7, 7, 6.5, 5.5, 3.4, (x, y, z) => J(0x4a3826, x, y, z, seed, 0.1), seed, 0.7);
  // Boughs snapped short, a spray of needles on some.
  for (let k = 0; k < 7; k++) {
    const t0 = 0.3 + k * 0.1;
    const [bx, by, bz] = at(t0);
    const a = k * 2.4 + seed;
    const len = 12 - k;
    const tip = [bx + Math.cos(a) * len, by + len * 0.45, bz + Math.sin(a) * len * 0.8];
    M.line(bx, by, bz, ...tip, (x, y, z) => bark(x, y, z, seed + k, 0.5), 2);
    if (k % 2) {
      blob(M, tip[0], tip[1], tip[2], 5, 2, 5, (x, y, z) => J(mix(0x1f4a34, 0x5c9a4a, hash3(x >> 1, y, z >> 1, seed)), x, y, z, seed, 0.08), seed + k, 0.9);
    }
  }
  return castCalm(M, 0.11, c, 6, 9, { near: 30, clump: 3 });
}

/** One egg of the clutch, standing in a cup of straw and down: `state` 0 whole, 1 cracked and lit from inside, 2 hatching. */
export function buildClutchEgg(seed, state = 0) {
  const S = 58;
  const M = new VoxelModel(S, 62, S);
  const c = S / 2;
  // Straw, wound round.
  for (let k = 0; k < 9; k++) {
    const r = 15 + (k % 3) * 3.6;
    const y0 = 2 + (k >> 1) * 0.9 - (k % 3) * 0.8;
    curveSolid(M, (t) => [c + Math.cos(t * 6.283 + k) * (r + Math.sin(t * 19 + k) * 1.2), y0 + 1 + Math.sin(t * 13 + k * 2) * 1.3, c + Math.sin(t * 6.283 + k) * (r + Math.sin(t * 19 + k) * 1.2)], () => 1.5, ({ x, y, z, d, r: q, dy }) => (d > q ? null : J(mix(0x8a6428, 0xf0cc7c, clamp(0.4 + dy * 0.3 + hash3(x >> 1, y, z >> 1, seed) * 0.4, 0, 1)), x, y, z, seed + k, 0.07)), 150);
  }
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) if (Math.hypot(x + 0.5 - c, z + 0.5 - c) < 18) for (let y = 0; y < 2; y++) M.set(x, y, z, J(0x6a4c26, x, y, z, seed, 0.1));
  const h = 25;
  const R = 15.5;
  for (let y = 0; y < h * 2; y++) {
    const v = (y + 0.5 - h) / h;
    const rr = R * Math.sqrt(Math.max(0, 1 - v * v)) * (1 - v * 0.16);
    const row = Math.floor(y / 5);
    const up = (y % 5) / 5;
    for (let z = Math.floor(c - rr); z <= c + rr; z++) for (let x = Math.floor(c - rr); x <= c + rr; x++) {
      const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
      if (d > rr || d < rr - 2.2) continue;
      const a = Math.atan2(z + 0.5 - c, x + 0.5 - c);
      const jag = (Math.abs(((a * 11) / 6.283 + 20) % 1 - 0.5) - 0.25) * 9;
      if (state === 2 && y > 29 + jag) continue;
      // Plates of jade in rows round the foot of it, thinning to flecks on a shell the colour of cream.
      const cell = Math.floor(((a + 3.1416) / 6.2832) * 14 + (row % 2) * 0.5);
      const across = Math.abs(((((a + 3.1416) / 6.2832) * 14 + (row % 2) * 0.5) % 1) - 0.5) * 2;
      const has = hash3(cell, row, 5, seed) > (y / (h * 2)) * 1.5 - 0.22;
      const plate = has && across < 0.86 - up * up * 0.7;
      let col = plate ? mix(JADE.lo, JADE.hi, clamp(up * 0.7 + (0.5 - across) * 0.4, 0, 1)) : mix(0xe0cc98, 0xfff8e0, clamp(y / (h * 1.6) + (vnoise(a * 3 + 9, y * 0.1, seed) - 0.5) * 0.6, 0, 1));
      let glow = false;
      if (state) {
        const crack = Math.abs(y - (29 + jag));
        const run = Math.abs(vnoise(a * 2.6 + 9, y * 0.09, seed + 9) - 0.5);
        if ((state === 1 && crack < 0.9) || (run < 0.02 && y > 12)) {
          col = crack < 0.9 ? 0xfff6a0 : 0xd8f070;
          glow = true;
        }
      }
      M.set(x, 2 + y, z, glow ? col : J(col, x, y, z, seed, 0.03), glow);
    }
  }
  if (state === 2) hatchling(M, c, 27, c, seed);
  return castCalm(M, 0.055, c, 0.6, c, { near: 16, clump: 3 });
}

/** A Budge Dragon on its first day: head and paws over the edge of its shell, a piece of it still on its crown. Looks to +z. */
function hatchling(M, cx, y0, cz, seed) {
  const hide = (x, y, z, t) => ((x + z * 2 + y * 3) % 7 === 0 ? J(JADE.lo, x, y, z, seed, 0.06) : J(mix(JADE.mid, JADE.hi, clamp(t, 0, 1)), x, y, z, seed, 0.06));
  for (let y = 0; y < 13; y++) blob(M, cx, y0 - 4 + y, cz - 1 + y * 0.25, 7.6 - y * 0.24, 1.6, 7 - y * 0.24, (x, yy, z) => (z > cz + 3 ? J(0xe8e2a8, x, yy, z, seed, 0.05) : hide(x, yy, z, 0.4)), seed + y, 0.1);
  const hy = y0 + 15;
  blob(M, cx, hy, cz + 2.4, 8.2, 7, 7.6, (x, y, z) => hide(x, y, z, 0.4 + (y - hy) / 14), seed, 0.08);
  blob(M, cx, hy - 2.4, cz + 9, 5.6, 3.8, 5.4, (x, y, z) => (y < hy - 3.4 ? J(0xf0eab8, x, y, z, seed, 0.05) : hide(x, y, z, 0.62)), seed, 0.08);
  for (const s of [-1, 1]) {
    // Great round eyes with the light in them.
    ball(M, cx + s * 5.4, hy + 1.6, cz + 7, 2.7, () => 0xffe05a, true);
    M.box(cx + s * 5.6 - 1, hy, cz + 9, cx + s * 5.6 + 1, hy + 4, cz + 10.6, 0x120e08);
    M.set(cx + s * 5.6 - 1, hy + 3, cz + 10, 0xffffff, true);
    M.set(cx + s * 1.8, hy - 0.6, cz + 14, 0x0c2a22);
    curveSolid(M, (t) => [cx + s * (4 + t * 2.4), hy + 5.6 + t * 5, cz - 1 - t * 4], (t) => 1.9 - t * 1.4, ({ x, y, z, t }) => horn(x, y, z, seed, 0.5 + t * 0.5), 20);
    curveSolid(M, (t) => [cx + s * (7.4 + t * 5), hy + 1 + t * 3, cz - 1 - t * 2], (t) => 2 - t * 1.4, ({ x, y, z }) => hide(x, y, z, 0.9), 20);
    // Paws hooked over the shell.
    blob(M, cx + s * 8, y0 + 3.6, cz + 12.4, 2.7, 2, 3, (x, y, z) => hide(x, y, z, 0.7), seed, 0.1);
    for (let k = -1; k <= 1; k++) M.set(cx + s * 8 + k * 1.6, y0 + 2.6, cz + 15.2, HORN.hi);
  }
  for (let k = -4; k <= 4; k++) if (k % 2) M.set(cx + k, hy - 4.4, cz + 13.6 - Math.abs(k) * 0.5, 0xfffbe8);
  for (let z = -7; z <= 7; z++) for (let x = -7; x <= 7; x++) {
    const d = Math.hypot(x, z);
    if (d > 6.4 + (Math.atan2(z, x) * 5) % 1.4) continue;
    M.set(cx + x + 1, hy + 5.8 + Math.sqrt(Math.max(0, 40 - d * d)) * 0.5 - 1, cz + z, J(d > 4.6 ? 0xe0cc98 : 0xfff8e0, x, 1, z, seed, 0.03));
  }
}

/** The mouth of the nest: two horns shed by a Giant Budge Dragon, set to meet over the way and bound with vine and feather. `half` in metres. */
export function buildHornGate(half, seed = 1) {
  const V = 0.15;
  const reach = Math.round(half / V);
  const L = reach + 24;
  const H = 74;
  const T = 26;
  const M = new VoxelModel(L * 2, H, T);
  const zc = T / 2;
  for (const s of [-1, 1]) {
    const at = (t) => [L + s * (reach + 5 + Math.sin(t * 2.5) * 9 - t ** 1.7 * (reach + 6)), 2 + Math.sin(t * 1.66) * 58, zc + Math.sin(t * 3.1 + s) * 2.4];
    curveSolid(M, at, (t) => 7.4 * (1 - t) ** 0.55 + 0.8, ({ x, y, z, t, d, r }) => {
      const ring = (t * 26) % 1;
      if (d > r * (0.86 + ring * 0.14)) return null;
      const c = mix(mix(0x4a3a26, HORN.lo, clamp(t * 4, 0, 1)), HORN.hi, clamp(t * 1.5 - 0.2, 0, 1));
      return J(shade(c, ring < 0.2 ? 0.7 : 1.02), x, y, z, seed, 0.05);
    }, 200);
    // Vine wound up it.
    curveSolid(M, (t) => {
      const [x, y, z] = at(t * 0.7);
      const r = 7.4 * (1 - t * 0.7) ** 0.55 + 1;
      return [x + Math.cos(t * 24) * r, y, z + Math.sin(t * 24) * r];
    }, () => 1.1, ({ x, y, z, d, r }) => (d > r ? null : bark(x, y, z, seed, 0.3)), 260);
    for (let k = 0; k < 26; k++) {
      const t = (k / 26) * 0.7;
      const [x, y, z] = at(t);
      const a = (t / 0.7) * 24;
      const r = 7.4 * (1 - t) ** 0.55 + 2;
      blob(M, x + Math.cos(a) * r, y - 1, z + Math.sin(a) * r, 2.2, 2.6, 2.2, (p, q, w) => mossy(p, q, w, seed + k), seed + k, 0.9);
      if (k % 7 === 3) M.set(x + Math.cos(a) * (r + 2), y, z + Math.sin(a) * (r + 2), 0xffb84a);
    }
    // Feathers and claws hung from the tips.
    for (let k = 0; k < 4; k++) {
      const [x, y, z] = at(0.6 + k * 0.09);
      const drop = 6 + ((k * 5 + seed) % 7);
      M.line(x, y - 3, z, x, y - 3 - drop, z, 0x6a5230, 1);
      if (k % 2) feather(M, x, y - 3 - drop, z, 0.1 * s, -0.9, 0.05, 9, seed + k);
      else for (let q = 0; q < 7; q++) M.set(x + (q * q) / 16, y - 3 - drop - q, z, horn(x, q, z, seed, 1 - q / 9)), M.set(x + (q * q) / 16 + 1, y - 3 - drop - q, z, horn(x, q, z, seed, 0.8 - q / 9));
    }
    for (let k = 0; k < 6; k++) blob(M, L + s * (reach + 6 + Math.cos(k * 1.05) * 8), 0, zc + Math.sin(k * 1.05) * 8, 6, 4 + (k % 3) * 2, 5, (x, y, z) => (y > 3 && hash3(x >> 1, z >> 1, 3, seed) > 0.4 ? mossy(x, y, z, seed) : stone(x, y, z, seed + k)), seed + k, 0.5);
  }
  return castCalm(M, V, L, 1.5, zc, { near: 26, clump: 3 });
}

/** A pine that has leaned away from the wind all its life: a bent bare trunk and flat clouds of needles. Its crown is to +x. */
export function buildCloudPine(seed, tall = 5) {
  const rng = new RNG(seed * 71 + 3);
  const wood = K.layer(0.125, -1.6, 3.6, 0, tall + 0.6, -1.8, 1.8);
  const leaf = K.layer(0.21, -2.6, 5, 0.6, tall + 1.4, -3, 3);
  const lean = rng.range(0.9, 1.7);
  const spine = [];
  for (let k = 0; k <= 12; k++) {
    const t = k / 12;
    spine.push([Math.sin(t * 2.2 + seed) * 0.34 - Math.sin(seed) * 0.34 + lean * t * t, t * tall * (1 - t * 0.08), Math.sin(t * 3 + seed * 2) * 0.3 * t]);
  }
  const skin = K.barkOf({ base: 0x7a5640, dark: 0x3e2a20, light: 0xb08a66, seed, run: 5, furrow: 0.34 });
  K.tube(wood, spine, (t) => 0.3 * (1 - t) ** 0.7 + 0.07, (x, y, z, t, dx, dz) => skin(x, y, z, t, dx, dz));
  K.roots(wood, rng, { n: 5, r: 0.28, reach: 0.9, col: skin });
  const pads = [[1, 0.35, 0, 1.5]];
  for (let k = 0; k < 5; k++) {
    const t = 0.4 + k * 0.12;
    const s = k % 2 ? 1 : -1;
    pads.push([t, rng.range(0.6, 1.5) - (k === 0 ? 1.4 : 0), s * rng.range(0.8, 1.5), rng.range(0.9, 1.35)]);
  }
  for (const [t, ox, oz, r] of pads) {
    const p = K.along(spine, t);
    const q = [p[0] + ox, p[1] + 0.16 + Math.abs(oz) * 0.16, p[2] + oz];
    if (t < 1) K.tube(wood, K.curve(p, [p[0] + ox * 0.4, p[1] - 0.05, p[2] + oz * 0.6], q, 6), (u) => 0.11 * (1 - u) + 0.05, (x, y, z, u, dx, dz) => skin(x, y, z, u, dx, dz));
    K.leafMass(leaf, q[0], q[1] + 0.1, q[2], r, 0.42, r * 0.86, (x, y, z, v, d) => {
      const lit = clamp(v * 0.55 + 0.45 + (hash3(x >> 1, y, z >> 1, seed) - 0.5) * 0.5, 0, 1);
      return J(lit > 0.72 ? mix(0x5a9050, 0xa4c86a, (lit - 0.72) * 3) : mix(0x16382c, 0x3f7a48, lit * 1.3), x, y, z, seed, 0.07);
    }, seed + Math.round(t * 50), { noise: 0.5, under: 0.5 });
  }
  return [wood, leaf].flatMap((L) => castCalm(...K.entry(L), { near: 26, clump: 2 }));
}

/** A lantern of old stone, mossed on its roof, a flame behind its lattice. The light is 1.35 m up. */
export function buildStoneLantern(seed) {
  const S = 22;
  const M = new VoxelModel(S, 36, S);
  const c = S / 2;
  const slab = (r, y0, y1, k = 0.5, cut = 2.4) => {
    for (let y = y0; y < y1; y++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const dx = Math.abs(x + 0.5 - c);
      const dz = Math.abs(z + 0.5 - c);
      if (Math.max(dx, dz) > r || dx + dz > r * 2 - cut) continue;
      if (hash3(x, y, z, seed + 2) > 0.985) continue;
      M.set(x, y, z, stone(x, y, z, seed, k));
    }
  };
  slab(7, 0, 3, 0.3);
  slab(5.4, 3, 5, 0.5);
  slab(3, 5, 15, 0.45, 1.6);
  slab(3.7, 9, 11, 0.7, 1.6);
  slab(6, 15, 17, 0.6);
  // The light box, its lattice cut through.
  for (let y = 17; y < 24; y++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const dx = Math.abs(x + 0.5 - c);
    const dz = Math.abs(z + 0.5 - c);
    const m = Math.max(dx, dz);
    if (m > 4.6) continue;
    const post = Math.min(dx, dz) > 3.2 || (Math.min(dx, dz) < 0.6 && y !== 20);
    if (m > 3.4) {
      if (post) M.set(x, y, z, stone(x, y, z, seed, 0.6));
    } else M.set(x, y, z, y < 20 ? 0xffd66a : y < 22 ? 0xffa83c : 0xff7a26, true);
  }
  // The roof: a broad cap that turns up at its corners, then a bead.
  for (let y = 24; y < 31; y++) {
    const r = 10 - (y - 24) * 1.45;
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const dx = Math.abs(x + 0.5 - c);
      const dz = Math.abs(z + 0.5 - c);
      if (Math.max(dx, dz) > r) continue;
      const lift = y === 24 && Math.min(dx, dz) > 6.4 ? 1 : 0;
      const moss = vnoise(x * 0.24, z * 0.24, seed + 5) > 0.44;
      M.set(x, y + lift, z, moss ? mossy(x, y, z, seed) : stone(x, y, z, seed, 0.7));
    }
  }
  ball(M, c, 32.5, c, 2, (x, y, z) => stone(x, y, z, seed, 0.9));
  blob(M, c - 6, 0, c + 5, 3.6, 2.4, 3.6, (x, y, z) => mossy(x, y, z, seed), seed, 0.8);
  return castCalm(M, 0.067, c, 0.5, c, { near: 20, clump: 2 });
}

/** A pole for the prayer flags hunters string across the climb: bound with cord, a carved Budge Dragon's head on top. The cords tie on 5 m up. */
export function buildFlagPole(seed) {
  const M = new VoxelModel(22, 84, 26);
  const c = 11;
  curveSolid(M, (t) => [c + Math.sin(t * 4 + seed) * 0.6, t * 76, 11], (t) => 1.9 - t * 0.5, ({ x, y, z, d, r }) => (d > r ? null : (y % 17) < 2 ? J(0xc8502e, x, y, z, seed, 0.08) : (y % 17) < 3 ? 0xf0c860 : bark(x, y, z, seed, 0.6)), 110);
  const g = (x, y, z) => J(mix(0x1f8a60, 0x6cd48a, hash3(x, y >> 1, z, seed)), x, y, z, seed, 0.06);
  blob(M, c, 77, 13, 3, 3, 4.6, g, seed, 0.1);
  blob(M, c, 76, 18, 2, 1.7, 3, g, seed, 0.1);
  for (const s of [-1, 1]) {
    M.set(c + s * 2.4, 78, 16, 0xffe05a, true);
    M.line(c + s * 1.6, 79, 11, c + s * 3.4, 82, 6, HORN.hi, 1);
  }
  for (let k = 0; k < 6; k++) blob(M, c + Math.cos(k * 1.05) * 4.4, 0, 11 + Math.sin(k * 1.05) * 4.4, 3, 2 + (k % 2) * 1.4, 3, (x, y, z) => stone(x, y, z, seed + k), seed + k, 0.4);
  return castCalm(M, 0.067, c, 0.5, 11, { near: 24, clump: 3 });
}

/** A shoulder of mountain rock for the foot of a cliff, mossed on its ledges. */
export const buildAlpineOutcrop = (seed) => outcrop(seed, { rock: stone, cover: MOSS.mid, veins: false });

/** Vines and roots that trail over an edge, small flowers alight on them. */
export const buildVineFall = (seed) => rootFall(seed, { from: 0x4a3a24, to: 0x5c9a3e, bud: seed % 2 ? 0xffa84a : 0x8ab4ff, budHi: seed % 2 ? 0xffe08a : 0xd4e4ff, tip: 0x8ac04e, dull: true });

/** What is left of something large that was carried up here, grass grown through it. */
export const buildOldBones = (seed) => ribCage(seed, { lo: 0x9a8c70, hi: 0xf2ead4, worn: 0x77694e, drift: (x, y, z, k) => mossy(x, y, z, k), sprout: [0x4a7a30, 0x9cc85a] });

/** A boulder a dragon has kept its claws keen on: four long gouges down its face (to +z), dark in the pale stone. */
export function buildClawStone(seed) {
  const S = 34;
  const H = 34;
  const M = new VoxelModel(S, H, S);
  const c = S / 2;
  for (let y = 0; y < H; y++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const t = y / 30;
    const dx = (x + 0.5 - c) / (13.4 - t * 3);
    const dz = (z + 0.5 - c + t * 2) / (10.4 - t * 2.6);
    const cut = Math.max(Math.abs(dx) ** 2.6 + Math.abs(dz) ** 2.4 + t ** 5, Math.abs(dx * 0.7 + dz * 0.8) + t * 0.12) + (vnoise(x * 0.2 + y * 0.1, z * 0.2, seed) - 0.5) * 0.24;
    if (cut > 1) continue;
    let gouge = false;
    if (z > c) for (let k = 0; k < 4; k++) if (y > 6 && y < 28 && Math.abs(x + 0.5 - (c - 7.5 + k * 4.4 + (28 - y) * 0.22)) < 1.1) gouge = true;
    if (gouge && cut > 0.66) continue;
    if (cut < 0.5 && y < 24) continue;
    const top = cut > 0.8 && y > 17 && dz < 0.5 && vnoise(x * 0.17, z * 0.17, seed + 8) > 0.45;
    M.set(x, y, z, gouge ? J(0x2e3034, x, y, z, seed, 0.05) : top ? mossy(x, y, z, seed) : stone(x, y, z, seed, t));
  }
  return castCalm(M, 0.075, c, 0.6, c, { near: 24, clump: 3 });
}

/** Scales, down and long feathers a Budge Dragon has dropped, lying flat. */
export function buildDragonLitter(seed) {
  const S = 34;
  const M = new VoxelModel(S, 5, S);
  const rng = new RNG(seed * 53 + 1);
  for (let k = 0; k < 6; k++) {
    const x = rng.range(5, S - 5);
    const z = rng.range(5, S - 5);
    const a = rng.range(0, 6.283);
    for (let q = -3; q <= 3; q++) for (let w = -3; w <= 3; w++) {
      const u = q * Math.cos(a) - w * Math.sin(a);
      const v = q * Math.sin(a) + w * Math.cos(a);
      if (Math.abs(v) * 0.62 + Math.abs(u) * (0.6 + Math.max(0, u) * 0.12) > 2.2) continue;
      const edge = Math.abs(v) * 0.62 + Math.abs(u) * 0.6 > 1.5;
      M.set(x + q, u > 1 ? 1 : 0, z + w, J(edge ? JADE.hi : k % 3 ? JADE.mid : BUDGE.scaleHi ?? JADE.mid, q, k, w, seed, 0.08));
    }
  }
  for (let k = 0; k < 2; k++) {
    const a = rng.range(0, 6.283);
    feather(M, rng.range(8, S - 8), 3, rng.range(8, S - 8), Math.cos(a), 0, Math.sin(a), 9, seed + k);
  }
  return castCalm(M, 0.07, S / 2, 0, S / 2, { near: 24, clump: 2 });
}

/** A cushion of alpine flowers: `kind` 0 firebells, 1 gentians, 2 edelweiss. */
export function buildAlpineFlowers(seed, kind = 0) {
  const S = 26;
  const M = new VoxelModel(S, 18, S);
  const rng = new RNG(seed * 41 + kind);
  const c = S / 2;
  const [petal, tip, heart] = [[0xd8421c, 0xffa238, 0xffee8a], [0x2a4ad0, 0x6a9cff, 0xf4f4ff], [0xdcdccc, 0xffffff, 0xf0d860]][kind];
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4;
    const len = rng.range(3, 6.4);
    const o = rng.range(0, 7);
    const x0 = c + Math.cos(a) * o;
    const z0 = c + Math.sin(a) * o;
    for (let q = 0; q <= len; q++) {
      const y = q * (1.1 - q * 0.09);
      M.set(x0 + Math.cos(a) * q * 0.7, y, z0 + Math.sin(a) * q * 0.7, J(mix(0x2a5a2e, 0x8cbc4c, q / len), k, q, 1, seed, 0.08));
    }
  }
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4 + 1;
    const o = Math.sqrt(k / 8) * 9;
    const x = Math.round(c + Math.cos(a) * o);
    const z = Math.round(c + Math.sin(a) * o);
    const h = Math.round(kind === 0 ? rng.range(7, 13) : rng.range(4, 7));
    for (let y = 0; y < h; y++) M.set(x, y, z, 0x4a7a34);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      M.set(x + dx, h, z + dz, tip);
      if (kind !== 1) M.set(x + dx * 2, h + (kind === 0 ? 1 : 0), z + dz * 2, petal);
      else M.set(x + dx, h + 1, z + dz, petal);
    }
    M.set(x, h, z, heart);
  }
  return castCalm(M, 0.06, c, 0, c, { near: 40, clump: 4 });
}

/** A mountain of the range beyond: ridges running down from its peaks, snow lying in the gullies, dark woods round its foot. About 68 m across and as high at scale 1. */
export function buildFarPeak(seed) {
  const S = 46;
  const H = 46;
  const T = 34;
  const M = new VoxelModel(S, H, T);
  const peaks = [[23, 17, 43, 20], [10 + (seed % 3) * 2, 14 + (seed % 2) * 5, 27, 12], [36 - (seed % 2) * 4, 20, 33, 13], [29, 8 + (seed % 2) * 3, 24, 11]];
  const tops = new Float32Array(S * T);
  for (let z = 0; z < T; z++) for (let x = 0; x < S; x++) {
    let h = 0;
    for (const [px, pz, ph, pr] of peaks) {
      const a = Math.atan2(z - pz, x - px);
      const d = Math.hypot(x - px, (z - pz) * 1.15);
      const ridge = 1 - Math.abs(vnoise(Math.cos(a) * 3.4 + 7, Math.sin(a) * 3.4 + 7 + ph, seed) - 0.5) * 3.4;
      h = Math.max(h, ph * Math.max(0, 1 - d / (pr * (0.56 + Math.max(0, ridge) * 0.72))) ** 1.05);
    }
    tops[z * S + x] = h > 0 ? h + (vnoise(x * 0.3, z * 0.3, seed + 2) - 0.5) * 6 : 0;
  }
  for (let z = 0; z < T; z++) for (let x = 0; x < S; x++) {
    const h = Math.min(H - 1, tops[z * S + x]);
    if (h < 1) continue;
    const low = Math.min(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => (x + dx < 0 || z + dz < 0 || x + dx >= S || z + dz >= T ? 0 : tops[(z + dz) * S + x + dx])));
    const steep = h - low;
    for (let y = Math.max(0, Math.floor(low) - 1); y < h; y++) {
      const top = y > h - 1.4;
      const line = 21 + (vnoise(x * 0.24, z * 0.24, seed + 6) - 0.5) * 11;
      let c = mix(0x5a626e, 0x8e939a, hash3(Math.floor(y / 3), 1, 1, seed) * 0.7 + (y / H) * 0.4);
      if (y > line && (top ? steep < 6 : hash3(x, y, z, seed) > 0.72)) c = top ? 0xf4f8fc : 0xccd8e4;
      else if (y < 13 + (vnoise(x * 0.25, z * 0.25, seed + 9) - 0.5) * 8 && (top || hash3(x, y, z, seed + 1) > 0.4)) c = mix(0x24483a, 0x426a48, hash3(x, 2, z, seed));
      M.set(x, y, z, J(c, x >> 1, y >> 1, z >> 1, seed, 0.05));
    }
  }
  return castCalm(M, 1.5, S / 2, 0, T / 2, { near: 16, clump: 3 });
}
