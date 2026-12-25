/**
 * The Leatherman's shop in Oakhollow: a tannery on the flat beside the west road, between the village houses and the
 * ranger camp. A signed house under a russet roof, and a yard in front of it with hides laced in frames, a tanning vat, a
 * fleshing beam, a cutting bench and a rail of finished leathers in the colours of seven beasts. The Leatherman Trainer
 * stands in the yard, facing the road.
 */
import { VoxelModel, hash3, jitter, shade } from '../engine/voxel.js';
import { HIDES, HIDE_LIST } from '../data/leather.js';
import { leatherGrain } from '../entities/armorLeather.js';
import * as M from './models.js';

const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));
const wood = (c, s) => (x, y, z) => J(shade(c, (y + z) % 5 === 0 ? 0.92 : 1), x, y, z, s, 0.05);
const SIZE = 0.0625;

/** The house, its door to the road, and where the trainer stands in front of it. */
export const LEATHER_SHOP = { x: 53.2, z: 71.2, w: 6, d: 4 };
export const TANNER_SPOT = { x: 53.2, z: 75.3 };
export const TANNER_FACING = 0;

/** One voxel of a hide with the hair still on. */
function hair(h, x, y, s) {
  const L = h.look;
  const n = hash3(x, y >> 1, 0, s);
  if (h.id === 'cow') return hash3(x >> 2, y >> 2, 0, s + 3) > 0.55 ? (n > 0.6 ? 0x3c2c24 : 0x2c201a) : n > 0.7 ? 0xf6eedf : L.accent;
  return leatherGrain(h, x, y, s).c;
}

/** A whole hide laced into a standing frame: legs, neck and all, hair side to the front. */
export function buildHideFrame(id = 'cow', seed = 3) {
  const h = HIDES[id];
  const m = new VoxelModel(40, 38, 16);
  const w = wood(0x7a4e2c, seed);
  for (const x of [2, 35]) m.box(x, 0, 7, x + 3, 37, 10, w);
  for (const y of [3, 32]) m.box(1, y, 6, 39, y + 3, 9, wood(0x8a5a32, seed + 1));
  // Struts behind, so it stands.
  for (const x of [3, 35]) for (let k = 0; k < 24; k++) m.box(x, k, 6 - Math.floor((24 - k) * 0.25), x + 2, k + 1, 8 - Math.floor((24 - k) * 0.25), w);
  const cx = 20;
  const cy = 19;
  const inside = (x, y) => {
    const dx = Math.abs(x + 0.5 - cx);
    const dy = y + 0.5 - cy;
    if (dx < 9.5 + Math.sin(y * 0.5) * 0.6 && Math.abs(dy) < 9.5) return true;
    // The four legs, pulled out to the corners, and the neck.
    if (dx >= 8 && dx < 13.5 && Math.abs(Math.abs(dy) - 7.8) < 2.6 - (dx - 8) * 0.18) return true;
    return dx < 4.2 - Math.max(0, dy - 9) * 0.35 && dy > 0 && dy < 12;
  };
  for (let y = 5; y < 33; y++) for (let x = 5; x < 35; x++) {
    if (!inside(x, y)) continue;
    const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    m.set(x, y, 8, J(h.look.accent, x, y, 8, seed + 2));
    m.set(x, y, 9, J(rim ? shade(h.look.accent, 0.82) : hair(h, x, y, seed + 4), x, y, 9, seed + 5, 0.05));
  }
  // The lacing, out to the frame all round.
  const lace = (x0, y0, x1, y1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) m.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 9, 0xe6d9ba);
  };
  for (const y of [11, 12, 26, 27]) { lace(7, y, 5, y + (y < 20 ? -2 : 2)); lace(32, y, 34, y + (y < 20 ? -2 : 2)); }
  for (const x of [13, 17, 22, 26]) { lace(x, 9, x + (x < 20 ? -1 : 1), 6); if (x > 13 && x < 26) lace(x, 30, x + (x < 20 ? -2 : 2), 32); else lace(x, 28, x + (x < 20 ? -2 : 2), 32); }
  for (const y of [16, 21]) { lace(10, y, 5, y + 1); lace(29, y, 34, y + 1); }
  return M.bundle([[m, SIZE, 20, 0, 8]]);
}

/** A tanning vat: a wide staved tub of bark liquor with a hide half sunk in it and a paddle leaning on the rim. */
export function buildTanVat(seed = 5) {
  const m = new VoxelModel(28, 34, 28);
  for (let y = 0; y < 14; y++) for (let z = 0; z < 28; z++) for (let x = 0; x < 28; x++) {
    const d = Math.hypot(x + 0.5 - 13, z + 0.5 - 13);
    if (d > 12 || (d < 10.4 && y > 0)) continue;
    const a = Math.floor((Math.atan2(z - 13, x - 13) + Math.PI) * 5);
    m.set(x, y, z, J(y === 3 || y === 10 ? 0x4b4f55 : a % 2 ? 0x7a4e2c : 0x6a4224, x, y, z, seed));
  }
  for (let z = 2; z < 25; z++) for (let x = 2; x < 25; x++) if (Math.hypot(x + 0.5 - 13, z + 0.5 - 13) < 10.4) {
    const foam = hash3(x >> 1, 0, z >> 1, seed) > 0.82;
    m.set(x, 11, z, J(foam ? 0x9a6a3c : 0x4a2412, x, 11, z, seed + 1, 0.08));
  }
  // The hide: over the rim on one side, its other end under the brown water.
  for (let z = 8; z < 19; z++) {
    for (let x = 9; x < 25; x++) m.set(x, 12 + (x > 21 ? 2 : x > 18 ? 1 : 0), z, J(x < 12 ? 0x5a3018 : 0xb98a5a, x, 12, z, seed + 2));
    for (let y = 5 + (z % 3); y < 15; y++) m.set(25, y, z, J(0xc79a68, 25, y, z, seed + 3));
  }
  for (let k = 0; k < 28; k++) m.box(4 + Math.floor(k * 0.12), 5 + k, 6 - Math.floor(k * 0.16), 6 + Math.floor(k * 0.12), 6 + k, 8 - Math.floor(k * 0.16), J(k < 7 ? 0x4a2412 : 0xb98a52, k, 0, 0, seed + 4));
  return M.bundle([[m, SIZE, 13, 0, 13]]);
}

/** A fleshing beam: half a log on two legs with a boar hide thrown over it and the two-handled knife stuck in the end. */
export function buildFleshingBeam(seed = 7) {
  const m = new VoxelModel(18, 26, 34);
  const w = wood(0x6e4424, seed);
  const top = (z) => 6 + Math.floor(z * 0.42);
  for (let z = 1; z < 32; z++) for (let x = 3; x < 15; x++) {
    const r = Math.abs(x + 0.5 - 9);
    const lift = Math.round(Math.sqrt(Math.max(0, 36 - r * r)) * 0.6);
    for (let y = 0; y < lift; y++) m.set(x, top(z) + y, z, y === lift - 1 ? J(0xb98a52, x, y, z, seed + 1) : w(x, y, z));
    if (z > 8 && z < 25) {
      m.set(x, top(z) + lift, z, J(hair(HIDES.boar, x, z, seed + 2), x, 0, z, seed + 3));
      if (x === 3 || x === 14) for (let k = 1; k < 7 + (z % 3); k++) if (top(z) + lift - k >= 0) m.set(x + (x === 3 ? -1 : 1), top(z) + lift - k, z, J(k > 5 ? HIDES.boar.look.trim : hair(HIDES.boar, k, z, seed + 2), x, k, z, seed + 3));
    }
  }
  for (const x of [4, 12]) m.box(x, 0, 27, x + 2, top(27), 29, w);
  for (const x of [5, 11]) m.box(x, 0, 3, x + 2, top(3), 5, w);
  m.box(3, top(30) + 5, 30, 15, top(30) + 6, 31, (x, y, z) => J(x < 6 || x > 11 ? 0x4a2a18 : 0xc9d0d8, x, y, z, seed + 4, 0.03));
  return M.bundle([[m, SIZE, 9, 0, 17]]);
}

/** The cutting bench: rolls of tanned leather, a half-cut jerkin with its chalk line, an awl, a mallet and a moon knife. */
export function buildLeatherBench(seed = 9) {
  const m = new VoxelModel(44, 30, 20);
  const w = wood(0x7a4e2c, seed);
  const pale = wood(0xa8763f, seed + 1);
  for (const x of [2, 38]) for (const z of [2, 14]) m.box(x, 0, z, x + 4, 14, z + 4, w);
  m.box(2, 5, 3, 42, 7, 17, w);
  m.box(0, 14, 0, 44, 17, 20, pale);
  // The jerkin, laid flat and chalked.
  for (let x = 4; x < 21; x++) for (let z = 3; z < 17; z++) {
    const sleeve = z < 8 || (x > 6 && x < 18);
    if (!sleeve || (z < 5 && x > 10 && x < 15)) continue;
    const chalk = x === 12 ? z % 2 === 0 : (x === 7 || x === 17) && z > 8;
    m.set(x, 17, z, J(chalk ? 0xf3ead2 : leatherGrain(HIDES.cow, x, z, seed).c, x, 17, z, seed + 2, 0.04));
  }
  // Rolls of leather, on the bench and on the shelf under it.
  const roll = (x0, x1, cy, cz, r, h) => {
    for (let y = 0; y < 30; y++) for (let z = 0; z < 20; z++) {
      const d = Math.hypot(y + 0.5 - cy, z + 0.5 - cz);
      if (d > r) continue;
      for (let x = x0; x < x1; x++) {
        const end = x === x0 || x === x1 - 1;
        const band = x === x0 + 3 || x === x1 - 4;
        const a = Math.round(Math.atan2(y - cy, z - cz) * 3 + 10);
        m.set(x, y, z, J(end ? (Math.floor(d) % 2 ? h.look.accent : h.look.main) : band && d > r - 1.2 ? h.look.trim : leatherGrain(h, x, a, seed).c, x, y, z, seed + 3, 0.04));
      }
    }
  };
  roll(25, 42, 20, 5, 3.1, HIDES.croc);
  roll(24, 41, 20, 12, 3.1, HIDES.cow);
  roll(26, 40, 25, 8.5, 3, HIDES.wolf);
  roll(4, 18, 9.6, 7, 2.6, HIDES.boar);
  roll(20, 36, 9.6, 8, 2.6, HIDES.rex);
  // The tools.
  for (let k = 0; k < 6; k++) m.set(19 + k, 17, 2, k < 3 ? 0xc9d0d8 : 0x8a4a24);
  m.box(20, 17, 15, 24, 20, 18, pale);
  m.box(18, 18, 16, 20, 19, 17, 0x6e4424);
  return M.bundle([[m, SIZE, 22, 0, 10]]);
}

/** A rail between two posts hung with a side of every leather there is, cowhide to hellhide. */
export function buildLeatherRail(seed = 11) {
  const m = new VoxelModel(82, 34, 8);
  const w = wood(0x5f3b1e, seed);
  for (const x of [1, 78]) {
    m.box(x, 0, 2, x + 3, 32, 5, w);
    m.box(x - 1, 0, 1, x + 4, 2, 7, w);
  }
  m.box(0, 29, 2, 82, 31, 4, wood(0x7a4e2c, seed + 1));
  HIDE_LIST.forEach((h, i) => {
    const x0 = 6 + i * 10;
    const len = 17 + ((i * 7) % 6);
    for (let x = x0; x < x0 + 9; x++) for (let k = 0; k < len; k++) {
      const u = Math.abs(x - x0 - 4);
      // Uneven at the foot, where the belly was.
      if (k > len - 4 && u > 3 - (k - len + 3) && hash3(x, k, i, seed) > 0.25) continue;
      if (k > 2 && k < len - 5 && u === 4 && Math.sin(k * 0.8 + i) > 0.55) continue;
      const g = leatherGrain(h, x, k, seed + i);
      const y = 31 - k;
      m.set(x, y, 5, J(k < 2 ? shade(g.c, 0.85) : g.c, x, y, 5, seed + i, 0.04), !!g.glow);
      if (k > 1) m.set(x, y, 4, J(h.look.accent, x, y, 4, seed + i, 0.05));
      if (k < 9) m.set(x, y, 1, J(h.look.accent, x, y, 1, seed + i, 0.05));
    }
    for (let x = x0; x < x0 + 9; x++) for (let z = 1; z < 6; z++) m.set(x, 31, z, J(leatherGrain(h, x, z, seed + i).c, x, 31, z, seed + i, 0.04));
  });
  return M.bundle([[m, SIZE, 41, 0, 3.5]]);
}

/** Raise the shop and its yard. Returns the trainer's spot, for world.npcSpots. */
export function buildLeatherShop(world) {
  const { x, z, w, d } = LEATHER_SHOP;
  const f = TANNER_FACING;
  const parts = M.buildHouse({
    w, d, wh: 24, seed: 12, sign: 'LEATHER', signOut: 2, bigDoor: true, wall: 0x8a5a34, pitch: 1.0, shutters: 0x6b2f22, flowers: false,
    roof: [0x7a3b28, 0x8a4630, 0x693020, 0x9a5238, 0x4e2a1e],
  });
  world.putAt(parts, x, z, f, 1);
  world.box(x, z, w / 2 + 0.1, d / 2 + 0.1);
  world.occupy(x, z, 4.4);
  world.mapRoofs.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, color: '#7a3b28' });
  // From the trainer: `ahead` toward the road, `side` to his left.
  const at = (ahead, side) => [TANNER_SPOT.x + Math.sin(f) * ahead + Math.cos(f) * side, TANNER_SPOT.z + Math.cos(f) * ahead - Math.sin(f) * side];
  const put = (model, ahead, side, turn, r) => {
    const [px, pz] = at(ahead, side);
    world.putAt(model, px, pz, f + turn, 1);
    if (r) world.circle(px, pz, r);
    return [px, pz];
  };
  put(buildLeatherBench(), -0.9, -2.5, -0.1, 0.95);
  put(buildTanVat(), -0.5, 2.3, 0.4, 0.86);
  put(buildHideFrame('cow'), 1.1, 4, -0.45, 0.9);
  put(buildFleshingBeam(), 1.5, -3.1, 0.8, 0.8);
  // The rail stands along the west side, by the ranger camp, its leathers to the yard.
  const rail = [x - w / 2 - 1.2, z + 0.1];
  world.putAt(buildLeatherRail(), rail[0], rail[1], Math.PI / 2, 1);
  for (const s of [-2.3, 0, 2.3]) world.circle(rail[0], rail[1] + s, 0.3);
  world.putAt(world.models.barrel[1], x + w / 2 - 0.2, z + d / 2 + 0.7, 0.4, 1.1);
  world.circle(x + w / 2 - 0.2, z + d / 2 + 0.7, 0.4);
  world.lamp(x + 1.8, TANNER_SPOT.z + 1.9);
  world.occupy(TANNER_SPOT.x, TANNER_SPOT.z, 5.2);
  return { otr_tanner: { ...TANNER_SPOT } };
}
