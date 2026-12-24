// Pictures from the bare stage. node stage.mjs OUT.png "trout:front:c0.1,c0.5,s0.5 lobster:left:c0.5" [cooked|burnt]
import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate';
const [OUT, spec, made = 'cooked'] = process.argv.slice(2);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const PORT = Number(process.env.PORT || 4397);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 400, height: 300 } })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${PORT}/agent-logs/cooking-spit/stage.html`);
  await page.waitForFunction(() => window.ready, null, { timeout: 90000 });
  const shots = spec.split(' ').flatMap((row) => { const [fish, view, us] = row.split(':'); return us.split(',').map((m) => ({ name: m[0] === 's' ? 'serve' : 'cook', u: Number(m.slice(1)), fish: m[0] === 's' ? `${made}_${fish}` : fish, view, dip: process.env.SPILL && m[0] === 's' ? 1 : 0 })); });
  const [w, h] = (process.env.SIZE || '340x340').split('x').map(Number);
  const opts = { shots, w, h, cols: Number(process.env.COLS || 6), dpr: Number(process.env.DPR || 1), armor: JSON.parse(process.env.ARMOR || '{}'), held: process.env.HELD || 'blade' };
  const size = await page.evaluate((o) => window.stage(o), opts);
  const data = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png'));
  (await import('node:fs')).writeFileSync(OUT, Buffer.from(data.split(',')[1], 'base64'));
  console.log('wrote', OUT, JSON.stringify(size), Math.round(performance.now() / 1000), 's');
} catch (e) { console.log('ERROR', e.message); } finally { await browser.close(); await vite.close(); process.exit(0); }
