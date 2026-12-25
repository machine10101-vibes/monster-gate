import { hash3, jitter, shade } from '../../../engine/voxel.js';
import { MARBLE } from '../../holyCastle.js';
import { Block, grain } from '../carve.js';
import { darkIron, gilt, oak, SANDSTONE, steel } from '../stone.js';

/** What stands on the sand of the Grand Coliseum. */

const TAU = Math.PI * 2;
const marble = grain(MARBLE, 13, 3, 0.02);
const sandstone = grain(SANDSTONE, 15, 3, 0.02);
const crimson = grain([0xa82c22, 0x94241c, 0xbb382c], 23, 2, 0.03);
const leather = grain([0x6b4022, 0x7a4c2a, 0x5a341b], 24, 2, 0.03);

/** A bronze gladiator, sword to the sky, on a drum of marble and gold with his victories carved round it. */
export function champion({ r }) {
  const B = new Block(4.2, 8.7, 4.2, 0.08);
  const bronze = grain([0xb9813c, 0xa8722f, 0xc48c44, 0xb07836], 21, 3, 0.02);
  const worn = grain([0x7a4f22, 0x6b441c, 0x84592a], 22, 2, 0.02);
  // Three broad steps, a carved drum, and a cornice with a run of dentils under it.
  B.turned([[0, r], [0.24, r]], marble);
  B.turned([[0.24, r - 0.1], [0.32, r - 0.1]], gilt);
  B.turned([[0.32, r - 0.24], [0.5, r - 0.24]], marble);
  const relief = (a, y) => {
    // Twelve panels: a shield, then crossed swords, turn about.
    const n = a * 12;
    const u = ((n % 1) - 0.5) * 0.76;
    const v = y - 0.93;
    if (Math.abs(u) > 0.34) return 2;
    if (Math.floor(n) % 2) return Math.abs(Math.abs(u) - Math.abs(v) * 0.72) < 0.055 && Math.abs(v) < 0.33 ? 1 : 0;
    return Math.hypot(u, v) < 0.27 ? (Math.hypot(u, v) < 0.09 || Math.hypot(u, v) > 0.2 ? 1 : 3) : 0;
  };
  B.turned({ y0: 0.5, y1: 1.36, most: r - 0.3, r: (y, a) => (relief(a, y) ? r - 0.3 : r - 0.4) }, (i, j, k, a, d) => {
    const m = relief(a, (j + 0.5) * B.v);
    return d > 0.12 ? marble(i, j, k) : m === 1 ? gilt(i, j, k) : m === 3 ? crimson(i, j, k) : m === 2 ? marble(i, j, k) : shade(marble(i, j, k), 0.8);
  });
  B.turned({ y0: 1.36, y1: 1.44, most: r - 0.2, r: (y, a) => ((a * 48) % 1 < 0.55 ? r - 0.2 : r - 0.34) }, marble);
  B.turned([[1.44, r - 0.12], [1.52, r - 0.12]], gilt);
  B.turned([[1.52, r - 0.2], [1.68, r - 0.3]], marble);

  // The man himself: weight on the back leg, shoulders open, everything two and a half times life.
  const s = 2.45;
  const P = (x, y, z) => [x * s, 1.66 + y * s, z * s];
  const limb = (a, b, r0, r1, c) => B.limb(P(...a), P(...b), r0 * s, r1 * s, c);
  const ball = (x, y, z, rx, ry, rz, c) => B.ball(...P(x, y, z), rx * s, ry * s, rz * s, c);
  const legs = [[-0.12, -0.18, -0.12], [0.12, 0.2, 0.13]];
  for (const [hip, foot, dz] of legs) {
    const side = Math.sign(hip);
    limb([hip, 0.92, 0], [side * 0.18, 0.52, dz * 0.7 + 0.05], 0.105, 0.075, bronze);
    limb([side * 0.18, 0.5, dz * 0.7 + 0.04], [foot, 0.1, dz], 0.08, 0.052, bronze);
    ball(side * 0.185, 0.36, dz * 0.8, 0.075, 0.12, 0.08, bronze);
    // Greaves with a ridge down the shin, and a boot.
    limb([side * 0.18, 0.5, dz * 0.7 + 0.09], [foot, 0.12, dz + 0.045], 0.06, 0.045, gilt);
    limb([foot, 0.05, dz - 0.05], [foot * 1.1, 0.04, dz + 0.16], 0.055, 0.045, worn);
  }
  ball(0, 0.96, 0, 0.17, 0.12, 0.13, bronze);
  // The kilt: strips of leather shod in bronze, swinging with the step.
  B.turned({ y0: P(0, 0.62, 0)[1], y1: P(0, 0.98, 0)[1], most: 0.3 * s, r: (y, a) => (0.19 + (0.98 - (y - 1.66) / s) * 0.2 - ((a * 20) % 1 < 0.2 ? 0.03 : 0)) * s }, (i, j, k, a) => ((a * 20) % 1 < 0.2 ? worn(i, j, k) : j * B.v < P(0, 0.67, 0)[1] ? gilt(i, j, k) : Math.floor(a * 20) % 2 ? bronze(i, j, k) : leather(i, j, k)), { from: 0.12 * s });
  B.turned([[P(0, 0.96, 0)[1], 0.195 * s], [P(0, 1.03, 0)[1], 0.19 * s]], gilt);
  // A muscled cuirass.
  ball(0, 1.16, 0, 0.165, 0.18, 0.12, bronze);
  ball(0, 1.36, 0.0, 0.215, 0.17, 0.14, bronze);
  for (const x of [-0.085, 0.085]) { ball(x, 1.38, 0.09, 0.09, 0.065, 0.06, bronze); ball(x * 0.55, 1.17, 0.1, 0.04, 0.035, 0.035, bronze); ball(x * 0.55, 1.24, 0.1, 0.04, 0.03, 0.035, bronze); }
  for (const x of [-1, 1]) for (let q = 0; q < 3; q++) ball(x * (0.235 + q * 0.018), 1.5 - q * 0.05, 0, 0.085 - q * 0.008, 0.05, 0.1, q === 1 ? bronze : gilt);
  limb([0, 1.48, 0], [0, 1.6, 0.01], 0.06, 0.055, bronze);
  // The cloak: folds falling from the shoulders to the calf, lifted a little by the wind.
  B.fill(-0.26 * s, P(0, 0.2, 0)[1], -0.46 * s, 0.26 * s, P(0, 1.5, 0)[1], -0.06 * s, (x, y, z, i, j, k) => {
    const h = (y - 1.66) / s;
    const t = (1.5 - h) / 1.3;
    const [u, w] = [x / s, z / s];
    const wide = 0.2 + t * 0.055;
    const face = -0.13 - t * 0.2 - Math.sin(u * 34 + t * 2.4) * 0.018 * (0.4 + t) - t * t * 0.03;
    if (Math.abs(u) > wide || Math.abs(w - face) > 0.032) return null;
    if (h < 0.24 + (Math.sin(u * 40) + 1) * 0.02) return null;
    return Math.abs(u) > wide - 0.03 || h < 0.31 ? gilt(i, j, k) : shade(crimson(i, j, k), Math.sin(u * 34 + t * 2.4) > 0.2 ? 1.12 : 0.86);
  });
  // The helm: cheek plates, a slit for the eyes, a crest of horsehair from brow to nape.
  ball(0, 1.72, 0.01, 0.105, 0.135, 0.125, bronze);
  B.box(-0.1 * s, P(0, 1.6, 0)[1], 0.02 * s, 0.1 * s, P(0, 1.7, 0)[1], 0.115 * s, bronze);
  B.box(-0.075 * s, P(0, 1.7, 0)[1], 0.1 * s, 0.075 * s, P(0, 1.735, 0)[1], 0.16 * s, 0x1c120a);
  B.box(-0.017 * s, P(0, 1.6, 0)[1], 0.1 * s, 0.017 * s, P(0, 1.71, 0)[1], 0.16 * s, 0x1c120a);
  B.box(-0.12 * s, P(0, 1.745, 0)[1], -0.12 * s, 0.12 * s, P(0, 1.775, 0)[1], 0.15 * s, (i, j, k) => (B.M.has(i, j, k) || (k > B.cz + 2 && B.M.has(i, j, k - 1)) ? gilt(i, j, k) : null));
  B.fill(-0.04 * s, P(0, 1.6, 0)[1], -0.3 * s, 0.04 * s, P(0, 2.06, 0)[1], 0.2 * s, (x, y, z, i, j, k) => {
    const [h, w] = [(y - 1.66) / s - 1.72, z / s - 0.005];
    const d = Math.hypot(h, w * 0.95);
    if (d < 0.115 || d > 0.225 + (hash3(i, j, k, 5) - 0.5) * 0.03 || h < -0.12 + Math.max(0, w) * 1.6) return null;
    return d < 0.14 ? gilt(i, j, k) : crimson(i, j, k);
  });
  // Sword arm up, and the blade over it.
  limb([-0.25, 1.48, 0], [-0.42, 1.66, 0.03], 0.066, 0.055, bronze);
  limb([-0.42, 1.66, 0.03], [-0.36, 1.92, 0.07], 0.056, 0.042, bronze);
  limb([-0.41, 1.7, 0.04], [-0.375, 1.86, 0.065], 0.058, 0.05, gilt);
  ball(-0.36, 1.95, 0.07, 0.045, 0.045, 0.05, bronze);
  limb([-0.37, 1.88, 0.07], [-0.355, 2.03, 0.07], 0.022, 0.022, leather);
  B.box(-0.46 * s, P(0, 2.02, 0)[1], 0.04 * s, -0.25 * s, P(0, 2.06, 0)[1], 0.11 * s, gilt);
  B.fill(-0.42 * s, P(0, 2.06, 0)[1], 0.03 * s, -0.28 * s, P(0, 2.86, 0)[1], 0.12 * s, (x, y, z, i, j, k) => {
    const h = (y - 1.66) / s;
    const half = 0.038 * Math.min(1, (2.84 - h) / 0.16);
    const u = Math.abs(x / s + 0.352);
    return u > half || Math.abs(z / s - 0.075) > 0.02 ? null : u < 0.014 ? 0xaeb8c6 : steel(i, j, k);
  });
  // The shield, turned to whoever is coming.
  limb([0.25, 1.46, 0], [0.4, 1.27, 0.06], 0.066, 0.055, bronze);
  limb([0.4, 1.27, 0.06], [0.42, 1.2, 0.24], 0.055, 0.045, bronze);
  const [sx, sy, sz] = P(0.47, 1.24, 0.24);
  B.beam(sx, sy, sz, 0.3 * s, 0.3 * s, 0.03 * s, [0, 0.62, 0], (i, j, k, p) => {
    const d = Math.hypot(p[0], p[1]) / s;
    if (d > 0.29) return null;
    const a = Math.atan2(p[1], p[0]);
    if (d > 0.25 || d < 0.06) return gilt(i, j, k);
    return Math.abs(((a / TAU) * 8 + 8.5) % 1 - 0.5) < 0.16 * (1.3 - d * 4) ? gilt(i, j, k) : crimson(i, j, k);
  });
  return B;
}

const flutes = (n, deep) => (a) => ((a * n) % 1 < 0.3 ? deep : 0);

/** A fluted column under a leafy capital, its wreath and its colours still on it from the last games. */
export function column({ r }) {
  const h = 6.7;
  const B = new Block(r * 2 + 0.2, h, r * 2 + 0.2, 0.1);
  const flute = flutes(16, 0.07);
  B.box(-r, 0, -r, r, 0.28, r, (i, j, k) => (j === 2 ? shade(sandstone(i, j, k), 1.1) : sandstone(i, j, k)));
  B.turned([[0.28, r - 0.02], [0.4, r + 0.02], [0.5, r - 0.06]], marble);
  B.turned([[0.5, r - 0.14], [0.6, r - 0.14]], gilt);
  const drumAt = (j) => j % 13;
  B.turned({ y0: 0.6, y1: 5.5, most: r, r: (y, a) => r - 0.22 - (y - 0.6) * 0.017 - flute(a) }, (i, j, k, a) => {
    const chip = hash3(i >> 1, j >> 1, k >> 1, 61) > 0.985;
    return shade(sandstone(i, j, k), drumAt(j) === 0 ? 0.7 : chip ? 0.78 : flute(a) ? 0.84 : 0.94 + hash3(Math.floor(j / 13), 1, 1, 62) * 0.1);
  });
  // Cloth wound round the shaft, its end hanging, and a wreath of gilded laurel over it.
  B.turned({ y0: 3.6, y1: 4.5, most: r, r: (y, a) => (Math.abs(y - 4.05 - Math.sin(a * TAU) * 0.18) < 0.3 ? r - 0.14 : 0) }, (i, j, k, a, d) => (d > 0.14 ? null : shade(crimson(i, j, k), (j + Math.round(a * 16)) % 3 ? 1 : 0.84)));
  B.box(-0.16, 2.6, r - 0.24, 0.24, 3.75, r - 0.12, (i, j, k) => (j < 28 + (i % 3) ? null : j < 30 + (i % 3) ? gilt(i, j, k) : shade(crimson(i, j, k), i % 2 ? 1 : 0.86)));
  B.turned({ y0: 4.4, y1: 4.75, most: r, r: (y, a) => r - 0.12 - (((a * 28 + (y > 4.57 ? 0.5 : 0)) % 1) < 0.4 ? 0.08 : 0) }, (i, j, k, a, d) => (d > 0.2 ? null : gilt(i, j, k)));
  // The capital: two rows of leaves turning out at the tip, and a scroll at each corner.
  B.turned([[5.4, r - 0.2], [5.5, r - 0.2]], gilt);
  B.turned({ y0: 5.5, y1: 6.25, most: r, r: (y, a) => {
    const t = (y - 5.5) / 0.75;
    const low = t < 0.5;
    const leaf = Math.abs((((a * 8 + (low ? 0 : 0.5)) % 1) - 0.5) * 2);
    const tall = low ? t * 2 : t * 2 - 1;
    return r - 0.34 + (leaf < 0.72 - tall * 0.3 ? 0.06 + tall ** 2 * 0.22 : 0) + t * 0.06;
  } }, (i, j, k, a, d) => shade(sandstone(i, j, k), d > 0.1 ? 0.72 : 1.08));
  for (const x of [-1, 1]) for (const z of [-1, 1]) B.ball(x * (r - 0.2), 6.16, z * (r - 0.2), 0.17, 0.17, 0.17, (i, j, k, d) => (d < 0.3 ? gilt(i, j, k) : marble(i, j, k)));
  // The slab over it: its sides drawn in, a wreath of gold let into the top for whoever looks down.
  const slab = (x, z) => { const u = Math.max(Math.abs(x), Math.abs(z)); const w = Math.min(Math.abs(x), Math.abs(z)); return u - (r - 0.13 * Math.cos((Math.min(1, w / r) * Math.PI) / 2)); };
  B.fill(-r, 6.28, -r, r, 6.7, r, (x, y, z, i, j, k) => {
    const e = slab(x, z);
    if (e > 0) return null;
    if (y < 6.4) return e > -0.12 ? gilt(i, j, k) : marble(i, j, k);
    const d = Math.hypot(x, z);
    if (y > 6.6 && e < -0.14) return d < 0.52 && d > 0.36 ? gilt(i, j, k) : d < 0.16 ? crimson(i, j, k) : shade(marble(i, j, k), d < 0.36 ? 0.92 : 0.84);
    return shade(sandstone(i, j, k), y > 6.6 ? 1.12 : 1);
  });
  return B;
}

/** A column that came down: its foot still stands, broken on the slant, and pieces of the rest lie against it. */
export function stump({ r }) {
  const B = new Block(r * 2 + 0.2, 4, r * 2 + 0.2, 0.1);
  const flute = flutes(16, 0.07);
  B.box(-r + 0.05, 0, -r + 0.05, r - 0.05, 0.26, r - 0.05, sandstone);
  B.turned([[0.26, r - 0.08], [0.38, r - 0.04], [0.46, r - 0.12]], marble);
  B.fill(-r, 0.46, -r, r, 4, r, (x, y, z, i, j, k) => {
    const a = (Math.atan2(z, x) / TAU + 1) % 1;
    const d = Math.hypot(x, z);
    if (d > r - 0.26 - flute(a)) return null;
    // Broken where the grain gave way: a slope, with splinters of it left standing.
    const top = 2.5 + x * 0.8 - z * 0.45 + (hash3(Math.floor(a * 16), Math.floor(d * 3), 0, 6) - 0.5) * 0.55 + (hash3(i, 0, k, 6) > 0.8 ? 0.1 : 0);
    if (y > top) return null;
    return shade(sandstone(i, j, k), y > top - 0.12 ? 1.16 : j % 13 === 5 ? 0.7 : flute(a) ? 0.84 : hash3(i >> 1, j >> 1, k >> 1, 61) > 0.98 ? 0.78 : 1);
  });
  // A drum of the shaft leaning on it, a corner of the capital, and what broke off.
  B.beam(-0.55, 0.42, 0.6, 0.38, 0.38, 0.34, [0.35, 0.7, 0], (i, j, k, p) => (Math.hypot(p[0], p[1]) > 0.38 - flute((Math.atan2(p[1], p[0]) / TAU + 1) % 1) * 0.7 ? null : shade(sandstone(i, j, k), Math.abs(p[2]) > 0.28 ? 1.12 : 0.94)));
  B.beam(0.52, 0.32, -0.62, 0.3, 0.2, 0.3, [0.3, 0.4, 0.5], (i, j, k, p) => (Math.abs(p[1]) > 0.12 ? gilt(i, j, k) : marble(i, j, k)));
  for (let q = 0; q < 14; q++) {
    const a = hash3(q, 1, 1, 7) * TAU;
    const d = r - 0.12 - hash3(q, 2, 1, 7) * 0.24;
    const w = 0.07 + hash3(q, 3, 1, 7) * 0.1;
    B.beam(Math.cos(a) * d, w * 0.8 + 0.02, Math.sin(a) * d, w, w * 0.8, w, [q, q * 2, 0], (i, j, k) => (hash3(q, 4, 1, 7) > 0.6 ? marble(i, j, k) : sandstone(i, j, k)));
  }
  return B;
}

/** Sharpened stakes crossed over a trunk and lashed, sandbags at their foot, a shield left hanging on either side. */
export function barricade({ hw, hd }) {
  const B = new Block(hw * 2 + 0.5, 1.9, hd * 2 + 0.7, 0.08);
  const bark = (i, j, k) => shade(oak(i, j, k), (j * 3 + k) % 5 === 0 ? 0.74 : 0.95);
  B.limb([-hw, 0.74, 0], [hw, 0.78, 0], 0.15, 0.14, (i, j, k, t) => (t === 0 || t === 1 ? 0xd8b888 : bark(i, j, k)));
  const n = Math.round(hw * 4.6);
  for (let q = 0; q < n; q++) {
    const x = -hw + 0.2 + (q / (n - 1)) * (hw * 2 - 0.4);
    const s = q % 2 ? 1 : -1;
    const tall = 1.4 + hash3(q, 1, 0, 3) * 0.3;
    const tilt = (hash3(q, 2, 0, 3) - 0.5) * 0.14;
    B.limb([x, 0.02, -s * (hd - 0.04)], [x + tilt, tall, s * (hd - 0.08)], 0.1, 0.085, (i, j, k, t) => (t > 0.84 ? (t > 0.94 ? 0xf0dcb4 : 0xd8b888) : bark(i, j, k)));
    if (q % 2) B.box(x - 0.1, 0.56, -0.2, x + 0.1, 0.96, 0.2, (i, j, k) => (B.M.has(i, j, k) ? null : (j + i) % 3 ? 0xd2b980 : 0xb0935e));
  }
  // Sandbags, laid like bricks along both sides.
  for (const s of [-1, 1]) for (let q = 0; q < 5; q++) {
    const x = -hw + 0.42 + q * ((hw * 2 - 0.84) / 4) + s * 0.05;
    const c = [0xc8ac78, 0xbb9d69, 0xd0b582][(q + (s > 0 ? 1 : 0)) % 3];
    B.fill(x - 0.4, 0, s * 0.3 - 0.2, x + 0.4, 0.28, s * 0.3 + 0.2, (u, y, z, i, j, k) => {
      const e = ((u - x) / 0.4) ** 4 + ((y - 0.13) / 0.15) ** 4 + ((z - s * 0.3) / 0.2) ** 4;
      return e > 1 ? null : shade(c, Math.abs(u - x) > 0.31 ? 0.78 : 0.96 + hash3(i >> 1, j >> 1, k >> 1, 31) * 0.08);
    });
  }
  for (const [x, z, c] of [[-hw * 0.5, 1, 0xa8281f], [hw * 0.5, -1, 0x2f5fb8]]) B.beam(x, 0.82, z * (hd - 0.08), 0.36, 0.36, 0.05, [z * -0.3, 0, 0], (i, j, k, p) => { const d = Math.hypot(p[0], p[1]); return d > 0.36 ? null : d > 0.28 || d < 0.09 ? steel(i, j, k) : jitter(p[1] > 0.02 ? 0xe8d8b0 : c, 0.03, hash3(i, j, k, 4)); });
  return B;
}

/** Spears, swords, an axe and shields left out for whoever needs them. */
export function rack({ hw, hd }) {
  const B = new Block(hw * 2 + 0.3, 2.5, hd * 2 + 0.3, 0.08);
  for (const x of [-hw + 0.08, hw - 0.08]) {
    B.limb([x, 0, -hd + 0.06], [x, 1.42, 0], 0.075, 0.065, oak);
    B.limb([x, 0, hd - 0.06], [x, 1.42, 0], 0.075, 0.065, oak);
    B.ball(x, 1.46, 0, 0.12, 0.12, 0.12, gilt);
    B.box(x - 0.05, 0.42, -hd + 0.2, x + 0.05, 0.52, hd - 0.2, oak);
  }
  B.box(-hw + 0.1, 1.28, -0.08, hw - 0.1, 1.42, 0.08, (i, j, k) => shade(oak(i, j, k), i % 9 === 0 ? 0.75 : 1));
  B.box(-hw + 0.1, 0.28, 0.02, hw - 0.1, 0.38, 0.28, oak);
  const n = 8;
  for (let q = 0; q < n; q++) {
    const x = -hw + 0.34 + (q / (n - 1)) * (hw * 2 - 0.68);
    if (q === 2 || q === 5) continue;
    if (q % 2) {
      // A sword, point down.
      B.limb([x, 0.4, 0.2], [x, 1.2, 0.12], 0.05, 0.05, (i, j, k, t) => (t < 0.04 ? null : steel(i, j, k)));
      B.box(x - 0.17, 1.2, 0.06, x + 0.17, 1.28, 0.2, gilt);
      B.limb([x, 1.28, 0.12], [x, 1.5, 0.1], 0.04, 0.04, leather);
      B.ball(x, 1.55, 0.1, 0.07, 0.07, 0.07, gilt);
    } else {
      B.limb([x, 0.38, 0.22], [x + 0.03, 2.0, 0.02], 0.04, 0.04, oak);
      if (q === 4) B.fill(x - 0.3, 1.7, -0.06, x + 0.3, 2.2, 0.1, (u, y, z, i, j, k) => { const dx = Math.abs(u - x - 0.03); return dx > 0.3 || Math.abs(y - 1.95) > 0.1 + dx * 0.45 || Math.abs(z - 0.02) > 0.045 ? null : dx > 0.22 ? 0xeef2f6 : steel(i, j, k); });
      else B.fill(x - 0.12, 1.96, -0.06, x + 0.18, 2.42, 0.1, (u, y, z, i, j, k) => { const t = (y - 1.98) / 0.42; return t < 0 || Math.abs(u - x - 0.03) > 0.1 * Math.sin(Math.min(1, 0.3 + (1 - t) * 0.9) * 1.7) * (1 - t * 0.6) || Math.abs(z - 0.02) > 0.045 ? null : steel(i, j, k); });
      B.box(x - 0.05, 1.62, -0.03, x + 0.11, 1.72, 0.1, crimson);
    }
  }
  for (const [q, c, d] of [[2, 0xa8281f, 0xe8d8b0], [5, 0x2f5fb8, 0xe8d8b0]]) {
    const x = -hw + 0.34 + (q / (n - 1)) * (hw * 2 - 0.68);
    B.beam(x, 0.78, 0.24, 0.4, 0.4, 0.045, [-0.18, 0, 0], (i, j, k, p) => {
      const e = Math.hypot(p[0], p[1]);
      if (e > 0.4) return null;
      if (e > 0.33) return darkIron(i, j, k);
      if (e < 0.1) return gilt(i, j, k);
      return jitter((p[0] > 0) === (p[1] > 0) ? c : d, 0.03, hash3(i, j, k, 4));
    });
  }
  return B;
}
