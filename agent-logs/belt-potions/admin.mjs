/** The admin Balance page's Bound or tradeable sheet, Potions tab, against a stubbed admin function. */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = '/home/user/monster-gate';
const OUT = '/tmp/claude-0/s/183195263864/scratchpad/belt';
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const PORT = 4235;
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
    // The Potions tab: both belt potions, tradeable by default. Bind the Spirit Philter and save.
    await page.selectOption('.bal-top select[data-bal="trade-kind"]', 'stock');
    await page.waitForTimeout(1500);
    const rows = () => page.evaluate(() => [...document.querySelectorAll('.bal-bound-row')].map((r) => ({ name: r.querySelector('b')?.textContent, sub: r.querySelector('small, .bal-sub')?.textContent, bound: r.querySelector('.bal-bound').checked })));
    say(tag, 'POTIONS', await rows());
    await page.screenshot({ path: `${OUT}/a1-${tag}-potions.png` });
    if (tag === 'phone') { await ctx.close(); break; }
    await page.locator('.bal-bound-row', { hasText: 'Spirit Philter' }).first().locator('.bal-bound-wrap').click();
    await page.waitForTimeout(300);
    await page.click('[data-bal="save"]');
    await page.waitForTimeout(1500);
    say('SAVED', saves.at(-1)?.bound, 'msg', await page.textContent('.bal-msg'), 'after', await rows());
    await page.screenshot({ path: `${OUT}/a2-potions-saved.png` });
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
