/**
 * The Rogue's rules, shared by the game and the World 1 server: the backstab, what counts as hidden, and how the
 * class's passives scale a blow. Pure functions of plain values, so both sides and the tests read one copy.
 */

/** A melee blow that lands on a foe's back is doubled. */
export const BACKSTAB_MULT = 2;
/** How far round from straight behind still counts as the back: a little under 70° to either side. */
export const BACKSTAB_DOT = -0.35;
/** Stealth: base seconds hidden, and the pace of a hunter creeping. */
export const STEALTH_PACE = 0.7;
/** The Rogue's short timers, by the Player field that runs each one down (revealT: just seen, so smoke cannot hide them yet). */
export const ROGUE_TIMERS = ['stealthT', 'evasionT', 'sprintT', 'flurryT', 'cripT', 'danceT', 'blurT', 'revealT'];
/** How long a hunter who has just struck from a Smoke Bomb's smoke stays in plain sight before it hides them again. */
export const SMOKE_REVEAL = 1.2;
/** Stealth cannot be entered this soon after taking a blow: break away first (Gouge, Kidney Shot, Vanish). */
export const STEALTH_CALM = 1.5;

/** Whether the point (px, pz) is behind something at (x, z) that faces `yaw` (forward is sin(yaw), cos(yaw)). */
export function isBehind(x, z, yaw, px, pz) {
  const dx = px - x;
  const dz = pz - z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return false;
  return (dx * Math.sin(yaw || 0) + dz * Math.cos(yaw || 0)) / d < BACKSTAB_DOT;
}

/** A hunter nothing can see just now: in stealth or dancing in the shadows. */
export function isHidden(p) {
  return !!p && ((p.stealthT || 0) > 0 || (p.danceT || 0) > 0);
}

/** The one-handed weapons a Rogue fights with, by catalog weapon type: daggers, one-handed swords, maces and hammers. */
export const ROGUE_WTYPES = ['dagger', 'onesword', 'hammer'];

/** Only one of those finds the gap between the plates: a Rogue with anything else in hand strikes as anyone does. */
export function backstabWeapon(wtype) {
  return ROGUE_WTYPES.includes(wtype);
}

/**
 * How a Rogue's melee blow on one foe is scaled.
 *   behind: the hunter stands at the foe's back.   hidden: the blow comes out of stealth or a Shadow Dance.
 *   opening: it is the first blow of this stealth.   marked: the foe carries the hunter's Death Mark.
 *   has(id): whether the hunter holds a talent.   foe: { stunned, slowed, low } (low: under 35% health).
 * Returns { mult, backstab, opener }: the multiplier, whether it lands as a backstab, and whether Premeditation's
 * opening blow applies (it also pays stamina back).
 */
export function rogueBlow({ behind = false, hidden = false, opening = false, marked = false, has = () => false, foe = {} } = {}) {
  const backstab = behind || hidden || marked;
  let mult = 1;
  if (backstab) {
    mult *= BACKSTAB_MULT;
    if (has('coldblood')) mult *= 1.2;
  }
  const opener = hidden && opening && has('premeditation');
  if (opener) mult *= 1.3;
  if ((foe.stunned || foe.slowed) && has('opportunist')) mult *= 1.15;
  if (foe.low && has('murderousintent')) mult *= 1.2;
  return { mult, backstab, opener };
}

/** A blow Vanish made certain lands as a critical: the same weight a rolled critical carries (combatMath.js). */
export const SURE_CRIT_MULT = 1.8;

/**
 * What World 1 allows a Rogue's melee hit above any other class's (server/damageCheck.js): the backstab with Cold
 * Blood. The smaller passives fit in the headroom every class's stacked buffs already have.
 */
export const ROGUE_HIT_ALLOWANCE = BACKSTAB_MULT * 1.2;

/**
 * The strongest blow a Rogue's skills can honestly land, whatever is in the hand: Eviscerate, Ambush and Death Mark
 * grow with talent points and Strength, not with the weapon. Points spent also buy the passives that stack on them
 * (most are in by about thirty), and the best gear and an ally's mark are counted. `points`: talent points the hunter's level has earned. `strength`: the Strength
 * multiplier. tests/rogue-class.test.js holds this above a full build at every level.
 */
export function rogueSkillBlow(points = 0, strength = 1) {
  const n = Math.max(0, Number(points) || 0);
  return Math.round((144 + 26 * Math.min(27, n)) * (1 + n * 0.05) * Math.max(1, Number(strength) || 1));
}
