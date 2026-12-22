/**
 * The six dark raiders of Casindora's war camps beside the peoples they belong to: the Dark Elves of the Sunless Court
 * and the Dark Dwarfs of the Blackrock Delve, with an Orc Warrior for size. Each is a real Monster driven by the
 * World 1 states the server sends, through its walk, its windup and its stroke.
 *
 *   node agent-logs/casindora-dark-raiders/lineup.mjs [out-dir]
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.argv[2] || `${ROOT}agent-logs/casindora-dark-raiders`;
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
  const sheets = await page.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => import('three'));
    const { Monster } = await import('/src/entities/monsters.js');
    const W = 300, H = 340;
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(W, H, false);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1d24);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(2, 4, 3);
    scene.add(key, new THREE.GridHelper(12, 24, 0x8a8f99, 0x4a4f58));
    const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
    const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : sink), apply: () => sink });
    const game = {
      scene, monsters: [], fx: sink, vfx: sink, audio: sink, hud: sink, shake() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
      world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
      player: { pos: { x: 0, y: 0, z: 30 }, dead: false }, time: 0,
    };
    const shot = (type, state, at, ang) => {
      const m = new Monster(game, type, 0, 0);
      m.spawnT = 0;
      m.y = 0;
      m.yaw = m.prevYaw = 0;
      const root = m.obj;
      const step = (st, secs, spd) => {
        m.state = st;
        m.t = 0;
        for (let t = 0; t < secs; t += 1 / 60) { m.t += 1 / 60; m.z += spd / 60; m.animate(1 / 60, 12); }
      };
      try {
        step('idle', 0.5, 0);
        if (state === 'walk') step('chase', at, 2.6);
        else if (state.startsWith('>')) { step('windup', 0.9, 0); step(state.slice(1), at, 0); } else if (state !== 'idle') step(state, at, 0);
      } catch (e) { return { err: `${type} ${state}: ${e.message}` }; }
      root.position.set(0, 0, 0);
      root.rotation.y = 0;
      cam.position.set(Math.sin(ang) * 6.2, 1.7, Math.cos(ang) * 6.2);
      cam.lookAt(0, 1.05, 0);
      renderer.render(scene, cam);
      scene.remove(root);
      return {};
    };
    const errs = new Set();
    const sheet = (rows) => {
      const out = Object.assign(document.createElement('canvas'), { width: Math.max(...rows.map((r) => r.length)) * W, height: rows.length * H });
      const c = out.getContext('2d');
      c.font = '15px sans-serif';
      rows.forEach((row, r) => row.forEach(([label, ...a], i) => {
        const res = shot(...a);
        if (res.err) errs.add(res.err);
        c.drawImage(canvas, i * W, r * H);
        c.fillStyle = '#fff';
        c.fillText(label, i * W + 8, r * H + 20);
      }));
      return out.toDataURL('image/jpeg', 0.86);
    };
    const row = (...types) => types.map((t) => [t, t, 'idle', 0, 0.45]);
    const moves = (t, melee) => [[`${t}`, t, 'idle', 0, 0.45], ['walk', t, 'walk', 0.5, 0.9], ['windup', t, 'windup', 0.6, 0.5], ['strike', t, melee ? '>bite' : '>cast', 0.08, 0.5], ['back', t, 'idle', 0, Math.PI - 0.5]];
    return {
      peoples: sheet([row('darkelfscout', 'darkelfrogue', 'darkelfmage', 'darkelfblade', 'darkelfhexer'), row('darkdwarfwarrior', 'darkdwarfcannoneer', 'darkdwarfhunter', 'darkdwarfaxe', 'darkdwarfbolt'), row('orcscout', 'orcwarrior', 'orcwarlock')]),
      moves: sheet([moves('darkelfscout', true), moves('darkelfrogue', true), moves('darkelfmage', false), moves('darkdwarfwarrior', true), moves('darkdwarfcannoneer', false), moves('darkdwarfhunter', false)]),
      errs: [...errs],
    };
  });
  if (sheets.errs.length) { bad++; console.error(sheets.errs.join('\n')); }
  for (const name of ['peoples', 'moves']) writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(sheets[name].split(',')[1], 'base64'));
  console.log(bad ? 'PROBLEMS' : 'ok');
} finally {
  await browser.close();
  await vite.close();
}
process.exit(bad ? 1 : 0);
