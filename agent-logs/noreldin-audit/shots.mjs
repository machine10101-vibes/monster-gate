// In-game looks at the places the Noreldin audit changed. Run: node agent-logs/noreldin-audit/shots.mjs [tag]  (ONLY=name,name)
import { createRequire } from 'node:module';
const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.env.OUT || `${ROOT}/agent-logs/noreldin-audit/shots`;
const PORT = Number(process.env.PORT || 4361);
const TAG = process.argv[2] || 'shot';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const req = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = req('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false, watch: { ignored: ['**/*'] } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ctx = await browser.newContext({ viewport: { width: 400, height: 225 } });
const page = await ctx.newPage();
const logs = [];
page.on('pageerror', (e) => logs.push(`PAGEERROR ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' || /MG /.test(m.text())) logs.push(`${m.type()} ${m.text()}`); });
await page.addInitScript(() => { localStorage.setItem('mg-quality', 'high'); localStorage.setItem('mg-quality-choice-v2', '1'); });
await page.goto(`http://127.0.0.1:${PORT}/?debug=1&photo=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && document.getElementById('loading')?.classList.contains('hidden'), null, { timeout: 240000 });
await page.evaluate(() => window.__game.playAsGuest());
await page.evaluate(async () => {
  const g = window.__game;
  if (!g.roster.chars.length) g.roster.create({ name: 'Shot', look: { skin: 1, hair: 1, style: 0, tunic: 0, beard: false }, classId: 'warrior' });
  const c = g.roster.chars[0]; g.charSelect.selectedId = c.id; g.enterWorld(c);
});
await page.waitForFunction(() => window.__game?.started, null, { timeout: 120000 });
await page.evaluate((h) => { window.__hour = h; }, Number(process.env.HOUR || 13));
await page.evaluate(() => {
  const g = window.__game;
  g.setPhotoMode?.(true);
  const setHour = g.sky.setHour.bind(g.sky);
  g.sky.setHour = () => setHour(window.__hour);
  const orig = g.renderer.render.bind(g.renderer);
  g.renderer.render = (scene, cam) => {
    const c = window.__cam;
    if (c && cam === g.camera) { cam.position.set(...c.at); cam.lookAt(...c.to); cam.updateMatrixWorld(true); }
    return orig(scene, cam);
  };
});
// name: [land kind, stand at (local x, z), camera (local x, height above ground, local z), look at (local x, z)]
const VIEWS = {
  'gilantre-west-road': ['gilantreNw', [60, 143], [30, 16, 143], [100, 143]],
  'gilantre-west-bridge': ['gilantreNw', [96, 143], [78, 10, 136], [112, 143]],
  'gilantre-east-road': ['gilantreNe', [80, 143], [112, 16, 143], [50, 143]],
  'eastleas-arms': ['eastleas', [90, 92], [60, 22, 80], [120, 125]],
  'elderwood-glade': ['silverrunEast', [56, 84], [30, 16, 96], [70, 78]],
  'crossing-islet': ['silverrunRiver', [22, 62], [34, 26, 92], [16, 52]],
  'greystone-flank': ['silverrunRiver', [112, 108], [96, 18, 122], [132, 78]],
  'snowline': ['gilantreNw', [70, 12], [70, 34, 44], [70, -40]],
  'runmouth-coast': ['tigerwood', [62, 80], [70, 38, 130], [48, 40]],
  'ashroad-coast': ['ashroad', [50, 80], [54, 38, 130], [34, 40]],
  'mirrormere-seam': ['brookside', [6, 78], [24, 9, 86], [-20, 78]],
  'cinderfall-hairpin': ['cinderfall', [76, 136], [70, 40, 176], [90, 110]],
  'cinderfall-road': ['cinderfall', [100, 94], [84, 46, 140], [112, 70]],
  'wandering-road': ['goldmead', [72, 70], [20, 20, 82], [120, 66]],
};
for (const [name, [kind, stand, cam, look]] of Object.entries(VIEWS)) {
  if (ONLY && !ONLY.some((o) => name.includes(o))) continue;
  const ok = await page.evaluate(({ kind, stand, cam, look }) => {
    const g = window.__game; const p = g.player;
    const land = g.world.lands.find((l) => l.kind === kind);
    if (!land) return false;
    const x = land.x0 + stand[0], z = land.z0 + stand[1];
    p.pos.x = x; p.pos.z = z; p.pos.y = g.world.heightAt(x, z); p.vel?.set?.(0, 0, 0);
    const cx = land.x0 + cam[0], cz = land.z0 + cam[2];
    const lx = land.x0 + look[0], lz = land.z0 + look[1];
    window.__cam = { at: [cx, Math.max(g.world.heightAt(cx, cz), 0.4) + cam[1], cz], to: [lx, Math.max(g.world.heightAt(lx, lz), 0.4), lz] };
    return true;
  }, { kind, stand, cam, look });
  if (!ok) { console.log('no land', kind); continue; }
  await sleep(5000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await sleep(8000);
  await page.screenshot({ path: `${OUT}/${TAG}-${name}.jpg`, type: 'jpeg', quality: 80 });
  await page.setViewportSize({ width: 400, height: 225 });
  console.log('shot', name);
}
if (logs.length) console.log([...new Set(logs)].slice(0, 20).join('\n'));
await browser.close();
await vite.close();
process.exit(0);
