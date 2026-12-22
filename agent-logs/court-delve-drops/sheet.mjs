/**
 * Contact sheets of the Sunless Court and Blackrock Delve rare drops, drawn with the game's own menu pictures
 * (buildSubject in src/ui/catalog.js) so a sheet shows what the bag, the forge, the codex and inspect show.
 *
 *   node agent-logs/court-delve-drops/sheet.mjs <out.png> weapons <gear id> [<gear id> ...]
 *       one row per weapon: the item flat, the item turned a quarter, a hunter holding it from the front and the back
 *   node agent-logs/court-delve-drops/sheet.mjs <out.png> armor <set id> [<set id> ...]
 *       one row per set: the hunter in all five pieces from four sides, the bust, then each piece alone
 *
 * SCALE=2 doubles the tile size (for pictures a person will look at).
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const [out, mode, ...ids] = process.argv.slice(2);
if (!out || !['weapons', 'armor'].includes(mode) || !ids.length) {
  console.error('usage: sheet.mjs <out.png> weapons|armor <id> [<id> ...]');
  process.exit(2);
}
mkdirSync(dirname(out), { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4700 + Math.floor(Math.random() * 250);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text().slice(0, 400)); });
  await page.goto(`http://127.0.0.1:${port}/admin/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const url = await page.evaluate(async ({ mode, ids, scale }) => {
    const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => import('three'));
    const { buildSubject } = await import('/src/ui/catalog.js');
    const { gearById, CORE_SLOTS } = await import('/src/data/catalog.js');
    const T = 300 * scale;
    const cv = document.createElement('canvas');
    cv.width = T;
    cv.height = T;
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x3a4150);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a96ad, 1.25));
    const key = new THREE.DirectionalLight(0xfff2dc, 2.6);
    key.position.set(3, 5, 4);
    const fill = new THREE.DirectionalLight(0xb8d0ff, 0.9);
    fill.position.set(-4, 2, -3);
    scene.add(key, fill);
    const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 200);
    const tiles = [];
    const shoot = (spec, yawAdd = 0, label = '', zoom = 1) => {
      const s = buildSubject(spec, false);
      const dist = (s.radius / Math.sin((cam.fov * Math.PI) / 360)) * 1.04 / zoom;
      cam.position.set(0, Math.sin(s.pitch) * dist, Math.cos(s.pitch) * dist);
      cam.lookAt(0, 0, 0);
      s.spin.rotation.y = s.yaw + yawAdd;
      scene.add(s.spin);
      renderer.render(scene, cam);
      scene.remove(s.spin);
      const t = document.createElement('canvas');
      t.width = T;
      t.height = T;
      const g = t.getContext('2d');
      g.drawImage(cv, 0, 0);
      g.fillStyle = '#fff';
      g.font = `${12 * scale}px sans-serif`;
      g.fillText(label, 6 * scale, 14 * scale);
      return t;
    };
    const rows = [];
    for (const id of ids) {
      if (mode === 'weapons') {
        const g = gearById(id);
        const look = { cls: g.cls || 'warrior' };
        rows.push([
          shoot({ kind: 'weapon', id }, 0, `${id} (${g.name})`),
          shoot({ kind: 'weapon', id }, Math.PI / 2, 'quarter turn'),
          shoot({ kind: 'weapon', id }, Math.PI, 'other face'),
          shoot({ kind: 'hunter', look, held: g.held }, 0, `held by a ${look.cls}`),
          shoot({ kind: 'hunter', look, held: g.held }, -1.6, 'from the weapon side'),
          shoot({ kind: 'hunter', look, held: g.held }, Math.PI, 'from behind'),
        ]);
      } else {
        const armor = Object.fromEntries(CORE_SLOTS.map((slot) => [slot, id]));
        const spec = { kind: 'hunter', look: { cls: 'warrior' }, armor };
        rows.push([
          shoot(spec, 0, `${id}: three-quarter`),
          shoot(spec, -0.55, 'front'),
          shoot(spec, Math.PI / 2 - 0.55, 'side'),
          shoot(spec, Math.PI - 0.55, 'back'),
          shoot(spec, Math.PI + 0.3, 'back three-quarter'),
          shoot({ kind: 'portrait', look: { cls: 'warrior' }, armor }, 0, 'bust'),
        ]);
        rows.push(['helm', 'chest', 'arms', 'legs', 'boots'].map((slot) => {
          const piece = (gearById(`${id.replace(/set$/, '')}${slot}`) || {}).id;
          return piece ? shoot({ kind: 'armor', id: piece }, 0, piece) : null;
        }).filter(Boolean).concat([shoot({ kind: 'set', id }, 0, 'set picture')]));
      }
    }
    const cols = Math.max(...rows.map((r) => r.length));
    const sheet = document.createElement('canvas');
    sheet.width = cols * T;
    sheet.height = rows.length * T;
    const g = sheet.getContext('2d');
    g.fillStyle = '#3a4150';
    g.fillRect(0, 0, sheet.width, sheet.height);
    rows.forEach((r, j) => r.forEach((t, i) => g.drawImage(t, i * T, j * T)));
    return sheet.toDataURL('image/png');
  }, { mode, ids, scale: Number(process.env.SCALE) || 1 });
  writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', out);
} finally {
  await browser.close();
  await vite.close();
}
