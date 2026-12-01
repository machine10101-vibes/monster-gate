/**
 * Screen shake from a monster fades with its distance from the hunter.
 *
 * Monsters keep running their attack cycles wherever they are, and every slam, erupt or footfall
 * used to shake the camera at full strength: a sandworm striking in the desert rattled the screen
 * of a hunter standing in a meadow. Within SHAKE_FULL the shake is unchanged; it fades to nothing
 * by SHAKE_NONE.
 */
export const SHAKE_FULL = 20;
export const SHAKE_NONE = 50;

/** Multiplier (0..1) for a shake that starts `dist` units from the hunter. */
export function shakeFalloff(dist) {
  if (!(dist > SHAKE_FULL)) return 1;
  if (dist >= SHAKE_NONE) return 0;
  return 1 - (dist - SHAKE_FULL) / (SHAKE_NONE - SHAKE_FULL);
}

/**
 * Monster sounds carry no further than this from the hunter, and none play before the hunt starts.
 * Sandworms hunt scorpions and crocodiles on their own; their roars and smashes used to play at full
 * volume anywhere in the world, even behind the login and character screens.
 */
export const SOUND_RANGE = 60;

/** True when a monster at (x, z) may be heard. */
export function monsterAudible(started, hunter, x, z) {
  if (!started || !hunter?.pos) return false;
  return Math.hypot(x - hunter.pos.x, z - hunter.pos.z) <= SOUND_RANGE;
}
