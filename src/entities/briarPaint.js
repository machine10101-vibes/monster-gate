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
/** The Queen's own, which a red light makes blood of (src/entities/velthra.js). */
export const QUEEN = [0x480418, 0x7a0c2c, 0xaa2046, 0xd24a68, 0xf09aa2];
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

/** The same, flat the way `n` faces: a leaf that stands up, or hangs. */
export const leafBy = (p, to, wide, n) => {
  const s = path('leaf', [p, p.map((v, i) => (v + to[i]) / 2), to], 0.4, 0.3, { hard: true });
  const { along } = s;
  const l = Math.hypot(...n) || 1;
  const [nx, ny, nz] = n.map((v) => v / l);
  const [vx, vy, vz] = to.map((v, i) => v - p[i]);
  return { ...s, d: (x, y, z) => {
    const t = along(x, y, z);
    const [a, b, c] = [x - p[0] - vx * t, y - p[1] - vy * t, z - p[2] - vz * t];
    const k = a * nx + b * ny + c * nz;
    return (Math.sqrt(a * a + b * b + c * c + k * k * 6) - wide * Math.sin(Math.PI * Math.min(0.96, 0.14 + t * 0.84)) ** 0.8) * 0.5;
  } };
};

/* A rose's petals from the outside in: how many, how far round from the last ring's, how wide it is at the foot and at the lip, how high the lip stands,
   and how much it rolls over. */
const WHORLS = [[5, 0, 0.3, 1.02, 0.5, 0.5], [5, 0.63, 0.24, 0.7, 0.74, 0.24], [4, 0.2, 0.18, 0.42, 0.86, 0.06]];
/** An open rose standing at `p` along `d`, `r` from its middle to the lip of its outer petals. `at(x, y, z)`: { ring, lip (how far inside the lip), h, turn }. */
export function rose(tag, p, d, r) {
  const l = Math.hypot(...d) || 1;
  const w = d.map((v) => v / l);
  const u = Math.abs(w[1]) > 0.8 ? [1, 0, 0] : [w[2], 0, -w[0]];
  const k = u[0] * w[0] + u[1] * w[1] + u[2] * w[2];
  u.forEach((v, i) => { u[i] = v - k * w[i]; });
  const n = Math.hypot(...u);
  u.forEach((v, i) => { u[i] = v / n; });
  const v2 = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
  const out = { ring: 0, lip: 0, h: 0, turn: 0, d: 0 };
  const find = (x, y, z) => {
    const [a, b, c] = [(x - p[0]) / r, (y - p[1]) / r, (z - p[2]) / r];
    const h = a * w[0] + b * w[1] + c * w[2];
    const e = a * u[0] + b * u[1] + c * u[2];
    const f = a * v2[0] + b * v2[1] + c * v2[2];
    const far = Math.sqrt(e * e + f * f);
    const turn = Math.atan2(e, f);
    out.h = h;
    out.turn = turn;
    // The bud in the middle of it.
    out.d = Math.sqrt(e * e * 1.4 + f * f * 1.4 + (h - 0.6) ** 2 * 0.7) - 0.27;
    out.ring = 3;
    out.lip = 1;
    for (let i = 0; i < 3; i++) {
      const [many, by, foot, wide, high, rolls] = WHORLS[i];
      const leafy = Math.abs(Math.cos(((turn + by) * many) / 2)) ** 0.7;
      const lip = high * (0.72 + 0.28 * leafy);
      const t = Math.min(1, Math.max(0, h / high));
      const at = foot + (wide - foot) * (t ** 0.62) * (0.88 + 0.12 * leafy) + rolls * Math.max(0, t - 0.8) * 0.5;
      const m = Math.max((Math.abs(far - at) - 0.085) * 0.72, h - lip, -h);
      if (m < out.d) Object.assign(out, { d: m, ring: i, lip: (lip - h) / high });
    }
    return out;
  };
  return { tag, hard: true, d: (x, y, z) => find(x, y, z).d * r, at: find };
}
/** Paints it, from the folds, which are dark, to the lips. */
export function petals(q, ramp) {
  if (q.d > 0) return 0;
  const { ring, lip, h, turn } = q.shape.at(q.x, q.y, q.z);
  if (ring === 3) return ramp[tri(turn / (Math.PI * 2) + h * 1.7) < 0.3 ? 0 : h > 0.72 ? 3 : 2];
  if (lip < 0.11) return ramp[4];
  const fold = q.ny < -0.2 ? 1 : 0;
  return ramp[Math.max(0, (lip < 0.44 ? 3 : lip < 0.74 ? 2 : 1) - fold - (ring === 2 && lip > 0.3 ? 1 : 0))];
}
