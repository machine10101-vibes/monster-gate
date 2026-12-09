/**
 * Silver and gold: precious metals that are not equipment tiers. Neither has a mine of its own. When a mined ore
 * rock above copper comes back on World 1, the server rolls once: 1 in 100 it returns as a gold deposit, 2 in 100 as
 * a silver deposit, otherwise as its own ore (`rollDepositType`). Both are smelted into bars at the smithy, sell and
 * trade for a good price, and are what a smith spends to upgrade weapons and armor (`UPGRADES`).
 */

export const PRECIOUS_METALS = {
  silver: {
    id: 'silver',
    name: 'Silver',
    rockName: 'Silver deposit',
    ore: 'silver_ore',
    bar: 'silver_bar',
    level: 20,
    smith: 20,
    xp: 45,
    barXp: 30,
    base: 0.42,
    price: 60,
    barPrice: 100,
    color: 0xcfd8e2,
    spark: [0xf4f8ff, 0xb8c4d0, 0xffffff],
    look: { vein: 0xd8e0ea, hi: 0xf6faff, lo: 0x7c8794, patina: 0x9fb0c0, spark: 0xffffff },
    theme: { plate: 0xc8d0da, plateLo: 0x7e8894, plateHi: 0xf2f6fb },
    desc: 'Bright white ore from a silver deposit. Now and then an ore rock above copper grows back as one.',
    barDesc: 'Smelted from one silver ore. Worth keeping, worth trading, and what a smith spends on +1 and +2 upgrades.',
  },
  gold: {
    id: 'gold',
    name: 'Gold',
    rockName: 'Gold deposit',
    ore: 'gold_ore',
    bar: 'gold_bar',
    level: 40,
    smith: 40,
    xp: 75,
    barXp: 55,
    base: 0.32,
    price: 150,
    barPrice: 250,
    color: 0xf0c23a,
    spark: [0xffe27a, 0xf0b028, 0xfff6c8],
    look: { vein: 0xf2c43c, hi: 0xffe88a, lo: 0x8a5a12, patina: 0xc8962a, spark: 0xfff6c8 },
    theme: { plate: 0xe8b830, plateLo: 0x9a6a14, plateHi: 0xffe680 },
    desc: 'Heavy yellow ore from a gold deposit. Rarer than silver: once in a long while an ore rock grows back as one.',
    barDesc: 'Smelted from one gold ore. A store of value, and the metal a +3 upgrade needs.',
  },
};

export const PRECIOUS_LIST = Object.values(PRECIOUS_METALS);

/** Chances that a mined ore rock above copper comes back as a gold or a silver deposit. */
export const GOLD_DEPOSIT_CHANCE = 0.01;
export const SILVER_DEPOSIT_CHANCE = 0.02;

/** Ore rocks that can come back as silver or gold: every metal ore above copper. Coal is not a metal ore. */
export const PRECIOUS_HOMES = new Set(['iron', 'mithril', 'adamite', 'titanium', 'platinum', 'rune', 'dragonite']);

/**
 * What a mined rock grows back as. `home` is the rock's own ore type; `r` is a random number in [0, 1).
 * Rocks that cannot turn (copper, coal, anything else) always come back as their home.
 */
export function rollDepositType(home, r) {
  if (!PRECIOUS_HOMES.has(home)) return home;
  if (r < GOLD_DEPOSIT_CHANCE) return 'gold';
  if (r < GOLD_DEPOSIT_CHANCE + SILVER_DEPOSIT_CHANCE) return 'silver';
  return home;
}

export function preciousRock(p) {
  return { id: p.id, name: p.rockName, ore: p.ore, level: p.level, xp: p.xp, base: p.base, color: p.color, spark: p.spark, precious: true };
}

export function preciousOreGood(p) {
  return { id: p.ore, name: `${p.name} ore`, desc: p.desc, price: p.price, kind: 'ore', precious: true };
}

export function preciousBarGood(p) {
  return { id: p.bar, name: `${p.name} bar`, desc: p.barDesc, price: p.barPrice, kind: 'bar', precious: true };
}

export function preciousSmelt(p) {
  return { id: p.id, name: `${p.name} bar`, ins: [[p.ore, 1]], out: p.bar, n: 1, level: p.smith, xp: p.barXp, hint: `One ${p.id} ore.` };
}

/* ------------------------------------------------------------------ */
/* Upgrades                                                            */
/* ------------------------------------------------------------------ */

export const MAX_UPGRADE = 3;
/** Each weapon upgrade adds this much crit chance (0.5%). */
export const UPGRADE_CRIT = 0.005;
/** Each armor upgrade adds this much evade chance (1%), summed over the pieces worn. */
export const UPGRADE_EVADE = 0.01;
/** Evade never passes this, whatever is worn. */
export const EVADE_CAP = 0.25;

/** What each step costs and the Smithing it needs: +1 and +2 take silver, +3 takes gold. Index is the step (1..3). */
export const UPGRADES = [
  null,
  { level: 1, bar: 'silver_bar', bars: 1, smith: 20, xp: 40 },
  { level: 2, bar: 'silver_bar', bars: 2, smith: 20, xp: 80 },
  { level: 3, bar: 'gold_bar', bars: 1, smith: 40, xp: 120 },
];

/** Armor slots an upgrade adds evade to. */
export const UPGRADE_ARMOR_SLOTS = new Set(['helm', 'chest', 'arms', 'legs', 'boots', 'shield']);
/** Weapon kinds that are tools first and take no upgrade. */
const TOOL_WEAPONS = new Set(['pickaxe', 'hatchet']);

/** Whether a piece of gear can be upgraded at all: a weapon that is not a tool, or a piece of armor. */
export function upgradeable(g) {
  if (!g || g.starter || g.monster === 'starter' || g.id === 'knife') return false;
  if (g.type === 'weapon') return !TOOL_WEAPONS.has(g.wtype);
  return UPGRADE_ARMOR_SLOTS.has(g.slot);
}

/** An upgrade level as a whole number 0..3. */
export function upgradeLevel(n) {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) ? Math.max(0, Math.min(MAX_UPGRADE, v)) : 0;
}

/** Upgrades kept in a save: `{ gearId: 1..3 }`. Anything else is dropped. */
export function normalizeUpgrades(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, n] of Object.entries(raw)) {
    if (typeof id !== 'string' || !/^[a-z0-9_:-]{1,64}$/i.test(id)) continue;
    const v = upgradeLevel(n);
    if (v) out[id] = v;
  }
  return out;
}

/** A name with its upgrade, e.g. "Iron Sword +2". */
export function upgradedName(name, n) {
  const v = upgradeLevel(n);
  return v ? `${name} +${v}` : name;
}

/**
 * Evade chance from the armor a hunter wears. `worn` is the list of armor gear ids worn; `upgrades` the save's
 * upgrade map. Only armor slots count.
 */
export function evadeFromUpgrades(worn, upgrades, gearOf) {
  let n = 0;
  for (const id of worn || []) {
    const g = gearOf(id);
    if (!g || g.type === 'weapon' || !UPGRADE_ARMOR_SLOTS.has(g.slot)) continue;
    n += upgradeLevel(upgrades?.[id]);
  }
  return Math.min(EVADE_CAP, n * UPGRADE_EVADE);
}

/** Crit chance added by the weapon's upgrade. */
export function critFromUpgrade(weaponId, upgrades) {
  return upgradeLevel(upgrades?.[weaponId]) * UPGRADE_CRIT;
}
