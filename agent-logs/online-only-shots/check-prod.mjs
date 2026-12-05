/**
 * Online-only check (a): the production build. Run `npx vite build` first.
 *   node agent-logs/online-only-shots/check-prod.mjs
 * Serves dist/ with vite preview and shows that a visitor only gets sign-in, that no guest / solo
 * entry is on the page, and that window.__game.playAsGuest() (and forcing a guest session) cannot
 * start a hunt.
 */
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const PORT = 4317;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { preview } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);

const server = await preview({ root: ROOT, configFile: `${ROOT}/vite.config.js`, preview: { host: '127.0.0.1', port: PORT, strictPort: true } });
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const out = { errors: [] };
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`); };

async function open(url, { session = null, mode = null, scale = 2 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: scale });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => out.errors.push(e.message));
  await page.addInitScript(([session, mode]) => {
    localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1');
    if (mode) localStorage.setItem('mg-world-mode', mode);
    if (session) localStorage.setItem('monster-gate-account-session', JSON.stringify(session));
  }, [session, mode]);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.waitForTimeout(1500);
  return { ctx, page };
}

const visible = (page) => page.evaluate(() => [...document.querySelectorAll('button')]
  .filter((b) => b.offsetParent !== null && getComputedStyle(b).visibility !== 'hidden')
  .map((b) => (b.textContent || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim()));
const state = (page) => page.evaluate(() => {
  const g = window.__game;
  return {
    started: !!g.started,
    wallet: g.wallet ? g.wallet.kind : null,
    camp: !!g.charSelect?.active,
    titleShown: !document.getElementById('title').classList.contains('hidden'),
    hudShown: !document.getElementById('hud').classList.contains('hidden'),
    debug: !!g.debug,
    debugBadge: !!document.getElementById('debug-badge'),
    worldView: !!g.worldView,
    mode: localStorage.getItem('mg-world-mode'),
    search: location.search,
    status: document.getElementById('wallet-status')?.textContent,
    text: document.body.innerText,
  };
});
const NO_OFFLINE = /play as guest|guest or sign in|solo — offline|play solo|play offline|stay solo/i;

try {
  // 1. A signed-out visitor on the plain URL, with an old remembered 'offline' mode.
  {
    const { ctx, page } = await open(`http://127.0.0.1:${PORT}/`, { mode: 'offline' });
    const buttons = await visible(page);
    const s = await state(page);
    console.log('title buttons:', JSON.stringify(buttons));
    console.log('title status :', s.status);
    check('title shows only sign-in choices', JSON.stringify(buttons.filter((b) => /account|sign in|klever/i.test(b))) === JSON.stringify(['Create an account', 'Sign in with email', 'Log in with Klever']));
    check('no guest / solo control in the DOM', await page.evaluate(() => !document.querySelector('#btn-guest, #pick-solo, #cs-play-solo, #world-auth-solo, #set-world-solo')));
    check('no guest / solo copy on the page', !NO_OFFLINE.test(s.text) && !buttons.some((b) => NO_OFFLINE.test(b)));
    check('signed out: title is up, no hunt', s.titleShown && !s.started && !s.hudShown && !s.camp && s.wallet === null);
    await page.screenshot({ path: `${HERE}/prod-title-signed-out.png` });

    const ret = await page.evaluate(() => window.__game.playAsGuest());
    await page.waitForTimeout(800);
    const after = await state(page);
    check('window.__game.playAsGuest() refuses in a production build', ret === false && after.wallet === null && !after.camp && !after.started, `returned ${ret}`);

    // Force what playAsGuest used to do and try every door behind it.
    const forced = await page.evaluate(async () => {
      const g = window.__game;
      const before = { wallet: g.wallet, roster: g.roster };
      g.wallet = { kind: 'guest', address: 'guest:local' };
      const fake = { id: 'c1', name: 'Forced', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' };
      g.roster = g.roster || { get: () => fake, chars: [fake], played() {}, charKey: () => 'forced', touch() {}, save() {} };
      g.character = fake;
      let threw = '';
      try { await g.enterWorld(fake); } catch (e) { threw += `enterWorld:${e.message};`; }
      try { await g.start(); } catch (e) { threw += `start:${e.message};`; }
      const res = { started: !!g.started, threw };
      g.wallet = before.wallet; g.roster = before.roster; g.character = null;
      return res;
    });
    check('a forced guest session cannot enter the world or start a hunt', forced.started === false, JSON.stringify(forced));
    check("the remembered 'offline' mode was not honoured or rewritten into a hunt", (await state(page)).started === false);
    await ctx.close();
  }

  // 2. Signed out on ?mmo=1: sign-in, and the URL is not rewritten to an offline one.
  {
    const { ctx, page } = await open(`http://127.0.0.1:${PORT}/?mmo=1`);
    const s = await state(page);
    check('signed out on ?mmo=1: sign-in only, no hunt, no offline fallback', s.titleShown && !s.started && s.wallet === null && s.mode !== 'offline' && /mmo=1/.test(s.search), JSON.stringify({ search: s.search, mode: s.mode }));
    await page.click('#btn-account-signin');
    await page.waitForTimeout(600);
    check('Sign in with email opens the account form', await page.evaluate(() => !document.getElementById('account-panel').classList.contains('hidden')));
    await page.screenshot({ path: `${HERE}/prod-signin-form.png` });
    await ctx.close();
  }

  // 3. Debug and mock flags do nothing in production.
  {
    const { ctx, page } = await open(`http://127.0.0.1:${PORT}/?debug=1&mmo=1&mock=1&mockwake=5&unlock=1`);
    const s = await state(page);
    const ret = await page.evaluate(() => window.__game.playAsGuest());
    check('?debug=1 / ?mock=1 / ?mockwake are ignored in production', !s.debug && !s.debugBadge && !s.worldView && !s.started && ret === false);
    await ctx.close();
  }
  check('zero page errors', out.errors.length === 0, out.errors.join(' | '));
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
console.log(failed ? `\n${failed} check(s) FAILED` : '\nall production checks passed');
process.exit(failed ? 1 : 0);
