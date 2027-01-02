import { hash2, fbm } from '../engine/voxel.js';
import { TILE } from '../engine/materials.js';
import { ZONE, rolledCorners, rolledHeight } from './terrain.js';
import { CAS_ORIGIN, CAS_TILE } from '../data/casindora.js';
import { kitFor, BIOME_DETAIL } from './enrich.js';
import { casindoraModels, buildStoneBridge } from './casindoraModels.js';
import { dressFallenSphere } from './fallenSphere.js';
import { dressBrokenSeal, dressBuriedSphinx, dressDrownedRoad, dressHollowStump, dressPowderDoor, dressSilentWell } from './gateLandmarks.js';
import { dressOpenBook, dressTornTent } from './midGates.js';
import { dressSableGatehouse } from './sableGatehouse.js';
import { spawnRealmFolk } from '../entities/ambient.js';
import { dressTown } from './casindoraTowns.js';
import { casindoraTownModels } from './casindoraTownModels.js';
import { CAS_FISH_SPOTS } from '../data/casindoraFishing.js';
import { raiseWilds, sowWilds } from './casindoraWilds.js';
import { casFlowerAt } from './casindoraCharacter.js';
import { dressCoveLandings, jettySite, layJetty } from './casindoraJetty.js';

/**
 * Dressing for one streamed Casindora tile: the plants and rocks of its biomes, then whatever of the plan stands on
 * it (Durnhal Hold and its dwarves, the mining canyons, bridges, camps, landings, ruins, watchtowers, waymarks, reeds
 * and lilies). Everything is placed from the tile's own height data, because the tile is not in the world yet while
 * it is dressed, and the same position always gets the same prop. A generator: it yields between row bands so a
 * tile is dressed over a few frames.
 */

const T = CAS_TILE;
const BIO = 'SMFJHPIVWECLR';
/** Each biome code's planting kit (see enrich.js) and how full it grows. */
const KIT_OF = { S: 'strand', M: 'meadow', F: 'forest', J: 'jungle', H: 'river', P: 'forest', I: 'arctic', V: 'volcanic', W: 'oasis', E: 'oasis', C: 'coast', L: 'lake', R: 'river' };
const RECIPE = {
  ...Object.fromEntries(Object.entries(KIT_OF).map(([c, k]) => [c, BIOME_DETAIL[k] || BIOME_DETAIL.meadow])),
  F: { ...BIOME_DETAIL.forest, grove: 0.62, trees: 0.4 },
  J: { ...BIOME_DETAIL.jungle, grove: 0.6, trees: 0.3, under: 0.34 },
  P: { grove: 0.2, trees: 0.2, under: 0.12, meadow: 0.08, tufts: 0.06, lone: 0.004, rocks: 0.03, timber: 0.002 },
  W: { grove: 0.04, trees: 0.06, under: 0.16, meadow: 0.06, tufts: 0.08, lone: 0.002, rocks: 0.03, timber: 0.003, rockSize: 1.6 },
  E: { grove: 0.02, trees: 0.04, under: 0.1, meadow: 0.04, tufts: 0.06, lone: 0.001, rocks: 0.012, timber: 0.004 },
  H: { grove: 0.3, trees: 0.22, under: 0.3, meadow: 0.28, tufts: 0.14, lone: 0.008, rocks: 0.004, timber: 0.006 },
};
const SNOWY = new Set([TILE.SNOW, TILE.ICE]);
const ASHY = new Set([TILE.ASH, TILE.BASALT, TILE.OBSIDIAN, TILE.CINDER, TILE.LAVA].filter((t) => t !== undefined));
const BARE = new Set([TILE.PATH, TILE.COBBLE, TILE.FLAGSTONE, TILE.GRAVEL].filter((t) => t !== undefined));

/** One model from a list of models (a single model given in its place is that model). */
const pick = (list, k) => {
  if (!Array.isArray(list) || !list.length) return null;
  if (!Array.isArray(list[0])) return list;
  return list[Math.floor(k * list.length) % list.length];
};

/** The plan's places that are in the rectangle [x0, z0, x1, z1] (continent cells), widened by `pad`. */
const within = (x, z, b, pad = 0) => x >= b[0] - pad && x < b[2] + pad && z >= b[1] - pad && z < b[3] + pad;

export function* dressCasTile(world, tile, data, ctx, plan) {
  const M = world.models;
  if (!M || !plan) return;
  const C = casindoraModels();
  const kits = (world.__casKits ||= {});
  const kit = (name) => (kits[name] ||= name === 'alpine' ? alpineKit(kitFor('arctic', M), M) : kitFor(name, M));
  const { x0: WX, z0: WZ } = tile.info;
  // Continent cells of the tile's corner.
  const X0 = WX - CAS_ORIGIN.x;
  const Z0 = WZ - CAS_ORIGIN.z;
  const box = [X0, Z0, X0 + T, Z0 + T];
  const idx = (lx, lz) => Math.min(T - 1, Math.max(0, Math.floor(lz))) * T + Math.min(T - 1, Math.max(0, Math.floor(lx)));
  /** Ground height under a tile-local point, where the rolling ground is drawn (as the world reads it: world.landHeight). */
  const corners = tile.land?.corners || rolledCorners(data.H, T, T, (x, z) => data.ring?.get(x + ',' + z) ?? null);
  if (tile.land) tile.land.corners = corners;
  const yAt = (lx, lz) => rolledHeight(data.H, data.zone, corners, T, T, lx, lz);
  const inTile = (lx, lz) => lx >= 0.5 && lz >= 0.5 && lx < T - 0.5 && lz < T - 0.5;
  // A coarse claim grid (2 cells) so nothing stands in anything else.
  const OCC = T / 2;
  const occ = new Uint8Array(OCC * OCC);
  const claim = (lx, lz, r) => {
    const g0x = Math.max(0, Math.floor((lx - r) / 2));
    const g1x = Math.min(OCC - 1, Math.floor((lx + r) / 2));
    const g0z = Math.max(0, Math.floor((lz - r) / 2));
    const g1z = Math.min(OCC - 1, Math.floor((lz + r) / 2));
    for (let z = g0z; z <= g1z; z++) for (let x = g0x; x <= g1x; x++) occ[z * OCC + x] = 1;
  };
  const taken = (lx, lz) => {
    const gx = Math.floor(lx / 2);
    const gz = Math.floor(lz / 2);
    return gx < 0 || gz < 0 || gx >= OCC || gz >= OCC ? false : occ[gz * OCC + gx] === 1;
  };
  /** Place a model at a tile-local point (on the ground unless y is given). */
  const put = (parts, lx, lz, rot = 0, scale = 1, opts = {}) => {
    if (!parts) return;
    const y = opts.y ?? yAt(lx, lz);
    ctx.place(parts, WX + lx, y, WZ + lz, rot, scale, opts);
  };
  const solid = (parts, lx, lz, rot, scale, r, opts = {}) => {
    put(parts, lx, lz, rot, scale, opts);
    if (r > 0) ctx.circle(WX + lx, WZ + lz, r);
    claim(lx, lz, Math.max(r, 1));
  };
  const L = (X, Z) => [X - X0, Z - Z0];

  /* ------------------------------------------------ 1. the landmarks first, so the planting leaves them room ------------------------------------------------ */

  const after = [];
  for (const p of plan.pads) {
    const cx = (p.x0 + p.x1) / 2;
    const cz = (p.z0 + p.z1) / 2;
    // The whole pad and a margin stay clear of trees, in every tile it reaches into (a pad can straddle a tile edge).
    // The margin is a ragged one with rounded corners, read from the place itself so both tiles of a straddling
    // pad agree: four cells all round drew every clearing in a wood as a ruled square.
    const PM = 13;
    if (p.x1 + PM < box[0] || p.x0 - PM >= box[2] || p.z1 + PM < box[1] || p.z0 - PM >= box[3]) continue;
    const [a0, b0] = L(p.x0, p.z0);
    const [a1, b1] = L(p.x1, p.z1);
    for (let z = Math.floor((b0 - PM) / 2) * 2; z <= b1 + PM; z += 2) {
      for (let x = Math.floor((a0 - PM) / 2) * 2; x <= a1 + PM; x += 2) {
        const out = Math.hypot(Math.max(a0 - x, 0, x - a1), Math.max(b0 - z, 0, z - b1));
        if (out < 2.5 + fbm((X0 + x) * 0.11, (Z0 + z) * 0.11, 143, 2) * 10) claim(x + 1, z + 1, 0.5);
      }
    }
    if (!within(cx, cz, box)) continue;
    const [lx, lz] = L(cx, cz);
    const hw = (p.x1 - p.x0) / 2;
    const hd = (p.z1 - p.z0) / 2;
    dressPad(p, { lx, lz, hw, hd, C, M, put, solid, claim, yAt, data, idx, inTile, after, world, WX, WZ, ctx });
    yield;
  }

  // Landings down on the shore, away from their village.
  dressCoveLandings({ put, claim, yAt, data, idx, inTile, WX, WZ, ctx }, X0, Z0);

  // The fishing banks (src/data/casindoraFishing.js): nothing grows or stands where a hunter fishes.
  for (const f of CAS_FISH_SPOTS) {
    const X = f.standX - CAS_ORIGIN.x;
    const Z = f.standZ - CAS_ORIGIN.z;
    if (!within(X, Z, box, 4)) continue;
    const [lx, lz] = L(X, Z);
    claim(lx, lz, 3);
    const [wx, wz] = L(f.x - CAS_ORIGIN.x, f.z - CAS_ORIGIN.z);
    claim((lx + wx) / 2, (lz + wz) / 2, 2);
    // An ice hole is cut in open ice, clear of the trees that grow on frozen Frostmere.
    claim(wx, wz, f.water === 'ice' ? 4 : 2);
  }

  for (const b of plan.bridges) {
    if (!within(b.x, b.z, box)) continue;
    const [lx, lz] = L(b.x, b.z);
    put(buildStoneBridge(b.span, b.width), lx, lz, Math.atan2(-b.dz, b.dx), 1, { y: b.deck });
    claim(lx, lz, b.span / 2 + 2);
  }

  for (const c of plan.canyons) {
    if (!c.line.box || !within((c.line.box[0] + c.line.box[2]) / 2, (c.line.box[1] + c.line.box[3]) / 2, box, T + c.half)) continue;
    dressCanyon(c, { C, M, put, solid, claim, taken, yAt, data, idx, inTile, L, ctx, WX, WZ });
    yield;
  }

  // Waymarks along every road, a cairn at the bends.
  for (const r of plan.roads) {
    const pts = r.line.pts;
    for (let i = 40; i < pts.length - 10; i += 120) {
      const [X, Z] = pts[i];
      if (!within(X, Z, box)) continue;
      const [nx, nz] = pts[Math.min(pts.length - 1, i + 2)];
      const dx = nx - X;
      const dz = nz - Z;
      const d = Math.hypot(dx, dz) || 1;
      const side = (r.half || 2) + 1.6;
      const [lx, lz] = L(X - (dz / d) * side, Z + (dx / d) * side);
      if (!inTile(lx, lz) || taken(lx, lz) || data.wet[idx(lx, lz)]) continue;
      solid(i % 360 === 40 ? C.waymark : pick(C.cairns, hash2(X, Z, 5)), lx, lz, Math.atan2(dx, dz), 1, 0.4);
    }
  }
  // A signpost where each trail leaves the road it starts from.
  for (const r of plan.roads) {
    if (!r.trail) continue;
    const pts = r.line.pts;
    const i = Math.min(pts.length - 3, 7);
    if (i < 1) continue;
    const [X, Z] = pts[i];
    if (!within(X, Z, box)) continue;
    const dx = pts[i + 2][0] - X;
    const dz = pts[i + 2][1] - Z;
    const d = Math.hypot(dx, dz) || 1;
    const side = (r.half || 1.5) + 1.4;
    const [lx, lz] = L(X + (dz / d) * side, Z - (dx / d) * side);
    if (!inTile(lx, lz) || taken(lx, lz) || data.wet[idx(lx, lz)] || data.kind[idx(lx, lz)] || data.pathMask[idx(lx, lz)]) continue;
    solid(M.sign, lx, lz, Math.atan2(dx, dz), 1, 0.3);
  }
  yield;

  // Walls, waymarks, fields, crags and drifts, before the trees, so the woods grow round them (casindoraWilds.js).
  const wilds = { M, plan, X0, Z0, data, idx, inTile, taken, claim, yAt, put, solid, ctx, WX, WZ, density: world.quality?.scatter ?? world.quality?.density ?? 1 };
  yield* raiseWilds(wilds);

  /* ------------------------------------------------ 2. the land itself: groves, meadows, rocks ------------------------------------------------ */

  const seed = 7100 + tile.info.cx * 31 + tile.info.cz * 17;
  const step = 2.1;
  for (let gz = 1; gz < T - 1; gz += step) {
    for (let gx = 1; gx < T - 1; gx += step) {
      const lx = gx + (hash2(gx * 3.1 + X0, gz + Z0, seed) - 0.5) * step;
      const lz = gz + (hash2(gx + X0, gz * 2.7 + Z0, seed + 1) - 0.5) * step;
      if (!inTile(lx, lz) || taken(lx, lz)) continue;
      const i = idx(lx, lz);
      const top = data.top[i];
      if (data.kind[i] || data.wet[i] || data.pathMask[i] || BARE.has(top)) continue;
      if (data.nearRoad[i] < 2.2) continue;
      const slope = data.slope[i];
      const X = X0 + lx;
      const Z = Z0 + lz;
      const code = BIO[data.biome[i]] || 'M';
      // Banks: reeds in the shallows of rivers and lakes.
      if (data.nearRiver[i] < 1.6 || nearWater(data, lx, lz, 2)) {
        const bank = hash2(X, Z, seed + 40);
        if (bank < 0.4) put(pick(M.reeds, hash2(X, Z, seed + 41)), lx, lz, hash2(X, Z, 3) * 6.28, 0.9 + hash2(Z, X, 4) * 0.5, { cover: true, detail: true });
        else if (bank > 0.93 && slope < 1.2) {
          // Stones the water has left along its edge.
          const rocks = kit(SNOWY.has(top) ? 'arctic' : ASHY.has(top) ? 'volcanic' : KIT_OF[code] || 'meadow').rocks;
          const s = 0.55 + hash2(Z, X, seed + 42) * 0.5;
          if (rocks?.length) solid(pick(rocks, hash2(X, Z, seed + 43)), lx, lz, hash2(X, Z, 44) * 6.28, s, 0.4 * s);
        }
        continue;
      }
      if (slope > 1.5) {
        // Steep ground: only the odd boulder clinging on.
        if (hash2(X, Z, seed + 50) < 0.05) solid(pick(kit(SNOWY.has(top) ? 'arctic' : ASHY.has(top) ? 'volcanic' : code === 'E' || code === 'W' ? 'oasis' : 'meadow').rocks, hash2(X, Z, 51)), lx, lz, hash2(X, Z, 52) * 6.28, 0.9 + hash2(Z, X, 53) * 0.8, 0.5);
        continue;
      }
      // The ground's own look decides the kit where it differs from the biome: snow on the high peaks, ash, sand.
      let kitName = KIT_OF[code] || 'meadow';
      let recipe = RECIPE[code] || RECIPE.M;
      if (SNOWY.has(top)) {
        kitName = 'arctic';
        recipe = code === 'P' ? { ...RECIPE.P, trees: 0.08, grove: 0.1 } : BIOME_DETAIL.arctic;
      } else if (ASHY.has(top)) {
        kitName = 'volcanic';
        recipe = BIOME_DETAIL.volcanic;
      } else if (top === TILE.SAND && code !== 'E' && code !== 'W') {
        kitName = 'strand';
        recipe = BIOME_DETAIL.strand;
      }
      // On the ledges and the floor of a red-rock canyon the desert's own things grow, whatever country it is cut through.
      if (redRock(data, i)) {
        kitName = 'oasis';
        recipe = RECIPE.W;
      }
      // Bare rock in a snowfield keeps its own planting, but what grows there stands in the snow.
      if (kitName !== 'arctic' && inSnow(data, i)) kitName = 'alpine';
      const K = kit(kitName);
      const r = hash2(X * 1.3, Z * 1.7, seed + 2);
      const k = hash2(X * 0.7, Z * 0.9, seed + 3);
      const grove = fbm(X * 0.03, Z * 0.03, seed % 97 + 11, 3) + data.forest[i] * 0.25;
      const patch = fbm(X * 0.09 + 7, Z * 0.09, 13, 2);
      const forestLine = 0.66 - recipe.grove * 0.32;
      const rot = Math.floor(hash2(X, Z, seed + 6) * 4) * (Math.PI / 2);
      const tree = (list, big) => {
        const s = (big ? 0.95 + k * 0.3 : 0.8 + hash2(X * 7, Z * 3, seed + 5) * 0.5) * (recipe.size || 1);
        const parts = pick(list, k);
        if (!parts) return;
        put(parts, lx, lz, rot, s, { detail: true });
        ctx.circle(WX + lx, WZ + lz, 0.32 * s);
        claim(lx, lz, 1.2 * s);
      };
      const small = (list, s) => put(pick(list, k), lx, lz, hash2(X, Z, seed + 8) * 6.28, s, { cover: true, detail: true });
      // Meadow flowers grow in drifts: up to three more of the kind round the first, each on open ground of its own.
      // On turf they are the ones that grow in this part of the country (casindoraCharacter.js).
      const wild = M.land?.flowers && (top === TILE.GRASS || top === TILE.FLOWER_GRASS) && code !== 'J' ? casFlowerAt(X, Z, code) : null;
      const drift = (kitList, s) => {
        const list = wild && r > recipe.meadow * 0.3 ? M.land.flowers[wild] : kitList;
        small(list, s);
        const more = Math.floor(hash2(X * 3.3, Z * 5.1, seed + 61) * 4);
        for (let q = 0; q < more; q++) {
          const ax = lx + (hash2(X + q * 7.1, Z, seed + 62) - 0.5) * 3.4;
          const az = lz + (hash2(X, Z + q * 5.3, seed + 63) - 0.5) * 3.4;
          if (!inTile(ax, az) || taken(ax, az)) continue;
          const a = idx(ax, az);
          if (data.kind[a] || data.wet[a] || data.pathMask[a] || BARE.has(data.top[a]) || data.nearRoad[a] < 2.2 || data.slope[a] > 1.1 || data.nearRiver[a] < 1.6) continue;
          put(pick(list, hash2(X + q, Z - q, seed + 64)), ax, az, hash2(X - q, Z + q, seed + 65) * 6.28, s * (0.8 + hash2(X + q, Z + q, seed + 66) * 0.45), { cover: true, detail: true });
        }
      };
      if (grove > forestLine && slope < 1.1) {
        if (r < recipe.trees) tree(K.trees, false);
        else if (r < recipe.trees + recipe.under) small(K.under, 0.9 + k * 0.4);
      } else if (grove > forestLine - 0.06) {
        if (r < recipe.trees * 0.3) tree(K.trees, false);
        else if (r < recipe.trees * 0.3 + recipe.under * 0.6) small(K.under, 0.85 + k * 0.4);
        else if (r < recipe.trees * 0.3 + recipe.under * 0.6 + recipe.meadow * 0.5) drift(K.meadow, 1);
      } else if (patch > 0.56 && r < recipe.meadow) drift(K.meadow, 1);
      else if (r < recipe.tufts) small(K.tufts, 0.9 + k * 0.3);
      else if (r > 1 - recipe.lone) tree(K.big, true);
      else if (r > 1 - recipe.lone - recipe.rocks) {
        const s = (1.1 + k * 0.9) * (recipe.rockSize || 1);
        solid(pick(K.rocks, hash2(X, Z, seed + 23)), lx, lz, k * 6.28, s, 0.5 * s);
      } else if (r > 1 - recipe.lone - recipe.rocks - recipe.timber) solid(pick(K.timber, k), lx, lz, k * 6.28, 1.1, 0.5);
    }
    if ((Math.round(gz / step) & 7) === 0) yield;
  }

  // Lilies on still water near the shore of lakes and ponds.
  for (let lz = 2; lz < T - 2; lz += 3) {
    for (let lx = 2; lx < T - 2; lx += 3) {
      const i = idx(lx, lz);
      if (data.kind[i] !== 2) continue;
      const X = X0 + lx;
      const Z = Z0 + lz;
      if (hash2(X, Z, seed + 60) > 0.18 || !nearDry(data, lx, lz, 5)) continue;
      put(pick(M.lily, hash2(X, Z, 61)), lx, lz, hash2(X, Z, 62) * 6.28, 1, { y: data.water[i] + 0.02, detail: true, cover: true });
    }
  }

  yield* sowWilds(wilds);

  tile.after = after;
}

/** Does the ground at cell i look like snow: drawn as snow, or rock dusted white with frost? */
function inSnow(data, i) {
  if (SNOWY.has((data.drawn?.top || data.top)[i])) return true;
  // (Frost is blue-white. Red canyon rock is as bright in the red alone, and snowy pines grew on its desert walls.)
  return data.top[i] === TILE.STONE && data.tint[i * 3] > 1.2 && data.tint[i * 3 + 2] >= data.tint[i * 3];
}

/** Is cell i cut into a canyon of red rock? */
function redRock(data, i) {
  return data.zone[i] === ZONE.MINE && data.tint[i * 3] > data.tint[i * 3 + 2] * 1.4;
}

/** What grows on the rock of a snowfield: the arctic kit, with only its evergreens for trees. */
function alpineKit(arctic, M) {
  const pines = [...M.snowPines, ...(M.arctic?.frostPines || M.snowPines)];
  return { ...arctic, trees: pines, big: pines };
}

/** Is there open water within r cells of a dry cell? */
function nearWater(data, lx, lz, r) {
  const x = Math.floor(lx);
  const z = Math.floor(lz);
  for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
    const nx = x + dx;
    const nz = z + dz;
    if (nx < 0 || nz < 0 || nx >= T || nz >= T) continue;
    const k = data.kind[nz * T + nx];
    if (k === 2 || k === 3) return true;
  }
  return false;
}

/** Is there dry land within r cells of a water cell? */
function nearDry(data, lx, lz, r) {
  const x = Math.floor(lx);
  const z = Math.floor(lz);
  for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
    const nx = x + dx;
    const nz = z + dz;
    if (nx < 0 || nz < 0 || nx >= T || nz >= T) continue;
    if (!data.kind[nz * T + nx]) return true;
  }
  return false;
}

/* ------------------------------------------------------------------ the pads ------------------------------------------------------------------ */

const DWARF_SKINS = [0xe8b894, 0xd8a47c, 0xc89068, 0xf0c4a0];
const DWARF_BEARDS = [0x8a3a1a, 0xc8782a, 0x3a2a1e, 0xb8b4ac, 0x5a3a22, 0xe0c890];

const DWARVES = [
  ['thrain', 'King Thrainar Stonebeard', 'Lord of Durnhal', 0, -8, 0x6a2a2a, { hat: 'crown', hatColor: 0xe2b33c }, [
    'Durnhal has stood under this mountain for nine hundred winters. Mind your boots on my king-stones.',
    'The Deepdelve gives us iron, the Frostvein gives us ice-silver, and the Redgorge gives us copper. Monsters give us trouble.',
    'A hunter who clears the canyons of beasts will find the forges of Durnhal open to them.',
  ]],
  ['hilda', 'Hilda Anvilhand', 'Forgemistress', -6, 2, 0x3e3a38, { apron: 0x2a2420, bracer: true }, [
    'The Great Forge has not gone cold since my grandmother lit it. It will not go cold while I live.',
    'Bring me ore from the canyons and I will show you what fire can do with it.',
  ]],
  ['borin', 'Borin Deepdelve', 'Mine Foreman', 18, 6, 0x5a4a2a, { hat: 'cap', hatColor: 0x8a6a2a }, [
    'The Deepdelve runs three benches down to the iron floor. The adits go further. Much further.',
    'Something has been stealing the carts at night. Something big. We hear it breathing in the dark.',
  ]],
  ['gunna', 'Gunna Oreseeker', 'Prospector', -22, 8, 0x4a5a3a, {}, [
    'Gold glints in the Copperbluff walls if you know how to look. Most do not.',
    'The Frostvein in the far north-east has ice-silver in its walls. Cold work, and the wolves do not like visitors.',
  ]],
  ['dvalin', 'Dvalin Runecarver', 'Runesmith', 8, -2, 0x2a3a6a, { hat: 'hood', hatColor: 0x2a3a6a }, [
    'The runes on the Gate burn as long as the hold is true. They have never once gone dark.',
    'Each king-stone guarding the Gate bears the name of a king who died defending it.',
  ]],
  ['brokk', 'Brokk Ironfist', 'Gate Warden', -4, -12, 0x4a4c52, { bracer: true }, [
    'The King has given his word: hunters may take the Deep Road. Walk up to the Gate and it will open for you.',
    'Below the Gate lie the Durnhal Deeps, caverns older than the Hold. Tusk beetles nest there, and worse things in the magma rift.',
    'The stair up to the Gate is two hundred steps. Dwarves count them. Everyone else complains.',
  ]],
  ['sigrun', 'Sigrun Alesworth', 'Brewmistress', 14, 10, 0x7a4a2a, { apron: 0xd8c8b0 }, [
    'Stonebeard stout, brewed with Skymere water. The coldest, clearest water on Casindora.',
    'The falls on the Aldwater feed the whole valley below. You can hear them from the Gate at night.',
  ]],
  ['nori', 'Nori Cartwright', 'Hauler', -14, -2, 0x6a5a3a, {}, [
    'King\'s Road down to Falenstine, east way to Glasmere, highland road to the ice. I have hauled ore on all of them.',
    'Watch the Highmead bridge in spring. The Aldwater runs high and fast.',
  ]],
];

function dressPad(p, o) {
  const { lx, lz, hw, hd, C, M, put, solid, data, idx } = o;
  const free = (x, z) => {
    const i = idx(x, z);
    return o.inTile(x, z) && !data.pathMask[i] && data.nearRoad[i] > 2.5 && !data.kind[i];
  };
  const spotFree = (x, z, r) => free(x, z) && free(x - r, z - r) && free(x + r, z - r) && free(x - r, z + r) && free(x + r, z + r);
  const ring = (n, r, fn) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + hash2(lx, lz + k, 91) * 0.4;
      const x = lx + Math.cos(a) * r;
      const z = lz + Math.sin(a) * r;
      if (spotFree(x, z, 1)) fn(x, z, a, k);
    }
  };
  const camp = (tent, ore) => {
    ring(3, Math.min(hw, hd) * 0.55, (x, z, a, k) => solid(C.tents[(tent + k) % C.tents.length], x, z, -a + Math.PI / 2, 1, 1.6));
    ring(5, Math.min(hw, hd) * 0.85, (x, z, a, k) => {
      const parts = [C.timber, C.blocks, C.orePiles[ore % C.orePiles.length], M.crate[k % 2], M.barrel[k % 2]][k % 5];
      solid(parts, x, z, a, 1, 0.8);
    });
    if (spotFree(lx, lz, 1)) solid(C.brazier, lx, lz, 0, 1, 0.5);
    // What a working camp leaves about: split logs by the fire, a cask and a crate at a tent door, a signpost.
    for (const [parts, dx, dz, rot, r] of [[M.logs[0], 2.6, 1.8, 0.7, 0.6], [M.barrel[0], -2.8, -1.6, 0, 0.5], [M.crate[0], -3.6, -0.4, 0.5, 0.6], [M.stumps[0], 1.2, -2.8, 0, 0.5], [M.sign, hw * 0.7, hd * 0.75, 0, 0.3]]) {
      if (spotFree(lx + dx, lz + dz, r)) solid(parts, lx + dx, lz + dz, rot, 1, r);
    }
  };
  /** A cottage with a collider, if there is room for it. */
  const cottage = (parts, x, z, rot, bw, bd) => {
    if (!parts || !spotFree(x, z, 3.2)) return false;
    put(parts, x, z, rot, 1);
    o.ctx.box(o.WX + x, o.WZ + z, bw, bd);
    o.claim(x, z, 5);
    return true;
  };
  const TM = casindoraTownModels();
  switch (p.id) {
    case 'durnhal-gate': {
      // The Gate in the cliff at the back of the terrace, kings either side, braziers and pillars down the front.
      const back = lz - hd + 1;
      solid(C.holdGate, lx, back, 0, 1, 0);
      o.ctx.box(o.WX + lx, o.WZ + back - 3, 15, 3.5);
      // The King has opened the Deep Road to hunters: a dark stair before the doors, runes burning along it.
      put(casindoraTownModels().deepStair, lx, back + 2.6, 0, 1, { y: p.level + 0.01 });
      for (const s of [-1, 1]) {
        solid(C.dwarfKing, lx + s * 15.5, back + 3, 0, 1, 2.2);
        for (const k of [0, 1, 2]) {
          const z = back + 6 + k * 4.5;
          if (z > lz + hd - 1) continue;
          solid(k % 2 ? C.brazier : C.pillar, lx + s * 8, z, 0, 1, k % 2 ? 0.5 : 0.9);
        }
        solid(C.runeStones[(s + 1) / 2], lx + s * 19, lz + hd - 3, 0, 1, 0.8);
      }
      break;
    }
    case 'durnhal-town': {
      // Stone houses in two rows facing the square, the Great Forge at its head, rune stones and braziers, and the dwarves.
      solid(C.greatForge, lx - 8, lz - hd + 6, 0, 1, 0);
      o.ctx.box(o.WX + lx - 8, o.WZ + lz - hd + 6, 5.5, 4);
      let v = 0;
      for (const row of [-1, 1]) {
        for (let x = lx - hw + 7; x <= lx + hw - 7; x += 11) {
          const z = row < 0 ? lz - hd + 5 : lz + hd - 5;
          if (Math.abs(x - (lx - 8)) < 10 && row < 0) continue;
          if (!spotFree(x, z, 4)) continue;
          solid(C.dwarfHouses[v++ % C.dwarfHouses.length], x, z, row < 0 ? 0 : Math.PI, 1, 0);
          o.ctx.box(o.WX + x, o.WZ + z, 3.6, 2.8);
          o.claim(x, z, 5);
        }
      }
      for (const [dx, dz] of [[-16, 0], [0, 0], [16, 0], [-28, 3], [28, -3]]) if (spotFree(lx + dx, lz + dz, 1)) solid(C.brazier, lx + dx, lz + dz, 0, 1, 0.5);
      for (const [dx, dz, s] of [[-30, -6, 0], [30, 6, 1], [6, 4, 2]]) if (spotFree(lx + dx, lz + dz, 1)) solid(C.runeStones[s], lx + dx, lz + dz, 0, 1, 0.8);
      for (const [dx, dz, k] of [[-10, 3, 0], [-11, 5, 1], [12, -4, 2], [13, -3, 3]]) if (spotFree(lx + dx, lz + dz, 1)) solid([M.barrel[0], M.crate[0], C.timber, C.blocks][k], lx + dx, lz + dz, k, 1, 0.6);
      // The dwarves of Durnhal, made once, when the hunter first comes near.
      o.after.push((game) => {
        const w = game.world;
        if (w.__durnhalFolk) return;
        w.__durnhalFolk = true;
        const defs = [];
        DWARVES.forEach(([key, name, title, dx, dz, tunic, extra, lines], n) => {
          let x = lx + dx;
          let z = lz + dz;
          if (!spotFree(x, z, 0.6)) z += 2;
          const spot = `durnhal-${key}`;
          w.npcSpots[spot] = { x: o.WX + x, z: o.WZ + z };
          defs.push({
            id: `durnhal_${key}`,
            name,
            title,
            spot,
            yaw: 0,
            scale: 0.74,
            lines,
            roam: null,
            look: {
              skin: DWARF_SKINS[n % DWARF_SKINS.length],
              hair: DWARF_BEARDS[n % DWARF_BEARDS.length],
              hairStyle: n % 2 ? 'long' : 'short',
              tunic,
              sleeve: 0x8a7a62,
              pants: 0x3a3028,
              boots: 0x241a12,
              belt: true,
              beard: true,
              seed: 900 + n,
              ...extra,
            },
          });
        });
        w.durnhalFolk = spawnRealmFolk(game, defs);
      });
      break;
    }
    case 'blackrock-door': {
      // The Sundered Door: the rune gate stands against the cliff at the back of the bay (src/world/world.js
      // placeDelveGate). Round it, what is left of the dwarfs' ward on the old door: a pillar either side, rune
      // stones, the broken slabs, and the watch Durnhal keeps on it from the road.
      const back = lx - hw + 1.4;
      for (const s of [-1, 1]) {
        solid(C.pillar, back + 0.6, lz + s * 5.6, 0, 0.8, 1);
        solid(C.brazier, back + 4.5, lz + s * 4.6, 0, 1, 0.5);
        solid(C.runeStones[(s + 1) / 2], back + 7.5, lz + s * 5.4, s * 0.5, 1, 0.8);
      }
      solid(C.blocks, back + 2.6, lz - 4.2, 0.7, 0.9, 1);
      solid(C.blocks, back + 3.4, lz + 5.6, 2.1, 0.7, 0.9);
      solid(C.timber, lx + hw - 3, lz - hd + 2.2, 0.3, 1, 1);
      solid(C.blocks, lx + hw - 3.5, lz + hd - 2, 1.2, 0.8, 0.9);
      if (C.waymark) solid(C.waymark, lx + hw - 1.2, lz + 2.8, -Math.PI / 2, 1, 0.5);
      break;
    }
    case 'durnhal-quarry':
      for (let k = 0; k < 6; k++) {
        const x = lx + (hash2(k, 1, 77) - 0.5) * hw * 1.4;
        const z = lz + (hash2(k, 2, 77) - 0.5) * hd * 1.4;
        if (spotFree(x, z, 1)) solid(k < 4 ? C.blocks : C.crane, x, z, k * 1.3, 1, k < 4 ? 1.1 : 1.4);
      }
      break;
    case 'redgorge-camp':
      camp(1, 0);
      if (spotFree(lx + hw * 0.6, lz, 2)) solid(C.crane, lx + hw * 0.6, lz, 0, 1, 1.4);
      break;
    case 'cinder-works':
      camp(1, 2);
      break;
    case 'frostvein-camp':
      camp(2, 1);
      break;
    case 'glasmere-landing':
    case 'gullhaven': {
      // A landing: a dock out over the water from the shore side of the pad, nets and barrels, a few tents.
      camp(0, 3);
      const site = jettySite(o, lx, lz, { from: Math.min(hw, hd), to: Math.max(hw, hd) + 45 });
      if (site) layJetty(o, p.id, site, { boat: 1, scheme: 'plain', seed: 2 });
      // A fishing hamlet rather than a camp site: two huts, a drying rack, a boat drawn up, a lamp at the lane.
      cottage(pick(TM.fishHuts, 0), lx - hw + 4.5, lz - hd + 4, 0, 2.8, 2.4);
      cottage(pick(TM.fishHuts, 1), lx + hw - 4.5, lz - hd + 4.5, 0, 2.8, 2.4);
      if (spotFree(lx - hw + 4, lz + hd - 3, 1.2)) solid(TM.fishRack, lx - hw + 4, lz + hd - 3, 0.3, 1, 1.2);
      if (spotFree(lx + hw - 4, lz + hd - 3.5, 1.2)) solid(pick(TM.rowboats, 0), lx + hw - 4, lz + hd - 3.5, 0.9, 1, 1.2);
      if (spotFree(lx + 2.5, lz + hd - 1.5, 0.4)) solid(M.lamp, lx + 2.5, lz + hd - 1.5, 0, 1, 0.3);
      break;
    }
    case 'vine-ruins': {
      const J = M.jungle || {};
      solid(pick(J.altar, 0), lx, lz, 0, 1.2, 1.4);
      ring(8, Math.min(hw, hd) * 0.7, (x, z, a, k) => solid(k % 4 === 0 ? pick(J.ruinArch, 0) : pick(J.ruinPillars, k / 8), x, z, -a, 1.1, 0.9));
      ring(4, Math.min(hw, hd) * 0.4, (x, z, a, k) => solid(pick(J.idols, k / 4), x, z, -a + Math.PI / 2, 1, 0.7));
      break;
    }
    case 'sunwell': {
      const D = M.desert || {};
      const J = M.jungle || {};
      ring(6, Math.min(hw, hd) * 0.8, (x, z, a, k) => solid(pick(J.palms, k / 6), x, z, a, 1, 0.4));
      ring(2, Math.min(hw, hd) * 0.45, (x, z, a, k) => solid(pick(D.tent, k / 2), x, z, -a, 1, 1.6));
      if (spotFree(lx, lz, 1)) solid(M.well, lx, lz, 0, 1, 1.2);
      break;
    }
    case 'mirewatch':
    case 'highmead':
      if (spotFree(lx, lz, 1)) solid(p.id === 'highmead' ? M.well : C.brazier, lx, lz, 0, 1, 1);
      ring(4, Math.min(hw, hd) * 0.6, (x, z, a, k) => solid(k % 2 ? M.hay : C.tents[0], x, z, -a, 1, 1.2));
      if (spotFree(lx + hw * 0.5, lz - hd * 0.5, 0.5)) solid(M.sign, lx + hw * 0.5, lz - hd * 0.5, 0, 1, 0.3);
      // A wayside stop: a keeper's cottage, a fenced hay yard, a cart's load of casks and a lamp for travellers.
      // Each steps back from the road until it has room, since a crossing's roads take the middle of its ground.
      {
        const back = (dx, dz, r, fn) => {
          const s = dz < 0 ? -1 : 1;
          for (let k = 0; k <= 10; k++) if (spotFree(lx + dx, lz + dz + s * k, r)) return fn(lx + dx, lz + dz + s * k);
        };
        back(-hw + 4.5, -hd + 4.5, 3.2, (x, z) => cottage(pick(TM.minerHouses, p.id === 'highmead' ? 0 : 2), x, z, Math.PI / 2, 3.2, 4));
        for (let k = 0; k < 4; k++) back(hw - 8 + k * 2, hd - 2, 0.6, (x, z) => solid(M.fence[k % M.fence.length], x, z, 0, 1, 0.5));
        if (p.id === 'highmead') {
          back(3, -hd + 2, 1.6, (x, z) => solid(C.tents[0], x, z, Math.PI / 2, 1, 1.2));
          back(-3, hd - 2, 1.2, (x, z) => solid(M.hay, x, z, 0.3, 1, 1.2));
          back(-7.5, hd - 1.5, 1.2, (x, z) => solid(M.well, x, z, 0, 1, 1));
        }
        for (const [parts, dx, dz, rot, r] of [[M.barrel[0], -3.2, 3.2, 0, 0.5], [M.barrel[1], -2.2, 3.8, 0, 0.5], [M.crate[0], -3.6, 4.6, 0.4, 0.6], [M.lamp, 3.4, -3, 0, 0.3], [M.logs[1], hw - 4, -hd + 3, 1.1, 0.6]]) {
          back(dx, dz, r, (x, z) => solid(parts, x, z, rot, 1, r));
        }
      }
      break;
    case 'rimewatch':
    case 'ember-watch':
      // A lookout: a tall pillar with a beacon on top, a cairn and a tent for the watch.
      solid(C.pillar, lx, lz, 0, 1.6, 1.4);
      put(C.brazier, lx, lz, 0, 1, { y: o.yAt(lx, lz) + 14.4 });
      if (spotFree(lx + 4, lz + 3, 1)) solid(C.tents[p.id === 'rimewatch' ? 2 : 1], lx + 4, lz + 3, 0.6, 1, 1.6);
      if (spotFree(lx - 4, lz + 2, 0.5)) solid(C.cairns[0], lx - 4, lz + 2, 0, 1, 0.6);
      break;
    case 'broken-seal':
      dressBrokenSeal(o);
      break;
    case 'buried-sphinx':
      dressBuriedSphinx(o);
      break;
    case 'fallen-sphere':
      dressFallenSphere(o);
      break;
    case 'sable-gatehouse':
      dressSableGatehouse(o);
      break;
    case 'drowned-road':
      dressDrownedRoad(o);
      break;
    case 'silent-well':
      dressSilentWell(o);
      break;
    case 'hollow-stump':
      dressHollowStump(o);
      break;
    case 'powder-door':
      dressPowderDoor(o);
      break;
    case 'torn-tent':
      dressTornTent(o);
      break;
    case 'open-book':
      dressOpenBook(o);
      break;
    default:
      if (p.town) dressTown(p, o);
      break;
  }
}

/* ------------------------------------------------------------------ the mining canyons ------------------------------------------------------------------ */

const CART = { granite: 2, basalt: 2, red: 0, ice: 1 };

function dressCanyon(c, o) {
  const { C, put, solid, claim, taken, data, idx, inTile, L, yAt } = o;
  const pts = c.line.pts;
  const mine = C.mines[c.rock] || C.mines.granite;
  for (let i = 0; i < pts.length; i += 3) {
    const [X, Z] = pts[i];
    const [lx, lz] = L(X, Z);
    if (!inTile(lx, lz)) continue;
    const j = Math.min(pts.length - 1, i + 3);
    const dx = pts[j][0] - X;
    const dz = pts[j][1] - Z;
    const d = Math.hypot(dx, dz) || 1;
    const ux = dx / d;
    const uz = dz / d;
    const floor = yAt(lx, lz);
    // Rails down the floor, a cart now and then, ore piles.
    if (i % 9 === 0 && !data.kind[idx(lx, lz)]) put(C.rails, lx, lz, Math.atan2(ux, uz), 1, { y: floor + 0.02 });
    if (i % 63 === 27 && !data.kind[idx(lx, lz)]) solid(C.carts[CART[c.rock] ?? 0], lx, lz, Math.atan2(ux, uz), 1, 0.9, { y: floor + 0.1 });
    // Out to each wall: an adit, scaffolds, veins in the face.
    for (const s of [-1, 1]) {
      const nx = -uz * s;
      const nz = ux * s;
      let wall = null;
      for (let r = 3; r < c.half + 12; r += 1) {
        const wx = lx + nx * r;
        const wz = lz + nz * r;
        if (!inTile(wx, wz)) break;
        if (yAt(wx, wz) > floor + 2.6) {
          wall = { x: lx + nx * (r - 1.5), z: lz + nz * (r - 1.5), r };
          break;
        }
      }
      if (!wall || taken(wall.x, wall.z)) continue;
      const face = Math.atan2(-nx, -nz);
      const roll = hash2(X * 3 + s, Z, 4040);
      if (i % 48 === (s > 0 ? 12 : 36)) {
        // Out from the wall far enough that none of its ledges stands in the mouth.
        solid(mine.entrance, wall.x - nx * 1.6, wall.z - nz * 1.6, face, 1, 0, { y: Math.min(yAt(wall.x - nx * 1.6, wall.z - nz * 1.6), floor + 0.6) });
        o.ctx.box(o.WX + wall.x - nx * 1.6, o.WZ + wall.z - nz * 1.6, 1.4, 1.4);
        claim(wall.x, wall.z, 4);
        const ox = wall.x - nx * 4;
        const oz = wall.z - nz * 4;
        if (!taken(ox + ux * 3, oz + uz * 3)) solid(mine.pile, ox + ux * 3, oz + uz * 3, roll * 6, 1, 0.8);
        if (!taken(ox - ux * 3, oz - uz * 3)) solid(C.brazier, ox - ux * 3, oz - uz * 3, 0, 1, 0.4);
      } else if (i % 48 === 24 && s > 0) {
        solid(C.scaffold, wall.x - nx * 0.5, wall.z - nz * 0.5, face, 1, 0);
        claim(wall.x, wall.z, 3);
      } else if (roll < 0.22) {
        // A vein in the rock face, set into it a little; one in twelve is gold.
        const vx = wall.x + nx * 1.2;
        const vz = wall.z + nz * 1.2;
        put(roll < 0.02 ? mine.gold : pick(mine.veins, roll * 40), vx, vz, face, 0.9 + roll * 2, { y: Math.min(yAt(vx, vz) - 0.6, floor + 1.4) });
      }
    }
  }
}
