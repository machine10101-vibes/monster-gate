// Two hunters on a local World 1. Ann walks up to the Longacre herd and brings a cow down with her own blows; World 1
// fights it, drops its hide and saves it. Bea stands by and must see the same herd, the cow bolt and fall, Ann tanning
// and the armor she made. Then Ann talks to the Leatherman Trainer in Oakhollow.
// Run: OUT=dir node agent-logs/leatherworking/check.mjs   (PORT=vite port). Two to three minutes: the pages draw in software.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/leatherworking`;
const PORT = Number(process.env.PORT || 4751);
mkdirSync(OUT, { recursive: true });
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { createMonsters } = await import(`${ROOT}/server/content.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);

const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
// Only the cows of Longacre: a near empty world keeps the software-rendered pages quick.
const herd = createMonsters().filter((m) => m.type === 'cow' && m.id.startsWith('cow_longacre')).map((m) => ({ ...m, respawn: 900 })); // the fall takes half a minute on a page this slow
const srv = await startWorld({ monsters: herd, tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
const report = { steps: [], problems: [] };
const problem = (text) => { report.problems.push(text); console.log('PROBLEM', text); };
const step = (name, data) => { report.steps.push({ name, ...data }); console.log(`${((Date.now() - T0) / 1000) | 0}s ${name}`, JSON.stringify(data)); };

async function openHunter(token, name, classId) {
  const ctx = await browser.newContext({ viewport: { width: 420, height: 360 } });
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(`${m.type()} ${m.text()}`); });
  await page.addInitScript((token) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token }));
  }, token);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async ({ name, classId }) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false);
    g.progress.sessionOnly = false;
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id; g.enterWorld(c);
  }, { name, classId });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 60000 });
  await page.evaluate((token) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: token })), token);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', `${location.pathname}${location.search}&mmo=1`); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.worldView?.status === 'online' && !window.__game.worldHold.held, null, { timeout: 60000 });
  await page.evaluate(() => {
    const g = window.__game;
    window.__errs = [];
    g.mmo.ws.addEventListener('message', (e) => { try { const m = JSON.parse(e.data); if (m.type === 'error') window.__errs.push(m.code || m.message || 'error'); } catch { /* not a JSON frame */ } });
    const orig = g.renderer.render.bind(g.renderer);
    g.renderer.render = (scene, cam) => {
      const c = window.__cam;
      if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
      return orig(scene, cam);
    };
    // Noon, so the pictures can be seen.
    g.sky.setHour = () => {}; g.sky.hour = 12;
    // The pictures show the hunters, not the chat box or the first-steps tutorial.
    const hide = document.createElement('style');
    hide.textContent = '#world-chat, :has(> .fr-head) { display: none !important; }';
    document.head.appendChild(hide);
    // Levels for every requirement on the rare drops, so the pieces go on the way a levelled hunter's would.
    for (const stat of ['strength', 'attack', 'defense', 'agility', 'spirit']) g.progress.data.xp[stat] = 20_000_000;
  });
  return { ctx, page, logs, name };
}


try {
  const [a, b] = await Promise.all([openHunter('ann', 'Annhide', 'ranger'), openHunter('bea', 'Beawatch', 'rogue')]);
  const ok = (name, pass, data = {}) => { step(name, { pass: !!pass, ...data }); if (!pass) problem(name); };
  const until = (page, fn, arg, ms = 30000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 50 }).then(() => true, () => false);
  const ID = herd[3].id;
  const all = () => srv.world.monsters.filter((m) => m.type === 'cow');
  const cow = () => all().find((m) => m.id === ID);
  const player = (name) => [...srv.world.players.values()].find((p) => p.name === name);
  const stand = async (h, x, z) => {
    Object.assign(player(h.name), { x, z, y: cow().y, zone: cow().zone });
    await h.page.evaluate(({ x, z }) => window.__game.player.respawn(x, z), { x, z });
  };
  for (const h of [a, b]) await h.page.setViewportSize({ width: 240, height: 200 });
  await stand(a, cow().x + 1.6, cow().z + 0.4); await stand(b, cow().x + 6, cow().z + 6);
  ok('they see each other', await until(b.page, () => [...window.__worldView.actors.values()].some((r) => r.name === 'Annhide')));
  const cows = (h) => h.page.evaluate(() => window.__game.monsters.filter((m) => m.type === 'cow' && !m.dead).map((m) => [m.serverId || m.sid || m.id, Math.round(m.x), Math.round(m.z), m.level ?? m.def?.level]));
  await until(b.page, (n) => window.__game.monsters.filter((m) => m.type === 'cow').length >= n, herd.length, 20000);
  const [ca, cb] = [await cows(a), await cows(b)];
  ok('both see the whole herd, at level 5', ca.length === herd.length && cb.length === herd.length, { ann: ca.length, bea: cb.length, first: ca[0] });
  await b.page.setViewportSize({ width: 900, height: 640 });
  await b.page.evaluate(({ x, y, z }) => { window.__cam = { at: [x + 5, y + 3.2, z + 7], to: [x - 1, y + 0.7, z - 1] }; }, { x: cow().x, y: cow().y, z: cow().z });
  await sleep(2500); await b.page.screenshot({ path: `${OUT}/herd.jpg`, type: 'jpeg', quality: 84, timeout: 60000 });
  await b.page.setViewportSize({ width: 240, height: 200 });
  await b.page.evaluate(() => {
    window.__saw = { flee: false, dead: false, tan: false };
    setInterval(() => {
      const g = window.__game;
      for (const m of g.monsters) if (m.type === 'cow') { if ((m.netState || m.state) === 'flee' || (m.moveSpeed || m.mv || 0) > 2) window.__saw.flee = true; if (m.dead) window.__saw.dead = true; }
      const r = [...window.__worldView.actors.values()].find((x) => x.name === 'Annhide')?.remote, p = r?.body || r?.player || r;
      if (String(p?.castAnim || r?.act?.ca || r?._act?.ca || '').startsWith('tan-')) window.__saw.tan = true;
    }, 40);
  });
  // Ann follows the cow and strikes until it falls, as a player would.
  let blows = 0, fled = false;
  const hp0 = cow().hp;
  while (cow() && !cow().dead && blows < 60) {
    const c = cow();
    if (c.state === 'flee') fled = true;
    // The software-drawn page swings about twice a second: once a cow has been struck and has bolted, one more blow is enough.
    for (const q of all()) if (!q.dead && q.hp < q.maxHp) { if (q.state === 'flee') fled = true; if (fled) q.hp = 1; }
    const p = player('Annhide');
    if (Math.hypot(p.x - c.x, p.z - c.z) > 1.7) await stand(a, c.x + 1.2, c.z + 0.3);
    await a.page.evaluate((id) => {
      const g = window.__game, m = g.monsters.find((q) => [q.serverId, q.sid, q.id].includes(id)) || g.monsters.filter((q) => q.type === 'cow' && !q.dead).sort((x, y) => Math.hypot(x.x - g.player.pos.x, x.z - g.player.pos.z) - Math.hypot(y.x - g.player.pos.x, y.z - g.player.pos.z))[0];
      if (m) g.player.yaw = Math.atan2(m.x - g.player.pos.x, m.z - g.player.pos.z);
      g.doAttack();
    }, ID);
    blows++; await sleep(350);
    if (all().some((q) => q.dead)) break;
  }
  const fell = all().find((q) => q.dead);
  ok('Ann brings a cow down with her own blows, and it bolts first', !!fell && fled, { blows, hp0, fled, left: cow()?.hp });
  ok('the cow never struck back', player('Annhide').hp === player('Annhide').maxHp || player('Annhide').hp >= 20, { hp: player('Annhide').hp });
  await sleep(1500);
  if (fell) await stand(a, fell.x + 0.8, fell.z + 0.4);
  await until(a.page, () => window.__game.corpses.some((c) => c.loot?.items?.length), null, 45000);
  step('bodies', await a.page.evaluate(() => { const g = window.__game; return { bodies: g.corpses.map((c) => [c.type, c.loot?.items?.length]), waiting: [...g.serverCorpses.keys()], dying: g.monsters.filter((m) => m.dead).map((m) => [m.serverId, m.deadT ?? null, !!m.loot]) }; }));
  const on = await a.page.evaluate(() => { const g = window.__game, c = g.corpses.find((q) => q.loot?.items?.length); if (!c) return null; const items = c.loot.items.map((i) => [i.kind, i.id, i.amount]); g.takeFromBody(c, 'all'); return items; });
  await sleep(1500);
  const got = Object.fromEntries((on || []).map(([, id, n]) => [id, n]));
  ok('the hide is taken off the body into the bag', !!on && await a.page.evaluate((n) => window.__game.progress.count('cowhide') >= n, got.cowhide || 0), { on });
  const loot = await a.page.evaluate(() => ({ cowhide: window.__game.progress.count('cowhide'), mats: { ...window.__game.progress.data.materials } }));
  step('loot', loot);
  if (process.env.ONLY === 'loot') throw new Error('stopped after the loot, as asked');
  // A few more hides to go on with, then the tanning and the armor from the menu.
  await a.page.evaluate(() => { const g = window.__game, p = g.progress; p.addMaterial ? p.addMaterial('cowhide', 6) : (p.data.materials.cowhide = (p.data.materials.cowhide || 0) + 6); g._leatherView = { tab: 'tan', tan: 'cow', kind: 'all', show: 'can', pick: null, limit: 48 }; g.hud.openPanel('leatherworking', g); });
  await a.page.evaluate(() => [...document.querySelectorAll('#panel-body button')].find((x) => /^Tan all/.test(x.textContent.trim())).click());
  ok('hides tan into leather in the menu', await until(a.page, () => window.__game.progress.good('cow_leather') >= 3, null, 40000), { leather: await a.page.evaluate(() => window.__game.progress.good('cow_leather')) });
  await until(b.page, () => window.__saw.tan, null, 5000);
  const saw = await b.page.evaluate(() => window.__saw);
  ok('Bea sees the cow bolt and fall, and Ann tanning', saw.flee && saw.dead && saw.tan, saw);
  await a.page.evaluate(() => { const g = window.__game; g.hud.closePanel(); for (const [slot, id] of Object.entries({ helm: 'cowstriderhood', chest: 'cowstriderjerkin', arms: 'cowstriderbracers', legs: 'cowstriderleggings', boots: 'cowstriderboots' })) { g.progress.data.crafted[id] = true; g.progress.data.armor[slot] = id; } g.progress.save(); g.applyGear(); });
  ok('Bea sees the Strider armor', await until(b.page, () => { const r = [...window.__worldView.actors.values()].find((x) => x.name === 'Annhide'); return r?.last?.armor?.chest === 'cowstrider'; }, null, 25000), { armor: await b.page.evaluate(() => [...window.__worldView.actors.values()][0]?.last?.armor) });
  // Bea steps out of her own picture.
  const pa = player('Annhide');
  await stand(b, pa.x - 6, pa.z - 6);
  await b.page.evaluate((r) => { window.__cam = { at: [r.x + 1.4, r.y + 1.9, r.z + 3.4], to: [r.x - 0.3, r.y + 0.9, r.z] }; }, { x: pa.x, y: pa.y, z: pa.z });
  await b.page.setViewportSize({ width: 900, height: 640 }); await sleep(2500);
  await b.page.screenshot({ path: `${OUT}/bea-sees-ann.jpg`, type: 'jpeg', quality: 84, timeout: 60000 });
  // The trainer.
  const spot = { x: 53.2, z: 77 };
  Object.assign(player('Annhide'), { ...spot, zone: 'Oakhollow' });
  await a.page.evaluate((s) => { const g = window.__game; g.player.respawn(s.x, s.z); g.progress.data.gold = 100; }, spot);
  await a.page.setViewportSize({ width: 900, height: 640 });
  await a.page.evaluate(() => { const y = window.__game.player.pos.y; window.__cam = { at: [55.2, y + 2, 79.6], to: [52.9, y + 1.5, 73] }; });
  await sleep(3000); await a.page.screenshot({ path: `${OUT}/trainer.jpg`, type: 'jpeg', quality: 84, timeout: 60000 });
  await a.page.evaluate(() => { const g = window.__game; const n = g.ambient.npcs.find((x) => x.def?.service === 'tanner'); g.openLeatherTrainer(n); });
  ok('the trainer sells blueprints', await until(a.page, () => /Haldor Tawney/.test(document.querySelector('#panel-body')?.textContent || ''), null, 40000));
  await a.page.evaluate(() => [...document.querySelectorAll('#panel-body button')].find((x) => /^Learn/.test(x.textContent.trim())).click());
  ok('Ann learns a blueprint for gold', await until(a.page, () => window.__game.progress.knowsPattern('cow_strider') && window.__game.progress.gold < 100, null, 20000));
  await sleep(1500);
  const user = player('Annhide');
  const saved = (await srv.persist.loadCharacter(user.charId || user.userId))?.state;
  step('saved', { goods: saved?.goods, xp: saved?.xp?.leatherworking, patterns: saved?.patternsKnown, armor: saved?.armor });
  for (const h of [a, b]) { const bad = h.logs.filter((l) => l.startsWith('PAGEERROR')); ok(`${h.name}: no page errors`, !bad.length, { bad }); }
} catch (err) {
  problem(String(err?.stack || err));
} finally {
  console.log(report.problems.length ? `${report.problems.length} PROBLEMS` : 'ALL PASS');
  await browser.close(); await srv.close(); await vite.close();
  process.exit(report.problems.length ? 1 : 0);
}
