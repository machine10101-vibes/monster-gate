// Page side of den.mjs: the Last Sheaf built on its own (no game), under lighting like the game's indoors, with
// Grimthresh and the Strawlings at their posts. For quick looks while sculpting; look.mjs is the real thing.
import * as THREE from 'three';
import { buildAtlas, patchTerrainGlow, patchHide, toonMaterial } from '/src/engine/materials.js';
import { buildGrimthreshDen } from '/src/world/grimthreshDen.js';
import { GRIMTHRESH_DEN as V } from '/src/data/grimthreshDen.js';
import { buildGrimthresh, GRIMTHRESH_SCALE } from '/src/entities/grimthreshModel.js';
import { buildStrawling, STRAWLING_SCALE } from '/src/entities/strawling.js';
import { MONSTER_BUILDERS } from '/src/entities/monsters.js';

export function stage(views, bright = false) {
  const TW = 1280;
  const TH = 720;
  const canvas = document.createElement('canvas');
  canvas.width = TW;
  canvas.height = TH;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(TW, TH, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  // Round 2: the cellars' own light (MOOD in grimthreshDen.js), as the game's sky applies it.
  scene.background = new THREE.Color(0x0e0906);
  scene.fog = new THREE.Fog(0x1d130b, bright ? 200 : 22, bright ? 400 : 84);
  scene.add(new THREE.HemisphereLight(0xffd9a6, 0x6b4c2c, bright ? 1.6 : 0.78));
  scene.add(new THREE.AmbientLight(0xc8d4e8, bright ? 0.6 : 0.2));
  const sun = new THREE.DirectionalLight(0xffc98e, bright ? 1.4 : 0.5);
  sun.position.set(30, 60, 40);
  scene.add(sun);
  const torches = [0, 1, 2].map(() => {
    const l = new THREE.PointLight(0xffa850, 0, 9, 1.6);
    scene.add(l);
    return l;
  });
  const atlas = buildAtlas();
  const sink = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : sink), apply: () => sink });
  const mats = {
    terrain: patchTerrainGlow(toonMaterial({ map: atlas.texture, vertexColors: true })),
    solid: patchHide(toonMaterial({ vertexColors: true }), 'solid'),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    window: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  const world = new Proxy({ mats, circle() {}, heightAt: () => V.floor, lightSpots: [] }, { get: (t, k) => (k in t ? t[k] : sink) });
  const t0 = performance.now();
  const den = buildGrimthreshDen(world);
  const built = performance.now() - t0;
  den.group.visible = true;
  scene.add(den.group);
  for (const p of den.posts) {
    const boss = p.type === 'grimthresh';
    const m = boss ? buildGrimthresh() : buildStrawling();
    const o = new THREE.Group();
    o.add(m.root);
    o.scale.setScalar(boss ? GRIMTHRESH_SCALE : STRAWLING_SCALE);
    o.position.set(p.x, V.floor, p.z);
    scene.add(o);
  }
  // A hunter-sized figure for scale, where each view says the hunter stands.
  const orc = MONSTER_BUILDERS.orcwarrior();
  const hunter = new THREE.Group();
  hunter.add(orc.root);
  hunter.scale.setScalar(0.85);
  scene.add(hunter);
  let meshes = 0;
  let drawn = 0;
  den.group.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    const ge = o.geometry;
    drawn += ((ge.index ? ge.index.count : ge.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
  });
  const cam = new THREE.PerspectiveCamera(50, TW / TH, 0.1, 400);
  const out = {};
  for (const [name, at, to, who] of views) {
    cam.position.set(...at);
    cam.lookAt(...to);
    const px = who ? who[0] : to[0];
    const pz = who ? who[1] : to[2];
    hunter.position.set(px, V.floor, pz);
    hunter.visible = !!who;
    const near = den.lights.map((sp) => ({ sp, d: (sp.x - px) ** 2 + (sp.z - pz) ** 2 })).filter((q) => q.d < 400).sort((a, b) => a.d - b.d);
    torches.forEach((l, i) => {
      const n = near[i];
      l.intensity = n ? 4.4 : 0;
      if (n) {
        l.position.set(n.sp.x, n.sp.y + 0.2, n.sp.z);
        l.color.set(n.sp.color);
      }
    });
    den.update(0.016, { x: px, z: pz });
    den.update(0.016, { x: px, z: pz });
    renderer.render(scene, cam);
    out[name] = canvas.toDataURL('image/jpeg', 0.8);
  }
  return { out, meshes, drawn: Math.round(drawn), lights: den.lights.length, built: Math.round(built) };
}
