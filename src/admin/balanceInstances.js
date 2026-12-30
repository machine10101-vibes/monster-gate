/**
 * What the saved instance levels (the Instances page) make of the Balance sheet: a monster that lives in one instance
 * has the level that instance gives it, and gear from an instance starts from the stats it has at that level.
 */
import { GEAR, MONSTERS } from '../data/catalog.js';
import { INSTANCES, bestiaryTuning, hasInstanceLevels, instanceOfMonster, instanceLevel } from '../data/instances.js';
import { gearInstance, scaleGear } from '../data/instanceGear.js';
import { monsterHitDamage, monsterHp, monsterLevel } from '../data/combatStats.js';
import { applyStatOverrides, clearStatOverrides } from '../data/statOverrides.js';
import { DEFS } from '../entities/monsters.js';
import { GEAR_BONUS_FIELDS, effectiveStatLayer } from '../../supabase/functions/_shared/statBounds.js';
import { describeBalance } from './balanceAudit.js';

/**
 * { monsters: Map(type -> { name, level }), gear: Map(id -> { name, level, base }), sheet } for a saved document.
 * Only a saved level locks editing on Balance. Show actual encounter stats for every unique resident.
 */
export function instanceView(doc) {
  const layer = effectiveStatLayer(doc);
  const monsters = new Map();
  const encounters = new Map();
  const moved = new Map();
  let sheet;
  try {
    applyStatOverrides(doc);
    for (const inst of hasInstanceLevels(doc?.instances) ? INSTANCES : []) {
      moved.set(inst.id, { name: inst.name, level: instanceLevel(inst) });
    }
    const at = (type) => {
      const t = bestiaryTuning(type);
      return { level: t?.level ?? monsterLevel(type), hp: t?.hp ?? layer.monsters?.[type]?.hp ?? DEFS[type]?.hp, dmg: t?.dmg ?? layer.monsters?.[type]?.dmg ?? DEFS[type]?.dmg };
    };
    for (const m of MONSTERS) {
      const inst = instanceOfMonster(m.id);
      if (!inst || !moved.has(inst.id)) continue;
      const { level, hp, dmg } = at(m.id);
      encounters.set(m.id, { name: inst.name, hp: monsterHp(hp), blow: monsterHitDamage(dmg, level) });
      if (doc?.instances?.[inst.id]) monsters.set(m.id, { name: inst.name, level });
    }
    sheet = describeBalance(DEFS, at);
  } finally {
    // The page shows built-in numbers as the defaults: put them back before anything draws.
    clearStatOverrides();
  }
  const gear = new Map();
  for (const g of GEAR) {
    const home = moved.get(gearInstance(g)?.id);
    if (!home) continue;
    const next = scaleGear(g, home.level);
    const base = {};
    if (next.dmg != null) base.dmg = next.dmg;
    if (next.def != null && g.type === 'armor') base.def = next.def;
    for (const { field, key } of GEAR_BONUS_FIELDS) if (next.bonus?.[key]) base[field] = next.bonus[key];
    gear.set(g.id, { name: home.name, level: home.level, base });
  }
  return { monsters, encounters, gear, sheet };
}
