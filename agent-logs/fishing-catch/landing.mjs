// The landing page's angler pulling one up. node landing.mjs OUT
import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate'; const OUT = process.argv[2] || '/tmp';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: 4411, strictPort: true, hmr: false } });
await vite.listen();
const b = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const p = await (await b.newContext({ viewport: { width: 480, height: 300 } })).newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await p.goto('http://127.0.0.1:4411/?debug=1&tour=1&scene=gather', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__game?.showcase?.active, null, { timeout: 60000 });
  console.log(await p.evaluate(async () => {
    const s = window.__game.showcase; const { SCENES } = await import('/src/landing/showcaseScenes.js');
    const i = SCENES.findIndex((x) => x.id === 'gather');
    if (s.index !== i) s.go(i, true); return { i, index: s.index, id: SCENES[s.index]?.id };
  }));
  await p.waitForFunction(() => window.__game.showcase.sceneState?.worker || window.__game.showcase.sceneState?.kind, null, { timeout: 20000 });
  await p.evaluate(() => { window.__game.showcase.chip('fish'); const c = document.createElement('style'); c.textContent = '*{visibility:hidden!important} body canvas{visibility:visible!important}'; document.head.append(c); });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = window.__game.showcase; window.__k = s.sceneState.kind; s.act(); });
  for (const u of [0.15, 0.5, 0.82]) {
    await p.waitForFunction((u) => (window.__game.showcase.sceneState.land || 0) >= u, u, { timeout: 40000, polling: 50 });
    await p.screenshot({ path: `${OUT}/landing-${u}.png` });
    console.log(u, await p.evaluate(() => { const st = window.__game.showcase.sceneState; const h = st.worker.h || st.worker; return [window.__k, st.land, !!h.body?.haul?.root.visible, !!h.body?.model.fishBag?.root.visible]; }));
  }
} catch (e) { console.log('ERROR', e.message.slice(0, 400)); }
await b.close(); await vite.close(); process.exit(0);
