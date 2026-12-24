import { DEFAULT_PVP_RATING, RANK_FLOORS, RANK_LETTERS, rankIndex } from './pvpRank.js';

/**
 * Combat Points: what a hunter's rank is read from (src/data/pvpRank.js), won in the coliseums. It is the same number
 * World 1 has always kept as the hunter rating, so nobody's rank or record changes by the new name.
 */
export const POINTS_SWING = 32;
/** A win is always worth at least this much, however far below you the other team stood. */
export const POINTS_WIN_FLOOR = 8;

/** What a match moves: the winners' gain and the losers' loss, from each team's average points. */
export function matchPoints(winners, losers) {
  const expected = 1 / (1 + 10 ** ((losers - winners) / 400));
  const swing = Math.round(POINTS_SWING * (1 - expected));
  return { win: Math.max(POINTS_WIN_FLOOR, swing), loss: -swing };
}

/** Where a hunter stands on the way to the next rank: { letter, next, from, to, into (0-1), left }. */
export function rankProgress(points) {
  const p = Number.isFinite(Number(points)) && points !== null ? Number(points) : DEFAULT_PVP_RATING;
  const i = rankIndex(p);
  const last = i === RANK_LETTERS.length - 1;
  // Nobody starts below the opening 1000, so the bar for the first rank starts there too, not at zero.
  const from = i === 0 ? Math.min(DEFAULT_PVP_RATING, p) : RANK_FLOORS[i];
  const to = last ? RANK_FLOORS[i] : RANK_FLOORS[i + 1];
  return { letter: RANK_LETTERS[i], next: last ? null : RANK_LETTERS[i + 1], from, to, into: last ? 1 : Math.max(0, Math.min(1, (p - from) / (to - from))), left: last ? 0 : Math.max(0, to - p) };
}
