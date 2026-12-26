import { clamp01, loft, path, toneAt, vnoise, web } from './giantForm.js';

/**
 * What the Budge Dragons are carved with, old and young (src/entities/giantBudgeForm.js, src/entities/budgeForm.js): lapped
 * scales, belly plates, ringed horn, the leaves of bone down their backs and the leaf skin of their frills. `dragonPaint`
 * takes the colours of one of them, each a ramp from its shadow to its light, and gives back the brushes.
 */
const { abs, sin, floor } = Math;
export const frac = (v) => v - floor(v);
export const h1 = (i, s) => frac(sin(i * 127.1 + s * 311.7) * 43758.5453);
export const tone = (ramp, v) => toneAt(ramp, v < 0 ? 0 : v > 0.999 ? 0.999 : v);
export const girth = (x, y, r) => Math.atan2(x, y) * r;

export const spike = (tag, pts, r0, r1 = 0.32, o = {}) => path(tag, pts, r0, r1, { hard: true, ...o });

/** A leaf of bone standing on her back at (y, z), `h` tall and leaning `back`; `snap` is how much of it is left. */
export function blade(y, z, h, back, snap = 1) {
  const w = 0.42 + h * 0.05;
  const s = loft('blade', 'y', [
    [y - 2, 0, z, 0.95 + w, h * 0.2, h * 0.22], [y + h * 0.12, 0, z - back * 0.1, 0.8 + w, h * 0.3, h * 0.32], [y + h * 0.42, 0, z - back * 0.42, 0.45 + w, h * 0.3, h * 0.36],
    [y + h * 0.74, 0, z - back * 0.8, w * 0.9, h * 0.15, h * 0.2], [y + h, 0, z - back * 1.12, 0.3, 0.3, 0.35],
  ], { hard: true });
  return { ...s, y, h, z, back, top: y + h * snap };
}

/** Ribs fanned out of one place, with the skin drawn between each and the next. */
export const fan = (ribs, r0, r1, dip) => [
  ...ribs.map(([a, m, b]) => spike('rib', [a, m, b], r0, r1)),
  ...ribs.slice(1).map(([a, , b], i) => web('leaf', ribs[i][0], ribs[i][2], a, b, 0.42, { dip })),
];

/** The brushes, for one of them: HIDE, HORN, PLATE, TEETH and LEAF run dark to light, and RIM is the hem of a leaf. */
export function dragonPaint({ HIDE, HORN, PLATE, TEETH, LEAF, RIM }) {
  /**
   * Scales lapped toward the tail: `s` runs the way they lap and `w` across, `len` by `wide`, round at the free edge and
   * `lip` proud there. `lvl` lightens them, `band` darkens every so many rows across her back.
   */
  function scales(q, s, w, { len = 3, wide = 3, lip = 0.7, lvl = 0, seed = 0, band = 0 } = {}) {
    let r = floor(s / len);
    let f = s / len - r;
    const side = (n) => w / wide + (n & 1) * 0.5;
    let c = side(r);
    let g = (frac(c) - 0.5) * 2;
    // The free edge is a half round: past it the next row shows, in its shadow.
    let end = 1 - 0.46 * g * g;
    const under = f > end;
    if (under) {
      r++;
      f = 0;
      c = side(r);
      g = (frac(c) - 0.5) * 2;
      end = 1;
    }
    const up = f / end;
    if (q.d > (under ? 0 : lip * (0.3 + 0.7 * up))) return 0;
    const id = r * 7 + floor(c) * 13 + seed * 31;
    const dark = band ? band * (0.5 + 0.5 * sin(r * 1.15 + seed)) ** 2 : 0;
    return tone(HIDE, 0.5 + lvl - dark + q.ny * 0.16 + (h1(id, 5) - 0.5) * 0.2 - q.crease * 0.2 + (under ? -0.22 : up > 0.72 ? 0.13 : up < 0.2 ? -0.08 : 0));
  }

  /** The broad plates down her throat and belly, one lapped on the next. `s` runs across them. */
  function ladder(q, s, { len = 3, lip = 0.7 } = {}) {
    const f = frac(s / len);
    if (q.d > (f < 0.14 ? -0.15 : lip * (0.45 + 0.55 * f))) return 0;
    if (f < 0.14) return PLATE[0];
    return tone(PLATE, 0.5 + q.ny * 0.16 + q.nz * 0.12 + (h1(floor(s / len), 3) - 0.5) * 0.14 + (f > 0.76 ? 0.18 : 0) - q.crease * 0.2);
  }

  /** Horn, ringed at the root and pale at the point. */
  const hornOf = (rings, from = 0.06) => (q, t) => {
    const ring = t < 0.74 && frac(t * rings) < 0.26;
    if (q.d > (ring ? -0.22 : 0.12)) return 0;
    return tone(HORN, from + t * 0.9 + q.ny * 0.1 - (ring ? 0.14 : 0));
  };
  const claw = (q, t) => (q.d > 0 ? 0 : tone(HORN, 0.3 + t * 0.66 + q.ny * 0.1));
  const tooth = (q, t) => (q.d > 0 ? 0 : tone(TEETH, 0.3 + t * 0.6 + q.ny * 0.15));
  /** The blade's face: brown in the root and cream at the tip, with a midrib and veins running up from it like a leaf's. */
  function bladeOf(q) {
    const { y, h, z, back, top, h: tall } = q.shape;
    if (top < y + h && q.y > top + (vnoise(0, q.y * 0.4, q.z * 1.1, 14) - 0.5) * tall * 0.34) return 0;
    const t = clamp01((q.y - y) / h);
    const off = q.z - z + back * t * 1.1;
    const rib = abs(off) < 0.42;
    const veined = frac((q.y - abs(off) * 0.8) / 1.7) < 0.28;
    if (q.d > (rib ? 0.25 : veined ? -0.2 : 0)) return 0;
    return tone(HORN, 0.24 + t * 0.62 + (rib ? 0.1 : veined ? -0.14 : 0) + (h1(floor(q.y * 0.6), 15) - 0.5) * 0.08);
  }

  /** What a leaf's skin looks like between two ribs: dark in the heart of it, bright toward the hem, gold along the edge. */
  function leafSkin(q, seed) {
    const { s, t, edge } = q.shape.at(q.x, q.y, q.z);
    if (edge < 0.36) return RIM;
    if (q.d > 0) return 0;
    const veined = frac((t * 9 - abs(s - 0.5) * 3)) < 0.2;
    return tone(LEAF, 0.16 + t * 0.62 + abs(s - 0.5) * 0.24 + (h1(floor(t * 9) + seed, 17) - 0.5) * 0.16 - (veined ? 0.2 : 0));
  }

  return { scales, ladder, hornOf, claw, tooth, bladeOf, leafSkin };
}
