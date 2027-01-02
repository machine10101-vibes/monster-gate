/**
 * Any monster in the game's own light, as contact sheets: how it looks from a few sides and beside an orc, and each of its attacks a few moments at a time,
 * with the effects the game would draw. Only the floor and the camera are the studio's.
 *
 *   node agent-logs/gidra-raids/studio.mjs <type>[,<type>...] [out-dir]
 *
 * SHOTS=looks,moves,gait,end picks some (and `special`, a finale's signature attack). ONLY=attack,attack picks attacks. TIMES=-0.5,0,0.3 the moments (seconds from the blow). SIZE is the width of one
 * picture, WIDE how much more than usual the camera takes in, ANG how far round it stands for the moves (radians).
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TYPES = process.argv[2].split(',');
const OUT = process.argv[3] || '/tmp/gidra-studio';
mkdirSync(OUT, { recursive: true });
const E = process.env;
const HOW = { SIZE: +(E.SIZE || 380), WIDE: +(E.WIDE || 1), ANG: +(E.ANG || 0.85), ONLY: E.ONLY ? E.ONLY.split(',') : null, TIMES: E.TIMES ? E.TIMES.split(',').map(Number) : null };
const SHOTS = (E.SHOTS || 'looks,moves,gait,end').split(',');
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = +(E.PORT || 4900 + Math.floor(Math.random() * 900));
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `${E.TMPDIR || '/tmp'}/mg-gidra-${port}`, server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 600)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) console.error('console:', m.text().slice(0, 600)); else if (m.text().startsWith('#')) console.log(m.text()); });
  await page.route((u) => /supabase\.co$|kleverscan|onrender/.test(u.hostname), (r) => r.fulfill({ status: 503, body: '' }));
  await page.goto(`http://127.0.0.1:${port}/src/data/varkarn.js`);
  await page.evaluate(async ({ SIZE, WIDE, ANG, ONLY, TIMES }) => {
    const three = (await (await fetch('/src/entities/monsters.js')).text()).match(/from "([^"]*three\.js[^"]*)"/)[1];
    const THREE = await import(three);
    const { Monster } = await import('/src/entities/monsters.js');
    const { GRAND_KITS, GRAND_MOBS } = await import('/src/data/grandBosses.js');
    const { BOSS_SPECIALS } = await import('/src/data/bossSpecials.js');
    const { FX } = await import('/src/engine/fx.js');
    const { VFX } = await import('/src/engine/vfx.js');
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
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
    c.fillStyle = '#7d7a72';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#74716a';
    c.fillRect(0, 0, 64, 64);
    c.fillRect(64, 64, 64, 64);
    const tex = new THREE.CanvasTexture(tile);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(100, 100);
    tex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ map: tex }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
    const none = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
    let clock = 1e9;
    Date.now = () => clock;
    const game = {
      scene, camera: cam, monsters: [], audio: none(), hud: none(), time: 0, quality: 'high',
      shake() {}, punch() {}, slowmo() {}, onMonsterKilled() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
      world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
      player: { pos: { x: 0, y: 0, z: 30 }, dead: false },
    };
    game.fx = none();
    game.vfx = none();
    try { game.fx = new FX(scene, 'high'); game.vfx = new VFX(game); } catch (e) { console.log(`# effects are not drawn: ${e.message}`); }
    const DT = 1 / 60;
    let ids = 0;
    const spawn = (type) => {
      const m = new Monster(game, type, 0, 0);
      Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, t: 0, serverAuthoritative: true, serverId: `studio${ids++}`, stateN: 1 });
      m.obj.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
      return m;
    };
    const step = (m, { speed = 0, spin = 0 } = {}) => {
      clock += DT * 1000;
      game.time += DT;
      m.yaw += spin * DT;
      m.x += Math.sin(m.yaw) * speed * DT;
      m.z += Math.cos(m.yaw) * speed * DT;
      game.player.pos = { x: m.x + Math.sin(m.yaw) * 9, y: 0, z: m.z + Math.cos(m.yaw) * 9 };
      if (m.dead) m.deadAnim(DT); else { m.t += DT; m.animate(DT, 9); }
      game.fx.update?.(DT, game.time, cam.position, 400, 0, 0);
      game.vfx.update?.(DT, cam);
    };
    const run = (m, secs, how) => { for (let i = 0; i < Math.round(secs * 60); i++) step(m, how); };
    /** How big it is as it stands: the camera takes its measure from that. */
    const measure = (m) => { const b = new THREE.Box3().setFromObject(m.obj, true); return { h: b.max.y, r: Math.max(b.max.y / 2, Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2) }; };
    const paint = (ctx, x, y, w, h, at, reach, ang, rise) => {
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      const d = (reach * WIDE) / Math.tan((cam.fov * Math.PI) / 360);
      cam.position.set(at[0] + Math.sin(ang) * d * Math.cos(rise), at[1] + d * Math.sin(rise), at[2] + Math.cos(ang) * d * Math.cos(rise));
      cam.lookAt(...at);
      cam.updateMatrixWorld();
      sun.position.set(at[0] + 14, at[1] + 26, at[2] + 16);
      sun.target.position.set(...at);
      rim.position.set(at[0] - 18, at[1] + 10, at[2] - 20);
      rim.target.position.set(...at);
      Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 0.1, far: 80 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = 0.03;
      renderer.render(scene, cam);
      ctx.drawImage(renderer.domElement, x, y);
    };
    const sheet = (cols, rows, w, h) => { const o = document.createElement('canvas'); o.width = cols * w; o.height = rows * h; const ctx = o.getContext('2d'); ctx.font = '13px sans-serif'; return [o, ctx]; };
    const label = (ctx, text, x, y) => { ctx.fillStyle = '#000a'; ctx.fillRect(x, y, ctx.measureText(text).width + 8, 18); ctx.fillStyle = '#fff'; ctx.fillText(text, x + 4, y + 13); };
    const clear = (...list) => { for (const m of list) if (m) { scene.remove(m.obj); m.stage?.drop?.(); } };
    window.looks = (type) => {
      const [w, h] = [Math.round(SIZE * 1.6), Math.round(SIZE * 1.5)];
      const [o, ctx] = sheet(3, 2, w, h);
      const m = spawn(type);
      m.applyServerAnimState('idle');
      run(m, 1);
      let tris = 0;
      let calls = 0;
      m.obj.traverse((q) => { if (q.isMesh && q.visible) { tris += (q.geometry.index?.count ?? q.geometry.attributes.position.count) / 3; calls++; } });
      const { h: H, r } = measure(m);
      console.log(`# ${type}: ${Math.round(tris)} triangles in ${calls} pieces, ${H.toFixed(2)} m tall, ${(r * 2).toFixed(2)} m across`);
      const head = m.model.parts.head.getWorldPosition(new THREE.Vector3());
      const mid = [0, H * 0.48, 0];
      const V = [['three quarter', mid, r * 1.05, 0.65, 0.14], ['front', mid, r * 1.05, 0, 0.08], ['side', mid, r * 1.05, Math.PI / 2, 0.08], ['back', mid, r * 1.05, Math.PI * 0.8, 0.28], ['face', [head.x, head.y, head.z], H * 0.26, 0.5, 0.06]];
      V.forEach(([name, ...how], i) => { paint(ctx, (i % 3) * w, Math.floor(i / 3) * h, w, h, ...how); label(ctx, name, (i % 3) * w, Math.floor(i / 3) * h); });
      const orc = spawn('orcwarrior');
      Object.assign(orc, { x: r + 1, z: 1, px: r + 1, pz: 1, yaw: 0, state: 'idle' });
      for (let i = 0; i < 40; i++) { orc.t += DT; orc.animate(DT, 9); }
      paint(ctx, 2 * w, h, w, h, [r * 0.5, H * 0.46, 0], r * 1.4, 0.35, 0.12);
      label(ctx, 'beside an orc warrior', 2 * w, h);
      clear(m, orc);
      return o.toDataURL('image/jpeg', 0.9);
    };
    window.moves = (type) => {
      const kit = GRAND_KITS[type]?.kit;
      const SK = kit ? kit.skills : Object.fromEntries((GRAND_MOBS[type].thrower ? ['cast'] : ['bite', 'pounce']).map((k) => [k, { wind: 0.62, strike: 0.3 }]));
      const names = ONLY || Object.keys(SK);
      const [w, h] = [SIZE, Math.round(SIZE * 0.9)];
      const n = TIMES ? TIMES.length : 8;
      const [o, ctx] = sheet(n, names.length, w, h);
      names.forEach((name, row) => {
        const m = spawn(type);
        m.applyServerAnimState('chase');
        run(m, 0.9);
        const { h: H, r } = measure(m);
        const k = SK[name];
        const at = TIMES || [-k.wind * 0.78, -k.wind * 0.45, -0.24, -0.1, 0.02, 0.14, 0.34, 0.7];
        let s = -k.wind;
        let i = 0;
        const shot = () => { while (i < n && s >= at[i] - 1e-6) { const u = m.obj.position; paint(ctx, i * w, row * h, w, h, [u.x, H * 0.5, u.z + r * 0.3], r * 1.3, ANG, 0.3); label(ctx, `${name} ${at[i].toFixed(2)}`, i * w, row * h); i++; } };
        const phases = kit ? [[`${name}wind`, k.wind], [name, k.strike], ['recover', 0.55], ['chase', 1]] : [['windup', k.wind], ['attack', k.strike], ['recover', 0.5], ['chase', 1]];
        if (!kit) for (m.stateN = 1; m.stateN < 30; m.stateN++) { const mm = spawn(type); mm.serverId = m.serverId; mm.stateN = m.stateN; mm.applyServerAnimState('windup'); const st = mm.state; clear(mm); if (st === `${name}wind` || (name === 'cast' && st === 'windP')) break; }
        if (!kit) m.stateN--;
        for (const [state, secs] of phases) {
          if (kit || state !== 'attack') m.stateN++;
          m.applyServerAnimState(state);
          const z0 = m.z;
          for (let t = 0; t < secs; t += DT) {
            step(m);
            if (state === name && k.lunge) m.z = z0 + k.lunge * Math.min(1, (t + DT) / (k.strike * 0.8));
            s += DT;
            shot();
          }
        }
        clear(m);
        for (let j = 0; j < 400; j++) { clock += DT * 1000; game.time += DT; game.fx.update?.(DT, game.time, cam.position, 400, 0, 0); game.vfx.update?.(DT, cam); }
      });
      return o.toDataURL('image/jpeg', 0.88);
    };
    /** Its signature attack, twenty-four moments of it. */
    window.special = (type) => {
      const sp = BOSS_SPECIALS[type];
      const [w, h] = [SIZE, Math.round(SIZE * 0.85)];
      const at = TIMES || [...[0.9, 0.6, 0.3, 0.08].map((k) => -sp.wind * k), ...Array.from({ length: 20 }, (_, i) => 0.03 + (i * (sp.strike + 0.5)) / 19)];
      const [o, ctx] = sheet(6, Math.ceil(at.length / 6), w, h);
      const m = spawn(type);
      m.applyServerAnimState('chase');
      run(m, 0.9);
      const { h: H, r } = measure(m);
      let s = -sp.wind;
      let i = 0;
      const aim = [0, 0, 0, 0, sp.range[1] * 0.55, 1];
      for (const [state, secs] of [[`${sp.name}wind`, sp.wind], [sp.name, sp.strike], ['recover', sp.rest]]) {
        m.stateN++;
        m.serverSp = aim;
        m.applyServerAnimState(state);
        for (let t = 0; t < secs; t += DT) {
          step(m);
          s += DT;
          while (i < at.length && s >= at[i] - 1e-6) { const [x, y] = [(i % 6) * w, Math.floor(i / 6) * h]; paint(ctx, x, y, w, h, [0, H * 0.3, sp.aimed ? aim[4] * 0.6 : 0], r * 2.1, ANG, 0.5); label(ctx, `${sp.name} ${at[i].toFixed(2)}`, x, y); i++; }
        }
      }
      clear(m);
      return o.toDataURL('image/jpeg', 0.88);
    };
    window.gait = (type) => {
      const rows = [['stroll', { speed: 1, state: 'idle' }], ['run', { speed: 3.2, state: 'chase' }], ['turn', { spin: 1.2, state: 'chase' }], ['left alone', { state: 'idle', every: 0.9 }]];
      const [w, h] = [SIZE, Math.round(SIZE * 0.85)];
      const [o, ctx] = sheet(8, rows.length, w, h);
      rows.forEach(([name, how], row) => {
        const m = spawn(type);
        m.applyServerAnimState(how.state);
        run(m, 1.4, how);
        const { h: H, r } = measure(m);
        for (let i = 0; i < 8; i++) {
          run(m, how.every || 0.13, how);
          paint(ctx, i * w, row * h, w, h, [m.x, H * 0.5, m.z], r * 1.25, name === 'left alone' ? 0.6 : Math.PI / 2, 0.1);
          label(ctx, `${name}${m.habit ? `: ${m.habit}` : ''}`, i * w, row * h);
        }
        clear(m);
      });
      return o.toDataURL('image/jpeg', 0.88);
    };
    window.end = (type) => {
      const [w, h] = [SIZE, Math.round(SIZE * 0.85)];
      const [o, ctx] = sheet(8, 1, w, h);
      const m = spawn(type);
      m.applyServerAnimState('chase');
      run(m, 0.9);
      const { h: H, r } = measure(m);
      Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: [1], keepBody: true });
      for (let i = 0; i < 8; i++) { run(m, i < 4 ? 0.25 : 0.7); paint(ctx, i * w, 0, w, h, [0, H * 0.4, 0], r * 1.4, ANG, 0.25); label(ctx, `${(m.deadT || 0).toFixed(2)} s`, i * w, 0); }
      clear(m);
      return o.toDataURL('image/jpeg', 0.88);
    };
  }, HOW);
  for (const type of TYPES) for (const shot of SHOTS) {
    const url = await page.evaluate(([s, t]) => window[s](t), [shot, type]);
    writeFileSync(`${OUT}/${type}-${shot}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  }
} finally {
  await browser.close();
  await vite.close();
}
