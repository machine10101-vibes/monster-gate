/**
 * Hunter rank is a hunter's PvP standing and nothing else: a letter read off their Colosseum rating.
 * It gives no health, Spirit, damage or rewards.
 */
export const RANK_LETTERS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
export const DEFAULT_PVP_RATING = 1000;

/** Lowest rating for each letter, F upward. Everyone starts at 1000, rank F. */
export const RANK_FLOORS = [0, 1100, 1200, 1300, 1450, 1600, 1800];

export function rankIndex(rating) {
  const r = Number.isFinite(Number(rating)) ? Number(rating) : DEFAULT_PVP_RATING;
  let i = 0;
  while (i + 1 < RANK_FLOORS.length && r >= RANK_FLOORS[i + 1]) i++;
  return i;
}

export function rankLetter(rating) {
  return RANK_LETTERS[rankIndex(rating)];
}
