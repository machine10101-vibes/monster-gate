import { FALENSTINE } from './falenstine.js';
import { gateSite } from './casindora.js';

/**
 * The Thunderhold Aerie: the lair of Skyrend, the Tempest Gryphon, inside the chalk cliffs under Thunderhold Shelf
 * (the north-west tile of the Falenstine Marches), reached through the monster gate on the open down there. Shared
 * by the client's den builder and the World 1 server, which needs the region, the landing spots and the monster
 * posts but cannot import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and climbs north): a storm-wracked
 * cavern of wind-carved chalk galleries, scored by lightning and spiked with old copper rods, with nest ledges of
 * bones and torn banners where packs of Stormfledglings roost. It climbs out onto the cliff eyrie: a vast
 * open-roofed nest arena under a churning storm sky, ringed with chalk spires. Skyrend waits before its great nest
 * at the far end.
 */
/** The gate stands out in Casindora's wilds (src/data/casindora.js, GATE_SITES), given here from Falenstine's corner. */
const SITE = gateSite('aerie');
const LX = SITE.x - FALENSTINE.ox;
const LZ = SITE.z - FALENSTINE.oz;
const OX = 1600;
const OZ = 1200;

export const SKYREND_DEN = {
  name: 'The Thunderhold Aerie',
  banner: ['Beneath Thunderhold Shelf', 'The Thunderhold Aerie'],
  ox: OX,
  oz: OZ,
  w: 90,
  d: 180,
  floor: 2,
  wall: 7.2,
  /** The exit gate across the entry hall, and where a hunter first stands. */
  gate: { x: OX + 45, z: OZ + 176.8 },
  spawn: { x: OX + 45, z: OZ + 170 },
  /** Skyrend's post, before its nest. */
  nest: { x: OX + 45, z: OZ + 34 },
  /** The ground Skyrend keeps to: centred on its post, so the World 1 server's lunges agree with the solo ones. */
  ring: { x: OX + 45, z: OZ + 34, r: 24 },
  /** The open-roofed nest arena on the cliff top. */
  hall: { x: OX + 45, z: OZ + 40, r: 31 },
  /** Its great nest of torn trees, bones and banners, against the far cliff. */
  eyrie: { x: OX + 45, z: OZ + 11 },
  /** Centre line of the chalk galleries, entry first, in local cells. */
  path: [[45, 176], [45, 163], [33, 151], [27, 137], [36, 123], [54, 114], [64, 100], [59, 86], [48, 77], [45, 70]],
  halfWidth: 4.4,
  /** Wide wind-scoured galleries along the way where the Stormfledglings roost: [x, z, radius] in local cells. */
  hollows: [[29, 143, 9], [60, 107, 9.5], [53, 80, 8.5]],
  /** Chalk spires standing in the arena, each crowned with a lightning-struck copper rod: [x, z, radius]. */
  pillars: [[20, 30, 2.2], [70, 30, 2.2], [24, 58, 1.9], [66, 58, 1.9]],
  /** Rain pools in the arena floor, lit by the storm: [x, z, radius] in local cells. Walkable (shallow). */
  pools: [[33, 22, 3], [58, 20, 2.6], [30, 48, 2.4], [61, 46, 2.6]],
  /** Where the Stormfledglings roost, in world coordinates: five packs along the galleries and two at the arena's mouth. */
  guards: [
    [OX + 41, OZ + 158], [OX + 40, OZ + 154], [OX + 37, OZ + 152],
    [OX + 27, OZ + 145], [OX + 31, OZ + 140], [OX + 25, OZ + 139],
    [OX + 34, OZ + 126], [OX + 38, OZ + 122], [OX + 33, OZ + 120],
    [OX + 60, OZ + 110], [OX + 64, OZ + 106], [OX + 57, OZ + 104],
    [OX + 53, OZ + 83], [OX + 56, OZ + 78], [OX + 50, OZ + 79],
    [OX + 43, OZ + 72], [OX + 48, OZ + 72],
  ],
  /**
   * The rune gate on the open down of Thunderhold Shelf, the north-west tile of the Falenstine Marches, beside a
   * lightning-split dead oak. It faces east, down the slope; a hunter lands in front of it, on that side, when they
   * leave the aerie.
   */
  outer: {
    local: { x: LX, z: LZ },
    /** The level ground the gate stands on. */
    y: SITE.y,
    gate: { x: SITE.x, z: SITE.z, yaw: Math.PI / 2 },
    landing: { x: SITE.x + 3.4, z: SITE.z },
    /** The lightning-split oak just behind the gate (world). */
    oak: { x: SITE.x - 8, z: SITE.z + 3 },
  },
  /** The hunter level the aerie is meant for. */
  level: 90,
};

/** True for a world position inside the aerie's map. */
export function inSkyrendDen(x, z) {
  const V = SKYREND_DEN;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}
