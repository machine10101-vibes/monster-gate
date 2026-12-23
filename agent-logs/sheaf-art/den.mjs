/**
 * Quick looks at the Last Sheaf built on its own (no game, no login): node agent-logs/sheaf-art/den.mjs <tag>
 * (BRIGHT=1 for flat inspection light, ONLY=name,name). Prints the den's meshes and the triangles it draws.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TAG = process.argv[2] || 'now';
const OUT = `${ROOT}agent-logs/sheaf-art/shots`;
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4700 + Math.floor(Math.random() * 250);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, cacheDir: `${ROOT}agent-logs/sheaf-art/.vite-cache`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const F = 2;
// [name, camera, looks at, where the hunter stands (x, z)]
const VIEWS = [
  ['entry', [1945, F + 13, 1379], [1945, F, 1362], [1945, 1368]],
  ['pack', [1947, F + 12, 1367], [1943, F, 1354], [1945, 1359]],
  ['way', [1932, F + 14, 1352], [1929, F, 1337], [1930, 1342]],
  ['floor-1', [1937, F + 8.5, 1347], [1927, F + 0.5, 1336], [1929, 1339]],
  ['floor-2', [1964, F + 14, 1324], [1960, F, 1309], [1961, 1313]],
  ['low', [1957, F + 2.2, 1322], [1962, F + 1.6, 1306], null],
  ['mouth', [1946, F + 14, 1288], [1945, F, 1272], [1945, 1277]],
  ['hall', [1945, F + 15.6, 1262], [1945, F + 2, 1240], [1945, 1247]],
  ['hall-high', [1947, F + 44, 1270], [1945, F, 1234], [1945, 1250]],
  ['hall-side', [1968, F + 7, 1250], [1942, F + 4.5, 1226], [1950, 1242]],
  ['rim', [1958, F + 6, 1240], [1972, F + 1, 1228], null],
  ['altar', [1949, F + 6, 1228], [1945, F + 3.2, 1208], [1947, 1220]],
].filter((v) => !process.env.ONLY || process.env.ONLY.split(',').includes(v[0]));
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 225 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error' && !/403|allow list/.test(m.text())) console.error('console:', m.text().slice(0, 400)); });
  await page.goto(`http://127.0.0.1:${port}/admin/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const res = await page.evaluate(async ([views, bright]) => (await import('/agent-logs/sheaf-art/denstage.js')).stage(views, bright), [VIEWS, !!process.env.BRIGHT]);
  console.log(`den: ${res.meshes} meshes, ${res.drawn} triangles drawn, ${res.lights} light spots, built in ${res.built} ms`);
  for (const [name, url] of Object.entries(res.out)) writeFileSync(`${OUT}/${TAG}-${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', Object.keys(res.out).join(' '));
} finally {
  await browser.close();
  await vite.close();
}
