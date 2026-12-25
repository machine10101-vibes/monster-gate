import { hash3 } from '../engine/voxel.js';
import { W, WATER_Y, ZONE } from './terrain.js';
import { PENINSULA_SPECS } from './elven.js';

/**
 * Plant the woodcutting trees that have no grove of their own, each where it belongs:
 * willows on temperate riverbanks, mangroves at the tropical waterline, acacias and baobabs on the
 * dry plains, frostwillows in the frozen wastes, emberwood and voidshade among the volcanoes,
 * stormcrowns on the high peaks, ironbark beside the mines, soulroot in the dark forest, sporecaps
 * and bloodthorns in the corrupted jungle, crystalhearts where the frost glimmers, and one
 * Worldheart Sapling by the elven village. Runs after the biome dressing, so it only takes free ground.
 */

// [type, tile kinds, count per tile, rule, scale range, spacing radius]
const PLAN = [
  ['willow', ['canopy', 'lagoon', 'tigerwood', 'southford', 'silverrunWest', 'silverrunRiver', 'brookside', 'mossmere', 'oakhollow', 'longacre'], 7, 'water', [0.85, 1.15], 1.7],
  ['mangrove', ['shellbeach', 'pirateshore', 'tigerwood', 'mistneck'], 7, 'water', [0.8, 1.05], 2],
  ['palm', ['greenbowl', 'sunspill'], 5, 'water', [0.85, 1.1], 1.4],
  ['acacia', ['sunspill', 'glassroad', 'deepwell', 'greenbowl', 'hayfield'], 9, 'dry', [0.85, 1.15], 2.6],
  ['baobab', ['sunspill', 'glassroad', 'deepwell', 'greenbowl'], 3, 'dry', [0.9, 1.15], 2.4],
  ['frostwillow', ['snowfall', 'icewind', 'glacierbay', 'frostshore', 'coldridge', 'rimewood'], 6, 'any', [0.85, 1.1], 1.7],
  ['crystalheart', ['glimmerfrost', 'icewind'], 4, 'any', [0.9, 1.1], 1.8],
  ['stormcrown', ['silverrunPeak', 'rimefang', 'coldridge'], 5, 'high', [0.9, 1.2], 1.6],
  ['emberwood', ['cinderfall', 'dawnspire', 'ashroad', 'hellspire', 'warfield'], 6, 'any', [0.85, 1.1], 1.7],
  ['voidshade', ['hellspire', 'warfield'], 4, 'any', [0.9, 1.15], 1.8],
  ['soulroot', ['darkbough'], 8, 'any', [0.9, 1.15], 2.2],
  ['bloodthorn', ['fernreach', 'vinecrest'], 3, 'any', [0.85, 1.05], 1.7],
  ['sporecap', ['mistvale', 'sunfeather'], 6, 'any', [0.85, 1.15], 1.9],
];

const BLOCKED = new Set([ZONE.TOWN, ZONE.FARM, ZONE.GATE, ZONE.WATER, ZONE.LAKE, ZONE.MINE]);

function landKind(land) {
  return land.kind || (land.role === 'oak' ? 'oakhollow' : land.role === 'south' ? 'southford' : null);
}

function nearWater(D, lx, lz, r0, r1) {
  for (let r = r0; r <= r1; r++)
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const x = Math.round(lx + Math.cos(a) * r);
      const z = Math.round(lz + Math.sin(a) * r);
      if (x < 0 || z < 0 || x >= W || z >= W) continue;
      if (D.H[z * W + x] < WATER_Y) return true;
    }
  return false;
}

function nearMine(D, lx, lz, r) {
  for (let dz = -r; dz <= r; dz += 2)
    for (let dx = -r; dx <= r; dx += 2) {
      const x = lx + dx;
      const z = lz + dz;
      if (x < 0 || z < 0 || x >= W || z >= W) continue;
      if (D.zone[z * W + x] === ZONE.MINE) return true;
    }
  return false;
}

function pathNear(D, lx, lz, r) {
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) {
      const x = lx + dx;
      const z = lz + dz;
      if (x < 0 || z < 0 || x >= W || z >= W) continue;
      if (D.pathMask?.[z * W + x]) return true;
    }
  return false;
}

/** Models for a woodcutting type: the new builders, or the existing biome registries. */
function modelsFor(world, type) {
  const m = world.models;
  if (type === 'palm') return m.jungle?.palmsShort || m.jungle?.palms;
  if (type === 'mangrove') return m.jungle?.mangrove;
  return m.woodland?.[type];
}

function plantOne(world, land, type, list, n, scaleRange, spacing, rule, seed) {
  const D = land.data;
  for (let tries = 0; tries < 60; tries++) {
    const k = n * 61 + tries;
    const s = seed * 13 + 811;
    const lx = 6 + Math.floor(hash3(k, s, 1, 7) * (W - 12));
    const lz = 6 + Math.floor(hash3(k, s, 2, 7) * (W - 12));
    const i = lz * W + lx;
    const h = D.H[i];
    if (!(h > WATER_Y + 0.55) || h > 14) continue;
    if (BLOCKED.has(D.zone[i])) continue;
    if (D.slope && D.slope[i] > 1.3) continue;
    if (pathNear(D, lx, lz, 2)) continue;
    if (rule === 'water' && !nearWater(D, lx, lz, 2, 6)) continue;
    if (rule === 'dry' && nearWater(D, lx, lz, 2, 5)) continue;
    if (rule === 'high' && h < 5.5) continue;
    if (rule === 'mine' && !nearMine(D, lx, lz, 14)) continue;
    const x = land.x0 + lx + 0.5;
    const z = land.z0 + lz + 0.5;
    if (!world.free(x, z, spacing)) continue;
    const scale = scaleRange[0] + hash3(k, s, 3, 7) * (scaleRange[1] - scaleRange[0]);
    if (world.overLedge?.(x, z, 0.5 * scale)) continue;
    // A mangrove grows at the waterline on wide prop roots: on a cliff's lip they hung over the drop.
    if (type === 'mangrove' && (h > 1.8 || !world.rootsHold(x, z, 2.2 * scale))) continue;
    const parts = list[(n + tries) % list.length];
    world.putAt(parts, x, z, hash3(k, s, 4, 7) * Math.PI * 2, scale);
    world.circle(x, z, 0.42 * scale);
    world.occupy(x, z, spacing * 0.8);
    world.treeDots.push({ x, z });
    return true;
  }
  return false;
}

export function plantWoodlands(world) {
  const lands = world.lands || [];
  const planted = {};
  for (const [type, kinds, count, rule, scaleRange, spacing] of PLAN) {
    const list = modelsFor(world, type);
    if (!list?.length) continue;
    for (const land of lands) {
      const kind = landKind(land);
      if (!kind || !kinds.includes(kind) || !land.data?.H) continue;
      let made = 0;
      for (let n = 0; n < count * 3 && made < count; n++) if (plantOne(world, land, type, list, n, scaleRange, spacing, rule, type.length * 31 + type.charCodeAt(0) + (land.x0 >> 4) + (land.z0 >> 3))) made++;
      planted[type] = (planted[type] || 0) + made;
    }
  }
  // Ironbark grows on mineral-rich ground: beside every mine.
  const iron = modelsFor(world, 'ironbark');
  for (const land of lands) {
    const D = land.data;
    if (!D?.zone || !iron?.length) continue;
    let mine = false;
    for (let i = 0; i < D.zone.length && !mine; i += 3) mine = D.zone[i] === ZONE.MINE;
    if (!mine) continue;
    let made = 0;
    for (let n = 0; n < 12 && made < 4; n++) if (plantOne(world, land, 'ironbark', iron, n, [0.9, 1.1], 1.8, 'mine', 977 + (land.x0 >> 4) + (land.z0 >> 3))) made++;
    planted.ironbark = (planted.ironbark || 0) + made;
  }
  planted.worldheart = plantWorldheart(world) ? 1 : 0;
  world.woodlandCounts = planted;
  return planted;
}

/** The Worldheart Sapling stands just outside Silverleaf, the elven village, on the seaward side. */
function plantWorldheart(world) {
  const land = (world.lands || []).find((l) => l.kind === 'silverleaf');
  const v = PENINSULA_SPECS.silverleaf?.village;
  const parts = world.models.worldheart;
  if (!land || !v || !parts) return false;
  const D = land.data;
  // The elves' own giant trees crowd the village edge: take the free ground nearest to it.
  let best = null;
  for (let lz = 12; lz < W - 12; lz += 2)
    for (let lx = 12; lx < W - 12; lx += 2) {
      const d = Math.hypot(lx - v.cx, lz - v.cz);
      if (d < v.r + 4 || (best && d >= best.d)) continue;
      const i = lz * W + lx;
      if (D.H[i] < 1.2 || BLOCKED.has(D.zone[i]) || (D.slope && D.slope[i] > 1.3) || pathNear(D, lx, lz, 3)) continue;
      const x = land.x0 + lx + 0.5;
      const z = land.z0 + lz + 0.5;
      if (!world.free(x, z, 3)) continue;
      best = { x, z, d, a: Math.atan2(lz - v.cz, lx - v.cx) };
    }
  if (best) {
    const { x, z } = best;
    world.putAt(parts, x, z, best.a, 1);
    world.circle(x, z, 1.5);
    world.occupy(x, z, 4);
    world.treeDots.push({ x, z });
    world.worldheartSpot = { x, z };
    return true;
  }
  return false;
}
