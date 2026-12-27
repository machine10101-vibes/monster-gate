import * as THREE from 'three';
import { clamp } from '../engine/voxel.js';
import { toonMaterial } from '../engine/materials.js';
import { instantiate } from './beastKit.js';
import { battleBeetleForm } from './battleBeetleForm.js';

/**
 * The saddled Battle Beetle a hunter rides: its joints, and its gait. Its body is carved in src/entities/battleBeetleForm.js,
 * and src/world/horseModels.js gives it its rider's speed. (The wild ones are src/entities/tuskBeetle.js.)
 */
const UNIT = 0.05;

/** Its six legs: which side, how far forward each is hung, and how far on from there its knee is. */
const LEGS = [
  { id: 'L1', s: 1, z: 12, dz: 4 },
  { id: 'R1', s: -1, z: 12, dz: 4 },
  { id: 'L2', s: 1, z: 2, dz: 0 },
  { id: 'R2', s: -1, z: 2, dz: 0 },
  { id: 'L3', s: 1, z: -9, dz: -5 },
  { id: 'R3', s: -1, z: -9, dz: -5 },
];
const JOINTS = [
  { id: 'body', parent: null, pivot: [0, 10, 0] },
  { id: 'head', parent: 'body', pivot: [0, 11.5, 15.5] },
  ...LEGS.flatMap((L) => [
    { id: `${L.id}u`, parent: 'body', pivot: [L.s * 7.5, 9, L.z] },
    { id: `${L.id}l`, parent: `${L.id}u`, pivot: [L.s * 16, 13.5, L.z + L.dz] },
  ]),
];

let kind = null;
/** Its geometry, built once. */
export const beetleMountKind = () => (kind ??= battleBeetleForm(JOINTS, UNIT, LEGS));

const veinMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
export function buildBeetleMount() {
  const { tris } = beetleMountKind();
  const mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) });
  const { root, groups: g } = instantiate(kind, mat, veinMat);
  const parts = { body: g.body, head: g.head, legs: LEGS.map((L, i) => ({ u: g[`${L.id}u`], l: g[`${L.id}l`], side: L.s, row: i >> 1 })) };
  return { root, mat, parts, tris };
}

/** Six legs in two sets of three, scuttling fore and aft and lifting as they swing forward; its head bobs with them. */
export function animateBeetleMount(m, dt, { t = 0, spd = 0 }) {
  const p = m.model.parts;
  const walk = clamp(spd / 1.2, 0, 1);
  m.step = (m.step || 0) + dt * (2 + clamp(spd, 0, 5) * 4.6);
  const k = Math.min(1, dt * 14);
  const ap = (o, key, v) => {
    o[key] += (v - o[key]) * k;
  };
  p.legs.forEach((L) => {
    const tripod = (L.row + (L.side > 0 ? 0 : 1)) % 2 === 0;
    const ph = m.step + (tripod ? 0 : Math.PI);
    const lift = Math.max(0, Math.cos(ph));
    ap(L.u.rotation, 'y', L.side * Math.sin(ph) * 0.42 * walk);
    ap(L.u.rotation, 'z', L.side * lift * 0.3 * walk);
    ap(L.l.rotation, 'z', -L.side * lift * 0.2 * walk);
  });
  ap(p.head.rotation, 'x', Math.sin(t * 2.1) * 0.04 + Math.sin(m.step * 2) * 0.04 * walk);
  p.body.rotation.z = Math.sin(m.step) * 0.03 * walk;
  return { rootY: Math.abs(Math.sin(m.step)) * 0.025 * walk };
}
