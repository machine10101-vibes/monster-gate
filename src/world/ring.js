import { carveTideFalls } from './tideFalls.js';
import { fbm, hash2, lerp, clamp, smoothstep } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { W, WATER_Y, ZONE } from './terrain.js';
import { TILES } from './tiles.js';
import { ARCTIC_SPECS, arcticFeature, paintArcticCell, dressArctic } from './arctic.js';
import { JUNGLE_SPECS, jungleFeature, paintJungleCell, dressJungle, finishJungle, raiseSeaRock } from './jungle.js';
import { VOLCANIC_SPECS, volcanicFeature, paintVolcanicCell, dressVolcanic, emberAmount, gradeCinderCone } from './volcanic.js';
import { KEEP_HALF } from './keeps.js';
import { DESERT_SPECS, desertFeature, paintDesertCell, dressDesert, carveDesert, openLongacreSouth, openDunesEast } from './desert.js';
import { buildHouse } from './models.js';
import { NORTH_JUNGLE_SPECS, northFeature, paintNorthCell, dressNorthJungle, northEmber, northChill, sinkDrownedStair } from './northJungle.js';
import { PENINSULA_SPECS, PENINSULA_KINDS, elvenFeature, paintElvenCell, dressElven } from './elven.js';
import { oceanRectsFor, shapeCoast } from './coast.js';
import { EAST_COAST_SPECS, coastFeature, paintCoastCell, coastChill, dressFrozenCoast, dressSeawind, OCEAN_FLOOR } from './eastCoast.js';
import { NORTH_FOREST_SPECS, NORTH_FOREST_KINDS, forestFeature, paintForestCell, forestChill, forestDetailBiome, dressNorthForest } from './northForest.js';
import { GILANTRE_SPECS, openGilantreWest, carveGilantre, dressGilantre } from './gilantre.js';
import { penBounds, penSpots } from '../data/chickens.js';
import { TRAIL_HALF, drift, flowLine, lineDist, pondEdge, rampRoads } from './trailShape.js';

/**
 * The seven tiles around Oakhollow (44, 45, 46, 54, 56, 64, 66).
 * Each shared edge is copied from the neighbor that was built first, so the
 * meshes meet. Passes cut through the mountain ring are the ways in.
 */

const AUTO = 0;
const PATH = 1;
const WATER = 2;
const STONE = 3;
const FARM = 4;
const GRAVEL = 5;

function rowOf(data, z) {
  const a = new Float32Array(W);
  for (let x = 0; x < W; x++) a[x] = data.H[z * W + x];
  return a;
}

function colOf(data, x) {
  const a = new Float32Array(W);
  for (let z = 0; z < W; z++) a[z] = data.H[z * W + x];
  return a;
}

function reslope(H, slope) {
  for (let z = 0; z < W; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const h = H[i];
      let s = 0;
      if (x + 1 < W) s = Math.max(s, Math.abs(H[i + 1] - h));
      if (x > 0) s = Math.max(s, Math.abs(H[i - 1] - h));
      if (z + 1 < W) s = Math.max(s, Math.abs(H[i + W] - h));
      if (z > 0) s = Math.max(s, Math.abs(H[i - W] - h));
      slope[i] = s;
    }
  }
}

function paintChanged(data, before, mark) {
  const { H, zone, top, tint, pathMask, forest, slope } = data;
  for (let i = 0; i < H.length; i++) {
    if (Math.abs(H[i] - before[i]) < 0.01 && !mark[i]) continue;
    const h = H[i];
    const tag = mark[i];
    forest[i] = 0;
    if (tag === 2) {
      zone[i] = ZONE.FIELD;
      top[i] = TILE.GRAVEL;
      pathMask[i] = 1;
      tint[i * 3] = 0.95;
      tint[i * 3 + 1] = 0.9;
      tint[i * 3 + 2] = 0.78;
    } else if (tag === 1) {
      zone[i] = ZONE.FIELD;
      top[i] = TILE.PATH;
      pathMask[i] = 1;
      tint[i * 3] = 1;
      tint[i * 3 + 1] = 0.96;
      tint[i * 3 + 2] = 0.84;
    } else if (h < 0.35) {
      zone[i] = ZONE.WATER;
      top[i] = TILE.SAND;
      pathMask[i] = 0;
      tint[i * 3] = 0.75;
      tint[i * 3 + 1] = 0.88;
      tint[i * 3 + 2] = 1;
    } else if (h >= 8) {
      zone[i] = ZONE.MOUNTAIN;
      top[i] = TILE.STONE;
      pathMask[i] = 0;
      tint[i * 3] = 0.92;
      tint[i * 3 + 1] = 0.93;
      tint[i * 3 + 2] = 0.98;
    } else {
      zone[i] = ZONE.FIELD;
      top[i] = TILE.GRASS;
      pathMask[i] = 0;
      tint[i * 3] = 0.86;
      tint[i * 3 + 1] = 1;
      tint[i * 3 + 2] = 0.74;
    }
  }
  reslope(H, slope);
}

function digBand(H, mark, visit) {
  for (let z = 0; z < W; z++) {
    for (let x = 0; x < W; x++) {
      const hit = visit(x, z, H[z * W + x]);
      if (!hit) continue;
      const i = z * W + x;
      if (hit.h < H[i] - 0.01) {
        H[i] = Math.round(hit.h * 2) / 2;
        if (hit.tag) mark[i] = hit.tag;
      } else if (hit.tag && H[i] < 8.6) {
        mark[i] = hit.tag;
      }
    }
  }
}

/** North, west and east notches in the mountain ring. The south row is left alone. */
export function openRingPasses(data) {
  const H = data.H;
  const before = Float32Array.from(H);
  const mark = new Uint8Array(W * W);
  const south = rowOf(data, W - 1);

  digBand(H, mark, (x, z, h) => {
    if (z > 34) return null;
    const fade = 1 - smoothstep(24, 34, z);
    if (fade <= 0) return null;
    const bank = Math.abs(x - 72);
    if (bank > 38) return null;
    const floor = lerp(4.5, 3, clamp(z / 22, 0, 1));
    const want = bank <= 5 ? floor : floor + (bank - 5) * 0.85;
    // A trail down the floor of the pass to the back of the gate's ring, not the whole floor.
    const trail = Math.abs(x - 72 - drift(z, 1.7, 1.2, 30)) <= TRAIL_HALF && z <= 30;
    return { h: lerp(h, Math.min(h, want), fade), tag: trail ? PATH : 0 };
  });

  digBand(H, mark, (x, z, h) => {
    if (x > 46 || z < 34 || z > 98) return null;
    const bank = Math.abs(z - 64);
    const fade = (1 - smoothstep(16, 30, bank)) * (1 - smoothstep(34, 46, x));
    if (fade <= 0) return null;
    const floor = lerp(4.2, 1.4, clamp(x / 30, 0, 1));
    const want = bank <= 4 ? floor : floor + (bank - 4) * 0.85;
    const trail = Math.abs(z - 64 - drift(x, 0.6, 1.1, 46)) <= TRAIL_HALF;
    return { h: lerp(h, Math.min(h, want), fade), tag: trail ? PATH : 0 };
  });

  // The ford: a shingle bar across the river, rounded like one.
  for (let z = 59; z <= 69; z++) {
    for (let x = 26; x <= 40; x++) {
      if (((x - 33) / 6.6) ** 2 + ((z - 64) / 4.6) ** 2 > 1) continue;
      H[z * W + x] = 1;
      mark[z * W + x] = 2;
    }
  }

  digBand(H, mark, (x, z, h) => {
    if (x < 110 || z < 76 || z > 114) return null;
    const bank = Math.abs(z - 94);
    const fade = 1 - smoothstep(12, 22, bank);
    if (fade <= 0) return null;
    const floor = lerp(4.5, 1.5, clamp((W - 1 - x) / 28, 0, 1));
    const want = bank <= 4 ? floor : floor + (bank - 4) * 0.9;
    const trail = Math.abs(z - 94 - drift(W - 1 - x, 2.9, 1.1, 33)) <= TRAIL_HALF;
    return { h: lerp(h, Math.min(h, want), fade), tag: trail ? PATH : 0 };
  });

  for (let x = 0; x < W; x++) H[(W - 1) * W + x] = south[x];
  paintChanged(data, before, mark);
}

/** A pass through Harefield's north rim, so the road reaches Ashen Road. */
function openHarefieldNorth(data) {
  const H = data.H;
  const before = Float32Array.from(H);
  const mark = new Uint8Array(W * W);
  digBand(H, mark, (x, z, h) => {
    if (z > 34) return null;
    const fade = 1 - smoothstep(24, 34, z);
    if (fade <= 0) return null;
    const bank = Math.abs(x - 72);
    if (bank > 38) return null;
    const floor = lerp(4.5, 3.6, clamp(z / 22, 0, 1));
    const want = bank <= 5 ? floor : floor + (bank - 5) * 0.85;
    return { h: lerp(h, Math.min(h, want), fade), tag: bank <= TRAIL_HALF && z <= 26 ? PATH : 0 };
  });
  paintChanged(data, before, mark);
}

/** A pass through a north rim at column xc, with a path running down to the tile's own road at row toZ. */
function openNorthPass(data, xc, toZ, maxBank = 40) {
  const H = data.H;
  const before = Float32Array.from(H);
  const mark = new Uint8Array(W * W);
  digBand(H, mark, (x, z, h) => {
    if (z > 36) return null;
    const fade = 1 - smoothstep(26, 36, z);
    if (fade <= 0) return null;
    const bank = Math.abs(x - xc);
    if (bank > maxBank) return null;
    const floor = lerp(4.4, 3.6, clamp(z / 24, 0, 1));
    const want = bank <= 5 ? floor : floor + (bank - 5) * 0.8;
    return { h: lerp(h, Math.min(h, want), fade), tag: bank <= TRAIL_HALF && z <= 28 ? PATH : 0 };
  });
  // Grade the path from the pass floor down to the road as an even ramp, easing the banks into it.
  const h0 = H[26 * W + xc];
  const h1 = H[toZ * W + xc];
  for (let z = 27; z <= toZ; z++) {
    const want = lerp(h0, h1, (z - 26) / (toZ - 26));
    for (let x = xc - 6; x <= xc + 6; x++) {
      const i = z * W + x;
      const bank = Math.abs(x - xc);
      const k = bank <= 2 ? 1 : 1 - (bank - 2) / 5;
      H[i] = Math.round(lerp(H[i], want, k) * 2) / 2;
      if (bank <= TRAIL_HALF) mark[i] = PATH;
    }
  }
  paintChanged(data, before, mark);
}

/** A pass through an east rim at row zc, with a path running back to the tile's own road at column fromX. */
function openEastPass(data, zc, fromX) {
  const H = data.H;
  const before = Float32Array.from(H);
  const mark = new Uint8Array(W * W);
  digBand(H, mark, (x, z, h) => {
    const dx = W - 1 - x;
    // Rows 0 and W - 1 are shared with the tiles north and south; never touch them.
    if (dx > 36 || z === 0 || z === W - 1) return null;
    const fade = 1 - smoothstep(26, 36, dx);
    if (fade <= 0) return null;
    const bank = Math.abs(z - zc);
    if (bank > 40) return null;
    const floor = lerp(4.4, 3.6, clamp(dx / 24, 0, 1));
    const want = bank <= 5 ? floor : floor + (bank - 5) * 0.8;
    return { h: lerp(h, Math.min(h, want), fade), tag: bank <= TRAIL_HALF && dx <= 28 ? PATH : 0 };
  });
  const x1 = W - 1 - 26;
  const h0 = H[zc * W + fromX];
  const h1 = H[zc * W + x1];
  for (let x = fromX; x < x1; x++) {
    const want = lerp(h0, h1, (x - fromX) / (x1 - fromX));
    for (let z = zc - 6; z <= zc + 6; z++) {
      const i = z * W + x;
      const bank = Math.abs(z - zc);
      const k = bank <= 2 ? 1 : 1 - (bank - 2) / 5;
      H[i] = Math.round(lerp(H[i], want, k) * 2) / 2;
      if (bank <= TRAIL_HALF) mark[i] = PATH;
    }
  }
  paintChanged(data, before, mark);
}

/** A pass through a west rim, so a road leaves for the jungle block. Band centred on row zc. */
function openWestPass(data, zc) {
  const H = data.H;
  const before = Float32Array.from(H);
  const mark = new Uint8Array(W * W);
  digBand(H, mark, (x, z, h) => {
    if (x > 46) return null;
    const bank = Math.abs(z - zc);
    const fade = (1 - smoothstep(16, 30, bank)) * (1 - smoothstep(34, 46, x));
    if (fade <= 0) return null;
    const floor = lerp(3, 4.2, clamp(x / 30, 0, 1));
    const want = bank <= 4 ? floor : floor + (bank - 4) * 0.85;
    return { h: lerp(h, Math.min(h, want), fade), tag: bank <= TRAIL_HALF && x <= 40 ? PATH : 0 };
  });
  paintChanged(data, before, mark);
}

/** Lanes out of Southford into Longacre and Hayfield. The north row stays on Oakhollow. */
export function openValeSides(data) {
  const H = data.H;
  const before = Float32Array.from(H);
  const mark = new Uint8Array(W * W);
  const north = rowOf(data, 0);

  digBand(H, mark, (x, z, h) => {
    if (z < 16 || x > 22) return null;
    const bank = Math.abs(z - 86);
    const fade = 1 - smoothstep(14, 26, bank);
    if (fade <= 0) return null;
    const inner = H[z * W + 24];
    const floor = lerp(4.2, Math.min(inner, 5.5), clamp(x / 18, 0, 1));
    const want = bank <= 5 ? floor : floor + (bank - 5) * 0.9;
    return { h: lerp(h, Math.min(h, want), fade), tag: bank <= TRAIL_HALF ? PATH : 0 };
  });

  digBand(H, mark, (x, z, h) => {
    if (z < 16 || x < W - 23) return null;
    const bank = Math.abs(z - 92);
    const fade = 1 - smoothstep(14, 26, bank);
    if (fade <= 0) return null;
    const inner = H[z * W + (W - 25)];
    const floor = lerp(4.2, Math.min(inner, 5.5), clamp((W - 1 - x) / 18, 0, 1));
    const want = bank <= 5 ? floor : floor + (bank - 5) * 0.9;
    return { h: lerp(h, Math.min(h, want), fade), tag: bank <= TRAIL_HALF ? PATH : 0 };
  });

  for (let x = 0; x < W; x++) H[x] = north[x];
  paintChanged(data, before, mark);
}

function noiseAt(x, z, seed, amp) {
  const broad = fbm(x * 0.028, z * 0.026, seed, 4);
  const mid = fbm(x * 0.07 + 2.2, z * 0.066, seed + 5, 3);
  const fine = fbm(x * 0.15, z * 0.14, seed + 11, 2);
  return (broad - 0.42) * amp + (mid - 0.5) * amp * 0.55 + (fine - 0.5) * 0.7;
}

function polylineDist(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const vx = bx - ax;
    const vz = bz - az;
    const t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1), 0, 1);
    best = Math.min(best, Math.hypot(x - (ax + vx * t), z - (az + vz * t)));
  }
  return best;
}

function knollAt(x, z, knolls) {
  let h = 0;
  for (const [cx, cz, r, amp] of knolls) {
    const d = Math.hypot(x - cx, z - cz) / r;
    if (d < 1) h += amp * (1 - d) * (1 - d);
  }
  return h;
}

function onBorder(x, z, edges) {
  return (edges.n && z === 0) || (edges.s && z === W - 1) || (edges.w && x === 0) || (edges.e && x === W - 1);
}

function pullEdge(h, edgeH, dist) {
  const span = clamp(Math.abs(edgeH - h) + 8, 12, 52);
  const w = 1 - smoothstep(0, span, dist);
  return lerp(h, edgeH, w);
}

/** Remove single-cell road lips after terrain features, yards, and coast prep have run. */
function gradeRoads(H, kind, mask, edges) {
  const road = (x, z) => {
    if (x < 0 || z < 0 || x >= W || z >= W) return false;
    return mask[z * W + x] > 0 || kind[z * W + x] === PATH;
  };
  for (let pass = 0; pass < 3; pass++) {
    const next = Float32Array.from(H);
    for (let z = 1; z < W - 1; z++) {
      for (let x = 1; x < W - 1; x++) {
        if (onBorder(x, z, edges) || !road(x, z)) continue;
        const values = [];
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            if ((dx || dz) && road(x + dx, z + dz)) values.push(H[(z + dz) * W + x + dx]);
          }
        }
        if (!values.length) continue;
        values.sort((a, b) => a - b);
        const target = values[(values.length / 2) | 0];
        const i = z * W + x;
        next[i] = Math.round(lerp(H[i], target, 0.65) * 2) / 2;
      }
    }
    H.set(next);
  }
  rampRoads(H, W, road, (x, z) => onBorder(x, z, edges));
}

/** 
 * Seal road mouths at shared tile borders. The neighboring tile owns the same
 * border heights, so extending the path inward from that shared edge prevents
 * visible gaps, lips, and narrow one-cell entrances during travel.
 */
function sealRoadBorders(H, kind, mask, edges, climb = null) {
  const mouths = [];
  const add = (x, z, dx, dz) => {
    const i = z * W + x;
    if (!(mask[i] > 0 || kind[i] === PATH)) return;
    mouths.push([x, z, dx, dz]);
  };
  for (let x = 0; x < W; x++) {
    add(x, 0, 0, 1);
    add(x, W - 1, 0, -1);
  }
  for (let z = 0; z < W; z++) {
    add(0, z, 1, 0);
    add(W - 1, z, -1, 0);
  }
  for (const [x, z, dx, dz] of mouths) {
    const edgeH = H[z * W + x];
    for (let depth = 1; depth <= 4; depth++) {
      const xx = x + dx * depth;
      const zz = z + dz * depth;
      if (xx <= 0 || zz <= 0 || xx >= W - 1 || zz >= W - 1) continue;
      const i = zz * W + xx;
      H[i] = Math.round(lerp(H[i], edgeH, 0.78) * 2) / 2;
      kind[i] = PATH;
      mask[i] = 1;
      if (climb) climb[i] = 1;
    }
  }
}

/** The highest a ring road is laid: under the height where the overworld stops being walkable. */
const ROAD_CEILING = 8;

/** Stamp a continuous, terrain-following road through a tile. */
function stampRoad(H, kind, mask, pts, edges, climb = null, wander = 0) {
  // A road bends through its points instead of turning at them.
  const SUB = 6;
  const span = pts.map((p, i) => (i < pts.length - 1 ? Math.hypot(pts[i + 1][0] - p[0], pts[i + 1][1] - p[1]) : 0));
  pts = flowLine(pts, SUB);
  const curved = pts.length > span.length;
  const samples = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    // Between two of its points a long run does not hold a ruled line: it strays a cell or two to either side and
    // comes back, as a walked way does. It is on the line at every point it was given, so junctions, gates, fords
    // and tile borders stay exactly where they were.
    const leg = curved ? Math.floor(i / SUB) : i;
    const len = span[leg] || 0;
    const amp = wander && len >= 22 ? Math.min(1.9, len * 0.05) : 0;
    const nx = -(bz - az) / (Math.hypot(bx - ax, bz - az) || 1);
    const nz = (bx - ax) / (Math.hypot(bx - ax, bz - az) || 1);
    for (let s = 0; s < n; s++) {
      const t = s / n;
      let off = 0;
      if (amp) {
        const u = curved ? ((i % SUB) + t) / SUB : t;
        const ease = smoothstep(0, 0.2, u) * smoothstep(1, 0.8, u);
        const ph = wander * 1.7 + leg * 2.3;
        off = amp * ease * (Math.sin(u * len * 0.085 + ph) + 0.45 * Math.sin(u * len * 0.2 + ph * 2.1)) / 1.3;
      }
      const px = ax + (bx - ax) * t;
      const pz = az + (bz - az) * t;
      // Not in the passes at a tile's edge: each of those lays its own stretch of path on the line.
      if (off) off *= smoothstep(22, 38, Math.min(px, pz, W - 1 - px, W - 1 - pz));
      samples.push([px + nx * off, pz + nz * off]);
    }
  }
  samples.push(pts[pts.length - 1]);
  const sx = clamp(Math.round(samples[0][0]), 0, W - 1);
  const sz = clamp(Math.round(samples[0][1]), 0, W - 1);
  let h = H[sz * W + sx];
  // The ground the road is laid on, read before any of it is stamped: reading it afterwards returns the road's
  // own last step, and the road then holds its starting height across the whole tile, in a trench or on a dyke.
  const lie = samples.map(([x, z]) => H[clamp(Math.round(z), 0, W - 1) * W + clamp(Math.round(x), 0, W - 1)]);
  for (let n = 0; n < samples.length; n++) {
    const [x, z] = samples[n];
    const ix = clamp(Math.round(x), 0, W - 1);
    const iz = clamp(Math.round(z), 0, W - 1);
    let want = H[iz * W + ix];
    if (lie) {
      // Averaged a few steps each way, so the road rides the lie of the land and not every bump in it.
      let sum = 0;
      let count = 0;
      for (let k = Math.max(0, n - 4); k <= Math.min(samples.length - 1, n + 4); k++) {
        sum += lie[k];
        count++;
      }
      // Ground above 8.6 is closed to hunters, so a road never rides over it: it cuts through.
      want = Math.min(sum / count, ROAD_CEILING);
    }
    h += clamp(want - h, -0.5, 0.5);
    // Where a road meets a brook it fords it: a low bar a hunter can walk, never a road that ends in the water.
    h = Math.max(0.5, Math.round(h * 2) / 2);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dz * dz > 2.6) continue;
        const xx = ix + dx;
        const zz = iz + dz;
        if (xx < 0 || zz < 0 || xx >= W || zz >= W) continue;
        const i = zz * W + xx;
        mask[i] = 1;
        if (climb) climb[i] = 1;
        if (onBorder(xx, zz, edges)) continue;
        H[i] = h;
        kind[i] = PATH;
      }
    }
  }
}

/**
 * Greystone's trail: a road that climbs. It rides the mountainside where it can, never steeper than a hunter
 * walks, and is held to arrive exactly at `goal` (the shared border, or the summit's height where `stop` first
 * holds). The slope beside it is eased into the trail so it is a ledge on the hill and not a slot cut in it.
 */
function stampClimb(H, kind, mask, climb, pts, edges, goal, stop = null) {
  const samples = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    for (let s = 0; s < n; s++) samples.push([ax + (bx - ax) * (s / n), az + (bz - az) * (s / n)]);
  }
  samples.push(pts[pts.length - 1]);
  const cellOf = ([x, z]) => clamp(Math.round(z), 0, W - 1) * W + clamp(Math.round(x), 0, W - 1);
  let end = samples.length - 1;
  if (stop) {
    const first = samples.findIndex(([x, z]) => stop(Math.round(x), Math.round(z)));
    if (first >= 0) end = first;
  }
  const lie = samples.map((p) => H[cellOf(p)]);
  const start = lie[0];
  const grade = Math.min(0.34, Math.max(0.2, (Math.abs(goal - start) / Math.max(1, end)) * 1.35));
  const heights = [];
  let h = start;
  for (let n = 0; n < samples.length; n++) {
    if (n >= end) {
      heights.push(goal);
      continue;
    }
    let sum = 0;
    let count = 0;
    for (let k = Math.max(0, n - 4); k <= Math.min(end, n + 4); k++) {
      sum += lie[k];
      count++;
    }
    const left = end - n;
    const want = clamp(sum / count, goal - left * grade, goal + left * grade);
    h += clamp(want - h, -0.34, 0.34);
    h = clamp(h, goal - left * 0.34, goal + left * 0.34);
    heights.push(Math.round(h * 2) / 2);
  }
  // Shoulders first, then the roadway on top, so one leg of the trail never buries the next.
  const near = new Float32Array(W * W).fill(Infinity);
  const level = new Float32Array(W * W);
  for (let n = 0; n < samples.length; n++) {
    const [x, z] = samples[n];
    const ix = clamp(Math.round(x), 0, W - 1);
    const iz = clamp(Math.round(z), 0, W - 1);
    for (let dz = -6; dz <= 6; dz++) {
      for (let dx = -6; dx <= 6; dx++) {
        const xx = ix + dx;
        const zz = iz + dz;
        if (xx < 0 || zz < 0 || xx >= W || zz >= W) continue;
        const d = Math.hypot(dx, dz);
        const i = zz * W + xx;
        if (d < near[i]) {
          near[i] = d;
          level[i] = heights[n];
        }
      }
    }
  }
  for (let i = 0; i < W * W; i++) {
    const d = near[i];
    if (d > 6) continue;
    if (onBorder(i % W, (i / W) | 0, edges)) {
      if (d * d <= 2.6) {
        mask[i] = 1;
        climb[i] = 1;
      }
      continue;
    }
    if (d * d <= 2.6) {
      H[i] = level[i];
      kind[i] = PATH;
      mask[i] = 1;
      climb[i] = 1;
    } else if (kind[i] !== WATER && kind[i] !== PATH) {
      H[i] = Math.round(lerp(level[i], H[i], smoothstep(1.4, 6, d)) * 2) / 2;
    }
  }
  for (const p of samples) {
    const i = cellOf(p);
    mask[i] = 1;
    climb[i] = 1;
  }
}

const SPECS = {
  harefield: {
    banner: ['Hare Leas', 'Harefield'], shade: 0.05, forest: 0.28, amp: 3.4, base: 3.6, seed: 44,
    rim: { n: true, w: true },
    knolls: [[40, 48, 10, 6], [78, 70, 8, 4.5], [24, 90, 7, -1.4], [110, 40, 6, 3]],
    ponds: [[30, 66, 10.8, 8.1], [112, 104, 8.1, 6.8]],
    brooks: [
      [[22, 24], [18, 38], [28, 50], [30, 66]],
      [[30, 66], [48, 72], [70, 84], [92, 96], [112, 104]],
    ],
    crags: [[118, 26, 13.0, 6.0]],
    roads: [[[100, 143], [90, 100], [70, 70], [72, 0]]],
  },
  northleas: {
    banner: ['North Pasture', 'Northleas'], shade: 0, forest: 0.22, amp: 3.2, base: 3.3, seed: 45,
    rim: { n: true },
    knolls: [[36, 50, 9, 5], [108, 60, 8, 4], [70, 36, 7, -1.6], [96, 90, 6, 3]],
    pond: [78, 46, 7.5, 5.5],
    ponds: [[116, 30, 9.5, 6.8]],
    brooks: [[[78, 46], [92, 40], [104, 34], [116, 30]]],
    crags: [[26, 112, 14.5, 6.0]],
    // The second road runs east to meet Goldmead's, which used to stop dead at the border.
    roads: [[[72, 143], [72, 90], [64, 55]], [[72, 90], [104, 86], [143, 80]]],
  },
  goldmead: {
    banner: ['Gold Wood', 'Goldmead'], shade: 0.4, forest: 0.7, amp: 3.4, base: 4, seed: 46,
    rim: { n: true },
    knolls: [[40, 36, 9, 5], [70, 90, 8, 4], [28, 100, 7, 3.2]],
    clearing: [96, 58, 16],
    ponds: [[40, 112, 10.8, 8.1], [102, 112, 9.5, 6.8]],
    brooks: [[[40, 112], [56, 120], [74, 118], [88, 114], [102, 112]]],
    crags: [[28, 30, 13.0, 6.0]],
    roads: [[[0, 80], [46, 72], [84, 58], [143, 64]]],
  },
  brookside: {
    banner: ['The Brook', 'Brookside'], shade: 0.08, forest: 0.26, amp: 2.8, base: 3.1, seed: 54,
    rim: { w: true },
    knolls: [[50, 40, 8, 4], [36, 110, 9, 5], [80, 30, 6, -1.2], [24, 70, 5, 2]],
    camp: [38, 24, 18],
    brook: true,
    pond: [34, 86, 6.5, 5],
    ponds: [[112, 78, 9, 7]],
    crags: [[112, 112, 13.0, 6.0]],
    // The second road runs north to meet Harefield's.
    roads: [[[143, 64], [90, 64], [55, 78], [20, 78], [0, 78]], [[100, 0], [97, 30], [90, 64]]],
  },
  eastleas: {
    banner: ['East Fields', 'Eastleas'], shade: 0, forest: 0.18, amp: 2.6, base: 3.2, seed: 56,
    rim: { e: true },
    knolls: [[80, 40, 8, 4], [110, 80, 7, 3.5], [50, 110, 6, -1.3], [90, 60, 5, 2]],
    // The brook ends in a pool north of the Gilantre road. It used to run on to a pond at (112, 120), which the
    // road was later laid straight through: the brook stopped dead at the road's bank and half a pond lay beyond.
    ponds: [[104, 34, 12.2, 9.5], [104, 88, 7.6, 5.2]],
    brooks: [[[104, 34], [114, 58], [108, 74], [104, 88]]],
    crags: [[30, 36, 14.5, 6.0]],
    // Ends where the Gilantre road takes over (openGilantreWest), already turning south-east to meet it.
    roads: [[[0, 94], [40, 90], [56, 84], [64, 80]]],
  },
  longacre: {
    banner: ['Long Fields', 'Longacre'], shade: 0, forest: 0.08, amp: 1.8, base: 3, seed: 64,
    rim: { w: true, s: true },
    fields: true,
    knolls: [[40, 40, 7, 2.5], [70, 80, 6, -1], [30, 100, 5, 2]],
    roads: [[[143, 86], [100, 86], [60, 70], [30, 70], [0, 70]]],
  },
  hayfield: {
    banner: ['Hay Meadow', 'Hayfield'], shade: 0, forest: 0.1, amp: 2.2, base: 3.1, seed: 66,
    rim: { e: true, s: true },
    hay: true,
    knolls: [[80, 50, 8, 3], [40, 90, 6, 2], [100, 80, 5, -1]],
    ponds: [[112, 112, 10.8, 8.1], [114, 36, 8.1, 6.8]],
    brooks: [[[112, 112], [122, 84], [116, 56], [114, 36]]],
    crags: [[30, 30, 13.0, 5.4]],
    roads: [[[0, 92], [36, 86], [70, 60]]],
  },
  silverrunWest: {
    banner: ['Reedford Reach', 'The Western River Bend'], silverrun: true, silverrunRiver: true,
    shade: 0.04, forest: 0.93, amp: 2.4, base: 3.25, seed: 76,
    rim: {}, knolls: [[32, 40, 12, 1.8], [92, 92, 15, 2.1], [54, 122, 9, 1.4]], roads: [],
  },
  silverrunNorth: {
    banner: ['Silverrun Forest', 'The Upper Canopy'], silverrun: true, silverrunRiver: true,
    shade: 0.03, forest: 0.96, amp: 2.5, base: 3.4, seed: 77,
    rim: {}, knolls: [[38, 42, 12, 2.2], [98, 76, 14, 2.6], [70, 116, 10, 1.8]],
    // Elderwood's road carries on through the forest and down to the river village.
    roads: [[[143, 104], [112, 118], [90, 129], [77, 135], [71, 140], [70, 143]]],
  },
  silverrunEast: {
    banner: ['The Elderwood', 'Elderwood Glade'], silverrun: true,
    shade: 0.02, forest: 0.94, amp: 2.8, base: 3.5, seed: 78,
    rim: {}, knolls: [[34, 34, 11, 2.4], [108, 46, 13, 2.8], [82, 112, 12, 2.1]],
    // The glade lies inside the wood and the road ends in it. It used to run on to the tile's east edge, which is
    // open sea: the coast kept the road's ground, so a straight causeway stood out in the water and stopped dead.
    clearing: [64, 80, 15], roads: [[[0, 104], [28, 94], [48, 85], [64, 80]]],
  },
  silverrunRiver: {
    banner: ['Silverrun Crossing', 'The River Bridge'], silverrun: true, silverrunRiver: true, silverrunMountain: true,
    shade: 0.02, forest: 0.95, amp: 2.4, base: 3.3, seed: 87,
    rim: {}, knolls: [[28, 34, 10, 1.8], [88, 38, 12, 2.2], [92, 126, 10, 1.7]],
    // The west bank is an islet between the river mouth and the open sea. Its trail keeps clear of the tile's west
    // edge, so the shore closes round the islet instead of the ground stopping square on the grid line.
    roads: [
      [[30, 72], [25, 71], [21, 67], [20, 60], [22, 53]],
      [[53, 72], [72, 82], [92, 96], [112, 108], [132, 118], [143, 122]],
      [[70, 0], [69.5, 3], [67, 11], [62, 28], [58, 52], [53, 72]],
    ],
    climbRoads: [
      [[30, 72], [25, 71], [21, 67], [20, 60], [22, 53]],
      [[53, 72], [72, 82], [92, 96], [112, 108], [132, 118], [143, 122]],
    ],
  },
  silverrunPeak: {
    banner: ['Greystone Mountain', 'The Flat Summit'], silverrun: true, silverrunMountain: true,
    shade: 0.02, forest: 0.92, amp: 2.7, base: 3.4, seed: 88,
    rim: {}, knolls: [[96, 28, 10, 2.2], [106, 116, 12, 2.1]],
    roads: [[[0, 122], [10, 116], [22, 108], [32, 98], [34, 88], [30, 80], [22, 72], [14, 68], [8, 76]]],
    climbRoads: [[[0, 122], [10, 116], [22, 108], [32, 98], [34, 88], [30, 80], [22, 72], [14, 68], [8, 76]]],
  },
  ...ARCTIC_SPECS,
  ...VOLCANIC_SPECS,
  ...JUNGLE_SPECS,
  ...DESERT_SPECS,
  ...NORTH_JUNGLE_SPECS,
  ...EAST_COAST_SPECS,
  ...NORTH_FOREST_SPECS,
  ...PENINSULA_SPECS,
};

const HAY = 6;

const ROOF_RUST = [0xa8452f, 0xb9553a, 0x93402c, 0xc66443, 0x7d3a2b];
const ROOF_GOLD = [0xc9a14a, 0xd9b45a, 0xb88f3c, 0xe6c76a, 0xa8802f];
const ROOF_MOSS = [0x4f7f3a, 0x5d9444, 0x44702f, 0x6aa650, 0x3d5f2b];

/** Two farmsteads on Longacre. Coordinates are local to the tile. */
const LONGACRE_FARMS = [
  {
    id: 'mara',
    name: "Mara's Acre",
    farmer: 'Mara',
    animals: 'chicken',
    yard: { x0: 78, z0: 24, x1: 118, z1: 62 },
    lane: { x0: 98, z0: 62, x1: 98, z1: 84 },
    house: { x: 86, z: 32, w: 5, d: 4, rot: 0, seed: 21, wall: 0xe4d2a4, roof: ROOF_MOSS, shutters: 0x4a8c86 },
    barn: { x: 104, z: 30, w: 7, d: 5, rot: 0, seed: 22, wall: 0x6a4328, roof: ROOF_RUST },
    pen: { x0: 84, z0: 44, x1: 114, z1: 58 },
    gate: 's',
    herd: 8,
    look: { skin: 0xf0c09a, hair: 0x6a3418, hairStyle: 'short', hairLen: 6, tunic: 0x3f7a45, sleeve: 0xe7d7b0, pants: 0x3d4f78, boots: 0x3a2a1f, hat: 'straw', seed: 31 },
    lines: [
      'The hens stay in the pen. They drop feathers if you need them for fletching.',
      'Mind the gate. They run when a hunter comes close, and another hen takes the place soon after.',
    ],
  },
  {
    id: 'wend',
    name: 'Wend Farm',
    farmer: 'Wend',
    animals: 'cow',
    yard: { x0: 98, z0: 98, x1: 132, z1: 124 },
    lane: { x0: 114, z0: 98, x1: 114, z1: 88 },
    house: { x: 106, z: 104, w: 5, d: 4, rot: 0, seed: 41, wall: 0x9a6a3c, roof: ROOF_GOLD, shutters: 0xa8452f },
    barn: { x: 122, z: 102, w: 7, d: 5, rot: 0, seed: 42, wall: 0x5c4030, roof: ROOF_RUST },
    pen: { x0: 104, z0: 112, x1: 128, z1: 122 },
    gate: 'n',
    herd: 4,
    look: { skin: 0xc89868, hair: 0x3a2414, hairStyle: 'short', beard: true, tunic: 0x8a4a2c, sleeve: 0xd8c4a0, pants: 0x3a4a78, boots: 0x2a1c14, hat: 'straw', seed: 44 },
    lines: [
      'The cows keep to the pen. The milk goes down the lane to Southford.',
      'Hay is in the barn. Shut the gate if you walk through, or they will stare you down.',
    ],
  },
];

function stampYard(H, kind, yard) {
  const { x0, z0, x1, z1 } = yard;
  let sum = 0;
  let n = 0;
  for (let z = z0; z <= z1; z++) {
    for (let x = x0; x <= x1; x++) {
      sum += H[z * W + x];
      n++;
    }
  }
  const h = Math.round((sum / Math.max(1, n)) * 2) / 2;
  const pad = 6;
  for (let z = z0 - pad; z <= z1 + pad; z++) {
    for (let x = x0 - pad; x <= x1 + pad; x++) {
      if (x <= 0 || z <= 0 || x >= W - 1 || z >= W - 1) continue;
      const dx = Math.max(x0 - x, x - x1, 0);
      const dz = Math.max(z0 - z, z - z1, 0);
      const d = Math.hypot(dx, dz);
      const i = z * W + x;
      if (d <= 0) {
        H[i] = h;
        kind[i] = FARM;
      } else if (d < pad) H[i] = Math.round(lerp(h, H[i], d / pad) * 2) / 2;
    }
  }
  yard.h = h;
}

function stampLane(H, kind, mask, lane) {
  const x0 = Math.round(lane.x0);
  const z0 = Math.round(lane.z0);
  const x1 = Math.round(lane.x1);
  const z1 = Math.round(lane.z1);
  const a = H[z0 * W + x0];
  const b = H[z1 * W + x1];
  const steps = Math.max(1, Math.ceil(Math.hypot(lane.x1 - lane.x0, lane.z1 - lane.z0)));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = lane.x0 + (lane.x1 - lane.x0) * t;
    const z = lane.z0 + (lane.z1 - lane.z0) * t;
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const xx = Math.round(x + dx);
        const zz = Math.round(z + dz);
        if (xx <= 0 || zz <= 0 || xx >= W - 1 || zz >= W - 1) continue;
        if (Math.hypot(xx - x, zz - z) > 1.6) continue;
        const i = zz * W + xx;
        kind[i] = PATH;
        mask[i] = 1;
        H[i] = Math.round(lerp(a, b, t) * 2) / 2;
      }
    }
  }
}

function silverrunSummit(gx, gz) {
  return Math.abs(gx - 440) <= 10 && Math.abs(gz - 510) <= 12;
}

export function silverrunRiverCenterX(worldZ) {
  const t = clamp((576 - worldZ) / 288, 0, 1);
  return 350 - 80 * t + Math.sin(worldZ * 0.025) * 4.8 + Math.sin(worldZ * 0.061) * 1.8;
}

function silverrunMountainHeight(gx, gz) {
  if (silverrunSummit(gx, gz)) return 29;
  const d = Math.hypot((gx - 440) / 52, (gz - 510) / 56);
  const mass = 3.3 + 25.7 * (1 - smoothstep(0.18, 1.0, d));
  const fade = smoothstep(0.2, 0.48, d) * (1 - smoothstep(0.88, 1.12, d));
  const strata = Math.sin(d * 23 + fbm(gx * 0.018, gz * 0.018, 889, 3) * 4.2) * 0.85;
  const fracture = (fbm(gx * 0.073, gz * 0.073, 891, 3) - 0.5) * 2.4;
  const ridge = Math.sin(gx * 0.11 + Math.sin(gz * 0.067) * 2.1) * 0.55;
  return Math.max(3.1, mass + (strata + fracture + ridge) * fade);
}

/** Where Greystone's trail crosses from the river tile onto the mountain. */
const GREYSTONE_GATE_Z = 122;

function silverrunRidgeEdge() {
  const edge = new Float32Array(W);
  for (let z = 0; z < W; z++) edge[z] = silverrunMountainHeight(432, 432 + z);
  // The trail crosses here: a level gateway the width of the road, eased back into the ridge either side.
  const gate = Math.round(edge[GREYSTONE_GATE_Z] * 2) / 2;
  for (let z = GREYSTONE_GATE_Z - 6; z <= GREYSTONE_GATE_Z + 6; z++) {
    edge[z] = lerp(gate, edge[z], smoothstep(2, 6.5, Math.abs(z - GREYSTONE_GATE_Z)));
  }
  return edge;
}

/** Grades the first cells of a road coming in across the west edge into an even ramp from the border height. */
function rampWestEntry(data, zc, depth = 12) {
  const H = data.H;
  for (let z = Math.max(1, zc - 5); z <= Math.min(W - 2, zc + 5); z++) {
    const k = 1 - Math.max(0, Math.abs(z - zc) - 2) / 4;
    const h0 = H[z * W];
    const h1 = H[z * W + depth];
    for (let x = 1; x < depth; x++) {
      const i = z * W + x;
      H[i] = Math.round(lerp(H[i], lerp(h0, h1, x / depth), k) * 2) / 2;
    }
  }
  reslope(H, data.slope);
}

/** The east edge of the coast tiles: open sea floor, matching the ocean tiles beyond. */
function oceanEdge() {
  return new Float32Array(W).fill(OCEAN_FLOOR);
}

function silverrunOceanEdge() {
  return new Float32Array(W).fill(0.1);
}

// Distance in from either bank. Keep a shallow shelf before the deeper channel.
function silverrunBed(inset) {
  return -0.08 - 1.6 * smoothstep(0, 3.6, inset);
}

function silverrunFeature(h, x, z, spec) {
  const gx = spec.ox + x;
  const gz = spec.oz + z;
  let out = null;
  if (spec.silverrunMountain) {
    const summit = silverrunSummit(gx, gz);
    const peak = silverrunMountainHeight(gx, gz);
    if (peak > h || summit) {
      h = summit ? 29 : peak;
      out = { h, kind: h >= 8 ? STONE : AUTO, climb: summit };
    }
  }
  if (spec.silverrunRiver) {
    const centre = silverrunRiverCenterX(gz);
    const width = 4.2 + 3.4 * smoothstep(500, 576, gz);
    const d = Math.abs(gx - centre);
    if (d < width) return { h: silverrunBed(width - d), kind: WATER };
    if (d < width + 10) return { h: lerp(0.15, Math.min(h, 2.8), (d - width) / 10), kind: AUTO };
    // Behind the bank the ground rises to its own height: it used to start there at once, a wall along the river.
    // (The mountain's flank keeps its cliffs.)
    if (d < width + 16 && h > 2.8 && h < 6) return { h: lerp(2.8, h, (d - width - 10) / 6), kind: AUTO };
  }
  return out;
}

function applyFeature(h, x, z, spec) {
  if (spec.silverrunRiver || spec.silverrunMountain) return silverrunFeature(h, x, z, spec);
  if (spec.eastCoast) return coastFeature(h, x, z, spec);
  if (spec.arctic) return arcticFeature(h, x, z, spec);
  if (spec.volcanic) return volcanicFeature(h, x, z, spec);
  if (spec.north) return northFeature(h, x, z, spec);
  if (spec.elven) return elvenFeature(h, x, z, spec);
  if (spec.jungle) return jungleFeature(h, x, z, spec);
  if (spec.desert) return desertFeature(h, x, z, spec);
  if (spec.northForest) return forestFeature(h, x, z, spec, authoredFeature);
  return authoredFeature(h, x, z, spec);
}

/** Camps, clearings, ponds, brooks and crags authored on a temperate tile. */
function authoredFeature(h, x, z, spec) {
  if (spec.camp) {
    const [cx, cz, r] = spec.camp;
    const dx = (x - cx) / (r * 0.78);
    const dz = (z - cz) / (r * 0.62);
    const d = Math.hypot(dx, dz);
    if (d < 1.08) {
      const pad = 1 - smoothstep(0.62, 1.08, d);
      return { h: lerp(h, 3.05, pad), kind: d < 0.7 ? PATH : AUTO };
    }
  }
  if (spec.clearing) {
    const [cx, cz, r] = spec.clearing;
    const d = Math.hypot(x - cx, z - cz);
    if (d < r && h < 11) return { h: lerp(3.2, h, d / r), kind: AUTO };
  }
  // A brook's water comes before a pond's shore: the brook runs through the shore into the pond. The shore used
  // to win, and every brook stopped at a bank of grass some six steps short of the pond it was drawn to.
  const stream = brookWater(h, x, z, spec);
  if (spec.pond) {
    const [cx, cz, rx, rz] = spec.pond;
    const d = Math.hypot((x - cx) / rx, (z - cz) / rz) / pondEdge(x - cx, z - cz, cx + cz);
    if (d < 1.4 && h < 10) {
      if (d < 0.72) return { h: lerp(-1.6, -0.2, (d / 0.72) ** 2), kind: WATER };
      if (stream) return stream;
      // Where the brook comes through, the shore falls to the brook's own bank.
      return { h: Math.min(lerp(0.3, Math.min(h, 3.4), (d - 0.72) / 0.68), brookBank(h, x, z, spec) ?? 99), kind: AUTO };
    }
  }
  // Authored landscape (as on Oakhollow): extra ponds, winding brooks between them, rocky crags.
  for (const [cx, cz, rx, rz] of spec.ponds || []) {
    // The shore bulges and pinches round the pond, so no two are the same oval.
    const d = Math.hypot((x - cx) / rx, (z - cz) / rz) / pondEdge(x - cx, z - cz, cx + cz);
    // Deep beds read deep blue under the water plane, as Oakhollow's do.
    if (d < 1.4 && h < 10) {
      if (d < 0.72) return { h: lerp(-1.6, -0.2, (d / 0.72) ** 2), kind: WATER };
      if (stream) return stream;
      // Where the brook comes through, the shore falls to the brook's own bank.
      return { h: Math.min(lerp(0.3, Math.min(h, 3.4), (d - 0.72) / 0.68), brookBank(h, x, z, spec) ?? 99), kind: AUTO };
    }
  }
  if (stream) return stream;
  const bank = brookBank(h, x, z, spec, false);
  if (bank != null) return { h: bank, kind: AUTO };
  for (const [cx, cz, r, amp] of spec.crags || []) {
    const wob = 1 + Math.sin(Math.atan2(z - cz, x - cx) * 5 + cx) * 0.14 + Math.sin(Math.atan2(z - cz, x - cx) * 3 + cz) * 0.1;
    const d = Math.hypot(x - cx, z - cz) / (r * wob);
    if (d < 1) return { h: h + amp * (1 - d * d), kind: d < 0.86 ? STONE : AUTO };
  }
  const shoulder = brookShoulder(h, x, z, spec);
  if (shoulder != null) return { h: shoulder, kind: AUTO };
  if (spec.brook && x > 22 && x < 118 && h < 8) {
    const [d, wide] = oldBrook(x, z, spec);
    if (d < wide + 3.5 && wide > 0.2) return { h: lerp(0.4, Math.min(h, 3.2), (d - wide) / 3.5), kind: AUTO };
  }
  return null;
}

/** How high a brook's bank stands at a point beside its water, or null away from any brook. */
function brookBank(h, x, z, spec, own = true) {
  let y = null;
  if (h < 9) {
    for (const brook of brookLines(spec)) {
      const d = lineDist(x, z, brook.line);
      if (d >= 6.6) continue;
      const wide = brookWidth(brook, x, z, spec);
      if (d < wide + 3.5) {
        y = Math.min(y ?? 99, lerp(0.4, Math.min(h, 3.3), Math.max(0, d - wide) / 3.5));
        // Away from a pond the first brook's bank is the ground, as it always was.
        if (!own) return y;
      }
    }
  }
  if (own && spec.brook && x > 22 && x < 118 && h < 8) {
    const [d, wide] = oldBrook(x, z, spec);
    if (d < wide + 3.5 && wide > 0.2) y = Math.min(y ?? 99, lerp(0.4, Math.min(h, 3.2), Math.max(0, d - wide) / 3.5));
  }
  return y;
}

/**
 * High ground behind a brook's bank. The bank rises to 3.3 at most, and the ground beyond it used to start at its
 * own height on the next cell: where a brook cut a rise, a square step two blocks high stood along the water.
 */
function brookShoulder(h, x, z, spec) {
  if (h <= 3.3 || h >= 9) return null;
  let y = null;
  for (const brook of brookLines(spec)) {
    const d = lineDist(x, z, brook.line);
    if (d >= 11) continue;
    const wide = brookWidth(brook, x, z, spec);
    if (wide < 0.2 || d >= wide + 8) continue;
    y = Math.min(y ?? 99, lerp(3.3, h, Math.max(0, d - wide - 3.5) / 4.5));
  }
  return y;
}

/**
 * Where a road crosses a brook it is a ford: a shingle bar with shallows either side. It was the road's own earth,
 * standing across the water with a drop to the brook's bed on both sides, so the brook looked dammed. Shallows the
 * bed beside the bar, and returns the cells of the bar.
 */
function layFords(H, kind, mask, spec) {
  if (!spec.brooks && !spec.brook) return null;
  const lines = brookLines(spec);
  const beside = (x, z) => lines.some((b) => lineDist(x, z, b.line) < 4.5)
    || (spec.brook && x > 22 && x < 118 && oldBrook(x, z, spec)[0] < 4);
  const ford = new Uint8Array(W * W);
  let any = false;
  for (let z = 3; z < W - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (!(mask[i] > 0 || kind[i] === PATH) || H[i] < WATER_Y || H[i] > 1.5) continue;
      let wet = false;
      for (let dz = -3; dz <= 3 && !wet; dz++) for (let dx = -3; dx <= 3 && !wet; dx++) wet = dx * dx + dz * dz <= 9 && kind[i + dz * W + dx] === WATER;
      if (!wet || !beside(x, z)) continue;
      ford[i] = 1;
      any = true;
    }
  }
  if (!any) return null;
  for (let z = 3; z < W - 3; z++) {
    for (let x = 3; x < W - 3; x++) {
      const i = z * W + x;
      if (kind[i] !== WATER || mask[i] > 0) continue;
      let near = 9;
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (ford[i + dz * W + dx]) near = Math.min(near, dx * dx + dz * dz);
      if (near <= 2) H[i] = Math.max(H[i], 0);
      else if (near < 9) H[i] = Math.max(H[i], -0.5);
    }
  }
  return ford;
}

/** How wide a brook's water is at a point: pools and narrows along it, and an end not in a pond thins to a spring. */
function brookWidth(brook, x, z, spec) {
  let wide = 2.3 * (0.72 + 0.6 * fbm(x * 0.11, z * 0.11, spec.seed + 71, 2));
  for (const [ex, ez] of brook.springs) wide *= smoothstep(0, 9, Math.hypot(x - ex, z - ez));
  return wide;
}

/** Brookside's own brook: how far a point lies from its course, and how wide its water is there. */
function oldBrook(x, z, spec) {
  const cz = 84 + Math.sin(x * 0.045) * 7 + Math.sin(x * 0.19 + 1.3) * 1.1;
  // It runs from pond to pond: fuller in the middle, thinning into each, never a strip with squared ends.
  const wide = 1.5 * (0.75 + 0.55 * fbm(x * 0.11, z * 0.11, spec.seed + 71, 2)) * smoothstep(22, 31, x) * smoothstep(118, 109, x);
  return [Math.abs(z - cz), wide];
}

/** The bed of a brook at a point that lies in its water, or null on its banks and beyond. */
function brookWater(h, x, z, spec) {
  if (h < 9) {
    for (const brook of brookLines(spec)) {
      const d = lineDist(x, z, brook.line);
      if (d >= 6.6) continue;
      const wide = brookWidth(brook, x, z, spec);
      if (d < wide) return { h: lerp(-1.2, -0.15, (d / wide) ** 2), kind: WATER };
    }
  }
  if (spec.brook && x > 22 && x < 118 && h < 8) {
    const [d, wide] = oldBrook(x, z, spec);
    if (wide > 0.2 && d < wide) return { h: lerp(-1.1, -0.15, (d / wide) ** 2), kind: WATER };
  }
  return null;
}

/**
 * A tile's brooks as flowing lines, made once: each bends through its points with a small meander on top, and
 * records which of its ends are springs (not in one of the tile's ponds).
 */
function brookLines(spec) {
  if (spec.brookLines) return spec.brookLines;
  const ponds = [...(spec.ponds || []), ...(spec.pond ? [spec.pond] : [])];
  const inPond = ([x, z]) => ponds.some(([cx, cz, rx, rz]) => Math.hypot((x - cx) / rx, (z - cz) / rz) < 1.2);
  spec.brookLines = (spec.brooks || []).map((pts, n) => {
    const src = flowLine(pts, 10);
    const line = src.map((p) => [p[0], p[1]]);
    const last = src.length - 1;
    const along = [0];
    for (let i = 1; i <= last; i++) along.push(along[i - 1] + Math.hypot(src[i][0] - src[i - 1][0], src[i][1] - src[i - 1][1]));
    for (let i = 1; i < last; i++) {
      const [ax, az] = src[i - 1];
      const [bx, bz] = src[i + 1];
      const l = Math.hypot(bx - ax, bz - az) || 1;
      const s = along[i];
      // Bends a few cells either side of the drawn course, by distance along it; both ends stay where they are.
      const ease = Math.min(1, s / 10, (along[last] - s) / 10);
      const off = (Math.sin(s * 0.12 + spec.seed + n * 1.9) * 2.8 + Math.sin(s * 0.29 + spec.seed * 0.7) * 1.2) * ease;
      line[i] = [src[i][0] - ((bz - az) / l) * off, src[i][1] + ((bx - ax) / l) * off];
    }
    return { line, springs: [pts[0], pts[pts.length - 1]].filter((e) => !inPond(e)) };
  });
  return spec.brookLines;
}

function makeTile(spec, edges) {
  const H = new Float32Array(W * W);
  const kind = new Uint8Array(W * W);
  const mask = new Float32Array(W * W);
  const climb = new Uint8Array(W * W);
  for (let z = 0; z < W; z++) {
    for (let x = 0; x < W; x++) {
      let h = spec.base + noiseAt(x, z, spec.seed, spec.amp) + knollAt(x, z, spec.knolls);
      // Tile boundaries are storage partitions, not enclosing mountain walls.
      // Authored knolls, mesas and volcanic features provide the relief.
      if (edges.n) h = pullEdge(h, edges.n[x], z);
      if (edges.s) h = pullEdge(h, edges.s[x], W - 1 - z);
      if (edges.w) h = pullEdge(h, edges.w[z], x);
      if (edges.e) h = pullEdge(h, edges.e[z], W - 1 - x);
      if (!onBorder(x, z, edges)) {
        const feat = applyFeature(h, x, z, spec);
        if (feat) {
          h = feat.h;
          kind[z * W + x] = feat.kind;
          if (feat.climb) climb[z * W + x] = 1;
        }
      }
      H[z * W + x] = h;
    }
  }
  for (let z = 0; z < W; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (edges.n && z === 0) H[i] = edges.n[x];
      else if (edges.s && z === W - 1) H[i] = edges.s[x];
      else if (edges.w && x === 0) H[i] = edges.w[z];
      else if (edges.e && x === W - 1) H[i] = edges.e[z];
      else if (!spec.desert) H[i] = Math.round(H[i] * 2) / 2;
    }
  }
  if (spec.desert) {
    const src = Float32Array.from(H);
    for (let z = 1; z < W - 1; z++) {
      for (let x = 1; x < W - 1; x++) {
        if (onBorder(x, z, edges)) continue;
        const i = z * W + x;
        if (kind[i] === WATER) continue;
        const s = src[i] * 4
          + src[i - 1] + src[i + 1] + src[i - W] + src[i + W]
          + src[i - W - 1] + src[i - W + 1] + src[i + W - 1] + src[i + W + 1];
        H[i] = s / 12;
      }
    }
  }
  for (const [ri, road] of spec.roads.entries()) {
    const [lx, lz] = road[road.length - 1];
    const [fx, fz] = road[0];
    if (spec.silverrunRiver && lx === W - 1) {
      // The trail leaves the village for the mountain: it climbs to the height Greystone has at the shared border.
      stampClimb(H, kind, mask, climb, road, edges, H[lz * W + lx]);
    } else if (spec.silverrunMountain && !spec.silverrunRiver && fx === 0) {
      stampClimb(H, kind, mask, climb, road, edges, 29, (x, z) => silverrunSummit(spec.ox + x, spec.oz + z));
    } else {
      stampRoad(H, kind, mask, road, edges, spec.silverrunMountain ? climb : null, spec.ruledRoads ? 0 : spec.seed + ri * 7 + 1);
    }
  }
  if (spec.silverrunMountain) {
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
      if (!silverrunSummit(spec.ox + x, spec.oz + z)) continue;
      const i = z * W + x;
      H[i] = 29;
      if (kind[i] !== PATH) kind[i] = STONE;
      climb[i] = 1;
    }
  }
  if (spec.cone) gradeCinderCone(H, climb);
  for (let z = 0; z < W; z++) {
    for (let x = 0; x < W; x++) {
      if (onBorder(x, z, edges)) continue;
      const i = z * W + x;
      if (kind[i] === PATH || kind[i] === WATER || kind[i] === STONE || kind[i] === GRAVEL) continue;
      if (spec.fields && x > 28 && x < W - 28 && z > 28 && z < W - 28 && H[i] > 1.2 && H[i] < 5.5) {
        const strip = Math.floor((z + x * 0.22) / 7) % 3;
        if (strip === 0) kind[i] = FARM;
      }
      if (spec.hay && x > 24 && x < W - 24 && z > 24 && z < W - 24 && H[i] > 1.4 && H[i] < 5.2 && hash2(x, z, spec.seed) > 0.62) {
        kind[i] = HAY;
      }
    }
  }
  if (spec.kind === 'longacre') {
    for (const farm of LONGACRE_FARMS) {
      stampYard(H, kind, farm.yard);
      stampLane(H, kind, mask, farm.lane);
    }
  }

  // Final road-grade pass runs after features and farm lanes so no later stamp
  // leaves an abrupt raised lip or a one-cell drop in the visible road.
  // Greystone's authored climb route is already height-controlled cell by cell;
  // preserve that special route unchanged while sealing ordinary road mouths.
  if (!spec.silverrunMountain) {
    gradeRoads(H, kind, mask, edges);
    sealRoadBorders(H, kind, mask, edges);
  }
  const ford = layFords(H, kind, mask, spec);

  const zone = new Uint8Array(W * W);
  const top = new Uint8Array(W * W);
  const tint = new Float32Array(W * W * 3);
  const forest = new Float32Array(W * W);
  const slope = new Float32Array(W * W);
  for (let z = 0; z < W; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const h = H[i];
      const n = fbm(x * 0.05, z * 0.05, spec.seed + 2, 2);
      const k = kind[i];
      if (k === PATH) mask[i] = 1;
      if (spec.northForest) {
        paintForestCell({ zone, top, tint, forest }, H, x, z, k, k === PATH || mask[i] > 0, n, spec);
        continue;
      }
      if (spec.eastCoast) {
        paintCoastCell({ zone, top, tint, forest }, H, x, z, k, k === PATH || mask[i] > 0, n, spec);
        continue;
      }
      if (spec.arctic) {
        paintArcticCell({ zone, top, tint, forest }, H, x, z, k, k === PATH || mask[i] > 0, n, spec);
        continue;
      }
      if (spec.north) {
        paintNorthCell({ zone, top, tint, forest }, H, x, z, k, k === PATH || mask[i] > 0, n, spec);
        continue;
      }
      if (spec.elven) {
        paintElvenCell({ zone, top, tint, forest }, H, x, z, k, k === PATH || mask[i] > 0, n, spec);
        continue;
      }
      if (spec.jungle) {
        paintJungleCell({ zone, top, tint, forest }, H, x, z, k, k === PATH || mask[i] > 0, n, spec);
        continue;
      }
      if (spec.volcanic) {
        paintVolcanicCell({ zone, top, tint, forest }, H, x, z, k, k === PATH || mask[i] > 0, n, spec);
        continue;
      }
      if (spec.desert) {
        paintDesertCell({ zone, top, tint, forest }, H, x, z, k, k === PATH || mask[i] > 0, n, spec);
        continue;
      }
      forest[i] = k === PATH || k === WATER || k === FARM ? 0 : spec.forest * (0.55 + n * 0.7);
      if (k === WATER || h < 0.35) {
        zone[i] = ZONE.WATER;
        top[i] = TILE.SAND;
        tint[i * 3] = 0.7;
        tint[i * 3 + 1] = 0.86;
        tint[i * 3 + 2] = 1;
      } else if (k === PATH || mask[i]) {
        zone[i] = ZONE.FIELD;
        top[i] = TILE.PATH;
        tint[i * 3] = 1;
        tint[i * 3 + 1] = 0.96;
        tint[i * 3 + 2] = 0.84;
      } else if (k === GRAVEL) {
        zone[i] = ZONE.FIELD;
        top[i] = TILE.GRAVEL;
        tint[i * 3] = 0.9;
        tint[i * 3 + 1] = 0.88;
        tint[i * 3 + 2] = 0.84;
      } else if (k === STONE || h >= 8) {
        zone[i] = ZONE.MOUNTAIN;
        top[i] = h > 6 && n > 0.55 ? TILE.MOSS_STONE : TILE.STONE;
        forest[i] = 0;
        tint[i * 3] = 0.9;
        tint[i * 3 + 1] = 0.91;
        tint[i * 3 + 2] = 0.97;
      } else if (k === HAY) {
        zone[i] = ZONE.FIELD;
        top[i] = n > 0.5 ? TILE.FLOWER_GRASS : TILE.GRASS;
        tint[i * 3] = 1.05;
        tint[i * 3 + 1] = 0.9;
        tint[i * 3 + 2] = 0.42;
      } else if (k === FARM) {
        zone[i] = ZONE.FARM;
        top[i] = TILE.FARMLAND;
        tint[i * 3] = spec.kind === 'hayfield' ? 1.05 : 0.98;
        tint[i * 3 + 1] = 0.92;
        tint[i * 3 + 2] = 0.55;
      } else {
        zone[i] = spec.forest > 0.4 ? ZONE.FOREST : ZONE.FIELD;
        const flower = n > 0.66 && h < 5.2 && h > 1.4;
        top[i] = flower ? TILE.FLOWER_GRASS : n < 0.08 && h > 4.2 ? TILE.FLOWER_GRASS : TILE.GRASS;
        const gold = spec.kind === 'goldmead' || spec.kind === 'hayfield' ? 0.16 : 0;
        const low = fbm(x * 0.018 + 5, z * 0.018, spec.seed + 11, 3);
        const hue = fbm(x * 0.031 + 2, z * 0.029, spec.seed + 23, 3);
        tint[i * 3] = (0.62 + n * 0.18 + gold + (hue - 0.5) * 0.22) * (0.9 + low * 0.16);
        tint[i * 3 + 1] = (0.9 + (1 - n) * 0.1 - (hue - 0.5) * 0.08) * (0.92 + low * 0.12);
        tint[i * 3 + 2] = (0.42 + n * 0.14 - gold * 0.2 - (hue - 0.5) * 0.16) * (0.92 + (1 - low) * 0.08);
      }
    }
  }
  if (ford) {
    for (let i = 0; i < W * W; i++) {
      if (!ford[i] || zone[i] === ZONE.WATER) continue;
      top[i] = TILE.GRAVEL;
      tint[i * 3] = 0.98;
      tint[i * 3 + 1] = 0.94;
      tint[i * 3 + 2] = 0.86;
    }
  }
  reslope(H, slope);
  return { H, zone, top, tint, pathMask: mask, slope, forest, climb, smooth: !!spec.desert };
}

function specEdges(kind, oak, south, made) {
  const north = made.northleas;
  const b = made.brookside;
  const e = made.eastleas;
  if (kind === 'northleas') return { s: rowOf(oak, 0) };
  if (kind === 'brookside') return { e: colOf(oak, 0) };
  if (kind === 'eastleas') return { w: colOf(oak, W - 1) };
  if (kind === 'harefield') return { s: rowOf(b, 0), e: colOf(north, 0) };
  if (kind === 'goldmead') return { w: colOf(north, W - 1), s: rowOf(e, 0) };
  if (kind === 'longacre') return { n: rowOf(b, W - 1), e: colOf(south, 0) };
  if (kind === 'hayfield') return { n: rowOf(e, W - 1), w: colOf(south, W - 1) };
  if (kind === 'snowfall') return { w: colOf(made.goldmead, W - 1) };
  if (kind === 'icewind') return { w: colOf(made.snowfall, W - 1) };
  if (kind === 'rimefang') return { s: rowOf(made.snowfall, 0) };
  if (kind === 'glimmerfrost') return { w: colOf(made.rimefang, W - 1), s: rowOf(made.icewind, 0) };
  if (kind === 'ashroad') return { s: rowOf(made.harefield, 0) };
  if (kind === 'warfield') return { s: rowOf(made.ashroad, 0) };
  if (kind === 'dawnspire') return { e: colOf(made.warfield, 0) };
  if (kind === 'hellspire') return { s: rowOf(made.warfield, 0) };
  if (kind === 'cinderfall') return { e: colOf(made.hellspire, 0), s: rowOf(made.dawnspire, 0) };
  if (kind === 'lagoon') return { e: colOf(b, 0) };
  if (kind === 'sunken') return { e: colOf(made.longacre, 0), n: rowOf(made.lagoon, W - 1) };
  if (kind === 'canopy') return { e: colOf(made.lagoon, 0) };
  if (kind === 'mistneck') return { s: rowOf(made.canopy, 0) };
  if (kind === 'silverleaf') return { s: rowOf(made.mistneck, 0) };
  if (kind === 'tigerwood') return { n: rowOf(made.canopy, W - 1), e: colOf(made.sunken, 0) };
  if (kind === 'pirateshore') return { n: rowOf(made.sunken, W - 1) };
  if (kind === 'shellbeach') return { n: rowOf(made.tigerwood, W - 1), e: colOf(made.pirateshore, 0) };
  if (kind === 'sunspill') return { n: rowOf(made.longacre, W - 1), w: colOf(made.pirateshore, W - 1) };
  if (kind === 'glassroad') return { n: rowOf(south, W - 1), w: colOf(made.sunspill, W - 1) };
  if (kind === 'deepwell') return { n: rowOf(made.sunspill, W - 1) };
  if (kind === 'greenbowl') return { n: rowOf(made.glassroad, W - 1), w: colOf(made.deepwell, W - 1) };
  if (kind === 'gilantreNw') return { n: rowOf(made.snowfall, W - 1), w: colOf(made.eastleas, W - 1) };
  if (kind === 'gilantreNe') return { n: rowOf(made.icewind, W - 1), w: colOf(made.gilantreNw, W - 1) };
  if (kind === 'gilantreSw') return { n: rowOf(made.gilantreNw, W - 1), w: colOf(made.hayfield, W - 1) };
  if (kind === 'gilantreSe') return { n: rowOf(made.gilantreNe, W - 1), w: colOf(made.gilantreSw, W - 1) };
  if (kind === 'silverrunNorth') return { n: rowOf(made.gilantreSw, W - 1) };
  if (kind === 'silverrunWest') return { w: colOf(made.glassroad, W - 1), e: colOf(made.silverrunNorth, 0) };
  if (kind === 'silverrunEast') return { n: rowOf(made.gilantreSe, W - 1), w: colOf(made.silverrunNorth, W - 1) };
  if (kind === 'silverrunRiver') return { n: rowOf(made.silverrunNorth, W - 1), e: silverrunRidgeEdge(), s: silverrunOceanEdge() };
  if (kind === 'fernreach') return { s: rowOf(made.northleas, 0), w: colOf(made.ashroad, W - 1) };
  if (kind === 'mistvale') return { s: rowOf(made.goldmead, 0), w: colOf(made.fernreach, W - 1), e: colOf(made.rimefang, 0) };
  if (kind === 'vinecrest') return { s: rowOf(made.fernreach, 0), w: colOf(made.warfield, W - 1) };
  if (kind === 'sunfeather') return { s: rowOf(made.mistvale, 0), w: colOf(made.vinecrest, W - 1) };
  if (kind === 'glacierbay') return { w: colOf(made.glimmerfrost, W - 1), e: oceanEdge() };
  if (kind === 'frostshore') return { w: colOf(made.icewind, W - 1), n: rowOf(made.glacierbay, W - 1), e: oceanEdge() };
  if (kind === 'seawind') return { w: colOf(made.gilantreNe, W - 1), n: rowOf(made.frostshore, W - 1), e: oceanEdge() };
  // The Northern Forest: snowfields to the south, Sunfeather to the west, open sea to the north and east.
  if (kind === 'darkbough') return { s: rowOf(made.rimefang, 0), w: colOf(made.sunfeather, W - 1) };
  if (kind === 'mossmere') return { s: rowOf(made.glimmerfrost, 0), w: colOf(made.darkbough, W - 1) };
  if (kind === 'rimewood') return { s: rowOf(made.glacierbay, 0), w: colOf(made.mossmere, W - 1), e: oceanEdge() };
  if (kind === 'pinestrand') return { s: rowOf(made.darkbough, 0), n: oceanEdge() };
  if (kind === 'elmshade') return { s: rowOf(made.mossmere, 0), w: colOf(made.pinestrand, W - 1), n: oceanEdge() };
  if (kind === 'coldridge') return { s: rowOf(made.rimewood, 0), w: colOf(made.elmshade, W - 1), n: oceanEdge(), e: oceanEdge() };
  if (kind === 'silverrunPeak') return { n: rowOf(made.silverrunEast, W - 1), w: colOf(made.silverrunRiver, W - 1), s: silverrunOceanEdge() };
  return {};
}

/** Height data for the ring. Oakhollow and Southford must already include their passes. */
function stitchSilverrunToGilantre(lands) {
  const byKind = Object.fromEntries(lands.map((land) => [land.kind, land]));
  for (const [sourceKind, targetKind] of [['gilantreSw', 'silverrunNorth'], ['gilantreSe', 'silverrunEast']]) {
    const source = byKind[sourceKind];
    const target = byKind[targetKind];
    if (!source || !target) continue;
    for (let x = 0; x < W; x++) {
      target.data.H[x] = source.data.H[(W - 1) * W + x];
    }
    reslope(target.data.H, target.data.slope);
  }
}

function stitchSilverrunRiver(lands) {
  for (const land of lands) {
    if (!['silverrunWest', 'silverrunNorth', 'silverrunRiver'].includes(land.kind)) continue;
    const { H, zone, top, tint, pathMask, forest, slope } = land.data;
    for (let z = 0; z < W; z++) {
      const worldZ = land.z0 + z;
      for (let x = 0; x < W; x++) {
        const worldX = land.x0 + x;
        // Border vertices represent the same seam on adjacent tiles. Treat both
        // neighboring grid coordinates as candidates so the river cannot leave
        // a one-cell mismatch where its channel crosses a tile edge.
        const worldXs = [worldX];
        const worldZs = [worldZ];
        if (x === 0) worldXs.push(worldX - 1);
        if (x === W - 1) worldXs.push(worldX + 1);
        if (z === 0) worldZs.push(worldZ - 1);
        if (z === W - 1) worldZs.push(worldZ + 1);
        let inset = 0;
        for (const sampleZ of worldZs) {
          const centre = silverrunRiverCenterX(sampleZ);
          const width = 4.2 + 3.4 * smoothstep(500, 576, sampleZ);
          for (const sampleX of worldXs) inset = Math.max(inset, width - Math.abs(sampleX - centre));
        }
        if (inset <= 0) continue;
        const i = z * W + x;
        H[i] = silverrunBed(inset);
        zone[i] = ZONE.WATER;
        top[i] = TILE.SAND;
        pathMask[i] = 0;
        forest[i] = 0;
        tint[i * 3] = 0.48;
        tint[i * 3 + 1] = 0.78;
        tint[i * 3 + 2] = 0.96;
      }
    }
    reslope(H, slope);
  }
}

function blendEcotonePair(a, b, orientation, band = 28, transitionTop = TILE.DIRT) {
  if (!a || !b) return;
  // Desert ground is smooth; everywhere else heights sit on the half-block grid.
  const snapHeights = !a.data.smooth && !b.data.smooth;
  const ad = a.data;
  const bd = b.data;
  const edgeA = (along) => orientation === 'ew' ? (W - 1) * 0 + along * W + (W - 1) : (W - 1) * W + along;
  const edgeB = (along) => orientation === 'ew' ? along * W : along;
  const indexA = (along, depth) => orientation === 'ew' ? along * W + (W - 1 - depth) : (W - 1 - depth) * W + along;
  const indexB = (along, depth) => orientation === 'ew' ? along * W + depth : depth * W + along;
  const protectedCell = (data, i) => data.zone[i] === ZONE.WATER
    || data.zone[i] === ZONE.MOUNTAIN
    || data.pathMask[i]
    || data.top[i] === TILE.FARMLAND
    || data.top[i] === TILE.PATH;
  for (let along = 0; along < W; along++) {
    const ai = edgeA(along);
    const bi = edgeB(along);
    const edgeHeight = (ad.H[ai] + bd.H[bi]) * 0.5;
    const slopeA = edgeHeight - ad.H[indexA(along, 1)];
    const slopeB = bd.H[indexB(along, 1)] - edgeHeight;
    const sharedSlope = clamp((slopeA + slopeB) * 0.5, -0.28, 0.28);
    const sharedTint = [0, 1, 2].map((k) => (ad.tint[ai * 3 + k] + bd.tint[bi * 3 + k]) * 0.5);
    const sharedForest = (ad.forest[ai] + bd.forest[bi]) * 0.5;
    // Fade the ecotone along its length near three-tile corners so it never
    // overwrites a perpendicular seam shared by two other neighboring tiles.
    const alongFade = smoothstep(0, band, along) * (1 - smoothstep(W - band, W - 1, along));
    for (let depth = 0; depth <= band; depth++) {
      const ia = indexA(along, depth);
      const ib = indexB(along, depth);
      const surfaceBlend = 1 - alongFade * (1 - smoothstep(0, band, depth));
      // The ground eases to the shared edge over a few cells only. Carrying each column's own border slope the
      // whole depth of the band, as this once did, drew a one-cell ridge or groove up to two blocks high out of
      // every small step on the border.
      const lift = 1 - alongFade * (1 - smoothstep(1, 6, depth));
      // On the half-block grid the shared slope is a whole step or none, so both sides leave the edge alike.
      const run = snapHeights ? (Math.round(sharedSlope * 2) / 2) * Math.min(depth, 1) : sharedSlope * Math.min(depth, 3);
      const settle = (h, target) => {
        const v = lerp(target, h, lift);
        return snapHeights ? Math.round(v * 2) / 2 : v;
      };
      if (depth > 0 && depth <= 6) {
        if (ad.zone[ia] !== ZONE.WATER) ad.H[ia] = settle(ad.H[ia], edgeHeight - run);
        if (bd.zone[ib] !== ZONE.WATER) bd.H[ib] = settle(bd.H[ib], edgeHeight + run);
      }
      for (let k = 0; k < 3; k++) {
        ad.tint[ia * 3 + k] = lerp(sharedTint[k], ad.tint[ia * 3 + k], surfaceBlend);
        bd.tint[ib * 3 + k] = lerp(sharedTint[k], bd.tint[ib * 3 + k], surfaceBlend);
      }
      ad.forest[ia] = lerp(sharedForest, ad.forest[ia], surfaceBlend);
      bd.forest[ib] = lerp(sharedForest, bd.forest[ib], surfaceBlend);
      // A mottled mineral/soil transition avoids a perfectly straight material seam: how deep it
      // reaches into each side wanders along the edge, so its outer line is ragged too.
      // Roads, water, mountain faces and cultivated ground remain untouched.
      const reachA = band * (0.25 + 1.3 * clamp((fbm(along * 0.07, 1.7, 9111, 3) - 0.5) * 3 + 0.5, 0, 1));
      const reachB = band * (0.25 + 1.3 * clamp((fbm(along * 0.07, 5.3, 9113, 3) - 0.5) * 3 + 0.5, 0, 1));
      const fadeA = alongFade * (1 - smoothstep(2, reachA, depth));
      const fadeB = alongFade * (1 - smoothstep(2, reachB, depth));
      const fade = Math.max(fadeA, fadeB);
      if (fade > 0.02) {
        const wxA = a.x0 + (orientation === 'ew' ? W - 1 - depth : along);
        const wzA = a.z0 + (orientation === 'ew' ? along : W - 1 - depth);
        const wxB = b.x0 + (orientation === 'ew' ? depth : along);
        const wzB = b.z0 + (orientation === 'ew' ? along : depth);
        if (!protectedCell(ad, ia) && hash2(wxA, wzA, 9107) < fadeA * 0.78) ad.top[ia] = transitionTop;
        if (!protectedCell(bd, ib) && hash2(wxB, wzB, 9107) < fadeB * 0.78) bd.top[ib] = transitionTop;
      }
    }
  }
  reslope(ad.H, ad.slope);
  reslope(bd.H, bd.slope);
}

function blendSilverrunEcotones(lands) {
  const byKind = Object.fromEntries(lands.map((land) => [land.kind, land]));
  // The west edge is a gradual desert-to-woodland ecotone; the north edge
  // eases Gilantre's outer country into the Silverrun canopy.
  blendEcotonePair(byKind.glassroad, byKind.silverrunWest, 'ew', 32, TILE.DIRT);
  blendEcotonePair(byKind.gilantreSw, byKind.silverrunNorth, 'ns', 28, TILE.GRASS);
  blendEcotonePair(byKind.gilantreSe, byKind.silverrunEast, 'ns', 28, TILE.GRASS);
}

function silverrunEdgeDensity(land, lx, lz) {
  let density = 1;
  if (land.kind === 'silverrunWest') density = Math.min(density, smoothstep(0, 30, lx));
  if (land.kind === 'silverrunNorth' || land.kind === 'silverrunEast') density = Math.min(density, smoothstep(0, 28, lz));
  return density;
}

/**
 * Cuts a pass into an Arctic tile, then repaints what it changed in the Arctic's own snow and
 * pale path, rather than the temperate grass that paintChanged gives the banks.
 */
function arcticPass(data, kind, cut) {
  const before = Float32Array.from(data.H);
  const pathBefore = Uint8Array.from(data.pathMask);
  cut();
  const tile = TILES.find((t) => t.kind === kind);
  const spec = { ...SPECS[kind], kind, ox: (tile.tx - 4) * W, oz: (tile.tz - 5) * W };
  for (let z = 1; z < W - 1; z++)
    for (let x = 1; x < W - 1; x++) {
      const i = z * W + x;
      const newPath = data.pathMask[i] && !pathBefore[i];
      if (!newPath && (data.pathMask[i] || Math.abs(data.H[i] - before[i]) < 0.01)) continue;
      paintArcticCell(data, data.H, x, z, 0, !!newPath, fbm(x * 0.05, z * 0.05, spec.seed + 2, 2), spec);
    }
}

export function generateRing(oak, south) {
  const making = ringLands(oak, south);
  for (;;) {
    const step = making.next();
    if (step.done) return step.value;
  }
}

/** Every land round Oakhollow and Southford, giving way after each one (World.raise). Returns them all. */
export function* ringLands(oak, south) {
  const order = ['northleas', 'brookside', 'eastleas', 'harefield', 'goldmead', 'longacre', 'hayfield', 'lagoon', 'sunken', 'canopy', 'tigerwood', 'pirateshore', 'shellbeach', 'snowfall', 'icewind', 'rimefang', 'glimmerfrost', 'ashroad', 'warfield', 'dawnspire', 'hellspire', 'cinderfall', 'sunspill', 'glassroad', 'deepwell', 'greenbowl', 'gilantreNw', 'gilantreNe', 'gilantreSw', 'gilantreSe', 'silverrunNorth', 'silverrunWest', 'silverrunEast', 'silverrunRiver', 'silverrunPeak', 'fernreach', 'mistvale', 'vinecrest', 'sunfeather', 'glacierbay', 'frostshore', 'seawind', ...NORTH_FOREST_KINDS, ...PENINSULA_KINDS];
  const made = {};
  const lands = [];
  for (const kind of order) {
    if (kind === 'sunspill') {
      openLongacreSouth(made.longacre);
      openDunesEast(made.pirateshore);
    }
    if (kind === 'gilantreNw') openGilantreWest(made.eastleas, made.hayfield);
    if (kind === 'fernreach') {
      // Ways up into the Northern Jungle: from Northleas, from Goldmead and from the Endless Field.
      openNorthPass(made.northleas, 64, 55);
      openNorthPass(made.goldmead, 84, 58);
      openEastPass(made.warfield, 72, 72);
    }
    if (kind === 'glacierbay') {
      // Ways out to the east coast: from Glimmerfrost's south road and Icewind Reach's east bend.
      arcticPass(made.glimmerfrost, 'glimmerfrost', () => openEastPass(made.glimmerfrost, 112, 70));
      arcticPass(made.icewind, 'icewind', () => openEastPass(made.icewind, 50, 100));
    }
    if (kind === 'mossmere') {
      // A way north out of Glimmerfrost into the forest, kept clear of its west seam and its camp.
      arcticPass(made.glimmerfrost, 'glimmerfrost', () => openNorthPass(made.glimmerfrost, 18, 70, 16));
    }
    const spec = { ...(SPECS[kind] || GILANTRE_SPECS[kind]), kind };
    const tile = TILES.find((t) => t.kind === kind);
    spec.n = tile.n;
    const edges = specEdges(kind, oak, south, made);
    for (const key of Object.keys(edges)) if (!edges[key]) edges[key] = null;
    const origin = { x: (tile.tx - 4) * W, z: (tile.tz - 5) * W };
    spec.ox = origin.x;
    spec.oz = origin.z;
    const data = makeTile(spec, edges);
    if (kind === 'harefield') openHarefieldNorth(data);
    if (kind === 'brookside') openWestPass(data, 78);
    if (kind === 'longacre') openWestPass(data, 70);
    if (kind === 'glacierbay') rampWestEntry(data, 112);
    if (kind === 'frostshore') rampWestEntry(data, 50);
    if (kind === 'seawind') rampWestEntry(data, 72);
    made[kind] = data;
    lands.push({
      role: 'ring',
      kind,
      x0: origin.x,
      z0: origin.z,
      data,
      tileId: tile.id,
      banner: spec.banner,
      shade: spec.shade,
      rim: spec.rim,
      arctic: !!spec.arctic,
      volcanic: !!spec.volcanic,
      jungle: !!spec.jungle,
      desert: !!spec.desert,
      silverrun: !!spec.silverrun,
      massif: !!spec.silverrunMountain,
      roads: spec.roads || [],
      emberAt: spec.volcanic ? emberAmount(spec) : spec.north ? northEmber(spec) : () => 0,
      detailBiome: spec.northForest
        ? forestDetailBiome(spec, data)
        : spec.desert
          ? (lx, lz) => (data.top[lz * W + lx] === TILE.GRASS || data.top[lz * W + lx] === TILE.FLOWER_GRASS ? 'garden' : null)
          : null,
      chillAt: spec.northForest
        ? forestChill(spec)
        : spec.eastCoast
        ? coastChill(spec)
        : spec.north
        ? northChill(spec)
        : spec.arctic
        ? spec.blend
          ? (lx) => smoothstep(0, spec.blend.w, lx)
          : () => 1
        : kind === 'goldmead'
          ? (lx) => 0.35 * smoothstep(W - 34, W - 1, lx)
          : () => 0,
    });
    yield;
  }
  // Goldmead is not frosted from its side as well. Snowfall already lets its snow thin out into meadow over its
  // own west quarter (arctic.js snowCoverAt); with snow laid on Goldmead's east edge too, the walk east went
  // grass, snow, grass, snow.
  carveDesert(lands.filter((l) => DESERT_SPECS[l.kind]));
  carveGilantre(lands);
  // Gilantre's carving can touch its east column after Seawind Leas copied it; copy it again.
  {
    const ne = lands.find((l) => l.kind === 'gilantreNe')?.data;
    const sw = lands.find((l) => l.kind === 'seawind')?.data;
    if (ne && sw) {
      for (let z = 1; z < W; z++) sw.H[z * W] = ne.H[z * W + W - 1];
      reslope(sw.H, sw.slope);
    }
  }
  stitchSilverrunToGilantre(lands);
  stitchSilverrunRiver(lands);
  blendSilverrunEcotones(lands);
  // A castle's ground is held against the sea. The shared coast cut a bay under the south-east corner of the
  // Demon Knight's fortress, and a tower and a length of curtain wall stood in open water with nothing under them.
  for (const land of lands) {
    const keep = SPECS[land.kind]?.keep;
    if (!keep) continue;
    const hold = (land.data.hold = new Uint8Array(W * W));
    // A rounded square that clears the corner towers, its edge uneven so the shore below it is not ruled.
    for (let z = 0; z < W; z++)
      for (let x = 0; x < W; x++) {
        const d = ((x - keep.cx) ** 4 + (z - keep.cz) ** 4) ** 0.25;
        if (d < KEEP_HALF + 9 + (fbm(x * 0.06, z * 0.06, 977, 2) - 0.5) * 26) hold[z * W + x] = 1;
      }
  }
  shapeCoasts(lands);
  raiseSeaRock(lands, reslope);
  sinkDrownedStair(lands, reslope);
  carveTideFalls(lands, reslope);
  return lands;
}

/**
 * No wall stands along a border. Where two lands meet at one height but the ground a cell inside one of them is a
 * step or more higher (it held its height for a road there, and its neighbour let the coast in), that side comes
 * down to the border over a few cells. Roads, towns, mines, crags and water stay as they are.
 */
function easeSeams(lands) {
  const REACH = 8;
  const at = new Map(lands.map((l) => [`${l.x0},${l.z0}`, l]));
  const holds = (d, i) => d.pathMask[i] > 0 || d.climb?.[i] || d.hold?.[i] || d.zone[i] === ZONE.TOWN || d.zone[i] === ZONE.MINE
    || d.zone[i] === ZONE.MOUNTAIN || d.zone[i] === ZONE.WATER || d.zone[i] === ZONE.FARM;
  for (const land of lands) {
    if (!SPECS[land.kind] && !GILANTRE_SPECS[land.kind]) continue;
    const d = land.data;
    if (d.smooth) continue;
    let eased = false;
    for (const [ox, oz, cell] of [
      [0, -W, (k, n) => n * W + k], [0, W, (k, n) => (W - 1 - n) * W + k],
      [-W, 0, (k, n) => k * W + n], [W, 0, (k, n) => k * W + W - 1 - n],
    ]) {
      if (!at.has(`${land.x0 + ox},${land.z0 + oz}`)) continue;
      const away = new Float32Array(W).fill(99);
      for (let k = 0; k < W; k++) {
        const e = d.H[cell(k, 0)];
        if (e >= WATER_Y && !holds(d, cell(k, 1)) && d.H[cell(k, 1)] - e >= 1.4) away[k] = 0;
      }
      if (away.every((v) => v)) continue;
      for (let k = 1; k < W; k++) away[k] = Math.min(away[k], away[k - 1] + 1);
      for (let k = W - 2; k >= 0; k--) away[k] = Math.min(away[k], away[k + 1] + 1);
      for (let k = 1; k < W - 1; k++) {
        if (away[k] > REACH) continue;
        const e = Math.max(d.H[cell(k, 0)], 0.5);
        for (let n = 1; n <= REACH; n++) {
          const i = cell(k, n);
          const top = e + 0.5 * n + 0.5 * away[k];
          if (d.H[i] <= top || holds(d, i)) continue;
          d.H[i] = top;
          eased = true;
        }
      }
    }
    if (eased) reslope(d.H, d.slope);
  }
}

const WAVY_ALL_SHORES = true;

/** Sides of a land whose coast was designed by its own biome; the shared coast leaves them alone. */
function designedSides(kind, spec) {
  // The shared coast now runs along every ocean side, designed shores included: it only ever lowers the land, so a
  // designed shore keeps its own beach where it sits deeper and gains bays and coves where the shared line bites in.
  if (WAVY_ALL_SHORES) return [];
  const out = [];
  if (spec.eastCoast || spec.eastShore) out.push('e');
  if (spec.northShore) out.push('n');
  if ((spec.jungle && spec.coast) || (spec.desert && spec.beach) || kind === 'silverrunRiver') out.push('s');
  return out;
}

/**
 * Natural coastlines on every edge of the built world that faces open ocean (see coast.js), then
 * seams re-matched so two lands always meet at the same height.
 */
function shapeCoasts(lands) {
  const built = new Set(TILES.filter((t) => t.built).map((t) => `${t.tx},${t.tz}`));
  const isOcean = (x, z) => !built.has(`${x},${z}`);
  const byTile = new Map();
  // Every land measures its shore from the same ocean squares (each ocean tile that touches the built world), so the
  // coastline is one continuous line across seams instead of each tile guessing from its own neighbours.
  const shared = [];
  if (WAVY_ALL_SHORES) {
    const seen = new Set();
    for (const t of TILES) {
      if (!t.built) continue;
      for (const r of oceanRectsFor(t.tx, t.tz, isOcean, [])) {
        const k = `${r.ox},${r.oz}`;
        if (seen.has(k)) continue;
        seen.add(k);
        shared.push(r);
      }
    }
  }
  const nearLand = (land, r) => {
    const dx = Math.max(r.x0 - (land.x0 + W), land.x0 - r.x1, 0);
    const dz = Math.max(r.z0 - (land.z0 + W), land.z0 - r.z1, 0);
    return Math.hypot(dx, dz) < 420;
  };
  for (const land of lands) {
    const tile = TILES.find((t) => t.kind === land.kind);
    if (!tile) continue;
    byTile.set(`${tile.tx},${tile.tz}`, land);
    const spec = SPECS[land.kind] || GILANTRE_SPECS[land.kind] || {};
    const own = oceanRectsFor(tile.tx, tile.tz, isOcean, designedSides(land.kind, spec));
    // Every land near the sea takes the shared set, inland neighbours included, so a bay that reaches a seam is cut on both sides.
    const rects = WAVY_ALL_SHORES ? shared.filter((r) => nearLand(land, r)) : own;
    if (!rects.length) continue;
    const style = spec.arctic ? 'arctic' : spec.volcanic ? 'volcanic' : spec.desert ? 'desert' : 'temperate';
    land.coastCells = shapeCoast(land, rects, style);
    land.coastStyle = style;
    // New beaches take the strand detail (driftwood, shells, beach rocks) like the northern shore's.
    const beach = land.data.coastBeach;
    const prev = land.detailBiome;
    if (beach) land.detailBiome = (lx, lz) => (lx >= 0 && lz >= 0 && lx < W && lz < W && beach[lz * W + lx] ? 'strand' : prev ? prev(lx, lz) : null);
  }
  // A seam's two border cells must agree; where the coast reached one side further, both take the lower.
  const touched = new Set();
  for (const [key, a] of byTile) {
    const [tx, tz] = key.split(',').map(Number);
    const east = byTile.get(`${tx + 1},${tz}`);
    const south = byTile.get(`${tx},${tz + 1}`);
    if (east && (a.coastCells || east.coastCells)) {
      for (let k = 0; k < W; k++) {
        const i = k * W + W - 1;
        const j = k * W;
        const m = Math.min(a.data.H[i], east.data.H[j]);
        if (a.data.H[i] !== m || east.data.H[j] !== m) {
          a.data.H[i] = m;
          east.data.H[j] = m;
          touched.add(a).add(east);
        }
      }
    }
    if (south && (a.coastCells || south.coastCells)) {
      for (let k = 0; k < W; k++) {
        const i = (W - 1) * W + k;
        const j = k;
        const m = Math.min(a.data.H[i], south.data.H[j]);
        if (a.data.H[i] !== m || south.data.H[j] !== m) {
          a.data.H[i] = m;
          south.data.H[j] = m;
          touched.add(a).add(south);
        }
      }
    }
  }
  for (const land of lands) if (land.coastCells || touched.has(land)) reslope(land.data.H, land.data.slope);
  easeSeams(lands);
}

export function sampleLands(lands, x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  for (const land of lands) {
    if (ix >= land.x0 && iz >= land.z0 && ix < land.x0 + W && iz < land.z0 + W) {
      return land.data.H[(iz - land.z0) * W + (ix - land.x0)];
    }
  }
  return null;
}

function campClear(spec, lx, lz) {
  if (!spec.camp) return false;
  const [cx, cz] = spec.camp;
  const dx = (lx - cx) / 16;
  const dz = (lz - cz) / 13;
  return dx * dx + dz * dz < 1;
}

/** Orc camp in the northwest of Brookside: spiked logs, hide huts, a standard. */
function dressOrcCamp(world, land) {
  const m = world.models;
  const spec = SPECS[land.kind];
  const [cx, cz] = spec.camp;
  const rx = 11.4;
  const rz = 8.6;
  const gate = Math.atan2(0.9, 0.55);
  const wx = land.x0 + cx + 0.5;
  const wz = land.z0 + cz + 0.5;
  world.orcCamp = { x: wx, z: wz, r: 16 };

  const drop = (parts, ox, oz, rot, scale, opts = {}) => {
    const x = land.x0 + cx + ox + 0.5;
    const z = land.z0 + cz + oz + 0.5;
    world.putAt(parts, x, z, rot, scale, opts);
    return { x, z };
  };

  const ring = (count, radX, radZ, scaleLo, scaleHi, collide) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const da = Math.atan2(Math.sin(a - gate), Math.cos(a - gate));
      if (Math.abs(da) < 0.2) continue;
      const ox = Math.sin(a) * radX;
      const oz = Math.cos(a) * radZ;
      const n = hash2(i, Math.round(radX), 54);
      const p = drop(m.orcSpikes[i % m.orcSpikes.length], ox, oz, a + (n - 0.5) * 0.4, 1, { scaleY: scaleLo + n * (scaleHi - scaleLo) });
      if (collide) {
        world.circle(p.x, p.z, 0.4);
        world.occupy(p.x, p.z, 0.55);
      }
    }
  };
  ring(52, rx, rz, 0.85, 1.45, true);
  ring(36, rx + 1.35, rz + 1.15, 0.5, 0.85, false);

  for (const s of [-1, 1]) {
    const a = gate + s * 0.22;
    const p = drop(m.orcSpikes[0], Math.sin(a) * rx, Math.cos(a) * rz, a, 1, { scaleY: 1.55 });
    world.circle(p.x, p.z, 0.42);
  }
  const lx = land.x0 + cx + Math.sin(gate) * rx + 0.5;
  const lz = land.z0 + cz + Math.cos(gate) * rz + 0.5;
  world.putAt(m.orcLintel, lx, lz, gate, 1.05, { y: world.heightAt(lx, lz) + 1.05 });

  const huts = [
    { parts: m.orcHuts[0], ox: -3.5, oz: -2.2, r: 1.85 },
    { parts: m.orcHuts[1], ox: 4.0, oz: -1.4, r: 1.45 },
    { parts: m.orcHuts[2], ox: -2.2, oz: 3.3, r: 1.45 },
    { parts: m.orcHuts[3], ox: 3.4, oz: 2.6, r: 1.25 },
  ];
  for (const h of huts) {
    const rot = Math.atan2(-h.ox, -h.oz);
    const p = drop(h.parts, h.ox, h.oz, rot, 1);
    world.circle(p.x, p.z, h.r);
    world.occupy(p.x, p.z, h.r + 0.3);
  }

  const fire = drop(m.orcFire, 0.2, 0.3, 0.4, 1.05);
  world.lightSpots.push({ x: fire.x, y: world.heightAt(fire.x, fire.z) + 0.9, z: fire.z, color: 0xff7a22 });
  world.occupy(fire.x, fire.z, 0.8);

  const banner = drop(m.orcBanner, -0.4, -5.6, gate, 1);
  world.circle(banner.x, banner.z, 0.35);
  world.occupy(banner.x, banner.z, 0.6);

  const totem = drop(m.orcTotem, Math.sin(gate) * (rx - 2.2), Math.cos(gate) * (rz - 1.8), gate + 0.4, 1);
  world.circle(totem.x, totem.z, 0.35);

  drop(m.orcRack, -5.2, 0.4, 0.6, 1);
  drop(m.orcHide, 5.4, 0.2, -0.8, 1);
  drop(m.orcBones[0], 1.4, -1.6, 0.2, 1.1);
  drop(m.orcBones[1], -1.2, 1.8, 1.1, 1);
  drop(m.crate[0], 4.6, -3.2, 0.5, 1.1);
  drop(m.barrel[0], -4.8, -4.2, 0.3, 1);

  for (let i = 0; i < 5; i++) {
    const a = gate + 2.2 + i * 0.7;
    const rad = 1.6 + (i % 2);
    drop(m.orcCross, Math.sin(a) * (rx + rad), Math.cos(a) * (rz + rad * 0.8), a, 0.9 + (i % 3) * 0.08);
  }

  for (const [ox, oz] of [[-6.2, -4.4], [6.4, -3.6], [-5.8, 4.6], [6.2, 4.2]]) {
    const p = drop(m.orcFire, ox, oz, ox, 0.55);
    world.lightSpots.push({ x: p.x, y: world.heightAt(p.x, p.z) + 0.55, z: p.z, color: 0xff8a3a });
  }
}

function dressSilverrun(world, land, spec) {
  const m = world.models;
  const data = land.data;
  const seed = spec.seed;
  const X = (lx) => land.x0 + lx + 0.5;
  const Z = (lz) => land.z0 + lz + 0.5;
  const nearRiver = (lx, lz, radius = 12) => spec.silverrunRiver
    && Math.abs(land.x0 + lx - silverrunRiverCenterX(land.z0 + lz)) < radius;
  const reserved = (lx, lz) => {
    const i = lz * W + lx;
    return data.pathMask[i] || data.zone[i] === ZONE.WATER || nearRiver(lx, lz, 9) || data.H[i] > 8.2;
  };

  if (land.kind === 'silverrunRiver') {
    const bridgeZ = Z(72);
    const bridgeWorldX = silverrunRiverCenterX(land.z0 + 72) + 0.5;
    const deckY = 2.5;
    world.forestBridge = {
      x: bridgeWorldX, z: bridgeZ, deckY, halfX: 10.5, halfZ: 4.5,
      contains(x, z) { return Math.abs(x - this.x) <= this.halfX && Math.abs(z - this.z) <= this.halfZ; },
    };
    world.putAt(m.forestBridge, bridgeWorldX, bridgeZ, 0, 1, { y: deckY - 3.75 });
    world.box(bridgeWorldX, bridgeZ - 3.75, 10.2, 0.2);
    world.box(bridgeWorldX, bridgeZ + 3.75, 10.2, 0.2);
  }

  // Ancient canopy giants rise above the mixed oak-and-pine understory.
  const giantTarget = land.kind === 'silverrunRiver' ? 8 : land.kind === 'silverrunWest' ? 10 : 11;
  let giants = 0;
  for (let n = 0; n < 420 && giants < giantTarget; n++) {
    const lx = 9 + Math.floor(hash2(n, 2, seed + 11) * (W - 18));
    const lz = 9 + Math.floor(hash2(n, 5, seed + 11) * (W - 18));
    if (reserved(lx, lz) || data.H[lz * W + lx] > 7.6 || hash2(n, 12, seed + 17) > silverrunEdgeDensity(land, lx, lz) || !world.free(X(lx), Z(lz), 2.2)) continue;
    const parts = m.giants[n % m.giants.length];
    const scale = 1.02 + hash2(n, 8, seed) * 0.28;
    world.putAt(parts, X(lx), Z(lz), hash2(n, 9, seed) * 6, scale);
    world.circle(X(lx), Z(lz), 0.65);
    world.occupy(X(lx), Z(lz), 2.1);
    world.treeDots.push({ x: X(lx), z: Z(lz) });
    giants++;
  }

  const treeTarget = land.kind === 'silverrunRiver' ? 82 : land.kind === 'silverrunWest' ? 90 : 96;
  let trees = 0;
  for (let n = 0; n < 900 && trees < treeTarget; n++) {
    const lx = 6 + Math.floor(hash2(n, 2, seed + 21) * (W - 12));
    const lz = 6 + Math.floor(hash2(n, 5, seed + 21) * (W - 12));
    const i = lz * W + lx;
    if (reserved(lx, lz) || data.H[i] < 1.25 || data.H[i] > 8.2 || data.zone[i] === ZONE.MOUNTAIN || hash2(n, 13, seed + 19) > silverrunEdgeDensity(land, lx, lz)) continue;
    if (!world.free(X(lx), Z(lz), 1.25)) continue;
    const roll = hash2(n, 8, seed + 31);
    let parts = m.oaks[n % m.oaks.length];
    if (roll < 0.42) parts = m.pines[n % m.pines.length];
    else if (roll > 0.91) parts = m.blossoms[n % m.blossoms.length];
    else if (roll > 0.82) parts = m.autumn[n % m.autumn.length];
    const scale = 0.9 + hash2(n, 9, seed + 41) * 0.38;
    if (world.overLedge(X(lx), Z(lz), 0.45 * scale)) continue;
    world.putAt(parts, X(lx), Z(lz), roll * 6, scale);
    world.circle(X(lx), Z(lz), 0.38);
    world.occupy(X(lx), Z(lz), 1.25);
    world.treeDots.push({ x: X(lx), z: Z(lz) });
    trees++;
  }

  // Layer the forest floor with ferns, flowers, berry shrubs and mushrooms.
  let coverCount = 0;
  const coverTarget = land.kind === 'silverrunRiver' ? 175 : 220;
  for (let n = 0; n < 2200 && coverCount < coverTarget; n++) {
    const lx = 3 + Math.floor(hash2(n, 3, seed + 51) * (W - 6));
    const lz = 3 + Math.floor(hash2(n, 7, seed + 51) * (W - 6));
    const i = lz * W + lx;
    if (reserved(lx, lz) || data.H[i] < 1.0 || data.H[i] > 8.5 || hash2(n, 14, seed + 23) > silverrunEdgeDensity(land, lx, lz)) continue;
    const roll = hash2(n, 4, seed + 61);
    let parts = m.tuftsForest[n % m.tuftsForest.length];
    if (roll > 0.72) parts = m.ferns[n % m.ferns.length];
    else if (roll > 0.52) parts = m.bushes[n % m.bushes.length];
    else if (roll > 0.42) parts = m.flowers[n % m.flowers.length];
    else if (roll > 0.34) parts = m.mushRed[n % m.mushRed.length];
    else if (roll > 0.30) parts = m.mushGlow[n % m.mushGlow.length];
    if (!world.free(X(lx), Z(lz), 0.38)) continue;
    const coverScale = 0.82 + hash2(n, 9, seed) * 0.42;
    if (world.overLedge(X(lx), Z(lz), 0.45 * coverScale)) continue;
    world.putAt(parts, X(lx), Z(lz), roll * 6, coverScale, { cover: true });
    coverCount++;
  }

  // Fallen trunks and old stumps break up the understory with larger natural forms.
  const debrisTarget = land.kind === 'silverrunRiver' ? 8 : 13;
  let debris = 0;
  for (let n = 0; n < 520 && debris < debrisTarget; n++) {
    const lx = 7 + Math.floor(hash2(n, 3, seed + 81) * (W - 14));
    const lz = 7 + Math.floor(hash2(n, 8, seed + 81) * (W - 14));
    const i = lz * W + lx;
    if (reserved(lx, lz) || data.H[i] < 1.1 || data.H[i] > 7.8 || hash2(n, 15, seed + 29) > silverrunEdgeDensity(land, lx, lz) || !world.free(X(lx), Z(lz), 1.35)) continue;
    const stump = hash2(n, 5, seed + 83) > 0.62;
    const parts = stump ? m.stumps[n % m.stumps.length] : m.logs[n % m.logs.length];
    const scale = 0.72 + hash2(n, 9, seed + 83) * 0.28;
    world.putAt(parts, X(lx), Z(lz), hash2(n, 4, seed + 83) * Math.PI * 2, scale);
    world.occupy(X(lx), Z(lz), 1.05);
    world.circle(X(lx), Z(lz), 0.55);
    debris++;
  }

  if (spec.silverrunRiver) {
    let reeds = 0;
    for (let z = 3; z < W - 3 && reeds < 44; z += 3) {
      for (let x = 3; x < W - 3 && reeds < 44; x += 3) {
        const i = z * W + x;
        if (data.zone[i] === ZONE.WATER || data.H[i] < 0.35 || data.H[i] > 2.8) continue;
        let wet = false;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (data.zone[(z + dz) * W + (x + dx)] === ZONE.WATER) wet = true;
        }
        if (!wet || data.pathMask[i] || !world.free(X(x), Z(z), 0.35)) continue;
        const reedScale = 0.95 + hash2(x, z, seed) * 0.35;
        if (world.overLedge(X(x), Z(z), 0.45 * reedScale)) continue;
        world.putAt(m.reeds[(x + z) % m.reeds.length], X(x), Z(z), 0, reedScale);
        reeds++;
      }
    }
  }

  for (let n = 0; n < 34; n++) {
    const lx = 5 + Math.floor(hash2(n, 2, seed + 71) * (W - 10));
    const lz = 5 + Math.floor(hash2(n, 6, seed + 71) * (W - 10));
    const i = lz * W + lx;
    if (reserved(lx, lz) || data.H[i] < 1.2 || data.H[i] > 10 || !world.free(X(lx), Z(lz), 0.8)) continue;
    const parts = data.H[i] > 6 ? m.boulders[n % m.boulders.length] : m.rocks[n % m.rocks.length];
    const rockScale = 0.8 + hash2(n, 4, seed) * 0.45;
    if (world.overLedge(X(lx), Z(lz), 0.45 * rockScale)) continue;
    world.putAt(parts, X(lx), Z(lz), n * 0.7, rockScale);
    world.occupy(X(lx), Z(lz), 0.9);
  }

  if (land.kind === 'silverrunPeak') {
    const sx = X(9);
    const sz = Z(83);
    world.putAt(m.boulders[0], sx, sz, 0.4, 0.72, { y: 29 });
    for (let n = 0; n < 7; n++) {
      const a = (n / 7) * Math.PI * 2;
      const lx = 9 + Math.cos(a) * 10.5;
      const lz = 78 + Math.sin(a) * 10.5;
      world.putAt(m.rocks[n % m.rocks.length], X(Math.round(lx)), Z(Math.round(lz)), a, 0.72, { y: 29 });
    }
  }
}

function dressLand(world, land) {
  if (typeof land.kind === 'string' && land.kind.startsWith('gilantre')) return;
  if (land.kind === 'falenstine') return; // dressed by dressFalenstine (src/world/falenstine.js)
  const m = world.models;
  const spec = SPECS[land.kind];
  const seed = spec.seed;
  if (spec.northForest) {
    const tile = TILES.find((t) => t.kind === land.kind);
    dressNorthForest(world, land, { ...spec, kind: land.kind, ox: land.x0, oz: land.z0, n: tile.n });
    return;
  }
  if (spec.silverrun) {
    dressSilverrun(world, land, spec);
    return;
  }
  const data = land.data;
  const trees = [];
  if (land.kind === 'brookside') dressOrcCamp(world, land);
  if (spec.eastCoast) {
    if (spec.arctic) {
      dressArctic(world, land, spec);
      dressFrozenCoast(world, land, spec);
    } else dressSeawind(world, land, spec);
    return;
  }
  if (spec.arctic) {
    dressArctic(world, land, spec);
    return;
  }
  if (spec.north) {
    dressNorthJungle(world, land, spec);
    return;
  }
  if (spec.elven) {
    dressElven(world, land, spec);
    return;
  }
  if (spec.jungle) {
    dressJungle(world, land, spec);
    return;
  }
  if (spec.volcanic) {
    dressVolcanic(world, land, spec);
    return;
  }
  if (spec.desert) {
    dressDesert(world, land, spec);
    return;
  }
  reserveLongacre(world, land);
  const place = (parts, lx, lz, rot, scale, opts) => {
    const x = land.x0 + lx + 0.5;
    const z = land.z0 + lz + 0.5;
    if (!world.free(x, z, (opts && opts.r) || 1.1)) return false;
    world.putAt(parts, x, z, rot, scale, opts);
    return true;
  };
  for (let n = 0; n < 90; n++) {
    const lx = 8 + Math.floor(hash2(n, 2, seed) * (W - 16));
    const lz = 8 + Math.floor(hash2(n, 5, seed) * (W - 16));
    const i = lz * W + lx;
    const h = data.H[i];
    if (data.pathMask[i] || h < 1.3 || h > 7.2) continue;
    if (campClear(spec, lx, lz)) continue;
    if (data.zone[i] === ZONE.WATER || data.zone[i] === ZONE.FARM) continue;
    if (hash2(n, 9, seed) > 0.38 + spec.forest) continue;
    const x = land.x0 + lx + 0.5;
    const z = land.z0 + lz + 0.5;
    if (!world.free(x, z, 1.6)) continue;
    const roll = hash2(n, 4, seed);
    let parts = m.oaks[n % m.oaks.length];
    if (land.kind === 'goldmead' && roll < 0.55) parts = m.pines[n % m.pines.length];
    else if (land.kind === 'harefield' && h > 5.4) parts = m.pines[n % m.pines.length];
    else if (roll > 0.72) parts = m.blossoms[n % m.blossoms.length];
    else if (roll > 0.58) parts = m.autumn[n % m.autumn.length];
    const s = 0.62 + hash2(n, 1, seed) * 0.28;
    world.putAt(parts, x, z, roll * 6, s);
    world.circle(x, z, 0.4);
    world.occupy(x, z, 1.3);
    world.treeDots.push({ x, z });
    trees.push(n);
    if (trees.length > (spec.forest > 0.5 ? 86 : 58)) break;
  }
  for (let n = 0; n < 40; n++) {
    const lx = 6 + Math.floor(hash2(n, 3, seed + 3) * (W - 12));
    const lz = 6 + Math.floor(hash2(n, 8, seed + 3) * (W - 12));
    const i = lz * W + lx;
    const h = data.H[i];
    if (data.pathMask[i] || h < 2.2 || h > 9) continue;
    if (campClear(spec, lx, lz)) continue;
    if (!place(h > 6 ? m.boulders[n % m.boulders.length] : m.rocks[n % m.rocks.length], lx, lz, n, h > 6 ? 0.9 : 0.7, { r: 1 })) continue;
    world.circle(land.x0 + lx + 0.5, land.z0 + lz + 0.5, h > 6 ? 0.7 : 0.4);
    world.occupy(land.x0 + lx + 0.5, land.z0 + lz + 0.5, 0.8);
  }
  for (let n = 0; n < 110; n++) {
    const lx = 4 + Math.floor(hash2(n, 1, seed + 7) * (W - 8));
    const lz = 4 + Math.floor(hash2(n, 6, seed + 7) * (W - 8));
    const i = lz * W + lx;
    const h = data.H[i];
    if (data.pathMask[i] || h < 1.2 || h > 6.5) continue;
    if (campClear(spec, lx, lz)) continue;
    if (data.zone[i] === ZONE.WATER || data.zone[i] === ZONE.MOUNTAIN) continue;
    const x = land.x0 + lx + 0.5;
    const z = land.z0 + lz + 0.5;
    if (!world.free(x, z, 0.5)) continue;
    const roll = hash2(n, 4, seed + 7);
    const gold = land.kind === 'goldmead' || land.kind === 'hayfield' || land.kind === 'northleas';
    const parts = roll > 0.78 ? m.bushes[n % m.bushes.length] : roll > 0.45 ? m.flowers[n % m.flowers.length] : gold ? m.tuftsGold[n % m.tuftsGold.length] : m.tufts[n % m.tufts.length];
    world.putAt(parts, x, z, roll * 6, roll > 0.78 ? 0.85 : 1, { cover: roll <= 0.78 });
    if (roll > 0.78) world.occupy(x, z, 0.6);
  }
  if (spec.pond || spec.brook || spec.ponds?.length || spec.brooks?.length) {
    for (let z = 2; z < W - 2; z += 3) {
      for (let x = 2; x < W - 2; x += 3) {
        if (data.zone[z * W + x] === ZONE.WATER) continue;
        let wet = false;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (data.zone[(z + dz) * W + (x + dx)] === ZONE.WATER) wet = true;
        }
        if (!wet || hash2(x, z, seed) < 0.55) continue;
        const wx = land.x0 + x + 0.5;
        const wz = land.z0 + z + 0.5;
        if (world.free(wx, wz, 0.4)) world.putAt(m.reeds[(x + z) % m.reeds.length], wx, wz, z * 0.2, 1);
      }
    }
  }
  if (land.kind === 'longacre') buildLongacre(world, land);
  if (land.kind === 'goldmead') {
    const [cx, cz, cr] = spec.clearing;
    let extra = 0;
    for (let lz = 14; lz < W - 14 && extra < 70; lz += 6) {
      for (let lx = 14; lx < W - 14 && extra < 70; lx += 6) {
        if (hash2(lx, lz, seed + 12) < 0.42) continue;
        if (Math.hypot(lx - cx, lz - cz) < cr - 2) continue;
        const i = lz * W + lx;
        const h = data.H[i];
        if (data.pathMask[i] || h < 1.4 || h > 6.8) continue;
        const parts = hash2(lx, lz, 3) > 0.5 ? m.pines[(lx + lz) % m.pines.length] : m.oaks[(lx + lz) % m.oaks.length];
        const x = land.x0 + lx + 0.5;
        const z = land.z0 + lz + 0.5;
        if (!world.free(x, z, 1.5)) continue;
        world.putAt(parts, x, z, hash2(lx, lz, 8) * 6, 0.7 + hash2(lx, lz, 4) * 0.25);
        world.circle(x, z, 0.35);
        world.occupy(x, z, 1.15);
        world.treeDots.push({ x, z });
        extra++;
      }
    }
  }
  if (land.kind === 'hayfield') {
    for (let n = 0; n < 22; n++) {
      const lx = 26 + Math.floor(hash2(n, 2, seed + 4) * 90);
      const lz = 26 + Math.floor(hash2(n, 9, seed + 4) * 90);
      const i = lz * W + lx;
      if (data.pathMask[i] || data.H[i] < 1.5 || data.H[i] > 5) continue;
      if (place(m.hay, lx, lz, n * 0.5, 1.05, { r: 0.9 })) {
        world.circle(land.x0 + lx + 0.5, land.z0 + lz + 0.5, 0.45);
      }
    }
  }
}

function reserveLongacre(world, land) {
  if (land.kind !== 'longacre') return;
  for (const farm of LONGACRE_FARMS) {
    for (let x = farm.yard.x0; x <= farm.yard.x1; x += 4) {
      for (let z = farm.yard.z0; z <= farm.yard.z1; z += 4) world.occupy(land.x0 + x, land.z0 + z, 3);
    }
  }
}

function fenceRect(world, x0, z0, x1, z1, gate) {
  const g = 2.6;
  const gap = (side) => {
    if (gate.side !== side) return [];
    if (side === 'n' || side === 's') {
      const z = side === 'n' ? z0 : z1;
      return [[gate.at - g / 2, gate.at + g / 2, z - 0.7, z + 0.7]];
    }
    const x = side === 'w' ? x0 : x1;
    return [[x - 0.7, x + 0.7, gate.at - g / 2, gate.at + g / 2]];
  };
  world.fenceLine(x0, z0, x1, z0, gap('n'));
  world.fenceLine(x1, z0, x1, z1, gap('e'));
  world.fenceLine(x1, z1, x0, z1, gap('s'));
  world.fenceLine(x0, z1, x0, z0, gap('w'));
}

function buildLongacre(world, land) {
  const m = world.models;
  const X = (lx) => land.x0 + lx;
  const Z = (lz) => land.z0 + lz;
  world.farms = [];
  world.farmMarks = [];
  world.chickenNests = [];
  if (!world.npcSpots) world.npcSpots = {};
  for (const farm of LONGACRE_FARMS) {
    const house = buildHouse({ ...farm.house, wh: 22, pitch: 1.05, chimney: true, flowers: true });
    const barn = buildHouse({ ...farm.barn, wh: 18, pitch: 0.72, chimney: false, flowers: false, bigDoor: true });
    const hx = X(farm.house.x);
    const hz = Z(farm.house.z);
    const bx = X(farm.barn.x);
    const bz = Z(farm.barn.z);
    world.putAt(house, hx, hz, farm.house.rot, 1);
    world.putAt(barn, bx, bz, farm.barn.rot, 1);
    world.box(hx, hz, farm.house.w * 0.42, farm.house.d * 0.42);
    world.box(bx, bz, farm.barn.w * 0.42, farm.barn.d * 0.42);
    const pen = {
      x0: X(farm.pen.x0),
      z0: Z(farm.pen.z0),
      x1: X(farm.pen.x1),
      z1: Z(farm.pen.z1),
    };
    const gateAt = farm.gate === 'n' || farm.gate === 's' ? (pen.x0 + pen.x1) / 2 : (pen.z0 + pen.z1) / 2;
    fenceRect(world, pen.x0, pen.z0, pen.x1, pen.z1, { side: farm.gate, at: gateAt });
    // The same pen and nests World 1 runs its hens in (src/data/chickens.js).
    const bounds = penBounds(pen);
    // Wend Farm's cows are World 1's too: its herd is in src/data/cows.js.
    if (farm.animals === 'chicken') {
      for (const spot of penSpots(bounds, farm.herd, 4)) world.chickenNests.push({ x: spot.x, z: spot.z, pen: bounds });
    }
    for (let x = farm.yard.x0 + 2; x < farm.yard.x1 - 1; x += 1.4) {
      for (let z = farm.yard.z0 + 2; z < farm.pen.z0 - 1.2; z += 1.5) {
        if (Math.abs(x - farm.lane.x0) < 2.2) continue;
        if (Math.hypot(x - farm.house.x, z - farm.house.z) < 4.2) continue;
        if (Math.hypot(x - farm.barn.x, z - farm.barn.z) < 5) continue;
        const wx = X(x);
        const wz = Z(z);
        const ripe = hash2(Math.floor(x), Math.floor(z), farm.house.seed) > 0.25;
        const list = ripe ? m.wheat : m.wheatGreen;
        world.putAt(list[(x + z) % list.length | 0], wx, wz, ((x + z) % 4) * (Math.PI / 2), 1, { cover: true });
      }
    }
    world.putAt(m.scarecrow, X((farm.pen.x0 + farm.pen.x1) / 2), Z(farm.pen.z0 - 2.2), 0.4, 1.3);
    world.putAt(m.hay, bx + 3.2, bz + 1.4, 0.5, 1.35);
    world.circle(bx + 3.2, bz + 1.4, 0.55);
    world.putAt(m.hay, bx + 4.3, bz + 2.2, 1.2, 1.15);
    world.circle(bx + 4.3, bz + 2.2, 0.45);
    const roam = [
      { x0: X(farm.yard.x0 + 2), z0: Z(farm.yard.z0 + 2), x1: X(farm.yard.x1 - 2), z1: Z(farm.pen.z0 - 1.5) },
      { x0: X(farm.lane.x0 - 1.4), z0: Z(Math.min(farm.lane.z0, farm.lane.z1)), x1: X(farm.lane.x0 + 1.4), z1: Z(Math.max(farm.lane.z0, farm.lane.z1)) },
    ];
    world.npcSpots[farm.id] = { x: hx + 1.2, z: hz + farm.house.d * 0.55 + 1.4 };
    world.farmMarks.push({ name: farm.name, x: hx, z: hz });
    world.farms.push({
      id: farm.id,
      name: farm.name,
      farmer: farm.farmer,
      animals: farm.animals,
      look: farm.look,
      lines: farm.lines,
      roam,
      yaw: 0,
    });
  }
}

export function dressRing(world) {
  for (const land of world.lands || []) {
    if (land.role === 'ring') dressLand(world, land);
  }
  finishJungle(world);
  dressGilantre(world);
}
