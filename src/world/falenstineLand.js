import { TILE } from '../engine/materials.js';
import { W as TW, ZONE } from './terrain.js';
import { noise, vnoise } from './volcanoDen.js';
import { CELL, FALENSTINE as V, planFalenstine } from '../data/falenstine.js';
import { CONTINENTS } from './continents.js';

/**
 * Falenstine's terrain, as ordinary overworld lands. The city is 288 by 288 cells: Casindora's tiles (7, 7),
 * (8, 7), (7, 8) and (8, 8). The plan (src/data/falenstine.js) decides what each cell is; this turns it into
 * height, texture and tint, then cuts it into four 144 by 144 lands for the world to mesh and stream.
 */

const SIZE = V.w;

/** The whole city's terrain arrays, 288 by 288. */
export function falenstineTerrain() {
  const plan = planFalenstine();
  const { cls } = plan;
  const N = SIZE * SIZE;
  const H = new Float32Array(N);
  const zone = new Uint8Array(N);
  const top = new Uint8Array(N);
  const tint = new Float32Array(N * 3);
  const pathMask = new Float32Array(N);
  const C = V.city;
  for (let z = 0; z < SIZE; z++) {
    for (let x = 0; x < SIZE; x++) {
      const i = z * SIZE + x;
      const c = cls[i];
      const n = noise(x, z, 6);
      const p = vnoise(x * 0.2, z * 0.2, 31);
      let h = V.ground + n * 0.04;
      let tile = TILE.GRASS;
      let r = 1;
      let g = 1;
      let b = 1;
      let zn = ZONE.TOWN;
      if (c === CELL.WATER) {
        h = -2.4 + n * 0.1;
        tile = TILE.SAND;
        zn = ZONE.WATER;
        r = 0.7;
        g = 0.8;
        b = 0.9;
      } else if (c === CELL.VOID) {
        zn = ZONE.FIELD;
        if (z >= C.z1 && z < V.seaZ) {
          // The beach south of the wall slopes down into the sea.
          const t = (z - C.z1) / (V.seaZ - C.z1);
          h = V.ground - 0.2 - t * 2.6 + n * 0.1;
          tile = TILE.SAND;
        } else {
          // Hills and shore outside the walls.
          h = V.ground + 0.4 + p * 1.1 + Math.max(0, (C.z0 - z) * 0.05);
          tile = p > 0.6 ? TILE.MOSS_STONE : TILE.GRASS;
          g = 0.95 + p * 0.1;
        }
        // The city is an island until Casindora's other tiles are built: its outer edge slopes into the sea.
        const edge = Math.min(x, SIZE - 1 - x, z);
        if (edge < 16) {
          const t = 1 - edge / 16;
          h -= t * t * 5.2;
          if (h < 0.5) tile = TILE.SAND;
        }
      } else if (c === CELL.WALL || c === CELL.BUILDING) {
        tile = TILE.COBBLE;
        r = 0.9;
        g = 0.9;
        b = 0.92;
      } else if (c === CELL.ROAD || c === CELL.PROP) {
        tile = (x + z) % 7 === 0 ? TILE.FLAGSTONE : TILE.COBBLE;
        r = 0.92 + n * 0.12;
        g = 0.9 + n * 0.1;
        b = 0.86 + n * 0.1;
        pathMask[i] = 1;
      } else if (c === CELL.QUAY) {
        h = V.quay;
        tile = TILE.FLAGSTONE;
        r = 0.9 + n * 0.12;
        g = 0.9 + n * 0.1;
        b = 0.9;
      } else if (c === CELL.LAWN) {
        tile = p > 0.62 ? TILE.FLOWER_GRASS : TILE.GRASS;
        r = 0.9;
        g = 1.04;
        b = 0.86;
        zn = ZONE.FIELD;
      } else if (c === CELL.GROUND) {
        tile = p > 0.55 ? TILE.GRASS : TILE.PATH;
        r = 0.95;
        g = 0.98;
        b = 0.88;
      }
      H[i] = h;
      zone[i] = zn;
      top[i] = tile;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  return { H, zone, top, tint, pathMask, plan };
}

/** The four lands, ready for the world's land list. */
export function generateFalenstineLands() {
  const all = falenstineTerrain();
  const casindora = CONTINENTS.find((c) => c.id === 'casindora');
  const lands = [];
  for (const [cx, cz] of [[7, 7], [8, 7], [7, 8], [8, 8]]) {
    const tile = casindora.at(cx, cz);
    const bx = (cx - 7) * TW;
    const bz = (cz - 7) * TW;
    const n = TW * TW;
    const data = {
      H: new Float32Array(n),
      zone: new Uint8Array(n),
      top: new Uint8Array(n),
      tint: new Float32Array(n * 3),
      pathMask: new Float32Array(n),
      slope: new Float32Array(n),
      forest: new Float32Array(n),
      rampFlag: new Uint8Array(n),
      mineRel: new Uint8Array(n),
    };
    for (let z = 0; z < TW; z++) {
      for (let x = 0; x < TW; x++) {
        const s = (bz + z) * SIZE + bx + x;
        const d = z * TW + x;
        data.H[d] = all.H[s];
        data.zone[d] = all.zone[s];
        data.top[d] = all.top[s];
        data.pathMask[d] = all.pathMask[s];
        data.tint[d * 3] = all.tint[s * 3];
        data.tint[d * 3 + 1] = all.tint[s * 3 + 1];
        data.tint[d * 3 + 2] = all.tint[s * 3 + 2];
      }
    }
    lands.push({
      role: 'ring',
      kind: 'falenstine',
      x0: (tile.gx - 4) * TW,
      z0: (tile.gz - 5) * TW,
      data,
      tileId: tile.id,
      banner: ['The Royal City', 'Falenstine'],
      shade: 0,
      rim: {},
      arctic: false,
      volcanic: false,
      jungle: false,
      desert: false,
      silverrun: false,
      emberAt: () => 0,
      chillAt: () => 0,
      detailBiome: null,
    });
  }
  return lands;
}
