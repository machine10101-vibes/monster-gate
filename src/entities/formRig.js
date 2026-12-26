import * as THREE from 'three';
import { toonMaterial } from '../engine/materials.js';

/** Hangs a creature's carved pieces (`joinForms` in src/entities/giantForm.js) on its joints. */
const GLOWING = new THREE.MeshBasicMaterial({ vertexColors: true });

/**
 * `joint(parent, [x, y, z], piece)`: a joint `u` metres a unit from its parent, with the carved piece of that name on it.
 * Every monster has its own material, so one flashing when struck does not light the rest; the pieces are shared. `fire`: what
 * its glowing parts are drawn with, for one whose light comes and goes.
 */
export function hangForm({ geos }, u, mat = toonMaterial({ vertexColors: true, emissive: new THREE.Color(0x000000) }), fire = GLOWING) {
  const joint = (parent, [x, y, z], id) => {
    const g = new THREE.Group();
    g.position.set(x * u, y * u, z * u);
    for (const k of ['solid', 'glow']) {
      const geo = id && geos[id][k];
      if (!geo) continue;
      const m = new THREE.Mesh(geo, k === 'glow' ? fire : mat);
      m.castShadow = k === 'solid';
      m.userData.sharedGeo = true;
      g.add(m);
    }
    if (id) g.name = id;
    parent.add(g);
    return g;
  };
  return { mat, joint };
}
