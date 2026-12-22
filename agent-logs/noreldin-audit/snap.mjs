// node snap.mjs save <file> | node snap.mjs diff <file>  : which lands' ground changed, and by how many cells.
import { writeFileSync, readFileSync } from 'node:fs';
import { buildLands } from './atlas.mjs';
import { W } from '../../src/world/terrain.js';
const [mode, file] = process.argv.slice(2);
const lands = buildLands();
if (mode === 'save') {
  const o = {}; for (const l of lands) o[l.kind] = { H: Array.from(l.data.H, (v) => Math.round(v * 100)), top: Array.from(l.data.top), mask: Array.from(l.data.pathMask, (v) => (v > 0.5 ? 1 : 0)) };
  writeFileSync(file, JSON.stringify(o));
} else {
  const o = JSON.parse(readFileSync(file));
  for (const l of lands) {
    const b = o[l.kind]; let h = 0, t = 0, m = 0, x0 = W, x1 = 0, z0 = W, z1 = 0;
    for (let i = 0; i < W * W; i++) { const dh = Math.round(l.data.H[i] * 100) !== b.H[i], dt = l.data.top[i] !== b.top[i], dm = (l.data.pathMask[i] > 0.5 ? 1 : 0) !== b.mask[i]; if (dh) h++; if (dt) t++; if (dm) m++; if (dh || dt || dm) { x0 = Math.min(x0, i % W); x1 = Math.max(x1, i % W); z0 = Math.min(z0, (i / W) | 0); z1 = Math.max(z1, (i / W) | 0); } }
    if (h || t || m) console.log(l.kind.padEnd(15), 'height', h, 'ground', t, 'road', m, `box x ${x0}..${x1} z ${z0}..${z1}`);
  }
}
