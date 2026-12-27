// Contact sheets of the Bogling and Quagmaw, the Mire Hydra: at rest from every side, beside an Orc Warrior for size
// and shading, through each windup and strike, enraged and dying, on a plain stage and under the fen's dim light.
// Uses the game's own builders and animation code.   node agent-logs/fen-art/models.mjs <tag>
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');
const OUT = process.env.OUT || `${ROOT}/agent-logs/fen-art/shots`;
const TAG = process.argv[2] || 'models';
// The colour of the arena's water under the dim stage (round 1's was about 0x0b2020).
const WATER_COL = Number(process.env.WATER || 0x1c3a34);
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}/node_modules/vite/dist/node/index.js`);
const port = 4400 + Math.floor(Math.random() * 250);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}/vite.config.js`, cacheDir: `${ROOT}/.vite-fen`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text().slice(0, 300)); });
  await page.goto(`http://127.0.0.1:${port}/admin/`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const res = await page.evaluate(async (WATER_COL) => {
    const THREE = await import('/agent-logs/fen-art/three.js');
    const { MONSTER_BUILDERS } = await import('/src/entities/monsters.js');
    const { FAMILY_BY_TYPE } = await import('/src/entities/mobFamilies.js');
    const Q = { ...await import('/src/entities/quagmaw.js'), ...await import('/src/entities/bogling.js') };
    const { QUAGMAW_SKILLS } = await import('/src/data/quagmaw.js');
    const SCALE = { quagmaw: Q.QUAGMAW_SCALE, bogling: Q.BOGLING_SCALE, orcwarrior: 1.16 };
    const TW = 340;
    const TH = 300;
    const canvas = document.createElement('canvas');
    canvas.width = TW;
    canvas.height = TH;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(TW, TH, false);
    const scene = new THREE.Scene();
    const hemi = new THREE.HemisphereLight(0xffffff, 0x556070, 2.0);
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(2, 4, 3);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x2b2f36 }));
    floor.rotation.x = -Math.PI / 2;
    const grid = new THREE.GridHelper(40, 40, 0x8a8f99, 0x4a4f58);
    scene.add(hemi, key, floor, grid);
    const cam = new THREE.PerspectiveCamera(30, TW / TH, 0.1, 200);
    // Bright stage, or the fen's light: a dim green sky and one warm lantern.
    const light = (dim) => {
      scene.background = new THREE.Color(dim ? 0x0c1512 : 0x1a1d24);
      hemi.intensity = dim ? 0.75 : 2.0;
      hemi.color.set(dim ? 0x9fd6b6 : 0xffffff);
      key.intensity = dim ? 0.45 : 1.8;
      floor.material.color.set(dim === 'water' ? WATER_COL : dim ? 0x0f1a14 : 0x2b2f36);
      grid.visible = !dim;
    };
    const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : sink), apply: () => sink });
    const STUB = { fx: sink, vfx: sink, audio: sink, world: null, shake() {}, player: null };
    const make = (type, x = 0) => {
      const model = MONSTER_BUILDERS[type]();
      const obj = new THREE.Group();
      obj.add(model.root);
      const bs = SCALE[type] || 1;
      obj.scale.setScalar(bs);
      obj.position.x = x;
      const m = { type, model, obj, state: 'idle', atk: null, hp: 1, maxHp: 1, flash: 0, x: 0, y: 0, z: 0, yaw: 0, baseScale: bs, game: null, warn() {}, clearWarn() {}, home: { x: 0, z: 0 } };
      return m;
    };
    /** opts: state, at, ang, hp, r (camera distance), look [x, y, z], high (camera height), dim, orc, top (from above) */
    const shot = (type, o = {}) => {
      const m = make(type);
      m.hp = o.hp ?? 1;
      scene.add(m.obj);
      const fam = FAMILY_BY_TYPE.get(type);
      const run = (st, secs, spd = 0) => {
        m.state = st;
        for (let t = 0; t < secs; t += 1 / 60) {
          const r = fam.animate(m, 1 / 60, { spd, t: 3 + t, hk: 0, lookSm: 0, spawnS: 1, dist: 5, lat: 0, bank: 0 });
          m.model.root.position.y = r?.rootY || 0;
          m.model.root.rotation.x = r?.rootX || 0;
        }
      };
      const state = o.state || 'idle';
      run('idle', o.hp != null && o.hp < 0.5 ? 3.2 : 0.6);
      if (state === 'walk') run('chase', o.at || 0.5, 2.4 * m.baseScale);
      else if (state === 'dead') {
        const c = { u: 0, ease: (v) => v * v * (3 - 2 * v), side: 1, bs: m.baseScale, dissolve: () => 0, fl: {} };
        for (let u = 0; u < (o.at || 1); u += 1 / 60) { c.u = u; fam.dead(m, 1 / 60, c); }
      } else if (state.startsWith('>')) {
        const [w, s] = state.slice(1).split('|');
        run(w, 2);
        run(s, o.at);
      } else if (state !== 'idle') run(state, o.at || 0.5);
      let orc = null;
      if (o.orc) {
        orc = make('orcwarrior', o.orc);
        scene.add(orc.obj);
      }
      light(o.dim);
      const look = o.look || [0, 1, 0];
      const r = o.r || 6;
      const ang = o.ang ?? 0.5;
      if (o.game) cam.position.set(look[0] + Math.sin(o.game) * r * 0.605, look[1] + r * 0.796, look[2] + Math.cos(o.game) * r * 0.605);
      else if (o.top) cam.position.set(look[0], look[1] + r * 0.82, look[2] - r * 0.57);
      else cam.position.set(look[0] + Math.sin(ang) * r, look[1] + (o.high ?? r * 0.18), look[2] + Math.cos(ang) * r);
      cam.lookAt(...look);
      renderer.render(scene, cam);
      scene.remove(m.obj);
      if (orc) scene.remove(orc.obj);
      return canvas;
    };
    const sheet = (rows) => {
      const cols = Math.max(...rows.map((r) => r.length));
      const out = document.createElement('canvas');
      out.width = cols * TW;
      out.height = rows.length * TH;
      const ctx = out.getContext('2d');
      ctx.font = '14px sans-serif';
      rows.forEach((row, r) => row.forEach(([label, type, o], c) => {
        ctx.drawImage(shot(type, o), c * TW, r * TH);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, c * TW + 8, r * TH + 18);
      }));
      return out.toDataURL('image/jpeg', 0.86);
    };
    const B = { r: 5.2, look: [0, 0.5, 0.1] };
    const H = { r: 26, look: [0, 4, 0.5] };
    const out = {};
    out.bogling = sheet([
      [['bogling front', 'bogling', { ...B, ang: 0.25 }], ['3/4', 'bogling', { ...B, ang: 0.8 }], ['side', 'bogling', { ...B, ang: Math.PI / 2 }], ['back', 'bogling', { ...B, ang: Math.PI - 0.5 }], ['head', 'bogling', { r: 2.6, look: [0, 0.6, 0.7], ang: 0.6 }]],
      [['beside an orc warrior', 'bogling', { r: 9, look: [0.9, 0.9, 0], ang: 0.4, orc: 2 }], ['gameplay camera', 'bogling', { r: 13, look: [0.9, 0.5, 0], top: true, orc: 2 }], ['fen light', 'bogling', { ...B, ang: 0.7, dim: true }], ['fen light, gameplay', 'bogling', { r: 13, look: [0.9, 0.5, 0], top: true, orc: 2, dim: true }], ['walk', 'bogling', { ...B, ang: 1.1, state: 'walk', at: 0.4 }]],
      [['bitewind', 'bogling', { ...B, ang: 0.9, state: 'bitewind', at: 0.44 }], ['bite', 'bogling', { ...B, ang: 0.9, state: '>bitewind|bite', at: 0.1 }], ['slamwind', 'bogling', { ...B, ang: 1.2, state: 'slamwind', at: 0.68 }], ['slam', 'bogling', { ...B, ang: 1.2, state: '>slamwind|slam', at: 0.3 }], ['spitwind', 'bogling', { ...B, ang: 0.9, state: 'spitwind', at: 0.6 }]],
      [['spit', 'bogling', { ...B, ang: 0.9, state: '>spitwind|spit', at: 0.1 }], ['dead 0.4', 'bogling', { ...B, ang: 0.8, state: 'dead', at: 0.4 }], ['dead 0.8', 'bogling', { ...B, ang: 0.8, state: 'dead', at: 0.8 }], ['underside', 'bogling', { ...B, ang: 0.6, high: -1.6 }], ['top', 'bogling', { r: 4.2, look: [0, 0.4, 0], top: true }]],
    ]);
    out.quagmaw = sheet([
      [['quagmaw front', 'quagmaw', { ...H, ang: 0.15 }], ['3/4', 'quagmaw', { ...H, ang: 0.75 }], ['side', 'quagmaw', { r: 30, look: [0, 4, -1.5], ang: Math.PI / 2 }], ['back', 'quagmaw', { ...H, r: 30, ang: Math.PI - 0.5 }], ['left', 'quagmaw', { r: 30, look: [0, 4, -1.5], ang: -Math.PI / 2 + 0.3 }]],
      [['gator head', 'quagmaw', { r: 9, look: [0, 7.6, 4.8], ang: 0.9, high: 0.6 }], ['toad head', 'quagmaw', { r: 8, look: [3, 6.7, 3.6], ang: 0.9, high: 0.6 }], ['eel head', 'quagmaw', { r: 8.5, look: [-3.1, 7.4, 3.8], ang: -0.9, high: 0.6 }], ['heads front', 'quagmaw', { r: 14, look: [0, 7, 3.5], ang: 0.05, high: 0.4 }], ['back from above', 'quagmaw', { r: 22, look: [0, 3, -1], top: true }]],
      [['beside an orc warrior', 'quagmaw', { r: 30, look: [1.5, 4, 0], ang: 0.5, orc: 5.5 }], ['gameplay camera', 'quagmaw', { r: 30, look: [1, 2, 0], top: true, orc: 5.5 }], ['fen light', 'quagmaw', { ...H, ang: 0.7, dim: true }], ['fen light, gameplay', 'quagmaw', { r: 30, look: [1, 2, 0], top: true, orc: 5.5, dim: true }], ['walk', 'quagmaw', { ...H, ang: 1.0, state: 'walk', at: 0.7 }]],
      ...Object.keys(QUAGMAW_SKILLS).map((k) => {
        const s = QUAGMAW_SKILLS[k];
        const hp = s.rage ? 0.3 : 1;
        return [
          [`${k} wind`, 'quagmaw', { ...H, ang: 0.7, state: `${k}wind`, at: s.wind * 0.98, hp }],
          [`${k} wind side`, 'quagmaw', { ...H, ang: Math.PI / 2, state: `${k}wind`, at: s.wind * 0.98, hp }],
          [`${k} early`, 'quagmaw', { ...H, ang: 0.7, state: `>${k}wind|${k}`, at: s.strike * 0.3, hp }],
          [`${k} end`, 'quagmaw', { ...H, ang: 0.7, state: `>${k}wind|${k}`, at: s.strike, hp }],
          [`${k} end side`, 'quagmaw', { ...H, ang: Math.PI / 2, state: `>${k}wind|${k}`, at: s.strike, hp }],
        ];
      }),
      [['enraged', 'quagmaw', { ...H, ang: 0.7, hp: 0.3 }], ['enraged bite', 'quagmaw', { ...H, ang: 0.7, hp: 0.3, state: '>bitewind|bite', at: 0.5 }], ['dead 1.0', 'quagmaw', { ...H, ang: 0.7, state: 'dead', at: 1.0 }], ['dead 2.4', 'quagmaw', { ...H, ang: 0.7, state: 'dead', at: 2.4 }], ['underside', 'quagmaw', { ...H, ang: 0.5, high: -3 }]],
    ]);
    // The game's own follow camera (20 m out, pitched 0.92) over the arena's water, the hunter-sized orc beside her:
    // at rest, at the end of every windup, enraged, and dead. `game` is the side the camera is on (0 = in front).
    const GQ = { r: 26, look: [0, 1.5, 3], dim: 'water', orc: 6 };
    out['game-quagmaw'] = sheet([
      [['game camera, front', 'quagmaw', { ...GQ, game: 0.001 }], ['front left', 'quagmaw', { ...GQ, game: 0.9 }], ['side', 'quagmaw', { ...GQ, game: Math.PI / 2 }], ['behind', 'quagmaw', { ...GQ, game: Math.PI }], ['walk', 'quagmaw', { ...GQ, game: 0.5, state: 'walk', at: 0.7 }]],
      ...[Object.keys(QUAGMAW_SKILLS).slice(0, 5), Object.keys(QUAGMAW_SKILLS).slice(5)].map((ks) => ks.map((k) => {
        const s = QUAGMAW_SKILLS[k];
        return [`${k} wind`, 'quagmaw', { ...GQ, game: 0.4, state: `${k}wind`, at: s.wind * 0.98, hp: s.rage ? 0.3 : 1 }];
      })),
      [['enraged', 'quagmaw', { ...GQ, game: 0.001, hp: 0.3 }], ['enraged, left', 'quagmaw', { ...GQ, game: 0.9, hp: 0.3 }], ['dead 0.8', 'quagmaw', { ...GQ, game: 0.4, state: 'dead', at: 0.8 }], ['dead 1.6', 'quagmaw', { ...GQ, game: 0.4, state: 'dead', at: 1.6 }], ['dead 2.6', 'quagmaw', { ...GQ, game: 0.4, state: 'dead', at: 2.6 }]],
    ].filter((r) => r.length));
    const GB = { r: 20, look: [1.2, 0.5, 0.5], orc: 3 };
    out['game-bogling'] = sheet([
      [['game camera on water', 'bogling', { ...GB, game: 0.4, dim: 'water' }], ['from behind', 'bogling', { ...GB, game: 2.6, dim: 'water' }], ['walk', 'bogling', { ...GB, game: 1.2, dim: 'water', state: 'walk', at: 0.4 }], ['bitewind', 'bogling', { ...GB, game: 0.6, dim: 'water', state: 'bitewind', at: 0.44 }], ['dead 0.8', 'bogling', { ...GB, game: 0.6, dim: 'water', state: 'dead', at: 0.8 }]],
      [['close, from above', 'bogling', { r: 8, look: [0, 0.4, 0], game: 0.4, dim: 'water' }], ['close, behind', 'bogling', { r: 8, look: [0, 0.4, 0], game: 2.6, dim: 'water' }], ['slamwind', 'bogling', { r: 8, look: [0, 0.4, 0], game: 0.6, dim: 'water', state: 'slamwind', at: 0.68 }], ['spitwind', 'bogling', { r: 8, look: [0, 0.4, 0], game: 0.6, dim: 'water', state: 'spitwind', at: 0.6 }], ['bright stage', 'bogling', { r: 8, look: [0, 0.4, 0], game: 2.6 }]],
    ]);
    // The menu pictures (bestiary, trophies): the catalog's own subject and framing, its lights and tone mapping.
    {
      const { buildSubject } = await import('/src/ui/catalog.js');
      const PX = 512;
      const mc = document.createElement('canvas');
      mc.width = PX; mc.height = PX;
      const mr = new THREE.WebGLRenderer({ canvas: mc, antialias: true, alpha: true, preserveDrawingBuffer: true });
      mr.outputColorSpace = THREE.SRGBColorSpace;
      mr.toneMapping = THREE.AgXToneMapping;
      mr.toneMappingExposure = 1.05;
      mr.setClearColor(0x000000, 0);
      const ms = new THREE.Scene();
      ms.add(new THREE.HemisphereLight(0xffffff, 0x8a96ad, 1.25));
      const k1 = new THREE.DirectionalLight(0xfff2dc, 2.6); k1.position.set(3, 5, 4);
      const k2 = new THREE.DirectionalLight(0xb8d0ff, 0.9); k2.position.set(-4, 2, -3);
      ms.add(k1, k2);
      const mcam = new THREE.PerspectiveCamera(28, 1, 0.05, 200);
      const outc = document.createElement('canvas');
      outc.width = PX * 4; outc.height = PX * 2;
      const ctx = outc.getContext('2d');
      ctx.fillStyle = '#20242c';
      ctx.fillRect(0, 0, outc.width, outc.height);
      ['quagmaw', 'bogling'].forEach((id, row) => {
        const subject = buildSubject({ kind: 'monster', id }, false);
        [0, 1.6, 3.2, 4.7].forEach((turn, c) => {
          const vf = (mcam.fov * Math.PI) / 180;
          const dist = (subject.radius / Math.sin(vf / 2)) * 1.04;
          mcam.position.set(0, Math.sin(subject.pitch) * dist, Math.cos(subject.pitch) * dist);
          mcam.lookAt(0, 0, 0);
          subject.spin.rotation.y = subject.yaw + turn;
          ms.add(subject.spin);
          mr.render(ms, mcam);
          ms.remove(subject.spin);
          ctx.drawImage(mc, c * PX, row * PX);
        });
      });
      out.menu = outc.toDataURL('image/jpeg', 0.88);
    }
    const count = (type) => { const m = MONSTER_BUILDERS[type](); let meshes = 0; m.root.traverse((o) => { if (o.isMesh) meshes++; }); return { tris: m.tris, meshes }; };
    return { sheets: out, metrics: { quagmaw: count('quagmaw'), bogling: count('bogling') } };
  }, WATER_COL);
  console.log('METRICS', JSON.stringify(res.metrics));
  for (const [name, url] of Object.entries(res.sheets)) {
    writeFileSync(`${OUT}/${TAG}-sheet-${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
    console.log("wrote", name);
  }
} finally {
  await browser.close();
  await vite.close();
}
process.exit(0);
