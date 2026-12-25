import * as THREE from 'three';
import { VoxelModel, hash2, hash3, mix, shade } from '../../engine/voxel.js';
import { toonMaterial } from '../../engine/materials.js';
import { archHalf } from '../keepKit.js';
import { ARENA_CENTRE } from '../../data/arenas.js';
import { partsOf } from './carve.js';
import { sheet } from './paint.js';
import { lordPennant, PENNANT, teamPennant } from './walls.js';

/**
 * The stands of a coliseum: twelve bays of wall, seats and arcade round the sand, a tower at every joint, and the
 * crowd. Each bay is one voxel model standing on its inner face, its width opening out behind like a slice of cake, so
 * twelve of them close the ring. A theme (src/world/arenas/themes.js) says what they are built of.
 */

/** One voxel of the stands, in metres. */
const PV = 0.25;
export const SIDES = 12;
/** Metres from the middle to the face of the wall round the sand. */
export const FACE = 19.7;
const TURN = Math.PI / SIDES;
const OUT = 3;
const PODIUM = 13;
const TIERS = 5;
const TREAD = 5;
const RISE = 3;
const SEAT0 = PODIUM - 2;
const LAST = 3 + TIERS * TREAD;
const DEEP = LAST + 11;
const W = 68;
const MID = W / 2;
export const TEAM_CLOTH = [[0xb8332a, 0xa62c24, 0xc8403a], [0x2b63c4, 0x2556ad, 0x3a74d6]];
const GOLD = 0xe8bd52;

const halfAt = (d) => (FACE / PV + d) * Math.tan(TURN) + 0.8;
/** How high the stands reach `d` voxels behind the wall's face. */
const topAt = (d) => (d < 3 ? PODIUM : d < LAST ? SEAT0 + Math.floor((d - 3) / TREAD) * RISE : SEAT0 + (TIERS - 1) * RISE + 1);

/** The bays round the ring, from the Crimson gate (+z) by way of +x to the Azure one. */
export const BAYS = ['gate0', 'cloth0', 'lamp', 'box', 'lamp', 'cloth1', 'gate1', 'cloth1', 'lamp', 'box', 'lamp', 'cloth0'];

/** One bay. z runs outward from the wall's face at voxel `OUT`; x is centred. */
function bay(T, kind) {
  const M = new VoxelModel(W, 62, DEEP + OUT + 2);
  const back = (x, d) => SEAT0 + (TIERS - 1) * RISE + 1 + (T.backTop ? T.backTop(x, d, kind) : 18);
  for (let d = 0; d < DEEP; d++) {
    const half = halfAt(d);
    for (let x = Math.floor(MID - half); x < Math.ceil(MID + half); x++) {
      const rim = Math.abs(x + 0.5 - MID) > half - 4;
      let top = topAt(d);
      // Steps up the edge of every bay: the two halves make an aisle.
      const aisle = rim && d >= 3 && d < LAST;
      if (aisle) top = SEAT0 + Math.min((TIERS - 1) * RISE, Math.floor(((d - 3) * RISE) / TREAD));
      const wall = d >= LAST + 5;
      if (wall) top = back(x, d - LAST - 5);
      const from = d > 2 && !wall ? Math.max(0, top - 4) : 0;
      for (let y = from; y < top; y++) {
        const edge = !wall && d >= 3 && d < LAST && (d - 3) % TREAD === 0 && y === top - 1;
        const c = wall ? T.back(x, y, d, kind) : d < 3 ? T.wall(x, y, d) : aisle ? shade(T.seat(x, y, d, -1), 0.86) : T.seat(x, y, d, Math.floor((d - 3) / TREAD), edge);
        if (c === null) continue;
        if (typeof c === 'object') M.set(x, y, d + OUT, c.glow, true);
        else M.set(x, y, d + OUT, c);
      }
    }
  }
  // Plinth and coping along the podium.
  for (let x = Math.floor(MID - halfAt(0)); x < Math.ceil(MID + halfAt(0)); x++) {
    M.box(x, 0, OUT - 1, x + 1, 2, OUT, (a, y, z) => shade(T.wall(a, y, z), 0.82));
    M.box(x, PODIUM - 1, OUT - 1, x + 1, PODIUM + 1, OUT + 2, (a, y, z) => T.trim(a, y, z));
  }
  if (kind.startsWith('gate')) gatehouse(M, T);
  else if (kind === 'box') royalBox(M, T);
  T.dress?.(M, kind, { OUT, MID, PODIUM, LAST, DEEP, TREAD, RISE, SEAT0, TIERS, halfAt, topAt });
  return partsOf(M, PV, MID, 0, OUT, 9);
}

/** The gate a team comes in by: a tower with a dark way through it. Its front is carved in src/world/arenas/gates.js. */
function gatehouse(M, T) {
  const top = 23;
  M.box(MID - 14, 0, OUT - 2, MID + 14, top, OUT + 9, (x, y, z) => (y > top - 3 ? T.trim(x, y, z) : T.wall(x, y, z)));
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? MID - 15 : MID + 12;
    M.box(x0, 0, OUT - 3, x0 + 3, top + 3, OUT, (x, y, z) => shade(T.wall(x, y, z), 1.12));
    M.box(x0, top + 3, OUT - 3, x0 + 3, top + 4, OUT, T.trim);
  }
  for (let y = 0; y < 15; y++) {
    const half = y < 9 ? 7 : archHalf(7, y - 9, 6);
    for (let x = Math.ceil(MID - half); x < Math.floor(MID + half); x++) {
      for (let z = OUT - 2; z < OUT + 4; z++) M.clear(x, y, z);
      M.set(x, y, OUT + 4, 0x0c0a10);
    }
  }
}

/** Where the lords of the city sit: a flat floor with a high seat, half way along each side. */
function royalBox(M, T) {
  const y0 = PODIUM;
  M.box(MID - 12, 0, OUT - 2, MID + 12, y0 + 1, OUT + 14, (x, y, z) => (y > y0 - 2 ? T.trim(x, y, z) : T.wall(x, y, z)));
  M.carve(MID - 11, y0 + 1, OUT - 1, MID + 11, y0 + 14, OUT + 17);
  for (const x of [MID - 12, MID + 10]) for (const z of [OUT - 2, OUT + 12]) M.box(x, y0, z, x + 2, y0 + 15, z + 2, (a, y, e) => (y === y0 + 1 || y === y0 + 12 ? GOLD : T.trim(a, y, e)));
  // The high seat, and whoever has it.
  M.box(MID - 3, y0 + 1, OUT + 8, MID + 3, y0 + 4, OUT + 12, T.trim);
  M.box(MID - 3, y0 + 4, OUT + 11, MID + 3, y0 + 12, OUT + 12, (x, y, z) => (y > y0 + 10 || Math.abs(x + 0.5 - MID) > 2 ? GOLD : shade(T.cloth, 1.1)));
}

/** Where people can sit in a bay, in the bay's own metres: [x, y, z]. */
function seatsOf(kind, seed) {
  const out = [];
  for (let t = 0; t < TIERS; t++) {
    const d = 3 + t * TREAD + 3;
    const half = (halfAt(d) - 6) * PV;
    const n = Math.floor((half * 2) / 0.92);
    for (let i = 0; i < n; i++) {
      const x = -half + ((i + 0.5) / n) * half * 2;
      if (kind === 'box' && Math.abs(x) < 3.8 && t < 3) continue;
      if (kind.startsWith('gate') && Math.abs(x) < 4 && t < 2) continue;
      out.push([x + (hash2(i, t, seed) - 0.5) * 0.3, (SEAT0 + t * RISE) * PV, d * PV, hash2(i, t, seed + 7)]);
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
  const steps = [0, 0.75];
  for (let t = 1; t <= TIERS; t++) steps.push((3 + t * TREAD) * PV);
  steps.push((LAST + 5) * PV, DEEP * PV);
  BAYS.forEach((kind, k) => {
    const at = bayAt(k);
    const gate = kind.startsWith('gate');
    for (let i = 0; i + 1 < steps.length; i++) {
      const [d0, d1] = [steps[i], steps[i + 1]];
      const half = (FACE + d1) * Math.tan(TURN);
      for (let j = 0; j < 8; j++) {
        const [x0, x1] = [-half + (j / 4) * half, -half + ((j + 1) / 4) * half];
        if (gate && d1 < 1 && Math.abs(x0 + x1) / 2 < 1.75) continue;
        slab(at, x0, x1, d0, d1, i + 2 < steps.length ? topAt(Math.round(d0 / PV)) * PV : (SEAT0 + (TIERS - 1) * RISE + 9) * PV);
      }
    }
    if (gate) for (const s of [-1, 1]) slab(at, s < 0 ? -3.75 : 1.75, s < 0 ? -1.75 : 3.75, -0.75, 2.2, 5.75);
    if (kind === 'box') slab(at, -3, 3, -0.5, 0, PODIUM * PV);
    slab(jointAt(k, 0.25), -0.95, 0.95, -0.95, 0.95, T.postTop ?? 4.5);
  });
  const color = new THREE.Color();
  const mesh = cut.section(cells, (x, z) => {
    const d = tops.get(`${x}|${z}`);
    color.setHex(shade(T.wall(Math.round(x * 4), 3, Math.round(z * 4)), 0.4 - Math.max(0, d) * 0.018 + hash2(Math.round(x * 9), Math.round(z * 9), 3) * 0.05));
    // Dark stone still reads as stone where it is cut, not as a hole in the stands.
    const bright = Math.max(color.r, color.g, color.b, 1e-4);
    if (bright < SECTION_LEAST) color.multiplyScalar((SECTION_LEAST * (0.86 + 0.14 * (bright / SECTION_LEAST))) / bright);
    return [color.r, color.g, color.b];
  });
  mesh.name = 'coliseum-section';
  // What would shade it is the stone that has been cut away.
  mesh.receiveShadow = false;
  group.add(mesh);
}

export function buildStands(T, group, mats, cut = null) {
  if (cut) sections(T, group, cut);
  const made = new Map();
  BAYS.forEach((kind, k) => {
    if (!made.has(kind)) made.set(kind, bay(T, kind));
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
  for (const [make, out] of [[T.post, 0.25], [T.tower, (LAST + 7) * PV]]) {
    const made = make();
    const parts = made.parts ? made.parts() : partsOf(made, PV, undefined, 0, undefined, 9);
    for (const p of parts) {
      const mesh = new THREE.InstancedMesh(p.geo, mats[p.kind] || mats.solid, SIDES);
      const o = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      for (let k = 0; k < SIDES; k++) {
        const at = jointAt(k, out);
        mesh.setMatrixAt(k, o.compose(new THREE.Vector3(at.x, ARENA_CENTRE.y, at.z), q.setFromAxisAngle(Y, at.a), new THREE.Vector3(1, 1, 1)));
      }
      mesh.receiveShadow = p.kind === 'solid';
      mesh.name = made.parts ? 'coliseum-post' : 'coliseum-tower';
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
  const high = T.towerTop * PV;
  const blocks = [[0.25, 1.8, 3.6, 0], [0.25, 1.7, 0.6, 4.5], [(LAST + 7) * PV, 3.6, high * 0.92, 0]];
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

/** One of the crowd, a metre and a half tall: sitting forward, arms thrown up, or one hand high with a pennant in it. */
function fan([robe, skin, hat, sash, style = 'hair'], pose) {
  const M = new VoxelModel(11, 17, 7);
  const c = (col, k = 1) => shade(col, k);
  M.box(3, 0, 1, 8, 4, 6, (x, y) => c(robe, y ? 0.82 : 0.66));
  M.box(3, 4, 2, 8, 8, 5, (x, y, z) => c(robe, z === 2 && x === 5 ? 0.8 : y === 7 ? 1.1 : 1));
  if (sash) { M.box(3, 4, 1, 8, 5, 5, c(sash)); for (let k = 0; k < 4; k++) M.set(3 + k, 7 - k, 2, c(sash, 0.95)); }
  M.box(4, 8, 2, 7, 11, 5, skin);
  M.set(5, 9, 1, c(skin, 0.86));
  for (const x of [4, 6]) M.set(x, 10, 2, 0x1c1614);
  M.set(5, 8, 2, c(skin, pose ? 0.42 : 0.7));
  const top = hat ?? c(skin, 0.94);
  M.box(4, 11, 2, 7, 12, 5, top);
  if (hat) {
    M.box(4, 8, 5, 7, 12, 6, c(hat, 0.86));
    if (style === 'hair') for (const x of [3, 7]) M.box(x, 9, 3, x + 1, 12, 6, c(hat, 0.92));
    if (style === 'hood') { for (const x of [3, 7]) M.box(x, 8, 2, x + 1, 12, 6, c(hat, 0.9)); M.box(4, 12, 3, 7, 13, 6, hat); }
    if (style === 'brim') { M.box(2, 11, 1, 9, 12, 7, c(hat, 0.9)); M.box(4, 12, 2, 7, 14, 5, hat); M.set(7, 13, 3, 0xf0e8d0); }
    if (style === 'helm') { M.box(3, 10, 2, 8, 12, 6, hat); M.box(4, 12, 2, 7, 13, 6, c(hat, 1.1)); M.box(5, 13, 1, 6, 15, 6, sash ?? 0xc23b30); }
  }
  const arm = (x, up) => {
    if (up) { M.box(x, 6, 2, x + 1, 11, 4, c(robe, 0.92)); M.box(x, 11, 2, x + 1, 13, 4, skin); } else { M.box(x, 4, 2, x + 1, 8, 4, c(robe, 0.92)); M.box(x, 3, 0, x + 1, 5, 3, c(robe, 0.86)); M.set(x, 4, 0, skin); }
  };
  arm(2, pose === 1);
  arm(8, pose > 0);
  return partsOf(M, 0.13, 5.5, 0, 3.5, 6);
}

/** One of the dead, come to watch: a hood with a light in it, a shroud that goes to rags and then to nothing. */
function ghost([shroud, light], pose) {
  const M = new VoxelModel(11, 15, 7);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 11; x++) for (let z = 0; z < 7; z++) {
    const r = 3.6 - y * 0.16;
    if (Math.hypot(x - 5, (z - 3) * 1.3) > r || (y < 3 && hash3(x, 0, z, 6) * 4 > y + 1)) continue;
    M.set(x, y, z, mix(shroud, light, Math.floor(y / 3) * 0.21));
  }
  M.box(3, 9, 1, 8, 13, 6, mix(shroud, light, 0.62));
  M.box(4, 13, 2, 7, 14, 6, mix(shroud, light, 0.8));
  M.box(4, 9, 1, 7, 12, 2, 0x04140f);
  for (const x of [4, 6]) M.set(x, 11, 1, 0xf0fff8);
  if (pose) M.set(5, 9, 1, 0xf0fff8);
  for (const x of [1, 9]) M.box(x, pose ? 7 : 4, 1, x + 1, pose ? 12 : 8, 4, mix(shroud, light, pose ? 0.7 : 0.4));
  return partsOf(M, 0.135, 5.5, -1, 3.5, 6);
}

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
    const flag = new VoxelModel(9, 14, 1);
    flag.box(0, 0, 0, 1, 14, 1, 0x8a6a48);
    for (let y = 8; y < 14; y++) for (let x = 1; x < 9 - Math.abs(y - 10.5) * 1.2; x++) flag.set(x, y, 0, x === 1 ? 0xdcdcdc : 0xffffff);
    const [{ geo }] = partsOf(flag, 0.1, 0.5, 0, 0.5, 4);
    const mesh = new THREE.InstancedMesh(geo.translate(0.42, 1.36, -0.05), mat, waving.length);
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
  const poles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 4.4, 0.14), toonMaterial({ color: T.pole ?? 0x5a4632 }), SIDES);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const flown = [[], [], []];
  for (let k = 0; k < SIDES; k++) {
    const at = jointAt(k, (LAST + 7) * PV);
    const y = ARENA_CENTRE.y + T.towerTop * PV;
    poles.setMatrixAt(k, m.compose(new THREE.Vector3(at.x, y + 2.2, at.z), q.identity(), one));
    const crimson = Math.cos(at.a);
    flown[Math.abs(crimson) < 0.3 ? 2 : crimson > 0 ? 0 : 1].push(m.clone().compose(new THREE.Vector3(at.x + 0.05, y + 3.5, at.z), q.setFromAxisAngle(Y, 0.5 + (hash2(k, 1, 3) - 0.5) * 0.3), one));
  }
  const meshes = [poles, ...flown.map((places, k) => {
    const mat = toonMaterial({ ...sheet(PENNANT.w, PENNANT.h, k < 2 ? teamPennant(k, TEAM_CLOTH[k][1]) : lordPennant(T.cloth), 22), side: THREE.DoubleSide, alphaTest: 0.5 });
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
  const d = out / PV;
  if (d < 0) return 0;
  return (d >= LAST + 5 ? SEAT0 + (TIERS - 1) * RISE + 16 : topAt(d)) * PV;
}
