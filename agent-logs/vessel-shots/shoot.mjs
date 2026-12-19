// node agent-logs/vessel-shots/shoot.mjs <tag> [len]: renders vessel.html from five angles into agent-logs/vessel-shots/.
import { createRequire } from 'node:module';
const ROOT = new URL('../../', import.meta.url).pathname;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const tag = process.argv[2] || 'shot', len = process.argv[3] || 12;
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: 4391, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 900, height: 560 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await page.goto(`http://127.0.0.1:4391/agent-logs/vessel-shots/vessel.html?len=${len}`);
await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
for (let i = 0; i < 5; i++) { await page.evaluate((n) => window.shoot(n), i); await page.screenshot({ path: `${ROOT}agent-logs/vessel-shots/${tag}-${len}-${i}.png` }); }
console.log('done', errs);
await browser.close(); await vite.close();
