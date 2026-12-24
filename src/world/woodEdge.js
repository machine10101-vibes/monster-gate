import { hash2 } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { W, WATER_Y, ZONE } from './terrain.js';
import { GRID } from './tiles.js';

/**
 * Where two lands meet, their woods used to stop on the tile line: a wall of oaks, then bare meadow; green crowns,
 * then dead ash trees, ruled straight across the country. This pass runs after everything is planted and lets the
 * woods cross the line the way woods do.
 *
 * Each border gets a wandering edge of its own, a slow wave some sixteen steps to either side of the tile line with
 * a finer ripple on it. Ground between the tile line and that edge belongs, for its trees, to the land across the
 * line: trees standing there turn into the neighbour's kinds, and where the neighbour's wood is the thicker one,
 * its trees are planted out over the free ground. Everything is worked out from the place itself, so every hunter
 * sees the same wood.
 */

const REACH = 16; // how far the wandering edge strays from the tile line
const RIPPLE = 5; // the finer ripple on it
const BAND = REACH + RIPPLE + 1;
const CELL = 8;
const LOOK = 20; // how far round a spot the neighbour's wood is sampled
const STEP = 2.6; // the planting lattice
const BLOCKED = new Set([ZONE.TOWN, ZONE.FARM, ZONE.GATE, ZONE.WATER, ZONE.LAKE, ZONE.MINE]);
/** Ground no tree is planted out on: streets, floors, fields, ice and fire. */
const BARE = new Set([TILE.COBBLE, TILE.BRICK, TILE.FARMLAND, TILE.PATH, TILE.ICE, TILE.LAVA, TILE.OBSIDIAN, TILE.FLAGSTONE, TILE.STONE, TILE.DARK_STONE]);
/** Trees too big, or too much of one place, to wander: nothing turns into them and they turn into nothing. */
const FIXED = new Set(['redwood', 'baobab', 'worldheart', 'mangrove', 'willow', 'ironbark']);

/** Smooth noise along a line: 0..1. */
function wave(t, seed) {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return hash2(i, seed, 71) * (1 - u) + hash2(i + 1, seed, 71) * u;
}

/** Smooth noise over the ground: 0..1. */
function ripple(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}

/**
 * How far the wood's edge lies from the tile line at a spot beside it: positive on the far (greater x or z) side.
 * It runs back to the line at both ends of the border, where four lands meet and no one of them owns the corner.
 */
export function woodEdgeOffset(line, vertical, x, z) {
  const along = vertical ? z : x;
  const s = ((along % W) + W) % W;
  const ends = Math.min(1, s / 18, (W - s) / 18);
  const seed = line * 3 + (vertical ? 1 : 2) + Math.floor(along / W) * 17;
  const slow = (wave(along / 23, seed) - 0.5) * 2 * REACH;
  const fine = (ripple(x / 6, z / 6, 913) - 0.5) * 2 * RIPPLE;
  return (slow + fine) * ends;
}

class Grid {
  constructor() {
    this.cells = new Map();
  }
  add(t) {
    const k = Math.floor(t.x / CELL) + ',' + Math.floor(t.z / CELL);
    let c = this.cells.get(k);
    if (!c) this.cells.set(k, (c = []));
    c.push(t);
  }
  /** Trees of one land within r of a spot. */
  near(x, z, r, land, out = []) {
    out.length = 0;
    for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++)
      for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) {
        const c = this.cells.get(cx + ',' + cz);
        if (!c) continue;
        for (const t of c) if (t.land === land && !t.gone && (t.x - x) ** 2 + (t.z - z) ** 2 <= r * r) out.push(t);
      }
    return out;
  }
}

function cellOf(land, x, z) {
  const lx = Math.floor(x) - land.x0;
  const lz = Math.floor(z) - land.z0;
  return lx < 0 || lz < 0 || lx >= W || lz >= W ? -1 : lz * W + lx;
}

function pathNear(D, i, r) {
  if (!D.pathMask) return false;
  const lx = i % W;
  const lz = (i - lx) / W;
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) {
      const x = lx + dx;
      const z = lz + dz;
      if (x >= 0 && z >= 0 && x < W && z < W && D.pathMask[z * W + x] > 0.05) return true;
    }
  return false;
}

/** Anything solid within r of a spot: a wall, a gate, a camp, a rock to mine. */
function solidNear(world, x, z, r) {
  for (let bz = Math.floor((z - r) / 4); bz <= Math.floor((z + r) / 4); bz++)
    for (let bx = Math.floor((x - r) / 4); bx <= Math.floor((x + r) / 4); bx++) {
      const list = world.buckets.get(bx + ',' + bz);
      if (!list) continue;
      for (const c of list) {
        if (c.type === 'c') {
          if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + r) ** 2) return true;
        } else if (Math.abs(c.x - x) < c.hw + r && Math.abs(c.z - z) < c.hd + r) return true;
      }
    }
  return false;
}

function spotsNear(list, x, z, r) {
  for (const s of list) if ((s.x - x) ** 2 + (s.z - z) ** 2 < r * r) return true;
  return false;
}

/** Wild ground a tree may stand on. */
function wild(world, land, x, z) {
  const D = land.data;
  const i = cellOf(land, x, z);
  if (i < 0) return false;
  const h = D.H[i];
  if (!(h > WATER_Y + 0.55) || h > 14) return false;
  if (BLOCKED.has(D.zone[i]) || BARE.has(D.top[i])) return false;
  if (D.slope && D.slope[i] > 1.3) return false;
  return !pathNear(D, i, 2);
}

/**
 * Let the woods cross every border between two of Noreldin's lands.
 * `world.treeLog` holds every tree planted so far; returns what was changed.
 */
export function blendWoodEdges(world) {
  const log = world.treeLog;
  const done = { turned: 0, planted: 0, cleared: 0 };
  if (!log?.length) return done;
  const landOf = new Map();
  // Noreldin's own grid: Oakhollow is its tile (4, 5).
  const onGrid = (land) => land.x0 >= -4 * W && land.x0 < (GRID - 4) * W && land.z0 >= -5 * W && land.z0 < (GRID - 5) * W;
  for (const land of world.lands || []) if (land.data?.H && land.data.top && onGrid(land)) landOf.set(land.x0 + ',' + land.z0, land);
  const grid = new Grid();
  for (const t of log) {
    t.land = world.landAt(t.x, t.z);
    if (t.land) grid.add(t);
  }
  const keepOff = [...(world.npcSpots || []), ...(world.monsterSpawns || []), ...(world.fishSpots || [])].filter((s) => Number.isFinite(s?.x) && Number.isFinite(s?.z));
  const donors = [];
  const own = [];

  /** A tree of the neighbour's wood for this spot, or null where the neighbour is no thicker than here. */
  const borrow = (from, at, x, z, px, pz) => {
    grid.near(px, pz, LOOK, from, donors);
    let n = 0;
    for (const t of donors) if (!t.keep && !FIXED.has(t.parts.treeType)) donors[n++] = t;
    donors.length = n;
    if (!n) return null;
    grid.near(x, z, LOOK, at, own);
    return { tree: donors[Math.floor(hash2(Math.round(x * 2), Math.round(z * 2), 337) * n) % n], theirs: n, ours: own.length };
  };

  const border = (a, b, vertical) => {
    const line = vertical ? b.x0 : b.z0;
    const from = vertical ? a.z0 : a.x0;
    // Trees standing on the far side of the wandering edge from their own land take the neighbour's kinds.
    for (const t of log) {
      if (t.gone || t.keep || t.turned || (t.land !== a && t.land !== b)) continue;
      const d = (vertical ? t.x : t.z) - line;
      if (Math.abs(d) > BAND) continue;
      const off = woodEdgeOffset(line, vertical, t.x, t.z);
      const owner = d > off ? b : a;
      if (owner === t.land || FIXED.has(t.parts.treeType)) continue;
      const i = cellOf(t.land, t.x, t.z);
      if (i < 0 || BLOCKED.has(t.land.data.zone[i])) continue;
      // The neighbour's wood as it stands just across the line from here.
      const reach = owner === b ? 8 : -8;
      const got = borrow(owner, t.land, t.x, t.z, vertical ? line + reach : t.x, vertical ? t.z : line + reach);
      // A thin wood takes over only as many trees as it would grow itself; the rest make way for its open ground.
      const share = got ? got.theirs / Math.max(1, grid.near(t.x, t.z, LOOK, t.land, own).length) : 0;
      if (hash2(Math.round(t.x * 2), Math.round(t.z * 2), 59) > share) {
        if (share < 0.6) {
          world.unplaceTree(t, true);
          done.cleared += 1;
        }
        continue;
      }
      if (got.tree.parts.treeType === t.parts.treeType) continue;
      const scale = got.tree.scale;
      world.unplaceTree(t);
      world.place(got.tree.parts, t.x, t.y, t.z, t.rotY, scale, { ...got.tree.opts, y: undefined });
      const put = log[log.length - 1];
      if (put && put.x === t.x && put.z === t.z) {
        put.land = t.land;
        put.turned = true;
        grid.add(put);
      }
      done.turned += 1;
    }
    // Where the neighbour's wood is the thicker, it grows out over the free ground this side of the edge.
    for (let s = from + STEP / 2; s < from + W; s += STEP)
      for (let d = -BAND; d <= BAND; d += STEP) {
        const jx = (hash2(Math.round(s * 10), Math.round(d * 10) + line, 11) - 0.5) * STEP * 0.9;
        const jz = (hash2(Math.round(s * 10), Math.round(d * 10) + line, 12) - 0.5) * STEP * 0.9;
        const x = Math.round(((vertical ? line + d : s) + jx) * 2) / 2 + 0.25;
        const z = Math.round(((vertical ? s : line + d) + jz) * 2) / 2 + 0.25;
        const dd = (vertical ? x : z) - line;
        const here = dd >= 0 ? b : a;
        const off = woodEdgeOffset(line, vertical, x, z);
        const owner = dd > off ? b : a;
        if (owner === here || !wild(world, here, x, z)) continue;
        const reach = owner === b ? 8 : -8;
        const got = borrow(owner, here, x, z, vertical ? line + reach : x, vertical ? z : line + reach);
        if (!got || got.theirs < got.ours * 1.4 + 2) continue;
        // As thick as the wood it comes from, thinning toward the wandering edge.
        const area = Math.PI * LOOK * LOOK * 0.5;
        const want = ((got.theirs - got.ours) / area) * STEP * STEP * 1.15;
        const depth = Math.min(1, Math.abs(dd - off) / 5 + 0.35);
        if (hash2(Math.round(x * 4), Math.round(z * 4), 83) > want * depth) continue;
        const tree = got.tree;
        const scale = tree.scale * (0.86 + hash2(Math.round(x * 4), Math.round(z * 4), 84) * 0.2);
        const room = Math.max(1.5, 1.25 * scale);
        if (!world.free(x, z, room) || world.overLedge(x, z, 0.5 * scale) || world.isWater(x, z)) continue;
        if (solidNear(world, x, z, 0.9 * scale) || spotsNear(keepOff, x, z, 3.2)) continue;
        world.putAt(tree.parts, x, z, hash2(Math.round(x * 4), Math.round(z * 4), 85) * Math.PI * 2, scale, { ...tree.opts, y: undefined });
        world.circle(x, z, 0.42 * scale);
        world.occupy(x, z, room * 0.8);
        world.treeDots.push({ x, z });
        const put = log[log.length - 1];
        if (put && put.x === x && put.z === z) {
          put.land = here;
          put.turned = true;
          grid.add(put);
        }
        done.planted += 1;
      }
  };

  for (const land of landOf.values()) {
    const east = landOf.get(land.x0 + W + ',' + land.z0);
    const south = landOf.get(land.x0 + ',' + (land.z0 + W));
    if (east) border(land, east, true);
    if (south) border(land, south, false);
  }
  return done;
}
