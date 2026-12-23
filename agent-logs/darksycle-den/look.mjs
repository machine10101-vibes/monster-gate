// Screenshots of the Darksycle Den in a local (guest) hunt: from the game's own camera as a hunter sees it, and from fixed cameras.
// Run: node agent-logs/darksycle-den/look.mjs <tag>   (ROOT=checkout to photograph; ONLY=arrive,lair; OUT=dir; WAIT=ms per view; W/H=size)
// VIEWS below hold one list for the first den (a single 40 x 32 room, `before`) and one for the winding cave (`after`); the den's size picks which.
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/darksycle-den/shots`;
const PORT = Number(process.env.PORT || 4391);
const TAG = process.argv[2] || 'now';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WAIT = Number(process.env.WAIT || 5000);
const SIZE = { width: Number(process.env.W || 1280), height: Number(process.env.H || 720) };
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
(await import('node:fs')).mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-darksycle-vite-${PORT}`, server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] }, fs: { strict: false } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const logs = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 320, height: 180 } })).newPage();
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1&hour=12`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(async () => {
    const g = window.__game;
    g.playAsGuest();
    if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  const info = await page.evaluate(async () => {
    const g = window.__game;
    const cave = g.world.cave;
    const orig = g.renderer.render.bind(g.renderer);
    window.__draw = false;
    g.renderer.render = (scene, cam) => {
      if (!window.__draw) return undefined;
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    const assign = g.sky.assignTorchLights.bind(g.sky);
    g.sky.assignTorchLights = (l, x, z) => (window.__cam ? assign(l, window.__cam.to[0], window.__cam.to[2]) : assign(l, x, z));
    const tick = g.sky.update.bind(g.sky);
    g.sky.update = (...a) => { const r = tick(...a); if (window.__open) { g.sky.fog.near = 900; g.sky.fog.far = 1600; g.sky.hemi.intensity = 1.5; g.sky.sun.intensity = 1.2; } return r; };
    const { enterCave } = await import('/src/world/cave.js');
    enterCave(g, cave);
    await new Promise((r) => setTimeout(r, 1200));
    // The hunter is here to be looked past: nothing kills them, and the dragon stays where it lies unless a view asks for the fight.
    setInterval(() => {
      const p = g.player; p.hp = p.maxHp; p.dead = false;
      if (window.__at) { p.pos.x = window.__at[0]; p.pos.z = window.__at[1]; p.pos.y = g.world.heightAt(...window.__at); p.vel?.set?.(0, 0, 0); p.knock?.set?.(0, 0, 0); if (window.__yaw != null) p.yaw = window.__yaw; }
    }, 30);
    return { w: cave.w, d: cave.d, spawn: cave.spawn, nest: cave.nest, origin: cave.origin, name: cave.name, lights: cave.lights.length,
      mobs: g.monsters.filter((m) => cave.contains(m.x, m.z)).map((m) => `${m.type}@${m.x.toFixed(0)},${m.z.toFixed(0)}`) };
  });
  console.log(JSON.stringify(info));
  const { x: ox, z: oz } = info.origin;
  const A = (x, z) => [ox + x, oz + z];
  const C = (x, y, z) => [ox + x, y, oz + z];
  // [hunter, camera at, camera to, hud?]; a null camera is the game's own.
  const BEFORE = {
    arrive: { at: [info.spawn.x, info.spawn.z], own: true, hud: true },
    look: { at: [info.spawn.x, info.spawn.z], cam: [C(20, 9.6, 33), C(20, 3, 12)] },
    lair: { at: A(20, 21), cam: [C(20, 8, 27), C(20, 4.5, 8)] },
    dragon: { at: A(14, 18), cam: [C(27, 5.6, 19), C(20, 4.6, 9.5)] },
    corner: { at: A(8, 24), cam: [C(33, 9, 26), C(12, 3, 10)] },
    top: { at: [info.spawn.x, info.spawn.z], cam: [C(info.w / 2, 46, info.d / 2 + 0.01), C(info.w / 2, 0, info.d / 2)], open: true },
  };
  const AFTER = (await import(`${ROOT}/agent-logs/darksycle-den/views.mjs`).catch(() => ({ default: () => ({}) }))).default({ info, A, C });
  const views = info.d < 60 ? BEFORE : AFTER;
  for (const [name, v] of Object.entries(views)) {
    if (ONLY && !ONLY.some((o) => name === o || (o.endsWith('*') && name.startsWith(o.slice(0, -1))))) continue;
    await page.evaluate((v) => {
      const g = window.__game;
      window.__at = v.at; window.__yaw = v.yaw ?? Math.PI; window.__open = !!v.open;
      window.__cam = v.cam ? { at: v.cam[0], to: v.cam[1] } : null;
      const p = g.player; p.pos.x = v.at[0]; p.pos.z = v.at[1]; p.pos.y = g.world.heightAt(...v.at);
      if (v.turn != null) { g.cam.targetYaw = v.turn; g.cam.yaw = v.turn; }
      g.setPhotoMode?.(!v.hud);
      for (const m of g.monsters) if (v.calm !== false) { m.hp = m.maxHp; }
      g.snapCamera();
    }, v);
    await sleep(v.settle ?? 1200);
    await page.evaluate(() => { window.__draw = true; window.__game.snapCamera(); });
    await page.setViewportSize(SIZE);
    await sleep(v.wait ?? WAIT);
    await page.screenshot({ path: `${OUT}/${TAG}-${name}.jpg`, type: 'jpeg', quality: 86, timeout: 180000 });
    const cost = await page.evaluate(() => { const i = window.__game.renderer.info.render; return `${i.calls} calls, ${(i.triangles / 1000).toFixed(0)}k tris`; });
    await page.setViewportSize({ width: 320, height: 180 });
    await page.evaluate(() => { window.__draw = false; });
    console.log('shot', name, cost);
  }
} finally {
  if (logs.length) console.log([...new Set(logs)].slice(0, 20).join('\n'));
  await browser.close();
  await vite.close();
}
process.exit(0);
