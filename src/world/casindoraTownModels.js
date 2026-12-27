import { boneArch as buildBoneArch, cyclopsHut as buildCyclopsHut, eyeTotem as buildEyeTotem, giantSpit } from './cyclopsCamp.js';
import { deepStair as buildDeepStair, fishHut as buildFishHut, fishRack as buildFishRack, headframe as buildHeadframe, minerHouse as buildMinerHouse, sewerEntrance as buildSewerEntrance } from './casindoraHouses.js';
import { buildSculptedRock } from './rockSculpt.js';
import { buildRowboat as sharedRowboat } from './windwardModels.js';

/**
 * The models of Casindora's settlements that no other kit has: the cyclopes' giant hide huts, their eye totems, roasting
 * spits and bone arches (cyclopsCamp.js); the fisherfolk's stilt huts, drying racks and rowboats, the mining town's
 * headframe and timber houses, and the iron-barred stair down into the sewers under Falenstine (casindoraHouses.js).
 * Everything faces +z.
 */

/** The giants' spit, with the size of the fire that burns under it. */
export function buildSpit() {
  const spit = giantSpit();
  spit.woodFireScale = 3.15;
  return spit;
}

/** A heap of boulders a cyclops sits on, or piles for throwing. */
export function buildBoulders(seed = 1) {
  return buildSculptedRock({ seed, shape: 'heap', w: seed % 2 ? 6 : 4.6, d: 5.4, h: seed % 2 ? 2.5 : 2.25, vox: 0.16, look: 'cyclops' });
}

/**
 * A rowboat, pulled up or moored: the coast's shared boat at 5.6 m, bow to +z. The towns set her 0.1 under the
 * water when she is afloat, and on the sand when beached; her waterline sits 0.2 over the origin to suit both.
 */
export function buildRowboat(v = 0) {
  return sharedRowboat({ scale: 1.33, alongZ: true, lift: 0.2, seed: 21 + v, scheme: v % 2 ? 'sky' : 'plain' });
}

/** Every settlement model, each made the first time it is asked for (a tile only builds what stands on it). */
const MAKERS = {
  cyclopsHuts: () => [1, 2, 3].map((s) => buildCyclopsHut(s)),
  eyeTotem: () => buildEyeTotem(1),
  spit: () => buildSpit(),
  boneArch: () => buildBoneArch(1),
  boulders: () => [1, 2].map((s) => buildBoulders(s)),
  fishHuts: () => [0, 1, 2].map((v) => buildFishHut(v)),
  fishRack: () => buildFishRack(),
  rowboats: () => [0, 1].map((v) => buildRowboat(v)),
  headframe: () => buildHeadframe(),
  minerHouses: () => [0, 1, 2].map((v) => buildMinerHouse(v)),
  sewerEntrance: () => buildSewerEntrance(),
  deepStair: () => buildDeepStair(),
};
let cache = null;
export function casindoraTownModels() {
  if (cache) return cache;
  cache = {};
  for (const [key, make] of Object.entries(MAKERS)) {
    let made = null;
    Object.defineProperty(cache, key, { enumerable: true, get: () => (made ||= make()) });
  }
  return cache;
}

export { buildBoneArch, buildCyclopsHut, buildDeepStair, buildEyeTotem, buildFishHut, buildFishRack, buildHeadframe, buildMinerHouse, buildSewerEntrance };
