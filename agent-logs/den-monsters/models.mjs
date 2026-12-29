/**
 * Portraits of the monsters of eight dens (the Ironhide Hollow, the Titan's Fold, the Emberdeep, the Drowned Grotto, the
 * Antlered Barrow, the Sunken Belfry, the Volcano Den and the Budge Nest), one picture a file, on a plain
 * stage beside an Orc Warrior under the same light. Uses the game's own builders and animation code.
 *
 *   ONLY=cyclopsbrute,varkarn VIEWS=front,back,head node agent-logs/den-monsters/models.mjs [out-dir]
 *
 * ROOT shoots another checkout (the old models), SIZE is the tile's width, POSE plays `wind|strike:seconds`.
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = (process.env.ROOT || fileURLToPath(new URL('../..', import.meta.url))).replace(/\/?$/, '/');
const OUT = process.argv[2] || `${ROOT}agent-logs/den-monsters/shots`;
mkdirSync(OUT, { recursive: true });
const ALL = ['cyclopsbrute', 'cyclopshurler', 'herdmaster', 'stoneseer', 'cyclopsking', 'cinderthrall', 'embercaster', 'furnacewarden', 'flamecaller', 'magmalord', 'tuskbeetle', 'varkarn', 'grandiose', 'morrowgaunt', 'gloamhound', 'bellwarden', 'shellscuttler', 'budgedragon', 'lavabudgedragon', 'giantbudgedragon', 'volcanum'];
const TYPES = process.env.ONLY?.split(',') || ALL;
const VIEWS = process.env.VIEWS?.split(',') || ['front', 'side', 'back', 'head'];
const SIZE = +(process.env.SIZE || 640);
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const { createServer } = await import(`${ROOT}node_modules/vite/dist/node/index.js`);
const port = +(process.env.PORT || 4700 + Math.floor(Math.random() * 200));
const vite = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.js`, logLevel: 'error', cacheDir: `${process.env.TMPDIR || '/tmp'}/mg-den-monsters-${port}`, server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null, fs: { strict: false } } });
await vite.listen();
const browser = await chromium.launch({ args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on('pageerror', (e) => console.error('page error:', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text().slice(0, 300)); });
  // Any small file from the dev server will do for a stage: the page only has to be of the same origin.
  await page.goto(`http://127.0.0.1:${port}/src/data/varkarn.js`);
  await page.evaluate(async (SIZE) => {
    // The same copy of three.js the game's own modules load, wherever the dev server keeps it.
    const three = (await (await fetch('/src/entities/monsters.js')).text()).match(/from "([^"]*three\.js[^"]*)"/)[1];
    const THREE = await import(three);
    const { MONSTER_BUILDERS } = await import('/src/entities/monsters.js');
    const { FAMILY_BY_TYPE } = await import('/src/entities/mobFamilies.js');
    const CK = await import('/src/data/cyclopsKing.js');
    const ML = await import('/src/data/magmaLord.js');
    const { VARKARN_SCALE } = await import('/src/entities/varkarn.js');
    const { TUSKBEETLE_SCALE } = await import('/src/entities/tuskBeetle.js');
    const { buildBeetleMount } = await import('/src/entities/beetleMount.js');
    const MM = await import('/src/entities/morrowgaunt.js');
    const { GLOAMHOUND_SCALE } = await import('/src/entities/gloamhound.js');
    const BM = await import('/src/entities/bellwardenModel.js');
    const { SHELLSCUTTLER_SCALE } = await import('/src/entities/shellscuttler.js');
    const { TIDE_DEN } = await import('/src/data/tideDen.js');
    const SCALE = {
      cyclopsbrute: CK.CYCLOPS_BRUTE_SCALE, cyclopshurler: CK.CYCLOPS_HURLER_SCALE, herdmaster: CK.HERDMASTER_SCALE, stoneseer: CK.STONESEER_SCALE, cyclopsking: CK.CYCLOPS_KING_SCALE,
      cinderthrall: ML.CINDER_THRALL_SCALE, embercaster: ML.EMBER_CASTER_SCALE, furnacewarden: ML.FURNACE_WARDEN_SCALE, flamecaller: ML.FLAMECALLER_SCALE, magmalord: ML.MAGMA_LORD_SCALE,
      varkarn: VARKARN_SCALE, tuskbeetle: TUSKBEETLE_SCALE, battlebeetle: 1,
      grandiose: TIDE_DEN.scale, morrowgaunt: MM.MORROW_SCALE, gloamhound: GLOAMHOUND_SCALE, bellwarden: BM.BELLWARDEN_SCALE, shellscuttler: SHELLSCUTTLER_SCALE,
      budgedragon: 1, lavabudgedragon: 1.45, giantbudgedragon: 2.7, volcanum: 2.7,
    };
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x232830);
    scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x4a4038, 1.9));
    const sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun, sun.target);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshLambertMaterial({ color: 0x4c4a48 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
    const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : sink), apply: () => sink });
    const STUB = { fx: sink, vfx: sink, audio: sink, world: sink, shake() {}, player: null };
    const stand = (type, pose, x = 0) => {
      // The battle beetle a hunter rides.
      const model = type === 'battlebeetle' ? buildBeetleMount() : MONSTER_BUILDERS[type]();
      const obj = new THREE.Group();
      obj.add(model.root);
      const bs = SCALE[type] || 1;
      obj.scale.setScalar(bs);
      obj.position.x = x;
      scene.add(obj);
      model.root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      const m = { type, model, obj, state: 'idle', atk: pose?.atk || null, hp: 1, maxHp: 1, flash: 0, x: 0, y: 0, z: 0, yaw: 0, yawRate: 0, baseScale: bs, game: STUB, warn() {}, clearWarn() {} };
      const fam = FAMILY_BY_TYPE.get(type) || { animate: () => null };
      const run = (st, secs, spd = 0) => {
        m.state = st;
        for (let t = 0; t < secs; t += 1 / 60) {
          m.t = t;
          const r = fam.animate(m, 1 / 60, { spd, t: 3 + t, hk: 0, lookSm: 0, spawnS: 1, dist: 5, lat: 0, bank: 0 });
          model.root.position.y = r?.rootY || 0;
          model.root.rotation.x = r?.rootX || 0;
        }
      };
      run('idle', 0.6);
      if (pose?.walk) run('chase', pose.walk, 3.2 * bs);
      for (const [st, secs] of pose?.play || []) run(st, secs);
      // The water dragon is far longer than any picture is wide: he lies in a curl.
      if (type === 'grandiose') model.parts.segs.forEach((s, i) => { s.rotation.y = i ? 0.42 : 0; });
      obj.userData.parts = model.parts;
      return obj;
    };
    // How each view looks at the model: round it, up it, and how much of it fills the frame.
    const LOOK = { front: [0.42, 0.52, 1], side: [Math.PI / 2, 0.52, 1], left: [-0.7, 0.52, 1], back: [Math.PI - 0.55, 0.52, 1], head: [0.42, 0.8, 0.36], headside: [1.35, 0.8, 0.36], torso: [0.3, 0.6, 0.5], legs: [0.5, 0.2, 0.5], above: [0.3, 0.5, 1.5], hand: [1.2, 0.5, 0.4], size: [0.3, 0.5, 1.25] };
    /** The part a `head` picture is of, for bodies whose head is not simply their top. */
    const FACE = { grandiose: (p) => p.head, morrowgaunt: (p) => p.jaw, gloamhound: (p) => p.head, bellwarden: (p) => p.head, shellscuttler: (p) => p.head, budgedragon: (p) => p.head, lavabudgedragon: (p) => p.head, giantbudgedragon: (p) => p.head, volcanum: (p) => p.head };
    window.shoot = (type, view, pose) => {
      const obj = stand(type, pose);
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      const orc = view === 'size' ? stand('orcwarrior', null, -(size.x * 0.5 + 1.1)) : null;
      const [ang, up, fill] = LOOK[view];
      const long = size.z > size.y * 1.15;
      const wide = Math.max(size.x, size.z) > size.y * 1.15;
      const [w, t] = wide ? [SIZE, Math.round(SIZE * 0.8)] : [SIZE, Math.round(SIZE * 1.18)];
      renderer.setSize(w, t, false);
      cam.aspect = w / t;
      cam.updateProjectionMatrix();
      const mid = box.getCenter(new THREE.Vector3());
      const close = view === 'head' || view === 'headside';
      // Two wear so much on their heads that the face sits lower.
      const face = view === 'head' && { cyclopsking: 0.7, magmalord: 0.69 }[type];
      const at = new THREE.Vector3(mid.x, close || view === 'hand' || view === 'torso' || view === 'legs' ? size.y * (face || up) : mid.y, mid.z);
      const head = FACE[type] && close && new THREE.Box3().setFromObject(obj.children[0] && FACE[type](obj.userData.parts));
      if (head) head.getCenter(at);
      else if (long && close) at.set(mid.x, size.y * 0.55, box.max.z - size.z * 0.2);
      // How far off the whole of it, or of its head, fits the picture.
      const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
      const right = new THREE.Vector3(dir.z, 0, -dir.x);
      const tan = Math.tan((cam.fov * Math.PI) / 360);
      let d = 0;
      const b = head || box;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        const v = new THREE.Vector3(x, y, z).sub(at);
        d = Math.max(d, Math.abs(v.dot(right)) / (tan * cam.aspect) + v.dot(dir), Math.abs(v.y) / tan + v.dot(dir));
      }
      d *= head ? (type === 'morrowgaunt' ? 2.1 : 1.02) : fill * (wide ? 0.94 : 1.04);
      const rise = view === 'above' ? 0.95 : 0.16;
      cam.position.set(at.x + Math.sin(ang) * d * Math.cos(rise), at.y + d * Math.sin(rise), at.z + Math.cos(ang) * d * Math.cos(rise));
      cam.lookAt(at);
      sun.position.set(at.x + size.y * 1.4 * Math.sin(ang + 0.7), at.y + size.y * 2, at.z + size.y * 1.6 * Math.cos(ang + 0.7));
      sun.target.position.copy(at);
      const r = Math.max(size.x, size.y, size.z);
      Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: r * 6 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = -0.0015;
      sun.shadow.normalBias = 0.02;
      renderer.render(scene, cam);
      scene.remove(obj);
      if (orc) scene.remove(orc);
      return canvas.toDataURL('image/jpeg', 0.92);
    };
  }, SIZE);
  // POSE: `chase:0.4` walks; `windS:0.6` holds a windup; `windS:2|strikeS:0.15` strikes; `@slam` first names the boss's skill.
  let pose = null;
  if (process.env.POSE) {
    const [body, atk] = process.env.POSE.split('@');
    pose = { atk, play: body.split('|').map((p) => [p.split(':')[0], +p.split(':')[1]]) };
    if (body.startsWith('chase')) pose = { walk: +body.split(':')[1] };
  }
  const tag = process.env.TAG ? `-${process.env.TAG}` : '';
  for (const type of TYPES) for (const view of VIEWS) {
    const url = await page.evaluate(([t, v, p]) => window.shoot(t, v, p), [type, view, pose]);
    writeFileSync(`${OUT}/${type}-${view}${tag}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('wrote', TYPES.length * VIEWS.length, 'pictures to', OUT);
} finally {
  await browser.close();
  await vite.close();
}
