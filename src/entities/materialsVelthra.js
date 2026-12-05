import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';
import { VEL } from '../data/velthra.js';
import { curvedClaw } from './materialsJungle.js';

/**
 * Catalog, bag and Exchange models for the parts taken from Velthra, the Briar Queen, and her Thornlings:
 * lapped elm bark with moss in the seams, blackthorn scythe blades red at the root, gold-veined wing-leaves,
 * crimson blooms, beads of glowing heartsap, briar canes and glowing thornling seeds.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.06;

/** A slab of elm bark: lapped ridged plates, silver on the crowns, moss in the fissures. */
function barkSlab(mat) {
  const M = new VoxelModel(22, 26, 8);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 20; x++) {
      const ex = Math.abs(x + 0.5 - 10) / 9.5;
      const ey = Math.abs(y + 0.5 - 12) / 11.5;
      if (ex ** 4 + ey ** 4 > 1 + Math.sin(x * 1.3 + y) * 0.06) continue;
      const lap = (y + Math.round(Math.sin(x * 0.7) * 1.2)) % 6;
      const fissure = (x + Math.round(Math.sin(y * 0.4) * 1.5)) % 5 === 0;
      const top = fissure ? 2 : 3 + (lap > 2 ? 1 : 0);
      for (let z = 0; z <= top; z++) {
        let c = z < top ? VEL.barkLo : lap === 5 ? VEL.barkSilver : lap === 0 ? VEL.thorn : hash3(x, y, z, 2600) > 0.7 ? VEL.barkMid : VEL.bark;
        if (z === top && fissure) c = hash3(x, y, z, 2601) < 0.6 ? VEL.moss : VEL.mossLo;
        M.set(x + 1, y + 1, z, J(c, x, y, z, 2602, 0.04));
      }
    }
  return meshFrom(M, 11, 13, 3, mat, SZ);
}

/** A wing-leaf: a long translucent green blade veined in gold, with a midrib and branching veins. */
function wingLeaf(mat) {
  const M = new VoxelModel(20, 32, 4);
  for (let y = 0; y < 30; y++) {
    const t = y / 29;
    const half = Math.sin(Math.min(1, t * 1.05) * Math.PI) * 8 + 0.5;
    for (let x = 0; x < 20; x++) {
      const dx = x + 0.5 - 10;
      if (Math.abs(dx) > half) continue;
      const mid = Math.abs(dx) < 0.8;
      const branch = Math.abs(Math.abs(dx) * 0.7 - ((y + 2) % 6)) < 0.6 && Math.abs(dx) < half - 1;
      const edge = Math.abs(dx) > half - 1;
      const c = mid ? VEL.veinHi : branch ? VEL.vein : edge ? VEL.wingLo : hash3(x, y, 0, 2603) > 0.75 ? VEL.wingHi : VEL.wing;
      M.set(x, y + 1, 1, J(c, x, y, 1, 2604, 0.04), mid);
      if (mid) M.set(x, y + 1, 2, J(VEL.vein, x, y, 2, 2605, 0.03));
    }
  }
  for (let y = 0; y < 3; y++) M.set(10, y, 1, VEL.barkMid);
  return meshFrom(M, 10, 15, 1, mat, SZ);
}

/** A full-blown rose: layered crimson petals pale at the lip around a glowing sap heart, on a short thorned stem. */
function crimsonBloom(mat) {
  const M = new VoxelModel(22, 22, 22);
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 22; x++)
      for (let z = 0; z < 22; z++) {
        const dx = x + 0.5 - 11, dz = z + 0.5 - 11;
        const r = Math.hypot(dx, dz);
        const a = Math.atan2(dz, dx);
        // Five petals, opening outward and upward; inner rings stand taller.
        const lobe = 8.5 + Math.cos(a * 5 + y * 0.35) * 1.4;
        if (r > lobe - y * 0.35 || r < 0.5) continue;
        const ring = (Math.round(r * 0.9 + a * 1.6 + y * 0.5) % 3) === 0;
        if (!ring && r > 2.5 && y > 1 && y < 10) continue;
        const heart = r < 2.4 && y > 6;
        const lip = r > lobe - y * 0.35 - 1.2;
        M.set(x, y + 4, z, heart ? (y > 9 ? VEL.sapHi : VEL.sap) : J(lip ? VEL.petalHi : y < 3 ? VEL.petalLo : VEL.petal, x, y, z, 2606, 0.04), heart);
      }
  for (let y = 0; y < 5; y++) for (const [x, z] of [[10, 10], [11, 10], [10, 11], [11, 11]]) M.set(x, y, z, J(VEL.mossLo, x, y, z, 2607));
  M.set(12, 2, 11, VEL.thorn);
  for (const [x, z] of [[6, 11], [16, 10], [11, 5], [10, 16]]) M.set(x, 4, z, VEL.leaf);
  return meshFrom(M, 11, 8, 11, mat, SZ);
}

/** A bead of glowing amber sap, a drip trailing off its base and a fleck of bark caught inside. */
function heartsap(mat) {
  const M = new VoxelModel(18, 22, 18);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 18; x++)
      for (let z = 0; z < 18; z++) {
        const dx = x + 0.5 - 9, dz = z + 0.5 - 9, dy = y + 0.5 - 9;
        const r = y < 9 ? 7 : 7 - (y - 9) * 0.62;
        if (Math.hypot(dx, dz) > Math.sqrt(Math.max(0, r * r - (y < 9 ? dy * dy * 0.85 : 0)))) continue;
        const d = Math.hypot(dx, dy * 0.8, dz) / 8;
        const glint = (x + y * 2 + z) % 9 === 0 && d > 0.6;
        M.set(x, y + 1, z, glint ? 0xffffff : d < 0.4 ? VEL.sapHi : d < 0.75 ? VEL.sap : VEL.sapLo, true);
      }
  for (const [x, y, z] of [[8, 9, 9], [9, 10, 8], [9, 9, 9]]) M.set(x, y, z, VEL.barkLo);
  return meshFrom(M, 9, 10, 9, mat, SZ);
}

/** A twisted cane of living briar studded with red thorns. */
function briarCane(mat) {
  const M = new VoxelModel(18, 34, 18);
  for (let y = 0; y < 32; y++) {
    const cx = 9 + Math.sin(y * 0.3) * 3, cz = 9 + Math.cos(y * 0.22) * 2;
    for (let x = 0; x < 18; x++)
      for (let z = 0; z < 18; z++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (d > 1.8) continue;
        M.set(x, y + 1, z, J((y + x) % 4 === 0 ? VEL.barkMid : d > 1.2 ? VEL.leafLo : VEL.mossLo, x, y, z, 2608, 0.05));
      }
    if (y % 4 === 1) {
      const a = y * 1.7;
      for (let k = 2; k <= 4; k++) {
        const x = Math.round(cx + Math.cos(a) * k), z = Math.round(cz + Math.sin(a) * k);
        M.set(x, y + 1 + (k > 3 ? 1 : 0), z, k === 4 ? VEL.roseHi : k === 3 ? VEL.rose : VEL.thorn);
      }
    }
  }
  return meshFrom(M, 9, 16, 9, mat, SZ);
}

/** A thornling's seed: a glowing amber kernel in a husk of split briar. */
function thornlingSeed(mat) {
  const M = new VoxelModel(18, 22, 18);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 18; x++)
      for (let z = 0; z < 18; z++) {
        const dx = (x + 0.5 - 9) / 6, dz = (z + 0.5 - 9) / 6, dy = (y + 0.5 - 9) / 9;
        const d = Math.hypot(dx, dy, dz);
        if (d > 1) continue;
        const a = Math.atan2(dz, dx);
        const husk = d > 0.72 && Math.cos(a * 3) > -0.2;
        if (d > 0.72 && !husk) continue;
        M.set(x, y + 1, z, husk ? J(y > 15 ? VEL.thorn : VEL.barkMid, x, y, z, 2609, 0.05) : d < 0.4 ? VEL.sapHi : VEL.sap, !husk);
      }
  for (let y = 20; y < 22; y++) M.set(9, y, 9, VEL.leafHi);
  return meshFrom(M, 9, 10, 9, mat, SZ);
}

export const VELTH_MATERIALS = {
  briarbark: barkSlab,
  blackthorn: (mat) => curvedClaw(mat, { base: VEL.rose, tip: VEL.thornHi, claw: VEL.thorn, clawLo: VEL.thornLo }, 1.35, 1.7, 2610),
  queenwing: wingLeaf,
  crimsonbloom: crimsonBloom,
  heartsap,
  thornlingcane: briarCane,
  thornlingseed: thornlingSeed,
};
