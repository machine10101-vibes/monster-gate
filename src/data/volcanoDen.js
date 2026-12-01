/**
 * The Volcano Den: Volcanum's lair deep inside Cinderfall, reached through the rune gate on the
 * volcano's south shoulder. Shared by the client's den builder and the World 1 server, which needs
 * the region, the landing spots and the monster posts but cannot import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north):
 * a long winding cave with three wide pockets where the Lava Budge Dragons gather, opening into the
 * crater chamber. A lava lake fills the middle of the chamber and Volcanum waits on its far shore.
 */
export const VOLCANO_DEN = {
  name: 'Volcano Den',
  banner: ['Cinderfall', 'Volcano Den'],
  ox: 1000,
  oz: 800,
  w: 64,
  d: 144,
  floor: 2,
  wall: 6,
  /** The exit gate across the entry hall, and where a hunter first stands. */
  gate: { x: 1032, z: 940.8 },
  spawn: { x: 1032, z: 934 },
  /** Volcanum's post on the far shore of the lake. */
  nest: { x: 1032, z: 807 },
  lake: { x: 1032, z: 825, r: 8.5 },
  chamber: { x: 1032, z: 824, r: 22 },
  /** Centre line of the cave, entry first, in local cells. */
  path: [[32, 139], [32, 128], [25, 115], [19, 100], [27, 88], [41, 76], [45, 63], [36, 53], [32, 46]],
  halfWidth: 4.2,
  /** Wide pockets along the way: [x, z, radius] in local cells. */
  pockets: [[19, 100, 8.5], [41, 76, 9], [36, 53, 7.5]],
  /** Lavafalls that pour down the crater wall behind Volcanum into small pools: [x, z] of each pool in local cells. */
  falls: [[19.5, 8.5], [32, 3.8], [44.5, 8.5]],
  /** Lava spouts that throw fire up toward the mouth of the volcano: [x, z] in local cells. */
  spouts: [[32, 25], [27, 22], [37, 28], [31, 19]],
  /** Where the Lava Budge Dragons stand guard, in world coordinates. */
  dragons: [
    [1032, 924], [1030, 919],
    [1023, 908], [1021, 904], [1024, 896],
    [1025, 890],
    [1038, 880], [1042, 874], [1044, 879],
    [1046, 866],
    [1040, 858], [1035, 854], [1033, 850],
    [1026, 836], [1038, 836],
  ],
  /**
   * The rune gate on Cinderfall's south shoulder (tile 2,1), beside the old lair. A hunter lands
   * in front of it, on the side they climbed from, when they leave the den.
   */
  outer: {
    gate: { x: -224.23, z: -496.2, yaw: 0.6255 },
    landing: { x: -222.24, z: -493.44 },
  },
};

/** True for a world position inside the den's map. */
export function inVolcanoDen(x, z) {
  const V = VOLCANO_DEN;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}
