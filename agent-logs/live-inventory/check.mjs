// A hunter on a local World 1 cooks with the inventory open. The check never touches the window: the raw fish has to go
// and the cooked fish has to appear by themselves, with the tab, the sort menu, an open item menu, a hover card and a
// press on a cell all left as they were. Then the same for the Carried side of the storage crate.
// Run: node agent-logs/live-inventory/check.mjs   (OUT=dir for the pictures; PORT=vite port;
// PART=bag or PART=storage for one half, so the two can run side by side)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/live-inventory`;
const PART = process.env.PART || 'both';
const PORT = Number(process.env.PORT || 4397);
mkdirSync(OUT, { recursive: true });
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);

const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
// No monsters: the check is about the hunters, and an empty world keeps the software-rendered pages quick.
const srv = await startWorld({ monsters: [], tickMs: 50, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { steps: [], problems: [] };
const problem = (text) => { report.problems.push(text); console.log('PROBLEM', text); };
const step = (name, data) => { report.steps.push({ name, ...data }); console.log(name, JSON.stringify(data)); };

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
  const { page, logs } = await openHunter('ann', 'Anncook', 'warrior');
  const ok = (name, pass, data = {}) => { step(name, { pass, ...data }); if (!pass) problem(name); };
  const until = (fn, arg, ms = 30000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 50 }).then(() => true, () => false);
  // The game draws slowly in software, so the page is only made big for a picture.
  const picture = async (name) => {
    await page.setViewportSize({ width: 900, height: 640 });
    await page.screenshot({ path: `${OUT}/${name}.png`, timeout: 60000 });
    await page.setViewportSize({ width: 420, height: 360 });
  };
  const held = (id) => page.evaluate((id) => window.__game.progress.good(id), id);
  const cells = (name) => page.evaluate((name) => [...document.querySelectorAll('#panel-body .bag-cell[data-item-key], #panel-body .stash-bag .fl-cell')].filter((b) => b.getAttribute('aria-label').startsWith(name)).length, name);
  const RAW = 'shrimp';
  const names = await page.evaluate(async (RAW) => {
    const { FISH, GOODS, burntGoodId } = await import('/src/data/gathering.js');
    const g = window.__game;
    g.progress.data.xp.cooking = 20_000_000; // nothing burns
    for (const id of [RAW, FISH[RAW].cooked, burntGoodId(RAW)]) g.progress.takeGood(id, g.progress.good(id));
    g.progress.addGood(RAW, 4);
    const { TREES } = await import('/src/data/gathering.js');
    const P = g.player.pos;
    const tree = Object.values(TREES)[0];
    g.gather.spawnFire(P.x + 1.6, P.y, P.z, tree, { mine: true, life: 600 });
    return { raw: GOODS[RAW].name, cooked: GOODS[FISH[RAW].cooked].name, cookedId: FISH[RAW].cooked };
  }, RAW);
  console.log(JSON.stringify(names));
  if (PART !== 'storage') {
  await page.evaluate(() => { const g = window.__game; g.hud.openPanel('bag', g); });
  ok('raw fish drawn', await cells(names.raw + ',') + await cells(names.raw) > 0, { raw: await cells(names.raw) });

  // Cook from the bag, as a player does: click the fish, then Cook. The bag closes; open it again and leave it alone.
  await page.click(`#panel-body .bag-cell[aria-label^="${names.raw}"]`);
  await page.click('.bag-ask button:text-is("Cook")');
  await page.waitForTimeout(300);
  ok('cooking started', await page.evaluate(() => window.__game.gather.session?.kind === 'cook'));
  await page.evaluate(() => { const g = window.__game; g.hud.openPanel('bag', g); });
  await page.click('#panel-body .bag-tab[data-bag-tab="goods"]');
  await page.evaluate(() => { window.__sort = document.querySelector('.bag-controls select'); window.__sort.focus(); });
  const before = { raw: await cells(names.raw), cooked: await cells(names.cooked) };
  await picture('bag-before');
  const came = await until((n) => !!document.querySelector(`#panel-body .bag-cell[aria-label^="${n}"]`), names.cooked, 60000);
  const after = { raw: await cells(names.raw), cooked: await cells(names.cooked), rawHeld: await held(RAW), cookedHeld: await held(names.cookedId) };
  ok('cooked fish appears with the bag left open', came, { before, after });
  await picture('bag-after');
  ok('tab and sort menu kept', await page.evaluate(() => document.querySelector('.bag-tab.on').dataset.bagTab === 'goods' && document.querySelector('.bag-controls select') === window.__sort && document.activeElement === window.__sort));

  // An item menu stays open while the bag changes behind it.
  await page.click(`#panel-body .bag-cell[aria-label^="${names.raw}"]`);
  const askEl = await page.evaluateHandle(() => document.querySelector('.bag-ask'));
  const was = await held(names.cookedId);
  await until(({ id, was }) => window.__game.progress.good(id) > was, { id: names.cookedId, was });
  await page.waitForTimeout(600);
  ok('item menu stays open', await page.evaluate((el) => document.querySelector('.bag-ask') === el, askEl), { card: await page.evaluate(() => document.querySelector('.bag-ask')?.innerText.replace(/\n+/g, ' | ').slice(0, 200)), rawHeld: await held(RAW) });
  await page.click('.bag-ask .stash-ask-x');

  // A press on a cell: the redraw waits for the release, so the tap still lands.
  const cell = await page.$(`#panel-body .bag-cell[aria-label^="${names.raw}"]`);
  await cell.dispatchEvent('pointerdown', { pointerType: 'mouse', button: 2, bubbles: true });
  await page.evaluate((id) => window.__game.progress.addGood(id, 1), 'feather');
  await page.waitForTimeout(700);
  const keptCell = await cell.evaluate((el) => el.isConnected);
  await cell.dispatchEvent('pointerup', { pointerType: 'mouse', button: 2, bubbles: true });
  await page.waitForTimeout(700);
  ok('press is not interrupted, redraw follows', keptCell && !(await cell.evaluate((el) => el.isConnected)));

  // A hover card comes back on the same item.
  await page.hover(`#panel-body .bag-cell[aria-label^="${names.cooked}"]`);
  await page.waitForTimeout(200);
  await page.evaluate((id) => window.__game.progress.addGood(id, 1), 'feather');
  await page.waitForTimeout(700);
  ok('hover card kept', await page.evaluate((n) => (document.querySelector('.floating')?.innerText || '').includes(n), names.cooked));
  await page.mouse.move(5, 5);

  // The rest cooks; the menu on the last raw fish closes with it.
  if (await held(RAW)) {
    await page.click(`#panel-body .bag-cell[aria-label^="${names.raw}"]`);
    const gone = await until((id) => window.__game.progress.good(id) === 0, RAW, 60000);
    await page.waitForTimeout(700);
    ok('all cooked: no raw fish drawn, its menu closed', gone && await cells(names.raw + ',') === 0 && !(await page.$('.bag-ask')), { cooked: await cells(names.cooked), cookedHeld: await held(names.cookedId) });
  }
  await page.screenshot({ path: `${OUT}/bag-done.png`, timeout: 60000 });

  }

  // The storage crate's Carried side.
  if (PART !== 'bag') {
  await page.evaluate((RAW) => { const g = window.__game; g.updateStorage = () => {}; if (g.progress.good(RAW) < 2) g.progress.addGood(RAW, 2); g.gather.cook(RAW); g.hud.openPanel('storage', g); }, RAW);
  await page.fill('#panel-body input[type=search]', 'shrimp');
  const c0 = await cells(names.cooked);
  const searchEl = await page.evaluateHandle(() => document.querySelector('#panel-body input[type=search]'));
  await until((id) => window.__game.progress.good(id) >= 1, names.cookedId, 60000);
  await page.evaluate(() => window.__game.gather.cancel(false));
  await page.waitForTimeout(700);
  const c1 = await cells(names.cooked);
  await picture('storage-after');
  ok('storage Carried side follows', c1 > c0 && c1 === await held(names.cookedId) && await cells(names.raw) === await held(RAW) && await page.evaluate((el) => document.activeElement === el && el.isConnected, searchEl), { c0, c1, rawDrawn: await cells(names.raw), rawHeld: await held(RAW), cookedHeld: await held(names.cookedId), searchKept: await page.evaluate((el) => `${el.isConnected} ${document.activeElement === el} ${document.activeElement?.tagName}.${document.activeElement?.className}`, searchEl), cooking: await page.evaluate(() => window.__game.gather.session?.kind || null), panel: await page.evaluate(() => window.__game.hud.panelId) });
  ok('watcher stops on close', await page.evaluate(async () => { const g = window.__game; g.hud.closePanel(); const b = document.querySelector('#panel-body').innerHTML; g.progress.addGood('feather', 1); await new Promise((r) => setTimeout(r, 700)); return document.querySelector('#panel-body').innerHTML === b; }));
  }
  const bad = [...logs, ...(await page.evaluate(() => window.__errs))];
  for (const l of bad) problem(l);
} catch (e) { problem(String(e.stack || e).slice(0, 600)); }
writeFileSync(`${OUT}/result-${PART}.json`, JSON.stringify(report, null, 1));
await browser.close(); await srv.close?.(); await vite.close();
console.log(report.problems.length ? `${report.problems.length} problem(s)` : 'ok');
process.exit(report.problems.length ? 1 : 0);
