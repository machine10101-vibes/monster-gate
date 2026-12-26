// The dashboard's Instances page in a real browser, with the admin service answered here (the repo's own cleaning code,
// no Supabase). Run: node agent-logs/instance-levels/dashboard.mjs   (OUT=dir for the pictures; PORT=vite port)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/instance-levels`;
const PORT = Number(process.env.PORT || 4395);
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const { sanitizeStatOverrides } = await import(`${ROOT}/supabase/functions/_shared/statBounds.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let problems = 0;
const ok = (name, pass, data = {}) => { console.log(pass ? 'ok' : 'PROBLEM', name, JSON.stringify(data)); if (!pass) problems++; };
/** An admin service for one view: `old` = it does not know the instances section yet. */
const service = (doc, old = false) => ({ doc: sanitizeStatOverrides(doc), version: 6, old });
async function open(srv, viewport, tab = 'instances', view = 'instances.js') {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: 2 })).newPage();
  page.on('pageerror', (e) => ok('page error', false, { e: e.message }));
  page.on('dialog', (d) => { console.log('confirm:', d.message().replace(/\n+/g, ' | ')); d.accept(); });
  await page.route('**/functions/v1/admin**', async (route) => {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
    const body = JSON.parse(route.request().postData() || '{}');
    if (body.overrides) { srv.doc = sanitizeStatOverrides(srv.old ? { ...body.overrides, instances: null } : body.overrides); srv.version += 1; }
    return route.fulfill({ status: 200, headers, json: { overrides: srv.doc, version: srv.version, log: [] } });
  });
  await page.goto(`http://127.0.0.1:${PORT}/admin.html`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async ({ tab, view }) => {
    document.getElementById('gate')?.classList.add('hidden');
    document.getElementById('app')?.classList.remove('hidden');
    document.body.dataset.tab = tab;
    for (const b of document.querySelectorAll('#rail button')) b.classList.toggle('on', b.dataset.tab === tab);
    const own = document.createElement('main');
    own.id = 'own-stage';
    own.dataset.page = tab;
    // The page's own stage stays, hidden: the rest of the page asks it for things.
    const stage = document.getElementById('stage');
    stage.style.display = 'none';
    stage.after(own);
    const session = { accessToken: 'x', email: 'master@test' };
    if (view === 'balance.js') await (await import('/src/admin/balance.js')).mountBalance(own, session);
    else await (await import('/src/admin/instances.js')).mountInstances(own, session, '');
  }, { tab, view });
  await page.waitForSelector(view === 'balance.js' ? '#bal-q' : '.in-list');
  return page;
}
const flat = (t) => t.replace(/\s+/g, ' ').trim();
async function instancesPage() {
  const srv = service({ monsters: { slime: { hp: 20 } } }, true);
  const page = await open(srv, { width: 1280, height: 900 });
  const said = () => page.textContent('.bal-count-now').then((t) => t.trim());
  const list = () => page.$$eval('.in-list .bal-card', (cards) => cards.map((c) => ({ id: c.dataset.id, level: Number(/Level (\d+)/.exec(c.textContent)[1]) })));
  const sorted = (l) => l.every((c, i) => !i || l[i - 1].level <= c.level);
  const count = (await list()).length;
  ok('every instance is listed, the lowest level first', count === 29 && sorted(await list()), { count });
  await page.click('[data-id="piratecove"]');
  ok('an instance opens at its level', await page.inputValue('#in-level') === '140' && await page.locator('[data-in="save"]').isDisabled());
  await page.fill('#in-level', '0');
  ok('a level out of bounds cannot be saved', await page.locator('[data-in="bad"]').isVisible() && await page.locator('[data-in="save"]').isDisabled());
  await page.fill('#in-level', '60');
  const king = flat(await page.textContent('.in-table tbody tr:first-child'));
  ok('until it is saved, the preview shows before and after', /140 60/.test(king), { king });
  const gear = flat(await page.textContent('.in-gear tbody tr.changed'));
  ok('and the gear from there too', gear.length > 0, { gear });
  await page.click('[data-in="step"][data-by="10"]');
  ok('the step buttons move it', await page.inputValue('#in-level') === '70');
  await page.click('[data-in="save"]');
  await page.waitForFunction(() => /needs updating first/.test(document.querySelector('.bal-count-now')?.textContent || ''));
  ok('an older admin service is noticed and the level is not lost', await page.inputValue('#in-level') === '70', { said: await said() });
  srv.old = false;
  const place = (l) => l.findIndex((c) => c.id === 'piratecove');
  const was = place(await list());
  await page.click('[data-in="save"]');
  await page.waitForFunction(() => /Saved as version/.test(document.querySelector('.bal-count-now')?.textContent || ''));
  ok('saved, with the other balance changes kept', srv.doc.instances.piratecove.level === 70 && srv.doc.monsters.slime.hp === 20, { instances: srv.doc.instances, version: srv.version });
  const now = await list();
  ok('it moved to its new place in the list', sorted(now) && place(now) < was, { was, now: place(now) });
  const text = flat(await page.textContent('.instances-root'));
  ok('the level before is nowhere on the page', !(await page.locator('.instances-root s').count()) && !/its own|Back to level/.test(text) && !flat(await page.textContent('.bal-card.on')).includes('140'), { card: flat(await page.textContent('.bal-card.on')) });
  // The rest as the live game has them, for the picture.
  for (const [id, level] of [['sunlesscourt', 90], ['hellthrone', 100], ['tide', 180], ['darksycle', 250]]) { await page.click(`[data-id="${id}"]`); await page.fill('#in-level', String(level)); }
  await page.click('[data-in="save"]');
  await page.waitForFunction(() => /version 9/.test(document.querySelector('.bal-count-now')?.textContent || ''));
  await page.click('[data-id="sunlesscourt"]');
  ok('still in order', sorted(await list()));
  await page.waitForFunction(() => document.querySelectorAll('.bal-thumb canvas').length > 6, null, { timeout: 60000 }).catch(() => ok('the bosses are pictured', false));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/dashboard.jpg`, type: 'jpeg', quality: 82 });
  await page.fill('#in-level', '120');
  await page.locator('.in-gear-wrap').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/dashboard-gear.jpg`, type: 'jpeg', quality: 82 });
  await page.click('[data-in="reset"]');
  ok('undo goes back to the saved level', await page.inputValue('#in-level') === '90' && await page.locator('[data-in="save"]').isDisabled());
}

async function balancePage() {
  const bal = await open(service({ instances: { darksycle: { level: 250 }, sunlesscourt: { level: 90 } } }), { width: 1280, height: 900 }, 'balance', 'balance.js');
  await bal.fill('#bal-q', 'darksycledragon');
  await bal.waitForTimeout(400);
  ok('Balance shows the instance level', /Lv 250/.test(await bal.textContent('.bal-card.on')), { card: flat(await bal.textContent('.bal-card.on')) });
  ok('and has no second level to edit', /Level 250/.test(await bal.textContent('.bal-follows')) && !(await bal.locator('#bal-level').count()));
  const inBand = async (v) => { await bal.selectOption('[data-bal="band"]', v); await bal.waitForTimeout(300); return bal.locator('.bal-list .bal-card').count(); };
  ok('its level band follows', await inBand('121') === 1 && await inBand('1') === 0);
  await bal.selectOption('[data-bal="band"]', 'all');
  await bal.selectOption('[data-bal="section"]', 'gear');
  await bal.fill('#bal-q', 'vaelsaber');
  await bal.waitForTimeout(400);
  ok('gear starts from its stats at that level', await bal.getAttribute('#bal-dmg', 'placeholder') === '36', { card: flat(await bal.textContent('.bal-card.on')) });
  await bal.waitForTimeout(1500);
  await bal.screenshot({ path: `${OUT}/dashboard-balance.jpg`, type: 'jpeg', quality: 82 });
}

async function onPhone() {
  const phone = await open(service({}), { width: 390, height: 844 });
  await phone.click('[data-id="volcano"]');
  await phone.fill('#in-level', '120');
  await phone.waitForTimeout(2500);
  ok('on a phone nothing is wider than the screen', await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await phone.screenshot({ path: `${OUT}/dashboard-phone.jpg`, type: 'jpeg', quality: 82 });
  await phone.locator('.in-gear-wrap').scrollIntoViewIfNeeded();
  await phone.waitForTimeout(500);
  await phone.screenshot({ path: `${OUT}/dashboard-phone-gear.jpg`, type: 'jpeg', quality: 82 });
}

try {
  await Promise.all([instancesPage(), balancePage(), onPhone()]);
} catch (err) {
  ok('the check ran', false, { err: String(err.stack || err).slice(0, 600) });
} finally {
  await browser.close();
  await vite.close();
}
console.log(problems ? `${problems} PROBLEM(S)` : 'ALL OK');
process.exit(problems ? 1 : 0);
