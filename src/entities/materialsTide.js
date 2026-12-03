import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';
import { GRAND } from './grandiosePalette.js';
import { pelt, curvedClaw } from './materialsJungle.js';
import { plate, spike } from './materialsFireSand.js';

/** Catalog, bag and Exchange models for Grandiose's parts. */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

/** A translucent-looking fin: a fan of pale ribs with sea-green webbing between them. */
function finMembrane(mat) {
  const M = new VoxelModel(24, 20, 4);
  for (let y = 0; y < 18; y++)
    for (let x = 0; x < 24; x++) {
      const t = x / 23;
      const top = 3 + t * 14 - Math.max(0, t - 0.7) * 30;
      if (y > top) continue;
      const rib = Math.abs(((x - y * 0.35) % 5 + 5) % 5) < 1;
      M.set(x, y + 1, 1, rib ? J(GRAND.finHi, x, y, 1, 60) : J(y > top - 1.5 ? GRAND.finLo : GRAND.fin, x, y, 1, 61), !rib && (x + y) % 7 === 0);
    }
  return meshFrom(M, 12, 9, 2, mat, 0.06);
}

/** A great pearl, nacre-white with a pink-blue sheen and a faint glow at its heart. */
function abyssalPearl(mat) {
  const M = new VoxelModel(16, 16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++)
      for (let z = 0; z < 16; z++) {
        const d = Math.hypot(x - 7.5, y - 7.5, z - 7.5);
        if (d > 7.2) continue;
        const sheen = (x + y * 2 - z) / 30;
        const c = sheen > 0.5 ? GRAND.nacreHi : sheen > 0.15 ? GRAND.nacre : sheen > -0.2 ? GRAND.nacrePink : GRAND.nacreLo;
        M.set(x, y, z, J(c, x, y, z, 62, 0.03), d > 6.4 && (x + z) % 9 === 0);
      }
  return meshFrom(M, 8, 8, 8, mat, 0.05);
}

export const TIDE_MATERIALS = {
  tidescale: (mat) => plate(mat, { lo: GRAND.silver, mid: GRAND.scale, hi: GRAND.scaleHi }, true, null, 63),
  abyssalhide: (mat) => pelt(mat, (x, y) => ((x + y * 3) % 8 === 0 ? { hi: GRAND.silver, lo: GRAND.deep } : { hi: hash3(x >> 1, y >> 1, 0, 64) > 0.5 ? GRAND.scaleLo : GRAND.deep, lo: 0x081c34 })),
  finmembrane: finMembrane,
  coralclaw: (mat) => curvedClaw(mat, { base: GRAND.scaleLo, tip: 0xfff4f0, claw: 0xf08a7c, clawLo: 0xb8584e }, 1.1, 1.3, 65),
  crownspike: (mat) => spike(mat, { lo: GRAND.nacreLo, mid: GRAND.nacre, tip: GRAND.nacreHi }, 24, 66, false),
  abyssalpearl: abyssalPearl,
};
