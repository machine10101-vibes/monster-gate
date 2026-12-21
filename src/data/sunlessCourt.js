/**
 * The Sunless Court: the drowned hall of the dark elves under the sea off Vinecrest (the Northern Jungle,
 * Noreldin), where Prince Noctyr, the Dark Prince, keeps his throne. The way in is below the water line: in the bay
 * at Vinecrest's north-west corner the dark elves' wards hold the sea back from a stair cut down through the beach to
 * a round floor on the sea bed, and the monster gate stands there with walls of water all round it. Shared by the
 * client's den builder and the World 1 server, which needs the region, the landing spots, the monster posts and the
 * floor (so its dark elves keep to the ground a hunter walks on) but cannot import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north): a straight way runs
 * the whole length of the court through three halls, each held by a company of dark elves. The Drowned Gallery is a
 * colonnade, the Moonless Cloister a round court about a black well, the Hall of Veils a wide guard hall where the
 * Prince's Shadowguard stands. Across the way out of each hangs a veil of shadow that stands while any of that
 * hall's company does. Past the last veil is the Sunless Throne, a great round hall under a dome of dark glass with
 * the sea above it, and the Dark Prince before his throne.
 *
 * The map sits at x 2350..2440 and z 1200..1420, clear of every other den.
 */

/**
 * The Drowned Stair, in world coordinates (Vinecrest is the land at x 0..144, z -432..-288). The stair runs west
 * down a lane `half` wide either side of `z`: the top step is at `topX` on the beach, and every stride west of that
 * is a step down until `floor`, which lies deep enough that the whole gate stands under the water line. The round
 * floor is `well`, with the gate near its far side looking back up the stair. `apron` is how far east of the top step the beach is levelled, and `moat` how far round the dry ground the
 * sea bed is cut down, so that the walls a hunter sees from the floor are water from top to bottom. To move the
 * whole thing, move these (keep the well in the sea and the top step on the shore: print the land's heights first),
 * then run scripts/gen-roam-spots.mjs.
 */
const STAIR = { topX: 33, z: -404.5, half: 4.5, floor: -10.5, top: 1, apron: 6, moat: 3.5, well: { x: 13, r: 8.5 } };
const GATE = { x: 9.5, z: STAIR.z, yaw: Math.PI / 2 };
const FLOOR = 2;
/** The sea's surface (src/world/terrain.js WATER_SURFACE): ground under this, outside the dry ground, is sea. */
const SEA = 0.28;

const OX = 2350;
const OZ = 1200;
const W = 90;
const D = 220;
/** The middle of the court: the way runs straight up it. */
const MID = 45;

export const SUNLESS_COURT = {
  name: 'The Sunless Court',
  banner: ['Under the Sea off Vinecrest', 'The Sunless Court'],
  ox: OX,
  oz: OZ,
  w: W,
  d: D,
  floor: FLOOR,
  wall: 11,
  /** The exit gate across the entry hall, and where a hunter first stands. */
  gate: { x: OX + MID, z: OZ + D - 3.2 },
  spawn: { x: OX + MID, z: OZ + D - 10 },
  /** The Dark Prince's post, in the middle of the throne hall, and the ground he keeps to. */
  nest: { x: OX + MID, z: OZ + 38 },
  ring: { x: OX + MID, z: OZ + 38, r: 19 },
  /** The throne hall, for quests and the map. */
  hall: { x: OX + MID, z: OZ + 38, r: 30 },
  /** The way through: `half` wide either side of the middle, from the entry hall to the throne hall. */
  way: { x: MID, half: 4.5, z0: 60, z1: D },
  /**
   * The halls, in the order a hunter meets them: `crew` keys its guards and its veil. A hall is a box (`x0..x1`,
   * `z0..z1`) or a round court (`x, z, r`), in local cells.
   */
  halls: [
    { crew: 1, id: 'gallery', name: 'The Drowned Gallery', x0: 31, x1: 59, z0: 168, z1: 202 },
    { crew: 2, id: 'cloister', name: 'The Moonless Cloister', x: MID, z: 140, r: 17.5 },
    { crew: 3, id: 'veils', name: 'The Hall of Veils', x0: 27, x1: 63, z0: 84, z1: 114 },
    { crew: 0, id: 'throne', name: 'The Sunless Throne', x: MID, z: 38, r: 30 },
  ],
  /** The throne's dais against the north wall of the throne hall (local cells): nobody walks on it. */
  dais: { x0: 37, x1: 53, z0: 8, z1: 18 },
  /**
   * What stands in the way, as [x, z, radius, kind] in local cells; none of it can be walked through. `pillar` is a
   * column, `well` the black well of the cloister, `brazier` a bowl of cold fire.
   */
  posts: [
    // The Drowned Gallery: two rows of columns.
    [36.5, 174, 1.3, 'pillar'], [36.5, 182, 1.3, 'pillar'], [36.5, 190, 1.3, 'pillar'], [36.5, 198, 1.3, 'pillar'],
    [53.5, 174, 1.3, 'pillar'], [53.5, 182, 1.3, 'pillar'], [53.5, 190, 1.3, 'pillar'], [53.5, 198, 1.3, 'pillar'],
    // The Moonless Cloister: the well, and a ring of columns round it.
    [45, 140, 3.6, 'well'],
    [35, 130, 1.3, 'pillar'], [55, 130, 1.3, 'pillar'], [35, 150, 1.3, 'pillar'], [55, 150, 1.3, 'pillar'],
    // The Hall of Veils: columns down each side.
    [33.5, 90, 1.3, 'pillar'], [33.5, 99, 1.3, 'pillar'], [33.5, 108, 1.3, 'pillar'],
    [56.5, 90, 1.3, 'pillar'], [56.5, 99, 1.3, 'pillar'], [56.5, 108, 1.3, 'pillar'],
    // The Sunless Throne: columns round the wall, well outside the ground the Prince keeps to, and two braziers.
    [20.5, 30, 1.5, 'pillar'], [69.5, 30, 1.5, 'pillar'], [20.5, 46, 1.5, 'pillar'], [69.5, 46, 1.5, 'pillar'],
    [29.5, 60, 1.5, 'pillar'], [60.5, 60, 1.5, 'pillar'], [27.5, 17, 1.5, 'pillar'], [62.5, 17, 1.5, 'pillar'],
    [33.5, 20.5, 1.1, 'brazier'], [56.5, 20.5, 1.1, 'brazier'],
  ],
  /**
   * Where the dark elves stand guard, in world coordinates: [type, x, z, crew]. Crews 1 to 3 hold the three halls;
   * a crew falls and returns together (server/combat-loot.js).
   */
  guards: [
    // The Drowned Gallery.
    ['darkelfblade', OX + 41.5, OZ + 194.5, 1], ['darkelfblade', OX + 48.5, OZ + 190.5, 1], ['darkelfblade', OX + 42.5, OZ + 181.5, 1],
    ['darkelfblade', OX + 47.5, OZ + 177.5, 1], ['darkelfhexer', OX + 40.5, OZ + 172.5, 1], ['darkelfhexer', OX + 49.5, OZ + 172.5, 1],
    // The Moonless Cloister.
    ['darkelfblade', OX + 36.5, OZ + 147.5, 2], ['darkelfblade', OX + 53.5, OZ + 147.5, 2], ['darkelfblade', OX + 37.5, OZ + 134.5, 2],
    ['darkelfblade', OX + 52.5, OZ + 134.5, 2], ['darkelfhexer', OX + 33.5, OZ + 140.5, 2], ['darkelfhexer', OX + 56.5, OZ + 140.5, 2],
    ['darkelfhexer', OX + 45.5, OZ + 128.5, 2],
    // The Hall of Veils.
    ['shadowguard', OX + 45.5, OZ + 91.5, 3], ['darkelfblade', OX + 39.5, OZ + 106.5, 3], ['darkelfblade', OX + 50.5, OZ + 106.5, 3],
    ['darkelfblade', OX + 38.5, OZ + 97.5, 3], ['darkelfblade', OX + 51.5, OZ + 97.5, 3], ['darkelfhexer', OX + 40.5, OZ + 88.5, 3],
    ['darkelfhexer', OX + 50.5, OZ + 88.5, 3],
  ],
  /**
   * The veils: a curtain of shadow across the way on, standing while any of its crew does. `x, z` is the middle of
   * it in world coordinates, `nx, nz` the way a hunter is walking when they go through it toward the Prince, and
   * `half` how far it reaches to either side. A veil only stops a hunter going in; nobody is ever shut inside.
   */
  wards: [
    { crew: 1, x: OX + MID, z: OZ + 164, nx: 0, nz: -1, half: 4.5, name: 'The Drowned Gallery' },
    { crew: 2, x: OX + MID, z: OZ + 118, nx: 0, nz: -1, half: 4.5, name: 'The Moonless Cloister' },
    { crew: 3, x: OX + MID, z: OZ + 76, nx: 0, nz: -1, half: 4.5, name: 'The Hall of Veils' },
  ],
  /** How long a crew stays down once the last of it has fallen (seconds). */
  crewRespawn: 150,
  /**
   * The rune gate on the sea bed at the foot of the Drowned Stair (Vinecrest, Noreldin), looking back up the stair.
   * A hunter lands in front of it when they leave the court.
   */
  outer: {
    gate: { ...GATE },
    landing: { x: Math.round((GATE.x + Math.sin(GATE.yaw) * 3.4) * 100) / 100, z: Math.round((GATE.z + Math.cos(GATE.yaw) * 3.4) * 100) / 100 },
    stair: { ...STAIR, well: { ...STAIR.well } },
  },
  /** The hunter level the court is meant for. */
  level: 55,
};

const V = SUNLESS_COURT;

/**
 * The Drowned Stair at the middle of a cell of Vinecrest (world coordinates), given the ground the coast left
 * there: null where it changes nothing, else `h` (the new ground) and `kind`:
 *   - 'apron' the levelled beach at the head of the stair,
 *   - 'stair' a step, 'floor' the round floor at the bottom: both are `dry`, ground under the water line that the
 *     sea is held off,
 *   - 'moat'  sea bed beside the dry ground, cut down under the floor so the water stands as a wall over it.
 */
export function drownedStairAt(x, z, ground = 0) {
  const S = STAIR;
  const dz = Math.abs(z - S.z);
  const dWell = Math.hypot(x - S.well.x, z - S.z);
  if (dWell <= S.well.r) return { h: S.floor, kind: 'floor', dry: true };
  const inLane = dz <= S.half;
  if (inLane && x > S.well.x && x < S.topX) return { h: Math.max(S.floor, S.top - Math.ceil(S.topX - x)), kind: 'stair', dry: true };
  // The beach is levelled a little wider than the stair, for the pylons and braziers at its head.
  if (dz <= S.half + 3 && x >= S.topX && x < S.topX + S.apron) return { h: S.top, kind: 'apron', dry: false };
  if (ground >= SEA) return null;
  const dLane = x >= S.well.x && x < S.topX ? dz - S.half : Infinity;
  if (Math.min(dWell - S.well.r, dLane) <= S.moat) return { h: S.floor - 1, kind: 'moat', dry: false };
  return null;
}

/** True for a world position inside the court's map. */
export function inSunlessCourt(x, z) {
  return x >= OX && z >= OZ && x < OX + W && z < OZ + D;
}

/** The entry hall, as wide as the rune gate across it (local cells). */
export const courtEntryHall = (x, z) => x >= 39 && x < 52 && z >= D - 14 && z < D;

/** True inside a hall's outline (local coordinates). */
export function inCourtHall(hall, x, z) {
  if (hall.r) return Math.hypot(x - hall.x, z - hall.z) < hall.r;
  return x >= hall.x0 && x < hall.x1 && z >= hall.z0 && z < hall.z1;
}

let PLAN = null;

/**
 * The court's floor plan, cell by cell: `open` (a hunter can stand there) and `hall` (which hall the cell is in,
 * counted from 1, or 0 on the way between them). Pure, built once, and the same on the server as on every client.
 */
export function planSunlessCourt() {
  if (PLAN) return PLAN;
  const open = new Uint8Array(W * D);
  const hall = new Uint8Array(W * D);
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      let isOpen = Math.abs(cx - V.way.x) < V.way.half && cz >= V.way.z0 && cz < V.way.z1;
      V.halls.forEach((h, k) => {
        if (!inCourtHall(h, cx, cz)) return;
        isOpen = true;
        hall[i] = k + 1;
      });
      if (courtEntryHall(x, z)) isOpen = true;
      for (const [px, pz, pr] of V.posts) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if (x >= V.dais.x0 && x < V.dais.x1 && z >= V.dais.z0 && z < V.dais.z1) isOpen = false;
      if ((x < 2 || z < 2 || x >= W - 2 || z >= D - 1) && !courtEntryHall(x, z)) isOpen = false;
      open[i] = isOpen ? 1 : 0;
    }
  }
  PLAN = { open, hall };
  return PLAN;
}

/** The floor under (x, z) in world coordinates: its height, or null where a wall, a column or the dais stands. */
export function sunlessCourtFloorAt(x, z) {
  if (!inSunlessCourt(x, z)) return null;
  const i = Math.floor(z - OZ) * W + Math.floor(x - OX);
  return planSunlessCourt().open[i] ? FLOOR : null;
}

/** The id World 1 gives the guard at `index` of `SUNLESS_COURT.guards`. */
export const courtGuardId = (index) => `court${V.guards[index][0]}_${index}`;

/** The guards of a crew, as their indexes in `SUNLESS_COURT.guards`. */
export function courtCrew(crew) {
  const out = [];
  V.guards.forEach((g, i) => { if (g[3] === crew) out.push(i); });
  return out;
}

/** Which hall a world position is in: the hall, or null on the way between them. */
export function courtHallAt(x, z) {
  if (!inSunlessCourt(x, z)) return null;
  const k = planSunlessCourt().hall[Math.floor(z - OZ) * W + Math.floor(x - OX)];
  return k ? V.halls[k - 1] : null;
}
