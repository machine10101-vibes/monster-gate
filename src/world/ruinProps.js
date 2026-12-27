import { hash3, mix, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { go } from './cutKit.js';
import { ivy, leaf } from './elvenKit.js';

/**
 * What a drowned people left in the jungle: standing and broken pillars, a great arch half fallen, stacked stone faces whose
 * eyes still burn, and the altar with a skull cut in its side. Every stone was cut and laid by itself; roots grip them, moss
 * lies where rain does, and vines hang from whatever still stands.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
const STONES = [0x7c8a7a, 0x8a9884, 0x717e70, 0x929f8c];
const DARK = 0x2c342e;
const MOSSES = [0x4a8a36, 0x5ba03e, 0x3c7a30];
const LEAVES = [0x2f9a46, 0x58c050, 0x1f7a3c];
const ROOT = 0x6a553c;
const S = SKIN.STONE;

const ring = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
const stone = (a, b, c) => STONES[Math.floor(hash3(a, b, c, 780) * STONES.length)];

/** A cushion of moss lying on a ledge at p, rx by rz. */
function moss(K, p, rx, rz, k = 0) {
  const h = 0.05 + hash3(k, 1, 2, 781) * 0.04;
  const c = MOSSES[k % 3];
  K.turn(p, 'y', [[rx, 0], [rx * 0.87, h * 0.5, c], [rx * 0.5, h * 0.87, c], [0, h, c]], { sides: 7, squash: rz / rx, stuff: SKIN.LEAF });
}

/** A stone of eight corners, the lower four first; `skip` as in Joiner.hexa. */
function hewn(K, P, color, skip = '') {
  K.next();
  K.of(S).hexa(P, color, { skip });
  K.of();
}

/** A vine hanging `len` from p down the face that looks along `n`, swaying a little, leaves on it. */
function vine(K, p, n, len, seed, count = 7) {
  const m = Math.max(3, Math.round(len / 0.45));
  const s = [n[2], 0, -n[0]];
  const pts = Array.from({ length: m + 1 }, (_, j) => go(go([p[0], p[1] - (len * j) / m, p[2]], s, Math.sin(j * 1.3 + seed) * 0.07), n, j === 0 ? -0.03 : 0.03));
  ivy(K, pts, n, count, seed, { size: 0.19, r: 0.018 });
}

/** A fern or bush of leaves springing from p. */
function tuft(K, p, size, seed, n = 7) {
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + seed;
    const q = hash3(k, seed, 1, 782);
    leaf(K, p, [Math.cos(a) * (0.55 + q * 0.6), 1 - q * 0.45, Math.sin(a) * (0.55 + q * 0.6)], size * (0.75 + q * 0.5), size * 0.34, LEAVES[k % 3], { face: [Math.cos(a) * 0.4, -1, Math.sin(a) * 0.4].map((v) => -v), curl: 0.3, stuff: SKIN.LEAF });
  }
}

/** A root thrown over the stones along `pts`. */
const root = (K, pts, r = 0.06) => K.line(pts, (t) => r * (1 - t * 0.7), ROOT, { sides: 5, stuff: SKIN.ROUGH, ends: false });

/** A squared slab with its corners knocked off: half-width `w`, from y0 to y1. */
const slab = (K, w, y0, y1, color, seed = 0) => {
  const c = (k) => w * (0.1 + hash3(k, seed, 3, 783) * 0.16);
  const P = [];
  for (let k = 0; k < 4; k++) {
    const [x, z] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][k];
    const cut = c(k);
    const [a, b] = [[x * w, z * (w - cut)], [x * (w - cut), z * w]];
    P.push(...(k % 2 ? [b, a] : [a, b]));
  }
  K.next();
  K.of(S);
  const rims = P.map(() => 1);
  K.face(P.map(([x, z]) => [x, y1, z]), UP, shade(color, 1.05), { rims });
  K.face(P.map(([x, z]) => [x, y0, z]), [0, -1, 0], shade(color, 0.6));
  P.forEach((p, k) => {
    const q = P[(k + 1) % 8];
    K.face([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [p[0] + q[0], 0, p[1] + q[1]], color, { rims: [1, 1, 1, 1] });
  });
  K.of();
};

/** A pillar `h` tall on a square foot: eight-sided drums set not quite true, a band cut round each, glyphs between. */
function pillar(seed, h, broken) {
  const K = new Joiner(seed + 300);
  slab(K, 0.76, 0, 0.36, stone(seed, 0, 1), seed);
  slab(K, 0.63, 0.36, 0.62, stone(seed, 0, 2), seed + 1);
  const top = broken ? h - 0.9 : h - 0.62;
  const n = Math.max(1, Math.round((top - 0.62) / 0.95));
  const step = (top - 0.62) / n;
  let lean = [0, 0];
  for (let k = 0; k < n; k++) {
    const q = (i) => hash3(k, i, seed, 784) - 0.5;
    const [y0, y1] = [0.62 + step * k, 0.62 + step * (k + 1)];
    lean = [q(1) * 0.05, q(2) * 0.05];
    const c = stone(seed, k, 3);
    const spin = 1 / 16 + q(3) * 0.02;
    K.in([lean[0], 0, lean[1]], 0, () => {
      K.turn([0, 0, 0], 'y', [[0.5, y0 + 0.02], [0.53, y0 + 0.05, c], [0.53, y0 + 0.17, shade(c, 1.08)], [0.48, y0 + 0.21, c], [0.47, y1 - 0.05, (j) => shade(c, 0.95 + hash3(j, k, seed, 785) * 0.1)], [0.44, y1 - 0.012, shade(c, 0.8)], [0, y1 - 0.012, shade(c, 0.8)]], { sides: 8, spin, stuff: S, smooth: false });
      // Glyphs cut in alternate flats.
      for (let j = 0; j < 8; j += 2) {
        const a = (spin + (j + 0.5) / 8) * TAU;
        const [m, t] = [(y0 + y1) / 2 + 0.08, 0.47 * Math.cos(Math.PI / 8) + 0.012];
        K.in(ring(a, t, m), Math.PI / 2 - a, () => glyph(K, 0.12, (j / 2 + k * 3 + seed) % 5));
      }
    });
  }
  if (broken) {
    // Sheared across: a stump with a slanting, splintered top, its lost pieces round the foot.
    const c = stone(seed, 9, 3);
    const R = Array.from({ length: 8 }, (_, j) => ring(((j + 0.5) / 8) * TAU, 0.46, top + 0.28 + Math.cos(j * 0.785 + 1) * 0.34 + (hash3(j, 5, seed, 786) - 0.5) * 0.2));
    K.next();
    K.of(S);
    const m = [0.03, top + 0.2, -0.02];
    R.forEach((p, j) => {
      const q = R[(j + 1) % 8];
      K.face([[p[0], top - 0.03, p[2]], [q[0], top - 0.03, q[2]], q, p], [p[0] + q[0], 0, p[2] + q[2]], c, { rims: [0, 0, 1, 0] });
      K.face([p, q, m], [-(p[0] + q[0]) * 0.3, 1, -(p[2] + q[2]) * 0.3], shade(c, j % 2 ? 1.12 : 1.02), { rims: [1, 0, 0] });
    });
    K.of();
    for (const [x, z, r] of [[0.62, 0.52, 0.2], [-0.72, 0.34, 0.16], [0.2, -0.8, 0.14]]) K.chunk([x, r * 0.5, z], [r * 1.2, r, r], stone(x * 9, z * 9, 1), { n: 9, seed: seed + r * 50, stuff: S });
    tuft(K, [0.1, top + 0.24, 0], 0.4, seed, 6);
  } else {
    slab(K, 0.6, top, top + 0.2, stone(seed, 1, 4), seed + 3);
    slab(K, 0.76, top + 0.2, top + 0.46, stone(seed, 2, 4), seed + 4);
    slab(K, 0.5, top + 0.46, top + 0.6, stone(seed, 3, 4), seed + 5);
    moss(K, [0.56, top + 0.45, 0.3], 0.24, 0.3, seed);
    moss(K, [-0.2, top + 0.59, -0.1], 0.32, 0.3, seed + 1);
    tuft(K, [-0.42, top + 0.44, -0.42], 0.42, seed + 2, 6);
  }
  for (let k = 0; k < 4; k++) { const a = k * 1.7 + seed; moss(K, ring(a, 0.7, 0.35), 0.17 + (k % 2) * 0.08, 0.14, k + seed); }
  // Vines down the shaft and a root over the foot.
  const far = broken ? 1 : 3;
  for (let k = 0; k < far; k++) {
    const a = Math.PI / 4 * (2 * k + 1 + (seed % 2));
    const n3 = [Math.cos(a), 0, Math.sin(a)];
    vine(K, [n3[0] * (broken ? 0.5 : 0.7), broken ? top : top + 0.42, n3[2] * (broken ? 0.5 : 0.7)], n3, broken ? 1.1 : 0.9 + hash3(k, seed, 7, 787) * 1.3, seed + k, broken ? 6 : 8);
  }
  root(K, [ring(seed, 0.95, 0.02), ring(seed + 0.15, 0.8, 0.3), ring(seed + 0.3, 0.66, 0.56), ring(seed + 0.8, 0.53, 0.98), ring(seed + 1.5, 0.52, 1.5)], 0.075);
  root(K, [ring(seed + 0.2, 0.8, 0.34), ring(seed - 0.4, 0.8, 0.34), ring(seed - 0.7, 0.93, 0.03)], 0.05);
  return pieces(K);
}

/** A sign cut in the stone at z = 0, `s` its half-size: a spiral of squares, a sun, an eye, steps, a hand. */
function glyph(K, s, kind) {
  K.next();
  K.of(SKIN.DARK, UP);
  const bar = (x0, y0, x1, y1) => K.face([[x0 * s, y0 * s, 0], [x1 * s, y0 * s, 0], [x1 * s, y1 * s, 0], [x0 * s, y1 * s, 0]], [0, 0, 1], DARK);
  if (kind === 0) { bar(-1, 0.75, 1, 1); bar(0.75, -1, 1, 0.75); bar(-0.7, -1, 0.75, -0.75); bar(-0.7, -0.75, -0.45, 0.35); bar(-0.45, 0.1, 0.35, 0.35); }
  else if (kind === 1) { bar(-0.35, -0.35, 0.35, 0.35); bar(-0.12, 0.55, 0.12, 1); bar(-0.12, -1, 0.12, -0.55); bar(0.55, -0.12, 1, 0.12); bar(-1, -0.12, -0.55, 0.12); }
  else if (kind === 2) { bar(-1, 0.4, 1, 0.65); bar(-1, -0.65, 1, -0.4); bar(-0.25, -0.4, 0.25, 0.4); bar(-0.6, -1.1, -0.4, -0.65); bar(0.4, -1.1, 0.6, -0.65); }
  else if (kind === 3) { bar(-1, -1, -0.4, -0.7); bar(-0.65, -0.7, 0.05, -0.2); bar(-0.2, -0.2, 0.5, 0.3); bar(0.25, 0.3, 1, 0.85); }
  else { bar(-0.5, -1, 0.5, 0); for (const x of [-0.5, -0.15, 0.2]) bar(x, 0.1, x + 0.25, 0.95); bar(0.6, -0.5, 0.85, 0.2); }
  K.of();
}

export function buildRuinPillars() {
  return [pillar(1, 4, false), pillar(2, 5, false), pillar(3, 2.5, true)];
}

/** The great arch: one pier whole, one broken short; the ring still springs from the first and hangs past its keystone. */
export function buildRuinArch() {
  const seed = 5;
  const K = new Joiner(seed + 300);
  const [Y, r0, r1, Z] = [3.5, 1.5, 2.63, 0.62];
  const pier = (s, top) => {
    const [a, b] = s < 0 ? [-3.25, -1.5] : [1.5, 3.25];
    const o = { row: 0.42, long: 0.74, out: 0.035, mortar: 0x3c453b, stuff: S };
    K.masonry(a - 0.09, 0, -Z - 0.12, b + 0.09, 0.44, Z + 0.12, STONES, { ...o, row: 0.44, seed: seed + s, top: STONES[1] });
    K.masonry(a, 0.44, -Z, b, top, Z, STONES, { ...o, seed: seed + 5 + s, top: STONES[2] });
  };
  pier(-1, 3.26);
  pier(1, 2.7);
  // The imposts, and what is left of the broken pier's last courses.
  const block = (x0, y0, x1, y1, z, c) => K.box(x0, y0, -z, x1, y1, z, c, { stuff: S });
  block(-3.34, 3.26, -1.4, 3.5, 0.72, STONES[3]);
  K.box(1.52, 2.7, -0.6, 2.3, 3.12, 0.2, STONES[0], { stuff: S });
  K.box(2.32, 2.7, -0.58, 3.22, 3.1, 0.6, STONES[1], { stuff: S });
  K.box(2.1, 3.1, -0.5, 2.9, 3.44, 0.42, STONES[2], { stuff: S });
  // The ring: wedges of 14 degrees, two deep, from the left spring over the top and a little way down again.
  const wedge = (d0, d1, z0, z1, ra, rb, c, slip = [0, 0, 0]) => {
    const p = (d, r, z) => [Math.cos((d * Math.PI) / 180) * r + slip[0], Y + Math.sin((d * Math.PI) / 180) * r + slip[1], z + slip[2]];
    hewn(K, [p(d1, ra, z0), p(d0, ra, z0), p(d0, ra, z1), p(d1, ra, z1), p(d1, rb, z0), p(d0, rb, z0), p(d0, rb, z1), p(d1, rb, z1)], c);
  };
  const n = 9;
  for (let k = 0; k < n; k++) {
    const [d1, d0] = [180 - k * 14 - 0.3, 180 - (k + 1) * 14 + 0.3];
    const q = (i) => hash3(k, i, seed, 788) - 0.5;
    const key = k === 6;
    const c = stone(k, 1, seed);
    const slip = [0, k > 5 ? -0.03 * (k - 5) : 0, q(1) * 0.05];
    wedge(d0, d1, key ? -0.72 : -0.56, key ? 0.72 : 0.56, key ? 1.38 : r0 + q(2) * 0.05, key ? 2.78 : r1 - 0.36, key ? STONES[3] : c, slip);
    if (!key && k < 8) wedge(d0 + 0.4, d1 - 0.4, -0.64 - q(3) * 0.03, 0.64 + q(3) * 0.03, r1 - 0.35, r1 + q(4) * 0.08, shade(stone(k, 2, seed), 1.06), slip);
    if (!key) for (const z of [-1, 1]) {
      const d = ((d0 + d1) / 2) * (Math.PI / 180);
      const r = 1.87;
      K.in([Math.cos(d) * r + slip[0], Y + Math.sin(d) * r + slip[1], z * 0.572 + slip[2]], z > 0 ? 0 : Math.PI, () => glyph(K, 0.17, (k * 2 + (z > 0 ? 0 : 1)) % 5));
    }
  }
  // The face over the way through.
  for (const z of [-1, 1]) K.in([Math.cos((89 * Math.PI) / 180) * 2.1, Y + 2.06, z * 0.72], z > 0 ? 0 : Math.PI, () => {
    for (const s of [-1, 1]) {
      K.bar([s * 0.03, 0.16, 0.01], [s * 0.25, 0.24, 0.01], 0.08, 0.1, STONES[1], { stuff: S, up: UP });
      K.box(s * 0.06, 0.02, 0, s * 0.2, 0.13, 0.012, DARK, { stuff: SKIN.DARK });
    }
    K.bar([0, 0.16, 0.02], [0, -0.16, 0.05], 0.1, 0.1, STONES[3], { stuff: S, up: [0, 0, 1], to: [1.6, 1.4] });
    K.box(-0.18, -0.36, 0, 0.18, -0.22, 0.012, DARK, { stuff: SKIN.DARK });
    for (let k = 0; k < 4; k++) K.box(-0.16 + k * 0.085, -0.31, 0.01, -0.1 + k * 0.085, -0.22, 0.03, 0xcfd2be, { stuff: SKIN.BONE });
  });
  // The springer left on the broken side, and the stones that fell.
  wedge(2, 20, -0.5, 0.44, r0 + 0.1, r1 - 0.2, STONES[0], [0.05, -0.04, 0]);
  for (const [x, z, a, s] of [[0.72, 0.42, 0.5, 0.34], [-0.42, -0.5, 1.9, 0.28], [1.18, -0.34, 2.6, 0.24], [3.42, 0.62, 0.2, 0.22], [-0.95, 0.62, 1.2, 0.2]]) K.in([x, 0, z], { yaw: a, pitch: 0.12, roll: 0.16 }, () => {
    hewn(K, [[-s * 1.1, -0.05, -s * 0.7], [s * 1.1, -0.05, -s * 0.7], [s * 1.1, -0.05, s * 0.7], [-s * 1.1, -0.05, s * 0.7], [-s * 0.8, s * 1.05, -s * 0.7], [s * 0.8, s * 1.05, -s * 0.7], [s * 0.8, s * 1.05, s * 0.7], [-s * 0.8, s * 1.05, s * 0.7]], stone(x * 7, z * 7, 2));
    moss(K, [0, s * 1.02, 0], s * 0.6, s * 0.5, Math.round(x * 5) + 9);
  });
  // Moss, bushes and vines over all of it.
  const on = (d, r) => [Math.cos((d * Math.PI) / 180) * r, Y + Math.sin((d * Math.PI) / 180) * r, 0];
  for (const [d, z] of [[128, 0.2], [112, -0.25], [97, 0.3], [84, -0.1], [72, 0.2]]) { const p = on(d, d < 98 && d > 80 ? 2.74 : 2.58); moss(K, [p[0], p[1], z], 0.36, 0.3, d); }
  for (const [d, z, s] of [[140, 0.15, 0.62], [118, -0.1, 0.85], [100, 0.2, 0.72], [80, -0.15, 0.8], [66, 0.1, 0.6]]) { const p = on(d, 2.6); tuft(K, [p[0], p[1] - 0.02, z], s, d, 9); }
  tuft(K, [2.6, 3.42, 0], 0.6, 3, 8);
  tuft(K, [3.0, 3.08, 0.4], 0.45, 8, 6);
  tuft(K, [-3.1, 0.42, 0.68], 0.4, 4, 5);
  moss(K, [-2.4, 0.43, 0.68], 0.42, 0.1, 2);
  moss(K, [2.8, 3.09, 0.3], 0.3, 0.26, 1);
  for (const s of [-1, 1]) {
    for (const [d, r, len] of [[150, 2.55, 2.1], [132, 1.62, 1.5], [116, 2.4, 1.2], [92, 1.42, 1.7], [70, 2.3, 1.9], [62, 1.55, 1.4]]) { const p = on(d, r); vine(K, [p[0], p[1], s * 0.62], [0, 0, s], len * (s > 0 ? 1 : 0.8), d + s, 9); }
    vine(K, [-2.9, 3.26, s * 0.74], [0, 0, s], 1.7, s + 9, 8);
    vine(K, [2.9, 2.75, s * 0.68], [0, 0, s], 1.6, s + 19, 8);
    root(K, [[-3.5, 0.02, s * 0.5], [-3.36, 0.5, s * 0.66], [-2.9, 0.9, s * 0.68], [-2.5, 1.7, s * 0.68], [-2.6, 2.6, s * 0.67], [-2.2, 3.3, s * 0.76]], 0.09);
  }
  root(K, [[1.2, 0.02, 0.8], [1.5, 0.46, 0.76], [2.0, 0.9, 0.68], [2.3, 1.7, 0.68], [2.2, 2.5, 0.67], [2.4, 3.12, 0.4]], 0.09);
  return [pieces(K)];
}

/** One stone face, its foot at y, `h` tall, looking along +z from z = 0.42: `kind` 0 bares its teeth, 1 puts its tongue out. */
function face(K, G, y, h, kind, seed) {
  const c = stone(seed, 1, 5);
  const [w, z0, z1] = [0.5, -0.31, 0.4];
  const Y = (t) => y + h * t;
  hewn(K, [[-w * 0.94, y, z0], [w * 0.94, y, z0], [w * 0.94, y, z1 - 0.02], [-w * 0.94, y, z1 - 0.02], [-w, Y(1), z0], [w, Y(1), z0], [w, Y(1), z1], [-w, Y(1), z1]], c);
  // Ears with a ring through each.
  for (const s of [-1, 1]) {
    K.box(s * w * 0.95, Y(0.36), -0.12, s * (w + 0.1), Y(0.86), 0.14, shade(c, 1.06), { stuff: S });
    K.turn([s * (w + 0.1), Y(0.48), 0.01], [s, 0, 0], [[0.1, -0.02], [0.09, 0.03, 0x6a8a7a], [0.045, 0.03, 0x6a8a7a], [0.04, 0, DARK]], { sides: 7, stuff: S, smooth: false });
  }
  // The brow, one heavy bar broken over the nose.
  for (const s of [-1, 1]) K.bar([s * 0.02, Y(0.72), z1 + 0.04], [s * 0.5, Y(0.82), z1 + 0.01], 0.14, 0.17, 0x6f8c7c, { up: UP, stuff: S, to: [0.9, 0.7] });
  K.box(-w * 0.9, Y(0.9), z1, w * 0.9, Y(0.99), z1 + 0.05, shade(c, 1.1), { stuff: S, skip: 'n' });
  for (let k = 0; k < 5; k++) K.box(-0.4 + k * 0.17, Y(0.915), z1 + 0.05, -0.32 + k * 0.17, Y(0.975), z1 + 0.066, [0x3aa090, 0xd89a40][k % 2], { stuff: S, skip: 'n' });
  for (const s of [-1, 1]) {
    // The eye: a dark pit, a light set deep in it, a lid.
    K.turn([s * 0.2, Y(0.57), z1 - 0.01], 'z', [[0.17, 0], [0.155, 0.045, shade(c, 1.14)], [0.12, 0.045, shade(c, 1.14)], [0.1, 0.004, DARK, SKIN.DARK], [0, 0.004, DARK, SKIN.DARK]], { sides: 8, stuff: S, smooth: false, squash: 0.86, spin: 1 / 16 });
    G.turn([s * 0.2, Y(0.57), z1 + 0.002], 'z', [[0.075, 0], [0.055, 0.03, 0xff9a1e], [0, 0.034, 0xffd060]], { sides: 6, smooth: false });
    K.line([[s * 0.09, Y(0.42), z1 + 0.012], [s * 0.3, Y(0.36), z1 + 0.012], [s * 0.42, Y(0.24), z1 + 0.008]], 0.028, shade(c, 1.1), { sides: 4, stuff: S });
  }
  // Nose and mouth.
  hewn(K, [[-0.12, Y(0.34), z1 - 0.02], [0.12, Y(0.34), z1 - 0.02], [0.1, Y(0.35), z1 + 0.15], [-0.1, Y(0.35), z1 + 0.15], [-0.05, Y(0.7), z1 - 0.02], [0.05, Y(0.7), z1 - 0.02], [0.045, Y(0.68), z1 + 0.07], [-0.045, Y(0.68), z1 + 0.07]], shade(c, 1.12));
  const m = 0.34;
  const L = [[-m, 0.18], [-m * 0.8, 0.29], [m * 0.8, 0.29], [m, 0.18], [m * 0.8, 0.05], [-m * 0.8, 0.05]];
  K.next();
  K.of(SKIN.DARK).face(L.map(([x, t]) => [x, Y(t), z1 + 0.004]), [0, 0, 1], 0x1a1f1b);
  K.of(S);
  L.forEach((p, k) => {
    const q = L[(k + 1) % 6];
    const o = (v, e) => [v[0] * (1 + e * 0.16), Y(0.17 + (v[1] - 0.17) * (1 + e * 0.46)), z1 + (e ? 0 : 0.045)];
    K.face([o(p, 0), o(q, 0), o(q, 1), o(p, 1)], [(p[0] + q[0]) * 0.4, ((p[1] + q[1]) / 2 - 0.17) * 3, 0.6], shade(c, 1.1), { rims: [1, 0, 0, 0] });
    K.face([o(p, 0), o(q, 0), [q[0], Y(q[1]), z1], [p[0], Y(p[1]), z1]], [-(p[0] + q[0]), -((p[1] + q[1]) / 2 - 0.17) * 3, 0], shade(c, 0.6));
  });
  K.of();
  if (kind === 0) for (let k = 0; k < 6; k++) for (const up of [0, 1]) {
    const x = -0.225 + k * 0.09;
    const fang = k === 0 || k === 5;
    K.bar([x, Y(up ? 0.285 : 0.055), z1 + 0.024], [x, Y(up ? (fang ? 0.15 : 0.21) : 0.12), z1 + 0.024], 0.07, 0.03, 0xdedac6, { up: [0, 0, 1], stuff: SKIN.BONE, to: [fang ? 0.3 : 0.75, 1], skip: 'n' });
  } else {
    K.bar([0, Y(0.24), z1 + 0.02], [0, Y(-0.03), z1 + 0.075], 0.2, 0.05, 0xc8504a, { up: [0, 0, 1], stuff: S, to: [0.75, 1] });
    for (const x of [-0.24, -0.16, 0.16, 0.24]) K.bar([x, Y(0.285), z1 + 0.024], [x, Y(0.2), z1 + 0.024], 0.065, 0.03, 0xdedac6, { up: [0, 0, 1], stuff: SKIN.BONE, to: [0.6, 1], skip: 'n' });
  }
}

/** Stone faces stacked on a stepped foot; the tall one wears a crown of painted feathers, the short one horns. */
function idol(seed, tiers, kind) {
  const K = new Joiner(seed + 320);
  const G = new Joiner(seed + 820);
  G.foot = 1;
  G.vary = 0;
  K.box(-0.67, 0, -0.52, 0.67, 0.23, 0.54, stone(seed, 0, 7), { stuff: S, skip: 'b' });
  K.box(-0.57, 0.23, -0.4, 0.57, 0.37, 0.47, stone(seed, 1, 7), { stuff: S, skip: 'b' });
  let y = 0.37;
  for (let t = 0; t < tiers; t++) {
    const h = t === tiers - 1 ? 0.98 : 0.86;
    K.in([0, 0, 0], (hash3(t, seed, 3, 789) - 0.5) * 0.05, () => G.in([0, 0, 0], (hash3(t, seed, 3, 789) - 0.5) * 0.05, () => face(K, G, y, h, (t + kind) % 2, seed * 7 + t)));
    y += h;
    K.box(-0.44, y, -0.27, 0.44, y + 0.07, 0.36, shade(stone(seed, t, 8), 0.86), { stuff: S });
    y += 0.07;
  }
  if (kind === 0) {
    for (let k = -2; k <= 2; k++) {
      const h = 0.46 - Math.abs(k) * 0.09;
      const x = k * 0.17;
      const c = mix(0x3aa090, 0xe0584a, (k + 2) / 4);
      const P = [[-0.085, 0], [0.085, 0], [0.1, h * 0.62], [0, h], [-0.1, h * 0.62]].map(([a, b]) => [x + a + (k * 0.12 * b), y - 0.02 + b]);
      K.next();
      K.of(S);
      for (const s of [-1, 1]) K.face(P.map(([a, b]) => [a, b, 0.04 + s * 0.1]), [0, 0, s], c, { rims: [0, 1, 1, 1, 1] });
      P.forEach((p, i) => { const q = P[(i + 1) % 5]; if (i) K.face([[p[0], p[1], 0.14], [q[0], q[1], 0.14], [q[0], q[1], -0.06], [p[0], p[1], -0.06]], [(p[0] + q[0]) / 2 - x, (p[1] + q[1]) / 2 - y - h * 0.4, 0], shade(c, 0.8)); });
      K.box(x - 0.012, y, 0.14, x + 0.012, y + h * 0.7, 0.15, shade(c, 0.6), { stuff: S, skip: 'n' });
      K.of();
    }
  } else {
    slab(K, 0.33, y, y + 0.17, stone(seed, 5, 8), seed);
    for (const s of [-1, 1]) K.line([[s * 0.3, y + 0.04, 0.04], [s * 0.5, y + 0.09, 0.05], [s * 0.63, y + 0.24, 0.06], [s * 0.6, y + 0.46, 0.1]], (t) => 0.09 * (1 - t * 0.85), 0xd8d0b0, { sides: 6, stuff: SKIN.BONE });
    tuft(K, [0, y + 0.16, -0.05], 0.3, seed, 6);
  }
  moss(K, [0.42, 0.23, 0.48], 0.2, 0.07, 1);
  moss(K, [-0.6, 0.22, -0.2], 0.07, 0.24, 2);
  moss(K, [-0.36, 0.37, 0.4], 0.16, 0.07, 3);
  moss(K, [-0.3, y - 0.01, -0.16], 0.16, 0.12, 4);
  vine(K, [0.55, y - 0.3, -0.08], [1, 0, 0], tiers * 0.62, seed, 7);
  vine(K, [-0.2, y, -0.33], [0, 0, -1], tiers * 0.75, seed + 4, 8);
  root(K, [[-0.76, 0.02, 0.3], [-0.68, 0.26, 0.24], [-0.58, 0.42, 0.1], [-0.53, 0.8, -0.08], [-0.54, 1.3, -0.2]], 0.06);
  tuft(K, [0.62, 0.02, 0.5], 0.26, seed + 1, 5);
  return pieces(K, G);
}

export function buildIdols() {
  return [idol(1, 3, 0), idol(2, 2, 1)];
}

/** The altar: broad steps, a block of laid stone with a skull cut in its face, four horned posts, a bowl of embers. */
export function buildAltar() {
  const seed = 6;
  const K = new Joiner(seed + 300);
  const G = new Joiner(seed + 800);
  G.foot = 1;
  G.vary = 0;
  const o = { mortar: 0x3c453b, stuff: S, out: 0.03 };
  const tier = (h, y0, y1, long, k, top = STONES[k % 4]) => K.masonry(-h, y0, -h, h, y1, h, STONES, { ...o, row: y1 - y0 > 0.5 ? 0.3 : y1 - y0, long, seed: seed + k, top });
  tier(2.5, 0, 0.2, 0.95, 1);
  tier(2.2, 0.2, 0.5, 0.85, 2);
  tier(1.78, 0.5, 1.4, 0.72, 3);
  K.box(-1.84, 1.4, -1.84, 1.84, 1.52, 1.84, STONES[3], { stuff: S });
  // The table: slabs laid round a great carved disc.
  for (let k = 0; k < 4; k++) K.in([0, 0, 0], (k * Math.PI) / 2, () => K.box(-1.5, 1.52, 0.77, 0.74, 1.6, 1.5, stone(k, 4, seed), { stuff: S, skip: 'b' }));
  K.box(-0.78, 1.52, -0.78, 0.78, 1.585, 0.78, STONES[2], { stuff: S, skip: 'b' });
  K.turn([0, 1.585, 0], 'y', [[0.72, 0], [0.7, 0.05, STONES[3]], [0.58, 0.05, STONES[1]], [0.57, 0.02, DARK, SKIN.DARK], [0.51, 0.02, DARK, SKIN.DARK], [0.5, 0.05, STONES[1]], [0.3, 0.06, STONES[0]]], { sides: 16, stuff: S, smooth: false });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; K.in(ring(a, 0.64, 1.642), { yaw: Math.PI / 2 - a, pitch: -Math.PI / 2 }, () => glyph(K, 0.045, k % 5)); }
  // The bowl of embers.
  K.turn([0, 1.62, 0], 'y', [[0.16, 0], [0.15, 0.04, 0x4a4036], [0.27, 0.17, 0x54483c], [0.285, 0.21, 0x6a5a48], [0.24, 0.21, 0x6a5a48], [0.2, 0.13, 0x1c1714]], { sides: 10, stuff: S, smooth: false });
  K.disc([0, 1.752, 0], 'y', 0.21, 0x241a14, { sides: 10, stuff: SKIN.DARK });
  for (let k = 0; k < 6; k++) K.chunk(ring(k * 1.05, 0.12, 1.775), [0.07, 0.045, 0.05], 0x2a211c, { n: 6, seed: k, stuff: SKIN.DARK });
  for (let k = 0; k < 4; k++) G.turn(ring(k * 1.571 + 0.4, 0.07, 1.775), 'y', [[0.05, 0], [0.04, 0.05, 0xff7a1e], [0, 0.07, 0xffb02a]], { sides: 5, smooth: false });
  G.turn([0, 1.79, 0], 'y', [[0.05, 0], [0.055, 0.06, 0xff9a22], [0, 0.18, 0xffd060]], { sides: 5, smooth: false });
  // Posts at the corners, each a pair of horns.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.in([sx * 1.4, 0, sz * 1.4], 0, () => {
    hewn(K, [[-0.22, 1.52, -0.22], [0.22, 1.52, -0.22], [0.22, 1.52, 0.22], [-0.22, 1.52, 0.22], [-0.16, 2.06, -0.16], [0.16, 2.06, -0.16], [0.16, 2.06, 0.16], [-0.16, 2.06, 0.16]], stone(sx + 2, sz + 2, 3), 'n');
    slab(K, 0.27, 2.06, 2.18, stone(sx + 2, sz + 2, 4), sx * 2 + sz + 4);
    for (const s of [-1, 1]) K.bar([s * 0.14, 2.16, 0], [s * 0.21, 2.34, 0], 0.13, 0.2, stone(s + 2, 1, 5), { up: [0, 0, 1], to: [0.35, 0.6], stuff: S });
    for (const [a, d] of [[0, 1], [Math.PI, 1], [Math.PI / 2, 1], [-Math.PI / 2, 1]]) K.in([Math.sin(a) * 0.196 * d, 1.79, Math.cos(a) * 0.196 * d], { yaw: a, pitch: -0.11 }, () => glyph(K, 0.09, (sx + sz * 2 + Math.round(a) + 8) % 5));
  });
  // Steps up to it from the front.
  K.box(-0.55, 0, 2.5, 0.55, 0.1, 2.85, STONES[1], { stuff: S, skip: 'b' });
  K.box(-0.55, 0.2, 2.2, 0.55, 0.34, 2.45, STONES[3], { stuff: S, skip: 'b' });
  K.box(-0.55, 0.1, 2.5, 0.55, 0.2, 2.68, STONES[0], { stuff: S, skip: 'b' });
  // The skull, standing out of its panel.
  K.box(-0.72, 0.52, 1.78, 0.72, 1.38, 1.83, STONES[2], { stuff: S, skip: 'n' });
  K.in([0, 0.56, 1.83], 0, () => {
    const B = 0xdfe2cc;
    const H = [[-0.22, 0.26], [-0.36, 0.38], [-0.4, 0.56], [-0.3, 0.72], [-0.12, 0.79], [0.12, 0.79], [0.3, 0.72], [0.4, 0.56], [0.36, 0.38], [0.22, 0.26]];
    K.next();
    K.of(SKIN.BONE, UP);
    const m = [0, 0.52, 0.17];
    H.forEach((p, k) => {
      const q = H[(k + 1) % 10];
      const mid = (v) => [v[0] * 0.72, 0.52 + (v[1] - 0.52) * 0.72, 0.13];
      K.face([[p[0], p[1], 0], [q[0], q[1], 0], mid(q), mid(p)], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.52, 0.2], shade(B, 0.92));
      K.face([mid(p), mid(q), m], [0, 0, 1], B);
    });
    K.box(-0.23, 0.14, 0, 0.23, 0.32, 0.12, shade(B, 0.96), { stuff: SKIN.BONE, skip: 'n' });
    K.box(-0.2, 0, 0, 0.2, 0.09, 0.1, shade(B, 0.9), { stuff: SKIN.BONE, skip: 'n' });
    for (const s of [-1, 1]) {
      K.turn([s * 0.165, 0.5, 0.135], [s * 0.3, 0, 1], [[0.12, 0], [0.1, 0.035, B, SKIN.BONE], [0.085, 0.01, DARK, SKIN.DARK], [0, 0.01, 0x141814, SKIN.DARK]], { sides: 8, smooth: false });
      K.bar([s * 0.02, 0.6, 0.15], [s * 0.3, 0.66, 0.1], 0.06, 0.07, shade(B, 1.06), { stuff: SKIN.BONE, up: UP });
    }
    K.of(SKIN.DARK).face([[-0.05, 0.32, 0.168], [0.05, 0.32, 0.168], [0, 0.44, 0.178]], [0, 0, 1], 0x141814);
    for (let k = 0; k < 5; k++) K.box(-0.18 + k * 0.076, 0.085, 0.09, -0.125 + k * 0.076, 0.16, 0.125, shade(B, 1.08), { stuff: SKIN.BONE, skip: 'n' });
    K.of();
  });
  for (const s of [-1, 1]) for (const x of [1.02, 1.42]) K.in([s * x, 0.95, 1.823], 0, () => glyph(K, 0.14, Math.round(x * 5 + s + 1) % 5));
  // Green growing back over it.
  for (const [x, y, z, a, b] of [[-1.9, 0.5, 1.95, 0.3, 0.16], [1.2, 0.5, 2.0, 0.42, 0.14], [2.35, 0.2, -0.6, 0.12, 0.5], [-2.3, 0.2, 0.9, 0.14, 0.4], [1.62, 1.52, -0.5, 0.18, 0.4], [-0.9, 1.6, -1.2, 0.36, 0.22], [-2.0, 0.5, -1.2, 0.16, 0.4], [0.3, 0.5, -2.0, 0.5, 0.14], [1.05, 1.6, 1.1, 0.26, 0.2]]) moss(K, [x, y - 0.01, z], a, b, Math.round((x + z) * 7) + 40);
  vine(K, [1.86, 1.5, 0.5], [1, 0, 0], 1.1, 3, 8);
  vine(K, [1.86, 1.5, -0.9], [1, 0, 0], 0.8, 5, 6);
  vine(K, [-1.86, 1.5, -0.2], [-1, 0, 0], 1.2, 7, 8);
  vine(K, [-0.7, 1.5, -1.86], [0, 0, -1], 1.0, 9, 8);
  vine(K, [1.62, 1.5, 1.86], [0, 0, 1], 0.9, 11, 6);
  tuft(K, [-2.36, 0.18, 2.3], 0.42, 2, 7);
  tuft(K, [2.3, 0.18, 2.1], 0.36, 5, 6);
  tuft(K, [-1.4, 0.48, -2.0], 0.4, 7, 6);
  root(K, [[-2.62, 0.02, -1.6], [-2.4, 0.24, -1.5], [-2.0, 0.54, -1.4], [-1.86, 1.0, -1.1], [-1.86, 1.54, -0.8], [-1.3, 1.63, -0.5]], 0.09);
  root(K, [[-1.86, 1.2, -0.96], [-1.88, 0.9, -0.5], [-2.0, 0.53, -0.3], [-2.4, 0.22, -0.2]], 0.05);
  return [pieces(K, G)];
}
