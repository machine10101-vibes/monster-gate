import { hash3 } from '../engine/voxel.js';
import { clamp01, joinForms, carveForm, toneAt, vnoise } from './giantForm.js';
import { lit } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * What the dead guard of the Tomb of Riddles are made of (src/entities/tombJackalForm.js and those who come after it): resin gone
 * black over what was skin, with the gold leaf still on it in places; linen wound round and round and written on; beads of lapis,
 * turquoise and carnelian; bronze gone green; and a lamp behind the eyes. A unit is TOMB_U metres, and they face +z.
 */
const { abs, atan2, floor, min, sin, PI } = Math;
export const TOMB_U = 0.034;

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

export const PITCH = [0x08070b, 0x131118, 0x211f29, 0x32303c, 0x484654, 0x666373, 0x918d9c];
export const LEAF = [0x5a360c, 0x8e5c16, 0xc08a24, 0xe6b440, 0xfbd76c, 0xfff2b8];
export const BLUE = [0x0a1440, 0x12276a, 0x1c3f9a, 0x305fc6, 0x6090ea];
export const TEAL = [0x0c4c48, 0x187a72, 0x2ab4a4, 0x7ee6d6];
export const RED = [0x54130a, 0x86260f, 0xb84424, 0xe07c4c];
export const CLOTH = [0x574a34, 0x7c6c4c, 0xa4926a, 0xc6b68c, 0xe2d6b0, 0xf6eed4];
export const WOUND = [0x2e2214, 0x4c3a22, 0x6e5838, 0x92794f, 0xb49a6e, 0xd2bc92];
export const GREEN = [0x122a26, 0x1f443c, 0x325f52, 0x4e8070, 0x7aa68e, 0xaecdb0];
export const BRONZE = [0x2e1c0c, 0x523216, 0x7c5024, 0xaa7636, 0xd6a45a, 0xf6d896];
export const STONE = [0x7a6a4c, 0xa08e6c, 0xc4b392, 0xe0d3b6, 0xf6eeda];
export const KOHL = 0x0b090f;
export const NOON = 0xfffbe6 | GLOW;
export const LAMP = 0xffdf7c | GLOW;
export const AMBER = 0xffae30 | GLOW;
export const EMBER = 0xc8600f | GLOW;
/** A lamp's light, `h` 0 at its edge to 1 at the wick. */
export const lamplit = (h) => (h > 0.7 ? NOON : h > 0.42 ? LAMP : h > 0.18 ? AMBER : EMBER);

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

export const mod = (v, n) => ((v % n) + n) % n;
export const goldC = (q, more = 0) => (q.d > 0 ? 0 : toneAt(LEAF, lit(q, more, { base: 0.52, top: 0.32, front: 0.12, fold: 0.4, mottle: 0.12, size: 1.4 })));

/** Resin poured over a body and gone hard: black, wet-looking along its upper edges, run into drips. `leaf` 0 to 1: how much of the gold on it is left. */
export function pitchC(q, more = 0, leaf = 0) {
  if (q.d > 0) return 0;
  const { x, y, z } = q;
  const run = vnoise(x * 1.3, y * 0.24, z * 1.3, 701);
  if (leaf > 0) {
    // Leaf, laid on in sheets, that has come off from the edges.
    const s = vnoise(x * 0.24, y * 0.24, z * 0.24, 702) + (vnoise(x * 1.1, y * 1.1, z * 1.1, 703) - 0.5) * 0.12;
    if (s > 1 - leaf) return s < 1.03 - leaf ? LEAF[1] : toneAt(LEAF, lit(q, more - 0.08, { base: 0.46, top: 0.3, front: 0.1, fold: 0.5, mottle: 0.1, size: 2 }));
  }
  const l = lit(q, more + (run - 0.5) * 0.2, { base: 0.42, top: 0.26, front: 0.1, fold: 0.42, mottle: 0.12, size: 2 });
  return toneAt(PITCH, run > 0.7 && q.ny > 0.2 ? l + 0.16 : l);
}

/** Linen wound round a limb in strips `pitch` wide, lapped, and gone in places: 0 there. It stands up to `th` proud. */
export function woundC(q, { ramp = WOUND, pitch = 2.3, seed = 711, th = 0.7, gone = 0.04, more = 0 } = {}) {
  const a = atan2(q.x, q.z) / (2 * PI);
  const s = q.y / pitch + a + sin(a * PI * 4 + q.y * 0.1) * 0.24;
  const i = floor(s);
  const f = s - i;
  const r = hash3(i, floor((a + 0.5) * 3), 0, seed);
  if (r < gone) return 0;
  if (q.d > th * (0.3 + 0.7 * f)) return 0;
  if (f < 0.2) return ramp[0];
  return toneAt(ramp, clamp01(0.46 + f * 0.28 + (r - 0.5) * 0.12 + q.ny * 0.12 + q.nz * 0.06 + more));
}

/** Rows of beads: `r` 0 at the inner edge to 1 at the outer, `a` round it from -PI to PI. Gold at the inside, drops along the hem. */
export function beadsC(r, a, more = 0, rows = 4) {
  const k = clamp01(r) * rows;
  const row = min(rows - 1, floor(k));
  if (k - row < 0.24 && row) return LEAF[1];
  if (!row) return toneAt(LEAF, 0.62 + more);
  const n = 12 + row * 4;
  const bead = mod((a / (2 * PI)) * n + (row % 2) * 0.5, 1);
  if (row === rows - 1) return bead > 0.36 ? toneAt(LEAF, 0.72 + more) : TEAL[1];
  return bead < 0.22 ? [BLUE, RED, TEAL][(row - 1) % 3][1] : toneAt([BLUE, RED, TEAL][(row - 1) % 3], 0.62 + more);
}

/** Bronze that has lain in the dark: green, and brown where a hand or a cloth still goes over it. */
export function bronzeC(q, more = 0, green = 0.6) {
  if (q.d > 0) return 0;
  const s = vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 713) * 0.7 + vnoise(q.x * 1.7, q.y * 1.7, q.z * 1.7, 714) * 0.3;
  const l = lit(q, more, { base: 0.48, top: 0.28, front: 0.12, fold: 0.4, mottle: 0.12, size: 1.4 });
  return toneAt(s < green ? GREEN : BRONZE, l);
}

/** Letters of the tomb: an eye, a wave, a reed, a bird's foot. True on the strokes; `u` across, `v` down, a letter every 3. */
export function letter(u, v, s = 0) {
  const i = floor(v / 3);
  const f = mod(v, 3) - 1.5;
  const a = abs(u);
  if (abs(f) > 1.15) return false;
  const kind = floor(hash3(i, s, 0, 521) * 5);
  if (kind === 0) return abs(Math.hypot(u * 0.8, f * 1.3) - 0.9) < 0.3 || Math.hypot(u, f) < 0.3;
  if (kind === 1) return abs(f - abs(mod(u + 8, 1.6) - 0.8) * 0.9 + 0.3) < 0.3 && a < 1.3;
  if (kind === 2) return abs(u + 0.4) < 0.26 || (abs(f + 0.7) < 0.3 && u > -0.4 && u < 0.9);
  if (kind === 3) return abs(a - (f + 1) * 0.5) < 0.28 || a < 0.2;
  return (abs(f) < 0.26 && a < 1.2) || (abs(f - 0.8) < 0.26 && a < 0.7);
}

/** `once`: the pieces there is one of; `both`: those made for either side, `P[k](side)`. */
export function joinTomb(P, once, both = ['arm', 'fore', 'hand', 'thigh', 'shin', 'foot'], u = TOMB_U) {
  const list = once.map((k) => [k, () => carveForm(P[k]())]);
  for (const k of both) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(P[k](s))]);
  return joinForms([], u, list);
}
