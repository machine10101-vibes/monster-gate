import { curve, gothicPath } from './drownedKit.js';
import { limb, shell } from './formKit.js';
import { len3 } from './cutKit.js';
import {
  BONE, FLAME, MARBLE, RUST, SKIN, TAU, UP, Z,
  blade, cross, go, hash3, inlay, lerp3, mix, mortar, sawn, shade, steps, sub, taper, unit,
} from './castleKit.js';

/**
 * What the pieces of Castle Hollowmere (hollowmereProps.js) share: the colours of a house that has lain three hundred years
 * under its own lake, the Duke's sign of a sun gone black, his stone, iron and oak, his mourners, his guard and the beasts
 * on his roofs. A unit is a metre, y 0 the floor; what stands against a wall has its back to -z.
 */

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

export const STONE = [0x262a33, 0x393f4b, 0x505868, 0x6c7586, 0x8d96a6, 0xb2bac6];
export const SLATE = [0x15171f, 0x242832, 0x363c49, 0x4b5262, 0x646d7e, 0x7e899a];
export const IRON = [0x15161d, 0x242630, 0x373a46, 0x50545f, 0x737886, 0xa1a7b5];
export const WOOD = [0x1b100b, 0x2d1b12, 0x432a1b, 0x5d3a26, 0x7a5034, 0x976a46];
export const PALE = [0x3a3028, 0x584a3c, 0x786650, 0x988468, 0xb8a486, 0xd6c6a8];
export const VELVET = [0x24040a, 0x430913, 0x670f1e, 0x8e172a, 0xb4263a, 0xd6505e];
export const PURPLE = [0x180c24, 0x2a1540, 0x40225e, 0x5a347e, 0x7a4ea2, 0xa078c4];
export const LINEN = [0x6a6256, 0x8c8272, 0xaca290, 0xc8bfae, 0xe0d9ca, 0xf4efe4];
export const GOLD = [0x3a2a12, 0x5f461c, 0x886629, 0xb28a3a, 0xd8b459, 0xf4dc90];
export const BRASS = [0x34240e, 0x573d17, 0x7e5c24, 0xa67f35, 0xcca650, 0xecd07e];
export const MOSS = [0x141d14, 0x213020, 0x324630, 0x486240, 0x648254, 0x86a46c];
export const EARTH = [0x1a120e, 0x2c1f17, 0x423025, 0x5a4435, 0x755b48, 0x92765e];
export const BARK = [0x1c1512, 0x30241d, 0x48372b, 0x624c3b, 0x7f664f, 0xa08668];
export const JET = [0x0b0b10, 0x16161e, 0x24242f, 0x363645, 0x4d4d60, 0x6e6e84];
export const BLOOD = 0xff3a48;
export const MARSH = 0xa8ccff;
export const h1 = (i, s, k = 0) => hash3(i, k, s, 1201);
/** One of `list`, by dice. */
export const pick = (list, i, s, k = 0) => list[Math.floor(h1(i, s, k) * list.length)];
/** The bindings of his library. */
export const BINDINGS = [0x5a1620, 0x24304e, 0x2e4430, 0x4a3520, 0x3a2248, 0x6a5228, 0x26262f, 0x742a1c];

/* ------------------------------------------------------------ stone, iron, oak ------------------------------------------------------------ */

export const ASHLAR = [2.1, 2.5, 2.8, 3.2, 2.4].map((k) => mix(STONE[Math.floor(k)], STONE[Math.floor(k) + 1], k % 1));
/** A stone gone green. */
const greened = (tone, r) => mix(tone, MOSS[r > 0.5 ? 3 : 2], 0.26 + r * 0.24);
export const JOINT = mortar(STONE);
/**
 * Courses of stone over a four-cornered field, square or tapering: A and B its foot, C and D its head (C over B). `out`
 * how far they stand before the mortar, `ends` runs them round the corners to meet the next side's; `hole(p)` leaves one
 * unlaid, and `bed` false the mortar behind them all. Up to `damp` metres high some have gone green.
 */
export function laid(K, A, B, C, D, seed, { row = 0.5, long = 0.95, out = 0.03, ends = true, hole = null, bed = true, tones = ASHLAR, joint = JOINT, damp = 0 } = {}) {
  const [W, H] = [len3(sub(B, A)), len3(sub(D, A))];
  const rows = Math.max(1, Math.round(H / row));
  const n = unit(cross(sub(B, A), sub(D, A)));
  const at = (x, y, d) => go(lerp3(lerp3(A, B, x), lerp3(D, C, x), y), n, d);
  K.of(SKIN.STONE, sub(B, A));
  if (bed) { K.next(); K.face([A, B, C, D], n, joint, {}); }
  const e = ends ? out / W : 0;
  for (let r = 0; r < rows; r++) {
    const wide = len3(sub(at(1, (r + 0.5) / rows, 0), at(0, (r + 0.5) / rows, 0)));
    const m = Math.max(1, Math.round(wide / long + (h1(r, seed, 71) - 0.5) * 0.6));
    const cut = Array.from({ length: m + 1 }, (_, k) => (k === 0 ? 0 : k === m ? 1 : (k + (r % 2 ? 0.26 : -0.2) + (h1(k, seed, r + 72) - 0.5) * 0.3) / m));
    for (let k = 0; k < m; k++) {
      const [a, b] = [cut[k], cut[k + 1]];
      const mid = at((a + b) / 2, (r + 0.5) / rows, 0);
      if (hole && hole(mid)) continue;
      const g = 0.009 / wide;
      const [y0, y1] = [(r + (r ? 0.014 : 0)) / rows, (r + 1 - (r < rows - 1 ? 0.014 : 0)) / rows];
      const [x0, x1] = [k ? a + g : -e, k < m - 1 ? b - g : 1 + e];
      const d = out * (0.6 + h1(k, seed, r + 90) * 0.8);
      const tone = pick(tones, k, seed, r + 120);
      K.next();
      K.face([at(x0, y0, d), at(x1, y0, d), at(x1, y1, d), at(x0, y1, d)], n, h1(k + 3, seed, r + 150) < (damp - mid[1]) / 0.8 ? greened(tone, h1(k, seed, r + 170)) : tone, { rims: [1, 1, 1, 1] });
    }
  }
  K.of();
}
/** The sides of a block of the castle's walling: `sides` those that are seen. */
export function walled(K, x0, y0, z0, x1, y1, z1, seed, { sides = 'xXzZ', ...o } = {}) {
  const side = (a, b, k) => laid(K, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], seed * 7 + k, o);
  if (sides.includes('Z')) side([x0, z1], [x1, z1], 1);
  if (sides.includes('z')) side([x1, z0], [x0, z0], 2);
  if (sides.includes('X')) side([x1, z1], [x1, z0], 3);
  if (sides.includes('x')) side([x0, z0], [x0, z1], 4);
}
/** A round tower's courses, `R(y)` through at height y, from y0 to y1; `skip(a, y)` leaves out what another wall hides. */
export function rounded(K, R, y0, y1, seed, { row = 0.6, per = 8, out = 0.03, skip = null, tones = ASHLAR, joint = JOINT, damp = 0 } = {}) {
  const rows = Math.max(1, Math.round((y1 - y0) / row));
  const at = (a, y, d) => [Math.cos(a) * (R(y) + d), y, Math.sin(a) * (R(y) + d)];
  K.of(SKIN.STONE);
  for (let r = 0; r < rows; r++) {
    const [a0, a1] = [y0 + ((y1 - y0) * r) / rows, y0 + ((y1 - y0) * (r + 1)) / rows];
    for (let k = 0; k < per; k++) {
      const w = [k, k + 1].map((q) => ((q + (r % 2) * 0.5 + (h1(q % per, seed, r) - 0.5) * 0.28) / per) * TAU);
      const m = (w[0] + w[1]) / 2;
      if (skip && skip(m, (a0 + a1) / 2)) continue;
      const d = out * (0.6 + h1(k, seed, r + 40) * 0.8);
      const tone = pick(tones, k, seed, r + 60);
      const c = h1(k, seed, r + 80) < (damp - a0) / 0.8 ? greened(tone, h1(k, seed, r + 170)) : tone;
      K.next();
      for (const [s, e, lo, hi] of [[w[0], m, 1, 0], [m, w[1], 0, 1]]) {
        const [p, q] = [s + (lo ? 0.007 : 0), e - (hi ? 0.007 : 0)];
        const norms = [p, q, q, p].map((v) => [Math.cos(v), 0, Math.sin(v)]);
        K.face([at(p, a0 + 0.008, d), at(q, a0 + 0.008, d), at(q, a1 - 0.008, d), at(p, a1 - 0.008, d)], [Math.cos((p + q) / 2), 0, Math.sin((p + q) / 2)], c, { rims: [1, hi, 1, lo], norms });
      }
    }
  }
  // The mortar behind, seen in the joints alone.
  K.next();
  for (let k = 0; k < per * 2; k++) {
    const [a, b] = [(k / (per * 2)) * TAU, ((k + 1) / (per * 2)) * TAU];
    if (!skip || !skip((a + b) / 2, y0 + 0.01)) K.face([at(a, y0, -0.004), at(b, y0, -0.004), at(b, y1, -0.004), at(a, y1, -0.004)], [Math.cos(a), 0, Math.sin(a)], joint);
  }
  K.of();
}
/** A dressed stone through two corners, every edge struck off; `skip` leaves its foot out. */
export function dressed(K, x0, y0, z0, x1, y1, z1, color, { b = 0.04, foot = true, stuff = SKIN.STONE } = {}) {
  const ring = (e, y) => [[x0 + e, z0], [x1 - e, z0], [x1, z0 + e], [x1, z1 - e], [x1 - e, z1], [x0 + e, z1], [x0, z1 - e], [x0, z0 + e]].map(([x, z]) => [x, y, z]);
  const lid = [[x0 + b, z0 + b], [x1 - b, z0 + b], [x1 - b, z1 - b], [x0 + b, z1 - b]].map(([x, z]) => [x, y1, z]);
  const [P, Q, m] = [ring(b, y0), ring(b, y1 - b), [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]];
  const f = (F, rims) => K.face(F, sub(F.reduce((s, p) => go(s, p, 1 / F.length), [0, 0, 0]), m), color, { rims });
  K.next();
  K.of(stuff);
  for (let k = 0; k < 8; k++) f([P[k], P[(k + 1) % 8], Q[(k + 1) % 8], Q[k]], [0, 1, 1, 1]);
  for (let k = 0; k < 4; k++) {
    f([Q[k * 2], Q[k * 2 + 1], lid[(k + 1) % 4], lid[k]], [1, 1, 1, 1]);
    f([Q[k * 2 + 1], Q[(k * 2 + 2) % 8], lid[(k + 1) % 4]], [1, 1, 1]);
  }
  K.face(lid, UP, color, { rims: [1, 1, 1, 1] });
  if (foot) K.face(P, [0, -1, 0], shade(color, 0.7));
  K.of();
}
/** Moss in a cushion on (x, y, z), `r` across its half (or [rx, rz]). */
export function mossy(K, [x, y, z], r, seed = 1, h = 0.07) {
  K.next();
  K.of(SKIN.LEAF).mound(x, z, r, h, [MOSS[3], MOSS[2], MOSS[4], MOSS[3]], { seed, rings: 2, sides: 9, y: y - 0.004, rough: 0.55, hem: 0.006 });
  K.of();
}
/** The ivy of the house, black-green. */
export const IVY = [MOSS[0], MOSS[0], MOSS[1], MOSS[2], MOSS[3], MOSS[4]];
/** Iron that has stood in water: dark, and red where it has gone. */
export const rusty = (seed, ramp = IRON, some = 0.3) => (t, j = 0) => (h1(Math.floor(t * 9) * 7 + j, seed, 31) < some ? mix(RUST[2], ramp[3], 0.35) : ramp[h1(j, seed, Math.floor(t * 9) + 40) > 0.5 ? 3 : 2]);
/** An adzed timber of the house's black oak. */
export const beam = (K, a, b, w, h = w, o = {}) => K.bar(a, b, w, h, o.color ?? WOOD[3], { stuff: SKIN.WOOD, end: WOOD[4], ...o });
/** A chapel window's outline from its right foot over the point to its left, `hw` its half width and `tall` to its point, from y0: `n` steps to each side of the head. */
export const gothic = (hw, tall, y0 = 0, n = 5, jamb = 1) => gothicPath(hw, tall - hw * 1.5, 1.625, { jamb, n, y0 });
/** How wide such an opening stands at y, from its middle; less than nothing over its point. */
export const gapeAt = (hw, tall, y) => {
  const o = y - (tall - hw * 1.5);
  return o <= 0 ? hw : Math.sqrt(Math.max(0, (hw * 1.625) ** 2 - o * o)) - hw * 0.625;
};

/* ------------------------------------------------------------ the Duke's sign ------------------------------------------------------------ */

/**
 * The Duke's sign on a face: the ring of a sun gone out and nine rays about it, one straight up. `place(u, v, d)` puts a
 * point of it, d before the face; `r` is its half width, near enough. `deep` is how far it stands out (0 for paint and
 * thread), `core` the black of the sun itself.
 */
export function sun(K, place, r, color, { deep = 0.03, sides = 18, stuff = SKIN.BRASS, core = null, lift = 0.006, spin = Math.PI / 2 } = {}) {
  const n = unit(sub(place(0, 0, 1), place(0, 0, 0)));
  const at = (a, q, d = 0) => place(Math.cos(a) * q * r, Math.sin(a) * q * r, d + lift);
  const o = at(0, 0);
  const slant = (P, s) => go(n, sub(P.reduce((m, p) => go(m, p, 1 / P.length), [0, 0, 0]), o), s / r);
  K.next();
  K.of(stuff);
  for (let k = 0; k < sides; k++) {
    const [a, b] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    if (!deep) {
      K.face([at(a, 0.52), at(b, 0.52), at(b, 0.72), at(a, 0.72)], n, color);
      continue;
    }
    const [P, Q] = [[at(a, 0.73), at(b, 0.73), at(b, 0.62, deep), at(a, 0.62, deep)], [at(a, 0.51), at(b, 0.51), at(b, 0.62, deep), at(a, 0.62, deep)]];
    K.face(P, slant(P, 1), color);
    K.face(Q, slant(Q, -1), shade(color, 0.84));
  }
  for (let k = 0; k < 9; k++) {
    const a = spin + (k / 9) * TAU;
    if (!deep) K.face([at(a - 0.17, 0.78), at(a + 0.17, 0.78), at(a, 1.14)], n, color);
    else for (const s of [-1, 1]) K.face([at(a + s * 0.18, 0.77), at(a, 0.77, deep), at(a, 1.15)], go(n, sub(at(a + s * 0.6, 1), at(a, 1)), 0.8 / r), s > 0 ? color : shade(color, 0.8));
  }
  if (core != null) K.face(Array.from({ length: 12 }, (_, k) => at((k / 12) * TAU, 0.53, -0.003)), n, core, { stuff: SKIN.DARK });
  K.of();
}

/* ------------------------------------------------------------ people in stone ------------------------------------------------------------ */

const MARMOR = { stuff: SKIN.MARBLE };
/** Cloth cut in stone about an upright: `rows` list [y, rx, rz, x, z, how deep its folds are]. */
export function drapery(K, rows, ramp, { sides = 24, folds = 8, from = 0, to = 1, phase = 0, side = 1, stuff = SKIN.MARBLE } = {}) {
  const deep = (i, j) => Math.sin(((from + ((to - from) * i) / sides) * TAU + phase + j * 0.06) * folds);
  shell(K, sides, rows.length - 1, (i, j) => {
    const [y, rx, rz, cx = 0, cz = 0, f = 0] = rows[j];
    const a = (from + ((to - from) * i) / sides) * TAU;
    const e = 1 + (f * deep(i, j)) / Math.max(rx, rz);
    return [cx + Math.cos(a) * rx * e, y, cz + Math.sin(a) * rz * e];
  }, null, { stuff, wrap: to - from > 0.99, side, smooth: 0.8, paint: (i, j) => mix(ramp[1], ramp[4], Math.max(0, Math.min(1, 0.7 + deep(i, j) * 0.38 * Math.min(1, (rows[j][5] ?? 0) * 18)))) });
}
/** A mourner in marble on `at`, `s` times life, looking along +z: her veil down, her face in her hands. */
export function mourner(K, at, s = 1, { ramp = MARBLE, yaw = 0 } = {}) {
  K.in(at, { yaw, size: s }, () => {
    drapery(K, [[0, 0.57, 0.54, 0, 0, 0.05], [0.07, 0.53, 0.5, 0, 0, 0.055], [0.42, 0.43, 0.41, 0, 0, 0.045], [0.82, 0.35, 0.33, 0, 0, 0.03], [1.12, 0.29, 0.25, 0, 0, 0.014], [1.38, 0.33, 0.25, 0, 0.02, 0.006], [1.6, 0.32, 0.21, 0, 0.05], [1.74, 0.15, 0.14, 0, 0.11]], ramp);
    // The girdle, and its end hanging.
    K.turn([0, 1.08, 0], 'y', [[0.295, 0], [0.315, 0.025, ramp[5]], [0.3, 0.06, ramp[4]]], { sides: 14, squash: 0.88, ...MARMOR });
    K.line([[0.04, 1.1, 0.27], [0.05, 0.86, 0.33], [0.03, 0.56, 0.41]], 0.02, ramp[5], { sides: 4, ...MARMOR });
    // Her head bowed, and the veil over it, open before her face and down behind to her knees.
    K.orb([0, 1.88, 0.17], [0.155, 0.2, 0.17], ramp[3], { rows: 5, sides: 8, ...MARMOR });
    const V = [[2.17, 0.03, 0.08, 0], [2.1, 0.16, 0.09, 0], [1.93, 0.215, 0.1, 0.004], [1.73, 0.235, 0.04, 0.012], [1.52, 0.35, -0.03, 0.02], [1.18, 0.38, -0.05, 0.035], [0.8, 0.42, -0.07, 0.045], [0.44, 0.47, -0.09, 0.05]];
    const gap = [0, 0.08, 0.13, 0.15, 0.2, 0.27, 0.3, 0.32];
    const veil = (side, rows, inn) => shell(K, 14, rows, (i, j) => {
      const [y, r, cz, f] = V[j];
      const a = (0.25 + gap[j] + ((1 - gap[j] * 2) * i) / 14) * TAU;
      const e = r - inn + f * Math.sin(i * 2.1 + 0.6);
      return [Math.cos(a) * e, y - (j === 7 ? Math.abs(i - 7) * 0.02 : 0), cz + Math.sin(a) * e];
    }, null, { ...MARMOR, smooth: 0.8, side, paint: (i, j) => (inn ? ramp[0] : mix(ramp[1], ramp[5], 0.66 + Math.sin(i * 2.1 + 0.6) * 0.3 * Math.min(1, V[j][3] * 40))) });
    veil(-1, 7, 0);
    veil(1, 4, 0.016);
    for (const q of [-1, 1]) {
      // The arm out and up again, its sleeve fallen back from it, and the fingers over her eyes.
      limb(K, curve([[q * 0.29, 1.56, 0.06], [q * 0.42, 1.24, 0.24], [q * 0.3, 1.42, 0.38], [q * 0.12, 1.72, 0.36]], 2), (t) => 0.105 - t * 0.05 + (t > 0.3 && t < 0.6 ? 0.03 : 0), (t, a, m) => mix(ramp[2], ramp[5], 0.55 + m[1] * 0.4), { sides: 7, capB: ramp[3], smooth: 0.85, ...MARMOR });
      K.cloth(3, 2, (i, j) => [q * (0.42 - i * 0.075), 1.24 + i * 0.05 - j * (0.2 - i * 0.045), 0.27 + i * 0.04 - j * 0.03], ramp[3], { thin: 0.02, out: [q, 0, 0.6], ...MARMOR });
      K.box(q * 0.02, 1.72, 0.33, q * 0.13, 1.84, 0.385, ramp[4], { skip: 'n', ...MARMOR });
      for (let k = 0; k < 4; k++) K.line([[q * (0.032 + k * 0.03), 1.82, 0.36], [q * (0.03 + k * 0.033), 1.93, 0.345], [q * (0.036 + k * 0.034), 2.02 - Math.abs(k - 1.4) * 0.018, 0.295]], 0.0165, ramp[5], { sides: 3, ...MARMOR });
    }
  });
}

/* ------------------------------------------------------------ plate ------------------------------------------------------------ */

/** A closed helm, its neck at `at`: a bowl, a visor drawn to a keel with the sights cut in it, a comb. */
export function helm(K, at, P, { stuff = SKIN.IRON, dark = 0x08070a, comb = true } = {}) {
  const M = { stuff };
  K.in(at, 0, () => {
    K.turn([0, 0, 0], 'y', [[0.15, 0], [0.18, 0.13, P[3]], [0.18, 0.28, P[4]], [0.14, 0.4, P[4]], [0.05, 0.47, P[5]], [0, 0.475, P[5]]], { sides: 10, ...M });
    K.next();
    for (const s of [-1, 1]) {
      const f = (Q, out, c, o) => K.face(Q.map(([x, y, z]) => [s * x, y, z]), [s * out[0], out[1], out[2]], c, { stuff, ...o });
      f([[0.165, 0.03, 0.04], [0, 0.0, 0.215], [0, 0.18, 0.285], [0.187, 0.18, 0.05]], [1, 0, 1], P[3], { rims: [1, 1, 1, 1] });
      f([[0.187, 0.18, 0.05], [0, 0.18, 0.285], [0, 0.215, 0.26], [0.186, 0.215, 0.05]], [1, 0, 1], dark, { stuff: SKIN.DARK });
      f([[0.186, 0.215, 0.05], [0, 0.215, 0.26], [0, 0.34, 0.165], [0.165, 0.34, 0.03]], [1, 0.5, 1], P[4], { rims: [1, 1, 0, 1] });
      for (let k = 0; k < 3; k++) f([[0.035 + k * 0.034, 0.06, 0.2 - k * 0.036], [0.048 + k * 0.034, 0.06, 0.187 - k * 0.036], [0.048 + k * 0.034, 0.13, 0.217 - k * 0.042], [0.035 + k * 0.034, 0.13, 0.23 - k * 0.042]].map(([x, y, z]) => [x, y, z + 0.016]), [1, 0, 1], dark, { stuff: SKIN.DARK });
    }
    if (comb) sawn(K, steps(6, (t) => [-0.17 + t * 0.32, 0.36 + Math.sin(t * Math.PI) * 0.16]), (a, b, d) => [d, b, a], -0.016, 0.016, P[4], { stuff, skip: (k) => k === 6 });
  });
}
/** Breast and back with their keel, gorget, belt and hoops of skirt: the trunk of a harness, its waist at `at`, 0.72 to the neck. */
export function harness(K, at, P, { stuff = SKIN.IRON, skirt = 3, belt = WOOD[3] } = {}) {
  const M = { stuff };
  K.in(at, 0, () => {
    const R = [0.21, 0.25, 0.32, 0.28, 0.13];
    limb(K, [[0, 0, 0], [0, 0.17, 0.02], [0, 0.4, 0.03], [0, 0.58, 0.01], [0, 0.68, 0]], (t, q) => { const f = Math.abs(Math.cos(q)); return R[Math.round(t * 4)] * (f > 0.9 ? (Math.cos(q) > 0 ? 0.93 : 0.7) : 1 - f * 0.18); }, (t, q, n) => P[n[1] > 0.3 ? 4 : 3], { sides: 12, up: Z, smooth: 0.55, ...M });
    K.turn([0, 0.64, 0], 'y', [[0.18, 0], [0.145, 0.05, P[4]], [0.13, 0.12, P[2]]], { sides: 10, ...M });
    K.turn([0, -0.02, 0], 'y', [[0.24, 0], [0.255, 0.02, belt], [0.255, 0.065, belt], [0.235, 0.08, shade(belt, 0.8)]], { sides: 12, squash: 0.8, stuff: stuff === SKIN.IRON ? SKIN.LEATHER : stuff });
    if (skirt) K.turn([0, -skirt * 0.09, 0], 'y', [[0.3, 0], ...Array.from({ length: skirt }, (_, k) => [[0.29 - k * 0.018, (k + 1) * 0.09 - 0.012, P[k % 2 ? 4 : 3]], [0.3 - k * 0.018, (k + 1) * 0.09 - 0.012, P[1]]]).flat().slice(0, -1)], { sides: 12, squash: 0.8, smooth: false, ...M });
  });
}
/** The plates of one shoulder, `s` its side, the joint at `at`. */
export function pauldron(K, at, s, P, stuff = SKIN.IRON) {
  for (const [y, r, x, c] of [[-0.1, 0.17, 0.02, 3], [-0.01, 0.19, 0.01, 4], [0.07, 0.175, -0.02, 5]]) K.orb([at[0] + s * x, at[1] + y - 0.05, at[2]], [r, 0.12, r * 0.95], P[c], { rows: 3, sides: 8, from: 0.44, stuff });
}

/** A gauntlet shut on something at `at` that runs along `f`; `n` is the way its knuckles look. */
export function fist(K, at, f, n, s, color, stuff = SKIN.IRON) {
  const u = unit(f);
  const v = unit(cross(u, unit(n)));
  const p = (a, b, c) => go(go(go(at, u, a * s), v, b * s), unit(n), c * s);
  K.next();
  K.of(stuff);
  for (let k = 0; k < 4; k++) {
    const [a, b] = [-0.055 + k * 0.028, -0.029 + k * 0.028];
    K.face([p(a, -0.055, 0.045), p(b, -0.055, 0.045), p(b, 0.02, 0.062), p(a, 0.02, 0.062)], n, k % 2 ? color : shade(color, 0.86));
    K.face([p(a, 0.02, 0.062), p(b, 0.02, 0.062), p(b, 0.06, 0.02), p(a, 0.06, 0.02)], go(n, v, 1), shade(color, k % 2 ? 0.92 : 0.8));
  }
  for (const [e, q] of [[-0.057, -1], [0.057, 1]]) K.face([p(e, -0.055, 0.045), p(e, 0.02, 0.062), p(e, 0.06, 0.02), p(e, 0.05, -0.05), p(e, -0.055, -0.045)], go([0, 0, 0], u, q), shade(color, 0.8));
  K.face([p(-0.057, -0.055, 0.045), p(0.057, -0.055, 0.045), p(0.057, -0.055, -0.045), p(-0.057, -0.055, -0.045)], go([0, 0, 0], v, -1), shade(color, 0.76));
  K.of();
}
/**
 * One of the Duke's guard in full harness, his feet at y 0 and 1.86 high, looking along +z, both hands on the sword he
 * holds point down before him. `P` is a ramp, dark to light; `cape` hangs a cloak behind him.
 */
export function guard(K, P, { stuff = SKIN.MARBLE, cape = true, steel = P[4] } = {}) {
  const M = { stuff };
  for (const s of [-1, 1]) {
    K.turn([s * 0.16, 0, 0.02], 'y', [[0.1, 0], [0.085, 0.09, P[3]], [0.115, 0.26, P[4]], [0.095, 0.4, P[4]], [0.13, 0.44, P[5]], [0.13, 0.52, P[4]], [0.11, 0.57, P[3]], [0.14, 0.78, P[4]]], { sides: 8, ...M });
    K.hexa([[-0.08, 0, -0.07], [0.08, 0, -0.07], [0.04, 0, 0.28], [-0.04, 0, 0.28], [-0.06, 0.13, -0.05], [0.06, 0.13, -0.05], [0.03, 0.05, 0.26], [-0.03, 0.05, 0.26]].map(([x, y, z]) => [s * 0.17 + x + (z > 0 ? s * 0.03 : 0), y, z]), P[4], { skip: 'n', ...M });
  }
  harness(K, [0, 0.92, 0], P, { stuff, belt: stuff === SKIN.IRON ? WOOD[3] : P[5] });
  for (const s of [-1, 1]) {
    pauldron(K, [s * 0.36, 1.42, 0], s, P, stuff);
    limb(K, [[s * 0.38, 1.38, 0], [s * 0.45, 1.12, 0.08], [s * 0.32, 1.02, 0.26], [s * 0.09, 1.09, 0.38]], (t) => 0.095 - t * 0.025, P[3], { sides: 7, ...M });
    K.orb([s * 0.45, 1.11, 0.08], 0.1, P[5], { rows: 4, sides: 7, ...M });
    fist(K, [s * 0.02, 1.11 - s * 0.05, 0.41], UP, [s * 0.5, 0.1, 1], 1.2, P[4], stuff);
  }
  helm(K, [0, 1.56, 0], P, M);
  // The sword.
  const [z, y1] = [0.41, 0.98];
  K.next();
  for (const s of [-1, 1]) for (const x of [-1, 1]) K.of(stuff, UP).face([[0, 0.0, z + s * 0.01], [x * 0.045, 0.13, z], [x * 0.06, y1, z], [0, y1, z + s * 0.025]], [x * 0.4, 0, s], x > 0 ? shade(steel, 1.08) : steel, { rims: [0, 1, 0, 0] });
  K.of();
  K.bar([-0.24, y1, z], [0.24, y1, z], 0.055, 0.055, P[5], M);
  K.orb([0, 1.28, z], 0.055, P[5], { rows: 4, sides: 7, ...M });
  if (!cape) return;
  for (const inside of [0, 1]) shell(K, 10, 4, (i, j) => {
    const t = j / 4;
    const a = (0.53 + 0.44 * (i / 10)) * TAU;
    const r = 0.3 + t * 0.2 + Math.sin(i * 1.9) * 0.03 * t - inside * 0.016;
    return [Math.cos(a) * r * 1.12, 1.5 - t * 1.46, -0.02 + Math.sin(a) * r];
  }, null, { ...M, smooth: 0.8, side: inside ? 1 : -1, paint: (i) => (inside ? P[1] : mix(P[1], P[4], 0.6 + Math.sin(i * 1.9) * 0.34)) });
}

/* ------------------------------------------------------------ hedge and thorn ------------------------------------------------------------ */

/** The box of the maze, dark to light. */
export const BOX = [0x0f1a10, 0x17261a, 0x223823, 0x31502f, 0x466a3e, 0x648a54];
/** Leaves over a grown form: `at(i, j)` its grid of `nu` round by `nv` up, as `limb` and `blobby` give it back; `n` leaves, `size` long. `side` -1 for a grid that runs the other way. */
export function clad(K, at, nu, nv, n, seed, { size = 0.17, tones = BOX, side = 1, lift = 0.01, wide = 0.72 } = {}) {
  K.of(SKIN.LEAF);
  for (let k = 0; k < n; k++) {
    const q = (i) => h1(k, seed, i + 200);
    const [u, v] = [((k * 0.618034 + q(1) * 0.08) % 1) * nu, ((k * 0.7548777 + q(2) * 0.08) % 1) * nv];
    const [i, j] = [Math.floor(u), Math.min(nv - 1, Math.floor(v))];
    const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    const p = lerp3(lerp3(a, b, u - i), lerp3(d, c, u - i), v - j);
    const o = cross(sub(d, a), sub(b, a));
    const e = cross(sub(c, b), sub(c, d));
    const n0 = unit(go([0, 0, 0], go(o, e, 1), side));
    if (!Number.isFinite(n0[0]) || (Math.abs(n0[0]) + Math.abs(n0[1]) + Math.abs(n0[2])) < 0.1) continue;
    const lie = unit([n0[0] + (q(3) - 0.5) * 0.9, n0[1] + 0.3 + (q(4) - 0.5) * 0.5, n0[2] + (q(5) - 0.5) * 0.9]);
    const w = q(6) * TAU;
    const f = unit(cross(cross(lie, [Math.cos(w), Math.sin(w) * 0.8 - 0.35, Math.cos(w * 1.7 + 1)]), lie));
    const s = size * (0.72 + q(7) * 0.56);
    const t = 1.9 + Math.max(0, n0[1]) * 1.3 + q(8) * 1.7;
    K.next();
    blade(K, go(go(p, n0, lift + q(9) * 0.03), f, -s * 0.4), f, lie, s, s * wide, mix(tones[Math.floor(t)], tones[Math.min(5, Math.floor(t) + 1)], t % 1), 0.12);
  }
  K.of();
}
/** One of the black roses of the maze at p, `r` across its half, open along `n`: red only where light comes through it. */
export function blackrose(K, p, n, r, seed = 0) {
  n = unit(n);
  const u = unit(cross(n, Math.abs(n[1]) > 0.8 ? [1, 0, 0] : UP));
  const v = cross(n, u);
  const spin = h1(seed, 7) * TAU;
  const at = (a, q, h) => go(go(go(p, n, h * r), u, Math.cos(a) * q * r), v, Math.sin(a) * q * r);
  K.next();
  K.of(SKIN.LEAF, n);
  for (const [m, turn, w, q, c] of [[5, 0, 0.64, [[0.14, 0.1], [0.86, 0.26], [1.04, 0.08]], VELVET[3]], [5, 0.5, 0.6, [[0.1, 0.2], [0.58, 0.46], [0.7, 0.38]], VELVET[2]]]) for (let k = 0; k < m; k++) {
    const a = spin + ((k + turn) / m) * TAU;
    K.face([at(a, ...q[0]), at(a - w, ...q[1]), at(a, ...q[2]), at(a + w, ...q[1])], go(go(n, u, Math.cos(a) * 0.2), v, Math.sin(a) * 0.2), k % 2 ? c : shade(c, 1.16), { rims: [0, 1, 1, 0], tones: [0.5, 1, 1.24, 1] });
  }
  const ring = Array.from({ length: 4 }, (_, k) => at(spin + (k / 4) * TAU, 0.3, 0.32));
  for (let k = 0; k < 4; k++) K.face([ring[k], ring[(k + 1) % 4], at(spin + ((k + 1.5) / 4) * TAU, 0.1, 0.66)], sub(ring[k], p), VELVET[k % 2 ? 2 : 1]);
  K.of();
}
/** The dark inside of a clipped bush, and leaves on it: `pts` its line, `r(t)` how thick, `n` leaves. */
export function clipped(K, pts, r, n, seed, { sides = 9, size = 0.17, capA = BOX[1], capB = BOX[3] } = {}) {
  const at = limb(K, pts, (t, q) => (typeof r === 'function' ? r(t) : r) * (0.93 + 0.1 * Math.sin(q * 3 + t * 7 + seed)), (t, q, m) => BOX[m[1] > 0.4 ? 3 : m[1] > -0.2 ? 2 : 1], { sides, capA, capB, stuff: SKIN.LEAF, smooth: 0.4 });
  clad(K, at, sides, pts.length - 1, n, seed, { size, side: -1 });
  return at;
}

/* ------------------------------------------------------------ the beasts on the roofs ------------------------------------------------------------ */

/** A gargoyle at `at`, crouched on its fists with its wings shut, looking along +z before `turn`; `size` 1 is a metre high. Its eyes are lit. */
export function gargoyle(K, G, at, turn = 0, size = 1, ramp = SLATE, seed = 1) {
  const o = { yaw: 0, ...(typeof turn === 'number' ? { yaw: turn } : turn), size };
  const S = { stuff: SKIN.STONE };
  const tone = (t, q, n) => mix(ramp[2], ramp[5], Math.max(0, Math.min(1, 0.4 + n[1] * 0.42)));
  K.in(at, o, () => {
    // Haunch, back and neck in one.
    limb(K, [[0, 0.16, -0.26], [0, 0.34, -0.2], [0, 0.52, 0], [0, 0.6, 0.18], [0, 0.66, 0.32]], (t, q) => [0.14, 0.24, 0.23, 0.16, 0.11][Math.round(t * 4)] * (Math.abs(Math.sin(q)) > 0.7 ? 1.05 : 0.95), tone, { sides: 8, capA: ramp[2], smooth: 0.7, ...S });
    // Skull, muzzle, a jaw let down.
    limb(K, [[0, 0.74, 0.2], [0, 0.77, 0.34], [0, 0.73, 0.5], [0, 0.7, 0.62]], (t) => [0.1, 0.135, 0.09, 0.05][Math.round(t * 3)], tone, { sides: 7, capA: ramp[3], capB: ramp[2], smooth: 0.6, ...S });
    K.bar([0, 0.64, 0.36], [0, 0.57, 0.56], 0.12, 0.045, ramp[3], { to: [0.5, 0.7], ...S });
    for (const s of [-1, 1]) {
      K.turn([s * 0.075, 0.84, 0.26], [s * 0.5, 1, -0.7], [[0.034, 0], [0.026, 0.1, ramp[4]], [0, 0.24, ramp[5]]], { sides: 5, ...S });
      K.bar([s * 0.03, 0.8, 0.45], [s * 0.12, 0.83, 0.37], 0.04, 0.03, ramp[4], { ...S, skip: 'nf' });
      for (const [z, y] of [[0.52, 0.675], [0.58, 0.665]]) K.turn([s * 0.045, y, z], [0, -1, 0], [[0.013, 0], [0, 0.05, BONE[4]]], { sides: 3, stuff: SKIN.BONE });
      // Thighs, forelegs, claws over the edge.
      limb(K, [[s * 0.15, 0.32, -0.2], [s * 0.26, 0.38, 0.0], [s * 0.27, 0.16, 0.02], [s * 0.27, 0.04, 0.08]], (t) => [0.12, 0.13, 0.08, 0.06][Math.round(t * 3)], tone, { sides: 6, ...S });
      limb(K, [[s * 0.14, 0.56, 0.12], [s * 0.2, 0.32, 0.2], [s * 0.14, 0.04, 0.27]], (t) => 0.085 - t * 0.03, tone, { sides: 6, ...S });
      for (const [x, z] of [[0.27, 0.12], [0.14, 0.3]]) for (let k = -1; k < 2; k++) K.bar([s * x + k * 0.04, 0.045, z], [s * x + k * 0.055, 0.0, z + 0.13], 0.04, 0.045, ramp[4], { to: [0.4, 0.4], ...S, skip: 'n' });
      // A shut wing: the arm up from the shoulder and the skin of it hung in points behind.
      const [w, tip] = [[s * 0.12, 0.6, -0.12], [s * 0.34, 1.0, -0.26]];
      K.line([w, [s * 0.3, 0.76, -0.12], tip], (t) => 0.036 - t * 0.012, ramp[4], { sides: 4, ...S });
      const F = [[s * 0.42, 0.5, -0.36], [s * 0.34, 0.24, -0.46], [s * 0.2, 0.14, -0.5]];
      let was = tip;
      K.of(SKIN.STONE);
      for (let k = 0; k < 3; k++) {
        const e = F[k];
        const m = go(lerp3(was === tip ? [s * 0.4, 0.74, -0.3] : was, e, 0.5), [0, 1, 0], 0.07);
        K.next();
        for (const b of [1, -1]) K.face([w, was, m, e].map((p) => go(p, [s, 0, 0.5], b * 0.008)), [s * b, 0, -0.35 * b], b > 0 ? ramp[2 + (k % 2)] : ramp[2], { rims: [0, 1, 1, 0] });
        was = e;
      }
      K.of();
    }
    K.line(curve([[0, 0.2, -0.4], [0.16, 0.06, -0.5], [0.36, 0.03, -0.34], [0.44, 0.03, -0.12]], 2), (t) => 0.05 - t * 0.035, ramp[3], { sides: 4, ...S });
  });
  if (G) G.in(at, o, () => { for (const s of [-1, 1]) G.orb([s * 0.078, 0.79, 0.44], [0.026, 0.02, 0.022], h1(seed, 3) > 0.5 ? FLAME : BLOOD, { rows: 3, sides: 5, stuff: SKIN.BARE }); });
}

/* ------------------------------------------------------------ candles, cloth, earth ------------------------------------------------------------ */

/** A dish of iron with the wax of three hundred years about its candle. `h` 0 for one burnt out. */
export function dish(K, G, [x, y, z], h, { r = 0.044, wide = 0.11, metal = IRON[3], seed = 1, sides = 6, fire } = {}) {
  K.turn([x, y, z], 'y', [[0.024, 0], [wide, 0.045, metal, SKIN.IRON], [wide * 0.86, 0.07, shade(metal, 1.2), SKIN.IRON], [r * 1.5, 0.085, 0xdac69e, SKIN.BONE], ...(h ? [] : [[0, 0.1, 0xf0e2c2, SKIN.BONE]])], { sides });
  // It has run over the lip and hung there.
  for (let k = 0; k < 2; k++) {
    const a = h1(k, seed, 51) * TAU;
    const f = [Math.cos(a), 0, Math.sin(a)];
    const p = go([x, y + 0.05, z], f, wide * 0.98);
    K.turn(go(p, UP, 0.02), [0, -1, 0], [[0.022, 0], [0.016, 0.07, 0xe6d6b0], [0, 0.12 + h1(k, seed, 52) * 0.16, 0xdac69e]], { sides: 4, stuff: SKIN.BONE });
  }
  if (h) taper(K, G, [x, y + 0.075, z], h, r, { sides, run: false, ...(fire ? { fire } : {}) });
}
/** A stain on a flat thing, laid by `place(a, b)` about its middle: an uneven round `r` across. */
export function stain(K, place, n, r, color, seed, { squash = 1, stuff = SKIN.CLOTH, m = 9 } = {}) {
  inlay(K, Array.from({ length: m }, (_, k) => { const a = (k / m) * TAU; const q = r * (0.62 + h1(k, seed, 61) * 0.52); return [Math.cos(a) * q, Math.sin(a) * q * squash]; }), place, n, color, { stuff });
}
/** Turned earth in a heap about (x, z): clods on it, and a stone or two. */
export function spoil(K, x, z, r, h, seed, { clods = 6, stretch = 1, tones = [EARTH[3], EARTH[2], EARTH[4], EARTH[3]] } = {}) {
  const on = (a, q, y) => [x + Math.cos(a) * r[0] * q, y, z + Math.sin(a) * r[1] * q];
  shell(K, 12, 4, (i, j) => {
    const a = (i / 12) * TAU;
    const t = j / 4;
    const q = [1, 0.86, 0.6, 0.3, 0][j] * (0.9 + h1(i % 12, seed, j) * 0.2);
    return on(a, q, h * stretch * (1 - (1 - t) ** 1.7) * (j < 4 ? 0.8 + h1(i % 12, seed, j + 7) * 0.34 : 0.95));
  }, null, { stuff: SKIN.EARTH, wrap: true, smooth: 0.2, paint: (i, j) => pick(tones, i % 12, seed, j) });
  for (let k = 0; k < clods; k++) {
    const a = k * 2.4 + seed;
    const q = 0.35 + h1(k, seed, 21) * 0.6;
    const s = 0.05 + h1(k, seed, 22) * 0.07;
    K.chunk(on(a, q, h * (1 - q ** 1.7) * 0.86 + s * 0.4), s * Math.min(1.4, Math.max(r[0], r[1]) * 1.4), k % 4 === 3 ? STONE[3] : pick(tones, k, seed, 3), { n: 6, seed: seed * 5 + k, stuff: k % 4 === 3 ? SKIN.STONE : SKIN.EARTH });
  }
}
