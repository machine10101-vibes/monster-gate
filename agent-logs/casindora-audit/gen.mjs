// Builds every Casindora tile headless, the way the streamer does, and keeps the result in <cache>/<cx>-<cz>.json.gz.
// Run: node agent-logs/casindora-audit/gen.mjs <cacheDir>     (four worker processes; about a minute)
import { writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import zlib from 'node:zlib';
import { generateCasTile, codeAt } from '../../src/world/casindoraTerrain.js';
import { generateFalenstineLands } from '../../src/world/falenstineLand.js';
import { CAS_COLS, CAS_ROWS, CAS_REGION, CAS_ORIGIN, CAS_TILE as T } from '../../src/data/casindora.js';

const [dir, part] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const inRegion = (cx, cz) => cx >= CAS_REGION[0] && cz >= CAS_REGION[1] && cx < CAS_REGION[2] && cz < CAS_REGION[3];
const want = [];
for (let cz = 0; cz < CAS_ROWS; cz++) for (let cx = 0; cx < CAS_COLS; cx++) {
  if (inRegion(cx, cz)) continue;
  let near = false;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (codeAt(cx + a, cz + b) !== 'S' || inRegion(cx + a, cz + b)) near = true;
  if (near) want.push([cx, cz]);
}
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const save = (cx, cz, d, region = false) => {
  const o = { cx, cz, region, H: b64(d.H), top: b64(d.drawn?.top || d.top), rawTop: b64(d.top), tint: b64(d.drawn?.tint || d.tint), mask: b64(d.pathMask), zone: b64(d.zone), forest: b64(d.forest) };
  for (const k of ['water', 'kind', 'biome', 'slope', 'wet', 'climb', 'nearRoad', 'nearRiver']) if (d[k]) o[k] = b64(d[k]);
  writeFileSync(`${dir}/${cx}-${cz}.json.gz`, zlib.gzipSync(JSON.stringify(o)));
};
if (part === undefined) {
  const N = 4;
  const kids = [];
  for (let k = 0; k < N; k++) kids.push(new Promise((res) => spawn(process.execPath, [process.argv[1], dir, String(k)], { stdio: 'inherit' }).on('exit', res)));
  for (const l of generateFalenstineLands()) save(Math.round((l.x0 - CAS_ORIGIN.x) / T), Math.round((l.z0 - CAS_ORIGIN.z) / T), l.data, true);
  await Promise.all(kids);
  console.log('tiles', want.length, '+ 16 of Falenstine country');
} else {
  want.forEach(([cx, cz], i) => { if (i % 4 === Number(part)) save(cx, cz, generateCasTile(cx, cz)); });
}
