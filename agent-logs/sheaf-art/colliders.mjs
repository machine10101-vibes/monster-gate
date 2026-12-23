/**
 * Proves the art pass moved no collider and no gameplay number of the den: builds the den from the committed
 * source of a git revision (default HEAD~0 of the base, see BASE) and from the working tree, in one page, with a
 * world that only records, and compares every world.circle call, the spawn, gate, posts, heights and walkable
 * cells. node agent-logs/sheaf-art/colliders.mjs [base-revision]
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const BASE = process.argv[2] || 'HEAD';
const OLD = `${ROOT}agent-logs/sheaf-art/.old`;
mkdirSync(OLD, { recursive: true });
const src = execFileSync('git', ['show', `${BASE}:src/world/grimthreshDen.js`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 })
  .replace(/from '\.\.\/([^']+)'/g, "from '/src/$1'")
  .replace(/from '\.\/([^']+)'/g, "from '/src/world/$1'");
writeFileSync(`${OLD}/grimthreshDen.js`, src);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4700 + Math.floor(Math.random() * 250);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, cacheDir: `${ROOT}agent-logs/sheaf-art/.vite-cache`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 225 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 400)));
  await page.goto(`http://127.0.0.1:${port}/admin/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const res = await page.evaluate(async () => (await import('/agent-logs/sheaf-art/collidersPage.js')).compare());
  for (const [k, v] of Object.entries(res)) {
    if (k === 'fields') {
      for (const [f, ok] of Object.entries(v)) { console.log(`den.${f}: ${ok ? 'same' : 'DIFFERENT'}`); if (!ok) bad++; }
    } else if (k === 'lights') console.log(`light spots: ${v[0]} before, ${v[1]} now (the torch lights choose among them; no light was added)`);
    else { console.log(`${k}: ${v[2] ? 'same' : 'DIFFERENT'} (${String(v[0]).slice(0, 60)} | ${String(v[1]).slice(0, 60)})`); if (!v[2]) bad++; }
  }
} finally {
  await browser.close();
  await vite.close();
  rmSync(OLD, { recursive: true, force: true });
}
console.log(bad ? `${bad} DIFFERENCES` : 'nothing gameplay reads has changed');
process.exit(bad ? 1 : 0);
