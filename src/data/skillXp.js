/**
 * XP for the skills that are trained by doing rather than by a resource: Agility (rolling and running), Stamina
 * (spending stamina), Spirit (burying bones) and carving shafts. See docs/progression-tuning.md.
 *
 * Every skill follows one pace: an efficient player's XP per hour grows by PACE_GROWTH for each level, while the
 * XP a level needs (the shared curve in gathering.js) grows by about 10% a level. So each level takes a little
 * longer than the last, in every skill alike. Gathering and crafting skills reach that pace through their resource
 * tables (better rocks, trees, fish and bars as levels unlock); the skills here have no ladder of resources, so their
 * awards grow with the hunter's own level in the skill instead.
 *
 * `node tools/progression-audit.mjs` shows the hours each skill takes against the target.
 */

/** How much faster an efficient player earns XP per hour for each level gained. */
export const PACE_GROWTH = 1.035;

/** The pace multiplier at a level: 1 at level 1, about 29 at level 99. */
export function paceScale(level) {
  const l = Math.max(1, Math.min(99, Math.floor(Number(level) || 1)));
  return Math.pow(PACE_GROWTH, l - 1);
}

const tenth = (n) => Math.round(n * 10) / 10;

/** Stamina an evade roll spends. */
export const ROLL_STAMINA = 22;
/** Agility XP for one evade roll at Agility 1. */
export const ROLL_AGILITY_XP = 1.6;
/** Agility XP for every 12 metres run at Agility 1. */
export const RUN_AGILITY_XP = 0.5;
/** Stamina XP for each point of stamina spent at Stamina 1. */
export const STAMINA_XP_PER_POINT = 0.075;
/** Spirit XP for burying one bone at Spirit 1. */
export const BURY_XP = 11;
/** XP each of Woodcutting and Fletching gets for carving one log into shafts. */
export const CARVING_XP = 1;

/** XP an evade roll pays: { agility, stamina }, at the hunter's Agility and Stamina levels. */
export function rollXp(agilityLevel, staminaLevel = agilityLevel) {
  return { agility: tenth(ROLL_AGILITY_XP * paceScale(agilityLevel)), stamina: staminaXp(ROLL_STAMINA, staminaLevel) };
}

/** Agility XP for a 12 metre stretch of running. */
export function runXp(agilityLevel) {
  return tenth(RUN_AGILITY_XP * paceScale(agilityLevel));
}

/** Stamina XP for spending `points` of stamina. */
export function staminaXp(points, staminaLevel) {
  const n = Number(points) || 0;
  return n > 0 ? tenth(n * STAMINA_XP_PER_POINT * paceScale(staminaLevel)) : 0;
}

/** The `bury` value of plain Bones (GOODS.bones); rarer bones (catalog parts) pay in proportion to theirs. */
export const BONE_BURY = 20;

/** Spirit XP for burying one bone, given its `bury` value (plain Bones when left out). */
export function buryXp(spiritLevel, bury = BONE_BURY) {
  const b = Number(bury) > 0 ? Number(bury) : BONE_BURY;
  return Math.max(1, Math.round(BURY_XP * (b / BONE_BURY) * paceScale(spiritLevel)));
}

/**
 * Combat XP a monster's kill pays on World 1 (server/world.js), split between the stats in training. 7.2 a monster
 * level (was 18) puts Attack, Strength and Defense on the shared pace for a 30 s on-level kill.
 */
export const KILL_XP_PER_LEVEL = 7.2;
export function killXp(monsterLevel) {
  return Math.max(5, Math.round((Number(monsterLevel) || 1) * KILL_XP_PER_LEVEL));
}

// Apply role bonuses before the world's XP rate and party split. An ordinary
// monster or a world without tiering keeps the original per-level amounts.
export function killPay(level, tuning) {
  const factor = tuning?.rewardScale ?? 1;
  return { xp: killXp(level) * factor, gold: Math.round(Math.max(2, level * 5) * factor) };
}

/**
 * What a harmless beast's kill pays on World 1: { xp, gold: [min, max] }. A hen is worth a coin or two; a cow is a
 * level 5 beast but never fights, so it pays half a monster's experience.
 */
export const HARMLESS_PAY = {
  chicken: { xp: 3, gold: [1, 2] },
  cow: { xp: Math.round(killXp(5) / 2), gold: [4, 10] },
};
export const harmlessPay = (type) => HARMLESS_PAY[type] || HARMLESS_PAY.chicken;
