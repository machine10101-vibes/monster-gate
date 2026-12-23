// Pictures of the Thunderhold Aerie from fixed cameras, in a local (guest) hunt, and the den's triangle and mesh counts.
// Run: node agent-logs/aerie-art/look.mjs <tag>   (ONLY=arena,boss to pick views; OUT=dir; WAIT=ms per view)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');
const OUT = process.env.OUT || `${ROOT}/agent-logs/aerie-art/shots`;
const PORT = 5000 + Math.floor(Math.random() * 300);
const TAG = process.argv[2] || 'after';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WAIT = Number(process.env.WAIT || 5000);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const V = (await import(`${ROOT}/src/data/skyrendDen.js`)).SKYREND_DEN;
(await import('node:fs')).mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, cacheDir: `${ROOT}/.vite-aerie`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
const page = await ctx.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !/403|404/.test(m.text())) logs.push(`${m.type()} ${m.text()}`); });
try {
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1&hour=12`, { waitUntil: 'domcontentloaded' });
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
    document.head.appendChild(Object.assign(document.createElement('style'), { textContent: '#hurt-flash,#faint{display:none!important}' }));
    const orig = g.renderer.render.bind(g.renderer);
    g.renderer.render = (scene, cam) => {
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    const assign = g.sky.assignTorchLights.bind(g.sky);
    g.sky.assignTorchLights = (lights, x, z) => (window.__cam ? assign(lights, window.__cam.to[0], window.__cam.to[2]) : assign(lights, x, z));
    setInterval(() => { const p = g.player; if (p) { p.hp = p.maxHp; p.dead = false; } }, 100);
  });
  const info = await page.evaluate(async () => {
    const g = window.__game;
    const { enterCave } = await import('/src/world/cave.js');
    const den = g.world.skyrendDen;
    enterCave(g, den);
    g.player.hurt = () => {};
    window.__posts = g.monsters.map((m) => ({ m, x: m.x, z: m.z, yaw: m.yaw }));
    setInterval(() => { for (const p of window.__posts) { if (p.m.dead) continue; p.m.x = p.x; p.m.z = p.z; p.m.state = 'idle'; p.m.yaw = p.yaw; } }, 30);
    await new Promise((r) => setTimeout(r, 1500));
    let tris = 0; let meshes = 0; let other = 0;
    den.group.traverse((o) => {
      if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }
      else if (o.isPoints || o.isLine) other++;
    });
    return { realm: g.world.realm, lights: den.lights.length, tris, meshes, other, monsters: g.monsters.filter((m) => den.contains(m.x, m.z)).length };
  });
  console.log(JSON.stringify(info));
  const L = (x, z) => [V.ox + x, V.oz + z];
  const C = (x, y, z) => [V.ox + x, y, V.oz + z];
  // [where the hunter stands, the camera, what it looks at, freeze the monsters where they roost]
  const VIEWS = {
    'entry': [L(45, 171), C(45, 8.5, 177.5), C(44, 4, 160)],
    'gallery': [L(42, 164), C(46, 9, 166), C(36, 3.5, 150)],
    'roost': [L(38, 153), C(37, 8, 154), C(28, 3, 142)],
    'roost-2': [L(52, 116), C(50, 9, 118), C(61, 3, 106)],
    'minion': [L(38, 153), C(31.5, 4, 145.5), C(27.5, 3, 143)],
    'arena': [L(45, 68), C(45, 15, 66), C(45, 4, 34)],
    'arena-high': [L(45, 68), C(63, 26, 58), C(42, 2, 30)],
    'boss': [L(45, 68), C(55, 7, 46), C(45, 6, 34)],
    'boss-game': [L(45, 68), C(45, 11, 52), C(45, 4.5, 34)],
    'nest': [L(45, 68), C(52, 10, 30), C(45, 3, 11)],
    'spire': [L(45, 68), C(58, 6, 44), C(70, 9, 30)],
    'edge': [L(45, 68), C(52, 7, 46), C(76, 4, 38)],
    'west': [L(45, 68), C(50, 12, 50), C(14, 3, 36)],
  };
  if (!ONLY || ONLY.includes('arrive')) {
    await sleep(1500);
    await page.setViewportSize({ width: 1280, height: 720 });
    await sleep(2500);
    await page.screenshot({ path: `${OUT}/${TAG}-arrive.jpg`, type: 'jpeg', quality: 80 });
    await page.setViewportSize({ width: 400, height: 225 });
    console.log('shot arrive');
  }
  for (const [name, [[x, z], at, to]] of Object.entries(VIEWS)) {
    if (ONLY && !ONLY.includes(name)) continue;
    await page.evaluate(({ x, z, at, to }) => {
      const g = window.__game; const p = g.player;
      p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
      window.__cam = { at, to };
    }, { x, z, at, to });
    await sleep(1500);
    await page.setViewportSize({ width: 1280, height: 720 });
    await sleep(WAIT);
    await page.screenshot({ path: `${OUT}/${TAG}-${name}.jpg`, type: 'jpeg', quality: 80 });
    await page.setViewportSize({ width: 400, height: 225 });
    console.log('shot', name);
  }
  if (logs.length) console.log([...new Set(logs)].slice(0, 30).join('\n'));
} finally {
  await browser.close();
  await vite.close();
}
process.exit(0);
