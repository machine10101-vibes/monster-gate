/** Skill levels, rocks, trees, fishing spots and the goods they yield. */
import { COAL_ROCK, METALS, metalBarGood, metalOreGood, metalRock, metalSmelt } from './metals.js';
import { SPECIAL_ORE_LIST, specialOreGood, specialRock } from './specialOres.js';
import { PRECIOUS_LIST, preciousBarGood, preciousOreGood, preciousRock, preciousSmelt } from './preciousMetals.js';
import { SKILL_RATES, defenseReduction, hitChance, spiritMana, staminaHp, staminaPool, strengthMultiplier } from './combatStats.js';
import { ARROW_IDS, HEAD_IDS, arrowLevel, fletchingGoods, topArrowMetal } from './fletching.js';
import { CLOTH_IDS, FLEECE_IDS, FUR_IDS, SHEEP, WOOL_IDS, shearChance, topCloth, weavingGoods, weavingUnlocks } from './weaving.js';
import { PLATE_IDS, plateGoods } from './plates.js';
import { LEATHER_IDS, leatherGoods, leatherUnlocks, topLeather } from './leather.js';
import { ENCHANTS, ESSENCE_GRADES, enchantUnlocks, topEnchant } from './enchanting.js';
import { GRAND_FLASKS } from './grandGear.js';
import { BUILT_IN_XP } from '../../supabase/functions/_shared/statBounds.js';

export const MAX_LEVEL = 99;

// The built-in curve lives with the balance bounds, so the ledger works out levels by the very same numbers.
const XP_AT = BUILT_IN_XP;

/** The built-in XP table every skill starts from: total XP to reach each level, level 1 first. */
export const BUILT_IN_XP_TABLE = BUILT_IN_XP;

/** Tables the guild master set for one skill (src/data/statOverrides.js); a skill without one uses the built-in. */
const SKILL_XP = new Map();

/** Use `table` (total XP for each level, level 1 first) for one skill, or the built-in table again with null. */
export function setSkillXpTable(skill, table) {
  if (Array.isArray(table) && table.length === MAX_LEVEL) SKILL_XP.set(skill, table);
  else SKILL_XP.delete(skill);
}

const tableOf = (skill) => (skill && SKILL_XP.get(skill)) || XP_AT;

/** Total XP needed to reach `level` (level 1 needs 0) in `skill`; without a skill, the built-in table. */
export function xpForLevel(level, skill) {
  return tableOf(skill)[Math.max(0, Math.min(MAX_LEVEL, level) - 1)];
}

/** The level `xp` reaches in `skill`; without a skill, by the built-in table. */
export function levelForXp(xp, skill) {
  const table = tableOf(skill);
  let lvl = 1;
  while (lvl < MAX_LEVEL && xp >= table[lvl]) lvl++;
  return lvl;
}

export const SKILL_ORDER = ['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit', 'mining', 'smithing', 'fishing', 'cooking', 'woodcutting', 'firemaking', 'fletching', 'weaving', 'leatherworking', 'enchanting'];

/** A share as a percent for the skill pages: 0.003 -> "0.3", 0.01 -> "1". */
const pct = (share) => String(Math.round(share * 1000) / 10);
const num = (n) => String(Math.round(n * 100) / 100);
/** A combat skill's page: what level 1 is called, then what it gives at 10, 25, 50 and 99. */
const milestones = (first, at) => [[1, first], ...[10, 25, 50, 99].map((l) => [l, at(l)])];

/** The ore each mining level opens, from the rocks as they stand (the guild master may have moved them). */
function rockUnlocks() {
  const rows = Object.values(ROCKS).map((r) => [r.level, r.precious ? r.name.replace(/ (rock|deposit)s?$/i, '') + ' deposits' : (GOODS[r.ore]?.name || r.name)]);
  return rows.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
}

/** The bars each Smithing level opens, from the smelting recipes as they stand. */
function smeltUnlocks() {
  const rows = Object.values(SMELTS).map((r) => [r.level, `${r.name}s${r.id === 'gold' ? ' and +3 upgrades' : r.id === 'silver' ? ' and +1 and +2 upgrades' : ''}`]);
  return rows.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]));
}

/** The Cooking level a catch needs: 1 (any) unless the guild master set one. */
export const cookLevel = (fish) => Math.max(1, Number(fish?.cookLevel) || 1);

export const LEVEL_SKILLS = {
  strength: {
    id: 'strength',
    name: 'Strength',
    color: '#ff6a5a',
    get blurb() { return `Trained by attacking monsters while selected for training. Every level adds ${pct(SKILL_RATES.strength.meleePerLevel)}% to melee damage.`; },
    effect: (lvl) => `+${pct(strengthMultiplier(lvl) - 1)}% melee damage`,
    get unlocks() { return milestones('Hunter strength', (l) => `+${pct(strengthMultiplier(l) - 1)}% melee damage`); },
  },
  agility: {
    id: 'agility',
    name: 'Agility',
    color: '#7cdc6a',
    get blurb() { return `Trained by running and evading. Every level adds ${pct(SKILL_RATES.agility.speedPerLevel)}% to move speed.`; },
    effect: (lvl) => `+${pct((lvl - 1) * SKILL_RATES.agility.speedPerLevel)}% move speed`,
    get unlocks() { return milestones('Light feet', (l) => `+${pct((l - 1) * SKILL_RATES.agility.speedPerLevel)}% move speed`); },
  },
  stamina: {
    id: 'stamina',
    name: 'Stamina',
    color: '#f2c542',
    get blurb() { return `Trained by spending stamina in fights. Every level adds ${num(SKILL_RATES.stamina.hpPerLevel)} maximum health and ${num(SKILL_RATES.stamina.staminaPerLevel)} maximum stamina.`; },
    effect: (lvl) => `+${staminaHp(lvl)} max health`,
    get unlocks() { return milestones('Steady lungs', (l) => `+${staminaHp(l)} max health, +${staminaPool(l)} max stamina`); },
  },
  attack: {
    id: 'attack',
    name: 'Attack',
    color: '#ff9f43',
    get blurb() { return `Trained by attacking monsters while selected for training. Sets how often your weapon hits land: ${Math.round(hitChance(1, 1) * 100)}% at level 1, up to ${Math.round(SKILL_RATES.attack.hitMax * 100)}%. Monsters above your Attack level are harder to hit.`; },
    effect: (lvl) => `${Math.round(hitChance(lvl, lvl) * 100)}% hit chance against a monster of your level`,
    get unlocks() { return [1, 10, 25, 50, 99].map((l) => [l, `${Math.round(hitChance(l, l) * 100)}% hit chance`]); },
  },
  defense: {
    id: 'defense',
    name: 'Defense',
    color: '#6aa8ff',
    get blurb() { return `Trained by attacking monsters while selected for training. Every level cuts the damage you take by ${pct(SKILL_RATES.defense.reductionPerLevel)}%, up to ${pct(SKILL_RATES.defense.reductionMax)}%.`; },
    effect: (lvl) => `${(defenseReduction(lvl) * 100).toFixed(1)}% less damage taken`,
    get unlocks() { return milestones('Hunter hide', (l) => `${(defenseReduction(l) * 100).toFixed(1)}% less damage taken`); },
  },
  spirit: {
    id: 'spirit',
    name: 'Spirit',
    color: '#6fd6ff',
    get blurb() { return `Trained by burying bones from the monsters you slay. Every level adds ${num(SKILL_RATES.spirit.manaPerLevel)} maximum spirit, the pool your spells and bolts draw on.`; },
    effect: (lvl) => `+${spiritMana(lvl)} max spirit`,
    get unlocks() { return milestones('A quiet mind', (l) => `+${spiritMana(l)} max spirit`); },
  },
  mining: {
    id: 'mining',
    name: 'Mining',
    color: '#d98a3d',
    blurb: 'Swing a pickaxe in Greyrock, Deepwell, the Silverleaf Rune Pit, Cinderfall and Glimmerfrost. Higher levels open iron, coal, mithril, adamite, rune, titanium, platinum and Dragonite, and find ore faster.',
    effect: (lvl) => `${Math.round(mineChance(ROCKS.copper.base, lvl) * 100)}% ore strike chance`,
    // Getters from here down: the guild master can move any of these levels (src/data/statOverrides.js).
    get unlocks() { return rockUnlocks(); },
  },
  smithing: {
    id: 'smithing',
    name: 'Smithing',
    color: '#c8b070',
    blurb: 'Smelt ore into bars at a smithy\'s forge, then smith armor and weapons on its anvils. Steel is iron plus coal. Each metal wants a higher Smithing level and more bars.',
    effect: (lvl) => `Smelt and forge up to ${METALS.filter((m) => m.smith <= lvl).slice(-1)[0]?.name || 'Copper'}`,
    get unlocks() { return smeltUnlocks(); },
  },
  fletching: {
    id: 'fletching',
    name: 'Fletching',
    color: '#e8d7a0',
    blurb: 'Open the Fletching menu to make arrows. An arrowhead of any metal, a carved shaft and a feather make one arrow. Each metal needs its Smithing level here too, and every arrow adds experience.',
    effect: (lvl) => `Arrows up to ${topArrowMetal(lvl).name}`,
    get unlocks() { return METALS.map((m) => [arrowLevel(m), `${m.name} arrows`]).sort((a, b) => a[0] - b[0]); },
  },
  weaving: {
    id: 'weaving',
    name: 'Weaving',
    color: '#e58fb4',
    blurb: 'Shear sheep for fleece, then open the Weaving menu to spin it into wool, weave the wool into cloth and tailor cloth into mage robes, hats, gloves and capes. Monster pelts cure into fur the same way. The Weaving Trainer in Oakhollow teaches each pattern, for gold.',
    effect: (lvl) => `Cloth up to ${topCloth(lvl).word} · ${Math.round(shearChance(SHEEP.meadow, lvl) * 100)}% meadow shearing chance`,
    get unlocks() { return weavingUnlocks(); },
  },
  leatherworking: {
    id: 'leatherworking',
    name: 'Leatherworking',
    color: '#c98a4e',
    blurb: 'Hunt cows and wilder beasts for their hides, then open the Leatherworking menu to tan the hides into leather and craft the leather into armor for rangers and rogues. The Leatherman Trainer in Oakhollow teaches each blueprint, for gold.',
    effect: (lvl) => `Tans up to ${topLeather(lvl).word.toLowerCase()}`,
    get unlocks() { return leatherUnlocks(); },
  },
  enchanting: {
    id: 'enchanting',
    name: 'Enchanting',
    color: '#c27bff',
    blurb: 'Open the Enchanting window to bind enchantments to your weapons and armor. The Enchanting Trainer in Oakhollow teaches a new enchantment every few levels, for gold. Every enchantment you bind adds experience.',
    effect: (lvl) => `${ENCHANTS.filter((e) => e.level <= lvl).length} of ${ENCHANTS.length} enchantments open · best: ${topEnchant(lvl).name}`,
    get unlocks() { return enchantUnlocks(); },
  },
  fishing: {
    id: 'fishing',
    name: 'Fishing',
    color: '#4ec8ff',
    blurb: 'Fish Mirrormere from the dock and work the Silverrun river with a net or pole. Ice holes on the Glimmerfrost lake give up pike and sturgeon, and the long pirate dock on the jungle coast gives up tuna, stingray and tiger shark. Follow the Tide Ledger from Mira in Oak Hallow to unlock advanced gear. The three piers at Windward Haven have holes for every level, from shrimp to jellyfish. Book a charter there for the warm current and the deep sea. Cook your catches for Cooking experience.',
    effect: (lvl) => `${Math.round(fishChance(FISH.shrimp, lvl) * 100)}% shrimp catch chance`,
    get unlocks() { return Object.values(FISH).map((fish) => [fish.level, `${fish.name} (${fish.toolName})`]).sort((a, b) => a[0] - b[0]); },
  },
  cooking: {
    id: 'cooking',
    name: 'Cooking',
    color: '#f0a04a',
    blurb: 'Cook a raw catch on a campfire. A cooked fish heals more than it did raw. Higher Cooking burns less and finishes sooner. Lower-level fish burn least, though a little chance always remains.',
    effect: (lvl) => `${Math.round(burnChance(FISH.shrimp, lvl) * 100)}% chance to burn a shrimp`,
    get unlocks() {
      const own = Object.values(FISH).filter((f) => f.cooked && cookLevel(f) > 1).map((f) => [cookLevel(f), `Cook ${f.name.toLowerCase()}`]);
      return [[1, own.length ? 'Cook a catch on a fire' : 'Cook any catch on a fire'], [10, 'Quicker cooking'], [25, 'Fewer burnt fish'], [50, 'A steady hand at the fire'], ...own].sort((a, b) => a[0] - b[0]);
    },
  },
  woodcutting: {
    id: 'woodcutting',
    name: 'Woodcutting',
    color: '#7dcc4a',
    blurb: 'Every tree in the world can be felled with the woodcutter axe. Birch and oak from the start; pine, willow, palm and the rarer woods of far-off lands as you grow practised.',
    effect: (lvl) => `${Math.round(chopChance(TREES.birch, lvl) * 100)}% birch chop chance`,
    // A getter: the tree table is defined further down this file.
    get unlocks() {
      return [...TREE_LIST.map((t) => [t.level, `${t.name} logs`]), [25, 'Quicker chops']].sort((a, b) => a[0] - b[0]);
    },
  },
  firemaking: {
    id: 'firemaking',
    name: 'Firemaking',
    color: '#ff7a22',
    blurb: 'A tinderbox and logs make a campfire. Light logs from the inventory. Higher levels catch more often.',
    effect: (lvl) => `${Math.round(lightChance(TREES.birch, lvl) * 100)}% birch light chance`,
    get unlocks() { return [...TREE_LIST.map((t) => [t.fireLevel, `${t.name} fires`]), [25, 'Surer flames']].sort((a, b) => a[0] - b[0]); },
  },
};

export const MINING_SWING = 2.1;
export const FISHING_TICK = 2.6;
export const CHOP_SWING = 2.15;
export const LIGHT_TIME = 2.35;

export const ROCKS = {
  ...Object.fromEntries(METALS.map(metalRock).filter(Boolean).map((r) => [r.id, r])),
  coal: COAL_ROCK,
  ...Object.fromEntries(SPECIAL_ORE_LIST.map(specialRock).map((r) => [r.id, r])),
  // Silver and gold deposits: no rock starts as one; World 1 turns a mined rock above copper into one now and then.
  ...Object.fromEntries(PRECIOUS_LIST.map(preciousRock).map((r) => [r.id, r])),
};

export const FISH = {
  shrimp: {
    id: 'shrimp',
    name: 'Shrimp',
    tool: 'net',
    toolName: 'small net',
    habitat: 'lake',
    level: 1,
    xp: 20,
    base: 0.45,
    odds: 1,
    catchText: 'You catch some shrimp.',
    cooked: 'cooked_shrimp',
    cookHeal: 5,
    cookPrice: 7,
    cookXp: 25,
  },
  trout: {
    id: 'trout',
    name: 'Trout',
    tool: 'rod',
    toolName: 'fishing pole',
    habitat: 'lake',
    level: 3,
    xp: 27,
    base: 0.32,
    odds: 1,
    catchText: 'You catch a trout.',
    cooked: 'cooked_trout',
    cookHeal: 12,
    cookPrice: 18,
    cookXp: 33,
  },
  pikeminnow: {
    id: 'pikeminnow',
    name: 'Pike minnow',
    tool: 'net',
    toolName: 'small net',
    habitat: 'river',
    level: 8,
    xp: 29,
    base: 0.42,
    odds: 1,
    catchText: 'You scoop up a pike minnow.',
    cooked: 'cooked_pikeminnow',
    cookHeal: 9,
    cookPrice: 14,
    cookXp: 35,
  },
  salmon: {
    id: 'salmon',
    name: 'Salmon',
    tool: 'rod',
    toolName: 'fishing pole',
    habitat: 'river',
    level: 12,
    xp: 41,
    base: 0.3,
    odds: 1,
    catchText: 'You land a salmon.',
    cooked: 'cooked_salmon',
    cookHeal: 18,
    cookPrice: 34,
    cookXp: 49,
  },
  pike: {
    id: 'pike',
    name: 'Pike',
    tool: 'rod',
    toolName: 'fishing pole',
    habitat: 'ice_lake',
    level: 20,
    xp: 59,
    base: 0.28,
    odds: 0.68,
    catchText: 'You haul a pike out of the hole.',
    cooked: 'cooked_pike',
    cookHeal: 24,
    cookPrice: 48,
    cookXp: 70,
  },
  sturgeon: {
    id: 'sturgeon',
    name: 'Sturgeon',
    tool: 'rod',
    requiredTool: 'large_reel',
    toolName: 'large fishing reel',
    habitat: 'ice_lake',
    level: 30,
    xp: 92,
    base: 0.2,
    odds: 0.32,
    catchText: 'You haul a sturgeon out of the hole!',
    cooked: 'cooked_sturgeon',
    cookHeal: 36,
    cookPrice: 90,
    cookXp: 110,
  },
  tuna: {
    id: 'tuna',
    name: 'Tuna',
    tool: 'rod',
    requiredTool: 'ocean_reel',
    toolName: 'ocean fishing reel',
    habitat: 'coast',
    level: 18,
    xp: 62,
    base: 0.28,
    odds: 1,
    catchText: 'You reel in a tuna.',
    cooked: 'cooked_tuna',
    cookHeal: 26,
    cookPrice: 52,
    cookXp: 73,
  },
  stingray: {
    id: 'stingray',
    name: 'Stingray',
    tool: 'rod',
    toolName: 'fishing pole',
    habitat: 'coast',
    level: 26,
    xp: 76,
    base: 0.24,
    odds: 0.6,
    catchText: 'You haul in a stingray.',
    cooked: 'cooked_stingray',
    cookHeal: 32,
    cookPrice: 72,
    cookXp: 89,
  },
  tigershark: {
    id: 'tigershark',
    name: 'Tiger shark',
    tool: 'rod',
    requiredTool: 'ocean_reel',
    toolName: 'ocean fishing reel',
    habitat: 'coast',
    level: 34,
    xp: 110,
    base: 0.18,
    odds: 0.3,
    catchText: 'You wrestle a tiger shark onto the dock!',
    cooked: 'cooked_tigershark',
    cookHeal: 46,
    cookPrice: 118,
    cookXp: 125,
  },
  baitfish: {
    id: 'baitfish', name: 'Bait fish', tool: 'net', toolName: 'small net',
    level: 5, xp: 29, base: 0.42, odds: 1, habitat: 'estuary',
    catchText: 'You scoop up a shoal of bait fish.', cooked: 'cooked_baitfish',
    cookHeal: 5, cookPrice: 12, cookXp: 35,
    catchMotion: 'dart',
  },
  grouper: {
    id: 'grouper', name: 'Grouper', tool: 'rod', requiredTool: 'large_reel', toolName: 'large fishing reel',
    level: 24, xp: 68, base: 0.27, odds: 0.8, habitat: 'reef',
    catchText: 'You reel in a reef grouper.', cooked: 'cooked_grouper',
    cookHeal: 30, cookPrice: 75, cookXp: 80,
    catchMotion: 'thrust',
  },
  lobster: {
    id: 'lobster', name: 'Lobster', tool: 'net', requiredTool: 'lobster_pot', toolName: 'lobster pot',
    level: 32, xp: 83, base: 0.25, odds: 0.55, habitat: 'reef_seabed',
    catchText: 'You pull a lobster from the pot.', cooked: 'cooked_lobster',
    cookHeal: 35, cookPrice: 96, cookXp: 97,
    catchMotion: 'tail_flick',
  },
  king_crab: {
    id: 'king_crab', name: 'King crab', tool: 'net', requiredTool: 'crab_pot', toolName: 'crab pot',
    level: 40, xp: 115, base: 0.21, odds: 0.42, habitat: 'cold_seabed',
    catchText: 'You haul up a king crab.', cooked: 'cooked_king_crab',
    cookHeal: 42, cookPrice: 135, cookXp: 135,
    catchMotion: 'claw',
  },
  giant_eel: {
    id: 'giant_eel', name: 'Giant eel', tool: 'rod', requiredTool: 'large_reel', toolName: 'large fishing reel',
    level: 45, xp: 150, base: 0.2, odds: 0.4, habitat: 'deep_reef',
    catchText: 'You wrestle a giant eel from the rocks.', cooked: 'cooked_giant_eel',
    cookHeal: 48, cookPrice: 160, cookXp: 170,
    catchMotion: 'coil',
  },
  jellyfish: {
    id: 'jellyfish', name: 'Jellyfish', tool: 'net', requiredTool: 'large_net', toolName: 'large net',
    level: 48, xp: 145, base: 0.22, odds: 0.6, habitat: 'offshore',
    catchText: 'You lift a jellyfish clear of the surf.', cooked: 'cooked_jellyfish',
    cookHeal: 16, cookPrice: 175, cookXp: 170,
    catchMotion: 'pulse',
  },
  sea_turtle: {
    id: 'sea_turtle', name: 'Sea turtle', tool: 'net', requiredTool: 'large_net', toolName: 'large net',
    level: 55, xp: 205, base: 0.16, odds: 0.25, habitat: 'warm_offshore',
    catchText: 'You carefully lift a sea turtle into the net.', cooked: 'cooked_sea_turtle',
    cookHeal: 28, cookPrice: 240, cookXp: 235,
    catchMotion: 'flipper',
  },
  giant_squid: {
    id: 'giant_squid', name: 'Giant squid', tool: 'rod', requiredTool: 'ocean_reel', toolName: 'ocean fishing reel',
    level: 72, xp: 460, base: 0.1, odds: 0.14, habitat: 'deep_offshore',
    catchText: 'You haul a giant squid out of the deep!', cooked: 'cooked_giant_squid',
    cookHeal: 65, cookPrice: 500, cookXp: 520,
    catchMotion: 'tentacle',
  },
};

export const TREES = {
  birch: {
    id: 'birch',
    name: 'Birch',
    log: 'birch_logs',
    level: 1,
    xp: 7.5,
    base: 0.62,
    respawn: 9,
    fireLevel: 1,
    fireXp: 14,
    burn: 48,
    chip: [0xf4efe4, 0xe4dcc4, 0xc6dc6a],
  },
  oak: {
    id: 'oak',
    name: 'Oak',
    log: 'oak_logs',
    level: 1,
    xp: 9,
    base: 0.4,
    respawn: 15,
    fireLevel: 1,
    fireXp: 16,
    burn: 64,
    chip: [0x6a4529, 0xd9b27a, 0x3f9f47],
  },
  maple: {
    id: 'maple',
    name: 'Maple',
    log: 'maple_logs',
    level: 10,
    xp: 15,
    base: 0.28,
    respawn: 24,
    fireLevel: 10,
    fireXp: 24,
    burn: 80,
    chip: [0x7a4030, 0xe0b070, 0xe24a22],
  },
  ...Object.fromEntries(
    [
      // id, name, level, xp, base chop chance, respawn s, fire xp, burn s, chips [bark, cut, leaf], log price, where it grows
      ['pine', 'Pine', 5, 10, 0.42, 14, 17, 66, [0x5a3a24, 0xe6c890, 0x2f6a3a], 10, 'Resinous evergreen from the northern mountains and the taiga.'],
      ['willow', 'Willow', 15, 15, 0.36, 18, 25, 84, [0x5e5a3a, 0xe8d8a8, 0x8fbf4a], 22, 'Supple wood from the drooping willows that lean over rivers and marsh.'],
      ['palm', 'Palm', 20, 18, 0.34, 20, 30, 76, [0x8a6a44, 0xe9d3a0, 0x4fa83a], 28, 'Fibrous palm trunk from the beaches and the jungle.'],
      ['acacia', 'Acacia', 25, 22, 0.32, 22, 35, 92, [0x7a5232, 0xd8a868, 0x8aa83a], 34, 'Thorny, flat-topped savanna hardwood.'],
      ['mangrove', 'Mangrove', 30, 27, 0.3, 24, 42, 96, [0x5a4030, 0xc89868, 0x3f7a3a], 42, 'Salt-hardened wood cut from a mangrove above its prop roots.'],
      ['baobab', 'Baobab', 35, 32, 0.28, 28, 50, 104, [0x9a8068, 0xe8d0a8, 0x7a9a3a], 50, 'Spongy pale wood from a bottle-trunked baobab at the desert edge.'],
      ['redwood', 'Redwood', 45, 48, 0.24, 34, 72, 128, [0x8a3a24, 0xd88a58, 0x2f5a32], 68, 'Ancient red timber from one of the giant forest landmarks.'],
      ['frostwillow', 'Frostwillow', 50, 59, 0.22, 36, 86, 120, [0xc8d8e8, 0xeef6ff, 0x9ad0f0], 80, 'Ice-rimed willow wood from the frozen wastes. It hisses as it burns.'],
      ['emberwood', 'Emberwood', 55, 70, 0.21, 38, 100, 150, [0x3a1a12, 0xff8a3a, 0xff5a1a], 92, 'Smouldering wood from the volcanic slopes, still warm to the touch.'],
      ['ironbark', 'Ironbark', 60, 100, 0.15, 42, 140, 170, [0x5a6068, 0xb8a888, 0x56704a], 110, 'Metal-hard bark from mineral-rich ground. Slow going even for a master.'],
      ['sporecap', 'Sporecap', 62, 89, 0.2, 40, 130, 110, [0x6a5a7a, 0xd8c8a8, 0xb85aa8], 116, 'Fungal timber from the corrupted jungle. Mind the spores.'],
      ['bloodthorn', 'Bloodthorn', 65, 100, 0.19, 44, 140, 140, [0x6a1418, 0xc84a4a, 0x8a1a2a], 128, 'Dark red wood that seems to bleed where the axe bites.'],
      ['soulroot', 'Soulroot', 70, 120, 0.18, 46, 170, 150, [0x3a3448, 0xa8c8d8, 0x7ae0d0], 145, 'Twisted pale wood from the cursed woods, faintly glowing.'],
      ['stormcrown', 'Stormcrown', 75, 145, 0.17, 50, 200, 160, [0x4a5468, 0xd8e0f0, 0x8ac8ff], 165, 'Charged wood from the high peaks. It crackles in the hand.'],
      ['crystalheart', 'Crystalheart', 80, 170, 0.16, 54, 235, 170, [0x8aa8c8, 0xe8f4ff, 0x9ae8ff], 190, 'Wood laced with glowing crystal veins, cut where magic runs high.'],
      ['voidshade', 'Voidshade', 85, 210, 0.15, 58, 285, 180, [0x1a1424, 0x5a4a7a, 0x3a2a5a], 220, 'Light-drinking black wood from the corrupted zones.'],
      ['worldheart', 'Worldheart', 90, 295, 0.12, 90, 385, 240, [0x7a5a34, 0xf0d890, 0x5ad06a], 300, 'Living wood from the Worldheart itself. Only a little can be taken at a time.'],
    ].map(([id, name, level, xp, base, respawn, fireXp, burn, chip, price, about]) => [
      id,
      { id, name, log: `${id}_logs`, level, xp, base, respawn, fireLevel: level, fireXp, burn, chip, price, about },
    ])
  ),
};

/** A rare extra some trees give when felled: Bloodthorn bleeds a sap worth keeping. */
export const TREE_RARES = { bloodthorn: { id: 'bloodthorn_sap', chance: 0.08 } };

/** Every tree type in level order (the woodcutting ladder). */
export const TREE_LIST = Object.values(TREES).sort((a, b) => a.level - b.level || a.xp - b.xp);

export const GOODS = {
  ...Object.fromEntries(ESSENCE_GRADES.map((e) => [e.id, { id: e.id, name: e.name, desc: e.desc, price: e.price, kind: 'essence', grade: e.grade }])),
  copper_ore: { id: 'copper_ore', name: 'Copper ore', desc: 'Orange-veined ore from the Greyrock Pit.', price: 4, kind: 'ore' },
  ...Object.fromEntries(SPECIAL_ORE_LIST.map(specialOreGood).map((g) => [g.id, g])),
  shrimp: { id: 'shrimp', name: 'Shrimp', desc: 'Netted in Mirrormere. Eat to restore 2% of your health (at least 2), or cook it on a fire.', price: 3, heal: 2, kind: 'fish' },
  trout: { id: 'trout', name: 'Trout', desc: 'Pole-caught in Mirrormere. Eat to restore 6% of your health (at least 6), or cook it on a fire.', price: 9, heal: 6, kind: 'fish' },
  pikeminnow: { id: 'pikeminnow', name: 'Pike minnow', desc: 'Netted in the Silverrun river. Eat to restore 4% of your health (at least 4), or cook it on a fire.', price: 7, heal: 4, kind: 'fish' },
  salmon: { id: 'salmon', name: 'Salmon', desc: 'Pole-caught in the Silverrun river. Eat to restore 10% of your health (at least 10), or cook it on a fire.', price: 18, heal: 10, kind: 'fish' },
  pike: { id: 'pike', name: 'Pike', desc: 'Hauled through the Glimmerfrost ice. Eat to restore 14% of your health (at least 14), or cook it on a fire.', price: 28, heal: 14, kind: 'fish' },
  sturgeon: { id: 'sturgeon', name: 'Sturgeon', desc: 'An armoured giant from under the Glimmerfrost ice. Eat to restore 20% of your health (at least 20), or cook it on a fire.', price: 52, heal: 20, kind: 'fish' },
  cooked_shrimp: { id: 'cooked_shrimp', name: 'Cooked shrimp', desc: 'Grilled over a campfire. Eat to restore 5% of your health (at least 5).', price: 7, heal: 5, kind: 'fish' },
  cooked_trout: { id: 'cooked_trout', name: 'Cooked trout', desc: 'Grilled over a campfire. Eat to restore 12% of your health (at least 12).', price: 18, heal: 12, kind: 'fish' },
  cooked_pikeminnow: { id: 'cooked_pikeminnow', name: 'Cooked pike minnow', desc: 'Grilled over a campfire. Eat to restore 9% of your health (at least 9).', price: 14, heal: 9, kind: 'fish' },
  cooked_salmon: { id: 'cooked_salmon', name: 'Cooked salmon', desc: 'Grilled over a campfire. Eat to restore 18% of your health (at least 18).', price: 34, heal: 18, kind: 'fish' },
  cooked_pike: { id: 'cooked_pike', name: 'Cooked pike', desc: 'Grilled over a campfire. Eat to restore 24% of your health (at least 24).', price: 48, heal: 24, kind: 'fish' },
  cooked_sturgeon: { id: 'cooked_sturgeon', name: 'Cooked sturgeon', desc: 'Grilled over a campfire. Eat to restore 36% of your health (at least 36).', price: 90, heal: 36, kind: 'fish' },
  tuna: { id: 'tuna', name: 'Tuna', desc: 'Pole-caught off the pirate fishing dock. Eat to restore 16% of your health (at least 16), or cook it on a fire.', price: 30, heal: 16, kind: 'fish' },
  stingray: { id: 'stingray', name: 'Stingray', desc: 'A flat, barbed catch from the pirate coast. Eat to restore 22% of your health (at least 22), or cook it on a fire.', price: 44, heal: 22, kind: 'fish' },
  tigershark: { id: 'tigershark', name: 'Tiger shark', desc: 'A striped giant from the deep water off the pirate dock. Eat to restore 30% of your health (at least 30), or cook it on a fire.', price: 75, heal: 30, kind: 'fish' },
  cooked_tuna: { id: 'cooked_tuna', name: 'Cooked tuna', desc: 'Grilled over a campfire. Eat to restore 26% of your health (at least 26).', price: 52, heal: 26, kind: 'fish' },
  cooked_stingray: { id: 'cooked_stingray', name: 'Cooked stingray', desc: 'Grilled over a campfire. Eat to restore 32% of your health (at least 32).', price: 72, heal: 32, kind: 'fish' },
  cooked_tigershark: { id: 'cooked_tigershark', name: 'Cooked tiger shark', desc: 'Grilled over a campfire. Eat to restore 46% of your health (at least 46).', price: 118, heal: 46, kind: 'fish' },
  baitfish: { id: 'baitfish', name: 'Bait fish', desc: 'Caught in estuary waters. Cook on a fire for a stronger meal.', price: 7, heal: 3, kind: 'fish' },
  cooked_baitfish: { id: 'cooked_baitfish', name: 'Cooked bait fish', desc: 'Cooked over a fire. Restores 5% of your health (at least 5).', price: 12, heal: 5, kind: 'fish' },
  grouper: { id: 'grouper', name: 'Grouper', desc: 'Caught in reef waters. Cook on a fire for a stronger meal.', price: 45, heal: 18, kind: 'fish' },
  cooked_grouper: { id: 'cooked_grouper', name: 'Cooked grouper', desc: 'Cooked over a fire. Restores 30% of your health (at least 30).', price: 75, heal: 30, kind: 'fish' },
  lobster: { id: 'lobster', name: 'Lobster', desc: 'Caught in reef seabed waters. Cook on a fire for a stronger meal.', price: 58, heal: 21, kind: 'fish' },
  cooked_lobster: { id: 'cooked_lobster', name: 'Cooked lobster', desc: 'Cooked over a fire. Restores 35% of your health (at least 35).', price: 96, heal: 35, kind: 'fish' },
  king_crab: { id: 'king_crab', name: 'King crab', desc: 'Caught in cold seabed waters. Cook on a fire for a stronger meal.', price: 81, heal: 25, kind: 'fish' },
  cooked_king_crab: { id: 'cooked_king_crab', name: 'Cooked king crab', desc: 'Cooked over a fire. Restores 42% of your health (at least 42).', price: 135, heal: 42, kind: 'fish' },
  giant_eel: { id: 'giant_eel', name: 'Giant eel', desc: 'Caught in deep reef waters. Cook on a fire for a stronger meal.', price: 96, heal: 29, kind: 'fish' },
  cooked_giant_eel: { id: 'cooked_giant_eel', name: 'Cooked giant eel', desc: 'Cooked over a fire. Restores 48% of your health (at least 48).', price: 160, heal: 48, kind: 'fish' },
  jellyfish: { id: 'jellyfish', name: 'Jellyfish', desc: 'Caught in offshore waters. Cook on a fire for a stronger meal.', price: 105, heal: 10, kind: 'fish' },
  cooked_jellyfish: { id: 'cooked_jellyfish', name: 'Cooked jellyfish', desc: 'Cooked over a fire. Restores 16% of your health (at least 16).', price: 175, heal: 16, kind: 'fish' },
  sea_turtle: { id: 'sea_turtle', name: 'Sea turtle', desc: 'Caught in warm offshore waters. Cook on a fire for a stronger meal.', price: 144, heal: 17, kind: 'fish' },
  cooked_sea_turtle: { id: 'cooked_sea_turtle', name: 'Cooked sea turtle', desc: 'Cooked over a fire. Restores 28% of your health (at least 28).', price: 240, heal: 28, kind: 'fish' },
  giant_squid: { id: 'giant_squid', name: 'Giant squid', desc: 'Caught in deep offshore waters. Cook on a fire for a stronger meal.', price: 300, heal: 39, kind: 'fish' },
  cooked_giant_squid: { id: 'cooked_giant_squid', name: 'Cooked giant squid', desc: 'Cooked over a fire. Restores 65% of your health (at least 65).', price: 500, heal: 65, kind: 'fish' },
  potion_medium: { id: 'potion_medium', name: 'Medium Health Potion', desc: 'A stronger draught. Drink to restore 35% of your health (at least 35).', price: 9, heal: 35, kind: 'potion', drink: true },
  potion_large: { id: 'potion_large', name: 'Large Health Potion', desc: 'A rich, potent brew. Drink to restore 50% of your health (at least 50).', price: 24, heal: 50, kind: 'potion', drink: true },
  potion_great: { id: 'potion_great', name: 'Great Health Potion', desc: 'The alchemist\'s finest. Drink to restore 75% of your health (at least 75).', price: 60, heal: 75, kind: 'potion', drink: true },
  beetlewhistle: { id: 'beetlewhistle', name: 'Battle Beetle Whistle', kind: 'mount', mount: 'battlebeetle', price: 0,
    desc: 'A ruby-set tusk from Varkarn the Unbreakable. Blow it and the Battle Beetle joins your gear: equip it in the Mount slot to ride it. Ride at level 50.' },
  raptorwhistle: { id: 'raptorwhistle', name: 'Battle Raptor Whistle', kind: 'mount', mount: 'battleraptor', price: 0,
    desc: 'A gold-bound fang from Sobekar. Blow it and the Battle Raptor joins your gear: equip it in the Mount slot to ride it. Ride at level 50.' },
  bones: { id: 'bones', name: 'Bones', desc: 'Bones from a slain monster. Bury them to gain Spirit experience.', price: 1, kind: 'bones', bury: 20 },
  burnt_fish: { id: 'burnt_fish', name: 'Burnt fish', desc: 'Left on the fire too long. It sells for a coin, and nobody will eat it.', price: 1, kind: 'fish' },
};

/** One burnt good per catch, so a burnt shrimp stays a shrimp and a burnt tuna stays a tuna. */
for (const fish of Object.values(FISH)) {
  const id = `burnt_${fish.id}`;
  GOODS[id] = {
    id,
    name: `Burnt ${fish.name.toLowerCase()}`,
    desc: `A ${fish.name.toLowerCase()} left on the fire too long. It sells for a coin, and nobody will eat it.`,
    price: 1,
    kind: 'fish',
    burnt: true,
  };
}

Object.assign(GOODS, {
  // What the people of the two grand instances carry on them (src/data/grandGear.js): only ever found.
  ...GRAND_FLASKS,
  birch_logs: { id: 'birch_logs', name: 'Birch logs', desc: 'Pale wood from the meadow west of Oakhollow. Light it with a tinderbox, or shave it into birch arrow shafts.', price: 4, kind: 'log', tree: 'birch' },
  oak_logs: { id: 'oak_logs', name: 'Oak logs', desc: 'Heavy timber from the oak grove. Light it with a tinderbox, or shave it into oak arrow shafts.', price: 8, kind: 'log', tree: 'oak' },
  maple_logs: { id: 'maple_logs', name: 'Maple logs', desc: 'Red maple wood. Light it with a tinderbox once Firemaking is 10, or shave it into maple arrow shafts.', price: 16, kind: 'log', tree: 'maple' },
  ...Object.fromEntries(
    Object.values(TREES)
      .filter((t) => t.about)
      .map((t) => [t.log, { id: t.log, name: `${t.name} logs`, desc: `${t.about} Light it with a tinderbox once Firemaking is ${t.fireLevel}.`, price: t.price, kind: 'log', tree: t.id }])
  ),
  bloodthorn_sap: { id: 'bloodthorn_sap', name: 'Bloodthorn sap', desc: 'Rare red sap that wells from a felled bloodthorn. Prized by alchemists and collectors.', price: 240, kind: 'part' },
  coal: { id: 'coal', name: 'Coal', desc: 'Black fuel from the Deepwell dig. The smithy burns it to make steel and every metal above iron.', price: 10, kind: 'ore' },
  ...Object.fromEntries(METALS.map(metalOreGood).filter(Boolean).map((g) => [g.id, g])),
  ...Object.fromEntries(METALS.map(metalBarGood).map((g) => [g.id, g])),
  ...Object.fromEntries(PRECIOUS_LIST.flatMap((p) => [preciousOreGood(p), preciousBarGood(p)]).map((g) => [g.id, g])),
  ...fletchingGoods(),
  ...weavingGoods(),
  ...leatherGoods(),
  ...plateGoods(),
  feather: { id: 'feather', name: 'Feather', desc: 'Plucked from a chicken. One feather fletches one arrow.', price: 2, kind: 'part' },
  birch_shaft: { id: 'birch_shaft', name: 'Birch arrow shaft', desc: 'Shaved from a birch log with the carving knife. One log makes fifteen. Fletch it with a feather and an arrowhead at the Fletching menu.', price: 1, kind: 'part', wood: 'birch' },
  oak_shaft: { id: 'oak_shaft', name: 'Oak arrow shaft', desc: 'Shaved from an oak log with the carving knife. One log makes fifteen. Fletch it with a feather and an arrowhead at the Fletching menu.', price: 2, kind: 'part', wood: 'oak' },
  maple_shaft: { id: 'maple_shaft', name: 'Maple arrow shaft', desc: 'Shaved from a maple log with the carving knife. One log makes fifteen. Fletch it with a feather and an arrowhead at the Fletching menu.', price: 3, kind: 'part', wood: 'maple' },
  __debug_pouch: {
    id: '__debug_pouch',
    name: 'Trophy Pouch',
    desc: 'A session trophy from a debug tank. Never written into the hunter save.',
    price: 0,
    kind: 'loot',
    session: true,
  },
});
const FISH_GOODS = Object.keys(FISH).flatMap((id) => [id, `cooked_${id}`, `burnt_${id}`]);
const ORE_IDS = METALS.filter((m) => m.ore).map((m) => m.oreId);
const BAR_IDS = METALS.map((m) => m.barId);
export const GOODS_ORDER = [
  ...ORE_IDS, 'coal', ...PRECIOUS_LIST.map((p) => p.ore),
  ...BAR_IDS, ...PRECIOUS_LIST.map((p) => p.bar), ...PLATE_IDS,
  'feather', 'birch_shaft', 'oak_shaft', 'maple_shaft', ...HEAD_IDS, ...ARROW_IDS,
  ...FISH_GOODS, 'burnt_fish', 'bones', 'raptorwhistle', 'beetlewhistle', 'potion_medium', 'potion_large', 'potion_great', ...Object.keys(GRAND_FLASKS), ...TREE_LIST.map((t) => t.log), 'bloodthorn_sap',
  ...FLEECE_IDS, ...WOOL_IDS, ...CLOTH_IDS, ...FUR_IDS, ...LEATHER_IDS,
  ...ESSENCE_GRADES.map((e) => e.id),
];

/** Named smithy recipes. `ins` is [good, count] pairs. `n` is bars produced. `level` is Smithing. */
export const SMELTS = Object.fromEntries([...METALS.map(metalSmelt), ...PRECIOUS_LIST.map(preciousSmelt)].sort((a, b) => a.level - b.level).map((r) => [r.id, r]));

/** True for a raw catch, its grilled form, or its burnt form. */
export function isFishGood(id) {
  if (!id) return false;
  if (FISH[id]) return true;
  if (id === 'burnt_fish') return true;
  const raw = id.startsWith('cooked_') ? id.slice(7) : id.startsWith('burnt_') ? id.slice(6) : '';
  return !!FISH[raw];
}

/** The good id produced when this catch burns. */
export function burntGoodId(fishId) {
  return `burnt_${fishId}`;
}

/** Arrow goods a quiver can be told to carry. */
export const ARROW_TYPES = ARROW_IDS;
export const QUIVER_MAX = 99;
export const HEADS_PER_BAR = 15;
export const SHAFTS_PER_LOG = 15;
/** Each log shaves into its own shaft. */
export const SHAFT_FROM_LOG = {
  birch_logs: 'birch_shaft',
  oak_logs: 'oak_shaft',
  maple_logs: 'maple_shaft',
};
export const SHAFT_LOGS = Object.keys(SHAFT_FROM_LOG);
export const SHAFT_IDS = Object.values(SHAFT_FROM_LOG);

export const FISHING_QUEST_TOOLS = ['fishnet', 'large_net', 'lobster_pot', 'crab_pot', 'large_reel', 'ocean_reel'];
/** Starting tools a new hunter earns from the Oakhollow kit quests (src/data/kitQuests.js). */
export const KIT_TOOLS = ['knife', 'fishrod', 'tinderbox'];
/** Tools of a trade that its own first quest hands out: the Weaving Trainer's shears (src/data/skillQuests/weaving.js). */
export const TRADE_TOOLS = ['shears'];
/** Every tool a quest hands out and the journal keeps as owned. */
export const QUEST_TOOLS = [...FISHING_QUEST_TOOLS, ...KIT_TOOLS, ...TRADE_TOOLS];

export const TOOLS = [
  { id: 'pickaxe', held: 'pick', name: 'Iron Pickaxe', desc: 'Mining starter tool. Better pickaxes shorten the time between ore-chance strikes.' },
  { id: 'fishrod', held: 'fishrod', name: 'Fishing Pole', desc: 'Used at pole spots and ice fishing holes to land trout, salmon, pike and stingray.' },
  { id: 'fishnet', held: 'fishnet', name: 'Small Net', desc: 'Used at net spots on the dock and the river to scoop shrimp, bait fish and pike minnow.' },
  { id: 'large_net', held: 'large_net', name: 'Large Net', desc: 'A reinforced net for jellyfish and sea turtles in offshore waters.' },
  { id: 'lobster_pot', held: 'lobster_pot', name: 'Lobster Pot', desc: 'A baited trap for lobsters on reef seabeds.' },
  { id: 'crab_pot', held: 'crab_pot', name: 'Crab Pot', desc: 'A heavy trap for king crabs on cold seabeds.' },
  { id: 'large_reel', held: 'large_reel', name: 'Large Fishing Reel', desc: 'A strong reel for grouper, sturgeon and giant eel.' },
  { id: 'ocean_reel', held: 'ocean_reel', name: 'Ocean Fishing Reel', desc: 'A deep water reel for tuna, tiger shark and the giant squid of the offshore charters.' },
  { id: 'shears', held: 'shears', name: 'Wool Shears', desc: 'Sprung steel shears for taking the fleece off a sheep. The sheep keeps the rest.' },
  { id: 'tinderbox', held: 'tinder', name: 'Tinderbox', desc: 'Lights a campfire from logs in the bag.' },
];

const lerp = (a, b, t) => a + (b - a) * t;

/** Chance that one pickaxe swing strikes ore. */
export function mineChance(base, level) {
  return Math.min(0.97, lerp(base, 0.95, Math.min(1, (level - 1) / 60)));
}

/** One completed pickaxe impact gets exactly one ore roll. */
export function oreStrikeSucceeds(base, level, roll = Math.random()) {
  return Number(roll) < mineChance(base, level);
}

export function mineSwingTime() {
  return MINING_SWING;
}

/**
 * Chance one fish burns on the fire. At the fish's own cooking level this is 26%.
 * Each Cooking level above that cuts 1.5%. It never drops under 5%, and being
 * under-level never pushes it past 40%.
 */
export function burnChance(fish, cookingLevel) {
  const gap = cookingLevel - fish.level;
  return Math.max(0.05, Math.min(0.4, 0.26 - gap * 0.015));
}

/** Partial cooking XP when a catch burns. */
export function burnXp(fish) {
  return Math.max(1, Math.round((fish.cookXp || 1) * 0.4));
}

export function cookTime(level) {
  return Math.max(1.4, 2.6 - (level - 1) * 0.014);
}

export function fishChance(fish, level) {
  return Math.min(0.95, lerp(fish.base, 0.9, Math.min(1, (level - fish.level) / 50 + 0.0)));
}

/** The fish a spot can give a hunter of this level, picked by odds. Null when none are unlocked yet. */
export function pickFish(ids, level, roll = Math.random()) {
  const open = ids.map((id) => FISH[id]).filter((f) => f && f.level <= level);
  if (!open.length) return null;
  const total = open.reduce((a, f) => a + f.odds, 0);
  let r = roll * total;
  for (const f of open) {
    r -= f.odds;
    if (r < 0) return f;
  }
  return open[open.length - 1];
}

export function fishTickTime(level) {
  return Math.max(1.5, FISHING_TICK - (level - 1) * 0.015);
}

/** Chance that one axe swing fells the tree. */
export function chopChance(tree, level) {
  return Math.min(0.95, lerp(tree.base, 0.92, Math.min(1, Math.max(0, level - tree.level) / 45)));
}

export function chopSwingTime(level) {
  return Math.max(1.2, CHOP_SWING - (level - 1) * 0.012);
}

/** Chance the tinderbox catches. Below the log's level this is never called. */
export function lightChance(tree, level) {
  return Math.min(0.96, lerp(0.48, 0.94, Math.min(1, Math.max(0, level - tree.fireLevel) / 35)));
}

export function lightTime(level) {
  return Math.max(1.15, LIGHT_TIME - (level - 1) * 0.014);
}

export function treeByLog(id) {
  return Object.values(TREES).find((t) => t.log === id) || null;
}

