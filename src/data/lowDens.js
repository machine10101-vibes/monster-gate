/**
 * The floor plans of Noreldin's two instances for younger hunters, each three bosses long and short enough for an
 * evening: two warded halls and a master's.
 *
 *   The Rimewake       the ice under the frozen mere of Icewind Reach, above Gilantre, where a longship's crew that
 *                      would not leave their drowned jarl have been rowing home for four hundred years. Level 20.
 *   The Dry Cistern    the brick vaults that once drank from the Oasis, and the snake-people who drained them. Level 30.
 *
 * Plain data, merged into CAS_DENS by src/data/casindoraDens.js (`planDen` there says what each entry means) and shared
 * by the client and the World 1 server. Local cells: x across, z along; the hunter comes in at the high-z end. The bosses
 * are in src/data/lowBosses.js, the land of the two gates in src/world/lowGates.js.
 */

/** West of the Primeval Basin and south of the marsh dens, more than a screen's reach (96) from any of them. */
const OZ = 1476;

export const RIMEWAKE_DEN = {
  kind: 'rimewake',
  name: 'The Rimewake',
  banner: ['Under the Frozen Mere', 'The Rimewake'],
  area: 'The Frozen Prow',
  areaBanner: ['Icewind Reach', 'The Frozen Prow'],
  hint: 'The Frozen Prow — a longship went down through the ice here with her jarl aboard, and her crew went after him. For hunters of level 20 and up. Walk into the gate to go down.',
  enterNote: 'Two halls of the Rimewake lie ahead, each shut by a wall of shields that opens only when its crew is down. Jarl Hrodvar sits by the black water beyond them.',
  land: 'Noreldin',
  theme: 'cave',
  ox: 1670,
  oz: OZ,
  w: 160,
  d: 220,
  wall: 7,
  rooms: [
    { id: 'door', name: 'The Frozen Prow', x: 80, z: 207, r: 6, h: 2.0, dressed: 'prow' },
    { id: 'strand', name: 'The Frozen Strand', x: 80, z: 180, r: 15, h: 2.0, dressed: 'strand' },
    { id: 'floe', name: "Brineback's Floe", x: 122, z: 171, r: 14, h: 1.8, dressed: 'floe' },
    // The hole the walrus comes up by.
    { id: 'breach', name: 'The Breach', x: 140, z: 165, r: 9, h: 1.8, lake: 6, dressed: 'floe' },
    { id: 'hall', name: 'The Longship Hall', x: 80, z: 126, r: 18, h: 2.6, dressed: 'hall' },
    { id: 'runes', name: 'The Rune Hollow', x: 36, z: 134, r: 10, h: 2.6, dressed: 'runes' },
    { id: 'howe', name: "The Jarl's Howe", x: 80, z: 62, r: 24, h: 3.4, dressed: 'howe' },
    { id: 'deep', name: 'The Black Water', x: 80, z: 29, r: 13, h: 3.4, lake: 9, dressed: 'deep' },
  ],
  tunnels: [['door', 'strand', 4.0], ['strand', 'floe', 3.6], ['strand', 'hall', 4.0], ['hall', 'runes', 3.4], ['hall', 'howe', 4.2]],
  spawn: { x: 80, z: 198 },
  gate: { x: 80, z: 210.4 },
  // [type, room, turn, out, crew]. A crew falls and returns together, and its hall's shields stay up while any of it stands.
  posts: [
    ['rimeraider', 'strand', 4.1, 0.5, 1], ['rimeraider', 'strand', 5.3, 0.5, 1], ['rimeraider', 'strand', 4.71, 0.12, 1],
    ['rimesinger', 'strand', 3.5, 0.72, 1], ['rimesinger', 'strand', 5.95, 0.6, 1],
    ['brineback', 'floe', 0, 0, 1],
    ['rimeraider', 'hall', 3.7, 0.62, 2], ['rimeraider', 'hall', 5.7, 0.62, 2], ['rimeraider', 'hall', 1.57, 0.5, 2],
    ['rimesinger', 'hall', 3.2, 0.72, 2], ['rimesinger', 'hall', 6.2, 0.72, 2],
    ['rimeraider', 'runes', 2.4, 0.4, 2], ['rimesinger', 'runes', 3.8, 0.45, 2],
    ['sigrunn', 'hall', 4.71, 0.3, 2],
    ['rimejarl', 'howe', 0, 0],
  ],
  /** The ground each boss keeps to: [room, dx, dz, r]. */
  rings: { brineback: ['floe', 0, 0, 11.5], sigrunn: ['hall', 0, 0, 15], rimejarl: ['howe', 0, 0, 20.5] },
  /** Which ways are shut, and by whom: [crew, from, to, half the way's width]. */
  wards: [[1, 'strand', 'hall', 4], [2, 'hall', 'howe', 4.2]],
  delay: 240,
  level: 20,
  // On the north bank of the frozen mere in Icewind Reach, looking out over it (src/world/arctic.js).
  outer: { gate: { x: 532, z: -58, yaw: 0 }, landing: { x: 532, z: -53.2 } },
};

export const CISTERN_DEN = {
  kind: 'drycistern',
  name: 'The Dry Cistern',
  banner: ['Under the Broken Wellhead', 'The Dry Cistern'],
  area: 'The Broken Wellhead',
  areaBanner: ['The Oasis', 'The Broken Wellhead'],
  hint: 'The Broken Wellhead — something under the sand is drinking the Oasis. For hunters of level 30 and up. Walk into the gate to go down.',
  enterNote: 'Two halls of the Dustvipers lie ahead, each shut by a sluice that lifts only when its keepers are down. Nazreth holds the last of the water beyond them.',
  land: 'Noreldin',
  theme: 'cave',
  // Laid in brick, not hollowed out: straight walls and straight ways.
  hewn: true,
  ox: 1926,
  oz: OZ,
  w: 160,
  d: 220,
  wall: 7,
  rooms: [
    { id: 'door', name: 'The Broken Wellhead', x: 80, z: 207, r: 6, h: 2.0, square: true, dressed: 'wellhead' },
    { id: 'basin', name: 'The Dry Basin', x: 80, z: 180, r: 14, h: 2.0, square: true, dressed: 'basin' },
    { id: 'dig', name: "The Wellbreaker's Dig", x: 36, z: 172, r: 13, h: 2.2, dressed: 'dig' },
    { id: 'arches', name: 'The Hall of Arches', x: 80, z: 126, r: 17, h: 2.6, square: true, dressed: 'arches' },
    { id: 'shell', name: "Urnback's Pool", x: 124, z: 134, r: 14, h: 2.4, sides: 8, dressed: 'shell' },
    { id: 'court', name: 'The Serpent Court', x: 80, z: 62, r: 23, h: 3.4, square: true, dressed: 'court' },
    // The last of the water, behind her seat.
    { id: 'spring', name: 'The Last Spring', x: 80, z: 28, r: 12, h: 3.4, square: true, pool: 8, dressed: 'spring' },
  ],
  tunnels: [['door', 'basin', 4.0], ['basin', 'dig', 3.6], ['basin', 'arches', 4.0], ['arches', 'shell', 3.6], ['arches', 'court', 4.2]],
  spawn: { x: 80, z: 198 },
  gate: { x: 80, z: 210.4 },
  posts: [
    ['dustviper', 'basin', 4.1, 0.55, 1], ['dustviper', 'basin', 5.3, 0.55, 1], ['dustviper', 'basin', 4.71, 0.12, 1],
    ['fangcaster', 'basin', 3.6, 0.8, 1], ['fangcaster', 'basin', 5.85, 0.8, 1],
    ['wellbreaker', 'dig', 0, 0, 1],
    ['dustviper', 'arches', 4.71, 0.3, 2], ['dustviper', 'arches', 3.8, 0.6, 2], ['dustviper', 'arches', 5.6, 0.6, 2], ['dustviper', 'arches', 1.6, 0.4, 2],
    ['fangcaster', 'arches', 3.4, 0.85, 2], ['fangcaster', 'arches', 6.0, 0.85, 2],
    ['urnback', 'shell', 0, 0, 2],
    ['viperqueen', 'court', 0, 0],
  ],
  rings: { wellbreaker: ['dig', 0, 0, 10.5], urnback: ['shell', 0, 0, 11.5], viperqueen: ['court', 0, 0, 20] },
  wards: [[1, 'basin', 'arches', 4], [2, 'arches', 'court', 4.2]],
  delay: 240,
  level: 30,
  // On the open sand north-east of the Oasis, a short walk from the Glassroad (src/world/desert.js).
  outer: { gate: { x: 80, z: 385, yaw: 0 }, landing: { x: 80, z: 389.8 } },
};

/** Both, in the order a hunter comes to them. */
export const LOW_DENS = [RIMEWAKE_DEN, CISTERN_DEN];
