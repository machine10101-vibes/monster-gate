import { FALENSTINE as V } from './falenstine.js';

/**
 * The lands around Falenstine: the King's Road north to the downs, the farm road, the east and west roads, farms,
 * orchards, woods, ponds, the roadside inn, two watchtowers, a shrine and the fishing hamlet of Saltwick. All
 * coordinates are city-local (the city's north-west corner is 0, 0), so the countryside runs into negatives.
 *
 * The region is four by four Casindora tiles (6..9, 5..8): the city's two by two in the south-middle, and two
 * tiles of country to the north, one to each side.
 */

export const REGION = {
  /** Casindora tile columns and rows the region covers. */
  cx0: 6,
  cz0: 5,
  cols: 4,
  rows: 4,
  size: 576,
  /** City-local (0, 0) sits at region cell (offX, offZ). */
  offX: 144,
  offZ: 288,
};

export const inRegion = (x, z) => x >= V.ox - REGION.offX && z >= V.oz - REGION.offZ && x < V.ox - REGION.offX + REGION.size && z < V.oz - REGION.offZ + REGION.size;

/** Names for the sixteen tiles, row by row from the north-west. The middle two of the bottom half are the city. */
export const REGION_TILES = [
  ['Highreach Downs', 'Kingsway Heights', 'Elmstead Wood', 'Wyndmere Moor'],
  ['Saltmarch Hollow', 'Kingsway Meadows', 'Hollin Fields', 'Marrow Downs'],
  ['Saltwick Shore', 'Castle Falenstine', 'Falenstine East', 'Greywatch Strand'],
  ['Saltwick Bay', 'Falenstine Harbor', 'Falenstine Docks', 'Eastwatch Bay'],
];

/** The gates in the curtain wall, and the lane inside each. */
export const GATES = {
  north: { x: 130, z: 31.5, w: 20, out: [0, -1] },
  west: { x: 31.5, z: 102, w: 20, out: [-1, 0] },
  east: { x: 248.5, z: 102, w: 20, out: [1, 0] },
};

/** Roads: polylines (smoothed when stamped), half width, and whether the first stretch is cobbled. */
export const ROADS = [
  { id: 'kings', name: "The King's Road", half: 3.2, cobble: 90, pts: [[130, 28], [130, -12], [126, -50], [112, -92], [106, -132], [120, -172], [140, -214], [152, -252], [160, -286]] },
  { id: 'farm', name: 'Farm Road', half: 2.4, cobble: 0, pts: [[126, -50], [168, -66], [214, -74], [262, -70], [304, -86]] },
  { id: 'east', name: 'East Road', half: 2.8, cobble: 60, pts: [[252, 102], [300, 104], [340, 92], [376, 84], [404, 62], [412, 22], [418, -8], [430, -30]] },
  { id: 'west', name: 'Coast Road', half: 2.8, cobble: 60, pts: [[28, 102], [-10, 112], [-44, 144], [-62, 172], [-76, 194]] },
  // Out of the west edge of the country, into the marsh and on to the jungle (see src/data/casindora.js).
  { id: 'westway', name: 'The Westway', half: 2.6, cobble: 0, pts: [[-44, 144], [-80, 126], [-112, 108], [-142, 96]] },
  { id: 'inn', name: 'Inn Lane', half: 1.8, cobble: 0, pts: [[130, -6], [146, -8], [156, 0]] },
  // Up from the end of the Farm Road, round Marrow Farm and its pond, to the barrow on Wyndmere Moor.
  { id: 'barrow', name: 'Barrow Track', half: 1.8, cobble: 0, pts: [[304, -86], [350, -84], [370, -110], [372, -150], [362, -200]] },
  // Off the Farm Road between Hollin and Marrow, up to the burned tithe barn and the Monster Gate in its doorway.
  { id: 'sheaf', name: 'Tithe Lane', half: 1.6, cobble: 0, pts: [[262, -71], [260, -80], [258, -85]] },
];

/** Ponds: [x, z, radius]. */
export const PONDS = [
  [-52, -96, 16],
  [-22, -34, 9],
  [338, -138, 15],
  [-92, 62, 10],
  [372, 168, 11],
  [196, -168, 12],
];

/** Flat ground the terrain keeps level: fields, farmyards, the inn, the hamlet, the shrine. [x0, z0, x1, z1]. */
export const FIELDS = [
  { id: 'hollin', crop: 'wheat', rect: [158, -58, 246, -12] },
  { id: 'marrow', crop: 'green', rect: [268, -62, 344, -16] },
  { id: 'hollin-n', crop: 'wheat', rect: [172, -128, 224, -104] },
];
export const YARDS = [
  { id: 'hollin', rect: [176, -100, 238, -76] },
  { id: 'marrow', rect: [284, -112, 346, -88] },
  { id: 'inn', rect: [150, -14, 196, 22] },
  { id: 'stable', rect: [76, -10, 116, 18] },
  { id: 'saltwick', rect: [-108, 184, -34, 226] },
  { id: 'shrine', rect: [118, -110, 144, -86] },
  { id: 'tower1', rect: [138, -62, 158, -42] },
  { id: 'tower2', rect: [66, -142, 90, -118] },
  { id: 'gate-n', rect: [112, -10, 148, 30] },
  { id: 'gate-w', rect: [-30, 88, 32, 116] },
  { id: 'gate-e', rect: [248, 88, 310, 116] },
  // The clearing on Wyndmere Moor round the Monster Gate to the Antlered Barrow.
  { id: 'barrow', rect: [338, -232, 382, -196] },
  // The windswept clearing on Highreach Downs round the Monster Gate to the Thunderhold Aerie.
  { id: 'aerie', rect: [-62, -232, -30, -198] },
  // The yard of the burned tithe barn in Hollin Fields, round the Monster Gate to the Last Sheaf.
  { id: 'sheaf', rect: [246, -110, 272, -80] },
];

/** Orchards: oak rows, [x0, z0, x1, z1], spacing in units. */
export const ORCHARDS = [
  { rect: [20, -70, 74, -22], gap: 6 },
  { rect: [262, 30, 330, 70], gap: 6 },
];

export const FARMS = [
  {
    id: 'hollin',
    name: 'Hollin Farm',
    house: { x: 196, z: -90, w: 9, d: 7, h: 4, face: 'S' },
    barn: { x: 222, z: -92, w: 14, d: 10, h: 5, face: 'S' },
    pen: [180, -104, 210, -96],
  },
  {
    id: 'marrow',
    name: 'Marrow Farm',
    house: { x: 306, z: -102, w: 9, d: 7, h: 4, face: 'S' },
    barn: { x: 330, z: -104, w: 14, d: 10, h: 5, face: 'S' },
    pen: [290, -112, 318, -106],
  },
];

export const INN = {
  inn: { x: 172, z: 4, w: 20, d: 14, h: 5, face: 'W', kind: 'tavern', v: 2, sign: 'The Weary Pilgrim' },
  stable: { x: 96, z: 4, w: 16, d: 10, h: 4, face: 'E', kind: 'stable', v: 0 },
};

export const TOWERS = [
  { id: 'tower1', x: 148, z: -52, r: 3.2, h: 12 },
  { id: 'tower2', x: 78, z: -130, r: 3.2, h: 12 },
];

export const SHRINE = { x: 131, z: -98 };

/** Saltwick, the fishing hamlet on the west beach. */
export const HAMLET = {
  name: 'Saltwick',
  huts: [
    { x: -90, z: 196, w: 8, d: 7, h: 3.4, face: 'E' },
    { x: -66, z: 192, w: 9, d: 7, h: 3.4, face: 'S' },
    { x: -48, z: 204, w: 8, d: 7, h: 3.4, face: 'W' },
    { x: -82, z: 214, w: 8, d: 7, h: 3.4, face: 'N' },
    { x: -60, z: 218, w: 10, d: 8, h: 4, face: 'N', kind: 'warehouse' },
  ],
  well: { x: -70, z: 205 },
};

/** City street furniture, placed on free walkable ground and checked by the tests. */
export const WELLS = [[79.5, 150], [180.5, 150], [96, 118]];
export const PLANTER_ROWS = [
  { x: 119, zs: [119, 137, 155] },
  { x: 141, zs: [119, 137, 155] },
];
/** Street banners along the avenue (x, z) and the colours they fly in turn. */
export const BANNER_POLES = [121.2, 138.8].flatMap((x) => [119, 137, 155].map((z, k) => ({ x, z, c: k % 2 ? 0xb02a2a : 0x1f3a5f })));
/** Bench candidates: a ring round the fountain and along both quays; the dresser keeps only those on free ground. */
export const BENCH_CANDIDATES = [
  ...Array.from({ length: 8 }, (_, k) => {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    return { x: 130 + Math.cos(a) * 8.6, z: 142 + Math.sin(a) * 8.6, rot: -a - Math.PI / 2 };
  }),
  ...[184, 196, 210, 222].flatMap((z) => [{ x: 89.5, z, rot: Math.PI / 2 }, { x: 170.5, z, rot: -Math.PI / 2 }]),
];
/** Signposts just outside each gate, beside the road. */
export const SIGNPOSTS = [[124, 22], [22, 96], [258, 96]];
/** Fishing boats pulled up on Saltwick's beach: x, z, heading. */
export const BOATS = [[-66, 237, 0.2], [-82, 236, -0.3], [-50, 238, 0.5]];

export const ROAD_NAMES = ROADS.map((r) => r.name);

/** Where in the country a hunter is, for the HUD (city-local position). */
export function countryArea(lx, lz) {
  const at = (r, x, z, pad = 0) => x >= r[0] - pad && x < r[2] + pad && z >= r[1] - pad && z < r[3] + pad;
  for (const f of FARMS) {
    const y = YARDS.find((q) => q.id === f.id);
    const fl = FIELDS.find((q) => q.id === f.id);
    if ((y && at(y.rect, lx, lz, 4)) || (fl && at(fl.rect, lx, lz, 4))) return f.name;
  }
  if (lx > -112 && lx < -30 && lz > 180) return HAMLET.name;
  const inn = YARDS.find((q) => q.id === 'inn');
  if (at(inn.rect, lx, lz, 2)) return 'The Weary Pilgrim';
  if (at(YARDS.find((q) => q.id === 'shrine').rect, lx, lz)) return 'The Wayside Shrine';
  if (lz > 228) return 'Falenstine Shore';
  if (lx < 0) return 'Saltwick Downs';
  if (lx > 288) return 'The Eastern Downs';
  if (lz < -160) return 'Highreach Downs';
  return "The King's Marches";
}

/** Landmarks named on the world map: [name, city-local x, z]. */
export const FALENSTINE_MAP_MARKS = [
  ['Saltwick', -66, 190],
  ['Hollin Farm', 200, -112],
  ['Marrow Farm', 308, -124],
  ['The Weary Pilgrim', 172, -12],
  ['Wayside Shrine', 131, -112],
  ['Castle Falenstine', 130, 78],
];
