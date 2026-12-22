// 2x2-tile blocks of the atlas at 3 px per cell. node blocks.mjs <outDir>
import { writeFileSync, mkdirSync } from 'node:fs';
import { buildLands, raster, crop } from './atlas.mjs';
import { W } from '../../src/world/terrain.js';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const R = raster(buildLands());
for (let bz = 1; bz < 9; bz += 2) for (let bx = 1; bx < 9; bx += 2) {
  let any = false; for (let z = bz * W; z < (bz + 2) * W && !any; z += 8) for (let x = bx * W; x < (bx + 2) * W; x += 8) if (R.who[z * R.N + x] >= 0) { any = true; break; }
  if (any) writeFileSync(`${out}/block-${bx}-${bz}.png`, crop(R, bx * W - 6, bz * W - 6, 2 * W + 12, 2 * W + 12, 3));
}
