// Pictures of the Drowned Fen from fixed cameras, in a local (guest) hunt, and the den's triangle and mesh count.
// Run: node agent-logs/fen-art/look.mjs <tag>   (ONLY=entry,arena to pick views; OUT=dir; WAIT=ms per view)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');
const OUT = process.env.OUT || `${ROOT}/agent-logs/fen-art/shots`;
const TAG = process.argv[2] || 'fen';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WAIT = Number(process.env.WAIT || 4000);
const PORT = 4700 + Math.floor(Math.random() * 250);
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const V = (await import(`${ROOT}/src/data/quagmawDen.js`)).QUAGMAW_DEN;
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, cacheDir: `${ROOT}/.vite-fen`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const logs = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(`${m.type()} ${m.text()}`); });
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
  const info = await page.evaluate(async () => {
    const g = window.__game;
    g.setPhotoMode?.(true);
    const orig = g.renderer.render.bind(g.renderer);
    g.renderer.render = (scene, cam) => {
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    // The torch lights follow what the camera looks at, as they would a hunter standing there.
    const assign = g.sky.assignTorchLights.bind(g.sky);
    g.sky.assignTorchLights = (lights, x, z) => (window.__cam ? assign(lights, window.__cam.to[0], window.__cam.to[2]) : assign(lights, x, z));
    // Noon on the world's clock for every picture, so two runs are in the same light.
    const tick = g.sky.update.bind(g.sky);
    g.sky.update = (...a) => { g.sky.setHour?.(12); return tick(...a); };
    setInterval(() => { const p = g.player; if (p) { p.hp = p.maxHp; p.dead = false; } }, 100);
    const den = g.world.quagmawDen;
    let tris = 0; let meshes = 0;
    const kinds = new Map();
    den.group.traverse((o) => { if (o.isMesh || o.isPoints) { meshes++; const ge = o.geometry; const per = o.isPoints ? 0 : (ge.index ? ge.index.count : ge.attributes.position.count) / 3; const n = o.isInstancedMesh ? o.count : 1; tris += per * n; const k = `${o.name || o.parent?.name || ''}:${Math.round(per)}${o.isInstancedMesh ? 'i' : ''}`; const e = kinds.get(k) || [0, 0, 0]; e[0] += n; e[1] += per * n; e[2]++; kinds.set(k, e); } });
    window.__kinds = [...kinds].sort((a, b) => b[1][1] - a[1][1]).slice(0, 24).map(([k, [n, t, m]]) => `${k} x${n} = ${Math.round(t)} (${m} meshes)`);
    window.__enterFen = async () => { const { enterCave } = await import('/src/world/cave.js'); enterCave(g, den); await new Promise((r) => setTimeout(r, 1200)); };
    // What the game is told of the floor (every cell's height and whether it can be walked), as one number each:
    // the same before and after an art pass, or the pass moved the floor.
    let hsum = 0, hhash = 0, walkable = 0;
    for (let z = 0; z < 180; z++) for (let x = 0; x < 90; x++) {
      const h = den.heightAt(1750 + x + 0.5, 1200 + z + 0.5);
      hsum += h;
      hhash = (Math.imul(hhash, 31) + Math.round(h * 1000)) | 0;
      if (den.walkable(1750 + x + 0.5, 1200 + z + 0.5)) walkable++;
    }
    return { realm: g.world.realm, tris: Math.round(tris), meshes, lights: den.lights.length, monsters: g.monsters.filter((m) => den.contains(m.x, m.z)).length, floor: { sum: Math.round(hsum * 1000), hash: hhash, walkable, colliders: [...(g.world.buckets?.values() || [])].reduce((n, l) => n + l.length, 0) } };
  });
  console.log('DEN', JSON.stringify(info));
  if (process.env.KINDS) console.log((await page.evaluate(() => window.__kinds)).join('\n'));
  const snap = async (name) => {
    await sleep(1500);
    await page.setViewportSize({ width: 1280, height: 720 });
    await sleep(WAIT);
    await page.screenshot({ path: `${OUT}/${TAG}-${name}.jpg`, type: 'jpeg', quality: 80, timeout: 180000 });
    const f = await page.evaluate(() => { const i = window.__game.renderer.info; return `${i.render.calls} calls, ${i.render.triangles} tris`; });
    await page.setViewportSize({ width: 400, height: 225 });
    console.log('shot', name, f);
  };
  // The glade outside, round the fen's gate, before going in: the game's camera, then a fixed one.
  const G = V.outer.gate;
  for (const [name, at, to] of [['glade-game', null, null], ['glade', [G.x + 15, V.outer.y + 9, G.z + 9], [G.x - 5, V.outer.y + 1, G.z]]]) {
    if (ONLY && !ONLY.includes(name)) continue;
    await page.evaluate(({ x, z, at, to }) => {
      const g = window.__game; const p = g.player;
      p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
      window.__cam = at ? { at, to } : null;
      if (!at) { g.player.yaw = -Math.PI / 2; g.cam.targetYaw = Math.PI / 2; g.snapCamera?.(); }
    }, { x: V.outer.landing.x + 2.5, z: V.outer.landing.z, at, to });
    await snap(name);
  }
  await page.evaluate(() => window.__enterFen());
  console.log('MONSTERS', await page.evaluate(() => { const g = window.__game; return g.monsters.filter((m) => g.world.quagmawDen.contains(m.x, m.z)).length; }));

  const C = (x, y, z) => [V.ox + x, y, V.oz + z];
  // [where the hunter stands (local), camera, look-at]; null camera = the game's own follow camera.
  const VIEWS = {
    'arrive': [[45, 170], null, null],
    'walk': [[31, 147], null, null],
    'entry': [[45, 168], C(47, 7, 174.5), C(43, 3, 158)],
    'approach': [[45, 168], C(38.5, 10, 158), C(30, 2.4, 145)],
    'hollow': [[45, 168], C(49, 9, 127), C(58, 2.4, 111)],
    'bogling': [[45, 168], C(39.5, 3.7, 125.6), C(44, 2.4, 122)],
    'arena': [[45, 168], C(45, 17, 74), C(45, 3, 34)],
    'boss': [[45, 168], C(53, 6.5, 47), C(45, 5.5, 32)],
    'boss-game': [[45, 47], null, null],
    'game-mire': [[45, 41], null, null],
    'game-bank': [[27, 52], null, null],
    'game-east': [[62, 40], null, null],
    'game-wreck': [[45, 17], null, null],
    'game-hollow': [[56, 112], null, null],
    'game-mouth': [[45, 68], null, null],
    'land': [[45, 170], C(45, 17, 181), C(45, 2, 167)],
    'banks': [[45, 168], C(45, 13, 100), C(58, 5, 112)],
    'wreck': [[45, 168], C(56, 6.5, 24), C(45, 3.5, 9)],
  };
  for (const [name, [[lx, lz], at, to]] of Object.entries(VIEWS)) {
    if (ONLY && !ONLY.includes(name)) continue;
    await page.evaluate(({ x, z, at, to }) => {
      const g = window.__game; const p = g.player;
      p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
      window.__cam = at ? { at, to } : null;
      // The hydra is turned three-quarters to a fixed camera, so before and after show the same side of her.
      clearInterval(window.__turn);
      if (at) window.__turn = setInterval(() => { for (const m of g.monsters) if (m.type === 'quagmaw') m.yaw = Math.atan2(at[0] - m.x, at[2] - m.z) - 0.55; }, 30);
      if (!at) { g.player.yaw = Math.PI; g.cam.targetYaw = 0; g.snapCamera?.(); }
    }, { x: V.ox + lx, z: V.oz + lz, at, to });
    await snap(name);
  }
  const perf = await page.evaluate(() => { const i = window.__game.renderer.info; return { calls: i.render.calls, tris: i.render.triangles }; });
  console.log('LAST FRAME', JSON.stringify(perf));
} finally {
  if (logs.length) console.log([...new Set(logs)].slice(0, 20).join('\n'));
  await browser.close();
  await vite.close();
}
process.exit(0);
