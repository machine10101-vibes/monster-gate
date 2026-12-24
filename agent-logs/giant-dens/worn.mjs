// Both dens' gear worn by a hunter in the running game (guest hunt), and the menus that draw it.
// Run: OUT=dir node agent-logs/giant-dens/worn.mjs
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/giant-dens/shots`;
const DEN = process.env.DEN || 'titanfold';
const PORT = Number(process.env.PORT || 4381);
const TAG = process.argv[2] || DEN;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const WAIT = Number(process.env.WAIT || 7000);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const V = (await import(`${ROOT}/src/data/casindoraDens.js`)).CAS_DENS[DEN];
(await import('node:fs')).mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
const page = await ctx.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') logs.push(`${m.type()} ${m.text()}`); });
await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1&hour=${process.env.HOUR || 12}`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
await page.evaluate(() => window.__game.playAsGuest());
await page.evaluate(async () => {
  const g = window.__game;
  if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
  const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
});
await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
await page.evaluate(() => {
  const g = window.__game;
  g.setPhotoMode?.(true);
  const orig = g.renderer.render.bind(g.renderer);
  g.renderer.render = (scene, cam) => {
    const c = window.__cam;
    if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
    return orig(scene, cam);
  };
  // The three torch lights follow what the camera looks at, as they would a hunter standing there.
  const assign = g.sky.assignTorchLights.bind(g.sky);
  g.sky.assignTorchLights = (lights, x, z) => (window.__cam ? assign(lights, window.__cam.to[0], window.__cam.to[2]) : assign(lights, x, z));
  // Noon outside, and the whole delve at once in the view from above.
  const tick = g.sky.update.bind(g.sky);
  const HOUR = Number(new URLSearchParams(location.search).get('hour') ?? 12);
  g.sky.update = (...a) => { g.sky.setHour?.(HOUR); const inside = g.world.realm === 'cave'; if (inside) g.sky.indoors = !window.__open; const r = tick(...a); if (inside && window.__open) { g.sky.fog.near = 900; g.sky.fog.far = 1600; } return r; };
  // The hunter is here to be looked past: nothing kills them.
  setInterval(() => { const p = g.player; if (p) { p.hp = p.maxHp; p.dead = false; } }, 100);
});


const SETS = {
  hide: { set: 'cyclopsset', weapon: 'cycsword', more: { neck: 'urgotheye', cape: 'urgothmantle' } },
  plate: { set: 'magmaset', weapon: 'magmasword', more: { neck: 'mountainheart', ring: 'kharzulring' } },
  pit: { set: 'hellset', weapon: 'malzagothgreatsword', more: {} },
  tomb: { set: 'sphinxset', weapon: 'ankharetgreatsword', more: {} },
  duke: { set: 'dukeset', weapon: 'dukesword', more: { neck: 'dukeneck', cape: 'dukecape', ring: 'dukering' } },
  loom: { set: 'ysmeraset', weapon: 'ysmerastaff', more: { neck: 'ysmeraneck', cape: 'ysmeracape', ring: 'ysmeraring' } },
};
// ONLY=pit,tomb picks suits; SETTLE is how long an open panel gets to draw.
for (const [name, s] of Object.entries(SETS)) {
  if (ONLY && !ONLY.includes(name)) continue;
  // Put on as the bag does it (wear, then applyGear), in the open, away from the village walls.
  const worn = await page.evaluate(async (s) => {
    const g = window.__game; const d = g.progress.data; const p = g.player;
    const { armorPieces } = await import('/src/data/catalog.js');
    g.progress.meetsReq = () => true;
    if (!window.__spot) {
      const flat = (x, z) => { const y = g.world.heightAt(x, z); for (let i = 0; i < 12; i++) for (const r of [2, 4, 6]) if (Math.abs(g.world.heightAt(x + Math.cos(i * 0.52) * r, z + Math.sin(i * 0.52) * r) - y) > 0.6) return false; return true; };
      for (let r = 40; r < 160 && !window.__spot; r += 6) for (let i = 0; i < 16; i++) { const x = p.pos.x + Math.cos(i * 0.39) * r; const z = p.pos.z + Math.sin(i * 0.39) * r; if (g.world.heightAt(x, z) > 2 && flat(x, z)) { window.__spot = [x, z]; break; } }
      if (window.__spot) { [p.pos.x, p.pos.z] = window.__spot; p.pos.y = g.world.heightAt(p.pos.x, p.pos.z); }
    }
    const ids = [...armorPieces(s.set).map((x) => x.id), ...Object.values(s.more), s.weapon];
    for (const id of ids) { d.crafted[id] = true; if (!g.progress.worn(id)) g.progress.toggleWear(id, { force: true }); }
    g.applyGear();
    await new Promise((r) => setTimeout(r, 1500));
    return { armor: d.armor, weapon: d.weapon, held: p.heldKind, spot: window.__spot };
  }, s);
  console.log(name, JSON.stringify(worn));
  await page.setViewportSize({ width: 900, height: 900 });
  for (const [view, a] of process.env.VIEWS === '0' ? [] : [['front', 0.4], ['back', Math.PI + 0.5]]) {
    await page.evaluate((a) => { const p = window.__game.player; const y = (p.yaw ?? p.root?.rotation.y ?? 0) + a; const q = p.pos; window.__cam = { at: [q.x + Math.sin(y) * 3.6, q.y + 1.7, q.z + Math.cos(y) * 3.6], to: [q.x, q.y + 1.0, q.z] }; }, a);
    await sleep(3000);
    await page.screenshot({ path: `${OUT}/worn-${name}-${view}.jpg`, type: 'jpeg', quality: 85 });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => { window.__game.setPhotoMode?.(false); });
  for (const panel of (process.env.PANELS ?? 'bag,gear').split(',').filter(Boolean)) {
    await page.evaluate((n) => window.__game.hud.openPanel(n, window.__game), panel);
    await sleep(Number(process.env.SETTLE || 2500));
    await page.screenshot({ path: `${OUT}/panel-${name}-${panel}.jpg`, type: 'jpeg', quality: 85 });
  }
  // STATIONS=Khezzik,Siccara: the forge at an anvil, searched for each word; then the crate, and another hunter's window.
  for (const word of (process.env.STATIONS || '').split(',').filter(Boolean)) {
    await page.evaluate((word) => {
      const g = window.__game, f = g.world.anvils[0], p = g.player.pos;
      g.progress.data.xp.smithing = 20_000_000; // a recipe is only listed for a smith who can make it
      p.x = f.x; p.z = f.z + 1.2; p.y = g.world.heightAt(p.x, p.z); g.updateForge(0);
      if (!g.hud.panelOpen) g.openForge();
      const box = document.querySelector('.cf-search input'); box.value = word; box.dispatchEvent(new Event('input', { bubbles: true }));
    }, word);
    await sleep(Number(process.env.SETTLE || 2500));
    await page.screenshot({ path: `${OUT}/forge-${word}.jpg`, type: 'jpeg', quality: 85 });
  }
  if (process.env.STATIONS) for (const what of ['storage', 'inspect']) {
    await page.evaluate((what) => {
      const g = window.__game, d = g.progress.data, p = g.player.pos; g.hud.closePanel();
      if (what === 'inspect') return g.hud.openPanel('inspect', g, { inspect: { name: 'Shot', level: 90, look: g.roster.chars[0].look, gear: { weapon: d.weapon, armor: { ...d.armor } } } });
      const c = g.world.storage; p.x = c.x; p.z = c.z + 1.2; p.y = g.world.heightAt(p.x, p.z); return g.openStorage();
    }, what);
    await sleep(Number(process.env.SETTLE || 2500));
    await page.screenshot({ path: `${OUT}/panel-${name}-${what}.jpg`, type: 'jpeg', quality: 85 });
  }
  await page.evaluate(() => { const g = window.__game; (g.hud.closePanel || (() => g.hud.el.panel.classList.add('hidden'))).call(g.hud); g.setPhotoMode?.(true); });
}
console.log(logs.length ? logs.slice(0, 10).join('\n') : 'no page errors');
await browser.close();
await vite.close();
process.exit(0);
