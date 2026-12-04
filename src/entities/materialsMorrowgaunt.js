import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';
import { MORROW as P } from '../data/morrowgaunt.js';
import { pelt, curvedClaw } from './materialsJungle.js';

/**
 * Catalog, bag and Exchange models for the parts taken from Morrowgaunt, the Barrow Stag, and its Gloamhounds:
 * mossy antler, old grave bone, peat-black hide, cracked barrow bronze, grey funeral shroud, the grave-green
 * spirit fire of its ribs, and the hounds' fangs and collar chains.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.06;

/** A forked tine of antler: a beam with two branches, moss in the crotch. */
function antlerTine(mat) {
  const M = new VoxelModel(26, 28, 8);
  const limb = (x0, y0, ang, len, r0, seed) => {
    for (let i = 0; i < len * 2; i++) {
      const t = i / (len * 2);
      const r = r0 * (1 - t * 0.6);
      const cx = x0 + Math.sin(ang + t * 0.4) * i * 0.5;
      const cy = y0 + Math.cos(ang + t * 0.4) * i * 0.5;
      for (let x = Math.floor(cx - r); x <= cx + r; x++)
        for (let y = Math.floor(cy - r); y <= cy + r; y++)
          for (let z = 4 - Math.ceil(r); z <= 3 + Math.ceil(r); z++) {
            if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy, z + 0.5 - 4) > r) continue;
            const ring = (i >> 1) % 5 === 0;
            M.set(x, y, z, J(t > 0.85 ? P.boneHi : ring ? P.boneLo : P.bone, x, y, z, seed));
          }
    }
  };
  limb(8, 1, 0.15, 24, 2.6, 80);
  limb(10, 10, 0.95, 12, 1.8, 81);
  limb(11, 17, -0.35, 9, 1.4, 82);
  for (let x = 7; x < 14; x++) for (let y = 7; y < 13; y++) if (hash3(x, y, 0, 83) > 0.45) M.set(x, y, 6, J(hash3(x, y, 1, 84) > 0.5 ? P.moss : P.mossHi, x, y, 6, 85));
  return meshFrom(M, 12, 13, 4, mat, SZ);
}

/** Grave bone: a long bone, knuckled at each end and stained with peat. */
function graveBone(mat) {
  const M = new VoxelModel(28, 12, 12);
  for (let x = 1; x < 27; x++) {
    const end = Math.min(x - 1, 26 - x);
    const r = end < 4 ? 3.6 - end * 0.25 + (end < 2 ? 0.6 : 0) : 2.1;
    for (let y = 0; y < 12; y++)
      for (let z = 0; z < 12; z++) {
        const knob = end < 4 ? Math.abs(y + 0.5 - 6 + (z < 6 ? 1.4 : -1.4) * (end < 3 ? 1 : 0)) : 0;
        const d = Math.hypot(y + 0.5 - 6, z + 0.5 - 6) - (end < 3 ? knob * 0.25 : 0);
        if (d > r) continue;
        const stain = hash3(x >> 1, y >> 1, z, 86) > 0.78;
        M.set(x, y, z, J(stain ? P.hideMid : d > r - 0.8 ? P.bone : P.boneHi, x, y, z, 87));
      }
  }
  return meshFrom(M, 14, 6, 6, mat, SZ);
}

/** A cracked plate of barrow bronze from a hoof: green verdigris in the cracks, a glow of grave-fire beneath. */
function barrowBronze(mat) {
  const M = new VoxelModel(22, 22, 8);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 22; x++) {
      const d = Math.hypot((x + 0.5 - 11) / 10, (y + 0.5 - 10) / 9);
      if (d > 1) continue;
      const crack = Math.abs(x - 11 - Math.round(Math.sin(y * 0.7) * 2)) < 1 && y > 3 || Math.abs(y - 9 - Math.round(Math.sin(x * 0.6))) < 1 && x > 12;
      const top = Math.round(1 + (1 - d * d) * 3);
      for (let z = 0; z <= top; z++) {
        if (crack && z === top) {
          M.set(x, y + 1, z, z > 1 ? P.fire : P.fireLo, true);
          continue;
        }
        const ver = hash3(x >> 1, y >> 1, z, 88) > 0.72 || d > 0.9;
        M.set(x, y + 1, z, J(z < top ? P.bronzeLo : ver ? P.verdigris : d < 0.5 ? P.bronzeHi : P.bronze, x, y, z, 89));
      }
    }
  return meshFrom(M, 11, 11, 3, mat, SZ);
}

/** A folded length of funeral shroud, grey linen rotting at the hem, a green thread through it. */
function shroudCloth(mat) {
  const M = new VoxelModel(22, 22, 8);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 20; x++) {
      if (y < 4 && hash3(x, y, 0, 90) > 0.55 + y * 0.12) continue;
      const fold = Math.round(Math.sin(x * 0.55) * 1.5 + 2);
      for (let z = 0; z <= fold; z++) {
        const lo = z < fold || (x % 5 === 0);
        M.set(x + 1, y + 1, z, J(y === 12 && x % 2 === 0 ? P.fireLo : lo ? P.shroudLo : hash3(x, y, z, 91) > 0.7 ? P.shroudHi : P.shroud, x, y, z, 92), y === 12 && x % 2 === 0);
      }
    }
  return meshFrom(M, 11, 11, 3, mat, SZ);
}

/** A coal of grave-fire caught in a cage of rib bone: green and white at the heart. */
function gravelight(mat) {
  const M = new VoxelModel(20, 24, 20);
  for (let y = 0; y < 22; y++)
    for (let x = 0; x < 20; x++)
      for (let z = 0; z < 20; z++) {
        const dx = x + 0.5 - 10;
        const dz = z + 0.5 - 10;
        const r = Math.hypot(dx, dz);
        // Four curved ribs of bone, a ring at the foot and the crown.
        const a = Math.atan2(dz, dx);
        const bow = 7 * Math.sin((y / 21) * Math.PI) + 2;
        const onRib = Math.abs(r - bow) < 1 && Math.abs(((a / (Math.PI / 2)) % 1 + 1) % 1 - 0.5) > 0.4;
        if (onRib || (y < 2 && r < 6 && r > 4)) {
          M.set(x, y, z, J(y < 2 ? P.boneLo : P.bone, x, y, z, 93));
          continue;
        }
        const f = Math.hypot(dx, (y - 9) * 0.7, dz);
        const flick = y > 9 ? (y - 9) * 0.45 : 0;
        if (f < 5.5 - flick * 0.6 && y > 2) M.set(x, y, z, f < 2.5 ? P.fireHi : f < 4 ? P.fire : P.fireLo, true);
      }
  return meshFrom(M, 10, 8, 10, mat, SZ);
}

/** A few links of the hounds' burial chain, iron gone dark, round a little bronze lantern bell. */
function gloamChain(mat) {
  const M = new VoxelModel(28, 14, 8);
  for (let k = 0; k < 5; k++) {
    const cx = 3 + k * 5;
    const flat = k % 2;
    for (let x = cx - 3; x <= cx + 3; x++)
      for (let y = 4; y <= 10; y++)
        for (let z = 1; z <= 6; z++) {
          const u = flat ? Math.hypot((x + 0.5 - cx) / 3, (y + 0.5 - 7) / 2.2) : Math.hypot((x + 0.5 - cx) / 3, (z + 0.5 - 4) / 2.2);
          const w = flat ? Math.abs(z + 0.5 - 4) : Math.abs(y + 0.5 - 7);
          if (u > 1 || u < 0.55 || w > 0.9) continue;
          M.set(x, y, z, J((x + y) % 3 ? P.iron : P.ironHi, x, y, z, 94));
        }
  }
  for (let x = 12; x <= 16; x++) for (let y = 0; y <= 3; y++) for (let z = 2; z <= 5; z++) M.set(x, y, z, y === 1 && x > 12 && x < 16 ? P.fire : J(P.bronze, x, y, z, 95), y === 1 && x > 12 && x < 16);
  return meshFrom(M, 14, 7, 4, mat, SZ);
}

const FANG = { base: P.hide, tip: P.boneHi, claw: P.bone, clawLo: P.boneLo };

export const MORROW_MATERIALS = {
  morrowantler: antlerTine,
  gravebone: graveBone,
  peathide: (mat) => pelt(mat, (x, y) => ((x * 3 + y) % 13 === 0 ? { hi: P.hideHi, lo: P.hideMid } : { hi: hash3(x >> 1, y >> 1, 0, 96) > 0.5 ? P.hideMid : P.hide, lo: P.hideLo })),
  barrowbronze: barrowBronze,
  shroudcloth: shroudCloth,
  gravelight,
  houndfang: (mat) => curvedClaw(mat, FANG, 0.95, 1.0, 97),
  gloamchain: gloamChain,
};
