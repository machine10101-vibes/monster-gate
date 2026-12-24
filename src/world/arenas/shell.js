import * as THREE from 'three';
import { VoxelModel, hash2, hash3, jitter, shade } from '../../engine/voxel.js';
import { toonMaterial } from '../../engine/materials.js';
import { archHalf } from '../keepKit.js';
import { ARENA_CENTRE } from '../../data/arenas.js';
import { partsOf } from './pieces.js';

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
const TEAM_LIGHT = [0xff5a48, 0x4aa0ff];
const GOLD = 0xe8bd52;

const halfAt = (d) => (FACE / PV + d) * Math.tan(TURN) + 0.8;
/** How high the stands reach `d` voxels behind the wall's face. */
const topAt = (d) => (d < 3 ? PODIUM : d < LAST ? SEAT0 + Math.floor((d - 3) / TREAD) * RISE : SEAT0 + (TIERS - 1) * RISE + 1);

/** The bays round the ring, from the Crimson gate (+z) by way of +x to the Azure one. */
export const BAYS = ['gate0', 'cloth0', 'lamp', 'box', 'lamp', 'cloth1', 'gate1', 'cloth1', 'lamp', 'box', 'lamp', 'cloth0'];

/** Cloth hung down the podium's face, its foot cut in a swallow's tail. */
function hang(M, x0, x1, y0, y1, z, pal, emblem) {
  const mid = (x0 + x1 - 1) / 2;
  for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) {
    const foot = y0 + 3 - Math.round((Math.abs(x - mid) / (x1 - x0)) * 6);
    if (y < foot) continue;
    const edge = x === x0 || x === x1 - 1 || y === foot || y === y1 - 1;
    M.set(x, y, z, edge ? GOLD : shade(jitter(pal[(x + (y >> 2)) % 3], 0.03, hash3(x, y, z, 3)), x % 4 === 0 ? 0.86 : 1));
  }
  emblem?.(Math.round(mid), Math.round((y0 + y1) / 2), z);
}
/** A sword for Crimson, a shield for Azure. */
const emblems = [
  (M) => (x, y, z) => { M.box(x, y - 1, z, x + 1, y + 4, z + 1, 0xfff0c8); M.box(x - 1, y - 1, z, x + 2, y, z + 1, GOLD); M.box(x, y - 3, z, x + 1, y - 1, z + 1, GOLD); },
  (M) => (x, y, z) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.max(0, -j) < 3) M.set(x + i, y + j, z, Math.abs(i) + Math.max(0, -j) === 2 || j === 2 ? 0xfff0c8 : GOLD); },
];

/** One bay. z runs outward from the wall's face at voxel `OUT`; x is centred. */
function bay(T, kind) {
  const M = new VoxelModel(W, 62, DEEP + OUT + 2);
  const team = Number(kind.at(-1));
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
  if (kind.startsWith('gate')) gatehouse(M, T, team);
  else if (kind.startsWith('cloth')) for (const x of [MID - 16, MID - 4, MID + 8]) hang(M, x, x + 8, 3, PODIUM - 1, OUT - 1, TEAM_CLOTH[team], emblems[team](M));
  else if (kind === 'box') royalBox(M, T);
  T.dress?.(M, kind, { OUT, MID, PODIUM, LAST, DEEP, TREAD, RISE, SEAT0, TIERS, halfAt, topAt });
  return partsOf(M, PV, MID, 0, OUT, 9);
}

/** The gate a team comes in by: a barred arch under its colours, with its light burning over the keystone. */
function gatehouse(M, T, team) {
  const top = 23;
  M.box(MID - 14, 0, OUT - 2, MID + 14, top, OUT + 9, (x, y, z) => (y > top - 3 ? T.trim(x, y, z) : T.wall(x, y, z)));
  for (let x = MID - 14; x < MID + 14; x += 4) M.box(x, top, OUT - 2, x + 2, top + 2, OUT + 1, T.trim);
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? MID - 15 : MID + 12;
    M.box(x0, 0, OUT - 3, x0 + 3, top + 3, OUT, (x, y, z) => shade(T.wall(x, y, z), 1.12));
    M.box(x0, top + 3, OUT - 3, x0 + 3, top + 4, OUT, T.trim);
  }
  for (let y = 0; y < 15; y++) {
    const half = y < 9 ? 7 : archHalf(7, y - 9, 6);
    if (half <= 0) continue;
    for (let x = Math.ceil(MID - half - 1); x < Math.floor(MID + half + 1); x++) {
      const inside = Math.abs(x + 0.5 - MID) <= half;
      if (!inside) { M.set(x, y, OUT - 3, T.trim(x, y, 0)); continue; }
      for (let z = OUT - 2; z < OUT + 4; z++) M.clear(x, y, z);
      M.set(x, y, OUT + 4, 0x0c0a10);
      if (x % 3 === 0 || y % 4 === 2) M.set(x, y, OUT, x % 3 === 0 && y % 4 === 2 ? 0x8a8f9a : 0x3a3d46);
    }
  }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.abs(x) + Math.abs(y) < 4) M.set(MID + x, 18 + y, OUT - 3, Math.abs(x) + Math.abs(y) < 3 ? TEAM_LIGHT[team] : GOLD, Math.abs(x) + Math.abs(y) < 3);
  for (const x of [MID - 23, MID + 16]) hang(M, x, x + 7, 2, PODIUM + 5, OUT - 1, TEAM_CLOTH[team], emblems[team](M));
}

/** Where the lords of the city sit: a canopy over a flat floor, half way along each side. */
function royalBox(M, T) {
  const y0 = PODIUM;
  M.box(MID - 12, 0, OUT - 2, MID + 12, y0 + 1, OUT + 14, (x, y, z) => (y > y0 - 2 ? T.trim(x, y, z) : T.wall(x, y, z)));
  M.carve(MID - 11, y0 + 1, OUT - 1, MID + 11, y0 + 14, OUT + 17);
  for (const x of [MID - 12, MID + 10]) for (const z of [OUT - 2, OUT + 12]) M.box(x, y0, z, x + 2, y0 + 15, z + 2, T.trim);
  for (let z = OUT - 3; z < OUT + 16; z++) for (let x = MID - 14; x < MID + 14; x++) {
    const y = y0 + 15 + Math.round((1 - Math.abs(x + 0.5 - MID) / 14) * 4);
    M.set(x, y, z, Math.floor((x - MID + 28) / 4) % 2 ? shade(T.cloth, hash3(x, y, z, 2) > 0.8 ? 0.92 : 1) : 0xf0e2c0);
    if (z === OUT - 3) for (let k = 1; k <= 2 + (x % 4 < 2 ? 1 : 0); k++) M.set(x, y - k, z, x % 4 === 0 ? GOLD : T.cloth);
  }
  hang(M, MID - 6, MID + 6, 2, y0 - 1, OUT - 3, [T.cloth, shade(T.cloth, 0.9), shade(T.cloth, 1.08)], (x, y, z) => { for (let k = 0; k < 16; k++) M.set(x + Math.round(Math.cos(k * 0.4) * 2.4), y + Math.round(Math.sin(k * 0.4) * 2.4), z, 0xfff0c8); M.set(x, y, z, GOLD); });
  // The high seat, and whoever has it.
  M.box(MID - 3, y0 + 1, OUT + 8, MID + 3, y0 + 4, OUT + 12, T.trim);
  M.box(MID - 3, y0 + 4, OUT + 11, MID + 3, y0 + 12, OUT + 12, (x, y, z) => (y > y0 + 10 ? GOLD : T.trim(x, y, z)));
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
    const parts = partsOf(make(), PV, undefined, 0, undefined, 9);
    for (const p of parts) {
      const mesh = new THREE.InstancedMesh(p.geo, mats[p.kind] || mats.solid, SIDES);
      const o = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      for (let k = 0; k < SIDES; k++) {
        const at = jointAt(k, out);
        mesh.setMatrixAt(k, o.compose(new THREE.Vector3(at.x, ARENA_CENTRE.y, at.z), q.setFromAxisAngle(Y, at.a), new THREE.Vector3(1, 1, 1)));
      }
      mesh.castShadow = mesh.receiveShadow = p.kind === 'solid';
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }
}

/* ---------------------------------------------------- the crowd ---------------------------------------------------- */

/** One of the crowd, a metre and a half tall, arms down or thrown up. */
function fan(look, up) {
  const M = new VoxelModel(9, 13, 6);
  const [robe, skin, hat, sash] = look;
  const c = (col, k = 0.05) => (x, y, z) => jitter(col, k, hash3(x, y, z, 4));
  M.box(2, 0, 1, 7, 4, 5, c(shade(robe, 0.85)));
  M.box(2, 4, 1, 7, 7, 4, c(robe));
  if (sash) M.box(2, 4, 0, 7, 5, 4, c(sash));
  M.box(3, 7, 1, 6, 10, 4, c(skin));
  for (const x of [3, 5]) M.set(x, 8, 1, shade(skin, 0.42));
  if (hat) {
    M.box(3, 9, 1, 6, 11, 5, c(hat));
    M.box(3, 7, 4, 6, 10, 5, c(hat));
  }
  for (const x of [1, 7]) {
    if (up) { M.box(x, 5, 2, x + 1, 9, 3, c(robe)); M.box(x, 9, 2, x + 1, 11, 3, c(skin)); } else { M.box(x, 3, 1, x + 1, 7, 3, c(robe)); M.set(x, 2, 1, skin); }
  }
  return partsOf(M, 0.145, 4.5, 0, 3, 14);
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
    ? rouse(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }), time, cheer, 'ghost')
    : rouse(toonMaterial({ vertexColors: true }), time, cheer, 'folk');
  // Whoever would sit right in front of the camera gives up their seat.
  cut?.vanish(mat, 'instanceMatrix[3].xyz', 4.2);
  const sets = looks.flatMap((look) => [{ look, up: false, at: [] }, { look, up: true, at: [] }]);
  BAYS.forEach((kind, k) => {
    const b = bayAt(k);
    for (const [x, y, z, pick] of seatsOf(kind, k * 31 + 5)) {
      if (pick > full) continue;
      const set = sets[Math.floor(hash2(Math.round(x * 100), Math.round(z * 100) + k, 9) * sets.length)];
      const s = Math.sin(b.a);
      const c = Math.cos(b.a);
      set.at.push([b.x + x * c + z * s, ARENA_CENTRE.y + y, b.z - x * s + z * c, b.a + (pick - 0.4) * 0.5, 0.94 + pick * 0.16]);
    }
  });
  let n = 0;
  for (const set of sets) {
    if (!set.at.length) continue;
    n += set.at.length;
    for (const p of fan(set.look, set.up)) {
      const mesh = new THREE.InstancedMesh(p.geo, mat, set.at.length);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      set.at.forEach(([x, y, z, a, sc], i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(Y, a), new THREE.Vector3(sc, sc, sc))));
      mesh.name = 'coliseum-crowd';
      mesh.receiveShadow = !ghosts;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }
  return n;
}

/* ---------------------------------------------------- flags ---------------------------------------------------- */

function flagPicture() {
  const c = document.createElement('canvas');
  c.width = 36;
  c.height = 20;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 36, 20);
  g.fillStyle = 'rgba(0,0,0,.14)';
  for (let x = 2; x < 36; x += 6) g.fillRect(x, 0, 2, 20);
  g.fillStyle = '#ffe9a6';
  g.fillRect(0, 0, 36, 2);
  g.fillRect(0, 18, 36, 2);
  g.fillRect(12, 6, 8, 8);
  g.fillStyle = '#fff';
  g.fillRect(14, 8, 4, 4);
  // The swallow's tail.
  for (let k = 0; k < 9; k++) g.clearRect(36 - k, 10 - Math.ceil((9 - k) / 1), k, 0.01);
  for (let y = 0; y < 20; y++) { const cut = Math.max(0, 9 - Math.abs(y - 9.5)); g.clearRect(36 - cut, y, cut, 1); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
}

/** Pennants on the towers, each half of the ring in its own team's colour. */
export function buildFlags(T, group, time, cut = null) {
  const geo = new THREE.PlaneGeometry(2.7, 1.5, 9, 1).translate(1.35, 0, 0);
  const mat = toonMaterial({ map: flagPicture(), side: THREE.DoubleSide, alphaTest: 0.5 });
  mat.onBeforeCompile = (shader) => {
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
  mat.customProgramCacheKey = () => 'coliseum-flag';
  const flags = new THREE.InstancedMesh(geo, mat, SIDES);
  const poles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 4.4, 0.14), toonMaterial({ color: T.pole ?? 0x5a4632 }), SIDES);
  for (const mesh of [flags, poles]) cut?.vanish(mesh.material, 'instanceMatrix[3].xyz');
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const color = new THREE.Color();
  const wind = 0.5;
  for (let k = 0; k < SIDES; k++) {
    const at = jointAt(k, (LAST + 7) * PV);
    const y = ARENA_CENTRE.y + T.towerTop * PV;
    poles.setMatrixAt(k, m.compose(new THREE.Vector3(at.x, y + 2.2, at.z), q.identity(), one));
    flags.setMatrixAt(k, m.compose(new THREE.Vector3(at.x + 0.05, y + 3.5, at.z), q.setFromAxisAngle(Y, wind + (hash2(k, 1, 3) - 0.5) * 0.3), one));
    const crimson = Math.cos(at.a);
    flags.setColorAt(k, color.setHex(Math.abs(crimson) < 0.3 ? T.cloth : TEAM_CLOTH[crimson > 0 ? 0 : 1][2]));
  }
  for (const mesh of [flags, poles]) { mesh.computeBoundingSphere(); group.add(mesh); }
}

/** The stands' own ground, for the camera: how high they are `out` metres behind the wall's face. */
export function standsHeight(out) {
  const d = out / PV;
  if (d < 0) return 0;
  return (d >= LAST + 5 ? SEAT0 + (TIERS - 1) * RISE + 16 : topAt(d)) * PV;
}
