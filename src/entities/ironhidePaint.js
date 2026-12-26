import { clamp01, ramp01, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * What Varkarn's kind are made of (the Ironhide Hollow): chitin the red of old wine, polished like lacquer, with old gold
 * laid along its edges; ivory; fur the colour of dry grass; bare dark hide; ruby eyes; and in the seams of them the light of
 * the amber they were born in.
 */
export const LACQUER = [0x0c0406, 0x1d070a, 0x350c0f, 0x521417, 0x6c1c1b, 0x892c23, 0xb35238];
export const GOLD = [0x3a270d, 0x5e4214, 0x87621e, 0xaf832d, 0xd2a443, 0xf0cc78];
export const IVORY = [0x4e3a20, 0x7d6539, 0xab9160, 0xd0ba88, 0xe9d8ae, 0xf9f0d6];
export const FUR = [0x3a2c18, 0x5f4b2b, 0x89713f, 0xb1965c, 0xd3bb84];
export const HIDE = [0x0d0908, 0x1a120f, 0x2b1e18, 0x413027, 0x5a4537];
export const RUBY = [0x2a030a, 0x4a0610, 0x7c0a18, 0xb0152a];
export const AMBER = [0xc05c10, 0xf08c1e, 0xffb848, 0xffe39a].map((c) => c | GLOW);

export const frac = (v) => v - Math.floor(v);
/** 0 at each end of a round of `v`, 1 in the middle of it. */
export const tri = (v) => 1 - Math.abs(frac(v) * 2 - 1);

/** Lacquer: deep tones that roll with the form, a soft bloom over whatever faces the sky, and one hard glint in it. */
export function lacquer(q, more = 0, ramp = LACQUER) {
  if (q.d > 0) return 0;
  const sun = q.nx * 0.34 + q.ny * 0.82 + q.nz * 0.46;
  const glint = ramp01(0.93, 0.99, sun) * 0.3 + ramp01(0.7, 0.93, sun) * 0.1;
  return toneAt(ramp, clamp01(0.33 + q.ny * 0.2 + q.nz * 0.05 - q.crease * 0.3 + glint + more));
}
export const gold = (q, more = 0) => (q.d > 0 ? 0 : toneAt(GOLD, clamp01(0.5 + q.ny * 0.3 + q.nz * 0.08 - q.crease * 0.3 + more)));
export const hide = (q, more = 0) => (q.d > 0 ? 0 : toneAt(HIDE, clamp01(0.44 + q.ny * 0.24 - q.crease * 0.3 + more + (vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 404) - 0.5) * 0.24)));
/** Fur, each lock its own shade and darker at the root. The lock's shape says how far along it a point is. */
export function fur(q, more = 0) {
  if (q.d > 0) return 0;
  const k = q.shape.k ?? 0;
  return toneAt(FUR, clamp01(0.12 + q.shape.along(q.x, q.y, q.z) * 0.5 + (frac(Math.sin(k * 12.9 + 4.1) * 437.5) - 0.5) * 0.34 + q.ny * 0.16 - q.crease * 0.2 + more));
}
/** Ivory: ringed near the root where it grew slowly, stained there too, and polished pale to the tip. `cuff`: how much of its root is set in gold. */
export function ivory(q, rings = 8, cuff = 0) {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z);
  if (t < cuff) return t > cuff * 0.7 ? GOLD[5] : t > cuff * 0.5 ? GOLD[0] : gold(q);
  const ring = t < 0.7 && tri(t * rings) < 0.26 ? 0.17 : 0;
  return toneAt(IVORY, clamp01(0.24 + t * 0.44 + q.ny * 0.22 + q.nz * 0.05 - ring - q.crease * 0.2));
}
/** A horn that grows out of the shell: lacquer at its root, ivory by its tip, one running into the other in streaks. */
export function shellHorn(q, from = 0.34) {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z);
  const at = t + (vnoise(q.x * 1.4, q.y * 0.7, q.z * 0.7, 406) - 0.5) * 0.22;
  return at < from ? lacquer(q, 0.06) : toneAt(IVORY, clamp01(0.14 + (at - from) * 0.9 + q.ny * 0.2 + q.nz * 0.05));
}
/** A compound eye at `c`: rows of ruby facets, each with a dark edge, and the sky in the top of it. */
export function facets(q, [cx, cy, cz], size = 0.95) {
  if (q.d > 0) return 0;
  const dx = Math.abs(q.x) - cx;
  const [y, z] = [q.y - cy, q.z - cz];
  if (y > 0.7 && y < 1.5 && Math.abs(z - 0.5) < 0.5 && dx > 0) return 0xffd8d0 | GLOW;
  const row = Math.floor(y / size);
  const seam = tri(y / size) < 0.3 || tri((z + dx * 0.4) / size + (row & 1) * 0.5) < 0.3;
  return seam ? RUBY[0] : y > 0.2 ? RUBY[3] | GLOW : RUBY[2] | GLOW;
}
