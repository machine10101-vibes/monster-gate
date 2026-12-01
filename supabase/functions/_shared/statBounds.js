/**
 * Balance overrides: what the guild master may change, and how far. Pure, shared by the admin function
 * (which validates a save), the game (which applies it) and the ledger screen (which draws the form).
 *
 * The document is { monsters, gear, drops, gearDrops }:
 *   monsters   { <type>: { hp, dmg, speed, aggro, level, respawn, goldMin, goldMax } }
 *   gear       { <id>:   { dmg, reach, arc, dur, hit, stam, knock, def, reqLevel } }
 *   drops      { <type>: { <material id>: chance 0..1 } }
 *   gearDrops  { <type>: { <gear id>: chance 0..1 } }
 * Only numbers inside these bounds are kept; anything else is dropped, so a bad save cannot break the game.
 */
export const MONSTER_FIELDS = {
  hp: { label: 'Health', min: 1, max: 1_000_000, int: true },
  dmg: { label: 'Damage', min: 0, max: 10_000, int: true },
  speed: { label: 'Speed', min: 0.1, max: 30, step: 0.1 },
  aggro: { label: 'Aggro range', min: 1, max: 200, step: 1 },
  level: { label: 'Level', min: 1, max: 999, int: true },
  respawn: { label: 'Respawn (s)', min: 1, max: 86_400, int: true },
  goldMin: { label: 'Gold min', min: 0, max: 1_000_000, int: true },
  goldMax: { label: 'Gold max', min: 0, max: 1_000_000, int: true },
};

export const GEAR_FIELDS = {
  dmg: { label: 'Damage', min: 0, max: 10_000, int: true },
  reach: { label: 'Reach', min: 0.5, max: 12, step: 0.1 },
  arc: { label: 'Arc', min: 0.1, max: 6.3, step: 0.1 },
  dur: { label: 'Swing time', min: 0.05, max: 5, step: 0.01 },
  hit: { label: 'Hit delay', min: 0, max: 3, step: 0.01 },
  stam: { label: 'Stamina', min: 0, max: 500, int: true },
  knock: { label: 'Knockback', min: 0, max: 100, step: 0.5 },
  def: { label: 'Defense', min: 0, max: 1_000, int: true },
  reqLevel: { label: 'Strength req.', min: 0, max: 999, int: true },
};

export const ID_RE = /^[a-z0-9_]{1,48}$/;
const MAX_ENTRIES = 6000;

function clean(value, spec) {
  const n = Number(value);
  if (value === null || value === '' || !Number.isFinite(n)) return null;
  const clamped = Math.min(spec.max, Math.max(spec.min, n));
  if (spec.int) return Math.round(clamped);
  const scale = 10 ** (spec.places || 3);
  return Math.round(clamped * scale) / scale;
}

function table(raw, fields) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, row] of Object.entries(raw)) {
    if (!ID_RE.test(id) || !row || typeof row !== 'object') continue;
    const kept = {};
    for (const [field, spec] of Object.entries(fields)) {
      if (!(field in row)) continue;
      const v = clean(row[field], spec);
      if (v !== null) kept[field] = v;
    }
    if (kept.goldMin != null && kept.goldMax != null && kept.goldMin > kept.goldMax) kept.goldMax = kept.goldMin;
    if (Object.keys(kept).length) out[id] = kept;
  }
  return out;
}

function chances(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [monster, row] of Object.entries(raw)) {
    if (!ID_RE.test(monster) || !row || typeof row !== 'object') continue;
    const kept = {};
    for (const [item, value] of Object.entries(row)) {
      if (!ID_RE.test(item)) continue;
      const v = clean(value, { min: 0, max: 1, places: 4 });
      if (v !== null) kept[item] = v;
    }
    if (Object.keys(kept).length) out[monster] = kept;
  }
  return out;
}

/** The clean document for anything a client or the ledger sends; unknown shapes become an empty override. */
export function sanitizeStatOverrides(raw) {
  const doc = {
    monsters: table(raw?.monsters, MONSTER_FIELDS),
    gear: table(raw?.gear, GEAR_FIELDS),
    drops: chances(raw?.drops),
    gearDrops: chances(raw?.gearDrops),
  };
  if (countStatOverrides(doc) > MAX_ENTRIES) return { monsters: {}, gear: {}, drops: {}, gearDrops: {} };
  return doc;
}

export function countStatOverrides(doc) {
  let n = 0;
  for (const key of ['monsters', 'gear', 'drops', 'gearDrops']) for (const row of Object.values(doc?.[key] || {})) n += Object.keys(row).length;
  return n;
}

/** Short lines saying what changed between two documents, for the change log (at most 40). */
export function describeStatChanges(before, after) {
  const lines = [];
  for (const key of ['monsters', 'gear', 'drops', 'gearDrops']) {
    const ids = new Set([...Object.keys(before?.[key] || {}), ...Object.keys(after?.[key] || {})]);
    for (const id of ids) {
      const a = before?.[key]?.[id] || {};
      const b = after?.[key]?.[id] || {};
      for (const field of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (a[field] === b[field]) continue;
        lines.push(`${key}.${id}.${field}: ${a[field] ?? 'default'} -> ${b[field] ?? 'default'}`);
      }
    }
  }
  return lines.slice(0, 40);
}
