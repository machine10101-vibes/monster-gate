import { hash2 } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { W, WATER_Y, ZONE } from './terrain.js';
import { GRID } from './tiles.js';
import { countryOf } from './landBlend.js';

/**
 * Where two lands meet, their woods used to stop on the tile line: a wall of oaks, then bare meadow; green crowns,
 * then dead ash trees, ruled straight across the country. This pass runs after everything is planted and lets the
 * woods cross the line the way woods do.
 *
 * Each border gets a wandering edge of its own, a slow wave some sixteen steps to either side of the tile line with
 * a finer ripple on it. Ground between the tile line and that edge belongs, for its trees, to the land across the
 * line: trees standing there turn into the neighbour's kinds, where the neighbour's wood is the thicker one its
 * trees are planted out over the free ground, and where it is the thinner one trees make way. Where the two lands'
 * ground differs, the ground is already drawn across the line in lobes, and the trees follow the ground instead.
 * Everything is worked out from the place itself, so every hunter sees the same wood.
 */

const REACH = 16; // how far the wandering edge strays from the tile line
const RIPPLE = 5; // the finer ripple on it
const BAND = REACH + RIPPLE + 1;
/** How far inside a land its ground may be another country's: the plan's own rim, and the drawn border (landBlend.js). */
const FAR = 64;
/** How far a tree looks for the wood that belongs on the ground it stands on. */
const KIN = 30;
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
  /** Trees of one land (or of any, with no land given) within r of a spot. */
  near(x, z, r, land, out = []) {
    out.length = 0;
    for (let cz = Math.floor((z - r) / CELL); cz <= Math.floor((z + r) / CELL); cz++)
      for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) {
        const c = this.cells.get(cx + ',' + cz);
        if (!c) continue;
        for (const t of c) if ((!land || t.land === land) && !t.gone && (t.x - x) ** 2 + (t.z - z) ** 2 <= r * r) out.push(t);
      }
    return out;
  }
}

/** The country a kind of ground belongs to: 1 green, 2 snow, 3 ash. Sand, rock and laid ground belong to none. */
function climateOf(tile) {
  if (tile === TILE.GRASS || tile === TILE.FLOWER_GRASS || tile === TILE.DIRT) return 1;
  if (tile === TILE.SNOW || tile === TILE.FROST_GRASS || tile === TILE.ICE) return 2;
  if (tile === TILE.ASH || tile === TILE.BASALT || tile === TILE.CINDER) return 3;
  return 0;
}

/** The country of the ground at a spot: as it is drawn, or (with `plan`) as the land's own plan has it. */
function climateAt(land, x, z, plan = false) {
  const i = cellOf(land, x, z);
  if (i < 0) return 0;
  const tile = (!plan && land.look?.top ? land.look.top : land.data.top)[i];
  // In the ash country bare earth and cinder gravel are burnt ground like the ash beside them.
  if ((tile === TILE.DIRT || tile === TILE.GRAVEL) && countryOf(land) === 3) return 3;
  return climateOf(tile);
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
  const done = { turned: 0, planted: 0, cleared: 0, suited: 0 };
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
  // What ground each kind of tree is at home on, read off where its trees stand across the continent.
  const home = new Map();
  for (const t of log) {
    const c = t.land && !t.keep ? climateAt(t.land, t.x, t.z, true) : 0;
    if (!c) continue;
    let tally = home.get(t.parts);
    if (!tally) home.set(t.parts, (tally = [0, 0, 0, 0]));
    tally[c]++;
    tally[0]++;
  }
  const homeOf = (parts) => {
    const tally = home.get(parts);
    if (!tally || tally[0] < 8) return 0;
    for (let c = 1; c <= 3; c++) if (tally[c] >= tally[0] * 0.6) return c;
    return 0;
  };
  /** A tree may be planted, or stand in for another, only on the kind of ground its own wood grows on. */
  const suits = (tree, land, x, z) => {
    const ground = climateAt(land, x, z);
    const at = homeOf(tree.parts);
    return !ground || !at || ground === at;
  };
  // People are kept by name, monsters and fishing spots in lists.
  const spots = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
  const keepOff = [...spots(world.npcSpots), ...spots(world.monsterSpawns), ...spots(world.fishSpots)].filter((s) => Number.isFinite(s?.x) && Number.isFinite(s?.z));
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
    /** Whose trees grow at a spot that lies in `here`: `here`'s own, or those of the land across the line. */
    const ownerAt = (here, x, z) => ((vertical ? x : z) - line > woodEdgeOffset(line, vertical, x, z) ? b : a);
    // Trees standing on the far side of the wandering edge from their own land take the neighbour's kinds.
    for (const t of log) {
      if (t.gone || t.keep || t.turned || (t.land !== a && t.land !== b)) continue;
      const d = (vertical ? t.x : t.z) - line;
      if (Math.abs(d) > BAND) continue;
      const owner = ownerAt(t.land, t.x, t.z);
      if (owner === t.land || FIXED.has(t.parts.treeType)) continue;
      const i = cellOf(t.land, t.x, t.z);
      if (i < 0 || BLOCKED.has(t.land.data.zone[i])) continue;
      // The neighbour's wood as it stands just across the line from here.
      const reach = owner === b ? 8 : -8;
      const got = borrow(owner, t.land, t.x, t.z, vertical ? line + reach : t.x, vertical ? t.z : line + reach);
      // A thin wood takes over only as many trees as it would grow itself; the rest make way for its open ground.
      // (Both woods are counted the same way: as they stand just inside their own side of the line.)
      const mine = grid.near(vertical ? line - reach : t.x, vertical ? t.z : line - reach, LOOK, t.land, own).length;
      const share = got ? (got.theirs / Math.max(1, mine)) * 1.15 : 0;
      if (hash2(Math.round(t.x * 2), Math.round(t.z * 2), 59) > share) {
        if (share < 0.6) {
          world.unplaceTree(t, true);
          done.cleared += 1;
        }
        continue;
      }
      if (got.tree.parts.treeType === t.parts.treeType || !suits(got.tree, t.land, t.x, t.z)) continue;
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
        const owner = ownerAt(here, x, z);
        if (owner === here || !wild(world, here, x, z)) continue;
        const reach = owner === b ? 8 : -8;
        const got = borrow(owner, here, x, z, vertical ? line + reach : x, vertical ? z : line + reach);
        if (!got || got.theirs < got.ours * 1.4 + 2) continue;
        // As thick as the wood it comes from.
        const area = Math.PI * LOOK * LOOK * 0.5;
        const want = ((got.theirs - got.ours) / area) * STEP * STEP * 1.15;
        if (hash2(Math.round(x * 4), Math.round(z * 4), 83) > want) continue;
        const tree = got.tree;
        if (!suits(tree, here, x, z)) continue;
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

  // Then every tree near a border stands on its own kind of ground. A land's snow, ash or grass does not stop at
  // its tile: the plan runs a rim of the neighbour's ground inside the edge, and the drawn border sends lobes of
  // it further. Each land still planted its own trees over all of it, so oaks stood in the snow, frozen pines
  // on the meadow and burnt trunks in green grass. Such a tree turns into one of the wood that grows nearest on
  // that ground.
  const kin = [];
  for (const t of log) {
    if (t.gone || t.keep || !t.land || !landOf.has(t.land.x0 + ',' + t.land.z0) || FIXED.has(t.parts.treeType)) continue;
    const lx = t.x - t.land.x0;
    const lz = t.z - t.land.z0;
    const near = (lx < FAR && landOf.has(t.land.x0 - W + ',' + t.land.z0)) || (lx > W - FAR && landOf.has(t.land.x0 + W + ',' + t.land.z0))
      || (lz < FAR && landOf.has(t.land.x0 + ',' + (t.land.z0 - W))) || (lz > W - FAR && landOf.has(t.land.x0 + ',' + (t.land.z0 + W)));
    if (!near) continue;
    const ground = climateAt(t.land, t.x, t.z);
    const at = homeOf(t.parts);
    if (!ground || !at || ground === at) continue;
    grid.near(t.x, t.z, KIN, null, kin);
    let n = 0;
    for (const o of kin) if (!o.keep && !FIXED.has(o.parts.treeType) && homeOf(o.parts) === ground && climateAt(o.land, o.x, o.z) === ground) kin[n++] = o;
    if (!n) continue;
    // The nearer woods count for more: the pick is among the closest few.
    kin.length = n;
    kin.sort((p, q) => (p.x - t.x) ** 2 + (p.z - t.z) ** 2 - ((q.x - t.x) ** 2 + (q.z - t.z) ** 2) || p.x - q.x || p.z - q.z);
    const pick = kin[Math.floor(hash2(Math.round(t.x * 2), Math.round(t.z * 2), 401) * Math.min(n, 6))];
    world.unplaceTree(t);
    world.place(pick.parts, t.x, t.y, t.z, t.rotY, pick.scale, { ...pick.opts, y: undefined });
    const put = log[log.length - 1];
    if (put && put.x === t.x && put.z === t.z) {
      put.land = t.land;
      put.turned = true;
      put.keep = true;
    }
    done.turned += 1;
    done.suited += 1;
  }
  return done;
}
