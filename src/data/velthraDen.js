import { FALENSTINE } from './falenstine.js';
import { gateSite } from './casindora.js';

/**
 * The Briarheart Hollow: the lair of Velthra, the Briar Queen, under the ancient elm in the Oldroot Forest (the north
 * tile of the Falenstine Marches), reached through the monster gate in the clearing there. Shared by the client's
 * den builder and the World 1 server, which needs the region, the landing spots and the monster posts but cannot
 * import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north): a winding tunnel
 * of elm roots under briar arches, lit by pools of glowing sap, giant fungi and drifting fireflies, with wide root
 * chambers where packs of Thornlings nest. It opens into a vast hollow inside the elm's root bowl, roofed by the
 * great roots like the vault of a cathedral, where a shaft of green-gold light falls through the trunk onto the
 * floor. Velthra waits before her throne of thorns at the far end.
 */
/** The gate stands out in Casindora's wilds (src/data/casindora.js, GATE_SITES), given here from Falenstine's corner. */
const SITE = gateSite('briarheart');
const LX = SITE.x - FALENSTINE.ox;
const LZ = SITE.z - FALENSTINE.oz;

export const VELTHRA_DEN = {
  name: 'The Briarheart Hollow',
  banner: ['Beneath the Oldroot Forest', 'The Briarheart Hollow'],
  ox: 1750,
  oz: 800,
  w: 90,
  d: 180,
  floor: 2,
  wall: 6.6,
  /** The exit gate across the entry hall, and where a hunter first stands. */
  gate: { x: 1795, z: 976.8 },
  spawn: { x: 1795, z: 970 },
  /** Velthra's post, before her throne. */
  nest: { x: 1795, z: 830 },
  /** The ground Velthra keeps to: centred on her post, so the World 1 server's lunges agree with the solo ones. */
  ring: { x: 1795, z: 830, r: 24 },
  /** The great hollow in the root bowl. */
  hall: { x: 1795, z: 836, r: 30 },
  /** Her throne of thorns, against the far wall. */
  throne: { x: 1795, z: 808 },
  /** Centre line of the root tunnel, entry first, in local cells. */
  path: [[45, 175], [45, 163], [56, 151], [62, 139], [55, 125], [40, 115], [29, 103], [29, 89], [40, 79], [45, 68]],
  halfWidth: 4.4,
  /** Wide root chambers along the way where the Thornlings nest: [x, z, radius] in local cells. */
  hollows: [[60, 141, 9], [33, 108, 9.5], [31, 88, 8.5]],
  /** Great roots coming down from the bowl's roof to the floor like the columns of a nave: [x, z, radius]. */
  pillars: [[22, 30, 2.2], [68, 30, 2.2], [26, 52, 1.9], [64, 52, 1.9]],
  /** Glowing sap pools in the hollow's floor: [x, z, radius] in local cells. Walkable (shallow). */
  pools: [[33, 20, 3.2], [58, 18, 2.8], [30, 46, 2.4], [61, 44, 2.6]],
  /** Where the Thornlings stand guard, in world coordinates: five packs along the tunnel and two at the hollow's mouth. */
  guards: [
    [1797, 958], [1796, 955], [1800, 953],
    [1809, 944], [1813, 940], [1806, 938],
    [1786, 912], [1781, 908], [1788, 905],
    [1778, 891], [1784, 886], [1779, 884],
    [1791, 878], [1788, 874],
    [1792, 866], [1798, 866],
  ],
  /**
   * The rune gate in a clearing of the Oldroot Forest, the north tile of the Falenstine Marches, under the ancient elm.
   * It faces west, toward the King's Road; a hunter lands in front of it, on that side, when they leave the hollow.
   */
  outer: {
    local: { x: LX, z: LZ },
    /** The level ground the gate stands on. */
    y: SITE.y,
    gate: { x: SITE.x, z: SITE.z, yaw: -Math.PI / 2 },
    landing: { x: SITE.x - 3.4, z: SITE.z },
    /** The ancient elm the hollow lies under, just behind the gate (world). */
    elm: { x: SITE.x + 9, z: SITE.z - 1 },
  },
  /** The hunter level the hollow is meant for. */
  level: 80,
};

/** True for a world position inside the hollow's map. */
export function inVelthraDen(x, z) {
  const V = VELTHRA_DEN;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}
