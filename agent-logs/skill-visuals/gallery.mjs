// node agent-logs/skill-visuals/gallery.mjs <out-dir> <weapon[,weapon]> [all|swings|skill+skill] [day|night] [high|medium|low]
// Film strips of casts and swings with their real effects, seen from about where the game's camera stands.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const [OUT = '/tmp/gallery', which = 'sword', what = 'all', time = 'day', quality = 'high'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const port = 5000 + Math.floor(Math.random() * 900);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `/tmp/vite-gallery-${port}`, server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const weapon of which.split(',')) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => { bad++; console.log('page error', e.message.slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('console', m.text().slice(0, 600)); } });
  await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title>' }));
  await page.goto(`http://127.0.0.1:${port}/blank.html`);
  const t0 = Date.now();
  const n = await page.evaluate(async ({ weapon, what, night, quality }) => {
    const { stage } = await import('/agent-logs/skill-visuals/stage.js');
    const S = window.S = stage(weapon, { night, quality });
    const { THREE, p, game } = S;
    const W = 400; const H = 250;
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setSize(W, H); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.05;
    const cls = game.progress.classId;
    const rows = [];
    const snap = (row, label) => {
      r.render(S.scene, S.cam);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d'); x.drawImage(r.domElement, 0, 0);
      x.font = 'bold 13px sans-serif'; x.fillStyle = '#000'; x.fillText(label, 7, 17); x.fillStyle = '#fff'; x.fillText(label, 6, 16);
      row.push(c);
    };
    if (what === 'swings') {
      for (const combo of [0, 1, 2]) {
        S.reset();
        const row = []; let i = 0;
        S.swing(combo, (tt, s) => { const at = [s.hit - 0.12, s.hit + 0.02, s.hit + 0.1, s.hit + 0.2, s.hit + 0.32]; while (i < 5 && tt >= at[i]) { snap(row, `${weapon} ${combo + 1}  ${tt.toFixed(2)}`); i++; } });
        rows.push(row);
      }
    } else {
      const ids = what === 'all' ? Object.values(S.SKILLS).filter((s) => s.classId === cls && s.kind !== 'passive').map((s) => s.id) : what.split('+');
      for (const id of ids) {
        S.reset();
        S.foes[0].poisonT = S.foes[1].poisonT = id === 'venomburst' ? 5 : 0;
        const row = [];
        const ok = S.cast(id);
        if (!ok) console.error(`${id} was refused`);
        const at = [0.07, 0.2, 0.34, 0.55, 0.85, 1.25];
        let t = 0;
        for (const a of at) { while (t < a) { S.step(); t += S.DT; } snap(row, `${id}${ok ? '' : ' REFUSED'} ${a}s`); }
        rows.push(row);
      }
    }
    window.sheets = [];
    for (let i = 0; i < rows.length; i += 6) {
      const part = rows.slice(i, i + 6);
      const sheet = document.createElement('canvas');
      sheet.width = Math.max(...part.map((q) => q.length)) * W; sheet.height = part.length * H;
      const x = sheet.getContext('2d');
      part.forEach((row, y) => row.forEach((c, k) => x.drawImage(c, k * W, y * H)));
      window.sheets.push(sheet.toDataURL('image/jpeg', 0.88));
    }
    return window.sheets.length;
  }, { weapon, what, night: time === 'night', quality });
  for (let i = 0; i < n; i++) {
    const png = await page.evaluate((i) => window.sheets[i], i);
    writeFileSync(`${OUT}/${weapon}-${what.replace(/\+/g, '_').slice(0, 40)}-${i + 1}.jpg`, Buffer.from(png.split(',')[1], 'base64'));
  }
  console.log(weapon, what, n, 'sheets', Date.now() - t0, 'ms');
  await page.close();
}
await browser.close();
await vite.close();
process.exit(bad ? 1 : 0);
