import { curve, strand } from './drownedKit.js';
import { limb, shell } from './formKit.js';
import { strewn } from './sheafKit.js';
import {
  BONE, EMBER, SKIN, TAU, UP, Z,
  deathHead, go, inlay, ivy, lerp3, links, mix, pieces, sawn, shade, shank, steps, string, sub, trio, unit,
} from './castleKit.js';
import {
  BARK, BOX, GOLD, IRON, LINEN, PALE, STONE, VELVET, WOOD,
  beam, blackrose, clad, clipped, dressed, h1, mossy, mourner, pick, rusty, sun, walled,
} from './hollowmereKit.js';

/** What stands out of doors at Castle Hollowmere: the Blackrose Maze, the Kennels and the Headsman's Yard. */

const S = { stuff: SKIN.STONE };
const I = { stuff: SKIN.IRON };
const W = { stuff: SKIN.WOOD };
const R = { stuff: SKIN.ROPE };

/* ------------------------------------------------------------ the maze ------------------------------------------------------------ */

/** A bush of black roses, thorns as long as fingers. */
export function buildRoseBush(seed, w = 0.8) {
  const [K] = trio(seed + 250);
  // The dark in the middle of it, and leaves over that.
  const lump = [];
  const n = 9;
  shell(K, n, 4, (i, j) => {
    const a = (i / n) * TAU;
    const r = w * [0.7, 0.98, 0.94, 0.56, 0][j] * (0.8 + h1(i % n, seed, j) * 0.42);
    const p = [Math.cos(a) * r, [0, 0.3, 0.74, 1.08, 1.16][j] * (0.92 + h1(i % n, seed, j + 9) * 0.16) * (j ? 1 : 0), Math.sin(a) * r];
    (lump[j] ??= [])[i % n] = j ? p : [p[0], 0.14, p[2]];
    return p;
  }, null, { stuff: SKIN.LEAF, wrap: true, smooth: 0.3, paint: (i, j) => BOX[j > 2 ? 2 : j > 1 ? 1 : 0] });
  clad(K, (i, j) => lump[j][i % n], n, 4, 200, seed, { size: 0.19, lift: 0.03 });
  // Canes thrown up out of it and over, each with its thorns and its rose.
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + h1(k, seed, 1);
    const on = (r, y, t = 0) => [Math.cos(a + t) * w * r, y, Math.sin(a + t) * w * r];
    const c = curve([on(0.5, 0.5), on(1.1, 0.96 + h1(k, seed, 2) * 0.2, 0.1), on(1.28, 1.22, 0.4), on(1.14, 1.16 + h1(k, seed, 3) * 0.24, 0.8)], 3);
    K.line(c, (t) => 0.032 - t * 0.02, BARK[2 + (k % 2)], { sides: 4, stuff: SKIN.ROUGH, ends: false });
    for (let i = 1; i < 8; i++) {
      const p = c[i];
      const d = unit([Math.cos(a + i * 2.1), 0.2 + Math.sin(i * 2.1), Math.sin(a + i * 2.1)]);
      K.turn(p, d, [[0.022, 0], [0, 0.11 + h1(i, seed, k + 20) * 0.05, BARK[4]]], { sides: 3, stuff: SKIN.ROUGH, smooth: false });
    }
    ivy(K, c, (p) => [p[0], 0.8, p[2]], 9, seed * 7 + k, { size: 0.17, tones: BOX, wide: 0.1, stem: false });
    const o = on(1.02, 0.74 + (k % 2) * 0.38);
    blackrose(K, o, unit([Math.cos(a), 0.45, Math.sin(a)]), 0.18, seed * 9 + k);
    blackrose(K, c[c.length - 1], unit([Math.cos(a + 0.8) * 0.5, 0.8, Math.sin(a + 0.8) * 0.5]), 0.14, seed * 9 + k + 20);
  }
  return pieces(K);
}

/** Hedge cut into the shape of something, and nobody to say who still cuts it: a hound, a knight or a spire. */
export function buildTopiary(seed) {
  const [K, G] = trio(seed + 260);
  const kind = seed % 3;
  // The stone tub it grows in, the sign on two sides of it.
  dressed(K, -0.9, 0, -0.9, 0.9, 0.13, 0.9, STONE[4], { b: 0.05, foot: false });
  K.box(-0.8, 0.13, -0.8, 0.8, 0.5, 0.8, STONE[3], { ...S, skip: 'nf' });
  string(K, 1.6, 1.6, 0.48, 0.14, 0.09, STONE[4], { slope: 0.2 });
  for (const s of [-1, 1]) sun(K, (u, v, d) => [u * s, 0.31 + v, s * (0.8 + d)], 0.15, GOLD[3], { deep: 0.02, sides: 12 });
  for (const s of [-1, 1]) K.in([0, 0, 0], (s * Math.PI) / 2, () => K.box(-0.62, 0.2, 0.8, 0.62, 0.42, 0.815, STONE[4], { ...S, skip: 'na' }));
  mossy(K, [0, 0.62, 0], [0.76, 0.76], seed, 0.07);
  for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.4 + h1(k, seed, 4) * 0.5; const r = 0.8 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); mossy(K, [Math.cos(a) * r, k % 2 ? 0.12 : 0.61, Math.sin(a) * r], k % 2 ? 0.17 : 0.14, seed * 5 + k, k % 2 ? 0.14 : 0.05); }
  const hedge = (pts, r, n, k, o) => clipped(K, pts, r, n, seed * 20 + k, o);
  const rose = (p, d, k) => blackrose(K, p, unit(d), 0.14, seed * 13 + k);
  if (kind === 0) {
    // A hound sitting up to something it has heard, its ears pricked.
    hedge([[0, 1.66, -1.16], [0, 1.72, -0.7], [0, 1.72, -0.1], [0, 1.74, 0.46], [0, 1.9, 0.74]], (t) => [0.24, 0.46, 0.44, 0.52, 0.36][Math.round(t * 4)], 300, 1, { sides: 10 });
    hedge([[0, 1.86, 0.5], [0, 2.2, 0.72], [0, 2.32, 0.92], [0, 2.18, 1.22], [0, 2.1, 1.56]], (t) => [0.34, 0.3, 0.32, 0.19, 0.12][Math.round(t * 4)], 150, 2, { size: 0.14 });
    for (const s of [-1, 1]) {
      hedge([[s * 0.24, 1.6, 0.48], [s * 0.32, 1.1, 0.56], [s * 0.32, 0.62, 0.66]], (t) => 0.21 - t * 0.07, 44, 5 + s, { sides: 6, size: 0.14 });
      hedge([[s * 0.24, 1.66, -0.78], [s * 0.38, 1.24, -0.6], [s * 0.34, 0.62, -0.82]], (t) => 0.27 - t * 0.12, 52, 8 + s, { sides: 6, size: 0.14 });
      hedge([[s * 0.2, 2.44, 0.74], [s * 0.27, 2.66, 0.7], [s * 0.3, 2.84, 0.66]], (t) => 0.12 - t * 0.095, 22, 11 + s, { sides: 5, size: 0.11 });
      G.orb([s * 0.2, 2.38, 1.12], [0.05, 0.035, 0.05], EMBER, { rows: 3, sides: 5 });
      rose([s * 0.5, 1.9, 0.1 + s * 0.3], [s, 0.6, 0], 3 + s);
      rose([s * 0.42, 1.5, -0.62], [s, 0, 0.2], 6 + s);
      rose([s * 0.33, 1.98, 0.6], [s, 0.2, 0.4], 9 + s);
    }
    hedge(curve([[0, 1.84, -1.06], [0, 2.1, -1.36], [0, 2.44, -1.34], [0, 2.62, -1.16]], 2), (t) => 0.13 - t * 0.08, 40, 14, { sides: 6, size: 0.13 });
  } else if (kind === 1) {
    // A knight in a long coat, and the bare pole he leans on.
    hedge([0.6, 0.9, 1.4, 1.84, 2.2, 2.6, 2.86, 2.94].map((y) => [0, y, 0]), (t) => [0.62, 0.62, 0.5, 0.43, 0.5, 0.58, 0.32, 0.2][Math.round(t * 7)], 420, 1, { sides: 12 });
    hedge([2.84, 3.0, 3.24, 3.44, 3.58].map((y) => [0, y, 0.02]), (t) => [0.2, 0.29, 0.31, 0.26, 0.1][Math.round(t * 4)], 90, 2, { size: 0.13 });
    for (const s of [-1, 1]) {
      hedge([[s * 0.42, 2.6, 0], [s * 0.72, 2.3, 0.06], [s * 0.72, 1.96, 0.26], [s * 0.4, 1.82, 0.52], [s * 0.1 + 0.04, 1.86 + s * 0.1, 0.62]], (t) => 0.21 - t * 0.09, 78, 5 + s, { sides: 7, size: 0.14 });
      G.orb([s * 0.12, 3.28, 0.3], [0.045, 0.032, 0.05], EMBER, { rows: 3, sides: 5 });
      rose([s * 0.5, 1.2, 0.18], [s, 0.1, 0.4], 3 + s);
      rose([s * 0.26, 2.5, 0.48], [s * 0.4, 0.2, 1], 6 + s);
      rose([s * 0.6, 0.84, 0.1], [s, 0.2, 0.3], 9 + s);
    }
    K.line([[0.1, 0.62, 0.68], [0.12, 1.6, 0.68], [0.08, 2.7, 0.7], [0.12, 3.66, 0.68]], (t) => 0.055 - t * 0.02, (t, j) => BARK[2 + ((j + Math.floor(t * 8)) % 2)], { sides: 6, stuff: SKIN.ROUGH });
  } else {
    // Four balls on a stem, each less than the last, and a rose at the point of it.
    K.line(steps(6, (t) => [Math.sin(t * 9) * 0.05, 0.56 + t * 3.3, Math.cos(t * 7) * 0.04]), (t) => 0.12 - t * 0.06, (t, j) => BARK[2 + ((j + Math.floor(t * 12)) % 2)], { sides: 6, stuff: SKIN.ROUGH });
    for (let k = 0; k < 4; k++) {
      const [y, r] = [1.12 + k * 0.8, 0.79 - k * 0.17];
      const h = 0.4 - k * 0.03;
      hedge([-1, -0.72, 0, 0.72, 1].map((t) => [0, y + t * h, 0]), (t) => r * [0.3, 0.76, 1, 0.76, 0.24][Math.round(t * 4)], [250, 190, 130, 80][k], k + 1, { sides: 11 - k, size: 0.17 - k * 0.012, capA: BOX[0] });
      for (let i = 0; i < 4 - k; i++) { const a = i * 1.9 + k * 2.2 + seed; rose([Math.cos(a) * r * 0.98, y + 0.08, Math.sin(a) * r * 0.98], [Math.cos(a), 0.25, Math.sin(a)], k * 5 + i); }
    }
    blackrose(K, [0, 3.96, 0], UP, 0.24, seed);
    for (let k = 0; k < 4; k++) { const a = k * 1.57; blackrose(K, [Math.cos(a) * 0.12, 3.9, Math.sin(a) * 0.12], [Math.cos(a), 0.5, Math.sin(a)], 0.15, seed + k + 40); }
  }
  return pieces(K, G);
}

/** Standing water in a basin: a round sheet at y with slow rings going out over it. */
function pool(K, y, r0, r1, tones, seed, n = 20) {
  shell(K, n, 4, (i, j) => { const a = (i / n) * TAU; const r = r1 + (r0 - r1) * (j / 4); return [Math.cos(a) * r, y + (j % 4 && j % 2 ? 0.012 : 0), Math.sin(a) * r]; }, null, { stuff: SKIN.MARBLE, wrap: true, smooth: 0.5, paint: (i, j) => mix(tones[1 + (j % 2)], tones[3], h1(i % n, seed, j) * 0.5) });
}
/** The fountain at the heart of the maze: three basins, a lady over them with her hands to her face. What runs is laid apart. */
export function buildFountain() {
  const [K] = trio(271);
  // The great basin, eight stones to a side of it with a post at every corner.
  const N = 24;
  const ring = (rows, tone, o = {}) => shell(K, N, rows.length - 1, (i, j) => { const a = (i / N) * TAU; return [Math.cos(a) * rows[j][0], rows[j][1], Math.sin(a) * rows[j][0]]; }, null, { ...S, wrap: true, smooth: 0.1, paint: (i, j) => tone(i % N, j), ...o });
  const wall = (i, j) => (j === 1 || j === 2 ? (h1(i, 7, j) > 0.7 ? mix(STONE[3], BOX[4], 0.4) : pick([STONE[3], STONE[3], STONE[4], mix(STONE[2], STONE[3], 0.5)], i >> 1, 7, j)) : j < 6 ? STONE[4] : STONE[2]);
  ring([[3.28, 0], [3.28, 0.12], [3.06, 0.2], [3.04, 0.62], [3.24, 0.72], [3.26, 0.88], [2.84, 0.9], [2.8, 0.5]], wall);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    K.in([Math.cos(a) * 3.08, 0, Math.sin(a) * 3.08], Math.PI / 2 - a, () => {
      dressed(K, -0.2, 0, -0.18, 0.2, 0.96, 0.22, STONE[4], { b: 0.04, foot: false });
      K.turn([0, 0.96, 0.02], 'y', [[0.17, 0], [0.19, 0.05, STONE[5]], [0.12, 0.09, STONE[4]], [0.17, 0.2, STONE[4]], [0.1, 0.31, STONE[5]], [0, 0.35, STONE[4]]], { sides: 7, ...S });
      sun(K, (u, v, d) => [u, 0.5 + v, 0.22 + d], 0.14, STONE[5], { deep: 0.02, sides: 10, stuff: SKIN.STONE });
    });
  }
  pool(K, 0.57, 0.62, 2.82, VELVET, 8);
  // The foot of it: four fish-tailed things worn nearly smooth, bearing up the second basin on their backs.
  const turned = (rows, sides, o = {}) => K.turn([0, 0, 0], 'y', rows, { sides, ...S, ...o });
  turned([[0.86, 0.5], [0.86, 0.66, STONE[3]], [0.62, 0.74, STONE[4]], [0.42, 1.0, STONE[3]], [0.34, 1.3, STONE[3]], [0.4, 1.6, STONE[4]], [0.52, 1.74, STONE[4]]], 12);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.4;
    const on = (r, y, t = 0) => [Math.cos(a + t) * r, y, Math.sin(a + t) * r];
    limb(K, curve([on(0.98, 0.6, 0.5), on(1.0, 0.72, 0.05), on(0.62, 0.86, -0.1), on(0.5, 1.3), on(0.74, 1.72)], 2), (t) => 0.05 + Math.sin(Math.min(1, t * 1.25) * 2.5) * 0.17, (t, q, n) => STONE[n[1] > 0.3 ? 4 : 3], { sides: 7, ...S });
    for (const s of [-1, 1]) sawn(K, [[0, 0], [0.12, 0.2], [0.34, 0.26], [0.2, 0.06], [0.24, -0.08]], (u, v, d) => go(on(0.98, 0.62 + v * 0.7 + 0.04, 0.5), [Math.cos(a + 0.5 + s * 0.8), 0, Math.sin(a + 0.5 + s * 0.8)], u).map((c, i) => c + (i === 1 ? 0 : d * (i ? 1 : -1))), -0.02, 0.02, STONE[4], S);
  }
  // The second basin, scalloped, water standing over its lip.
  const M = 20;
  const cup = [[0.5, 1.74], [0.86, 1.86], [1.24, 2.04], [1.46, 2.24], [1.48, 2.31], [1.3, 2.31], [1.24, 2.14]];
  shell(K, M, cup.length - 1, (i, j) => { const a = (i / M) * TAU; const f = j > 0 && j < 6 ? 1 + (i % 2 ? 0.035 : -0.02) * (j > 4 ? 0.5 : 1) : 1; return [Math.cos(a) * cup[j][0] * f, cup[j][1], Math.sin(a) * cup[j][0] * f]; }, null, { ...S, wrap: true, smooth: 0.2, paint: (i, j) => (j > 4 ? STONE[2] : j === 4 ? STONE[5] : STONE[i % 2 ? 4 : 3]) });
  pool(K, 2.17, 0.4, 1.27, VELVET, 9, 16);
  turned([[0.62, 2.14], [0.64, 2.26, STONE[4]], [0.7, 2.3, STONE[5]], [0.7, 2.38, STONE[4]], [0.6, 2.4, STONE[4]], [0, 2.41, STONE[3]]], 14);
  mourner(K, [0, 2.36, 0], 1.05);
  for (let k = 0; k < 6; k++) { const a = k * 1.1 + 0.3; mossy(K, [Math.cos(a) * 3.05, 0.885, Math.sin(a) * 3.05], [0.24, 0.16], k + 3, 0.06); }
  for (let k = 0; k < 7; k++) { const a = k * 0.9 + 0.55; mossy(K, [Math.cos(a) * 3.3, 0, Math.sin(a) * 3.3], [0.3, 0.2], k + 13, 0.16); }
  return pieces(K);
}

/* ------------------------------------------------------------ the kennels ------------------------------------------------------------ */

const HAY = [0x7a5e2c, 0x9a7a3c, 0xb8964e, 0x5a4420, 0xc4a660];
/** A stall for a hound nobody would call a dog: bars bent out from inside, straw, and what it left. Its back to -z. */
export function buildStall(seed) {
  const [K] = trio(seed + 280);
  walled(K, -1.9, 0, -1.1, 1.9, 3.1, -0.7, seed, { sides: 'zZxX', row: 0.5, long: 0.9, damp: 1 });
  dressed(K, -1.98, 3.06, -1.14, 1.98, 3.2, -0.64, STONE[4], { b: 0.04 });
  for (const s of [-1, 1]) {
    walled(K, s * 1.8 - 0.18, 0, -0.7, s * 1.8 + 0.18, 2.5, 1.0, seed + 3 + s, { sides: 'xXZ', row: 0.42, long: 0.8, damp: 0.9 });
    dressed(K, s * 1.8 - 0.22, 2.46, -0.7, s * 1.8 + 0.22, 2.58, 1.06, STONE[4], { b: 0.03 });
  }
  beam(K, [-2, 2.7, 0.9], [2, 2.7, 0.9], 0.28, 0.3);
  for (const s of [-1, 1]) K.box(s * 1.5 - 0.05, 2.53, 0.73, s * 1.5 + 0.05, 2.87, 1.07, IRON[2], I);
  // Straw trodden down, and dark in places.
  K.next();
  K.of(SKIN.STRAW).mound(0, 0.1, [1.6, 0.84], 0.17, [HAY[1], HAY[0], HAY[2], 0x5e2a20], { seed, rings: 4, sides: 16, rough: 0.6, hem: 0.03 });
  K.of();
  strewn(K, 0, 0.2, 1.5, 0.75, 34, seed, { y: 0.12, long: 0.5, tones: HAY });
  strewn(K, 0.3, 1.3, 1.0, 0.4, 10, seed + 2, { long: 0.44, tones: HAY });
  // The bars, bent from inside; one of them out of its hole and on the floor.
  const rust = rusty(seed, IRON, 0.2);
  for (let k = 0; k < 9; k++) {
    const x = -1.5 + k * 0.375;
    const e = Math.exp(-((x - 0.3) ** 2) * 2.4) * 0.6;
    if (k === 5) {
      K.line([[x, 0, 0.9], [x + 0.01, 0.2, 0.92], [x + 0.07, 0.34, 1.0]], 0.05, rust(0, k), { sides: 6, ...I });
      K.line([[x, 2.55, 0.9], [x + 0.02, 2.34, 0.94]], 0.05, rust(0, k), { sides: 6, ...I });
      K.line([[x - 0.1, 0.06, 1.15], [x + 0.35, 0.07, 1.45], [x + 0.95, 0.05, 1.62]], 0.05, rust(0.5, k), { sides: 6, ...I });
      continue;
    }
    const m = [x + Math.sign(x - 0.3) * e, 1.3, 0.9 + e * 0.8];
    K.line(e > 0.03 ? curve([[x, 0, 0.9], [x, 0.4, 0.9], m, [x, 2.2, 0.9], [x, 2.56, 0.9]], 2) : [[x, 0, 0.9], [x, 1.3, 0.9], [x, 2.56, 0.9]], 0.05, (t) => rust(t, k), { sides: 6, ...I, ends: false });
  }
  for (const y of [0.5, 2.2]) for (const [a, b] of y < 1 ? [[-1.62, -0.44], [1.1, 1.62]] : [[-1.62, 1.62]]) K.bar([a, y, 0.9], [b, y, 0.9], 0.06, 0.13, rust(y, 2), { ...I });
  // Claw marks down the back of it, over and over.
  for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) {
    const [x, y] = [-1.1 + k * 0.95 + i * 0.13, 1.9 + h1(k, seed, 5) * 0.5 - i * 0.03];
    inlay(K, [[0, 0], [0.024, -0.3], [0.05 + i * 0.01, -0.72], [0.012, -0.36]], (u, v) => [x + u * 1.4, y + v, -0.655], Z, STONE[0], S);
  }
  // Its collar and chain, and the bones.
  K.in([1.18, 0.24, 0.36], { pitch: 0.2 }, () => {
    K.turn([0, 0, 0], 'y', [[0.235, -0.06], [0.265, -0.055, IRON[3]], [0.265, 0.055, IRON[4]], [0.235, 0.06, IRON[3]], [0.235, -0.06, IRON[1]]], { sides: 10, ...I });
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; K.turn([Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26], [Math.cos(a), 0, Math.sin(a)], [[0.03, 0], [0, 0.09, IRON[5]]], { sides: 4, ...I, smooth: false }); }
  });
  links(K, [1.22, 0.3, 0.12], [1.56, 1.8, -0.64], 0.17, IRON[3]);
  K.turn([1.56, 1.84, -0.67], 'z', [[0.06, -0.02], [0.09, 0, IRON[4]], [0.06, 0.02, IRON[4]], [0.04, 0, IRON[2]], [0.06, -0.02, IRON[2]]], { sides: 8, ...I });
  deathHead(K, [-0.9, 0.32, 0.34], 0.22, 0.4, BONE[3], { jaw: true, roll: 0.3 });
  shank(K, [0.05, 0.26, 0.3], [0.72, 0.24, -0.04], 0.05, BONE[3], 6);
  shank(K, [-0.34, 0.26, -0.16], [0.36, 0.3, -0.36], 0.044, BONE[4], 6);
  shank(K, [-1.2, 0.2, 0.6], [-0.7, 0.2, 0.74], 0.036, BONE[2], 5);
  return pieces(K);
}

/** What the pack was fed: a trough, and a hook-rail over it, some bundles still on it. */
export function buildFeeder(seed) {
  const [K] = trio(seed + 290);
  // The trough, planks pegged between two ends, on feet.
  const [y0, y1] = [0.14, 0.92];
  const plan = (y, e = 0) => { const t = (y - y0) / (y1 - y0); return 0.3 + t * 0.14 - e; };
  K.next();
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const [a, b] = [y0 + (k * (y1 - y0)) / 3, y0 + ((k + 1) * (y1 - y0)) / 3 - 0.012];
    const c = pick([PALE[1], PALE[2], PALE[2]], k, seed, s + 3);
    K.next();
    K.hexa([[-1.5, a, 0.3 + s * plan(a)], [1.5, a, 0.3 + s * plan(a)], [1.5, a, 0.3 + s * plan(a, 0.07)], [-1.5, a, 0.3 + s * plan(a, 0.07)], [-1.5, b, 0.3 + s * plan(b)], [1.5, b, 0.3 + s * plan(b)], [1.5, b, 0.3 + s * plan(b, 0.07)], [-1.5, b, 0.3 + s * plan(b, 0.07)]], c, { skip: k < 2 ? 'n' : 'n', stuff: SKIN.WOOD });
  }
  for (const s of [-1, 1]) {
    K.hexa([[s * 1.38, y0, 0.3 - 0.26], [s * 1.46, y0, 0.3 - 0.26], [s * 1.46, y0, 0.56], [s * 1.38, y0, 0.56], [s * 1.38, 0.96, -0.07], [s * 1.46, 0.96, -0.07], [s * 1.46, 0.96, 0.67], [s * 1.38, 0.96, 0.67]], PALE[1], { skip: 'n', stuff: SKIN.WOOD });
    dressed(K, s * 1.1 - 0.1, 0, -0.2, s * 1.1 + 0.1, 0.18, 0.8, WOOD[3], { b: 0.03, foot: false, stuff: SKIN.WOOD });
    for (const q of [-1, 1]) K.bar([s * 0.9, y0 + 0.02, 0.3 + q * (plan(y0) + 0.012)], [s * 0.9, y1, 0.3 + q * (plan(y1) + 0.012)], 0.09, 0.025, rusty(seed + q, IRON, 0.5)(0.3, s + 1), { up: [0, 0, q], ...I });
  }
  shell(K, 8, 2, (i, j) => [-1.38 + (i / 8) * 2.76, 0.6 + (h1(i, seed, j) - 0.5) * 0.05, 0.3 + (1 - j) * plan(0.62, 0.07)], null, { stuff: SKIN.MARBLE, smooth: 0.6, side: -1, paint: (i, j) => VELVET[1 + Math.floor(h1(i, seed, j + 5) * 2.4)] });
  shank(K, [-0.86, 0.62, 0.24], [-0.24, 0.92, 0.52], 0.045, BONE[4], 6);
  shank(K, [0.3, 0.6, 0.18], [0.84, 0.94, 0.4], 0.04, BONE[3], 6);
  shank(K, [0.7, 0.6, 0.5], [1.06, 0.78, 0.28], 0.036, BONE[4], 5);
  // The rail over it.
  for (const s of [-1, 1]) {
    beam(K, [s * 1.6, 0, 0], [s * 1.6, 2.8, 0], 0.2, 0.2, { up: Z, skip: 'n' });
    beam(K, [s * 1.58, 2.14, 0], [s * 1.14, 2.62, 0], 0.1, 0.12);
    K.box(s * 1.6 - 0.12, 2.5, -0.12, s * 1.6 + 0.12, 2.57, 0.12, IRON[2], I);
  }
  beam(K, [-1.8, 2.7, 0], [1.8, 2.7, 0], 0.2, 0.2);
  for (let k = 0; k < 4; k++) {
    const x = -1.1 + k * 0.72;
    const l = 0.5 + h1(k, seed) * 0.5;
    K.line([[x, 2.62, 0.02], [x, 2.36, 0.02], [x + 0.03, 2.25, 0.02], [x + 0.1, 2.24, 0.02], [x + 0.13, 2.33, 0.02]], (t) => 0.024 - t * 0.012, IRON[4], { sides: 4, ...I });
    if (k === 1) continue;
    // Something in sacking, corded round, dark at the lower end.
    const [top, end] = [2.3, 2.3 - l * 1.9];
    const c = LINEN[1];
    limb(K, [[x, top + 0.1, 0], [x, top, 0], [x + 0.01, top - l * 0.4, 0], [x - 0.01, top - l * 0.95, 0.01], [x, top - l * 1.55, 0], [x, end, 0]], (t, q) => [0.09, 0.07, 0.19, 0.235, 0.2, 0.06][Math.round(t * 5)] * (1 + Math.sin(q * 3 + k) * 0.07), (t, q, n, i, j) => (t > 0.45 + h1(j, seed, k + 9) * 0.35 ? VELVET[1 + (i % 2)] : shade(c, 0.9 + h1(j, seed, i + k) * 0.2)), { sides: 9, stuff: SKIN.CLOTH, smooth: 0.7 });
    for (const [t, r] of [[0.02, 0.09], [0.5, 0.215], [0.96, 0.24], [1.44, 0.215]]) K.turn([x, top - l * t, 0], [0.12 * (k % 2 ? 1 : -1), 1, 0.05], [[r - 0.02, -0.022], [r + 0.012, 0, PALE[3]], [r - 0.02, 0.022, PALE[2]]], { sides: 9, ...R });
  }
  return pieces(K);
}

/* ------------------------------------------------------------ the Headsman's Yard ------------------------------------------------------------ */

/** A gallows for two, its stair and its drop. Looks along +z. */
export function buildGallows() {
  const [K] = trio(301);
  const [deck, bz] = [1.62, 1.5];
  // The deck, a plank at a time, the drop let into it.
  const n = 14;
  for (let k = 0; k < n; k++) {
    const [a, b] = [-2.4 + (k * 4.8) / n + 0.008, -2.4 + ((k + 1) * 4.8) / n - 0.008];
    const c = pick([WOOD[3], WOOD[4], WOOD[3], WOOD[2]], k, 3);
    const e = (h1(k, 3, 2) - 0.5) * 0.1;
    K.next();
    const cut = a > -1.24 && b < 1.24;
    for (const [z0, z1] of cut ? [[-bz + e, -0.68], [0.28, bz + e]] : [[-bz + e, bz + e]]) K.box(a, deck - 0.09, z0, b, deck, z1, c, { stuff: SKIN.WOOD, grain: Z });
  }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const z = -0.66 + k * 0.232; K.box(s > 0 ? 0.02 : -1.2, deck - 0.07, z, s > 0 ? 1.2 : -0.02, deck - 0.01, z + 0.222, WOOD[k % 2 ? 2 : 1], { stuff: SKIN.WOOD, grain: [1, 0, 0], skip: 'n' }); }
  for (const s of [-1, 1]) for (const z of [-0.5, 0.1]) K.box(s * 1.16 - 0.2, deck - 0.008, z - 0.035, s * 1.16 + 0.2, deck + 0.012, z + 0.035, IRON[3], { ...I, skip: 'n' });
  for (const z of [-1.3, 1.3]) {
    beam(K, [-2.4, deck - 0.2, z], [2.4, deck - 0.2, z], 0.18, 0.2);
    for (const s of [-1, 1]) {
      beam(K, [s * 2.2, 0, z], [s * 2.2, deck - 0.3, z], 0.22, 0.22, { up: Z, skip: 'nf' });
      beam(K, [s * 2.16, 0.72, z], [s * 1.6, deck - 0.3, z], 0.12, 0.1);
    }
    K.bar([-2.1, 0.2, z * 0.98], [2.1, 1.16, z * 0.98], 0.1, 0.06, WOOD[2], W);
  }
  // The uprights and the beam between them.
  for (const s of [-1, 1]) {
    beam(K, [s * 2, deck, -0.2], [s * 2, 5.1, -0.2], 0.3, 0.3, { up: Z, skip: 'nf' });
    beam(K, [s * 1.94, 4.06, -0.2], [s * 1.12, 5.12, -0.2], 0.17, 0.17);
    beam(K, [s * 2, deck, 0.62], [s * 2, 2.6, -0.1], 0.14, 0.14, { up: [1, 0, 0] });
    K.box(s * 2 - 0.17, 4.7, -0.37, s * 2 + 0.17, 4.82, -0.03, IRON[2], I);
    // The rope: over the beam, down, a knot of many turns, and the loop.
    const x = s * 0.8;
    const rope = [PALE[4], PALE[3], PALE[5], PALE[3]];
    K.turn([x, 5.24, -0.2], [1, 0, 0], [[0.2, -0.05], [0.235, -0.04, PALE[3]], [0.235, 0.04, PALE[4]], [0.2, 0.05, PALE[3]]], { sides: 8, spin: Math.PI / 8, ...R });
    K.line(steps(4, (t) => [x, 5.02 - t * 1.1, -0.2 + 0.1]), 0.032, (t, j) => rope[(j + Math.round(t * 4)) % 4], { sides: 5, ...R, ends: false });
    K.turn([x, 3.62, -0.1], 'y', steps(9, (t, k) => [k % 2 ? 0.072 : 0.052, t * 0.34, rope[k % 4]]), { sides: 7, ...R, smooth: false });
    K.line(steps(12, (t) => { const a = Math.PI / 2 + t * TAU; return [x + Math.cos(a) * 0.23, 3.32 + Math.sin(a) * 0.31, -0.1]; }), 0.034, (t, j) => rope[(j + Math.round(t * 12)) % 4], { sides: 5, ...R, ends: false });
  }
  beam(K, [-2.3, 5.24, -0.2], [2.3, 5.24, -0.2], 0.36, 0.32);
  // The Duke's own sign over them.
  K.turn([0, 5.24, -0.02], 'z', [[0.42, 0], [0.44, 0.03, IRON[3]], [0.42, 0.07, IRON[4]], [0.38, 0.05, IRON[1]], [0, 0.05, IRON[1]]], { sides: 18, ...I });
  sun(K, (u, v, d) => [u, 5.24 + v, 0.03 + d], 0.36, GOLD[4], { deep: 0.04, sides: 18, core: 0x08070a });
  // The stair, five treads between its strings; and the lever.
  for (const z of [-0.6, 0.6]) K.hexa([[2.4, deck - 0.24, z - 0.05], [2.4, deck - 0.24, z + 0.05], [2.4, deck, z + 0.05], [2.4, deck, z - 0.05], [3.74, 0, z - 0.05], [3.74, 0, z + 0.05], [3.98, 0, z + 0.05], [3.98, 0, z - 0.05]], WOOD[2], { stuff: SKIN.WOOD, skip: 'nf' });
  for (let k = 0; k < 5; k++) K.box(2.44 + k * 0.285, deck - 0.34 - k * 0.27, -0.55, 2.76 + k * 0.285, deck - 0.27 - k * 0.27, 0.55, WOOD[k % 2 ? 4 : 3], { stuff: SKIN.WOOD, grain: Z, skip: 'ac' });
  K.box(1.42, deck, 0.4, 1.66, deck + 0.14, 0.76, WOOD[2], { ...W, skip: 'n' });
  K.rod([1.54, deck + 0.1, 0.56], [1.72, deck + 0.98, 0.44], 0.03, IRON[3], { sides: 6, ...I });
  K.orb([1.725, deck + 1.0, 0.438], 0.06, IRON[4], { rows: 4, sides: 7, ...I });
  return pieces(K);
}

/** An iron cage on an arm, and the last guest of it. */
export function buildGibbet(seed) {
  const [K] = trio(seed + 310);
  dressed(K, -0.5, 0, -0.5, 0.5, 0.34, 0.5, STONE[3], { b: 0.06, foot: false });
  mossy(K, [-0.3, 0.33, 0.3], [0.2, 0.16], seed, 0.06);
  mossy(K, [0.5, 0, 0.4], [0.24, 0.2], seed + 1, 0.12);
  // The post, chamfered, braced and strapped; the arm through it.
  beam(K, [0, 0.34, 0], [0, 5.2, 0], 0.32, 0.32, { up: Z, skip: 'n' });
  beam(K, [-0.4, 5, 0], [2, 5, 0], 0.24, 0.26);
  beam(K, [0.12, 3.9, 0], [1.02, 4.88, 0], 0.17, 0.17);
  for (const y of [0.5, 3.74, 4.66]) K.box(-0.175, y, -0.175, 0.175, y + 0.09, 0.175, IRON[2], I);
  for (const y of [1.2, 1.9]) K.bar([0.0, y, 0.16], [0.02, y + 0.16, 0.16], 0.03, 0.05, IRON[2], { up: Z, ...I });
  // The cage: eight bars drawn in to a ring, three hoops riveted round them, a floor of slats.
  const c = 1.5;
  const rust = rusty(seed, IRON, 0.34);
  links(K, [c, 4.9, 0], [c, 4.44, 0], 0.17, IRON[3]);
  K.turn([c, 4.36, 0], 'z', [[0.06, -0.025], [0.09, 0, IRON[4]], [0.06, 0.025, IRON[4]], [0.035, 0, IRON[2]], [0.06, -0.025, IRON[2]]], { sides: 8, ...I });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.2;
    const on = (r, y) => [c + Math.cos(a) * r, y, Math.sin(a) * r];
    const out = [Math.cos(a), 0, Math.sin(a)];
    const P = [on(0.44, 1.86), on(0.5, 2.3), on(0.5, 3.4), on(0.42, 3.78), on(0.2, 4.14), on(0.05, 4.3)];
    for (let i = 0; i < 5; i++) K.bar(P[i], P[i + 1], 0.045, 0.024, rust(i / 5, k), { up: out, ...I, skip: 'nf' });
    for (const y of [2.3, 2.95, 3.4]) K.turn(on(0.515, y), out, [[0.024, 0], [0, 0.026, IRON[5]]], { sides: 4, ...I });
  }
  for (const [y, r] of [[1.88, 0.45], [2.3, 0.49], [2.95, 0.49], [3.4, 0.49]]) K.turn([c, y, 0], 'y', [[r - 0.014, -0.045], [r + 0.012, -0.042, rust(y, 1)], [r + 0.012, 0.042, rust(y, 2)], [r - 0.014, 0.045, IRON[4]], [r - 0.014, -0.045, IRON[1]]], { sides: 16, ...I });
  K.disc([c, 1.86, 0], 'y', 0.45, IRON[2], { sides: 16, ...I });
  // Whoever it was sits as they were left, a knee up, one arm out between the bars.
  const at = (x, y, z) => [c + x, y, z];
  const T = BONE[3];
  K.line([at(0, 2.1, -0.12), at(0.02, 2.36, -0.18), at(0, 2.66, -0.14), at(0.02, 2.92, -0.04)], 0.036, (t, j) => BONE[j % 2 ? 2 : 3], { sides: 5, stuff: SKIN.BONE });
  for (let k = 0; k < 4; k++) {
    const y = 2.8 - k * 0.09;
    const r = 0.17 - Math.abs(k - 1) * 0.014;
    K.line(steps(8, (t) => { const a = -Math.PI / 2 - 0.4 + (t * 2 - 1) * 2.4 + 0.4; return at(Math.cos(a + Math.PI) * r, y - Math.sin(t * Math.PI) * -0.02, -0.04 + Math.sin(a + Math.PI) * r * 0.8); }), 0.015, BONE[k % 2 ? 3 : 4], { sides: 3, stuff: SKIN.BONE });
  }
  shell(K, 6, 1, (i, j) => { const a = (0.52 + (i / 6) * 0.96) * TAU; return at(Math.cos(a) * [0.19, 0.13][j], [2.16, 2.0][j], -0.1 + Math.sin(a) * [0.12, 0.09][j]); }, () => T, { stuff: SKIN.BONE });
  deathHead(K, at(0.03, 3.1, 0.05), 0.19, (h1(1, seed) - 0.5) * 1.2, BONE[4], { jaw: true, pitch: 0.3, roll: (h1(2, seed) - 0.5) * 0.6 });
  for (const s of [-1, 1]) {
    const knee = s > 0 ? at(0.16, 2.44, 0.2) : at(-0.2, 2.02, 0.26);
    shank(K, at(s * 0.09, 2.06, -0.08), knee, 0.032, T, 5);
    shank(K, knee, s > 0 ? at(0.17, 1.93, 0.27) : at(-0.26, 1.62, 0.34), 0.026, BONE[4], 5);
    const elbow = s > 0 ? at(0.27, 2.62, 0.06) : at(-0.3, 2.66, 0.12);
    shank(K, at(s * 0.18, 2.88, -0.06), elbow, 0.024, T, 5);
    shank(K, elbow, s > 0 ? at(0.2, 2.42, 0.24) : at(-0.36, 2.5, 0.54), 0.02, BONE[4], 5);
  }
  // What he wore.
  for (let k = 0; k < 6; k++) { const a = 0.4 + k * 1.0; const p = at(Math.cos(a) * 0.17, 2.24, -0.1 + Math.sin(a) * 0.13); const l = 0.22 + h1(k, seed, 8) * 0.3; strand(K, [p, go(p, [Math.cos(a) * 0.05, -l * 0.6, Math.sin(a) * 0.05], 1), go(p, [Math.cos(a) * 0.04, -l, Math.sin(a) * 0.04], 1)], 0.15, VELVET[1 + (k % 2)], [Math.cos(a), 0, Math.sin(a)], { stuff: SKIN.CLOTH, tip: 0.3 }); }
  return pieces(K);
}

/** The block, its basket and the axe that is always in it. */
export function buildBlock(seed) {
  const [K] = trio(seed + 320);
  const n = 16;
  // What has run down it and never been scrubbed out.
  const P = steps(22, (t) => { const a = t * TAU; const r = 0.82 + 0.1 * Math.sin(a * 2 + seed) + 0.07 * Math.sin(a * 5 + 1); return [0.08 + Math.cos(a) * r * 0.82, 0.8 + Math.sin(a) * r * 0.7]; }).slice(0, 22);
  inlay(K, P, (x, z) => [x, 0.012, z], UP, VELVET[1], { stuff: SKIN.MARBLE });
  // A stump off an oak, roots and all, hollowed at the front for a chin and at the top for a neck.
  const top = (a, r) => { const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]; return 0.7 - 0.24 * Math.exp(-(x * x * 9 + (z - 0.4) ** 2 * 5)) + 0.02 * Math.sin(a * 3 + seed); };
  const rim = (a) => 0.5 + 0.035 * Math.sin(a * 4 + seed) + 0.025 * Math.sin(a * 7);
  shell(K, n, 3, (i, j) => {
    const a = (i / n) * TAU;
    const r = rim(a) + [0.13 + 0.07 * Math.max(0, Math.sin(a * 5 + seed)), 0.05, 0.01, 0][j];
    return [Math.cos(a) * r, j === 3 ? top(a, r) : [0, 0.16, 0.46][j] * (j === 2 ? top(a, r) / 0.7 : 1), Math.sin(a) * r];
  }, null, { stuff: SKIN.ROUGH, wrap: true, smooth: 0.3, paint: (i, j) => pick([BARK[1], BARK[2], BARK[3], BARK[2]], i % n, seed, j >> 1) });
  shell(K, n, 4, (i, j) => { const a = (i / n) * TAU; const r = rim(a) * [1, 0.78, 0.52, 0.26, 0][j]; return [Math.cos(a) * r, top(a, r), Math.sin(a) * r]; }, null, { stuff: SKIN.END, wrap: true, smooth: 0.5, paint: (i, j, p) => (h1(i % n, seed, j) + Math.exp(-(p[0] ** 2 * 7 + (p[2] - 0.34) ** 2 * 5)) > 0.95 ? VELVET[2] : PALE[j % 2 ? 3 : 4]) });
  for (let k = 0; k < 3; k++) { const a = 2.6 + k * 1.3; inlay(K, [[0.03, 0.24], [0, 0.44], [-0.03, 0.24]], (x, r) => [Math.cos(a) * r - Math.sin(a) * x, top(a, r) + 0.004, Math.sin(a) * r + Math.cos(a) * x], UP, WOOD[1], W); }
  // The basket, woven: a stake at every other corner and the withies in and out of them.
  const B = 14;
  const cup = [[0.31, 0], [0.33, 0.1], [0.355, 0.2], [0.375, 0.3], [0.39, 0.4], [0.4, 0.48]];
  for (const inside of [0, 1]) shell(K, B, 5, (i, j) => { const a = (i / B) * TAU; const r = cup[j][0] + ((i + j) % 2 ? 0.016 : -0.012) - inside * 0.03; return [Math.cos(a) * r, cup[j][1], 1 + Math.sin(a) * r]; }, null, { stuff: SKIN.STRAW, wrap: true, smooth: 0.1, side: inside ? -1 : 1, paint: (i, j) => (inside ? PALE[1] : PALE[(i + j) % 2 ? 4 : 2]) });
  K.turn([0, 0.5, 1], 'y', [[0.36, -0.03], [0.43, -0.02, PALE[3]], [0.43, 0.025, PALE[4]], [0.37, 0.035, PALE[4]], [0.36, -0.03, PALE[2]]], { sides: B, stuff: SKIN.STRAW });
  for (const s of [-1, 1]) K.line(steps(5, (t) => [s * 0.4 + s * Math.sin(t * Math.PI) * 0.06, 0.5 + Math.sin(t * Math.PI) * 0.13, 1 + (t - 0.5) * 0.26]), 0.02, PALE[3], { sides: 4, ...R });
  K.of(SKIN.CLOTH).mound(0, 1, [0.33, 0.33], 0.12, [LINEN[2], LINEN[1], VELVET[2]], { seed, rings: 2, sides: 9, y: 0.3, rough: 0.5, hem: 0 });
  K.of();
  // The axe: a bearded blade struck deep, its haft up and back.
  const [a, b] = [[0.1, 0.92, -0.14], [0.5, 2.02, -0.92]];
  const f = unit(sub(b, a));
  const blade = unit([0.12, -0.86, -0.42]);
  const side = unit([f[1] * blade[2] - f[2] * blade[1], f[2] * blade[0] - f[0] * blade[2], f[0] * blade[1] - f[1] * blade[0]]);
  const pt = (u, v, d) => go(go(go(a, f, u), blade, v), side, d);
  const H = [[-0.09, -0.07], [-0.09, 0.06], [-0.3, 0.27], [-0.28, 0.36], [0.02, 0.4], [0.27, 0.33], [0.25, 0.27], [0.09, 0.08], [0.09, -0.07]];
  K.next();
  for (const s of [-1, 1]) {
    const d = (k) => s * (k < 2 || k > 6 ? 0.045 : k === 2 || k === 6 ? 0.018 : 0);
    const face = (l, c) => K.face(l.map((k) => pt(...H[k], d(k))), side.map((q) => q * s), c, { ...I });
    face([0, 1, 7, 8], IRON[2]);
    face([1, 2, 6, 7], IRON[3]);
    face([2, 3, 4, 5, 6], IRON[5]);
  }
  for (const [i, j] of [[0, 1], [1, 2], [6, 7], [7, 8], [8, 0]]) { const d = (k) => (k === 2 || k === 6 ? 0.018 : 0.045); K.face([pt(...H[i], -d(i)), pt(...H[j], -d(j)), pt(...H[j], d(j)), pt(...H[i], d(i))], sub(lerp3(pt(...H[i], 0), pt(...H[j], 0), 0.5), pt(0, 0.12, 0)), IRON[2], I); }
  K.line([go(a, f, -0.13), a, go(lerp3(a, b, 0.5), blade, 0.02), go(b, f, -0.12), go(b, blade, 0.05)], (t) => 0.034 + (t > 0.9 ? 0.012 : 0), (t) => (t > 0.6 && t < 0.85 ? WOOD[1] : PALE[2]), { sides: 6, ...W });
  return pieces(K);
}

/** A pillory with its boards open. */
export function buildPillory() {
  const [K] = trio(330);
  K.box(-0.8, 0, -0.14, 0.8, 0.2, 0.14, WOOD[2], { ...W, skip: 'n' });
  K.box(-0.14, 0, -0.42, 0.14, 0.17, 0.42, WOOD[3], { stuff: SKIN.WOOD, grain: Z, skip: 'nd' });
  beam(K, [0, 0.2, 0], [0, 2.18, -0.02], 0.26, 0.26, { up: Z, skip: 'n' });
  for (const s of [-1, 1]) { K.bar([s * 0.62, 0.18, 0], [s * 0.1, 0.86, 0], 0.11, 0.1, WOOD[2], { ...W, skip: 'nf' }); K.box(s * 0.62 - 0.05, 0.2, -0.06, s * 0.62 + 0.05, 0.24, 0.06, IRON[3], { ...I, skip: 'n' }); }
  // Each board with its half of the holes: one for a neck and two for the hands.
  const half = [];
  for (const [x, r] of [[-0.7, 0.1], [0, 0.18], [0.7, 0.1]]) half.push([x - r - 0.02, 0], ...steps(5, (t) => { const a = Math.PI * (1 - t); return [x + Math.cos(a) * r, -Math.sin(a) * r]; }), [x + r + 0.02, 0]);
  const board = (at, seed) => {
    // In strips from hole to hole, so that each face of it is whole.
    const P = [[-1.2, 0], ...half, [1.2, 0]];
    K.next();
    for (const s of [-1, 1]) for (let k = 0; k < P.length - 1; k++) if (P[k + 1][0] - P[k][0] > 1e-4) K.of(SKIN.WOOD, sub(at(1, 0, 0), at(0, 0, 0))).face([at(P[k][0], -0.4, s * 0.07), at(P[k + 1][0], -0.4, s * 0.07), at(P[k + 1][0], P[k + 1][1], s * 0.07), at(P[k][0], P[k][1], s * 0.07)], sub(at(0, 0, s), at(0, 0, 0)), shade(WOOD[4], 0.92 + h1(k, seed) * 0.1), { rims: [1, 0, 1, 0] });
    for (let k = 0; k < P.length - 1; k++) K.face([at(...P[k], -0.07), at(...P[k + 1], -0.07), at(...P[k + 1], 0.07), at(...P[k], 0.07)], sub(at(-(P[k + 1][1] - P[k][1]), P[k + 1][0] - P[k][0], 0), at(0, 0, 0)), WOOD[3]);
    K.face([at(-1.2, -0.4, -0.07), at(1.2, -0.4, -0.07), at(1.2, -0.4, 0.07), at(-1.2, -0.4, 0.07)], sub(at(0, -1, 0), at(0, 0, 0)), WOOD[2]);
    for (const s of [-1, 1]) K.face([at(s * 1.2, -0.4, -0.07), at(s * 1.2, 0, -0.07), at(s * 1.2, 0, 0.07), at(s * 1.2, -0.4, 0.07)], sub(at(s, 0, 0), at(0, 0, 0)), PALE[2], { stuff: SKIN.END });
    K.of();
  };
  board((x, y, z) => [x, 2.0 + y, z], 1);
  const t = 0.9;
  board((x, y, z) => { const v = -y; return [x, 2.04 + v * Math.cos(t) + z * Math.sin(t) * 0.99, 0.1 + v * Math.sin(t) - z * Math.cos(t)]; }, 2);
  // Hinge, hasp and the padlock left hanging open on it.
  for (const s of [-1, 1]) {
    K.box(s * 1.04 - 0.05, 1.66, 0.07, s * 1.04 + 0.05, 1.99, 0.095, IRON[3], { ...I, skip: 'a' });
    K.rod([s * 1.04 - 0.06, 2.02, 0.09], [s * 1.04 + 0.06, 2.02, 0.09], 0.032, IRON[4], { sides: 6, ...I });
  }
  K.box(0.98, 1.44, 0.075, 1.16, 1.6, 0.14, IRON[2], I);
  K.line([[1.02, 1.6, 0.11], [1.02, 1.68, 0.11], [1.07, 1.72, 0.11], [1.13, 1.7, 0.13]], 0.018, IRON[4], { sides: 4, ...I });
  return pieces(K);
}
