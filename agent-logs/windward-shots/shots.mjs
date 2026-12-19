// Screenshots of Windward Haven's docks and fishing vessels, the charter deck and the charter crossing.
// Run: node agent-logs/windward-shots/shots.mjs [tag]   (pictures land beside this file as <tag>-<view>.jpg)
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/windward-shots`;
const PORT = Number(process.env.PORT || 4351);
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
page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') logs.push(`${m.type()} ${m.text()}`); });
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
await page.evaluate(() => {
  const g = window.__game;
  g.setPhotoMode?.(true);
  // Noon light for every picture (HOUR=13 by default; set HOUR=21 for the lamps at night).
  const setHour = g.sky.setHour.bind(g.sky);
  g.sky.setHour = () => setHour(window.__hour);
  const orig = g.renderer.render.bind(g.renderer);
  g.renderer.render = (scene, cam) => {
    const c = window.__cam;
    if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
    return orig(scene, cam);
  };
});
const VIEWS = {
  // name: [hunter x, z, camera at, camera look-at]
  'haven-wide': [690, -478, [722, 26, -440], [692, 1, -480]],
  'haven-boats': [697, -478, [716, 9, -470], [698, 2, -482]],
  'haven-boat-close': [697, -478, [709, 6, -479], [698, 2.5, -486]],
  'haven-dock': [684, -477.5, [668, 5, -470], [700, 1, -479]],
  'haven-dock-end': [712, -477.5, [722, 5, -472], [700, 1.5, -480]],
  'haven-shore': [672, -486, [662, 9, -500], [695, 1, -476]],
  'charter-wide': [1477, -715, [1512, 22, -688], [1477, 3, -718]],
  'charter-deck': [1477, -712, [1477, 8, -699], [1477, 1.5, -722]],
  'charter-stern': [1477, -710, [1478.5, 4.2, -716], [1476.5, 2.2, -700]],
  'charter-bow': [1477, -722, [1494, 8, -748], [1477, 3, -724]],
  'charter-side': [1479, -715, [1500, 5, -715], [1477, 3, -717]],
};
const shoot = async (name, [x, z, at, to]) => {
  if (ONLY && !ONLY.some((o) => name.includes(o))) return;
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
  console.log('shot', name, await page.evaluate(() => { const g = window.__game; return [g.player.pos.y.toFixed(2), g.world.den?.name || '']; }));
};
for (const [name, view] of Object.entries(VIEWS)) if (name.startsWith('haven')) await shoot(name, view);
// The crossing: book the charter from the quay and photograph the cutter leaving, at sea and arriving.
if (!ONLY || ONLY.some((o) => 'crossing'.includes(o) || o.startsWith('charter'))) {
  await page.evaluate(() => { const g = window.__game; const p = g.player; p.pos.x = 679; p.pos.z = -478; p.pos.y = 1.4; window.__cam = null; g.addGold?.(500); });
  await page.setViewportSize({ width: 1280, height: 720 });
  await sleep(3000);
  const ok = await page.evaluate(async () => (await import('/src/ui/voyage.js')).startVoyage(window.__game, 'fishing_charter'));
  console.log('voyage started', ok);
  for (const at of [1.2, 4.2, 8.2]) {
    await page.waitForFunction((at) => !window.__game.voyage || window.__game.voyage.progress() * 10 >= at, at, { timeout: 60000, polling: 100 });
    await page.screenshot({ path: `${OUT}/${TAG}-crossing-${at}.jpg`, type: 'jpeg', quality: 82 });
  }
  await page.waitForFunction(() => !window.__game.voyage, null, { timeout: 120000 });
  await page.setViewportSize({ width: 400, height: 225 });
  await sleep(4000);
  console.log('arrived', await page.evaluate(() => { const g = window.__game; return [g.world.realm, g.world.den?.name, g.player.pos.x.toFixed(1), g.player.pos.y.toFixed(2), g.player.pos.z.toFixed(1)]; }));
  for (const [name, view] of Object.entries(VIEWS)) if (name.startsWith('charter')) await shoot(name, view);
}
if (logs.length) console.log([...new Set(logs)].slice(0, 20).join('\n'));
await browser.close();
await vite.close();
process.exit(0);
