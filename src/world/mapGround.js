import { hash2 } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { CAS_ORIGIN, CAS_TILE as T, CAS_COLS, CAS_ROWS } from '../data/casindora.js';
import { GID_COLS, GID_ORIGIN, GID_ROWS } from '../data/gidra.js';
import { genCasTile } from './casindoraTerrain.js';
import { SEAM_Z } from './continents.js';
import { genGidTile } from './gidraTerrain.js';

/**
 * The world map's close view of Casindora or Gidra ground that has not been built around a hunter yet. Each cell is the
 * same 16 x 16 ground texture the 3D world lays on it, tinted by the same colour, with the same water over it, so
 * the roads, rivers, lakes, lava, plazas and fields read exactly as they will underfoot. (Built ground is
 * photographed instead, buildings and trees included: see mapPhoto.js.)
 */

const TEX = 16;
const ATLAS_TILES = 16;
/** Brings the flat texture in line with the lit, tone-mapped photo of the same ground at noon. */
const GAIN = 0.96;

/** Tile data made for the map, kept for reuse: a tile is about half a megabyte. */
const tileData = new Map();
const TILE_KEEP = 24;

/** The two continents built round the hunter: each one's grid in the world, how its tiles are keyed and how they are made. */
const GRIDS = {
  casindora: { land: 'casindora', prefix: '', origin: CAS_ORIGIN, cols: CAS_COLS, rows: CAS_ROWS, make: genCasTile },
  gidra: { land: 'gidra', prefix: 'g', origin: GID_ORIGIN, cols: GID_COLS, rows: GID_ROWS, make: genGidTile },
};
/** The grid a place on the map belongs to. */
const gridAt = (wz) => (wz < SEAM_Z ? GRIDS.gidra : GRIDS.casindora);

/** The Casindora and Gidra tiles a world square touches, as { cx, cz, key, land, x0, z0 }. */
export function casTilesIn(x0, z0, size) {
  const out = [];
  for (const { land, prefix, origin, cols, rows } of Object.values(GRIDS)) {
    const a = Math.floor((x0 - origin.x) / T);
    const b = Math.floor((x0 + size - 1e-6 - origin.x) / T);
    const c = Math.floor((z0 - origin.z) / T);
    const d = Math.floor((z0 + size - 1e-6 - origin.z) / T);
    for (let cz = Math.max(0, c); cz <= Math.min(rows - 1, d); cz++)
      for (let cx = Math.max(0, a); cx <= Math.min(cols - 1, b); cx++) out.push({ cx, cz, key: prefix + cx + ',' + cz, land, x0: origin.x + cx * T, z0: origin.z + cz * T });
  }
  return out;
}

/** Ground data for a tile: the built tile's own when it is in the world, else made here a few rows at a time. */
export function* casTileData(world, cx, cz, land = 'casindora') {
  const grid = GRIDS[land];
  const key = grid.prefix + cx + ',' + cz;
  const built = world[land]?.tiles?.get(key)?.land?.data;
  if (built) return built;
  const have = tileData.get(key);
  if (have) {
    tileData.delete(key);
    tileData.set(key, have);
    return have;
  }
  const gen = grid.make(cx, cz, 6);
  let r = gen.next();
  while (!r.done) {
    yield;
    r = gen.next();
  }
  tileData.set(key, r.value);
  while (tileData.size > TILE_KEEP) tileData.delete(tileData.keys().next().value);
  return r.value;
}

let atlasPx = null;
function atlasPixels(world) {
  if (atlasPx) return atlasPx;
  const c = world.atlas?.canvas;
  if (!c) return null;
  atlasPx = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  return atlasPx;
}

const WATER_SHALLOW = [80, 145, 195];
const WATER_DEEP = [21, 69, 112];
const LAVA_GLOW = [255, 120, 40];

/**
 * Paint the square [x0, x0 + size) x [z0, z0 + size) of Casindora or Gidra into `out`. A generator: it yields while tile data
 * is being made so the caller can spread the work over frames, and returns true when the picture is done.
 * With `keep(wx, wz)`, the picture already in `out` (a photo) stays wherever keep says so, and outside Casindora's
 * tiles; only the rest is painted.
 */
export function* paintCasGround(world, x0, z0, size, out, keep = null) {
  const tiles = casTilesIn(x0, z0, size);
  const datas = new Map();
  for (const t of tiles) {
    // Open sea far off the coast has no tile: it is painted as deep water below.
    if (world[t.land]?.byKey && !world[t.land].byKey.has(t.key)) continue;
    const it = casTileData(world, t.cx, t.cz, t.land);
    let r = it.next();
    while (!r.done) {
      yield;
      r = it.next();
    }
    datas.set(t.key, r.value);
  }
  const atlas = atlasPixels(world);
  if (!atlas) return false;
  const S = out.width | 0;
  const ctx = out.getContext('2d');
  const img = keep ? ctx.getImageData(0, 0, S, S) : ctx.createImageData(S, S);
  const px = img.data;
  const ppu = S / size;
  const AW = TEX * ATLAS_TILES;
  for (let y = 0; y < S; y++) {
    const wz = z0 + (y + 0.5) / ppu;
    const { prefix, origin, cols, rows } = gridAt(wz);
    const vz = wz - origin.z;
    const tz = Math.floor(vz / T);
    const lz = Math.floor(vz - tz * T);
    const fz = vz - Math.floor(vz);
    for (let x = 0; x < S; x++) {
      const o = (y * S + x) * 4;
      const wx = x0 + (x + 0.5) / ppu;
      const vx = wx - origin.x;
      const tx = Math.floor(vx / T);
      if (keep && (tx < 0 || tz < 0 || tx >= cols || tz >= rows || keep(wx, wz))) continue;
      const data = datas.get(prefix + tx + ',' + tz);
      if (!data) {
        // Open sea beyond the continent's tiles.
        px[o] = WATER_DEEP[0];
        px[o + 1] = WATER_DEEP[1];
        px[o + 2] = WATER_DEEP[2];
        px[o + 3] = 255;
        continue;
      }
      const lx = Math.floor(vx - tx * T);
      const fx = vx - Math.floor(vx);
      const i = lz * T + lx;
      const tile = data.top[i];
      const h = data.H[i];
      // The texel, turned as the terrain mesh turns each cell (grass and furrowed or bricked tiles are not).
      let u = Math.min(TEX - 1, Math.floor(fx * TEX));
      let v = Math.min(TEX - 1, Math.floor(fz * TEX));
      const grassy = tile === TILE.GRASS || tile === TILE.FLOWER_GRASS;
      const grained = tile === TILE.FARMLAND || tile === TILE.BRICK;
      const rot = grassy || grained ? 0 : Math.floor(hash2(lx, lz, 13) * 4);
      for (let k = 0; k < rot; k++) {
        const t = u;
        u = v;
        v = TEX - 1 - t;
      }
      const ax = (tile % ATLAS_TILES) * TEX + u;
      const ay = Math.floor(tile / ATLAS_TILES) * TEX + v;
      const ai = (ay * AW + ax) * 4;
      // Light: a little brighter facing the noon sun's side, darker on the shaded side of a rise.
      const hw = lx > 0 ? data.H[i - 1] : h;
      const hn = lz > 0 ? data.H[i - T] : h;
      const slopeLight = Math.max(0.72, Math.min(1.18, 1 + (h - hw) * 0.05 + (h - hn) * 0.07));
      const k = GAIN * slopeLight;
      let r = atlas[ai] * data.tint[i * 3] * k;
      let g = atlas[ai + 1] * data.tint[i * 3 + 1] * k;
      let b = atlas[ai + 2] * data.tint[i * 3 + 2] * k;
      if (tile === TILE.LAVA) {
        r = r * 0.5 + LAVA_GLOW[0] * 0.5;
        g = g * 0.5 + LAVA_GLOW[1] * 0.5;
        b = b * 0.5 + LAVA_GLOW[2] * 0.5;
      }
      const level = data.water?.[i] ?? -99;
      if (level > h + 0.02) {
        const depth = level - h;
        const d = Math.min(1, depth / 2.4);
        const wr = WATER_SHALLOW[0] + (WATER_DEEP[0] - WATER_SHALLOW[0]) * d;
        const wg = WATER_SHALLOW[1] + (WATER_DEEP[1] - WATER_SHALLOW[1]) * d;
        const wb = WATER_SHALLOW[2] + (WATER_DEEP[2] - WATER_SHALLOW[2]) * d;
        const a = 0.55 + d * 0.4;
        r = r * (1 - a) + wr * a;
        g = g * (1 - a) + wg * a;
        b = b * (1 - a) + wb * a;
      }
      px[o] = r > 255 ? 255 : r;
      px[o + 1] = g > 255 ? 255 : g;
      px[o + 2] = b > 255 ? 255 : b;
      px[o + 3] = 255;
    }
    if (y % 64 === 63) yield;
  }
  ctx.putImageData(img, 0, 0);
  return true;
}
