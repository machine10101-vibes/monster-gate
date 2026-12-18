/**
 * What a quest pays. Every quest names the hunter level it is written for (`level`) and how long it is
 * (`size`: 1 an errand, 2 a normal quest, 3 a long one, 4 a chapter finale). Gold and XP come from those
 * two numbers, so a quest twenty levels on always pays more than the one before it and no quest is a
 * windfall for its level.
 *
 * Gold follows the same square-of-level shape as a trainer's fee (10 + 3 x level squared), so a normal quest
 * pays roughly a seventh of a skill lesson at its level. XP is measured against the skill curve: a size 2
 * quest pays one and a half times what one stat level costs at that point, so questing keeps pace with
 * hunting without replacing it.
 */
import { MAX_LEVEL, xpForLevel } from './gathering.js';
import { COMBAT_STATS, STAT_LEVELS_PER_HUNTER_LEVEL } from './combatStats.js';

export const QUEST_SIZES = [1, 2, 3, 4];
const SIZE_WEIGHT = { 1: 0.5, 2: 1, 3: 1.6, 4: 2.6 };

const round5 = (n) => Math.max(5, Math.round(n / 5) * 5);
const clampLevel = (level, max = MAX_LEVEL) => Math.max(1, Math.min(max, Math.round(Number(level) || 1)));

/** Gold for a quest of a given hunter level and size. */
export function questGold(level, size = 2) {
  const l = clampLevel(level, 120);
  return round5((20 + 4 * l + 0.35 * l * l) * (SIZE_WEIGHT[size] || 1));
}

/** The combat stat level a hunter of `level` has on average (hunter level rises every 5 stat levels over 6 stats). */
export function statLevelAt(hunterLevel) {
  const l = Math.max(1, Number(hunterLevel) || 1);
  return clampLevel(1 + ((l - 1) * STAT_LEVELS_PER_HUNTER_LEVEL) / COMBAT_STATS.length, MAX_LEVEL - 1);
}

/** XP one level costs at `skillLevel`, by the built-in table: quest rewards stay as written whatever a skill's own table. */
export function levelCost(skillLevel) {
  const l = clampLevel(skillLevel, MAX_LEVEL - 1);
  return Math.max(1, xpForLevel(l + 1) - xpForLevel(l));
}

/** Combat XP for a general or class quest written for a hunter of `level`. It is shared between the stats the hunter is training. */
export function questCombatXp(level, size = 2) {
  return Math.round(levelCost(statLevelAt(level)) * 1.5 * (SIZE_WEIGHT[size] || 1));
}

/** XP in one gathering or crafting skill, for a skill quest written for that skill at `skillLevel`. */
export function questSkillXp(skillLevel, size = 2) {
  return Math.round(levelCost(skillLevel) * 1.2 * (SIZE_WEIGHT[size] || 1));
}

/**
 * Fill in a quest's reward from its level and size. `skill` makes it a skill quest (level is that skill's
 * level, XP goes to that skill); otherwise XP is combat XP. Anything the quest sets itself (gear, a tool,
 * an exact gold figure) is kept.
 */
export function rewardFor(q) {
  const size = q.size || 2;
  const level = q.level || q.minLevel || 1;
  const base = q.skill
    ? { gold: questGold(Math.max(1, Math.round(level * 0.8)), size), skillXp: { [q.skill]: questSkillXp(level, size) } }
    : { gold: questGold(level, size), xp: questCombatXp(level, size) };
  return { ...base, ...(q.reward || {}) };
}

/** "120 gold and 340 XP" for the journal. */
export function rewardText(reward, skillName = (id) => id) {
  const parts = [];
  if (reward?.gold) parts.push(`${reward.gold} gold`);
  if (reward?.xp) parts.push(`${reward.xp} combat XP`);
  for (const [id, n] of Object.entries(reward?.skillXp || {})) parts.push(`${n} ${skillName(id)} XP`);
  if (reward?.gear) parts.push('a piece of gear');
  return parts.join(', ');
}
