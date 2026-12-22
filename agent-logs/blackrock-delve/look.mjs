// Screenshots of the Sundered Door beside the King's Road and of the Blackrock Delve behind it, from fixed cameras, in a local (guest) hunt.
// Run: node agent-logs/blackrock-delve/look.mjs [tag]   (ONLY=throne,door to pick views; OUT=dir; WAIT=ms per view)
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/blackrock-delve`;
const PORT = Number(process.env.PORT || 4381);
const TAG = process.argv[2] || 'delve';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WAIT = Number(process.env.WAIT || 7000);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { BLACK_DELVE: V } = await import(`${ROOT}/src/data/blackRock.js`);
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
await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1&hour=${process.env.HOUR || 12}`, { waitUntil: 'domcontentloaded' });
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
  // The three torch lights follow what the camera looks at, as they would a hunter standing there.
  const assign = g.sky.assignTorchLights.bind(g.sky);
  g.sky.assignTorchLights = (lights, x, z) => (window.__cam ? assign(lights, window.__cam.to[0], window.__cam.to[2]) : assign(lights, x, z));
  // Noon outside, and the whole delve at once in the view from above.
  const tick = g.sky.update.bind(g.sky);
  const HOUR = Number(new URLSearchParams(location.search).get('hour') ?? 12);
  g.sky.update = (...a) => { g.sky.setHour?.(HOUR); const inside = g.world.realm === 'cave'; if (inside) g.sky.indoors = !window.__open; const r = tick(...a); if (inside && window.__open) { g.sky.fog.near = 900; g.sky.fog.far = 1600; } return r; };
  // The hunter is here to be looked past: nothing kills them.
  setInterval(() => { const p = g.player; if (p) { p.hp = p.maxHp; p.dead = false; } }, 100);
});

const L = (x, z) => [V.ox + x, V.oz + z];
const C = (x, y, z) => [V.ox + x, y, V.oz + z];
const G = V.outer.gate;
const OUTSIDE = {
  'door': [[G.x + 6, G.z], [G.x + 17, V.outer.y + 6.5, G.z + 5], [G.x, V.outer.y + 4.5, G.z]],
  'door-road': [[G.x + 9, G.z + 2], [G.x + 34, V.outer.y + 14, G.z + 16], [G.x, V.outer.y + 5, G.z]],
  'door-north': [[G.x + 9, G.z + 2], [G.x + 26, V.outer.y + 9, G.z - 22], [G.x + 2, V.outer.y + 5, G.z]],
  'door-top': [[G.x + 9, G.z + 2], [G.x + 8, V.outer.y + 90, G.z + 0.01], [G.x + 8, V.outer.y, G.z]],
};
const INSIDE = {
  'entry': [L(75, 241), C(75, 9, 250), C(75, 4, 232)],
  'watch': [L(75, 228), C(87, 12, 239), C(72, 3, 216)],
  'gate-1': [L(75, 209), C(72, 6.5, 213), C(75, 5, 200)],
  'pens': [L(38, 214), C(46, 9, 221), C(32, 3, 210)],
  'slag': [L(75, 180), C(89, 14, 187), C(70, 3, 162)],
  'pit': [L(112, 174), C(106, 10, 185), C(122, 3, 174)],
  'forge': [L(75, 124), C(89, 15, 131), C(70, 4, 106)],
  'forge-low': [L(75, 120), C(75, 6.8, 127), C(75, 5, 104)],
  'armoury': [L(34, 106), C(42, 10, 113), C(28, 4, 100)],
  'gate-3': [L(75, 95), C(72, 8, 98), C(75, 6.5, 86)],
  'throne': [L(75, 96), C(75, 11.5, 77), C(75, 8, 30)],
  'throne-high': [L(75, 96), C(75, 36, 74), C(75, 4, 40)],
  'king': [L(75, 96), C(79.5, 3.6, 56.5), C(75.5, 3.3, 50.5)],
  'king-far': [L(75, 96), C(86, 6.5, 66), C(75.5, 3.5, 50.5)],
  'dais': [L(75, 96), C(66, 8.5, 44), C(75, 8.5, 30)],
  'top': [L(75, 131), C(75, 290, 131.01), C(75, 0, 131)],
};

async function shoot(name, [[x, z], at, to]) {
  if (ONLY && !ONLY.some((o) => name.includes(o))) return;
  await page.evaluate(({ x, z, at, to, above }) => {
    const g = window.__game; const p = g.player;
    p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
    window.__cam = { at, to };
    window.__open = above;
  }, { x, z, at, to, above: name === 'top' });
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
  enterCave(g, g.world.blackrockDelve);
  await new Promise((r) => setTimeout(r, 1500));
  const den = g.world.blackrockDelve;
  // The hunter is set down past the gates for the pictures: the den keeps its gates but does not hold them.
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
// What a hunter sees on arriving, from the game's own camera: the exit gate behind them must not stand in the way.
if (!ONLY || ONLY.includes('arrive')) {
  await page.evaluate(() => { window.__cam = null; });
  await sleep(2500);
  await page.setViewportSize({ width: 1280, height: 720 });
  await sleep(2500);
  const seen = await page.evaluate(() => { const g = window.__game; const c = g.camera; const den = g.world.blackrockDelve; return { camZ: +c.position.z.toFixed(1), camY: +c.position.y.toFixed(1), gateZ: den.exitZ, hunterZ: +g.player.pos.z.toFixed(1) }; });
  console.log('arrive', JSON.stringify(seen), seen.camZ < seen.gateZ - 0.8 ? 'camera in front of the exit gate' : 'PROBLEM: the camera is behind the exit gate');
  await page.screenshot({ path: `${OUT}/${TAG}-arrive.jpg`, type: 'jpeg', quality: 82 });
  await page.setViewportSize({ width: 400, height: 225 });
}
for (const [name, v] of Object.entries(INSIDE)) await shoot(name, v);
if (logs.length) console.log([...new Set(logs)].slice(0, 30).join('\n'));
await browser.close();
await vite.close();
process.exit(0);
