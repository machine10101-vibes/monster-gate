/**
 * Blacktide Cove: the sea cave under the pirate coast (Noreldin) where Captain Blacktide, the Pirate King, holds
 * court on the deck of his wrecked flagship. The way in is the monster gate in the cave mouth of Blacktide Rock, a
 * great rock hill standing in the sea at the edge of the Shellbeach jungle, north-west of the pirate docks. Shared
 * by the client's den builder and the World 1 server, which needs the region, the landing spots, the monster posts
 * and the floor (so its pirates keep to the ground a hunter walks on) but cannot import the world builder.
 *
 * Layout (local cells, x across, z along; the hunter enters at the high-z end and walks north): three caves of wet
 * black rock, one after another, joined by narrow passages. The Powder Store, the Crew's Quarters and the Hoard each
 * hold a crew of Blacktide Corsairs and Gunners, and across the passage out of each hangs a ward that stands while
 * any of that crew does: a hunter has to fight through every cave to go on. The last passage opens onto a sand beach
 * at the edge of a great flooded grotto. The Sovereign Tide lies wrecked in the shallows there, her back broken: the
 * bow is gone, the stern half sits upright on the rocks, and the sprung planks of her waist make a gangway up to the
 * main deck. The First Mate and two gunners hold the foot of it, and a last ward hangs across it while they stand.
 * The Pirate King waits on the deck before the doors of his cabin.
 *
 * The map sits at x 2200..2290 and z 1200..1430, clear of every other den.
 */
/**
 * Blacktide Rock, on the west coast of Shellbeach where the jungle comes down to the sea: its middle, how far it
 * reaches, and how high it stands over the water. Two thirds of it stand in the sea; its east side stops short of
 * the Shellbeach road. The cave mouth is a bay cut into its south-east face at the waterline, looking down the shore
 * toward the pirate dock, and the gate stands in it, INSET strides inside the rock's edge. To move the whole thing,
 * move ROCK (and turn YAW to face the mouth another way), then run scripts/gen-roam-spots.mjs.
 */
const ROCK = { x: -390, z: 335, r: 23, h: 24 };
const YAW = 0.6;
const INSET = 8;
const GATE = {
  x: Math.round((ROCK.x + Math.sin(YAW) * (ROCK.r - INSET)) * 10) / 10,
  z: Math.round((ROCK.z + Math.cos(YAW) * (ROCK.r - INSET)) * 10) / 10,
};
const FLOOR = 2;
/** The main deck stands this far above the grotto floor. */
const DECK = FLOOR + 3;

export const PIRATE_COVE = {
  name: 'Blacktide Cove',
  banner: ['Beneath Blacktide Rock', 'Blacktide Cove'],
  ox: 2200,
  oz: 1200,
  w: 90,
  d: 230,
  floor: FLOOR,
  wall: 7.5,
  /** The exit gate across the entry hall, and where a hunter first stands. */
  gate: { x: 2245, z: 1426.8 },
  spawn: { x: 2245, z: 1420 },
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
  /** Centre line of the way through, entry first, in local cells: it runs through the middle of each cave. */
  path: [[45, 225], [45, 212], [36, 201], [29, 188], [45, 172], [61, 156], [46, 140], [31, 124], [37, 106], [45, 95], [45, 86], [45, 76]],
  halfWidth: 3.5,
  /**
   * The three caves, in the order a hunter meets them: `crew` is the number that keys its guards and its ward,
   * `x, z, r` its main chamber in local cells, `lobes` the side chambers that give it its shape.
   */
  caves: [
    { crew: 1, id: 'powder', name: 'The Powder Store', x: 29, z: 188, r: 12.5, lobes: [[20, 181, 7], [24, 198, 6]] },
    { crew: 2, id: 'quarters', name: "The Crew's Quarters", x: 61, z: 156, r: 13, lobes: [[71, 164, 7], [68, 146, 6.5]] },
    { crew: 3, id: 'hoard', name: 'The Hoard', x: 31, z: 124, r: 13, lobes: [[21, 116, 7.5], [23, 134, 6.5]] },
  ],
  /** Rock stacks standing out of the shallows, and the broken bow and fallen mainmast: [x, z, radius]. Not walkable. */
  posts: [[19, 50, 2.2], [71, 47, 2.4], [22, 27, 2], [68, 25, 2.2], [12, 38, 1.8], [78, 36, 1.8], [64, 59, 4.2], [27, 61, 2.6]],
  /**
   * Where the crew stands guard, in world coordinates: [type, x, z, crew]. Crews 1 to 3 hold the three caves and
   * crew 4 the foot of the gangway (the First Mate and his two gunners); crew 0 are the drowned who walk the beach
   * and the shallows, whom nobody has to fight. A crew falls and returns together (server/combat-loot.js).
   */
  guards: [
    // The Powder Store.
    ['corsair', 2236.5, 1399.5, 1], ['corsair', 2233.5, 1396.5, 1], ['corsair', 2225.5, 1386.5, 1], ['gunner', 2221.5, 1382.5, 1], ['gunner', 2230.5, 1380.5, 1],
    // The Crew's Quarters.
    ['corsair', 2257.5, 1360.5, 2], ['corsair', 2263.5, 1358.5, 2], ['corsair', 2260.5, 1351.5, 2], ['corsair', 2266.5, 1352.5, 2], ['gunner', 2270.5, 1362.5, 2], ['gunner', 2267.5, 1346.5, 2],
    // The Hoard.
    ['corsair', 2234.5, 1329.5, 3], ['corsair', 2228.5, 1327.5, 3], ['drownedpirate', 2226.5, 1320.5, 3], ['drownedpirate', 2233.5, 1318.5, 3], ['gunner', 2221.5, 1316.5, 3], ['gunner', 2224.5, 1333.5, 3],
    // The beach and the shallows.
    ['drownedpirate', 2240.5, 1270.5, 0], ['drownedpirate', 2250.5, 1269.5, 0], ['drownedpirate', 2231.5, 1254.5, 0], ['drownedpirate', 2257.5, 1251.5, 0], ['drownedpirate', 2245.5, 1266.5, 0],
    // The foot of the gangway.
    ['firstmate', 2245.5, 1260.5, 4], ['gunner', 2241.5, 1259.5, 4], ['gunner', 2249.5, 1259.5, 4],
  ],
  /**
   * The wards: a curtain of black tide across the way on, standing while any of its crew does. `x, z` is the middle
   * of it in world coordinates, `nx, nz` the way a hunter is walking when they go through it toward the King, and
   * `half` how far it reaches to either side. A ward only stops a hunter going in; nobody is ever shut inside.
   */
  wards: [
    { crew: 1, x: 2245, z: 1372, nx: Math.SQRT1_2, nz: -Math.SQRT1_2, half: 6.5, name: 'The Powder Store' },
    { crew: 2, x: 2246, z: 1340, nx: -Math.SQRT1_2, nz: -Math.SQRT1_2, half: 6.5, name: "The Crew's Quarters" },
    { crew: 3, x: 2245, z: 1290, nx: 0, nz: -1, half: 6.5, name: 'The Hoard' },
    { crew: 4, x: 2245, z: 1251, nx: 0, nz: -1, half: 4.5, name: 'The gangway' },
  ],
  /** How long a crew stays down once the last of it has fallen (seconds). */
  crewRespawn: 150,
  /**
   * The rune gate in the cave mouth of Blacktide Rock (Shellbeach, Noreldin), looking down the shore. A hunter
   * lands in front of it when they leave the cove. `rock` is the hill itself and `mouth` the bay cut into it: `half`
   * its half-width at the gate, `flare` how much it widens with every stride out toward the shore, `back` how far it
   * runs in behind the gate, `inset` how far the gate stands inside the rock's edge, `floor` the height of its sand,
   * `roof` how high the cave's roof hangs over that sand, and `dry` the half-width of sand the gate stands on: past
   * that, on the seaward side, the sea is left to run into the mouth.
   */
  outer: {
    gate: { x: GATE.x, z: GATE.z, yaw: YAW },
    landing: { x: Math.round((GATE.x + Math.sin(YAW) * 3.4) * 100) / 100, z: Math.round((GATE.z + Math.cos(YAW) * 3.4) * 100) / 100 },
    rock: { ...ROCK, mouth: { half: 7.5, back: 6, floor: 1.2, roof: 12.5, flare: 0.5, inset: INSET, dry: 5.6 } },
  },
  /** The hunter level the cove is meant for. */
  level: 50,
};

const V = PIRATE_COVE;

/**
 * Blacktide Rock as the land builder needs it (src/world/jungle.js): the height of the ground at a world position
 * where the rock changes it, or null where it does not. `ground` is the height the land has there without the rock.
 *
 * The rock is a sheer-sided hill: a cliff no hunter can climb all round its foot, then broken ledges up to a rounded
 * top. Its outline is uneven, and comes from sines of the bearing alone so every machine raises the same hill. The
 * cave mouth is a level bay of sand cut into its face, widening toward the shore, with a flat apron in front of it.
 */
export function coveRockAt(x, z, ground = 0) {
  const R = V.outer.rock;
  const g = V.outer.gate;
  const fx = Math.sin(g.yaw);
  const fz = Math.cos(g.yaw);
  // Along the way in (positive in front of the gate) and across it.
  const along = (x - g.x) * fx + (z - g.z) * fz;
  const across = (x - g.x) * fz - (z - g.z) * fx;
  const dx = x - R.x;
  const dz = z - R.z;
  const a = Math.atan2(dz, dx);
  // The outline swells where the mouth is cut, so there is rock enough either side of it to stand as walls.
  const wob = 1 + Math.sin(a * 3 - 1.34) * 0.08 + Math.sin(a * 5 + 0.54) * 0.05 + Math.sin(a * 9 + 4) * 0.025;
  const d = Math.hypot(dx, dz) / (R.r * wob);
  const M = R.mouth;
  const unit = (v) => Math.max(0, Math.min(1, v));
  const half = M.half + Math.max(0, along) * M.flare;
  const inBay = Math.abs(across) <= half && along >= -M.back;
  if (d >= 1) {
    // The apron: sand levelled in front of the mouth, fading into the shore as it lies. The sea is left alone.
    const out = along - M.inset;
    if (out > -3 && out < 8 && Math.abs(across) < half + 2 && ground > 0.2) {
      const t = unit((out - 3) / 5);
      const k = Math.max(t * t * (3 - 2 * t), unit((Math.abs(across) - half) / 2));
      return { h: M.floor + (ground - M.floor) * k, stone: false, bay: true };
    }
    return null;
  }
  if (inBay) {
    // Sand under the gate and on the landward side; the tide keeps the seaward side of the mouth.
    if (Math.abs(across) > M.dry && ground < 0.35) return null;
    return { h: M.floor, stone: false, bay: true };
  }
  const t = 1 - d;
  const step = (lo, hi, v) => { const u = Math.max(0, Math.min(1, (v - lo) / (hi - lo))); return u * u * (3 - 2 * u); };
  // Sheer from its very edge: a foot that eased up over a few cells could be walked up along the rim.
  const cliff = 7.5;
  // The top: a dome broken into ledges about two and a half strides high.
  const dome = (R.h - 7.5) * Math.sin(Math.min(1, t / 0.82) * Math.PI / 2) ** 1.15;
  const ledged = dome + (Math.round(dome / 2.5) * 2.5 - dome) * 0.7;
  const rough = Math.sin(x * 0.9 + z * 0.37) * 0.5 + Math.sin(x * 0.31 - z * 0.83 + 1.7) * 0.6;
  // It stands on the shore or on the sea bed, whichever is there, and never lower than the tide.
  const foot = Math.max(ground, 0.3);
  return { h: foot + cliff + ledged * step(0.08, 0.2, t) + rough * step(0.1, 0.3, t), stone: true, bay: false };
}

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
export const coveEntryHall = (x, z) => x >= 39 && x < 52 && z >= V.d - 14 && z < V.d;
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
      for (const c of V.caves) {
        if (Math.hypot(cx - c.x, cz - c.z) < c.r + n * 1.1) isOpen = true;
        for (const [px, pz, pr] of c.lobes) if (Math.hypot(cx - px, cz - pz) < pr + n * 1.1) isOpen = true;
      }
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

/** The id World 1 gives the guard at `index` of `PIRATE_COVE.guards`. */
export const coveGuardId = (index) => `cove${V.guards[index][0]}_${index}`;

/** The guards of a crew, as their indexes in `PIRATE_COVE.guards`. */
export function coveCrew(crew) {
  const out = [];
  V.guards.forEach((g, i) => { if (g[3] === crew) out.push(i); });
  return out;
}

/** Which cave a world position is in: the cave, or null on the way between them, on the beach and in the grotto. */
export function coveCaveAt(x, z) {
  const lx = x - V.ox;
  const lz = z - V.oz;
  for (const c of V.caves) {
    if (Math.hypot(lx - c.x, lz - c.z) < c.r + 1.2) return c;
    for (const [px, pz, pr] of c.lobes) if (Math.hypot(lx - px, lz - pz) < pr + 1.2) return c;
  }
  return null;
}

/** How far past a ward a point is, along the way in: negative on the entry side, positive on the King's side. */
export const coveWardDepth = (ward, x, z) => (x - ward.x) * ward.nx + (z - ward.z) * ward.nz;
/** How far to the side of a ward's middle a point is. */
export const coveWardSide = (ward, x, z) => (x - ward.x) * -ward.nz + (z - ward.z) * ward.nx;
/** A hunter held at a ward stands this far short of it. */
export const WARD_STANDOFF = 0.7;

/**
 * A standing ward and a hunter's step from (fx, fz) to (tx, tz): where the hunter ends up. A step that would carry
 * them through it from the entry side is cut short at the curtain; any other step stands. The hunter may always
 * walk out, and may always walk along it.
 */
export function coveWardStep(ward, fx, fz, tx, tz) {
  const before = coveWardDepth(ward, fx, fz);
  const after = coveWardDepth(ward, tx, tz);
  if (before >= 0) return null;
  if (after <= -WARD_STANDOFF) return null;
  if (Math.abs(coveWardSide(ward, tx, tz)) > ward.half) return null;
  const back = after + WARD_STANDOFF;
  return { x: tx - ward.nx * back, z: tz - ward.nz * back };
}
