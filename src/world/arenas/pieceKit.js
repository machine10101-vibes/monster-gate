import { hash3, mix, shade } from '../../engine/voxel.js';
import { SKIN, pieces } from '../joinery.js';
import { go } from '../cutKit.js';
import { TAU, trio } from '../castleParts.js';

/** What the set pieces of the five coliseums share: their Joiners, a carved figure's gear, leaves, moss, snow and rubble. */

export { TAU, trio, pieces };
export const GILT = 0xe0ac3c;
export const STEEL = 0xc4ccd6;
export const DARK_IRON = 0x4a4d57;
export const OAK = 0x7a5130;
export const MOSS = [0x5f8f3a, 0x4e7d33, 0x74a446, 0x86b552];
export const polar = (a, r, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];

/** Points along the pull of `b` between a and c. */
export const bent = (a, b, c, n = 10) => Array.from({ length: n + 1 }, (_, k) => {
  const t = k / n;
  return [0, 1, 2].map((i) => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i]);
});

/** Bits of stone lying round the foot of something, inside radius `r` or a box [hw, hd]. */
export function rubble(K, ground, n, tones, { size = 0.13, seed = 1, stuff = SKIN.STONE } = {}) {
  for (let k = 0; k < n; k++) {
    const [h, q] = [(i) => hash3(k, i, seed, 851), size * (0.6 + hash3(k, 9, seed, 851) * 0.9)];
    const a = h(1) * TAU;
    const p = Array.isArray(ground) ? (h(2) > 0.35 ? [(h(1) * 2 - 1) * (ground[0] - q), (h(3) > 0.5 ? 1 : -1) * (ground[1] - q * 0.7)] : [(h(3) > 0.5 ? 1 : -1) * (ground[0] - q), (h(1) * 2 - 1) * (ground[1] - q)]) : [Math.cos(a) * (ground - q - h(2) * 0.2), Math.sin(a) * (ground - q - h(2) * 0.2)];
    K.chunk([p[0], q * 0.45, p[1]], [q, q * 0.75, q * 0.85], tones[k % tones.length], { n: 7, seed: k + seed, turn: h(4) * 6, stuff });
  }
}

/** Sprigs of leaves hanging from `p` down a face looking along `out`: a stem, its leaves turning in a spiral, now and then a flower. */
export function creeper(K, p, out, len, { seed = 1, tones = [0x2f7a3a, 0x3f9146, 0x56a84c, 0x7cc456], flower = null, size = 0.13 } = {}) {
  const n = Math.max(3, Math.round(len / 0.24));
  const s = [-out[2], 0, out[0]];
  const way = Array.from({ length: n + 1 }, (_, k) => go(go([p[0], p[1] - (len * k) / n, p[2]], s, Math.sin(k * 1.1 + seed) * 0.07), out, 0.03 + Math.sin(k * 0.8 + seed) * 0.015));
  K.line(way, 0.014, 0x4c6a34, { sides: 3, stuff: SKIN.LEAF });
  for (let k = 1; k <= n; k++) for (const d of [-1, 1]) {
    if (hash3(k, d, seed, 852) < 0.16) continue;
    const l = size * (0.8 + hash3(k, d, seed, 853) * 0.6) * (1 - (k / n) * 0.35);
    const c = tones[Math.floor(hash3(k, d, seed, 854) * tones.length)];
    const [a, b] = [go(go(way[k], s, d * l * 0.9), out, l * 0.42), 0];
    const tip = go(go([a[0], a[1] - l * 0.75, a[2]], s, d * l * 0.35), out, b);
    K.of(SKIN.LEAF).poly([way[k], go(a, [0, 1, 0], -l * 0.05), tip, go(go([way[k][0], way[k][1] - l * 0.72, way[k][2]], s, d * l * 0.18), out, l * 0.18)], [out[0] * 0.7 + s[0] * d * 0.2, 0.66, out[2] * 0.7 + s[2] * d * 0.2], c, [0.8, 1.02, 1.1, 0.95]);
    if (flower != null && hash3(k, d, seed, 855) > 0.84) K.bloom(a[0], a[1], a[2], { petals: 5, len: 0.07, w: [0.03, 0.045, 0.015], color: flower, heart: 0xffe08a, up: 0.5, yaw: k });
  }
  K.of();
}

/** A cushion of moss over a ledge: `at` its middle, `r` its half widths, thick in the middle and gone at its hem. */
export const cushion = (K, at, r, h, seed = 1, tones = MOSS) => K.mound(at[0], at[2], r, h, tones, { seed, y: at[1], rings: 3, sides: 9 });

/** A toadstool with its cap spotted. */
export function toadstool(K, at, h, r, { cap = 0xd8503a, spot = 0xf8ecd8, stem = 0xf0e8d4, seed = 1 } = {}) {
  K.turn(at, 'y', [[h * 0.16, 0], [h * 0.11, h * 0.5, stem], [h * 0.12, h, stem]], { sides: 6, stuff: SKIN.BONE });
  const o = go(at, [0, 1, 0], h * 0.86);
  K.turn(o, 'y', [[r * 0.2, 0.01], [r * 0.96, -r * 0.06, shade(stem, 0.86)], [r, r * 0.08, cap], [r * 0.78, r * 0.42, cap], [r * 0.38, r * 0.62, cap], [0, r * 0.66, cap]], { sides: 9, stuff: SKIN.LEATHER });
  for (let k = 0; k < 5; k++) {
    const a = k * 1.9 + seed;
    const q = r * (0.3 + (k % 2) * 0.36);
    K.orb([o[0] + Math.cos(a) * q, o[1] + r * (0.6 - (q / r) ** 2 * 0.42), o[2] + Math.sin(a) * q], [r * 0.12, r * 0.05, r * 0.12], spot, { rows: 3, sides: 5, stuff: SKIN.BONE });
  }
}

/** A spear from its butt to its point: `kind` 'leaf', 'axe' (two-bitted) or 'fork'. */
export function polearm(K, a, b, { kind = 'leaf', wood = OAK, blade = STEEL, tie = null, r = 0.03, size = 0.42 } = {}) {
  K.rod(a, b, r, wood, { sides: 7, stuff: SKIN.WOOD });
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(...d);
  const pitch = Math.acos(Math.min(1, d[1] / l));
  K.in(b, { yaw: Math.atan2(d[0], d[2]), pitch }, () => {
    K.turn([0, -0.12, 0], 'y', [[r * 1.1, 0], [r * 1.5, 0.02, DARK_IRON], [r * 1.35, 0.13, DARK_IRON], [r * 0.6, 0.16, DARK_IRON]], { sides: 7, stuff: SKIN.IRON });
    const both = (pts, tone = 1) => { for (const z of [-1, 1]) for (const x of [-1, 1]) { K.next(); K.of(SKIN.IRON, [0, 1, 0]).face(pts.map(([u, y, t]) => [u * x, y, t * z]), [x * 0.3, 0, z], shade(blade, tone * (x > 0 ? 1.08 : 0.9)), { rims: pts.map((p, k) => (p[2] === 0 && pts[(k + 1) % pts.length][2] === 0 ? 1 : 0)) }); } K.of(); };
    if (kind === 'axe') {
      const w = size * 0.72;
      both([[0.0, -0.1, 0.04], [w * 0.55, -0.12, 0.02], [w * 0.55, 0.12, 0.02], [0.0, 0.1, 0.04]], 0.86);
      both([[w * 0.55, -0.12, 0.02], [w, -0.27, 0], [w * 1.1, 0, 0], [w * 0.55, 0, 0.022]]);
      both([[w * 0.55, 0, 0.022], [w * 1.1, 0, 0], [w, 0.27, 0], [w * 0.55, 0.12, 0.02]], 1.05);
    } else {
      both([[0, 0, 0.022], [size * 0.2, size * 0.3, 0], [0, size, 0]]);
      both([[0, 0, 0.022], [size * 0.07, 0, 0], [size * 0.2, size * 0.3, 0]], 0.9);
    }
  });
  if (tie != null) {
    const p = go(a, d, 1 - 0.34 / l);
    K.turn(p, d.map((v) => v / l), [[r * 1.1, 0], [r * 1.8, 0.02, tie], [r * 1.7, 0.09, tie], [r * 1.1, 0.11, tie]], { sides: 7, stuff: SKIN.CLOTH });
    K.cloth(2, 3, (i, j) => [p[0] + (i - 1) * 0.045 + j * 0.02, p[1] - j * 0.09, p[2] + r * 1.7 + Math.sin(j * 1.7 + i) * 0.02], tie, { out: [0, 0, 1] });
  }
}

/** Leaves of a capital: a ring of `n` acanthus leaves from (r, y) curling out at `h`. */
export function acanthus(K, n, r, y, h, color, { spin = 0, wide = 0.9, curl = 0.2, lean = 0.1 } = {}) {
  for (let k = 0; k < n; k++) {
    const a = ((k + spin) / n) * TAU;
    const w = ((TAU * r) / n) * wide;
    const [o, s] = [[Math.cos(a), 0, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)]];
    const rows = [[0, 0, 0.8], [lean * 0.35, 0.4, 1], [lean, 0.78, 0.82], [lean + curl, 1, 0.5], [lean + curl * 1.15, 0.86, 0.2]];
    K.next();
    K.cloth(4, 4, (i, j) => {
      const [d, t, q] = rows[j];
      const u = i / 2 - 1;
      return go(go([0, y + h * t - Math.abs(u) * h * 0.05 * j, 0], o, r + d - Math.abs(u) * 0.03 * (1 + j * 0.4) + (i % 2 ? -0.012 : 0)), s, u * w * 0.5 * q);
    }, (i, j) => shade(color, (i === 1 || i === 2 ? 1.04 : 0.92) * (0.9 + j * 0.05)), { stuff: SKIN.STONE, thin: 0.03, out: o, back: 0.8 });
  }
}

/** Ice or crystal: a leaning prism of six faces, deep at its root and pale at its point, with a facet or two of rime. */
export function icicle(K, at, dir, len, r, { deep = 0x5eacd8, pale = 0xd8f2ff, turn = 0, sides = 6, stuff = SKIN.ICE } = {}) {
  const l = Math.hypot(...dir);
  const f = dir.map((v) => v / l);
  const s0 = Math.abs(f[1]) > 0.96 ? [1, 0, 0] : [f[2] / Math.hypot(f[0], f[2]), 0, -f[0] / Math.hypot(f[0], f[2])];
  const u = s0;
  const v = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
  const P = (k, t, q) => { const a = (k / sides) * TAU + turn; return go(go(go(at, f, len * t), u, Math.cos(a) * r * q), v, Math.sin(a) * r * q); };
  const tip = go(at, f, len);
  K.of(stuff);
  for (let k = 0; k < sides; k++) {
    // The faces end at different heights, so the point is cut on the slant.
    const [h0, h1] = [0.66 + hash3(k % sides, turn * 10, sides, 861) * 0.14, 0.66 + hash3((k + 1) % sides, turn * 10, sides, 861) * 0.14];
    const a = ((k + 0.5) / sides) * TAU + turn;
    const out = go(go([0, 0, 0], u, Math.cos(a)), v, Math.sin(a));
    const lit = [0.12, 0.42, 0.7, 0.55, 0.3, 0.05][k % 6];
    K.next();
    const mid = (q) => 0.36;
    K.face([P(k, 0, 1), P(k + 1, 0, 1), P(k + 1, mid(1), 0.97), P(k, mid(0), 0.97)], out, mix(deep, pale, lit * 0.6), { rims: [0, 1, 0, 1], tones: [0.7, 0.7, 1, 1] });
    K.face([P(k, 0.36, 0.97), P(k + 1, 0.36, 0.97), P(k + 1, h1, 0.88), P(k, h0, 0.88)], out, mix(deep, pale, lit * 0.6 + 0.18), { rims: [0, 1, 1, 1] });
    K.face([P(k, h0, 0.88), P(k + 1, h1, 0.88), tip], go(out, f, 0.7), mix(deep, pale, lit * 0.5 + 0.5), { rims: [1, 1, 1] });
  }
  K.of();
}

/**
 * A skin over a closed grid: `at(i, j)` for i round (0..nu, turning) and j along (0..nv), lit round. `skip(i, j)` leaves a
 * cell open, `color(i, j)` tones it. Trunks, roots and stones that are no true round are drawn with it.
 */
export function wrap(K, nu, nv, at, color, { stuff = SKIN.BARK, skip = null, sharp = false } = {}) {
  const P = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) P.push(at(i, j));
  const id = (i, j) => P[j * nu + ((i % nu) + nu) % nu];
  const norm = (i, j) => {
    const [a, b, c, d] = [id(i + 1, j), id(i - 1, j), id(i, Math.min(nv, j + 1)), id(i, Math.max(0, j - 1))];
    const [u, v] = [a.map((q, k) => q - b[k]), c.map((q, k) => q - d[k])];
    const n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]];
    const l = Math.hypot(...n) || 1;
    return n.map((q) => q / l);
  };
  // Which way is out: away from the middle of its ring.
  const mid = [0, 1, 2].map((k) => { let s = 0; for (let i = 0; i < nu; i++) s += id(i, 0)[k] / nu; return s; });
  const t = norm(0, 0);
  const e = id(0, 0);
  const f = t[0] * (e[0] - mid[0]) + t[1] * (e[1] - mid[1]) + t[2] * (e[2] - mid[2]) < 0 ? -1 : 1;
  const N = (i, j) => norm(i, j).map((q) => q * f);
  K.next();
  K.of(stuff, [0, 1, 0]);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    if (skip?.(i, j)) continue;
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    const n = q.map((c) => N(...c));
    const o = [0, 1, 2].map((k) => n[0][k] + n[1][k] + n[2][k] + n[3][k]);
    K.face(q.map((c) => id(...c)), o, color(i, j), sharp ? {} : { norms: n });
  }
  K.of();
}

/** How high the thing drawn so far stands at (x, z), from its own faces; null beside it. */
export function landing(K) {
  const [p, f] = [K.p.slice(), K.i.slice()];
  return (x, z) => {
    let top = null;
    for (let k = 0; k < f.length; k += 3) {
      const [a, b, c] = [f[k] * 3, f[k + 1] * 3, f[k + 2] * 3];
      const d = (p[b + 2] - p[c + 2]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 2] - p[c + 2]);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((p[b + 2] - p[c + 2]) * (x - p[c]) + (p[c] - p[b]) * (z - p[c + 2])) / d;
      const v = ((p[c + 2] - p[a + 2]) * (x - p[c]) + (p[a] - p[c]) * (z - p[c + 2])) / d;
      if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const y = u * p[a + 1] + v * p[b + 1] + (1 - u - v) * p[c + 1];
      if (top == null || y > top) top = y;
    }
    return top;
  };
}

/** Moss lying on whatever is under it: a blanket about (x, z), `r` half across, that follows the faces `land` finds. */
export function blanket(K, land, x, z, r, { seed = 1, tones = MOSS, thick = 0.05, rings = 4, sides = 12, stuff = SKIN.LEAF } = {}) {
  const at = (k, j) => {
    const a = ((j % sides) / sides) * TAU;
    const q = (k / rings) * r * (k === rings ? 0.72 + hash3(j % sides, seed, 1, 856) * 0.5 : 1);
    const p = [x + Math.cos(a) * q, z + Math.sin(a) * q];
    const y = land(...p);
    return y == null ? null : [p[0], y + (k === rings ? -0.02 : thick * (0.7 + hash3(k, j % sides, seed, 857) * 0.7)), p[1]];
  };
  K.next();
  K.of(stuff);
  for (let k = 0; k < rings; k++) for (let j = 0; j < sides; j++) {
    const q = [at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j)];
    if (q.some((v) => !v)) continue;
    const c = tones[Math.floor(hash3(k, j, seed, 858) * tones.length)];
    for (const t of k ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[2], q[3]]]) {
      const [u, v] = [t[1].map((e, i) => e - t[0][i]), t[2].map((e, i) => e - t[0][i])];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (Math.hypot(...n) < 1e-7) continue;
      K.face(t, n[1] < 0 ? n.map((e) => -e) : n, c);
    }
  }
  K.of();
}

/** Fronds of fern springing from a point. */
export function fern(K, at, size, n, seed = 1) {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + seed + hash3(k, 1, seed, 63) * 0.5;
    const l = size * (0.8 + hash3(k, 2, seed, 63) * 0.4);
    K.of(SKIN.LEAF).leaf({ at, yaw: a, up: 1.15, down: -0.5, len: l, w: [0.05 * size, 0.3 * size, 0.26 * size, 0.16 * size, 0.06 * size].map((w) => w * 0.75), color: (t) => mix(0x2f7a3a, 0x7cc456, t * 0.8 + hash3(k, 3, seed, 63) * 0.2), rib: 0x2c5f30, point: true });
  }
  K.of();
}
