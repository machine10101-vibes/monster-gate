// node agent-logs/skill-visuals/cost.mjs [weapon,...] [high|medium|low]  What the effects cost: for every skill of the
// weapon's class the most draw calls and triangles in one frame beyond the bare hunter, the time the effects' code takes
// a frame, and what is left behind in memory once all of them are over. Copy this folder into another checkout to compare.
import { createRequire } from 'node:module';
const ROOT = new URL('../../', import.meta.url).pathname;
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const [which = 'sword,longbow,staff,onehammer,dagger', quality = 'high'] = process.argv.slice(2);
const port = 5900 + Math.floor(Math.random() * 90);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `/tmp/vite-cost-${port}`, server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null, fs: { strict: false } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const weapon of which.split(',')) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('page error', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 600)); });
  await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title>' }));
  await page.goto(`http://127.0.0.1:${port}/blank.html`);
  const out = await page.evaluate(async ({ weapon, quality }) => {
    const { stage } = await import('/agent-logs/skill-visuals/stage.js');
    const S = stage(weapon, { quality });
    const r = new S.THREE.WebGLRenderer();
    r.setSize(48, 30);
    const draw = () => { r.render(S.scene, S.cam); return { calls: r.info.render.calls, tris: r.info.render.triangles }; };
    S.reset();
    const bare = draw();
    const ids = Object.values(S.SKILLS).filter((s) => s.classId === S.game.progress.classId && s.kind !== 'passive').map((s) => s.id);
    const rows = [];
    let start = null;
    for (const round of [0, 1]) {
      for (const id of ids) {
        S.reset();
        S.cast(id);
        let calls = 0; let tris = 0; let ms = 0; let worst = 0;
        for (let f = 0; f < 80; f++) {
          const t = performance.now();
          S.step();
          const d = performance.now() - t;
          ms += d; worst = Math.max(worst, d);
          if (round === 0 && f % 5 === 2) { const c = draw(); calls = Math.max(calls, c.calls - bare.calls); tris = Math.max(tris, c.tris - bare.tris); }
        }
        if (round === 0) rows.push({ id, calls, tris }); else Object.assign(rows.find((q) => q.id === id), { ms: ms / 80, worst });
      }
      S.reset(); draw();
      if (round === 0) start = { ...r.info.memory };
    }
    return { rows, start, end: { ...r.info.memory }, programs: r.info.programs.length };
  }, { weapon, quality });
  const m = (k) => out.rows.map((q) => q[k]);
  const avg = (k) => m(k).reduce((a, b) => a + b, 0) / out.rows.length;
  const top = out.rows.reduce((a, b) => (a.tris > b.tris ? a : b));
  console.log(`${weapon.padEnd(10)} ${quality}: calls avg ${avg('calls').toFixed(0)} max ${Math.max(...m('calls'))} | k-tris avg ${(avg('tris') / 1000).toFixed(0)} max ${(top.tris / 1000).toFixed(0)} (${top.id}) | ms/frame avg ${avg('ms').toFixed(2)} worst ${Math.max(...m('worst')).toFixed(1)} | geometries ${out.start.geometries} then ${out.end.geometries}, programs ${out.programs}`);
  await page.close();
}
await browser.close();
await vite.close();
process.exit(0);
