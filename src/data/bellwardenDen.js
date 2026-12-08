import { gateSite } from './casindora.js';

/**
 * The Sunken Belfry: the sea cave under Wreckers Strand where Bellwarden, the Drowned Belfry, has made its lair,
 * reached through the monster gate at the end of the East Road. Shared by the client's den builder and the World 1
 * server, which needs the region, the landing spots and the monster posts but cannot import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north): a tide-washed
 * tunnel of wet black rock winds past tide pools, kelp and the timbers of wrecked boats, with wide grottos where
 * packs of Shellscuttlers live. It opens into a vast flooded cavern where a church drowned long ago: broken arches,
 * pews half under the shallow water, and a sea-arch at the far end that lets in shafts of light. Bellwarden waits
 * in the nave, its tower shell where the church's own belfry should be.
 */
const SITE = gateSite('belfry');

export const BELLWARDEN_DEN = {
  name: 'The Sunken Belfry',
  banner: ['Beneath Wreckers Strand', 'The Sunken Belfry'],
  ox: 1900,
  oz: 800,
  w: 90,
  d: 180,
  /** Height of the walking floor, and of the shallow water over the drowned church and the tide pools. */
  floor: 2,
  water: 2.38,
  wall: 7,
  /** The exit gate across the entry hall, and where a hunter first stands. */
  gate: { x: 1945, z: 976.8 },
  spawn: { x: 1945, z: 970 },
  /** Bellwarden's post, in the middle of the nave. */
  nest: { x: 1945, z: 842 },
  /** The ground Bellwarden keeps to. */
  ring: { x: 1945, z: 842, r: 23 },
  /** The drowned church: the cavern round its nave. */
  hall: { x: 1945, z: 840, r: 30 },
  /** The sea-arch in the far wall, where the light and the tide come in. */
  arch: { x: 1945, z: 806 },
  /** Centre line of the tunnel, entry first, in local cells. */
  path: [[45, 175], [45, 161], [54, 149], [60, 136], [52, 124], [37, 117], [28, 103], [33, 90], [44, 80], [45, 68]],
  halfWidth: 4.2,
  /** Wide grottos along the way where the Shellscuttlers nest: [x, z, radius] in local cells. */
  hollows: [[60, 136, 9], [37, 117, 8], [29, 101, 8], [44, 81, 7]],
  /** Tide pools in the grottos: shallow water over the floor, [x, z, radius] in local cells. */
  pools: [[64, 140, 4.5], [33, 113, 4], [25, 98, 3.6], [49, 84, 3.2], [55, 155, 2.6]],
  /** What is left of the nave's arcade: broken pillars standing in the water, [x, z, radius] in local cells. */
  pillars: [[27, 24, 1.8], [63, 24, 1.8], [24, 42, 1.8], [66, 42, 1.8], [27, 60, 1.8], [63, 60, 1.8]],
  /** Pews half sunk in the side aisles: [x, z, yaw] in local cells. Not walkable. */
  pews: [[20, 30, 0.08], [20, 35, -0.1], [69, 31, -0.06], [70, 36, 0.12], [19, 50, 0.15], [71, 49, -0.12], [21, 54, -0.05], [69, 55, 0.07]],
  /** Wrecked boats run aground in the tunnel and on the church floor: [x, z, yaw, scale] in local cells. */
  wrecks: [[57, 130, 0.9, 1], [26, 104, -0.5, 0.9], [36, 66, 1.4, 1.1], [22, 63, 0.4, 1]],
  /** Where the Shellscuttlers stand guard, in world coordinates: four packs and two at the church door. */
  guards: [
    [1955, 943], [1959, 938], [1953, 935], [1962, 933],
    [1937, 920], [1940, 915], [1934, 913],
    [1929, 903], [1932, 898], [1926, 897],
    [1942, 884], [1946, 879], [1940, 878],
    [1941, 869], [1949, 869],
  ],
  /**
   * The rune gate on Wreckers Strand, the east-coast tile of the Falenstine Marches: in the clearing where the
   * East Road ends above the shore, facing down the road. A hunter lands in front of it, on the road side, when
   * they leave the belfry. City-local (404, 42): Falenstine's origin is (2160, 288).
   */
  outer: {
    y: SITE.y,
    gate: { x: SITE.x, z: SITE.z, yaw: 0 },
    landing: { x: SITE.x, z: SITE.z + 3.4 },
  },
  /** The hunter level the belfry is meant for. */
  level: 85,
};

/** True for a world position inside the belfry's map. */
export function inBellwardenDen(x, z) {
  const V = BELLWARDEN_DEN;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}
