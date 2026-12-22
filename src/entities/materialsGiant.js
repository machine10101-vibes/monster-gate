import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';

/**
 * Catalog, bag and Exchange models for what the giants of the Titan's Fold and the cinderkin of the Emberdeep leave:
 * a square of giant's hide, a knucklebone, a King's tusk banded in copper; a lump of cinderstone, a living ember in
 * its cage of rock, and a magma heart turning in black glass.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.06;
const HIDE = { lo: 0x7a5636, mid: 0xb98a5e, hi: 0xd6a878, pale: 0xe6d2b0 };
const BONE = { lo: 0xb8ac8c, mid: 0xd9cfb4, hi: 0xf1e8d2 };
const COPPER = { lo: 0x8a4a22, mid: 0xc47234, hi: 0xe89a54 };
const CRUST = { lo: 0x161214, mid: 0x2a2224, hi: 0x54474a };
const FIRE = { deep: 0xc42a06, mid: 0xff6a12, hi: 0xffd66a, white: 0xfff4c8 };
const GLASS = { lo: 0x0e0a12, mid: 0x201828, hi: 0x4a4060 };

/** A square of giant's hide, rolled at one end and tied with a thong: brown outside, scraped pale within. */
function giantHide(mat) {
  const M = new VoxelModel(30, 12, 22);
  for (let x = 0; x < 20; x++)
    for (let z = 0; z < 18; z++) {
      const ragged = (x === 0 || z === 0 || z === 17) && hash3(x, 0, z, 6400) > 0.6;
      if (ragged) continue;
      M.set(x + 2, 1, z + 2, J(HIDE.pale, x, 0, z, 6401));
      M.set(x + 2, 2, z + 2, J(hash3(x >> 2, 0, z >> 2, 6402) > 0.7 ? HIDE.lo : hash3(x, 1, z, 6403) > 0.8 ? HIDE.hi : HIDE.mid, x, 1, z, 6404));
    }
  // The roll.
  for (let z = 0; z < 18; z++)
    for (let a = 0; a < 8; a++)
      for (let b = 0; b < 8; b++) {
        const d = Math.hypot(a - 3.5, b - 3.5);
        if (d > 4) continue;
        const tie = z === 4 || z === 13;
        M.set(a + 20, b + 1, z + 2, tie && d > 2.6 ? 0x3e2c1c : J(d > 2.8 ? HIDE.mid : Math.floor(d * 1.4) % 2 ? HIDE.pale : HIDE.lo, a, b, z, 6405));
      }
  return meshFrom(M, 15, 1, 11, mat, SZ);
}

/** A giant's knucklebone: a fist of yellowed bone, knobbed at both ends, with a throwing mark scratched in it. */
function giantKnuckle(mat) {
  const M = new VoxelModel(22, 16, 16);
  for (let x = -9; x <= 9; x++)
    for (let y = 0; y < 13; y++)
      for (let z = -6; z <= 6; z++) {
        const ax = Math.abs(x);
        const waist = 3.2 + Math.max(0, ax - 3) * 0.55;
        const yy = y - 6;
        const end = ax > 5 ? Math.hypot((ax - 6.5) / 3, yy / 6, z / 5.6) <= 1 || Math.hypot((ax - 6.5) / 3, (Math.abs(yy) - 3) / 3.4, z / 4) <= 1 : false;
        if (!end && Math.hypot(yy / waist, z / (waist * 0.9)) > 1) continue;
        if (ax > 9) continue;
        const mark = y >= 10 && ax < 2 && Math.abs(z) < 1 && Math.hypot(yy / waist, z / (waist * 0.9)) > 0.6;
        M.set(x + 11, y + 1, z + 8, mark ? 0x6a4a2a : J(y < 3 ? BONE.lo : hash3(x, y, z, 6410) > 0.78 ? BONE.hi : BONE.mid, x, y, z, 6411, 0.04));
      }
  return meshFrom(M, 11, 1, 8, mat, SZ);
}

/** A King's tusk: as long as a forearm, curving to its point, banded in hammered copper near the root. */
function kingTusk(mat) {
  const M = new VoxelModel(16, 34, 20);
  for (let k = 0; k <= 60; k++) {
    const t = k / 60;
    const cy = t * 29;
    const cz = Math.sin(t * 1.5) * 9 - 2;
    const r = 4.4 * (1 - t * 0.86) + 0.4;
    for (let x = -5; x <= 5; x++)
      for (let dy = -5; dy <= 5; dy++)
        for (let dz = -5; dz <= 5; dz++) {
          if (Math.hypot(x, dy, dz) > r) continue;
          const y = Math.round(cy + dy);
          const z = Math.round(cz + dz);
          if (y < 0 || y > 31) continue;
          const band = (t > 0.1 && t < 0.17) || (t > 0.24 && t < 0.28);
          const notch = t > 0.4 && t < 0.8 && dz > r - 1.2 && Math.floor(t * 30) % 3 === 0;
          M.set(x + 8, y + 1, z + 8, band ? J(Math.hypot(x, dy, dz) > r - 1 ? COPPER.mid : COPPER.lo, x, y, z, 6420) : notch ? BONE.lo : J(t < 0.08 ? BONE.lo : hash3(x, y, z, 6421) > 0.8 ? BONE.hi : BONE.mid, x, y, z, 6422, 0.04));
        }
  }
  return meshFrom(M, 8, 1, 8, mat, SZ);
}

/** A lump of cinderstone: black crust light as pumice, pitted, with a glow far down in its cracks. */
function cinderStone(mat) {
  const M = new VoxelModel(24, 18, 20);
  for (let y = 0; y < 15; y++)
    for (let x = -10; x <= 10; x++)
      for (let z = -8; z <= 8; z++) {
        const ty = (y - 6) / 8;
        const bump = hash3(x >> 1, y >> 1, z >> 1, 6430) * 0.32;
        const d = Math.hypot(x / 10, ty * (ty < 0 ? 1.3 : 1), z / 8) + bump;
        if (d > 1) continue;
        const pit = d > 0.72 && hash3(x, y, z, 6431) > 0.9;
        if (pit) continue;
        const crack = d > 0.5 && d < 0.9 && hash3(x >> 1, y, z >> 1, 6432) > 0.9;
        M.set(x + 12, y + 1, z + 10, crack ? ((x + y) % 2 ? FIRE.mid : FIRE.deep) : J(d > 0.8 ? (hash3(x, y, z, 6433) > 0.75 ? CRUST.hi : CRUST.mid) : CRUST.lo, x, y, z, 6434), crack);
      }
  return meshFrom(M, 12, 1, 10, mat, SZ);
}

/** A living ember: a coal that does not go out, in a cage of its own cooled rock. */
function livingEmber(mat) {
  const M = new VoxelModel(20, 22, 20);
  for (let y = 0; y < 19; y++)
    for (let x = -8; x <= 8; x++)
      for (let z = -8; z <= 8; z++) {
        const d = Math.hypot(x / 8, (y - 9) / 9.5, z / 8);
        if (d > 1) continue;
        if (d < 0.56) {
          M.set(x + 10, y + 1, z + 10, d < 0.22 ? FIRE.white : d < 0.4 ? FIRE.hi : (x + y + z) % 2 ? FIRE.mid : FIRE.deep, true);
          continue;
        }
        // The cage: ribs of rock up and round it, the ember showing between them.
        const a = Math.atan2(z, x);
        const rib = Math.abs((((a / (Math.PI / 3)) % 1) + 1) % 1 - 0.5) < 0.2 || y < 3 || y > 16 || Math.abs(y - 9) < 1;
        if (d > 0.78 && rib) M.set(x + 10, y + 1, z + 10, J(hash3(x, y, z, 6440) > 0.8 ? CRUST.hi : CRUST.mid, x, y, z, 6441));
      }
  return meshFrom(M, 10, 1, 10, mat, SZ);
}

/** A magma heart: a knot of molten rock that never cools, turning inside a shell of black glass, cracked with light. */
function magmaHeart(mat) {
  const M = new VoxelModel(22, 26, 22);
  for (let y = 0; y < 23; y++)
    for (let x = -10; x <= 10; x++)
      for (let z = -10; z <= 10; z++) {
        const ty = (y - 12) / 11;
        // A heart's shape: two lobes at the top drawn down to a point.
        const top = ty > 0 ? Math.min(Math.hypot((Math.abs(x) - 4.2) / 5.6, (ty - 0.25) / 0.72, z / 7), Math.hypot(x / 8.8, ty / 0.5, z / 7.6)) : Math.hypot(x / (9 * (1 + ty * 0.72)), 0, z / (7.6 * (1 + ty * 0.72))) + (ty < -0.96 ? 1 : 0);
        if (top > 1) continue;
        const core = Math.hypot(x / 6, (y - 13) / 7, z / 5);
        if (core < 1) {
          M.set(x + 11, y + 1, z + 11, core < 0.4 ? FIRE.white : core < 0.7 ? FIRE.hi : (x + y + z) % 2 ? FIRE.mid : FIRE.deep, true);
          continue;
        }
        const crack = hash3(x >> 1, y >> 1, z >> 1, 6450) > 0.82;
        M.set(x + 11, y + 1, z + 11, crack ? ((x + z) % 2 ? FIRE.mid : FIRE.hi) : J(hash3(x, y, z, 6451) > 0.8 ? GLASS.hi : top > 0.8 ? GLASS.mid : GLASS.lo, x, y, z, 6452), crack);
      }
  return meshFrom(M, 11, 1, 11, mat, SZ);
}

export const GIANT_MATERIALS = {
  gianthide: giantHide,
  giantknuckle: giantKnuckle,
  urgothtusk: kingTusk,
  cinderstone: cinderStone,
  livingember: livingEmber,
  magmaheart: magmaHeart,
};
