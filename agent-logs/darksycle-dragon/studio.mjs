/**
 * The Darksycle Dragon (or, with TYPE=volcanum or giantbudgedragon, one of the others) in a studio: stills from a few sides, and moving pictures of each thing it does. The game's own
 * monster runs its own animation; only the ground, the light and the camera are the studio's.
 *
 *   node agent-logs/darksycle-dragon/studio.mjs [out-dir]
 *
 * SHOTS=hero,side,back,face,orc,walk,chase,turn,idle,flight,bite,lash,slam,breath,roar,special,sweep,gust,quake,hurt,death picks some of them. ROOT shoots
 * another checkout, SIZE is a picture's width, FPS the frames a second of the moving ones (each lands in a folder of its
 * own as numbered pictures; ffmpeg makes them a film), WIDE how much more than usual the camera takes in.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = (process.env.ROOT || fileURLToPath(new URL('../..', import.meta.url))).replace(/\/?$/, '/');
const OUT = process.argv[2] || `${ROOT}agent-logs/darksycle-dragon/shots`;
mkdirSync(OUT, { recursive: true });
const SHOTS = (process.env.SHOTS || 'hero,side,back,face,orc').split(',');
const SIZE = +(process.env.SIZE || 900);
const FPS = +(process.env.FPS || 20);
const TYPE = process.env.TYPE || 'darksycledragon';
const WIDE = +(process.env.WIDE || 1);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = +(process.env.PORT || 4900 + Math.floor(Math.random() * 90));
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-dusk-${port}`, server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) console.error('console:', m.text().slice(0, 400)); else if (m.text().startsWith('#')) console.log(m.text()); });
  await page.route((u) => /supabase\.co$|kleverscan|onrender/.test(u.hostname), (r) => r.fulfill({ status: 503, body: '' }));
  await page.goto(`http://127.0.0.1:${port}/src/data/varkarn.js`);
  await page.evaluate(async ([SIZE, FPS, TYPE, WIDE]) => {
    const three = (await (await fetch('/src/entities/monsters.js')).text()).match(/from "([^"]*three\.js[^"]*)"/)[1];
    const THREE = await import(three);
    const { Monster } = await import('/src/entities/monsters.js');
    const { noteBlow, strokeOf } = await import('/src/entities/blow.js');
    const { GIANT_BUDGE_SKILLS } = await import('/src/data/giantBudge.js');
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
    // Flagstones a metre across, so that a foot that slides can be seen to.
    const tile = document.createElement('canvas');
    tile.width = tile.height = 128;
    const c = tile.getContext('2d');
    c.fillStyle = '#7d7a72';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#74716a';
    c.fillRect(0, 0, 64, 64);
    c.fillRect(64, 64, 64, 64);
    c.strokeStyle = '#5e5c56';
    c.strokeRect(0, 0, 64, 64);
    c.strokeRect(64, 64, 64, 64);
    const tex = new THREE.CanvasTexture(tile);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(100, 100);
    tex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ map: tex }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 400);
    const none = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
    const game = {
      scene, monsters: [], fx: none(), vfx: none(), audio: none(), hud: none(), time: 0,
      shake() {}, punch() {}, slowmo() {}, onMonsterKilled() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
      world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
      player: { pos: { x: 0, y: 0, z: 30 }, dead: false },
    };
    const spawn = (type = TYPE) => {
      const m = new Monster(game, type, 0, 0);
      Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'studio' });
      m.obj.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
      return m;
    };
    /** `at` is what it looks at, `reach` how much it takes in, `ang` round and `rise` up. */
    const shoot = (w, h, [ax, ay, az], reach, ang, rise) => {
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      const d = (reach * WIDE) / Math.tan((cam.fov * Math.PI) / 360);
      cam.position.set(ax + Math.sin(ang) * d * Math.cos(rise), ay + d * Math.sin(rise), az + Math.cos(ang) * d * Math.cos(rise));
      cam.lookAt(ax, ay, az);
      sun.position.set(ax + 14, ay + 26, az + 16);
      sun.target.position.set(ax, ay, az);
      rim.position.set(ax - 18, ay + 10, az - 20);
      rim.target.position.set(ax, ay, az);
      Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 0.1, far: 80 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = 0.03;
      renderer.render(scene, cam);
      return canvas.toDataURL('image/jpeg', 0.93);
    };
    const tick = (m, dt) => { m.t += dt; m.animate(dt, 30); };
    const STILL = {
      hero: [[0, 3.1, 0], 4.9, 0.72, 0.16], side: [[0, 2.9, -1.2], 5, Math.PI / 2, 0.08], back: [[0, 2.9, -1], 5.6, Math.PI * 0.82, 0.3], front: [[0, 3, 0], 4.6, 0, 0.06],
      face: [[0, 5.7, 3.6], 2.5, 0.75, 0.1], top: [[0, 2, -2], 7.5, 0.6, 1.1], orc: [[0.4, 2.6, 1], 4.6, 0.6, 0.12],
    };
    window.still = (name) => {
      const m = spawn();
      m.state = 'idle';
      for (let i = 0; i < 90; i++) tick(m, 1 / 60);
      let mate = null;
      if (name === 'orc') {
        mate = spawn('orcwarrior');
        Object.assign(mate, { x: 2.6, z: 5, px: 2.6, pz: 5, yaw: 0.5, vyaw: 0.5, prevYaw: 0.5, state: 'idle' });
        for (let i = 0; i < 30; i++) tick(mate, 1 / 60);
      }
      if (name === 'hero') {
        let tris = 0;
        let calls = 0;
        m.obj.traverse((o) => { if (o.isMesh) { tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; calls++; } });
        const box = new THREE.Box3().setFromObject(m.obj, true);
        console.log(`# ${tris} triangles in ${calls} pieces, from ${box.min.toArray().map((v) => v.toFixed(2))} to ${box.max.toArray().map((v) => v.toFixed(2))}`);
      }
      const url = shoot(SIZE, Math.round(SIZE * 0.86), ...STILL[name]);
      for (const x of [m, mate]) x && scene.remove(x.obj);
      return url;
    };
    const walk = (speed, turn = 0, state = 'chase') => (m, s, dt) => {
      m.state = state;
      const k = Math.min(1, s / 0.5);
      m.yaw += turn * k * dt;
      m.x += Math.sin(m.yaw) * speed * k * dt;
      m.z += Math.cos(m.yaw) * speed * k * dt;
      game.player.pos = { x: m.x + Math.sin(m.yaw) * 9, y: 0, z: m.z + Math.cos(m.yaw) * 9 };
    };
    const ease = (t) => t * t * (3 - 2 * t);
    const blow = (kind) => (m, s) => {
      if (s < 0.05) {
        for (m.stateN = 1; strokeOf({ ...m, type: m.type, blow: { n: m.stateN } }, 3) !== kind; m.stateN++);
        m.state = 'chase';
      }
      const st = s < 0.5 ? 'chase' : s < 1.05 ? 'windup' : s < 1.4 ? 'attack' : s < 1.95 ? 'recover' : 'chase';
      const was = m.state;
      m.state = st === 'attack' ? 'windup' : st;
      if (m.told !== st) { m.told = st; if (st === 'attack') m.stateN++; noteBlow(m, st, 0); if (was !== m.state) m.t = 0; }
    };
    /** One of the Giant Budge Dragon's own attacks, as World 1 says it. */
    const own = (skill) => (m, s) => {
      const { wind, strike } = GIANT_BUDGE_SKILLS[skill];
      const st = s < 0.5 ? 'chase' : s < 0.5 + wind ? `${skill}wind` : s < 0.5 + wind + strike ? skill : s < 1.1 + wind + strike ? 'recover' : 'chase';
      if (m.told !== st) { m.told = st; m.applyServerAnimState(st); }
    };
    const fly = (m, s, dt) => {
      const was = m.state;
      m.state = s < 0.7 ? 'chase' : s < 1.6 ? 'ascend' : s < 4.4 ? 'air' : s < 5 ? 'descend' : 'recover';
      if (was !== m.state) m.t = 0;
      if (m.state === 'ascend') m.hover = 1 + 4.2 * ease(Math.min(1, m.t / 0.9));
      if (m.state === 'air') { m.hover = 5.2; m.yaw += 0.5 * dt; m.x += Math.sin(m.yaw + 1) * 3 * dt; m.z += Math.cos(m.yaw + 1) * 3 * dt; }
      if (m.state === 'descend') { const u = Math.min(1, m.t / 0.6); m.hover = 5.2 - 4.2 * u * u; m.x += Math.sin(m.yaw) * 7 * dt; m.z += Math.cos(m.yaw) * 7 * dt; }
      if (m.state === 'recover') m.hover = 1;
    };
    // [seconds, what it does each frame, camera]. The camera goes with it.
    const FILM = {
      idle: [6, (m) => { m.state = 'idle'; }, [[0, 2.9, -1], 5, 0.95, 0.12]],
      stroll: [4, walk(0.9, 0, 'idle'), [[0, 2.7, -1.2], 4.9, Math.PI / 2, 0.08]],
      walk: [4, walk(2.7), [[0, 2.7, -1.2], 4.9, Math.PI / 2, 0.08]],
      chase: [4, walk(3.4), [[0, 2.8, -0.6], 5, 0.85, 0.2]],
      turn: [5, walk(1.6, 0.9), [[0, 2.6, 0], 5.8, 0.5, 0.45]],
      strafe: [4, (m, s, dt) => { m.state = 'chase'; m.x += 2 * dt * Math.min(1, s / 0.5); }, [[0, 2.8, 0], 5.2, 0.4, 0.25]],
      flight: [5.8, fly, [[0, 4.6, 0], 8, 0.9, 0.08]],
      bite: [2.6, blow(0), [[0, 2.9, 0.6], 5.2, 1.2, 0.12]],
      lash: [2.6, blow(1), [[0, 2.7, 0], 6.8, 0.9, 0.4]],
      slam: [2.6, blow(2), [[0, 3.2, 0], 5.8, 0.9, 0.14]],
      // His signature attack, as World 1 says it: wound up, struck, over.
      special: [4, (m, s) => {
        const its = { volcanum: 'lavaspouts', giantbudgedragon: 'bellyflop' }[TYPE] || 'crystalcage';
        const st = s < 0.4 ? 'chase' : s < (its === 'bellyflop' ? 1.5 : 1.6) ? `${its}wind` : s < 3.2 ? its : 'recover';
        m.serverSp = [0, 0, 0, 0, 7, 1];
        if (m.told !== st) { m.told = st; m.applyServerAnimState(st); }
      }, [[0, 3, 0], 5.8, 0.9, 0.14]],
      // The Giant Budge Dragon's own: her tail swept right round, the wind of her wings, and all of her weight.
      sweep: [2.6, own('sweep'), [[0, 2.7, 0], 6.2, 0.9, 0.36]],
      gust: [2.8, own('gust'), [[0, 3.2, 0], 5.8, 0.9, 0.14]],
      quake: [3, own('slam'), [[0, 3.2, 0], 5.8, 0.9, 0.14]],
      // Volcanum's own: the fire he pours out when no World 1 drives him, and what he does when he first sees a hunter.
      breath: [3.6, (m, s) => {
        const was = m.state;
        m.serverAuthoritative = false;
        m.atk = 'breath';
        m.state = s < 0.6 ? 'chase' : s < 1.45 ? 'windup' : s < 2.65 ? 'breath' : 'recover';
        if (was !== m.state) m.t = 0;
      }, [[0, 3, 1], 5.8, 0.9, 0.14]],
      roar: [3.2, (m, s) => { m.state = s < 1.2 ? 'idle' : 'chase'; if (m.drake) m.drake.calm = s < 1.2 ? 9 : m.drake.calm; }, [[0, 3.4, 0], 5.8, 0.8, 0.1]],
      hurt: [1.6, (m, s) => { m.state = 'chase'; if (s > 0.4 && !m.stung) { m.stung = true; Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } }); } m.hitT = Math.max(0, m.hitT - 1 / 60); }, [[0, 2.9, -0.6], 5, 0.9, 0.15]],
      death: [2.6, (m, s) => { if (s < 0.4) m.state = 'chase'; else if (!m.dead) Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [1], keepBody: true }); }, [[0, 2.5, 0], 6, 0.9, 0.25]],
    };
    const films = new Map();
    window.filmLength = (name) => Math.round(FILM[name][0] * FPS);
    window.frame = (name, i) => {
      let f = films.get(name);
      if (!f) {
        const m = spawn();
        m.state = 'idle';
        for (let k = 0; k < 30; k++) tick(m, 1 / 60);
        m.t = 0;
        films.set(name, (f = { m, s: 0 }));
      }
      const [, act, [at, reach, ang, rise]] = FILM[name];
      const { m } = f;
      const until = (i + 1) / FPS;
      while (f.s < until - 1e-6) {
        const dt = Math.min(1 / 60, until - f.s);
        f.s += dt;
        act(m, f.s, dt);
        if (m.dead) m.deadAnim(dt); else tick(m, dt);
      }
      const url = shoot(SIZE, Math.round(SIZE * 0.75), [m.x + at[0], at[1], m.z + at[2]], reach, ang, rise);
      if (i === window.filmLength(name) - 1) { scene.remove(m.obj); films.delete(name); }
      return url;
    };
    window.isFilm = (name) => !!FILM[name];
  }, [SIZE, FPS, TYPE, WIDE]);
  const save = (path, url) => writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));
  for (const name of SHOTS) {
    if (!(await page.evaluate((n) => window.isFilm(n), name))) {
      save(`${OUT}/${name}.jpg`, await page.evaluate((n) => window.still(n), name));
      continue;
    }
    mkdirSync(`${OUT}/${name}`, { recursive: true });
    const n = await page.evaluate((k) => window.filmLength(k), name);
    for (let i = 0; i < n; i++) save(`${OUT}/${name}/${String(i).padStart(3, '0')}.jpg`, await page.evaluate(([k, q]) => window.frame(k, q), [name, i]));
    console.log(name, n, 'frames');
  }
} finally {
  await browser.close();
  await vite.close();
}
