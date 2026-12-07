/**
 * Enchanting: a hunter's craft skill (levels 1-99). The Enchanting Trainer in Oakhollow teaches each enchantment
 * for gold once the hunter's Enchanting level reaches it. Open the Enchanting window from the Enchanting tile in the
 * Stats page, pick a piece of gear from the bag (or one worn) and bind a known enchantment to it for a reagent fee.
 * Every enchantment bound pays Enchanting experience. One enchantment per piece; a new one replaces the old.
 *
 * Effects (all small: they stack across a whole outfit and are capped in enchantMods / armorEnchantChances):
 *   stats   - { melee, ranged, spell } add to damage (0.05 = +5%), crit adds chance, hp/mana/stamina add points,
 *             dr adds damage reduction, haste speeds skill recovery, speed adds to move speed.
 *   leech   - share of each landed hit's damage healed (weapon only).
 *   proc    - on a landed hit: { chance, type, power } (weapon only). power is bonus damage as a share of the hit.
 *   guard   - when struck: { chance, type, power } (armor only).
 *   regen   - health mended every 4 seconds (armor only).
 *   phoenix - once every PHOENIX_COOLDOWN seconds a killing blow leaves the hunter at a share of health instead.
 * `fx` names the visual style drawn on the enchanted gear (src/systems/enchantFx.js).
 */

export const ENCHANT_TARGET = { weapon: 'Weapon', armor: 'Armor' };

/** Seconds between Phoenix rebirths. */
export const PHOENIX_COOLDOWN = 120;

/** Caps on what a whole outfit of enchantments can add. */
export const ENCHANT_CAPS = { hp: 160, mana: 80, stamina: 40, dr: 0.12, speed: 0.1, haste: 0.15, guard: 0.5, regen: 4 };

const W = 'weapon';
const A = 'armor';

/** Every enchantment, in the order the trainer teaches them. */
export const ENCHANTS = [
  // ---------------------------------------------------------------- weapons
  { id: 'sharpness', name: 'Sharpness', level: 1, target: W, fx: 'glint', color: '#e8f0ff', stats: { melee: 0.05, ranged: 0.05, spell: 0.05 }, desc: 'A whetted edge of light. +5% damage.' },
  { id: 'ember', name: 'Ember', level: 4, target: W, fx: 'fire', color: '#ff7a2a', proc: { chance: 0.08, type: 'burn', power: 0.15 }, desc: '8% chance on hit to set the foe burning.' },
  { id: 'frostbite', name: 'Frostbite', level: 8, target: W, fx: 'frost', color: '#9fe0ff', proc: { chance: 0.08, type: 'chill', power: 0.2 }, desc: '8% chance on hit to chill the foe, slowing it.' },
  { id: 'venom', name: 'Venom', level: 12, target: W, fx: 'poison', color: '#6ae04a', proc: { chance: 0.1, type: 'poison', power: 0.12 }, desc: '10% chance on hit to poison the foe. Green venom drips from the blade.' },
  { id: 'vampiric', name: 'Vampiric', level: 16, target: W, fx: 'blood', color: '#d01828', leech: 0.06, proc: { chance: 0.08, type: 'drain', power: 0.3 }, desc: 'Every hit drinks 6% of its damage as health; 8% chance to drain the foe outright. Blood drips from the weapon.' },
  { id: 'spark', name: 'Spark', level: 20, target: W, fx: 'lightning', color: '#ffe85a', proc: { chance: 0.1, type: 'shock', power: 0.35 }, desc: '10% chance on hit to shock the foe for bonus damage.' },
  { id: 'keen', name: 'Keen', level: 25, target: W, fx: 'goldglint', color: '#ffd24a', stats: { crit: 0.04 }, desc: '+4% critical chance.' },
  { id: 'thunderclap', name: 'Thunderclap', level: 30, target: W, fx: 'storm', color: '#a8b8ff', proc: { chance: 0.06, type: 'stun', power: 0.3 }, desc: '6% chance on hit to stun the foe with a thunderclap.' },
  { id: 'smite', name: 'Holy Smite', level: 35, target: W, fx: 'holy', color: '#fff2b0', proc: { chance: 0.08, type: 'holy', power: 0.45 }, desc: '8% chance on hit to call down holy light: bonus damage, and it mends you.' },
  { id: 'shadowbite', name: 'Shadowbite', level: 40, target: W, fx: 'shadow', color: '#8a4aff', proc: { chance: 0.09, type: 'shadow', power: 0.55 }, desc: '9% chance on hit for a bite of shadow: heavy bonus damage.' },
  { id: 'inferno', name: 'Inferno', level: 45, target: W, fx: 'inferno', color: '#ff4a12', stats: { melee: 0.02, ranged: 0.02, spell: 0.02 }, proc: { chance: 0.1, type: 'inferno', power: 0.4 }, desc: '+2% damage. 10% chance on hit to explode in flame, burning every foe close by.' },
  { id: 'glacier', name: 'Glacier', level: 50, target: W, fx: 'glacier', color: '#c8f4ff', proc: { chance: 0.1, type: 'freeze', power: 0.4 }, desc: '10% chance on hit to freeze the foe solid and chill those around it.' },
  { id: 'soulreaper', name: 'Soul Reaper', level: 55, target: W, fx: 'soul', color: '#6affd8', leech: 0.05, proc: { chance: 1, type: 'reap', power: 0.35 }, desc: 'Every hit drinks 5% of its damage. Foes under 30% health take 35% more from each hit as their soul is torn loose.' },
  { id: 'tempest', name: 'Tempest', level: 60, target: W, fx: 'tempest', color: '#7ad8ff', stats: { haste: 0.05 }, proc: { chance: 0.12, type: 'chain', power: 0.4 }, desc: 'Skills recover 5% faster. 12% chance on hit for lightning to leap to two more foes.' },
  { id: 'bloodlust', name: 'Bloodlust', level: 65, target: W, fx: 'bloodstorm', color: '#ff1a2a', leech: 0.08, stats: { melee: 0.06 }, desc: 'Melee +6%, and every hit drinks 8% of its damage. The weapon runs with blood.' },
  { id: 'plague', name: 'Plague', level: 70, target: W, fx: 'plague', color: '#a8e030', proc: { chance: 0.14, type: 'plague', power: 0.18 }, desc: '14% chance on hit to spread a plague to the foe and everything near it.' },
  { id: 'dragonfire', name: 'Dragonfire', level: 75, target: W, fx: 'dragon', color: '#ff9a1a', proc: { chance: 0.12, type: 'dragon', power: 0.7 }, desc: '12% chance on hit for dragon breath: a roaring blast and a deep burn.' },
  { id: 'starfall', name: 'Starfall', level: 80, target: W, fx: 'star', color: '#e0d0ff', proc: { chance: 0.1, type: 'star', power: 0.8 }, desc: '10% chance on hit to bring a falling star down on the foe and all around it.' },
  { id: 'voidrend', name: 'Void Rend', level: 85, target: W, fx: 'void', color: '#b040ff', stats: { crit: 0.03 }, proc: { chance: 0.12, type: 'void', power: 1 }, desc: '+3% critical chance. 12% chance on hit to tear the void open: double damage.' },
  { id: 'celestial', name: 'Celestial', level: 90, target: W, fx: 'celestial', color: '#bfe8ff', stats: { melee: 0.08, ranged: 0.08, spell: 0.08, crit: 0.04 }, desc: '+8% damage and +4% critical chance. Stars turn about the weapon.' },
  { id: 'eclipse', name: 'Eclipse', level: 95, target: W, fx: 'eclipse', color: '#ffb84a', leech: 0.04, proc: { chance: 0.14, type: 'eclipse', power: 0.9 }, desc: 'Every hit drinks 4%. 14% chance on hit for sun and moon to strike together: bonus damage, a burn and a chill.' },
  { id: 'godslayer', name: 'Godslayer', level: 99, target: W, fx: 'godslayer', color: '#ffe680', leech: 0.05, stats: { melee: 0.1, ranged: 0.1, spell: 0.1, crit: 0.05 }, proc: { chance: 0.1, type: 'judgment', power: 1.2 }, desc: 'The master enchantment. +10% damage, +5% critical chance, every hit drinks 5%, and 10% chance on hit for divine judgment.' },

  // ---------------------------------------------------------------- armor
  { id: 'vitality', name: 'Vitality', level: 2, target: A, fx: 'vital', color: '#7cf08a', stats: { hp: 20 }, desc: '+20 max health.' },
  { id: 'spiritwell', name: 'Spirit Well', level: 6, target: A, fx: 'arcane', color: '#6fb8ff', stats: { mana: 10 }, desc: '+10 max spirit.' },
  { id: 'fortitude', name: 'Fortitude', level: 10, target: A, fx: 'amber', color: '#f2c542', stats: { stamina: 8 }, desc: '+8 max stamina.' },
  { id: 'thorns', name: 'Thorns', level: 14, target: A, fx: 'thorns', color: '#8ac040', guard: { chance: 0.25, type: 'thorns', power: 4 }, desc: 'When struck, 25% chance to drive thorns into the attacker.' },
  { id: 'warding', name: 'Warding', level: 18, target: A, fx: 'ward', color: '#d8e0ea', stats: { dr: 0.02 }, desc: '2% less damage taken.' },
  { id: 'swiftness', name: 'Swiftness', level: 22, target: A, fx: 'wind', color: '#c8fff0', stats: { speed: 0.04 }, desc: '+4% move speed.' },
  { id: 'regeneration', name: 'Regeneration', level: 28, target: A, fx: 'regen', color: '#5af07a', regen: 2, desc: 'Mends 2% of your health every 4 seconds (at least 2).' },
  { id: 'frostward', name: 'Frost Ward', level: 33, target: A, fx: 'frost', color: '#9fe0ff', guard: { chance: 0.2, type: 'chill', power: 0 }, desc: 'When struck, 20% chance to chill the attacker.' },
  { id: 'flamemantle', name: 'Flame Mantle', level: 38, target: A, fx: 'fire', color: '#ff7a2a', guard: { chance: 0.2, type: 'burn', power: 3 }, desc: 'When struck, 20% chance to set the attacker burning.' },
  { id: 'stoneskin', name: 'Stoneskin', level: 42, target: A, fx: 'stone', color: '#b0a090', stats: { dr: 0.02, hp: 40 }, desc: '2% less damage taken and +40 max health.' },
  { id: 'manashield', name: 'Mana Shield', level: 48, target: A, fx: 'arcane', color: '#6fb8ff', stats: { mana: 8 }, guard: { chance: 0.12, type: 'barrier', power: 0.3 }, desc: '+8 max spirit. When struck, 12% chance to raise a barrier: 30% less damage for 3 seconds.' },
  { id: 'celerity', name: 'Celerity', level: 53, target: A, fx: 'wind', color: '#c8fff0', stats: { haste: 0.03, speed: 0.01 }, desc: 'Skills recover 3% faster and +1% move speed.' },
  { id: 'lifebloom', name: 'Lifebloom', level: 58, target: A, fx: 'bloom', color: '#ff9ad8', guard: { chance: 0.18, type: 'heal', power: 0.1 }, desc: 'When struck, 18% chance to bloom and mend 10% of your health.' },
  { id: 'guardian', name: 'Guardian', level: 63, target: A, fx: 'holy', color: '#fff2b0', stats: { dr: 0.02 }, desc: '2% less damage taken.' },
  { id: 'stormmantle', name: 'Storm Mantle', level: 68, target: A, fx: 'lightning', color: '#ffe85a', guard: { chance: 0.2, type: 'shock', power: 8 }, desc: 'When struck, 20% chance to lash the attacker with lightning.' },
  { id: 'juggernaut', name: 'Juggernaut', level: 73, target: A, fx: 'stone', color: '#b0a090', stats: { hp: 60, dr: 0.02 }, desc: '+60 max health and 2% less damage taken.' },
  { id: 'phantom', name: 'Phantom', level: 78, target: A, fx: 'phantom', color: '#c0b8ff', stats: { speed: 0.02 }, guard: { chance: 0.1, type: 'phase', power: 1.5 }, desc: '+2% move speed. When struck, 10% chance to fade from the world for 1.5 seconds.' },
  { id: 'titan', name: 'Titan', level: 83, target: A, fx: 'titan', color: '#ffb060', stats: { hp: 80, stamina: 8 }, desc: '+80 max health and +8 max stamina.' },
  { id: 'phoenix', name: 'Phoenix', level: 88, target: A, fx: 'phoenix', color: '#ff8a1a', phoenix: 0.4, desc: `A killing blow leaves you at 40% health instead, in a burst of fire. Once every ${PHOENIX_COOLDOWN} seconds.` },
  { id: 'aegis', name: 'Aegis', level: 93, target: A, fx: 'aegis', color: '#ffe680', stats: { dr: 0.025 }, guard: { chance: 0.2, type: 'thorns', power: 10 }, desc: '2.5% less damage taken. When struck, 20% chance to strike back with holy force.' },
  { id: 'eternity', name: 'Eternity', level: 97, target: A, fx: 'eternity', color: '#f0e8ff', stats: { hp: 80, mana: 16 }, regen: 2, desc: '+80 max health, +16 max spirit, and mends 2% of your health every 4 seconds (at least 2).' },
];

export const ENCHANT_BY_ID = Object.fromEntries(ENCHANTS.map((e) => [e.id, e]));

export const enchantById = (id) => ENCHANT_BY_ID[id] || null;

/** Gold the Enchanting Trainer asks to teach an enchantment. */
export function learnGold(e) {
  return Math.round(15 + e.level * e.level * 4);
}

/**
 * Essence: what an enchantment is bound with. It comes only from disenchanting weapons and armor
 * (src/data/disenchant.js). Each type of essence is a grade, and a piece gives the grade that matches its level.
 * An enchantment needs essence of its own grade, plus essence of the grade below from Enchanting 20 on; both
 * amounts grow with the enchantment's level.
 */
export const ESSENCE_GRADES = [
  { grade: 1, id: 'essence_faint', name: 'Faint Essence', from: 1, to: 19, color: '#cfd8ea', hi: 0xe8f0ff, lo: 0x8a9ab8, price: 3, desc: 'A pale wisp of magic drawn out of low-level gear. Binds enchantments up to Enchanting 19.' },
  { grade: 2, id: 'essence_lesser', name: 'Lesser Essence', from: 20, to: 39, color: '#6ae07a', hi: 0x9effa8, lo: 0x2a8a3a, price: 8, desc: 'A green spark of magic drawn out of level 20 to 39 gear. Binds enchantments from Enchanting 20.' },
  { grade: 3, id: 'essence_greater', name: 'Greater Essence', from: 40, to: 59, color: '#5aa8ff', hi: 0x9ad0ff, lo: 0x1a5ab0, price: 20, desc: 'A blue shard of magic drawn out of level 40 to 59 gear. Binds enchantments from Enchanting 40.' },
  { grade: 4, id: 'essence_radiant', name: 'Radiant Essence', from: 60, to: 79, color: '#c06aff', hi: 0xe0b0ff, lo: 0x6a20b0, price: 45, desc: 'A violet crystal of magic drawn out of level 60 to 79 gear. Binds enchantments from Enchanting 60.' },
  { grade: 5, id: 'essence_celestial', name: 'Celestial Essence', from: 80, to: 99, color: '#ffd24a', hi: 0xfff0a0, lo: 0xc08010, price: 100, desc: 'A golden star of magic drawn out of level 80 and higher gear. Binds the master enchantments from Enchanting 80.' },
];

export const ESSENCE_BY_ID = Object.fromEntries(ESSENCE_GRADES.map((g) => [g.id, g]));

/** The essence grade for a level (an enchantment's, or a piece of gear's), 1 to 99. */
export function essenceGrade(level) {
  const lv = Math.max(1, Math.min(99, Math.floor(Number(level) || 1)));
  return ESSENCE_GRADES.find((g) => lv >= g.from && lv <= g.to) || ESSENCE_GRADES[ESSENCE_GRADES.length - 1];
}

/**
 * The essence binding an enchantment costs, highest grade first: [{ id, name, n }]. Its own grade rises one
 * essence every 5 levels inside its band (1 to 4); the grade below starts at 4 (Enchanting 20) and keeps rising
 * to 14 (Enchanting 99). Grade 1 enchantments need Faint Essence only, 1 at Enchanting 1 up to 5 at 19.
 */
export function essenceCost(e) {
  if (!e) return [];
  const g = essenceGrade(e.level);
  const top = g.grade === 1 ? 1 + Math.floor(e.level / 4) : 1 + Math.floor((e.level - g.from) / 5);
  const out = [{ id: g.id, name: g.name, n: top }];
  const below = ESSENCE_GRADES[g.grade - 2];
  if (below) out.push({ id: below.id, name: below.name, n: 2 + Math.floor(e.level / 8) });
  return out;
}

/** "3 Lesser Essence, 6 Faint Essence". */
export function essenceText(list) {
  return list.map((c) => `${c.n} ${c.name}`).join(', ');
}

/** Enchanting experience for binding an enchantment once. */
export function applyXp(e) {
  return Math.round(12 + e.level * 4 + e.level * e.level * 0.35);
}

/** Whether an enchantment can go on a catalog gear piece. */
export function fitsGear(e, gear) {
  if (!e || !gear) return false;
  return e.target === W ? gear.type === 'weapon' : gear.type === 'armor';
}

/** The highest enchantment the given level can learn. */
export function topEnchant(level) {
  let top = ENCHANTS[0];
  for (const e of ENCHANTS) if (e.level <= level && e.level >= top.level) top = e;
  return top;
}

/** Skill-page unlock list: every enchantment at its level. */
export function enchantUnlocks() {
  return [...ENCHANTS].sort((a, b) => a.level - b.level).map((e) => [e.level, `${e.name} (${ENCHANT_TARGET[e.target]})`]);
}

/** Summed stat mods from a list of enchantments, capped. */
export function enchantMods(list) {
  const m = { melee: 0, ranged: 0, spell: 0, crit: 0, hp: 0, mana: 0, stamina: 0, dr: 0, haste: 0, speed: 0, leech: 0, regen: 0 };
  for (const e of list) {
    if (!e) continue;
    for (const [k, v] of Object.entries(e.stats || {})) m[k] = (m[k] || 0) + v;
    if (e.leech) m.leech += e.leech;
    if (e.regen) m.regen += e.regen;
  }
  for (const k of ['hp', 'mana', 'stamina', 'dr', 'speed', 'haste', 'regen']) m[k] = Math.min(ENCHANT_CAPS[k], m[k]);
  return m;
}

/** Guards from the armor enchantments worn, each type's chance summed and capped. */
export function armorGuards(list) {
  const out = {};
  for (const e of list) {
    const g = e?.guard;
    if (!g) continue;
    const cur = out[g.type] || { chance: 0, power: 0, enchant: e };
    cur.chance = Math.min(ENCHANT_CAPS.guard, cur.chance + g.chance);
    cur.power = Math.max(cur.power, g.power);
    out[g.type] = cur;
  }
  return out;
}

/** One line for item cards: what the bound enchantment does. */
export function enchantLine(e) {
  return e ? `Enchanted: ${e.name}. ${e.desc}` : '';
}

/**
 * Enchantments a hunter's live gear report says they wear (World 1 ids: { w, a }).
 * Same shape as Progress.wornEnchants.
 */
export function enchantsFromReport(ench) {
  const w = ENCHANT_BY_ID[ench?.w];
  const weapon = w?.target === W ? w : null;
  const armor = Array.isArray(ench?.a) ? ench.a.map((id) => ENCHANT_BY_ID[id]).filter((e) => e?.target === A) : [];
  return { weapon, armor, all: weapon ? [weapon, ...armor] : armor };
}

/** The strongest Phoenix share among worn armor, or 0. */
export function phoenixShare(list) {
  return (list || []).reduce((best, e) => Math.max(best, e?.phoenix || 0), 0);
}
