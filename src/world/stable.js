import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';
import { withSkins } from '../engine/skins.js';
import { buildPetModel } from './petModels.js';
import { buildRangerStable } from './stableKit.js';

/**
 * The Ranger's stable: a timber barn with three open-front stalls for the wolf, the boar and the
 * cheetah, with plank dividers, open gates, straw, a trough, buckets, lanterns, a hanging paw
 * sign and hay bales. Its pieces are built in stableKit.js.
 *
 * Local space: origin at the front-centre of the stable on the ground, open front facing +z,
 * the building spans x -6..6 and z -6..0, eaves at 3, ridge at 4.5.
 */
export const STABLE = {
  width: 12,
  depth: 6,
  eave: 3,
  ridge: 4.5,
  stallW: 4,
};

/** Where each pet stands, facing out of the open front (yaw 0 = +z). */
export const STALLS = [
  { kind: 'wolf', x: -4, z: -2.9, yaw: 0 },
  { kind: 'boar', x: 0, z: -2.9, yaw: 0 },
  { kind: 'cheetah', x: 4, z: -2.9, yaw: 0 },
];

/** The stable's own floor stands this far above the ground, so the two never fight over a pixel. */
export const FLOOR_Y = 0.02;

let cache = null;
function geometry(seed) {
  if (!cache || cache.seed !== seed) cache = { seed, parts: buildRangerStable(seed) };
  return cache.parts;
}

let defaultMats = null;
function materials() {
  if (!defaultMats)
    defaultMats = {
      solid: withSkins(toonMaterial({ vertexColors: true })),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      window: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    };
  return defaultMats;
}

/**
 * Builds the stable. Returns { group, stalls, parts, size }:
 *  group   THREE.Group, origin at the front-centre on the ground, open front facing +z
 *  stalls  [{ kind, x, z, yaw }] local spots where the wolf, boar and cheetah stand
 *  parts   [{ geo, kind }] the raw geometry ('solid' | 'glow'), for callers with their own materials
 *  size    { width, depth, height } of the building (without the bale stack outside)
 * opts: { seed = 7, mats = { solid, glow, window } } — mats defaults to vertex-coloured toon/basic.
 */
export function buildStable(opts = {}) {
  const seed = opts.seed ?? 7;
  const mats = opts.mats || materials();
  const parts = geometry(seed);
  const group = new THREE.Group();
  group.name = 'ranger-stable';
  for (const p of parts) {
    const mat = mats[p.kind] || mats.solid;
    const mesh = new THREE.Mesh(p.geo, mat);
    mesh.userData.sharedGeo = true;
    if (p.kind === 'solid') {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    group.add(mesh);
  }
  return {
    group,
    parts,
    stalls: STALLS.map((s) => ({ ...s })),
    size: { width: STABLE.width, depth: STABLE.depth, height: STABLE.ridge },
  };
}

/**
 * Builds the three pets and stands each in its stall (added to stable.group).
 * Returns [{ kind, model }] where model is buildPetModel's result, ready for animatePet.
 */
export function placePetsInStable(stable, opts = {}) {
  const out = [];
  for (const s of stable.stalls) {
    const model = buildPetModel(s.kind, opts);
    model.root.position.set(s.x, FLOOR_Y, s.z);
    model.root.rotation.y = s.yaw;
    stable.group.add(model.root);
    out.push({ kind: s.kind, model });
  }
  return out;
}

