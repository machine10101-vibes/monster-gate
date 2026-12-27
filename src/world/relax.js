import { clamp, valueNoise } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { W, WATER_SURFACE, ZONE } from './terrain.js';

/**
 * Riverbanks, terraces and cliffs without the staircase.
 *
 * Every ledge on the plan runs along cell sides, so a bank that crosses the plan at an angle came out as a flight
 * of one-unit steps. This works out how far each corner of the grid is moved, on the ground plane, when the land
 * is drawn: a corner where a ledge turns is drawn toward the middle of its two neighbours on that ledge, a few
 * rounds over, which pulls a staircase into a slope, and then a slow noise bends the line a little.
 *
 * The land's own heights stay on the plan. A corner moves less than half a unit, everything between corners moves
 * with them, and the water over a bank is drawn with the same shift, so nothing comes apart and what can be walked
 * is unchanged. It hangs on the plan and world position alone: every player sees the same bank.
 */

/** Furthest a corner moves along x or z, in units. */
export const MAX_SHIFT = 0.42;
/** A difference in height that counts as a ledge. */
const LEDGE = 0.3;
const ROUNDS = 8;
/** Laid stone, fields and walls keep their straight sides. */
const SQUARE = new Set([TILE.COBBLE, TILE.BRICK, TILE.FLAGSTONE, TILE.FARMLAND, TILE.OBSIDIAN]);

/** The shift of every grid corner: `(width + 1) * (depth + 1)` pairs of (x, z). Zero round the land's border. */
export function relaxLedges(data, { width = W, depth = W, ox = 0, oz = 0, smooth = !!data.smooth } = {}) {
  const { H, zone, top, dry } = data;
  const vw = width + 1;
  const n = vw * (depth + 1);
  const out = new Float32Array(n * 2);
  const cliff = new Uint8Array(width * depth);
  const square = new Uint8Array(width * depth);
  for (let i = 0; i < cliff.length; i++) {
    const zn = zone[i];
    // In rolling country only the waterline and the rim of a mine are lines at all.
    cliff[i] = !dry?.[i] && H[i] < (data.water?.[i] > -90 ? data.water[i] : WATER_SURFACE) - 0.02 ? 1 : smooth && zn === ZONE.MINE ? 2 : 0;
    square[i] = SQUARE.has(top[i]) || zn === ZONE.TOWN || zn === ZONE.GATE || zn === ZONE.FARM || dry?.[i] ? 1 : 0;
  }
  const ledge = (i, j) => (smooth
    ? cliff[i] !== cliff[j] && (cliff[i] + cliff[j] !== 2 || Math.abs(H[i] - H[j]) > LEDGE)
    : cliff[i] !== cliff[j] || Math.abs(H[i] - H[j]) > LEDGE);
  // Which of the four grid lines at each corner carry a ledge: 1 north, 2 east, 4 south, 8 west.
  const links = new Uint8Array(n);
  const ends = [];
  for (let z = 1; z < depth; z++) {
    for (let x = 1; x < width; x++) {
      const nw = (z - 1) * width + x - 1;
      const ne = nw + 1;
      const sw = nw + width;
      const se = sw + 1;
      if (square[nw] || square[ne] || square[sw] || square[se]) continue;
      let m = (ledge(nw, ne) ? 1 : 0) | (ledge(ne, se) ? 2 : 0) | (ledge(sw, se) ? 4 : 0) | (ledge(nw, sw) ? 8 : 0);
      if (!m) continue;
      if (m === 7 || m === 11 || m === 13 || m === 14 || m === 15) {
        // Where ledges meet, the corner goes with the two tallest: those are the bank the eye follows.
        // The water's own edge goes before any step under it: on a beach that shelves half a unit a cell, the two
        // took turns, and the shore was drawn in teeth.
        const tall = (i, j) => Math.abs(H[i] - H[j]) + (cliff[i] !== cliff[j] ? 100 : 0);
        const drop = [tall(nw, ne), tall(ne, se), tall(sw, se), tall(nw, sw)];
        const by = [0, 1, 2, 3].filter((k) => m & (1 << k)).sort((a, b) => drop[b] - drop[a] || a - b);
        m = (1 << by[0]) | (1 << by[1]);
      }
      const v = z * vw + x;
      links[v] = m;
      ends.push(v);
    }
  }
  const step = [[1, 0, -1, -vw], [2, 1, 0, 1], [4, 0, 1, vw], [8, -1, 0, -1]];
  let next = out.slice();
  let cur = out;
  for (let r = 0; r < ROUNDS; r++) {
    for (const v of ends) {
      const m = links[v];
      let sx = 0;
      let sz = 0;
      let c = 0;
      for (const [bit, dx, dz, dv] of step) {
        if (!(m & bit)) continue;
        sx += dx + cur[(v + dv) * 2];
        sz += dz + cur[(v + dv) * 2 + 1];
        c++;
      }
      // A ledge that stops here (against laid ground, or the land's border) has nowhere to be drawn to.
      if (c < 2) continue;
      next[v * 2] = clamp(cur[v * 2] * 0.35 + (sx / c) * 0.65, -MAX_SHIFT, MAX_SHIFT);
      next[v * 2 + 1] = clamp(cur[v * 2 + 1] * 0.35 + (sz / c) * 0.65, -MAX_SHIFT, MAX_SHIFT);
    }
    [cur, next] = [next, cur];
  }
  // The wander is long: at a wave of two or three cells every corner went its own way, and a shore that had just been
  // drawn straight came out as the teeth of a saw.
  const wave = (x, z, k) => (valueNoise(x * 0.11, z * 0.11, k) - 0.5) * 0.8 + (valueNoise(x * 0.23, z * 0.23, k + 4) - 0.5) * 0.2;
  for (const v of ends) {
    const m = links[v];
    if (m === 1 || m === 2 || m === 4 || m === 8) continue;
    const x = (v % vw) + ox;
    const z = Math.floor(v / vw) + oz;
    // A waterline wanders further than a ledge does.
    const c = v - Math.floor(v / vw);
    const wander = cliff[c] + cliff[c - 1] + cliff[c - width] + cliff[c - width - 1] ? 0.9 : 0.5;
    cur[v * 2] = clamp(cur[v * 2] + wave(x, z, 811) * wander, -MAX_SHIFT, MAX_SHIFT);
    cur[v * 2 + 1] = clamp(cur[v * 2 + 1] + wave(x, z, 812) * wander, -MAX_SHIFT, MAX_SHIFT);
  }
  return cur;
}

/** The shift at a point of the land (in its own cells), between its four corners. Writes into `to` and returns it. */
export function shiftAt(shift, width, depth, x, z, to) {
  to[0] = 0;
  to[1] = 0;
  if (x <= 0 || z <= 0 || x >= width || z >= depth) return to;
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const vw = width + 1;
  const a = (z0 * vw + x0) * 2;
  const b = a + 2;
  const c = a + vw * 2;
  const d = c + 2;
  for (let k = 0; k < 2; k++) {
    const v00 = shift[a + k];
    const v10 = fx > 0 ? shift[b + k] : 0;
    const v01 = fz > 0 ? shift[c + k] : 0;
    const v11 = fx > 0 && fz > 0 ? shift[d + k] : 0;
    to[k] = (v00 * (1 - fx) + v10 * fx) * (1 - fz) + (v01 * (1 - fx) + v11 * fx) * fz;
  }
  return to;
}
