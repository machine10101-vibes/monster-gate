import { hash3 } from '../../../engine/voxel.js';
import { lit, met, tone } from '../../forgeKit.js';
import { noise, step, wrapT } from '../castleKit.js';

/**
 * What the Midnight Carnival's gear is made of (src/data/midCasGear.js has the brief of each): old red and cream canvas,
 * gilt with the brown showing through, plum velvet, black silk, enamel, dapple grey crazed like a plate, and bulbs, a third
 * of them out. Used by ./carnival.js and ./carnivalSuits.js.
 */
const { abs, sin, cos, min, max, hypot, atan2, floor, sqrt, PI } = Math;
const TAU = PI * 2;
export const RED = { deep: 0x22060a, lo: 0x3e0a10, mid: 0x64111a, hi: 0x821822, edge: 0x9e2e2c };
export const CRM = { lo: 0x75663f, mid: 0x9c8b62, hi: 0xb8a87c, edge: 0xcdbf96 };
export const PLUM = { deep: 0x160b1f, lo: 0x25122f, mid: 0x3c1d49, hi: 0x552e66, edge: 0x7a5490 };
export const TEAL = { lo: 0x0d3434, mid: 0x185350, hi: 0x27706a, edge: 0x459a90 };
export const G = { deep: 0x2e1c08, lo: 0x553810, mid: 0x825a18, hi: 0xac7e2a, edge: 0xd2aa54 };
export const BLK = { lo: 0x0c0a10, mid: 0x19161e, hi: 0x2a2531, edge: 0x473f52 };
export const WHT = { lo: 0x837f78, mid: 0xaba79c, hi: 0xc9c5b8, edge: 0xdedacc };
export const NIGHT = { lo: 0x0c1024, mid: 0x161c3c, hi: 0x25305c };
export const GREY = { crack: 0x45444a, lo: 0x5c5a5e, mid: 0x757276, hi: 0x918d8c, edge: 0xaca79f };
export const HIDE = { lo: 0x20120a, mid: 0x3c2314, hi: 0x583721 };
export const INK = 0x1a1216;

/** Gilt: bright on the one side of a tube, brown on the other. */
export const gilt = (t, q, x, y, z, side) => met(side > 0 ? G.edge : side < -1 ? G.mid : G.hi);
/** Gilt on gesso, rubbed through here and there. */
export const gesso = (x, y, z, k = 1) => { const n = noise(x, y, z, 0.9, 5); return n > 0.985 ? RED.lo : met(tone(n > 0.8 ? G.edge : n < 0.08 ? G.mid : G.hi, step(k))); };
/** Cloth hanging in folds, in one of the sets of colours above: `u` across it, `t` 0 at the top to 1 at the hem. */
export const cloth = (C, u, t = 0.4, k = 1, folds = 0.95) => { const f = sin(u * folds + sin(t * 5) * 0.8); return tone(f > 0.6 ? C.hi : f < -0.6 ? C.lo : C.mid, step((1.06 - t * 0.16) * k)); };
/** Tent cloth: `n` stripes to the unit of `u`, a dark thread between. */
export const canvas = (u, v, n = 4, k = 1) => { const a = wrapT(u, n * 2), e = min(wrapT(a, n), n - wrapT(a, n)); return e < 0.28 ? (a < n ? RED.lo : CRM.lo) : tone(a < n ? (noise(u, v, 0, 2.4, 3) > 0.8 ? RED.edge : RED.hi) : noise(u, v, 0, 2.4, 4) > 0.8 ? CRM.edge : CRM.hi, step(k)); };

/* ------------------------------ crazed paint ------------------------------ */

const N = 16, SITES = new Float32Array(N * N * N * 3);
for (let i = 0; i < SITES.length; i++) SITES[i] = hash3(i, 7, 3, 91);
const cell = [0, 0, 0];
/** The cells that old paint cracks into, `s` wide: [how far from the middle of one, how near its edge, which]. */
export function cells(x, y, z, s) {
  const X = x / s + 64, Y = y / s + 64, Z = z / s + 64, i0 = floor(X), j0 = floor(Y), k0 = floor(Z);
  let a = 9, b = 9, id = 0;
  for (let k = k0 - 1; k <= k0 + 1; k++) for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 1; i <= i0 + 1; i++) {
    const at = (i & 15) + N * ((j & 15) + N * (k & 15)), p = at * 3, dx = i + SITES[p] - X, dy = j + SITES[p + 1] - Y, dz = k + SITES[p + 2] - Z, d = dx * dx + dy * dy + dz * dz;
    if (d < a) { b = a; a = d; id = at; } else if (d < b) b = d;
  }
  cell[0] = sqrt(a); cell[1] = (sqrt(b) - cell[0]) * s; cell[2] = id;
  return cell;
}
/** Dapple grey, painted on wood: pale rounds with a darker ring to each, and the paint cracked all over like a plate. */
export function dapple(x, y, z, k = 1) {
  if (cells(x + 3, y, z, 8)[1] < 0.36) return GREY.crack;
  const [d] = cells(x, y, z, 7.4);
  return tone(d < 0.34 ? GREY.edge : d < 0.46 ? GREY.hi : d > 0.74 ? GREY.lo : GREY.mid, step(k));
}

/* ------------------------------ lights and small things ------------------------------ */

/** A bulb, lit or blown. */
export function bulb(f, [x, y, z], r, on = true) {
  f.orb(x, y, z, r, r, r, (dx, dy, dz) => (on ? lit(hypot(dx, dy, dz - 0.1) < 0.62 || dz + dx > 0.6 ? 0xffd850 : 0xff9414) : dx + dz > 0.6 ? 0x9a9282 : 0x3c342c));
}
/** A loop of points about `c`, `r` out (or [rx, ry]), lying flat (x, y) or standing (x, z). */
export const loop = (c, r, { n = 24, up = false, from = 0, to = TAU } = {}) => { const [a, b] = Array.isArray(r) ? r : [r, r]; return Array.from({ length: n + 1 }, (_, i) => { const w = from + ((to - from) * i) / n; return up ? [c[0] + cos(w) * a, c[1], c[2] + sin(w) * b] : [c[0] + cos(w) * a, c[1] + sin(w) * b, c[2]]; }); };
/** A round plate about `c` facing `n`, `r` across and `h` half thick: paint(q, out, u, v), q 0 in the middle to 1 at its rim, out the height above it. */
export function round(f, c, n, r, h, paint) {
  const l = hypot(...n), e = n.map((v) => v / l), a = abs(e[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1], d0 = a[0] * e[0] + a[1] * e[1] + a[2] * e[2];
  const v = a.map((w, i) => w - e[i] * d0), vl = hypot(...v), V = v.map((w) => w / vl), U = [V[1] * e[2] - V[2] * e[1], V[2] * e[0] - V[0] * e[2], V[0] * e[1] - V[1] * e[0]], m = r + h;
  f.fill(c[0] - m, c[1] - m, c[2] - m, c[0] + m, c[1] + m, c[2] + m, (x, y, z) => {
    const p = [x - c[0], y - c[1], z - c[2]], dot = (w) => p[0] * w[0] + p[1] * w[1] + p[2] * w[2], o = dot(e), pu = dot(U), pv = dot(V), q = hypot(pu, pv) / r;
    return q > 1 || abs(o) > h ? null : paint(q, o, pu / r, pv / r);
  });
}
/** A coin, hung or sewn. */
export const coin = (f, c, n, r = 1.5) => round(f, c, n, r, 0.62, (q) => met(q > 0.66 ? G.edge : q < 0.3 ? G.hi : G.mid));
/** A tassel: a knob at the top of it and `l` of thread. */
export function tassel(f, x, y, z, l, r, C = G, metal = true) {
  const M = metal ? met : (c) => c;
  f.orb(x, y, z, r * 0.8, r * 0.8, r * 0.8, (dx, dy, dz) => M(dz + dx > 0.2 ? C.edge : C.hi));
  f.lathe(z - l, z - r * 0.5, (q) => r * (0.62 + 0.5 * ((z - q) / l)), (q, a, v) => (q > z - r * 1.3 && q < z - r * 0.9 ? M(C.lo) : q < z - l + 0.9 && sin(a * 5) < 0 ? null : M(sin(a * 7) > 0.2 ? C.edge : C.mid)), { cx: x, cy: y });
}
/** A five-pointed star: how far inside it (u, v) is, 1 at the middle. */
export const star = (u, v, n = 5, deep = 0.46) => { const w = TAU / n, a = abs(wrapT(atan2(u, v) + w / 2, w) - w / 2), r = hypot(u, v), px = r * cos(a), py = r * sin(a), bx = deep * cos(w / 2), by = deep * sin(w / 2); return ((1 - px) * by - py * (1 - bx)) / by; };

/**
 * The Carnival's moon, one across from the middle to the rim: a crescent with its face in the hollow, looking along +u. Gives how far inside (u, v) is and
 * what is painted there: 1 enamel, 2 a line of ink, 3 the mouth, 4 the cheek, 0 outside.
 */
export function moon(u, v) {
  const bump = (c, w, h) => h * max(0, 1 - ((v - c) / w) ** 2);
  const face = hypot(u - 0.5, v) - 0.8 + bump(-0.02, 0.17, 0.24) * (v > -0.02 ? 1 : max(0, 1 + (v + 0.02) * 5)) + bump(0.34, 0.2, 0.07) + bump(-0.3, 0.06, 0.07) + bump(-0.56, 0.14, 0.15), d = min(1 - hypot(u, v), face);
  if (d < 0) return [d, 0];
  // An eye that is nearly shut with pleasure, a brow over it, and the smile, which goes up past the cheek.
  const e = (u + 0.52) / 0.17;
  if (abs(e) < 1 && abs(v - 0.2 - 0.1 * (1 - e * e)) < 0.035) return [d, 2];
  if (abs(e) < 1.3 && abs(v - 0.42 - 0.07 * (1 - e * e)) < 0.026) return [d, 2];
  const m = (u + 0.38) / 0.3;
  if (m > -1 && m < 1 && abs(v + 0.4 - m * m * 0.12 - (m < 0 ? m * m * 0.12 : 0)) < 0.05) return [d, 3];
  return [d, hypot(u + 0.68, v + 0.06) < 0.1 ? 4 : 1];
}
export const enamel = (d, what, rim = met(G.hi)) => (d < 0.05 ? rim : what === 2 ? INK : what === 3 ? RED.hi : what === 4 ? 0xa86a5c : d < 0.13 ? WHT.mid : WHT.edge);
/** How much of a moon is left at phase `p` (0 new, 1 full): is (u, v), one to the rim, lit? It grows from the right. */
export const waxing = (u, v, p) => { const r = hypot(u, v); if (r > 1) return false; const w = sqrt(max(0, 1 - v * v)); return u > w * (1 - 2 * p); };

/* ------------------------------ lettering ------------------------------ */

const FONT = { A: '.#.#.####.##.#', D: '##.#.##.##.###.', E: '####..##.#..###', F: '####..##.#..#..', G: '.###..#.##.#.##', I: '###.#..#..#.###', L: '#..#..#..#..###', M: '#.#####.##.##.#', N: '##.#.##.##.##.#', O: '####.##.##.####', R: '##.#.###.#.##.#', S: '####..###..####', T: '###.#..#..#..#.', V: '#.##.##.##.#.#.', Y: '#.##.#.#..#..#.', '(': '.#.#..#..#...#.', ')': '.#...#..#..#.#.', 9: '####.####..##..', 0: '####.##.##.####' };
FONT.A = '.#.#.#####.##.#';
/** Is (u, v) on a letter of `text`? `u` runs along it, four to a letter, and `v` down it, five to the line. */
export const write = (text, u, v) => { const i = floor(u / 4), x = floor(u - i * 4), y = floor(v), g = FONT[text[i]]; return !!g && x < 3 && y >= 0 && y < 5 && g[y * 3 + x] === '#'; };
export { abs, sin, cos, min, max, hypot, atan2, floor, sqrt, PI, TAU, hash3, noise, step, wrapT };
