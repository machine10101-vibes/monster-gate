import { spiritMana, staminaPool } from './combatStats.js';

/**
 * Even footing: a match in which levels and gear are set aside. Everybody in it has the same health and strikes, wears
 * and hits as one and the same hunter would, whoever they are outside it; what is left is their class, their weapon's
 * way of fighting and how well they use both. World 1 weighs the blows (server/pvp.js), every screen shows them.
 *
 * Nothing of the hunter's own is touched by it: what they carry, their levels and their health are theirs again as they
 * leave the sand.
 */
export const EVEN_LEVEL = 40;
/** What a hunter of that level has. */
export const EVEN_HEALTH = 20 + 10 * (EVEN_LEVEL - 1);
export const EVEN_SPIRIT = 50 + spiritMana(EVEN_LEVEL);
export const EVEN_STAMINA = 100 + staminaPool(EVEN_LEVEL);
/** The great skills come with no level of their own; a hunter has the first of them by this one (src/data/skills.js). */
const CROWN_LEVEL = 30;

/** The level a skill of the arena (src/data/arenaSkills.js) belongs to. */
export const levelOfSkill = (a) => (a.capstone ? CROWN_LEVEL : a.level || 1);
/**
 * Nobody brings what the youngest hunter there could not have learned yet: `cap` is that hunter's level, or null in a
 * match that is not on even footing.
 */
export const maySkill = (a, cap) => !cap || levelOfSkill(a) <= cap;
/** The level skills are taken up to, from the levels of the hunters in the match. Champions keep to it, and set none. */
export const skillCap = (levels) => (levels.length ? Math.max(1, Math.min(...levels)) : null);
