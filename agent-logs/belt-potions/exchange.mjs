/** Two hunters on a local World 1 Exchange: Ann lists Small Health Potions from her belt in the Exchange window, Bea buys them in hers. */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = '/home/user/monster-gate';
const OUT = '/tmp/claude-0/s/183195263864/scratchpad/belt';
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const PORT = 4233;
const DOC = {};
const srv = await startWorld({ tickMs: 1000 / 15, gatherTools: false, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
srv.world.persist.adapter.statOverrides = { version: 6, data: {} };
await srv.world.syncStatOverrides();
const out = [];
const say = (...a) => { const t = a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); out.push(t); console.log(t); writeFileSync(`${OUT}/exchange-log.txt`, out.join('\n')); };
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const problems = [];
const mk = async (tok) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${tok} pageerror ${e.message}`));
  page.on('console', (m) => { const t = m.text(); if (/TypeError|ReferenceError/.test(t)) problems.push(`${tok} ${t.slice(0, 300)}`); });
  await page.route('**/rest/v1/stat_overrides*', (route) => route.fulfill({ json: [{ data: DOC, version: 7 }] }));
  await page.addInitScript((tok) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: tok }));
  }, tok);
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1&server=${encodeURIComponent(srv.url)}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.evaluate(async (tok) => {
    const g = window.__game;
    (await import('/src/systems/saveio.js')).freezeSaves(false); g.progress.sessionOnly = false;
    const name = tok === 'ann' ? 'Ann' : 'Bea';
    if (!g.roster.chars.length) g.roster.create({ name, look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
    const c = g.roster.chars[0]; c.name = name; g.charSelect.selectedId = c.id;
    g.enterWorld(c);
  }, tok);
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
  await page.evaluate((tok) => localStorage.setItem('monster-gate-account-session', JSON.stringify({ accessToken: tok })), tok);
  await page.evaluate(async () => { const g = window.__game; history.replaceState({}, '', location.pathname + location.search + '&mmo=1'); g.hud.closePanel?.(); await g.ensureOnlineClient(); });
  await page.waitForFunction(() => window.__game?.mmo?.you?.id, null, { timeout: 60000 }).catch(() => say(tok, 'no self id'));
  await page.evaluate(() => document.querySelector('.fr-skip')?.click());
  return page;
};

const belt = (pg) => pg.evaluate(() => { const g = window.__game; const it = g.baseItems.find((i) => i.id === 'potion'); return { hotbar: it?.count ?? null, save: g.progress.data.stock?.potion ?? null, gold: g.gold }; });
const record = async (name) => { const s = [...srv.world.players.values()].find((p) => p.name === name); const r = await srv.world.persist.loadCharacter(s.charId || s.userId); return { stock: r?.state?.stock, gold: r?.state?.gold }; };
const seed = async (pg, name, stock, gold) => {
  await pg.evaluate(({ stock, gold }) => {
    const g = window.__game;
    for (const [id, n] of Object.entries(stock)) { const it = g.baseItems.find((i) => i.id === id); if (it) it.count = n; g.progress.setStock(id, n); }
    g.gold = gold; g.progress.data.gold = gold; g.progress.save(); g.itemsChanged(); g.hud.setGold(gold);
  }, { stock, gold });
  const s = [...srv.world.players.values()].find((p) => p.name === name);
  const key = s.charId || s.userId;
  await srv.world.persist.saveCharacter(key, { stock, gold }, { immediate: true });
};
const { MARKET } = await import(`${ROOT}/src/data/market.js`);
// World 1 refuses a long jump from the client, so both sides move the hunter: the record where it stands and the game.
const toPlaza = async (pg, dx, name) => {
  const sess = [...srv.world.players.values()].find((p) => p.name === name);
  Object.assign(sess, { x: MARKET.plaza.x + dx, z: MARKET.plaza.z });
  await pg.evaluate(({ x, z }) => { const p = window.__game.player; p.pos.x = x; p.pos.z = z; }, { x: MARKET.plaza.x + dx, z: MARKET.plaza.z });
};
const clickText = (pg, sel, re) => pg.evaluate(({ sel, re }) => { const b = [...document.querySelectorAll(sel)].find((x) => new RegExp(re).test(x.textContent)); b?.click(); return !!b; }, { sel, re });
try {
  const ann = await mk('ann');
  const bea = await mk('bea');
  await seed(ann, 'Ann', { potion: 10, manapotion: 2 }, 0);
  await seed(bea, 'Bea', { potion: 3 }, 500);
  await toPlaza(ann, 0, 'Ann');
  await toPlaza(bea, 2, 'Bea');
  await ann.waitForTimeout(3000);
  say('START ann', await belt(ann), await record('Ann'), 'bea', await belt(bea), await record('Bea'));
  // Ann: Exchange -> Sell -> Small Health Potion x4 for 40 gold.
  await ann.evaluate(() => window.__game.openExchange());
  await ann.waitForFunction(() => window.__game.mmo?.marketReady, null, { timeout: 20000 });
  await ann.waitForTimeout(1500);
  say('ANN sell tab', await clickText(ann, '.ex-tabs .mg-tab', '^Sell'));
  await ann.waitForTimeout(1500);
  say('ANN rows', await ann.evaluate(() => [...document.querySelectorAll('.ex-pick-row')].map((r) => r.textContent.replace(/\s+/g, ' ').trim())));
  await ann.screenshot({ path: `${OUT}/e1-ann-sell-list.png` });
  say('ANN picks', await clickText(ann, '.ex-pick-row', 'Small Health Potion'));
  await ann.waitForTimeout(1200);
  await ann.evaluate(() => {
    const set = (el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
    const q = document.querySelector('.ex-qtyrow input'); if (q) set(q, 4);
  });
  await ann.waitForTimeout(400);
  await ann.evaluate(() => {
    const set = (el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
    const ins = [...document.querySelectorAll('.ex-price-in')]; if (ins.length > 1) set(ins[0], 10); const p = [...document.querySelectorAll('.ex-price-in')].pop(); if (p) set(p, 40);
  });
  await ann.waitForTimeout(600);
  await ann.screenshot({ path: `${OUT}/e2-ann-sell-form.png` });
  say('ANN list enabled', await ann.evaluate(() => { const b = document.querySelector('[data-role="list"]'); return b ? !b.disabled : null; }));
  await ann.evaluate(() => document.querySelector('[data-role="list"]')?.click());
  await ann.waitForTimeout(2500);
  say('ANN after list', await belt(ann), await record('Ann'), 'note', await ann.evaluate(() => document.querySelector('.ex-note, .ex-say, [role="status"]')?.textContent || ''));
  await ann.screenshot({ path: `${OUT}/e3-ann-listed.png` });
  // Bea: Exchange -> Browse -> buy the lot.
  await bea.evaluate(() => window.__game.openExchange());
  await bea.waitForFunction(() => window.__game.mmo?.marketReady, null, { timeout: 20000 });
  await bea.waitForTimeout(1500);
  say('BEA browse tab', await clickText(bea, '.ex-tabs .mg-tab', '^Browse'));
  await bea.waitForFunction(() => [...document.querySelectorAll('.ex-card')].some((c) => /Small Health Potion/.test(c.textContent)), null, { timeout: 15000 });
  say('BEA card', await bea.evaluate(() => [...document.querySelectorAll('.ex-card')].find((c) => /Small Health Potion/.test(c.textContent)).textContent.replace(/\s+/g, ' ').trim()));
  await bea.waitForTimeout(1500);
  await bea.screenshot({ path: `${OUT}/e4-bea-browse.png` });
  await bea.evaluate(() => { const c = [...document.querySelectorAll('.ex-card')].find((x) => /Small Health Potion/.test(x.textContent)); [...c.querySelectorAll('.ex-buy button')].pop()?.click(); });
  await bea.waitForTimeout(800);
  await bea.screenshot({ path: `${OUT}/e5-bea-confirm.png` });
  say('BEA confirm', await bea.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((x) => x.textContent.trim() === 'Buy').pop(); b?.click(); return !!b; }));
  await bea.waitForTimeout(3000);
  say('BEA after buy', await belt(bea), await record('Bea'));
  await bea.screenshot({ path: `${OUT}/e6-bea-bought.png` });
  await ann.waitForTimeout(1500);
  say('ANN after sale', await belt(ann), await record('Ann'));
  await ann.screenshot({ path: `${OUT}/e7-ann-sold-notice.png` });
} catch (e) {
  say('ERR', e.message);
} finally {
  say('PROBLEMS', problems.length, problems.slice(0, 10));
  await browser.close();
  await vite.close();
  await srv.close();
  process.exit(0);
}
