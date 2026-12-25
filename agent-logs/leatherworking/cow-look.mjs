/**
 * The farm cow in its three coats beside an orc, and through graze, walk, run and fall. Each is a real Monster driven
 * through the states World 1 sends.
 *
 *   node agent-logs/leatherworking/cow-look.mjs [out-dir]
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.argv[2] || `${ROOT}agent-logs/leatherworking`;
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4400 + Math.floor(Math.random() * 300);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('pageerror', (e) => { bad++; console.error('page error:', e.message.slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${port}/admin/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const res = await page.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => import('three'));
    const { Monster } = await import('/src/entities/monsters.js');
    const W = 480, H = 360;
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(W, H, false);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87a9b8);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(2, 4, 3);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshLambertMaterial({ color: 0x5f8f45 }));
    floor.rotation.x = -Math.PI / 2;
    scene.add(key, floor);
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
    const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : sink), apply: () => sink });
    const game = {
      scene, monsters: [], fx: sink, vfx: sink, audio: sink, hud: sink, shake() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
      world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
      player: { pos: { x: 0, y: 0, z: 30 }, dead: false }, time: 0,
    };
    const tris = {};
    const stand = (type, id, state, secs, spd, x) => {
      const m = new Monster(game, type, 0, 0);
      if (id) m.serverId = id;
      Object.assign(m, { spawnT: 0, y: 0, yaw: 0, prevYaw: 0, phase: 1.3, vyaw: 0 });
      const run = (st, s, v) => { m.state = st; m.t = 0; for (let t = 0; t < s; t += 1 / 60) { m.t += 1 / 60; m.z += v / 60; game.time += 1 / 60; m.animate(1 / 60, game.time); } };
      run('idle', 0.4, 0);
      if (state === 'dead') { m.dead = true; m.deadT = 0; m.deadSide = 1; for (let t = 0; t < secs; t += 1 / 60) { m.deadT += 1 / 60; m.animate(1 / 60, game.time); } } else run(state, secs, spd);
      m.obj.position.x = x;
      m.obj.position.z = 0;
      if (type === 'cow') tris[id] = m.model.tris;
      return m;
    };
    const shot = (list, ang, back, y = 0.85) => {
      const ms = list.map((a) => stand(...a));
      cam.position.set(Math.sin(ang) * back, 1.9, Math.cos(ang) * back);
      cam.lookAt(0, y, 0);
      renderer.render(scene, cam);
      ms.forEach((m) => scene.remove(m.obj));
    };
    const cells = [
      ['pied', [['cow', 'cow_wend_0', 'idle', 1, 0, 0]], 1.1, 6], ['russet', [['cow', 'cow_wend_1', 'idle', 1, 0, 0]], 0.7, 6], ['fawn', [['cow', 'cow_wend_3', 'idle', 1, 0, 0]], 2.2, 6],
      ['front', [['cow', 'cow_wend_0', 'idle', 1, 0, 0]], 0.05, 6], ['graze', [['cow', 'cow_wend_2', 'graze', 3.1, 0, 0]], 1.4, 6], ['beside an orc and a boar', [['cow', 'cow_wend_1', 'idle', 1, 0, 0], ['orcwarrior', null, 'idle', 0.5, 0, 1.9], ['boar', null, 'idle', 0.5, 0, -1.9]], 0.6, 8.5],
      ...[1, 1.35, 1.7].map((s) => [`walk ${s}`, [['cow', 'cow_wend_0', 'wander', s, 0.75, 0]], 1.57, 6]),
      ...[1, 1.12, 1.24, 1.36, 1.48, 1.6].map((s) => [`run ${s}`, [['cow', 'cow_wend_1', 'flee', s, 4.2, 0]], 1.57, 6]),
      ...[0.3, 0.6, 1.2].map((s) => [`fall ${s}`, [['cow', 'cow_wend_0', 'dead', s, 0, 0]], 1.1, 6]),
    ];
    const cols = 3;
    const out = Object.assign(document.createElement('canvas'), { width: cols * W, height: Math.ceil(cells.length / cols) * H });
    const c = out.getContext('2d');
    c.font = '18px sans-serif';
    const errs = [];
    cells.forEach(([label, list, ang, back], i) => {
      try { shot(list, ang, back); } catch (e) { errs.push(`${label}: ${e.stack.slice(0, 300)}`); }
      const x = (i % cols) * W, y = Math.floor(i / cols) * H;
      c.drawImage(canvas, x, y);
      c.fillStyle = '#fff';
      c.fillText(label, x + 10, y + 24);
    });
    return { png: out.toDataURL('image/png'), errs, tris };
  });
  writeFileSync(`${OUT}/cows.png`, Buffer.from(res.png.split(',')[1], 'base64'));
  bad += res.errs.length;
  console.log(res.errs.join('\n') || 'no errors', JSON.stringify(res.tris));
} finally {
  await browser.close();
  await vite.close();
}
process.exit(bad ? 1 : 0);
