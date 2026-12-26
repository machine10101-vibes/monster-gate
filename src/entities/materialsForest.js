import { hash3 } from '../engine/voxel.js';
import { pelt, curvedClaw } from './materialsJungle.js';
import { smooth2 } from './beastKit.js';

/** Catalog, bag and Exchange models for the hides and parts of the forest's beasts and the farms': wolf, bear, cow and boar. */

/** The Timberfang Wolf's coat and teeth. */
const WOLF = { cream: 0xe8dfcf, creamLo: 0xc8bca8, grey: 0x8c8780, greyHi: 0xaaa399, greyLo: 0x6c6862, saddle: 0x34322f, saddleHi: 0x4d4a45, tawny: 0xa8875e, tooth: 0xf2ead6 };

/** The Grizzly Bear's browns, dark to sun-bleached, and its claws. */
export const BEAR = { dark: 0x271a11, lo: 0x3c2a1b, coat: 0x574029, mid: 0x6c5134, hi: 0x866845, tip: 0xb89a6c, claw: 0xc9bb9c, clawHi: 0xe6dcc2, clawLo: 0x6f5f4a };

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

const COW = { white: 0xf1ebdf, whiteLo: 0xd3cabb };
/** A cowhide: white, with ragged black patches running off its edges. */
function cowHide(mat) {
  return pelt(mat, (x, y) => {
    const s = hash3(x, y >> 1, 0, 45);
    const p = smooth2(x * 0.2 + 3, y * 0.2 + 7, 46) + (s - 0.5) * 0.08;
    if (p > 0.5) return { hi: s < 0.25 ? 0x3c3532 : 0x2b2624, lo: 0x191614 };
    return { hi: s < 0.2 ? COW.whiteLo : COW.white, lo: COW.whiteLo };
  });
}

/** A Thorn Boar's hide: dark and thick, a ridge of stiff bristle down the middle. */
function boarHide(mat) {
  return pelt(mat, (x, y) => {
    const ridge = Math.abs(x + 0.5 - 11) < 1.8 + Math.sin(y * 1.1) * 0.6;
    const s = hash3(x, y >> 2, 0, 47);
    if (ridge) return { hi: s < 0.35 ? 0xb98a5a : 0x3a2418, lo: 0x24160f };
    return { hi: s < 0.2 ? 0x8f6242 : s > 0.86 ? 0x4a2f20 : 0x6e4a34, lo: 0x452b1e };
  });
}

export const FOREST_MATERIALS = {
  cowhide: cowHide,
  boarhide: boarHide,
  wolfpelt: wolfPelt,
  wolffang: wolfFang,
  bearpelt: bearPelt,
  bearclaw: bearClaw,
};
