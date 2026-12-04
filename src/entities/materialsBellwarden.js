import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';
import { BELL } from '../data/bellwarden.js';
import { curvedClaw } from './materialsJungle.js';

/**
 * Catalog, bag and Exchange models for the parts cut from Bellwarden, the Drowned Belfry, and its Shellscuttlers:
 * coral-red leg plate, a barnacled block of the belfry's stone, the cutting claw, a shard of the bell's verdigris
 * bronze, a pane of the windows' sea-green glass, a scuttler's salvaged shell and a brine gland.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.06;

/** A curved plate of crab armour: coral red with a bone-white rim and pale knobs. `rim` null leaves it bare. */
function crabPlate(mat, P, rim, seed, w = 9.5, h = 9) {
  const M = new VoxelModel(22, 22, 8);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 22; x++) {
      const dx = (x + 0.5 - 11) / w;
      const dy = (y + 0.5 - 10) / h;
      const d = Math.hypot(dx, dy * (dy > 0 ? 1 + Math.abs(dx) * 0.5 : 1));
      if (d > 1) continue;
      const edge = d > 0.84;
      const top = Math.max(1, Math.round(1 + (1 - d * d) * 4));
      const knob = !edge && hash3(x >> 1, y >> 1, 0, seed) > 0.86;
      const col = edge ? (rim ? (d > 0.93 ? rim.lo : rim.hi) : P.lo) : knob ? BELL.boneHi : d < 0.4 ? P.hi : P.mid;
      for (let z = 0; z <= top; z++) M.set(x, y + 1, z, J(z === top ? col : P.lo, x, y, z, seed + 1));
    }
  return meshFrom(M, 11, 11, 3, mat, SZ);
}

/** A block of the belfry's ashlar, sea-worn, crusted with barnacles on top and green weed at its foot. */
function belfryStone(mat) {
  const M = new VoxelModel(20, 16, 16);
  for (let y = 0; y < 13; y++)
    for (let x = 1; x < 19; x++)
      for (let z = 2; z < 14; z++) {
        const chip = (x < 2 || x > 17) && (z < 3 || z > 12) && y > 9;
        if (chip) continue;
        let c = hash3(x >> 2, y >> 2, z >> 2, 70) > 0.5 ? BELL.stone : BELL.stoneMid;
        if (y < 3 && hash3(x, y, z, 71) > 0.45) c = BELL.moss;
        if (y === 6) c = BELL.mortar;
        M.set(x, y, z, J(c, x, y, z, 72));
      }
  for (const [bx, bz] of [[5, 5], [12, 8], [8, 11], [15, 4], [4, 12]]) {
    for (let x = bx - 1; x <= bx + 1; x++) for (let z = bz - 1; z <= bz + 1; z++) M.set(x, 13, z, J(BELL.barnacle, x, 13, z, 73));
    M.set(bx, 14, bz, BELL.barnacleLo);
  }
  return meshFrom(M, 10, 6, 8, mat, SZ);
}

/** A shard of the great bell: a curved slab of bronze, green with verdigris, bright metal at the broken edge. */
function bellBronze(mat) {
  const M = new VoxelModel(24, 22, 14);
  for (let y = 0; y < 20; y++)
    for (let a = 0; a < 40; a++) {
      const ang = -0.9 + (a / 40) * 1.8;
      const r = 10 + y * 0.2;
      const x = Math.round(12 + Math.sin(ang) * r);
      const z = Math.round(1 + (1 - Math.cos(ang)) * r);
      const broken = y > 16 - Math.abs(Math.sin(a * 0.7)) * 4;
      if (broken) continue;
      const edge = y > 14 - Math.abs(Math.sin(a * 0.7)) * 4 || a < 2 || a > 37;
      for (let t = 0; t < 2; t++) M.set(x, y + 1, Math.min(13, z + t), J(edge ? BELL.bronzeHi : y === 3 || y === 4 ? BELL.bronze : hash3(x, y, a, 74) > 0.7 ? BELL.verdiHi : BELL.verdi, x, y, z, 75));
    }
  return meshFrom(M, 12, 8, 4, mat, SZ);
}

/** A pane of the belfry's window glass, lancet-shaped, in a lead frame, glowing sea-green. */
function tidelight(mat) {
  const M = new VoxelModel(16, 26, 4);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 16; x++) {
      const dx = Math.abs(x + 0.5 - 8);
      const arch = y > 15 ? Math.hypot(dx + 4, y - 15) <= 11.5 : true;
      if (dx > 7.5 || !arch) continue;
      const inner = dx < 6.2 && (y < 15 || Math.hypot(dx + 4, y - 15) <= 10) && y > 1;
      const lead = !inner || (y % 6 === 0) || Math.abs(x + 0.5 - 8) < 0.6;
      for (let z = 1; z < 3; z++) M.set(x, y + 1, z, lead ? J(BELL.iron, x, y, z, 76) : (x + y) % 5 === 0 ? BELL.glowHi : BELL.glow, !lead);
    }
  return meshFrom(M, 8, 10, 2, mat, SZ);
}

/** A scuttler's salvaged shell: a little brass lantern cage with its panes still lit. */
function scuttlerShell(mat) {
  const M = new VoxelModel(16, 20, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 2; x < 14; x++)
      for (let z = 2; z < 14; z++) {
        const ex = x === 2 || x === 13;
        const ez = z === 2 || z === 13;
        const ey = y < 2 || y > 13;
        if (ey) M.set(x, y, z, J(BELL.bronze, x, y, z, 77));
        else if (ex && ez) M.set(x, y, z, J(BELL.bronzeHi, x, y, z, 78));
        else if ((ex || ez) && y !== 8) M.set(x, y, z, BELL.glow, true);
        else if (ex || ez) M.set(x, y, z, J(BELL.bronze, x, y, z, 79));
      }
  for (let y = 16; y < 19; y++) for (let x = 6; x < 10; x++) for (let z = 6; z < 10; z++) if (y < 18 || (x === 7 || x === 8)) M.set(x, y, z, J(BELL.bronzeLo, x, y, z, 80));
  M.set(3, 12, 1, BELL.barnacle);
  M.set(12, 4, 14, BELL.barnacle);
  return meshFrom(M, 8, 2, 8, mat, SZ);
}

/** A brine gland: a pale, glistening sac with a sea-green glow inside. */
function brineGland(mat) {
  const M = new VoxelModel(18, 16, 18);
  for (let y = 0; y < 14; y++)
    for (let x = 0; x < 18; x++)
      for (let z = 0; z < 18; z++) {
        const d = Math.hypot((x + 0.5 - 9) / 7.5, (y + 0.5 - 6) / 6, (z + 0.5 - 9) / 6.5);
        if (d > 1) continue;
        const core = d < 0.5;
        M.set(x, y, z, core ? BELL.glow : J(d > 0.85 && hash3(x, y, z, 81) > 0.7 ? BELL.foam : (x + y) % 4 === 0 ? 0xc9826a : 0xb06a52, x, y, z, 82), core);
      }
  return meshFrom(M, 9, 0, 9, mat, SZ);
}

const CLAW = { base: BELL.coral, tip: BELL.boneHi, claw: BELL.bone, clawLo: BELL.boneLo };

export const BELL_MATERIALS = {
  coralplate: (mat) => crabPlate(mat, { lo: BELL.coralLo, mid: BELL.coral, hi: BELL.coralHi }, { lo: BELL.boneLo, hi: BELL.bone }, 83),
  belfrystone: belfryStone,
  bellclaw: (mat) => curvedClaw(mat, CLAW, 1.3, 1.1, 84),
  bellbronze: bellBronze,
  tidelight,
  scuttlershell: scuttlerShell,
  brinegland: brineGland,
};
