/**
 * The Primeval Basin: the lair of Sobekar, the River King, at the bottom of a sinkhole in the Southmead jungle
 * (Noreldin), reached through the monster gate that stands by the Tyrant Rex's hunting ground. Shared by the client's
 * den builder and the World 1 server, which needs the region, the landing spots and the monster posts but cannot
 * import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north): a winding gorge
 * between walls of banded sandstone hung with fern and studded with amber, under the fossil ribs of things that died
 * here long ago, with three wide nesting grounds where packs of Sickleclaw Raptors keep their eggs. It opens into
 * the basin itself: a round, flooded floor under the open sky, ankle-deep all over, ringed with cycads and horsetails,
 * a waterfall coming down the far wall into a deep pool, and Sobekar lying in the middle of it.
 *
 * The map sits at x 2050..2140 and z 1200..1380, clear of every other den.
 */
const YAW = 2.4;
const GATE = { x: -226, z: 196 };

export const SOBEKAR_DEN = {
  name: 'The Primeval Basin',
  banner: ['Beneath the Southmead Jungle', 'The Primeval Basin'],
  ox: 2050,
  oz: 1200,
  w: 90,
  d: 180,
  floor: 2,
  wall: 7.5,
  /** The exit gate across the entry hall, and where a hunter first stands. */
  gate: { x: 2095, z: 1376.8 },
  spawn: { x: 2095, z: 1370 },
  /** Sobekar's post, in the middle of the basin. */
  nest: { x: 2095, z: 1236 },
  /** The ground Sobekar keeps to: centred on his post, so the World 1 server's lunges agree with the solo ones. */
  ring: { x: 2095, z: 1236, r: 25 },
  /** The flooded basin. */
  hall: { x: 2095, z: 1238, r: 32 },
  /** The waterfall against the far wall, and the deep pool it falls into (not walkable). */
  falls: { x: 2095, z: 1205.5 },
  pool: { x: 2095, z: 1210.5, r: 4.6 },
  /** How deep the water stands over the basin floor. */
  water: 0.22,
  /** Centre line of the gorge, entry first, in local cells. */
  path: [[45, 175], [45, 163], [56, 151], [62, 137], [52, 125], [34, 117], [26, 103], [32, 89], [44, 79], [45, 68]],
  halfWidth: 4.8,
  /** Nesting grounds along the way where the raptors keep their eggs: [x, z, radius] in local cells. */
  hollows: [[62, 139, 10], [30, 111, 10], [38, 85, 9.5]],
  /** Great fossil ribs that stand up out of the basin floor: [x, z, radius] in local cells. Not walkable. */
  posts: [[21, 30, 1.7], [69, 30, 1.7], [23, 54, 1.7], [67, 54, 1.7]],
  /** Where the Sickleclaw Raptors stand guard, in world coordinates: four packs along the gorge and two at the basin's mouth. */
  guards: [
    [2096, 1358], [2093, 1355], [2098, 1353],
    [2110, 1341], [2114, 1337], [2108, 1335], [2113, 1332],
    [2081, 1313], [2077, 1309], [2083, 1307],
    [2087, 1287], [2091, 1283], [2085, 1281],
    [2093, 1271], [2098, 1270],
  ],
  /**
   * The rune gate in the Southmead jungle (Noreldin), a short walk south-west of the Tyrant Rex's post, facing it. A
   * hunter lands in front of it, on the Rex's side, when they leave the basin.
   */
  outer: {
    gate: { x: GATE.x, z: GATE.z, yaw: YAW },
    landing: { x: Math.round((GATE.x + Math.sin(YAW) * 3.4) * 100) / 100, z: Math.round((GATE.z + Math.cos(YAW) * 3.4) * 100) / 100 },
  },
  /** The hunter level the basin is meant for. */
  level: 40,
};

/** True for a world position inside the basin's map. */
export function inSobekarDen(x, z) {
  const V = SOBEKAR_DEN;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}
