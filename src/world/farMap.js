import { CONTINENTS } from './continents.js';
import { GID_COLS, GID_ORIGIN, GID_ROWS, GID_TILE } from '../data/gidra.js';
import { REGION } from '../data/falenstineCountry.js';
import { TILES, originOf } from './tiles.js';

/**
 * A hunter's game holds only the continent they are on, and the world map shows both. What the map needs of the other
 * one is kept here as a picture, cut from the finished map with both continents made. After changing how a continent
 * looks from above, take the pictures again: `node scripts/far-map.mjs`. Gidra has no country made at load, so the map
 * always shows it from its picture, which is drawn from its plan (`node scripts/gidra-map.mjs`).
 */

/** Each picture's place on the map, in world units; its picture is one pixel a unit. */
export const FAR_MAPS = {
  noreldin: { x: -576, z: -720, w: 1728, h: 1440, url: new URL('../assets/far-noreldin.webp', import.meta.url).href },
  gidra: { x: GID_ORIGIN.x, z: GID_ORIGIN.z, w: GID_COLS * GID_TILE, h: GID_ROWS * GID_TILE, url: new URL('../assets/far-gidra.webp', import.meta.url).href },
  casindora: { x: 1920, z: -96, w: 768, h: 768, url: new URL('../assets/far-falenstine.webp', import.meta.url).href },
};

const pictures = new Map();

/** The picture of a continent, fetched once. */
export function farPicture(id) {
  if (!pictures.has(id)) {
    const pic = new Image();
    pic.src = FAR_MAPS[id].url;
    const got = pic.decode().then(() => pic);
    // A failed fetch is tried again the next time the map is painted.
    got.catch(() => pictures.delete(id));
    pictures.set(id, got);
  }
  return pictures.get(id);
}

/** The lands on a continent's picture: [tile id, x, z] of each one's corner. */
export function farTiles(id) {
  if (id === 'noreldin') return TILES.filter((t) => t.built).map((t) => [t.id, originOf(t).x, originOf(t).z]);
  if (id === 'gidra') {
    return CONTINENTS.find((c) => c.id === 'gidra').tiles.map((t) => [t.id, GID_ORIGIN.x + t.tx * GID_TILE, GID_ORIGIN.z + t.tz * GID_TILE]);
  }
  const cas = CONTINENTS.find((c) => c.id === 'casindora');
  const out = [];
  for (let row = 0; row < REGION.rows; row++)
    for (let col = 0; col < REGION.cols; col++) {
      const t = cas.at(REGION.cx0 + col, REGION.cz0 + row);
      out.push([t.id, originOf({ tx: t.gx, tz: t.gz }).x, originOf({ tx: t.gx, tz: t.gz }).z]);
    }
  return out;
}
