import { buildPirateRig } from './pirates.js';

/**
 * A body of its own on the swordsman's skeleton: `extras(parts, piece)` takes him off it and hangs what it is instead.
 * `tag` keeps its carved parts apart from every other's.
 */
export const rigOf = (tag, extras) => () => {
  const model = buildPirateRig(false, { tag: 'gx', extras: (parts, piece) => extras(parts, (key, make) => piece(`${tag}-${key}`, make)) });
  // What burns on them (an eye, a seam of fire) is drawn in its own colour: the screen's tone curve would bleach it.
  model.root.traverse((o) => {
    if (o.isMesh && o.material?.isMeshBasicMaterial) o.material.toneMapped = false;
  });
  return model;
};
