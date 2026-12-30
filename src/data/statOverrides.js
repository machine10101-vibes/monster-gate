import { DROPS, GEAR, GEAR_DROPS, MATERIALS, MONSTERS, SETS } from './catalog.js';
import { BUILT_IN_XP_TABLE, FISH, GOODS, ROCKS, SMELTS, TREES, setSkillXpTable } from './gathering.js';
import { SKILL_RATES, refreshMonsterLevels } from './combatStats.js';
import { METALS } from './metals.js';
import { FUR_LIST, SHEEP_LIST, WEAVER } from './weaving.js';
import { HIDE_LIST, TANNER, blueprintById } from './leather.js';
import { ENCHANTS, ENCHANT_TARGET } from './enchanting.js';
import { sanitizeStatOverrides, countStatOverrides, effectiveStatLayer, cleanXpRate, boostXp, skillXpTable, GEAR_BONUS_FIELDS, GEAR_REQ_FIELDS, SKILL_IDS, BOUND_KINDS } from '../../supabase/functions/_shared/statBounds.js';
import { craftSkillLabel } from './bowyer.js';
import { reqText } from './gearReq.js';
import { ITEMS } from './items.js';
import { STOCK_IDS } from './market.js';
import { hasInstanceLevels, instanceOfMonster, instanceLevel, setInstanceLevels } from './instances.js';
import { gearInstance, scaleGear, scaleSet } from './instanceGear.js';

/**
 * The guild master's balance overrides, applied over the built-in numbers. The game, the World 1 server and
 * the ledger all call `applyStatOverrides` with the same document. Applying is repeatable: whatever an earlier
 * document changed is put back first, so removing an override returns the built-in value.
 *
 *   applyStatOverrides(doc, { defs })   defs  = the client's monster table (src/entities/monsters.js DEFS)
 *   applyStatOverrides(doc, { stats })  stats = the World 1 server's table (server/content.js STATS)
 */
const undo = [];
let version = 0;
let appliedCount = 0;
let rate = 1;

function setProp(obj, key, value) {
  if (!obj) return false;
  const had = Object.prototype.hasOwnProperty.call(obj, key);
  const prior = obj[key];
  undo.push(() => {
    if (had) obj[key] = prior;
    else delete obj[key];
  });
  obj[key] = value;
  return true;
}

/** The raw materials a recipe may ask for: every monster part, and these kinds of bag good. */
export const RECIPE_GOOD_KINDS = ['bar', 'ore', 'log', 'part', 'essence', 'bones', 'textile', 'leather', 'plate'];
export const isRecipeItem = (id) => !!(MATERIALS[id] || (GOODS[id] && RECIPE_GOOD_KINDS.includes(GOODS[id].kind) && !String(id).startsWith('__')));

function revertAll() {
  while (undo.length) undo.pop()();
}

function syncGearStats(g) {
  if (!Array.isArray(g.stats)) return;
  const before = g.stats;
  const next = g.stats.map((row) => row.slice());
  const set = (label, value) => {
    const row = next.find((r) => r[0] === label);
    if (row) row[1] = value;
    return !!row;
  };
  if (g.type === 'weapon' && g.item) {
    set('Damage', g.item.dmg);
    if (g.item.kind !== 'ranged') set('Reach', Number(g.item.reach).toFixed(1));
  }
  if (g.type === 'armor') set('Defense', g.def);
  if (g.reqSmith) set(craftSkillLabel(g), g.reqSmith);
  const needs = reqText(g);
  if (needs) {
    if (!set('Requires', needs)) next.push(['Requires', needs]);
  } else {
    const i = next.findIndex((r) => r[0] === 'Requires');
    if (i >= 0) next.splice(i, 1);
  }
  g.stats = next;
  undo.push(() => {
    g.stats = before;
  });
}

/**
 * The things each skill opens, and where the game keeps the level each one opens at: { id, name, group, obj, field }.
 * The ledger's Skills tab lists these; applying a document writes `obj[field]`. A skill with none (the combat
 * skills) gives what every level adds instead (combatStats.js SKILL_RATES).
 */
export function skillUnlockTargets(skill) {
  const label = (r) => (r.precious ? r.name.replace(/ (rock|deposit)s?$/i, '') + ' deposits' : (GOODS[r.ore]?.name || r.name));
  switch (skill) {
    case 'mining':
      return Object.entries(ROCKS).map(([id, r]) => ({ id, name: label(r), group: r.precious ? 'Deposits' : 'Rocks', obj: r, field: 'level' }));
    case 'smithing':
      return Object.entries(SMELTS).map(([id, r]) => ({ id, name: `${r.name}s`, group: 'Bars (and the gear forged from them)', obj: r, field: 'level' }));
    case 'fishing':
      return Object.entries(FISH).map(([id, f]) => ({ id, name: f.name, group: f.toolName ? `With a ${f.toolName}` : 'Catches', obj: f, field: 'level' }));
    case 'cooking':
      return Object.entries(FISH).filter(([, f]) => f.cooked).map(([id, f]) => ({ id, name: `Cook ${f.name.toLowerCase()}`, group: 'Catches', obj: f, field: 'cookLevel', base: 1 }));
    case 'woodcutting':
      return Object.entries(TREES).map(([id, t]) => ({ id, name: `${t.name} logs`, group: 'Trees', obj: t, field: 'level' }));
    case 'firemaking':
      return Object.entries(TREES).map(([id, t]) => ({ id, name: `${t.name} fires`, group: 'Logs', obj: t, field: 'fireLevel' }));
    case 'fletching':
      // A metal's arrows follow its Smithing level unless given their own.
      return METALS.map((m) => ({ id: m.id, name: `${m.name} arrows`, group: 'Arrows', obj: m, field: 'fletch', follows: 'smith' }));
    case 'weaving':
      return [
        ...SHEEP_LIST.map((s) => ({ id: s.id, name: `${s.name} and ${s.word.toLowerCase()} cloth`, group: 'Wool and cloth', obj: s, field: 'level' })),
        ...FUR_LIST.map((f) => ({ id: f.id, name: `${f.word} fur`, group: 'Furs', obj: f, field: 'level' })),
      ];
    case 'leatherworking':
      return HIDE_LIST.map((h) => ({ id: h.id, name: `${h.word} leather`, group: 'Leathers', obj: h, field: 'level' }));
    case 'enchanting':
      return ENCHANTS.map((e) => ({ id: e.id, name: e.name, group: ENCHANT_TARGET[e.target] ? `${ENCHANT_TARGET[e.target]} enchantments` : 'Enchantments', obj: e, field: 'level' }));
    default:
      return [];
  }
}

/** The level a target opens at now: its own field, what it follows, or 1. */
export const unlockLevelOf = (t) => Number(t.obj[t.field]) || Number(t.follows && t.obj[t.follows]) || t.base || 1;

/**
 * The guild master's skill settings: each skill's XP table, the level every ore, tree, fish, bar, arrow and
 * enchantment opens at, and what every combat level gives. The World 1 server checks gathering levels and works out
 * combat with the same objects, so it applies the same document (server/world.js syncStatOverrides).
 */
function applySkills(skills) {
  for (const id of SKILL_IDS) {
    const row = skills?.[id];
    if (!row) continue;
    if (row.xp && Object.keys(row.xp).length) {
      setSkillXpTable(id, skillXpTable(BUILT_IN_XP_TABLE, row.xp));
      undo.push(() => setSkillXpTable(id, null));
    }
    for (const [key, value] of Object.entries(row.rates || {})) {
      if (SKILL_RATES[id] && key in SKILL_RATES[id]) setProp(SKILL_RATES[id], key, value);
    }
    if (!row.unlocks) continue;
    const targets = new Map(skillUnlockTargets(id).map((t) => [t.id, t]));
    for (const [thing, level] of Object.entries(row.unlocks)) {
      const t = targets.get(thing);
      if (!t) continue;
      if (id === 'smithing') moveMetalSmithing(thing, level);
      if (id === 'weaving') movePatternPieces((g) => g.monster === WEAVER && g.pattern === thing, level - t.obj.level);
      if (id === 'leatherworking') movePatternPieces((g) => g.monster === TANNER && blueprintById(g.pattern)?.hide === thing, level - t.obj.level);
      setProp(t.obj, t.field, level);
    }
  }
}

/**
 * A metal's Smithing level opens its bars, its arrowheads and every piece forged from it: each piece keeps its
 * place above the metal (a platebody a few levels later than a helm). A piece's own level in the Balance tab is
 * applied after this and wins.
 */
function moveMetalSmithing(metalId, level) {
  const metal = METALS.find((m) => m.id === metalId);
  if (!metal) return;
  const delta = level - metal.smith;
  if (!delta) return;
  setProp(metal, 'smith', level);
  for (const g of GEAR) {
    if (g.metal !== metalId || g.found || !Object.keys(g.recipe || {}).length || !g.reqSmith) continue;
    setProp(g, 'reqSmith', Math.min(99, Math.max(1, g.reqSmith + delta)));
    syncGearStats(g);
  }
}

/** A cloth, fur or leather that moves takes the clothes cut from it along, each as far above it as before. */
function movePatternPieces(cutFrom, delta) {
  if (!delta) return;
  for (const g of GEAR) {
    if (!cutFrom(g)) continue;
    setProp(g, 'reqSmith', Math.min(99, Math.max(1, g.reqSmith + delta)));
    syncGearStats(g);
  }
}

/**
 * The guild master's bound list: each item they made bound to its hunter or tradeable carries `boundSet` on its
 * catalog entry, which src/data/market.js itemBound reads. World 1 applies the same document, so its trade,
 * Exchange and ground checks follow the same list.
 */
function applyBound(bound) {
  const tables = { gear: (id) => GEAR.find((g) => g.id === id), material: (id) => MATERIALS[id], good: (id) => GOODS[id], stock: (id) => (STOCK_IDS.includes(id) ? ITEMS.find((i) => i.id === id) : null) };
  for (const kind of BOUND_KINDS) {
    for (const [id, on] of Object.entries(bound?.[kind] || {})) {
      const item = tables[kind](id);
      if (item && id !== 'knife' && !id.startsWith('__')) setProp(item, 'boundSet', on);
    }
  }
}

/** The gear of every instance, and its full sets, at that instance's level (src/data/instanceGear.js). */
function moveInstanceGear() {
  // Worked out for all of them before anything changes, from the built-in numbers.
  const moved = (list, instanceOf, scale) => list.flatMap((thing) => {
    const inst = instanceOf(thing);
    return inst ? [[thing, scale(thing, instanceLevel(inst))]] : [];
  });
  const gear = moved(GEAR, gearInstance, scaleGear);
  const sets = moved(SETS, (s) => instanceOfMonster(s.monster), scaleSet);
  for (const [g, { dmg, def, bonus }] of gear) {
    if (dmg != null) setProp(g.item, 'dmg', dmg);
    if (def != null) setProp(g, 'def', def);
    if (bonus) setProp(g, 'bonus', bonus);
    if (Array.isArray(g.stats)) setProp(g, 'stats', g.stats.map(([label, value]) => [label, { Damage: dmg, Defense: def }[label] ?? value]));
  }
  for (const [s, next] of sets) for (const [key, value] of Object.entries(next)) setProp(s, key, value);
}

/** Apply a document (sanitized again here, so a hand-edited row cannot break anything). Returns how many values changed. */
export function applyStatOverrides(raw, { defs = null, stats = null, version: v = 0 } = {}) {
  revertAll();
  // The guild master's own defaults first, then the overrides on top of them.
  const doc = effectiveStatLayer(raw);
  // Skills first: a metal's Smithing level moves the pieces forged from it, and a piece's own level then wins.
  applySkills(sanitizeStatOverrides(raw).skills);
  const monsterRows = new Map(MONSTERS.map((m) => [m.id, m]));
  for (const [id, row] of Object.entries(doc.monsters)) {
    for (const field of ['hp', 'dmg', 'speed', 'aggro']) {
      if (row[field] == null) continue;
      if (defs?.[id]) setProp(defs[id], field, row[field]);
      if (stats?.[id]) setProp(stats[id], field, row[field]);
    }
    if (row.respawn != null && stats?.[id]) setProp(stats[id], 'respawn', row.respawn);
    if (row.level != null) {
      if (monsterRows.has(id)) setProp(monsterRows.get(id), 'level', row.level);
      if (stats?.[id]) setProp(stats[id], 'level', row.level);
    }
    if ((row.goldMin != null || row.goldMax != null) && defs?.[id]) {
      const [lo, hi] = defs[id].gold || [0, 0];
      const min = row.goldMin ?? lo;
      const max = Math.max(min, row.goldMax ?? hi);
      setProp(defs[id], 'gold', [min, max]);
    }
  }
  // Then each instance's level, from its boss's level just set. A piece's own numbers in the Balance tab win over it.
  refreshMonsterLevels();
  const { instances, monsters } = sanitizeStatOverrides(raw);
  setInstanceLevels(instances, monsters);
  if (hasInstanceLevels(instances)) moveInstanceGear();
  for (const [id, row] of Object.entries(doc.gear)) {
    const g = GEAR.find((entry) => entry.id === id);
    if (!g) continue;
    for (const field of ['dmg', 'reach', 'arc', 'dur', 'hit', 'stam', 'knock']) {
      if (row[field] != null && g.item && field in g.item) setProp(g.item, field, row[field]);
    }
    if (row.def != null && g.type === 'armor') setProp(g, 'def', row.def);
    const bonus = { ...(g.bonus || {}) };
    let bonusSet = false;
    for (const { field, key } of GEAR_BONUS_FIELDS) {
      if (row[field] == null) continue;
      bonus[key] = row[field];
      bonusSet = true;
    }
    if (bonusSet) setProp(g, 'bonus', bonus);
    for (const { field } of GEAR_REQ_FIELDS) {
      if (row[field] == null) continue;
      setProp(g, field, row[field]);
      if (g.item) setProp(g.item, field, row[field]);
    }
    // The Smithing level to see and forge it. Only a piece the forge makes has one.
    if (row.reqSmith != null && Object.keys(g.recipe || {}).length && !g.found) setProp(g, 'reqSmith', row.reqSmith);
    syncGearStats(g);
  }
  // A forged piece's recipe, replaced whole. Items the game does not know are left out; a recipe with nothing
  // known left keeps the built-in one, so no piece becomes free to forge. Drops and starter pieces have no recipe.
  for (const [id, row] of Object.entries(doc.recipes || {})) {
    const g = GEAR.find((entry) => entry.id === id);
    if (!g || g.found || !Object.keys(g.recipe || {}).length) continue;
    const recipe = Object.fromEntries(Object.entries(row).filter(([item]) => isRecipeItem(item)));
    if (Object.keys(recipe).length) setProp(g, 'recipe', recipe);
  }
  for (const [type, row] of Object.entries(doc.drops)) {
    for (const [itemId, chance] of Object.entries(row)) {
      const entry = (DROPS[type] || []).find((d) => d.id === itemId);
      if (entry) setProp(entry, 'chance', chance);
    }
  }
  for (const [type, row] of Object.entries(doc.gearDrops)) {
    for (const [gearId, chance] of Object.entries(row)) {
      const entry = (GEAR_DROPS[type] || []).find((d) => d.id === gearId);
      if (entry) setProp(entry, 'chance', chance);
    }
  }
  applyBound(sanitizeStatOverrides(raw).bound);
  rate = cleanXpRate(raw?.xpRate);
  version = Number(v) || 0;
  appliedCount = countStatOverrides(sanitizeStatOverrides(raw));
  return appliedCount;
}

export const appliedStatVersion = () => version;
export const appliedStatCount = () => appliedCount;

/** The guild master's skill XP multiplier now in force (1 normally, 2 during double XP). */
export const xpRate = () => rate;

/** An XP amount with the multiplier in force applied. Every skill XP the game or World 1 hands out goes through it. */
export const boostedXp = (amount) => boostXp(amount, rate);

/** Put every built-in number back. */
export function clearStatOverrides() {
  revertAll();
  setInstanceLevels(null);
  refreshMonsterLevels();
  rate = 1;
  version = 0;
  appliedCount = 0;
}
