/** Which monsters have a ready-made portrait (scripts/monster-faces.mjs), and a short print of a model that changes when it does. */
import { createHash } from 'node:crypto';
import { finderInstance } from '../src/data/groupFinder.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';

/** Everybody the Group Finder shows a face of: the bosses, and who lives with them. `monsters`: World 1's list. */
export function faceTypes(instances, monsters) {
  const types = new Set(instances.map((i) => i.boss));
  for (const { id } of instances) {
    const place = finderInstance(id);
    for (const m of monsters) if (!m.passive && place.instance.contains(m.homeX ?? m.x, m.homeZ ?? m.z)) types.add(m.type);
  }
  return [...types].sort();
}

/** The shape, colours and pose of a monster's model, in eight letters. */
export function facePrint(type) {
  const { root } = MONSTER_BUILDERS[type]();
  const hash = createHash('sha1');
  const add = (list, by) => {
    const out = new Int32Array(list.length);
    for (let i = 0; i < out.length; i++) out[i] = Math.round(list[i] * by);
    hash.update(out);
  };
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.geometry) return;
    add(o.matrixWorld.elements, 200);
    for (const name of ['position', 'color']) if (o.geometry.attributes[name]) add(o.geometry.attributes[name].array, 200);
    for (const m of [o.material].flat()) add([m?.color?.r ?? 0, m?.color?.g ?? 0, m?.color?.b ?? 0], 200);
    o.geometry.dispose();
  });
  return hash.digest('hex').slice(0, 8);
}

/** Everybody a World 1 of now has in the instances. */
export async function allFaces() {
  const [{ FINDER_INSTANCES }, { World }] = await Promise.all([import('../src/data/groupFinder.js'), import('../server/world.js')]);
  const world = new World({ now: () => 1e9, persist: new Proxy({}, { get: (_, k) => (k === 'then' ? undefined : async () => []) }) });
  return faceTypes(FINDER_INSTANCES, [...world.monsters.values()]);
}
