import { RNG, VoxelModel, clamp, hash3, mix, shade } from '../engine/voxel.js';
import { OGRE } from '../data/cyclopsKing.js';
import { vnoise } from '../data/denPlans.js';
import { ball, beddedRock, outcrop, ribCage, rootFall } from './denStone.js';
import { J, blob, bundle } from './models.js';

/**
 * What stands in the Titan's Fold (src/world/titanFold.js), as voxel models: a one-eyed giant's household, all of it
 * built to a giant's measure out of whole trees, boulders and hides. Every model is shaped by its seed alone.
 */

const ROCK = { lo: 0x51473f, hi: 0xa4937c };
const BARK = { lo: 0x3a2718, mid: 0x5f432a, hi: 0x86633e, cut: 0xc9a06a };
const BONE = { lo: 0xa08e6e, hi: 0xf0e6cc };
const HIDE = { lo: 0x5a3c24, hi: 0x9a7048 };
const FLEECE = { lo: 0xa8987a, hi: 0xf0e6cc };
const OCHRE = 0xb04a22;
const CLAY = 0xece2c8;
const MOSS = 0x64743a;
const SOOT = 0x241e1b;
const EYE = OGRE.eye;

const rockAt = beddedRock({ ...ROCK, seam: 0.76 });
const bark = (x, y, z, seed) => J(mix(BARK.lo, BARK.hi, clamp(hash3(x >> 1, y >> 3, z >> 1, seed) * 0.7 + vnoise(x * 0.4 + z * 0.4, y * 0.1, seed) * 0.4, 0, 1)), x, y, z, seed, 0.07);

export const buildFoldOutcrop = (seed) => outcrop(seed, { rock: rockAt, veins: false, cover: MOSS });
/** Creepers that come down through the mesa, small pale flowers on them. */
export const buildCreepers = (seed) => rootFall(seed, { from: 0x4c5a30, to: 0x74843e, bud: 0xe8dcb0, budHi: 0xd8b45a, tip: 0x8a9a4a, dull: true });
export const buildTitanRibs = (seed) => ribCage(seed, { ...BONE, worn: 0x6a5a44, drift: (x, y, z, s) => J(0x7c6a52, x, y, z, s, 0.1), sprout: null });

/** A whole tree trunk from a to b, `r` thick, its cut ends pale and ringed. `wrap` puts rope round it at those places (0..1). */
function trunk(M, a, b, r, seed, wrap = []) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const u = [0, 1, 2].map((q) => (b[q] - a[q]) / L);
  const n = Math.ceil(L * 1.4);
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const rope = wrap.some((w) => Math.abs(w - t) * L < 1.2);
    const p = [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * t);
    ball(M, ...p, r * (rope ? 1.24 : 1 - t * 0.12), (x, y, z) => {
      const along = (x + 0.5 - a[0]) * u[0] + (y + 0.5 - a[1]) * u[1] + (z + 0.5 - a[2]) * u[2];
      if (wrap.some((w) => Math.abs(w * L - along) < 1.3)) return J(0xb89860, x, y, z, seed, 0.12);
      if (along < 0.6 || along > L - 0.6) return shade(BARK.cut, Math.round(Math.hypot(x + 0.5 - p[0], y + 0.5 - p[1], z + 0.5 - p[2])) % 2 ? 0.8 : 1);
      return bark(x, y, z, seed);
    });
  }
}

/** A boulder, faceted and cracked, moss on its crown. */
function stone(M, cx, cy, cz, r, seed, moss = 0.3) {
  const R = Math.ceil(r * 1.25);
  const cuts = Array.from({ length: 9 }, (_, k) => {
    const a = hash3(k, 1, 3, seed) * 6.283;
    const e = Math.asin(hash3(k, 2, 3, seed) * 1.7 - 0.7);
    return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), 0.78 + hash3(k, 3, 3, seed) * 0.2, hash3(k, 4, 3, seed)];
  });
  for (let dz = -R; dz <= R; dz++) for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const d = Math.hypot(dx, dy * 1.12, dz) / r;
    if (d > 1.1) continue;
    let face = 0.5;
    let out = false;
    let near = -9;
    for (const [nx, ny, nz, off, tone] of cuts) {
      const p = (dx * nx + dy * ny + dz * nz) / r;
      if (p > off) out = true;
      if (p - off > near) {
        near = p - off;
        face = tone;
      }
    }
    if (out) continue;
    const x = Math.round(cx + dx);
    const y = Math.round(cy + dy);
    const z = Math.round(cz + dz);
    if (y < 0) continue;
    const crack = Math.abs(vnoise((x + z * 0.6) * 0.18, y * 0.16, seed + 9) - 0.5) < 0.028;
    const lichen = dy > r * 0.35 && vnoise(x * 0.25, z * 0.25, seed + 4) > 1 - moss;
    M.set(x, y, z, J(lichen ? MOSS : crack ? shade(ROCK.lo, 0.8) : mix(ROCK.lo, ROCK.hi, clamp(0.2 + face * 0.4 + (dy / r) * 0.32, 0, 1)), x, y, z, seed, 0.08));
  }
}

/** A beast's skull, horned, looking to +z, about `s` voxels across. */
function skull(M, cx, cy, cz, s, seed, horn = 1) {
  const c = (x, y, z) => J(mix(BONE.lo, BONE.hi, clamp((y - cy) / s + 0.7, 0, 1)), x, y, z, seed, 0.06);
  ball(M, cx, cy, cz, s * 0.56, c);
  ball(M, cx, cy - s * 0.2, cz + s * 0.5, s * 0.36, c);
  ball(M, cx, cy - s * 0.32, cz + s * 0.86, s * 0.26, c);
  for (const side of [-1, 1]) {
    ball(M, cx + side * s * 0.3, cy + s * 0.04, cz + s * 0.5, Math.max(1, s * 0.17), SOOT);
    M.set(cx + side * s * 0.1, cy - s * 0.36, cz + s * 1.12, SOOT);
    if (horn) for (let k = 0; k < 9; k++) {
      const a = k * 0.32;
      ball(M, cx + side * (s * 0.5 + Math.sin(a) * s * 0.62 * horn), cy + s * 0.3 + (1 - Math.cos(a)) * s * 0.3 - k * 0.1, cz - Math.sin(a * 0.8) * s * 0.35, Math.max(0.8, s * 0.2 * (1 - k / 11)), (x, y, z) => J(shade(0x6a5a44, k % 2 ? 0.8 : 1.1), x, y, z, seed, 0.05));
    }
  }
}

/** The painted eye of the one-eyed folk on the +z face of something, `r` voxels to its corner. */
function eyeSign(M, cx, cy, r, zAt, glow = true) {
  for (let y = -r; y <= r; y++) for (let x = -r * 1.7; x <= r * 1.7; x++) {
    const e = Math.abs(x) / (r * 1.7) + (Math.abs(y) / r) ** 1.4;
    if (e > 1) continue;
    const d = Math.hypot(x, y);
    const X = Math.round(cx + x);
    const Y = Math.round(cy + y);
    const z = zAt(X, Y);
    if (z === null) continue;
    if (d < r * 0.24) M.set(X, Y, z, SOOT);
    else if (d < r * 0.62) M.set(X, Y, z, d < r * 0.42 ? OGRE.eyeHi : EYE, glow);
    else M.set(X, Y, z, e > 0.78 ? OCHRE : CLAY);
  }
}

/** Where the front (+z) face of `M` is at (x, y), or null. */
const front = (M) => (x, y) => {
  for (let z = M.sz - 1; z >= 0; z--) if (M.get(x, y, z)) return z;
  return null;
};

/** A standing stone, taller than a giant, with the eye cut in it and painted, ringed in clay and ochre, offerings at its foot. */
export function buildEyeStone(seed, tall = 8) {
  const V = 0.15;
  const H = Math.round(tall / V);
  const M = new VoxelModel(26, H + 3, 24);
  const lean = (hash3(seed, 1, 9, 2) - 0.5) * 4;
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const top = t > 0.86 ? 1 - ((t - 0.86) / 0.14) ** 1.6 * 0.62 : 1;
    const hw = (7.6 - t * 1.6 + vnoise(y * 0.12, 1, seed) * 1.6) * top;
    const hd = (4.8 - t * 0.9 + vnoise(y * 0.14, 2, seed) * 1) * top;
    const ring = [0.3, 0.335, 0.4].findIndex((k) => Math.abs(t - k) < 0.011);
    for (let z = 0; z < 24; z++) for (let x = 0; x < 26; x++) {
      const dx = (x + 0.5 - 13 - lean * t) / hw;
      const dz = (z + 0.5 - 9) / hd;
      const d = Math.abs(dx) ** 3.4 + Math.abs(dz) ** 3;
      if (d > 1 - (hash3(x >> 1, y >> 1, z >> 1, seed) > 0.88 ? 0.24 : 0)) continue;
      if (d < 0.3 && y < H - 4) continue;
      const crack = Math.abs(vnoise(x * 0.16 + z * 0.1, y * 0.07, seed + 5) - 0.5) < 0.022;
      const moss = (t < 0.3 && vnoise(x * 0.2 + z * 0.2, y * 0.16, seed + 8) > 0.46 + t) || (y > H - 3 && hash3(x, z, 3, seed) > 0.4);
      const c = crack ? shade(ROCK.lo, 0.7) : ring >= 0 ? (ring === 2 ? OCHRE : CLAY) : moss ? MOSS : mix(ROCK.lo, ROCK.hi, clamp(0.35 + vnoise(x * 0.2 + z * 0.2, y * 0.1, seed) * 0.5 + t * 0.15, 0, 1));
      M.set(x, y, z, J(c, x, y, z, seed, 0.07));
    }
  }
  const face = front(M);
  const ey = Math.round(H * 0.7);
  // Rays of ochre round the eye.
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * 6.283;
    for (let q = 6; q < (k % 2 ? 10 : 8.4); q += 0.7) {
      const X = Math.round(13 + lean * 0.7 + Math.cos(a) * q * 0.86);
      const Y = Math.round(ey + Math.sin(a) * q);
      const z = face(X, Y);
      if (z !== null) M.set(X, Y, z, OCHRE);
    }
  }
  eyeSign(M, 13 + lean * 0.7, ey, 4, face);
  // Footing stones, and what has been left for it: a skull, a bowl of clay.
  for (let k = 0; k < 6; k++) stone(M, 13 + Math.cos(k * 1.05) * 9.4, 1.5, 10 + Math.sin(k * 1.05) * 6.4, 2.6 + hash3(k, 5, 5, seed), seed + k, 0.5);
  skull(M, 9.5, 2.6, 18, 4.6, seed, 0.8);
  ball(M, 17, 1, 19, 2, CLAY);
  M.box(16, 2, 18, 19, 3, 21, OCHRE);
  return bundle([[M, V, 13, 0.5, 9]]);
}

/** A stretch of cave wall the giants have painted: hunts, herds, hands and the eye over all of it. Its back is to -z. */
export function buildPaintedWall(seed) {
  const Wd = 44;
  const H = 30;
  const M = new VoxelModel(Wd, H, 6);
  for (let y = 0; y < H; y++) for (let x = 0; x < Wd; x++) {
    const e = Math.max(Math.abs(x + 0.5 - Wd / 2) / (Wd / 2), Math.abs(y + 0.5 - H / 2) / (H / 2));
    if (e > 0.9 + vnoise(x * 0.3, y * 0.3, seed) * 0.16) continue;
    const deep = 2 + Math.round(vnoise(x * 0.12, y * 0.14, seed + 1) * 1.6 + (1 - e) * 1);
    const plaster = e < 0.8 && vnoise(x * 0.2, y * 0.2, seed + 2) > 0.2;
    for (let z = 0; z <= deep; z++) M.set(x, y, z, J(z === deep && plaster ? mix(0xb09a78, 0xcdb994, vnoise(x * 0.3, y * 0.3, seed)) : mix(ROCK.lo, ROCK.hi, 0.5), x, y, z, seed, 0.06));
  }
  const face = front(M);
  const dot = (x, y, c) => {
    const z = face(Math.round(x), Math.round(y));
    if (z !== null) M.set(Math.round(x), Math.round(y), z, c);
  };
  const line = (x0, y0, x1, y1, c, w = 1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.6);
    for (let k = 0; k <= n; k++) for (let q = 0; q < w; q++) dot(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n + q, c);
  };
  /** A beast of the herd, running. */
  const beast = (x, y, s, c) => {
    for (let k = -5; k <= 5; k++) for (let q = 0; q < 3 - Math.abs(k) / 4; q++) dot(x + k * s, y + q + Math.cos(k * 0.5) * 0.6, c);
    for (const [k, b] of [[-4, -1.4], [-2, 0.6], [2, -0.6], [4, 1.4]]) line(x + k * s, y, x + (k + b) * s, y - 3.6 * s, c);
    line(x + 5 * s, y + 2, x + 7 * s, y + 3.4, c, 2);
    line(x + 7 * s, y + 4, x + 5.6 * s, y + 6, c);
  };
  /** A giant: one eye, a club over the shoulder. */
  const giant = (x, y, c) => {
    line(x, y, x, y + 7, c, 1);
    line(x + 1, y, x + 1, y + 7, c, 1);
    line(x, y, x - 2, y - 5, c);
    line(x + 1, y, x + 3, y - 5, c);
    line(x - 4, y + 3, x + 5, y + 6, c);
    for (let k = 0; k < 8; k++) dot(x + 0.5 + Math.cos(k * 0.785) * 1.6, y + 9 + Math.sin(k * 0.785) * 1.6, c);
    dot(x + 0.5, y + 9, EYE);
    line(x + 5, y + 5, x + 8, y + 11, c, 2);
  };
  if (seed % 2) {
    beast(12, 9, 1, OCHRE);
    beast(26, 6, 0.8, 0x7a2e18);
    beast(24, 15, 0.7, OCHRE);
    giant(36, 9, SOOT);
  } else {
    giant(9, 9, SOOT);
    giant(18, 8, OCHRE);
    beast(31, 8, 1, 0x7a2e18);
    // Hands, blown in ochre.
    for (const [hx, hy] of [[27, 19], [35, 20]]) {
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) dot(hx + a, hy + b, OCHRE);
      for (let k = -2; k <= 2; k++) line(hx + k * 0.7, hy + 1, hx + k * 1.3, hy + 4 - Math.abs(k) * 0.4, OCHRE);
    }
  }
  eyeSign(M, seed % 2 ? 11 : 13, 22, 3.4, face);
  return bundle([[M, 0.13, Wd / 2, 0, 1]]);
}

/** Throwing-boulders heaped ready to a giant's hand. */
export function buildBoulderHeap(seed) {
  const M = new VoxelModel(38, 26, 34);
  const rng = new RNG(seed * 17 + 3);
  for (const [x, y, z, r] of [[10, 5, 12, 6.2], [23, 6, 11, 7], [30, 4, 20, 5], [15, 5, 23, 6], [24, 4, 25, 4.6], [17, 13, 15, 5.6], [24, 12, 18, 4.4], [18, 19, 17, 3.4], [6, 2, 24, 2.6], [33, 2, 10, 2.6]]) {
    stone(M, x + rng.range(-1, 1), y, z + rng.range(-1, 1), r * rng.range(0.9, 1.08), seed * 7 + x, y > 10 ? 0.15 : 0.34);
  }
  return bundle([[M, 0.12, 19, 1, 17]]);
}

/** One great stone, half sunk, moss on it: something to put where the wall is bare. */
export function buildBoulder(seed) {
  const M = new VoxelModel(24, 20, 24);
  stone(M, 12, 6, 12, 9.4, seed * 5 + 1, 0.45);
  stone(M, 19, 2, 17, 3.6, seed * 5 + 2, 0.3);
  stone(M, 4, 2, 18, 2.8, seed * 5 + 3, 0.2);
  return bundle([[M, 0.13, 12, 1, 12]]);
}

/** A hurdle: whole trunks lashed into a sheep-fence a hunter would need a ladder for, wool caught on it. */
export function buildHurdle(seed) {
  const M = new VoxelModel(40, 24, 9);
  for (const x of [5, 34]) trunk(M, [x, 0, 4.5], [x + (hash3(x, 1, 1, seed) - 0.5) * 2, 20 + hash3(x, 2, 1, seed) * 3, 4.5], 2.5, seed + x, [0.32, 0.6, 0.86]);
  for (const [y, sag] of [[6, 0.6], [12, -0.8], [18, 0.4]]) trunk(M, [1, y + sag, 5.6], [38, y - sag, 5.6], 1.7, seed + y);
  trunk(M, [7, 3, 3], [32, 19, 3], 1.3, seed + 30);
  for (let k = 0; k < 9; k++) blob(M, 4 + hash3(k, 1, 2, seed) * 32, 5 + (k % 3) * 6, 7, 1.7, 1.5, 1, (x, y, z) => J(FLEECE.hi, x, y, z, seed, 0.1), seed + k, 0.6);
  return bundle([[M, 0.13, 20, 0, 4.5]]);
}

/** A trough hollowed out of a trunk with an axe the size of a door, hay and turnips in it. */
export function buildTrough(seed) {
  const M = new VoxelModel(34, 12, 16);
  for (let x = 1; x < 33; x++) for (let y = 0; y < 9; y++) for (let z = 1; z < 15; z++) {
    const d = Math.hypot((y - 4) * 1.2, z + 0.5 - 8);
    if (d > 6.4) continue;
    const hollow = y > 3 && d < 4.7 && x > 3 && x < 30;
    if (!hollow) M.set(x, y, z, x < 2 || x > 31 ? shade(BARK.cut, Math.round(d) % 2 ? 0.8 : 1) : y > 7 && d < 5.2 ? BARK.cut : bark(x, y, z, seed));
    else if (y < 7) M.set(x, y, z, J(mix(0xa88438, 0xe2c26a, hash3(x, y, z >> 1, seed)), x, y, z, seed, 0.08));
  }
  for (let k = 0; k < 7; k++) ball(M, 6 + k * 3.6, 7 + (k % 2), 7 + (k % 3), 1.6, (x, y, z) => J(y > 8 ? 0x8a4a78 : 0xe8d8c4, x, y, z, seed, 0.06));
  for (const x of [6, 27]) M.box(x, 0, 0, x + 3, 2, 16, (a, b, c) => bark(a, b, c, seed + 3));
  return bundle([[M, 0.115, 17, 0, 8]]);
}

/** One of the King's flock, asleep: a ram as long as a cart, fleece in deep curls, horns wound twice round. Its head is to +x. */
export function buildGiantRam(seed) {
  const M = new VoxelModel(44, 26, 26);
  // The body, deep in curls: each lock a lit crown and a dark parting.
  for (let z = 0; z < 26; z++) for (let y = 0; y < 22; y++) for (let x = 0; x < 34; x++) {
    const dx = (x + 0.5 - 17) / 15;
    const dy = (y + 0.5 - 7) / 10.5;
    const dz = (z + 0.5 - 13) / 10.5;
    const d = dx * dx + (dy < 0 ? dy * dy * 0.6 : dy * dy) + dz * dz;
    const curl = Math.sin(x * 1.25 + Math.sin(z * 0.9 + seed) * 1.4) * Math.sin(z * 1.2 + y * 0.9 + seed) * 0.5 + 0.5;
    if (d > 0.88 + curl * 0.2) continue;
    if (d < 0.5) continue;
    M.set(x, y, z, J(mix(FLEECE.lo, FLEECE.hi, clamp(curl * 0.6 + (y / 20) * 0.5, 0, 1)), x, y, z, seed, 0.06));
  }
  const face = (x, y, z) => J(mix(0x2e2622, 0x5a4a3e, clamp(y / 14, 0, 1)), x, y, z, seed, 0.07);
  // The head laid down along the straw, an ear out, eyes shut.
  ball(M, 34, 8, 13, 5, face);
  ball(M, 38, 6, 13, 4, face);
  ball(M, 41, 5, 13, 2.8, face);
  for (const s of [-1, 1]) {
    M.box(36, 9, s > 0 ? 17 : 8, 39, 10, s > 0 ? 18 : 9, 0xc8b490);
    M.set(43, 6, 13 + s * 1.5, 0x140e0c);
    // The horns: out, down and round, ridged all the way.
    for (let k = 0; k < 40; k++) {
      const a = k * 0.24;
      const r = 6.4 - k * 0.1;
      const c = shade(mix(0x7a6a50, 0xc8b48a, k / 40), k % 4 < 2 ? 0.78 : 1.06);
      ball(M, 32 - Math.sin(a) * r * 0.9, 12 - (1 - Math.cos(a)) * r * 0.62 + 2, 13 + s * (4 + k * 0.17), 2.5 * (1 - k / 52), c);
    }
  }
  // Hooves tucked under, and the straw it lies in.
  for (const [x, z] of [[8, 4], [24, 3], [8, 22], [25, 23]]) M.box(x, 0, z - 1, x + 4, 3, z + 2, 0x2a211c);
  for (let k = 0; k < 90; k++) {
    const a = hash3(k, 1, 4, seed) * 6.283;
    const r = 11 + hash3(k, 2, 4, seed) * 4;
    M.set(18 + Math.cos(a) * r * 1.2, hash3(k, 3, 4, seed) > 0.7 ? 1 : 0, 13 + Math.sin(a) * r * 0.86, J(0xd2ae58, k, 1, 1, seed, 0.12));
  }
  return bundle([[M, 0.115, 20, 0, 13]]);
}

/** Straw strewn on the floor in a rough bed, flat enough to walk over. */
export function buildStraw(seed) {
  const M = new VoxelModel(40, 3, 40);
  for (let k = 0; k < 330; k++) {
    const a = hash3(k, 1, 1, seed) * 6.283;
    const r = Math.sqrt(hash3(k, 2, 1, seed)) * 17;
    const b = hash3(k, 3, 1, seed) * 3.14;
    const y = hash3(k, 5, 1, seed) > 0.74 ? 1 : 0;
    for (let q = -2; q <= 2; q++) M.set(20 + Math.cos(a) * r + Math.cos(b) * q, y, 20 + Math.sin(a) * r + Math.sin(b) * q, J(mix(0xa07c34, 0xe6c66c, hash3(k, 4, 1, seed)), k, q, 1, seed, 0.08));
  }
  return bundle([[M, 0.09, 20, 0, 20]]);
}

/** Fleeces shorn and stacked, bound with rope, the shears left on top. */
export function buildFleeces(seed) {
  const M = new VoxelModel(28, 22, 24);
  for (let k = 0; k < 4; k++) {
    const y0 = k * 4;
    const hw = 11.5 - k * 1.3;
    const hd = 9 - k;
    const turn = (hash3(k, 1, 1, seed) - 0.5) * 3;
    for (let y = 0; y < 5; y++) for (let z = 0; z < 24; z++) for (let x = 0; x < 28; x++) {
      const d = (Math.abs(x + 0.5 - 14 - turn) / hw) ** 3 + (Math.abs(z + 0.5 - 12) / hd) ** 3 + (Math.abs(y - 2) / 2.7) ** 3;
      if (d > 1 + (hash3(x >> 1, y, z >> 1, seed + k) - 0.5) * 0.4) continue;
      const rope = Math.abs(x - 14 - turn) < 1 && d > 0.5;
      M.set(x, y0 + y, z, J(rope ? 0x8a6a3c : k === 2 ? mix(0x6a5a4a, 0x9a8a72, y / 4) : mix(FLEECE.lo, FLEECE.hi, y / 4), x, y, z, seed + k, 0.07));
    }
  }
  for (const s of [-1, 1]) M.line(10, 17, 12 + s, 20, 17, 12 + s * 3, 0x9aa0a8, 1);
  M.box(8, 17, 9, 11, 19, 16, 0x6a4a30);
  return bundle([[M, 0.115, 14, 0, 12]]);
}

/** A heap of picked bones as high as a hunter: long bones, a rib cage, horned skulls, all gnawed. */
export function buildBoneHeap(seed) {
  const S = 40;
  const M = new VoxelModel(S, 28, S);
  const rng = new RNG(seed * 43 + 1);
  const c = (x, y, z) => J(mix(BONE.lo, BONE.hi, clamp(y / 13 + hash3(x >> 1, y >> 1, z >> 1, seed) * 0.35, 0, 1)), x, y, z, seed, 0.06);
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x + 0.5 - 20, z + 0.5 - 20) / 17;
    const h = (1 - d) * 11 + (vnoise(x * 0.3, z * 0.3, seed) - 0.5) * 3;
    for (let y = Math.max(0, Math.floor(h) - 3); y < h; y++) M.set(x, y, z, hash3(x, y, z, seed) > 0.72 ? 0x4c3e30 : c(x, y, z));
  }
  for (let k = 0; k < 26; k++) {
    const a = rng.range(0, 6.283);
    const r = rng.range(2, 15);
    const y = (1 - r / 17) * 11 + 1;
    const b = rng.range(0, 6.283);
    const l = rng.range(3, 6);
    const x = 20 + Math.cos(a) * r;
    const z = 20 + Math.sin(a) * r;
    M.line(x - Math.cos(b) * l, y - 0.5, z - Math.sin(b) * l, x + Math.cos(b) * l, y + rng.range(-1, 2), z + Math.sin(b) * l, c, 2);
    for (const q of [-1, 1]) ball(M, x + Math.cos(b) * l * q, y, z + Math.sin(b) * l * q, 1.6, c);
  }
  // A rib cage standing out of it.
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) for (let q = 0; q < 14; q++) {
    const a = q * 0.17;
    M.set(12 + k * 2.6, 9 + Math.sin(a) * 11 - k * 0.3, 17 + s * Math.cos(a - 0.5) * (5.4 - k * 0.3), c(k, 10 + q, q));
  }
  skull(M, 25, 13, 24, 7, seed + 1);
  skull(M, 11, 6, 30, 5.6, seed + 2, 0.7);
  skull(M, 31, 5, 13, 5, seed + 3, 0);
  return bundle([[M, 0.11, 20, 0.5, 20]]);
}

/** A rack of whole trunks hung with what the giants mean to eat: sides of mutton, hams, a string of sausages, a brace of giant birds. */
export function buildMeatRack(seed) {
  const M = new VoxelModel(46, 42, 18);
  trunk(M, [5, 0, 4], [8, 38, 9], 2.1, seed, [0.9]);
  trunk(M, [6, 0, 15], [8, 38, 9], 1.8, seed + 1);
  trunk(M, [41, 0, 4], [38, 38, 9], 2.1, seed + 2, [0.9]);
  trunk(M, [40, 0, 15], [38, 38, 9], 1.8, seed + 3);
  trunk(M, [2, 36, 9], [44, 36, 9], 1.9, seed + 4);
  const flesh = (fat) => (x, y, z) => J(Math.abs(vnoise(x * 0.5, y * 0.35, seed + fat) - 0.5) < 0.09 ? 0xe8c8a8 : mix(0x7a241c, 0xb8463a, hash3(x >> 1, y >> 1, z >> 1, seed)), x, y, z, seed, 0.06);
  /** A side: ribs showing down its open face. */
  const side = (cx, top, h) => {
    M.line(cx, 35, 9, cx, top, 9, 0x8a8f98, 1);
    for (let y = 0; y < h; y++) {
      const t = y / h;
      const hw = 3.2 + Math.sin(t * 2.6) * 2.3 - t * 1.4;
      for (let x = -Math.ceil(hw); x <= hw; x++) for (let z = -2; z <= 2; z++) {
        if ((x / hw) ** 2 + (z / 2.6) ** 2 > 1) continue;
        const rib = z === 2 && y % 3 === 0 && t > 0.2 && t < 0.72 && x > -hw * 0.5;
        M.set(cx + x, top - y, 9 + z, rib ? BONE.hi : z === -2 ? J(0xd8b890, x, y, z, seed, 0.06) : flesh(cx)(cx + x, y, z));
      }
    }
    M.box(cx - 1, top - h - 3, 8, cx + 1, top - h, 10, BONE.hi);
  };
  side(14, 32, 20 + (seed % 3) * 2);
  side(24, 31, 23);
  // Hams, and a loop of sausage.
  M.line(32, 35, 9, 32, 30, 9, 0xc0a068, 1);
  ball(M, 32, 25, 9, 4, flesh(3));
  ball(M, 32, 21, 9, 3, flesh(4));
  M.box(31, 15, 8, 33, 19, 10, BONE.hi);
  for (let k = 0; k < 15; k++) ball(M, 18 + k * 1.2, 33 - Math.sin((k / 14) * Math.PI) * 9, 12, k % 3 === 2 ? 0.9 : 1.7, k % 3 === 2 ? 0xc0a068 : J(0x9a4a30, k, 1, 1, seed, 0.1));
  return bundle([[M, 0.115, 23, 0, 9]]);
}

/** A cook-pot a hunter could stand in, on three stones over a fire, stew to the brim and a bone for a ladle. */
export function buildCauldron(seed) {
  const S = 40;
  const M = new VoxelModel(S, 40, S);
  for (let k = 0; k < 3; k++) stone(M, 20 + Math.cos(k * 2.094 + 0.5) * 13, 4, 20 + Math.sin(k * 2.094 + 0.5) * 13, 5.4, seed + k, 0);
  for (let k = 0; k < 7; k++) trunk(M, [20 + Math.cos(k * 0.9) * 13, 1, 20 + Math.sin(k * 0.9) * 13], [20 - Math.cos(k * 0.9) * 2, 3, 20 - Math.sin(k * 0.9) * 2], 1.5, seed + k);
  for (let y = 0; y < 22; y++) {
    const t = y / 21;
    const r = t < 0.72 ? 15.6 * Math.sqrt(1 - (1 - t / 0.72) ** 2 * 0.86) : 15.6 - Math.sin(((t - 0.72) / 0.28) * Math.PI) * 1.7;
    for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - 20, z + 0.5 - 20);
      if (d > r) continue;
      const a = Math.atan2(z - 20, x - 20);
      const wall = d > r - 1.8 || y < 2;
      if (!wall) {
        if (y === 18) M.set(x, y + 9, z, J(vnoise(x * 0.4, z * 0.4, seed) > 0.62 ? 0xe0b060 : vnoise(x * 0.4 + 9, z * 0.4, seed) > 0.7 ? 0x7a9a3c : 0x9a4a22, x, y, z, seed, 0.08));
        continue;
      }
      const rim = y > 19;
      const rivet = y === 14 && Math.abs(((a * 6) / Math.PI) % 1) < 0.2;
      const sooty = clamp(1 - y / 9 + hash3(x >> 1, y, z >> 1, seed) * 0.3, 0, 1);
      M.set(x, y + 9, z, J(rivet ? 0xe0a468 : rim ? 0xb87040 : mix(mix(0x6e3c22, 0xac683a, clamp(t + Math.cos(a - 0.8) * 0.3, 0, 1)), SOOT, sooty * 0.85), x, y, z, seed, 0.06));
    }
  }
  // Things bobbing in it, and the ladle.
  ball(M, 14, 28, 23, 2.2, 0xe8dcc0);
  ball(M, 25, 28, 14, 2, 0xc85a34);
  M.line(24, 27, 24, 34, 39, 30, (x, y, z) => J(BONE.hi, x, y, z, seed, 0.06), 2);
  ball(M, 34, 38, 30, 2, BONE.hi);
  return bundle([[M, 0.115, 20, 0.5, 20]]);
}

/** A hide scraped and stretched to dry on a frame of trunks, the eye daubed on it. */
export function buildHideFrame(seed) {
  const M = new VoxelModel(42, 44, 9);
  trunk(M, [5, 0, 4], [3, 42, 4], 1.9, seed, [0.18, 0.86]);
  trunk(M, [36, 0, 4], [38, 42, 4], 1.9, seed + 1, [0.18, 0.86]);
  trunk(M, [1, 37, 5], [41, 38, 5], 1.6, seed + 2);
  trunk(M, [1, 8, 5], [41, 7, 5], 1.6, seed + 3);
  for (let y = 11; y < 35; y++) for (let x = 6; x < 36; x++) {
    const dx = (x + 0.5 - 21) / 14;
    const dy = (y + 0.5 - 23) / 12;
    // Four legs of hide drawn out to the corners, a waist between.
    if (Math.abs(dx) ** 2.4 + Math.abs(dy) ** 2.4 > 1.02 + Math.abs(dx * dy) * 0.9 - (Math.abs(dx) < 0.3 && Math.abs(dy) > 0.86 ? 0.4 : 0)) continue;
    const spot = vnoise(x * 0.18, y * 0.18, seed) > 0.6;
    const e = Math.hypot(dx, dy);
    M.set(x, y, 5, J(e > 0.94 ? shade(HIDE.lo, 0.8) : spot ? HIDE.lo : mix(HIDE.hi, 0xc49a6a, 1 - e), x, y, 5, seed, 0.06));
  }
  for (const [x0, y0, x1, y1] of [[8, 33, 4, 38], [34, 33, 38, 38], [8, 13, 4, 8], [34, 13, 38, 8], [21, 34, 21, 38], [21, 12, 21, 8], [7, 23, 4, 24], [35, 23, 38, 24]]) M.line(x0, y0, 5, x1, y1, 5, 0xc0a068, 1);
  if (seed % 2) eyeSign(M, 21, 23, 5, (x, y) => (M.get(x, y, 5) ? 6 : null), false);
  return bundle([[M, 0.115, 21, 0, 4]]);
}

/** A totem: the skulls of what the giants have eaten threaded on a trunk, feathers and teeth on cords, the eye on top. */
export function buildSkullTotem(seed, tall = 6.4) {
  const V = 0.12;
  const H = Math.round(tall / V);
  const M = new VoxelModel(34, H + 14, 30);
  for (let k = 0; k < 5; k++) stone(M, 17 + Math.cos(k * 1.26) * 5, 1.6, 13 + Math.sin(k * 1.26) * 5, 3.4, seed + k, 0.4);
  trunk(M, [17, 0, 13], [17, H, 13], 2.3, seed, [0.24, 0.62, 0.9]);
  const n = Math.floor((H - 16) / 12);
  for (let k = 0; k < n; k++) skull(M, 17, 14 + k * 12, 16, 8.4 - k * 0.6, seed + k, k % 2 ? 0.7 : 1.15);
  // The eye on a shield of hide.
  for (let y = -8; y <= 8; y++) for (let x = -10; x <= 10; x++) if (Math.abs(x) / 10.5 + Math.abs(y) / 9 < 1) M.set(17 + x, H + 4 + y, 14, J(HIDE.lo, x, y, 1, seed, 0.08));
  eyeSign(M, 17, H + 4, 5, () => 15);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const x = 17 + s * (5 + k * 2);
    const top = H - 1 - k;
    for (let q = 0; q < 9; q++) M.set(x, top - q, 14, q < 5 ? 0xc0a068 : q % 2 ? 0x8a2e20 : 0xe8dcc0);
  }
  return bundle([[M, V, 17, 0.5, 13]]);
}

/** A heap of what the giants have carried off: coin in drifts, a chest stove in, shields, a cart's wheel, a crown. */
export function buildLootHeap(seed) {
  const S = 42;
  const M = new VoxelModel(S, 30, S);
  const coin = (x, y, z) => J(hash3(x, y, z, seed) > 0.8 ? 0xfff0a8 : hash3(x, y, z, seed + 1) > 0.82 ? 0xd0d4dc : mix(0xa8781c, 0xf2c94c, hash3(x >> 1, y, z >> 1, seed)), x, y, z, seed, 0.06);
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x + 0.5 - 21, (z + 0.5 - 21) * 1.08) / 19;
    const h = Math.max(0, 1 - d) ** 0.8 * 13 + (vnoise(x * 0.24, z * 0.24, seed) - 0.5) * 3.4;
    for (let y = Math.max(0, Math.floor(h) - 3); y < h; y++) M.set(x, y, z, coin(x, y, z));
    if (h <= 0 && d < 1.1 && hash3(x, z, 1, seed) > 0.86) M.set(x, 0, z, coin(x, 0, z));
  }
  // The chest, tipped, its lid thrown back.
  for (let y = 0; y < 9; y++) for (let z = 0; z < 10; z++) for (let x = 0; x < 15; x++) {
    const edge = x === 0 || x === 14 || z === 0 || z === 9 || y === 0;
    const X = 5 + x;
    const Y = 4 + y + Math.floor(x / 5);
    if (edge) M.set(X, Y, 24 + z, x % 7 === 0 || y === 8 ? 0x5a5f68 : bark(x, y, z, seed));
    else if (y > 5) M.set(X, Y, 24 + z, coin(x, y, z));
    if (z === 0 && y < 8) M.set(X, Y + 9, 23 - (y >> 1), x % 7 === 0 ? 0x5a5f68 : bark(x, y, z, seed + 1));
  }
  const disc = (cx, cy, cz, r, paint) => {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y);
      if (d <= r + 0.2) M.set(cx + x, cy + y, cz - Math.round(y * 0.45), paint(x, y, d));
    }
  };
  disc(29, 10, 31, 7, (x, y, d) => (d > 5.8 ? 0x7c828c : d < 1.8 ? 0xe0b444 : (x > 0) === (y > 0) ? 0x9a2e24 : 0xd8ccb0));
  if (seed % 2) disc(13, 14, 14, 8, (x, y, d) => (d > 6.4 || d < 2 || Math.min(Math.abs(x), Math.abs(y), Math.abs(Math.abs(x) - Math.abs(y)) * 0.7) < 0.8 ? bark(x, y, 1, seed) : null));
  // A sword stood in the heap, a helm, a crown on top of it all, gems.
  M.box(26, 10, 19, 28, 27, 20, 0xb8c0cc);
  M.box(23, 25, 19, 31, 26, 20, 0xe0b444);
  M.box(26, 26, 19, 28, 30, 20, 0x5a2a1c);
  ball(M, 34, 7, 20, 3.4, (x, y, z) => J(0x8a909a, x, y, z, seed, 0.06));
  M.box(33, 5, 23, 36, 6, 24, SOOT);
  for (let k = 0; k < 12; k++) for (let y = 0; y < (k % 2 ? 4 : 2); y++) M.set(20 + Math.cos(k * 0.524) * 3.2, 13 + y, 23 + Math.sin(k * 0.524) * 3.2, 0xf6cf52);
  for (let k = 0; k < 9; k++) {
    const a = hash3(k, 1, 6, seed) * 6.283;
    const r = 6 + hash3(k, 2, 6, seed) * 11;
    M.box(21 + Math.cos(a) * r, (1 - r / 19) * 12 + 1, 21 + Math.sin(a) * r, 23 + Math.cos(a) * r, (1 - r / 19) * 12 + 3, 23 + Math.sin(a) * r, [0xff4a5a, 0x4ad0ff, 0x5ae88a][k % 3], true);
  }
  return bundle([[M, 0.1, 21, 0, 21]]);
}

/** A fire on the floor: a ring of stones, whole logs burnt through, embers under them. The flame is drawn apart. */
export function buildFirePit(seed) {
  const S = 34;
  const M = new VoxelModel(S, 12, S);
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x + 0.5 - 17, z + 0.5 - 17);
    if (d > 13) continue;
    const hot = d < 9 && vnoise(x * 0.4, z * 0.4, seed) > 0.42 + d * 0.03;
    M.set(x, 0, z, hot ? (vnoise(x * 0.6, z * 0.6, seed + 1) > 0.55 ? 0xffb03a : 0xe0481a) : J(d > 9 ? 0x3a3230 : 0x5a5050, x, 0, z, seed, 0.16), hot);
  }
  for (let k = 0; k < 11; k++) stone(M, 17 + Math.cos(k * 0.571) * 13, 2, 17 + Math.sin(k * 0.571) * 13, 3.2 + hash3(k, 2, 7, seed) * 0.9, seed + k, 0);
  for (let k = 0; k < 5; k++) {
    const a = k * 1.257 + 0.4;
    const from = [17 + Math.cos(a) * 9, 1.6, 17 + Math.sin(a) * 9];
    const n = 16;
    for (let q = 0; q <= n; q++) {
      const t = q / n;
      ball(M, from[0] + (17 - from[0]) * t, from[1] + t * 5.4, from[2] + (17 - from[2]) * t, 1.7, (x, y, z) => (t > 0.45 ? (hash3(x, y, z, seed) > 0.74 ? 0xff7a24 : SOOT) : bark(x, y, z, seed + k)));
    }
  }
  return bundle([[M, 0.1, 17, 0, 17]]);
}

/** A giant's torch: a trunk driven into the floor with a bowl of clay and pitch on it. The flame is drawn apart, at 3.4 m. */
export function buildGreatTorch(seed) {
  const M = new VoxelModel(16, 30, 16);
  for (let k = 0; k < 4; k++) stone(M, 8 + Math.cos(k * 1.57) * 3.6, 1.2, 8 + Math.sin(k * 1.57) * 3.6, 2.8, seed + k, 0.4);
  trunk(M, [8, 0, 8], [8, 23, 8], 1.8, seed, [0.5, 0.94]);
  for (let y = 0; y < 5; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot(x + 0.5 - 8, z + 0.5 - 8);
    const r = 3 + y * 0.9;
    if (d > r) continue;
    if (y === 4 && d < r - 1.4) M.set(x, 23 + y, z, hash3(x, y, z, seed) > 0.5 ? 0xffa030 : 0xc83a10, true);
    else M.set(x, 23 + y, z, J(y === 3 ? OCHRE : 0x8a5a3a, x, y, z, seed, 0.08));
  }
  return bundle([[M, 0.125, 8, 0, 8]]);
}

/** A club nobody but a giant could lift, leant where its owner left it: a knotted trunk, tusks driven through its head. Leans back to -z. */
export function buildGiantClub(seed) {
  const M = new VoxelModel(22, 46, 20);
  for (let k = 0; k < 60; k++) {
    const t = k / 60;
    const y = 1 + (1 - t) * 40;
    const z = 4 + t * 9;
    const r = 1.7 + t ** 2.2 * 4.2 + Math.sin(k * 0.7 + seed) * 0.35;
    ball(M, 11 + Math.sin(t * 3 + seed) * 0.8, y, z, r, (x, yy, zz) => (t < 0.18 ? J(yy % 3 ? 0x9a7a4a : 0x6a5030, x, yy, zz, seed, 0.06) : hash3(x >> 1, yy >> 1, zz >> 1, seed) > 0.93 ? BARK.lo : bark(x, yy, zz, seed)));
  }
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4;
    const y = 5 + k * 2.4;
    const z = 12 - k * 0.6;
    for (let q = 0; q < 5; q++) ball(M, 11 + Math.cos(a) * (4 + q), y + q * 0.4, z + Math.sin(a) * (4 + q), 1.4 - q * 0.26, (x, yy, zz) => J(mix(BONE.lo, BONE.hi, q / 4), x, yy, zz, seed, 0.05));
  }
  return bundle([[M, 0.125, 11, 0, 13]]);
}

/** Where a giant sleeps: a drift of straw, fleeces and hides thrown over it, a boulder for a pillow. Its head is to -z. */
export function buildGiantBed(seed) {
  const M = new VoxelModel(32, 14, 50);
  for (let z = 0; z < 50; z++) for (let x = 0; x < 32; x++) {
    const d = (Math.abs(x + 0.5 - 16) / 14) ** 2.6 + (Math.abs(z + 0.5 - 25) / 23) ** 2.6;
    const h = (1 - d) * 5 + (vnoise(x * 0.3, z * 0.3, seed) - 0.4) * 2;
    for (let y = 0; y < h; y++) M.set(x, y, z, J(mix(0xa07c34, 0xe2c066, hash3(x, y, z >> 1, seed)), x, y, z, seed, 0.09));
    const furs = z > 14 && z < 44 && Math.abs(x + 0.5 - 16) < 11 + Math.sin(z * 0.5) * 1.6;
    if (furs) {
      const y = Math.ceil(Math.max(0, h));
      const patch = Math.floor((z - 14) / 8) + (x > 16 ? 1 : 0);
      const c = [HIDE.lo, 0x7a5636, FLEECE.hi, 0x4a3426][patch % 4];
      M.set(x, y, z, J(c, x, y, z, seed, 0.12));
      if (hash3(x, z, 1, seed) > 0.4) M.set(x, y + 1, z, J(shade(c, 1.12), x, y, z, seed, 0.12));
    }
  }
  stone(M, 16, 4, 8, 6, seed, 0.1);
  for (let x = 9; x < 23; x++) for (let z = 4; z < 13; z++) if (M.get(x, 9, z) || M.get(x, 8, z)) M.set(x, 10, z, J(FLEECE.hi, x, 1, z, seed, 0.08));
  return bundle([[M, 0.13, 16, 0, 25]]);
}

/** The butcher's block: a stump three hunters could stand on, a cleaver sunk in it, a half-cut joint. */
export function buildButcherBlock(seed) {
  const S = 28;
  const M = new VoxelModel(S, 34, S);
  for (let y = 0; y < 14; y++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const a = Math.atan2(z - 14, x - 14);
    const d = Math.hypot(x + 0.5 - 14, z + 0.5 - 14);
    const r = 11 + Math.sin(a * 5 + seed) * 0.8 + Math.max(0, 3 - y) * 0.7;
    if (d > r || (d < r - 2.4 && y < 13)) continue;
    const blood = y === 13 && vnoise(x * 0.25, z * 0.25, seed) > 0.58;
    M.set(x, y, z, y === 13 ? J(blood ? 0x7a2018 : shade(BARK.cut, Math.floor(d) % 2 ? 0.84 : 1), x, y, z, seed, 0.06) : bark(x, y, z, seed));
  }
  M.box(8, 13, 12, 19, 25, 14, (x, y) => (y < 15 ? 0xe4e8ee : J(0x8c929c, x, y, 1, seed, 0.06)));
  M.set(17, 22, 12, SOOT);
  M.set(17, 22, 13, SOOT);
  trunk(M, [19, 24, 13], [27, 27, 13], 1.3, seed);
  ball(M, 11, 16, 20, 3.4, (x, y, z) => J(hash3(x >> 1, y, z >> 1, seed) > 0.75 ? 0xe8c8a8 : 0xa83a30, x, y, z, seed, 0.06));
  M.box(6, 15, 19, 9, 17, 21, BONE.hi);
  return bundle([[M, 0.115, 14, 0, 14]]);
}

/** A giant's footprint, trodden into the earth: a heel, a ball and four toes, a little water standing in it. */
export function buildFootprint(seed) {
  const M = new VoxelModel(18, 2, 28);
  const pad = (cx, cz, rx, rz) => {
    for (let z = 0; z < 28; z++) for (let x = 0; x < 18; x++) {
      const d = ((x + 0.5 - cx) / rx) ** 2 + ((z + 0.5 - cz) / rz) ** 2;
      if (d < 1) M.set(x, 0, z, J(d < 0.5 ? 0x4a3a2c : 0x5e4a38, x, 0, z, seed, 0.1));
    }
  };
  pad(9, 22, 4.4, 4.6);
  pad(9, 15, 4.8, 6);
  pad(9, 10, 6.4, 4.6);
  [[3.4, 4.4, 1.7], [7, 2.8, 1.8], [10.8, 2.8, 1.8], [14.6, 4.6, 1.9]].forEach(([x, z, r]) => pad(x, z, r, r * 1.15));
  return bundle([[M, 0.1, 9, 0.8, 14]]);
}

/** The King's seat: boulders stacked into a chair three times a hunter's height, tusks for arms, the eye over it. Faces +z. */
export function buildKingSeat() {
  const V = 0.2;
  const Wd = 62;
  const H = 68;
  const T = 42;
  const M = new VoxelModel(Wd, H, T);
  const c = Wd / 2;
  const slab = (x0, y0, z0, x1, y1, z1, seed) => {
    for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const ex = Math.min(x - x0, x1 - 1 - x);
      const ey = Math.min(y - y0, y1 - 1 - y);
      const ez = Math.min(z - z0, z1 - 1 - z);
      const rim = (ex < 1) + (ey < 1) + (ez < 1);
      if (rim > 1 && hash3(x >> 1, y >> 1, z >> 1, seed) > (rim > 2 ? 0.1 : 0.45)) continue;
      if (Math.min(ex, ey, ez) > 2) continue;
      const crack = Math.abs(vnoise((x + z) * 0.1, y * 0.09, seed + 5) - 0.5) < 0.016;
      const moss = ey < 1 && y > y0 && vnoise(x * 0.16, z * 0.16, seed + 7) > 0.66;
      M.set(x, y, z, J(moss ? MOSS : crack ? shade(ROCK.lo, 0.7) : mix(ROCK.lo, ROCK.hi, clamp(0.3 + vnoise(x * 0.14 + z * 0.1, y * 0.14, seed) * 0.5 + (y1 - y < 3 ? 0.15 : 0), 0, 1)), x, y, z, seed, 0.07));
    }
  };
  // Three steps of flat stones, the seat, its arms, and a back of standing slabs with the tallest in the middle.
  slab(1, 0, 2, Wd - 1, 3, T, 1);
  slab(5, 3, 2, Wd - 5, 6, T - 5, 2);
  slab(c - 15, 6, 6, c + 15, 15, T - 12, 3);
  for (const s of [-1, 1]) {
    slab(s < 0 ? 7 : Wd - 16, 6, 5, s < 0 ? 16 : Wd - 7, 24, T - 11, 4 + s);
    slab(s < 0 ? 5 : Wd - 18, 6, 1, s < 0 ? 18 : Wd - 5, 46 - (s > 0 ? 5 : 0), 7, 7 + s);
  }
  slab(c - 12, 6, 0, c + 12, 64, 7, 9);
  slab(c - 10, 62, 1, c + 10, 67, 6, 12);
  // The eye, cut a hand deep and painted, clay rays round it.
  const face = (x, y) => (M.get(x, y, 6) || M.get(x, y, 5) ? 7 : null);
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * 6.283;
    for (let q = 9; q < (k % 2 ? 14 : 11.6); q += 0.6) {
      const X = Math.round(c + Math.cos(a) * q * 0.8);
      const Y = Math.round(50 + Math.sin(a) * q);
      if (face(X, Y) !== null) M.set(X, Y, 7, k % 2 ? CLAY : OCHRE);
    }
  }
  eyeSign(M, c, 50, 7, face);
  // Hides over the back and seat, a fleece for a cushion.
  for (let y = 14; y < 40; y++) for (let x = c - 11; x < c + 11; x++) {
    if (y > 36 - Math.abs(x - c) * 0.2 + Math.sin(x * 0.8) || (y < 18 && Math.sin(x) > 0.4)) continue;
    M.set(x, y, 7, J(vnoise(x * 0.16, y * 0.16, 21) > 0.56 ? HIDE.lo : HIDE.hi, x, y, 7, 21, 0.08));
  }
  for (let z = 8; z < T - 11; z++) for (let x = c - 13; x < c + 13; x++) {
    const lap = z === T - 12 ? 7 : 1;
    for (let q = 0; q < lap; q++) if (q === 0 || hash3(x, q, 1, 5) > q * 0.1) M.set(x, 15 + (hash3(x >> 1, 1, z >> 1, 5) > 0.5 ? 1 : 0) - q, z, J(mix(FLEECE.lo, FLEECE.hi, hash3(x >> 1, 2, z >> 1, 5)), x, q, z, 5, 0.07));
  }
  // A tusk up from each arm, ringed with copper; skulls along the step; shields hung on the flanking slabs.
  for (const s of [-1, 1]) {
    for (let k = 0; k < 50; k++) {
      const t = k / 50;
      const x = c + s * (19.5 + Math.sin(t * 2.4) * 6 - t * 3);
      ball(M, x, 23 + t * 27, T - 15 + Math.sin(t * 3) * 7, 2.9 * (1 - t) + 0.7, (a, b, d) => (t > 0.06 && t < 0.13 ? 0xd88444 : J(mix(BONE.lo, BONE.hi, clamp(t * 1.2 + (k % 6 < 2 ? -0.2 : 0), 0, 1)), a, b, d, 3, 0.05)));
    }
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x, y);
      if (d < 6.4) M.set(c + s * 20 + x, 33 + y, 7 + (d < 2.4 ? 1 : 0), d > 5 ? 0x8a8f98 : d < 2.4 ? 0xe0b444 : (Math.atan2(y, x) * 4) % 2 > 0 ? 0x7a2a20 : 0x3c4a52);
    }
    for (let k = 0; k < 3; k++) skull(M, c + s * (8 + k * 8.4), 8.4, T - 4, 5.4, k + 2, k === 1 ? 0 : 0.8);
  }
  return bundle([[M, V, c, 0, 20]]);
}

/** The great hearth: a ring of boulders round a fire of whole trees, two forked trunks and a spit with an ox on it. */
export function buildGreatHearth() {
  const V = 0.17;
  const S = 74;
  const M = new VoxelModel(S, 36, S);
  const c = S / 2;
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
    if (d > 27) continue;
    const hot = d < 22 && vnoise(x * 0.26, z * 0.26, 31) > 0.34 + d * 0.012;
    const h = d < 20 ? 1 + Math.round((1 - d / 20) * 2.4 + vnoise(x * 0.3, z * 0.3, 33) * 1.4) : 1;
    for (let y = 0; y < h; y++) M.set(x, y, z, hot && y === h - 1 ? (vnoise(x * 0.5, z * 0.5, 32) > 0.56 ? 0xffc04a : 0xe0481a) : J(0x4a4240, x, y, z, 34, 0.18), hot && y === h - 1);
  }
  for (let k = 0; k < 17; k++) stone(M, c + Math.cos(k * 0.3696) * 28, 3.4, c + Math.sin(k * 0.3696) * 28, 5.2 + hash3(k, 1, 8, 5) * 1.6, 40 + k, 0.12);
  for (let k = 0; k < 7; k++) {
    const a = k * 0.8976 + 0.3;
    const n = 34;
    for (let q = 0; q <= n; q++) {
      const t = q / n;
      ball(M, c + Math.cos(a) * 21 * (1 - t), 2 + t * 13, c + Math.sin(a) * 21 * (1 - t), 2.9 - t * 0.6, (x, y, z) => (t > 0.3 ? (hash3(x, y, z, 5) > 0.72 ? (hash3(x, y, z, 6) > 0.6 ? 0xffa030 : 0xe8541c) : SOOT) : bark(x, y, z, 50 + k)));
    }
  }
  return bundle([[M, V, c, 0, c]]);
}

/** The spit over it: forked trunks either side and an ox turning on a pole, browned on top and black beneath. */
export function buildGreatSpit() {
  const V = 0.17;
  const M = new VoxelModel(82, 42, 24);
  for (const x of [5, 76]) {
    trunk(M, [x, 0, 12], [x, 32, 12], 3, 60 + x, [0.3, 0.7]);
    for (const s of [-1, 1]) trunk(M, [x, 30, 12], [x, 40, 12 + s * 5], 1.8, 62 + x);
  }
  trunk(M, [0, 35, 12], [81, 35, 12], 1.5, 70);
  const roast = (x, y, z) => J(mix(0x4a1e10, 0xc07034, clamp((y - 27) / 14 + (hash3(x >> 1, y >> 1, z >> 1, 71) - 0.5) * 0.4, 0, 1)), x, y, z, 72, 0.07);
  for (let x = 22; x < 58; x++) {
    const t = (x - 22) / 36;
    ball(M, x, 34 + Math.sin(t * 3) * 1, 12, 5.4 + Math.sin(t * Math.PI) * 2.6 - (t > 0.8 ? (t - 0.8) * 10 : 0), roast);
  }
  ball(M, 62, 35, 12, 3.6, roast);
  ball(M, 66, 34, 12, 2.6, roast);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) ball(M, 61 - k * 0.3, 38 + k * 0.7, 12 + s * (2.6 + k * 0.6), 1.1 - k * 0.1, BONE.hi);
    for (const x of [27, 52]) for (let k = 0; k < 9; k++) ball(M, x + (x > 40 ? k * 0.7 : -k * 0.7), 30 - k * 0.6, 12 + s * 5, 1.9 - k * 0.12, k > 6 ? BONE.hi : roast);
  }
  return bundle([[M, V, 41, 0, 12]]);
}

/** One post of a rolled stone's gateway: boulders piled as high as a house, a horned skull on top looking down the way (-z). */
export function buildGatePost(seed) {
  const M = new VoxelModel(30, 62, 30);
  let y = 5;
  for (let k = 0; k < 6; k++) {
    const r = 9.4 - k * 0.85;
    stone(M, 15 + (hash3(k, 1, 2, seed) - 0.5) * 3, y, 15 + (hash3(k, 2, 2, seed) - 0.5) * 3, r, seed + k, 0.3);
    y += r * 1.28;
  }
  stone(M, 5, 3, 6, 4.4, seed + 20, 0.4);
  stone(M, 25, 3, 8, 5, seed + 21, 0.4);
  const S = new VoxelModel(30, 18, 26);
  skull(S, 15, 7, 9, 10, seed, 1.2);
  // Rope round the top stone, teeth strung on it.
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * 6.283;
    ball(M, 15 + Math.cos(a) * 6.8, 46 - Math.abs(Math.sin(a * 3)) * 2, 15 + Math.sin(a) * 6.8, 1, 0xb89860);
    if (k % 5 === 0) M.box(15 + Math.cos(a) * 7.4, 41, 15 + Math.sin(a) * 7.4, 16 + Math.cos(a) * 7.4, 44, 16 + Math.sin(a) * 7.4, BONE.hi);
  }
  return [...bundle([[M, 0.15, 15, 1, 15]]), ...bundle([[S, 0.13, 15, -56, 9]])].map((p) => (p.geo ? { ...p, geo: p.geo.rotateY(Math.PI) } : p));
}

/**
 * The stone that shuts a way: a wheel of rock on edge, `R` metres across its half, the eye cut in both its faces with
 * rays of clay and ochre, its rim worn by the rolling. Its axis lies along z and its middle at the origin.
 */
export function buildRolledStone(R) {
  const V = 0.17;
  const S = Math.ceil((R / V) * 2) + 2;
  const T = 15;
  const M = new VoxelModel(S, S, T);
  const c = S / 2;
  const r0 = R / V;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - c;
    const dy = y + 0.5 - c;
    const d = Math.hypot(dx, dy);
    const a = Math.atan2(dy, dx);
    const edge = r0 - Math.max(0, vnoise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9, 81) - 0.55) * 5;
    if (d > edge) continue;
    const u = d / r0;
    const half = u > 0.9 ? 5 : u > 0.76 ? 7 : 6;
    for (let z = 0; z < T; z++) {
      const dz = Math.abs(z + 0.5 - T / 2);
      if (dz > half || (dz < half - 2 && u < 0.86)) continue;
      const face = dz > half - 1.1;
      const crack = Math.abs(vnoise(x * 0.09, y * 0.09, 82) - 0.5) < 0.014 && u > 0.5;
      let col = mix(ROCK.lo, ROCK.hi, clamp(0.35 + vnoise(x * 0.16, y * 0.16, 83 + z) * 0.5, 0, 1));
      let glow = false;
      if (crack) col = shade(ROCK.lo, 0.6);
      else if (face) {
        const ray = ((a / 6.2832) * 16 + 16) % 1;
        const long = Math.floor(((a / 6.2832) * 16 + 16) % 2);
        if (u < 0.09 && Math.abs(dx) < r0 * 0.05) col = SOOT;
        else if (Math.abs(dx) < r0 * 0.05 && Math.abs(dy) < r0 * 0.2) col = SOOT;
        else if (u < 0.27) {
          col = u < 0.17 ? OGRE.eyeHi : EYE;
          glow = true;
        } else if (u < 0.31) col = SOOT;
        else if (u < 0.42) col = CLAY;
        else if (u < 0.45) col = OCHRE;
        else if (u < (long ? 0.7 : 0.6) && Math.abs(ray - 0.5) < 0.2) col = long ? CLAY : OCHRE;
        else if (u > 0.78 && u < 0.88 && Math.floor((a / 6.2832) * 48 + 48) % 3 === 0) col = shade(ROCK.lo, 0.7);
      }
      M.set(x, y, z, glow ? col : J(col, x, y, z, 84, 0.07), glow);
    }
  }
  return bundle([[M, V, c, c, T / 2]]);
}
