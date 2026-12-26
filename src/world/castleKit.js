import { ShapeUtils, Vector2 } from 'three';
import { hash3, mix, shade } from '../engine/voxel.js';
import { SKIN, pieces } from './joinery.js';
import { cross, go, len3, lerp3, sub, unit } from './cutKit.js';
import { TAU, trio } from './castleParts.js';
import { flame } from './furnish.js';

/**
 * What the pieces of Castle Sangrave (castleProps.js) share: the house's colours, its candles and chains, its roses and
 * ivy, its sign of a crescent in thorns, its books, and the joints of its stonework. A unit is a metre and y 0 the floor;
 * what stands against a wall has its back to -z.
 */

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

export const ASH = [0x2b2833, 0x403c4a, 0x56515f, 0x6d6776, 0x878090, 0xa7a0ac];
export const MARBLE = [0x67626f, 0x8b8692, 0xaeaab2, 0xcfcbce, 0xe8e4e2, 0xfaf6ee];
export const JET = [0x121017, 0x1f1b26, 0x2f2a38, 0x443d4e, 0x605869, 0x8a8292];
export const OAK = [0x1c1310, 0x2e1e18, 0x432c22, 0x5a3d2f, 0x75523f, 0x946d54];
export const SILVER = [0x434760, 0x656a83, 0x878da5, 0xa9afc4, 0xcdd2e1, 0xeef1fa];
export const GILT = [0x452e12, 0x72501e, 0xa1772a, 0xcb9d40, 0xe9c569, 0xfbe6a6];
export const VELVET = [0x2c080f, 0x4c0c18, 0x701022, 0x96182c, 0xba263a, 0xdc5062];
export const LINEN = [0x857c86, 0xaca3a4, 0xcbc2bc, 0xe2dad0, 0xf3ede2, 0xfdfaf3];
export const WAX = [0xb89f78, 0xdac69e, 0xf0e2c2, 0xfdf4dc];
export const LEAF = [0x101d14, 0x192c1c, 0x244026, 0x325632, 0x466f3e, 0x618b4e];
export const ROSE = [0x560812, 0x8a1020, 0xc01c30, 0xe83c4e, 0xff828a];
export const BONE = [0x6f6049, 0x938165, 0xb8a687, 0xd6c7a8, 0xebdfc6, 0xf9f2e2];
export const GOLDEN = [0x5a3418, 0x7c4a1e, 0x9a6226, 0xb47a30, 0x8a3a22];
export const RUST = [0x2a2024, 0x3e2a26, 0x5e3a2a, 0x865034];
export const BRICK = [0x5e2a20, 0x74341f, 0x8a4430, 0x6a2e24];
/** What gives light: a flame's body, its heart and its foot, and the red of the house. */
export const FLAME = 0xffc766;
export const HEART = 0xfff0c0;
export const EMBER = 0xff7a26;
export const RED = 0xff3048;

export const h1 = (i, s, k = 0) => hash3(i, k, s, 1901);
/** One of `list`, by dice. */
export const pick = (list, i, s, k = 0) => list[Math.floor(h1(i, s, k) * list.length)];
/** `n` values of t from 0 to 1. */
export const steps = (n, fn) => Array.from({ length: n + 1 }, (_, k) => fn(k / n, k));
export const UP = [0, 1, 0];
export const Z = [0, 0, 1];
/** Two ways across `n`, the first level where it can be, the second up from it. */
const flatOn = (n) => {
  const u = unit(cross(Math.abs(n[1]) > 0.9 ? [0, 0, -1] : UP, n));
  return [u, cross(n, u)];
};

/* ------------------------------------------------------------ stone ------------------------------------------------------------ */

/** Ashlar's shades for a ramp, and the mortar between them; `lift` takes them up or down it. */
export const ashlar = (ramp = ASH, lift = 0) => [1, 2, 2, 3, 1.5].map((k) => mix(ramp[Math.max(0, Math.min(5, Math.floor(k) + lift))], ramp[Math.max(0, Math.min(5, Math.ceil(k) + lift))], 0.5));
export const mortar = (ramp = ASH, lift = 0) => mix(ramp[Math.max(0, lift)], ramp[Math.min(5, 1 + lift)], 0.45);
/** A course round a block: `h` high from y, `o` broader than w by d, its upper edge struck off. */
export function string(K, w, d, y, h, o, color, { x = 0, z = 0, slope = 0.4, under = true, stuff = SKIN.STONE } = {}) {
  K.next();
  K.of(stuff);
  const ring = (e, yy) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * (w / 2 + e), yy, z + b * (d / 2 + e)]);
  const R = [ring(o, y), ring(o, y + h * (1 - slope)), ring(slope ? o * 0.4 : o, y + h)];
  for (let k = 0; k < 4; k++) {
    const i = (k + 1) % 4;
    const out = sub(lerp3(R[0][k], R[0][i], 0.5), [x, y, z]);
    K.face([R[0][k], R[0][i], R[1][i], R[1][k]], out, color, { rims: [1, 1, 1, 1] });
    if (slope) K.face([R[1][k], R[1][i], R[2][i], R[2][k]], [out[0], 1, out[2]], shade(color, 1.08), { rims: [1, 1, 1, 1] });
  }
  K.face(R[2], UP, shade(color, 1.05), { rims: [1, 1, 1, 1] });
  if (under) K.face(R[0], [0, -1, 0], shade(color, 0.6), {});
  K.of();
}
/** A block's sides alone, laid in courses `row` high with stones `long`; the joints are drawn, not cut, on faces nobody comes near. */
export const wallOf = (K, x0, y0, z0, x1, y1, z1, seed, { ramp = ASH, lift = 0, row = 0.55, long = 1.1, out = 0.03, ...o } = {}) => {
  K.masonry(x0, y0, z0, x1, y1, z1, ashlar(ramp, lift), { row, long, out, seed, mortar: mortar(ramp, lift), ends: false, ...o });
};
/** Carved leaves in a ring under a capital: `n` of them about (x, z), rising from y by `h`, curling from `r` out by `o`. */
export function leaves(K, [x, y, z], n, r, h, o, color, { spin = 0, wide = 0.9, squash = null, stuff = SKIN.STONE } = {}) {
  const w = ((TAU * r) / n) * wide * 0.5;
  for (let k = 0; k < n; k++) {
    const a = ((k + spin) / n) * TAU;
    // On a square block the leaves stand along its sides.
    const [f, reach] = squash ? squash(a) : [[Math.cos(a), 0, Math.sin(a)], r];
    const s = [-f[2], 0, f[0]];
    const at = (e, yy, t) => [x + f[0] * (reach + e) + s[0] * t, y + yy, z + f[2] * (reach + e) + s[2] * t];
    K.next();
    K.of(stuff, UP);
    const [A, B, C] = [[at(0, 0, -w * 0.7), at(0.02, 0, 0), at(0, 0, w * 0.7)], [at(o * 0.4, h * 0.6, -w), at(o * 0.55 + 0.03, h * 0.6, 0), at(o * 0.4, h * 0.6, w)], at(o + 0.02, h * 0.86, 0)];
    for (const q of [0, 1]) {
      const out = [f[0] + s[0] * (q ? 0.5 : -0.5), 0.1, f[2] + s[2] * (q ? 0.5 : -0.5)];
      K.face([A[q], A[q + 1], B[q + 1], B[q]], out, color, { tones: [0.7, 0.7, 1, 1] });
      K.face([B[q], B[q + 1], C], [out[0], -0.4, out[2]], shade(color, 1.1));
    }
  }
  K.of();
}

/* ------------------------------------------------------------ candles ------------------------------------------------------------ */

/** A candle's flame: a bright drop with a warm foot, `h` tall. */
export function lick(G, [x, y, z], h, r = h * 0.3) {
  G.turn([x, y, z], 'y', [[r * 0.6, 0], [r, h * 0.28, EMBER], [r * 0.7, h * 0.6, FLAME], [0, h, HEART]], { sides: 4, stuff: SKIN.BARE, spin: h1(Math.round(x * 90), Math.round(z * 90)) });
}
/** A candle `h` tall on (x, y, z), its wax run down about its foot. `sides` 5 is for the many, 7 for one seen close. */
export function taper(K, G, [x, y, z], h, r = 0.045, { sides = 6, lit = true, fire = Math.max(0.2, r * 3), run = true } = {}) {
  const P = run ? [[r * 1.7, 0], [r * 1.12, h * 0.14, WAX[0]], [r, h * 0.7, WAX[1]], [r * 0.96, h, WAX[3]]] : [[r, 0], [r, h, WAX[2]]];
  K.turn([x, y, z], 'y', [...P, [0, h - r * 0.4, 0xfff3d0]], { sides, stuff: SKIN.BONE });
  if (lit) lick(G, [x, y + h - r * 0.2, z], fire, Math.max(r * 0.8, fire * 0.26));
}
/** A fire's tongues on (x, z) from y, `h` tall. */
export const blaze = (G, at, h, r, seed, tongues = 3) => flame(G, at, h, r, [EMBER, 0xffa040, FLAME, HEART], { seed, tongues });

/** A chain from a to b: long links by turns flat and on edge. */
export function links(K, a, b, size, color, { stuff = SKIN.IRON, thick = 0.13 } = {}) {
  const L = len3(sub(b, a));
  const f = unit(sub(b, a));
  const n = Math.max(1, Math.round(L / (size * 0.8)));
  const w = [unit(cross(f, Math.abs(f[1]) > 0.9 ? Z : UP))];
  w.push(cross(f, w[0]));
  const [h, t] = [size * 0.46, size * thick];
  for (let k = 0; k < n; k++) {
    const p = go(a, f, (L * (k + 0.5)) / n);
    const [s, up] = [w[k % 2], w[1 - (k % 2)]];
    const at = (x, y) => go(go(p, s, x * size * 0.26), f, y * h);
    K.next();
    K.line([at(-1, -0.55), at(-1, 0.55), at(0, 1), at(1, 0.55), at(1, -0.55), at(0, -1), at(-1, -0.55)], t, color, { sides: 3, stuff, ends: false, up });
  }
}
/** A fine chain from a to b seen from far off: its links as slips of metal, turned a quarter each. */
export function fine(K, a, b, size, color, { stuff = SKIN.BRASS } = {}) {
  const L = len3(sub(b, a));
  const f = unit(sub(b, a));
  const n = Math.max(1, Math.round(L / (size * 0.86)));
  const u = unit(cross(f, Math.abs(f[1]) > 0.9 ? Z : UP));
  const w = [u, cross(f, u)];
  K.next();
  K.of(stuff);
  for (let k = 0; k < n; k++) {
    const p = go(a, f, (L * (k + 0.5)) / n);
    const [s, t] = [w[k % 2], w[1 - (k % 2)]];
    const [e, g] = [go(p, f, -size / 2), go(p, f, size / 2)];
    for (const q of [-1, 1]) for (const o of [-1, 1]) {
      const [x, y] = [go(p, s, q * size * 0.26), go(p, t, o * size * 0.1)];
      const out = go(go([0, 0, 0], s, q * 0.5), t, o);
      K.face([e, x, y], out, shade(color, o > 0 ? 1.06 : 0.84));
      K.face([g, x, y], out, shade(color, o > 0 ? 1.06 : 0.84));
    }
  }
  K.of();
}

/* ------------------------------------------------------------ roses, ivy, leaves ------------------------------------------------------------ */

/** A red rose `r` across its half at p, open along `n`: petals curled back about a heart still furled. `far` is one seen from far off. */
export function bloom(K, p, n, r, seed = 0, { far = false, sepals = false } = {}) {
  n = unit(n);
  const [u, v] = flatOn(n);
  const at = (a, q, h) => go(go(go(p, n, h * r), u, Math.cos(a) * q * r), v, Math.sin(a) * q * r);
  const spin = h1(seed, 7) * TAU;
  const deep = seed & 1;
  K.next();
  K.of(SKIN.LEAF, n);
  const petals = (m, turn, [q0, z0], [q1, z1], [q2, z2], w, color) => {
    for (let k = 0; k < m; k++) {
      const a = spin + ((k + turn) / m) * TAU;
      const out = go(go(n, u, Math.cos(a) * (z2 > z0 ? -0.2 : 0.6)), v, Math.sin(a) * (z2 > z0 ? -0.2 : 0.6));
      K.face([at(a, q0, z0), at(a - w, q1, z1), at(a, q2, z2), at(a + w, q1, z1)], out, k % 2 ? color : shade(color, 0.9), { rims: [0, 1, 1, 0], tones: [0.62, 1, 1.08, 1] });
    }
  };
  petals(5, 0, [0.16, 0.12], [0.9, 0.2], [1.02, 0.06], 0.62, mix(ROSE[2], ROSE[3], deep ? 0.1 : 0.45));
  if (!far) petals(4, 0.4, [0.1, 0.2], [0.6, 0.42], [0.68, 0.36], 0.72, ROSE[3]);
  // The heart of it.
  const ring = Array.from({ length: 4 }, (_, k) => at(spin + (k / 4) * TAU, 0.3, 0.3));
  for (let k = 0; k < 4; k++) K.face([ring[k], ring[(k + 1) % 4], at(spin + ((k + 1.5) / 4) * TAU, 0.12, 0.62)], sub(ring[k], p), k % 2 ? ROSE[2] : ROSE[1]);
  if (sepals) for (let k = 0; k < 3; k++) {
    const a = spin + (k / 3) * TAU + 0.4;
    K.face([at(a - 0.3, 0.6, 0), at(a, 1.5, -0.1), at(a + 0.3, 0.6, 0)], n, LEAF[4]);
  }
  K.of();
}
/** One leaf on p, lying to `n` and pointing along `f`: two halves about a rib, one-sided. */
export function blade(K, p, f, n, len, w, color, fold = 0.18) {
  const s = unit(cross(f, n));
  const m = go(go(p, f, len * 0.42), n, len * 0.05);
  const t = go(p, f, len);
  for (const q of [-1, 1]) K.face([p, go(go(m, s, (q * w) / 2), n, w * fold), t], go(n, s, -q * 0.25), q > 0 ? color : shade(color, 0.86));
}
/**
 * Ivy up a wall: a stem through `pts` and `count` leaves along it, lying against the face that looks along `n`
 * (or `n(p)`), `size` of a leaf.
 */
export function ivy(K, pts, n, count, seed, { size = 0.2, r = 0.02, tones = LEAF, wide = 0.22, stem = true } = {}) {
  if (stem) K.line(pts, (t) => r * (1.2 - t * 0.8), OAK[2], { sides: 3, stuff: SKIN.ROUGH, ends: false });
  K.of(SKIN.LEAF);
  for (let k = 0; k < count; k++) {
    const t = ((k + 0.5) / count) * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(t));
    const p = lerp3(pts[i], pts[i + 1], t - i);
    const o = unit(typeof n === 'function' ? n(p) : n);
    const f = unit(sub(pts[i + 1], pts[i]));
    const s = unit(cross(f, o));
    const e = (h1(k, seed) - 0.5) * 2;
    const way = unit([0, 1, 2].map((q) => s[q] * e * 1.6 + o[q] * 0.1 + (q === 1 ? -0.7 : 0)));
    const lie = unit(go(o, UP, 0.35));
    K.next();
    blade(K, go(go(p, s, e * wide), o, r + 0.01 + h1(k, seed, 1) * 0.04), way, lie, size * (0.7 + h1(k, seed, 2) * 0.6), size * 0.8, tones[2 + Math.floor(h1(k, seed, 3) * 3)]);
  }
  K.of();
}
/** Moss grown over an edge or a top: a low broken cushion on (x, y, z). */
export function moss(K, [x, y, z], r, seed = 1, h = 0.05) {
  K.next();
  K.of(SKIN.LEAF).mound(x, z, r, h, [LEAF[3], LEAF[2], LEAF[4]], { seed, rings: 2, sides: 8, y: y - 0.004, rough: 0.6, hem: 0.004 });
  K.of();
}
/** Fallen leaves lying about: `n` of them where `at(k)` puts them, [x, y, z]. */
export function litter(K, n, at, seed, { size = 0.15, tones = GOLDEN } = {}) {
  K.of(SKIN.LEAF);
  for (let k = 0; k < n; k++) {
    const a = h1(k, seed, 11) * TAU;
    K.next();
    const lie = unit([(h1(k, seed, 12) - 0.5) * 0.9, 1, (h1(k, seed, 13) - 0.5) * 0.9]);
    const f = unit(cross(cross(lie, [Math.cos(a), 0, Math.sin(a)]), lie));
    const s = size * (0.7 + h1(k, seed, 14) * 0.6);
    blade(K, go(at(k), f, -s / 2), f, lie, s, s * 0.62, tones[Math.floor(h1(k, seed, 15) * tones.length)]);
  }
  K.of();
}

/* ------------------------------------------------------------ the sign of the house ------------------------------------------------------------ */

/**
 * The house's crescent, its horns along `v`, about c on a face: `u` across, `v` up it, `r` across its half. `deep` metres
 * thick, or 0 where it is worked in cloth; `n` pieces to its bow.
 */
export function crescent(K, c, u, v, r, color, { deep = 0.05, n = 8, stuff = SKIN.BRASS, open = 0.55 } = {}) {
  const f = unit(cross(u, v));
  const [a0, a1] = [Math.PI / 2 + open, Math.PI / 2 + TAU - open];
  const at = (t, inner, h) => {
    const a = a0 + (a1 - a0) * t;
    const q = r * (1 - (inner ? Math.sin(t * Math.PI) ** 0.8 * 0.4 : 0));
    return go(go(go(c, u, Math.cos(a) * q), v, Math.sin(a) * q), f, h);
  };
  K.next();
  K.of(stuff, f);
  for (let k = 0; k < n; k++) {
    const [s, t] = [k / n, (k + 1) / n];
    K.face([at(s, 0, deep), at(t, 0, deep), at(t, 1, deep), at(s, 1, deep)], f, color, { rims: [1, 0, 1, 0] });
    if (!deep) continue;
    const m = sub(at((s + t) / 2, 0, 0), c);
    K.face([at(s, 0, 0), at(t, 0, 0), at(t, 0, deep), at(s, 0, deep)], m, shade(color, 0.86));
    K.face([at(s, 1, 0), at(t, 1, 0), at(t, 1, deep), at(s, 1, deep)], go([0, 0, 0], m, -1), shade(color, 0.72));
  }
  K.of();
}
/** The ring of thorns about it: a wreath `r` across its half, `n` thorns bent one way out of it. */
export function thorns(K, c, u, v, r, color, { n = 8, w = r * 0.09, long = r * 0.34, stuff = SKIN.BRASS, flat = false, sides = 4 } = {}) {
  const f = unit(cross(u, v));
  const at = (a, q, h = 0) => go(go(go(c, u, Math.cos(a) * q), v, Math.sin(a) * q), f, h);
  const m = Math.max(12, n * 2);
  K.next();
  if (flat) {
    K.of(stuff);
    for (let k = 0; k < m; k++) K.face([at((k / m) * TAU, r + w), at(((k + 1) / m) * TAU, r + w), at(((k + 1) / m) * TAU, r - w), at((k / m) * TAU, r - w)], f, color);
  } else K.line(steps(m, (t) => at(t * TAU, r * (1 + Math.sin(t * TAU * n * 0.5) * 0.02), w)), w, color, { sides, stuff, ends: false });
  K.of(stuff);
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * TAU;
    const T = at(a + 0.42 * (long / r), r + long, flat ? 0 : w);
    const e = (w * 1.5) / r;
    if (flat) K.face([at(a - e, r), at(a + e * 1.6, r), T], f, color);
    else for (const s of [-1, 1]) K.face([at(a - e, r, w), at(a + e * 2, r, w), T].map((p, i) => (i < 2 ? go(p, f, s * w * 0.7) : p)), go([0, 0, 0], f, s), color);
  }
  K.of();
}

/* ------------------------------------------------------------ worked on the flat ------------------------------------------------------------ */

/** A shape laid on something: `pts` its outline as [a, b], as hollow as it likes; `place(a, b)` puts it and `n` is the way it looks. */
export function inlay(K, pts, place, n, color, { stuff = SKIN.CLOTH } = {}) {
  K.next();
  K.of(stuff);
  for (const t of ShapeUtils.triangulateShape(pts.map(([a, b]) => new Vector2(a, b)), [])) K.face(t.map((i) => place(...pts[i])), n, color);
  K.of();
}
/** The same as a board or slab: d from `d0` to `d1`, `place(a, b, d)` puts it; `skip(k)` leaves out the edge after point k. */
export function sawn(K, pts, place, d0, d1, color, { stuff = SKIN.WOOD, back = true, skip = null, edge = shade(color, 0.9) } = {}) {
  const N = sub(place(0, 0, d1), place(0, 0, d0));
  inlay(K, pts, (a, b) => place(a, b, d1), N, color, { stuff });
  if (back) inlay(K, pts, (a, b) => place(a, b, d0), go([0, 0, 0], N, -1), color, { stuff });
  const turn = Math.sign(pts.reduce((s, p, k) => s + p[0] * pts[(k + 1) % pts.length][1] - p[1] * pts[(k + 1) % pts.length][0], 0));
  K.of(stuff);
  const o = place(0, 0, d0);
  for (let k = 0; k < pts.length; k++) {
    if (skip && skip(k)) continue;
    const [p, q] = [pts[k], pts[(k + 1) % pts.length]];
    const out = sub(place((q[1] - p[1]) * turn, (p[0] - q[0]) * turn, d0), o);
    K.face([place(...p, d0), place(...q, d0), place(...q, d1), place(...p, d1)], out, edge, { rims: [1, 1, 1, 1] });
  }
  K.of();
}
/** A stroke of the same along points, `w` wide or t => w. */
export function stroke(K, pts, w, place, n, color, { stuff = SKIN.CLOTH } = {}) {
  K.next();
  K.of(stuff);
  const m = pts.length - 1;
  const side = (k) => {
    const [a, b] = [pts[Math.max(0, k - 1)], pts[Math.min(m, k + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const e = (typeof w === 'function' ? w(k / m) : w) / 2;
    return [-1, 1].map((q) => place(pts[k][0] - (q * e * (b[1] - a[1])) / l, pts[k][1] + (q * e * (b[0] - a[0])) / l));
  };
  for (let k = 0; k < m; k++) { const [p, q] = [side(k), side(k + 1)]; K.face([p[0], p[1], q[1], q[0]], n, color); }
  K.of();
}
/**
 * A moulded frame: `path(e)` gives its line [x, y] drawn in by e, from the outside, and `prof` lists [e, z, color] from its
 * back edge over the front to where the picture is. `closed` for one that goes all the way round.
 */
export function framed(K, path, prof, { stuff = SKIN.BRASS, closed = true } = {}) {
  K.next();
  K.of(stuff);
  for (let b = 1; b < prof.length; b++) {
    const [[e0, z0], [e1, z1, c]] = [prof[b - 1], prof[b]];
    const [P, Q] = [path(e0), path(e1)];
    const far = path(Math.min(e0, e1) - 0.1);
    for (let k = 0; k < P.length - (closed ? 0 : 1); k++) {
      const i = (k + 1) % P.length;
      const out = unit([far[k][0] + far[i][0] - P[k][0] - P[i][0], far[k][1] + far[i][1] - P[k][1] - P[i][1], 0]);
      K.face([[...P[k], z0], [...P[i], z0], [...Q[i], z1], [...Q[k], z1]], [out[0] * (z1 - z0), out[1] * (z1 - z0), e1 - e0], c, { rims: [1, 0, 1, 0] });
    }
  }
  K.of();
}
/** The line of an oblong frame, `hw` by `hh` across its halves about (0, y). */
export const oblong = (hw, hh, y = 0) => (e) => [[-hw + e, y - hh + e], [hw - e, y - hh + e], [hw - e, y + hh - e], [-hw + e, y + hh - e]];

/* ------------------------------------------------------------ silver on a table ------------------------------------------------------------ */

/** A branched candlestick on (x, y, z), `h` to the pans of its arms: `n` arms `reach` long about one candle in the middle. */
export function branches(K, G, [x, y, z], h, { n = 4, reach = 0.3, ramp = SILVER, foot = 0.17, wax = 0.24, r = 0.034, sides = 7, seed = 1, spin = 0.12 } = {}) {
  const M = SKIN.BRASS;
  const s = foot / 0.17;
  K.turn([x, y, z], 'y', [[foot, 0], [foot * 0.94, 0.03 * s, ramp[2], M], [foot * 0.36, 0.07 * s, ramp[3], M], [0.024 * s, h * 0.3, ramp[4], M], [0.055 * s, h * 0.4, ramp[3], M], [0.022 * s, h * 0.52, ramp[4], M], [0.03 * s, h * 0.92, ramp[3], M], [0.075 * s, h + 0.06 * s, ramp[4], M], [0, h + 0.05 * s, ramp[2], M]], { sides });
  taper(K, G, [x, y + h + 0.055 * s, z], wax * 1.25, r, { sides: 5, run: false });
  for (let k = 0; k < n; k++) {
    const a = ((k + spin) / n) * TAU;
    const [c, d] = [Math.cos(a), Math.sin(a)];
    const at = (q, yy) => [x + c * q, y + yy, z + d * q];
    K.line([at(0.02, h * 0.62), at(reach * 0.5, h * 0.52), at(reach * 0.95, h * 0.66), at(reach, h * 0.94)], (t) => 0.02 * s * (1.1 - t * 0.4), ramp[3], { sides: 4, stuff: M, ends: false });
    K.turn(at(reach, h * 0.92), 'y', [[0.012 * s, 0], [0.066 * s, 0.026 * s, ramp[4], M], [0, 0.022 * s, ramp[2], M]], { sides: 6 });
    taper(K, G, at(reach, h * 0.92 + 0.02 * s), wax * (0.8 + h1(k, seed) * 0.5), r, { sides: 5, run: false });
  }
}

/* ------------------------------------------------------------ books ------------------------------------------------------------ */

export const SPINES = [0x5c1220, 0x7c162a, 0x2a3350, 0x3e4c74, 0x2c3a2c, 0x46583c, 0x5a3d2f, 0x7a5636, 0x8a6a3a, 0x3a2c48, 0x54406a, 0xa08c68];
/**
 * A row of books on a shelf: `o` its lower left corner at the backs of their spines, `u` along it (`len`), `n` out of the
 * shelf; `h` the room over it. Some stand askew, some lie in a pile, here and there one is gone.
 */
export function row(K, o, u, n, len, h, seed, { wide = 0.12, tones = SPINES, deep = 0.16, lean = true, bands = 0.3 } = {}) {
  let l = 0;
  K.of(SKIN.LEATHER, UP);
  for (let k = 0; l < len - wide * 0.4 && k < 200; k++) {
    const q = (i) => h1(k, seed, i + 20);
    let w = wide * (0.62 + q(1) * 0.8);
    if (l + w > len - wide * 0.3) w = len - l;
    const x = l;
    l += w;
    if (q(2) > 0.93) continue;
    const tall = h * (0.66 + q(3) * 0.26);
    const out = -q(4) * 0.035;
    const c = tones[Math.floor(q(5) * tones.length)];
    const tip = lean && q(2) > 0.86 ? w * 0.45 * (q(6) > 0.5 ? 1 : -1) : 0;
    const at = (a, y, d) => go(go(go(o, u, x + a + (tip * y) / tall), UP, y), n, d + out);
    K.next();
    K.face([at(0.004, 0, 0), at(w - 0.004, 0, 0), at(w - 0.004, tall, 0), at(0.004, tall, 0)], n, c, { rims: [1, 1, 1, 1] });
    K.face([at(0.004, tall, 0), at(w - 0.004, tall, 0), at(w - 0.004, tall, -deep), at(0.004, tall, -deep)], UP, k % 3 ? LINEN[1] : shade(c, 0.9), { stuff: SKIN.STRAW });
    if (q(7) < bands) for (const t of q(8) > 0.5 ? [0.78] : [0.24, 0.8]) K.face([at(0.006, tall * t, 0.003), at(w - 0.006, tall * t, 0.003), at(w - 0.006, tall * (t + 0.07), 0.003), at(0.006, tall * (t + 0.07), 0.003)], n, GILT[3], { stuff: SKIN.BRASS });
  }
  K.of();
}
/** One book lying on (x, y, z), turned by `yaw`: covers, a rounded back, the edges of its leaves. Returns the height of its upper cover. */
export function tome(K, [x, y, z], yaw, w, d, t, color, { gilt = true } = {}) {
  K.in([x, y, z], yaw, () => {
    const c = Math.min(0.022, t * 0.22);
    K.box(-w / 2, 0, -d / 2, w / 2, c, d / 2, shade(color, 0.86), { stuff: SKIN.LEATHER, skip: 'n' });
    K.box(-w / 2 + 0.012, c, -d / 2 + 0.012, w / 2 - 0.018, t - c, d / 2 - 0.012, LINEN[2], { stuff: SKIN.STRAW, skip: 'nfd', grain: 'x' });
    K.box(-w / 2, t - c, -d / 2, w / 2, t, d / 2, color, { stuff: SKIN.LEATHER, skip: '' });
    K.turn([-w / 2, t / 2, -d / 2], 'z', [[t / 2, 0], [t / 2, d, shade(color, 0.94)]], { sides: 3, from: 0.25, to: 0.75, stuff: SKIN.LEATHER });
    if (gilt) K.face([[-w * 0.24, t + 0.002, 0], [0, t + 0.002, -d * 0.2], [w * 0.24, t + 0.002, 0], [0, t + 0.002, d * 0.2]], UP, GILT[3], { stuff: SKIN.BRASS });
  });
  return y + t;
}

/* ------------------------------------------------------------ bones ------------------------------------------------------------ */

/** A skull among many, `r` across its half at `at`, looking to `yaw`: brow, sockets, nose, a row of teeth. `jaw` hangs the jaw under it; `half` is for one whose back is to a wall. */
export function deathHead(K, at, r, yaw, tone = BONE[3], { pitch = 0, jaw = false, eyes = null, G = null, roll = 0, half = false } = {}) {
  const pit = 0x241c18;
  const go2 = (J, fn) => J.in(at, { yaw, pitch, roll, size: r }, fn);
  go2(K, () => {
    K.of(SKIN.BONE);
    if (half) K.turn([0, 0.12, -0.16], 'y', [[0.72, -0.34], [0.8, 0.1, tone], [0.56, 0.55, tone], [0, 0.78, tone]], { sides: 6, from: -0.03, to: 0.53, squash: 1.175, stuff: SKIN.BONE });
    else K.orb([0, 0.12, -0.16], [0.8, 0.78, 0.94], tone, { rows: 4, sides: 8, from: 0.2, stuff: SKIN.BONE });
    K.next();
    const f = (P, out, c, o) => K.face(P, out, c, o);
    // The face: brow, cheekbones, and the muzzle narrowing to the teeth.
    const [B, C, M] = [[0.62, 0.42, 0.62], [0.66, -0.16, 0.6], [0.36, -0.62, 0.72]];
    const m = ([x, y, z]) => [-x, y, z];
    f([m(B), B, C, m(C)], Z, tone, { rims: [1, 0, 0, 0] });
    f([m(C), C, M, m(M)], [0, -0.2, 1], shade(tone, 0.94), { rims: [0, 0, 1, 0] });
    f([m(B), B, [0.5, 0.78, 0.3], [-0.5, 0.78, 0.3]], [0, 1, 0.8], shade(tone, 1.05));
    for (const s of [-1, 1]) {
      f([[s * 0.62, 0.42, 0.62], [s * 0.66, -0.16, 0.6], [s * 0.72, -0.2, -0.1], [s * 0.74, 0.4, 0.1]], [s, 0, 0.2], shade(tone, 0.9));
      f([[s * 0.66, -0.16, 0.6], [s * 0.36, -0.62, 0.72], [s * 0.34, -0.56, 0.1], [s * 0.72, -0.2, -0.1]], [s, -0.6, 0], shade(tone, 0.72));
      f([[s * 0.14, 0.3, 0.68], [s * 0.5, 0.26, 0.66], [s * 0.54, -0.02, 0.64], [s * 0.3, -0.1, 0.66], [s * 0.12, 0.02, 0.68]], Z, pit, { stuff: SKIN.DARK });
    }
    f([[0, 0.02, 0.7], [0.1, -0.24, 0.7], [-0.1, -0.24, 0.7]], Z, pit, { stuff: SKIN.DARK });
    f([[-0.27, -0.46, 0.73], [0.27, -0.46, 0.73], [0.29, -0.5, 0.735], [-0.29, -0.5, 0.735]], Z, pit, { stuff: SKIN.DARK });
    if (jaw) K.box(-0.36, -0.98, 0.1, 0.36, -0.72, 0.66, shade(tone, 0.92), { stuff: SKIN.BONE, skip: 'a' });
  });
  if (eyes != null && G) go2(G, () => { for (const s of [-1, 1]) G.orb([s * 0.32, 0.1, 0.66], 0.11, eyes, { rows: 3, sides: 5, stuff: SKIN.BARE }); });
}
/** A long bone from a to b, `r` thick at its middle, with its knuckles. */
export function shank(K, a, b, r, tone = BONE[3], sides = 5) {
  const L = len3(sub(b, a));
  K.turn(a, sub(b, a), [[0, -r * 0.6], [r * 1.9, r * 0.6, tone], [r * 1.5, r * 1.8, tone], [r * 0.9, L * 0.28, shade(tone, 0.94)], [r * 0.9, L * 0.72, tone], [r * 1.5, L - r * 1.8, shade(tone, 0.94)], [r * 1.9, L - r * 0.6, tone], [0, L + r * 0.6, shade(tone, 1.05)]], { sides, stuff: SKIN.BONE, grain: 'along' });
}

export { SKIN, TAU, cross, go, hash3, lerp3, mix, pieces, shade, sub, trio, unit };
