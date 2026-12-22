// Screenshots of the gate at a cyclops camp and of the den behind it (the Titan's Fold or the Emberdeep), from fixed cameras, in a local (guest) hunt.
// Run: DEN=titanfold|emberdeep node agent-logs/giant-dens/look.mjs [tag]   (ONLY=seat,door to pick views; OUT=dir; WAIT=ms per view)
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/giant-dens/shots`;
const DEN = process.env.DEN || 'titanfold';
const PORT = Number(process.env.PORT || 4381);
const TAG = process.argv[2] || DEN;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WAIT = Number(process.env.WAIT || 7000);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const V = (await import(`${ROOT}/src/data/casindoraDens.js`)).CAS_DENS[DEN];
(await import('node:fs')).mkdirSync(OUT, { recursive: true });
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
const SIDE = DEN === 'titanfold' ? -1 : 1; // which side the side chambers of halls 1 and 3 lie on
const INSIDE = {
  'entry': [L(75, 241), C(75, 9, 250), C(75, 4, 232)],
  'hall-1': [L(75, 228), C(87, 13, 240), C(72, 3, 216)],
  'gate-1': [L(75, 212), C(71, 8, 216), C(75, 5, 200)],
  'side-1': [L(75 + SIDE * 40, 214), C(75 + SIDE * 34, 10, 223), C(75 + SIDE * 44, 3, 211)],
  'hall-2': [L(75, 180), C(89, 15, 188), C(70, 3, 162)],
  'side-2': [L(75 - SIDE * 42, 174), C(75 - SIDE * 34, 11, 185), C(75 - SIDE * 46, 3, 173)],
  'hall-3': [L(75, 124), C(89, 16, 132), C(70, 4, 106)],
  'hall-3-low': [L(75, 120), C(75, 7.5, 128), C(75, 5, 104)],
  'side-3': [L(75 + SIDE * 42, 106), C(75 + SIDE * 34, 11, 114), C(75 + SIDE * 46, 4, 100)],
  'gate-3': [L(75, 98), C(71, 9, 101), C(75, 6.5, 86)],
  'seat': [L(75, 96), C(75, 12.5, 77), C(75, 8, 30)],
  'seat-high': [L(75, 96), C(75, 38, 76), C(75, 4, 40)],
  'boss': [L(75, 96), C(84, 7.5, 66), C(75.5, 8, 50.5)],
  'boss-far': [L(75, 96), C(90, 11, 72), C(75.5, 6.5, 50.5)],
  'mobs': [L(75, 236), C(80, 5.5, 231), C(73, 5.5, 218)],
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
const info = await page.evaluate(async (DEN) => {
  const g = window.__game;
  const { enterCave } = await import('/src/world/cave.js');
  enterCave(g, g.world.casDens.find((d) => d.kind === DEN));
  await new Promise((r) => setTimeout(r, 1500));
  const den = g.world.casDens.find((d) => d.kind === DEN);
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
}, DEN);
console.log(JSON.stringify(info));
// What a hunter sees on arriving, from the game's own camera: the exit gate behind them must not stand in the way.
if (!ONLY || ONLY.includes('arrive')) {
  await page.evaluate(() => { window.__cam = null; });
  await sleep(2500);
  await page.setViewportSize({ width: 1280, height: 720 });
  await sleep(2500);
  const seen = await page.evaluate((DEN) => { const g = window.__game; const c = g.camera; const den = g.world.casDens.find((d) => d.kind === DEN); return { camZ: +c.position.z.toFixed(1), camY: +c.position.y.toFixed(1), gateZ: den.exitZ, hunterZ: +g.player.pos.z.toFixed(1) }; }, DEN);
  console.log('arrive', JSON.stringify(seen), seen.camZ < seen.gateZ - 0.8 ? 'camera in front of the exit gate' : 'PROBLEM: the camera is behind the exit gate');
  await page.screenshot({ path: `${OUT}/${TAG}-arrive.jpg`, type: 'jpeg', quality: 82 });
  await page.setViewportSize({ width: 400, height: 225 });
}
for (const [name, v] of Object.entries(INSIDE)) await shoot(name, v);
if (logs.length) console.log([...new Set(logs)].slice(0, 30).join('\n'));
await browser.close();
await vite.close();
process.exit(0);
