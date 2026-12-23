import { noise, segDist, vnoise } from './denPlans.js';

/**
 * The Darksycle Den's layout, shared by the client's map (src/world/darksycleDen.js) and the World 1 server, so the
 * server's monsters keep to the same floor the hunter walks on.
 *
 * Layout (local cells, x across, z along; the hunter arrives at the high-z end and walks north): a small chamber
 * before the rune gate, then a winding cave through three hollows where the dragon's brood waits, and at its end the
 * lair, a great round cavern with the dragon on its nest. The first of the brood is well past the first bend and the
 * dragon is the whole length of the cave away, so nothing notices a hunter who has only just arrived
 * (tests/darksycle-den.test.js holds it to that).
 *
 * The map sits at x 800..896 and z 800..972, clear of every other den.
 */
export const DARKSYCLE_DEN = {
  ox: 800,
  oz: 800,
  w: 96,
  d: 172,
  floor: 2,
  /** The raised nest the dragon stands on: centre (local cells), radius and height, and the step up round it. */
  nest: { x: 48, z: 26, r: 5, h: 3 },
  step: { r: 7.6, h: 2.5 },
  /** The lair: a round cavern about the nest (local cells). */
  lair: { x: 48, z: 32, r: 22 },
  /** The chamber a hunter arrives in, and the corridor out behind it, as wide as the rune gate across it (local cells). */
  arrival: { x0: 39, x1: 57, z0: 153, z1: 168 },
  hall: { x0: 43, x1: 52, z0: 160 },
  /** The exit gate across the corridor, and where a hunter first stands (local). */
  gate: { x: 48, z: 168.4 },
  spawn: { x: 48, z: 162 },
  /** The middle of the winding way, from the arrival to the mouth of the lair (local cells). */
  path: [
    [48, 162], [48, 150], [39, 140], [25, 136], [18, 128], [19, 119], [31, 111], [50, 108], [68, 105], [78, 97],
    [76, 87], [62, 81], [44, 79], [31, 73], [33, 64], [42, 58], [48, 51],
  ],
  /** How wide the way is, either side of that line, before the rock's own unevenness. */
  halfWidth: 3.9,
  /** The hollows along the way, in the order a hunter meets them (local cells). */
  hollows: [
    { id: 'gloamcaps', name: 'Gloamcap Hollow', x: 17, z: 128, r: 8.6 },
    { id: 'blades', name: 'The Shed Blades', x: 78, z: 95, r: 9 },
    { id: 'bones', name: 'The Old Bones', x: 28, z: 70, r: 8 },
  ],
  /** Still dusk-water, ankle deep, off the walking line: [x, z, radius] (local cells). */
  pools: [[11.5, 126, 3.2], [83.5, 98.5, 3], [31, 36, 3.6], [65, 38, 3.2]],
  /** The stone columns that hold the lair's roof: [x, z, radius] (local cells). Nobody walks through one. */
  columns: [[32, 24, 1.7], [64, 24, 1.7], [34, 46, 1.5], [62, 46, 1.5]],
  /**
   * The dragon's brood: Gate Wraiths and Void Slimes drawn to the dark of its lair (local cells). They wait in the
   * hollows, clear of the arrival and of the lair, so a hunter meets them in ones and twos on the way in.
   */
  guards: [
    ['wraith', 13, 131],
    ['wraith', 80, 91],
    ['wraith', 25, 68],
    ['voidslime', 20, 124],
    ['voidslime', 73, 97],
  ],
};

const V = DARKSYCLE_DEN;
const W = V.w;
const D = V.d;

/** The nest, the arrival and the lair in world coordinates. */
export const DARKSYCLE_NEST = { x: V.ox + V.nest.x, z: V.oz + V.nest.z };
export const DARKSYCLE_SPAWN = { x: V.ox + V.spawn.x, z: V.oz + V.spawn.z };

export function inDarksycleDen(x, z) {
  return x >= V.ox && z >= V.oz && x < V.ox + W && z < V.oz + D;
}

/** Local cells inside the hall (the way out). */
export function inDarksycleHall(lx, lz) {
  return lx >= V.hall.x0 && lx <= V.hall.x1 && lz >= V.hall.z0;
}

/** How far a local point is from the middle of the winding way. */
export function darksycleWayDist(lx, lz) {
  let best = Infinity;
  for (let k = 0; k < V.path.length - 1; k++) best = Math.min(best, segDist(lx, lz, V.path[k][0], V.path[k][1], V.path[k + 1][0], V.path[k + 1][1]));
  return best;
}

let PLAN = null;

/** The den's floor plan, cell by cell: 1 where a hunter can stand. Pure, built once, the same on the server as on every client. */
export function planDarksycleDen() {
  if (PLAN) return PLAN;
  const open = new Uint8Array(W * D);
  const A = V.arrival;
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const cx = x + 0.5;
      const cz = z + 0.5;
      // The rock is uneven in long swells, with a little roughness cell by cell.
      const swell = vnoise(x * 0.21, z * 0.21, 61) * 1.5 + noise(x, z, 62) * 0.5;
      let isOpen = darksycleWayDist(cx, cz) < V.halfWidth + swell;
      for (const h of V.hollows) if (Math.hypot(cx - h.x, cz - h.z) < h.r + swell - 0.8) isOpen = true;
      if (Math.hypot(cx - V.lair.x, cz - V.lair.z) < V.lair.r + swell - 1) isOpen = true;
      // The arrival chamber is square to the gate, its far corners rounded off.
      if (x >= A.x0 && x < A.x1 && z >= A.z0 && z < A.z1 && Math.abs(cx - V.gate.x) - (cz - A.z0) < 6) isOpen = true;
      for (const [px, pz, pr] of V.columns) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if (x < 3 || z < 3 || x >= W - 3 || z >= A.z1) isOpen = false;
      if (inDarksycleHall(x, z)) isOpen = true;
      open[z * W + x] = isOpen ? 1 : 0;
    }
  }
  PLAN = { open };
  return PLAN;
}

/** The floor height at (x, z), or null where the cave wall or a column stands (or outside the den). */
export function darksycleFloorAt(x, z) {
  if (!inDarksycleDen(x, z)) return null;
  const lx = Math.floor(x - V.ox);
  const lz = Math.floor(z - V.oz);
  if (!planDarksycleDen().open[lz * W + lx]) return null;
  const d = Math.hypot(lx + 0.5 - V.nest.x, lz + 0.5 - V.nest.z);
  return d < V.nest.r ? V.nest.h : d < V.step.r ? V.step.h : V.floor;
}

/** The guards' posts in world coordinates: [type, x, z]. */
export function darksycleGuardPosts() {
  return V.guards.map(([type, lx, lz]) => [type, V.ox + lx + 0.5, V.oz + lz + 0.5]);
}
