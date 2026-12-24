import { SKILLS } from '../src/data/skills.js';
import { ROGUE_HIT_ALLOWANCE } from '../src/systems/rogue.js';

/**
 * World 1 hits use the damage the hunter's client worked out, exactly as in solo play (combo,
 * crit, weapon, skills, passives, buffs, marks, splash, chains, poison and burn). The server
 * cannot replay every buff, so it bounds what it accepts instead:
 *
 *   - the source kind is known, and a named skill exists and is one the hunter has learned;
 *   - the target is within reach of that kind of hit;
 *   - one hit is no larger than the strongest the hunter's weapon allows (HIT_MULT covers the heavy combo step, a
 *     critical, the roll's top end and a new hunter's passives and buffs) or their class can land at their level
 *     (STRONGEST);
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

/** Talent points a hunter can spend: every rank of every talent, attribute and mastery of a class. */
const MOST_POINTS = 63;
/**
 * The strongest hits each class can honestly land, by talent points earned: [from, low, to, high] stays at low up to
 * `from` points, climbs evenly to high at `to`, and stays there. A skill grows with points and gear and not with the
 * weapon, so its numbers are damage before the 5% every point adds. A swing or a shot of the weapon in hand is
 * counted in times the weapon. Both allow the best gear, every buff of the class, a critical at the top of its roll, a
 * weakened foe and an ally's mark. Kinds left out stay under the limits every class has.
 * server/tests/honest-hits.test.js plays every skill and weapon at every number of points against this.
 */
const STRONGEST = {
  warrior: { skill: { melee: [0, 109, 47, 814], ranged: [25, 49, 26, 88] }, swing: { melee: [0, 12.3, 28, 82] } },
  paladin: { skill: { melee: [0, 77, 13, 171], spell: [8, 311, 36, 1245] }, swing: { melee: [0, 12.5, 18, 30.2], spell: [1, 11.8, 24, 37.4] } },
  rogue: { skill: { melee: [0, 106, 29, 840] }, swing: { melee: [0, 17.6, 17, 51] } },
  mage: { skill: { spell: [0, 111, 41, 450] }, swing: { melee: [0, 9, 1, 9], spell: [0, 9.6, 41, 37] }, procs: 1.5 },
  ranger: { skill: { spell: [0, 91, 31, 207], ranged: [6, 225, 21, 1213] }, swing: { melee: [0, 12.7, 1, 12.7], ranged: [0, 12.6, 24, 35.7] } },
};
/** What a hit can set off lands as a spell: Godslayer's judgment, the strongest, deals 1.2 times the hit. A Mage's Shatter adds a quarter. */
const PROC_SHARE = 1.2;
/** One tick of the strongest burn a hit can leave: a tenth of it, less the mark, which burns do not get. */
const DOT_SHARE = 0.06;

const ramp = ([from, low, to, high], n) => low + (high - low) * Math.min(1, Math.max(0, (n - from) / (to - from)));

/** The strongest hit of this kind from the hunter's own hand at their level; 0 when class or level is not known. */
function ownBlow(kind, weaponDmg, classId, grown) {
  const best = STRONGEST[classId];
  if (!best || !grown) return 0;
  const n = Math.min(MOST_POINTS, Math.max(0, Number(grown.points) || 0));
  const skill = best.skill[kind] ? ramp(best.skill[kind], n) * (1 + n * 0.05) : 0;
  const swing = best.swing[kind] ? ramp(best.swing[kind], n) * weaponDmg : 0;
  return Math.round(Math.max(skill, swing) * (kind === 'melee' ? Math.max(1, Number(grown.strength) || 1) : 1));
}

/** The same, with what the hit sets off. It can pass MAX_HIT: a full build's finisher does. */
function honestBlow(kind, weaponDmg, classId, grown) {
  if (kind !== 'spell' && kind !== 'dot') return ownBlow(kind, weaponDmg, classId, grown);
  const most = Math.max(...['melee', 'ranged', 'spell'].map((k) => ownBlow(k, weaponDmg, classId, grown)));
  return Math.round(most * (kind === 'dot' ? DOT_SHARE : STRONGEST[classId]?.procs || PROC_SHARE));
}

/**
 * Largest single hit of this kind for a weapon with base damage weaponDmg. A Rogue's melee blow may be a backstab
 * (double, and more with Cold Blood), so their melee cap is that much higher. classId and grown, { points, strength }
 * (what the hunter's level is worth), raise it to what the class can land at that level.
 */
export function hitCap(weaponDmg, kind, classId = null, grown = null) {
  const w = Math.max(10, Number(weaponDmg) || 0);
  const honest = honestBlow(kind, w, classId, grown);
  if (kind === 'dot') return Math.max(DOT_CAP, Math.min(Math.round(MAX_HIT * DOT_SHARE), honest));
  const weaponHit = Math.round(w * HIT_MULT);
  if (kind !== 'melee') return Math.min(MAX_HIT, Math.max(SKILL_FLOOR, weaponHit, honest));
  const melee = Math.max(90, weaponHit);
  return Math.min(MAX_HIT, Math.max(classId === 'rogue' ? Math.round(melee * ROGUE_HIT_ALLOWANCE) : melee, honest));
}

/** How much one hunter may take off one monster inside BUDGET_WINDOW_MS. */
export function budgetFor(weaponDmg, classId = null, grown = null) {
  return Math.max(hitCap(weaponDmg, 'melee', classId, grown), hitCap(weaponDmg, 'spell', classId, grown)) * BUDGET_HITS;
}

/**
 * Validates one client hit. learned is the hunter's learned skill map (or null when unknown);
 * classId is the hunter's saved class (or null), grown what the hunter's level is worth (hitCap). recent is [{ t, dmg }] for this hunter and monster. Returns { ok, damage } or { ok: false, reason }.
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
  // A full build can honestly pass the hard ceiling: the hit lands at the ceiling.
  if (raw > cap && raw <= honestBlow(kind, Math.max(10, Number(weaponDmg) || 0), classId, grown)) raw = cap;
  if (raw > cap) return { ok: false, reason: 'Hit is too strong.' };
  const spent = recent.filter((h) => now - h.t < BUDGET_WINDOW_MS).reduce((s, h) => s + h.dmg, 0);
  if (spent + raw > budgetFor(weaponDmg, classId, grown)) return { ok: false, reason: 'Too much damage too fast.' };
  return { ok: true, damage: Math.floor(raw) };
}
