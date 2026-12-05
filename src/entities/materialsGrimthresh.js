import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';
import { GRIM } from '../data/grimthresh.js';

/**
 * Catalog, bag and Exchange models for the parts taken from Grimthresh, the Wicker Harvester, and his Strawlings:
 * a scorched rib of woven wicker, a hooked shard of rusted scythe iron, a rag of his patched coat, a carrion crow's
 * plume, a coal from the fire in his ribcage, a Strawling's bound sheaf and its stitched sackcloth face.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.06;
const G = GRIM;

/** A curved rib of woven wicker, scorched black along its inside curve. */
function wickerRib(mat) {
  const M = new VoxelModel(30, 14, 10);
  for (let i = 0; i <= 120; i++) {
    const t = i / 120;
    const a = Math.PI * (0.1 + t * 0.8);
    const cx = 15 + Math.cos(a) * 13;
    const cy = 1 + Math.sin(a) * 10;
    for (let k = -2; k <= 2; k++)
      for (let z = 2; z <= 7; z++) {
        const x = Math.round(cx + Math.cos(a) * k * 0.6);
        const y = Math.round(cy + Math.sin(a) * k * 0.6);
        if (x < 0 || x > 29 || y < 0 || y > 13) continue;
        const strand = (Math.round(t * 40 + z) & 1) === 0;
        const c = k < -1 ? (hash3(x, y, z, 2900) < 0.6 ? G.char : G.charHi) : strand ? G.wickerHi : (z === 2 || z === 7) ? G.wickerLo : G.wicker;
        M.set(x, y, z, J(c, x, y, z, 2901, 0.04));
      }
  }
  // Two bindings of twine round it.
  for (const t of [0.3, 0.7]) {
    const a = Math.PI * (0.1 + t * 0.8);
    for (let z = 1; z <= 8; z++) for (let k = -3; k <= 3; k++) {
      const x = Math.round(15 + Math.cos(a) * (13 + k * 0.6));
      const y = Math.round(1 + Math.sin(a) * (10 + k * 0.6));
      if ((z === 1 || z === 8 || Math.abs(k) === 3) && y >= 0 && y < 14) M.set(x, y, z, J(G.twine, x, y, z, 2902, 0.04));
    }
  }
  return meshFrom(M, 15, 6, 5, mat, SZ);
}

/** A hooked shard of rusted scythe iron, the inner edge honed bright. */
function reaperIron(mat) {
  const M = new VoxelModel(28, 22, 4);
  for (let i = 0; i <= 100; i++) {
    const t = i / 100;
    const a = -0.3 + t * 2.1;
    const cx = 4 + t * 18 + Math.sin(t * 2.2) * 2;
    const cy = 3 + Math.sin(a) * 6 + t * 8;
    const w = 4.2 * (1 - t ** 1.6) + 0.6;
    for (let d = 0; d <= w; d += 0.5) {
      const x = Math.round(cx - Math.sin(a) * d);
      const y = Math.round(cy + Math.cos(a) * d * 0.6);
      if (x < 0 || x > 27 || y < 0 || y > 21) continue;
      const edge = d > w - 1.1;
      for (let z = 1; z <= (edge ? 1 : 2); z++) {
        const h = hash3(x >> 1, y >> 1, z, 2903);
        M.set(x, y, z, edge ? G.edge : J(h > 0.65 ? G.rust : h < 0.2 ? G.rustLo : G.iron, x, y, z, 2904, 0.05));
      }
    }
  }
  return meshFrom(M, 14, 11, 2, mat, SZ);
}

/** A torn rag of the farmer's oiled coat, patched in rust red with a bone button still sewn on. */
function coatRag(mat) {
  const M = new VoxelModel(24, 26, 4);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 22; x++) {
      const rag = Math.abs(x - 11) / 10 + Math.abs(y - 12) / 13 + hash3(x >> 1, y >> 1, 0, 2905) * 0.25;
      if (rag > 1.05) continue;
      const fold = Math.round(Math.sin(x * 0.5) * 0.8 + 1);
      const patch = x >= 4 && x <= 10 && y >= 12 && y <= 19;
      const seam = patch && (x === 4 || x === 10 || y === 12 || y === 19) && (x + y) % 2 === 0;
      const c = seam ? G.stitch : patch ? G.patch : ((x + y) & 3) === 0 ? G.coatLo : hash3(x, y, 1, 2906) > 0.7 ? G.coatHi : G.coat;
      M.set(x + 1, y + 1, fold, J(c, x, y, fold, 2907, 0.04));
    }
  for (const [x, y] of [[15, 8], [14, 8], [15, 9], [14, 9]]) M.set(x, y, 3, x === 14 && y === 9 ? G.stitch : G.button);
  return meshFrom(M, 12, 13, 2, mat, SZ);
}

/** A carrion crow's plume: a long black feather with a violet sheen. */
function crowPlume(mat) {
  const M = new VoxelModel(16, 34, 4);
  for (let y = 0; y < 32; y++) {
    const t = y / 31;
    const bend = Math.round(Math.sin(t * 1.6) * 2);
    const half = t < 0.12 ? 0.5 : Math.sin(Math.min(1, (t - 0.12) * 1.25) * Math.PI * 0.55) * 5.6 * (1 - t * 0.35);
    for (let x = 0; x < 16; x++) {
      const dx = x + 0.5 - 8 - bend;
      if (Math.abs(dx) > half + 0.5) continue;
      const shaft = Math.abs(dx) < 0.8;
      const barb = ((Math.round(Math.abs(dx) * 0.8 + y)) % 3) === 0;
      const c = shaft ? (t < 0.15 ? G.beak : G.crowHi) : Math.abs(dx) > half - 1 ? G.crowSheen : barb ? G.crowHi : G.crow;
      M.set(x, y + 1, 1, J(c, x, y, 1, 2908, 0.04));
      if (shaft) M.set(x, y + 1, 2, G.crowLo + 0x020202);
    }
  }
  return meshFrom(M, 8, 16, 1, mat, SZ);
}

/** A coal from the fire in his ribcage: a glowing core cracking through a skin of grey ash. */
function wickerEmber(mat) {
  const M = new VoxelModel(18, 18, 18);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 18; x++)
      for (let z = 0; z < 18; z++) {
        const dx = x + 0.5 - 9, dz = z + 0.5 - 9, dy = y + 0.5 - 8;
        const lump = hash3(x >> 2, y >> 2, z >> 2, 2909) * 0.18;
        const d = Math.hypot(dx / 7.6, dy / 6.4, dz / 7) + lump;
        if (d > 1) continue;
        const crack = Math.abs(Math.sin(x * 0.9 + z * 0.6) + Math.sin(y * 1.1 - x * 0.4)) < 0.3;
        if (d > 0.82 && !crack) {
          M.set(x, y + 1, z, J(hash3(x, y, z, 2910) > 0.5 ? G.ash : G.charHi, x, y, z, 2911, 0.05));
          continue;
        }
        M.set(x, y + 1, z, d < 0.4 ? G.flameCore : d < 0.7 ? G.flameHi : G.flame, true);
      }
  return meshFrom(M, 9, 8, 9, mat, SZ);
}

/** A Strawling's sheaf: a bundle of straw bound in twine, ears of grain at its head. */
function strawSheaf(mat) {
  const M = new VoxelModel(16, 34, 16);
  for (let y = 0; y < 32; y++) {
    const waist = 4.6 - Math.sin(Math.min(1, y / 26) * Math.PI) * 1.4 + (y > 24 ? (y - 24) * 0.25 : 0);
    for (let x = 0; x < 16; x++)
      for (let z = 0; z < 16; z++) {
        const d = Math.hypot(x + 0.5 - 8, z + 0.5 - 8);
        if (d > waist) continue;
        if (y > 26 && hash3(x, y, z, 2912) > 0.55) continue;
        const band = y === 12 || y === 13;
        const c = band ? G.twine : y > 26 ? (hash3(x, y, z, 2913) > 0.5 ? G.grainHi : G.grain) : ((x + z * 3) % 4 === 0 ? G.strawLo : (x + z) % 3 === 0 ? G.strawHi : G.straw);
        M.set(x, y + 1, z, J(c, x, y, z, 2914, 0.04));
      }
  }
  return meshFrom(M, 8, 16, 8, mat, SZ);
}

/** A Strawling's face: a square of stitched sackcloth with two bone-button eyes and a sewn grin. */
function sackFace(mat) {
  const M = new VoxelModel(24, 24, 5);
  for (let y = 0; y < 22; y++)
    for (let x = 0; x < 22; x++) {
      const fray = (x === 0 || x === 21 || y === 0 || y === 21) && hash3(x, y, 0, 2915) > 0.5;
      if (fray) continue;
      const bulge = Math.round((1 - Math.hypot(x - 10.5, y - 10.5) / 15) * 2);
      const stitch = (y === 6 && x > 5 && x < 16 && (x & 1)) || ((x === 6 || x === 15) && y >= 5 && y <= 7);
      const c = stitch ? G.stitch : ((x + (y >> 1)) & 3) === 0 ? G.sackLo : hash3(x, y, 1, 2916) > 0.8 ? G.sackHi : G.sack;
      for (let z = 0; z <= bulge; z++) M.set(x + 1, y + 1, z, J(c, x, y, z, 2917, 0.04));
    }
  for (const cx of [7, 15]) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
    if (dx && dy) continue;
    M.set(cx + dx, 15 + dy, 3, dx === 0 && dy === 0 ? G.stitch : G.button);
  }
  return meshFrom(M, 12, 12, 2, mat, SZ);
}

export const GRIM_MATERIALS = {
  grimwicker: wickerRib,
  grimiron: reaperIron,
  grimrag: coatRag,
  grimplume: crowPlume,
  grimember: wickerEmber,
  grimsheaf: strawSheaf,
  grimsack: sackFace,
};
