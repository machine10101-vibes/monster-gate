import { offset } from './dwarfKit.js';
import { limb, noise3, shell } from './formKit.js';
import {
  BONE, MARBLE, SKIN, TAU, UP, Z,
  deathHead, framed, go, inlay, lerp3, links, mix, oblong, pieces, sawn, shade, steps, stroke, taper, tome, trio, unit,
} from './castleKit.js';
import {
  BINDINGS, BRASS, GOLD, IRON, JET, LINEN, MOSS, PURPLE, STONE, VELVET, WOOD,
  blackrose, dish, dressed, gapeAt, gothic, h1, mossy, mourner, rusty, sun,
} from './hollowmereKit.js';

/** The Chapel of Castle Hollowmere, and the Sunless Throne past it. */

const W = { stuff: SKIN.WOOD };
const I = { stuff: SKIN.IRON };
const B = { stuff: SKIN.BRASS };
const M = { stuff: SKIN.MARBLE };

/* ------------------------------------------------------------ the Chapel ------------------------------------------------------------ */

/** A pew, its end cut in a lancet. Looks along -z, `half` its half length along x. */
export function buildPew(seed, half = 2.2) {
  const [K, G] = trio(seed + 430);
  const damp = (c, k) => (h1(k, seed, 3) > 0.7 ? mix(c, MOSS[2], 0.22) : c);
  for (let k = 0; k < 2; k++) K.box(-half + 0.06, 0.55, -0.34 + k * 0.33, half - 0.06, 0.65, -0.015 + k * 0.33, damp(WOOD[k ? 3 : 4], k), { stuff: SKIN.WOOD, skip: 'bd' });
  // The back, three boards and a rail; one of the boards may be sprung.
  K.in([0, 0.64, 0.36], { pitch: 0.12 }, () => {
    for (let k = 0; k < 3; k++) K.in([0, 0.02 + k * 0.25, 0], { roll: h1(k, seed, 5) > 0.8 ? 0.02 : 0 }, () => K.box(-half + 0.06, 0, -0.03, half - 0.06, 0.24, 0.03, damp(WOOD[k % 2 ? 4 : 3], k + 3), { stuff: SKIN.WOOD, skip: 'bd' }));
    K.box(-half + 0.04, 0.77, -0.06, half - 0.04, 0.85, 0.06, WOOD[4], { stuff: SKIN.WOOD, skip: 'bd' });
  });
  K.bar([-half + 0.06, 0.5, 0.02], [half - 0.06, 0.5, 0.02], 0.09, 0.05, WOOD[2], { ...W, skip: 'nf' });
  for (const s of [-1, 1]) {
    const P = gothic(0.46, 1.52, 0, 4, 1);
    const at = (z, y, d) => [s * (half + d), y, 0.06 + z * s * -1];
    sawn(K, P, at, -0.08, 0.06, WOOD[3], { ...W, skip: (k) => k === P.length - 1 });
    // A lancet sunk in it, a rib about that.
    const Q = gothic(0.28, 1.2, 0.2, 4, 1);
    inlay(K, Q, (z, y) => at(z, y, 0.064), [s, 0, 0], WOOD[1], W);
    K.line([...Q, Q[0]].map(([z, y]) => at(z, y, 0.066)), 0.022, WOOD[4], { sides: 3, ...W, ends: false });
    sun(K, (u, v, d) => at(u, 0.86 + v, 0.066 + d), 0.17, GOLD[2], { deep: 0, sides: 8 });
    K.turn([s * (half - 0.01), 1.49, 0.06], 'y', [[0.05, 0], [0.085, 0.05, WOOD[4]], [0, 0.12, WOOD[3]]], { sides: 5, ...W });
  }
  if (h1(1, seed, 6) > 0.4) mossy(K, [(h1(2, seed, 6) - 0.5) * half, 0.645, 0.1], [0.3, 0.14], seed, 0.05);
  if (seed % 3 === 0) {
    dish(K, G, [half * 0.5, 0.65, 0], 0.14, { seed, wide: 0.1 });
    tome(K, [-half * 0.3, 0.65, -0.05], 0.3, 0.3, 0.22, 0.08, BINDINGS[0]);
  }
  return pieces(K, G);
}

/** The altar she was to be married at, laid for it still. Looks along +z. */
export function buildAltar() {
  const [K, G] = trio(440);
  const step = (hw, z0, z1, y0, y1) => { const n = Math.round(hw * 1.6); for (let k = 0; k < n; k++) { const [a, b] = [-hw + (k * 2 * hw) / n, -hw + ((k + 1) * 2 * hw) / n]; dressed(K, a + 0.005, y0, z0, b - 0.005, y1, z1, MARBLE[1 + ((k + Math.round(y0 * 9)) % 2)], { b: 0.035, foot: false, ...M }); } };
  step(3.1, -1.6, 2.0, 0, 0.3);
  step(2.6, -1.4, 1.4, 0.3, 0.6);
  // The table: a block of marble, four small columns to its front, a purple cloth let down between them.
  K.box(-1.66, 0.6, -0.5, 1.66, 1.66, 0.5, MARBLE[3], { ...M, skip: 'nf' });
  dressed(K, -1.8, 0.6, -0.62, 1.8, 0.74, 0.62, MARBLE[4], { b: 0.04, foot: false, ...M });
  dressed(K, -1.84, 1.62, -0.64, 1.84, 1.76, 0.64, MARBLE[4], { b: 0.04, ...M });
  for (const x of [-1.62, -0.84, 0.84, 1.62]) K.turn([x, 0.74, 0.5], 'y', [[0.1, 0], [0.11, 0.05, GOLD[4], SKIN.BRASS], [0.07, 0.1, JET[3]], [0.07, 0.72, JET[3]], [0.11, 0.8, GOLD[4], SKIN.BRASS], [0.1, 0.88, GOLD[3], SKIN.BRASS]], { sides: 8, ...M });
  for (const s of [-1, 1]) { const P = gothic(0.27, 0.8, 0.79, 4, 1); K.line(P.map(([x, y]) => [s * 1.23 + x, y + 0.0, 0.51]), 0.025, MARBLE[5], { sides: 4, ...M, ends: false }); }
  // Linen over it, falling at the ends in points.
  shell(K, 10, 4, (i, j) => [(i / 5 - 1) * 2.0, 1.785 + (i % 10 && j % 4 ? 0.006 : 0), -0.74 + (j / 4) * 1.5], null, { stuff: SKIN.CLOTH, smooth: 0.4, paint: (i, j) => LINEN[(i + j) % 5 ? 5 : 4] });
  shell(K, 20, 2, (i, j) => [(i / 10 - 1) * 2.0, 1.785 - [0, 0.1, 0.17 + (i % 2) * 0.09][j], 0.76 + (j ? 0.012 : 0)], null, { stuff: SKIN.CLOTH, smooth: 0.4, paint: (i, j) => LINEN[j > 1 ? 4 : 5] });
  for (const s of [-1, 1]) shell(K, 6, 3, (i, j) => [s * (2.0 + (j ? 0.02 : 0) + (i % 2) * 0.02 * j), 1.785 - j * 0.16 - (j === 3 ? (i % 2) * 0.08 : 0), -0.74 + (i / 6) * 1.5], null, { stuff: SKIN.CLOTH, side: -s, smooth: 0.4, paint: (i, j) => LINEN[(i + j) % 2 ? 4 : 5] });
  shell(K, 6, 5, (i, j) => [(i / 3 - 1) * 0.62, 1.79 - (j / 5) * 1.24, 0.79 + (i % 2) * 0.015 - (j > 1 ? 0.06 : 0)], null, { stuff: SKIN.CLOTH, smooth: 0.5, paint: (i) => PURPLE[i % 2 ? 3 : 2] });
  sun(K, (u, v, d) => [u, 1.24 + v, 0.76 + d], 0.42, GOLD[4], { deep: 0, sides: 18 });
  for (let k = 0; k < 13; k++) { const x = -0.6 + k * 0.1; K.face([[x - 0.035, 0.55, 0.745], [x + 0.035, 0.55, 0.745], [x + 0.02, 0.42, 0.745], [x - 0.02, 0.42, 0.745]].map(([a, b, c]) => [a, b + 0.2, c]), Z, GOLD[k % 2 ? 3 : 4], { stuff: SKIN.ROPE }); }
  // What is laid on it: candles, two cups, roses.
  for (const s of [-1, 1]) {
    for (const [i, x] of [1.2, 1.6].entries()) {
      const h = 0.56 + i * 0.2;
      K.turn([s * x, 1.8, -0.1], 'y', [[0.16, 0], [0.15, 0.05, GOLD[4]], [0.05, 0.12, GOLD[3]], [0.075, h * 0.45, GOLD[5]], [0.04, h * 0.55, GOLD[3]], [0.045, h - 0.1, GOLD[4]], [0.12, h, GOLD[4]], [0, h + 0.01, GOLD[5]]], { sides: 8, ...B });
      taper(K, G, [s * x, 1.8 + h, -0.1], 0.4, 0.06, { sides: 6 });
    }
    K.turn([s * 0.7, 1.8, 0.2], 'y', [[0.12, 0], [0.115, 0.03, GOLD[4]], [0.035, 0.07, GOLD[3]], [0.055, 0.14, GOLD[5]], [0.035, 0.2, GOLD[3]], [0.13, 0.29, GOLD[4]], [0.15, 0.46, GOLD[5]], [0.13, 0.46, GOLD[4]], [0, 0.34, VELVET[2]]], { sides: 9, ...B });
  }
  for (let k = 0; k < 7; k++) blackrose(K, [(k - 3) * 0.14, 1.86 + (k % 2) * 0.05, 0.4 - (k % 3) * 0.07], [(k - 3) * 0.12, 1, 0.5], 0.11, k + 3);
  // The stone behind: a great lancet, ribbed and gilt, a black sun in the head of it.
  const z = -1.02;
  const P = gothic(2.4, 7.2, 0.6, 7, 3);
  const at = (d) => (x, y) => [x, y, d];
  K.next();
  K.of(SKIN.STONE).face(P.map(([x, y]) => [x, y, -1.38]).reverse(), [0, 0, -1], STONE[2]);
  inlay(K, offset(P, -0.16), at(z), Z, STONE[3], { stuff: SKIN.STONE });
  framed(K, (e) => offset(P, 0.02 - e), [[0, -1.38], [0, z + 0.06, STONE[4]], [0.07, z + 0.14, STONE[5]], [0.13, z + 0.07, GOLD[3]], [0.19, z + 0.1, STONE[4]], [0.25, z, STONE[3]]], { stuff: SKIN.STONE });
  for (let k = 0; k < P.length - 1; k += 1) { const c = P[k]; if (c[1] > 4) K.turn([c[0], c[1], z - 0.1], [c[0] * 0.8, 1.4, 0], [[0.09, 0], [0.13, 0.08, STONE[5]], [0.05, 0.14, STONE[4]], [0, 0.26, STONE[5]]], { sides: 5, stuff: SKIN.STONE }); }
  for (let k = -2; k <= 2; k++) { const x = k * 0.8; const top = k ? 3.36 + Math.abs(k) * -0.1 : 3.3; K.bar([x, 1.78, z + 0.02], [x, top, z + 0.02], 0.06, 0.07, GOLD[3], { up: Z, ...B, skip: 'nfa' }); if (k < 2) K.line(gothic(0.4, 0.62, 0, 3, 1).map(([a, b]) => [x + 0.4 + a, 2.7 + b, z + 0.03]), 0.03, GOLD[3], { sides: 4, ...B, ends: false }); }
  const [sy, r] = [4.6, 1.16];
  K.turn([0, sy, z], 'z', [[r + 0.16, 0], [r + 0.14, 0.09, GOLD[3]], [r + 0.06, 0.13, GOLD[4]], [r, 0.06, GOLD[2]], [r - 0.04, 0.03, JET[2], SKIN.MARBLE], [0, 0.03, JET[1], SKIN.MARBLE]], { sides: 28, ...B });
  sun(K, (u, v, d) => [u, sy + v, z + 0.03 + d], r * 0.86, GOLD[4], { deep: 0.07, sides: 24, core: 0x050508 });
  // The veil hung up on it, never worn, and what was to go in her hair.
  const nv = 9;
  shell(K, 16, nv, (i, j) => { const t = j / nv; const w = 0.5 + t * 0.52; const x = i / 8 - 1; const end = 5.6 - t * 3.4 - (j === nv ? h1(i, 440, 2) * 0.35 : 0); return [x * w + Math.sin(t * 5) * 0.03, end, -0.8 + Math.sin(i * 2.05) * 0.05 * (0.5 + t) + (1 - Math.abs(x)) * 0.1]; }, null, { stuff: SKIN.CLOTH, smooth: 0.7, paint: (i, j) => LINEN[Math.sin(i * 2.05) > 0 ? 5 : 3] });
  for (let k = 0; k < 9; k++) { const a = k * 2.4; const q = 0.09 * Math.sqrt(k) * 1.2; blackrose(K, [Math.cos(a) * q * 1.4, 5.66 + Math.sin(a) * q, -0.68 + (k < 3 ? 0.07 : 0)], [Math.cos(a) * 0.6 * q * 4, Math.sin(a) * q * 3, 1], 0.15, k + 50); }
  for (const s of [-1, 1]) {
    K.turn([s * 2.3, 0.6, -0.9], 'y', [[0.27, 0], [0.27, 0.12, MARBLE[4]], [0.18, 0.2, MARBLE[3]], [0.22, 0.27, GOLD[4], SKIN.BRASS], [0.17, 0.34, MARBLE[4]], [0.165, 2.2, MARBLE[4]], [0.2, 2.26, GOLD[4], SKIN.BRASS], [0.165, 2.32, MARBLE[3]], [0.16, 3.96, MARBLE[4]], [0.21, 4.03, GOLD[4], SKIN.BRASS], [0.17, 4.09, MARBLE[4]], [0.28, 4.32, MARBLE[4]], [0.28, 4.42, MARBLE[5]], [0.1, 4.5, GOLD[3], SKIN.BRASS], [0, 5.0, GOLD[4], SKIN.BRASS]], { sides: 10, ...M });
  }
  return pieces(K, G);
}

/** The organ, its pipes standing like a wood. Its back to -z. */
export function buildOrgan() {
  const [K, G] = trio(450);
  K.box(-2.4, 0, -0.7, 2.4, 2.2, 0.66, WOOD[2], { ...W, skip: 'nfa', grain: UP });
  dressed(K, -2.5, 0, -0.74, 2.5, 0.22, 0.78, WOOD[3], { b: 0.04, foot: false, ...W });
  dressed(K, -2.62, 2.16, -0.8, 2.62, 2.44, 0.82, WOOD[4], { b: 0.06, ...W });
  // Panels of tracery along the front, dark behind.
  for (let k = 0; k < 6; k++) {
    const x = -2 + k * 0.8;
    const P = gothic(0.3, 1.9, 0.3, 4, 1).map(([a, b]) => [x + a, b]);
    if (Math.abs(x) > 1.1) { inlay(K, P, (a, b) => [a, b, 0.664], Z, WOOD[0], W); K.line([...P, P[0]].map((p) => [...p, 0.67]), 0.03, WOOD[4], { sides: 3, ...W, ends: false }); K.bar([x, 0.3, 0.67], [x, 1.3, 0.67], 0.04, 0.05, WOOD[4], { up: Z, ...W, skip: 'nfa' }); sun(K, (u, v, d) => [x + u, 1.42 + v, 0.67 + d], 0.17, GOLD[3], { deep: 0.02, sides: 10 }); }
    if (k) K.bar([x - 0.4, 0.22, 0.68], [x - 0.4, 2.16, 0.68], 0.1, 0.08, WOOD[3], { up: Z, ...W, skip: 'nfa' });
  }
  // The keys: two rows of them, stops to either side, music nobody can play.
  dressed(K, -1.1, 1.28, 0.6, 1.1, 1.46, 1.24, WOOD[3], { b: 0.03, ...W });
  for (const s of [-1, 1]) {
    sawn(K, [[0.62, 0.7], [1.2, 1.28], [0.62, 1.28]], (a, b, d) => [s * 0.98 + d, b, a], -0.06, 0.06, WOOD[3], W);
    K.box(s * 1.04 - 0.06, 1.46, 0.64, s * 1.04 + 0.06, 1.74, 1.18, WOOD[4], { ...W, skip: 'n' });
    for (let k = 0; k < 6; k++) K.turn([s * (1.16 + (k % 2) * 0.1), 1.5 + (k >> 1) * 0.16, 0.66], 'z', [[0.02, 0], [0.036, 0.07, LINEN[4]], [0, 0.09, LINEN[5]]], { sides: 5, stuff: SKIN.BONE });
    dish(K, G, [s * 1.0, 1.74, 0.98], 0.26, { wide: 0.1, seed: s + 2 });
  }
  for (const [y, z0] of [[1.46, 0.94], [1.56, 0.72]]) {
    K.box(-0.96, y, z0, 0.96, y + 0.04, z0 + 0.24, LINEN[4], { stuff: SKIN.BONE, skip: 'nabd' });
    for (let k = 0; k < 26; k++) { const x = -0.96 + (k * 1.92) / 26; if (k) K.face([[x - 0.004, y + 0.0415, z0], [x + 0.004, y + 0.0415, z0], [x + 0.004, y + 0.0415, z0 + 0.24], [x - 0.004, y + 0.0415, z0 + 0.24]], UP, 0x2a2622); if (k && ![0, 3].includes(k % 7)) K.box(x - 0.02, y + 0.04, z0, x + 0.02, y + 0.07, z0 + 0.14, 0x18161a, { stuff: SKIN.MARBLE, skip: 'na' }); }
  }
  K.in([0, 1.72, 0.76], { pitch: -0.25 }, () => { for (const s of [-1, 1]) { K.box(s > 0 ? 0.01 : -0.33, 0, 0, s > 0 ? 0.33 : -0.01, 0.4, 0.015, LINEN[4], { stuff: SKIN.PLASTER }); for (let k = 0; k < 4; k++) K.face([[s * 0.17 - 0.12, 0.07 + k * 0.08, 0.018], [s * 0.17 + 0.12, 0.07 + k * 0.08, 0.018], [s * 0.17 + 0.12, 0.085 + k * 0.08, 0.018], [s * 0.17 - 0.12, 0.085 + k * 0.08, 0.018]], Z, VELVET[2]); } });
  // The bench.
  K.box(-0.7, 0.62, 1.4, 0.7, 0.72, 1.8, WOOD[4], W);
  for (const s of [-1, 1]) sawn(K, [[-0.17, 0], [-0.08, 0.12], [-0.12, 0.62], [0.12, 0.62], [0.08, 0.12], [0.17, 0]], (a, b, d) => [s * 0.56 + d, b, 1.6 + a], -0.04, 0.04, WOOD[3], { ...W, skip: (k) => k === 2 || k === 5 });
  // The pipes: foot, mouth and body, a collar round them, the tallest in the middle.
  const top = (k) => 2.44 + 3.6 - Math.abs(Math.abs(k) - 4) * 0.36 + (k === 0 ? 1.4 : 0) - 0.04;
  for (let k = -7; k <= 7; k++) {
    const [x, y, dent] = [k * 0.32, top(k), h1(k + 7, 450) > 0.86 ? 0.08 : 0];
    K.turn([x, 2.44, 0.2], [dent, 1, 0], [[0.055, 0], [0.142, 0.42, BRASS[4]], [0.142, y - 2.5, BRASS[k % 2 ? 4 : 3]], [0.155, y - 2.45, BRASS[5]], [0.1, y - 2.55, BRASS[0]]], { sides: 7, spin: 0.35, ...B });
    K.face([[x - 0.075, 2.92, 0.345], [x + 0.075, 2.92, 0.345], [x + 0.05, 3.1, 0.347], [x, 3.18, 0.35], [x - 0.05, 3.1, 0.347]], Z, 0x0c0c12, { stuff: SKIN.DARK });
    K.box(x - 0.085, 2.88, 0.32, x + 0.085, 2.91, 0.38, BRASS[5], { ...B, skip: 'a' });
  }
  for (const s of [-1, 1]) {
    K.turn([s * 2.46, 2.44, 0.2], 'y', [[0.12, 0], [0.08, 2.6, WOOD[3]], [0.15, 2.74, WOOD[4]], [0.06, 2.86, GOLD[3], SKIN.BRASS], [0, 3.3, GOLD[4], SKIN.BRASS]], { sides: 6, ...W });
    K.line(steps(5, (t) => [s * (2.44 - t * 2.3), 4.5 + Math.sin(t * 2.3) * 0.62, 0.38]), 0.05, WOOD[4], { sides: 5, ...W });
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ the Sunless Throne ------------------------------------------------------------ */

/** A step of jet with its corners off: `hw` to each side, its front at z1, from y0 up to y1; `next` is the step that stands on it. */
function step(K, [hw, z1], next, y0, y1, seed) {
  const way = (h, z, e = 0) => [[h + e, -3.6], [h + e, z - 1.1 + e * 0.4], [h - 1.1 + e * 0.4, z + e], [-h + 1.1 - e * 0.4, z + e], [-h - e, z - 1.1 + e * 0.4], [-h - e, -3.6]];
  const [P, Q] = [way(hw, z1), way(...next)];
  for (let k = 0; k < 5; k++) {
    const [a, b, c, d] = [P[k], P[k + 1], Q[k], Q[k + 1]];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.35));
    const out = unit([a[1] - b[1] || 1e-6, 0, b[0] - a[0]].map((v) => -v));
    const at = (p, q, t, e = 0) => [p[0] + (q[0] - p[0]) * t + out[0] * e, p[1] + (q[1] - p[1]) * t + out[2] * e];
    const lip = [[0, y0, 0], [0, y1 - 0.13, 0], [0.05, y1 - 0.1, 1], [0.06, y1 - 0.02, 2], [0.03, y1, 3]];
    for (let i = 0; i < n; i++) {
      K.next();
      const [t0, t1] = [i / n, (i + 1) / n];
      const tone = JET[1 + Math.floor(h1(i, seed, k) * 2.4)];
      for (let j = 1; j < lip.length; j++) {
        const [[e0, h0], [e1, h1y, s]] = [lip[j - 1], lip[j]];
        const [p, q, r, u] = [at(a, b, t0, e0), at(a, b, t1, e0), at(a, b, t1, e1), at(a, b, t0, e1)];
        K.face([[p[0], h0, p[1]], [q[0], h0, q[1]], [r[0], h1y, r[1]], [u[0], h1y, u[1]]], j === 1 ? out : go(out, UP, j === 2 ? -0.6 : j === 4 ? 3 : 0), s ? GOLD[[0, 2, 4, 3][s]] : tone, { stuff: s ? SKIN.BRASS : SKIN.MARBLE, rims: j === 1 ? [0, 1, 0, 1] : [0, 0, 0, 0] });
      }
      const [p, q, r, u] = [at(a, b, t0, 0.03), at(a, b, t1, 0.03), at(c, d, t1), at(c, d, t0)];
      K.face([[p[0], y1, p[1]], [q[0], y1, q[1]], [r[0], y1, r[1]], [u[0], y1, u[1]]], UP, JET[2 + Math.floor(h1(i, seed, k + 9) * 2)], { ...M, rims: [0, 1, 0, 1] });
      // A little sun let into every second riser.
      if ((i + k) % 2 === 0 && k === 2) { const m = at(a, b, (t0 + t1) / 2, 0.004); for (const [w, h] of [[0.09, 0.09]]) K.face([[m[0] - w * out[2], (y0 + y1) / 2 - 0.05, m[1] + w * out[0]], [m[0], (y0 + y1) / 2 - 0.05 - h, m[1]], [m[0] + w * out[2], (y0 + y1) / 2 - 0.05, m[1] - w * out[0]], [m[0], (y0 + y1) / 2 - 0.05 + h, m[1]]], out, GOLD[3], B); }
    }
  }
}
/**
 * The throne: five steps of jet, a seat between two mourners, and behind it the sun itself, black, the last of its
 * light leaking round the edge, hung in the ring of iron they took it out of the sky with. Looks along +z.
 */
export function buildThrone() {
  const [K, G] = trio(460);
  const flight = [[7.4, 5.4], [6.5, 4.5], [5.6, 3.6], [4.7, 2.7], [3.8, 1.8]];
  for (const [k, f] of flight.entries()) step(K, f, flight[k + 1] ?? [2.6, -0.4], k * 0.42, (k + 1) * 0.42, 460 + k);
  const top = 2.1;
  K.next();
  K.of(SKIN.MARBLE).face([[-2.6, top, -3.6], [2.6, top, -3.6], [2.6, top, -0.4], [-2.6, top, -0.4]], UP, JET[2]);
  K.of();
  // The carpet down them, dished where three hundred years of knees have been.
  const road = [[-0.2, top + 0.02]];
  for (let k = 4; k >= 0; k--) { const [z, y] = [flight[k][1], (k + 1) * 0.42]; road.push([z - 0.45, y + 0.012], [z + 0.07, y + 0.026], [z + 0.075, y - 0.1], [z + 0.03, y - 0.4]); }
  shell(K, 6, road.length - 1, (i, j) => [(i / 3 - 1) * 0.92 + Math.sin(j * 1.7) * 0.012, road[j][1] + (i % 6 && road[j][0] - Math.floor(road[j][0]) < 0.9 ? 0 : 0.004), road[j][0] + 0.004], null, { stuff: SKIN.CLOTH, smooth: 0.25, paint: (i, j) => (i === 0 || i === 6 ? VELVET[2] : VELVET[j % 4 === 1 ? 4 : 3]) });
  for (const s of [-1, 1]) for (let j = 0; j < road.length - 1; j++) { const [[z0, y0], [z1, y1]] = [road[j], road[j + 1]]; const n = unit([0, z1 - z0, y0 - y1]); K.face([[s * 0.86, y0, z0], [s * 0.76, y0, z0], [s * 0.76, y1, z1], [s * 0.86, y1, z1]].map((p) => go(go(p, n, 0.012), Z, 0.004)), n, GOLD[3], B); }
  // The seat: a chest of jet on four paws, a skull at the end of either arm.
  const T = { stuff: SKIN.MARBLE };
  K.box(-1.24, top + 0.2, -1.95, 1.24, 3.62, -0.08, JET[2], { ...T, skip: 'nfa' });
  dressed(K, -1.36, top + 0.14, -2.0, 1.36, top + 0.36, 0.04, JET[3], { b: 0.05, foot: true, ...T });
  for (const s of [-1, 1]) K.orb([s * 1.14, top + 0.1, -0.1], [0.2, 0.13, 0.24], GOLD[3], { rows: 4, sides: 7, ...B });
  for (const [y, c] of [[top + 0.4, GOLD[4]], [3.56, GOLD[4]]]) K.box(-1.3, y - 0.04, -0.1, 1.3, y + 0.05, -0.02, c, { ...B, skip: 'a' });
  for (const x of [-0.8, 0, 0.8]) { const P = gothic(0.3, 0.9, 0, 4, 1).map(([a, b]) => [x + a, top + 0.5 + b]); inlay(K, P, (a, b) => [a, b, -0.074], Z, VELVET[1]); K.line([...P, P[0]].map((p) => [...p, -0.07]), 0.03, GOLD[3], { sides: 4, ...B, ends: false }); }
  sun(K, (u, v, d) => [u, top + 0.86 + v, -0.07 + d], 0.24, GOLD[4], { deep: 0.03, sides: 12 });
  shell(K, 8, 8, (i, j) => { const [x, z] = [i / 4 - 1, j / 4 - 1]; const e = Math.max(Math.abs(x), Math.abs(z)); const pin = i % 2 === 1 && j % 2 === 1 && e < 0.9 ? 0.07 : 0; return [x * 1.08 * (1 - 0.04 * (1 - Math.abs(x * z))), 3.6 + 0.3 * (1 - e ** 5) - pin, -0.96 + z * 0.92]; }, null, { stuff: SKIN.CLOTH, smooth: 0.75, paint: (i, j) => VELVET[i % 2 && j % 2 ? 1 : i % 8 && j % 8 ? 3 : 2] });
  for (const s of [-1, 1]) {
    K.turn([s * 1.5, top, -0.02], 'y', [[0.3, 0], [0.3, 0.1, GOLD[3], SKIN.BRASS], [0.2, 0.22, JET[3]], [0.13, 0.5, JET[4]], [0.23, 0.8, JET[3]], [0.13, 1.1, JET[4]], [0.2, 1.4, JET[3]], [0.24, 1.5, GOLD[4], SKIN.BRASS], [0.22, 1.7, JET[3]]], { sides: 9, ...T });
    limb(K, [[s * 1.5, 3.98, -1.95], [s * 1.5, 4.02, -1.4], [s * 1.52, 4.08, -0.7], [s * 1.54, 4.02, -0.12], [s * 1.52, 3.84, 0.1]], (t) => 0.23 - Math.sin(t * Math.PI) * 0.05, JET[3], { sides: 8, ...T });
    limb(K, [[s * 1.5, 4.2, -1.85], [s * 1.52, 4.25, -1.0], [s * 1.53, 4.22, -0.3]], (t) => 0.12 + Math.sin(t * Math.PI) * 0.05, VELVET[3], { sides: 7, stuff: SKIN.CLOTH });
    deathHead(K, [s * 1.53, 4.1, 0.2], 0.33, s * 0.1, BONE[3], { jaw: true });
    // On the chest's side, a panel.
    K.in([s * 1.24, 0, -1.0], (s * Math.PI) / 2, () => framed(K, oblong(0.72, 0.48, 3.0), [[0, 0], [0.03, 0.05, GOLD[4]], [0.08, 0.0, GOLD[2]]]));
  }
  // The back of it, twice a man's height: a gilt lancet, velvet drawn into buttons, the sign over whoever sits there.
  const P = gothic(1.5, 7.4, top, 7, 4);
  const back = [0, 0, -1];
  K.next();
  K.of(SKIN.MARBLE).face(P.map((p) => [...p, -2.36]).reverse(), back, JET[2]);
  framed(K, (e) => offset(P, -e), [[0, -2.36], [0, -1.92, JET[3]], [0.05, -1.8, GOLD[4]], [0.12, -1.78, GOLD[5]], [0.18, -1.88, GOLD[2]], [0.24, -1.84, GOLD[4]], [0.29, -1.92, GOLD[2]]]);
  const inn = offset(P, -0.26);
  inlay(K, inn, (x, y) => [x, y, -1.95], Z, VELVET[1]);
  for (let j = 0; j < 9; j++) for (let i = -2; i <= 2; i++) {
    const [x, y] = [(i + (j % 2) * 0.5) * 0.5, 3.6 + j * 0.42];
    if (Math.abs(x) + 0.27 > gapeAt(1.22, 7.0, y + 0.3) || Math.hypot(x, y - 5.4) < 1.05) continue;
    for (const [q, c] of [[[0, 0.4], 3], [[0.24, 0], 2], [[0, -0.4], 1], [[-0.24, 0], 3]].map(([p, c], k, L) => [[p, L[(k + 1) % 4][0]], c])) K.face([[x, y, -1.86], [x + q[0][0], y + q[0][1], -1.93], [x + q[1][0], y + q[1][1], -1.93]], [q[0][0] + q[1][0], q[0][1] + q[1][1], 1.4], VELVET[c], { stuff: SKIN.CLOTH });
  }
  K.turn([0, 5.4, -1.94], 'z', [[0.98, 0], [0.96, 0.05, GOLD[3]], [0.9, 0.08, GOLD[4]], [0.86, 0.04, JET[1], SKIN.MARBLE], [0, 0.04, JET[1], SKIN.MARBLE]], { sides: 24, ...B });
  sun(K, (u, v, d) => [u, 5.4 + v, -1.9 + d], 0.74, GOLD[5], { deep: 0.07, sides: 20, core: 0x050508 });
  for (let k = 0; k < P.length; k++) if (P[k][1] > 5) { const [x, y] = P[k]; const o = unit([x, y - 4.6, 0]); K.turn([x, y, -2.08], o, [[0.1, -0.02], [0.13, 0.06, GOLD[4]], [0.05, 0.12, GOLD[3]], [0.07, 0.2, GOLD[5]], [0, Math.abs(x) < 0.01 ? 0.62 : 0.42, GOLD[4]]], { sides: 5, ...B }); }
  for (const s of [-1, 1]) {
    dressed(K, s * 3.4 - 0.98, top, -1.58, s * 3.4 + 0.98, top + 0.2, 0.38, JET[4], { b: 0.05, foot: false, ...T });
    mourner(K, [s * 3.4, top + 0.2, -0.6], 1.5, { yaw: s * -0.12 });
    // The posts that hold the ring up, each a sheaf of four shafts.
    for (let k = 0; k < 4; k++) { const a = k * (TAU / 4) + TAU / 8; K.rod([s * 2.5 + Math.cos(a) * 0.15, top + 0.3, -2.6 + Math.sin(a) * 0.15], [s * 2.5 + Math.cos(a) * 0.15, 8.3, -2.6 + Math.sin(a) * 0.15], 0.12, JET[2 + (k % 2)], { sides: 6, ends: '', ...T }); }
    for (const [y, r] of [[top, 0.42], [4.4, 0.33], [6.4, 0.33], [8.24, 0.36]]) K.turn([s * 2.5, y, -2.6], 'y', [[r - 0.08, 0], [r, 0.05, GOLD[3]], [r, 0.16, GOLD[4]], [r - 0.08, 0.24, GOLD[3]], [0.2, 0.25, JET[2]]], { sides: 10, ...B });
    limb(K, [[s * 2.5, 8.4, -2.6], [s * 2.62, 8.8, -2.64], [s * 3.1, 9.2, -2.68], [s * 3.62, 9.62, -2.7], [s * 3.92, 10.4, -2.7]], (t) => 0.26 - t * 0.06, IRON[3], { sides: 7, ...I });
    limb(K, [[s * 2.62, 8.62, -2.6], [s * 3.06, 8.54, -2.6], [s * 3.42, 8.8, -2.6], [s * 3.34, 9.12, -2.6], [s * 3.12, 9.08, -2.6]], (t) => 0.13 - t * 0.07, GOLD[3], { sides: 6, ...B });
  }
  // The ring: a band of iron riveted out of nine lengths, notched in gold for the hours, and its nine rays.
  const [SY, z] = [10.4, -2.7];
  const N = 54;
  const on = (r, a, d) => [Math.cos(a) * r, SY + Math.sin(a) * r, z + d];
  const band = [[3.68, -0.22], [4.12, -0.2], [4.16, 0.14], [4.02, 0.24], [3.76, 0.24], [3.66, 0.12], [3.68, -0.22]];
  shell(K, N, 6, (i, j) => { const a = (i / N) * TAU + Math.PI / 2; return on(band[j][0], a, band[j][1]); }, null, { ...I, wrap: true, smooth: 0.15, paint: (i, j) => (i % 6 === 3 ? IRON[1] : IRON[[2, 2, 4, 5, 4, 3, 2][j]]) });
  for (let k = 0; k < 36; k++) { const a = Math.PI / 2 + (k / 36) * TAU; const w = k % 4 ? 0.012 : 0.022; const l = k % 4 ? 0.07 : 0.11; K.face([on(3.89 - l, a - w, 0.252), on(3.89 - l, a + w, 0.252), on(3.89 + l, a + w, 0.252), on(3.89 + l, a - w, 0.252)], Z, GOLD[4], B); }
  for (let k = 0; k < 9; k++) {
    const a = Math.PI / 2 + (k / 9) * TAU;
    const p = (r, w, d) => { const q = on(r, a, d); return [q[0] - Math.sin(a) * w, q[1] + Math.cos(a) * w, q[2]]; };
    for (const s of [-1, 1]) {
      const out = [-Math.sin(a) * s, Math.cos(a) * s, 0.8];
      const c = s > 0 ? GOLD[4] : GOLD[2];
      K.next();
      K.of(SKIN.BRASS);
      K.face([p(4.1, s * 0.34, 0), p(4.1, 0, 0.3), p(4.8, 0, 0.24), p(4.8, s * 0.3, 0)], out, c, { rims: [1, 0, 0, 0] });
      K.face([p(4.8, s * 0.3, 0), p(4.8, 0, 0.24), p(5.62, 0, 0)], out, shade(c, 1.08));
      K.face([p(4.1, s * 0.34, 0), p(4.8, s * 0.3, 0), p(5.62, 0, 0), p(4.1, 0, -0.16)], [out[0], out[1], -0.8], GOLD[1]);
    }
    K.of();
    K.turn(on(3.92, a, 0.22), 'z', [[0.2, 0], [0.18, 0.08, GOLD[3]], [0.1, 0.14, GOLD[5]], [0, 0.15, GOLD[4]]], { sides: 8, ...B });
    // The pins it holds the sun by.
    if (k % 3 === 0) K.bar(on(3.7, a, 0), on(2.9, a, 0.04), 0.16, 0.16, IRON[3], { up: Z, to: [0.5, 0.5], ...I, skip: 'nf' });
  }
  // The sun: a crust of dead black, plate by plate, and past its edge what is left of the light.
  const D = 40;
  const wob = (i, k) => (noise3(Math.cos((i / D) * TAU) * 2.4, Math.sin((i / D) * TAU) * 2.4, k, 1241) - 0.5) * 0.5;
  const R = [2.62, 2.3, 1.7, 1.0, 0.4, 0];
  shell(K, D, 5, (i, j) => { const a = (i / D) * TAU; const r = R[j] + (j < 1 ? wob(i, 1) : j < 4 ? wob(i * (j > 1 ? 3 : 1), j) * 0.4 : 0); return on(r, a, 0.1 + 0.34 * Math.sqrt(Math.max(0, 1 - (r / 3.3) ** 2)) + (j && j < 5 ? (h1(i % D, 460, j) - 0.5) * 0.06 : 0)); }, null, { stuff: SKIN.STONE, wrap: true, side: -1, smooth: 0.1, paint: (i, j) => (h1((i % D) >> 1, 460, j + 9) > 0.6 ? 0x17141d : 0x0c0a11) });
  const glow = [[3.14, 0.02, 0xffe6a0], [3.02, 0.08, 0xffc864], [2.86, 0.11, 0xff8a2c], [2.7, 0.12, 0xc8301c], [2.52, 0.115, 0x4a0e10]];
  shell(G, D, 4, (i, j) => { const a = (i / D) * TAU; return on(glow[j][0] + (j === 0 ? h1(i % D, 460, 20) * 0.05 : j < 4 ? wob(i, 1) * 0.5 * (j / 3) : wob(i, 1)), a, glow[j][1]); }, null, { stuff: SKIN.BARE, wrap: true, side: -1, smooth: 0, paint: (i, j) => mix(glow[j][2], glow[Math.min(4, j + 1)][2], h1(i % D, 460, j + 30) * 0.4) });
  // Cracks that run in from the rim, and tongues of it that get out.
  for (let k = 0; k < 13; k++) {
    const a = (k / 13) * TAU + h1(k, 460, 40) * 0.3;
    const l = 0.5 + h1(k, 460, 41) * 1.0;
    const P2 = steps(4, (t) => { const r = 2.74 - t * l; const b = a + (h1(k, 460, 42 + Math.round(t * 4)) - 0.5) * 0.2 * t; return [Math.cos(b) * r, Math.sin(b) * r]; });
    stroke(G, P2, (t) => 0.075 * (1 - t) + 0.008, (x, y) => [x, SY + y, z + 0.135 + 0.34 * Math.sqrt(Math.max(0, 1 - ((x * x + y * y) / 10.9)))], Z, k % 3 ? 0xd83c1a : 0xff7a26, { stuff: SKIN.BARE });
    const b = a + 0.2;
    G.face([on(3.08, b - 0.05, 0.03), on(3.08, b + 0.05, 0.03), on(3.3 + h1(k, 460, 50) * 0.24, b + (h1(k, 460, 51) - 0.5) * 0.12, 0.03)], Z, k % 2 ? 0xffd070 : 0xffa040);
  }
  K.turn([0, SY, z], 'z', [[3.1, -0.1], [2.6, -0.3, 0x0e0c13], [0, -0.42, 0x0e0c13]], { sides: 20, stuff: SKIN.STONE });
  return pieces(K, G);
}

/** What holds the sun down: an iron stake as high as three men, its chain gone slack. */
export function buildStake(seed) {
  const [K] = trio(seed + 470);
  const rust = rusty(seed, IRON, 0.2);
  dressed(K, -0.7, 0, -0.7, 0.7, 0.36, 0.7, JET[2], { b: 0.06, foot: false, ...M });
  dressed(K, -0.5, 0.36, -0.5, 0.5, 0.6, 0.5, JET[3], { b: 0.06, foot: false, ...M });
  for (const s of [-1, 1]) for (const q of [-1, 1]) K.turn([s * 0.56, 0.36, q * 0.56], 'y', [[0.07, 0], [0.06, 0.05, GOLD[3]], [0, 0.09, GOLD[4]]], { sides: 6, ...B });
  // Four square, driven in, drawn to a head like a spear's.
  const P = (w, y) => [[-w, y, -w], [w, y, -w], [w, y, w], [-w, y, w]];
  const L = [P(0.25, 0.6), P(0.22, 1.7), P(0.2, 2.9), P(0.17, 4.1), P(0.23, 4.16), P(0.23, 4.3), P(0.13, 4.38), P(0.24, 4.54), P(0, 5.16)];
  K.next();
  for (let j = 1; j < L.length; j++) for (let k = 0; k < 4; k++) {
    const i = (k + 1) % 4;
    const m = lerp3(L[j - 1][k], L[j - 1][i], 0.5);
    K.of(SKIN.IRON, UP).face(j === L.length - 1 ? [L[j - 1][k], L[j - 1][i], L[j][0]] : [L[j - 1][k], L[j - 1][i], L[j][i], L[j][k]], go([m[0], 0, m[2]].map((v) => v * 4), UP, j === 5 ? 0 : (L[j - 1][0][0] - L[j][0][0]) * -4 * -1), rust(j * 0.11, k), { rims: [0, 1, 0, 1] });
  }
  K.of();
  for (const [y, w] of [[1.0, 0.27], [2.36, 0.24]]) { K.box(-w, y, -w, w, y + 0.16, w, GOLD[3], B); for (const s of [-1, 1]) K.turn([0, y + 0.08, s * w], [0, 0, s], [[0.05, 0], [0, 0.05, GOLD[5]]], { sides: 6, ...B }); }
  for (let k = 0; k < 3; k++) inlay(K, [[-0.05, 0], [0.05, 0], [0.02, 0.24], [0.06, 0.3], [0, 0.4], [-0.06, 0.3], [-0.02, 0.24]], (x, y) => [x, 1.36 + k * 0.5 + (k > 1 ? 0.2 : 0) + y * 0.8, 0.232 - k * 0.012], Z, GOLD[2], B);
  // The ring through it, and its chain down to where it was let go.
  K.turn([0, 3.36, 0.3], [0.3, 0, 1], [[0.22, -0.06], [0.33, -0.05, rust(0.1, 1)], [0.33, 0.05, rust(0.2, 2)], [0.22, 0.06, IRON[4]], [0.22, -0.06, IRON[2]]], { sides: 12, ...I });
  K.turn([0, 3.62, 0.17], 'z', [[0.13, 0], [0.12, 0.12, IRON[3]], [0.06, 0.2, IRON[4]], [0, 0.2, IRON[4]]], { sides: 7, ...I });
  const x = 0.2 + h1(1, seed) * 0.4;
  const C = [[0.0, 3.12, 0.34], [0.05, 2.1, 0.46], [x * 0.5, 1.0, 0.72], [x * 0.75, 0.16, 0.92], [x, 0.07, 1.42]];
  for (let k = 0; k < 4; k++) links(K, C[k], C[k + 1], 0.3, k % 2 ? IRON[3] : IRON[4]);
  K.turn([x + 0.06, 0.08, 1.54], [1, 0.3, 0.6], [[0.09, -0.05], [0.16, 0, IRON[4]], [0.09, 0.05, IRON[3]], [0.07, 0, IRON[2]], [0.09, -0.05, IRON[2]]], { sides: 9, ...I });
  mossy(K, [-0.6, 0.35, 0.2], [0.12, 0.3], seed, 0.05);
  return pieces(K);
}
