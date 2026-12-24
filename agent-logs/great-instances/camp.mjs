// Suits and weapons of Castle Hollowmere and the Loomdeep on hunters standing in the character-select camp.
// Run: ONLY=court,castle,hive,brood node agent-logs/great-instances/camp.mjs <out-dir>   (about a minute; PORT= to move it)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const OUT = process.argv[2] || `${ROOT}/agent-logs/great-instances/shots`, PORT = Number(process.env.PORT || 4441);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-camp-vite`, server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] }, fs: { strict: false } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs = [];
const HUNTERS = {
  court: [['dukeset', 'dukesword', 'warrior'], ['kennelset', 'kennelbow', 'ranger'], ['countessset', 'countessstaff', 'mage'], ['headsmanset', 'headsmanmaul', 'paladin'], ['plagueset', 'plaguedagger', 'rogue']],
  castle: [['corvinset', 'corvinsword', 'warrior'], ['gravewrightset', 'gravewrightbow', 'ranger'], ['evaineset', 'evainestaff', 'mage'], ['gargoyleset', 'gargoylemaul', 'paladin'], ['patchworkset', 'patchworkdagger', 'rogue']],
  hive: [['khezzikset', 'khezziksword', 'warrior'], ['quillset', 'quillbow', 'ranger'], ['ysmeraset', 'ysmerastaff', 'mage'], ['brannochset', 'brannochmaul', 'paladin'], ['siccaraset', 'siccaradagger', 'rogue']],
  brood: [['skolathset', 'skolathsword', 'warrior'], ['vesskirset', 'vesskirbow', 'ranger'], ['lumivaneset', 'lumivanestaff', 'mage'], ['ommset', 'ommmaul', 'paladin'], ['ysmeraset2', 'ysmeradagger', 'rogue']],
};
try {
  const page = await (await browser.newContext({ viewport: { width: 900, height: 506 } })).newPage();
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${PORT}/?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
  await page.evaluate(() => {
    const g = window.__game; g.playAsGuest();
    if (!g.roster.chars.length) g.roster.create({ name: 'Camper', look: { skin: 1, hair: 2, style: 0, tunic: 1, beard: false }, classId: 'warrior' });
    g.charSelect.hideForm?.(); g.charSelect.refresh?.();
  });
  for (const [name, row] of Object.entries(HUNTERS)) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue;
    for (const pick of [2]) {
      const seen = await page.evaluate(({ row, pick, name }) => {
        const stage = window.__game.charSelect.stage;
        const at = (s) => Object.fromEntries(['helm', 'chest', 'arms', 'legs', 'boots'].map((k) => [k, s]));
        stage.setLineup(row.map(([set, held, classId], i) => ({ char: { id: `${name}${i}`, look: { skin: i % 4, hair: i % 4, style: 0, tunic: 1, beard: false } }, info: { armor: at(set), held, classId } })), `${name}${pick}`);
        return [...stage.figures.values()].map((f) => [f.id, f.held, f.drawn, f.model.heldSlot.children.length]);
      }, { row, pick, name });
      await page.waitForTimeout(6000);
      await page.screenshot({ path: `${OUT}/camp-${name}-${pick}.jpg`, type: 'jpeg', quality: 88, timeout: 60000 });
      console.log(name, pick, JSON.stringify(seen));
    }
  }
} finally { console.log(errs.length ? errs.join('\n') : 'no page errors'); await browser.close(); await vite.close(); }
process.exit(0);
