import { hash3 } from '../engine/voxel.js';
import { pelt, curvedClaw } from './materialsJungle.js';
import { WOLF } from './wolfModel.js';
import { BEAR } from './bearModel.js';

/** Catalog, bag and Exchange models for the parts of the forest's beasts: the Timberfang Wolf and the Grizzly Bear. */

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

/** A heavy brown bearskin: silver-tipped down the spine, chocolate at the edges where the legs were. */
function bearPelt(mat) {
  return pelt(mat, (x, y) => {
    const spine = Math.abs(x + 0.5 - 11) < 3.6 + Math.sin(y * 0.6) * 1.1;
    const edge = y < 2 || y > 15 || x < 2 || x > 19;
    const s = hash3(x, y >> 2, 0, 43);
    if (edge) return { hi: s < 0.5 ? BEAR.lo : BEAR.dark, lo: BEAR.dark };
    if (spine) return { hi: s < 0.3 ? BEAR.tip : s < 0.55 ? BEAR.hi : BEAR.mid, lo: BEAR.coat };
    return { hi: s < 0.2 ? BEAR.mid : s > 0.85 ? BEAR.lo : BEAR.coat, lo: BEAR.lo };
  });
}

/** A long pale claw, dark at the root where it left the paw. */
const bearClaw = (mat) => curvedClaw(mat, { base: BEAR.clawLo, tip: BEAR.clawHi, claw: BEAR.claw, clawLo: 0xa8997c }, 1.05, 1.1, 44);

export const FOREST_MATERIALS = {
  wolfpelt: wolfPelt,
  wolffang: wolfFang,
  bearpelt: bearPelt,
  bearclaw: bearClaw,
};
