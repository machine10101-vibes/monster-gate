/**
 * Every monster's every attack as World 1 plays it (the server's states and timings, the game's own Monster class,
 * effects and projectiles) on a plain stage: one strip of frames for each attack. Run it on two checkouts for a
 * before and an after.
 *
 *   ROOT=<checkout> node agent-logs/monster-attacks/film.mjs <out-dir>
 *   ONLY=trex,sobekar     some monsters        PAGES=3   browser pages side by side
 *   W=300 H=225           size of a frame      PART=1/3  a third of the list
 *   MATCH=hoofquake       some attacks        ZOOM=0.6  nearer, for the signature attacks
 *
 * Writes <type>.<attack>.jpg strips and times.json (what each attack cost to draw).
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const ROOT = path.resolve(process.env.ROOT || path.join(HERE, '../..'));
const OUT = path.resolve(process.argv[2] || path.join(HERE, 'out'));
if (process.argv[2] !== 'serve') mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
// SERVER=http://127.0.0.1:4500 films from a dev server already running (node film.mjs serve 4500), so a run starts at once.
let base = process.env.SERVER;
let vite = null;
if (!base) {
  const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
  const port = process.argv[2] === 'serve' ? Number(process.argv[3]) : 4400 + Math.floor(Math.random() * 900);
  vite = await createServer({ root: ROOT, cacheDir: path.join(tmpdir(), `mg-film-${ROOT.replace(/\W/g, '')}`), configFile: `${ROOT}/vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, fs: { strict: false } } });
  await vite.listen();
  base = `http://127.0.0.1:${port}`;
  if (process.argv[2] === 'serve') {
    console.log(`serving ${ROOT} at ${base}`);
    await new Promise(() => {});
  }
}
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const t0 = Date.now();
const times = {};
const slow = [];
let bad = 0;
try {
  const open = async () => {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    let broken = null;
    const failed = new Promise((_, no) => { broken = no; });
    failed.catch(() => {});
    page.on('pageerror', (e) => { bad++; console.error('page error:', e.message.slice(0, 300)); broken(new Error('the stage did not load')); });
    await page.route('**/film-stage.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>stage</title>' }));
    await page.goto(`${base}/film-stage.html`);
    await page.evaluate(() => { const real = performance.now.bind(performance); window.realNow = real; });
    await page.addScriptTag({ type: 'module', url: '/agent-logs/monster-attacks/stage.js' });
    await Promise.race([page.waitForFunction(() => window.film, null, { timeout: 60000 }), failed]);
    return page;
  };
  const pages = await Promise.all(Array.from({ length: Number(process.env.PAGES || 2) }, open));
  const first = pages[0];
  if (process.env.SLOW) console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  let jobs = await first.evaluate(() => window.film.list());
  const only = process.env.ONLY?.split(',');
  if (only) jobs = jobs.filter((j) => only.includes(j.type));
  if (process.env.MATCH) jobs = jobs.filter((j) => process.env.MATCH.split(',').includes(j.attack));
  const [n, of] = (process.env.PART || '1/1').split('/').map(Number);
  jobs = jobs.filter((_, i) => i % of === n - 1);
  const size = { W: Number(process.env.W || 300), H: Number(process.env.H || 225), zoom: Number(process.env.ZOOM || 1) };
  // One monster's attacks stay on one page: its model is built once.
  const byType = Object.values(Object.groupBy(jobs, (j) => j.type));
  const total = jobs.length;
  const worker = async (page) => {
    for (let set = byType.shift(); set; set = byType.shift()) {
      for (const job of set) {
        const at = Date.now();
        const r = await page.evaluate(([job, size]) => window.film.shoot(job, size), [job, size]).catch((e) => ({ error: e.message }));
        slow.push([`${job.type}.${job.attack}`, Date.now() - at, `(${r.parts})`]);
        if (r.error) { bad++; console.error(job.type, job.attack, r.error.slice(0, 300)); continue; }
        if (r.errors.length) { bad++; console.error(job.type, job.attack, r.errors.slice(0, 3).join(' | ')); }
        times[`${job.type}.${job.attack}`] = r.cost;
        writeFileSync(`${OUT}/${job.type}.${job.attack}.jpg`, Buffer.from(r.img.split(',')[1], 'base64'));
      }
    }
  };
  await Promise.all(pages.map(worker));
  writeFileSync(`${OUT}/times${process.env.PART ? `-${n}` : ''}.json`, JSON.stringify(times, null, 1));
  if (process.env.SLOW) console.log(slow.sort((a, b) => b[1] - a[1]).slice(0, 12).map((x) => x.join(' ')).join('\n'));
  console.log(`${Object.keys(times).length} of ${total} strips, ${bad} problems, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
} finally {
  await browser.close();
  await vite?.close();
}
process.exit(0);
