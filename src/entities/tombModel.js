import { hash3 } from '../engine/voxel.js';
import { both, ell, path, toneAt, vnoise } from './giantForm.js';

/**
 * The gold, the stones and the letters of the Tomb of Riddles, for its halls (src/world/tombStone.js, tombKit.js, tombGoods.js) and
 * for the Sphinx in it. Its guard have their own: src/entities/tombForm.js.
 */

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

export const GOLD = [0x5c380c, 0x8c5c14, 0xbc861e, 0xe2ae34, 0xfbd460, 0xfff0ac];
export const LAPIS = [0x0b1746, 0x142c74, 0x2044a2, 0x3664cc, 0x6692ea];
export const TURQ = [0x0e5a54, 0x1c867c, 0x2cc0b0, 0x82ecde];
export const CARN = [0x66180c, 0x9a2e18, 0xc84e2c, 0xec8656];
export const LINEN = [0x6c5c40, 0x90805c, 0xb6a47c, 0xd6c8a0, 0xeee4c6, 0xfcf7e4];

/* ------------------------------------------------------------ cloth, gold and stones ------------------------------------------------------------ */

export const gold = (q, more = 0) => toneAt(GOLD, 0.5 + q.ny * 0.3 + q.nz * 0.1 + more + (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 502) - 0.5) * 0.24);
const mod = (v, n) => ((v % n) + n) % n;

/**
 * A broad collar: rows of beads round the neck, `r` out from its edge (0 at the neck to 1 at the hem), `a` round it
 * in beads. Gold at both edges, drops along the hem.
 */
export function collarTone(r, a, more = 0) {
  const row = Math.min(4, Math.floor(r * 5));
  const f = mod(r * 5, 1);
  const bead = mod(a + (row % 2) * 0.5, 1);
  if (f < 0.16) return GOLD[1];
  if (row === 0) return toneAt(GOLD, 0.62 + more);
  if (bead < 0.16) return GOLD[1];
  if (row === 4) return bead > 0.3 && bead < 0.86 ? toneAt(GOLD, 0.7 + more) : TURQ[1];
  return toneAt([LAPIS, TURQ, CARN][row - 1], (row === 1 ? 0.56 : 0.62) + more);
}

/** Letters of the tomb: an eye, a wave, a reed, a bird's foot. True on the strokes; `u` across, `v` down, a glyph every 3. */
export function glyph(u, v, s = 0) {
  const i = Math.floor(v / 3);
  const f = mod(v, 3) - 1.5;
  const a = Math.abs(u);
  if (Math.abs(f) > 1.15) return false;
  const kind = Math.floor(hash3(i, s, 0, 521) * 5);
  if (kind === 0) return Math.abs(Math.hypot(u * 0.8, f * 1.3) - 0.9) < 0.3 || Math.hypot(u, f) < 0.3;
  if (kind === 1) return Math.abs(f - Math.abs(mod(u + 8, 1.6) - 0.8) * 0.9 + 0.3) < 0.3 && a < 1.3;
  if (kind === 2) return (Math.abs(u + 0.4) < 0.26) || (Math.abs(f + 0.7) < 0.3 && u > -0.4 && u < 0.9);
  if (kind === 3) return Math.abs(a - (f + 1) * 0.5) < 0.28 || a < 0.2;
  return (Math.abs(f) < 0.26 && a < 1.2) || (Math.abs(f - 0.8) < 0.26 && a < 0.7);
}

/** A scarab about `c`, `r` long: a boss for a belt, a brooch. Shapes, and the paint for them. */
export const scarabShapes = (c, r) => [
  ell('scarab', [c[0], c[1], c[2]], [r * 0.72, r * 0.86, r * 0.5]), ell('scarab', [c[0], c[1] + r * 0.86, c[2]], [r * 0.5, r * 0.3, r * 0.36]),
  ...both((k) => [0.5, 0, -0.5].map((y, i) => path('leg', [[c[0] + k * r * 0.5, c[1] + y * r, c[2]], [c[0] + k * r * 1.05, c[1] + (y + 0.2 * (1 - i)) * r, c[2]], [c[0] + k * r * 1.16, c[1] + (y + 0.34 * (1 - i) - 0.1) * r, c[2]]], r * 0.13, r * 0.08, { hard: true }))),
];
export function scarabPaint(q, c, r) {
  if (q.d > 0) return 0;
  if (q.tag === 'leg') return GOLD[3];
  const x = q.x - c[0];
  const y = q.y - c[1];
  if (Math.abs(x) < r * 0.08 && y < r * 0.4) return GOLD[4];
  if (Math.abs(y - r * 0.44) < r * 0.09) return GOLD[4];
  return toneAt(LAPIS, 0.55 + q.ny * 0.3 + q.nz * 0.1);
}
