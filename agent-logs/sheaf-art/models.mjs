/**
 * Contact sheets of Grimthresh and the Strawling: each from the front, side and back, close on the head, beside an Orc
 * Warrior, and through every windup and strike; and their triangle and mesh counts.
 *
 *   node agent-logs/sheaf-art/models.mjs <tag> [out-dir]   (ONLY=close or ONLY=states for part of it)
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TAG = process.argv[2] || 'now';
const OUT = process.argv[3] || `${ROOT}agent-logs/sheaf-art/shots`;
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4700 + Math.floor(Math.random() * 250);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, cacheDir: `${ROOT}agent-logs/sheaf-art/.vite-cache`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 225 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${port}/admin/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const res = await page.evaluate(async (only) => {
    const st = await import('/agent-logs/sheaf-art/stage.js');
    return { metrics: st.metrics(), sheets: st.sheets(only) };
  }, process.env.ONLY || null);
  console.log('metrics', JSON.stringify(res.metrics));
  for (const [name, url] of Object.entries(res.sheets)) {
    writeFileSync(`${OUT}/${TAG}-${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', `${OUT}/${TAG}-${name}.jpg`);
  }
} finally {
  await browser.close();
  await vite.close();
}
