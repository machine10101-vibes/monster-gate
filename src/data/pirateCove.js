/**
 * Blacktide Cove: the sea cave under Pirate Shore (Noreldin) where Captain Blacktide, the Pirate King, holds court
 * on the deck of his wrecked flagship, reached through the monster gate at the east end of the pirate beach. Shared
 * by the client's den builder and the World 1 server, which needs the region, the landing spots, the monster posts
 * and the floor (so its pirates keep to the ground a hunter walks on) but cannot import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north): a winding tunnel
 * of wet black rock with three smugglers' camps where Blacktide Corsairs keep watch, opening onto a sand beach at
 * the edge of a great flooded grotto. The Sovereign Tide lies wrecked in the shallows there, her back broken: the
 * bow is gone, the stern half sits upright on the rocks, and the sprung planks of her waist make a ramp up to the
 * main deck. The Pirate King stands on that deck before the doors of his cabin.
 *
 * The map sits at x 2200..2290 and z 1200..1380, clear of every other den.
 */
const YAW = -0.5;
const GATE = { x: -162, z: 372 };
const FLOOR = 2;
/** The main deck stands this far above the grotto floor. */
const DECK = FLOOR + 3;

export const PIRATE_COVE = {
  name: 'Blacktide Cove',
  banner: ['Beneath Pirate Shore', 'Blacktide Cove'],
  ox: 2200,
  oz: 1200,
  w: 90,
  d: 180,
  floor: FLOOR,
  wall: 7.5,
  /** The exit gate across the entry hall, and where a hunter first stands. */
  gate: { x: 2245, z: 1376.8 },
  spawn: { x: 2245, z: 1370 },
  /** The Pirate King's post, in the middle of the main deck. */
  nest: { x: 2245, z: 1233 },
  /** The deck he keeps to: centred on his post, so the World 1 server's lunges agree with the solo ones. */
  ring: { x: 2245, z: 1233, r: 9.5 },
  /** The flooded grotto. */
  hall: { x: 2245, z: 1242, r: 34 },
  /** The grotto's outline: a squared-off ellipse round `cx, cz` (local cells). */
  grotto: { cx: 45, cz: 42, rx: 36, rz: 35, power: 2.6 },
  /** The shallows stop here (local z): south of it the grotto floor is a dry sand beach. */
  beachZ: 65,
  /** The floor under the shallows, and the water's surface. */
  shallows: FLOOR - 0.1,
  water: FLOOR + 0.12,
  /**
   * The wreck (local cells). `deck` is the walkable main deck at `y`; `castle` is the sterncastle north of it (not
   * walkable); a rail one cell wide closes both sides and the broken southern edge, except where `ramp` comes up.
   */
  deck: { x0: 36, x1: 54, z0: 22, z1: 46, y: DECK },
  castle: { x0: 35, x1: 55, z0: 10, z1: 22 },
  ramp: { x0: 41, x1: 49, z0: 46, z1: 57 },
  /** Centre line of the tunnel, entry first, in local cells. */
  path: [[45, 175], [45, 163], [34, 152], [28, 138], [38, 126], [56, 120], [62, 106], [54, 94], [45, 86], [45, 76]],
  halfWidth: 4.6,
  /** The smugglers' camps along the way: [x, z, radius] in local cells. */
  hollows: [[27, 140, 9.5], [59, 115, 10], [52, 92, 9]],
  /** Rock stacks standing out of the shallows, and the broken bow and fallen mainmast: [x, z, radius]. Not walkable. */
  posts: [[19, 50, 2.2], [71, 47, 2.4], [22, 27, 2], [68, 25, 2.2], [12, 38, 1.8], [78, 36, 1.8], [64, 59, 4.2], [27, 61, 2.6]],
  /**
   * Where the crew stands guard, in world coordinates: [type, x, z]. Blacktide Corsairs hold the tunnel and its
   * camps; Drowned Deckhands walk the beach and the shallows round the wreck; two corsairs keep the foot of the ramp.
   */
  guards: [
    ['corsair', 2238.5, 1353.5], ['corsair', 2236.5, 1350.5],
    ['corsair', 2225.5, 1341.5], ['corsair', 2230.5, 1337.5], ['corsair', 2224.5, 1335.5],
    ['corsair', 2256.5, 1318.5], ['corsair', 2262.5, 1313.5], ['corsair', 2255.5, 1311.5], ['corsair', 2263.5, 1319.5],
    ['corsair', 2250.5, 1294.5], ['corsair', 2255.5, 1290.5], ['drownedpirate', 2249.5, 1288.5],
    ['drownedpirate', 2240.5, 1270.5], ['drownedpirate', 2250.5, 1269.5], ['corsair', 2245.5, 1266.5],
    ['drownedpirate', 2231.5, 1254.5], ['drownedpirate', 2257.5, 1251.5],
    ['corsair', 2242.5, 1260.5], ['corsair', 2247.5, 1260.5],
  ],
  /**
   * The rune gate on Pirate Shore (Noreldin), on the sand at the east end of the beach, a short walk from the pier,
   * facing it. A hunter lands in front of it when they leave the cove.
   */
  outer: {
    gate: { x: GATE.x, z: GATE.z, yaw: YAW },
    landing: { x: Math.round((GATE.x + Math.sin(YAW) * 3.4) * 100) / 100, z: Math.round((GATE.z + Math.cos(YAW) * 3.4) * 100) / 100 },
  },
  /** The hunter level the cove is meant for. */
  level: 50,
};

const V = PIRATE_COVE;

/** True for a world position inside the cove's map. */
export function inPirateCove(x, z) {
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}

/**
 * A number 0..1 per cell, the same on every machine: whole-number arithmetic only, so the server's floor and each
 * hunter's agree cell for cell.
 */
export function coveNoise(x, z, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

/** The entry hall, as wide as the rune gate across it (local cells). */
export const coveEntryHall = (x, z) => x >= 39 && x < 52 && z >= 166 && z < V.d;
/** How far inside the grotto's outline a local point is: under 1 inside, 1 on the wall. */
export const coveGrottoShape = (x, z) => (Math.abs(x - V.grotto.cx) / V.grotto.rx) ** V.grotto.power + (Math.abs(z - V.grotto.cz) / V.grotto.rz) ** V.grotto.power;

const inRect = (r, x, z) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1;
/** The whole hull's footprint: the sterncastle, the deck and the rail round them (local cells). */
export const coveHull = (x, z) => x >= V.deck.x0 - 1 && x < V.deck.x1 + 1 && z >= V.castle.z0 && z < V.deck.z1 + 1;

/** How high the ramp stands at local z: the deck at its head, the floor of the shallows at its foot. */
export function coveRampY(z) {
  const t = Math.max(0, Math.min(1, (z - V.ramp.z0) / (V.ramp.z1 - V.ramp.z0)));
  return V.deck.y + (V.shallows - V.deck.y) * t;
}

let PLAN = null;

/**
 * The cove's floor plan, cell by cell: `open` (a hunter can stand there), `grotto` (inside the great cavern), `wet`
 * (under the shallows), `deck` (the wreck's main deck), `ramp` (the way up to it) and `hull` (the wreck's whole
 * footprint). Pure, built once, and the same on the server as on every client.
 */
export function planPirateCove() {
  if (PLAN) return PLAN;
  const W = V.w;
  const D = V.d;
  const open = new Uint8Array(W * D);
  const grotto = new Uint8Array(W * D);
  const wet = new Uint8Array(W * D);
  const deck = new Uint8Array(W * D);
  const ramp = new Uint8Array(W * D);
  const hull = new Uint8Array(W * D);
  for (let z = 0; z < D; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const cx = x + 0.5;
      const cz = z + 0.5;
      const n = coveNoise(x, z, 91);
      let dPath = Infinity;
      for (let k = 0; k < V.path.length - 1; k++) {
        const [ax, az] = V.path[k];
        const [bx, bz] = V.path[k + 1];
        dPath = Math.min(dPath, segDist(cx, cz, ax, az, bx, bz));
      }
      let isOpen = dPath < V.halfWidth + n * 1.1;
      for (const [px, pz, pr] of V.hollows) if (Math.hypot(cx - px, cz - pz) < pr + n * 1.1) isOpen = true;
      if (coveEntryHall(x, z)) isOpen = true;
      if (coveGrottoShape(cx, cz) < 1 + (n - 0.5) * 0.1) {
        isOpen = true;
        grotto[i] = 1;
        if (cz < V.beachZ + (n - 0.5) * 3) wet[i] = 1;
      }
      for (const [px, pz, pr] of V.posts) if (Math.hypot(cx - px, cz - pz) < pr) isOpen = false;
      if ((x < 2 || z < 1 || x >= W - 2 || z >= D - 1) && !coveEntryHall(x, z)) isOpen = false;
      // The wreck: the hull closes its own footprint, then the deck and the ramp open again at their own heights.
      if (coveHull(x, z)) {
        hull[i] = 1;
        isOpen = inRect(V.deck, x, z);
        deck[i] = isOpen ? 1 : 0;
      }
      if (inRect(V.ramp, x, z)) {
        ramp[i] = 1;
        isOpen = true;
      }
      // A rail down each side of the ramp while it stands well clear of the water.
      if ((x === V.ramp.x0 - 1 || x === V.ramp.x1) && z >= V.ramp.z0 && z < V.ramp.z1 && coveRampY(cz) > V.shallows + 1.1) isOpen = false;
      open[i] = isOpen ? 1 : 0;
      if (!isOpen && !hull[i]) {
        grotto[i] = grotto[i] && V.posts.some(([px, pz, pr]) => Math.hypot(cx - px, cz - pz) < pr) ? 1 : 0;
        if (!grotto[i]) wet[i] = 0;
      }
    }
  }
  PLAN = { open, grotto, wet, deck, ramp, hull };
  return PLAN;
}

/**
 * The floor under (x, z) in world coordinates: its height, or null where rock, the wreck's side or the edge of the
 * map stands. The deck is high, the ramp climbs to it, the shallows lie a hand under the dry floor.
 */
export function pirateCoveFloorAt(x, z) {
  if (!inPirateCove(x, z)) return null;
  const lx = Math.floor(x - V.ox);
  const lz = Math.floor(z - V.oz);
  const P = planPirateCove();
  const i = lz * V.w + lx;
  if (!P.open[i]) return null;
  if (P.deck[i]) return V.deck.y;
  if (P.ramp[i]) return coveRampY(z - V.oz);
  return P.wet[i] ? V.shallows : V.floor;
}
