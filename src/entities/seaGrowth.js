import { ell, path, toneAt, vnoise } from './giantForm.js';
import { lit } from './manForm.js';

/**
 * What the sea does to whatever lies in it long enough: cloth that rots through, barnacles, weed and coral, as shapes for
 * the carving kit and how they are painted.
 */
const { atan2, floor, hypot, sin } = Math;

/** Cloth that has rotted through: small holes anywhere. */
export const holes = (q, much = 0.7, size = 0.55, seed = 91) => vnoise(q.x * size, q.y * size * 0.8, q.z * size, seed) > much;

/** Barnacles, a cluster of them at each place, and how they are painted: each with its mouth on the side `out`. */
export const crust = (at, r = 0.85) => [[0, 0, 0, 1], [1, 0.5, 0.3, 0.7], [-0.7, 0.9, 0.2, 0.62], [0.2, -0.9, 0.5, 0.72], [-0.9, -0.5, -0.3, 0.55]].map(([x, y, z, k]) => ({ ...ell('shell', [at[0] + x * r * 1.1, at[1] + y * r * 1.1, at[2] + z * r], [r * k, r * k, r * k], { hard: true }), c: [at[0] + x * r * 1.1, at[1] + y * r * 1.1, at[2] + z * r], k: r * k }));
export const crustC = (ramp, q, out) => {
  const { c, k } = q.shape;
  const [u, v, w] = [q.x - c[0], q.y - c[1], q.z - c[2]];
  const off = hypot(u - out[0] * k, v - out[1] * k, w - out[2] * k);
  return off < k * 0.62 ? 0x1c2420 : toneAt(ramp, lit(q, 0.1 + (floor(atan2(v, u) * 2.5 + 20) % 2 ? 0.12 : -0.1)));
};

/** A strand of weed, thick where it holds on. */
export const strand = (pts, r = 0.42) => path('weed', pts, r, r * 0.6, { hard: true });
export const weedC = (ramp, q, more = 0) => toneAt(ramp, lit(q, more + sin(q.y * 2.4 + q.x) * 0.2));
