import { VoxelModel, hash2, hash3, clamp, valueNoise } from '../engine/voxel.js';
import { bundle } from './models.js';

/**
 * A drift the wind has laid: a low crescent with a long slope to windward and a short one to leeward, its horns
 * trailing off downwind. It is coloured as the ground it lies on, and its hem is broken into single voxels that
 * thin out, so it reads as a swell of that ground and not as a disc set down on it.
 */
export function buildDrift(seed, colour, spark = null) {
  const SX = 44;
  const SZ = 28;
  const M = new VoxelModel(SX, 4, SZ);
  const cx = SX / 2;
  const long = 15 + hash2(seed, 1, 61) * 5;
  const wide = 6.5 + hash2(seed, 2, 61) * 3;
  const tall = 2.1 + hash2(seed, 3, 61) * 1.1;
  const bend = 4 + hash2(seed, 4, 61) * 4;
  for (let z = 0; z < SZ; z++) {
    for (let x = 0; x < SX; x++) {
      const u = (x + 0.5 - cx) / long;
      // The crest curls downwind towards its ends.
      const crest = SZ * 0.4 + u * u * bend + (valueNoise(x * 0.16, seed * 7, 6101) - 0.5) * 3;
      const v = z + 0.5 - crest;
      const body = Math.max(0, 1 - u * u);
      const slope = v < 0 ? 1 + v / (wide * (0.5 + body * 0.5)) : 1 - v / (wide * 0.62 * (0.4 + body * 0.6));
      const h = tall * body ** 0.85 * clamp(slope, 0, 1) + (valueNoise(x * 0.3, z * 0.3, 6103 + seed) - 0.5) * 0.7;
      if (body <= 0 || slope <= 0) continue;
      if (h < 0.75 && hash2(x, z, 6105 + seed) > h * 1.25) continue;
      const top = clamp(Math.round(h), 1, 4);
      for (let y = 0; y < top; y++) M.set(x, y, z, colour(x, y, z, seed));
      if (spark && top === 1 && hash3(x, 0, z, seed + 9) > 0.99) M.set(x, 0, z, spark, true);
    }
  }
  return bundle([[M, 0.125, cx, 0, SZ / 2]]);
}
