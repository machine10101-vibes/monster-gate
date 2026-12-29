import { randomBytes } from 'node:crypto';
import { CHAMPIONS, championSkill } from '../src/data/champions.js';
import { CORE_SLOTS, GEAR, gearById, isToolGear, setById } from '../src/data/catalog.js';
import { SKILL_ORDER, levelForXp, xpForLevel } from '../src/data/gathering.js';
import { arenaSkill } from '../src/data/arenaSkills.js';
import { armorDefense, hunterLevel } from '../src/data/combatStats.js';
import { SKILLS } from '../src/data/skills.js';
import { ITEMS } from '../src/data/items.js';
import { meetsGear, usableArmor } from './gearGate.js';
import { EVEN_HEALTH, EVEN_LEVEL, maySkill } from '../src/data/evenFooting.js';

/** What a fight is settled by; the trades do not come into it. */
const FIGHT_STATS = SKILL_ORDER.slice(0, 6);
/** The great skills come to hunters late (src/data/skills.js), and to champions no sooner. */
const CROWN_LEVEL = 30;
const TIERS = { warrior: 'metal', paladin: 'metal', ranger: 'leather', rogue: 'leather', mage: 'cloth' };

/** A weapon's weight against the plainest of its kind: bows and wands are given less damage for the same standing. */
const standing = (item) => (item.dmg || 9) / (item.kind === 'ranged' ? 7 : 9);
const handOf = (p) => {
  const g = gearById(Object.prototype.hasOwnProperty.call(p, 'combatWeapon') ? p.combatWeapon : p.weapon);
  return g?.item && meetsGear(p, g) ? g.item : ITEMS[0];
};

/** What the hunters in a match bring to it, between them: the measure its champions are drawn up to. */
export function measureOf(hunters) {
  const mean = (read) => hunters.reduce((n, p) => n + read(p), 0) / hunters.length;
  return {
    stats: Object.fromEntries(FIGHT_STATS.map((id) => [id, mean((p) => levelForXp(p[id + 'Xp'] || 0, id))])),
    hp: mean((p) => p.maxHp || 20),
    weapon: mean((p) => standing(handOf(p))),
    defense: mean((p) => armorDefense(usableArmor(p), handOf(p))),
  };
}

let even = null;
/** What a hunter of EVEN_LEVEL usually brings: health by level, a sword and armour near the best they may wear. */
export function evenMeasure() {
  if (even) return even;
  const p = { maxHp: EVEN_HEALTH, combatArmor: {} };
  for (const s of FIGHT_STATS) p[`${s}Xp`] = xpForLevel(EVEN_LEVEL, s);
  const may = (g) => ['reqStrength', 'reqAttack', 'reqDefense', 'reqLevel'].every((k) => (g[k] || 0) <= EVEN_LEVEL);
  const swords = GEAR.filter((g) => g.type === 'weapon' && g.item && g.wtype === 'onesword' && !isToolGear(g) && may(g)).sort((a, b) => a.item.dmg - b.item.dmg);
  p.combatWeapon = swords[Math.floor(swords.length * 0.75)]?.id || null;
  const best = {};
  for (const g of GEAR) {
    if (g.type !== 'armor' || !['helm', 'chest', 'legs', 'arms', 'boots'].includes(g.slot) || !may(g) || g.reqAgility || g.reqSpirit || g.reqStrength) continue;
    if (!best[g.slot] || (g.def || 0) > best[g.slot].def) best[g.slot] = g;
  }
  p.combatArmor = Object.fromEntries(Object.entries(best).map(([slot, g]) => [slot, g.id]));
  return (even = measureOf([p]));
}

/**
 * Who comes out for a match: `n` champions, none twice and none of the `taken`, of as many different classes as there
 * are. `first` is the one asked for, if anybody is.
 */
export function drawChampions(n, random, { taken = [], first = null } = {}) {
  const left = CHAMPIONS.filter((c) => !taken.includes(c.id));
  const out = first ? left.splice(left.findIndex((c) => c.id === first), 1) : [];
  while (out.length < n && left.length) {
    const met = new Set(out.map((c) => c.cls));
    let from = left.filter((c) => !met.has(c.cls));
    if (!from.length) from = left;
    const [c] = left.splice(left.indexOf(from[Math.min(from.length - 1, Math.floor(random() * from.length))]), 1);
    out.push(c);
  }
  return out;
}

/** The piece nearest a wanted weight that they have the levels for. */
const nearest = (pieces, champion, weigh, want) => {
  let best = null;
  let gap = Infinity;
  for (const g of pieces) {
    const d = Math.abs(weigh(g) - want);
    if (d < gap && meetsGear(champion, g)) { best = g; gap = d; }
  }
  return best;
};

/** Weapon and armour of their own class, as near the hunters' own in weight as their levels let them carry. */
function outfit(champion, spec, measure) {
  const arms = GEAR.filter((g) => g.type === 'weapon' && g.item && spec.arms.includes(g.wtype) && !isToolGear(g));
  // The kind they like best, unless another is much nearer the weight.
  const liked = spec.arms.map((kind) => nearest(arms.filter((g) => g.wtype === kind), champion, (g) => standing(g.item), measure.weapon)).filter(Boolean);
  const off = (g) => Math.abs(standing(g.item) - measure.weapon);
  const weapon = liked.find((g) => off(g) <= Math.min(...liked.map(off)) + 0.8) || null;
  const pieces = {};
  for (const g of GEAR) if (g.type === 'armor' && g.set && CORE_SLOTS.includes(g.slot) && setById(g.set)?.tier === TIERS[spec.cls]) (pieces[g.set] ||= []).push(g);
  const wants = measure.defense * (spec.shield ? 0.85 : 1);
  const weights = Object.values(pieces)
    .filter((list) => list.length >= 4 && list.every((g) => meetsGear(champion, g)))
    .map((list) => ({ list, gap: Math.abs(list.reduce((n, g) => n + (g.def || 0), 0) - wants) }))
    .sort((a, b) => a.gap - b.gap);
  // Two champions of a kind are not to look alike: of the nearest few, each has their own.
  const fair = weights.filter((w) => w.gap <= (weights[0]?.gap || 0) + 3).slice(0, 4);
  const suit = fair.length ? fair[CHAMPIONS.findIndex((x) => x.id === spec.id) % fair.length].list : [];
  const armor = Object.fromEntries(suit.map((g) => [g.slot, g.id]));
  if (spec.shield) armor.shield = nearest(GEAR.filter((g) => g.slot === 'shield'), champion, (g) => g.def || 0, measure.defense * 0.15)?.id;
  if (spec.book && weapon?.wtype === 'wand') armor.book = nearest(GEAR.filter((g) => g.slot === 'book'), champion, (g) => g.reqLevel || 0, measure.stats.strength)?.id;
  if (spec.quiver) armor.quiver = nearest(GEAR.filter((g) => g.slot === 'quiver'), champion, () => 0, 0)?.id;
  if (spec.cape && meetsGear(champion, gearById(spec.cape))) armor.cape = spec.cape;
  for (const k of Object.keys(armor)) if (!armor[k]) delete armor[k];
  return { weapon, armor };
}

/**
 * A champion ready for a match: everything World 1 reads off a hunter's session in a fight, and nothing it would save.
 * There is no connection behind it (`ws` null) and it is never put among World 1's players. `health` is their share of
 * the hunters' own, where a bout names one, and `cap` the level their skills are taken up to on even footing. `own`
 * { level, weapon, armor }: a hunter for hire (src/data/hirelings.js), who has a level and gear and is not measured by anybody.
 */
export function makeChampion(spec, measure, difficulty, health = null, cap = null, own = null) {
  const skill = championSkill(difficulty);
  const c = {
    id: `c_${spec.id}_${randomBytes(4).toString('hex')}`, champion: spec.id, title: spec.title, skill, ws: null, authed: true, gone: false, guest: false, userId: null, charId: null,
    name: spec.name, classId: spec.cls, look: { ...spec.look, cls: spec.cls }, sheath: null, zone: 'Oakhollow',
    x: 0, y: 0, z: 0, yaw: 0, move: 0, anim: 0, combo: 0, attack_u: 0, block: false, act: null,
    pvpRating: 0, pvpWins: 0, pvpLosses: 0, pvpLog: null, skillsLearned: {}, last: 0,
  };
  for (const id of FIGHT_STATS) {
    const level = Math.max(1, Math.min(99, Math.round(measure.stats[id] * (spec.stats?.[id] || 1))));
    c[id + 'Xp'] = xpForLevel(level, id);
  }
  c.maxHp = c.hp = Math.max(8, Math.round(measure.hp * (health ?? skill.health)));
  const { weapon, armor } = own ? { weapon: gearById(own.weapon), armor: own.armor } : outfit(c, spec, measure);
  c.weapon = c.combatWeapon = weapon?.id || null;
  c.held = weapon?.item?.held || 'blade';
  // What it stops goes by the pieces; what every screen draws, by the set each is of, as a hunter's own report has it.
  c.combatArmor = armor;
  c.armor = Object.fromEntries(Object.entries(armor).map(([slot, id]) => [slot, slot === 'cape' || slot === 'quiver' || slot === 'neck' ? id : gearById(id)?.set]).filter(([slot, look]) => look && slot !== 'ring'));
  c.level = own?.level || hunterLevel((stat) => levelForXp(c[stat + 'Xp'] || 0, stat));
  const learned = (ids) => ids.map(arenaSkill).filter((a) => a && !a.capstone && a.level <= c.level && maySkill(a, cap));
  c.kit = learned(spec.kit).slice(0, skill.skills);
  // Too young for any of their own yet: whatever their class learns first.
  if (!c.kit.length) c.kit = learned(Object.keys(SKILLS).filter((id) => SKILLS[id].classId === spec.cls && SKILLS[id].kind !== 'passive')).slice(0, 2);
  if (skill.id === 'hard' && c.level >= CROWN_LEVEL && maySkill(arenaSkill(spec.crown), cap)) c.kit.push(arenaSkill(spec.crown));
  for (const a of c.kit) c.skillsLearned[a.id] = true;
  return c;
}
