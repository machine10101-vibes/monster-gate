// Pictures of the Last Sheaf from fixed cameras, in a local (guest) hunt: the barn gate outside, then the cellars,
// the threshing floors, the Strawlings and Grimthresh in the harvest hall. Also prints the den's triangles and meshes.
// Run: node agent-logs/sheaf-art/look.mjs <tag>   (ONLY=entry,hall to pick views; OUT=dir; WAIT=ms per view)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.env.OUT || `${ROOT}agent-logs/sheaf-art/shots`;
const TAG = process.argv[2] || 'now';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WAIT = Number(process.env.WAIT || 3500);
const PORT = 4960 + Math.floor(Math.random() * 30);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const V = (await import(`${ROOT}src/data/grimthreshDen.js`)).GRIMTHRESH_DEN;
mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, cacheDir: `${ROOT}agent-logs/sheaf-art/.vite-cache`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();
try {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', (e) => { logs.push(`PAGEERROR ${e.message}`); console.log('PAGEERROR', e.message); });
  page.on('console', (m) => { if (m.type() === 'error' && !/403|Failed to load/.test(m.text())) console.log('console:', m.text().slice(0, 300)); });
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
  console.log('started', Date.now() - t0);
  await page.evaluate(() => {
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
    const tick = g.sky.update.bind(g.sky);
    g.sky.update = (...a) => { if (window.__hour != null) g.sky.setHour?.(window.__hour); return tick(...a); };
    setInterval(() => { const p = g.player; if (p) { p.hp = p.maxHp; p.dead = false; } }, 100);
  });

  async function shoot(name, [[x, z], at, to]) {
    if (ONLY && !ONLY.some((o) => name.includes(o))) return;
    await page.evaluate(({ x, z, at, to }) => {
      const g = window.__game; const p = g.player;
      p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
      window.__cam = at ? { at, to } : null;
    }, { x, z, at, to });
    await sleep(1200);
    await page.setViewportSize({ width: 1280, height: 720 });
    await sleep(WAIT);
    await page.screenshot({ path: `${OUT}/${TAG}-${name}.jpg`, type: 'jpeg', quality: 80 });
    await page.setViewportSize({ width: 400, height: 225 });
    console.log('shot', name, Date.now() - t0);
  }

  const G = V.outer.gate;
  const gy = V.outer.y;
  await page.evaluate(() => { window.__hour = 17.5; });
  await sleep(4000);
  if (!process.env.METRICS && !process.env.INSIDE) {
    // The first picture after arriving can catch the fields before their ground is drawn: take one and throw it away.
    if (!ONLY) { await shoot('warmup', [[G.x, G.z + 9], [G.x + 9, gy + 6, G.z + 17], [G.x, gy + 2.5, G.z - 3]]); await sleep(3000); }
    await shoot('barn', [[G.x, G.z + 9], [G.x + 9, gy + 6, G.z + 17], [G.x, gy + 2.5, G.z - 3]]);
    await shoot('barn-wide', [[G.x, G.z + 9], [G.x + 15, gy + 9, G.z + 21], [G.x + 3, gy + 2, G.z - 4]]);
    await shoot('barn-left', [[G.x - 2, G.z + 8], [G.x - 14, gy + 7, G.z + 16], [G.x + 1, gy + 2.5, G.z - 4]]);
    // Round 2: what the hunter sees walking up to it, from the game's own camera.
    await shoot('barn-game', [[G.x, G.z + 7], null, null]);
    // Far enough back to see its whole outline, as a hunter coming up the lane sees it.
    await shoot('far-barn', [[G.x - 1, G.z + 12], [G.x + 13, gy + 8, G.z + 34], [G.x, gy + 5.5, G.z - 4]]);
    await shoot('far-left-barn', [[G.x + 2, G.z + 11], [G.x - 20, gy + 11, G.z + 26], [G.x, gy + 5, G.z - 5]]);
    await shoot('far-back-barn', [[G.x + 12, G.z - 4], [G.x + 24, gy + 14, G.z - 16], [G.x, gy + 3, G.z - 6]]);
    await page.evaluate(() => { window.__hour = 12; });
    await shoot('barn-noon', [[G.x, G.z + 9], [G.x + 9, gy + 6, G.z + 17], [G.x, gy + 2.5, G.z - 3]]);
    await page.evaluate(() => { window.__hour = 0; });
    await shoot('night-barn', [[G.x, G.z + 9], [G.x + 9, gy + 6, G.z + 17], [G.x, gy + 2.5, G.z - 3]]);
    await shoot('night-barn-game', [[G.x, G.z + 7], null, null]);
    await shoot('night-far-barn', [[G.x - 1, G.z + 12], [G.x + 13, gy + 8, G.z + 34], [G.x, gy + 5.5, G.z - 4]]);
  }
  // Indoors the den is lit by the hour too (half the sky's light comes down): noon for the day views, so a
  // before and an after are taken in the same light, and midnight for the night ones.
  await page.evaluate((h) => { window.__hour = h; }, Number(process.env.HOUR ?? 12));
  const info = await page.evaluate(async () => {
    const g = window.__game;
    const { enterCave } = await import('/src/world/cave.js');
    const den = g.world.grimthreshDen;
    enterCave(g, den);
    await new Promise((r) => setTimeout(r, 1500));
    // The monsters keep their posts for the pictures.
    const mine = g.monsters.filter((m) => den.contains(m.x, m.z));
    for (const m of mine) m.def = { ...m.def, aggro: 0 };
    let meshes = 0; let tris = 0; let points = 0;
    den.group.traverse((o) => {
      if (o.isPoints) points++;
      if (!o.isMesh) return;
      meshes++;
      const ge = o.geometry;
      tris += (ge.index ? ge.index.count : ge.attributes.position.count) / 3;
    });
    // The heaviest geometries: triangles each, how many times drawn, and how big, to tell which prop it is.
    const by = new Map();
    den.group.traverse((o) => {
      if (!o.isMesh) return;
      const ge = o.geometry;
      const e = by.get(ge.uuid) || { tris: Math.round((ge.index ? ge.index.count : ge.attributes.position.count) / 3), n: 0, size: '', name: o.name || o.parent?.name || '' };
      e.n += o.isInstancedMesh ? o.count : 1;
      if (!e.size) { ge.computeBoundingBox(); const b = ge.boundingBox; e.size = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((v) => v.toFixed(1)).join('x'); }
      by.set(ge.uuid, e);
    });
    const heavy = [...by.values()].sort((a, b) => b.tris * b.n - a.tris * a.n).slice(0, 16).map((e) => `${e.tris}x${e.n}=${e.tris * e.n} [${e.size}] ${e.name}`);
    let drawn = 0;
    for (const e of by.values()) drawn += e.tris * e.n;
    return { realm: g.world.realm, lights: den.lights.length, monsters: mine.length, meshes, tris, drawn, points, camY: +(g.camera.position.y - den.heightAt(den.spawn.x, den.spawn.z)).toFixed(1), heavy };
  });
  console.log('den', JSON.stringify(info, null, 1));
  if (process.env.METRICS) { await browser.close(); await vite.close(); process.exit(0); }
  const F = V.floor;
  const INSIDE = {
    // What a hunter sees on arriving, from the game's own camera.
    'entry': [[V.spawn.x, V.spawn.z + 5], [1945, F + 6.5, 1375], [1945, F + 1.5, 1358]],
    'pack': [[1946, 1364], [1950.5, F + 5.5, 1366], [1943, F + 1, 1355]],
    'floor-1': [[1928, 1338], [1937, F + 8.5, 1347], [1927, F + 0.5, 1336]],
    'floor-2': [[1960, 1310], [1968, F + 9, 1319], [1959, F + 0.5, 1308]],
    'game-way': [[1938, 1348], null, null],
    'hall': [[1945, 1262], [1945, F + 12, 1265], [1945, F + 3.5, 1226]],
    'hall-side': [[1945, 1240], [1968, F + 7, 1250], [1942, F + 4.5, 1226]],
    'boss': [[1945, 1262], [1952, F + 6.5, 1250], [1945, F + 6.2, 1234]],
    'boss-game': [[1945, 1249], null, null],
    'altar': [[1952, 1222], [1945, F + 7, 1226], [1945, F + 3.2, 1208]],
    // Round 2: the game's own camera down the whole way, on a threshing floor, at the hall's mouth and at the altar.
    'game-entry': [[V.spawn.x, V.spawn.z], null, null],
    'game-way2': [[1947, 1320], null, null],
    'game-way3': [[1961, 1295], null, null],
    'game-mouth': [[1945.5, 1273], null, null],
    'game-floor': [[1928, 1339], null, null],
    'game-altar': [[1945, 1221], null, null],
    'backdrop': [[1940, 1262], [1934, F + 8, 1256], [1948, F + 6, 1210]],
    'gallery': [[1950, 1250], [1950, F + 6, 1244], [1966, F + 5.5, 1216]],
    // The game's camera zoomed out, as a hunter fighting something twelve metres tall has it.
    'boss-zoom': [[1945, 1244], [1951, F + 33.1, 1267.4], [1945, F + 1.3, 1244]],
    'boss-near': [[1945, 1241], null, null],
  };
  for (const [name, v] of Object.entries(INSIDE)) await shoot(name, v);
  await page.evaluate(() => { window.__hour = 0; });
  for (const name of ['floor-1', 'game-way', 'hall', 'boss-game', 'game-way2', 'game-way3', 'game-floor', 'game-mouth', 'backdrop', 'boss-zoom']) await shoot(`night-${name}`, INSIDE[name]);
  if (logs.length) console.log([...new Set(logs)].slice(0, 20).join('\n'));
} finally {
  await browser.close();
  await vite.close();
}
process.exit(0);
