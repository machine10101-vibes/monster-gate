/**
 * Every armour set worn by a hunter, built with the game's own builders on a plain stage: front, side and back at full
 * height, and the head, chest, arm and leg up close, always from the same cameras in the same light, so a sheet of one
 * version of the code can be laid beside a sheet of another.
 *
 *   ROOT=<checkout> node agent-logs/armor-fit/sheets.mjs <out-dir> [set,set,...]
 *
 * Writes <out-dir>/<set>.jpg for each set (all of them when none are named). POSE=run|swing bends the joints, to
 * look for gaps. VIEW=full|close draws only that half. PART=0/3 draws the first of three equal shares, to run side by side.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const ROOT = process.env.ROOT || '/home/user/monster-gate';
const OUT = process.argv[2];
const ONLY = process.argv[3]?.split(',').filter(Boolean) || null;
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import('/home/user/monster-gate/node_modules/vite/dist/node/index.js');
const port = 4700 + Math.floor(Math.random() * 900);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, cacheDir: `/tmp/vite-armor-${port}`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null, fs: { strict: false } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
let bad = 0;
page.on('pageerror', (e) => { bad++; console.error('page error:', e.message.slice(0, 400)); });
// An empty page: nothing but the builders runs in it.
await page.route('**/armor-sheets', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>sheets</title>' }));
await page.goto(`http://127.0.0.1:${port}/armor-sheets`);
const ids = await page.evaluate(async ({ pose, view }) => {
  const THREE = await import('/@id/three');
  const { buildHumanoid } = await import('/src/entities/humanoid.js');
  const { PAINTER_SETS } = await import('/src/entities/armorSets.js');
  const { GEAR, SETS } = await import('/src/data/catalog.js');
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
  const LOOK = { skin: 0xd8a070, hair: 0x3a281c, hairStyle: 'messy' };
  const CLS = { warrior: 'warrior', mage: 'mage', ranger: 'ranger', rogue: 'rogue', paladin: 'paladin' };
  const pieces = (id) => Object.fromEntries(['helm', 'chest', 'arms', 'legs', 'boots'].filter((slot) => GEAR.some((g) => g.set === id && g.slot === slot)).map((slot) => [slot, id]));
  const kitOf = (id) => {
    const role = (SETS.find((s) => s.id === id)?.role || '').toLowerCase();
    if (/robe|cloth/.test(id) || /mage/.test(role)) return 'mage';
    if (/leather|footpad/.test(id) || /ranger/.test(role)) return 'ranger';
    return CLS[role.split(/[ ,/]/)[0]] || 'warrior';
  };
  const bend = (m) => {
    if (pose === 'run') { m.legL.rotation.x = -0.8; m.kneeL.rotation.x = 1.1; m.legR.rotation.x = 0.6; m.kneeR.rotation.x = 0.5; m.armL.rotation.x = 0.8; m.armR.rotation.x = -0.8; m.elbowL.rotation.x = -1.1; m.elbowR.rotation.x = -1.3; m.ankleR.rotation.x = 0.4; }
    else if (pose === 'swing') { m.armR.rotation.x = -2.5; m.elbowR.rotation.x = -0.7; m.armL.rotation.x = -1.1; m.elbowL.rotation.x = -1.4; m.upper.rotation.y = 0.4; m.legL.rotation.x = -0.5; m.kneeL.rotation.x = 0.7; m.legR.rotation.x = 0.35; }
    else { m.armL.rotation.z = -0.14; m.armR.rotation.z = 0.14; m.elbowL.rotation.x = -0.16; m.elbowR.rotation.x = -0.16; m.legL.rotation.z = -0.03; m.legR.rotation.z = 0.03; }
  };
  const W = 300;
  const H = 560;
  const Q = 420;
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
  window.__draw = (id) => {
    const t0 = performance.now();
    const m = buildHumanoid({ ...LOOK, hero: true, hd: true, style: 'real', kit: kitOf(id), armor: pieces(id) });
    const t1 = performance.now();
    bend(m);
    scene.add(m.root);
    m.root.updateMatrixWorld(true);
    let tris = 0;
    m.root.traverse((o) => { if (o.isMesh && o.visible) tris += (o.geometry.index?.count || 0) / 3; });
    const out = document.createElement('canvas');
    const full = view !== 'close';
    const close = view !== 'full';
    out.width = Math.max(full ? W * 3 : 0, close ? Q * 4 : 0);
    out.height = (full ? H : 0) + (close ? Q : 0);
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#343c4e';
    ctx.fillRect(0, 0, out.width, out.height);
    const wide = out.width / 3;
    if (full) [0.45, 1.57, Math.PI + 0.45].forEach((a, i) => shot(ctx, Math.round(i * wide), 0, Math.round(wide), H, [0, 0.9, 0], 2.15, a));
    if (close) {
      const y = full ? H : 0;
      shot(ctx, 0, y, Q, Q, [0, 1.66, 0], 0.62, 0.55);
      shot(ctx, Q, y, Q, Q, [0, 1.16, 0], 0.86, 0.3);
      shot(ctx, Q * 2, y, Q, Q, [0.3, 1.02, 0], 0.98, 1.0);
      shot(ctx, Q * 3, y, Q, Q, [0, 0.44, 0], 0.98, 0.5);
    }
    ctx.fillStyle = '#fff';
    ctx.font = '16px sans-serif';
    ctx.fillText(`${id}  ${Math.round(tris / 1000)}k`, 8, 20);
    scene.remove(m.root);
    m.root.traverse((o) => o.geometry?.dispose());
    const t2 = performance.now();
    const url = out.toDataURL('image/jpeg', 0.9);
    return { url, tris, ms: [t1 - t0, t2 - t1, performance.now() - t2].map(Math.round) };
  };
  return [...PAINTER_SETS, ...new Set(GEAR.filter((g) => g.slot === 'helm' && g.set?.startsWith('relic')).map((g) => g.set))].filter((id) => Object.keys(pieces(id)).length);
}, { pose: process.env.POSE || '', view: process.env.VIEW || '' });
const tris = {};
const [part, parts] = (process.env.PART || '0/1').split('/').map(Number);
for (const id of ONLY || ids.filter((_, i) => i % parts === part)) {
  const r = await page.evaluate((id) => window.__draw(id), id).catch((e) => { bad++; console.error(id, e.message.slice(0, 300)); return null; });
  if (!r) continue;
  tris[id] = r.tris;
  if (process.env.TIMES) console.log(id, r.ms.join(' '));
  writeFileSync(`${OUT}/${id}.jpg`, Buffer.from(r.url.split(',')[1], 'base64'));
}
writeFileSync(`${OUT}/tris-${part}.json`, JSON.stringify(tris));
console.log(`${Object.keys(tris).length} sets, ${bad} errors, ${Math.round(Object.values(tris).reduce((a, b) => a + b, 0) / Object.keys(tris).length)} triangles on average`);
await browser.close();
await vite.close();
process.exit(0);
