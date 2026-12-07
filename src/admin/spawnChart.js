/**
 * Overhead land for the spawn map: Noreldin, Casindora, and the three dens south of the sea.
 * North is low world z, matching the game map. One pixel is TILE_SIZE / CHART_TILE_PX world units.
 */
import { TILES, originOf, TILE_SIZE, sampleBlended } from '../world/tiles.js';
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
        const color = wet === 2 ? [255, 110, 30]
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
