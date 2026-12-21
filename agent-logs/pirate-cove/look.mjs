// Screenshots of Blacktide Cove (its gate under Blacktide Rock has its own script, rock.mjs), from fixed cameras, in a local (guest) hunt.
// Run: node agent-logs/pirate-cove/look.mjs [tag]   (ONLY=deck,ramp to pick views; OUT=dir; WAIT=ms per view)
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/pirate-cove`;
const PORT = Number(process.env.PORT || 4361);
const TAG = process.argv[2] || 'cove';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WAIT = Number(process.env.WAIT || 7000);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { PIRATE_COVE: V } = await import(`${ROOT}/src/data/pirateCove.js`);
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
const g0 = V.outer.gate;
const f = [Math.sin(g0.yaw), Math.cos(g0.yaw)];
const OUTSIDE = {
  'gate-outside': [[g0.x + f[0] * 9, g0.z + f[1] * 9], [g0.x + f[0] * 15 + 3, 5.5, g0.z + f[1] * 15], [g0.x, 2.6, g0.z]],
};
const INSIDE = {
  'entry': [L(45, 219), C(45, 6.5, 226.5), C(38, 3, 204)],
  'powder-store': [L(33, 198), C(42, 11, 203), C(25, 1.5, 184)],
  'powder-lobe': [L(29, 188), C(34, 7, 194), C(20, 2, 181)],
  'ward-1': [L(36, 181), C(35, 5.5, 183), C(45, 3, 172)],
  'quarters': [L(52, 166), C(49, 11, 170), C(64, 1.5, 152)],
  'quarters-lobe': [L(61, 156), C(58, 7, 156), C(71, 2, 164)],
  'hoard': [L(40, 134), C(43, 11, 138), C(27, 1.5, 120)],
  'hoard-low': [L(31, 124), C(38, 4.5, 130), C(24, 2, 118)],
  'ward-3': [L(41, 101), C(40, 5.5, 104), C(45, 3, 90)],
  'beach': [L(45, 76), C(45, 11, 84), C(45, 6, 40)],
  'ship-sw': [L(30, 66), C(20, 9, 68), C(45, 6, 30)],
  'ship-se': [L(60, 66), C(72, 10, 66), C(45, 6, 30)],
  'ramp': [L(45, 60), C(48, 4.6, 66), C(45, 6, 40)],
  'deck': [L(45, 43), C(45, 9.4, 48), C(45, 7, 22)],
  'deck-high': [L(45, 43), C(45, 24, 56), C(45, 5, 30)],
  'king': [L(45, 41), C(51.5, 9.2, 45.5), C(45, 6.8, 34)],
  'stern-side': [L(28, 30), C(22, 7, 34), C(45, 7, 18)],
  'top': [L(45, 76), C(45, 78, 45.01), C(45, 0, 45)],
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
  enterCave(g, g.world.pirateCove);
  await new Promise((r) => setTimeout(r, 1500));
  const den = g.world.pirateCove;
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
