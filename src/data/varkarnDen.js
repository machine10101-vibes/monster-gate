/**
 * The Ironhide Hollow: the burrow of Varkarn the Unbreakable under the dunes west of the Oasis, reached
 * through the monster gate on the sand there. Shared by the client's den builder and the World 1 server,
 * which needs the region, the landing spots and the monster posts but cannot import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north): a winding
 * sandstone burrow, its walls shot through with the living crystal vein Varkarn was born in, with three wide
 * hollows where Tusk Beetles nest. It opens into a vast vault whose roof has fallen in, so a shaft of desert
 * light falls on the middle of the floor. Shed chitin plates as big as houses lean against the walls, and
 * Varkarn stands before the heart of the crystal vein at the far end.
 */
export const VARKARN_DEN = {
  name: 'The Ironhide Hollow',
  banner: ['Beneath the Oasis Sands', 'The Ironhide Hollow'],
  ox: 1450,
  oz: 800,
  w: 72,
  d: 150,
  floor: 2,
  wall: 6.4,
  /** The exit gate across the entry hall, and where a hunter first stands. */
  gate: { x: 1486, z: 946.8 },
  spawn: { x: 1486, z: 940 },
  /** Varkarn's post, in the middle of the vault. */
  nest: { x: 1486, z: 824 },
  /** The ground Varkarn keeps to. */
  ring: { x: 1486, z: 826, r: 22 },
  /** The vault. */
  hall: { x: 1486, z: 826, r: 25 },
  /** The heart of the crystal vein, against the far wall. */
  heart: { x: 1486, z: 804.5 },
  /** Centre line of the burrow, entry first, in local cells. */
  path: [[36, 145], [36, 133], [44, 121], [50, 107], [41, 95], [28, 86], [22, 72], [30, 60], [36, 50]],
  halfWidth: 4.4,
  /** Wide hollows along the way where the Tusk Beetles nest: [x, z, radius] in local cells. */
  hollows: [[50, 107, 9], [28, 86, 9], [23, 70, 8]],
  /** Pillars of sandstone and crystal that hold up what is left of the vault's roof: [x, z, radius] in local cells. */
  pillars: [[20, 34, 1.8], [52, 34, 1.8], [18, 16, 1.5], [54, 16, 1.5]],
  /** Shed chitin plates leaning against the vault wall: [x, z, yaw] in local cells. Not walkable. */
  plates: [[13, 26, 0.5], [59, 27, -0.5], [24, 7, 0.2], [48, 7, -0.2]],
  /** Where the Tusk Beetles stand guard, in world coordinates: four packs and two at the vault door. */
  guards: [
    [1493, 922], [1497, 918], [1491, 917],
    [1500, 909], [1503, 904], [1497, 902],
    [1478, 888], [1482, 883], [1475, 881],
    [1474, 871], [1470, 867], [1477, 865],
    [1483, 851], [1489, 851],
  ],
  /**
   * The rune gate on the open sand west of the Oasis (Noreldin), facing the water. A hunter lands in front
   * of it, on the Oasis side, when they leave the hollow.
   */
  outer: {
    gate: { x: -76, z: 432, yaw: Math.PI / 2 },
    landing: { x: -72.6, z: 432 },
  },
  /** The hunter level the hollow is meant for. */
  level: 70,
};

/** True for a world position inside the hollow's map. */
export function inVarkarnDen(x, z) {
  const V = VARKARN_DEN;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}
