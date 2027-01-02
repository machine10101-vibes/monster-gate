import { clamp01, toneAt, vnoise } from '../giantForm.js';
import { lit, metal, skinC } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { iron, leather, wool } from './squibPaint.js';

/**
 * What the company of the Midnight Carnival is made of, for the carving kit: striped and spotted cloth, spangles, greasepaint,
 * gilt, and the people under them. Dark to light, and painted low: the light of the game does the rest.
 */
export const RED = [0x1a0507, 0x380a0f, 0x5a1118, 0x7e1b21, 0xa03236, 0xc46064];
export const CREAM = [0x2e2719, 0x4c432e, 0x6e6247, 0x8f8262, 0xb0a381, 0xd2c6a6];
export const PLUM = [0x0f0815, 0x1f1128, 0x341d42, 0x4c2e5e, 0x6a477e, 0x9070a2];
export const TEAL = [0x04181a, 0x0a2e30, 0x13494a, 0x206867, 0x3a8c88, 0x68b4ae];
export const GILT = [0x221304, 0x472e0b, 0x704b13, 0x996e20, 0xc4953a, 0xf6d282];
export const NIGHT = [0x07060b, 0x110f18, 0x1d1a27, 0x2d293b, 0x443f56, 0x666080];
export const GREASE = [0x3c3630, 0x645c52, 0x8a8175, 0xaaa193, 0xc6beaf, 0xded7c8];
export const AMBER = [0x2c1204, 0x572608, 0x8a430f, 0xb8661c, 0xd98b38, 0xf2b868];
/** Somebody who is out of doors, and somebody who never is. */
export const TAN = [0x2e160c, 0x56301c, 0x80502f, 0xa16c45, 0xbc8a61, 0xd6aa84];
export const PALE = [0x36201a, 0x62423a, 0x8c6658, 0xac8674, 0xc6a490, 0xdcc2b0];
export const BROWN = [0x0e0805, 0x22130b, 0x392213, 0x54351e, 0x74502f, 0x9a7449];

const { abs, floor, hypot, sin } = Math;
export const tan = (q, more = 0) => skinC(TAN, q, more);
export const pale = (q, more = 0) => skinC(PALE, q, more);
/** The same as they look with the lights on them: there are no dark corners in it. */
export const oiled = (q, more = 0, ramp = TAN) => toneAt(ramp, lit(q, more, { base: 0.56, top: 0.16, front: 0.08, fold: 0.16, mottle: 0.05, size: 2.4 }));
export const gilt = (q, more = 0) => metal(GILT, q, more + (vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 901) > 0.74 ? -0.14 : 0));
/** Greasepaint: put on thick and not yesterday; it has crazed where he smiles. */
export const grease = (q, more = 0) => { const n = vnoise(q.x * 1.7, q.y * 1.3, q.z * 1.7, 903); return toneAt(GREASE, lit(q, more + (abs(n - 0.5) < 0.02 ? -0.16 : 0), { base: 0.55, top: 0.16, front: 0.1, fold: 0.44, mottle: 0.1, size: 1.8 })); };
const even = (v) => (floor(v) & 1) === 0;
/** Two cloths by turns along `u`, `w` of it to each. */
export const striped = (q, u, w, more = 0, A = RED, B = CREAM) => { const v = u / w; const e = abs(v - floor(v + 0.5)); return even(v) ? wool(A, q, more + (e < 0.07 ? -0.14 : 0.04)) : wool(B, q, more - 0.06 + (e < 0.07 ? -0.1 : 0)); };
/** Round spots on a cloth, `w` apart along `u` and `v`. */
export const spotted = (q, u, v, w, r, more = 0, A = PLUM, B = CREAM) => { const row = floor(v / w); const a = u / w + 0.5 * (row & 1); return hypot(a - floor(a) - 0.5, v / w - row - 0.5) < r ? wool(B, q, more - 0.06) : wool(A, q, more + 0.04); };
/** Spangles, sewn on in rows that lie over one another, `w` across: one here and there has the light. */
export function spangled(ramp, q, u, v, w, more = 0) {
  const row = floor(v / w);
  const a = u / w + 0.5 * (row & 1);
  const col = floor(a);
  const [x, y] = [a - col - 0.5, v / w - row];
  const r = hypot(x, y - 0.62);
  const n = vnoise(col * 3.1 + 0.5, row * 2.3 + 0.5, 4, 905);
  if (r > 0.56) return ramp[1];
  return toneAt(ramp, clamp01(lit(q, more + (n - 0.5) * 0.5 + 0.3 * (y - 0.5) * (1 - r), { base: 0.5, top: 0.2, front: 0.08, fold: 0.3, mottle: 0.04 }) + (n > 0.74 ? 0.26 : 0)));
}
/** A five-pointed star: below 1 inside it. */
export const star5 = (u, v, r) => { const a = Math.atan2(u, v); const k = (Math.PI * 2) / 5; const b = abs(a - k * floor(a / k + 0.5)); return (hypot(u, v) / r) * (Math.cos(b) + 1.35 * sin(b)); };
export { GLOW, iron, leather, wool };

/* ------------------------------ what a blow of theirs looks like (the shape of those in src/entities/grand/looks.js) ------------------------------ */

export const BOARDS = { stuff: 'rock', hi: 0xffe6b0, hue: 0xffc860, deep: 0x8a5a24, chips: [0x8a6440, 0xb08a58, 0x5c3e26], dust: 0xa8987c, mark: 0x3a2818 };
export const BULBS = { stuff: 'spark', hi: 0xfff0b8, hue: 0xffc860, deep: 0xb86a1c, chips: [0xfff0b8, 0xffc860, 0xff9a4a], dust: 0xa89c88, mark: 0x3a2a1c };
export const FLAMES = { stuff: 'fire', hi: 0xffe8a8, hue: 0xff8a2a, deep: 0xb83410, chips: [0xffd070, 0xff8a2a, 0xffc860], dust: 0x8c8078, mark: 0x2e2018 };
export const ROSE = { stuff: 'spark', hi: 0xffe0ee, hue: 0xff4a9a, deep: 0xa01e58, chips: [0xffa8cc, 0xff4a9a, 0xfff0b8], dust: 0xa89ca0, mark: 0x38222c };
