import { MORROW as C } from '../data/morrowgaunt.js';
import { clamp01, plates, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * What the dead of the Antlered Barrow are made of: peat-black hide with the frost of age on it, old bone that the fire
 * inside lights from within, bronze gone green, funeral linen, and the grave-fire itself.
 */


export const PEAT = [0x080706, 0x100d0b, 0x1a1513, 0x271f1b, 0x392e28, 0x53453b];
export const ASH = [0x2b2925, 0x47433b, 0x676156, 0x8a8273, 0xb0a792];
export const BONE = [0x3b3223, 0x64583e, 0x8c7f60, 0xb3a787, 0xd4caac, 0xeee6cd];
export const BRONZE = [0x2c1c0b, 0x55391a, 0x855a2a, 0xb57f3f, 0xe2b070];
export const VERDI = [0x1d4236, 0x38705c, 0x5f9f88, 0x93cbb2];
export const LINEN = [0x1f1e1a, 0x37352d, 0x524e43, 0x716b5c, 0x958d7a];
export const IRON = [0x120e0c, 0x2a221c, 0x4a3d32, 0x74614e, 0xa58f76];
/** Bone and hide by the light of the fire behind them. */
export const LIT = [0x06291a, 0x0c4a2d, 0x178049, 0x3fc67c];
export const FIRE = [0x0a7a44, C.fireLo, 0x22cf6c, C.fire, 0x86ffb6, 0xd8ffe6].map((c) => c | GLOW);

const cracks = plates(3.4, 503, 1.5);

/** Hide drawn tight: hair lying in long streaks down it, grey where bone pushes at it. `worn` 0 to 1. */
export function hide(q, worn = 0, more = 0) {
  if (q.d > 0) return 0;
  const lvl = shine(q, { base: 0.44, top: 0.3, fold: 0.34, mottle: 0.1, size: 3, seed: 12 }) + more + (vnoise(q.x * 0.9, q.y * 0.22, q.z * 0.4, 501) - 0.5) * 0.24;
  return worn > 0.5 ? toneAt(ASH, clamp01(lvl - 0.12)) : toneAt(PEAT, clamp01(lvl));
}
/** One lock of hair: one shade, paler at its point. */
export function strand(q, ash = 0.7) {
  if (q.d > 0) return 0;
  const at = q.shape.along(q.x, q.y, q.z);
  return at > ash ? toneAt(ASH, clamp01(0.2 + (at - ash) * 1.2 + q.ny * 0.16)) : toneAt(PEAT, clamp01(0.16 + at * 0.42 + q.ny * 0.2));
}
/** Old bone: pale on top, brown in its cracks and folds. */
export function bone(q, more = 0, crack = true) {
  if (q.d > 0) return 0;
  if (crack && cracks(q.x, q.y, q.z).edge < 0.13) return BONE[1];
  return toneAt(BONE, clamp01(0.6 + q.ny * 0.24 + q.nz * 0.05 - q.crease * 0.5 + more + (vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 504) - 0.5) * 0.16));
}
/** Bronze from the grave, green in its hollows. */
export function bronze(q, more = 0) {
  if (q.d > 0) return 0;
  const n = vnoise(q.x * 0.45, q.y * 0.45, q.z * 0.45, 505);
  return n - q.ny * 0.1 + q.crease * 0.16 > 0.62 ? toneAt(VERDI, clamp01(0.4 + q.ny * 0.36)) : toneAt(BRONZE, clamp01(0.52 + q.ny * 0.32 - q.crease * 0.3 + more));
}
export const iron = (q) => (q.d > 0 ? 0 : toneAt(IRON, clamp01(0.5 + q.ny * 0.36 - q.crease * 0.24)));
export const linen = (q, more = 0) => (q.d > 0 ? 0 : toneAt(LINEN, clamp01(0.54 + q.ny * 0.2 - q.crease * 0.3 + more)));
/** Lit by the fire it lies against: brightest where it is nearest, `near` 0 to 1. */
export const lit = (q, near) => (q.d > 0 ? 0 : toneAt(LIT, clamp01(near)));
/** Fire: white at its heart, green out to its points. `at` 0 at the root of a flame to 1 at its tip. */
export const fire = (q, at) => (q.d > 0 ? 0 : FIRE[Math.max(0, 5 - Math.floor(clamp01(at) * 6))]);

