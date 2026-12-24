// Reads what props.mjs recorded and lists the props that do not sit right on the ground.
// Run: node agent-logs/casindora-audit/propscan.mjs <props.json>
import { readFileSync } from 'node:fs';
import { NAME } from './atlas.mjs';
import { CAS_ORIGIN as O, CAS_TILE as T } from '../../src/data/casindora.js';
const tiles = JSON.parse(readFileSync(process.argv[2]));
const bad = { floating: [], sunk: [], inWater: [], onRoad: [], crowded: [] };
const WATERY = /lily|reeds|driftwood|shells|beachRocks|jetty|boat|pier|dock/i;
const SMALL = /flowers|tufts|ferns|mush|frostFlowers|emberBlooms|heliconia|orchids|hibiscus|scrub|bigLeaves|snowMounds|ashMounds|shells|lily|reeds/i;
const TREE = /pines|oaks|autumn|giants|blossoms|palms|broadleaf|bamboo|bananas|ashTrees|deadTrees|frostPines|snowPines|cactus/i;
let n = 0;
for (const t of tiles) {
  const trees = [];
  for (const p of t.placed) {
    n++;
    const where = `${t.key} ${Math.floor(p.x - O.x) % T}:${Math.floor(p.z - O.z) % T} ${p.n}`;
    if (p.drawn === null) continue;
    const base = p.y + p.lo * p.sy; // the model's lowest point
    const gap = base - p.drawn;
    // Standing in the air: the lowest point of the model is clear of the drawn ground.
    if (gap > 0.35 && !WATERY.test(p.n) && !(p.kind && p.water > p.gh)) bad.floating.push([where, gap.toFixed(2)]);
    // Sunk: the model's origin (where its foot is modelled) is well under the drawn ground.
    if (p.y - p.drawn < -0.6 && !(p.kind && p.water > p.gh)) bad.sunk.push([where, (p.y - p.drawn).toFixed(2)]);
    if (p.kind && p.water > p.gh + 0.25 && !WATERY.test(p.n)) bad.inWater.push([where, (p.water - p.gh).toFixed(2), ['', 'sea', 'lake', 'river'][p.kind]]);
    if (p.road > 0 && !/sign|lamp|torch|bridge|gate|arch|stair|wall|cobble|orc|elven|dwarf|banner|crate|barrel|cart|rail|track/i.test(p.n)) bad.onRoad.push([where, NAME[p.top]]);
    if (TREE.test(p.n)) trees.push(p);
  }
  // Two trunks in one cell.
  trees.sort((a, b) => a.x - b.x);
  for (let i = 0; i < trees.length; i++) for (let j = i + 1; j < trees.length && trees[j].x - trees[i].x < 0.8; j++) if (Math.abs(trees[j].z - trees[i].z) < 0.8) bad.crowded.push([`${t.key} ${Math.floor(trees[i].x - O.x) % T}:${Math.floor(trees[i].z - O.z) % T} ${trees[i].n}+${trees[j].n}`, Math.hypot(trees[j].x - trees[i].x, trees[j].z - trees[i].z).toFixed(2)]);
}
console.log(n, 'props');
for (const [k, list] of Object.entries(bad)) {
  const byModel = {}; const byTile = {};
  for (const [w] of list) { const [key, , name] = w.split(' '); const m = name.replace(/\.\d+$/, ''); byModel[m] = (byModel[m] || 0) + 1; byTile[key] = (byTile[key] || 0) + 1; }
  console.log(`\n== ${k}: ${list.length}`);
  console.log('  by model', Object.entries(byModel).sort((a, b) => b[1] - a[1]).slice(0, 24).map((e) => e.join(':')).join(' '));
  console.log('  by tile ', Object.entries(byTile).sort((a, b) => b[1] - a[1]).slice(0, 16).map((e) => e.join(':')).join(' '));
  for (const e of list.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 14)) console.log('   ', e.join('  '));
}
