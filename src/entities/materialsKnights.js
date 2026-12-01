import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';

/** Catalog, bag and loot-card models for the dust and ash the knights shed. */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.07;

/** A low heap of grains with a few bright specks on top. */
function pile(mat, lo, hi, speck, seed) {
  const M = new VoxelModel(16, 10, 16);
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < 16; x++) {
      for (let z = 0; z < 16; z++) {
        const d = Math.hypot(x + 0.5 - 8, z + 0.5 - 8) / (6.4 + hash3(x >> 1, 0, z >> 1, seed) * 1.2) + y / 5.4;
        if (d > 1) continue;
        M.set(x, y, z, J(hash3(x, y, z, seed + 1) > 0.5 ? hi : lo, x, y, z, seed, 0.06));
      }
    }
  }
  for (let i = 0; i < 16; i++) {
    const x = 3 + Math.floor(hash3(i, 1, 0, seed + 2) * 10);
    const z = 3 + Math.floor(hash3(i, 2, 0, seed + 2) * 10);
    for (let y = 8; y >= 0; y--) {
      if (M.has(x, y, z)) {
        M.set(x, y, z, speck, true);
        break;
      }
    }
  }
  return meshFrom(M, 8, 0, 8, mat, SZ);
}

export const KNIGHT_MATERIALS = {
  holydust: (mat) => pile(mat, 0xd9c27a, 0xf6e7a8, 0xffffff, 71),
  demonash: (mat) => pile(mat, 0x2c2a30, 0x4a4650, 0xff5a2a, 72),
};
