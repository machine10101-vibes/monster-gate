/**
 * The Frozen Throne: the giant ice cave of the Ravenous Snow Yeti King, reached through the monster
 * gate at the top of Rimefang Mesa where the Snow Yetis nest. Shared by the client's den builder and
 * the World 1 server, which needs the region, the landing spots and the monster posts but cannot
 * import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north):
 * a long winding ice cave with three wide hollows where packs of Giant Snow Wolves den, opening into
 * a vast frozen hall. A frozen lake fills the middle of the hall under a crack in the roof; crevasses
 * split the floor on either side; the Yeti King sits on a throne of ice against the far wall.
 */
export const ICE_DEN = {
  name: 'The Frozen Throne',
  banner: ['Rimefang Mesa', 'The Frozen Throne'],
  ox: 1100,
  oz: 800,
  w: 64,
  d: 150,
  floor: 2,
  wall: 5.8,
  /** The exit gate across the entry hall, and where a hunter first stands. */
  gate: { x: 1132, z: 946.8 },
  spawn: { x: 1132, z: 940 },
  /** The Yeti King's post, in front of his throne. */
  nest: { x: 1132, z: 811 },
  throne: { x: 1132, z: 805.5 },
  /** The frozen lake: solid, walkable ice. */
  lake: { x: 1132, z: 830, r: 9.5 },
  hall: { x: 1132, z: 826, r: 23 },
  /** Centre line of the cave, entry first, in local cells. */
  path: [[32, 145], [32, 132], [39, 119], [45, 105], [37, 93], [25, 83], [20, 69], [27, 58], [32, 48]],
  halfWidth: 4.3,
  /** Wide hollows along the way where the wolf packs den: [x, z, radius] in local cells. */
  hollows: [[45, 105, 9], [25, 83, 9], [21, 67, 8]],
  /** Bottomless crevasses split the hall floor: [x, z, radius] in local cells. Not walkable. */
  crevasses: [[13.5, 22, 2.8], [50.5, 23, 3], [16, 41, 2.2], [48, 42, 2.3]],
  /** Frozen waterfalls hang down the far wall either side of the throne: [x, z] of each foot in local cells. */
  icefalls: [[17, 7.5], [47, 7.5], [32, 2.6]],
  /** Pillars of ice that hold up the roof of the hall: [x, z, radius] in local cells. */
  pillars: [[19, 31, 1.6], [45, 31, 1.6], [22, 15, 1.4], [42, 15, 1.4]],
  /** Where the Giant Snow Wolves stand guard, in world coordinates: four packs and two at the hall door. */
  wolves: [
    [1138, 920], [1141, 917], [1136, 916],
    [1144, 907], [1148, 902], [1142, 900],
    [1122, 885], [1127, 880], [1121, 878],
    [1123, 868], [1119, 864], [1126, 862],
    [1129, 849], [1135, 849],
  ],
  /**
   * The rune gate at the top of Rimefang Mesa (tile 6,3), at the head of the ramp. A hunter lands in
   * front of it, on the ramp side, when they leave the den.
   */
  outer: {
    gate: { x: 368.531, z: -218.397, yaw: 1.27080 },
    landing: { x: 371.779, z: -217.392 },
  },
};

/** True for a world position inside the den's map. */
export function inIceDen(x, z) {
  const V = ICE_DEN;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}
