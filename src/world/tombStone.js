import { CARN, GOLD, LAPIS, LINEN, TURQ } from '../entities/tombModel.js';
import { SKIN, TAU, UP, along, blobby, clamp, limb, lerp3, mix, noise3, shade, shell } from './formKit.js';
import { block, loft, pieces, rect, trio } from './dwarfKit.js';
import {
  ALAB, AU, CEDAR, CLAY, EMBER, JET, KOHL, LAMP, PALE, ROCK, SAND, SUN, WHITE, aim, beads, cobra, column, cornice, course, face, fill, flake, gold, h1, heat, lerp, line, lionHead, lotus,
  nemes, part, plane, round, sand, sign, spot, wedjat, wing, wingedDisc,
} from './tombKit.js';

/**
 * The stonework of the Tomb of Riddles (src/world/riddleTomb.js): its pillars, false doors, stone kings and gateways, the
 * dais of the Sanctum, and the Sphinx over it all. What lies about in its rooms is in tombGoods.js; both are put together
 * from tombKit.js. A unit is a metre, y 0 the floor.
 */

const X = [1, 0, 0];
const Z = [0, 0, 1];
const CUT = 0x5a3c20;

/** An open eye, the Sphinx's own: `u`, `v` from the middle of it, `r` half as wide as it is. */
export function eyeMark(u, v, r) {
  const a = u / r;
  const b = v / r;
  if (Math.hypot(a, b) < 0.3) return 2;
  if (Math.abs(Math.abs(b) - 0.46 * (1 - a * a)) < 0.11 && Math.abs(a) < 1.02) return 1;
  if (Math.abs(b - 0.72 + a * a * 0.22) < 0.08 && Math.abs(a) < 0.95) return 1;
  // The mark under it, a falcon's.
  if (Math.abs(a - 0.16 - (b + 0.4) * 0.1) < 0.08 && b < -0.36 && b > -1.02) return 1;
  return Math.abs(Math.hypot(a + 0.42, b + 0.76) - 0.24) < 0.07 && b < -0.6 ? 1 : 0;
}

/** An open lotus from its stem to its lip: [how far up, how far out]. */
const LOTUS = [[0, 0.86], [0.26, 0.9], [0.5, 1.04], [0.72, 1.28], [0.88, 1.55], [0.96, 1.69], [1, 1.67]];

/* ------------------------------------------------------------ pillars and walls ------------------------------------------------------------ */

/** A painted pillar, a sheaf of reeds bound under an open lotus, `tall` metres high: four columns of signs down it. */
export function buildPaintedPillar(seed, tall = 9) {
  const [K, G] = trio(seed + 40);
  const cap = tall - 2;
  K.vary = 0.04;
  block(K, -1.4, 0, -1.4, 1.4, 0.38, 1.4, sand(1, seed, 1, 0.5), { b: 0.07, stuff: ROCK });
  K.turn([0, 0, 0], 'y', [[1.22, 0.38], [1.22, 0.54, SAND[2]], [1.14, 0.64, SAND[3]], [0.78, 0.64, SAND[2]]], { sides: 20, stuff: ROCK });
  // Flat where the signs stand, round between.
  const flat = 0.34;
  const angles = Array.from({ length: 16 }, (_, k) => {
    const q = Math.floor(k / 4) * (Math.PI / 2);
    return q + [-flat, flat, flat + (Math.PI / 2 - flat * 2) / 3, flat + ((Math.PI / 2 - flat * 2) * 2) / 3][k % 4];
  });
  const R = (y) => (y < 1.42 ? lerp(0.79, 0.97, (y - 0.64) / 0.78) : lerp(0.97, 0.86, (y - 1.42) / (cap - 1.42)));
  const rows = [0.64, 1.42, cap];
  shell(K, 16, 2, (i, j) => {
    const a = -angles[((i % 16) + 16) % 16];
    return [Math.sin(a) * R(rows[j]), rows[j], Math.cos(a) * R(rows[j])];
  }, (i, j) => (j === 0 ? GOLD[2] : i % 4 === 0 ? PALE : sand(i, 3, seed, 0.66)), { wrap: true, smooth: 0.35, stuff: ROCK });
  // A panel of it: `k` which of the sixteen.
  const panel = (k) => {
    const [a, b] = [angles[k % 16], angles[(k + 1) % 16] + (k % 16 === 15 ? TAU : 0)];
    const m = (a + b) / 2;
    const half = (b - a) / 2;
    const [s, c] = [Math.sin(m), Math.cos(m)];
    const at = (x, y, d) => {
      const r = R(y) * Math.cos(half) + d;
      return [s * r + c * x, y, c * r - s * x];
    };
    return { at, w: (y) => R(y) * Math.sin(half) };
  };
  for (let k = 0; k < 16; k++) {
    const { at, w } = panel(k);
    // The sheath leaves about its foot, one within another.
    K.next();
    fill(K, at, [[-w(0.66) * 0.96, 0.66], [w(0.66) * 0.96, 0.66], [w(1) * 0.7, 1.02], [0, 1.4], [-w(1) * 0.7, 1.02]], TURQ[1], { d: 0.01 });
    fill(K, at, [[-w(0.66) * 0.55, 0.66], [w(0.66) * 0.55, 0.66], [0, 1.14]], k % 2 ? LAPIS[2] : CARN[2], { d: 0.018 });
    if (k % 4) {
      // A painted reed between the columns of signs.
      if (k % 4 === 2 && h1(k, seed, 2) > 0.2) line(K, at, [[0, 2.1], [0, cap - 1.1]], 0.035, TURQ[1], { d: 0.01 });
      continue;
    }
    const q = k / 4;
    for (const s of [-1, 1]) line(K, at, [[s * w(2) * 0.86, 2.06], [s * w(cap - 1) * 0.86, cap - 1.02]], 0.028, LAPIS[2], { d: 0.01 });
    column(K, at, 0, 2.12, cap - 1.05, 0.46, seed * 5 + q, { gone: (i) => h1(i, seed + q, 3) > 0.9 });
    if (h1(q, seed, 4) > 0.35) flake(K, at, (h1(q, seed, 5) - 0.5) * 0.3, lerp(2.4, cap - 1.4, h1(q, seed, 6)), [0.26, 0.2 + h1(q, seed, 7) * 0.3], seed + q);
  }
  // Cords bound round it, above and below.
  for (const [y, c] of [[1.5, TURQ[2]], [1.72, AU], [1.94, CARN[2]], [cap - 0.9, LAPIS[2]], [cap - 0.68, AU], [cap - 0.46, CARN[2]], [cap - 0.24, TURQ[2]]]) {
    const r = R(y);
    K.turn([0, y, 0], 'y', [[r - 0.01, -0.1], [r + 0.05, -0.05, c], [r + 0.05, 0.05, c], [r - 0.01, 0.1, c]], { sides: 18, stuff: c === AU ? SKIN.BRASS : ROCK });
  }
  lotus(K, [0, cap - 0.14, 0], 1.54, LOTUS, seed);
  block(K, -1.02, tall - 0.6, -1.02, 1.02, tall, 1.02, SAND[3], { b: 0.05, stuff: ROCK });
  // Its king's name, ringed, on every side.
  for (let q = 0; q < 4; q++) {
    const a = (q * Math.PI) / 2;
    const at = plane([Math.sin(a) * 1.02, tall - 0.32, Math.cos(a) * 1.02], [Math.cos(a), 0, -Math.sin(a)], UP, [Math.sin(a), 0, Math.cos(a)]);
    K.next();
    fill(K, at, [[-0.94, -0.21], [0.94, -0.21], [0.94, 0.19], [-0.94, 0.19]], TURQ[1], { d: 0.008 });
    line(K, at, [...round(0.42, 0, 0.17, 5, 0.17, -Math.PI / 2, Math.PI), ...round(-0.42, 0, 0.17, 5, 0.17, Math.PI / 2, Math.PI)], 0.024, AU, { closed: true, stuff: SKIN.BRASS, d: 0.016 });
    for (let k = 0; k < 3; k++) sign(K, at, 3 + k * 2 + seed, -0.3 + k * 0.3, -0.12, 0.25, [ALAB[2], AU], { d: 0.016 });
  }
  return pieces(K, G);
}

/** A flat pilaster against a wall, signs down it, the winged sun over it. Its back is to -z. */
export function buildPilaster(seed, tall = 6.4) {
  const [K, G] = trio(seed + 50);
  K.vary = 0.05;
  block(K, -1, 0, -0.34, 1, 0.78, 0.48, sand(1, seed, 2, 0.5), { b: 0.06, stuff: ROCK });
  const top = tall - 0.46;
  const n = 5;
  for (let k = 0; k < n; k++) course(K, [0.8, 0.34], [0.8, 0.34], lerp(0.78, top, k / n), lerp(0.78, top, (k + 1) / n), sand(k, seed, 3, 0.55), { split: null, skip: (_, j) => j === 0 });
  const at = plane([0, 0, 0.34], X, UP, Z);
  K.next();
  fill(K, at, [[-0.66, 0.84], [0.66, 0.84], [0.66, top - 0.2], [-0.66, top - 0.2]], PALE, { d: 0.008 });
  for (const s of [-1, 1]) line(K, at, [[s * 0.57, 0.9], [s * 0.57, top - 0.28]], 0.04, CARN[1], { d: 0.016 });
  column(K, at, 0, 0.96, top - 0.3, 0.68, seed * 3, { d: 0.018, inks: [[LAPIS[1], CARN[2]], [LAPIS[2], TURQ[1]]], gone: (k) => h1(k, seed, 21) > 0.86 });
  for (let k = 0; k < 2; k++) flake(K, at, (h1(k, seed, 22) - 0.5) * 1.1, lerp(1.4, top - 0.8, h1(k, seed, 23)), 0.16 + h1(k, seed, 24) * 0.16, seed * 7 + k);
  const [y, h, out] = [tall - 0.42, 0.66, 0.2];
  cornice(K, { w: 0.86, d: 0.38, y, h, out, back: -0.34, n: 7, seed, gone: (k, s) => h1(k, seed + s, 25) > 0.88 });
  wingedDisc(K, (a, b, d) => {
    const t = clamp(0.44 + b / h, 0, 0.86);
    return [a, y + t * h, 0.38 + out * (t / 0.86) ** 2.2 + d + 0.01];
  }, 0.92, 0.48, { n: 5 });
  return pieces(K, G);
}

/** A door cut in the wall for the dead to come and go by, that opens on nothing: frame within frame, its mat rolled up under the lintel. Its back is to -z. */
export function buildFalseDoor(seed) {
  const [K, G] = trio(seed + 60);
  K.vary = 0.05;
  K.of(ROCK);
  const jamb = (x0, x1, top, z, s, tone) => {
    const [a, b] = [Math.min(x0 * s, x1 * s), Math.max(x0 * s, x1 * s)];
    K.box(a, 0, -0.38, b, top, z, tone, { skip: 'na', rims: [1, 1, 1, 1] });
  };
  for (const s of [-1, 1]) {
    jamb(1.5, 2.1, 4.7, 0.24, s, sand(1, s + 2, seed, 0.6));
    jamb(0.84, 1.5, 4.18, 0.44, s, PALE);
    jamb(0.62, 0.84, 3.46, 0.3, s, sand(2, s + 2, seed, 0.7));
    const at = plane([s * 1.17, 0, 0.44]);
    for (const e of [-1, 1]) line(K, at, [[e * 0.27, 0.32], [e * 0.27, 3.34]], 0.022, GOLD[2]);
    column(K, at, 0, 0.36, 3.36, 0.44, seed * 2 + s, { inks: [[LAPIS[1], CARN[1]], [LAPIS[2], TURQ[0]]] });
    wedjat(K, plane([s * 1.04, 3.8, 0.44], [s, 0, 0]), 0.27, [LAPIS[1], ALAB[3], LAPIS[2], KOHL]);
    for (let k = 0; k < 3; k++) line(K, plane([s * 1.8, 0, 0.24]), [[-0.3, 1.1 + k * 1.2], [0.3, 1.1 + k * 1.2]], 0.012, CUT);
    line(K, plane([s * 1.8, 0, 0.24]), [[0, 0.3], [0, 4.5]], 0.04, CARN[2]);
  }
  K.box(-1.5, 4.18, -0.38, 1.5, 4.7, 0.34, sand(4, 1, seed, 0.6), { skip: 'na' });
  K.box(-0.84, 3.46, -0.38, 0.84, 4.18, 0.38, PALE, { skip: 'na' });
  K.box(-0.62, 3.3, -0.38, 0.62, 3.46, 0.24, SAND[2], { skip: 'na' });
  for (let k = 0; k < 4; k++) sign(K, plane([0, 0, 0.34]), k * 3 + seed, -1.05 + k * 0.7, 4.26, 0.36, [CARN[1], LAPIS[2]]);
  // The mat, rolled and tied.
  K.rod([-0.6, 3.2, 0.12], [0.6, 3.2, 0.12], 0.16, LINEN[2], { sides: 9, stuff: SKIN.STRAW, ends: '' });
  for (const x of [-0.36, 0, 0.36]) K.turn([x - 0.03, 3.2, 0.12], 'x', [[0.17, 0], [0.18, 0.06, CARN[2]]], { sides: 9, stuff: SKIN.ROPE });
  // Two leaves of the door, red and shut, and the dark between them.
  for (const s of [-1, 1]) {
    K.box(Math.min(s * 0.03, s * 0.62), 0.28, -0.1, Math.max(s * 0.03, s * 0.62), 3.3, 0, shade(CARN[1], 0.95 + s * 0.04), { skip: 'nfa', stuff: SKIN.WOOD });
    const at = plane([s * 0.325, 0, 0]);
    line(K, at, [[-0.2, 0.44], [0.2, 0.44], [0.2, 3.0], [-0.2, 3.0]], 0.018, GOLD[2], { closed: true, stuff: SKIN.BRASS });
    for (const y of [1.2, 2.2]) line(K, at, [[-0.2, y], [0.2, y]], 0.018, GOLD[2], { stuff: SKIN.BRASS });
  }
  K.of(SKIN.DARK).next().face([[-0.03, 0.28, -0.06], [0.03, 0.28, -0.06], [0.03, 3.3, -0.06], [-0.03, 3.3, -0.06]], Z, 0x181008);
  K.of(ROCK);
  block(K, -1.6, 0, 0.1, 1.6, 0.3, 1.5, sand(5, 1, seed, 0.6), { b: 0.05, stuff: ROCK });
  block(K, -0.5, 0.3, 0.6, 0.5, 0.42, 1.2, ALAB[1], { b: 0.03, stuff: SKIN.MARBLE });
  const [y, h, out] = [4.76, 0.7, 0.26];
  cornice(K, { w: 2.12, d: 0.34, y, h, out, back: -0.38, n: 13, seed, roll: 0.11, gone: (k, s) => h1(k, seed + s, 31) > 0.9 });
  wingedDisc(K, (a, b, d) => {
    const t = clamp(0.44 + b / h, 0, 0.86);
    return [a, y + t * h, 0.34 + out * (t / 0.86) ** 2.2 + d + 0.012];
  }, 1.75, 0.56, { n: 8 });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the kings ------------------------------------------------------------ */

/** A king in stone, sitting with his hands on his knees, `s` times nine metres high, his paint going. Faces +z. */
export function buildKing(seed, s = 1) {
  const [K, G] = trio(seed + 70);
  K.vary = 0.04;
  K.in([0, 0, 0], { size: s }, () => {
    const bare = 0.52 + (seed % 3) * 0.11;
    const lost = (x, y, z) => noise3(x * 0.9 + seed * 3, y * 0.9, z * 0.9, 41) > bare;
    const skin = 0xdcbc8c;
    block(K, -1.9, 0, -2.2, 1.9, 1, 3, sand(1, seed, 4, 0.5), { b: 0.08, stuff: ROCK });
    for (let k = 0; k < 5; k++) sign(K, plane([0, 0, 3]), k * 5 + seed, -1.4 + k * 0.7, 0.24, 0.5, [CUT, CUT]);
    for (const q of [-1, 1]) for (let k = 0; k < 6; k++) sign(K, plane([q * 1.9, 0, 0.4], [0, 0, -q], UP, [q, 0, 0]), k * 3 + seed + q, -2.1 + k * 0.84, 0.24, 0.5, [CUT, CUT]);
    // The throne, a panel of reeds knotted on each side of it.
    block(K, -1.7, 1, -2.2, 1.7, 3.3, 0.35, sand(2, seed, 4, 0.55), { b: 0.05, stuff: ROCK });
    block(K, -1.7, 3.3, -2.2, 1.7, 5.1, -1.7, sand(3, seed, 4, 0.6), { b: 0.1, stuff: ROCK });
    for (const q of [-1, 1]) {
      const at = plane([q * 1.7, 1, -0.92], [0, 0, -q], UP, [q, 0, 0]);
      for (let k = 0; k < 10; k++) {
        const y = 0.2 + k * 0.2;
        K.next();
        for (const e of [-1, 1]) if (!lost(q * 2, y, e)) fill(K, at, [[e * 1.18, y], [e * 0.98, y], [e * 0.98, y + 0.15], [e * 1.18, y + 0.15]], [LAPIS[2], AU, CARN[2]][k % 3]);
      }
      line(K, at, [[-0.9, 0.2], [0.9, 0.2], [0.9, 2.1], [-0.9, 2.1]], 0.03, GOLD[2], { closed: true });
      if (!lost(q, 2, 0)) for (const e of [-1, 1]) {
        line(K, at, [[0, 0.24], [0, 1.2], [e * 0.1, 1.6], [e * 0.36, 1.9]], 0.05, LAPIS[2]);
        line(K, at, [[e * 0.06, 1.0], [e * 0.4, 1.12], [e * 0.66, 0.8], [e * 0.6, 0.3]], 0.035, TURQ[1]);
      }
      spot(K, at, 0, 1.06, 0.13, CARN[2], { d: 0.02 });
    }
    // The body, square and still.
    const T = [[3.2, 1.16, 0.74], [3.75, 1.04, 0.66], [4.2, 1.02, 0.64], [4.7, 1.18, 0.72], [5.15, 1.42, 0.8], [5.5, 1.54, 0.72], [5.78, 1.32, 0.58], [6, 0.74, 0.46], [6.2, 0.44, 0.42], [6.7, 0.4, 0.42]];
    const body = (q, y, d = 0) => {
      let k = 1;
      while (k < T.length - 1 && y > T[k][0]) k++;
      const t = clamp((y - T[k - 1][0]) / (T[k][0] - T[k - 1][0]), 0, 1);
      const [w, f] = [1, 2].map((i) => lerp(T[k - 1][i], T[k][i], t));
      const [c, o] = [Math.cos(q), Math.sin(q)];
      const chest = o > 0 ? 0.1 * Math.exp(-(((y - 5.05) / 0.35) ** 2)) * Math.exp(-(((Math.abs(c) - 0.4) / 0.3) ** 2)) : 0;
      return [Math.sign(c) * Math.abs(c) ** 0.86 * (w + d), y, Math.sign(o) * Math.abs(o) ** 0.86 * (f + d + chest) - 0.78];
    };
    shell(K, 16, T.length - 1, (i, j) => body(((i % 16) / 16) * TAU, T[j][0]), () => skin, { wrap: true, smooth: 0.8, stuff: ROCK });
    beads(K, (a, v, d) => body(Math.PI / 2 - a * 1.35, 6.02 - v * (0.95 - a * a * 0.38), d + 0.02), { n: 18 });
    K.turn([0, 3.95, -0.78], 'y', [[1.04, -0.12], [1.08, -0.12, AU], [1.08, 0.12, AU], [1.04, 0.12, AU]], { sides: 16, squash: 0.64, stuff: SKIN.BRASS });
    // His kilt, pleated, stretched over his knees.
    const kilt = (i, j) => {
      const u = (i / 24) * 2 - 1;
      const t = j / 5;
      const z = lerp(-0.7, 1.72, t);
      const w = lerp(1.14, 1.22, t);
      const over = Math.abs(u) > 0.62 ? (Math.abs(u) - 0.62) / 0.38 : 0;
      const x = Math.sign(u) * Math.min(1, Math.abs(u) / 0.7) ** 0.95 * w;
      const thigh = Math.cos(clamp((Math.abs(x) - 0.62) / 0.62, -1, 1) * 1.45);
      return [x + Math.sign(u) * over * 0.05, 3.42 + thigh * 0.72 * (1 - over) + (i % 2 ? 0.035 : 0) - over * 0.5 + (1 - t) * 0.1, z];
    };
    shell(K, 24, 5, kilt, (i, j) => (lost(i / 5, j, 1) ? PALE : i % 2 ? LINEN[4] : LINEN[3]), { smooth: 0.45, stuff: SKIN.CLOTH });
    shell(K, 24, 1, (i, j) => (j ? [kilt(i, 5)[0], Math.min(3.1, kilt(i, 5)[1] - 0.05), 1.66] : kilt(i, 5)), (i) => shade(i % 2 ? LINEN[3] : LINEN[2], 0.92), { smooth: 0.3, stuff: SKIN.CLOTH });
    for (let k = 0; k < 5; k++) {
      const w = (y) => lerp(0.34, 0.14, (y - 2.2) / 1.6);
      const [y0, y1] = [3.8 - (k + 1) * 0.32, 3.8 - k * 0.32];
      K.next().face([[-w(y0), y0, 1.76], [w(y0), y0, 1.76], [w(y1), y1, 1.76], [-w(y1), y1, 1.76]], Z, [LAPIS[2], AU, CARN[2], AU, TURQ[2]][k], { stuff: ROCK });
    }
    for (const q of [-1, 1]) {
      limb(K, [[q * 0.62, 3.6, 1.42], [q * 0.62, 3.1, 1.76], [q * 0.62, 2.5, 1.7], [q * 0.63, 1.9, 1.66], [q * 0.63, 1.4, 1.7], [q * 0.63, 1.02, 1.72]], (t, a) => [0.4, 0.44, 0.42, 0.44, 0.31, 0.34][Math.round(t * 5)] * (Math.cos(a) > 0.8 && t > 0.2 ? 1.12 : 1), skin, { sides: 9, up: Z, stuff: ROCK });
      // His foot, its toes in a row.
      loft(K, [[1.3, 0.3, 0.36], [1.9, 0.36, 0.42], [2.4, 0.42, 0.26], [2.74, 0.42, 0.16]].map(([z, w, h]) => [[q * 0.63 - w, 1, z], [q * 0.63 + w, 1, z], [q * 0.63 + w * 0.8, 1 + h, z], [q * 0.63 - w * 0.8, 1 + h, z]]), skin, { stuff: ROCK, ends: 'b' });
      for (let k = 0; k < 5; k++) K.orb([q * (0.63 - 0.32 + k * 0.16), 1.08, 2.8 - k * 0.03], [0.085, 0.1, k ? 0.13 : 0.17], skin, { rows: 3, sides: 6, from: 0.3, stuff: ROCK });
      // An arm, a gold band above the elbow and at the wrist, the hand laid flat.
      limb(K, [[q * 1.02, 5.52, -0.8], [q * 1.44, 5.42, -0.78], [q * 1.66, 4.9, -0.72], [q * 1.62, 4.4, -0.52], [q * 1.42, 4.28, 0.0], [q * 1.02, 4.32, 0.78], [q * 0.78, 4.34, 1.2]], (t) => [0.3, 0.46, 0.38, 0.35, 0.33, 0.25, 0.2][Math.round(t * 6)], skin, { sides: 9, stuff: ROCK, capB: skin });
      K.turn([q * 1.655, 4.92, -0.72], [q * 0.05, 1, -0.1], [[0.38, -0.14], [0.43, -0.12, AU], [0.43, 0.12, LAPIS[2]], [0.38, 0.14, AU]], { sides: 10, stuff: SKIN.BRASS });
      K.turn([q * 0.91, 4.33, 0.98], [q * -0.24, 0.02, 0.42], [[0.2, -0.12], [0.27, -0.1, AU], [0.27, 0.1, AU], [0.2, 0.12, AU]], { sides: 9, stuff: SKIN.BRASS });
      for (let k = 0; k < 5; k++) {
        const x = q * (0.86 - k * 0.12);
        const z = k === 0 ? 1.5 : 1.98 - Math.abs(k - 2) * 0.06;
        K.bar([x, 4.3, 1.24], [x - (k === 0 ? 0 : 0), z > 1.8 ? 4.06 : 4.18, z], 0.11, 0.14, skin, { to: [0.8, 0.6], skip: 'n', stuff: ROCK });
      }
    }
    K.in([0, 6.5, -0.6], { size: 1.42 }, () => {
      face(K, { skin, stuff: ROCK, lips: 0xb87a50, eyes: ALAB[3] });
      nemes(K, { ears: skin, stuff: [ROCK, ROCK], falls: 0.82, plait: 0.62, bare: SAND[3], gone: (i, j) => lost(i * 0.7, j * 0.5, 3) });
    });
  });
  return pieces(K, G);
}

/** An obelisk of red stone, signs down every face of it and alight, its point gold. `tall` metres. */
export function buildObelisk(seed, tall = 9) {
  const [K, G] = trio(seed + 80);
  K.vary = 0.04;
  const w = tall * 0.085;
  const R = (y) => w * (1.1 - (y / tall) * 0.36);
  const neck = tall * 0.87;
  block(K, -w * 1.9, 0, -w * 1.9, w * 1.9, 0.46, w * 1.9, sand(1, seed, 5, 0.5), { b: 0.06, stuff: ROCK });
  block(K, -w * 1.5, 0.46, -w * 1.5, w * 1.5, 0.8, w * 1.5, sand(2, seed, 5, 0.6), { b: 0.06, stuff: ROCK });
  const ys = [0.8, tall * 0.34, tall * 0.62, neck];
  const c = w * 0.09;
  loft(K, ys.map((y) => rect(R(y) * 2, R(y) * 2, y, c)), (k, j) => (j % 2 ? shade(CLAY[2], 1.12) : mix(CLAY[1], CLAY[2], 0.3 + h1(k, seed, 41) * 0.6)), { stuff: SKIN.STONE, ends: '' });
  // Its cap of gold, and the sun caught on the very point.
  const tip = (t) => rect(R(neck) * 2 * (1 - t) + 0.02, R(neck) * 2 * (1 - t) + 0.02, lerp(neck, tall, t), 0);
  loft(K, [rect(R(neck) * 2 + 0.02, R(neck) * 2 + 0.02, neck - 0.1, 0), rect(R(neck) * 2 + 0.08, R(neck) * 2 + 0.08, neck - 0.04, 0), rect(R(neck) * 2 + 0.08, R(neck) * 2 + 0.08, neck + 0.02, 0), tip(0.03), tip(0.55)], gold(1, 1), { stuff: SKIN.BRASS, ends: '' });
  loft(G, [tip(0.55), tip(1)], SUN, { stuff: SKIN.BARE, ends: '' });
  for (let q = 0; q < 4; q++) {
    const a = (q * Math.PI) / 2;
    const [s, o] = [Math.sin(a), Math.cos(a)];
    const at = (x, y, d) => [s * (R(y) + d) + o * x, y, o * (R(y) + d) - s * x];
    for (const e of [-1, 1]) line(K, at, [[e * R(1) * 0.72, 1], [e * R(neck) * 0.72, neck - 0.2]], w * 0.035, CLAY[0], { stuff: SKIN.STONE });
    const high = w * 1.18;
    const n = Math.floor((neck - 1.3) / (high * 1.16));
    const step = (neck - 1.3) / n;
    for (let k = 0; k < n; k++) {
      // Here and there the light has gone out of one, and it is only gold.
      const lit = h1(k, seed + q, 42) > 0.16;
      sign(lit ? G : K, at, Math.floor(h1(k, seed + q, 43) * 97), 0, 1.1 + (k + 0.5) * step - high / 2, high, lit ? [LAMP, SUN] : [GOLD[2], GOLD[1]], { stuff: lit ? SKIN.BARE : SKIN.BRASS, d: 0.014 });
    }
  }
  return pieces(K, G);
}

/** A stone scarab as big as a cart on its plinth, the sun between its forelegs. Faces +z. */
export function buildGreatScarab(seed) {
  const [K, G] = trio(seed + 90);
  K.vary = 0.04;
  block(K, -1.5, 0, -1.7, 1.5, 0.8, 1.7, sand(1, seed, 6, 0.55), { b: 0.07, stuff: ROCK });
  for (const [o, u, n, half, m] of [[[0, 0, 1.7], X, Z, 1.2, 4], [[1.5, 0, 0], [0, 0, -1], X, 1.4, 5], [[-1.5, 0, 0], Z, [-1, 0, 0], 1.4, 5]]) {
    const at = plane(o, u, UP, n);
    line(K, at, [[-half - 0.12, 0.08], [half + 0.12, 0.08], [half + 0.12, 0.7], [-half - 0.12, 0.7]], 0.018, CUT, { closed: true });
    for (let k = 0; k < m; k++) sign(K, at, k * 5 + seed + m, lerp(-half, half, (k + 0.5) / m), 0.15, 0.48, [CUT, GOLD[1]]);
  }
  // The wing cases: a dome parted down its middle, grooved from front to back.
  const at = (i, j) => {
    const q = (i / 24) * Math.PI;
    const t = j / 9;
    const w = Math.sin(clamp(t * 1.02 + 0.1, 0, 1) * Math.PI) ** 0.55;
    const groove = i % 4 === 0 ? -0.012 : 0.012;
    const c = Math.cos(q);
    return [Math.sign(c) * Math.abs(c) ** 0.9 * (1.12 + groove) * w, 0.98 + Math.sin(q) ** 0.8 * (1.1 + groove - (i === 12 ? 0.05 : 0)) * w, 0.52 - t * 1.98];
  };
  shell(K, 24, 9, at, null, { smooth: 0.6, stuff: SKIN.MARBLE, paint: (i, j) => (i % 4 === 0 ? LAPIS[0] : mix(LAPIS[2], LAPIS[3], 0.2 + Math.sin((i / 24) * Math.PI) * 0.5)) });
  K.line(along((t) => { const p = at(12, t * 9); return [p[0], p[1] + 0.03, p[2]]; }, 9), 0.045, AU, { sides: 5, stuff: SKIN.BRASS });
  // Its shoulders, a band of gold behind them, and its head with a toothed edge.
  blobby(K, [0, 1.04, 0.72], [0.98, 0.72, 0.5], null, { sides: 16, rows: 7, from: 0.25, stuff: SKIN.MARBLE, paint: (i, j) => mix(LAPIS[1], LAPIS[3], j / 7) });
  K.line(along((t) => [Math.cos(t * Math.PI) * 1.08, 0.94 + Math.sin(t * Math.PI) ** 0.8 * 1.0, 0.44], 14), 0.06, AU, { sides: 6, stuff: SKIN.BRASS });
  blobby(K, [0, 1.0, 1.14], [0.5, 0.36, 0.34], null, { sides: 12, rows: 5, from: 0.2, stuff: SKIN.MARBLE, paint: (i, j) => mix(LAPIS[1], LAPIS[2], j / 5) });
  for (let k = 0; k < 5; k++) {
    const a = lerp(-0.95, 0.95, k / 4);
    loft(K, [[-0.12, 0.12], [-0.04, 0.04]].map(([p, q], e) => [[p, -0.05], [q, -0.05], [q, 0.07 - e * 0.05], [p, 0.07 - e * 0.05]].map(([u, v]) => [Math.sin(a) * (0.4 + e * 0.2) + Math.cos(a) * u, 0.92 + v, 1.16 + Math.cos(a) * (0.24 + e * 0.17) - Math.sin(a) * u])), LAPIS[2], { stuff: SKIN.MARBLE });
  }
  for (const s of [-1, 1]) {
    K.orb([s * 0.42, 1.1, 1.18], 0.1, AU, { rows: 5, sides: 8, stuff: SKIN.BRASS });
    // Six legs of gold, spurred: the first pair up about the sun.
    const legs = [[[0.62, 1.16, 0.9], [0.98, 1.44, 1.24], [0.78, 1.72, 1.52], [0.44, 1.86, 1.6]], [[0.9, 1.05, 0.3], [1.36, 1.3, 0.2], [1.44, 0.84, 0.46]], [[0.9, 1.05, -0.5], [1.36, 1.26, -0.86], [1.42, 0.84, -1.24]]];
    for (const L of legs) {
      const P = L.map(([x, y, z]) => [x * s, y, z]);
      const joints = P.flatMap((p, k) => (k && k < P.length - 1 ? [lerp3(P[k - 1], p, 0.86), p, lerp3(p, P[k + 1], 0.14)] : [p]));
      limb(K, joints, (t) => {
        const k = Math.round(t * (joints.length - 1));
        return (k === 0 ? 0.13 : k === joints.length - 1 ? 0.03 : k % 3 === 2 ? 0.13 : 0.085) * (1 - t * 0.3);
      }, (t, q, n, k) => gold(k, 2), { sides: 7, stuff: SKIN.BRASS, capB: AU, smooth: 0.5 });
      const [a, b] = P.slice(-2);
      for (let k = 0; k < 3; k++) {
        const p = lerp3(a, b, 0.3 + k * 0.25);
        K.bar(p, [p[0] + s * 0.12, p[1] + 0.02, p[2] + 0.1], 0.05, 0.05, GOLD[2], { to: [0.2, 0.2], stuff: SKIN.BRASS, skip: 'n' });
      }
    }
  }
  blobby(G, [0, 1.7, 1.42], 0.42, null, { sides: 16, rows: 9, stuff: SKIN.BARE, paint: (i, j) => mix(LAMP, WHITE, 0.25 + (j / 9) * 0.6) });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the doors ------------------------------------------------------------ */

/** A guard as they are painted, head and legs side on and shoulders square, `at` the face he stands on, his soles at (0, 0): four and a half metres of him. */
function guard(K, at, lost) {
  const o = { d: 0.03 };
  const [skin, dark] = [0x9a4a26, 0x7c3a1e];
  const put = (pts, c, more = {}) => {
    if (!lost(pts[0][0], pts[0][1])) fill(K, at, pts, c, { ...o, ...more });
  };
  K.next();
  // His staff.
  line(K, at, [[0.98, 0], [0.98, 4.3]], 0.05, CEDAR[1], o);
  put([[0.86, 4.26], [1.1, 4.26], [1.16, 4.52], [0.98, 4.86], [0.8, 4.52]], AU, { stuff: SKIN.BRASS });
  // The far leg and the near one, a stride apart.
  for (const [x, z, c] of [[0.32, 0.1, dark], [-0.2, 0, skin]]) {
    put([[x + z - 0.14, 0.14], [x + z + 0.1, 0.14], [x + z + 0.15, 0.7], [x + 0.17, 1.5], [x - 0.17, 1.5], [x + z - 0.17, 0.72]], c);
    put([[x + z - 0.18, 0], [x + z + 0.46, 0], [x + z + 0.42, 0.08], [x + z + 0.1, 0.18], [x + z - 0.14, 0.18]], c);
    put([[x + z - 0.15, 0.3], [x + z + 0.12, 0.3], [x + z + 0.13, 0.42], [x + z - 0.155, 0.42]], AU, { d: 0.036, stuff: SKIN.BRASS });
  }
  // Kilt, its pleats and its pendant.
  put([[-0.4, 1.36], [0.72, 1.36], [0.34, 2.2], [-0.3, 2.2]], LINEN[4], { d: 0.034 });
  for (let k = 0; k < 6; k++) line(K, at, [[-0.3 + k * 0.17, 1.38], [-0.22 + k * 0.09, 2.16]], 0.014, LINEN[2], { d: 0.04 });
  for (let k = 0; k < 4; k++) put([[0.12 + k * 0.02, 2.12 - k * 0.2], [0.3 + k * 0.05, 2.12 - k * 0.2], [0.34 + k * 0.05, 1.94 - k * 0.2], [0.14 + k * 0.02, 1.94 - k * 0.2]], [LAPIS[2], AU, CARN[2], AU][k], { d: 0.044 });
  put([[-0.32, 2.14], [0.36, 2.14], [0.35, 2.32], [-0.31, 2.32]], AU, { d: 0.04, stuff: SKIN.BRASS });
  // Shoulders square, one arm down and one out to the staff.
  put([[-0.3, 2.3], [0.34, 2.3], [0.58, 3.2], [0.5, 3.42], [-0.5, 3.42], [-0.56, 3.2]], skin);
  line(K, at, [[-0.5, 3.3], [-0.64, 2.8], [-0.6, 2.1]], (t) => 0.13 - t * 0.05, skin, { d: 0.036 });
  line(K, at, [[0.5, 3.3], [0.72, 2.92], [1.0, 3.04]], (t) => 0.13 - t * 0.05, skin, { d: 0.036 });
  for (const [x, y] of [[-0.62, 2.3], [0.9, 3.0]]) spot(K, at, x, y, 0.1, AU, { d: 0.042, n: 8, stuff: SKIN.BRASS });
  // The collar, the striped cloth, and the jackal's head before it.
  [[0.52, LAPIS[2]], [0.42, AU], [0.32, CARN[2]]].forEach(([w, c], k) => put([[-w, 3.44], [-w * 0.8, 3.28 + k * 0.05], [0, 3.14 + k * 0.08], [w * 0.8, 3.28 + k * 0.05], [w, 3.44]], c, { d: 0.044 + k * 0.006 }));
  for (let k = 0; k < 7; k++) put([[-0.42 + k * 0.012, 3.36 + k * 0.14], [-0.02, 3.36 + k * 0.14], [-0.02, 3.5 + k * 0.14], [-0.41 + k * 0.012, 3.5 + k * 0.14]], k % 2 ? AU : LAPIS[2], { d: 0.05 });
  put([[-0.24, 3.8], [0.1, 3.72], [0.2, 3.94], [0.7, 3.98], [0.72, 4.08], [0.3, 4.24], [0.06, 4.4], [-0.2, 4.34]], JET[1], { d: 0.058, star: true });
  put([[-0.16, 4.3], [0.0, 4.34], [-0.1, 4.94]], JET[1], { d: 0.058 });
  put([[0.02, 4.34], [0.14, 4.28], [0.1, 4.82]], JET[2], { d: 0.054 });
  put([[0.06, 4.16], [0.18, 4.2], [0.24, 4.14], [0.14, 4.11]], SUN, { d: 0.066 });
}

/** Half the gateway round a door: a pylon of painted sandstone, battered, a guard cut in the face of it. Stands about x 0, looks to -z. */
export function buildPylon(seed) {
  const [K, G] = trio(seed + 100);
  K.vary = 0.03;
  const tall = 8.6;
  const w = (y) => 1.7 - y * 0.05;
  aim(K, G, [0, 0, 0], Math.PI, () => {
    block(K, -1.94, 0, -1.4, 1.94, 0.48, 1.4, sand(1, seed, 7, 0.5), { b: 0.07, stuff: ROCK, ends: 'b' });
    const n = 8;
    for (let k = 0; k < n; k++) {
      const [y0, y1] = [lerp(0.48, tall, k / n), lerp(0.48, tall, (k + 1) / n)];
      course(K, [w(y0), w(y0) * 0.72], [w(y1), w(y1) * 0.72], y0, y1, sand(k, seed, 8, 0.52), { split: 0.3 + h1(k, seed, 51) * 0.4 });
    }
    const at = (x, y, d) => [x, y, w(y) * 0.72 + d];
    const lost = (x, y) => noise3(x * 1.4 + seed * 5, y * 1.1, 2, 52) > 0.74;
    K.next();
    for (let k = 0; k < 4; k++) fill(K, at, [[-w(0.6 + k * 2) * 0.9, 0.56 + k * 1.9], [w(0.6 + k * 2) * 0.9, 0.56 + k * 1.9], [w(2.5 + k * 1.9) * 0.9, 2.46 + k * 1.9], [-w(2.5 + k * 1.9) * 0.9, 2.46 + k * 1.9]], shade(PALE, 0.97), { d: 0.02 });
    aim(K, G, [0, 0, 0], 0, () => guard(K, (x, y, d) => at(x - 0.12, y + 0.72, d), (x, y) => y < 3.6 && lost(x, y)));
    for (const [y, c] of [[5.86, CARN[1]], [5.96, AU], [7.98, AU], [8.08, CARN[1]]]) line(K, at, [[-w(y) * 0.9, y], [w(y) * 0.9, y]], 0.04, c, { d: 0.03 });
    for (const s of [-1, 1]) column(K, at, s * 0.62, 6.06, 7.94, 0.74, seed * 3 + s, { d: 0.03, gone: (k) => lost(s * 0.6, 6 + k) });
    line(K, at, [[0, 6.06], [0, 7.92]], 0.03, CARN[1], { d: 0.03 });
    for (let k = 0; k < 2; k++) flake(K, at, (h1(k, seed, 53) - 0.5) * 2, lerp(1.4, 7, h1(k, seed, 54)), 0.24 + h1(k, seed, 55) * 0.24, seed * 9 + k, { d: 0.075 });
    cornice(K, { w: 1.27, d: 0.92, y: tall + 0.1, h: 0.86, out: 0.44, n: 8, seed, roll: 0.13, gone: (k, s) => h1(k, seed + s, 56) > 0.86 });
  });
  return pieces(K, G);
}

/** The lintel between two pylons: a winged sun in gold and lapis, nine metres from tip to tip. Looks to -z, hangs from its middle. */
export function buildWingedSun() {
  const [K, G] = trio(110);
  K.vary = 0.04;
  K.foot = 1;
  aim(K, G, [0, 0, 0], Math.PI, () => {
    K.of(ROCK);
    for (let k = 0; k < 5; k++) K.box(-4.6 + k * 1.84 + 0.008, -0.32, -0.7, -4.6 + (k + 1) * 1.84 - 0.008, 0.84, 0.3, sand(k, 1, 9, 0.55), { skip: `${k ? 'd' : ''}${k < 4 ? 'b' : ''}f` });
    cornice(K, { w: 4.6, d: 0.5, z: -0.2, y: 0.88, h: 0.48, out: 0.26, n: 24, cords: 14, roll: 0.1 });
    for (const s of [-1, 1]) {
      wing(K, (t, v, d) => [s * (0.6 + t * 3.8), lerp(0.5 - t * 0.1, -0.62 + t * 0.55, v), 0.46 + d], { n: 17, thick: 0.17 });
      // A snake each side of the sun, crowned with a sun of its own.
      cobra(K, [s * 1.18, -1.04, 0.52], 0.86, AU, { disc: true });
    }
    K.turn([0, 0, 0.3], 'z', [[0.92, 0], [0.98, 0.06, GOLD[2]], [1.08, 0.12, AU], [1.08, 0.24, AU], [0.94, 0.3, GOLD[4]], [0.88, 0.24, GOLD[2]]], { sides: 28, stuff: SKIN.BRASS });
    G.turn([0, 0, 0.3], 'z', [[0.9, 0.22], [0.62, 0.28, LAMP], [0.3, 0.32, mix(LAMP, SUN, 0.5)], [0, 0.33, SUN]], { sides: 28, stuff: SKIN.BARE });
  });
  return pieces(K, G);
}

/** The door itself: one slab of dark stone `span` wide and `tall` high, the Sphinx's eye cut in it, and round it the riddle in every hand that has tried it. Looks to -z. */
export function buildDoorSlab(span, tall) {
  const [K, G] = trio(120);
  K.vary = 0.03;
  const w = span / 2;
  const mid = tall * 0.54;
  aim(K, G, [0, 0, 0], Math.PI, () => {
    const c = mix(SAND[0], SAND[1], 0.45);
    // The slab, dished about the eye.
    K.of(SKIN.STONE).next();
    const edge = (a) => {
      const [x, y] = [Math.cos(a), Math.sin(a)];
      const k = Math.min((w - 0.4) / Math.max(1e-6, Math.abs(x)), (y > 0 ? tall - 0.66 - mid : mid - 0.76) / Math.max(1e-6, Math.abs(y)));
      return [x * k, mid + y * k];
    };
    const as = Array.from({ length: 28 }, (_, k) => (k / 28) * TAU);
    for (const [x, y] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) as.push((Math.atan2(y > 0 ? tall - 0.66 - mid : -(mid - 0.76), x * (w - 0.4)) + TAU) % TAU);
    as.sort((a, b) => a - b);
    as.forEach((a, k) => {
      const b = as[(k + 1) % as.length] + (k === as.length - 1 ? TAU : 0);
      const [p, q] = [edge(a), edge(b)];
      K.face([[Math.cos(a) * 1.6, mid + Math.sin(a) * 1.6, 0.42], [Math.cos(b) * 1.6, mid + Math.sin(b) * 1.6, 0.42], [...q, 0.42], [...p, 0.42]], Z, c);
    });
    K.box(-w, 0, -0.42, w, tall, 0.4, c, { skip: 'nc' });
    // The riddle, cut small, in rows.
    const s = 0.4;
    const cols = Math.floor((w * 2 - 1) / 0.56);
    const rows = Math.floor((tall - 1.7) / 0.54);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const [x, y] = [(i + 0.5 - cols / 2) * 0.56, 0.86 + (j + 0.5) * ((tall - 1.6) / rows)];
      if (Math.hypot(x, y - mid) < 2.62 || h1(i, j, 61) > 0.93) continue;
      sign(K, plane([0, 0, 0.42]), Math.floor(h1(i, j, 62) * 97), x, y - s / 2, s, [shade(SAND[0], 0.62), shade(SAND[0], 0.62)], { stuff: SKIN.STONE, d: 0.008 });
    }
    // Rays of gold about the ring, long and short.
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU;
      const at = part(plane([0, mid, 0.42]), 0, 0, 1, a);
      const [r, h] = k % 2 ? [2.24, 0.06] : [2.5, 0.09];
      K.next();
      fill(K, at, [[1.8, -h], [r - 0.12, -h * 0.7], [r, 0], [r - 0.12, h * 0.7], [1.8, h]], gold(k, 4), { d: 0.02, stuff: SKIN.BRASS });
    }
    K.turn([0, mid, 0.34], 'z', [[1.88, 0.06], [1.86, 0.16, GOLD[2]], [1.76, 0.24, AU], [1.64, 0.2, AU], [1.58, 0.06, GOLD[2]], [1.5, 0, LAPIS[0], ROCK], [0.9, -0.02, LAPIS[1], ROCK], [0, -0.02, LAPIS[1], ROCK]], { sides: 32, stuff: SKIN.BRASS });
    wedjat(G, plane([0, mid + 0.06, 0.33]), 1.16, [LAMP, mix(LAPIS[1], LAPIS[2], 0.6), LAMP, WHITE], { W: K, stuff: SKIN.BARE, d: 0.03, bold: 1.2 });
    // Its frame: gold, blue laid in it on the slant.
    K.of(SKIN.BRASS);
    const bar = (x0, y0, x1, y1, z, up) => {
      K.box(x0, y0, -z, x1, y1, z, shade(AU, 0.94), { skip: y0 <= 0 ? 'n' : '', stuff: SKIN.BRASS });
      const [L, H] = up ? [y1 - y0, x1 - x0] : [x1 - x0, y1 - y0];
      const at = up ? plane([(x0 + x1) / 2, y0, z], UP, X, Z) : plane([x0, (y0 + y1) / 2, z]);
      const n = Math.round(L / 0.62);
      for (let k = 0; k < n; k++) {
        const x = ((k + 0.5) / n) * L;
        const e = x < L / 2 ? 0.1 : -0.1;
        K.next();
        fill(K, at, [[x - 0.13 - e, -H * 0.38], [x + 0.13 - e, -H * 0.38], [x + 0.13 + e, H * 0.38], [x - 0.13 + e, H * 0.38]], k % 3 === 1 ? TURQ[1] : LAPIS[2], { d: 0.012 });
      }
    };
    bar(-w - 0.02, 0.2, w + 0.02, 0.8, 0.52);
    bar(-w - 0.02, tall - 0.7, w + 0.02, tall - 0.1, 0.52);
    for (const e of [-1, 1]) bar(Math.min(e * (w - 0.46), e * (w - 0.02)), 0, Math.max(e * (w - 0.46), e * (w - 0.02)), tall, 0.5, true);
  });
  return pieces(K, G);
}

/* ------------------------------------------------------------ the Sanctum ------------------------------------------------------------ */

/** A lion of gold sitting up, a ruff of lapis on it: 3.7 metres from its paws to its crown. */
function lion(K, G) {
  const c = AU;
  const S = SKIN.BRASS;
  limb(K, [[0, 0.7, -1.7], [0, 1.1, -1.3], [0, 1.6, -0.6], [0, 2.2, -0.1], [0, 2.9, 0.1]], (t, q) => [0.6, 0.86, 0.86, 0.76, 0.56][Math.round(t * 4)] * (1 - Math.abs(Math.sin(q)) * 0.12), (t, q, n) => shade(c, 0.9 + Math.max(0, n[1]) * 0.14), { sides: 11, stuff: S });
  for (const s of [-1, 1]) {
    // Haunch and hind paw, foreleg and forepaw.
    blobby(K, [s * 0.66, 0.72, -1.0], [0.4, 0.72, 0.86], (n) => shade(c, 0.9 + n[1] * 0.1), { sides: 10, rows: 6, from: 0.12, stuff: S });
    limb(K, [[s * 0.8, 0.16, -0.9], [s * 0.82, 0.18, -0.2], [s * 0.82, 0.14, 0.16]], (t) => 0.22 - t * 0.02, c, { sides: 7, stuff: S, capB: c });
    limb(K, [[s * 0.44, 1.9, 0.0], [s * 0.46, 1.2, 0.36], [s * 0.46, 0.5, 0.62], [s * 0.46, 0.16, 0.76]], (t) => [0.4, 0.32, 0.24, 0.26][Math.round(t * 3)], c, { sides: 9, stuff: S });
    blobby(K, [s * 0.46, 0.1, 1.06], [0.3, 0.24, 0.42], c, { sides: 9, rows: 5, from: 0.3, stuff: S });
    for (let k = 0; k < 3; k++) K.line([[s * 0.46 + (k - 1) * 0.15, 0.3, 1.2], [s * 0.46 + (k - 1) * 0.16, 0.16, 1.46], [s * 0.46 + (k - 1) * 0.16, 0.02, 1.48]], 0.014, KOHL, { sides: 3, stuff: SKIN.DARK, ends: false });
  }
  K.line([[0, 0.4, -2.1], [0.5, 0.14, -2.2], [1.05, 0.12, -1.7], [1.16, 0.14, -0.9], [1.12, 0.2, -0.5]], (t) => (t > 0.85 ? 0.15 : 0.08), c, { sides: 6, stuff: S });
  beads(K, (a, v, d) => {
    const q = a * 1.5;
    return [Math.sin(q) * (0.62 + v * 0.2 + d), 2.86 - v * (0.95 - a * a * 0.4), 0.06 + Math.cos(q) * (0.6 + v * 0.16 + d)];
  }, { n: 14 });
  aim(K, G, [0, 2.98, 0.42], { size: 1.24 }, () => lionHead(K, G, {}));
}

/**
 * The dais of the Question: three steps of gold and lapis, and at the back of it a sun disc as wide as a house is tall
 * between outstretched wings, held up by two sitting lions. Faces +z.
 */
export function buildDais() {
  const [K, G] = trio(130);
  K.vary = 0.05;
  const steps = [[8.4, 0, 4.2], [7.2, 0.6, 3], [6, 1.2, 1.8]];
  const back = -4;
  // Lapis and gold by turns, a star of the other in each.
  const tile = (x0, z0, x1, z1, y, i, j) => {
    const blue = (i + j) % 2;
    K.next().face([[x0 + 0.02, y, z0 + 0.02], [x1 - 0.02, y, z0 + 0.02], [x1 - 0.02, y, z1 - 0.02], [x0 + 0.02, y, z1 - 0.02]], UP, blue ? LAPIS[1 + Math.round(h1(i, j, 71))] : shade(GOLD[2], 0.96 + h1(i, j, 72) * 0.12), { stuff: blue ? SKIN.MARBLE : SKIN.BRASS, rims: [1, 1, 1, 1] });
    if (Math.min(x1 - x0, z1 - z0) < 0.8) return;
    const at = plane([(x0 + x1) / 2, y, (z0 + z1) / 2], X, [0, 0, -1], UP);
    fill(K, at, round(0, 0, 0.36, 16).map(([a, b], k) => (k % 2 ? [a * 0.42, b * 0.42] : [a, b])), blue ? AU : LAPIS[2], { star: true, d: 0.008, stuff: blue ? SKIN.BRASS : SKIN.MARBLE });
  };
  steps.forEach(([hw, y, front], s) => {
    const top = y + 0.6;
    const inner = steps[s + 1];
    const nx = Math.round((hw * 2) / 1.2);
    const nz = Math.round((front - back) / 1.2);
    K.next().of(ROCK).face([[-hw, top - 0.004, back], [hw, top - 0.004, back], [hw, top - 0.004, front], [-hw, top - 0.004, front]], UP, SAND[0], { stuff: ROCK });
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const [x0, x1] = [i, i + 1].map((k) => lerp(-hw, hw, k / nx));
      const [z0, z1] = [j, j + 1].map((k) => lerp(back, front, k / nz));
      if (inner && x0 > -inner[0] - 0.1 && x1 < inner[0] + 0.1 && z1 < inner[2] + 0.1) continue;
      if (!inner && z1 < -3.3) continue;
      tile(x0, z0, x1, z1, top, i, j);
    }
    // Its riser: a lip and a foot of gold, and between them petals.
    for (const [o, u, n, half] of [[[0, y, front], X, Z, hw], [[hw, y, (front + back) / 2], [0, 0, -1], X, (front - back) / 2], [[-hw, y, (front + back) / 2], Z, [-1, 0, 0], (front - back) / 2]]) {
      const at = plane(o, u, UP, n);
      const strip = (a, b, d, c, stuff) => K.next().face([at(-half, a, d), at(half, a, d), at(half, b, d), at(-half, b, d)], n, c, { stuff, rims: [1, 0, 1, 0] });
      strip(0, 0.13, 0.05, GOLD[2], SKIN.BRASS);
      K.face([at(-half, 0.13, 0.05), at(half, 0.13, 0.05), at(half, 0.13, 0), at(-half, 0.13, 0)], UP, AU, { stuff: SKIN.BRASS });
      strip(0.12, 0.5, 0, LAPIS[1], ROCK);
      K.face([at(-half, 0.48, 0.07), at(half, 0.48, 0.07), at(half, 0.46, 0), at(-half, 0.46, 0)], [0, -1, 0], GOLD[1], { stuff: SKIN.BRASS });
      strip(0.48, 0.6, 0.07, AU, SKIN.BRASS);
      K.face([at(-half, 0.6, 0.07), at(half, 0.6, 0.07), at(half, 0.6, 0), at(-half, 0.6, 0)], UP, AU, { stuff: SKIN.BRASS });
      const m = Math.round(half / 0.24);
      for (let k = 0; k < m; k++) {
        const x = lerp(-half, half, (k + 0.5) / m);
        const e = (half / m) * 0.84;
        fill(K, at, [[x - e, 0.14], [x + e, 0.14], [x + e * 0.86, 0.32], [x, 0.45], [x - e * 0.86, 0.32]], [CARN[2], TURQ[1], ALAB[1]][k % 3], { d: 0.012 });
      }
    }
  });
  // The horizon the sun stands on, its name alight.
  K.of(ROCK);
  block(K, -3.4, 1.8, -3.4, 3.4, 3.96, -2, sand(1, 1, 10, 0.5), { b: 0.06, stuff: ROCK });
  loft(K, [rect(7.1, 1.7, 3.94, 0, 0, -2.7), rect(7.3, 1.9, 4.06, 0, 0, -2.7), rect(7.3, 1.9, 4.2, 0, 0, -2.7), rect(7, 1.6, 4.32, 0, 0, -2.7)], AU, { stuff: SKIN.BRASS });
  const brow = plane([0, 1.8, -2]);
  for (const y of [0.24, 1.9]) line(K, brow, [[-3.3, y], [3.3, y]], 0.05, AU, { stuff: SKIN.BRASS, d: 0.02 });
  for (let k = 0; k < 7; k++) sign(G, brow, k * 5 + 3, -2.76 + k * 0.92, 0.5, 1.12, [LAMP, SUN], { stuff: SKIN.BARE, d: 0.02 });
  const D = [0, 7.6, -2.6];
  // The disc: a dish of gold, rays of light let into it.
  K.turn(D, 'z', [[2.9, -0.3], [3.28, -0.26, GOLD[2]], [3.5, 0, AU], [3.28, 0.3, AU], [3.0, 0.32, GOLD[4]], [2.96, 0.24, GOLD[2]], [2.36, 0.24, AU], [0, 0.24, GOLD[2]]], { sides: 36, stuff: SKIN.BRASS });
  K.next().of(SKIN.BRASS).face(round(0, 0, 2.9, 24).map(([x, y]) => [x, y + D[1], D[2] - 0.3]), [0, 0, -1], GOLD[1]);
  const on = plane([0, 7.6, -2.6 + 0.24]);
  for (let k = 0; k < 32; k++) {
    const at = part(on, 0, 0, 1, ((k + 0.5) / 32) * TAU);
    fill(G, at, [[2.42, -0.17], [2.42, 0.17], [2.72, 0.12], [2.9, 0], [2.72, -0.12]], k % 2 ? SUN : LAMP, { stuff: SKIN.BARE, d: 0.03 });
  }
  for (let k = 0; k < 24; k++) {
    const [a, b] = [((k + 0.05) / 24) * TAU, ((k + 0.95) / 24) * TAU];
    const P = (r, q) => [Math.cos(q) * r, Math.sin(q) * r];
    [[2.3, 1.72, 0.12], [1.67, 0.98, 0.3], [0.94, 0.2, 0.5]].forEach(([r0, r1, h]) => fill(G, on, [P(r0, a), P(r0, b), P(r1, b), P(r1, a)], heat(h + (k % 2) * 0.05), { stuff: SKIN.BARE, d: 0.02 }));
  }
  wedjat(K, plane([0, 7.72, -2.33]), 1.94, [LAPIS[1], null, LAPIS[2], WHITE], { G: K, d: 0.05, bold: 1.15 });
  spot(G, plane([0, 7.72, -2.33]), 0, 0.04, 0.34, WHITE, { d: 0.11, n: 16, stuff: SKIN.BARE });
  for (const s of [-1, 1]) {
    wing(K, (t, v, d) => {
      const [top, low] = [8.6 + t * 2.4 + Math.sin(t * Math.PI) * 0.34, 5.6 + t * 3.4];
      return [s * (2.9 + t * 4.5), lerp(top, low, v), -2.46 + d];
    }, { n: 17, thick: 0.48, d: 0.03 });
    cobra(K, [s * 1.72, 10.14, -2.6], 1.75, AU, { G, eyes: LAMP });
    aim(K, G, [s * 4.6, 1.8, -0.5], 0, () => lion(K, G));
  }
  return pieces(K, G);
}

/* ------------------------------------------------------------ the Buried Sphinx, above ground ------------------------------------------------------------ */

/** The stone Sphinx the dunes have buried to the shoulders, twelve metres of her still out of the sand. Faces +z, the gate between her paws. */
export function buildBuriedSphinx() {
  const [K, G] = trio(140);
  K.vary = 0.03;
  K.foot = 0.86;
  // Beds of the hill she was cut from: the soft ones scoured back by the sand, the hard ones left proud.
  const bed = (p) => {
    const y = p[1] + (noise3(p[0] * 0.2, 0, p[2] * 0.2, 81) - 0.5) * 1.6;
    const v = ((y / 1.5) % 1 + 1) % 1;
    return v < 0.3 ? -Math.sin((v / 0.3) * Math.PI) : 0.34 * Math.sin(((v - 0.3) / 0.7) * Math.PI);
  };
  const tone = (p, up = 0) => {
    const b = bed(p);
    return mix(mix(SAND[1], SAND[3], clamp(0.52 + b * 0.62 + (noise3(p[0] * 0.6, p[1] * 0.5, p[2] * 0.6, 82) - 0.5) * 0.6, 0, 1)), SAND[4], clamp(up, 0, 1) * 0.5);
  };
  /** A body lying along z, cut through at each of `cuts` [z, half its width, its height, how far to the side], down to the sand. */
  const lying = (cuts, nu, x = 0, scour = 0.26, square = 0.8) => {
    const at = (i, j) => {
      const [z, w, h, o = 0] = cuts[j];
      const q = (i / nu) * Math.PI;
      const c = Math.cos(q);
      const p = [Math.sign(c) * Math.abs(c) ** square * w, Math.sin(q) ** square * h];
      const wear = 1 + (bed([x + o + p[0], p[1], z]) * scour) / Math.max(1, w);
      return [x + o + p[0] * wear, Math.max(-0.1, p[1] * (1 + (wear - 1) * 0.35)), z];
    };
    shell(K, nu, cuts.length - 1, at, null, { side: -1, smooth: 0.5, stuff: ROCK, paint: (i, j, p) => tone(p, Math.sin((i / nu) * Math.PI) - 0.6) });
    return at;
  };
  lying([[-14, 1.2, 0.7], [-13.6, 2.6, 2.2], [-12.4, 3.7, 3.6], [-10.6, 4.2, 4.2], [-8.4, 4, 4.6], [-6.2, 3.7, 4.9], [-4.4, 3.7, 5.3], [-2.8, 3.9, 6], [-1.2, 3.9, 6.3], [0, 3.6, 5.9], [1, 3.1, 5], [1.7, 2.5, 3.9], [2.2, 1.6, 2.4], [2.45, 0.3, 0.3]], 34, 0, 0.42);
  for (const s of [-1, 1]) {
    // Haunch, then the foreleg, cased long ago in small stones, and the toes.
    blobby(K, [s * 3.7, 0.4, -10.4], [1.7, 3.4, 3], null, { sides: 14, rows: 8, from: 0.4, stuff: ROCK, paint: (i, j) => tone([s * 4, j * 0.5, i], j / 14) });
    const side = (q) => s * q;
    lying([[-1.6, 1.3, 2.2, side(-0.9)], [0.2, 1.46, 2.3, side(-0.7)], [2.4, 1.4, 2.1, side(-0.4)], [5, 1.34, 1.94, side(-0.15)], [7.6, 1.36, 1.9, side(0)], [8.9, 1.46, 2.0, side(0.06)], [10, 1.5, 1.86, side(0.08)], [10.5, 1.3, 1.3, side(0.08)]], 14, s * 4.4, 0.12, 0.55);
    for (let r = 0; r < 3; r++) for (const e of [-1, 1]) K.stones(e > 0 ? [s * 4.4 + 1.3, r * 0.46, 8.4] : [s * 4.4 - 1.3, r * 0.46, 2.2], [0, 0, e > 0 ? -6.2 : 6.2], [0, 0.46, 0], (a, b) => sand(a + r, b, 11, 0.62), { row: 0.46, long: 0.84, out: 0.12 - r * 0.03, back: 0.2, seed: r + 3, stuff: ROCK, bare: 0.24 });
    for (let k = 0; k < 4; k++) {
      const x = s * 4.48 + (k - 1.5) * 0.68;
      limb(K, [[x, 1.3, 9.6], [x, 1.24, 10.3], [x, 0.86, 10.95], [x, 0.3, 11.24], [x, -0.1, 11.2]], (t) => [0.3, 0.4, 0.42, 0.34, 0.3][Math.round(t * 4)], null, { sides: 8, stuff: ROCK, paint: (t, q) => mix(SAND[1], SAND[4], clamp(0.7 - t * 0.5 + Math.cos(q) * 0.2, 0, 1)) });
    }
    // The tail laid along her flank.
  }
  K.line([[2.6, 1.2, -13], [4.2, 0.7, -12.4], [5.1, 0.4, -10.6], [5.3, 0.3, -8.6], [5.0, 0.4, -7.2]], (t) => (t > 0.8 ? 0.42 : 0.28), SAND[2], { sides: 8, stuff: ROCK });
  // Her neck and breast, and what is left of a painted collar on it.
  limb(K, [[0, 4.6, -0.5], [0, 5.8, -0.4], [0, 6.8, -0.3], [0, 7.7, -0.3]], (t, q) => [2.3, 1.9, 1.35, 1.2][Math.round(t * 3)] * (Math.abs(Math.sin(q)) > 0.7 ? 1.1 : 0.94), null, { sides: 14, stuff: ROCK, up: Z, paint: (t, q, k, j) => tone([j * 0.3, 4.6 + t * 3, 1]) });
  aim(K, G, [0, 7.36, -0.1], { size: 3.46 }, () => {
    face(K, { skin: SAND[3], stuff: ROCK, eyes: 0x2a1c10, iris: 0x2a1c10, ink: 0x6a4626, lit: EMBER, G, lips: SAND[2], nose: 0.3 });
    // The blow that broke her nose.
    flake(K, (x, y, d) => [x, y, 0.44 - x * x * 3 + d], 0.01, 0.46, [0.07, 0.1], 4, { d: 0.012, tone: SAND[1] });
    nemes(K, {
      tones: [LAPIS[2], SAND[4]], stuff: [ROCK, ROCK], falls: 0.84, out: 0.66, rows: 2, sides: 20, ears: SAND[3], snake: null, plait: 0.44, beard: SAND[2], bare: SAND[2],
      gone: (i, j) => noise3(i * 0.34, j * 0.3, 3, 83) > 0.47,
    });
    cobra(K, [0, 0.98, 0.42], 0.4, mix(GOLD[3], SAND[2], 0.4));
  });
  return pieces(K, G);
}
