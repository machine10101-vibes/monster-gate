import { GID_LANDING, gidToWorld } from './gidra.js';

/**
 * The way to Gidra: the cutter Ninth Wave out of Windward Haven, which is the nearest harbour to it, and the pier she ties up at under
 * the hydra's body. The hunter who has walked up to the portal there needs no ship after. Shared by the browser and World 1.
 */
const L = gidToWorld(GID_LANDING.u, GID_LANDING.v);
const X = Math.round(L.x);
const Z = Math.round(L.z);

export const GID_FERRY = {
  ship: 'Ninth Wave',
  place: 'Hydra\'s Landing',
  /** The pier on Gidra, run out to the south from the beach, in lengths of `piece` metres. */
  pier: { x: X - 4, z0: Z + 19, piece: 6, lengths: 6, half: 2, y: 1.5 },
  /** Where the ship puts a hunter down: the landward end of it. */
  landing: { x: X - 4, z: Z + 21 },
  /** The one who sails them home, by the ship. */
  mate: { x: X - 5.1, z: Z + 40 },
  portal: { x: X + 2, z: Z - 3, yaw: 0 },
  /** At Windward Haven: the captain on the south pier, and where the ship puts a hunter down there. */
  captain: { x: 690.6, z: -460.9 },
  haven: { x: 687, z: -461.5 },
};
