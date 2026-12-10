/**
 * Placing gathering points from the guild master's map: what can be added, and where a fishing spot's water and bank
 * are. Rocks and trees need only a spot on the ground; a fishing spot needs the water's surface and a dry bank a
 * hunter can stand on to fish it, found here from the world (Noreldin, Falenstine) or from Casindora's ground.
 */
import { ROCKS, TREES } from '../data/gathering.js';
import { CAS_WATER_FISH } from '../data/casindoraFishing.js';
import { CAS_COLS, CAS_ORIGIN, CAS_ROWS, CAS_TILE } from '../data/casindora.js';
import { WATER_Y } from '../world/terrain.js';

export const RESOURCE_KIND_NAMES = { ore: 'Ore rock', tree: 'Tree', fish: 'Fishing spot' };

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

/** What a fishing spot can hold, by the water it is in and the tool: the same pairs Casindora's spots use. */
export const FISH_PRESETS = Object.entries(CAS_WATER_FISH).flatMap(([water, tools]) => Object.entries(tools).map(([tool, catches]) => ({
  key: `${water}-${tool}`, water, tool, catches: [...catches],
  name: `${title(water)} · ${tool === 'net' ? 'net' : 'pole'} · ${catches.map(title).join(', ')}`,
})));

export function fishPreset(key) {
  return FISH_PRESETS.find((p) => p.key === key) || null;
}

const inCasindora = (x, z) => x >= CAS_ORIGIN.x && z >= CAS_ORIGIN.z && x < CAS_ORIGIN.x + CAS_COLS * CAS_TILE && z < CAS_ORIGIN.z + CAS_ROWS * CAS_TILE;

let casTerrain = null;
/** Casindora's ground functions, loaded the first time a spot is looked up there. */
export async function loadCasWater() {
  casTerrain ||= await import('../world/casindoraTerrain.js');
  return casTerrain;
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
  } else if (cas && inCasindora(x, z)) {
    probe = (px, pz) => {
      if (!inCasindora(px, pz)) return { dry: false };
      const lx = px - CAS_ORIGIN.x;
      const lz = pz - CAS_ORIGIN.z;
      const w = cas.casWaterAt(lx, lz);
      if (w && w.kind !== 'ice') return { wet: true, y: w.y, kind: w.kind };
      // Frozen water is fished through a hole and stood on.
      if (w?.kind === 'ice') return { wet: true, ice: true, dry: true, y: w.y, kind: 'ice', h: w.y };
      return { dry: true, h: cas.casHeightAt(lx, lz) };
    };
  } else return null;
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
