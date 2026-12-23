// The dashboard's Portals page in a real browser, with the admin service answered here (the repo's own cleaning code,
// no Supabase): a spot in the sea and one inside a cottage are refused, one on open ground is added, moved and saved.
// Run: node agent-logs/windward-haven/dashboard.mjs   (OUT=dir for the picture; PORT=vite port)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/windward-haven`;
const PORT = Number(process.env.PORT || 4399);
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
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  page.on('pageerror', (e) => ok('page error', false, { e: e.message }));
  page.on('dialog', (d) => { console.log('confirm:', d.message().replace(/\n+/g, ' | ')); d.accept(); });
  await page.route('**/functions/v1/admin**', async (route) => {
    const req = route.request();
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
    const body = JSON.parse(req.postData() || '{}');
    if (body.overrides) { doc = sanitizeStatOverrides(body.overrides); version += 1; }
    return route.fulfill({ status: 200, headers, json: { overrides: doc, version, log: [] } });
  });
  await page.goto(`http://127.0.0.1:${PORT}/admin.html`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async () => {
    document.getElementById('gate')?.classList.add('hidden');
    document.getElementById('app')?.classList.remove('hidden');
    document.body.dataset.tab = 'portals';
    const m = await import('/src/admin/portals.js');
    // A stage of its own beside the page's: the signed-out dashboard redraws its own.
    const own = document.createElement('main');
    own.id = 'own-stage';
    document.getElementById('stage').replaceWith(own);
    await m.mountPortals(own, { accessToken: 'x', email: 'master@test' }, '');
  });
  await page.waitForSelector('.pt-form');
  await page.waitForSelector('.gm-map', { timeout: 240000 });
  ok('the built-in portals are pinned', await page.locator('.gm-pin.portal-built').count() === 7, { pins: await page.locator('.gm-pin.portal-built').count() });
  const add = async (x, z, name) => {
    await page.fill('#pt-name', name); await page.fill('#pt-x', String(x)); await page.fill('#pt-z', String(z));
    await page.click('.pt-form button[type=submit]');
    return { said: (await page.textContent('.pt-save span')).trim(), placed: await page.locator('.pt-item').count(), typed: await page.inputValue('#pt-name') };
  };
  const sea = await add(700, -486, 'Sea Gate');
  ok('the sea is refused, and what was typed stays', /water/.test(sea.said) && !sea.placed && sea.typed === 'Sea Gate', sea);
  const wall = await add(648, -476, 'Cottage Gate');
  ok('inside a cottage is refused', /solid/.test(wall.said) && !wall.placed, wall);
  const good = await add(75, 78, 'Square Gate');
  ok('open ground is added', good.placed === 1, good);
  await page.click('[data-pt="save"]');
  await page.waitForFunction(() => /Saved as version/.test(document.querySelector('.pt-save span')?.textContent || ''), null, { timeout: 20000 });
  ok('saved, with the other balance changes kept', doc.portals?.add.length === 1 && doc.portals.add[0].name === 'Square Gate' && doc.monsters.slime.hp === 20, { portal: doc.portals?.add[0], version });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/dashboard.jpg`, type: 'jpeg', quality: 82 });
} catch (err) {
  ok('the check ran', false, { err: String(err.stack || err).slice(0, 600) });
} finally {
  await browser.close();
  await vite.close();
}
console.log(problems ? `${problems} PROBLEM(S)` : 'ALL OK');
process.exit(problems ? 1 : 0);
