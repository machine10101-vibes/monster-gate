// Screenshots of Pirate Shore's piers and the rowboats (Pirate Shore, the jungle coast, Casindora's fishing towns, Falenstine).
// Run: node agent-logs/shore-shots/shots.mjs [tag]   (HOUR=21 for the lamps at night; ONLY=pier,row to pick views)
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/shore-shots`;
const PORT = Number(process.env.PORT || 4352);
const TAG = process.argv[2] || 'shot';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
const page = await ctx.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' || /MG /.test(m.text())) logs.push(`${m.type()} ${m.text()}`); });
await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
await page.evaluate(() => window.__game.playAsGuest());
await page.evaluate(async () => {
  const g = window.__game;
  if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
  const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
});
await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
await page.evaluate((h) => { window.__hour = h; }, Number(process.env.HOUR || 13));
const info = await page.evaluate(() => {
  const g = window.__game;
  g.setPhotoMode?.(true);
  const setHour = g.sky.setHour.bind(g.sky);
  g.sky.setHour = () => setHour(window.__hour);
  const orig = g.renderer.render.bind(g.renderer);
  g.renderer.render = (scene, cam) => {
    const c = window.__cam;
    if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
    return orig(scene, cam);
  };
  const lands = g.world.lands.filter((l) => /pirate|jungle/i.test(l.kind || '')).map((l) => ({ kind: l.kind, x0: l.x0, z0: l.z0 }));
  return { lands, piers: g.world.jungle?.piers, royal: g.world.royalShip, boats: window.__rowboats || null };
});
console.log(JSON.stringify(info));
const shore = info.lands.find((l) => l.kind === 'pirateshore');
const jung = info.lands.find((l) => l.kind !== 'pirateshore');
const long = info.piers.find((p) => p.fishing), short = info.piers.find((p) => !p.fishing && Math.abs(p.x - long.x) < 100);
const VIEWS = {
  'pier-long': [long.x, long.z0 + 8, [long.x - 16, 9, long.z0 - 6], [long.x, 1.5, long.z0 + 16]],
  'pier-long-walk': [long.x, long.z0 + 10, [long.x + 0.6, 3.6, long.z0 + 3], [long.x, 1.4, long.z0 + 22]],
  'pier-platform': [long.x, long.z1 - 5, [long.x - 13, 9, long.z1 + 9], [long.x, 1.5, long.z1 - 6]],
  'pier-side': [long.x, long.z0 + 16, [long.x - 15, 2.6, long.z0 + 18], [long.x, 0.8, long.z0 + 16]],
  'pier-short': [short.x, short.z0 + 10, [short.x - 13, 8, short.z0 - 2], [short.x, 1.5, short.z0 + 20]],
  'pier-wide': [long.x - 20, long.z0 - 2, [long.x - 40, 30, long.z0 - 22], [long.x - 16, 0, long.z0 + 22]],
  'row-shore-a': [shore.x0 + 24, shore.z0 + 96, [shore.x0 + 28, 3, shore.z0 + 93.5], [shore.x0 + 24, 0.8, shore.z0 + 99]],
  'row-shore-b': [shore.x0 + 78, shore.z0 + 100, [shore.x0 + 82, 3.2, shore.z0 + 98.5], [shore.x0 + 78, 0.8, shore.z0 + 103]],
  ...(jung ? { 'row-jungle': [jung.x0 + 64, jung.z0 + 97, [jung.x0 + 68, 3, jung.z0 + 95], [jung.x0 + 64, 0.8, jung.z0 + 100]] } : {}),
};
for (const [name, [x, z, at, to]] of Object.entries(VIEWS)) {
  if (ONLY && !ONLY.some((o) => name.includes(o))) continue;
  await page.evaluate(({ x, z, at, to }) => {
    const g = window.__game; const p = g.player;
    p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
    window.__cam = { at, to };
  }, { x, z, at, to });
  await sleep(5000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await sleep(8000);
  await page.screenshot({ path: `${OUT}/${TAG}-${name}.jpg`, type: 'jpeg', quality: 82 });
  await page.setViewportSize({ width: 400, height: 225 });
  console.log('shot', name);
}
if (logs.length) console.log([...new Set(logs)].slice(0, 20).join('\n'));
await browser.close();
await vite.close();
process.exit(0);
