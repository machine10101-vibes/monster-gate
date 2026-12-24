// Measures Casindora's ground from the cache gen.mjs writes. Each check prints what it found, grouped by tile.
// Run: node agent-logs/casindora-audit/scan.mjs <cacheDir> [check,check]
import { load, NAME } from './atlas.mjs';
import { TILE } from '../../src/engine/materials.js';
import { CAS_TILE as T, SEA_LEVEL } from '../../src/data/casindora.js';
const [dir, only] = process.argv.slice(2);
const R = load(dir);
const { W, D, H, top, who, mask, water, kind } = R;
const want = (n) => !only || only.split(',').includes(n);
const tileOf = (x, z) => `${Math.floor(x / T)},${Math.floor(z / T)}`;
const group = (list, key = (e) => tileOf(e[0], e[1])) => { const g = {}; for (const e of list) (g[key(e)] ||= []).push(e); return g; };
const show = (title, list, fmt = (e) => `${e[0] % T}:${e[1] % T}${e[2] !== undefined ? '=' + e[2] : ''}`, max = 6) => {
  const g = group(list);
  console.log(`\n== ${title}: ${list.length} in ${Object.keys(g).length} tiles`);
  for (const [k, v] of Object.entries(g).sort((a, b) => b[1].length - a[1].length).slice(0, 40)) console.log(`  tile ${k}  ${String(v.length).padStart(5)}  ${v.slice(0, max).map(fmt).join(' ')}`);
};
const dry = (i) => who[i] && !(kind[i] && water[i] > H[i]);
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

if (want('holes')) {
  // Ground below the sea with no water over it, and land that stops at a tile nobody builds.
  const holes = [], cut = [];
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const i = z * W + x;
    if (!who[i]) continue;
    if (H[i] < SEA_LEVEL - 0.02 && !kind[i]) holes.push([x, z, H[i].toFixed(2)]);
    if (H[i] > SEA_LEVEL) for (const [dx, dz] of N4) if (!who[i + dz * W + dx]) { cut.push([x, z, H[i].toFixed(1)]); break; }
  }
  show('dry ground below sea level', holes);
  show('land cut at an unbuilt tile', cut);
}

if (want('seams')) {
  // Along every tile line: a step in height or a change of ground that the cells either side of the line do not share.
  const step = [], skin = [];
  for (const vert of [1, 0]) for (let t = T; t < (vert ? W : D); t += T) for (let a = 2; a < (vert ? D : W) - 2; a++) {
    const i = vert ? a * W + t - 1 : (t - 1) * W + a, s = vert ? 1 : W;
    if (!who[i] || !who[i + s]) continue;
    const across = Math.abs(H[i + s] - H[i]);
    const beside = Math.max(Math.abs(H[i] - H[i - s]), Math.abs(H[i + 2 * s] - H[i + s]));
    if (across > 0.7 && across > beside * 2.5 + 0.3 && (H[i] > SEA_LEVEL || H[i + s] > SEA_LEVEL)) step.push([vert ? t : a, vert ? a : t, across.toFixed(2)]);
    if (top[i] !== top[i + s] && top[i - s] === top[i] && top[i + 2 * s] === top[i + s] && dry(i) && dry(i + s)) skin.push([vert ? t : a, vert ? a : t, `${NAME[top[i]]}|${NAME[top[i + s]]}`]);
  }
  show('height step on a tile line', step);
  // A change of ground on the line only counts where it runs along it: eight in a row or more.
  const runs = [];
  const g = group(skin, (e) => (e[0] % T === 0 ? `x${e[0]}` : `z${e[1]}`));
  for (const [k, v] of Object.entries(g)) {
    const along = v.map((e) => (k[0] === 'x' ? e[1] : e[0])).sort((a, b) => a - b);
    let s = 0;
    for (let n = 1; n <= along.length; n++) if (n === along.length || along[n] !== along[n - 1] + 1) { if (n - s >= 8) runs.push([k, along[s], n - s, v.find((e) => (k[0] === 'x' ? e[1] : e[0]) === along[s])[2]]); s = n; }
  }
  console.log(`\n== ground changes kind along a tile line (runs of 8+): ${runs.length}`);
  for (const r of runs.sort((a, b) => b[2] - a[2]).slice(0, 60)) console.log(`  line ${r[0]} from ${r[1]} (tile ${Math.floor(r[1] / T)}, cell ${r[1] % T}) for ${r[2]}: ${r[3]}`);
}

if (want('specks')) {
  // One cell (or two) of a ground unlike everything round it.
  const one = [];
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const i = z * W + x;
    if (!dry(i)) continue;
    let same = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && top[i + dz * W + dx] === top[i]) same++;
    if (same === 0) one.push([x, z, NAME[top[i]]]);
  }
  show('lone cells of a ground', one);
  const by = {}; for (const e of one) by[e[2]] = (by[e[2]] || 0) + 1;
  console.log('  by kind', JSON.stringify(by));
}

if (want('spikes')) {
  // A cell standing above or below all four of its neighbours by more than a step.
  const spike = [];
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const i = z * W + x;
    if (!who[i] || H[i] < SEA_LEVEL - 0.5) continue;
    const d = N4.map(([dx, dz]) => H[i] - H[i + dz * W + dx]);
    const lo = Math.min(...d), hi = Math.max(...d);
    if (lo > 0.9 || hi < -0.9) spike.push([x, z, (lo > 0 ? lo : hi).toFixed(1)]);
  }
  show('one-cell spikes and pits', spike);
}

if (want('roads')) {
  const wet = [], steep = [], odd = [];
  const paved = new Set([TILE.PATH, TILE.COBBLE, TILE.FLAGSTONE, TILE.GRAVEL, TILE.DIRT, TILE.BRICK, TILE.STONE, TILE.SAND, TILE.DARK_STONE]);
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const i = z * W + x;
    if (!mask[i] || who[i] !== 1) continue;
    if (kind[i] && water[i] > H[i] + 0.02) wet.push([x, z, (water[i] - H[i]).toFixed(1)]);
    for (const [dx, dz] of N4) { const j = i + dz * W + dx; if (mask[j] && Math.abs(H[j] - H[i]) > 0.5) { steep.push([x, z, (H[j] - H[i]).toFixed(2)]); break; } }
    if (!paved.has(top[i])) odd.push([x, z, NAME[top[i]]]);
  }
  show('road under water', wet);
  show('step on a road over half a block', steep);
  show('road cell that is not paved', odd);
  // Width: distance to the nearest cell that is not road, at the road's middle.
  const Dd = new Float32Array(W * D);
  for (let i = 0; i < W * D; i++) Dd[i] = mask[i] ? 1e9 : 0;
  const pass = (zs, ze, zd, xs, xe, xd) => { for (let z = zs; z !== ze; z += zd) for (let x = xs; x !== xe; x += xd) { const i = z * W + x; if (!mask[i]) continue; let d = Dd[i]; for (const [dx, dz, c] of [[-xd, 0, 1], [0, -zd, 1], [-xd, -zd, 1.414], [xd, -zd, 1.414]]) { const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= D) continue; d = Math.min(d, Dd[nz * W + nx] + c); } Dd[i] = d; } };
  pass(0, D, 1, 0, W, 1); pass(D - 1, -1, -1, W - 1, -1, -1);
  const wide = [], hist = {};
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const i = z * W + x; if (!mask[i] || who[i] !== 1) continue;
    const d = Dd[i];
    if (d < Dd[i - 1] || d < Dd[i + 1] || d < Dd[i - W] || d < Dd[i + W]) continue;
    const w = Math.round(d * 2 - 1); hist[w] = (hist[w] || 0) + 1;
    if (w >= 9) wide.push([x, z, w]);
  }
  console.log('\n== road widths (cells at the middle line)', JSON.stringify(hist));
  show('road 9 cells wide or more', wide);
  // Where a road crosses into Falenstine's country: does it meet a road there?
  const jog = [];
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const i = z * W + x; if (!mask[i]) continue;
    for (const [dx, dz] of N4) { const j = i + dz * W + dx; if (who[j] && who[j] !== who[i]) { let met = false; for (let k = -3; k <= 3; k++) if (mask[j + (dx ? k * W : k)]) met = true; if (!met) jog.push([x, z, who[i] === 1 ? 'into the country' : 'out of it']); } }
  }
  show('road that stops at the line of Falenstine country', jog);
}

if (want('water')) {
  // Water standing higher than the dry ground beside it (it would show as a wall of water), and steps in a river's level.
  const high = [], jump = [], thin = [];
  for (let z = 1; z < D - 1; z++) for (let x = 1; x < W - 1; x++) {
    const i = z * W + x;
    if (!kind[i] || water[i] <= H[i]) continue;
    for (const [dx, dz] of N4) {
      const j = i + dz * W + dx;
      if (!who[j]) continue;
      const wetJ = kind[j] && water[j] > H[j];
      if (!wetJ && H[j] < water[i] - 0.12) { high.push([x, z, `${['', 'sea', 'lake', 'river'][kind[i]]} ${(water[i] - H[j]).toFixed(2)}`]); break; }
      if (wetJ && Math.abs(water[j] - water[i]) > 0.45) { jump.push([x, z, `${['', 'sea', 'lake', 'river'][kind[i]]}>${['', 'sea', 'lake', 'river'][kind[j]]} ${(water[i] - water[j]).toFixed(2)}`]); break; }
    }
    if (kind[i] === 3 && water[i] - H[i] < 0.06) thin.push([x, z]);
  }
  show('water above the dry ground beside it', high);
  show('step in the water level', jump);
  console.log('\n   river cells with under 0.06 of water over the bed:', thin.length);
}

if (want('coast')) {
  // Ruled shore: the waterline keeping to one row or column for 14 cells or more.
  const land = (x, z) => x >= 0 && z >= 0 && x < W && z < D && who[z * W + x] && H[z * W + x] >= SEA_LEVEL;
  const runs = [];
  for (const vert of [0, 1]) for (let a = 1; a < (vert ? W : D) - 1; a++) {
    let run = 0, start = 0, sign = 0;
    const len = vert ? D : W;
    for (let b = 0; b <= len; b++) {
      const x = vert ? a : b, z = vert ? b : a;
      let s = 0;
      if (b < len && land(x, z)) { const p = vert ? land(x + 1, z) : land(x, z + 1); const m = vert ? land(x - 1, z) : land(x, z - 1); if (!p) s = 1; else if (!m) s = -1; }
      if (s && s === sign) run++; else { if (run >= 14) runs.push([vert ? a : start, vert ? start : a, run, vert ? 'down' : 'across']); run = s ? 1 : 0; start = b; sign = s; }
    }
  }
  console.log(`\n== ruled shore, 14 cells or more in one row or column: ${runs.length}`);
  for (const r of runs.sort((a, b) => b[2] - a[2]).slice(0, 50)) console.log(`  tile ${tileOf(r[0], r[1])} cell ${r[0] % T}:${r[1] % T} ${r[3]} for ${r[2]}`);
}

if (want('borders')) {
  // Two kinds of ground meeting along a ruled line, 16 cells or more (anywhere, not only on tile lines).
  const runs = [];
  for (const vert of [0, 1]) for (let a = 1; a < (vert ? W : D) - 2; a++) {
    let run = 0, start = 0, pair = '';
    const len = vert ? D : W;
    for (let b = 0; b <= len; b++) {
      const i = vert ? b * W + a : a * W + b, s = vert ? 1 : W;
      let p = '';
      if (b < len && dry(i) && dry(i + s) && top[i] !== top[i + s] && !mask[i] && !mask[i + s]) p = `${NAME[top[i]]}|${NAME[top[i + s]]}`;
      if (p && p === pair) run++; else { if (run >= 16) runs.push([vert ? a : start, vert ? start : a, run, pair, who[vert ? start * W + a : a * W + start]]); run = p ? 1 : 0; start = b; pair = p; }
    }
  }
  console.log(`\n== two grounds meeting on a ruled line, 16 cells or more: ${runs.length}`);
  for (const r of runs.sort((a, b) => b[2] - a[2]).slice(0, 70)) console.log(`  tile ${tileOf(r[0], r[1])} cell ${r[0] % T}:${r[1] % T} for ${r[2]}: ${r[3]}${r[4] === 2 ? '  (Falenstine country)' : ''}`);
}
