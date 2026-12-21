/**
 * Contact sheets of the Blacktide Cove crew: each model at rest from the front, the side and the back, and the
 * Pirate King through every windup and stroke. Uses the game's own builders and animation code on a plain stage.
 *
 *   node agent-logs/pirate-cove/models.mjs [out-dir]
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.argv[2] || `${ROOT}agent-logs/pirate-cove/shots`;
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
    const { PIRATE_KING_SKILLS, PIRATE_KING_SCALE, CORSAIR_SCALE, DROWNED_SCALE, GUNNER_SCALE, FIRST_MATE_SCALE } = await import('/src/data/pirateKing.js');
    const SCALE = { pirateking: PIRATE_KING_SCALE, corsair: CORSAIR_SCALE, drownedpirate: DROWNED_SCALE, gunner: GUNNER_SCALE, firstmate: FIRST_MATE_SCALE };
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
    const shot = (type, state, at, ang, atk = null, hp = 1) => {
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
      cam.position.set(Math.sin(ang) * h * 3.4, h * 0.62, Math.cos(ang) * h * 3.4);
      cam.lookAt(0, h * 0.5, 0);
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
    // The second watch: the gunner and the First Mate, at rest and through their strokes.
    out.newCrew = sheet([
      [['gunner front', 'gunner', 'idle', 0, 0.5], ['gunner side', 'gunner', 'idle', 0, Math.PI / 2], ['gunner back', 'gunner', 'idle', 0, Math.PI - 0.5], ['gunner walk', 'gunner', 'walk', 0.5, 0.9], ['gunner left', 'gunner', 'idle', 0, -Math.PI / 2]],
      [['gunner windP', 'gunner', 'windP', 0.7, 0.6], ['gunner windP side', 'gunner', 'windP', 0.7, -Math.PI / 2], ['gunner strikeP', 'gunner', '>windP|strikeP', 0.08, 0.6], ['gunner strikeP side', 'gunner', '>windP|strikeP', 0.08, -Math.PI / 2], ['gunner strikeP end', 'gunner', '>windP|strikeP', 0.3, 0.6]],
      [['mate front', 'firstmate', 'idle', 0, 0.3], ['mate side', 'firstmate', 'idle', 0, Math.PI / 2], ['mate back', 'firstmate', 'idle', 0, Math.PI - 0.5], ['mate walk', 'firstmate', 'walk', 0.5, 0.9], ['mate left', 'firstmate', 'idle', 0, -Math.PI / 2]],
      [['mate windO', 'firstmate', 'windO', 0.55, 0.6], ['mate strikeO', 'firstmate', '>windO|strikeO', 0.15, 0.6], ['mate strikeO end', 'firstmate', '>windO|strikeO', 0.3, 0.6], ['mate windO side', 'firstmate', 'windO', 0.55, Math.PI / 2], ['corsair for size', 'corsair', 'idle', 0, 0.3]],
    ]);
    if (ONLY === 'new') return out;
    out.crew = sheet(['pirate', 'corsair', 'cursedpirate', 'drownedpirate'].map((t) => [
      [`${t} front`, t, 'idle', 0, 0.5],
      [`${t} side`, t, 'idle', 0, Math.PI / 2],
      [`${t} back`, t, 'idle', 0, Math.PI - 0.5],
      [`${t} walk`, t, 'walk', 0.5, 0.9],
    ]));
    out.king = sheet([
      [['king front', 'pirateking', 'idle', 0, 0], ['king 3/4', 'pirateking', 'idle', 0, 0.6], ['king side', 'pirateking', 'idle', 0, Math.PI / 2], ['king back', 'pirateking', 'idle', 0, Math.PI - 0.5], ['king left', 'pirateking', 'idle', 0, -Math.PI / 2]],
      [['walk a', 'pirateking', 'walk', 0.35, 0.7], ['walk b', 'pirateking', 'walk', 0.7, 0.7], ['walk side', 'pirateking', 'walk', 0.5, Math.PI / 2], ['enraged', 'pirateking', 'walk', 0.4, 0.6, null, 0.3], ['recover', 'pirateking', '>cleavewind|cleave', 0.5, 0.6]],
    ]);
    const skills = Object.keys(PIRATE_KING_SKILLS);
    out.kingSkills = sheet(skills.map((k) => {
      const s = PIRATE_KING_SKILLS[k];
      return [
        [`${k} wind`, 'pirateking', `${k}wind`, s.wind, 0.6, k],
        [`${k} wind side`, 'pirateking', `${k}wind`, s.wind, Math.PI / 2, k],
        [`${k} early`, 'pirateking', `>${k}wind|${k}`, s.strike * 0.3, 0.6, k],
        [`${k} end`, 'pirateking', `>${k}wind|${k}`, s.strike, 0.6, k],
        [`${k} end side`, 'pirateking', `>${k}wind|${k}`, s.strike, Math.PI / 2, k],
      ];
    }));
    out.crewAttacks = sheet([
      [['pirate windO', 'pirate', 'windO', 0.55, 0.6], ['pirate strikeO', 'pirate', '>windO|strikeO', 0.3, 0.6], ['corsair windS', 'corsair', 'windS', 0.55, 0.6], ['corsair strikeS', 'corsair', '>windS|strikeS', 0.3, 0.6]],
      [['cursed windC', 'cursedpirate', 'windC', 0.55, 0.6], ['cursed strikeC1', 'cursedpirate', '>windC|strikeC1', 0.3, 0.6], ['drowned windG', 'drownedpirate', 'windG', 0.55, 0.6], ['drowned strikeG', 'drownedpirate', '>windG|strikeG', 0.3, 0.6]],
    ]);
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
