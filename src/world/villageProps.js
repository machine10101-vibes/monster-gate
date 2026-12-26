import { hash3, mix, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { cross, go, lerp3, sub, unit } from './cutKit.js';
import { barrel, bucket, crate, flame, heap, lantern, pot, sack, sag, wheel, IRON_C, IRON_DARK, BRASS_C, OAK, OAK_DARK, ROPE_C } from './furnish.js';
import { FRAME, STONES, Wall, chimney, clad, door, fourWalls, laid, plaster, post, timber, windowSet } from './houseKit.js';
import { shelfPotionCell } from './potionModels.js';
import { VoxelModel } from '../engine/voxel.js';
import { greedyBuild } from '../engine/greedyMesh.js';

/**
 * The things that stand about the villages: torches, lamps, wells, fences, wagons, stalls, the mill, the smithy. All
 * joined from whole pieces (joinery.js) with the shared furniture (furnish.js). Each stands on y = 0, its front to +z.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];

const pair = (seed) => {
  const K = new Joiner(seed);
  const G = new Joiner(seed);
  G.foot = 1;
  G.vary = 0;
  return [K, G];
};

/** A torch on a post: a pole with a lashed iron basket of pitch-wood, the flame between y 1.56 and 1.98. */
export function buildTorch(seed = 0, flameColors = [0xff7a1a, 0xffcf4a]) {
  const [K, G] = pair(seed + 11);
  K.turn([0, 0, 0], 'y', [[0.078, 0], [0.066, 0.3, 0x5e4026, SKIN.ROUGH], [0.056, 1.42, 0x6b4a2b, SKIN.ROUGH]], { sides: 7, grain: 'along' });
  for (const [x, z, s] of [[0.09, 0.04, 0.1], [-0.07, 0.08, 0.08], [-0.03, -0.1, 0.09]]) K.chunk([x, 0.03, z], [s, 0.06, s * 0.8], 0x7f8186, { n: 7, seed: s * 90 + seed, stuff: SKIN.STONE });
  for (const y of [1.06, 1.3]) K.turn([0, y, 0], 'y', [[0.056, 0], [0.072, 0.008, ROPE_C, SKIN.ROPE], [0.072, 0.055, ROPE_C, SKIN.ROPE], [0.056, 0.063, ROPE_C, SKIN.ROPE]], { sides: 7 });
  // The basket: a collar, six straps leaning out and a ring round their heads.
  K.turn([0, 1.36, 0], 'y', [[0.05, 0], [0.086, 0.02, IRON_C, SKIN.IRON], [0.092, 0.075, IRON_C, SKIN.IRON], [0, 0.08, 0x241a14, SKIN.DARK]], { sides: 8, stuff: SKIN.IRON });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const p = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    K.bar(p(0.084, 1.4), p(0.122, 1.58), 0.03, 0.016, IRON_C, { up: p(1, 0), stuff: SKIN.IRON });
  }
  K.turn([0, 1.5, 0], 'y', [[0.1, 0], [0.12, 0, IRON_C], [0.125, 0.035, IRON_C], [0.105, 0.035, IRON_C]], { sides: 10, stuff: SKIN.IRON });
  for (let k = 0; k < 4; k++) K.rod([Math.cos(k * 1.6) * 0.03, 1.4, Math.sin(k * 1.6) * 0.03], [Math.cos(k * 1.6 + 0.6) * 0.07, 1.6 + (k % 2) * 0.03, Math.sin(k * 1.6 + 0.6) * 0.07], 0.022, k % 2 ? 0x2e211a : 0x4a3020, { sides: 5, stuff: SKIN.ROUGH, ends: 'b' });
  flame(G, [0, 1.53, 0], 0.44, 0.105, [flameColors[0], flameColors[1], 0xfff1b0], { seed, tongues: 4 });
  return pieces(K, G);
}

export function buildPot(seed, kind = 0) {
  const K = new Joiner(seed * 3 + kind);
  const clay = [0xa5623a, 0xb4713f, 0x8f5230, 0x6e7c8a][kind % 4];
  const [r, h] = [[0.375, 0.875], [0.375, 0.75], [0.315, 0.82]][kind % 3];
  pot(K, { h, r, clay, form: kind % 3 });
  return pieces(K);
}

export function buildCrate(seed) {
  const K = new Joiner(seed + 2);
  crate(K, { w: 0.75, h: 0.75, wood: 0xa9774a });
  return pieces(K);
}

export function buildBarrel(seed) {
  const K = new Joiner(seed + 5);
  barrel(K, { r: 0.385, h: 0.75, wood: [0x8a5a30, 0x835229, 0x916238][seed % 3] });
  return pieces(K);
}

/** Timber market wagon. Long axis on x, wheels on z. */
export function buildWagon(seed = 1) {
  const K = new Joiner(seed + 31);
  const wood = 0x96643a;
  const dark = 0x6b4527;
  const [x0, x1, z0, z1] = [-0.74, 0.76, -0.27, 0.27];
  // The chassis: two long sills, cross-beams, axles.
  for (const z of [-0.17, 0.17]) K.box(x0 - 0.02, 0.34, z - 0.035, x1 + 0.02, 0.42, z + 0.035, dark, { stuff: SKIN.WOOD });
  for (const x of [-0.45, 0.45]) {
    K.box(x - 0.045, 0.27, -0.3, x + 0.045, 0.345, 0.3, dark, { stuff: SKIN.WOOD, skip: '' });
    K.rod([x, 0.25, -0.41], [x, 0.25, 0.41], 0.022, IRON_C, { sides: 6, stuff: SKIN.IRON });
  }
  K.boards([x0, 0.445, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], 4, 0.03, (k) => shade(wood, 0.9 + (k % 2) * 0.08));
  // The sides lean out: stakes with three boards behind them.
  const top = 0.8;
  const out = 0.05;
  for (const s of [-1, 1]) {
    K.boards(s > 0 ? [x0, 0.45, z1] : [x1, 0.45, z0], [s * (x1 - x0), 0, 0], [0, top - 0.45, s * out], 3, 0.022, (k) => shade(wood, 0.95 + k * 0.05), { ragged: 0.01 });
    for (const x of [x0 + 0.06, -0.24, 0.27, x1 - 0.06]) K.bar([x, 0.36, s * (z1 + 0.018)], [x, top + 0.03, s * (z1 + out + 0.022)], 0.05, 0.03, dark, { up: [0, 0, s], stuff: SKIN.WOOD });
    K.bar([x0 - 0.02, top + 0.01, s * (z1 + out)], [x1 + 0.02, top + 0.01, s * (z1 + out)], 0.05, 0.035, shade(wood, 1.12), { up: UP, stuff: SKIN.WOOD });
  }
  for (const [x, o, h] of [[x0, -1, top - 0.03], [x1, 1, 0.7]]) K.boards([x, 0.45, o * z0], [0, 0, o * (z0 - z1) * -1], [0, h - 0.45, 0], h > 0.72 ? 3 : 2, 0.024, (k) => shade(wood, 0.92 + k * 0.07));
  for (const z of [-0.12, 0.12]) K.box(x1 + 0.002, 0.42, z - 0.02, x1 + 0.016, 0.72, z + 0.02, IRON_C, { stuff: SKIN.IRON });
  // Shafts and a swingletree at the front.
  for (const z of [-0.13, 0.13]) K.bar([x0 + 0.1, 0.38, z], [x0 - 0.22, 0.3, z * 0.8], 0.04, 0.05, dark, { to: [0.8, 0.8], stuff: SKIN.WOOD });
  K.bar([x0 - 0.18, 0.31, -0.18], [x0 - 0.18, 0.31, 0.18], 0.035, 0.035, dark, { stuff: SKIN.WOOD });
  for (const x of [-0.45, 0.45]) for (const s of [-1, 1]) K.in([x, 0.25, s * 0.375], { roll: x * 2 + s }, () => wheel(K, { r: 0.25, wide: 0.055, spokes: 8, wood: 0x8c5c34 }));
  // Its load: a small crate, two sacks, a rolled cloth and a coil of rope.
  K.in([-0.38, 0.45, 0], 0.06, () => crate(K, { w: 0.4, h: 0.3, d: 0.38, wood: 0xa9774a, nails: false, brace: false }));
  K.in([0.06, 0.45, 0.06], 0.4, () => sack(K, { r: 0.15, h: 0.36, seed }));
  K.in([0.3, 0.45, -0.07], 1.4, () => sack(K, { r: 0.14, h: 0.32, seed: seed + 3, cloth: 0xbfa070 }));
  K.rod([0.52, 0.53, -0.22], [0.56, 0.53, 0.22], 0.07, 0x3f7d79, { sides: 8, stuff: SKIN.CLOTH });
  for (const z of [-0.12, 0.12]) K.turn([0.54, 0.53, z], 'z', [[0.07, -0.012], [0.076, -0.01, ROPE_C, SKIN.ROPE], [0.076, 0.01, ROPE_C, SKIN.ROPE]], { sides: 8 });
  return pieces(K);
}

/** A bound chest with a coffered lid, its lock to +z. */
export function chest(K, { w = 0.875, d = 0.625, h = 0.64, wood = 0x8f5b30, metal = IRON_C, lock = BRASS_C, body = 0.6, feet = true } = {}) {
  const [x, z] = [w / 2, d / 2];
  const b = h * body;
  const t = 0.018;
  K.of(SKIN.WOOD);
  const o = { both: false, skip: 'nf' };
  const tone = (n) => (k) => shade(wood, 0.92 + hash3(k, n, K.seed, 671) * 0.16);
  K.boards([-x + t, 0.03, z - t], [w - t * 2, 0, 0], [0, b - 0.03, 0], 3, 0.02, tone(1), o);
  K.boards([x - t, 0.03, -z + t], [-w + t * 2, 0, 0], [0, b - 0.03, 0], 3, 0.02, tone(2), o);
  K.boards([x - t, 0.03, z - t], [0, 0, -d + t * 2], [0, b - 0.03, 0], 3, 0.02, tone(3), o);
  K.boards([-x + t, 0.03, -z + t], [0, 0, d - t * 2], [0, b - 0.03, 0], 3, 0.02, tone(4), o);
  // The lid: five boards bent over an arch, with ends of their own.
  const n = 6;
  const A = Array.from({ length: n + 1 }, (_, k) => [Math.cos(Math.PI * (1 - k / n)) * (z - t * 0.4), b + 0.012 + Math.sin(Math.PI * (k / n)) * (h - b - 0.012)]);
  for (let k = 0; k < n; k++) {
    K.next();
    K.of(SKIN.WOOD, [1, 0, 0]);
    const [p, q] = [A[k], A[k + 1]];
    K.face([[-x + t, p[1], p[0]], [x - t, p[1], p[0]], [x - t, q[1], q[0]], [-x + t, q[1], q[0]]], [0, p[1] + q[1] - b * 2 + 0.02, p[0] + q[0]], tone(5)(k), { rims: [-1, 0, -1, 0] });
  }
  for (const s of [-1, 1]) K.face(A.map(([zz, y]) => [s * (x - t), y, zz]), [s, 0, 0], shade(wood, 0.84));
  // Iron: straps over the lid and down, corners, a rim where lid meets body.
  K.of(SKIN.IRON);
  const strap = (cx, sw) => {
    const e = 0.012;
    for (let k = 0; k < n; k++) {
      const [p, q] = [A[k], A[k + 1]];
      const m = [0, (p[1] + q[1]) / 2 - b, (p[0] + q[0]) / 2];
      const g = (a) => [a[0] * (1 + e / z), b + (a[1] - b) * (1 + (e * 1.4) / (h - b))];
      const [P, Q] = [g(p), g(q)];
      K.face([[cx - sw, P[1], P[0]], [cx + sw, P[1], P[0]], [cx + sw, Q[1], Q[0]], [cx - sw, Q[1], Q[0]]], m, metal, { rims: [0, 1, 0, 1] });
      for (const s of [-1, 1]) K.face([[cx + s * sw, P[1], P[0]], [cx + s * sw, Q[1], Q[0]], [cx + s * sw, q[1], q[0]], [cx + s * sw, p[1], p[0]]], [s, 0, 0], shade(metal, 0.8));
    }
    for (const s of [-1, 1]) K.box(cx - sw, 0.02, s * (z - 0.02), cx + sw, b, s * (z + 0.002), metal, { stuff: SKIN.IRON, skip: 'nf' });
  };
  strap(-x * 0.62, 0.032);
  strap(x * 0.62, 0.032);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * (x - 0.07), 0, sz * (z - 0.07), sx * x, b, sz * z, metal, { stuff: SKIN.IRON, skip: '' });
  for (const s of [-1, 1]) {
    K.box(-x, b - 0.03, s * (z - 0.02), x, b + 0.018, s * (z + 0.008), shade(metal, 1.12), { stuff: SKIN.IRON, skip: '' });
    K.box(s * (x - 0.02), b - 0.03, -z, s * (x + 0.004), b + 0.018, z, shade(metal, 1.12), { stuff: SKIN.IRON, skip: '' });
    // Drop handles at the ends.
    K.line(Array.from({ length: 6 }, (_, k) => [s * (x + 0.02 + Math.sin((k / 5) * Math.PI) * 0.02), b * 0.66 - Math.sin((k / 5) * Math.PI) * 0.07, -0.08 + k * 0.032]), 0.011, metal, { stuff: SKIN.IRON, sides: 4 });
    for (const q of [-0.08, 0.08]) K.box(s * (x - 0.02), b * 0.6, q - 0.02, s * (x + 0.03), b * 0.72, q + 0.02, metal, { stuff: SKIN.IRON });
  }
  K.of();
  // The lock plate with its keyhole and a hasp.
  K.box(-0.075, b - 0.17, z - 0.01, 0.075, b - 0.01, z + 0.03, lock, { stuff: SKIN.BRASS });
  K.box(-0.04, b - 0.05, z + 0.02, 0.04, b + 0.07, z + 0.045, shade(lock, 1.1), { stuff: SKIN.BRASS });
  K.box(-0.012, b - 0.13, z + 0.03, 0.012, b - 0.075, z + 0.034, 0x17110c, { stuff: SKIN.DARK });
}

export function buildChest(seed) {
  const K = new Joiner(seed + 41);
  chest(K);
  return pieces(K);
}

/** A bound bale: straw pressed square, bulging between its cords, with loose stalks at its corners and foot. */
export function buildHay(seed) {
  const K = new Joiner(seed + 51);
  const straw = [0xe0bf55, 0xd7b34a, 0xe9cb68];
  const [X, H, Z] = [0.56, 0.68, 0.37];
  // Seven slices along x; the corded ones are drawn in.
  const xs = [-X, -X * 0.72, -X * 0.36, -X * 0.12, X * 0.12, X * 0.36, X * 0.72, X];
  const tight = [0.95, 1, 0.965, 1.015, 1.015, 0.965, 1, 0.95];
  const ring = (k) => {
    const t = tight[k];
    const q = (n) => (hash3(k, n, seed, 672) - 0.5) * 0.012;
    const [y, z] = [H * t + q(1), Z * t + q(2)];
    const c = 0.05;
    return [[0.0, -z + 0.02], [y - c, -z], [y, -z + c], [y, z - c], [y - c, z], [0.0, z - 0.02]].map(([a, b]) => [xs[k], a, b]);
  };
  K.of(SKIN.STRAW, [1, 0, 0]);
  for (let k = 0; k < 7; k++) {
    K.next();
    const [A, B] = [ring(k), ring(k + 1)];
    for (let j = 0; j < 5; j++) K.face([A[j], B[j], B[j + 1], A[j + 1]], [0, j === 2 ? 1 : j === 1 || j === 3 ? 0.7 : 0, [-1, -0.7, 0, 0.7, 1][j]], shade(straw[0], 0.97 + ((k + j) % 3) * 0.025));
  }
  K.of(SKIN.STRAW, [0, 1, 0]);
  for (const [k, s] of [[0, -1], [7, 1]]) K.face(ring(k), [s, 0, 0], shade(straw[1], 0.92), { rims: [0, 1, 1, 1, 0, 0] });
  for (const k of [2, 5]) {
    const c = ring(k);
    const e = 1.02;
    K.line(c.map(([x, y, z]) => [x, y * e + (y > 0.3 ? 0.004 : 0), z * e]), 0.014, 0x8a6236, { sides: 5 });
    K.orb([xs[k] + 0.01, H * 0.97, 0.05], 0.03, 0x8a6236, { rows: 3, sides: 5, stuff: SKIN.ROPE });
  }
  // Loose stalks.
  K.of(SKIN.STRAW);
  for (let k = 0; k < 26; k++) {
    const q = (n) => hash3(k, n, seed, 673);
    const top = k < 12;
    const s = q(1) < 0.5 ? -1 : 1;
    const a = top ? [(q(2) - 0.5) * X * 1.9, H * 0.98, (q(3) - 0.5) * Z * 1.8] : [(q(2) - 0.5) * X * 2.2, q(4) < 0.5 ? 0.03 : H * q(5) * 0.9, s * Z * 0.99];
    const d = q(6) * TAU;
    const l = 0.08 + q(7) * 0.12;
    const b = top ? [a[0] + Math.cos(d) * l, a[1] + 0.03 + q(8) * 0.05, a[2] + Math.sin(d) * l] : [a[0] + Math.cos(d) * l * 0.6, Math.max(0.01, a[1] - q(8) * 0.08), a[2] + s * (0.05 + q(9) * 0.09)];
    K.bar(a, b, 0.012, 0.012, straw[k % 3], { stuff: SKIN.STRAW, skip: 'nf' });
  }
  K.of();
  return pieces(K);
}

/** One length of fence from x = 0 to 1.125: a pointed post and two split rails let into it. */
export function buildFencePiece(seed, withPost = true) {
  const K = new Joiner(seed + 61);
  const c = 0x7f5532;
  if (withPost) {
    const [w, z] = [0.17, 0.09];
    K.of(SKIN.ROUGH, UP);
    K.next();
    const lean = (hash3(seed, 1, 1, 674) - 0.5) * 0.03;
    const at = (x, y, zz) => [x + (y / 0.94) * lean + 0.005, y, zz];
    const P = (y, s) => [[0, z - (w / 2) * s], [w * s + (w * (1 - s)) / 2, z - (w / 2) * s], [w * s + (w * (1 - s)) / 2, z + (w / 2) * s], [0, z + (w / 2) * s]].map(([x, q]) => at(x, y, q));
    K.hexa([...P(0, 1), ...P(0.84, 0.94)], shade(c, 0.86), { skip: 'nf' });
    // A weathered point.
    const tip = at(w / 2, 0.955, z);
    const R = P(0.84, 0.94);
    K.of(SKIN.END);
    for (let k = 0; k < 4; k++) {
      const m = lerp3(R[k], R[(k + 1) % 4], 0.5);
      K.face([R[k], R[(k + 1) % 4], tip], go(sub(m, at(w / 2, 0.84, z)), UP, 0.05), 0xa07448, { rims: [1, 1, 1] });
    }
    K.of(SKIN.STONE);
    K.chunk([0.1, 0.02, 0.2], [0.07, 0.05, 0.06], 0x84878c, { n: 7, seed });
  }
  // Split rails: never quite straight or square, thinner at the ends, pegged at the post.
  for (const [y, h, k] of [[0.285, 0.15, 0], [0.595, 0.145, 1]]) {
    const q = (n) => hash3(seed, k, n, 675) - 0.5;
    const n = 3;
    const pts = Array.from({ length: n + 1 }, (_, i) => [0.06 + (1.08 * i) / n, y + (i === 0 || i === n ? 0 : q(i) * 0.05), 0.065 + (i === 0 || i === n ? 0 : q(i + 5) * 0.03)]);
    K.next();
    K.of(SKIN.ROUGH, [1, 0, 0]);
    const ring = (i) => {
      const s = i === 0 || i === n ? 0.82 : 1 + q(i + 9) * 0.12;
      return [[-0.5, -0.45], [-0.12, 0.5], [0.42, 0.28], [0.5, -0.4]].map(([a, b]) => [pts[i][0], pts[i][1] + a * h * s, pts[i][2] + b * 0.105 * s]);
    };
    const tone = shade(c, 1.02 + q(20) * 0.16);
    for (let i = 0; i < n; i++) {
      const [A, B] = [ring(i), ring(i + 1)];
      for (let j = 0; j < 4; j++) {
        const m = lerp3(lerp3(A[j], A[(j + 1) % 4], 0.5), lerp3(B[j], B[(j + 1) % 4], 0.5), 0.5);
        K.face([A[j], B[j], B[(j + 1) % 4], A[(j + 1) % 4]], sub(m, lerp3(pts[i], pts[i + 1], 0.5)), tone, { rims: [1, 0, 1, 0], end: false });
      }
    }
    K.of(SKIN.END);
    K.face(ring(n), [1, 0, 0], 0xa07448, { rims: [1, 1, 1, 1] });
    K.face(ring(0), [-1, 0, 0], 0xa07448);
    K.of();
    if (withPost) K.rod([0.09, y, 0.1], [0.09, y + 0.005, 0.205], 0.016, OAK_DARK, { sides: 5, stuff: SKIN.WOOD, ends: 'b' });
  }
  return pieces(K);
}

/** A finger post: an arrow board with lettering cut into it, an old stone at its foot. The board's face looks to +z. */
export function buildSignpost(seed) {
  const K = new Joiner(seed + 71);
  const c = 0x6b4325;
  K.turn([-0.03, 0, -0.03], 'y', [[0.1, 0], [0.085, 0.25, c, SKIN.ROUGH], [0.072, 1.55, c, SKIN.ROUGH], [0, 1.66, 0xa07448, SKIN.END]], { sides: 7, grain: 'along', smooth: false });
  const board = (y, x0, x1, h, dir, tone) => {
    const z = 0.075;
    const t = 0.045;
    const tip = h * 0.55;
    const L = dir > 0 ? [[x0, -h / 2], [x1 - tip, -h / 2], [x1, 0], [x1 - tip, h / 2], [x0, h / 2]] : [[x1, h / 2], [x0 + tip, h / 2], [x0, 0], [x0 + tip, -h / 2], [x1, -h / 2]];
    K.next();
    K.of(SKIN.WOOD, [1, 0, 0]);
    K.face(L.map(([a, b]) => [a, y + b, z]), [0, 0, 1], tone, { rims: [1, 1, 1, 1, 1] });
    K.face(L.map(([a, b]) => [a, y + b, z - t]), [0, 0, -1], shade(tone, 0.8));
    L.forEach(([a, b], k) => {
      const [p, q] = L[(k + 1) % 5];
      K.face([[a, y + b, z], [p, y + q, z], [p, y + q, z - t], [a, y + b, z - t]], [b + q > 0 ? 0 : 0, 0, 0].map((_, i) => [(a + p) / 2 - (x0 + x1) / 2, ((b + q) / 2) * 3, 0][i]), shade(tone, 0.85));
    });
    K.of();
    for (const n of [-0.09, 0.03]) K.box(n - 0.014, y - 0.014, z, n + 0.014, y + 0.014, z + 0.012, IRON_DARK, { stuff: SKIN.IRON });
    // The words: strokes cut dark into the board.
    for (const [row, len] of [[0.055, 0.62], [-0.055, 0.44]]) {
      let x = x0 + (dir > 0 ? 0.09 : tip + 0.05);
      for (let k = 0; x < x0 + (x1 - x0) * (0.12 + len); k++) {
        const w = 0.035 + hash3(k, seed + row * 100, y * 10, 676) * 0.11;
        K.box(x, y + row - 0.013, z, x + w, y + row + 0.013, z + 0.004, 0x3a2414, { stuff: SKIN.DARK, skip: 'n' });
        x += w + 0.028;
      }
    }
  };
  board(1.32, -0.56, 0.5, 0.3, 1, 0xa9774a);
  K.in([0, 0, 0], { yaw: 0.5 }, () => board(0.96, -0.5, 0.34, 0.24, -1, 0x9a6b3d));
  for (const [x, z, s] of [[0.1, 0.07, 0.14], [-0.16, 0.05, 0.11], [0, -0.16, 0.12]]) K.chunk([x, 0.04, z], [s, s * 0.7, s * 0.8], 0x7f8388, { n: 8, seed: s * 100 + seed, stuff: SKIN.STONE });
  return pieces(K);
}

/** A street lamp on a cast post, its lantern from y 2.12 to 2.88. */
export function buildStreetLamp(seed) {
  const [K, G] = pair(seed + 81);
  const c = 0x34363e;
  const T = (P) => K.turn([0, 0, 0], 'y', P.map(([r, y, q]) => [r, y, q ?? c, SKIN.IRON]), { sides: 8, stuff: SKIN.IRON });
  K.box(-0.18, 0, -0.18, 0.18, 0.1, 0.18, 0x8a8c90, { stuff: SKIN.STONE });
  T([[0.15, 0.1], [0.15, 0.17], [0.11, 0.22], [0.1, 0.4], [0.125, 0.43], [0.125, 0.48], [0.075, 0.54], [0.055, 0.9], [0.05, 1.5], [0.08, 1.53, shade(c, 1.2)], [0.08, 1.58, shade(c, 1.2)], [0.048, 1.62], [0.044, 2.0], [0.09, 2.08], [0.1, 2.13]]);
  // A ladder rest and two scrolls under the lantern.
  K.bar([-0.2, 1.8, 0], [0.2, 1.8, 0], 0.028, 0.028, c, { stuff: SKIN.IRON });
  for (const s of [-1, 1]) {
    K.orb([s * 0.21, 1.8, 0], 0.028, shade(c, 1.2), { rows: 3, sides: 6, stuff: SKIN.IRON });
    K.line(Array.from({ length: 7 }, (_, k) => [s * (0.05 + Math.sin((k / 6) * 2.6) * 0.11), 1.84 + (k / 6) * 0.25, 0]), 0.013, c, { sides: 4, stuff: SKIN.IRON });
  }
  K.in([0, 2.12, 0], 0, () => G.in([0, 2.12, 0], 0, () => lantern(K, G, { w: 0.36, h: 0.72, metal: c, glass: 0xffd27a, cap: 0x3c3f48, ring: false })));
  K.orb([0, 2.875, 0], 0.03, BRASS_C, { rows: 4, sides: 6, stuff: SKIN.BRASS });
  return pieces(K, G);
}

/** The village well: a drum of laid stone with a worn rim, water within, a windlass under a shingled roof. */
export function buildWell(seed) {
  const K = new Joiner(seed + 91);
  K.drum([0, 0, 0], 0.49, 0, 0.44, STONES, { row: 0.15, long: 0.27, out: 0.025, inner: 0.35, seed });
  // Coping stones.
  const n = 10;
  for (let k = 0; k < n; k++) {
    K.next();
    K.of(SKIN.STONE);
    const [a, b] = [(k / n) * TAU + 0.012, ((k + 1) / n) * TAU - 0.012];
    const P = (q, r, y) => [Math.cos(q) * r, y, Math.sin(q) * r];
    K.hexa([P(a, 0.33, 0.43), P(b, 0.33, 0.43), P(b, 0.54, 0.43), P(a, 0.54, 0.43), P(a, 0.33, 0.51), P(b, 0.33, 0.51), P(b, 0.53, 0.5), P(a, 0.53, 0.5)], shade(0xa3a6a8, 0.92 + (k % 3) * 0.06), { skip: 'n' });
  }
  K.disc([0, 0.3, 0], 'y', 0.36, 0x3a8ac0, { sides: 12, stuff: SKIN.BARE });
  for (let k = 0; k < 2; k++) K.turn([0.05, 0.303, -0.04], 'y', [[0.115 + k * 0.1, 0], [0.1 + k * 0.1, 0.002, 0x7cc4e8, SKIN.BARE]], { sides: 12 });
  // Posts, knee braces, the tie beam.
  const c = 0x6f4727;
  for (const s of [-1, 1]) {
    K.bar([s * 0.47, 0.44, 0], [s * 0.47, 1.94, 0], 0.13, 0.13, c, { up: [0, 0, 1], stuff: SKIN.WOOD });
    K.bar([s * 0.45, 1.5, 0], [s * 0.2, 1.84, 0], 0.08, 0.09, shade(c, 1.1), { up: [0, 0, 1], stuff: SKIN.WOOD });
    K.bar([s * 0.47, 1.9, -0.32], [s * 0.47, 1.9, 0.32], 0.1, 0.1, c, { stuff: SKIN.WOOD });
    K.box(s * 0.47 - 0.085, 0.5, -0.085, s * 0.47 + 0.085, 0.58, 0.085, IRON_C, { stuff: SKIN.IRON, skip: '' });
  }
  K.bar([-0.62, 1.88, 0], [0.62, 1.88, 0], 0.12, 0.13, shade(c, 1.12), { stuff: SKIN.WOOD });
  // The windlass, its crank and its rope down to the bucket.
  K.rod([-0.46, 1.32, 0], [0.62, 1.32, 0], 0.03, IRON_C, { sides: 6, stuff: SKIN.IRON });
  K.rod([-0.36, 1.32, 0], [0.36, 1.32, 0], 0.07, shade(c, 1.2), { sides: 8, stuff: SKIN.WOOD });
  for (let k = 0; k < 7; k++) K.turn([-0.14 + k * 0.045, 1.32, 0], 'x', [[0.07, -0.02], [0.094, 0, ROPE_C, SKIN.ROPE], [0.07, 0.02, ROPE_C, SKIN.ROPE]], { sides: 8 });
  K.bar([0.61, 1.32, 0], [0.61, 1.14, 0.08], 0.03, 0.03, IRON_C, { stuff: SKIN.IRON });
  K.rod([0.59, 1.14, 0.08], [0.74, 1.14, 0.08], 0.024, OAK, { sides: 6, stuff: SKIN.WOOD });
  K.line([[0, 1.24, 0.085], [0.0, 1.1, 0.08], [0, 1.02, 0.06]], 0.014, ROPE_C, { sides: 5 });
  K.in([0, 0.66, 0.06], 0.3, () => bucket(K, { r: 0.15, h: 0.25, wood: 0x8a5a30, fill: 0x3a8ac0 }));
  // The roof: two shingled slopes, eaves at 1.94, ridge at 2.5.
  const teal = [0x3f7d79, 0x4a8c86, 0x356b68, 0x549890];
  const [e, h] = [0.72, 0.36];
  for (const s of [-1, 1]) {
    K.tiles([s * e, 1.95, -h], [s * e, 1.95, h], [0, 2.46, h], [0, 2.46, -h], teal, { row: 0.17, wide: 0.17, thick: 0.026, seed: seed + s });
    K.next();
    K.of(SKIN.WOOD, [0, 0, 1]).face([[s * e, 1.94, -h], [s * e, 1.94, h], [0, 2.45, h], [0, 2.45, -h]], [-s * 0.5, -1, 0], shade(c, 0.8));
    for (const z of [-1, 1]) K.bar([s * (e + 0.01), 1.95, z * (h + 0.01)], [0, 2.47, z * (h + 0.01)], 0.035, 0.085, shade(c, 0.9), { up: [s * 0.5, 1, 0], stuff: SKIN.WOOD });
    K.of();
  }
  K.bar([0, 2.485, -h - 0.04], [0, 2.485, h + 0.04], 0.09, 0.055, shade(teal[0], 0.8), { stuff: SKIN.WOOD });
  for (const z of [-1, 1]) {
    K.next();
    K.of(SKIN.WOOD).face([[-e * 0.86, 1.95, z * (h - 0.03)], [e * 0.86, 1.95, z * (h - 0.03)], [0, 2.44, z * (h - 0.03)]], [0, 0, z], 0x7a4e2c);
    K.of();
  }
  // Grass and a stone or two crowding its foot.
  for (let k = 0; k < 3; k++) K.chunk([Math.cos(k * 2 + seed) * 0.56, 0.02, Math.sin(k * 2 + seed) * 0.56], [0.08, 0.06, 0.07], 0x868a90, { n: 7, seed: k + seed, stuff: SKIN.STONE });
  return pieces(K);
}

/** A scarecrow on a crossed pole: a stuffed sack head under a felt hat, a patched coat, straw at every hem. */
export function buildScarecrow(seed) {
  const K = new Joiner(seed + 101);
  const straw = [0xe6cf55, 0xd8bb48, 0xf0dc74];
  const coat = 0x4f78b0;
  K.rod([0, 0, 0], [0, 1.72, 0], [0.055, 0.045], 0x6b4325, { sides: 6, stuff: SKIN.ROUGH });
  K.rod([-0.66, 1.46, 0], [0.66, 1.42, 0], 0.036, 0x7a5230, { sides: 6, stuff: SKIN.ROUGH });
  K.turn([0, 0, 0], 'y', [[0.2, 0.72], [0.25, 0.74, coat], [0.21, 1.02, coat], [0.2, 1.1, coat], [0.24, 1.36, coat], [0.2, 1.52, coat], [0.07, 1.58, shade(coat, 0.8)]], { sides: 9, stuff: SKIN.CLOTH, squash: 0.68 });
  K.turn([0, 1.04, 0], 'y', [[0.205, 0], [0.225, 0.01, 0x8a5a33, SKIN.ROPE], [0.225, 0.045, 0x8a5a33, SKIN.ROPE], [0.205, 0.055, 0x8a5a33, SKIN.ROPE]], { sides: 9, squash: 0.68 });
  // Sleeves hang from the cross-pole with straw out of their cuffs.
  for (const s of [-1, 1]) {
    K.turn([s * 0.19, 1.42, 0], [s, -0.06, 0], [[0.1, 0], [0.092, 0.16, coat], [0.105, 0.34, shade(coat, 1.06)], [0.06, 0.345, shade(coat, 0.5)]], { sides: 7, stuff: SKIN.CLOTH });
    K.box(s * 0.33 - 0.05, 1.335, 0.075, s * 0.33 + 0.05, 1.43, 0.112, s > 0 ? 0xc7503a : 0xd8a83c, { stuff: SKIN.CLOTH });
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU;
      K.bar([s * 0.5, 1.41 + Math.sin(a) * 0.04, Math.cos(a) * 0.04], [s * (0.6 + (k % 3) * 0.035), 1.36 + Math.sin(a) * 0.1 - 0.03, Math.cos(a) * 0.1], 0.018, 0.018, straw[k % 3], { stuff: SKIN.STRAW, skip: 'n' });
    }
  }
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU;
    K.bar([Math.cos(a) * 0.2, 0.78, Math.sin(a) * 0.135], [Math.cos(a) * 0.25, 0.54 + (k % 3) * 0.05, Math.sin(a) * 0.17], 0.022, 0.02, straw[k % 3], { stuff: SKIN.STRAW, skip: 'n' });
  }
  // Patches, buttons, a red neckerchief.
  K.in([0, 0, 0], 0, () => {
    K.box(-0.16, 0.84, 0.148, -0.05, 0.96, 0.172, 0xc7503a, { stuff: SKIN.CLOTH });
    for (let k = 0; k < 3; k++) K.orb([0.02, 0.92 + k * 0.17, 0.158 + (k === 2 ? 0.006 : 0)], 0.02, 0xf0e2c0, { rows: 3, sides: 6, stuff: SKIN.BONE });
    K.turn([0, 1.53, 0], 'y', [[0.14, 0], [0.16, 0.03, 0xc7503a, SKIN.CLOTH], [0.09, 0.1, 0xb04430, SKIN.CLOTH]], { sides: 9, squash: 0.8 });
    K.face([[-0.1, 1.55, 0.11], [0.1, 1.55, 0.11], [0.0, 1.38, 0.17]], [0, 0, 1], 0xc7503a, { rims: [0, 1, 1], stuff: SKIN.CLOTH });
  });
  // The head, tied at the neck; button eyes and a stitched grin.
  const burlap = 0xd9b87a;
  K.turn([0, 1.6, 0], 'y', [[0.08, 0], [0.17, 0.07, burlap], [0.225, 0.22, burlap], [0.215, 0.36, burlap], [0.14, 0.48, burlap], [0, 0.52, burlap]], { sides: 10, stuff: SKIN.CLOTH, squash: 0.86 });
  for (const s of [-1, 1]) {
    K.turn([s * 0.085, 1.88, 0.172], [s * 0.35, 0.05, 1], [[0.036, -0.004], [0.036, 0.02, 0x241a14, SKIN.BONE], [0, 0.026, 0x241a14, SKIN.BONE]], { sides: 8 });
    K.bar([s * 0.05, 1.95, 0.186], [s * 0.13, 1.975, 0.165], 0.016, 0.016, 0x6a4a2c, { stuff: SKIN.ROPE });
  }
  K.bar([0, 1.87, 0.17], [0, 1.8, 0.215], 0.035, 0.03, 0xe08a34, { stuff: SKIN.CLOTH, to: [0.5, 0.5] });
  for (let k = 0; k < 6; k++) {
    const [a, b] = [k / 6 - 0.5, (k + 1) / 6 - 0.5].map((t) => [t * 0.22, 1.745 + t * t * 0.18, 0.183 - t * t * 0.12]);
    K.bar(a, b, 0.012, 0.012, 0x2a1c14, { stuff: SKIN.ROPE, skip: 'nf' });
    K.bar(go(a, UP, 0.022), go(a, UP, -0.022), 0.009, 0.009, 0x2a1c14, { stuff: SKIN.ROPE, skip: 'nf' });
  }
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * TAU;
    K.bar([Math.cos(a) * 0.19, 2.1, Math.sin(a) * 0.16], [Math.cos(a) * 0.26, 1.98 - (k % 3) * 0.03, Math.sin(a) * 0.23], 0.02, 0.014, straw[k % 3], { stuff: SKIN.STRAW, skip: 'n' });
  }
  // A battered hat, tipped.
  const hat = 0x5f4028;
  K.in([0.01, 2.08, 0], { roll: 0.09, pitch: -0.05 }, () => {
    K.turn([0, 0, 0], 'y', [[0.1, 0.0], [0.38, -0.03, shade(hat, 0.7)], [0.385, -0.01, hat], [0.2, 0.04, hat], [0.185, 0.2, hat], [0.15, 0.36, hat], [0.07, 0.4, shade(hat, 1.1)], [0, 0.37, shade(hat, 0.9)]], { sides: 11, stuff: SKIN.LEATHER, squash: 0.92 });
    K.turn([0, 0.05, 0], 'y', [[0.199, 0], [0.208, 0.004, 0x8a2f2a, SKIN.CLOTH], [0.2, 0.06, 0x8a2f2a, SKIN.CLOTH], [0.19, 0.062, 0x8a2f2a, SKIN.CLOTH]], { sides: 11, squash: 0.92 });
    K.bar([0.16, 0.08, 0.12], [0.24, 0.36, 0.02], 0.05, 0.008, 0xe8e2d4, { stuff: SKIN.LEAF, to: [0.3, 1] });
  });
  return pieces(K);
}

/** A tussock of standing corn: close stalks with bladed leaves, and heavy ears bowed one way by the wind. */
export function buildWheat(seed, ripe = true) {
  const K = new Joiner(seed * 5 + 3);
  K.foot = 0.55;
  K.footHigh = 0.7;
  const [stalk, ear, tip, leaf] = ripe ? [0xd8c05c, 0xf0c94e, 0xfbe695, 0xc4b45a] : [0x7ab04a, 0x9acb55, 0xc6e284, 0x5f9a40];
  K.of(SKIN.STRAW);
  const lean = 0.6 + (hash3(seed, 1, 2, 677) - 0.5) * 0.7;
  const n = 13;
  for (let i = 0; i < n; i++) {
    const q = (k) => hash3(i, k, seed, 678);
    const r = Math.sqrt((i + 0.4) / n) * 0.47;
    const [x, z] = [Math.cos(i * 2.4 + seed) * r, Math.sin(i * 2.4 + seed) * r];
    const h = 0.7 + q(3) * 0.26;
    const a = lean + (q(4) - 0.5) * 0.9;
    const d = [Math.cos(a), 0, Math.sin(a)];
    const s = [-d[2], 0, d[0]];
    const t = [x + d[0] * 0.1, h, z + d[2] * 0.1];
    const w = 0.017;
    K.next();
    // The stalk: three sides, drawn in to the ear.
    const ring = (p, k) => [0, 1, 2].map((j) => [p[0] + Math.cos(j * 2.094 + a) * k, p[1], p[2] + Math.sin(j * 2.094 + a) * k]);
    const [A, B] = [ring([x, 0, z], w), ring(t, w * 0.7)];
    for (let j = 0; j < 3; j++) K.face([A[j], A[(j + 1) % 3], B[(j + 1) % 3], B[j]], [Math.cos((j + 0.5) * 2.094 + a), 0, Math.sin((j + 0.5) * 2.094 + a)], stalk);
    if (i % 2 === 0) {
      // A leaf folding away from it.
      const b = a + 1.5 + q(6) * 3;
      const o = [Math.cos(b), 0, Math.sin(b)];
      const m = [-o[2], 0, o[0]];
      const [r0, r1, r2] = [[x, h * 0.25, z], [x + o[0] * 0.11, h * 0.62, z + o[2] * 0.11], [x + o[0] * 0.27, h * 0.5, z + o[2] * 0.27]];
      for (const f of [1, -1]) {
        K.face([go(r0, m, -0.018), go(r0, m, 0.018), go(r1, m, 0.028), go(r1, m, -0.028)], [o[0] * -0.4 * f, f, o[2] * -0.4 * f], leaf);
        K.face([go(r1, m, -0.028), go(r1, m, 0.028), r2], [o[0] * 0.4 * f, f, o[2] * 0.4 * f], shade(leaf, 1.1));
      }
    }
    // The ear: a bowed spindle, its beard fanned out beyond it.
    const f = unit(go(go([0, 0, 0], UP, 1), d, 0.85 + q(5) * 0.5));
    K.turn(go(t, f, -0.02), f, [[0.012, 0], [0.047, 0.06, shade(ear, 0.9)], [0.046, 0.15, ear], [0, 0.27, tip]], { sides: 4, smooth: false, spin: q(7), stuff: SKIN.STRAW });
    const [u, v] = [go(t, f, 0.12), go(t, f, 0.38)];
    for (const g of [-1, 1]) K.face([u, go(v, s, 0.05), go(v, s, -0.05)], cross(s, f).map((k) => k * g), tip);
  }
  return pieces(K);
}

const APPLE = [0xdc3a3a, 0xc92f34, 0xe8583c, 0xf0a030];

/** A market stall, 4 m wide: a counter with its wares, a striped awning on poles sagging to a scalloped front. */
export function buildStall(seed, awning = [0xc8402f, 0xf2ead3], goods = 'apple') {
  const [K, G] = pair(seed + 111);
  const c = 0x7a4e2c;
  const X = 1.68;
  // Poles.
  for (const s of [-1, 1]) {
    K.bar([s * X, 0, 1.06], [s * X, 2.62, 1.06], 0.16, 0.16, c, { up: [0, 0, 1], stuff: SKIN.WOOD });
    K.bar([s * X, 0, -1.06], [s * X, 3.44, -1.06], 0.16, 0.16, c, { up: [0, 0, 1], stuff: SKIN.WOOD });
    K.bar([s * X, 2.5, 1.1], [s * X, 3.36, -1.1], 0.1, 0.12, shade(c, 0.9), { stuff: SKIN.WOOD });
    K.bar([s * X, 1.95, 1.06], [s * X, 2.7, 0.55], 0.08, 0.1, shade(c, 1.1), { stuff: SKIN.WOOD });
    K.box(s * X - 0.12, 0, 0.94, s * X + 0.12, 0.1, 1.18, 0x86898e, { stuff: SKIN.STONE });
    K.box(s * X - 0.12, 0, -1.18, s * X + 0.12, 0.1, -0.94, 0x86898e, { stuff: SKIN.STONE });
  }
  K.bar([-X - 0.1, 2.56, 1.06], [X + 0.1, 2.56, 1.06], 0.1, 0.12, c, { stuff: SKIN.WOOD });
  K.bar([-X - 0.1, 3.4, -1.06], [X + 0.1, 3.4, -1.06], 0.1, 0.12, c, { stuff: SKIN.WOOD });
  // The counter: a boarded front between posts, a top with a lip, a shelf of baskets behind.
  const f = new Wall([-1.7, 0, 1.08], [1, 0, 0], 3.4);
  clad(K, f, 0.12, 1.04, 0x8a5c35, { row: 0.23, long: 1.8, seed });
  for (const l of [0.06, 1.15, 2.25, 3.34]) timber(K, f, [l, 0], [l, 1.04], 0.13, 0.07, shade(c, 0.86));
  timber(K, f, [0, 0.07], [3.4, 0.07], 0.14, 0.06, shade(c, 0.8));
  for (const s of [-1, 1]) K.boards([s * 1.7, 0.02, s * 0.75 + 0.42 - (s > 0 ? 0 : 0) + (s > 0 ? -0.09 : -0.09)], [0, 0, s * -0.66], [0, 1.02, 0], 4, 0.05, 0x8a5c35);
  K.boards([-1.78, 1.2, 1.18], [3.56, 0, 0], [0, 0, -0.84], 4, 0.07, (k) => shade(0xa9774a, 0.94 + (k % 2) * 0.09), { ragged: 0.03 });
  K.box(-1.78, 1.12, 1.16, 1.78, 1.26, 1.21, 0x8f6038, { stuff: SKIN.WOOD });
  K.boards([1.6, 0.5, 0.2], [-3.2, 0, 0], [0, 0, 0.4], 2, 0.04, 0x7a4e2c);
  const tray = (x, w, tones, one = null) => {
    K.in([x, 1.2, 0.74], { pitch: 0.12 }, () => {
      const [a, b, h] = [w / 2, 0.29, 0.15];
      K.box(-a, 0, -b, a, 0.03, b, 0x6b4527, { stuff: SKIN.WOOD });
      for (const s of [-1, 1]) {
        K.box(-a, 0, s * b, a, h, s * (b - 0.03), 0xb98a55, { stuff: SKIN.WOOD });
        K.box(s * a, 0, -b, s * (a - 0.03), h, b, 0xb98a55, { stuff: SKIN.WOOD });
      }
      if (one) one(a, b);
      else heap(K, { w: w - 0.08, d: b * 2 - 0.08, r: 0.062, tones, layers: 2, y: 0.05, seed: seed + x * 10 });
    });
  };
  if (goods === 'potion') {
    // Bottles, as the alchemist sells them.
    const M = new VoxelModel(40, 40, 28);
    for (let x = 6; x < 34; x++) for (let z = 19; z < 24; z++) shelfPotionCell(M, x, z, 6, 19, 12);
    const g = greedyBuild(M, 0.1, 20, 0, 14, 9);
    awningOver(K, awning, seed);
    return [...pieces(K, G), ...['solid', 'glow', 'window'].filter((k) => g[k]).map((kind) => ({ geo: g[kind], kind }))];
  }
  if (goods === 'apple') {
    tray(-1.18, 0.78, [0xdc3a3a, 0xc92f34]);
    tray(-0.38, 0.72, [0xf0a030, 0xf5b84a]);
    tray(0.38, 0.72, [0x7fb23e, 0x95c24e]);
    tray(1.18, 0.78, APPLE);
  } else if (goods === 'pumpkin') {
    const melon = (x, z, r, tone, ribs = 9) => {
      K.turn([x, 1.2, z], 'y', [[r * 0.4, 0], [r * 0.92, r * 0.28, tone], [r, r * 0.7, tone], [r * 0.82, r * 1.16, tone], [r * 0.3, r * 1.36, shade(tone, 0.86)], [0, r * 1.28, shade(tone, 0.7)]], { sides: ribs, stuff: SKIN.LEAF, smooth: false });
      K.bar([x, 1.2 + r * 1.28, z], [x + r * 0.2, 1.2 + r * 1.75, z + 0.02], r * 0.2, r * 0.2, 0x6a7a34, { stuff: SKIN.ROUGH, to: [0.7, 0.7] });
    };
    [[-1.4, 0.8, 0.2], [-0.98, 0.72, 0.23], [-0.55, 0.84, 0.18], [0.5, 0.78, 0.22], [1.38, 0.76, 0.24]].forEach(([x, z, r], k) => melon(x, z, r, [0xe8821e, 0xf0962e, 0xd97518][k % 3], 10));
    [[-0.12, 0.76, 0.2], [0.96, 0.82, 0.19]].forEach(([x, z, r]) => melon(x, z, r, 0x6aa84a, 12));
    tray(0, 0.01, [], () => 0);
  } else if (goods === 'timber') {
    for (let k = 0; k < 6; k++) K.rod([-1.6, 1.29 + (k > 3 ? 0.14 : 0), 0.5 + (k % 4) * 0.17 + (k > 3 ? 0.085 : 0)], [-0.35, 1.29 + (k > 3 ? 0.14 : 0), 0.5 + (k % 4) * 0.17 + (k > 3 ? 0.085 : 0)], 0.082, k % 2 ? 0x8a5a34 : 0x745034, { sides: 7, stuff: SKIN.ROUGH });
    K.boards([-0.15, 1.27, 1.06], [1.05, 0, 0], [0, 0, -0.6], 4, 0.06, 0xc4a46a);
    K.boards([-0.1, 1.33, 1.0], [0.95, 0, 0], [0, 0, -0.45], 3, 0.06, 0xd0b27a);
    // An axe and a hatchet for sale.
    for (const [x, l] of [[1.12, 0.62], [1.42, 0.5]]) {
      K.bar([x, 1.235, 1.08], [x + 0.05, 1.235, 1.08 - l], 0.04, 0.034, 0x9a6b3d, { stuff: SKIN.WOOD });
      K.hexa([[x + 0.0, 1.215, 1.12 - l], [x + 0.0, 1.215, 1.0 - l + 0.23], [x + 0.0, 1.255, 1.0 - l + 0.23], [x + 0.0, 1.255, 1.12 - l], [x + 0.2, 1.232, 1.05 - l], [x + 0.2, 1.232, 1.3 - l], [x + 0.2, 1.238, 1.3 - l], [x + 0.2, 1.238, 1.05 - l]], 0xb7bdc4, { });
    }
  } else if (goods === 'pick') {
    for (let k = 0; k < 4; k++) {
      const x = -1.35 + k * 0.5;
      K.bar([x, 1.24, 1.1], [x, 1.24, 0.5], 0.045, 0.04, 0xc4a46a, { stuff: SKIN.WOOD });
      K.line([[x - 0.24, 1.235, 0.66], [x - 0.1, 1.25, 0.56], [x, 1.255, 0.53], [x + 0.1, 1.25, 0.56], [x + 0.24, 1.235, 0.66]], (t) => 0.036 - Math.abs(t - 0.5) * 0.052, k % 2 ? 0x9aa3ab : 0x7c858e, { sides: 5, stuff: SKIN.IRON });
    }
    tray(0.72, 0.62, [0x6e7680, 0x8a929a], () => {
      for (let k = 0; k < 9; k++) K.chunk([((k % 3) - 1) * 0.17, 0.09 + (k % 2) * 0.03, (Math.floor(k / 3) - 1) * 0.16], [0.09, 0.07, 0.08], [0x6e7680, 0x8a5f42, 0x7a828a][k % 3], { n: 7, seed: k, stuff: SKIN.STONE });
    });
    tray(1.38, 0.55, [0xc9a24a, 0xd8dee6]);
  } else {
    // Fish on ice.
    tray(0, 3.1, [], (a, b) => {
      for (let k = 0; k < 34; k++) K.chunk([(hash3(k, 1, seed, 679) - 0.5) * (a * 2 - 0.16), 0.08, (hash3(k, 2, seed, 679) - 0.5) * (b * 2 - 0.14)], [0.1, 0.06, 0.08], [0xd8ecf6, 0xc4e0f0, 0xeaf6fc][k % 3], { n: 6, seed: k, stuff: SKIN.ICE });
      for (let k = 0; k < 7; k++) {
        const x = -a + 0.24 + k * 0.42;
        const t = [0x8aa8c0, 0x9ab0a8, 0xc08a78][k % 3];
        K.in([x, 0.16, 0], { yaw: 0.35 + (hash3(k, 3, seed, 679) - 0.5) * 0.4 }, () => {
          K.turn([0, 0, -0.24], 'z', [[0, 0], [0.055, 0.06, t], [0.075, 0.16, t], [0.05, 0.32, shade(t, 0.92)], [0.018, 0.42, shade(t, 0.86)]], { sides: 7, squash: 0.62, stuff: SKIN.LEATHER });
          K.face([[0, 0, 0.17], [0.075, 0, 0.27], [0, 0, 0.24], [-0.075, 0, 0.27]], UP, shade(t, 0.75));
          K.box(0.03, 0.028, -0.2, 0.045, 0.045, -0.185, 0x16181c, { stuff: SKIN.DARK });
        });
      }
    });
  }
  // A hanging board of chalked prices, a scale's worth of clutter behind.
  K.in([X - 0.1, 0, -0.62], 0.4, () => barrel(K, { r: 0.24, h: 0.6 }));
  K.in([-X + 0.2, 0, -0.55], 0, () => sack(K, { r: 0.24, h: 0.52, open: APPLE[seed % 4], seed }));
  K.in([0, 2.36, 1.14], 0, () => {
    K.boards([-0.32, -0.36, 0], [0.64, 0, 0], [0, 0.3, 0], 2, 0.03, 0x4a3524);
    for (const s of [-1, 1]) K.line([[s * 0.24, -0.06, -0.015], [s * 0.24, 0.16, -0.05]], 0.012, ROPE_C, { sides: 4 });
    for (let k = 0; k < 5; k++) K.box(-0.24 + (k % 3) * 0.17, -0.18 - Math.floor(k / 3) * 0.1, 0.004, -0.13 + (k % 3) * 0.17, -0.155 - Math.floor(k / 3) * 0.1, 0.01, 0xeee6d2, { stuff: SKIN.PLASTER });
  });
  awningOver(K, awning, seed);
  return pieces(K, G);
}

/** Striped cloth from the back rail to the front, sagging between them, its front edge cut in tongues. */
function awningOver(K, [a, b], seed) {
  const stripes = 10;
  const nu = stripes * 2;
  const nv = 6;
  const at = (i, j) => {
    const v = j / nv;
    const u = i / nu;
    return [(u - 0.5) * 4, 3.72 - v * 1.08 - Math.sin(v * Math.PI) * 0.1 - Math.sin(u * Math.PI) * 0.03 + Math.cos(u * Math.PI * stripes) * 0.015 * v, -1.4 + v * 2.78];
  };
  K.cloth(nu, nv, at, (i) => (Math.floor(i / 2) % 2 ? b : a), { seams: true, out: UP, thin: 0.02, back: 0.62 });
  for (let k = 0; k < stripes; k++) {
    const c = shade(k % 2 ? b : a, 0.92);
    const [p, q] = [at(k * 2, nv), at(k * 2 + 2, nv)];
    const m = at(k * 2 + 1, nv);
    const drop = 0.2 + hash3(k, seed, 3, 680) * 0.03;
    const L = [p, q, go(go(q, UP, -drop * 0.6), [0, 0, 1], 0.03), go(go(lerp3(p, q, 0.76), UP, -drop), [0, 0, 1], 0.045), go(go(m, UP, -drop * 1.12), [0, 0, 1], 0.05), go(go(lerp3(p, q, 0.24), UP, -drop), [0, 0, 1], 0.045), go(go(p, UP, -drop * 0.6), [0, 0, 1], 0.03)];
    K.next();
    K.of(SKIN.CLOTH, UP);
    K.face(L, [0, 0, 1], c, { rims: [0, -1, 1, 1, 1, 1, -1] });
    K.face(L.map((v) => go(v, [0, 0, 1], -0.012)), [0, 0, -1], shade(c, 0.7));
  }
  K.of();
}

/** The alchemist's cauldron on its feet, its brew at y 0.42 to 0.56. */
export function buildCauldron(seed = 6) {
  const [K, G] = pair(seed + 121);
  const c = 0x41454e;
  K.turn([0, 0, 0], 'y', [[0.1, 0.05], [0.28, 0.1, c], [0.4, 0.22, c], [0.425, 0.33, c], [0.37, 0.45, c], [0.335, 0.49, c], [0.4, 0.53, shade(c, 1.2)], [0.395, 0.565, shade(c, 1.25)], [0.33, 0.555, shade(c, 1.1)], [0.315, 0.46, shade(c, 0.6)]], { sides: 14, stuff: SKIN.IRON });
  K.turn([0, 0.3, 0], 'y', [[0.42, 0], [0.436, 0.006, shade(c, 1.2)], [0.434, 0.03, shade(c, 1.2)], [0.416, 0.036, shade(c, 1.2)]], { sides: 14, stuff: SKIN.IRON });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    K.line([[Math.cos(a) * 0.26, 0.14, Math.sin(a) * 0.26], [Math.cos(a) * 0.32, 0.07, Math.sin(a) * 0.32], [Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36]], (t) => 0.045 - t * 0.012, c, { stuff: SKIN.IRON, sides: 6 });
  }
  for (const s of [-1, 1]) {
    K.line(Array.from({ length: 7 }, (_, k) => [s * (0.41 + Math.sin((k / 6) * Math.PI) * 0.1), 0.42 - Math.cos((k / 6) * Math.PI) * 0.055, -0.06 + (k / 6) * 0.12]), 0.018, shade(c, 1.15), { stuff: SKIN.IRON, sides: 5 });
    for (let k = 0; k < 4; k++) K.orb([Math.cos(k * 1.57 + 0.4) * 0.432, 0.315, Math.sin(k * 1.57 + 0.4) * 0.432 * s], 0.016, shade(c, 1.5), { rows: 3, sides: 5, stuff: SKIN.IRON });
  }
  // The brew, turning, with bubbles in it.
  G.turn([0, 0, 0], 'y', [[0.33, 0.475], [0.2, 0.485, 0x22d684], [0.1, 0.495, 0x2dff9a], [0, 0.488, 0x8dffcb]], { sides: 12 });
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4 + seed;
    const r = 0.07 + (k % 4) * 0.055;
    G.orb([Math.cos(a) * r, 0.49, Math.sin(a) * r], 0.022 + (k % 3) * 0.014, k % 2 ? 0xc8ffe4 : 0x6dffbc, { rows: 4, sides: 7, from: 0.5 });
  }
  // A ladle left standing in it.
  K.line([[0.12, 0.47, 0.1], [0.22, 0.66, 0.2], [0.3, 0.8, 0.27]], 0.014, 0x8a5a33, { stuff: SKIN.WOOD, sides: 5 });
  return pieces(K, G);
}

const RUNES = [
  [[0, 0, 0, 1], [0, 0.55, 0.45, 0.85], [0, 0.3, 0.45, 0.6]],
  [[-0.35, 0, 0, 1], [0.35, 0, 0, 1], [-0.2, 0.45, 0.2, 0.45]],
  [[0, 0, 0, 1], [-0.4, 1, 0, 0.6], [0.4, 1, 0, 0.6]],
  [[-0.3, 0, -0.3, 1], [0.3, 0, 0.3, 1], [-0.3, 0.7, 0.3, 0.3]],
  [[0, 0, 0, 1], [-0.35, 0.2, 0.35, 0.8], [-0.35, 0.8, 0.35, 0.2]],
];
/** A rune of light cut into a face: `at(a, b, d)` places it, `s` its height. */
export function rune(G, at, s, k, color, { w = 0.16, d = 0.012 } = {}) {
  for (const [x0, y0, x1, y1] of RUNES[((k % 5) + 5) % 5]) {
    const f = unit([x1 - x0, y1 - y0, 0]);
    const o = [-f[1] * w * 0.5, f[0] * w * 0.5];
    const q = [[x0 - o[0], y0 - o[1]], [x1 - o[0], y1 - o[1]], [x1 + o[0], y1 + o[1]], [x0 + o[0], y0 + o[1]]].map(([a, b]) => at(a * s, b * s, d));
    G.next();
    G.of(SKIN.BARE).face(q, sub(at(0, 0, 1), at(0, 0, 0)), color);
  }
}

/** The dungeon gate: two carved piers under an arch of cut stones, runes burning in them. The way through faces +z. */
export function buildGate(seed = 3) {
  const [K, G] = pair(seed + 131);
  const stone = [0x565b69, 0x636876, 0x4e5361, 0x6e7382];
  const glow = 0xc27bff;
  const deep = 0.75; // half its depth
  K.footHigh = 0.8;
  for (const s of [-1, 1]) {
    const c = s * 2.25;
    const B = (w, y0, y1, d, o = {}) => K.masonry(c - w, y0, -d, c + w, y1, d, stone, { row: 0.42, long: 0.66, out: 0.03, mortar: 0x33363f, top: 0x6a6f7d, ...o });
    B(1.0, 0, 0.42, 0.9);
    K.of(SKIN.STONE).box(c - 0.9, 0.42, -0.84, c + 0.9, 0.6, 0.84, 0x6e7382);
    // The shaft, with dressed corners standing out of the coursed stone.
    B(0.7, 0.6, 5.0, 0.7, { top: null });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < 10; k++) {
      const [w, d] = k % 2 ? [0.3, 0.2] : [0.2, 0.3];
      const [x, z] = [c + sx * 0.76, sz * 0.76];
      K.box(x - sx * w, 0.6 + k * 0.44 + 0.008, z - sz * d, x, 0.6 + (k + 1) * 0.44 - 0.008, z, shade(stone[k % 4], 1.12), { stuff: SKIN.STONE, skip: '' });
    }
    K.of(SKIN.STONE).box(c - 0.86, 5.0, -0.84, c + 0.86, 5.18, 0.84, 0x747988);
    K.box(c - 0.98, 5.18, -0.94, c + 0.98, 5.5, 0.94, 0x626775);
    K.of();
    // A panel sunk in the face, a rune burning in each course of it.
    K.of(SKIN.DARK).box(c - 0.38, 0.95, 0.7, c + 0.38, 4.75, 0.755, 0x2b2d36);
    K.of();
    for (let k = 0; k < 5; k++) rune(G, (a, b, d) => [c + a, 1.08 + k * 0.73 + b, 0.756 + d], 0.55, k + (s > 0 ? 2 : 0), k % 2 ? glow : 0xd9a4ff, { w: 0.2 });
    // A stone beast's head on each capital: brow, snout, horns, two eyes.
    K.in([c, 4.2, 0.78], 0, () => 0);
    // Offerings bowl.
    K.in([c - s * 1.25, 0, 0.95], 0, () => {
      K.turn([0, 0, 0], 'y', [[0.26, 0], [0.24, 0.1, 0x5a5f6d], [0.12, 0.16, 0x5a5f6d], [0.12, 0.4, 0x646977], [0.34, 0.62, 0x6e7382], [0.36, 0.7, 0x7a7f8e], [0.29, 0.7, 0x7a7f8e], [0.2, 0.6, 0x3a3d46]], { sides: 10, stuff: SKIN.STONE });
    });
    flame(G, [c - s * 1.25, 0.6, 0.95], 0.5, 0.17, [0x8a3ae0, glow, 0xf0d8ff], { seed: s + 4, tongues: 3 });
    // Ivy up the foot of one side.
    for (let k = 0; k < 16; k++) {
      const q = (n) => hash3(k, n, seed + s, 681);
      const [x, y] = [c + (q(1) - 0.5) * 1.3, 0.55 + q(2) * q(2) * 2.6];
      const e = [x + (q(3) - 0.5) * 0.12, y - 0.1, 0.83 + q(4) * 0.04];
      K.of(SKIN.LEAF).face([[x - 0.07, y, 0.79], [x, y + 0.07, 0.78], [x + 0.07, y, 0.79], e], [0, 0.3, 1], [0x4f7c43, 0x3f6a38, 0x67934f][k % 3]);
    }
    K.of();
  }
  // The arch: voussoirs from pier to pier, a plainer ring behind, a keystone with an eye of light.
  const [cy, r0, r1, n] = [5.5, 1.5, 2.5, 13];
  const P = (a, r, z) => [-Math.cos(a) * r, cy + Math.sin(a) * r, z];
  for (let k = 0; k < n; k++) {
    K.next();
    K.of(SKIN.STONE);
    const [a, b] = [(k / n) * Math.PI + 0.006, ((k + 1) / n) * Math.PI - 0.006];
    const o = r1 + (k % 2 ? 0.1 : 0);
    const z = deep + (k % 2 ? 0.05 : 0);
    const c = shade(stone[k % 4], 1.06);
    K.hexa([P(a, r0, -z), P(b, r0, -z), P(b, r0, z), P(a, r0, z), P(a, o, -z), P(b, o, -z), P(b, o, z), P(a, o, z)], c);
    if (k !== 6 && k % 2 === 0) rune(G, (x, y, d) => {
      const m = (a + b) / 2;
      return go(go(P(m, 1.72 + y, z + 0.004 + d), [Math.sin(m), Math.cos(m), 0], x), [0, 0, 1], 0);
    }, 0.5, k / 2, glow, { w: 0.2 });
  }
  K.of(SKIN.STONE);
  K.next();
  K.hexa([[-0.42, 6.85, -0.95], [0.42, 6.85, -0.95], [0.42, 6.85, 0.95], [-0.42, 6.85, 0.95], [-0.62, 8.15, -0.95], [0.62, 8.15, -0.95], [0.62, 8.15, 0.95], [-0.62, 8.15, 0.95]], 0x7a7f8e);
  K.turn([0, 7.5, 0.95], 'z', [[0.4, 0], [0.4, 0.05, 0x8a8f9e], [0.3, 0.07, 0x8a8f9e], [0.28, 0.01, 0x3a3d46]], { sides: 12, stuff: SKIN.STONE, smooth: false });
  G.turn([0, 7.5, 0.95], 'z', [[0.28, 0.02], [0.16, 0.06, glow], [0, 0.1, 0xffffff]], { sides: 12 });
  // Spikes of dark stone along the arch's back.
  for (const a of [0.5, 0.95, 2.19, 2.64]) {
    const q = P(a, 2.5, 0);
    const d = [-Math.cos(a), Math.sin(a), 0];
    K.bar(q, go(q, d, 0.62), 0.42, 0.34, 0x4e5361, { up: [0, 0, 1], to: [0.12, 0.12], stuff: SKIN.STONE });
  }
  for (const s of [-1, 1]) K.box(s * 0.6, 0, 0.95, s * 1.5, 0.16, 1.4, 0x5a5f6d, { stuff: SKIN.STONE });
  return pieces(K, G);
}

const WAY = [0x877d71, 0x958b7e, 0x776e63, 0xa3998a];
const WAY_BRASS = 0xd7a24a;
/** Man-made hunter waygate: ashlar piers and arch bound in brass, conduits up its sides and a console. Opening faces +Z. */
export function buildWaygate(seed = 11) {
  const [K, G] = pair(seed + 141);
  const u = 0.068;
  const X = (v) => (v - 28) * u;
  const Z = (v) => (v - 12) * u;
  const Yv = (v) => v * u;
  // The dais, its edge worn, a ring of brass let into it.
  K.of(SKIN.STONE);
  K.masonry(X(1) + 0.03, 0, Z(1) + 0.03, X(54) - 0.03, Yv(3) - 0.02, Z(22) - 0.03, WAY, { row: 0.18, long: 0.6, mortar: 0x4a443d });
  for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) {
    const [w, d] = [(53 * u) / 7, (21 * u) / 3];
    K.box(X(1) + i * w + 0.006, Yv(3) - 0.05, Z(1) + j * d + 0.006, X(1) + (i + 1) * w - 0.006, Yv(3), Z(1) + (j + 1) * d - 0.006, WAY[(i * 3 + j * 5) % 4], { stuff: SKIN.STONE });
  }
  K.turn([X(28), Yv(3) + 0.002, Z(12)], 'y', [[1.1, 0], [1.1, 0.012, WAY_BRASS], [1.0, 0.012, WAY_BRASS], [1.0, 0, WAY_BRASS]], { sides: 24, stuff: SKIN.BRASS, squash: 0.46, smooth: false });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    K.in([X(28) + Math.cos(a) * 1.18, Yv(3), Z(12) + Math.sin(a) * 0.55], -a, () => K.box(-0.05, 0, -0.014, 0.05, 0.012, 0.014, 0xa87432, { stuff: SKIN.BRASS }));
  }
  const pier = (x0) => {
    const [a, b, m] = [X(x0), X(x0 + 11), X(x0 + 5.5)];
    const [z0, z1] = [Z(5), Z(18)];
    K.of(SKIN.STONE).box(a, Yv(3), z0, b, Yv(7), z1, WAY[1]);
    K.of();
    K.masonry(a + 0.09, Yv(7), z0 + 0.09, b - 0.09, Yv(38), z1 - 0.09, WAY, { row: 0.27, long: 0.36, mortar: 0x4a443d, out: 0.022 });
    K.of(SKIN.STONE).box(a, Yv(38), z0, b, Yv(42), z1, WAY[3]);
    K.box(a + 0.04, Yv(42), z0 + 0.04, b - 0.04, Yv(42) + 0.06, z1 - 0.04, WAY[0]);
    K.of();
    // Brass bands with studs.
    for (const y of [12, 20, 28, 36]) {
      K.box(a + 0.03, Yv(y), z0 + 0.03, b - 0.03, Yv(y + 1.7), z1 - 0.03, WAY_BRASS, { stuff: SKIN.BRASS, skip: '' });
      for (let k = 0; k < 4; k++) K.orb([a + 0.13 + k * 0.163, Yv(y + 0.85), z1 - 0.025], 0.022, 0xf0c878, { rows: 3, sides: 6, stuff: SKIN.BRASS });
    }
    // A lamp cased in brass on the face, a copper vent above it.
    K.box(m - 0.11, Yv(21.8), z1 - 0.08, m + 0.11, Yv(27.2), z1 + 0.1, 0xa87432, { stuff: SKIN.BRASS });
    G.turn([m, Yv(24.5), z1 + 0.1], 'z', [[0.085, 0], [0.07, 0.035, 0x7ef6ff], [0, 0.06, 0xe9fbff]], { sides: 10 });
    K.turn([m, Yv(24.5), z1 + 0.1], 'z', [[0.085, 0], [0.105, 0, 0xf0c878], [0.105, 0.03, 0xf0c878], [0.082, 0.035, 0xf0c878]], { sides: 10, stuff: SKIN.BRASS });
    K.box(m - 0.17, Yv(30), z1 - 0.08, m + 0.17, Yv(33.5), z1 + 0.09, 0xb0603a, { stuff: SKIN.BRASS });
    for (let k = 0; k < 4; k++) K.box(m - 0.13, Yv(30.5) + k * 0.05, z1 + 0.09, m + 0.13, Yv(30.5) + k * 0.05 + 0.022, z1 + 0.096, 0x2a1c16, { stuff: SKIN.DARK });
    // A conduit down the outer side.
    const s = x0 < 20 ? -1 : 1;
    const x = X(x0 < 20 ? 8 : 48);
    void x;
    for (const z of [Z(8), Z(12)]) {
      const e = (s < 0 ? a : b) + s * 0.035;
      K.rod([e, Yv(3), z], [e, Yv(38), z], 0.045, 0xc46a3a, { sides: 7, stuff: SKIN.BRASS, ends: '' });
      for (const y of [9, 17, 25, 33]) K.turn([e, Yv(y), z], 'y', [[0.045, 0], [0.066, 0.005, WAY_BRASS], [0.066, 0.055, WAY_BRASS], [0.045, 0.06, WAY_BRASS]], { sides: 7, stuff: SKIN.BRASS });
    }
  };
  pier(3);
  pier(42);
  // The arch: cut stones between two brass rims.
  const [cx, cy, R0, R1] = [X(28), Yv(40), 15 * u, 20 * u];
  const a0 = -0.2;
  const n = 15;
  const P = (a, r, z) => [cx - Math.cos(a) * r, cy + Math.sin(a) * r, z];
  for (let k = 0; k < n; k++) {
    const t = (q) => a0 + ((Math.PI - a0 * 2) * q) / n;
    const [a, b] = [t(k), t(k + 1)];
    const g = 0.005;
    if (k !== 7) {
      K.next();
      K.of(SKIN.STONE).hexa([P(a + g, R0 + 0.06, Z(6)), P(b - g, R0 + 0.06, Z(6)), P(b - g, R0 + 0.06, Z(17)), P(a + g, R0 + 0.06, Z(17)), P(a + g, R1 - 0.07, Z(6)), P(b - g, R1 - 0.07, Z(6)), P(b - g, R1 - 0.07, Z(17)), P(a + g, R1 - 0.07, Z(17))], WAY[(k * 3) % 4], { skip: 'nf' });
    }
    for (const [r, w] of [[R0, 0.075], [R1 - 0.08, 0.085]]) {
      K.next();
      K.of(SKIN.BRASS).hexa([P(a, r, Z(5.6)), P(b, r, Z(5.6)), P(b, r, Z(17.4)), P(a, r, Z(17.4)), P(a, r + w, Z(5.6)), P(b, r + w, Z(5.6)), P(b, r + w, Z(17.4)), P(a, r + w, Z(17.4))], k % 2 ? WAY_BRASS : 0xc48f3e, { rims: [0, 1, 0, 1] });
    }
    if (k % 2 === 0 && k !== 7 && k > 0 && k < n - 1) {
      const m = (a + b) / 2;
      rune(G, (x, y, d) => go(P(m, R0 + 0.1 + y, Z(17) + 0.003 + d), [Math.sin(m), Math.cos(m), 0], x), 0.15, k, 0x7ef6ff, { w: 0.18, d: 0.004 });
    }
  }
  K.of();
  K.box(X(24), Yv(52), Z(5), X(32), Yv(57), Z(18), WAY_BRASS, { stuff: SKIN.BRASS, skip: '' });
  K.box(X(24.8), Yv(57), Z(6), X(31.2), Yv(57) + 0.05, Z(17), 0xf0c878, { stuff: SKIN.BRASS });
  K.turn([X(28), Yv(54.5), Z(18)], 'z', [[0.13, 0], [0.155, 0.01, 0xf0c878], [0.15, 0.05, 0xf0c878], [0.12, 0.05, 0xf0c878]], { sides: 10, stuff: SKIN.BRASS });
  G.turn([X(28), Yv(54.5), Z(18)], 'z', [[0.13, 0.01], [0.08, 0.07, 0xa8f4ff], [0, 0.1, 0xe9fbff]], { sides: 10 });
  // The console: a stone desk with a sloping brass face, a lit plate and four keys.
  const [a, b, z0, z1] = [X(44), X(54), Z(16), Z(23)];
  K.masonry(a + 0.04, Yv(3), z0, b - 0.04, Yv(14), z1 - 0.04, WAY, { row: 0.22, long: 0.3, mortar: 0x4a443d, sides: 'xXZ' });
  K.next();
  K.of(SKIN.BRASS).hexa([[a, Yv(14), z0], [b, Yv(14), z0], [b, Yv(14), z1 + 0.02], [a, Yv(14), z1 + 0.02], [a, Yv(17.6), z0], [b, Yv(17.6), z0], [b, Yv(15.4), z1 + 0.02], [a, Yv(15.4), z1 + 0.02]], WAY_BRASS);
  K.of();
  const top = (x, t, d) => [a + (b - a) * x, Yv(17.6) + (Yv(15.4) - Yv(17.6)) * t + d, z0 + (z1 + 0.02 - z0) * t];
  G.next();
  G.face([top(0.14, 0.14, 0.006), top(0.86, 0.14, 0.006), top(0.86, 0.56, 0.006), top(0.14, 0.56, 0.006)], [0, 1, 0.3], 0x39e7ff);
  G.face([top(0.3, 0.26, 0.009), top(0.7, 0.26, 0.009), top(0.7, 0.42, 0.009), top(0.3, 0.42, 0.009)], [0, 1, 0.3], 0xc8fbff);
  for (let k = 0; k < 4; k++) (k === 1 ? G : K).orb(top(0.2 + k * 0.2, 0.78, 0.01), 0.026, k === 1 ? 0x7ef6ff : 0xf0dca0, { rows: 3, sides: 6, stuff: SKIN.BRASS });
  K.box(X(47), Yv(8), z1 - 0.03, X(51), Yv(12), z1 + 0.005, 0x1a2428, { stuff: SKIN.DARK });
  for (let k = 0; k < 3; k++) K.box(X(47.4), Yv(8.6) + k * 0.075, z1, X(50.6), Yv(8.6) + k * 0.075 + 0.03, z1 + 0.014, 0xa87432, { stuff: SKIN.BRASS });
  const out = {};
  for (const p of pieces(K, G)) out[p.kind] = p.geo;
  return out;
}

/** The mill: a tapering tower of stone and daub under a tiled cap; its hub and sails turn on their own. */
export function buildWindmill(seed = 2) {
  const [K, W] = pair(seed + 151);
  const R = (y) => 1.63 - y * 0.12;
  // A stone foot, then daub between raking timbers.
  K.drum([0, 0, 0], R(0) + 0.06, 0, 1.5, STONES, { r1: R(1.5) + 0.04, row: 0.27, long: 0.5, out: 0.04, seed, top: false });
  K.turn([0, 0, 0], 'y', [[R(1.5) - 0.06, 1.5], [R(1.5) + 0.12, 1.5, 0x8f9298, SKIN.STONE], [R(1.5) + 0.1, 1.6, 0x9a9da2, SKIN.STONE], [R(1.6), 1.64, 0x9a9da2, SKIN.STONE]], { sides: 16 });
  K.turn([0, 0, 0], 'y', [[R(1.6), 1.6], [R(4), 4, 0xe9dfc8, SKIN.PLASTER], [R(6.5), 6.5, 0xe9dfc8, SKIN.PLASTER]], { sides: 16 });
  const P = (a, y, o = 0) => [Math.cos(a) * (R(y) + o), y, Math.sin(a) * (R(y) + o)];
  const beam = 0x5a3a24;
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU;
    const b = ((k + 1.5) / 8) * TAU;
    K.bar(P(a, 1.62, 0.005), P(a, 6.5, 0.005), 0.17, 0.08, beam, { up: [Math.cos(a), 0, Math.sin(a)], to: [0.75, 1], stuff: SKIN.WOOD });
    const m = (a + b) / 2;
    const brace = (p, q, w, c) => {
      // In two lengths, to follow the wall round.
      const o = P(m, (p + q) / 2, 0.0);
      K.bar(P(a, p, 0), o, w, 0.07, c, { up: [Math.cos(m), 0, Math.sin(m)], stuff: SKIN.WOOD, skip: 'nf' });
      K.bar(o, P(b, q, 0), w, 0.07, c, { up: [Math.cos(m), 0, Math.sin(m)], stuff: SKIN.WOOD, skip: 'nf' });
    };
    for (const y of [3.1, 4.8, 6.36]) brace(y, y, 0.13, beam);
    if (k % 2) brace(3.2, 4.7, 0.1, shade(beam, 1.1));
    else brace(6.2, 4.95, 0.1, shade(beam, 1.1));
  }
  // The door and its hood, at +z.
  const f = new Wall([-1, 0, R(0) + 0.02], [1, 0, 0], 2);
  door(K, f, 0.62, 0.06, 0.76, 1.28, { seed, trim: 0.14, wood: 0x6b4325 });
  K.box(-0.62, 0, R(0) - 0.1, 0.62, 0.1, R(0) + 0.34, 0x8f949b, { stuff: SKIN.STONE });
  K.next();
  K.of(SKIN.WOOD).hexa([[-0.62, 1.58, 1.35], [0.62, 1.58, 1.35], [0.62, 1.44, 2.02], [-0.62, 1.44, 2.02], [-0.62, 1.66, 1.35], [0.62, 1.66, 1.35], [0.62, 1.5, 2.02], [-0.62, 1.5, 2.02]], 0xa84a32);
  K.of();
  // A lit window on the stage below the sails, one more on the side.
  K.box(-0.5, 4.75, 0.98, 0.5, 5.75, 1.08, 0x7a4e2c, { stuff: SKIN.WOOD, skip: '' });
  windowSet(K, W, new Wall([-0.5, 0, 1.08], [1, 0, 0], 1), 0.25, 5.0, 0.5, 0.5, { trim: 0.08, seed, sill: true, deep: 0.03 });
  const side = 2.3;
  const w2 = new Wall([Math.cos(side) * 1.36 - Math.sin(side) * -0.3, 0, Math.sin(side) * 1.36 + Math.cos(side) * -0.3].map((v, i) => (i === 1 ? 0 : v)), [Math.sin(side) * 1, 0, -Math.cos(side)], 0.6);
  void w2;
  // The cap: courses of red tile on a cone, a ridge ball and a vane.
  const tile = [0xa84a32, 0xb9553a, 0x93402c, 0xc66443];
  const rows = 7;
  const [y0, y1, r0] = [6.46, 8.62, 1.88];
  K.turn([0, 0, 0], 'y', [[0.9, y0 - 0.02], [r0 - 0.05, y0 - 0.02, 0x5a3a24, SKIN.WOOD], [r0 - 0.03, y0 + 0.05, 0x4a3020, SKIN.WOOD]], { sides: 16 });
  for (let k = 0; k < rows; k++) {
    const [t0, t1] = [k / rows, (k + 1.1) / rows];
    const n = Math.max(6, Math.round(20 * (1 - t0) + 3));
    const [a0, a1] = [r0 * (1 - t0), Math.max(0.02, r0 * (1 - Math.min(1, t1)))];
    const [b0, b1] = [y0 + (y1 - y0) * t0, y0 + (y1 - y0) * Math.min(1, t1)];
    for (let j = 0; j < n; j++) {
      K.next();
      K.of(SKIN.CLAY);
      const [p, q] = [((j + (k % 2) * 0.5 + 0.01) / n) * TAU, ((j + (k % 2) * 0.5 + 0.99) / n) * TAU];
      const E = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
      const l = 0.05 + hash3(k, j, seed, 682) * 0.02;
      const c = tile[Math.floor(hash3(j, k, seed, 683) * 4)];
      const m = (p + q) / 2;
      const o = [Math.cos(m), 0.85, Math.sin(m)];
      const s = (v) => go(v, [Math.cos(m) * 0.65, 0.76, Math.sin(m) * 0.65], l);
      const lo = [s(E(p, a0, b0)), s(E(q, a0, b0))];
      K.of(SKIN.CLAY, sub(E(m, a1, b1), E(m, a0, b0)));
      K.face([lo[0], lo[1], E(q, a1, b1 + 0.01), E(p, a1, b1 + 0.01)], o, c, { rims: [1, -1, 0, -1], tones: [1.04, 1.04, 0.82, 0.82] });
      K.face([lo[0], lo[1], E(q, a0, b0 - 0.005), E(p, a0, b0 - 0.005)], [Math.cos(m), -0.5, Math.sin(m)], shade(c, 0.7));
    }
  }
  K.of();
  K.orb([0, 8.66, 0], 0.13, BRASS_C, { rows: 5, sides: 8, stuff: SKIN.BRASS });
  K.rod([0, 8.7, 0], [0, 9.1, 0], 0.02, IRON_C, { sides: 5, stuff: SKIN.IRON });
  K.box(-0.02, 8.98, -0.3, 0.02, 9.05, 0.22, IRON_C, { stuff: SKIN.IRON });

  const H = new Joiner(seed + 5);
  H.foot = 1;
  H.turn([0, 0, 0], 'z', [[0.2, 0], [0.24, 0.1, 0x5a3a24, SKIN.WOOD], [0.24, 0.8, 0x5a3a24, SKIN.WOOD], [0.34, 0.86, IRON_C, SKIN.IRON], [0.36, 1.0, IRON_C, SKIN.IRON], [0.3, 1.06, IRON_C, SKIN.IRON], [0.26, 1.34, 0x6b4325, SKIN.WOOD], [0.12, 1.48, IRON_C, SKIN.IRON], [0, 1.52, IRON_C, SKIN.IRON]], { sides: 10 });
  for (const z of [0.25, 0.6]) H.turn([0, 0, z], 'z', [[0.24, 0], [0.262, 0.01, IRON_C], [0.262, 0.07, IRON_C], [0.24, 0.08, IRON_C]], { sides: 10, stuff: SKIN.IRON });

  const S = new Joiner(seed + 6);
  S.foot = 1;
  for (let k = 0; k < 4; k++) S.in([0, 0, 0.2], { roll: (k * Math.PI) / 2 }, () => {
    // One arm along +x: a stock tapering to its tip, a lattice to its +y side, canvas laced over it.
    S.bar([0.1, 0, 0], [3.5, 0, 0], 0.13, 0.17, 0x5a3a24, { to: [0.6, 0.6], stuff: SKIN.WOOD });
    for (let i = 0; i <= 5; i++) S.bar([1 + i * 0.48, -0.06, 0.05], [1 + i * 0.48, 0.92, 0.05 + i * 0.008], 0.04, 0.045, 0x7a5530, { stuff: SKIN.WOOD });
    for (const y of [0.3, 0.62, 0.92]) S.bar([0.96, y, 0.075], [3.46, y, 0.115], 0.035, 0.04, 0x7a5530, { stuff: SKIN.WOOD });
    S.cloth(8, 3, (i, j) => [1.03 + i * 0.3, 0.06 + j * 0.275, 0.13 + Math.sin((i / 8) * Math.PI) * 0.05 + Math.sin((j / 3) * Math.PI) * 0.06], 0xf0e6cf, { seams: false, out: [0, 0, 1], along: 'u', back: 0.8 });
    for (let i = 0; i < 6; i++) S.box(1.05 + i * 0.47, 0.86, 0.1, 1.1 + i * 0.47, 0.95, 0.16, ROPE_C, { stuff: SKIN.ROPE });
  });
  return { body: pieces(K, null, W), hub: pieces(H), sails: pieces(S) };
}

/** The smith's hearth: a brick box with an arched mouth, a hood drawing up to the stack, bellows at its side. Fire at +z. */
export function buildForge(seed = 3) {
  const [K, G] = pair(seed + 161);
  const stone = [0x7d7f86, 0x6b6e75, 0x8a8c92, 0x757880];
  const o = { row: 0.125, long: 0.24, out: 0.014, mortar: 0x4a4a4e, seed };
  // The hearth: a bed at y 0.31, open to the front between two cheeks.
  K.masonry(-0.8, 0, -0.55, 0.8, 0.28, 0.55, stone, { ...o, top: 0x5c5e64 });
  K.masonry(-0.75, 0.28, -0.5, 0.75, 0.94, -0.12, stone, { ...o, sides: 'zxX' });
  for (const s of [-1, 1]) K.masonry(s > 0 ? 0.45 : -0.75, 0.28, -0.5, s > 0 ? 0.75 : -0.45, 0.8, 0.5, stone, o);
  K.of(SKIN.DARK);
  K.face([[-0.45, 0.28, -0.12], [0.45, 0.28, -0.12], [0.45, 0.94, -0.12], [-0.45, 0.94, -0.12]], [0, 0, 1], 0x2c2526);
  for (const s of [-1, 1]) K.face([[s * 0.44, 0.28, -0.12], [s * 0.44, 0.28, 0.5], [s * 0.44, 0.9, 0.5], [s * 0.44, 0.9, -0.12]], [-s, 0, 0], 0x3a3030);
  K.of();
  // The arch over the mouth.
  const n = 7;
  for (let k = 0; k < n; k++) {
    K.next();
    const [a, b] = [(k / n) * Math.PI + 0.02, ((k + 1) / n) * Math.PI - 0.02];
    const P = (q, r, z) => [-Math.cos(q) * r, 0.6 + Math.sin(q) * r * 0.62, z];
    K.of(SKIN.CLAY).hexa([P(a, 0.42, 0.3), P(b, 0.42, 0.3), P(b, 0.42, 0.56), P(a, 0.42, 0.56), P(a, 0.6, 0.3), P(b, 0.6, 0.3), P(b, 0.6, 0.56), P(a, 0.6, 0.56)], k % 2 ? 0x9a5440 : 0x8a4836);
  }
  K.of();
  // A shelf above, then the hood in four leaning faces, then the stack.
  K.of(SKIN.STONE).box(-0.82, 0.94, -0.56, 0.82, 1.04, 0.56, 0x62646b, { skip: '' });
  K.of(SKIN.WOOD).box(-0.62, 0.84, 0.5, 0.62, 0.95, 0.62, 0x4b3220, { skip: '' });
  const H0 = [[-0.68, -0.45], [0.68, -0.45], [0.68, 0.42], [-0.68, 0.42]];
  const H1 = [[-0.31, -0.23], [0.31, -0.23], [0.31, 0.15], [-0.31, 0.15]];
  const rows = 4;
  for (let r = 0; r < rows; r++) for (let k = 0; k < 4; k++) {
    const [t0, t1] = [r / rows, (r + 1) / rows - 0.02];
    const at = (i, t) => {
      const [a, b] = [H0[i % 4], H1[i % 4]];
      return [a[0] + (b[0] - a[0]) * t, 1.04 + t * 0.52, a[1] + (b[1] - a[1]) * t];
    };
    const m = 3;
    for (let q = 0; q < m; q++) {
      K.next();
      const [u, v] = [q / m + 0.01, (q + 1) / m - 0.01];
      const L = (t, w) => lerp3(at(k, t), at(k + 1, t), w);
      const out = [[0, 0.6, -1], [1, 0.6, 0], [0, 0.6, 1], [-1, 0.6, 0]][k];
      K.of(SKIN.STONE).face([L(t0, u), L(t0, v), L(t1, v), L(t1, u)], out, stone[(r * 3 + q + k) % 4], { rims: [1, 1, 1, 1] });
    }
  }
  K.next();
  K.of(SKIN.DARK).hexa([...H0.map(([x, z]) => [x * 0.98, 1.03, z * 0.98]), ...H1.map(([x, z]) => [x * 0.98, 1.55, z * 0.98])], 0x44454a, { skip: 'nf' });
  K.of();
  K.masonry(-0.3, 1.54, -0.22, 0.3, 2.4, 0.14, stone, o);
  K.of(SKIN.STONE).box(-0.37, 2.4, -0.29, 0.37, 2.5, 0.21, 0x5c5f66, { skip: '' });
  K.of(SKIN.DARK).box(-0.22, 2.5, -0.15, 0.22, 2.503, 0.07, 0x18161a);
  K.of();
  // Coals, some of them hot, and the fire standing on them.
  for (let k = 0; k < 26; k++) {
    const q = (i) => hash3(k, i, seed, 684);
    const hot = k % 2 === 0;
    (hot ? G : K).chunk([(q(1) - 0.5) * 0.74, 0.31 + q(2) * 0.05, 0.02 + q(3) * 0.46], 0.05 + q(4) * 0.03, hot ? [0xff5a1a, 0xffb347, 0xd92a0a][k % 3] : 0x2a2224, { n: 6, seed: k, stuff: SKIN.DARK });
  }
  for (const [x, z, h] of [[-0.2, 0.14, 0.3], [0.02, 0.1, 0.42], [0.21, 0.16, 0.28]]) flame(G, [x, 0.34, z], h, 0.09, [0xff6a14, 0xffa62e, 0xffe27a], { seed: x * 9, tongues: 2 });
  // A bar heating, tongs on a rail, the bellows.
  K.bar([0.1, 0.4, 0.2], [0.3, 0.5, 0.72], 0.03, 0.03, 0x4a4e57, { stuff: SKIN.IRON });
  G.bar([0.06, 0.385, 0.1], [0.14, 0.42, 0.3], 0.034, 0.034, 0xff8a3a);
  for (let k = 0; k < 3; k++) {
    K.rod([0.78, 0.84, -0.3 + k * 0.16], [0.8, 0.42, -0.3 + k * 0.16], 0.012, IRON_DARK, { sides: 5, stuff: SKIN.IRON });
    if (k !== 1) K.rod([0.78, 0.84, -0.26 + k * 0.16], [0.81, 0.44, -0.32 + k * 0.16], 0.012, IRON_DARK, { sides: 5, stuff: SKIN.IRON });
    else K.box(0.77, 0.4, -0.18, 0.84, 0.5, -0.1, 0x5a5f69, { stuff: SKIN.IRON });
  }
  K.bar([0.785, 0.86, -0.42], [0.785, 0.86, 0.12], 0.03, 0.03, 0x4a4e57, { stuff: SKIN.IRON });
  K.in([-0.78, 0.42, 0], { yaw: -Math.PI / 2 }, () => {
    const L = [[0, 0.02], [0.09, 0.05], [0.2, 0.17], [0.2, 0.34], [0.1, 0.42], [0, 0.43]];
    const leaf = (y, t) => {
      const pts = [...L.map(([x, z]) => [x, y + t * (z / 0.43), z]), ...L.slice(1, 5).reverse().map(([x, z]) => [-x, y + t * (z / 0.43), z])];
      return pts;
    };
    const [a, b] = [leaf(-0.04, -0.05), leaf(0.0, 0.17)];
    K.next();
    K.of(SKIN.WOOD).face(b.map((p) => go(p, UP, 0.02)), UP, 0x8a6a4a, { rims: b.map(() => 1) });
    K.face(a.map((p) => go(p, UP, -0.02)), [0, -1, 0], 0x6a4527);
    K.of(SKIN.LEATHER);
    b.forEach((p, k) => {
      const j = (k + 1) % b.length;
      const m = (t, i) => go(lerp3(a[i], b[i], t), [b[i][0], 0, b[i][2] - 0.22], t === 0.5 ? -0.12 : 0);
      for (const [t0, t1, c] of [[0, 0.5, 0x5e3a26], [0.5, 1, 0x7a4c32]]) K.face([m(t0, k), m(t0, j), m(t1, j), m(t1, k)], [p[0] + b[j][0], 0, p[2] + b[j][2] - 0.44], c);
    });
    K.of();
    K.bar([0, 0.2, 0.36], [0, 0.32, 0.56], 0.045, 0.035, 0x6a4527, { stuff: SKIN.WOOD });
    K.rod([0, -0.02, 0.05], [0, -0.05, -0.1], [0.035, 0.02], IRON_C, { sides: 6, stuff: SKIN.IRON });
  });
  return pieces(K, G);
}

/** An anvil on its bench height, a hot bar lying over it. */
export function buildAnvil(seed = 4) {
  const [K, G] = pair(seed + 171);
  const iron = 0x4b4f59;
  K.of(SKIN.IRON);
  const L = (y, a, b, c) => [[-a, y, -c], [b, y, -c], [b, y, c], [-a, y, c]];
  K.next();
  K.hexa([...L(0, 0.27, 0.27, 0.19), ...L(0.14, 0.24, 0.24, 0.17)], iron);
  K.next();
  K.hexa([...L(0.14, 0.2, 0.2, 0.14), ...L(0.3, 0.13, 0.13, 0.1)], shade(iron, 0.92), { skip: 'n' });
  K.next();
  K.hexa([...L(0.3, 0.13, 0.13, 0.1), ...L(0.42, 0.36, 0.26, 0.17)], iron, { skip: 'n' });
  K.box(-0.4, 0.42, -0.17, 0.27, 0.57, 0.17, iron, { stuff: SKIN.IRON, skip: 'n' });
  K.box(-0.4, 0.565, -0.17, 0.27, 0.625, 0.17, 0x9aa0ac, { stuff: SKIN.IRON });
  K.turn([0.27, 0.535, 0], 'x', [[0.1, 0], [0.09, 0.06, iron], [0.055, 0.14, iron], [0.0, 0.2, 0x9aa0ac]], { sides: 8, stuff: SKIN.IRON });
  K.box(-0.36, 0.6251, -0.13, -0.31, 0.627, -0.08, 0x15161a, { stuff: SKIN.DARK });
  K.of();
  K.bar([-0.34, 0.65, 0.05], [0.0, 0.65, -0.01], 0.05, 0.045, 0x565b66, { stuff: SKIN.IRON });
  G.bar([-0.02, 0.65, -0.006], [0.2, 0.65, -0.045], 0.054, 0.048, 0xff7a2a);
  G.bar([0.2, 0.65, -0.045], [0.3, 0.65, -0.063], 0.056, 0.05, 0xffb347);
  // The hammer resting on its heel.
  K.bar([-0.3, 0.645, -0.11], [0.06, 0.66, -0.13], 0.03, 0.03, 0x8a5a33, { stuff: SKIN.WOOD });
  K.box(-0.36, 0.628, -0.16, -0.27, 0.7, -0.06, 0x3a3d44, { stuff: SKIN.IRON });
  return pieces(K, G);
}

/** Heavy timber span with a plank deck, cross-beams, piles and raised rails. Deck top at y 3.75, long axis x. */
export function buildForestBridge(seed = 1) {
  const K = new Joiner(seed);
  K.footHigh = 1.4;
  const dark = 0x573826;
  const beam = 0x704a2e;
  const L = 10.5;
  for (const s of [-1, 1]) {
    K.bar([-L, 2.82, s * 2.8], [0, 2.82, s * 2.8], 0.7, 0.95, dark, { stuff: SKIN.WOOD });
    K.bar([0, 2.82, s * 2.8], [L, 2.82, s * 2.8], 0.7, 0.95, shade(dark, 1.06), { stuff: SKIN.WOOD });
    // Iron plates where the two lengths meet.
    K.box(-0.5, 2.55, s * 2.8 - 0.37, 0.5, 3.1, s * 2.8 + 0.37, IRON_C, { stuff: SKIN.IRON });
    for (const x of [-0.35, 0.35]) for (const y of [2.66, 2.98]) K.orb([x, y, s * 3.18], 0.06, shade(IRON_C, 1.5), { rows: 3, sides: 6, stuff: SKIN.IRON });
  }
  for (let k = 0; k < 7; k++) K.bar([-9 + k * 3, 2.5, -3.7], [-9 + k * 3, 2.5, 3.7], 0.55, 0.6, beam, { stuff: SKIN.WOOD });
  const wood = [0x9a6a3c, 0x85552f, 0xb27a48, 0x76502f, 0xa07042];
  const n = 38;
  for (let k = 0; k < n; k++) {
    const q = (i) => hash3(k, i, seed, 685);
    const [x0, x1] = [-L + (2 * L * k) / n + 0.025, -L + (2 * L * (k + 1)) / n - 0.025];
    const [z0, z1] = [-3.42 + (q(1) - 0.5) * 0.16, 3.42 + (q(2) - 0.5) * 0.16];
    const y = 3.75 - q(3) * 0.03;
    const t = (q(4) - 0.5) * 0.02;
    K.next();
    K.of(SKIN.WOOD, [0, 0, 1]).hexa([[x0, 3.3, z0], [x1, 3.3, z0], [x1, 3.3, z1], [x0, 3.3, z1], [x0, y + t, z0], [x1, y - t, z0], [x1, y + t, z1], [x0, y - t, z1]], wood[Math.floor(q(5) * 5)]);
    for (const z of [-2.8, 2.8]) K.box((x0 + x1) / 2 - 0.04, y, z - 0.04, (x0 + x1) / 2 + 0.04, y + 0.025, z + 0.04, IRON_DARK, { stuff: SKIN.IRON });
  }
  K.of();
  // Piles of whole trunks standing in the water, crossed with braces and shod with stone.
  for (const x of [-8.9, 8.9]) for (const s of [-1, 1]) {
    K.turn([x, 0, s * 2.6], 'y', [[0.62, 0], [0.56, 1.2, 0x4d3524, SKIN.ROUGH], [0.5, 2.9, 0x5c3f28, SKIN.ROUGH]], { sides: 9, grain: 'along' });
    K.turn([x, 2.1, s * 2.6], 'y', [[0.52, 0], [0.58, 0.03, IRON_C], [0.58, 0.2, IRON_C], [0.52, 0.23, IRON_C]], { sides: 9, stuff: SKIN.IRON });
    for (let k = 0; k < 5; k++) K.chunk([x + Math.cos(k * 1.3) * 0.72, 0.1, s * 2.6 + Math.sin(k * 1.3) * 0.72], [0.4, 0.32, 0.36], 0x7c7f84, { n: 8, seed: k + x, stuff: SKIN.STONE });
  }
  for (const x of [-8.9, 8.9]) for (const s of [-1, 1]) K.bar([x + 0.3, 0.6, s * 2.5], [x + 0.3, 2.5, -s * 2.3], 0.24, 0.24, beam, { stuff: SKIN.WOOD });
  for (const s of [-1, 1]) for (const e of [-1, 1]) K.bar([e * 8.5, 1.2, s * 2.7], [e * 6.2, 2.45, s * 2.8], 0.3, 0.32, beam, { stuff: SKIN.WOOD });
  // Rails: posts through the deck, a hand rail and a lower one, crosses between.
  const xs = Array.from({ length: 8 }, (_, k) => -10.1 + (20.2 * k) / 7);
  for (const s of [-1, 1]) {
    const z = s * 3.62;
    for (const x of xs) {
      K.bar([x, 3.1, z], [x, 6.2, z], 0.42, 0.42, beam, { up: [0, 0, 1], stuff: SKIN.WOOD });
      K.next();
      K.of(SKIN.WOOD).hexa([[x - 0.27, 6.2, z - 0.27], [x + 0.27, 6.2, z - 0.27], [x + 0.27, 6.2, z + 0.27], [x - 0.27, 6.2, z + 0.27], [x - 0.1, 6.42, z - 0.1], [x + 0.1, 6.42, z - 0.1], [x + 0.1, 6.42, z + 0.1], [x - 0.1, 6.42, z + 0.1]], dark);
      K.of();
    }
    for (let k = 0; k < 7; k++) {
      const [a, b] = [xs[k] + 0.2, xs[k + 1] - 0.2];
      K.bar([a, 5.86, z], [b, 5.86, z], 0.34, 0.24, shade(dark, 1.25), { stuff: SKIN.WOOD });
      K.bar([a, 4.3, z], [b, 4.3, z], 0.2, 0.26, beam, { stuff: SKIN.WOOD });
      K.bar([a, 4.42, z], [b, 5.72, z], 0.13, 0.17, shade(beam, 1.1), { stuff: SKIN.WOOD, skip: 'nf' });
      K.bar([a, 5.72, z + 0.02], [b, 4.42, z + 0.02], 0.13, 0.17, shade(beam, 0.96), { stuff: SKIN.WOOD, skip: 'nf' });
      // Rope lashed where the crosses meet.
      if (k % 2) K.box((a + b) / 2 - 0.12, 4.95, z - 0.13, (a + b) / 2 + 0.12, 5.19, z + 0.16, ROPE_C, { stuff: SKIN.ROPE });
    }
  }
  return pieces(K);
}

export { sag, FRAME, chimney, fourWalls, laid, plaster, post };
