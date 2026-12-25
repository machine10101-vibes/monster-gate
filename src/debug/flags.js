/**
 * Tester debug tools. `?debug=1`, `&tp=` and `&unlock=1` work only on the vite
 * dev server (`import.meta.env.DEV`) or a preview build with VITE_ALLOW_DEBUG=1.
 * Production (gh-pages) ignores them silently and never writes unlocks into the
 * hunter save. `?photo=1` is HUD-only and works in every build.
 * Always inert when ?mmo=1 is also present. See docs/debug-flags.md.
 */

import { GEAR, MONSTERS, monsterById } from '../data/catalog.js';
import { QUESTS } from '../data/quests.js';
import { PORTAL_IDS } from '../data/portals.js';
import { SKILL_ORDER, xpForLevel } from '../data/gathering.js';
import { freezeSaves } from '../systems/saveio.js';
import { originOf, TILES } from '../world/tiles.js';
import { DEBUG_LOOT_ID, DEBUG_STARTER_ID, markDebugGranted } from './transient.js';

const MINE = { rampX0: 88, z: 66 };
const OASIS = { x: 0, z: 432, r: 32, shore: 16 };
const SAND_MINE = { x: -74, z: 514 };
/**
 * Dry south shore on the Oasis tile. The hunter stands on the bottom side of
 * the pool relative to the camera so the water sits in the upper-middle of
 * the frame, above --hud-clear-bottom, instead of under the hotbar fade.
 */
const OASIS_DRY = { x: OASIS.x, z: OASIS.z + OASIS.r + 52 };
export const OASIS_CAM = { pitch: 0.30, dist: 22, lookAhead: 20 };
/** South sand of the main lagoon pool (local 62, 72). Looks north at the water. */
const LAGOON_POOL = { x: -226, z: 50 };
const LAGOON_SHORE = { x: -226, z: 69 };
export const LAGOON_CAM = { pitch: 0.58, dist: 16, lookAhead: 0 };
/** Beach sand ~8 wu north of the water, looking south at the hulls and sea.
 *  Water sits about 36 wu south of the inland tile center (-216, 360) → z≈396. */
function pirateOrigin() {
  const tile = TILES.find((t) => t.kind === 'pirateshore');
  return tile ? originOf(tile) : { x: -288, z: 288 };
}
const _pirateO = pirateOrigin();
export const PIRATE_SHORE = { x: _pirateO.x + 52, z: _pirateO.z + 104 };
export const PIRATE_SHIP = { x: _pirateO.x + 50.8, z: _pirateO.z + 125 };
export const PIRATE_CAM = { pitch: 0.30, dist: 22, lookAhead: 0 };
/** ~18 Hunter Blade hits; ~20s of steady auto-attack at low level. */
export const DEBUG_TANK_HP_MUL = 8;
export const DEBUG_TANK_HP_CAP = 160;
export const DEBUG_STARTER_DMG = 9;
export const DEBUG_AUTO_CADENCE = 1.15;
/** Per-tick cap so a hitch cannot skip a whole swing, but real time still drives the clock. */
export const DEBUG_AUTO_DT_CLAMP = 0.35;
export const DEBUG_TANK_AGGRO = 12;
export const DEBUG_TANK_REACH = 2.8;
export const DEBUG_TANK_CADENCE = 1.7;
export const DEBUG_TANK_DMG = 2;
/** Seconds the loot bag must sit on the ground before magnet or pickup. */
export const DEBUG_LOOT_SIT = 1.5;
export { DEBUG_LOOT_ID };

export function oasisHudName(x, z) {
  const d = Math.hypot(Number(x) - OASIS.x, Number(z) - OASIS.z);
  if (d <= OASIS.r + OASIS.shore + 40) return 'Oasis';
  return null;
}

function paramsOf(search) {
  const raw = String(search ?? '');
  const q = raw.startsWith('?') ? raw.slice(1) : raw;
  return new URLSearchParams(q);
}

/** Village stand-ins. Live world x/z plus dx/dz so we never spawn inside the prop. */
const CRATE_STAND = { x: 67.8, z: 89.6, dx: 1.2, dz: 0 };
const PLAZA_STAND = { x: 74.1, z: 84.0 };
const LIRA_STAND = { x: 72.2, z: 85.0, dx: 1.0, dz: 1.2 };
const DALLA_STAND = { x: 77.0, z: 85.6, dx: 0, dz: 1.4 };

const BUILT_SPOTS = Object.fromEntries(
  TILES.filter((t) => t.built).map((t) => [String(t.kind).toLowerCase(), { kind: t.kind }]),
);

export const DEBUG_SPOTS = {
  ...BUILT_SPOTS,
  oakhollow: { x: 72, z: 72.5 },
  goldenmeadow: { kind: 'goldmead' },
  greyrock: { x: MINE.rampX0 + 4, z: MINE.z },
  forge: { live: 'forge', x: 86.3, z: 72.8 },
  oasis: { x: OASIS_DRY.x, z: OASIS_DRY.z },
  deepwell: { x: SAND_MINE.x + 22, z: SAND_MINE.z },
  cinderfall: { kind: 'cinderfall' },
  glimmerfrost: { kind: 'glimmerfrost' },
  hellspire: { live: 'demonKeep', kind: 'hellspire' },
  dawnspire: { live: 'holyKeep', kind: 'dawnspire' },
  endlessfield: { live: 'warfield', kind: 'warfield' },
  crate: { live: 'storage', x: CRATE_STAND.x, z: CRATE_STAND.z, dx: CRATE_STAND.dx, dz: CRATE_STAND.dz },
  plaza: { x: PLAZA_STAND.x, z: PLAZA_STAND.z },
  lira: { live: 'alchemy', x: LIRA_STAND.x, z: LIRA_STAND.z, dx: LIRA_STAND.dx, dz: LIRA_STAND.dz },
  dalla: { live: 'market', x: DALLA_STAND.x, z: DALLA_STAND.z, dx: DALLA_STAND.dx, dz: DALLA_STAND.dz },
  gilantre: { x: 446, z: 148 },
  exchange: { x: 532, z: 113.5, dx: 0, dz: -1.4 },
  greenbowl: { x: OASIS_DRY.x, z: OASIS_DRY.z },
  lagoon: { x: LAGOON_SHORE.x, z: LAGOON_SHORE.z },
  canopy: { x: -354, z: 110 },
  pirateshore: { x: PIRATE_SHORE.x, z: PIRATE_SHORE.z },
};

const DEBUG_ALIAS_EXPLICIT = {
  oak: 'oakhollow',
  town: 'oakhollow',
  goldmead: 'goldenmeadow',
  goldmeadow: 'goldenmeadow',
  'golden meadow': 'goldenmeadow',
  'greyrock pit': 'greyrock',
  greyrockpit: 'greyrock',
  pit: 'greyrock',
  bram: 'forge',
  bramsforge: 'forge',
  "bram's forge": 'forge',
  'brams forge': 'forge',
  greenbowl: 'oasis',
  hellspirekeep: 'hellspire',
  'hellspire keep': 'hellspire',
  dawnspirekeep: 'dawnspire',
  'dawnspire keep': 'dawnspire',
  endless: 'endlessfield',
  warfield: 'endlessfield',
  'endless field': 'endlessfield',
  storage: 'crate',
  storagecrate: 'crate',
  'storage crate': 'crate',
  square: 'plaza',
  alchemy: 'lira',
  alchemist: 'lira',
  market: 'dalla',
  dallamarket: 'dalla',
  "dalla's market": 'dalla',
  'ashen road': 'ashroad',
  'silverrun canopy': 'canopy',
  'mirrormere oasis': 'lagoon',
  'icewind reach': 'icewind',
  'rimefang mesa': 'rimefang',
  southmead: 'sunken',
  runmouth: 'tigerwood',
  dunes: 'sunspill',
  dune: 'sunspill',
  desert: 'sunspill',
  sand: 'sunspill',
  sands: 'sunspill',
  waste: 'ashroad',
  volcanic: 'ashroad',
  ash: 'ashroad',
  lava: 'cinderfall',
  snow: 'snowfall',
  ice: 'icewind',
  arctic: 'glimmerfrost',
  jungle: 'canopy',
  marketplace: 'exchange',
  'gilantre exchange': 'exchange',
  beach: 'shellbeach',
  meadow: 'goldmead',
  forest: 'canopy',
  'pirate shore': 'pirateshore',
  piratedocks: 'pirateshore',
  piratedunes: 'pirateshore',
  reedford: 'silverrunwest',
  'reedford reach': 'silverrunwest',
  elderwood: 'silverruneast',
  'silverrun crossing': 'silverrunriver',
  'greystone summit': 'silverrunpeak',
  'northern jungle': 'fernreach',
  northjungle: 'fernreach',
  northernjungle: 'fernreach',
  leafmask: 'fernreach',
  'leafmask village': 'fernreach',
  'sunfeather village': 'sunfeather',
  'glacier bay': 'glacierbay',
  'northern forest': 'darkbough',
  northforest: 'darkbough',
  'seawind leas': 'seawind',
  eastcoast: 'seawind',
  'east coast': 'seawind',
};

export const DEBUG_ALIASES = { ...DEBUG_ALIAS_EXPLICIT };

{
  const reserved = new Set([
    ...Object.keys(DEBUG_SPOTS),
    ...Object.keys(DEBUG_ALIAS_EXPLICIT),
    'dunes', 'dune', 'desert', 'sand', 'sands', 'oasis', 'beach',
  ]);
  const uses = new Map();
  for (const t of TILES) {
    if (!t.built) continue;
    const n = String(t.name || '').toLowerCase();
    if (n) uses.set(n, (uses.get(n) || 0) + 1);
  }
  for (const t of TILES) {
    if (!t.built) continue;
    const n = String(t.name || '').toLowerCase();
    const key = String(t.kind).toLowerCase();
    if (!n || uses.get(n) !== 1) continue;
    if (reserved.has(n) || DEBUG_SPOTS[n] || DEBUG_ALIASES[n]) continue;
    DEBUG_ALIASES[n] = key;
  }
  Object.assign(DEBUG_ALIASES, DEBUG_ALIAS_EXPLICIT);
}

function envOf(env) {
  return env ?? (typeof import.meta !== 'undefined' ? import.meta.env : undefined);
}

function flagOn(value) {
  return value === true || value === '1' || value === 'true';
}

/**
 * Debug unlocks and teleports: local `npm run dev`, or a preview build that
 * sets VITE_ALLOW_DEBUG. Off for the gh-pages production build.
 */
export function debugToolsAllowed(env) {
  const src = envOf(env);
  if (!src) return false;
  if (src.DEV === true) return true;
  return flagOn(src.VITE_ALLOW_DEBUG);
}

export function parseDebugFlags(search = '', env) {
  const q = paramsOf(search);
  const mmo = q.get('mmo') === '1';
  const wanted = q.get('debug') === '1';
  if (!debugToolsAllowed(env)) {
    return { enabled: false, tp: '', unlock: false, blocked: false };
  }
  const enabled = wanted && !mmo;
  const tp = enabled ? String(q.get('tp') || '').trim() : '';
  const unlock = enabled && q.get('unlock') === '1';
  return { enabled, tp, unlock, blocked: wanted && mmo };
}

/** Photo mode is HUD-only. Independent of debug, and it does not change combat or MMO. Works in production. */
export function parsePhotoFlag(search = '') {
  return paramsOf(search).get('photo') === '1';
}

/** World-map place names. `?maplabels=0` starts with names hidden for clean shots. */
export function parseMapLabelsFlag(search = '') {
  return paramsOf(search).get('maplabels') !== '0';
}

/** `?debug=1&cloudshadow=strong` deepens blob contrast. Inert in production, with `mmo=1`, or an online session. */
export function parseCloudShadowFlag(search = '', game, env) {
  if (!debugToolsAllowed(env)) return false;
  const q = paramsOf(search);
  if (q.get('mmo') === '1') return false;
  if (game?.mmo || game?.worldView) return false;
  return q.get('debug') === '1' && q.get('cloudshadow') === 'strong';
}

export function canonicalSpot(raw) {
  const k = String(raw || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (!k) return '';
  const compact = k.replace(/\s+/g, '');
  if (DEBUG_SPOTS[k]) return k;
  if (DEBUG_SPOTS[compact]) return compact;
  if (DEBUG_ALIASES[k]) return DEBUG_ALIASES[k];
  if (DEBUG_ALIASES[compact]) return DEBUG_ALIASES[compact];
  return '';
}

function tileCenter(kind) {
  const tile = TILES.find((t) => t.kind === kind);
  if (!tile) return null;
  const o = originOf(tile);
  return { x: o.x + 72, z: o.z + 72 };
}

/** Resolve a tp key to world x/z. `world` is optional (tests use baked fallbacks). */
export function resolveSpot(raw, world) {
  const id = canonicalSpot(raw);
  if (!id) {
    if (String(raw || '').trim()) warnUnknownSpot(raw);
    return null;
  }
  const spec = DEBUG_SPOTS[id];
  let x;
  let z;
  if (spec.live && world) {
    const live = world[spec.live];
    if (live && Number.isFinite(Number(live.x)) && Number.isFinite(Number(live.z))) {
      x = Number(live.x) + (Number(spec.dx) || 0);
      z = Number(live.z) + (Number(spec.dz) || 0);
    }
  }
  if (x == null && spec.kind) {
    const c = tileCenter(spec.kind);
    if (c) {
      x = c.x;
      z = c.z;
    }
  }
  if (x == null && spec.x != null && spec.z != null) {
    x = spec.x;
    z = spec.z;
  }
  if (x == null || z == null) return null;
  const open = nudgeOpenSpot(world, x, z);
  return { id, x: open.x, z: open.z };
}

export function debugSpotKeys() {
  return Object.keys(DEBUG_SPOTS);
}

/** Built land kinds plus visual-critical shores, for the SwiftShader compile pass. */
export function shaderCompileSpots() {
  const kinds = TILES.filter((t) => t.built).map((t) => String(t.kind).toLowerCase());
  return [...new Set([...kinds, 'lagoon', 'pirateshore', 'oasis', 'brookside', 'oakhollow'])];
}

export function debugTpHelp() {
  const spots = Object.keys(DEBUG_SPOTS).sort();
  const aliases = Object.keys(DEBUG_ALIASES).sort();
  return { spots, aliases, text: `spots: ${spots.join(', ')} | aliases: ${aliases.join(', ')}` };
}

function warnUnknownSpot(raw) {
  const help = debugTpHelp();
  console.warn(`[Monster Gate] Unknown tp key "${raw}". Valid keys: ${help.text}`);
}

/** Walk off water, props and occupied footprints so a tp key lands in the open. */
export function nudgeOpenSpot(world, x, z, r = 1.45) {
  if (!world) return { x, z };
  const ok = (px, pz) => {
    if (world.isWater?.(px, pz)) return false;
    if (world.playable && !world.playable(px, pz)) return false;
    const h = world.heightAt?.(px, pz);
    if (Number.isFinite(h) && (h < 0.9 || h > 10)) return false;
    if (world.free && !world.free(px, pz, r)) return false;
    return true;
  };
  if (ok(x, z)) return { x, z };
  for (const dist of [2, 3.2, 4.5, 6, 8, 11]) {
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + 0.2;
      const px = x + Math.cos(a) * dist;
      const pz = z + Math.sin(a) * dist;
      if (ok(px, pz)) return { x: px, z: pz };
    }
  }
  return { x, z };
}

function showBadge() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('debug-badge')) return;
  const el = document.createElement('div');
  el.id = 'debug-badge';
  el.textContent = 'DEBUG';
  el.title = 'Tester session. The hunter save is not written.';
  (document.getElementById('app') || document.body).appendChild(el);
  document.body.classList.add('debug-session');
}

export function grantDebugUnlock(progress, journal) {
  if (!progress?.data) return;
  progress.data.seen = { ...progress.data.seen };
  for (const m of MONSTERS) progress.data.seen[m.id] = true;
  progress.data.kills = { ...progress.data.kills };
  for (const m of MONSTERS) {
    if (m.style === 'Passive') continue;
    progress.data.kills[m.id] = Math.max(progress.data.kills[m.id] | 0, 8);
  }
  progress.data.crafted = { ...progress.data.crafted };
  for (const g of GEAR) progress.data.crafted[g.id] = true;
  progress.data.armor = {
    helm: 'darkhelm',
    chest: 'darkchest',
    arms: 'darkarms',
    legs: 'darklegs',
    boots: 'darkboots',
    shield: 'darkshield',
  };
  progress.data.weapon = 'ashenbrand';
  progress.data.xp = { ...progress.data.xp };
  for (const id of SKILL_ORDER) progress.data.xp[id] = Math.max(progress.data.xp[id] || 0, xpForLevel(40, id));
  progress.data.gold = Math.max(progress.data.gold | 0, 8000);
  progress.data.portals = [...new Set([...(progress.data.portals || []), ...PORTAL_IDS])];
  if (journal?.state) {
    journal.state.quests = journal.state.quests || {};
    for (const q of QUESTS) {
      const prev = journal.state.quests[q.id] || {};
      const keep = q.id === 'keepassault';
      journal.state.quests[q.id] = {
        started: true,
        done: !keep,
        step: keep ? 1 : q.steps.length,
        n: prev.n | 0,
        pages: Array.isArray(prev.pages) ? prev.pages : [],
        unseen: false,
        choice: prev.choice ?? null,
      };
    }
    if (journal.progress?.data) journal.progress.data.journal = journal.state;
  }
}

const ZONE_MOBS = {
  oakhollow: ['slime', 'boar'],
  town: ['slime', 'boar'],
  goldenmeadow: ['slime', 'boar'],
  field: ['slime', 'boar'],
  whispering: ['boar', 'slime'],
  forest: ['boar', 'slime'],
  greystone: ['boar', 'slime'],
  gate: ['slime', 'voidslime', 'wraith'],
  southford: ['slime', 'boar'],
  oasis: ['oasiscroc', 'scorpion', 'sandworm'],
  greenbowl: ['scorpion', 'sandworm'],
  sunspill: ['scorpion', 'sandworm'],
  glassroad: ['scorpion', 'sandworm'],
  deepwell: ['scorpion', 'sandworm'],
  mirrormere: ['tiger', 'raptor', 'pirate'],
  brookside: ['boar', 'slime'],
  silverrun: ['tiger', 'raptor'],
  runmouth: ['cursedpirate', 'pirate'],
  longacre: ['boar', 'slime'],
  cinderfall: ['volcanum', 'lesserdemon', 'greaterdemon'],
  hellspire: ['demonknight'],
  glimmerfrost: ['snowyeti'],
  dawnspire: ['holyknight'],
  endlessfield: ['keepwarden'],
  warfield: ['keepwarden'],
  goldmead: ['slime', 'boar'],
  fernreach: ['raptor', 'tiger'],
  mistvale: ['raptor', 'tiger'],
  vinecrest: ['raptor', 'tiger'],
  sunfeather: ['raptor', 'tiger'],
  snowfall: ['snowyeti'],
  icewind: ['snowyeti'],
  frostshore: ['snowyeti'],
  glacierbay: ['snowyeti'],
  darkbough: ['timberwolf', 'grizzly'],
  mossmere: ['timberwolf', 'grizzly'],
  rimewood: ['timberwolf', 'grizzly'],
  pinestrand: ['timberwolf', 'grizzly'],
  elmshade: ['timberwolf', 'grizzly'],
  coldridge: ['timberwolf', 'grizzly'],
  cave: ['slime', 'wraith'],
  rift: ['voidslime', 'wraith'],
};

function landKindOf(game, x, z) {
  const land = game?.world?.landAt?.(x, z);
  return String(land?.kind || land?.banner?.[1] || '').toLowerCase();
}

export function monsterIsHostile(id) {
  const type = String(id || '');
  if (!type || type === 'chicken') return false;
  const cat = monsterById(type);
  if (cat?.style === 'Passive') return false;
  return true;
}

function firstHostile(list, rank = 0) {
  const ids = (list || []).filter(monsterIsHostile);
  if (!ids.length) return 'slime';
  return ids[Math.min(ids.length - 1, rank > 4 ? ids.length - 1 : rank > 1 ? 1 : 0)] || ids[0];
}

/** Level-appropriate hostile monster id for the hunter's current zone. Never a chicken. */
export function pickDebugMonsterType(game) {
  const p = game?.player?.pos;
  const x = p?.x ?? 72;
  const z = p?.z ?? 73;
  const rank = Math.max(0, game?.rank | 0);
  const realm = game?.world?.realm;
  if (realm === 'cave') return 'slime';
  if (realm === 'rift') return 'voidslime';
  const kind = landKindOf(game, x, z);
  const zoneName = String(game?.zone ?? game?.hud?.el?.area?.textContent ?? '').toLowerCase();
  const compact = zoneName.replace(/\s+/g, '');
  const key = kind || compact;
  const names = Object.keys(ZONE_MOBS).sort((a, b) => b.length - a.length);
  for (const name of names) {
    if (key.includes(name) || zoneName.includes(name) || compact.includes(name)) {
      return firstHostile(ZONE_MOBS[name], rank);
    }
  }
  const zn = game?.world?.zoneAt?.(x, z);
  if (zn === 6) return 'slime';
  if (zn === 1) return 'boar';
  return 'slime';
}

function spawnOffset(game) {
  const p = game.player.pos;
  const yaw = Number(game.player.yaw) || 0;
  const camYaw = Number(game.cam?.yaw ?? yaw);
  const awayX = -Math.sin(camYaw);
  const awayZ = -Math.cos(camYaw);
  const faceX = Math.sin(yaw);
  const faceZ = Math.cos(yaw);
  const x = awayX * 0.7 + faceX * 0.3;
  const z = awayZ * 0.7 + faceZ * 0.3;
  const len = Math.hypot(x, z) || 1;
  return { x: x / len, z: z / len, from: p };
}

export function debugSpawnSpot(game) {
  if (!game?.player?.pos) return null;
  const { x: ux, z: uz, from: p } = spawnOffset(game);
  let spot = null;
  for (const dist of [2.0, 2.2, 2.4, 2.6, 1.8]) {
    const x = p.x + ux * dist;
    const z = p.z + uz * dist;
    const w = game.world;
    if (w?.playable && !w.playable(x, z)) continue;
    if (w?.isWater?.(x, z)) continue;
    spot = { x, z, dist };
    break;
  }
  if (!spot) spot = { x: p.x + ux * 2.2, z: p.z + uz * 2.2, dist: 2.2 };
  return spot;
}

/** Equip the Hunter Blade for this debug session only. Never persisted. */
export function ensureDebugStarterWeapon(game) {
  if (!game?.debug || debugOnlineBlocked(game) || !game.progress?.data) return null;
  const data = game.progress.data;
  if (data.weapon && data.weapon !== DEBUG_STARTER_ID) return null;
  data.crafted = { ...(data.crafted || {}) };
  data.crafted[DEBUG_STARTER_ID] = true;
  data.weapon = DEBUG_STARTER_ID;
  markDebugGranted(data, { weapon: DEBUG_STARTER_ID });
  game.applyGear?.(false);
  game.selectSlot?.(0, true);
  return { id: DEBUG_STARTER_ID, name: 'Hunter Blade' };
}

export function setDebugAutoAttack(game, on) {
  if (!game?.debug || debugOnlineBlocked(game)) return false;
  game.debug.autoAttack = !!on;
  if (!on && game.debug) game.debug.autoLock = null;
  return game.debug.autoAttack;
}

function autoAttackStep(game, dt, now) {
  let step = Math.min(DEBUG_AUTO_DT_CLAMP, Math.max(0, Number(dt) || 0));
  const t = Number(now);
  if (Number.isFinite(t)) {
    const prev = Number(game.debug.autoAtkNow);
    game.debug.autoAtkNow = t;
    if (Number.isFinite(prev)) {
      const elapsed = (t - prev) / 1000;
      if (elapsed > step && elapsed >= 0) step = Math.min(DEBUG_AUTO_DT_CLAMP, elapsed);
    }
  }
  return step;
}

/** Nearest living hostile in reach. Holds the current lock so crates and pickups cannot steal it. */
export function acquireAutoAttackTarget(game) {
  if (!game?.debug?.autoAttack || debugOnlineBlocked(game)) return null;
  const P = game.player;
  if (!P || P.dead) return null;
  const from = P.pos || P;
  const it = game.carried?.(game.items?.[game.sel]) || game.items?.[game.sel] || {};
  const reach = (Number(it.reach) || 2.6) + 2.4;
  const hold = reach + 4;
  const locked = game.debug.autoLock;
  if (locked && !locked.dead) {
    const d = Math.hypot((Number(locked.x) || 0) - from.x, (Number(locked.z) || 0) - from.z);
    if (d <= hold) return locked;
  }
  let best = null;
  let bd = reach;
  for (const row of game.monsters || []) {
    if (!row || row.dead) continue;
    if (!row.debugTank && !monsterIsHostile(row.type)) continue;
    const d = Math.hypot(row.x - from.x, row.z - from.z);
    if (d < bd) {
      bd = d;
      best = row;
    }
  }
  game.debug.autoLock = best || null;
  return game.debug.autoLock;
}

export function tickDebugAutoAttack(game, dt = 0, now = undefined) {
  if (!game?.debug?.autoAttack || debugOnlineBlocked(game)) return false;
  if (game.uiBlocking || !game.started) return false;
  const P = game.player;
  if (!P || P.dead) return false;
  const step = autoAttackStep(game, dt, now);
  if (step > 0) {
    game.debug.autoAtkCd = Math.max(0, Number(game.debug.autoAtkCd) || 0) - step;
  }
  const busy = P.state === 'attack' || P.state === 'roll' || P.state === 'stagger' || P.state === 'use';
  if (busy) return false;
  if (step > 0 && game.debug.autoAtkCd > 0) return false;
  const m = acquireAutoAttackTarget(game);
  if (!m || m.dead) return false;
  const from = P.pos || P;
  const d = Math.hypot(m.x - from.x, m.z - from.z) || 1;
  P.yaw = Math.atan2((m.x - from.x) / d, (m.z - from.z) / d);
  const stam = P.stamina;
  game.debug.facingLock = true;
  try {
    game.doAttack?.();
  } finally {
    game.debug.facingLock = false;
  }
  if (P.stamina != null && stam != null) P.stamina = stam;
  if (step > 0) game.debug.autoAtkCd = DEBUG_AUTO_CADENCE;
  return true;
}

export function debugTankHp(base) {
  const n = Math.round(Math.max(1, Number(base) || 18) * DEBUG_TANK_HP_MUL);
  return Math.min(n, DEBUG_TANK_HP_CAP);
}

/** Steady auto-attack until the tank is dead (~20s at low level). */
export function debugTankKillBudget(hp, { dmg = DEBUG_STARTER_DMG, swingSec = DEBUG_AUTO_CADENCE } = {}) {
  const swings = Math.ceil(Math.max(1, Number(hp) || 1) / Math.max(1, dmg));
  return { swings, sec: swings * swingSec };
}

export function debugTankHpLabel(mon) {
  if (!mon) return '';
  const hp = Math.max(0, Math.round(Number(mon.hp) || 0));
  const max = Math.max(1, Math.round(Number(mon.maxHp) || 1));
  return `${hp}/${max}`;
}

/** Coin plus a visible session-only loot bag. Never written into hunter saves. */
export function grantDebugTankLoot(game, mon) {
  if (!mon?.debugTank || !game) return false;
  const x = Number(mon.x) || 0;
  const z = Number(mon.z) || 0;
  const px = Number(game.player?.pos?.x ?? game.player?.x ?? x);
  const pz = Number(game.player?.pos?.z ?? game.player?.z ?? z);
  let ox = x - px;
  let oz = z - pz;
  const len = Math.hypot(ox, oz);
  if (len < 0.2) {
    ox = 1.6;
    oz = 0.4;
  } else {
    ox = (ox / len) * 1.7;
    oz = (oz / len) * 1.7;
  }
  const bx = x + ox;
  const bz = z + oz;
  const ground = game.world?.heightAt?.(bx, bz);
  const by = (Number.isFinite(ground) ? ground : (Number(mon.y) || 0)) + 0.62;
  game.dropCoin?.(x, (Number(mon.y) || 0) + 0.6, z, 4);
  game.dropLootBag?.(bx, by, bz, {
    session: true,
    gold: 6,
    label: 'Loot bag',
    pickupAfter: DEBUG_LOOT_SIT,
    magnetAfter: DEBUG_LOOT_SIT,
    item: DEBUG_LOOT_ID,
  });
  return true;
}

/** World 1 replies with this code if a debug frame ever reaches the socket. */
export const DEBUG_ONLINE_CODE = 'debug';

export function debugOnlineBlocked(game, search) {
  if (game?.mmo || game?.worldView) return true;
  const src = search ?? (typeof location !== 'undefined' ? location.search : '');
  return parseDebugFlags(src).blocked;
}

export function debugOnlineReject() {
  return { ok: false, code: DEBUG_ONLINE_CODE, message: 'Debug tools are offline only.' };
}

export function applyDebugTank(mon) {
  if (!mon) return mon;
  const base = Math.max(1, Number(mon.maxHp || mon.hp || 18));
  const hp = debugTankHp(base);
  mon.maxHp = hp;
  mon.hp = hp;
  mon.debugTank = true;
  mon.debugSpawn = true;
  mon.puppet = false;
  const prev = mon.def || {};
  mon.def = {
    ...prev,
    aggro: Math.max(Number(prev.aggro) || 0, DEBUG_TANK_AGGRO),
    dmg: Math.max(1, Math.min(Number(prev.dmg) || DEBUG_TANK_DMG, DEBUG_TANK_DMG)),
    gold: prev.gold || [3, 6],
  };
  mon.state = 'chase';
  mon.cd = 0.2;
  mon.tankCd = 0.25;
  mon.hitCd = 0;
  const label = String(mon.name || 'Monster').replace(/ \(tank\)$/i, '');
  mon.name = `${label} (tank)`;
  return mon;
}

/** Dedicated melee loop so tank spawns hit even if type-specific AI never connects. */
export function tickDebugTank(game, dt = 1 / 60) {
  if (!game?.debug || debugOnlineBlocked(game)) return 0;
  const P = game.player;
  if (!P || P.dead) return 0;
  let hits = 0;
  for (const m of game.monsters || []) {
    if (!m?.debugTank || m.dead) continue;
    if (m.state === 'idle' || m.state === 'wander' || !m.state) m.state = 'chase';
    const px = P.pos?.x ?? P.x;
    const pz = P.pos?.z ?? P.z;
    const dist = Math.hypot((px ?? 0) - m.x, (pz ?? 0) - m.z);
    const aggro = Number(m.def?.aggro) || DEBUG_TANK_AGGRO;
    if (dist > aggro) continue;
    m.tankCd = (Number(m.tankCd) || 0) - dt;
    if (dist > DEBUG_TANK_REACH) continue;
    if (m.tankCd > 0) continue;
    m.tankCd = DEBUG_TANK_CADENCE;
    const dmg = Math.max(1, Number(m.def?.dmg) || DEBUG_TANK_DMG);
    if (typeof P.hurt === 'function') P.hurt(dmg, m.x, m.z, game.debug?.autoAttack ? 0 : 4);
    else if (P.hp != null) P.hp = Math.max(0, Number(P.hp) - dmg);
    hits += 1;
  }
  return hits;
}

export function spawnDebugMonster(game, search, opts = {}) {
  if (debugOnlineBlocked(game, search)) return debugOnlineReject();
  if (!game?.debug || !game.spawner?.spawn || !game.player?.pos) return null;
  ensureDebugStarterWeapon(game);
  const type = pickDebugMonsterType(game) || 'slime';
  const hostile = monsterIsHostile(type) ? type : 'slime';
  const spot = debugSpawnSpot(game);
  const mon = game.spawner.spawn(hostile, spot.x, spot.z, true);
  if (opts.tank) applyDebugTank(mon);
  if (mon) mon.debugSpawn = true;
  if (game.cam) game.cam.pitch = Math.max(Number(game.cam.pitch) || 0, 0.92);
  game.hud?.toast?.(`DEBUG · ${mon?.name || hostile}`, 1800);
  return mon;
}

function bindDebugSpawn(game) {
  if (game._debugSpawnBound) return;
  game._debugSpawnBound = true;
  game.debugSpawn = (opts) => spawnDebugMonster(game, undefined, opts);
  game.debugSpawnTank = () => spawnDebugMonster(game, undefined, { tank: true });
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'F9' || e.repeat) return;
    if (!game.debug || debugOnlineBlocked(game)) return;
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    e.preventDefault();
    spawnDebugMonster(game, undefined, { tank: !!e.shiftKey });
  });
}

export function teleportDebug(game, raw) {
  if (debugOnlineBlocked(game)) return null;
  const spot = resolveSpot(raw, game?.world);
  if (!spot || !game?.player?.pos) {
    if (!spot && String(raw || '').trim() && game?.hud?.toast) {
      game.hud.toast(`DEBUG · unknown tp "${raw}"`, 2800);
    }
    return null;
  }
  if (game.world && game.world.realm && game.world.realm !== 'over') {
    game.world.realm = 'over';
    if (game.world.group) game.world.group.visible = true;
    if (game.world.cave?.group) game.world.cave.group.visible = false;
    if (game.world.rift?.group) game.world.rift.group.visible = false;
    if (game.sky) game.sky.indoors = false;
  }
  const y = game.world?.heightAt?.(spot.x, spot.z) ?? 3.2;
  game.player.pos.set(spot.x, y, spot.z);
  if (game.cam) game.cam.lookAhead = 0;
  if (spot.id === 'gilantre' && game.cam) {
    game.player.yaw = 0;
    game.cam.targetYaw = 0;
    game.cam.yaw = 0;
    game.cam.pitch = 0.72;
    game.cam.targetDist = 14;
    game.cam.dist = 14;
  }
  if (spot.id === 'oasis') {
    const yaw = Math.atan2(OASIS.x - spot.x, OASIS.z - spot.z);
    game.player.yaw = yaw;
    if (game.cam) {
      game.cam.targetYaw = yaw + Math.PI;
      game.cam.yaw = yaw + Math.PI;
      game.cam.pitch = OASIS_CAM.pitch;
      game.cam.targetDist = OASIS_CAM.dist;
      game.cam.dist = OASIS_CAM.dist;
      game.cam.lookAhead = OASIS_CAM.lookAhead;
    }
  }
  if (spot.id === 'lagoon') {
    const yaw = Math.atan2(LAGOON_POOL.x - spot.x, LAGOON_POOL.z - spot.z);
    game.player.yaw = yaw;
    if (typeof game.forestAmt === 'number') game.forestAmt = 0;
    if (game.cam) {
      game.cam.targetYaw = yaw + Math.PI;
      game.cam.yaw = yaw + Math.PI;
      game.cam.pitch = LAGOON_CAM.pitch;
      game.cam.targetDist = LAGOON_CAM.dist;
      game.cam.dist = LAGOON_CAM.dist;
      game.cam.lookAhead = LAGOON_CAM.lookAhead;
    }
  }
  if (spot.id === 'pirateshore') {
    const yaw = Math.atan2(PIRATE_SHIP.x - spot.x, PIRATE_SHIP.z - spot.z);
    game.player.yaw = yaw;
    if (typeof game.forestAmt === 'number') game.forestAmt = 0;
    if (game.cam) {
      game.cam.targetYaw = yaw + Math.PI;
      game.cam.yaw = yaw + Math.PI;
      game.cam.pitch = PIRATE_CAM.pitch;
      game.cam.targetDist = PIRATE_CAM.dist;
      game.cam.dist = PIRATE_CAM.dist;
      game.cam.lookAhead = PIRATE_CAM.lookAhead;
    }
  }
  game.player.syncObj?.();
  game.snapCamera?.();
  const far = game.viewDistance?.() || game.world?.streamRadius || 140;
  if (game.world?.streamAround) game.world.streamAround(spot.x, spot.z, far, 64);
  else game.world?.revealAround?.(spot.x, spot.z, 64);
  game.hud?.toast?.(`DEBUG · ${spot.id}`, 2200);
  return spot;
}

function applySession(game, flags) {
  if (flags.unlock) {
    grantDebugUnlock(game.progress, game.journal);
    game.rebindFromProgress?.();
  }
  if (flags.tp) teleportDebug(game, flags.tp);
  ensureDebugStarterWeapon(game);
}

/**
 * Mount debug tools. No-ops unless ?debug=1.
 * Freezes hunter/roster writes for the rest of the session.
 */
export function attachDebug(game, search, env) {
  const src = search ?? (typeof location !== 'undefined' ? location.search : '');
  const flags = parseDebugFlags(src, env);
  if (game?.mmo || game?.worldView) {
    if (flags.enabled || flags.blocked) {
      console.warn('[Monster Gate] Debug flags (?debug=1, &tp=, &unlock=1, spawn, F9) are ignored while ?mmo=1 or world-view is present, so the world-view session is not teleported, unlocked, spawned, or badged. World 1 rejects debug messages with error code debug.');
    }
    return null;
  }
  if (flags.blocked) {
    console.warn('[Monster Gate] Debug flags (?debug=1, &tp=, &unlock=1, spawn, F9) are ignored while ?mmo=1 is present, so the world-view session is not teleported, unlocked, spawned, or badged. World 1 rejects debug messages with error code debug.');
    return null;
  }
  if (!flags.enabled) return null;
  freezeSaves(true);
  if (game.progress) game.progress.sessionOnly = true;
  game.debug = flags;
  game.teleportDebug = (raw) => teleportDebug(game, raw);
  showBadge();
  const start = game.start?.bind(game);
  if (start && !game._debugStartWrapped) {
    game._debugStartWrapped = true;
    game.start = (...args) => {
      start(...args);
      if (game.started) applySession(game, flags);
    };
  }
  if (game.started) applySession(game, flags);
  if (typeof window !== 'undefined') bindDebugSpawn(game);
  return flags;
}
