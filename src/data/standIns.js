/**
 * Champions in the places nobody signed up for. Hunters always come first: whoever is on a list waits a while for
 * others of their own levels, and only then do the Colosseum's champions (src/data/champions.js) step into the places
 * still empty, so every sign-up comes to a match. World 1 does it (server/pvp.js); a hunter who would rather wait for
 * hunters says so.
 *
 * These matches are for Combat Points like any other. A champion stands at a fixed number of points by how well they
 * fight, so beating them is worth less the higher a hunter stands, and against champions alone nobody climbs past
 * rank C: from there on it takes hunters.
 */
import { RANK_FLOORS } from './pvpRank.js';

/** How long hunters on a list wait for others, ms: with somebody of their levels about who may still sign up, and with nobody. */
export const STAND_IN_MS = 45_000;
export const STAND_IN_ALONE_MS = 12_000;
/** And straight after a match with champions in it, for the next. */
export const STAND_IN_AGAIN_MS = 20_000;

/** What a champion stands at, by how well they fight (CHAMPION_SKILLS). */
export const STAND_IN_POINTS = { easy: 1000, even: 1100, hard: 1300 };
/** The most that champions alone can bring a hunter to: the last of rank C. */
export const STAND_IN_TOP = RANK_FLOORS[4] - 1;

/** How well the champions fight who step in beside and against hunters of these points, on average. */
export const standInSkill = (points) => (points < 1050 ? 'easy' : points < 1200 ? 'even' : 'hard');

/**
 * What a match against champions alone moves for a hunter at `points`, given what it would move otherwise: a win brings
 * nobody past STAND_IN_TOP, and whoever stands above it already neither wins nor loses by it.
 */
export function standInMove(points, move) {
  if (points > STAND_IN_TOP) return 0;
  return move > 0 ? Math.min(move, STAND_IN_TOP - points) : move;
}
