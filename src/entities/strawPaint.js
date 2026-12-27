import { clamp01, path, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * What the Last Sheaf is made of, for the carving kit: threshed straw bound in twine, sackcloth, cast-off coats and their
 * patches, old felt, weathered wood, rusted iron, and the embers that burn in all of it. The Strawling
 * (src/entities/strawlingForm.js) and Grimthresh (src/entities/grimthreshForm.js) are made of it. The dyes are dark: the
 * game's light lifts them.
 */
const { sin, cos, abs, floor, max, hypot } = Math;

export const STRAW = [0x1f1306, 0x3a240a, 0x5c3b10, 0x7e5516, 0x9c6e1f, 0xb5872d, 0xc79d44];
export const SACK = [0x24190d, 0x3f2f1c, 0x5a452b, 0x745a38, 0x8b6f48, 0x9f8258, 0xb0966b];
export const TWINE = [0x1e150b, 0x3a2b18, 0x574328, 0x756040, 0x8d7852];
export const COAT = [0x140404, 0x260706, 0x3b0c0a, 0x51120e, 0x661a14, 0x7a271c];
export const LINING = [0x0c0808, 0x171010, 0x231918];
export const MUSTARD = [0x2e1d05, 0x523509, 0x77500e, 0x946918, 0xa87c28];
export const HOMESPUN = [0x0b0e14, 0x141a24, 0x1f2835, 0x2c3847, 0x3b495a, 0x4b5a6b];
export const FELT = [0x0a0705, 0x140e0a, 0x20170f, 0x2e2117, 0x3e2e20, 0x4e3b2a];
export const WOOD = [0x120e0a, 0x221b14, 0x352b21, 0x4a3e31, 0x605243, 0x776857];
export const RUST = [0x170a05, 0x2c1308, 0x47200d, 0x633014, 0x7c441f];
export const EDGE = [0x3a3a3c, 0x5f6062, 0x8b8c8d, 0xb4b4b2];
/** Oiled canvas gone grey-brown, withies woven or bound, the rind of a gourd and its stalk, and cloth that was green. */
export const OILED = [0x0b0907, 0x17120d, 0x241c14, 0x33291e, 0x44372a, 0x564736];
export const WITHY = [0x120803, 0x231107, 0x38200e, 0x503016, 0x6a4320, 0x85592e];
export const GOURD = [0x210a02, 0x401603, 0x662606, 0x8c3a08, 0xae4f0c, 0xc66716];
export const STALK = [0x10150a, 0x1e2610, 0x303a18, 0x485224, 0x646a34];
export const GREEN = [0x0c120c, 0x162016, 0x213021, 0x2e402d, 0x3e523b];
export const BONE = [0x4a4030, 0x7a6c54, 0xa89878, 0xcabb9a];
export const CROW = [0x060606, 0x0c0b0b, 0x151415, 0x222126, 0x34343c];
/** Coals, from a dull one to a flame. */
export const EMBER = [0x5a0e02, 0xa82404, 0xe65008, 0xff8a1c, 0xffc850];

const lit = (q, more, o) => clamp01(shine(q, { base: 0.5, top: 0.2, front: 0.06, fold: 0.34, mottle: 0.08, size: 2, seed: 7, ...o }) + more);
/** Straw, lying the way `run` ('x', 'y' or 'z') goes: long streaks, light and dark, each a stalk or two wide. */
export function strawC(q, more = 0, run = 'y', ramp = STRAW) {
  const [a, b, c] = run === 'y' ? [q.x, q.z, q.y] : run === 'z' ? [q.x, q.y, q.z] : [q.y, q.z, q.x];
  const stalk = vnoise(a * 1.35, b * 1.35, c * 0.13, 41);
  return toneAt(ramp, lit(q, more + (stalk - 0.5) * 0.62 + (stalk > 0.7 ? 0.08 : 0)));
}
/** Sackcloth: broad soft tones, darker where it is creased, a pulled thread here and there. */
export function sackC(q, more = 0) {
  const pulled = vnoise(q.x * 0.5, q.y * 2.6, q.z * 0.5, 53) > 0.8 ? -0.14 : 0;
  return toneAt(SACK, lit(q, more + pulled + (vnoise(q.x * 0.5, q.y * 0.4, q.z * 0.5, 19) - 0.5) * 0.24, { fold: 0.42 }));
}
/** Twine: turns of it, wound across `run`. */
export const twineC = (q, more = 0, v = q.y) => toneAt(TWINE, lit(q, more + (floor(v * 2.6 + 40) % 2 ? 0.12 : -0.14)));
/** Old cloth, worn pale where it stands out: `ramp` its dye. */
export const wornC = (ramp, q, more = 0) => toneAt(ramp, lit(q, more + (vnoise(q.x * 0.8, q.y * 0.2, q.z * 0.8, 21) - 0.5) * 0.3 + (vnoise(q.x * 1.4, q.y * 1.4, q.z * 1.4, 33) > 0.74 ? 0.12 : 0), { fold: 0.4 }));
/** Weathered wood with its grain along `run`. */
export function woodC(q, more = 0, run = 'y') {
  const [a, b, c] = run === 'y' ? [q.x, q.z, q.y] : [q.y, q.z, q.x];
  const g = vnoise(a * 2.2, b * 2.2, c * 0.16, 61);
  return toneAt(WOOD, lit(q, more + (g - 0.5) * 0.5 + (g < 0.24 ? -0.16 : 0)));
}
/** Withies, each with its own tone, lying along `run`. */
export const withyC = (q, more = 0, run = 'y') => strawC(q, more, run, WITHY);
export const rustC = (q, more = 0) => toneAt(RUST, lit(q, more + (vnoise(q.x * 1.2, q.y * 1.2, q.z * 1.2, 71) - 0.5) * 0.4, { base: 0.5, top: 0.28 }));
/** A coal: `heat` 0 to 1. Its light is its own. */
export const emberC = (q, heat = 0.5) => toneAt(EMBER, clamp01(heat + (vnoise(q.x * 1.5, q.y * 1.5, q.z * 1.5, 83) - 0.5) * 0.7)) | GLOW;

/**
 * A patch sewn on flat to the side of something: how a point at (u, v) from its middle lies on one `w` by `h`: 0 off it,
 * 1 on it, 2 on one of the stitches that hold its edge.
 */
export function patchAt(u, v, w, h, turn = 0) {
  const [c, s] = [cos(turn), sin(turn)];
  const [a, b] = [u * c + v * s, v * c - u * s];
  const e = max(abs(a) - w, abs(b) - h);
  if (e > 0.42) return 0;
  const run = abs(a) - w > abs(b) - h ? b : a;
  if (e > -0.3) return floor(run * 1.1 + 20.5) % 2 ? 2 : e > 0.05 ? 0 : 1;
  return 1;
}
/** Loose ends of straw standing out round `c`: `n` of them, `out(i)` says which way each goes and how long: [dir, length, thickness]. */
export const wisps = (tag, c, n, out) => Array.from({ length: n }, (_, i) => {
  const [d, len, r = 0.46, from = [0, 0, 0]] = out(i);
  const l = hypot(...d) || 1;
  const at = (t, sag) => c.map((v, k) => v + from[k] + (d[k] / l) * len * t - (k === 1 ? sag : 0));
  return path(tag, [at(0, 0), at(0.55, 0), at(1, len * 0.07)], max(r, 0.46), 0.42, { hard: true });
});
