/**
 * Balance overrides: what the guild master may change, and how far. Pure, shared by the admin function
 * (which validates a save), the game (which applies it) and the ledger screen (which draws the form).
 *
 * The document is { monsters, gear, drops, gearDrops, defaults }:
 *   monsters   { <type>: { hp, dmg, speed, aggro, level, respawn, goldMin, goldMax } }
 *   gear       { <id>:   { dmg, reach, arc, dur, hit, stam, knock, def, bonusHp, bonusMana, bonusStamina, bonusMelee,
 *                          bonusRanged, bonusSpell, bonusCrit, reqAttack, reqLevel, reqDefense, reqAgility, reqSpirit,
 *                          reqSmith } }
 *   drops      { <type>: { <material id>: chance 0..1 } }
 *   gearDrops  { <type>: { <gear id>: chance 0..1 } }
 *   recipes    { <gear id>: { <material or good id>: how many } }: a forged piece's whole recipe, replacing the
 *              built-in one (cleanRecipes). Whether an id is a real material is checked where it is used.
 *   spawns     { remove, add }: World 1 monster posts taken away or added (cleanSpawns).
 *   resources  { remove, add }: ore rocks, trees and fishing spots taken away or added (cleanResources).
 *   xpRate     how many times the normal skill XP every hunter earns (2 = double XP), 1 to 5. Absent means 1.
 *   skills     { <skill>: { xp, unlocks, rates } } (cleanSkills): the XP each level takes, the level each ore, tree,
 *              fish, bar, arrow or enchantment opens at, and what every combat level gives.
 *   bound      { gear, material, good: { <id>: true | false } } (cleanBound): an item the guild master made bound to
 *              its hunter (true: never traded, listed on the Exchange or shared on the ground) or tradeable (false).
 *              An item not listed keeps the game's own rule (mounts and starter gear are bound, the rest tradeable).
 *   defaults   { monsters, gear, drops, gearDrops, recipes }: the guild master's own defaults, the same shape. A value
 *              here replaces the built-in number as the default; an override above wins over both.
 * reqLevel is the Strength requirement (its name predates the other four). reqSmith is the level needed in the craft that makes the piece (Smithing at the forge, Leatherworking, Weaving),
 * to see and make a piece; it is not a requirement to wear it.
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
  bonusHp: { label: 'Bonus health', min: 0, max: 10_000, int: true, bonus: 'hp' },
  bonusMana: { label: 'Bonus spirit', min: 0, max: 10_000, int: true, bonus: 'mana' },
  bonusStamina: { label: 'Bonus stamina', min: 0, max: 10_000, int: true, bonus: 'stamina' },
  bonusMelee: { label: 'Melee power (0.1 = +10%)', min: 0, max: 5, step: 0.01, bonus: 'melee' },
  bonusRanged: { label: 'Ranged power (0.1 = +10%)', min: 0, max: 5, step: 0.01, bonus: 'ranged' },
  bonusSpell: { label: 'Spell power (0.1 = +10%)', min: 0, max: 5, step: 0.01, bonus: 'spell' },
  bonusCrit: { label: 'Critical chance (0.05 = 5%)', min: 0, max: 1, step: 0.01, bonus: 'crit' },
  reqAttack: { label: 'Attack', min: 0, max: 999, int: true, req: 'attack' },
  reqLevel: { label: 'Strength', min: 0, max: 999, int: true, req: 'strength' },
  reqDefense: { label: 'Defense', min: 0, max: 999, int: true, req: 'defense' },
  reqAgility: { label: 'Agility', min: 0, max: 999, int: true, req: 'agility' },
  reqSpirit: { label: 'Spirit', min: 0, max: 999, int: true, req: 'spirit' },
  reqSmith: { label: 'Crafting level', min: 1, max: 99, int: true, smith: true },
};

/** The stat bonuses any piece of gear (armor, weapon, necklace, ring, cape...) can carry: field -> key in gear.bonus. */
export const GEAR_BONUS_FIELDS = Object.entries(GEAR_FIELDS).filter(([, spec]) => spec.bonus).map(([field, spec]) => ({ field, key: spec.bonus, label: spec.label }));

/** The level requirements a piece of gear can carry, in the order they are shown. */
export const GEAR_REQ_FIELDS = Object.entries(GEAR_FIELDS).filter(([, spec]) => spec.req).map(([field, spec]) => ({ field, stat: spec.req, label: spec.label }));

export const ID_RE = /^[a-z0-9_]{1,48}$/;
const MAX_ENTRIES = 6000;

/** A spawn coordinate. Out of range is dropped, not pushed to the world edge. */
function spawnCoord(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.round(n * 10) / 10;
}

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

const SECTIONS = ['monsters', 'gear', 'drops', 'gearDrops'];

/** How many of one item a recipe may ask for, and how many different items it may list. */
export const RECIPE_QTY = { min: 1, max: 999, int: true };
export const RECIPE_MAX_ITEMS = 12;
const MAX_RECIPES = 1000;

/**
 * The guild master's recipes: { <gear id>: { <item id>: count } }. Each one is the whole recipe (an item left out is
 * no longer needed). Counts are whole numbers from 1 to 999; an empty recipe is dropped, so a piece can never
 * become free to forge by accident.
 */
export function cleanRecipes(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [gearId, row] of Object.entries(raw)) {
    if (!ID_RE.test(gearId) || !row || typeof row !== 'object' || Array.isArray(row)) continue;
    const kept = {};
    for (const [item, qty] of Object.entries(row)) {
      if (!ID_RE.test(item) || Object.keys(kept).length >= RECIPE_MAX_ITEMS) continue;
      const n = Number(qty);
      if (qty === null || qty === '' || !Number.isFinite(n) || n < RECIPE_QTY.min) continue;
      kept[item] = Math.min(RECIPE_QTY.max, Math.round(n));
    }
    if (Object.keys(kept).length) out[gearId] = kept;
    if (Object.keys(out).length >= MAX_RECIPES) break;
  }
  return out;
}

/** A recipe as one short text for the change log: "budgescale×3, iron_bar×2", or "default". */
export function recipeText(row) {
  const list = Object.entries(row || {});
  return list.length ? list.map(([id, n]) => `${id}×${n}`).join(', ') : 'default';
}
const CUSTOM_SPAWN = /^custom_[a-z0-9_]{1,40}$/;

/** Added and removed World 1 spawn points. Unknown shapes are dropped. A custom id cannot hide a built-in post. */
export function cleanSpawns(raw) {
  const remove = [];
  const add = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { remove, add };
  const seenR = new Set();
  for (const id of Array.isArray(raw.remove) ? raw.remove : []) {
    if (typeof id !== 'string' || !ID_RE.test(id) || id.startsWith('custom_') || seenR.has(id)) continue;
    seenR.add(id);
    remove.push(id);
    if (remove.length >= 800) break;
  }
  const seenA = new Set();
  for (const row of Array.isArray(raw.add) ? raw.add : []) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const id = typeof row.id === 'string' ? row.id : '';
    const type = typeof row.type === 'string' ? row.type : '';
    if (!CUSTOM_SPAWN.test(id) || !ID_RE.test(type) || seenA.has(id)) continue;
    const x = spawnCoord(row.x, -800, 4500);
    const z = spawnCoord(row.z, -2500, 4500);
    const y = spawnCoord(row.y ?? 3, 0, 40);
    if (x == null || z == null || y == null) continue;
    seenA.add(id);
    add.push({ id, type, x, z, y });
    if (add.length >= 200) break;
  }
  return { remove, add };
}

const CUSTOM_RESOURCE = /^res_[a-z0-9_]{1,40}$/;
/** A built-in gathering node: an ore rock, a grove tree or a fishing spot (World 1's own ids). */
const BUILT_RESOURCE = /^(ore|tree|fish|sheep)_[a-z0-9_]{1,40}$/;
export const RESOURCE_KINDS = ['ore', 'tree', 'fish', 'sheep'];
export const FISH_TOOLS = ['net', 'rod'];

/**
 * Added and removed gathering points: ore rocks, trees and fishing spots. The same idea as `spawns`:
 *   resources { remove: [<built-in node id>], add: [{ id: 'res_…', kind: 'ore'|'tree'|'fish'|'sheep', type, x, z, y,
 *               tool?: 'net'|'rod', catches?: [<fish id>], standX?, standZ?, standY? }] }
 * `type` is the ore, the tree or the first fish caught. A fishing spot also names its tool, what it catches (up to
 * four fish) and the bank a hunter stands on to fish it. Unknown shapes are dropped; a custom id cannot hide a
 * built-in node. Whether a type exists is checked where it is used (World 1 and the game), so this stays pure.
 */
export function cleanResources(raw) {
  const remove = [];
  const add = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { remove, add };
  const seenR = new Set();
  for (const id of Array.isArray(raw.remove) ? raw.remove : []) {
    if (typeof id !== 'string' || !ID_RE.test(id) || !BUILT_RESOURCE.test(id) || seenR.has(id)) continue;
    seenR.add(id);
    remove.push(id);
    if (remove.length >= 800) break;
  }
  const seenA = new Set();
  for (const row of Array.isArray(raw.add) ? raw.add : []) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const id = typeof row.id === 'string' ? row.id : '';
    const kind = RESOURCE_KINDS.includes(row.kind) ? row.kind : '';
    const type = typeof row.type === 'string' ? row.type : '';
    if (!CUSTOM_RESOURCE.test(id) || !kind || !ID_RE.test(type) || seenA.has(id)) continue;
    const x = spawnCoord(row.x, -800, 4500);
    const z = spawnCoord(row.z, -2500, 4500);
    const y = row.y == null ? null : spawnCoord(row.y, -20, 60);
    if (x == null || z == null) continue;
    const out = { id, kind, type, x, z };
    if (y != null) out.y = y;
    if (kind === 'fish') {
      const tool = FISH_TOOLS.includes(row.tool) ? row.tool : '';
      const catches = [...new Set((Array.isArray(row.catches) ? row.catches : [type]).filter((c) => typeof c === 'string' && ID_RE.test(c)))].slice(0, 4);
      const standX = spawnCoord(row.standX, -800, 4500);
      const standZ = spawnCoord(row.standZ, -2500, 4500);
      const standY = spawnCoord(row.standY, -20, 60);
      if (!tool || !catches.length || standX == null || standZ == null || standY == null || y == null) continue;
      if (Math.hypot(standX - x, standZ - z) > 6) continue;
      out.type = catches[0];
      Object.assign(out, { tool, catches, standX, standZ, standY });
    }
    seenA.add(id);
    add.push(out);
    if (add.length >= 300) break;
  }
  return { remove, add };
}

/** A guild-placed teleport portal's id: tp_ and lowercase letters or digits. */
export const PLACED_PORTAL_ID = /^tp_[a-z0-9]{4,24}$/;
const PORTAL_TEXT = /^[A-Za-z0-9 '’,.&-]*$/;

function portalText(value, max) {
  if (typeof value !== 'string') return null;
  const t = value.replace(/\s+/g, ' ').trim();
  if (t.length > max || !PORTAL_TEXT.test(t)) return null;
  return t;
}

/**
 * The balance document's `portals`: teleport portals the guild master placed from the dashboard.
 *   portals { add: [{ id: 'tp_…', name, place, x, z, yaw }] }
 * A name is 1–32 plain characters, a place up to 48; yaw (radians, the way the arch faces) is kept to ±π. At most 40.
 */
export function cleanPortals(raw) {
  const add = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { add };
  const seen = new Set();
  for (const row of Array.isArray(raw.add) ? raw.add : []) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const id = typeof row.id === 'string' ? row.id : '';
    if (!PLACED_PORTAL_ID.test(id) || seen.has(id)) continue;
    const name = portalText(row.name, 32);
    const place = row.place == null ? '' : portalText(row.place, 48);
    const x = spawnCoord(row.x, -800, 4500);
    const z = spawnCoord(row.z, -2500, 4500);
    const yawN = row.yaw == null ? 0 : Number(row.yaw);
    if (!name || place == null || x == null || z == null || !Number.isFinite(yawN) || Math.abs(yawN) > Math.PI + 1e-9) continue;
    seen.add(id);
    add.push({ id, name, place, x, z, yaw: Math.round(yawN * 100) / 100 });
    if (add.length >= 40) break;
  }
  return { add };
}

const INSTANCE_ID = /^[a-z]{2,24}$/;
/** An instance's overall level (its boss's level). */
export const INSTANCE_LEVEL = { min: 1, max: 999, int: true };

/**
 * The balance document's `instances`: the overall level the guild master gave an instance.
 *   instances { <instance id>: { level } }   (ids: src/data/instances.js; the game leaves out ones it does not know)
 */
export function cleanInstances(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, row] of Object.entries(raw)) {
    const level = row?.level;
    if (!INSTANCE_ID.test(id) || !Number.isInteger(level) || level < INSTANCE_LEVEL.min || level > INSTANCE_LEVEL.max) continue;
    out[id] = { level };
    if (Object.keys(out).length >= 100) break;
  }
  return out;
}

/** Every skill a hunter levels, in the game's order (src/data/gathering.js SKILL_ORDER). */
export const SKILL_IDS = ['strength', 'agility', 'stamina', 'attack', 'defense', 'spirit', 'mining', 'smithing', 'fishing', 'cooking', 'woodcutting', 'firemaking', 'fletching', 'weaving', 'leatherworking', 'enchanting'];
export const SKILL_MAX_LEVEL = 99;
/** The XP one level may take (from the level below it), and the most XP a skill can ever hold. */
export const XP_STEP = { min: 1, max: 2_000_000, int: true };
export const XP_CEILING = 200_000_000;
export const UNLOCK_LEVEL = { min: 1, max: SKILL_MAX_LEVEL, int: true };

/** The built-in XP table every skill starts from: total XP to reach each level, level 1 first (index 0). */
export const BUILT_IN_XP = (() => {
  const at = [0];
  let points = 0;
  for (let l = 1; l < SKILL_MAX_LEVEL; l++) {
    points += Math.floor(l + 300 * Math.pow(2, l / 7));
    // A modest 15% increase applies uniformly to every skill's level thresholds.
    at[l] = Math.ceil(Math.floor(points / 4) * 1.15);
  }
  return Object.freeze(at);
})();

/**
 * What each level of a combat skill gives, and the bounds the guild master may set. The game's own numbers are in
 * src/data/combatStats.js SKILL_RATES; the keys here are the same.
 */
export const SKILL_RATE_FIELDS = {
  strength: {
    meleePerLevel: { label: 'Melee damage per level (0.01 = +1%)', min: 0, max: 0.1, step: 0.001, places: 4 },
  },
  agility: {
    speedPerLevel: { label: 'Move speed per level (0.003 = +0.3%)', min: 0, max: 0.02, step: 0.0005, places: 4 },
  },
  stamina: {
    hpPerLevel: { label: 'Max health per level', min: 0, max: 100, step: 1, places: 2 },
    staminaPerLevel: { label: 'Max stamina per level', min: 0, max: 20, step: 0.5, places: 2 },
  },
  attack: {
    hitBase: { label: 'Hit chance at level 1 (0.78 = 78%)', min: 0.3, max: 1, step: 0.01, places: 3 },
    hitPerLevel: { label: 'Hit chance per level (0.002 = +0.2%)', min: 0, max: 0.02, step: 0.0005, places: 4 },
    hitMax: { label: 'Highest hit chance (0.97 = 97%)', min: 0.3, max: 1, step: 0.01, places: 3 },
    hitGap: { label: 'Hit chance lost per level a monster is above you', min: 0, max: 0.05, step: 0.0005, places: 4 },
  },
  defense: {
    reductionPerLevel: { label: 'Damage cut per level (0.004 = 0.4%)', min: 0, max: 0.02, step: 0.0005, places: 4 },
    reductionMax: { label: 'Most damage Defense can cut (0.4 = 40%)', min: 0, max: 0.9, step: 0.01, places: 3 },
  },
  spirit: {
    manaPerLevel: { label: 'Max spirit per level', min: 0, max: 20, step: 0.5, places: 2 },
  },
};
const MAX_SKILL_UNLOCKS = 300;

/**
 * The guild master's skill settings: { <skill>: { xp, unlocks, rates } }.
 *   xp       { <level 2-99>: XP }  the XP it takes to reach that level from the one below it (a missing level keeps
 *            the built-in amount). Whole numbers from 1 to 2,000,000, so the curve only ever climbs.
 *   unlocks  { <thing id>: level } the level an ore, tree, fish, bar, arrow metal or enchantment opens at (1-99).
 *            Which ids a skill has is checked where they are used (the game and World 1), so this stays pure.
 *   rates    { <key>: number }    what every level of a combat skill gives (SKILL_RATE_FIELDS).
 */
export function cleanSkills(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const id of SKILL_IDS) {
    const row = raw[id];
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
    const kept = {};
    const xp = {};
    if (row.xp && typeof row.xp === 'object' && !Array.isArray(row.xp)) {
      for (const [lv, value] of Object.entries(row.xp)) {
        const level = Number(lv);
        if (!Number.isInteger(level) || level < 2 || level > SKILL_MAX_LEVEL || String(level) !== lv) continue;
        const v = clean(value, XP_STEP);
        if (v !== null) xp[level] = v;
      }
    }
    if (Object.keys(xp).length) kept.xp = xp;
    const unlocks = {};
    if (row.unlocks && typeof row.unlocks === 'object' && !Array.isArray(row.unlocks)) {
      for (const [thing, value] of Object.entries(row.unlocks)) {
        if (!ID_RE.test(thing) || Object.keys(unlocks).length >= MAX_SKILL_UNLOCKS) continue;
        const v = clean(value, UNLOCK_LEVEL);
        if (v !== null) unlocks[thing] = v;
      }
    }
    if (Object.keys(unlocks).length) kept.unlocks = unlocks;
    const fields = SKILL_RATE_FIELDS[id];
    const rates = {};
    if (fields && row.rates && typeof row.rates === 'object' && !Array.isArray(row.rates)) {
      for (const [key, spec] of Object.entries(fields)) {
        if (!(key in row.rates)) continue;
        const v = clean(row.rates[key], spec);
        if (v !== null) rates[key] = v;
      }
    }
    if (Object.keys(rates).length) kept.rates = rates;
    if (Object.keys(kept).length) out[id] = kept;
  }
  return out;
}

/** The kinds of item the guild master can bind to a hunter or make tradeable. */
export const BOUND_KINDS = ['gear', 'material', 'good', 'stock'];
const MAX_BOUND = 4000;

/** A clean bound list: { gear, material, good, stock } of id -> true (bound) or false (tradeable). Anything else is dropped. */
export function cleanBound(raw) {
  const out = {};
  let n = 0;
  for (const kind of BOUND_KINDS) {
    const src = raw?.[kind];
    if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
    const row = {};
    for (const [id, on] of Object.entries(src)) {
      if (n >= MAX_BOUND) break;
      if (!ID_RE.test(id) || typeof on !== 'boolean') continue;
      row[id] = on;
      n++;
    }
    if (Object.keys(row).length) out[kind] = row;
  }
  return out;
}

/** How many items the bound list sets. */
export function countBound(bound) {
  return BOUND_KINDS.reduce((n, kind) => n + Object.keys(bound?.[kind] || {}).length, 0);
}

/** How many values the skill settings change. */
export function countSkills(skills) {
  let n = 0;
  for (const row of Object.values(skills || {})) n += Object.keys(row.xp || {}).length + Object.keys(row.unlocks || {}).length + Object.keys(row.rates || {}).length;
  return n;
}

/** The built-in XP table (total XP to reach each level) with the guild master's steps laid over it. */
export function skillXpTable(builtIn, steps) {
  const out = [0];
  for (let level = 2; level <= SKILL_MAX_LEVEL; level++) {
    const own = Number(builtIn[level - 1]) - Number(builtIn[level - 2]);
    const step = steps?.[level] ?? own;
    out[level - 1] = Math.min(XP_CEILING, out[level - 2] + Math.max(1, Math.round(step)));
  }
  return out;
}

function layer(raw) {
  return {
    monsters: table(raw?.monsters, MONSTER_FIELDS),
    gear: table(raw?.gear, GEAR_FIELDS),
    drops: chances(raw?.drops),
    gearDrops: chances(raw?.gearDrops),
    recipes: cleanRecipes(raw?.recipes),
  };
}

const emptyLayer = () => ({ monsters: {}, gear: {}, drops: {}, gearDrops: {}, recipes: {} });

/** The skill XP multiplier the guild master can switch on (2 = a double XP event). */
export const XP_RATE = { min: 1, max: 5 };

/** A clean XP multiplier: 1 to 5, one decimal. Anything else is the normal rate, 1. */
export function cleanXpRate(raw) {
  const n = Number(raw);
  if (raw == null || raw === '' || !Number.isFinite(n)) return 1;
  return Math.min(XP_RATE.max, Math.max(XP_RATE.min, Math.round(n * 10) / 10));
}

/** XP after the guild master's multiplier, rounded to the tenth the game keeps. */
export function boostXp(amount, rate) {
  const n = Number(amount) || 0;
  const r = cleanXpRate(rate);
  return r === 1 ? n : Math.round(n * r * 10) / 10;
}

/** The clean document for anything a client or the ledger sends; unknown shapes become an empty override. */
export function sanitizeStatOverrides(raw) {
  const doc = { ...layer(raw), defaults: layer(raw?.defaults) };
  const spawns = cleanSpawns(raw?.spawns);
  if (spawns.remove.length || spawns.add.length) doc.spawns = spawns;
  const resources = cleanResources(raw?.resources);
  if (resources.remove.length || resources.add.length) doc.resources = resources;
  const portals = cleanPortals(raw?.portals);
  if (portals.add.length) doc.portals = portals;
  const instances = cleanInstances(raw?.instances);
  if (Object.keys(instances).length) doc.instances = instances;
  const xpRate = cleanXpRate(raw?.xpRate);
  if (xpRate !== 1) doc.xpRate = xpRate;
  const skills = cleanSkills(raw?.skills);
  if (Object.keys(skills).length) doc.skills = skills;
  const bound = cleanBound(raw?.bound);
  if (countBound(bound)) doc.bound = bound;
  if (countStatOverrides(doc) + countLayer(doc.defaults) > MAX_ENTRIES) return { ...emptyLayer(), defaults: emptyLayer() };
  return doc;
}

function countLayer(doc) {
  let n = 0;
  for (const key of SECTIONS) for (const row of Object.values(doc?.[key] || {})) n += Object.keys(row).length;
  // A changed recipe counts once, however many items it lists.
  return n + Object.keys(doc?.recipes || {}).length;
}

/** How many values the overrides change (not counting the guild master's defaults). */
export function countStatOverrides(doc) {
  return countLayer(doc) + (doc?.spawns?.remove?.length || 0) + (doc?.spawns?.add?.length || 0)
    + (doc?.resources?.remove?.length || 0) + (doc?.resources?.add?.length || 0) + (doc?.portals?.add?.length || 0)
    + Object.keys(doc?.instances || {}).length
    + (cleanXpRate(doc?.xpRate) !== 1 ? 1 : 0) + countSkills(doc?.skills) + countBound(cleanBound(doc?.bound));
}

/** How many of the guild master's own defaults the document holds. */
export function countStatDefaults(doc) {
  return countLayer(doc?.defaults);
}

/** What the game uses: the guild master's defaults, then the overrides on top. */
export function effectiveStatLayer(raw) {
  const doc = sanitizeStatOverrides(raw);
  const out = emptyLayer();
  for (const key of SECTIONS) {
    for (const src of [doc.defaults[key], doc[key]]) {
      for (const [id, row] of Object.entries(src)) out[key][id] = { ...(out[key][id] || {}), ...row };
    }
  }
  // A recipe is replaced whole: the override's list, else the custom default's, else the built-in one.
  out.recipes = { ...doc.defaults.recipes, ...doc.recipes };
  return out;
}

/** Short lines saying what changed between two documents, for the change log (at most 40). */
export function describeStatChanges(before, after) {
  const lines = [];
  // First, so the 40-line cap can never hide it.
  const xa = cleanXpRate(before?.xpRate);
  const xb = cleanXpRate(after?.xpRate);
  if (xa !== xb) lines.push(`xpRate: ${xa}x -> ${xb}x`);
  const ba = cleanBound(before?.bound);
  const bb = cleanBound(after?.bound);
  const word = (v) => (v === true ? 'bound' : v === false ? 'tradeable' : 'default');
  for (const kind of BOUND_KINDS) {
    for (const id of new Set([...Object.keys(ba[kind] || {}), ...Object.keys(bb[kind] || {})])) {
      const a = ba[kind]?.[id];
      const b = bb[kind]?.[id];
      if (a !== b) lines.push(`bound.${kind}.${id}: ${word(a)} -> ${word(b)}`);
    }
  }
  const walk = (prefix, a0, b0) => {
    for (const key of SECTIONS) {
      const ids = new Set([...Object.keys(a0?.[key] || {}), ...Object.keys(b0?.[key] || {})]);
      for (const id of ids) {
        const a = a0?.[key]?.[id] || {};
        const b = b0?.[key]?.[id] || {};
        for (const field of new Set([...Object.keys(a), ...Object.keys(b)])) {
          if (a[field] === b[field]) continue;
          lines.push(`${prefix}${key}.${id}.${field}: ${a[field] ?? 'default'} -> ${b[field] ?? 'default'}`);
        }
      }
    }
    const ra = cleanRecipes(a0?.recipes);
    const rb = cleanRecipes(b0?.recipes);
    for (const id of new Set([...Object.keys(ra), ...Object.keys(rb)])) {
      const was = recipeText(ra[id]);
      const now = recipeText(rb[id]);
      if (was !== now) lines.push(`${prefix}recipes.${id}: ${was} -> ${now}`);
    }
  };
  walk('', before, after);
  walk('defaults.', before?.defaults, after?.defaults);
  const a = cleanSpawns(before?.spawns);
  const b = cleanSpawns(after?.spawns);
  const aR = new Set(a.remove);
  const bR = new Set(b.remove);
  for (const id of b.remove) if (!aR.has(id)) lines.push(`spawns.remove ${id}`);
  for (const id of a.remove) if (!bR.has(id)) lines.push(`spawns.restore ${id}`);
  const aA = new Map(a.add.map((row) => [row.id, row]));
  const bA = new Map(b.add.map((row) => [row.id, row]));
  for (const [id, row] of bA) if (!aA.has(id)) lines.push(`spawns.add ${id} ${row.type} at ${row.x},${row.z}`);
  for (const id of aA.keys()) if (!bA.has(id)) lines.push(`spawns.drop ${id}`);
  const ra = cleanResources(before?.resources);
  const rb = cleanResources(after?.resources);
  const raR = new Set(ra.remove);
  const rbR = new Set(rb.remove);
  for (const id of rb.remove) if (!raR.has(id)) lines.push(`resources.remove ${id}`);
  for (const id of ra.remove) if (!rbR.has(id)) lines.push(`resources.restore ${id}`);
  const raA = new Map(ra.add.map((row) => [row.id, row]));
  const rbA = new Map(rb.add.map((row) => [row.id, row]));
  for (const [id, row] of rbA) if (!raA.has(id)) lines.push(`resources.add ${id} ${row.kind} ${row.type} at ${row.x},${row.z}`);
  for (const id of raA.keys()) if (!rbA.has(id)) lines.push(`resources.drop ${id}`);
  const pa = new Map(cleanPortals(before?.portals).add.map((row) => [row.id, row]));
  const pb = new Map(cleanPortals(after?.portals).add.map((row) => [row.id, row]));
  for (const [id, row] of pb) {
    const was = pa.get(id);
    if (!was) lines.push(`portals.add ${id} "${row.name}" at ${row.x},${row.z}`);
    else if (JSON.stringify(was) !== JSON.stringify(row)) lines.push(`portals.change ${id} "${row.name}" at ${row.x},${row.z}`);
  }
  for (const [id, row] of pa) if (!pb.has(id)) lines.push(`portals.drop ${id} "${row.name}"`);
  const ia = cleanInstances(before?.instances);
  const ib = cleanInstances(after?.instances);
  for (const id of new Set([...Object.keys(ia), ...Object.keys(ib)])) {
    if (ia[id]?.level !== ib[id]?.level) lines.push(`instances.${id}.level: ${ia[id]?.level ?? 'default'} -> ${ib[id]?.level ?? 'default'}`);
  }
  const sa = cleanSkills(before?.skills);
  const sb = cleanSkills(after?.skills);
  for (const id of SKILL_IDS) {
    for (const part of ['xp', 'unlocks', 'rates']) {
      const a = sa[id]?.[part] || {};
      const b = sb[id]?.[part] || {};
      const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]);
      if (!keys.length) continue;
      // A whole XP curve can change at once: one line per skill says how many levels, with the first few.
      const shown = keys.slice(0, 4).map((k) => `${part === 'xp' ? 'lv' : ''}${k} ${a[k] ?? 'default'} -> ${b[k] ?? 'default'}`).join(', ');
      lines.push(`skills.${id}.${part}: ${shown}${keys.length > 4 ? ` and ${keys.length - 4} more` : ''}`);
    }
  }
  return lines.slice(0, 40);
}
