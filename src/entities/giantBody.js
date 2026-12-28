import { VoxelModel, hash3 } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';

/* What the giants' bodies were first carved with, and the great wolf and the thing in the larder still are. */

/** Carves a part from a rule for every voxel, `K` of them to the unit: see `carve` in src/entities/piratePaint.js. */
export function carveAt(K, [x0, x1, y0, y1, z0, z1], fn) {
  const M = new VoxelModel(Math.ceil((x1 - x0) * K), Math.ceil((y1 - y0) * K), Math.ceil((z1 - z0) * K));
  for (let z = 0; z < M.sz; z++) for (let y = 0; y < M.sy; y++) for (let x = 0; x < M.sx; x++) {
    const c = fn(x0 + (x + 0.5) / K, y0 + (y + 0.5) / K, z0 + (z + 0.5) / K);
    if (c) M.set(x, y, z, c & 0xffffff, (c & GLOW) !== 0);
  }
  return { M, ox: -x0 * K, oy: -y0 * K, oz: -z0 * K, res: K, flat: true };
}

/** A hem torn into tongues: `n` of them round the body, cut up to `cut` units into `len`. */
export const ragged = (len, n, cut, seed) => (a) => {
  const u = ((a + Math.PI) / (Math.PI * 2)) * n;
  const i = Math.floor(u);
  const f = Math.abs(u - i - 0.5) * 2;
  return len - cut * (0.35 * hash3(i, 0, 0, seed) + 0.65 * f ** 1.6 * (0.5 + 0.5 * hash3(i, 1, 0, seed)));
};
