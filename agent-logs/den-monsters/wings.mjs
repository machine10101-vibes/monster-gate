/**
 * How the dragons' wings move: each dragon standing, then at four moments of one beat of its wings, in one strip a dragon.
 * The game's own monsters run their own animation, with nothing round them.
 *
 *   ONLY=budgedragon,volcanum node agent-logs/den-monsters/wings.mjs [out-dir]
 *
 * LOOK=`2.6,0.4` looks from that way round and that high (radians); ZOOM=0.6 comes closer. ROOT shoots another checkout, SIZE is a tile's width, STATE beats them in another state than a chase (`air`, for the two that fly), TAG ends the file names.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = (process.env.ROOT || fileURLToPath(new URL('../..', import.meta.url))).replace(/\/?$/, '/');
const OUT = process.argv[2] || `${ROOT}agent-logs/den-monsters/shots`;
mkdirSync(OUT, { recursive: true });
const TYPES = process.env.ONLY?.split(',') || ['budgedragon', 'lavabudgedragon', 'giantbudgedragon', 'darksycledragon', 'volcanum', 'grandiose'];
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = +(process.env.PORT || 4900 + Math.floor(Math.random() * 90));
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-wings-${port}`, server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) console.error('console:', m.text().slice(0, 300)); });
  await page.route((u) => /supabase\.co$|kleverscan|onrender/.test(u.hostname), (r) => r.fulfill({ status: 503, body: '' }));
  await page.goto(`http://127.0.0.1:${port}/src/data/varkarn.js`);
  await page.evaluate(async ([SIZE, LOOK, ZOOM]) => {
    const three = (await (await fetch('/src/entities/monsters.js')).text()).match(/from "([^"]*three\.js[^"]*)"/)[1];
    const THREE = await import(three);
    const { Monster } = await import('/src/entities/monsters.js');
    const H = Math.round(SIZE * 0.86);
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(SIZE, H, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x5b6a7c);
    const sun = new THREE.DirectionalLight(0xfff0dc, 2.8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x6a5c50, 2.4), sun, sun.target);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: 0x6a6862 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const cam = new THREE.PerspectiveCamera(28, SIZE / H, 0.1, 400);
    const none = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
    const game = {
      scene, monsters: [], fx: none(), vfx: none(), audio: none(), hud: none(), time: 0,
      shake() {}, punch() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
      world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
      player: { pos: { x: 0, y: 0, z: 30 }, dead: false },
    };
    // How far its wings reach, how high its middle is, and how many beats a second they make in a chase.
    const VIEW = { budgedragon: [1.62, 0.85, 11], lavabudgedragon: [2.35, 1.23, 11], giantbudgedragon: [4.4, 2.3, 11], darksycledragon: [5.6, 3.2, 10], volcanum: [8.2, 5, 10], grandiose: [9, 1.6, 4.2] };
    window.strip = (type, only) => {
      const [reach, mid, rate] = VIEW[type].map((v, i) => (i ? v : v * ZOOM));
      const m = new Monster(game, type, 0, 0);
      Object.assign(m, { spawnT: 0, yaw: 0, prevYaw: 0, vyaw: 0, phase: 0 });
      scene.add(m.obj);
      m.obj.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
      const d = (reach * 1.12) / Math.tan((cam.fov * Math.PI) / 360) / Math.min(1, cam.aspect);
      const [ang, rise] = LOOK || (type === 'grandiose' ? [0.9, 0.5] : [0.42, 0.2]);
      const at = new THREE.Vector3(0, mid, type === 'grandiose' ? -reach * 0.45 : 0);
      cam.position.set(at.x + Math.sin(ang) * d * Math.cos(rise), at.y + d * Math.sin(rise), at.z + Math.cos(ang) * d * Math.cos(rise));
      cam.lookAt(at);
      sun.position.set(at.x + d * 0.5, at.y + d, at.z + d * 0.6);
      sun.target.position.copy(at);
      const r = reach * 1.6;
      Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: d * 3 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = 0.03;
      const out = document.createElement('canvas');
      out.width = SIZE * 5;
      out.height = H;
      const g = out.getContext('2d');
      const run = (state, from, to) => {
        m.state = state;
        for (let t = from; t < to; t += 1 / 60) {
          m.t = t;
          m.z = 0;
          m.pz = state === 'chase' ? -2.4 / 60 : 0;
          m.animate(1 / 60, 30);
        }
      };
      const snap = (i) => {
        renderer.render(scene, cam);
        g.drawImage(canvas, i * SIZE, 0);
      };
      run('idle', 0, 2.2);
      snap(0);
      // Top of the beat, coming down, the bottom, and going up.
      const beat = (Math.PI * 2) / (only === 'air' ? 6 : rate);
      const base = Math.ceil(4 / beat) * beat;
      let t = 2.2;
      [0.25, 0.5, 0.75, 1].forEach((q, i) => {
        run(only || 'chase', t, base + q * beat);
        t = base + q * beat;
        snap(i + 1);
      });
      scene.remove(m.obj);
      return out.toDataURL('image/jpeg', 0.9);
    };
  }, [+(process.env.SIZE || 460), process.env.LOOK?.split(',').map(Number), +(process.env.ZOOM || 1)]);
  const tag = process.env.TAG ? `-${process.env.TAG}` : '';
  for (const type of TYPES) {
    const url = await page.evaluate(([t, s]) => window.strip(t, s), [type, process.env.STATE || null]);
    writeFileSync(`${OUT}/wings-${type}${tag}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('wrote', TYPES.length, 'strips to', OUT);
} finally {
  await browser.close();
  await vite.close();
}
