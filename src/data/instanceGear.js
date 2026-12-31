import { GEAR, SETS, setById } from './catalog.js';
import { instanceById, instanceOfMonster } from './instances.js';

/**
 * An instance's overall level also moves the weapons, armor and trinkets that come from it: its relics, the gear its
 * own monsters drop, and what is made from their parts, with the bonus of the full sets. The balance document applies
 * it for the game and World 1 alike (src/data/statOverrides.js); the dashboard previews it with the same functions.
 *
 * At level 250 a one-handed sword deals 76 damage. Slower weapons hit harder, and lighter material gives
 * less defense. Use the same reference for every source, regardless of the boss's original or edited level.
 * Requirements stay put so moving an instance never unequips a hunter's current gear.
 */
const REFERENCE = 250;
const DAMAGE = {
  onesword: 76, twosword: 114, dual: 53, dagger: 62, scythe: 82, spear: 85,
  hammer: 98, twohammer: 128, twoaxe: 120, longbow: 68, shortbow: 50, crossbow: 80, staff: 55, wand: 38,
};
const DEFENSE = { helm: 14, chest: 21, arms: 14, legs: 18, boots: 14, shield: 11, ring: 3, neck: 3, cape: 3, quiver: 2, book: 0 };
const MATERIAL = { metal: 1, leather: 0.78, cloth: 0.6 };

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

// Keep the mix of bonuses on each item. Anchor each field to its peers' median at
// the reference level, so the same bonus on the same slot cannot go backwards.
let anchors;
function bonusAnchor(group, key) {
  if (!anchors) {
    const samples = new Map();
    function record(group, values) {
      for (const field of [...POINTS, ...SHARES]) {
        if (!(values?.[field] > 0)) continue;
        const id = group + '|' + field;
        if (!samples.has(id)) samples.set(id, []);
        samples.get(id).push(values[field]);
      }
    }
    for (const g of GEAR) if (gearInstance(g)) record(slotOf(g), g.bonus);
    for (const s of SETS) if (instanceOfMonster(s.monster)) record(s.tier, s);
    anchors = new Map();
    for (const [id, list] of samples) {
      list.sort((a, b) => a - b);
      anchors.set(id, list[Math.floor(list.length / 2)]);
    }
  }
  return anchors.get(group + '|' + key);
}

const whole = (base, level, power) => base > 0 ? Math.max(1, Math.round(base * (level / REFERENCE) ** power)) : base;
function bonuses(from, group, level, top) {
  const out = {};
  for (const key of POINTS) if (from[key]) out[key] = whole(bonusAnchor(group, key), level, 0.55);
  for (const key of SHARES) if (from[key]) {
    const percent = whole(bonusAnchor(group, key) * 100, level, 0.4);
    out[key] = Math.min(top(key), percent / 100);
  }
  return out;
}

export function scaleGear(g, level) {
  const out = {};
  if (g.type === 'weapon' && typeof g.item?.dmg === 'number') out.dmg = whole(DAMAGE[g.wtype], level, 0.55);
  if (typeof g.def === 'number') {
    const factor = MATERIAL[setById(g.set)?.tier] ?? 1;
    out.def = whole(DEFENSE[g.slot] * factor, level, 0.65);
  }
  if (g.bonus) out.bonus = { ...g.bonus, ...bonuses(g.bonus, slotOf(g), level, (key) => topShare(g, key)) };
  return out;
}

const SAYS = { hp: 'max health', mana: 'max mana', stamina: 'max stamina', spell: 'spell damage', ranged: 'ranged damage', melee: 'melee damage', crit: 'critical chance' };

/** The same for a set worn whole: its numbers, and the line that tells them. */
export function scaleSet(s, level) {
  const next = bonuses(s, s.tier, level, (key) => bestShares().set[key]);
  let line = s.bonus || '';
  for (const [key, n] of Object.entries(next)) {
    line = line.replace(new RegExp(`\\+[\\d.]+%? ${SAYS[key]}`), `+${SHARES.includes(key) ? `${Math.round(n * 1000) / 10}%` : n} ${SAYS[key]}`);
  }
  return { ...next, bonus: line };
}
