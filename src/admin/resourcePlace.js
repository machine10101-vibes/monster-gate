/**
 * Placing gathering points from the guild master's map: what can be added, and where a fishing spot's water and bank
 * are. Rocks and trees need only a spot on the ground; a fishing spot needs the water's surface and a dry bank a
 * hunter can stand on to fish it, found here from the world (Noreldin, Falenstine) or from the ground of Casindora or Gidra.
 */
import { SHEEP } from '../data/weaving.js';
import { ROCKS, TREES } from '../data/gathering.js';
import { CAS_WATER_FISH } from '../data/casindoraFishing.js';
import { CAS_COLS, CAS_ORIGIN, CAS_ROWS, CAS_TILE } from '../data/casindora.js';
import { GID_COLS, GID_ORIGIN, GID_ROWS, GID_TILE } from '../data/gidra.js';
import { WATER_Y, ZONE } from '../world/terrain.js';

export const RESOURCE_KIND_NAMES = { ore: 'Ore rock', tree: 'Tree', fish: 'Fishing spot', sheep: 'Sheep' };

const title = (id) => id.charAt(0).toUpperCase() + id.slice(1).replace(/_/g, ' ');

/** Every ore that can be mined, by Mining level. */
export function oreChoices() {
  // Silver and gold deposits only grow from a mined rock above copper, so they are not offered here.
  return Object.entries(ROCKS).filter(([, r]) => r.ore && !r.precious).sort((a, b) => (a[1].level || 0) - (b[1].level || 0)).map(([id, r]) => ({ id, name: `${r.name || title(id)} (Mining ${r.level || 1})` }));
}

/** Every tree that can be cut, by Woodcutting level. */
export function treeChoices() {
  return Object.entries(TREES).filter(([, t]) => t.log).sort((a, b) => (a[1].level || 0) - (b[1].level || 0)).map(([id, t]) => ({ id, name: `${t.name || title(id)} (Woodcutting ${t.level || 1})` }));
}

/** Every breed of sheep that can be shorn, by Weaving level. */
export function sheepChoices() {
  return Object.values(SHEEP).sort((a, b) => a.level - b.level).map((s) => ({ id: s.id, name: `${s.name} (Weaving ${s.level})` }));
}

/** What a fishing spot can hold, by the water it is in and the tool: the same pairs Casindora's spots use. */
export const FISH_PRESETS = Object.entries(CAS_WATER_FISH).flatMap(([water, tools]) => Object.entries(tools).map(([tool, catches]) => ({
  key: `${water}-${tool}`, water, tool, catches: [...catches],
  name: `${title(water)} · ${tool === 'net' ? 'net' : 'pole'} · ${catches.map(title).join(', ')}`,
})));

export function fishPreset(key) {
  return FISH_PRESETS.find((p) => p.key === key) || null;
}

const inGrid = (x, z, o, cols, rows, tile) => x >= o.x && z >= o.z && x < o.x + cols * tile && z < o.z + rows * tile;
const inCasindora = (x, z) => inGrid(x, z, CAS_ORIGIN, CAS_COLS, CAS_ROWS, CAS_TILE);
const inGidra = (x, z) => inGrid(x, z, GID_ORIGIN, GID_COLS, GID_ROWS, GID_TILE);

let casTerrain = null;
let gidTerrain = null;
/** The ground functions of Casindora and Gidra, loaded the first time a spot is looked up there. Returns Casindora's. */
export async function loadCasWater() {
  [casTerrain, gidTerrain] = await Promise.all([casTerrain || import('../world/casindoraTerrain.js'), gidTerrain || import('../world/gidraTerrain.js')]);
  return casTerrain;
}

/** The land at a point read from its makers, for ground that is not built: { land, within, water(x, z), height(x, z) }, or null. */
function madeGround(x, z, cas) {
  if (cas && inCasindora(x, z)) return { land: 'casindora', within: inCasindora, water: (px, pz) => cas.casWaterAt(px - CAS_ORIGIN.x, pz - CAS_ORIGIN.z), height: (px, pz) => cas.casHeightAt(px - CAS_ORIGIN.x, pz - CAS_ORIGIN.z) };
  if (gidTerrain && inGidra(x, z)) return { land: 'gidra', within: inGidra, water: (px, pz) => gidTerrain.gidWaterAt(px - GID_ORIGIN.x, pz - GID_ORIGIN.z), height: (px, pz) => gidTerrain.gidHeightAt(px - GID_ORIGIN.x, pz - GID_ORIGIN.z) };
  return null;
}

/** The world's dens, halls and arenas: each has its own floor (src/world/world.js heightAt). */
const AREA_KEYS = ['colosseum', 'rift', 'cave', 'volcano', 'iceDen', 'budgeNest', 'varkarnDen', 'morrowDen', 'bellwardenDen', 'velthraDen',
  'skyrendDen', 'quagmawDen', 'grimthreshDen', 'sobekarDen', 'pirateCove', 'sunlessCourt', 'tideDen', 'fishingCharter', 'falenstineKeep'];

/** The highest ground a monster post stands on in solo play (src/entities/monsters.js STAND_MAX_H). */
export const GROUND_HIGH = 8.5;

/**
 * The ground under a point, for placing a spawn point exactly: { land, y, water, walkable, town, note }.
 * `land` is 'noreldin', 'casindora', 'gidra', 'area' (a den, hall or arena: `area` is its name) or '' (off the land: the sea, or ground this page has not loaded).
 * `y` is the ground's height (the water's surface on water), rounded to 0.1, or NaN off the land. A monster
 * post needs it: World 1 only moves a monster that stays within 3 of its post's height.
 * `world` is the built world (src/admin/gameMap.js); `cas` is loadCasWater()'s module, for Casindora.
 */
export function groundAt(world, x, z, cas = casTerrain) {
  const r1 = (v) => Math.round(v * 10) / 10;
  // A den, hall or arena has its own floor, read before the open land (as World 1's monsters stand on it).
  const area = world && [...AREA_KEYS.map((key) => world[key]), ...(world.casDens || []), ...(world.throneDens || [])].find((a) => a?.contains?.(x, z));
  if (area) {
    const walkable = world.playable ? !!world.playable(x, z) : true;
    const y = world.heightAt(x, z);
    return { land: 'area', area: area.name || area.def?.name || '', y: r1(y), water: false, walkable, town: false, note: groundNote({ water: false, walkable, town: false, y: 0 }) };
  }
  if (world?.landAt?.(x, z)) {
    const water = !!world.isWater?.(x, z);
    const walkable = world.playable ? !!world.playable(x, z) : true;
    const zone = world.zoneAt?.(x, z);
    const town = zone === ZONE.TOWN;
    const y = water ? WATER_Y : world.heightAt(x, z);
    return { land: inCasindora(x, z) ? 'casindora' : inGidra(x, z) ? 'gidra' : 'noreldin', y: r1(y), water, walkable: walkable && !water, town, note: groundNote({ water, walkable, town, y }) };
  }
  const made = madeGround(x, z, cas);
  if (made) {
    const w = made.water(x, z);
    const ice = w?.kind === 'ice';
    const water = !!w && !ice;
    const y = w ? w.y : made.height(x, z);
    return { land: made.land, y: r1(y), water, walkable: !water, town: false, note: groundNote({ water, walkable: true, town: false, y, ice }) };
  }
  return { land: '', y: NaN, water: false, walkable: false, town: false, note: 'Off the land: the sea, or ground this map has not loaded.' };
}

function groundNote({ water, walkable, town, y, ice }) {
  if (water) return 'Water: monsters here stand on nothing. Pick dry ground.';
  if (!walkable) return 'Not walkable ground (a wall, cliff or building): hunters cannot reach it.';
  if (town) return 'Inside a town: monsters spawned here walk among the villagers.';
  if (ice) return 'Frozen water: walkable.';
  if (y > GROUND_HIGH) return 'High ground: solo hunts do not place monsters this high, but World 1 will.';
  return '';
}

/**
 * The water at a point and a dry bank beside it: { y, standX, standZ, standY, water } or null when the point is not
 * on open water, or no bank is within reach. `water` is 'lake', 'river', 'sea', 'ice' or 'water' (Noreldin, where
 * the map does not say which). `world` is the built world; `cas` is loadCasWater()'s module, for Casindora.
 */
export function fishSiteAt(world, x, z, cas = casTerrain) {
  let probe;
  if (world?.landAt?.(x, z)) {
    probe = (px, pz) => {
      if (!world.landAt(px, pz)) return { dry: false };
      if (world.isWater(px, pz)) return { wet: true, y: WATER_Y, kind: 'water' };
      return { dry: world.playable ? world.playable(px, pz) : true, h: world.heightAt(px, pz) };
    };
  } else {
    const made = madeGround(x, z, cas);
    if (!made) return null;
    probe = (px, pz) => {
      if (!made.within(px, pz)) return { dry: false };
      const w = made.water(px, pz);
      if (w && w.kind !== 'ice') return { wet: true, y: w.y, kind: w.kind };
      // Frozen water is fished through a hole and stood on.
      if (w?.kind === 'ice') return { wet: true, ice: true, dry: true, y: w.y, kind: 'ice', h: w.y };
      return { dry: true, h: made.height(px, pz) };
    };
  }
  const at = probe(x, z);
  if (!at.wet) return null;
  for (let r = 1.5; r <= 5.5; r += 0.5) {
    let best = null;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const sx = x + Math.cos(a) * r;
      const sz = z + Math.sin(a) * r;
      const s = probe(sx, sz);
      if (!s.dry || (s.wet && !(at.ice && s.ice))) continue;
      // Low banks first: a hunter fishes from beside the water, not from a cliff over it.
      const rise = Math.abs((s.h ?? at.y) - at.y);
      if (rise > 2.5) continue;
      if (!best || rise < best.rise) best = { x: sx, z: sz, h: s.h ?? at.y, rise };
    }
    if (best) {
      const r1 = (v) => Math.round(v * 10) / 10;
      return { y: r1(at.y), standX: r1(best.x), standZ: r1(best.z), standY: r1(Math.max(best.h, at.y) + 0.02), water: at.kind };
    }
  }
  return null;
}

/** The fish preset that fits a water kind, for a new spot's first choice. */
export function presetForWater(water) {
  const want = water === 'water' ? 'lake' : water;
  return FISH_PRESETS.find((p) => p.water === want) || FISH_PRESETS[0];
}
