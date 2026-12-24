import { TILE } from '../engine/materials.js';
import { W as TW, ZONE } from './terrain.js';
import { noise, vnoise } from './volcanoDen.js';
import { fbm, smoothstep, clamp } from '../engine/voxel.js';
import { CELL, FALENSTINE as V, planFalenstine } from '../data/falenstine.js';
import { FIELDS, PONDS, REGION, REGION_TILES, ROADS, YARDS } from '../data/falenstineCountry.js';
import { CONTINENTS } from './continents.js';

/**
 * Falenstine's terrain as ordinary overworld lands: the walled city (its plan in src/data/falenstine.js) and the
 * country around it, a 576 by 576 region cut into sixteen 144 by 144 lands. The city sits in the south-middle; the
 * King's Road, the farm road, the east and west roads and the lanes run out of its three gates through downs,
 * woods, fields and ponds to the sea on every side.
 */

const R = REGION.size;
const OFX = REGION.offX;
const OFZ = REGION.offZ;

let cache = null;

/** Chaikin corner-cutting, so a road bends like a road. */
function smooth(pts, rounds = 3) {
  let p = pts;
  for (let k = 0; k < rounds; k++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i];
      const [bx, bz] = p[i + 1];
      q.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25], [ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}

/** The smoothed centreline of every road, in city-local coordinates. */
export function roadLines() {
  return ROADS.map((r) => ({ ...r, line: smooth(r.pts) }));
}

/** Distance to the nearest road, which road, and the distance travelled along it, for every region cell. */
function roadRaster() {
  const d = new Float32Array(R * R).fill(99);
  const id = new Uint8Array(R * R);
  const along = new Float32Array(R * R);
  const REACH = 22;
  roadLines().forEach((road, ri) => {
    let s = 0;
    for (let i = 0; i < road.line.length - 1; i++) {
      const [ax, az] = road.line[i];
      const [bx, bz] = road.line[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.ceil(len / 0.5));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const px = ax + (bx - ax) * t;
        const pz = az + (bz - az) * t;
        const cx = Math.round(px + OFX);
        const cz = Math.round(pz + OFZ);
        for (let z = cz - REACH; z <= cz + REACH; z++) {
          if (z < 0 || z >= R) continue;
          for (let x = cx - REACH; x <= cx + REACH; x++) {
            if (x < 0 || x >= R) continue;
            const dd = Math.hypot(x + 0.5 - OFX - px, z + 0.5 - OFZ - pz);
            const j = z * R + x;
            if (dd < d[j]) {
              d[j] = dd;
              id[j] = ri;
              along[j] = s + len * t;
            }
          }
        }
      }
      s += len;
    }
  });
  return { d, id, along };
}

/** 0 to 1: how firmly a field, farmyard or building pad holds the ground level. */
function flatRaster(PAD = 7) {
  const f = new Float32Array(R * R);
  for (const { rect } of [...FIELDS, ...YARDS]) {
    const [x0, z0, x1, z1] = rect;
    for (let z = Math.floor(z0 - PAD + OFZ); z <= Math.ceil(z1 + PAD + OFZ); z++) {
      if (z < 0 || z >= R) continue;
      for (let x = Math.floor(x0 - PAD + OFX); x <= Math.ceil(x1 + PAD + OFX); x++) {
        if (x < 0 || x >= R) continue;
        const lx = x - OFX;
        const lz = z - OFZ;
        const dd = Math.hypot(Math.max(x0 - lx, 0, lx - x1), Math.max(z0 - lz, 0, lz - z1));
        const v = smoothstep(PAD, 0, dd);
        if (v > f[z * R + x]) f[z * R + x] = v;
      }
    }
  }
  return f;
}

/**
 * 0 to 1: how much of the country's outer edge at `along` (cells from its north or west corner) faces open sea, from
 * the Casindora tiles just outside it. The change is eased across 30 cells at a tile corner, so a beach can start.
 */
function outerSea(side, along) {
  const cas = CONTINENTS.find((c) => c.id === 'casindora');
  const seaAt = (k) => {
    const k2 = clamp(k, 0, REGION.rows - 1);
    const t = side === 'w' ? cas.at(REGION.cx0 - 1, REGION.cz0 + k2) : side === 'e' ? cas.at(REGION.cx0 + REGION.cols, REGION.cz0 + k2) : cas.at(REGION.cx0 + clamp(k, 0, REGION.cols - 1), REGION.cz0 - 1);
    return !t || t.code === 'S' ? 1 : 0;
  };
  const f = along / TW - 0.5;
  const k = Math.floor(f);
  const t = smoothstep(0.3, 0.7, f - k);
  return seaAt(k) * (1 - t) + seaAt(k + 1) * t;
}

const inRect = (r, x, z) => x >= r[0] && x < r[2] && z >= r[1] && z < r[3];

/**
 * Where the south coast's waterline runs at city-local `lx`. Along the city's own frontage and harbour it stays on
 * the sea wall's line (V.seaZ); away from it the shore wanders in bays and points, and where a side of the country
 * faces open sea it curves north round the corner, so the country has no ruler-straight shore or square corner.
 */
function coastZ(lx, westSea, eastSea) {
  const C = V.city;
  const out = Math.max(C.x0 - 8 - lx, lx - (C.x1 + 8), 0);
  const k = smoothstep(0, 24, out);
  const n = (fbm(lx * 0.012, 3.7, 41, 3) - 0.5) * 2 + (vnoise(lx * 0.06, 9.1, 43) - 0.5) * 0.5;
  let z = V.seaZ + k * (n * 75 - 8);
  // Below the city's own wall the beach only widens (never reaching the wall), and not by the harbour mouth.
  const hx = Math.max(V.channel.x0 - 28 - lx, lx - (V.channel.x1 + 28), 0);
  z += (1 - k) * Math.max(0, n + 0.15) * 40 * smoothstep(4, 30, hx);
  const rx = lx + OFX;
  const corner = (d, sea) => (d < 120 ? sea * (1 - d / 120) ** 2 * 95 : 0);
  z -= Math.max(corner(rx, westSea), corner(R - 1 - rx, eastSea));
  // The shore never climbs onto a yard or field (Saltwick sits by the sea): keep a beach's width south of each.
  for (const { rect } of [...YARDS, ...FIELDS]) {
    const off = Math.max(rect[0] - lx, lx - rect[2], 0);
    if (off < 24) z = Math.max(z, rect[3] + 26 - off * 1.5);
  }
  return Math.min(z, R - OFZ - 4);
}

/** How far in from the country's outer edge its shore runs at `along` cells down that edge (6 to EDGE_WANDER). */
const EDGE_WANDER = 44;
function edgeWander(along, seed) {
  const n = vnoise(along * 0.018, seed * 0.37, seed) * 0.7 + vnoise(along * 0.06, 2.3, seed + 1) * 0.3;
  return 6 + (EDGE_WANDER - 6) * smoothstep(0.3, 0.7, n);
}

/** The whole region's terrain arrays (R by R), memoised: the lands, the minimap and the dressing share them. */
export function regionTerrain() {
  if (cache) return cache;
  const plan = planFalenstine();
  const road = roadRaster();
  const flat = flatRaster();
  const clear = flatRaster(15);
  const N = R * R;
  const H = new Float32Array(N);
  const zone = new Uint8Array(N);
  const top = new Uint8Array(N);
  const tint = new Float32Array(N * 3);
  const pathMask = new Float32Array(N);
  const forest = new Float32Array(N);
  const C = V.city;
  const westSea = outerSea('w', R - 40);
  const eastSea = outerSea('e', R - 40);
  const coastAt = new Float32Array(R);
  for (let rx = 0; rx < R; rx++) coastAt[rx] = coastZ(rx - OFX, westSea, eastSea);
  for (let rz = 0; rz < R; rz++) {
    for (let rx = 0; rx < R; rx++) {
      const i = rz * R + rx;
      const lx = rx - OFX;
      const lz = rz - OFZ;
      const inPlan = lx >= 0 && lz >= 0 && lx < V.w && lz < V.d;
      let c = inPlan ? plan.cls[lz * V.w + lx] : CELL.VOID;
      // The plan's open sea off the coast, away from the harbour channel, follows the wandering shore instead.
      if (c === CELL.WATER && lz >= V.seaZ && (lx < V.channel.x0 - 6 || lx >= V.channel.x1 + 6)) c = CELL.VOID;
      const n = noise(lx, lz, 6);
      const p = vnoise(lx * 0.2, lz * 0.2, 31);
      let h = V.ground + n * 0.04;
      let tile = TILE.GRASS;
      let r = 1;
      let g = 1;
      let b = 1;
      let zn = ZONE.TOWN;
      let fo = 0;
      if (c === CELL.WATER) {
        h = -2.4 + n * 0.1;
        tile = TILE.SAND;
        zn = ZONE.WATER;
        r = 0.7;
        g = 0.8;
        b = 0.9;
      } else if (c === CELL.VOID) {
        zn = ZONE.FIELD;
        const rd = road.d[i];
        const fl = flat[i];
        const north = Math.max(0, -lz) / 260;
        const coast = coastAt[rx];
        const beach0 = coast - 18;
        if (lz >= coast) {
          h = -2.4 + n * 0.1;
          tile = TILE.SAND;
          zn = ZONE.WATER;
        } else if (lz >= beach0) {
          // The beach slopes down into the sea.
          const t = (lz - beach0) / (coast - beach0);
          h = V.ground - 0.2 - t * 2.6 + n * 0.1;
          tile = TILE.SAND;
        } else {
          // Rolling downs that grow into hills toward the north, flat along the roads and under the farms.
          const big = fbm(lx * 0.011, lz * 0.011, 11, 4);
          const hh = clamp((big - 0.34) / 0.46, 0, 1);
          const near = smoothstep(3.5, 20, rd);
          h = V.ground + north * 2.4 + hh * hh * (1 + north * 5) * near * (1 - fl) + n * 0.05;
          const rough = vnoise(lx * 0.05, lz * 0.05, 8);
          if (h > V.ground + 3.4 && rough > 0.55) tile = TILE.MOSS_STONE;
          else if (p > 0.72) tile = TILE.FLOWER_GRASS;
          g = 0.94 + p * 0.12;
          r = 0.96 + rough * 0.06;
          // Woods: dense in the north and in the west and east, thin by the roads, none on the farms or the beach.
          // (West and east come on over a stretch of ground: a step there drew a ruled line through the woods.)
          let f = (fbm(lx * 0.02, lz * 0.02, 23, 3) - 0.4) * 2.4 + north * 0.6 + (smoothstep(0, -40, lx) + smoothstep(280, 320, lx)) * 0.25;
          f *= smoothstep(6, 14, rd) * (1 - smoothstep(0, 0.2, clear[i]));
          // The woods thin out into meadow before the country's border, on a ragged edge of their own. They used to
          // stand at full strength to within ten cells of it and stop there on a ruled line, with the meadow of the
          // land beyond on the other side.
          const dEdge = Math.min(rx, rz, R - 1 - rx, R - 1 - rz);
          if (dEdge < 52) f *= smoothstep(3, 12 + fbm(lx * 0.045, lz * 0.045, 37, 3) * 38, dEdge);
          f *= 1 - smoothstep(196, 226, lz);
          const dWall = Math.max(C.x0 - lx, lx - C.x1, C.z0 - lz, 0);
          f *= smoothstep(8, 20, dWall);
          fo = clamp(f, 0, 1);
          g -= fo * 0.1;
          r -= fo * 0.1;
        }
        // Ponds.
        for (const [px, pz, pr] of PONDS) {
          const d = Math.hypot(lx - px, lz - pz);
          if (d < pr + 5) {
            const t = smoothstep(pr + 5, pr - 3, d);
            h = h + (-0.9 - h) * t;
            if (t > 0.5) {
              tile = TILE.SAND;
              fo = 0;
            }
          }
        }
        // Fields and farmyards.
        if (lz < C.z1 && h > 0.9) {
          const field = FIELDS.find((f) => inRect(f.rect, lx, lz));
          if (field) {
            tile = TILE.FARMLAND;
            const stripe = Math.floor((lx - field.rect[0]) / 3) % 2;
            r = 0.9 - stripe * 0.1;
            g = 0.92 - stripe * 0.12;
            b = 0.9;
            fo = 0;
          } else if (p > 0.45 && YARDS.some((y) => inRect(y.rect, lx, lz) && !/^(shrine|gate|tower|barrow|aerie)/.test(y.id))) {
            tile = TILE.PATH;
            r = 0.96;
            g = 0.94;
            b = 0.9;
            fo = 0;
          }
        }
        // The roads.
        const ro = ROADS[road.id[i]];
        if (rd < ro.half && lz < C.z1 && h > 0.9) {
          tile = road.along[i] < ro.cobble ? (((lx + lz) % 7 === 0) ? TILE.FLAGSTONE : TILE.COBBLE) : TILE.PATH;
          pathMask[i] = 1;
          r = 0.94 + n * 0.1;
          g = 0.92 + n * 0.08;
          b = 0.86 + n * 0.08;
          fo = 0;
        } else if (rd < ro.half + 1.2 && lz < C.z1 && tile === TILE.GRASS) {
          tile = TILE.PATH;
          r = 0.9;
          g = 0.92;
          b = 0.8;
        }
        // Where the country's outer edge faces the sea it slopes into it; where Casindora's land goes on beyond it,
        // the ground runs on and the continent's own terrain meets it at the edge (src/world/casindoraTerrain.js).
        // The shoreline wanders up to EDGE_WANDER cells in from the edge in coves and headlands, never a ruled line.
        const fall = (d, sea, along, seed) => {
          if (sea <= 0) return 0;
          const dd = d - edgeWander(along, seed) * sea * smoothstep(4, 24, rd);
          return dd < 18 ? sea * Math.min(1.6, 1 - dd / 18) ** 2 * 6 : 0;
        };
        const drop = Math.max(fall(rx, outerSea('w', rz), rz, 61), fall(R - 1 - rx, outerSea('e', rz), rz, 67), fall(rz, outerSea('n', rx), rx, 71));
        if (drop > 0) {
          h -= drop;
          if (h < 0.7) {
            tile = TILE.SAND;
            fo = 0;
          }
        }
        if (h < 0.9 && lz < C.z1 && tile !== TILE.SAND) tile = TILE.SAND;
      } else if (c === CELL.WALL || c === CELL.BUILDING) {
        tile = TILE.COBBLE;
        r = 0.9;
        g = 0.9;
        b = 0.92;
      } else if (c === CELL.ROAD || c === CELL.PROP) {
        tile = (lx + lz) % 7 === 0 ? TILE.FLAGSTONE : TILE.COBBLE;
        r = 0.92 + n * 0.12;
        g = 0.9 + n * 0.1;
        b = 0.86 + n * 0.1;
        pathMask[i] = 1;
      } else if (c === CELL.QUAY) {
        h = V.quay;
        tile = TILE.FLAGSTONE;
        r = 0.9 + n * 0.12;
        g = 0.9 + n * 0.1;
        b = 0.9;
      } else if (c === CELL.LAWN) {
        tile = p > 0.62 ? TILE.FLOWER_GRASS : TILE.GRASS;
        r = 0.9;
        g = 1.04;
        b = 0.86;
        zn = ZONE.FIELD;
      } else if (c === CELL.GROUND) {
        tile = p > 0.55 ? TILE.GRASS : TILE.PATH;
        r = 0.95;
        g = 0.98;
        b = 0.88;
      }
      H[i] = h;
      zone[i] = zn;
      top[i] = tile;
      forest[i] = fo;
      tint[i * 3] = r;
      tint[i * 3 + 1] = g;
      tint[i * 3 + 2] = b;
    }
  }
  cache = { H, zone, top, tint, pathMask, forest, roadD: road.d, plan, size: R };
  return cache;
}

/** Height of the country at a city-local position (for tests and dressing before the world's own heightAt exists). */
export const regionHeight = (lx, lz) => {
  const t = regionTerrain();
  const x = Math.floor(lx + OFX);
  const z = Math.floor(lz + OFZ);
  return x < 0 || z < 0 || x >= R || z >= R ? -3 : t.H[z * R + x];
};

/** The sixteen lands, ready for the world's land list. */
export function generateFalenstineLands() {
  const all = regionTerrain();
  const casindora = CONTINENTS.find((c) => c.id === 'casindora');
  const lands = [];
  for (let row = 0; row < REGION.rows; row++) {
    for (let col = 0; col < REGION.cols; col++) {
      const cx = REGION.cx0 + col;
      const cz = REGION.cz0 + row;
      const tile = casindora.at(cx, cz);
      const bx = col * TW;
      const bz = row * TW;
      const n = TW * TW;
      const data = {
        H: new Float32Array(n),
        zone: new Uint8Array(n),
        top: new Uint8Array(n),
        tint: new Float32Array(n * 3),
        pathMask: new Float32Array(n),
        slope: new Float32Array(n),
        forest: new Float32Array(n),
        rampFlag: new Uint8Array(n),
        mineRel: new Uint8Array(n),
      };
      for (let z = 0; z < TW; z++) {
        for (let x = 0; x < TW; x++) {
          const s = (bz + z) * R + bx + x;
          const d = z * TW + x;
          data.H[d] = all.H[s];
          data.zone[d] = all.zone[s];
          data.top[d] = all.top[s];
          data.pathMask[d] = all.pathMask[s];
          data.forest[d] = all.forest[s];
          data.tint[d * 3] = all.tint[s * 3];
          data.tint[d * 3 + 1] = all.tint[s * 3 + 1];
          data.tint[d * 3 + 2] = all.tint[s * 3 + 2];
        }
      }
      const inCity = col >= 1 && col <= 2 && row >= 2;
      lands.push({
        role: 'ring',
        kind: 'falenstine',
        x0: (tile.gx - 4) * TW,
        z0: (tile.gz - 5) * TW,
        data,
        tileId: tile.id,
        banner: inCity ? V.banner : ['Falenstine Marches', REGION_TILES[row][col]],
        shade: 0,
        rim: {},
        arctic: false,
        volcanic: false,
        jungle: false,
        desert: false,
        silverrun: false,
        emberAt: () => 0,
        chillAt: () => 0,
        detailBiome: null,
      });
    }
  }
  return lands;
}

/** Kept for callers of the old name. */
export const falenstineTerrain = regionTerrain;
