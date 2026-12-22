/**
 * Contact sheets of the dark elves of the Sunless Court: each model at rest from the front, the side and the back and
 * through its stroke, and the Dark Prince through every windup and stroke. Uses the game's own builders and animation
 * code on a plain stage.
 *
 *   node agent-logs/sunless-court/models.mjs [out-dir]   (ONLY=elves for the three minions alone)
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.argv[2] || `${ROOT}agent-logs/sunless-court/shots`;
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4400 + Math.floor(Math.random() * 300);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${port}/admin/${process.env.ONLY ? `?only=${process.env.ONLY}` : ''}`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const sheets = await page.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => import('three'));
    const { MONSTER_BUILDERS } = await import('/src/entities/monsters.js');
    const { FAMILY_BY_TYPE } = await import('/src/entities/mobFamilies.js');
    const { CORSAIR_SCALE } = await import('/src/data/pirateKing.js');
    const { DARK_PRINCE_SKILLS, DARK_PRINCE_SCALE, DARK_BLADE_SCALE, DARK_HEXER_SCALE, SHADOWGUARD_SCALE } = await import('/src/data/darkPrince.js');
    const SCALE = { darkprince: DARK_PRINCE_SCALE, darkelfblade: DARK_BLADE_SCALE, darkelfhexer: DARK_HEXER_SCALE, shadowguard: SHADOWGUARD_SCALE, corsair: CORSAIR_SCALE };
    const ONLY = new URLSearchParams(location.search).get('only');
    const TW = 300;
    const TH = 380;
    const canvas = document.createElement('canvas');
    canvas.width = TW;
    canvas.height = TH;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(TW, TH, false);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1d24);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(2, 4, 3);
    scene.add(key);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: 0x2b2f36 }));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor, new THREE.GridHelper(12, 24, 0x8a8f99, 0x4a4f58));
    const cam = new THREE.PerspectiveCamera(30, TW / TH, 0.1, 100);

    // The effects a monster throws need a game; here they go nowhere.
    const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : sink), apply: () => sink });
    const STUB = { fx: sink, vfx: sink, audio: sink, world: sink, shake() {}, player: null };

    /** One model in `state`, `at` seconds into it, seen from `ang` (0 = the front). */
    const shot = (type, state, at, ang, atk = null, hp = 1, zoom = 1, look = 0.5) => {
      const model = MONSTER_BUILDERS[type]();
      const obj = new THREE.Group();
      obj.add(model.root);
      const bs = SCALE[type] || 1;
      obj.scale.setScalar(bs);
      scene.add(obj);
      const m = { type, model, obj, state: 'idle', atk, hp, maxHp: 1, flash: 0, x: 0, y: 0, z: 0, yaw: 0, baseScale: bs, game: STUB, warn() {}, clearWarn() {} };
      const fam = FAMILY_BY_TYPE.get(type);
      const run = (st, secs, spd = 0) => {
        m.state = st;
        for (let t = 0; t < secs; t += 1 / 60) {
          const r = fam.animate(m, 1 / 60, { spd, t: 3 + t, hk: 0, lookSm: 0, spawnS: 1, dist: 5, lat: 0, bank: 0 });
          model.root.position.y = r?.rootY || 0;
          model.root.rotation.x = r?.rootX || 0;
        }
      };
      run('idle', 0.6);
      if (state === 'walk') run('chase', at, 3.2 * bs);
      else if (state.startsWith('>')) {
        // A stroke: play its windup through first, as the game does.
        const [w, s] = state.slice(1).split('|');
        run(w, 2);
        run(s, at);
      } else if (state !== 'idle') run(state, at);
      const h = 2.1 * bs;
      cam.position.set(Math.sin(ang) * h * 3.4 / zoom, h * (look + 0.12), Math.cos(ang) * h * 3.4 / zoom);
      cam.lookAt(0, h * look, 0);
      renderer.render(scene, cam);
      scene.remove(obj);
      return canvas;
    };
    const sheet = (rows) => {
      const cols = Math.max(...rows.map((r) => r.length));
      const out = document.createElement('canvas');
      out.width = cols * TW;
      out.height = rows.length * TH;
      const ctx = out.getContext('2d');
      ctx.font = '15px sans-serif';
      rows.forEach((row, r) => row.forEach(([label, ...a], c) => {
        ctx.drawImage(shot(...a), c * TW, r * TH);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, c * TW + 8, r * TH + 20);
      }));
      return out.toDataURL('image/png');
    };
    const out = {};
    // Close on each: the whole figure filling the frame, and the head.
    const close = (t, label) => [[`${label}`, t, 'idle', 0, 0.35, null, 1, 2.1, 0.5], [`${label} back`, t, 'idle', 0, Math.PI - 0.6, null, 1, 2.1, 0.5], [`${label} head`, t, 'idle', 0, 0.45, null, 1, 5, 0.86], [`${label} head side`, t, 'idle', 0, Math.PI / 2, null, 1, 5, 0.86], [`${label} head back`, t, 'idle', 0, Math.PI - 0.5, null, 1, 5, 0.86]];
    out.close = sheet([close('darkelfblade', 'blade'), close('darkelfhexer', 'hexer'), close('shadowguard', 'guard'), close('darkprince', 'prince')]);
    if (ONLY === 'close') return out;
    const rest = (t, label) => [[`${label} front`, t, 'idle', 0, 0.3], [`${label} 3/4`, t, 'idle', 0, 0.8], [`${label} side`, t, 'idle', 0, Math.PI / 2], [`${label} back`, t, 'idle', 0, Math.PI - 0.5], [`${label} walk`, t, 'walk', 0.5, 0.9]];
    out.elves = sheet([
      rest('darkelfblade', 'blade'),
      [['blade windS', 'darkelfblade', 'windS', 0.55, 0.6], ['blade strikeS', 'darkelfblade', '>windS|strikeS', 0.15, 0.6], ['blade strikeS end', 'darkelfblade', '>windS|strikeS', 0.3, 0.6], ['blade left', 'darkelfblade', 'idle', 0, -Math.PI / 2], ['corsair for size', 'corsair', 'idle', 0, 0.3]],
      rest('darkelfhexer', 'hexer'),
      [['hexer windP', 'darkelfhexer', 'windP', 0.7, 0.6], ['hexer windP side', 'darkelfhexer', 'windP', 0.7, -Math.PI / 2], ['hexer strikeP', 'darkelfhexer', '>windP|strikeP', 0.08, 0.6], ['hexer strikeP end', 'darkelfhexer', '>windP|strikeP', 0.3, 0.6], ['hexer left', 'darkelfhexer', 'idle', 0, -Math.PI / 2]],
      rest('shadowguard', 'guard'),
      [['guard windO', 'shadowguard', 'windO', 0.55, 0.6], ['guard strikeO', 'shadowguard', '>windO|strikeO', 0.15, 0.6], ['guard strikeO end', 'shadowguard', '>windO|strikeO', 0.3, 0.6], ['guard windO side', 'shadowguard', 'windO', 0.55, Math.PI / 2], ['guard left', 'shadowguard', 'idle', 0, -Math.PI / 2]],
    ]);
    if (ONLY === 'elves') return out;
    out.prince = sheet([
      [['prince front', 'darkprince', 'idle', 0, 0], ['prince 3/4', 'darkprince', 'idle', 0, 0.6], ['prince side', 'darkprince', 'idle', 0, Math.PI / 2], ['prince back', 'darkprince', 'idle', 0, Math.PI - 0.5], ['prince left', 'darkprince', 'idle', 0, -Math.PI / 2]],
      [['walk a', 'darkprince', 'walk', 0.35, 0.7], ['walk b', 'darkprince', 'walk', 0.7, 0.7], ['walk side', 'darkprince', 'walk', 0.5, Math.PI / 2], ['enraged', 'darkprince', 'walk', 0.4, 0.6, null, 0.3], ['recover', 'darkprince', '>rendwind|rend', 0.5, 0.6]],
    ]);
    const skills = Object.keys(DARK_PRINCE_SKILLS);
    out.princeSkills = sheet(skills.map((k) => {
      const s = DARK_PRINCE_SKILLS[k];
      return [
        [`${k} wind`, 'darkprince', `${k}wind`, s.wind, 0.6, k],
        [`${k} wind side`, 'darkprince', `${k}wind`, s.wind, Math.PI / 2, k],
        [`${k} early`, 'darkprince', `>${k}wind|${k}`, s.strike * 0.3, 0.6, k],
        [`${k} end`, 'darkprince', `>${k}wind|${k}`, s.strike, 0.6, k],
        [`${k} end side`, 'darkprince', `>${k}wind|${k}`, s.strike, Math.PI / 2, k],
      ];
    }));
    return out;
  });
  for (const [name, url] of Object.entries(sheets)) {
    writeFileSync(`${OUT}/${name}.png`, Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', `${OUT}/${name}.png`);
  }
} finally {
  await browser.close();
  await vite.close();
}
