import { GEAR_REQ_FIELDS } from '../../supabase/functions/_shared/statBounds.js';

/**
 * Level requirements on gear: Attack, Strength, Defense, Agility and Spirit. Each is a plain number on the gear
 * entry (reqAttack, reqLevel for Strength, reqDefense, reqAgility, reqSpirit); 0 or missing means none. The guild
 * master can set any of them from the Balance tab (supabase/functions/_shared/statBounds.js).
 */
export function gearReqs(g) {
  if (!g) return [];
  return GEAR_REQ_FIELDS.map((r) => ({ ...r, level: Math.max(0, Number(g[r.field]) || 0) })).filter((r) => r.level > 0);
}

/** "Strength 50, Attack 40", or '' when the gear asks for nothing. */
export function reqText(g, list = gearReqs(g)) {
  return list.map((r) => `${r.label} ${r.level}`).join(', ');
}

/** The requirements a hunter does not meet yet. `levelOf(stat)` gives the hunter's level in a stat. */
export function unmetReqs(g, levelOf) {
  return gearReqs(g).filter((r) => (Number(levelOf(r.stat)) || 1) < r.level);
}

/** Short tag for a locked button: "Str 50" or "Str 50 +1". */
export function reqShort(list) {
  if (!list.length) return '';
  const first = `${list[0].label.slice(0, 3)} ${list[0].level}`;
  return list.length > 1 ? `${first} +${list.length - 1}` : first;
}
