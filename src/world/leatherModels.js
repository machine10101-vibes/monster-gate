/**
 * What a leatherworker carries (src/data/leather.js): a side of tanned leather, folded twice and tied with a thong, the
 * grain on the outside and the pale suede showing in the folds. Each in its beast's own colours: plain cowhide, bristled
 * boar, wolf with the ruff left on, scaled crocodile, striped rex, painted giant's hide and hellhide with its embers.
 * [model, size, ox, oy, oz], like every carried good (gatherModels.js goodsVoxels).
 */
import { VoxelModel, hash3, jitter, shade } from '../engine/voxel.js';
import { HIDE_LIST, leatherId } from '../data/leather.js';
import { leatherGrain } from '../entities/armorLeather.js';

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

function folded(h) {
  const L = h.look;
  const M = new VoxelModel(26, 14, 20);
  // Four layers, each a little askew, joined by the fold at the back.
  for (let k = 0; k < 4; k++) {
    const y0 = k * 3;
    const dx = [0, 1, 0, 1][k];
    const front = [18, 16, 17, 15][k];
    for (let z = 1; z < front; z++) for (let x = 2 + dx; x < 23 + dx; x++) {
      const corner = (x < 4 + dx || x > 20 + dx) && (z < 3 || z > front - 3) && hash3(x, k, z, 4) < 0.6;
      if (corner) continue;
      const g = leatherGrain(h, x, z, k);
      M.set(x, y0 + 1, z, J(L.accent, x, y0, z, 5, 0.04));
      M.set(x, y0 + 2, z, J(g.c, x, y0, z, 6, 0.04), !!g.glow);
    }
    if (k < 3) {
      const z = k % 2 ? front - 1 : 1;
      for (let x = 3 + dx; x < 22 + dx; x++) M.set(x, y0 + 3, z, J(shade(leatherGrain(h, x, y0, k).c, 0.86), x, y0, z, 7, 0.04));
    }
  }
  if (h.id === 'wolf') for (let x = 4; x < 24; x++) for (let z = 1; z < 5; z++) if (hash3(x, 0, z, 8) > 0.35) M.set(x, 12, z, J(hash3(x, 1, z, 8) > 0.5 ? L.trim : L.accent, x, 12, z, 9));
  if (h.id === 'boar') for (let z = 2; z < 14; z++) if (z % 2) M.set(13, 12, z, J(L.trim, 13, 12, z, 9));
  if (h.id === 'giant') for (let x = 7; x < 20; x++) for (let z = 4; z < 13; z++) {
    const d = Math.hypot((x - 13) / 1.4, z - 8);
    if ((d > 3 && d < 4.1) || d < 1.2) M.set(x, 11, z, J(L.trim, x, 11, z, 9));
  }
  // Tied both ways with a thong, its two ends loose on top.
  const thong = (x, y, z) => M.set(x, y, z, J(h.id === 'cow' || h.id === 'boar' ? L.trim : 0x5a3a22, x, y, z, 10));
  for (const x of [7, 8, 18, 19]) {
    for (let z = 1; z < 18; z++) for (let y = 13; y > 0; y--) if (M.has(x, y, z)) { thong(x, y + 1 > 13 ? 13 : y, z); break; }
    for (let y = 0; y < 12; y++) thong(x, y, 18);
  }
  return [M, 0.05, 13, 0, 10];
}

export const LEATHER_MODELS = Object.fromEntries(HIDE_LIST.map((h) => [leatherId(h.id), () => folded(h)]));
