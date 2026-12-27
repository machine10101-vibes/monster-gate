import { clamp01, path, toneAt, vnoise } from './giantForm.js';
import { lit, stud } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * What the demons of the Hellmaw are made of (src/entities/ravagerForm.js and those who come after it): hide the colour of
 * old blood that goes black down the back and the limbs, raw where it never healed; black horn; the iron of the gate they were
 * shut behind; and the fire of the pit, which is red to the heart of it. A unit is 0.042 m, and they face +z.
 */
const { abs, sin, sqrt } = Math;
export const PIT_U = 0.042;

export const HIDE = [0x140809, 0x261012, 0x3a1a1b, 0x502827, 0x683a36, 0x865349];
export const BLACKENED = [0x0d090c, 0x191116, 0x2a1c22, 0x3f2b31, 0x58403f];
export const RAW = [0x36090f, 0x5e131b, 0x8b242a, 0xb5433e, 0xdc7c66];
export const SCAR = [0x4c2a2a, 0x7c4a43, 0xa87062, 0xcf9c88];
export const KERATIN = [0x0c0a0c, 0x18141a, 0x292329, 0x40383c, 0x605450, 0x8c7a68, 0xbda888];
export const TEETH = [0x7a6040, 0xa88c60, 0xd0b888, 0xeadcb6, 0xfaf2dc];
export const GATE = [0x09090c, 0x14141a, 0x22232b, 0x343640, 0x4c505c, 0x6d7380, 0x9aa0a8];
export const RUST = [0x27120c, 0x452014, 0x66331e, 0x874a2a];
export const HAIR = [0x0b090a, 0x181314, 0x2a2121, 0x413432, 0x5e4c45];
export const LEATHER = [0x170e0b, 0x2a1a13, 0x43291d, 0x5e3c2a, 0x7c543b];

export const PALE = 0xffe2c4 | GLOW;
export const HOT = 0xff9a62 | GLOW;
export const FIRE = 0xff3e2c | GLOW;
export const BLOOD = 0xbe1622 | GLOW;
export const DIM = 0x640a16 | GLOW;
/** The fire of the pit, `h` 0 at its reddest to 1. */
export const hellish = (h) => (h > 0.86 ? PALE : h > 0.64 ? HOT : h > 0.38 ? FIRE : h > 0.17 ? BLOOD : DIM);

/** Hide: `burnt` 0 where it is red to 1 where it has gone black, `raw` where it was never skinned over, scarred across here and there. */
export function hideC(q, burnt = 0, more = 0, { raw = 0, scars = 1 } = {}) {
  if (q.d > 0) return 0;
  const { x, y, z } = q;
  const l = lit(q, more + (vnoise(x * 1.5, y * 0.4, z * 1.5, 603) - 0.5) * 0.14, { base: 0.5, top: 0.24, front: 0.08, fold: 0.42, mottle: 0.12, size: 1.8 });
  const s = burnt + (vnoise(x * 0.42, y * 0.42, z * 0.42, 604) - 0.5) * 0.5;
  if (raw > 0 && raw + (vnoise(x * 0.7, y * 0.7, z * 0.7, 605) - 0.5) * 0.4 > 0.5) return toneAt(RAW, l);
  // Long scars, all running the way a blade or a claw would have gone.
  if (scars && vnoise(x * 0.16, y * 0.16, z * 0.16, 606) > 0.6 && abs(vnoise(x * 0.5 + y * 0.44, y * 0.1, z * 0.5, 607) - 0.5) < 0.028 * scars) return toneAt(SCAR, l * 0.9);
  return toneAt(s > 0.55 ? BLACKENED : HIDE, l * (s > 0.55 ? 1 : 1.02));
}
/** Horn, claw, quill: black, ringed as it grew, and worn pale at the point. */
export const keratinC = (q, rings = 0, from = 0.1, to = 0.94) => {
  if (q.d > 0) return 0;
  const t = q.shape.along(q.x, q.y, q.z);
  return toneAt(KERATIN, clamp01(from + (to - from) * t ** 1.7 + q.ny * 0.14 + q.nz * 0.05 - (rings && t < 0.82 && (t * rings) % 1 < 0.3 ? 0.13 : 0) + (vnoise(q.x * 1.2, q.y * 1.2, q.z * 1.2, 608) - 0.5) * 0.14));
};
export const toothC = (q) => (q.d > 0 ? 0 : toneAt(TEETH, clamp01(0.26 + q.shape.along(q.x, q.y, q.z) * 0.8 + q.ny * 0.06)));
/** Iron off the gate: black, and rusted where it has been wet. */
export const gateC = (q, more = 0, rust = 0.7) => {
  if (q.d > 0) return 0;
  if (vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 609) > rust) return toneAt(RUST, lit(q, more + 0.08, { mottle: 0.2 }));
  return toneAt(GATE, lit(q, more, { base: 0.44, top: 0.3, front: 0.1, fold: 0.36, mottle: 0.14, size: 1.8 }));
};
/** Coarse black hair, `u` across the strands. */
export const hairC = (q, u, more = 0) => (q.d > 0 ? 0 : toneAt(HAIR, clamp01(lit(q, more, { base: 0.42, top: 0.3, front: 0.1, mottle: 0.08 }) + 0.17 * sin(u * 3.4) + 0.08 * sin(u * 7.1 + q.y * 0.3))));
export const leatherC = (q, more = 0) => (q.d > 0 ? 0 : toneAt(LEATHER, lit(q, more + (vnoise(q.x * 1.2, q.y * 1.2, q.z * 1.2, 610) > 0.66 ? 0.1 : 0), { mottle: 0.18, size: 1.4 })));
/** What the inside of a mouth is made of: wet and red, and lit from further in, `h` how near the fire is. */
export const gulletC = (q, h) => {
  if (q.d > 0) return 0;
  const k = h + (vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 611) - 0.5) * 0.34;
  return k > 0.3 ? hellish((k - 0.3) * 1.4) : toneAt(RAW, clamp01(k * 1.6 + 0.1));
};

/** How far the head of a bolt in a row of them stands up, and whether a point is on one. */
export const bolt = (u, v, step, r) => { const k = stud(u, v, step, r); return k < 1 ? 0.62 * r * sqrt(1 - k * k) : 0; };
export const isBolt = (u, v, step, r) => stud(u, v, step, r) < 1.05;

/** A tooth of a mouth that is an arc of a circle: `a` round it, its root at height `y`, `len` long (down if below zero), leaning out by `lean`. */
export const toothAt = ([cx, cz], [rx, rz], a, y, len, r, lean = 0.4, tag = 'tooth') => {
  const at = (k, dy) => [cx + sin(a) * (rx + k), y + dy, cz + Math.cos(a) * (rz + k)];
  return path(tag, [at(-0.2, -len * 0.12), at(lean, len * 0.5), at(lean * 0.6, len)], r, 0.22, { hard: true });
};
