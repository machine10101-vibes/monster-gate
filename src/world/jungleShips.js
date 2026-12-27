import { buildGalleon } from './galleon.js';
import { buildGalleonWreck } from './galleonWreck.js';
import { buildShacks } from './shoreShack.js';
import { buildPierPiece, buildPierStage } from './windwardModels.js';

export { buildShacks };

/** One 8 m length of a jungle-coast pier: 3.4 m of planks a metre over the tide (the sea is 0.65 m under the deck). */
export const PIER_PIECE = { len: 8, wid: 3.4, drop: 3.6, waterline: -0.65 };
const PIER = (o) => buildPierPiece({ ...PIER_PIECE, ...o });

/**
 * Pirate shipyard hero props: three galleons, a jungle wreck, pier sections and beach shacks. This file holds the ships'
 * plans; galleon.js, galleonWreck.js and shoreShack.js build them.
 */

function cfgBlack() {
  return {
    name: 'black',
    L: 26,
    B: 8,
    seed: 11,
    hullBlack: [0x1c1b22, 0x25212a, 0x201e27],
    seam: 0x2c2018,
    strake: 0x3a2a1e,
    keel: 0x100d10,
    trim: 0xd8a830,
    stripe: 0xb01e2a,
    deck: [0xa88150, 0xb08a58, 0x9c7648],
    ports: true,
    masts: [
      { X: 7.6, top: 15.2, lower: 8.4, mid: 12.4, name: 'fore' },
      { X: 0.8, top: 17.1, lower: 9.4, mid: 13.6, name: 'main' },
      { X: -6.3, top: 13.6, lower: 7.2, mid: 10.8, name: 'miz' },
    ],
    sails: [
      { m: 1, yard: 7.6, foot: 3.7, wTop: 4.4, wBot: 4.6, belly: 0.9, set: true, skull: true, col: [0x1a1a20, 0x26262e, 0x30303a] },
      { m: 1, yard: 11.5, foot: 8.0, wTop: 3.1, wBot: 3.5, belly: 0.75, set: true, col: [0x1a1a20, 0x24242c, 0x2e2e38] },
      { m: 1, yard: 14.6, foot: 14.6, wTop: 2.2, furl: true, col: [0x24242c] },
      { m: 0, yard: 7.0, foot: 3.9, wTop: 3.7, wBot: 3.9, belly: 0.8, set: true, col: [0x1a1a20, 0x26262e, 0x30303a] },
      { m: 0, yard: 10.6, foot: 10.6, wTop: 2.9, furl: true, col: [0x24242c] },
      { m: 0, yard: 13.4, foot: 13.4, wTop: 1.9, furl: true, col: [0x24242c] },
      { m: 2, yard: 6.8, foot: 6.8, wTop: 3.2, furl: true, col: [0x24242c] },
      { m: 2, yard: 10.0, foot: 7.4, wTop: 2.2, wBot: 2.4, belly: 0.55, set: true, col: [0x1a1a20, 0x24242c, 0x2e2e38] },
    ],
  };
}

function cfgBrown() {
  return {
    name: 'brown',
    L: 24,
    B: 8.2,
    seed: 23,
    hullBlack: [0xa8723a, 0xb6803f, 0x9c6a34],
    seam: 0x6e4420,
    strake: 0x8a5a2a,
    keel: 0x4a2e18,
    trim: 0xece0bc,
    stripe: 0xb23a2a,
    deck: [0xc09a62, 0xb88f58, 0xcaa46c],
    ports: false,
    masts: [
      { X: 7.0, top: 14.2, lower: 7.8, mid: 11.4, name: 'fore' },
      { X: 0.9, top: 16.0, lower: 8.8, mid: 12.6, name: 'main' },
      { X: -5.8, top: 12.6, lower: 6.8, mid: 9.8, name: 'miz' },
    ],
    sails: [
      { m: 1, yard: 7.2, foot: 3.6, wTop: 4.3, wBot: 4.5, belly: 0.9, set: true, patch: true, col: [0xe8dcb8, 0xdcd0a8, 0xf0e6c8], accent: 0xb83a2a },
      { m: 1, yard: 10.9, foot: 7.5, wTop: 3.0, wBot: 3.4, belly: 0.75, set: true, patch: true, col: [0xb83a2a, 0xa83024, 0xc4443a], accent: 0xe8dcb8 },
      { m: 1, yard: 13.8, foot: 13.8, wTop: 2.1, furl: true, col: [0xe8dcb8] },
      { m: 0, yard: 6.6, foot: 3.8, wTop: 3.6, wBot: 3.8, belly: 0.8, set: true, patch: true, col: [0xb83a2a, 0xa83024, 0xc4443a], accent: 0xe8dcb8 },
      { m: 0, yard: 10.0, foot: 10.0, wTop: 2.8, furl: true, col: [0xe8dcb8] },
      { m: 2, yard: 6.2, foot: 6.2, wTop: 3.0, furl: true, col: [0xe8dcb8] },
      { m: 2, yard: 9.4, foot: 7.0, wTop: 2.1, wBot: 2.3, belly: 0.55, set: true, patch: true, col: [0xe8dcb8, 0xdcd0a8, 0xf0e6c8], accent: 0xb83a2a },
    ],
  };
}

/** The royal galleon Tidecaller: the Falenstine ferry. Longer and broader than the pirate ships, royal blue and gold under cream sails. */
function cfgRoyal() {
  const cream = [0xf4efe4, 0xece4d2, 0xfaf6ea];
  return {
    name: 'royal',
    L: 40,
    B: 12,
    seed: 41,
    hullBlack: [0x1f3a5f, 0x264670, 0x1b3252],
    seam: 0x13233a,
    strake: 0xd8c8a0,
    keel: 0x2a1a10,
    trim: 0xe6b73c,
    stripe: 0xf4efe4,
    deck: [0xc09a62, 0xb88f58, 0xcaa46c],
    ports: true,
    masts: [
      { X: 11.0, top: 20.0, lower: 11.0, mid: 16.0, name: 'fore' },
      { X: 1.2, top: 23.0, lower: 12.5, mid: 18.0, name: 'main' },
      { X: -9.6, top: 18.0, lower: 9.5, mid: 14.0, name: 'miz' },
    ],
    sails: [
      { m: 1, yard: 10.5, foot: 5.0, wTop: 6.2, wBot: 6.6, belly: 1.2, set: true, col: cream },
      { m: 1, yard: 16.0, foot: 11.0, wTop: 4.4, wBot: 4.9, belly: 1.0, set: true, col: cream },
      { m: 1, yard: 20.5, foot: 20.5, wTop: 3.1, furl: true, col: [0xece4d2] },
      { m: 0, yard: 10.0, foot: 5.2, wTop: 5.2, wBot: 5.5, belly: 1.1, set: true, col: cream },
      { m: 0, yard: 14.8, foot: 14.8, wTop: 4.0, furl: true, col: [0xece4d2] },
      { m: 0, yard: 18.2, foot: 18.2, wTop: 2.7, furl: true, col: [0xece4d2] },
      { m: 2, yard: 9.0, foot: 9.0, wTop: 4.3, furl: true, col: [0xece4d2] },
      { m: 2, yard: 13.5, foot: 10.0, wTop: 3.1, wBot: 3.4, belly: 0.8, set: true, col: cream },
    ],
  };
}

export function buildShips() {
  return {
    shipBlack: buildGalleon(cfgBlack()),
    shipBrown: buildGalleon(cfgBrown()),
    shipRoyal: buildGalleon(cfgRoyal()),
    shipWreck: buildGalleonWreck(),
    // The piers are built at full detail, not averaged down like the kit around them.
    // One plain length and one with a lamp on either side.
    pierSegment: [PIER({ seed: 3 }), PIER({ seed: 5, lamp: 1 }), PIER({ seed: 6, lamp: -1 })],
    // A ship's berth on two lengths, on either side: [landward, seaward] for a ship on -z, then for one on +z. The seaward
    // one carries a lamp across from the ship.
    pierBerth: [-1, 1].flatMap((side) => [PIER({ seed: 8, berth: side, tie: [true, false] }), PIER({ seed: 9, berth: side, tie: [false, true], lamp: -side })]),
    pierBird: [PIER({ seed: 4, bird: 1 })],
    pierEnd: [PIER({ seed: 7, head: true })],
    pierPlatform: [buildPierStage({ size: 10, gate: PIER_PIECE.wid, drop: PIER_PIECE.drop, waterline: PIER_PIECE.waterline, gangway: -1 })],
    shack: buildShacks(),
  };
}
