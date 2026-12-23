/**
 * Every monster standing, walking and striking, drawn with the game's own Monster class and animation on a plain
 * stage, to check hands, claws, wrists, knees, ankles and feet. Also writes the joint tree of each (joints.txt).
 *
 *   node agent-logs/monster-joints/sheets.mjs <out-dir>   (ONLY=yetiking,trex to pick types; PER=6 rows a sheet; ZOOM=2.2 AIM=0.3 for a close look at a share of the height)
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.argv[2] || `${ROOT}agent-logs/monster-joints/shots`;
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4400 + Math.floor(Math.random() * 500);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const open = async () => {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
    await page.goto(`http://127.0.0.1:${port}/admin/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
    return page;
  };
  const first = await open();
  const all = await first.evaluate(async () => Object.keys((await import('/src/entities/monsters.js')).DEFS));
  const only = process.env.ONLY?.split(',');
  const types = only ? all.filter((t) => only.includes(t)) : all;
  const PER = Number(process.env.PER || 6);
  const chunks = [];
  for (let i = 0; i < types.length; i += PER) chunks.push(types.slice(i, i + PER));
  const trees = [];
  const worker = async (page) => {
    for (;;) {
      const at = chunks.length;
      const set = chunks.shift();
      if (!set) return;
      const r = await page.evaluate(async ({ set, zoom, aim }) => {
        const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => import('three'));
        const { Monster } = await import('/src/entities/monsters.js');
        const { serverAnimState } = await import('/src/entities/serverAnim.js');
        const W = 230;
        const H = 230;
        const S = (window.__stage ||= (() => {
          const canvas = document.createElement('canvas');
          canvas.width = W; canvas.height = H;
          const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
          renderer.setSize(W, H, false);
          const scene = new THREE.Scene();
          scene.background = new THREE.Color(0x59616e);
          scene.add(new THREE.HemisphereLight(0xffffff, 0x778090, 2.4));
          const key = new THREE.DirectionalLight(0xffffff, 2);
          key.position.set(2, 4, 3);
          scene.add(key);
          const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0x3a4049 }));
          floor.rotation.x = -Math.PI / 2;
          scene.add(floor);
          return { canvas, renderer, scene };
        })());
        const { canvas, renderer, scene } = S;
        const cam = new THREE.PerspectiveCamera(26, W / H, 0.1, 400);
        const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : k === Symbol.iterator ? function* () {} : sink), apply: () => sink, set: () => true });
        const views = [['front', 'idle', 0.5, 0.45], ['side', 'idle', 0.5, Math.PI / 2], ['walk 1', 'chase', 1.0, Math.PI / 2], ['walk 2', 'chase', 1.0, Math.PI / 2, 0.25], ['walk 3', 'chase', 1.0, Math.PI / 2, 0.5], ['walk 4', 'chase', 1.0, 0.6, 0.75], ['windup', 'windup', 0.45, 0.9], ['strike', 'attack', 0.16, 0.9], ['falling', 'dead', 0.5, 0.9]];
        const sheet = document.createElement('canvas');
        sheet.width = W * views.length;
        sheet.height = (H + 16) * set.length;
        const ctx = sheet.getContext('2d');
        ctx.fillStyle = '#111'; ctx.fillRect(0, 0, sheet.width, sheet.height);
        ctx.font = '12px sans-serif';
        const trees = [];
        for (const [row, type] of set.entries()) {
          const g = { scene, fx: sink, vfx: sink, audio: sink, shake() {}, monsters: [], player: { pos: { x: 0, y: 0, z: 40 }, hp: 1, dead: false }, world: new Proxy({}, { get: (t, k) => (k === 'heightAt' || k === 'groundAt' ? () => 0 : k === 'realm' ? 'over' : sink) }), hud: sink, net: null, mmo: null };
          let m;
          try { m = new Monster(g, type, 0, 0); } catch (e) { trees.push(`${type}: BUILD FAILED ${e.message}`); continue; }
          m.phase = 1; m.yaw = m.vyaw = m.prevYaw = 0; m.spawnT = 0; m.y = 0;
          const run = (st, secs, spd) => {
            m.state = st; m.t = st === 'chase' ? 3 : 0;
            const n = Math.round(secs * 60);
            for (let i = 0; i < n; i++) { m.t += 1 / 60; m.z += spd / 60; try { m.animate(1 / 60, 12); } catch (e) { trees.push(`${type} ${st}: ${e.message}`); return; } }
          };
          run('idle', 0.6, 0);
          m.obj.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(m.obj);
          const size = box.getSize(new THREE.Vector3());
          const frame = Math.max(size.y, size.z * 0.8, size.x * 0.8) / zoom;
          const names = [];
          const walk = (o, d) => { const own = Object.entries(m.model.parts || {}).filter(([, v]) => v === o || (Array.isArray(v) && v.includes(o))).map(([k, v]) => (Array.isArray(v) ? `${k}[${v.indexOf(o)}]` : k)); const nm = own[0] || o.name; if (nm) names.push('  '.repeat(d) + nm); for (const c of o.children) walk(c, d + (nm ? 1 : 0)); };
          walk(m.model.root, 0);
          trees.push(`== ${type} h=${size.y.toFixed(2)}\n${names.join('\n')}`);
          const sp = (m.def.speed || 2.5);
          for (const [col, [label, st, secs, ang, off]] of views.entries()) {
            if (label === 'windup') run('idle', 0.5, 0);
            const s = st === 'windup' || st === 'attack' ? serverAnimState(type, st) : st;
            if (st === 'dead') { m.dead = true; m.deadT = 0; try { for (let i = 0; i < 30; i++) m.deadAnim(1 / 60); } catch (e) { trees.push(`${type} dead: ${e.message}`); } } else if (off) { run2(off); } else run(s, secs, st === 'chase' ? sp : 0);
            function run2(o) { const c0 = m.gaitC || 0; m.state = 'chase'; for (let i = 0; i < 90; i++) { m.t += 1 / 60; m.z += sp / 60; m.animate(1 / 60, 12); if ((m.gaitC || 0) - c0 >= Math.PI / 2) break; if (m.gaitC == null && i > 8) break; } }
            const h = frame;
            const cy = aim ? size.y * aim : Math.max(h * 0.46, (box.min.y + box.max.y) / 2);
            cam.position.set(m.x + Math.sin(ang) * h * 2.9, cy + h * 0.35, m.z + Math.cos(ang) * h * 2.9);
            cam.lookAt(m.x, cy, m.z);
            renderer.render(scene, cam);
            ctx.drawImage(canvas, col * W, row * (H + 16) + 16);
            ctx.fillStyle = '#fff'; ctx.fillText(`${col === 0 ? type + ' ' : ''}${label}`, col * W + 4, row * (H + 16) + 12);
          }
          scene.remove(m.obj);
        }
        return { trees, img: sheet.toDataURL('image/jpeg', 0.86) };
      }, { set, zoom: Number(process.env.ZOOM || 1), aim: Number(process.env.AIM || 0) });
      writeFileSync(`${OUT}/sheet-${set[0]}.jpg`, Buffer.from(r.img.split(',')[1], 'base64'));
      trees.push(...r.trees);
    }
  };
  const pages = [first, await open()];
  await Promise.all(pages.map(worker));
  writeFileSync(`${OUT}/joints.txt`, trees.join('\n'));
  console.log(types.length, 'types');
} finally {
  await browser.close();
  await vite.close();
}
process.exit(0);
