/**
 * The five coliseums as the game draws them (same materials, tone curve, light and camera), without the rest of the
 * world. Run: ONLY=grand,crucible VIEWS=play,wide node agent-logs/pvp-coliseums/arenas.mjs [out-dir]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { ROOT, stage } from '../throne-instances/stage.mjs';

const OUT = process.argv[2] || `${ROOT}agent-logs/pvp-coliseums/shots`;
mkdirSync(OUT, { recursive: true });
const MODS = ['/src/data/arenas.js', '/src/engine/materials.js', '/src/world/arenas/arena.js', '/src/world/jungleModels.js', '/src/world/arcticModels.js', '/src/world/volcanicModels.js', '/src/world/models.js'];
const { page, close } = await stage(MODS, OUT, `only=${process.env.ONLY || 'grand,crucible,frostfang,verdant,gravehollow'}&views=${process.env.VIEWS || ''}&w=${process.env.W || 960}`);
try {
  const shots = await page.evaluate(async () => {
    const { KIT } = window;
    const THREE = KIT.three;
    const q = new URLSearchParams(location.search);
    const ONLY = q.get('only').split(',');
    const VIEWS = q.get('views') ? q.get('views').split(',') : null;
    const WW = Number(q.get('w'));
    const HH = Math.round(WW * 0.5625);
    const { ARENA_CENTRE: C, arenaById } = KIT['/src/data/arenas.js'];
    const MAT = KIT['/src/engine/materials.js'];
    const canvas = document.createElement('canvas');
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    r.setSize(WW, HH, false);
    r.toneMapping = THREE.AgXToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    const mats = { solid: MAT.toonMaterial({ vertexColors: true }), glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), window: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) };
    const J = KIT['/src/world/jungleModels.js'];
    const A = KIT['/src/world/arcticModels.js'];
    const Vc = KIT['/src/world/volcanicModels.js'];
    const models = {
      jungle: { ferns: J.buildFerns(), bigLeaves: J.buildBigLeaves(), orchids: J.buildOrchids(), heliconia: J.buildHeliconia(), broadleaf: J.buildBroadleaf(), lotus: J.buildLotus() },
      arctic: { snowMounds: [1, 2, 3].map((s) => A.buildSnowMound(s)), iceClusters: [1, 2, 3].map((s) => A.buildIceCluster(s, 1)), frostPines: [1, 2, 3].map((s) => A.buildFrostPine(s, 5, 6)) },
      volcanic: { rocks: [1, 2, 3].map((s) => Vc.buildBasaltRock(s)), skulls: [1, 2].map((s) => Vc.buildSkullPile(s)) },
    };
    const out = {};
    const info = {};
    for (const id of ONLY) {
      const time = { value: 41.3 };
      const t0 = performance.now();
      const built = KIT['/src/world/arenas/arena.js'].buildArena({ mats, models }, arenaById(id), time, { value: Number(q.get('cheer') || 0) });
      info[`${id} build ms`] = Math.round(performance.now() - t0);
      info[`${id} crowd`] = built.crowd;
      const heavy = {};
      built.group.traverse((o) => { if (o.geometry) { const n = ((o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); heavy[o.name] = (heavy[o.name] || 0) + Math.round(n); } });
      info[`${id} tris`] = Object.entries(heavy).sort((a, b) => b[1] - a[1]).slice(0, 7).map((e) => e.join(' ')).join(', ');
      const scene = new THREE.Scene();
      scene.add(built.group);
      const M = built.mood;
      scene.fog = new THREE.Fog(M.fog, M.near, M.far);
      scene.background = new THREE.Color(M.bg);
      scene.add(new THREE.HemisphereLight(M.sky, M.ground, M.hemi), new THREE.AmbientLight(0xc8d4e8, 0.22));
      const sun = new THREE.DirectionalLight(M.sun, M.sunI);
      sun.castShadow = true;
      sun.shadow.mapSize.set(3072, 3072);
      Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 140 });
      sun.shadow.bias = -0.0004;
      sun.shadow.normalBias = 0.04;
      scene.add(sun, sun.target);
      const torches = [0, 1, 2].map(() => new THREE.PointLight(0xffffff, 0, 9, 1.6));
      scene.add(...torches);
      // Stand-ins the size of a hunter, one in each colour.
      const who = [0xd8483c, 0x3f7fe0].map((color) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.05, 4, 10), MAT.toonMaterial({ color })); m.castShadow = true; scene.add(m); return m; });
      const cam = new THREE.PerspectiveCamera(38, WW / HH, 0.3, 240);
      const shoot = (name, lx, lz, { yaw = 0, pitch = 0.92, dist = 20, look = 1.2 } = {}) => {
        if (VIEWS && !VIEWS.some((v) => name.includes(v))) return;
        const at = new THREE.Vector3(C.x + lx, C.y + look, C.z + lz);
        cam.position.set(at.x + Math.sin(yaw) * Math.cos(pitch) * dist, at.y + Math.sin(pitch) * dist, at.z + Math.cos(yaw) * Math.cos(pitch) * dist);
        cam.lookAt(at);
        who[0].position.set(C.x + lx, C.y + 0.86, C.z + lz);
        who[1].position.set(C.x + lx * 0.6 + 2.6, C.y + 0.86, C.z + lz - 4);
        sun.target.position.copy(at);
        sun.position.copy(at).add(new THREE.Vector3(...M.dir).normalize().multiplyScalar(60));
        const near = built.lights.map((s) => ({ s, d: (s.x - at.x) ** 2 + (s.z - at.z) ** 2 })).filter((e) => e.d < 400).sort((x, y) => x.d - y.d);
        torches.forEach((l, i) => { l.intensity = near[i] ? 4.4 : 0; if (near[i]) { l.position.set(near[i].s.x, near[i].s.y + 0.2, near[i].s.z); l.color.set(near[i].s.color); } });
        r.render(scene, cam);
        info[`${id}-${name}`] = `${r.info.render.triangles} tris ${r.info.render.calls} calls`;
        out[`${id}-${name}`] = canvas.toDataURL('image/jpeg', 0.86);
      };
      shoot('play1', 0, 14.5);
      shoot('play2', 4, 5);
      shoot('low', -3, 12, { pitch: 0.3, dist: 15, yaw: 0.35, look: 1.8 });
      shoot('wide', 0, 2, { pitch: 0.62, dist: 46, yaw: 0.4, look: 0 });
      shoot('stand', 9, -4, { pitch: 0.1, dist: 11, yaw: 1.2, look: 3.2 });
      shoot('gate', 0, 9, { pitch: 0.16, dist: 9, yaw: Math.PI, look: 2.6 });
      shoot('gateway', 0, 15, { pitch: 0.1, dist: 8.5, yaw: Math.PI, look: 3 });
      shoot('lords', 13, 0, { pitch: 0.12, dist: 11, yaw: -Math.PI / 2, look: 3.4 });
      shoot('sky', -4, 6, { pitch: -0.12, dist: 9, yaw: 0.6, look: 5 });
      shoot('top', 0, 0, { pitch: 1.55, dist: 62 });
      // The picture on the sign-up board and the reveal (public/coliseums): the ground alone.
      for (const m of who) m.visible = false;
      cam.fov = 60;
      cam.updateProjectionMatrix();
      shoot('card', 0, -1.5, { pitch: 0.36, dist: 19.4, yaw: 0.5, look: 1.6 });
      cam.fov = 38;
      cam.updateProjectionMatrix();
      for (const m of who) m.visible = true;
    }
    return { out, info };
  });
  for (const [k, v] of Object.entries(shots.info)) console.log(k, v);
  for (const [k, v] of Object.entries(shots.out)) writeFileSync(`${OUT}/${k}.jpg`, Buffer.from(v.split(',')[1], 'base64'));
} finally {
  await close();
}
