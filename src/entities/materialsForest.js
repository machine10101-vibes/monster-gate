import { hash3 } from '../engine/voxel.js';
import { pelt, curvedClaw } from './materialsJungle.js';
import { WOLF } from './wolfModel.js';

/** Catalog, bag and Exchange models for the Timberfang Wolf's parts. */

/** A grey wolf pelt: charcoal saddle down the spine, grizzled flanks, cream belly edges. */
function wolfPelt(mat) {
  return pelt(mat, (x, y) => {
    const spine = Math.abs(x + 0.5 - 11) < 3.2 + Math.sin(y * 0.7) * 1.2;
    const edge = y < 2 || y > 15 || x < 2 || x > 19;
    const s = hash3(x, y >> 2, 0, 41);
    if (edge) return { hi: s < 0.5 ? WOLF.cream : WOLF.creamLo, lo: WOLF.creamLo };
    if (spine) return { hi: s < 0.25 ? WOLF.saddleHi : WOLF.saddle, lo: WOLF.saddle };
    return { hi: s < 0.2 ? WOLF.greyHi : s > 0.85 ? WOLF.tawny : WOLF.grey, lo: WOLF.greyLo };
  });
}

/** A long cream fang, yellowed at the root. */
const wolfFang = (mat) => curvedClaw(mat, { base: 0xc9b98e, tip: 0xfffbea, claw: WOLF.tooth, clawLo: 0xd8ccb0 }, 0.85, 0.9, 42);

export const FOREST_MATERIALS = {
  wolfpelt: wolfPelt,
  wolffang: wolfFang,
};
