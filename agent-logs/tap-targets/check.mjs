// One hunter on a local World 1, tapping (touch events) everything a hunter can use or target.
// Run: node agent-logs/tap-targets/check.mjs   (PORT=vite port)
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = `${ROOT}/agent-logs/tap-targets`;
const PORT = Number(process.env.PORT || 4418);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const { createMonsters } = await import(`${ROOT}/server/content.js`);
// A handful of chickens: enough to tap one, few enough to keep the software-rendered page quick.
const few = [...(createMonsters().values?.() || createMonsters())].filter((m) => m.type === 'chicken').slice(0, 3);
const srv = await startWorld({ monsters: few, tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const T0 = Date.now();
const ok = (name, pass, data = '') => { console.log(`${Math.round((Date.now() - T0) / 1000)}s`, pass ? 'PASS ' : 'FAIL ', name, data === '' ? '' : JSON.stringify(data)); if (!pass) bad++; };
try {
  const page = await (await browser.newContext({ viewport: { width: 900, height: 560 }, hasTouch: true })).newPage();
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
  for (const k of ['openStorage', 'attunePortal', 'useStation', 'openColosseumBoard', 'openWaygate', 'openMarket', 'openAlchemy', 'openCooking', 'openBody']) {
    await page.evaluate((k) => { const g = window.__game, f = g[k].bind(g); window.__said ||= []; g[k] = (...a) => { window.__said.push(k); return f(...a); }; }, k);
  }
  await page.evaluate(() => {
    // Only the pictures need drawing; between them the scene is placed but not drawn, which a software renderer is slow at.
    const R = window.__game.renderer, draw = R.render.bind(R);
    R.render = (scene, cam) => { if (window.__draw) return draw(scene, cam); scene.updateMatrixWorld(); cam.updateMatrixWorld(); };
    // Each press: how long the finger was down by its own clock, how long by the time the page got round to it, and if it counted as a tap.
    const g = window.__game, f = g.input.onPrimary; let down = null; window.__press = [];
    addEventListener('pointerdown', (e) => { down = { own: e.timeStamp, seen: performance.now() }; }, true);
    addEventListener('pointerup', (e) => { if (down) window.__press.push({ own: Math.round(e.timeStamp - down.own), seen: Math.round(performance.now() - down.seen), tap: false }); }, true);
    g.input.onPrimary = (...a) => { const r = window.__press.at(-1); if (r) r.tap = true; return f(...a); };
  });
  await page.evaluate(() => {
    const hide = document.createElement('style');
    hide.textContent = '#world-chat, :has(> .fr-head) { display: none !important; }';
    document.head.appendChild(hide);
    const g = window.__game;
    window.__swings = 0;
    const swing = g.doAttack.bind(g);
    g.doAttack = (...a) => { window.__swings++; return swing(...a); };
  });
  const shot = async (name) => { await page.evaluate(() => { window.__draw = true; }); await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/${name}.png` }); await page.evaluate(() => { window.__draw = false; }); };
  const server = () => [...srv.world.players.values()][0];
  // Stand `off` metres from a thing, looking at it, with nobody in the way.
  const goTo = async (at, off = 2.4) => {
    const s = await page.evaluate(({ at, off }) => {
      const g = window.__game;
      g.hud.closePanel?.(); g.hud.hideDialog?.(); g.talkNpc = null; g.gather.picked = null; g.targeting.clear(); window.__said.length = 0; window.__press.length = 0;
      let best = null;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, x = at.x + Math.sin(a) * off, z = at.z + Math.cos(a) * off, y = g.world.heightAt(x, z);
        const open = g.world.playable?.(x, z) !== false && g.world.free?.(x, z, 0.4) !== false;
        const cost = Math.abs(y - at.y) + (open ? 0 : 50);
        if (!best || cost < best.cost) best = { x, y, z, a, cost };
      }
      return best;
    }, { at, off });
    Object.assign(server(), { x: s.x, y: s.y, z: s.z });
    await page.evaluate((s) => { const g = window.__game; g.player.respawn(s.x, s.z); g.cam.yaw = g.cam.targetYaw = s.a; g.snapCamera(); }, s);
    await page.waitForTimeout(700);
  };
  const see = (at, dy) => page.evaluate(({ at, dy }) => { const g = window.__game; const [x, y, vis] = g.screenOf(at.x, at.y + dy, at.z, true); return { x, y, vis }; }, { at, dy });
  // Wait until the view has stopped moving before aiming at anything, and note how far off it still drifted.
  const settle = async (at, dy) => {
    let p = await see(at, dy);
    for (let k = 0; k < 14; k++) {
      await page.waitForTimeout(250);
      const q = await see(at, dy);
      const still = Math.hypot(q.x - p.x, q.y - p.y) < 1;
      p = q;
      if (still && k > 1) break;
    }
    return p;
  };
  const tap = async (p) => { await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(600); };
  const state = () => page.evaluate(() => { const g = window.__game; return { press: window.__press.at(-1), said: [...window.__said], panel: g.hud.panelOpen ? g.hud.panelId : null, picked: g.gather.picked?.node?.id ?? null, near: g.gather.near?.node?.id ?? null, text: g.hud.plates.get('picked')?.textContent || g.hud.plates.get('gather')?.textContent || null, target: g.targeting.current ? [g.targeting.current.kind, g.targeting.current.ref.def?.name || g.targeting.current.ref.name || ''] : null }; });
  const where = (expr) => page.evaluate((expr) => { const g = window.__game, w = g.world; const o = new Function('g', 'w', `return ${expr}`)(g, w); return o ? { x: o.x, y: o.y, z: o.z, id: o.id ?? null } : null; }, expr);
  const HEIGHT = { openStorage: 0.4, attunePortal: 1.2, useStation: 0.6, openColosseumBoard: 1.4, openMarket: 1.2, openAlchemy: 0.8 };
  for (const [name, expr, want] of [
    ['storage crate', 'w.storage', 'openStorage'], ['portal', 'w.teleports[0]', 'attunePortal'], ['forge', 'w.smelters[0]', 'useStation'], ['anvil', 'w.anvils[0]', 'useStation'],
    ['Colosseum board', 'w.colosseumBoard', 'openColosseumBoard'], ["Dalla's Market", 'w.market', 'openMarket'], ["Lira's Alchemy", 'w.alchemy', 'openAlchemy'],
  ]) {
    const at = await where(expr);
    if (!at) { ok(`${name}: in the world`, false); continue; }
    await goTo(at, 2.8);
    // Try a few points on it, as a finger would: a townsperson may stand before one of them.
    let got = null, p = null;
    for (const dy of [HEIGHT[want], HEIGHT[want] + 0.5, HEIGHT[want] - 0.3, HEIGHT[want] + 1.1]) {
      p = await see(at, dy);
      await tap(p);
      got = await state();
      if (got.said.includes(want)) break;
    }
    ok(`${name}: a tap opens it`, got.said.includes(want), got);
    if (want === 'openStorage') await shot('crate');
  }
  for (const [name, expr, dy] of [['rock', "w.rockNodes.find((n) => n.ready)", 0.5], ['tree in the grove', 'w.treeNodes.find((n) => n.ready)', 1.2], ['tree out in the world', "w.worldTrees.near(72, 73, 60).find((n) => n.ready && ['oak','birch','maple','pine'].includes(n.type))", 1.2], ['sheep', 'w.sheepNodes.find((n) => n.ready)', 0.5]]) {
    const at = await where(expr);
    if (!at) { ok(`${name}: in the world`, false); continue; }
    await goTo(at, 7);
    const before = await state();
    const early = await see(at, dy);
    const aim = await settle(at, dy);
    await tap(aim);
    const far = { moved: Math.round(Math.hypot(aim.x - early.x, aim.y - early.y)), ...await state() };
    ok(`${name}: a tap from 7 m away names it`, far.picked === at.id && !!far.text, { was: before.text, ...far });
    if (name === 'rock') await shot('rock');
  }
  const npc = await page.evaluate(() => { const n = window.__game.ambient.npcs.find((n) => n.obj?.visible !== false); return { x: n.x, y: n.y ?? window.__game.world.heightAt(n.x, n.z), z: n.z }; });
  await goTo(npc, 5);
  await tap(await settle(npc, 1));
  const n = await state();
  ok('townsperson: a tap targets them', n.target?.[0] === 'npc', n);
  // The corner where the joystick sits: turn the view so the townsperson is under it.
  const corner = await page.evaluate((npc) => {
    const g = window.__game; g.targeting.clear();
    for (let k = 0; k < 120; k++) {
      g.cam.yaw = g.cam.targetYaw = (k / 120) * Math.PI * 2; g.snapCamera(); g.camera.updateMatrixWorld(true);
      const [x, y, vis] = g.screenOf(npc.x, npc.y + 1, npc.z, true);
      if (vis && x > 30 && x < 200 && y > 290 && y < 480 && document.elementFromPoint(x, y) === g.canvas) return { x, y };
    }
    return null;
  }, npc);
  if (corner) {
    await page.waitForTimeout(500);
    await tap(await see(npc, 1));
    const c = await state();
    ok('a tap in the joystick corner targets too', c.target?.[0] === 'npc', { ...corner, ...c });
  } else console.log('SKIP  no view put a townsperson in the joystick corner (covered by the unit test)');
  // A living monster, and a body with loot on it (put down on this screen, a tap's length away).
  const mon = await page.evaluate(() => { const g = window.__game; const m = g.monsters.filter((m) => !m.dead && m.serverId && (m.level || 1) <= 6 && (m.realm || 'over') === 'over').sort((a, b) => Math.hypot(a.x - 72, a.z - 73) - Math.hypot(b.x - 72, b.z - 73))[0]; return m && { x: m.x, y: m.y, z: m.z, id: m.serverId, type: m.type }; });
  if (!mon) ok('a monster to tap', false);
  else {
    await goTo(mon, 6);
    const now = await page.evaluate((id) => { const g = window.__game, m = g.monsters.find((q) => q.serverId === id); return { x: m.x, y: m.y, z: m.z }; }, mon.id);
    await tap(await see(now, 0.6));
    const m = await state();
    ok('monster: a tap targets it', m.target?.[0] === 'monster', { type: mon.type, ...m });
  }
  await goTo(await where('w.storage'), 6);
  const body = await page.evaluate(() => {
    const g = window.__game, P = g.player.pos, obj = g.world.storage.group.clone();
    const a = g.cam.yaw, c = { name: 'Test Slime', x: P.x - Math.sin(a) * 1.8, z: P.z - Math.cos(a) * 1.8, obj, realm: 'over', corpseAt: Date.now(), loot: { items: [{ i: 0, kind: 'gold', amount: 1 }] } };
    c.y = g.world.heightAt(c.x, c.z); obj.position.set(c.x, c.y, c.z); g.scene.add(obj); g.corpses.push(c);
    return { x: c.x, y: c.y, z: c.z };
  });
  await page.waitForTimeout(600);
  const label = await page.evaluate(() => window.__game.hud.plates.get('body')?.textContent || null);
  await tap(await see(body, 0.4));
  const b = await state();
  ok('slain body: a tap opens its loot', b.said.includes('openBody') && !!(await page.$('#loot-window:not(.hidden)')), { label, ...b });
  ok('no page errors', !errs.length, errs);
} catch (e) { console.log('FAIL  crashed', e.stack); bad++; }
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
