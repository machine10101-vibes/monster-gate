import { clamp01, horn, path, ramp01, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * What grows in the Briarheart Hollow: briar canes, wine-red where they are old and green where they are young; thorns black
 * at the root and red as a cut at the point; elm bark in lapped plates with silver on their crowns; moss, leaves, roses, and
 * the amber sap that lights all of it from inside.
 */
export const CANE = [0x1a0b0a, 0x341410, 0x532318, 0x743822, 0x935130];
export const YOUNG = [0x18260c, 0x2b4410, 0x456619, 0x658c26, 0x8cb23c];
export const THORN = [0x14050a, 0x2c070e, 0x4c0914, 0x780e1a, 0xa41820, 0xd0402e];
export const BARK = [0x20130a, 0x3a2413, 0x59391f, 0x7a5432, 0x9a7650, 0xbda27c, 0xdccbaa];
export const MOSS = [0x16240c, 0x2a4010, 0x446018, 0x688a22, 0x96b43a];
export const LEAF = [0x0e2410, 0x1a4014, 0x2e621a, 0x4c8826, 0x7cb23c];
export const HORN = [0x100a0a, 0x201614, 0x362622, 0x54403a, 0x7a6256];
/** Whatever stands close round the sap, on the side that faces it. */
export const LIT = [0x542008, 0x86380a, 0xba5a12, 0xdc8428];
/** Its roses, each colour from the fold to the lip. */
export const ROSES = {
  crimson: [0x34020a, 0x5c0412, 0x8a0a1c, 0xb4182a, 0xde5c5c],
  blush: [0x7a2a3e, 0xb05468, 0xd68a90, 0xecbcb4, 0xfae6d8],
  dusk: [0x22082e, 0x3e1450, 0x602674, 0x884498, 0xc088c4],
};
export const SAP = [0x8a3606, 0xcc5e0a, 0xff9a1c, 0xffc85a, 0xfff0bc].map((c) => c | GLOW);

export const frac = (v) => v - Math.floor(v);
export const tri = (v) => 1 - Math.abs(frac(v) * 2 - 1);

/** Lapped elm bark: cracked, darker in the cracks, silver where the light has worn it. */
export function bark(q, more = 0) {
  if (q.d > 0) return 0;
  const crack = tri(vnoise(q.x * 0.5, q.y * 0.16, q.z * 0.5, 611) * 5);
  if (crack < 0.16) return BARK[1];
  return toneAt(BARK, clamp01(0.4 + q.ny * 0.26 + q.nz * 0.08 - q.crease * 0.3 + ramp01(0.5, 0.95, q.ny) * 0.1 + more));
}
/** A cane, `n` joints along it: wine-red, and green at every joint and towards the tip of the young ones. */
export function cane(q, young = 0) {
  if (q.d > 0) return 0;
  const t = q.shape.along ? q.shape.along(q.x, q.y, q.z) : 0.5;
  const at = tri(t * (q.shape.n || 4));
  const lit = clamp01(0.42 + q.ny * 0.3 - q.crease * 0.24);
  if (at < 0.13) return toneAt(YOUNG, lit);
  return toneAt(young > 0 && t > 1 - young ? YOUNG : CANE, lit + (at < 0.26 ? -0.16 : 0.04));
}
/** A thorn: the cane's own dark at its root, and red from there to the point. */
export function thorn(q, more = 0) {
  if (q.d > 0) return 0;
  return toneAt(THORN, clamp01(0.06 + q.shape.along(q.x, q.y, q.z) * 0.76 + q.ny * 0.14 + more));
}
export const moss = (q, more = 0) => (q.d > 0 ? 0 : toneAt(MOSS, clamp01(0.46 + q.ny * 0.28 - q.crease * 0.26 + (vnoise(q.x * 0.8, q.y * 0.8, q.z * 0.8, 77) - 0.5) * 0.5 + more)));
/** A leaf that is a `path`, flat, with a pale rib down it. */
export const leaf = (q, more = 0) => (q.d > 0 ? 0 : toneAt(LEAF, clamp01(0.34 + q.ny * 0.24 + (q.shape.along ? q.shape.along(q.x, q.y, q.z) * 0.24 : 0) + more)));

/** A thorn on a cane at `p`, pointing `d`. */
export const spike = (p, d, len, r = len * 0.28) => horn('thorn', p, d, len, r, [0, -len * 0.1, -len * 0.16]);
/** A leaf from `p` to `to`, `wide` across the middle. */
export const leafOn = (p, to, wide = 1.2) => {
  const s = path('leaf', [p, p.map((v, i) => (v + to[i]) / 2), to], 0.4, 0.3, { hard: true });
  const { along } = s;
  // It is widest at the middle, and thin.
  return { ...s, d: (x, y, z) => {
    const t = along(x, y, z);
    const c = p.map((v, i) => v + (to[i] - v) * t);
    const [a, b, e] = [x - c[0], (y - c[1]) * 2.4, z - c[2]];
    return (Math.sqrt(a * a + b * b + e * e) - wide * Math.sin(Math.PI * Math.min(0.96, 0.14 + t * 0.84)) ** 0.8) * 0.5;
  } };
};
