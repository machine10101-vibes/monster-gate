/**
 * The Antlered Barrow: the burial barrow under Wyndmere Moor where Morrowgaunt, the Barrow Stag, waits. It is
 * reached through the monster gate on the moor, in the north-east of the Falenstine Marches on Casindora. Shared
 * by the client's den builder and the World 1 server, which needs the region, the landing spots and the monster
 * posts but cannot import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north): a passage grave
 * of standing stones and root-cracked lintels, its walls cut with bone niches, drifting with fog and lit only by
 * green corpse-lights. Gloamhounds lie up in three wider hollows along it. It opens into a vast round burial
 * chamber with a broken ring of standing stones, and at its far end a cairn-throne heaped with antlers, where
 * Morrowgaunt stands.
 *
 * The map sits at x 1600..1688 and z 860..1036, north of the Rift (x 1600..1636, z 800..836), so the two never
 * share a cell.
 */
export const MORROW_DEN = {
  name: 'The Antlered Barrow',
  banner: ['Beneath Wyndmere Moor', 'The Antlered Barrow'],
  ox: 1600,
  oz: 860,
  w: 88,
  d: 176,
  floor: 2,
  wall: 7,
  /** The exit gate across the entry hall, and where a hunter first stands. */
  gate: { x: 1644, z: 1032.8 },
  spawn: { x: 1644, z: 1026 },
  /** Morrowgaunt's post, in the middle of the burial chamber. */
  nest: { x: 1644, z: 892 },
  /** The ground Morrowgaunt keeps to. */
  ring: { x: 1644, z: 894, r: 22 },
  /** The burial chamber. */
  hall: { x: 1644, z: 894, r: 27 },
  /** The cairn-throne of antlers, against the far wall. */
  throne: { x: 1644, z: 868.5 },
  /** Centre line of the passage grave, entry first, in local cells. */
  path: [[44, 171], [44, 158], [34, 146], [27, 132], [34, 118], [52, 108], [60, 94], [52, 80], [42, 70], [44, 60]],
  halfWidth: 4.2,
  /** Wide hollows along the way where the Gloamhounds lie up: [x, z, radius] in local cells. */
  hollows: [[27, 132, 9], [55, 106, 9], [52, 80, 8.5]],
  /** The broken ring of standing stones in the chamber: [x, z, radius] in local cells. Not walkable. */
  stones: [[59.3, 18.7, 1.5], [65.6, 34, 1.5], [59.3, 49.3, 1.5], [28.7, 49.3, 1.5], [22.4, 34, 1.5], [28.7, 18.7, 1.5]],
  /** Fallen stones of the ring, lying where they toppled: [x, z, yaw] in local cells. Walkable round, not over. */
  fallen: [[53, 53, 0.6], [36, 14, -1.1]],
  /** Where the Gloamhounds stand guard, in world coordinates: four packs and two at the chamber door. */
  guards: [
    [1641, 1011], [1638, 1014], [1636, 1008],
    [1625, 995], [1629, 991], [1624, 988], [1630, 986],
    [1653, 969], [1658, 965], [1652, 962],
    [1650, 943], [1655, 939], [1648, 937],
    [1640, 925], [1645, 927],
  ],
  /**
   * The rune gate on the open moor of Wyndmere, the north-east tile of the Falenstine Marches, in a clearing in
   * the woods at the end of the Barrow Track. City-local (360, -204), facing south down the track toward the
   * farms and the city; an old barrow mound and its standing stones rise behind it. A hunter lands in front of
   * it, on the track side, when they leave the barrow.
   */
  outer: {
    local: { x: 360, z: -204 },
    gate: { x: 2520, z: 84, yaw: 0 },
    landing: { x: 2520, z: 87.4 },
  },
  /** The hunter level the barrow is meant for. */
  level: 75,
};

/** True for a world position inside the barrow's map. */
export function inMorrowDen(x, z) {
  const V = MORROW_DEN;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}
