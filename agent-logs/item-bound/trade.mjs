/** Two hunters on a local World 1: the guild master made the bay horse tradeable and bound Budgescale Helm. Ann trades her horse to Bea. */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = '/home/user/monster-gate';
const OUT = '/tmp/claude-0/s/183195263864/scratchpad/bound';
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { startWorld } = await import(`${ROOT}/server/tests/lib/helpers.js`);
const PORT = 4233;
const DOC = { bound: { gear: { horsemount: false, budgehelm: true } } };
const srv = await startWorld({ tickMs: 1000 / 15, gatherTools: false, allowedOrigins: [`http://127.0.0.1:${PORT}`] });
srv.world.persist.adapter.statOverrides = { version: 6, data: {} };
await srv.world.syncStatOverrides();
const out = [];
const say = (...a) => { const t = a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); out.push(t); console.log(t); writeFileSync(`${OUT}/trade-log.txt`, out.join('\n')); };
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
const rule = (pg) => pg.evaluate(async () => { const m = await import('/src/data/market.js'); return { horse: !!m.tradeable('gear', 'horsemount'), helm: !!m.tradeable('gear', 'budgehelm'), alpha: !!m.tradeable('gear', 'alphamount') }; });
try {
  const ann = await mk('ann');
  const bea = await mk('bea');
  // World 1 and both games take the guild master's list.
  srv.world.persist.adapter.statOverrides = { version: 7, data: DOC };
  say('SERVER sync', await srv.world.syncStatOverrides());
  for (const pg of [ann, bea]) await pg.evaluate(async () => { await (await import('/src/net/statLoad.js')).refreshStatOverrides(); });
  say('RULE ann', await rule(ann), 'bea', await rule(bea));
  // Ann owns the bay horse (in her Mount slot) and a Budgescale Helm, and World 1 holds both.
  await ann.evaluate(() => {
    const g = window.__game;
    Object.defineProperty(g.progress, 'hunterLevel', { get: () => 99, configurable: true });
    g.progress.grantMount('horse', { equip: true });
    g.progress.data.crafted.budgehelm = true;
    g.progress.save();
    g.applyGear();
  });
  await bea.evaluate(() => Object.defineProperty(window.__game.progress, 'hunterLevel', { get: () => 99, configurable: true }));
  await ann.waitForTimeout(4000);
  // What World 1 holds for Ann (a trade draws on it): the same horse and helm.
  {
    const s = [...srv.world.players.values()].find((p) => p.name === 'Ann');
    const key = s.charId || s.userId;
    const before = (await srv.world.persist.loadCharacter(key))?.state?.crafted || {};
    await srv.world.persist.saveCharacter(key, { crafted: { ...before, horsemount: true, budgehelm: true }, armor: { mount: 'horsemount' } }, { immediate: true });
    say('SERVER ann record', key, Object.keys((await srv.world.persist.loadCharacter(key))?.state?.crafted || {}));
  }
  const annId = await ann.evaluate(() => window.__game.mmo.you.id);
  const beaId = await bea.evaluate(() => window.__game.mmo.you.id);
  // Stand them side by side.
  for (const [pg, dx] of [[ann, 0], [bea, 1.5]]) await pg.evaluate((dx) => { const g = window.__game; const p = g.player; p.pos.x = 70 + dx; p.pos.z = 72; }, dx);
  await ann.waitForTimeout(3000);
  say('ANN asks', await ann.evaluate((id) => window.__game.tradeRequest({ id }), beaId));
  await bea.waitForFunction(() => document.querySelector('#trade-invite [data-act="yes"]'), null, { timeout: 20000 });
  say('BEA invite', await bea.evaluate(() => { const b = document.querySelector('#trade-invite [data-act="yes"]'); const t = document.querySelector('#trade-invite')?.innerText; b.click(); return t; }));
  await ann.waitForFunction(() => window.__game.tradeState?.vault, null, { timeout: 20000 });
  await ann.waitForTimeout(1500);
  const picker = await ann.evaluate(() => [...document.querySelectorAll('.tw-item')].map((b) => b.title || b.getAttribute('aria-label') || b.textContent));
  say('ANN picker', picker);
  await ann.screenshot({ path: `${OUT}/t1-ann-picker.png` });
  const added = await ann.evaluate(() => { const b = [...document.querySelectorAll('.tw-item')].find((x) => /Bay Riding Horse/.test(x.title || '')); b?.click(); return !!b; });
  say('ANN offers horse', added);
  await bea.waitForFunction(() => window.__game.tradeState?.theirs?.items?.length, null, { timeout: 15000 });
  say('BEA sees', await bea.evaluate(() => ({ theirs: window.__game.tradeState.theirs.items, cells: [...document.querySelectorAll('.tw-slot.filled')].map((c) => c.title) })));
  await bea.screenshot({ path: `${OUT}/t2-bea-sees-offer.png` });
  // A bound helm sent by hand is dropped by World 1.
  const tid = await ann.evaluate(() => window.__game.tradeState.id);
  for (const stage of [1, 2]) {
    for (const pg of [ann, bea]) await pg.evaluate((stage) => { const st = window.__game.tradeState; window.__game.mmo.tradeAccept(st.id, stage); }, stage);
    if (stage === 1) await ann.waitForFunction(() => window.__game.tradeState?.stage === 2, null, { timeout: 15000 });
    if (stage === 1) await bea.waitForFunction(() => window.__game.tradeState?.stage === 2, null, { timeout: 15000 });
  }
  await ann.waitForFunction(() => !window.__game.tradeState, null, { timeout: 15000 });
  await bea.waitForFunction(() => !window.__game.tradeState, null, { timeout: 15000 });
  const holds = (pg) => pg.evaluate(() => { const pr = window.__game.progress; return { horse: pr.crafted('horsemount'), slot: pr.data.armor.mount || null, helm: pr.crafted('budgehelm'), owned: pr.mounts.owned }; });
  say('AFTER ann', await holds(ann), 'bea', await holds(bea), 'trade', tid);
  // Bea equips the horse and rides it; Ann sees her on it.
  await bea.evaluate(() => { const g = window.__game; g.setActiveMount('horse'); g.toggleMount(); });
  await bea.waitForTimeout(6000);
  const beaRemote = (pg, id) => pg.evaluate((id) => { const g = window.__game; const r = g.remotes?.get?.(id) || g.mmo?.remotes?.get?.(id) || [...(g.remotes?.values?.() || [])].find((x) => x.id === id); return { found: !!r, mount: r?.body?.mountKind ?? r?.mountKind ?? null }; }, id);
  say('BEA riding', await bea.evaluate(() => window.__game.player.mountKind || null), 'ANN sees bea', await beaRemote(ann, beaId));
  await ann.screenshot({ path: `${OUT}/t3-ann-sees-bea-riding.png` });
  // Ann's slot is empty now: the mount button says so.
  await ann.evaluate(() => window.__game.toggleMount());
  await ann.waitForTimeout(500);
  say('ANN button', await ann.evaluate(() => ({ riding: window.__game.player.mountKind || null, toast: document.querySelector('.toast, #toast')?.textContent || '' })));
  // The helm still cannot be offered: sent by hand, World 1 drops it.
  say('ANN asks again', await ann.evaluate((id) => window.__game.tradeRequest({ id }), beaId));
  await bea.waitForFunction(() => document.querySelector('#trade-invite [data-act="yes"]'), null, { timeout: 20000 });
  say('BEA invite', await bea.evaluate(() => { const b = document.querySelector('#trade-invite [data-act="yes"]'); const t = document.querySelector('#trade-invite')?.innerText; b.click(); return t; }));
  await ann.waitForFunction(() => window.__game.tradeState?.vault, null, { timeout: 20000 });
  await ann.evaluate(() => { const st = window.__game.tradeState; window.__game.mmo.tradeOffer(st.id, { gold: 0, items: [{ kind: 'gear', id: 'budgehelm', qty: 1 }] }, 20); });
  await ann.waitForTimeout(2500);
  say('HELM by hand: bea sees', await bea.evaluate(() => window.__game.tradeState?.theirs?.items || null), 'ann picker', await ann.evaluate(() => [...document.querySelectorAll('.tw-item')].map((b) => b.title)));
  await ann.evaluate(() => window.__game.hud.closePanel());
} catch (e) {
  say('ERR', e.message);
} finally {
  say('PROBLEMS', problems.length, problems.slice(0, 10));
  await browser.close();
  await vite.close();
  await srv.close();
  process.exit(0);
}
