/**
 * Gidra, the third continent: a hydra of land asleep in the sea north of Noreldin and Casindora. Its body holds the
 * mountain called the Hydra's Heart; four necks run out from it to four heads with open jaws and a lake for an eye, a
 * clawed foreleg reaches south-east and the tail coils round a lagoon in the south-west.
 *
 * Everything here is drawn in tiles (u east, v south, from the continent's north-west corner), 144 cells to a tile. The
 * ground is made from it by src/world/gidraTerrain.js. There are no towns or roads on it yet; what lives under
 * it is in src/data/gidraDens.js.
 */
export const GID_TILE = 144;
export const GID_COLS = 16;
export const GID_ROWS = 10;
/** World position of the continent's north-west corner. South of its last row lie a tile of open sea and the other two. */
export const GID_ORIGIN = { x: 6 * GID_TILE, z: -16 * GID_TILE };
export const GID_SEA_LEVEL = 0.28;

export const gidToWorld = (u, v) => ({ x: GID_ORIGIN.x + u * GID_TILE, z: GID_ORIGIN.z + v * GID_TILE });
export const worldToGid = (x, z) => ({ u: (x - GID_ORIGIN.x) / GID_TILE, v: (z - GID_ORIGIN.z) / GID_TILE });

/**
 * The shape: limbs, each a line of [u, v, half its width]. Limbs run into each other where they touch; the bays and
 * points of the coast are put on afterwards.
 */
export const LIMBS = [
  // The body.
  { id: 'body', pts: [[6.95, 6.35, 1.45], [8.3, 6.15, 1.95], [9.7, 6.15, 1.6], [10.5, 6.5, 1.1]] },
  // Vael, the western head, on the Emberleaf neck.
  { id: 'vael-neck', pts: [[6.3, 5.6, 1.0], [5.1, 4.75, 0.72], [4.4, 3.7, 0.56], [4.15, 2.7, 0.54], [3.55, 2.0, 0.62]] },
  { id: 'vael-head', pts: [[3.4, 1.85, 0.72], [2.75, 1.7, 0.74]] },
  { id: 'vael-crown', pts: [[2.6, 1.5, 0.52], [1.95, 1.18, 0.38], [1.1, 1.22, 0.2]] },
  { id: 'vael-jaw', pts: [[2.75, 2.0, 0.5], [2.1, 2.4, 0.33], [1.35, 2.62, 0.17]] },
  { id: 'vael-horn', pts: [[3.6, 1.6, 0.4], [4.1, 1.05, 0.25], [4.55, 0.8, 0.12]] },
  // Oru, the northern head, on the Jade neck.
  { id: 'oru-neck', pts: [[7.7, 4.95, 1.0], [7.15, 4.0, 0.7], [7.45, 3.0, 0.56], [7.4, 2.15, 0.56], [7.05, 1.65, 0.62]] },
  { id: 'oru-head', pts: [[7.0, 1.6, 0.66], [6.6, 1.5, 0.64]] },
  { id: 'oru-crown', pts: [[6.5, 1.25, 0.44], [5.95, 0.98, 0.3], [5.35, 0.98, 0.16]] },
  { id: 'oru-jaw', pts: [[6.55, 1.75, 0.42], [5.95, 2.05, 0.27], [5.4, 2.2, 0.14]] },
  { id: 'oru-horn', pts: [[7.35, 1.4, 0.34], [7.85, 0.95, 0.2], [8.25, 0.78, 0.1]] },
  // Nhyx, the north-eastern head, on the Glimmercap neck.
  { id: 'nhyx-neck', pts: [[9.3, 4.9, 1.0], [10.0, 3.9, 0.72], [9.75, 2.95, 0.58], [10.15, 2.1, 0.58], [10.8, 1.65, 0.64]] },
  { id: 'nhyx-head', pts: [[10.9, 1.6, 0.68], [11.4, 1.5, 0.66]] },
  { id: 'nhyx-crown', pts: [[11.5, 1.25, 0.46], [12.1, 0.98, 0.32], [12.85, 1.02, 0.16]] },
  { id: 'nhyx-jaw', pts: [[11.4, 1.75, 0.44], [11.95, 2.05, 0.28], [12.45, 2.12, 0.14]] },
  { id: 'nhyx-horn', pts: [[10.55, 1.35, 0.34], [10.1, 0.95, 0.2], [9.65, 0.8, 0.1]] },
  // Karth, the eastern head, on the Sunmane neck.
  { id: 'karth-neck', pts: [[10.7, 5.75, 1.05], [11.9, 5.2, 0.76], [12.6, 4.4, 0.6], [13.1, 3.75, 0.58]] },
  { id: 'karth-head', pts: [[13.4, 3.6, 0.66], [13.95, 3.5, 0.66]] },
  { id: 'karth-crown', pts: [[14.1, 3.2, 0.46], [14.65, 2.88, 0.32], [15.25, 2.82, 0.15]] },
  { id: 'karth-jaw', pts: [[14.0, 3.8, 0.44], [14.6, 4.15, 0.28], [15.15, 4.42, 0.14]] },
  { id: 'karth-horn', pts: [[13.4, 3.2, 0.34], [13.3, 2.75, 0.2], [13.4, 2.4, 0.1]] },
  // The foreleg and its three claws.
  { id: 'talon', pts: [[10.5, 7.1, 0.95], [11.7, 7.5, 0.62], [12.8, 7.3, 0.5], [13.6, 7.5, 0.56]] },
  { id: 'claw-1', pts: [[13.7, 7.35, 0.34], [14.35, 6.95, 0.2], [14.9, 6.95, 0.1]] },
  { id: 'claw-2', pts: [[13.8, 7.6, 0.34], [14.6, 7.7, 0.2], [15.2, 7.95, 0.1]] },
  { id: 'claw-3', pts: [[13.5, 7.8, 0.34], [13.95, 8.4, 0.2], [14.35, 8.8, 0.1]] },
  // The tail, coiled round its lagoon.
  { id: 'tail', pts: [[7.1, 7.3, 1.05], [6.1, 8.25, 0.82], [4.8, 8.72, 0.64], [3.4, 8.68, 0.56], [2.1, 8.15, 0.5], [1.3, 7.15, 0.46], [1.45, 6.1, 0.42], [2.3, 5.4, 0.38], [3.3, 5.45, 0.34], [3.95, 6.1, 0.28], [3.85, 6.95, 0.22], [3.25, 7.3, 0.13]] },
  // The Scales: islets shed along its flanks.
  ...[[5.75, 3.05, 0.17], [5.95, 3.75, 0.1], [5.45, 3.6, 0.08], [8.75, 2.35, 0.18], [8.5, 3.05, 0.1], [8.95, 1.6, 0.11], [11.45, 3.3, 0.17], [11.75, 2.85, 0.09], [11.3, 3.95, 0.1],
    [13.3, 5.9, 0.16], [13.9, 5.35, 0.12], [14.5, 5.5, 0.09], [2.55, 6.5, 0.14], [0.75, 3.85, 0.17], [1.15, 4.4, 0.1], [0.6, 4.6, 0.08], [2.6, 3.75, 0.12], [9.2, 8.85, 0.13], [9.9, 8.95, 0.09], [11.1, 8.75, 0.12]]
    .map(([u, v, r], i) => ({ id: `scale-${i + 1}`, pts: [[u, v, r]] })),
];

/** The Hydra's Heart: the mountain in the middle of the body, with a lake in its crown. */
export const HEART = { u: 8.5, v: 5.9, r: 1.72, rim: 37, lake: 31 };

/**
 * Each country: the letter it has on the tile grid, its name and the lines it lies along. A place belongs to the nearest
 * line, and the countries shade into each other half way between.
 */
export const GID_BIOMES = {
  A: { id: 'heartspire', name: 'The Hydra\'s Heart', color: '#8fa08e', blurb: 'A mountain with a lake in its crown, and every river of Gidra running down it.', lines: [[[8.0, 5.9], [9.0, 5.9]]] },
  B: { id: 'blossom', name: 'Petalfall Vale', color: '#e9a9bd', blurb: 'Blossom woods over pink grass, in flower all year round.', lines: [[[5.9, 6.5], [6.6, 7.4], [7.9, 7.9]], [[6.3, 8.0], [6.8, 7.5]]] },
  N: { id: 'autumn', name: 'Emberleaf Wood', color: '#c8692f', blurb: 'Maples that never finish their autumn.', lines: [[[5.6, 5.1], [4.5, 3.9], [4.2, 2.8]]] },
  X: { id: 'crystal', name: 'Prism Reach', color: '#a99ae0', blurb: 'Lilac barrens where crystal has come up through the ground like a forest.', lines: [[[3.5, 1.75], [2.6, 1.6], [1.2, 1.25]], [[2.6, 1.9], [1.5, 2.55]], [[3.8, 1.3], [4.5, 0.8]]] },
  Z: { id: 'karst', name: 'The Jade Pillars', color: '#4f9a78', blurb: 'Stone towers standing out of bamboo and mist.', lines: [[[7.5, 4.5], [7.25, 3.9], [7.45, 3.0], [7.4, 2.3]]] },
  T: { id: 'springs', name: 'The Opaline Terraces', color: '#f0d9a0', blurb: 'White stone stairs of warm pools, under the spring that feeds them all.', lines: [[[6.95, 1.55], [6.4, 1.25], [5.4, 1.0]], [[6.6, 1.7], [5.5, 2.15]], [[7.4, 1.3], [8.2, 0.8]]] },
  U: { id: 'fungal', name: 'Glimmercap Hollows', color: '#6a4f9c', blurb: 'Dark ground under mushrooms the size of oaks, lit by their own light.', lines: [[[9.6, 4.4], [9.95, 3.9], [9.75, 3.0], [10.0, 2.3]]] },
  K: { id: 'columns', name: 'The Anvil Causeway', color: '#4d5462', blurb: 'Black stone columns stepping down into the surf.', lines: [[[10.8, 1.6], [11.5, 1.4], [12.7, 1.0]], [[11.4, 1.7], [12.5, 2.25]], [[10.5, 1.3], [9.7, 0.8]]] },
  Y: { id: 'savanna', name: 'Sunmane', color: '#d8b04a', blurb: 'Gold grass to the shoulder, baobabs and balanced stones.', lines: [[[9.6, 7.5], [10.5, 6.8], [11.7, 5.35], [12.5, 4.5]]] },
  D: { id: 'bones', name: 'The Bonewhite Strand', color: '#e6dcc0', blurb: 'Pale dunes, and the bones of something greater than the land.', lines: [[[13.3, 3.65], [14.1, 3.4], [15.2, 2.85]], [[14.0, 3.7], [15.1, 4.4]], [[13.35, 3.1], [13.4, 2.4]]] },
  H: { id: 'moor', name: 'Heatherclaw Moor', color: '#9a6a9e', blurb: 'Purple heather, granite tors and black peat water.', lines: [[[11.7, 7.55], [12.8, 7.3], [13.7, 7.5], [14.7, 7.1]], [[13.6, 7.6], [15.1, 7.9]], [[13.5, 7.7], [14.3, 8.7]]] },
  C: { id: 'coral', name: 'The Coral Coil', color: '#f2b8a6', blurb: 'Rose sand and stone coral, round a lagoon you can wade.', lines: [[[5.3, 8.75], [3.4, 8.7], [2.0, 8.1], [1.3, 7.1], [1.45, 6.1], [2.3, 5.4], [3.4, 5.5], [3.95, 6.3], [3.3, 7.3]]] },
  S: { id: 'sea', name: 'Sea', color: '#1d4e86', blurb: 'Open water.', lines: [] },
};
/** The countries in the order a tile's data numbers them. */
export const GID_CODES = 'SABNXZTUKYDHC';

/** The country most of each tile is, read off the ground (gidraTerrain.js gidraCodes; tests/gidra.test.js holds the two together). S is sea. North is up. */
export const GID_GRID = [
  'SSSSSTTSSSSKSSSS',
  'SXXXXTTTSKKKKSSS',
  'SXXXNTTZSUUKSDDS',
  'SSSNNNZZSUUSDDDS',
  'SSSSNNZZAUUYYDDS',
  'SCCCNNAAAAYYYSSS',
  'SCSCSBBAAAYYHHHS',
  'SCCCSBBBAYYHHHHS',
  'SSCCCCBBSSSSSHSS',
  'SSSCCCSSSSSSSSSS',
];

/** Lakes: centre, radii, depth. `level` is set for the Heart's; the rest lie as high as the lowest of their banks. */
export const GID_LAKES = [
  { id: 'heartmere', name: 'Heartmere', u: 8.5, v: 5.9, ru: 0.36, rv: 0.31, depth: 4.5, level: HEART.lake, isle: 0.085 },
  { id: 'vael-eye', name: 'The Eye of Vael', u: 2.88, v: 1.7, ru: 0.21, rv: 0.16, depth: 2.4 },
  { id: 'oru-eye', name: 'The Eye of Oru', u: 6.72, v: 1.5, ru: 0.17, rv: 0.15, depth: 3.2, hot: true },
  { id: 'nhyx-eye', name: 'The Eye of Nhyx', u: 11.22, v: 1.5, ru: 0.19, rv: 0.15, depth: 3.4 },
  { id: 'karth-eye', name: 'The Eye of Karth', u: 13.78, v: 3.5, ru: 0.19, rv: 0.15, depth: 2.0 },
  { id: 'petalmere', name: 'Petalmere', u: 6.5, v: 6.95, ru: 0.4, rv: 0.27, depth: 2.2 },
  { id: 'ambertarn', name: 'Amber Tarn', u: 4.72, v: 4.3, ru: 0.2, rv: 0.15, depth: 1.8 },
  { id: 'jadewell', name: 'The Jadewell', u: 7.25, v: 3.55, ru: 0.15, rv: 0.2, depth: 2.2 },
  { id: 'glowmere', name: 'Glowmere', u: 9.9, v: 3.45, ru: 0.19, rv: 0.15, depth: 1.8 },
  { id: 'lanternpool', name: 'Lantern Pool', u: 9.95, v: 2.55, ru: 0.12, rv: 0.13, depth: 1.5 },
  { id: 'lionwater', name: 'Lionwater', u: 10.85, v: 6.55, ru: 0.24, rv: 0.16, depth: 1.5 },
  { id: 'peatwater', name: 'Peatwater', u: 12.85, v: 7.32, ru: 0.16, rv: 0.12, depth: 1.4 },
  { id: 'rosewell', name: 'Rosewell', u: 7.75, v: 7.75, ru: 0.15, rv: 0.12, depth: 1.4 },
];

/** Rivers, source to sea, with their width at each end (half widths, in cells). */
export const GID_RIVERS = [
  { id: 'veinwater', name: 'Veinwater', from: 'heartmere', to: 'petalmere', pts: [[8.3, 6.02], [7.95, 6.25], [7.5, 6.35], [7.1, 6.62], [6.65, 6.9]], w: [2.6, 4.6] },
  { id: 'petalrun', name: 'Petalrun', from: 'petalmere', pts: [[6.3, 6.95], [5.85, 7.15], [5.35, 7.05], [4.85, 7.2], [4.3, 7.3]], w: [4.4, 6.5] },
  { id: 'northvein', name: 'Northvein', from: 'heartmere', pts: [[8.52, 5.72], [8.38, 5.3], [8.6, 4.85], [8.42, 4.4], [8.55, 3.9], [8.5, 3.5]], w: [2.6, 6] },
  { id: 'goldvein', name: 'Goldvein', from: 'heartmere', to: 'lionwater', pts: [[8.72, 6.0], [9.15, 6.2], [9.7, 6.15], [10.25, 6.45], [10.75, 6.55]], w: [2.6, 4.4] },
  { id: 'lionrun', name: 'Lionrun', from: 'lionwater', pts: [[11.0, 6.58], [11.45, 6.45], [11.9, 6.5], [12.45, 6.4], [12.95, 6.45]], w: [3.8, 6] },
  { id: 'amberrun', name: 'Amberrun', from: 'ambertarn', pts: [[4.65, 4.35], [4.3, 4.55], [3.95, 4.5], [3.5, 4.75], [3.1, 4.8]], w: [2.0, 3.6] },
  { id: 'jadethread', name: 'Jadethread', from: 'jadewell', pts: [[7.3, 3.5], [7.6, 3.4], [7.9, 3.5], [8.3, 3.4]], w: [1.8, 3] },
  { id: 'glowwater', name: 'Glowwater', from: 'glowmere', pts: [[9.8, 3.45], [9.45, 3.3], [9.1, 3.35], [8.7, 3.25]], w: [1.8, 3.2] },
  { id: 'rosebrook', name: 'Rosebrook', from: 'rosewell', pts: [[7.75, 7.8], [7.95, 8.1], [7.85, 8.45], [8.0, 8.85]], w: [1.8, 3] },
];

/** Landmarks, each the one thing of its kind: where it stands and how far round it is kept clear (in cells). */
export const GID_LANDMARKS = [
  { id: 'heartstone', name: 'The Heartstone', u: 8.5, v: 5.9, r: 9 },
  { id: 'first-prism', name: 'The First Prism', u: 2.1, v: 1.28, r: 15 },
  { id: 'ember-king', name: 'The Ember King', u: 4.42, v: 3.35, r: 15 },
  { id: 'jade-gate', name: 'The Jade Gate', u: 7.42, v: 2.72, r: 14 },
  { id: 'old-breath', name: 'Old Breath', u: 6.28, v: 1.86, r: 10 },
  { id: 'mother-cap', name: 'The Mother Cap', u: 9.82, v: 2.98, r: 16 },
  { id: 'anvil', name: 'The Anvil', u: 11.85, v: 1.12, r: 16 },
  { id: 'lone-baobab', name: 'Grandmother Baobab', u: 11.55, v: 5.6, r: 15 },
  { id: 'hydra-skull', name: 'The Fifth Head', u: 14.35, v: 3.42, r: 18 },
  { id: 'long-ribs', name: 'The Long Ribs', u: 13.35, v: 3.95, r: 20 },
  { id: 'twelve-tors', name: 'The Leaning Tors', u: 13.55, v: 7.48, r: 14 },
  { id: 'coral-throne', name: 'The Coral Throne', u: 2.55, v: 8.38, r: 14 },
  { id: 'bride-tree', name: 'The Bride Tree', u: 6.72, v: 7.55, r: 15 },
  // The ways down into the three raids (src/data/gidraDens.js), on ground laid level at `level` for them.
  { id: 'cracked-brow', name: 'The Cracked Brow', u: 2.58, v: 1.38, r: 17, level: 6.2 },
  { id: 'cloud-stair', name: 'The Cloud Stair', u: 7.6, v: 3.05, r: 17, level: 4.5 },
  { id: 'open-throat', name: 'The Open Throat', u: 13.62, v: 3.15, r: 17, level: 3.9 },
];

/** Where the ferry lies and a hunter first sets foot: a sheltered beach on the south of the body. */
export const GID_LANDING = { u: 9.02, v: 7.72, r: 11 };
/** The camp on the grass behind it, for those who go to the raids (src/world/gidraCamp.js). */
export const GID_CAMP = { u: 9.0, v: 7.583, r: 12 };

/** The names on the map, over what the ground itself is called: [name, u, v, kind]. 'sea' is the continent's own name. */
export const GID_MAP_MARKS = [
  ['Gidra', 9.0, 9.35, 'sea'],
  ['The Hydra\'s Heart', 8.3, 6.1, 'country'],
  ['Prism Reach', 2.7, 1.55, 'country'],
  ['The Opaline Terraces', 6.35, 1.1, 'country'],
  ['The Anvil Causeway', 11.4, 1.25, 'country'],
  ['The Bonewhite Strand', 13.8, 3.2, 'country'],
  ['Emberleaf Wood', 4.9, 3.2, 'country'],
  ['Glimmercap Hollows', 9.8, 3.05, 'country'],
  ['The Jade Pillars', 7.4, 4.55, 'country'],
  ['Sunmane', 11.7, 5.9, 'country'],
  ['Petalfall Vale', 6.9, 7.45, 'country'],
  ['Heatherclaw Moor', 12.85, 7.55, 'country'],
  ['The Coral Coil', 4.35, 9.1, 'country'],
  ...GID_LANDMARKS.filter((m) => m.id !== 'heartstone').map((m) => [m.name, m.u, m.v, 'landmark']),
  ['Hydra\'s Landing', GID_LANDING.u, GID_LANDING.v, 'landmark'],
  ['Petalmere', 6.5, 6.95, 'minor'],
  ['Lionwater', 10.85, 6.55, 'minor'],
  ['The Eye of Vael', 2.88, 1.7, 'minor'],
  ['The Eye of Oru', 6.72, 1.5, 'minor'],
  ['The Eye of Nhyx', 11.22, 1.5, 'minor'],
  ['The Eye of Karth', 13.78, 3.5, 'minor'],
];

/** Names over the ground, for the HUD and the map: [name, u, v, how far it reaches in tiles]. */
export const GID_PLACES = [
  ['Heartmere', 8.5, 5.9, 0.5],
  ['The Eye of Vael', 2.88, 1.7, 0.3],
  ['The Eye of Oru', 6.72, 1.5, 0.28],
  ['The Eye of Nhyx', 11.22, 1.5, 0.28],
  ['The Eye of Karth', 13.78, 3.5, 0.28],
  ['Petalmere', 6.5, 6.95, 0.5],
  ['Amber Tarn', 4.72, 4.3, 0.28],
  ['Glowmere', 9.9, 3.45, 0.28],
  ['Lionwater', 10.85, 6.55, 0.32],
  ['Hydra\'s Landing', GID_LANDING.u, GID_LANDING.v, 0.28],
  ['Vael\'s Jaw', 1.7, 2.5, 0.5],
  ['Vael\'s Crown', 1.5, 1.2, 0.5],
  ['Nhyx\'s Jaw', 12.3, 2.15, 0.45],
  ['The Talons', 14.5, 7.7, 0.75],
  ['The Coil', 3.5, 6.6, 0.75],
];

/** The country a place lies in, or the name of the spot itself: what the HUD says as a hunter arrives. */
export function gidraPlace(x, z, country) {
  const { u, v } = worldToGid(x, z);
  let best = null;
  let bd = Infinity;
  for (const [name, pu, pv, r] of GID_PLACES) {
    const d = Math.hypot(u - pu, v - pv) / r;
    if (d < 1 && d < bd) {
      bd = d;
      best = name;
    }
  }
  for (const m of GID_LANDMARKS) {
    const d = Math.hypot(u - m.u, v - m.v) / ((m.r + 8) / GID_TILE);
    if (d < 1) return m.name;
  }
  return best || country || null;
}
