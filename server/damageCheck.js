import { SKILLS } from '../src/data/skills.js';
import { ROGUE_HIT_ALLOWANCE, rogueSkillBlow } from '../src/systems/rogue.js';

/**
 * World 1 hits use the damage the hunter's client worked out, exactly as in solo play (combo,
 * crit, weapon, skills, passives, buffs, marks, splash, chains, poison and burn). The server
 * cannot replay every buff, so it bounds what it accepts instead:
 *
 *   - the source kind is known, and a named skill exists and is one the hunter has learned;
 *   - the target is within reach of that kind of hit;
 *   - one hit is no larger than the strongest hit the hunter's weapon allows (HIT_MULT covers
 *     the heavy combo step, a critical, the roll's top end and every stacked passive and buff);
 *   - each hunter's damage to one monster stays inside a rolling budget.
 *
 * A tampered client can therefore hit no harder than a strong honest build, and never one-shot a
 * monster that an honest hunter could not.
 */
export const KINDS = new Set(['melee', 'ranged', 'spell', 'dot']);
export const MAX_HIT = 1500;
/** Strongest honest hit relative to the weapon's base damage (1.5 combo × 1.8 crit × 1.15 roll × ~2.9 buffs). */
export const HIT_MULT = 9;
/** Spells and skills do not scale with the weapon; this is their floor. */
export const SKILL_FLOOR = 120;
export const DOT_CAP = 40;
export const BUDGET_WINDOW_MS = 4000;
/** Hits worth of the strongest hit allowed per monster per window. */
export const BUDGET_HITS = 6;
export const RANGE = { melee: 10, ranged: 34, spell: 34, dot: 64 };

const skillBlow = (grown) => (grown ? rogueSkillBlow(grown.points, grown.strength) : 0);

/**
 * Largest single hit of this kind for a weapon with base damage weaponDmg. A Rogue's melee blow may be a backstab
 * (double, and more with Cold Blood), so their melee cap is that much higher, and never below what their skills reach
 * at their own level (src/systems/rogue.js). grown: { points, strength }, what that level is worth.
 */
export function hitCap(weaponDmg, kind, classId = null, grown = null) {
  const w = Math.max(10, Number(weaponDmg) || 0);
  if (kind === 'dot') return DOT_CAP;
  const weaponHit = Math.round(w * HIT_MULT);
  if (kind !== 'melee') return Math.min(MAX_HIT, Math.max(SKILL_FLOOR, weaponHit));
  const melee = Math.max(90, weaponHit);
  if (classId !== 'rogue') return Math.min(MAX_HIT, melee);
  return Math.min(MAX_HIT, Math.max(Math.round(melee * ROGUE_HIT_ALLOWANCE), skillBlow(grown)));
}

/** How much one hunter may take off one monster inside BUDGET_WINDOW_MS. */
export function budgetFor(weaponDmg, classId = null, grown = null) {
  return Math.max(hitCap(weaponDmg, 'melee', classId, grown), hitCap(weaponDmg, 'spell')) * BUDGET_HITS;
}

/**
 * Validates one client hit. learned is the hunter's learned skill map (or null when unknown);
 * classId is the hunter's saved class (or null), grown what a Rogue's level is worth (hitCap). recent is [{ t, dmg }] for this hunter and monster. Returns { ok, damage } or { ok: false, reason }.
 */
export function checkClientHit({ kind, skill = null, damage, weaponDmg, learned = null, classId = null, grown = null, dist, recent = [], now = Date.now() }) {
  if (!KINDS.has(kind)) return { ok: false, reason: 'Unknown hit.' };
  let raw = Number(damage);
  if (!Number.isFinite(raw) || raw < 1) return { ok: false, reason: 'Invalid damage.' };
  if (skill != null) {
    if (typeof skill !== 'string' || !SKILLS[skill]) return { ok: false, reason: 'Unknown skill.' };
    if (learned && !learned[skill]) return { ok: false, reason: 'Skill not learned.' };
  }
  if (!(Number(dist) <= RANGE[kind])) return { ok: false, reason: 'Monster is out of range.' };
  const cap = hitCap(weaponDmg, kind, classId, grown);
  // A Rogue's finisher with everything stacked can honestly pass the hard ceiling: it lands at the ceiling.
  if (raw > cap && cap === MAX_HIT && kind === 'melee' && classId === 'rogue' && raw <= skillBlow(grown)) raw = cap;
  if (raw > cap) return { ok: false, reason: 'Hit is too strong.' };
  const spent = recent.filter((h) => now - h.t < BUDGET_WINDOW_MS).reduce((s, h) => s + h.dmg, 0);
  if (spent + raw > budgetFor(weaponDmg, classId, grown)) return { ok: false, reason: 'Too much damage too fast.' };
  return { ok: true, damage: Math.floor(raw) };
}
