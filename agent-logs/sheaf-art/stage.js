// Page side of models.mjs: draws the Last Sheaf's models on a plain stage with the game's own builders and animation.
import * as THREE from 'three';
import { MONSTER_BUILDERS } from '/src/entities/monsters.js';
import { FAMILY_BY_TYPE } from '/src/entities/mobFamilies.js';
import { GRIMTHRESH_SCALE, buildCrow } from '/src/entities/grimthreshModel.js';
import { STRAWLING_SCALE } from '/src/entities/strawling.js';
import { GRIMTHRESH_SKILLS } from '/src/data/grimthresh.js';

const SCALE = { grimthresh: GRIMTHRESH_SCALE, strawling: STRAWLING_SCALE, orcwarrior: 1.16 };
/** How tall each stands, in metres, for framing. */
const TALL = { grimthresh: 12.2, strawling: 2.3, orcwarrior: 2.5 };

export function metrics() {
  const out = {};
  for (const t of ['grimthresh', 'strawling', 'orcwarrior']) {
    const m = MONSTER_BUILDERS[t]();
    let meshes = 0;
    let tris = 0;
    m.root.traverse((o) => {
      if (!o.isMesh) return;
      meshes++;
      const g = o.geometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    });
    out[t] = { tris, meshes };
  }
  return out;
}

export function sheets(only) {
  const TW = 340;
  const TH = 400;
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

  const pose = (type, state, at, hp = 1) => {
    if (type === 'crow' || type === 'crowfly') {
      // As big as the ones that perch on him and wheel round him.
      const c = buildCrow(type === 'crowfly');
      const o = new THREE.Group();
      c.root.scale.setScalar(GRIMTHRESH_SCALE * 1.3);
      c.root.position.y = type === 'crowfly' ? 1.2 : 0.35;
      for (const w of c.wings) w.g.rotation.z = w.side * 0.35;
      o.add(c.root);
      return o;
    }
    const model = MONSTER_BUILDERS[type]();
    const obj = new THREE.Group();
    obj.add(model.root);
    const bs = SCALE[type] || 1;
    obj.scale.setScalar(bs);
    const m = { type, model, obj, state: 'idle', atk: null, hp, maxHp: 1, flash: 0, x: 0, y: 0, z: 0, yaw: 0, baseScale: bs, game: STUB, warn() {}, clearWarn() {} };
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
    if (state === 'dead') {
      const ease = (v) => v * v * (3 - 2 * v);
      for (let u = 0; u < at; u += 1 / 60) fam.dead(m, 1 / 60, { u, ease, side: 1, bs, dissolve: () => 0, fl: {} });
      // dead() places the body in the world itself; the stage wants it at the origin, facing the camera.
      obj.position.set(0, obj.position.y, 0);
    } else if (state === 'walk') run('chase', at, 3.2 * bs);
    else if (state.startsWith('>')) {
      const [w, s] = state.slice(1).split('|');
      run(w, 3);
      run(s, at);
    } else if (state !== 'idle') run(state, at);
    return obj;
  };
  /** cells: [label, [[type, state, at, x, hp]...], ang, frameH, look (0..1 of frameH), zoom] */
  const shot = ([, subjects, ang = 0.3, frameH = 2.5, look = 0.5, zoom = 1, elev = null]) => {
    const objs = subjects.map(([type, state = 'idle', at = 0, x = 0, hp = 1]) => {
      const o = pose(type, state, at, hp);
      o.position.x = x;
      scene.add(o);
      return o;
    });
    const d = (frameH / 0.536) * 1.18 / zoom;
    const cx = subjects.length > 1 ? subjects.reduce((s, q) => s + (q[3] || 0), 0) / subjects.length : 0;
    if (elev != null) cam.position.set(cx + Math.sin(ang) * Math.cos(elev) * d, frameH * look + Math.sin(elev) * d, Math.cos(ang) * Math.cos(elev) * d);
    else cam.position.set(cx + Math.sin(ang) * d, frameH * (look + 0.1), Math.cos(ang) * d);
    cam.lookAt(cx, frameH * look, 0);
    renderer.render(scene, cam);
    for (const o of objs) scene.remove(o);
    return canvas;
  };
  const sheet = (rows) => {
    const cols = Math.max(...rows.map((r) => r.length));
    const out = document.createElement('canvas');
    out.width = cols * TW;
    out.height = rows.length * TH;
    const ctx = out.getContext('2d');
    ctx.font = '15px sans-serif';
    rows.forEach((row, r) => row.forEach((cell, c) => {
      ctx.drawImage(shot(cell), c * TW, r * TH);
      ctx.fillStyle = '#fff';
      ctx.fillText(cell[0], c * TW + 8, r * TH + 20);
    }));
    return out.toDataURL('image/jpeg', 0.86);
  };
  const out = {};
  const B = 'grimthresh';
  const W = 'strawling';
  const HB = TALL[B];
  const HS = TALL[W];
  if (!only || only === 'close') {
    out.boss = sheet([
      [['boss front', [[B]], 0.25, HB], ['boss 3/4', [[B]], 0.8, HB], ['boss side', [[B]], Math.PI / 2, HB], ['boss back', [[B]], Math.PI - 0.5, HB]],
      [['head', [[B]], 0.3, HB, 0.86, 3.4], ['chest', [[B]], 0.35, HB, 0.6, 2.6], ['legs', [[B]], 0.5, HB, 0.2, 2.4], ['beside an orc warrior', [['orcwarrior', 'idle', 0, -5.5], [B, 'idle', 0, 1.5]], 0.2, HB * 1.05, 0.48, 0.8]],
    ]);
    out.strawling = sheet([
      [['strawling front', [[W]], 0.25, HS * 1.25], ['3/4', [[W]], 0.8, HS * 1.25], ['side', [[W]], Math.PI / 2, HS * 1.25], ['back', [[W]], Math.PI - 0.5, HS * 1.25]],
      [['face', [[W, 'chase', 0.5]], 0.25, HS, 0.8, 2.6], ['walk', [[W, 'walk', 0.5]], 0.7, HS * 1.25], ['beside an orc warrior', [['orcwarrior', 'idle', 0, -1.1], [W, 'idle', 0, 1.1]], 0.2, 3.2], ['gameplay distance', [['orcwarrior', 'idle', 0, -1.3], [W, 'walk', 0.4, 0.8], [W, 'idle', 0, 2.6]], 0.2, 8, 0.2]],
    ]);
  }
  if (!only || only === 'states') {
    const ks = Object.keys(GRIMTHRESH_SKILLS);
    out.bossStates = sheet([
      [['walk', [[B, 'walk', 0.5]], 0.7, HB * 1.1], ['enraged walk', [[B, 'walk', 0.4, 0, 0.3]], 0.7, HB * 1.1], ...ks.slice(0, 2).map((k) => [`${k} wind`, [[B, `${k}wind`, GRIMTHRESH_SKILLS[k].wind * 0.98]], 0.6, HB * 1.2])],
      ...[ks.slice(0, 4), ks.slice(4)].map((row) => row.map((k) => [`${k} strike`, [[B, `>${k}wind|${k}`, GRIMTHRESH_SKILLS[k].strike * 0.5]], 0.6, HB * 1.2])),
      ks.slice(2, 6).map((k) => [`${k} wind`, [[B, `${k}wind`, GRIMTHRESH_SKILLS[k].wind * 0.98]], -0.9, HB * 1.2]),
    ]);
    out.strawStates = sheet([
      [['slashwind', [[W, 'slashwind', 0.4]], 0.6, HS * 1.4], ['slash', [[W, '>slashwind|slash', 0.12]], 0.6, HS * 1.4], ['throwwind', [[W, 'throwwind', 0.5]], 0.6, HS * 1.4], ['throw', [[W, '>throwwind|throw', 0.12]], 0.6, HS * 1.4]],
    ]);
  }
  if (!only || only === 'above') {
    // From where the game's camera sits: 53 degrees up at its default reach, nearer 40 when it is pulled back.
    const G = 0.92;
    const Z = 0.7;
    out.above = sheet([
      [['boss, game camera front', [[B]], 0.25, HB, 0.5, 0.9, G], ['game camera 3/4', [[B]], 0.9, HB, 0.5, 0.9, G], ['game camera back', [[B]], Math.PI - 0.4, HB, 0.5, 0.9, G], ['pulled back, front', [[B]], 0.25, HB, 0.5, 0.9, Z]],
      [['head, game camera', [[B]], 0.3, HB, 0.8, 2.6, G], ['head, pulled back', [[B]], 0.3, HB, 0.8, 2.6, Z], ['head, walking', [[B, 'walk', 0.5]], -0.5, HB, 0.86, 3, Z], ['gameplay distance', [['orcwarrior', 'idle', 0, -6], [B, 'idle', 0, 1.5]], 0.2, HB * 2.6, 0.2, 1, G]],
      [['strawling, game camera', [[W]], 0.25, HS * 1.4, 0.5, 1, G], ['3/4', [[W]], 0.9, HS * 1.4, 0.5, 1, G], ['back', [[W]], Math.PI - 0.4, HS * 1.4, 0.5, 1, G], ['gameplay distance', [['orcwarrior', 'idle', 0, -1.6], [W, 'walk', 0.4, 0.6], [W, 'idle', 0, 2.6], ['crow', 'idle', 0, 4.4], ['crowfly', 'idle', 0, -3.6]], 0.2, 9, 0.12, 1, G]],
      [['crow perched', [['crow']], 0.7, 1.6, 0.3, 1, 0.5], ['crow perched, game camera', [['crow']], 0.7, 1.6, 0.3, 1, G], ['crow flying', [['crowfly']], 0.7, 2.6, 0.45, 1, 0.5], ['crow flying, game camera', [['crowfly']], 0.7, 2.6, 0.45, 1, G]],
    ]);
  }
  if (!only || only === 'death') {
    const ks = Object.keys(GRIMTHRESH_SKILLS);
    out.death = sheet([
      [['recover', [[B, 'recover', 0.5]], 0.6, HB * 1.2], ['enraged idle', [[B, 'idle', 0, 0, 0.3]], 0.3, HB * 1.2], ['death 0.7s', [[B, 'dead', 0.7]], 0.7, HB * 1.2], ['death 1.5s', [[B, 'dead', 1.5]], 0.7, HB * 1.2]],
      [['death 2.6s', [[B, 'dead', 2.6]], 0.7, HB * 1.2], ['death 2.6s, game camera', [[B, 'dead', 2.6]], 0.5, HB * 1.2, 0.3, 1, 0.92], ['strawling death 0.25s', [[W, 'dead', 0.25]], 0.6, HS * 1.6], ['strawling death 0.6s', [[W, 'dead', 0.6]], 0.6, HS * 1.6, 0.3]],
      ks.slice(0, 4).map((k) => [`enraged ${k} wind`, [[B, `${k}wind`, GRIMTHRESH_SKILLS[k].wind * 0.9, 0, 0.3]], 0.6, HB * 1.2]),
      ks.slice(4, 8).map((k) => [`enraged ${k} strike`, [[B, `>${k}wind|${k}`, GRIMTHRESH_SKILLS[k].strike * 0.5, 0, 0.3]], 0.6, HB * 1.2]),
    ]);
  }
  return out;
}
