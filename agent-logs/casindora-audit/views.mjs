// The standard views of the audit: every tile with land on it, from straight above and twice from near the ground.
// Run: node agent-logs/casindora-audit/views.mjs <cacheDir> <out-prefix>   → <prefix>-top.json, <prefix>-ground.json
import { writeFileSync } from 'node:fs';
import { load } from './atlas.mjs';
import { CAS_COLS, CAS_ROWS, CAS_TILE as T, SEA_LEVEL } from '../../src/data/casindora.js';
const [dir, out] = process.argv.slice(2);
const R = load(dir);
const top = [], ground = [];
const dry = (x, z) => R.who[z * R.W + x] && R.H[z * R.W + x] > SEA_LEVEL + 0.1;
for (let cz = 0; cz < CAS_ROWS; cz++) for (let k = 0; k < CAS_COLS; k++) {
  const cx = cz % 2 ? CAS_COLS - 1 - k : k; // back and forth, so the next tile is always beside the last
  let n = 0, sx = 0, sz = 0;
  for (let z = 0; z < T; z += 4) for (let x = 0; x < T; x += 4) if (dry(cx * T + x, cz * T + z)) { n++; sx += x; sz += z; }
  if (n < 40) continue;
  const id = `${String(cx).padStart(2, '0')}-${cz}`;
  const mx = cx * T + T / 2, mz = cz * T + T / 2;
  top.push({ name: `top-${id}`, at: [mx, mz], cam: [mx, 172, mz + 1], abs: true, to: [mx, mz], far: true, down: true });
  // Stand on the middle of the tile's land.
  let ax = cx * T + Math.round(sx / n), az = cz * T + Math.round(sz / n);
  if (!dry(ax, az)) { ax = mx; az = mz; }
  const pin = (x, z) => [Math.max(cx * T - 30, Math.min(cx * T + T + 30, x)), Math.max(cz * T - 30, Math.min(cz * T + T + 30, z))];
  ground.push({ name: `g-${id}-a`, at: [ax, az], cam: [...pin(ax - 34, az + 34)].flatMap((v, i) => (i ? [13, v] : [v])), to: pin(ax + 14, az - 14), lift: 1 });
  ground.push({ name: `g-${id}-b`, at: [ax, az], cam: [...pin(ax + 40, az - 22)].flatMap((v, i) => (i ? [8, v] : [v])), to: pin(ax - 12, az + 10), lift: 1 });
}
writeFileSync(`${out}-top.json`, JSON.stringify(top));
writeFileSync(`${out}-ground.json`, JSON.stringify(ground));
console.log(top.length, 'tiles,', ground.length, 'ground views');
