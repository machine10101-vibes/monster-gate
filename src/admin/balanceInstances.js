/**
 * What the saved instance levels (the Instances page) make of the Balance sheet: a monster that lives in one instance
 * has the level that instance gives it, and gear from an instance starts from the stats it has at that level.
 */
import { GEAR, MONSTERS } from '../data/catalog.js';
import { INSTANCES, bestiaryTuning, instanceOfMonster, instanceRatio } from '../data/instances.js';
import { gearInstance, scaleGear } from '../data/instanceGear.js';
import { monsterLevel } from '../data/combatStats.js';
import { applyStatOverrides, clearStatOverrides } from '../data/statOverrides.js';
import { DEFS } from '../entities/monsters.js';
import { GEAR_BONUS_FIELDS, effectiveStatLayer } from '../../supabase/functions/_shared/statBounds.js';
import { describeBalance } from './balanceAudit.js';

/**
 * { monsters: Map(type -> { name, level }), gear: Map(id -> { name, level, base }), sheet } for a saved document.
 * Only what an instance with a level of its own changes is listed. `sheet` is the audit with the levels in force.
 */
export function instanceView(doc) {
  const layer = effectiveStatLayer(doc);
  const monsters = new Map();
  const moved = new Map();
  let sheet;
  try {
    applyStatOverrides(doc);
    for (const inst of INSTANCES) {
      const level = doc?.instances?.[inst.id]?.level;
      if (level) moved.set(inst.id, { name: inst.name, level, ratio: instanceRatio(inst) });
    }
    const at = (type) => {
      const t = bestiaryTuning(type);
      return { level: t?.level ?? monsterLevel(type), hp: (layer.monsters?.[type]?.hp ?? DEFS[type]?.hp) * (t?.hpMul ?? 1), dmg: layer.monsters?.[type]?.dmg ?? DEFS[type]?.dmg };
    };
    for (const m of MONSTERS) {
      const home = moved.get(instanceOfMonster(m.id)?.id);
      if (home) monsters.set(m.id, { name: home.name, level: at(m.id).level });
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
    const next = scaleGear(g, home.ratio);
    const base = {};
    if (next.dmg != null) base.dmg = next.dmg;
    if (next.def != null && g.type === 'armor') base.def = next.def;
    for (const { field, key } of GEAR_BONUS_FIELDS) if (next.bonus?.[key]) base[field] = next.bonus[key];
    gear.set(g.id, { name: home.name, level: home.level, base });
  }
  return { monsters, gear, sheet };
}
