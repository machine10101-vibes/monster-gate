import * as THREE from 'three';
import { goodsMesh, hasGoodsModel } from './gatherModels.js';
import { buildMaterialModel } from '../entities/gearModels.js';
import { toonMaterial } from '../engine/materials.js';
import { buildSubject } from '../ui/catalog.js';

/** How big a stack lying on the ground is drawn: its longest side, in world units. */
export const GROUND_ITEM_SIZE = 0.62;
/** The same for armour, by slot: a ring or a necklace is drawn far bigger than it is worn, so it can be seen. */
export const GROUND_ARMOR_SIZE = { ring: 0.42, neck: 0.5, helm: 0.6, book: 0.6, boots: 0.62, arms: 0.7, chest: 0.8, shield: 0.8, quiver: 0.8, legs: 0.85, cape: 0.95 };

let mat = null;

/**
 * A bag stack lying on the ground, drawn as the item itself: the ore, the log, the fish (goodsMesh, the same model
 * that flies to the hunter when it is gathered) or the monster part (buildMaterialModel), scaled to one size.
 * Returns null for anything without a model; the caller draws its plain block then.
 * The geometry is the mesh's own, so disposing it when the stack goes leaves the shared models whole.
 */
export function groundItemMesh(kind, id) {
  let model = null;
  if ((kind === 'good') && hasGoodsModel(id)) {
    mat ||= toonMaterial({ vertexColors: true });
    model = goodsMesh(id, mat);
  } else if (kind === 'part' || kind === 'material') {
    model = buildMaterialModel(id);
  }
  if (!model) return null;
  model.traverse((o) => {
    if (o.isMesh && o.geometry) o.geometry = o.geometry.clone();
  });
  return laid(model, GROUND_ITEM_SIZE, `ground-${kind}-${id}`);
}

/** The pieces of armour last built, so one that comes back into view is there at once. They are never drawn: copies are. */
const laidOut = new Map();
const LAID_OUT = 10;

/**
 * A piece of armour lying on the ground: the piece hunters wear, with nobody in it. (The menus picture it with the part
 * of the body it goes on; `hollow` in armorFit.js takes that away.) The first of its kind takes a tenth of a second or
 * two to build. Its geometry is its own and goes with it. Returns null for what is not worn (a mount's deed); the caller
 * keeps its gem then.
 */
export function groundArmorMesh(gear) {
  const size = GROUND_ARMOR_SIZE[gear?.slot];
  if (gear?.type !== 'armor' || !size) return null;
  const { id } = gear;
  const made = laidOut.get(id) || laid(buildSubject({ kind: 'armor', id, empty: true }, false).spin, size, `ground-armor-${id}`);
  if (!made) return null;
  laidOut.delete(id);
  laidOut.set(id, made);
  if (laidOut.size > LAID_OUT) {
    const [oldest, old] = laidOut.entries().next().value;
    laidOut.delete(oldest);
    old.traverse((o) => o.geometry?.dispose());
  }
  const copy = made.clone();
  copy.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry = o.geometry.clone();
    // The painting it is drawn from is let go with the last geometry that reads it (armorSurface.js).
    o.material.look?.stack?.hold(o.geometry);
  });
  return copy;
}

/** Centres a model on its holder and scales its longest side to `size`, so every item bobs and turns alike. */
function laid(model, size, name) {
  const box = new THREE.Box3().setFromObject(model);
  const dims = box.getSize(new THREE.Vector3());
  const longest = Math.max(dims.x, dims.y, dims.z);
  if (!(longest > 0)) return null;
  const centre = box.getCenter(new THREE.Vector3());
  model.position.sub(centre);
  const wrap = new THREE.Group();
  wrap.add(model);
  wrap.scale.setScalar(size / longest);
  wrap.name = name;
  return wrap;
}
