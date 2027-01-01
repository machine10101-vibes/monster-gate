/**
 * Writes Gidra's picture for the world map and the minimap (src/assets/far-gidra.webp): the whole continent from above,
 * one pixel a unit, in the ink its tiles are drawn with (src/world/landInk.js). Run it again after changing Gidra's shape,
 * ground or colours; tests/gidra.test.js says when the picture is out of date.
 *
 *   node scripts/gidra-map.mjs      (needs Playwright's Chromium)
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { GID_COLS, GID_ROWS, GID_TILE as T } from '../src/data/gidra.js';
import { generateGidTile } from '../src/world/gidraTerrain.js';
import { inkLand } from '../src/world/landInk.js';
import { thumb } from './gidra-thumb.mjs';

const w = GID_COLS * T;
const h = GID_ROWS * T;
const px = Buffer.alloc(w * h * 4);
for (let cz = 0; cz < GID_ROWS; cz++)
  for (let cx = 0; cx < GID_COLS; cx++) {
    const tile = Buffer.from(inkLand(generateGidTile(cx, cz)).buffer);
    for (let z = 0; z < T; z++) tile.copy(px, ((cz * T + z) * w + cx * T) * 4, z * T * 4, (z + 1) * T * 4);
  }
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
const webp = await page.evaluate(async ({ data, w: cw, h: ch }) => {
  const bytes = Uint8ClampedArray.from(atob(data), (c) => c.charCodeAt(0));
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  c.getContext('2d').putImageData(new ImageData(bytes, cw, ch), 0, 0);
  return c.toDataURL('image/webp', 0.9).split(',')[1];
}, { data: px.toString('base64'), w, h });
await browser.close();
const out = Buffer.from(webp, 'base64');
writeFileSync(new URL('../src/assets/far-gidra.webp', import.meta.url), out);
// What the picture shows, small: the test holds the ground against it.
writeFileSync(new URL('./gidra-map.thumb', import.meta.url), Buffer.from(thumb((x, z) => (z * w + x) * 4, px)).toString('base64'));
console.log(`far-gidra.webp ${Math.round(out.length / 1024)} KB`);
