import * as THREE from 'three';
import { TILE } from './materials.js';
import { bake } from './bakes.js';
import { order } from './paintShop.js';
import { SHEET_PX, SHEET_SPAN } from './slate.js';

/**
 * The ground's own materials: one sheet of 256 by 256 texels (8 by 8 world units) per kind of ground, laid by
 * world position and painted in groundPaint.js. A 16 px tile stamped on every cell showed the grid it was stamped on: cobbles were cut in half
 * at each cell and turned a random way in the next one. A sheet runs on across the cells, so a stone, a crack or
 * a tuft of grass lies wherever it falls.
 *
 * Colour is in RGB. Alpha is the height of the surface at that texel, which the ground shader uses to let the
 * high parts of one ground (the crown of a cobble, a blade of grass) stand out of the low parts of the next.
 *
 * Everything is painted from fixed seeds: every player has the same sheets.
 */

export { SHEET_PX, SHEET_SPAN };

export const LAYER = {
  GRASS: 0,
  DIRT: 1,
  STONE: 2,
  COBBLE: 3,
  BRICK: 4,
  SNOW: 5,
  SAND: 6,
  FARMLAND: 7,
  MOSS: 8,
  GRAVEL: 9,
  PATH: 10,
  DARK: 11,
  ICE: 12,
  FROST: 13,
  BASALT: 14,
  ASH: 15,
  CINDER: 16,
  LAVA: 17,
  OBSIDIAN: 18,
  FLAGSTONE: 19,
  // Walls and overlays.
  CLIFF: 20,
  EARTH: 21,
  SANDSTONE: 22,
  COLUMNS: 23,
  ICEWALL: 24,
  LITTER: 25,
  MUD: 26,
  // A road in snow country: the earth never shows, the snow on it is trodden hard.
  PACKED: 27,
};
export const LAYERS = 28;

const TOP_LAYER = {
  [TILE.GRASS]: LAYER.GRASS,
  [TILE.FLOWER_GRASS]: LAYER.GRASS,
  [TILE.GRASS_SIDE]: LAYER.GRASS,
  [TILE.DIRT]: LAYER.DIRT,
  [TILE.STONE]: LAYER.STONE,
  [TILE.COBBLE]: LAYER.COBBLE,
  [TILE.BRICK]: LAYER.BRICK,
  [TILE.SNOW]: LAYER.SNOW,
  [TILE.SNOW_SIDE]: LAYER.SNOW,
  [TILE.SAND]: LAYER.SAND,
  [TILE.FARMLAND]: LAYER.FARMLAND,
  [TILE.MOSS_STONE]: LAYER.MOSS,
  [TILE.GRAVEL]: LAYER.GRAVEL,
  [TILE.PATH]: LAYER.PATH,
  [TILE.DARK_STONE]: LAYER.DARK,
  [TILE.ICE]: LAYER.ICE,
  [TILE.FROST_GRASS]: LAYER.FROST,
  [TILE.BASALT]: LAYER.BASALT,
  [TILE.ASH]: LAYER.ASH,
  [TILE.CINDER]: LAYER.CINDER,
  [TILE.LAVA]: LAYER.LAVA,
  [TILE.OBSIDIAN]: LAYER.OBSIDIAN,
  [TILE.FLAGSTONE]: LAYER.FLAGSTONE,
};

/** Walls: [layer, what hangs over the lip: 0 nothing, 1 turf, 2 snow, 3 sand]. */
const WALL_LAYER = {
  [TILE.GRASS_SIDE]: [LAYER.EARTH, 1],
  [TILE.SNOW_SIDE]: [LAYER.CLIFF, 2],
  [TILE.SAND]: [LAYER.SANDSTONE, 3],
  [TILE.STONE]: [LAYER.CLIFF, 0],
  [TILE.MOSS_STONE]: [LAYER.CLIFF, 0],
  [TILE.DARK_STONE]: [LAYER.CLIFF, 0],
  [TILE.DIRT]: [LAYER.EARTH, 0],
  [TILE.GRAVEL]: [LAYER.EARTH, 0],
  [TILE.PATH]: [LAYER.EARTH, 0],
  [TILE.BASALT]: [LAYER.COLUMNS, 0],
  [TILE.ASH]: [LAYER.COLUMNS, 0],
  [TILE.ICE]: [LAYER.ICEWALL, 0],
};

export const topLayer = (tile) => TOP_LAYER[tile] ?? LAYER.STONE;
export const wallLayer = (tile) => WALL_LAYER[tile] ?? [topLayer(tile), 0];

/**
 * The average of each sheet: its colour in linear light, and its height. The lands' own tints go over the sheets and
 * the blades and pebbles near the hunter are coloured from them, so a sheet is always brought to these.
 */
export const SHEET_MEAN = {
  [LAYER.GRASS]: [0.1264, 0.3579, 0.052, 0.574],
  [LAYER.DIRT]: [0.2078, 0.0993, 0.041, 0.425],
  [LAYER.STONE]: [0.2451, 0.2683, 0.2929, 0.48],
  [LAYER.COBBLE]: [0.4258, 0.2836, 0.1177, 0.431],
  [LAYER.BRICK]: [0.2749, 0.2832, 0.3098, 0.504],
  [LAYER.SNOW]: [0.727, 0.7985, 0.8869, 0.594],
  [LAYER.SAND]: [0.7597, 0.6282, 0.3149, 0.412],
  [LAYER.FARMLAND]: [0.1109, 0.0489, 0.0207, 0.334],
  [LAYER.MOSS]: [0.1881, 0.2594, 0.2007, 0.523],
  [LAYER.GRAVEL]: [0.2025, 0.1762, 0.1436, 0.385],
  [LAYER.PATH]: [0.4194, 0.2561, 0.107, 0.37],
  [LAYER.DARK]: [0.0849, 0.0934, 0.1074, 0.461],
  [LAYER.ICE]: [0.4901, 0.758, 0.9619, 0.536],
  [LAYER.FROST]: [0.4018, 0.5626, 0.4052, 0.628],
  [LAYER.BASALT]: [0.0268, 0.0268, 0.0361, 0.579],
  [LAYER.ASH]: [0.0961, 0.0958, 0.1104, 0.395],
  [LAYER.CINDER]: [0.104, 0.0378, 0.0281, 0.455],
  [LAYER.LAVA]: [0.62, 0.2, 0.026, 0.238],
  [LAYER.OBSIDIAN]: [0.0127, 0.0122, 0.024, 0.547],
  [LAYER.FLAGSTONE]: [0.6769, 0.5044, 0.2655, 0.521],
  [LAYER.CLIFF]: [0.2499, 0.2656, 0.2801, 0.519],
  [LAYER.EARTH]: [0.2037, 0.1037, 0.0487, 0.478],
  [LAYER.SANDSTONE]: [0.6106, 0.4109, 0.1667, 0.615],
  [LAYER.COLUMNS]: [0.0238, 0.0238, 0.032, 0.488],
  [LAYER.ICEWALL]: [0.4913, 0.7338, 0.9167, 0.539],
  [LAYER.LITTER]: [0.1138, 0.1092, 0.0248, 0.45],
  [LAYER.MUD]: [0.1767, 0.1376, 0.067, 0.338],
  [LAYER.PACKED]: [0.3292, 0.3899, 0.4766, 0.426],
};

/** How strongly each sheet's loose relief is lit; cut stones bring their own light with them. */
const RELIEF = {
  [LAYER.GRASS]: 0.1,
  [LAYER.SNOW]: 0.3,
  [LAYER.SAND]: 0.3,
  [LAYER.LAVA]: 0,
};
const WALLS = new Set([LAYER.CLIFF, LAYER.EARTH, LAYER.SANDSTONE, LAYER.COLUMNS, LAYER.ICEWALL]);
/** Two things in one sheet: turf and what lies on it. */
const MIXED = new Set([LAYER.FROST, LAYER.MOSS]);
const NAMES = Object.fromEntries(Object.entries(LAYER).map(([name, l]) => [l, name]));

/** What the bench is told for one sheet. */
function jobFor(layer) {
  const mean = SHEET_MEAN[layer];
  return { kind: 'sheet', name: NAMES[layer], relief: RELIEF[layer] ?? 0.15, wall: WALLS.has(layer), mean, level: mean[3], even: MIXED.has(layer) };
}

/** Paint one sheet: RGBA bytes, alpha is height. Row 0 is the north edge (or the top, on a wall). */
export const paintSheet = (layer) => bake(jobFor(layer));

let shared = null;
/** The sheets as one array texture, made once. They are painted beside the loading: `painted()` says when they are all in. */
export function groundSheets() {
  if (shared) return shared;
  const S = SHEET_PX;
  const data = new Uint8Array(S * S * 4 * LAYERS);
  const tex = new THREE.DataArrayTexture(data, S, S, LAYERS);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  shared = tex;
  let left = LAYERS;
  for (let l = 0; l < LAYERS; l++) {
    order(jobFor(l), (bytes) => {
      data.set(bytes, l * S * S * 4);
      if (--left === 0) tex.needsUpdate = true;
    });
  }
  return tex;
}
