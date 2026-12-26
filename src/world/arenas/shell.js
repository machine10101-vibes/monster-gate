import * as THREE from 'three';
import { hash2, shade } from '../../engine/voxel.js';
import { toonMaterial } from '../../engine/materials.js';
import { ARENA_CENTRE } from '../../data/arenas.js';
import { fan, flagstaff, ghost, handPennant } from './folk.js';
import { sheet } from './paint.js';
import { buildBay, FACE, STYLE } from './stands.js';
import { buildTower } from './towers.js';
import { lordPennant, PENNANT, teamPennant } from './walls.js';

/**
 * The stands of a coliseum: twelve bays of wall, seats and arcade round the sand, a tower at every joint, and the
 * crowd. What a bay and a tower are built of is in stands.js and towers.js; here they are set round the ring, cut down for
 * the camera, and filled with people.
 */

export { FACE };
export const SIDES = 12;
const TURN = Math.PI / SIDES;
/** The podium's coping, the first row of seats, and how the rows climb: metres. */
const PODIUM = 3.25;
const SEAT0 = 2.75;
const TIERS = 5;
const TREAD = 1.25;
const RISE = 0.75;
/** Behind the wall's face: the first row, the walk behind the last, the back wall, its far side; and where the towers stand. */
const [ROW0, WALK, BACK, DEEP] = [0.75, 7, 8.25, 9.75];
const TOWERS = 8.75;
export const TEAM_CLOTH = [[0xb8332a, 0xa62c24, 0xc8403a], [0x2b63c4, 0x2556ad, 0x3a74d6]];

const halfAt = (d) => (FACE + d) * Math.tan(TURN);
/** How high the stands reach `d` metres behind the wall's face. */
const topAt = (d) => (d < ROW0 ? PODIUM : d < WALK ? SEAT0 + Math.floor((d - ROW0) / TREAD + 1e-6) * RISE : SEAT0 + (TIERS - 1) * RISE + 0.25);

/** The bays round the ring, from the Crimson gate (+z) by way of +x to the Azure one. */
export const BAYS = ['gate0', 'cloth0', 'lamp', 'box', 'lamp', 'cloth1', 'gate1', 'cloth1', 'lamp', 'box', 'lamp', 'cloth0'];

/** Where people can sit in a bay, in the bay's own metres: [x, y, z]. */
function seatsOf(kind, seed) {
  const out = [];
  for (let t = 0; t < TIERS; t++) {
    const d = ROW0 * 2 + t * TREAD;
    const half = halfAt(d) - 1.3;
    const n = Math.floor((half * 2) / 0.92);
    for (let i = 0; i < n; i++) {
      const x = -half + ((i + 0.5) / n) * half * 2;
      if (kind === 'box' && Math.abs(x) < 3.8 && t < 3) continue;
      if (kind.startsWith('gate') && Math.abs(x) < 4 && t < 2) continue;
      out.push([x + (hash2(i, t, seed) - 0.5) * 0.3, SEAT0 + t * RISE, d, hash2(i, t, seed + 7)]);
    }
  }
  return out;
}

const Y = new THREE.Vector3(0, 1, 0);

/** Which way bay `k` faces, and the point on its wall's foot. */
export const bayAt = (k) => {
  const a = (k / SIDES) * Math.PI * 2;
  return { a, x: ARENA_CENTRE.x + Math.sin(a) * FACE, z: ARENA_CENTRE.z + Math.cos(a) * FACE };
};
/** The joints between bays: the corner `out` metres behind the wall's face. */
export const jointAt = (k, out = 0) => {
  const a = ((k + 0.5) / SIDES) * Math.PI * 2;
  const r = (FACE + out) / Math.cos(TURN);
  return { a, x: ARENA_CENTRE.x + Math.sin(a) * r, z: ARENA_CENTRE.z + Math.cos(a) * r };
};

/** The darkest a cut face is drawn (linear, brightest channel). */
const SECTION_LEAST = 0.05;

/**
 * What closes the stands where they are cut down for the camera (src/world/cutaway.js): a slab over every bay, tier by
 * tier, with the gates, the boxes and the posts, each as high as it stands.
 */
function sections(T, group, cut) {
  const cells = [];
  const tops = new Map();
  const slab = (at, x0, x1, d0, d1, top) => {
    const s = Math.sin(at.a);
    const c = Math.cos(at.a);
    const point = (x, d) => [at.x + x * c + d * s, at.z - x * s + d * c];
    const corners = [point(x0, d0), point(x0, d1), point(x1, d1), point(x1, d0)];
    const [x, z] = point((x0 + x1) / 2, (d0 + d1) / 2);
    cells.push([x, z, ARENA_CENTRE.y + top, corners]);
    tops.set(`${x}|${z}`, d0);
  };
  const steps = [0, ROW0];
  for (let t = 1; t <= TIERS; t++) steps.push(ROW0 + t * TREAD);
  steps.push(BACK, DEEP);
  BAYS.forEach((kind, k) => {
    const at = bayAt(k);
    const gate = kind.startsWith('gate');
    for (let i = 0; i + 1 < steps.length; i++) {
      const [d0, d1] = [steps[i], steps[i + 1]];
      const half = halfAt(d1);
      for (let j = 0; j < 8; j++) {
        const [x0, x1] = [-half + (j / 4) * half, -half + ((j + 1) / 4) * half];
        if (gate && d1 < 1 && Math.abs(x0 + x1) / 2 < 1.75) continue;
        slab(at, x0, x1, d0, d1, i + 2 < steps.length ? topAt(d0) : SEAT0 + (TIERS - 1) * RISE + 2.25);
      }
    }
    if (gate) for (const s of [-1, 1]) slab(at, s < 0 ? -3.75 : 1.75, s < 0 ? -1.75 : 3.75, -0.75, 2.2, 5.75);
    if (kind === 'box') slab(at, -3, 3, -0.5, 0, PODIUM);
    slab(jointAt(k, 0.25), -0.95, 0.95, -0.95, 0.95, 3.5);
  });
  const color = new THREE.Color();
  const { tones } = STYLE[T.id];
  const mesh = cut.section(cells, (x, z) => {
    const d = tops.get(`${x}|${z}`);
    color.setHex(shade(tones[Math.floor(hash2(Math.round(x * 2), Math.round(z * 2), 5) * tones.length)], 0.4 - Math.max(0, d) * 0.018 + hash2(Math.round(x * 9), Math.round(z * 9), 3) * 0.05));
    // Dark stone still reads as stone where it is cut, not as a hole in the stands.
    const bright = Math.max(color.r, color.g, color.b, 1e-4);
    if (bright < SECTION_LEAST) color.multiplyScalar((SECTION_LEAST * (0.86 + 0.14 * (bright / SECTION_LEAST))) / bright);
    return [color.r, color.g, color.b];
  }, true);
  mesh.name = 'coliseum-section';
  // What would shade it is the stone that has been cut away.
  mesh.receiveShadow = false;
  group.add(mesh);
}

export function buildStands(T, group, mats, cut = null) {
  if (cut) sections(T, group, cut);
  const made = new Map();
  BAYS.forEach((kind, k) => {
    if (!made.has(kind)) made.set(kind, buildBay(T.id, kind, T.cloth));
    const at = bayAt(k);
    for (const p of made.get(kind)) {
      const m = new THREE.Mesh(p.geo, mats[p.kind] || mats.solid);
      m.position.set(at.x, ARENA_CENTRE.y, at.z);
      m.rotation.y = at.a;
      m.receiveShadow = p.kind === 'solid';
      m.castShadow = p.kind === 'solid';
      m.name = `coliseum-${kind}`;
      group.add(m);
    }
  });
  // A post at each joint of the podium and a tower at each joint of the arcade hide where the bays meet.
  for (const [parts, out, name] of [[T.post().parts(), 0.25, 'coliseum-post'], [buildTower(T.id), TOWERS, 'coliseum-tower']]) {
    for (const p of parts) {
      const mesh = new THREE.InstancedMesh(p.geo, mats[p.kind] || mats.solid, SIDES);
      const o = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      for (let k = 0; k < SIDES; k++) {
        const at = jointAt(k, out);
        mesh.setMatrixAt(k, o.compose(new THREE.Vector3(at.x, ARENA_CENTRE.y, at.z), q.setFromAxisAngle(Y, at.a), new THREE.Vector3(1, 1, 1)));
      }
      mesh.receiveShadow = p.kind === 'solid';
      mesh.name = name;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }
  shades(T, group);
}

/** The shadows of the posts and towers, thrown by plain blocks nobody sees: their carving would not show in a shadow. */
function shades(T, group) {
  const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const blocks = [[0.25, 1.8, 3.6, 0], [0.25, 1.7, 0.6, 4.5], [TOWERS, 3.6, T.towerTop * 0.92, 0]];
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat, SIDES * blocks.length);
  blocks.forEach(([out, wide, tall, y], b) => {
    for (let k = 0; k < SIDES; k++) {
      const at = jointAt(k, out);
      mesh.setMatrixAt(b * SIDES + k, m.compose(new THREE.Vector3(at.x, ARENA_CENTRE.y + y, at.z), q.setFromAxisAngle(Y, at.a), new THREE.Vector3(wide, tall, wide)));
    }
  });
  mesh.castShadow = true;
  mesh.name = 'coliseum-shade';
  mesh.computeBoundingSphere();
  group.add(mesh);
}

/* ---------------------------------------------------- the crowd ---------------------------------------------------- */

/** Hands in the air when somebody goes down: `cheer` runs from 0 to 1. */
function rouse(material, time, cheer, key) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    before?.call(material, shader, r);
    shader.uniforms.uCrowdTime = time;
    shader.uniforms.uCheer = cheer;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uCrowdTime;\nuniform float uCheer;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
{ float ph = fract(instanceMatrix[3].x * 1.37 + instanceMatrix[3].z * 2.11 + instanceMatrix[3].y);
  float hop = abs(sin(uCrowdTime * (2.4 + ph * 2.6) + ph * 6.283));
  transformed.y += hop * (0.05 + uCheer * (0.15 + 0.5 * step(0.35, ph)));
  transformed.x += sin(uCrowdTime * (1.1 + ph) + ph * 9.0) * 0.05 * transformed.y; }
#endif`);
  };
  material.customProgramCacheKey = () => `crowd-${key}`;
  return material;
}

export function buildCrowd(T, group, time, cheer, cut = null) {
  const { looks, full = 0.8, ghosts = false } = T.crowd;
  const mat = ghosts
    ? rouse(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8 }), time, cheer, 'ghost')
    : rouse(toonMaterial({ vertexColors: true }), time, cheer, 'folk');
  // Whoever would sit right in front of the camera gives up their seat.
  cut?.vanish(mat, 'instanceMatrix[3].xyz', 4.2);
  const poses = ghosts ? 2 : 3;
  const sets = looks.flatMap((look) => Array.from({ length: poses }, (_, pose) => ({ look, pose, at: [] })));
  const waving = [];
  BAYS.forEach((kind, k) => {
    const b = bayAt(k);
    for (const [x, y, z, pick] of seatsOf(kind, k * 31 + 5)) {
      if (pick > full) continue;
      const set = sets[Math.floor(hash2(Math.round(x * 100), Math.round(z * 100) + k, 9) * sets.length)];
      const s = Math.sin(b.a);
      const c = Math.cos(b.a);
      const at = [b.x + x * c + z * s, ARENA_CENTRE.y + y, b.z - x * s + z * c, b.a + (pick - 0.4) * 0.5, 0.94 + pick * 0.16];
      set.at.push(at);
      if (set.pose === 2) waving.push([...at, Math.cos(b.a)]);
    }
  });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const tint = new THREE.Color();
  const seat = (mesh, k, [x, y, z, a, sc]) => mesh.setMatrixAt(k, m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(Y, a), new THREE.Vector3(sc, sc, sc)));
  const show = (mesh) => {
    mesh.name = 'coliseum-crowd';
    mesh.receiveShadow = !ghosts;
    mesh.computeBoundingSphere();
    group.add(mesh);
  };
  let n = 0;
  for (const set of sets) {
    if (!set.at.length) continue;
    n += set.at.length;
    for (const p of (ghosts ? ghost : fan)(set.look, set.pose)) {
      const mesh = new THREE.InstancedMesh(p.geo, mat, set.at.length);
      set.at.forEach((at, i) => {
        seat(mesh, i, at);
        // No two bolts of cloth come out of the dye alike.
        const k = 0.86 + hash2(i, set.pose, 12) * 0.24;
        mesh.setColorAt(i, tint.setRGB(k * (0.97 + hash2(i, 1, 13) * 0.06), k, k * (0.95 + hash2(i, 2, 13) * 0.1)));
      });
      show(mesh);
    }
  }
  if (waving.length) {
    // Pennants in the colours of whichever gate is nearer, or the house's own half way between.
    const [{ geo }] = handPennant();
    const mesh = new THREE.InstancedMesh(geo.translate(0.42, 1.2, -0.08), mat, waving.length);
    waving.forEach((at, i) => { seat(mesh, i, at); mesh.setColorAt(i, tint.setHex(Math.abs(at[5]) < 0.3 ? shade(T.cloth, 1.5) : TEAM_CLOTH[at[5] > 0 ? 0 : 1][2])); });
    show(mesh);
  }
  return n;
}

/* ---------------------------------------------------- flags ---------------------------------------------------- */

/** Pennants on the towers, each half of the ring in its own team's colour. */
export function buildFlags(T, group, time, cut = null) {
  const geo = new THREE.PlaneGeometry(2.7, 1.5, 9, 1).translate(1.35, 0, 0);
  const wave = (shader) => {
    shader.uniforms.uFlagTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFlagTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
{ float ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.9; float far = position.x / 2.7;
  transformed.z += sin(position.x * 2.6 - uFlagTime * 5.2 + ph) * 0.3 * far;
  transformed.y += sin(position.x * 1.7 - uFlagTime * 3.7 + ph) * 0.12 * far - far * far * 0.18; }
#endif`);
  };
  const poles = new THREE.InstancedMesh(flagstaff(T.pole ?? 0x5a4632)[0].geo, toonMaterial({ vertexColors: true }), SIDES);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const flown = [[], [], []];
  for (let k = 0; k < SIDES; k++) {
    const at = jointAt(k, TOWERS);
    const y = ARENA_CENTRE.y + T.towerTop;
    poles.setMatrixAt(k, m.compose(new THREE.Vector3(at.x, y, at.z), q.identity(), one));
    const crimson = Math.cos(at.a);
    flown[Math.abs(crimson) < 0.3 ? 2 : crimson > 0 ? 0 : 1].push(m.clone().compose(new THREE.Vector3(at.x + 0.05, y + 3.5, at.z), q.setFromAxisAngle(Y, 0.5 + (hash2(k, 1, 3) - 0.5) * 0.3), one));
  }
  const meshes = [poles, ...flown.map((places, k) => {
    const mat = toonMaterial({ ...sheet(PENNANT.w, PENNANT.h, k < 2 ? teamPennant(k, TEAM_CLOTH[k][1]) : lordPennant(T.cloth), 48), side: THREE.DoubleSide, alphaTest: 0.5 });
    mat.onBeforeCompile = wave;
    mat.customProgramCacheKey = () => 'coliseum-flag';
    const mesh = new THREE.InstancedMesh(geo, mat, places.length);
    places.forEach((place, i) => mesh.setMatrixAt(i, place));
    return mesh;
  })];
  for (const mesh of meshes) { cut?.vanish(mesh.material, 'instanceMatrix[3].xyz'); mesh.computeBoundingSphere(); mesh.name = 'coliseum-flag'; group.add(mesh); }
}

/** The stands' own ground, for the camera: how high they are `out` metres behind the wall's face. */
export function standsHeight(out) {
  if (out < 0) return 0;
  return out >= BACK ? SEAT0 + (TIERS - 1) * RISE + 4 : topAt(out);
}
