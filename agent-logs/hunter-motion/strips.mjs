// node agent-logs/hunter-motion/strips.mjs <out-dir> [weapon,...] [chain|move|turn|cast:skill+skill]
// Film strips of the real Player from the side and three-quarter front. The camera stays still in the world within a
// step, and the floor is ruled every 25 cm, so a foot that slides shows.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const [OUT = '/tmp/strips', which = 'sword', what = 'chain'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const port = 4700 + Math.floor(Math.random() * 300);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('page error', e.message.slice(0, 300)));
await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title>' }));
await page.goto(`http://127.0.0.1:${port}/blank.html`);
for (const name of which.split(',')) {
  const t0 = Date.now();
  const png = await page.evaluate(async ({ name, what }) => {
    const { THREE, DT, make, chain, tick, beginStep, WEAPONS } = await import('/agent-logs/hunter-motion/sim.js');
    const W = 190; const H = 230;
    const R = (window.R ||= (() => { const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); return r; })());
    const p = make(name);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x4a5260);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x667080, 2.4));
    const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(3, 5, 2); scene.add(key);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x30353d })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.003; scene.add(floor);
    const grid = new THREE.GridHelper(60, 240, 0x565d69, 0x565d69); scene.add(grid);
    scene.add(p.obj);
    const shots = [];
    const cam = new THREE.PerspectiveCamera(28, W / H, 0.1, 100);
    let origin = p.pos.clone();
    const snap = (label) => {
      const pair = [];
      for (const ang of [Math.PI / 2, 0.5]) {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        cam.position.set(origin.x + Math.sin(ang) * 5.6, 1.5, origin.z + Math.cos(ang) * 5.6);
        cam.lookAt(origin.x, 1.0, origin.z);
        R.render(scene, cam);
        c.getContext('2d').drawImage(R.domElement, 0, 0);
        pair.push(c);
      }
      shots.push([label, pair]);
    };
    const rows = [];
    if (what === 'chain') {
      const US = [0.06, 0.18, 0.28, 0.36, 0.44, 0.52, 0.6, 0.7, 0.8, 0.94];
      let i = 0; let lastC = -1;
      chain(p, (c, tt, step) => {
        if (!step) return;
        if (c !== lastC) { lastC = c; i = 0; origin = p.pos.clone(); origin.z += 0.25; if (shots.length) rows.push(shots.splice(0)); }
        while (i < US.length && tt >= US[i]) { snap(`${name} ${c + 1} ${tt.toFixed(2)}${Math.abs(tt - step.hit) < 0.035 ? ' HIT' : ''}`); i++; }
      }, { cut: false });
      rows.push(shots.splice(0));
    } else if (what === 'move') {
      for (const v of [1.9, 4.7]) {
        for (let k = 0; k < 90; k++) tick(p, 0, v);
        for (let k = 0; k < 40; k++) { tick(p, 0, v); if (k % 4 === 0) { origin = p.pos.clone(); snap(`${name} v${v} f${k}`); } }
        rows.push(shots.splice(0));
        for (let k = 0; k < 30; k++) { if (k === 0) { origin = p.pos.clone(); origin.z += 0.2; } tick(p); if (k % 3 === 0) snap(`stop f${k}`); }
        rows.push(shots.splice(0));
        for (let k = 0; k < 60; k++) tick(p);
        for (let k = 0; k < 30; k++) { tick(p, 0, v); if (k % 3 === 0) { origin = p.pos.clone(); snap(`start f${k}`); } }
        rows.push(shots.splice(0));
      }
    } else if (what.startsWith('cast:')) {
      for (const id of what.slice(5).split('+')) {
        origin = p.pos.clone();
        p.castSkillId = id;
        p.playCast('cast', 0.34);
        const n = Math.round(p.castDur * 60);
        for (let k = 0; k < n; k++) { tick(p); if (k % Math.ceil(n / 10) === 1) snap(`${id} ${(k / n).toFixed(2)}`); }
        rows.push(shots.splice(0));
        for (let k = 0; k < 40; k++) tick(p);
      }
    } else {
      origin = p.pos.clone();
      for (let k = 0; k < 60; k++) { tick(p, 0, 0, 2.2); if (k % 4 === 0 && shots.length < 10) snap(`turn f${k}`); }
      rows.push(shots.splice(0));
    }
    const sheet = document.createElement('canvas');
    const cols = Math.max(...rows.map((r) => r.length));
    sheet.width = cols * W; sheet.height = rows.length * 2 * H;
    const x = sheet.getContext('2d'); x.font = 'bold 12px sans-serif';
    rows.forEach((r, ri) => r.forEach(([label, pair], ci) => pair.forEach((c, v) => { x.drawImage(c, ci * W, (ri * 2 + v) * H); if (!v) { x.fillStyle = '#ffe08a'; x.fillText(label, ci * W + 4, ri * 2 * H + 14); } })));
    return sheet.toDataURL('image/jpeg', 0.85);
  }, { name, what });
  writeFileSync(`${OUT}/${name}-${what.split(':')[0]}.jpg`, Buffer.from(png.split(',')[1], 'base64'));
  console.log(name, what, Date.now() - t0, 'ms');
}
await browser.close();
await vite.close();
process.exit(0);
