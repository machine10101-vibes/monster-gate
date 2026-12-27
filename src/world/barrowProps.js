import { vnoise } from '../data/denPlans.js';
import { BRONZE, GOLD, GRAVE, HORN, IRON, LICHEN, LINEN, MOSS, PEAT, ROOT, SARSEN, TALLOW, add, antler, boulder, cupSign, deadHead, engrave, graveLamp, heather, pad, peat, rag, root, sarsen, stagSign, stagSkull, wound, zigzag } from './barrowKit.js';
import { BONES, longBone } from './boneKit.js';
import { SKIN, TAU, band, both, cross, curve, drift, go, hash3, lerp3, mix, pair, pick, shade, strand, sub, taper, unit } from './drownedKit.js';
import { block, lash, loft, ngon, rect } from './dwarfKit.js';
import { flame, shield, sword } from './furnish.js';

/**
 * What the Barrow Kings left under Wyndmere Moor: the stones the Antlered Barrow (src/world/morrowgauntDen.js) is built of,
 * the dead kings in it with all that was buried with them, the shrines they raised to the Stag, and the throne of shed
 * antlers it stands before. Shaped by seed alone. What they are made with is in src/world/barrowKit.js.
 */

/* ------------------------------------------------------------ the great stones ------------------------------------------------------------ */

/** Where a trilithon's lantern burns: metres up from its foot. */
export const LANTERN_Y = 3.75;
/**
 * A trilithon over the passage: two sarsens and the beam laid across them, a stag's skull set over the way, roots split
 * down through it, a grave lantern on its chain. `half` is how far each upright stands from the middle, in metres.
 */
export function buildTrilithon(half, seed = 1) {
  const [K, G, done] = pair(seed);
  const r = (k) => hash3(k, 7, 3, seed) - 0.5;
  for (const s of [-1, 1]) {
    both(K, G, [s * (half + 0.075), 0, 0], { yaw: r(6 + s) * 0.3, pitch: r(8 + s) * 0.05, roll: -s * 0.035 + r(4 + s) * 0.03 }, () => {
      const on = sarsen(K, { w: 0.74, d: 0.7, h: 6.1, seed: seed * 7 + s + 3, up: [0, 0, 0], ends: '', head: 0.06 });
      engrave(K, G, on, wound(0.52, 2.6, [0, 4.0], seed), 0.1, { seed });
      engrave(K, G, on, wound(0.46, 2.4, [0, 2.65], seed + 2), 0.1, { seed: seed + 1 });
      engrave(K, G, on, zigzag(-0.56, 0.56, 1.7, 0.09, 8), 0.1, { lit: false });
    });
    boulder(K, [s * (half + 0.62), 0.1, 0.42], [0.62, 0.46, 0.54], seed + s);
    boulder(K, [s * (half - 0.46), 0.04, -0.46], [0.56, 0.36, 0.5], seed + s + 5);
    boulder(K, [s * (half - 0.3), 0.02, 0.66], [0.3, 0.24, 0.28], seed + s + 9);
    pad(K, [s * (half + 0.12), 0.02, 0.8], [0.8, 0.44], seed + s, 0.16);
    heather(K, [s * (half + 1.0), 0, 0.86], 0.44, { n: 6, bloom: 3, seed: seed + s });
    // Wedges between post and beam.
    K.in([s * (half - 0.42), 5.98, 0.1], { roll: s * 0.12 }, () => block(K, -0.36, -0.14, -0.46, 0.36, 0.15, 0.46, SARSEN[1], { b: 0.05, all: true, ends: 'ab' }));
  }
  const long = half + 1.17;
  both(K, G, [-long, 6.72, 0], { roll: -Math.PI / 2 + r(2) * 0.012 }, () => {
    const on = sarsen(K, { w: 0.72, d: 0.88, h: long * 2, y0: 0, seed: seed * 5 + 2, bands: 9, up: [-1, 0, 0], ends: 'ab', head: 0.12 });
    for (const [a, b] of [[0.4, long - 1.5], [long + 1.5, long * 2 - 0.4]]) {
      engrave(K, G, on, zigzag(a, b, 0.12, 0.17, Math.round((b - a) / 0.3), false), 0.12, { lit: false });
      engrave(K, G, on, [[-0.3, a], [-0.3, (a + b) / 2], [-0.3, b]], 0.08, { lit: false });
    }
  });
  K.in([-half * 0.94, 7.72, -0.06], { roll: -Math.PI / 2 - 0.02, yaw: 0.05 }, () => sarsen(K, { w: 0.4, d: 0.68, h: half * 0.84, y0: 0, seed: seed * 5 + 4, bands: 4, up: [-1, 0, 0], ends: 'ab', head: 0.2 }));
  for (let k = 0; k < 5; k++) pad(K, [half * (0.16 + k * 0.23), 7.4, r(60 + k) * 0.6], [half * 0.15, 0.56], seed + k, 0.14);
  for (let k = 0; k < 3; k++) heather(K, [half * (0.3 + k * 0.3), 7.44, r(70 + k)], 0.36, { n: 5, bloom: 2, seed: seed + k });
  // Roots come down over the beam, and split.
  for (let k = 0; k < 9; k++) {
    const x = (k / 8 - 0.5) * 2 * (half - 0.25) + r(20 + k) * 0.6;
    if (Math.abs(x) < 0.55) continue;
    const len = 1.1 + hash3(k, 9, 1, seed) * 2.2 * (0.4 + Math.abs(x) / half);
    const e = k % 3 === 0 ? -1 : 1;
    const P = [[x + r(30 + k) * 0.7, 7.62, e * 0.3], [x, 7.36, e * 0.86], [x + 0.04, 6.7, e * 0.98], [x + r(40 + k) * 0.25, 6.0, e * 0.94], [x + r(50 + k) * 0.7, 6.0 - len, e * 0.7]];
    root(K, P, 0.12, 0.03, seed + k);
    root(K, [P[3], add(P[3], [r(80 + k) * 0.5, -len * 0.3, 0.05 * e]), add(P[3], [r(80 + k) * 1.1, -len * 0.62, 0.02])], 0.06, 0.02, seed + k + 9);
  }
  K.chain([[0, 6.05, 0], [0, 5.5, 0], [0, 4.94, 0]], 0.26, IRON);
  graveLamp(K, G, [0, 4.94, 0], 1.32);
  stagSkull(K, G, [0, 7.16, 1.06], 1.33, { horn: 0.74, seed });
  return done();
}

/**
 * A stone set on its end: rough-hewn, leaning, a mane of moss on its crown, the Stag's sign cut in its face and alight.
 * `tall` in units of 0.125 m. `sign` 0 is the wound line, 1 antlers, 2 plain cups.
 */
export function buildStandingStone(seed, tall = 34, sign = seed % 3) {
  const [K, G, done] = pair(seed);
  const r = (k) => hash3(k, 5, 1, seed) - 0.5;
  const w = 0.625 + tall * 0.00875 + r(1) * 0.3;
  const h = tall * 0.125 + 0.2;
  const s0 = seed % 2 ? 1 : -1;
  both(K, G, [0, 0, 0], { yaw: r(2) * 0.3, roll: r(3) * 0.12 }, () => {
    const on = sarsen(K, { w, d: 0.52, h, seed, head: 0.42 });
    const cy = tall * 0.075;
    if (sign === 0) engrave(K, G, on, wound(w - 0.2, 3.2, [0, cy], seed), 0.11, { seed });
    if (sign === 1) stagSign(0.94, [0, cy + 0.1]).forEach((l, k) => engrave(K, G, on, l, 0.1, { seed: seed + k }));
    if (sign === 2) cupSign(0.46, [0, cy]).forEach((l, k) => engrave(K, G, on, l, 0.1, { seed: seed + k }));
    engrave(K, G, on, zigzag(-w * 0.8, w * 0.8, tall * 0.03, 0.1, 9), 0.11, { lit: false });
    pad(K, [r(7) * 0.2, h - 0.08, -0.04], [w * 0.62, 0.36], seed, 0.13);
    pad(K, [s0 * w * 0.5, h - 0.32, 0.3], [w * 0.34, 0.2], seed + 1, 0.12);
  });
  boulder(K, [w * 0.74 * s0, 0.08, 0.2], [0.5, 0.42, 0.5], seed);
  boulder(K, [-w * 0.66 * s0, 0.04, 0.16], [0.44, 0.32, 0.46], seed + 3);
  pad(K, [r(5) * 0.7, 0.02, 0.56], [w * 0.86, 0.4], seed + 2, 0.16);
  heather(K, [r(8) * w, 0, 0.72], 0.4, { n: 6, bloom: 3, seed });
  heather(K, [-s0 * w, 0, -0.5], 0.36, { n: 5, seed: seed + 1 });
  return done();
}

/** A stone of the ring in the chamber: twice a hunter's height and more, the wound sign down its whole face, dead men's offerings at its foot. */
export function buildRingStone(seed) {
  const [K, G, done] = pair(seed);
  const tall = 6.5 + (seed % 3) * 0.625;
  const r = (k) => hash3(k, 6, 2, seed) - 0.5;
  const s0 = seed % 2 ? 1 : -1;
  both(K, G, [0, 0, 0], { roll: s0 * 0.02 }, () => {
    const on = sarsen(K, { w: 1.3, d: 0.8, h: tall, seed: seed + 20, bands: 9, head: 0.36 });
    engrave(K, G, on, wound(0.98, 3.6, [0, tall * 0.66], seed), 0.13, { seed });
    engrave(K, G, on, wound(0.52, 2.4, [-0.5, tall * 0.4], seed + 1), 0.11, { seed: seed + 1 });
    engrave(K, G, on, wound(0.52, 2.4, [0.5, tall * 0.27], seed + 2), 0.11, { seed: seed + 2 });
    engrave(K, G, on, curve([[-0.02, tall * 0.4], [0.04, tall * 0.34], [-0.02, tall * 0.29]], 3), 0.1, { seed });
    engrave(K, G, on, zigzag(-1.08, 1.08, 0.86, 0.13, 10), 0.12, { lit: false });
    pad(K, [r(20) * 0.3, tall - 0.12, -0.04], [0.8, 0.5], seed, 0.16);
    pad(K, [s0 * 0.6, tall - 0.5, 0.5], [0.42, 0.24], seed + 1, 0.12);
  });
  for (let k = 0; k < 4; k++) {
    const e = k % 2 ? 1 : -1;
    root(K, [[r(k) * 1.6, tall - 0.2, -0.4 * e], [r(k) * 1.8, tall - 0.3, e * 0.76], [r(k + 5) * 2.3, tall * 0.62, e * 0.95], [r(k + 7) * 2.5, tall * 0.3, e * 0.97], [r(k + 9) * 2.7, 0, e * 1.06]], 0.085, 0.13, seed + k, 2);
  }
  boulder(K, [1.14, 0.1, 0.32], [0.64, 0.54, 0.62], seed);
  boulder(K, [-1.1, 0.08, -0.12], [0.7, 0.46, 0.7], seed + 3);
  boulder(K, [0.36, 0.02, 0.86], [0.7, 0.3, 0.42], seed + 6);
  pad(K, [-0.5, 0.02, 0.96], [0.8, 0.5], seed + 2, 0.18);
  for (const [x, z] of [[-1.3, 0.9], [1.4, 0.95]]) heather(K, [x, 0, z], 0.46, { n: 6, bloom: 3, seed: seed + Math.round(x * 4) });
  // Candles and a skull left at the foot of it.
  [[-0.62, 1.18, 0.5], [-0.32, 1.3, 0.75], [-0.08, 1.18, 0.38], [0.8, 1.2, 0.62]].forEach(([x, z, h], k) => taper(K, G, [x, 0.02, z], h, 0.085, TALLOW, { size: 0.22, seed: seed + k }));
  deadHead(K, [0.37, 0.27, 1.34], 0.27, 0.2, seed);
  return done();
}

/** One of the ring that fell long ago: it lies along z, broken in two, the moor grown over it. */
export function buildFallenStone(seed) {
  const [K, G, done] = pair(seed);
  const up = [0, 0, 1];
  both(K, G, [0, 0.62, 0.18], { pitch: -Math.PI / 2 - 0.05, roll: 0.02 }, () => sarsen(K, { w: 1.08, d: 0.64, h: 3.2, y0: 0, seed: seed + 30, bands: 5, up, ends: 'ab', head: 0.3 }));
  // The nearer piece has settled the other way, its broken face to the first.
  both(K, G, [0.17, 0.54, 0.52], { yaw: 0.2 + Math.PI, pitch: -Math.PI / 2 + 0.09 }, () => {
    const on = sarsen(K, { w: 0.98, d: 0.58, h: 2.7, y0: 0, seed: seed + 40, bands: 5, up, ends: 'ab', head: 0.16 });
    engrave(K, G, on, wound(0.74, 3, [0, 1.3], seed), 0.12, { seed });
  });
  for (const [x, z, a, b] of [[-0.95, 0.4, 0.5, 0.36], [1.05, 0.25, 0.42, 0.26], [0.75, 3.38, 0.38, 0.25], [0.1, 0.34, 0.34, 0.3]]) boulder(K, [x, 0.04, z], [a, b, a * 0.95], seed + Math.round(z * 9));
  pad(K, [-0.36, 1.24, -1.7], [0.64, 0.9], seed, 0.13);
  pad(K, [0.4, 1.22, -0.6], [0.36, 0.4], seed + 1, 0.1);
  for (const [x, z, a, b] of [[-1.15, -1.4, 0.5, 1.2], [1.15, -0.9, 0.44, 1.0], [-0.9, 1.9, 0.5, 0.9], [1.2, 1.8, 0.46, 0.9]]) pad(K, [x, 0.02, z], [a, b], seed + Math.round(z * 5), 0.18);
  for (let k = 0; k < 7; k++) {
    const e = k % 2 ? 1 : -1;
    heather(K, [e * (1.24 + hash3(k, 1, seed, 890) * 0.3), 0, -3 + k * 0.98], 0.42, { n: 6, bloom: k % 3, seed: seed + k });
  }
  return done();
}

/* ------------------------------------------------------------ the kings ------------------------------------------------------------ */

/**
 * A guardian carved out of the rock, three times a hunter's height: a king on a stone seat in a coat of scales, a stag's
 * skull for a helm, both hands on the pommel of the sword that stands between his feet. He faces +z.
 */
export function buildBarrowGuardian(seed = 1) {
  const [K, G, done] = pair(seed);
  const r = (a, b = 0) => hash3(a, b, seed, 895);
  const S = SKIN.STONE;
  const pale = [0x7b857e, 0x707b76, 0x858e85];
  const ring = (y, rx, rz, z, n = 12) => ngon(n, rx, y, { rz, z });
  const part = (rings, tone, o = {}) => loft(K, rings, (k, j) => shade(tone, 0.92 + r(k * 13 + j, 1) * 0.14), { stuff: S, sharp: 0.9, ...o });
  // The seat: step, block and a tall back, its head broken.
  block(K, -1.68, -0.05, -1.62, 1.68, 0.28, 1.86, SARSEN[1], { b: 0.08, all: true });
  block(K, -1.5, 0.28, -1.5, 1.5, 1.3, 0.56, SARSEN[0], { b: 0.07, all: true });
  K.in([0, 1.2, -1.21], 0, () => {
    const on = sarsen(K, { w: 1.42, d: 0.36, h: 3.9, y0: 0, seed: seed + 50, bands: 5, head: 0.16, spots: 3 });
    for (const s of [-1, 1]) engrave(K, G, on, zigzag(1.7, 3.2, s * 1.12, 0.09, 6, false), 0.07, { lit: false });
  });
  pad(K, [0.7, 4.98, -1.22], [0.6, 0.26], seed, 0.13);
  pad(K, [-1.0, 0.28, 1.5], [0.5, 0.26], seed + 1, 0.1);
  pad(K, [1.4, 0.28, -0.2], [0.2, 0.6], seed + 2, 0.1);
  for (const s of [-1, 1]) {
    const on = (x, y, out = 0) => [x, y, 0.56 + out];
    engrave(K, G, on, wound(0.32, 2.3, [s * 1.12, 0.78], s), 0.07, { seed });
  }
  // His skirts, coat and shoulders.
  part([ring(1.2, 1.02, 0.94, 0.06), ring(1.7, 1.08, 0.92, 0), ring(2.15, 0.9, 0.7, -0.2)], pale[1]);
  part([ring(2.0, 0.84, 0.64, -0.24), ring(2.7, 0.94, 0.7, -0.26), ring(3.4, 1.06, 0.68, -0.26), ring(3.85, 0.98, 0.56, -0.24), ring(4.14, 0.44, 0.4, -0.12)], pale[1]);
  for (let k = 0; k < 7; k++) for (let i = 0; i < 9; i++) {
    const at = (a, y, out) => {
      const [rx, rz] = [0.86 + Math.sin(((y - 2.05) / 1.9) * 2.0) * 0.18, 0.66 + Math.sin(((y - 2.05) / 1.9) * 2.2) * 0.05];
      return [Math.sin(a) * (rx + out), y, -0.25 + Math.cos(a) * (rz + out)];
    };
    const [y, w] = [3.62 - k * 0.21, 0.165];
    const a = (i - 4 + (k % 2) * 0.5) * w * 2;
    if (Math.abs(a) > 1.5 || (Math.abs(a) < 0.34 && k < 3)) continue;
    K.next();
    K.of(S);
    K.face([at(a - w, y, 0.02), at(a + w, y, 0.02), at(a + w * 0.94, y - 0.17, 0.07), at(a, y - 0.27, 0.085), at(a - w * 0.94, y - 0.17, 0.07)], [Math.sin(a), 0.2, Math.cos(a)], shade(pale[(k + i) % 3], 0.94 + r(k * 9 + i, 2) * 0.16), { rims: [0, 1, 1, 1, 1] });
    K.of();
  }
  // The belt, and a cloak off his shoulders down either side of the seat.
  K.turn([0, 2.06, -0.22], 'y', [[0.88, 0], [0.99, 0.02, BRONZE[0]], [0.99, 0.17, BRONZE[1]], [0.88, 0.19, BRONZE[0]]], { sides: 14, stuff: SKIN.BRASS, squash: 0.76 });
  K.turn([0, 2.15, 0.52], 'z', [[0.2, 0], [0.18, 0.06, BRONZE[1]], [0.07, 0.09, GRAVE[0]]], { sides: 8, stuff: SKIN.BRASS });
  for (const s of [-1, 1]) K.cloth(5, 6, (i, j) => {
    const [u, v] = [i / 5, j / 6];
    return [s * (0.86 + v * 0.62 + Math.sin(i * 2.2 + j * 0.3) * 0.05 * v), 3.9 - v * 2.95, -0.86 + u * (0.62 + v * 0.3) + Math.cos(i * 2.2) * 0.03];
  }, (i, j) => (j === 5 && r(i, 3 + s) > 0.6 ? null : shade(0x59645f, (i % 2 ? 1.05 : 0.88) - j * 0.02)), { out: [s, 0.1, 0], stuff: S, thin: 0.03 });
  for (const s of [-1, 1]) {
    // A plate of green bronze on the shoulder, laid over another.
    for (const [y, w, c] of [[3.34, 0.46, 0], [3.52, 0.56, 1]]) K.in([s * 1.12, y, -0.16], { roll: -s * 0.34 }, () => K.turn([0, 0, 0], 'y', [[w * 1.04, -0.06], [w, 0.05, BRONZE[c], SKIN.BRASS], [w * 0.8, 0.26, (j) => BRONZE[(j + seed) % 5 === 0 ? 2 : c], SKIN.BRASS], [w * 0.36, 0.38, BRONZE[1], SKIN.BRASS], [0, 0.41, BRONZE[1], SKIN.BRASS]], { sides: 11 }));
    // Arm: down over the elbow, and in to the sword.
    const limb = (P, R, n, tone) => K.line(P, (t) => R[0] + (R[1] - R[0]) * t, (t, j) => shade(tone, 0.9 + ((j * 3) % 4) * 0.06), { sides: n, stuff: S });
    limb([[s * 1.18, 3.5, -0.12], [s * 1.3, 3.1, 0.06], [s * 1.31, 2.7, 0.35]], [0.34, 0.29], 8, pale[0]);
    limb([[s * 1.31, 2.7, 0.35], [s * 0.94, 2.84, 0.8], [s * 0.42, 3.02, 1.28]], [0.3, 0.2], 8, pale[0]);
    K.turn(lerp3([s * 1.31, 2.7, 0.35], [s * 0.42, 3.02, 1.28], 0.5), unit([-s * 0.89, 0.32, 0.93]), [[0.27, -0.18], [0.31, -0.14, BRONZE[0]], [0.27, 0.2, BRONZE[1]], [0.22, 0.22, BRONZE[0]]], { sides: 9, stuff: SKIN.BRASS });
    K.orb([s * 1.33, 2.69, 0.34], [0.33, 0.31, 0.35], BRONZE[1], { rows: 5, sides: 9, stuff: SKIN.BRASS });
    // The hand, its fingers closed over the other.
    block(K, s * 0.21 - 0.2, 2.98, 1.3, s * 0.21 + 0.2, 3.22, 1.62, pale[2], { b: 0.06, all: true, ends: 'ab' });
    for (let k = 0; k < 4; k++) K.bar([s * (0.1 + k * 0.085), 3.2, 1.6], [s * (0.08 + k * 0.08), 3.0, 1.7], 0.075, 0.09, shade(pale[2], 1 - k * 0.03), { stuff: S, up: [0, 0.4, 1] });
    // Thigh, shin, knee and boot.
    limb([[s * 0.58, 1.72, 0.0], [s * 0.68, 1.76, 0.6], [s * 0.76, 1.72, 1.12]], [0.48, 0.4], 9, pale[1]);
    limb([[s * 0.76, 1.7, 1.12], [s * 0.78, 1.0, 1.16], [s * 0.78, 0.4, 1.12]], [0.38, 0.29], 9, pale[1]);
    K.turn([s * 0.765, 1.72, 1.2], unit([0, 0.3, 1]), [[0.42, 0], [0.39, 0.16, BRONZE[0]], [0.22, 0.31, (j) => BRONZE[j % 5 === 1 ? 2 : 1]], [0, 0.36, BRONZE[1]]], { sides: 10, stuff: SKIN.BRASS });
    part([[-0.25, 0.25, 1.0, 1.86], [-0.25, 0.25, 1.02, 1.9], [-0.18, 0.18, 0.98, 1.62]].map(([a, b, z0, z1], k) => rect(b - a, z1 - z0, 0.28 + [0, 0.17, 0.42][k], 0.08, s * 0.8, (z0 + z1) / 2)), pale[0]);
    for (let k = 0; k < 2; k++) K.bar([s * 0.8 - 0.3, 0.86 + k * 0.42, 1.44 - k * 0.03], [s * 0.8 + 0.3, 0.86 + k * 0.42, 1.44 - k * 0.03], 0.1, 0.05, BRONZE[0], { stuff: SKIN.BRASS, up: [0, 0, 1] });
  }
  // The sword, point down between his feet, fire in its fuller.
  K.in([0, 3.42, 1.54], { pitch: Math.PI }, () => {
    K.turn([0, 0, 0], 'y', [[0, -0.16], [0.16, -0.1, BRONZE[1]], [0.21, 0.02, BRONZE[0]], [0.13, 0.12, BRONZE[1]]], { sides: 8, stuff: SKIN.BRASS });
    K.rod([0, 0.1, 0], [0, 0.72, 0], 0.11, 0x4a3828, { sides: 7, stuff: SKIN.LEATHER, ends: '' });
    loft(K, [rect(1.44, 0.24, 0.72, 0.05), rect(1.5, 0.3, 0.82, 0.05), rect(1.36, 0.24, 0.94, 0.05)], (k, j) => BRONZE[(j + k) % 2], { stuff: SKIN.BRASS, ends: 'ab' });
    const blade = [[0.23, 0.92], [0.21, 2.7], [0.02, 3.14]];
    loft(K, blade.map(([w, y]) => [[w, y, 0], [0.05, y, w ? 0.07 : 0], [-0.05, y, w ? 0.07 : 0], [-w, y, 0], [-0.05, y, -0.07], [0.05, y, -0.07]]), (k, j) => shade(0x8d969b, j % 3 === 1 ? 0.62 : j % 2 ? 0.92 : 1.08), { stuff: SKIN.IRON });
    for (const z of [-1, 1]) for (let k = 0; k < 4; k++) G.face([[0.032, 1.04 + k * 0.42, z * 0.078], [-0.032, 1.04 + k * 0.42, z * 0.078], [-0.032, 1.36 + k * 0.42, z * 0.078], [0.032, 1.36 + k * 0.42, z * 0.078]], [0, 0, z], GRAVE[k % 2], { rims: null });
  });
  // The neck, his beard in three plaits, and the skull he wears.
  part([ring(4.0, 0.42, 0.4, -0.08, 9), ring(4.55, 0.36, 0.36, 0.02, 9)], pale[0], { ends: '' });
  for (const [x, y] of [[-0.24, 3.2], [0.24, 3.2], [0, 2.86]]) K.line([[x * 0.8, 4.3, 0.42], [x, 3.9, 0.6], [x * 0.96, (3.9 + y) / 2, 0.66], [x * 0.8, y, 0.62]], (t) => 0.17 - Math.abs(t - 0.4) * 0.12 - t * 0.05, (t, j) => shade(pale[2], j % 2 ? 1.1 : 0.84), { sides: 6, stuff: S });
  stagSkull(K, G, [0, 4.78, 0.06], 1.34, { horn: 0.66, seed, stone: 0x8b948a });
  return done();
}

/**
 * A king on his bier: linen-wrapped on a slab of stone, crowned, his hands on his sword, his shield against the side,
 * coin and cups about him and candles burned down at his head and feet. It lies along x, its good side to +z.
 */
export function buildKingBier(seed) {
  const [K, G, done] = pair(seed);
  const e = seed % 2 ? 1 : -1;
  const X = (x) => x * e;
  const r = (a, b = 0) => hash3(a, b, seed, 896);
  const slab3 = (w, d, y0, y1, c) => loft(K, [rect(w * 2, d * 2, y0, 0.12), rect(w * 2, d * 2, y1 - 0.05, 0.12), rect(w * 2 - 0.1, d * 2 - 0.1, y1, 0.1)], (k, j) => shade(c, 0.92 + r(k * 9 + j, 1) * 0.16), { stuff: SKIN.STONE });
  slab3(2.4, 1.1, -0.1, 0.18, SARSEN[1]);
  slab3(1.88, 0.74, 0.18, 0.4, SARSEN[3]);
  slab3(2.18, 0.96, 0.4, 0.8, SARSEN[2]);
  // The running line along its side, alight.
  for (const z of [-1, 1]) engrave(K, G, (x, y, out = 0) => [x, y, 0.96 + out], z > 0 ? zigzag(-2.0, 2.0, 0.58, 0.07, 26) : [[-2, 0.58], [2, 0.58]], z > 0 ? 0.07 : 0.02, { lit: z > 0, seed });
  pad(K, [X(-1.7), 0.18, 0.96], [0.4, 0.14], seed, 0.08);
  pad(K, [X(1.9), 0.79, -0.7], [0.3, 0.24], seed + 1, 0.07);
  // The body, wound in linen: shoulders, hips, feet, each turn of the cloth lying over the last.
  const body = [[-1.36, 1.05, 0.17, 0.14], [-1.12, 1.08, 0.46, 0.2], [-0.76, 1.13, 0.52, 0.26], [-0.3, 1.09, 0.4, 0.23], [0.16, 1.07, 0.42, 0.22], [0.66, 1.05, 0.33, 0.2], [1.16, 1.02, 0.25, 0.17], [1.5, 1.06, 0.24, 0.21], [1.7, 1.13, 0.2, 0.25], [1.82, 1.13, 0.1, 0.16]];
  const mid = (x) => {
    const k = Math.max(0, Math.min(body.length - 2, body.findIndex((b) => b[0] > x) - 1));
    const [a, b] = [body[k], body[k + 1]];
    const t = (x - a[0]) / (b[0] - a[0]);
    return a.map((v, i) => v + (b[i] - v) * t);
  };
  const round = (x, grow = 1) => {
    const [, y, rz, ry] = mid(x);
    return Array.from({ length: 10 }, (_, j) => {
      const a = (j / 10) * TAU;
      return [X(x), y + Math.sin(a) * ry * grow, Math.cos(a) * rz * grow];
    });
  };
  loft(K, body.map((b, k) => round(Math.min(1.819, b[0] + 0.0005), k % 2 ? 1 : 0.98)), (k, j) => shade(LINEN[(k + (j >> 2)) % 3], 0.86 + r(k * 11 + j, 2) * 0.12), { stuff: SKIN.CLOTH, ends: 'ab', sharp: 0.5 });
  for (let k = 0; k < 11; k++) {
    const x = -1.02 + k * 0.26;
    const [A, B] = [round(x + 0.03 * (k % 2), 1.035), round(Math.min(1.8, x + 0.13), 1.045)].map((R, q) => R.map(([a, b, c], j) => [a + X(Math.sin((j / 10) * TAU + k) * 0.035), b, c]));
    loft(K, [A, B], (q, j) => shade(LINEN[k % 3], 1.02 + (j % 2) * 0.06), { stuff: SKIN.CLOTH, ends: '', sharp: 0.4 });
  }
  // His skull on a folded cloth, the crown on it.
  K.box(X(-1.58) - 0.26, 0.79, -0.3, X(-1.58) + 0.26, 0.92, 0.3, 0x7f342b, { stuff: SKIN.CLOTH, rims: [1, 1, 1, 1] });
  K.in([X(-1.56), 1.14, 0], { yaw: e * Math.PI / 2, pitch: -Math.PI / 2 + 0.34 }, () => {
    deadHead(K, [0, 0, 0], 0.27, 0, seed, { glow: null });
    K.turn([0, 0.13, -0.02], 'y', [[0.27, 0], [0.285, 0.01, GOLD], [0.29, 0.1, GOLD], [0.265, 0.1, shade(GOLD, 0.8)]], { sides: 12, stuff: SKIN.BRASS });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.26;
      const [c, s] = [Math.sin(a) * 0.28, Math.cos(a) * 0.28 - 0.02];
      K.line([[c, 0.21, s], [c * 1.06, 0.32, s * 1.06], [c * 1.02 + 0.04 * Math.cos(a), 0.42, s * 1.02 - 0.04 * Math.sin(a)]], (t) => 0.036 - t * 0.024, shade(GOLD, 1.08), { sides: 4, stuff: SKIN.BRASS });
    }
  });
  // The sword along him, his arms crossed over its hilt.
  K.in([X(-1.0), 1.43, 0], { roll: e * -Math.PI / 2 - e * 0.045, yaw: 0 }, () => K.in([0, 0, 0], Math.PI / 2, () => sword(K, { len: 1.9, wide: 0.15, blade: 0x939ca1, hilt: GOLD, grip: 0x4a3020, gem: 0x2f8f6a })));
  for (const z of [-1, 1]) {
    K.line([[X(-0.88), 1.2, z * 0.48], [X(-0.46), 1.32, z * 0.42], [X(-0.62), 1.44, z * 0.06]], (t) => 0.15 - t * 0.05, (t, j) => shade(LINEN[(j + 1) % 3], 0.94 + (Math.round(t * 6) % 2) * 0.1), { sides: 7, stuff: SKIN.CLOTH });
    for (let k = 0; k < 4; k++) K.bar([X(-0.72 + k * 0.05), 1.5, z * 0.12], [X(-0.72 + k * 0.05), 1.5, z * -0.02], 0.034, 0.04, HORN[2], { stuff: SKIN.BONE });
  }
  // His shield, leant on the slab, and what the living left him.
  K.in([X(0.7), 0.76, 1.2], { pitch: -0.3 }, () => shield(K, { r: 0.62, paint: (k) => (k % 3 === 1 ? 0xb9ae96 : shade(0x8c3a2e, 0.94 + (k % 2) * 0.12)), rim: BRONZE[0], boss: BRONZE[1] }));
  K.in([X(-0.46), 0, 1.3], 0, () => {
    K.next();
    K.of(SKIN.BRASS).mound(0, 0, [0.5, 0.26], 0.2, [GOLD, shade(GOLD, 0.8), shade(GOLD, 1.14)], { seed, rings: 2, sides: 9, rough: 0.4 });
    K.of();
    for (let k = 0; k < 16; k++) {
      const [a, q] = [r(k, 3) * TAU, Math.sqrt(r(k, 4)) * 0.94];
      K.disc([Math.cos(a) * 0.54 * q, 0.03 + (1 - q * q) * 0.19, Math.sin(a) * 0.3 * q], unit([(r(k, 5) - 0.5) * 1.2, 1, (r(k, 6) - 0.2) * 0.9]), 0.062, shade(GOLD, 0.94 + r(k, 7) * 0.3), { sides: 7, stuff: SKIN.BRASS });
    }
  });
  const cup = (x, z, s, lying) => K.in([X(x), lying ? 0.1 * s : 0, z], lying ? { yaw: 0.7, roll: Math.PI / 2 } : 0, () => K.turn([0, 0, 0], 'y', [[0.13 * s, 0], [0.12 * s, 0.03 * s, GOLD], [0.035 * s, 0.08 * s, GOLD], [0.035 * s, 0.22 * s, GOLD], [0.15 * s, 0.32 * s, shade(GOLD, 1.1)], [0.17 * s, 0.52 * s, GOLD], [0.14 * s, 0.5 * s, 0x5a2a20], [0, 0.36 * s, 0x5a2a20]], { sides: 9, stuff: SKIN.BRASS }));
  cup(-1.06, 1.28, 1, false);
  cup(-0.02, 1.4, 0.7, true);
  [[-2.02, 0.64, 0.5], [-1.92, 0.84, 0.3], [-2.06, -0.62, 0.6], [2.0, 0.68, 0.42], [2.06, 0.46, 0.6], [1.98, -0.66, 0.42]].forEach(([x, z, h], k) => taper(K, G, [X(x), 0.79, z], h, 0.085, TALLOW, { size: 0.2, seed: seed * 5 + k }));
  return done();
}

/** Bones laid up in the wall: a corbelled recess, its shelves stacked with long bones and rows of skulls, a candle or two among them. Its back is to -z. */
export function buildBoneNiche(seed) {
  const [K, G, done] = pair(seed);
  const r = (a, b = 0) => hash3(a, b, seed, 897);
  const [Z0, Z1] = [-0.28, 0.92];
  const mouth = (y) => (y < 2.1 ? 1.0 : Math.max(0, 1.0 - ((y - 2.1) / 0.095) ** 1.35 * 0.056));
  const outer = (y) => 1.38 - Math.max(0, y - 2.4) * 0.5;
  // The recess behind, dark, its back wall roughly laid.
  K.next();
  K.of(SKIN.STONE);
  K.face([[-1.1, 0.3, -0.06], [1.1, 0.3, -0.06], [1.1, 2.6, -0.06], [0, 3.3, -0.06], [-1.1, 2.6, -0.06]], [0, 0, 1], 0x262d2d);
  K.of();
  const H = 0.38;
  for (let c = 0; c < 9; c++) {
    const [y0, y1] = [c * H, (c + 1) * H - 0.014];
    const [m, o] = [c === 0 ? 0 : mouth(y0 + H * 0.4), outer(y0 + H * 0.5)];
    const one = (x0, x1, k) => {
      const tone = shade(SARSEN[(c * 3 + k) % 4], 0.88 + r(c * 9 + k, 1) * 0.3);
      const out = Z1 + (r(c * 9 + k, 2) - 0.5) * 0.09;
      K.in([(x0 + x1) / 2, y0, 0], (r(c * 9 + k, 3) - 0.5) * 0.04, () => block(K, (x0 - x1) / 2, 0, Z0, (x1 - x0) / 2, y1 - y0, out, tone, { b: 0.035, all: true, stuff: SKIN.STONE }));
    };
    if (m < 0.12) {
      const cut = (r(c, 4) - 0.5) * 0.5;
      one(-o, cut - 0.008, 0);
      one(cut + 0.008, o, 1);
    } else for (const s of [-1, 1]) {
      const w = o + (r(c, 5 + s) - 0.5) * 0.14;
      if (w - m > 0.72) {
        const cut = m + (w - m) * (0.4 + r(c, 8 + s) * 0.2);
        one(...(s < 0 ? [-cut, -m] : [m, cut]), 2 + s);
        one(...(s < 0 ? [-w, -cut - 0.014] : [cut + 0.014, w]), 5 + s);
      } else one(...(s < 0 ? [-w, -m] : [m, w]), 2 + s);
    }
  }
  pad(K, [0.3, 9 * H - 0.02, 0.3], [0.62, 0.4], seed, 0.12);
  pad(K, [-1.06, 7 * H - 0.02, 0.5], [0.26, 0.3], seed + 1, 0.09);
  // Two shelves: long bones stacked below, end on, a row of skulls above them.
  [0.38, 1.43].forEach((y, q) => {
    block(K, -1.02, y + 0.47, -0.05, 1.02, y + 0.58, 0.82 + q * 0.02, shade(SARSEN[2], 1.05), { b: 0.02, ends: 'ab' });
    for (let row = 0; row < 3; row++) for (let k = 0; k < 7 - (row % 2); k++) {
      if (r(q * 50 + row * 9 + k, 10) < 0.06) continue;
      const [x, yy, z] = [-0.8 + (k + (row % 2) * 0.5) * 0.267, y + 0.08 + row * 0.15, 0.72 + r(q * 50 + row * 9 + k, 11) * 0.12];
      const c = [HORN[2], 0xd2c6a2, 0xc0b28c][(k + row * 2 + q) % 3];
      K.rod([x, yy, 0.0], [x, yy, z - 0.02], 0.048, shade(c, 0.86), { sides: 5, stuff: SKIN.BONE, ends: '' });
      for (const s of [-1, 1]) K.orb([x + s * 0.052, yy + s * 0.012, z], [0.062, 0.06, 0.055], c, { rows: 3, sides: 6, stuff: SKIN.BONE });
    }
    for (let k = 0; k < 4; k++) if (r(k, 12 + q) > 0.14) deadHead(K, [-0.72 + k * 0.48 + (r(k, 14 + q) - 0.5) * 0.08, y + 0.77, 0.52 + (k % 2) * 0.08], 0.2, (r(k, 16 + q) - 0.5) * 0.9, seed * 5 + k + q * 4, { jaw: r(k, 18 + q) > 0.5 });
  });
  for (const [x, y] of [[0.68, 2.01], [-0.68, 0.96]]) if (hash3(Math.round(x * 9), 1, 1, seed) > 0.22) taper(K, G, [x, y, 0.76], 0.36, 0.06, TALLOW, { size: 0.17, seed });
  return done();
}

/** A ship the kings were sent off in, drawn up into the hill: clinker planks, a stag's head for its prow, shields along its side. It lies along x, prow to +x. */
export function buildGraveShip(seed = 1) {
  const [K, G, done] = pair(seed);
  const W = SKIN.WOOD;
  const OAK = [0x6d5138, 0x5c432e, 0x7a5d41, 0x4f3a28];
  const r = (a, b = 0) => hash3(a, b, seed, 898);
  const end = (t) => Math.abs(t - 0.5) * 2;
  const rail = (t) => 2.47 + end(t) ** 2.6 * 2.21;
  const keel = (t) => 0.39 + end(t) ** 3 * 1.69;
  const wide = (t) => 0.06 + Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) ** 0.62 * 1.95;
  const at = (t, v, s, out = 0) => [-5.98 + 10.66 * t, keel(t) + (rail(t) - keel(t)) * v, s * (wide(t) * Math.sqrt(Math.min(1, v * 1.25 + 0.05)) + out)];
  const [N, M] = [7, 16];
  // Rotted through amidships on the near side.
  const gone = (i, k, s) => s > 0 && k > 1 && k < N - 1 && i > 1 && i < M - 2 && vnoise(i * 0.8 + 2, k * 0.7, seed + 3) > 0.66;
  for (const s of [-1, 1]) for (let k = 0; k < N; k++) for (let i = 0; i < M; i++) {
    const [v0, v1] = [k / N, (k + 1) / N];
    const [t0, t1] = [i / M, (i + 1) / M];
    const mid = at((t0 + t1) / 2, (v0 + v1) / 2, s);
    const out = [(t0 + t1 - 1) * 0.5, v0 < 0.4 ? -0.6 : 0, s];
    K.next();
    K.of(W, 'x');
    if (gone(i, k, s)) {
      K.face([at(t0, v0, s, -0.2), at(t1, v0, s, -0.2), at(t1, v1, s, -0.2), at(t0, v1, s, -0.2)], out, 0x1d1712);
      K.of();
      continue;
    }
    // Each strake laps over the one below; beside a hole its end is broken off short.
    const rag = (j, e) => (gone(j, k, s) ? e * (0.1 + r(i * 9 + k, s + 2) * 0.3) / M : 0);
    const [a, b] = [t0 + rag(i - 1, -1), t1 + rag(i + 1, 1)];
    const run = Math.floor((i + k * 3) / 4);
    const c = shade(pick(OAK, run * 9 + k + (s > 0 ? 40 : 0), seed), 0.9 + r(run, k + 3) * 0.24);
    const P = [at(a, v0, s, 0.05), at(b, v0, s, 0.05), at(b, v1, s, 0.005), at(a, v1, s, 0.005)];
    K.face(P, out, c, { rims: [1, (i + k * 3) % 4 === 3 ? -1 : 0, 0, (i + k * 3) % 4 === 0 ? -1 : 0] });
    K.face([P[0], P[1], at(b, v0, s, -0.02), at(a, v0, s, -0.02)], [0, -1, 0], shade(c, 0.6));
    if (gone(i, k + 1, s)) K.face([P[3], P[2], at(b, v1, s, -0.06), at(a, v1, s, -0.06)], [0, 1, 0], shade(c, 1.1));
    for (const [q, e] of [[b, 1], [a, -1]]) if (rag(i + e, 1)) K.face([at(q, v0, s, 0.05), at(q, v1, s, 0.005), at(q, v1, s, -0.06), at(q, v0, s, -0.02)], [e, 0, 0], shade(c, 1.2), { stuff: SKIN.END, grain: [0, 1, 0] });
    if (k === N - 1 || k === N - 2) K.face([at(a, v0, s, -0.05), at(b, v0, s, -0.05), at(b, v1, s, -0.06), at(a, v1, s, -0.06)], go([0, 0, 0], out, -1), shade(c, 0.72));
    K.of();
    // Clench nails along the lap.
    if ((i + k) % 2 === 0) K.turn(go(at((t0 + t1) / 2, v0 + 0.03, s, 0.05), [0, 0, s], 0), [0, 0, s], [[0.045, 0], [0.03, 0.025, BRONZE[1]], [0, 0.03, BRONZE[1]]], { sides: 5, stuff: SKIN.BRASS });
  }
  for (const s of [-1, 1]) for (let i = 0; i < M; i++) K.bar(at(i / M, 1.012, s, 0), at((i + 1) / M, 1.012, s, 0), 0.24, 0.13, shade(OAK[2], 1 + (i % 3) * 0.07), { stuff: W, skip: 'nf' });
  for (let i = 0; i < M; i++) K.bar(add(at(i / M, 0, 0), [0, -0.06, 0]), add(at((i + 1) / M, 0, 0), [0, -0.06, 0]), 0.24, 0.3, OAK[3], { stuff: W, skip: 'nf' });
  // The sternpost, wound in at its head like the Stag's sign.
  K.line([[-5.86, 2.0, 0], [-6.06, 3.4, 0], [-6.12, 4.7, 0], [-5.92, 5.5, 0], [-5.5, 5.72, 0], [-5.24, 5.42, 0], [-5.36, 5.12, 0], [-5.6, 5.18, 0]], (t) => 0.23 - t * 0.13, (t, j) => shade(OAK[j % 2 ? 0 : 3], 1.04), { sides: 7, stuff: W });
  // What fills her: earth, moss on it, and the glint of what lies in it.
  const top = (t, v) => 1.72 + vnoise(t * 13, v * 5, seed) * 0.5 + end(t) ** 3 * 1.3;
  const E = (i, j) => {
    const [t, u] = [0.05 + (i / 14) * 0.9, (j / 5) * 2 - 1];
    return [-5.98 + 10.66 * t, top(t, u) + (Math.abs(u) > 0.9 ? 0.1 : 0), u * (wide(t) * 0.97 - 0.05)];
  };
  K.next();
  K.of(SKIN.EARTH);
  for (let i = 0; i < 14; i++) for (let j = 0; j < 5; j++) {
    const P = [E(i, j), E(i + 1, j), E(i + 1, j + 1), E(i, j + 1)];
    const c = r(i * 7 + j, 5) > 0.78 ? MOSS[(i + j) % 3] : shade(PEAT[(i * 3 + j) % 3], 1 + r(i * 7 + j, 6) * 0.3);
    K.face([P[0], P[1], P[2]], [0, 1, 0], c, { rims: null });
    K.face([P[0], P[2], P[3]], [0, 1, 0], shade(c, 1.06), { rims: null });
  }
  K.of();
  const lay = (t, u, up = 0) => [-5.98 + 10.66 * t, top(t, u) + up, u * wide(t) * 0.97];
  for (let k = 0; k < 18; k++) K.disc(lay(0.5 + r(k, 7) * 0.3, r(k, 8) * 0.9 - 0.1, 0.05), unit([r(k, 9) - 0.5, 1, r(k, 10) - 0.2]), 0.09, shade(GOLD, 0.94 + r(k, 11) * 0.3), { sides: 7, stuff: SKIN.BRASS });
  K.in(lay(0.62, 0.3, 0.02), { roll: 0.5 }, () => K.turn([0, 0, 0], 'y', [[0.12, 0], [0.04, 0.08, GOLD], [0.04, 0.2, GOLD], [0.19, 0.32, shade(GOLD, 1.1)], [0.21, 0.52, GOLD], [0.17, 0.5, 0x3a2a14], [0, 0.36, 0x3a2a14]], { sides: 9, stuff: SKIN.BRASS }));
  deadHead(K, lay(0.72, -0.1, 0.16), 0.24, 1.0, seed);
  for (const [t, u] of [[0.24, 0.3], [0.82, -0.3], [0.4, -0.5]]) heather(K, lay(t, u), 0.36, { n: 6, bloom: 2, seed: seed + Math.round(t * 20) });
  // Shields hung along the rail, by turns red and pale.
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) {
    if (hash3(k, s + 2, 9, seed) < 0.2) continue;
    const t = (18 + k * 9.6) / 82;
    const [a, b] = [at(t - 0.03, 0.9, s, 0.1), at(t + 0.03, 0.9, s, 0.1)];
    const n = [-(b[2] - a[2]) * s, 0, (b[0] - a[0]) * s];
    K.in([a[0] + 0.32, 2.36 + end(t) ** 2.6 * 1.1, (a[2] + b[2]) / 2 + s * 0.05], { yaw: Math.atan2(n[0], n[2]), pitch: -0.12 }, () => shield(K, { r: 0.62, paint: (q) => ((k + (s > 0 ? 0 : 1)) % 2 ? shade(0x8c3a2e, 0.92 + (q % 2) * 0.14) : shade(0xb4a98f, 0.92 + (q % 2) * 0.12)), rim: BRONZE[0], boss: BRONZE[1], sides: 14 }));
  }
  // The mast, snapped, its yard down across her and a rag of sail on it.
  drift(K, [[-0.9, 1.4, 0], [-0.82, 3.4, 0], [-0.62, 5.5, 0]], 0.21, 0.16, OAK[0]);
  for (let k = 0; k < 5; k++) K.bar([-0.62 + Math.cos(k * 1.26) * 0.08, 5.4, Math.sin(k * 1.26) * 0.08], [-0.6 + Math.cos(k * 1.26) * 0.13, 5.74 + r(k, 12) * 0.3, Math.sin(k * 1.26) * 0.12], 0.09, 0.07, 0xa07c54, { stuff: W, to: [0.02, 0.02], skip: 'n' });
  band(K, [-0.76, 4.2, 0], 0.2, 0.04, 0.12, IRON, { sides: 8 });
  const [y0, y1] = [[-2.9, 5.25, 0.32], [1.8, 3.05, 0.3]];
  drift(K, [y0, lerp3(y0, y1, 0.5), y1], 0.11, 0.09, OAK[2]);
  lash(K, lerp3(y0, y1, 0.44), unit(sub(y1, y0)), 0.16, 4, { color: 0x9a865e, thick: 0.035 });
  const long = (i) => 1.3 + vnoise(i * 0.5, 1, seed) * 1.5;
  K.cloth(12, 6, (i, j) => {
    const p = lerp3(y0, y1, 0.1 + (i / 12) * 0.76);
    const v = j / 6;
    return [p[0] + 0.05 * Math.sin(j), Math.max(p[1] - long(i) * v, 1.86), p[2] + Math.sin(i * 1.8) * 0.12 * (0.3 + v) + v * 0.14];
  }, (i, j) => (j > 1 && (j > 2 + r(i, 13) * 5 || r(i * 7 + j, 14) > 0.9) ? null : shade(LINEN[(i >> 1) % 3], 1.02 - j * 0.045)), { out: [0, 0, 1], thin: 0.012, seams: true });
  for (let k = 0; k < 5; k++) lash(K, lerp3(y0, y1, 0.12 + k * 0.18), unit(sub(y1, y0)), 0.12, 1, { color: 0x9a865e, thick: 0.03 });
  // The prow: a neck of oak carved in rings, and the skull it carries, looking out over the bow.
  const neck = curve([[4.3, 2.5, 0], [5.0, 3.9, 0], [5.46, 5.7, 0], [5.3, 7.2, 0]], 4);
  K.line(neck, (t) => 0.46 - t * 0.08 + (Math.round(t * 12) % 3 === 0 ? 0.04 : 0), (t, j) => shade(OAK[Math.round(t * 12) % 3 === 0 ? 3 : 0], 0.94 + (j % 2) * 0.12), { sides: 9, stuff: W });
  for (const k of [4, 7, 10]) band(K, neck[k], 0.44, 0.05, 0.12, BRONZE[0], { sides: 10, stuff: SKIN.BRASS, axis: unit(sub(neck[k + 1], neck[k])) });
  stagSkull(K, G, [5.33, 7.4, 0], 1.56, { yaw: Math.PI / 2, horn: 0.8, seed });
  return done();
}

/* ------------------------------------------------------------ smaller things ------------------------------------------------------------ */

/** A shrine to the Stag at the wayside: its skull on a post, linen hung from the antlers, bones and bells on cords, a lantern on each side. It faces +z. */
export function buildStagTotem(seed) {
  const [K, G, done] = pair(seed);
  root(K, [[0, -0.2, 0], [0.05, 0.9, 0.02], [-0.02, 2.0, 0], [0, 3.1, 0]], 0.2, 0.16, seed);
  const bar = root(K, [[-1.16, 2.62, 0.04], [-0.4, 2.76, 0.0], [0.4, 2.74, 0.02], [1.16, 2.58, 0.04]], 0.11, 0.09, seed + 1, 2);
  lash(K, [0, 2.75, 0.02], [0, 1, 0], 0.2, 4, { color: ROOT[1], thick: 0.035 });
  K.of(SKIN.STONE);
  sarsen(K, { w: 0.6, d: 0.5, h: 0.34, seed, bands: 2, head: 0.2 });
  boulder(K, [0.5, 0.04, 0.22], [0.36, 0.26, 0.32], seed);
  boulder(K, [-0.46, 0.02, 0.3], [0.28, 0.2, 0.26], seed + 2);
  pad(K, [-0.1, 0.02, 0.52], [0.5, 0.24], seed, 0.1);
  heather(K, [0.62, 0, -0.3], 0.36, { n: 6, bloom: 3, seed });
  stagSkull(K, G, [0, 3.4, 0.24], 1.12, { horn: 0.94, tines: 6, seed });
  for (const [x, y] of [[-1.0, 2.55], [1.0, 2.52]]) {
    lash(K, [x, y + 0.1, 0.04], [1, 0, 0], 0.11, 2, { color: ROOT[1], thick: 0.03 });
    K.line([[x, y + 0.04, 0.04], [x, y - 0.1, 0.04]], 0.02, IRON, { sides: 4, stuff: SKIN.IRON });
    graveLamp(K, G, [x, y - 0.08, 0.04], 0.86, 6);
  }
  [[-0.72, 1.6, 0.42], [0.3, 1.95, 0.4], [-0.16, 1.2, 0.34]].forEach(([x, len, w], k) => {
    const t = (v) => bar[Math.max(0, Math.min(bar.length - 1, Math.round(((v + 1.16) / 2.32) * (bar.length - 1))))][1] - 0.02;
    rag(K, [x, t(x), 0.13], [x + w, t(x + w), 0.13], len, [0, 0, 1], seed + k, { nu: 3, tones: k === 1 ? [0x8a3a30, 0x7a322a, 0x96443a] : LINEN });
  });
  // Bells and bones on cords.
  for (let k = 0; k < 3; k++) {
    const [x, y] = [-0.24 + k * 0.24, 2.16 - k * 0.2];
    K.line([[x, 2.7, 0.16], [x, y + 0.12, 0.3]], 0.014, ROOT[1], { sides: 3, ends: false });
    if (k === 1) K.bar([x - 0.1, y + 0.1, 0.3], [x + 0.1, y + 0.04, 0.31], 0.05, 0.05, HORN[2], { stuff: SKIN.BONE });
    else K.turn([x, y - 0.06, 0.3], 'y', [[0.1, 0], [0.095, 0.03, BRONZE[1]], [0.07, 0.12, BRONZE[0]], [0.03, 0.18, BRONZE[1]], [0, 0.19, BRONZE[1]]], { sides: 7, stuff: SKIN.BRASS });
  }
  return done();
}

/** Skulls, tines and grave goods in a heap. */
export function buildSkullHeap(seed) {
  const [K, , done] = pair(seed);
  const r = (a, b = 0) => hash3(a, b, seed, 899);
  peat(K, [1.36, 1.26], 0.66, seed, { rough: 0.16, shape: (t) => (1 - t) ** 1.2 + (t < 0.95 ? 0.1 : 0) });
  for (let k = 0; k < 15; k++) {
    const a = k * 2.4 + seed;
    const out = 1.03 * Math.sqrt((k + 0.4) / 15);
    const y = 0.28 + (1 - out / 1.08) * 0.56;
    const f = a + (r(k, 1) - 0.5) * 1.5;
    deadHead(K, [Math.cos(a) * out, y, Math.sin(a) * out], 0.19 + r(k, 2) * 0.045, Math.atan2(Math.cos(f), Math.sin(f)), seed * 7 + k, { bone: BONES[k % 3 === 1 ? 'old' : 'fresh'], jaw: r(k, 3) > 0.45, pitch: (r(k, 4) - 0.35) * 0.7 });
  }
  // Long bones between them.
  K.of(SKIN.BONE);
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4 + 1.1 + seed;
    const b = a + 1.2 + r(k, 5);
    const p = [Math.cos(a) * 0.86, 0.26 + r(k, 6) * 0.1, Math.sin(a) * 0.82];
    K.next();
    longBone(K, p, add(p, [Math.cos(b) * 0.46, 0.1 - r(k, 7) * 0.2, Math.sin(b) * 0.46]), 0.045, { bone: BONES.old, seed: seed + k });
  }
  K.of();
  // Antlers thrown on top, and a gold ring or two gone astray.
  for (let k = 0; k < 3; k++) {
    const a = k * 2.2 + seed * 1.7;
    K.in([Math.sin(a) * -0.5, 0.8, Math.cos(a) * -0.5], { yaw: a, pitch: 1.12 + k * 0.1 }, () => antler(K, [0, 0, 0], k % 2 ? 1 : -1, 0.46, { tines: 4, seed: seed + k }));
  }
  for (let k = 0; k < 6; k++) {
    const a = r(k, 8) * TAU;
    K.disc([Math.cos(a) * 1.0, 0.16 + r(k, 9) * 0.05, Math.sin(a) * 0.94], unit([Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8]), 0.05, GOLD, { sides: 6, stuff: SKIN.BRASS });
  }
  return done();
}

/** Corpse-candles run together on a flat stone. */
export function buildCandleStone(seed) {
  const [K, G, done] = pair(seed);
  const r = (a, b = 0) => hash3(a, b, seed, 894);
  const N = 9;
  const edge = (s, y, k) => Array.from({ length: N }, (_, j) => {
    const a = ((j + (r(j, 1) - 0.5) * 0.5) / N) * TAU;
    const q = s * (1 + (r(j, 2) - 0.5) * 0.24 + (r(j, 3 + k) - 0.5) * 0.06);
    return [Math.cos(a) * 0.64 * q, y + (r(j, 7 + k) - 0.5) * 0.03, Math.sin(a) * 0.56 * q];
  });
  loft(K, [edge(1.04, -0.05, 0), edge(1, 0.11, 1), edge(0.88, 0.19, 2)], (k, j) => shade(SARSEN[(j + seed) % 4], 0.84 + r(j, 9 + k) * 0.24), { end: SARSEN[2], sharp: 0.985 });
  pad(K, [-0.44, 0.13, -0.2], [0.2, 0.17], seed, 0.06);
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4;
    const out = 0.4 * Math.sqrt(k / 9);
    const h = 0.2 + Math.floor(r(k, 11) * 8) * 0.075;
    taper(K, G, [Math.cos(a) * out, 0.18, Math.sin(a) * out * 0.85], h, 0.052 + r(k, 12) * 0.022, TALLOW, { size: 0.15, seed: seed * 9 + k, sides: 6 });
  }
  // Their wax, run together over the stone and down its edge.
  K.next();
  K.of(SKIN.BONE).mound(0, 0, [0.44, 0.38], 0.05, [0xe6dfc6, 0xd9d1b4, 0xefe9d4], { seed, rings: 1, sides: 11, y: 0.18, rough: 0.5 });
  K.of();
  for (let k = 0; k < 3; k++) {
    const a = 0.5 + k * 0.9 + seed;
    const p = (q, y) => [Math.cos(a) * 0.64 * q, y, Math.sin(a) * 0.56 * q];
    K.line([p(0.6, 0.21), p(0.93, 0.18), p(1.04, 0.1), p(1.07, 0.03)], (t) => 0.034 - t * 0.012, 0xe2dabe, { sides: 4, stuff: SKIN.BONE });
  }
  return done();
}

/** Swords the dead were buried with, standing where they were driven in, cloth still knotted on the hilts. */
export function buildGraveSwords(seed) {
  const [K, , done] = pair(seed);
  peat(K, [0.78, 0.76], 0.2, seed);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1 + seed;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const h = 1.14 + Math.floor(hash3(k, 1, 1, seed) * 5) * 0.095;
    // Point down in the ground, each leaning its own way out.
    const lean = 0.12 * (k + 0.4);
    const d = unit([c * lean, 1, s * lean]);
    const guard = go([c * 0.42, 0, s * 0.42], d, h);
    const at = go(guard, d, 0.3);
    K.in(at, { yaw: Math.atan2(d[0], d[2]), pitch: Math.PI + Math.acos(d[1]) }, () => K.in([0, 0, 0], a * 0.7 + k, () => sword(K, { len: h + 0.4, wide: 0.13, blade: [0x8f979c, 0x9a9088, 0x858e94][k], hilt: BRONZE[(k + seed) % 2], grip: 0x5a3a26, gem: k === 1 ? 0x2f8f6a : 0 })));
    if (k !== 1) {
      const [p, f] = [go(guard, d, 0.03), [s, 0, -c]];
      const cloth = k ? LINEN : [0x8a342b, 0x742a24, 0x9a4036];
      rag(K, go(p, f, -0.03), go(p, f, 0.22), 0.72, [c, 0, s], seed + k, { nu: 3, nv: 5, tones: cloth });
      K.orb(go(p, f, 0.04), [0.06, 0.05, 0.06], cloth[0], { rows: 4, sides: 6, stuff: SKIN.CLOTH });
    }
  }
  boulder(K, [0.1, 0.12, 0.3], [0.17, 0.13, 0.15], seed);
  boulder(K, [-0.32, 0.1, -0.26], [0.13, 0.1, 0.14], seed + 2);
  heather(K, [-0.44, 0.1, 0.36], 0.26, { n: 5, bloom: 2, seed });
  return done();
}

/** Where the hounds lie up: a ring of gnawed bone and torn linen trodden into the peat, low enough to walk across. */
export function buildHoundBed(seed) {
  const [K, , done] = pair(seed);
  const r = (a, b = 0) => hash3(a, b, seed, 900);
  K.next();
  K.of(SKIN.EARTH).mound(0, 0, 1.74, 0.17, PEAT.map((c) => shade(c, 1.12)), { seed, rings: 6, sides: 20, rough: 0.2, y: -0.02, shape: (t) => (t < 0.55 ? 0.34 : t < 0.7 ? 0.72 : t < 0.9 ? 1 : 0) });
  K.of();
  const onRing = (a, q) => [Math.cos(a) * q, q > 0.95 && q < 1.5 ? 0.17 : 0.08, Math.sin(a) * q];
  // Bracken and torn linen, trodden flat.
  for (let k = 0; k < 9; k++) {
    const a = k * 0.72 + r(k, 1) * 0.5;
    const [c, q] = [onRing(a, 0.5 + r(k, 2) * 0.86), a + 1.4 + r(k, 3)];
    const [f, s] = [[Math.cos(q), 0, Math.sin(q)], [-Math.sin(q), 0, Math.cos(q)]];
    K.cloth(4, 2, (i, j) => go(go(go(c, f, (i / 4 - 0.5) * (0.5 + r(k, 4) * 0.4)), s, (j / 2 - 0.5) * (0.24 + r(k * 5 + i, 5) * 0.12)), [0, 1, 0], 0.03 + Math.sin(i * 2 + j * 1.6 + k) * 0.02), (i) => shade(k % 4 === 1 ? 0x7c342b : LINEN[(i + k) % 3], 0.78), { out: [0, 1, 0], thin: 0.004 });
  }
  for (let k = 0; k < 16; k++) {
    const a = k * 0.41 + r(k, 6) * 0.4;
    strand(K, [onRing(a, 1.0), go(onRing(a, 1.28), [0, 1, 0], 0.06), onRing(a + 0.3, 1.62)], 0.09, [0x6d5a34, 0x5c4c2c, 0x7d6a3e][k % 3], [0, 1, 0]);
  }
  // Bones gnawed and left round the rim, a skull or two among them.
  K.of(SKIN.BONE);
  for (let k = 0; k < 20; k++) {
    const a = k * 2.4 + seed;
    const p = onRing(a, 0.98 + r(k, 7) * 0.52);
    const b = a + 1.2 + r(k, 8);
    const l = 0.24 + r(k, 9) * 0.34;
    const q = [p[0] + Math.cos(b) * l, 0.19, p[2] + Math.sin(b) * l];
    K.next();
    if (k % 4 === 3) K.line(curve([[p[0], 0.18, p[2]], [(p[0] + q[0]) / 2 + 0.08, 0.3, (p[2] + q[2]) / 2], q], 2), (t) => 0.034 - t * 0.016, HORN[2], { sides: 5, stuff: SKIN.BONE });
    else longBone(K, [p[0], 0.2, p[2]], q, 0.04, { bone: BONES[k % 3 ? 'fresh' : 'old'], seed: seed + k });
  }
  K.of();
  for (let k = 0; k < 2; k++) {
    const a = seed + k * 2.6;
    deadHead(K, add(onRing(a, 1.2), [0, 0.03, 0]), 0.15, a + 1, seed + k, { pitch: 0.4, jaw: false });
  }
  return done();
}

/** A grave under the open sky or the dome: a turfed mound ringed with kerb stones, a low stone door in its side (+z), light behind it. */
export function buildGraveMound(seed) {
  const [K, G, done] = pair(seed);
  const r = (a, b = 0) => hash3(a, b, seed, 901);
  const high = (x, z) => (1 - Math.hypot(x / 2, z / 1.5) ** 2.2) * 1.3;
  const turf = [MOSS[0], MOSS[1], 0x4c6a34, 0x627f3f];
  const [R, N] = [6, 22];
  const at = (k, j) => {
    const q = k / R;
    const a = ((j % N) + (k % 2) * 0.5) / N * TAU;
    const [x, far] = [Math.cos(a) * 2 * q, Math.sin(a) * 1.5 * q];
    // It stops short behind the door.
    const z = Math.abs(x) < 0.72 ? Math.min(far, 0.82) : far;
    return [x, Math.max(-0.06, (z < far ? Math.max(0.9, high(x, z)) * (k === R ? 0 : 1) : high(x, z)) + (k && k < R ? (vnoise(x * 2.4 + 9, z * 2.4 + 9, seed) - 0.5) * 0.22 : 0)), z];
  };
  K.next();
  K.of(SKIN.LEAF);
  for (let k = 0; k < R; k++) for (let j = 0; j < N; j++) {
    const quad = k % 2 ? [[at(k, j), at(k, j + 1), at(k + 1, j + 1)], [at(k, j + 1), at(k + 1, j + 2), at(k + 1, j + 1)]] : [[at(k, j), at(k + 1, j + 1), at(k + 1, j)], [at(k, j), at(k, j + 1), at(k + 1, j + 1)]];
    quad.forEach((P, q) => {
      if (k === 0 && q === 1) return;
      const c = shade(turf[Math.floor(vnoise(P[0][0] * 1.8 + 20, P[0][2] * 1.8 + 20, seed) * 3.99)], 0.9 + r(k * 40 + j, q) * 0.14);
      K.face(P, [P[0][0] * 0.3, 1, P[0][2] * 0.3], c, { rims: null });
    });
  }
  K.of();
  // Kerb stones round its foot, set on edge.
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * TAU;
    if (Math.abs(a - 1.571) < 0.34) continue;
    const h = 0.3 + r(k, 3) * 0.26;
    K.in([Math.cos(a) * 1.96, 0, Math.sin(a) * 1.5], { yaw: Math.PI / 2 - a, pitch: -0.12 }, () => K.chunk([0, h * 0.4, 0], [0.235, h * 0.62, 0.15], shade(SARSEN[k % 4], 0.88 + r(k, 4) * 0.26), { stuff: SKIN.STONE, n: 7, seed: seed * 30 + k, turn: k }));
  }
  // The door: two posts and a lintel, a way in between walls of small stone, the dark behind and a light in it.
  for (const s of [-1, 1]) {
    K.in([s * 0.41, 0, 1.34], { yaw: s * 0.06, roll: -s * 0.03 }, () => sarsen(K, { w: 0.15, d: 0.2, h: 0.88, y0: -0.05, bands: 3, seed: seed + s, up: [0, 0, 0], ends: '', head: 0.04, spots: 1 }));
    K.stones([s * 0.27, 0, s > 0 ? 1.2 : 0.84], [0, 0, s > 0 ? -0.36 : 0.36], [0, 0.84, 0], [SARSEN[1], SARSEN[3]], { row: 0.14, long: 0.2, seed: seed + s });
  }
  K.in([-0.66, 1.0, 1.34], { roll: -Math.PI / 2 - 0.02 }, () => sarsen(K, { w: 0.14, d: 0.24, h: 1.32, y0: 0, bands: 4, seed: seed + 9, up: [-1, 0, 0], ends: 'ab', head: 0.1, spots: 2 }));
  K.next();
  K.of(SKIN.DARK);
  K.face([[-0.3, 0, 0.86], [0.3, 0, 0.86], [0.3, 0.9, 0.86], [-0.3, 0.9, 0.86]], [0, 0, 1], 0x0c100e);
  K.face([[-0.3, 0.88, 0.86], [0.3, 0.88, 0.86], [0.3, 0.88, 1.3], [-0.3, 0.88, 1.3]], [0, -1, 0], 0x1c2322);
  K.of();
  K.box(-0.36, -0.02, 1.08, 0.36, 0.06, 1.56, SARSEN[2], { stuff: SKIN.STONE, rims: [1, 1, 1, 1] });
  K.box(-0.3, -0.06, 0.84, 0.3, 0.02, 1.1, PEAT[0], { stuff: SKIN.EARTH });
  // A bowl of corpse-fire on the sill inside.
  K.turn([0, 0.06, 1.12], 'y', [[0.05, 0], [0.045, 0.06, BRONZE[0]], [0.12, 0.13, BRONZE[1]], [0.1, 0.13, BRONZE[0]]], { sides: 8, stuff: SKIN.BRASS });
  flame(G, [0, 0.17, 1.12], 0.26, 0.09, GRAVE, { seed, tongues: 2 });
  pad(K, [-0.2, 1.13, 1.28], [0.4, 0.16], seed, 0.08);
  for (let k = 0; k < 24; k++) {
    const [a, q] = [k * 2.4 + seed, 0.2 + 0.7 * Math.sqrt(r(k, 5))];
    const [x, z] = [Math.cos(a) * 2 * q, Math.sin(a) * 1.5 * q];
    if (z > 0.9 && Math.abs(x) < 0.7) continue;
    heather(K, [x, high(x, z) - 0.05, z], 0.22 + r(k, 6) * 0.1, { n: 4, bloom: k % 3 ? 0 : 3, seed: seed * 9 + k });
  }
  return done();
}

/** The ribs of one of the herd, half gone into the peat: it lies along x, its neck toward +x. */
export function buildHerdRibs(seed) {
  const [K, , done] = pair(seed);
  const r = (a, b = 0) => hash3(a, b, seed, 902);
  const B = SKIN.BONE;
  const tone = (t, j, k) => shade(r(k * 9 + j + Math.round(t * 10) * 200, 1) > 0.93 ? MOSS[1] : mix(HORN[1], HORN[2], Math.min(1, t * 0.9 + 0.2)), (j % 2 ? 1.05 : 0.9) * (0.95 + r(k, j + 2) * 0.1));
  const spine = (x) => 0.2 + Math.sin(((x + 5.18) / 10.36) * 2.6) * 0.42;
  for (let k = 0; k < 13; k++) {
    const x = -4.86 + k * 0.81;
    const c = mix(HORN[1], HORN[2], 0.3 + r(k, 4) * 0.5);
    // One vertebra: a drum waisted in its middle, a spine off its back, a wing to each side.
    K.turn([x - 0.3, spine(x - 0.3), 0], unit([1, spine(x + 0.3) - spine(x - 0.3), 0]), [[0, 0], [0.33, 0.02, c], [0.35, 0.12, shade(c, 1.06)], [0.25, 0.3, shade(c, 0.86)], [0.35, 0.48, c], [0.32, 0.6, shade(c, 1.06)], [0, 0.6, shade(c, 0.7)]], { sides: 8, stuff: B });
    K.bar([x - 0.02, spine(x) + 0.2, 0], [x + 0.24 + r(k, 5) * 0.1, spine(x) + 0.72 + r(k, 6) * 0.24, (r(k, 7) - 0.5) * 0.12], 0.34, 0.12, shade(c, 1.06), { stuff: B, to: [0.2, 0.07], up: [0, 0, 1] });
    for (const s of [-1, 1]) K.bar([x, spine(x) + 0.12, s * 0.2], [x + 0.06, spine(x) + 0.26, s * 0.56], 0.2, 0.13, c, { stuff: B, to: [0.13, 0.08] });
  }
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {
    const x0 = -4.06 + i * 1.064;
    const size = Math.sin(((i + 1.2) / 9.2) * Math.PI);
    const cut = hash3(i, s + 2, 4, seed) > 0.8 ? 0.45 + hash3(i, s, 5, seed) * 0.2 : 1;
    const pts = Array.from({ length: 11 }, (_, k) => {
      const t = (k / 10) * cut;
      const a = t * 2.35;
      return [x0 + t * 0.7 + Math.sin(t * 5 + i) * 0.04, 0.36 + (1 - Math.cos(a)) * 1.89 * (0.5 + size * 0.55), s * (0.12 + Math.sin(a) * 2.68 * (0.55 + size * 0.45))];
    });
    K.line(pts, (t) => 0.215 * (1 - t * cut * 0.62) * (t > 0.99 && cut === 1 ? 0.4 : 1), (t, j) => tone(t, j, i * 2 + (s > 0 ? 1 : 0)), { sides: 7, stuff: B });
    if (cut < 1) for (let k = 0; k < 3; k++) K.bar(pts[10], add(pts[10], [(k - 1) * 0.07, 0.16 + k * 0.05, s * 0.05]), 0.1, 0.08, shade(HORN[2], 1.05), { stuff: B, to: [0.02, 0.02], skip: 'n' });
  }
  // Peat drifted over the lowest of it, and what has grown there.
  for (let k = 0; k < 9; k++) {
    const [x, z] = [-4.06 + k * 0.98, (hash3(k, 1, 2, seed) - 0.5) * 2.8];
    K.next();
    K.of(SKIN.EARTH).mound(x, z, [0.86, 0.72], 0.32, PEAT, { seed: seed + k, rings: 2, sides: 10, rough: 0.5, y: -0.06 });
    K.of();
    if (k % 2) pad(K, [x, 0.22, z], [0.4, 0.3], seed + k, 0.1);
    heather(K, [x + 0.3, 0.12, z + (z > 0 ? 0.3 : -0.3)], 0.4, { n: 6, bloom: k % 3, seed: seed + k });
  }
  return done();
}

/** A shoulder of barrow rock and earth standing out of the wall, corpse-light in its cracks. Its back is to -z. */
export function buildBarrowOutcrop(seed) {
  const [K, G, done] = pair(seed);
  const r = (a, b = 0) => hash3(a, b, seed, 891);
  const tall = (18 + hash3(seed, 1, 2, 3) * 15) * 0.17;
  const vein = seed % 3 !== 1;
  const B = 5;
  const N = B * 3;
  // Beds of rock laid one on another and split into blocks, each block standing out as far as it will.
  const ring = (k, t, y, out) => {
    const wide = (2.06 - r(k, 1) * 0.62) * (1 - t ** 2 * 0.62) * out;
    const deep = (1.5 - r(k, 2) * 0.42) * (1 - t * 0.52) * out;
    const lean = (r(k, 3) - 0.5) * 0.34;
    const dip = (r(1, 17) - 0.5) * 0.16 + (r(k, 19) - 0.5) * 0.1;
    return Array.from({ length: N }, (_, j) => {
      const [b, e] = [Math.floor(j / 3), j % 3];
      const cut = (i) => (i <= 0 ? 0 : i >= B ? 1 : (i + (r(k * 7 + i, 4) - 0.5) * 0.6) / B);
      const a = (cut(b) + (cut(b + 1) - cut(b)) * [0.02, 0.5, 0.98][e]) * Math.PI;
      const q = (0.74 + r(k * 7 + b, 5) * 0.4) * (e === 1 ? 1.05 : 1);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const x = lean + Math.sign(c) * Math.abs(c) ** 0.8 * wide * q;
      return [x, y + x * dip + (r(k * 20 + j, 6) - 0.5) * 0.05, Math.max(0, s) ** 0.7 * deep * q - 0.5];
    });
  };
  let y = -0.1;
  for (let k = 0; y < tall - 0.2; k++) {
    const t = Math.max(0, y / tall);
    const y1 = Math.min(tall, y + 0.32 + r(k, 18) * 0.42);
    const last = y1 > tall - 0.2;
    const tone = mix(SARSEN[k % 4], 0x4c5753, 0.2 + r(k, 7) * 0.5);
    const R = [ring(k, t, y - 0.04, 0.95), ring(k, t, y + 0.09, 1), ring(k, t, y1 - 0.07, 0.985), ring(k, t, y1, 0.9)];
    loft(K, R, (b, j) => {
      const c = shade(tone, 0.84 + r(k * 7 + Math.floor(j / 3), 9) * 0.32);
      if (b === 0) return shade(c, 0.7);
      if (b === 2) return r(k * 7 + Math.floor(j / 3), 10) > 0.6 ? shade(MOSS[j % 3], 1.05) : shade(c, 1.1);
      return j % 3 !== 2 && r(k * 40 + j, 11) > 0.9 ? mix(c, LICHEN, 0.5) : c;
    }, { stuff: SKIN.STONE, end: last || r(k, 12) > 0.4 ? MOSS[1] : shade(tone, 1.1), skip: (b, j) => j % 3 === 2, sharp: 0.985 });
    // Where one block stands out past the next: the side of it that shows.
    K.of(SKIN.STONE);
    for (let b = 0; b < 3; b++) for (let j = 2; j < N - 1; j += 3) {
      const P = [R[b][j], R[b][j + 1], R[b + 1][j + 1], R[b + 1][j]];
      K.face(P, cross(sub(P[3], P[0]), sub(P[1], P[0])), shade(tone, b === 0 ? 0.6 : 0.8), { rims: [0, 1, 0, 1] });
    }
    K.of();
    // Corpse-light showing in the joint under a bed and up one of its cracks, brightest at its middle.
    if (vein && t < 0.8 && k && r(k, 8) > 0.4) {
      const [A, C, D] = [ring(k, t, y - 0.04, 0.96), ring(k, t, y + 0.09, 1.005), ring(k, t, y1 - 0.07, 0.99)];
      const from = 2 + Math.floor(r(k, 13) * 6);
      const to = from + 3 + Math.floor(r(k, 14) * 3);
      G.next();
      G.of(SKIN.STONE);
      for (let j = from; j < Math.min(N - 2, to); j++) {
        const mid = j > from && j < to - 1;
        G.face([lerp3(A[j], C[j], mid ? 0 : 0.4), lerp3(A[j + 1], C[j + 1], mid ? 0 : 0.4), C[j + 1], C[j]], [0, -0.3, 1], GRAVE[mid ? 1 : 0], { rims: null });
      }
      const j = from + ((3 - (from % 3)) % 3) - 1;
      if (j < N - 1) G.face([C[j], C[j + 1], lerp3(C[j + 1], D[j + 1], 0.8), lerp3(C[j], D[j], 0.8)].map((p) => add(p, [0, 0, 0.012])), [0, 0, 1], GRAVE[0], { rims: null });
      G.of();
    }
    if (k && !last) pad(K, [(r(k, 15) - 0.5) * 2.2 * (1 - t * 0.5), y1 - 0.03, (1.2 - r(k, 2) * 0.42) * (1 - t * 0.52) - 0.5], [0.42, 0.2], seed + k, 0.09);
    y = y1 - 0.02;
  }
  boulder(K, [(r(2, 16) - 0.5) * 0.7, tall + 0.02, -0.1], [0.46, 0.3, 0.32], seed + 7);
  heather(K, [(r(1, 16) - 0.5) * 0.9, tall - 0.03, 0.1], 0.32, { n: 7, bloom: 2, seed });
  boulder(K, [-1.5, 0.06, 0.8], [0.42, 0.36, 0.4], seed);
  boulder(K, [1.34, 0.04, 0.86], [0.36, 0.28, 0.34], seed + 4);
  return done();
}

/** Roots trailing down a wall, corpse-lights caught in them. Hangs from y 0, back to -z. */
export function buildBarrowRoots(seed) {
  const [K, G, done] = pair(seed);
  const r = (a, b = 0) => hash3(a, b, seed, 892);
  for (let k = 0; k < 8; k++) {
    const x = -0.8 + ((k + r(k, 1) * 0.8) / 8) * 1.6;
    const len = 1.3 + r(k, 2) * 2.4;
    const stout = k % 3 === 0 ? 0.095 : 0.06;
    const P = Array.from({ length: 5 }, (_, i) => [x + (r(k * 6 + i, 3) - 0.5) * 0.44 * (i / 4), 0.02 - (len * i) / 4, 0.02 + r(k * 6 + i, 4) * 0.2]);
    const line = root(K, P, stout, 0.018, seed + k, 2);
    const f = 2 + Math.floor(r(k, 5) * 4);
    root(K, [line[f], add(line[f], [(r(k, 6) - 0.5) * 0.5, -0.28, 0.06]), add(line[f], [(r(k, 6) - 0.5) * 0.8, -0.72, 0.03])], stout * 0.55, 0.012, seed + k + 9, 2);
    // Lights, like dew that has not dried, each hung on its own thread.
    for (let i = 0; i < 2; i++) {
      if (r(k, 7 + i) < 0.42) continue;
      const p = add(line[Math.min(line.length - 1, 3 + i * 3 + Math.floor(r(k, 9 + i) * 2))], [0, -0.02, 0.09]);
      K.line([add(p, [0, 0.03, -0.07]), p, add(p, [0, -0.08, 0])], 0.01, ROOT[1], { sides: 3, ends: false });
      G.orb(add(p, [0, -0.13, 0]), [0.042, 0.062, 0.042], GRAVE[1], { rows: 4, sides: 6 });
    }
  }
  for (let k = 0; k < 4; k++) pad(K, [-0.66 + k * 0.44, -0.05, 0.05], [0.26, 0.15], seed + k, 0.09);
  return done();
}

/** Grave linen hung from the wall's ledge, long and torn. Hangs from y 0, back to -z. */
export function buildShroud(seed) {
  const [K, , done] = pair(seed);
  const [nu, nv] = [12, 11];
  const r = (a, b = 0) => hash3(a, b, seed, 893);
  const long = (i) => 3.1 + r(i, 1) * 0.7 - Math.abs(i - 6) * 0.05;
  // How far down each breadth of it is whole.
  const torn = (i) => 4 + Math.floor(vnoise(i * 0.62, 2, seed + 4) * 9 + r(i, 7) * 1.4);
  K.rod([-0.9, 0.0, 0.05], [0.9, 0.0, 0.05], 0.05, ROOT[1], { sides: 6, stuff: SKIN.ROUGH });
  K.cloth(nu, nv, (i, j) => {
    const [u, v] = [i / nu, j / nv];
    const fold = Math.sin(i * 1.85 + seed);
    return [-0.8 + u * 1.6 + Math.sin(v * 3 + i) * 0.03 * v, 0.03 - long(i) * v, 0.13 + fold * 0.085 * (0.5 + v * 0.7) + Math.sin(v * 5 + seed) * 0.05];
  }, (i, j) => (j > torn(i) || (j > 4 && r(i * 13 + j, 6) > 0.93) ? null : shade(LINEN[(i + (j >> 2)) % 3], 1.06 - (j / nv) * 0.4)), { out: [0, 0, 1], thin: 0.01 });
  // Thrown over the rod in turns, and a band of old needlework along it.
  for (let k = 0; k < 6; k++) K.turn([-0.68 + k * 0.27, 0, 0.05], [1, 0, 0], [[0.05, -0.05], [0.075, -0.04, LINEN[k % 3]], [0.075, 0.04, LINEN[k % 3]], [0.05, 0.05, LINEN[0]]], { sides: 7, stuff: SKIN.CLOTH });
  for (let k = 0; k < 3; k++) K.line([[-0.6 + k * 0.6, -0.04, 0.12], [-0.58 + k * 0.6, -0.5 - r(k, 5) * 0.6, 0.26]], 0.012, LINEN[2], { sides: 3 });
  return done();
}

/* ------------------------------------------------------------ the throne ------------------------------------------------------------ */

/** Where fire burns on the throne: the bowls at its foot and the lanterns in its antlers, [x, y, z] in metres from its own foot. */
export const THRONE_BOWLS = [[-6.6, 1.95, 5.5], [6.6, 1.95, 5.5]];
export const THRONE_LAMPS = [[-6.3, 8.1, 1.5], [6.3, 8.1, 1.5], [-3.1, 9.6, 0.9], [3.1, 9.6, 0.9]];

/**
 * The cairn-throne: a hill of stones and skulls heaped against the end of the chamber, the seat cut in it worn smooth by
 * what lies there, and out of it an arch of the antlers the Stag has shed, each larger than the last, hung with grave
 * lanterns and with linen strung between them. Its back is to -z.
 */
export function buildCairnThrone() {
  const [K, G, done] = pair(31);
  const r = (a, b = 0) => hash3(a, b, 31, 903);
  const heap = (x, z) => Math.max(0, 1 - Math.hypot(x / 9, z / 5.4) ** 1.5) * 6 + (vnoise(x * 0.8 + 30, z * 0.8 + 30, 5) - 0.5) * 1.0 - 0.15;
  const HALF = 2.25;
  // The hill's own body, in the dark between its stones. The seat is let into it.
  const [R, N] = [7, 30];
  const at = (k, j) => {
    const a = -0.42 + (j / N) * (Math.PI + 0.84);
    const [x, z] = [Math.cos(a) * 8.9 * (k / R), Math.max(-1.9, Math.sin(a) * 5.4 * (k / R))];
    const y = k === R ? -0.2 : heap(x, z) - 0.22;
    return [x, Math.abs(x) < HALF + 0.3 && z > -0.2 ? Math.min(y, z > 3.2 ? 0.1 : z > 2.3 ? 0.9 : 1.7) : y, z];
  };
  K.next();
  K.of(SKIN.EARTH);
  for (let k = 0; k < R; k++) for (let j = 0; j < N; j++) {
    const P = [at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j)];
    const c = shade(r(k * 40 + j, 1) > 0.7 ? 0x3d4a35 : PEAT[(k + j) % 3], 1 + r(k * 40 + j, 2) * 0.3);
    if (k) K.face([P[0], P[1], P[2]], [P[0][0] * 0.05, 1, 0.3], c, { rims: null });
    K.face([P[0], P[2], P[3]], [P[0][0] * 0.05, 1, 0.3], c, { rims: null });
  }
  K.of();
  // Its stones, course on course up the hill.
  let n = 0;
  for (let k = 0; k < 9; k++) {
    const q = 1 - k * 0.112;
    const count = Math.round(24 * q + 2);
    for (let j = 0; j < count; j++) {
      const a = -0.3 + ((j + (k % 2) * 0.5 + (r(n, 3) - 0.5) * 0.4) / count) * (Math.PI + 0.6);
      const [x, z] = [Math.cos(a) * 8.75 * q, Math.sin(a) * 5.3 * q];
      n++;
      if (z < -1.7 || (Math.abs(x) < HALF + 0.55 && z > -0.5)) continue;
      const s = 0.56 + r(n, 4) * 0.34;
      const y = Math.max(-0.05, heap(x, z)) - 0.02;
      const c = shade(SARSEN[n % 4], 0.86 + r(n, 5) * 0.32);
      K.in([x, y, z], { yaw: Math.PI / 2 - a + (r(n, 6) - 0.5) * 0.7, pitch: 0.12 + r(n, 7) * 0.3, roll: (r(n, 8) - 0.5) * 0.3 }, () => K.chunk([0, 0, 0], [s * 1.15, s * 0.62, s * 0.86], c, { stuff: SKIN.STONE, n: 8, seed: 400 + n, turn: n }));
      if (n % 3 === 0) pad(K, [x, y + s * 0.5, z - 0.05], [s * 0.7, s * 0.46], n, 0.14);
      if (n % 7 === 0) heather(K, [x + 0.3, y + s * 0.3, z + s * 0.6], 0.44, { n: 5, bloom: 2, seed: n });
    }
  }
  // The way up and the seat: broad steps laid in three, their edges cut with the running line and lit.
  for (const [y0, y1, z0, z1, s] of [[-0.1, 0.45, 4.1, 6.9, 0], [0.4, 1.2, 3.2, 4.2, 1], [1.15, 1.95, 2.3, 3.3, 2], [1.9, 2.55, -0.4, 2.4, 3]]) {
    const cuts = [-HALF, -0.86 + r(s, 9) * 0.3, 0.7 + r(s, 10) * 0.3, HALF];
    for (let i = 0; i < 3; i++) {
      const out = z1 - (s ? r(s * 3 + i, 11) * 0.08 : r(s * 3 + i, 11) * 0.3);
      block(K, cuts[i] + 0.012, y0, z0, cuts[i + 1] - 0.012, y1 - r(s * 3 + i, 12) * 0.03, out, shade(SARSEN[(s + i * 2) % 4], 1.04 + r(s * 3 + i, 13) * 0.14), { b: 0.07, all: true });
      const front = (x, y, o = 0) => [x, y, out + o];
      if (s < 3) engrave(K, G, front, zigzag(cuts[i] + 0.2, cuts[i + 1] - 0.2, (Math.max(0, y0) + y1) / 2 + 0.06, 0.08, Math.round((cuts[i + 1] - cuts[i]) / 0.19)), 0.08, { seed: s * 3 + i });
    }
  }
  for (const [x, y, z] of [[-1.8, 0.44, 5.9], [1.9, 0.44, 4.7], [-2.0, 1.19, 3.9], [1.96, 1.94, 3.0]]) pad(K, [x, y, z], [0.36, 0.26], Math.round(x * 5), 0.07);
  for (const s of [-1, 1]) {
    // A cheek of great slabs to each side of it, the seat's arm on the last.
    for (const [z, h, w, i] of [[5.5, 1.1, 0.42, 0], [4.2, 1.9, 0.46, 1], [2.9, 3.2, 0.5, 2], [1.3, 3.5, 0.5, 3]]) both(K, G, [s * (HALF + 0.36), 0, z], { yaw: s * (r(i, 14 + s) * 0.24), roll: -s * 0.04 }, () => sarsen(K, { w, d: 0.72, h, seed: 60 + i * 2 + s, bands: 4, head: 0.14, spots: 2 }));
    stagSkull(K, G, [s * 2.55, 3.62, 2.7], 1.29, { horn: 0.42, tines: 4, seed: 20 + s });
  }
  // The stone at the back of the seat, the Stag's own sign on it.
  both(K, G, [0, 2.3, -0.36], { pitch: -0.06 }, () => {
    const on = sarsen(K, { w: 2.2, d: 0.42, h: 3.5, y0: 0, seed: 77, bands: 6, head: 0.4 });
    engrave(K, G, on, wound(0.9, 3.4, [0, 1.3]), 0.13, { seed: 3 });
    for (const s of [-1, 1]) engrave(K, G, on, wound(0.42, 2.4, [s * 1.4, 0.9], s), 0.1, { seed: 4 });
  });
  // Skulls set into the front of it, row on row, a light left in some.
  for (let k = 0; k < 74; k++) {
    const x = -8.7 + hash3(k, 1, 1, 21) * 17.4;
    const z = 1.5 + hash3(k, 2, 1, 21) * 4.5;
    const h = heap(x, z);
    if (h < 0.3 || Math.abs(x) < HALF + 0.9) continue;
    const s = 0.3 + hash3(k, 3, 1, 21) * 0.12;
    deadHead(K, [x, h + 0.42, z + 0.3], s, Math.atan2(x * 0.09, 1) + (r(k, 15) - 0.5) * 0.7, k, { bone: BONES[k % 3 ? 'fresh' : 'old'], jaw: k % 2 === 0, pitch: 0.05 - r(k, 16) * 0.3, glow: k % 6 === 0 ? { S: G, color: GRAVE[1] } : null });
  }
  // The arch of antlers, and the oldest skull of all over the seat.
  const horns = (x, y, z, size, lean, tines, seed) => [-1, 1].forEach((s) => antler(K, [s * x * 0.15, y * 0.15, z * 0.15], s, size * 1.5, { lean, tines, seed: seed + s }));
  horns(9, 30, -4, 1.75, 0, 7, 2);
  horns(18, 22, 2, 1.35, 0.1, 6, 5);
  horns(29, 12, 8, 1.02, 0.2, 5, 8);
  horns(4, 34, -6, 1.25, -0.08, 6, 11);
  horns(22, 6, 26, 0.6, 0.3, 4, 14);
  stagSkull(K, G, [0, 6.15, 0.6], 3.15, { horn: 0.86, tines: 6, seed: 9 });
  for (const [x, y, z] of THRONE_LAMPS) {
    K.chain([[x, y + 1.5, z - 0.1], [x, y + 1.2, z], [x, y + 0.9, z]], 0.22, IRON);
    graveLamp(K, G, [x, y + 0.93, z], 1.55, 8);
  }
  // Linen strung from tine to tine, hanging off its cord in rags.
  for (const s of [-1, 1]) [[3.3, 8.7, 6, 7.5], [6, 6.9, 8.1, 4.5]].forEach(([x0, y0, x1, y1], q) => {
    const cord = curve([[s * x0, y0, -0.3], [s * (x0 + x1) * 0.5, Math.min(y0, y1) - 0.75, 0.15], [s * x1, y1, 0.3]], 5);
    K.line(cord, 0.035, 0x9a865e, { sides: 4, ends: false });
    K.cloth(cord.length - 1, 5, (i, j) => {
      const v = j / 5;
      const len = 0.7 + r(i + q * 20 + s * 40, 17) * 1.1;
      return add(cord[i], [Math.sin(i * 1.9) * 0.05 * v, 0.03 - len * v, 0.03 + Math.sin(i * 1.7 + j * 0.5) * 0.08 * v]);
    }, (i, j) => (j > 1 && r(i * 6 + j + q * 90, 18 + s) > 0.74 ? null : shade(LINEN[(i + q) % 3], 1.02 - j * 0.07)), { out: [0, 0, 1], thin: 0.01 });
  });
  // The bowls of fire at its foot: a cut stone, a bronze bowl on it, coals.
  THRONE_BOWLS.forEach(([x, , z], q) => {
    const O = { x, z };
    loft(K, [ngon(8, 0.62, -0.1, O), ngon(8, 0.6, 0.16, O), ngon(8, 0.46, 0.26, O), ngon(8, 0.36, 0.7, O), ngon(8, 0.44, 1.1, O), ngon(8, 0.56, 1.2, O), ngon(8, 0.56, 1.32, O)], (k, j) => shade(SARSEN[(j + k) % 4], 0.94 + r(k * 8 + j + q * 90, 19) * 0.2), { stuff: SKIN.STONE });
    K.turn([x, 1.3, z], 'y', [[0.3, 0], [0.62, 0.1, (j) => BRONZE[j % 7 === q ? 2 : 0]], [0.8, 0.3, (j) => BRONZE[j % 5 === 1 ? 2 : 0]], [0.86, 0.36, BRONZE[1]], [0.8, 0.4, BRONZE[1]], [0.68, 0.24, shade(BRONZE[0], 0.6)], [0, 0.2, 0x1a1c1a]], { sides: 14, stuff: SKIN.BRASS });
    for (let k = 0; k < 4; k++) K.turn([x + Math.cos(k * 1.571 + 0.4) * 0.8, 1.5, z + Math.sin(k * 1.571 + 0.4) * 0.8], [Math.cos(k * 1.571 + 0.4), 0, Math.sin(k * 1.571 + 0.4)], [[0.1, -0.02], [0.09, 0.04, BRONZE[1]], [0, 0.07, BRONZE[1]]], { sides: 6, stuff: SKIN.BRASS });
    for (let k = 0; k < 11; k++) {
      const [a, o] = [k * 2.4 + q, 0.56 * Math.sqrt((k + 0.4) / 11)];
      const S = k % 3 ? G : K;
      S.chunk([x + Math.cos(a) * o, 1.6 + (0.6 - o) * 0.14, z + Math.sin(a) * o], [0.15, 0.11, 0.14], S === G ? GRAVE[k % 2] : 0x232826, { n: 6, seed: k, turn: k });
    }
    boulder(K, [x + 0.6, 0.02, z + 0.36], [0.34, 0.26, 0.3], q);
    pad(K, [x - 0.4, 0.02, z + 0.56], [0.44, 0.26], q, 0.12);
  });
  return done();
}
