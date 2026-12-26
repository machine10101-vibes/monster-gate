import { partsOf as cut } from './carve.js';
import * as crucible from './pieces/crucible.js';
import * as frostfang from './pieces/frostfang.js';
import * as grand from './pieces/grand.js';
import * as gravehollow from './pieces/gravehollow.js';
import * as verdant from './pieces/verdant.js';

/**
 * Everything that stands on the floor of the five coliseums (src/data/arenas.js), built with the joiner's kit
 * (src/world/joinery.js), a file to each of them. Each piece is made to the measure of its obstacle, so what a hunter
 * sees is what they walk into: `r` for round ones, `hw` and `hd` for boxes (long along x), its foot at y 0 and its
 * middle at the origin.
 */

export { BASALT, ICE, MOSSROCK, SANDSTONE, SLATE, SNOW } from './stone.js';

/** One voxel of the walls and shrines, in metres, where a model does not say. */
export const V = 0.16;

export const partsOf = (M, size = V, ...at) => cut(M, size, ...at);

const CARVED = { ...grand, ...crucible, ...frostfang, ...verdant, ...gravehollow };
/** Pits are cut in the floor and filled there (src/world/arenas/arena.js). */
export const SUNK = ['lava', 'icewater', 'pool', 'grave'];

/** The parts of one obstacle, `seed` telling copies of the same piece apart. */
export const buildPiece = (o, seed = 1) => CARVED[o.piece](o, seed);
