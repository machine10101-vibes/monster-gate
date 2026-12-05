import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';
import { SKY } from '../data/skyrend.js';
import { curvedClaw } from './materialsJungle.js';

/**
 * Catalog, bag and Exchange models for the parts taken from Skyrend, the Tempest Gryphon, and its Stormfledglings:
 * a folded pelt of silver tempest hide, a great slate pinion barred in white with lightning in its shaft, a hooked
 * gold talon, a copper crest-quill gone green at the root, a storm eye, a puff of grey down and a sheathed pinfeather.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.06;

/** A folded pelt of tempest hide: silver-grey fur dappled in slate, the hair standing up along its ridge. */
function tempestHide(mat) {
  const M = new VoxelModel(24, 24, 10);
  for (let y = 0; y < 22; y++)
    for (let x = 0; x < 22; x++) {
      const ex = Math.abs(x + 0.5 - 11) / 10.5;
      const ey = Math.abs(y + 0.5 - 11) / 10.5;
      if (ex ** 3 + ey ** 3 > 1 + Math.sin(x * 1.1 + y * 0.7) * 0.08) continue;
      const fold = y > 11 ? 2 : 0;
      const top = 2 + fold + (hash3(x, y, 0, 2700) > 0.75 ? 1 : 0);
      for (let z = 0; z <= top; z++) {
        const h = hash3(x >> 1, y >> 1, z, 2701);
        const c = z < top - 1 ? SKY.furLo : h > 0.82 ? SKY.slateMid : h > 0.55 ? SKY.furHi : SKY.fur;
        M.set(x + 1, y + 1, z, J(c, x, y, z, 2702, 0.04));
      }
      // The hair on end along the fold, crackling blue at its tips.
      if (y === 12 && x % 2 === 0) {
        M.set(x + 1, y + 1, top + 1, SKY.furHi);
        if (x % 6 === 0) M.set(x + 1, y + 1, top + 2, SKY.bolt, true);
      }
    }
  return meshFrom(M, 12, 12, 3, mat, SZ);
}

/** A great slate pinion barred in white, lightning crawling up its white shaft. */
function stormPlume(mat) {
  const M = new VoxelModel(16, 40, 4);
  for (let y = 0; y < 38; y++) {
    const t = y / 37;
    const w = (t < 0.12 ? t / 0.12 : 1) * (t > 0.75 ? Math.sqrt(Math.max(0, 1 - (t - 0.75) / 0.25)) : 1);
    const wr = w * 6.5;
    const wl = w * 3.4;
    for (let x = 0; x < 16; x++) {
      const dx = x + 0.5 - 6;
      if (dx > wr || -dx > wl) continue;
      const shaft = Math.abs(dx) < 0.8;
      if (shaft) {
        const bolt = y > 4 && y < 32 && y % 4 !== 0;
        M.set(x, y + 1, 1, bolt ? (y % 3 ? SKY.bolt : SKY.boltHi) : SKY.whiteHi, bolt);
        M.set(x, y + 1, 2, SKY.white);
        continue;
      }
      const bar = Math.floor((y - Math.abs(dx) * 0.6) / 3) % 2 === 0;
      const edge = dx > wr - 1 || -dx > wl - 1 || t > 0.9;
      const c = edge ? SKY.slateLo : bar ? (dx < 0 ? SKY.whiteLo : SKY.white) : dx < 0 ? SKY.slateMid : SKY.slate;
      M.set(x, y + 1, 1, J(c, x, y, 1, 2703, 0.04));
    }
  }
  for (let y = 0; y < 2; y++) M.set(6, y, 1, SKY.whiteLo);
  return meshFrom(M, 6, 20, 1, mat, SZ);
}

/** A copper crest-quill: green verdigris at the root, scorched at the tip, a spark caught on its point. */
function stormQuill(mat) {
  const M = new VoxelModel(14, 36, 14);
  for (let y = 0; y < 33; y++) {
    const cx = 7 + Math.sin(y * 0.09) * 2;
    const r = 2.6 - (y / 33) * 1.9;
    for (let x = 0; x < 14; x++)
      for (let z = 0; z < 14; z++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - 7);
        if (d > r) continue;
        const h = hash3(x, y >> 1, z, 2704);
        const c = y < 9 ? (h > 0.4 ? SKY.verdigris : SKY.copperLo) : y > 28 ? SKY.copperLo : y % 7 === 0 ? SKY.copperHi : h > 0.85 ? SKY.verdigris : SKY.copper;
        M.set(x, y + 1, z, J(c, x, y, z, 2705, 0.04));
      }
  }
  const tx = Math.round(7 + Math.sin(33 * 0.09) * 2);
  for (const [dx, dy, dz] of [[0, 0, 0], [1, 1, 0], [-1, 2, 0], [0, 2, 1]]) M.set(tx + dx, 34 + dy, 7 + dz, dy === 2 ? SKY.boltHi : SKY.bolt, true);
  return meshFrom(M, 7, 17, 7, mat, SZ);
}

/** A storm eye: a stone of storm-gold, clouds turning inside, lightning at its heart. */
function stormEye(mat) {
  const M = new VoxelModel(18, 18, 18);
  for (let y = 0; y < 18; y++)
    for (let x = 0; x < 18; x++)
      for (let z = 0; z < 18; z++) {
        const dx = x + 0.5 - 9, dy = y + 0.5 - 9, dz = z + 0.5 - 9;
        const d = Math.hypot(dx, dy * 1.1, dz) / 8;
        if (d > 1) continue;
        const swirl = Math.sin(Math.atan2(dz, dx) * 2 + d * 7 + dy * 0.3) > 0.55;
        const c = d < 0.25 ? SKY.boltHi : d < 0.42 ? SKY.bolt : swirl ? SKY.eyeHi : d > 0.86 ? SKY.gold : SKY.eye;
        M.set(x, y, z, c, d < 0.86);
      }
  return meshFrom(M, 9, 9, 9, mat, SZ);
}

/** A handful of Stormfledgling down: a soft grey puff with static snapping blue in it. */
function fledgeDown(mat) {
  const M = new VoxelModel(22, 16, 22);
  for (let y = 0; y < 14; y++)
    for (let x = 0; x < 22; x++)
      for (let z = 0; z < 22; z++) {
        const dx = x + 0.5 - 11, dy = y + 0.5 - 5, dz = z + 0.5 - 11;
        const lump = hash3(x >> 2, y >> 2, z >> 2, 2706) * 0.25;
        const d = Math.hypot(dx / 9, dy / 6, dz / 9);
        if (d > 1 - lump || (d > 0.7 && hash3(x, y, z, 2707) > 0.6)) continue;
        const h = hash3(x, y, z, 2708);
        M.set(x, y + 1, z, h > 0.985 ? SKY.boltHi : J(h > 0.6 ? SKY.cloudHi : h > 0.25 ? SKY.cloudMid : SKY.cloud, x, y, z, 2709, 0.05), h > 0.985);
      }
  return meshFrom(M, 11, 5, 11, mat, SZ);
}

/** A pinfeather still in its copper-red sheath, the tip split open in a spray of down and a spark. */
function staticPin(mat) {
  const M = new VoxelModel(12, 34, 12);
  for (let y = 0; y < 26; y++) {
    const r = y < 22 ? 1.8 - y * 0.02 : 1.4;
    for (let x = 0; x < 12; x++)
      for (let z = 0; z < 12; z++) {
        const d = Math.hypot(x + 0.5 - 6, z + 0.5 - 6);
        if (d > r) continue;
        M.set(x, y + 1, z, J(y < 4 ? SKY.whiteLo : (y + x) % 5 === 0 ? SKY.copperHi : SKY.copper, x, y, z, 2710, 0.04));
      }
  }
  // The split tip: slate barbs fanning, a spark between them.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    for (let s = 1; s <= 4; s++) M.set(Math.round(6 + Math.cos(a) * s * 0.8), 27 + s, Math.round(6 + Math.sin(a) * s * 0.8), s > 3 ? SKY.slateHi : SKY.slate);
  }
  for (let y = 28; y < 33; y++) M.set(6, y, 6, y > 30 ? SKY.boltHi : SKY.bolt, true);
  return meshFrom(M, 6, 17, 6, mat, SZ);
}

export const SKYR_MATERIALS = {
  tempesthide: tempestHide,
  stormplume: stormPlume,
  skyrtalon: (mat) => curvedClaw(mat, { base: SKY.goldLo, tip: SKY.goldHi, claw: SKY.gold, clawLo: SKY.goldLo }, 1.4, 1.8, 2711),
  stormquill: stormQuill,
  stormeye: stormEye,
  fledgedown: fledgeDown,
  staticpin: staticPin,
};
