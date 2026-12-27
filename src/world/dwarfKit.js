import { hash3, mix, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { cross, go, len3, lerp3, sub, unit } from './cutKit.js';
import { BRASS_C, IRON_C, IRON_DARK, ROPE_C, anvil, bucket, flame, sag, wheel } from './furnish.js';

/**
 * The dwarves' masonry and the miners' gear of Casindora: hewn blocks with struck corners, pointed arches of cut stones,
 * strokes of runes, carved heads with plaited beards, round poles with their lashings. The builders of
 * casindoraModels.js and casindoraTownModels.js are put together from these.
 */

export const TAU = Math.PI * 2;
export const UP = [0, 1, 0];
export const GRANITE = [0x8f8c88, 0x86837f, 0x9a9792, 0x7e7b77];
export const DARK = [0x5d5a58, 0x55524f, 0x66635f, 0x4e4b49];
export const GOLD = 0xe2b33c;
export const BRONZE = 0xa86f32;
export const RUNE = 0x7fe8ff;
export const FIRE = [0xff6a14, 0xffa040, 0xffe080];
export const TIMBER = 0x6a4628;
export const PLANK = [0x8a6238, 0x7e5832, 0x94693c];

/** A Joiner for what is solid, one for what glows and one for what is lit from within. */
export const trio = (seed) => {
  const K = new Joiner(seed);
  const lit = [new Joiner(seed + 1), new Joiner(seed + 2)];
  for (const G of lit) {
    G.foot = 1;
    G.vary = 0;
  }
  return [K, ...lit];
};

/** A ring of corners at height y: a rectangle `w` by `d` with its corners struck off by `c`. */
export const rect = (w, d, y, c = 0, x = 0, z = 0) => {
  const [a, b] = [w / 2, d / 2];
  const P = c ? [[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]] : [[-a, -b], [a, -b], [a, b], [-a, b]];
  return P.map(([p, q]) => [x + p, y, z + q]);
};
/** A ring of `n` corners at height y, `rx` by `rz`. */
export const ngon = (n, rx, y, { rz = rx, spin = 0, x = 0, z = 0 } = {}) => Array.from({ length: n }, (_, k) => {
  const a = ((k + spin) / n) * TAU;
  return [x + Math.cos(a) * rx, y, z + Math.sin(a) * rz];
});

const middle = (R) => R.reduce((s, p) => go(s, p, 1 / R.length), [0, 0, 0]);
const normalOf = (P, out) => {
  let n = [0, 0, 0];
  for (let k = 1; k < P.length - 1; k++) n = go(n, cross(sub(P[k], P[0]), sub(P[k + 1], P[0])), 1);
  n = unit(n);
  return n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? go([0, 0, 0], n, -1) : n;
};

/**
 * One hewn body through rings of corners, each with as many as the last, from its foot up. An edge is worn where the faces
 * on it turn from each other. `color` is a tone or (band, side) => tone; `ends` closes the first ('a') and the last ('b').
 */
export function loft(K, rings, color, { stuff = SKIN.STONE, grain = null, ends = 'b', keep = false, end = null, sharp = 0.88, skip = null } = {}) {
  if (!keep) K.next();
  const old = [K.stuff, K.grain];
  K.of(stuff, grain);
  const n = rings[0].length;
  const val = (k, j) => (typeof color === 'function' ? color(k, j) : color);
  const mids = rings.map(middle);
  const F = [];
  for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < n; j++) {
    const i = (j + 1) % n;
    const P = [rings[k][j], rings[k][i], rings[k + 1][i], rings[k + 1][j]].filter((p, q, A) => len3(sub(p, A[(q + 1) % A.length])) > 1e-5);
    if (P.length < 3) {
      F.push(null);
      continue;
    }
    F.push({ P, n: normalOf(P, sub(middle(P), lerp3(mids[k], mids[k + 1], 0.5))), whole: P.length === 4 });
  }
  const at = (k, j) => (k < 0 || k >= rings.length - 1 ? null : F[k * n + ((j + n) % n)]);
  const worn = (a, b) => (!b || a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2] < sharp ? 1 : 0);
  for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < n; j++) {
    const f = at(k, j);
    if (!f || (skip && skip(k, j))) continue;
    K.face(f.P, f.n, val(k, j), { rims: f.whole ? [worn(f, at(k - 1, j)), worn(f, at(k, j + 1)), worn(f, at(k + 1, j)), worn(f, at(k, j - 1))] : null });
  }
  const last = rings.length - 1;
  const cap = (R, from) => K.face(R, sub(middle(R), middle(from)), end ?? val(0, 0), { rims: R.map(() => 1) });
  if (ends.includes('a')) cap(rings[0], rings[1]);
  if (ends.includes('b') && len3(sub(rings[last][0], rings[last][1])) > 1e-4) cap(rings[last], rings[last - 1]);
  [K.stuff, K.grain] = old;
  return K;
}

/** A dressed block between two corners, its upper edge (and, with `all`, its upright ones) struck off by `b`. */
export function block(K, x0, y0, z0, x1, y1, z1, color, { b = 0.04, all = false, ...o } = {}) {
  const [w, d, x, z] = [x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2];
  const c = all ? b : 0;
  return loft(K, [rect(w, d, y0, c, x, z), rect(w, d, y1 - b, c, x, z), rect(w - b * 2, d - b * 2, y1, c * 0.6, x, z)], color, o);
}

/* ------------------------------------------------------------ arches ------------------------------------------------------------ */

/** Half the width of a pointed opening `y` above its spring; its sides stand straight below that. */
export const pointed = (hw, y, rise) => {
  if (y <= 0) return hw;
  const t = Math.min(1, y / rise);
  return hw * (1 - t * t * 0.9) * Math.sqrt(1 - t * 0.55) * (t >= 1 ? 0 : 1);
};
/** Its outline from the right foot over the point to the left foot: `jamb` stones up each side, `n` to each half of the head. */
export function pointedPath(hw, spring, rise, { jamb = 6, n = 6, y0 = 0 } = {}) {
  const side = [];
  for (let k = 0; k < jamb; k++) side.push([hw, y0 + ((spring - y0) * k) / jamb]);
  for (let k = 0; k < n; k++) side.push([pointed(hw, (k / n) * rise, rise), spring + (k / n) * rise]);
  return [...side, [0, spring + rise], ...side.slice().reverse().map(([x, y]) => [-x, y])];
}
/** A round-headed outline of the same kind. */
export function roundPath(hw, spring, { jamb = 3, n = 9, y0 = 0, flat = 1 } = {}) {
  const P = [];
  for (let k = 0; k < jamb; k++) P.push([hw, y0 + ((spring - y0) * k) / jamb]);
  for (let k = 0; k <= n; k++) P.push([Math.cos((k / n) * Math.PI) * hw, spring + Math.sin((k / n) * Math.PI) * hw * flat]);
  for (let k = jamb - 1; k >= 0; k--) P.push([-hw, y0 + ((spring - y0) * k) / jamb]);
  return P;
}
/** The path moved outward by `w`, mitred at its corners. */
export function offset(path, w) {
  return path.map((p, k) => {
    const a = path[Math.max(0, k - 1)];
    const b = path[Math.min(path.length - 1, k + 1)];
    const n0 = unit([p[1] - a[1], a[0] - p[0], 0]);
    const n1 = unit([b[1] - p[1], p[0] - b[0], 0]);
    const s = k === 0 ? n1 : k === path.length - 1 ? n0 : unit(go(n0, n1, 1));
    const c = k === 0 || k === path.length - 1 ? 1 : Math.max(0.6, s[0] * n1[0] + s[1] * n1[1]);
    return [p[0] + (s[0] * w) / c, p[1] + (s[1] * w) / c];
  });
}
/** Cut stones set round an opening: `wide` of them showing on the face at z1, `deep` back to z0. Returns the middles of their faces. */
export function archRing(K, path, wide, z0, z1, color, { gap = 0.012, proud = 0, stuff = SKIN.STONE, cx = 0 } = {}) {
  const out = offset(path, wide);
  const at = [];
  K.of(stuff);
  for (let k = 0; k < path.length - 1; k++) {
    K.next();
    const g = gap / Math.max(0.05, Math.hypot(path[k + 1][0] - path[k][0], path[k + 1][1] - path[k][1]));
    const q = (P, t) => [cx + P[k][0] + (P[k + 1][0] - P[k][0]) * t, P[k][1] + (P[k + 1][1] - P[k][1]) * t];
    const [a, b, c, d] = [q(path, g), q(path, 1 - g), q(out, 1 - g), q(out, g)];
    const z = z1 + (k % 2 ? proud : 0);
    const tone = Array.isArray(color) ? color[Math.floor(hash3(k, 3, K.seed, 760) * color.length)] : color;
    const O = [...a, z0].map((v, i) => (v + [...c, z][i]) / 2);
    const F = (P, o) => K.face(P, o ?? sub(P.reduce((s, p) => go(s, p, 1 / P.length), [0, 0, 0]), O), tone, { rims: [1, 1, 1, 1] });
    F([[...a, z], [...b, z], [...c, z], [...d, z]], [0, 0, 1]);
    F([[...a, z], [...b, z], [...b, z0], [...a, z0]]);
    F([[...c, z], [...d, z], [...d, z0], [...c, z0]]);
    at.push({ at: [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, z], up: unit([c[0] + d[0] - a[0] - b[0], c[1] + d[1] - a[1] - b[1], 0]) });
  }
  K.of();
  return at;
}
/** A flat wall at z from (-w..w, y0..top) with the opening of `path` left out of it. */
export function wallRound(K, path, x0, x1, y0, top, z, color, { stuff = SKIN.STONE, cx = 0 } = {}) {
  K.next();
  K.of(stuff);
  const half = path.slice(0, (path.length + 1) >> 1);
  const peak = Math.min(top, half[half.length - 1][1]);
  for (let k = 0; k < half.length - 1; k++) {
    const [a, b] = [half[k], half[k + 1]];
    if (a[1] >= top) break;
    K.face([[cx + a[0], a[1], z], [x1, a[1], z], [x1, b[1], z], [cx + b[0], b[1], z]], [0, 0, 1], color);
    K.face([[cx - a[0], a[1], z], [x0, a[1], z], [x0, b[1], z], [cx - b[0], b[1], z]], [0, 0, 1], color);
  }
  if (peak < top) K.face([[x0, peak, z], [x1, peak, z], [x1, top, z], [x0, top, z]], [0, 0, 1], color);
  void y0;
  K.of();
}
/**
 * Courses of dressed stone over a wall (houseKit.js) from y0 to y1, fitted round what is left open in it: its `holes`, and an
 * arch whose half width at height y is `arch(y)` (less than nothing where there is none) about `mid` along the wall.
 */
export function ashlar(K, wall, y0, y1, color, { row = 0.5, long = 0.9, out = 0.05, mortar = null, seed = K.seed, stuff = SKIN.STONE, arch = null, mid = wall.len / 2, depth = 0 } = {}) {
  const n = Math.max(1, Math.round((y1 - y0) / row));
  const h = (y1 - y0) / n;
  const lay = (l0, l1, a, b, s) => {
    if (l1 - l0 < 0.05 || b - a < 0.04) return;
    K.stones(wall.at(l0, a, depth), go([0, 0, 0], wall.u, l1 - l0), [0, b - a, 0], color, { row: b - a, long, out, mortar, seed: s, stuff });
  };
  for (let r = 0; r < n; r++) {
    const [a, b] = [y0 + r * h, y0 + (r + 1) * h];
    let free = [[0, wall.len]];
    const cut = (p, q) => {
      free = free.flatMap(([l, m]) => (q <= l || p >= m ? [[l, m]] : [[l, p], [q, m]]));
    };
    const w = arch ? arch((a + b) / 2) : -1;
    if (w > 0) cut(mid - w, mid + w);
    wall.holes.forEach(([l0, c, l1, d], k) => {
      if (d <= a + 0.01 || c >= b - 0.01) return;
      cut(l0, l1);
      lay(l0, l1, a, c, seed + r * 17 + k);
      lay(l0, l1, d, b, seed + r * 17 + k + 5);
    });
    free.forEach(([l, m], k) => lay(l, m, a, b, seed + r * 31 + k * 7));
  }
}

/** Is (x, y) inside the opening of `path`, `by` metres past its edge? */
export const within = (path, x, y, by = 0) => {
  const half = path.slice(0, (path.length + 1) >> 1);
  if (y > half[half.length - 1][1] + by) return false;
  for (let k = 0; k < half.length - 1; k++) if (y <= half[k + 1][1]) return Math.abs(x) < lerp3([half[k][0], 0, 0], [half[k + 1][0], 0, 0], Math.max(0, (y - half[k][1]) / (half[k + 1][1] - half[k][1] || 1)))[0] + by;
  return Math.abs(x) < by;
};

/* ------------------------------------------------------------ carving ------------------------------------------------------------ */

/** The dwarves' runes, each a few straight strokes in a cell one high and 0.8 wide about x = 0. */
const RUNES = [
  [[0, 0, 0, 1], [0, 1, 0.36, 0.74], [0, 0.66, 0.36, 0.4]],
  [[-0.26, 0, -0.26, 1], [-0.26, 1, 0.28, 0.64], [0.28, 0.64, 0.28, 0]],
  [[0, 0, 0, 1], [0, 1, -0.36, 0.66], [0, 1, 0.36, 0.66]],
  [[-0.28, 0, -0.28, 1], [0.28, 0, 0.28, 1], [-0.28, 0.72, 0.28, 0.3]],
  [[-0.32, 0, 0, 0.5], [0, 0.5, 0.32, 0], [0, 0.5, 0, 1], [-0.3, 1, 0.3, 1]],
  [[0, 0, 0, 1], [-0.34, 0.24, 0.34, 0.76]],
  [[-0.3, 0.5, 0, 1], [0, 1, 0.3, 0.5], [0.3, 0.5, 0, 0], [0, 0, -0.3, 0.5]],
];
/** One rune: `at(a, b, d)` places it (a across, b up, d out of the face), `s` its height. Cut in light or laid in metal. */
export function glyph(G, at, s, k, color, { w = 0.13, d = 0.01, stuff = SKIN.BARE } = {}) {
  const old = G.stuff;
  G.of(stuff);
  for (const [x0, y0, x1, y1] of RUNES[((k % RUNES.length) + RUNES.length) % RUNES.length]) {
    const f = unit([x1 - x0, y1 - y0, 0]);
    const o = [-f[1] * w * 0.5, f[0] * w * 0.5];
    const e = [f[0] * w * 0.3, f[1] * w * 0.3];
    G.next();
    G.face([[x0 - o[0] - e[0], y0 - o[1] - e[1]], [x1 - o[0] + e[0], y1 - o[1] + e[1]], [x1 + o[0] + e[0], y1 + o[1] + e[1]], [x0 + o[0] - e[0], y0 + o[1] - e[1]]].map(([a, b]) => at(a * s, b * s, d)), sub(at(0, 0, 1), at(0, 0, 0)), color, { rims: stuff === SKIN.BARE ? null : [1, 1, 1, 1] });
  }
  G.of(old);
}

/** A band of angular key-work from `a` along `u` (unit), `len` long and `h` high, standing out along `n`. */
export function keyBand(K, a, u, n, len, h, color, { step = h * 1.6, out = 0.05, stuff = SKIN.BRASS, back = null } = {}) {
  const m = Math.max(1, Math.round(len / step));
  const s = len / m;
  const at = (l, y, d) => go(go(go(a, u, l), UP, y), n, d);
  K.of(stuff, u);
  if (back != null) {
    K.next();
    K.face([at(0, 0, out * 0.4), at(len, 0, out * 0.4), at(len, h, out * 0.4), at(0, h, out * 0.4)], n, back, { stuff: SKIN.DARK });
  }
  const t = h * 0.16;
  for (const y of [0, h - t]) K.bar(at(0, y + t / 2, out / 2), at(len, y + t / 2, out / 2), t, out, color, { up: n, stuff });
  for (let k = 0; k < m; k++) {
    // A peak and a stud in each cell.
    const [x0, x1, x2] = [k * s, (k + 0.5) * s, (k + 1) * s];
    for (const [p, q] of [[[x0, t], [x1, h - t]], [[x1, h - t], [x2, t]]]) K.bar(at(p[0], p[1], out * 0.45), at(q[0], q[1], out * 0.45), t * 1.1, out * 0.9, shade(color, 0.94), { up: n, stuff, skip: 'nf' });
    loft(K, [0.12, 0.06].map((r, i) => [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([p, q]) => at(x1 + p * r * h, h * 0.32 + q * r * h, out * (0.4 + i * 0.6)))), shade(color, 1.1), { stuff });
  }
  K.of();
}

/** A plait hanging through points: strands crossing over each other, thinning to its tip. */
export function plait(K, pts, r, color, { stuff = SKIN.STONE, sides = 6, knots = null } = {}) {
  const n = pts.length - 1;
  const P = [];
  const m = knots ?? n * 2;
  for (let k = 0; k <= m * 2; k++) {
    const t = (k / (m * 2)) * n;
    const i = Math.min(n - 1, Math.floor(t));
    const p = lerp3(pts[i], pts[i + 1], t - i);
    P.push(go(p, [1, 0, 0], ((k >> 1) % 2 ? 1 : -1) * r * 0.13 * (k % 2)));
  }
  K.line(P, (t) => r * (1 - t * 0.45) * (Math.round(t * m * 2) % 2 ? 1.12 : 0.78), (t, j) => shade(color, (Math.floor(t * m) % 2 ? 1.06 : 0.94) - (j % 2) * 0.04), { sides, stuff });
}

/**
 * A dwarf's head carved to look along +z, one unit from chin to brow-top, its neck at the frame's origin: deep eyes under a
 * heavy brow, a broad nose, moustaches, a plaited beard and a ridged helm. `beard` is how far the plaits hang.
 */
export function dwarfHead(K, { stone = GRANITE[0], hair = shade(stone, 1.12), metal = GOLD, helm = shade(stone, 0.72), beard = 1.1, hairStuff = SKIN.STONE, relief = false, crest = true, plaits = 5, eyes = 0x26262b } = {}) {
  const S = SKIN.STONE;
  loft(K, [rect(0.5, 0.5, 0, 0.1, 0, -0.02), rect(0.68, 0.62, 0.2, 0.13), rect(0.76, 0.68, 0.45, 0.14, 0, -0.02), rect(0.76, 0.7, 0.78, 0.14, 0, -0.04)], stone, { ends: '' });
  // The brow, its two halves drawn down to the nose; the eyes deep under it.
  for (const s of [-1, 1]) {
    loft(K, [[0.5, 0.64, 0.36, 0.07, 0.1], [0.62, 0.7, 0.36, 0.06, 0.09]].map(([y0, y1, z, a, b]) => [[s * 0.03, y0 - a, z - 0.12], [s * 0.4, y0 + 0.02, z - 0.18], [s * 0.4, y1 - 0.02, z - 0.16], [s * 0.03, y1 - b, z - 0.1]]).map((R, i) => R.map(([x, y, z]) => [x, y, z + (i ? 0.13 : 0)])), shade(hair, 0.96), { stuff: hairStuff });
    K.box(s * 0.07, 0.46, 0.29, s * 0.27, 0.56, 0.335, eyes, { stuff: SKIN.DARK });
    K.box(s * 0.13, 0.485, 0.33, s * 0.21, 0.545, 0.345, shade(stone, 1.25), { stuff: S });
    // Cheek.
    loft(K, [[[s * 0.08, 0.24, 0.3], [s * 0.34, 0.22, 0.24], [s * 0.36, 0.44, 0.22], [s * 0.1, 0.46, 0.3]], [[s * 0.12, 0.29, 0.38], [s * 0.26, 0.28, 0.35], [s * 0.27, 0.4, 0.33], [s * 0.13, 0.42, 0.37]]], shade(stone, 1.04));
  }
  loft(K, [[[-0.13, 0.27, 0.28], [0.13, 0.27, 0.28], [0.07, 0.6, 0.3], [-0.07, 0.6, 0.3]], [[-0.1, 0.29, 0.5], [0.1, 0.29, 0.5], [0.04, 0.56, 0.38], [-0.04, 0.56, 0.38]]], shade(stone, 1.06));
  // Moustaches sweep out and down, each ending in a ring.
  for (const s of [-1, 1]) K.line([[s * 0.02, 0.24, 0.4], [s * 0.16, 0.2, 0.45], [s * 0.3, 0.08, 0.42], [s * 0.36, -0.1, 0.38], [s * 0.35, -0.24, 0.36]], (t) => 0.075 * (1 - t * 0.6), hair, { sides: 6, stuff: hairStuff });
  // The beard: a body of combed locks behind, plaits before it with rings of metal.
  const b = beard;
  loft(K, [rect(0.72, 0.3, 0.24, 0.1, 0, 0.16), rect(0.86, 0.36, 0.02, 0.12, 0, 0.22), rect(0.8, 0.32, -b * 0.4, 0.12, 0, 0.26), rect(0.4, 0.2, -b * 0.8, 0.08, 0, 0.28), rect(0.14, 0.08, -b, 0.03, 0, 0.28)], (k, j) => shade(hair, 0.86 + (j % 2) * 0.06), { stuff: hairStuff, ends: 'b' });
  for (let k = 0; k < plaits; k++) {
    const u = plaits > 1 ? (k / (plaits - 1)) * 2 - 1 : 0;
    const L = b * (1.02 - Math.abs(u) * 0.34);
    const top = 0.16 - Math.abs(u) * 0.05;
    const P = [[u * 0.3, top, 0.37 - u * u * 0.06], [u * 0.37, top - L * 0.35, 0.43 - u * u * 0.08], [u * 0.3, top - L * 0.7, 0.44 - u * u * 0.08], [u * 0.24, top - L, 0.41 - u * u * 0.06]];
    plait(K, P, 0.095, shade(hair, 1.02 - (k % 2) * 0.05), { stuff: hairStuff, knots: 4 });
    const e = lerp3(P[2], P[3], 0.55);
    K.turn(e, sub(P[3], P[2]), [[0.05, -0.05], [0.082, -0.045, metal, SKIN.BRASS], [0.082, 0.04, metal, SKIN.BRASS], [0.05, 0.05, metal, SKIN.BRASS]], { sides: 7 });
  }
  // The helm: a banded rim with a nose-piece, a dome in plates, cheek guards, a crest.
  const h = [[0.84, 0.8, 0.66], [0.86, 0.82, 0.8], [0.72, 0.7, 0.98], [0.42, 0.42, 1.12], [0.12, 0.14, 1.16]];
  loft(K, h.map(([w, d, y]) => rect(w, d, y, w * 0.2, 0, -0.03)), (k, j) => shade(helm, k === 0 ? 1.16 : 0.96 + (j % 2) * 0.08), { stuff: S });
  loft(K, [rect(0.9, 0.86, 0.66, 0.18, 0, -0.03), rect(0.92, 0.88, 0.69, 0.18, 0, -0.03), rect(0.92, 0.88, 0.77, 0.18, 0, -0.03), rect(0.86, 0.82, 0.8, 0.17, 0, -0.03)], metal, { stuff: SKIN.BRASS, ends: '' });
  loft(K, [[[-0.07, 0.76, 0.38], [0.07, 0.76, 0.38], [0.05, 0.44, 0.44], [-0.05, 0.44, 0.44]], [[-0.05, 0.76, 0.46], [0.05, 0.76, 0.46], [0.03, 0.46, 0.52], [-0.03, 0.46, 0.52]]], shade(metal, 0.94), { stuff: SKIN.BRASS });
  for (const s of [-1, 1]) {
    loft(K, [[[s * 0.37, 0.7, 0.2], [s * 0.37, 0.7, -0.22], [s * 0.37, 0.16, -0.12], [s * 0.36, 0.1, 0.16]], [[s * 0.45, 0.68, 0.17], [s * 0.45, 0.68, -0.19], [s * 0.43, 0.2, -0.1], [s * 0.42, 0.15, 0.13]]], shade(helm, 1.06));
    if (!relief) K.turn([s * 0.43, 0.72, -0.05], [s, 0, 0], [[0.13, 0], [0.12, 0.05, metal], [0.05, 0.09, metal], [0, 0.1, metal]], { sides: 8, stuff: SKIN.BRASS });
  }
  if (crest) {
    // A ridge from brow to nape, stepped like a mountain.
    const R = [[0.4, 0.8, 0.86], [0.34, 0.96, 1.08], [0.2, 1.06, 1.26], [0, 1.12, 1.4], [-0.2, 1.06, 1.28], [-0.36, 0.94, 1.08], [-0.42, 0.78, 0.84]];
    for (let k = 0; k < R.length - 1; k++) {
      const [p, q] = [R[k], R[k + 1]];
      K.next();
      K.of(SKIN.BRASS);
      K.hexa([[-0.05, p[1] - 0.05, p[0]], [0.05, p[1] - 0.05, p[0]], [0.05, q[1] - 0.05, q[0]], [-0.05, q[1] - 0.05, q[0]], [-0.035, p[2], p[0]], [0.035, p[2], p[0]], [0.035, q[2], q[0]], [-0.035, q[2], q[0]]], shade(metal, 0.92 + (k % 2) * 0.12), { skip: 'n' });
      K.of();
    }
  }
}

/* ------------------------------------------------------------ poles, planks, rope ------------------------------------------------------------ */

/** A peeled round pole from a to b, a little thinner at b, with its sawn ends. */
export function pole(K, a, b, r, color = TIMBER, { r1 = r * 0.86, sides = 7, ends = 'ab', stuff = SKIN.ROUGH, bow = 0 } = {}) {
  const d = sub(b, a);
  const L = len3(d);
  const f = unit(d);
  if (bow) K.line([a, go(lerp3(a, b, 0.35), UP, bow * 0.8), go(lerp3(a, b, 0.65), UP, bow), b], (t) => r + (r1 - r) * t, color, { sides, stuff });
  else K.turn(a, f, [[r, 0], [((r + r1) / 2) * 1.03, L * 0.5, color, stuff], [r1, L, shade(color, 1.03), stuff]], { sides, grain: 'along' });
  for (const [e, o, rr, s] of [['a', a, r, -1], ['b', b, r1, 1]]) if (ends.includes(e)) K.disc(o, go([0, 0, 0], f, s), rr, 0xb08a58, { sides, stuff: SKIN.END });
}
/** Turns of rope (or of iron) round something `r` thick at p, about the way `f`. */
export function lash(K, p, f, r, turns = 3, { color = ROPE_C, thick = r * 0.2, sides = 7, stuff = SKIN.ROPE } = {}) {
  const o = unit(f);
  for (let k = 0; k < turns; k++) K.turn(go(p, o, (k - (turns - 1) / 2) * thick * 2), o, [[r, -thick], [r + thick, 0, shade(color, 0.92 + (k % 2) * 0.1), stuff], [r, thick, shade(color, 0.92 + (k % 2) * 0.1), stuff]], { sides });
}
/** A strap of iron round a squared post, its middle at p. */
export function strap(K, p, w, d, h, color = IRON_C, out = 0.012) {
  loft(K, [rect(w + out * 2, d + out * 2, p[1] - h / 2, 0, p[0], p[2]), rect(w + out * 2, d + out * 2, p[1] + h / 2, 0, p[0], p[2])], color, { stuff: SKIN.IRON, ends: 'ab' });
}
/** Loose stones round a foot: `n` of them on a ring `r` (or [rx, rz]) about c. */
export function rubble(K, c, r, n, size, tones, seed, { stuff = SKIN.STONE, from = 0, to = 1, sink = 0.2 } = {}) {
  const [rx, rz] = typeof r === 'number' ? [r, r] : r;
  for (let k = 0; k < n; k++) {
    const q = (i) => hash3(k, i, seed, 761);
    const a = (from + ((to - from) * (k + 0.5 + (q(1) - 0.5) * 0.6)) / n) * TAU;
    const s = size * (0.6 + q(2) * 0.8);
    const m = 0.94 + q(3) * 0.16;
    K.chunk([c[0] + Math.cos(a) * rx * m, c[1] + s * (0.5 - sink), c[2] + Math.sin(a) * rz * m], [s, s * (0.6 + q(4) * 0.3), s * (0.8 + q(5) * 0.3)], tones[Math.floor(q(6) * tones.length)], { n: 7, seed: seed * 31 + k, stuff });
  }
}

export { BRASS_C, IRON_C, IRON_DARK, ROPE_C, Joiner, SKIN, anvil, bucket, cross, flame, go, hash3, len3, lerp3, mix, pieces, sag, shade, sub, unit, wheel };
