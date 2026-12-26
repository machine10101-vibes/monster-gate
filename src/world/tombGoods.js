import { CARN, GOLD, LAPIS, LINEN, TURQ } from '../entities/tombModel.js';
import { SKIN, TAU, UP, along, blobby, clamp, go, limb, mix, noise3, shade, shell, unit } from './formKit.js';
import { block, loft, pieces, trio } from './dwarfKit.js';
import {
  ALAB, AU, BRONZE, CEDAR, CLAY, JET, KOHL, MOON, PALE, ROCK, SAND, SUN, aim, apeHead, beads, coals, coin, column, cornice, dune, face, falconHead, fill, fire, gold, h1, jackalHead, lerp, line, links,
  lionHead, lotus, nemes, part, plane, ring, round, sand, sign, spot, wedjat, wing,
} from './tombKit.js';

/**
 * What lies about in the Tomb of Riddles (src/world/riddleTomb.js): the embalmers' gear, coffins and jars, gold, lamps, pots
 * and the sand that has come in on it all. Put together from tombKit.js. A unit is a metre, y 0 the floor.
 */

const X = [1, 0, 0];
const Z = [0, 0, 1];

/** Linen hung down a wall from a bronze rod, an eye painted on it, its hem in rags. Hangs from y 0, its back to -z. */
export function buildHanging(seed) {
  const [K, G] = trio(seed + 150);
  K.foot = 1;
  K.vary = 0.03;
  const long = 3.6 + h1(1, seed) * 1.4;
  const hem = (x) => -long + noise3(x * 2.4 + 9, 0, seed, 151) * 1.1;
  const z = (x, y) => 0.2 + Math.sin(x * 6.5 + y * 0.5 + seed) * 0.05 * clamp(-y * 1.2, 0.15, 1) + Math.sin(y * 0.9 + seed) * 0.03;
  const [nu, nv] = [16, 11];
  const at = (i, j) => {
    const x = lerp(-0.92, 0.92, i / nu) * (1 - Math.sin(clamp(j / nv, 0, 1) * Math.PI) * 0.04);
    const y = hem(x + (i % 2) * 0.14) * (j / nv);
    return [x, y, z(x, y)];
  };
  const edge = [CARN[2], LAPIS[2], TURQ[1]][seed % 3];
  K.cloth(nu, nv, at, (i, j) => {
    if (j > nv - 5 + h1(i, seed, 3) * 7) return null;
    if (j === nv - 1) return AU;
    return i === 1 || i === nu - 2 ? edge : j === 0 ? LINEN[3] : mix(LINEN[3], LINEN[4], 0.3 + h1(i >> 1, seed, 40 + (j >> 2)) * 0.7);
  }, { out: Z, thin: 0.012, seams: true });
  const on = (x, y, d) => [x, y, z(x, y) + d];
  wedjat(K, part(on, 0, -1.6), 0.56, [LAPIS[1], null, LAPIS[2], AU], { d: 0.034, stuff: SKIN.CLOTH });
  for (const y of [-0.62, -2.62]) line(K, on, along((t) => [lerp(-0.66, 0.66, t), y, 0], 9).map(([a, b]) => [a, b]), 0.022, CARN[2], { d: 0.03, stuff: SKIN.CLOTH });
  // The rod, a lotus bud at either end, and the loops it hangs by.
  K.rod([-1.14, 0, 0.2], [1.14, 0, 0.2], 0.05, BRONZE[2], { sides: 8, stuff: SKIN.BRASS, ends: '' });
  for (const s of [-1, 1]) K.turn([s * 1.1, 0, 0.2], [s, 0, 0], [[0.05, 0], [0.1, 0.03, GOLD[2]], [0.13, 0.12, LAPIS[2], ROCK], [0.09, 0.2, AU], [0, 0.28, AU]], { sides: 8, stuff: SKIN.BRASS });
  for (let k = 0; k < 7; k++) K.turn([lerp(-0.84, 0.84, k / 6) - 0.045, -0.01, 0.2], 'x', [[0.075, 0], [0.085, 0.045, LINEN[3]], [0.075, 0.09, LINEN[3]]], { sides: 6, stuff: SKIN.CLOTH });
  return pieces(K, G);
}

/** A jackal in black stone lying on a gilded shrine, ears up, on the sled it was drawn here on. Faces +z. */
export function buildJackalShrine(seed) {
  const [K, G] = trio(seed + 160);
  K.vary = 0.04;
  K.of(SKIN.WOOD);
  for (const s of [-1, 1]) {
    // The runners, turned up in front.
    loft(K, [[-1.8, 0, 0.26], [1.3, 0, 0.26], [1.62, 0.06, 0.32], [1.8, 0.2, 0.42]].map(([z, y0, y1]) => [[s * 0.82, y0, z], [s * 1.06, y0, z], [s * 1.06, y1, z], [s * 0.82, y1, z]]), CEDAR[2], { stuff: SKIN.WOOD, ends: 'ab' });
    K.turn([s * 0.94, 0.17, 1.62], X.map((v) => v * s), [[0.05, 0.1], [0.05, 0.15, AU], [0, 0.16, AU]], { sides: 7, stuff: SKIN.BRASS });
  }
  for (const z of [-1.62, -0.6, 0.5, 1.46]) K.box(-1, 0.18, z - 0.11, 1, 0.34, z + 0.11, CEDAR[1], { stuff: SKIN.WOOD });
  K.box(-0.86, 0.34, -1.5, 0.86, 1.98, 1.5, JET[1], { skip: 'nf', stuff: SKIN.WOOD });
  for (const [o, u, n, half] of [[[0, 0, 1.5], X, Z, 0.86], [[0.86, 0, 0], [0, 0, -1], X, 1.5], [[-0.86, 0, 0], Z, [-1, 0, 0], 1.5], [[0, 0, -1.5], [-1, 0, 0], [0, 0, -1], 0.86]]) {
    const at = plane(o, u, UP, n);
    // Its frame of gold, blue let into it, and the signs of life and of lasting by turns.
    for (const y of [0.45, 1.88]) {
      K.next();
      fill(K, at, [[-half, y - 0.1], [half, y - 0.1], [half, y + 0.1], [-half, y + 0.1]], AU, { d: 0.02, stuff: SKIN.BRASS });
      const m = Math.round(half / 0.13);
      for (let k = 0; k < m; k++) {
        const x = lerp(-half, half, (k + 0.5) / m);
        fill(K, at, [[x - 0.045, y - 0.065], [x + 0.075, y - 0.065], [x + 0.045, y + 0.065], [x - 0.075, y + 0.065]], k % 3 === 1 ? CARN[2] : LAPIS[2], { d: 0.03 });
      }
    }
    for (const e of [-1, 1]) fill(K, at, [[e * half - e * 0.12, 0.5], [e * half, 0.5], [e * half, 1.82], [e * half - e * 0.12, 1.82]], AU, { d: 0.02, stuff: SKIN.BRASS });
    const m = half > 1 ? 5 : 3;
    for (let k = 0; k < m; k++) sign(K, at, k % 2 ? 7 : 0, lerp(-half + 0.1, half - 0.1, (k + 0.5) / m), 0.72, 0.88, [AU, GOLD[2]], { d: 0.02, stuff: SKIN.BRASS });
  }
  cornice(K, { w: 0.88, d: 1.52, y: 2.0, h: 0.25, out: 0.14, n: 9, roll: 0.05, cords: 0, cap: AU, inks: [LAPIS[2], AU, TURQ[1], AU] });
  // The jackal.
  const c = JET[1];
  const S = SKIN.STONE;
  const coat = (t, q, n) => shade(c, 1 + Math.max(0, n[1]) * 0.5);
  limb(K, [[0, 2.62, -1.5], [0, 2.66, -1.2], [0, 2.7, -0.7], [0, 2.66, -0.1], [0, 2.74, 0.4], [0, 2.96, 0.72], [0, 3.3, 0.78], [0, 3.66, 0.76], [0, 3.86, 0.76]], (t, q) => [0.14, 0.34, 0.4, 0.32, 0.4, 0.38, 0.27, 0.21, 0.2][Math.round(t * 8)] * (1 - Math.abs(Math.sin(q)) * 0.1), coat, { sides: 11, stuff: S });
  for (const s of [-1, 1]) {
    blobby(K, [s * 0.34, 2.6, -0.92], [0.2, 0.36, 0.5], (n) => shade(c, 1 + Math.max(0, n[1]) * 0.5), { sides: 9, rows: 6, from: 0.1, stuff: S });
    limb(K, [[s * 0.44, 2.34, -1], [s * 0.46, 2.33, -0.4], [s * 0.46, 2.31, -0.1]], (t) => [0.09, 0.08, 0.1][Math.round(t * 2)], c, { sides: 6, stuff: S, capB: c });
    limb(K, [[s * 0.28, 2.72, 0.42], [s * 0.3, 2.44, 0.6], [s * 0.3, 2.37, 1.1], [s * 0.3, 2.36, 1.5], [s * 0.3, 2.34, 1.74]], (t) => [0.2, 0.15, 0.11, 0.12, 0.09][Math.round(t * 4)], coat, { sides: 7, stuff: S, capB: c });
    for (const e of [-1, 1]) K.line([[s * 0.3 + e * 0.045, 2.44, 1.6], [s * 0.3 + e * 0.05, 2.4, 1.76], [s * 0.3 + e * 0.05, 2.29, 1.79]], 0.014, AU, { sides: 3, stuff: SKIN.BRASS, ends: false });
  }
  K.line([[0, 2.6, -1.44], [0.05, 2.44, -1.62], [0.08, 2.2, -1.72], [0.04, 1.7, -1.7], [0, 1.24, -1.66], [0.04, 1.06, -1.64]], (t) => [0.08, 0.09, 0.1, 0.13, 0.11, 0.02][Math.round(t * 5)], c, { sides: 7, stuff: S });
  // A collar of gold, and the scarf knotted under it.
  K.turn([0, 3.36, 0.79], [0, 1, 0], [[0.26, -0.13], [0.3, -0.1, AU], [0.29, -0.02, CARN[2], ROCK], [0.27, 0.06, AU], [0.23, 0.1, AU]], { sides: 11, stuff: SKIN.BRASS });
  for (const s of [-1, 1]) loft(K, [[3.3, 0.05, 1.08], [3.0, 0.09, 1.17], [2.74, 0.07, 1.14]].map(([y, w, z]) => [[s * 0.07 - w, y, z - 0.02], [s * 0.07 + w, y, z - 0.02], [s * 0.07 + w, y, z + 0.02], [s * 0.07 - w, y, z + 0.02]]), CARN[2], { stuff: SKIN.CLOTH, ends: 'b' });
  aim(K, G, [0, 3.92, 0.86], { size: 0.98 }, () => jackalHead(K, G, { coat: c, ear: 0.72, sides: 10 }));
  return pieces(K, G);
}

/** A painted coffin as a man's shape: standing (`up`) or lying on its bier, the lid's face to the front or the roof. */
export function buildCoffin(seed, up = true) {
  const [K, G] = trio(seed + 170);
  K.vary = 0.04;
  // Half its width and how deep the lid is, `v` metres up from its soles.
  const S = [[0, 0.4, 0.46], [0.3, 0.43, 0.5], [0.42, 0.42, 0.36], [0.9, 0.5, 0.36], [1.5, 0.6, 0.38], [2, 0.7, 0.4], [2.3, 0.74, 0.4], [2.52, 0.66, 0.34], [2.68, 0.42, 0.2], [2.9, 0.4, 0.14], [3.2, 0.36, 0.12], [3.36, 0.2, 0.1], [3.4, 0, 0]];
  const of = (v) => {
    let k = 1;
    while (k < S.length - 1 && v > S[k][0]) k++;
    const t = clamp((v - S[k - 1][0]) / (S[k][0] - S[k - 1][0]), 0, 1);
    return [lerp(S[k - 1][1], S[k][1], t), lerp(S[k - 1][2], S[k][2], t)];
  };
  const body = (q, v, d = 0) => {
    const [w, f] = of(v);
    const [c, s] = [Math.cos(q), Math.sin(q)];
    return [Math.sign(c) * Math.abs(c) ** 0.8 * (w + d), v, Math.sign(s) * Math.abs(s) ** 0.8 * ((s > 0 ? f : 0.36) + d)];
  };
  const front = (x, v, d) => {
    const [w, f] = of(v);
    return [x, v, f * Math.max(0, 1 - Math.min(1, Math.abs(x) / w) ** 2.5) ** 0.4 + d];
  };
  const inks = [LAPIS[2], TURQ[1], CARN[2]];
  aim(K, G, up ? [0, 0.35, 0] : [0, 1.36, -1.72], up ? 0 : { yaw: Math.PI, pitch: -Math.PI / 2 }, () => {
    const n = 18;
    const vs = [0, 0.14, 0.3, 0.42, 0.56, 1.04, 1.12, 1.6, 1.68, 2.1, 2.3, 2.52, 2.7, 2.9, 3.2, 3.36, 3.4];
    shell(K, n, vs.length - 1, (i, j) => body((((i % n) + n) % n / n) * TAU, vs[j]), (i, j, m) => {
      if (m[2] < -0.06 || i > n / 2 - 0.5) return j < 2 ? CARN[1] : CEDAR[2];
      if (j < 3) return [CARN[2], AU, CARN[1]][j];
      if (j === 3 || j === 5 || j === 7) return AU;
      return j === 4 ? inks[(i + seed) % 3] : j === 6 ? inks[(i + seed + 1) % 3] : LAPIS[1];
    }, { wrap: true, smooth: 0.65, stuff: ROCK });
    // The seam between lid and chest, and the soles.
    for (const s of [-1, 1]) K.line(vs.slice(0, 15).map((v) => { const p = body(s > 0 ? 0 : Math.PI, v, 0.012); return p; }), 0.022, AU, { sides: 4, stuff: SKIN.BRASS, ends: false });
    if (up) K.box(-0.46, -0.04, -0.4, 0.46, 0.02, 0.56, AU, { stuff: SKIN.BRASS, skip: 'n' });
    // A band of gold down the middle with his names on it.
    K.next();
    for (const [a, b] of [[0.44, 0.9], [0.9, 1.5]]) K.face([front(-0.14, a, 0.03), front(0.14, a, 0.03), front(0.14, b, 0.03), front(-0.14, b, 0.03)], Z, AU, { stuff: SKIN.BRASS });
    column(K, front, 0, 0.46, 1.5, 0.22, seed * 3, { d: 0.042, inks: [[LAPIS[1], CARN[1]], [LAPIS[2], LAPIS[0]]] });
    // The goddess's wings folded over him.
    for (const s of [-1, 1]) wing(K, (t, v, d) => front(s * (0.1 + t * 0.52), 1.94 - t * 0.02 - v * (0.44 - t * 0.2), 0.03 + d), { n: 7, d: 0.012 });
    spot(K, front, 0, 1.82, 0.11, CARN[2], { d: 0.07, n: 12 });
    ring(K, front, 0, 1.82, 0.12, 0.02, AU, { d: 0.075, n: 12, stuff: SKIN.BRASS });
    beads(K, (a, v, d) => {
      const x = a * 0.66;
      return front(x, 2.62 - v * (0.42 - a * a * 0.2), 0.02 + d);
    }, { n: 12, rows: [LAPIS[2], AU, CARN[2], TURQ[2]] });
    // His arms crossed, crook and flail in his hands.
    for (const s of [-1, 1]) {
      limb(K, [[s * 0.6, 2.24, 0.24], [s * 0.4, 2.02, 0.42], [s * 0.1, 2.12, 0.5], [s * -0.2, 2.26, 0.49]], (t) => [0.09, 0.095, 0.075, 0.075][Math.round(t * 3)], AU, { sides: 7, stuff: SKIN.BRASS, capB: AU });
      const top = s > 0 ? [[-0.24, 2.18, 0.52], [-0.3, 2.44, 0.5], [-0.38, 2.6, 0.5], [-0.48, 2.58, 0.48], [-0.5, 2.48, 0.48]] : [[0.24, 2.18, 0.52], [0.3, 2.44, 0.5], [0.36, 2.62, 0.5]];
      K.line(top, 0.03, (t) => (Math.floor(t * 8) % 2 ? LAPIS[2] : AU), { sides: 5, stuff: SKIN.BRASS });
      if (s < 0) for (let k = 0; k < 3; k++) K.line([[0.36, 2.62, 0.5], [0.44 + k * 0.05, 2.5, 0.5], [0.44 + k * 0.07, 2.32, 0.48]], 0.02, k % 2 ? LAPIS[2] : AU, { sides: 3, stuff: SKIN.BRASS });
    }
    aim(K, G, [0, 2.66, 0.12], { size: 0.52 }, () => {
      face(K, { skin: AU, fine: false });
      nemes(K, { falls: 0.62, sides: 12, plait: 0.5, ears: AU, out: 0.5 });
    });
  });
  if (up) {
    block(K, -0.84, 0, -0.64, 0.84, 0.32, 0.6, sand(1, seed, 12, 0.5), { b: 0.05, stuff: ROCK });
    // The slab it stands before: stars over it, its edge ruled in red.
    block(K, -1.05, 0, -0.66, 1.05, 4.08, -0.38, sand(2, seed, 12, 0.6), { b: 0.05, stuff: ROCK });
    const at = plane([0, 0, -0.38]);
    line(K, at, [[-0.94, 0.36], [-0.94, 3.92], [0.94, 3.92], [0.94, 0.36]], 0.035, CARN[1]);
    for (let k = 0; k < 7; k++) fill(K, at, round(lerp(-0.8, 0.8, k / 6), 3.74 - (k % 2) * 0.16, 0.08, 10).map(([x, y], q, P) => (q % 2 ? [lerp(x, P[0][0] - 0.08, 0.6), lerp(y, P[0][1], 0.6)] : [x, y])), LAPIS[2], { star: true });
    for (const s of [-1, 1]) column(K, at, s * 0.82, 0.6, 3.4, 0.24, seed + s);
  } else {
    // The bier: a board on lion's legs, a chest for his linen under it.
    K.boards([-0.9, 1.02, -1.94], [0, 0, 3.88], [1.8, 0, 0], 5, 0.09, (k) => CEDAR[1 + (k % 2)], { stuff: SKIN.WOOD, skip: 'c' });
    for (const s of [-1, 1]) {
      K.box(Math.min(s * 0.86, s * 0.94), 0.86, -1.98, Math.max(s * 0.86, s * 0.94), 1.06, 1.98, AU, { stuff: SKIN.BRASS });
      for (const z of [-1.5, 1.5]) {
        limb(K, [[s * 0.76, 0.92, z], [s * 0.78, 0.66, z + 0.03], [s * 0.72, 0.36, z - 0.03], [s * 0.74, 0.1, z]], (t) => [0.12, 0.13, 0.075, 0.09][Math.round(t * 3)], AU, { sides: 7, stuff: SKIN.BRASS });
        blobby(K, [s * 0.74, 0.03, z + 0.07], [0.12, 0.12, 0.17], AU, { sides: 7, rows: 4, from: 0.4, stuff: SKIN.BRASS });
      }
    }
    for (const z of [-1.96, 1.96]) K.box(-0.86, 0.88, Math.min(z, z * 0.97), 0.86, 1.04, Math.max(z, z * 0.97), AU, { stuff: SKIN.BRASS });
    K.box(-0.5, 0, -1.4, 0.5, 0.78, 1.4, CEDAR[1], { stuff: SKIN.WOOD });
    for (const s of [-1, 1]) {
      const at = plane([s * 0.5, 0, 0], [0, 0, -s], UP, [s, 0, 0]);
      for (let k = 0; k < 4; k++) line(K, at, [[-1.24 + k * 0.64, 0.12], [-0.68 + k * 0.64, 0.12], [-0.68 + k * 0.64, 0.66], [-1.24 + k * 0.64, 0.66]], 0.018, GOLD[2], { closed: true, stuff: SKIN.BRASS });
    }
  }
  return pieces(K, G);
}

/** One jar for what is taken out of a king, its foot at the frame's origin, a head for its stopper: `kind` 0 a man, 1 an ape, 2 a jackal, 3 a falcon. */
function canopic(K, G, kind, seed, fine) {
  const P = [[0, 0.21], [0.04, 0.22], [0.14, 0.23], [0.3, 0.27], [0.5, 0.315], [0.66, 0.325], [0.78, 0.3], [0.86, 0.25], [0.9, 0.25]];
  const r = (y) => {
    let k = 1;
    while (k < P.length - 1 && y > P[k][0]) k++;
    return lerp(P[k - 1][1], P[k][1], (y - P[k - 1][0]) / (P[k][0] - P[k - 1][0]));
  };
  K.turn([0, 0, 0], 'y', [...P.map(([y, w], k) => [w, y, k === 1 ? AU : shade(ALAB[2], 0.95 + (k % 2) * 0.05)]), [0.14, 0.9, ALAB[0]]], { sides: fine ? 18 : 14, stuff: SKIN.MARBLE });
  K.turn([0, 0.83, 0], 'y', [[0.27, -0.03], [0.285, 0, AU], [0.262, 0.035, AU]], { sides: 14, stuff: SKIN.BRASS });
  // His name down the front of it, ruled off.
  const at = (x, y, d) => {
    const q = x / 0.3;
    return [Math.sin(q) * (r(y) + d), y, Math.cos(q) * (r(y) + d)];
  };
  for (const s of [-1, 1]) line(K, at, [[s * 0.13, 0.2], [s * 0.13, 0.4], [s * 0.13, 0.6], [s * 0.13, 0.76]], 0.01, LAPIS[2], { d: 0.008 });
  for (const y of [0.2, 0.76]) line(K, at, [[-0.13, y], [0, y], [0.13, y]], 0.01, LAPIS[2], { d: 0.008 });
  column(K, at, 0, 0.22, 0.75, 0.2, seed, { d: 0.012, inks: [[LAPIS[1], CARN[2]], [LAPIS[2], TURQ[1]]] });
  aim(K, G, [0, 0.92, 0], { size: 0.34 }, () => {
    if (kind === 0) face(K, { skin: ALAB[3], stuff: SKIN.MARBLE, fine, lit: MOON, G, lips: CLAY[3] });
    nemes(K, { falls: 0, snake: null, beard: kind === 0 ? LAPIS[1] : null, ears: kind === 0 ? ALAB[3] : null, sides: fine ? 13 : 10, plait: 0.3 });
  });
  if (kind === 1) aim(K, G, [0, 1.13, 0.1], { size: 0.62 }, () => apeHead(K, G, {}));
  if (kind === 2) aim(K, G, [0, 1.13, 0.1], { size: 0.5 }, () => jackalHead(K, G, { eye: MOON, ear: 0.7, sides: 8 }));
  if (kind === 3) aim(K, G, [0, 1.13, 0.08], { size: 0.72 }, () => falconHead(K, G, {}));
}

/** Four jars for what is taken out of a king, on their stand: the stoppers a man, an ape, a jackal and a falcon. More than 1 for `big` is one of them, as tall as a door. */
export function buildJars(seed, big = 1) {
  const [K, G] = trio(seed + 180);
  K.vary = 0.03;
  if (big > 1) {
    block(K, -0.72, 0, -0.72, 0.72, 0.3, 0.72, sand(1, seed, 13, 0.5), { b: 0.05, stuff: ROCK });
    aim(K, G, [0, 0.3, 0], { size: 2.1 }, () => canopic(K, G, seed % 4, seed * 5, true));
    return pieces(K, G);
  }
  block(K, -1.74, 0, -0.5, 1.74, 0.6, 0.5, sand(1, seed, 13, 0.5), { b: 0.05, stuff: ROCK });
  const at = plane([0, 0, 0.5]);
  line(K, at, [[-1.64, 0.1], [1.64, 0.1], [1.64, 0.5], [-1.64, 0.5]], 0.016, CARN[1], { closed: true });
  for (let k = 0; k < 7; k++) sign(K, at, k * 4 + seed, -1.35 + k * 0.45, 0.15, 0.3, [LAPIS[1], CARN[1]]);
  for (let k = 0; k < 4; k++) aim(K, G, [-1.2 + k * 0.8, 0.6, 0], 0, () => canopic(K, G, k, seed * 5 + k, false));
  return pieces(K, G);
}

/** The embalmers' couch, a lion down each side of it, a king half wrapped on it, rolls of linen under. Lies along x. */
export function buildCouch(seed) {
  const [K, G] = trio(seed + 190);
  K.vary = 0.04;
  for (const s of [-1, 1]) {
    const z = s * 0.52;
    limb(K, [[-1.84, 1.12, z], [-1, 1.08, z], [0.2, 1.08, z], [1.1, 1.12, z], [1.5, 1.3, z], [1.62, 1.44, z]], (t) => [0.08, 0.09, 0.09, 0.11, 0.15, 0.15][Math.round(t * 5)], (t, q, n, k) => gold(k, 5), { sides: 7, stuff: SKIN.BRASS });
    K.line([[-1.82, 1.1, z], [-2.02, 1.3, z], [-2.06, 1.62, z], [-1.94, 1.92, z], [-1.74, 2.06, z], [-1.62, 1.98, z]], (t) => (t > 0.85 ? 0.075 : 0.05), AU, { sides: 6, stuff: SKIN.BRASS });
    for (const x of [-1.6, 1.34]) {
      limb(K, [[x, 1.12, z], [x + 0.08, 0.84, z], [x + 0.02, 0.46, z], [x + 0.02, 0.1, z]], (t) => [0.13, 0.12, 0.07, 0.08][Math.round(t * 3)], AU, { sides: 7, stuff: SKIN.BRASS });
      blobby(K, [x + 0.07, 0.03, z], [0.15, 0.11, 0.1], AU, { sides: 7, rows: 4, from: 0.4, stuff: SKIN.BRASS });
    }
    aim(K, G, [1.66, 1.5, z], { yaw: Math.PI / 2, size: 0.58 }, () => lionHead(K, G, { eye: LAPIS[1], lit: false, locks: 11 }));
  }
  // Its bed of cords, laced over cedar rails.
  for (const x of [-1.7, 1.4]) K.bar([x, 1.08, -0.5], [x, 1.08, 0.5], 0.09, 0.1, CEDAR[1], { stuff: SKIN.WOOD, skip: 'nf' });
  K.boards([-1.66, 1.13, 0.46], [3.06, 0, 0], [0, 0, -0.92], 7, 0.04, (k) => (k % 2 ? CEDAR[3] : LINEN[1]), { stuff: SKIN.ROPE });
  // The king, wrapped to the chin.
  const T = [[-1.62, 0.16, 0.3], [-1.5, 0.19, 0.32], [-1.36, 0.17, 0.2], [-0.9, 0.2, 0.19], [-0.3, 0.27, 0.22], [0.2, 0.3, 0.24], [0.56, 0.36, 0.26], [0.72, 0.34, 0.24], [0.84, 0.16, 0.18], [0.96, 0.16, 0.18]];
  const on = (a, t, d) => {
    const x = lerp(T[0][0], T.at(-1)[0], t);
    let k = 1;
    while (k < T.length - 1 && x > T[k][0]) k++;
    const u = clamp((x - T[k - 1][0]) / (T[k][0] - T[k - 1][0]), 0, 1);
    const [w, h] = [lerp(T[k - 1][1], T[k][1], u) + d, lerp(T[k - 1][2], T[k][2], u) + d];
    const q = -a * TAU;
    return [x, 1.36 + Math.max(-0.2, Math.sin(q) * h), Math.cos(q) * w];
  };
  // Each band laps the one below it, slanting as the hand went round.
  const bands = 14;
  shell(K, 12, bands * 2, (i, j) => {
    const a = ((i % 12) + 12) % 12 / 12;
    const [k, up] = [j >> 1, j % 2];
    return on(a, clamp((k + up * 0.94) / bands + Math.sin(a * TAU + 1 + k * 0.35) * 0.022, 0, 1), up ? 0.034 : 0);
  }, (i, j) => (j % 2 ? LINEN[1] : mix(LINEN[3], LINEN[4], h1(j, seed, 5))), { wrap: true, stuff: SKIN.CLOTH, side: -1, smooth: 0.55 });
  aim(K, G, [0.86, 1.46, 0], { yaw: -Math.PI / 2, pitch: -Math.PI / 2, size: 0.36 }, () => {
    face(K, { fine: false });
    nemes(K, { falls: 0.5, sides: 10, plait: 0.4, snake: AU });
  });
  // Rolls of linen, their ends and a strip that has come loose.
  for (let k = 0; k < 4; k++) {
    const [x, r, h] = [-1.1 + k * 0.6 + (h1(k, seed) - 0.5) * 0.1, 0.17 - h1(k, seed, 1) * 0.03, 0.3];
    K.rod([x, r, -h], [x, r, h], r, mix(LINEN[3], LINEN[4], h1(k, seed, 2)), { sides: 10, stuff: SKIN.CLOTH });
    line(K, plane([x, r, h]), Array.from({ length: 15 }, (_, q) => [Math.cos(q * 0.85) * r * (1 - q / 15), Math.sin(q * 0.85) * r * (1 - q / 15)]), 0.007, LINEN[1], { stuff: SKIN.CLOTH, d: 0.006 });
  }
  K.cloth(1, 8, (i, j) => {
    const t = j / 8;
    return [-0.42 + i * 0.13 + Math.sin(t * 5) * 0.06, t < 0.75 ? 1.3 - t * 1.6 : 0.1 - (t - 0.75) * 0.3, 0.3 + Math.min(1, t * 3) * 0.32 + (t > 0.75 ? (t - 0.75) * 0.5 : Math.sin(t * 6) * 0.03)];
  }, LINEN[4], { out: Z });
  return pieces(K, G);
}

/** Linen drying: long strips over a frame of black wood, a vat of natron under it. */
export function buildLinenFrame(seed) {
  const [K, G] = trio(seed + 200);
  K.vary = 0.05;
  const wood = (k) => mix(CEDAR[0], CEDAR[2], h1(k, seed, 3));
  for (const s of [-1, 1]) {
    K.rod([s * 1.9, 0.06, 0], [s * 1.8, 3.32, 0], [0.12, 0.09], wood(s + 1), { sides: 8, stuff: SKIN.ROUGH });
    K.box(s * 1.9 - 0.11, 0, -0.72, s * 1.9 + 0.11, 0.17, 0.72, wood(s + 3), { stuff: SKIN.WOOD });
    for (const e of [-1, 1]) K.bar([s * 1.9, 0.12, e * 0.56], [s * 1.87, 0.86, e * 0.04], 0.09, 0.08, wood(s + e + 6), { stuff: SKIN.WOOD, skip: 'nf' });
    // Lashed where they cross.
    for (let k = 0; k < 3; k++) K.turn([s * 1.805 + (k - 1) * 0.07, 3.2, 0], [0.9, (k - 1) * 0.5, 0], [[0.13, -0.025], [0.145, 0, LINEN[1]], [0.13, 0.025, LINEN[1]]], { sides: 8, stuff: SKIN.ROPE });
  }
  K.rod([-2.12, 3.2, 0], [2.12, 3.2, 0], 0.075, wood(9), { sides: 8, stuff: SKIN.ROUGH });
  for (let k = 0; k < 7; k++) {
    const x = -1.5 + k * 0.5;
    const l = 1.1 + h1(k, seed) * 1.5;
    const short = l * (0.45 + h1(k, seed, 4) * 0.3);
    const nv = 13;
    const w = 0.17 + h1(k, seed, 5) * 0.04;
    const tone = mix(LINEN[3], LINEN[4], h1(k, seed, 6));
    const mark = 2 + Math.floor(h1(k, seed, 7) * 3);
    // Over the pole: a short fall behind, a long one before.
    K.cloth(3, nv, (i, j) => {
      const s = lerp(-short, l, j / nv);
      const u = i / 3 - 0.5;
      const y = 3.27 - Math.max(0, Math.abs(s) - 0.08);
      const z = Math.sign(s) * Math.min(1, Math.abs(s) / 0.08) * 0.09 + Math.sin(y * 2.4 + k) * 0.05 * clamp((3.27 - y) * 1.5, 0, 1) + (i % 3 ? 0.03 : -0.01);
      return [x + u * w * 2 * (1 - clamp((3.27 - y) * 0.1, 0, 0.12)) + Math.sin(y * 1.7 + k * 2) * 0.03, y - (j === nv ? (i % 2) * 0.09 : 0), z];
    }, (i, j) => (j === nv - 1 - mark || j === 2 ? CARN[2] : tone), { out: UP, thin: 0.01 });
  }
  // The vat, blue about its shoulder, and the salt in it.
  K.turn([0.5, 0, 0.2], 'y', [[0.46, 0], [0.53, 0.1, CLAY[1]], [0.6, 0.4, CLAY[2]], [0.62, 0.46, LAPIS[2]], [0.62, 0.55, LAPIS[2]], [0.6, 0.6, CLAY[2]], [0.62, 0.7, CLAY[3]], [0.58, 0.73, CLAY[3]], [0.53, 0.7, CLAY[2]], [0.52, 0.56, CLAY[0]]], { sides: 18, stuff: SKIN.CLAY });
  K.in([0.5, 0.58, 0.2], 0, () => dune(K, [0, 0], [0.53, 0.53], 0.07, seed, { n: 14, rings: 3, tones: [0xdcd8cc, 0xfbf9f2] }));
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4 + seed;
    const o = 0.42 * Math.sqrt((k + 0.4) / 9);
    K.chunk([0.5 + Math.cos(a) * o, 0.62, 0.2 + Math.sin(a) * o], [0.09, 0.07, 0.08], shade(0xf4f0e4, 0.94 + h1(k, seed, 8) * 0.1), { stuff: SKIN.MARBLE, n: 6, seed: seed * 5 + k, under: 0.3 });
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ gold, pots and stone ------------------------------------------------------------ */

/** A sun bowl: a stem of four bronze reeds, a lotus of gold for its dish. The fire in it is drawn apart, at 1.8 m, unless it is to be cut in with it (`lit`). */
export function buildSunBowl(seed, lit = false) {
  const [K, G] = trio(seed + 210);
  K.vary = 0.04;
  block(K, -0.62, 0, -0.62, 0.62, 0.2, 0.62, GOLD[2], { b: 0.05, stuff: SKIN.BRASS });
  block(K, -0.42, 0.2, -0.42, 0.42, 0.38, 0.42, LAPIS[1], { b: 0.04, stuff: ROCK });
  for (let k = 0; k < 4; k++) {
    const a = k * 1.571 + 0.785;
    const P = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    limb(K, [P(0.27, 0.36), P(0.2, 0.56), P(0.1, 0.82), P(0.09, 1.02), P(0.15, 1.28), P(0.24, 1.5)], (t) => [0.07, 0.08, 0.075, 0.075, 0.08, 0.1][Math.round(t * 5)], (t) => BRONZE[Math.round(t * 5) % 2 ? 2 : 3], { sides: 7, stuff: SKIN.BRASS, smooth: 0.8 });
    // A leaf sheathing the foot of it.
    const side = [-Math.sin(a), 0, Math.cos(a)];
    for (const s of [-1, 1]) K.next().face([P(0.4, 0.38), go(P(0.34, 0.38), side, s * 0.13), go(P(0.29, 0.6), side, s * 0.1), P(0.21, 0.84), P(0.33, 0.6)], go([Math.cos(a), 0.3, Math.sin(a)], side, s * 0.5), TURQ[1], { stuff: ROCK });
  }
  for (const y of [0.86, 0.92, 0.98]) K.turn([0, y, 0], 'y', [[0.17, -0.035], [0.2, 0, y === 0.92 ? CARN[2] : AU], [0.17, 0.035, y === 0.92 ? CARN[2] : AU]], { sides: 12, stuff: SKIN.BRASS });
  lotus(K, [0, 1.4, 0], 0.46, [[0, 0.24], [0.2, 0.42], [0.42, 0.62], [0.68, 0.8], [0.92, 0.91], [1, 0.92]], seed, { n: 7, wide: 1.08, ground: GOLD[2], lip: null });
  K.turn([0, 1.4, 0], 'y', [[0.92, 0.46], [0.9, 0.49, AU], [0.84, 0.46, AU], [0.76, 0.32, GOLD[1]]], { sides: 21, stuff: SKIN.BRASS });
  coals(K, G, [0, 1.74, 0], 0.78, seed, { n: 10 });
  if (lit) fire(G, [0, 1.74, 0], 0.62, 1.55, seed, { n: 6 });
  return pieces(K, G);
}

/** Tall jars of oil and wine on their rings, some stoppered, one broken. */
export function buildAmphorae(seed) {
  const [K, G] = trio(seed + 220);
  K.vary = 0.04;
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + seed;
    const o = k ? 0.66 : 0;
    const [x, z] = [Math.cos(a) * o, Math.sin(a) * o];
    const t = 1.3 + h1(k, seed) * 0.8;
    const broke = k === 2;
    const pale = k % 2;
    const clay = pale ? mix(ALAB[0], ALAB[1], h1(k, seed, 1)) : mix(CLAY[1], CLAY[2], h1(k, seed, 1));
    const ink = [LAPIS[2], TURQ[1], CARN[1], 0x2a1c16][k];
    const stuff = pale ? SKIN.MARBLE : SKIN.CLAY;
    const prof = [[0, 0.06], [0.03, 0.12], [0.16, 0.22], [0.34, 0.35], [0.5, 0.395], [0.62, 0.38], [0.72, 0.29], [0.8, 0.18], ...(broke ? [] : [[0.92, 0.145], [0.97, 0.15], [0.985, 0.2], [1, 0.19]])];
    const r = (v) => {
      let i = 1;
      while (i < prof.length - 1 && v > prof[i][0]) i++;
      return lerp(prof[i - 1][1], prof[i][1], clamp((v - prof[i - 1][0]) / (prof[i][0] - prof[i - 1][0]), 0, 1));
    };
    K.in([x, 0.02, z], { yaw: h1(k, seed, 2) * TAU, roll: (h1(k, seed, 3) - 0.5) * 0.1 }, () => {
      if (broke) {
        // Snapped off at the shoulder: a ragged edge, the dark inside, its neck lying by it.
        const jag = (i) => 0.66 + h1(((i % 14) + 14) % 14, seed, 4) * 0.2;
        const vs = [0, 0.03, 0.16, 0.34, 0.5, 0.62];
        const at = (i, j) => {
          const v = j < vs.length ? vs[j] : jag(i);
          const q = (((i % 14) + 14) % 14 / 14) * TAU;
          return [Math.cos(q) * r(v), v * t, Math.sin(q) * r(v)];
        };
        shell(K, 14, vs.length, at, (i, j) => (j === 4 ? ink : clay), { wrap: true, stuff });
        shell(K, 14, 2, (i, j) => (j === 2 ? at(i, vs.length) : [0, 0, 0].map((_, c) => (c === 1 ? [0.34, 0.56][j] * t : at(i, 3 + j)[c] * 0.93))), () => shade(clay, 0.5), { wrap: true, side: -1, stuff });
        K.disc([0, 0.36 * t, 0], 'y', 0.31, 0x1a0f0a, { sides: 12, stuff: SKIN.DARK });
      } else {
        K.turn([0, 0, 0], 'y', [...prof.map(([v, w], i) => [w, v * t, i > 9 ? shade(clay, 1.08) : clay]), [0.13, t * 0.985, shade(clay, 0.6)]], { sides: 16, stuff });
        if (k !== 1) K.turn([0, t * 0.96, 0], 'y', [[0.135, 0], [0.13, 0.05, 0x8a6a48], [0.09, 0.1, 0xa07c54], [0, 0.11, 0xa07c54]], { sides: 9, stuff: SKIN.EARTH });
        for (const e of [-1, 1]) K.line([[e * 0.14, t * 0.92, 0], [e * 0.3, t * 0.94, 0], [e * 0.39, t * 0.86, 0], [e * 0.38, t * 0.72, 0], [e * 0.34, t * 0.64, 0]], 0.036, clay, { sides: 6, stuff, ends: false });
      }
      // Painted bands round its belly, water between them.
      const n = 16;
      const at = (i, v, d) => [Math.cos((i / n) * TAU) * (r(v) + d), v * t, Math.sin((i / n) * TAU) * (r(v) + d)];
      for (const [v0, v1] of [[0.42, 0.445], [0.56, 0.585]]) shell(K, n, 1, (i, j) => at(i, j ? v1 : v0, 0.006), () => ink, { wrap: true, stuff });
      for (let i = 0; i < n; i++) {
        const [u, w] = [i % 2 ? 0.475 : 0.53, i % 2 ? 0.53 : 0.475];
        const P = [at(i, u, 0.008), at(i + 1, w, 0.008), at(i + 1, w - 0.022, 0.008), at(i, u - 0.022, 0.008)];
        K.next().face(P, [P[0][0], 0, P[0][2]], pale ? ink : ALAB[1], { stuff });
      }
    });
    // The ring of withies it stands in.
    K.turn([x, 0, z], 'y', [[0.27, 0], [0.33, 0.06, CEDAR[2]], [0.32, 0.16, CEDAR[3]], [0.25, 0.22, CEDAR[2]], [0.19, 0.18, CEDAR[1]]], { sides: 12, stuff: SKIN.ROPE });
  }
  const a = 2 * 1.7 + seed + 0.7;
  sherds(K, seed, 6, [Math.cos(a) * 0.86, Math.sin(a) * 0.86], 0.22, () => CLAY[2]);
  return pieces(K, G);
}

/** Bits of broken pot lying about `c`, curved as the pot was. */
function sherds(K, seed, n, [cx, cz], spread, tone, size = 0.11) {
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + h1(k, seed, 5) * 2;
    const o = spread * Math.sqrt((k + 0.3) / n) * 1.2;
    const s = size * (0.7 + h1(k, seed, 6) * 0.7);
    K.in([cx + Math.cos(a) * o, 0.012, cz + Math.sin(a) * o], h1(k, seed, 7) * TAU, () => {
      const w = [0, 1, 2, 3, 4].map((i) => 0.75 + h1(k, seed + i, 8) * 0.5);
      const P = [[-1, -0.6], [0.1, -0.95], [1, -0.3], [0.7, 0.8], [-0.6, 0.75]].map(([x, z], i) => [x * w[i] * s, 0.03 - x * x * 0.018, z * w[i] * s]);
      const m = [0, 0.045, 0];
      const c = tone(k);
      K.next();
      P.forEach((p, i) => {
        const q = P[(i + 1) % 5];
        K.face([m, p, q], UP, c, { stuff: SKIN.CLAY });
        K.face([p, q, [q[0], 0, q[2]], [p[0], 0, p[2]]], [p[0] + q[0], 0, p[2] + q[2]], shade(c, 0.7), { stuff: SKIN.CLAY });
      });
    });
  }
}

/** A coin lying in a heap: its face, and the half of its rim that looks out of it. */
function flatCoin(K, p, n, r, color, spin) {
  const u = unit([n[1], -n[0], 0]);
  const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const P = round(0, 0, r, 6, r, spin).map(([a, b]) => go(go(p, u, a), v, b));
  K.next().face(P, n, color, { stuff: SKIN.BRASS, rims: null });
  for (let k = 0; k < 6; k++) {
    const [a, b] = [P[k], P[(k + 1) % 6]];
    const m = [0, 1, 2].map((i) => (a[i] + b[i]) / 2 - p[i]);
    if (m[0] * p[0] + m[2] * p[2] > -r * 0.2 && m[1] < r * 0.2) K.face([a, b, go(b, n, -0.03), go(a, n, -0.03)], m, shade(color, 0.72), { stuff: SKIN.BRASS });
  }
}

/** A cut stone, `r` across, standing in what it lies on. */
const gem = (K, [x, y, z], r, color, spin) => K.in([x, y, z], { yaw: spin, roll: 0.3 }, () => K.turn([0, 0, 0], 'y', [[0, -r * 0.8], [r, 0, shade(color, 0.84)], [r * 0.72, r * 0.42, color], [0, r * 0.46, shade(color, 1.16)]], { sides: 6, smooth: false, stuff: SKIN.ICE }));

/** The treasury's gold: a drift of coin with cups in it and a chest, or a king's mask. `w` metres across half of it. */
export function buildHoard(seed, w = 1.5) {
  const [K, G] = trio(seed + 230);
  K.vary = 0.06;
  const top = 0.56 * w;
  const lump = (x, z) => Math.max(0, 1 - (x / w) ** 2 - (z / (w * 0.92)) ** 2);
  const high = (x, z) => Math.max(0.6 * w * lump(x, z) ** 0.62, 0.34 * w * Math.max(0, 1 - ((x - w * 0.5) / (w * 0.7)) ** 2 - ((z - w * 0.4) / (w * 0.6)) ** 2) ** 0.62) * (0.94 + noise3(x * 3, 0, z * 3, seed) * 0.12);
  const [n, rings] = [22, 6];
  const edge = (a) => {
    let r = 0.2;
    while (r < w * 1.4 && high(Math.cos(a) * r, Math.sin(a) * r) > 0.005) r += 0.05;
    return r;
  };
  const E = Array.from({ length: n }, (_, i) => edge((i / n) * TAU));
  shell(K, n, rings, (i, j) => {
    const k = ((i % n) + n) % n;
    const r = E[k] * (1 - j / rings);
    const [x, z] = [Math.cos((k / n) * TAU) * r, Math.sin((k / n) * TAU) * r];
    return [x, high(x, z) - 0.02, z];
  }, null, { wrap: true, smooth: 0.4, stuff: SKIN.BRASS, paint: (i, j) => mix(GOLD[1], GOLD[2], hash(i, j, seed)) });
  // Coin over all of it, lying as it slid.
  const m = Math.round((seed % 2 ? 118 : 64) * w);
  for (let k = 0; k < m; k++) {
    const a = k * 2.39996;
    const r = E[Math.floor(((a % TAU) / TAU) * n)] * Math.sqrt((k + 0.5) / m) * 0.98;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const y = high(x, z);
    const e = 0.08;
    const N = unit([(y - high(x + e, z)) / e + (h1(k, seed, 9) - 0.5) * 0.9, 1, (y - high(x, z + e)) / e + (h1(k, seed, 10) - 0.5) * 0.9]);
    flatCoin(K, [x, Math.max(0.02, y + 0.012), z], N, 0.09 + h1(k, seed, 11) * 0.04, h1(k, seed, 12) > 0.88 ? ALAB[0] : [GOLD[2], AU, GOLD[4]][Math.floor(h1(k, seed, 13) * 3)], h1(k, seed, 22));
  }
  if (seed % 2) {
    // A chest of cedar bound with gold, its lid thrown back, full.
    K.in([-0.2, top - 0.34, -0.1], { yaw: 0.1, roll: 0.06, size: 0.9 }, () => {
      K.boards([-0.6, 0, 0.42], [1.2, 0, 0], [0, 0.66, 0], 3, 0.05, (k) => CEDAR[1 + (k % 3)], {});
      K.boards([0.6, 0, -0.42], [-1.2, 0, 0], [0, 0.66, 0], 3, 0.05, (k) => CEDAR[1 + (k % 3)], {});
      for (const s of [-1, 1]) K.boards([s * 0.6, 0, s * 0.42], [0, 0, s * -0.84], [0, 0.66, 0], 3, 0.05, (k) => CEDAR[1 + ((k + 1) % 3)], {});
      for (const x of [-0.52, 0, 0.52]) K.box(x - 0.05, 0, 0.41, x + 0.05, 0.67, 0.45, AU, { stuff: SKIN.BRASS, skip: 'na' });
      const lid = 9;
      K.in([0, 0.66, -0.44], { pitch: -1.9 }, () => {
        shell(K, lid, 4, (i, j) => [lerp(-0.62, 0.62, j / 4), Math.sin((i / lid) * Math.PI) * 0.3, 0.43 + Math.cos((i / lid) * Math.PI) * 0.43], (i, j) => (j === 0 || j === 3 ? AU : CEDAR[1 + (i % 3)]), { stuff: SKIN.WOOD, smooth: 0.4 });
        shell(K, lid, 1, (i, j) => [lerp(-0.6, 0.6, j), Math.sin((i / lid) * Math.PI) * 0.26, 0.43 + Math.cos((i / lid) * Math.PI) * 0.39], () => CEDAR[0], { side: -1, stuff: SKIN.WOOD });
        for (const s of [-1, 1]) K.face(Array.from({ length: lid + 1 }, (_, i) => [s * 0.62, Math.sin((i / lid) * Math.PI) * 0.3, 0.43 + Math.cos((i / lid) * Math.PI) * 0.43]), [s, 0, 0], CEDAR[2], { stuff: SKIN.WOOD });
      });
      K.face([[-0.55, 0.54, -0.37], [0.55, 0.54, -0.37], [0.55, 0.54, 0.37], [-0.55, 0.54, 0.37]], UP, GOLD[2], { stuff: SKIN.BRASS });
      for (let k = 0; k < 13; k++) {
        const p = [lerp(-0.46, 0.46, h1(k, seed, 14)), 0.57 + h1(k, seed, 15) * 0.07, lerp(-0.3, 0.3, h1(k, seed, 16))];
        if (k % 3) gem(K, p, 0.09, [TURQ[2], CARN[2], LAPIS[3]][k % 4 % 3], k);
        else coin(K, p, unit([h1(k, seed, 17) - 0.5, 1, h1(k, seed, 18) - 0.5]), 0.1, GOLD[4], 7);
      }
    });
  } else {
    aim(K, G, [0, top - 0.02, 0.06], { size: 0.58, pitch: -0.12 }, () => {
      face(K, {});
      nemes(K, { falls: 0.4, sides: 12, tones: [LAPIS[2], AU] });
    });
  }
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3 + seed;
    const [x, z] = [Math.cos(a) * w * 0.7, Math.sin(a) * w * 0.62];
    const y = high(x, z);
    if (k % 2) K.in([x, y - 0.06, z], { yaw: a, roll: 0.24 + h1(k, seed, 19) * 0.4 }, () => K.turn([0, 0, 0], 'y', [[0.15, 0], [0.14, 0.03, AU], [0.05, 0.08, AU], [0.045, 0.18, GOLD[2]], [0.08, 0.2, CARN[2], ROCK], [0.045, 0.23, AU], [0.06, 0.28, AU], [0.19, 0.38, AU], [0.23, 0.52, LAPIS[2], ROCK], [0.245, 0.58, AU], [0.22, 0.57, AU], [0.15, 0.4, GOLD[1]], [0, 0.36, GOLD[1]]], { sides: 11, stuff: SKIN.BRASS }));
    else gem(K, [x, y + 0.04, z], 0.13 + h1(k, seed, 20) * 0.07, [TURQ[2], CARN[2], LAPIS[3]][(k / 2 + seed) % 3], a);
  }
  return pieces(K, G);
}
const hash = (a, b, c) => h1(a, c, b + 60);

/** The scale the hearts are weighed on: twice as tall as a door, all gold, a feather in one pan and a heart in the other. Faces +z. */
export function buildScale() {
  const [K, G] = trio(240);
  K.vary = 0.04;
  block(K, -1.9, 0, -1.3, 1.9, 0.6, 1.3, sand(1, 1, 14, 0.5), { b: 0.06, stuff: ROCK });
  block(K, -1.4, 0.6, -0.95, 1.4, 0.94, 0.95, sand(2, 1, 14, 0.6), { b: 0.05, stuff: ROCK });
  const foot = plane([0, 0, 1.3]);
  line(K, foot, [[-1.8, 0.08], [1.8, 0.08], [1.8, 0.5], [-1.8, 0.5]], 0.016, CARN[1], { closed: true });
  for (let k = 0; k < 7; k++) sign(K, foot, k * 6 + 2, -1.5 + k * 0.5, 0.13, 0.33, [LAPIS[1], CARN[1]]);
  // The post: a sheaf, bound three times, a stripe of turquoise wound up it.
  K.turn([0, 0.94, 0], 'y', [[0.56, 0], [0.56, 0.1, AU], [0.36, 0.26, GOLD[2]], [0.3, 0.4, AU], [0.24, 5.2, AU], [0.24, 5.5, AU]], { sides: 14, stuff: SKIN.BRASS });
  shell(K, 36, 1, (i, j) => {
    const a = i * 0.46;
    const y = 1.5 + i * 0.128 + j * 0.16;
    const r = lerp(0.3, 0.24, (y - 1.34) / 4.8) + 0.012;
    return [Math.cos(-a) * r, y, Math.sin(-a) * r];
  }, () => TURQ[1], { side: -1, stuff: ROCK });
  for (const y of [1.6, 3.4, 5.6]) K.turn([0, y, 0], 'y', [[0.28, -0.13], [0.36, -0.08, AU], [0.38, 0, LAPIS[2], ROCK], [0.36, 0.08, LAPIS[2], ROCK], [0.28, 0.13, AU]], { sides: 14, stuff: SKIN.BRASS });
  lotus(K, [0, 5.72, 0], 0.5, [[0, 0.24], [0.4, 0.27], [0.75, 0.4], [1, 0.54]], 1, { n: 7, wide: 0.9, lip: AU });
  // The beam, dipped a hand's breadth to the heart; at its ends the buds the pans hang from.
  limb(K, [[-3.1, 6.01, 0], [-2, 6.16, 0], [-0.6, 6.32, 0], [0, 6.42, 0], [0.6, 6.4, 0], [2, 6.48, 0], [3.1, 6.59, 0]], (t) => [0.09, 0.12, 0.17, 0.24, 0.17, 0.12, 0.09][Math.round(t * 6)], (t, q, n, k) => gold(k, 6), { sides: 8, stuff: SKIN.BRASS });
  for (const s of [-1, 1]) {
    const e = [s * 3, 6.3 + s * 0.28, 0];
    K.turn(go(e, X, s * 0.02), [s, s * s * 0.094, 0], [[0.1, 0], [0.22, 0.08, LAPIS[2], ROCK], [0.26, 0.2, LAPIS[2], ROCK], [0.18, 0.34, AU], [0, 0.5, AU]], { sides: 9, stuff: SKIN.BRASS });
    const y = s < 0 ? 3.1 : 3.66;
    // The pan, and its three chains from a ring under the beam.
    K.turn([s * 3, y, 0], 'y', [[0, 0], [0.5, 0.02, GOLD[2]], [0.92, 0.12, GOLD[2]], [1.16, 0.3, AU], [1.2, 0.36, AU], [1.13, 0.35, AU], [0.88, 0.2, AU], [0, 0.12, GOLD[2]]], { sides: 22, stuff: SKIN.BRASS });
    const top = [s * 3, e[1] - 0.24, 0];
    K.turn(go(top, UP, -0.06), 'y', [[0.05, 0], [0.12, 0.05, AU], [0.05, 0.12, AU]], { sides: 8, stuff: SKIN.BRASS });
    for (const a of [0.3, 2.4, 4.5]) links(K, top, [s * 3 + Math.cos(a) * 1.14, y + 0.33, Math.sin(a) * 1.14], 0.33, AU);
  }
  // The heart: a jar, as they made them.
  K.turn([-3, 3.2, 0], 'y', [[0.1, 0], [0.28, 0.08, CARN[1]], [0.42, 0.42, CARN[2]], [0.44, 0.7, CARN[2]], [0.34, 0.96, CARN[2]], [0.21, 1.06, CARN[1]], [0.2, 1.14, AU, SKIN.BRASS], [0.24, 1.3, CARN[2]], [0.2, 1.36, CARN[3]], [0, 1.34, CARN[0]]], { sides: 14, stuff: SKIN.MARBLE });
  for (const s of [-1, 1]) K.line([[-3 + s * 0.42, 3.84, 0], [-3 + s * 0.58, 3.98, 0], [-3 + s * 0.4, 4.12, 0]], 0.05, CARN[2], { sides: 5, stuff: SKIN.MARBLE, ends: false });
  // The feather: a plume that curls over at its tip, its barbs parted here and there, on a quill of gold.
  const spine = (t) => [3.3 - t * 0.34 - Math.max(0, t - 0.72) ** 2 * 5, 3.86 + t * 2.1, Math.sin(t * 2) * 0.08];
  const wide = (t) => 0.4 * Math.sin(clamp(t * 0.92 + 0.08, 0, 1) * Math.PI) ** 0.6;
  for (const s of [-1, 1]) for (let k = 0; k < 13; k++) {
    const [a, b] = [0.08 + k * 0.071, 0.08 + (k + 0.9) * 0.071];
    const [p, q] = [spine(a), spine(b)];
    const w = wide(a) * (0.86 + h1(k, s + 3, 21) * 0.24);
    const d = [s, 0.42, 0.18];
    const P = [p, q, go(q, d, w * 0.96), go(p, d, w)];
    for (const f of [-1, 1]) G.next().face(P.map((v) => go(v, Z, f * 0.012)), [0, 0, f], mix(0xffe2a8, 0xfff8ea, 0.35 + (k % 2) * 0.4 + (s > 0 ? 0.2 : 0)), { stuff: SKIN.BARE });
  }
  K.line([[3.34, 3.62, 0], ...along(spine, 7, 0, 0.98)], (t) => 0.045 * (1 - t * 0.7), GOLD[4], { sides: 5, stuff: SKIN.BRASS });
  // The jackal that watches the tongue of it.
  K.turn([0, 6.5, 0], 'y', [[0.3, 0], [0.34, 0.08, AU], [0.3, 0.16, LAPIS[2], ROCK], [0.26, 0.24, AU], [0.22, 0.5, JET[1], SKIN.STONE]], { sides: 12, stuff: SKIN.BRASS });
  aim(K, G, [0, 7.24, 0.02], { size: 1.18 }, () => jackalHead(K, G, { coat: JET[1], ear: 0.8, sides: 10 }));
  return pieces(K, G);
}

/* ------------------------------------------------------------ sand ------------------------------------------------------------ */

/** Sand that has come in from the dunes and lies against a wall, a bone and a jar's mouth in it. Its back is to -z; flat enough at its hem to walk over. */
export function buildDrift(seed, w = 2) {
  const [K, G] = trio(seed + 250);
  K.foot = 1;
  dune(K, [0, 0], [w, w * 0.8], 0.78, seed, { n: 26, rings: 11, peak: [-w * 0.1, -w * 0.24] });
  dune(K, [w * 0.5, w * 0.2], [w * 0.74, w * 0.62], 0.42, seed + 3, { n: 20, rings: 7, peak: [w * 0.1, -w * 0.1], turn: 0.9 });
  // Long bone, its knuckles; and the lip of a jar.
  const [a, b] = [[-w * 0.42, 0.22, w * 0.42], [-w * 0.02, 0.5, w * 0.36]];
  limb(K, along((t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], 6), (t) => [0.1, 0.085, 0.05, 0.045, 0.05, 0.08, 0.09][Math.round(t * 6)], ALAB[1], { sides: 7, stuff: SKIN.BONE, capB: ALAB[2] });
  for (const e of [-1, 1]) K.orb([b[0] + 0.03, b[1] + 0.03, b[2] + e * 0.055], 0.075, ALAB[2], { rows: 4, sides: 7, stuff: SKIN.BONE });
  K.in([w * 0.62, 0.3, w * 0.34], { yaw: seed, roll: -0.7 }, () => K.turn([0, 0, 0], 'y', [[0.2, -0.2], [0.13, 0, CLAY[2]], [0.12, 0.08, CLAY[2]], [0.18, 0.12, CLAY[3]], [0.17, 0.15, CLAY[3]], [0.1, 0.1, CLAY[0]], [0, 0.02, CLAY[0]]], { sides: 11, stuff: SKIN.CLAY }));
  return pieces(K, G);
}

/** Bits of pot, beads and coin on the floor. */
export function buildSherds(seed) {
  const [K, G] = trio(seed + 260);
  K.foot = 1;
  sherds(K, seed, 6, [0, 0], 0.84, (k) => [CLAY[2], CLAY[3], ALAB[1], CLAY[2], TURQ[1], CLAY[1]][(k + seed) % 6], 0.15);
  for (let k = 0; k < 2; k++) {
    const a = k * 2.8 + seed * 2.1 + 1;
    flatCoin(K, [Math.cos(a) * 0.6, 0.034, Math.sin(a) * 0.6], unit([0.1, 1, 0.12 * (k ? 1 : -1)]), 0.1, k ? GOLD[4] : AU, 0);
  }
  return pieces(K, G);
}

/** A lion's head in the wall that sand runs out of, and the heap it has made. Back to -z. The sand is drawn apart. */
export function buildSandSpout(seed) {
  const [K, G] = trio(seed + 270);
  K.vary = 0.04;
  const y = 5.4;
  block(K, -1.3, y - 1.3, -0.68, 1.3, y + 1.3, 0.1, sand(1, seed, 15, 0.5), { b: 0.08, all: true, stuff: ROCK, ends: '' });
  const at = plane([0, y, 0.1]);
  K.next().face([[-1.3, y - 1.3, 0.1], [1.3, y - 1.3, 0.1], [1.3, y + 1.24, 0.1], [-1.3, y + 1.24, 0.1]], Z, sand(2, seed, 15, 0.6), { stuff: ROCK });
  for (const [e, c] of [[1.12, CARN[1]], [1.0, LAPIS[2]]]) line(K, at, [[-e, -e], [e, -e], [e, e], [-e, e]], 0.035, c, { closed: true });
  aim(K, G, [0, y - 0.02, 0.4], { size: 1.42 }, () => lionHead(K, G, { tones: [PALE, SAND[3]], stuff: ROCK, ruff: [GOLD[2], GOLD[3]], ruffStuff: SKIN.BRASS, eye: SUN, open: true, locks: 14, ink: KOHL }));
  // What has run from it.
  dune(K, [0, 1.5], [1.9, 1.5], 1, seed, { n: 28, rings: 12, peak: [0, -0.1], ripple: 0.8 });
  return pieces(K, G);
}
