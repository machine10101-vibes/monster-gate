import { hash3, mix, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { go, lerp3, sub, unit } from './cutKit.js';
import { ROPE_C, flame, skull } from './furnish.js';

/**
 * What the two hosts left on the field between the keeps, and set up along the road to it: great swords standing in the
 * ash, split shields, standards, heaped harness, engines of war, stakes, braziers and obelisks. The holy host builds in
 * ivory, gold and steel with blue light in its runes; the demons in black iron and blood red, with embers in theirs.
 */

const TAU = Math.PI * 2;
const HOLY = { metal: 0xc6ccd6, dark: 0x8e95a2, trim: 0xe0b24a, wood: 0xa98455, cloth: 0xeeeade, edge: 0xe0b24a, glow: 0x4a90e8, hot: 0xbfe4ff, stone: 0xe2ddd0, grip: 0x3c5a8c, bone: 0xe4ddca };
const DEMON = { metal: 0x474854, dark: 0x2a2a33, trim: 0x8e1e1c, wood: 0x43322a, cloth: 0x85141a, edge: 0x2a0a0c, glow: 0xff5a14, hot: 0xffc45a, stone: 0x2f2f39, grip: 0x2a1a1c, bone: 0xbfb296 };
const ASHES = [0x53555e, 0x5d5f68, 0x4a4c54, 0x666870];
const side = (holy) => (holy ? HOLY : DEMON);

const start = (seed) => {
  const K = new Joiner(seed * 11 + 3);
  const G = new Joiner(seed * 11 + 4);
  G.foot = 1;
  G.vary = 0;
  return [K, G];
};

/** Ash the wind laid against whatever stands in it, with a clod or two. */
function ash(K, r, h, seed, x = 0, z = 0) {
  K.of(SKIN.EARTH);
  K.mound(x, z, r, h, ASHES, { seed, rings: 2, sides: 11 });
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + seed;
    K.chunk([x + Math.cos(a) * r * 0.78, 0.02, z + Math.sin(a) * r * 0.78], [r * 0.12, r * 0.08, r * 0.1], ASHES[k], { n: 6, seed: seed + k });
  }
  K.of();
}

/** A long lozenge of light lying on a surface: from a to b, `w` wide at its middle; `at` lays it there, `both` shows it behind too. */
function ray(G, a, b, w, color, at, { n = 4, both = false, blunt = 0.12, flat = false } = {}) {
  const d = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(d[0], d[1]);
  const s = [-d[1] / l, d[0] / l];
  const p = (t, e, f) => {
    const q = flat ? 1 : Math.max(blunt, 1 - Math.abs(t * 2 - 1));
    return at(a[0] + d[0] * t + s[0] * e * w * 0.5 * q, a[1] + d[1] * t + s[1] * e * w * 0.5 * q, f);
  };
  for (const f of both ? [1, -1] : [1]) for (let k = 0; k < n; k++) {
    const [t, u] = [k / n, (k + 1) / n];
    G.face([p(t, -1, f), p(t, 1, f), p(u, 1, f), p(u, -1, f)], [0, 0, f], color);
  }
}

/** The holy star or the demon's horned eye, `s` metres tall about (x, y), in light. */
function emblem(G, holy, x, y, s, at, both = false) {
  const c = side(holy);
  const o = { both };
  if (holy) {
    ray(G, [x, y - s * 0.62], [x, y + s * 0.42], s * 0.16, c.glow, at, { ...o, n: 6 });
    ray(G, [x - s * 0.34, y + s * 0.06], [x + s * 0.34, y + s * 0.06], s * 0.15, c.glow, at, { ...o, n: 5 });
    for (const [i, j] of [[1, 1], [1, -1]]) ray(G, [x - s * 0.17 * i, y + s * 0.06 - s * 0.17 * j], [x + s * 0.17 * i, y + s * 0.06 + s * 0.17 * j], s * 0.075, c.hot, at, { ...o, n: 2 });
    return;
  }
  ray(G, [x, y - s * 0.34], [x, y + s * 0.3], s * 0.17, c.glow, at, { ...o, n: 5 });
  for (const e of [-1, 1]) {
    ray(G, [x + e * s * 0.1, y - s * 0.34], [x + e * s * 0.36, y + s * 0.04], s * 0.1, c.glow, at, { ...o, n: 3 });
    ray(G, [x + e * s * 0.36, y - s * 0.02], [x + e * s * 0.25, y + s * 0.46], s * 0.1, c.glow, at, { ...o, n: 4 });
  }
}

/* -------------------------------- swords -------------------------------- */

/** A giant's sword driven into the ground: hollow-ground blade, runes alight in its fuller, wrapped grip. */
export function buildPlantedSword(seed, holy = false) {
  const [K, G] = start(seed);
  const c = side(holy);
  K.in([0, 0, 0], { roll: -Math.atan(((seed % 3) - 1) * 0.08), yaw: 0 }, () => G.in([0, 0, 0], { roll: -Math.atan(((seed % 3) - 1) * 0.08) }, () => {
    const top = 3.74;
    const n = holy ? 6 : 9;
    // The edge: straight and true, or toothed like a saw.
    const w = (k) => (holy ? 0.15 + (k / n) * 0.05 : 0.15 + (k / n) * 0.05 + (k % 2 ? 0.05 : -0.02));
    const th = 0.055;
    K.next().of(SKIN.IRON, [0, 1, 0]);
    for (let k = 0; k < n; k++) {
      const [y0, y1] = [(k / n) * top - 0.02, ((k + 1) / n) * top - (k === n - 1 ? 0 : 0.02)];
      for (const f of [-1, 1]) for (const e of [-1, 1]) {
        K.face([[e * w(k), y0, 0], [e * w(k + 1), y1, 0], [e * 0.055, y1, f * th], [e * 0.055, y0, f * th]], [e * 0.4, 0, f], shade(c.metal, e > 0 ? 1.08 : 0.92), { rims: [1, 0, 0, 0] });
        K.face([[e * 0.055, y0, f * th], [e * 0.055, y1, f * th], [0, y1, f * th * 0.35], [0, y0, f * th * 0.35]], [-e * 0.4, 0, f], shade(c.dark, e > 0 ? 0.92 : 0.78));
      }
      for (const f of [-1, 1]) if (y0 > 0.7 && (holy || k % 2 === 0)) {
        const y = (y0 + y1) / 2;
        const r = holy ? 0.13 : 0.1;
        for (let q = -1; q < (holy ? 2 : 1); q++) ray(G, [q % 2 ? -0.03 : 0.03, y - r + q * r], [q % 2 ? 0.03 : -0.03, y + q * r], 0.045, q ? c.glow : c.hot, (x, yy) => [x, yy, f * (th * 0.45 + 0.012)], { n: 1, blunt: 1 });
      }
    }
    K.of(SKIN.BRASS);
    // The guard: two arms that turn up to points, or down like fangs.
    for (const e of [-1, 1]) {
      const bend = holy ? 0.14 : -0.2;
      const P = [[0, 3.84, 0], [e * 0.3, 3.85, 0], [e * 0.52, 3.87 + bend * 0.4, 0], [e * 0.72, 3.88 + bend, 0]];
      for (let k = 0; k < 3; k++) K.bar(P[k], P[k + 1], 0.2 - k * 0.045, 0.22 - k * 0.05, c.trim, { up: [0, 1, 0], to: [0.8, 0.8], stuff: holy ? SKIN.BRASS : SKIN.IRON });
      K.orb(P[3], 0.07, shade(c.trim, 1.12), { rows: 4, sides: 7, stuff: SKIN.BRASS });
    }
    K.box(-0.13, 3.7, -0.15, 0.13, 4, 0.15, shade(c.trim, 0.94), { stuff: SKIN.BRASS, keep: true });
    for (const f of [-1, 1]) (holy ? K : G).orb([0, 3.85, f * 0.14], [0.07, 0.07, 0.05], holy ? 0x3f78c8 : c.glow, { rows: 4, sides: 8, stuff: SKIN.ICE });
    // The grip, bound with leather, and wire over it.
    K.turn([0, 3.98, 0], 'y', [[0.08, 0], [0.095, 0.3, c.grip, SKIN.LEATHER], [0.085, 0.62, c.grip, SKIN.LEATHER], [0.075, 1.0, c.grip, SKIN.LEATHER]], { sides: 8 });
    for (let k = 0; k < 6; k++) K.turn([0, 4.08 + k * 0.15, 0], 'y', [[0.085, -0.018], [0.105, 0, shade(c.trim, 0.9)], [0.085, 0.018, shade(c.trim, 0.9)]], { sides: 8, stuff: SKIN.BRASS });
    K.turn([0, 4.96, 0], 'y', [[0.08, 0], [0.14, 0.05, c.trim], [0.16, 0.13, c.trim], [0.12, 0.22, c.trim], [0.05, 0.28, shade(c.trim, 1.15)], [0, 0.29, c.trim]], { sides: 8, stuff: SKIN.BRASS });
    if (!holy) for (const e of [-1, 1]) K.line([[e * 0.1, 5.05, 0], [e * 0.24, 5.12, 0], [e * 0.27, 5.25, 0]], (t) => 0.045 * (1 - t * 0.8), 0xb9ab8a, { sides: 5, stuff: SKIN.BONE });
    else K.cloth(1, 5, (i, j) => [0.1 + j * 0.11 + i * 0.05, 4.05 - j * 0.09 - i * 0.12, 0.12 + Math.sin(j * 1.4 + seed) * 0.05], 0x3f6fb8, { out: [0, 0, 1] });
  }));
  ash(K, 0.8, 0.2, seed);
  // The ground it split.
  for (let k = 0; k < 5; k++) {
    const a = k * 1.26 + seed;
    K.of(SKIN.STONE).crystal([Math.cos(a) * 0.36, -0.02, Math.sin(a) * 0.36], [Math.cos(a) * 0.9, 1, Math.sin(a) * 0.9], 0.36, 0.12, mix(0x3a3a42, 0x55565e, hash3(k, seed, 1, 5)), { sides: 4, bands: 1, seed: seed + k, flat: 0.6 });
  }
  return pieces(K, G);
}

/* -------------------------------- shields -------------------------------- */

/** A tall shield standing in the ash with its face to -z, split and stuck with arrows. */
export function buildBrokenShield(seed, holy = false) {
  const [K, G] = start(seed);
  const c = side(holy);
  const n = 7;
  const w = 0.98;
  const foot = (x) => 0.1 + 1.22 * (Math.abs(x) / w) ** 1.7;
  const head = (x) => 2.36 - 0.1 * (x / w) ** 2;
  const bow = (x) => 0.2 - 0.24 * (x / w) ** 2;
  // Which boards broke, and how low.
  const gone = (k) => (k === (seed % 2 ? 5 : 1) ? 0.55 : k === (seed % 2 ? 6 : 0) ? 0.85 : 0);
  K.in([0, 0, 0], { yaw: Math.PI, pitch: -0.07 }, () => G.in([0, 0, 0], { yaw: Math.PI, pitch: -0.07 }, () => {
    const X = (k) => -w + (2 * w * k) / n;
    for (let k = 0; k < n; k++) {
      const [a, b] = [X(k) + 0.006, X(k + 1) - 0.006];
      const cut = gone(k);
      const top = (x, q) => head(x) - (cut ? cut + (q ? 0.16 : 0) : 0);
      const P = (x, y, z) => [x, y, bow(x) + z];
      K.of(SKIN.WOOD, [0, 1, 0]).next();
      const paint = shade(holy ? 0xe6e1d4 : 0x6e1417, 0.95 + hash3(k, seed, 1, 7) * 0.12);
      const f = [P(a, foot(a), 0.03), P(b, foot(b), 0.03), P(b, top(b, k % 2), 0.03), P(a, top(a, !(k % 2)), 0.03)];
      K.face(f, [0, 0, 1], paint, { rims: [0, -1, cut ? 1 : 0, -1] });
      K.face(f.map((p) => [p[0], p[1], p[2] - 0.075]), [0, 0, -1], 0x77553a, { rims: [0, -1, 0, -1] });
      if (cut) K.face([f[3], f[2], [f[2][0], f[2][1], f[2][2] - 0.075], [f[3][0], f[3][1], f[3][2] - 0.075]], [0, 1, 0], 0xb48a5c);
      if (cut) for (let q = 0; q < 3; q++) K.of(SKIN.WOOD).bar(P(a + 0.04 + q * 0.09, top(a, 0) - 0.12, 0), P(a + 0.05 + q * 0.09, top(a, 0) + 0.1 + (q % 2) * 0.12, 0.01), 0.05, 0.05, 0xb48a5c, { to: [0.1, 0.2] });
      // The iron along its foot and its head.
      K.of();
      K.bar(P(a - 0.01, foot(a), -0.005), P(b + 0.01, foot(b), -0.005), 0.13, 0.12, c.trim, { up: [0, 0, 1], stuff: holy ? SKIN.BRASS : SKIN.IRON, skip: 'nf' });
      if (!cut) K.bar(P(a - 0.01, head(a), -0.005), P(b + 0.01, head(b), -0.005), 0.13, 0.12, c.trim, { up: [0, 0, 1], stuff: holy ? SKIN.BRASS : SKIN.IRON, skip: 'nf' });
    }
    for (const e of [-1, 1]) {
      const cut = gone(e < 0 ? 0 : n - 1);
      K.bar([e * w, foot(w) - 0.04, bow(w) - 0.005], [e * w, head(w) - cut + 0.04, bow(w) - 0.005], 0.12, 0.13, c.trim, { up: [1, 0, 0], stuff: holy ? SKIN.BRASS : SKIN.IRON });
      for (let q = 0; q < (cut ? 1 : 5); q++) K.orb([e * w, foot(w) + 0.08 + q * 0.2, bow(w) + 0.07], 0.03, shade(c.trim, 1.25), { rows: 3, sides: 5, stuff: SKIN.IRON });
    }
    // The device: raised metal with the light let into it.
    K.turn([0, 1.36, bow(0) + 0.03], 'z', [[0.4, 0], [0.38, 0.05, c.trim], [0.3, 0.06, shade(c.trim, 1.1)], [0.28, 0.03, c.dark], [0, 0.05, c.dark]], { sides: 12, stuff: holy ? SKIN.BRASS : SKIN.IRON });
    emblem(G, holy, 0, 1.33, holy ? 1.12 : 0.95, (x, y) => [x, y, bow(0) + 0.105 - Math.max(0, Math.abs(x) - 0.3) * 0.22 - Math.max(0, Math.abs(y - 1.36) - 0.38) * 0.1]);
    // The straps behind.
    for (const y of [1.0, 1.65]) K.bar([-0.4, y, bow(0.4) - 0.09], [0.4, y, bow(0.4) - 0.09], 0.05, 0.12, 0x4a3020, { up: [0, 1, 0], stuff: SKIN.LEATHER });
    K.line([[0, 0.9, bow(0) - 0.08], [0, 1.1, -0.12], [0, 1.5, -0.12], [0, 1.72, bow(0) - 0.08]], 0.035, 0x5c3a24, { stuff: SKIN.LEATHER });
    // Arrows that reached it.
    for (let k = 0; k < 3; k++) {
      const p = [(hash3(k, seed, 2, 8) - 0.5) * 1.2, 0.95 + hash3(k, seed, 3, 8) * 1.0, 0];
      p[2] = bow(p[0]);
      const e = go(p, unit([(hash3(k, seed, 4, 8) - 0.5) * 0.7, 0.35, 1]), 0.62);
      K.rod(p, e, 0.014, 0x8a6a42, { sides: 5, stuff: SKIN.WOOD });
      for (const q of [0, 1]) K.bar(lerp3(p, e, 0.74), lerp3(p, e, 0.98), q ? 0.012 : 0.1, q ? 0.1 : 0.012, holy ? 0x7a1a1c : 0xe6e0d0, { stuff: SKIN.CLOTH });
    }
  }));
  ash(K, 0.78, 0.2, seed, 0, 0.02);
  return pieces(K, G);
}

/* -------------------------------- standards -------------------------------- */

/** A standard left flying: a banded staff, a yard with rings, torn cloth with the host's sign alight on both sides. */
export function buildBattleBanner(seed, holy = false) {
  const [K, G] = start(seed);
  const c = side(holy);
  const pole = holy ? 0xd2c6a8 : 0x3a302c;
  K.turn([0, 0, 0], 'y', [[0.13, 0], [0.12, 3, pole, SKIN.WOOD], [0.11, 6, pole, SKIN.WOOD], [0.095, 9.2, pole, SKIN.WOOD]], { sides: 9, grain: 'along' });
  for (const y of [0.9, 2.6, 4.4, 6.2, 8.1]) K.turn([0, y, 0], 'y', [[0.1, -0.09], [0.155, -0.07, c.trim], [0.155, 0.07, c.trim], [0.1, 0.09, c.trim]], { sides: 9, stuff: holy ? SKIN.BRASS : SKIN.IRON, smooth: false });
  // The yard and its stay.
  K.rod([-0.42, 8.86, 0], [2.7, 8.86, 0], [0.065, 0.05], pole, { sides: 7, stuff: SKIN.WOOD });
  for (const x of [-0.42, 2.72]) K.orb([x, 8.86, 0], 0.09, c.trim, { rows: 4, sides: 7, stuff: SKIN.BRASS });
  K.line([[0, 9.2, 0], [1.3, 9.02, 0], [2.55, 8.9, 0]], 0.022, ROPE_C, { sides: 4 });
  if (holy) {
    // A sun with its rays.
    K.turn([0, 9.18, 0], 'y', [[0.1, 0], [0.13, 0.06, c.trim], [0.06, 0.14, c.trim]], { sides: 8, stuff: SKIN.BRASS });
    K.orb([0, 9.44, 0], [0.14, 0.14, 0.08], 0xf3cf63, { rows: 5, sides: 9, stuff: SKIN.BRASS });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + 0.39;
      const d = [Math.cos(a), Math.sin(a), 0];
      K.bar(go([0, 9.44, 0], d, 0.12), go([0, 9.44, 0], d, 0.3), 0.07, 0.05, c.trim, { to: [0.15, 0.4], stuff: SKIN.BRASS });
    }
  } else {
    K.turn([0, 9.14, 0], 'y', [[0.12, 0], [0.16, 0.08, c.metal], [0.07, 0.18, c.metal]], { sides: 8, stuff: SKIN.IRON });
    K.crystal([0, 9.26, 0], [0, 1, 0], 0.48, 0.1, c.metal, { sides: 4, bands: 1, seed });
    for (const e of [-1, 1]) K.line([[0, 9.24, 0], [e * 0.24, 9.26, 0], [e * 0.3, 9.52, 0]], (t) => 0.06 * (1 - t * 0.9), c.metal, { stuff: SKIN.IRON });
    G.orb([0, 9.36, 0], 0.1, c.glow, { rows: 4, sides: 7 });
  }
  // The cloth, worn through at the hem.
  const [nu, nv, w, h] = [9, 12, 2.36, 5.7];
  const x0 = 0.2;
  const hem = (i) => hash3(i, seed, 1, 21) * 0.9 + (i > nu * 0.6 ? 0.5 : 0) + (i === 3 + (seed % 3) ? 0.9 : 0);
  const zed = (x, y) => 0.06 + Math.sin(x * 2.9 + seed) * 0.12 * (y / h) + Math.sin(y * 1.35 + x * 0.8 + seed * 2) * 0.13 * (y / h);
  const at = (i, j) => {
    const x = (i / nu) * w;
    const y = (j / nv) * (h - hem(i));
    return [x0 + x * (1 - (y / h) * 0.05), 8.76 - y, zed(x, y)];
  };
  K.cloth(nu, nv, at, (i, j) => {
    if (i === 0 || i === nu - 1 || j === 0) return c.edge;
    if (j === 1 || j === nv - 2) return shade(c.cloth, 0.82);
    return shade(c.cloth, 0.95 + hash3(i >> 1, j >> 1, seed, 22) * 0.08);
  }, { seams: true, out: [0, 0, 1], back: 0.86 });
  for (let k = 0; k < 6; k++) K.turn([x0 + 0.12 + k * 0.42, 8.84, 0], 'x', [[0.075, -0.02], [0.1, 0, c.trim], [0.075, 0.02, c.trim]], { sides: 7, stuff: SKIN.IRON });
  emblem(G, holy, x0 + w / 2, 6.55, 2.5, (x, y, f) => [x, y, zed(x - x0, 8.76 - y) + f * 0.035], true);
  ash(K, 0.62, 0.2, seed);
  for (let k = 0; k < 4; k++) K.of(SKIN.STONE).chunk([Math.cos(k * 1.6) * 0.24, 0.12, Math.sin(k * 1.6) * 0.24], [0.17, 0.14, 0.15], 0x55565e, { n: 7, seed: k + seed });
  return pieces(K, G);
}

/* -------------------------------- harness -------------------------------- */

/** A closed helm on y = 0 looking along +z. */
function helm(K, G, c, holy, s = 0.3) {
  K.of(SKIN.IRON);
  K.turn([0, 0, 0], 'y', [[s * 0.8, 0], [s * 0.86, s * 0.12, c.trim, holy ? SKIN.BRASS : SKIN.IRON], [s * 0.78, s * 0.5, c.metal], [s * 0.84, s * 1.0, c.metal], [s * 0.72, s * 1.5, c.metal], [s * 0.4, s * 1.82, c.metal], [0, s * 1.92, c.metal]], { sides: 10, squash: 1.16 });
  K.bar([0, s * 0.1, s * 1.0], [0, s * 1.55, s * 0.88], s * 0.16, s * 0.12, c.trim, { up: [0, 0, 1], stuff: SKIN.BRASS });
  K.box(-s * 0.56, s * 0.94, s * 0.72, s * 0.56, s * 1.1, s * 1.0, 0x121014, { stuff: SKIN.DARK, keep: true });
  for (const e of [-1, 1]) if (holy) {
    for (let k = 0; k < 3; k++) K.bar([e * s * 0.76, s * (1.0 + k * 0.12), -s * 0.1], [e * s * (0.95 - k * 0.04), s * (1.95 - k * 0.24), -s * (0.5 + k * 0.2)], s * 0.05, s * 0.2, shade(c.trim, 1 - k * 0.1), { to: [1, 0.3], stuff: SKIN.BRASS });
  } else K.line([[e * s * 0.6, s * 1.3, 0], [e * s * 1.15, s * 1.5, 0], [e * s * 1.35, s * 2.1, s * 0.15]], (t) => s * 0.19 * (1 - t * 0.92), 0xa89878, { sides: 6, stuff: SKIN.BONE });
  K.of();
}

/** A breastplate lying on its back, neck to -z. */
function cuirass(K, c, holy) {
  K.of(SKIN.IRON);
  K.turn([0, 0, 0], [0, 0, -1], [[0.36, -0.52], [0.34, -0.36, c.metal], [0.36, -0.14, c.metal], [0.45, 0.14, c.metal], [0.44, 0.36, c.metal], [0.24, 0.5, c.metal], [0.2, 0.5, 0x1a1618, SKIN.DARK], [0.18, 0.2, 0x1a1618, SKIN.DARK]], { sides: 12, squash: 0.68 });
  K.turn([0, 0, 0], [0, 0, -1], [[0.36, -0.56], [0.4, -0.54, c.trim], [0.385, -0.46, c.trim], [0.35, -0.45, c.trim]], { sides: 12, squash: 0.68, stuff: SKIN.BRASS });
  K.disc([0, 0, 0.53], [0, 0, 1], 0.35, 0x1a1618, { sides: 12, squash: 0.68, stuff: SKIN.DARK });
  // Its keel, and the sign on the chest.
  K.bar([0, 0.24, 0.42], [0, 0.32, -0.3], 0.05, 0.05, c.trim, { up: [0, 1, 0], stuff: SKIN.BRASS });
  K.bar([-0.2, 0.27, -0.1], [0.2, 0.27, -0.1], 0.05, 0.05, c.trim, { up: [0, 1, 0], stuff: SKIN.BRASS });
  if (!holy) for (const e of [-1, 1]) K.crystal([e * 0.3, 0.2, -0.3], [e * 0.7, 1, -0.2], 0.24, 0.06, c.metal, { sides: 4, bands: 1, seed: 3 });
  K.of();
}

/** A shoulder piece: lames one over another. */
function pauldron(K, c, holy) {
  for (let k = 0; k < 3; k++) K.turn([0, 0, k * 0.1 - 0.06], 'z', [[0.21 - k * 0.012, -0.03], [0.225 - k * 0.012, 0, k === 2 ? c.trim : c.metal], [0.2 - k * 0.012, 0.12, k === 2 ? c.trim : shade(c.metal, 0.94)], [0.17 - k * 0.012, 0.12, c.dark]], { sides: 12, from: 0, to: 0.5, stuff: k === 2 && holy ? SKIN.BRASS : SKIN.IRON });
}

/** What was left of a champion: cuirass, helm, shoulder plates, a gauntlet and a sword, sinking into the ash. */
export function buildArmorPile(seed, holy = false) {
  const [K, G] = start(seed);
  const c = side(holy);
  ash(K, 1.42, 0.24, seed);
  const flip = seed % 2 ? 1 : -1;
  K.in([-0.12 * flip, 0.36, 0], { yaw: 0.5 * flip, roll: 0.16 * flip, pitch: 0.14 }, () => cuirass(K, c, holy));
  K.in([0.66 * flip, 0.13, 0.46], { yaw: 0.6 * flip, roll: -0.36 * flip }, () => helm(K, G, c, holy, 0.29));
  K.in([-0.78 * flip, 0.12, 0.44], { yaw: 1.2 * flip, roll: 0.2 }, () => pauldron(K, c, holy));
  K.in([0.5 * flip, 0.14, -0.7], { yaw: -0.7 * flip, pitch: 0.25 }, () => pauldron(K, c, holy));
  // A gauntlet, its fingers curled.
  K.in([-0.4 * flip, 0.16, 0.9], { yaw: 0.9 * flip }, () => {
    K.turn([0, 0.04, 0], 'x', [[0.13, -0.26], [0.09, -0.06, c.metal], [0.085, 0.02, c.metal], [0.05, 0.05, c.dark]], { sides: 8, stuff: SKIN.IRON });
    K.box(0.02, 0, -0.08, 0.18, 0.08, 0.08, c.metal, { stuff: SKIN.IRON, keep: true });
    for (let k = 0; k < 4; k++) K.line([[0.17, 0.05, -0.06 + k * 0.04], [0.25, 0.06, -0.065 + k * 0.043], [0.29, -0.01, -0.065 + k * 0.043]], 0.018, shade(c.metal, 0.9 + (k % 2) * 0.15), { sides: 4, stuff: SKIN.IRON });
  });
  // The sword, leaning across it all, and its belt.
  K.in([0.3 * flip, 1.32, 0.24], { roll: Math.PI + 0.42 * flip, yaw: 0.4 }, () => {
    K.of(SKIN.IRON, [0, 1, 0]).next();
    for (const f of [-1, 1]) for (const e of [-1, 1]) K.face([[e * 0.065, 0.3, 0], [e * 0.045, 1.34, 0], [0, 1.34, f * 0.018], [0, 0.3, f * 0.022]], [e * 0.4, 0, f], shade(c.metal, e > 0 ? 1.12 : 0.95), { rims: [1, 0, 0, 0] });
    K.of();
    K.bar([-0.2, 0.28, 0], [0.2, 0.28, 0], 0.055, 0.06, c.trim, { stuff: SKIN.BRASS });
    K.rod([0, 0.04, 0], [0, 0.28, 0], 0.03, c.grip, { sides: 6, stuff: SKIN.LEATHER });
    K.orb([0, 0.02, 0], 0.055, c.trim, { rows: 4, sides: 7, stuff: SKIN.BRASS });
  });
  K.line([[-0.7 * flip, 0.24, -0.5], [-0.3 * flip, 0.2, -0.72], [0.1 * flip, 0.24, -0.62], [0.28 * flip, 0.3, -0.36]], 0.04, 0x4a3020, { sides: 5, stuff: SKIN.LEATHER });
  K.cloth(5, 3, (i, j) => [(-1.12 + i * 0.2) * flip, 0.2 + Math.sin(i * 1.9 + j) * 0.05 + (i === 5 ? 0.12 : 0), -0.5 + j * 0.22 + Math.sin(i + j) * 0.04], holy ? 0x3f6fb8 : 0x7a1218, { out: [0, 1, 0] });
  if (!holy) G.orb([-0.12, 0.6, 0.02], [0.05, 0.03, 0.05], c.glow, { rows: 3, sides: 6 });
  return pieces(K, G);
}

/* -------------------------------- engines -------------------------------- */

/** Rope wound round something at p along `f`. */
function wound(K, p, f, r, turns, step = 0.05, color = ROPE_C) {
  for (let k = 0; k < turns; k++) K.turn(go(p, f, (k - (turns - 1) / 2) * step), f, [[r, -step * 0.5], [r + step * 0.45, 0, shade(color, 0.9 + (k % 2) * 0.12)], [r, step * 0.5, shade(color, 0.9 + (k % 2) * 0.12)]], { sides: 9, stuff: SKIN.ROPE });
}

/** A great spoked wheel in the plane of x and y, `gone` leaving out part of its rim. */
function engineWheel(K, r, wood, iron, { gone = 0, spokes = 8 } = {}) {
  K.turn([0, 0, 0], 'z', [[r * 0.78, -0.09], [r * 0.95, -0.09, wood], [r, -0.08, iron, SKIN.IRON], [r, 0.08, iron, SKIN.IRON], [r * 0.95, 0.09, iron, SKIN.IRON], [r * 0.78, 0.09, wood], [r * 0.78, -0.09, shade(wood, 0.7)]], { sides: 16, smooth: false, stuff: SKIN.WOOD, from: 0, to: 1 - gone });
  for (let k = 0; k < spokes * (1 - gone); k++) {
    const a = ((k + 0.5) / spokes) * TAU;
    const d = [Math.cos(a), Math.sin(a), 0];
    K.bar(go([0, 0, 0], d, r * 0.14), go([0, 0, 0], d, r * 0.8), 0.07, 0.08, shade(wood, 1.05), { up: [0, 0, 1], stuff: SKIN.WOOD, skip: 'nf' });
  }
  K.turn([0, 0, 0], 'z', [[0, -0.17], [r * 0.13, -0.16, iron, SKIN.IRON], [r * 0.22, -0.1, wood], [r * 0.22, 0.1, wood], [r * 0.13, 0.16, wood], [0, 0.17, iron, SKIN.IRON]], { sides: 9, stuff: SKIN.WOOD });
}

/** A burnt catapult: a wheel gone, its arm snapped over the crossbeam, coals still in the frame and shot spilled round it. */
export function buildBrokenCatapult(seed) {
  const [K, G] = start(seed);
  const wood = (k) => mix(0x4a372a, 0x2a2220, hash3(k, seed, 1, 31) * 0.8);
  const iron = 0x565862;
  const B = (a, b, w, h, k, o = {}) => K.bar(a, b, w, h, wood(k), { stuff: SKIN.WOOD, ...o });
  K.in([0, 0, 0], { roll: 0.035 }, () => {
    for (const z of [-1.32, 1.32]) {
      B([-2.6, 0.62, z], [2.55, 0.62, z], 0.28, 0.36, z > 0 ? 1 : 2, { up: [0, 1, 0] });
      B([-2, 0.7, z], [-1.86, 2.86, z], 0.26, 0.28, z > 0 ? 3 : 4, { up: [0, 0, 1] });
      B([-0.6, 0.78, z], [-1.8, 2.3, z], 0.18, 0.2, z > 0 ? 5 : 6);
      for (const x of [-2.3, -1.3, 1.9]) K.box(x - 0.06, 0.42, z - 0.17, x + 0.06, 0.83, z + 0.17, iron, { stuff: SKIN.IRON, keep: true });
      K.box(-2.02, 2.6, z - 0.17, -1.7, 2.7, z + 0.17, iron, { stuff: SKIN.IRON, keep: true });
    }
    for (const x of [-2.2, 0.2, 2.2]) B([x, 0.6, -1.32], [x, 0.6, 1.32], 0.24, 0.26, 7 + x, { up: [0, 1, 0] });
    // The beam the arm beats on, with its hide pad.
    B([-1.86, 2.88, -1.62], [-1.86, 2.88, 1.62], 0.3, 0.32, 11, { up: [0, 1, 0] });
    K.turn([-1.86, 2.88, 0], 'z', [[0.2, -0.42], [0.28, -0.34, 0x5a4030], [0.29, 0.34, 0x5a4030], [0.2, 0.42, 0x5a4030]], { sides: 9, stuff: SKIN.LEATHER });
    for (const z of [-0.36, 0.36]) wound(K, [-1.86, 2.88, z], [0, 0, 1], 0.25, 2, 0.05);
    // The skein that threw it.
    K.rod([-0.6, 0.72, -1.3], [-0.6, 0.72, 1.3], 0.17, ROPE_C, { sides: 8, stuff: SKIN.ROPE });
    wound(K, [-0.6, 0.72, 0], [0, 0, 1], 0.17, 9, 0.12);
  });
  // The arm: a stump still in the skein, the rest broken off and lying over the beam.
  B([-0.6, 0.7, 0], [-0.98, 1.9, 0.02], 0.24, 0.26, 12, { to: [0.86, 0.86] });
  for (let k = 0; k < 5; k++) {
    const x = (hash3(k, seed, 2, 32) - 0.5) * 0.18;
    B([-0.94 + x, 1.84, x * 0.8], [-1.05 + x * 1.5, 2.16 + hash3(k, seed, 3, 32) * 0.22, x], 0.07, 0.07, 1, { to: [0.1, 0.2] });
  }
  const [a, b] = [[-1.72, 3.2, 0.12], [2.3, 3.72 - 2.9, 0.5]];
  B(a, b, 0.24, 0.24, 13);
  for (let k = 0; k < 4; k++) B(a, go(a, [-0.9, 0.55 + k * 0.14, (k - 1.5) * 0.2], 0.4), 0.08, 0.08, 2, { to: [0.1, 0.2] });
  // Its cup.
  K.in([2.42, 0.72, 0.52], { roll: -0.4 }, () => K.turn([0, 0, 0], 'y', [[0.12, -0.12], [0.38, 0, wood(3), SKIN.WOOD], [0.46, 0.2, wood(3), SKIN.WOOD], [0.42, 0.22, iron, SKIN.IRON], [0.32, 0.05, wood(5), SKIN.WOOD], [0, 0, wood(6), SKIN.WOOD]], { sides: 10 }));
  // Three wheels stand; the fourth lies broken beside it.
  for (const [x, z] of [[-1.62, -1.68], [1.62, -1.68], [-1.62, 1.68]]) {
    K.in([x, 0.62, z], { roll: x }, () => engineWheel(K, 0.62, wood(x > 0 ? 4 : 8), iron));
    K.rod([x, 0.62, z * 0.7], [x, 0.62, z], 0.07, iron, { sides: 6, stuff: SKIN.IRON });
  }
  K.in([1.75, 0.16, 1.62], { pitch: Math.PI / 2 - 0.12, yaw: 0.4 }, () => engineWheel(K, 0.6, wood(9), iron, { gone: 0.3 }));
  // Shot, and the fire that has not quite gone out.
  K.of(SKIN.STONE);
  for (const [x, z, r] of [[1.5, 0.1, 0.34], [0.85, -0.42, 0.29], [1.05, 0.62, 0.26], [2.42, -0.52, 0.3]]) K.chunk([x, r * 0.82, z], r, 0x565760, { n: 11, seed: seed + Math.round(x * 9), under: 0.9 });
  K.of();
  K.line([[-1.86, 2.7, 1.1], [-1.5, 1.5, 1.3], [-1.3, 0.3, 1.6], [-0.7, 0.05, 1.9]], 0.035, ROPE_C, { sides: 5 });
  ash(K, 1.7, 0.16, seed, 0.2, 0);
  for (let k = 0; k < 7; k++) {
    const p = [-0.3 + (hash3(k, seed, 5, 33) - 0.5) * 1.1, 0.2, 0.2 + (hash3(k, seed, 6, 33) - 0.5) * 1.1];
    (k % 2 ? G : K).chunk(p, 0.09, k % 2 ? 0xff6a1a : 0x201a1a, { n: 6, seed: k });
  }
  for (let k = 0; k < 6; k++) {
    const p = [-2.4 + k * 0.8, 0.805 + 0.035 * (-2.4 + k * 0.8), 1.32 - (k % 2) * 2.64];
    G.bar(go(p, [1, 0, 0], -0.12), go(p, [1, 0.02, 0.1], 0.14), 0.035, 0.012, k % 3 ? 0xff5a14 : 0xffa030, { to: [0.2, 1] });
  }
  flame(G, [-0.3, 0.2, 0.24], 0.75, 0.22, [0xff5a14, 0xff9a30, 0xffd070], { seed, tongues: 3 });
  return pieces(K, G);
}

/** A ballista set and drawn, its bolt to +z: trestle, stock and slider, two skeins in an iron-bound frame, a windlass behind. */
export function buildBallista(seed, holy = false) {
  const [K, G] = start(seed);
  const c = side(holy);
  const wood = c.wood;
  const metal = holy ? c.trim : 0x5e606c;
  const ms = holy ? SKIN.BRASS : SKIN.IRON;
  const B = (a, b, w, h, t = 1, o = {}) => K.bar(a, b, w, h, shade(wood, t), { stuff: SKIN.WOOD, ...o });
  // The trestle.
  for (const e of [-1, 1]) {
    B([e * 0.62, 0, 0.95], [e * 0.12, 1.42, 0.35], 0.15, 0.17, 0.9, { up: [0, 0, 1] });
    B([e * 0.5, 0, -1.2], [e * 0.1, 1.35, -0.3], 0.14, 0.16, 0.84, { up: [0, 0, 1] });
    K.box(e * 0.62 - 0.12, 0, 0.84, e * 0.62 + 0.12, 0.09, 1.08, metal, { stuff: ms });
    K.box(e * 0.5 - 0.11, 0, -1.31, e * 0.5 + 0.11, 0.09, -1.09, metal, { stuff: ms });
  }
  B([-0.5, 0.42, 0.78], [0.5, 0.42, 0.78], 0.1, 0.12, 0.96);
  B([-0.38, 0.42, -0.94], [0.38, 0.42, -0.94], 0.1, 0.12, 0.96);
  B([0, 0.45, 0.78], [0, 0.45, -0.94], 0.11, 0.13, 0.92);
  K.turn([0, 1.3, 0.02], 'y', [[0.2, 0], [0.24, 0.05, metal], [0.24, 0.16, metal], [0.16, 0.22, metal]], { sides: 10, stuff: ms });
  // The stock, tipped up a touch, with the slider's groove.
  B([0, 1.58, -1.72], [0, 1.72, 0.72], 0.28, 0.26, 1, { up: [0, 1, 0] });
  for (const e of [-1, 1]) B([e * 0.09, 1.74, -1.5], [e * 0.09, 1.88, 0.7], 0.06, 0.09, 1.12, { up: [0, 1, 0] });
  for (const z of [-1.1, -0.3, 0.45]) K.bar([-0.16, 1.62 + (z + 1.72) * 0.057, z], [0.16, 1.62 + (z + 1.72) * 0.057, z], 0.09, 0.3, metal, { up: [0, 1, 0], stuff: ms });
  // The frame with its two skeins.
  for (const y of [1.36, 2.18]) {
    K.bar([-0.72, y, 0.42], [0.72, y, 0.42], 0.26, 0.11, shade(wood, 1.08), { up: [0, 1, 0], stuff: SKIN.WOOD });
    K.bar([-0.73, y + (y > 2 ? 0.06 : -0.06), 0.42], [0.73, y + (y > 2 ? 0.06 : -0.06), 0.42], 0.2, 0.025, metal, { up: [0, 1, 0], stuff: ms });
  }
  for (const e of [-1, 1]) {
    for (const x of [0.2, 0.68]) B([e * x, 1.36, 0.42], [e * x, 2.18, 0.42], 0.09, 0.22, 1, { up: [0, 0, 1] });
    K.rod([e * 0.44, 1.3, 0.42], [e * 0.44, 2.24, 0.42], 0.11, ROPE_C, { sides: 8, stuff: SKIN.ROPE, ends: '' });
    wound(K, [e * 0.44, 1.77, 0.42], [0, 1, 0], 0.11, 6, 0.1);
    for (const y of [1.27, 2.25]) K.turn([e * 0.44, y, 0.42], 'y', [[0, -0.04], [0.15, -0.035, metal], [0.15, 0.035, metal], [0, 0.04, metal]], { sides: 8, stuff: ms, smooth: false });
    // The arm, drawn back, and half the string.
    const P = [[e * 0.44, 1.78, 0.42], [e * 0.86, 1.8, 0.36], [e * 1.22, 1.82, 0.16], [e * 1.5, 1.86, -0.14]];
    for (let k = 0; k < 3; k++) K.bar(P[k], P[k + 1], 0.13 - k * 0.02, 0.15 - k * 0.025, shade(wood, 1.05), { up: [0, 1, 0], to: [0.86, 0.86], stuff: SKIN.WOOD });
    for (const t of [0.5, 1]) wound(K, lerp3(P[1], P[2], t * 0.8), unit(sub(P[2], P[1])), 0.065, 2, 0.045);
    K.orb(P[3], 0.06, metal, { rows: 4, sides: 7, stuff: ms });
    K.line([P[3], [0, 1.86, -1.32]], 0.016, 0xd8caa0, { sides: 4 });
  }
  // The bolt.
  K.rod([0, 1.84, -1.32], [0, 1.96, 1.7], 0.035, 0xb08a58, { sides: 6, stuff: SKIN.WOOD });
  K.crystal([0, 1.955, 1.62], [0, 0.04, 1], 0.6, 0.085, holy ? c.metal : c.dark, { sides: 4, bands: 1, seed });
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1]]) K.hexa([[x * 0.03, 1.87 + y * 0.03, -1.15], [x * 0.14, 1.87 + y * 0.14, -1.22], [x * 0.14 + y * 0.01, 1.87 + y * 0.14, -1.22], [x * 0.03 + y * 0.01, 1.87 + y * 0.03, -1.15], [x * 0.03, 1.89 + y * 0.03, -0.72], [x * 0.09, 1.89 + y * 0.09, -0.84], [x * 0.09 + y * 0.01, 1.89 + y * 0.09 + 0.01, -0.84], [x * 0.03 + y * 0.01, 1.89 + y * 0.03 + 0.01, -0.72]], holy ? 0x3f6fb8 : 0x7a1218);
  if (!holy) G.crystal([0, 1.965, 1.72], [0, 0.04, 1], 0.5, 0.05, c.glow, { sides: 4, bands: 1, seed });
  // The windlass.
  K.rod([-0.42, 1.62, -1.62], [0.42, 1.62, -1.62], 0.08, shade(wood, 0.9), { sides: 8, stuff: SKIN.WOOD });
  wound(K, [0, 1.62, -1.62], [1, 0, 0], 0.08, 5, 0.05);
  for (const e of [-1, 1]) for (let k = 0; k < 2; k++) {
    const d = [0, Math.sin(k * 1.571 + 0.6), Math.cos(k * 1.571 + 0.6)];
    K.rod(go([e * 0.4, 1.62, -1.62], d, -0.3), go([e * 0.4, 1.62, -1.62], d, 0.3), 0.026, shade(wood, 1.15), { sides: 5, stuff: SKIN.WOOD });
  }
  return pieces(K, G);
}

/* -------------------------------- stakes -------------------------------- */

/** A stake with a skull on it, its eyes lit, the pike's head standing over it. */
export function buildPikeStake(seed, holy = false) {
  const [K, G] = start(seed);
  const c = side(holy);
  const lean = ((seed % 3) - 1) * 0.02;
  K.in([0, 0, 0], { roll: lean }, () => G.in([0, 0, 0], { roll: lean }, () => {
    K.turn([0, 0, 0], 'y', [[0.14, 0], [0.125, 2, 0x54402f, SKIN.ROUGH], [0.115, 4, 0x4a382a, SKIN.ROUGH], [0.1, 6.45, 0x5a4634, SKIN.ROUGH]], { sides: 7, grain: 'along' });
    // The pike's socket and head.
    K.turn([0, 6.3, 0], 'y', [[0.11, 0], [0.14, 0.03, c.metal], [0.12, 0.26, c.metal], [0.07, 0.3, c.metal]], { sides: 8, stuff: SKIN.IRON });
    K.of(SKIN.IRON, [0, 1, 0]).next();
    for (const f of [-1, 1]) for (const e of [-1, 1]) {
      K.face([[0, 6.56, f * 0.04], [e * 0.16, 6.72, 0], [0, 7.25, 0]], [e * 0.5, 0, f], shade(c.metal, e > 0 ? 1.16 : 0.94), { rims: [0, 1, 0] });
      K.face([[0, 6.56, f * 0.04], [e * 0.16, 6.72, 0], [0, 6.52, 0]], [e * 0.5, -0.6, f], c.dark);
    }
    K.of();
    // The skull, on a crosspiece hung with cords, teeth and rags.
    K.bar([-0.55, 5.12, -0.02], [0.55, 5.2, -0.02], 0.1, 0.11, 0x5a4634, { up: [0, 1, 0], stuff: SKIN.ROUGH });
    for (let k = -1; k <= 1; k++) K.turn([0, 5.16 + k * 0.05, 0], 'y', [[0.12, -0.025], [0.15, 0, ROPE_C], [0.12, 0.025, ROPE_C]], { sides: 7, stuff: SKIN.ROPE });
    K.in([0, 5.24, 0.1], { pitch: 0.12 }, () => G.in([0, 5.24, 0.1], { pitch: 0.12 }, () => skull(K, { s: 0.86, bone: c.bone, eyes: c.glow, G, horns: holy ? 0 : 0.8 })));
    if (holy) K.turn([0, 5.92, 0.02], 'y', [[0.29, 0], [0.33, 0.02, c.trim], [0.33, 0.1, c.trim], [0.29, 0.12, c.trim]], { sides: 10, stuff: SKIN.BRASS, smooth: false });
    for (const [x, l] of [[-0.46, 0.7], [-0.26, 0.45], [0.3, 0.5], [0.48, 0.78]]) {
      const y = 5.12 + (x + 0.55) * 0.07;
      K.line([[x, y, 0.04], [x + 0.02, y - l, 0.05]], 0.014, ROPE_C, { sides: 4 });
      if (Math.abs(x) > 0.4) K.cloth(1, 3, (i, j) => [x - 0.09 + i * 0.18, y - l * 0.3 - j * 0.24 - i * 0.04, 0.05 + Math.sin(j * 1.6 + x * 5) * 0.04], shade(c.cloth, 0.86), { out: [0, 0, 1] });
      else K.crystal([x + 0.02, y - l, 0.05], [0, -1, 0], 0.17, 0.04, c.bone, { sides: 5, bands: 1, seed: 2 });
    }
    // Bands of the host's colour down the shaft, and a wrapped hand-hold.
    for (const y of [1.2, 3.4]) K.turn([0, y, 0], 'y', [[0.12, 0], [0.15, 0.03, c.trim], [0.15, 0.17, c.trim], [0.12, 0.2, c.trim]], { sides: 7, stuff: holy ? SKIN.BRASS : SKIN.IRON });
    K.turn([0, 2.1, 0], 'y', [[0.12, 0], [0.145, 0.04, 0x4a3020], [0.14, 0.6, 0x4a3020], [0.11, 0.64, 0x4a3020]], { sides: 7, stuff: SKIN.LEATHER });
  }));
  ash(K, 0.6, 0.17, seed);
  for (let k = 0; k < 4; k++) K.of(SKIN.STONE).chunk([Math.cos(k * 1.6 + 0.4) * 0.27, 0.12, Math.sin(k * 1.6 + 0.4) * 0.27], [0.18, 0.15, 0.16], 0x4c4d56, { n: 7, seed: k + seed });
  return pieces(K, G);
}

/* -------------------------------- braziers -------------------------------- */

/** A tall brazier of the host: clawed feet, a knopped stem, a wide bowl with a crown of points, and fire heaped in it. */
export function buildBrazier(seed, holy = false) {
  const [K, G] = start(seed);
  const c = side(holy);
  const m = holy ? 0xd8d2c2 : 0x3c3c47;
  const ms = holy ? SKIN.MARBLE : SKIN.IRON;
  const ts = holy ? SKIN.BRASS : SKIN.IRON;
  const fire = holy ? [0x3a7ade, 0x7fc4ff, 0xdff2ff] : [0xff4a14, 0xff8a24, 0xffd46a];
  K.turn([0, 0, 0], 'y', [[0.42, 0.1], [0.4, 0.26, m, ms], [0.26, 0.38, m, ms], [0.17, 0.52, m, ms], [0.13, 0.9, m, ms], [0.14, 1.08, m, ms], [0.24, 1.16, c.trim, ts], [0.24, 1.3, c.trim, ts], [0.14, 1.38, c.trim, ts], [0.13, 1.9, m, ms], [0.2, 2.1, m, ms], [0.4, 2.24, m, ms]], { sides: 10 });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + 0.785;
    const p = (l, y) => [Math.cos(a) * l, y, Math.sin(a) * l];
    const P = [p(0.3, 0.42), p(0.58, 0.36), p(0.76, 0.14), p(0.86, 0.05)];
    for (let q = 0; q < 3; q++) K.bar(P[q], P[q + 1], 0.17 - q * 0.03, 0.17 - q * 0.03, m, { up: [0, 1, 0], to: [0.9, 0.9], stuff: ms });
    for (let q = -1; q <= 1; q++) K.crystal(go(P[3], [-Math.sin(a), 0, Math.cos(a)], q * 0.05), [Math.cos(a) - Math.sin(a) * q * 0.4, -0.12, Math.sin(a) + Math.cos(a) * q * 0.4], 0.14, 0.03, c.trim, { sides: 4, bands: 1, seed: q + 2 });
  }
  // The bowl, ribbed outside, black within.
  K.turn([0, 2.18, 0], 'y', [[0.2, 0], [0.5, 0.1, m, ms], [0.8, 0.38, m, ms], [0.92, 0.66, m, ms], [0.99, 0.68, c.trim, ts], [0.99, 0.8, c.trim, ts], [0.88, 0.8, shade(c.trim, 1.12), ts], [0.76, 0.56, 0x1e1a1c, SKIN.DARK], [0, 0.44, 0x1e1a1c, SKIN.DARK]], { sides: 14 });
  const n = holy ? 8 : 10;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const p = (l, y) => [Math.cos(a) * l, y, Math.sin(a) * l];
    K.bar(p(0.5, 2.27), p(0.92, 2.8), 0.06, 0.06, c.trim, { up: [Math.cos(a), 0.4, Math.sin(a)], stuff: ts });
    K.crystal(p(0.95, 2.94), [Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35], holy ? 0.2 : 0.32, 0.05, holy ? c.trim : c.metal, { sides: 4, bands: 1, seed: k });
  }
  for (let k = 0; k < 12; k++) {
    const a = k * 2.4;
    const l = 0.68 * Math.sqrt((k + 0.4) / 12);
    (k % 3 === 0 ? G : K).chunk([Math.cos(a) * l, 2.76 + (0.7 - l) * 0.16, Math.sin(a) * l], 0.15, k % 3 === 0 ? fire[0] : 0x231c1c, { n: 7, seed: k + seed, stuff: SKIN.DARK });
  }
  flame(G, [0, 2.74, 0], 1.72, 0.52, fire, { seed, tongues: 6 });
  return pieces(K, G);
}

/* -------------------------------- obelisks -------------------------------- */

/** A wardstone of the host: a stepped foot, a banded shaft with runes alight down its faces, and its point. */
export function buildObelisk(seed, holy = false) {
  const [K, G] = start(seed);
  const c = side(holy);
  const st = holy ? SKIN.MARBLE : SKIN.STONE;
  const tone = (k) => shade(c.stone, 0.94 + hash3(k, seed, 1, 41) * 0.12);
  const ts = holy ? SKIN.BRASS : SKIN.IRON;
  K.of(st);
  K.box(-1, 0, -1, 1, 0.3, 1, tone(1));
  K.box(-0.93, 0.3, -0.93, 0.93, 0.52, 0.93, tone(2), { skip: 'n' });
  K.of(ts).box(-0.88, 0.52, -0.88, 0.88, 0.72, 0.88, c.trim, { keep: true });
  // Blocks, each a touch narrower than the one it stands on.
  const half = (y) => 0.8 - y * 0.058;
  const cuts = [0.72, 1.9, 3.05, 4.25, 5.4, 6.45, 7.5];
  const block = (y0, y1, k, h0 = half(y0), h1 = half(y1)) => K.hexa([[-h0, y0, -h0], [h0, y0, -h0], [h0, y0, h0], [-h0, y0, h0], [-h1, y1, -h1], [h1, y1, -h1], [h1, y1, h1], [-h1, y1, h1]], tone(k));
  K.of(st);
  for (let k = 0; k < 6; k++) block(cuts[k], cuts[k + 1] - 0.012, k + 3);
  // A collar, and the point over it.
  const h = half(7.5);
  K.of(ts).hexa([[-h - 0.06, 7.42, -h - 0.06], [h + 0.06, 7.42, -h - 0.06], [h + 0.06, 7.42, h + 0.06], [-h - 0.06, 7.42, h + 0.06], [-h - 0.03, 7.62, -h - 0.03], [h + 0.03, 7.62, -h - 0.03], [h + 0.03, 7.62, h + 0.03], [-h - 0.03, 7.62, h + 0.03]], c.trim);
  K.next().of(holy ? SKIN.BRASS : SKIN.STONE);
  for (let k = 0; k < 4; k++) {
    const [a, b] = [[[-1, -1], [1, -1], [1, 1], [-1, 1]][k], [[-1, -1], [1, -1], [1, 1], [-1, 1]][(k + 1) % 4]];
    const q = holy ? h - 0.02 : h * 0.86;
    K.face([[a[0] * q, 7.62, a[1] * q], [b[0] * q, 7.62, b[1] * q], [0, 9, 0]], [a[0] + b[0], 1, a[1] + b[1]], holy ? 0xe6bf58 : 0x3a3a46, { rims: [0, 1, 1] });
  }
  if (!holy) for (let k = 0; k < 4; k++) {
    const e = [k & 1 ? 1 : -1, k & 2 ? 1 : -1];
    K.of(SKIN.IRON).crystal([e[0] * h * 0.94, 7.5, e[1] * h * 0.94], [e[0] * 0.5, 1, e[1] * 0.5], 0.62, 0.08, c.metal, { sides: 4, bands: 1, seed: k });
    K.crystal([e[0] * 0.86, 0.6, e[1] * 0.86], [e[0] * 0.8, 0.7, e[1] * 0.8], 0.5, 0.1, c.metal, { sides: 4, bands: 1, seed: k + 5 });
  }
  K.of(ts);
  for (const y of [3.05, 5.4]) {
    const q = half(y) + 0.035;
    K.box(-q, y - 0.07, -q, q, y + 0.07, q, c.trim, { keep: true });
  }
  // Chains the demons hung on theirs; a shield of the sun on the other.
  if (!holy) for (const [a, b] of [[0, 1], [2, 3]]) {
    const p = (k) => [[-1, -1], [1, -1], [1, 1], [-1, 1]][k].map((v) => v * (half(5.4) + 0.05));
    const [u, v] = [p(a), p(b)];
    K.chain(Array.from({ length: 11 }, (_, k) => [u[0] + (v[0] - u[0]) * (k / 10), 5.36 - Math.sin((k / 10) * Math.PI) * 0.55, u[1] + (v[1] - u[1]) * (k / 10) + (a ? 0.06 : -0.06)]), 0.17, 0x555762);
  }
  // Runes down every face, brighter toward the middle of the shaft.
  const RUNES = holy
    ? [[[0, -0.2, 0, 0.2], [-0.13, 0.05, 0.13, 0.05]], [[-0.1, -0.18, 0.1, 0.18], [0.1, -0.18, 0.1, 0.18]], [[-0.12, 0, 0, 0.2], [0, 0.2, 0.12, 0], [0, -0.2, 0, 0.2]], [[-0.1, -0.2, -0.1, 0.2], [-0.1, 0.2, 0.1, 0], [0.1, 0, -0.1, -0.05]]]
    : [[[-0.12, 0.2, 0, -0.2], [0.12, 0.2, 0, -0.2]], [[-0.1, -0.2, 0.06, 0.02], [0.06, 0.02, -0.08, 0.22]], [[0, -0.22, 0, 0.22], [-0.13, 0.16, 0.13, -0.02]], [[-0.12, -0.16, 0.12, -0.16], [-0.12, -0.16, 0, 0.2], [0.12, -0.16, 0, 0.2]]];
  for (let f = 0; f < 4; f++) for (let k = 0; k < 7; k++) {
    const y = [1.12, 1.78, 2.44, 3.7, 4.72, 6.0, 6.78][k];
    const a = f * (TAU / 4);
    const at = (x, yy) => {
      const d = half(yy) + 0.014;
      return [Math.sin(a) * d + Math.cos(a) * x, yy, Math.cos(a) * d - Math.sin(a) * x];
    };
    const glyph = RUNES[Math.floor(hash3(k, f, seed, 42) * 4)];
    for (const [x0, y0, x1, y1] of glyph) {
      const d = [x1 - x0, y1 - y0];
      const l = Math.hypot(...d);
      const s = [(-d[1] / l) * 0.028, (d[0] / l) * 0.028];
      G.face([at(x0 - s[0], y + y0 - s[1]), at(x0 + s[0], y + y0 + s[1]), at(x1 + s[0], y + y1 + s[1]), at(x1 - s[0], y + y1 - s[1])], [Math.sin(a), 0, Math.cos(a)], k === 3 ? c.hot : c.glow);
    }
  }
  return pieces(K, G);
}

