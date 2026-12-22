/**
 * Scans Pirate Shore for a clear, level, dry spot for the Blacktide Cove gate. Builds the world the way the guild
 * master's map does (src/admin/gameMap.js) in a headless browser and prints candidate spots.
 *
 *   node agent-logs/pirate-cove/scan.mjs
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const playwright = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, server: { host: '127.0.0.1', port: 4217, hmr: false, watch: null }, logLevel: 'error' });
await vite.listen();
const browser = await playwright.chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.goto('http://127.0.0.1:4217/admin/', { waitUntil: 'domcontentloaded' }).catch(() => {});
  const out = await page.evaluate(async () => {
    const { loadGameMap } = await import('/src/admin/gameMap.js');
    const { createMonsters } = await import('/server/content.js');
    const { DEN_LANDINGS, PORTALS } = await import('/src/data/portals.js');
    const { world } = await loadGameMap(() => {});
    world.realm = 'over';
    const land = world.lands.find((l) => l.kind === 'pirateshore');
    const posts = createMonsters().filter((m) => m.zone !== 'cave').map((m) => [m.x, m.z]);
    const avoid = [...DEN_LANDINGS.map((d) => [d.x, d.z]), ...Object.values(PORTALS || {}).map((p) => [p.x, p.z]).filter((p) => Number.isFinite(p[0]))];
    const x0 = land.x0, z0 = land.z0, w = land.w || land.width || 144, d = land.d || land.depth || 144;
    const rows = [];
    for (let lz = 0; lz < d; lz += 3) {
      let row = '';
      for (let lx = 0; lx < w; lx += 2) {
        const x = x0 + lx, z = z0 + lz;
        const h = world.heightAt(x, z);
        const blocked = !!world.resolve({ x, z }, 0.6);
        row += !world.playable(x, z) ? '#' : world.isWater(x, z) ? '~' : blocked ? 'o' : h > 6 ? '^' : h > 4 ? '+' : h > 2.6 ? '.' : ',';
      }
      rows.push(row + ' ' + lz);
    }
    const cands = [];
    for (let lz = 8; lz < d - 8; lz += 2) {
      for (let lx = 8; lx < w - 8; lx += 2) {
        const x = x0 + lx, z = z0 + lz;
        let ok = true, lo = 1e9, hi = -1e9;
        for (let a = 0; a < 16 && ok; a++) for (const r of [0, 3, 6, 9]) {
          const px = x + Math.cos(a * 0.3927) * r, pz = z + Math.sin(a * 0.3927) * r;
          if (!world.playable(px, pz) || world.isWater(px, pz) || world.resolve({ x: px, z: pz }, 0.7)) { ok = false; break; }
          const h = world.heightAt(px, pz); lo = Math.min(lo, h); hi = Math.max(hi, h);
        }
        if (!ok || hi - lo > 0.9) continue;
        const near = Math.min(...posts.map(([px, pz]) => Math.hypot(px - x, pz - z)));
        const nearA = Math.min(...avoid.map(([px, pz]) => Math.hypot(px - x, pz - z)));
        if (near < 14 || nearA < 16) continue;
        cands.push([x, z, lx, lz, +lo.toFixed(2), +hi.toFixed(2), +near.toFixed(0)]);
      }
    }
    return { land: { x0, z0, w, d, keys: Object.keys(land).slice(0, 30) }, rows, cands };
  });
  console.log(JSON.stringify(out.land));
  console.log(out.rows.join('\n'));
  console.log(out.cands.map((c) => c.join(' ')).join('\n'));
} finally {
  await browser.close();
  await vite.close();
}
