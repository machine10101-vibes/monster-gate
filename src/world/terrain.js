import * as THREE from 'three';
import { fbm, hash2, smoothstep, lerp, clamp, valueNoise } from '../engine/voxel.js';
import { TILE, tileUV } from '../engine/materials.js';
import { FACE, landMaterial, topLayer, wallFace, wallLayer } from '../engine/ground.js';
import { shiftAt } from './relax.js';
import { STARTER } from './tiles.js';

export const W = 144;
/** How far a terrace wall runs past an outer corner so neighbouring walls meet (walls sit 0.04 out). */
export const CORNER_LAP = 0.05;
export const CENTER = { x: 72, z: 72 };
export const TOWN = { x: 72, z: 76 };
export const GUILD = { x: 72, z: 67 };
export const GATE = { x: 72, z: 33 };
export const WATER_Y = 0.35;
/** Water mesh Y. Shore sand lerps to ~0.3, so the pool sits just under the beach instead of a raised slab. */
export const WATER_SURFACE = 0.28;
// Hunter hips are 29 voxels (0.87 units) above the soles. Stop at the belt.
export const MAX_WADE_DEPTH = 0.90;
export const PLAY_RADIUS = 52;
export const FARM = { x0: 90, z0: 84, x1: 108, z1: 99 };
export const MINE = { x: 98, z: 66, pitR: 5.5, rimR: 10.5, blend: 5.5, rimH: 3, floorH: 1, rampX0: 88, rampHW: 1.5 };
export const LAKE = { x: 54, z: 101, rx: 8.5, rz: 6.2 };
export const DOCK = { x0: 54.9, x1: 66, z: 101, hw: 1.2, y: 1 };

export const PATHS = {
  // The south road bends down into the pass beside the river (x 60), where the vale road takes it on.
  south: [[72, 82], [72, 90], [75, 100], [70, 108], [63, 114], [60, 122]],
  gate: [[80, 72], [85, 66], [85, 57], [80, 49], [75, 42], [72, 37]],
  // Round the north side of Tobin's fence to the east pass, with a spur to the farm gate.
  east: [[80, 78], [90, 80.4], [104, 81], [113.5, 83], [116, 89], [118, 94]],
  farm: [[83, 78.8], [84.5, 85], [88.6, 89.3]],
  west: [[64, 78], [54, 80], [46, 84]],
  // On to the ford and the west pass.
  forestWest: [[64, 72], [55, 66], [48, 61], [44, 63.5]],
  mine: [[85, 66], [88.5, 66]],
  lake: [[74.5, 97], [70, 99.5], [66.5, 101]],
};

export const RIVER = [
  [34, 41], [27, 52], [34, 63], [29, 76], [38, 90], [32, 104], [42, 118], [38, 144],
];
export const POND = { x: 34, z: 42, r: 7.5 };

export const ZONE = { FIELD: 0, FOREST: 1, MOUNTAIN: 2, TOWN: 3, WATER: 4, FARM: 5, GATE: 6, MINE: 7, LAKE: 8, SOUTH: 9 };

function segDist(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const t = clamp(((px - ax) * abx + (pz - az) * abz) / (abx * abx + abz * abz), 0, 1);
  const dx = px - (ax + abx * t);
  const dz = pz - (az + abz * t);
  return Math.hypot(dx, dz);
}

export function polyDist(px, pz, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    best = Math.min(best, segDist(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  }
  return best;
}

function smoothPath(pts, subdiv = 6) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < subdiv; s++) {
      const t = s / subdiv;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export const SMOOTH_PATHS = Object.fromEntries(Object.entries(PATHS).map(([k, v]) => [k, smoothPath(v)]));
export const SMOOTH_RIVER = smoothPath(RIVER, 8);

/**
 * Build the height data for one world tile.
 * Oakhollow is the starter tile. Southford and the ring around Oakhollow
 * are built beside it. The other tiles stay mapped until they are built.
 */
export function generateTile(tile = STARTER) {
  if (tile?.kind === 'oakhollow') return generateWorld();
  return null;
}

export function generateWorld() {
  const H = new Float32Array(W * W);
  const zone = new Uint8Array(W * W);
  const top = new Uint8Array(W * W);
  const tint = new Float32Array(W * W * 3);
  const pathMask = new Float32Array(W * W);
  const slope = new Float32Array(W * W);
  const forest = new Float32Array(W * W);
  const rampFlag = new Uint8Array(W * W);
  const mineRel = new Uint8Array(W * W);

  for (let z = 0; z < W; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const n1 = fbm(x * 0.045 + 10, z * 0.045 + 3, 1, 4);
      const n2 = fbm(x * 0.12, z * 0.12, 2, 3);

      let h = 1.0 + (n1 - 0.5) * 2.4 + (n2 - 0.5) * 0.7;

      const fm = smoothstep(66, 54, z + (n2 - 0.5) * 12);
      const hf = 3 + (n1 - 0.4) * 9 + (n2 - 0.5) * 2;
      h = lerp(h, hf, fm);

      // Local mountain shoulders replace the old circular enclosure. Their
      // extents follow the landscape rather than all four tile boundaries.
      const shoulder = (cx, cz, rx, rz) => Math.exp(-2 * (((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2));
      const m = Math.max(shoulder(18, 22, 25, 30), shoulder(119, 30, 22, 34));
      const ridge = 1 - Math.abs(2 * fbm(x * 0.05 + 50, z * 0.05 + 9, 9, 4) - 1);
      const mh = m * (13 + 24 * ridge + 6 * (n2 - 0.5));
      h += mh;

      const tdx = (x - TOWN.x) * 0.85;
      const tdz = z - TOWN.z;
      const dt = Math.hypot(tdx, tdz) + (n2 - 0.5) * 3;
      const p = 1 - smoothstep(12, 18, dt);
      h = lerp(h, 3, p);

      const gdist = Math.hypot(x - GATE.x, z - GATE.z);
      const gp = 1 - smoothstep(6, 11, gdist);
      h = lerp(h, 3, gp);

      h = Math.max(h, 0.75);

      const rd = polyDist(x + 0.5, z + 0.5, SMOOTH_RIVER);
      const pd = Math.hypot(x + 0.5 - POND.x, z + 0.5 - POND.z);
      const lakeD = (Math.hypot((x + 0.5 - LAKE.x) / LAKE.rx, (z + 0.5 - LAKE.z) / LAKE.rz) - 1) * ((LAKE.rx + LAKE.rz) / 2);
      const waterD = Math.min(rd - 2.0, pd - POND.r, lakeD);
      const carve = 1 - smoothstep(-0.5, 3.2, waterD);
      // Leave the brook fordable. The pond and lake shelve down past waist depth.
      const basin = Math.min(lakeD, pd - POND.r);
      h = lerp(h, -0.5 - clamp(-basin / 4, 0, 1), carve);

      const mdx = x + 0.5 - MINE.x;
      const mdz = z + 0.5 - MINE.z;
      const mineD = Math.hypot(mdx, mdz);
      h = lerp(h, MINE.rimH, 1 - smoothstep(MINE.rimR, MINE.rimR + MINE.blend, mineD));

      if (x >= FARM.x0 - 2 && x <= FARM.x1 + 2 && z >= FARM.z0 - 2 && z <= FARM.z1 + 2) {
        const fx = Math.max(FARM.x0 - x, x - FARM.x1, FARM.z0 - z, z - FARM.z1, 0);
        h = lerp(h, 1.0, 1 - smoothstep(0, 3, fx));
      }

      const mountainish = m > 0.12;
      h = mountainish ? Math.round(h) : Math.round(h * 2) / 2;
      if (dt < 12.5) h = 3;
      if (gdist < 5.5) h = 3;
      const pitR = MINE.pitR + (n2 - 0.5) * 1.6;
      const rampK = mdx >= MINE.rampX0 - MINE.x && mdx < -MINE.pitR && Math.abs(mdz) <= MINE.rampHW ? Math.floor(mdx - (MINE.rampX0 - MINE.x)) : -1;
      if (mineD < pitR) h = MINE.floorH;
      if (rampK >= 0) h = Math.max(MINE.floorH, MINE.rimH - 0.5 * (rampK + 1));
      H[i] = h;
      rampFlag[i] = rampK >= 0 || (mineD < pitR && mdx < -2 && Math.abs(mdz) <= MINE.rampHW) ? 1 : 0;
      mineRel[i] = mineD < pitR ? 1 : mineD < pitR + 2.2 ? 2 : mineD < MINE.rimR ? 3 : 0;

      let zn = ZONE.FIELD;
      if (m > 0.12) zn = ZONE.MOUNTAIN;
      else if (fm > 0.5) zn = ZONE.FOREST;
      if (dt < 15) zn = ZONE.TOWN;
      if (gdist < 8) zn = ZONE.GATE;
      if (x >= FARM.x0 && x <= FARM.x1 && z >= FARM.z0 && z <= FARM.z1) zn = ZONE.FARM;
      if (mineRel[i]) zn = ZONE.MINE;
      if (h <= 0.5 && waterD < 1.4) zn = lakeD < 1.4 && rd - 2.0 > 1.4 && pd - POND.r > 1.4 ? ZONE.LAKE : ZONE.WATER;
      zone[i] = zn;
    }
  }

  const hAt = (x, z) => H[clamp(z, 0, W - 1) * W + clamp(x, 0, W - 1)];

  for (let z = 0; z < W; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const h = H[i];
      slope[i] = Math.max(
        Math.abs(hAt(x + 1, z) - h),
        Math.abs(hAt(x - 1, z) - h),
        Math.abs(hAt(x, z + 1) - h),
        Math.abs(hAt(x, z - 1) - h)
      );

      const cx = x + 0.5;
      const cz = z + 0.5;
      let pm = 0;
      for (const key of Object.keys(SMOOTH_PATHS)) {
        const pdist = polyDist(cx, cz, SMOOTH_PATHS[key]);
        const wid = key === 'south' || key === 'gate' ? 1.9 : 1.4;
        pm = Math.max(pm, 1 - smoothstep(wid - 0.4, wid + 0.4, pdist + (hash2(x, z, 5) - 0.5) * 0.6));
      }
      const tdist = Math.hypot((x - TOWN.x) * 0.85, z - TOWN.z);
      const plaza = Math.hypot(x + 0.5 - TOWN.x, z + 0.5 - TOWN.z) < 5.5 + (hash2(x, z, 9) - 0.5) * 1.2;
      const gateRing = Math.hypot(x + 0.5 - GATE.x, z + 0.5 - GATE.z);
      pathMask[i] = pm > 0.5 || plaza || gateRing < 4.6 ? 1 : 0;
      if (zone[i] === ZONE.WATER) pathMask[i] = 0;
      if (zone[i] === ZONE.FARM) pathMask[i] = 0;

      const jr = hash2(x, z, 77);
      const patch = fbm(x * 0.09 + 3, z * 0.09 + 1, 33, 3);
      let tl = TILE.GRASS;
      let r = 1;
      let g = 1;
      let b = 1;
      const zn = zone[i];
      const fieldTint = [0.92, 1.06, 0.78];
      const forestTint = [0.62, 0.92, 0.82];
      const mix3 = (a, c, t) => [lerp(a[0], c[0], t), lerp(a[1], c[1], t), lerp(a[2], c[2], t)];
      const dn = fbm(x * 0.045 + 10, z * 0.045 + 3, 1, 4);
      const forestAmt = smoothstep(64, 54, z + (fbm(x * 0.12, z * 0.12, 2, 3) - 0.5) * 12);
      forest[i] = forestAmt;
      let t3 = mix3(fieldTint, forestTint, forestAmt);
      const low = fbm(x * 0.02 + 4, z * 0.02, 17, 3);
      const hue = fbm(x * 0.033, z * 0.03, 21, 3);
      const pv = 0.86 + patch * 0.22 + (low - 0.5) * 0.16;
      t3 = [
        t3[0] * pv * (0.92 + hue * 0.18),
        t3[1] * pv * (0.96 + (1 - hue) * 0.06),
        t3[2] * pv * (0.88 + (1 - hue) * 0.2),
      ];

      if (zn === ZONE.MOUNTAIN || h > 8) {
        const high = smoothstep(8, 24, h);
        if (h >= 22) tl = TILE.SNOW;
        else if (slope[i] >= 2 || high > 0.55) tl = hash2(x, z, 4) > 0.8 ? TILE.MOSS_STONE : TILE.STONE;
        else tl = TILE.GRASS;
        const gtint = mix3(t3, [0.78, 0.92, 0.78], high * 0.8);
        [r, g, b] = gtint;
        if (tl === TILE.STONE || tl === TILE.MOSS_STONE) [r, g, b] = [0.95, 0.97, 1.0];
        if (tl === TILE.SNOW) [r, g, b] = [0.9 + patch * 0.08, 0.92 + patch * 0.06, 0.97];
      } else if (zn === ZONE.WATER || zn === ZONE.LAKE || (h <= 0.5 && !mineRel[i])) {
        tl = h <= 0 ? TILE.GRAVEL : TILE.SAND;
        [r, g, b] = [1, 1, 1];
        if (h <= 0.5 && h > 0) tl = TILE.SAND;
      } else if (zn === ZONE.FARM) {
        tl = TILE.FARMLAND;
        [r, g, b] = [1, 1, 1];
      } else if (pathMask[i]) {
        const cobble = zn === ZONE.TOWN || zn === ZONE.GATE;
        const wear = fbm(x * 0.08 + 2, z * 0.08, 44, 2);
        if (cobble) {
          tl = wear < 0.22 ? TILE.GRAVEL : wear > 0.86 && jr > 0.7 ? TILE.DIRT : TILE.COBBLE;
          [r, g, b] = [1.08 + wear * 0.04, 0.92 + jr * 0.05, 0.64 + wear * 0.06];
        } else {
          tl = wear < 0.28 ? TILE.DIRT : TILE.PATH;
          [r, g, b] = [0.96, 0.9 + wear * 0.08, 0.78];
        }
      } else if (pm > 0.12) {
        const k = clamp((pm - 0.12) / 0.4, 0, 1);
        tl = jr > 0.55 ? TILE.DIRT : TILE.PATH;
        [r, g, b] = mix3(t3, [0.86, 0.74, 0.52], 0.35 + k * 0.45);
      } else {
        tl = jr > 0.935 && forestAmt < 0.6 ? TILE.FLOWER_GRASS : TILE.GRASS;
        [r, g, b] = t3;
        if (zn === ZONE.GATE) [r, g, b] = [r * 0.8, g * 0.85, b * 1.0];
      }
      if (mineRel[i]) {
        const roll = hash2(x, z, 61);
        if (rampFlag[i]) {
          tl = TILE.COBBLE;
          [r, g, b] = [1.02, 0.9, 0.7];
          pathMask[i] = 1;
        } else if (mineRel[i] === 1) {
          tl = roll > 0.82 ? TILE.DIRT : TILE.GRAVEL;
          [r, g, b] = [0.88, 0.84, 0.82];
        } else if (mineRel[i] === 2) {
          tl = roll > 0.8 ? TILE.MOSS_STONE : TILE.STONE;
          [r, g, b] = [0.95, 0.95, 0.98];
        } else {
          const rocky = hash2(x >> 1, z >> 1, 62) > 0.55;
          if (rocky && !pathMask[i]) {
            tl = roll > 0.7 ? TILE.GRAVEL : TILE.STONE;
            [r, g, b] = [0.95, 0.95, 0.98];
          }
        }
      }
      const bj = 0.94 + jr * 0.12;
      top[i] = tl;
      tint[i * 3] = r * bj;
      tint[i * 3 + 1] = g * bj;
      tint[i * 3 + 2] = b * bj;
      void dn;
      void tdist;
    }
  }

  return { H, zone, top, tint, pathMask, slope, forest };
}

const SIDE_TILES = {
  [TILE.GRASS]: [TILE.GRASS_SIDE, TILE.GRASS_SIDE],
  [TILE.FLOWER_GRASS]: [TILE.GRASS_SIDE, TILE.GRASS_SIDE],
  [TILE.COBBLE]: [TILE.BRICK, TILE.BRICK],
  [TILE.PATH]: [TILE.GRASS_SIDE, TILE.GRASS_SIDE],
  [TILE.STONE]: [TILE.STONE, TILE.STONE],
  [TILE.MOSS_STONE]: [TILE.STONE, TILE.STONE],
  [TILE.SNOW]: [TILE.SNOW_SIDE, TILE.SNOW_SIDE],
  [TILE.ICE]: [TILE.ICE, TILE.ICE],
  [TILE.FROST_GRASS]: [TILE.SNOW_SIDE, TILE.SNOW_SIDE],
  [TILE.BASALT]: [TILE.BASALT, TILE.BASALT],
  [TILE.ASH]: [TILE.ASH, TILE.BASALT],
  [TILE.LAVA]: [TILE.LAVA, TILE.CINDER],
  [TILE.CINDER]: [TILE.CINDER, TILE.BASALT],
  [TILE.OBSIDIAN]: [TILE.OBSIDIAN, TILE.OBSIDIAN],
  [TILE.FLAGSTONE]: [TILE.FLAGSTONE, TILE.FLAGSTONE],
  [TILE.SAND]: [TILE.SAND, TILE.SAND],
  [TILE.GRAVEL]: [TILE.GRAVEL, TILE.GRAVEL],
  [TILE.DIRT]: [TILE.DIRT, TILE.DIRT],
  [TILE.FARMLAND]: [TILE.DIRT, TILE.DIRT],
};

const PATH_EDGE = { SNOW: 0, SAND: 1, ASH: 2, GRASS: 3 };

/** Path (and frost-grass) sides follow the neighbouring biome, not always a grass strip. */
export function sideTilesFor(tl, top, width, depth, x, z) {
  if (tl !== TILE.PATH && tl !== TILE.FROST_GRASS && tl !== TILE.DIRT) return SIDE_TILES[tl] || [TILE.STONE, TILE.STONE];
  let snow = 0;
  let sand = 0;
  let ash = 0;
  let grass = 0;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
    const nx = x + dx;
    const nz = z + dz;
    if (nx < 0 || nz < 0 || nx >= width || nz >= depth) continue;
    const nt = top[nz * width + nx];
    if (nt === TILE.PATH || nt === TILE.COBBLE || nt === TILE.GRAVEL) continue;
    if (nt === TILE.SNOW || nt === TILE.ICE || nt === TILE.FROST_GRASS) snow++;
    else if (nt === TILE.SAND) sand++;
    else if (nt === TILE.ASH || nt === TILE.BASALT || nt === TILE.CINDER || nt === TILE.LAVA || nt === TILE.OBSIDIAN) ash++;
    else grass++;
  }
  // The worn verge of a road is cut like the turf it runs through, and anywhere else like bare earth.
  if (tl === TILE.DIRT) return grass ? [TILE.GRASS_SIDE, TILE.GRASS_SIDE] : SIDE_TILES[tl];
  // A road through grass that passes a strip of shingle still stands on earth: one length of its bank came out as
  // sandstone between two of turf.
  if (tl === TILE.PATH && sand && !grass) {
    for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4], [5, 5], [-5, -5], [5, -5], [-5, 5]]) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= width || nz >= depth) continue;
      const nt = top[nz * width + nx];
      if (nt === TILE.GRASS || nt === TILE.FLOWER_GRASS) grass++;
    }
  }
  const kind = snow >= sand && snow >= ash && snow >= grass ? PATH_EDGE.SNOW
    : sand >= ash && !grass ? PATH_EDGE.SAND
      : ash >= grass ? PATH_EDGE.ASH
        : PATH_EDGE.GRASS;
  if (kind === PATH_EDGE.SNOW) return [TILE.SNOW_SIDE, TILE.SNOW_SIDE];
  if (kind === PATH_EDGE.SAND) return [TILE.SAND, TILE.SAND];
  if (kind === PATH_EDGE.ASH) return [TILE.ASH, TILE.BASALT];
  if (tl === TILE.FROST_GRASS) return [TILE.SNOW_SIDE, TILE.SNOW_SIDE];
  return [TILE.GRASS_SIDE, TILE.GRASS_SIDE];
}

const CHUNK = 24;
const UP = [0, 1, 0];

// Natural ground that can creep into its neighbour: snow drifts over the rim of a frozen pond as shingle
// spills onto sand. Laid or worked ground (paths, cobbles, brick, flagstones, furrows) and lava keep the edge
// they were given.
export const LOOSE_GROUND = new Set([
  TILE.GRASS, TILE.FLOWER_GRASS, TILE.DIRT, TILE.SAND, TILE.GRAVEL, TILE.STONE, TILE.MOSS_STONE,
  TILE.DARK_STONE, TILE.SNOW, TILE.FROST_GRASS, TILE.ICE, TILE.ASH, TILE.BASALT, TILE.CINDER,
]);

/**
 * The lands are laid out on a coarse plan, so a shingle bank on a beach or a bare patch in a meadow came out
 * as a rectangle with ruler-straight sides. This returns the ground as it is drawn: along every level border
 * between two kinds of loose ground, runs of cells on the line take the other side's tile and colour, so the
 * edge wanders a cell either way instead of following the plan.
 *
 * Only the look changes. The land's own `top` and `tint` are left as they were (they decide what grows and
 * what can be walked or dug), and the choice hangs on the world position alone, so every player sees the
 * same edge.
 */
export function featherGround(data, width, depth, ox = 0, oz = 0) {
  const { H, zone } = data;
  const src = data.top;
  const srcTint = data.tint;
  const top = src.slice();
  const tint = srcTint.slice();
  const loose = (i) => {
    const zn = zone[i];
    return LOOSE_GROUND.has(src[i]) && zn !== ZONE.WATER && zn !== ZONE.LAKE && zn !== ZONE.MINE && H[i] >= WATER_Y + 0.05;
  };
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let z = 0; z < depth; z++) {
    for (let x = 0; x < width; x++) {
      const i = z * width + x;
      if (!loose(i)) continue;
      // A slow noise decides which way the border leans at each spot: where it runs high the lower-numbered
      // ground spills one cell over the line, where it runs low the other does, and in between the line holds.
      // Only one side ever gives way at a place, so the edge wanders in lobes instead of breaking into a
      // checkerboard of single cells.
      const lean = valueNoise((x + ox) * 0.42, (z + oz) * 0.42, 977);
      if (lean > 0.4 && lean < 0.6) continue;
      const start = Math.floor(hash2(x + ox, z + oz, 978) * near.length);
      for (let k = 0; k < near.length; k++) {
        const [dx, dz] = near[(start + k) % near.length];
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= width || nz >= depth) continue;
        const j = nz * width + nx;
        if (src[j] === src[i] || !loose(j) || Math.abs(H[j] - H[i]) > 1.001) continue;
        // Flowers in grass are the same ground: nothing to feather.
        const grassPair = (src[i] === TILE.GRASS || src[i] === TILE.FLOWER_GRASS) && (src[j] === TILE.GRASS || src[j] === TILE.FLOWER_GRASS);
        if (grassPair) continue;
        if (lean >= 0.6 ? src[j] > src[i] : src[j] < src[i]) continue;
        top[i] = src[j];
        tint[i * 3] = srcTint[j * 3];
        tint[i * 3 + 1] = srcTint[j * 3 + 1];
        tint[i * 3 + 2] = srcTint[j * 3 + 2];
        break;
      }
    }
  }
  return { top, tint };
}

const WHITE = [1, 1, 1];
/** How far under the surface a bed is still seen through the water. */
const BED_SHOWS = 2.1;
/** How far a bed's edge hangs down along a land's border. */
const BED_SKIRT = 0.8;
/** Ground up to this far above the water slopes down to it. */
const BEACH = 0.5;
/** The ground shader's face for a wall of `tile` facing along x or z, from its lip down to its foot. */
const sideFace = (tile, dx, lip, foot) => {
  const [layer, hang] = wallLayer(tile);
  return [layer, wallFace(dx !== 0 ? 0 : 1, hang), lip, foot];
};
/** Turn the last wall's normal to face the way the shifted wall does. */
function turnWall(pos, nor, base) {
  const a = base * 3;
  const dx = pos[a + 3] - pos[a];
  const dz = pos[a + 5] - pos[a + 2];
  const l = Math.hypot(dx, dz);
  if (l < 1e-4) return;
  // Walls are wound so that their outside lies to the right of the run from their first corner to their second.
  let nx = -dz / l;
  let nz = dx / l;
  if (nx * nor[a] + nz * nor[a + 2] < 0) {
    nx = -nx;
    nz = -nz;
  }
  for (let k = 0; k < 4; k++) {
    nor[a + k * 3] = nx;
    nor[a + k * 3 + 2] = nz;
  }
}

/**
 * The height of rolling ground at each corner of the grid, as it is drawn: the mean of the cells round the corner
 * (buildTerrainMeshes' own `cornerH`, before it holds a shore to the water). `outside(x, z)` gives the height of a
 * cell past the land's edge, or null. Returns `(width + 1) * (depth + 1)` heights.
 */
export function rolledCorners(H, width, depth, outside) {
  const vw = width + 1;
  const out = new Float32Array(vw * (depth + 1));
  const hAt = (x, z) => (x >= 0 && z >= 0 && x < width && z < depth ? H[z * width + x] : outside?.(x, z) ?? -3);
  for (let z = 0; z <= depth; z++) {
    for (let x = 0; x <= width; x++) {
      let s = 0;
      let n = 0;
      for (let k = 0; k < 4; k++) {
        const h = hAt(x - (k & 1), z - (k >> 1));
        if (h == null || h < -2.5) continue;
        s += h;
        n += 1;
      }
      out[z * vw + x] = n ? s / n : hAt(Math.max(0, Math.min(width - 1, x)), Math.max(0, Math.min(depth - 1, z)));
    }
  }
  return out;
}

/**
 * How high rolling ground is drawn at a point of a land (in its own cells): the two triangles of the cell there,
 * between its four corners. A mine's wall is drawn in steps, so there the cell's own height holds. This is where a
 * hunter, a monster and a tree stand: read off the cells themselves, the height lay half a cell to one side of the
 * ground on the screen, and on a hillside everything hung in the air or sank into the slope.
 */
export function rolledHeight(H, zone, corners, width, depth, px, pz) {
  const fx = clamp(px, 0, width - 0.001);
  const fz = clamp(pz, 0, depth - 0.001);
  const x = Math.floor(fx);
  const z = Math.floor(fz);
  if (zone[z * width + x] === ZONE.MINE) return H[z * width + x];
  const vw = width + 1;
  const i = z * vw + x;
  const tx = fx - x;
  const tz = fz - z;
  const y0 = corners[i];
  const y2 = corners[i + vw + 1];
  return tz > tx ? y0 + (corners[i + vw] - y0) * tz + (y2 - corners[i + vw]) * tx : y0 + (corners[i + 1] - y0) * tx + (y2 - corners[i + 1]) * tz;
}

export function buildTerrainMeshes(data, material, opt = {}) {
  const width = opt.width || W;
  const depth = opt.depth || W;
  const ox = opt.ox || 0;
  const oz = opt.oz || 0;
  const { H, zone } = data;
  const { top, tint } = opt.feather ? featherGround(data, width, depth, ox, oz) : data;
  const group = new THREE.Group();
  // A den can have its walls wear their own stone (opt.sides, by top tile), take the whole of its tint, and stand
  // lighter or darker than their tops.
  const sideTint = opt.sideTint ?? 0.55;
  const sideGain = opt.sideGain ?? 1;
  const smooth = !!opt.smooth || !!data.smooth;
  const hAt = (x, z) => {
    if (x >= 0 && z >= 0 && x < width && z < depth) return H[z * width + x];
    const outside = opt.outside?.(x, z);
    return outside == null ? -3 : outside;
  };
  // Ground drawn by the ground shader (src/engine/ground.js) carries what each face is; the land's plan goes to
  // the shader as textures, so the tops need no colour of their own. A land with `ownStone` paints every cell itself,
  // joints and moss and lamplight and all: the shader would blend its slabs into each other, so it is drawn cell by cell.
  const ground = !!material.userData?.ground && !opt.ownStone;
  // The bed under shallow water. The water over it is clear enough to see it (world.js), so it is drawn as far out
  // as it shows: down to BED_SHOWS under the surface, and a couple of cells from any bank however deep it is.
  const levelOf = opt.waterAt || ((x, z) => (data.water && data.water[z * width + x] > -90 ? data.water[z * width + x] : WATER_SURFACE));
  const sunk = ground ? new Uint8Array(width * depth) : null;
  if (ground) {
    for (let z = 0; z < depth; z++) for (let x = 0; x < width; x++) {
      const i = z * width + x;
      if (!data.dry?.[i] && H[i] < levelOf(x, z) - 0.02) sunk[i] = 1;
    }
  }
  const isSunk = (x, z) => x >= 0 && z >= 0 && x < width && z < depth && sunk[z * width + x] === 1;
  // Rolling ground runs down into the water as one slope. Where the two meet it is held up to the water's level,
  // so the shore lies where the water's own edge is.
  const shoreH = (vx, vz, y) => {
    let level = 99;
    for (let k = 0; k < 4; k++) if (isSunk(vx - (k & 1), vz - (k >> 1))) level = Math.min(level, levelOf(vx - (k & 1), vz - (k >> 1)));
    if (level > 98 || y >= level - 0.02) return y;
    for (let k = 0; k < 4; k++) if (hAt(vx - (k & 1), vz - (k >> 1)) >= level - 0.02) return level - 0.02;
    return y;
  };
  // A beach on stepped ground: the water's own level at a grid corner where low ground (up to BEACH above it) meets
  // the water, for the sand and the bed to slope to alike. Null where a real bank stands there, or no water.
  const beachAt = (vx, vz) => {
    let level = 99;
    for (let k = 0; k < 4; k++) if (isSunk(vx - (k & 1), vz - (k >> 1))) level = Math.min(level, levelOf(vx - (k & 1), vz - (k >> 1)));
    if (level > 98) return null;
    let land = false;
    for (let k = 0; k < 4; k++) {
      const x = vx - (k & 1);
      const z = vz - (k >> 1);
      if (x >= 0 && z >= 0 && x < width && z < depth && data.dry?.[z * width + x]) return null;
      const h = hAt(x, z);
      if (h > level + BEACH) return null;
      if (h >= level - 0.02) land = true;
    }
    return land ? level - 0.02 : null;
  };
  const cornerH = (x, z) => {
    let s = 0;
    let n = 0;
    for (const dx of [-1, 0]) {
      for (const dz of [-1, 0]) {
        const h = hAt(x + dx, z + dz);
        if (h == null || h < -2.5) continue;
        s += h;
        n += 1;
      }
    }
    const y = n ? s / n : hAt(Math.max(0, Math.min(width - 1, x)), Math.max(0, Math.min(depth - 1, z)));
    if (!ground) return y;
    // Under a bridge the ground keeps clear of the deck.
    return Math.min(shoreH(x, z, y), opt.under?.(x, z) ?? 99);
  };
  const cliffCell = (x, z) => {
    if (x < 0 || z < 0 || x >= width || z >= depth) return true;
    const i = z * width + x;
    const zn = zone[i];
    if (ground) return zn === ZONE.MINE;
    return zn === ZONE.WATER || zn === ZONE.MINE || zn === ZONE.LAKE || H[i] < WATER_Y + 0.02;
  };
  const chunks = [];
  const mat = ground ? landMaterial({ ...data, top, tint }, { width, depth, ox, oz, beyond: opt.beyond, smooth }) : material;
  // How far the drawn grid corners stand off the plan's (src/world/relax.js).
  const shift = opt.shift || null;
  const moved = [0, 0];
  const bedShows = (x, z) => {
    if (H[z * width + x] > levelOf(x, z) - BED_SHOWS) return true;
    for (let dz = -2; dz <= 2; dz++)
      for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx;
        const zz = z + dz;
        if (xx >= 0 && zz >= 0 && xx < width && zz < depth && sunk[zz * width + xx] === 0) return true;
      }
    return false;
  };
  /** The bed at a grid corner: the highest of the drowned cells round it, so the banks' feet always reach it. */
  const bedAt = (vx, vz) => {
    if (smooth) return cornerH(vx, vz);
    let y = beachAt(vx, vz) ?? -99;
    if (y > -99) return y;
    for (const [cx, cz] of [[vx - 1, vz - 1], [vx - 1, vz], [vx, vz - 1], [vx, vz]]) if (isSunk(cx, cz)) y = Math.max(y, H[cz * width + cx]);
    return y;
  };

  const skirtOk = (nt) => nt >= 0 && nt !== TILE.LAVA;
  const tileAt = (tx, tz) => {
    if (tx < 0 || tz < 0 || tx >= width || tz >= depth) return -1;
    return top[tz * width + tx];
  };
  const inTile = (cx, cz) => cx >= 0 && cz >= 0 && cx < width && cz < depth;
  // The welded height of cell (wx, wz)'s top at grid vertex (vx, vz).
  const weldOf = (wx, wz, vx, vz) => {
    const wh = hAt(wx, wz);
    let y = wh;
    if (!skirtOk(tileAt(wx, wz))) return y;
    const beach = ground ? beachAt(vx, vz) : null;
    if (beach != null) return Math.min(wh, beach);
    for (const [cx, cz] of [[vx - 1, vz - 1], [vx - 1, vz], [vx, vz - 1], [vx, vz]]) {
      if (cx === wx && cz === wz) continue;
      // Never weld across a tile border. Neighbour tiles have their
      // own mesh, so a shared T-junction showed fog 0xbfe0f4 as a
      // pale-blue triangle at 1920x1200 / Social (Brookside BL).
      if (!inTile(cx, cz)) continue;
      const nh = hAt(cx, cz);
      const drop = wh - nh;
      // Cap at 1 wu even on water. Welding a 2–4 wu brook/lagoon drop
      // into a ramp leaves paper-thin sky spikes at grazing angles
      // (pass 40, x 60-90 y 690-750). Skirts close those walls.
      if (drop <= 0 || drop > 1.001) continue;
      // Never weld into the pool — a 0.4–1 wu shore/island drop
      // became a sky-coloured sliver at the waterline. Leave mines
      // welding; those 1 wu ramps are the oak tent terrace. Where the bed is drawn a strand runs right down.
      if (nh < (ground ? WATER_SURFACE - 0.02 : WATER_Y + 0.02)) continue;
      if (!skirtOk(tileAt(cx, cz))) continue;
      y = Math.min(y, nh);
    }
    return y;
  };
  // Where the top of an in-tile neighbour cell really sits at a vertex (rolled, welded or flat).
  const topAt = (wx, wz, vx, vz) => (ground && isSunk(wx, wz) ? bedAt(vx, vz) : smooth && !cliffCell(wx, wz) ? cornerH(vx, vz) : weldOf(wx, wz, vx, vz));
  /** The four drawn corners of cell (cx, cz), if it is a bed or a beach that slopes into one. Null for any other ground. */
  const shoreTops = (cx, cz) => {
    if (!inTile(cx, cz)) return null;
    const i = cz * width + cx;
    const at = [[cx, cz], [cx, cz + 1], [cx + 1, cz + 1], [cx + 1, cz]];
    if (!sunk[i]) {
      if (data.dry?.[i] || cliffCell(cx, cz)) return null;
      const meets = smooth
        ? ([vx, vz]) => isSunk(vx - 1, vz - 1) || isSunk(vx - 1, vz) || isSunk(vx, vz - 1) || isSunk(vx, vz)
        : ([vx, vz]) => beachAt(vx, vz) != null;
      if (!at.some(meets)) return null;
    }
    return at.map(([vx, vz]) => topAt(cx, cz, vx, vz));
  };
  const back = [0, 0];
  /**
   * How high the drawn ground lies at a point of the shore, in the plan's own cells: the bed under the water and the
   * beach running down to it, with their corners shifted as the mesh has them, and never deeper than a hunter wades.
   * Null away from the shore, and against a real bank, where the plan's own height holds.
   */
  const shoreAt = (px, pz) => {
    const cx = Math.floor(px);
    const cz = Math.floor(pz);
    const own = shoreTops(cx, cz);
    if (!own) return null;
    // The point of the plan that is drawn here.
    let qx = px;
    let qz = pz;
    if (shift) {
      for (let k = 0; k < 4; k++) {
        shiftAt(shift, width, depth, qx, qz, back);
        qx = px - back[0];
        qz = pz - back[1];
      }
    }
    let x = Math.floor(qx);
    let z = Math.floor(qz);
    let y = x === cx && z === cz ? own : shoreTops(x, z);
    if (!y) {
      y = own;
      x = cx;
      z = cz;
    }
    const fx = clamp(qx - x, 0, 1);
    const fz = clamp(qz - z, 0, 1);
    const h = fz > fx ? y[0] + (y[1] - y[0]) * fz + (y[2] - y[1]) * fx : y[0] + (y[3] - y[0]) * fx + (y[2] - y[3]) * fz;
    // Where a bank is drawn back from a steep drop, the plan's edge lies out over the deep.
    return isSunk(x, z) ? Math.max(h, levelOf(x, z) - MAX_WADE_DEPTH) : h;
  };
  if (ground) group.userData.shoreAt = shoreAt;

  const uvCache = {};
  const uvOf = (t) => (uvCache[t] ??= tileUV(t));

  // Where the top of each cell is drawn at its four corners (north-west, south-west, south-east, north-east),
  // worked out once: the slopes are lit from them.
  const tops = new Float64Array(width * depth * 4);
  const lean = new Float64Array(width * depth * 2);
  for (let z = 0; z < depth; z++) {
    for (let x = 0; x < width; x++) {
      const i = z * width + x;
      if (ground && sunk[i]) {
        tops.fill(NaN, i * 4, i * 4 + 4);
        continue;
      }
      const roll = smooth && !cliffCell(x, z);
      const at = roll ? cornerH : (vx, vz) => weldOf(x, z, vx, vz);
      const y00 = (tops[i * 4] = at(x, z));
      const y01 = (tops[i * 4 + 1] = at(x, z + 1));
      const y11 = (tops[i * 4 + 2] = at(x + 1, z + 1));
      const y10 = (tops[i * 4 + 3] = at(x + 1, z));
      // How the cell's top leans: the fall along x and along z, over its four corners.
      lean[i * 2] = (y10 + y11 - y00 - y01) / 2;
      lean[i * 2 + 1] = (y01 + y11 - y00 - y10) / 2;
    }
  }
  /**
   * The way the ground faces at a grid corner, for the cell whose top stands at height `y` there: the lean of
   * every cell that meets it at that height, taken together. A bank that crosses the plan at an angle is a chain
   * of sloping cells set corner to corner; lit one by one they showed as a row of dark teeth, lit this way the
   * bank is one slope.
   */
  const facing = (vx, vz, y, own) => {
    let gx = 0;
    let gz = 0;
    let n = 0;
    for (let k = 0; k < 4; k++) {
      const cx = vx - (k === 0 || k === 1 ? 1 : 0);
      const cz = vz - (k === 0 || k === 3 ? 1 : 0);
      if (!inTile(cx, cz)) continue;
      const c = cz * width + cx;
      // The corner of that cell which lies on this grid corner.
      const yc = tops[c * 4 + (k === 0 ? 2 : k === 1 ? 3 : k === 2 ? 0 : 1)];
      if (!(Math.abs(yc - y) < 0.02)) continue;
      gx += lean[c * 2];
      gz += lean[c * 2 + 1];
      n += 1;
    }
    if (!n) return own;
    gx /= n;
    gz /= n;
    if (gx === 0 && gz === 0) return UP;
    const l = Math.hypot(gx, 1, gz);
    return [-gx / l, 1 / l, -gz / l];
  };

  for (let cz = 0; cz < depth; cz += CHUNK) {
    for (let cx = 0; cx < width; cx += CHUNK) {
      const pos = [];
      const nor = [];
      const uv = [];
      const col = [];
      const idx = [];
      const faces = [];
      const shifts = [];

      // `face`: [layer, face code, and for a wall the height of its lip and its foot].
      const quad = (p, n, uvs, cols, face, each = null) => {
        const base = pos.length / 3;
        for (let k = 0; k < 4; k++) {
          let px = p[k][0];
          let pz = p[k][2];
          if (shift) {
            shiftAt(shift, width, depth, px - ox, pz - oz, moved);
            px += moved[0];
            pz += moved[1];
            shifts.push(Math.round(moved[0] * 254), Math.round(moved[1] * 254), 0, 0);
          } else if (ground) shifts.push(0, 0, 0, 0);
          pos.push(px, p[k][1], pz);
          const nk = each ? each[k] : n;
          nor.push(nk[0], nk[1], nk[2]);
          if (ground) {
            const [layer, code, lip = 0, foot = 0] = face;
            faces.push(layer, code, clamp(Math.round((lip - p[k][1]) * 16), 0, 255), clamp(Math.round((lip - foot) * 16), 0, 255));
          } else uv.push(uvs[k][0], uvs[k][1]);
          col.push(cols[k][0], cols[k][1], cols[k][2]);
        }
        if (shift && n[1] === 0) turnWall(pos, nor, base);
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      };

      for (let z = cz; z < Math.min(depth, cz + CHUNK); z++) {
        for (let x = cx; x < Math.min(width, cx + CHUNK); x++) {
          const i = z * width + x;
          const h = H[i];
          const zn = zone[i];
          const tl = top[i];
          const tr = tint[i * 3];
          const tg = tint[i * 3 + 1];
          const tb = tint[i * 3 + 2];
          const { u0, u1, vTop, vBot } = uvOf(tl);

          const grassy = tl === TILE.GRASS || tl === TILE.FLOWER_GRASS;
          if (ground && sunk[i]) {
            if (!bedShows(x, z)) continue;
            const y = [bedAt(x, z), bedAt(x, z + 1), bedAt(x + 1, z + 1), bedAt(x + 1, z)];
            const ps = [[x + ox, y[0], z + oz], [x + ox, y[1], z + oz + 1], [x + ox + 1, y[2], z + oz + 1], [x + ox + 1, y[3], z + oz]];
            quad(ps, [0, 1, 0], null, [WHITE, WHITE, WHITE, WHITE], [topLayer(tl), FACE.TOP]);
            // Where a river crosses a border the two lands' beds do not lie quite alike, and the sky showed through
            // the crack. The bed hangs a skirt under the next land's, as dry ground does.
            for (const [edge, a, b] of [[x === 0, 0, 1], [z === depth - 1, 1, 2], [x === width - 1, 2, 3], [z === 0, 3, 0]]) {
              if (!edge) continue;
              const [p, q] = [ps[a], ps[b]];
              quad([[p[0], p[1] - BED_SKIRT, p[2]], [q[0], q[1] - BED_SKIRT, q[2]], q, p], [0, 1, 0], null, [WHITE, WHITE, WHITE, WHITE], [topLayer(tl), FACE.TOP]);
            }
            continue;
          }
          const aoAt = (sx, sz) => {
            const lift = grassy ? 1.4 : (smooth ? 0.85 : 0.55);
            const s1 = hAt(x + sx, z) > h + lift ? 1 : 0;
            const s2 = hAt(x, z + sz) > h + lift ? 1 : 0;
            const c = hAt(x + sx, z + sz) > h + lift ? 1 : 0;
            const a = s1 && s2 ? 0 : 3 - (s1 + s2 + c);
            return [0.62, 0.78, 0.9, 1.0][a];
          };
          const corners = [
            [-1, -1],
            [-1, 1],
            [1, 1],
            [1, -1],
          ];
          const aos = grassy ? [1, 1, 1, 1] : corners.map(([sx, sz]) => aoAt(sx, sz));
          // Furrows and brick courses have a direction: turning them per cell made a basket-weave of every field.
          const grained = tl === TILE.FARMLAND || tl === TILE.BRICK;
          const rot = grassy ? 0 : grained ? 0 : Math.floor(hash2(x, z, 13) * 4);
          const baseUV = [
            [u0, vBot],
            [u0, vTop],
            [u1, vTop],
            [u1, vBot],
          ];
          const uvs = [0, 1, 2, 3].map((k) => baseUV[(k + rot) % 4]);
          const roll = smooth && !cliffCell(x, z);
          const y00 = tops[i * 4];
          const y01 = tops[i * 4 + 1];
          const y11 = tops[i * 4 + 2];
          const y10 = tops[i * 4 + 3];
          const weldCorner = (vx, vz) => weldOf(x, z, vx, vz);
          const border = x === 0 || z === 0 || x === width - 1 || z === depth - 1;
          const pad = grassy ? (border ? 0.04 : 0.015) : 0;
          // Cells drawn off the plan share their corners exactly. Only a land's outer edge laps over the next land.
          const pw = ground && x > 0 ? 0 : pad;
          const pe = ground && x < width - 1 ? 0 : pad;
          const pn = ground && z > 0 ? 0 : pad;
          const ps0 = ground && z < depth - 1 ? 0 : pad;
          const ps = [
            [x + ox - pw, y00, z + oz - pn],
            [x + ox - pw, y01, z + oz + 1 + ps0],
            [x + ox + 1 + pe, y11, z + oz + 1 + ps0],
            [x + ox + 1 + pe, y10, z + oz - pn],
          ];
          const e1x = ps[1][0] - ps[0][0];
          const e1y = ps[1][1] - ps[0][1];
          const e1z = ps[1][2] - ps[0][2];
          const e2x = ps[3][0] - ps[0][0];
          const e2y = ps[3][1] - ps[0][1];
          const e2z = ps[3][2] - ps[0][2];
          let nx = e1y * e2z - e1z * e2y;
          let ny = e1z * e2x - e1x * e2z;
          let nz = e1x * e2y - e1y * e2x;
          const nl = Math.hypot(nx, ny, nz) || 1;
          const topN = [nx / nl, ny / nl, nz / nl];
          const cs = aos.map((a) => (ground ? WHITE : [tr * a, tg * a, tb * a]));
          const topFace = ground ? [topLayer(tl), FACE.TOP] : null;
          // In ground mode the drowned cells are done with above: what is left here stands out of the water.
          const wetTop = !ground && (zn === ZONE.WATER || zn === ZONE.LAKE);
          // Lakebed tops sit under the water plane. Drawing them made a teal
          // slab at the lagoon shore and sky holes at the palm island.
          if (!wetTop) {
            // Grazing grass ramps pick the hemi sky colour (pale blue). Keep
            // the quad but light it as a ground face.
            if (grassy && topN[1] < 0.55) {
              topN[0] = 0;
              topN[1] = 1;
              topN[2] = 0;
            }
            // A sloping top is lit corner by corner, each corner facing the way the ground round it does.
            const level = y00 === y01 && y00 === y11 && y00 === y10;
            // (A level top beside a slope shares the slope's corners, and faces their way there.)
            let ns = [facing(x, z, y00, topN), facing(x, z + 1, y01, topN), facing(x + 1, z + 1, y11, topN), facing(x + 1, z, y10, topN)];
            if (grassy) for (let k = 0; k < 4; k++) if (ns[k][1] < 0.55) ns[k] = UP;
            if (level && ns.every((v) => v === UP)) ns = null;
            // It folds along the diagonal that lies more nearly level, so a single dropped corner is a clipped
            // corner whichever way the bank runs. Level stone still turns its fold to its darkest corners.
            const d02 = Math.abs(y00 - y11);
            const d13 = Math.abs(y01 - y10);
            // Rolling lands keep the fold rolledHeight stands a hunter on.
            const turned = level || d02 === d13 || (roll && data.smooth) ? !grassy && !(aos[0] + aos[2] > aos[1] + aos[3]) : d02 > d13;
            if (!turned) quad(ps, topN, uvs, cs, topFace, ns);
            else {
              quad(
                [ps[1], ps[2], ps[3], ps[0]],
                topN,
                [uvs[1], uvs[2], uvs[3], uvs[0]],
                [cs[1], cs[2], cs[3], cs[0]],
                topFace,
                ns && [ns[1], ns[2], ns[3], ns[0]]
              );
            }
          }

          if (wetTop) continue;

          const sideTiles = opt.sides?.get(tl) || sideTilesFor(tl, top, width, depth, x, z);
          const cornerEnd = (cx, cz, hh) => {
            if (!inTile(cx, cz)) return false;
            const ch = hAt(cx, cz);
            return ch != null && ch < hh - 0.001;
          };
          const dirs = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ];
          const edgeY = [
            [y10, y11],
            [y00, y01],
            [y01, y11],
            [y00, y10],
          ];
          for (let di = 0; di < dirs.length; di++) {
            const [dx, dz] = dirs[di];
            const nCellX = x + dx;
            const nCellZ = z + dz;
            const offTile = !inTile(nCellX, nCellZ);
            let nh = hAt(nCellX, nCellZ);
            const voidEdge = offTile && (nh == null || nh < -2.4);
            // Matching neighbour height still needs a lip: both meshes meet
            // at the integer seam with no overlap, so grazing cameras see
            // the fog colour through the T-junction.
            if (offTile) {
              if (voidEdge) nh = -1.6;
              else if (!(nh < h - 0.02)) nh = h - 0.14;
            }
            // On a staircase (cells at h+1, h, h-1 round one vertex) the middle step welds its corner down to
            // the lowest step while the top step only welds to the middle one, so the two tops part at that
            // corner and the sky showed through as a pale triangle. Measure the neighbour's real top along the
            // shared edge and wall the gap down to it.
            let gapFloor = nh;
            let gap = false;
            const nTop = [nh, nh];
            // Rolling ground beside flat ground (a pit's rim, a waterline): the rolled edge runs above and below
            // its cell's own height, so the wall follows the two edges as they are drawn. A land's border is the
            // same: a skirt hangs from the edge itself, under the next land, with no lip to show as a line.
            const nRoll = smooth && !offTile && !cliffCell(nCellX, nCellZ);
            if (ground && (offTile ? !voidEdge : roll || nRoll)) {
              if (roll && nRoll) continue;
              const ev = dx === 1 ? [[x + 1, z], [x + 1, z + 1]] : dx === -1 ? [[x, z], [x, z + 1]] : dz === 1 ? [[x, z + 1], [x + 1, z + 1]] : [[x, z], [x + 1, z]];
              const [ea, eb] = edgeY[di];
              const ny = offTile
                ? [Math.min(ea, nh) - 0.24, Math.min(eb, nh) - 0.24]
                : ev.map(([vx, vz]) => (isSunk(nCellX, nCellZ) ? bedAt(vx, vz) : topAt(nCellX, nCellZ, vx, vz)));
              if (ea <= ny[0] + 0.001 && eb <= ny[1] + 0.001) continue;
              const ia = dx === 1 || dz === -1 ? 1 : 0;
              const ib = 1 - ia;
              const lip = Math.max(ea, eb);
              const foot = offTile ? Math.min(lip, nh) : Math.min(ny[0], ny[1]);
              const jb = 0.94 + hash2(x * 3 + dx, z * 3 + dz, 19) * 0.12;
              const wc = [lerp(1, tr, sideTint) * jb, lerp(1, tg, sideTint) * jb, lerp(1, tb, sideTint) * jb];
              const wx = x + 0.5 + dx * 0.5 + ox;
              const wz = z + 0.5 + dz * 0.5 + oz;
              const hx = dz * 0.5;
              const hz = -dx * 0.5;
              quad(
                [
                  [wx - hx, Math.min(ny[ia], edgeY[di][ia]) - 0.06, wz - hz],
                  [wx + hx, Math.min(ny[ib], edgeY[di][ib]) - 0.06, wz + hz],
                  [wx + hx, edgeY[di][ib], wz + hz],
                  [wx - hx, edgeY[di][ia], wz - hz],
                ],
                [dx, 0, dz],
                null,
                [wc, wc, wc, wc],
                sideFace(sideTiles[0], dx, lip, foot)
              );
              continue;
            }
            if (!offTile && !roll) {
              const ev = dx === 1 ? [[x + 1, z], [x + 1, z + 1]] : dx === -1 ? [[x, z], [x, z + 1]] : dz === 1 ? [[x, z + 1], [x + 1, z + 1]] : [[x, z], [x + 1, z]];
              for (let k = 0; k < 2; k++) {
                const ny = topAt(nCellX, nCellZ, ev[k][0], ev[k][1]);
                nTop[k] = ny;
                if (edgeY[di][k] > ny + 0.001) gap = true;
                if (ny < gapFloor) gapFloor = ny;
              }
            }
            if (!offTile && nh >= h) continue;
            // This holds in the row along a land's border too: walled there, each sloping cell had a board standing out of
            // it, and a line of them marked every seam between two lands. The seam itself is closed by the skirts above.
            if (ground && !offTile && !roll && !gap) continue;
            if (roll && !offTile && !cliffCell(nCellX, nCellZ)) continue;
            const nextWater = offTile || cliffCell(nCellX, nCellZ) || cliffCell(x, z);
            // Interior welded ramps stay skirt-less so the meadow reads smooth.
            // Tile-border cells still get a wall — those are the grazing
            // sky triangles at dist=36 / 1920x1200 (Brookside south edge).
            if (!offTile && (ground || !border) && !nextWater && edgeY[di][0] <= nh + 0.001 && edgeY[di][1] <= nh + 0.001) {
              if (gap) {
                // A wedge that follows this cell's own welded edge, so the ramp still reads smooth.
                const t = uvOf(sideTiles[0]);
                const ia = dx === 1 || dz === -1 ? 1 : 0;
                const ib = 1 - ia;
                const wx0 = x + 0.5 + dx * 0.5;
                const wz0 = z + 0.5 + dz * 0.5;
                const wrx = dz * 0.5;
                const wrz = -dx * 0.5;
                const ta = edgeY[di][ia] + 0.01;
                const tb2 = edgeY[di][ib] + 0.01;
                const ba = Math.min(nTop[ia], edgeY[di][ia]) - 0.06;
                const bb = Math.min(nTop[ib], edgeY[di][ib]) - 0.06;
                // On turf, snow and sand the wedge is a piece of the slope itself: it wears the top's ground and
                // takes the slope's light. Drawn as a wall (earth, lit from the side) every one of them stood
                // out dark, a row of saw teeth up each grassy bank.
                const turf = ground && (sideTiles[0] === TILE.GRASS_SIDE || sideTiles[0] === TILE.SNOW_SIDE || sideTiles[0] === TILE.SAND);
                const wc = turf ? WHITE : [tr, tg, tb];
                quad(
                  [
                    [wx0 - wrx + ox, ba, wz0 - wrz + oz],
                    [wx0 + wrx + ox, bb, wz0 + wrz + oz],
                    [wx0 + wrx + ox, tb2, wz0 + wrz + oz],
                    [wx0 - wrx + ox, ta, wz0 - wrz + oz],
                  ],
                  turf ? [dx * 0.5, 0.866, dz * 0.5] : [dx, 0, dz],
                  [
                    [t.u0, t.vBot],
                    [t.u1, t.vBot],
                    [t.u1, t.vTop],
                    [t.u0, t.vTop],
                  ],
                  [wc, wc, wc, wc],
                  turf ? topFace : ground ? sideFace(sideTiles[0], dx, h, h - 1) : null
                );
              }
              continue;
            }
            if (gap && gapFloor < nh) nh = gapFloor;
            const rx = dz;
            const rz = -dx;
            const mx = x + 0.5 + dx * (offTile ? (voidEdge ? 1.15 : 0.72) : 0.54);
            const mz = z + 0.5 + dz * (offTile ? (voidEdge ? 1.15 : 0.72) : 0.54);
            // Each wall sits 0.04 outside the cell, so at an outer corner the two walls stopped short of
            // each other and left a sky-coloured slit down the corner. Where the cell along the edge is
            // lower (the wall turns a corner there), run this wall a little past its end to close it.
            const cornerA = !offTile && cornerEnd(x - rx, z - rz, h);
            const cornerB = !offTile && cornerEnd(x + rx, z + rz, h);
            const ea = 0.5 + (cornerA ? CORNER_LAP : 0);
            const eb = 0.5 + (cornerB ? CORNER_LAP : 0);
            const ax = mx - rx * ea;
            const az = mz - rz * ea;
            const bx = mx + rx * eb;
            const bz = mz + rz * eb;
            let yt = h + (nextWater ? 0.04 : 0.02);
            let seg = 0;
            const shadeSide = dx !== 0 ? 0.86 : 0.93;
            while (yt > nh + 0.001) {
              const yb = Math.max(nh - (nextWater ? 0.28 : 0.08), yt - 1);
              const len = yt - yb;
              const tile = seg === 0 ? sideTiles[0] : seg < 3 || sideTiles[1] !== TILE.DIRT ? sideTiles[1] : TILE.STONE;
              const t = uvOf(tile);
              const vh = t.vTop;
              const vl = vh - len * (t.vTop - t.vBot);
              const lastSeg = yb <= nh + 0.001;
              const matchTop = tile === TILE.GRASS_SIDE || tile === TILE.SNOW_SIDE || tile === TILE.SAND;
              const bot = matchTop ? 0.96 : (lastSeg ? 0.78 : 0.94);
              const topShade = seg === 0 ? 1.0 : 0.94;
              const lip = matchTop ? (dx !== 0 ? 0.97 : 0.99) : shadeSide;
              const sr = matchTop ? tr : lerp(1, tr, sideTint) * sideGain;
              const sg = matchTop ? tg : lerp(1, tg, sideTint) * sideGain;
              const sb = matchTop ? tb : lerp(1, tb, sideTint) * sideGain;
              const jb = 0.94 + hash2(x * 3 + dx, z * 3 + dz, 19 + seg) * 0.12;
              const cTop = [sr * lip * topShade * jb, sg * lip * topShade * jb, sb * lip * topShade * jb];
              const cBot = [sr * lip * bot * jb, sg * lip * bot * jb, sb * lip * bot * jb];
              // The wall stands 0.04 outside the cell, so its top edge left a hair-wide slot beside the top face;
              // from above the eye went down the slot into the hollow bank and the sky showed as a white line
              // along every ledge. Lean the top course back onto the cell edge to close it.
              const lean = seg === 0 && !offTile ? 0.04 : 0;
              quad(
                [
                  [ax + ox, yb, az + oz],
                  [bx + ox, yb, bz + oz],
                  [bx + ox - dx * lean, yt, bz + oz - dz * lean],
                  [ax + ox - dx * lean, yt, az + oz - dz * lean],
                ],
                [dx, 0, dz],
                [
                  [t.u0, vl],
                  [t.u1, vl],
                  [t.u1, vh],
                  [t.u0, vh],
                ],
                [cBot, cBot, cTop, cTop],
                ground ? sideFace(tile, dx, h, nh) : null
              );
              yt = yb;
              seg++;
            }
            if (offTile) {
              const out = voidEdge ? 8 : 4;
              const ay = h - 0.05;
              const xA = x + ox + (dx === 1 ? 1.08 : dx === -1 ? -out : 0);
              const xB = x + ox + (dx === 1 ? 1 + out : dx === -1 ? -0.08 : 1);
              const zA = z + oz + (dz === 1 ? 1.08 : dz === -1 ? -out : 0);
              const zB = z + oz + (dz === 1 ? 1 + out : dz === -1 ? -0.08 : 1);
              const tu = uvOf(tl);
              const ac = [tr * 0.96, tg * 0.96, tb * 0.96];
              quad(
                [
                  [xA, ay, zA],
                  [xB, ay, zA],
                  [xB, ay, zB],
                  [xA, ay, zB],
                ],
                [0, 1, 0],
                [
                  [tu.u0, tu.vBot],
                  [tu.u1, tu.vBot],
                  [tu.u1, tu.vTop],
                  [tu.u0, tu.vTop],
                ],
                [ac, ac, ac, ac],
                ground ? [topLayer(tl), FACE.APRON] : null
              );
            }
          }
        }
      }

      if (!pos.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      if (ground) {
        g.setAttribute('aFace', new THREE.Uint8BufferAttribute(faces, 4));
        g.setAttribute('aShift', new THREE.Int8BufferAttribute(shifts, 4, true));
      } else g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      g.computeBoundingSphere();
      g.computeBoundingBox();
      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      chunks.push(mesh);
    }
  }
  void zone;
  if (ground) group.userData.ground = mat;
  return group;
}
