/**
 * How every humanoid enemy holds its weapon: each one a real Monster driven through standing, walking, its windup and
 * its stroke, from the front and the side.
 *
 *   node agent-logs/weapon-grips/sheets.mjs [out-dir] [group,group]
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OUT = process.argv[2] || `${ROOT}agent-logs/weapon-grips/shots`;
const ONLY = (process.argv[3] || '').split(',').filter(Boolean);
mkdirSync(OUT, { recursive: true });
const M = (w, s) => [w, s];
const GROUPS = {
  orcs: { orcscout: M('windup', 'bite'), orcwarrior: M('windup', 'bite'), orcwarlock: M('windup', 'cast') },
  raiders: { darkelfscout: M('windup', 'bite'), darkelfrogue: M('windup', 'bite'), darkelfmage: M('windup', 'cast'), darkdwarfwarrior: M('windup', 'bite'), darkdwarfcannoneer: M('windup', 'cast'), darkdwarfhunter: M('windup', 'cast') },
  court: { darkelfblade: M('windO', 'strikeO'), darkelfhexer: M('windP', 'strikeP'), shadowguard: M('windS', 'strikeS'), darkprince: M('', '') },
  delve: { darkdwarfaxe: M('windO', 'strikeO'), darkdwarfbolt: M('windP', 'strikeP'), slagmaster: M('windS', 'strikeS'), blackrockking: M('', '') },
  pirates: { pirate: M('windO', 'strikeO'), corsair: M('windS', 'strikeS'), cursedpirate: M('windC', 'strikeC1'), drownedpirate: M('windG', 'strikeG'), gunner: M('windP', 'strikeP'), firstmate: M('windO', 'strikeO'), pirateking: M('', '') },
  giants: { cyclopsbrute: M('windO', 'strikeO'), cyclopshurler: M('windP', 'strikeP'), herdmaster: M('windS', 'strikeS'), stoneseer: M('windP', 'strikeP'), cyclopsking: M('', '') },
  cinder: { cinderthrall: M('windO', 'strikeO'), embercaster: M('windP', 'strikeP'), furnacewarden: M('windS', 'strikeS'), flamecaller: M('windP', 'strikeP'), magmalord: M('', '') },
  knights: { demonknight: M('', ''), holyknight: M('', ''), keepwarden: M('', '') },
  demons: { lesserdemon: M('', ''), greaterdemon: M('', '') },
  others: { grimthresh: M('', ''), yetiking: M('', ''), strawling: M('', '') },
  skillsMen: { pirateking: 'skills', darkprince: 'skills' },
  skillsGiants: { blackrockking: 'skills', cyclopsking: 'skills', magmalord: 'skills' },
  codex: Object.fromEntries('orcscout darkelfscout darkelfrogue darkelfblade shadowguard darkprince pirate gunner pirateking darkdwarfbolt slagmaster blackrockking herdmaster stoneseer flamecaller magmalord'.split(' ').map((t) => [t, 'codex'])),
};
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = 4400 + Math.floor(Math.random() * 300);
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
try {
  // One server, a page for each group: they draw at the same time.
  const sheet = async ([name, types]) => {
    const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
    page.on('pageerror', (e) => { bad++; console.error('page error:', e.message.slice(0, 300)); });
    await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
    await page.goto(`http://127.0.0.1:${port}/blank.html`);
    const { url, errs } = await page.evaluate(async (types) => {
      const THREE = await import('/node_modules/.vite/deps/three.js').catch(() => import('three'));
      const { Monster } = await import('/src/entities/monsters.js');
      const W = 270, H = 320;
      const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(W, H, false);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x3a4150);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8590a0, 2.6));
      const key = new THREE.DirectionalLight(0xffffff, 2.2);
      key.position.set(2, 4, 3);
      scene.add(key, new THREE.GridHelper(24, 48, 0x8a8f99, 0x5a6070));
      const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);
      const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : sink), apply: () => sink });
      const game = {
        scene, monsters: [], fx: sink, vfx: sink, audio: sink, hud: sink, shake() {}, spawnProjectile() {}, screenOf: () => [0, 0, false],
        world: { heightAt: () => 0, isWater: () => false, resolve: () => false, playable: () => true, clampToZone: (x, z) => [x, z], realm: 'over', canStep: () => true },
        player: { pos: { x: 0, y: 0, z: 30 }, dead: false }, time: 0,
      };
      const errs = new Set();
      const heights = new Map();
      const tall = (m) => {
        if (!heights.has(m.type)) heights.set(m.type, new THREE.Box3().setFromObject(m.obj).getSize(new THREE.Vector3()).y);
        return heights.get(m.type);
      };
      const { MONSTER_BUILDERS } = await import('/src/entities/monsters.js');
      const SK = { pirateking: (await import('/src/data/pirateKing.js')).PIRATE_KING_SKILLS, darkprince: (await import('/src/data/darkPrince.js')).DARK_PRINCE_SKILLS, blackrockking: (await import('/src/data/blackRock.js')).BLACK_ROCK_SKILLS, cyclopsking: (await import('/src/data/cyclopsKing.js')).CYCLOPS_KING_SKILLS, magmalord: (await import('/src/data/magmaLord.js')).MAGMA_LORD_SKILLS };
      const shot = (type, [w, s], state, at, ang) => {
        if (state === 'codex' || state === 'bust') {
          const { root, parts } = MONSTER_BUILDERS[type]();
          scene.add(root);
          const p = parts.head.getWorldPosition(new THREE.Vector3());
          const [y, d] = state === 'bust' ? [p.y + 0.2, 2.2] : [1, 5.4];
          cam.position.set(Math.sin(ang) * d, y + d * 0.12, Math.cos(ang) * d);
          cam.lookAt(0, y, 0);
          renderer.render(scene, cam);
          scene.remove(root);
          return;
        }
        const m = new Monster(game, type, 0, 0);
        m.atk = s;
        m.spawnT = 0; m.y = 0; m.yaw = m.prevYaw = 0;
        const root = m.obj;
        const step = (st, secs, spd) => { m.state = st; m.t = 0; for (let t = 0; t < secs; t += 1 / 60) { m.t += 1 / 60; m.z += spd / 60; m.animate(1 / 60, 12); } };
        try {
          step('idle', 0.6, 0);
          const h = Math.max(1.6, tall(m)) * 1.12;
          if (state === 'walk') step('chase', at, 2.6 * Math.max(1, m.baseScale * 0.8));
          else if (state === 'wind') step(w, at, 0);
          else if (state === 'strike') { step(w, 0.9, 0); step(s, at, 0); }
          root.position.set(0, 0, 0); root.rotation.y = 0;
          cam.position.set(Math.sin(ang) * h * 2.5, h * 0.62, Math.cos(ang) * h * 2.5);
          cam.lookAt(0, h * 0.5, 0);
        } catch (e) { errs.add(`${type} ${state}: ${e.message}`); }
        renderer.render(scene, cam);
        scene.remove(root);
      };
      const rows = Object.entries(types).map(([t, ws]) => {
        if (ws === 'codex') return [['codex', t, '', 'codex', 0, 0.65], ['front', t, '', 'codex', 0, 0], ['portrait', t, '', 'bust', 0, 0.15]].map(([l, ...a]) => [`${t} ${l}`, ...a]);
        if (ws === 'skills') return Object.keys(SK[t]).flatMap((k) => [[`${k} wind`, t, [`${k}wind`, k], 'wind', SK[t][k].wind * 0.98, -0.9], [`${k} end`, t, [`${k}wind`, k], 'strike', SK[t][k].strike * 0.9, -0.9]]);
        const r = [[`${t}`, 'idle', 0, 0.45], ['right side', 'idle', 0, -Math.PI / 2], ['left side', 'idle', 0, Math.PI / 2], ['walk', 'walk', 0.5, 0.5], ['walk side', 'walk', 0.9, -Math.PI / 2]];
        if (ws[0]) r.push([ws[0], 'wind', 0.55, -0.9], ['mid', 'strike', 0.06, -0.9], [ws[1], 'strike', 0.2, -0.9]);
        return r.map(([label, ...a]) => [label, t, ws, ...a]);
      });
      const out = Object.assign(document.createElement('canvas'), { width: Math.max(...rows.map((r) => r.length)) * W, height: rows.length * H });
      const c = out.getContext('2d');
      c.font = '15px sans-serif';
      rows.forEach((row, r) => row.forEach(([label, ...a], i) => { shot(...a); c.drawImage(canvas, i * W, r * H); c.fillStyle = '#fff'; c.fillText(label, i * W + 8, r * H + 20); }));
      renderer.dispose();
      return { url: out.toDataURL('image/jpeg', 0.86), errs: [...errs] };
    }, types);
    if (errs.length) { bad++; console.error(errs.join('\n')); }
    writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
    await page.close();
  };
  const [first, ...rest] = Object.entries(GROUPS).filter(([name]) => !ONLY.length || ONLY.includes(name));
  await sheet(first);
  const lanes = Array.from({ length: 3 }, async () => { while (rest.length) await sheet(rest.shift()); });
  await Promise.all(lanes);
  console.log(bad ? 'PROBLEMS' : 'ok');
} finally {
  await browser.close();
  await vite.close();
}
process.exit(bad ? 1 : 0);
