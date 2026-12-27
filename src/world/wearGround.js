import * as THREE from 'three';
import { topLayer } from '../engine/groundSheet.js';
import { drawnCell } from './landBlend.js';

/**
 * What is heaped from the ground itself (a drift of snow, a mound of ash) wears the tint of the ground it lies on, so its
 * hem has the ground's own colour in every land. A model asks for it with `userData.wears`: the ground sheet it is made of.
 */
const REACH = 1.5;

/** The tint of the ground round (x, z), over the cells that carry the sheet `layer`; null where there are none. */
export function groundTint(lands, layer, x, z) {
  const sum = [0, 0, 0];
  let n = 0;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const cell = drawnCell(lands, x + dx * REACH, z + dz * REACH);
    if (!cell || topLayer(cell.data.top[cell.i]) !== layer) continue;
    for (let k = 0; k < 3; k++) sum[k] += cell.data.tint[cell.i * 3 + k];
    n++;
  }
  return n ? sum.map((v) => v / n) : null;
}

/** Colours the copies of an instanced model by the ground under each, where the model asks for it. */
export function wearGround(mesh, geo, lands) {
  const layer = geo.userData.wears;
  if (layer == null || !lands) return;
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    const [r, g, b] = groundTint(lands, layer, m.elements[12], m.elements[14]) || [1, 1, 1];
    mesh.setColorAt(i, c.setRGB(r, g, b));
  }
}
