import { buildPirateRig } from './pirates.js';
import * as DEEP from './cinderModel.js';
import * as FOLD from './cyclopsModel.js';

/**
 * The giants of the Titan's Fold and the cinderkin of the Emberdeep. They stand on the swordsman's skeleton
 * (src/entities/pirates.js), so they walk, wind up and strike as fighting men do, but nothing of the swordsman is
 * left on it: every piece is a body of its own, carved in src/entities/cyclopsModel.js and src/entities/cinderModel.js.
 *
 * One-Eyed Brute          a cyclops in a kilt of stitched hide with a club that was a tree.
 * One-Eyed Hurler         leaner, a headband over its brow and a boulder always in its left hand.
 * Brakk, the Herdmaster   a ram's skull for a helm, a mantle of fleeces and an iron-hooked crook cut from an ash.
 * Mogra, the Stone-Seer   grey as rock, her eye ringed in white clay, a staff of standing stone and a seeing-stone.
 * Urgoth, the Cyclops King  twice his giants' size: a crown beaten out of shields, tusks banded in copper, one
 *                         burning eye and a whole oak for a club.
 *
 * Cinder Thrall           black crust over molten rock, fire in every seam, a fist grown into an obsidian blade.
 * Ember Caster            thinner, its head an open flame, a ball of fire in its left hand.
 * Skorr, the Furnace Warden  slag banded in iron, a grate for a face, fire on its shoulders and a basalt maul.
 * Ashara, the Flamecaller  robed in hanging ash under a crown of flame, a brand of black glass and a white sun.
 * Kharzul, the Magma Lord  a colossus of living fire bound in bands of black rock: a basalt mask, horns of flame,
 *                         burning shoulders, a skirt of stone plates and a maul of spiked obsidian.
 */
const rigOf = (tag, extras) => () => {
  const model = buildPirateRig(false, { tag: 'gx', extras: (parts, piece) => extras(parts, (key, make) => piece(`${tag}-${key}`, make)) });
  // What burns on them (an eye, a seam of fire) is drawn in its own colour: the screen's tone curve would bleach it.
  model.root.traverse((o) => {
    if (o.isMesh && o.material?.isMeshBasicMaterial) o.material.toneMapped = false;
  });
  return model;
};

export const buildCyclopsBrute = rigOf('cb', FOLD.bruteExtras);
export const buildCyclopsHurler = rigOf('ch', FOLD.hurlerExtras);
export const buildHerdmaster = rigOf('hm', FOLD.herdmasterExtras);
export const buildStoneSeer = rigOf('ss', FOLD.seerExtras);
export const buildCyclopsKing = rigOf('ck', FOLD.kingExtras);
export const buildCinderThrall = rigOf('ct', DEEP.thrallExtras);
export const buildEmberCaster = rigOf('ec', DEEP.casterExtras);
export const buildFurnaceWarden = rigOf('fw', DEEP.wardenExtras);
export const buildFlamecaller = rigOf('fc', DEEP.flamecallerExtras);
export const buildMagmaLord = rigOf('ml', DEEP.lordExtras);
