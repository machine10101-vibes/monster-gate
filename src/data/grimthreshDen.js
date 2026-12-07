import { FALENSTINE } from './falenstine.js';
import { gateSite } from './casindora.js';

/**
 * The Last Sheaf: the lair of Grimthresh, the Wicker Harvester, in the cellars and granary under a burned tithe barn
 * in the eastern meadows (the middle-row tile east of the King's Road in the Falenstine Marches), reached through the
 * monster gate standing in the barn's burned doorway. Shared by the client's den builder and the World 1 server,
 * which needs the region, the landing spots and the monster posts but cannot import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north): a winding way down
 * through the granary cellars, walled in dead corn standing higher than a man, stacked sheaves and hay bales, lit by
 * harvest candles and hung with crow perches, with wide threshing floors where packs of Strawlings wait. It opens
 * into the great harvest hall under the barn, its roof held up on charred timber posts, where Grimthresh stands
 * before the harvest altar and the smouldering pit of the wicker effigy.
 *
 * The map sits at x 1900..1990 and z 1200..1380, clear of every other den.
 */
/** The gate stands out in Casindora's wilds (src/data/casindora.js, GATE_SITES), given here from Falenstine's corner. */
const SITE = gateSite('sheaf');
const LX = SITE.x - FALENSTINE.ox;
const LZ = SITE.z - FALENSTINE.oz;

export const GRIMTHRESH_DEN = {
  name: 'The Last Sheaf',
  banner: ['Beneath the Tithe Barn', 'The Last Sheaf'],
  ox: 1900,
  oz: 1200,
  w: 90,
  d: 180,
  floor: 2,
  wall: 7,
  /** The exit gate across the entry hall, and where a hunter first stands. */
  gate: { x: 1945, z: 1376.8 },
  spawn: { x: 1945, z: 1370 },
  /** Grimthresh's post, in the middle of the harvest hall. */
  nest: { x: 1945, z: 1234 },
  /** The ground Grimthresh keeps to: centred on his post, so the World 1 server's lunges agree with the solo ones. */
  ring: { x: 1945, z: 1234, r: 24 },
  /** The great harvest hall under the barn. */
  hall: { x: 1945, z: 1236, r: 31 },
  /** The harvest altar against the far wall, and the pit where the wicker effigy smoulders before it. */
  altar: { x: 1945, z: 1207 },
  pit: { x: 1945, z: 1213.5, r: 3.2 },
  /** Centre line of the way down, entry first, in local cells. */
  path: [[45, 175], [45, 162], [34, 150], [28, 136], [38, 124], [56, 116], [64, 102], [58, 88], [46, 78], [45, 66]],
  halfWidth: 4.6,
  /** Threshing floors along the way where the Strawlings wait: [x, z, radius] in local cells. */
  hollows: [[28, 138, 9.5], [60, 110, 9.5], [52, 84, 9]],
  /** The charred timber posts that hold the barn floor up over the hall: [x, z, radius] in local cells. */
  posts: [[22, 28, 1.6], [68, 28, 1.6], [24, 52, 1.6], [66, 52, 1.6]],
  /** Where the Strawlings stand guard, in world coordinates: four packs along the way and two at the hall's mouth. */
  guards: [
    [1946, 1358], [1943, 1355], [1940, 1352],
    [1927, 1340], [1931, 1336], [1925, 1334], [1930, 1331],
    [1959, 1312], [1963, 1308], [1957, 1306],
    [1951, 1286], [1955, 1282], [1949, 1280],
    [1943, 1270], [1948, 1269],
  ],
  /**
   * The rune gate in the eastern meadows, the middle-row tile east of the King's Road in the Falenstine Marches: it stands
   * in the burned doorway of the old tithe barn, north of the Farm Road between Hollin Farm and Marrow Farm, facing
   * south toward the road. A hunter lands in front of it, on the lane side, when they leave the cellars.
   */
  outer: {
    local: { x: LX, z: LZ },
    /** The level ground the gate stands on. */
    y: SITE.y,
    gate: { x: SITE.x, z: SITE.z, yaw: 0 },
    landing: { x: SITE.x, z: SITE.z + 3.4 },
  },
  /** The hunter level the cellars are meant for. */
  level: 100,
};

/** True for a world position inside the cellars' map. */
export function inGrimthreshDen(x, z) {
  const V = GRIMTHRESH_DEN;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}
