// The two gates of the great instances out in the world, from the game's own camera and from above.
// W=960 H=540 PORT=4393 HOUR=15 node agent-logs/great-instances/gates.mjs <outdir> [hollowmere,loomdeep]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const [OUT = '/tmp', KINDS = 'hollowmere,loomdeep'] = process.argv.slice(2);
const PORT = Number(process.env.PORT || 4393);
const SIZE = { width: Number(process.env.W || 960), height: Number(process.env.H || 540) };
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-den-vite-${PORT}`, server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] }, fs: { strict: false } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 320, height: 180 } })).newPage();
  page.on('pageerror', (e) => console.log(`PAGEERROR ${e.message}`));
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1&hour=${process.env.HOUR || 15}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 100000 });
  await page.evaluate(() => {
    const g = window.__game;
    g.playAsGuest();
    if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 60000 });
  await page.evaluate(() => {
    const g = window.__game;
    const orig = g.renderer.render.bind(g.renderer);
    window.__draw = false;
    g.renderer.render = (scene, cam) => {
      if (!window.__draw) return undefined;
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
  });
  for (const kind of KINDS.split(',')) {
    const at = await page.evaluate(async (kind) => {
      const g = window.__game;
      const { CAS_DENS } = await import('/src/data/casindoraDens.js');
      const o = CAS_DENS[kind].outer;
      const p = g.player.pos || g.player.position;
      p.x = o.landing.x; p.z = o.landing.z + 4; p.y = o.y;
      g.player.hp = 1e6;
      return { gate: o.gate, y: o.y };
    }, kind);
    await page.waitForTimeout(6000);
    const { gate, y } = at;
    for (const [tag, cam] of [['play', null], ['over', [[gate.x + 19, y + 17, gate.z + 27], [gate.x, y + 1, gate.z - 6]]], ['back', [[gate.x - 24, y + 12, gate.z - 20], [gate.x, y + 2, gate.z - 4]]]]) {
      await page.setViewportSize(SIZE);
      await page.evaluate((cam) => { window.__cam = cam ? { at: cam[0], to: cam[1] } : null; window.__draw = true; }, cam);
      await page.waitForTimeout(2200);
      const info = await page.evaluate(() => { const r = window.__game.renderer.info.render; return `${r.calls} calls, ${Math.round(r.triangles / 1000)}k tris`; });
      await page.screenshot({ path: `${OUT}/gate-${kind}-${tag}.jpg`, type: 'jpeg', quality: 88 });
      await page.evaluate(() => { window.__draw = false; });
      await page.setViewportSize({ width: 320, height: 180 });
      console.log(kind, tag, info);
    }
  }
} finally { await browser.close(); await vite.close(); }
