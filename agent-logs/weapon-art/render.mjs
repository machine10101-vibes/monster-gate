/**
 * Draws weapons on a plain stage with the game's own builders, toon material, item-picture lights and AgX tone
 * mapping: one picture per weapon, and stats.json with triangles and build time. Run it on two checkouts to compare.
 *
 *   ROOT=/path/to/checkout OUT=dir ONLY=ironsword,copperspear node agent-logs/weapon-art/render.mjs
 *   TYPES=onesword,spear     only these weapon types     W=260 H=620 tile size     SCALE=1 device pixels per pixel
 *   VIEW=full|head|edge      head: the business end alone; edge: turned a quarter
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = (process.env.ROOT || fileURLToPath(new URL('../..', import.meta.url))).replace(/\/?$/, '/');
const OUT = process.env.OUT || 'weapon-shots';
const W = +(process.env.W || 260), H = +(process.env.H || 620), SCALE = +(process.env.SCALE || 1);
const VIEW = process.env.VIEW || 'full';
mkdirSync(OUT, { recursive: true });
const { GEAR } = await import(`${ROOT}src/data/catalog.js`);
const only = process.env.ONLY?.split(',');
const types = process.env.TYPES?.split(',');
const ids = only || [...new Set(GEAR.filter((g) => g.wtype && (!types || types.includes(g.wtype))).map((g) => g.held || g.id))];

const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4300 + Math.floor(Math.random() * 900);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, cacheDir: `${OUT}/.vite`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const stats = {};
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  await page.goto(`http://127.0.0.1:${port}/reset-password/`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async ({ W, H, SCALE, VIEW }) => {
    const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => import('/src/engine/three-shim.js')).catch(async () => (await import('/src/entities/humanoid.js')).THREE);
    const H3 = await import('/src/entities/humanoid.js');
    window.__draw = null;
    const T = THREE;
    const renderer = new T.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(W * SCALE, H * SCALE, false);
    renderer.toneMapping = T.AgXToneMapping;
    renderer.toneMappingExposure = 1.05;
    const scene = new T.Scene();
    scene.background = new T.Color(0x3a4356);
    scene.add(new T.HemisphereLight(0xffffff, 0x8a96ad, 1.25));
    const key = new T.DirectionalLight(0xfff2dc, 2.6); key.position.set(2.2, 3.4, 3); scene.add(key);
    const fill = new T.DirectionalLight(0xb8d0ff, 0.9); fill.position.set(-3, 1, -2); scene.add(fill);
    const cam = new T.PerspectiveCamera(20, W / H, 0.02, 100);
    window.__draw = (id) => {
      const t0 = performance.now();
      const w = H3.buildHeld(id);
      const ms = performance.now() - t0;
      let tri = 0;
      w.traverse((o) => { if (o.isMesh && o.geometry.index) tri += o.geometry.index.count / 3; });
      const g = new T.Group();
      const bow = /bow$/.test(id) && !/crossbow$/.test(id);
      if (bow) w.rotation.y = Math.PI / 2; else w.rotation.x = -Math.PI / 2;
      g.add(w);
      const turn = new T.Group();
      turn.rotation.y = VIEW === 'edge' ? -0.45 + Math.PI / 2 : bow ? 0.35 : -0.45;
      turn.rotation.z = bow ? 0 : -0.1;
      turn.add(g);
      scene.add(turn);
      turn.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(turn, true);
      if (VIEW === 'head') { const h = box.max.y - box.min.y; box.min.y = box.max.y - h * (bow ? 0.45 : 0.4); }
      const c = box.getCenter(new T.Vector3()), d = box.getSize(new T.Vector3());
      const f = Math.tan((cam.fov * Math.PI) / 360);
      const dist = Math.max(d.y / 2 / f, d.x / 2 / f / cam.aspect) * 1.06 + d.z / 2;
      cam.position.set(c.x, c.y + dist * 0.1, c.z + dist);
      cam.lookAt(c);
      renderer.render(scene, cam);
      scene.remove(turn);
      return [renderer.domElement.toDataURL('image/jpeg', 0.92), tri, Math.round(ms)];
    };
  }, { W, H, SCALE, VIEW });
  for (const id of ids) {
    const r = await page.evaluate((i) => { try { return window.__draw(i); } catch (e) { return [null, 0, 0, e.message]; } }, id);
    if (!r[0]) { console.error('failed', id, r[3]); continue; }
    writeFileSync(`${OUT}/${id}.jpg`, Buffer.from(r[0].split(',')[1], 'base64'));
    stats[id] = { tri: r[1], ms: r[2] };
  }
  writeFileSync(`${OUT}/stats.json`, JSON.stringify(stats, null, 1));
  console.log(ids.length, 'weapons,', Object.values(stats).reduce((a, s) => a + s.tri, 0), 'triangles,', Object.values(stats).reduce((a, s) => a + s.ms, 0), 'ms of building');
} finally {
  await browser.close();
  await vite.close();
}
