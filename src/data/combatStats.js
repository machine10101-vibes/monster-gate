import { ARMOR_SLOTS, DEF_PER_POINT, MONSTERS, gearById } from './catalog.js';
import { blocksShield } from '../entities/weaponCombat.js';

/**
 * Combat balance shared by the game and the World 1 server.
 *
 * The hunter's overall level comes from the five combat stats: one level for every five stat levels
 * gained across them. Attack sets how often weapon hits land; Defense cuts the damage taken.
 * Every monster has a level (the catalog's); it sets how hard it is to hit and how much armor it
 * wears, and monsters carry more health than their base stats.
 */
export const COMBAT_STATS = ['strength', 'agility', 'stamina', 'attack', 'defense'];

/** Monster health relative to the base stats in MONSTER_STATS / the server STATS. */
export const MONSTER_HP_MULT = 1.5;

/** Combat stat levels gained (across all of them) for each overall hunter level. */
export const STAT_LEVELS_PER_HUNTER_LEVEL = 5;

/** Overall hunter level from a function that gives each stat's level. */
export function hunterLevel(levelOf) {
  const sum = COMBAT_STATS.reduce((n, id) => n + Math.max(1, Number(levelOf(id)) || 1), 0);
  return 1 + Math.floor((sum - COMBAT_STATS.length) / STAT_LEVELS_PER_HUNTER_LEVEL);
}

/**
 * What every level of a combat skill gives. The guild master can change these from the ledger's Skills tab
 * (src/data/statOverrides.js sets them; supabase/functions/_shared/statBounds.js SKILL_RATE_FIELDS bounds them), and
 * the game and World 1 both read them here, so every screen and the server agree.
 */
export const SKILL_RATES = {
  strength: { meleePerLevel: 0.01 },
  agility: { speedPerLevel: 0.003 },
  stamina: { hpPerLevel: 10, staminaPerLevel: 1 },
  attack: { hitBase: 0.78, hitPerLevel: 0.002, hitMax: 0.97, hitGap: 0.002 },
  defense: { reductionPerLevel: 0.004, reductionMax: 0.4 },
  spirit: { manaPerLevel: 1 },
};

/** Chance a weapon hit lands: Attack against the monster's level. */
export function hitChance(attackLevel, monsterLevel = 1) {
  const r = SKILL_RATES.attack;
  const a = Math.max(1, Number(attackLevel) || 1);
  const m = Math.max(1, Number(monsterLevel) || 1);
  const base = r.hitBase + (a - 1) * r.hitPerLevel;
  const gap = Math.max(0, m - a) * r.hitGap;
  return Math.min(r.hitMax, Math.max(Math.min(0.45, r.hitMax), base - gap));
}

/** Share of incoming damage Defense removes (0 at level 1, 40% at most). */
export function defenseReduction(defenseLevel) {
  const r = SKILL_RATES.defense;
  const d = Math.max(1, Number(defenseLevel) || 1);
  return Math.min(r.reductionMax, (d - 1) * r.reductionPerLevel);
}

/** Move speed multiplier from Agility. */
export const agilitySpeed = (level) => 1 + (Math.max(1, Number(level) || 1) - 1) * SKILL_RATES.agility.speedPerLevel;
/** Health, stamina and spirit a level of Stamina or Spirit adds above level 1. */
export const staminaHp = (level) => Math.round((Math.max(1, Number(level) || 1) - 1) * SKILL_RATES.stamina.hpPerLevel);
export const staminaPool = (level) => Math.round((Math.max(1, Number(level) || 1) - 1) * SKILL_RATES.stamina.staminaPerLevel);
export const spiritMana = (level) => Math.round((Math.max(1, Number(level) || 1) - 1) * SKILL_RATES.spirit.manaPerLevel);

/** Damage after Defense; a hit always does at least 1. */
export function defendedDamage(damage, defenseLevel) {
  const raw = Number(damage) || 0;
  if (raw <= 0) return 0;
  return Math.max(1, Math.round(raw * (1 - defenseReduction(defenseLevel))));
}

/** Strength adds one percent per level to melee damage, not to every weapon. */
export function strengthMultiplier(level) {
  return 1 + (Math.max(1, Number(level) || 1) - 1) * SKILL_RATES.strength.meleePerLevel;
}

/** Sum actual catalog defense, not cosmetic set IDs or the number of pieces. */
export function armorDefense(armor, weapon) {
  return ARMOR_SLOTS.reduce((total, slot) => {
    if (slot === 'shield' && blocksShield(weapon)) return total;
    const piece = gearById(armor?.[slot]);
    return piece?.type === 'armor' && piece.slot === slot ? total + (Number(piece.def) || 0) : total;
  }, 0);
}

export function armorReduction(armor, weapon) {
  return Math.min(0.5, armorDefense(armor, weapon) * DEF_PER_POINT);
}

/** Apply equipment and any mode-specific buffs first, then the Defense level. */
export function mitigatedDamage(damage, defenseLevel, reduction = 0) {
  const raw = Number(damage) || 0;
  if (raw <= 0) return 0;
  return defendedDamage(Math.max(1, Math.round(raw * (1 - reduction))), defenseLevel);
}

let LEVELS = null;

/** Forget the cached levels, after the guild master changes one (src/data/statOverrides.js). */
export function refreshMonsterLevels() {
  LEVELS = null;
}

/** A monster type's level (catalog); 1 when unlisted. */
export function monsterLevel(type) {
  if (!LEVELS) LEVELS = Object.fromEntries(MONSTERS.map((m) => [m.id, m.level]));
  return Math.max(1, Number(LEVELS[type]) || 1);
}

/** Share of a hit a monster's armor absorbs: grows with level, at most 45%. */
export function monsterArmor(level) {
  const l = Math.max(1, Number(level) || 1);
  return Math.min(0.45, 0.03 + l * 0.004);
}

/** Damage after a monster's armor; a hit always does at least 1. */
export function armoredDamage(damage, level) {
  const raw = Number(damage) || 0;
  if (raw <= 0) return 0;
  return Math.max(1, Math.round(raw * (1 - monsterArmor(level))));
}

/**
 * Monster blows grow with the monster's level. Their base damage was set when a hunter had 20 health and gained
 * about half a point per level from gear and talents; now every Stamina level adds 10 (src/systems/progress.js).
 * A blow is multiplied by how much more health a hunter of the monster's level carries now (capped at level 99,
 * the highest a hunter reaches), so a fight takes about as many hits to lose as it did before.
 */
export function monsterDamageScale(level) {
  const l = Math.min(99, Math.max(1, Number(level) || 1));
  return (20 + 10 * (l - 1)) / (20 + (l - 1) / 2);
}

/** A monster's blow at its level, before the hunter's armor and Defense; at least 1. */
export function monsterHitDamage(damage, level) {
  const raw = Number(damage) || 0;
  if (raw <= 0) return 0;
  return Math.max(1, Math.round(raw * monsterDamageScale(level)));
}

/** Monster health with the toughness multiplier. */
export function monsterHp(baseHp) {
  return Math.max(1, Math.round((Number(baseHp) || 1) * MONSTER_HP_MULT));
}

/** The stats that attacking monsters trains; the hunter picks which in the skills menu. */
export const TRAINABLE = ['strength', 'attack', 'defense'];

/** A valid training selection: the chosen trainable stats in menu order; all three when none. */
export function normalizeFocus(raw) {
  const set = new Set(Array.isArray(raw) ? raw : []);
  const out = TRAINABLE.filter((id) => set.has(id));
  return out.length ? out : TRAINABLE.slice();
}

/** XP from one attack split evenly between the selected stats: [[id, share], ...]. */
export function splitTraining(xp, focus) {
  const amount = Number(xp) || 0;
  if (!(amount > 0)) return [];
  const ids = normalizeFocus(focus);
  return ids.map((id) => [id, amount / ids.length]);
}

/** A whole-number split of total XP between the selected stats, adding up to total exactly. */
export function splitWhole(total, focus) {
  const amount = Math.max(0, Math.floor(Number(total) || 0));
  const ids = normalizeFocus(focus);
  const base = Math.floor(amount / ids.length);
  let rest = amount - base * ids.length;
  return ids.map((id) => [id, base + (rest-- > 0 ? 1 : 0)]);
}
