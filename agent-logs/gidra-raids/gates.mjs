// Pictures of the three raid gates on Gidra, in the game itself. Run: OUT=dir ONLY=prismvault,jadecourt PORT=4393 node agent-logs/gidra-raids/gates.mjs <tag>
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const OUT = process.env.OUT || `${ROOT}/agent-logs/gidra-raids/shots`;
const PORT = Number(process.env.PORT || 4393);
const TAG = process.argv[2] || 'gate';
const ONLY = process.env.ONLY?.split(',');
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { CAS_DENS } = await import(`${ROOT}/src/data/casindoraDens.js`);
mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-den-vite-4391`, server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const logs = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 320, height: 180 } })).newPage();
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall/.test(m.text())) logs.push(m.text()); });
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1&hour=${process.env.HOUR || 12}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 90000 });
  await page.evaluate(async () => {
    const g = window.__game;
    g.playAsGuest();
    if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 60000 });
  await page.evaluate(async () => {
    const g = window.__game;
    const orig = g.renderer.render.bind(g.renderer);
    window.__draw = false;
    g.renderer.render = (scene, cam) => {
      if (!window.__draw) return undefined;
      if (window.__cam && cam === g.camera) { cam.position.set(...window.__cam.at); cam.lookAt(...window.__cam.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    await g.world.raise('gidra', { slice: 30 });
    g.continentRaised();
  });
  for (const [id, den] of Object.entries(CAS_DENS)) {
    if (!den.raid || (ONLY && !ONLY.includes(id))) continue;
    const { gate, y } = process.env.AT ? { gate: { x: Number(process.env.AT.split(',')[0]), z: Number(process.env.AT.split(',')[1]) }, y: Number(process.env.AT.split(',')[2]) } : den.outer;
    const views = { front: [[2, 4.4, 27], [0, 5.4, 0]], side: [[17, 9, 22], [0, 4.6, 0]] };
    for (const [name, [at, to]] of Object.entries(views)) {
      await page.evaluate(({ gate, y, at, to }) => {
        const g = window.__game;
        window.__cam = { at: [gate.x + at[0], y + at[1], gate.z + at[2]], to: [gate.x + to[0], y + to[1], gate.z + to[2]] };
        g.player.pos.x = gate.x - 2; g.player.pos.z = gate.z + 9; g.player.pos.y = y; g.player.yaw = Math.PI;
        g.setPhotoMode?.(true);
        g.snapCamera();
      }, { gate, y, at, to });
      await sleep(name === 'front' ? 6000 : 300);
      await page.evaluate(() => { window.__draw = true; });
      await page.setViewportSize({ width: 1280, height: 720 });
      await sleep(900);
      await page.screenshot({ path: `${OUT}/${TAG}-${id}-${name}.jpg`, type: 'jpeg', quality: 86, timeout: 60000 });
      const cost = await page.evaluate(() => { const i = window.__game.renderer.info.render; return `${i.calls} calls, ${(i.triangles / 1000).toFixed(0)}k tris, player y ${window.__game.player.pos.y.toFixed(2)}`; });
      await page.setViewportSize({ width: 320, height: 180 });
      await page.evaluate(() => { window.__draw = false; });
      console.log('shot', id, name, cost);
    }
  }
} finally {
  console.log(logs.length ? [...new Set(logs)].slice(0, 12).join('\n') : 'no console errors');
  await browser.close();
  await vite.close();
}
process.exit(0);
