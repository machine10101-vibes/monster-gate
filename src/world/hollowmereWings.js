import { archRing } from './dwarfKit.js';
import { clip, curve, strand } from './drownedKit.js';
import { limb, shell } from './formKit.js';
import { anvil, bucket, wheel } from './furnish.js';
import {
  BONE, EMBER, MARBLE, SKIN, TAU, UP, Z,
  go, inlay, lerp3, mix, pieces, sawn, shade, steps, stroke, sub, trio, unit,
} from './castleKit.js';
import {
  BARK, BLOOD, GOLD, IRON, JET, LINEN, PALE, STONE, VELVET, WOOD,
  beam, dressed, gargoyle, gothic, h1, harness, helm, laid, mossy, pauldron, rusty, stain, sun, walled,
} from './hollowmereKit.js';

/** The wings of Castle Hollowmere: the Baths and the Parapet, the Ward and the Armory, the Infirmary and the Stitchery. */

const S = { stuff: SKIN.STONE };
const M = { stuff: SKIN.MARBLE };
const I = { stuff: SKIN.IRON };
const B = { stuff: SKIN.BRASS };
const W = { stuff: SKIN.WOOD };
const C = { stuff: SKIN.CLOTH };

/* ------------------------------------------------------------ the Baths and the Parapet ------------------------------------------------------------ */

/** A marble bath on lion's feet, drawn full. */
export function buildBath(seed) {
  const [K] = trio(seed + 480);
  const n = 22;
  const at = (i, r, y, f = 1) => { const a = (i / n) * TAU; return [Math.cos(a) * r[0] * f, y, Math.sin(a) * r[1] * f]; };
  const hull = [[[0.26, 0.7], 0.2], [[0.44, 0.94], 0.27], [[0.6, 1.1], 0.46], [[0.665, 1.17], 0.74], [[0.68, 1.19], 1.04]];
  // The sides of it, fluted; a rolled rim of gilt; and down inside as far as what it is full of.
  shell(K, n, 4, (i, j) => at(i, hull[j][0], hull[j][1], j > 0 && j < 4 ? 1 + (i % 2 ? 0.02 : -0.02) : 1), null, { ...M, wrap: true, smooth: 0.5, paint: (i, j) => MARBLE[i % 2 ? 4 : j < 2 ? 2 : 3] });
  const rim = [[[0.68, 1.19], 1.03], [[0.745, 1.255], 1.07], [[0.745, 1.255], 1.12], [[0.68, 1.19], 1.16], [[0.6, 1.11], 1.12]];
  shell(K, n, 4, (i, j) => at(i, ...rim[j]), null, { ...B, wrap: true, smooth: 0.6, paint: (i, j) => GOLD[[2, 3, 4, 5, 3][j]] });
  shell(K, n, 1, (i, j) => at(i, j ? [0.57, 1.07] : [0.6, 1.11], j ? 0.9 : 1.12), () => MARBLE[2], { ...M, wrap: true });
  shell(K, n, 3, (i, j) => { const f = 1 - j / 3; return at(i, [0.58, 1.08], 0.91 + (j === 1 ? 0.01 : j === 2 ? -0.006 : 0), f); }, null, { ...M, wrap: true, smooth: 0.6, paint: (i, j) => mix(VELVET[2], VELVET[4], h1(i % n, seed, j) * 0.6) });
  // A lion for each corner of it, and one paw apiece.
  for (const s of [-1, 1]) for (const q of [-1, 1]) {
    limb(K, [[s * 0.42, 0.5, q * 0.8], [s * 0.57, 0.36, q * 0.84], [s * 0.54, 0.18, q * 0.86], [s * 0.56, 0.08, q * 0.88]], (t) => [0.05, 0.12, 0.075, 0.09][Math.round(t * 3)], GOLD[3], { sides: 7, ...B });
    K.orb([s * 0.6, 0.06, q * 0.9], [0.13, 0.065, 0.11], GOLD[4], { rows: 4, sides: 7, ...B });
    for (let k = -1; k <= 1; k++) K.orb([s * 0.69, 0.045, q * 0.9 + k * 0.055], [0.05, 0.045, 0.034], GOLD[5], { rows: 3, sides: 5, ...B });
  }
  for (const q of [-1, 1]) sun(K, (u, v, d) => [u * q, 0.72 + v, q * (1.165 + d)], 0.16, GOLD[4], { deep: 0.03, sides: 12 });
  if (seed % 2) {
    // An arm over the side, at its ease.
    const skin = MARBLE[4];
    limb(K, [[0.44, 0.92, 0.36], [0.6, 1.16, 0.4], [0.74, 1.12, 0.43], [0.79, 0.92, 0.45], [0.785, 0.74, 0.46]], (t) => [0.066, 0.064, 0.058, 0.046, 0.034][Math.round(t * 4)], skin, { sides: 8, ...M, smooth: 0.9 });
    limb(K, [[0.785, 0.75, 0.46], [0.79, 0.68, 0.46], [0.785, 0.61, 0.46]], (t, a) => [0.034, 0.05, 0.036][Math.round(t * 2)] * (Math.abs(Math.cos(a)) > 0.6 ? 0.62 : 1), skin, { sides: 7, up: Z, ...M, smooth: 0.8 });
    for (let k = 0; k < 4; k++) { const z = 0.426 + k * 0.022; K.line([[0.785, 0.62, z], [0.79, 0.56 - (k % 3 ? 0.012 : 0), z + (k - 1.5) * 0.006], [0.775, 0.5 - (k % 3 ? 0.02 : 0), z + (k - 1.5) * 0.01]], (t) => 0.0125 - t * 0.005, k % 2 ? skin : shade(skin, 0.92), { sides: 4, ...M }); }
    K.line([[0.77, 0.69, 0.42], [0.76, 0.63, 0.4], [0.755, 0.59, 0.402]], 0.013, skin, { sides: 4, ...M });
    K.turn([0.788, 0.775, 0.46], 'y', [[0.044, 0], [0.05, 0.02, GOLD[4]], [0.044, 0.04, GOLD[3]]], { sides: 8, ...B });
  } else {
    // A towel hung on it, stained at the hem.
    shell(K, 6, 7, (i, j) => { const [x, y] = [[0.55, 0.98], [0.6, 1.14], [0.7, 1.2], [0.77, 1.12], [0.78, 0.92], [0.77, 0.74], [0.775, 0.62], [0.775, 0.55]][j]; return [x + (j > 3 ? (i % 2) * 0.025 : 0), y - (j === 7 ? (i % 3) * 0.02 : 0), -0.6 + i * 0.1]; }, null, { ...C, smooth: 0.6, side: -1, paint: (i, j) => (j > 5 && h1(i, seed, j) > 0.4 ? VELVET[3] : LINEN[i % 2 ? 5 : 3]) });
  }
  return pieces(K);
}

/** The spout over a bath: a lady's face with her mouth open. What pours is laid apart. Its back to -z. */
export function buildSpout() {
  const [K] = trio(490);
  // The marble it is let into, pointed, with a moulded edge; a wall of small tiles, red and gold.
  const O = gothic(1.3, 4.5, 0, 7, 3);
  const P = gothic(0.98, 3.98, 0.4, 7, 3);
  K.next();
  K.of(SKIN.MARBLE);
  for (let k = 0; k < O.length - 1; k++) {
    K.face([[...O[k], -0.3], [...O[k + 1], -0.3], [...O[k + 1], 0.26], [...O[k], 0.26]], [O[k][0] + O[k + 1][0], k > 2 && k < O.length - 4 ? 1.4 : 0, 0], MARBLE[3]);
    K.face([[...P[k], 0.3], [...P[k + 1], 0.3], [...O[k + 1], 0.26], [...O[k], 0.26]], Z, MARBLE[k % 2 ? 4 : 3], { rims: [0, 1, 0, 1] });
  }
  K.box(-1.3, 0, -0.3, 1.3, 0.4, 0.34, MARBLE[4], { ...M, skip: 'na' });
  archRing(K, P, 0.1, 0.2, 0.4, [GOLD[4], GOLD[3]], { stuff: SKIN.BRASS, gap: 0.004 });
  K.face(P.map((p) => [...p, 0.2]), Z, JET[1], M);
  const t = 0.327;
  for (let j = 0; j < 11; j++) { K.next(); for (let i = -3; i < 3; i++) {
    const [x, y] = [i * t, 0.42 + j * t];
    if (Math.hypot(x + t / 2, (y + t / 2 - 2.85) * 0.8) < 0.32) continue;
    const Q = clip([[x + 0.012, y + 0.012], [x + t - 0.012, y + 0.012], [x + t - 0.012, y + t - 0.012], [x + 0.012, y + t - 0.012]], P);
    if (!Q || Q.length < 3) continue;
    const r = h1(i + 3, j, 490);
    K.face(Q.map((p) => [...p, 0.215]), Z, (i + j) % 4 === 0 ? GOLD[r > 0.5 ? 4 : 3] : VELVET[1 + Math.floor(r * 2.8)], { ...M, rims: [0, 0, 0, 0] });
  } }
  // The face, larger than life: brow and nose, eyes hollow, lips drawn back round the mouth.
  const [cy, cz] = [2.92, 0.3];
  const dent = (x, y, a, b, r) => Math.exp(-(((x - a) / r) ** 2 + ((y - b) / r) ** 2));
  const rise = (x, y) => 0.13 * Math.exp(-((x / 0.055) ** 2)) * Math.max(0, Math.min(1, (0.16 - y) * 4)) * Math.max(0, Math.min(1, (y + 0.16) * 14)) + 0.05 * Math.exp(-(((y - 0.2) / 0.05) ** 2)) * Math.exp(-((x / 0.3) ** 2)) - 0.07 * (dent(x, y, 0.15, 0.1, 0.075) + dent(x, y, -0.15, 0.1, 0.075)) - 0.16 * dent(x, y, 0, -0.24, 0.1) + 0.035 * (dent(x, y, 0.21, -0.08, 0.1) + dent(x, y, -0.21, -0.08, 0.1)) + 0.05 * dent(x, y, 0, -0.44, 0.09);
  shell(K, 14, 12, (i, j) => {
    const [a, b] = [(i / 7 - 1) * 1.5, (j / 6 - 1) * 1.5];
    const y = Math.sin(b) * 0.5;
    const x = Math.sin(a) * Math.cos(b) * (y < -0.1 ? 0.37 + (y + 0.1) * 0.18 : 0.37);
    return [x, cy + y, cz + Math.cos(a) * Math.cos(b) * 0.36 + rise(x, y)];
  }, null, { ...M, side: -1, smooth: 0.85, paint: (i, j, p) => { const [x, y] = [p[0], p[1] - cy]; const lip = Math.hypot(x, y + 0.24); return lip < 0.09 ? 0x12060a : lip < 0.14 ? VELVET[2] : mix(MARBLE[4], MARBLE[1], Math.min(1, dent(x, y, 0.15, 0.1, 0.09) + dent(x, y, -0.15, 0.1, 0.09))); } });
  for (const s of [-1, 1]) {
    K.orb([s * 0.15, cy + 0.1, cz + 0.255], [0.055, 0.03, 0.04], BLOOD, { rows: 3, sides: 6, ...M });
    limb(K, [[s * 0.07, cy + 0.17, cz + 0.36], [s * 0.15, cy + 0.215, cz + 0.36], [s * 0.25, cy + 0.17, cz + 0.27]], (q) => 0.018 - Math.abs(q - 0.4) * 0.016, GOLD[2], { sides: 5, ...B });
    // Her hair, in ropes to either side.
    for (let k = 0; k < 3; k++) {
      const e = k * 0.1;
      limb(K, curve([[s * 0.02, cy + 0.48 + k * 0.025, cz + 0.12 - k * 0.03], [s * (0.26 + e * 0.6), cy + 0.4 + e * 0.4, cz + 0.14 - k * 0.03], [s * (0.42 + e), cy + 0.06, cz + 0.06 + (k % 2) * 0.05], [s * (0.4 + e * 1.3), cy - 0.36, cz + 0.08 - (k % 2) * 0.03], [s * (0.5 + e * 0.9), cy - 0.66 - (k % 2) * 0.14, cz + 0.08]], 2), (q) => 0.1 - q * 0.072, GOLD[k % 2 ? 3 : 4], { sides: 5, ...B, smooth: 0.7 });
    }
  }
  // A band about her brow with the sign on it, and what stands on the point of the stone.
  K.line(steps(8, (q) => { const a = (q - 0.5) * 2.5; return [Math.sin(a) * 0.37, cy + 0.34 + Math.cos(a) * 0.03, cz + 0.02 + Math.cos(a) * 0.3]; }), 0.03, GOLD[5], { sides: 5, ...B });
  sun(K, (u, v, d) => [u, cy + 0.4 + v, cz + 0.32 + d], 0.11, GOLD[5], { deep: 0.03, sides: 10, core: 0x7a1020 });
  K.turn([0, 4.42, 0], 'y', [[0.1, 0], [0.13, 0.06, GOLD[4]], [0.05, 0.12, GOLD[3]], [0.08, 0.2, GOLD[5]], [0, 0.36, GOLD[4]]], { sides: 6, ...B });
  for (const s of [-1, 1]) K.turn([s * 1.14, 0.4, 0.33], 'y', [[0.1, 0], [0.1, 0.07, GOLD[4]], [0.065, 0.12, MARBLE[4], SKIN.MARBLE], [0.065, 2.2, MARBLE[4], SKIN.MARBLE], [0.12, 2.3, GOLD[4]], [0, 2.41, GOLD[3]]], { sides: 6, ...B });
  return pieces(K);
}

/** Jars of oil and folded linen on a low shelf. */
export function buildUrns(seed) {
  const [K] = trio(seed + 500);
  dressed(K, -1.3, 0.28, -0.4, 1.3, 0.44, 0.4, MARBLE[4], { b: 0.04, foot: true, ...M });
  for (const s of [-1, 1]) sawn(K, [[-0.34, 0], [-0.2, 0.08], [-0.26, 0.28], [0.26, 0.28], [0.2, 0.08], [0.34, 0]], (a, b, d) => [s * 1.0 + d, b, a], -0.11, 0.11, MARBLE[3], { ...M, skip: (k) => k === 2 || k === 5 });
  for (let k = 0; k < 4; k++) {
    const x = -0.96 + k * 0.62;
    const s = 0.7 + h1(k, seed) * 0.5;
    if (k === 2) {
      // Three towels folded in three, one a little out of true.
      for (let i = 0; i < 3; i++) K.in([x, 0.44 + i * 0.14, 0], (h1(i, seed, 4) - 0.5) * 0.22, () => {
        // The fold is to the front, a red band woven in along it; at the ends you see it go over and under.
        const T = [[0.02, -0.25], [0.004, 0.17], [0.03, 0.24], [0.07, 0.262], [0.108, 0.24], [0.136, 0.17], [0.128, -0.25]];
        shell(K, 4, 6, (a, b) => [-0.26 + a * 0.13, T[b][0] + (a % 2 ? 0 : -0.004), T[b][1] + (a === 2 ? 0.006 : 0)], null, { ...C, side: -1, smooth: 0.8, paint: (a, b) => (b === 5 ? LINEN[4] : LINEN[5]) });
        K.face([[-0.255, 0.1375, 0.12], [0.255, 0.1375, 0.12], [0.255, 0.1385, 0.155], [-0.255, 0.1385, 0.155]], UP, VELVET[3], C);
        for (const q of [-1, 1]) { K.face(T.map(([y, z]) => [q * 0.255, y, z]), [q, 0, 0], LINEN[2], C); for (const y of [0.05, 0.088]) K.face([[q * 0.258, y, -0.24], [q * 0.258, y, 0.2], [q * 0.258, y + 0.01, 0.2], [q * 0.258, y + 0.01, -0.24]], [q, 0, 0], LINEN[0], C); }
      });
      continue;
    }
    const red = k % 2;
    const [body, band] = red ? [VELVET[3], GOLD[4]] : [GOLD[3], GOLD[5]];
    const skin = (c) => (c === body && red ? SKIN.CLAY : SKIN.BRASS);
    const at = [x, 0.44, 0];
    const e = s * 0.88;
    const R = [[0.1, 0], [0.12, 0.03, band], [0.085, 0.06, body], [0.22, 0.18, body], [0.262, 0.32, body], [0.265, 0.35, band], [0.255, 0.42, body], [0.17, 0.54, body], [0.1, 0.61, band], [0.095, 0.66, body], [0.15, 0.73, band], [0.12, 0.745, band]];
    K.turn(at, 'y', R.map(([r, y, c]) => (c ? [r * s, y * e, c, skin(c)] : [r * s, y * e])), { sides: 11 });
    // A lid with a knob, and two ears.
    K.turn([x, 0.44 + 0.735 * e, 0], 'y', [[0.125 * s, 0], [0.09 * s, 0.045 * e, band], [0.02 * s, 0.06 * e, body, skin(body)], [0.04 * s, 0.1 * e, band], [0, 0.13 * e, band]], { sides: 8, ...B });
    for (const q of [-1, 1]) K.line([[0.1, 0.63], [0.2, 0.68], [0.27, 0.6], [0.25, 0.45], [0.2, 0.46]].map(([a, b]) => [x + q * a * s, 0.44 + b * e, 0]), 0.018 * s, band, { sides: 4, ...B });
    if (red) for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; const o = [Math.cos(a), 0, Math.sin(a)]; const u = [-o[2], 0, o[0]]; const c = go([x, 0.44 + 0.25 * e, 0], o, 0.247 * s); inlay(K, [[0, -0.045], [0.03, 0], [0, 0.045], [-0.03, 0]], (p, q) => go(go(go(c, u, p * s), UP, q * e), o, q * 0.26 * s + 0.004), o, GOLD[4], B); }
  }
  return pieces(K);
}

/** A stretch of battlement, two teeth and the gap between them, something long and black sitting on one. */
export function buildBattlement(seed) {
  const [K, G] = trio(seed + 510);
  walled(K, -1.6, 0, -0.44, 1.6, 0.98, 0.44, seed, { row: 0.33, long: 0.72, damp: 0.7 });
  dressed(K, -1.64, 0.94, -0.5, 1.64, 1.06, 0.5, STONE[4], { b: 0.04 });
  for (const s of [-1, 1]) {
    walled(K, s * 1.06 - 0.52, 1.06, -0.42, s * 1.06 + 0.52, 1.98, 0.42, seed + 4 + s, { row: 0.31, long: 0.56 });
    // Its cap, sloped to throw the rain off.
    const [x0, x1] = [s * 1.06 - 0.62, s * 1.06 + 0.62];
    dressed(K, x0, 1.96, -0.54, x1, 2.05, 0.54, STONE[4], { b: 0.03 });
    K.hexa([[x0 + 0.03, 2.05, -0.5], [x1 - 0.03, 2.05, -0.5], [x1 - 0.03, 2.05, 0.5], [x0 + 0.03, 2.05, 0.5], [x0 + 0.2, 2.17, -0.3], [x1 - 0.2, 2.17, -0.3], [x1 - 0.2, 2.17, 0.3], [x0 + 0.2, 2.17, 0.3]], STONE[3], { ...S, skip: 'n' });
    mossy(K, [s * 0.76, 2.1, 0.2], [0.24, 0.16], seed * 3 + s, 0.09);
    // An arrow slit in either face of it.
    for (const q of [-1, 1]) { inlay(K, [[-0.05, 1.2], [0.05, 1.2], [0.05, 1.78], [0, 1.86], [-0.05, 1.78]], (x, y) => [s * 1.06 + x, y, q * 0.458], [0, 0, q], 0x08090c, { stuff: SKIN.DARK }); inlay(K, [[-0.13, 1.46], [0.13, 1.46], [0.13, 1.54], [-0.13, 1.54]], (x, y) => [s * 1.06 + x, y, q * 0.459], [0, 0, q], 0x08090c, { stuff: SKIN.DARK }); }
  }
  for (let k = 0; k < 4; k++) mossy(K, [-1.3 + k * 0.85, 0, (k % 2 ? -1 : 1) * 0.5], [0.3, 0.12], seed * 5 + k, 0.16);
  if (seed % 2) gargoyle(K, G, [1.06, 2.14, -0.04], 0.12, 1.02, undefined, seed);
  return pieces(K, G);
}

/** A great crossbow on a stand, strung and never loosed. Points along +z. */
export function buildBallista() {
  const [K] = trio(521);
  // The stand: four legs let into a post, tied near the floor.
  for (const s of [-1, 1]) for (const q of [-1, 1]) {
    beam(K, [s * 0.72, 0, q * 0.7], [s * 0.07, 1.2, q * 0.07], 0.17, 0.17, { up: [s, 0, 0], skip: 'n' });
    K.box(s * 0.72 - 0.1, 0, q * 0.7 - 0.1, s * 0.72 + 0.1, 0.07, q * 0.7 + 0.1, IRON[2], { ...I, skip: 'n' });
  }
  for (const s of [-1, 1]) { beam(K, [s * 0.52, 0.36, -0.52], [s * 0.52, 0.36, 0.52], 0.1, 0.1); beam(K, [-0.52, 0.42, s * 0.52], [0.52, 0.42, s * 0.52], 0.1, 0.1); }
  K.turn([0, 0.98, 0], 'y', [[0.16, 0], [0.2, 0.06, IRON[3]], [0.2, 0.3, IRON[2]], [0.26, 0.36, IRON[4]], [0.26, 0.41, IRON[3]]], { sides: 10, ...I });
  // The stock, grooved for the bolt, bound with iron; its butt carved to a wolf's.
  for (const s of [-1, 1]) K.box(s > 0 ? 0.035 : -0.18, 1.4, -1.3, s > 0 ? 0.18 : -0.035, 1.64, 1.46, WOOD[s > 0 ? 4 : 3], { stuff: SKIN.WOOD, grain: Z });
  K.box(-0.04, 1.4, -1.3, 0.04, 1.57, 1.46, WOOD[1], { ...W, skip: 'bd' });
  for (const z of [-0.94, -0.2, 0.5, 1.22]) K.box(-0.2, 1.38, z - 0.05, 0.2, 1.62, z + 0.05, IRON[z > 1 ? 4 : 3], I);
  K.turn([0, 1.52, 1.44], 'z', [[0.22, 0], [0.24, 0.05, IRON[4]], [0.15, 0.12, IRON[3]], [0.12, 0.12, IRON[1]]], { sides: 9, ...I });
  // The bow: two arms of iron let into a block, each drawn back to its horn; the cord to the nut.
  dressed(K, -0.3, 1.42, 0.84, 0.3, 1.8, 1.12, IRON[2], { b: 0.05, foot: true, ...I });
  sun(K, (u, v, d) => [u, 1.61 + v, 1.12 + d], 0.13, GOLD[4], { deep: 0.02, sides: 10 });
  const rust = rusty(5, IRON, 0.2);
  for (const s of [-1, 1]) {
    const L = curve([[s * 0.2, 1.64, 1.0], [s * 0.6, 1.64, 0.99], [s * 1.0, 1.64, 0.84], [s * 1.34, 1.64, 0.6], [s * 1.52, 1.64, 0.36], [s * 1.6, 1.64, 0.4]], 2);
    for (let k = 0; k < L.length - 1; k++) { const w = 0.27 - (k / L.length) * 0.17; K.bar(L[k], L[k + 1], 0.07, w, rust(k * 0.11, s + 1), { up: UP, ...I, skip: 'nf', to: [1, (w - 0.018) / w] }); }
    K.box(s * 0.44 - 0.05, 1.49, 0.93, s * 0.44 + 0.05, 1.79, 1.06, GOLD[3], B);
    K.turn([s * 1.55, 1.54, 0.38], 'y', [[0.05, 0], [0.06, 0.04, PALE[4]], [0.06, 0.16, PALE[3]], [0.05, 0.2, PALE[4]]], { sides: 6, stuff: SKIN.ROPE });
    K.line([[s * 1.55, 1.64, 0.36], [s * 0.8, 1.655, -0.17], [s * 0.06, 1.67, -0.68]], 0.026, (t, j) => PALE[j % 2 ? 4 : 3], { sides: 5, stuff: SKIN.ROPE, ends: false });
  }
  K.turn([-0.09, 1.66, -0.7], [1, 0, 0], [[0, 0], [0.075, 0.0, BONE[3]], [0.075, 0.18, BONE[4]], [0, 0.18, BONE[3]]], { sides: 7, stuff: SKIN.BONE });
  // The bolt lying in it, as long as a man, a head on it for something with a hide.
  K.rod([0, 1.69, -0.66], [0, 1.69, 1.52], 0.034, PALE[3], { sides: 6, ends: '', ...W });
  for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) K.face([[a * 0.035, 1.69 + b * 0.035, 1.48], [(a - b) * 0.05 + a * 0.05, 1.69 + (b + a) * 0.05 + b * 0.05, 1.62], [0, 1.69, 2.02], [(a + b) * 0.05 + a * 0.05, 1.69 + (b - a) * 0.05 + b * 0.05, 1.62]], [a, b, 0.4], a ? IRON[4] : IRON[5], I);
  for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + (k * TAU) / 3; const o = [Math.cos(a), Math.sin(a), 0]; for (const q of [-1, 1]) K.face([[0, 0.03, -0.6], [0, 0.14, -0.54], [0, 0.14, -0.3], [0, 0.03, -0.14]].map(([, r, z]) => [o[0] * r, 1.69 + o[1] * r, z]), [-o[1] * q, o[0] * q, 0], VELVET[q > 0 ? 3 : 2], { stuff: SKIN.LEAF }); }
  // The winch it is drawn with, and its rope.
  K.rod([-0.34, 1.42, -1.1], [0.34, 1.42, -1.1], 0.055, WOOD[4], { sides: 7, ...W });
  for (const s of [-1, 1]) K.in([s * 0.3, 1.42, -1.1], 0, () => wheel(K, { r: 0.3, wide: 0.05, spokes: 6, wood: WOOD[3], tyre: IRON[3], axis: 'x' }));
  K.line([[0, 1.5, -1.08], [0, 1.66, -0.9], [0, 1.68, -0.76]], 0.026, PALE[3], { sides: 5, stuff: SKIN.ROPE });
  return pieces(K);
}

/* ------------------------------------------------------------ the Ward and the Armory ------------------------------------------------------------ */

/** Swords, spears and axes stood in a rack, more rust than edge. Its back to -z. */
export function buildWeaponRack(seed) {
  const [K] = trio(seed + 530);
  const steel = (k) => (h1(k, seed, 20) > 0.45 ? 0x6a3c28 : IRON[4]);
  for (const s of [-1, 1]) {
    beam(K, [s * 1.46, 0.16, 0], [s * 1.46, 2.2, 0], 0.18, 0.26, { up: Z, skip: 'n' });
    K.turn([s * 1.46, 2.19, 0], 'y', [[0.08, 0], [0.12, 0.06, WOOD[4]], [0, 0.2, WOOD[3]]], { sides: 6, ...W });
    beam(K, [s * 1.46, 0.06, -0.17], [s * 1.46, 0.06, 0.44], 0.24, 0.12);
  }
  beam(K, [-1.6, 0.14, 0.18], [1.6, 0.14, 0.18], 0.14, 0.24);
  for (const y of [0.74, 1.7]) {
    beam(K, [-1.4, y, 0], [1.4, y, 0], 0.15, 0.2);
    // A peg either side of what stands there.
    for (let k = 0; k < 8; k++) K.rod([-1.4 + k * 0.4, y, 0.09], [-1.4 + k * 0.4, y + 0.02, 0.27], 0.02, WOOD[4], { sides: 5, ends: 'b', ...W });
  }
  for (let k = 0; k < 7; k++) {
    const x = -1.2 + k * 0.4;
    const kind = Math.floor(h1(k, seed) * 4);
    const c = steel(k);
    if (kind === 0) {
      K.rod([x, 0.2, 0.18], [x, 2.62, 0.12], 0.034, WOOD[4], { sides: 6, ends: '', ...W });
      K.turn([x, 2.5, 0.123], [0, 1, -0.02], [[0.05, 0], [0.05, 0.12, c], [0.036, 0.16, shade(c, 0.8)]], { sides: 6, ...I });
      for (const s of [-1, 1]) for (const q of [-1, 1]) K.face([[x, 2.64, 0.12 + q * 0.02], [x + s * 0.09, 2.8, 0.118], [x, 3.12, 0.11]], [s * 0.4, 0, q], s > 0 ? shade(c, 1.15) : c, { ...I, rims: [0, 1, 0] });
      K.turn([x, 2.4, 0.125], 'y', [[0.034, 0], [0.09, 0.03, VELVET[3]], [0.04, 0.11, VELVET[2]]], { sides: 6, ...C });
    } else if (kind === 1) {
      K.rod([x, 0.2, 0.2], [x, 2.16, 0.13], 0.04, WOOD[4], { sides: 6, ends: 'b', ...W });
      const A = [[-0.05, 1.86], [0.06, 1.84], [0.2, 1.68], [0.34, 1.72], [0.38, 1.94], [0.34, 2.16], [0.2, 2.2], [0.06, 2.04], [-0.05, 2.02]];
      const mid = (p) => [x + p[0], p[1], 0.13];
      for (const q of [-1, 1]) { K.next(); K.face(A.slice(0, 3).concat(A.slice(6)).map((p) => go(mid(p), Z, q * (p[0] > 0.1 ? 0.014 : 0.045))), [0, 0, q], shade(c, 0.9), I); K.face(A.slice(2, 7).map((p, i) => go(mid(p), Z, i === 0 || i === 4 ? q * 0.014 : 0)), [0, 0, q], shade(c, 1.2), I); }
      K.turn([x - 0.05, 1.94, 0.13], [-1, 0, 0], [[0.045, 0], [0, 0.18, c]], { sides: 4, ...I });
    } else if (kind === 2) {
      // A sword on its point, the hilt up.
      for (const q of [-1, 1]) for (const s of [-1, 1]) K.face([[x, 0.2, 0.16], [x + s * 0.06, 0.38, 0.16], [x + s * 0.07, 1.98, 0.16], [x, 1.98, 0.16 + q * 0.026]], [s * 0.4, 0, q], s > 0 ? shade(c, 1.12) : c, { ...I, rims: [0, 1, 0, 0] });
      K.hexa([[-0.22, 1.98, 0.13], [0.22, 1.98, 0.13], [0.22, 1.98, 0.19], [-0.22, 1.98, 0.19], [-0.2, 2.05, 0.13], [0.2, 2.05, 0.13], [0.2, 2.05, 0.19], [-0.2, 2.05, 0.19]].map(([a, b, d]) => [x + a, b, d]), GOLD[3], B);
      K.rod([x, 2.05, 0.16], [x, 2.36, 0.16], 0.036, WOOD[2], { sides: 6, ends: '', stuff: SKIN.LEATHER });
      K.orb([x, 2.42, 0.16], 0.07, GOLD[4], { rows: 4, sides: 7, ...B });
    }
  }
  return pieces(K);
}

/** A suit of the Duke's guard on its stand, and nobody in it, probably. */
export function buildArmorStand(seed) {
  const [K] = trio(seed + 540);
  const P = IRON;
  for (const [a, b] of [[[-0.5, 0.06, -0.38], [0.5, 0.06, 0.38]], [[-0.5, 0.06, 0.38], [0.5, 0.06, -0.38]]]) beam(K, a, b, 0.13, 0.12);
  K.turn([0, 0.1, 0], 'y', [[0.11, 0], [0.1, 0.08, WOOD[4]], [0.055, 0.14, WOOD[3]], [0.05, 0.95, WOOD[3]]], { sides: 7, ...W });
  // Mail to the thigh under it, in rows, its hem ragged.
  const n = 16;
  for (const out of [0, 1]) shell(K, n, out ? 5 : 1, (i, j) => { const t = out ? j / 5 : j; const a = (i / n) * TAU; const r = 0.4 - t * 0.12 + Math.sin(a * 4 + seed) * 0.018 * (1 - t) - (out ? 0 : 0.012); return [Math.cos(a) * r, 0.78 + (t ? 0 : (i % 2) * 0.05) + t * 0.5, Math.sin(a) * r * 0.82]; }, null, { ...I, wrap: true, side: out ? 1 : -1, smooth: 0.4, paint: (i, j) => (out ? IRON[(i + j) % 2 ? 2 : 3] : IRON[1]) });
  harness(K, [0, 1.3, 0.01], P, { belt: WOOD[2] });
  sun(K, (u, v, d) => [u, 1.72 + v, 0.315 + d - Math.abs(u) * 0.55 - Math.abs(v) * 0.12], 0.17, GOLD[4], { deep: 0.015, sides: 12 });
  // Sleeves hung from the shoulders, gauntlets at the ends of them.
  for (const s of [-1, 1]) {
    pauldron(K, [s * 0.4, 1.84, 0], s, P);
    limb(K, [[s * 0.42, 1.8, 0], [s * 0.5, 1.56, 0.02], [s * 0.53, 1.36, 0.05], [s * 0.53, 1.18, 0.1], [s * 0.5, 1.0, 0.15]], (t) => [0.1, 0.105, 0.08, 0.1, 0.075][Math.round(t * 4)], (t, q, m, i) => P[i % 2 ? 4 : 3], { sides: 8, ...I, smooth: 0.4 });
    K.orb([s * 0.535, 1.37, 0.04], 0.105, P[5], { rows: 4, sides: 7, ...I });
    K.turn([s * 0.505, 1.04, 0.14], [s * -0.06, -1, 0.16], [[0.085, -0.02], [0.115, 0.0, P[4]], [0.07, 0.1, P[3]], [0.075, 0.18, P[4]], [0.055, 0.25, P[3]], [0, 0.27, P[2]]], { sides: 7, ...I });
  }
  helm(K, [0, 2.0, 0.02], P);
  // The plume.
  for (let k = 0; k < 6; k++) { const e = (k - 2.5) * 0.045; strand(K, [[e * 0.4, 2.5, -0.08], [e, 2.68, -0.2 - (k % 2) * 0.03], [e * 1.6, 2.6, -0.38], [e * 2, 2.32, -0.44 - (k % 3) * 0.02]], 0.12, VELVET[k % 2 ? 4 : 3], [e * 3, 0.6, -0.5]); }
  if (seed % 2) {
    // His shield stood against his knees.
    K.in([0.1, 0.93, 0.44], { pitch: -0.08 }, () => {
      const E = [[-0.42, 0.56], [-0.42, 0.02], [-0.3, -0.32], [0, -0.6], [0.3, -0.32], [0.42, 0.02], [0.42, 0.56], [0, 0.62]];
      const bow = (x) => 0.09 * (1 - (x / 0.42) ** 2);
      for (const q of [1, -1]) for (let k = 0; k < E.length; k++) { const [a, b] = [E[k], E[(k + 1) % E.length]]; K.face([[0, 0.02, bow(0) + q * 0.018], [...a, bow(a[0]) + q * 0.018], [...b, bow(b[0]) + q * 0.018]], [(a[0] + b[0]) * 0.3, 0, q], q > 0 ? VELVET[k % 2 ? 2 : 3] : WOOD[2], W); }
      K.line([...E, E[0]].map(([x, y]) => [x, y, bow(x)]), 0.03, IRON[4], { sides: 4, ...I, ends: false });
      sun(K, (u, v, d) => [u, 0.08 + v, bow(u) + 0.02 + d], 0.27, GOLD[4], { deep: 0.025, sides: 16, core: 0x08070a });
    });
  }
  return pieces(K);
}

/** An anvil on its stump, a cold forge behind it. Its back to -z. */
export function buildForge() {
  const [K, G] = trio(550);
  walled(K, -1.8, 0, -1, 1.8, 1.06, 0.6, 550, { sides: 'xXZ', row: 0.35, long: 0.8 });
  // The hearth's kerb, and the coals in it, some of them not out.
  for (const [a, b] of [[[-1.86, -1], [-1.38, 0.68]], [[1.38, -1], [1.86, 0.68]], [[-1.38, 0.38], [1.38, 0.68]]]) dressed(K, a[0], 1.04, a[1], b[0], 1.24, b[1], STONE[4], { b: 0.04 });
  K.box(-1.38, 0.96, -0.62, 1.38, 1.24, -0.58, 0x15131a, { ...S, skip: 'nfabd' });
  K.of(SKIN.EARTH).mound(0, -0.1, [1.36, 0.47], 0.16, [0x2a2830, 0x1c1a20, 0x3a363e], { seed: 5, rings: 3, sides: 14, y: 1.0, rough: 0.6, hem: 0.02 });
  K.of();
  for (let k = 0; k < 24; k++) {
    const a = k * 2.4;
    const q = Math.sqrt((k + 0.5) / 24);
    const p = [Math.cos(a) * q * 1.12, 1.07 + (1 - q) * 0.12, -0.1 + Math.sin(a) * q * 0.36];
    const hot = h1(k, 550) > 0.62;
    (hot ? G : K).chunk(p, 0.055 + h1(k, 550, 1) * 0.04, hot ? (k % 2 ? 0xd8401c : 0x8c2014) : JET[1 + (k % 3)], { n: 6, seed: k, stuff: hot ? SKIN.BARE : SKIN.STONE });
  }
  // The hood on its two piers, drawn in to the flue, black with smoke at its lip.
  for (const s of [-1, 1]) walled(K, s * 1.6 - 0.18, 1.24, -0.9, s * 1.6 + 0.18, 2.4, -0.5, 552 + s, { sides: 'xXZ', row: 0.38, long: 0.7 });
  K.face([[-1.42, 1.24, -0.86], [1.42, 1.24, -0.86], [1.42, 2.4, -0.86], [-1.42, 2.4, -0.86]], Z, 0x1a1820, S);
  const [a0, z0, a1, z1] = [1.7, 0.4, 0.78, 0.17];
  dressed(K, -a0 - 0.06, 2.34, -1, a0 + 0.06, 2.48, z0 + 0.06, STONE[2], { b: 0.04 });
  laid(K, [-a0, 2.48, z0], [a0, 2.48, z0], [a1, 4.14, z1], [-a1, 4.14, z1], 554, { row: 0.36, long: 0.7 });
  for (const s of [-1, 1]) laid(K, ...[[a0, 2.48, s > 0 ? z0 : -1], [a0, 2.48, s > 0 ? -1 : z0], [a1, 4.14, s > 0 ? -1 : z1], [a1, 4.14, s > 0 ? z1 : -1]].map(([x, y, z]) => [s * x, y, z]), 555 + s, { row: 0.36, long: 0.7 });
  dressed(K, -a1 - 0.1, 4.12, -1, a1 + 0.1, 4.32, z1 + 0.1, STONE[4], { b: 0.05 });
  // What hangs on the hood's edge: tongs, a rasp, a hammer.
  K.rod([-1.4, 2.28, 0.5], [1.4, 2.28, 0.5], 0.025, IRON[3], { sides: 5, ...I });
  for (const s of [-1, 1]) K.line([[-0.7 + s * 0.07, 1.62, 0.5], [-0.7 - s * 0.05, 2.06, 0.5], [-0.7 + s * 0.04, 2.18, 0.5], [-0.7 + s * 0.02, 2.3, 0.51]], 0.018, IRON[4], { sides: 4, ...I });
  K.hexa([[0.6, 1.66, 0.49], [0.65, 1.66, 0.49], [0.65, 1.66, 0.51], [0.6, 1.66, 0.51], [0.58, 2.26, 0.485], [0.67, 2.26, 0.485], [0.67, 2.26, 0.515], [0.58, 2.26, 0.515]], IRON[4], I);
  // The stump, and the anvil spiked to it.
  const n = 12;
  shell(K, n, 3, (i, j) => { const a = (i / n) * TAU; const r = [0.42, 0.37, 0.35, 0][j] * (j < 3 ? 1 + 0.05 * Math.sin(a * 5) : 1); return [0.2 + Math.cos(a) * r, [0, 0.12, 0.54, 0.54][j], 1.5 + Math.sin(a) * r]; }, null, { stuff: SKIN.ROUGH, wrap: true, smooth: 0.3, paint: (i, j) => (j === 3 ? PALE[3] : BARK[1 + ((i + j) % 3)]) });
  K.turn([0.2, 0.34, 1.5], 'y', [[0.355, 0], [0.385, 0.01, IRON[3]], [0.385, 0.08, IRON[3]], [0.35, 0.09, IRON[2]]], { sides: 12, ...I });
  K.in([0.12, 0.54, 1.5], 0, () => anvil(K, { w: 1.12, h: 0.52, metal: IRON[3], face: IRON[5] }));
  // A hammer left on it, a bucket gone dry.
  K.rod([-0.06, 1.12, 1.52], [-0.58, 1.16, 1.72], 0.03, PALE[3], { sides: 6, ...W });
  K.in([-0.04, 1.13, 1.51], { yaw: 0.36 }, () => { K.box(-0.075, -0.07, -0.16, 0.075, 0.08, 0.16, IRON[4], I); K.box(-0.09, -0.08, 0.1, 0.09, 0.09, 0.19, IRON[5], I); });
  K.in([-1.1, 0, 1.3], 0.4, () => bucket(K, { r: 0.27, h: 0.4, wood: WOOD[4] }));
  K.of();
  return pieces(K, G);
}

/* ------------------------------------------------------------ the Infirmary ------------------------------------------------------------ */

/** A sickbed with its straps, the sheet turned back or not. Its head to -z. */
export function buildSickbed(seed) {
  const [K] = trio(seed + 560);
  const taken = seed % 2;
  const rust = rusty(seed, IRON, 0.2);
  for (const s of [-1, 1]) {
    for (const [z, h] of [[-1.1, 1.32], [1.1, 0.94]]) K.turn([s * 0.56, 0, z], 'y', [[0.045, 0], [0.045, 0.05, IRON[4]], [0.028, 0.08, rust(0.1, s + 1)], [0.028, h - 0.02, rust(0.4, s + 2)], [0.055, h, IRON[4]], [0.05, h + 0.05, IRON[4]], [0, h + 0.075, IRON[5]]], { sides: 6, ...I });
    K.bar([s * 0.56, 0.48, -1.1], [s * 0.56, 0.48, 1.1], 0.045, 0.08, rust(0.5, s), { ...I, skip: 'nf' });
  }
  // The head of it a bow with bars, the foot a rail.
  K.line(steps(8, (t) => [-0.56 + t * 1.12, 1.1 + Math.sin(t * Math.PI) * 0.26, -1.1]), 0.028, rust(0.3, 1), { sides: 5, ...I, ends: false });
  for (let k = 1; k < 6; k++) { const x = -0.56 + (k * 1.12) / 6; K.rod([x, 0.5, -1.1], [x, 1.1 + Math.sin((k / 6) * Math.PI) * 0.26, -1.1], 0.016, rust(0.7, k), { sides: 4, ends: '', ...I }); }
  for (const y of [0.52, 0.86]) K.bar([-0.56, y, 1.1], [0.56, y, 1.1], 0.035, 0.035, rust(0.2, 3), { ...I, skip: 'nf' });
  // The mattress in its ticking, sagged, and a bolster with the print of a head.
  const M2 = (i, j) => { const [x, z] = [i / 4 - 1, j / 5 - 1]; const e = Math.max(Math.abs(x), Math.abs(z)); return [x * 0.53, 0.52 + 0.24 * (1 - e ** 6) - 0.03 * (1 - x * x) * (1 - z * z), z * 1.06]; };
  shell(K, 8, 10, M2, null, { ...C, smooth: 0.7, paint: (i) => LINEN[i % 2 ? 3 : 2] });
  shell(K, 8, 6, (i, j) => { const [x, z] = [i / 4 - 1, j / 3 - 1]; const e = Math.max(Math.abs(x), Math.abs(z)); return [x * 0.37 * (1 - 0.08 * (1 - Math.abs(x * z))), 0.7 + 0.2 * (1 - Math.abs(e) ** 3) - 0.07 * Math.exp(-(x * x + z * z) * 5), -0.8 + z * 0.23]; }, null, { ...C, smooth: 0.8, paint: (i, j) => LINEN[i % 8 && j % 6 ? 4 : 2] });
  const linen = (i, j) => (h1(i, seed, j + 30) > 0.93 ? 0x8a4a42 : LINEN[(i + j) % 3 ? 4 : 3]);
  // How high the bedclothes are at (x, z), for the straps to lie on.
  let lies = (x, z) => 0.76 - 0.24 * (x / 0.53) ** 6 - 0.03 * (1 - (x / 0.53) ** 2) * (1 - (z / 1.06) ** 2);
  if (taken) {
    // Whoever has it lies with the sheet drawn right up.
    const body = [[-1.0, 0.0, 0.02], [-0.92, 0.2, 0.26], [-0.72, 0.21, 0.36], [-0.54, 0.16, 0.24], [-0.34, 0.36, 0.3], [0.0, 0.34, 0.32], [0.3, 0.3, 0.25], [0.62, 0.24, 0.23], [0.84, 0.22, 0.34], [0.94, 0.2, 0.32], [1.04, 0.24, 0.0]];
    const at = (t) => { const k = Math.min(body.length - 2, Math.floor(t * (body.length - 1))); return lerp3(body[k], body[k + 1], t * (body.length - 1) - k); };
    lies = (x, z) => {
      const k = Math.max(0, body.findIndex((b) => b[0] > z) - 1);
      const [, r, h] = lerp3(body[k], body[k + 1], (z - body[k][0]) / (body[k + 1][0] - body[k][0]));
      const f = Math.abs(x) / (Math.max(r, 0.12) * 1.25);
      const knee = Math.max(r, 0.12) * 0.75;
      return 0.72 + h * (f < 0.6 ? Math.cos(f * 1.3 * Math.PI * 0.5) : 0.34 * (1 - Math.min(1, (Math.abs(x) - knee) / (0.5 - knee))));
    };
    shell(K, 10, 14, (i, j) => { const [z, r, h] = at(j / 14); const x = i / 5 - 1; const w = Math.max(r, 0.12) * 1.0; const f = Math.abs(x); return [x * (f > 0.75 ? 0.5 : w * 1.25) + 0, f > 0.95 ? 0.62 : 0.72 + h * Math.cos(Math.min(1, f * 1.3) * Math.PI * 0.5) + (j % 3 && f > 0.3 ? 0.014 : 0), z]; }, null, { ...C, smooth: 0.65, paint: (i, j) => (h1(i, seed, j + 50) > 0.92 ? 0x7a3430 : LINEN[(i + j) % 3 ? 5 : 4]) });
  } else {
    // The sheet turned back in a hurry.
    shell(K, 8, 5, (i, j) => { const x = i / 4 - 1; const z = [0.28, 0.2, 0.36, 0.7, 1.02, 1.1][j] + (j < 2 ? x * 0.14 : 0); return [x * 0.56, (Math.abs(x) > 0.9 ? 0.6 : 0.775) + [0.0, 0.06, 0.055, 0.02, 0.01, -0.16][j] + (i % 2) * 0.012, z]; }, null, { ...C, smooth: 0.6, paint: (i, j) => linen(i, j) });
    stain(K, (a, b) => [a + 0.06, 0.756, b - 0.2], UP, 0.2, 0x7a3430, seed, { squash: 1.3 });
  }
  // The straps, buckled down or hanging.
  for (const [k, z] of [-0.3, 0.4].entries()) {
    const over = [-0.5, -0.38, -0.26, -0.13, 0, 0.13, 0.26, 0.38, 0.5].map((x) => [x, lies(x, z) + 0.014]);
    const top = lies(0, z) + 0.014;
    const loose = !taken && k;
    const L = loose ? [[0.6, 0.5], [0.64, 0.62], [0.55, 0.79], [0.2, 0.81], [0.1, 0.8]] : [[-0.585, 0.48], [-0.565, 0.61], ...over, [0.565, 0.61], [0.585, 0.48]];
    for (let q = 0; q < L.length - 1; q++) { const o = [L[q][1] - L[q + 1][1], L[q + 1][0] - L[q][0], 0].map((v) => (loose ? -v : v)); K.face([[...L[q], z - 0.06], [...L[q + 1], z - 0.06], [...L[q + 1], z + 0.06], [...L[q], z + 0.06]].map((p) => go(p, unit(o), 0.014)), o, 0x3a2418, { stuff: SKIN.LEATHER, rims: [1, 0, 1, 0] }); }
    if (!loose) K.box(0.08, top - 0.005, z - 0.08, 0.17, top + 0.03, z + 0.08, IRON[4], { ...I, skip: 'n' });
  }
  if (!taken) { strand(K, [[0.6, 0.58, 0.3], [0.63, 0.4, 0.3], [0.61, 0.18, 0.31]], 0.13, 0x3a2418, [1, 0, 0], { stuff: SKIN.LEATHER, tip: 0.7 }); }
  return pieces(K);
}

/** A folding screen of stained linen. */
export function buildScreen(seed) {
  const [K] = trio(seed + 570);
  for (let k = -1; k <= 1; k++) K.in([k * 1.14, 0, k ? 0.1 : -0.1], k * 0.5 + (k ? 0 : -0.3), () => {
    for (const s of [-1, 1]) {
      K.turn([s * 0.58, 0, 0], 'y', [[0.05, 0], [0.05, 0.06, WOOD[4]], [0.032, 0.12, WOOD[3]], [0.032, 2.06, WOOD[3]], [0.055, 2.1, WOOD[4]], [0, 2.22, WOOD[4]]], { sides: 5, ...W });
      if (s < 0 && k > -1) for (const y of [0.5, 1.7]) K.box(-0.66, y, -0.04, -0.56, y + 0.14, 0.04, IRON[3], I);
    }
    for (const y of [0.3, 2.06]) K.bar([-0.58, y, 0], [0.58, y, 0], 0.07, 0.06, WOOD[4], { ...W, skip: 'nf' });
    // Linen laced to the frame, slack between its ties; one of the three is torn.
    const torn = k === (seed % 3) - 1;
    const gone = (i, j) => torn && i > 2 && j < 3 && i + j > 3;
    const at = (i, j, e) => { const [x, y] = [i / 3 - 1, j / 6]; const tie = (j === 0 || j === 6) && i % 2 ? 0.05 : 0; return [x * 0.535 * (1 - (j % 2 ? 0.03 : 0) * (Math.abs(x) > 0.9 ? 1 : 0)), 0.37 + y * 1.63 + (j ? -tie : tie), e + Math.sin(i * 1.7 + seed + k) * 0.022 * Math.sin(y * Math.PI) + 0.02 * Math.sin(y * Math.PI)]; };
    for (const e of [0.006, -0.006]) shell(K, 6, 6, (i, j) => at(i, j, e), (i, j) => (gone(i, j) ? null : LINEN[3]), { ...C, side: e > 0 ? -1 : 1, smooth: 0.7, paint: (i, j) => { const w = Math.hypot(i / 6 - 0.3 - h1(k + 2, seed) * 0.4, (j / 6 - 0.3 - h1(k + 2, seed, 1) * 0.4) * 1.3) + (h1(i, j, k + 5) - 0.5) * 0.16; return w < 0.27 ? mix(0x6a2a2a, LINEN[2], 0.12 + Math.max(0, w) * 2.2) : LINEN[(i + j) % 4 ? 3 : 2]; } });
    if (torn) for (let q = 0; q < 3; q++) strand(K, [at(3.7 + q * 0.8, 2.9 - q * 0.4, 0.01), at(3.7 + q * 0.8, 2.1 - q * 0.5, 0.07), at(3.7 + q * 0.7, 1.3 - q * 0.4, 0.06)], 0.13, LINEN[q % 2 ? 3 : 2], Z, C);
    for (const y of [0.3, 2.06]) for (let q = 0; q < 4; q++) K.turn([-0.36 + q * 0.24, y, 0], [1, 0, 0], [[0.05, -0.016], [0.058, 0, PALE[4]], [0.05, 0.016, PALE[3]]], { sides: 4, stuff: SKIN.ROPE });
  });
  return pieces(K);
}

const BREW = [0x8a3a9a, 0x3a9a6a, 0xb04030, 0x3a6ab0, 0xb09030];
/** The Doctor's bench: retorts, a still, jars with something in each. Its back to -z. */
export function buildBench(seed) {
  const [K, G] = trio(seed + 580);
  for (let k = 0; k < 3; k++) K.box(-1.7, 0.92, -0.56 + k * 0.374 + 0.004, 1.7, 1.06, -0.56 + (k + 1) * 0.374 - 0.004, WOOD[k === 1 ? 3 : 4], W);
  for (const s of [-1, 1]) {
    for (const z of [-0.42, 0.42]) K.turn([s * 1.5, 0, z], 'y', [[0.07, 0], [0.09, 0.05, WOOD[3]], [0.055, 0.12, WOOD[4]], [0.085, 0.3, WOOD[3]], [0.06, 0.6, WOOD[3]], [0.085, 0.84, WOOD[4]], [0.085, 0.92, WOOD[3]]], { sides: 6, ...W });
    K.box(s * 1.54 - 0.06, 1.06, -0.58, s * 1.54 + 0.06, 2.72, -0.24, WOOD[3], { ...W, skip: 'n', grain: UP });
  }
  K.box(-1.52, 0.27, -0.44, 1.52, 0.33, 0.44, WOOD[2], W);
  K.box(-1.48, 1.06, -0.58, 1.48, 2.66, -0.56, WOOD[1], { ...W, skip: 'nfabd' });
  for (const y of [1.88, 2.58]) K.box(-1.6, y, -0.6, 1.6, y + 0.07, -0.18, WOOD[4], W);
  // Vessels of glass: the brew in one is drawn as light when it still works, and the glass is a rim, a neck and a gleam.
  const glass = 0x9ab8c0;
  const jar = (x, y, z, r, h, hex, lit, cork = 1) => {
    const J = lit ? G : K;
    const dim = lit ? 1 : 0.62;
    J.turn([x, y, z], 'y', [[r * 0.92, 0.012], [r, 0.04, shade(hex, 0.66 * dim)], [r, h * 0.42, shade(hex, 0.9 * dim)], [r, h * 0.72, shade(hex, 1.12 * dim)], [0, h * 0.72 + 0.004, shade(hex, 1.3 * dim)]], { sides: 8, stuff: lit ? SKIN.BARE : SKIN.MARBLE });
    K.turn([x, y, z], 'y', [[r * 1.05, 0], [r * 1.06, 0.03, glass], [r * 1.0, 0.036, shade(glass, 0.8)]], { sides: 8, stuff: SKIN.ICE });
    K.turn([x, y, z], 'y', [[r * 0.99, h * 0.72], [r * 1.0, h * 0.84, glass], [r * 0.56, h, shade(glass, 1.1)], [r * 0.56, h * 1.1, glass], [r * 0.68, h * 1.13, shade(glass, 1.2)]], { sides: 8, stuff: SKIN.ICE });
    if (cork) K.turn([x, y + h * 1.1, z], 'y', [[r * 0.5, 0], [r * 0.58, 0.07, PALE[3]], [0, 0.08, PALE[4]]], { sides: 7, stuff: SKIN.ROUGH });
    K.face([[-0.42, 0.14], [-0.3, 0.14], [-0.3, 0.6], [-0.42, 0.64]].map(([a, b]) => [x + a * r, y + b * h, z + r * 0.97]), [-0.3, 0, 1], 0xe8f4f4, { stuff: SKIN.ICE });
  };
  // The still: a flask over a burner, its neck drawn over into the green jar.
  K.turn([-0.9, 1.06, 0.1], 'y', [[0.12, 0], [0.12, 0.03, IRON[3]], [0.03, 0.05, IRON[2]]], { sides: 8, ...I });
  for (let k = 0; k < 3; k++) { const a = k * (TAU / 3) + 0.5; K.line([[-0.9 + Math.cos(a) * 0.24, 1.06, 0.1 + Math.sin(a) * 0.24], [-0.9 + Math.cos(a) * 0.17, 1.22, 0.1 + Math.sin(a) * 0.17]], 0.016, IRON[3], { sides: 4, ...I }); }
  K.turn([-0.9, 1.2, 0.1], 'y', [[0.17, 0], [0.19, 0.012, IRON[4]], [0.17, 0.024, IRON[3]]], { sides: 10, ...I });
  G.orb([-0.9, 1.38, 0.1], [0.245, 0.17, 0.245], 0x7af070, { rows: 5, sides: 11, to: 0.6 });
  G.orb([-0.9, 1.13, 0.1], [0.03, 0.06, 0.03], EMBER, { rows: 3, sides: 5 });
  K.turn([-0.9, 1.42, 0.1], 'y', [[0.25, 0], [0.225, 0.1, glass], [0.12, 0.2, shade(glass, 1.1)], [0.062, 0.26, glass]], { sides: 11, stuff: SKIN.ICE });
  K.line(curve([[-0.9, 1.62, 0.1], [-0.87, 1.84, 0.1], [-0.6, 1.9, 0.12], [-0.2, 1.68, 0.12], [-0.1, 1.4, 0.1]], 3), (t) => 0.058 - t * 0.03, (t, j) => shade(glass, j % 2 ? 1.1 : 0.86), { sides: 6, stuff: SKIN.ICE });
  for (const [k, [x, z, r, h, hex]] of [[-0.1, 0.1, 0.13, 0.32, 0x5ae05a], [0.5, 0.24, 0.16, 0.42, 0xd83a4a], [1, 0, 0.18, 0.52, 0x7ac8ff], [1.36, 0.26, 0.11, 0.26, 0xe8c040]].entries()) jar(x, 1.06, z, r, h, hex, k === 0 || h1(k, seed, 60) > 0.35, k);
  // What floats in the largest looks back.
  K.orb([0.98, 1.27, 0.15], 0.055, BONE[5], { rows: 4, sides: 7, stuff: SKIN.BONE });
  G.orb([0.985, 1.275, 0.2], 0.018, VELVET[2], { rows: 3, sides: 5 });
  for (const y of [1.95, 2.65]) for (let k = 0; k < 6; k++) if (h1(k, seed, y * 10) > 0.2) {
    const [x, hex, h] = [-1.3 + k * 0.5 + (h1(k, seed, 7) - 0.5) * 0.1, BREW[Math.floor(h1(k, seed, 3) * 5)], 0.32 + h1(k, seed) * 0.12];
    if (h1(k, seed, y * 10 + 1) > 0.55) jar(x, y, -0.37, 0.115, h, hex, h1(k, seed, 61) > 0.6);
    else {
      // A crock tied down under cloth, a word on it.
      K.turn([x, y, -0.37], 'y', [[0.11, 0], [0.135, 0.06, shade(hex, 0.7)], [0.13, h * 0.7, shade(hex, 0.86)], [0.1, h * 0.86, shade(hex, 0.7)], [0.115, h * 0.88, LINEN[2], SKIN.CLOTH], [0.1, h * 1.02, LINEN[4], SKIN.CLOTH], [0, h * 1.06, LINEN[4], SKIN.CLOTH]], { sides: 8, stuff: SKIN.CLAY });
      K.face([[x - 0.05, y + h * 0.26, -0.232], [x + 0.05, y + h * 0.26, -0.232], [x + 0.05, y + h * 0.52, -0.235], [x - 0.05, y + h * 0.52, -0.235]], Z, LINEN[4]);
    }
  }
  // His notes, a knife across them.
  K.next();
  for (const [k, a] of [0.2, -0.24].entries()) K.of(SKIN.PLASTER).face([[-0.12, -0.16], [0.12, -0.16], [0.12, 0.16], [-0.12, 0.16]].map(([x, z]) => [-0.45 + k * 0.1 + x * Math.cos(a) - z * Math.sin(a), 1.064 + k * 0.006, 0.36 + x * Math.sin(a) + z * Math.cos(a)]), UP, LINEN[k ? 5 : 4]);
  K.of();
  K.bar([-0.5, 1.08, 0.44], [-0.36, 1.08, 0.36], 0.035, 0.03, WOOD[1], W);
  K.bar([-0.36, 1.08, 0.36], [-0.18, 1.08, 0.26], 0.035, 0.008, IRON[5], { ...I, to: [0.2, 1] });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the Stitchery ------------------------------------------------------------ */

const FLESH = [0x4a5a4e, 0x5a6a5c, 0x7a8674, 0x9a9c86, 0xb0a890];
/** The table he makes them on: one half done, under a sheet, the thread still in the needle. */
export function buildStitchTable(seed) {
  const [K] = trio(seed + 590);
  // A steel top with a gutter round it, on turned legs, a pail at the foot of it.
  K.box(-0.76, 0.95, -1.5, 0.76, 1.03, 1.5, IRON[4], I);
  for (const [a, b, c, d] of [[-0.76, -1.5, -0.7, 1.5], [0.7, -1.5, 0.76, 1.5], [-0.7, -1.5, 0.7, -1.44], [-0.7, 1.44, 0.7, 1.5]]) K.box(a, 1.03, b, c, 1.075, d, IRON[5], { ...I, skip: 'n' });
  for (const s of [-1, 1]) {
    for (const z of [-1.1, 1.1]) K.turn([s * 0.54, 0, z], 'y', [[0.1, 0], [0.1, 0.05, IRON[3]], [0.05, 0.1, IRON[2]], [0.05, 0.8, IRON[3]], [0.09, 0.95, IRON[3]]], { sides: 7, ...I });
    K.bar([s * 0.54, 0.3, -1.1], [s * 0.54, 0.3, 1.1], 0.05, 0.05, IRON[2], { ...I, skip: 'nf' });
  }
  stain(K, (a, b) => [0.36 + a * 0.6, 1.034, -0.2 + b], UP, 0.6, VELVET[2], seed, { stuff: SKIN.MARBLE, m: 12 });
  // Whoever it is to be, made up out of several.
  const F = { stuff: SKIN.BARE };
  const patch = (k) => FLESH[1 + Math.floor(h1(k, seed, 5) * 4)];
  limb(K, [[0, 1.2, 0.0], [0, 1.24, -0.2], [0, 1.27, -0.5], [0, 1.28, -0.78], [0, 1.24, -0.95]], (t, q) => [0.24, 0.29, 0.36, 0.36, 0.12][Math.round(t * 4)] * (Math.abs(Math.cos(q)) > 0.7 ? 0.66 : 1.1), (t, q, n, k, j) => patch((j < 5 ? 0 : 1) + (t > 0.5 ? 2 : 0)), { sides: 10, up: UP, smooth: 0.8, ...F });
  K.orb([0, 1.29, -1.14], [0.165, 0.185, 0.2], patch(5), { rows: 6, sides: 9, ...F });
  K.bar([0, 1.44, -1.2], [0, 1.47, -1.1], 0.05, 0.05, shade(patch(5), 0.9), F);
  for (const s of [-1, 1]) K.face([[s * 0.04, 1.468, -1.19], [s * 0.1, 1.455, -1.19], [s * 0.1, 1.45, -1.172], [s * 0.04, 1.463, -1.172]], [s * 0.3, 1, 0], 0x2a1418);
  limb(K, [[0.34, 1.26, -0.78], [0.56, 1.16, -0.56], [0.76, 1.1, -0.3], [0.82, 0.92, -0.14], [0.83, 0.72, -0.08]], (t) => [0.12, 0.1, 0.085, 0.07, 0.05][Math.round(t * 4)], (t) => patch(t > 0.45 ? 7 : 6), { sides: 7, ...F });
  limb(K, [[-0.34, 1.26, -0.78], [-0.52, 1.15, -0.48], [-0.58, 1.12, -0.16], [-0.54, 1.11, 0.2]], (t) => 0.12 - t * 0.06, (t) => patch(t > 0.5 ? 9 : 8), { sides: 7, ...F });
  for (const [p, q] of [[[0.83, 0.68, -0.07], [0.8, 0.54, -0.06]], [[-0.54, 1.1, 0.24], [-0.52, 1.09, 0.4]]]) { K.orb(p, 0.062, patch(q[1] > 1 ? 9 : 7), { rows: 4, sides: 6, ...F }); for (let k = 0; k < 4; k++) { const e = (k - 1.5) * 0.026; const o = q[1] > 1 ? [e, 0, 0] : [0, 0, e]; K.line([go(p, o, 1), go(lerp3(p, q, 0.6), o, 1.3), go(q, o, 1.4)], 0.014, patch(q[1] > 1 ? 9 : 7), { sides: 4, ...F }); } }
  // The seams: one down the breast, one round each joint, crossed all the way.
  const seam = (P, n, w) => { K.line(P, 0.009, 0x2a1418, { sides: 3, ...C }); for (let k = 0; k < P.length - 1; k++) for (const t of [0.25, 0.75]) { const m = lerp3(P[k], P[k + 1], t); const f = unit(sub(P[k + 1], P[k])); const o = typeof n === 'function' ? n(m) : n; const s = unit([f[1] * o[2] - f[2] * o[1], f[2] * o[0] - f[0] * o[2], f[0] * o[1] - f[1] * o[0]]); K.bar(go(m, s, -w), go(m, s, w), 0.011, 0.011, 0x2a1418, { up: o, ...C, skip: 'a' }); } };
  seam([[0.02, 1.535, -0.86], [0.03, 1.525, -0.66], [-0.01, 1.51, -0.46], [0.02, 1.46, -0.22], [0, 1.41, -0.06]], UP, 0.045);
  seam(steps(6, (t) => { const a = 0.2 + t * 2.7; return [Math.cos(a) * 0.4, 1.27 + Math.sin(a) * 0.245, -0.5]; }), (p) => unit([p[0], p[1] - 1.2, 0]), 0.04);
  seam(steps(4, (t) => { const a = 0.3 + t * 2.5; return [Math.cos(a) * 0.13, 1.27 + Math.sin(a) * 0.14, -0.97]; }), (p) => unit([p[0], p[1] - 1.2, 0]), 0.03);
  // The sheet over the half that is not ready.
  shell(K, 10, 9, (i, j) => { const x = i / 5 - 1; const f = Math.abs(x); const z = -0.04 + j * 0.17; const h = [0.3, 0.3, 0.27, 0.24, 0.22, 0.2, 0.19, 0.26, 0.24, 0.0][j]; const edge = f > 0.95; return [x * (edge ? 0.8 : f > 0.7 ? 0.62 : 0.52), edge ? 0.8 + (j % 2) * 0.05 : f > 0.7 ? 1.075 : 1.1 + h * Math.cos(f * 1.6) + (j % 2 ? 0.014 : 0), Math.min(1.47, z) - (j ? 0 : f * 0.05)]; }, null, { ...C, smooth: 0.6, paint: (i, j) => (h1(i, seed, j + 40) > 0.88 ? VELVET[3] : LINEN[(i + j) % 3 ? 4 : 3]) });
  // The needle standing where he put it down, red thread through its eye.
  K.turn([0.05, 1.42, -0.34], [0.36, 0.86, 0.28], [[0, -0.02], [0.014, 0.1, IRON[5]], [0.018, 0.4, IRON[5]], [0, 0.46, IRON[4]]], { sides: 5, ...I });
  K.line(curve([[0.2, 1.79, -0.22], [0.34, 1.7, -0.1], [0.42, 1.44, -0.24], [0.2, 1.5, -0.34], [0.03, 1.49, -0.4]], 2), 0.009, VELVET[4], { sides: 3, ...C });
  // A steel dish and what he works with.
  K.turn([-0.52, 1.03, 1.18], 'y', [[0.1, 0], [0.16, 0.08, IRON[4]], [0.18, 0.09, IRON[5]], [0.13, 0.04, IRON[3]], [0, 0.03, VELVET[2]]], { sides: 11, ...I });
  for (let k = 0; k < 3; k++) { const x = -0.1 + k * 0.12; K.rod([x, 1.05, 1.34], [x + 0.02, 1.05, 1.14], 0.014, k ? IRON[5] : PALE[4], { sides: 4, ...I }); if (k) K.turn([x - 0.005, 1.05, 1.38], 'y', [[0.02, -0.008], [0.036, 0, IRON[5]], [0.02, 0.008, IRON[4]]], { sides: 6, ...I }); else K.bar([x + 0.02, 1.05, 1.14], [x + 0.03, 1.05, 1.0], 0.03, 0.008, IRON[5], { ...I, to: [0.2, 1] }); }
  return pieces(K);
}

/** A rail of hooks and what he has ready: arms, legs and coats, sewn up in linen and ticketed. */
export function buildHookRail(seed) {
  const [K] = trio(seed + 600);
  for (const s of [-1, 1]) {
    K.turn([s * 1.7, 0.1, 0], 'y', [[0.09, 0], [0.055, 0.08, IRON[3]], [0.05, 2.7, IRON[3]], [0.085, 2.76, IRON[4]], [0.06, 2.84, IRON[3]], [0.1, 2.92, IRON[4]], [0, 2.98, IRON[4]]], { sides: 7, ...I });
    K.line([[s * 1.7, 0.05, -0.5], [s * 1.7, 0.14, -0.3], [s * 1.7, 0.12, 0], [s * 1.7, 0.14, 0.3], [s * 1.7, 0.05, 0.5]], 0.05, IRON[3], { sides: 5, ...I });
    K.line([[s * 1.68, 2.3, 0], [s * 1.5, 2.44, 0], [s * 1.36, 2.72, 0], [s * 1.34, 2.94, 0]], 0.026, IRON[3], { sides: 4, ...I });
  }
  K.rod([-1.8, 2.96, 0], [1.8, 2.96, 0], 0.05, IRON[4], { sides: 7, ...I });
  for (let k = 0; k < 6; k++) {
    const x = -1.4 + k * 0.56;
    const l = 0.8 + h1(k, seed) * 0.8;
    K.turn([x, 2.96, 0], [1, 0, 0], [[0.05, -0.02], [0.07, 0, IRON[4]], [0.05, 0.02, IRON[3]]], { sides: 7, ...I });
    K.line([[x, 2.9, 0], [x, 2.74, 0], [x + 0.02, 2.66, 0], [x + 0.07, 2.64, 0], [x + 0.1, 2.72, 0]], (t) => 0.018 - t * 0.008, IRON[5], { sides: 4, ...I });
    if (h1(k, seed, 1) <= 0.16) continue;
    // Sewn up in linen: an arm with its hand, a leg with its foot, or something in one piece.
    const kind = Math.floor(h1(k, seed, 4) * 3);
    const bent = 0.05 + h1(k, seed, 6) * 0.06;
    const R = [[0.05, 0.13, 0.14, 0.1, 0.11, 0.05, 0.075, 0.02], [0.06, 0.16, 0.17, 0.115, 0.13, 0.065, 0.09, 0.05], [0.07, 0.17, 0.19, 0.2, 0.19, 0.15, 0.08, 0.02]][kind];
    const P = R.map((_, i) => { const t = i / 7; return [x + Math.sin(t * Math.PI) * bent, 2.68 - l * t, Math.sin(t * 2.4) * 0.05 + (kind === 1 && i > 5 ? (i - 5) * 0.09 : 0)]; });
    const c = [LINEN[2], LINEN[1], LINEN[3]][k % 3];
    limb(K, P, (t) => R[Math.round(t * 7)], (t, q, n, i, j) => (h1(j >> 1, seed, i + k * 8 + 70) > 0.8 ? 0x6a3634 : shade(c, 0.9 + ((i + j) % 3) * 0.08)), { sides: 8, ...C, smooth: 0.6 });
    for (const t of [2, 4, 5]) K.turn(P[t], sub(P[t + 1], P[t - 1]), [[R[t] * 0.94, -0.022], [R[t] + 0.012, 0, 0x3a2a20], [R[t] * 0.94, 0.022, 0x3a2a20]], { sides: 8, stuff: SKIN.ROPE });
    // The seam it was closed with, and the ticket.
    stroke(K, [[x, 2.6 - l * 0.1], [x + bent, 2.68 - l * 0.45], [x + bent * 0.6, 2.68 - l * 0.8]], 0.014, (a, b) => { const t = Math.min(6.9, Math.max(0, ((2.68 - b) / l) * 7)); const i = Math.floor(t); return [a, b, P[i][2] + (R[i] + (R[i + 1] - R[i]) * (t - i)) * 0.99 + 0.012]; }, Z, 0x2a1418);
    K.line([[x + 0.05, 2.62, 0.02], [x + 0.13, 2.56, 0.17]], 0.008, PALE[4], { sides: 3, stuff: SKIN.ROPE });
    K.in([x + 0.14, 2.47, 0.19], { roll: (h1(k, seed, 9) - 0.5) * 0.5, pitch: 0.1 }, () => { K.box(-0.065, -0.1, -0.006, 0.065, 0.09, 0.006, 0xd8b070, { stuff: SKIN.PLASTER }); for (let q = 0; q < 3; q++) K.face([[-0.045, 0.03 - q * 0.035, 0.008], [0.045 - q * 0.02, 0.03 - q * 0.035, 0.008], [0.045 - q * 0.02, 0.042 - q * 0.035, 0.008], [-0.045, 0.042 - q * 0.035, 0.008]], Z, 0x4a2a1c); });
  }
  return pieces(K);
}

/** Thread by the hundredweight: three great reels, and the needle that goes with them. */
export function buildReels(seed) {
  const [K] = trio(seed + 610);
  for (const [k, [x, z, ramp]] of [[-0.8, 0.1, VELVET], [0, -0.3, JET], [0.7, 0.2, LINEN]].entries()) {
    const h = 0.52 + h1(k, seed) * 0.4;
    K.turn([x, 0, z], 'y', [[0.42, 0], [0.45, 0.03, WOOD[4]], [0.45, 0.09, WOOD[3]], [0.38, 0.12, WOOD[4]]], { sides: 12, ...W });
    // Wound on in layers, one course crossing the last.
    const n = 7;
    K.turn([x, 0.11, z], 'y', [[0.33, 0], ...Array.from({ length: n }, (_, i) => { const t = (i + 1) / n; const r = 0.35 + Math.sin(t * Math.PI) * 0.03; return [i % 2 ? r : r + 0.018, t * h, ramp[(i + k) % 3 === 0 ? 2 : i % 2 ? 3 : 4]]; })], { sides: 12, stuff: SKIN.ROPE, smooth: false });
    K.turn([x, 0.11 + h, z], 'y', [[0.38, 0], [0.45, 0.03, WOOD[3]], [0.45, 0.09, WOOD[4]], [0.4, 0.12, WOOD[4]], [0.1, 0.12, PALE[2]], [0.08, 0.05, WOOD[0]], [0, 0.05, WOOD[0]]], { sides: 12, ...W });
    for (let i = 0; i < 3; i++) { const a = i * (TAU / 3) + k; K.turn([x + Math.cos(a) * 0.26, 0.23 + h, z + Math.sin(a) * 0.26], 'y', [[0.032, 0], [0, 0.022, GOLD[4]]], { sides: 4, ...B }); }
    if (k === 1) K.line(steps(5, (t) => { const a = t * 4; return [x + Math.cos(a) * (0.4 - t * 0.12), 0.24 + h + Math.sin(t * 9) * 0.01, z + Math.sin(a) * (0.4 - t * 0.12)]; }), 0.016, JET[4], { sides: 4, stuff: SKIN.ROPE });
  }
  // The needle, taller than who uses it, red thread through the eye.
  const [a, b] = [[1.15, 0, 0.6], [0.6, 2.8, -0.1]];
  const at = (t) => lerp3(a, b, t);
  const f = unit(sub(b, a));
  K.turn(a, f, [[0.0, 0], [0.05, 0.42, IRON[5]], [0.064, 1.2, IRON[4]], [0.06, 2.3, IRON[5]]], { sides: 7, ...I });
  const s = unit([f[1], -f[0], 0]);
  for (const q of [-1, 1]) K.line([at(0.785), go(at(0.83), s, q * 0.075), go(at(0.93), s, q * 0.075), at(0.985)], 0.036, IRON[q > 0 ? 5 : 4], { sides: 5, ...I });
  K.turn(at(0.97), f, [[0.045, 0], [0.05, 0.03, IRON[5]], [0, 0.09, IRON[5]]], { sides: 6, ...I });
  const eye = at(0.88);
  K.line(curve([go(eye, Z, -0.3), eye, go(eye, [-0.12, -0.16, 0.2], 1), [0.1, 1.8, 0.4], [-0.3, 1.0, 0.52], [-0.6, 0.62, 0.47]], 3), 0.04, (t, j) => VELVET[j % 2 ? 4 : 3], { sides: 5, stuff: SKIN.ROPE });
  K.line(steps(7, (t) => [-0.6 + Math.sin(t * 8) * 0.22 * t + 0.1 * t, 0.62 - Math.min(1, t * 1.9) * 0.59, 0.47 + t * 0.2]), 0.034, VELVET[4], { sides: 5, stuff: SKIN.ROPE });
  return pieces(K);
}
