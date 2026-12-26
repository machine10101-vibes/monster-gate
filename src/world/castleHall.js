import { curve } from './drownedKit.js';
import { archRing, block, offset, roundPath, wallRound } from './dwarfKit.js';
import { limb, shell } from './formKit.js';
import {
  ASH, BONE, EMBER, GILT, JET, LEAF, LINEN, MARBLE, OAK, RED, ROSE, SILVER, SKIN, TAU, UP, VELVET, WAX, Z,
  ashlar, blade, bloom, branches, crescent, go, h1, inlay, lerp3, links, mix, mortar, pick, pieces, shade, steps, string, stroke, sub, taper, thorns, trio, unit,
} from './castleKit.js';

/** The great hall of Castle Sangrave: tables laid for a feast, candles, the lights that hang over them, the hearth, plate armour and the high seat. */

const [WOOD, BRASS, IRON, CLOTH] = [SKIN.WOOD, SKIN.BRASS, SKIN.IRON, SKIN.CLOTH];
const X = [1, 0, 0];

/* ------------------------------------------------------------ the feast ------------------------------------------------------------ */

/** A high-backed chair at (x, z) on y 0, looking to `yaw`: turned front legs, raked back posts with silver finials, crimson velvet. */
function chair(K, x, z, yaw, { w = 0.25, tall = 1.5, arms = false } = {}) {
  K.in([x, 0, z], yaw, () => {
    const d = 0.23;
    for (const s of [-1, 1]) {
      K.turn([s * (w - 0.04), 0, d - 0.04], 'y', [[0.03, 0], [0.036, 0.06, OAK[2]], [0.02, 0.1, OAK[2]], [0.038, 0.3, OAK[2]], [0.03, 0.46, OAK[3]]], { sides: 4, stuff: WOOD, grain: 'along' });
      // Each back leg goes on up to be a post.
      K.bar([s * (w - 0.04), 0, -d - 0.06], [s * (w - 0.04), 0.5, -d + 0.02], 0.06, 0.06, OAK[2], { up: Z, skip: 'nf' });
      K.bar([s * (w - 0.035), 0.5, -d + 0.02], [s * (w - 0.035), tall, -d - 0.06], 0.07, 0.06, OAK[3], { up: Z, skip: 'nf' });
      K.turn([s * (w - 0.035), tall, -d - 0.06], 'y', [[0.05, 0], [0.028, 0.025, SILVER[3]], [0.046, 0.075, SILVER[4]], [0, 0.14, SILVER[4]]], { sides: 5, stuff: BRASS });
      if (arms) {
        K.bar([s * (w - 0.03), 0.84, -d], [s * (w - 0.01), 0.82, d + 0.02], 0.08, 0.05, OAK[4], { skip: 'n' });
        K.turn([s * (w - 0.03), 0.5, d - 0.05], 'y', [[0.03, 0], [0.045, 0.14, OAK[3]], [0.025, 0.3, OAK[3]]], { sides: 5, stuff: WOOD, grain: 'along' });
      }
    }
    K.box(-w, 0.42, -d - 0.01, w, 0.52, d, OAK[2], { stuff: WOOD, grain: 'x', skip: 'n' });
    // The cushion, full in the middle, and the velvet of the back between its rails.
    const e = w - 0.03;
    shell(K, 3, 3, (i, j) => [(i / 1.5 - 1) * e, 0.525 + (i % 3 ? 0.06 : 0) * (j % 3 ? 1 : 0.6) + (j % 3 ? 0.03 : 0), -d + 0.03 + (j / 3) * (d * 2 - 0.04)], () => VELVET[3], { stuff: CLOTH, smooth: 0.9 });
    const lean = (y) => -d + 0.02 - ((y - 0.5) / (tall - 0.5)) * 0.08;
    K.next();
    for (const s of [1, -1]) K.face([[-e, 0.74], [e, 0.74], [e, tall - 0.12], [-e, tall - 0.12]].map(([a, y]) => [a, y, lean(y) + s * 0.016]), [0, 0, s], s > 0 ? VELVET[3] : VELVET[2], { stuff: CLOTH, rims: [1, 1, 1, 1] });
    K.bar([-e, 0.7, lean(0.7)], [e, 0.7, lean(0.7)], 0.07, 0.05, OAK[3], { up: Z, skip: 'nf' });
    // A crest cut to a point.
    K.next();
    K.of(WOOD, 'x');
    const crest = [[-e, tall - 0.14], [e, tall - 0.14], [e, tall - 0.04], [w * 0.4, tall], [0, tall + 0.1], [-w * 0.4, tall], [-e, tall - 0.04]];
    for (const s of [1, -1]) K.face(crest.map(([a, y]) => [a, y, lean(tall) + s * 0.028]), [0, 0, s], OAK[4], { rims: crest.map(() => 1) });
    for (let k = 2; k < 6; k++) K.face([[...crest[k], lean(tall) + 0.028], [...crest[k + 1], lean(tall) + 0.028], [...crest[k + 1], lean(tall) - 0.028], [...crest[k], lean(tall) - 0.028]], UP, OAK[5]);
    K.of();
    crescent(K, [0, (tall + 0.72) / 2 + 0.04, lean((tall + 0.72) / 2) + 0.02], X, UP, w * 0.36, SILVER[4], { deep: 0, n: 5 });
  });
}

/** A place laid on a cloth at y 1 for whoever sits looking to `yaw` over it: plate and napkin, knife and fork, a glass of the red. */
function place(K, x, z, yaw, seed) {
  K.in([x, 1, z], yaw, () => {
    K.turn([0, 0, 0], 'y', [[0.1, 0], [0.17, 0.03, SILVER[4]], [0.115, 0.022, SILVER[3]], [0.1, 0.012, SILVER[2]], [0, 0.012, SILVER[3]]], { sides: 9, stuff: BRASS });
    // The napkin stands folded in three points.
    if (h1(1, seed) > 0.24) {
      K.next();
      K.of(CLOTH);
      for (let k = -1; k <= 1; k++) {
        const t = [k * 0.075, 0.23 - Math.abs(k) * 0.05, 0.02 - Math.abs(k) * 0.02];
        K.face([[k * 0.04 - 0.05, 0.014, 0.05], [k * 0.04 + 0.05, 0.014, 0.05], t], [k * 0.4, 0.3, 1], VELVET[k ? 3 : 4], { rims: [0, 1, 1] });
        K.face([[k * 0.04 - 0.05, 0.014, -0.05], [k * 0.04 + 0.05, 0.014, -0.05], t], [k * 0.4, 0.3, -1], VELVET[k ? 3 : 4], { rims: [0, 1, 1] });
      }
      K.of();
    }
    K.bar([-0.22, 0.012, 0.1], [-0.22, 0.012, -0.1], 0.03, 0.012, SILVER[4], { to: [0.5, 1], stuff: BRASS, skip: 'nd' });
    K.bar([0.22, 0.012, 0.11], [0.22, 0.012, -0.1], 0.022, 0.012, SILVER[4], { to: [1.6, 1], stuff: BRASS, skip: 'nd' });
    const g = [0.15, 0, -0.25];
    const full = h1(2, seed) > 0.3;
    K.turn(g, 'y', [[0.055, 0], [0.014, 0.022, SILVER[3]], [0.012, 0.12, SILVER[4]], [0.055, 0.17, SILVER[4]], [0.068, 0.24, SILVER[4]], [0.056, 0.3, SILVER[5]], full ? [0.058, 0.25, SILVER[2]] : [0.05, 0.2, SILVER[2]], [0, full ? 0.25 : 0.2, full ? 0x8a1020 : SILVER[1]]], { sides: 6, stuff: BRASS });
  });
}

/** The cloth over two metres of table along z: white, a crimson runner edged in silver, its side falls in folds with a scalloped hem. */
function tableCloth(K, z0, z1) {
  K.next();
  K.of(CLOTH, 'z');
  for (const [a, b, c] of [[-0.98, -0.34, LINEN[4]], [-0.34, -0.27, SILVER[3]], [-0.27, 0.27, VELVET[3]], [0.27, 0.34, SILVER[3]], [0.34, 0.98, LINEN[4]]]) K.face([[a, 1, z0], [b, 1, z0], [b, 1, z1], [a, 1, z1]], UP, c);
  K.of();
  const n = Math.round((z1 - z0) * 8);
  const hem = (z) => 0.44 + Math.abs(Math.cos((z / 0.5) * Math.PI)) ** 1.3 * 0.1;
  const V = [0, 0.13, 0.27, 1];
  for (const s of [-1, 1]) shell(K, n, 3, (i, j) => {
    const z = z0 + ((z1 - z0) * i) / n;
    const y = hem(z) + (1 - hem(z)) * V[j];
    return [s * (j === 3 ? 0.98 : 1.03 + Math.cos((z / 0.25) * TAU * 0.5) * 0.035 * (1 - V[j] * 0.6)), y, z];
  }, (i, j) => (j === 0 ? SILVER[4] : j === 1 ? VELVET[3] : LINEN[4 - (i % 2)]), { stuff: CLOTH, side: s, smooth: 0.8 });
}
/** Apples, plums, pears: a round fruit with its stalk. */
function fruit(K, x, y, z, r, color, { sides = 6, rows = 4, stalk = true } = {}) {
  K.orb([x, y, z], [r, r * 0.94, r], color, { rows, sides, stuff: SKIN.LEAF });
  if (stalk) K.bar([x, y + r * 0.8, z], [x + r * 0.2, y + r * 1.4, z], r * 0.16, r * 0.16, OAK[2], { skip: 'nfac', stuff: WOOD });
}
/** A silver dish on the cloth, `r` by `r * 1.3`. */
const dish = (K, x, z, r, c = SILVER) => K.turn([x, 1, z], 'y', [[r * 0.7, 0], [r, 0.05, c[4]], [r * 0.8, 0.04, c[3]], [r * 0.7, 0.02, c[2]], [0, 0.02, c[2]]], { sides: 12, stuff: BRASS, squash: 1.3 });

/** Two metres of a table four across with its chairs, laid for six: `kind` 0 candles, 1 the roast, 2 fruit, 3 the pie and the ewers. Runs along z. */
export function buildFeast(kind, seed = kind) {
  const [K, G] = trio(seed + 31);
  const top = 1;
  // Its trestles show under the hem.
  for (const z of [-0.73, 0.73]) {
    K.bar([-0.72, 0.05, z], [0.72, 0.05, z], 0.14, 0.1, OAK[2], { skip: 'n' });
    for (const s of [-1, 1]) K.bar([s * 0.5, 0.1, z], [s * 0.42, 0.62, z], 0.13, 0.1, OAK[2], { up: Z, skip: 'nf' });
  }
  K.bar([0, 0.3, -1], [0, 0.3, 1], 0.08, 0.12, OAK[1], { skip: 'nf' });
  tableCloth(K, -1, 1);
  for (const s of [-1, 1]) for (const z of [-0.667, 0, 0.667]) {
    const k = Math.round(z * 3 + s * 7) + seed * 11;
    // One of them has been pushed back, and left so.
    const out = h1(k, 3) > 0.8;
    chair(K, s * (1.42 + (out ? 0.2 : 0)), z, -s * (Math.PI / 2) + (out ? 0.22 : 0));
    place(K, s * 0.72, z, s * (Math.PI / 2), k);
  }
  if (kind === 0) {
    branches(K, G, [0, top, 0], 0.72, { n: 6, reach: 0.38, foot: 0.17, seed });
    for (let k = 0; k < 7; k++) { const a = k * 0.9; bloom(K, [Math.cos(a) * 0.23, top + 0.03, Math.sin(a) * 0.23], [Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6], 0.085, k); }
    for (const z of [-0.72, 0.72]) {
      dish(K, 0, z, 0.2);
      for (let k = 0; k < 5; k++) fruit(K, Math.cos(k * 1.257) * 0.095, top + 0.085, z + Math.sin(k * 1.257) * 0.13, 0.068, k % 2 ? VELVET[4] : GILT[3]);
      fruit(K, 0, top + 0.17, z, 0.066, LEAF[5]);
    }
  } else if (kind === 1) {
    // A boar, whole, an apple in it.
    dish(K, 0, 0.05, 0.42);
    const roast = (a, b = 0) => (t, q, n) => mix(0x5e2c14, 0xb86a30, Math.max(0, Math.min(1, 0.5 + n[1] * 0.5 + b)));
    limb(K, [[0, top + 0.2, 0.5], [0, top + 0.24, 0.38], [0, top + 0.25, 0.14], [0, top + 0.26, -0.1], [0, top + 0.27, -0.26], [0, top + 0.24, -0.4], [0, top + 0.2, -0.54]], (t, q) => [0.05, 0.17, 0.21, 0.2, 0.15, 0.1, 0.065][Math.round(t * 6)] * (1 + Math.abs(Math.sin(q)) * 0.16), roast(0), { sides: 10, capA: 0x7a3a1a, capB: 0x6a2e1a, stuff: SKIN.LEATHER });
    fruit(K, 0, top + 0.17, -0.58, 0.06, ROSE[3]);
    for (const s of [-1, 1]) {
      K.of(SKIN.LEATHER);
      K.face([[s * 0.09, top + 0.36, -0.28], [s * 0.15, top + 0.33, -0.22], [s * 0.19, top + 0.45, -0.31]], [s, 0.4, -1], 0x8a4420);
      K.face([[s * 0.09, top + 0.36, -0.28], [s * 0.15, top + 0.33, -0.22], [s * 0.19, top + 0.45, -0.31]], [-s, 0.2, 1], 0x6a3018);
      K.of();
      K.line([[s * 0.07, top + 0.2, -0.48], [s * 0.11, top + 0.22, -0.52], [s * 0.11, top + 0.3, -0.52]], (t) => 0.018 * (1.1 - t * 0.9), BONE[5], { sides: 4, stuff: SKIN.BONE });
      limb(K, [[s * 0.15, top + 0.18, -0.12], [s * 0.21, top + 0.1, -0.24], [s * 0.18, top + 0.07, -0.38]], (t) => 0.075 - t * 0.045, roast(0), { sides: 6, capB: OAK[1], stuff: SKIN.LEATHER });
      limb(K, [[s * 0.15, top + 0.18, 0.3], [s * 0.22, top + 0.1, 0.24], [s * 0.2, top + 0.07, 0.1]], (t) => 0.1 - t * 0.06, roast(0), { sides: 6, capB: OAK[1], stuff: SKIN.LEATHER });
    }
    // Scored across the back, and dressed about with apples and leaves.
    for (let k = 0; k < 4; k++) stroke(K, steps(4, (t) => [-0.13 + t * 0.26, 0.36 - k * 0.13]), 0.014, (a, b) => [a, top + 0.255 + Math.sqrt(Math.max(0, 0.205 ** 2 - (a * 0.86) ** 2)) + 0.004, b - 0.02], UP, 0x4a200e, { stuff: SKIN.LEATHER });
    for (let k = 0; k < 9; k++) {
      const a = k * 0.698 + 0.2;
      const [x, z] = [Math.cos(a) * 0.33, 0.05 + Math.sin(a) * 0.44];
      if (Math.abs(x) > 0.1) fruit(K, x, top + 0.09, z, 0.055, k % 3 ? GILT[3] : ROSE[2]);
      K.next();
      K.of(SKIN.LEAF);
      for (const e of [-0.3, 0.3]) blade(K, [x, top + 0.05, z], [Math.cos(a + e), 0.1, Math.sin(a + e)], UP, 0.14, 0.09, LEAF[4]);
      K.of();
    }
    for (const z of [-0.84, 0.84]) branches(K, G, [0, top, z], 0.42, { n: 0, seed });
  } else if (kind === 2) {
    // Fruit, piled on a foot of silver.
    K.turn([0, top, 0], 'y', [[0.17, 0], [0.15, 0.03, SILVER[3]], [0.045, 0.07, SILVER[4]], [0.06, 0.15, SILVER[3]], [0.04, 0.24, SILVER[4]], [0.2, 0.3, SILVER[3]], [0.37, 0.38, SILVER[4]], [0.34, 0.37, SILVER[5]], [0.2, 0.34, SILVER[2]]], { sides: 12, stuff: BRASS });
    for (let r = 0; r < 4; r++) for (let k = 0; k < 9 - r * 2; k++) {
      const a = (k / (9 - r * 2)) * TAU + r;
      const q = 0.27 - r * 0.075;
      fruit(K, Math.cos(a) * q, top + 0.44 + r * 0.11, Math.sin(a) * q, 0.086, pick([VELVET[4], ROSE[3], GILT[3], LEAF[5], 0x4c2a5c, 0xc8803a], k + r * 10, seed), { stalk: r > 1 });
    }
    // Grapes over the edge.
    for (const [a, c] of [[0.6, 0x5a3070], [3.4, 0x7a9a4a]]) for (let k = 0; k < 9; k++) K.orb([Math.cos(a) * (0.35 + 0.03 * (k % 2)) + ((k % 3) - 1) * 0.045 * (1 - k * 0.07), top + 0.38 - k * 0.028, Math.sin(a) * 0.37 + (k % 2) * 0.04], 0.036, shade(c, 0.85 + (k % 3) * 0.12), { rows: 3, sides: 5, stuff: SKIN.LEAF });
    for (const [x, z] of [[-0.12, -0.7], [0.14, -0.6], [0.02, 0.78]]) {
      // Decanters, the red in them to the shoulder.
      K.turn([x, top, z], 'y', [[0.08, 0], [0.1, 0.05, 0x5a0c1c], [0.095, 0.16, 0x6e1022], [0.035, 0.26, SILVER[3]], [0.028, 0.4, SILVER[4]], [0.045, 0.43, SILVER[5]], [0.02, 0.44, SILVER[3]], [0.045, 0.49, SILVER[4]], [0, 0.55, SILVER[5]]], { sides: 7, stuff: SKIN.ICE });
    }
    branches(K, G, [0, top, 0.46], 0.42, { n: 0, seed });
  } else {
    // A pie with a lattice over it, one piece gone.
    dish(K, 0, -0.32, 0.3);
    const P = [0, top, -0.32];
    K.turn(P, 'y', [[0.22, 0.03], [0.26, 0.2, GILT[2]], [0.29, 0.22, GILT[3]], [0.25, 0.26, GILT[4]], [0.22, 0.23, GILT[3]], [0, 0.25, 0x7a1828]], { sides: 13, from: 0.06, to: 0.92, stuff: SKIN.STRAW });
    for (const a of [0.06 * TAU, 0.92 * TAU]) K.face([[0, top + 0.03, -0.32], [Math.cos(a) * 0.24, top + 0.03, -0.32 + Math.sin(a) * 0.24], [Math.cos(a) * 0.25, top + 0.24, -0.32 + Math.sin(a) * 0.25], [0, top + 0.24, -0.32]], [Math.cos(a + (a < 1 ? -1.57 : 1.57)), 0, Math.sin(a + (a < 1 ? -1.57 : 1.57))], 0x8a2030, { stuff: SKIN.STRAW });
    for (let k = 0; k < 7; k++) {
      const a = TAU * (0.14 + k * 0.115);
      K.bar([0, top + 0.262, -0.32], [Math.cos(a) * 0.23, top + 0.25, -0.32 + Math.sin(a) * 0.23], 0.035, 0.016, GILT[3], { up: UP, stuff: SKIN.STRAW, skip: 'nfa' });
    }
    bloom(K, [0, top + 0.27, -0.32], UP, 0.07, 3, { far: true });
    for (const [x, z, h, a] of [[-0.12, 0.2, 0.44, 0.4], [0.15, 0.36, 0.36, 2.2]]) {
      // A ewer with a lip and a high handle.
      const f = [Math.cos(a), 0, Math.sin(a)];
      K.turn([x, top, z], 'y', [[0.075, 0], [0.04, 0.03, SILVER[3]], [0.1, h * 0.28, SILVER[3]], [0.105, h * 0.42, SILVER[4]], [0.045, h * 0.7, SILVER[4]], [0.06, h, SILVER[5]], [0.045, h - 0.02, SILVER[1]], [0, h - 0.04, SILVER[0]]], { sides: 8, stuff: BRASS });
      K.line([go([x, top + h * 0.98, z], f, -0.05), go([x, top + h * 1.05, z], f, -0.14), go([x, top + h * 0.7, z], f, -0.17), go([x, top + h * 0.4, z], f, -0.1)], 0.015, SILVER[4], { sides: 4, stuff: BRASS, ends: false });
      K.face([go([x, top + h, z], f, 0.12), go(go([x, top + h * 0.98, z], f, 0.04), [-f[2], 0, f[0]], 0.04), go([x, top + h * 0.8, z], f, 0.045), go(go([x, top + h * 0.98, z], f, 0.04), [f[2], 0, -f[0]], 0.04)], f, SILVER[4], { stuff: BRASS });
    }
    // A glass that went over, and has not been wiped up.
    inlay(K, steps(13, (t) => { const a = t * TAU * 0.93; const r = 0.8 + h1(Math.round(t * 13), seed, 3) * 0.5; return [-0.34 + Math.cos(a) * 0.22 * r, 0.7 + Math.sin(a) * 0.16 * r]; }), (a, b) => [a, top + 0.006, b], UP, VELVET[2]);
    K.in([-0.5, top + 0.06, 0.62], { yaw: 0.9, pitch: 1.45 }, () => K.turn([0, 0, 0], 'y', [[0.05, -0.1], [0.012, -0.08, SILVER[3]], [0.012, 0.02, SILVER[4]], [0.06, 0.1, SILVER[4]], [0.052, 0.19, SILVER[5]], [0, 0.1, SILVER[1]]], { sides: 6, stuff: BRASS }));
    branches(K, G, [0, top, 0.8], 0.5, { n: 2, reach: 0.18, seed });
  }
  return pieces(K, G);
}

/** The end of such a table: a metre of it, the cloth hanging square, and an armchair drawn up. The chair is at -z. */
export function buildTableHead(seed = 1) {
  const [K] = trio(seed + 60);
  tableCloth(K, 0, 0.5);
  const hem = (x) => 0.44 + Math.abs(Math.cos((x / 0.5) * Math.PI)) ** 1.3 * 0.1;
  const V = [0, 0.13, 0.27, 1];
  shell(K, 16, 3, (i, j) => { const x = -1 + i / 8; return [x * (j === 3 ? 0.98 : 1.03), hem(x) + (1 - hem(x)) * V[j], j === 3 ? 0 : -0.04 - Math.cos((x / 0.25) * Math.PI) * 0.03 * (1 - V[j] * 0.6)]; }, (i, j) => (j === 0 ? SILVER[4] : j === 1 ? VELVET[3] : LINEN[4 - (i % 2)]), { stuff: CLOTH, side: -1, smooth: 0.8 });
  // The chair, broader and higher than the rest.
  chair(K, 0, -0.26, 0, { w: 0.4, tall: 2.02, arms: true });
  place(K, 0, 0.24, Math.PI, seed);
  return pieces(K);
}

/* ------------------------------------------------------------ candles ------------------------------------------------------------ */

/** Candles stood on the floor in their own wax, `n` of them. */
export function buildCandles(seed, n = 7, w = 0.55) {
  const [K, G] = trio(seed);
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + h1(k, seed) * 0.8;
    const o = k ? w * Math.sqrt(k / n) : 0;
    const [x, z, h, r] = [Math.cos(a) * o, Math.sin(a) * o, k ? 0.14 + h1(k, seed, 1) * 0.42 : 0.74, 0.055 + h1(k, seed, 2) * 0.035];
    // What has run down it has set about its foot, and run together with the next.
    K.next();
    K.of(SKIN.BONE).mound(x, z, r * 3 + 0.04, 0.055, [WAX[0], WAX[1]], { seed: seed + k, rings: 2, sides: 9, y: k * 0.0007, rough: 0.5, hem: 0 });
    K.of();
    taper(K, G, [x, 0.05, z], h, r, { sides: 7, run: false, fire: 0.17 + h1(k, seed, 6) * 0.07 });
    for (let q = 0; q < 2; q++) {
      const b = h1(q, seed, k + 9) * TAU;
      const l = h * (0.35 + h1(q, seed, k + 19) * 0.5);
      const f = [Math.cos(b), 0, Math.sin(b)];
      K.bar(go([x, 0.05 + h, z], f, r * 0.92), go([x, 0.05 + h - l, z], f, r * 1.02), 0.022, 0.018, WAX[2], { to: [1.6, 1.4], up: f, stuff: SKIN.BONE, skip: 'na' });
    }
  }
  return pieces(K, G);
}

/** A silver candlestick as tall as a man, seven branches to it. */
export function buildCandelabrum(seed = 1, ramp = SILVER) {
  const [K, G] = trio(seed);
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094 + 0.52;
    const on = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    K.line([on(0.05, 0.42), on(0.17, 0.4), on(0.26, 0.24), on(0.34, 0.09), on(0.44, 0.06)], (t) => 0.05 - t * 0.014, ramp[3], { sides: 5, stuff: BRASS });
    K.orb(on(0.44, 0.06), 0.065, ramp[4], { rows: 4, sides: 6, from: 0.1, stuff: BRASS });
  }
  K.turn([0, 0, 0], 'y', [[0.03, 0.24], [0.1, 0.32, ramp[3]], [0.12, 0.38, ramp[4]], [0.05, 0.46, ramp[3]], [0.042, 0.8, ramp[3]], [0.095, 0.88, ramp[4]], [0.095, 0.93, ramp[4]], [0.042, 1.02, ramp[3]], [0.036, 1.3, ramp[4]], [0.11, 1.4, ramp[3]], [0.05, 1.5, ramp[4]], [0.036, 1.84, ramp[3]], [0.105, 1.93, ramp[4]], [0, 1.94, ramp[2]]], { sides: 8, stuff: BRASS });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const [r, y] = k % 2 ? [0.58, 1.62] : [0.4, 1.8];
    const on = (q, h) => [Math.cos(a) * q, h, Math.sin(a) * q];
    // Each arm goes down, out, and up in a scroll, with a leaf on it.
    K.line([on(0.05, 1.42), on(r * 0.36, 1.32), on(r * 0.75, 1.36), on(r, 1.5), on(r, y - 0.02)], (t) => 0.034 - t * 0.012, ramp[3], { sides: 4, stuff: BRASS, ends: false });
    K.next();
    K.of(BRASS);
    blade(K, on(r * 0.5, 1.35), unit([Math.cos(a), 0.9, Math.sin(a)]), unit([-Math.cos(a), 1, -Math.sin(a)]), 0.16, 0.1, ramp[4], 0.3);
    K.of();
    K.turn(on(r, y - 0.04), 'y', [[0.02, 0], [0.09, 0.06, ramp[4]], [0.075, 0.09, ramp[4]], [0, 0.08, ramp[2]]], { sides: 6, stuff: BRASS });
    taper(K, G, on(r, y + 0.04), 0.22 + h1(k, seed) * 0.12, 0.044, { sides: 6 });
  }
  taper(K, G, [0, 1.94, 0], 0.4, 0.052, { sides: 6 });
  return pieces(K, G);
}

/** An iron bracket for three candles, against a wall: its back is to -z, at the height it is put. */
export function buildSconce(seed = 1) {
  const [K, G] = trio(seed);
  // The plate: a leaf-shaped shield with a bevelled face and a rose on it.
  const P = [[0, -0.46], [0.14, -0.26], [0.18, 0], [0.14, 0.24], [0, 0.45], [-0.14, 0.24], [-0.18, 0], [-0.14, -0.26]];
  K.next();
  K.of(IRON);
  for (let k = 0; k < 8; k++) {
    const [a, b] = [P[k], P[(k + 1) % 8]];
    K.face([[...a, 0], [...b, 0], [b[0] * 0.74, b[1] * 0.8, 0.075], [a[0] * 0.74, a[1] * 0.8, 0.075]], [a[0] + b[0], (a[1] + b[1]) * 0.5, 0.3], JET[4], { rims: [1, 1, 1, 1] });
  }
  K.face(P.map(([a, b]) => [a * 0.74, b * 0.8, 0.075]), Z, JET[3]);
  K.of();
  bloom(K, [0, 0.12, 0.085], Z, 0.09, seed, { far: true });
  K.line([[0, -0.1, 0.07], [0, -0.16, 0.2], [0, -0.06, 0.31], [0, 0.05, 0.33]], 0.03, JET[4], { sides: 4, stuff: IRON, ends: false });
  for (const s of [-1, 1]) K.line([[s * 0.01, -0.12, 0.16], [s * 0.2, -0.17, 0.3], [s * 0.34, -0.08, 0.33], [s * 0.36, 0.09, 0.33]], (t) => 0.027 - t * 0.007, JET[4], { sides: 4, stuff: IRON, ends: false });
  for (const [x, y] of [[-0.36, 0.08], [0, 0.04], [0.36, 0.08]]) {
    K.turn([x, y, 0.33], 'y', [[0.03, 0], [0.095, 0.035, JET[4]], [0.08, 0.06, JET[5]], [0, 0.05, JET[2]]], { sides: 6, stuff: IRON });
    taper(K, G, [x, y + 0.05, 0.33], 0.24 + h1(Math.round(x * 9), seed) * 0.12, 0.048, { sides: 6 });
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ what hangs over the hall ------------------------------------------------------------ */

/** An iron wheel of candles on its chain, `r` across: it hangs from y 0. A smaller wheel hangs over it, and the thorn of the house round both. */
export function buildWheel(seed = 1, r = 1.5, n = 16) {
  const [K, G] = trio(seed);
  K.vary = 0.03;
  const hang = (R, y, m) => {
    const w = 0.055;
    K.turn([0, y, 0], 'y', [[R - w, -0.09], [R + w, -0.09, JET[2]], [R + w + 0.02, -0.03, JET[3]], [R + w, 0.09, JET[4]], [R - w, 0.09, JET[4]], [R - w, -0.09, JET[2]]], { sides: m * 2, stuff: IRON });
    for (let k = 0; k < m; k++) {
      const a = (k / m) * TAU;
      const f = [Math.cos(a), 0, Math.sin(a)];
      const at = go([0, y, 0], f, R);
      K.turn(go(at, UP, 0.08), 'y', [[0.03, 0], [0.115, 0.05, JET[4]], [0.1, 0.09, JET[5]], [0, 0.07, JET[2]]], { sides: 6, stuff: IRON });
      taper(K, G, go(at, UP, 0.155), 0.2 + h1(k, seed) * 0.14, 0.05, { sides: 5 });
      // Thorns bent out from under the rim.
      if (k % 2) K.turn(go(go(at, UP, -0.05), f, 0.05), unit(go(f, UP, -1.1)), [[0.05, 0], [0.03, 0.12, JET[3]], [0, 0.28, JET[5]]], { sides: 4, stuff: IRON });
    }
  };
  hang(r, -2.7, n);
  hang(r * 0.5, -1.9, Math.round(n / 2));
  for (let k = 0; k < 4; k++) {
    const a = k * 1.571 + 0.785;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    links(K, [c * r, -2.6, s * r], [c * r * 0.52, -1.96, s * r * 0.52], 0.26, JET[4]);
    K.line([[c * r * 0.5, -1.84, s * r * 0.5], [c * r * 0.34, -1.5, s * r * 0.34], [c * r * 0.1, -1.24, s * r * 0.1], [0, -0.94, 0]], 0.03, JET[4], { sides: 4, stuff: IRON, ends: false });
    // Spokes to a boss in the middle, bowed.
    K.line([[c * r, -2.72, s * r], [c * r * 0.55, -2.84, s * r * 0.55], [0, -2.74, 0]], 0.035, JET[3], { sides: 4, stuff: IRON, ends: false });
  }
  K.turn([0, -3.04, 0], 'y', [[0, 0], [0.04, 0.08, JET[4]], [0.15, 0.2, JET[3]], [0.17, 0.32, JET[4]], [0.08, 0.42, JET[4]], [0, 0.46, JET[4]]], { sides: 8, stuff: IRON });
  K.orb([0, -0.9, 0], 0.12, JET[4], { rows: 5, sides: 8, stuff: IRON });
  links(K, [0, -0.8, 0], [0, 0.02, 0], 0.24, JET[4]);
  return pieces(K, G);
}

/** A cut drop of glass at p, `h` long and `r` across, its point down. */
function drop(J, p, r, h, color) {
  J.next();
  J.of(SKIN.ICE);
  const q = [0, 1, 2, 3].map((k) => [p[0] + Math.cos(k * 1.5708 + p[0]) * r, p[1] + h * 0.18, p[2] + Math.sin(k * 1.5708 + p[0]) * r]);
  for (let k = 0; k < 4; k++) {
    const [a, b] = [q[k], q[(k + 1) % 4]];
    const o = sub(lerp3(a, b, 0.5), [p[0], p[1], p[2]]);
    J.face([a, b, [p[0], p[1] + h * 0.5, p[2]]], [o[0], 0.05, o[2]], shade(color, k % 2 ? 1 : 1.12));
    J.face([a, b, [p[0], p[1] - h * 0.5, p[2]]], [o[0], -0.05, o[2]], shade(color, k % 2 ? 0.82 : 0.96));
  }
  J.of();
}
/** The ballroom's own light: silver and glass in four tiers, five metres across, and a hundred candles. Hangs from y 0. */
export function buildCrystal(seed = 1, r = 2.4) {
  const [K, G] = trio(seed);
  K.vary = 0.03;
  const LIT = 0xcfe2ff;
  const tiers = [[r, -3.3, 24], [r * 0.72, -2.5, 18], [r * 0.46, -1.8, 12], [r * 0.22, -1.2, 6]];
  tiers.forEach(([R, y, n], t) => {
    K.turn([0, y, 0], 'y', [[R - 0.05, -0.05], [R + 0.05, -0.05, GILT[2]], [R + 0.075, 0, GILT[4]], [R + 0.05, 0.055, GILT[4]], [R - 0.05, 0.055, GILT[3]], [R - 0.05, -0.05, GILT[2]]], { sides: Math.max(12, Math.round(n * 1.5)), stuff: BRASS });
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + t * 0.2;
      const at = (q, h) => [Math.cos(a) * q, y + h, Math.sin(a) * q];
      K.turn(at(R, 0.05), 'y', [[0.025, 0], [0.08, 0.035, GILT[4]], [0, 0.05, GILT[3]]], { sides: 5, stuff: BRASS });
      taper(K, G, at(R, 0.09), 0.2, 0.042, { sides: 5, run: false, fire: 0.2 });
      // A drop of glass under every candle, and strings of them up to the next ring.
      const l = 0.24 + (k % 3) * 0.08;
      drop(k % 2 ? G : K, at(R, -0.07 - l / 2), 0.065, l * 1.15, k % 2 ? LIT : SILVER[5]);
      const up = tiers[t + 1] || [0.06, -0.5];
      if (k % 2 === 0) for (let i = 1; i < 7; i++) {
        const f = i / 7;
        const b = (up[1] - y) * f - Math.sin(f * Math.PI) * 0.24;
        drop(i % 3 ? K : G, at(R + (up[0] - R) * f, b), 0.058, 0.2, i % 3 ? SILVER[5] : 0xe4eeff);
      }
    }
    for (let k = 0; k < 6; k++) {
      const a = k * 1.047 + 0.2;
      const at = (q, h) => [Math.cos(a) * q, y + h, Math.sin(a) * q];
      K.line([at(R, 0), at(R * 0.72, -0.12), at(R * 0.4, 0.02), at(0.06, 0.16)], (t2) => 0.03 + t2 * 0.012, GILT[3], { sides: 4, stuff: BRASS, ends: false });
    }
    K.turn([0, y + 0.06, 0], 'y', [[0.07, 0], [0.16, 0.06, GILT[3]], [0.16, 0.14, GILT[4]], [0.07, 0.22, GILT[4]]], { sides: 8, stuff: BRASS });
  });
  K.rod([0, -3.5, 0], [0, 0, 0], 0.07, GILT[3], { sides: 7, ends: '', stuff: BRASS });
  // The bowl of drops at the foot of it, ring within ring.
  let c = 0;
  for (const [m, o] of [[16, 1.08], [13, 0.82], [9, 0.55], [5, 0.28]]) for (let k = 0; k < m; k++) {
    const a = ((k + (m % 2) * 0.5) / m) * TAU;
    const y = -3.42 - Math.sqrt(Math.max(0, 1.21 - o * o)) * 0.85;
    drop(c++ % 3 ? K : G, [Math.cos(a) * o, y, Math.sin(a) * o], 0.09, 0.42, c % 3 ? SILVER[5] : 0xd8e6ff);
  }
  K.turn([0, -4.58, 0], 'y', [[0, 0], [0.06, 0.06, GILT[4]], [0.15, 0.2, GILT[3]], [0.12, 0.34, GILT[4]], [0.05, 0.5, GILT[3]], [0.05, 1.1, GILT[3]]], { sides: 8, stuff: BRASS });
  return pieces(K, G);
}

/* ------------------------------------------------------------ plate armour ------------------------------------------------------------ */

/** A suit of plate on its stand, a halberd in its hand: it is only a suit. Faces +z. */
export function buildArmour(seed = 1) {
  const [K] = trio(seed);
  const P = seed % 2 ? SILVER : [JET[1], JET[2], JET[3], JET[4], JET[5], SILVER[3]];
  const M = { stuff: BRASS };
  const up = 0.22;
  string(K, 1.02, 0.92, 0, 0.13, 0.04, ASH[2], { slope: 0.2, under: false });
  string(K, 0.98, 0.88, 0.13, 0.09, 0.02, ASH[4], { slope: 0.5, under: false });
  for (const s of [-1, 1]) {
    // A shoe of plates, greave, knee with its wing, thigh.
    for (let k = 0; k < 4; k++) K.hexa([[-0.085, 0, 0], [0.085, 0, 0], [0.08 - k * 0.013, 0, 0.1], [-0.08 + k * 0.013, 0, 0.1], [-0.06, 0.13 - k * 0.025, 0.01], [0.06, 0.13 - k * 0.025, 0.01], [0.055 - k * 0.01, 0.105 - k * 0.027, 0.1], [-0.055 + k * 0.01, 0.105 - k * 0.027, 0.1]].map(([x, y, z]) => [x * (1 - k * 0.12) + s * (0.17 + k * 0.012), y + up, z - 0.1 + k * 0.09]), P[k % 2 ? 4 : 3], { skip: 'na', ...M });
    K.turn([s * 0.17, up + 0.06, -0.02], 'y', [[0.085, 0], [0.075, 0.08, P[3]], [0.11, 0.3, P[4]], [0.09, 0.46, P[3]]], { sides: 8, ...M });
    K.orb([s * 0.17, up + 0.57, 0.02], [0.105, 0.11, 0.125], P[4], { rows: 5, sides: 8, ...M });
    K.next();
    K.of(BRASS);
    K.face([[s * 0.26, up + 0.5, 0.0], [s * 0.33, up + 0.53, -0.05], [s * 0.34, up + 0.62, -0.05], [s * 0.26, up + 0.64, 0.0]], [s, 0, 1], P[5], { rims: [1, 1, 1, 0] });
    K.of();
    K.turn([s * 0.17, up + 0.62, -0.01], 'y', [[0.1, 0], [0.13, 0.12, P[3]], [0.15, 0.36, P[4]]], { sides: 8, ...M });
    // Three lames to the shoulder, and the arm bent to hold.
    for (const [y, r, z] of [[1.7, 0.175, 0], [1.62, 0.19, 0], [1.54, 0.175, 0]]) K.orb([s * 0.37, up + y - 0.06, z], [r, 0.12, r * 0.95], y > 1.6 ? P[4] : P[3], { rows: 4, sides: 8, from: 0.42, ...M });
    limb(K, [[s * 0.41, up + 1.52, 0], [s * 0.45, up + 1.36, 0.02], [s * 0.46, up + 1.22, 0.05]], (t) => 0.095 - t * 0.015, P[3], { sides: 7, ...M });
    K.orb([s * 0.46, up + 1.19, 0.05], 0.095, P[5], { rows: 4, sides: 7, ...M });
    limb(K, [[s * 0.46, up + 1.18, 0.07], [s * 0.44, up + 1.08, 0.2], [s * 0.42, up + 1.04, 0.28]], (t) => 0.075 + (t > 0.9 ? 0.03 : 0), P[4], { sides: 7, capB: P[1], ...M });
    K.box(s * 0.42 - 0.055, up + 0.98, 0.27, s * 0.42 + 0.055, up + 1.08, 0.38, JET[3], { stuff: SKIN.LEATHER, skip: 'a' });
    for (let k = 0; k < 4; k++) K.bar([s * 0.42 - 0.05, up + 0.99 + k * 0.026, 0.385], [s * 0.42 + 0.05, up + 0.99 + k * 0.026, 0.385], 0.024, 0.024, P[3], { ...M, skip: 'd' });
  }
  // Skirt of hoops, a crimson fall in front; breast with its keel; a gorget.
  K.turn([0, up + 0.78, 0], 'y', [[0.33, 0], [0.31, 0.075, P[3]], [0.315, 0.075, P[1]], [0.29, 0.15, P[4]], [0.295, 0.15, P[1]], [0.265, 0.23, P[3]], [0.24, 0.31, P[4]]], { sides: 12, squash: 0.78, ...M });
  K.cloth(2, 3, (i, j) => [(i - 1) * (0.085 + j * 0.012), up + 1.06 - j * 0.16, 0.2 + j * 0.035 + (i === 1 ? 0.03 : 0)], (i, j) => VELVET[j === 2 ? 4 : 3], { thin: 0, out: Z, stuff: CLOTH });
  limb(K, [[0, up + 1.05, 0], [0, up + 1.2, 0.02], [0, up + 1.42, 0.03], [0, up + 1.6, 0.01], [0, up + 1.7, 0]], (t, q) => { const f = Math.abs(Math.cos(q)); return [0.21, 0.24, 0.31, 0.27, 0.13][Math.round(t * 4)] * (f > 0.9 ? (Math.cos(q) > 0 ? 0.92 : 0.7) : 1 - f * 0.18); }, (t, q, n) => P[n[1] > 0.3 ? 4 : 3], { sides: 12, up: Z, smooth: 0.55, ...M });
  K.turn([0, up + 1.03, 0], 'y', [[0.24, 0], [0.255, 0.02, OAK[3]], [0.255, 0.06, OAK[3]], [0.235, 0.075, OAK[2]]], { sides: 12, squash: 0.8, stuff: SKIN.LEATHER });
  crescent(K, [0, up + 1.45, 0.285], X, UP, 0.085, GILT[4], { deep: 0.012, n: 6 });
  K.turn([0, up + 1.66, 0], 'y', [[0.17, 0], [0.14, 0.05, P[4]], [0.13, 0.12, P[2]]], { sides: 10, ...M });
  // The helm: a skull to it, a pointed visor with sights and breaths, a comb, the plume.
  K.turn([0, up + 1.74, 0], 'y', [[0.15, 0], [0.175, 0.12, P[3]], [0.175, 0.26, P[4]], [0.13, 0.38, P[4]], [0.05, 0.43, P[5]], [0, 0.435, P[5]]], { sides: 10, ...M });
  K.next();
  K.of(BRASS);
  const y0 = up + 1.74;
  for (const s of [-1, 1]) {
    K.face([[s * 0.165, y0 + 0.04, 0.03], [0, y0 + 0.02, 0.21], [0, y0 + 0.17, 0.27], [s * 0.182, y0 + 0.17, 0.04]], [s, 0, 1], P[3], { rims: [1, 1, 1, 1] });
    K.face([[s * 0.182, y0 + 0.17, 0.04], [0, y0 + 0.17, 0.27], [0, y0 + 0.2, 0.25], [s * 0.18, y0 + 0.2, 0.04]], [s, 0, 1], 0x0a080c, { stuff: SKIN.DARK });
    K.face([[s * 0.18, y0 + 0.2, 0.04], [0, y0 + 0.2, 0.25], [0, y0 + 0.31, 0.16], [s * 0.16, y0 + 0.31, 0.03]], [s, 0.5, 1], P[4], { rims: [1, 1, 0, 1] });
    for (let k = 0; k < 3; k++) K.face([[s * (0.04 + k * 0.035), y0 + 0.06, 0.185 - k * 0.038], [s * (0.052 + k * 0.035), y0 + 0.06, 0.172 - k * 0.038], [s * (0.052 + k * 0.035), y0 + 0.13, 0.196 - k * 0.043], [s * (0.04 + k * 0.035), y0 + 0.13, 0.21 - k * 0.043]].map((p) => [p[0], p[1], p[2] + 0.012]), [s, 0, 1], 0x0a080c, { stuff: SKIN.DARK });
  }
  K.of();
  K.line([[0, y0 + 0.4, 0.06], [0, y0 + 0.62, -0.02], [0, y0 + 0.66, -0.2], [0, y0 + 0.48, -0.34], [0, y0 + 0.2, -0.38]], (t) => 0.03 + Math.sin(t * 2.6) * 0.055, (t, j) => VELVET[j % 2 ? 4 : 3], { sides: 6, stuff: CLOTH });
  // What it holds.
  const [hx, hz] = [0.42, 0.33];
  K.rod([hx, up, hz], [hx, 2.62, hz], 0.028, OAK[3], { sides: 6, ends: '', stuff: WOOD });
  const at = (a, b, d) => [hx + a, 2.55 + b, hz + d];
  const plate = (Q, edge, c) => { K.next(); K.of(BRASS); for (const s of [-1, 1]) K.face(Q.map(([a, b], k) => at(a, b, edge.includes(k) ? 0 : s * 0.02)), [0, 0, s], c, { rims: Q.map(() => 1) }); K.of(); };
  plate([[0.02, -0.12], [0.02, 0.1], [0.28, 0.26], [0.33, 0.04], [0.28, -0.2]], [2, 3, 4], SILVER[4]);
  plate([[-0.02, 0.08], [-0.02, -0.06], [-0.26, 0.0]], [2], SILVER[3]);
  K.turn(at(0, 0.04, 0), 'y', [[0.045, -0.24], [0.045, 0.12, SILVER[2]], [0.028, 0.16, SILVER[3]], [0.05, 0.28, SILVER[4]], [0, 0.62, SILVER[5]]], { sides: 4, ...M });
  return pieces(K);
}

/* ------------------------------------------------------------ the hearth ------------------------------------------------------------ */

/** The great hearth of the hall, `w` across: a fire is laid in it, and the hood goes up into the wall with the house's arms on it. The flames are drawn apart, at z 0.6. */
export function buildHearth(w = 7, seed = 1) {
  const [K, G] = trio(seed + 11);
  const S = SKIN.STONE;
  const h = w / 2;
  const mouth = h - 1.25;
  const path = roundPath(mouth, 1.7, { jamb: 2, n: 12, y0: 0.2, flat: 0.75 / mouth });
  const front = 1.2;
  // The hearthstone, the breast and its arch, the dark behind.
  block(K, -h, 0, -0.4, h, 0.2, 1.9, ASH[3], { b: 0.05, stuff: S });
  const tones = ashlar(ASH, 1);
  for (const s of [-1, 1]) K.stones([s < 0 ? -h + 0.2 : mouth + 0.02, 0.2, front], [h - 0.22 - mouth, 0, 0], [0, 1.5, 0], tones, { row: 0.5, long: 0.8, mortar: mortar(ASH, 1), ends: false, seed: seed + s });
  wallRound(K, offset(path, 0.12), -h + 0.2, h - 0.2, 1.7, 2.62, front - 0.01, ASH[3]);
  archRing(K, path, 0.36, front - 0.3, front + 0.05, [ASH[4], ASH[3], ASH[5]], { proud: 0.03 });
  for (const s of [-1, 1]) K.box(s < 0 ? -h + 0.2 : h - 0.2, 0.2, -0.4, s < 0 ? -h + 0.2 : h - 0.2, 2.62, front, ASH[2], { stuff: S, skip: s < 0 ? 'nfabc' : 'nfacd' });
  const back = roundPath(mouth * 0.86, 1.6, { jamb: 1, n: 8, y0: 0.2, flat: 0.62 / mouth });
  K.next();
  K.of(S);
  K.face(back.map(([x, y]) => [x, y, -0.3]), Z, 0x1c1518);
  const deep = roundPath(mouth, 1.7, { jamb: 1, n: 8, y0: 0.2, flat: 0.75 / mouth });
  for (let k = 0; k < deep.length - 1; k++) {
    const [a, b, c, d] = [deep[k], deep[k + 1], back[k + 1], back[k]];
    K.face([[...a, front - 0.3], [...b, front - 0.3], [...c, -0.3], [...d, -0.3]], [-(a[0] + b[0]), k > 0 && k < deep.length - 2 ? -3 : 0, 0.2], [0x2c2226, 0x241c20][k % 2], { rims: [1, 1, 0, 1], tones: [1, 1, 0.5, 0.5] });
  }
  K.of();
  // Pillars of black marble at either hand, a rose over the middle of the arch.
  for (const s of [-1, 1]) {
    const at = [s * (h - 0.62), 0.2, 1.4];
    K.turn(at, 'y', [[0.36, 0], [0.36, 0.1, JET[3]], [0.3, 0.16, JET[4]], [0.33, 0.22, SILVER[3]], [0.24, 0.3, SILVER[4]], [0.225, 2.02, JET[2]], [0.27, 2.06, SILVER[4]], [0.23, 2.12, SILVER[3]], [0.27, 2.24, SILVER[3]], [0.42, 2.42, SILVER[4]]], { sides: 12, stuff: SKIN.MARBLE });
    K.next();
    K.of(BRASS);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; const f = [Math.cos(a), 0, Math.sin(a)]; blade(K, go([at[0], 2.32, at[2]], f, 0.25), unit(go(UP, f, 0.55)), f, 0.32, 0.18, SILVER[4], 0.25); }
    K.of();
  }
  bloom(K, [0, 2.5, front + 0.12], Z, 0.24, 1);
  // The shelf, moulded, dentils under it.
  string(K, w - 0.34, 1.9, 2.62, 0.13, 0.06, ASH[4], { z: 0.6, slope: 0 });
  const teeth = Math.round(w / 0.36);
  for (let k = 0; k < teeth; k++) K.box(-h + 0.12 + ((w - 0.24) * (k + 0.25)) / teeth, 2.75, 1.5, -h + 0.12 + ((w - 0.24) * (k + 0.75)) / teeth, 2.86, 1.66, ASH[4], { stuff: S, skip: 'fa' });
  string(K, w - 0.2, 1.94, 2.86, 0.2, 0.1, ASH[5], { z: 0.68, slope: 0.35 });
  // The hood, going back as it rises, its stones laid in courses, the arms on it.
  const [y0, y1] = [3.06, 5.6];
  const half = (y) => h - 0.5 - (y - 3.05) * 0.5;
  const face = (y) => 1.2 - (y - 3.05) * 0.42;
  const R = 6;
  for (let k = 0; k < R; k++) {
    const [a, b] = [y0 + ((y1 - y0) * k) / R, y0 + ((y1 - y0) * (k + 1)) / R];
    const m = 7 - (k >> 1);
    const cuts = [0, ...Array.from({ length: m - 1 }, (_, q) => (q + 1 + (k % 2 ? 0.25 : -0.25) + (h1(q, seed, k) - 0.5) * 0.2) / m), 1];
    for (let q = 0; q < m; q++) {
      const at = (t, y) => [-half(y) + half(y) * 2 * t, y, face(y)];
      K.next();
      K.of(S, 'x').face([at(cuts[q], a), at(cuts[q + 1], a), at(cuts[q + 1], b), at(cuts[q], b)], Z, pick(tones, q, seed, k + 40), { rims: [-1, -1, -1, -1] });
    }
    for (const s of [-1, 1]) {
      K.next();
      K.face([[s * half(a), a, face(a)], [s * half(a), a, -0.4], [s * half(b), b, -0.4], [s * half(b), b, face(b)]], [s, 0.4, 0], pick(tones, k, seed, s + 50), { rims: [-1, 1, -1, 1] });
    }
  }
  K.of();
  for (const s of [-1, 1]) K.bar([s * (half(y0) - 0.06), y0, face(y0)], [s * (half(y1) - 0.06), y1, face(y1)], 0.2, 0.12, ASH[4], { up: Z, stuff: S, skip: 'nf' });
  const tilt = -Math.atan(0.42);
  K.in([0, 4.15, face(4.15) + 0.03], { yaw: 0, pitch: tilt }, () => {
    // A shield, crimson parted with a darker one, a silver rim, the crescent in its thorns.
    const E = [[-0.62, 0.72], [0.62, 0.72], [0.64, 0.1], [0.5, -0.4], [0, -0.92], [-0.5, -0.4], [-0.64, 0.1]];
    const I = E.map(([a, b]) => [a * 0.86, b * 0.86 + 0.01]);
    K.next();
    K.of(BRASS);
    E.forEach((p, k) => {
      const j = (k + 1) % E.length;
      const m = [(p[0] + E[j][0]) / 2, (p[1] + E[j][1]) / 2, 0];
      K.face([[...p, 0], [...E[j], 0], [...E[j], 0.09], [...p, 0.09]], m, SILVER[3], { rims: [1, 1, 1, 1] });
      K.face([[...p, 0.09], [...E[j], 0.09], [...I[j], 0.11], [...I[k], 0.11]], Z, SILVER[4], { rims: [1, 1, 1, 1] });
    });
    K.of();
    inlay(K, [I[0], [0, I[0][1]], I[4], I[5], I[6]], (a, b) => [a, b, 0.1], Z, VELVET[2]);
    inlay(K, [[0, I[0][1]], I[1], I[2], I[3], I[4]], (a, b) => [a, b, 0.1], Z, VELVET[3]);
    crescent(K, [0, 0.06, 0.1], X, UP, 0.25, SILVER[5], { deep: 0.05, n: 10 });
    thorns(K, [0, 0.06, 0.1], X, UP, 0.42, SILVER[4], { n: 9, w: 0.03, long: 0.12 });
  });
  // Dogs, logs and what is under them.
  for (const s of [-1, 1]) {
    K.turn([s * 0.95, 0.2, 1.02], 'y', [[0.1, 0], [0.05, 0.08, JET[3]], [0.045, 0.36, JET[4]], [0.085, 0.42, JET[4]], [0.045, 0.48, JET[4]], [0.04, 0.72, JET[3]], [0.12, 0.82, GILT[4]], [0.1, 0.92, GILT[4]], [0, 1.0, GILT[4]]], { sides: 7, stuff: IRON });
    K.bar([s * 0.95, 0.36, 1.0], [s * 0.95, 0.36, -0.15], 0.07, 0.07, JET[3], { stuff: IRON, skip: 'nf' });
  }
  K.mound(0, 0.35, 0.75, 0.2, [0x4a4246, 0x5c5458, 0x3a3236], { seed, rings: 3, sides: 12, y: 0.2, stuff: SKIN.EARTH });
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4;
    const q = Math.sqrt((k + 0.4) / 13);
    (k % 3 ? G : K).chunk([Math.cos(a) * q * 1.0, 0.36 - q * 0.1, 0.35 + Math.sin(a) * q * 0.44], 0.1 + h1(k, seed, 2) * 0.05, k % 3 ? (k % 2 ? EMBER : 0xffa040) : 0x2a1a18, { n: 5, seed: k });
  }
  for (const [z, y, t] of [[0.08, 0.55, 0.02], [0.62, 0.55, -0.03], [0.36, 0.82, 0.05]]) {
    const at = (x) => [x, y + x * t, z + x * t * 1.4];
    K.turn(at(-1.3), sub(at(1.3), at(-1.3)), [[0, 0], [0.13, 0.01, OAK[4], SKIN.END], [0.165, 0.05, OAK[2]], [0.155, 0.7, OAK[1]], [0.14, 1.3, 0x1a1210], [0.16, 1.95, OAK[1]], [0.15, 2.56, OAK[2]], [0, 2.6, OAK[4], SKIN.END]], { sides: 8, stuff: SKIN.ROUGH, grain: 'along' });
    for (let k = 0; k < 2; k++) { const x = -0.35 + k * 0.55 + z * 0.2; G.bar(go(at(x), [0, 0.12, 0.1], 1), go(at(x + 0.34), [0, 0.12, 0.1], 1), 0.05, 0.05, EMBER, { skip: 'nf', up: [0, 1, 1] }); }
  }
  for (let k = 0; k < 7; k++) if (k !== 3) taper(K, G, [-h + 0.5 + (k / 6) * (w - 1), 3.05, 1.42], 0.24 + h1(k, seed) * 0.34, 0.062, { sides: 6 });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the high seat ------------------------------------------------------------ */

/** The high seat: black oak and tarnished silver, wings of a bat for its back, oxblood where he sits. Three metres broad; faces +z. */
export function buildHighSeat() {
  const [K, G] = trio(77);
  const S = SKIN.MARBLE;
  // Two steps, their edges silver.
  for (const [y, w, z] of [[0, 1.75, 1.55], [0.22, 1.5, 1.25]]) {
    K.box(-w, y, -0.9, w, y + 0.16, z, JET[2], { stuff: S, skip: 'nfa' });
    string(K, w * 2, z + 0.9, y + 0.16, 0.06, 0.025, SILVER[3], { z: (z - 0.9) / 2, slope: 0.4, under: false, stuff: BRASS });
    K.face([[-w + 0.12, y + 0.223, -0.88], [w - 0.12, y + 0.223, -0.88], [w - 0.12, y + 0.223, z - 0.12], [-w + 0.12, y + 0.223, z - 0.12]], UP, JET[3], { stuff: S });
  }
  // The seat: a chest of oak, a carved front with an eye in it, a deep cushion.
  K.box(-0.95, 0.44, -0.7, 0.95, 1.2, 0.72, OAK[1], { stuff: WOOD, grain: 'x', skip: 'na' });
  K.box(-0.95, 1.08, 0.7, 0.95, 1.22, 0.82, SILVER[3], { stuff: BRASS, skip: 'a' });
  K.box(-0.95, 0.44, 0.7, 0.95, 0.54, 0.82, SILVER[2], { stuff: BRASS, skip: 'na' });
  for (let k = 0; k < 7; k++) {
    const x = -0.72 + k * 0.24;
    if (Math.abs(x) < 0.2) continue;
    // Little lancets cut along it.
    const L = [[x - 0.08, 0.6], [x + 0.08, 0.6], [x + 0.08, 0.86], [x, 1.02], [x - 0.08, 0.86]];
    inlay(K, L, (a, b) => [a, b, 0.725], Z, VELVET[2]);
    stroke(K, [L[0], L[4], L[3], L[2], L[1]], 0.03, (a, b) => [a, b, 0.735], Z, SILVER[4], { stuff: BRASS });
  }
  const eye = (r, y, z) => {
    G.orb([0, y, z], [r, r * 0.8, r * 0.5], RED, { rows: 5, sides: 8, from: 0, stuff: SKIN.BARE });
    G.in([0, y, z + r * 0.5], 0, () => G.face([[0, r * 0.6, 0.004], [r * 0.16, 0, 0.012], [0, -r * 0.6, 0.004], [-r * 0.16, 0, 0.012]], Z, 0x4a0010, { stuff: SKIN.BARE }));
    // Lids of silver about it.
    for (const s of [-1, 1]) K.line(steps(5, (t) => [(t * 2 - 1) * r * 1.5, y + s * Math.sin(t * Math.PI) * r * 0.95, z + 0.02 + Math.sin(t * Math.PI) * r * 0.3]), (t) => r * (0.1 + Math.sin(t * Math.PI) * 0.12), SILVER[4], { sides: 4, stuff: BRASS });
  };
  eye(0.17, 0.81, 0.74);
  shell(K, 6, 4, (i, j) => { const e = Math.min(i, 6 - i, 1) * Math.min(j, 4 - j, 1); return [(i / 3 - 1) * 0.78, 1.21 + e * 0.17 + (i === 3 && j === 2 ? 0.03 : 0), -0.52 + (j / 4) * 1.32]; }, (i, j) => VELVET[i === 0 || i === 5 || j === 3 ? 4 : 3], { stuff: CLOTH, smooth: 0.8 });
  for (const s of [-1, 1]) for (const z of [0.76]) K.turn([s * 0.76, 1.24, z], [0, -1, 0], [[0.02, 0], [0.04, 0.04, GILT[3]], [0.025, 0.07, GILT[2]], [0.05, 0.22, GILT[3]]], { sides: 5, stuff: CLOTH });
  for (const s of [-1, 1]) {
    // Arms on turned posts, a bat's skull for a hand to lie on.
    K.bar([s * 0.98, 1.78, -0.62], [s * 0.98, 1.78, 0.62], 0.3, 0.14, OAK[4], { skip: 'n' });
    for (const z of [-0.1, 0.5]) K.turn([s * 0.98, 0.44, z], 'y', [[0.12, 0], [0.12, 0.1, OAK[2]], [0.06, 0.18, OAK[3]], [0.1, 0.62, OAK[2]], [0.06, 1.02, OAK[3]], [0.075, 1.1, SILVER[3]], [0.06, 1.16, SILVER[4]], [0.11, 1.28, OAK[3]]], { sides: 6, stuff: WOOD, grain: 'along' });
    K.orb([s * 0.98, 1.92, 0.62], [0.17, 0.16, 0.2], SILVER[4], { rows: 5, sides: 8, stuff: BRASS });
    K.hexa([[-0.08, 1.8, 0.74], [0.08, 1.8, 0.74], [0.05, 1.8, 0.94], [-0.05, 1.8, 0.94], [-0.09, 1.95, 0.74], [0.09, 1.95, 0.74], [0.05, 1.88, 0.92], [-0.05, 1.88, 0.92]].map(([x, y, z]) => [x + s * 0.98, y, z]), SILVER[3], { stuff: BRASS, skip: 'a' });
    for (const q of [-1, 1]) {
      K.turn([s * 0.98 + q * 0.11, 2.0, 0.56], unit([q * 0.5, 1, -0.2]), [[0.07, 0], [0.045, 0.12, SILVER[4]], [0, 0.28, SILVER[4]]], { sides: 4, stuff: BRASS });
      G.orb([s * 0.98 + q * 0.075, 1.95, 0.78], 0.026, RED, { rows: 3, sides: 5, stuff: SKIN.BARE });
    }
    // The posts of the back, a candle on each.
    K.turn([s * 1.12, 0.44, -0.6], 'y', [[0.2, 0], [0.2, 0.2, SILVER[3]], [0.14, 0.28, SILVER[4]], [0.12, 1.2, OAK[3]], [0.18, 1.28, SILVER[4]], [0.12, 1.36, SILVER[3]], [0.12, 2.5, OAK[3]], [0.18, 2.58, SILVER[4]], [0.12, 2.66, SILVER[3]], [0.1, 3.84, OAK[3]], [0.19, 3.98, SILVER[4]], [0.19, 4.05, SILVER[5]], [0, 4.05, SILVER[2]]], { sides: 7, stuff: WOOD, grain: 'along' });
    taper(K, G, [s * 1.12, 4.49, -0.6], 0.42, 0.075, { sides: 7, fire: 0.3 });
    // A wing: an arm and four long fingers, and the skin hung between them in scallops.
    const wrist = [s * 1.62, 5.18, -0.7];
    const arm = curve([[s * 0.84, 4.0, -0.76], [s * 1.2, 4.6, -0.68], wrist], 3);
    limb(K, arm, (t) => 0.12 - t * 0.03, SILVER[3], { sides: 6, stuff: BRASS });
    K.turn(wrist, unit([s * 0.1, 1, 0.1]), [[0.1, -0.04], [0.09, 0.08, SILVER[4]], [0.05, 0.24, SILVER[4]], [0, 0.5, SILVER[5]]], { sides: 5, stuff: BRASS });
    const tips = [[2.5, 5.95], [2.44, 4.86], [2.02, 3.86], [1.42, 3.1], [0.92, 2.72]];
    const rays = tips.map(([x, y], k) => {
      const e = [s * x, y, -0.74];
      const m = go(lerp3(wrist, e, 0.45), [s * 0.12, 0.16 - k * 0.02, 0.06], 1);
      return curve([wrist, m, e], 3);
    });
    rays.forEach((r, k) => { if (k < 4) K.line(r, (t) => 0.065 * (1.05 - t * 0.8), SILVER[4], { sides: 5, stuff: BRASS }); });
    for (let k = 0; k < 4; k++) for (const side of [1, -1]) shell(K, 6, 3, (i, j) => {
      const t = i / 6;
      const [a, b] = [rays[k][i], rays[k + 1][i]];
      const q = j / 3;
      const p = lerp3(a, b, q);
      const sagged = Math.sin(q * Math.PI);
      // Each web is drawn in between its fingers, and bellies back.
      const back = lerp3(p, wrist, sagged * 0.24 * t * t);
      return [back[0], back[1], back[2] - sagged * 0.07 * t - 0.01 * side * -1];
    }, (i, j) => VELVET[(i + j) % 3 ? 2 : 1], { stuff: SKIN.LEATHER, side: s * side, smooth: 0.8 });
  }
  // The back: buttoned velvet between its posts, a frame of silver rising to a point.
  const top = (x) => 4.86 - Math.abs(x / 0.86) ** 1.6 * 0.72;
  const [nx, ny] = [8, 10];
  shell(K, nx, ny, (i, j) => {
    const x = (i / (nx / 2) - 1) * 0.86;
    const y = 1.36 + (top(x) - 1.36) * (j / ny);
    const pin = (i + j) % 2 === 0;
    return [x, y, -0.56 + (pin ? 0 : 0.055)];
  }, (i, j) => mix(VELVET[3], VELVET[4], (i + j) % 2 ? 0.1 : 0.45), { stuff: CLOTH, side: -1, smooth: 0.55 });
  for (let i = 1; i < nx; i++) for (let j = 1; j < ny; j++) if ((i + j) % 2 === 0) { const x = (i / 4 - 1) * 0.86; K.turn([x, 1.36 + (top(x) - 1.36) * (j / ny), -0.57], Z, [[0.03, 0], [0, 0.028, SILVER[4]]], { sides: 4, stuff: BRASS }); }
  K.line(steps(12, (t) => { const x = 0.92 * (1 - t * 2); return [x, top(x * 0.95) + 0.06, -0.55]; }), 0.075, SILVER[3], { sides: 6, stuff: BRASS });
  K.next();
  K.of(WOOD, 'y');
  K.face([[-1, 1.2, -0.78], [1, 1.2, -0.78], [1, 4.1, -0.78], [0, 5, -0.78], [-1, 4.1, -0.78]], [0, 0, -1], OAK[1], { rims: [1, 1, 1, 1, 1] });
  K.of();
  // The house's crescent over his head, an eye in it.
  crescent(K, [0, 5.38, -0.72], X, UP, 0.72, SILVER[5], { deep: 0.14, n: 12, stuff: BRASS });
  eye(0.19, 5.36, -0.64);
  return pieces(K, G);
}
