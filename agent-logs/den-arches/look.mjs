// Pictures along the ways of Sobekar's, Velthra's and Morrowgaunt's dens, in a local (guest) hunt, from the game's own camera.
// Run: node agent-logs/den-arches/look.mjs <sobekar|velthra|morrowgaunt> <tag>   (ONLY=way1,span1; OUT=dir; WAIT=ms a view; ROOT=another checkout)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = (process.env.ROOT || fileURLToPath(new URL('../..', import.meta.url))).replace(/\/$/, '');
const DEN = process.argv[2];
const TAG = process.argv[3] || 'now';
const OUT = process.env.OUT || `${ROOT}/agent-logs/den-arches/shots`;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WAIT = Number(process.env.WAIT || 2500);
const PORT = 4700 + Math.floor(Math.random() * 250);
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const SHORT = DEN === 'morrowgaunt' ? 'morrow' : DEN; // the name its layout and the world use
const V = (await import(`${ROOT}/src/data/${DEN}Den.js`))[`${SHORT.toUpperCase()}_DEN`];
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, cacheDir: `${ROOT}/.vite-arches`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, fs: { strict: false }, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const logs = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 400, height: 225 } })).newPage();
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1&hour=12`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(() => {
    const g = window.__game;
    if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  // Every arch of the den, and which way its two feet lie from the middle of the way.
  const arches = await page.evaluate(async (d) => {
    const g = window.__game;
    g.setPhotoMode?.(true);
    const orig = g.renderer.render.bind(g.renderer);
    g.renderer.render = (scene, cam) => {
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    const tick = g.sky.update.bind(g.sky);
    g.sky.update = (...a) => { g.sky.setHour?.(12); return tick(...a); };
    setInterval(() => { const p = g.player; if (p) { p.hp = p.maxHp; p.dead = false; } }, 100);
    const den = g.world[`${d}Den`];
    const { enterCave } = await import('/src/world/cave.js');
    enterCave(g, den);
    den.cool = 1e9; // stay in, however close a view stands to the exit gate
    setInterval(() => { den.cool = 1e9; }, 200);
    await new Promise((r) => setTimeout(r, 1200));
    return den.group.children.filter((o) => /-(arch|trilithon)$/.test(o.name)).map((o) => [o.position.x, o.position.z, o.rotation.y]);
  }, SHORT);
  console.log('ARCHES', JSON.stringify(arches.map(([x, z, r]) => [+(x - V.ox).toFixed(1), +(z - V.oz).toFixed(1), +r.toFixed(2)])));
  // Arrive: where a hunter first stands, and exit: turned round to face the exit gate (the camera on its near side).
  // Near and under: the hunter 5 m short of an arch, and 3 m past it. On the way: the hunter stands on each stretch, seen by the follow camera. Span: a fixed camera on the way itself,
  // looking at an arch from 12 m off along the path.
  const SP = [V.spawn.x - V.ox, V.spawn.z - V.oz];
  const VIEWS = { arrive: [SP, null, null], exit: [[SP[0], SP[1] - 6], null, null, 0] };
  V.path.slice(0, -1).forEach(([ax, az], k) => {
    const [bx, bz] = V.path[k + 1];
    VIEWS[`way${k}`] = [[(ax + bx) / 2, (az + bz) / 2], null, null];
  });
  arches.forEach(([x, z], k) => {
    let best = null;
    V.path.slice(0, -1).forEach(([ax, az], i) => {
      const [bx, bz] = V.path[i + 1];
      const l = Math.hypot(bx - ax, bz - az);
      const u = [(bx - ax) / l, (bz - az) / l];
      const t = Math.max(0, Math.min(l, (x - V.ox - ax) * u[0] + (z - V.oz - az) * u[1]));
      const off = Math.hypot(x - V.ox - ax - u[0] * t, z - V.oz - az - u[1] * t);
      if (!best || off < best.off) best = { off, u };
    });
    const { u } = best;
    VIEWS[`near${k}`] = [[x - V.ox - u[0] * 5, z - V.oz - u[1] * 5], null, null];
    VIEWS[`past${k}`] = [[x - V.ox + u[0] * 3, z - V.oz + u[1] * 3], null, null];
    const F = V.floor ?? 1.7;
    VIEWS[`span${k}`] = [[x - V.ox - u[0] * 11, z - V.oz - u[1] * 11], [x - u[0] * 13, F + 5, z - u[1] * 13], [x, F + 4, z]];
  });
  for (const [name, [[lx, lz], at, to, yaw = Math.PI]] of Object.entries(VIEWS)) {
    if (ONLY && !ONLY.includes(name)) continue;
    await page.evaluate(({ x, z, at, to, yaw }) => {
      const g = window.__game; const p = g.player;
      p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
      window.__cam = at ? { at, to } : null;
      g.player.yaw = yaw; g.cam.targetYaw = yaw - Math.PI; g.snapCamera?.();
    }, { x: V.ox + lx, z: V.oz + lz, at, to, yaw });
    await sleep(800);
    await page.setViewportSize({ width: 1280, height: 720 });
    await sleep(WAIT);
    await page.screenshot({ path: `${OUT}/${TAG}-${DEN}-${name}.jpg`, type: 'jpeg', quality: 80, timeout: 180000 });
    await page.setViewportSize({ width: 400, height: 225 });
    console.log('shot', name);
  }
} finally {
  if (logs.length) console.log([...new Set(logs)].slice(0, 20).join('\n'));
  await browser.close();
  await vite.close();
}
process.exit(0);
