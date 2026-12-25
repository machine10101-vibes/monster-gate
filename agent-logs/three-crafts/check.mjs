// Two hunters on a local World 1 and the three benches. Ann, a rogue, makes a monster's slim Stalker vest at the leather
// table with real clicks, and cannot find it or the monster's robe at the forge. Bea, a mage with no Smithing at all,
// sews the monster's robe at the loom. Each then sees the other in what she made, and World 1 saves what is worn.
// Run: OUT=dir node agent-logs/three-crafts/check.mjs   (PORT=vite port). About two minutes: the pages draw in software.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/three-crafts`;
const PORT = Number(process.env.PORT || 4761);
mkdirSync(OUT, { recursive: true });
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);

const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
// An empty world: the check is of the three benches and of what two hunters see of each other.
const srv = await startWorld({ monsters: [], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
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
  const [a, b] = await Promise.all([openHunter('ann', 'Annstalk', 'rogue'), openHunter('bea', 'Beasews', 'mage')]);
  const ok = (name, pass, data = {}) => { step(name, { pass: !!pass, ...data }); if (!pass) problem(name); };
  const until = (page, fn, arg, ms = 30000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 50 }).then(() => true, () => false);
  const player = (name) => [...srv.world.players.values()].find((p) => p.name === name);
  const stand = async (h, x, z) => {
    Object.assign(player(h.name), { x, z });
    await h.page.evaluate(({ x, z }) => window.__game.player.respawn(x, z), { x, z });
  };
  for (const h of [a, b]) await h.page.setViewportSize({ width: 240, height: 200 });
  const home = { x: player('Annstalk').x, z: player('Annstalk').z };
  await stand(a, home.x, home.z); await stand(b, home.x + 1.6, home.z + 0.4);
  ok('they see each other', await until(b.page, () => [...window.__worldView.actors.values()].some((r) => r.name === 'Annstalk')));
  // `levels` are skill levels: each is given the experience its own table asks for.
  const stock = (h, raw) => h.page.evaluate(async (raw) => {
    const p = window.__game.progress;
    const { xpForLevel } = await import('/src/data/gathering.js');
    Object.assign(p.data.materials, raw.materials);
    Object.assign(p.data.goods, raw.goods);
    for (const [k, v] of Object.entries(raw.levels)) p.data.xp[k] = v > 1 ? xpForLevel(v, k) : 0;
    p.data.seen.budgedragon = true;
  }, raw);
  const PARTS = { budgescale: 30, budgehide: 30, budgeclaw: 9, budgehorn: 6, budgefang: 6, budgemembrane: 20, giantbudgehorn: 9 };
  const press = (h, re) => h.page.evaluate((re) => { const x = [...document.querySelectorAll('#panel-body button')].find((n) => new RegExp(re).test(n.textContent.trim())); if (!x) return 'missing'; if (x.disabled) return 'disabled'; x.click(); return 'pressed'; }, re);
  const lockOf = (h, id) => h.page.evaluate(async (id) => { const p = window.__game.progress, g = (await import('/src/data/catalog.js')).gearById(id); return { lock: p.craftLock(g), level: ['smithing', 'leatherworking', 'weaving'].map((k) => p.level(k)), recipe: g.recipe, has: Object.fromEntries(Object.keys(g.recipe).map((k) => [k, p.count?.(k) ?? null])), goods: Object.fromEntries(Object.keys(g.recipe).map((k) => [k, p.good?.(k) ?? null])) }; }, id);
  const cards = (h) => h.page.evaluate(() => [...document.querySelectorAll('#panel-body .cf-card:not(.cf-more)')].map((n) => n.querySelector('b, strong, .cf-name')?.textContent || n.textContent.trim().slice(0, 40)));

  // Ann, at the leather table: Smithing 1, Leatherworking 30.
  await stock(a, { materials: PARTS, goods: { boar_leather: 12, iron_plate: 12, highland_cloth: 12, iron_bar: 12 }, levels: { leatherworking: 30, smithing: 1, weaving: 1 } });
  await a.page.evaluate(() => { const g = window.__game; g._leatherView = { tab: 'craft', tan: null, kind: 'stalker', show: 'can', pick: 'budgehidestalkervest', limit: 48 }; g.hud.openPanel('leatherworking', g); });
  const shelf = await cards(a);
  ok('the leather table lists the Stalker set under its own filter', shelf.some((n) => /Budgehide Stalker Vest/.test(n)) && shelf.every((n) => /Stalker/.test(n)), { shown: shelf.length, first: shelf.slice(0, 5) });
  step('Ann at the table', await lockOf(a, 'budgehidestalkervest'));
  const pressed = await press(a, '^Craft Budgehide Stalker Vest');
  ok('Ann crafts the Stalker vest with a click, on Leatherworking alone', pressed === 'pressed' && await until(a.page, () => window.__game.progress.crafted('budgehidestalkervest'), null, 90000), { pressed, left: await a.page.evaluate(() => ({ leather: window.__game.progress.good('boar_leather'), plates: window.__game.progress.good('iron_plate'), bars: window.__game.progress.good('iron_bar'), hide: window.__game.progress.count('budgehide') })) });
  // The forge has the plate, and neither the leather nor the cloth.
  await a.page.evaluate(() => { const g = window.__game; g.progress.data.xp.smithing = 20_000_000; g._forgeView = { q: 'budge', cat: 'armor', kind: 'all', source: 'all', monster: 'all', show: 'all', sort: 'best', pick: null, limit: 200 }; g.hud.openPanel('forge', g); });
  const forge = await cards(a);
  ok('the forge lists the Budge plate and none of its leather, Stalker or cloth pieces', forge.some((n) => /Budgescale Cuirass/.test(n)) && !forge.some((n) => /Jerkin|Stalker|Emberweave|Leggings|Grimoire/.test(n)), { forge });
  await a.page.evaluate(() => window.__game.hud.closePanel());

  // Bea, at the loom: no Smithing, Weaving 30.
  await stock(b, { materials: PARTS, goods: { highland_cloth: 12 }, levels: { weaving: 30, smithing: 1 } });
  await b.page.evaluate(() => { const g = window.__game; g._weaveView = { tab: 'tailor', spin: null, weave: null, kind: 'monster', show: 'can', pick: 'budgeclothrobe', limit: 48 }; g.hud.openPanel('weaving', g); });
  const loom = await cards(b);
  ok('the loom lists the monster robes', loom.some((n) => /Emberweave Robe/.test(n)), { shown: loom.length, first: loom.slice(0, 5) });
  step('Bea at the loom', await lockOf(b, 'budgeclothrobe'));
  const sewn = await press(b, '^Sew Emberweave Robe');
  ok('Bea sews the robe with a click, with cloth and no Smithing', sewn === 'pressed' && await until(b.page, () => window.__game.progress.crafted('budgeclothrobe'), null, 90000), { sewn, smithing: await b.page.evaluate(() => window.__game.progress.level('smithing')), cloth: await b.page.evaluate(() => window.__game.progress.good('highland_cloth')) });
  await b.page.evaluate(() => window.__game.hud.closePanel());

  // Each puts on what she made (Ann the rest of the set too) and the other sees it.
  await a.page.evaluate(() => { const g = window.__game; for (const [slot, id] of Object.entries({ helm: 'budgehidestalkermask', chest: 'budgehidestalkervest', arms: 'budgehidestalkerwraps', legs: 'budgehidestalkerbreeches', boots: 'budgehidestalkersoftsoles' })) { g.progress.data.crafted[id] = true; g.progress.data.armor[slot] = id; } g.progress.save(); g.applyGear(); });
  await b.page.evaluate(() => { const g = window.__game; g.progress.data.armor.chest = 'budgeclothrobe'; g.progress.save(); g.applyGear(); });
  const worn = (h, who) => h.page.evaluate((who) => [...window.__worldView.actors.values()].find((x) => x.name === who)?.last?.armor || null, who);
  ok('Bea sees Ann in the Stalker set', await until(b.page, () => { const r = [...window.__worldView.actors.values()].find((x) => x.name === 'Annstalk'); return r?.last?.armor?.chest === 'budgehidestalker' && r?.last?.armor?.helm === 'budgehidestalker'; }, null, 25000), { armor: await worn(b, 'Annstalk') });
  ok('Ann sees Bea in the robe', await until(a.page, () => [...window.__worldView.actors.values()].find((x) => x.name === 'Beasews')?.last?.armor?.chest === 'budgecloth', null, 25000), { armor: await worn(a, 'Beasews') });
  ok('the full Stalker set gives its bonus', await a.page.evaluate(() => window.__game.progress.setComplete('budgehidestalker')), { bonus: await a.page.evaluate(async () => (await import('/src/data/catalog.js')).setById('budgehidestalker').bonus) });
  // Bea's picture of Ann, and Ann's of Bea.
  const pa = player('Annstalk');
  await b.page.evaluate((r) => { const y = window.__game.player.pos.y; window.__cam = { at: [r.x + 0.9, y + 1.5, r.z + 3.2], to: [r.x + 0.8, y + 0.95, r.z + 0.2] }; }, { x: pa.x, z: pa.z });
  await b.page.setViewportSize({ width: 900, height: 640 }); await sleep(3500);
  await b.page.screenshot({ path: `${OUT}/two-hunters.jpg`, type: 'jpeg', quality: 86, timeout: 60000 });
  await sleep(1500);
  const user = player('Annstalk');
  const saved = (await srv.persist.loadCharacter(user.charId || user.userId))?.state;
  // World 1 keeps what a hunter wears; what she has made and what is in her bag are kept with her own save.
  const WORN = { helm: 'budgehidestalkermask', chest: 'budgehidestalkervest', arms: 'budgehidestalkerwraps', legs: 'budgehidestalkerbreeches', boots: 'budgehidestalkersoftsoles' };
  ok('World 1 saved the Stalker set Ann wears', Object.entries(WORN).every(([slot, id]) => saved?.armor?.[slot] === id), { armor: saved?.armor });
  for (const h of [a, b]) { const bad = h.logs.filter((l) => l.startsWith('PAGEERROR')); ok(`${h.name}: no page errors`, !bad.length, { bad }); }
} catch (err) {
  problem(String(err?.stack || err));
} finally {
  console.log(report.problems.length ? `${report.problems.length} PROBLEMS` : 'ALL PASS');
  await browser.close(); await srv.close(); await vite.close();
  process.exit(report.problems.length ? 1 : 0);
}
