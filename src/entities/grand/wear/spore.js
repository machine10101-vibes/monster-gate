import { hash3 } from '../../../engine/voxel.js';
import { forge, lit, met, tone, blend, lerp, ease, prof, line, wraps, ring } from '../../forgeKit.js';
import { GRAIN, piece, trunk, fingers, stand } from '../../regalia.js';
import { drape, noise, step, wrapT } from '../castleKit.js';
import { finger, necklace } from '../trinkets.js';

/**
 * What the mushroom-folk of the Undercap keep for best (src/data/lowCasGear.js): the Reeve's Sunday clothes, his gatepost
 * and his lamp, the Bride's knives, bow and locket, and what has been through the toad. Brown and cream wool, moss, cap
 * leather, gills, grey oak and old brass, and here and there a small blue light that nobody lit.
 */
const { abs, sin, cos, min, max, hypot, atan2, floor, sqrt, PI } = Math;
const TAU = PI * 2;
const CAP = { lo: 0x3c0e0b, mid: 0x741a14, hi: 0x9a2a1c, edge: 0xc65a3a };
const SPOT = { lo: 0x9a8c6c, mid: 0xc4b691, hi: 0xe6dcc0 };
const GILL = { lo: 0x64502f, mid: 0x947f56, hi: 0xb9a67a, edge: 0xdccda4 };
const LOAF = { lo: 0x2a180c, mid: 0x4e2f17, hi: 0x6e4624, edge: 0x98693c };
const TWEED = { lo: 0x22160d, mid: 0x3a2617, hi: 0x503722 };
const CREAM = { lo: 0x766846, mid: 0x9c8c66, hi: 0xb8a982, edge: 0xd2c6a2 };
const GREEN = { lo: 0x1a2a12, mid: 0x2e4a1e, hi: 0x45682e, edge: 0x6c8e48 };
const MOSS = { lo: 0x1a280d, mid: 0x324618, hi: 0x52692a, tip: 0x7c8e42 };
const ROOT = { lo: 0x1f150d, mid: 0x3a2a1a, hi: 0x5a4430, edge: 0x806648 };
const OAK = { lo: 0x26231d, mid: 0x464134, hi: 0x625a48, edge: 0x857b64 };
const HIDE = { lo: 0x22150c, mid: 0x40291a, hi: 0x5e4029 };
const I = { lo: 0x131417, dark: 0x1e2023, base: 0x2b2d31, mid: 0x3c3f43, hi: 0x5c6064, edge: 0x969a9c };
const Z = { lo: 0x2c1c0a, base: 0x543814, mid: 0x76521e, hi: 0x9c7430, edge: 0xcca658 };
const TOAD = { lo: 0x25270f, mid: 0x44461c, hi: 0x64652c, edge: 0x908c48 };
const RUST = { lo: 0x56220a, mid: 0x8c4412, hi: 0xb46a22, lip: 0xe2bc78 };
const LACE = { lo: 0x8d8674, mid: 0xb9b2a0, hi: 0xe0dac8 };

/** The light that rot gives off, 0 to 1. */
const rot = (h) => lit(h > 0.8 ? 0xd8f2ff : h > 0.55 ? 0x76bcff : h > 0.3 ? 0x3a78d0 : 0x244a94);

/* ------------------------------ surfaces ------------------------------ */

const cream = (u, t = 0.3, k = 1) => { const s = sin(u * 0.8 + sin(t * 5) * 0.8); return tone(s > 0.6 ? CREAM.hi : s < -0.66 ? CREAM.lo : CREAM.mid, step(k * (1.06 - t * 0.14))); };
/** Brown tweed, a thread of green crossing it each way. */
const tweed = (u, z, k = 1) => (wrapT(u, 6.6) < 0.8 || wrapT(z, 6.6) < 0.8 ? tone(GREEN.mid, k * 0.92) : tone(noise(u, z, 0, 1.3, 5) > 0.66 ? TWEED.hi : noise(u, z, 0, 1.3, 6) < 0.22 ? TWEED.lo : TWEED.mid, step(k)));
const wool = (u, t = 0.3, k = 1) => { const s = sin(u * 0.8 + sin(t * 5) * 0.8); return tone(s > 0.6 ? TWEED.hi : s < -0.6 ? TWEED.lo : TWEED.mid, step(k * (1.1 - t * 0.12))); };
const green = (u, z, k = 1) => tone(noise(u, z, 0, 1.5, 9) > 0.7 ? GREEN.hi : noise(u, z, 0, 1.5, 9) < 0.2 ? GREEN.lo : GREEN.mid, k);
const hide = (u, z, k = 1) => { const n = noise(u, z, 0, 4.4, 8); return tone(n > 0.8 ? HIDE.hi : n < 0.16 ? HIDE.lo : HIDE.mid, step(k)); };
const bark = (u, z, k = 1) => { const g = sin(u * 1.9 + sin(z * 0.16) * 1.8); return tone(g > 0.7 ? ROOT.edge : g > 0.2 ? ROOT.hi : g < -0.6 ? ROOT.lo : ROOT.mid, k); };
const oak = (u, z, k = 1) => { const g = sin(u * 0.9 + sin(z * 0.06 + u * 0.3) * 2.4) + sin(u * 2.3 + sin(z * 0.045) * 2) * 0.5; return tone(g > 1 ? OAK.edge : g > 0 ? OAK.hi : g < -1.05 ? OAK.lo : OAK.mid, k * (noise(u, 0, z, 9, 4) > 0.7 ? 0.9 : 1)); };
const iron = (x, y, z, k = 1) => { const n = noise(x, y, z, 2.6, 21); return n > 0.9 ? met(tone(0x54331c, k)) : met(tone(n > 0.7 ? I.mid : n < 0.18 ? I.dark : I.base, step(k))); };
const brass = (t, q, x, y, z, side) => met(side > 0 ? Z.hi : Z.mid);
const mossy = (u, v, w = 0) => { const n = noise(u, v, w, 1.1, 5); return n > 0.86 ? MOSS.tip : n > 0.56 ? MOSS.hi : n > 0.24 ? MOSS.mid : MOSS.lo; };
/** Toad hide: warts, each with a pale head. */
const toad = (u, z, k = 1) => {
  const row = floor(z / 2.6), a = wrapT(u + (row & 1) * 1.5, 3) - 1.5, b = wrapT(z, 2.6) - 1.3, h = hash3(floor((u + (row & 1) * 1.5) / 3), row, 0, 7), r = hypot(a, b) / (0.5 + h * 0.8);
  return tone(r < 0.5 ? TOAD.edge : r < 1 ? TOAD.hi : noise(u, z, 0, 3.6, 3) > 0.66 ? TOAD.lo : TOAD.mid, k);
};

/** Three ways out of `at`: forward, up and to the side, `s` units to one. */
function frame(at, fwd, up, s = 1) {
  const n = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); };
  const e = n(fwd), d = e.reduce((q, v, i) => q + v * up[i], 0), u = n(up.map((v, i) => v - e[i] * d));
  const w = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]];
  const P = (a, b, c = 0) => at.map((v, i) => v + (e[i] * a + u[i] * b + w[i] * c) * s);
  /** Where a point is in this frame. */
  P.of = (x, y, z) => { const q = [(x - at[0]) / s, (y - at[1]) / s, (z - at[2]) / s], dot = (v) => q[0] * v[0] + q[1] * v[1] + q[2] * v[2]; return [dot(e), dot(u), dot(w)]; };
  return P;
}

/* ------------------------------ what grows ------------------------------ */

/** Where the white flakes lie on a cap: [turn, how far out, how large], in shares of it. */
const FLAKES = [[0.4, 0.3, 0.17], [1.9, 0.56, 0.14], [2.9, 0.34, 0.15], [3.8, 0.66, 0.15], [4.6, 0.4, 0.13], [5.5, 0.64, 0.14], [0.9, 0.72, 0.13], [2.5, 0.8, 0.11], [1.2, 0.08, 0.13], [4.9, 0.85, 0.1], [3.2, 0.9, 0.08]];
/**
 * A toadstool from `foot` along `dir`, its stem `long` and its cap `r` across. `cols` is the skin; `spot` its flakes,
 * `fleck` the size of those, and `glow` makes the whole cap a light. `flat` is how tall the cap is for its width.
 */
function toadstool(f, foot, dir, long, r, { cols = CAP, spot = SPOT, glow = false, flat = 0.72, thin = 0.3, lean = null, n = 14, fleck = 1 } = {}) {
  const l = hypot(...dir), d = dir.map((v) => v / l), tip = foot.map((v, i) => v + d[i] * long + (lean ? lean[i] : 0));
  f.tube(lean ? [foot, foot.map((v, i) => v + d[i] * long * 0.55), tip] : [foot, tip], [r * thin * 1.25, r * thin * 0.85], (t, q, x, y, z, side) => (glow ? (t > 0.6 ? rot(0.4) : 0x6f87a0) : side > 0 ? SPOT.mid : SPOT.lo));
  const P = frame(tip, d, abs(d[2]) < 0.9 ? [0, 0, 1] : [0, -1, 0]), m = r * 1.06;
  f.fill(tip[0] - m, tip[1] - m, tip[2] - m, tip[0] + m, tip[1] + m, tip[2] + m, (x, y, z) => {
    const [a, b, c] = P.of(x, y, z), s = hypot(b, c) / r;
    if (s > 1) return null;
    const top = r * (flat * sqrt(1 - s * s) - 0.22 * s * s), bot = r * (-0.24 * s * s - 0.05), g = atan2(c, b);
    if (a > top || a < bot - 0.25) return null;
    if (a < bot + max(0.6, r * 0.09)) return glow ? rot(wrapT((g / TAU) * n, 1) < 0.4 ? 0.2 : 0.4) : wrapT((g / TAU) * n, 1) < 0.4 ? GILL.lo : GILL.edge;
    if (glow) return rot(s < 0.3 ? 0.9 : s < 0.72 ? 0.6 : 0.4);
    if (spot) for (const [w, o, k] of FLAKES) { const g1 = hypot(b / r - cos(w) * o, c / r - sin(w) * o) / (k * fleck); if (g1 < 1) return g1 < 0.6 ? spot.hi : spot.mid; }
    return s > 0.9 ? cols.edge : s < 0.34 ? cols.hi : noise(g * 3, a, 0, 1.6, 4) > 0.6 ? cols.hi : cols.mid;
  });
}
/** A bracket of orange fungus standing `r` out of `at` along `out`: a band for every wet autumn, cream beneath. */
function bracket(f, at, out, r, { up = [0, 0, 1], th = 0.3, seed = 1, cols = RUST, wide = 1.12 } = {}) {
  const P = frame(at, out, up), m = r * 1.24;
  f.fill(at[0] - m, at[1] - m, at[2] - m, at[0] + m, at[1] + m, at[2] + m, (x, y, z) => {
    const [a, b, c] = P.of(x, y, z), g = atan2(c, max(a, 0.01)), q = hypot(a, c / wide) / (r * (1 + 0.05 * sin(g * 6 + seed)));
    if (q > 1 || a < -0.3 * r) return null;
    const rise = r * 0.17 * q * q + sin(q * 15) * r * 0.014, deep = r * th * (1 - q * 0.8) + 0.5;
    if (b > rise + 0.55 || b < rise - deep) return null;
    if (b < rise - deep * 0.5) return q > 0.9 ? cols.lip : q > 0.6 ? GILL.mid : GILL.lo;
    if (q > 0.9) return q > 0.95 ? cols.hi : cols.lip;
    const v = wrapT(q * 4.4 + noise(g * 4, 0, 0, 1, seed) * 0.16, 1);
    return v < 0.2 ? cols.lo : v > 0.72 ? cols.hi : cols.mid;
  });
}
/** A tuft of moss. */
const tuft = (f, x, y, z, r, k = 0.7) => f.orb(x, y, z, r, r * k, r, (dx, dy, dz, X, Y, Q) => (hypot(dx, dy, dz) > 0.74 && noise(X, Y, Q, 0.9, 5) < 0.34 ? null : mossy(X, Q, Y)));
/** A frond of fern along `pts`, its leaves `w` long at the root and `n` pairs of them, standing off along `side`. */
function frond(f, pts, w, n, side, { r = 0.5, k = 1 } = {}) {
  f.tube(pts, [r, r * 0.6], tone(GREEN.lo, k));
  for (let i = 0; i < n; i++) {
    const t = 0.1 + (i / n) * 0.88, j = t * (pts.length - 1), q = min(pts.length - 2, floor(j)), a = pts[q], b = pts[q + 1], c = a.map((v, m) => lerp(v, b[m], j - q)), e = b.map((v, m) => v - a[m]), l = hypot(...e) || 1, long = w * (1 - t) ** 0.7 + 0.5;
    for (const s of [-1, 1]) f.tube([c, c.map((v, m) => v + side[m] * s * long * 0.6 + (e[m] / l) * long * 0.28), c.map((v, m) => v + side[m] * s * long + (e[m] / l) * long * 0.7)], [0.72, 0.3], tone(s > 0 ? GREEN.hi : GREEN.mid, k * (i & 1 ? 1.12 : 0.95)));
  }
}
/** An acorn, its cup toward `at` and its point along `dir`. `M` is what it is made of. */
function acorn(f, at, dir, r, { cup = [HIDE.lo, HIDE.hi], nut = [0x5c3c1a, 0x86602c, 0xb08a4a], M = (c) => c } = {}) {
  const P = frame(at, dir, abs(dir[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]), m = r * 2.3;
  f.fill(at[0] - m, at[1] - m, at[2] - m, at[0] + m, at[1] + m, at[2] + m, (x, y, z) => {
    const [a, b, c] = P.of(x, y, z), s = hypot(b, c) / r;
    if (a < -r * 0.5 || a > r * 1.9) return null;
    if (a < r * 0.32) return s > 1.12 * sqrt(max(0, 1 - max(0, -a / (r * 0.52)) ** 2)) ? null : M(wrapT(atan2(c, b) * 2.2 + floor(a / 0.9) * 0.5, 1) < 0.34 || wrapT(a, 0.9) < 0.3 ? cup[0] : cup[1]);
    const v = (a - r * 0.32) / (r * 1.5);
    return s > 0.94 * max(0, 1 - v ** 3) ** 0.6 + (v > 0.94 ? 0.12 : 0) ? null : M(v > 0.86 ? nut[2] : b + c > r * 0.4 ? nut[2] : s < 0.1 || b + c > -r * 0.5 ? nut[1] : nut[0]);
  });
}

/* ------------------------------ the Mossbury Sunday Best ------------------------------ */

const suit = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-31, 31], [-30, 31], [-13, 46]);
    // The cap: a penny bun, a little to one side, darker where it has been handled.
    const R = (a) => 26.4 + sin(a * 5 + 1) * 0.5 + sin(a * 2) * 0.4, tilt = (x, y) => x * 0.075 + (y + 2) * 0.05;
    const top = (s) => 19 + 21.4 * sqrt(max(0, 1 - s ** 2.3)) - 3.4 * s ** 3, bot = (s) => 18.6 - 4.6 * s ** 2.6;
    f.fill(-30, -30, 8, 30, 31, 45, (x, y, z) => {
      const a = atan2(y - 0.5, x), s = hypot(x, y - 0.5) / R(a), h = z + tilt(x, y);
      if (s > 1) return null;
      const t = top(s), b = bot(s), band = h > 27.4 && h < 33.4;
      if (h > (band ? top(s / 1.05) + 0.6 : t) || h < b) return null;
      if (h < b + 2.2 && s < 0.95) {
        // Gills, cut right in, forty of them.
        const g = wrapT((a / TAU) * 40, 1);
        return h < b + 1.5 && g < 0.36 && s > 0.5 ? null : g < 0.5 ? GILL.lo : s > 0.88 ? GILL.edge : GILL.hi;
      }
      if (h < b + 1.7) return GILL.edge;
      if (h < t - 2.4 && s < 0.9) return LOAF.lo;
      // The ribbon, green, corded at both edges.
      if (band && h > t - 1.6) return h < 28.4 || h > 32.4 ? GREEN.edge : green(a * 20, h, 1.06);
      const n = noise(x, y, 0, 6, 3) * 0.7 + noise(x, y, z, 3, 4) * 0.3;
      return h < 17.4 ? LOAF.edge : h < 19.6 ? LOAF.hi : tone(n > 0.72 ? LOAF.hi : n < 0.24 ? LOAF.lo : LOAF.mid, step(1.22 - s * 0.22));
    });
    // A split at the brim where it has dried.
    for (const [a, l] of [[2.3, 5], [-2.5, 3.6], [-0.66, 3]]) f.fill(cos(a) * 24 - 5, sin(a) * 24 - 5, 6, cos(a) * 24 + 5, sin(a) * 24 + 5, 28, (x, y, z) => { const u = abs(-x * sin(a) + y * cos(a)), v = x * cos(a) + y * sin(a) - 27 + l; return v > 0 && u < v * 0.16 ? 0 : null; });
    // At the side, where a feather would go: two blue toadstools, moss at the foot of them, and one leaf.
    const [px, py, pz] = [20.6, -5.4, 27.2];
    toadstool(f, [px - 1, py, pz - 3], [0.34, -0.2, 1], 15, 5, { glow: true, flat: 0.9, lean: [1.6, 0, 0] });
    toadstool(f, [px, py - 2.6, pz - 4], [0.9, -0.34, 0.9], 9.4, 3.7, { glow: true, flat: 0.9 });
    for (const [x, y, z, r] of [[0, 1, 0, 3.4], [-1.4, 4.4, 0.4, 2.8], [0.6, -3.6, -1, 3], [1.4, -0.6, -2.6, 2.6]]) tuft(f, px + x, py + y, pz + z, r, 1);
    frond(f, [[px - 1, py + 4, pz], [px - 1, py + 9, pz + 5], [px - 3, py + 15, pz + 6], [px - 6, py + 20, pz + 4]], 4, 8, [0.5, 0, 0.86]);
    // What it sits on: a roll of cream wool about the brow.
    f.lathe(13.4, 19.6, (z) => 14.4 + sin(((z - 13.4) / 6.2) * PI) * 1.6, (z, a, q) => (q < 0.82 ? null : wrapT(z + a * 0.9, 2.1) < 0.6 ? CREAM.lo : wrapT(z + a * 0.9, 2.1) > 1.5 ? CREAM.hi : CREAM.mid), { cy: 0.4 });
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 29, [-30, 26], [-20, 48]);
    const A = prof([-18, 20.4], [0, 16.6], [9, 15.4], [25, 17.6], [34, 17], [38, 13.2]), Y = prof([-18, 18], [0, 14.8], [9, 14], [25, 16.6], [32, 15.6], [38, 11.6]), B = prof([-18, 18.4], [0, 14.8], [9, 13.8], [26, 14.6], [38, 11.4]);
    const skin = (x, z, o = 0) => [x, -Y(z) * max(0.05, 1 - (abs(x) / A(z)) ** 2.6) ** (1 / 2.6) - o, z];
    // The smock: cream wool, gathered in rows of stitching across the breast.
    trunk(f, -18, 38, A, Y, B, (p) => {
      const e = p.z + 17.4 - abs(sin(p.ang * 6)) * 0.9;
      if (e < 0) return null;
      if (e < 2.4) return e < 0.8 || e > 1.7 ? GREEN.mid : cream(p.u, 0.4);
      if (p.front && abs(p.u) < 9 && p.z > 24) return wrapT(p.z, 3.3) < 0.8 ? (wrapT(p.u, 1.7) < 0.9 ? GREEN.mid : CREAM.hi) : wrapT(p.u, 1.9) < 0.6 ? CREAM.lo : CREAM.hi;
      return cream(p.ang * 15, (38 - p.z) * 0.02);
    }, { core: CREAM.lo });
    // The waistcoat over it, cut away in points below and open at the neck. A blue light here and there in the side seam.
    trunk(f, -4, 37, (z) => A(z) + 1.2, (z) => Y(z) + 1.5, (z) => B(z) + 1.2, (p) => {
      const ax = abs(p.u), v = p.front ? 1 - ax + max(0, p.z - 21) * 0.62 : -9, foot = p.front ? p.z + 2.6 - abs(ax - 7) * 0.5 : p.z - 1;
      if ((v > 0 && p.z > 21) || foot < 0) return null;
      const e = min(p.z > 21 ? -v : 9, foot);
      if (e < 1.6 || (p.front && ax < 0.5)) return e < 0.6 || e > 1.1 || ax < 0.5 ? GREEN.lo : GREEN.edge;
      if (ax > 18.6 && ax < 19.8) { const n = noise(p.z, p.x > 0 ? 1 : 0, p.front ? 0 : 3, 1.9, 31); return n > 0.68 ? rot(n > 0.86 ? 0.6 : 0.34) : TWEED.lo; }
      // Lapels, in green.
      if (p.front && p.z > 21 && -v < 5.4 - max(0, 27 - p.z) * 0.7) return -v > 4.4 - max(0, 27 - p.z) * 0.7 ? GREEN.lo : green(p.u, p.z, 1.1);
      return tweed(p.u, p.z, p.front ? 1.06 : 1);
    }, { inner: 3 });
    for (const z of [3, 8.6, 14.2, 19.6]) { const [x, y] = skin(2.6, z, 1.4); acorn(f, [x, y, z], [0, -1, -0.16], 1.75); }
    // A pocket, and what he has in it: a spotted handkerchief.
    f.fill(-14, -22, 8, -5, -12, 18, (x, y, z) => { const d = y - skin(x, z, 2.9)[1], u = x + 9.6, top = 13 - u * 0.08; if (d < 0 || d > 2 || abs(u) > 3.7) return null; if (z < 10.4 && z > 8.6) return null; return z < top && z > 10.2 ? (z > top - 1 ? GREEN.edge : tweed(x + 1, z + 2, 1.22)) : z >= top && z < top + 3.4 - abs(wrapT(u, 3.6) - 1.8) * 1.5 ? (noise(x, z, 0, 0.9, 3) > 0.74 ? SPOT.hi : CAP.mid) : null; });
    // The belt of cord, and the knot of it.
    trunk(f, 0.4, 3.4, (z) => A(z) + 2.2, (z) => Y(z) + 2.4, (z) => B(z) + 2.2, (p) => (p.front && abs(p.u) < 12 ? null : wrapT(p.u + p.z * 0.8, 2.2) < 0.7 ? ROOT.lo : ROOT.edge), { inner: 2 });
    // The chain of office: bottle tops, crimped, and the one link of it that is gold.
    const at = (i) => { const u = i / 4, x = u * 13.4; return skin(x, 17.8 + u * u * 17.6, 2.6 + (1 - u * u) * 0.5); };
    const TOPS = [[0x5c1410, 0x8a2c20], [0x50565a, 0x7c8286], [0x2c4a1e, 0x4c6c34], [0x5a3c12, 0x8a6424], [0x1c3454, 0x3c5c84]];
    f.tube(Array.from({ length: 13 }, (_, i) => at((i - 6) / 1.5)), 0.6, met(Z.lo));
    for (let i = -4; i <= 4; i++) {
      if (!i) continue;
      const [x, y, z] = at(i), [c, e] = TOPS[(i * 3 + 20) % 5];
      f.fill(x - 3, y - 1.7, z - 3, x + 3, y + 1.4, z + 3, (X, Yy, Q) => { const r = hypot(X - x, Q - z), a = atan2(Q - z, X - x), w = 2.25 + (wrapT(a * 1.75, 1) < 0.5 ? 0.45 : 0) + (Yy > y ? 0.2 : 0); return r > w ? null : r > 1.7 ? e : r < 0.7 ? e : c; });
    }
    const [gx, gy, gz] = at(0);
    f.tube(Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * TAU; return [gx + sin(a) * 2.9, gy - 0.8, gz - 2.4 + cos(a) * 3.8]; }), 1.15, (t, q, x, y, z, side) => met(side > 0 ? 0xc8962c : 0x8e641a), { curve: false });
    // Moss at the collar, deep and live, two small lights in it.
    for (const [n, r, rx, ry, z, up] of [[22, 3.9, 14.6, 12.6, 34.6, 0], [20, 3.7, 13.6, 12, 37.8, 1], [16, 3, 11.8, 10.8, 40.8, 2]]) for (let i = 0; i < n; i++) { const a = ((i + up * 0.5) / n) * TAU, h = hash3(i, up, 0, 4); tuft(f, cos(a) * rx, sin(a) * ry, z + h * 1.6 - (sin(a) < -0.5 ? 1.6 : 0), r * (0.84 + h * 0.3), 0.9); }
    for (const [x, y, z, d] of [[-10.6, -12.6, 36, [-0.3, -0.7, 0.8]], [-7.4, -14.4, 34.6, [0, -1, 0.6]], [11.4, -11.4, 37, [0.4, -0.6, 0.8]]]) toadstool(f, [x, y, z], d, 4.4, 2.1, { glow: true, flat: 0.9 });
    return stand(f);
  }], ['back', () => {
    const f = piece(GRAIN.body, 18, [10, 27], [-2, 38]);
    // The strap of the waistcoat, drawn in through a brass buckle; and one row of brackets, coming along nicely.
    for (const k of [-1, 1]) f.tube([[k * 14.6, 14, 9], [k * 7, 16.8, 9.6], [0, 17.2, 10]], [1.5, 1.7], (t, q, x, y, z) => (wrapT(x, 2.4) < 0.5 ? GREEN.lo : GREEN.hi), { flat: 0.5 });
    f.fill(-3.4, 15, 6.4, 3.4, 18.6, 13.6, (x, y, z) => { const e = max(abs(x) - 1.7, abs(z - 10) - 2); return e > 1.3 || e < 0 && abs(x) > 0.5 ? null : met(e > 0.7 ? Z.edge : Z.hi); });
    for (const [x, z, r, s] of [[-4.4, 22, 5.4, 1], [3.4, 25.4, 6.6, 2], [-1.6, 30.4, 5, 3]]) bracket(f, [x, 15, z], [x * 0.05, 1, 0.12], r, { seed: s, th: 0.3 });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-17, 30], [-21, 23], [-20, 25]);
    // The head of the sleeve, full, gathered into the shoulder.
    f.lathe(-19, 11, prof([-19, 11.4], [-10, 12.6], [2, 12.6], [8, 11], [11, 7]), (z, a, q, x) => (x < -9 || (q < 0.84 && z < -4) ? null : q > 0.94 && sin(a * 11 + sin(z * 0.2)) < -0.86 && z < 6 ? null : cream(a * 15, 0.2 - z * 0.01)), { cx: 0.8, cy: 1 });
    // Brackets, one over another, as they stand on a dead elm.
    bracket(f, [-4, 1, 12.6], [1, 0, -0.42], 18, { th: 0.26, seed: 2, wide: 0.9 });
    bracket(f, [3, -5, 4.6], [0.84, -0.54, -0.5], 13, { th: 0.28, seed: 5, wide: 0.9 });
    bracket(f, [4, 6, 0], [0.86, 0.5, -0.5], 11, { th: 0.3, seed: 8, wide: 0.9 });
    bracket(f, [6, -7, -5], [0.7, -0.7, -0.5], 7.4, { th: 0.34, seed: 3 });
    for (const [x, y, z, r] of [[-5, -4, 13, 3.6], [-6.6, 2, 13.6, 3.8], [-4, 7.6, 12.6, 3.2], [-1, 0.4, 13.8, 2.8]]) tuft(f, x, y, z, r, 1);
    toadstool(f, [-3, -5, 14], [0.2, -0.3, 1], 5.6, 2.5, { glow: true, flat: 0.9 });
    toadstool(f, [-5.4, 1, 15], [-0.1, 0.2, 1], 4, 1.9, { glow: true, flat: 0.9 });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, 18, [-17, 20], [-18, 7]);
    // Full to the wrist and gathered there on a green cord; two turn-backs of moss.
    f.lathe(-14.4, 5, prof([-14.4, 9.4], [-12.4, 10.8], [-7.6, 12.6], [-2, 11.8], [5, 10.8]), (z, a, q) => (q > 0.93 && sin(a * 10 + sin(z * 0.24) * 0.9) < -0.84 ? null : cream(a * 13, 0.3 - z * 0.02)), { cy: 1.6 });
    f.lathe(-17.4, -12.6, prof([-17.4, 9.9], [-15, 10.3], [-12.6, 9.8]), (z, a, q) => (q < 0.8 ? null : z < -16.6 || z > -13.4 ? GREEN.edge : green(a * 10, z, 1.1)), { cy: 1 });
    f.tube(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return [cos(a) * 10.6, 1 + sin(a) * 10.6, -12 + sin(a * 2) * 0.3]; }), 1, (t) => (wrapT(t * 22, 1) < 0.3 ? ROOT.lo : ROOT.edge), { curve: false });
    acorn(f, [10.4, -3, -12.6], [0.5, -0.2, -0.9], 1.5);
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    // Mittens, in moss stitch, with the fingers out.
    fingers(f, (t, i, e) => (t > 0.34 ? null : t > 0.3 ? GREEN.edge : (floor(t * 30) + i + (e > 0.5 ? 1 : 0)) & 1 ? GREEN.hi : GREEN.mid), 2.4);
    f.lathe(-8.4, 0.6, prof([-8.4, 7.4], [-4, 8.6], [0.6, 8.8]), (z, a, q, x) => (z > -0.8 ? GREEN.edge : (floor(z * 0.9) + floor(a * 7)) & 1 ? GREEN.hi : GREEN.mid), { cy: 1 });
    // A white daisy worked on the back of each.
    f.fill(6, -5, -8, 12, 7, 0, (x, y, z) => { const r = hypot(y - 1, z + 4), a = atan2(z + 4, y - 1); return r > 3 || x < 7.6 || x > 9.6 ? null : r < 0.9 ? Z.edge : abs(wrapT(a * 1.114, 1) - 0.5) < 0.3 ? LACE.mid : null; });
    return stand(f);
  }]],
  legs: [['chest', () => {
    const f = piece(1, 34, [-33, 34], [-46, 6]);
    // The skirts: brown, heavy, pleated as fine as gills, edged in green.
    const P = 27;
    trunk(f, -42, 1, (z) => 17.6 - z * 0.27, (z) => 15.6 - z * 0.24, (z) => 15.8 - z * 0.28, (p) => {
      const e = p.z + 41.4 - abs(sin(p.ang * 4)) * 0.8, g = wrapT((p.ang / TAU) * P, 1);
      if (e < 0) return null;
      if (g < 0.3 && p.d < 1.2 && p.z < -2) return null;
      if (p.d > 1.9) return TWEED.lo;
      if (e < 4.4) return e < 1 || e > 3.4 ? GREEN.edge : g < 0.4 ? GREEN.lo : GREEN.mid;
      return tone(g < 0.42 ? TWEED.lo : g > 0.82 ? 0x5e4228 : g > 0.6 ? TWEED.hi : TWEED.mid, step(1.14 + p.z * 0.004));
    }, { inner: 2.6, pow: 2.3 });
    // Pale caps coming up along the hem: the old skirts are half way to being a log.
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * TAU + 0.16, h = hash3(i, 1, 0, 3), c = cos(a), s = sin(a), z = -39.4 + h * 7.4, rr = (v) => [17.6 - v * 0.27, s < 0 ? 15.6 - v * 0.24 : 15.8 - v * 0.28], [rx, ry] = rr(z), q = (abs(c) ** 2.3 + abs(s) ** 2.3) ** (-1 / 2.3);
      toadstool(f, [c * q * rx - c, s * q * ry - s, z - 2], [c * 0.8, s * 0.8, 1], 3.8 + h * 1.6, 2.7 + h * 1.5, { cols: i % 4 === 1 ? LOAF : { lo: 0x5e4c30, mid: 0x8a7650, hi: 0xa08c64, edge: 0xb6a47c }, spot: null, flat: 0.8, n: 9 });
    }
    // The girdle of green and, hung from it, the keys to a church that is not there any more.
    trunk(f, -2.6, 2.6, 18.6, 16.4, 16.4, (p) => (abs(p.z) > 1.8 ? GREEN.edge : green(p.u, p.z)), { inner: 1.8, pow: 2.4 });
    f.tube(Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * TAU; return [11.4 + sin(a) * 2.8, -17.6, -4.6 + cos(a) * 2.8]; }), 0.9, met(I.hi), { curve: false });
    for (const [x, l, c] of [[10.4, 10, I.hi], [12.8, 8, Z.hi]]) {
      f.tube([[x, -18.4, -7], [x + 0.4, -19.4, -8 - l]], 0.85, met(c), { curve: false });
      f.block(x + 1.6, -19.2, -7.2 - l, 1.5, 0.7, 1.5, met(c), 0.1);
      f.tube(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU; return [x + sin(a) * 1.7, -18.4, -7.4 + cos(a) * 1.7]; }), 0.75, met(c), { curve: false });
    }
    return stand(f);
  }], ['thigh', () => {
    const f = piece(GRAIN.body, [-13, 16], [-14, 15], [-31, 3]);
    f.lathe(-30, 1, prof([-30, 10.8], [0, 10.4]), (z, a) => wool(a * 10, -z * 0.03), { cx: 1, cy: 0.6 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-13, 15], [-15, 15], [-24, 10]);
    // Stockings in rib, a garter with a tuft to it.
    f.lathe(-23, 8, prof([-23, 9.4], [-10, 10.8], [-2, 10], [8, 10.6]), (z, a) => (wrapT(a * 2.9, 1) < 0.34 ? 0x5e5234 : 0x80724e), { cx: 1, cy: 0.5 });
    f.lathe(-4.4, -1.8, 11, (z, a, q) => (q < 0.8 ? null : abs(z + 3.1) > 0.8 ? GREEN.edge : GREEN.mid), { cx: 1, cy: 0.5 });
    for (const y of [-2, 1]) f.tube([[11.6, y, -3], [13, y - 0.4, -6], [12.6, y - 0.6, -9]], [1.1, 0.7], y > 0 ? GREEN.hi : CAP.mid);
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-15, 17], [-27, 18], [-10, 13]);
    f.fill(-9, -22, -8.2, 11, 11, 3, (x, y, z) => {
      const u = x - 1, w = y > -9 ? 8.8 : 8.8 * sqrt(max(0, 1 - ((-9 - y) / 11.8) ** 2.2)), h = y < -5 ? 1.6 + (y + 5) * 0.26 + sin(y * 0.9) * 0.3 : 2.4;
      if (abs(u) > w || z > h || (y > 5 && ((y - 5) / 5.4) ** 2 + (u / 9) ** 2 > 1)) return null;
      if (z < -6.4) return z < -7.4 ? HIDE.lo : ROOT.hi;
      if (z < -5.6) return HIDE.lo;
      return hide(y, z + x * 0.4, 1.16);
    });
    // The leg of it, soft, fallen into creases, the top turned down.
    f.lathe(-1, 10, prof([-1, 9.8], [2, 10.6], [5, 10], [8, 11]), (z, a, q) => (q < 0.72 ? null : wrapT(z + sin(a * 2) * 1.1, 3.6) < 0.5 ? HIDE.lo : hide(a * 9, z, 1.12)), { cx: 1, cy: 0.6 });
    f.lathe(6.6, 11.6, prof([6.6, 12.6], [9, 12.2], [11.6, 11.2]), (z, a, q) => (q < 0.84 || z < 7.4 - sin(a * 5) * 0.6 ? null : z < 8.4 - sin(a * 5) * 0.6 ? GREEN.edge : hide(a * 11, z, 1.3)), { cx: 1, cy: 0.6 });
    // Laced with root, which is still going.
    const R = (t, q, x, y, z, side) => (wrapT(t * 9, 1) < 0.18 ? ROOT.lo : side > 0 ? ROOT.edge : ROOT.hi);
    for (let i = 0; i < 4; i++) for (const k of [-1, 1]) {
      const y = -12 + i * 3.4, z = -0.4 + i * 1.1;
      f.tube(i < 3 ? [[1 + k * 6.4, y + 1, z - 2.4], [1 + k * 2.6, y + 0.4, z + 1.8], [1 - k * 2.6, y + 3, z + 2.6], [1 - k * 6.4, y + 4.4, z - 0.6]] : [[1 + k * 7, -6.6, 2], [1, -10, 4.4], [1 - k * 8, -6, 7]], [1.15, 0.95], R);
    }
    for (const [x, y, tx, ty] of [[9.4, -6, 14.6, -9], [9.6, 2, 15.4, 3.6], [-7.6, -7, -12.4, -10.6], [-7.6, 3, -12.6, 6], [5.6, -18, 8.4, -24.4], [-3, -18, -5.6, -24], [1, 10, 2.4, 16]]) f.tube([[x, y, -4.6], [lerp(x, tx, 0.6), lerp(y, ty, 0.6), -5.4], [tx, ty, -7.6]], [1.7, 0.6], R);
    for (const [x, y] of [[13, -7.4], [-10.6, 4.6]]) f.tube([[x, y, -5.6], [x + 0.6, y - 0.4, -3], [x + 2.6, y - 1.6, -1.4]], [0.9, 1], (t) => (t > 0.4 ? GREEN.edge : GREEN.hi), { flat: 0.5 });
    return stand(f);
  }]],
};

/* ------------------------------ what they fought with ------------------------------ */

/** A toad of `M`, sitting up on (x, 0, z) and looking along +x: `s` units to one. */
function squat(f, x, z, s, { cols = [Z.lo, Z.mid, Z.hi, Z.edge], M = met, eye = 0x14100a } = {}) {
  const at = (a, b, c) => [x + a * s, c * s, z + b * s];
  const skin = (dx, dy, dz, X, Y, Q) => { const n = noise(X, Y, Q, 0.7, 3); return M(dz < -0.55 ? cols[1] : n > 0.86 ? cols[3] : dx + dz > 0.5 ? cols[3] : dx + dz > -0.3 ? cols[2] : cols[1]); };
  f.orb(...at(-0.6, 0, 0), 4.4 * s, 3.9 * s, 4 * s, skin);
  f.orb(...at(2.4, 2.4, 0), 3.5 * s, 3.5 * s, 2.5 * s, (dx, dy, dz, X, Y, Q) => (dx > -0.1 && abs(dz + 0.2 - dx * 0.16) < 0.13 ? M(cols[0]) : skin(dx, dy, dz, X, Y, Q)));
  for (const k of [-1, 1]) {
    f.orb(...at(2.4, 4.8, k * 2), 1.35 * s, 1.35 * s, 1.35 * s, (dx, dy, dz) => (dy * k > 0.5 || dx > 0.5 ? (hypot(dx, dz) < 0.5 || hypot(dy, dz) < 0.5 ? eye : M(cols[3])) : M(cols[2])));
    f.tube([at(-3.4, -2.2, k * 3.2), at(0.4, -1, k * 4.4), at(-1.6, -3.8, k * 4.2), at(1.6, -4.2, k * 4.4)], [1.7 * s, 0.9 * s], (t) => M(t > 0.85 ? cols[3] : cols[2]));
    f.tube([at(2.6, 0, k * 2.4), at(4, -2.2, k * 3), at(3.6, -4.2, k * 2.8), at(5, -4.4, k * 3)], [1.1 * s, 0.7 * s], (t) => M(t > 0.8 ? cols[3] : cols[2]));
  }
}

const BIRCH = { lo: 0x6e6450, mid: 0x9a8f78, hi: 0xb8ae98, scar: 0x241d17, peel: 0x7c5636 };
/** Birch bark: pale, with dashes of black across it and the red showing where a strip has come away. */
const birch = (a, v, k = 1) => { const row = floor(v / 0.8), n = hash3(row, floor(a * 0.5 + row * 0.37), 0, 8), w = noise(a, v, 0, 3.4, 9); return n > 0.9 ? BIRCH.scar : w > 0.9 ? BIRCH.peel : tone(w > 0.5 ? BIRCH.hi : w < 0.14 ? BIRCH.lo : BIRCH.mid, k); };

/** One of the pair. Gill, gone hard: lamellae across it from the back to the edge, a frill at the guard. */
function couteau({ skin, flake, gill, ringed }) {
  const f = forge({ K: 3.1, x: [-13, 17], y: 8.6, z: [-20, 72] });
  f.blade({ path: [[-0.6, 7], [3.6, 20], [5.4, 34], [3.4, 48], [-2.6, 60], [-9, 68]], l: line([0, 2.2], [0.14, 2.7], [0.5, 3], [0.82, 2.1], [1, 0]), r: line([0, 2.2], [0.12, 2.9], [0.5, 3.6], [0.8, 2.6], [1, 0]), h: prof([0, 1.7], [0.7, 1.3], [1, 0.4]), bevel: 2.2, grind: 0.8, hollow: (p) => (p.side > 0 && p.d < 2.6 && p.d > 0.8 && wrapT(p.a - p.d * 0.9, 1.7) < 0.6 ? 0.3 : 0) }, (p) => {
    if (p.side > 0 && p.d < 2.9) return p.d < 0.5 ? gill[3] : wrapT(p.a - p.d * 0.9, 1.7) < 0.6 ? gill[0] : p.d < 1.5 ? gill[2] : gill[1];
    for (let i = 0; i < 7; i++) { const a = 7 + i * 8.2 + hash3(i, 1, 0, 3) * 2, s = -0.5 - (i & 1) * 1.1 + (i > 4 ? 0.5 : 0), r = 1.35 - i * 0.1; const d = hypot(p.a - a, p.s - s) / r; if (d < 1) return d < 0.66 ? flake[1] : flake[0]; }
    return p.d < 0.5 ? skin[3] : tone(noise(p.s, 0, p.a, 2.6, 6) > 0.6 ? skin[2] : skin[1], p.s < -1.4 ? 0.9 : 1.06);
  });
  // The frill: a rim of skin, then lace in two rows, with holes worked in it.
  for (const [z, R, h] of [[7, 6.2, 0.75], [5.2, 5, 0.75]]) f.fill(-8, -8, z - 2, 8, 8, z + 3, (x, y, q) => {
    const a = atan2(y / 0.86, x), r = hypot(x, y / 0.86), w = R + sin(a * 8 + z) * 0.6, up = q - z - sin(a * 8) * 0.8 - r * 0.14;
    if (r > w || abs(up) > h) return null;
    if (r > 3 && r < w - 1.1 && abs(wrapT(a * 2.55, 1) - 0.5) < 0.22 && wrapT(r, 1.6) < 0.8) return null;
    return r > w - 0.7 ? LACE.hi : r < 2.8 ? LACE.lo : LACE.mid;
  });
  f.lathe(-12, 6, (z) => 1.7 + sin(((z + 12) / 18) * PI) * 0.4, (z, a) => (wrapT(z + a * 0.5, 2.3) < 0.5 ? LACE.lo : tone(LACE.mid, 0.9 + wrapT(z + a * 0.5, 2.3) * 0.08)));
  f.tube([[0, 0, 3.6], [1.2, 0, 8], [0.6, 0, 9.6]], [2.4, 2.7], (t, q, x, y, z, side) => (side > 0 ? skin[2] : skin[1]));
  // The pommel, a button not yet open.
  f.orb(0, 0, -13.6, 2.9, 2.8, 2.5, (dx, dy, dz) => (dz > 0.45 ? gill[1] : hypot(dx - 0.3, dz + 0.3) < 0.26 || hypot(dx + 0.5, dz + 0.1) < 0.2 || hypot(dx, dz + 0.9) < 0.24 ? flake[1] : dx > 0 ? skin[2] : skin[1]));
  // The ring on the one; on the other, the groove that it would go in.
  if (ringed) {
    f.lathe(-9.4, -7.2, prof([-9.4, 2.4], [-8.3, 2.9], [-7.2, 2.4]), (z) => met(abs(z + 8.3) < 0.5 ? 0xf4d684 : 0xb88e34));
    f.orb(0, -3.1, -8.3, 1, 1, 1, 0xd8f0ff); f.orb(0, 3.1, -8.3, 1, 1, 1, 0xd8f0ff);
  } else f.lathe(-9.4, -7.2, 2.3, (z, a, q) => (q > 0.78 ? 0 : LACE.lo));
  return f.done({ whole: true });
}

const weapons = {
  // Toadsticker: a leaf of plain steel, ninety years in the dark, and him on the end of it.
  puffgutsword() {
    const f = forge({ K: 2.6, x: 13, y: 9, z: [-27, 90] });
    const w = prof([0, 3.4], [0.1, 2.9], [0.32, 3.5], [0.62, 6.3], [0.8, 5.2], [0.93, 2.3], [1, 0]);
    f.blade({ path: [[0, 7], [0, 87]], curve: false, l: w, r: w, h: prof([0, 2.2], [0.62, 1.7], [1, 0.5]), bevel: 2.4, grind: 0.95, hollow: (p) => (abs(abs(p.s) - 1.15) < 0.5 && p.t < 0.84 ? 0.5 : 0) }, (p) => {
      if (p.d < 0.45) return met(0xd6dcda);
      if (p.d < 1.8) return met(p.side > 0 ? 0x8e9896 : 0x727c7a);
      if (abs(p.s) < 0.65 && p.t < 0.9) return met(0x8f9896);
      if (abs(abs(p.s) - 1.15) < 0.5 && p.t < 0.84) return met(0x2e3434);
      // Where the stomach had a go at it: a bloom of brown and green that wipes off and comes back.
      const n = noise(p.s, 0, p.a, 2.4, 12) * 0.6 + noise(p.s, 0, p.a, 5.4, 13) * 0.4;
      return met(n > 0.8 - (1 - p.t) * 0.14 ? 0x5c5a34 : n < 0.24 ? 0x4c5656 : 0x5f6a69);
    });
    // A guard of brass, short, turned down at the ends; a lily leaf on the face of it.
    for (const k of [-1, 1]) { f.tube([[0, 0, 7], [k * 5, 0, 7.4], [k * 9, 0, 6], [k * 10.4, 0, 3.4]], [2, 1.2], brass); f.orb(k * 10.4, 0, 3, 1.7, 1.6, 1.7, (dx, dy, dz) => met(dz > 0 ? Z.edge : Z.hi)); }
    for (const s of [-1, 1]) f.fill(-4.4, s > 0 ? 0 : -3.6, 3, 4.4, s > 0 ? 3.6 : 0, 12, (x, y, z) => { const a = atan2(x, z - 6.4), r = hypot(x, z - 7.2); return r > 4 || abs(y) > 2.8 - r * 0.1 || (abs(a) > 2.86 && r > 0.6) ? null : met(r > 3.3 ? Z.edge : wrapT(a * 1.6, 1) < 0.16 ? Z.lo : Z.hi); });
    f.lathe(-12.6, 5.4, (z) => 2 + sin(((z + 12.6) / 18) * PI) * 0.3, wraps.wind(HIDE.hi, HIDE.lo, 2.3, 0.26));
    for (const z of [-12.2, 4.6]) ring(f, z, 2.1, Z.hi, { w: 1 });
    f.lathe(-25.4, -22.6, prof([-25.4, 3.4], [-24, 4.4], [-22.6, 3.8]), (z) => met(z < -24.8 ? Z.mid : z > -23.4 ? Z.edge : Z.hi), { flat: 0.95 });
    f.lathe(-23, -12, 1.7, met(Z.mid));
    squat(f, 0, -18.4, 1.02);
    return f.done({ whole: true });
  },

  // Bride, in white, and Groom, in scarlet. They were for the cake.
  amanitadual: () => couteau({ skin: [CAP.lo, CAP.mid, CAP.hi, CAP.edge], flake: [SPOT.mid, SPOT.hi], gill: [GILL.lo, GILL.mid, GILL.hi, SPOT.hi], ringed: true }),
  amanitabride: () => couteau({ skin: [LACE.lo, 0xa9a290, 0xc2bba8, LACE.hi], flake: [LACE.lo, 0xf0ecde], gill: [0x6c6450, GILL.mid, GILL.hi, 0xf0ecde], ringed: false }),

  // Veilstring: pale birch, red caps at the tips, and the veil still on it.
  amanitabow() {
    const f = forge({ K: 2.1, x: [-25, 19], y: 10, z: [-82, 76] });
    const LIMB = [[1.6, 3], [5, 14], [5.4, 28], [1, 42], [-6.4, 54], [-13.6, 64.4]];
    const P = (t) => { const j = t * 5, i = min(4, floor(j)); return [lerp(LIMB[i][0], LIMB[i + 1][0], j - i), lerp(LIMB[i][1], LIMB[i + 1][1], j - i)]; };
    for (const k of [-1, 1]) {
      f.tube(LIMB.map(([x, z]) => [x, 0, z * k]), (t) => lerp(3.2, 1.6, t) + (noise(t * 9, k, 0, 1, 3) > 0.8 ? 0.3 : 0), (t, q, x, y, z, side) => birch(atan2(y, side * 0.02) * 2.4, t * 72, side > 0 ? 1.06 : 0.94), { flat: 1.1 });
      // Knots, where twigs were.
      for (const [t, s] of [[0.3, 1], [0.52, -1]]) { const [x, z] = P(t); f.tube([[x, 0, z * k], [x + 3.6, s * 2.6, (z + 2) * k]], [1.7, 1.1], (v) => (v > 0.84 ? 0x8a6a44 : BIRCH.lo)); }
      // Two caps at each tip, and a smaller one on the way there.
      toadstool(f, [-13, 0, 62.6 * k], [-0.1, 0.1, k], 5.4, 6.2, { thin: 0.3, fleck: 0.8 });
      toadstool(f, [-9.4, 0, 58 * k], [1, -0.16, 0.9 * k], 6, 4.8, { thin: 0.32, fleck: 0.8 });
      toadstool(f, [1.6, 0, 40.4 * k], [1, 0.3 * k, 0.5 * k], 4, 3.2, { thin: 0.34, fleck: 0.8 });
      f.lathe(k > 0 ? 7.6 : -10.4, k > 0 ? 10.4 : -7.6, 3.5, (z) => (wrapT(z, 1) < 0.34 ? LACE.lo : LACE.hi), { cx: k > 0 ? 3.6 : 3.6 });
    }
    f.lathe(-8, 8, prof([-8, 2.9], [0, 3.4], [8, 2.9]), wraps.rag(LACE.mid, LACE.lo, 5), { cx: 2 });
    // The veil: caught along the lower limb, ragged, coming to holes.
    const top = (x) => { let z = -28; for (let i = 0; i <= 40; i++) { const [a, b] = P(i / 40); if (abs(a - x) < 0.5 && b > 27) z = -b; } return z; };
    f.fill(-9, -4, -82, 7.6, 4, -26, (x, y, z) => {
      const t = top(x), d = t - z + 1, u = x + 9, long = 33 - abs(x + 1) * 1.3 - hash3(floor(u / 2.3), 2, 0, 6) * 9;
      if (x > 5.4 || d < 0 || d > long || abs(y - sin(x * 0.8 + d * 0.06) * (0.5 + d * 0.05)) > 0.62) return null;
      if (d > 3 && hypot(wrapT(u + (floor(d / 3) & 1) * 1.6, 3.2) - 1.6, wrapT(d, 3) - 1.5) < 0.95) return null;
      if (d > 7 && noise(x, d, 0, 2.7, 15) > 0.84) return null;
      return long - d < 1 ? LACE.hi : sin(x * 1.7 + d * 0.1) > 0.3 ? LACE.hi : d > 18 ? LACE.lo : LACE.mid;
    });
    const n = [0, 63.2 * 0.015, -14.4 * 0.015];
    return f.done({ turn: true, whole: true, bowString: { top: n, bottom: [0, -n[1], n[2]], color: 0xe6e0d0, glow: false } });
  },

  // The Gatepost: a baulk of grey oak, what it hung the gate with, and what has come up on it since.
  boletemaul() {
    const f = forge({ K: 1.85, x: [-20, 23], y: 17, z: [-22, 126] });
    // Whittled down for the hands, and below the iron left as it was.
    f.lathe(-12, 66, prof([-12, 2.7], [30, 3], [52, 3.3], [62, 5], [66, 7]), (z, a) => oak(a * 3, z, z > 54 ? 1.14 : 1), { flat: 0.95 });
    for (const [a, b] of [[-9, 11], [30, 44]]) { f.lathe(a, b, 3.5, wraps.wind(HIDE.hi, HIDE.lo, 2.5, 0.26)); for (const z of [a, b]) ring(f, z, 3.1, I.hi, { w: 1.1 }); }
    f.fill(-10, -10, 58, 10, 10, 121, (x, y, z) => {
      const w = lerp(6.6, 8.8, ease(58, 70, z)), ax = abs(x), ay = abs(y), e = min(w - ax, w - ay), c = (w - ax) + (w - ay);
      // The head of it weathered to a slope, and a split down from there.
      const cap = 120 - ax * 0.5 - ay * 0.34 - noise(x, y, 0, 2, 3) * 1.6;
      if (e < 0 || c < 1.3 || z > cap || (z < 62 && hypot(ax, ay) > lerp(5, 11, (z - 58) / 4))) return null;
      if (abs(x - 2.4 - sin(z * 0.12) * 0.8) < (z - 92) * 0.022 && z > 92 && ay > 6.4) return y > 0 || z > 98 ? 0x15130f : null;
      if (cap - z < 1) return wrapT(hypot(x - 1, y * 1.2 - 1), 1.9) < 0.6 ? OAK.mid : OAK.edge;
      const g = ax > ay ? y : x + 20;
      return oak(g, z, (c < 2.6 ? 1.16 : 1) * (z < 72 && noise(x, y, z, 2, 5) > 0.6 ? 0.8 : 1));
    });
    // Iron round the head of it: two bands, nailed.
    for (const [zc, h] of [[111, 3.4], [88.6, 2.8]]) f.fill(-11, -11, zc - h, 11, 11, zc + h, (x, y, z) => {
      const ax = abs(x), ay = abs(y), m = max(ax, ay), v = abs(z - zc) / h;
      if (m > 9.9 || m < 7.6 || ax + ay > 18.6) return null;
      const u = ax > ay ? y : x;
      return v > 0.76 ? met(I.hi) : hypot(abs(u) - 5, z - zc) < 1.05 ? met(I.edge) : iron(u, zc, z, 1.15);
    });
    for (const s of [-1, 1]) for (const [x, z] of [[-5, 111], [5, 111], [-5, 88.6], [5, 88.6]]) { f.orb(x, s * 9.9, z, 1.15, 0.9, 1.15, met(I.edge)); f.orb(s * 9.9, x, z, 0.9, 1.15, 1.15, met(I.edge)); }
    // The hinge: a strap along the face of it, and the eye sticking out at the side with a pin through.
    for (const s of [-1, 1]) f.fill(-8, s > 0 ? 8 : -10.8, 97, 12, s > 0 ? 10.8 : -8, 103, (x, y, z) => { const t = (x + 7.6) / 18, w = 1.3 + t * 1.3 + (x < -5 ? sqrt(max(0, 5 - (x + 6) ** 2)) * 0.6 : 0); return x < -8 || abs(z - 100) > w ? null : abs(z - 100) > w - 0.7 ? met(I.hi) : hypot(wrapT(x + 2, 5) - 2.5, z - 100) < 0.8 ? met(I.edge) : iron(x, y, z); });
    f.tube([[10, 0, 100], [14.6, 0, 100]], 3.4, (t, q, x, y, z) => iron(x, y, z, 1.1), { curve: false, flat: 2.6 });
    f.lathe(95.4, 104.6, 3.6, (z, a, q) => (q < 0.4 ? null : abs(z - 100) > 3.6 || abs(z - 98) < 0.3 || abs(z - 102) < 0.3 ? met(I.hi) : iron(a * 3, 0, z, 1.25)), { cx: 16.6 });
    f.lathe(92.4, 107.4, prof([92.4, 1], [94, 1.5], [105.6, 1.5], [106, 2.4], [107.4, 1.6]), (z) => met(z > 105.6 ? I.edge : I.hi), { cx: 16.6 });
    // The latch, on the other side: a bar in two staples, with a thumb-piece.
    f.fill(-14, -2, 90, -8.6, 2, 108, (x, y, z) => (z < 92 || z > 107 ? null : abs(y) < 1.5 && x > -11.8 ? iron(x, y, z, 1.3) : null));
    for (const z of [94.6, 104]) f.tube([[-9, -2.6, z], [-12.6, -2.4, z], [-13.2, 0, z], [-12.6, 2.4, z], [-9, 2.6, z]], 0.9, met(I.edge));
    f.tube([[-11.4, 0, 99], [-15.4, 0, 100.4], [-17, 0, 103]], [1.3, 1.5], (t) => met(t > 0.7 ? I.edge : I.hi));
    // Orange fungus, coming up both faces.
    for (const [x, y, z, ox, oy, r, s] of [[-7.6, -5, 79, -0.9, -0.5, 8, 1], [-8, 1, 72.6, -1, 0.1, 7.2, 2], [-3, 7.6, 77, -0.3, 1, 7.4, 3], [4, 7.8, 70.6, 0.3, 1, 5.6, 4], [3.4, -7.6, 74, 0.2, -1, 6.4, 5], [7.8, 2, 80, 1, 0.2, 5.6, 6], [6.8, -3, 67, 1, -0.4, 4.6, 7]]) bracket(f, [x, y, z + 2], [ox, oy, -0.5], r * 1.16, { seed: s, th: 0.36 });
    for (const [x, y, z, r] of [[-5, -8, 117, 3], [2, 8, 117.6, 3.2], [7.4, -2, 117, 3], [0, -8.6, 84, 2.4], [-2, 2, 120, 3.4]]) tuft(f, x, y, z, r, 0.8);
    f.lathe(-16.6, -11, prof([-16.6, 2.4], [-14.6, 4], [-11, 3.8]), (z) => met(z > -12.2 || z < -15.8 ? I.edge : I.mid));
    return f.done({ whole: true });
  },

  // The Lamplighter's Crook: three roots grown round each other, and somebody in the lantern.
  boletestaff() {
    const f = forge({ K: 1.95, x: [-17, 34], y: 11, z: [-52, 134] });
    const WAY = [[0, -47], [0.6, -27], [0, 0], [0, 40], [-1, 72], [-6.6, 90], [-8.8, 106], [-2, 120], [9.4, 125.6], [21.6, 121], [26.6, 108], [23.4, 97], [16.4, 94]];
    const n = 150, line3 = (c) => { const P = []; for (let i = 0; i <= n; i++) { const t = (i / n) * 12, j = min(11, floor(t)), u = t - j, at = (q) => WAY[max(0, min(12, q))][c]; P.push(0.5 * (2 * at(j) + (at(j + 1) - at(j - 1)) * u + (2 * at(j - 1) - 5 * at(j) + 4 * at(j + 1) - at(j + 2)) * u * u + (3 * at(j) - at(j - 1) - 3 * at(j + 1) + at(j + 2)) * u ** 3)); } return P; };
    const X = line3(0), Q = line3(1), thick = prof([0, 0.75], [0.1, 1], [0.6, 1.15], [0.78, 1.3], [1, 0.55]);
    for (let s = 0; s < 3; s++) f.tube(X.map((x, i) => {
      const a = (s / 3) * TAU + i * 0.15, dx = X[min(n, i + 1)] - X[max(0, i - 1)], dz = Q[min(n, i + 1)] - Q[max(0, i - 1)], l = hypot(dx, dz) || 1, r = 1.5 * thick(i / n);
      return [x + (dz / l) * cos(a) * r, sin(a) * r, Q[i] - (dx / l) * cos(a) * r];
    }), (t) => 1.75 * thick(t), (t, q, x, y, z, side) => bark(s * 3 + side * 0.05 + y, z + x, s === 1 ? 0.86 : 1.04), { curve: false });
    // Ends of root, left where they were.
    for (const [x, y, z, a, b, c] of [[-1, 1, 62, -6, 3, 68], [1, -1, 48, 6, -2, 53], [-6, 0, 96, -12.6, 1, 101], [-3, 0, 118, -8, -1, 126], [16, 0, 124, 20, 1.6, 131], [26, 0, 112, 31, 0, 115]]) f.tube([[x, y, z], [lerp(x, a, 0.6), b, lerp(z, c, 0.3)], [a, b, c], [a * 1.06, b, c + 2.4]], [1.5, 0.4], (t, q, X1, Y, Z1, side) => (side > 0 ? ROOT.edge : ROOT.hi));
    f.tube([[0, 0, -42], [3.4, 1, -44.4], [6, 1.4, -44.6]], [1.6, 0.5], ROOT.hi);
    f.tube([[0, 0, -42], [-3, -1, -45.2], [-4.6, -1.6, -46]], [1.6, 0.5], ROOT.edge);
    f.lathe(-9, 13, 3.1, wraps.wind(GREEN.hi, GREEN.lo, 2.7, 0.26));
    for (const z of [-9.4, 13.4]) ring(f, z, 2.9, Z.hi, { w: 1.2 });
    for (const [x, y, z, r] of [[-7.4, 1.6, 90, 2.8], [-9.2, -1, 105, 2.6], [1, 1, 123, 3], [12, -1.4, 127, 2.6], [0.4, 2, 70, 2.2]]) tuft(f, x, y, z, r, 0.9);
    toadstool(f, [-4, -1, 117], [-0.6, -0.3, 1], 6, 2.8, { glow: true, flat: 0.9 });
    toadstool(f, [-8, 1, 98], [-1, 0.5, 0.5], 5, 2.2, { glow: true, flat: 0.9 });
    // The lantern, hung from the top of the bend.
    const LX = 8.6, hookZ = 122;
    f.tube([[LX, 0, hookZ], [LX - 1.8, 0, hookZ - 3], [LX, 0, hookZ - 5], [LX + 1.6, 0, hookZ - 3.2]], 0.85, met(Z.edge));
    f.lathe(111, 118.4, prof([111, 8.2], [112, 7.8], [114.6, 4.4], [116.6, 2.6], [118.4, 1.6]), (z, a) => met(z < 111.9 ? Z.edge : wrapT(a * 1.273, 1) < 0.14 ? Z.lo : z > 116.8 ? Z.edge : Z.hi), { cx: LX });
    f.lathe(91.6, 95, prof([91.6, 5.6], [93, 7.8], [95, 7.8]), (z) => met(z > 94.2 ? Z.edge : z < 92.4 ? Z.mid : Z.hi), { cx: LX });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + PI / 4; f.tube([[LX + cos(a) * 6.9, sin(a) * 6.9, 94], [LX + cos(a) * 6.9, sin(a) * 6.9, 112]], 0.8, met(Z.hi), { curve: false }); }
    // Panes of horn, thin, a little smoked at the top; the two at the front are let down.
    f.lathe(95, 111, 6.6, (z, a, q) => (q < 0.9 || abs(abs(a) - PI / 2) < 0.82 ? null : tone(wrapT(z + sin(a * 4), 3.4) < 0.6 ? 0x8a6a34 : 0xa8864a, 1 - ease(104, 111, z) * 0.4)), { cx: LX });
    // It is not a candle. It has eyes, and it has turned round to look.
    f.tube([[LX, 0, 94.6], [LX - 0.6, 0, 99], [LX, 0, 102.6]], [1.9, 1.5], (t) => lit(t < 0.3 ? 0x6a9ccc : 0xb8dcf4));
    f.fill(LX - 6, -5.8, 99, LX + 6, 5.8, 111, (x, y, z) => {
      const s = hypot(x - LX, y) / 5.3, h = z - 102.2;
      if (s > 1 || h > 6.6 * sqrt(1 - s * s) - 0.9 * s * s || h < -1.3 * s * s - 0.5) return null;
      return h < 0.3 - s * s ? rot(wrapT(atan2(y, x - LX) * 2.4, 1) < 0.4 ? 0.3 : 0.5) : rot(s < 0.5 ? 0.9 : s < 0.84 ? 0.6 : 0.4);
    });
    for (const s of [-1, 1]) for (const k of [-1, 1]) f.orb(LX + k * 1.05, s * 1.55, 99.4, 0.6, 0.6, 0.9, 0x0c1420);
    return f.done({ whole: true });
  },

  // The Sexton's Spade: iron, flat, square at the shoulders. It has been sharpened until it is not one.
  sextonspade() {
    const f = forge({ K: 2, x: 16, y: 9, z: [-38, 128] });
    f.blade({ path: [[0, 20], [0, 125]], curve: false, l: line([0, 9.4], [0.5, 8.6], [0.84, 7.8], [0.93, 5.6], [1, 0]), r: line([0, 9.4], [0.5, 8.6], [0.84, 7.8], [0.93, 5.6], [1, 0]), h: prof([0, 1.9], [0.6, 1.5], [1, 0.5]), bevel: 2.6, grind: 0.9 }, (p) => {
      if (p.a < 1.6) return met(p.a < 0.8 ? I.edge : I.hi);
      if (p.d < 0.5) return met(0xd2d6d4);
      if (p.d < 2.4) return met(wrapT(p.a + p.s * 0.6, 2.6) < 0.5 ? 0x6e7372 : 0x8b9190);
      if (p.d < 2.9) return met(I.dark);
      // Clay, dried on, the higher the less of it has been cleaned off.
      const n = noise(p.s, 0, p.a, 2.2, 7) * 0.5 + noise(p.s, 0, p.a, 6, 8) * 0.5;
      if (n > 0.6 + p.t * 0.4) return n > 0.72 + p.t * 0.36 ? 0x4c3a26 : 0x382a1c;
      return n < 0.13 ? met(0x3c2618) : iron(p.s, 0, p.a, 1.2);
    });
    // The fold along the shoulders where a boot goes, and the strap of the socket up the middle.
    for (const k of [-1, 1]) f.tube([[k * 2.4, 0, 20.6], [k * 9, 0, 20.6]], 2, (t, q, x, y, z) => met(z > 21.4 ? I.edge : I.hi), { curve: false, flat: 1.3 });
    for (const s of [-1, 1]) {
      f.fill(-4, s > 0 ? 0 : -4.4, 8, 4, s > 0 ? 4.4 : 0, 58, (x, y, z) => { const w = z > 24 ? lerp(3.4, 0.9, (z - 24) / 34) : 3.3, h = z > 24 ? lerp(3.3, 1.8, (z - 24) / 34) : 3.6 - (abs(x) / 3.6) ** 2; return abs(x) > w || abs(y) > h ? null : abs(x) > w - 0.7 ? met(I.hi) : iron(x, y, z, 1.35); });
      for (const z of [13, 29, 42]) f.orb(0, s * (z > 40 ? 2.5 : z > 24 ? 3.2 : 3.6), z, 1.2, 0.9, 1.2, met(I.edge));
    }
    // Moss in the corners, and a cap that has come up in one of them.
    for (const [x, y, z, r] of [[-7.4, -1.6, 24, 2.6], [-5.4, 1.8, 23.6, 2.4], [7, 1.7, 24, 2.6], [5.4, -1.8, 24.6, 2.2], [-7.6, 1.4, 28, 1.9], [7.8, -1.2, 28.4, 1.8]]) tuft(f, x, y, z, r, 0.7);
    toadstool(f, [-7, -1, 23], [-0.5, -0.5, 1], 5, 2.3, { cols: LOAF, spot: null, flat: 0.8 });
    // The handle: ash, in toad skin for as far as the hands go.
    f.lathe(-29, 10, 2.2, (z, a) => tone(sin(a * 4 + z * 0.1) > 0.5 ? 0x8a6c42 : 0x6e5432, 1));
    f.lathe(-23, 7, (z) => 2.6 + sin(((z + 23) / 30) * PI) * 0.35, (z, a) => (abs(a - 1.5 + 0.02 * z) < 0.16 ? (wrapT(z, 1.8) < 0.8 ? GILL.hi : TOAD.lo) : toad(a * 3.4, z)));
    for (const z of [-23, 7.4]) ring(f, z, 2.6, I.hi, { w: 1.2 });
    // The T of horn, to lean on.
    f.tube([[-11.4, 0, -30.6], [-6, 0, -31.6], [0, 0, -31.2], [6, 0, -31.6], [11.4, 0, -30.6]], prof([0, 1.9], [0.2, 2.5], [0.5, 2.9], [0.8, 2.5], [1, 1.9]), (t, q, x, y, z) => { const e = abs(x) / 11.4; return wrapT(x * 0.9 + sin(z) * 0.6, 3.2) < 0.4 ? 0x4c3c26 : e > 0.84 ? 0x3a2c1c : e < 0.3 ? 0xa08c60 : blend(0xa08c60, 0x6a563a, e); });
    f.lathe(-31, -25, prof([-31, 3.2], [-25, 2.7]), (z) => met(z > -26 ? I.edge : I.mid));
    return f.done({ whole: true });
  },
};

/* ------------------------------ the cap, the cloak, the locket and the wart ------------------------------ */

/** The Red Cap: one toadstool, cured. Gills still on the back of it, folded as cloth is. */
function amanitashield() {
  const f = forge({ K: 1.6, x: 31, y: [-3, 19], z: [-32, 32] });
  const edge = (a) => 28.4 + sin(a * 3 + 0.6) * 0.8 + sin(a * 7) * 0.35 - max(0, 1 - abs(wrapT(a - 2.1 + PI, TAU) - PI) / 0.09) * 4.4;
  const top = (s) => 1.4 + 14.6 * sqrt(max(0, 1 - s ** 2.3));
  // Flakes of the veil it came up in: thick, cornered, closer together at the middle.
  const flakes = [];
  for (const [n, o, r, t] of [[1, 0.04, 4, 0.3], [5, 0.34, 3.3, 0.2], [9, 0.62, 2.9, 0.6], [13, 0.86, 2.1, 0.1]]) for (let i = 0; i < n; i++) { const h = hash3(i, n, 0, 5), a = ((i + h * 0.34) / n) * TAU + t; flakes.push([cos(a) * o * 28, sin(a) * o * 28, r * (0.74 + hash3(i, n, 1, 5) * 0.5), floor(h * 3) + 5, h * 3]); }
  f.fill(-31, -3, -31, 31, 18, 31, (x, y, z) => {
    const a = atan2(z, x), R = edge(a), s = hypot(x, z) / R;
    if (s > 1) return null;
    let t = top(s), flake = 0;
    for (const [fx, fz, r, n, turn] of flakes) {
      const dx = x - fx, dz = z - fz, g = atan2(dz, dx) + turn, w = TAU / n, q = (hypot(dx, dz) * cos(wrapT(g, w) - w / 2)) / cos(w / 2) / r;
      if (q < 1) { flake = q < 0.66 ? 2 : 1; t += 1.1 + (1 - q) * 0.7; break; }
    }
    if (y > t) return null;
    const under = top(s) - 3.4;
    if (y < under) {
      // The gills: thin, a great many, a short one between every two long.
      const g = wrapT((a / TAU) * 32, 1), short = floor(wrapT((a / TAU) * 32, 32)) & 1, foot = under - 5.4 * sin(min(1, (1 - s) * 2.6) * PI * 0.5) - 0.4;
      if (s < 0.24) return y < -1.4 ? null : s > 0.2 ? GILL.hi : GILL.mid;
      if (s > 0.96 || y < max(-2, foot) || g > 0.5 || (short && s < 0.58)) return null;
      return y < max(-2, foot) + 0.8 ? GILL.hi : GILL.mid;
    }
    if (s > 0.965) return y < 1.6 ? SPOT.mid : CAP.edge;
    if (y < t - 1.4) return y < under + 0.9 ? GILL.lo : CAP.lo;
    if (flake) return flake > 1 ? (noise(x, z, 0, 1.4, 6) > 0.5 ? SPOT.hi : 0xd4c8a6) : SPOT.lo;
    // Lacquer-red, ridged at the margin, a scratch or two across it.
    if (abs(z * 0.9 + x * 0.44 - 5) < 0.4 && x > 2 && x < 17) return 0xb06a4a;
    if (s > 0.84 && wrapT((a / TAU) * 64, 1) < 0.3) return CAP.mid;
    return tone(s > 0.84 ? CAP.hi : noise(x, 0, z, 4.6, 7) > 0.62 ? CAP.hi : CAP.mid, step(1.24 - s * 0.26));
  });
  return f.done({ whole: true });
}

/** The Reeve's Moss: it was a cloak of brown wool once, and is still, on the one side. */
function boletecape() {
  const f = forge({ K: 1.7, x: 28, y: [-72, 12], z: [-21, 14] });
  const L = 60, len = (x) => 54 + sin(x * 0.5) * 1.6 - hash3(floor((x + 40) / 3.4), 3, 0, 21) * 2.6;
  const o = { top: 14, bot: 20.5, length: L, folds: 0.5, deep: 1.5, curve: 3.6, thick: 1.25 };
  drape(f, {
    ...o, len,
    paint: (p) => {
      if (p.inner) return p.edge < 1.4 ? GREEN.mid : wool(p.x, p.t, 0.94);
      // Deep in the folds and thin at the sides, where the wool shows.
      const n = noise(p.x, p.d, 0, 1.15, 5) * 0.62 + noise(p.x, p.d, 0, 4.4, 6) * 0.38, bald = noise(p.x, p.d, 2, 5, 12) + (p.edge < 3 ? 0.2 : 0);
      if (p.edge < 1) return TWEED.hi;
      if (bald > 1) return tweed(p.x, p.d, 0.9);
      return tone(n > 0.78 ? MOSS.tip : n > 0.5 ? MOSS.hi : n > 0.26 ? MOSS.mid : MOSS.lo, step(1.08 - p.t * 0.2 + p.fold * 0.16));
    },
  });
  /** Where the cloth hangs at (x, d down), as drape has it. */
  const back = (x, d) => { const t = d / L, u = x / (o.top + (o.bot - o.top) * t ** 0.8); return -2.6 - (1 - u * u) * o.curve - sin(x * o.folds + sin(t * 3 + 0.6) * 0.7) * o.deep * (0.24 + t * 0.9); };
  // Cushions of it, standing off the cloth, fewer as it goes down.
  for (let i = 0; i < 74; i++) { const d = 3 + (i / 74) ** 1.2 * 47, w = o.top + (o.bot - o.top) * (d / L) ** 0.8 - 2, x = (hash3(i, 1, 0, 9) * 2 - 1) * w, r = 1.9 + hash3(i, 2, 0, 9) * 1.9; f.orb(x, -d, back(x, d) - 1.2, r, r, r * 0.66, (dx, dy, dz, X, Y, Q) => (hypot(dx, dy, dz) > 0.74 && noise(X, Y, Q, 0.9, 5) < 0.36 ? null : dy > 0.2 && noise(X, Y, Q, 1, 3) > 0.5 ? MOSS.tip : mossy(X, Y, Q))); }
  // Fern all along the hem.
  for (let i = 0; i < 12; i++) { const x = -18.4 + i * 3.35, h = hash3(i, 4, 0, 6), d = len(x) - 7, z = back(x, d) - 1.5, lean = (i - 5.5) * 0.36 + (h - 0.5) * 3; frond(f, [[x, -d, z], [x + lean * 0.3, -d - 6, z - 1.6], [x + lean, -d - 12 - h * 3, z - 1]], 3.3, 7, [1, 0, 0], { r: 0.6, k: 0.88 + h * 0.24 }); }
  // Small blue caps along the shoulders: it is evening.
  for (const [x, d, l, r] of [[-11.6, 3, 5, 2.5], [-8.6, 6.6, 3.8, 1.8], [-13, 9, 3.4, 1.7], [-4.2, 3.6, 3.4, 1.6], [3, 5, 4, 1.9], [8.4, 3, 5.2, 2.6], [12, 6.4, 4, 2], [10.2, 11, 3.2, 1.6]]) toadstool(f, [x, -d, back(x, d)], [x * 0.03, 0.8, -1], l + 1, r, { glow: true, flat: 0.9, n: 9 });
  // The collar: a roll of moss, and the two acorns that hold it, on a cord.
  for (let i = 0; i < 21; i++) { const u = i / 10 - 1, h = hash3(i, 5, 0, 3); tuft(f, u * 14.6, 0.6 + h, 3.4 - (1 - u * u) * 9.6, 3.3 + h * 0.9, 0.9); }
  const bronze = { M: met, cup: [Z.lo, Z.mid], nut: [Z.mid, Z.hi, Z.edge] };
  for (const k of [-1, 1]) { acorn(f, [k * 12.4, 1.6, 6.4], [-k * 0.34, -1, 0.34], 2.9, bronze); f.tube([[k * 12.6, 2.6, 6], [k * 14.6, 4.4, 5], [k * 17, 4, 4.4], [k * 16.4, 1, 4.6]], [0.9, 1.5], (t) => met(t > 0.5 ? Z.edge : Z.hi), { flat: 0.8 }); }
  f.tube([[-11.4, 0.6, 7.6], [-6, -3.4, 9.4], [0, -4.8, 9.8], [6, -3.4, 9.4], [11.4, 0.6, 7.6]], 1.1, (t) => (wrapT(t * 15, 1) < 0.3 ? GREEN.lo : GREEN.edge));
  return f.done();
}

/** The Locket: his heart, in red enamel. It opens, and has been left open a little. */
const amanitaneck = (worn) => necklace(worn, (f) => {
  /** How far inside a heart (u, v) is: 1 at the middle, 0 at the rim. */
  const heart = (u, v) => { const a = abs(u), y = v - 0.1, r = hypot(a - 0.42, y - 0.3) - 0.5, s = (a + (y + 0.98) * -0.78) * 0.79 + (a < 0.42 || y < 0.3 ? 0 : 9); return -min(r, max(s, y - 0.3, a - 0.98)); };
  const S = 11.4, at = -4;
  // The back leaf: gold, and inside it a mushroom that has done its best.
  f.fill(-13, -18, -3, 15, 10, 2, (x, y, z) => {
    const d = heart((x - 1) / S, (y - at) / S);
    if (d < 0 || z < -2.4 || z > (d < 0.09 ? 1.7 : 0.3)) return null;
    if (d < 0.09) return met(z > 1 ? Z.edge : Z.hi);
    if (z < -0.6) return met(Z.mid);
    const u = x - 6.4, v = y + 2.6;
    if (hypot(u, v * 1.3) < 4 && v > -0.6) return hypot(u + 1, v - 1.6) < 0.8 || hypot(u - 1.9, v - 0.9) < 0.7 ? SPOT.hi : LOAF.hi;
    if (abs(u) < 2 && v < 0 && v > -5) return abs(abs(u) - 0.9) < 0.4 && abs(v + 1.7) < 0.5 ? 0x2a1a10 : abs(u) < 1 && abs(v + 3.3) < 0.35 ? 0x7a2a20 : SPOT.hi;
    return v < -5 ? GREEN.mid : 0x7a8a94;
  });
  // The lid, on its hinge at the left: enamel, domed, seven white flakes.
  const open = 0.62, hx = -10.4, c = cos(open), s = sin(open);
  f.fill(-15, -18, -2, 14, 10, 16, (X, y, Z1) => {
    const x = (X - hx) * c + (Z1 - 1.6) * s, z = -(X - hx) * s + (Z1 - 1.6) * c, u = (x + hx + 0.4) / S, v = (y - at) / S, d = heart(u, v);
    if (d < 0 || z < 0 || z > 1.4 + min(1, d * 2.6) * 2.4 || (d > 0.12 && z < 0.8)) return null;
    if (d < 0.085) return met(Z.edge);
    if (z < 1.6) {
      // Inside the lid, him: brown hair, collar, and that is about as much as you could say.
      const q = u + 0.02, w = v - 0.1;
      if (d < 0.14) return met(Z.hi);
      if (hypot(q, w) < 0.3) return w > 0.12 || abs(q) > 0.24 ? LOAF.lo : abs(abs(q) - 0.11) < 0.04 && abs(w + 0.02) < 0.05 ? 0x1c120c : 0xa87c5c;
      return w < -0.28 ? GREEN.mid : 0x8a7a58;
    }
    for (const [a, b, r] of [[-0.44, 0.4, 0.15], [0.36, 0.5, 0.12], [0.02, 0.1, 0.14], [0.56, 0.1, 0.1], [-0.3, -0.1, 0.1], [0.16, -0.36, 0.11], [-0.66, 0.1, 0.09]]) { const q = hypot(u - a, v - b) / r; if (q < 1) return q < 0.7 ? SPOT.hi : SPOT.mid; }
    return d < 0.15 ? CAP.lo : v > 0.34 && u < -0.1 && d > 0.2 && d < 0.3 ? 0xe89a80 : d > 0.3 ? 0xa82a1e : 0x8a2018;
  });
  for (const y of [0, -5]) f.tube([[hx - 0.2, y - 1.6, 1], [hx - 0.2, y + 1.6, 1]], 1.5, met(Z.edge), { curve: false });
  // The bow it is hung by.
  f.orb(0, 10.6, 0.6, 2, 2, 1.9, (dx, dy, dz, x, y) => (abs(wrapT(x, 1.4) - 0.7) < 0.2 ? LACE.mid : LACE.hi));
  for (const k of [-1, 1]) {
    f.tube([[k * 1.2, 10.8, 0.6], [k * 5, 14.2, 0.4], [k * 8, 12.6, 0.6], [k * 5.4, 9.6, 1], [k * 1.2, 10.4, 0.8]], prof([0, 0.9], [0.5, 1.7], [1, 0.9]), (t, q, x, y, z, side) => (side > 0 ? LACE.hi : LACE.mid), { flat: 1 });
    f.tube([[k * 1, 9.8, 1], [k * 3.4, 6.4, 1.6], [k * 6.4, 5, 1.4]], [1, 1.5], (t, q, x, y, z, side) => (t > 0.94 ? LACE.lo : side > 0 ? LACE.hi : LACE.mid));
  }
}, { top: 12, r: 1.5, link: (t, q, x, y, z) => { const a = atan2(y - 12, hypot(x, z)); return abs(a) < 0.3 ? LACE.hi : wrapT(t * 90, 1) < 0.2 ? LACE.lo : LACE.mid; } });

/** The Wart Ring: brown bronze, four toes, and what they are holding on to. It is always a little damp. */
const puffgutring = () => finger((a, r, z) => {
  const u = abs(a), e = abs(z);
  if (r < 13.2) return met(Z.lo);
  if (e > 3.3) return met(r > 15.4 ? Z.edge : Z.mid);
  const n = hypot(wrapT(a * 15, 3) - 1.5, wrapT(z + (floor((a * 15) / 3) & 1) * 1.3, 2.6) - 1.3);
  return met(u > 0.5 && n < 0.7 ? Z.edge : u > 0.5 && n < 1 ? Z.hi : noise(a * 15, z, 0, 2, 4) > 0.6 ? 0x6a4a20 : Z.base);
}, (f) => {
  f.lathe(-5, 5, 6.4, (z, a, q) => met(q > 0.84 ? Z.edge : Z.mid), { cx: 0, cy: 16 });
  // The stone: round, green, covered in bumps.
  const C = [0, 23.4, 0], R = 8.4, WARTS = [];
  for (let i = 0; i < 34; i++) { const y = 1 - (i + 0.5) / 17, w = sqrt(1 - y * y), g = i * 2.4; WARTS.push([cos(g) * w, y, sin(g) * w, 0.16 + hash3(i, 0, 0, 2) * 0.14]); }
  f.fill(-11, 12, -11, 11, 35, 11, (x, y, z) => {
    const d = [(x - C[0]) / R, (y - C[1]) / R, z / R], l = hypot(...d), e = d.map((v) => v / (l || 1));
    let out = 1, tip = 0;
    for (const [a, b, c, r] of WARTS) { const q = hypot(e[0] - a, e[1] - b, e[2] - c) / r; if (q < 1) { out = 1 + sqrt(1 - q * q) * r * 0.62; tip = q < 0.45 ? 2 : 1; break; } }
    if (l > out) return null;
    if (hypot(e[0] + 0.45, e[1] - 0.5, e[2] - 0.72) < 0.2) return 0xe6f4d8;
    return tip > 1 ? 0xa8b85a : tip ? 0x6e8a34 : e[1] < -0.4 ? 0x1e3212 : noise(x, y, z, 1.8, 3) > 0.6 ? 0x46682a : 0x35541f;
  });
  for (const [k, s] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const P = [[k * 5, 15.6, s * 2.6], [k * 9.6, 19.6, s * 3.8], [k * 9, 25, s * 4], [k * 6.2, 28.6, s * 3.4]];
    f.tube(P, [1.7, 1], (t) => met(t > 0.8 ? Z.edge : t < 0.1 ? Z.lo : Z.hi));
    f.orb(...P[3], 1.7, 1.5, 1.5, met(Z.edge));
  }
  f.orb(4.6, 15.4, 6.4, 1, 1.5, 1, 0xcfe8f0);
}, { half: (a) => 4 + max(0, 1 - abs(a) / 0.8) * 1.4, r1: (a, z) => 16.3 - (z / 4.4) ** 2 * 0.9, K: 2.1, high: 38 });

/* ------------------------------ what goes to the forge ------------------------------ */

/** A sheet bent along `way`, [y, z] points: paint(u across, v along it, out) with `out` from -1 beneath to 1 on top. */
function bent(f, way, half, thick, paint) {
  const n = 110, P = [];
  for (let i = 0; i <= n; i++) { const t = (i / n) * (way.length - 1), j = min(way.length - 2, floor(t)), u = t - j, at = (q) => way[max(0, min(way.length - 1, q))], h = (c) => 0.5 * (2 * at(j)[c] + (at(j + 1)[c] - at(j - 1)[c]) * u + (2 * at(j - 1)[c] - 5 * at(j)[c] + 4 * at(j + 1)[c] - at(j + 2)[c]) * u * u + (3 * at(j)[c] - at(j - 1)[c] - 3 * at(j + 1)[c] + at(j + 2)[c]) * u ** 3); P.push([h(0), h(1)]); }
  const len = [0];
  for (let i = 1; i <= n; i++) len.push(len[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const ys = P.map((p) => p[0]), zs = P.map((p) => p[1]);
  f.fill(-half - 1, min(...ys) - thick - 1, min(...zs) - thick - 1, half + 1, max(...ys) + thick + 1, max(...zs) + thick + 1, (x, y, z) => {
    let best = 99, k = 0;
    for (let i = 0; i <= n; i++) { const d = hypot(y - P[i][0], z - P[i][1]); if (d < best) { best = d; k = i; } }
    if (best > thick || ((k === 0 || k === n) && best > thick * 0.7)) return null;
    const a = P[max(0, k - 1)], b = P[min(n, k + 1)], side = (y - P[k][0]) * (b[1] - a[1]) - (z - P[k][1]) * (b[0] - a[0]) < 0 ? 1 : -1;
    return paint(x, len[k], (side * best) / thick, len[n]);
  });
}

/** A strip of it, rolled over at the one end to show the soft side. */
function capleather() {
  const f = forge({ K: 2, x: 17, y: 17, z: [-1, 46] });
  bent(f, [[-6, 1.8], [-9, 10], [-7, 21], [0, 31], [8, 36.4], [12, 31], [8.6, 26], [4.6, 28.4]], 13, 2.1, (x, v, o, L) => {
    const w = 11.4 + sin(v * 0.36) * 0.8 + sin(v * 0.13 + 2) * 1.2, e = min(w - abs(x), v - hash3(floor((x + 20) / 2.6), 1, 0, 3) * 3.4, L - v);
    if (e < 0) return null;
    // Red skin above, a line of cream where it was cut, felt beneath.
    if (o < 0.24) return e < 0.9 || o > -0.1 ? GILL.edge : wrapT(x + sin(v * 0.2), 1.9) < 0.7 ? GILL.lo : GILL.mid;
    for (const [a, b, r] of [[-5, 9, 2.7], [5.6, 14, 3.2], [-2.6, 21, 3], [8, 27, 2.3], [-7.4, 31, 2.6], [1.6, 35, 3], [-3.6, 44, 2.6], [6.4, 46, 2.5], [1, 4.6, 1.8]]) { const q = (hypot(x - a, v - b) / r) * (1 + 0.12 * sin(atan2(v - b, x - a) * 5)); if (q < 1) return q < 0.72 ? SPOT.hi : SPOT.mid; }
    if (o > 0.72 && noise(x, v, 0, 1, 7) > 0.97) return CAP.edge;
    return e < 1.1 ? CAP.lo : noise(x, v, 0, 3.4, 5) > 0.6 ? CAP.hi : CAP.mid;
  });
  // The flakes stand up off the skin of it.
  return f.done({ whole: true });
}

/** A fold of the throat: pleats, drawn together at the one side, and they still have some say left in them. */
function bellowskin() {
  const f = forge({ K: 2, x: 31, y: 12, z: [-1, 44] });
  const N = 9, WIDE = 1.16, CZ = 5;
  f.fill(-30, -11, 0, 30, 11, 43, (x, y, z) => {
    const r = hypot(x, z - CZ), a = atan2(x, z - CZ), t = (a / WIDE + 1) / 2;
    if (t < 0 || t > 1 || r < 3.4) return null;
    // It is fullest two thirds of the way out, and draws in again at the lip.
    const v = (r - 3.4) / (31.4 + sin(t * 23) * 0.7), u = abs(wrapT(t * N, 1) - 0.5) * 2, amp = 7.4 * sin(min(1, v * 1.12) * PI * 0.72) + 0.6;
    if (v > 1) return null;
    const c = (u * 2 - 1) * amp, th = 1.5 + (1 - v) * 0.7, slope = 1 / sqrt(1 + ((4 * amp * N) / (2 * WIDE * max(r, 4))) ** 2), q = (y - c) * slope;
    if (abs(q) > th && !(abs(y) > amp - 1 && abs(y - sin(c) * 0) < amp + 0.9 && abs(q) < th * 1.3)) return null;
    if (v > 0.94) return TOAD.edge;
    // Toad along the ridges; down in the folds, bare and pale.
    const ridge = y > 0 ? u : 1 - u;
    if (ridge < 0.5) return noise(r, t * 40, 0, 2.6, 3) > 0.7 ? 0x8a7c4c : 0x9a8c5c;
    if (ridge < 0.64) return TOAD.lo;
    return toad(t * 70, r, 1.06);
  });
  // Where it was cut from him, tied round with gut; and a little of what it has left in it.
  f.lathe(1.4, 8.4, prof([1.4, 5.8], [3, 4], [6, 4.4], [8.4, 5.4]), (z, a) => (z > 2.8 && z < 5.4 ? (wrapT(z + a * 0.2, 1.1) < 0.4 ? GILL.lo : GILL.edge) : toad(a * 4, z, 0.9)), { flat: 0.9 });
  for (const [x, y, z, r] of [[9, -4, 2.6, 2.6], [13, -2, 1.9, 1.9], [11, 2, 2, 2], [-10, -3, 2, 2]]) f.orb(x, y, z, r, r, r, (dx, dy, dz) => (dz > 0.2 ? 0xa89a6c : 0x857850));
  return f.done();
}

const creamUnder = (x, y) => (y % 7 === 0 ? CREAM.lo : CREAM.mid);
const woolUnder = (x, y) => (x % 4 === 0 ? TWEED.lo : TWEED.mid);
const swing = (b, t) => ({ b: [0, 0, b], t: [0, 0, t], col: 0xc8b88a, hot: 0xfff6e4 });
export const spore = {
  regalia: { boleteset: suit },
  under: { boleteset: { helm: () => TWEED.hi, body: creamUnder, arm: (x, y) => (y < 7 ? GREEN.mid : creamUnder(x, y)), legs: woolUnder, boots: () => HIDE.mid, open: true } },
  cover: { boleteset: { skin: creamUnder, belt: (x, y, z, b) => (b ? Z.hi : GREEN.mid) } },
  weapons,
  offhand: { amanitadual: 'amanitabride' },
  shields: { amanitashield },
  capes: { boletecape },
  necks: { amanitaneck },
  rings: { puffgutring },
  materials: { capleather, bellowskin },
  trails: {
    puffgutsword: swing(0.34, 1.28), amanitadual: swing(0.3, 1), boletemaul: swing(1.02, 1.76), sextonspade: swing(0.5, 1.84),
  },
};
