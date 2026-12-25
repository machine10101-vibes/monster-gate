import * as THREE from 'three';
import { hash2, clamp } from './voxel.js';
import { TILE } from './materials.js';

/**
 * The ground's own materials: one sheet of 128 by 128 texels (8 by 8 world units) per kind of ground, laid by
 * world position. A 16 px tile stamped on every cell showed the grid it was stamped on: cobbles were cut in half
 * at each cell and turned a random way in the next one. A sheet runs on across the cells, so a stone, a crack or
 * a tuft of grass lies wherever it falls.
 *
 * Colour is in RGB. Alpha is the height of the surface at that texel, which the ground shader uses to let the
 * high parts of one ground (the crown of a cobble, a blade of grass) stand out of the low parts of the next.
 *
 * Everything is painted from fixed seeds: every player has the same sheets.
 */

export const SHEET_PX = 128;
/** World units one sheet covers. */
export const SHEET_SPAN = 8;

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

/* ------------------------------------------------------------------ */
/* Tileable noise                                                       */
/* ------------------------------------------------------------------ */

const S = SHEET_PX;
const wrap = (v, n) => ((v % n) + n) % n;
/** One random number per texel. */
const grain = (x, y, s) => hash2(wrap(x, S), wrap(y, S), s);
const fade = (t) => t * t * (3 - 2 * t);
const ss = (a, b, v) => fade(clamp((v - a) / (b - a), 0, 1));

/** Value noise whose lattice cell is `cell` texels (a divisor of the sheet), repeating at the sheet's edge. */
function vn(x, y, cell, s, stretch = 1) {
  const nx = S / cell;
  const ny = S / (cell * stretch);
  const fx = x / cell;
  const fy = y / (cell * stretch);
  const xi = Math.floor(fx);
  const yi = Math.floor(fy);
  const u = fade(fx - xi);
  const v = fade(fy - yi);
  const x0 = wrap(xi, nx);
  const x1 = wrap(xi + 1, nx);
  const y0 = wrap(yi, ny);
  const y1 = wrap(yi + 1, ny);
  const a = hash2(x0, y0, s);
  const b = hash2(x1, y0, s);
  const c = hash2(x0, y1, s);
  const d = hash2(x1, y1, s);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
const cloud = (x, y, s) => vn(x, y, 32, s) * 0.5 + vn(x, y, 16, s + 1) * 0.28 + vn(x, y, 8, s + 2) * 0.22;

/** Jittered cells: distance to the nearest point, to the second nearest, and a number for the cell. */
function cells(x, y, n, s, { jit = 0.8, ratio = 1, stagger = false } = {}) {
  const w = S / n;
  const m = Math.max(1, Math.round(n / ratio));
  const h = S / m;
  const px = x + 0.5;
  const py = y + 0.5;
  const cy = Math.floor(py / h);
  let d1 = 1e9;
  let d2 = 1e9;
  let id = 0;
  let ox = 0;
  let oy = 0;
  for (let j = -1; j <= 1; j++) {
    const row = cy + j;
    const shift = stagger && wrap(row, 2) === 1 ? 0.5 : 0;
    const cx = Math.floor(px / w - shift);
    for (let i = -1; i <= 1; i++) {
      const col = cx + i;
      const a = wrap(col, n);
      const b = wrap(row, m);
      const qx = (col + shift + 0.5 + (hash2(a, b, s) - 0.5) * jit) * w;
      const qy = (row + 0.5 + (hash2(a, b, s + 1) - 0.5) * jit) * h;
      const dx = (px - qx) / w;
      const dy = (py - qy) / h;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = hash2(a, b, s + 2);
        ox = dx;
        oy = dy;
      } else if (d < d2) d2 = d;
    }
  }
  return { d1, d2, edge: (d2 - d1) * 0.5 * Math.min(w, h), id, ox, oy };
}

/* ------------------------------------------------------------------ */
/* Colour                                                               */
/* ------------------------------------------------------------------ */

const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const gain = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
/** A palette as a ramp, taken in whole steps so the paint stays flat like the rest of the game's pixels. */
const ramp = (list) => {
  const cols = list.map(rgb);
  return (t) => cols[Math.min(cols.length - 1, Math.max(0, Math.floor(t * cols.length)))];
};
/** Pull noise out to the ends of 0..1 (value noise bunches in the middle). */
const spread = (v, k = 1.7) => clamp((v - 0.5) * k + 0.5, 0, 0.999);

/* ------------------------------------------------------------------ */
/* The sheets                                                           */
/* ------------------------------------------------------------------ */

const GREEN = ramp([0x558f3b, 0x5b973e, 0x62a042, 0x69a846, 0x70ae49, 0x78b34c]);
const EARTHS = ramp([0x5f3f28, 0x6a452c, 0x74502f, 0x7e5838, 0x886240, 0x926b48]);
const ROCKS = ramp([0x747a81, 0x7f858b, 0x898f95, 0x92989e, 0x9ca2a8, 0xa6abb0]);
const DARKS = ramp([0x4a4d53, 0x51555b, 0x595d63, 0x61656b, 0x696d73]);
const SNOWS = ramp([0xc6d6e8, 0xd0dcec, 0xd8e3f0, 0xe0e9f3, 0xe8eff6, 0xf0f5fa]);
const TRAMPLED = ramp([0x7f8a9b, 0x8a95a6, 0x95a1b1, 0xa0acbc, 0xacb8c8]);
const SANDS = ramp([0xd2bb80, 0xdac68b, 0xe0cd94, 0xe6d49d, 0xecdba6, 0xf0e1b0]);
const TRODDEN = ramp([0x9a764b, 0xa27e52, 0xac885a, 0xb59262, 0xbd9b6a, 0xc5a473]);
const COBS = [0xd2ae78, 0xc49a64, 0xdcba84, 0xb89058, 0xd4b07c, 0xc09262, 0xae8656, 0xe0c490].map(rgb);
const PEBBLES = [0x8d8579, 0x7d756b, 0x9a9184, 0x6f6860, 0xa39a8c, 0x857b6d, 0xb0a48f, 0x777c80].map(rgb);
const BASALTS = ramp([0x232328, 0x2a2a30, 0x313138, 0x383840, 0x404049]);
const ASHES = ramp([0x4a4a50, 0x525258, 0x5a5a60, 0x626268, 0x6a6a70]);
const ICES = ramp([0x8cc6ec, 0x98cff3, 0xa5d8fa, 0xb2e0ff, 0xbfe7ff, 0xcdeeff]);
const BRICKS = [0x9a9ca2, 0x8f9299, 0xa6a8ae, 0x888b92, 0x9fa1a6].map(rgb);
const FLAGS = [0xead49e, 0xdcbc8a, 0xefd9ab, 0xd6b484, 0xe4c898, 0xe0c28e].map(rgb);
const DUNES = ramp([0xb8945c, 0xc6a268, 0xd2b075, 0xdcbc82, 0xe5c890]);

const grassAt = (x, y, s) => {
  // Tufts: rounded clumps of blades, dark where they meet and lit at the crown.
  const t = cells(x, y, 22, s, { jit: 0.95 });
  const lift = clamp(1 - t.d1 * 1.25, 0, 1);
  let v = spread(cloud(x, y, s + 5), 1.5) * 0.45 + lift * 0.3 + grain(x, y >> 1, s + 9) * 0.25;
  // Blades: short upright strokes, lit at the tip and dark at the root.
  const b = grain(x, Math.floor(y / 3), s + 11);
  let h = 0.5 + lift * 0.2;
  let f = 1;
  if (b > 0.8) {
    const k = wrap(y, 3);
    f = k === 0 ? 1.12 : k === 1 ? 1.03 : 0.86;
    h += k === 0 ? 0.22 : 0.08;
  } else if (b < 0.09) {
    f = 0.88;
    h -= 0.15;
  }
  if (t.edge < 0.5) {
    f *= 0.94;
    h -= 0.08;
  }
  v = clamp(v, 0, 0.999);
  return [gain(GREEN(v), f), h];
};

const PAINT = {
  [LAYER.GRASS](x, y) {
    let [c, h] = grassAt(x, y, 11);
    // Clover and small broad leaves, in drifts.
    if (vn(x, y, 16, 27) > 0.62) {
      const k = cells(x, y, 42, 23, { jit: 1 });
      if (k.id > 0.7 && k.d1 < 0.3) {
        c = lerp3(c, k.d1 < 0.15 ? [138, 190, 92] : [74, 138, 60], 0.6);
        h += 0.05;
      }
    }
    return [c, h];
  },
  [LAYER.DIRT](x, y) {
    const v = spread(cloud(x, y, 31), 1.6) * 0.6 + grain(x >> 1, y >> 1, 34) * 0.25 + grain(x, y, 35) * 0.15;
    let c = EARTHS(v);
    let h = 0.28 + v * 0.2;
    // Clods.
    const k = cells(x, y, 26, 36, { jit: 1 });
    if (k.id > 0.55 && k.d1 < 0.42) {
      c = gain(c, 1.08);
      h += (0.42 - k.d1) * 0.9;
    }
    // Stones pressed into it.
    const p = cells(x, y, 17, 39, { jit: 1 });
    if (p.id > 0.78 && p.d1 < 0.2 + p.id * 0.08) {
      c = PEBBLES[Math.floor(p.id * 97) % PEBBLES.length];
      h = 0.62 + (0.3 - p.d1) * 0.8;
    }
    return [c, h];
  },
  [LAYER.STONE](x, y) {
    return rockAt(x, y, 41, ROCKS);
  },
  [LAYER.DARK](x, y) {
    return rockAt(x, y, 47, DARKS);
  },
  [LAYER.COBBLE](x, y) {
    // Round-shouldered stones in rough courses, worn and set in earth.
    const k = cells(x, y, 20, 61, { jit: 0.62, stagger: true, ratio: 1.12 });
    const joint = k.edge + (grain(x, y, 66) - 0.5) * 0.5;
    if (joint < 0.75) {
      const moss = vn(x, y, 16, 64) > 0.6;
      const c = moss ? [104, 104, 58] : [122, 92, 56];
      return [gain(c, 0.9 + grain(x, y, 65) * 0.24), 0.16];
    }
    let c = COBS[Math.floor(k.id * COBS.length)];
    c = gain(c, 0.94 + spread(vn(x, y, 4, 67)) * 0.12);
    if (grain(x, y, 68) > 0.93) c = gain(c, 0.88);
    return [c, 0.5 + ss(0.6, 2.6, joint) * 0.34];
  },
  [LAYER.BRICK](x, y) {
    return courses(x, y, 71, BRICKS, 16, 8, 0x54535a);
  },
  [LAYER.SNOW](x, y) {
    // Wind crust: long soft drifts with a lit lip and blue in the hollows.
    const d = vn(x + vn(x, y, 32, 88) * 14, y, 16, 81, 0.5) * 0.6 + cloud(x, y, 82) * 0.4;
    let c = SNOWS(spread(d, 1.9) * 0.86 + grain(x, y, 84) * 0.14);
    if (grain(x, y, 85) > 0.985) c = [255, 255, 255];
    return [c, 0.42 + d * 0.35];
  },
  [LAYER.SAND](x, y) {
    const v = spread(cloud(x, y, 91), 1.6) * 0.55 + grain(x, y, 92) * 0.3 + grain(x >> 1, y >> 1, 93) * 0.15;
    let c = SANDS(v);
    const g = grain(x, y, 94);
    if (g > 0.985) c = [250, 243, 220];
    else if (g < 0.012) c = [168, 142, 92];
    return [c, 0.3 + v * 0.25];
  },
  [LAYER.FARMLAND](x, y) {
    // Ridges and furrows run along x, two to a world unit, each with its clods.
    const k = wrap(y + Math.round((vn(x, y, 16, 101) - 0.5) * 1.6), 8);
    const ridge = k < 4 ? 1 - Math.abs(k - 1.5) / 2.5 : 0;
    const v = ridge * 0.55 + grain(x, y, 102) * 0.25 + vn(x, y, 4, 103) * 0.2;
    let c = lerp3([68, 44, 30], [128, 92, 62], clamp(v, 0, 1));
    if (ridge > 0.3 && grain(x >> 1, y >> 1, 104) > 0.82) c = gain(c, 1.16);
    if (ridge < 0.1 && grain(x, y, 105) > 0.9) c = gain(c, 0.8);
    return [c, 0.2 + ridge * 0.45];
  },
  [LAYER.MOSS](x, y) {
    const [c, h] = rockAt(x, y, 41, ROCKS);
    const m = cloud(x, y, 51) + (0.5 - h) * 0.3 + (grain(x, y, 52) - 0.5) * 0.12;
    if (m > 0.5) {
      const g = grassAt(x, y, 14);
      return [gain(g[0], 0.84), h + 0.12];
    }
    return [m > 0.45 ? gain(c, 0.86) : c, h];
  },
  [LAYER.GRAVEL](x, y) {
    return pebblesAt(x, y, 111, 44, PEBBLES, [82, 74, 66]);
  },
  [LAYER.PATH](x, y) {
    // Trodden earth: smooth and pale where feet fall, with small stones pressed flush and hair cracks.
    const v = spread(cloud(x, y, 121), 1.5) * 0.62 + grain(x, y, 122) * 0.2 + grain(x >> 1, y >> 1, 123) * 0.18;
    let c = TRODDEN(v);
    let h = 0.3 + v * 0.16;
    const p = cells(x, y, 20, 124, { jit: 1 });
    if (p.id > 0.8 && p.d1 < 0.16 + (p.id - 0.8) * 0.7) {
      c = lerp3(PEBBLES[Math.floor(p.id * 61) % PEBBLES.length], c, 0.25);
      h = 0.58;
    }
    const k = cells(x, y, 9, 127, { jit: 1 });
    if (k.edge < 0.34 && vn(x, y, 16, 128) > 0.55) {
      c = gain(c, 0.84);
      h = 0.2;
    }
    return [c, h];
  },
  [LAYER.ICE](x, y) {
    const v = spread(cloud(x, y, 131), 1.8);
    let c = ICES(v * 0.9 + grain(x >> 1, y >> 1, 132) * 0.1);
    let h = 0.55;
    // Long cracks, white where they catch the light, and frost feathering off them.
    const k = cells(x + (vn(x, y, 8, 133) - 0.5) * 5, y + (vn(x, y, 8, 134) - 0.5) * 5, 5, 135, { jit: 1 });
    if (k.edge < 0.42) {
      c = [234, 250, 255];
      h = 0.4;
    } else if (k.edge < 1.6 && grain(x, y, 136) > 0.62) c = lerp3(c, [222, 244, 255], 0.6);
    const f = cells(x, y, 9, 138, { jit: 1 });
    if (f.edge < 0.3 && vn(x, y, 32, 139) > 0.5) c = gain(c, 0.86);
    if (grain(x, y, 137) > 0.99) c = [255, 255, 255];
    return [c, h];
  },
  [LAYER.FROST](x, y) {
    const [c, h] = grassAt(x, y, 11);
    const m = cloud(x, y, 141) + (h - 0.6) * 0.35 + (grain(x, y, 142) - 0.5) * 0.16;
    if (m > 0.49) return [SNOWS(spread(m, 2.2)), h + 0.16];
    // Rime on the blades between the drifts.
    return [grain(x, y, 143) > 0.8 ? lerp3(c, [220, 234, 244], 0.55) : lerp3(c, [150, 178, 150], 0.22), h];
  },
  [LAYER.BASALT](x, y) {
    // The tops of basalt columns: fitted slabs a stride across, the odd one sunk.
    const k = cells(x, y, 9, 151, { jit: 0.7, stagger: true });
    if (k.edge < 0.5) return [[25, 25, 30], 0.14];
    let c = BASALTS(clamp(k.id * 0.5 + spread(vn(x, y, 8, 155)) * 0.3 + grain(x, y, 156) * 0.2, 0, 0.999));
    if (grain(x, y, 157) > 0.965) c = [84, 84, 96];
    return [c, 0.42 + k.id * 0.22 + ss(0.5, 2, k.edge) * 0.16];
  },
  [LAYER.ASH](x, y) {
    const v = spread(vn(x, y, 32, 161, 0.5) * 0.5 + cloud(x, y, 162) * 0.5, 1.7);
    let c = ASHES(v * 0.8 + grain(x, y, 163) * 0.2);
    let h = 0.3 + v * 0.22;
    const p = cells(x, y, 24, 165, { jit: 1 });
    if (p.id > 0.82 && p.d1 < 0.26) {
      c = BASALTS(p.id);
      h = 0.6;
    }
    if (grain(x, y, 164) > 0.985) c = [150, 146, 146];
    return [c, h];
  },
  [LAYER.CINDER](x, y) {
    // Crust with the fire showing in some of its cracks.
    const k = cells(x + (vn(x, y, 8, 184) - 0.5) * 4, y + (vn(x, y, 8, 185) - 0.5) * 4, 11, 181, { jit: 0.95 });
    const hot = vn(x, y, 16, 183);
    if (k.edge < 0.6) {
      if (hot > 0.56) return [k.edge < 0.3 ? [255, 146, 44] : [226, 78, 14], 0.1];
      return [[18, 18, 21], 0.1];
    }
    let c = BASALTS(clamp(k.id * 0.45 + spread(vn(x, y, 8, 186)) * 0.35 + grain(x, y, 187) * 0.2, 0, 0.999));
    if (k.edge < 1.5 && hot > 0.6) c = lerp3(c, [150, 52, 22], 0.38);
    return [c, 0.4 + ss(0.6, 2.6, k.edge) * 0.3];
  },
  [LAYER.LAVA](x, y) {
    // Bright melt with rafts of cooling crust on it.
    const wx = x + (vn(x, y, 16, 171) - 0.5) * 12;
    const wy = y + (vn(x, y, 16, 172) - 0.5) * 12;
    const k = cells(wx, wy, 9, 173, { jit: 1 });
    const v = clamp(1 - k.edge / 5 + (vn(x, y, 4, 174) - 0.5) * 0.3, 0, 1);
    let c = lerp3([190, 48, 8], [255, 150, 40], v);
    if (v > 0.86) c = [255, 212, 104];
    if (k.edge > 2.6 && k.id > 0.5) c = lerp3([70, 26, 18], [140, 40, 14], grain(x >> 1, y >> 1, 175));
    return [c, k.edge > 2.6 && k.id > 0.5 ? 0.5 : 0.2];
  },
  [LAYER.OBSIDIAN](x, y) {
    // Glass broken in broad facets with a violet edge.
    const k = cells(x, y, 10, 191, { jit: 1 });
    let c = gain([24, 24, 30], 0.8 + k.id * 0.6 + (k.ox + k.oy) * 0.3);
    if (k.edge < 0.5) c = [56, 54, 78];
    else if (Math.abs(k.ox - k.oy) < 0.05 && k.id > 0.6) c = [50, 48, 70];
    return [c, 0.45 + k.id * 0.2];
  },
  [LAYER.FLAGSTONE](x, y) {
    return slabs(x, y, 201, FLAGS, [150, 122, 82]);
  },
  [LAYER.PACKED](x, y) {
    // Snow under feet and sledge runners: grey and glazed, pocked with prints, the stones of the road showing through.
    const v = spread(cloud(x, y, 281), 1.6);
    let c = TRAMPLED(v * 0.8 + grain(x, y, 282) * 0.2);
    let h = 0.34 + v * 0.14;
    const p = cells(x, y, 17, 283, { jit: 1, ratio: 1.5 });
    if (p.id > 0.34 && p.d1 < 0.2) {
      // A print: dark in its hollow, a lit rim where the snow was pushed up.
      c = p.d1 < 0.14 ? gain(c, 0.8) : gain(c, 1.12);
      h += p.d1 < 0.14 ? -0.16 : 0.12;
    }
    const s = cells(x, y, 26, 287, { jit: 1 });
    if (s.id > 0.84 && s.d1 < 0.3) {
      c = lerp3(PEBBLES[Math.floor(s.id * 73) % PEBBLES.length], [120, 128, 142], 0.45);
      h = 0.6;
    }
    c = lerp3(c, [188, 212, 232], ss(0.62, 0.86, vn(x, y, 8, 289)) * 0.45);
    return [c, h];
  },
  [LAYER.CLIFF](x, y) {
    return cragAt(x, y, 211);
  },
  [LAYER.SANDSTONE](x, y) {
    return strataAt(x, y, 221, DUNES, { beds: 9, crack: [146, 112, 66], soft: true });
  },
  [LAYER.EARTH](x, y) {
    // A cut bank: earth in loose beds, stones and the ends of roots.
    const bed = vn(x + vn(x, y, 32, 232) * 10, y, 32, 231, 0.25);
    const v = spread(bed, 1.7) * 0.5 + grain(x >> 1, y >> 1, 233) * 0.28 + grain(x, y, 234) * 0.22;
    let c = EARTHS(v);
    let h = 0.35 + v * 0.2;
    const p = cells(x, y, 15, 235, { jit: 1, ratio: 0.8 });
    if (p.id > 0.68 && p.d1 < 0.24 + (p.id - 0.68) * 0.5) {
      c = PEBBLES[Math.floor(p.id * 83) % PEBBLES.length];
      h = 0.75 - p.d1 * 0.4;
    }
    // Roots hang down through it.
    const root = vn(x, y, 4, 238, 8);
    if (root > 0.86 && grain(x, y >> 2, 239) > 0.3) {
      c = [104, 74, 46];
      h = 0.62;
    }
    return [c, h];
  },
  [LAYER.COLUMNS](x, y) {
    // Basalt columns side by side, each its own shade, broken across at odd heights.
    const k = stripes(x, 16, 241);
    const cut = wrap(y + Math.floor(k.id * 61), 64) < 1 || wrap(y + Math.floor(k.id * 97), 32) === 0;
    let c = BASALTS(clamp(k.id * 0.55 + spread(vn(x, y, 8, 244, 4)) * 0.25 + grain(x, y, 245) * 0.2, 0, 0.999));
    // Each column is lit on its left face and turns away to the right.
    c = gain(c, k.at < 0.3 ? 1.22 : k.at > 0.72 ? 0.8 : 1);
    if (k.edge < 0.8) return [[22, 22, 27], 0.1];
    if (cut) return [gain(c, 0.66), 0.2];
    return [c, 0.62 - Math.abs(k.at - 0.5) * 0.3];
  },
  [LAYER.ICEWALL](x, y) {
    const v = spread(vn(x, y, 8, 251, 4) * 0.6 + vn(x, y, 16, 252) * 0.4, 1.8);
    let c = ICES(v * 0.9 + grain(x, y, 253) * 0.1);
    const k = cells(x, y, 9, 254, { jit: 1, ratio: 0.5 });
    if (k.edge < 0.4) c = [226, 246, 255];
    else if (k.id > 0.75) c = gain(c, 0.88);
    return [c, 0.4 + v * 0.3];
  },
  [LAYER.LITTER](x, y) {
    // Forest floor: dark mould with fallen leaves and needles lying on it, moss coming through.
    const v = spread(cloud(x, y, 261), 1.5) * 0.6 + grain(x, y, 262) * 0.4;
    let c = lerp3([74, 70, 38], [102, 98, 52], v);
    let h = 0.36 + v * 0.12;
    if (vn(x, y, 16, 268) > 0.6) c = lerp3(c, [82, 118, 52], 0.55);
    const k = cells(x, y, 30, 264, { jit: 1, ratio: 0.8 });
    if (k.id > 0.58 && k.d1 < 0.34) {
      const leaf = [[136, 100, 52], [150, 116, 60], [116, 84, 46], [132, 124, 62], [102, 116, 54], [142, 88, 48]];
      c = leaf[Math.floor(k.id * 211) % leaf.length];
      if (k.d1 < 0.12) c = gain(c, 1.14);
      h = 0.62;
    }
    if (grain(x, Math.floor(y / 4), 267) > 0.95) c = gain(c, 0.74);
    return [c, h];
  },
  [LAYER.MUD](x, y) {
    // The strip a stream keeps wet: silt with rounded stones and a green film.
    const v = spread(cloud(x, y, 271), 1.6);
    let c = lerp3([96, 80, 54], [132, 112, 76], v * 0.8 + grain(x, y, 272) * 0.2);
    let h = 0.24 + v * 0.14;
    if (vn(x, y, 16, 278) > 0.64) c = lerp3(c, [88, 112, 58], 0.45);
    const p = cells(x, y, 26, 273, { jit: 1 });
    if (p.id > 0.52 && p.d1 < 0.16 + (p.id - 0.52) * 0.5) {
      c = PEBBLES[Math.floor(p.id * 89) % PEBBLES.length];
      h = 0.66 - p.d1 * 0.6;
    }
    return [c, h];
  },
};

/** Uneven upright bands: which band, how far across it, and how near its side. */
function stripes(x, n, s) {
  const w = S / n;
  const line = (i) => (i + (hash2(wrap(i, n), 0, s) - 0.5) * 0.7) * w;
  let i = Math.floor((x + 0.5) / w);
  if (x + 0.5 < line(i)) i--;
  else if (x + 0.5 >= line(i + 1)) i++;
  const a = line(i);
  const b = line(i + 1);
  return { id: hash2(wrap(i, n), 1, s), at: (x + 0.5 - a) / (b - a), edge: x + 0.5 - a };
}

/** Bare rock: big worn plates, split by cracks, pitted and speckled. */
function rockAt(x, y, s, pal) {
  const wx = x + (vn(x, y, 16, s + 1) - 0.5) * 9;
  const wy = y + (vn(x, y, 16, s + 2) - 0.5) * 9;
  const k = cells(wx, wy, 7, s + 3, { jit: 1 });
  const j = cells(wx, wy, 17, s + 7, { jit: 1 });
  const v = clamp(k.id * 0.42 + spread(cloud(x, y, s + 11), 1.6) * 0.42 + grain(x, y, s + 14) * 0.16, 0, 0.999);
  let c = pal(v);
  let h = 0.46 + k.id * 0.16 + (cloud(x, y, s + 11) - 0.5) * 0.3;
  if (k.edge < 0.5) {
    c = gain(pal(0), 0.7);
    h = 0.12;
  } else if (j.edge < 0.3 && j.id > 0.45) {
    c = gain(c, 0.82);
    h -= 0.18;
  }
  if (grain(x, y, s + 15) > 0.965) c = gain(c, 0.84);
  return [c, h];
}

/** Rock in beds, for cliffs: ledges that run along the wall, joints that cross them. */
/**
 * A natural rock face. Coursed blocks with a dark joint round each one read as a built wall on anything taller than
 * a step, so the face is broken the way crags break: big leaning facets, each one flat and turned its own way to
 * the light, smaller breaks inside them, the beds of the rock running faintly through it all, a few deep clefts
 * that follow the facets for a way and close again, and pale dust on the ledges.
 */
function cragAt(x, y, s) {
  const wx = x + (vn(x, y, 16, s + 1) - 0.5) * 9 + (vn(x, y, 4, s + 2) - 0.5) * 2.2;
  const wy = y + (vn(x, y, 16, s + 3) - 0.5) * 9 + (vn(x, y, 4, s + 4) - 0.5) * 2.2;
  // Facets taller than they are wide, set out of line with each other.
  const big = cells(wx, wy, 6, s + 5, { jit: 1, ratio: 1.45, stagger: true });
  const small = cells(wx + big.id * 37, wy + big.id * 91, 16, s + 9, { jit: 1, ratio: 1.2 });
  // Each facet leans: lit where it turns up and to the left, dark where it falls away under its foot.
  const turn = big.id - 0.5;
  let v = 0.5 + turn * 0.62 - big.oy * (0.34 + turn * 0.3) - big.ox * 0.2;
  v += (small.id - 0.5) * 0.24 - small.oy * 0.12;
  // The beds of the rock, tilted a little, seen as a change of tone and not as a line.
  const bend = (vn(x, y, 32, s + 13) - 0.5) * 14;
  const bed = vn(0, y + bend, 8, s + 14, 1);
  v += (bed - 0.5) * 0.3 + (grain(x >> 1, y >> 1, s + 15) - 0.5) * 0.1 + (grain(x, y, s + 16) - 0.5) * 0.08;
  let c = ROCKS(clamp(v, 0, 0.999));
  let h = 0.55 + (v - 0.5) * 0.35;
  // Facets turned well away from the light are a cooler, deeper grey than the ramp reaches.
  if (v < 0.24) c = gain(c, 0.86 + v * 0.55);
  // Warm weather stain in broad drifts.
  c = lerp3(c, [138, 126, 110], ss(0.56, 0.86, vn(x, y, 32, s + 17)) * 0.34);
  // Clefts: only along some facet edges, and only for part of their run.
  const open = vn(x, y, 16, s + 18);
  if (big.edge < 0.9 && open > 0.5) {
    const deep = ss(0.5, 0.72, open);
    c = gain(c, 1 - 0.46 * deep);
    h -= 0.34 * deep;
  } else if (big.edge < 1.9 && big.oy < -0.1 && open < 0.5) {
    // The upper edge of a facet that stands proud catches the light.
    c = gain(c, 1.13);
    h += 0.12;
  } else if (small.edge < 0.4 && grain(x, y, s + 19) > 0.35) {
    c = gain(c, 0.9);
    h -= 0.06;
  }
  return [c, clamp(h, 0.08, 0.95)];
}

function strataAt(x, y, s, pal, { beds, crack, soft = false }) {
  const bend = (vn(x, y, 32, s + 1) - 0.5) * 12 + (vn(x, y, 8, s + 2) - 0.5) * 3;
  const step = S / beds;
  const yy = y + bend;
  const row = Math.floor(yy / step);
  const ly = yy / step - row;
  const r = hash2(wrap(row, beds), 0, s + 3);
  // Each bed is split into blocks of its own length.
  const blocks = 4 + Math.floor(r * 4);
  const bx = (x + r * S + (vn(x, y, 8, s + 4) - 0.5) * 5) / (S / blocks);
  const bi = Math.floor(bx);
  const lx = bx - bi;
  const id = hash2(wrap(bi, blocks), wrap(row, beds), s + 5);
  const ex = Math.min(lx, 1 - lx) * (S / blocks);
  const ey = Math.min(ly, 1 - ly) * step;
  let v = clamp(id * 0.4 + spread(cloud(x, y, s + 6), 1.6) * 0.34 + grain(x, y, s + 9) * 0.14 + (1 - ly) * 0.12, 0, 0.999);
  if (soft) v = clamp(r * 0.5 + spread(vn(x, y, 32, s + 6, 0.125), 1.5) * 0.36 + grain(x, y, s + 9) * 0.14, 0, 0.999);
  let c = pal(v);
  let h = 0.5 + id * 0.25;
  if (ey < (soft ? 0.7 : 1.1) && ly > 0.5) {
    c = crack;
    h = 0.12;
  } else if (!soft && ex < 0.7 && id > 0.2) {
    c = crack;
    h = 0.15;
  } else if (ly < 0.16) h += 0.12;
  const f = cells(x, y, 15, s + 12, { jit: 1 });
  if (!soft && f.edge < 0.28 && f.id > 0.6) {
    c = gain(c, 0.84);
    h -= 0.12;
  }
  return [c, h];
}

/** Shingle: rounded stones of mixed size, each lit on its own shoulder. */
function pebblesAt(x, y, s, n, pal, gap) {
  const k = cells(x, y, n, s, { jit: 0.95 });
  const big = cells(x, y, Math.round(n / 2.6), s + 5, { jit: 1 });
  if (big.id > 0.72 && big.d1 < 0.34) return [pal[Math.floor(big.id * 131) % pal.length], 0.92 - big.d1 * 0.9];
  if (k.edge < 0.32) return [gain(gap, 0.86 + grain(x, y, s + 9) * 0.3), 0.14];
  const c = pal[Math.floor(k.id * pal.length)];
  return [gain(c, 0.94 + grain(x, y, s + 8) * 0.12), 0.68 - k.d1 * 0.45];
}

/** Dressed stone in courses, broken joint. */
function courses(x, y, s, pal, bw, bh, joint) {
  const row = Math.floor(y / bh);
  const xx = x + (row % 2 ? bw / 2 : 0);
  const col = Math.floor(xx / bw);
  const lx = wrap(xx, bw);
  const ly = wrap(y, bh);
  const id = hash2(wrap(col, S / bw), row, s);
  if (lx === bw - 1 || ly === bh - 1) return [gain(rgb(joint), 0.9 + grain(x, y, s + 1) * 0.2), 0.12];
  let c = pal[Math.floor(id * pal.length)];
  c = gain(c, 0.93 + spread(vn(x, y, 4, s + 2)) * 0.12);
  if (grain(x, y, s + 3) > 0.95) c = gain(c, 0.86);
  // Worn corners.
  if ((lx === 0 || lx === bw - 2) && (ly === 0 || ly === bh - 2)) return [gain(c, 0.84), 0.3];
  return [c, 0.55 + id * 0.1];
}

/** Flagstones: slabs of three sizes fitted together in blocks two units square. */
function slabs(x, y, s, pal, joint) {
  const B = 32;
  const bx = Math.floor(x / B);
  const by = Math.floor(y / B);
  const lx = x - bx * B;
  const ly = y - by * B;
  const pick = Math.floor(hash2(bx, by, s) * 4);
  // Each plan is a list of slabs [x, y, w, h].
  const plan = SLAB_PLANS[pick];
  let n = 0;
  let r = plan[0];
  for (let i = 0; i < plan.length; i++) {
    const p = plan[i];
    if (lx >= p[0] && ly >= p[1] && lx < p[0] + p[2] && ly < p[1] + p[3]) {
      r = p;
      n = i;
      break;
    }
  }
  const ex = lx - r[0];
  const ey = ly - r[1];
  const id = hash2(bx * 9 + n, by, s + 1);
  if (ex === r[2] - 1 || ey === r[3] - 1) return [gain(joint, 0.88 + grain(x, y, s + 2) * 0.24), 0.14];
  let c = pal[Math.floor(id * pal.length)];
  c = gain(c, 0.95 + spread(cloud(x, y, s + 4), 1.5) * 0.09);
  if (grain(x, y, s + 5) > 0.97) c = gain(c, 0.88);
  // A few slabs are cracked through.
  if (id > 0.8 && Math.abs(ex - ey * 0.6 - 2 - (vn(x, y, 4, s + 6) - 0.5) * 4) < 0.6) return [gain(c, 0.78), 0.3];
  return [c, 0.55 + id * 0.08];
}
const SLAB_PLANS = [
  [[0, 0, 16, 16], [16, 0, 16, 10], [16, 10, 16, 12], [0, 16, 10, 16], [10, 16, 6, 16], [16, 22, 16, 10]],
  [[0, 0, 20, 12], [20, 0, 12, 20], [0, 12, 10, 20], [10, 12, 10, 8], [10, 20, 22, 12]],
  [[0, 0, 12, 20], [12, 0, 20, 10], [12, 10, 10, 10], [22, 10, 10, 22], [0, 20, 22, 12]],
  [[0, 0, 16, 10], [16, 0, 16, 16], [0, 10, 16, 12], [16, 16, 8, 16], [24, 16, 8, 16], [0, 22, 16, 10]],
];

/** How strongly each sheet's height is lit. */
const RELIEF = {
  [LAYER.GRASS]: 0.16,
  [LAYER.FROST]: 0.2,
  [LAYER.SNOW]: 0.55,
  [LAYER.SAND]: 0.5,
  [LAYER.LAVA]: 0,
  [LAYER.ICE]: 0.3,
  [LAYER.COBBLE]: 0.42,
  [LAYER.GRAVEL]: 0.5,
  [LAYER.OBSIDIAN]: 0.4,
};
const WALLS = new Set([LAYER.CLIFF, LAYER.EARTH, LAYER.SANDSTONE, LAYER.COLUMNS, LAYER.ICEWALL]);

/** Paint one sheet: RGBA bytes, alpha is height. Row 0 is the north edge (or the top, on a wall). */
export function paintSheet(layer) {
  const out = new Uint8Array(S * S * 4);
  const h = new Float32Array(S * S);
  const col = new Float32Array(S * S * 3);
  const paint = PAINT[layer];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const [c, hh] = paint(x, y);
      h[i] = clamp(hh, 0, 1);
      col[i * 3] = c[0];
      col[i * 3 + 1] = c[1];
      col[i * 3 + 2] = c[2];
    }
  }
  const k = RELIEF[layer] ?? 0.36;
  const wall = WALLS.has(layer);
  const at = (x, y) => h[wrap(y, S) * S + wrap(x, S)];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      // Lit from the upper left, and in steps, as the game's other pixel paint is.
      const slope = wall ? at(x, y + 1) - at(x, y - 1) : (at(x + 1, y + 1) - at(x - 1, y - 1) + at(x, y + 1) - at(x, y - 1)) * 0.6;
      const lit = 1 + Math.round(clamp(slope, -0.6, 0.6) * k * 12) / 12;
      out[i * 4] = clamp(Math.round(col[i * 3] * lit), 0, 255);
      out[i * 4 + 1] = clamp(Math.round(col[i * 3 + 1] * lit), 0, 255);
      out[i * 4 + 2] = clamp(Math.round(col[i * 3 + 2] * lit), 0, 255);
      out[i * 4 + 3] = Math.round(h[i] * 255);
    }
  }
  return out;
}

let shared = null;
/** The sheets as one array texture, made once. */
export function groundSheets() {
  if (shared) return shared;
  const data = new Uint8Array(S * S * 4 * LAYERS);
  for (let l = 0; l < LAYERS; l++) data.set(paintSheet(l), l * S * S * 4);
  const tex = new THREE.DataArrayTexture(data, S, S, LAYERS);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  shared = tex;
  return tex;
}
