// Every dock in the game, in the running game. node agent-logs/docks/look.mjs OUT TAG [name,name]  (HOUR=21 for night)
import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate';
const [OUT = '/tmp', TAG = 'shot', ONLY = ''] = process.argv.slice(2);
const PORT = Number(process.env.PORT || 4371);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const T0 = Date.now();
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', cacheDir: `/tmp/vite-docks-${PORT}`, server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 320, height: 180 } })).newPage();
const logs = new Set();
page.on('pageerror', (e) => logs.add(`PAGEERROR ${e.message}`));
await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
await page.evaluate(() => window.__game.playAsGuest());
await page.evaluate((hour) => {
  const g = window.__game;
  if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
  const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  const setHour = g.sky.setHour.bind(g.sky); g.sky.setHour = () => setHour(hour);
  const orig = g.renderer.render.bind(g.renderer);
  g.renderer.render = (scene, cam) => {
    const v = window.__cam;
    if (window.__draw === false) return undefined;
    if (v && cam === g.camera) { cam.position.set(...v.at); cam.lookAt(...v.to); cam.updateMatrixWorld(true); }
    return orig(scene, cam);
  };
}, Number(process.env.HOUR || 11));
await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
await page.evaluate(() => { window.__game.setPhotoMode?.(true); });
// name: [stand x, z] [camera x, y, z] [look at x, y, z], in the world. Casindora's landings are found when their tile loads.
const VIEWS = {
  lake: [[60, 101], [50, 5.5, 108], [60, 1, 101]],
  'lake-shore': [[64, 101], [70.5, 4, 106], [58, 1, 100.5]],
  'windward-1': [[690, -493.5], [668, 9, -486], [695, 1, -494]],
  'windward-2': [[700, -477.5], [708, 6, -466], [694, 1, -478]],
  'windward-head': [[708, -461.5], [722, 5, -453], [706, 1, -462]],
};
await page.evaluate(async () => { const { FALENSTINE_WORLD } = await import('/src/data/falenstine.js').catch(() => ({})); void FALENSTINE_WORLD; });
const found = await page.evaluate(async () => {
  const g = window.__game; const f = await import('/src/data/falenstine.js'); const { CAS_WAYPOINTS } = await import('/src/data/casindora.js').catch(() => ({})); void CAS_WAYPOINTS;
  return { piers: g.world.jungle.piers.map((p) => [p.x, p.z0, p.z1, !!p.fishing]), fal: (() => { const o = f.worldOf(0, 0); return [o.x, o.z]; })(), ship: f.FALENSTINE.ship };
});
found.piers.forEach(([x, z0, z1, fishing], i) => {
  VIEWS[`pirate-${i}`] = [[x, z0 + 14], [x - 11, 7, z0 + 4], [x + 1, 1, z0 + 22]];
  VIEWS[`pirate-${i}-end`] = [[x, z1 - 8], [x + (fishing ? -13 : 8), 6, z1 + 8], [x, 1, z1 - 7]];
});
const F = (x, y, z) => [found.fal[0] + x, y, found.fal[1] + z];
VIEWS['falenstine-quay'] = [[found.fal[0] + 172, found.fal[1] + 200], F(178, 9, 178), F(165, 1, 204)];
VIEWS['falenstine-gangway'] = [[found.fal[0] + 172, found.fal[1] + found.ship.z], F(177, 5, found.ship.z + 9), F(166, 2.4, found.ship.z)];
VIEWS['falenstine-west'] = [[found.fal[0] + 87, found.fal[1] + 200], F(100, 6, 214), F(88, 1, 196)];
VIEWS['falenstine-basin'] = [[found.fal[0] + 130, found.fal[1] + 172], F(130, 16, 228), F(130, 1, 176)];
const { pads } = await page.evaluate(async () => {
  const c = await import('/src/data/casindora.js'); const out = [];
  for (const id of ['glasmere-landing', 'gullhaven', 'saltmere']) { const p = (c.CAS_PADS || Object.values(c).filter(Array.isArray).flat()).find((q) => q?.id === id && q.u); const t = c.CAS_TILE || 128; out.push([id, 1472 + 0, p.u, p.v, t]); }
  return { pads: out };
});
if (process.env.VIEWS) Object.assign(VIEWS, JSON.parse(process.env.VIEWS));
const pick = (only) => [...Object.keys(VIEWS), ...pads.flatMap(([id]) => [`cas-${id}`, `cas-${id}-end`])].filter((n) => !only || only.split(',').some((o) => n.startsWith(o)));
console.log('ready', Math.round((Date.now() - T0) / 1000), 's');
let lastPad = '';
const shoot = async (names, tag) => { for (const name of names) {
  let view = VIEWS[name];
  const pad = pads.find(([id]) => name.startsWith(`cas-${id}`));
  if (pad) {
    if (lastPad !== pad[0]) {
      lastPad = pad[0];
      const at = await page.evaluate(async (id) => { const c = await import('/src/data/casindoraFishing.js'); void c; const t = await import('/src/world/casindoraTerrain.js'); const plan = window.__game.world.casindora?.plan || t.casPlan?.(); const p = plan?.pads?.find?.((q) => q.id === id); const { CAS_ORIGIN: C0 } = await import('/src/data/casindora.js'); const w = p && { x: C0.x + (p.x0 + p.x1) / 2, z: C0.z + (p.z0 + p.z1) / 2 }; const { COVE_LANDINGS } = await import('/src/world/casindoraJetty.js'); const cove = COVE_LANDINGS.find((q) => q.id === id); if (cove) { w.x = C0.x + cove.X; w.z = C0.z + cove.Z; } const g = window.__game; if (w) { g.player.pos.set(w.x, 8, w.z); } return { w }; }, pad[0]);
      console.log(pad[0], JSON.stringify(at));
      await page.waitForFunction((id) => (window.__game.world.casindora?.jetties || []).some((d) => (d[0] || d.id) === id), pad[0], { timeout: 60000 }).catch(() => console.log('no dock found', pad[0]));
      await page.waitForTimeout(2500);
    }
    const d = await page.evaluate((id) => { const all = (window.__game.world.casindora?.jetties || []).map((q) => (Array.isArray(q) ? q : [q.id, q.x, q.z, q.a, q.w])); return all.filter((q) => q[0] === id); }, pad[0]);
    if (!d.length) continue;
    console.log(JSON.stringify(d));
    const [, x, z, a, w] = d.at(-1); const c = Math.cos(a), s = Math.sin(a);
    const P = (along, off, y) => [x + c * along - s * off, w + y, z + s * along + c * off];
    view = name.endsWith('-end') ? [[x + c * 3, z + s * 3], P(17, 8, 4.5), P(4, -3, 0)] : [[x + c * 3, z + s * 3], P(-7, 9, 6), P(6, -2, 0)];
  }
  const info = await page.evaluate(([stand, at, to]) => { const g = window.__game; const p = g.player; p.pos.set(stand[0], g.world.heightAt(stand[0], stand[1]), stand[1]); p.vel?.set?.(0, 0, 0); window.__cam = { at, to }; window.__draw = true; return +p.pos.y.toFixed(2); }, view);
  await page.waitForTimeout(1500);
  await page.setViewportSize({ width: 1120, height: 630 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: `${OUT}/${tag}-${name}.jpg`, type: 'jpeg', quality: 82 });
  await page.setViewportSize({ width: 320, height: 180 });
  console.log('shot', name, 'stands at', info);
} };
if (!process.env.SERVE) await shoot(pick(ONLY), TAG);
else {
  // The world takes a minute to load: stay up and answer requests, each a JSON file { only, tag, views, js } at SERVE.
  const { existsSync, readFileSync, rmSync, writeFileSync } = await import('node:fs');
  for (;;) {
    await new Promise((r) => setTimeout(r, 200));
    if (!existsSync(process.env.SERVE)) continue;
    const q = JSON.parse(readFileSync(process.env.SERVE, 'utf8'));
    rmSync(process.env.SERVE);
    if (q.quit) break;
    let out = null;
    try {
      if (q.js) out = await page.evaluate(q.js);
      if (q.views) Object.assign(VIEWS, q.views);
      if (q.only) await shoot(pick(q.only), q.tag || TAG);
    } catch (e) { out = String(e); }
    writeFileSync(`${process.env.SERVE}.done`, JSON.stringify({ out, errors: [...logs] }));
  }
}
if (logs.size) console.log([...logs].slice(0, 8).join('\n'));
await browser.close(); await vite.close(); process.exit(0);
