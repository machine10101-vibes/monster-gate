import { FALENSTINE } from './falenstine.js';
import { gateSite } from './casindora.js';

/**
 * The Drowned Fen: the lair of Quagmaw, the Mire Hydra, a sunken peat cavern under the salt marsh of Saltmarch
 * Hollow (the west tile of the Falenstine Marches' middle row), reached through the monster gate in the reedy glade
 * there. Shared by the client's den builder and the World 1 server, which needs the region, the landing spots and the
 * monster posts but cannot import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north): rotting boardwalks
 * wind over shallow black water between reed beds, drowned lantern posts and the roots of bog oaks, through wide
 * flooded hollows where packs of Boglings lie in the reeds. They open into a vast flooded cavern round a mire of
 * deeper black water, where will-o'-wisps drift under a roof of peat and root. Quagmaw lies in the mire.
 */
/** The gate stands out in Casindora's wilds (src/data/casindora.js, GATE_SITES), given here from Falenstine's corner. */
const SITE = gateSite('fen');
const LX = SITE.x - FALENSTINE.ox;
const LZ = SITE.z - FALENSTINE.oz;

export const QUAGMAW_DEN = {
  name: 'The Drowned Fen',
  banner: ['Beneath Quagmire Hollow', 'The Drowned Fen'],
  ox: 1750,
  oz: 1200,
  w: 90,
  d: 180,
  floor: 2,
  wall: 6.8,
  /** The black water lies this high over the fen floor; the boardwalks stand just above it. */
  water: 2.2,
  /** The exit gate across the entry landing, and where a hunter first stands. */
  gate: { x: 1795, z: 1376.8 },
  spawn: { x: 1795, z: 1370 },
  /** Quagmaw's post, in the mire. */
  nest: { x: 1795, z: 1232 },
  /** The ground Quagmaw keeps to: centred on her post, so the World 1 server's lunges agree with the solo ones. */
  ring: { x: 1795, z: 1232, r: 25 },
  /** The great flooded cavern. */
  hall: { x: 1795, z: 1238, r: 32 },
  /** The mire itself, deeper black water round her post. Walkable (she drags you in, not the water). */
  mire: { x: 1795, z: 1232, r: 9 },
  /** A heap of drowned lanterns, wrecked punts and grave reeds against the far wall. */
  wreck: { x: 1795, z: 1208 },
  /** Centre line of the boardwalk, entry first, in local cells. */
  path: [[45, 175], [45, 164], [34, 153], [28, 140], [36, 127], [52, 119], [63, 106], [60, 92], [48, 82], [45, 70]],
  halfWidth: 4.4,
  /** Wide flooded hollows along the way where the Boglings lie up in the reeds: [x, z, radius] in local cells. */
  hollows: [[30, 146, 9], [58, 112, 9.5], [54, 88, 8.5]],
  /** Bog-oak roots that come down out of the peat roof into the cavern: [x, z, radius] in local cells. */
  pillars: [[24, 26, 2.2], [66, 26, 2.2], [22, 50, 2], [68, 50, 2]],
  /** Deeper black pools in the cavern floor: [x, z, radius] in local cells. Walkable (shallow enough). */
  pools: [[30, 16, 3.2], [62, 18, 3], [27, 56, 2.6], [64, 58, 2.8]],
  /** Where the Boglings lie in wait, in world coordinates: four packs along the fen and two at the cavern's mouth. */
  guards: [
    [1778, 1348], [1783, 1344], [1780, 1342],
    [1792, 1324], [1796, 1322], [1794, 1320],
    [1806, 1314], [1811, 1311], [1807, 1308],
    [1802, 1290], [1807, 1287], [1803, 1285],
    [1793, 1274], [1798, 1272],
    [1791, 1266], [1800, 1266],
  ],
  /**
   * The rune gate in a reedy glade of Quagmire Hollow, the west tile of the Falenstine Marches' middle row, north
   * of the city's west wall. It faces east, toward the city and the King's Road; a hunter lands in front of it, on
   * that side, when they leave the fen. A sunken mire of black water and reeds lies behind it.
   */
  outer: {
    local: { x: LX, z: LZ },
    /** The level ground the gate stands on. */
    y: SITE.y,
    gate: { x: SITE.x, z: SITE.z, yaw: Math.PI / 2 },
    landing: { x: SITE.x + 3.4, z: SITE.z },
  },
  /** The hunter level the fen is meant for. */
  level: 95,
};

/** True for a world position inside the fen's map. */
export function inQuagmawDen(x, z) {
  const V = QUAGMAW_DEN;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}
