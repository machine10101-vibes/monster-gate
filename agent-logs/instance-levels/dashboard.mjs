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
let doc = sanitizeStatOverrides({ monsters: { slime: { hp: 20 } } });
let version = 6;
let old = true; // the first save goes to a service that does not know the section yet
async function open(viewport) {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: 2 })).newPage();
  page.on('pageerror', (e) => ok('page error', false, { e: e.message }));
  page.on('dialog', (d) => { console.log('confirm:', d.message().replace(/\n+/g, ' | ')); d.accept(); });
  await page.route('**/functions/v1/admin**', async (route) => {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
    const body = JSON.parse(route.request().postData() || '{}');
    if (body.overrides) { doc = sanitizeStatOverrides(old ? { ...body.overrides, instances: null } : body.overrides); version += 1; }
    return route.fulfill({ status: 200, headers, json: { overrides: doc, version, log: [] } });
  });
  await page.goto(`http://127.0.0.1:${PORT}/admin.html`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    document.getElementById('gate')?.classList.add('hidden');
    document.getElementById('app')?.classList.remove('hidden');
    document.body.dataset.tab = 'instances';
    for (const b of document.querySelectorAll('#rail button')) b.classList.toggle('on', b.dataset.tab === 'instances');
    const own = document.createElement('main');
    own.id = 'own-stage';
    document.getElementById('stage').replaceWith(own);
    await (await import('/src/admin/instances.js')).mountInstances(own, { accessToken: 'x', email: 'master@test' }, '');
  });
  await page.waitForSelector('.in-list');
  return page;
}
try {
  const page = await open({ width: 1280, height: 900 });
  const said = () => page.textContent('.bal-count-now').then((t) => t.trim());
  ok('every instance is listed', await page.locator('.in-list .bal-card').count() === 21);
  await page.click('[data-id="piratecove"]');
  ok('an instance opens at its own level', await page.inputValue('#in-level') === '140' && await page.locator('[data-in="save"]').isDisabled());
  await page.fill('#in-level', '0');
  ok('a level out of bounds cannot be saved', await page.locator('[data-in="bad"]').isVisible() && await page.locator('[data-in="save"]').isDisabled());
  await page.fill('#in-level', '70');
  const king = await page.textContent('.in-table tbody tr:first-child');
  ok('the preview shows before and after', /140 70/.test(king.replace(/\s+/g, ' ')), { king: king.replace(/\s+/g, ' ') });
  await page.click('[data-in="step"][data-by="10"]');
  ok('the step buttons move it', await page.inputValue('#in-level') === '80');
  await page.click('[data-in="save"]');
  await page.waitForFunction(() => /needs updating first/.test(document.querySelector('.bal-count-now')?.textContent || ''));
  ok('an older admin service is noticed and the level is not lost', await page.inputValue('#in-level') === '80', { said: await said() });
  old = false;
  await page.click('[data-in="save"]');
  await page.waitForFunction(() => /Saved as version/.test(document.querySelector('.bal-count-now')?.textContent || ''));
  ok('saved, with the other balance changes kept', doc.instances.piratecove.level === 80 && doc.monsters.slime.hp === 20, { instances: doc.instances, version });
  await page.waitForFunction(() => document.querySelectorAll('.bal-thumb canvas').length > 15, null, { timeout: 60000 }).catch(() => ok('the bosses are pictured', false));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/dashboard.jpg`, type: 'jpeg', quality: 82 });
  await page.click('[data-in="reset"]');
  await page.click('[data-in="save"]');
  await page.waitForFunction(() => /version 9/.test(document.querySelector('.bal-count-now')?.textContent || ''));
  ok('back to its own level, the setting is gone', !doc.instances, { instances: doc.instances ?? null });
  const phone = await open({ width: 390, height: 844 });
  await phone.click('[data-id="volcano"]');
  await phone.fill('#in-level', '120');
  await phone.waitForTimeout(2500);
  ok('on a phone nothing is wider than the screen', await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await phone.screenshot({ path: `${OUT}/dashboard-phone.jpg`, type: 'jpeg', quality: 82 });
} catch (err) {
  ok('the check ran', false, { err: String(err.stack || err).slice(0, 600) });
} finally {
  await browser.close();
  await vite.close();
}
console.log(problems ? `${problems} PROBLEM(S)` : 'ALL OK');
process.exit(problems ? 1 : 0);
