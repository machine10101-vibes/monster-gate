/**
 * Any monster in a studio: stills, and moving pictures of each thing it does, as contact sheets (or, with FRAMES=1, as
 * numbered pictures for ffmpeg). The game's own Monster runs its own animation, told what World 1 would tell it; only
 * the ground, the light and the camera are the studio's. The camera measures the monster and frames it.
 *
 *   TYPES=chicken,boar SHOTS=hero,walk,blow0 node agent-logs/monster-visuals/studio.mjs OUT_DIR
 *
 * Stills: hero side back front face top orc codex portrait card (the checklist's picture, 360 px on a clear ground).
 * Films: idle stroll walk run turn blow0 blow1 blow2 blow3 hurt death, special (a boss's own attack), one of the attacks World 1 gives a boss as `skill:NAME`
 * (sobekar: skill:snap), or any World 1 state as `state:NAME` (chicken:
 * state:peck, state:flee). `probe` prints how far any part goes under the floor and how far a standing foot slides.
 * SIZE a still's width, CELL a film frame's, COLS and N the sheet's columns and frames, WIDE how much more than usual the
 * camera takes in, ANG and RISE the camera's place, STATE what a still finds it doing (idle), ROOT another checkout. SECS is how long a film lasts and AFTER how
 * long it has been at it when the film begins (for habits that come round only now and then). WATER=0.6 floods the floor to that height
 * and puts the stone three metres down, for what swims; an orc then stands on a block. HP=0.4 has it hurt that far, for a boss that rages, and DROP=0.4 brings it down to that a second into the film. LOOT=0 leaves nothing on the dead, so that what they do when nobody has to search them can be seen. ID=crab_2 is its name on World 1,
 * for one whose looks go by its name.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const env = process.env;
const ROOT = (env.ROOT || fileURLToPath(new URL('../..', import.meta.url))).replace(/\/?$/, '/');
const OUT = process.argv[2] || `${ROOT}agent-logs/monster-visuals/shots`;
const TYPES = (env.TYPES || 'chicken').split(',');
const SHOTS = (env.SHOTS || 'hero,side,back,orc').split(',');
const opts = { SIZE: +(env.SIZE || 700), CELL: +(env.CELL || 300), COLS: +(env.COLS || 6), N: +(env.N || 12), WIDE: +(env.WIDE || 1), FRAMES: +(env.FRAMES || 0), FPS: +(env.FPS || 14), SECS: +(env.SECS || 0), AFTER: +(env.AFTER || 0), LOOT: env.LOOT !== '0', STATE: env.STATE || 'idle', WATER: env.WATER ? +env.WATER : null, ANG: env.ANG ? +env.ANG : null, RISE: env.RISE ? +env.RISE : null, HP: env.HP ? +env.HP : 1, DROP: +(env.DROP || 0), ID: env.ID || 'studio'};
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
// (From 7000 up: Chromium refuses a few below that, 5060, 6000, 6566 and 6665 to 6697 among them.)
const port = +(env.PORT || 7000 + Math.floor(Math.random() * 2900));
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `${env.TMPDIR || '/tmp'}/mg-studio-${port}`, server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) console.error('console:', m.text().slice(0, 400)); else if (m.text().startsWith('#')) console.log(m.text()); });
  await page.route((u) => /supabase\.co$|kleverscan|onrender/.test(u.hostname), (r) => r.fulfill({ status: 503, body: '' }));
  await page.goto(`http://127.0.0.1:${port}/src/data/varkarn.js`);
  await page.evaluate(async ({ SIZE, CELL, COLS, N, WIDE, FPS, SECS, AFTER, STATE, ANG, RISE, WATER, HP, DROP, ID, LOOT }) => {
    const three = (await (await fetch('/src/entities/monsters.js')).text()).match(/from "([^"]*three\.js[^"]*)"/)[1];
    const THREE = await import(three);
    const { Monster } = await import('/src/entities/monsters.js');
    const { blowIn, strokeOf } = await import('/src/entities/blow.js');
    const { strokesOf } = await import('/src/entities/serverAnim.js');
    const { BOSS_SPECIALS } = await import('/src/data/bossSpecials.js');
    const { FAMILY_BY_TYPE } = await import('/src/entities/mobFamilies.js').catch(() => ({}));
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
    // Flagstones, so that a foot that slides can be seen to.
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
    tex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ map: tex }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    if (WATER != null) {
      floor.position.y = WATER - 3;
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshPhongMaterial({ color: 0x1d6480, specular: 0x9fd8e8, shininess: 60, transparent: true, opacity: 0.72 }));
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = WATER;
      sea.receiveShadow = true;
      scene.add(sea);
    }
    const cam = new THREE.PerspectiveCamera(28, 1, 0.02, 400);
    const none = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
    // No effects are drawn here: whatever one put in the scene is taken straight out again.
    const quiet = none();
    const vfx = new Proxy({}, { get: (_, k) => (k === 'add' ? (e) => void e?.dispose?.() : quiet[k]) });
    // (A brain that keeps its own marks hangs them in `fx.scene`: a group nobody draws.)
    const wings = new THREE.Group();
    const fx = new Proxy({}, { get: (_, k) => (k === 'scene' ? wings : quiet[k]) });
    const game = {
      scene, monsters: [], fx, vfx, audio: none(), hud: none(), time: 0,
      shake() {}, punch() {}, slowmo() {}, onMonsterKilled() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
      world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true, landAt: () => null },
      player: { pos: { x: 0, y: 0, z: 30 }, dead: false },
    };
    const spawn = (type) => {
      const m = new Monster(game, type, 0, 0);
      Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: ID, stateN: 1, hp: m.maxHp * HP });
      m.obj.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
      return m;
    };
    const tick = (m, dt, dist = 30) => { m.t += dt; m.animate(dt, dist); };
    const _v = new THREE.Vector3();
    /** The box of what can be seen: every corner of every visible piece where it is drawn. */
    const boxOf = (o) => {
      const box = new THREE.Box3();
      o.updateMatrixWorld(true);
      o.traverseVisible((p) => {
        if (!p.isMesh || !p.geometry?.attributes.position) return;
        const a = p.geometry.attributes.position;
        for (let i = 0; i < a.count; i += 3) box.expandByPoint(_v.fromBufferAttribute(a, i).applyMatrix4(p.matrixWorld));
      });
      return box;
    };
    const frames = new Map();
    /** How big it stands: its middle and how far it reaches from there. */
    const measure = (type) => {
      if (!frames.has(type)) {
        const m = spawn(type);
        m.applyServerAnimState(STATE);
        for (let i = 0; i < 90; i++) tick(m, 1 / 60);
        const box = boxOf(m.obj);
        const size = box.getSize(new THREE.Vector3());
        const mid = box.getCenter(new THREE.Vector3());
        let tris = 0;
        let calls = 0;
        m.obj.traverse((o) => { if (o.isMesh) { tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; calls++; } });
        console.log(`# ${type}: ${tris} triangles in ${calls} pieces, ${size.toArray().map((v) => v.toFixed(2))} m`);
        scene.remove(m.obj);
        frames.set(type, { mid: mid.toArray(), size: size.toArray(), reach: Math.max(size.y * 0.62, Math.hypot(size.x, size.z) * 0.5) });
      }
      return frames.get(type);
    };
    /** `at` is what it looks at, `reach` how much it takes in, `ang` round and `rise` up. */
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
      const k = Math.max(0.25, Math.min(2, 2 ** Math.round(Math.log2(R / 1.6))));
      tex.repeat.set(100 / k, 100 / k);
      renderer.render(scene, cam);
    };
    const jpg = () => canvas.toDataURL('image/jpeg', 0.93);
    const STILL = { hero: [0.72, 0.16], side: [Math.PI / 2, 0.06], back: [Math.PI * 0.82, 0.28], front: [0, 0.05], face: [0.62, 0.1], top: [0.6, 1.1], orc: [0.6, 0.12] };
    window.still = async (type, name) => {
      if (['codex', 'portrait', 'card'].includes(name)) {
        const { renderThumbNow } = await import('/src/ui/catalog.js');
        const px = name === 'card' ? 360 : SIZE;
        const got = await renderThumbNow({ kind: name === 'portrait' ? 'monsterPortrait' : 'monster', id: type }, name === 'card' ? 720 : px);
        const img = new Image();
        img.src = typeof got === 'string' ? got : got.toDataURL('image/png');
        await img.decode();
        const cv = Object.assign(document.createElement('canvas'), { width: px, height: px });
        const g = cv.getContext('2d');
        if (name !== 'card') { g.fillStyle = '#2b2f3a'; g.fillRect(0, 0, px, px); }
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, 0, 0, px, px);
        return name === 'card' ? cv.toDataURL('image/webp', 0.9) : cv.toDataURL('image/jpeg', 0.93);
      }
      const { mid, size, reach } = measure(type);
      const m = spawn(type);
      m.applyServerAnimState(STATE);
      for (let i = 0; i < 90; i++) tick(m, 1 / 60);
      let mate = null;
      let at = [mid[0], mid[1], mid[2]];
      let r = reach * 1.12;
      if (name === 'orc') {
        mate = spawn('orcwarrior');
        const off = 0.9 + size[0] / 2;
        // (Beside a very long one it stands up by the head, or it would be behind the body.)
        const by = size[2] > 12 ? size[2] * 0.4 : -0.3;
        Object.assign(mate, { x: -off, z: by, px: -off, pz: by, yaw: 0.25, vyaw: 0.25, prevYaw: 0.25, state: 'idle', ...(WATER != null && { y: WATER + 1 }) });
        if (WATER != null) {
          const block = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 1, 24), new THREE.MeshLambertMaterial({ color: 0x6f6d68 }));
          block.position.set(-off, WATER + 0.5, by);
          block.receiveShadow = true;
          scene.add(block);
          mate.block = block;
        }
        for (let i = 0; i < 30; i++) tick(mate, 1 / 60);
        r = Math.max(1.35, reach * 1.25);
        at = [-off / 2, Math.max(1, mid[1]), 0];
      }
      if (name === 'face') {
        const h = m.model.parts.head || m.model.parts.body;
        m.obj.updateWorldMatrix(true, true);
        const b = boxOf(h);
        at = b.getCenter(new THREE.Vector3()).toArray();
        r = b.getSize(new THREE.Vector3()).length() * 0.5;
      }
      const [ang, rise] = STILL[name];
      shoot(SIZE, Math.round(SIZE * 0.9), at, r, ANG ?? ang, RISE ?? rise);
      const url = jpg();
      for (const x of [m, mate]) x && scene.remove(x.obj);
      if (mate?.block) scene.remove(mate.block);
      return url;
    };
    const go = (state, speed, turn = 0) => (m, s, dt) => {
      if (m.told !== state) { m.told = state; m.applyServerAnimState(state); }
      const k = Math.min(1, s / 0.4);
      m.yaw += turn * k * dt;
      m.x += Math.sin(m.yaw) * speed * k * dt;
      m.z += Math.cos(m.yaw) * speed * k * dt;
      game.player.pos = { x: m.x + Math.sin(m.yaw) * 9, y: 0, z: m.z + Math.cos(m.yaw) * 9 };
    };
    const tell = (m, st) => { if (m.told === st) return; m.told = st; m.stateN++; m.applyServerAnimState(st); };
    const blow = (kind) => (m, s) => {
      if (!m.picked) {
        m.picked = true;
        // The count World 1 begins the windup with decides which stroke this one is.
        for (m.stateN = 1; m.stateN < 400 && strokeOf({ ...m, type: m.type, serverId: m.serverId, blow: { n: m.stateN } }, strokesOf(m.type)) !== kind; m.stateN++);
        // Told that it hunts, and then that it winds up: two more on the count.
        m.stateN -= 2;
      }
      game.player.pos = { x: 0, y: 0, z: 1.8 };
      tell(m, s < 0.3 ? 'chase' : s < 0.85 ? 'windup' : s < 1.2 ? 'attack' : s < 1.75 ? 'recover' : 'chase');
    };
    /** How far World 1 carries the ones whose own list of attacks does not say (server/world.js). */
    const CARRIED = { varkarn: { charge: 12, gore: 1.6 }, morrowgaunt: { charge: 13, sweep: 1.4 } };
    const speedOf = (m) => m.def?.speed || 3;
    /** [seconds, what it does each frame, from where: round and up, how much more it takes in]. */
    const FILM = {
      idle: [4, go('idle', 0), 0.8, 0.12, 1.1],
      stroll: [2.4, go('wander', 0.95), 1.35, 0.08, 1.1],
      walk: [2, (m, s, dt) => go('chase', speedOf(m) * 0.55)(m, s, dt), 1.35, 0.08, 1.15],
      run: [1.6, (m, s, dt) => go('chase', speedOf(m))(m, s, dt), 1.1, 0.12, 1.2],
      turn: [2.4, go('chase', 1, 1.6), 0.5, 0.4, 1.3],
      blow0: [2, blow(0), 1.1, 0.12, 1.5], blow1: [2, blow(1), 1.1, 0.12, 1.5], blow2: [2, blow(2), 1.1, 0.12, 1.5], blow3: [2, blow(3), 1.1, 0.12, 1.5],
      hurt: [0.9, (m, s) => { tell(m, 'chase'); if (s > 0.15 && !m.stung) { m.stung = true; Object.assign(m, { hitT: 0.34, hitWeight: 1, flashDir: { x: 0, z: -1 } }); } m.hitT = Math.max(0, m.hitT - 1 / 60); }, 0.9, 0.12, 1.3],
      death: [2.4, (m, s) => { if (s < 0.2) tell(m, 'chase'); else if (!m.dead) Object.assign(m, { dead: true, deadT: 0, deadFlags: {}, deadSide: 1, hvy: 0, loot: LOOT ? [1] : null, keepBody: LOOT }); }, 0.9, 0.3, 1.45],
    };
    const film = (type, name) => {
      const sp = name === 'special' && BOSS_SPECIALS[type];
      if (sp) return [0.3 + sp.wind + sp.strike + 1.6, (m, s) => {
        const at = s - 0.3 - sp.wind;
        if (at >= -sp.wind) m.serverSp ||= [m.x, m.z, m.yaw, m.x, m.z + 8, 1];
        tell(m, at < -sp.wind ? 'chase' : at < 0 ? `${sp.name}wind` : at < sp.strike ? sp.name : at < sp.strike + 1.2 ? 'recover' : 'chase');
      }, 1.1, 0.12, 1.5];
      if (name.startsWith('skill:')) {
        const n = name.slice(6);
        const b = blowIn(type, n);
        return [0.3 + b.wind + b.strike + 1.2, (m, s, dt) => {
          const at = s - 0.3 - b.wind;
          tell(m, at < -b.wind ? 'chase' : at < 0 ? `${n}wind` : at < b.strike ? n : at < b.strike + 0.8 ? 'recover' : 'chase');
          // World 1 carries it forward as it strikes.
          const secs = b.strike * 0.85;
          const far = b.lunge || CARRIED[type]?.[n];
          if (far && at > 0 && at < secs) m.z += (far * dt) / secs;
        }, 1.1, 0.12, 1.5];
      }
      if (name.startsWith('state:')) {
        const st = name.slice(6);
        const pace = { flee: 3.6 }[st] || 0;
        return [2.4, go(st, pace), pace ? 1.35 : 1.1, 0.1, 1.2];
      }
      return FILM[name];
    };
    window.isFilm = (type, name) => !!film(type, name);
    const start = (type) => {
      const m = spawn(type);
      m.def ||= {};
      m.state = 'idle';
      game.player.pos = { x: 0, y: 0, z: 9 };
      for (let k = 0; k < 40; k++) tick(m, 1 / 60);
      m.t = 0;
      return m;
    };
    const run = (m, act, from, to) => {
      let s = from;
      while (s < to - 1e-6) {
        const dt = Math.min(1 / 60, to - s);
        s += dt;
        act(m, s, dt);
        if (DROP && s >= 1) m.hp = m.maxHp * DROP;
        const P = game.player.pos;
        if (m.dead) m.deadAnim(dt); else tick(m, dt, Math.hypot(P.x - m.x, P.z - m.z));
      }
      return s;
    };
    window.sheet = (type, name) => {
      const [length, act, ang, rise, wide] = film(type, name);
      const secs = SECS || length;
      const { mid, reach } = measure(type);
      const m = start(type);
      if (AFTER) run(m, act, -AFTER, 0);
      const [w, h] = [CELL, Math.round(CELL * 0.86)];
      const rows = Math.ceil(N / COLS);
      const cv = Object.assign(document.createElement('canvas'), { width: w * COLS, height: h * rows });
      const g = cv.getContext('2d');
      let s = 0;
      for (let i = 0; i < N; i++) {
        s = run(m, act, s, (secs * (i + 1)) / N);
        shoot(w, h, [m.x, mid[1], m.z], reach * wide * WIDE, ANG ?? ang, RISE ?? rise);
        g.drawImage(canvas, (i % COLS) * w, Math.floor(i / COLS) * h);
        g.fillStyle = '#fff';
        g.font = '14px sans-serif';
        g.fillText(`${s.toFixed(2)} ${m.dead ? 'dead' : m.state}`, (i % COLS) * w + 6, Math.floor(i / COLS) * h + 16);
      }
      scene.remove(m.obj);
      return cv.toDataURL('image/jpeg', 0.9);
    };
    window.reel = (type, name) => {
      const [length, act, ang, rise, wide] = film(type, name);
      const secs = SECS || length;
      const { mid, reach } = measure(type);
      const m = start(type);
      if (AFTER) run(m, act, -AFTER, 0);
      const out = [];
      let s = 0;
      for (let i = 0; i < Math.round(secs * FPS); i++) {
        s = run(m, act, s, (i + 1) / FPS);
        shoot(SIZE, Math.round(SIZE * 0.8), [m.x, mid[1], m.z], reach * wide, ANG ?? ang, RISE ?? rise);
        out.push(jpg());
      }
      scene.remove(m.obj);
      return out;
    };
    /** How far anything goes under the floor in each film, and how far a foot slides while it is down. */
    window.probe = (type) => {
      const says = [];
      const { size } = measure(type);
      const names = ['idle', 'stroll', 'walk', 'run', 'turn', ...[0, 1, 2, 3].slice(0, strokesOf(type)).map((i) => `blow${i}`), 'hurt', 'death', ...(type === 'chicken' ? ['state:peck', 'state:flee'] : [])];
      for (const name of names) {
        const [secs, act] = film(type, name);
        const m = start(type);
        const feet = m.model.feet || m.model.parts.feet || [];
        let low = 0;
        let high = 0;
        let slide = 0;
        let steps = 0;
        const last = feet.map(() => null);
        for (let s = 0; s < secs; s += 1 / 30) {
          run(m, act, s, s + 1 / 30);
          m.obj.updateMatrixWorld(true);
          const b = boxOf(m.obj);
          low = Math.min(low, b.min.y);
          high = Math.max(high, b.min.y);
          if (!m.dead) feet.forEach((f, i) => {
            // The ball of the foot, while the walk says that it is standing on it.
            const L = m.model.walk?.legs[i];
            const p = L ? new THREE.Vector3(0, -L.sole, L.roll > 0 ? L.toe : 0).applyMatrix4(f.matrixWorld) : f.getWorldPosition(new THREE.Vector3());
            const down = L ? L.u === 1 && L.carried < 0.01 && Math.abs(L.roll) < 0.9 : boxOf(f).min.y < 0.02 * Math.max(1, size[1]);
            const on = down ? (L && L.roll > 0 ? 'toe' : 'sole') : null;
            if (on && last[i]?.on === on) { slide = Math.max(slide, Math.hypot(p.x - last[i].p.x, p.z - last[i].p.z) * 30); steps++; }
            last[i] = { p, on };
          });
        }
        says.push(`${name}: lowest ${low.toFixed(3)} highest lift ${high.toFixed(3)}${feet.length ? ` slide ${slide.toFixed(2)} m/s over ${steps}` : ''}`);
        scene.remove(m.obj);
      }
      return says;
    };
  }, opts);
  const save = (path, url) => writeFileSync(path, Buffer.from(url.split(',')[1], 'base64'));
  for (const type of TYPES) for (const name of SHOTS) {
    const file = `${OUT}/${type}-${name.replace(':', '-')}`;
    if (name === 'probe') console.log(`${type}\n  ${(await page.evaluate((t) => window.probe(t), type)).join('\n  ')}`);
    else if (!(await page.evaluate(([t, n]) => window.isFilm(t, n), [type, name]))) save(`${file}.${name === 'card' ? 'webp' : 'jpg'}`, await page.evaluate(([t, n]) => window.still(t, n), [type, name]));
    else if (!opts.FRAMES) save(`${file}.jpg`, await page.evaluate(([t, n]) => window.sheet(t, n), [type, name]));
    else {
      mkdirSync(file, { recursive: true });
      (await page.evaluate(([t, n]) => window.reel(t, n), [type, name])).forEach((url, i) => save(`${file}/${String(i).padStart(3, '0')}.jpg`, url));
    }
  }
} finally {
  await browser.close();
  await vite.close();
}
