import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';
import { VARK } from '../data/varkarn.js';
import { pelt, curvedClaw } from './materialsJungle.js';

/**
 * Catalog, bag and Exchange models for the parts cut from Varkarn the Unbreakable and its Tusk Beetle
 * guards: maroon chitin edged in old gold, ivory tusk, shaggy tan fur, ruby eye facets and vein crystal.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.06;

/** A domed chitin plate with a gold rim and lapped growth bands. `rim` is the gold edge, or null for a bare shell. */
function chitinPlate(mat, P, rim, seed, w = 9, h = 10) {
  const M = new VoxelModel(22, 24, 8);
  for (let y = 0; y < 22; y++)
    for (let x = 0; x < 22; x++) {
      const dx = (x + 0.5 - 11) / w;
      const dy = (y + 0.5 - 11) / h;
      // Squared-off at the top, pointed at the bottom: a plate lifted off a flank.
      const d = Math.hypot(dx, dy * (dy < 0 ? 1 + Math.abs(dx) * 0.7 : 1));
      if (d > 1) continue;
      const edge = d > 0.82;
      const top = Math.max(1, Math.round(1 + (1 - d * d) * 4.5));
      const band = !edge && (y + Math.round(Math.abs(x - 10.5) * 0.45)) % 5 === 0;
      const col = edge ? (rim ? (d > 0.92 ? rim.lo : rim.hi) : P.lo) : band ? P.lo : d < 0.45 ? P.hi : P.mid;
      for (let z = 0; z <= top; z++) M.set(x, y + 1, z, J(z === top ? col : P.lo, x, y, z, seed));
    }
  return meshFrom(M, 11, 12, 3, mat, SZ);
}

/** A cut ruby facet from a compound eye, seated in a gold collar. */
function rubyFacet(mat) {
  const M = new VoxelModel(18, 18, 18);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 18; x++)
      for (let z = 0; z < 18; z++) {
        const ax = Math.abs(x + 0.5 - 9), az = Math.abs(z + 0.5 - 9);
        // A hexagonal column that tapers to a low faceted crown.
        const hex = Math.max(ax, ax * 0.5 + az * 0.87);
        const r = y < 5 ? 3.5 + y * 0.7 : y < 10 ? 7 : 7 - (y - 10) * 1.1;
        if (hex > r) continue;
        if (y >= 4 && y <= 5 && hex > r - 1.3) { M.set(x, y + 1, z, J(hash3(x, y, z, 61) > 0.5 ? VARK.gold : VARK.goldHi, x, y, z, 62)); continue; }
        const glint = (x + z * 2 + y) % 7 === 0 || (y > 11 && hex < 2);
        M.set(x, y + 1, z, glint ? VARK.eyeHi : J(hex > r - 1.2 ? 0x5c0a16 : VARK.eye, x, y, z, 63, 0.06), glint);
      }
  return meshFrom(M, 9, 8, 9, mat, SZ);
}

/** A cluster of amber crystal shards on a knuckle of maroon chitin: the living vein. */
function veinCrystal(mat) {
  const M = new VoxelModel(22, 26, 22);
  const shards = [[11, 11, 0, 0, 22, 3.6], [6, 9, -0.22, -0.06, 15, 2.6], [16, 10, 0.24, 0.05, 16, 2.7], [10, 5, 0.03, -0.26, 12, 2.2], [13, 16, 0.06, 0.24, 13, 2.3]];
  for (let x = 0; x < 22; x++)
    for (let z = 0; z < 22; z++)
      for (let y = 0; y < 5; y++) {
        const d = Math.hypot(x + 0.5 - 11, z + 0.5 - 11) / (9.5 - y * 1.2);
        if (d > 1) continue;
        const gold = y === 4 - Math.round(d * 2) && (x + z) % 4 === 0;
        M.set(x, y, z, J(gold ? VARK.gold : d > 0.7 ? VARK.plateLo : hash3(x >> 1, y, z >> 1, 64) > 0.5 ? VARK.plate : VARK.plateMid, x, y, z, 65));
      }
  for (const [bx, bz, lx, lz, len, r0] of shards)
    for (let y = 2; y < len + 2; y++) {
      const t = (y - 2) / len;
      const r = t < 0.7 ? r0 : r0 * (1 - (t - 0.7) / 0.3) + 0.4;
      const cx = bx + lx * (y - 2), cz = bz + lz * (y - 2);
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++)
        for (let z = Math.floor(cz - r - 1); z <= cz + r + 1; z++) {
          const d = Math.abs(x + 0.5 - cx) + Math.abs(z + 0.5 - cz);
          if (d > r * 1.25 || x < 0 || z < 0 || x > 21 || z > 21) continue;
          const core = d < r * 0.45;
          M.set(x, y, z, core ? 0xfff6d8 : J(t > 0.75 || (x + y) % 5 === 0 ? VARK.crystalHi : d > r ? VARK.crystalLo : VARK.crystal, x, y, z, 66, 0.04), true);
        }
    }
  return meshFrom(M, 11, 10, 11, mat, SZ);
}

const TUSK = { base: VARK.gold, tip: 0xfffaf0, claw: VARK.tusk, clawLo: VARK.tuskLo };

export const VARK_MATERIALS = {
  ironhideplate: (mat) => chitinPlate(mat, { lo: VARK.plateLo, mid: VARK.plate, hi: VARK.plateHi }, { lo: VARK.goldLo, hi: VARK.goldHi }, 60),
  colossusfur: (mat) => pelt(mat, (x, y) => ((x + y * 3) % 11 === 0 ? { hi: VARK.furHi, lo: VARK.fur } : { hi: hash3(x >> 1, y >> 1, 0, 67) > 0.5 ? VARK.fur : VARK.furHi, lo: VARK.furLo })),
  varkarntusk: (mat) => curvedClaw(mat, TUSK, 1.3, 1.5, 68),
  rubyfacet: rubyFacet,
  veincrystal: veinCrystal,
  beetleshell: (mat) => chitinPlate(mat, { lo: VARK.plateLo, mid: VARK.plateMid, hi: VARK.plateHi }, null, 69, 7, 9.5),
  beetletusk: (mat) => curvedClaw(mat, { ...TUSK, base: VARK.plate }, 0.95, 1.1, 70),
};
