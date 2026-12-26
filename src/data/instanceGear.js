import { GEAR, SETS } from './catalog.js';
import { instanceById, instanceOfMonster } from './instances.js';

/**
 * An instance's overall level also moves the weapons, armor and trinkets that come from it: its relics, the gear its
 * own monsters drop, and what is made from their parts, with the bonus of the full sets. The balance document applies
 * it for the game and World 1 alike (src/data/statOverrides.js); the dashboard previews it with the same functions.
 *
 * The powers are fits over the built-in instance gear against the level of the instance it comes from, so a piece ends
 * up near what the game gives at that level. Level requirements stay: raising one would take the piece off its wearer.
 */
export const GEAR_DAMAGE_POWER = 0.45;
export const GEAR_DEFENSE_POWER = 0.65;
export const GEAR_BONUS_POWER = 0.3;

/** Bonuses kept as shares (0.12 = 12%). They never pass the best built-in piece of their slot: World 1's limit on one hit counts on it. */
const SHARES = ['spell', 'ranged', 'melee', 'crit'];
const POINTS = ['hp', 'mana', 'stamina'];
const slotOf = (g) => g.slot || g.wtype;

/** The instance a piece of gear comes from, or null. One made from the parts of several bosses belongs to none. */
export const gearInstance = (g) => instanceById(g.instance) || instanceOfMonster(g.monster);

// Read once, from the built-in numbers: applyStatOverrides puts those back before it asks.
let best = null;
function bestShares() {
  if (best) return best;
  best = { gear: new Map(), set: {} };
  for (const key of SHARES) {
    best.set[key] = Math.max(...SETS.map((s) => s[key] || 0));
    for (const g of GEAR) {
      const at = `${slotOf(g)}|${g.cls || ''}|${key}`;
      best.gear.set(at, Math.max(best.gear.get(at) || 0, g.bonus?.[key] || 0));
    }
  }
  return best;
}
/** A piece for one class is measured against that class's pieces and everyone's, one for everyone against everyone's. */
const topShare = (g, key) => Math.max(...[g.cls || '', ''].map((cls) => bestShares().gear.get(`${slotOf(g)}|${cls}|${key}`) || 0));

const whole = (n, ratio, power) => (n > 0 ? Math.max(1, Math.round(n * ratio ** power)) : n);
const share = (n, ratio, top) => (n > 0 ? Math.min(top, Math.max(0.01, Math.round(n * ratio ** GEAR_BONUS_POWER * 100) / 100)) : n);
function bonuses(from, ratio, top) {
  const out = {};
  for (const key of POINTS) if (from[key]) out[key] = whole(from[key], ratio, GEAR_BONUS_POWER);
  for (const key of SHARES) if (from[key]) out[key] = share(from[key], ratio, top(key));
  return out;
}

/** What a built-in piece becomes when its instance goes to `ratio` times its level: { dmg, def, bonus }, those it has. */
export function scaleGear(g, ratio) {
  const out = {};
  if (typeof g.item?.dmg === 'number' && g.type === 'weapon') out.dmg = whole(g.item.dmg, ratio, GEAR_DAMAGE_POWER);
  if (typeof g.def === 'number') out.def = whole(g.def, ratio, GEAR_DEFENSE_POWER);
  if (g.bonus) out.bonus = { ...g.bonus, ...bonuses(g.bonus, ratio, (key) => topShare(g, key)) };
  return out;
}

const SAYS = { hp: 'max health', mana: 'max mana', stamina: 'max stamina', spell: 'spell damage', ranged: 'ranged damage', melee: 'melee damage', crit: 'critical chance' };

/** The same for a set worn whole: its numbers, and the line that tells them. */
export function scaleSet(s, ratio) {
  const next = bonuses(s, ratio, (key) => bestShares().set[key]);
  let line = s.bonus || '';
  for (const [key, n] of Object.entries(next)) {
    line = line.replace(new RegExp(`\\+[\\d.]+%? ${SAYS[key]}`), `+${SHARES.includes(key) ? `${Math.round(n * 100)}%` : n} ${SAYS[key]}`);
  }
  return { ...next, bonus: line };
}
