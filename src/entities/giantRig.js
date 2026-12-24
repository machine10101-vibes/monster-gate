import * as THREE from 'three';
import { S } from '../data/pirates.js';
import { buildPirateRig } from './pirates.js';
import { fineMesh, gearMaterial } from './gearMesh.js';

/**
 * Meshes a part the way the hunters' own gear is (src/entities/gearMesh.js): lit by the shape round each corner, with a
 * glint on what is metal. Each part is meshed once, and every copy of the creature shares it.
 */
const GEAR = new Map();
const blank = gearMaterial();
const gearPiece = (tag) => (key, make) => {
  const id = `${tag}-${key}`;
  if (!GEAR.has(id)) {
    const r = make();
    const g = fineMesh({ ...r, broad: true }, blank, r.res ? S / r.res : r.size);
    g.traverse((o) => {
      if (o.isMesh) o.userData.sharedGeo = true;
    });
    GEAR.set(id, g);
  }
  return GEAR.get(id).clone(true);
};

/**
 * A body of its own on the swordsman's skeleton: `extras(parts, piece)` takes him off it and hangs what it is instead.
 * `tag` keeps its carved parts apart from every other's; `gear` meshes them as the hunters' gear is.
 */
export const rigOf = (tag, extras, gear = false) => () => {
  const model = buildPirateRig(false, { tag: 'gx', extras: (parts, piece) => extras(parts, gear ? gearPiece(tag) : (key, make) => piece(`${tag}-${key}`, make)) });
  if (gear) model.mat = gearMaterial({ emissive: new THREE.Color(0) });
  // What burns on them (an eye, a seam of fire) is drawn in its own colour: the screen's tone curve would bleach it.
  model.root.traverse((o) => {
    if (o.isMesh && o.material?.isMeshBasicMaterial) o.material.toneMapped = false;
    else if (gear && o.isMesh) o.material = model.mat;
  });
  return model;
};
