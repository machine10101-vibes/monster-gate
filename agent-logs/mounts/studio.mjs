/**
 * The mounts in a photo studio: the game's own models under one fixed light, from fixed angles, with nothing round them.
 *
 *   node agent-logs/mounts/studio.mjs [out-dir]
 *
 * ONLY=horse,alpha picks mounts, VIEWS=whole,head,tack,back,run,far,legs,front picks angles, ROOT shoots another checkout, SIZE is a
 * picture's width, TAG ends the file names.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = (process.env.ROOT || fileURLToPath(new URL('../..', import.meta.url))).replace(/\/?$/, '/');
const OUT = process.argv[2] || `${ROOT}agent-logs/mounts/shots`;
mkdirSync(OUT, { recursive: true });
const KINDS = process.env.ONLY?.split(',') || ['horse', 'alpha', 'dash', 'solana', 'klever', 'cronos', 'battleraptor', 'battlebeetle'];
const VIEWS = process.env.VIEWS?.split(',') || ['whole', 'head', 'tack', 'back', 'run', 'far'];
const TAG = process.env.TAG || 'now';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = +(process.env.PORT || 5000 + Math.floor(Math.random() * 900));
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-mounts-${port}`, server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null, fs: { strict: false } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) console.error('console:', m.text().slice(0, 300)); });
  await page.route((u) => /supabase\.co$|kleverscan|onrender/.test(u.hostname), (r) => r.fulfill({ status: 503, body: '' }));
  await page.goto(`http://127.0.0.1:${port}/src/data/mounts.js`);
  await page.evaluate(async (SIZE) => {
    const three = (await (await fetch('/src/world/horseModels.js')).text()).match(/from "([^"]*three\.js[^"]*)"/)[1];
    const THREE = await import(three);
    const H = await import('/src/world/horseModels.js');
    const W = SIZE;
    const TALL = Math.round(SIZE * 0.8);
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(W, TALL, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x66788a);
    const sun = new THREE.DirectionalLight(0xfff0dc, 2.8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.1, far: 14 });
    sun.shadow.normalBias = 0.02;
    scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x6a5c50, 2.4), sun, sun.target);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ color: 0x6d6f62 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const cam = new THREE.PerspectiveCamera(28, W / TALL, 0.05, 80);
    // Where each view stands: the angle round the mount from its nose (0) by its left, how high, how much it frames, and at what.
    const VIEW = {
      horse: { whole: [0.95, 0.16, 1.5, [0, 1.12, 0.05]], head: [0.95, 0.06, 0.46, [0, 1.62, 1.16]], tack: [1.45, 0.3, 0.6, [0, 1.3, -0.06]], back: [2.55, 0.34, 1.35, [0, 1.12, -0.1]], run: [1.35, 0.1, 1.55, [0, 1.1, 0]], far: [0.75, 0.3, 3.8, [0, 1, 0]], legs: [0.9, 0.05, 0.42, [0, 0.35, 0.45]], front: [0.3, 0.12, 0.86, [0, 1.26, 0.6]] },
      battleraptor: { whole: [0.95, 0.16, 1.5, [0, 1.05, -0.1]], head: [0.95, 0.08, 0.42, [0, 1.62, 1.1]], tack: [1.35, 0.32, 0.62, [0, 1.15, 0.12]], back: [2.5, 0.34, 1.4, [0, 1, -0.3]], run: [1.35, 0.1, 1.6, [0, 1.05, -0.1]], far: [0.75, 0.3, 3.8, [0, 1, 0]], legs: [0.9, 0.05, 0.5, [0, 0.35, 0.2]], front: [0.3, 0.12, 0.9, [0, 1.2, 0.5]] },
      battlebeetle: { whole: [0.75, 0.24, 1.3, [0, 0.8, 0.15]], head: [0.6, 0.18, 0.62, [0, 0.72, 1.15]], tack: [1.2, 0.45, 0.72, [0, 1.05, 0]], back: [2.5, 0.42, 1.3, [0, 0.85, -0.05]], run: [1.3, 0.16, 1.4, [0, 0.8, 0.1]], far: [0.75, 0.3, 3.8, [0, 1, 0]], legs: [1.2, 0.05, 0.5, [0, 0.4, 0.2]], front: [0.2, 0.2, 0.9, [0, 0.8, 0.6]] },
    };
    window.shoot = (kind, view) => {
      const m = H.buildHorseModel(kind);
      scene.add(m.root);
      m.root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      const speed = view === 'run' ? 11.8 : 0;
      for (let i = 0; i < (speed ? 118 : 30); i++) H.animateHorse(m, i / 60, 1 / 60, speed, { still: true });
      H.layReins(m);
      const [ang, rise, frame, at] = (VIEW[kind] || VIEW.horse)[view];
      const k = VIEW[kind] || kind === 'horse' ? 1 : 1.12;
      const aim = new THREE.Vector3(...at).multiplyScalar(k);
      const d = (frame * k) / Math.tan((cam.fov * Math.PI) / 360);
      cam.position.set(aim.x + Math.sin(ang) * d * Math.cos(rise), aim.y + d * Math.sin(rise), aim.z + Math.cos(ang) * d * Math.cos(rise));
      cam.lookAt(aim);
      sun.target.position.set(0, 1, 0);
      sun.position.set(view === 'back' ? 3.4 : 3.4, 6, view === 'back' ? -3.2 : 4.4);
      renderer.render(scene, cam);
      const url = canvas.toDataURL('image/jpeg', 0.92);
      scene.remove(m.root);
      return { url, tris: Math.round(m.tris), calls: renderer.info.render.calls };
    };
  }, +(process.env.SIZE || 900));
  for (const kind of KINDS)
    for (const view of VIEWS) {
      const { url, tris, calls } = await page.evaluate(([k, v]) => window.shoot(k, v), [kind, view]);
      writeFileSync(`${OUT}/${kind}-${view}-${TAG}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
      if (view === VIEWS[0]) console.log(kind, tris, 'triangles,', calls, 'draws with the floor');
    }
} finally {
  await browser.close();
  await vite.close();
}
