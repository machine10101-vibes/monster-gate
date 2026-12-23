/** Clicks through the character selection page, and counts what it costs to draw. ROOT=<checkout> COUNT=1 counts only. */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { tmpdir } from 'node:os';
const ROOT = process.env.ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { chromium, devices } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const PORT = +(process.env.PORT || 4395);
const phone = process.argv[2] === 'phone';
const vite = await createServer({ root: ROOT, cacheDir: path.join(tmpdir(), `mg-vite-${PORT}`), configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const { defaultBrowserType, ...dev } = phone ? devices['Pixel 7 landscape'] : { viewport: { width: +(process.env.W || 1000), height: +(process.env.H || 600) } };
const page = await (await browser.newContext({ ...dev, deviceScaleFactor: 1 })).newPage();
page.setDefaultTimeout(15000);
const errs = [];
page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error' && /shader|WebGL|THREE/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
await page.addInitScript((q) => { localStorage.setItem('mg-quality', q); localStorage.setItem('mg-quality-choice-v2', '1'); }, process.env.QUALITY || (phone ? 'low' : 'high'));
await page.goto(`http://127.0.0.1:${PORT}/play/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 100000 });
const ok = []; let bad = 0;
const check = (name, pass, got = '') => { ok.push(name); if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', `${Math.round(performance.now() / 1000)}s`, name, pass ? '' : JSON.stringify(got)); };
await page.evaluate(() => {
  const g = window.__game;
  g.playAsGuest();
  // An empty roster opens the creation sheet, and only a named refresh closes a draft.
  g.charSelect.refresh(g.roster.create({ name: 'Bramble', look: { skin: 1 }, classId: 'rogue' }).id);
});
if (!process.env.COUNT) {
  check('one hunter: list shows one row', await page.locator('.cs-row').count() >= 1);
  await page.locator('#cs-create').click();
  check('creation opens with five classes', await page.locator('.cs-class .cs-crest svg').count() === 5);
  await page.locator('.cs-class[data-id="paladin"]').click();
  await page.waitForFunction(() => document.querySelectorAll('.cs-kit-slot canvas').length >= 2, null, { timeout: 30000 });
  check('class detail lists its starting gear', true);
  if (phone) await page.locator('#cs-tab-look').click();
  await page.locator('.cs-opt').nth(3).locator('.cs-sw').nth(3).click();
  await page.waitForTimeout(1500);
  if (phone) {
    const spot = await page.evaluate(() => { const s = window.__game.charSelect.stage.screenAt('preview', 1); const f = document.getElementById('cs-form').getBoundingClientRect(); return { x: s[0], left: f.left }; });
    check('the hunter stands clear of the sheet', spot.x > 40 && spot.x < spot.left - 40, spot);
  }
  await page.locator('#cs-name-input').fill('Oakenshade');
  await page.locator('#cs-form-submit').click();
  await page.waitForFunction(() => window.__game.roster.chars.length === 2);
  check('the new hunter joins and is chosen', await page.locator('#cs-name').textContent() === 'Oakenshade');
  await page.waitForFunction(() => document.querySelectorAll('.cs-row .cs-face-art canvas').length === 2, null, { timeout: 30000 });
  check('both rows show a face', true);
  await page.locator('.cs-row', { hasText: 'Bramble' }).click();
  check('a row chooses its hunter', await page.locator('.cs-row.selected b').textContent() === 'Bramble');
  await page.locator('.cs-row.selected .cs-star').click();
  check('a star makes a favourite', await page.locator('.cs-star.on').count() === 1);
  await page.locator('#cs-delete').click();
  check('the delete box names the hunter', (await page.locator('#cs-confirm-hunter').textContent()).includes('Bramble'));
  await page.locator('#cs-confirm-yes').click();
  check('delete removes them', await page.locator('.cs-row').count() === 1);
  await page.locator('#cs-restore').click();
  check('restore brings them back', await page.locator('.cs-row').count() === 2);
  await page.locator('#cs-choose-world').click();
  check('the world box says who enters', (await page.locator('#cs-worlds-hunter').textContent()).includes('Bramble') && await page.locator('#cs-world-1').getAttribute('data-state') === 'live');
  await page.locator('#cs-worlds-back').click();
  const cut = await page.evaluate(() => [...document.querySelectorAll('.cs-foot > *, .cs-enter button, #cs-back')].filter((n) => { const b = n.getBoundingClientRect(); const p = n.closest('.cs-panel')?.getBoundingClientRect() || { right: innerWidth, bottom: innerHeight }; return b.right > p.right + 1 || b.bottom > p.bottom + 1; }).map((n) => n.id));
  check('no button is cut off', cut.length === 0, cut);
  await page.locator('#cs-choose-world').click();
  await page.locator('#cs-world-1').click();
  await page.waitForFunction(() => !window.__game.charSelect.active, null, { timeout: 60000 });
  check('World 1 opens the hunt', await page.evaluate(() => !document.body.classList.contains('selecting')));
} else {
  const cost = await page.evaluate(async () => {
    const g = window.__game;
    for (const [n, c] of [['Aa', 'mage'], ['Bbb', 'warrior'], ['Ccc', 'ranger'], ['Ddd', 'paladin']]) { try { g.roster.create({ name: `Hunter${n}`, look: {}, classId: c }); } catch { /* shown in the count */ } }
    g.charSelect.refresh(g.roster.chars[0].id);
    await new Promise((r) => setTimeout(r, 6000));
    let camp = 0; let tris = 0;
    g.charSelect.stage.group.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine) && o.geometry) { camp++; if (o.isMesh) tris += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3; } });
    let n = 0; const t0 = performance.now();
    await new Promise((r) => { const f = () => { n++; performance.now() - t0 < 8000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); });
    return { hunters: g.roster.chars.length, campObjects: camp, campTriangles: Math.round(tris), msPerFrame: Math.round((performance.now() - t0) / n) };
  });
  console.log(JSON.stringify(cost));
}
check('no page or shader errors', errs.length === 0, errs);
console.log(bad ? `${bad} FAILED` : 'ALL OK');
await browser.close(); await vite.close();
process.exit(bad ? 1 : 0);
