import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate';
const OUT = process.env.OUT || '/tmp/apple-shots';
(await import('node:fs')).mkdirSync(OUT, { recursive: true });
const PORT = 4341;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium, devices } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const MAC_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
const want = (process.argv[2] || 'all').split(',');
const DEV = [
  ['iphone-se', devices['iPhone SE']],
  ['iphone-se-land', devices['iPhone SE landscape']],
  ['iphone-15', devices['iPhone 15 Pro']],
  ['iphone-15-land', devices['iPhone 15 Pro landscape']],
  ['iphone-15max', devices['iPhone 15 Pro Max']],
  ['ipad-mini', devices['iPad Mini']],
  ['ipad-pro-land', { ...devices['iPad Pro 11 landscape'], userAgent: MAC_UA }],
  ['mac-safari', { viewport: { width: 1440, height: 820 }, userAgent: MAC_UA, deviceScaleFactor: 1, isMobile: false, hasTouch: false }],
].filter(([n]) => want.includes('all') || want.includes(n));

/** Layout faults the page can measure itself. */
const audit = (page) => page.evaluate(() => {
  const W = innerWidth, H = innerHeight;
  const vis = (e) => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const name = (e) => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')) + (e.textContent ? ` "${e.textContent.trim().slice(0, 18)}"` : '');
  const off = [], small = [], tiny = [];
  for (const e of document.querySelectorAll('button, a[href], input, select, textarea, [role=button]')) {
    if (!vis(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.right > W + 1 || r.bottom > H + 1 || r.left < -1 || r.top < -1) {
      // Inside a scrolling box it is fine.
      let p = e.parentElement, scroll = false;
      while (p && p !== document.body) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowY + s.overflowX) && p.scrollHeight > p.clientHeight + 2) { scroll = true; break; } p = p.parentElement; }
      if (!scroll) off.push(`${name(e)} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}]`);
    }
    if ((r.width < 30 || r.height < 30) && e.tagName !== 'INPUT') small.push(`${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (/INPUT|TEXTAREA|SELECT/.test(e.tagName) && !/checkbox|radio|range|hidden/.test(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16) tiny.push(`${name(e)} ${getComputedStyle(e).fontSize}`);
  }
  return {
    W, H, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
    hOverflow: document.documentElement.scrollWidth > W + 1,
    touch: document.body.classList.contains('touch'),
    off: off.slice(0, 12), small: small.slice(0, 12), tinyInputs: tiny.slice(0, 8),
  };
});

const results = {};
for (const [name, d] of DEV) {
  const ctx = await browser.newContext({ ...d, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  const r = results[name] = { errs };
  try {
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForTimeout(9000);
    r.landing = await audit(page);
    await page.screenshot({ path: `${OUT}/${name}-1-landing.png` });
    await page.screenshot({ path: `${OUT}/${name}-1-landing-full.png`, fullPage: true });
    await page.goto(`http://127.0.0.1:${PORT}/play/?debug=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 300000 });
    await page.waitForTimeout(1500);
    r.title = await audit(page);
    await page.screenshot({ path: `${OUT}/${name}-2-title.png` });
    await page.evaluate(() => window.__game.playAsGuest());
    await page.waitForTimeout(2500);
    r.create = await audit(page);
    await page.screenshot({ path: `${OUT}/${name}-3-create.png` });
    await page.evaluate(() => { const g = window.__game; if (!g.roster.chars.length) g.roster.create({ name: 'Apple', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' }); const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c); });
    await page.waitForFunction(() => window.__game?.started, null, { timeout: 300000 });
    await page.waitForTimeout(4000);
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip tutorial/.test(b.textContent)) b.click(); }));
    await page.waitForTimeout(800);
    r.hud = await audit(page);
    await page.screenshot({ path: `${OUT}/${name}-4-hud.png` });
    for (const panel of ['bag', 'map', 'options']) {
      await page.evaluate((p) => { const g = window.__game; g.hud.closePanel?.(); if (p === 'map') (g.hud.openMap?.(g) ?? g.hud.openPanel('map', g)); else g.hud.openPanel(p, g); }, panel).catch((e) => { r[panel + 'Err'] = e.message.slice(0, 120); });
      await page.waitForTimeout(1800);
      r[panel] = await audit(page);
      await page.screenshot({ path: `${OUT}/${name}-5-${panel}.png` });
    }
  } catch (e) {
    r.error = e.message.slice(0, 200);
  }
  console.log(name, JSON.stringify(r));
  await ctx.close();
}
await browser.close();
await vite.close();
process.exit(0);
