/**
 * The floor plans of Gidra's three raids, each made for ten hunters or more at a time (src/data/raids.js) and eight bosses long,
 * and each the dream of one of the continent's sleeping heads:
 *
 *   The Prism Vault   under Prism Reach, in Vael's brow: seven six-sided halls wound round an eighth, over a drop with no
 *                     floor, all of it crystal that has never stopped growing.
 *   The Jade Court    behind the Jade Gate, in Oru's neck: a palace of courts and gardens above the clouds, whose guard was
 *                     never told that the empire is over. Its wings may be taken in any order.
 *   The Bone Choir    under the Bonewhite Strand, in Karth's throat: a temple the sea came into, and a service that
 *                     has gone on under it.
 *
 * Plain data, merged into CAS_DENS by src/data/casindoraDens.js (`planDen` there says what each entry means), which also
 * says where each gate stands. Who is in them is in src/data/gidraBosses.js, how they look in src/world/prismVault.js,
 * jadeCourt.js and boneChoir.js.
 */

/** East of the Loomdeep (src/data/greatDens.js), each more than a screen's reach (96) from the next. */
const OZ = 1200;
const r1 = (v) => Math.round(v * 10) / 10;

/**
 * A hall's guards as posts: `kinds` stand evenly round it at `out` of its width, from the turn `from`. A boss stands in the
 * middle. They all belong to one crew, which falls and returns together and holds the way on.
 */
const round = (room, crew, kinds, out = 0.7, from = 0.4) => kinds.map((type, i) => [type, room, r1(from + (i * Math.PI * 2) / kinds.length), out, crew]);
const boss = (type, room, crew) => [type, room, 0, 0, ...(crew ? [crew] : [])];

const common = { wall: 7, delay: 2700, level: 350, land: 'Gidra', raid: true };

/* ------------------------------------------------------------ the Prism Vault ------------------------------------------------------------ */

const CX = 150;
const CZ = 158;
/** The seven halls round the heart, `n` steps along from the one a hunter comes to first, and the small rooms between them. */
const about = (n, out) => { const a = Math.PI / 2 + (n / 7) * Math.PI * 2; return { x: Math.round(CX + Math.cos(a) * out), z: Math.round(CZ + Math.sin(a) * out) }; };
const HALLS = [
  ['kennel', 'The Splitting Hall', 2.4], ['hollow', 'The Geode', 2.8], ['gallery', 'The Gallery of Lenses', 3.2], ['cocoon', 'The Silken Prism', 3.6],
  ['mirrors', 'The Hall of Second Selves', 4.0], ['seam', 'The Living Seam', 4.4], ['lights', 'The Thousand Lights', 4.8],
];

export const PRISM_DEN = {
  ...common,
  kind: 'prismvault',
  name: 'The Prism Vault',
  banner: ['Under Prism Reach', 'The Prism Vault'],
  area: 'The Cracked Brow',
  areaBanner: ['Prism Reach', 'The Cracked Brow'],
  hint: 'The Cracked Brow — light goes down into this hill and does not come out the way it went in. A raid for ten hunters or more, of level 99. Walk into the gate to go down.',
  enterNote: 'Seven halls of the Prism Vault wind about its heart, each shut by a pane of light that goes out only when its keepers are down. Vaelith dreams in the middle of them.',
  theme: 'cave',
  // Under it there is no floor, only more of it.
  fluid: 'prism',
  hub: { x: CX, z: CZ },
  hewn: true,
  ox: 5840,
  oz: OZ,
  w: 300,
  d: 350,
  rooms: [
    { id: 'door', name: 'The Cracked Brow', x: CX, z: 338, r: 6, h: 2.0, sides: 6, dressed: 'stair' },
    { id: 'glimmer', name: 'The First Glimmer', x: CX, z: 311, r: 13, h: 2.0, sides: 6, dressed: 'ante' },
    ...HALLS.map(([id, name, h], n) => ({ id, name, ...about(n, 108), r: 20, h, sides: 6, dressed: id })),
    // A cell of the comb between each hall and the next, with a guard of its own.
    ...HALLS.slice(0, 6).map(([, , h], n) => ({ id: `cell${n + 1}`, name: 'The Comb', ...about(n + 0.5, 112), r: 10, h: r1(h + 0.2), sides: 6, dressed: 'cell' })),
    { id: 'heart', name: 'The Dreaming Facet', x: CX, z: CZ, r: 31, h: 5.2, sides: 6, dressed: 'heart' },
  ],
  tunnels: [
    ['door', 'glimmer', 4.2], ['glimmer', 'kennel', 4.4],
    ...HALLS.slice(0, 6).flatMap(([id], n) => [[id, `cell${n + 1}`, 4.2, { over: 9 }], [`cell${n + 1}`, HALLS[n + 1][0], 4.2, { over: 9 }]]),
    ['lights', 'heart', 4.6, { over: 15 }],
  ],
  blockKinds: ['spire'],
  blocks: HALLS.flatMap((_, n) => { const c = about(n, 108); return [0, 2, 4].map((k) => { const a = Math.PI / 2 + (n / 7) * Math.PI * 2 + 0.52 + (k / 6) * Math.PI * 2; return { k: 'spire', x: r1(c.x + Math.cos(a) * 15.6), z: r1(c.z + Math.sin(a) * 15.6), r: 1.5 }; }); }),
  // Holes in the heart's floor, out by its corners: the light comes up through them.
  pits: [0, 1, 2, 3, 4, 5].map((k) => ({ x: r1(CX + Math.cos((k / 6) * Math.PI * 2 + 0.2) * 28), z: r1(CZ + Math.sin((k / 6) * Math.PI * 2 + 0.2) * 28), r: 3 })),
  spawn: { x: CX, z: 330 },
  gate: { x: CX, z: 341.4 },
  posts: [
    ...round('glimmer', 1, ['prismguard', 'shardling', 'lightcaller', 'shardling', 'prismguard'], 0.66, 3.7),
    boss('splithound', 'kennel', 1), ...round('kennel', 1, ['shardling', 'shardling', 'prismguard', 'shardling'], 0.62),
    ...round('cell1', 2, ['prismguard', 'lightcaller', 'prismguard', 'shardling'], 0.5),
    boss('geodeback', 'hollow', 2), ...round('hollow', 2, ['geodon', 'shardling', 'geodon', 'shardling'], 0.62),
    ...round('cell2', 3, ['prismguard', 'geodon', 'lightcaller'], 0.5),
    boss('lensbearer', 'gallery', 3), ...round('gallery', 3, ['lightcaller', 'prismguard', 'lightcaller', 'prismguard'], 0.62),
    ...round('cell3', 4, ['shardling', 'shardling', 'lightcaller', 'shardling', 'shardling'], 0.5),
    boss('glasswing', 'cocoon', 4), ...round('cocoon', 4, ['lightcaller', 'shardling', 'lightcaller', 'shardling'], 0.62),
    ...round('cell4', 5, ['prismguard', 'prismguard', 'lightcaller', 'prismguard'], 0.5),
    boss('hollowecho', 'mirrors', 5), ...round('mirrors', 5, ['prismguard', 'prismguard', 'prismguard', 'prismguard'], 0.62),
    ...round('cell5', 6, ['geodon', 'shardling', 'geodon'], 0.5),
    boss('veinworm', 'seam', 6), ...round('seam', 6, ['geodon', 'shardling', 'shardling', 'geodon'], 0.62),
    ...round('cell6', 7, ['lightcaller', 'geodon', 'lightcaller', 'prismguard'], 0.5),
    boss('candelabrum', 'lights', 7), ...round('lights', 7, ['lightcaller', 'prismguard', 'geodon', 'prismguard'], 0.62),
    boss('vaelith', 'heart'),
  ],
  rings: {
    splithound: ['kennel', 0, 0, 16], geodeback: ['hollow', 0, 0, 16], lensbearer: ['gallery', 0, 0, 16], glasswing: ['cocoon', 0, 0, 16],
    hollowecho: ['mirrors', 0, 0, 16], veinworm: ['seam', 0, 0, 16], candelabrum: ['lights', 0, 0, 16], vaelith: ['heart', 0, 0, 23],
  },
  wards: [...HALLS.slice(0, 6).map(([id], n) => [n + 1, id, `cell${n + 1}`, 4.2]), [7, 'lights', 'heart', 4.6]],
};

/* ------------------------------------------------------------ the Jade Court ------------------------------------------------------------ */

export const JADE_DEN = {
  ...common,
  kind: 'jadecourt',
  name: 'The Jade Court',
  banner: ['Behind the Jade Gate', 'The Jade Court'],
  area: 'The Cloud Stair',
  areaBanner: ['The Jade Pillars', 'The Cloud Stair'],
  hint: 'The Cloud Stair — the lamps of the palace have been lit every evening for a thousand years, and nobody has seen who by. A raid for ten hunters or more, of level 99. Walk into the gate to go up.',
  enterNote: 'The Jade Court opens one court at a time, and its wings in any order. Its guard will not stand down for anyone. Oruyen dreams above the last stair.',
  theme: 'cave',
  // Built by people with a rule: straight walls and straight ways.
  hewn: true,
  // Its high ways are bridges over the tops of the clouds, and there is clear water in its gardens.
  fluid: 'clouds',
  pool: 'tide',
  ox: 6250,
  oz: OZ,
  w: 300,
  d: 416,
  rooms: [
    { id: 'door', name: 'The Cloud Stair', x: 150, z: 404, r: 6, h: 2.0, square: true, dressed: 'stair' },
    { id: 'steps', name: 'The Lantern Steps', x: 150, z: 379, r: 12, h: 2.0, square: true, dressed: 'steps' },
    { id: 'gatehouse', name: 'The Court of the Threshold', x: 150, z: 338, r: 20, h: 2.6, square: true, dressed: 'gatehouse' },
    { id: 'garden', name: 'The Garden of Ten Thousand Steps', x: 150, z: 285, r: 17, h: 3.0, square: true, dressed: 'garden' },
    { id: 'teahouse', name: 'The House of Nine Cups', x: 68, z: 285, r: 20, h: 3.0, square: true, dressed: 'teahouse' },
    { id: 'pavilion', name: 'The Pavilion of White Feathers', x: 232, z: 285, r: 20, h: 3.0, square: true, dressed: 'pavilion' },
    { id: 'belltower', name: 'The Bell Court', x: 150, z: 228, r: 20, h: 3.6, sides: 8, dressed: 'belltower' },
    { id: 'cloister', name: 'The Moon Cloister', x: 150, z: 176, r: 15, h: 4.0, square: true, dressed: 'cloister' },
    { id: 'lotus', name: 'The Lotus Water', x: 68, z: 176, r: 21, h: 4.0, sides: 8, dressed: 'lotus' },
    { id: 'parade', name: 'The Parade of the Ninefold', x: 232, z: 176, r: 21, h: 4.0, square: true, dressed: 'parade' },
    { id: 'orchard', name: 'The Orchard That Waits', x: 150, z: 126, r: 20, h: 4.6, sides: 8, dressed: 'orchard' },
    { id: 'throne', name: 'The Throne Above the Clouds', x: 150, z: 50, r: 32, h: 5.6, sides: 8, dressed: 'throne' },
  ],
  tunnels: [
    ['door', 'steps', 4.4], ['steps', 'gatehouse', 4.6], ['gatehouse', 'garden', 4.6], ['garden', 'teahouse', 4.2], ['garden', 'pavilion', 4.2], ['garden', 'belltower', 4.6],
    ['belltower', 'cloister', 4.6], ['cloister', 'lotus', 4.2, { over: 9 }], ['cloister', 'parade', 4.2, { over: 9 }], ['cloister', 'orchard', 4.6], ['orchard', 'throne', 5, { over: 13 }],
  ],
  blockKinds: ['pillar', 'rock', 'tree'],
  blocks: [
    ...[[-12, -12], [12, -12], [-12, 12], [12, 12]].map(([x, z]) => ({ k: 'pillar', x: 150 + x, z: 338 + z, r: 1.4 })),
    ...[[-12, -12], [12, -12], [-12, 12], [12, 12]].map(([x, z]) => ({ k: 'pillar', x: 68 + x, z: 285 + z, r: 1.4 })),
    ...[[-13, -13], [13, -13], [-13, 13], [13, 13]].map(([x, z]) => ({ k: 'pillar', x: 232 + x, z: 176 + z, r: 1.4 })),
    ...[[-10, -9], [10, 9]].map(([x, z]) => ({ k: 'rock', x: 150 + x, z: 285 + z, r: 2.2 })),
    ...[[-14, 0], [14, 0], [0, -14.6], [-10, 10.5], [10, 10.5]].map(([x, z]) => ({ k: 'tree', x: 150 + x, z: 126 + z, r: 1.3 })).filter((b) => b.x !== 150),
  ],
  // The koi's water in the corners of her court, and the garden's two ponds.
  pits: [
    ...[[-15, -12], [15, -12], [-15, 12], [15, 12]].map(([x, z]) => ({ x: 68 + x, z: 176 + z, r: 4.6, pool: true })),
    { x: 161, z: 275, r: 4, pool: true }, { x: 139, z: 295, r: 4, pool: true },
  ],
  spawn: { x: 150, z: 396 },
  gate: { x: 150, z: 407.4 },
  posts: [
    ...round('steps', 1, ['jadehalberd', 'incensenovice', 'jadehalberd', 'liondog', 'liondog'], 0.66, 3.7),
    boss('thresholdlion', 'gatehouse', 1), ...round('gatehouse', 1, ['liondog', 'jadehalberd', 'liondog', 'jadehalberd'], 0.66),
    ...round('garden', 2, ['jadehalberd', 'incensenovice', 'liondog', 'jadehalberd', 'incensenovice', 'liondog'], 0.5, 0.1),
    boss('brotherkettle', 'teahouse', 2), ...round('teahouse', 2, ['incensenovice', 'doorguardian', 'incensenovice', 'jadehalberd'], 0.66, 0.1),
    boss('whitefeather', 'pavilion', 3), ...round('pavilion', 3, ['jadehalberd', 'incensenovice', 'jadehalberd', 'incensenovice'], 0.66),
    boss('greatbell', 'belltower', 4), ...round('belltower', 4, ['incensenovice', 'doorguardian', 'incensenovice', 'doorguardian'], 0.64),
    ...round('cloister', 5, ['jadehalberd', 'doorguardian', 'incensenovice', 'jadehalberd', 'liondog'], 0.55),
    boss('koiempress', 'lotus', 5), ...round('lotus', 5, ['incensenovice', 'liondog', 'incensenovice', 'liondog'], 0.6, 0),
    boss('ninefold', 'parade', 6), ...round('parade', 6, ['jadehalberd', 'jadehalberd', 'doorguardian', 'jadehalberd', 'jadehalberd', 'doorguardian'], 0.6, 0.1),
    boss('peachstone', 'orchard', 7), ...round('orchard', 7, ['liondog', 'doorguardian', 'liondog', 'incensenovice'], 0.56, 0.5),
    boss('oruyen', 'throne'),
  ],
  rings: {
    thresholdlion: ['gatehouse', 0, 0, 16.5], brotherkettle: ['teahouse', 0, 0, 16.5], whitefeather: ['pavilion', 0, 0, 16.5], greatbell: ['belltower', 0, 0, 16.5],
    koiempress: ['lotus', 0, 0, 16], ninefold: ['parade', 0, 0, 17.5], peachstone: ['orchard', 0, 0, 15.5], oruyen: ['throne', 0, 0, 25.5],
  },
  wards: [[1, 'gatehouse', 'garden', 4.6], [[2, 3], 'garden', 'belltower', 4.6], [4, 'belltower', 'cloister', 4.6], [[5, 6], 'cloister', 'orchard', 4.6], [7, 'orchard', 'throne', 5]],
};

/* ------------------------------------------------------------ the Bone Choir ------------------------------------------------------------ */

export const BONE_DEN = {
  ...common,
  kind: 'bonechoir',
  name: 'The Bone Choir',
  banner: ['Under the Bonewhite Strand', 'The Bone Choir'],
  area: 'The Open Throat',
  areaBanner: ['The Bonewhite Strand', 'The Open Throat'],
  hint: 'The Open Throat — at low tide one can hear them singing. At high tide as well, if one is not careful. A raid for ten hunters or more, of level 99. Walk into the gate to go down.',
  enterNote: 'Seven chapels of the Bone Choir wind down to its altar, each shut by a curtain of water that falls only when its keepers are down. Karthoum dreams at the end of the throat.',
  theme: 'cave',
  // What stands in its font.
  lake: 'tide',
  ox: 6660,
  oz: OZ,
  w: 300,
  d: 420,
  rooms: [
    { id: 'door', name: 'The Open Throat', x: 62, z: 406, r: 6, h: 4.6, dressed: 'stair' },
    { id: 'narthex', name: 'The Narthex', x: 62, z: 378, r: 14, h: 4.6, dressed: 'narthex' },
    { id: 'lychgate', name: "The Sexton's Yard", x: 62, z: 328, r: 20, h: 4.2, dressed: 'lychgate' },
    { id: 'ossuary', name: 'The Ossuary', x: 116, z: 342, r: 12, h: 4.2, dressed: 'ossuary' },
    { id: 'trench', name: 'The Unlit Trench', x: 178, z: 346, r: 21, h: 3.8, dressed: 'trench' },
    { id: 'steps', name: 'The Wet Steps', x: 228, z: 312, r: 12, h: 3.6, dressed: 'ossuary' },
    { id: 'cloister', name: 'The Veiled Cloister', x: 236, z: 256, r: 21, h: 3.4, dressed: 'cloister' },
    { id: 'vestry', name: 'The Vestry', x: 185, z: 236, r: 12, h: 3.2, dressed: 'ossuary' },
    { id: 'organ', name: 'The Organ Loft', x: 126, z: 246, r: 21, h: 3.0, dressed: 'organ' },
    { id: 'undercroft', name: 'The Undercroft', x: 74, z: 232, r: 12, h: 2.8, dressed: 'ossuary' },
    { id: 'pugil', name: 'The Reef Ring', x: 58, z: 176, r: 21, h: 2.6, dressed: 'pugil' },
    { id: 'font', name: 'The Font', x: 108, z: 150, r: 12, h: 2.5, lake: 4.4, dressed: 'font' },
    { id: 'chamber', name: 'The Spiral Chamber', x: 168, z: 166, r: 22, h: 2.4, dressed: 'chamber' },
    { id: 'ribs', name: 'The Long Ribs', x: 224, z: 158, r: 12, h: 2.3, dressed: 'ossuary' },
    { id: 'marrow', name: 'The Marrow', x: 244, z: 100, r: 21, h: 2.2, dressed: 'marrow' },
    { id: 'altar', name: 'The Altar of the Fourth Head', x: 140, z: 56, r: 33, h: 2.0, dressed: 'altar' },
  ],
  tunnels: [
    ['door', 'narthex', 4.4], ['narthex', 'lychgate', 4.4], ['lychgate', 'ossuary', 4.2], ['ossuary', 'trench', 4.2], ['trench', 'steps', 4.2], ['steps', 'cloister', 4.2],
    ['cloister', 'vestry', 4.2], ['vestry', 'organ', 4.2], ['organ', 'undercroft', 4.2], ['undercroft', 'pugil', 4.2], ['pugil', 'font', 4.2], ['font', 'chamber', 4.2],
    ['chamber', 'ribs', 4.2], ['ribs', 'marrow', 4.2], ['marrow', 'altar', 4.8, { via: [[214, 62]] }],
  ],
  blockKinds: ['rib'],
  blocks: [
    ...[0.6, 2.1, 3.7, 5.3].map((a) => ({ k: 'rib', x: r1(140 + Math.cos(a) * 26), z: r1(56 + Math.sin(a) * 26), r: 1.6 })),
    ...[0.8, 2.4, 4.0, 5.6].map((a) => ({ k: 'rib', x: r1(126 + Math.cos(a) * 15.5), z: r1(246 + Math.sin(a) * 15.5), r: 1.3 })),
    ...[0.9, 2.5, 4.1, 5.5].map((a) => ({ k: 'rib', x: r1(168 + Math.cos(a) * 16), z: r1(166 + Math.sin(a) * 16), r: 1.3 })),
  ],
  spawn: { x: 62, z: 397 },
  gate: { x: 62, z: 409.4 },
  posts: [
    ...round('narthex', 1, ['coralwarden', 'drownedsinger', 'coralwarden', 'reefcrawler', 'reefcrawler'], 0.6, 3.7),
    boss('tollkeeper', 'lychgate', 1), ...round('lychgate', 1, ['coralwarden', 'reefcrawler', 'coralwarden', 'reefcrawler'], 0.66),
    ...round('ossuary', 2, ['coralwarden', 'drownedsinger', 'reefcrawler', 'coralwarden'], 0.5),
    boss('lanternjaw', 'trench', 2), ...round('trench', 2, ['reefcrawler', 'drownedsinger', 'reefcrawler', 'sharkhulk'], 0.64),
    ...round('steps', 3, ['drownedsinger', 'sharkhulk', 'drownedsinger'], 0.5),
    boss('sisterveil', 'cloister', 3), ...round('cloister', 3, ['drownedsinger', 'coralwarden', 'drownedsinger', 'coralwarden'], 0.64),
    ...round('vestry', 4, ['coralwarden', 'coralwarden', 'drownedsinger', 'reefcrawler'], 0.5),
    boss('bonecantor', 'organ', 4), ...round('organ', 4, ['drownedsinger', 'drownedsinger', 'drownedsinger', 'sharkhulk'], 0.6, 0),
    ...round('undercroft', 5, ['sharkhulk', 'reefcrawler', 'reefcrawler'], 0.5),
    boss('reefboxer', 'pugil', 5), ...round('pugil', 5, ['sharkhulk', 'reefcrawler', 'sharkhulk', 'reefcrawler'], 0.66),
    ...round('font', 6, ['coralwarden', 'drownedsinger', 'coralwarden', 'drownedsinger'], 0.72),
    boss('nautilarch', 'chamber', 6), ...round('chamber', 6, ['coralwarden', 'reefcrawler', 'drownedsinger', 'reefcrawler'], 0.58, 0),
    ...round('ribs', 7, ['sharkhulk', 'coralwarden', 'sharkhulk', 'drownedsinger'], 0.5),
    boss('longmarrow', 'marrow', 7), ...round('marrow', 7, ['coralwarden', 'drownedsinger', 'coralwarden', 'sharkhulk'], 0.64),
    boss('karthoum', 'altar'),
  ],
  rings: {
    tollkeeper: ['lychgate', 0, 0, 16], lanternjaw: ['trench', 0, 0, 17], sisterveil: ['cloister', 0, 0, 17], bonecantor: ['organ', 0, 0, 16.5],
    reefboxer: ['pugil', 0, 0, 17], nautilarch: ['chamber', 0, 0, 17], longmarrow: ['marrow', 0, 0, 17], karthoum: ['altar', 0, 0, 25.5],
  },
  wards: [[1, 'lychgate', 'ossuary', 4.2], [2, 'trench', 'steps', 4.2], [3, 'cloister', 'vestry', 4.2], [4, 'organ', 'undercroft', 4.2], [5, 'pugil', 'font', 4.2], [6, 'chamber', 'ribs', 4.2], [7, 'marrow', 'altar', 4.8]],
};
