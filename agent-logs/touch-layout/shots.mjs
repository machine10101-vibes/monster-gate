/**
 * Pictures of the touch HUD on phones, for before and after: `node agent-logs/touch-layout/shots.mjs <out dir> [ROOT]`.
 * Dev guest (`?debug=1`, `playAsGuest()`), a warrior, with the mount button shown.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = process.argv[3] || '/home/user/monster-gate';
const OUT = process.argv[2] || '/tmp/touch-shots';
mkdirSync(OUT, { recursive: true });
const PORT = 4300 + Math.floor(Math.random() * 500);
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import('/home/user/monster-gate/node_modules/vite/dist/node/index.js');
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36';
const DEV = [['android-land', 915, 412], ['android-ref', 863, 360], ['iphone-land', 734, 343], ['small-land', 667, 375], ['iphone-se', 568, 320], ['android-port', 412, 915], ['tablet', 1180, 820]].filter(([n]) => !process.env.ONLY || process.env.ONLY.split(',').includes(n));
for (const [name, width, height] of DEV) {
  const ctx = await browser.newContext({ viewport: { width, height }, userAgent: UA, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(name, 'error', e.message.slice(0, 160)));
  await page.addInitScript(() => { localStorage.setItem('mg-quality', 'low'); localStorage.setItem('mg-quality-choice-v2', '1'); });
  await page.goto(`http://127.0.0.1:${PORT}/play/?debug=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 300000 });
  await page.evaluate(() => window.__game.playAsGuest());
  await page.waitForTimeout(2000);
  await page.evaluate(() => { const g = window.__game; if (!g.roster.chars.length) g.roster.create({ name: 'Thumb', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' }); const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c); });
  await page.waitForFunction(() => window.__game?.started, null, { timeout: 300000 }).catch(() => console.log(name, 'not started'));
  await page.waitForTimeout(3500);
  await page.evaluate(() => { document.querySelectorAll('button').forEach((b) => { if (/Skip tutorial/.test(b.textContent)) b.click(); }); document.getElementById('tb-mount')?.classList.remove('hidden'); const t = document.getElementById('target-frame'); if (true) { t.hidden = false; } });
  await page.waitForTimeout(700);
  const boxes = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#touch-btns .tbtn, #menu-col, #minimap-wrap, #center-bottom, #stick, #hunter-frame, #top-right, #hud-corner-right, #quest')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => { const r = e.getBoundingClientRect(); return [e.id, [r.left, r.top, r.right, r.bottom].map(Math.round)]; })));
  console.log(name, JSON.stringify(boxes));
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await ctx.close();
}
await browser.close();
await vite.close();
process.exit(0);
