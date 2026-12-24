/**
 * The Low graphics pop-up after a restart: shown on an iPad for a page that ended while visible, not for one that
 * ended hidden, nor for a duplicated tab whose original is still running, and never on a computer.
 */
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const ROOT = '/home/user/monster-gate';
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium, devices } = req('playwright');
const { defaultBrowserType, ...IPAD } = devices['iPad (gen 7) landscape'];
const PC = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 };
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
// `node check.mjs ends` and `node check.mjs copies` run one half each, side by side if there is room.
const PART = process.argv[2] || '';
const PORT = PART === 'copies' ? 4242 : 4241;
const out = [];
const say = (...a) => { const t = a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); out.push(t); console.log(t); writeFileSync(`${ROOT}/agent-logs/restart-prompt/log${PART && `-${PART}`}.txt`, out.join('\n')); };
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const problems = [];
async function run(label, mark, expectPopup, { device = IPAD, offer = null } = {}) {
  const ctx = await browser.newContext(device);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${label} pageerror ${e.message}`));
  await page.addInitScript(({ mark, offer }) => {
    if (offer && !sessionStorage.getItem('offered')) { localStorage.setItem('mg-low-offer', JSON.stringify(offer)); sessionStorage.setItem('offered', '1'); }
    if (mark && !sessionStorage.getItem('seeded')) { sessionStorage.setItem('mg-play-run', JSON.stringify(mark)); sessionStorage.setItem('seeded', '1'); }
  }, { mark, offer });
  await page.goto(`http://127.0.0.1:${PORT}/play/`);
  let shown = false;
  // The question comes before the game marks the page as its own: whichever is first settles it.
  const pid = mark?.pid || '';
  await page.waitForFunction((old) => { if (document.querySelector('#low-gfx')) return true; try { const m = JSON.parse(sessionStorage.getItem('mg-play-run') || 'null'); return !!m?.pid && m.pid !== old; } catch { return false; } }, pid, { timeout: 60000 });
  shown = await page.evaluate(() => !!document.querySelector('#low-gfx'));
  const offerLeft = await page.evaluate(() => localStorage.getItem('mg-low-offer') !== null);
  const stored = await page.evaluate(() => sessionStorage.getItem('mg-play-run'));
  say(label, { popup: shown, expected: expectPopup, ok: shown === expectPopup && offerLeft === shown, offerLeft, markNow: stored && JSON.parse(stored) });
  if (shown) await page.screenshot({ path: `${ROOT}/agent-logs/restart-prompt/${label}.png` });
  await ctx.close();
  return shown === expectPopup && offerLeft === shown;
}
const results = [];
if (PART !== 'copies') {
  results.push(await run('visible-crash', { stage: 'world', t: Date.now() - 5000, q: 'high', hidden: false }, true));
  results.push(await run('hidden-end', { stage: 'world', t: Date.now() - 600000, q: 'high', hidden: true }, false));
  results.push(await run('no-mark', null, false));
  results.push(await run('pc-visible-end', { stage: 'world', t: Date.now() - 5000, q: 'high', hidden: false }, false, { device: PC }));
  results.push(await run('pc-offer-left-by-an-older-build', null, false, { device: PC, offer: { stage: 'title', t: Date.now() - 86400000 } }));
}
if (PART !== 'ends') {
  // A duplicated tab: page A runs; page B, in the same browser, starts with a copy of A's mark (as Chrome's Duplicate does).
  {
    const ctx = await browser.newContext(IPAD);
    const a = await ctx.newPage();
    a.on('pageerror', (e) => problems.push(`dup-a pageerror ${e.message}`));
    await a.goto(`http://127.0.0.1:${PORT}/play/`);
    await a.waitForFunction(() => { try { return !!JSON.parse(sessionStorage.getItem('mg-play-run') || 'null')?.pid; } catch { return false; } }, null, { timeout: 30000 });
    const markA = JSON.parse(await a.evaluate(() => sessionStorage.getItem('mg-play-run')));
    const b = await ctx.newPage();
    b.on('pageerror', (e) => problems.push(`dup-b pageerror ${e.message}`));
    await b.addInitScript((mark) => {
      if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('mg-play-run', JSON.stringify(mark)); sessionStorage.setItem('seeded', '1'); }
    }, { ...markA, hidden: false });
    await b.goto(`http://127.0.0.1:${PORT}/play/`);
    // Software rendering keeps A busy for seconds, so B may show the pop-up before A answers; it must be withdrawn
    // once A answers, and B's game must then start with its own page id.
    let shownAtFirst = false;
    try { await b.waitForSelector('#low-gfx', { state: 'visible', timeout: 15000 }); shownAtFirst = true; } catch { shownAtFirst = false; }
    try {
      await b.waitForFunction((pid) => { try { return JSON.parse(sessionStorage.getItem('mg-play-run') || 'null')?.pid !== pid; } catch { return false; } }, markA.pid, { timeout: 60000 });
    } catch { /* checked below */ }
    const shown = await b.evaluate(() => !!document.querySelector('#low-gfx'));
    const markB = JSON.parse(await b.evaluate(() => sessionStorage.getItem('mg-play-run')) || 'null');
    const ok = !shown && !!markB?.pid && markB.pid !== markA.pid;
    say('duplicate-of-running-tab', { shownAtFirst, popupAtEnd: shown, ok, newPid: markB?.pid !== markA.pid });
    results.push(ok);
    await ctx.close();
  }
  results.push(await run('copied-mark-page-gone', { stage: 'world', t: Date.now() - 5000, q: 'high', hidden: false, pid: 'gone-page' }, true));
}
say('problems', problems);
say('all ok', results.every(Boolean));
await browser.close();
await vite.close();
process.exit(0);
