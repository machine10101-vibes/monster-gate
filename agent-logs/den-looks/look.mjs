// Screenshots of a den in a local (guest) hunt: from the game's own camera as a hunter sees it, and from fixed cameras.
// Run: DEN=varkarn|titanfold|emberdeep|tide|sobekar|morrowgaunt|bellwarden|velthra|skyrend|quagmaw|grimthresh node agent-logs/den-looks/look.mjs <tag>
// ROOT=checkout to photograph; HUD=1 keeps the health bars; BARE=1 leaves its monsters out; ONLY=arrive,boss; OUT=dir; WAIT=ms per view; W/H=size; PORT; HOUR=0..24 holds the hour, for a den under the open sky. The views are in views.mjs beside this file.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const HERE = new URL('.', import.meta.url).pathname;
const ROOT = process.env.ROOT || new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const DEN = process.env.DEN || 'varkarn';
const OUT = process.env.OUT || `${HERE}shots`;
const PORT = Number(process.env.PORT || 4391);
const TAG = process.argv[2] || 'now';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WAIT = Number(process.env.WAIT || 5000);
const HOUR = process.env.HOUR ? Number(process.env.HOUR) : null;
const SIZE = { width: Number(process.env.W || 1280), height: Number(process.env.H || 720) };
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const views = (await import(`${HERE}views.mjs`)).default[DEN];
mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-den-vite-${PORT}`, server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] }, fs: { strict: false } } });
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
  const info = await page.evaluate(async ([DEN, HOUR, BARE]) => {
    const g = window.__game;
    if (HOUR !== null) {
      const set = g.sky.setHour.bind(g.sky);
      g.sky.setHour = () => set(HOUR);
    }
    const den = g.world.dens.find((d) => d.kind === DEN);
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
    // The den draws only what its camera can see, so it must be told of ours before the frame is drawn.
    const live = den.update.bind(den);
    den.update = (dt, at, game) => {
      const c = window.__cam;
      if (c) { g.camera.position.set(...c.at); g.camera.lookAt(...c.to); }
      live(dt, at, game);
    };
    const { enterCave } = await import('/src/world/cave.js');
    const t0 = performance.now();
    if (BARE) { den.prepare?.(); den.posts.length = 0; }
    enterCave(g, den);
    const built = Math.round(performance.now() - t0);
    await new Promise((r) => setTimeout(r, 1200));
    // The hunter is here to be looked past: nothing kills them, no gate holds them, and everything stays at its post.
    for (const w of den.wards || []) w.half = -1;
    const home = new Map();
    setInterval(() => {
      const p = g.player; p.hp = p.maxHp; p.dead = false;
      if (window.__at) { p.pos.x = window.__at[0]; p.pos.z = window.__at[1]; p.pos.y = g.world.heightAt(...window.__at); p.vel?.set?.(0, 0, 0); p.knock?.set?.(0, 0, 0); if (window.__yaw != null) p.yaw = window.__yaw; }
      for (const m of g.monsters) {
        if (!den.contains(m.x, m.z)) continue;
        if (!home.has(m)) home.set(m, [m.x, m.z]);
        [m.x, m.z] = home.get(m);
        if (m.state !== 'idle') m.state = 'idle';
      }
    }, 30);
    return { w: den.w, d: den.d, spawn: den.spawn, nest: den.nest, origin: den.origin, name: den.name, lights: den.lights.length, builtMs: built,
      mobs: g.monsters.filter((m) => den.contains(m.x, m.z)).length };
  }, [DEN, HOUR, !!process.env.BARE]);
  console.log(JSON.stringify(info));
  const { x: ox, z: oz } = info.origin;
  for (const [name, v] of Object.entries(views)) {
    if (ONLY && !ONLY.some((o) => name === o || (o.endsWith('*') && name.startsWith(o.slice(0, -1))))) continue;
    if (process.env.HUD) v.hud = true;
    const at = v.at ? [ox + v.at[0], oz + v.at[1]] : [info.spawn.x, info.spawn.z];
    const cam = v.cam ? v.cam.map(([x, y, z]) => [ox + x, y, oz + z]) : null;
    await page.evaluate(({ v, at, cam }) => {
      const g = window.__game;
      window.__at = at; window.__yaw = v.yaw ?? Math.PI; window.__open = !!v.open;
      window.__cam = cam ? { at: cam[0], to: cam[1] } : null;
      const p = g.player; p.pos.x = at[0]; p.pos.z = at[1]; p.pos.y = g.world.heightAt(...at);
      if (v.turn != null) { g.cam.targetYaw = v.turn; g.cam.yaw = v.turn; }
      g.setPhotoMode?.(!v.hud);
      g.snapCamera();
    }, { v, at, cam });
    await sleep(v.settle ?? 1200);
    await page.evaluate(() => { window.__draw = true; window.__game.snapCamera(); });
    await page.setViewportSize(SIZE);
    await sleep(v.wait ?? WAIT);
    await page.screenshot({ path: `${OUT}/${TAG}-${DEN}-${name}.jpg`, type: 'jpeg', quality: 86, timeout: 180000 });
    const cost = await page.evaluate(() => { const i = window.__game.renderer.info.render; return `${i.calls} calls, ${(i.triangles / 1000).toFixed(0)}k tris`; });
    await page.setViewportSize({ width: 320, height: 180 });
    await page.evaluate(() => { window.__draw = false; });
    console.log('shot', DEN, name, cost);
  }
} finally {
  if (logs.length) console.log([...new Set(logs)].slice(0, 20).join('\n'));
  else console.log('no console errors');
  await browser.close();
  await vite.close();
}
process.exit(0);
