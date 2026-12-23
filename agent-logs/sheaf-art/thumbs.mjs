// The menu pictures of Grimthresh and a Strawling: node agent-logs/sheaf-art/thumbs.mjs <tag>
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4700 + Math.floor(Math.random() * 250);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, cacheDir: `${ROOT}agent-logs/sheaf-art/.vite-cache`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 225 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 400)));
  await page.goto(`http://127.0.0.1:${port}/admin/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const res = await page.evaluate(async () => (await import('/agent-logs/sheaf-art/thumbs.js')).thumbs());
  const out = `${ROOT}agent-logs/sheaf-art/shots/${process.argv[2] || 'now'}-thumbs.jpg`;
  writeFileSync(out, Buffer.from(res.url.split(',')[1], 'base64'));
  console.log('wrote', out, JSON.stringify(res.extra).slice(0, 100));
} finally {
  await browser.close();
  await vite.close();
}
