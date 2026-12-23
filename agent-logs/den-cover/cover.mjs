/**
 * Do the dens still give the same cover and the same ground? Shots die where `heightAt` stands
 * more than 0.9 over them (src/main.js), so the height of a cell nobody can walk on is gameplay. Builds each den from
 * a git revision and from the working tree and compares them cell by cell:
 *   node agent-logs/den-cover/cover.mjs [base-revision=origin/main] [skyrendDen|quagmawDen|grimthreshDen|sobekarDen|velthraDen|morrowgauntDen]
 * One den takes a few seconds with a software renderer.
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const BASE = process.argv[2] || 'origin/main';
const ONE = process.argv[3];
const OLD = `${ROOT}agent-logs/den-cover/.old/${ONE || 'all'}`;
mkdirSync(OLD, { recursive: true });
const DENS = [['skyrendDen', 'buildSkyrendDen', 'SKYREND_DEN'], ['quagmawDen', 'buildQuagmawDen', 'QUAGMAW_DEN'], ['grimthreshDen', 'buildGrimthreshDen', 'GRIMTHRESH_DEN'], ['sobekarDen', 'buildSobekarDen', 'SOBEKAR_DEN'], ['velthraDen', 'buildVelthraDen', 'VELTHRA_DEN'], ['morrowgauntDen', 'buildMorrowDen', 'MORROW_DEN']].filter(([f]) => !ONE || f === ONE);
for (const [f] of DENS)
  writeFileSync(`${OLD}/${f}.js`, execFileSync('git', ['show', `${BASE}:src/world/${f}.js`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 })
    .replace(/from '\.\.\/([^']+)'/g, "from '/src/$1'").replace(/from '\.\/([^']+)'/g, "from '/src/world/$1'"));
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4700 + Math.floor(Math.random() * 250);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, cacheDir: `${OLD}/cache`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 225 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 400)));
  // An empty page on the dev server's own address: the modules are all this needs.
  await page.route('**/den-cover-blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>cover</title>' }));
  await page.goto(`http://127.0.0.1:${port}/den-cover-blank`);
  for (const den of DENS) {
    const r = await page.evaluate(async (d) => (await import('/agent-logs/den-cover/coverPage.js')).compare(...d), [...den, ONE || 'all']);
    console.log(den[0], JSON.stringify(r));
    bad += r.collidersDiffer + r.walkDiffers + r.floorDiffers + r.coverLost + r.coverGained;
  }
} finally {
  await browser.close();
  await vite.close();
  rmSync(OLD, { recursive: true, force: true });
}
console.log(bad ? `${bad} DIFFERENCES` : 'same ground, same colliders, same cover');
process.exit(bad ? 1 : 0);
