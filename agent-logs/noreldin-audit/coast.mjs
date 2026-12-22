// Coast audit: (1) land that reaches a tile edge facing open ocean (the ground would stop at a straight cut);
// (2) straight runs of shoreline: stretches where the waterline keeps to one row or column.
import { buildLands, raster } from './atlas.mjs';
import { W, WATER_Y } from '../../src/world/terrain.js';
const lands = buildLands(); const R = raster(lands); const { N, H, who } = R;
const land = (x, z) => x >= 0 && z >= 0 && x < N && z < N && who[z * N + x] >= 0 && H[z * N + x] >= WATER_Y;
const cuts = {};
for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
  if (!land(x, z)) continue;
  for (const [dx, dz, s] of [[1, 0, 'e'], [-1, 0, 'w'], [0, 1, 's'], [0, -1, 'n']]) {
    const nx = x + dx, nz = z + dz;
    if (nx < 0 || nz < 0 || nx >= N || nz >= N || who[nz * N + nx] < 0) { const k = lands[who[z * N + x]].kind + ' ' + s; (cuts[k] ||= []).push((dx ? z : x) % W + ':' + H[z * N + x].toFixed(1)); }
  }
}
console.log('LAND AT AN OPEN-OCEAN TILE EDGE');
for (const [k, v] of Object.entries(cuts)) console.log(' ', k, v.length, 'cells', v.slice(0, 6).join(' '), '…', v.slice(-3).join(' '));
// Straight shoreline runs: consecutive shore cells along x with the same z (or along z with the same x).
console.log('STRAIGHT SHORE RUNS (>= 14 cells within one row/column, edge-to-water)');
for (const vert of [0, 1]) for (let a = 1; a < N - 1; a++) {
  let run = 0, start = 0, sign = 0;
  for (let b = 0; b <= N; b++) {
    const x = vert ? a : b, z = vert ? b : a;
    let s = 0;
    if (b < N && land(x, z)) { const p = vert ? land(x + 1, z) : land(x, z + 1); const m = vert ? land(x - 1, z) : land(x, z - 1); if (!p && who[(vert ? z : z + 1) * N + (vert ? x + 1 : x)] >= 0) s = 1; else if (!m && who[(vert ? z : z - 1) * N + (vert ? x - 1 : x)] >= 0) s = -1; }
    if (s && s === sign) run++; else { if (run >= 14) console.log(' ', vert ? `x=${a} z ${start}..${start + run - 1}` : `z=${a} x ${start}..${start + run - 1}`, lands[who[(vert ? start : a) * N + (vert ? a : start)]]?.kind, `tile-local ${a % W}`, run); run = s ? 1 : 0; start = b; sign = s; }
  }
}
