/**
 * Contact sheets of the demons of Hellmaw and the dead guard of the Tomb of Riddles: each close up beside an Orc
 * Warrior, at rest and through its stroke, and Malzagoth and Ankharet through every windup and stroke. Uses the game's
 * own builders and animation code on a plain stage.
 *
 *   node agent-logs/pit-sphinx/models.mjs [out-dir]   (ONLY=close,sizes,mobs,pittyrant,greatsphinx for part of it;
 *                                                      TYPES=hellbrute,... for some of the monsters)
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.argv[2] || `${ROOT}agent-logs/pit-sphinx/shots`;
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
  await page.goto(`http://127.0.0.1:${port}/admin/?only=${process.env.ONLY || ''}&types=${process.env.TYPES || ''}`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const sheets = await page.evaluate(async () => {
    const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => import('three'));
    const { MONSTER_BUILDERS } = await import('/src/entities/monsters.js');
    const { FAMILY_BY_TYPE } = await import('/src/entities/mobFamilies.js');
    const PT = await import('/src/data/pitTyrant.js');
    const GS = await import('/src/data/greatSphinx.js');
    const { addJoints } = await import('/src/entities/limbJoints.js');
    const SCALE = {
      hellbrute: PT.HELL_BRUTE_SCALE, hellcaller: PT.HELL_CALLER_SCALE, chainwarden: PT.CHAIN_WARDEN_SCALE, pittyrant: PT.PIT_TYRANT_SCALE,
      tombjackal: GS.TOMB_JACKAL_SCALE, embalmer: GS.EMBALMER_SCALE, sunvizier: GS.SUN_VIZIER_SCALE, greatsphinx: GS.GREAT_SPHINX_SCALE, orcwarrior: 1.16,
    };
    /** The Sphinx is as long as she is tall, twice over: the camera stands further off. */
    const WIDE = { greatsphinx: 2.6, pittyrant: 1.25 };
    const Q = new URLSearchParams(location.search);
    const ONLY = (Q.get('only') || 'close,sizes,mobs,pittyrant,greatsphinx').split(',');
    const TYPES = Q.get('types') ? Q.get('types').split(',') : null;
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
    const shot = (type, state, at, ang, atk = null, hp = 1, zoom = 1, look = 0.5, frame = 0) => {
      const model = addJoints(type, MONSTER_BUILDERS[type]());
      const obj = new THREE.Group();
      obj.add(model.root);
      const bs = SCALE[type] || 1;
      obj.scale.setScalar(bs);
      scene.add(obj);
      const m = { type, model, obj, state: 'idle', atk, hp, maxHp: 1, flash: 0, x: 0, y: 0, z: 0, yaw: 0, baseScale: bs, game: STUB, warn() {}, clearWarn() {} };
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
      else if (state.startsWith('>')) {
        // A stroke: play its windup through first, as the game does.
        const [w, s] = state.slice(1).split('|');
        run(w, 2);
        run(s, at);
      } else if (state !== 'idle') run(state, at);
      const h = 2.1 * (frame || bs * (WIDE[type] || 1));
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
    const pick = (list) => list.filter(([t]) => !TYPES || TYPES.includes(t));
    const PIT = [['hellbrute', 'ravager'], ['hellcaller', 'hellcaller'], ['chainwarden', 'chain-warden'], ['pittyrant', 'pit tyrant']];
    const TOMB = [['tombjackal', 'jackal'], ['embalmer', 'embalmer'], ['sunvizier', 'sun-vizier'], ['greatsphinx', 'sphinx']];
    // Close on each: the whole figure filling the frame, and the head.
    const close = ([t, label]) => {
      const [z, hz, hl] = t === 'greatsphinx' ? [1.55, 4.6, 0.8] : t === 'pittyrant' ? [1.9, 4.4, 0.66] : [2.1, 5.2, 0.76];
      if (t === 'greatsphinx') return [[`${label} lying`, t, 'idle', 0, 0.45, null, 1, 1.5, 0.3], [`${label} lying side`, t, 'idle', 0, Math.PI / 2, null, 1, 1.5, 0.3], [`${label} standing`, t, 'walk', 0.5, 0.5, null, 1, 1.3, 0.45], [`${label} standing side`, t, 'walk', 0.5, Math.PI / 2, null, 1, 1.3, 0.45], [`${label} back`, t, 'walk', 0.5, Math.PI - 0.6, null, 1, 1.3, 0.45], [`${label} head`, t, 'walk', 0.5, 0.3, null, 1, 3.4, 0.82], [`${label} head side`, t, 'walk', 0.5, 1.2, null, 1, 3.4, 0.82]];
      return [[label, t, 'idle', 0, 0.35, null, 1, z, 0.45], [`${label} side`, t, 'idle', 0, Math.PI / 2, null, 1, z, 0.45], [`${label} back`, t, 'idle', 0, Math.PI - 0.6, null, 1, z, 0.45], [`${label} head`, t, 'idle', 0, 0.4, null, 1, hz, hl], [`${label} head side`, t, 'idle', 0, Math.PI / 2, null, 1, hz, hl]];
    };
    if (ONLY.includes('close')) for (const [n, list] of [['closePit', PIT], ['closeTomb', TOMB]]) if (pick(list).length) out[n] = sheet(pick(list).map(close));
    if (ONLY.includes('sizes')) {
      const F = 5.6;
      const line = (list) => [['orc warrior', 'orcwarrior', 'idle', 0, 0.3, null, 1, 1, 0.5, F], ...list.map(([t, label]) => [label, t, 'idle', 0, 0.5, null, 1, 1, 0.5, F])];
      out.sizes = sheet([line(PIT), line(TOMB)]);
    }
    const rest = (t, label) => [[`${label} front`, t, 'idle', 0, 0.3], [`${label} 3/4`, t, 'idle', 0, 0.8], [`${label} side`, t, 'idle', 0, Math.PI / 2], [`${label} back`, t, 'idle', 0, Math.PI - 0.5], [`${label} walk`, t, 'walk', 0.5, 0.9]];
    const stroke = (t, label, w, s) => [[`${label} ${w}`, t, w, 0.6, 0.6], [`${label} ${w} side`, t, w, 0.6, -Math.PI / 2], [`${label} ${s}`, t, `>${w}|${s}`, 0.12, 0.6], [`${label} ${s} end`, t, `>${w}|${s}`, 0.3, 0.6], [`${label} walk side`, t, 'walk', 0.4, Math.PI / 2]];
    const STROKES = { hellbrute: ['windS', 'strikeS'], hellcaller: ['windP', 'strikeP'], chainwarden: ['windO', 'strikeO'], tombjackal: ['windS', 'strikeS'], embalmer: ['windP', 'strikeP'], sunvizier: ['windP', 'strikeP'] };
    if (ONLY.includes('mobs')) for (const [n, list] of [['mobsPit', PIT], ['mobsTomb', TOMB]]) {
      const some = pick(list).filter(([t]) => STROKES[t]);
      if (some.length) out[n] = sheet(some.flatMap(([t, label]) => [rest(t, label), stroke(t, label, ...STROKES[t])]));
    }
    for (const [t, label, skills] of [['pittyrant', 'tyrant', PT.PIT_TYRANT_SKILLS], ['greatsphinx', 'sphinx', GS.GREAT_SPHINX_SKILLS]]) {
      if (!ONLY.includes(t)) continue;
      out[t] = sheet([
        [[`${label} front`, t, 'idle', 0, 0], [`${label} 3/4`, t, 'idle', 0, 0.6], [`${label} walk`, t, 'walk', 0.5, 0.6], [`${label} walk side`, t, 'walk', 0.5, Math.PI / 2], [`${label} back`, t, 'walk', 0.8, Math.PI - 0.5], [`${label} enraged`, t, 'walk', 0.4, 0.6, null, 0.3]],
        ...Object.keys(skills).map((k) => {
          const s = skills[k];
          return [
            [`${k} wind 45%`, t, `${k}wind`, s.wind * 0.45, 0.6, k],
            [`${k} wind`, t, `${k}wind`, s.wind * 0.98, 0.6, k],
            [`${k} wind side`, t, `${k}wind`, s.wind * 0.98, Math.PI / 2, k],
            [`${k} early`, t, `>${k}wind|${k}`, s.strike * 0.3, 0.6, k],
            [`${k} end`, t, `>${k}wind|${k}`, s.strike, 0.6, k],
            [`${k} end side`, t, `>${k}wind|${k}`, s.strike, Math.PI / 2, k],
          ];
        }),
      ]);
    }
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
