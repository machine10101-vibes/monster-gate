/**
 * The ore seams on the Deepwell pit floor (the Great Dig by the Oasis), as offsets from the dig's centre
 * (SAND_MINE in src/world/desert.js: x -74, z 514). One list for the game and the World 1 server: the rock at
 * position i is `ore_<type>_<DEEPWELL_ORE_BASE + i>` on both, so new seams go on the end and nothing moves.
 */
export const DEEPWELL_ORE_BASE = 40;
export const DEEPWELL_CENTER = { x: -74, z: 514 };

export const DEEPWELL_SPOTS = [
  { type: 'iron', dx: -6.2, dz: 3.1 },
  { type: 'iron', dx: -4.1, dz: 4.4 },
  { type: 'coal', dx: 5.4, dz: -4.2 },
  { type: 'coal', dx: 7.1, dz: -2.3 },
  { type: 'mithril', dx: -1.8, dz: -8.2 },
  { type: 'mithril', dx: 0.4, dz: -9.4 },
  { type: 'adamite', dx: 9.1, dz: 4.8 },
  { type: 'adamite', dx: 11.2, dz: 6.1 },
  // A third iron, coal and mithril seam beside each pair.
  { type: 'iron', dx: -8.0, dz: 1.2 },
  { type: 'coal', dx: 8.9, dz: -0.4 },
  { type: 'mithril', dx: -4.2, dz: -7.0 },
];
