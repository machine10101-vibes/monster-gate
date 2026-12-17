import * as THREE from 'three';
import { goodsVoxels, hasGoodsModel } from './gatherModels.js';
import { buildMaterialModel } from '../entities/gearModels.js';
import { meshFrom } from '../entities/humanoid.js';
import { toonMaterial } from '../engine/materials.js';

/** How big a stack lying on the ground is drawn: its longest side, in world units. */
export const GROUND_ITEM_SIZE = 0.62;

let mat = null;

/**
 * A bag stack lying on the ground, drawn as the item itself: the ore, the log, the fish (goodsVoxels, the same model
 * that flies to the hunter when it is gathered) or the monster part (buildMaterialModel), scaled to one size.
 * Returns null for anything without a model; the caller draws its plain block then.
 * The geometry is the mesh's own, so disposing it when the stack goes leaves the shared models whole.
 */
export function groundItemMesh(kind, id) {
  let model = null;
  if ((kind === 'good') && hasGoodsModel(id)) {
    mat ||= toonMaterial({ vertexColors: true });
    const [m, size, ox, oy, oz] = goodsVoxels(id);
    model = meshFrom(m, ox, oy, oz, mat, size);
  } else if (kind === 'part' || kind === 'material') {
    model = buildMaterialModel(id);
  }
  if (!model) return null;
  model.traverse((o) => {
    if (o.isMesh && o.geometry) o.geometry = o.geometry.clone();
  });
  // Centre it on its holder and scale its longest side to GROUND_ITEM_SIZE, so every item bobs and turns alike.
  const box = new THREE.Box3().setFromObject(model);
  const dims = box.getSize(new THREE.Vector3());
  const longest = Math.max(dims.x, dims.y, dims.z);
  if (!(longest > 0)) return null;
  const centre = box.getCenter(new THREE.Vector3());
  model.position.sub(centre);
  const wrap = new THREE.Group();
  wrap.add(model);
  wrap.scale.setScalar(GROUND_ITEM_SIZE / longest);
  wrap.name = `ground-${kind}-${id}`;
  return wrap;
}
