// Numbers over Noreldin's ground as it is drawn: straight steps and straight changes of ground along land borders,
// land cut off at the edge of a tile, and lone spikes and pits. Run: node agent-logs/noreldin-look/terrain.mjs
import { buildLands, raster } from '../noreldin-audit/atlas.mjs';
import { W, WATER_Y } from '../../src/world/terrain.js';
import { TILE } from '../../src/engine/materials.js';
const NAME = Object.fromEntries(Object.entries(TILE).map(([k, v]) => [v, k]));
const lands = buildLands();
const R = raster(lands);
const { N, OX, OZ, H, top, who } = R;
const at = (gx, gz) => (gx < 0 || gz < 0 || gx >= N || gz >= N ? -1 : gz * N + gx);
const kind = (i) => (i < 0 || who[i] < 0 ? 'sea' : lands[who[i]].kind);
const out = [];
// Borders: every line between two tiles.
for (let t = 1; t < 10; t++) for (const vert of [true, false]) for (let s = 0; s < 10; s++) {
  // vert: the line x = t*W between column t-1 and t, along tile row s.
  const cell = (k, side) => (vert ? at(t * W - 1 + side, s * W + k) : at(s * W + k, t * W - 1 + side));
  const a0 = cell(72, 0), b0 = cell(72, 1);
  const ka = kind(a0), kb = kind(b0);
  if (ka === 'sea' && kb === 'sea') continue;
  let step1 = 0, step2 = 0, mat = 0, dry = 0, cut = 0, run = 0, best = 0, matRun = 0, matBest = 0; const pairs = {};
  for (let k = 0; k < W; k++) {
    const a = cell(k, 0), b = cell(k, 1);
    const ha = who[a] < 0 ? -3 : H[a], hb = who[b] < 0 ? -3 : H[b];
    const wet = ha < WATER_Y && hb < WATER_Y;
    if (ka === 'sea' || kb === 'sea') { if (Math.max(ha, hb) >= WATER_Y) cut++; continue; }
    if (wet) { run = 0; matRun = 0; continue; }
    dry++;
    // A step across the line that the ground just inside either land does not have.
    const a2 = cell(k, -1), b2 = cell(k, 2);
    const d = Math.abs(ha - hb), inner = Math.max(Math.abs(H[a2] - ha), Math.abs(H[b2] - hb));
    if (d >= 1 && d > inner + 0.5) { step1++; run++; best = Math.max(best, run); } else run = 0;
    if (d >= 2 && d > inner + 0.5) step2++;
    if (top[a] !== top[b] && top[a2] === top[a] && top[b2] === top[b]) { mat++; matRun++; matBest = Math.max(matBest, matRun); const p = `${NAME[top[a]]}|${NAME[top[b]]}`; pairs[p] = (pairs[p] || 0) + 1; } else matRun = 0;
  }
  out.push({ line: `${ka} | ${kb}`, where: vert ? `x=${t * W + OX}, z=${s * W + OZ}..` : `z=${t * W + OZ}, x=${s * W + OX}..`, dry, step1, step2, run: best, mat, matRun: matBest, cut, pairs: Object.entries(pairs).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p, n]) => `${p} ${n}`).join(', ') });
}
console.log('--- land cut off at a tile edge (cells above water facing open sea)');
for (const o of out.filter((o) => o.cut > 0).sort((a, b) => b.cut - a.cut)) console.log(`${o.cut}\t${o.line}\t${o.where}`);
console.log('--- straight steps along a border (cells of 144 with a step of 1+ that the ground inside does not have; longest run)');
for (const o of out.filter((o) => o.step1 >= 6).sort((a, b) => b.step1 - a.step1)) console.log(`${o.step1}\t>=2: ${o.step2}\trun ${o.run}\t${o.line}\t${o.where}`);
console.log('--- straight change of ground along a border (cells; longest run; pairs)');
for (const o of out.filter((o) => o.mat >= 8).sort((a, b) => b.mat - a.mat)) console.log(`${o.mat}\trun ${o.matRun}\t${o.line}\t${o.where}\t${o.pairs}`);
// Lone spikes and pits: a cell 1.5+ above or below all eight around it.
const spikes = {};
for (let gz = 1; gz < N - 1; gz++) for (let gx = 1; gx < N - 1; gx++) {
  const i = at(gx, gz); if (who[i] < 0) continue;
  let lo = Infinity, hi = -Infinity;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const j = at(gx + dx, gz + dz); const h = who[j] < 0 ? -3 : H[j]; lo = Math.min(lo, h); hi = Math.max(hi, h); }
  if (H[i] - hi >= 1.5 || lo - H[i] >= 1.5) { const k = kind(i); (spikes[k] ||= []).push([gx + OX, gz + OZ, +(H[i] - (H[i] > hi ? hi : lo)).toFixed(1)]); }
}
console.log('--- lone spikes and pits (1.5+ from all eight neighbours)');
for (const [k, list] of Object.entries(spikes).sort((a, b) => b[1].length - a[1].length)) console.log(`${list.length}\t${k}\t${list.slice(0, 6).map((s) => s.join(',')).join('  ')}`);
