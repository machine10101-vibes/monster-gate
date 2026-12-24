/**
 * Overhead land for the spawn map: Noreldin, Casindora, and the three dens south of the sea.
 * North is low world z, matching the game map. One pixel is TILE_SIZE / CHART_TILE_PX world units.
 */
import { STARTER, TILES, originOf, TILE_SIZE, sampleBlended } from '../world/tiles.js';
import { continentById } from '../world/continents.js';
import { CAS_ORIGIN } from '../data/casindora.js';
import { CAS_DENS, planDen } from '../data/casindoraDens.js';

export const CHART_TILE_PX = 32;
const SEA = [29, 78, 134];

export function chartWorldBounds() {
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  const add = (x, z, w, d) => {
    minX = Math.min(minX, x);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x + w);
    maxZ = Math.max(maxZ, z + d);
  };
  for (const tile of TILES) {
    const o = originOf(tile);
    add(o.x, o.z, TILE_SIZE, TILE_SIZE);
  }
  const cas = continentById('casindora');
  add(CAS_ORIGIN.x, CAS_ORIGIN.z, cas.cols * TILE_SIZE, cas.rows * TILE_SIZE);
  for (const den of Object.values(CAS_DENS)) add(den.ox, den.oz, den.w, den.d);
  return { minX, minZ, maxX, maxZ };
}

export function chartPixel(chart, x, z) {
  return {
    x: Math.floor((x - chart.minX) / chart.scale),
    y: Math.floor((z - chart.minZ) / chart.scale),
  };
}

function paintTilePixels(tile, size) {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = sampleBlended(tile, (x + 0.5) / size, (y + 0.5) / size);
      const i = (y * size + x) * 4;
      data[i] = Math.max(0, Math.min(255, c.r * 255));
      data[i + 1] = Math.max(0, Math.min(255, c.g * 255));
      data[i + 2] = Math.max(0, Math.min(255, c.b * 255));
      data[i + 3] = 255;
    }
  }
  return data;
}

export function createSpawnChartBuffer(tilePx = CHART_TILE_PX) {
  const bounds = chartWorldBounds();
  const scale = TILE_SIZE / tilePx;
  const width = Math.ceil((bounds.maxX - bounds.minX) / scale);
  const height = Math.ceil((bounds.maxZ - bounds.minZ) / scale);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    data[o] = SEA[0];
    data[o + 1] = SEA[1];
    data[o + 2] = SEA[2];
    data[o + 3] = 255;
  }
  return { ...bounds, scale, width, height, tilePx, data, canvas: null };
}

export function blitChartTile(chart, tile, wx, wz) {
  const size = chart.tilePx;
  const pixels = paintTilePixels(tile, size);
  const x0 = Math.round((wx - chart.minX) / chart.scale);
  const y0 = Math.round((wz - chart.minZ) / chart.scale);
  for (let y = 0; y < size; y++) {
    const dy = y0 + y;
    if (dy < 0 || dy >= chart.height) continue;
    for (let x = 0; x < size; x++) {
      const dx = x0 + x;
      if (dx < 0 || dx >= chart.width) continue;
      const si = (y * size + x) * 4;
      const di = (dy * chart.width + dx) * 4;
      chart.data[di] = pixels[si];
      chart.data[di + 1] = pixels[si + 1];
      chart.data[di + 2] = pixels[si + 2];
      chart.data[di + 3] = 255;
    }
  }
}

function stamp(chart, x, z, color) {
  const p = chartPixel(chart, x, z);
  if (p.x < 0 || p.y < 0 || p.x >= chart.width || p.y >= chart.height) return;
  const i = (p.y * chart.width + p.x) * 4;
  chart.data[i] = color[0];
  chart.data[i + 1] = color[1];
  chart.data[i + 2] = color[2];
  chart.data[i + 3] = 255;
}

/** What fills the holes in a den's floor, where it is not lava. */
const HOLES = { stars: [24, 30, 84], blood: [132, 14, 30] };
/** Open floor of each den, so the instance posts sit on a cave instead of empty sea. */
export function paintChartDens(chart) {
  const step = Math.max(1, Math.round(chart.scale));
  for (const den of Object.values(CAS_DENS)) {
    const plan = planDen(den);
    for (let z = 0; z < den.d; z += step) {
      for (let x = 0; x < den.w; x += step) {
        const i = z * den.w + x;
        if (!plan.open[i]) continue;
        const wet = plan.wet[i];
        const color = wet === 2 ? HOLES[den.fluid] ?? [255, 110, 30]
          : wet === 1 || wet === 4 ? [58, 142, 196]
            : wet === 3 ? [70, 110, 90]
              : [138, 124, 98];
        stamp(chart, den.ox + x + 0.5, den.oz + z + 0.5, color);
      }
    }
  }
}

export function chartLabels() {
  const labels = [
    { name: 'Noreldin', x: ((0 - 4) * TILE_SIZE + (10 - 4) * TILE_SIZE) / 2, z: 0 },
    { name: 'Casindora', x: CAS_ORIGIN.x + 10 * TILE_SIZE, z: CAS_ORIGIN.z + 5 * TILE_SIZE },
  ];
  for (const den of Object.values(CAS_DENS)) {
    labels.push({ name: den.name, x: den.ox + den.w / 2, z: den.oz + den.d / 2 });
  }
  return labels;
}

export function chartTiles() {
  const tiles = [];
  for (const tile of TILES) {
    const o = originOf(tile);
    tiles.push({ tile, x: o.x, z: o.z, name: tile.name, continent: 'noreldin' });
  }
  const cas = continentById('casindora');
  for (const tile of cas.tiles) {
    tiles.push({
      tile,
      x: CAS_ORIGIN.x + tile.tx * TILE_SIZE,
      z: CAS_ORIGIN.z + tile.tz * TILE_SIZE,
      name: tile.name,
      continent: 'casindora',
    });
  }
  return tiles;
}

export function syncChartCanvas(chart) {
  if (typeof document === 'undefined') return null;
  if (!chart.canvas) {
    chart.canvas = document.createElement('canvas');
    chart.canvas.width = chart.width;
    chart.canvas.height = chart.height;
  }
  const img = new ImageData(chart.data, chart.width, chart.height);
  chart.canvas.getContext('2d').putImageData(img, 0, 0);
  return chart.canvas;
}

let cached = null;
let building = null;

/** Paint the land once and reuse it. `onUpdate` fires as tiles arrive so the map fills in. */
export function loadSpawnChart(onUpdate) {
  if (cached) {
    onUpdate?.(cached);
    return Promise.resolve(cached);
  }
  if (!building) {
    building = (async () => {
      const chart = createSpawnChartBuffer();
      const tiles = chartTiles();
      for (let i = 0; i < tiles.length; i++) {
        blitChartTile(chart, tiles[i].tile, tiles[i].x, tiles[i].z);
        if (i % 16 === 15) {
          syncChartCanvas(chart);
          onUpdate?.(chart);
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }
      paintChartDens(chart);
      syncChartCanvas(chart);
      cached = chart;
      onUpdate?.(chart);
      return chart;
    })();
  } else if (onUpdate) {
    building.then((chart) => onUpdate?.(chart));
  }
  return building;
}

const byte = (n) => Math.max(0, Math.min(255, n));
const DENS = Object.values(CAS_DENS);

function denAt(x, z) {
  for (const den of DENS) {
    if (x >= den.ox && z >= den.oz && x < den.ox + den.w && z < den.oz + den.d) return den;
  }
  return null;
}

function denRgb(den, x, z) {
  const plan = planDen(den);
  const lx = Math.floor(x - den.ox);
  const lz = Math.floor(z - den.oz);
  const i = lz * den.w + lx;
  if (!plan.open[i]) return [36, 32, 28];
  const wet = plan.wet[i];
  if (wet === 2) return [255, 110, 30];
  if (wet === 1 || wet === 4) return [58, 142, 196];
  if (wet === 3) return [70, 110, 90];
  return [138, 124, 98];
}

/** The continent tile under a world point, or null out in the open sea between them. */
export function chartTileAt(x, z) {
  const tx = Math.floor(x / TILE_SIZE) + STARTER.tx;
  const tz = Math.floor(z / TILE_SIZE) + STARTER.tz;
  if (x < CAS_ORIGIN.x && tx >= 0 && tz >= 0 && tx < 10 && tz < 10) {
    const tile = TILES[tz * 10 + tx];
    const o = originOf(tile);
    if (x >= o.x && z >= o.z && x < o.x + TILE_SIZE && z < o.z + TILE_SIZE) {
      return { tile, u: (x - o.x) / TILE_SIZE, v: (z - o.z) / TILE_SIZE };
    }
  }
  const cx = Math.floor((x - CAS_ORIGIN.x) / TILE_SIZE);
  const cz = Math.floor((z - CAS_ORIGIN.z) / TILE_SIZE);
  const tile = continentById('casindora').at(cx, cz);
  if (!tile) return null;
  const ox = CAS_ORIGIN.x + cx * TILE_SIZE;
  const oz = CAS_ORIGIN.z + cz * TILE_SIZE;
  return { tile, u: (x - ox) / TILE_SIZE, v: (z - oz) / TILE_SIZE, casKey: `${cx},${cz}`, ox, oz };
}

/** Real Casindora cells are worth building only once the view is this many world units across, or tighter. */
export const CAS_DETAIL_MAX = 420;

export function casTilesCovering(minX, minZ, worldW, worldH) {
  const tiles = [];
  const x1 = minX + worldW;
  const z1 = minZ + worldH;
  const cx0 = Math.floor((minX - CAS_ORIGIN.x) / TILE_SIZE);
  const cx1 = Math.floor((x1 - 1e-6 - CAS_ORIGIN.x) / TILE_SIZE);
  const cz0 = Math.floor((minZ - CAS_ORIGIN.z) / TILE_SIZE);
  const cz1 = Math.floor((z1 - 1e-6 - CAS_ORIGIN.z) / TILE_SIZE);
  const cas = continentById('casindora');
  const midX = minX + worldW / 2;
  const midZ = minZ + worldH / 2;
  for (let cz = cz0; cz <= cz1; cz++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      if (!cas.at(cx, cz)) continue;
      const x = CAS_ORIGIN.x + cx * TILE_SIZE;
      const z = CAS_ORIGIN.z + cz * TILE_SIZE;
      tiles.push({
        cx, cz, x, z, key: `${cx},${cz}`,
        d: Math.hypot(x + TILE_SIZE / 2 - midX, z + TILE_SIZE / 2 - midZ),
      });
    }
  }
  tiles.sort((a, b) => a.d - b.d);
  return tiles.slice(0, 4);
}

const casCache = new Map();

/** Ground data for the Casindora tiles in view. Cached. A wide view skips this and keeps the continent picture. */
export async function loadCasGround(minX, minZ, worldW, worldH) {
  if (worldW > CAS_DETAIL_MAX) return new Map();
  const need = casTilesCovering(minX, minZ, worldW, worldH);
  if (!need.length) return new Map();
  const { generateCasTile } = await import('../world/casindoraTerrain.js');
  const out = new Map();
  for (const t of need) {
    let pending = casCache.get(t.key);
    if (!pending) {
      pending = Promise.resolve().then(() => generateCasTile(t.cx, t.cz));
      casCache.set(t.key, pending);
    }
    out.set(t.key, { x: t.x, z: t.z, data: await pending });
  }
  return out;
}

function casRgb(pack, x, z) {
  const lx = Math.floor(x - pack.x);
  const lz = Math.floor(z - pack.z);
  if (lx < 0 || lz < 0 || lx >= TILE_SIZE || lz >= TILE_SIZE) return null;
  const data = pack.data;
  const i = lz * TILE_SIZE + lx;
  const h = data.H[i];
  const hw = lx > 0 ? data.H[i - 1] : h;
  const hn = lz > 0 ? data.H[i - TILE_SIZE] : h;
  const light = Math.max(0.72, Math.min(1.18, 1 + (h - hw) * 0.08 + (h - hn) * 0.1));
  let r = data.tint[i * 3] * 255 * light;
  let g = data.tint[i * 3 + 1] * 255 * light;
  let b = data.tint[i * 3 + 2] * 255 * light;
  const level = data.water[i];
  if (level > h + 0.02) {
    const depth = Math.min(1, (level - h) / 2.4);
    const a = 0.55 + depth * 0.4;
    r = r * (1 - a) + (80 + (21 - 80) * depth) * a;
    g = g * (1 - a) + (145 + (69 - 145) * depth) * a;
    b = b * (1 - a) + (195 + (112 - 195) * depth) * a;
  }
  if (data.top[i] === 58) {
    r = r * 0.45 + 255 * 0.55;
    g = g * 0.45 + 110 * 0.55;
    b = b * 0.45 + 30 * 0.55;
  }
  return [byte(r), byte(g), byte(b)];
}

/**
 * A closer picture of one view. Casindora uses the real ground cells (roads, rivers, lava). Dens use their floor
 * plan. Everywhere else is the same land colour, sampled per pixel instead of the coarse continent chart.
 */
export function paintSpawnDetail({ width, height, minX, minZ, worldW, worldH, casTiles }) {
  const data = new Uint8ClampedArray(width * height * 4);
  const cas = casTiles || new Map();
  for (let y = 0; y < height; y++) {
    const wz = minZ + ((y + 0.5) / height) * worldH;
    for (let x = 0; x < width; x++) {
      const wx = minX + ((x + 0.5) / width) * worldW;
      const o = (y * width + x) * 4;
      const den = denAt(wx, wz);
      let rgb = SEA;
      if (den) rgb = denRgb(den, wx, wz);
      else {
        const hit = chartTileAt(wx, wz);
        if (hit?.casKey && cas.has(hit.casKey)) rgb = casRgb(cas.get(hit.casKey), wx, wz) || SEA;
        else if (hit) {
          const c = sampleBlended(hit.tile, Math.min(0.999, Math.max(0, hit.u)), Math.min(0.999, Math.max(0, hit.v)));
          rgb = [c.r * 255, c.g * 255, c.b * 255];
        }
      }
      data[o] = byte(rgb[0]);
      data[o + 1] = byte(rgb[1]);
      data[o + 2] = byte(rgb[2]);
      data[o + 3] = 255;
    }
  }
  return data;
}
