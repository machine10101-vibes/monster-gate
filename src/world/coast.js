import { fbm, lerp, smoothstep, clamp } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { W, ZONE, WATER_Y } from './terrain.js';
import { OCEAN_FLOOR } from './eastCoast.js';

/**
 * Natural coastlines for every built tile that faces the open ocean.
 *
 * The world grid is square, so a land that simply stops at the last tile reads as a giant square.
 * Here the shore is drawn in world space instead: each cell's distance to the nearest ocean tile
 * is compared with a coastline offset that wanders between a headland a few cells from the tile
 * edge and a bay forty cells in. Beyond the line the ground falls away to the open sea floor at the
 * tile edge; on the line there is a sand beach, or in rocky stretches a low cliff. Corners between
 * ocean tiles are rounded off with a soft minimum, and an ocean tile that only touches a corner cuts
 * a round bay. Everything is a function of world position, so two tiles always agree at a seam.
 *
 * Sides that already have a designed coast (the east coast, the northern forest shore, the jungle
 * beaches, the desert's south beach and the Silverrun mouth) are left alone. Climb routes, plazas
 * and town paving hold their ground, and the coast fades in a few cells away from them.
 */

/** Ocean grid cells within this many tiles of a land are considered. */
const NEAR = 1;
/** Corner rounding of the soft minimum (world cells). */
const ROUND = 22;
/** Coastline offset limits (cells from the ocean tile edge). */
export const COAST_MIN = 4;
export const COAST_MAX = 60;

const SEA_BED = [0.3, 0.46, 0.62];

/** How far the shoreline sits inland from the ocean tiles at world (gx, gz). */
export function coastOffset(gx, gz) {
  // Long sweeps of bay and headland, coves on top of them, and a ragged edge, so no stretch of shore runs straight.
  const big = (fbm(gx * 0.0048 + 11, gz * 0.0048 - 7, 501, 3) - 0.5) * 110;
  const mid = (fbm(gx * 0.019, gz * 0.019, 502, 2) - 0.5) * 62;
  const fine = (fbm(gx * 0.07, gz * 0.07, 505, 2) - 0.5) * 7 + Math.sin(gx * 0.11 + gz * 0.07) * 1.2;
  // The long sweep is squashed softly (not clamped) and the coves ride on top of it, so even a stretch where the
  // sweep sits at its shallowest still wanders instead of running along the tile edge in a straight line.
  const sweep = 9 + 40 / (1 + Math.exp(-big / 16));
  return clamp(sweep + 7 + mid + fine, COAST_MIN, COAST_MAX);
}

/** Distance from a world point to an axis-aligned ocean tile square. */
function rectDist(gx, gz, r) {
  const dx = gx < r.x0 ? r.x0 - gx : gx > r.x1 ? gx - r.x1 : 0;
  const dz = gz < r.z0 ? r.z0 - gz : gz > r.z1 ? gz - r.z1 : 0;
  return Math.hypot(dx, dz);
}

/**
 * Soft distance to the ocean: the true distance to the nearest ocean square, pulled in near convex
 * corners so headlands come out rounded rather than square.
 */
export function oceanDistance(gx, gz, rects) {
  let best = Infinity;
  let sum = 0;
  for (const r of rects) {
    const d = rectDist(gx, gz, r);
    best = Math.min(best, d);
    sum += Math.exp(-d / ROUND);
  }
  if (!rects.length) return Infinity;
  // Soft minimum: equal to the nearest distance far from corners, smaller where two squares meet.
  return Math.max(0, Math.min(best, -ROUND * Math.log(sum)));
}

/** Rocky stretches of coast: low cliffs instead of a beach. */
export function cliffAt(gx, gz) {
  return fbm(gx * 0.014 - 3, gz * 0.014 + 9, 503, 2) > 0.6;
}

/** Beach width at a world point. */
function beachWidth(gx, gz) {
  return 6 + fbm(gx * 0.05, gz * 0.05, 504, 2) * 7;
}

/**
 * The coast's ground height given the original height h. D is the soft ocean distance, c the
 * shoreline offset. Returns { h, part } where part is 'sea', 'beach', 'cliff', 'blend' or null.
 */
export function coastProfile(h, D, c, gx, gz) {
  if (D === Infinity || D > c + 40) return { h, part: null };
  const t = D - c;
  if (t < 0) {
    const k = Math.pow(clamp(D / Math.max(c, 1), 0, 1), 0.65);
    return { h: Math.min(h, lerp(OCEAN_FLOOR, -0.2, k)), part: 'sea' };
  }
  if (cliffAt(gx, gz) && h > 2.4) {
    // A low rock face straight out of the water, then the land as it was.
    if (t < 2.5) return { h: Math.min(h, lerp(0.2, Math.min(h, 3.6), t / 2.5)), part: 'cliff' };
    return { h, part: t < 5 ? 'cliff' : null };
  }
  const bw = beachWidth(gx, gz);
  if (t < bw) return { h: Math.min(h, lerp(0.5, 1.6, Math.pow(t / bw, 1.25))), part: 'beach' };
  const blendTo = bw + 18;
  if (t < blendTo) return { h: Math.min(h, lerp(1.6, h, smoothstep(bw, blendTo, t))), part: 'blend' };
  return { h, part: null };
}

/**
 * The ocean squares a land's coast is measured from: ocean grid cells next to it (sides and
 * corners), except those across one of its designed coasts. A corner square counts only when
 * neither of the land's sides beside it is designed.
 */
export function oceanRectsFor(tx, tz, isOcean, designed = []) {
  const out = [];
  for (let dz = -NEAR; dz <= NEAR; dz++)
    for (let dx = -NEAR; dx <= NEAR; dx++) {
      if (!dx && !dz) continue;
      const ox = tx + dx;
      const oz = tz + dz;
      if (!isOcean(ox, oz)) continue;
      const sides = [];
      if (dz < 0) sides.push('n');
      if (dz > 0) sides.push('s');
      if (dx < 0) sides.push('w');
      if (dx > 0) sides.push('e');
      // A designed coast, and a corner beside one, is left to the land's own shore.
      if (sides.some((s) => designed.includes(s))) continue;
      out.push({ x0: (ox - 4) * W, z0: (oz - 5) * W, x1: (ox - 3) * W, z1: (oz - 4) * W, ox, oz });
    }
  return out;
}

/** The world point a cell is measured at: border cells sit on the seam line so both tiles agree. */
function seamCoord(o, k) {
  if (k === 0) return o;
  if (k === W - 1) return o + W;
  return o + k + 0.5;
}

function paintSea(data, i, h) {
  data.zone[i] = ZONE.WATER;
  data.top[i] = TILE.SAND;
  // Pale sand in the shallows darkening to the open sea bed, as the east coast does.
  const t = smoothstep(-0.2, -1.8, h);
  data.tint[i * 3] = lerp(0.7, SEA_BED[0], t);
  data.tint[i * 3 + 1] = lerp(0.86, SEA_BED[1], t);
  data.tint[i * 3 + 2] = lerp(1, SEA_BED[2], t);
  data.forest[i] = 0;
}

/** Beach ground for the land's biome: sand, snowy shingle, black volcanic sand. */
function paintBeach(data, i, h, style, gx, gz) {
  const n = fbm(gx * 0.17, gz * 0.17 + 4, 1172, 2);
  const wet = h < 0.9;
  data.zone[i] = ZONE.FIELD;
  data.forest[i] = 0;
  const set = (top, r, g, b) => {
    data.top[i] = top;
    data.tint[i * 3] = r;
    data.tint[i * 3 + 1] = g;
    data.tint[i * 3 + 2] = b;
  };
  if (style === 'arctic') {
    if (n > 0.6) set(TILE.SNOW, 0.94, 0.97, 1);
    else set(n < 0.4 ? TILE.GRAVEL : TILE.SAND, 0.84 + n * 0.1, 0.88 + n * 0.08, 0.94);
    return;
  }
  if (style === 'volcanic') {
    set(n < 0.35 ? TILE.CINDER : TILE.ASH, wet ? 0.62 : 0.74, wet ? 0.6 : 0.7, wet ? 0.6 : 0.68);
    return;
  }
  if (n < 0.18 && !wet) set(TILE.GRAVEL, 0.9, 0.9, 0.9);
  else set(TILE.SAND, wet ? 0.9 : 1.0 + n * 0.05, wet ? 0.86 : 0.95, wet ? 0.74 : 0.8);
}

function paintCliff(data, i, style) {
  data.zone[i] = ZONE.MOUNTAIN;
  data.forest[i] = 0;
  data.top[i] = style === 'volcanic' ? TILE.BASALT : style === 'arctic' ? TILE.STONE : TILE.MOSS_STONE;
  data.tint[i * 3] = 0.9;
  data.tint[i * 3 + 1] = 0.91;
  data.tint[i * 3 + 2] = 0.96;
}

/** Cells the coast never moves, and how far it fades back in from them. */
const KEEP_FADE = 12;
const KEEP_TOPS = new Set([TILE.COBBLE, TILE.BRICK, TILE.FLAGSTONE]);

/** Roads hold a wider shoulder of ground, so a road that meets the shore ends on a headland, not a causeway. */
const ROAD_FADE = 26;

function keepDistance(data, roads = false) {
  const out = new Float32Array(W * W).fill(99);
  const q = [];
  const fade = roads ? ROAD_FADE : KEEP_FADE;
  for (let i = 0; i < W * W; i++) {
    const keepIt = roads
      ? data.pathMask && data.pathMask[i] > 0
      : (data.climb && data.climb[i]) || data.zone[i] === ZONE.TOWN || data.zone[i] === ZONE.MINE || KEEP_TOPS.has(data.top[i]);
    if (!keepIt) continue;
    out[i] = 0;
    q.push(i);
  }
  for (let h = 0; h < q.length; h++) {
    const i = q[h];
    const d = out[i] + 1;
    if (d > fade) continue;
    const x = i % W;
    const z = (i / W) | 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= W) continue;
      const j = nz * W + nx;
      if (out[j] <= d) continue;
      out[j] = d;
      q.push(j);
    }
  }
  return out;
}

/**
 * Reshapes one land's coast. land: { x0, z0, data, tx, tz }. rects from oceanRectsFor.
 * style: 'temperate' | 'arctic' | 'volcanic' | 'desert'. Returns the number of cells changed.
 */
export function shapeCoast(land, rects, style = 'temperate', reslope = null) {
  if (!rects.length) return 0;
  const data = land.data;
  const H = data.H;
  const keep = keepDistance(data);
  const roadKeep = keepDistance(data, true);
  const smooth = !!data.smooth;
  // Which cells are this coast's beach, for the detail pass (driftwood, shells, beach rocks).
  data.coastBeach ||= new Uint8Array(W * W);
  // Which cells the coast reshaped (sea, beach or the blend behind it), so seam checks can tell coast from ecotone.
  data.coastMask ||= new Uint8Array(W * W);
  let changed = 0;
  for (let z = 0; z < W; z++) {
    const gz = seamCoord(land.z0, z);
    for (let x = 0; x < W; x++) {
      const gx = seamCoord(land.x0, x);
      const i = z * W + x;
      const before = H[i];
      const D = oceanDistance(gx, gz, rects);
      const { h, part } = coastProfile(before, D, coastOffset(gx, gz), gx, gz);
      if (!part) continue;
      let nh = h;
      // Roads that run out to the sea end at the beach; the walk audit in the tests keeps every needed road whole.
      // Landmarks the coast must not touch (climbs, plazas, town paving) hold the ground, fading out over a few cells.
      if (keep[i] < KEEP_FADE) nh = Math.max(nh, lerp(before, nh, keep[i] / KEEP_FADE));
      // Roads keep their ground and a shoulder either side that eases back into the coast.
      if (roadKeep[i] < ROAD_FADE) nh = Math.max(nh, lerp(before, nh, smoothstep(6, ROAD_FADE, roadKeep[i])));
      if (!smooth) nh = Math.round(nh * 2) / 2;
      nh = Math.max(nh, OCEAN_FLOOR);
      if (nh >= before - 0.01 && part === 'blend') continue;
      H[i] = Math.min(before, nh);
      if (H[i] < before - 0.01) data.coastMask[i] = 1;
      if (H[i] < before - 0.01 || part === 'beach' || part === 'cliff') changed++;
      if (H[i] < WATER_Y) {
        paintSea(data, i, H[i]);
        if (data.pathMask[i] > 0) data.pathMask[i] = 0;
      } else if (data.pathMask[i] > 0) {
        // A road keeps its paint.
      } else if (part === 'beach' || (part === 'blend' && H[i] < 1.6)) {
        paintBeach(data, i, H[i], style, gx, gz);
        if (style !== 'volcanic') data.coastBeach[i] = 1;
      }
      else if (part === 'cliff' && H[i] < before - 0.4) paintCliff(data, i, style);
    }
  }
  if (reslope) reslope(H, data.slope);
  return changed;
}

/** True when a cell of the land's data is coast that shapeCoast painted as beach. */
export function isBeachTop(top) {
  return top === TILE.SAND || top === TILE.GRAVEL || top === TILE.ASH || top === TILE.CINDER;
}
