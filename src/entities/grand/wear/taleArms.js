import { hash3 } from '../../../engine/voxel.js';
import { forge, lit, met, tone, blend, lerp, prof, line, smooth, track, ring } from '../../forgeKit.js';
import { noise, wrapT } from '../castleKit.js';

/**
 * What the Unwritten Tale is made of, and the weapons and the shield out of it (src/data/midCasGear.js): heavy paper in
 * hard folds with half a sentence on it, ink gone hard, sealing wax, a gold line on a crease. The suits and the trinkets
 * are in tale.js. Paper is painted at little over half its brightness: in the game's light it comes out cream.
 */
const { abs, sin, cos, min, max, hypot, atan2, floor, sqrt, sign, PI } = Math;
const TAU = PI * 2;
export const P = { deep: 0x4c4130, lo: 0x776a50, mid: 0x9a8e74, hi: 0xb4a98e, edge: 0xcfc5ab };
export const INK = { deep: 0x07070d, lo: 0x0e0f1a, mid: 0x171a2a, hi: 0x2a3050, edge: 0x4a5690, blue: 0x2c3f7c, glow: 0x3a62d0, line: 0x2b2733, wash: 0x565a6c };
export const WAX = { deep: 0x360a0e, lo: 0x5a1216, mid: 0x82191c, hi: 0xa43030, edge: 0xca6058 };
export const AU = { lo: 0x523a14, mid: 0x886422, hi: 0xb48a34, edge: 0xdcb45c };
export const HIDE = { lo: 0x20120a, mid: 0x452817, hi: 0x643e26, edge: 0x8a5a3a };
export const BRASS = { lo: 0x4a3410, mid: 0x7c5a1e, hi: 0xa67e30, edge: 0xd2ac58 };
export const PENCIL = { lo: 0x3c3c44, mid: 0x5a5a64, hi: 0x8a8a96 };
const STEEL = { lo: 0x3e444e, mid: 0x6c7480, hi: 0x98a0ac, edge: 0xdce4ee };
const gold = (k = 0) => met(k > 0.6 ? AU.edge : k > 0.2 ? AU.hi : k > -0.4 ? AU.mid : AU.lo);

/* ------------------------------ what it is written in ------------------------------ */

/** Letters five high, each as wide as it needs. */
const ABC = Object.fromEntries(Object.entries({
  A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011', D: '110 101 101 101 110', E: '111 100 110 100 111', F: '111 100 110 100 100', G: '0111 1000 1011 1001 0111',
  H: '101 101 111 101 101', I: '1 1 1 1 1', J: '001 001 001 101 010', K: '1001 1010 1100 1010 1001', L: '100 100 100 100 111', M: '10001 11011 10101 10001 10001', N: '1001 1101 1011 1001 1001',
  O: '0110 1001 1001 1001 0110', P: '110 101 110 100 100', Q: '0110 1001 1001 1010 0101', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010', U: '101 101 101 101 111',
  V: '101 101 101 101 010', W: '10001 10001 10101 11011 10001', X: '101 101 010 101 101', Y: '101 101 010 010 010', Z: '111 001 010 100 111', ' ': '00 00 00 00 00', '.': '0 0 0 0 1', ',': '00 00 00 01 10',
}).map(([k, v]) => [k, v.split(' ')]));
/** `text` as something to ask: is there ink at (u, v), u along it from its start and v up from its foot, `s` units to a dot? `.each(fn)` gives every dot of it instead. */
export function words(text) {
  const at = [];
  for (const c of text) { const g = ABC[c]; for (let i = 0; i < g[0].length; i++) at.push([g, i]); at.push(null); }
  const f = (u, v, s) => { const i = floor(u / s), j = 4 - floor(v / s); return i >= 0 && j >= 0 && j < 5 && at[i]?.[0][j][at[i][1]] === '1'; };
  f.each = (fn) => at.forEach((g, i) => { for (let j = 0; j < 5; j++) if (g?.[0][j][g[1]] === '1') fn(i, j); });
  return f;
}
/**
 * Handwriting too small to read: lines `gap` apart, in words, a tall letter here and there. `s` is the size of a stroke
 * in units, `u` runs along the line and `v` up the page. Nobody finished it, so some lines stop.
 */
export function script(u, v, { gap = 3.4, s = 0.8, seed = 1, short = 0.3 } = {}) {
  const row = floor(v / gap), r = (v - row * gap) / s;
  if (r >= 2) return false;
  const cell = floor(u / s), word = floor(cell / 7), cut = 2 + floor(hash3(word, row, seed, 31) * 4);
  if (((cell % 7) + 7) % 7 === cut || hash3(row, floor(u / 26), seed, 32) < short * 0.4) return false;
  return r < 1 || hash3(cell, row, seed, 33) > 0.74;
}

/* ------------------------------ what it is folded from ------------------------------ */

/** Cream paper: `k` is how the fold lies to the light, from -1 (turned away) to 1. */
export const page = (k = 0) => (k > 0.5 ? P.edge : k > 0 ? blend(P.hi, P.edge, k) : k > -0.5 ? blend(P.hi, P.mid, -k * 2) : blend(P.mid, P.lo, -k * 2 - 1));

/**
 * One flat facet of folded paper: a polygon with its corners in order, `h` half thick. paint(e, u, v, s) reads e the
 * units in from its nearest edge, u along its first side, v away from it, and s which face is being looked at.
 */
export function leaf(f, pts, paint, h = 0.5) {
  const col = typeof paint === 'function' ? paint : () => paint, [A, B] = pts, C = pts[pts.length - 1];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); };
  const U = unit(sub(B, A)), N = unit(cross(U, sub(C, A))), V = cross(N, U), H = max(h, 0.87 / f.K), slack = 0.4 / f.K;
  const sides = pts.map((a, i) => { const b = pts[(i + 1) % pts.length], m = unit(cross(N, sub(b, a))); return [a, m]; });
  const lo = [0, 1, 2].map((i) => min(...pts.map((p) => p[i])) - H), hi = [0, 1, 2].map((i) => max(...pts.map((p) => p[i])) + H);
  f.fill(...lo, ...hi, (x, y, z) => {
    const q = [x - A[0], y - A[1], z - A[2]], n = dot(q, N);
    if (abs(n) > H) return null;
    let e = 1e9;
    for (const [a, m] of sides) { const d = (x - a[0]) * m[0] + (y - a[1]) * m[1] + (z - a[2]) * m[2]; if (d < -slack) return null; if (d < e) e = d; }
    return col(max(0, e), dot(q, U), dot(q, V), sign(n) || 1);
  });
}

/**
 * A fan of `n` pleats in the x-z plane from (x, y, z), opening from angle a0 to a1 (from +z toward +x), `len(t)` long, its
 * folds standing `deep` to each side. paint(t, i, r, e): t across the fan, i the pleat, r out along it 0 to 1, e from a fold.
 */
export function fan(f, [x, y, z], a0, a1, n, len, paint, { deep = 1, root = 0, h = 0.45 } = {}) {
  const L = typeof len === 'function' ? len : () => len;
  const at = (i, r) => { const a = lerp(a0, a1, i / n), d = root + (L(i / n) - root) * r, w = deep * (i & 1 ? 1 : -1) * (0.15 + r * 0.85); return [x + sin(a) * d, y + w, z + cos(a) * d]; };
  for (let i = 0; i < n; i++) leaf(f, [at(i, 0), at(i, 1), at(i + 1, 1), at(i + 1, 0)], (e, u) => paint((i + 0.5) / n, i, min(1, u / (L(i / n) - root)), e), h);
}

/**
 * A paper crane, `s` from its back to a wing's tip: `ahead` the way it faces and `up` its top, at `o`. `cols` [lit, turned,
 * shaded, beak]. `lift` is how high its wings are held, `sweep` how far back, and `chord` half their width at the root.
 */
export function crane(f, o, s, { ahead = [0, -1, 0], up = [0, 0, 1], cols = [P.edge, P.hi, P.lo, INK.mid], lift = 0.5, sweep = 0.1, chord = 0.31, h = 0.35 } = {}) {
  const side = [ahead[1] * up[2] - ahead[2] * up[1], ahead[2] * up[0] - ahead[0] * up[2], ahead[0] * up[1] - ahead[1] * up[0]];
  const at = (a, r, u) => [0, 1, 2].map((i) => o[i] + (ahead[i] * a + side[i] * r + up[i] * u) * s);
  for (const k of [-1, 1]) {
    // The wing in two facets, creased from the root to the tip; then half of the body under it.
    const tip = at(-sweep, k, lift);
    leaf(f, [at(chord, k * 0.06, 0.14), at(0, k * 0.1, 0.2), tip], cols[0], h);
    leaf(f, [at(0, k * 0.1, 0.2), at(-chord, k * 0.06, 0.12), tip], cols[1], h);
    leaf(f, [at(0.42, 0, 0.08), at(0, k * 0.2, 0.08), at(0, 0, -0.26)], k > 0 ? cols[1] : cols[2], h);
    leaf(f, [at(-0.42, 0, 0.08), at(0, k * 0.2, 0.08), at(0, 0, -0.26)], cols[2], h);
    leaf(f, [at(0.42, 0, 0.08), at(0, k * 0.2, 0.08), at(-0.42, 0, 0.08), at(0, 0, 0.34)], k > 0 ? cols[0] : cols[1], h);
  }
  f.tube([at(0.3, 0, 0), at(0.72, 0, 0.62)], [s * 0.13, s * 0.06], (t, q, x, y, z, d) => (d > 0 ? cols[0] : cols[1]), { curve: false });
  f.tube([at(0.7, 0, 0.62), at(1.02, 0, 0.42)], [s * 0.075, 0.1], (t) => (t > 0.5 ? cols[3] : cols[0]), { curve: false });
  f.tube([at(-0.3, 0, 0), at(-0.9, 0, 0.56)], [s * 0.13, 0.1], (t, q, x, y, z, d) => (d > 0 ? cols[1] : cols[2]), { curve: false });
}

/** Sealing wax: a round of it with a rim pushed up, its face at `+y` and `-y`. `relief(u, v)` is 0 to 1 of what was pressed in it, u and v from -1 to 1. */
export function seal(f, [x, y, z], r, thick, relief, { seed = 1, both = true } = {}) {
  const edge = (a) => r * (1 + sin(a * 3 + seed) * 0.05 + sin(a * 5 + seed * 2.3) * 0.045 + sin(a * 2 - seed) * 0.05);
  f.fill(x - r * 1.2, both ? y - thick : y - 0.2, z - r * 1.2, x + r * 1.2, y + thick, z + r * 1.2, (px, py, pz) => {
    const u = px - x, v = pz - z, d = hypot(u, v), R = edge(atan2(v, u)), o = d / R, s = py < y ? -1 : 1;
    if (o > 1) return null;
    const m = o < 0.72 ? relief((u / r / 0.72) * s, v / r / 0.72) : 0;
    const top = o < 0.72 ? 0.5 + m * 0.34 : o < 0.8 ? 0.72 : 0.98 * sqrt(max(0, 1 - ((o - 0.86) / 0.155) ** 2)) * 0.35 + 0.6;
    const q = abs(py - y) / thick;
    if (q > top) return null;
    if (q < top - 0.32) return WAX.lo;
    if (o < 0.72) return m > 0.5 ? (v + u * s * 0.5 > r * 0.16 ? WAX.edge : WAX.hi) : tone(WAX.mid, 0.86);
    return o < 0.8 ? WAX.lo : v - u * s * 0.4 > r * 0.3 ? WAX.edge : v < -r * 0.4 ? WAX.mid : WAX.hi;
  });
}
/** Her face as it is on the letters: a crown, a brow, a nose turned to the left, a long neck. */
const queen = (u, v) => {
  const crown = v > 0.3 && v < 0.84 && abs(u - 0.06) < 0.42 + (v - 0.3) * 0.16 && (v < 0.48 || abs(wrapT(u - 0.06 + 0.13, 0.27) - 0.135) < 0.1 * (1 - (v - 0.48) / 0.46));
  const head = ((u - 0.04) / 0.36) ** 2 + ((v - 0.02) / 0.42) ** 2 < 1, nose = v < 0.1 && v > -0.16 && u < -0.2 && u > -0.34 - (0.1 - v) * 0.7;
  const neck = v < -0.2 && v > -0.9 && abs(u - 0.14) < 0.15 + max(0, -0.6 - v) * 1.2, bun = hypot(u - 0.42, v - 0.1) < 0.17;
  if (crown) return v < 0.36 ? 0.3 : 1;
  return (head || nose || bun || neck) && !(hypot(u + 0.12, v - 0.08) < 0.07) ? 0.8 : 0;
};
/** A strip of ribbon in the x-z plane, notched at its end. */
const ribbon = (f, path, w, cy, c = WAX) => f.blade({ path, l: (t, a) => w, r: w, h: 0.42, bevel: 0.3, cy }, (p) => (p.t > 0.86 && abs(p.s) < (p.t - 0.86) * 7 * w ? null : p.d < 0.5 ? c.lo : abs(wrapT(p.a, 7) - 3.5) < 1 ? c.hi : c.mid));

/* ------------------------------ the knight's ------------------------------ */

const CUT = words('YOU WILL NOT FEEL IT');

/* ------------------------------ her two ------------------------------ */

const BONE = { lo: 0x6e6450, mid: 0xa69c84, hi: 0xc4baa2, raw: 0xd8d0ba };
const ENAMEL = { mid: 0x9c9a98, hi: 0xc2bfba };
const TO = words('TO WHOM IT MAY CONCERN');
/** Bone that has been turned: rings where the tool stood, and a grain that goes with the length of it. */
const ivory = (x, u, r) => (wrapT(x + 40, 3.1) < 0.34 ? BONE.lo : noise(x * 0.3, u, 0, 1.6, 9) > 0.86 ? 0x96896e : BONE[x > 7 || x < -7 ? 'hi' : 'mid']);

/* ------------------------------ his three ------------------------------ */

const RED = { lo: 0x40090c, mid: 0x6c1114, hi: 0x821c1a, edge: 0xa84034 };
const MARK = words('BEGIN AGAIN');
/** Where the end of it has been chewed. */
const bite = (x, y, z) => [[8.4, 38, 2.6], [8.8, 43, 2.2], [-8.6, 35, 2.4], [-8.2, 47, 2.8], [-8.9, 41, 2], [8.6, 60, 1.9]].some(([bx, bz, r]) => hypot(x - bx, (z - bz) * 0.8, y * 0.3) < r);
const LOST = words('AND SO');

/** One half of a pair of paper shears, the rivet gone from it. `thread` is the one with some of a sentence still on it. */
function shear(thread) {
  const f = forge({ K: 3.1, x: [-12, 19], y: 6, z: [-25, 75] });
  // The bow: a loop of black japan that goes round the whole fist, lined where it has been worn to the iron.
  const japan = (x, y, z, e) => (e ? gold(0.2) : noise(x, y, z, 2.6, 5) > 0.9 ? 0x343039 : 0x17151a);
  const loop = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; loop.push([5.6 - cos(a) * 6.4, 0, -3.4 + sin(a) * 13.6]); }
  f.tube(loop, (t) => 1.75 + sin(t * TAU) * 0.15, (t, q, x, y, z, s) => japan(x, y, z, abs(y) > 1.2 && abs(s) < 1.1 && abs(z) > 3), { curve: false, flat: 1.15 });
  f.lathe(-14, 8, (z) => 2 + sin(((z + 14) / 22) * PI) * 0.5, (z, a) => { const k = wrapT(z + (a / TAU) * 2.2, 2.2) / 2.2; return k < 0.2 ? 0x0c0a0e : tone(0x2e2a33, 0.9 + k * 0.3); }, { cx: -0.4, flat: 0.9 });
  f.tube([[-0.6, 0, 7], [-1.2, 0, 11], [0.2, 0, 16]], [2.4, 3.3], (t, q, x, y, z, s) => japan(x, y, z, abs(abs(s) - 1.6) < 0.3 && abs(y) > 1.2), { flat: 0.72 });
  // The blade: dead straight and flat on the side that met the other, all its taper on the outside.
  f.blade({ path: [[0, 12], [0, 73]], curve: false, l: line([0, 3.4], [0.08, 3.6], [1, 3.6]), r: line([0, 3], [0.06, 4.4], [0.2, 4], [1, -3.2]), h: line([0, 2], [0.16, 1.7], [1, 0.7]), bevel: (t, side) => (side < 0 ? 0.5 : 4.4), grind: 0.8 }, (p) => {
    const o = hypot(p.s + 0.2, p.a - 7.4);
    if (o < 1.75) return 0;
    if (o < 2.7) return met(o < 2.1 ? 0x2a2622 : 0x8a6a48);
    if (p.a < 3.4 - p.s * 0.4) return japan(p.x, p.y, p.z, 0);
    if (p.side < 0 && p.d < 0.45) return met(0xf0f4fa);
    if (p.side < 0 && p.d < 1.2) return met(STEEL.hi);
    if (p.side > 0 && p.d < 0.5) return met(STEEL.edge);
    // Whose they were, and how long they have been at it.
    if (p.a > 16 && p.a < 46 && abs(p.s + 1.9) < 0.3) return met(STEEL.lo);
    const g = noise(p.a * 0.3 + p.s, p.s * 3, 0, 1, 6);
    return met(p.d > 3.6 || p.s < -0.6 ? (g > 0.86 ? 0x5a616c : STEEL.mid) : g > 0.84 ? STEEL.mid : STEEL.hi);
  });
  if (!thread) return f.done({ whole: true });
  // A black thread, twice round the blade and away behind it, and the words of it still hanging on.
  const coil = []; for (let i = 0; i <= 34; i++) { const a = i * 0.46; coil.push([0.2 + cos(a) * 4.6, sin(a) * 2.2, 27 + i * 0.36]); }
  f.tube(coil, 0.5, 0x15131a, { curve: false });
  f.tube([[-4.4, 0.1, 39.2], [0, 2.4, 41], [6, 2, 43], [11.4, 0.6, 42.4], [13.9, 0, 38], [13.9, 0, 24], [13.9, 0, 11], [14.4, 0, 2], [15.6, 0, -8], [13, 0, -14]], 0.45, 0x15131a);
  LOST.each((i, j) => f.block(11.2 + (j - 2) * 1, 0, 37.5 - i, 0.5, 0.62, 0.5, INK.mid, 0));
  return f.done({ whole: true });
}

/* ------------------------------ weapons ------------------------------ */

export const weapons = {
  // Papercut. One sheet: a flat to write on, a bevel in triangles where it was pressed, and lapped twice toward the point.
  foldedsword() {
    const f = forge({ K: 2.6, x: [-21, 21], y: 7, z: [-23, 92] });
    const w = line([0, 6.7], [0.4, 6.7], [0.424, 5], [0.72, 5], [0.74, 3.6], [0.8, 3.6], [1, 0]);
    f.blade({ path: [[0, 7], [0, 90]], curve: false, l: w, r: w, h: line([0, 2.1], [0.4, 2], [0.424, 1.6], [0.72, 1.5], [0.74, 1.1], [1, 0.4]), bevel: 3.2, grind: 1 }, (p) => {
      if (p.d < 0.45) return 0xf4ecd8;
      const core = min(2.35, p.w - 1.3), over = p.t < 0.43 ? 41.4 - abs(p.s) * 1.3 : 68 - abs(p.s) * 1.3;
      // Where one fold is lapped over the next.
      if (abs(p.a - over) < 0.55) return gold(0.4);
      if (p.a > over && p.a < over + 1.3) return P.lo;
      if (abs(p.s) < core) return CUT(p.a - 4.6, (p.y > 0 ? p.s : -p.s) + 1.93, 0.77) ? INK.line : page(0.1);
      const q = abs(wrapT(p.a + (p.side > 0 ? 0 : 6.5), 13) / 6.5 - 1), v = (abs(p.s) - core) / max(0.4, p.w - core);
      if (abs(p.s) - core < 0.4) return P.lo;
      return page(q > v ? 0.9 : p.side > 0 ? -0.75 : -1);
    });
    // The guard: two corners of the sheet, pleated and turned back.
    for (const k of [-1, 1]) {
      fan(f, [k * 2.4, 0, 5.4], k * 1.95, k * 0.8, 5, (t) => 17.4 - abs(t - 0.62) * 9, (t, i, r, e) => (r > 0.945 ? gold(0.4) : page(i & 1 ? 0.8 : -0.9)), { deep: 2.1, root: 1, h: 0.5 });
      f.orb(k * 2.4, 0, 6.6, 2.6, 2.5, 2.6, (dx, dy, dz) => page(dx * k + dz > 0.3 ? 0.6 : -0.2), 1.4);
    }
    f.block(0, 0, 5.4, 4.8, 2.9, 2.2, (x, y, z, e) => (e < 0.45 ? gold(0.6) : page(z > 5.6 ? 0.4 : -0.3)), 0.6);
    seal(f, [0, 0, 6], 3.3, 4.1, (u, v) => (abs(u + v * 0.5) < 0.16 || abs(v - 0.1) < 0.14 || (abs(u - 0.4) < 0.14 && v > 0) ? 1 : 0));
    // The grip: the rest of the sheet twisted hard, and red thread over it.
    f.lathe(-13, 3.6, (z) => 2.35 + sin(((z + 13) / 16.6) * PI) * 0.4, (z, a) => { const k = wrapT(z + (a / TAU) * 5.2, 2.6) / 2.6, t = wrapT(z - (a / TAU) * 4.2, 4.2) / 4.2; return t < 0.17 ? WAX.hi : k < 0.2 ? P.deep : page(k > 0.6 ? 0.1 : -0.5); });
    for (const z of [-12.6, 2.8]) ring(f, z, 2.3, AU.hi, { w: 0.9 });
    // The pommel: folded to a star of eight, a fold to every face.
    f.orb(0, 0, -17, 4.7, 3.9, 4.9, (dx, dy, dz) => (min(abs(dx), abs(dy)) < 0.07 || abs(dz) < 0.06 ? gold(0.3) : page((dz > 0 ? 0.3 : -0.5) + (dx * dy > 0 ? 0.5 : -0.3))), 1.05);
    return f.done({ whole: true });
  },

  // Castling. A rook as big as a helmet laid across a short haft: turned bone, black felt under its foot, a gold line.
  paperqueenhammer() {
    const f = forge({ K: 2.5, x: [-18, 20], y: 13, z: [-20, 66] });
    f.lathe(-13, 46, prof([-13, 2], [-2, 2.2], [10, 1.9], [30, 2], [46, 2.4]), (z, a, q) => {
      if (z < 9) { const u = wrapT(z + (a / TAU) * 9, 1.5), v = wrapT(z - (a / TAU) * 9, 1.5); return u < 0.3 || v < 0.3 ? 0x0d0a0c : 0x3a2c28; }
      // The board, wound round it: black horn and white.
      const i = floor((a / TAU + 0.5) * 6), j = floor((z - 9) / 2.9);
      return (i + j) & 1 ? (q > 0.9 && noise(a * 3, z, 0, 1.3, 4) > 0.84 ? 0x3c3230 : 0x1c1618) : BONE.mid;
    });
    for (const [z, w] of [[-12.6, 1.1], [9, 1.2], [37.4, 1.4]]) ring(f, z, 2.3, AU.hi, { w });
    const C = 52.4;
    const R = prof([-15.4, 9.4], [-13.4, 10.4], [-11.8, 10.2], [-10.9, 8.2], [-9.6, 8.9], [-8, 8.6], [-6.8, 6.6], [-2, 5.9], [4, 6.1], [7.2, 7], [8, 8.9], [9.4, 9], [10.2, 7.9], [11.4, 9.6], [17.4, 10]);
    f.fill(-15.4, -11, C - 11, 17.6, 11, C + 11, (x, y, z) => {
      const v = z - C, r = hypot(y, v), rr = R(x), a = atan2(v, y);
      if (r > rr) return null;
      if (x > 11.6) {
        // The battlements: six, a hollow inside them, and one that has met something harder.
        if (r < 6.3) return x < 12.3 ? 0x2a2420 : null;
        const q = wrapT(a + PI / 6, TAU / 6) / (TAU / 6), n = floor((a + PI / 6) / (TAU / 6));
        if (q < 0.27 && x > 13) return null;
        if (n === 1 && x > 14.6 + sin(a * 9) * 0.8 + (r - 8) * 0.5) return null;
        if (n === 1 && x > 13.6 + sin(a * 9) * 0.8 + (r - 8) * 0.5) return BONE.raw;
        if (n === -2 && x - 15.4 > (rr - r) * 0.7 + cos(a * 7)) return null;
        return x > 16.6 || r < 7 ? BONE.hi : ivory(x, a * 8, r);
      }
      if (x < -13.3) return noise(y, v, x, 0.9, 3) > 0.7 ? 0x26242c : 0x15141a;
      if (x < -11.8) return gold(0.3 + sin(a) * 0.5);
      const d = rr - r;
      if (d > 1.2) return BONE.lo;
      // A window to shoot from, each side of it, and the crack she never had mended.
      const ax = abs(v), w = x - 0.6;
      if (abs(y) > 3 && ((ax < 0.55 && abs(w) < 3.4) || (abs(w - 0.6) < 0.55 && ax < 1.9))) return d < 0.9 ? 0 : 0x120e10;
      if (abs(y) > 3 && ((ax < 1.15 && abs(w) < 4) || (abs(w - 0.6) < 1.15 && ax < 2.5))) return BONE.lo;
      if (abs(a - 2.1 - sin(x * 0.9) * 0.16 - sin(x * 2.3) * 0.05) < 0.035 && x > -7 && x < 11) return INK.mid;
      return ivory(x, a * 8, r);
    });
    // Two gold straps that hold it on, and the pins through them.
    f.fill(-3, -10, C - 10, 3, 10, C + 10, (x, y, z) => { const r = hypot(y, z - C), rr = R(x) + 0.7; if (r > rr || r < rr - 1.5 || abs(abs(x) - 0) > 2.4 || z - C > 0 || abs(y) < 0) return null; return z - C > -0.9 || abs(x) > 1.8 ? gold(0.8) : wrapT(atan2(z - C, y) * 8, 2.6) < 0.6 ? gold(-0.5) : gold(0.2); });
    for (const s of [-1, 1]) f.orb(0, s * 6.5, C - 1, 1.9, 1.5, 1.9, (dx, dy, dz) => (hypot(dx, dz) < 0.45 ? WAX.hi : gold(dz > 0 ? 0.8 : 0)));
    // The pommel: her crown, the wrong way up.
    f.lathe(-18.4, -13, prof([-18.4, 4.3], [-16, 3.5], [-13, 2.5]), (z, a, q) => { const t = abs(wrapT(a, TAU / 7) / (TAU / 7) - 0.5) * 2; return z < -18.4 + (1 - t) * 2.2 || (q < 0.6 && z < -15.4) ? null : abs(z + 14.4) < 0.5 ? gold(-0.5) : gold(q > 0.9 && sin(a * 2) > 0 ? 0.8 : 0.3); });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; f.orb(cos(a) * 4, sin(a) * 4, -18.1, 0.95, 0.95, 0.95, i & 1 ? WAX.hi : BONE.hi); }
    f.orb(0, 0, -15.6, 2.2, 2.2, 1.9, WAX.mid);
    return f.done({ whole: true });
  },

  // The Letter Opener. White enamel creased down the middle, gold to hold, and her own seal to stop the hand.
  paperqueendagger() {
    const f = forge({ K: 4.2, x: [-14, 14], y: 5, z: [-19.2, 50] });
    for (const k of [-1, 1]) ribbon(f, [[k * 2, 3], [k * 7.6, 0.4], [k * 9, -5.4], [k * 12, -10.4]], 1.35, 0, { lo: WAX.deep, mid: 0x5c1626, hi: 0x86283a });
    f.blade({ path: [[0, 4], [0, 48.6]], curve: false, l: line([0, 2.2], [0.1, 2.7], [0.66, 3.1], [0.8, 2.6], [1, 0]), r: line([0, 2.2], [0.1, 2.7], [0.66, 3.1], [0.8, 2.6], [1, 0]), h: line([0, 1.5], [0.7, 1.3], [1, 0.3]), bevel: 9, grind: 0.8 }, (p) => {
      if (p.d < 0.4) return gold(0.7);
      if (abs(p.s) < 0.26) return p.a > 8 ? gold(0.5) : BONE.lo;
      const k = p.s * (p.y > 0 ? 1 : -1) > 0;
      // Who it was to, along the one face; a border of pen strokes down the other.
      if (k && TO(p.a - 10.4, abs(p.s) - 0.5, 0.27)) return INK.blue;
      if (!k && abs(abs(p.s) - 1.05 - sin(p.a * 1.5) * 0.45) < 0.17 && p.a > 10 && p.a < 36) return INK.blue;
      return k ? ENAMEL.hi : ENAMEL.mid;
    });
    seal(f, [0, 0, 2.8], 6.6, 2.7, queen, { seed: 2 });
    f.lathe(-14.6, -2.4, (z) => 2 + sin(((z + 14.6) / 12.2) * PI) * 0.55, (z, a) => { const k = wrapT(a * 0.955 * 1 + z * 0.32, 1); return k < 0.16 ? gold(-1) : gold(k < 0.5 ? 0.3 : k < 0.72 ? 0.9 : 0); }, { flat: 0.86 });
    for (const z of [-14.4, -3]) ring(f, z, 2.1, AU.edge, { w: 0.7 });
    f.lathe(-18.8, -14.6, prof([-18.8, 3], [-17, 2.3], [-14.6, 1.8]), (z, a, q) => { const t = abs(wrapT(a, TAU / 5) / (TAU / 5) - 0.5) * 2; return z < -18.8 + (1 - t) * 1.7 ? null : gold(q > 0.88 && cos(a * 3) > 0 ? 0.9 : 0.2); });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; f.orb(cos(a) * 2.8, sin(a) * 2.8, -18.4, 0.7, 0.7, 0.7, BONE.hi); }
    return f.done({ whole: true });
  },

  // Folded Flight. One wing of the Wyrm on a spine of gold wire, letters along every fold, black where a crane is black.
  cranewyrmbow() {
    const f = forge({ K: 1.95, x: [-24, 34], y: 11, z: [-80, 80] });
    const limb = [[2, 5], [5.4, 18], [3.4, 34], [-4, 50], [-13.6, 62]], N = 9;
    for (const k of [-1, 1]) {
      const at = track(limb);
      for (let i = 0; i < N; i++) {
        const t = 0.15 + (i / (N - 1)) * 0.81, q = at(t), t2 = min(1, t + 0.104), q2 = at(t2);
        const a = lerp(1.26, -0.16, (i / (N - 1)) ** 0.85), a2 = lerp(1.26, -0.16, ((i + 0.8) / (N - 1)) ** 0.85), long = 11 + sin(min(1, i / 6.4) * PI * 0.62) * 15;
        // Two facets to a pleat: the one that stands out, and the one turned back under the next.
        const A = [q.x, -0.7, k * q.z], B = [q2.x, 0.7, k * q2.z];
        const C = [q.x + sin(a) * long, -2.3, k * (q.z + cos(a) * long)], D = [q.x + sin((a + a2) / 2) * long * 1.1, 1.9, k * (q.z + cos((a + a2) / 2) * long * 1.1)];
        const E = [q2.x + sin(a2) * long * 0.98, -2.3, k * (q2.z + cos(a2) * long * 0.98)], M = A.map((v, j) => (v + B[j]) / 2); M[1] = 1;
        const skin = (tone0, seed) => (e, u, v) => {
          const r = u / (long * 1.05), dip = i > 4 ? 0.64 - (i - 4) * 0.05 + sin(v * 1.3 + i) * 0.03 : 0.93;
          if (r > dip) return r > dip + 0.03 ? (e < 0.5 ? INK.hi : INK.mid) : INK.wash;
          if (e < 0.42) return tone0 > 0 ? 0xe4dcc6 : P.lo;
          return r > 0.14 && script(u, v + 0.6, { gap: 2.7, s: 0.52, seed: seed + i, short: 0.8 }) ? (r > 0.5 ? 0x77736e : INK.wash) : page(tone0);
        };
        leaf(f, [A, C, D, M], skin(0.75, 3), 0.5);
        leaf(f, [M, D, E, B], skin(-0.6, 9), 0.5);
      }
      // The spine: three wires laid together, and a turn of gold where each pleat is sewn to it.
      const S = smooth(limb.map(([x, z]) => [x, 0, k * z]), 12), n = S.length - 1;
      for (const j of [0, 1, 2]) f.tube(S.map(([x, , z], i) => { const a = (i / n) * 15 + (j / 3) * TAU, w = lerp(1.15, 0.45, i / n); return [x + cos(a) * w, sin(a) * w, z]; }), (t) => lerp(1.15, 0.7, t), (t, q, x, y, z, d) => gold(d * k > 0 ? 0.8 : -0.1), { curve: false });
      for (let i = 0; i < N; i++) { const q = at(0.15 + (i / (N - 1)) * 0.81); f.orb(q.x, 0, k * q.z, 2.1, 2.1, 1, (dx, dy) => (dy * dx > 0 ? WAX.hi : WAX.mid)); }
      const [ex, , ez] = S[n];
      f.tube([[ex + 1, 0, ez - k * 1.6], [ex - 1.4, 0, ez + k * 2], [ex - 0.4, 0, ez + k * 5]], [1.3, 0.5], gold(0.6));
    }
    // Where it is held: a letter rolled round the wire and tied in red, and a crane on it that looks where you look.
    f.lathe(-8, 8, prof([-8, 2.5], [0, 3], [8, 2.5]), (z, a) => (abs(abs(z) - 5.8) < 0.9 ? (wrapT(z, 0.9) < 0.3 ? WAX.lo : WAX.hi) : abs(wrapT(a * 2.9 - z * 0.36, 9) - 4) < 0.4 ? P.lo : script(z + 20, a * 2.9 + 12, { gap: 2.2, s: 0.52, seed: 4 }) ? INK.wash : page(0)), { cx: 2 });
    crane(f, [7.4, 0, 9.6], 10.5, { ahead: [0.94, 0, 0.34], up: [-0.34, 0, 0.94], cols: [0xe4dcc6, P.hi, P.lo, INK.mid], lift: 0.7, h: 0.42 });
    f.orb(11.8, 0, 17.2, 1.1, 1.1, 1.1, WAX.hi);
    const s = [0, 62 * 0.015, -14.2 * 0.015];
    return f.done({ turn: true, whole: true, bowString: { top: s, bottom: [0, -s[1], s[2]], color: 0xa83430, glow: false } });
  },

  // The Red Pencil. Six sides of lacquered cedar cut to a wedge, a lead like a lance, a brass ferrule, a worn rubber.
  unfinishedgreatsword() {
    const f = forge({ K: 2, x: 12, y: 9, z: [-38, 133] });
    const hex = (r, x, y) => { const a = abs(x), b = abs(y) / 0.56; return max(b / 0.866, a + b * 0.577) - r; };
    const R = 8.6, cut = (x, y) => 96.5 - abs(wrapT(atan2(y / 0.56, x) + PI / 6, PI / 3) / (PI / 3) - 0.5) * 15;
    f.fill(-10, -7, 22, 10, 7, 122, (x, y, z) => {
      const r = z < 97 ? R : lerp(R, 1.8, (z - 97) / 23), w = z > cut(x, y), d = -hex(z > 97 ? r : w ? R - 0.5 : R, x, y);
      if (d < 0 || (z > 120)) return null;
      const face = abs(y) / 0.56 > abs(x) * 0.577 + r * 0.3, up = x * y > 0;
      if (w) {
        // Bare cedar, and the knife's strokes down it.
        const g = noise(x * 1.4, y, z * 0.12, 1, 5);
        return z < cut(x, y) + 1 ? 0xb07a48 : wrapT(z + abs(x) * 2.2, 11) < 0.6 ? 0x6a4322 : g > 0.8 ? 0x8a5c34 : g < 0.14 ? 0x7a4e2a : face ? 0x9a6a3e : 0x845632;
      }
      if (z > 24 && bite(x, y, z)) return noise(x, y, z, 1.2, 8) > 0.5 ? 0x7a4e2a : 0x5e3a1e;
      if (face && MARK(z - 31, (y > 0 ? x : -x) + 2.5, 1)) return gold(0.8);
      if (abs(abs(y) / 0.56 * 0.577 - abs(x)) * 0.8 < 0.5 || abs(y) < 0.3) return RED.edge;
      if (face && (abs(z - 27.4) < 0.5 || abs(z - 28.9) < 0.3)) return gold(0.3);
      return face ? RED.mid : up ? RED.hi : RED.lo;
    });
    f.fill(-3, -3, 119, 3, 3, 132, (x, y, z) => { const r = lerp(2.05, 0.3, (z - 119) / 12.6), d = -hex(r, x, y * 0.72); return d < 0 ? null : z > 128 || (x > 0 && d < 0.5) ? 0xd04a3c : x * y > 0 ? 0xa82a22 : 0x861c18; });
    // The ferrule, which is the guard: crimped brass, a beaded lip, two turns of teeth.
    f.lathe(14, 29, prof([14, 8.2], [15.6, 11], [18, 11.2], [19.6, 9], [22, 9.2], [26.6, 9.7], [29, 9.3]), (z, a) => {
      const u = wrapT(a * 5.73, 1);
      if (z > 27.6 || abs(z - 20) < 0.5) return met(BRASS.edge);
      if (z > 15.4 && z < 18.4) return met(u < 0.34 ? BRASS.lo : u > 0.7 ? BRASS.edge : BRASS.hi);
      if (abs(z - 23.6) < 1.6) return met(u < 0.3 ? BRASS.lo : BRASS.mid);
      return met(noise(a * 5, z, 0, 2, 7) > 0.8 ? BRASS.mid : BRASS.hi);
    }, { flat: 0.62 });
    f.lathe(-24, 14.4, (z) => 2.6 + sin(((z + 24) / 38) * PI) * 0.4, (z, a) => { const k = wrapT(z + (a / TAU) * 3, 3) / 3; return k < 0.14 ? 0x0a090c : k < 0.3 ? 0x3e3a48 : tone(0x25222c, 0.9 + sin(k * PI) * 0.25); });
    for (const z of [-23, 12.6]) ring(f, z, 2.9, BRASS.hi, { w: 1.4 });
    // The rubber: pink, rounded off with use, and grey where it has been busy.
    f.lathe(-27, -22.6, 5.2, (z, a) => met(wrapT(a * 4.77, 1) < 0.35 ? BRASS.lo : BRASS.hi), { flat: 0.72 });
    f.fill(-6, -5, -36, 6, 5, -26.4, (x, y, z) => {
      const r = hypot(x, y / 0.72), t = (z + 36) / 9.6, foot = -35.4 + (x + 5) * 0.34 + r * r * 0.05;
      if (r > 4.9 || z < foot) return null;
      const g = z < foot + 1.5 + noise(x, y, 0, 1.5, 3) * 1.6;
      return g ? (noise(x, y, z, 1, 4) > 0.5 ? 0x55505a : 0x6e5f68) : t > 0.85 ? 0x8a4a50 : noise(x, y, z, 2.2, 5) > 0.8 ? 0xb4767a : 0xa2646a;
    });
    return f.done({ whole: true });
  },

  unfinisheddual: () => shear(false),
  // Its fellow, that cut a sentence and brought some of it away.
  unfinishedshear: () => shear(true),

  // The First Draft. A goose quill, stripped as far as it is held and bound in gold, with a split steel nib for a head.
  unfinishedstaff() {
    const f = forge({ K: 1.8, x: [-27, 22], y: 8, z: [-54, 136] });
    const path = [[0, -52], [0, 30], [1.6, 56], [1.2, 78], [-1, 95]], S = smooth(path.map(([x, z]) => [x, 0, z]), 12), at = track(path);
    const along = (z) => { let i = 1; while (i < S.length - 1 && S[i][2] < z) i++; const a = S[i - 1], b = S[i]; return lerp(a[0], b[0], (z - a[2]) / (b[2] - a[2])); };
    // The vane, grey outside and white inside, split where it has been worried at.
    const V = [40, 92], split = [0.17, 0.43, 0.72];
    f.fill(-27, -2, V[0] - 14, 22, 2, V[1] + 12, (x, y, z) => {
      const c = along(min(94, z)), u = x - c, k = u < 0 ? -1 : 1, r = abs(u), lean = k < 0 ? 0.62 : 0.8, root = z - r * -lean * -1;
      const t = (root + r * lean * 0 - V[0]) / (V[1] - V[0]);
      if (t < 0 || t > 1) return null;
      const wide = (k < 0 ? 19 : 10) * min(1, sin(PI * min(1, t * 0.9 + 0.1)) ** 0.55 * 1.02), cutIn = split.some((s, i) => (i & 1 ? k > 0 : k < 0) && t > s && t < s + 0.006 + (r / wide) * 0.035);
      const end = wide - hash3(floor(root / 2.1), k, 1, 7) * 1.3;
      if (r > end || cutIn) return null;
      const bow = sin((r / wide) * PI * 0.5) * 1.1 * k;
      if (abs(y - bow * 0.8) > lerp(0.9, 0.5, r / wide)) return null;
      const barb = wrapT(root * 1 + hash3(floor(root / 2.1), 1, 2, 3) * 0.4, 2.1);
      if (r > end - 1.1) return k < 0 ? 0x3a3e4a : 0x7a7e88;
      const g = k < 0 ? (r > wide * 0.56 ? 0x565c6a : r > wide * 0.3 ? 0x7c818c : 0xb6b2a6) : r > wide * 0.6 ? 0xa09e98 : 0xc4bfb2;
      return tone(g, barb < 0.55 ? 0.74 : barb > 1.5 ? 1.08 : 1);
    });
    // Down at the root of it, where it was stripped.
    for (const [a, l, k, y] of [[2.6, 9, -1, 0.5], [2.3, 7, -1, -0.8], [2.5, 7.4, 1, 0.8], [2.8, 6, 1, -0.5]]) f.tube([[along(44) + k * 1.5, 0, 43], [along(40) + k * sin(a) * l * 0.7, y, 41], [along(38) + k * sin(a) * l * 1.2, y * 2, 38 + cos(a) * l * 0.5]], [1.1, 0.3], (t) => (t > 0.5 ? 0xb6b2a6 : 0x7c818c));
    // The quill itself, and the ink going up it.
    f.tube(S, (t) => lerp(1.9, 2.5, min(1, t * 1.6)) - max(0, t - 0.7) * 1.2, (t, q, x, y, z) => {
      const a = atan2(y, x - along(z)), w = abs(wrapT(a - z * 0.11, TAU) - PI), v = abs(wrapT(a + z * 0.074 + 2, TAU) - PI);
      if (w < 0.5 && z > -40) return w < 0.24 ? lit(INK.glow) : INK.mid;
      if (v < 0.22 && z > 6) return INK.hi;
      return z < -44 ? tone(0xb49a68, 0.8) : noise(a * 2, z * 0.2, 0, 1, 3) > 0.76 ? 0xbcae8a : 0xa69670;
    }, { curve: false });
    f.lathe(-54, -48, prof([-54, 0.7], [-50, 2.3], [-48, 2.5]), gold(0.5));
    for (const [a, b] of [[-11, 9], [26, 37], [-47, -42]]) f.lathe(a, b, 2.75, (z, g) => { const k = wrapT(z + (g / TAU) * 1.3, 1.3) / 1.3; return gold(k < 0.25 ? -1 : k < 0.7 ? 0.8 : 0.1); });
    for (const z of [-11.4, 9.4, 25.6, 37.4]) ring(f, z, 2.7, AU.edge, { w: 0.9 });
    // The nib: a spade of split steel, a breather cut in it, wet as far as it was dipped.
    const q = at(1), T = [q.x, 92], E = [q.x - 5, 134.5], dx = (E[0] - T[0]) / 42.5, len = hypot(E[0] - T[0], 42.5);
    f.lathe(88, 99, prof([88, 3.1], [91, 3.8], [97, 3.5], [99, 3]), (z, a) => (abs(z - 89) < 0.6 || abs(z - 97.6) < 0.6 ? gold(0.9) : wrapT(a * 2.865 + z * 0.2, 1) < 0.3 ? gold(-0.6) : gold(0.3)), { cx: q.x - 0.5, flat: 0.9 });
    const W = prof([0, 2.6], [0.14, 4.6], [0.36, 11.6], [0.5, 11], [0.74, 4.8], [0.9, 1.7], [1, 0.3]);
    f.blade({ path: [[T[0], T[1] + 1], [T[0] + dx * 21, 113], E], l: W, r: W, h: (t) => lerp(1.9, 0.8, t), bevel: 2.2, hollow: (p) => (p.t > 0.16 && p.t < 0.8 && abs(p.s) < p.w * 0.5 ? 0.35 : 0) }, (p) => {
      const o = hypot(p.s, (p.a - len * 0.44)) - 2.2;
      if (o < 0 || (p.a > len * 0.44 && abs(p.s) < 0.32)) return o < 0 || p.a < len * 0.94 ? 0 : INK.deep;
      if (o < 0.9) return gold(0.8);
      const tide = 0.66 + sin(p.s * 0.9) * 0.05 + sin(p.s * 2.3 + 1) * 0.02;
      if (p.t > tide) return p.t < tide + 0.025 || (p.d > 0.5 && p.d < 1.1 && p.side < 0) ? INK.edge : INK.mid;
      if (p.d < 0.6) return met(STEEL.edge);
      const e = p.w - abs(p.s);
      if (abs(e - 2.3) < 0.3 && p.t > 0.14) return met(STEEL.lo);
      if (p.t > 0.1 && p.t < 0.34 && abs(abs(p.s) - 1.9 - sin(p.a * 1.1) * 1.1) < 0.36) return met(STEEL.lo);
      return met(p.s * sign(p.y || 1) > 0 ? STEEL.hi : STEEL.mid);
    });
    f.orb(E[0] + 0.1, 0, E[1] - 0.6, 1.4, 1.4, 1.9, (a, b, c) => (a < -0.2 && c > 0 ? lit(INK.glow) : INK.mid));
    return f.done({ whole: true });
  },

  // Run On. It was spilled, and it set: a hook of black ink with the drops still on its back, on a pole of rolled pages.
  inkblotscythe() {
    const f = forge({ K: 2, x: [-68, 26], y: 11, z: [-26, 128] });
    const tape = (z, a) => [[-9, 21], [44, 56]].some(([p, q]) => z > p && z < q) || abs(z - 33 + sin(a) * 1.4) < 1.5 || abs(z - 70 - sin(a) * 1.8) < 1.5;
    f.lathe(-20, 92, (z) => 2.25 + (tape(z, 0) ? 0.35 : 0) + sin(z * 0.31) * 0.06, (z, a, q) => {
      if (tape(z, a)) { const k = wrapT(z + (a / TAU) * 4, 4) / 4; return k < 0.12 ? WAX.deep : k > 0.84 ? WAX.hi : WAX.mid; }
      const s = wrapT(z + (a / TAU) * 15, 15);
      if (s < 0.6) return P.deep;
      return s > 3 && script(a * 2.3 + 20, z + (a / TAU) * 15, { gap: 2.5, s: 0.5, seed: 6 }) ? INK.wash : page(s > 11 ? 0.5 : s < 2.4 ? -0.6 : 0.1);
    });
    f.lathe(-24.6, -19, prof([-24.6, 3], [-21, 3.1], [-19, 2.3]), (z, a, q) => (z < -24 ? (wrapT(q * 4, 1) < 0.4 ? P.lo : P.edge) : z > -20.4 ? WAX.hi : page(0.1)));
    const path = [[6, 88], [-5, 100], [-19, 103], [-31.6, 95], [-38, 80], [-39, 65]], at = track(path);
    const wave = (a) => sin(a * 0.34) * 1.1 + sin(a * 0.13 + 1) * 1.3;
    const wet = (x, y, z, d, k = 0) => { const g = sin(x * 0.21 + z * 0.16 + sin(z * 0.11) * 2); return k > 0.72 ? INK.edge : g > 0.9 && d > 1 ? INK.hi : g < -0.94 && d > 1 ? INK.lo : INK.mid; };
    f.blade({ path, l: (t, a) => prof([0, 6], [0.24, 10.6], [0.62, 8], [0.88, 3.4], [1, 0])(t), r: (t, a) => max(0, prof([0, 6], [0.3, 4.6], [0.7, 3.4], [1, 0])(t) + wave(a) * (1 - t)), h: (t) => lerp(3.5, 1.5, t), bevel: (t, side) => (side < 0 ? 8 : 2.4), grind: 0.72 }, (p) => {
      // Thin at the edge, where the light comes through it.
      if (p.side < 0 && p.t > 0.05) {
        if (p.d < 0.55) return lit(0x9cc0ff);
        if (p.d < 1.7) return lit(0x3a62d0);
        if (p.d < 3.1 + sin(p.a * 0.5) * 0.5) return lit(0x1c3488);
        if (p.d < 4.2 + sin(p.a * 0.5) * 0.7) return 0x1a2452;
      }
      // What light lies along the back of it is one long window.
      const s = p.s - 0.4 + sin(p.a * 0.14) * 0.6;
      if (p.t > 0.08 && p.t < 0.84 && abs(s) < 0.62 * (1 - p.t * 0.6)) return 0x6c7cb8;
      if (p.t > 0.12 && p.t < 0.5 && abs(s + 1.7) < 0.3) return INK.edge;
      return wet(p.x, p.y, p.z, p.d);
    });
    // The drops: thrown up off the back, each on its thread, and none of them has come down.
    for (const [t, l, r, lean] of [[0.1, 9, 2.4, -0.2], [0.2, 15, 2.9, 0.1], [0.29, 8, 1.7, 0.3], [0.38, 15, 2.6, 0.3], [0.48, 9, 1.9, 0.4], [0.57, 11, 2.1, 0.5], [0.68, 6, 1.5, 0.5], [0.78, 7, 1.5, 0.6]]) {
      const q = at(t), n = [q.dz, -q.dx], d = [n[0] + q.dx * lean, n[1] + q.dz * lean], o = [q.x + n[0] * 3, q.z + n[1] * 3], y = sin(t * 23) * 1.3;
      f.tube([[o[0], 0, o[1]], [o[0] + d[0] * l * 0.42, y * 0.6, o[1] + d[1] * l * 0.42], [o[0] + d[0] * l, y, o[1] + d[1] * l]], prof([0, 2.9], [0.24, 1.3], [0.7, 0.62], [1, 0.9]), (k, e, x, yy, z) => wet(x, yy, z, 0));
      f.orb(o[0] + d[0] * (l + r * 0.6), y, o[1] + d[1] * (l + r * 0.6), r, r, r * 1.16, (a, b, c) => (a < -0.25 && c > 0.25 && hypot(a + 0.5, c - 0.5) < 0.42 ? 0xa8b8f0 : c < -0.55 ? INK.hi : INK.mid));
    }
    // Where it struck the pole: a splash, and the runs of it down the paper.
    f.orb(1, 0, 91, 8, 5.4, 7.4, (a, b, c, x, y, z) => (hypot(a + 0.3, c - 0.4) < 0.24 ? 0x8a9ad8 : wet(x, y, z, 2)));
    for (const [a, l, r] of [[0.35, 15, 1.9], [0.85, 11, 1.5], [1.5, 14, 1.8], [2.2, 9, 1.4], [-0.3, 8, 1.3]]) { const x = 3 + sin(a) * l, z = 91 + cos(a) * l; f.tube([[2, 0, 91], [3 + sin(a) * l * 0.6, a, 91 + cos(a) * l * 0.56], [x, a * 1.4, z]], [3, 0.8], (k, e, px, py, pz) => wet(px, py, pz, 0)); f.orb(x, a * 1.4, z, r, r, r, (p, q, s) => (p < -0.2 && s > 0.3 ? 0xa8b8f0 : INK.mid)); }
    for (const [a, z, r] of [[0.3, 58, 1.3], [2, 66, 1.1], [3.6, 60, 1.2], [5, 74, 1]]) { const X = cos(a) * 2.5, Y = sin(a) * 2.5; f.tube([[X, Y, 88], [X * 1.05, Y * 1.05, (88 + z) / 2], [X * 1.05, Y * 1.05, z]], [1.7, 0.75], (k, e, px, py, pz) => (k > 0.5 && e > 0.8 && px > 0 ? INK.hi : INK.mid)); f.orb(X * 1.15, Y * 1.15, z, r, r, r * 1.5, (p, q, s) => (p < -0.1 && s > 0.1 ? INK.edge : INK.mid)); }
    return f.done({ whole: true });
  },
};

/* ------------------------------ the Title Page ------------------------------ */

/** A sheet stood on its foot for a shield, whose top is toward -z: everything drawn on `f` with z up. */
const upright = (f) => ({
  ...f,
  fill: (x0, y0, z0, x1, y1, z1, fn) => f.fill(x0, y0, -z1, x1, y1, -z0, (x, y, z) => fn(x, y, -z)),
  orb: (x, y, z, rx, ry, rz, paint, pow) => f.orb(x, y, -z, rx, ry, rz, typeof paint === 'function' ? (dx, dy, dz, X, Y, Z) => paint(dx, dy, -dz, X, Y, -Z) : paint, pow),
  tube: (pts, r, paint, o) => f.tube(pts.map(([x, y, z]) => [x, y, -z]), r, typeof paint === 'function' ? (t, q, x, y, z, s) => paint(t, q, x, y, -z, s) : paint, o),
});
/** How far inside the kite (x, z) is: square at the head like the board of a book, drawn to a point below. */
const kite = (x, z) => { const ax = abs(x), w = z > 2 ? 21 + (z - 2) * 0.02 : 21 * (1 - ((2 - z) / 41) ** 1.9); return min(w - ax, 37.4 - z + (1 - (ax / 21) ** 2) * 2.6, (z + 39) * 0.6); };

/** The front board of the Tale: tooled leather over its own pages, brass at the corners, and no name in the wreath. */
export function foldedshield() {
  const g = forge({ K: 1.95, x: 25, y: [-3, 15], z: [-44, 56] }), f = upright(g);
  const dome = (x, z) => 4.4 * (1 - (x / 23) ** 2) * (1 - ((z - 2) / 62) ** 2);
  f.fill(-23, -3, -40, 23, 9, 41, (x, y, z) => {
    const e = kite(x, z), top = dome(x, z);
    if (e < 0) return null;
    if (y < top - 3.4 || y > top + 2.3) return null;
    // The pages, a little short of the board, and the board at the back of them.
    if (y < top - 0.2) return e < 0.9 ? null : y < top - 2.7 ? HIDE.mid : e < 2.4 ? (wrapT(y - top, 1.04) < 0.45 ? P.lo : P.edge) : P.mid;
    const d = y - top, r = hypot(x, (z - 6) * 0.94), line1 = abs(e - 4) < 0.45 || abs(e - 5.5) < 0.28, band = e < 2.6;
    const high = band ? 2 : line1 ? 1.35 : 1.3;
    if (d > high) return null;
    if (d < high - 1) return HIDE.lo;
    if (band) return e < 0.6 ? HIDE.edge : e > 2 ? HIDE.lo : wrapT(z * 0.7 + x * 0.7, 2.2) < 0.6 ? HIDE.mid : HIDE.hi;
    if (line1) return gold(0.4);
    // Where the title goes.
    if (r < 8.2) return r > 7.4 ? gold(0.1) : tone(0x8a7c60, noise(x, z, 0, 3, 4) > 0.8 ? 0.92 : 1);
    // Tooling: a vine that runs both ways from the foot, and a small star over the wreath.
    const ax = abs(x);
    if (z < -12 && e > 6.6) { const c = sin((z + 12) * 0.42) * 2.6 * min(1, (-12 - z) / 6) + 3.4 * min(1, (z + 34) / 14); if (abs(ax - c) < 0.5) return gold(0.3); const k = wrapT(z, 7.48) - 3.74; if (hypot(ax - c - 1.9, k * 0.8) < 1.3) return gold(0.7); }
    if (z > 22 && e > 6.6) { const u = ax, v = z - 27.4; if (u * 0.5 + abs(v) < 2.5 - u * 0.12 || (abs(v + sin(u * 0.55) * 1.7) < 0.45 && u > 3.5) || (u > 4 && hypot(wrapT(u, 5.7) - 2.85, v - sin(u * 0.55) * 1.9) < 1)) return gold(0.5); }
    const worn = noise(x, z, 0, 4.2, 11);
    return worn > 0.84 ? 0x4e2f1c : worn < 0.14 ? 0x3c2213 : HIDE.mid;
  });
  // The wreath: two boughs of bay tied in red at the foot of it, standing off the leather.
  for (const k of [-1, 1]) {
    const at = (t) => { const a = PI + k * (0.14 + t * 2.62); return [sin(a) * 11.4, 0, 6 + cos(a) * 11.9]; };
    const P1 = Array.from({ length: 15 }, (_, i) => { const p = at(i / 14); return [p[0], dome(p[0], p[2]) + 2, p[2]]; });
    f.tube(P1, 0.8, gold(-0.2), { curve: false });
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
      const t = 0.05 + i * 0.112, p = at(t), q = at(t + 0.02), a = atan2(q[0] - p[0], q[2] - p[2]) + s * 0.72, l = 5.6 - i * 0.18, y = dome(p[0], p[2]) + 2.3;
      f.tube([[p[0], y, p[2]], [p[0] + sin(a) * l * 0.5, y + 1, p[2] + cos(a) * l * 0.5], [p[0] + sin(a) * l, y + 0.3, p[2] + cos(a) * l]], prof([0, 0.5], [0.45, 1.5], [1, 0.55]), (u, e, X, Y, Z, side) => (abs(side) < 0.25 ? gold(-0.6) : gold(side * s > 0 ? 0.9 : 0.25)), { flat: 0.6 });
    }
  }
  f.orb(0, dome(0, -6) + 2.4, -6, 2, 1.6, 1.8, (x, y, z) => (z > 0 ? WAX.edge : WAX.hi));
  for (const k of [-1, 1]) f.tube([[0, dome(0, -6) + 2.3, -6], [k * 3.4, dome(3, -8) + 2.7, -7.4], [k * 4.4, dome(4, -11) + 2, -11.4]], [1.3, 0.9], (t, q, x, y, z, s) => (s > 0 ? WAX.hi : WAX.mid), { flat: 0.5 });
  // Brass on the corners and the point, chased, with a stud in each.
  f.fill(-24, -4, -43, 24, 9, 42, (x, y, z) => {
    const e = kite(x, z), ax = abs(x), top = dome(x, z), head = ax + z - 45.4 + sin(atan2(z - 37, ax - 20) * 2) * 0.01, foot = -25.5 - ax * 0.5 - z;
    const c = max(head, foot);
    if (e < -0.9 || c < 0) return null;
    const o = y - top;
    if (o < -3.9 || o > 3 || (e > 0.3 && o < 2)) return null;
    if (e < 0.4) return met(o > 2 || o < -3.2 ? BRASS.edge : BRASS.mid);
    return met(c < 0.9 ? BRASS.edge : c < 1.8 ? BRASS.lo : abs(wrapT(c, 3.6) - 1.8) < 0.4 && e > 1.6 ? BRASS.lo : BRASS.hi);
  });
  for (const [x, z] of [[-17.2, 34.2], [17.2, 34.2], [0, -32.4]]) f.orb(x, dome(x, z) + 3, z, 2, 1.7, 2, (dx, dy, dz) => met(dz + dx * 0.4 > 0.1 ? BRASS.edge : BRASS.mid));
  // The ribbon that marks the place: out at the foot of the pages, and there is only the one place.
  for (const [x, l, y, w] of [[-1.4, 13, -1.4, 1.7], [2, 9.4, -0.4, 1.4]]) f.fill(x - 4, y - 2, -38 - l, x + 4, y + 2, -33, (px, py, pz) => {
    const t = (-36 - pz) / (l + 2), u = px - x - sin(t * 3) * 1.3;
    if (abs(u) > w || abs(py - y - sin(t * 4) * 0.7) > 0.55 || (t > 0.8 && abs(u) < (t - 0.8) * 5 * w)) return null;
    return abs(u) > w - 0.5 ? WAX.lo : sin(t * 8) > 0.5 ? WAX.hi : WAX.mid;
  });
  return g.done();
}
