import { hash3 } from '../engine/voxel.js';
import { clamp01, ell, path, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';
import { leafBy } from './briarPaint.js';

/**
 * What lives in the Drowned Fen is made of: wet hide with warts on it, a belly the colour of embers with black spilt over it,
 * gills like red feathers, and the fen itself, that has settled on it and taken root: mud in layers, moss, reeds, bulrushes,
 * and a light that is not a lantern. For the Bogling (src/entities/boglingForm.js) and for Quagmaw (src/entities/quagmawForm.js).
 */
const { abs, floor, max, sqrt } = Math;

export const HIDE = [0x070c08, 0x0f180d, 0x1b2812, 0x2b3d19, 0x425723, 0x647c34];
export const WART = [0x222e10, 0x4e5a1c, 0x8a7a22, 0xc89a34];
export const MUD = [0x0c0805, 0x1a1109, 0x2a1c10, 0x3f2c19, 0x594228, 0x79603c];
export const MOSS = [0x12200a, 0x24380e, 0x3c5a16, 0x5c7e22, 0x88a838];
export const EMBER = [0x4a1202, 0x862a04, 0xbe4808, 0xe4741a, 0xf6a23e];
export const PALE = [0x5e4c2c, 0x8c7446, 0xbaa26c, 0xdeca96, 0xf4e8c4];
export const REED = [0x262c0e, 0x434c1a, 0x68722c, 0x949a48, 0xc0bc74];
export const RUSH = [0x241206, 0x40230d, 0x603616, 0x865226];
export const GILL = [0x22020a, 0x460612, 0x74101c, 0xa82a28, 0xd85e42];
export const PEARL = [0x22384a, 0x3e6078, 0x6c90a6, 0xa6c4d0, 0xdcecee];
export const THROAT = [0x240608, 0x480c10, 0x74201e, 0xa24038, 0xc86a58];
export const NAIL = [0x0c0a08, 0x1e1a14, 0x3a3428, 0x625a46];
export const TOOTH = [0x8a7a50, 0xbcac7c, 0xe4d8b0, 0xfaf4dc];
export const LAMP = [0xb85a08, 0xf08c18, 0xffc04a, 0xffe6a0, 0xfffbe6].map((c) => c | GLOW);
export const WISP = [0x0e7a68, 0x1cb898, 0x5aeccc, 0xb4fff0, 0xf0fffc].map((c) => c | GLOW);
export const INK = 0x080a08;

export const frac = (v) => v - floor(v);
export const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.48, top: 0.28, fold: 0.34, mottle: 0.12, size: 2.8, seed: 41, ...o }) + more);
export const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));

/** The wart nearest a point: `far` 0 at the top of it to 1 at its foot and on, `id` its own number. */
const W = { far: 9, id: 0 };
function wartAt(a, b, seed) {
  W.far = 9;
  const [i, j] = [floor(a), floor(b)];
  for (let di = -1; di < 2; di++) for (let dj = -1; dj < 2; dj++) {
    const id = hash3(i + di, j + dj, seed, 63);
    if (id < 0.3) continue;
    const u = a - i - di - 0.5 - (hash3(i + di, j + dj, seed, 64) - 0.5) * 0.6;
    const v = b - j - dj - 0.5 - (hash3(i + di, j + dj, seed, 65) - 0.5) * 0.6;
    const far = sqrt(u * u + v * v) / (0.16 + 0.3 * id);
    if (far < W.far) {
      W.far = far;
      W.id = id;
    }
  }
  return W;
}

/**
 * Wet hide, blotched dark, with warts standing on it, the biggest of them tipped with gold. `run` is how far back along it a
 * point is and `round` how far across, in units; `size` how far apart the warts are and `lip` how high they stand.
 */
export function warty(q, run, round, { more = 0, ramp = HIDE, size = 1.9, lip = 0.42, seed = 1, wet = 0.2, light } = {}) {
  const w = wartAt(run / size, round / size, seed);
  const high = w.far < 1 ? lip * (0.5 + 0.5 * w.id) * (1 - w.far * w.far) : 0;
  if (q.d > high) return 0;
  if (w.far < 0.62 && w.id > 0.72) return toneAt(WART, lit(q, w.far < 0.34 ? 0.16 : -0.06, light));
  const blotch = vnoise(run / 3.6, round / 3.2, seed, 66) > 0.56 ? -0.2 : 0.02;
  // The light runs along the wet of it.
  const sheen = q.ny > 0.6 && vnoise(run / 2.2, round * 1.3, seed + 3, 67) > 0.66 ? wet : 0;
  return toneAt(ramp, lit(q, more + blotch + sheen + (w.far < 1 ? 0.12 - w.far * 0.16 : 0), light));
}
/** A belly that says it is poison: embers, with black spilt across it. */
export function ember(q, a, b, { more = 0, seed = 1, black = 0.6 } = {}) {
  if (q.d > 0) return 0;
  const n = vnoise(a / 1.9, b / 1.7, seed, 68) * 0.7 + vnoise(a / 0.9, b / 0.9, seed, 69) * 0.3;
  if (n > black) return toneAt(HIDE, lit(q, 0.1) * 0.4);
  return toneAt(EMBER, lit(q, more + (n > black - 0.08 ? -0.2 : 0.14)));
}
/** Mud that has dried on it a layer at a time and cracked, with moss where the rain stands. */
export function caked(q, { more = 0, moss = 0.52, seed = 1 } = {}) {
  const green = q.ny > 0.35 && vnoise(q.x / 2.3 + 9, q.y / 2.3, q.z / 2.3, 70 + seed) > moss;
  const tuft = green ? 0.34 * hash3(floor(q.x * 2.4), floor(q.z * 2.4), seed, 71) : 0;
  if (q.d > tuft) return 0;
  if (green) return toneAt(MOSS, lit(q, more + tuft * 0.6 - 0.02));
  const bed = frac(q.y / 0.95 + vnoise(q.x / 3, q.z / 3, seed, 72) * 1.6);
  const crack = abs(vnoise(q.x / 1.7, q.y / 3, q.z / 1.7, 73 + seed) - 0.5);
  return toneAt(MUD, lit(q, more + (bed < 0.24 ? -0.24 : bed > 0.7 ? 0.1 : 0) - (crack < 0.035 ? 0.26 : 0)));
}

/** A reed from `p` to `to`, its leaf-blade `wide`, or bare if that is 0; a bulrush if it has a `head`, that long. Paint them with `reed`. */
export function rush(p, to, { bend = [0, 0, 0], r = 0.36, head = 0, wide = 0, n = [0, 0, 1] } = {}) {
  const at = (t) => p.map((v, i) => v + (to[i] - v) * t + bend[i] * 4 * t * (1 - t));
  if (wide) return [Object.assign(leafBy(at(0), at(0.55), wide, n), { tag: 'blade' }), Object.assign(leafBy(at(0.42), at(1), wide * 0.86, n), { tag: 'blade' })];
  const stem = path('stem', [at(0), at(0.33), at(0.66), at(1)], r, r * 0.66, { hard: true });
  if (!head) return [stem];
  const l = sqrt(to.reduce((s, v, i) => s + (v - p[i]) ** 2, 0));
  return [stem, path('rush', [at(1 - (head * 1.25) / l), at(1 - (head * 0.25) / l)], r * 2.5, r * 2.4, { hard: true })];
}
export function reed(q) {
  if (q.d > 0) return 0;
  if (q.tag === 'rush') return toneAt(RUSH, lit(q, 0.06, { mottle: 0.3, size: 1 }));
  const t = q.shape.along(q.x, q.y, q.z);
  return toneAt(REED, lit(q, (q.tag === 'stem' && frac(t * 3.2) < 0.14 ? -0.3 : 0.04) + t * 0.16));
}
/** Weed hanging off it from `p`, `len` long and drifting back: paint with `weed`. */
export const strand = (p, len, r, lean = [0, 0]) => path('weed', [p, [p[0] + lean[0] * 0.4, p[1] - len * 0.5, p[2] + lean[1] * 0.4], [p[0] + lean[0], p[1] - len, p[2] + lean[1]]], r, r * 0.5, { hard: true });
export const weed = (q, more = 0) => (q.d > 0 ? 0 : toneAt(MOSS, clamp01(0.26 + q.ny * 0.2 + abs(q.nx) * 0.1 + q.shape.along(q.x, q.y, q.z) * 0.36 + more)));

/** A gill from `p` to `to`: a stalk with a red feather on it, `wide` to each side, flat the way `n` faces. */
export function gill(p, to, wide, n) {
  const l = to.map((v, i) => v - p[i]);
  const long = sqrt(l[0] ** 2 + l[1] ** 2 + l[2] ** 2);
  return [path('stalk', [p, to], 0.72, 0.34, { hard: true }), Object.assign(leafBy(p, to, wide, n), { tag: 'gill', long, off: (x, y, z) => {
    const [a, b, c] = [x - p[0], y - p[1], z - p[2]];
    const t = clamp01((a * l[0] + b * l[1] + c * l[2]) / (long * long));
    return sqrt((a - l[0] * t) ** 2 + (b - l[1] * t) ** 2 + (c - l[2] * t) ** 2);
  } })];
}
export function gills(q) {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z);
  if (q.tag === 'stalk') return toneAt(GILL, clamp01(0.12 + t * 0.3 + q.ny * 0.16));
  const off = q.shape.off(q.x, q.y, q.z);
  // Cut into filaments, that point the way the stalk does.
  if (frac((t * q.shape.long - off * 0.7) / 1.7) < 0.48 && off > 0.45) return 0;
  return toneAt(GILL, clamp01(0.3 + off * 0.3 + t * 0.14 + q.ny * 0.1));
}
/** A tooth, a nail. */
export const tooth = (q) => (q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.3 + (q.shape.along?.(q.x, q.y, q.z) ?? 0.5) * 0.5 + q.ny * 0.1)));
export const nail = (q) => (q.d > 0 ? 0 : toneAt(NAIL, clamp01(0.3 + q.ny * 0.4 + abs(q.nx) * 0.1)));

/** A fin standing in the plane down its middle: `top(z)` and `foot(z)` are how high it reaches there and where it is rooted. */
export const fin = (tag, top, foot, thick = 0.5) => ({ tag, hard: true, d: (x, y, z) => max(abs(x) - thick, (y - top(z)) * 0.7, (foot(z) - y) * 0.7), top });

/** A snail's shell at `c`, `r` across, its mouth down: paint with `whorls`. */
export const snail = (c, r, side = 1) => Object.assign(ell('snail', c, [r * 0.72, r, r], { hard: true }), { c, r, side });
export function whorls(q) {
  if (q.d > 0) return 0;
  const { c, r } = q.shape;
  const [y, z] = [q.y - c[1], q.z - c[2]];
  const far = sqrt(y * y + z * z) / r;
  const turn = frac(far * 2.4 + Math.atan2(y, z) / (Math.PI * 2));
  return toneAt(turn < 0.26 ? RUSH : PALE, lit(q, turn < 0.26 ? 0 : -0.12 + turn * 0.2));
}
