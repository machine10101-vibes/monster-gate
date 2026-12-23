/**
 * Pictures of the character selection page with five geared hunters: the lineup, the creation screen, the worlds box
 * and the delete box, at computer, phone and tablet sizes.
 *   OUT=<dir> TAG=after node agent-logs/charselect-visuals/shots.mjs desktop,phone,portrait lineup,form,worlds,confirm
 */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = process.env.OUT || '.';
const TAG = process.env.TAG || 'now';
const { chromium, devices } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const PORT = +(process.env.PORT || 4391);
const SIZES = {
  desktop: { viewport: { width: 1440, height: 810 }, deviceScaleFactor: +(process.env.DSF || 1) },
  laptop: { viewport: { width: 1280, height: 640 } },
  phone: { ...devices['Pixel 7 landscape'], deviceScaleFactor: +(process.env.DSF || 1.5) },
  small: { ...devices['iPhone SE landscape'], deviceScaleFactor: +(process.env.DSF || 1.5) },
  portrait: { ...devices['Pixel 7'], deviceScaleFactor: +(process.env.DSF || 1.5) },
  tablet: { ...devices['iPad (gen 7) landscape'], deviceScaleFactor: 1 },
};
const sizes = (process.argv[2] || 'desktop,phone,portrait').split(',');
const views = (process.argv[3] || 'lineup,form,worlds,confirm').split(',');
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const size of sizes) {
  const { defaultBrowserType, ...dev } = SIZES[size];
  const page = await (await browser.newContext(dev)).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  const q = process.env.QUALITY || (dev.isMobile ? 'low' : 'high');
  await page.addInitScript((quality) => { localStorage.setItem('mg-quality', quality); localStorage.setItem('mg-quality-choice-v2', '1'); }, q);
  await page.goto(`http://127.0.0.1:${PORT}/play/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 200000 });
  await page.evaluate(async () => {
    const g = window.__game;
    g.playAsGuest();
    const wear = (set) => Object.fromEntries(['helm', 'chest', 'arms', 'legs', 'boots', 'cape'].map((slot) => [slot, set]));
    const rows = [['Machine', 'warrior', 'yetiset', 40], ['Krator', 'rogue', 'raptorleather', 22], ['Coinkinng', 'ranger', 'tigerleather', 31], ['Enforcer', 'paladin', 'holyset', 55], ['Kinng', 'mage', 'yeticloth', 12]];
    rows.forEach(([name, classId], i) => {
      if (g.roster.chars.find((c) => c.name === name)) return;
      const r = g.roster.create({ name, look: { skin: i % 3, hair: i % 4, style: i % 3, tunic: i, beard: i % 2 === 0 }, classId });
      const c = r?.char || g.roster.chars.find((x) => x.name === name);
      if (!c) return;
      if (i === 1) c.favorite = true;
    });
    // The dev guest page holds saves, so the levels, gear and tallies are put on the summaries themselves.
    const { CLASS_LIST } = await import('/src/data/skills.js');
    const held = { warrior: 'yetigreatsword', rogue: 'raptorsaber', ranger: 'bow', paladin: 'holyhammer', mage: 'yetistaff' };
    const real = g.roster.summary.bind(g.roster);
    g.roster.summary = (id) => {
      const row = rows.find((x) => x[0] === g.roster.get(id)?.name);
      if (!row) return real(id);
      const def = CLASS_LIST.find((d) => d.id === row[1]);
      return { ...real(id), classId: def.id, className: def.name, color: def.color, level: row[3], armor: wear(row[2]), held: held[row[1]], kills: row[3] * 37, rank: Math.floor(row[3] / 12) };
    };
    if (typeof g.charSelect.stage?.clear === 'function') g.charSelect.stage.clear();
    g.charSelect.hideForm?.();
    g.charSelect.refresh();
    g.charSelect.select(g.roster.chars[Math.min(2, g.roster.chars.length - 1)].id);
  });
  await page.waitForTimeout(+(process.env.WAIT || 5000));
  const shot = (n) => page.screenshot({ path: `${OUT}/${TAG}-${size}-${n}.png` });
  if (views.includes('lineup')) await shot('lineup');
  if (views.includes('worlds')) {
    await page.evaluate(() => window.__game.charSelect.openWorldMenu?.() ?? document.getElementById('cs-choose-world').click());
    await page.waitForTimeout(700); await shot('worlds');
    await page.evaluate(() => window.__game.charSelect.hideWorldMenu());
  }
  if (views.includes('confirm')) {
    await page.evaluate(() => document.getElementById('cs-delete')?.click());
    await page.waitForTimeout(700); await shot('confirm');
    await page.evaluate(() => document.getElementById('cs-confirm').classList.add('hidden'));
  }
  if (views.includes('class')) {
    await page.evaluate(() => { window.__game.charSelect.showForm(); document.querySelector('.cs-class[data-id="mage"]').click(); });
    await page.waitForTimeout(3500); await shot('class');
    await page.evaluate(() => window.__game.charSelect.setTab('look'));
    if (dev.isMobile) { await page.waitForTimeout(900); await shot('look'); }
  }
  if (views.includes('form')) {
    await page.evaluate(() => window.__game.charSelect.showForm());
    await page.waitForTimeout(3500); await shot('form');
  }
  const wide = await page.evaluate(() => [...document.querySelectorAll('#charselect *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > innerWidth + 1 && getComputedStyle(e).visibility !== 'hidden'; }).map((e) => e.id || e.className).slice(0, 5));
  if (errs.length) bad++;
  console.log(size, 'errors:', JSON.stringify(errs), 'past the right edge:', JSON.stringify(wide));
  await page.context().close();
}
await browser.close(); await vite.close();
process.exit(bad ? 1 : 0);
