/**
 * The three crafting menus with one monster's three sets and its rogue set in them: the forge (metal), the leather
 * table (leather, and the slim Stalker set) and the loom (cloth), on a computer and on a phone held sideways. The menus
 * are the game's own, mounted on a bare page with a hunter who has the parts.
 *
 *   node agent-logs/three-crafts/menus.mjs <out-dir> [port]
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const ROOT = new URL('../../', import.meta.url).pathname;
const OUT = process.argv[2];
const port = +process.argv[3] || 4871;
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;

// The first four show a hunter of level 30 with the parts; the `new` ones a hunter who has only just started.
const VIEWS = [
  ['forge', 'fg', 'Forge', { _forgeView: { q: 'budge', cat: 'armor', kind: 'all', source: 'all', monster: 'all', show: 'all', sort: 'best', pick: 'budgechest', limit: 12 } }],
  ['leather', 'lw', 'Leatherworking', { _leatherView: { tab: 'craft', tan: null, kind: 'monster', show: 'all', pick: 'budgeleatherchest', limit: 12 } }],
  ['stalker', 'lw', 'Leatherworking', { _leatherView: { tab: 'craft', tan: null, kind: 'stalker', show: 'all', pick: 'budgehidestalkervest', limit: 12 } }],
  ['loom', 'wv', 'Weaving', { _weaveView: { tab: 'tailor', spin: null, weave: null, kind: 'monster', show: 'all', pick: 'budgeclothrobe', limit: 12 } }],
  ['capes', 'lw', 'Leatherworking', { _leatherView: { tab: 'craft', tan: null, kind: 'cape', show: 'all', pick: 'wolfcape', limit: 12 } }],
  ['new-leather', 'lw', 'Leatherworking', { _leatherView: null }, 'Craft', 'monster'],
  ['new-loom', 'wv', 'Weaving', { _weaveView: null }, 'Tailor', 'monster'],
];

const run = async ([tag, w, h, touch]) => {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: touch })).newPage();
  page.on('pageerror', (e) => { bad++; console.error('page error:', e.message.slice(0, 300)); });
  await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><body class="${touch ? 'touch' : ''}"><div id="hud"><div id="panel" class="panel-wrap"><div class="panel-card wide"><div class="panel-head"><h2 id="panel-title"></h2><button class="x">×</button></div><div id="panel-body"></div></div></div></div>` }));
  await page.goto(`http://127.0.0.1:${port}/blank.html`);
  await page.evaluate(async () => {
    await import('/src/style.css');
    const { Progress } = await import('/src/systems/progress.js');
    const { xpForLevel } = await import('/src/data/gathering.js');
    const pr = new Progress();
    const parts = { budgescale: 30, budgehide: 30, budgeclaw: 9, budgehorn: 6, budgefang: 6, budgemembrane: 20, giantbudgehorn: 9 };
    const goods = { iron_bar: 12, iron_plate: 12, boar_leather: 12, highland_cloth: 12 };
    const xp = Object.fromEntries(['smithing', 'leatherworking', 'weaving', 'defense', 'agility', 'magic'].map((s) => [s, xpForLevel(30)]));
    pr.loadRaw({ classId: 'rogue', gold: 5000, seen: { budgedragon: true }, materials: parts, goods, xp });
    pr.save = () => {};
    window.veteran = pr;
    window.fresh = new Progress();
    window.fresh.loadRaw({ classId: 'ranger' });
    window.fresh.save = () => {};
    window.G = { progress: pr, audio: null, hud: { toast() {}, openPanel() {}, closePanel() {} }, player: null };
    const L = await import('/src/ui/leatherworking.js');
    const F = await import('/src/ui/forge.js');
    const W = await import('/src/ui/weaving.js');
    window.show = (id, title, view) => {
      const body = document.getElementById('panel-body');
      window.stop?.();
      body.innerHTML = '';
      Object.assign(window.G, view);
      document.getElementById('panel-title').textContent = title;
      window.stop = id === 'lw' ? L.mountLeatherworking(body, window.G) : id === 'wv' ? W.mountWeaving(body, window.G) : F.mountForge(body, window.G);
    };
    document.getElementById('hud').classList.remove('hidden');
  });
  for (const [name, ...args] of VIEWS) {
    const [id, title, view, tab, kind] = args;
    await page.evaluate(([i, t, v, n]) => { window.G.progress = n ? window.fresh : window.veteran; window.show(i, t, v); }, [id, title, view, !!tab]);
    if (tab) {
      // As the hunter would: open the tab, then the first filter.
      await page.click(`.cf-tab:has-text("${tab}")`);
      const all = await page.evaluate(() => document.querySelectorAll('.cf-bows .cf-card:not(.cf-more)').length);
      if (all < 48) { bad++; console.error(`${tag} ${name}: a new hunter sees ${all} pieces`); }
      await page.selectOption('.cf-filters select >> nth=0', kind);
    }
    await page.evaluate(() => { const g = document.querySelector('.cf-listcol'); if (g) g.scrollTop = 0; });
    await page.waitForFunction(() => {
      const c = document.querySelector('.cf-view canvas');
      if (!c?.width) return false;
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 64) if (d[i]) return true;
      return false;
    }, null, { timeout: 60000 }).catch(() => { bad++; console.error(`${tag} ${name}: no picture of the piece`); });
    const seen = await page.evaluate(() => ({ cards: document.querySelectorAll('.cf-card').length, sets: [...document.querySelectorAll('.cf-set-head')].slice(0, 4).map((n) => n.textContent), wide: document.documentElement.scrollWidth > innerWidth, title: document.querySelector('.cf-info h3')?.textContent || '', pills: [...document.querySelectorAll('.cf-tags .cf-pill')].map((n) => n.textContent), make: document.querySelector('.cf-info button')?.textContent || '' }));
    console.log(tag, name, JSON.stringify(seen));
    if (seen.wide || (id !== 'fg' && !seen.sets.length)) { bad++; console.error(`${tag} ${name}: too wide, or no set names`); }
    if (touch && !tab) await page.evaluate(() => document.querySelector('.cf-view')?.scrollIntoView({ block: 'start' }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${tag}-${name}.jpg`, type: 'jpeg', quality: 85 });
  }
};
try {
  await Promise.all([['pc', 1100, 720, false], ['phone', 844, 390, true]].map(run));
} catch (e) {
  bad++;
  console.error(e);
} finally {
  await browser.close();
  await vite.close();
}
console.log(bad ? `${bad} problems` : 'no page errors');
process.exit(bad ? 1 : 0);
