// Screenshots of the Sunless Court (its gate down the Drowned Stair has its own script, stair.mjs), from fixed cameras, in a local (guest) hunt.
// Run: node agent-logs/sunless-court/look.mjs [tag]   (ONLY=throne,veils to pick views; OUT=dir; WAIT=ms per view)
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/sunless-court`;
const PORT = Number(process.env.PORT || 4375);
const TAG = process.argv[2] || 'court';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WAIT = Number(process.env.WAIT || 7000);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { SUNLESS_COURT: V } = await import(`${ROOT}/src/data/sunlessCourt.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
const page = await ctx.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') logs.push(`${m.type()} ${m.text()}`); });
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
await page.evaluate(() => {
  const g = window.__game;
  g.setPhotoMode?.(true);
  const orig = g.renderer.render.bind(g.renderer);
  g.renderer.render = (scene, cam) => {
    const c = window.__cam;
    if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
    return orig(scene, cam);
  };
  // The hunter is here to be looked past: nothing kills them.
  setInterval(() => { const p = g.player; if (p) { p.hp = p.maxHp; p.dead = false; } }, 100);
});

const L = (x, z) => [V.ox + x, V.oz + z];
const C = (x, y, z) => [V.ox + x, y, V.oz + z];
const OUTSIDE = {};
const INSIDE = {
  'entry': [L(45, 208), C(45, 8, 215), C(45, 4.5, 190)],
  'gallery': [L(45, 190), C(57, 10.5, 200), C(38, 3, 176)],
  'ward-1': [L(45, 171), C(42, 6, 176), C(46, 4.5, 160)],
  'cloister': [L(45, 152), C(54, 11, 157), C(41, 2.5, 136)],
  'cloister-low': [L(40, 148), C(36, 4.6, 152), C(49, 3.6, 136)],
  'veils': [L(45, 109), C(59, 11, 113), C(36, 2.5, 92)],
  'veils-low': [L(45, 110), C(45, 4.6, 113), C(45, 4, 92)],
  'ward-3': [L(45, 82), C(42, 6, 87), C(46, 4.5, 72)],
  'throne': [L(45, 62), C(45, 9, 67), C(45, 6.5, 20)],
  'throne-high': [L(45, 52), C(45, 30, 66), C(45, 2, 32)],
  'prince': [L(45, 45), C(50.5, 5.4, 46.5), C(45, 4.6, 37)],
  'dais': [L(45, 30), C(38, 5.5, 31), C(46, 5.5, 12)],
  'top': [L(45, 120), C(45, 235, 110.01), C(45, 0, 110)],
};

async function shoot(name, [[x, z], at, to]) {
  if (ONLY && !ONLY.some((o) => name.includes(o))) return;
  await page.evaluate(({ x, z, at, to }) => {
    const g = window.__game; const p = g.player;
    p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
    window.__cam = { at, to };
  }, { x, z, at, to });
  await sleep(2500);
  await page.setViewportSize({ width: 1280, height: 720 });
  await sleep(WAIT);
  await page.screenshot({ path: `${OUT}/${TAG}-${name}.jpg`, type: 'jpeg', quality: 82 });
  await page.setViewportSize({ width: 400, height: 225 });
  console.log('shot', name);
}

for (const [name, v] of Object.entries(OUTSIDE)) await shoot(name, v);
const info = await page.evaluate(async () => {
  const g = window.__game;
  const { enterCave } = await import('/src/world/cave.js');
  enterCave(g, g.world.sunlessCourt);
  await new Promise((r) => setTimeout(r, 1500));
  const den = g.world.sunlessCourt;
  // The hunter is set down past the wards for the pictures: the den keeps its curtains but does not hold them.
  const tend = den.update.bind(den);
  den.update = (dt, at, game) => tend(dt, null, game);
  return {
    realm: g.world.realm,
    area: den.name,
    lights: den.lights.length,
    wards: den.wards.map((w) => `${w.crew}:${w.shut ? 'shut' : 'open'}:${w.left}`),
    monsters: g.monsters.filter((m) => den.contains(m.x, m.z)).map((m) => `${m.type}@${m.x.toFixed(0)},${m.y.toFixed(1)},${m.z.toFixed(0)}`),
  };
});
console.log(JSON.stringify(info));
for (const [name, v] of Object.entries(INSIDE)) await shoot(name, v);
if (logs.length) console.log([...new Set(logs)].slice(0, 30).join('\n'));
await browser.close();
await vite.close();
process.exit(0);
