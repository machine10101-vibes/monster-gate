import { toneAt, vnoise } from '../giantForm.js';
import { cloth, hide, lit, metal } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * What the Dustvipers of the Dry Cistern are made of and dressed in, for the carving kit: green scales and a pale belly, copper gone
 * green in the joints, gold, sand cloth and plum silk, old brick, and venom, which is lit. (The colours are VIPER in src/data/lowBosses.js,
 * taken down for the light they stand in.)
 */
export const SCALE = [0x0a1a14, 0x173324, 0x285236, 0x427242, 0x6a9048, 0x9cba5c];
export const BELLY = [0x4c3c24, 0x7c6640, 0xa88e5c, 0xccb47a, 0xe6d6a2];
export const COPPER = [0x1e0c06, 0x46200e, 0x743c1c, 0xa25c30, 0xcc844a, 0xf2be86];
export const GOLD = [0x301c04, 0x62400c, 0x966818, 0xc8942e, 0xeac058, 0xfff0b4];
export const PLUM = [0x1a0614, 0x360c2a, 0x561640, 0x762858, 0x9c427a, 0xc474a4];
export const SAND = [0x46351f, 0x6e5836, 0x967c50, 0xba9f6c, 0xd8c290];
export const STEEL = [0x1a2024, 0x3a444a, 0x647278, 0x96a6a8, 0xc6d2d0, 0xf4fcf4];
export const TAN = [0x1a0f08, 0x342012, 0x52341e, 0x744e2e, 0x986e44];
/** What they wear at night, which is when they work. */
export const DUSK = [0x0d0a12, 0x18121f, 0x261d30, 0x362b42, 0x4a3c58];
export const BRICK = [0x2e160e, 0x54291a, 0x7a402a, 0x9a583c, 0xba7854, 0xd49a74];
export const STONE = [0x2c2822, 0x4a443a, 0x6c6454, 0x8e8470, 0xb0a68e, 0xd0c8b0];
export const GREEN = [0x123430, 0x23564e, 0x3a7c70, 0x5ea494];
export const VENOM = [0x3c7a18, 0x6cb422, 0x9ae03a, 0xc8f46a, 0xf0ffc0].map((c) => c | GLOW);

const { abs, floor, max } = Math;
/** 0 to 1 and back, once to each `step` of `v`. */
export const wave = (v, step = 1) => abs(v / step - floor(v / step) - 0.5) * 2;
/** Rows of scales `w` wide and `h` long, each lapped over the next one down (toward less `v`): 0 in the gap round one, 1 at the lit end of it. */
export function lapped(u, v, w, h) {
  const row = floor(v / h);
  const a = u / w + (row & 1) * 0.5;
  const x = (a - floor(a) - 0.5) * 2;
  const t = v / h - row;
  const edge = t - 0.42 * x * x;
  return edge < 0.06 ? 0 : 0.45 + 0.55 * max(0, 1 - edge * 1.1);
}
/** Snake's skin; `u` round it and `v` along it, in units. */
export const scaly = (q, u, v, more = 0, { ramp = SCALE, w = 1.7, h = 1.5, deep = 0.2 } = {}) => {
  const k = lapped(u, v, w, h);
  return toneAt(ramp, lit(q, more + (k ? (k - 0.7) * 0.3 : -deep), { base: 0.5, top: 0.26, front: 0.07, mottle: 0.16, size: 2.6 }));
};
/** The broad plates under it, one below another. */
export const belly = (q, v, more = 0, step = 1.5) => toneAt(BELLY, lit(q, more + (wave(v, step) > 0.72 ? -0.2 : 0), { base: 0.6, top: 0.18, front: 0.08, mottle: 0.06 }));
/** Copper, with the green in its folds. */
export const copper = (q, more = 0) => (q.crease > 0.7 && vnoise(q.x * 1.1, q.y * 1.1, q.z * 1.1, 411) > 0.62 ? toneAt(GREEN, lit(q, more)) : metal(COPPER, q, more));
/** A coat of copper scales. */
export const mail = (q, u, v, more = 0, ramp = COPPER, w = 1.7, h = 1.45) => {
  const k = lapped(u, v, w, h);
  if (!k) return vnoise(u * 0.7, v * 0.7, q.z * 0.7, 419) > 0.72 && ramp === COPPER ? GREEN[1] : ramp[0];
  return toneAt(ramp, lit(q, more + (k - 0.7) * 0.42, { base: 0.5, top: 0.3, front: 0.12, fold: 0.3, mottle: 0.14, size: 1.1 }));
};
export const gold = (q, more = 0) => metal(GOLD, q, more);
export const steel = (q, more = 0) => metal(STEEL, q, more);
export const plum = (q, more = 0) => cloth(PLUM, q, more, { base: 0.48, top: 0.26, front: 0.08, fold: 0.4 });
export const sand = (q, more = 0) => cloth(SAND, q, more, { base: 0.52, top: 0.24, front: 0.06, fold: 0.42 });
/** A strip of cloth wound round a limb: `v` along it, `u` round it. */
export const wound = (q, u, v, more = 0) => (wave(v + 0.28 * u, 1.7) > 0.8 ? SAND[0] : sand(q, more + 0.12 * (wave(v + 0.28 * u, 1.7) < 0.3 ? 1 : 0)));
export const dusk = (q, more = 0) => cloth(DUSK, q, more, { base: 0.5, top: 0.26, front: 0.06, fold: 0.4 });
export const tan = (q, more = 0) => hide(TAN, q, more);
/** Courses of brick with mortar between them; `u` along a course, `v` up through them. */
export function bricks(q, u, v, more = 0, { w = 3.2, h = 1.6, mortar = 0.3 } = {}) {
  const row = floor(v / h);
  const a = u / w + (row & 1) * 0.5;
  const at = [abs(a - floor(a) - 0.5) * w, abs(v / h - row - 0.5) * h];
  if (at[0] > w / 2 - mortar / 2 || at[1] > h / 2 - mortar / 2) return toneAt(STONE, lit(q, more - 0.16));
  return toneAt(BRICK, lit(q, more + (vnoise(floor(a) * 3.7, row * 2.3, 0.5, 431) - 0.5) * 0.42, { base: 0.5, top: 0.26, mottle: 0.12, size: 1.2 }));
}
export const stone = (q, more = 0) => toneAt(STONE, lit(q, more, { base: 0.5, top: 0.3, front: 0.08, mottle: 0.24, size: 1.5 }));
