/**
 * Contact sheets of Skyrend, the Tempest Gryphon, and the Stormfledgling beside an Orc Warrior on a plain stage,
 * using the game's own builders and animation code, and their triangle and mesh counts.
 *
 *   node agent-logs/aerie-art/models.mjs <tag> [out-dir]     (ONLY=close|game|states|fledge|above|menu for part of it)
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TAG = process.argv[2] || 'after';
const OUT = process.argv[3] || `${ROOT}agent-logs/aerie-art/shots`;
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4700 + Math.floor(Math.random() * 300);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, cacheDir: `${ROOT}.vite-aerie`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 225 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text().slice(0, 300)); });
  await page.route('**/blank.html', (r) => r.fulfill({ body: '<!doctype html><html><body></body></html>', contentType: 'text/html' }));
  await page.goto(`http://127.0.0.1:${port}/blank.html?only=${process.env.ONLY || ''}`, { waitUntil: 'domcontentloaded' });
  const res = await page.evaluate(async () => {
    const THREE = await import('/node_modules/.vite-aerie/deps/three.js').catch(() => import('/node_modules/three/build/three.module.js'));
    const { MONSTER_BUILDERS } = await import('/src/entities/monsters.js');
    const { FAMILY_BY_TYPE } = await import('/src/entities/mobFamilies.js');
    const { SKYREND_SKILLS } = await import('/src/data/skyrend.js');
    const SCALE = { skyrend: 2, stormfledgling: 1.4, orcwarrior: 1.16 };
    const ONLY = new URLSearchParams(location.search).get('only');
    const TW = 420;
    const TH = 340;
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
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x2b2f36 }));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor, new THREE.GridHelper(40, 40, 0x8a8f99, 0x4a4f58));
    const cam = new THREE.PerspectiveCamera(30, TW / TH, 0.1, 200);
    const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : sink), apply: () => sink });
    const STUB = { fx: sink, vfx: sink, audio: sink, world: sink, shake() {}, player: null };

    const place = (type, state, at, x = 0, yaw = 0, hp = 1) => {
      const model = MONSTER_BUILDERS[type]();
      const obj = new THREE.Group();
      obj.add(model.root);
      const bs = SCALE[type] || 1;
      obj.scale.setScalar(bs);
      obj.position.x = x;
      obj.rotation.y = yaw;
      scene.add(obj);
      const m = { type, model, obj, state: 'idle', atk: null, hp, maxHp: 1, flash: 0, x: 0, y: 0, z: 0, yaw: 0, baseScale: bs, game: null, warn() {}, clearWarn() {} };
      void STUB;
      const fam = FAMILY_BY_TYPE.get(type) || { animate: () => null };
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
      else if (state === 'dead') {
        const ease = (v) => v * v * (3 - 2 * v);
        for (let u = 0; u < at; u += 1 / 60) fam.dead(m, 1 / 60, { u, ease, side: 1, bs, dissolve: () => 0 });
        obj.position.x += x;
      } else if (state.startsWith('>')) {
        const [w, s] = state.slice(1).split('|');
        run(w, 2);
        run(s, at);
      } else if (state !== 'idle') run(state, at);
      return obj;
    };
    /** One picture: `who` is a list of [type, state, at, x, yaw, hp]; the camera at `ang` round `look`, `dist` away. */
    const shot = (who, ang, dist, lookY, elev = 0.12, lookX = 0, lookZ = 0) => {
      const objs = who.map((w) => place(...w));
      cam.position.set(lookX + Math.sin(ang) * dist, lookY + dist * elev, lookZ + Math.cos(ang) * dist);
      cam.lookAt(lookX, lookY, lookZ);
      renderer.render(scene, cam);
      objs.forEach((o) => scene.remove(o));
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
      return out.toDataURL('image/jpeg', 0.86);
    };
    const count = (type) => {
      const model = MONSTER_BUILDERS[type]();
      let tris = 0;
      let meshes = 0;
      model.root.traverse((o) => {
        if (!o.isMesh) return;
        meshes++;
        tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      });
      return { tris, meshes, parts: Object.keys(model.parts) };
    };
    const out = { counts: { skyrend: count('skyrend'), stormfledgling: count('stormfledgling'), orcwarrior: count('orcwarrior') }, sheets: {} };
    const S = 'skyrend';
    const F = 'stormfledgling';
    const O = 'orcwarrior';
    const PI = Math.PI;
    if (!ONLY || ONLY === 'close') {
      out.sheets.boss = sheet([
        [['skyrend 3/4', [[S, 'idle', 0]], 0.7, 22, 4, 0.14], ['side', [[S, 'idle', 0]], PI / 2, 22, 4, 0.1], ['back 3/4', [[S, 'idle', 0]], PI - 0.7, 22, 4, 0.2], ['front', [[S, 'idle', 0]], 0, 22, 4, 0.1]],
        [['head', [[S, 'idle', 0]], 0.7, 9, 7, 0.05, 0, 4], ['head side', [[S, 'idle', 0]], PI / 2, 9, 7, 0.03, 0, 4], ['forequarters', [[S, 'idle', 0]], 0.9, 12, 3, 0.1, 0, 2], ['hindquarters and tail', [[S, 'idle', 0]], PI - 1.0, 16, 3.5, 0.15, 0, -3]],
      ]);
    }
    if (!ONLY || ONLY === 'game') {
      // What a hunter sees: an orc, a fledgling and the gryphon in a row, from the height and distance of the follow camera.
      const row = [[O, 'idle', 0, -7, 0.3], [F, 'idle', 0, -4, 0.5], [S, 'idle', 0, 2, 0.6]];
      out.sheets.game = sheet([
        [['gameplay distance', row, 0.2, 30, 2.5, 0.45], ['gameplay, from behind', row, PI + 0.5, 30, 2.5, 0.45], ['beside an orc', [[O, 'idle', 0, -3.4, 0.4], [F, 'idle', 0, -1.2, 0.6], [F, 'idle', 0, 1.6, PI / 2]], 0.2, 13, 1.1, 0.2, -0.6]],
      ]);
    }
    if (!ONLY || ONLY === 'fledge') {
      out.sheets.fledge = sheet([
        [['fledgling 3/4', [[F, 'idle', 0]], 0.7, 6, 1, 0.2], ['side', [[F, 'idle', 0]], PI / 2, 6, 1, 0.1], ['back', [[F, 'idle', 0]], PI - 0.6, 6, 1, 0.25], ['front', [[F, 'idle', 0]], 0, 6, 1, 0.1]],
        [['hop', [[F, 'walk', 0.42]], 0.9, 6, 1, 0.2], ['peckwind', [[F, 'peckwind', 0.3]], 0.9, 6, 1, 0.2], ['gust', [[F, '>gustwind|gust', 0.1]], 0.6, 6, 1, 0.2], ['sparkwind', [[F, 'sparkwind', 0.4]], 0.9, 6, 1, 0.2]],
      ]);
    }
    if (!ONLY || ONLY === 'above') {
      // Round 2: as the follow camera sees them, 53 degrees down from 20 m: mostly backs, wing tops, crests and tails.
      const E = 1.31;
      out.sheets.above = sheet([
        [['game cam: facing the hunter', [[S, 'idle', 0], [O, 'idle', 0, -6, 0]], 0, 19, 2, E], ['from behind', [[S, 'idle', 0], [O, 'idle', 0, -6, 0]], PI, 19, 2, E], ['side on', [[S, 'idle', 0]], PI / 2, 19, 2, E], ['walking away', [[S, 'walk', 0.5]], PI - 0.6, 19, 2, E]],
        [['storm windup', [[S, 'stormwind', SKYREND_SKILLS.storm.wind * 0.9]], PI - 0.5, 22, 2, E], ['enraged (30% hp)', [[S, 'walk', 0.4, 0, 0, 0.3]], PI - 0.5, 19, 2, E], ['staggering', [[S, 'dead', 0.6]], PI - 0.5, 19, 2, E], ['dead', [[S, 'dead', 2.6]], 0.5, 19, 1.5, E]],
        [['fledglings and an orc', [[O, 'idle', 0, -2.4, 0.2], [F, 'idle', 0, -0.4, 0], [F, 'idle', 0, 1.8, PI]], 0, 7, 0.8, E], ['fledgling from behind', [[F, 'walk', 0.42]], PI - 0.4, 5, 0.6, E], ['sparkwind', [[F, 'sparkwind', 0.4]], PI - 0.4, 5, 0.6, E], ['dead', [[F, 'dead', 2.2]], 0.5, 5, 0.5, E]],
      ]);
    }
    if (!ONLY || ONLY === 'menu') {
      // The pictures the menus draw of them (the catalog's own stage).
      const { renderThumbNow } = await import('/src/ui/catalog.js');
      const cv = document.createElement('canvas');
      cv.width = 512;
      cv.height = 256;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#1a1d24';
      ctx.fillRect(0, 0, 512, 256);
      [S, F].forEach((id, i) => {
        const t = renderThumbNow({ kind: 'monster', id }, 256);
        if (typeof t === 'string') out.thumbUrl = (out.thumbUrl || []).concat(t);
        else if (t) ctx.drawImage(t, i * 256, 0, 256, 256);
      });
      out.sheets.menu = cv.toDataURL('image/jpeg', 0.9);
    }
    if (!ONLY || ONLY === 'states') {
      const keys = Object.keys(SKYREND_SKILLS);
      const rows = [[['walk', [[S, 'walk', 0.5]], 0.8, 24, 4, 0.14], ['walk side', [[S, 'walk', 0.8]], PI / 2, 24, 4, 0.1], ['enraged', [[S, 'walk', 0.4, 0, 0, 0.3]], 0.7, 24, 4, 0.14], ['dying', [[S, 'dead', 1.2]], 0.7, 24, 4, 0.14], ['dead', [[S, 'dead', 2.4]], 0.7, 24, 3, 0.3]]];
      for (let i = 0; i < keys.length; i += 1) {
        const k = keys[i];
        const s = SKYREND_SKILLS[k];
        rows.push([
          [`${k} wind`, [[S, `${k}wind`, s.wind * 0.98, 0, 0, k === 'tempest' ? 0.3 : 1]], 0.7, 30, 5, 0.14],
          [`${k} wind side`, [[S, `${k}wind`, s.wind * 0.98, 0, 0, k === 'tempest' ? 0.3 : 1]], PI / 2, 30, 5, 0.1],
          [`${k} early`, [[S, `>${k}wind|${k}`, s.strike * 0.3, 0, 0, k === 'tempest' ? 0.3 : 1]], 0.7, 30, 5, 0.14],
          [`${k} mid`, [[S, `>${k}wind|${k}`, s.strike * 0.6, 0, 0, k === 'tempest' ? 0.3 : 1]], PI / 2, 30, 5, 0.1],
          [`${k} end`, [[S, `>${k}wind|${k}`, s.strike, 0, 0, k === 'tempest' ? 0.3 : 1]], 0.7, 30, 5, 0.14],
        ]);
      }
      out.sheets.states = sheet(rows);
    }
    return out;
  });
  console.log(JSON.stringify(res.counts));
  for (const [name, url] of Object.entries(res.sheets)) {
    writeFileSync(`${OUT}/${TAG}-model-${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', `${OUT}/${TAG}-model-${name}.jpg`);
  }
} finally {
  await browser.close();
  await vite.close();
}
