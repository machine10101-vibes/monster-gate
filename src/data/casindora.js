/**
 * Casindora, the continent Falenstine stands on: its rivers, lakes, roads, canyons, the dwarf hold of Durnhal and
 * the camps and landmarks between them. Everything here is in continent tile units: (u, v) is tile column u and row
 * v of Casindora's 20 by 10 grid (see src/world/continents.js), so (7.5, 3.5) is the middle of tile (7, 3). One tile
 * is 144 cells. The terrain generator (src/world/casindoraTerrain.js) turns these lines and pads into ground.
 *
 * The country around Falenstine (tiles 6..9, 5..8) is built by src/world/falenstineLand.js; three of its roads run
 * to the edge of that country and the roads here carry on from exactly those points.
 */

export const CAS_TILE = 144;
/** World position of Casindora's north-west corner (tile 0, 0): tile (cx, cz) is world tile (12 + cx - 4, cz - 5). */
export const CAS_ORIGIN = { x: 8 * CAS_TILE, z: -5 * CAS_TILE };
export const CAS_COLS = 20;
export const CAS_ROWS = 10;
/** The Falenstine country, in tile units: [u0, v0, u1, v1]. */
export const CAS_REGION = [6, 5, 10, 9];

export const SEA_LEVEL = 0.28;

/**
 * Rivers, each from its source to the sea (or into a lake, and out of it again). `w` is the channel's half width at
 * the source and at the mouth, in cells. `from` is the lake a river leaves, `to` the lake it fills.
 */
export const RIVERS = [
  {
    id: 'aldwater-high',
    name: 'Aldwater Falls',
    w: [1.4, 2.6],
    // It leaves Skymere Tarn at the tarn's own level. (Given only a source height it took the tarn's bed for its
    // ground and started a block lower: the tarn's water stood above the stream it fed, with no fall between.)
    from: 'skymere',
    to: 'glasmere',
    pts: [[9.22, 2.2], [9.36, 2.4], [9.52, 2.62], [9.7, 2.8], [9.88, 2.98], [10.1, 3.18]],
  },
  {
    id: 'aldwater',
    name: 'The Aldwater',
    w: [3.2, 5.6],
    from: 'glasmere',
    pts: [[10.6, 3.62], [10.52, 3.95], [10.42, 4.3], [10.32, 4.7], [10.36, 5.15], [10.5, 5.6], [10.44, 6.05], [10.56, 6.5], [10.66, 6.85], [10.72, 7.25]],
  },
  {
    id: 'vinewater',
    name: 'The Vinewater',
    w: [1.6, 4.6],
    source: 7.6,
    pts: [[5.4, 3.2], [5.12, 3.42], [4.78, 3.66], [4.42, 3.86], [4.05, 4.1], [3.7, 4.36], [3.34, 4.62], [2.98, 4.88], [2.6, 5.12], [2.22, 5.36], [1.78, 5.56], [1.35, 5.7]],
  },
  {
    id: 'coldbrook',
    name: 'The Coldbrook',
    w: [2.2, 4.4],
    from: 'frostmere',
    pts: [[15.28, 2.2], [15.38, 2.6], [15.5, 3.0], [15.62, 3.38], [15.88, 3.74], [16.22, 4.02], [16.66, 4.22], [17.18, 4.38], [17.7, 4.48], [18.2, 4.55], [18.7, 4.6], [19.2, 4.62]],
  },
  {
    id: 'saltwash',
    name: 'The Saltwash',
    w: [1.4, 4.2],
    // It runs down Redgorge Canyon, whose floor is cut along this line: gentle bends only.
    meander: 0.3,
    source: 12.4,
    pts: [[12.62, 3.42], [12.5, 3.82], [12.36, 4.22], [12.3, 4.62], [12.42, 5.0], [12.74, 5.28], [13.2, 5.38], [13.7, 5.36], [14.2, 5.42], [14.75, 5.46], [15.3, 5.42], [15.85, 5.5], [16.4, 5.56], [16.92, 5.62], [17.4, 5.66], [17.85, 5.7], [18.06, 5.72], [18.22, 5.74]],
  },
  {
    id: 'mirewater',
    name: 'The Mirewater',
    w: [1.2, 3.4],
    source: 4.2,
    pts: [[5.62, 5.28], [5.58, 5.7], [5.5, 6.12], [5.42, 6.52], [5.34, 6.9], [5.26, 7.3], [5.2, 7.7], [5.15, 8.1]],
  },
];

/** Lava runs like a river: out of the caldera and over the north cliffs into the sea. */
export const LAVA_FLOWS = [
  { id: 'emberflow', name: 'The Emberflow', w: [1.4, 2.4], pts: [[6.55, 1.62], [6.66, 1.42], [6.78, 1.24], [6.86, 1.06], [6.9, 0.82]] },
];

/** Lakes: an ellipse (tile units) with a ragged shore, and the water level. A frozen lake is ice you can walk. */
export const LAKES = [
  { id: 'glasmere', name: 'Glasmere', u: 10.6, v: 3.36, ru: 0.62, rv: 0.34, level: 3.0, depth: 3.2 },
  { id: 'skymere', name: 'Skymere Tarn', u: 9.16, v: 2.12, ru: 0.13, rv: 0.1, level: 17.2, depth: 2.2 },
  { id: 'frostmere', name: 'Frostmere', u: 15.12, v: 1.94, ru: 0.34, rv: 0.22, level: 3.4, depth: 2.4, frozen: true },
  { id: 'emerald', name: 'The Emerald Pool', u: 3.32, v: 5.32, ru: 0.13, rv: 0.11, level: 1.9, depth: 2.0 },
  { id: 'sunwell', name: 'Sunwell Oasis', u: 14.34, v: 7.16, ru: 0.13, rv: 0.1, level: 1.35, depth: 1.8 },
  { id: 'hollowmere', name: 'Hollowmere', u: 13.42, v: 3.46, ru: 0.16, rv: 0.12, level: 4.2, depth: 2.0 },
];

/**
 * Mining canyons: a centreline, a half width in cells, the floor level and the benches cut into the walls on the
 * way down. `rock` names the stone the walls are cut in.
 */
export const CANYONS = [
  { id: 'deepdelve', name: 'The Deepdelve', rock: 'granite', half: 20, floor: 2.0, benches: 3, pts: [[8.92, 3.02], [9.12, 3.3], [9.32, 3.58], [9.5, 3.86]] },
  { id: 'cinderdeep', name: 'Cinderdeep', rock: 'basalt', half: 18, floor: 2.2, benches: 2, pts: [[5.55, 2.62], [5.82, 2.38], [6.1, 2.2], [6.4, 2.08]] },
  { id: 'redgorge', name: 'Redgorge Canyon', rock: 'red', half: 30, floor: 0.8, benches: 3, river: 'saltwash', pts: [[13.62, 5.37], [14.2, 5.42], [14.75, 5.46], [15.3, 5.42], [15.85, 5.5], [16.4, 5.56], [16.9, 5.62]] },
  { id: 'frostvein', name: 'Frostvein Gorge', rock: 'ice', half: 17, floor: 2.6, benches: 2, pts: [[15.92, 1.36], [16.2, 1.64], [16.5, 1.92], [16.84, 2.18], [17.16, 2.42]] },
  { id: 'copperbluff', name: 'Copperbluff Pit', rock: 'red', half: 22, floor: 1.6, benches: 3, pts: [[12.46, 6.45], [12.6, 6.53], [12.74, 6.6]] },
];

/**
 * Level ground: the dwarf hold's terraces, camps, villages and landmarks. A pad is a rectangle (tile units, centre
 * and half sizes) held at `level`; `edge` is how far the ground eases back to the land around it, in cells.
 */
export const PADS = [
  // Durnhal Hold: the great gate terrace cut into the mountain, and the hold town on the terrace below it.
  { id: 'durnhal-gate', name: 'Durnhal Gate', u: 8.2, v: 3.31, hu: 0.15, hv: 0.055, level: 26, edge: 2, kind: 'stone', cliff: true },
  { id: 'durnhal-town', name: 'Durnhal Hold', u: 8.2, v: 3.53, hu: 0.24, hv: 0.105, level: 18, edge: 2, kind: 'stone', cliff: true },
  { id: 'durnhal-quarry', name: 'Durnhal Quarry Yard', u: 8.84, v: 3.72, hu: 0.06, hv: 0.05, level: 9, edge: 4, kind: 'gravel' },
  // The Sundered Door: a bay cut into the cliff on the west side of the King's Road, just below the hold town. The
  // dark dwarfs of the Blackrock Delve broke out here (src/data/casindoraDens.js).
  { id: 'blackrock-door', name: 'The Sundered Door', u: 8.03, v: 3.712, hu: 0.058, hv: 0.045, level: 19, edge: 2, kind: 'ash', cliff: true },
  { id: 'redgorge-camp', name: 'Redgorge Mining Camp', u: 14.48, v: 5.86, hu: 0.1, hv: 0.07, level: 9.5, edge: 8, kind: 'dirt' },
  { id: 'cinder-works', name: 'Cinderdeep Obsidian Works', u: 5.98, v: 2.68, hu: 0.08, hv: 0.06, level: 4.4, edge: 8, kind: 'ash' },
  { id: 'frostvein-camp', name: 'Frostvein Camp', u: 16.1, v: 2.42, hu: 0.08, hv: 0.06, level: 4.2, edge: 8, kind: 'snow' },
  { id: 'glasmere-landing', name: 'Glasmere Landing', u: 10.95, v: 3.86, hu: 0.11, hv: 0.06, level: 3.6, edge: 10, kind: 'grass' },
  { id: 'vine-ruins', name: 'Temple of the Vine', u: 3.55, v: 3.62, hu: 0.09, hv: 0.08, level: 5, edge: 10, kind: 'ruin' },
  { id: 'sunwell', name: 'Sunwell Oasis', u: 14.12, v: 7.08, hu: 0.08, hv: 0.06, level: 1.6, edge: 10, kind: 'sand' },
  { id: 'gullhaven', name: 'Gullhaven', u: 17.8, v: 3.86, hu: 0.1, hv: 0.08, level: 3.6, edge: 10, kind: 'grass' },
  { id: 'mirewatch', name: 'Mirewatch', u: 4.92, v: 7.22, hu: 0.07, hv: 0.06, level: 1.6, edge: 8, kind: 'grass' },
  { id: 'highmead', name: 'Highmead Crossing', u: 9.2, v: 4.44, hu: 0.08, hv: 0.06, level: 3.0, edge: 10, kind: 'grass' },
  { id: 'rimewatch', name: 'Rimewatch Tower', u: 14.72, v: 3.36, hu: 0.05, hv: 0.05, level: 5.0, edge: 8, kind: 'snow' },
  { id: 'ember-watch', name: 'Ashen Lookout', u: 6.3, v: 3.3, hu: 0.05, hv: 0.05, level: 5.6, edge: 8, kind: 'ash' },

  // Level ground round the Monster Gates that stand out in the wilds (see GATE_SITES below).
  { id: 'gate-briarheart', name: 'Briarheart Clearing', u: 5.6, v: 4.25, hu: 0.13, hv: 0.13, level: 6.0, edge: 10, kind: 'grass' },
  { id: 'gate-belfry', name: 'Wreckers Strand', u: 18.35, v: 4.15, hu: 0.13, hv: 0.13, level: 2.4, edge: 10, kind: 'sand' },
  { id: 'gate-aerie', name: 'Thunderhold Shelf', u: 12.5, v: 3.2, hu: 0.13, hv: 0.13, level: 35.0, edge: 12, kind: 'stone' },
  { id: 'gate-fen', name: 'Quagmire Hollow', u: 5.7, v: 7.62, hu: 0.13, hv: 0.13, level: 1.7, edge: 10, kind: 'grass' },
  { id: 'gate-sheaf', name: 'Tithe Barn Field', u: 16.4, v: 4.75, hu: 0.13, hv: 0.13, level: 4.7, edge: 10, kind: 'grass' },
  // The Broken Seal, where the ground of the ash country tore open over the Hellmaw, and the Buried Sphinx on the
  // southern dunes, over the Tomb of Riddles (their gates: src/data/casindoraDens.js).
  { id: 'broken-seal', name: 'The Broken Seal', u: 6.55, v: 2.45, hu: 0.13, hv: 0.13, level: 5.0, edge: 8, kind: 'ash' },
  { id: 'buried-sphinx', name: 'The Buried Sphinx', u: 14.8, v: 7.45, hu: 0.155, hv: 0.155, level: 2.6, edge: 12, kind: 'sand' },
  // The Fallen Sphere, which came up through the high meadows from the Starfall Orrery, and the Sable Gatehouse, all
  // that shows of Castle Sangrave, in the dark wood east of Sylvaranth (src/data/grandDens.js). `scar`: metres of bare earth about the middle.
  { id: 'fallen-sphere', name: 'The Fallen Sphere', u: 11.7, v: 5.05, hu: 0.155, hv: 0.155, level: 3.0, edge: 12, kind: 'grass', scar: 12.4 },
  { id: 'sable-gatehouse', name: 'The Sable Gatehouse', u: 16.75, v: 3.25, hu: 0.15, hv: 0.15, level: 4.6, edge: 12, kind: 'grass' },
  // The Drowned Road on the south shore of Hollowmere, which goes on under the water to Castle Hollowmere, and the Silent
  // Well in the jungle behind the Temple of the Vine, over the Loomdeep (src/data/greatDens.js).
  { id: 'drowned-road', name: 'The Drowned Road', u: 13.42, v: 3.74, hu: 0.14, hv: 0.12, level: 4.9, edge: 10, kind: 'grass' },
  { id: 'silent-well', name: 'The Silent Well', u: 3.62, v: 3.32, hu: 0.13, hv: 0.13, level: 5.4, edge: 10, kind: 'ruin' },
  // The Hollow Stump in the old wood east of Thalindel, over the Undercap, and the Powder Door in the meadow south of
  // Copperhold, into the Squibworks (src/data/lowCasDens.js).
  { id: 'hollow-stump', name: 'The Hollow Stump', u: 5.2, v: 6.4, hu: 0.13, hv: 0.13, level: 6.0, edge: 12, kind: 'grass' },
  { id: 'powder-door', name: 'The Powder Door', u: 11.8, v: 6.35, hu: 0.13, hv: 0.13, level: 3.0, edge: 12, kind: 'grass' },
  // The Torn Tent in the meadow south of Highmead Crossing, all that shows of the Midnight Carnival, and the Open Book in the
  // wood south of Sylvaranth, into the Unwritten Tale (src/data/midCasDens.js).
  { id: 'torn-tent', name: 'The Torn Tent', u: 9.55, v: 4.76, hu: 0.13, hv: 0.13, level: 3.0, edge: 11, kind: 'grass' },
  { id: 'open-book', name: 'The Open Book', u: 14.9, v: 4.3, hu: 0.14, hv: 0.14, level: 5.0, edge: 12, kind: 'grass' },

  // The settlements of Casindora (see SETTLEMENTS below for who lives in each). `town` names how a pad is dressed.
  // Dwarven outskirt towns round the foot of Mount Durnhal.
  { id: 'kragmor', name: 'Kragmor', town: 'dwarf', u: 8.7, v: 4.3, hu: 0.11, hv: 0.09, level: 4.8, edge: 10, kind: 'stone' },
  { id: 'grimhollow', name: 'Grimhollow', town: 'dwarf', u: 7.45, v: 4.6, hu: 0.1, hv: 0.09, level: 3.7, edge: 10, kind: 'stone' },
  { id: 'ironhearth', name: 'Ironhearth', town: 'dwarf', u: 9.85, v: 3.8, hu: 0.1, hv: 0.09, level: 4.9, edge: 10, kind: 'stone' },
  // The elves: a city in the eastern woods and two towns in the western forest.
  { id: 'sylvaranth', name: 'Sylvaranth', town: 'elf-city', u: 15.25, v: 3.14, hu: 0.15, hv: 0.11, level: 6.0, edge: 12, kind: 'grass' },
  { id: 'elandor', name: 'Elandor', town: 'elf', u: 5.2, v: 4.7, hu: 0.09, hv: 0.09, level: 5.9, edge: 10, kind: 'grass' },
  { id: 'thalindel', name: 'Thalindel', town: 'elf', u: 4.5, v: 6.35, hu: 0.09, hv: 0.09, level: 4.5, edge: 10, kind: 'grass' },
  // The orcs: the village of Gor'Thrak on the badlands, and three war camps.
  { id: 'gorthrak', name: "Gor'Thrak", town: 'orc-village', u: 13.155, v: 6.135, hu: 0.12, hv: 0.1, level: 9.1, edge: 12, kind: 'dirt' },
  { id: 'ashfang', name: 'Ashfang Camp', town: 'orc-camp', u: 5.6, v: 2.15, hu: 0.07, hv: 0.06, level: 5.0, edge: 8, kind: 'ash' },
  { id: 'emberjaw', name: 'Emberjaw Camp', town: 'orc-camp', u: 7.1, v: 2.45, hu: 0.07, hv: 0.06, level: 6.2, edge: 8, kind: 'ash' },
  { id: 'sandtusk', name: 'Sandtusk Camp', town: 'orc-camp', u: 15.4, v: 6.85, hu: 0.07, hv: 0.06, level: 2.0, edge: 8, kind: 'sand' },
  // The cyclopes: three camps of one-eyed giants, in the ice, on the caldera rim and on the dunes.
  { id: 'frostgaze', name: 'Frostgaze Camp', town: 'cyclops', u: 15.13, v: 2.35, hu: 0.1, hv: 0.1, level: 4.4, edge: 8, kind: 'snow' },
  { id: 'cindereye', name: 'Cindereye Camp', town: 'cyclops', u: 7.3, v: 1.87, hu: 0.1, hv: 0.1, level: 7.5, edge: 8, kind: 'ash' },
  { id: 'oneye', name: 'Oneye Mesa', town: 'cyclops', u: 15.8, v: 6.15, hu: 0.1, hv: 0.1, level: 9.1, edge: 10, kind: 'sand' },
  // Saltmere, the fishing village on the south-east shore, and Copperhold, the mining town on the East Way.
  { id: 'saltmere', name: 'Saltmere', town: 'fishing', u: 17.1, v: 6.7, hu: 0.07, hv: 0.12, level: 2.5, edge: 10, kind: 'grass' },
  { id: 'copperhold', name: 'Copperhold', town: 'mining', u: 11.55, v: 5.865, hu: 0.12, hv: 0.1, level: 3.4, edge: 10, kind: 'dirt' },
];

/**
 * Roads. Each starts where a Falenstine road leaves its country, or at a junction on another road, and runs to
 * the hold, the camps, the lakes and the coasts. Bridges are put wherever a road crosses a river.
 */
export const ROADS = [
  {
    id: 'kings-north',
    name: "The King's Road",
    half: 3.0,
    stone: true,
    pts: [[8.111, 5.0], [8.1, 4.78], [8.05, 4.5], [8.1, 4.22], [8.16, 3.96], [8.14, 3.78], [8.1, 3.6]],
  },
  {
    // From the hold town up the switchback stair to the gate terrace.
    id: 'durnhal-stair',
    name: 'The Kingstair',
    half: 2.4,
    stone: true,
    pts: [[8.4, 3.47], [8.49, 3.47], [8.56, 3.43], [8.56, 3.36], [8.46, 3.31], [8.32, 3.31]],
  },
  {
    id: 'highland',
    name: 'The Highland Road',
    half: 2.6,
    pts: [[8.05, 4.5], [8.5, 4.46], [9.0, 4.44], [9.5, 4.46], [10.0, 4.48], [10.6, 4.52], [11.2, 4.56], [11.8, 4.52], [12.4, 4.48], [13.0, 4.36], [13.6, 4.12], [14.1, 3.84], [14.55, 3.56], [15.0, 3.36], [15.56, 3.2], [16.0, 2.86], [16.1, 2.56], [16.1, 2.47]],
  },
  {
    id: 'east-way',
    name: 'The East Way',
    half: 2.6,
    pts: [[9.986, 6.79], [10.2, 6.6], [10.5, 6.38], [10.8, 6.2], [11.2, 6.1], [11.7, 6.06], [12.2, 6.12], [12.7, 6.22], [13.2, 6.3], [13.7, 6.42], [14.1, 6.6], [14.18, 6.9], [14.4, 6.98], [14.9, 6.86], [15.4, 6.66], [15.9, 6.46], [16.3, 6.3]],
  },
  {
    id: 'redgorge-trail',
    name: 'The Redgorge Trail',
    half: 2.0,
    pts: [[13.7, 6.42], [13.95, 6.2], [14.2, 6.02], [14.46, 5.9]],
  },
  {
    id: 'westway',
    name: 'The Westway',
    half: 2.6,
    pts: [[6.014, 7.667], [5.7, 7.6], [5.36, 7.44], [5.04, 7.24], [4.84, 6.96], [4.7, 6.62], [4.62, 6.24], [4.6, 5.84], [4.5, 5.44], [4.3, 5.06], [4.04, 4.72], [3.82, 4.38], [3.64, 4.02], [3.56, 3.72]],
  },
  {
    id: 'ashroad',
    name: 'The Ash Road',
    half: 2.4,
    pts: [[8.05, 4.5], [7.6, 4.46], [7.1, 4.38], [6.7, 4.24], [6.4, 3.96], [6.28, 3.6], [6.24, 3.3], [6.1, 3.0], [5.98, 2.74]],
  },
  {
    id: 'greenway',
    name: 'The Greenway',
    half: 2.2,
    pts: [[6.7, 4.24], [6.2, 4.4], [5.7, 4.6], [5.2, 4.86], [4.75, 5.12], [4.5, 5.44]],
  },
  {
    id: 'glasmere-lane',
    name: 'Glasmere Lane',
    half: 2.0,
    pts: [[11.0, 4.55], [11.02, 4.3], [10.98, 4.06], [10.95, 3.9]],
  },
  // Spurs from the roads to the settlements beside them.
  { id: 'kragmor-lane', name: 'Kragmor Lane', half: 2.2, stone: true, pts: [[8.706, 4.452], [8.7, 4.4]] },
  { id: 'grimhollow-lane', name: 'Grimhollow Lane', half: 2.2, stone: true, pts: [[7.476, 4.439], [7.46, 4.52]] },
  { id: 'ironhearth-road', name: 'The Ironhearth Road', half: 2.2, stone: true, pts: [[9.823, 4.473], [9.84, 4.3], [9.86, 4.1], [9.85, 3.9]] },
  { id: 'sylvaranth-way', name: 'The Sylvan Way', half: 2.2, pts: [[15.298, 3.275], [15.27, 3.2]] },
  { id: 'elandor-path', name: 'Elandor Path', half: 2.0, pts: [[5.266, 4.828], [5.22, 4.77]] },
  { id: 'thalindel-path', name: 'Thalindel Path', half: 2.0, pts: [[4.64, 6.324], [4.57, 6.34]] },
  { id: 'gorthrak-trail', name: "Gor'Thrak Trail", half: 2.2, pts: [[13.022, 6.272], [13.08, 6.2]] },
  { id: 'saltmere-road', name: 'The Saltmere Road', half: 2.2, pts: [[16.3, 6.3], [16.5, 6.42], [16.72, 6.56], [16.9, 6.66], [17.06, 6.69]] },
  { id: 'copperhold-street', name: 'Copperhold Street', half: 2.4, pts: [[11.557, 6.074], [11.555, 5.94]] },
  {
    id: 'coast-east',
    name: 'The Gull Road',
    half: 2.4,
    pts: [[14.55, 3.56], [15.1, 3.62], [15.7, 3.56], [16.2, 3.6], [16.7, 3.7], [17.2, 3.78], [17.6, 3.86], [17.72, 3.86]],
  },
  // Foot trails: narrow trodden paths to the camps, the quarry and the Monster Gates that no made road reaches.
  { id: 'ashfang-trail', name: 'The Ashfang Trail', half: 1.5, trail: true, pts: [[5.98, 2.74], [5.7, 2.76], [5.44, 2.7], [5.36, 2.5], [5.44, 2.32], [5.55, 2.2]] },
  { id: 'emberjaw-trail', name: 'The Emberjaw Trail', half: 1.5, trail: true, pts: [[6.17, 3.15], [6.46, 3.0], [6.78, 2.8], [7.0, 2.58], [7.06, 2.5]] },
  { id: 'cindereye-trail', name: 'The Cindereye Trail', half: 1.5, trail: true, pts: [[7.12, 2.4], [7.2, 2.22], [7.27, 2.06], [7.3, 1.96]] },
  { id: 'frostgaze-trail', name: 'The Frostgaze Trail', half: 1.5, trail: true, pts: [[15.24, 3.04], [15.2, 2.82], [15.14, 2.62], [15.13, 2.44]] },
  { id: 'oneye-trail', name: 'The Oneye Trail', half: 1.5, trail: true, pts: [[15.9, 6.46], [15.84, 6.35], [15.8, 6.24]] },
  { id: 'sandtusk-trail', name: 'The Sandtusk Trail', half: 1.5, trail: true, pts: [[15.4, 6.66], [15.4, 6.8]] },
  { id: 'riddlers-path', name: "The Riddler's Path", half: 1.5, trail: true, pts: [[14.9, 6.86], [15.0, 7.04], [15.04, 7.28], [15.0, 7.5], [14.92, 7.56]] },
  { id: 'seal-trail', name: 'The Seal Trail', half: 1.5, trail: true, pts: [[6.6, 2.9125], [6.57, 2.76], [6.55, 2.6]] },
  // Down through the meadows and round the crater to the front of the Fallen Sphere; up through the wood to the Gatehouse.
  { id: 'sphere-path', name: 'The Fallen Star Path', half: 1.5, trail: true, pts: [[11.62, 4.532], [11.6, 4.68], [11.655, 4.79], [11.6, 4.9], [11.568, 5.0], [11.58, 5.1], [11.635, 5.15], [11.69, 5.145]] },
  { id: 'sable-walk', name: 'The Sable Walk', half: 1.5, trail: true, pts: [[16.63, 3.686], [16.585, 3.58], [16.63, 3.5], [16.7, 3.452], [16.746, 3.4], [16.75, 3.3]] },
  { id: 'drowned-road-spur', name: 'The Drowned Road', half: 1.8, trail: true, pts: [[13.6, 4.12], [13.5, 4.02], [13.43, 3.92], [13.42, 3.82]] },
  { id: 'weavers-path', name: "The Weavers' Path", half: 1.5, trail: true, pts: [[3.56, 3.72], [3.68, 3.6], [3.67, 3.48], [3.62, 3.38]] },
  // The footpath to the Hollow Stump, and the cart track from Copperhold's crossroads round to the Powder Door.
  { id: 'mossbury-lane', name: 'Mossbury Lane', half: 1.5, trail: true, pts: [[4.665, 6.44], [4.79, 6.5], [4.93, 6.46], [5.05, 6.52], [5.16, 6.5], [5.2, 6.41]] },
  { id: 'powder-track', name: 'The Powder Track', half: 1.8, trail: true, pts: [[11.557, 6.074], [11.58, 6.2], [11.56, 6.32], [11.62, 6.43], [11.73, 6.45], [11.8, 6.36]] },
  // Off the Highland Road to the Torn Tent, where a great many wagons went in, and down through the wood to the Open Book.
  { id: 'showmans-lane', name: "Showmen's Lane", half: 1.8, trail: true, pts: [[9.36, 4.452], [9.38, 4.56], [9.35, 4.68], [9.39, 4.8], [9.47, 4.855], [9.55, 4.83], [9.55, 4.77]] },
  { id: 'readers-walk', name: "The Readers' Walk", half: 1.5, trail: true, pts: [[15.1, 3.62], [15.06, 3.76], [14.98, 3.9], [15.03, 4.06], [15.06, 4.22], [15.04, 4.36], [14.96, 4.4], [14.9, 4.33]] },
  { id: 'sunwell-path', name: 'Sunwell Path', half: 1.5, trail: true, pts: [[14.29, 6.94], [14.2, 7.03]] },
  { id: 'quarry-track', name: 'The Quarry Track', half: 1.8, trail: true, pts: [[8.14, 3.78], [8.36, 3.8], [8.6, 3.76], [8.79, 3.73]] },
  { id: 'briarheart-path', name: 'Briarheart Path', half: 1.5, trail: true, pts: [[5.7, 4.6], [5.66, 4.48], [5.62, 4.37]] },
  { id: 'wreckers-path', name: 'Wreckers Path', half: 1.5, trail: true, pts: [[17.88, 3.9], [18.02, 3.95], [18.12, 4.06], [18.23, 4.1]] },
  { id: 'tithe-lane', name: 'Tithe Barn Lane', half: 1.5, trail: true, pts: [[16.2, 3.6], [16.3, 3.9], [16.42, 4.2], [16.42, 4.45], [16.4, 4.63]] },
  { id: 'thunderhold-climb', name: 'The Thunderhold Climb', half: 1.5, trail: true, grade: 0.22, pts: [[12.1, 4.5], [12.14, 4.22], [12.3, 4.02], [12.17, 3.84], [12.34, 3.68], [12.24, 3.52], [12.4, 3.42], [12.46, 3.31]] },
];

/** Names for every part of the continent the HUD can show, nearest first. [name, u, v, radius in tiles]. */
export const PLACES = [
  ['Briarheart Clearing', 5.6, 4.25, 0.16],
  ['Wreckers Strand', 18.35, 4.15, 0.16],
  ['Thunderhold Shelf', 12.5, 3.2, 0.16],
  ['Quagmire Hollow', 5.7, 7.62, 0.16],
  ['Tithe Barn Field', 16.4, 4.75, 0.16],
  ['The Sundered Door', 8.03, 3.712, 0.07],
  ['The Broken Seal', 6.55, 2.45, 0.17],
  ['The Buried Sphinx', 14.8, 7.45, 0.2],
  ['The Fallen Sphere', 11.7, 5.05, 0.2],
  ['The Sable Gatehouse', 16.75, 3.25, 0.2],
  ['The Drowned Road', 13.42, 3.74, 0.14],
  ['The Silent Well', 3.62, 3.32, 0.16],
  ['The Hollow Stump', 5.2, 6.4, 0.16],
  ['The Powder Door', 11.8, 6.35, 0.16],
  ['The Torn Tent', 9.55, 4.76, 0.17],
  ['The Open Book', 14.9, 4.3, 0.18],
  ['Durnhal Gate', 8.2, 3.3, 0.18],
  ['Durnhal Hold', 8.2, 3.53, 0.3],
  ['Mount Durnhal', 8.6, 2.2, 0.9],
  ['Skymere Tarn', 9.16, 2.12, 0.2],
  ['Aldwater Falls', 9.6, 2.7, 0.28],
  ['The Deepdelve', 9.2, 3.45, 0.32],
  ['Glasmere', 10.6, 3.36, 0.7],
  ['Glasmere Landing', 10.95, 3.86, 0.18],
  ['Highmead Crossing', 9.2, 4.44, 0.25],
  ['Cinderdeep', 6.0, 2.4, 0.4],
  ['Ashen Caldera', 6.55, 1.6, 0.3],
  ['Ashen Lookout', 6.3, 3.3, 0.2],
  ['Temple of the Vine', 3.55, 3.62, 0.22],
  ['The Emerald Pool', 3.32, 5.32, 0.22],
  ['Mirewatch', 4.92, 7.22, 0.22],
  ['Frostmere', 15.12, 1.94, 0.45],
  ['Frostvein Gorge', 16.5, 1.9, 0.45],
  ['Frostvein Camp', 16.1, 2.42, 0.18],
  ['Rimewatch Tower', 14.72, 3.36, 0.18],
  ['Hollowmere', 13.42, 3.46, 0.25],
  ['Gullhaven', 17.8, 3.86, 0.25],
  ['Redgorge Mining Camp', 14.48, 5.86, 0.2],
  ['Redgorge Canyon', 15.2, 5.48, 0.9],
  ['Copperbluff Pit', 12.6, 6.53, 0.25],
  ['Sunwell Oasis', 14.2, 7.1, 0.3],
  ['Kragmor', 8.7, 4.3, 0.2],
  ['Grimhollow', 7.45, 4.6, 0.2],
  ['Ironhearth', 9.85, 3.8, 0.2],
  ['Sylvaranth', 15.25, 3.14, 0.26],
  ['Elandor', 5.2, 4.7, 0.18],
  ['Thalindel', 4.5, 6.35, 0.18],
  ["Gor'Thrak", 13.155, 6.135, 0.22],
  ['Ashfang Camp', 5.6, 2.15, 0.15],
  ['Emberjaw Camp', 7.1, 2.45, 0.15],
  ['Sandtusk Camp', 15.4, 6.85, 0.15],
  ['Frostgaze Camp', 15.13, 2.35, 0.16],
  ['Cindereye Camp', 7.3, 1.87, 0.16],
  ['Oneye Mesa', 15.8, 6.15, 0.16],
  ['Saltmere', 17.1, 6.7, 0.2],
  ['Copperhold', 11.55, 5.865, 0.22],
];

/**
 * The Monster Gates out in Casindora's wilds, each on its own level pad, spread across the continent: the world
 * position of the gate and the height of the ground it stands on. (The Antlered Barrow's gate stays on Wyndmere
 * Moor in the Falenstine Marches.)
 */
export function gateSite(id) {
  const p = PADS.find((q) => q.id === 'gate-' + id);
  return { x: CAS_ORIGIN.x + p.u * CAS_TILE, z: CAS_ORIGIN.z + p.v * CAS_TILE, y: p.level, pad: p };
}
export const GATE_SITE_IDS = ['briarheart', 'belfry', 'aerie', 'fen', 'sheaf'];

/** Landmarks to letter on the world map: [name, u, v]. */
export const CAS_MAP_MARKS = [
  ['Durnhal Hold', 8.2, 3.53],
  ['Glasmere', 10.6, 3.36],
  ['Deepdelve', 9.25, 3.5],
  ['Cinderdeep', 6.0, 2.4],
  ['Redgorge', 15.0, 5.45],
  ['Frostvein', 16.5, 1.9],
  ['Copperbluff', 12.6, 6.53],
  ['Sunwell', 14.34, 7.16],
  ['Gullhaven', 17.8, 3.86],
  ['Temple of the Vine', 3.55, 3.62],
  ['Mirewatch', 4.92, 7.22],
  ['Kragmor', 8.7, 4.3],
  ['Grimhollow', 7.45, 4.6],
  ['Ironhearth', 9.85, 3.8],
  ['Sylvaranth', 15.25, 3.14],
  ['Elandor', 5.2, 4.7],
  ['Thalindel', 4.5, 6.35],
  ["Gor'Thrak", 13.155, 6.135],
  ['Saltmere', 17.1, 6.7],
  ['Copperhold', 11.55, 5.865],
  ['Frostgaze', 15.13, 2.35],
  // Smaller places: shown once the map is zoomed in far enough to give them room.
  ['Ashfang Camp', 5.6, 2.15, 'minor'],
  ['Emberjaw Camp', 7.1, 2.45, 'minor'],
  ['Cindereye Camp', 7.3, 1.87, 'minor'],
  ['Sandtusk Camp', 15.4, 6.85, 'minor'],
  ['Oneye Mesa', 15.8, 6.15, 'minor'],
  ['Highmead Crossing', 9.2, 4.44, 'minor'],
  ['Rimewatch Tower', 14.72, 3.36, 'minor'],
  ['Ashen Lookout', 6.3, 3.3, 'minor'],
  ['Briarheart Clearing', 5.6, 4.25, 'minor'],
  ['Wreckers Strand', 18.35, 4.15, 'minor'],
  ['Thunderhold Shelf', 12.5, 3.2, 'minor'],
  ['Quagmire Hollow', 5.7, 7.62, 'minor'],
  ['Tithe Barn Field', 16.4, 4.75, 'minor'],
  ['Durnhal Gate', 8.2, 3.3, 'minor'],
  ['The Sundered Door', 8.03, 3.712, 'minor'],
  ['The Broken Seal', 6.55, 2.45, 'minor'],
  ['The Buried Sphinx', 14.8, 7.45, 'minor'],
  ['The Fallen Sphere', 11.7, 5.05, 'minor'],
  ['The Sable Gatehouse', 16.75, 3.25, 'minor'],
  ['The Drowned Road', 13.42, 3.74, 'minor'],
  ['The Silent Well', 3.62, 3.32, 'minor'],
  ['The Hollow Stump', 5.2, 6.4, 'minor'],
  ['The Powder Door', 11.8, 6.35, 'minor'],
  ['The Torn Tent', 9.55, 4.76, 'minor'],
  ['The Open Book', 14.9, 4.3, 'minor'],
  ['Mount Durnhal', 8.6, 2.2, 'minor'],
  ['Skymere Tarn', 9.16, 2.12, 'minor'],
  ['Aldwater Falls', 9.6, 2.7, 'minor'],
  ['Ashen Caldera', 6.55, 1.6, 'minor'],
  ['The Emerald Pool', 3.32, 5.32, 'minor'],
  ['Frostmere', 15.12, 1.94, 'minor'],
  ['Hollowmere', 13.42, 3.46, 'minor'],
  ['Glasmere Landing', 10.95, 3.86, 'minor'],
  ['Frostvein Camp', 16.1, 2.42, 'minor'],
  ['Redgorge Mining Camp', 14.48, 5.86, 'minor'],
];

/** Continent tile units to world coordinates and back. */
export const casToWorld = (u, v) => ({ x: CAS_ORIGIN.x + u * CAS_TILE, z: CAS_ORIGIN.z + v * CAS_TILE });
export const worldToCas = (x, z) => ({ u: (x - CAS_ORIGIN.x) / CAS_TILE, v: (z - CAS_ORIGIN.z) / CAS_TILE });

export const inCasRegion = (u, v) => u >= CAS_REGION[0] && v >= CAS_REGION[1] && u < CAS_REGION[2] && v < CAS_REGION[3];

/** The place name to show for a world position on Casindora (outside Falenstine's country), or null. */
export function casindoraPlace(x, z, tileName = null) {
  const { u, v } = worldToCas(x, z);
  if (u < 0 || v < 0 || u >= CAS_COLS || v >= CAS_ROWS || inCasRegion(u, v)) return null;
  let best = null;
  let bestD = Infinity;
  for (const [name, pu, pv, r] of PLACES) {
    const d = Math.hypot(u - pu, v - pv) / r;
    if (d < 1 && d < bestD) {
      bestD = d;
      best = name;
    }
  }
  return best || tileName;
}
