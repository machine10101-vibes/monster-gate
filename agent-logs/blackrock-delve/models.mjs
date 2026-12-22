/**
 * Contact sheets of the dark dwarfs of the Blackrock Delve: each model at rest from the front, the side and the back
 * and through its stroke, and King Black Rock through every windup and stroke. Uses the game's own builders and
 * animation code on a plain stage.
 *
 *   node agent-logs/blackrock-delve/models.mjs [out-dir]   (ONLY=close or ONLY=dwarfs for part of it)
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.argv[2] || `${ROOT}agent-logs/blackrock-delve/shots`; // the sheets kept in the repo are JPEG copies: models-dwarfs.jpg, models-king.jpg, models-king-skills.jpg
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
    const { DARK_PRINCE_SCALE } = await import('/src/data/darkPrince.js');
    const { BLACK_ROCK_SKILLS, BLACK_ROCK_SCALE, DARK_DWARF_SCALE, SLAGMASTER_SCALE } = await import('/src/data/blackRock.js');
    const SCALE = { blackrockking: BLACK_ROCK_SCALE, darkdwarfaxe: DARK_DWARF_SCALE, darkdwarfbolt: DARK_DWARF_SCALE, slagmaster: SLAGMASTER_SCALE, corsair: CORSAIR_SCALE, darkprince: DARK_PRINCE_SCALE };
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
    const close = (t, label) => [[`${label}`, t, 'idle', 0, 0.35, null, 1, 2.6, 0.36], [`${label} side`, t, 'idle', 0, Math.PI / 2, null, 1, 2.6, 0.36], [`${label} back`, t, 'idle', 0, Math.PI - 0.6, null, 1, 2.6, 0.36], [`${label} head`, t, 'idle', 0, 0.45, null, 1, 5.5, 0.56], [`${label} head side`, t, 'idle', 0, Math.PI / 2, null, 1, 5.5, 0.56]];
    out.close = sheet([close('darkdwarfaxe', 'ironbreaker'), close('darkdwarfbolt', 'arbalest'), close('slagmaster', 'slagmaster'), close('blackrockking', 'king')]);
    if (ONLY === 'close') return out;
    const rest = (t, label) => [[`${label} front`, t, 'idle', 0, 0.3], [`${label} 3/4`, t, 'idle', 0, 0.8], [`${label} side`, t, 'idle', 0, Math.PI / 2], [`${label} back`, t, 'idle', 0, Math.PI - 0.5], [`${label} walk`, t, 'walk', 0.5, 0.9]];
    out.dwarfs = sheet([
      rest('darkdwarfaxe', 'ironbreaker'),
      [['axe windS', 'darkdwarfaxe', 'windS', 0.55, 0.6], ['axe strikeS', 'darkdwarfaxe', '>windS|strikeS', 0.15, 0.6], ['axe strikeS end', 'darkdwarfaxe', '>windS|strikeS', 0.3, 0.6], ['axe left', 'darkdwarfaxe', 'idle', 0, -Math.PI / 2], ['corsair for size', 'corsair', 'idle', 0, 0.3]],
      rest('darkdwarfbolt', 'arbalest'),
      [['bolt windP', 'darkdwarfbolt', 'windP', 0.7, 0.6], ['bolt windP side', 'darkdwarfbolt', 'windP', 0.7, -Math.PI / 2], ['bolt strikeP', 'darkdwarfbolt', '>windP|strikeP', 0.08, 0.6], ['bolt strikeP end', 'darkdwarfbolt', '>windP|strikeP', 0.3, 0.6], ['bolt walk side', 'darkdwarfbolt', 'walk', 0.4, Math.PI / 2]],
      rest('slagmaster', 'slagmaster'),
      [['slag windO', 'slagmaster', 'windO', 0.55, 0.6], ['slag strikeO', 'slagmaster', '>windO|strikeO', 0.15, 0.6], ['slag strikeO end', 'slagmaster', '>windO|strikeO', 0.3, 0.6], ['slag windO side', 'slagmaster', 'windO', 0.55, Math.PI / 2], ['slag left', 'slagmaster', 'idle', 0, -Math.PI / 2]],
    ]);
    if (ONLY === 'dwarfs') return out;
    out.king = sheet([
      [['king front', 'blackrockking', 'idle', 0, 0], ['king 3/4', 'blackrockking', 'idle', 0, 0.6], ['king side', 'blackrockking', 'idle', 0, Math.PI / 2], ['king back', 'blackrockking', 'idle', 0, Math.PI - 0.5], ['king left', 'blackrockking', 'idle', 0, -Math.PI / 2]],
      [['walk a', 'blackrockking', 'walk', 0.35, 0.7], ['walk b', 'blackrockking', 'walk', 0.7, 0.7], ['walk side', 'blackrockking', 'walk', 0.5, Math.PI / 2], ['enraged', 'blackrockking', 'walk', 0.4, 0.6, null, 0.3], ['dark prince for size', 'darkprince', 'idle', 0, 0.3]],
    ]);
    const skills = Object.keys(BLACK_ROCK_SKILLS);
    out.kingSkills = sheet(skills.map((k) => {
      const s = BLACK_ROCK_SKILLS[k];
      return [
        [`${k} wind 45%`, 'blackrockking', `${k}wind`, s.wind * 0.45, 0.6, k],
        [`${k} wind`, 'blackrockking', `${k}wind`, s.wind * 0.98, 0.6, k],
        [`${k} wind side`, 'blackrockking', `${k}wind`, s.wind * 0.98, Math.PI / 2, k],
        [`${k} early`, 'blackrockking', `>${k}wind|${k}`, s.strike * 0.3, 0.6, k],
        [`${k} end`, 'blackrockking', `>${k}wind|${k}`, s.strike, 0.6, k],
        [`${k} end side`, 'blackrockking', `>${k}wind|${k}`, s.strike, Math.PI / 2, k],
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
