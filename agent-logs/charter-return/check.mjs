// The Windward charter there and back, and the fishing supplies stall, played with real keys on a local World 1.
// Run: node agent-logs/charter-return/check.mjs trip|offshore|shop   (PORT=vite port)
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const PART = process.argv[2] || 'trip';
const PORT = Number(process.env.PORT || ({ trip: 4441, offshore: 4443 }[PART] || 4442));
const OUT = `${ROOT}/agent-logs/charter-return`;
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { ANN, startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const { FISHING_CHARTER: C } = await import(`${ROOT}/src/data/fishingCharter.js`);
const { TACKLE, TACKLE_SHOP } = await import(`${ROOT}/src/data/fishingTackle.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-vite-${PORT}`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const srv = await startWorld({ monsters: [], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (PART === 'offshore') {
  // Saved aboard, as a hunter who closed the game on the boat.
  await srv.persist.createCharacter(ANN, 'Annfish');
  await srv.persist.saveCharacter(ANN, { hunter: { ...C.spawn, y: C.deckY, yaw: 0, hp: 20, realm: 'cave', charter: true } }, { immediate: true });
}
let bad = 0;
const ok = (name, pass, data = '') => { console.log(pass ? 'PASS ' : 'FAIL ', name, data === '' ? '' : JSON.stringify(data)); if (!pass) bad++; };
const ctx = await browser.newContext({ viewport: { width: 1000, height: 640 } });
const errs = [];
const open = async () => {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: 'ann' })); });
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(async () => {
    const g = window.__game; g.playAsGuest(); (await import('/src/systems/saveio.js')).freezeSaves(false); g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name: 'Annfish', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
  });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 60000 });
  await page.evaluate(async () => {
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: 'ann' }));
    const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient();
    const hide = document.createElement('style'); hide.textContent = '#world-chat, :has(> .fr-head) { display: none !important; }'; document.head.appendChild(hide);
    // Drawn in software, a frame takes most of the time: draw only what is photographed.
    const draw = g.renderer.render.bind(g.renderer); g.renderer.render = (...a) => { if (window.__draw) draw(...a); };
    window.__said = []; const toast = g.hud.toast.bind(g.hud); g.hud.toast = (t, ...r) => { window.__said.push(t); return toast(t, ...r); };
  });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 60000 });
  return page;
};
const me = () => [...srv.world.players.values()][0];
const state = (page) => page.evaluate(() => { const g = window.__game, p = g.player.pos; return { x: +p.x.toFixed(1), z: +p.z.toFixed(1), realm: g.world.realm, den: g.world.den === g.world.fishingCharter, gold: g.gold, voyage: g.voyage?.dest || null, panel: g.hud.panelOpen ? g.hud.panelId : null, dialog: document.getElementById('dialog')?.innerText?.slice(0, 160) || '', talk: g.talkNpc?.def.id || null }; });
const plate = (page, id) => page.evaluate((id) => window.__game.hud.plates.get(`npc-${id}`)?.innerText || '', id);
// Moves the hunter on screen, then in World 1's record once no step from the old place is still on its way.
const stand = async (page, x, z, faceX, faceZ) => {
  await page.evaluate(([x, z, fx, fz]) => { const g = window.__game; g.player.pos.set(x, g.world.heightAt(x, z), z); g.player.syncObj(); g.player.yaw = Math.atan2(fx - x, fz - z); g.cam.yaw = g.cam.targetYaw = Math.atan2(x - fx, z - fz); g.snapCamera(); }, [x, z, faceX, faceZ]);
  await page.waitForTimeout(700);
  Object.assign(me(), { x, z });
  await page.waitForTimeout(900);
};
const shot = async (page, name) => { await page.evaluate(() => { window.__draw = true; }); await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/${name}.png` }); await page.evaluate(() => { window.__draw = false; }); };
const choose = async (page, text) => { const b = page.locator('button', { hasText: text }).filter({ visible: true }).first(); const box = await b.boundingBox({ timeout: 5000 }).catch(() => null); if (box) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); return !!box; };
const ashore = (page) => page.waitForFunction(() => !window.__game.voyage && window.__game.world.realm === 'over', null, { timeout: 25000 });
const aboard = (page) => page.waitForFunction(() => !window.__game.voyage && window.__game.world.realm === 'cave', null, { timeout: 25000 });
const purse = async (page, gold) => { await srv.persist.saveCharacter(ANN, { gold }, { immediate: true }); await page.evaluate((n) => { const g = window.__game; g.worldGold(n - g.gold); }, gold); };
const sailHome = async (page, name) => {
  const M = C.returnCaptain;
  await stand(page, M.x + 0.4, M.z - 1.8, M.x, M.z);
  ok(`${name}: her plate says F sails home`, /sail home/i.test(await plate(page, 'windwardReturn')), await plate(page, 'windwardReturn'));
  await page.keyboard.press('f');
  await page.waitForTimeout(700);
  const s = await state(page);
  ok(`${name}: F speaks to Captain Mera`, s.talk === 'windwardReturn', s);
  if (name === 'first trip') await shot(page, 'aboard');
  ok(`${name}: "Sail to" is offered`, await choose(page, 'Sail to'));
  await page.waitForFunction(() => window.__game.voyage?.dest === 'fishing_return', null, { timeout: 8000 });
  await ashore(page);
  await page.waitForTimeout(1500);
  const home = await state(page);
  const w = me();
  ok(`${name}: home at the docks on this screen and in World 1`, Math.hypot(home.x - C.return.x, home.z - C.return.z) < 1 && !w.charterActive && Math.hypot(w.x - C.return.x, w.z - C.return.z) < 1, { home, world: [w.x, w.z, w.zone] });
  // Free to walk on: World 1 follows.
  await page.keyboard.down('s'); await page.waitForTimeout(1500); await page.keyboard.up('s'); await page.waitForTimeout(600);
  const on = await state(page);
  ok(`${name}: and World 1 follows their steps`, Math.hypot(on.x - home.x, on.z - home.z) > 0.3 && Math.hypot(on.x - me().x, on.z - me().z) < 1.5, { on: [on.x, on.z], world: [me().x, me().z] });
};
try {
  let page = await open();
  const book = async () => {
    await purse(page, 1000);
    await stand(page, C.captain.x + 0.5, C.captain.z + 2, C.captain.x, C.captain.z);
    await page.keyboard.press('f');
    await page.waitForTimeout(500);
    ok('Captain Mera books a charter', await choose(page, 'Book charter'));
    await aboard(page).catch(async (e) => { console.log('      not aboard:', JSON.stringify({ said: await page.evaluate(() => window.__said), here: await state(page), world: [me().x, me().z, me().zone, me().charterActive, srv.world.now() - (me().charterArriveAt || 0)] })); throw e; });
    await page.waitForTimeout(1200);
    const s = await state(page);
    ok('aboard, 75 gold poorer', s.den && s.gold === 925 && me().charterActive === true, s);
  };
  if (PART === 'trip') {
    await book();
    // The old fault, still there to be beaten: a hole is in reach where she is spoken to.
    await sailHome(page, 'first trip');
  } else if (PART === 'offshore') {
    const back = await state(page);
    ok('signing in offshore puts them back aboard', back.den && back.realm === 'cave' && me().charterActive, back);
    await sailHome(page, 'after signing in offshore');
  } else {
    await stand(page, 660.9, -485.8, TACKLE_SHOP.x, TACKLE_SHOP.z);
    await purse(page, 1000);
    ok('the keeper\'s plate says what F does', /fishing tools/i.test(await plate(page, TACKLE_SHOP.npc)), await plate(page, TACKLE_SHOP.npc));
    await page.evaluate(() => { const g = window.__game; g.cam.yaw = g.cam.targetYaw = -0.9; g.snapCamera(); });
    await page.waitForTimeout(1200);
    await shot(page, 'stall');
    await page.keyboard.press('f');
    await page.waitForTimeout(1500);
    const rows = await page.evaluate(() => [...document.querySelectorAll('.tackle-shop .alc-row')].map((r) => [r.dataset.tool, r.querySelector('.alc-buy').innerText, r.querySelector('.alc-buy').disabled]));
    ok('F opens Fishing Supplies with every tool', rows.length === TACKLE.length && (await state(page)).panel === 'tackleShop', rows);
    await shot(page, 'shop');
    for (const id of ['large_reel', 'lobster_pot']) { await page.click(`.tackle-shop [data-tool="${id}"] .alc-buy`); await page.waitForFunction((id) => window.__game.journal.hasTool(id), id, { timeout: 8000 }); }
    await page.waitForTimeout(600);
    const left = await page.evaluate(() => ({ gold: window.__game.gold, rows: [...document.querySelectorAll('.tackle-shop .alc-row')].map((r) => `${r.dataset.tool}:${r.querySelector('.alc-buy').innerText.trim()}${r.querySelector('.alc-buy').disabled ? ' off' : ''}`) }));
    const rec = (await srv.persist.loadCharacter(ANN)).state;
    ok('two bought: gold and tools agree here and in World 1', left.gold === 300 && rec.gold === 300 && rec.journal.ownedTools.large_reel && rec.journal.ownedTools.lobster_pot, { ...left, world: rec.gold, tools: rec.journal.ownedTools });
    await page.setViewportSize({ width: 390, height: 780 });
    await page.waitForTimeout(800);
    await shot(page, 'shop-phone');
    await page.setViewportSize({ width: 1000, height: 640 });
    await page.evaluate(() => window.__game.hud.closePanel());
    const tools = await page.evaluate(async () => (await import('/src/systems/bagKit.js')).bagTools(window.__game).map((t) => t.id));
    ok('they are in the Tools tab', tools.includes('large_reel') && tools.includes('lobster_pot'), tools);
    // The other way off the boat: the Teleportation Tome.
    await book();
    await page.evaluate(() => { const g = window.__game; const t = g.progress.tomeTown(); g.travelTo({ x: t.x, z: t.z, name: t.name }); });
    await page.waitForTimeout(2500);
    const s = await state(page);
    ok('the Tome carries a hunter off the boat, in World 1 too', s.realm === 'over' && !me().charterActive && Math.hypot(s.x - me().x, s.z - me().z) < 1.5 && me().zone !== 'cave', { s, world: [me().x, me().z, me().zone] });
  }
  ok('no page errors', !errs.length, errs);
} catch (e) { console.log('FAIL  crashed', e.stack); bad++; }
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
