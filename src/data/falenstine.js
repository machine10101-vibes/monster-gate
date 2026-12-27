/**
 * Falenstine: the great harbor city of Casindora, reached by the royal galleon from the Pirate Shore docks.
 *
 * It is a realm of its own (like the dens), a map at far-off world coordinates. Shared by the client's city
 * builder and the World 1 server, which needs the region, the landing spots and the zone but cannot import the
 * world builder. Everything here is pure data and plain functions, so tests can check the plan.
 *
 * Local cells: x runs east, z runs south (north is up on the map). One cell is one world unit.
 *
 *   - The city stands on the south coast. A sea inlet runs north into it as the harbor: a channel between two
 *     fortified arms (castle walls on both sides, with towers and a chain gate at the mouth), opening into a
 *     basin with stone quays. The royal galleon moors at the east quay.
 *   - A high curtain wall rings the city. Inside: the harbor plaza, the market square, the craft quarter
 *     (west), the temple and guild quarter (east), homes, and the barracks.
 *   - The castle stands at the centre of the north half, behind its own ward wall. It has three storeys. The
 *     floors are separate maps east of the city, joined to the castle door and to each other by stairs.
 */
const SHORE_PIER_X = -183.5;
const SHORE_PIER_Z = 388;

export const FALENSTINE = {
  name: 'Falenstine',
  banner: ['The Royal City', 'Falenstine'],
  /** World position of the city's north-west corner: Casindora's tiles (7, 7) to (8, 8), two by two, on its south coast. */
  ox: 2160,
  oz: 288,
  w: 288,
  d: 288,
  /** Ground levels: the city, the quays above the water, the sea bed. */
  ground: 1.6,
  quay: 1.4,
  sea: -2.6,
  /** The curtain wall's outer rectangle. */
  city: { x0: 30, x1: 250, z0: 30, z1: 232 },
  /** The harbor: the basin inside the walls and the channel out to sea between the two arms. */
  basin: { x0: 92, x1: 168, z0: 176, z1: 229 },
  channel: { x0: 112, x1: 148, z0: 229, z1: 264 },
  /** The two fortified arms that flank the channel, with a chain tower at each tip. */
  arms: [
    { id: 'west', x0: 92, x1: 112, z0: 229, z1: 262, tower: { x: 102, z: 258 } },
    { id: 'east', x0: 148, x1: 168, z0: 229, z1: 262, tower: { x: 158, z: 258 } },
  ],
  /** Where the sea begins outside the walls. */
  seaZ: 248,
  /** The castle: the keep, and the ward (lawn) inside its own wall. */
  keep: { x0: 104, x1: 156, z0: 50, z1: 100, door: { x: 130, z: 100 } },
  ward: { x0: 86, x1: 174, z0: 36, z1: 124, gate: { x0: 122, x1: 138 } },
  /** The avenue from the harbor to the castle, and the open market/harbor square. */
  avenue: { x0: 122, x1: 138, z0: 104, z1: 176 },
  square: { x0: 84, x1: 176, z0: 126, z1: 176 },
  fountain: { x: 130, z: 142, r: 4 },
  /** The north gate: open, with the King's Road to the Casindora downs beyond it. */
  northGate: { x0: 120, x1: 140, z: 30 },
  /** Where the royal galleon lies, along the east quay. */
  ship: { x: 160, z: 203, len: 44 },
  /** Where a hunter lands from the ship: on the east quay beside the gangway. */
  spawn: { x: 172, z: 196, yaw: Math.PI / 2 },
  /** Where the Pirate Shore voyage puts a hunter back on the overworld. Set by jungle.js's pier. */
  outer: { landing: { x: SHORE_PIER_X, z: SHORE_PIER_Z + 12 } },
  level: 1,
};

/**
 * The royal galleon's berth at the Pirate Shore pier (jungle.js), relative to the pier: the ship lies `shipDx`
 * east of the pier and `shipDz` down it, Captain Merrow stands on the pier, and a hunter returning from
 * Falenstine lands on the pier `landingDz` down it. The pier stands at x -183.5, z 388 on the overworld.
 */
// The royal galleon lies clear of the beach and of the fishing platform's casting spots, its stern past the surf.
export const SHORE_DOCK = { shipDx: 16.5, shipDz: 42, captainDx: 1.2, captainDz: 21, landingDz: 12 };
export const SHORE_PIER = { x: SHORE_PIER_X, z: SHORE_PIER_Z };

/** World position a hunter lands on at the Pirate Shore pier. */
export const SHORE_LANDING = { x: SHORE_PIER.x, z: SHORE_PIER.z + SHORE_DOCK.landingDz };

/**
 * The castle's three floors are interior spaces (one height field cannot hold three storeys), entered through the
 * castle door. They share the planning grid with the city's local coordinates (x 280..400), and live in their own
 * map far off the open world.
 */
export const KEEP = {
  name: 'Castle Falenstine',
  banner: ['The Royal Castle', 'Castle Falenstine'],
  /** World position of local (0, 0); the map holds local x 270..410. */
  ox: 1720,
  oz: 800,
  lx0: 270,
  lx1: 410,
  d: 300,
  /** The forecourt in the open city where the door leads out. */
  outside: { x: 130, z: 110 },
};

/** True for a world position inside the city (open world) or inside the castle's interior map. */
export function inFalenstine(x, z) {
  const V = FALENSTINE;
  return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d;
}
export function inKeep(x, z) {
  return x >= KEEP.ox + KEEP.lx0 && z >= KEEP.oz && x < KEEP.ox + KEEP.lx1 && z < KEEP.oz + KEEP.d;
}

/** World position of a local city cell, and of a local castle cell. */
export const worldOf = (lx, lz) => ({ x: FALENSTINE.ox + lx, z: FALENSTINE.oz + lz });
export const keepWorldOf = (lx, lz) => ({ x: KEEP.ox + lx, z: KEEP.oz + lz });

/* -------------------------------- castle floors -------------------------------- */

const FX0 = 280;
const FX1 = 400;
const FLOOR_LEN = 80;
const FLOOR_Z = [20, 110, 200];

/**
 * The three storeys. Each is a rectangle (120 by 80) split into a central hall and four wings. `rooms` are the
 * wings: [id, name, x0, z0, x1, z1] in local cells. Wings open onto the hall through a doorway in the shared wall.
 */
export const CASTLE_FLOORS = FLOOR_Z.map((z0, i) => {
  const hall = { x0: 320, x1: 360, z0: z0 + 4, z1: z0 + FLOOR_LEN - 4 };
  const names = [
    ['Kitchens', 'Guardroom', 'Servants\' Hall', 'Armory'],
    ['Council Chamber', 'Royal Library', 'Ballroom', 'Chapel'],
    ['Royal Chambers', 'Treasury', 'Observatory', 'War Room'],
  ][i];
  const rooms = [
    { id: `f${i + 1}-nw`, name: names[0], x0: 284, x1: 320, z0: z0 + 4, z1: z0 + 40, side: 'E' },
    { id: `f${i + 1}-sw`, name: names[1], x0: 284, x1: 320, z0: z0 + 40, z1: z0 + 76, side: 'E' },
    { id: `f${i + 1}-ne`, name: names[2], x0: 360, x1: 396, z0: z0 + 4, z1: z0 + 40, side: 'W' },
    { id: `f${i + 1}-se`, name: names[3], x0: 360, x1: 396, z0: z0 + 40, z1: z0 + 76, side: 'W' },
  ];
  return {
    level: i + 1,
    name: ['The Great Hall', 'The Throne Room', 'The Royal Gallery'][i],
    x0: FX0,
    x1: FX1,
    z0,
    z1: z0 + FLOOR_LEN,
    hall,
    rooms,
  };
});

/**
 * Doorways and stairs. A `warp` is a spot on the ground; walking onto it carries the hunter to `to`, which is
 * well clear of every warp so they do not bounce back.
 */
const F1 = CASTLE_FLOORS[0];
const F2 = CASTLE_FLOORS[1];
const F3 = CASTLE_FLOORS[2];
const HALL_X = 340;

export const FALENSTINE_WARPS = [
  { id: 'castle-in', label: 'Into the castle', from: 'city', x: 130, z: 103.5, r: 2.6, to: { realm: 'keep', x: HALL_X, z: F1.z1 - 10, yaw: Math.PI }, area: 'Castle Falenstine' },
  { id: 'castle-out', label: 'Out to the castle forecourt', from: 'keep', x: HALL_X, z: F1.z1 - 2.5, r: 2.4, to: { realm: 'city', x: 130, z: 110, yaw: 0 }, area: 'Castle Falenstine' },
  { id: 'f1-up', label: 'Up to the Throne Room', from: 'keep', x: HALL_X, z: F1.z0 + 5.5, r: 2.6, to: { realm: 'keep', x: HALL_X, z: F2.z1 - 12, yaw: Math.PI }, area: 'The Throne Room' },
  { id: 'f2-down', label: 'Down to the Great Hall', from: 'keep', x: HALL_X, z: F2.z1 - 4.5, r: 2.6, to: { realm: 'keep', x: HALL_X, z: F1.z0 + 14, yaw: 0 }, area: 'The Great Hall' },
  { id: 'f2-up', label: 'Up to the Royal Gallery', from: 'keep', x: HALL_X, z: F2.z0 + 5.5, r: 2.6, to: { realm: 'keep', x: HALL_X, z: F3.z1 - 12, yaw: Math.PI }, area: 'The Royal Gallery' },
  { id: 'f3-down', label: 'Down to the Throne Room', from: 'keep', x: HALL_X, z: F3.z1 - 4.5, r: 2.6, to: { realm: 'keep', x: HALL_X, z: F2.z0 + 14, yaw: 0 }, area: 'The Throne Room' },
];

/** A warp in world coordinates (its trigger and its arrival), whichever realm each end is in. */
export function warpWorld(w) {
  const at = (realm, x, z) => (realm === 'keep' ? keepWorldOf(x, z) : worldOf(x, z));
  const f = at(w.from, w.x, w.z);
  const t = at(w.to.realm, w.to.x, w.to.z);
  return { ...w, x: f.x, z: f.z, to: { ...w.to, x: t.x, z: t.z } };
}

/** Every spot the server must accept a jump to in Falenstine: the quay, and the arrivals of the castle door and stairs. */
export const FALENSTINE_LANDINGS = [
  { id: 'falenstine-quay', x: worldOf(FALENSTINE.spawn.x, FALENSTINE.spawn.z).x, z: worldOf(FALENSTINE.spawn.x, FALENSTINE.spawn.z).z },
  ...FALENSTINE_WARPS.map((w) => ({ id: `falenstine-${w.id}`, x: warpWorld(w).to.x, z: warpWorld(w).to.z })),
];

/* ------------------------------------ districts ------------------------------------ */

/** Named areas for the HUD, in local cells. The first match wins; later entries are the broader ones. */
export const FALENSTINE_AREAS = [
  { name: 'Castle Falenstine', x0: 86, x1: 174, z0: 36, z1: 124 },
  { name: 'The Royal Harbor', x0: 84, x1: 176, z0: 168, z1: 262 },
  { name: 'The Harbor Fort', x0: 92, x1: 168, z0: 229, z1: 264 },
  { name: 'Market Square', x0: 84, x1: 176, z0: 124, z1: 168 },
  { name: 'The Craft Quarter', x0: 32, x1: 84, z0: 104, z1: 230 },
  { name: 'The Temple Quarter', x0: 176, x1: 248, z0: 104, z1: 230 },
  { name: 'The Barracks Yard', x0: 176, x1: 248, z0: 32, z1: 104 },
  { name: 'The Old Quarter', x0: 32, x1: 86, z0: 32, z1: 104 },
  { name: 'Falenstine', x0: 0, x1: 276, z0: 0, z1: 300 },
];

export function falenstineArea(lx, lz) {
  for (const f of CASTLE_FLOORS) {
    if (lx >= f.x0 && lx < f.x1 && lz >= f.z0 && lz < f.z1) return `Castle Falenstine: ${f.name}`;
  }
  for (const a of FALENSTINE_AREAS) if (lx >= a.x0 && lx < a.x1 && lz >= a.z0 && lz < a.z1) return a.name;
  return 'Falenstine';
}

/* ------------------------------------- buildings ------------------------------------- */

/**
 * The city's buildings. `x, z` is the centre, `w` the east-west and `d` the north-south extent, `face` the way
 * the door looks (S is +z). `kind` picks the model, `h` the wall height in units. Every door opens on open ground.
 */
const b = (id, kind, label, x, z, w, d, face, h, extra = {}) => ({ id, kind, label, x, z, w, d, face, h, ...extra });

export const FALENSTINE_BUILDINGS = [
  // Old Quarter: homes in the north-west.
  ...[46, 62, 78, 94].flatMap((z, i) => [
    b(`home-w1-${i}`, 'house', 'House', 44, z, 10, 10, 'E', 6 + (i % 2), { v: i }),
    b(`home-w2-${i}`, 'house', 'House', 62, z, 10, 10, 'E', 6 + ((i + 1) % 2), { v: i + 4 }),
  ]),
  // The Craft Quarter, door to the east street.
  b('masons', 'workshop', 'Mason & Carpenter', 62, 112, 18, 14, 'E', 8, { v: 1 }),
  b('smithy', 'smithy', 'Ironvale Forge', 62, 130, 18, 14, 'E', 8),
  b('fletchery', 'shop', 'Quillfeather Fletchery', 62, 148, 18, 14, 'E', 8, { v: 2, sign: 'bow' }),
  b('tavern', 'tavern', 'The Drowned Anchor', 62, 168, 20, 16, 'E', 10),
  b('tannery', 'workshop', 'Tannery & Leatherworks', 62, 188, 18, 14, 'E', 7, { v: 3 }),
  b('stables', 'stable', 'Royal Stables', 62, 207, 22, 16, 'E', 7),
  // The Temple and Guild quarter, door to the west street.
  b('guildhall', 'guildhall', 'Hunter Guild of Falenstine', 197, 112, 26, 16, 'W', 11),
  b('exchange', 'exchange', 'Falenstine Exchange House', 198, 132, 22, 14, 'W', 9),
  b('apothecary', 'shop', 'Zerith\'s Apothecary', 198, 150, 18, 14, 'W', 8, { v: 4, sign: 'flask' }),
  b('fishmarket', 'fishmarket', 'Fish Market', 198, 169, 20, 14, 'W', 7),
  b('customs', 'customs', 'Customs House', 196, 188, 20, 14, 'W', 9),
  b('harbormaster', 'customs', 'Harbormaster\'s Office', 196, 207, 20, 14, 'W', 9, { v: 1 }),
  b('bank', 'bank', 'The Vault of Falenstine', 233, 112, 24, 16, 'W', 11),
  b('cathedral', 'cathedral', 'Cathedral of the Tide', 233, 140, 26, 26, 'W', 20),
  b('library', 'library', 'The Royal Library', 233, 172, 26, 20, 'W', 12),
  b('magetower', 'magetower', 'The Mage School', 233, 200, 14, 14, 'W', 24),
  b('warehouse', 'warehouse', 'Harbor Warehouse', 233, 222, 22, 12, 'W', 8),
  // The Barracks Yard in the north-east, and homes around it.
  b('barracks', 'barracks', 'The City Barracks', 226, 58, 40, 24, 'S', 10),
  ...[46, 62, 78, 94].map((z, i) => b(`home-e1-${i}`, 'house', 'House', 188, z, 10, 10, 'W', 6 + (i % 2), { v: i + 2 })),
];

/* ------------------------------------ stalls and props ------------------------------------ */

/** Market stalls around the square (blocking, with an awning in the given colour). */
export const FALENSTINE_STALLS = [
  { x: 96, z: 134, c: 0xb23a2a }, { x: 106, z: 134, c: 0x2a6aa8 }, { x: 154, z: 134, c: 0xd8a22a }, { x: 164, z: 134, c: 0x2a8a52 },
  { x: 96, z: 152, c: 0x7a3a8a }, { x: 106, z: 152, c: 0xb23a2a }, { x: 154, z: 152, c: 0x2a6aa8 }, { x: 164, z: 152, c: 0xd8a22a },
];

/**
 * Furniture inside the castle. `block` is the blocking half-size [hx, hz] around (x, z) (omit for wall hangings).
 * `rot` turns the piece in quarter turns: 0 faces south (+z), 1 east, 2 north, 3 west. `len`/`c` size and colour it.
 */
export const FALENSTINE_FURNITURE = [
  // The castle forecourt: two statues flanking the avenue.
  { kind: 'statue', x: 116, z: 111, rot: 0, block: [1.3, 1.3] }, { kind: 'statue', x: 144, z: 111, rot: 0, block: [1.3, 1.3] },
  // Floor 1: the Great Hall, kitchens, guardroom, servants' hall, armory.
  { kind: 'table', x: 329, z: 54, rot: 1, len: 36, c: 0xf0e6cc, block: [2, 18] },
  { kind: 'table', x: 351, z: 54, rot: 1, len: 36, c: 0xf0e6cc, block: [2, 18] },
  { kind: 'banner', x: 320.1, z: 34.75, rot: 1, c: 0x1f3a5f }, { kind: 'banner', x: 320.1, z: 60, rot: 1, c: 0xb02a2a }, { kind: 'banner', x: 320.1, z: 85.25, rot: 1, c: 0x1f3a5f },
  { kind: 'banner', x: 359.9, z: 34.75, rot: 3, c: 0x1f3a5f }, { kind: 'banner', x: 359.9, z: 60, rot: 3, c: 0xb02a2a }, { kind: 'banner', x: 359.9, z: 85.25, rot: 3, c: 0x1f3a5f },
  { kind: 'hearth', x: 283.5, z: 38, rot: 1, block: [1.5, 3.5] },
  { kind: 'table', x: 302, z: 46, rot: 0, len: 10, c: 0xe8dcc0, block: [5, 2] },
  { kind: 'cauldron', x: 296, z: 28, rot: 0, block: [1.2, 1.2] },
  { kind: 'barrel', x: 288, z: 92, rot: 0, block: [1, 1] }, { kind: 'barrel', x: 291, z: 92, rot: 0, block: [1, 1] },
  { kind: 'table', x: 302, z: 80, rot: 0, len: 10, c: 0xe8dcc0, block: [5, 2] },
  { kind: 'table', x: 378, z: 44, rot: 0, len: 14, c: 0xe8dcc0, block: [7, 2] },
  { kind: 'shelf', x: 378, z: 25.5, rot: 0, block: [3, 1] },
  { kind: 'chest', x: 391, z: 66, rot: 3, block: [1.2, 1.2] }, { kind: 'chest', x: 391, z: 90, rot: 3, block: [1.2, 1.2] },
  { kind: 'shelf', x: 378, z: 63.5, rot: 0, block: [3, 1] },
  // Floor 2: the Throne Room, council chamber, library, ballroom, chapel.
  { kind: 'throne', x: 340, z: 118, rot: 2, block: [7, 3] },
  { kind: 'banner', x: 320.1, z: 124.75, rot: 1, c: 0x6a1e8a }, { kind: 'banner', x: 320.1, z: 150, rot: 1, c: 0x1f3a5f }, { kind: 'banner', x: 320.1, z: 175.25, rot: 1, c: 0x6a1e8a },
  { kind: 'banner', x: 359.9, z: 124.75, rot: 3, c: 0x6a1e8a }, { kind: 'banner', x: 359.9, z: 150, rot: 3, c: 0x1f3a5f }, { kind: 'banner', x: 359.9, z: 175.25, rot: 3, c: 0x6a1e8a },
  { kind: 'table', x: 302, z: 140, rot: 0, len: 20, c: 0x6a2a2a, block: [10, 2] },
  { kind: 'shelf', x: 290, z: 153.5, rot: 0, block: [3, 1] }, { kind: 'shelf', x: 298, z: 153.5, rot: 0, block: [3, 1] }, { kind: 'shelf', x: 306, z: 153.5, rot: 0, block: [3, 1] },
  { kind: 'shelf', x: 290, z: 184.5, rot: 2, block: [3, 1] }, { kind: 'shelf', x: 298, z: 184.5, rot: 2, block: [3, 1] }, { kind: 'shelf', x: 306, z: 184.5, rot: 2, block: [3, 1] },
  { kind: 'table', x: 302, z: 168, rot: 0, len: 10, c: 0xe8dcc0, block: [5, 2] },
  { kind: 'table', x: 378, z: 124, rot: 0, len: 20, c: 0xf0e6cc, block: [10, 2] },
  { kind: 'altar', x: 392, z: 168, rot: 3, block: [1.5, 3.5] },
  { kind: 'table', x: 372, z: 160, rot: 1, len: 8, c: 0x8a6a4a, block: [1.5, 4] }, { kind: 'table', x: 380, z: 160, rot: 1, len: 8, c: 0x8a6a4a, block: [1.5, 4] },
  { kind: 'table', x: 372, z: 178, rot: 1, len: 8, c: 0x8a6a4a, block: [1.5, 4] }, { kind: 'table', x: 380, z: 178, rot: 1, len: 8, c: 0x8a6a4a, block: [1.5, 4] },
  // Floor 3: the Royal Gallery: royal chambers, treasury, observatory, war room.
  { kind: 'bed', x: 292, z: 213, rot: 0, c: 0x6a1e8a, block: [2.2, 3.2] }, { kind: 'bed', x: 306, z: 213, rot: 0, c: 0x1f3a5f, block: [2.2, 3.2] },
  { kind: 'hearth', x: 283.5, z: 232, rot: 1, block: [1.5, 3.5] },
  { kind: 'treasure', x: 288, z: 262, rot: 0, block: [4, 3] }, { kind: 'treasure', x: 306, z: 266, rot: 0, block: [4, 3] }, { kind: 'chest', x: 312, z: 246, rot: 1, block: [1.2, 1.2] },
  { kind: 'telescope', x: 388, z: 212, rot: 0, block: [2, 2] },
  { kind: 'table', x: 378, z: 232, rot: 0, len: 12, c: 0x2a3a6a, block: [6, 2] },
  { kind: 'table', x: 378, z: 252, rot: 0, len: 16, c: 0x6a8a5a, block: [8, 2] },
  { kind: 'banner', x: 320.1, z: 214.75, rot: 1, c: 0xe6b73c }, { kind: 'banner', x: 320.1, z: 240, rot: 1, c: 0xe6b73c }, { kind: 'banner', x: 320.1, z: 265.25, rot: 1, c: 0xe6b73c },
  { kind: 'banner', x: 359.9, z: 214.75, rot: 3, c: 0xe6b73c }, { kind: 'banner', x: 359.9, z: 240, rot: 3, c: 0xe6b73c }, { kind: 'banner', x: 359.9, z: 265.25, rot: 3, c: 0xe6b73c },
];

/* ------------------------------------- the plan ------------------------------------- */

/** Cell classes of the plan. */
export const CELL = {
  VOID: 0, GROUND: 1, ROAD: 2, WATER: 3, WALL: 4, BUILDING: 5, QUAY: 6, LAWN: 7, BEACH: 8, FLOOR: 9, INWALL: 10, PROP: 11,
};
const WALKABLE = new Set([CELL.GROUND, CELL.ROAD, CELL.QUAY, CELL.LAWN, CELL.BEACH, CELL.FLOOR]);
export const isWalkableCell = (c) => WALKABLE.has(c);

/** The cell in front of a building's door, one step out. */
export function doorFront(bd, out = 1.5) {
  const hw = bd.w / 2;
  const hd = bd.d / 2;
  if (bd.face === 'E') return { x: bd.x + hw + out, z: bd.z };
  if (bd.face === 'W') return { x: bd.x - hw - out, z: bd.z };
  if (bd.face === 'N') return { x: bd.x, z: bd.z - hd - out };
  return { x: bd.x, z: bd.z + hd + out };
}

/**
 * The open-world plan of the city, as a grid of cell classes (288 by 288, two tiles by two). Pure: the city
 * builder reads it for terrain and blockers, tests read it to check that doors and people are reachable.
 */
export function planFalenstine() {
  const V = FALENSTINE;
  const W = V.w;
  const D = V.d;
  const cls = new Uint8Array(W * D);
  const fill = (x0, z0, x1, z1, c) => {
    for (let z = Math.max(0, Math.floor(z0)); z < Math.min(D, Math.ceil(z1)); z++)
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x1)); x++) cls[z * W + x] = c;
  };
  const C = V.city;
  // Outside the walls: land (not walkable: the walls are shut), then the sea to the south.
  fill(0, 0, W, V.seaZ, CELL.VOID);
  fill(0, V.seaZ, W, D, CELL.WATER);
  // Inside the walls.
  fill(C.x0, C.z0, C.x1, C.z1, CELL.GROUND);
  // Roads and squares.
  fill(V.avenue.x0, V.avenue.z0, V.avenue.x1, V.avenue.z1, CELL.ROAD);
  fill(V.square.x0, V.square.z0, V.square.x1, V.square.z1, CELL.ROAD);
  fill(78, 104, 86, 229, CELL.ROAD);
  fill(174, 104, 182, 229, CELL.ROAD);
  fill(86, 56, 174, 62, CELL.ROAD);
  // The ward lawn.
  fill(V.ward.x0, V.ward.z0, V.ward.x1, V.ward.z1, CELL.LAWN);
  fill(V.avenue.x0, V.ward.z1 - 22, V.avenue.x1, V.ward.z1 + 2, CELL.ROAD);
  fill(86, 106, 174, 112, CELL.ROAD);
  // The harbor: quays, basin, channel.
  fill(84, 168, 176, 232, CELL.QUAY);
  fill(V.basin.x0, V.basin.z0, V.basin.x1, V.basin.z1, CELL.WATER);
  fill(V.channel.x0, V.basin.z1, V.channel.x1, V.channel.z1, CELL.WATER);
  fill(V.channel.x0, V.seaZ, V.channel.x1, D, CELL.WATER);
  fill(V.channel.x0, 229, V.channel.x1, 232, CELL.WATER);
  // Curtain wall.
  fill(C.x0, C.z0, C.x1, C.z0 + 3, CELL.WALL);
  fill(C.x0, C.z0, C.x0 + 3, C.z1, CELL.WALL);
  fill(C.x1 - 3, C.z0, C.x1, C.z1, CELL.WALL);
  fill(C.x0, C.z1 - 3, V.arms[0].x0, C.z1, CELL.WALL);
  fill(V.arms[1].x1, C.z1 - 3, C.x1, C.z1, CELL.WALL);
  // The three gates: the gatehouse passages through the curtain wall, and the lanes that join them to the inner roads.
  fill(127, C.z0 - 1, 133, 37, CELL.ROAD);
  fill(78, 33, 182, 37, CELL.ROAD);
  fill(78, 37, 86, 104, CELL.ROAD);
  fill(174, 37, 182, 104, CELL.ROAD);
  fill(C.x0 - 1, 99, 86, 105, CELL.ROAD);
  fill(174, 99, 183, 104, CELL.ROAD);
  fill(183, 99, C.x1 + 1, 104, CELL.ROAD);
  fill(C.x1 - 3, 99, C.x1 + 1, 105, CELL.ROAD);
  // The two harbor arms.
  for (const a of V.arms) fill(a.x0, a.z0, a.x1, a.z1, CELL.WALL);
  // The castle ward wall, with the gate gap on the south side.
  const Wd = V.ward;
  fill(Wd.x0, Wd.z0, Wd.x1, Wd.z0 + 2, CELL.WALL);
  fill(Wd.x0, Wd.z0, Wd.x0 + 2, Wd.z1, CELL.WALL);
  fill(Wd.x1 - 2, Wd.z0, Wd.x1, Wd.z1, CELL.WALL);
  fill(Wd.x0, Wd.z1 - 2, Wd.gate.x0, Wd.z1, CELL.WALL);
  fill(Wd.gate.x1, Wd.z1 - 2, Wd.x1, Wd.z1, CELL.WALL);
  // The keep (its door steps stay open).
  const K = V.keep;
  fill(K.x0, K.z0, K.x1, K.z1, CELL.BUILDING);
  // The smithy is a hall a hunter walks into: its lot is paved, and its own walls stop movement (src/world/smithy.js).
  for (const bd of FALENSTINE_BUILDINGS) fill(bd.x - bd.w / 2, bd.z - bd.d / 2, bd.x + bd.w / 2, bd.z + bd.d / 2, bd.kind === 'smithy' ? CELL.ROAD : CELL.BUILDING);
  // The fountain, the stalls and the statues.
  const F = V.fountain;
  for (let z = Math.floor(F.z - F.r); z <= Math.ceil(F.z + F.r); z++)
    for (let x = Math.floor(F.x - F.r); x <= Math.ceil(F.x + F.r); x++)
      if (Math.hypot(x + 0.5 - F.x, z + 0.5 - F.z) <= F.r) cls[z * W + x] = CELL.PROP;
  for (const s of FALENSTINE_STALLS) fill(s.x - 3, s.z - 2, s.x + 3, s.z + 2, CELL.PROP);
  for (const f of FALENSTINE_FURNITURE) if (f.block && f.x < 276) fill(f.x - f.block[0], f.z - f.block[1], f.x + f.block[0], f.z + f.block[1], CELL.PROP);
  return { W, D, cls, walkableAt: (x, z) => cellWalkable(cls, W, D, x, z) };
}

/**
 * The castle's interior plan: the three floors in local cells (x 270..410, z 0..300). Same grid size as the old
 * single plan, so the floor coordinates stay as written.
 */
export function planKeep() {
  const W = 420;
  const D = 300;
  const cls = new Uint8Array(W * D);
  const fill = (x0, z0, x1, z1, c) => {
    for (let z = Math.max(0, Math.floor(z0)); z < Math.min(D, Math.ceil(z1)); z++)
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, Math.ceil(x1)); x++) cls[z * W + x] = c;
  };
  for (const f of CASTLE_FLOORS) {
    fill(f.x0, f.z0, f.x1, f.z1, CELL.INWALL);
    fill(f.x0 + 2, f.z0 + 2, f.x1 - 2, f.z1 - 2, CELL.FLOOR);
    // Wing walls: a 2-cell wall along the hall edges, with a door gap in the middle of each wing.
    fill(f.hall.x0 - 2, f.z0 + 2, f.hall.x0, f.z1 - 2, CELL.INWALL);
    fill(f.hall.x1, f.z0 + 2, f.hall.x1 + 2, f.z1 - 2, CELL.INWALL);
    for (const r of f.rooms) {
      const wallX = r.side === 'E' ? f.hall.x0 - 2 : f.hall.x1;
      const mid = (r.z0 + r.z1) / 2;
      fill(wallX, mid - 3, wallX + 2, mid + 3, CELL.FLOOR);
    }
    // The wall between the two wings of one side, and its door gaps.
    fill(284, f.z0 + 38, f.hall.x0 - 2, f.z0 + 41, CELL.INWALL);
    fill(f.hall.x1 + 2, f.z0 + 38, 396, f.z0 + 41, CELL.INWALL);
    fill(300, f.z0 + 38, 306, f.z0 + 41, CELL.FLOOR);
    fill(374, f.z0 + 38, 380, f.z0 + 41, CELL.FLOOR);
  }
  for (const f of FALENSTINE_FURNITURE) if (f.block && f.x >= 276) fill(f.x - f.block[0], f.z - f.block[1], f.x + f.block[0], f.z + f.block[1], CELL.PROP);
  return { W, D, cls, walkableAt: (x, z) => cellWalkable(cls, W, D, x, z) };
}

function cellWalkable(cls, W, D, lx, lz) {
  const x = Math.floor(lx);
  const z = Math.floor(lz);
  if (x < 0 || z < 0 || x >= W || z >= D) return false;
  return isWalkableCell(cls[z * W + x]);
}
