import * as THREE from 'three';
import { S } from '../data/pirates.js';
import { buildPirateRig } from './pirates.js';
import { fineMesh, gearMaterial } from './gearMesh.js';
import * as DEEP from './cinderModel.js';
import * as FOLD from './cyclopsModel.js';
import * as HELL from './hellModel.js';
import * as TOMB from './tombModel.js';
import * as BRASS from './grand/mobs/orreryGuard.js';
import * as BLOOD from './grand/mobs/castleGuard.js';

/**
 * The giants of the Titan's Fold, the cinderkin of the Emberdeep, the demons of Hellmaw and the dead guard of the Tomb
 * of Riddles. They stand on the swordsman's skeleton (src/entities/pirates.js), so they walk, wind up and strike as
 * fighting men do, but nothing of the swordsman is left on it: every piece is a body of its own, carved in
 * src/entities/cyclopsModel.js, cinderModel.js, hellModel.js and tombModel.js.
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
 *
 * Hellmaw Ravager         all shoulders, horns that sweep forward, plates of black iron bolted on, a cleaver like a door.
 * Hellcaller              thin, in a cowl of its own skin, a burning skull on a chain in its left hand.
 * Krazhul, the Chain-Warden  muzzled in iron, his arms wound in chain, a coat of keys and a hooked glaive.
 * Malzagoth, the Pit Tyrant  six horns with hellfire between them, wings, a tail, and a great sword split by fire.
 *
 * Tomb Jackal             black and lean, a broad gold collar over a pleated kilt, a bronze khopesh held low.
 * The Embalmer            wound in his own bandages, a gold mask with a smile painted on it, a censer in his left hand.
 * Horemkhu, the Sun-Vizier  a falcon in white linen, gold wings folded down his back, the sun on his brow and in his hand.
 */
/**
 * Meshes a part the way the hunters' own gear is (src/entities/gearMesh.js): lit by the shape round each corner, with a
 * glint on what is metal. Each part is meshed once, and every copy of the creature shares it.
 */
const GEAR = new Map();
const blank = gearMaterial();
const gearPiece = (tag) => (key, make) => {
  const id = `${tag}-${key}`;
  if (!GEAR.has(id)) {
    const r = make();
    const g = fineMesh({ ...r, broad: true }, blank, r.res ? S / r.res : r.size);
    g.traverse((o) => {
      if (o.isMesh) o.userData.sharedGeo = true;
    });
    GEAR.set(id, g);
  }
  return GEAR.get(id).clone(true);
};

const rigOf = (tag, extras, gear = false) => () => {
  const model = buildPirateRig(false, { tag: 'gx', extras: (parts, piece) => extras(parts, gear ? gearPiece(tag) : (key, make) => piece(`${tag}-${key}`, make)) });
  if (gear) model.mat = gearMaterial({ emissive: new THREE.Color(0) });
  // What burns on them (an eye, a seam of fire) is drawn in its own colour: the screen's tone curve would bleach it.
  model.root.traverse((o) => {
    if (o.isMesh && o.material?.isMeshBasicMaterial) o.material.toneMapped = false;
    else if (gear && o.isMesh) o.material = model.mat;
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
export const buildRavager = rigOf('hb', HELL.ravagerExtras);
export const buildHellcaller = rigOf('hc', HELL.hellcallerExtras);
export const buildChainWarden = rigOf('kw', HELL.chainWardenExtras);
export const buildPitTyrant = rigOf('pt', HELL.pitTyrantExtras);
export const buildTombJackal = rigOf('tj', TOMB.jackalExtras);
export const buildEmbalmer = rigOf('em', TOMB.embalmerExtras);
export const buildSunVizier = rigOf('sv', TOMB.vizierExtras);
export const buildBrassSentinel = rigOf('bs', BRASS.sentinelExtras, true);
export const buildStarReader = rigOf('sr', BRASS.readerExtras, true);
export const buildSpringwinder = rigOf('sw', BRASS.winderExtras, true);
export const buildPaleFootman = rigOf('pf', BLOOD.footmanExtras, true);
export const buildRedHandmaid = rigOf('rh', BLOOD.handmaidExtras, true);
export const buildCastleHalberd = rigOf('hd', BLOOD.halberdExtras, true);
