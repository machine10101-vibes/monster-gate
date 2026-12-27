import { EMBER, IRON, riveted } from './dwarfForm.js';
import { metal } from './manForm.js';
import { crackAt, edged, steel } from './plateForm.js';

/**
 * What the dwarfs of the Blackrock Delve have in common (src/entities/ironbreakerForm.js, arbalestForm.js): blued plate rimmed
 * and riveted with bronze, beards as black as coal, and the Delve's mark, a black mountain split by fire.
 */
const { abs, max } = Math;

export const BLUED = [0x090c13, 0x111924, 0x1b2737, 0x2a3b4f, 0x435a70, 0x7f98a8];
export const BRONZE = [0x2a1607, 0x522f0d, 0x7f4f1a, 0xa46c28, 0xc48c42, 0xdcb06a];
export const COAL = [0x08070a, 0x121116, 0x201e25, 0x34313a, 0x504c57, 0x7d7884];

export const blue = (q, more = 0) => steel(BLUED, q, more);
export const black = (q, more = 0) => steel(IRON, q, more - 0.1);
export const bronze = (q, more = 0) => metal(BRONZE, q, more);
/** Blued plate with a bronze rim and rivets inside it. */
export const edge = (q, w = 0.55, u = q.y) => edged(q, (p, m) => (riveted(q, u, { step: 2.6 }) ? bronze(q, 0.12) : blue(p, m)), bronze, w);

/** The mark: a mountain with a shoulder on either side of it, split by fire from its peak to its foot. `u` across, `v` up from its foot, `r` how big. */
export const peak = (u, v, r = 1) => max(-v, v - max(5.4 * r - 1.5 * abs(u), 3.2 * r - 1.5 * abs(abs(u) - 2.3 * r)));
const SPLIT = [{ pts: [[0, 5.2], [0.55, 4.1], [-0.5, 3], [0.45, 1.9], [-0.35, 0.9], [0.1, -0.2]], w0: 0.22, w1: 0.6 }];
/** Its colour, or 0 beside it. */
export const mark = (q, u, v, r = 1) => {
  const d = peak(u, v, r);
  if (d > 0) return 0;
  const c = crackAt(SPLIT, u / r, v / r);
  if (c < 1) return EMBER[c < 0.5 ? 3 : 2];
  return d > -1.1 ? bronze(q, 0.12) : black(q, c < 2.2 ? -0.3 : -0.04);
};
