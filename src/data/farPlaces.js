import { FAR } from './farPlaces.data.js';

/**
 * Where things stand on a continent this hunter's game has not made: the names and marks the world map writes, the places
 * and people quests point at. Written by scripts/far-map.mjs from the world with both continents made.
 */

/** The world as the map and the quests should read it: its own places, and Noreldin's from the list while it is not made. */
export function withFarPlaces(world) {
  if (!world?.raised || world.raised.has('noreldin')) return world;
  const { lands, ...places } = FAR.noreldin.world;
  return Object.assign(Object.create(world), places, { lands: [...lands, ...(world.lands || [])] });
}

/** Everyone who stands on a continent that is not made, as { id, x, z }. */
export function farFolk(world) {
  if (!world?.raised) return [];
  return Object.entries(FAR).flatMap(([id, far]) => (world.raised.has(id) ? [] : far.folk));
}
