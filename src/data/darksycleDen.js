/**
 * The Darksycle Den's layout, shared by the client's map (src/world/cave.js) and the World 1 server, so the
 * server's monsters keep to the same floor the hunter walks on.
 */
export const DARKSYCLE_DEN = {
  ox: 800,
  oz: 800,
  w: 40,
  d: 32,
  floor: 2,
  /** The raised nest the dragon stands on: centre (local cells) and radius. */
  nest: { x: 20, z: 10, r: 4.2, h: 3 },
  /** The corridor out through the south wall, as wide as the rune gate across it (local cells). */
  hall: { x0: 15, x1: 24, z0: 20 },
  /**
   * The dragon's brood: Gate Wraiths and Void Slimes drawn to the dark of its lair, posted round the cave walls
   * (local cells), clear of the torches, the crystals, the nest and the way in.
   */
  guards: [
    ['wraith', 8, 12],
    ['wraith', 32, 12],
    ['wraith', 11, 21],
    ['voidslime', 29, 21],
    ['voidslime', 31, 5],
  ],
};

const V = DARKSYCLE_DEN;

export function inDarksycleDen(x, z) {
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}

/** Local cells inside the hall (the way out). */
export function inDarksycleHall(lx, lz) {
  return lx >= V.hall.x0 && lx <= V.hall.x1 && lz >= V.hall.z0;
}

/** The floor height at (x, z), or null where the cave wall stands (or outside the den). */
export function darksycleFloorAt(x, z) {
  if (!inDarksycleDen(x, z)) return null;
  const lx = Math.floor(x - V.ox);
  const lz = Math.floor(z - V.oz);
  const edge = lx < 3 || lz < 3 || lx >= V.w - 3 || lz >= V.d - 3;
  if (edge && !inDarksycleHall(lx, lz)) return null;
  return Math.hypot(lx - V.nest.x, lz - V.nest.z) < V.nest.r ? V.nest.h : V.floor;
}

/** The guards' posts in world coordinates: [type, x, z]. */
export function darksycleGuardPosts() {
  return V.guards.map(([type, lx, lz]) => [type, V.ox + lx + 0.5, V.oz + lz + 0.5]);
}
