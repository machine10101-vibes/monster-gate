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
  ['game-way', [1941, F + 15.6, 1359], [1938, F + 1.3, 1348], [1938, 1348]],
  ['game-way2', [1950, F + 15.6, 1331], [1947, F + 1.3, 1320], [1947, 1320]],
  ['game-floor', [1931, F + 15.6, 1350], [1928, F + 1.3, 1339], [1928, 1339]],
  ['game-boss', [1948, F + 17.2, 1251.7], [1945, F + 1.3, 1240], [1945, 1240]],
  ['backdrop', [1934, F + 8, 1256], [1948, F + 6, 1210], [1940, 1246]],
  ['gallery', [1945, F + 7, 1236], [1962, F + 6, 1212], null],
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
  ['altar', [1949, F + 5, 1224], [1945, F + 4.5, 1207], [1947, 1218]],
  ['altar-game', [1948, F + 17.2, 1231.7], [1945, F + 1.3, 1220], [1945, 1220]],
  ['hall-zoom', [1951, F + 33.1, 1267.4], [1945, F + 1.3, 1244], [1945, 1244]],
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
