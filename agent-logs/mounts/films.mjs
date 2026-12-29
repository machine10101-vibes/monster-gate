/**
 * The mounts in the monsters' studio (agent-logs/monster-visuals/studio.mjs): the same light, the same flagstones, the same angles, as
 * stills and as moving pictures.
 *
 *   ONLY=horse,alpha SHOTS=hero,walk,gallop node agent-logs/mounts/films.mjs OUT_DIR
 *
 * Stills: hero side back front face orc card. Films, as numbered pictures: walk trot canter gallop (at that gait's pace), run (at the
 * mount's own), turn, stop, slope, steps, idle, and habit:NAME. ROOT another checkout, SIZE a picture's width, FPS, SECS, AFTER (seconds
 * before the first picture), WIDE how much more it takes in, ANG and RISE where the camera stands, PORT.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const env = process.env;
const ROOT = (env.ROOT || fileURLToPath(new URL('../..', import.meta.url))).replace(/\/?$/, '/');
const OUT = process.argv[2] || `${ROOT}agent-logs/mounts/shots`;
mkdirSync(OUT, { recursive: true });
const KINDS = (env.ONLY || 'horse').split(',');
const SHOTS = (env.SHOTS || 'hero,side').split(',');
const num = (n, d) => (env[n] == null ? d : +env[n]);
const opts = { SIZE: num('SIZE', 700), FPS: num('FPS', 14), SECS: num('SECS', 0), AFTER: num('AFTER', 1.5), WIDE: num('WIDE', 1), ANG: num('ANG', null), RISE: num('RISE', null) };
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = num('PORT', 7000 + Math.floor(Math.random() * 2900));
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `${env.TMPDIR || '/tmp'}/mg-films-${port}`, server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) console.error('console:', m.text().slice(0, 400)); });
  await page.route((u) => /supabase\.co$|kleverscan|onrender/.test(u.hostname), (r) => r.fulfill({ status: 503, body: '' }));
  await page.goto(`http://127.0.0.1:${port}/src/data/mounts.js`);
  await page.evaluate(async ({ SIZE, FPS, SECS, AFTER, WIDE, ANG, RISE }) => {
    const three = (await (await fetch('/src/world/horseModels.js')).text()).match(/from "([^"]*three\.js[^"]*)"/)[1];
    const THREE = await import(three);
    const H = await import('/src/world/horseModels.js');
    const { MOUNTS } = await import('/src/data/mounts.js');
    const { Monster } = await import('/src/entities/monsters.js');
    const moves = await import('/src/world/horseMoves.js').catch(() => null);
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x6f7f92);
    const sun = new THREE.DirectionalLight(0xfff0dc, 3.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const rim = new THREE.DirectionalLight(0xa8c4ff, 1.2);
    scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x6a5c50, 2.2), sun, sun.target, rim, rim.target);
    const tile = document.createElement('canvas');
    tile.width = tile.height = 128;
    const c = tile.getContext('2d');
    c.fillStyle = '#7d7a72'; c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#74716a'; c.fillRect(0, 0, 64, 64); c.fillRect(64, 64, 64, 64);
    c.strokeStyle = '#5e5c56'; c.strokeRect(0, 0, 64, 64); c.strokeRect(64, 64, 64, 64);
    const tex = new THREE.CanvasTexture(tile);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.repeat.set(200, 200);
    const mat = new THREE.MeshLambertMaterial({ map: tex });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    // Ground that is not level: a hill (a tilted floor) or a flight of terraces, 0.3 m each.
    const SLOPE = 0.32;
    const hill = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat);
    hill.rotation.x = -Math.PI / 2 - Math.atan(SLOPE);
    hill.receiveShadow = true;
    const stairs = new THREE.Group();
    const stepAt = (z) => Math.max(0, Math.min(8, Math.floor((z - 3) / 1.7) + 1)) * 0.3;
    for (let i = 0; i < 9; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 30), new THREE.MeshLambertMaterial({ color: i % 2 ? 0x7d7a72 : 0x6b6862 }));
      box.position.set(0, i * 0.3 - 0.15 + 0.3, 3 + i * 1.7 + 15);
      box.receiveShadow = true;
      if (i < 8) stairs.add(box);
    }
    const cam = new THREE.PerspectiveCamera(28, 1, 0.02, 400);
    const shoot = (w, h, [ax, ay, az], reach, ang, rise) => {
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      const R = reach * WIDE;
      const d = R / Math.tan((cam.fov * Math.PI) / 360);
      cam.position.set(ax + Math.sin(ang) * d * Math.cos(rise), Math.max(0.05, ay + d * Math.sin(rise)), az + Math.cos(ang) * d * Math.cos(rise));
      cam.lookAt(ax, ay, az);
      const L = R * 3;
      sun.position.set(ax + 14 * L, ay + 26 * L, az + 16 * L);
      sun.target.position.set(ax, ay, az);
      rim.position.set(ax - 18, ay + 10, az - 20);
      rim.target.position.set(ax, ay, az);
      Object.assign(sun.shadow.camera, { left: -L, right: L, top: L, bottom: -L, near: L, far: 60 * L });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = 0.006 * L;
      renderer.render(scene, cam);
    };
    const jpg = () => canvas.toDataURL('image/jpeg', 0.93);
    const spawn = (kind) => {
      const m = H.buildHorseModel(kind);
      m.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      scene.add(m.root);
      return m;
    };
    const tall = (m) => { const b = new THREE.Box3().setFromObject(m.root); return b; };
    /** [seconds, pace at a time, turning at a time, from where: round and up, how much it takes in, the ground]. */
    const FILM = {
      walk: [2.2, () => 1.6, null, 1.35, 0.08, 1.45], trot: [1.4, () => 3.9, null, 1.35, 0.08, 1.45], canter: [1.2, () => 7.5, null, 1.3, 0.08, 1.5], gallop: [1, () => 15, null, 1.3, 0.08, 1.55],
      run: [1.2, null, null, 1.1, 0.12, 1.55], turn: [2.4, () => 3.6, () => 1.3, 0.5, 0.4, 1.7], stop: [2.2, (s) => 7.5 * Math.max(0, Math.min(1, (1.1 - s) / 0.7)), null, 1.35, 0.1, 1.5],
      start: [2, (s) => 7.5 * Math.max(0, Math.min(1, (s - 0.5) / 0.9)), null, 1.35, 0.1, 1.5], spin: [2.2, () => 0, () => 1.8, 0.5, 0.4, 1.6],
      slope: [1.8, () => 2.4, null, 1.4, 0.06, 1.6, 'hill'], steps: [3, () => 2.6, null, 1.4, 0.08, 1.7, 'stairs'], idle: [6, () => 0, null, 0.8, 0.12, 1.45],
    };
    window.isFilm = (n) => !!FILM[n] || n.startsWith('habit:');
    window.reel = (kind, name) => {
      const habit = name.startsWith('habit:') ? name.slice(6) : null;
      const [length, pace, turn, ang, rise, reach, land] = habit ? [6.5, () => 0, null, 0.8, 0.1, 1.45] : FILM[name];
      const secs = SECS || length;
      const m = spawn(kind);
      const at = { x: 0, y: 0, z: 0, yaw: 0 };
      const ground = land === 'hill' ? (x, z) => z * SLOPE : land === 'stairs' ? (x, z) => stepAt(z) : () => 0;
      floor.visible = land !== 'hill';
      if (land === 'hill') scene.add(hill);
      if (land === 'stairs') scene.add(stairs);
      // World 1's clock at the start of the habit asked for.
      let who = 5;
      let t = 100;
      if (habit && moves) {
        for (; who < 4000 && moves.habitAt(t, who, m.manner?.habits).name !== habit; who++);
        t -= moves.habitAt(t, who, m.manner?.habits).s;
      }
      let speed = 0;
      const out = [];
      const run = (from, to) => {
        for (let s = from; s < to - 1e-6;) {
          const dt = Math.min(1 / 60, to - s);
          s += dt;
          t += dt;
          const v = pace ? pace(Math.max(0, s)) : MOUNTS[kind].speed;
          speed = v;
          const w = turn ? turn(s) : 0;
          at.yaw += w * dt;
          at.x += Math.sin(at.yaw) * v * dt;
          at.z += Math.cos(at.yaw) * v * dt;
          const g = ground(at.x, at.z);
          at.y += (g - at.y) * Math.min(1, dt * 14);
          H.animateHorse(m, t, dt, speed, { turn: w, at, ground, ...(name === 'idle' || habit ? { who } : {}) });
          m.root.position.set(at.x, at.y, at.z);
          m.root.rotation.y = at.yaw;
        }
      };
      if (habit) t -= AFTER;
      run(-AFTER, 0);
      for (let i = 0; i < Math.round(secs * FPS); i++) {
        run(i / FPS, (i + 1) / FPS);
        m.root.updateMatrixWorld(true);
        H.layReins(m, null);
        shoot(SIZE, Math.round(SIZE * 0.8), [at.x, at.y + 1.12 * m.scale, at.z], reach * m.scale, ANG ?? ang, RISE ?? rise);
        out.push(jpg());
      }
      scene.remove(m.root, hill, stairs);
      floor.visible = true;
      return out;
    };
    const STILL = { hero: [0.72, 0.16], side: [Math.PI / 2, 0.06], back: [Math.PI * 0.82, 0.28], front: [0, 0.05], face: [0.62, 0.1], orc: [0.6, 0.12] };
    window.still = async (kind, name) => {
      if (name === 'card') {
        const { renderThumbNow } = await import('/src/ui/catalog.js');
        const got = await renderThumbNow({ kind: 'mount', id: kind }, 720);
        const img = new Image();
        img.src = typeof got === 'string' ? got : got.toDataURL('image/png');
        await img.decode();
        const cv = Object.assign(document.createElement('canvas'), { width: 360, height: 360 });
        const g = cv.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, 360, 360);
        return cv.toDataURL('image/webp', 0.9);
      }
      const m = spawn(kind);
      H.animateHorse(m, 2.2, 0, 0, { still: true });
      H.layReins(m, null);
      m.root.updateMatrixWorld(true);
      const b = tall(m);
      const mid = b.getCenter(new THREE.Vector3());
      const size = b.getSize(new THREE.Vector3());
      let reach = Math.max(size.y * 0.62, Math.hypot(size.x, size.z) * 0.5) * 1.12;
      let at = mid.toArray();
      let mate = null;
      if (name === 'face') {
        const hb = new THREE.Box3().setFromObject(m.parts.head);
        at = hb.getCenter(new THREE.Vector3()).toArray();
        reach = hb.getSize(new THREE.Vector3()).length() * 0.5;
      }
      if (name === 'orc') {
        const quiet = new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
        const game = { scene, monsters: [], fx: quiet, vfx: quiet, audio: quiet, hud: quiet, time: 0, shake() {}, punch() {}, slowmo() {}, screenOf: () => [0, 0, false], world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true, landAt: () => null }, player: { pos: { x: 0, y: 0, z: 30 }, dead: false } };
        mate = new Monster(game, 'orcwarrior', -1.3, 0.3);
        Object.assign(mate, { spawnT: 0, yaw: 0.25, vyaw: 0.25, prevYaw: 0.25, phase: 0, serverAuthoritative: true, x: -1.5, z: 0.3, px: -1.5, pz: 0.3, state: 'idle' });
        for (let i = 0; i < 30; i++) { mate.t += 1 / 60; mate.animate(1 / 60, 30); }
        at = [-0.7, 1.1, 0];
        reach *= 1.15;
      }
      const [ang, rise] = STILL[name];
      shoot(SIZE, Math.round(SIZE * 0.9), at, reach, ANG ?? ang, RISE ?? rise);
      const url = jpg();
      scene.remove(m.root);
      if (mate) scene.remove(mate.obj);
      return url;
    };
  }, opts);
  const save = (path, url) => writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));
  for (const kind of KINDS) for (const name of SHOTS) {
    const file = `${OUT}/${kind}-${name.replace(':', '-')}`;
    if (!(await page.evaluate((n) => window.isFilm(n), name))) save(`${file}.${name === 'card' ? 'webp' : 'jpg'}`, await page.evaluate(([k, n]) => window.still(k, n), [kind, name]));
    else {
      mkdirSync(file, { recursive: true });
      (await page.evaluate(([k, n]) => window.reel(k, n), [kind, name])).forEach((url, i) => save(`${file}/${String(i).padStart(3, '0')}.jpg`, url));
    }
  }
} finally {
  await browser.close();
  await vite.close();
}
