import { placeRuneGate } from './runeGate.js';
import { fbm, hash2, lerp, clamp, smoothstep } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { W, ZONE } from './terrain.js';
import { ROAD_HALF, TRAIL_HALF, drift, lineDist, roundCorners, valeRoadX } from './trailShape.js';

/** Southford sits on the south edge of Oakhollow. World z = local z + SOUTH_Z. */
export const SOUTH_Z = W;

/** Walk-in point, at the foot of the eastern bluff. The cave realm starts here. */
export const CAVE_MOUTH = { x: 104, z: SOUTH_Z + 44 };
/** The mouth is cut to the valley floor; sampling the surrounding bluff lifts the entrance gate above the approach. */
export const CAVE_MOUTH_Y = 3.2;
/** Where the hunter stands again after leaving the den. */
export const CAVE_OUTSIDE = { x: 96, z: SOUTH_Z + 44 };

const ROAD_X = 60;

function distToSeg(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const t = clamp(((px - ax) * abx + (pz - az) * abz) / (abx * abx + abz * abz || 1), 0, 1);
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

/**
 * Cut a walkable road through the mountain ring on Oakhollow's south edge.
 * The river notch stays wet. The road, just east of it, slopes gently up to
 * the height Southford continues.
 */
export function openSouthPass(data) {
  const { H, zone, top, tint, pathMask, slope, forest } = data;
  for (let z = 114; z < W; z++) {
    const fade = smoothstep(114, 122, z);
    const along = clamp((z - 114) / (W - 1 - 114), 0, 1);
    const floor = Math.round((2.2 + along * 1.0) * 2) / 2;
    for (let x = 44; x <= 78; x++) {
      if (x >= 33 && x <= 43) continue;
      const i = z * W + x;
      const bank = Math.abs(x - ROAD_X);
      const want = bank <= 6 ? floor : floor + (bank - 6) * 0.7;
      const next = lerp(H[i], Math.min(H[i], want), fade);
      H[i] = Math.round(next * 2) / 2;
      const south = z >= 128;
      // The road itself is a made road's width down the middle of the cut, swaying a little; it ends square on
      // the vale road at the border.
      const onRoad = Math.abs(x - ROAD_X - drift(z - 114, 5.3, 1.4, W - 1 - 114)) <= ROAD_HALF;
      if (!onRoad) pathMask[i] = 0;
      if (onRoad) {
        pathMask[i] = 1;
        top[i] = TILE.PATH;
        zone[i] = south ? ZONE.SOUTH : ZONE.FIELD;
        forest[i] = 0;
        tint[i * 3] = 1;
        tint[i * 3 + 1] = 0.97;
        tint[i * 3 + 2] = 0.86;
      } else if (H[i] < 7.5) {
        top[i] = TILE.GRASS;
        zone[i] = south ? ZONE.SOUTH : ZONE.FIELD;
        forest[i] = 0.04;
        tint[i * 3] = 0.86;
        tint[i * 3 + 1] = 1;
        tint[i * 3 + 2] = 0.72;
      } else {
        top[i] = TILE.STONE;
        zone[i] = ZONE.MOUNTAIN;
        forest[i] = 0;
        tint[i * 3] = 0.92;
        tint[i * 3 + 1] = 0.93;
        tint[i * 3 + 2] = 0.98;
      }
    }
  }
  reslope(H, slope, 112, W - 1, 40, 82);
}

function reslope(H, slope, z0, z1, x0, x1) {
  for (let z = z0; z <= z1; z++) {
    for (let x = x0; x <= x1; x++) {
      const i = z * W + x;
      const h = H[i];
      let s = 0;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= W) continue;
        s = Math.max(s, Math.abs(H[nz * W + nx] - h));
      }
      slope[i] = s;
    }
  }
}

/** Hills and hollows scattered through the vale. [x, z, radius, height]. */
const KNOLLS = [
  [18, 62, 9, 7],
  [24, 98, 8, 6],
  [46, 112, 7, 5],
  [74, 100, 6, 4.5],
  [84, 78, 7, 5],
  [96, 118, 8, 6.5],
  [122, 72, 10, 8],
  [130, 108, 8, 6],
  [52, 78, 5, -1.8],
  [108, 96, 6, -1.6],
  [28, 80, 4, -1.2],
  [70, 64, 4, 2.2],
];

function relief(x, z) {
  const broad = fbm(x * 0.032, z * 0.03, 65, 4);
  const mid = fbm(x * 0.085 + 4.2, z * 0.078, 21, 3);
  const fine = fbm(x * 0.17, z * 0.16, 7, 2);
  let h = (broad - 0.4) * 4.6 + (mid - 0.5) * 2.1 + (fine - 0.5) * 0.9;
  for (const [cx, cz, r, amp] of KNOLLS) {
    const d = Math.hypot(x - cx, z - cz) / r;
    if (d < 1) h += amp * (1 - d) * (1 - d);
  }
  return h;
}

function wildHeight(x, z) {
  const bluffD = Math.hypot(x - 112, z - 44);
  const bluffN = fbm(x * 0.18, z * 0.18, 44, 2);
  const bluffR = 14.2 + (bluffN - 0.5) * 5;
  let h = 3.05 + relief(x, z);
  if (bluffD < bluffR) {
    const t = bluffD / bluffR;
    h = Math.max(h, lerp(10.2 + bluffN * 3, 4.4, t * t));
  }
  return Math.max(0.2, h);
}

/** The two fords: the old one below the pass, and one where the lane from Longacre comes to the river. */
const FORDS = [[24, 40], [79, 93]];
const fordAt = (z) => FORDS.find(([a, b]) => z >= a && z <= b);

function riverHeight(z) {
  const f = fordAt(z);
  if (f) {
    const edge = Math.min(z - f[0], f[1] - z) / 4;
    return lerp(0, 1.2, clamp(edge, 0, 1));
  }
  return 0;
}

/** The river's banks at row z: [west, east]. They wander a cell or two, so the river is not a ruled canal. */
function riverBanks(z) {
  const sway = Math.sin(z * 0.11 + 0.8) * 1.6 + Math.sin(z * 0.27 + 2.1) * 0.8;
  const girth = Math.sin(z * 0.19 + 4.0) * 0.9;
  // The first rows hold Oakhollow's river mouth, and the fords keep their full width.
  const k = smoothstep(4, 16, z) * (fordAt(z) ? 0.35 : 1);
  // It comes out of Oakhollow's pass at that river's own width and opens out over the first rows.
  const half = lerp(2.4, 4, smoothstep(2, 22, z));
  return [38 - half + (sway - girth) * k, 38 + half + (sway + girth) * k];
}

/** The lanes that leave the vale road: to the cave, west over the lower ford to Longacre, east to Hayfield. */
const CAVE_LANE = roundCorners([[60, 36], [74, 37], [88, 41], [100, 42]]);
const WEST_LANE = roundCorners([[0, 86], [22, 86], [30, 85.5], [46, 86], [54, 85], [60, 84]]);
const EAST_LANE = roundCorners([[143, 92], [121, 92], [104, 90.5], [84, 88.5], [70, 89], [60, 90]]);
const onLane = (x, z) => lineDist(x, z, WEST_LANE) <= TRAIL_HALF || lineDist(x, z, EAST_LANE) <= TRAIL_HALF;

/** Local Southford height and surface, before it is blended into Oakhollow's edge. */
function valley(x, z) {
  const inCut = x >= 88 && x <= 106 && z >= 37 && z <= 48;
  const cavePath = distToSeg(x, z, 60, 36, 100, 42) <= 4.6;
  // The cut the vale road runs in: level ground from the pass down to the south rim.
  const onRoad = Math.abs(x - ROAD_X) <= 5 && z <= 100;
  const ford = !!fordAt(z);
  const [bw, be] = riverBanks(z);

  if (x >= bw && x <= be) {
    const h = riverHeight(z);
    if (h < 0.35) {
      // Both crossing lanes keep their original ford height.
      const inset = Math.min(x - bw, be - x);
      const shelf = ford ? 0 : smoothstep(0.4, 3.4, inset);
      return { h: h - 1.25 * shelf, kind: 'water' };
    }
    // Only the lane's own line over the lower ford is shingle road; the rest of that bar is bare shingle.
    return { h, kind: lineDist(x, z, WEST_LANE) <= TRAIL_HALF + 1 ? 'ford' : 'shingle' };
  }
  if (inCut || cavePath || onRoad) {
    // The level floor stays; the road and lanes drawn on it are their own width, and the yard at the cave
    // mouth is a worn oval rather than the whole cut.
    const road = onRoad && Math.abs(x - valeRoadX(z)) <= ROAD_HALF;
    const lane = lineDist(x, z, CAVE_LANE) <= TRAIL_HALF;
    const yard = ((x - 97) / 9.5) ** 2 + ((z - 42.5) / 6) ** 2 <= 1;
    return { h: 3.2, kind: road || lane || yard || onLane(x, z) ? 'path' : 'verge' };
  }
  let out;
  if (ford && x >= bw - 6 && x < bw) {
    const u = (bw - x) / 6;
    out = { h: lerp(1.2, wildHeight(x, z), u), kind: 'grass' };
  } else if (x > be && x < be + 10) {
    const wet = riverHeight(z);
    const land = wildHeight(x, z);
    const capped = Math.min(land, wet + (x - be) * 0.7);
    out = { h: lerp(wet, capped, (x - be) / 10), kind: 'grass' };
  } else {
    const h = wildHeight(x, z);
    out = { h, kind: h >= 8 ? 'stone' : h < 0.35 ? 'water' : 'grass' };
  }
  // The side lanes follow the ground they cross (graded afterwards so no step is too high to walk).
  if (out.kind !== 'water' && onLane(x, z)) out.kind = 'lane';
  return out;
}

function paintCell(data, i, h, kind, x, z) {
  const { zone, top, tint, pathMask, forest } = data;
  if (kind === 'water' || h < 0.35) {
    zone[i] = ZONE.WATER;
    top[i] = TILE.SAND;
    tint[i * 3] = 0.72;
    tint[i * 3 + 1] = 0.86;
    tint[i * 3 + 2] = 1;
    return;
  }
  if (kind === 'shingle') {
    zone[i] = ZONE.SOUTH;
    top[i] = TILE.GRAVEL;
    forest[i] = 0;
    tint[i * 3] = 0.98;
    tint[i * 3 + 1] = 0.94;
    tint[i * 3 + 2] = 0.86;
    return;
  }
  if (kind === 'lane') kind = 'path';
  if (kind === 'verge') kind = 'grass';
  if (kind === 'path' || kind === 'ford') {
    pathMask[i] = 1;
    zone[i] = ZONE.SOUTH;
    top[i] = kind === 'ford' ? TILE.GRAVEL : TILE.PATH;
    forest[i] = 0;
    tint[i * 3] = 1;
    tint[i * 3 + 1] = kind === 'ford' ? 0.94 : 0.97;
    tint[i * 3 + 2] = kind === 'ford' ? 0.84 : 0.86;
    return;
  }
  if (kind === 'stone' || h >= 8) {
    zone[i] = ZONE.MOUNTAIN;
    top[i] = TILE.STONE;
    forest[i] = 0;
    tint[i * 3] = 0.9;
    tint[i * 3 + 1] = 0.91;
    tint[i * 3 + 2] = 0.96;
    return;
  }
  const n = fbm(x * 0.06, z * 0.06, 3, 2);
  const rocky = n < 0.22 && h > 4;
  zone[i] = h >= 8 ? ZONE.MOUNTAIN : ZONE.SOUTH;
  top[i] = rocky ? TILE.GRAVEL : n > 0.68 && h < 5.5 && h > 1.4 ? TILE.FLOWER_GRASS : h > 6.5 ? TILE.MOSS_STONE : TILE.GRASS;
  forest[i] = clamp(0.05 + n * 0.35, 0, 0.5);
  tint[i * 3] = 0.7 + n * 0.28;
  tint[i * 3 + 1] = 0.86 + (1 - n) * 0.2;
  tint[i * 3 + 2] = 0.52 + n * 0.22;
}

/**
 * Southford's heightmap. Row 0 is an exact copy of Oakhollow's south edge
 * so the two meshes share a height.
 */
export function generateSouthford(northRow) {
  const data = {
    H: new Float32Array(W * W),
    zone: new Uint8Array(W * W),
    top: new Uint8Array(W * W),
    tint: new Float32Array(W * W * 3),
    pathMask: new Float32Array(W * W),
    slope: new Float32Array(W * W),
    forest: new Float32Array(W * W),
  };
  for (let z = 0; z < W; z++) {
    const blend = z === 0 ? 0 : smoothstep(0, 14, z);
    for (let x = 0; x < W; x++) {
      const spec = valley(x, z);
      const h = z === 0 ? northRow[x] : Math.round(lerp(northRow[x], spec.h, blend) * 2) / 2;
      data.H[z * W + x] = h;
      const kind = z === 0 ? kindFromEdge(h, spec.kind) : spec.kind;
      paintCell(data, z * W + x, h, kind, x, z);
    }
  }
  // Keep the road and the cave approach at the valley floor once the blend has settled.
  for (let z = 10; z < W; z++) {
    for (let x = 0; x < W; x++) {
      const spec = valley(x, z);
      if (spec.kind !== 'path' && spec.kind !== 'ford' && spec.kind !== 'verge' && spec.kind !== 'shingle') continue;
      const i = z * W + x;
      data.H[i] = Math.round(spec.h * 2) / 2;
      paintCell(data, i, data.H[i], spec.kind, x, z);
    }
  }
  gradeLanes(data);
  reslope(data.H, data.slope, 0, W - 1, 0, W - 1);
  return data;
}

/**
 * The side lanes cross open ground, so they take its height; this eases each lane cell toward the middle height
 * of the lane cells round it until nothing on a lane is too high a step to walk.
 */
function gradeLanes(data) {
  const { H, pathMask } = data;
  const on = (x, z) => x > 0 && z > 0 && x < W - 1 && z < W - 1 && pathMask[z * W + x] > 0 && onLane(x, z);
  for (let pass = 0; pass < 4; pass++) {
    const next = Float32Array.from(H);
    for (let z = 1; z < W - 1; z++) {
      for (let x = 1; x < W - 1; x++) {
        if (!on(x, z)) continue;
        const v = [];
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && pathMask[(z + dz) * W + x + dx] > 0) v.push(H[(z + dz) * W + x + dx]);
        if (!v.length) continue;
        v.sort((a, b) => a - b);
        next[z * W + x] = Math.round(lerp(H[z * W + x], v[(v.length / 2) | 0], 0.7) * 2) / 2;
      }
    }
    H.set(next);
  }
}

function kindFromEdge(h, want) {
  if (h < 0.35) return 'water';
  if (want === 'verge' || want === 'lane' || want === 'shingle') return 'grass';
  if (want === 'path' || want === 'ford') return want;
  if (h >= 8) return 'stone';
  return 'grass';
}

function onSouthPath(world, x, z) {
  const lx = clamp(Math.floor(x), 0, W - 1);
  const lz = Math.floor(z - SOUTH_Z);
  if (lz < 0 || lz >= W) return false;
  return world.south.pathMask[lz * W + lx] > 0;
}

/** Trees, the ford, and the cave mouth. Called after height queries know about Southford. */
export function dressSouthford(world) {
  const m = world.models;
  const treeOf = (n, h) => {
    const r = hash2(n, 9, 11);
    if (h > 6.2) return m.pines[n % m.pines.length];
    if (r > 0.82) return m.blossoms[n % m.blossoms.length];
    if (r > 0.68) return m.autumn[n % m.autumn.length];
    if (r > 0.55) return m.teal[n % m.teal.length];
    return m.oaks[n % m.oaks.length];
  };
  for (let n = 0; n < 78; n++) {
    const x = 12 + hash2(n, 2, 11) * 118;
    const z = SOUTH_Z + 8 + hash2(n, 5, 11) * 118;
    const h = world.heightAt(x, z);
    if (h < 1.3 || h > 7.4) continue;
    if (onSouthPath(world, x, z)) continue;
    if (Math.hypot(x - CAVE_MOUTH.x, z - CAVE_MOUTH.z) < 9) continue;
    if (!world.free(x, z, 1.7)) continue;
    const s = 0.58 + hash2(n, 4, 11) * 0.28;
    world.putAt(treeOf(n, h), x, z, hash2(n, 1, 11) * 6, s);
    world.circle(x, z, 0.42);
    world.occupy(x, z, 1.35);
    world.treeDots.push({ x, z });
  }
  for (let n = 0; n < 36; n++) {
    const x = 10 + hash2(n, 3, 21) * 122;
    const z = SOUTH_Z + 6 + hash2(n, 8, 21) * 124;
    const h = world.heightAt(x, z);
    if (h < 2.4 || h > 9.5) continue;
    if (onSouthPath(world, x, z)) continue;
    if (Math.hypot(x - CAVE_MOUTH.x, z - CAVE_MOUTH.z) < 7) continue;
    if (!world.free(x, z, 1.1)) continue;
    const big = h > 6.5 && hash2(n, 6, 21) > 0.62;
    const parts = big ? m.boulders[n % m.boulders.length] : m.rocks[n % m.rocks.length];
    world.putAt(parts, x, z, n * 0.7, (big ? 0.85 : 0.55) + hash2(n, 2, 21) * 0.45);
    world.circle(x, z, big ? 0.8 : 0.4);
    world.occupy(x, z, big ? 1.3 : 0.8);
  }
  for (let n = 0; n < 70; n++) {
    const x = 14 + hash2(n, 1, 31) * 112;
    const z = SOUTH_Z + 10 + hash2(n, 4, 31) * 110;
    const h = world.heightAt(x, z);
    if (h < 1.6 || h > 5.8) continue;
    if (onSouthPath(world, x, z)) continue;
    if (!world.free(x, z, 0.6)) continue;
    if (world.overLedge(x, z, 0.45)) continue;
    const roll = hash2(n, 7, 31);
    const parts = roll > 0.72 ? m.bushes[n % m.bushes.length] : roll > 0.4 ? m.flowers[n % m.flowers.length] : m.tufts[n % m.tufts.length];
    world.putAt(parts, x, z, roll * 6, roll > 0.72 ? 0.85 : 1, { cover: roll <= 0.72 });
  }
  for (let z = SOUTH_Z + 4; z < SOUTH_Z + 100; z += 3) {
    for (const x of [32, 44]) {
      if (world.heightAt(x, z) > 1.4) continue;
      if ((world.fishSpots || []).some((f) => f.site === 'river' && Math.hypot(f.standX - x, f.standZ - z) < 2.4)) continue;
      world.putAt(m.reeds[z % m.reeds.length], x, z, z * 0.2, 1);
    }
  }
  const fordZ = SOUTH_Z + 32;
  world.putAt(m.logs[0], 38, fordZ, Math.PI / 2, 0.7, { y: 1.15 });
  world.putAt(m.logs[1], 38, fordZ + 1.1, Math.PI / 2, 0.65, { y: 1.2 });

  placeRuneGate(world, { name: 'darksycle-gate', x: CAVE_MOUTH.x, y: CAVE_MOUTH_Y, z: CAVE_MOUTH.z, yaw: -Math.PI / 2 });
  world.torch(CAVE_MOUTH.x - 2.8, CAVE_MOUTH.z - 4.6, 0xb25cff, m.torchPurple);
  world.torch(CAVE_MOUTH.x - 2.8, CAVE_MOUTH.z + 4.6, 0xb25cff, m.torchPurple);
  world.putAt(m.crystals[0], CAVE_MOUTH.x + 3.2, CAVE_MOUTH.z - 3.4, 0.4, 1.1);
  world.putAt(m.crystals[1], CAVE_MOUTH.x + 2.4, CAVE_MOUTH.z + 3.6, 1.2, 0.9);
  world.circle(CAVE_MOUTH.x + 3.2, CAVE_MOUTH.z - 3.4, 0.45);
  world.circle(CAVE_MOUTH.x + 2.4, CAVE_MOUTH.z + 3.6, 0.4);
}
