/**
 * The floor plans of Casindora's two instances for younger hunters, each three bosses long, as Noreldin's two are
 * (src/data/lowDens.js):
 *
 *   The Undercap       the hollow under the roots of the old wood east of the Westway, near Thalindel, where the village of
 *                      Mossbury lay down one wet autumn and the mushrooms have kept its market day ever since. Level 25.
 *   The Squibworks     a goblin powder mill under the meadows south of Copperhold, that was paid to make blasting powder
 *                      and has found out about fireworks. Level 35.
 *
 * Plain data, merged into CAS_DENS by src/data/casindoraDens.js, which also says where each gate stands (`planDen` there
 * says what each entry means). Local cells: x across, z along; the hunter comes in at the high-z end. The bosses are in
 * src/data/lowCasBosses.js, the land of the two gates in src/world/gateLandmarks.js.
 */

/** East of the Sunken Belfry and north of the Primeval Basin, more than a screen's reach (96) from either. */
const OZ = 820;

export const UNDERCAP_DEN = {
  kind: 'undercap',
  name: 'The Undercap',
  banner: ['Under the Hollow Stump', 'The Undercap'],
  area: 'The Hollow Stump',
  areaBanner: ['The Old Wood', 'The Hollow Stump'],
  hint: 'The Hollow Stump — a village went to sleep under this wood, and something has been keeping its market day. For hunters of level 25 and up. Walk into the gate to go down.',
  enterNote: 'Two halls of the Undercap lie ahead, each shut by a hedge of toadstools that draws back only when its folk are down. Grandfather Bolete sits in the Moot beyond them.',
  theme: 'cave',
  ox: 2640,
  oz: OZ,
  w: 160,
  d: 220,
  wall: 7,
  rooms: [
    { id: 'door', name: 'The Hollow Stump', x: 88, z: 207, r: 6, h: 2.0, dressed: 'stump' },
    { id: 'green', name: 'The Village Green', x: 88, z: 180, r: 15, h: 2.0, dressed: 'green' },
    { id: 'wallow', name: "Puffgut's Wallow", x: 45, z: 170, r: 14, h: 1.8, dressed: 'wallow' },
    // The mud the toad comes up out of.
    { id: 'mire', name: 'The Mire', x: 26, z: 163, r: 9, h: 1.8, lake: 6, dressed: 'wallow' },
    { id: 'row', name: 'Toadstool Row', x: 70, z: 125, r: 17, h: 2.6, dressed: 'row' },
    { id: 'ring', name: 'The Fairy Ring', x: 115, z: 132, r: 13.5, h: 2.6, dressed: 'ring' },
    { id: 'moot', name: 'The Moot Under the Bole', x: 88, z: 62, r: 24, h: 3.4, dressed: 'moot' },
    // The blue pool at the heart of the roots, where the village lies.
    { id: 'heart', name: 'The Sleeping Roots', x: 88, z: 29, r: 13, h: 3.4, lake: 9, dressed: 'heart' },
  ],
  tunnels: [['door', 'green', 4.0], ['green', 'wallow', 3.6], ['green', 'row', 4.0], ['row', 'ring', 3.6], ['row', 'moot', 4.2]],
  spawn: { x: 88, z: 198 },
  gate: { x: 88, z: 210.4 },
  // [type, room, turn, out, crew]. A crew falls and returns together, and its hall's hedge stays shut while any of it stands.
  posts: [
    ['capling', 'green', 4.1, 0.5, 1], ['capling', 'green', 5.3, 0.5, 1], ['capling', 'green', 4.71, 0.12, 1],
    ['glowgill', 'green', 3.5, 0.72, 1], ['glowgill', 'green', 5.95, 0.6, 1],
    ['puffgut', 'wallow', 0, 0, 1],
    ['capling', 'row', 3.7, 0.62, 2], ['capling', 'row', 5.5, 0.62, 2], ['capling', 'row', 4.6, 0.3, 2], ['capling', 'row', 1.57, 0.5, 2],
    ['glowgill', 'row', 3.2, 0.74, 2], ['glowgill', 'row', 5.9, 0.74, 2],
    ['amanita', 'ring', 0, 0, 2],
    ['bolete', 'moot', 0, 0],
  ],
  /** The ground each boss keeps to: [room, dx, dz, r]. */
  rings: { puffgut: ['wallow', 0, 0, 11.5], amanita: ['ring', 0, 0, 11], bolete: ['moot', 0, 0, 20.5] },
  /** Which ways are shut, and by whom: [crew, from, to, half the way's width]. */
  wards: [[1, 'green', 'row', 4], [2, 'row', 'moot', 4.2]],
  delay: 240,
  level: 25,
};

export const SQUIBWORKS_DEN = {
  kind: 'squibworks',
  name: 'The Squibworks',
  banner: ['Behind the Powder Door', 'The Squibworks'],
  area: 'The Powder Door',
  areaBanner: ['The East Way', 'The Powder Door'],
  hint: 'The Powder Door — Copperhold ordered a hundred kegs of blasting powder from the goblins, and has had a great many postcards. For hunters of level 35 and up. Walk into the gate to go down.',
  enterNote: 'Two halls of the Squibworks lie ahead, each shut by a blast door that lifts only when its shift is down. Grand Fusemaster Bangbottle is at the launching floor beyond them.',
  theme: 'cave',
  // Dug and timbered by people with a rule: straight walls and straight ways.
  hewn: true,
  ox: 2380,
  oz: OZ,
  w: 160,
  d: 220,
  wall: 7,
  rooms: [
    { id: 'door', name: 'The Powder Door', x: 72, z: 207, r: 6, h: 2.0, square: true, dressed: 'door' },
    { id: 'yard', name: 'The Keg Yard', x: 72, z: 180, r: 14, h: 2.0, square: true, dressed: 'yard' },
    { id: 'sty', name: "Kegtusk's Sty", x: 117, z: 172, r: 14, h: 2.2, square: true, dressed: 'sty' },
    { id: 'mill', name: 'The Mixing Floor', x: 88, z: 126, r: 17, h: 2.6, square: true, dressed: 'mill' },
    // A long gallery, for shooting down.
    { id: 'range', name: 'The Test Range', x: 40, z: 126, r: 13, box: [13, 20], h: 2.6, dressed: 'range' },
    { id: 'launch', name: 'The Launching Floor', x: 80, z: 62, r: 24, h: 3.4, sides: 8, dressed: 'launch' },
    // Where the big one stands, behind him.
    { id: 'silo', name: 'The Moonshot', x: 80, z: 27, r: 12, h: 3.4, square: true, dressed: 'silo' },
  ],
  tunnels: [['door', 'yard', 4.0], ['yard', 'sty', 3.6], ['yard', 'mill', 4.0], ['mill', 'range', 3.6], ['mill', 'launch', 4.2], ['launch', 'silo', 6]],
  spawn: { x: 72, z: 198 },
  gate: { x: 72, z: 210.4 },
  posts: [
    ['squibsapper', 'yard', 4.1, 0.55, 1], ['squibsapper', 'yard', 5.3, 0.55, 1], ['squibsapper', 'yard', 4.71, 0.12, 1],
    ['squibgunner', 'yard', 3.6, 0.8, 1], ['squibgunner', 'yard', 5.85, 0.8, 1],
    ['kegtusk', 'sty', 0, 0, 1],
    ['squibsapper', 'mill', 4.71, 0.3, 2], ['squibsapper', 'mill', 3.8, 0.6, 2], ['squibsapper', 'mill', 5.6, 0.6, 2], ['squibsapper', 'mill', 1.6, 0.4, 2],
    ['squibgunner', 'mill', 3.9, 0.95, 2], ['squibgunner', 'mill', 6.0, 0.85, 2],
    ['madamsquib', 'range', 0, 0, 2],
    ['bangbottle', 'launch', 0, 0],
  ],
  rings: { kegtusk: ['sty', 0, 0, 11.5], madamsquib: ['range', 0, 0, 11], bangbottle: ['launch', 0, 0, 20.5] },
  wards: [[1, 'yard', 'mill', 4], [2, 'mill', 'launch', 4.2]],
  delay: 240,
  level: 35,
};

/** Both, in the order a hunter comes to them. */
export const LOW_CAS_DENS = [UNDERCAP_DEN, SQUIBWORKS_DEN];
