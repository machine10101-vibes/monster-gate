import { createRequire } from 'node:module';
const ROOT = '/home/user/monster-gate';
const OUT = process.env.OUT || '.';
const TAG = process.env.TAG || 'now';
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium, devices } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const PORT = +(process.env.PORT || 4381);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const want = (process.argv[2] || 'all').split(',');
const DEV = [
  ['android-s21', { ...devices['Galaxy S9+ landscape'], viewport: { width: 800, height: 360 }, screen: { width: 800, height: 360 } }],
  ['pixel7', devices['Pixel 7 landscape']],
  ['iphone15', devices['iPhone 15 Pro landscape']],
  ['iphonese', devices['iPhone SE landscape']],
  ['pixel7-portrait', devices['Pixel 7']],
].filter(([n]) => want.includes('all') || want.includes(n));
for (const [name, d] of DEV) {
  const ctx = await browser.newContext({ ...d, deviceScaleFactor: +(process.env.DSF || 1) });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(e.message.slice(0, 150)));
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`http://127.0.0.1:${PORT}/play/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 300000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = window.__game; const cls = ['warrior', 'rogue', 'ranger', 'paladin', 'mage']; for (const [i, n] of ['Machine', 'Krator', 'Coinkinng', 'Enforcer', 'Kinng'].entries()) if (!g.roster.chars.find((c) => c.name === n)) g.roster.create({ name: n, look: { skin: i % 3, hair: i % 4, style: 0, tunic: i, beard: false }, classId: cls[i] }); g.charSelect.hideForm?.(); g.charSelect.refresh(); g.charSelect.select?.(g.roster.chars[2].id); });
  if (process.env.TOOLBAR) { const v = page.viewportSize(); await page.setViewportSize({ width: v.width, height: v.height - 56 }); console.log('shrunk', await page.evaluate(() => [document.getElementById('app').style.height, innerHeight, visualViewport.height])); await page.waitForTimeout(2500); console.log('shrunk+2.5s', await page.evaluate(() => [document.getElementById('app').style.height, innerHeight])); await page.setViewportSize(v); await page.waitForTimeout(2500); console.log('grown+2.5s', await page.evaluate(() => [document.getElementById('app').style.height, innerHeight])); }
  await page.waitForTimeout(4000);
  // a tap, as a player would
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 200 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); const st = getComputedStyle(e); return st.display === 'none' || !b.width ? 'hidden' : [b.left, b.top, b.width, b.height].map(Math.round); };
    return { vp: [innerWidth, innerHeight], html: document.documentElement.className, body: document.body.className, app: r('#app'), canvas: r('#game'), cs: r('#charselect'), panel: r('#cs-panel'), top: r('.cs-top'), plates: r('#cs-plates'), fs: r('#cs-fs'), plateRects: [...document.querySelectorAll('.cs-plate')].map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); }), canvasPx: [document.getElementById('game').width, document.getElementById('game').height] };
  });
  console.log(name, JSON.stringify(info), errs);
  await page.screenshot({ path: `${OUT}/${TAG}-${name}.png` });
  if (process.env.MIN) { await page.evaluate(() => window.__game.charSelect.togglePanelMinimized?.(true)); await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/${TAG}-${name}-min.png` }); }
  if (process.env.FORM) { await page.evaluate(() => { const c = window.__game.charSelect; c.togglePanelMinimized?.(false); c.showForm(); }); await page.waitForTimeout(1500); await page.screenshot({ path: `${OUT}/${TAG}-${name}-form.png` }); }
  await ctx.close();
}
await browser.close(); await vite.close();
