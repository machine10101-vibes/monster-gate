/**
 * The hunter's build, as it is dressed and in plain clay: front, three-quarter, side and back of the whole figure and of
 * the trunk. Clay takes the paint away, so what is left is the shape. Same cameras and light every time.
 *
 *   [SCALE=2] ROOT=<checkout> node agent-logs/hunter-shape/shape.mjs <out-dir> [spec,spec,...]
 *   spec = kit[:set or bald][:pose]      e.g. warrior:bald, mage, warrior:steel, ranger::run, warrior:bald:arms
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.argv[2];
const SPECS = (process.argv[3] || 'warrior,mage,ranger').split(',');
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const port = 4700 + Math.floor(Math.random() * 900);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, cacheDir: `/tmp/vite-body-${port}`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null, fs: { strict: false } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.addInitScript((k) => { window.__scale = k; }, Number(process.env.SCALE || 1));
let bad = 0;
page.on('pageerror', (e) => { bad++; console.error('page error:', e.message.slice(0, 400)); });
await page.route('**/body-sheets', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>sheets</title>' }));
await page.goto(`http://127.0.0.1:${port}/body-sheets`);
await page.evaluate(async () => {
  const THREE = await import('/@id/three');
  const { buildHumanoid } = await import('/src/entities/humanoid.js');
  const { GEAR } = await import('/src/data/catalog.js');
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.5;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x4a5468);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6a7080, 1.9));
  const key = new THREE.DirectionalLight(0xfff4e0, 2.4);
  key.position.set(2, 4, 3);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd4ff, 0.8);
  rim.position.set(-3, 2, -3);
  scene.add(rim);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.05, 100);
  const pieces = (id) => (id ? Object.fromEntries(['helm', 'chest', 'arms', 'legs', 'boots'].filter((slot) => GEAR.some((g) => g.set === id && g.slot === slot)).map((slot) => [slot, id])) : {});
  const bend = (m, pose) => {
    if (pose === 'arms') { m.armL.rotation.z = -1.2; m.armR.rotation.z = 1.2; }
    else if (pose === 'run') { m.legL.rotation.x = -0.8; m.kneeL.rotation.x = 1.1; m.legR.rotation.x = 0.6; m.kneeR.rotation.x = 0.5; m.armL.rotation.x = 0.8; m.armR.rotation.x = -0.8; m.elbowL.rotation.x = -1.1; m.elbowR.rotation.x = -1.1; }
    else { m.armL.rotation.z = -0.14; m.armR.rotation.z = 0.14; m.elbowL.rotation.x = -0.16; m.elbowR.rotation.x = -0.16; m.legL.rotation.z = -0.03; m.legR.rotation.z = 0.03; }
  };
  // SCALE=2 doubles every picture (for one a person will look at).
  const K = window.__scale || 1;
  const W = 420 * K; const H = 780 * K; const Q = 560 * K;
  const shot = (ctx, dx, dy, w, h, at, tall, ang, up = 0.1) => {
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    const dist = tall / 2 / Math.tan((cam.fov * Math.PI) / 360);
    cam.position.set(at[0] + Math.sin(ang) * Math.cos(up) * dist, at[1] + Math.sin(up) * dist, at[2] + Math.cos(ang) * Math.cos(up) * dist);
    cam.lookAt(...at);
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    ctx.drawImage(canvas, dx, dy);
  };
  window.__draw = (spec, view, clay) => {
    const [kit, set, pose] = spec.split(':');
    const t0 = performance.now();
    const m = buildHumanoid({ skin: 0xd8a070, hair: 0x3a281c, hairStyle: set === 'bald' ? 'bald' : 'short', hero: true, hd: true, style: 'real', kit, armor: pieces(set === 'bald' ? '' : set) });
    const ms = Math.round(performance.now() - t0);
    bend(m, pose);
    if (clay) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xb9b4ac, roughness: 0.85 });
      m.root.traverse((o) => { if (o.isMesh) o.material = mat; });
    }
    scene.add(m.root);
    m.root.updateMatrixWorld(true);
    let tris = 0;
    m.root.traverse((o) => { if (o.isMesh && o.visible) tris += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3; });
    const box = new THREE.Box3().setFromObject(m.root);
    const out = document.createElement('canvas');
    const ctx = out.getContext('2d');
    if (view === 'full') {
      out.width = W * 4; out.height = H;
      [0, 0.6, 1.57, Math.PI].forEach((a, i) => shot(ctx, i * W, 0, W, H, [0, 0.92, 0], 2.05, a, 0.06));
    } else {
      // The trunk from the chin to the knees.
      out.width = Q * 4; out.height = Q;
      [0, 0.6, 1.57, Math.PI].forEach((a, k) => shot(ctx, k * Q, 0, Q, Q, [0, 1.02, 0], 1.15, a, 0.04));
    }
    ctx.fillStyle = '#fff';
    ctx.font = '18px sans-serif';
    ctx.fillText(`${spec}  ${Math.round(tris / 1000)}k tris  ${ms} ms  height ${(box.max.y - box.min.y).toFixed(2)} m`, 8, 22);
    scene.remove(m.root);
    m.root.traverse((o) => o.geometry?.dispose());
    return { url: out.toDataURL('image/jpeg', 0.92), tris, ms };
  };
});
for (const spec of SPECS) for (const view of ['full', 'trunk']) for (const clay of [false, true]) {
  const r = await page.evaluate(([s, v, c]) => window.__draw(s, v, c), [spec, view, clay]).catch((e) => { bad++; console.error(spec, e.message.slice(0, 300)); return null; });
  if (!r) continue;
  writeFileSync(`${OUT}/${spec.replace(/:/g, '-')}-${view}${clay ? '-clay' : ''}.jpg`, Buffer.from(r.url.split(',')[1], 'base64'));
  if (view === 'full' && !clay) console.log(spec, `${Math.round(r.tris / 1000)}k tris`, `${r.ms} ms`);
}
console.log(`${bad} errors`);
await browser.close();
await vite.close();
process.exit(0);
