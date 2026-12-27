import * as THREE from 'three';

/**
 * An instance costs nothing until a hunter goes in. Until then the world holds its card (src/world/denCards.js): its
 * name, where it lies and the gate that leads there. The ground, everything on it, its colliders, lights and map are
 * made by `make(world, group)` the first time it is shown, or the first time something asks about its ground.
 *
 * What comes back is the instance itself, before and after: the same object and the same `group`, so a gate, the
 * scene and the group finder can hold on to it from the start.
 */

/** What only the made instance knows. Asking for any of these makes it. */
const MADE = ['heightAt', 'walkable', 'minimap', 'lights', 'nest', 'posts', 'wet', 'wetAt', 'waterY', 'noDecor', 'wards', 'rooms', 'lairFloor'];

export function onEntry(world, card, make) {
  const group = new THREE.Group();
  group.visible = false;
  // The hunter's own dealings with it, kept from before it is made.
  const den = { ...card, group, state: [], cool: 0, respawn: 0, hinted: false, chest: null };
  const own = new Set(Object.keys(den));
  let made = null;
  const open = () => {
    if (made) return made;
    // Whoever asked may already have put it on screen.
    const shown = group.visible;
    made = make(world, group);
    group.visible = shown;
    for (const key of MADE) if (!own.has(key)) delete den[key];
    for (const [key, what] of Object.entries(Object.getOwnPropertyDescriptors(made))) {
      if (!own.has(key) && key !== 'prepare') Object.defineProperty(den, key, what);
    }
    return made;
  };
  for (const key of MADE) {
    if (own.has(key)) continue;
    Object.defineProperty(den, key, {
      configurable: true,
      enumerable: false,
      get() {
        open();
        return den[key];
      },
    });
  }
  /** True once a hunter has been in: nothing of it is in memory before that. */
  Object.defineProperty(den, 'opened', { get: () => !!made });
  den.prepare = () => {
    open().prepare?.();
  };
  return den;
}
