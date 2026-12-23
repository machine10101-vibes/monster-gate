// Shared by the game, World 1 and the admin ledger without loading the item catalog.
export const COMBAT_STATS = ['strength', 'agility', 'stamina', 'attack', 'defense'];

/** Combat stat levels gained (across all of them) for each overall hunter level. */
export const STAT_LEVELS_PER_HUNTER_LEVEL = 5;

/** Overall hunter level from a function that gives each stat's level. */
export function hunterLevel(levelOf) {
  const sum = COMBAT_STATS.reduce((n, id) => n + Math.max(1, Number(levelOf(id)) || 1), 0);
  return 1 + Math.floor((sum - COMBAT_STATS.length) / STAT_LEVELS_PER_HUNTER_LEVEL);
}
