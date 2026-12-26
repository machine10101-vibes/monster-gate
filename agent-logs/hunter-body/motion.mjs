// node agent-logs/hunter-body/motion.mjs <out-dir> [weapon] [idle|walk|run|all]
// Film strips of the real Player (driven by agent-logs/hunter-motion/sim.js) large enough to judge how it moves:
// standing over twelve seconds from the front, and one stride of a walk and of a run from the side and the front quarter.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const [OUT = '/tmp/motion', name = 'sword', what = 'all'] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const port = 4700 + Math.floor(Math.random() * 300);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
let errors = 0;
page.on('pageerror', (e) => { errors++; console.log('page error', e.message.slice(0, 300)); });
await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>x</title>' }));
await page.goto(`http://127.0.0.1:${port}/blank.html`);
const out = await page.evaluate(async ({ name, what }) => {
  const { THREE, make, tick } = await import('/agent-logs/hunter-motion/sim.js');
  const W = 300; const H = 400;
  const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  R.setSize(W, H);
  const p = make(name);
  // The simulator's own look is three numbers; give the hunter a face that can be seen.
  p.setLook({});
  for (let i = 0; i < 30; i++) tick(p);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x56607a);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f9c, 2.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 4); scene.add(key);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: 0x3a4150 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.003; scene.add(floor);
  scene.add(new THREE.GridHelper(80, 320, 0x6a7386, 0x6a7386));
  scene.add(p.obj);
  const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 100);
  const sheets = {};
  const numbers = {};
  const sheet = (rows) => {
    const c = document.createElement('canvas');
    c.width = Math.max(...rows.map((r) => r.length)) * W; c.height = rows.length * H;
    const x = c.getContext('2d'); x.font = 'bold 13px sans-serif';
    rows.forEach((r, ri) => r.forEach(([label, shot], ci) => { x.drawImage(shot, ci * W, ri * H); x.fillStyle = '#ffe08a'; x.fillText(label, ci * W + 5, ri * H + 16); }));
    return c.toDataURL('image/jpeg', 0.88);
  };
  const shoot = (origin, ang, dist = 5.2, look = 0.95) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    cam.position.set(origin.x + Math.sin(ang) * dist, 1.35, origin.z + Math.cos(ang) * dist);
    cam.lookAt(origin.x, look, origin.z);
    R.render(scene, cam);
    c.getContext('2d').drawImage(R.domElement, 0, 0);
    return c;
  };
  const m = p.model;
  const world = (o) => o.getWorldPosition(new THREE.Vector3());
  if (what === 'idle' || what === 'all') {
    const full = []; const close = [];
    const head = []; const chest = []; const hand = [];
    for (let k = 0; k < 720; k++) {
      tick(p);
      head.push([m.head.rotation.y, m.head.rotation.x, m.head.rotation.z]);
      chest.push(world(m.armR).y - p.pos.y);
      hand.push(world(m.hand).toArray());
      if (k % 72 === 36) {
        full.push([`${(k / 60).toFixed(1)} s`, shoot(p.pos, 0.35)]);
        close.push([`${(k / 60).toFixed(1)} s`, shoot(p.pos, 0.2, 2.2, 1.45)]);
      }
    }
    sheets.idle = sheet([full, close]);
    const span = (a) => +(Math.max(...a) - Math.min(...a)).toFixed(4);
    let turns = 0;
    for (let i = 2; i < head.length; i++) if ((head[i][0] - head[i - 1][0]) * (head[i - 1][0] - head[i - 2][0]) < 0) turns++;
    numbers.idle = { headYawSpan: span(head.map((h) => h[0])), headPitchSpan: span(head.map((h) => h[1])), headRollSpan: span(head.map((h) => h[2])), headReversals: turns,
      shoulderRise: span(chest), handTravel: span(hand.map((h) => h[1])) };
  }
  for (const [mode, v] of [['walk', 1.9], ['run', 4.7]]) {
    if (what !== mode && what !== 'all') continue;
    for (let k = 0; k < 120; k++) tick(p, 0, v);
    const side = []; const front = [];
    const headY = []; const headYaw = []; const hipY = [];
    const blade = [];
    const c0 = p.cycle;
    let k = 0;
    // One whole stride, ten frames across it.
    const period = Math.PI * 2;
    let next = 0;
    while (p.cycle - c0 < period && k < 400) {
      tick(p, 0, v);
      const ph = (p.cycle - c0) / period;
      headY.push(world(m.head).y - p.pos.y);
      hipY.push(world(m.hip || m.upper).y - p.pos.y);
      const q = m.head.getWorldQuaternion(new THREE.Quaternion());
      headYaw.push(new THREE.Euler().setFromQuaternion(q, 'YXZ').y - p.yaw);
      blade.push(Math.asin(new THREE.Vector3(0, 0, 1).transformDirection(m.heldSlot.matrixWorld).y));
      if (ph >= next) { next += 0.1; side.push([`${mode} ${ph.toFixed(2)}`, shoot(p.pos, Math.PI / 2)]); front.push([`${mode} ${ph.toFixed(2)}`, shoot(p.pos, 0.55)]); }
      k++;
    }
    sheets[mode] = sheet([side.slice(0, 10), front.slice(0, 10)]);
    const span = (a) => +(Math.max(...a) - Math.min(...a)).toFixed(4);
    numbers[mode] = { frames: k, headBob: span(headY), hipBob: span(hipY), headYawSpan: span(headYaw), weaponPitchSpan: span(blade) };
    for (let j = 0; j < 80; j++) tick(p);
  }
  return { sheets, numbers };
}, { name, what });
for (const [k, png] of Object.entries(out.sheets)) writeFileSync(`${OUT}/${name}-${k}.jpg`, Buffer.from(png.split(',')[1], 'base64'));
writeFileSync(`${OUT}/${name}-numbers.json`, JSON.stringify(out.numbers, null, 1));
console.log(JSON.stringify(out.numbers));
console.log(errors, 'errors');
await browser.close();
await vite.close();
process.exit(0);
