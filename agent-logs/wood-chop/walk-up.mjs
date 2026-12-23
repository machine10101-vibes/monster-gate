// node agent-logs/wood-chop/walk-up.mjs
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const OUT = process.argv[2] || `${ROOT}agent-logs/wood-chop`;
const HELD = process.argv[3] || 'ironhatchet';
const classId = 'warrior';
mkdirSync(OUT, { recursive: true });
const port = 4400 + Math.floor(Math.random() * 300);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 520, height: 600 }, deviceScaleFactor: 1 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
await page.addInitScript(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); });
await page.goto(`http://127.0.0.1:${port}/play/?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 300000 });
await page.evaluate(() => window.__game.playAsGuest());
await page.waitForTimeout(1500);
await page.evaluate((cls) => {
  const g = window.__game;
  if (!g.roster.chars.length) g.roster.create({ name: 'Poser', look: { skin: 1, hair: 2, style: 0, tunic: 1, beard: false }, classId: cls });
  g.charSelect.hideForm?.();
  g.enterWorld(g.roster.chars[0]);
}, classId);
await page.waitForFunction(() => window.__game.started, null, { timeout: 120000 });
await page.waitForTimeout(4000);




// Walk up to wild trees in the running game and chop: does the hunter reach the spot, and swing from both sides?
const rows = [];
// The first tree only warms the page up: its frames are too slow to count.
for (const [turn, type] of ['oak', ...(process.argv[2] || 'pine,willow,palm,redwood,oak,baobab').split(',')].entries()) {
  const go = await page.evaluate(([type, turn]) => {
    const g = window.__game; const p = g.player; const W = g.world; p.god = true; for (const m of g.monsters) m.dead = true;
    g.gather.cancel?.(); g.gather.gatherOnline = () => {}; g.gather.chopStrike = () => {};
    g.progress.data.crafted.ironhatchet = true; g.progress.level = () => 99;
    const l = W.worldTrees.list.filter((n) => n.type === type && n.ready).sort((a, b) => b.scale - a.scale);
    for (const n of l.slice(turn % 4)) for (let k = 0; k < 8; k++) {
      const x = n.x + Math.cos(k * 0.785) * (n.reach + 1); const z = n.z + Math.sin(k * 0.785) * (n.reach + 1);
      if (!W.canStep(x, z, n.y) || Math.abs(W.heightAt(x, z) - n.y) > 0.3) continue;
      p.pos.set(x, W.heightAt(x, z), z); p.setState('idle'); W.worldTrees.aim(n, x, z);
      const ok = g.gather.begin({ kind: 'chop', node: n });
      window.__t = n; return { ok, scale: n.scale };
    }
    return null;
  }, [type, turn]);
  const seen = new Set(); let last;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(400);
    last = await page.evaluate(() => { const p = window.__game.player; const n = window.__t; return { side: p.gAnim?.dip, u: p.gAnim?.u, state: p.state, t: p.stateT, ready: p.gatherReady, short: p.gatherGo ? Math.hypot(p.pos.x - p.gatherGo.x, p.pos.z - p.gatherGo.z) : -1, off: Math.hypot(p.pos.x - n.x, p.pos.z - n.z), faces: Math.cos(p.yaw - Math.atan2(n.x - p.pos.x, n.z - p.pos.z)) }; });
    if (last.ready && last.side !== undefined) seen.add(last.side);
    if (seen.size === 2) break;
  }
  const ok = go?.ok && seen.size === 2 && last.short < 0.3 && last.faces > 0.98;
  if (!turn) continue;
  rows.push(ok); console.log(ok ? 'PASS' : 'FAIL', type, JSON.stringify({ ...go, sides: [...seen], short: +last.short.toFixed(2), off: +last.off.toFixed(2), faces: +last.faces.toFixed(3), state: last.state, t: +last.t.toFixed(1) }));
}
console.log(rows.every(Boolean) ? 'ALL PASS' : 'FAILED', 'errors', errs);
await browser.close(); await vite.close(); process.exit(rows.every(Boolean) ? 0 : 1);
