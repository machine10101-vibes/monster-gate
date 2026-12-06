/**
 * Heals that grow with the hunter.
 *
 * Every Stamina level adds 10 max health, so a hunter runs from 20 health to well past 1000. Potions, food and
 * the flat heals of skills and enchantments were sized for a hunter of about 100 health; a heal of `n` now mends
 * `n` health for every 100 max health, and never less than `n` (a new hunter still gets the full amount).
 */
export const HEAL_BASE_HP = 100;

/** Highest health a hunter can have (20 base, 10 per Stamina level to 99, gear and talents on top). World 1 holds to it too. */
export const MAX_HUNTER_HP = 5000;

/** A heal sized as `n` per 100 max health, for a hunter with `maxHp`. Never less than `n`. */
export function scaleHeal(n, maxHp) {
  const base = Number(n) || 0;
  if (!(base > 0)) return 0;
  const max = Number(maxHp) || 0;
  return Math.max(Math.round(base), Math.round((base * max) / HEAL_BASE_HP));
}

/**
 * Most one heal from another hunter may mend: 60, or 60% of the healed hunter's max health when that is more.
 * World 1 holds every heal on another hunter to this.
 */
export function healCap(maxHp) {
  return Math.max(60, Math.round((Number(maxHp) || 0) * 0.6));
}

/** A potion or food's own wording: how much it restores. */
export function healText(n) {
  return `${n}% of your health (at least ${n})`;
}
