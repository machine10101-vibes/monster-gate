import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';

/**
 * Catalog, bag and Exchange models for what the dark dwarfs of the Blackrock Delve carry: a bar of their black iron
 * with the hammer struck into it, a lump of slagglass with a coal still alive inside, and a heartcoal from the
 * crown of their King.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.06;
const IRON = { lo: 0x1c1d22, mid: 0x30323a, hi: 0x565a66 };
const FIRE = { deep: 0xc8380c, mid: 0xff7a1a, hi: 0xffd27a };
const GLASS = { lo: 0x0c0a10, mid: 0x1e1a26, hi: 0x4a4458 };

/** A bar of black iron, sides drawn in, with the Blackrock hammer struck into its top and still warm in the mark. */
function blackIron(mat) {
  const M = new VoxelModel(30, 10, 14);
  for (let y = 0; y < 7; y++) {
    const inset = Math.round(y * 0.45);
    for (let x = inset; x < 26 - inset; x++)
      for (let z = inset; z < 10 - inset; z++) {
        const edge = x === inset || x === 25 - inset || z === inset || z === 9 - inset;
        const top = y === 6;
        M.set(x + 2, y + 1, z + 2, J(top ? (edge ? IRON.mid : IRON.hi) : edge ? IRON.lo : IRON.mid, x, y, z, 6300, 0.04));
      }
  }
  // The hammer mark: a head across and a haft down, glowing in the stamp.
  for (let x = 10; x <= 15; x++) for (let z = 4; z <= 5; z++) M.set(x + 2, 7, z + 2, x === 10 || x === 15 ? FIRE.deep : FIRE.mid, true);
  for (let x = 16; x <= 20; x++) M.set(x + 2, 7, 6, x > 18 ? FIRE.deep : FIRE.mid, true);
  for (let x = 16; x <= 20; x++) M.set(x + 2, 7, 7, x > 18 ? FIRE.deep : FIRE.mid, true);
  return meshFrom(M, 15, 1, 7, mat, SZ);
}

/** A lump of slagglass: black glass run off the smelters, with a coal caught alive in the middle of it. */
function slagGlass(mat) {
  const M = new VoxelModel(22, 20, 20);
  for (let y = 0; y < 17; y++)
    for (let x = -9; x <= 9; x++)
      for (let z = -8; z <= 8; z++) {
        const ty = (y - 7.5) / 8.5;
        const bump = hash3(x >> 1, y >> 1, z >> 1, 6310) * 0.28;
        const d = Math.hypot(x / 9, ty * (ty < 0 ? 1.25 : 1), z / 8) + bump;
        if (d > 1) continue;
        if (d < 0.36) M.set(x + 11, y + 1, z + 10, d < 0.2 ? FIRE.hi : (x + y + z) % 2 ? FIRE.mid : FIRE.deep, true);
        else {
          // Cracks down to the coal let its light out.
          const crack = d < 0.8 && hash3(x, y >> 1, z, 6311) > 0.93;
          M.set(x + 11, y + 1, z + 10, crack ? FIRE.deep : J(d > 0.8 ? (hash3(x, y, z, 6312) > 0.8 ? GLASS.hi : GLASS.mid) : GLASS.lo, x, y, z, 6313, 0.05), crack);
        }
      }
  return meshFrom(M, 11, 1, 10, mat, SZ);
}

/** A heartcoal: a cut coal the size of a fist from the King's crown, banded in black iron and burning without burning down. */
function heartCoal(mat) {
  const M = new VoxelModel(18, 26, 18);
  for (let y = 0; y < 23; y++) {
    const t = y / 22;
    const w = 7 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) ** 0.7;
    for (let x = -8; x <= 8; x++)
      for (let z = -8; z <= 8; z++) {
        const d = (Math.abs(x) + Math.abs(z)) / Math.max(0.7, w * 1.25);
        if (d > 1 || Math.max(Math.abs(x), Math.abs(z)) > w) continue;
        const band = y === 7 || y === 8 || y === 15;
        if (band && d > 0.55) M.set(x + 9, y + 1, z + 9, J(y === 8 ? IRON.hi : IRON.mid, x, y, z, 6320, 0.04));
        else M.set(x + 9, y + 1, z + 9, d < 0.35 ? FIRE.hi : d < 0.7 ? FIRE.mid : (x + y + z) % 3 === 0 ? FIRE.mid : FIRE.deep, true);
      }
  }
  return meshFrom(M, 9, 1, 9, mat, SZ);
}

export const DELVE_MATERIALS = {
  blackiron: blackIron,
  slagglass: slagGlass,
  heartcoal: heartCoal,
};
