// Where the hens live: the meadow nests round Oakhollow and the pen at Mara's Acre on Longacre.
// World 1 runs every hen (server/content.js, server/world.js tickChicken), so all hunters see the same ones;
// the browser's own Spawner fills the same nests only on a dev-server hunt without World 1.

/** The meadow nests between the gate and the village. */
export const CHICKEN_NESTS = [
  [93, 88], [97, 91], [101, 88], [105, 91], [94, 94], [99, 95], [103, 95],
  [70, 96], [64, 98], [86, 98], [78, 106], [56, 94],
];

/** Seconds before a nest's hen comes back. */
export const CHICKEN_RESPAWN = 4;

/** How close a hunter can come before a hen runs, and how fast hens walk and run. */
export const CHICKEN_FLEE_RANGE = 3.6;
export const CHICKEN_WALK = 0.95;
export const CHICKEN_RUN = 3.6;
/** How far a meadow hen strays from its nest on World 1 (the world server knows no walls or water). */
export const CHICKEN_LEASH = 5;

/** Longacre's tile corner in the world (src/world/ring.js: tile 3,6 of the ring). */
export const LONGACRE_ORIGIN = { x: -144, z: 144 };

/** The inside of a fenced pen, kept clear of the rails. `pen` is in world units. */
export function penBounds(pen) {
  return {
    cx: (pen.x0 + pen.x1) / 2,
    cz: (pen.z0 + pen.z1) / 2,
    hx: (pen.x1 - pen.x0) / 2 - 1.6,
    hz: (pen.z1 - pen.z0) / 2 - 1.6,
  };
}

/** Where a herd of `herd` beasts stands in a pen, in rows of `cols`. */
export function penSpots(bounds, herd, cols) {
  const spots = [];
  const rows = Math.ceil(herd / cols);
  for (let i = 0; i < herd; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    spots.push({
      x: bounds.cx + (c - (cols - 1) / 2) * (bounds.hx * 1.3 / Math.max(1, cols - 1)),
      z: bounds.cz + (r - (rows - 1) / 2) * (bounds.hz * 1.1 / Math.max(1, rows - 1)),
    });
  }
  return spots;
}

/** Mara's hen pen, local to Longacre (the same numbers as LONGACRE_FARMS in src/world/ring.js). */
const MARA_PEN = { x0: 84, z0: 44, x1: 114, z1: 58 };
const MARA_HERD = 8;

/** Every hen's post: where it nests and, for a penned hen, the pen it keeps inside. */
export function chickenPosts() {
  const posts = CHICKEN_NESTS.map(([x, z]) => ({ x, z, pen: null }));
  const o = LONGACRE_ORIGIN;
  const pen = penBounds({ x0: o.x + MARA_PEN.x0, z0: o.z + MARA_PEN.z0, x1: o.x + MARA_PEN.x1, z1: o.z + MARA_PEN.z1 });
  for (const s of penSpots(pen, MARA_HERD, 4)) posts.push({ x: s.x, z: s.z, pen });
  return posts;
}
