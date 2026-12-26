// One hunter on a local World 1: fishing holes stay quiet on walking up and show their text on a real mouse click.
// Run: node agent-logs/fishing-spot-info/check.mjs   (PORT=vite port)
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = `${ROOT}/agent-logs/fishing-spot-info`;
const PORT = Number(process.env.PORT || 4417);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const srv = await startWorld({ monsters: [], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (name, pass, data = '') => { console.log(pass ? 'PASS ' : 'FAIL ', name, data === '' ? '' : JSON.stringify(data)); if (!pass) bad++; };
try {
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 640 } })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: 'ann' }));
  });
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(async () => {
    const g = window.__game;
    g.playAsGuest();
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name: 'Annfish', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 60000 });
  await page.evaluate(async () => {
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: 'ann' }));
    const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient();
  });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 60000 });
  await page.evaluate(() => {
    const hide = document.createElement('style');
    hide.textContent = '#world-chat, :has(> .fr-head) { display: none !important; }';
    document.head.appendChild(hide);
    const g = window.__game;
    window.__swings = 0;
    const swing = g.doAttack.bind(g);
    g.doAttack = (...a) => { window.__swings++; return swing(...a); };
  });
  const state = () => page.evaluate(() => { const g = window.__game; return { plate: g.hud.plates.get('fishspot')?.textContent || null, shown: !!g.hud.plates.get('fishspot')?.checkVisibility(), why: (() => { const el = g.hud.plates.get('fishspot'); if (!el || el.checkVisibility()) return undefined; const out = []; for (let e = el; e && e !== document.body; e = e.parentElement) out.push(`${e.id || e.className}:${getComputedStyle(e).display}/${getComputedStyle(e).visibility}`); return out.join(' < '); })(), gather: g.hud.plates.get('gather')?.textContent || null, near: g.gather.near?.node?.serverId || null, swings: window.__swings, session: g.gather.session?.kind || null }; });
  const at = (id, dy = 0.05) => page.evaluate(({ id, dy }) => { const g = window.__game, s = g.world.fishSpots.find((f) => f.serverId === id); const [x, y, vis] = g.screenOf(s.x, s.y + dy, s.z, true); return { x, y, vis }; }, { id, dy });
  const goTo = async (id) => {
    const s = await page.evaluate((id) => { const g = window.__game, s = g.world.fishSpots.find((f) => f.serverId === id); g.gather.spotShown = null; return { x: s.standX, y: s.standY, z: s.standZ, tx: s.x, tz: s.z }; }, id);
    Object.assign([...srv.world.players.values()][0], { x: s.x, y: s.y, z: s.z });
    // Look out over the water, as a hunter facing the hole does.
    await page.evaluate((s) => { const g = window.__game; g.player.respawn(s.x, s.z); g.cam.yaw = g.cam.targetYaw = Math.atan2(s.x - s.tx, s.z - s.tz); g.snapCamera(); }, s);
    await page.waitForTimeout(1800);
  };
  for (const id of ['fish_lake_0', 'fish_lake_2', 'fish_river_1', 'fish_ice_0', 'fish_windward_0']) {
    await goTo(id);
    const before = await state();
    ok(`${id}: quiet on walking up, still fishable`, !before.plate && !before.gather && !!before.near, before);
    const p = await at(id);
    await page.mouse.move(p.x, p.y);
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(900);
    const after = await state();
    ok(`${id}: the click shows its text, with no swing`, p.vis && !!after.plate && after.shown && after.swings === before.swings && after.near === id, after);
    if (id === 'fish_river_1' || id === 'fish_lake_0') await page.screenshot({ path: `${OUT}/${id}.png` });
  }
  // Away from the water a click is a swing, as before.
  const n = (await state()).swings;
  await page.mouse.click(250, 420);
  await page.waitForTimeout(900);
  ok('a click elsewhere still swings', (await state()).swings > n);
  // A tap on a touch screen.
  await goTo('fish_lake_1');
  const t = await at('fish_lake_1');
  await page.evaluate(({ x, y }) => {
    const c = document.elementFromPoint(x, y);
    for (const type of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', clientX: x, clientY: y }));
  }, t);
  await page.waitForTimeout(900);
  const tap = await state();
  ok('a tap shows it too', !!tap.plate && tap.shown, { ...tap, ...t });
  // F fishes the hole, and the fishing text takes over.
  await page.evaluate(() => { const g = window.__game; for (const k of ['fishnet', 'fishrod']) g.journal.grantTool(k); g.tryTalk(); });
  await page.waitForTimeout(900);
  const f = await state();
  ok('F fishes the clicked hole and its text goes', f.session === 'net' && !f.plate && !!f.gather, f);
  ok('no page errors', !errs.length, errs);
} catch (e) { console.log('FAIL  crashed', e.stack); bad++; }
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
