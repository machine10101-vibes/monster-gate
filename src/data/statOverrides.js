import { DROPS, GEAR, GEAR_DROPS, MATERIALS, MONSTERS } from './catalog.js';
import { GOODS } from './gathering.js';
import { refreshMonsterLevels } from './combatStats.js';
import { sanitizeStatOverrides, countStatOverrides, effectiveStatLayer, cleanXpRate, boostXp, GEAR_BONUS_FIELDS, GEAR_REQ_FIELDS } from '../../supabase/functions/_shared/statBounds.js';
import { craftSkillLabel } from './bowyer.js';
import { reqText } from './gearReq.js';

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
export const RECIPE_GOOD_KINDS = ['bar', 'ore', 'log', 'part', 'essence', 'bones'];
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

/** Apply a document (sanitized again here, so a hand-edited row cannot break anything). Returns how many values changed. */
export function applyStatOverrides(raw, { defs = null, stats = null, version: v = 0 } = {}) {
  revertAll();
  // The guild master's own defaults first, then the overrides on top of them.
  const doc = effectiveStatLayer(raw);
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
  rate = cleanXpRate(raw?.xpRate);
  refreshMonsterLevels();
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
  refreshMonsterLevels();
  rate = 1;
  version = 0;
  appliedCount = 0;
}
