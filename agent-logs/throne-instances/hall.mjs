/**
 * The two throne halls as the game draws them (same materials, tone curve, den light and camera), without the rest of
 * the world. Run: ONLY=dawn,hell VIEWS=play,boss node agent-logs/throne-instances/hall.mjs [out-dir]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { ROOT, stage } from './stage.mjs';

const OUT = process.argv[2] || `${ROOT}agent-logs/throne-instances/shots`;
mkdirSync(OUT, { recursive: true });
const MODS = ['/src/data/throneHalls.js', '/src/engine/materials.js', '/src/world/throneHall.js', '/src/world/throneProps.js', '/src/world/holyCastle.js', '/src/world/demonFortress.js', '/src/world/volcanicModels.js', '/src/entities/throneLordModels.js', '/src/entities/throneGuards.js'];
const { page, close } = await stage(MODS, OUT, `only=${process.env.ONLY || 'dawn,hell'}&views=${process.env.VIEWS || ''}&w=${process.env.W || 960}`);
try {
  const shots = await page.evaluate(async () => {
    const { KIT } = window;
    const THREE = KIT.three;
    const q = new URLSearchParams(location.search);
    const ONLY = q.get('only').split(',');
    const VIEWS = q.get('views') ? q.get('views').split(',') : null;
    const WW = Number(q.get('w'));
    const HH = Math.round(WW * 0.5625);
    const { DAWN_THRONE, HELL_THRONE } = KIT['/src/data/throneHalls.js'];
    const MAT = KIT['/src/engine/materials.js'];
    const canvas = document.createElement('canvas');
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    r.setSize(WW, HH, false);
    r.toneMapping = THREE.AgXToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    const t0 = performance.now();
    const atlas = MAT.buildAtlas();
    const mats = {
      terrain: MAT.patchTerrainGlow(MAT.toonMaterial({ map: atlas.texture, vertexColors: true })), solid: MAT.toonMaterial({ vertexColors: true }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), window: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    };
    const HC = KIT['/src/world/holyCastle.js'];
    const DF = KIT['/src/world/demonFortress.js'];
    const VM = KIT['/src/world/volcanicModels.js'];
    const models = { keeps: { holy: { fountain: HC.buildHolyFountain(7), statue: HC.buildHolyStatue(9) }, demon: { fountain: DF.buildDemonFountain(7), statue: DF.buildDemonStatue(9) } }, volcanic: { brazierHoly: [VM.buildBrazier(2, true)], brazierDemon: [VM.buildBrazier(1, false)] } };
    const out = {};
    const info = {};
    for (const [tag, V, make] of [['dawn', DAWN_THRONE, 'buildDawnThrone'], ['hell', HELL_THRONE, 'buildHellThrone']]) {
      if (!ONLY.includes(tag)) continue;
      const world = { mats, models, circle() {}, box() {}, lightSpots: [], group: new THREE.Group(), heightAt: () => 2 };
      const den = KIT['/src/world/throneHall.js'][make](world);
      const a = performance.now();
      den.prepare();
      info[`${tag} build ms`] = Math.round(performance.now() - a);
      den.group.visible = true;
      const scene = new THREE.Scene();
      scene.add(den.group);
      const sky = {};
      den.update(0.016, null, { sky });
      const mood = sky.denMood;
      scene.fog = new THREE.Fog(mood.fog, mood.near, mood.far);
      scene.background = new THREE.Color(mood.bg);
      scene.add(new THREE.HemisphereLight(mood.sky, mood.ground, mood.hemi));
      const sun = new THREE.DirectionalLight(mood.sun, mood.sunI);
      scene.add(sun, sun.target);
      const torches = [0, 1, 2].map(() => new THREE.PointLight(0xffffff, 0, 9, 1.6));
      scene.add(...torches);
      const lord = KIT['/src/entities/throneLordModels.js'];
      void lord;
      const cam = new THREE.PerspectiveCamera(42, WW / HH, 0.1, 400);
      const shoot = (name, lx, lz, { yaw = Math.PI * 0.08, pitch = 0.92, dist = 20, look = 1.3 } = {}) => {
        if (VIEWS && !VIEWS.some((v) => name.includes(v))) return;
        const px = V.ox + lx;
        const pz = V.oz + lz;
        const at = new THREE.Vector3(px, V.floor + look, pz);
        cam.position.set(at.x + Math.sin(yaw) * Math.cos(pitch) * dist, Math.max(8.2, at.y + Math.sin(pitch) * dist), at.z + Math.cos(yaw) * Math.cos(pitch) * dist);
        cam.lookAt(at);
        sun.position.set(px + 20, 50, pz + 24);
        sun.target.position.copy(at);
        const near = den.lights.map((s) => ({ s, d: (s.x - px) ** 2 + (s.z - pz) ** 2 })).filter((e) => e.d < 400).sort((x, y) => x.d - y.d);
        torches.forEach((l, i) => { l.intensity = near[i] ? 4.4 : 0; if (near[i]) { l.position.set(near[i].s.x, near[i].s.y + 0.2, near[i].s.z); l.color.set(near[i].s.color); } });
        r.render(scene, cam);
        info[`${tag}-${name}`] = `${r.info.render.triangles} tris ${r.info.render.calls} calls`;
        out[`${tag}-${name}`] = canvas.toDataURL('image/jpeg', 0.85);
      };
      const free = { yaw: 0.12, pitch: 0.2, dist: 13, look: 2.4 };
      const H = V.halls;
      shoot('play1', 50, H[0].z + 8);
      shoot('play2', 50, H[1].z + 13);
      shoot('play3', 50, H[2].z + 8);
      shoot('play4', 50, H[3].z + 14);
      shoot('boss', 50, 28, { dist: 24, pitch: 0.6 });
      shoot('free1', 50, H[0].z + 3, free);
      shoot('free2', 44, H[1].z + 5, free);
      shoot('free3', 50, H[2].z + 1, free);
      shoot('free4', 50, 40, { ...free, dist: 20, yaw: 0, look: 6 });
      shoot('throne', 50, V.dais.z1 + 4, { yaw: 0.35, pitch: 0.3, dist: 17, look: 6 });
      shoot('entry', 50, V.d - 12, { ...free, dist: 8 });
      shoot('ward', 50, V.wardZ ? V.wardZ[0] + 8 : 175, { ...free, dist: 9 });
      shoot('side', 44, H[0].z, { yaw: Math.PI / 2, pitch: 0.12, dist: 10, look: 3 });
      scene.fog.far = 1e6;
      scene.fog.near = 9e5;
      cam.far = 900;
      cam.updateProjectionMatrix();
      shoot('top', 50, 112, { yaw: 0.0001, pitch: 1.55, dist: 300 });
      info[`${tag} lights`] = den.lights.length;
    }
    info.ms = Math.round(performance.now() - t0);
    return { out, info };
  });
  for (const [k, v] of Object.entries(shots.info)) console.log(k, v);
  for (const [k, v] of Object.entries(shots.out)) writeFileSync(`${OUT}/hall-${k}.jpg`, Buffer.from(v.split(',')[1], 'base64'));
} finally {
  await close();
}
