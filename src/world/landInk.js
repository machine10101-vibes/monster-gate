import { TILE } from '../engine/materials.js';
import { SHEET_MEAN, topLayer } from '../engine/groundSheet.js';
import { clamp, smoothstep } from '../engine/voxel.js';
import { GID_CODES, GID_SEA_LEVEL } from '../data/gidra.js';

/**
 * Gidra on the world map. Its countries are told apart by the colour of their ground and not by what kind of ground it
 * is (pink grass and green are both grass), so the map draws each cell in the colour it has underfoot, with the woods'
 * own colour over it where they stand, the water by its depth and a little light from the north-west.
 *
 * The same ink draws the stored picture (scripts/gidra-map.mjs) and each tile as it is built.
 */

/** What the woods of each country look like from above, and how much of the ground they hide. */
const CANOPY = {
  A: [70, 112, 74, 0.5], B: [232, 142, 172, 0.6], N: [196, 84, 30, 0.55], X: [150, 128, 216, 0.5], Z: [44, 116, 74, 0.5], U: [104, 70, 156, 0.55],
  Y: [138, 138, 52, 0.45], H: [108, 92, 66, 0.4], C: [84, 156, 92, 0.5],
};
const SEA = { near: [80, 145, 195], deep: [21, 69, 112] };
const RIVER = [72, 134, 186];
const SPRING = [96, 196, 212];

const toByte = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

/** Every cell of a tile's land data in map ink: RGBA, n by n. Open sea is left clear, for the ocean the map already has. */
export function inkLand(data, n = 144) {
  const out = new Uint8ClampedArray(n * n * 4);
  const tint = data.drawn?.tint || data.tint;
  const top = data.drawn?.top || data.top;
  const heightAt = (x, z) => (x >= 0 && z >= 0 && x < n && z < n ? data.H[z * n + x] : data.ring?.get(x + ',' + z) ?? null);
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const i = z * n + x;
      const o = i * 4;
      const h = data.H[i];
      const depth = data.water[i] - h;
      if (data.kind[i] === 3 && depth > 0) {
        out.set([...RIVER, 255], o);
        continue;
      }
      if (data.kind[i] && depth > 0) {
        const pool = data.cut?.[i] === 2;
        const k = smoothstep(0.1, 2.4, depth);
        const c = pool ? SPRING : SEA.near.map((v, j) => v + (SEA.deep[j] - v) * k);
        out.set([...c, data.kind[i] === 1 ? 255 * (1 - smoothstep(0.55, 2.5, GID_SEA_LEVEL - h)) : 255], o);
        continue;
      }
      const mean = SHEET_MEAN[topLayer(top[i])] || SHEET_MEAN[topLayer(TILE.GRASS)];
      const light = clamp(1 + ((heightAt(x - 1, z) ?? h) - h) * -0.1 + ((heightAt(x, z - 1) ?? h) - h) * -0.1, 0.62, 1.34);
      const woods = CANOPY[GID_CODES[data.biome[i]]];
      // Woods are not one flat wash: their crowns catch the light and leave the ground dark between them.
      const crown = woods ? woods[3] * data.forest[i] * (((x * 7 + z * 13 + ((x * z) % 5)) % 4) / 6 + 0.5) : 0;
      for (let k = 0; k < 3; k++) {
        let v = toByte(mean[k] * Math.min(2, tint[i * 3 + k]));
        if (crown) v += (woods[k] - v) * crown;
        out[o + k] = v * light;
      }
      out[o + 3] = 255;
    }
  }
  return out;
}
