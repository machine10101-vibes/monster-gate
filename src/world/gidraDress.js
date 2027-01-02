import { clamp, fbm, hash2 } from '../engine/voxel.js';
import { GID_CODES, GID_LANDMARKS, GID_ORIGIN, GID_TILE } from '../data/gidra.js';
import { kitFor } from './enrich.js';
import { rolledCorners, rolledHeight } from './terrain.js';
import { GIDRA_MODELS as G } from './gidraModels.js';
import { cleared } from './gidraTerrain.js';
import { buildGidraAir } from './gidraAir.js';

/**
 * Dressing for one tile of Gidra: its landmark if it has one, then what grows and lies in each country, cell by cell, so
 * two countries mingle where their ground does. Settled by position alone: every player sees the same wood. A generator:
 * it yields between rows, so a tile is dressed over a few frames.
 */

const T = GID_TILE;
const pick = (list, k) => (list?.length ? list[Math.min(list.length - 1, Math.floor(k * list.length))] : null);

/** Where hunters are stopped by a landmark: circles [x, z, r] about its middle, before it is turned. */
const WALLS = {
  heartstone: [[0, 0, 4.2]],
  'first-prism': [[0, 0, 3.4], [2.6, 1.8, 1.7], [-3, 1.4, 2], [-1.4, -3, 1.6], [2.8, -2.6, 1.6], [9, 4.3, 1.3], [11.2, 2.5, 1.2], [13.2, 0.8, 1]],
  'ember-king': [[0, 0, 1.9]],
  'jade-gate': [[7.6, 0, 2.5], [-7.6, 0, 2.5]],
  'old-breath': [[0, 0, 5.2]],
  'mother-cap': [[0, 0, 1.9]],
  anvil: [-7, -3.8, -0.4, 3].flatMap((x) => [[x, -2, 2.4], [x, 2, 2.4]]).concat([[6.4, 0, 3.2], [9.4, 0, 2.2]]),
  'lone-baobab': [[0, 0, 3.3]],
  'hydra-skull': [[-3.9, -5.6, 1], [3.9, -5.6, 1], [-4.3, -3, 1], [4.3, -3, 1], [-4.1, 0, 0.9], [4.1, 0, 0.9], [-3.5, 3, 0.8], [3.5, 3, 0.8], [-2.9, 6, 0.8], [2.9, 6, 0.8], [-2.2, 8.8, 0.8], [2.2, 8.8, 0.8]],
  'long-ribs': Array.from({ length: 11 }, (_, k) => [(k - 5) * 3 + 0.5, 5.1 * (1 - Math.abs(k - 5) / 12) + 0.4, 0.5]).flatMap(([x, z, r]) => [[x, z, r], [x, -z, r]]),
  'twelve-tors': [[0, 0, 2.9], [6, 2.6, 2.4], [-5.4, 3.4, 2.3], [0.8, -6.2, 2.4]],
  'coral-throne': [[0, -1.2, 2.6], [3, -1.6, 1.6], [-3, -1.6, 1.6]],
  'bride-tree': [[0, 0, 1.8]],
  // The ways into the raids: what stands beside each gate and behind it. The gates are world.js's.
  'cracked-brow': [-1, 1].flatMap((s) => [[s * 8.6, -6.2, 2.4], [s * 11.4, -7.4, 2.6], [s * 7.4, -10, 2.6], [s * 10.6, -11, 3], [s * 4.4, -12.4, 3]]).concat([[0, -13, 3.2]]),
  'cloud-stair': [-1, 1].flatMap((s) => [[s * 8.2, -5, 1.3], [s * 8.2, -9.4, 1.3], [s * 4, -9.6, 1.6]]).concat([[0, -9.8, 2.4]]),
  'open-throat': [-1, 1].flatMap((s) => [[s * 8.4, -4.6, 1.7], [s * 7.7, -7.8, 1.5], [s * 6.9, -10.6, 1.4], [s * 5.8, -13.2, 1.3]]).concat([[0, -9.4, 2.6], [-3, -9, 2], [3, -9, 2]]),
};
/** What is set about one: [model, which of its list, x, z, turn, how wide it stands], about its middle before it is turned. */
const ABOUT = {
  'cracked-brow': [...[[-9.4, 1.6, 0], [10, 2.4, 1], [-12.6, -2, 3], [13, -1.4, 2], [-6.6, 9, 4], [7.4, 9.6, 5]].map(([x, z, k]) => ['raidPrisms', k, x, z, k * 1.3, 0.8]), ['raidStones', 0, -8.6, 5.6, 0.7, 1.1], ['raidStones', 1, 9.6, 6.6, -0.8, 1.1]],
  'cloud-stair': [...[-1, 1].flatMap((s) => [['raidLions', s > 0 ? 1 : 0, s * 5.4, 2.4, -s * 0.25, 1], ['raidLanterns', 0, s * 7.6, 6, s > 0 ? Math.PI : 0, 0.4], ['raidLanterns', 1, s * 7.6, 11, s > 0 ? Math.PI : 0, 0.4], ['raidBanners', s > 0 ? 1 : 0, s * 9.4, 1, 0, 0.45], ['raidBlossom', s > 0 ? 1 : 0, s * 12.4, 4.6, s, 1]])],
  'open-throat': [['raidWhale', 0, -11, 3.4, 0.9, 1.9], ['raidBells', 0, 10.4, 4, -0.7, 1.5], ['raidCoral', 0, 7.2, 1.4, 0, 0.7], ['raidCoral', 1, -6.8, -0.4, 1, 0.7], ['raidCoral', 3, 12.6, -1.4, 2, 0.7], ['raidCoral', 4, -13, -3.4, 0.4, 0.8], ['raidGraves', 0, -6.6, 9, 0.5, 0.6], ['raidGraves', 1, 6.8, 9.6, -0.4, 0.6], ['raidGraves', 2, 9.4, 8.6, -0.7, 0.6]],
};
/** Each landmark's model and how it is turned. */
const GREAT = {
  heartstone: ['heartstone', 0], 'first-prism': ['firstPrism', 0], 'ember-king': ['emberKing', 0], 'jade-gate': ['jadeGate', 0.3], 'old-breath': ['oldBreath', 0], 'mother-cap': ['motherCap', 0], anvil: ['anvil', -0.3],
  'lone-baobab': ['greatBaobab', 0], 'hydra-skull': ['hydraSkull', -0.7], 'long-ribs': ['longRibs', -0.45], 'twelve-tors': ['leaningTors', 0], 'coral-throne': ['coralThrone', 0.5], 'bride-tree': ['brideTree', 0],
  'cracked-brow': ['crackedBrow', 0], 'cloud-stair': ['cloudStair', 0], 'open-throat': ['openThroat', 0],
};

/**
 * What each country grows. `wood` is planted where its ground is wooded, `open` where it is not, `steep` on its slopes;
 * each is a list of [how likely, what, size, size more, how wide it stands (0 for plants that are walked through)].
 * The chances of a list are walked in order, so they add up to how full the country is.
 */
const COUNTRY = (M, kits) => {
  const J = M.jungle || {};
  const D = M.desert || {};
  const rocks = kits('meadow').rocks;
  const snow = kits('arctic').rocks;
  const F = M.land?.flowers || {};
  const grass = (list, p, s = 0.9) => [p, list, s, 0.5, 0];
  return {
    A: {
      wood: [[0.15, [...M.pines, ...M.pines, ...G.rowans], 0.85, 0.55, 0.34], [0.1, G.rowans, 0.9, 0.4, 0.3], grass(M.ferns, 0.16), grass(G.alpGrass, 0.2), [0.02, rocks, 0.9, 1, 0.5]],
      open: [[0.006, M.pines, 0.8, 0.5, 0.34], grass(G.alpGrass, 0.2), [0.05, F.gentian, 1, 0.3, 0], [0.04, F.edelweiss, 1, 0.3, 0], [0.03, rocks, 0.9, 1.5, 0.5]],
      high: [[0.012, M.snowPines, 0.8, 0.5, 0.34], [0.035, snow, 1, 1.6, 0.5]],
      steep: [[0.07, rocks, 0.9, 1.4, 0.5]],
    },
    B: {
      wood: [[0.14, G.blossoms, 0.85, 0.5, 0.34], [0.03, G.weepers, 0.95, 0.4, 0.4], grass(G.petals, 0.34, 1), grass(G.softGrass, 0.16), [0.05, F.bluebell, 1, 0.3, 0], [0.008, M.mushRed, 1, 0.3, 0]],
      open: [[0.012, G.blossoms, 0.9, 0.5, 0.34], grass(G.petals, 0.09, 1), grass(G.softGrass, 0.2), [0.08, F.daisy, 1, 0.3, 0], [0.07, F.thrift, 1, 0.3, 0], [0.04, F.lupin, 1, 0.3, 0], [0.006, rocks, 0.9, 0.8, 0.5]],
      steep: [[0.05, rocks, 0.9, 1, 0.5]],
    },
    N: {
      wood: [[0.145, G.maples, 0.85, 0.5, 0.36], grass(G.leaves, 0.3, 1), grass(M.ferns, 0.1), grass(G.rustGrass, 0.12), [0.025, M.mushBrown, 1, 0.5, 0], [0.02, M.mushRed, 1, 0.5, 0], [0.012, [...M.logs, ...M.stumps], 1, 0.3, 0.6]],
      open: [[0.014, G.maples, 0.9, 0.5, 0.36], grass(G.rustGrass, 0.24), grass(G.leaves, 0.1, 1), [0.05, F.goldenrod, 1, 0.3, 0], [0.04, F.poppy, 1, 0.3, 0], [0.01, rocks, 0.9, 1, 0.5]],
      steep: [[0.06, rocks, 0.9, 1.2, 0.5]],
    },
    X: {
      wood: [[0.09, G.prismTrees, 0.9, 0.6, 0.34], [0.035, G.bigPrisms, 0.7, 0.7, 1.3], [0.08, G.prisms, 0.8, 0.7, 0.5], grass(G.shards, 0.2), grass(G.lilacGrass, 0.2), [0.05, G.glowBlooms, 1, 0.4, 0]],
      open: [[0.007, G.bigPrisms, 0.6, 0.8, 1.3], [0.03, G.prisms, 0.7, 0.9, 0.5], grass(G.shards, 0.1), grass(G.lilacGrass, 0.16), [0.03, F.moonstar, 1, 0.3, 0]],
      steep: [[0.1, G.prisms, 0.9, 0.9, 0.5]],
    },
    Z: {
      wood: [[0.125, G.bamboo, 0.8, 0.5, 0.7], [0.07, G.bambooYoung, 0.9, 0.5, 0.3], grass(M.ferns, 0.16), grass(J.ferns, 0.06), grass(G.jadeGrass, 0.2), [0.014, G.karst, 0.7, 0.6, 0.7]],
      open: [[0.02, G.bamboo, 0.8, 0.4, 0.7], [0.022, G.karst, 0.7, 0.7, 0.8], grass(G.jadeGrass, 0.3), [0.05, F.ramsons, 1, 0.3, 0], [0.03, J.orchids, 1, 0.3, 0], grass(M.ferns, 0.05)],
      tower: [[0.1, [...M.pines.slice(0, 2), ...G.bambooYoung, G.bamboo[1]], 0.6, 0.3, 0.3], grass(G.jadeGrass, 0.3), grass(M.ferns, 0.14)],
      steep: [[0.06, G.karst, 0.5, 0.5, 0.5]],
    },
    T: {
      wood: [],
      open: [[0.014, G.sinter, 0.8, 0.9, 1.1], grass(G.springGrass, 0.07), [0.008, rocks, 0.7, 0.7, 0.4]],
      steep: [],
    },
    U: {
      wood: [[0.09, G.towerCaps, 0.8, 0.65, 0.5], [0.035, G.midCaps, 0.9, 0.9, 0.34], [0.09, G.glowCaps, 0.9, 0.8, 0], [0.09, G.glowBlooms, 0.9, 0.5, 0], grass(G.caveGrass, 0.24), grass(M.ferns, 0.03)],
      open: [[0.014, G.towerCaps, 0.7, 0.5, 0.5], [0.03, G.midCaps, 0.8, 0.8, 0.34], [0.06, G.glowCaps, 0.9, 0.7, 0], [0.05, G.glowBlooms, 0.9, 0.5, 0], grass(G.caveGrass, 0.24), [0.006, G.karst, 0.5, 0.4, 0.5]],
      steep: [[0.1, G.glowCaps, 1, 0.8, 0]],
    },
    K: {
      wood: [],
      open: [[0.018, G.basalt, 0.8, 0.6, 1.1], grass(G.seaGrass, 0.3), [0.05, F.thrift, 1, 0.3, 0]],
      steep: [grass(G.seaGrass, 0.06)],
    },
    Y: {
      wood: [[0.055, M.woodland.acacia, 1, 0.5, 0.34], [0.01, M.woodland.baobab, 1.1, 0.5, 0.8], grass(G.goldGrass, 0.5), [0.01, G.termites, 0.8, 0.6, 0.6]],
      open: [[0.0045, M.woodland.acacia, 1, 0.6, 0.34], [0.0016, M.woodland.baobab, 1.2, 0.6, 0.8], grass(G.goldGrass, 0.4), [0.004, G.termites, 0.8, 0.7, 0.6], [0.0025, G.balanced, 0.9, 0.7, 1], [0.004, D.boulders, 1, 0.8, 0.7]],
      steep: [[0.05, D.rocks, 1, 1, 0.5]],
    },
    D: {
      wood: [],
      open: [[0.0048, G.ribs, 0.8, 0.9, 0.4], [0.0024, G.spines, 0.9, 0.5, 0], [0.01, G.bones, 0.8, 0.6, 0], grass(G.boneGrass, 0.06), [0.005, D.deadTrees, 0.9, 0.5, 0.3], [0.006, D.rocks, 1, 1, 0.5]],
      steep: [grass(G.boneGrass, 0.1)],
    },
    H: {
      wood: [[0.06, G.thorns, 0.9, 0.6, 0.3], [0.32, G.heather, 0.9, 0.6, 0], grass(G.moorGrass, 0.2), [0.01, rocks, 1, 1, 0.5]],
      open: [[0.004, G.thorns, 0.9, 0.6, 0.3], [0.42, G.heather, 0.9, 0.7, 0], [0.03, G.gorse, 1, 0.8, 0], grass(G.moorGrass, 0.18), [0.0034, G.tors, 0.8, 0.7, 1.3], [0.008, rocks, 1, 1.4, 0.5]],
      steep: [[0.07, rocks, 1, 1.4, 0.5], [0.1, G.heather, 1, 0.4, 0]],
    },
    C: {
      wood: [[0.11, [...(J.palms || []), ...(J.palmsLean || [])], 0.9, 0.4, 0.3], grass(J.ferns, 0.08), [0.06, J.hibiscus, 1, 0.3, 0], [0.05, J.tropBush, 0.9, 0.4, 0], grass(G.softGrass, 0.2)],
      open: [[0.006, [...(J.palms || []), ...(J.palmsShort || [])], 0.9, 0.4, 0.3], [0.013, G.corals, 0.8, 1.1, 0.5], [0.01, J.shells, 1, 0.4, 0], [0.007, J.starfish, 1, 0.4, 0], [0.0014, G.conch, 0.8, 0.9, 0.7], grass(M.land?.marram, 0.03)],
      steep: [[0.05, G.corals, 0.8, 0.8, 0.5]],
    },
  };
};
/** What the tide leaves on a beach, by the country behind it: everything else on its open ground stops short of the sand. */
const STRAND = (M) => ({ any: [[0.01, M.driftwood, 1, 0.4, 0], [0.012, M.pebblesSand, 1, 0.3, 0], [0.008, M.beachFinds, 1, 0.3, 0], [0.02, M.land?.marram, 0.9, 0.4, 0]] });

export function* dressGidTile(world, tile, data, ctx) {
  const M = world.models;
  if (!M) return;
  const kits = (world.__casKits ||= {});
  const kit = (name) => (kits[name] ||= kitFor(name, M));
  const country = (world.__gidCountry ||= COUNTRY(M, kit));
  const strand = (world.__gidStrand ||= STRAND(M));
  const { x0: WX, z0: WZ } = tile.info;
  const X0 = WX - GID_ORIGIN.x;
  const Z0 = WZ - GID_ORIGIN.z;
  const idx = (lx, lz) => clamp(Math.floor(lz), 0, T - 1) * T + clamp(Math.floor(lx), 0, T - 1);
  const corners = tile.land?.corners || rolledCorners(data.H, T, T, (x, z) => data.ring?.get(x + ',' + z) ?? null);
  if (tile.land) tile.land.corners = corners;
  const yAt = (lx, lz) => rolledHeight(data.H, data.zone, corners, T, T, lx, lz);
  // A claim grid of 2 cells, so nothing stands in anything else.
  const OCC = T / 2;
  const occ = new Uint8Array(OCC * OCC);
  const claim = (lx, lz, r) => {
    for (let z = Math.max(0, Math.floor((lz - r) / 2)); z <= Math.min(OCC - 1, Math.floor((lz + r) / 2)); z++)
      for (let x = Math.max(0, Math.floor((lx - r) / 2)); x <= Math.min(OCC - 1, Math.floor((lx + r) / 2)); x++) occ[z * OCC + x] = 1;
  };
  const taken = (lx, lz) => occ[Math.floor(lz / 2) * OCC + Math.floor(lx / 2)] === 1;
  const put = (parts, lx, lz, rot, scale, r = 0, opts = {}) => {
    if (!parts) return;
    ctx.place(parts, WX + lx, opts.y ?? yAt(lx, lz), WZ + lz, rot, scale, opts);
    if (r > 0) {
      ctx.circle(WX + lx, WZ + lz, r * scale);
      claim(lx, lz, Math.max(1, r * 2.4 * scale));
    }
  };

  /* ------------------------------------------------ the landmark ------------------------------------------------ */

  for (const m of GID_LANDMARKS) {
    const lx = m.u * T - X0;
    const lz = m.v * T - Z0;
    if (lx < 0 || lz < 0 || lx >= T || lz >= T) continue;
    const [name, turn] = GREAT[m.id];
    put(G[name][0], lx, lz, turn, 1, 0, { landmark: m.id });
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    for (const [x, z, r] of WALLS[m.id]) ctx.circle(WX + lx + x * c + z * s, WZ + lz - x * s + z * c, r);
    for (const [list, k, x, z, yaw, r] of ABOUT[m.id] || []) {
      const at = [lx + x * c + z * s, lz - x * s + z * c];
      if (at[0] > 1 && at[1] > 1 && at[0] < T - 1 && at[1] < T - 1) put(G[list][k], at[0], at[1], turn + yaw, 1, r);
    }
    if (m.id === 'coral-throne') G.throneCorals.forEach((parts, k) => {
      const a = 0.5 - Math.PI / 2 + (k - 2) * 0.72;
      const at = [lx + Math.cos(a) * 7.6, lz + Math.sin(a) * 7.6];
      if (at[0] > 1 && at[1] > 1 && at[0] < T - 1 && at[1] < T - 1) put(parts, at[0], at[1], k * 1.9, 1, 0.9);
    });
    yield;
  }

  /* ------------------------------------------------ the country ------------------------------------------------ */

  const seed = 9300;
  const step = 2.1;
  const air = [];
  let row = 0;
  // The grid is laid over the whole continent, so a wood does not show where two tiles meet.
  for (let gz = Math.ceil(Z0 / step) * step; gz < Z0 + T; gz += step, row++) {
    for (let gx = Math.ceil(X0 / step) * step; gx < X0 + T; gx += step) {
      const lx = gx - X0 + (hash2(gx * 3.1, gz, seed) - 0.5) * step;
      const lz = gz - Z0 + (hash2(gx, gz * 2.7, seed + 1) - 0.5) * step;
      if (lx < 0.5 || lz < 0.5 || lx >= T - 0.5 || lz >= T - 0.5 || taken(lx, lz)) continue;
      const i = idx(lx, lz);
      const X = X0 + lx;
      const Z = Z0 + lz;
      const code = GID_CODES[data.biome[i]];
      const k = hash2(X * 0.7, Z * 0.9, seed + 3);
      const spin = hash2(X, Z, seed + 6) * 6.283;
      const depth = data.water[i] - data.H[i];
      if (data.kind[i] && depth > 0) {
        wetCell({ i, lx, lz, X, Z, code, k, spin, depth });
        continue;
      }
      if (data.wet[i]) continue;
      const rules = country[code] || country.C;
      const slope = data.slope[i];
      const near = nearWater(data, lx, lz);
      if (near) {
        const b = hash2(X, Z, seed + 40);
        if (b < 0.34 && code !== 'T' && code !== 'X') put(pick(code === 'B' || code === 'Z' ? M.cattails : M.reeds, k), lx, lz, spin, 0.9 + k * 0.5, 0, { cover: true, detail: true });
        else if (b > 0.94) put(pick(M.pebbles, k), lx, lz, spin, 1, 0, { cover: true, detail: true });
        continue;
      }
      const beach = data.coast[i] < 9 && data.H[i] < 2.1 && code !== 'K';
      const clear = cleared(X, Z, 1.5);
      const cut = data.cut[i];
      // Along the lip of a stair, a tower or a column nothing stands.
      if (cut && slope > 0.9 && cut !== 1) continue;
      let list = slope > 1.25 ? rules.steep : cut === 4 ? rules.tower || rules.open : code === 'A' && data.H[i] > 26 ? rules.high : data.forest[i] > 0.34 ? rules.wood : rules.open;
      if (beach && code !== 'C') list = strand.any;
      if (!list?.length) list = rules.open;
      // A wood thins toward its edge, and what grows in the open grows in drifts.
      const full = list === rules.wood ? clamp(0.45 + data.forest[i], 0.5, 1.15) : list === rules.open ? 0.45 + fbm(X * 0.06, Z * 0.06, 47, 2) * 1.1 : 1;
      let r = hash2(X * 1.3, Z * 1.7, seed + 2);
      for (const [p, models, s0, s1, wide] of list) {
        const chance = p * full;
        if (r >= chance) {
          r -= chance;
          continue;
        }
        if (!models?.length || (clear && wide > 0)) break;
        const scale = s0 + k * s1;
        // One kind keeps to one part of the country, its neighbours mixed in.
        const drift = (fbm(X * 0.035 + models.length * 7, Z * 0.035, 53, 2) - 0.5) * 1.8 + 0.5;
        const which = clamp(drift + (hash2(X, Z, seed + 23) - 0.5) * 0.9, 0, 0.9999);
        put(pick(models, which), lx, lz, spin, scale, wide, wide ? { detail: true } : { cover: true, detail: true });
        break;
      }
      if (hash2(X, Z, seed + 70) < 0.05) air.push([lx, yAt(lx, lz), lz, code, k, data.forest[i], data.H[i], cut]);
    }
    if ((row & 7) === 0) yield;
  }

  /** What stands in the water: reef off the coral coast, weed off the rest, lilies on the lakes. */
  function wetCell({ i, lx, lz, X, Z, code, k, spin, depth }) {
    const r = hash2(X, Z, seed + 60);
    if (data.kind[i] === 1) {
      if (depth > 2.6) return;
      const warm = code === 'C' || code === 'S' || code === 'B' || code === 'D';
      if (r < (code === 'C' ? 0.1 : warm ? 0.03 : 0)) put(pick(G.corals, hash2(X, Z, 61)), lx, lz, spin, Math.min(1.5, 0.6 + depth * 0.5), depth < 1 ? 0.4 : 0, { detail: true });
      else if (r > 0.95) put(pick(M.seaweed, k), lx, lz, spin, 0.9 + k * 0.6, 0, { cover: true, detail: true });
      else if (code === 'K' && r < 0.014) put(pick(G.basalt, k), lx, lz, spin, 0.9 + k * 0.5, 0.9);
    } else if (data.kind[i] === 2 && data.cut[i] !== 2 && code !== 'T' && code !== 'A' && r < 0.1 && depth < 1.5) {
      put(code === 'U' ? pick(G.glowCaps, k) : pick(M.lily, k), lx, lz, spin, 1, 0, { y: code === 'U' ? undefined : data.water[i] + 0.02, cover: true, detail: true });
    } else if (data.cut[i] === 2 && r < 0.012) air.push([lx, data.water[i], lz, 'T', k, 1, data.H[i], 2]);
  }

  const drift = buildGidraAir(tile.info, air, GID_LANDMARKS.map((m) => ({ ...m, lx: m.u * T - X0, lz: m.v * T - Z0 })).filter((m) => m.lx >= 0 && m.lz >= 0 && m.lx < T && m.lz < T).map((m) => ({ ...m, y: yAt(m.lx, m.lz) })), world.quality);
  if (drift) ctx.add(drift);
}

/** Is there a lake or a river within 2 cells of a dry one? */
function nearWater(data, lx, lz) {
  const x = Math.floor(lx);
  const z = Math.floor(lz);
  for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
    const a = x + dx;
    const b = z + dz;
    if (a < 0 || b < 0 || a >= T || b >= T) continue;
    const i = b * T + a;
    if (data.kind[i] >= 2 && data.cut[i] !== 2) return true;
  }
  return false;
}
