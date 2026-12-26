import { clamp01, horn, path, ramp01, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * What lives in the Sunken Belfry, and what the sea has given it to live in: crab shell of a deep polished crimson with
 * bone at its edges and violet skin in its joints; brass and copper going green; fired clay; weed, barnacles and starfish;
 * and the sea-green light that burns under water.
 */
export const CRAB = [0x1a0404, 0x340907, 0x560f0a, 0x7a190d, 0x9c2811, 0xbe431c, 0xdc7240];
export const BONE = [0x4e4230, 0x7e6c4e, 0xae9a74, 0xd6c59c, 0xf0e4c4];
export const JOINT = [0x17142e, 0x2a2650, 0x453f7c, 0x6c66a8];
export const SOFT = [0x3c1a26, 0x64303a, 0x8e4c4c, 0xb8746a];
export const BRASS = [0x2e1c0a, 0x573a16, 0x865c24, 0xb68436, 0xdfb25a, 0xf6dc98];
export const COPPER = [0x2c120a, 0x552414, 0x823c20, 0xac5a30, 0xd08850];
export const VERDI = [0x143a34, 0x28625a, 0x4a9484, 0x82c8b2];
export const IRON = [0x141210, 0x2a2622, 0x474038, 0x6e6456];
export const CLAY = [0x421c0e, 0x6c3218, 0x964c26, 0xb96a38, 0xd99458];
export const SLIP = [0x150e0e, 0x2a1a18];
export const WEED = [0x141f0c, 0x28400f, 0x456418, 0x6e8c2a];
export const CRUST = [0x5a5244, 0x8e8570, 0xbeb49c, 0xe6dec8];
export const STAR = [0x8a3410, 0xc85c1c, 0xee9440];
export const REEF = [0x4a1436, 0x86285a, 0xc24e84, 0xf09ab8];
export const ROPE = [0x3a2c18, 0x68522e, 0x967c4a];
/** Light from under the sea: dark at the edges of what holds it, white at its heart. */
export const SEA = [0x0c5a4c, 0x169078, 0x30cfa8, 0x7cf4d4, 0xe0fff4].map((c) => c | GLOW);
export const LAMP = [0x9a4408, 0xe07c10, 0xffb42a, 0xffe48c].map((c) => c | GLOW);

export const frac = (v) => v - Math.floor(v);
export const tri = (v) => 1 - Math.abs(frac(v) * 2 - 1);

/** Crab shell: one deep polish, black in the folds, with a glint where it faces the sky. */
export function shell(q, more = 0) {
  if (q.d > 0) return 0;
  const sun = q.nx * 0.3 + q.ny * 0.84 + q.nz * 0.44;
  return toneAt(CRAB, clamp01(0.42 + q.ny * 0.22 + q.nz * 0.05 - q.crease * 0.3 + ramp01(0.92, 0.99, sun) * 0.2 + more));
}
export const bone = (q, more = 0) => (q.d > 0 ? 0 : toneAt(BONE, clamp01(0.6 + q.ny * 0.26 - q.crease * 0.3 + more)));
export const skin = (q) => (q.d > 0 ? 0 : toneAt(JOINT, clamp01(0.5 + q.ny * 0.36 - q.crease * 0.24)));
/** A spike of shell: crimson at its root and bone from there on, darker again at the very point. */
export function thorn(q, from = 0.4) {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z);
  return t < from ? shell(q, 0.08) : toneAt(BONE, clamp01(0.3 + (t - from) * 0.9 + q.ny * 0.2));
}
export const brass = (q, more = 0) => (q.d > 0 ? 0 : toneAt(BRASS, clamp01(0.5 + q.ny * 0.3 + q.nz * 0.06 - q.crease * 0.3 + more)));
/** Copper long under the sea: green runs down it wherever the water has stood. */
export function copper(q, more = 0) {
  if (q.d > 0) return 0;
  const green = vnoise(q.x * 0.34, q.y * 0.13, q.z * 0.34, 731) + q.crease * 0.2 > 0.6;
  return green ? toneAt(VERDI, clamp01(0.36 + q.ny * 0.34 + more)) : toneAt(COPPER, clamp01(0.5 + q.ny * 0.32 + q.nz * 0.06 - q.crease * 0.3 + more));
}
export const iron = (q) => (q.d > 0 ? 0 : toneAt(IRON, clamp01(0.54 + q.ny * 0.36 - q.crease * 0.24)));
export const clay = (q, more = 0) => (q.d > 0 ? 0 : toneAt(CLAY, clamp01(0.5 + q.ny * 0.28 - q.crease * 0.3 + more)));

/** A barnacle on a face, pointing `n`. */
export const barnacle = (p, n, r) => path('crust', [p, [p[0] + n[0] * r * 1.2, p[1] + n[1] * r * 1.2, p[2] + n[2] * r * 1.2]], r, r * 0.46, { hard: true });
/** A strand of weed down `pts`, a flat ribbon. */
export const weed = (pts, r = 0.8) => path('weed', pts, r, 0.34, { hard: true, flat: 1.5 });
/** A starfish on a face: `u` and `v` are two ways across it. */
export const star = (p, u, v, r, turn = 0) => Array.from({ length: 5 }, (_, i) => {
  const a = turn + (i * Math.PI * 2) / 5;
  const way = u.map((k, j) => k * Math.cos(a) + v[j] * Math.sin(a));
  return path('star', [p, p.map((k, j) => k + way[j] * r * 0.55), p.map((k, j) => k + way[j] * r)], r * 0.3, 0.34, { hard: true });
});
/** A little tree of coral at `p`, growing along `d`. */
export const reef = (p, d, size) => [[0, 1], [2.1, 0.8], [4.2, 0.9], [5.3, 0.6]].map(([a, long], i) => horn('reef', p, [d[0] + Math.cos(a) * (i ? 0.7 : 0.1), d[1], d[2] + Math.sin(a) * (i ? 0.7 : 0.1)], size * long, size * 0.13 + 0.3, [0, size * 0.2, 0]));

/** What the sea has left on them, by the name of its shape; undefined for anything else. */
export function flotsam(q) {
  if (q.d > 0) return 0;
  const { tag, shape } = q;
  if (tag === 'crust') {
    const t = shape.along(q.x, q.y, q.z);
    return t > 0.94 && q.d < -0.2 ? CRUST[0] : toneAt(CRUST, clamp01(0.3 + t * 0.6 - q.crease * 0.2));
  }
  if (tag === 'weed') return toneAt(WEED, clamp01(0.36 + q.ny * 0.2 + tri(shape.along(q.x, q.y, q.z) * 2.5) * 0.36));
  if (tag === 'star') return toneAt(STAR, clamp01(0.4 + q.ny * 0.3 + (shape.along(q.x, q.y, q.z) < 0.7 ? 0.2 : 0)));
  if (tag === 'reef') return toneAt(REEF, clamp01(0.1 + shape.along(q.x, q.y, q.z) * 0.9));
  if (tag === 'rope') return tri(shape.along(q.x, q.y, q.z) * (shape.n || 8)) < 0.4 ? ROPE[0] : ROPE[q.ny > 0 ? 2 : 1];
  if (tag === 'iron') return iron(q);
  return undefined;
}
