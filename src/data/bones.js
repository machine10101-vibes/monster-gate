import { MATERIALS } from './catalog.js';
import { GOODS } from './gathering.js';

/**
 * Anything called bones can be buried for Spirit: the Bones every monster leaves (a good), and the bone parts a
 * few monsters drop (Pirate Bones, Rex Bone, Grave Bone), which are also forge materials. Returns where the item
 * lives in the bag ('good' or 'part'), its name and the Spirit experience one gives, or null.
 */
export function boneOf(id) {
  const good = GOODS[id];
  if (good?.bury > 0) return { k: 'good', id, name: good.name, xp: good.bury };
  const part = MATERIALS[id];
  if (part?.bury > 0) return { k: 'part', id, name: part.name, xp: part.bury };
  return null;
}
