/**
 * The floor plans of Casindora's two instances for hunters in their middle years, five bosses long each:
 *
 *   The Midnight Carnival   a travelling fair that stopped one night in the meadow by Highmead Crossing and bought a night
 *                           that does not end. A midway, rides and tents either side of it, and the big top. Level 60.
 *   The Unwritten Tale      the inside of a book that nobody finished, lying open in the wood south of Sylvaranth. Its
 *                           halls run like lines of writing, one way and then back, down to the desk it is being written
 *                           at. Level 70.
 *
 * Plain data, merged into CAS_DENS by src/data/casindoraDens.js, which also says where each gate stands (`planDen` there
 * says what each entry means). Local cells: x across, z along; the hunter comes in at the high-z end. The bosses are in
 * src/data/midCasBosses.js, the land of the two gates in src/world/midGates.js.
 */
const TAU = Math.PI * 2;
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const round1 = (v) => Math.round(v * 10) / 10;
/** `n` things round a hall, `out` from its middle, but none where a way comes in (`doors`, angles, `wide` to either side). */
const around = (r, k, n, out, size, turn, doors, wide = 0.42) => times(n, (i) => (i / n) * TAU + turn)
  .filter((a) => !doors.some((d) => Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d))) < wide))
  .map((a) => ({ k, x: round1(r.x + Math.cos(a) * out), z: round1(r.z + Math.sin(a) * out), r: size }));
/** The angle from one hall to another. */
const way = (from, to) => Math.atan2(to.z - from.z, to.x - from.x);

/** In the empty sea south of Noreldin, more than a screen's reach (96) from any land or den, and inside what World 1 lets a hunter walk (WORLD_MAX in server/protocol.js). */
const OZ = 1000;

/* ---------------------------------------------------- the Midnight Carnival ---------------------------------------------------- */

const MIDWAY = { x: 105, z: 264 }, STRIKER = { x: 54, z: 266 }, WHEEL = { x: 105, z: 204 }, CAROUSEL = { x: 161, z: 206 }, LOVE = { x: 52, z: 208 };
const MIRRORS = { x: 105, z: 148 }, ARCADE = { x: 47, z: 148 }, WIRE = { x: 152, z: 108 }, TOP = { x: 92, z: 64 };

export const CARNIVAL_DEN = {
  kind: 'carnival',
  name: 'The Midnight Carnival',
  banner: ['Through the Torn Tent', 'The Midnight Carnival'],
  area: 'The Torn Tent',
  areaBanner: ['The Highland Road', 'The Torn Tent'],
  hint: 'The Torn Tent — a fair came to Highmead for one night only, and it has been that night ever since. For a party of level 60 and up. Walk into the gate to go in.',
  enterNote: 'Four acts stand between you and the Big Top, and a red rope is across the way after each until its company is down. The Ringmaster comes on last.',
  theme: 'cave',
  // Canvas and boards: straight walls and straight ways.
  hewn: true,
  ox: 60,
  oz: OZ,
  w: 200,
  d: 312,
  wall: 7,
  // Under the wire there is only night; the lagoon is black, with lamps on it.
  fluid: 'stars',
  lake: 'midnight',
  rooms: [
    { id: 'gate', name: 'The Turnstiles', x: 105, z: 299, r: 6, h: 2.0, square: true, dressed: 'gate' },
    { id: 'midway', name: 'The Midway', ...MIDWAY, r: 21, box: [17, 21], h: 2.0, dressed: 'midway' },
    { id: 'striker', name: 'The High Striker', ...STRIKER, r: 16, h: 2.2, sides: 12, dressed: 'striker' },
    { id: 'wheel', name: 'The Big Wheel', ...WHEEL, r: 22, h: 2.4, sides: 16, dressed: 'wheel' },
    { id: 'carousel', name: 'The Gilded Roundabout', ...CAROUSEL, r: 18, h: 2.4, sides: 16, dressed: 'carousel' },
    // The Tunnel of Love: a black pool with swans on it. Nobody has come out.
    { id: 'love', name: 'The Tunnel of Love', ...LOVE, r: 14, h: 2.2, lake: 8.4, sides: 12, dressed: 'love' },
    { id: 'mirrors', name: 'The Hall of Mirrors', ...MIRRORS, r: 22, box: [22, 17], h: 2.6, dressed: 'mirrors' },
    { id: 'arcade', name: 'The Penny Arcade', ...ARCADE, r: 16, h: 2.6, square: true, dressed: 'arcade' },
    { id: 'wire', name: 'The High Wire', ...WIRE, r: 18, h: 2.8, sides: 12, dressed: 'wire' },
    { id: 'bigtop', name: 'The Big Top', ...TOP, r: 30, h: 3.4, sides: 20, dressed: 'bigtop' },
    // Where he keeps the contract, behind the curtain.
    { id: 'wagon', name: "The Ringmaster's Wagon", x: 92, z: 19, r: 11, h: 3.4, square: true, dressed: 'wagon' },
  ],
  tunnels: [
    ['gate', 'midway', 4.4], ['midway', 'striker', 3.8], ['midway', 'wheel', 4.4], ['wheel', 'carousel', 4], ['wheel', 'love', 3.4],
    ['wheel', 'mirrors', 4.2], ['mirrors', 'arcade', 3.8], ['mirrors', 'wire', 4], ['wire', 'bigtop', 4.4], ['bigtop', 'wagon', 4.2],
  ],
  blockKinds: ['hub', 'pole', 'mirror', 'booth', 'chest', 'ringkerb'],
  blocks: [
    // Booths down the middle of the Midway: a way on either side.
    ...[-12, 0, 12].map((dz) => ({ k: 'booth', x: MIDWAY.x, z: MIDWAY.z + dz, hw: 2.4, hd: 1.9, yaw: 0 })),
    // The foot of the Big Wheel, which turns over the hall.
    { k: 'hub', x: WHEEL.x - 7.4, z: WHEEL.z, hw: 1.7, hd: 3 }, { k: 'hub', x: WHEEL.x + 7.4, z: WHEEL.z, hw: 1.7, hd: 3 },
    // Ring posts of the striker's pitch, and lamp standards round the roundabout.
    ...around(STRIKER, 'pole', 10, 13.6, 0.7, 0.3, [way(STRIKER, MIDWAY)]),
    ...around(CAROUSEL, 'pole', 12, 15.4, 0.8, 0.13, [way(CAROUSEL, WHEEL)]),
    // The mirrors stand about at every angle: [dx, dz, half as wide, turned].
    ...[
      [-15, 10, 3, 0.5], [-8, 4, 3.2, -0.6], [-15, -3, 3, 1.3], [-7, -9, 3.2, 0.3], [0, 11, 2.8, 1.2], [1, -2, 3.4, 0.1], [7, 7, 3.2, -0.5],
      [8, -8, 3, 0.9], [15, 1, 3.2, 1.45], [15, 11, 2.6, 0.4], [15, -11, 2.6, -0.4], [-1, -13, 2.4, 1.5],
    ].map(([dx, dz, hw, yaw]) => ({ k: 'mirror', x: MIRRORS.x + dx, z: MIRRORS.z + dz, hw, hd: 0.6, yaw })),
    // Penny machines along the arcade's walls.
    ...[-9.5, -3.2, 3.2, 9.5].flatMap((d) => [{ k: 'chest', x: ARCADE.x + d, z: ARCADE.z - 14.2, hw: 1.5, hd: 1.2, yaw: 0 }, { k: 'chest', x: ARCADE.x + d, z: ARCADE.z + 14.2, hw: 1.5, hd: 1.2, yaw: 0 }]),
    // The two masts of the wire.
    { k: 'pole', x: WIRE.x + 11.2, z: WIRE.z - 9.6, r: 1.1 }, { k: 'pole', x: WIRE.x + 9.6, z: WIRE.z + 11.2, r: 1.1 },
    // King poles of the Big Top, outside the ring.
    ...around(TOP, 'pole', 8, 27.4, 1.2, TAU / 16, [way(TOP, WIRE), -Math.PI / 2], 0.24),
  ],
  pits: [
    // Under the wire the boards are up, and it is a long way down.
    { x: WIRE.x + 13.6, z: WIRE.z, r: 3.2 },
  ],
  spawn: { x: 105, z: 292 },
  gate: { x: 105, z: 302.4 },
  // [type, room, turn, out, crew]. A crew falls and returns together, and the rope after its act stays up while any of it stands.
  posts: [
    ['malletclown', 'midway', 4.1, 0.55, 1], ['malletclown', 'midway', 5.3, 0.55, 1], ['malletclown', 'midway', 0.5, 0.5, 1], ['knifethrower', 'midway', 4.32, 0.86, 1], ['knifethrower', 'midway', 5.1, 0.86, 1],
    ['strongman', 'striker', 0, 0, 1],
    ['dancingbear', 'wheel', 4.71, 0.42, 2], ['malletclown', 'wheel', 3.9, 0.66, 2], ['malletclown', 'wheel', 5.5, 0.66, 2], ['knifethrower', 'wheel', 4.3, 0.84, 2], ['knifethrower', 'wheel', 5.1, 0.84, 2], ['malletclown', 'wheel', 1.2, 0.6, 2],
    ['malletclown', 'love', 2.4, 0.82, 2], ['dancingbear', 'love', 3.9, 0.8, 2],
    ['dapplegrin', 'carousel', 0, 0, 2],
    ['malletclown', 'mirrors', 3.6, 0.5, 3], ['malletclown', 'mirrors', 5.75, 0.5, 3], ['knifethrower', 'mirrors', 4.5, 0.72, 3], ['knifethrower', 'mirrors', 5.05, 0.5, 3], ['malletclown', 'mirrors', 0.35, 0.5, 3],
    ['pennyseer', 'arcade', 0, 0, 3],
    ['dancingbear', 'wire', 3.5, 0.72, 4], ['dancingbear', 'wire', 1.9, 0.72, 4], ['knifethrower', 'wire', 5.0, 0.74, 4],
    ['farrows', 'wire', 0, 0, 4],
    ['ringmaster', 'bigtop', 0, 0],
  ],
  /** The ground each boss keeps to: [room, dx, dz, r]. */
  rings: { strongman: ['striker', 0, 0, 12.4], dapplegrin: ['carousel', 0, 0, 14], pennyseer: ['arcade', 0, 0, 12.4], farrows: ['wire', -1, 0, 13], ringmaster: ['bigtop', 0, 0, 25] },
  /** Which ways are shut, and by whom: [crew, from, to, half the way's width]. */
  wards: [[1, 'midway', 'wheel', 4.4], [2, 'wheel', 'mirrors', 4.2], [3, 'mirrors', 'wire', 4], [4, 'wire', 'bigtop', 4.4]],
  delay: 240,
  level: 60,
};

/* ------------------------------------------------------ the Unwritten Tale ------------------------------------------------------ */

const ONCE = { x: 178, z: 262 }, KEEP = { x: 122, z: 262 }, RIVER = { x: 60, z: 254 }, SPILL = { x: 54, z: 196 }, BOARD = { x: 112, z: 192 };
const COURT = { x: 170, z: 190 }, FOREST = { x: 178, z: 134 }, SKY = { x: 122, z: 126 }, DESK = { x: 66, z: 68 };

export const STORYBOOK_DEN = {
  kind: 'storybook',
  name: 'The Unwritten Tale',
  banner: ['Between the Covers', 'The Unwritten Tale'],
  area: 'The Open Book',
  areaBanner: ['The Sylvan Woods', 'The Open Book'],
  hint: 'The Open Book — somebody began a story in this wood and did not finish it, and it has gone on without them. For a party of level 70 and up. Walk into the gate to go in.',
  enterNote: 'The Tale runs in four chapters, one line after another, and each is sealed with wax until everybody in it is down. The Author is at the desk, after the last of them.',
  theme: 'cave',
  // Cut with a knife and a rule.
  hewn: true,
  // East of the Carnival, and as far south.
  ox: 400,
  oz: OZ,
  w: 206,
  d: 312,
  wall: 7,
  fluid: 'ink',
  lake: 'ink',
  rooms: [
    { id: 'cover', name: 'The Inside Cover', x: 178, z: 299, r: 6, h: 2.0, square: true, dressed: 'cover' },
    { id: 'once', name: 'Once Upon a Time', ...ONCE, r: 19, h: 2.0, sides: 10, dressed: 'once' },
    { id: 'keep', name: 'The Folded Keep', ...KEEP, r: 17, h: 2.2, square: true, dressed: 'keep' },
    { id: 'river', name: 'The Ink River', ...RIVER, r: 21, h: 2.4, sides: 10, dressed: 'river' },
    { id: 'spill', name: 'The Spill', ...SPILL, r: 17.5, h: 2.4, dressed: 'spill' },
    { id: 'board', name: 'The Chequered Lawn', ...BOARD, r: 18, h: 2.6, square: true, dressed: 'board' },
    { id: 'court', name: 'The Paper Court', ...COURT, r: 17, h: 2.8, sides: 8, dressed: 'court' },
    { id: 'forest', name: 'The Forest of Loose Leaves', ...FOREST, r: 19, h: 3.0, dressed: 'forest' },
    { id: 'sky', name: 'The Paper Sky', ...SKY, r: 19.5, h: 3.2, sides: 14, dressed: 'sky' },
    // The tale stops here: bare paper, with the pencil lines still on it, and the desk.
    { id: 'desk', name: 'The Last Page', ...DESK, r: 31, h: 3.6, sides: 16, dressed: 'desk' },
    { id: 'well', name: 'The Inkwell', x: 66, z: 20, r: 11.5, h: 3.6, lake: 6.5, sides: 12, dressed: 'well' },
  ],
  tunnels: [
    ['cover', 'once', 4.4], ['once', 'keep', 4], ['keep', 'river', 4], ['river', 'spill', 4], ['spill', 'board', 4], ['board', 'court', 4],
    ['court', 'forest', 4], ['forest', 'sky', 4], ['sky', 'desk', 4.4], ['desk', 'well', 4],
  ],
  blockKinds: ['fold', 'pillar', 'piece', 'tree', 'cloud', 'tome'],
  blocks: [
    // Pop-up cottages on the first page, and the turrets in the corners of the keep.
    { k: 'fold', x: ONCE.x + 8, z: ONCE.z - 7, hw: 2.6, hd: 1.6, yaw: 0.5 }, { k: 'fold', x: ONCE.x - 6, z: ONCE.z + 9.5, hw: 2.4, hd: 1.5, yaw: -0.5 }, { k: 'fold', x: ONCE.x + 11, z: ONCE.z + 6.5, hw: 2.2, hd: 1.4, yaw: 1.2 },
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => ({ k: 'pillar', x: KEEP.x + sx * 13.6, z: KEEP.z + sz * 13.6, r: 1.9 })),
    // Blotters by the river.
    { k: 'fold', x: RIVER.x + 13, z: RIVER.z - 11.5, hw: 2.2, hd: 1.3, yaw: 0.7 }, { k: 'fold', x: RIVER.x - 12, z: RIVER.z + 9, hw: 2.2, hd: 1.3, yaw: 0.9 },
    // The pieces that are left on the board: [dx, dz].
    ...[[-10, -10], [-10, 2], [-2, -10], [10, -10], [10, 10], [2, 10], [-6, 10], [6, -2]].map(([dx, dz]) => ({ k: 'piece', x: BOARD.x + dx, z: BOARD.z + dz, r: 1.3 })),
    ...around(COURT, 'pillar', 10, 14.2, 1, 0.2, [way(COURT, BOARD), way(COURT, FOREST)], 0.4),
    // Trees on tabs.
    ...[[-11, -7], [-4, -12], [6, -11], [12, -3], [10, 8], [-6, 11.5], [-1, 3], [-12, 3.5], [4.5, -3.5]].map(([dx, dz]) => ({ k: 'tree', x: FOREST.x + dx, z: FOREST.z + dz, r: 1.1 })),
    ...around(SKY, 'cloud', 9, 16.6, 1.5, 0.1, [way(SKY, FOREST), way(SKY, DESK)], 0.46),
    // The books that hold the last page flat.
    ...around(DESK, 'tome', 7, 27.6, 2, 0.2, [way(DESK, SKY), -Math.PI / 2], 0.3),
  ],
  pits: [
    // The river: ink, from wall to wall, and one bridge that was drawn and one that was only ruled.
    { x: RIVER.x, z: RIVER.z - 5, hw: 21, hd: 2.6, yaw: 0 },
    // Two corners of the sky have not been filled in.
    { x: SKY.x + 2, z: SKY.z - 14.4, r: 3.2 }, { x: SKY.x + 3, z: SKY.z + 14.6, r: 3 },
  ],
  decks: [
    { x: RIVER.x + 8, z: RIVER.z - 5, hw: 2.6, hd: 4, yaw: 0 }, { x: RIVER.x - 8, z: RIVER.z - 5, hw: 2.1, hd: 4, yaw: 0 },
  ],
  spawn: { x: 178, z: 292 },
  gate: { x: 178, z: 302.4 },
  posts: [
    ['marginhare', 'once', 4.2, 0.5, 1], ['marginhare', 'once', 3.3, 0.6, 1], ['marginhare', 'once', 2.5, 0.35, 1], ['inkscribe', 'once', 3.8, 0.78, 1], ['inkscribe', 'once', 4.75, 0.78, 1],
    ['foldedknight', 'keep', 0, 0, 1],
    ['joustsnail', 'river', 4.6, 0.52, 2], ['marginhare', 'river', 3.95, 0.72, 2], ['marginhare', 'river', 5.3, 0.62, 2], ['inkscribe', 'river', 4.1, 0.82, 2], ['inkscribe', 'river', 4.95, 0.82, 2], ['marginhare', 'river', 0.5, 0.66, 2],
    ['inkblot', 'spill', 0, 0, 2],
    ['joustsnail', 'board', 0, 0.62, 3], ['joustsnail', 'board', 0.9, 0.4, 3], ['marginhare', 'board', 5.6, 0.6, 3], ['inkscribe', 'board', 0.42, 0.84, 3], ['marginhare', 'board', 3.6, 0.35, 3],
    ['paperqueen', 'court', 0, 0, 3],
    ['marginhare', 'forest', 2.6, 0.5, 4], ['marginhare', 'forest', 4.0, 0.5, 4], ['joustsnail', 'forest', 3.3, 0.66, 4], ['inkscribe', 'forest', 2.9, 0.84, 4], ['inkscribe', 'forest', 3.95, 0.86, 4],
    ['cranewyrm', 'sky', 0, 0, 4],
    ['unfinished', 'desk', 0, 0],
  ],
  rings: { foldedknight: ['keep', 0, 0, 12.6], inkblot: ['spill', 0, 0, 14], paperqueen: ['court', 0, 0, 12.8], cranewyrm: ['sky', 0, 0, 14.6], unfinished: ['desk', 0, 0, 25] },
  wards: [[1, 'keep', 'river', 4], [2, 'spill', 'board', 4], [3, 'court', 'forest', 4], [4, 'sky', 'desk', 4.4]],
  delay: 240,
  level: 70,
};

/** Both, in the order a hunter comes to them. */
export const MID_CAS_DENS = [CARNIVAL_DEN, STORYBOOK_DEN];
