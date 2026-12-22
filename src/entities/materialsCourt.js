import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';

/**
 * Catalog, bag and Exchange models for what the dark elves of the Sunless Court carry: a crescent clasp of their pale
 * silver, a folded length of shadowsilk, and a shard of the black sun the Dark Prince wears on his brow.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.06;
const SILVER = { lo: 0x7c8298, mid: 0xb0b6cc, hi: 0xe6eaf8 };
const SILK = { lo: 0x120c20, mid: 0x221638, hi: 0x38245a, edge: 0x8a4ae0 };
const SUN = { core: 0x08060e, body: 0x1a1030, rim: 0xb06aff, hot: 0xe6ccff };

/** A cloak clasp: a crescent moon of pale silver, horns up, with a violet stone set in its hollow. */
function moonClasp(mat) {
  const M = new VoxelModel(26, 26, 5);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const d = Math.hypot(x + 0.5 - 12, y + 0.5 - 11);
      const cut = Math.hypot(x + 0.5 - 12, y + 0.5 - 16.5);
      if (d > 11 || cut < 9.2) continue;
      const rim = d > 9.8 || cut < 10.2;
      for (let z = 0; z < (rim ? 2 : 3); z++) M.set(x + 1, y + 1, z + 1, J(rim ? SILVER.lo : z === 2 && (x + y) % 5 === 0 ? SILVER.hi : SILVER.mid, x, y, z, 6200, 0.035));
    }
  // The stone in the hollow of the crescent.
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.abs(x) + Math.abs(y) <= 2) M.set(13 + x, 9 + y, 4, Math.abs(x) + Math.abs(y) === 2 ? 0x6a34c8 : 0xc9a2ff, Math.abs(x) + Math.abs(y) < 2);
  return meshFrom(M, 13, 12, 2, mat, SZ);
}

/** A folded length of shadowsilk: three soft folds of black cloth with a violet selvedge. */
function shadowSilk(mat) {
  const M = new VoxelModel(30, 14, 22);
  for (let layer = 0; layer < 3; layer++) {
    const w = 26 - layer * 3;
    const d = 18 - layer * 2;
    const x0 = 2 + layer * 1.5;
    const z0 = 2 + layer;
    for (let x = 0; x < w; x++)
      for (let z = 0; z < d; z++) {
        const sag = Math.round(Math.sin((x / w) * Math.PI) * 1.2 + Math.sin(z * 0.9 + layer) * 0.4);
        const edge = z === 0 || z === d - 1;
        for (let t = 0; t < 2; t++) {
          const y = 1 + layer * 3 + sag + t;
          const c = edge ? SILK.edge : t ? ((x + z * 2) % 7 === 0 ? SILK.hi : SILK.mid) : SILK.lo;
          M.set(Math.round(x0 + x), y, Math.round(z0 + z), J(c, x, y, z, 6210 + layer, 0.04));
        }
      }
  }
  return meshFrom(M, 15, 1, 11, mat, SZ);
}

/** A shard of the black sun: a splinter of dead-black glass with a burning violet edge. */
function eclipseShard(mat) {
  const M = new VoxelModel(16, 34, 12);
  for (let y = 0; y < 32; y++) {
    const t = y / 31;
    const w = Math.max(0.6, 5.5 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) * (1 - t * 0.55));
    const lean = Math.round(t * 3);
    for (let x = -6; x <= 6; x++)
      for (let z = -4; z <= 4; z++) {
        const d = Math.abs(x) / w + Math.abs(z) / Math.max(0.6, w * 0.6);
        if (d > 1) continue;
        const rim = d > 0.72;
        const c = rim ? ((y + x) % 4 === 0 ? SUN.hot : SUN.rim) : d < 0.3 ? SUN.core : SUN.body;
        M.set(8 + x + lean, y + 1, 6 + z, rim ? c : J(c, x, y, z, 6220, 0.05), rim);
      }
  }
  return meshFrom(M, 9, 1, 6, mat, SZ);
}

export const COURT_MATERIALS = {
  moonsilver: moonClasp,
  shadowsilk: shadowSilk,
  eclipseshard: eclipseShard,
};
