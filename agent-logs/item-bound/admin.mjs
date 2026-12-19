/** The admin Balance page's Bound or tradeable sheet, against a stubbed admin function. */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = '/home/user/monster-gate';
const OUT = '/tmp/claude-0/s/183195263864/scratchpad/bound';
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const PORT = 4231;
const out = [];
const say = (...a) => { const t = a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); out.push(t); console.log(t); writeFileSync(`${OUT}/admin-log.txt`, out.join('\n')); };
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const problems = [];
const saves = [];
let doc = { gear: {}, monsters: {} };
let version = 4;
try {
  for (const [w, h, tag] of [[1280, 860, 'wide'], [390, 844, 'phone']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push(`${tag} pageerror ${e.message}`));
    page.on('console', (m) => { const t = m.text(); if (/TypeError|ReferenceError|SyntaxError/.test(t)) problems.push(`${tag} ${t.slice(0, 300)}`); });
    page.on('dialog', (d) => { say(tag, 'DIALOG', d.message().slice(0, 400)); d.accept(); });
    await page.route('**/functions/v1/admin', async (route) => {
      const body = JSON.parse(route.request().postData() || '{}');
      if (body.op === 'stats_get') return route.fulfill({ json: { overrides: doc, version, log: [] } });
      if (body.op === 'stats_save') { saves.push(body.overrides); doc = body.overrides; version += 1; return route.fulfill({ json: { overrides: doc, version, count: 1, changed: 1 } }); }
      return route.fulfill({ status: 404, json: { error: 'stub' } });
    });
    await page.goto(`http://127.0.0.1:${PORT}/admin.html`, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForTimeout(1500);
    await page.evaluate(async () => {
      document.body.innerHTML = '<main class="stage" id="stage" style="padding:12px"></main>';
      const m = await import('/src/admin/balance.js');
      await m.mountBalance(document.getElementById('stage'), { accessToken: 'x', expiresAt: new Date(Date.now() + 3600e3).toISOString(), sessionId: 's' });
    });
    await page.waitForSelector('.bal-top select[data-bal="section"]', { timeout: 120000 });
    await page.selectOption('.bal-top select[data-bal="section"]', 'trade');
    await page.waitForSelector('.bal-bound-row', { timeout: 30000 });
    await page.waitForTimeout(2500);
    say(tag, 'SHEET', await page.evaluate(() => ({ rows: document.querySelectorAll('.bal-bound-row').length, count: document.querySelector('.bal-count')?.textContent, picks: [...document.querySelectorAll('.bal-seg select')].map((s) => [...s.options].map((o) => o.textContent)), sideways: document.documentElement.scrollWidth > innerWidth })));
    await page.screenshot({ path: `${OUT}/a1-${tag}-sheet.png` });
    if (tag === 'wide') {
      await page.selectOption('.bal-top select[data-bal="section"]', 'gear');
      await page.waitForTimeout(6000);
      await page.screenshot({ path: `${OUT}/a0-gear-sheet.png` });
      say('THUMBS gear', await page.evaluate(() => [...document.querySelectorAll('.bal-thumb')].slice(0, 4).map((t) => t.querySelector('canvas') ? 'canvas' : t.textContent)));
      await page.selectOption('.bal-top select[data-bal="section"]', 'trade');
      await page.waitForTimeout(6000);
      await page.screenshot({ path: `${OUT}/a1b-trade-later.png` });
    }
    if (tag === 'phone') break;
    // A mount: bound by default. Untick it.
    await page.fill('#bal-q', 'alpha warhorse');
    await page.waitForTimeout(800);
    const row = async (name) => page.evaluate((name) => { const r = [...document.querySelectorAll('.bal-bound-row')].find((x) => x.querySelector('b')?.textContent === name); return r && { checked: r.querySelector('.bal-bound').checked, scan: r.querySelector('.bal-scan').textContent, badge: r.querySelector('.bal-badge').textContent }; }, name);
    say('ALPHA before', await row('Alpha Warhorse'));
    await page.locator('.bal-bound-row', { hasText: 'Alpha Warhorse' }).first().locator('.bal-bound-wrap').click();
    await page.waitForTimeout(300);
    say('ALPHA after untick', await row('Alpha Warhorse'), 'save bar', await page.textContent('.bal-count-now'));
    await page.locator('.bal-bound-row', { hasText: 'Alpha Warhorse' }).first().locator('.bal-card').click();
    await page.waitForTimeout(800);
    say('ALPHA detail', await page.evaluate(() => document.querySelector('#bal-detail')?.innerText.slice(0, 700)));
    await page.screenshot({ path: `${OUT}/a2-alpha-tradeable.png` });
    // A forged helm: tradeable by default. Tick it in the editor's own box.
    await page.fill('#bal-q', 'budgescale helm');
    await page.waitForTimeout(800);
    await page.locator('.bal-bound-row', { hasText: 'Budgescale Helm' }).first().locator('.bal-card').click();
    await page.waitForTimeout(600);
    await page.locator('.bal-bound-big').click();
    await page.waitForTimeout(300);
    say('HELM after tick', await row('Budgescale Helm'), 'detail', await page.evaluate(() => document.querySelector('#bal-detail .bal-reqline')?.textContent));
    // Bulk: bind every bag good that matches "copper".
    await page.selectOption('.bal-top select[data-bal="trade-kind"]', 'good');
    await page.fill('#bal-q', 'copper ore');
    await page.waitForTimeout(800);
    say('GOODS shown', await page.evaluate(() => [...document.querySelectorAll('.bal-bound-row b')].map((b) => b.textContent)));
    await page.click('[data-bal="bound-all"][data-v="1"]');
    await page.waitForTimeout(400);
    say('save bar', await page.textContent('.bal-count-now'));
    await page.click('[data-bal="save"]');
    await page.waitForTimeout(1500);
    say('SAVED', saves.at(-1)?.bound, 'msg', await page.textContent('.bal-msg'));
    // Shown after the reload from the "server": the choices stick, and Bound only filters.
    await page.selectOption('.bal-top select[data-bal="trade-kind"]', 'all');
    await page.selectOption('.bal-top select[data-bal="trade-show"]', 'bound');
    await page.fill('#bal-q', '');
    await page.waitForTimeout(1200);
    say('BOUND ONLY', await page.evaluate(() => ({ count: document.querySelector('.bal-count')?.textContent, first: [...document.querySelectorAll('.bal-bound-row b')].slice(0, 6).map((b) => b.textContent) })));
    await page.screenshot({ path: `${OUT}/a3-bound-only.png` });
    await ctx.close();
  }
} catch (e) {
  say('ERR', e.message);
} finally {
  say('PROBLEMS', problems.length, problems.slice(0, 10));
  await browser.close();
  await vite.close();
  process.exit(0);
}
