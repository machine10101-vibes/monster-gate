/**
 * How the two-legged monsters walk, run and take a knock, seen from the side and measured.
 *
 *   node agent-logs/humanoid-gait/gait.mjs [out-dir]
 *
 * MODE=list     every monster type and how it stands: legs, which way its knees point, how long its legs are.
 * MODE=measure  each of TYPES (or every man-shaped one) at a wander, at its own chase speed and at a run: how far a standing
 *               foot slides, how far a foot goes under the floor, how much the knee bends and the hips rise and fall.
 * MODE=sheet    a strip of pictures from the side, one stride in COLS frames, for each of TYPES and each of GAITS
 *               (stroll, walk, run, turn, knock, front); `<type>-<gait>.jpg` in the out-dir.
 *
 * ROOT shoots another checkout (to set what was beside what is). The game's own monster runs its own animation; only the
 * ground, the light and the camera are the studio's (they are those of agent-logs/darksycle-dragon/studio.mjs).
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = (process.env.ROOT || fileURLToPath(new URL('../..', import.meta.url))).replace(/\/?$/, '/');
const OUT = process.argv[2] || `${ROOT}agent-logs/humanoid-gait/shots`;
mkdirSync(OUT, { recursive: true });
const MODE = process.env.MODE || 'list';
const TYPES = (process.env.TYPES || '').split(',').filter(Boolean);
const GAITS = (process.env.GAITS || 'walk,run').split(',');
const COLS = +(process.env.COLS || 8);
const CELL = +(process.env.CELL || 260);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = +(process.env.PORT || 4700 + Math.floor(Math.random() * 190));
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-gait-${port}`, server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) console.error('console:', m.text().slice(0, 300)); });
  await page.route((u) => /supabase\.co$|kleverscan|onrender/.test(u.hostname), (r) => r.fulfill({ status: 503, body: '' }));
  await page.goto(`http://127.0.0.1:${port}/src/data/varkarn.js`);
  await page.evaluate(async () => {
    const three = (await (await fetch('/src/entities/monsters.js')).text()).match(/from "([^"]*three\.js[^"]*)"/)[1];
    const THREE = await import(three);
    const { Monster, DEFS: MONSTER_TYPES } = await import('/src/entities/monsters.js');
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.15;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x6f7f92);
    const sun = new THREE.DirectionalLight(0xfff0dc, 3.2);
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
    tex.repeat.set(200, 200);
    tex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ map: tex }));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 400);
    const none = () => new Proxy({}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : () => ({ mesh: new THREE.Object3D() })) });
    const game = {
      scene, monsters: [], fx: none(), vfx: none(), audio: none(), hud: none(), time: 0,
      shake() {}, punch() {}, slowmo() {}, onMonsterKilled() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
      world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
      player: { pos: { x: 0, y: 0, z: 30 }, dead: false },
    };
    const spawn = (type) => {
      const m = new Monster(game, type, 0, 0);
      Object.assign(m, { spawnT: 0, yaw: 0, vyaw: 0, prevYaw: 0, phase: 0, serverAuthoritative: true, serverId: 'studio', state: 'idle' });
      return m;
    };
    const tick = (m, dt) => { m.t += dt; m.animate(dt, 30); };
    const settle = (m) => { for (let i = 0; i < 40; i++) tick(m, 1 / 60); };
    const go = (m, dt, speed, turn, state) => {
      m.state = state;
      m.yaw += turn * dt;
      m.x += Math.sin(m.yaw) * speed * dt;
      m.z += Math.cos(m.yaw) * speed * dt;
      game.player.pos = { x: m.x + Math.sin(m.yaw) * 9, y: 0, z: m.z + Math.cos(m.yaw) * 9 };
      tick(m, dt);
    };
    const shapeOf = (m) => {
      const W = m.model?.walk;
      const box = new THREE.Box3().setFromObject(m.obj, true);
      return { legs: W?.legs.length ?? 0, bend: W?.legs[0]?.bend ?? 0, toes: !!W?.legs[0]?.toes, hip: W ? +(W.hipHigh * m.obj.scale.y).toFixed(2) : 0, high: +box.max.y.toFixed(2), fighter: !!m.model?.fighter, speed: MONSTER_TYPES[m.type]?.speed ?? 0 };
    };
    window.list = () => Object.keys(MONSTER_TYPES).map((type) => {
      try {
        const m = spawn(type);
        settle(m);
        const out = { type, ...shapeOf(m) };
        scene.remove(m.obj);
        return out;
      } catch (e) { return { type, error: String(e.message).slice(0, 80) }; }
    });
    const _v = new THREE.Vector3();
    const _a = new THREE.Vector3();
    const _b = new THREE.Vector3();
    /** Where a foot's sole is: the lowest corner of it, and the middle of it on the floor. */
    const soleOf = (foot) => {
      const box = new THREE.Box3();
      foot.updateWorldMatrix(true, false);
      foot.traverse((o) => { if (o.isMesh) { o.updateWorldMatrix(true, false); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
      return box;
    };
    window.measure = (type, pace, secs = 5) => {
      const m = spawn(type);
      settle(m);
      const W = m.model.walk;
      const k = m.obj.scale.y;
      const H = W.hipHigh * k;
      const own = MONSTER_TYPES[type].speed || 2.5;
      const speed = { stroll: 0.9 * Math.sqrt(H), own, run: Math.max(own * 1.6, 4.2 * Math.sqrt(H)) }[pace];
      const legs = W.legs;
      const dt = 1 / 60;
      let [slide, stood, under, kneeMin, kneeMax, hipMin, hipMax, steps, aloft, n, over, straight, stride] = [0, 0, 0, 9, 0, 9, -9, 0, 0, 0, 0, 0, 0];
      const was = legs.map(() => null);
      const downAt = legs.map(() => null);
      for (let s = 0; s < secs; s += dt) {
        go(m, dt, speed * Math.min(1, s / 0.5), 0, speed < 1.4 ? 'wander' : 'chase');
        m.obj.updateMatrixWorld(true);
        if (s < 1.2) continue;
        n++;
        let up = 0;
        legs.forEach((L, i) => {
          const at = L.foot.getWorldPosition(_v).clone();
          const box = soleOf(L.foot);
          under = Math.max(under, -box.min.y);
          const down = L.u >= 1;
          if (!down) up++;
          if (down && was[i]?.down) { slide += Math.hypot(at.x - was[i].at.x, at.z - was[i].at.z); stood += dt; }
          if (down && was[i] && !was[i].down) {
            steps++;
            if (downAt[i]) stride += Math.hypot(at.x - downAt[i].x, at.z - downAt[i].z);
            downAt[i] = at.clone();
          }
          was[i] = { at, down };
          // The knee: 0 with the leg straight.
          L.hip.getWorldPosition(_a);
          L.knee.getWorldPosition(_b);
          const thigh = _a.sub(_b).normalize();
          const shin = at.clone().sub(_b).normalize();
          const bent = Math.PI - Math.acos(Math.max(-1, Math.min(1, thigh.dot(shin))));
          kneeMin = Math.min(kneeMin, bent);
          kneeMax = Math.max(kneeMax, bent);
          if (down && bent < 0.05) straight++;
          if (bent < 0.02) over++;
        });
        if (up === legs.length) aloft++;
        const hy = legs[0].hip.getWorldPosition(_a).y;
        hipMin = Math.min(hipMin, hy);
        hipMax = Math.max(hipMax, hy);
      }
      const out = {
        crouch: +(m.fighting?.sp.crouch ?? 0).toFixed(3), drop: +(W.drop / H).toFixed(3), fwd: +(m.fighting?.sp.fwd ?? 0).toFixed(2), lean: +(m.fighting?.sp.lean ?? 0).toFixed(2),
        type, speed: +speed.toFixed(2), H: +H.toFixed(2), run: +W.run.toFixed(2), rate: +W.rate.toFixed(2),
        // By the length of the leg, so that a giant and a dwarf are held to the same.
        slide: +((slide / Math.max(stood, 1e-3)) / Math.max(speed, 0.3)).toFixed(3), under: +(under / H).toFixed(3),
        knee: [+kneeMin.toFixed(2), +kneeMax.toFixed(2)], bob: +((hipMax - hipMin) / H).toFixed(3), stride: +(stride / Math.max(1, steps - legs.length) / H).toFixed(2),
        aloft: +(aloft / n).toFixed(2), locked: +(straight / n / 2).toFixed(2), snapped: +(over / n / 2).toFixed(2),
      };
      scene.remove(m.obj);
      return out;
    };
    /** Through a second of it, 30 times: how high the hips are and which feet are down (`#` down, `.` up). */
    window.trace = (type, pace) => {
      const m = spawn(type);
      settle(m);
      const W = m.model.walk;
      const H = W.hipHigh * m.obj.scale.y;
      const own = MONSTER_TYPES[type].speed || 2.5;
      const speed = { stroll: 0.9 * Math.sqrt(H), own, run: Math.max(own * 1.6, 4.2 * Math.sqrt(H)) }[pace];
      for (let s = 0; s < 2.4; s += 1 / 120) go(m, 1 / 120, speed * Math.min(1, s / 0.5), 0, pace === 'stroll' ? 'wander' : 'chase');
      const rows = [];
      for (let i = 0; i < 36; i++) {
        for (let q = 0; q < 4; q++) go(m, 1 / 120, speed, 0, pace === 'stroll' ? 'wander' : 'chase');
        m.obj.updateMatrixWorld(true);
        const hy = W.legs[0].hip.getWorldPosition(_a).y / H;
        const feet = W.legs.map((L) => { const at = L.foot.getWorldPosition(_v); return `${L.u >= 1 ? '#' : '.'}${((at.x - m.x) * Math.sin(m.yaw) + (at.z - m.z) * Math.cos(m.yaw)).toFixed(2).padStart(6)} ${(at.y / H).toFixed(2)}`; });
        rows.push(`${W.phase.toFixed(2)} hip ${hy.toFixed(3)} ${'*'.repeat(Math.max(0, Math.round((hy - 0.8) * 100)))}`.padEnd(46) + feet.join('  |  ') + `  drop ${(W.drop / H).toFixed(3)}`);
      }
      scene.remove(m.obj);
      return rows.join('\n');
    };
    const shoot = (w, h, [ax, ay, az], reach, ang, rise) => {
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      const d = reach / Math.tan((cam.fov * Math.PI) / 360);
      cam.position.set(ax + Math.sin(ang) * d * Math.cos(rise), ay + d * Math.sin(rise), az + Math.cos(ang) * d * Math.cos(rise));
      cam.lookAt(ax, ay, az);
      sun.position.set(ax + 14, ay + 26, az + 16);
      sun.target.position.set(ax, ay, az);
      rim.position.set(ax - 18, ay + 10, az - 20);
      rim.target.position.set(ax, ay, az);
      renderer.render(scene, cam);
      return canvas;
    };
    /** `cols` pictures across one stride (or, for a knock, the second after it), waist down unless `whole`. */
    window.sheet = (type, gait, cols, cell, whole) => {
      const m = spawn(type);
      settle(m);
      const W = m.model.walk;
      const k = m.obj.scale.y;
      const H = W.hipHigh * k;
      const own = MONSTER_TYPES[type].speed || 2.5;
      const speed = { stroll: 0.9 * Math.sqrt(H), walk: own, run: Math.max(own * 1.6, 4.2 * Math.sqrt(H)), turn: own, front: own, knock: 0, jump: own, hop: 0, leap: 0 }[gait];
      const turn = gait === 'turn' ? 1.4 : 0;
      const dt = 1 / 120;
      for (let s = 0; s < 2.4; s += dt) go(m, dt, speed * Math.min(1, s / 0.5), turn, gait === 'stroll' ? 'wander' : 'chase');
      const sheet = document.createElement('canvas');
      const high = whole ? Math.round(cell * 1.5) : cell;
      sheet.width = cols * cell;
      sheet.height = high;
      const g = sheet.getContext('2d');
      const leaps = gait === 'jump' || gait === 'hop';
      const span = gait === 'knock' ? 0.9 : leaps ? 1.1 : 1 / Math.max(0.3, W.rate);
      if (gait === 'hop') { m.state = 'idle'; for (let s = 0; s < 0.8; s += dt) tick(m, dt); }
      let aloft = 0;
      if (gait === 'knock') { m.state = 'idle'; for (let s = 0; s < 0.6; s += dt) tick(m, dt); }
      // Its own leap, where it has one: the state its brain puts it in, as high as its legs are long.
      if (gait === 'leap') { m.state = 'idle'; for (let s = 0; s < 0.6; s += dt) tick(m, dt); Object.assign(m, { state: 'leap', t: 0, leapT: 0.8 }); }
      for (let i = 0; i < cols; i++) {
        if (gait === 'leap') { for (let s = 0; s < 1 / cols - 1e-6; s += dt) { const u = m.t / 0.8; m.hover = u < 1 ? 4 * u * (1 - u) * H * 0.9 : 0; if (u >= 1 && m.state === 'leap') Object.assign(m, { state: 'land', t: 0 }); tick(m, dt); } }
        if (gait === 'knock' && i === 1) m.takeHit?.(1, 0, -1, 1);
        for (let s = 0; s < span / cols - 1e-6; s += dt) {
          if (gait === 'leap') break;
          if (leaps) {
            // Off the floor for 0.7 s, as high as its legs are long, and down again: the game's own `hover`.
            aloft += dt;
            const u = (aloft - 0.15) / 0.7;
            m.hover = u > 0 && u < 1 ? 4 * u * (1 - u) * H * 0.9 : 0;
            if (gait === 'hop') tick(m, dt); else go(m, dt, speed, 0, 'chase');
          } else if (gait === 'knock') { if (m.update && !m.serverAuthoritative) m.update(dt); tick(m, dt); m.hitT = Math.max(0, (m.hitT || 0) - dt); } else go(m, dt, speed, turn, gait === 'stroll' ? 'wander' : 'chase');
        }
        const top = whole ? new THREE.Box3().setFromObject(m.obj, true).max.y : H * 1.25;
        const cv = shoot(cell, high, [m.x, top * 0.5 + (m.hover || 0) * 0.5, m.z], top * 0.56 + 0.1, m.yaw + (gait === 'front' ? 0 : gait === 'turn' ? 0.9 : Math.PI / 2), 0.06);
        g.drawImage(cv, i * cell, 0);
      }
      scene.remove(m.obj);
      return sheet.toDataURL('image/jpeg', 0.9);
    };
  });
  if (MODE === 'list') {
    const all = await page.evaluate(() => window.list());
    writeFileSync(`${OUT}/list.json`, JSON.stringify(all, null, 1));
    for (const a of all) console.log([a.type, a.legs, a.bend, a.toes ? 'toes' : '', a.fighter ? 'fighter' : '', a.hip, a.high, a.speed, a.error || ''].join('\t'));
  } else if (MODE === 'trace') {
    for (const type of TYPES) for (const pace of (process.env.PACES || 'own').split(',')) console.log(type, pace, '\n' + await page.evaluate(([t, p]) => window.trace(t, p), [type, pace]));
  } else if (MODE === 'measure') {
    const rows = [];
    for (const type of TYPES) {
      for (const pace of (process.env.PACES || 'stroll,own,run').split(',')) {
        const r = await page.evaluate(([t, p]) => window.measure(t, p), [type, pace]).catch((e) => ({ type, error: e.message.slice(0, 200) }));
        rows.push({ pace, ...r });
        console.log(JSON.stringify({ pace, ...r }));
      }
    }
    writeFileSync(`${OUT}/measure.json`, JSON.stringify(rows, null, 1));
  } else {
    for (const type of TYPES) for (const gait of GAITS) {
      const url = await page.evaluate(([t, g, c, s, w]) => window.sheet(t, g, c, s, w), [type, gait, COLS, CELL, !!process.env.WHOLE]);
      writeFileSync(`${OUT}/${type}-${gait}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
      console.log(type, gait);
    }
  }
} finally {
  await browser.close();
  await vite.close();
}
