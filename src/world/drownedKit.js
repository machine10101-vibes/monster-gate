import { Joiner, SKIN, mix, pieces, shade } from './joinery.js';
import { hash3 } from '../engine/voxel.js';
import { cross, dot, go, len3, lerp3, sub, unit } from './cutKit.js';
import { flame } from './furnish.js';

/**
 * What the pieces of the drowned church share (belfryProps.js): its sea-worn stone, wet oak and green bronze, the weed and
 * the barnacles that have settled on them, bells, candles, ship's lanterns and pointed arches.
 */

export const TAU = Math.PI * 2;
/** Ashlar the tide has stood in, the pale stone of its mouldings, its joints; oak; bronze gone green; old iron; weed. */
export const SEA = [0x6f867f, 0x7f968d, 0x90a59a, 0x647a74];
export const TRIM = 0xaebcad;
export const JOINT = 0x344546;
export const WET = [0x5f4731, 0x50392a, 0x6e5439, 0x57412d];
export const VERDI = [0x2f7f6d, 0x3b937e, 0x4ba68f, 0x276d5d];
export const BARE = 0xb98a45;
export const GILT = 0xd8a63c;
export const IRON = 0x4a4d4e;
export const RUST = 0x84492c;
export const WEED = [0x2f6034, 0x4d7a36, 0x3b6d36, 0x759a42];
export const LINE = 0xa08a60;
export const GREEN = [0x1fae90, 0x46f0c0, 0xd4fff2];
export const AMBER = [0xff9430, 0xffc060, 0xffe6a8];

/** A Joiner for what is solid and one for what gives light, whose colours nothing shades. */
export const pair = (seed) => {
  const [K, G] = [new Joiner(seed), new Joiner(seed)];
  G.foot = 1;
  G.vary = 0;
  return [K, G, () => pieces(K, G.empty ? null : G)];
};
/** Work on both in the same frame. */
export const both = (K, G, at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));
export const pick = (list, k, seed = 1) => list[Math.floor(hash3(k, seed, 5, 830) * list.length)];

/* ------------------------------------------------------------ the sea's own ------------------------------------------------------------ */

/** A ribbon through points, facing `out`: `w` wide at its root and drawn to a point, `side` the way it is wide. `back` gives it its other side. */
export function strand(K, pts, w, color, out = [0, 0, 1], { back = true, stuff = SKIN.LEAF, tip = 0, side = null } = {}) {
  K.next();
  const n = pts.length - 1;
  let was = side;
  const row = pts.map((p, k) => {
    let s = side ?? unit(cross(sub(pts[Math.min(n, k + 1)], pts[Math.max(0, k - 1)]), out));
    if (was && dot(s, was) < 0) s = go([0, 0, 0], s, -1);
    was = s;
    const h = (w / 2) * (k === n ? tip : 1 - (k / n) ** 2 * 0.5);
    return [go(p, s, -h), go(p, s, h)];
  });
  for (let k = 0; k < n; k++) {
    const P = k === n - 1 && !tip ? [row[k][0], row[k][1], pts[n]] : [row[k][0], row[k][1], row[k + 1][1], row[k + 1][0]];
    const c = shade(color, 0.86 + (k / n) * 0.26);
    K.face(P, out, c, { stuff });
    if (back) K.face(P, go([0, 0, 0], out, -1), shade(c, 0.68), { stuff });
  }
}
/** Weed hanging from an edge: `n` strands over `wide` metres along `side`, `len` long, the longest in their midst. */
export function weed(K, at, { n = 5, len = 0.8, w = 0.09, wide = 0.4, side = [1, 0, 0], out = [0, 0, 1], seed = 1, back = false, off = 0.03, tones = WEED } = {}) {
  for (let k = 0; k < n; k++) {
    const u = n > 1 ? k / (n - 1) - 0.5 : 0;
    const r = (i) => hash3(k, i, seed, 831) - 0.5;
    const l = len * (0.62 + (0.5 - Math.abs(u)) * 0.6 + r(1) * 0.5);
    const o = go(go(at, side, u * wide + r(2) * 0.06), out, off + (k % 2) * 0.02);
    const pts = [0, 0.3, 0.64, 1].map((t, i) => go(go(go(o, [0, -1, 0], l * t), side, (i % 2 ? 1 : -1) * r(3) * 0.12 * t + r(4) * 0.2 * t * l), out, Math.sin(t * 4 + k) * 0.02 * t));
    strand(K, pts, w * (0.8 + (r(5) + 0.5) * 0.5), pick(tones, k, seed), out, { back });
  }
}
/** Weed standing at the foot of a thing: strands that rise and fall away outward all round `at`. */
export function tuft(K, at, { n = 6, len = 0.5, w = 0.08, seed = 1, from = 0, to = TAU, tones = WEED } = {}) {
  for (let k = 0; k < n; k++) {
    const r = (i) => hash3(k, i, seed, 832);
    const a = from + ((k + r(1) * 0.7) / n) * (to - from);
    const [f, l] = [[Math.cos(a), 0, Math.sin(a)], len * (0.66 + r(2) * 0.6)];
    const pts = [[0, 0], [0.16, 0.42], [0.44, 0.62], [0.8, 0.44]].map(([o, y]) => go(go(at, f, o * l), [0, 1, 0], y * l));
    strand(K, pts, w * (0.8 + r(3) * 0.5), pick(tones, k, seed), go(f, [0, 1, 0], 0.7), { side: [-f[2], 0, f[0]] });
  }
}
/** A cushion of moss and silt settled on a ledge: `r` across it (or [rx, rz]), low at its hem. */
export function moss(K, [x, y, z], r, seed = 1, h = 0.07) {
  const old = [K.stuff, K.grain];
  K.next();
  K.of(SKIN.LEAF).mound(x, z, r, h, [WEED[2], WEED[1], shade(WEED[0], 1.1)], { seed, rings: 2, sides: 8, y: y - 0.01, rough: 0.5, hem: 0.015 });
  [K.stuff, K.grain] = old;
}
const SHELL = [0xc6bea8, 0xd9d1ba, 0xb0a792];
/** One barnacle on p, standing out along n: a ribbed cone, open at its top. */
function barnacle(K, p, n, r, seed = 1) {
  K.next();
  const u = unit(cross(n, Math.abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(n, u);
  const ring = (q, h) => Array.from({ length: 5 }, (_, k) => {
    const a = (k / 5) * TAU + seed;
    return go(go(go(p, n, h), u, Math.cos(a) * q), v, Math.sin(a) * q);
  });
  const [A, B] = [ring(r, -r * 0.1), ring(r * 0.48, r * 0.85)];
  const c = SHELL[Math.floor(hash3(seed, 2, 3, 833) * 3)];
  for (let k = 0; k < 5; k++) {
    const i = (k + 1) % 5;
    const m = lerp3(A[k], A[i], 0.5);
    K.face([A[k], A[i], B[i], B[k]], go(sub(m, p), n, r * 0.4), k % 2 ? c : shade(c, 0.88), { stuff: SKIN.BONE, tones: [0.7, 0.7, 1, 1] });
  }
  K.face(B, n, 0x3a3832, { stuff: SKIN.BARE });
}
/** A crust of them: `at(a, b)` (both 0 to 1) gives a place and the way it faces, [p, n]. */
export function crust(K, at, n, r, seed = 1) {
  for (let k = 0; k < n; k++) {
    const [p, out] = at(hash3(k, 1, seed, 834), hash3(k, 2, seed, 834));
    barnacle(K, p, unit(out), r * (0.6 + hash3(k, 3, seed, 834) * 0.8), seed * 7 + k);
  }
}
/** A place on an upright post or drum about c, for `crust`: `r` its radius, from y0 to y1 and over the turn a0 to a1. */
export const roundAt = (c, r, y0, y1, a0 = 0, a1 = TAU) => (a, b) => {
  const q = a0 + (a1 - a0) * a;
  return [[c[0] + Math.cos(q) * r, c[1] + y0 + (y1 - y0) * b, c[2] + Math.sin(q) * r], [Math.cos(q), 0.1, Math.sin(q)]];
};
/** A starfish lying on p, facing n. */
export function starfish(K, p, n, r, color = 0xd8703a, spin = 0) {
  K.next();
  const u = unit(cross(n, Math.abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(n, u);
  const at = (a, q, h) => go(go(go(p, n, h), u, Math.cos(a) * q), v, Math.sin(a) * q);
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) {
    const a = (k / 5) * TAU + spin;
    const P = [at(0, 0, r * 0.24), at(a, r, r * 0.05), at(a + (s * TAU) / 10, r * 0.36, 0.004)];
    K.face(P, go(n, go(go([0, 0, 0], u, Math.cos(a + s)), v, Math.sin(a + s)), 0.4), s > 0 ? color : shade(color, 0.86), { stuff: SKIN.LEATHER });
  }
}

/* ------------------------------------------------------------ timber, stone, light ------------------------------------------------------------ */

/** Driftwood through points: a grey, barked round, thinner at its far end, both ends broken off. */
export const drift = (K, pts, r, r1 = r * 0.75, color = WET[2]) => {
  const n = pts.length - 1;
  K.next();
  K.line(pts, (t) => (r + (r1 - r) * t) * (1 + (Math.round(t * n) % 2) * 0.1), (t, j) => shade(color, 0.86 + hash3(j, Math.floor(t * n), K.seed, 835) * 0.28), { sides: 7, stuff: SKIN.ROUGH });
};
/** A smooth way through points, `n` steps to each length of it. */
export const curve = (P, n = 3) => P.slice(0, -1).flatMap((b, i) => {
  const [a, c, d] = [P[Math.max(0, i - 1)], P[i + 1], P[Math.min(P.length - 1, i + 2)]];
  return Array.from({ length: n + (i === P.length - 2 ? 1 : 0) }, (_, k) => {
    const t = k / n;
    return b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3));
  });
});
/** A flat board or slab cut to a convex outline: `place(a, b, d)` puts its points, d running from d0 to d1. */
export function cut(K, outline, place, d0, d1, color, { stuff = SKIN.WOOD, back = true, sides = true } = {}) {
  K.next();
  const old = [K.stuff, K.grain];
  K.of(stuff);
  const m = outline.reduce((s, [a, b]) => [s[0] + a / outline.length, s[1] + b / outline.length], [0, 0]);
  const out = sub(place(m[0], m[1], d1), place(m[0], m[1], d0));
  K.face(outline.map(([a, b]) => place(a, b, d1)), out, color, { rims: outline.map(() => 1) });
  if (back) K.face(outline.map(([a, b]) => place(a, b, d0)), go([0, 0, 0], out, -1), color, { rims: outline.map(() => 1) });
  const mid = place(m[0], m[1], (d0 + d1) / 2);
  if (sides) for (let k = 0; k < outline.length; k++) {
    const [p, q] = [outline[k], outline[(k + 1) % outline.length]];
    const P = [place(p[0], p[1], d0), place(q[0], q[1], d0), place(q[0], q[1], d1), place(p[0], p[1], d1)];
    K.face(P, sub(lerp3(P[0], P[2], 0.5), mid), shade(color, 0.92), { rims: [1, 1, 1, 1] });
  }
  [K.stuff, K.grain] = old;
}
/** A ring of iron or brass with a squared section, lying about c: `r` to its middle, `w` through and `h` high. */
export const band = (K, c, r, w, h, color, { sides = 20, stuff = SKIN.IRON, axis = 'y' } = {}) => K.turn(c, axis, [[r - w / 2, 0], [r + w / 2, 0, color], [r + w / 2, h, color], [r - w / 2, h, shade(color, 1.1)], [r - w / 2, 0, shade(color, 0.7)]], { sides, stuff, smooth: true });
/** A candle, `h` high and `r` thick, its wax run down over what it stands on; `fire` its flame's tones, or null when it is out. */
export function taper(K, G, at, h, r, fire = GREEN, { size = r * 3.4, sides = 7, seed = 1 } = {}) {
  const [a, b] = [0xe9e3c8, 0xd2cbae];
  const run = (j) => (hash3(j, seed, 1, 836) > 0.5 ? a : b);
  K.turn(at, 'y', [[r * 1.7, 0], [r * 1.15, h * 0.12, b, SKIN.BONE], [r, h * 0.5, run, SKIN.BONE], [r * 0.94, h, a, SKIN.BONE], [r * 0.5, h * 0.96, fire ? 0xfff6dc : b, SKIN.BONE]], { sides });
  if (fire) flame(G, [at[0], at[1] + h, at[2]], size, size * 0.3, fire, { tongues: 1, seed });
}
/** A ship's lantern hung from its ring at p: a drum of glass in a cage of green bronze, `h` from foot to ring. */
export function shipLamp(K, G, p, h, tones = AMBER, { metal = VERDI[1], sides = 8 } = {}) {
  const r = h * 0.3;
  const y = p[1] - h;
  const o = [p[0], y, p[2]];
  const B = SKIN.BRASS;
  K.turn(o, 'y', [[0, 0], [r * 0.9, 0.0, metal, B], [r * 1.08, h * 0.05, metal, B], [r * 1.08, h * 0.12, shade(metal, 1.16), B], [r * 0.7, h * 0.15, metal, B]], { sides });
  G.turn(o, 'y', [[r * 0.86, h * 0.14], [r * 0.94, h * 0.36, tones[1]], [r * 0.86, h * 0.6, tones[2]]], { sides });
  K.turn(o, 'y', [[r * 0.9, h * 0.58], [r * 1.2, h * 0.6, metal, B], [r * 1.12, h * 0.66, shade(metal, 1.2), B], [r * 0.46, h * 0.78, metal, B], [r * 0.46, h * 0.85, shade(metal, 0.7), B], [r * 0.58, h * 0.87, metal, B], [0, h * 0.93, metal, B]], { sides });
  for (let k = 0; k < 4; k++) {
    const a = ((k + 0.5) / 4) * TAU;
    const q = (rr, yy) => [o[0] + Math.cos(a) * rr, y + yy * h, o[2] + Math.sin(a) * rr];
    K.bar(q(r * 1.0, 0.1), q(r * 1.02, 0.62), r * 0.12, r * 0.1, shade(metal, 0.9), { stuff: B, up: [Math.cos(a), 0, Math.sin(a)], skip: 'nf' });
  }
  K.line(Array.from({ length: 9 }, (_, k) => [p[0] + Math.sin((k / 8) * TAU) * h * 0.07, p[1] - Math.cos((k / 8) * TAU) * h * 0.07, p[2]]), h * 0.018, IRON, { sides: 4, stuff: SKIN.IRON, ends: false });
}

/* ------------------------------------------------------------ bells ------------------------------------------------------------ */

/** The line of a bell from its lip up, [radius, down from its crown, tone]: 14 high, 7.9 through half its mouth. */
const LINE_FINE = [[7.0, 14], [7.75, 14, 0], [7.95, 13.4, 1], [7.5, 13, 1], [7.62, 12.8, 2], [7.2, 12.1, 2], [6.86, 12, 1], [5.7, 10, 1], [5.1, 8.2, 1], [5.2, 8.1, 2], [5.1, 7.7, 2], [4.88, 7.6, 1], [4.46, 4, 1], [4.72, 3.9, 2], [4.62, 3.3, 2], [4.34, 3.2, 1], [4, 1.8, 1], [3, 0.6, 1], [1.6, 0, 1], [0, -0.05, 1]];
const LINE_PLAIN = [[7.7, 14], [7.9, 13.4, 1], [7.4, 12.4, 2], [6.86, 12, 1], [5.5, 9.6, 1], [4.8, 7, 1], [4.6, 4, 1], [4.6, 3.3, 2], [4, 1.8, 1], [2.6, 0.4, 1], [0, 0, 1]];
/** How far a bell stands out `v` down from its crown. */
const bellR = (v) => {
  const P = LINE_PLAIN;
  for (let k = 1; k < P.length; k++) if (v >= P[k][1]) return P[k][0] + ((P[k - 1][0] - P[k][0]) * (v - P[k][1])) / (P[k - 1][1] - P[k][1]);
  return 0;
};
/**
 * A bell in bronze gone green, hung by its crown at `at`; `axis` is the way up it, `s` the metres to one part of its line
 * (it is 14 deep, 15.8 across), `tall` how much it is drawn out. `deep` shows the inside of its mouth, `tongue` its clapper.
 */
export function bell(K, at, s, { axis = 'y', sides = 12, fine = false, deep = false, tongue = true, crown = true, tall = 1, seed = 1 } = {}) {
  const f = axis === 'y' ? [0, 1, 0] : unit(axis);
  // Green runs down it, with the metal itself bare between them here and there.
  const tone = [() => VERDI[3], (j) => (hash3(j, seed, 3, 837) > 0.82 ? mix(VERDI[1], BARE, 0.6) : VERDI[Math.floor(hash3(j, seed, 4, 837) * 4)]), (j) => (hash3(j, seed, 5, 837) > 0.4 ? BARE : mix(VERDI[2], BARE, 0.5))];
  K.turn(at, axis, (fine ? LINE_FINE : LINE_PLAIN).map(([r, v, c]) => [r * s, -v * s * tall, c == null ? undefined : tone[c]]), { sides, stuff: SKIN.BRASS });
  if (deep) K.turn(at, axis, [[7.0, 14], [6.2, 12], [4.7, 9.4], [3.9, 4], [0, 2]].map(([r, v], k) => [r * s, -v * s * tall, k < 2 ? 0x2a6052 : 0x173a33]), { sides, stuff: SKIN.BRASS, inside: true });
  else K.disc(go(at, f, -13 * s * tall), go([0, 0, 0], f, -1), 7.2 * s, 0x15302a, { sides, stuff: SKIN.BRASS });
  if (tongue) {
    K.rod(go(at, f, -12 * s * tall), go(at, f, -14.4 * s * tall), 0.6 * s, IRON, { sides: 5, stuff: SKIN.IRON, ends: '' });
    K.orb(go(at, f, -15 * s * tall), 1.5 * s, mix(IRON, RUST, 0.3), { rows: 4, sides: 7, stuff: SKIN.IRON });
  }
  if (crown) {
    // The loops it hangs by.
    const u = unit(cross(f, Math.abs(f[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1]));
    for (const w of [u, cross(f, u)]) K.line([-1, -0.86, -0.4, 0.4, 0.86, 1].map((t, k) => go(go(at, w, t * 1.7 * s), f, [-0.6, 1, 2.1, 2.1, 1, -0.6][k] * s)), 0.5 * s, VERDI[1], { sides: 5, stuff: SKIN.BRASS, ends: false });
  }
  return { r: (v) => bellR(v) * s, h: 14 * s * tall };
}

/* ------------------------------------------------------------ pointed arches ------------------------------------------------------------ */

/** Half the width of a pointed arch `y` over its spring: struck from `k` times its half width `R`; -1 above its point. */
export const gothic = (R, y, k = 1.7) => {
  if (y <= 0) return R;
  const r = R * k;
  const q = r * r - y * y;
  const x = q > 0 ? Math.sqrt(q) - (r - R) : -1;
  return x > 0 ? x : -1;
};
/** How high its point stands over the spring. */
export const apex = (R, k = 1.7) => Math.sqrt((R * k) ** 2 - (R * k - R) ** 2);
/** Its outline from the right foot over the point to the left foot: `jamb` steps up each side from y0, `n` to each half of the head. */
export function gothicPath(R, spring, k = 1.7, { jamb = 5, n = 7, y0 = 0 } = {}) {
  const side = [];
  for (let i = 0; i < jamb; i++) side.push([R, y0 + ((spring - y0) * i) / jamb]);
  const end = Math.asin(apex(R, k) / (R * k));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * end;
    side.push([Math.cos(a) * R * k - (R * k - R), spring + Math.sin(a) * R * k]);
  }
  return [...side, [0, spring + apex(R, k)], ...side.slice().reverse().map(([x, y]) => [-x, y])];
}
/** A round shaft against a wall or a jamb: moulded foot and cap, rings where its drums meet. */
export function shaft(K, x, z, y0, y1, r, color = TRIM, { sides = 8, rings = 0, cap = true, foot = true, from = 0, to = 1 } = {}) {
  const P = foot ? [[r * 1.7, 0], [r * 1.7, r * 0.7, color], [r * 1.25, r * 1.2, color], [r, r * 1.6, shade(color, 0.9)]] : [[r, 0]];
  const h = y1 - y0;
  const top = cap ? h - r * 2.6 : h;
  for (let k = 1; k <= rings; k++) {
    const y = r * 1.6 + ((top - r * 1.6) * k) / (rings + 1);
    P.push([r, y - r * 0.4, color], [r * 1.3, y - r * 0.25, color], [r * 1.3, y + r * 0.25, shade(color, 1.05)], [r, y + r * 0.4, color]);
  }
  P.push([r, top, color]);
  if (cap) P.push([r * 1.25, top + r * 0.2, color], [r * 1.05, top + r * 0.5, color], [r * 1.75, h - r * 0.7, shade(color, 1.04)], [r * 1.9, h - r * 0.6, color], [r * 1.9, h, color], [0, h, color]);
  K.turn([x, y0, z], 'y', P, { sides, stuff: SKIN.STONE, from, to });
}

/* ------------------------------------------------------------ glass ------------------------------------------------------------ */

/** The church's glass, by what it is a picture of: the deep, the shallows, the sun, a coat, a shadow, a sail. Its leads. */
export const GLASS = { deep: 0x1c50d8, blue: 0x3f8cff, green: 0x22d49a, gold: 0xffb63c, red: 0xf03a58, violet: 0x8a4cf0, pale: 0xdcfff4 };
export const LEAD = 0x141a1c;
/** The part of a convex shape that lies inside another, both told as [x, y] against the clock. */
export function clip(P, Q) {
  let out = P;
  for (let k = 0; k < Q.length && out.length > 2; k++) {
    const [a, b] = [Q[k], Q[(k + 1) % Q.length]];
    const d = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    const now = [];
    out.forEach((p, i) => {
      const q = out[(i + 1) % out.length];
      const [dp, dq] = [d(p), d(q)];
      if (dp >= 0) now.push(p);
      if (dp * dq < 0) now.push([p[0] + ((q[0] - p[0]) * dp) / (dp - dq), p[1] + ((q[1] - p[1]) * dp) / (dp - dq)]);
    });
    out = now;
  }
  return out.length > 2 ? out : null;
}
const area = (P) => Math.abs(P.reduce((s, p, k) => s + p[0] * P[(k + 1) % P.length][1] - p[1] * P[(k + 1) % P.length][0], 0)) / 2;
/** A pane of glass at depth z, drawn in from its leads by `gap`. */
export function pane(G, P, z, color, gap = 0.02) {
  if (!P || area(P) < 0.004) return;
  const m = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
  G.face(P.map((p) => {
    const l = Math.hypot(p[0] - m[0], p[1] - m[1]) || 1;
    const t = 1 - Math.min(0.4, gap / l);
    return [m[0] + (p[0] - m[0]) * t, m[1] + (p[1] - m[1]) * t, z];
  }), [0, 0, 1], color);
}
/** What the lights of the windows tell of, each a few panes in a circle one across: [glass, corners …]. */
const TALES = {
  bell: [['gold', [-0.2, 0.62], [0.2, 0.62], [0.36, 0.24], [-0.36, 0.24]], ['pale', [-0.36, 0.2], [0.36, 0.2], [0.42, -0.2], [-0.42, -0.2]], ['gold', [-0.42, -0.24], [0.42, -0.24], [0.7, -0.52], [-0.7, -0.52]], ['red', [-0.12, -0.56], [0.12, -0.56], [0.08, -0.76], [-0.08, -0.76]]],
  fish: [['pale', [-0.72, 0.02], [-0.3, 0.34], [0.2, 0.28], [0.44, 0.04]], ['blue', [-0.72, -0.02], [0.44, 0], [0.2, -0.28], [-0.3, -0.34]], ['green', [0.42, 0.05], [0.86, 0.36], [0.68, 0.02]], ['green', [0.42, -0.01], [0.68, 0], [0.86, -0.34]], ['gold', [-0.6, -0.56], [0.6, -0.56], [0.4, -0.7], [-0.4, -0.7]], ['gold', [-0.1, 0.38], [0.24, 0.32], [0.26, 0.56]]],
  ship: [['gold', [-0.74, -0.2], [0.74, -0.2], [0.5, -0.46], [-0.54, -0.46]], ['pale', [-0.05, 0.66], [-0.05, -0.14], [-0.66, -0.14]], ['pale', [0.05, 0.56], [0.56, -0.14], [0.05, -0.14]], ['red', [-0.04, 0.86], [-0.04, 0.68], [0.34, 0.76]], ['blue', [-0.62, -0.52], [0.62, -0.52], [0.42, -0.74], [-0.42, -0.74]]],
  crab: [['red', [-0.44, 0.08], [-0.2, 0.26], [0.2, 0.26], [0.44, 0.08], [0.24, -0.26], [-0.24, -0.26]], ['red', [-0.5, 0.2], [-0.8, 0.26], [-0.66, 0.66], [-0.5, 0.46]], ['red', [0.5, 0.2], [0.5, 0.46], [0.66, 0.66], [0.8, 0.26]], ['gold', [-0.46, 0], [-0.8, -0.14], [-0.44, -0.12]], ['gold', [0.46, 0], [0.44, -0.12], [0.8, -0.14]], ['gold', [-0.34, -0.22], [-0.62, -0.52], [-0.26, -0.32]], ['gold', [0.34, -0.22], [0.26, -0.32], [0.62, -0.52]], ['pale', [-0.16, 0.3], [-0.04, 0.3], [-0.08, 0.48]], ['pale', [0.04, 0.3], [0.16, 0.3], [0.1, 0.48]]],
  star: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
    const [a, R] = [(k * Math.PI) / 4, k % 2 ? 0.52 : 0.86];
    const p = (b, r) => [Math.sin(b) * r, Math.cos(b) * r];
    return [k % 2 ? 'gold' : 'pale', p(a, 0.06), p(a + 0.39, 0.24), p(a, R), p(a - 0.39, 0.24)];
  }),
  anchor: [['gold', [-0.07, 0.4], [0.07, 0.4], [0.07, -0.5], [-0.07, -0.5]], ['gold', [-0.4, 0.36], [-0.4, 0.22], [-0.11, 0.22], [-0.11, 0.36]], ['gold', [0.4, 0.36], [0.11, 0.36], [0.11, 0.22], [0.4, 0.22]], ['pale', [0, 0.78], [0.16, 0.6], [0, 0.44], [-0.16, 0.6]], ['gold', [-0.1, -0.46], [-0.1, -0.66], [-0.58, -0.36], [-0.5, -0.2]], ['gold', [0.1, -0.46], [0.5, -0.2], [0.58, -0.36], [0.1, -0.66]], ['red', [-0.76, -0.06], [-0.44, -0.12], [-0.68, -0.36]], ['red', [0.76, -0.06], [0.68, -0.36], [0.44, -0.12]]],
};
export const TOLD = Object.keys(TALES);
/** A roundel `r` across its half at (x, y), leaded over what lies behind it: a ring of panes, the deep, and its tale. */
export function roundel(K, G, name, x, y, r, z) {
  const on = (R, a) => [x + Math.cos(a) * R, y + Math.sin(a) * R];
  const N = 12;
  K.face(Array.from({ length: N }, (_, k) => [...on(r, (k / N) * TAU), z]), [0, 0, 1], LEAD, { stuff: SKIN.IRON });
  for (let k = 0; k < N; k++) {
    const [a, b] = [(k / N) * TAU, ((k + 1) / N) * TAU];
    pane(G, [on(r * 0.97, a), on(r * 0.97, b), on(r * 0.8, b), on(r * 0.8, a)], z + 0.01, k % 3 ? GLASS.blue : GLASS.gold, 0.015);
    if (k % 2 === 0) pane(G, [[x, y], on(r * 0.78, a), on(r * 0.78, (a + b) / 2 + 0.26), on(r * 0.78, b + (b - a))], z + 0.01, shade(k % 4 ? GLASS.deep : GLASS.violet, 0.8), 0.012);
  }
  for (const [c, ...P] of TALES[name]) {
    const at = P.map(([a, b]) => [x + a * r * 0.8, y + b * r * 0.8]);
    pane(K, at, z + 0.02, LEAD, -0.018);
    pane(G, at, z + 0.03, GLASS[c], 0.006);
  }
}
/**
 * A leaded light in a convex `outline` ([x, y] against the clock) at depth z: a border of red and gold, small diamonds, and
 * its `tales` in roundels [name, x, y, r]. `gone(x, y)` leaves panes out; `back` fills in the dark behind them.
 */
export function glazing(K, G, outline, z, { tales = [], seed = 1, gone = null, back = true, edge = 0.13, size = [0.36, 0.5], tones = ['pale', 'green', 'green', 'blue', 'blue', 'deep', 'deep'] } = {}) {
  if (back) K.face(outline.map(([x, y]) => [x, y, z]), [0, 0, 1], 0x0c1517, { stuff: SKIN.IRON });
  const m = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length], [0, 0]);
  const lost = (P) => gone && gone(P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length);
  const n = outline.length;
  // The way in from each side of it, and from each corner.
  const inn = outline.map((p, k) => {
    const [a, b] = [outline[(k + n - 1) % n], outline[(k + 1) % n]];
    const [u, v] = [unit([a[1] - p[1], p[0] - a[0], 0]), unit([p[1] - b[1], b[0] - p[0], 0])];
    const s = unit(go(u, v, 1));
    const l = edge / Math.max(0.5, s[0] * v[0] + s[1] * v[1]);
    return [p[0] + s[0] * l, p[1] + s[1] * l];
  });
  if (edge) for (let k = 0; k < n; k++) {
    const i = (k + 1) % n;
    const parts = Math.max(1, Math.round(Math.hypot(outline[i][0] - outline[k][0], outline[i][1] - outline[k][1]) / 0.4));
    for (let q = 0; q < parts; q++) {
      const at = (P, t) => [P[k][0] + (P[i][0] - P[k][0]) * t, P[k][1] + (P[i][1] - P[k][1]) * t];
      const P = [at(outline, q / parts), at(outline, (q + 1) / parts), at(inn, (q + 1) / parts), at(inn, q / parts)];
      if (!lost(P)) pane(G, P, z + 0.012, (q + k) % 2 ? GLASS.red : GLASS.gold, 0.014);
    }
  }
  const field = edge ? inn : outline;
  const [x0, x1, y0, y1] = [0, 1].flatMap((i) => [Math.min(...field.map((p) => p[i])), Math.max(...field.map((p) => p[i]))]);
  const [w, h] = size;
  for (let j = 0; y0 + (j * h) / 2 < y1 + h; j++) for (let i = -1; x0 + i * w < x1 + w; i++) {
    const [x, y] = [m[0] + (i - Math.ceil((m[0] - x0) / w) + (j % 2) / 2) * w, y0 + (j * h) / 2];
    if (tales.some(([, a, b, r]) => Math.hypot(x - a, y - b) < r * 0.86)) continue;
    const P = clip([[x - w / 2, y], [x, y - h / 2], [x + w / 2, y], [x, y + h / 2]], field);
    if (!P || lost(P)) continue;
    const q = hash3(i, j, seed, 838);
    pane(G, P, z + 0.012, shade(GLASS[tones[Math.floor(q * tones.length)]], 0.86 + hash3(i, j, seed, 839) * 0.2), 0.018);
  }
  for (const [name, x, y, r] of tales) roundel(K, G, name, x, y, r, z + 0.02);
}
export const along = (a, b, n) => Array.from({ length: n + 1 }, (_, k) => lerp3(a, b, k / n));
export { SKIN, cross, go, hash3, len3, lerp3, mix, shade, sub, unit };
