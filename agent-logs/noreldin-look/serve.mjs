// A long-lived photo session of the real game, for looking over Noreldin without reloading for every picture.
// Run: node agent-logs/noreldin-look/serve.mjs   (PORT=4390 control, VITE=4391)
// Then: curl -s localhost:4390/shot -d '{"stand":[72,72],"at":[72,60,150],"to":[72,72],"out":"/abs/a.jpg"}'
//       curl -s localhost:4390/eval -d 'return window.__game.world.lands.length'
import { createRequire } from 'node:module';
import http from 'node:http';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const PORT = Number(process.env.PORT || 4390);
const VITE = Number(process.env.VITE || 4391);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const t0 = Date.now();
const say = (...a) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s]`, ...a);

// Every prop the world places is noted as it goes down (dev server only; nothing in the game's files changes).
const placeLog = {
  name: 'place-log',
  transform(code, id) {
    if (!id.endsWith('/src/world/world.js')) return null;
    const hook = "place(parts, x, y, z, rotY = 0, scale = 1, opts = {}) {";
    if (!code.includes(hook)) throw new Error('place() not found');
    return code.replace(hook, hook + "\n    if (Array.isArray(parts)) { const L = (globalThis.__placed ||= []); const S = (globalThis.__placeSrc ||= new Map()); if (!S.has(parts)) S.set(parts, (new Error().stack || '').split('\\n').slice(2, 6).map((s) => s.replace(/^.*\\/src\\//, '').replace(/\\?[^:]*:/, ':').replace(/\\)$/, '')).join(' < ')); L.push([parts, x, y, z, rotY, scale, opts.scaleY ?? scale, opts.detail ? 1 : 0]); }");
  },
};
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', plugins: [placeLog], server: { host: '127.0.0.1', port: VITE, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SMALL = { width: 240, height: 135 };
const ctx = await browser.newContext({ viewport: SMALL });
const page = await ctx.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' || /MG /.test(m.text())) logs.push(`${m.type()} ${m.text()}`.slice(0, 300)); });
await page.addInitScript((q) => { localStorage.setItem('mg-quality', q); localStorage.setItem('mg-quality-choice-v2', '1'); }, process.env.QUALITY || 'high');
await page.goto(`http://127.0.0.1:${VITE}/?debug=1&photo=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 300000 });
say('loaded');
await page.evaluate(() => window.__game.playAsGuest());
await page.evaluate(async () => {
  const g = window.__game;
  if (!g.roster.chars.length) g.roster.create({ name: 'Look', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
  const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
});
await page.waitForFunction(() => window.__game?.started, null, { timeout: 180000 });
await page.evaluate(() => {
  const g = window.__game; const w = g.world;
  g.setPhotoMode?.(true);
  window.__hour = 13;
  for (const den of w.dens || []) den.cool = 1e9;
  const setHour = g.sky.setHour.bind(g.sky);
  g.sky.setHour = () => setHour(window.__hour);
  const vd = g.viewDistance.bind(g);
  g.viewDistance = () => window.__viewR || vd();
  const ud = w.updateDetail.bind(w);
  w.updateDetail = (x, z, r, f) => ud(x, z, window.__viewR || r, f);
  const orig = g.renderer.render.bind(g.renderer);
  g.renderer.render = (scene, cam) => {
    const c = window.__cam;
    if (c && cam === g.camera) {
      cam.position.set(...c.at); cam.up.set(0, 1, 0); cam.lookAt(...c.to);
      if (c.far) { cam.far = c.far + 60; cam.updateProjectionMatrix(); if (scene.fog) { scene.fog.near = c.far * 0.72; scene.fog.far = c.far; } }
      cam.updateMatrixWorld(true);
    }
    const out = orig(scene, cam);
    if (cam === g.camera) window.__frames = (window.__frames || 0) + 1;
    return out;
  };
  const st = document.createElement('style'); g.renderer.domElement.dataset.main = '1';
  st.textContent = '*{visibility:hidden!important} canvas[data-main]{visibility:visible!important}'; document.head.append(st);
  // Ground or water level, whichever is higher: what a camera height is measured from.
  window.__top = (x, z) => { const h = w.heightAt(x, z); return Math.max(h, h + w.waterDepthAt(x, z)); };
  window.__prep = ({ stand, at, to, r, far, hour, hide }) => {
    const p = g.player;
    if (hour != null) window.__hour = hour;
    p.pos.x = stand[0]; p.pos.z = stand[1]; p.pos.y = w.heightAt(stand[0], stand[1]); p.vel?.set?.(0, 0, 0);
    // A view point on a monster gate must not take the hunter into its den.
    for (const den of w.dens || []) den.cool = 1e9;
    if (p.obj) p.obj.visible = !hide;
    window.__viewR = r || null;
    g._streamX = null;
    w.streamAround(stand[0], stand[1], r || g.viewDistance(), 1e6);
    w.updateDetail(stand[0], stand[1], r, true);
    window.__cam = { at: [at[0], window.__top(at[0], at[2]) + at[1], at[2]], to: [to[0], window.__top(to[0], to[to.length - 1]) + (to.length === 3 ? to[1] : 1), to[to.length - 1]], far: far || null };
    return window.__frames || 0;
  };
});
say('in world');
const frames = (n, from) => page.waitForFunction(([n, from]) => (window.__frames || 0) >= from + n, [n, from], { timeout: 120000, polling: 100 });
let busy = Promise.resolve(); let idle = null;
const shot = async (o) => {
  clearTimeout(idle);
  const W = o.w || 960; const H = o.h || 540;
  await page.setViewportSize({ width: W, height: H });
  const f0 = await page.evaluate((o) => window.__prep(o), o);
  await frames(o.frames || 3, f0);
  await page.screenshot({ path: o.out, type: o.out.endsWith('.png') ? 'png' : 'jpeg', ...(o.out.endsWith('.png') ? {} : { quality: o.quality || 82 }) });
  idle = setTimeout(() => page.setViewportSize(SMALL).catch(() => {}), 15000);
  return { ok: true, out: o.out };
};
http.createServer((rq, rs) => {
  let body = '';
  rq.on('data', (d) => { body += d; });
  rq.on('end', () => {
    busy = busy.then(async () => {
      try {
        let out;
        if (rq.url === '/shot') out = await shot(JSON.parse(body));
        else if (rq.url === '/shots') { out = []; for (const o of JSON.parse(body)) out.push(await shot(o)); }
        else if (rq.url === '/eval') out = await page.evaluate(`(async () => { ${body} })()`);
        else if (rq.url === '/logs') out = [...new Set(logs)].slice(-40);
        else if (rq.url === '/quit') { rs.end('bye'); await browser.close(); await vite.close(); process.exit(0); }
        rs.end(JSON.stringify(out ?? null));
      } catch (e) { rs.statusCode = 500; rs.end(String(e?.stack || e).slice(0, 2000)); }
    });
  });
}).listen(PORT, '127.0.0.1', () => say('ready on', PORT));
