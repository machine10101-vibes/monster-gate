// The hunter, the fire and the rotisserie on a bare stage: the game's own figure and models, posed at chosen moments.
import * as THREE from 'three';
import { RemoteHunter } from '/src/entities/remote.js';
import { cleanAct } from '/src/net/hunterAct.js';
import { buildHunterFire } from '/src/world/gatherModels.js';
import { animateCampfire, campfireFlame } from '/src/world/campfireFx.js';
import { FX } from '/src/engine/fx.js';
import { toonMaterial } from '/src/engine/materials.js';

const quiet = () => new Proxy({}, { get: () => () => {} });
const DT = 1 / 60;
// angle round the hunter from the way they face, distance, height, how far ahead and how high it looks
const VIEW = { front: [0.75, 2.9, 1.7, 0.45, 1], left: [-1.45, 2.7, 1.6, 0.45, 1], right: [1.5, 2.7, 1.6, 0.45, 1], back: [2.7, 3, 2.3, 0.5, 1], ahead: [0.15, 3.2, 1.5, 0.5, 1], play: [2.6, 5.6, 4.6, 0.4, 0.8], close: [-0.7, 1.9, 1.6, 0.75, 0.95] };

window.stage = async ({ w = 340, h = 340, cols = 6, shots, armor = {}, held = 'blade', far = 1.05, dpr = 1 }) => {
  const rows = Math.ceil(shots.length / cols);
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(dpr);
  r.setSize(w * cols, h * rows);
  document.body.append(r.domElement);
  r.setScissorTest(true);
  // The game's own light and tone (src/main.js, src/world/sky.js).
  r.toneMapping = THREE.AgXToneMapping;
  r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fb8c8);
  scene.add(new THREE.HemisphereLight(0xa6d6ff, 0x6f8058, 1.1), new THREE.AmbientLight(0xc8d4e8, 0.22));
  const sun = new THREE.DirectionalLight(0xfff0d2, 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.position.set(3, 6, 4);
  scene.add(sun);
  const mats = { solid: toonMaterial({ vertexColors: true }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }) };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6f8f4a }));
  ground.receiveShadow = true;
  scene.add(ground);
  const root = new THREE.Group();
  for (const p of buildHunterFire('oak').logs) root.add(new THREE.Mesh(p.geo, p.kind === 'glow' ? mats.glow : mats.solid));
  const flame = campfireFlame();
  root.add(flame);
  root.position.set(0, 0, far);
  root.rotation.y = 0.4;
  scene.add(root);
  const light = new THREE.PointLight(0xff7a22, 2.2, 8, 1.8);
  light.position.set(0, 0.62, far);
  scene.add(light);
  const fire = { flame, light, x: 0, z: far, life: 99, t: 9 };
  const game = { scene, monsters: [], time: 1.5, fx: new FX(scene, { motes: 1 }), vfx: quiet(), audio: quiet(), hud: quiet(), started: true, world: { mats, heightAt: () => 0, rockNodes: [], treeNodes: [], fishSpots: [] } };
  const remote = new RemoteHunter(game, 'cook', 'Cook');
  remote.driven = true;
  remote.setAppearance({ held, sheath: held, armor });
  const cam = new THREE.PerspectiveCamera(42, w / h, 0.1, 60);
  let clock = 3;
  let last = null;
  const step = (q, u) => {
    clock += DT;
    remote.present({ x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, hp: 20, act: cleanAct({ s: 'gather', t: 5, d: 0, c: 0, hk: null, g: [q.name, u, q.dip || 0], gr: 1, fi: q.fish, fl: [0, 0, far] }) });
    remote.update(DT);
    game.fx.update(DT, clock, new THREE.Vector3(), 1, 0, 0);
  };
  shots.forEach((q, i) => {
    // Played up to the moment, not dropped into it, so sparks, steam and easing are as in the game.
    const from = last && last.name === q.name && last.fish === q.fish && last.u < q.u ? last.u : Math.max(0, q.u - 0.35);
    const n = Math.max(24, Math.round((q.u - from) * 130));
    for (let k = 1; k <= n; k++) step(q, from + (q.u - from) * (k / n));
    last = q;
    animateCampfire(fire, clock);
    const [a, d, y, k, look] = VIEW[q.view || 'front'];
    cam.position.set(Math.sin(a) * d, y, k + Math.cos(a) * d);
    cam.lookAt(0, look, k);
    const cx = (i % cols) * w;
    const cy = (rows - 1 - Math.floor(i / cols)) * h;
    r.setViewport(cx, cy, w, h);
    r.setScissor(cx, cy, w, h);
    r.render(scene, cam);
  });
  return { w: w * cols, h: h * rows };
};
window.ready = true;
