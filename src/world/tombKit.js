import { CARN, GOLD, LAPIS, TURQ } from '../entities/tombModel.js';
import { SKIN, TAU, UP, along, clamp, go, hash3, lerp3, limb, mix, noise3, shade, shell, sub, unit } from './formKit.js';
import { arc } from './cutKit.js';
import { loft, rect } from './dwarfKit.js';

/**
 * What the Tomb of Riddles is made of: sandstone and the paint on it, the picture writing, hollow cornices with their
 * leaves, wings laid in stone and gold, the heads of kings, lions, jackals, apes and falcons, coin, linen and sand. The
 * pieces of tombProps.js and tombGoods.js are put together from these. `K` draws what is solid, `G` what glows (Joiners,
 * joinery.js); metres, y up; `seed` settles every choice.
 */

export const SAND = [0x8a6438, 0xa8804c, 0xc49c64, 0xd2ae76, 0xe2c390];
export const PALE = 0xe6cfa2;
export const JET = [0x141218, 0x221f29, 0x35313f, 0x4c4858];
export const CEDAR = [0x3a2016, 0x54301f, 0x6e4429, 0x8a5a38];
export const CLAY = [0x7c3e22, 0x9e5632, 0xb86a40, 0xd08a5c];
export const ALAB = [0xc2b394, 0xdccfb2, 0xece2ca, 0xf8f0de];
export const BRONZE = [0x6a4c22, 0x8a682e, 0xae883e, 0xd0aa58];
export const AU = GOLD[3];
export const [SUN, LAMP, EMBER, WHITE, MOON] = [0xffe07a, 0xffb52a, 0xd8701a, 0xfffbe6, 0x8ef0e4];
export const KOHL = 0x17110f;
/** Sandstone as the masons left it: dry, so nothing green grows on it. */
export const ROCK = SKIN.PLASTER;

export const lerp = (a, b, t) => a + (b - a) * t;
export const h1 = (i, s, k = 0) => hash3(i, k, s, 901);
const val = (v, ...a) => (typeof v === 'function' ? v(...a) : v);
const bell = (v, w) => Math.exp(-((v / w) ** 2));
/** A tone of sandstone: `t` from its shade (0) to where the sun would strike (1). */
export const sand = (i, j, seed, t = 0.5) => {
  const v = clamp(t * 0.7 + hash3(i, j, seed, 902) * 0.3, 0, 0.999) * 4;
  return mix(SAND[Math.floor(v)], SAND[Math.floor(v) + 1], v % 1);
};
export const gold = (k = 0, j = 0) => shade(AU, 0.94 + hash3(k, j, 5, 903) * 0.14);
/** Fire at `k` from its cool edge (0) to its heart (1). */
export const heat = (k) => (k > 0.8 ? WHITE : k > 0.5 ? mix(SUN, WHITE, (k - 0.5) * 2) : k > 0.22 ? mix(LAMP, SUN, (k - 0.22) * 3.5) : mix(EMBER, LAMP, clamp(k * 4.5, 0, 1)));

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

/*
 * Everything painted or inlaid lies on a face told by `at(x, y, d)`: x across it, y up it, d out from it.
 */
const LIFT = 0.012;
const outOf = (at, x, y) => sub(at(x, y, 1), at(x, y, 0));
/** The face through `o`, `u` across it, `v` up it, `n` out of it (unit directions). */
export const plane = (o, u = [1, 0, 0], v = UP, n = [0, 0, 1]) => (x, y, d = 0) => go(go(go(o, u, x), v, y), n, d);
/** Part of a face, moved to (x, y), `s` times as large. */
export const part = (at, x, y, s = 1, turn = 0) => {
  const [c, q] = [Math.cos(turn) * s, Math.sin(turn) * s];
  return (a, b, d) => at(x + a * c - b * q, y + a * q + b * c, d);
};

/** A shape filled in: straight across for one that bulges everywhere, from its middle (`star`) for any other. */
export function fill(S, at, pts, color, { d = LIFT, stuff = SKIN.PLASTER, star = false } = {}) {
  const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
  const out = outOf(at, ...c);
  const P = pts.map(([x, y]) => at(x, y, d));
  if (!star) return S.face(P, out, color, { stuff });
  const m = at(c[0], c[1], d);
  P.forEach((p, k) => S.face([m, p, P[(k + 1) % P.length]], out, color, { stuff }));
  return S;
}

/** A stroke of the brush through points, `w` half its width (a number, or by how far along it is). */
export function line(S, at, pts, w, color, { closed = false, d = LIFT, stuff = SKIN.PLASTER } = {}) {
  const n = pts.length;
  const m = closed ? n : n - 1;
  const get = (k) => pts[((k % n) + n) % n];
  const norm = (a, b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(a[1] - b[1]) / l, (b[0] - a[0]) / l];
  };
  const rows = pts.map((p, k) => {
    const n1 = closed || k < n - 1 ? norm(p, get(k + 1)) : norm(get(k - 1), p);
    const n0 = closed || k > 0 ? norm(get(k - 1), p) : n1;
    const s = [n0[0] + n1[0], n0[1] + n1[1]];
    const l = Math.hypot(...s) || 1;
    const c = Math.max(0.5, (s[0] * n1[0] + s[1] * n1[1]) / l);
    const h = val(w, k / m) / c / l;
    return [[p[0] + s[0] * h, p[1] + s[1] * h], [p[0] - s[0] * h, p[1] - s[1] * h]];
  });
  for (let k = 0; k < m; k++) {
    const [a, b] = [rows[k], rows[(k + 1) % n]];
    fill(S, at, [a[0], a[1], b[1], b[0]], val(color, k), { d, stuff });
  }
  return S;
}
export const round = (x, y, r, n = 12, ry = r, from = 0, turn = TAU) => Array.from({ length: turn < TAU ? n + 1 : n }, (_, k) => [x + Math.cos(from + (k / n) * turn) * r, y + Math.sin(from + (k / n) * turn) * ry]);
export const spot = (S, at, x, y, r, color, { n = 10, ry = r, ...o } = {}) => fill(S, at, round(x, y, r, n, ry), color, o);
export const ring = (S, at, x, y, r, w, color, { n = 14, ry = r, ...o } = {}) => line(S, at, round(x, y, r, n, ry), w, color, { closed: true, ...o });

/**
 * The picture writing. Each sign stands in a cell one high and one wide about x = 0, drawn in strokes: ['l', w, points] a
 * line, ['f', points] a shape, ['s', points] one with hollows, ['d', x, y, r] a spot, ['r', x, y, r, w, ry] a ring; a last 1
 * paints that stroke in the second colour.
 */
const wave = (y) => ['l', 0.045, [-0.42, -0.25, -0.08, 0.08, 0.25, 0.42].map((x, k) => [x, y + (k % 2 ? 0.07 : -0.05)])];
const SIGNS = [
  // The knot of life.
  [['r', 0, 0.76, 0.15, 0.05, 0.2], ['f', [[-0.05, 0], [0.05, 0], [0.045, 0.56], [-0.045, 0.56]]], ['f', [[-0.32, 0.4], [0.32, 0.4], [0.32, 0.52], [-0.32, 0.52]], 1]],
  // A reed in leaf.
  [['s', [[-0.05, 0], [0.04, 0], [0.05, 0.34], [0.2, 0.52], [0.2, 0.86], [0.04, 1], [-0.06, 0.8]]], ['l', 0.02, [[0.0, 0.42], [0.06, 0.9]], 1]],
  // Water.
  [wave(0.3), wave(0.55), [...wave(0.8), 1]],
  // The sun.
  [['r', 0, 0.5, 0.3, 0.05], ['d', 0, 0.5, 0.13, 1]],
  // The eye.
  [['l', 0.04, [[-0.42, 0.5], [-0.2, 0.68], [0.08, 0.7], [0.42, 0.5], [0.08, 0.36], [-0.2, 0.38], [-0.42, 0.5]]], ['d', -0.02, 0.53, 0.12, 1], ['l', 0.035, [[-0.4, 0.78], [-0.05, 0.92], [0.42, 0.78]]], ['l', 0.035, [[0.02, 0.34], [0.06, 0.06]]]],
  // A falcon standing.
  [['s', [[-0.2, 0.9], [-0.05, 0.96], [0.08, 0.82], [0.22, 0.44], [0.46, 0.04], [0.3, 0.06], [0.06, 0.2], [-0.12, 0.34], [-0.2, 0.62]]], ['f', [[-0.2, 0.9], [-0.2, 0.76], [-0.36, 0.76]], 1], ['l', 0.03, [[0.0, 0.24], [0.0, 0.03], [-0.16, 0.03]]], ['f', [[0.0, 0.66], [0.1, 0.62], [0.36, 0.12], [0.1, 0.3]], 1]],
  // The horned snake.
  [['l', 0.05, [[-0.4, 0.62], [-0.28, 0.5], [-0.12, 0.34], [0.06, 0.4], [0.2, 0.28], [0.44, 0.34]]], ['f', [[-0.46, 0.7], [-0.3, 0.72], [-0.26, 0.56], [-0.4, 0.54]], 1]],
  // The pillar that does not fall.
  [['f', [[-0.16, 0], [0.16, 0], [0.09, 0.56], [-0.09, 0.56]]], ...[0.58, 0.7, 0.82, 0.94].map((y, k) => ['f', [[-0.24, y], [0.24, y], [0.24, y + 0.07], [-0.24, y + 0.07]], k % 2])],
  // A loaf over a basket.
  [['f', [[-0.4, 0.4], [-0.32, 0.2], [-0.12, 0.08], [0.12, 0.08], [0.32, 0.2], [0.4, 0.4]]], ['f', [[-0.2, 0.56], [0.2, 0.56], [0.16, 0.76], [0, 0.84], [-0.16, 0.76]], 1]],
  // A leg and its foot.
  [['f', [[-0.12, 0.16], [0.06, 0.16], [0.1, 0.94], [-0.16, 0.94]]], ['f', [[-0.12, 0], [0.36, 0], [0.3, 0.12], [0.06, 0.16], [-0.12, 0.16]], 1]],
  // A staff with a hound's head.
  [['l', 0.04, [[-0.1, 0.06], [0.06, 0.82]]], ['l', 0.035, [[-0.2, 0], [-0.1, 0.1], [0.0, 0]]], ['f', [[-0.06, 0.8], [0.24, 0.74], [0.1, 0.96]], 1]],
  // The beetle.
  [['d', 0, 0.42, 0.24, 0, 0.3], ['d', 0, 0.76, 0.14, 1, 0.09], ['l', 0.026, [[-0.2, 0.62], [-0.38, 0.72], [-0.32, 0.92]]], ['l', 0.026, [[0.2, 0.62], [0.38, 0.72], [0.32, 0.92]]], ['l', 0.026, [[-0.22, 0.3], [-0.38, 0.18], [-0.34, 0.02]]], ['l', 0.026, [[0.22, 0.3], [0.38, 0.18], [0.34, 0.02]]]],
  // The feather of what is true.
  [['s', [[-0.06, 0], [0.04, 0.02], [0.18, 0.4], [0.24, 0.76], [0.1, 0.98], [-0.08, 0.96], [-0.16, 0.7]]], ['l', 0.022, [[0.0, 0.06], [0.06, 0.86]], 1]],
  // A house, its door open.
  [['l', 0.05, [[-0.06, 0.2], [-0.36, 0.2], [-0.36, 0.8], [0.36, 0.8], [0.36, 0.2], [0.14, 0.2]]], ['d', 0.02, 0.5, 0.08, 1]],
];
/** One sign (`k`) with its foot at (x, y), `s` high. */
export function sign(S, at, k, x, y, s, [a, b], o = {}) {
  const P = part(at, x, y, s);
  S.next();
  for (const [kind, ...v] of SIGNS[((k % SIGNS.length) + SIGNS.length) % SIGNS.length]) {
    if (kind === 'l') line(S, P, v[1], v[0], v[2] ? b : a, o);
    else if (kind === 'd') spot(S, P, v[0], v[1], v[2], v[3] ? b : a, { n: 8, ry: v[4] ?? v[2], ...o });
    else if (kind === 'r') ring(S, P, v[0], v[1], v[2], v[3], a, { n: 9, ry: v[4] ?? v[2], ...o });
    else fill(S, P, v[0], v[1] ? b : a, { star: kind === 's', ...o });
  }
}
const INKS = [[LAPIS[2], CARN[2]], [CARN[1], LAPIS[2]], [LAPIS[1], TURQ[1]], [TURQ[0], CARN[1]], [LAPIS[2], GOLD[1]]];
/** A column of signs up a face about `x`, from y0 to y1, `s` to a sign; those that `gone(k)` tells of have flaked off. `inks` are its pairs of colours. */
export function column(S, at, x, y0, y1, s, seed, { inks = INKS, gone = () => false, ...o } = {}) {
  const n = Math.max(1, Math.floor((y1 - y0) / (s * 1.22) + 0.2));
  const step = (y1 - y0) / n;
  for (let k = 0; k < n; k++) if (!gone(k)) sign(S, at, Math.floor(h1(k, seed, 1) * 97), x, y0 + (k + 0.5) * step - s / 2, s, inks[Math.floor(h1(k, seed, 2) * inks.length)], o);
}

/** The Sphinx's own eye, open, the falcon's mark under it, `r` half as wide as it is. `tones` are its line, its white, its iris and the heart of it. */
export function wedjat(S, at, r, [ink, white, iris, heart], { d = LIFT, stuff = SKIN.PLASTER, G = S, W = S, bold = 1 } = {}) {
  const P = part(at, 0, 0, r);
  const o = { d, stuff };
  const lid = (a, b, n = 10) => Array.from({ length: n + 1 }, (_, k) => {
    const x = lerp(a, b, k / n);
    return [x, 0.46 * Math.max(0, 1 - x * x) ** 0.8];
  });
  const [upper, lower] = [lid(-1, 1), lid(1, -1).slice(1, -1).map(([x, y]) => [x, -y * 0.86])];
  if (white != null) fill(W, P, [...upper, ...lower], white, { d: d * 0.6, stuff });
  spot(G, P, 0, 0.02, 0.34, iris, { d: d * 1.1, stuff, n: 16 });
  spot(G, P, 0, 0.02, 0.17, heart, { d: d * 1.7, stuff, n: 12 });
  const w = 0.075 * bold;
  line(S, P, [[-1.12, -0.06], ...upper, [1.3, -0.1]], (t) => w * (0.5 + Math.sin(t * Math.PI) * 0.9), ink, o);
  line(S, P, [[1, 0], ...lower, [-1, 0]], w * 0.8, ink, o);
  line(S, P, Array.from({ length: 9 }, (_, k) => [lerp(-1.04, 1.22, k / 8), 0.52 + Math.sin((k / 8) * Math.PI * 0.86 + 0.3) * 0.34]), (t) => w * (1.25 - t * 0.9), ink, o);
  // The drop under it, and the curl.
  line(S, P, [[0.06, -0.36], [0.1, -0.7], [0.02, -1.06]], (t) => w * (1.3 - t * 0.9), ink, o);
  line(S, P, [[-0.18, -0.38], [-0.34, -0.66], [-0.62, -0.92], [-0.92, -0.92], [-1.02, -0.72], [-0.9, -0.58], [-0.76, -0.66]], w * 0.8, ink, o);
}

/* ------------------------------------------------------------ stone ------------------------------------------------------------ */

/** A hollow cornice, leaves painted up it, over a roll bound with cord: `w` by `d` half its size at its foot, `h` high, `out` how far it leans. With `back` told, it stands against a wall there. */
export function cornice(K, { w, d, y, h, out, seed = 1, n = 9, back = null, x = 0, z = 0, roll = 0.09, gone = () => false, cap = PALE, inks = [LAPIS[2], CARN[2], TURQ[2]], cords = n }) {
  const rows = [0, 0.4, 0.72, 0.86].map((t) => [y + h * t, out * (t / 0.86) ** 2.2]);
  const sides = [[[1, 0, 0], [0, 0, 1], w, d], [[0, 0, -1], [1, 0, 0], d, w], [[0, 0, 1], [-1, 0, 0], d, w]];
  if (back == null) sides.push([[-1, 0, 0], [0, 0, -1], w, d]);
  sides.forEach(([u, f, a, b], s) => {
    const depth = back != null && s > 0;
    const m = Math.max(2, Math.round((n * a) / w));
    const at = (t, [yy, o], lift = 0) => {
      // A side that ends at a wall runs square to it there.
      let l = t * (a + o);
      if (depth) l = s === 1 ? lerp(-(d + o), -back, (t + 1) / 2) : lerp(back, d + o, (t + 1) / 2);
      const p = go(go([x, yy, z], u, l), f, b + o + lift);
      return p;
    };
    const cuts = [];
    for (let k = 0; k < m; k++) cuts.push([(k / m) * 2 - 1, ((k + 0.84) / m) * 2 - 1, inks[(k + s) % inks.length]], [((k + 0.84) / m) * 2 - 1, ((k + 1) / m) * 2 - 1, AU]);
    for (const [t0, t1, c] of cuts) {
      const lost = gone(Math.floor(((t0 + 1) / 2) * m), s);
      K.next();
      for (let r = 0; r < rows.length - 1; r++) K.face([at(t0, rows[r]), at(t1, rows[r]), at(t1, rows[r + 1]), at(t0, rows[r + 1])], go(f, UP, -0.4), lost ? SAND[3] : c === AU ? c : shade(c, 0.92 + r * 0.1), { stuff: lost || c !== AU ? ROCK : SKIN.BRASS });
    }
    const top = [y + h, out];
    K.next().face([at(-1, rows[3], 0.03), at(1, rows[3], 0.03), at(1, top, 0.03), at(-1, top, 0.03)], f, cap, { stuff: ROCK, rims: [1, 1, 1, 1] });
    if (roll) K.rod(at(-1, [y - roll * 0.7, 0], roll * 0.3), at(1, [y - roll * 0.7, 0], roll * 0.3), roll, shade(PALE, 0.98), { sides: 7, stuff: ROCK, ends: '' });
  });
  const [z0, z1] = [back ?? z - d - out - 0.03, z + d + out + 0.03];
  K.next().face([[x - w - out - 0.03, y + h, z0], [x + w + out + 0.03, y + h, z0], [x + w + out + 0.03, y + h, z1], [x - w - out - 0.03, y + h, z1]], UP, shade(cap, 0.96), { stuff: ROCK, rims: [1, 1, 1, 1] });
  // The cord wound about the roll in front.
  if (roll) for (let k = 0; k < cords; k++) {
    const l = ((k + 0.5) / cords) * 2 * w - w;
    const e = roll * 1.12;
    const c = [x + l, y - roll * 0.7, z + d + roll * 0.3];
    K.next().line([[c[0] - 0.05, c[1] - e, c[2] + 0.01], [c[0] - 0.02, c[1] - e * 0.5, c[2] + e * 0.86], [c[0] + 0.02, c[1] + e * 0.5, c[2] + e * 0.86], [c[0] + 0.05, c[1] + e, c[2] + 0.01]], 0.022, k % 2 ? CARN[2] : LAPIS[2], { sides: 3, stuff: ROCK, ends: false });
  }
}

/** A course of dressed stone round a rectangle whose half sizes go from `a` to `b` over its height, joints between its blocks. */
export function course(K, [aw, ad], [bw, bd], y0, y1, tone, { x = 0, z = 0, joint = 0.02, split = 0.5, skip = null } = {}) {
  const R = (w, d, y) => rect(w * 2, d * 2, y, 0, x, z);
  loft(K, [R(aw - joint, ad - joint, y0), R(aw, ad, y0 + joint), R(lerp(aw, bw, 0.97), lerp(ad, bd, 0.97), y1 - joint), R(bw - joint, bd - joint, y1)], (k) => (k === 1 ? tone : shade(tone, 0.72)), { stuff: ROCK, ends: '', skip });
  if (split == null) return;
  for (const s of [-1, 1]) {
    const l = split * 2 - 1;
    line(K, plane([x, 0, z], [s, 0, 0], UP, [0, 0, s]), [[l * aw * s, y0 + joint], [l * bw * s, y1 - joint]], joint * 0.55, shade(tone, 0.6), { d: Math.max(ad, bd) - Math.abs(ad - bd) / 2 + 0.006 });
  }
}

/** Sand heaped by the wind, its ripples across it: `rx`, `rz` half its size, `h` its height. `back` cuts it off square behind. */
export function dune(K, [cx, cz], [rx, rz], h, seed, { n = 18, rings = 6, back = null, peak = [0, 0], tones = [0xbe965a, 0xe2be80], ripple = 1, turn = 0.6 } = {}) {
  const at = (i, j) => {
    const t = 1 - j / rings;
    const a = (i / n) * TAU;
    const w = t * (1 + (hash3(((i % n) + n) % n, 1, seed, 904) - 0.5) * 0.16 * t);
    const [x, z] = [cx + peak[0] * (1 - t) + Math.cos(a) * rx * w, cz + peak[1] * (1 - t) + Math.sin(a) * rz * w];
    const swell = (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, t))) ** 0.8;
    return [x, h * swell * (1 + (noise3(x * 0.9, 0, z * 0.9, seed) - 0.5) * 0.3 * (1 - t)) + (j ? 0 : -0.03), back == null ? z : Math.max(back, z)];
  };
  shell(K.of(SKIN.BARE), n, rings, at, null, {
    wrap: true, smooth: 0.9, stuff: SKIN.BARE,
    paint: (i, j, p) => mix(tones[0], tones[1], clamp(0.35 + (j / rings) * 0.4 + ripple * 0.32 * Math.sin((p[0] * Math.sin(turn) + p[2] * Math.cos(turn)) * 9 + noise3(p[0], 0, p[2], seed) * 5), 0, 1)),
  });
}

/* ------------------------------------------------------------ wings ------------------------------------------------------------ */

/**
 * A wing laid in stones between walls of gold: `on(t, v, d)` places it, t from its root (0) to its tip (1), v from its upper
 * edge (0) to the ends of its feathers (1). Three rows, each longer in the feather than the last.
 */
export function wing(K, on, { n = 14, tones = [LAPIS[2], TURQ[2], CARN[2]], d = 0.02, w = 1, thick = 0 } = {}) {
  const out = (t, v) => sub(on(t, v, 1), on(t, v, 0));
  const rows = [[0.06, 0.24, 0.7, TURQ[1]], [0.27, 0.5, 0.85, null], [0.53, 0.98, 1, null]];
  const nt = 6;
  for (let k = 0; k < nt; k++) {
    const [a, b] = [k / nt, (k + 1) / nt];
    K.next().face([on(a, 0, 0), on(b, 0, 0), on(b, 1, 0), on(a, 1, 0)], out((a + b) / 2, 0.5), gold(k, 1), { stuff: SKIN.BRASS });
    if (thick) {
      K.face([on(a, 0, 0), on(b, 0, 0), on(b, 0, -thick), on(a, 0, -thick)], sub(on(a, 0, 0), on(a, 1, 0)), gold(k, 2), { stuff: SKIN.BRASS });
      K.face([on(a, 1, 0), on(b, 1, 0), on(b, 1, -thick), on(a, 1, -thick)], sub(on(a, 1, 0), on(a, 0, 0)), shade(AU, 0.7), { stuff: SKIN.BRASS });
    }
  }
  if (thick) K.next().face([on(1, 0, 0), on(1, 1, 0), on(1, 1, -thick), on(1, 0, -thick)], sub(on(1, 0.5, 0), on(0.9, 0.5, 0)), gold(3, 2), { stuff: SKIN.BRASS });
  rows.forEach(([v0, v1, dense, fixed], r) => {
    const m = Math.round(n * dense);
    for (let k = 0; k < m; k++) {
      const g = 0.09 * w;
      const [a, b] = [(k + g) / m, (k + 1 - g) / m];
      const c = fixed ?? tones[(k + r) % tones.length];
      const e = v1 - Math.min(0.09, (v1 - v0) * 0.35);
      const mid = (a + b) / 2;
      K.next();
      K.face([on(a, v0, d), on(b, v0, d), on(b, e, d), on(a, e, d)], out(mid, v0), c, { stuff: ROCK });
      K.face([on(a, e, d), on(b, e, d), on(lerp(b, mid, 0.3), lerp(e, v1, 0.72), d), on(mid, v1, d), on(lerp(a, mid, 0.3), lerp(e, v1, 0.72), d)], out(mid, v1), r === 2 ? shade(c, 1.25) : c, { stuff: ROCK });
    }
  });
}

/** The winged sun, painted `w` half as wide as it is and `h` high about the middle of a face. */
export function wingedDisc(K, at, w, h, { d = LIFT, n = 7, gone = null } = {}) {
  for (const s of [-1, 1]) if (gone !== s) wing(K, (t, v, o) => at(s * (h * 0.36 + t * (w - h * 0.36)), h * 0.42 - t * h * 0.06 - v * h * (0.86 - t * 0.42), d + o * 1), { n, d: d * 0.8 });
  K.next();
  ring(K, at, 0, 0, h * 0.36, h * 0.07, AU, { d: d * 2.4, n: 16, stuff: SKIN.BRASS });
  spot(K, at, 0, 0, h * 0.33, CARN[2], { d: d * 2, n: 16 });
}

/** An open lotus on the end of its stem at `p`, `h` high, `prof` its outline [how far up, how far out]: a bell of petals edged with gold. */
export function lotus(K, p, h, prof, seed, { n = 8, wide = 1, ground = LAPIS[1], lip = SAND[2] } = {}) {
  const last = prof.length - 1;
  const r = (t) => {
    let k = 1;
    while (k < last && t > prof[k][0]) k++;
    return lerp(prof[k - 1][1], prof[k][1], clamp((t - prof[k - 1][0]) / (prof[k][0] - prof[k - 1][0]), 0, 1));
  };
  K.turn(p, 'y', [...prof.map(([t, w], k) => [w, t * h, k < 2 ? CARN[1] : k >= last ? AU : ground]), ...(lip == null ? [] : [[prof[0][1] * 1.2, h, lip]])], { sides: n * 3, stuff: ROCK });
  const s = h / 1.54;
  const petal = (a, t0, t1, w, c, d) => {
    const at = (i, j) => {
      const t = lerp(t0, t1, j / 5);
      const q = a + (i - 1) * w * wide * [0.62, 0.92, 1, 0.86, 0.5, 0.03][j];
      const o = r(t) + (d + (i === 1 ? d * 0.7 : 0)) * s;
      return [p[0] + Math.sin(q) * o, p[1] + t * h, p[2] + Math.cos(q) * o];
    };
    shell(K, 2, 5, at, () => (c === AU ? c : shade(c, 0.94 + h1(Math.round(a * 9), seed, 12) * 0.14)), { side: -1, smooth: 0.8, stuff: c === AU ? SKIN.BRASS : ROCK });
  };
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    petal(a + TAU / n / 2, 0.2, 0.95, 0.24, CARN[2], 0.012);
    petal(a, 0.12, 0.97, 0.33, AU, 0.024);
    petal(a, 0.12, 0.92, 0.27, TURQ[2], 0.036);
    petal(a, 0.12, 0.62, 0.13, LAPIS[2], 0.05);
  }
}

/** A chain from a to b, hanging `sag` in its middle: oval links by turns flat and on edge, `size` long. */
export function links(K, a, b, size, color, { sag = 0, r = size * 0.13, stuff = SKIN.BRASS } = {}) {
  const at = (t) => go(lerp3(a, b, t), UP, -4 * sag * t * (1 - t));
  const L = along(at, 8).reduce((s, p, k, P) => s + (k ? Math.hypot(...sub(p, P[k - 1])) : 0), 0);
  const n = Math.max(1, Math.round(L / (size * 0.74)));
  for (let k = 0; k < n; k++) {
    const [p, q] = [at(k / n), at((k + 1) / n)];
    const f = unit(sub(q, p));
    const o = unit(go(k % 2 ? [f[2], 0.02, -f[0]] : [0.1, Math.abs(f[1]) > 0.9 ? 0 : 1, Math.abs(f[1]) > 0.9 ? 1 : 0], f, 0));
    const u = unit(go(o, f, -(o[0] * f[0] + o[1] * f[1] + o[2] * f[2])));
    const c = lerp3(p, q, 0.5);
    const P = [[0.5, 0.14], [0.5, -0.14], [0, -0.3], [-0.5, -0.14], [-0.5, 0.14], [0, 0.3], [0.5, 0.14]].map(([x, y]) => go(go(c, f, x * size), u, y * size));
    K.line(P, r, shade(color, 0.9 + (k % 2) * 0.14), { sides: 3, stuff, ends: false });
  }
}

/* ------------------------------------------------------------ heads ------------------------------------------------------------ */

const FACE = {
  // How far the middle of the face stands out, from under the chin to over the brow.
  line: [[0, 0.24], [0.05, 0.36], [0.14, 0.4], [0.3, 0.41], [0.5, 0.42], [0.8, 0.42], [1.1, 0.36]],
  fine: [[-1, -0.88, -0.72, -0.56, -0.42, -0.29, -0.18, -0.08, 0, 0.08, 0.18, 0.29, 0.42, 0.56, 0.72, 0.88, 1], [0, 0.05, 0.11, 0.17, 0.2, 0.235, 0.27, 0.31, 0.37, 0.405, 0.46, 0.54, 0.6, 0.66, 0.72, 0.77, 0.82, 0.92, 1.06]],
  rough: [[-1, -0.8, -0.56, -0.34, -0.14, 0, 0.14, 0.34, 0.56, 0.8, 1], [0, 0.07, 0.18, 0.235, 0.29, 0.38, 0.42, 0.56, 0.66, 0.76, 0.84, 1.06]],
};
/** How far out a carved face stands at (x, y): one unit from chin to brow, half a unit to each side. */
const faceAt = (x, y, nosed = 1) => {
  const hw = y < 0.42 ? 0.27 + 0.23 * Math.sqrt(Math.max(0, y) / 0.42) : 0.5;
  const u = Math.min(1, Math.abs(x) / hw);
  let k = 1;
  while (k < FACE.line.length - 1 && y > FACE.line[k][0]) k++;
  const [a, b] = [FACE.line[k - 1], FACE.line[k]];
  let z = lerp(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0]), 0, 1)) * Math.sqrt(Math.max(0, 1 - u ** 2.5)) - 0.04;
  const ax = Math.abs(x);
  const nose = clamp((y - 0.355) / 0.05, 0, 1) * clamp((0.84 - y) / 0.2, 0, 1);
  z += nosed * nose * lerp(0.17, 0.035, clamp((y - 0.41) / 0.34, 0, 1)) * bell(x, lerp(0.1, 0.05, clamp((y - 0.4) / 0.3, 0, 1)));
  z += -0.075 * bell(ax - 0.2, 0.12) * bell(y - 0.67, 0.09) + 0.035 * bell(ax - 0.2, 0.08) * bell(y - 0.655, 0.045);
  z += 0.03 * bell(ax - 0.21, 0.17) * bell(y - 0.81, 0.045) + 0.03 * bell(ax - 0.25, 0.12) * bell(y - 0.45, 0.12);
  z += (0.05 * bell(y - 0.27, 0.026) + 0.05 * bell(y - 0.2, 0.026)) * bell(x, 0.13) + 0.04 * bell(y - 0.07, 0.05) * bell(x, 0.12);
  return z;
};
/** A king's face, looking +z, its chin at the frame's origin. */
export function face(K, { skin = AU, stuff = SKIN.BRASS, fine = true, eyes = 0xf4ecd8, iris = KOHL, ink = KOHL, G = null, lit = null, lips = shade(skin, 0.86), nose = 1 } = {}) {
  const [us, ys] = fine ? FACE.fine : FACE.rough;
  const at = (i, j) => {
    const y = ys[j];
    const x = us[i] * (y < 0.42 ? 0.27 + 0.23 * Math.sqrt(y / 0.42) : 0.5);
    return [x, y, faceAt(x, y, nose)];
  };
  const mouth = (i, j) => {
    const [u, y0, y1] = [Math.abs(us[i] + us[i + 1]) / 2, ys[j], ys[j + 1]];
    return (u < 0.24 && y0 >= 0.17 && y1 <= 0.315) || (u < 0.4 && y0 >= 0.19 && y1 <= 0.29);
  };
  shell(K, us.length - 1, ys.length - 1, at, (i, j) => (mouth(i, j) ? lips : skin), { side: -1, smooth: 0.75, stuff });
  const on = (x, y, d) => [x, y, faceAt(x, y, nose) + d];
  for (const s of [-1, 1]) {
    const P = part(on, s * 0.205, 0.655);
    const lid = [[-0.14, -0.005], [-0.08, 0.042], [0, 0.056], [0.08, 0.04], [0.14, 0], [0.07, -0.036], [0, -0.044], [-0.08, -0.034]].map(([x, y]) => [x * s, y]);
    K.next();
    fill(K, P, lid, eyes, { star: true, d: 0.012 });
    spot(lit ? G : K, P, 0, 0.006, 0.042, lit ?? iris, { n: 8, d: 0.02 });
    line(K, P, lid, 0.012, ink, { closed: true, d: 0.018 });
    line(K, P, [[s * 0.13, 0], [s * 0.21, -0.004], [s * 0.27, 0.012]], 0.016, ink, { d: 0.016 });
    line(K, P, [[s * -0.14, 0.12], [s * 0, 0.158], [s * 0.14, 0.13], [s * 0.24, 0.08]], (t) => 0.024 - t * 0.012, ink, { d: 0.014 });
  }
}

/** The striped headcloth over a brow, its two falls before the shoulders (`falls` long, 0 for none), the snake on it and the beard, about the same face. */
export function nemes(K, { tones = [LAPIS[2], AU], stuff = [ROCK, SKIN.BRASS], falls = 0.95, snake = AU, beard = LAPIS[1], ears = AU, sides = 14, gone = () => false, bare = SAND[3], rows = 1, plait = 0.55, out = 0.34 } = {}) {
  // [y, half its width, how far before the ears it comes, how far behind].
  const cut = [[-0.12, 0.5, 0.06, 0.3], [0, 0.74, 0.09, 0.36], [0.13, 0.9, 0.11, 0.42], [0.27, 0.97, 0.12, 0.47], [0.42, 0.95, 0.12, 0.5], [0.57, 0.89, 0.12, 0.53], [0.71, 0.82, 0.12, 0.55], [0.85, 0.75, 0.13, 0.57], [0.96, 0.7, 0.15, 0.58], [0.98, 0.67, 0.42, 0.58], [1.12, 0.62, 0.41, 0.56], [1.24, 0.53, 0.34, 0.5], [1.34, 0.4, 0.24, 0.4], [1.42, 0.22, 0.1, 0.25], [1.45, 0, 0, 0]];
  const R = rows === 1 ? cut : cut.flatMap((r, k) => (k && k !== 9 ? Array.from({ length: rows }, (_, q) => r.map((v, i) => lerp(cut[k - 1][i], v, (q + 1) / rows))) : [r]));
  const band = R.findIndex((r) => r[0] === 0.98);
  const at = (i, j) => {
    const q = (((i % sides) + sides) % sides / sides) * TAU;
    const [y, w, f, b] = R[j];
    const [c, s] = [Math.cos(q), Math.sin(q)];
    const swell = j % 2 ? 1 : 0.975;
    return [Math.sign(c) * Math.abs(c) ** 0.8 * w * swell, y, Math.sign(s) * Math.abs(s) ** 0.8 * (s > 0 ? f : b) * swell - 0.02];
  };
  const lost = (i, j) => gone(i, j);
  const tone = (i, j) => (j === band ? (lost(i, j) ? bare : tones[1]) : lost(i, j) ? bare : tones[Math.abs(j - band) % 2]);
  K.next();
  for (const q of [0, 1]) shell(K, sides, R.length - 1, at, (i, j) => ((lost(i, j) ? 0 : tone(i, j) === tones[1] ? 1 : 0) === q ? tone(i, j) : null), { wrap: true, smooth: 0.55, stuff: stuff[q] });
  if (falls) for (const s of [-1, 1]) {
    const n = Math.round(falls * 9 * rows);
    const ring = (k) => {
      const t = k / n;
      const [x, y, z, w] = [lerp(0.62, 0.5, t), 0.16 - t * (falls + 0.16), lerp(0.1, out, t ** 0.6), lerp(0.2, 0.15, t)];
      const h = 0.05 * (k % 2 ? 1 : 0.9);
      return [[x - w, y, z - h], [x + w, y, z - h], [x + w * 0.8, y, z + h], [x - w * 0.8, y, z + h]].map(([a, b, c]) => [a * s, b, c]);
    };
    loft(K, Array.from({ length: n + 1 }, (_, k) => ring(k)), (k, j) => (lost(j + 3, k) ? bare : tones[k % 2]), { stuff: stuff[0], ends: 'b' });
  }
  if (ears != null) for (const s of [-1, 1]) limb(K, [[s * 0.5, 0.42, 0.1], [s * 0.55, 0.5, 0.14], [s * 0.58, 0.62, 0.12], [s * 0.55, 0.72, 0.08]], (t) => 0.02 + Math.sin(t * Math.PI) * 0.07, ears, { sides: 5, stuff: stuff[1], capA: ears, capB: ears });
  if (snake != null) cobra(K, [0, 0.98, 0.4], 0.42, snake);
  if (beard != null) {
    const n = 7;
    loft(K, Array.from({ length: n + 1 }, (_, k) => {
      const t = k / n;
      const [w, d] = [lerp(0.075, 0.1, t) * (k % 2 ? 1.08 : 0.96), 0.075];
      const [y, z] = [0.04 - t * plait, 0.32 + t * 0.12 + Math.max(0, t - 0.75) * 0.24];
      return [[-w, y, z - d], [w, y, z - d], [w * 0.7, y, z + d], [-w * 0.7, y, z + d]];
    }), (k) => (k % 3 === 2 ? tones[1] : beard), { stuff: stuff[0], ends: 'b' });
  }
}

/** A cobra reared, its hood spread, `h` high from `p`, facing +z. */
export function cobra(K, p, h, color = AU, { G = null, eyes = CARN[2], disc = false } = {}) {
  const P = (x, y, z) => [p[0] + x * h, p[1] + y * h, p[2] + z * h];
  limb(K, [P(0, -0.02, -0.06), P(0, 0.12, 0.1), P(0, 0.34, 0.14), P(0, 0.58, 0.1), P(0, 0.76, 0.04), P(0, 0.88, 0.08), P(0, 0.93, 0.24), P(0, 0.9, 0.34)], (t, q) => h * [0.07, 0.12, 0.2, 0.21, 0.12, 0.09, 0.08, 0.04][Math.round(t * 7)] * (Math.abs(Math.sin(q)) * 0.72 + 0.28 + (Math.cos(q) > 0.2 ? 0 : 0.02)), (t) => shade(color, Math.round(t * 7) % 2 ? 1.06 : 0.9), { sides: 6, up: [0, 0, -1], stuff: SKIN.BRASS, capB: color, smooth: 0.6 });
  for (const s of [-1, 1]) (G ?? K).next().face([P(s * 0.07, 0.94, 0.2), P(s * 0.06, 0.98, 0.26), P(s * 0.075, 0.92, 0.28)], [s, 0.4, 0.4], eyes, { stuff: SKIN.BARE });
  if (disc) K.turn(P(0, 1.1, 0.1), 'z', [[0, -0.03 * h], [0.2 * h, -0.03 * h, CARN[2]], [0.2 * h, 0.03 * h, AU], [0, 0.03 * h, CARN[2]]], { sides: 10, stuff: SKIN.BRASS });
}

/** A lion's head as they carved it: broad cheeks, a square muzzle, a ruff of locks. A unit across; the middle of its skull at the frame's origin, looking +z. */
export function lionHead(K, G, { tones = [AU, shade(AU, 0.8)], ruff = [LAPIS[2], LAPIS[1]], stuff = SKIN.BRASS, ruffStuff = ROCK, eye = MOON, lit = true, open = false, locks = 18, ink = KOHL } = {}) {
  const prof = [[-0.3, 0.02, 0.3, 0.3], [-0.05, 0.04, 0.42, 0.41], [0.16, 0.03, 0.44, 0.4], [0.29, 0, 0.38, 0.33], [0.37, -0.06, 0.27, 0.24], [0.5, -0.1, 0.25, 0.2], [0.62, -0.11, 0.22, 0.18], [0.67, -0.1, 0.13, 0.11]];
  limb(K, prof.map(([z, y]) => [0, y, z]), (t, q) => {
    const [, , w, h] = prof[Math.round(t * 7)];
    const [c, s] = [Math.cos(q), Math.sin(q)];
    return ((Math.abs(s) / w) ** 2.5 + (Math.abs(c) / h) ** 2.5) ** (-1 / 2.5);
  }, (t, q) => (Math.cos(q) < -0.5 && t > 0.5 ? tones[1] : tones[0]), { sides: 12, stuff, capB: tones[0], smooth: 0.65 });
  // Its chin, its nose and the lines of its mouth.
  limb(K, [[0, -0.2, 0.28], [0, open ? -0.36 : -0.3, 0.46], [0, open ? -0.38 : -0.3, 0.58]], (t) => [0.17, 0.15, 0.09][Math.round(t * 2)], tones[1], { sides: 7, stuff, capB: tones[1] });
  if (open) K.next().face([[-0.15, -0.24, 0.5], [0.15, -0.24, 0.5], [0.12, -0.33, 0.56], [-0.12, -0.33, 0.56]], [0, 0, 1], 0x24130c, { stuff: SKIN.DARK });
  loft(K, [[[-0.12, 0.03, 0.6], [0.12, 0.03, 0.6], [0.04, -0.09, 0.66], [-0.04, -0.09, 0.66]], [[-0.08, 0.02, 0.7], [0.08, 0.02, 0.7], [0.03, -0.06, 0.71], [-0.03, -0.06, 0.71]]], ink, { stuff: SKIN.DARK });
  const M = (s, x, y, z) => [s * x, y, z];
  for (const s of [-1, 1]) {
    K.line([M(s, 0.005, -0.08, 0.7), M(s, 0.05, -0.17, 0.68), M(s, 0.17, -0.2, 0.57), M(s, 0.23, -0.17, 0.46)], 0.012, ink, { sides: 3, stuff: SKIN.DARK, ends: false });
    // The eye, its corner drawn down to the nose.
    const e = plane(M(s, 0.2, 0.1, 0.405), [0.92, 0, s * -0.4], unit([0, 1, -0.3]), unit([s * 0.4, 0.3, 0.9]));
    K.next();
    fill(K, e, [[-0.14, -0.07], [-0.05, 0.065], [0.06, 0.08], [0.17, 0.03], [0.05, -0.065]].map(([x, y]) => [x * s, y]), ink, { d: 0.02 });
    spot(lit ? G : K, e, s * 0.01, 0.006, 0.054, eye, { d: 0.032, n: 8, stuff: SKIN.BARE });
    line(K, e, [[s * -0.1, -0.03], [s * -0.13, -0.15]], 0.016, ink, { d: 0.03 });
    // Its ear, a cup.
    K.turn(M(s, 0.33, 0.38, 0.02), [s * 0.45, 0.35, 0.8], [[0.14, -0.05], [0.15, 0.02, tones[0]], [0.1, 0.03, tones[0]], [0, -0.03, tones[1]]], { sides: 9, stuff });
  }
  if (ruff) {
    const at = (i, j) => {
      const a = (((i % (locks * 2)) + locks * 2) % (locks * 2) / (locks * 2)) * TAU;
      const [r, z] = [[0.4, 0.22], [0.58, 0.16], [0.68, 0.0], [0.62, -0.18]][j];
      const w = r * (i % 2 ? 1.05 : 0.95) * (Math.sin(a) < -0.3 ? 1.08 : 1);
      return [Math.cos(a) * w, Math.sin(a) * w, z - (i % 2 ? 0 : 0.02)];
    };
    shell(K, locks * 2, 3, at, (i, j) => (j === 2 ? shade(ruff[1], 0.9) : ruff[(i >> 1) % 2]), { wrap: true, smooth: 0.35, stuff: ruffStuff });
  }
}

/** A jackal's head on the neck it is given: long in the muzzle, tall in the ear. Skull at the frame's origin, looking +z, `ear` the height of its ears. */
export function jackalHead(K, G, { coat = JET[2], inner = AU, eye = SUN, ear = 0.8, sides = 9, stuff = SKIN.STONE, lit = true } = {}) {
  const prof = [[-0.24, 0.0, 0.16, 0.17], [-0.05, 0.03, 0.25, 0.25], [0.12, 0.02, 0.25, 0.24], [0.26, -0.02, 0.17, 0.17], [0.4, -0.06, 0.115, 0.125], [0.62, -0.1, 0.09, 0.09], [0.78, -0.12, 0.07, 0.07], [0.84, -0.12, 0.035, 0.04]];
  limb(K, prof.map(([z, y]) => [0, y, z]), (t, q) => {
    const [, , w, h] = prof[Math.round(t * 7)];
    return 1 / Math.hypot(Math.sin(q) / w, Math.cos(q) / h);
  }, (t, q) => shade(coat, Math.cos(q) > 0.3 ? 1.2 : 0.95), { sides, stuff, capB: JET[0], smooth: 0.7 });
  for (const s of [-1, 1]) {
    const tip = [s * 0.24, 0.2 + ear, -0.16];
    const root = [[s * 0.03, 0.2, -0.02], [s * 0.22, 0.12, 0.02], [s * 0.26, 0.14, -0.16], [s * 0.08, 0.2, -0.18]];
    const mid = [[s * 0.07, 0.2 + ear * 0.45, -0.02], [s * 0.3, 0.2 + ear * 0.4, 0.0], [s * 0.3, 0.2 + ear * 0.4, -0.13], [s * 0.1, 0.2 + ear * 0.45, -0.14]];
    loft(K, [root, mid, [tip, tip, tip, tip]], shade(coat, 1.05), { stuff, ends: '' });
    // Gold leaf in the hollow of it.
    const F = (a, b, c) => go(go(go([0, 0, 0], a, 1), sub(b, a), c), [0, 0, 1], 0.012);
    K.next().face([F(root[0], root[1], 0.24), F(root[0], root[1], 0.78), F(mid[0], mid[1], 0.8), F(mid[0], mid[1], 0.2)], [0, 0, 1], inner, { stuff: SKIN.BRASS });
    K.face([F(mid[0], mid[1], 0.2), F(mid[0], mid[1], 0.8), go(lerp3(lerp3(mid[0], mid[1], 0.5), tip, 0.75), [0, 0, 1], 0.03)], [0, 0, 1], inner, { stuff: SKIN.BRASS });
    const e = plane([s * 0.175, 0.07, 0.215], [s * 0.75, 0, -0.66], UP, [s * 0.66, 0.2, 0.72]);
    K.next();
    fill(K, e, [[-0.13, -0.04], [-0.02, 0.055], [0.12, 0.02], [0.02, -0.045]], AU, { d: 0.012, stuff: SKIN.BRASS });
    fill(lit ? G : K, e, [[-0.085, -0.024], [-0.01, 0.036], [0.08, 0.014], [0.014, -0.028]], eye, { d: 0.022, stuff: SKIN.BARE });
  }
}

/** A falcon's head: hooked in the beak, the dark mark down its cheek. Skull at the frame's origin, looking +z. */
export function falconHead(K, G, { coat = ALAB[2], mark = LAPIS[2], eye = MOON } = {}) {
  const prof = [[-0.26, -0.02, 0.18, 0.2], [-0.08, 0.03, 0.28, 0.28], [0.1, 0.03, 0.28, 0.27], [0.22, 0, 0.18, 0.19], [0.3, -0.02, 0.1, 0.13]];
  limb(K, prof.map(([z, y]) => [0, y, z]), (t, q) => 1 / Math.hypot(Math.sin(q) / prof[Math.round(t * 4)][2], Math.cos(q) / prof[Math.round(t * 4)][3]), coat, { sides: 9, stuff: SKIN.MARBLE, capB: AU });
  limb(K, [[0, 0.01, 0.26], [0, 0, 0.38], [0, -0.07, 0.46], [0, -0.17, 0.46]], (t) => [0.1, 0.08, 0.05, 0.008][Math.round(t * 3)], (t) => (t > 0.7 ? JET[1] : AU), { sides: 6, stuff: SKIN.BRASS });
  for (const s of [-1, 1]) {
    const e = plane([s * 0.23, 0.06, 0.15], [s * 0.6, 0, -0.8], UP, [s * 0.86, 0.1, 0.5]);
    K.next();
    spot(K, e, 0, 0, 0.09, mark, { d: 0.02, n: 9 });
    line(K, e, [[0.02, -0.06], [0.05, -0.24]], (t) => 0.045 - t * 0.02, mark, { d: 0.03 });
    spot(G, e, 0, 0, 0.055, eye, { d: 0.034, n: 8, stuff: SKIN.BARE });
  }
}

/** An ape's head: a heavy brow, a long bare muzzle, a cape of hair. Skull at the frame's origin, looking +z. */
export function apeHead(K, G, { coat = ALAB[1], skin = ALAB[3], eye = MOON } = {}) {
  const prof = [[-0.3, -0.05, 0.26, 0.26], [-0.1, 0.02, 0.36, 0.32], [0.08, 0.02, 0.35, 0.3], [0.18, 0, 0.22, 0.24]];
  limb(K, prof.map(([z, y]) => [0, y, z]), (t, q) => 1 / Math.hypot(Math.sin(q) / prof[Math.round(t * 3)][2], Math.cos(q) / prof[Math.round(t * 3)][3]), coat, { sides: 10, stuff: SKIN.MARBLE, capB: coat, smooth: 0.5 });
  limb(K, [[0, -0.05, 0.1], [0, -0.08, 0.26], [0, -0.1, 0.42], [0, -0.1, 0.46]], (t) => [0.17, 0.15, 0.12, 0.07][Math.round(t * 3)], skin, { sides: 8, stuff: SKIN.MARBLE, capB: shade(skin, 0.7) });
  K.line([[-0.2, 0.1, 0.18], [-0.08, 0.14, 0.25], [0.08, 0.14, 0.25], [0.2, 0.1, 0.18]], 0.045, shade(coat, 0.92), { sides: 5, stuff: SKIN.MARBLE });
  K.line([[-0.11, -0.16, 0.36], [0, -0.16, 0.46], [0.11, -0.16, 0.36]], 0.01, KOHL, { sides: 3, stuff: SKIN.DARK, ends: false });
  for (const s of [-1, 1]) spot(G, plane([s * 0.095, 0.05, 0.235], [1, 0, 0], UP, [0, 0, 1]), 0, 0, 0.045, eye, { n: 8, d: 0.012, stuff: SKIN.BARE });
}

/* ------------------------------------------------------------ gold, linen, clay ------------------------------------------------------------ */

/** A coin lying at `p`, facing `n`. */
export const coin = (K, p, n, r, color = AU, sides = 7) => K.turn(p, n, [[r, -r * 0.1], [r, r * 0.08, shade(color, 0.86)], [0, r * 0.1, color]], { sides, stuff: SKIN.BRASS, smooth: false });

/** A broad collar of beads over what is round: `on(a, v, d)` places it, a from -1 to 1 round it, v from the neck (0) to its hem (1). */
export function beads(K, on, { n = 16, rows = [LAPIS[2], AU, CARN[2], AU, TURQ[2]], drops = true, d = 0.02 } = {}) {
  const m = rows.length + (drops ? 1 : 0);
  rows.forEach((c, r) => shell(K, n, 1, (i, j) => on((i / n) * 2 - 1, (r + j) / m, d), (i) => (c === AU ? c : i % 2 ? c : shade(c, 1.2)), { stuff: c === AU ? SKIN.BRASS : ROCK, smooth: 0.8, side: 1 }));
  if (drops) for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * 2 - 1, ((i + 1) / n) * 2 - 1];
    const q = [on(a, rows.length / m, d), on(b, rows.length / m, d), on(lerp(a, b, 0.72), 0.98, d), on(lerp(a, b, 0.28), 0.98, d)];
    K.next().face(q, sub(on((a + b) / 2, 0.8, 1), on((a + b) / 2, 0.8, 0)), i % 2 ? AU : CARN[2], { stuff: SKIN.BRASS });
  }
}

/** Flames: tongues that lean together over `c`, `h` high. */
export function fire(G, [x, y, z], r, h, seed, { n = 5, tones = heat } = {}) {
  for (let k = 0; k < n; k++) {
    const a = (k / (n - 1)) * TAU + seed;
    const o = k ? r * (0.45 + h1(k, seed, 7) * 0.25) : 0;
    const tall = h * (k ? 0.42 + h1(k, seed, 6) * 0.26 : 1);
    const w = r * (k ? 0.34 : 0.52);
    const lean = (t) => Math.sin(t * 3.4 + k * 2) * w * 0.34 * t;
    limb(G, along((t) => [x + Math.cos(a) * o * (1 - t * 0.4) + lean(t), y + tall * t, z + Math.sin(a) * o * (1 - t * 0.4) + lean(t + 0.4) * 0.7], 5), (t) => w * [0.7, 1, 0.82, 0.52, 0.24, 0.02][Math.round(t * 5)], (t) => tones(1.02 - t * 0.95), { sides: 6, stuff: SKIN.BARE });
  }
}
/** A bed of coals, dark crusts among them. */
export function coals(K, G, [x, y, z], r, seed, { n = 16, tones = heat, crust = 0x3a2214 } = {}) {
  G.next().face(round(0, 0, r, 14).map(([a, b]) => [x + a, y, z + b]), UP, tones(0.24), { stuff: SKIN.BARE });
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + seed;
    const o = r * 0.88 * Math.sqrt((k + 0.5) / n);
    const hot = h1(k, seed, 8);
    const s = r * (0.13 + h1(k, seed, 9) * 0.09);
    (hot > 0.42 ? G : K).chunk([x + Math.cos(a) * o, y + s * 0.3 + (1 - o / r) * r * 0.12, z + Math.sin(a) * o], [s, s * 0.8, s], hot > 0.42 ? tones(hot * 0.9) : crust, { stuff: SKIN.DARK, n: 6, seed: seed * 7 + k, under: 0.3 });
  }
}
export { arc };

/** Build in both Joiners inside one frame. */
export const aim = (K, G, at, turn, fn) => K.in(at, turn, () => G.in(at, turn, fn));
/** Where the plaster has come off a painted face: bare stone with a dark broken edge above. */
export function flake(K, at, x, y, r, seed, { d = LIFT * 2, tone = SAND[2] } = {}) {
  const P = Array.from({ length: 9 }, (_, k) => {
    const a = (k / 9) * TAU;
    const w = 0.6 + h1(k, seed, 11) * 0.6;
    return [x + Math.cos(a) * (typeof r === 'number' ? r : r[0]) * w, y + Math.sin(a) * (typeof r === 'number' ? r : r[1]) * w];
  });
  K.next();
  fill(K, at, P, tone, { d, star: true });
  line(K, at, P.slice(0, 5), (t) => 0.02 * Math.sin(t * Math.PI) + 0.004, shade(tone, 0.62), { d: d * 1.2 });
}
