import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import * as M from './models.js';
import { buildCampfire } from './gatherModels.js';
import { TOWN } from './terrain.js';

const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));
const wood = (s) => (x, y, z) => J(0x6b4325, x, y, z, s, 0.07);

/**
 * Oakhollow's class trainers each keep a small camp on the outskirts of town, one to each quarter, and the
 * rogue's tucked out of sight on the slope behind Greyrock Pit. Each camp looks toward town. The trainer stands
 * at the centre, in front of the tent.
 */
export const OAK_TRAINER_CAMPS = [
  { id: 'otr_warrior', cls: 'warrior', x: 91.5, z: 54.5, main: 0x8a3428, accent: 0xd9c7a4, where: 'north-east of Oakhollow, beside the gate road' },
  { id: 'otr_mage', cls: 'mage', x: 61.5, z: 62.5, main: 0x34408a, accent: 0xc8b8f0, where: 'north-west of Oakhollow, off the forest road' },
  { id: 'otr_ranger', cls: 'ranger', x: 44.5, z: 75, main: 0x4a6a34, accent: 0xd8c89a, where: 'west of Oakhollow, between the two forest roads' },
  { id: 'otr_paladin', cls: 'paladin', x: 83, z: 94, main: 0xe8e2d0, accent: 0xd9b45a, where: 'south-east of Oakhollow, off the south road' },
  { id: 'otr_rogue', cls: 'rogue', x: 105.5, z: 78.5, main: 0x2e2a3a, accent: 0xa98bff, where: "east of Oakhollow, behind Greyrock Pit, above Tobin's wheat" },
];

/** The way a camp looks: toward the town well. Also the trainer's yaw. */
export const campFacing = (camp) => Math.atan2(TOWN.x - camp.x, TOWN.z - camp.z);

/** A tall standard in the class colours. */
function buildBanner(seed, main, accent) {
  const m = new VoxelModel(14, 44, 6);
  m.box(6, 0, 2, 7, 42, 3, wood(seed));
  m.box(5, 0, 1, 8, 1, 4, 0x6c6f76);
  m.box(2, 38, 2, 11, 39, 3, wood(seed));
  m.box(6, 42, 2, 7, 43, 3, accent);
  for (let y = 18; y < 38; y++) {
    const cut = y < 22 ? 22 - y : 0;
    for (let x = 3; x <= 10; x++) {
      if (Math.abs(x - 6.5) < cut * 0.9) continue;
      const edge = x === 3 || x === 10 || y === 37;
      m.set(x, y, 2, J(edge ? accent : main, x, y, 2, seed, 0.05));
    }
  }
  m.box(6, 27, 1, 7, 32, 1, accent);
  m.box(5, 29, 1, 8, 30, 1, accent);
  return M.bundle([[m, 0.0625, 7, 0, 3]]);
}

/** A straw archery butt on an easel. */
function buildTarget(seed) {
  const m = new VoxelModel(22, 28, 12);
  const w = wood(seed);
  m.box(3, 0, 8, 4, 22, 9, w);
  m.box(17, 0, 8, 18, 22, 9, w);
  m.box(10, 0, 10, 11, 18, 11, w);
  for (let y = 6; y < 26; y++)
    for (let x = 1; x < 21; x++) {
      const r = Math.hypot(x - 10.5, y - 15.5);
      if (r > 9.6) continue;
      const c = r < 2 ? 0xd92a0a : r < 4.4 ? 0xf2ead3 : r < 6.8 ? 0x2f6fb5 : 0xe6cf8a;
      m.set(x, y, 6, J(c, x, y, 6, seed, 0.04));
      m.set(x, y, 7, J(0xc9a85a, x, y, 7, seed, 0.08));
    }
  m.box(12, 17, 3, 12, 17, 5, 0x6b4325);
  m.box(12, 17, 2, 12, 18, 2, 0xf2ead3);
  return M.bundle([[m, 0.0625, 11, 0, 8]]);
}

/** A rack of practice swords, a shield leaning on it. */
function buildWeaponRack(seed) {
  const m = new VoxelModel(28, 24, 10);
  const w = wood(seed);
  m.box(2, 0, 4, 3, 20, 5, w);
  m.box(24, 0, 4, 25, 20, 5, w);
  m.box(2, 16, 4, 25, 17, 5, w);
  m.box(2, 5, 4, 25, 6, 5, w);
  for (let i = 0; i < 4; i++) {
    const x = 6 + i * 5;
    m.box(x, 3, 3, x, 21, 3, (xx, y, z) => J(y > 17 ? 0x4a301c : 0xb7c0c8, xx, y, z, seed, 0.04));
    m.box(x - 1, 17, 3, x + 1, 17, 3, 0x8a6a2a);
  }
  for (let y = 1; y < 11; y++)
    for (let x = 15; x < 24; x++) if (Math.hypot(x - 19, y - 6) < 4.8) m.set(x, y, 7, J(Math.hypot(x - 19, y - 6) < 1.4 ? 0xd9b45a : 0x8a3428, x, y, 7, seed, 0.05));
  return M.bundle([[m, 0.0625, 14, 0, 5]]);
}

/** A reading table: open book, candle, a stack of tomes. */
function buildBookTable(seed) {
  const m = new VoxelModel(22, 20, 14);
  const w = wood(seed);
  m.box(1, 9, 1, 20, 10, 12, w);
  for (const [x, z] of [[2, 2], [18, 2], [2, 10], [18, 10]]) m.box(x, 0, z, x + 1, 8, z + 1, w);
  m.box(6, 11, 4, 10, 11, 9, 0xf2ead3);
  m.box(11, 11, 4, 15, 11, 9, 0xe8dcc0);
  m.box(10, 11, 4, 11, 11, 9, 0x5b3d86);
  m.box(2, 11, 3, 4, 12, 6, 0x8a1e3a);
  m.box(2, 13, 3, 4, 13, 6, 0x2f6fb5);
  m.box(17, 11, 9, 18, 14, 10, 0xf2ead3);
  m.box(17, 15, 9, 18, 16, 10, 0xffc24a, true);
  m.box(16, 11, 3, 18, 13, 5, 0x7ad0ff, true);
  return M.bundle([[m, 0.0625, 11, 0, 7]]);
}

/** A small wayside shrine: stepped stone, a gold sun, a lit bowl. */
function buildShrine(seed) {
  const m = new VoxelModel(20, 34, 16);
  const stone = (x, y, z) => J(((x >> 1) + y + (z >> 1)) % 2 ? 0xd8d4c8 : 0xc2beb2, x, y, z, seed, 0.05);
  m.box(1, 0, 1, 18, 2, 14, stone);
  m.box(3, 3, 3, 16, 5, 12, stone);
  m.box(5, 6, 5, 14, 20, 10, stone);
  m.box(4, 21, 4, 15, 22, 11, stone);
  m.box(6, 23, 6, 13, 24, 9, 0xd9b45a);
  for (let y = 8; y < 19; y++)
    for (let x = 6; x < 14; x++) {
      const r = Math.hypot(x - 9.5, y - 13.5);
      if (r < 2.6) m.set(x, y, 11, 0xffd86a, true);
      else if (r < 4.6 && (x + y) % 2 === 0) m.set(x, y, 11, 0xd9b45a);
    }
  m.box(8, 25, 7, 11, 25, 8, 0x8a6a2a);
  m.box(9, 26, 7, 10, 28, 8, 0xfff0b0, true);
  m.box(7, 6, 11, 12, 6, 13, 0xd9b45a);
  return M.bundle([[m, 0.0625, 10, 0, 8]]);
}

/** A plank board on two posts, scarred from practice, with three knives left standing in it. */
function buildKnifeBoard(seed) {
  const m = new VoxelModel(22, 30, 12);
  const w = wood(seed);
  m.box(3, 0, 8, 4, 26, 9, w);
  m.box(17, 0, 8, 18, 26, 9, w);
  m.box(10, 0, 10, 11, 16, 11, w);
  for (let y = 8; y < 26; y++)
    for (let x = 2; x < 20; x++) {
      const seam = y % 6 === 1;
      m.set(x, y, 7, J(seam ? 0x4a301c : 0x8a6a42, x, y, 7, seed, 0.07));
      // A chalked ring at chest height, mostly cut away.
      const r = Math.hypot(x - 10.5, y - 17);
      if (r > 3.4 && r < 4.6 && (x + y) % 3) m.set(x, y, 6, 0xe6dfc8);
    }
  for (const [x, y] of [[10, 17], [13, 20], [7, 13]]) {
    m.box(x, y, 4, x, y, 6, 0xb7c0c8);
    m.box(x, y, 2, x, y, 3, 0x3a2a1c);
    m.set(x, y + 1, 4, 0x8a6a2a);
    m.set(x, y - 1, 4, 0x8a6a2a);
  }
  return M.bundle([[m, 0.0625, 11, 0, 8]]);
}

/** A rolled bedroll and pack. */
function buildBedroll(seed, main) {
  const m = new VoxelModel(22, 8, 12);
  m.box(1, 0, 2, 16, 1, 9, (x, y, z) => J(main, x, y, z, seed, 0.06));
  m.box(1, 0, 2, 2, 1, 9, 0xf2ead3);
  for (let x = 17; x < 21; x++) for (let y = 0; y < 5; y++) for (let z = 2; z < 10; z++) if (Math.hypot(y - 2, x - 18.5) < 2.4) m.set(x, y, z, J(0x8a6a4a, x, y, z, seed, 0.06));
  m.box(4, 2, 4, 9, 4, 8, (x, y, z) => J(0x6a4a32, x, y, z, seed, 0.06));
  return M.bundle([[m, 0.0625, 11, 0, 6]]);
}

/**
 * Builds the camps and returns their trainer spots keyed by NPC id. Runs before the trees are scattered,
 * so each camp keeps its clearing.
 */
export function buildTrainerCamps(world) {
  const m = world.models;
  const fire = buildCampfire('oak');
  const spots = {};
  world.trainerCamps = [];
  OAK_TRAINER_CAMPS.forEach((camp, i) => {
    const seed = 430 + i;
    const face = campFacing(camp);
    const cos = Math.cos(face);
    const sin = Math.sin(face);
    // Local +z looks toward town; +x is to the trainer's left as a hunter walks up.
    const at = (lx, lz) => ({ x: camp.x + lx * cos + lz * sin, z: camp.z - lx * sin + lz * cos });
    const put = (parts, lx, lz, rot = 0, scale = 1, r = 0, opts) => {
      const p = at(lx, lz);
      world.putAt(parts, p.x, p.z, face + rot, scale, opts);
      if (r) world.circle(p.x, p.z, r);
      return p;
    };
    // Many small marks, not one big one: the scatter only looks a few steps around each spot it tries.
    for (let dz = -6; dz <= 6; dz += 2) for (let dx = -6; dx <= 6; dx += 2) if (Math.hypot(dx, dz) < 6.6) world.occupy(camp.x + dx, camp.z + dz, 1.8);

    put(M.buildTent(seed, camp.main, camp.accent), 0, -3.4, 0, 1.05, 1.9);
    put(buildBedroll(seed, camp.main), -2.6, -2.2, 0.5, 1.1);
    put(buildBanner(seed, camp.main, camp.accent), 2.7, -1.5, 0, 1.25, 0.2);

    const f = put(fire.logs, 1.9, 1.5, 0.4, 1.15, 0.55);
    put(fire.flame, 1.9, 1.5, 0.4, 1.15);
    world.lightSpots.push({ x: f.x, y: world.heightAt(f.x, f.z) + 0.8, z: f.z, color: 0xff9a3a });
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      put(m.rocks[k % m.rocks.length], 1.9 + Math.cos(a) * 0.85, 1.5 + Math.sin(a) * 0.85, k, 0.42);
    }
    put(m.logs[0], 3.5, 1.3, Math.PI / 2 + 0.2, 1, 0.5);
    put(m.stumps[i % 2], 1.6, 3.2, 0.3, 0.9, 0.4);
    const t = at(-3.4, -0.4);
    world.torch(t.x, t.z);

    if (camp.cls === 'warrior') {
      put(buildWeaponRack(seed), -2.9, 1.2, Math.PI / 2, 1.3, 0.75);
      put(m.scarecrow, -1.6, 3.6, 0.2, 1.0, 0.35);
      put(m.scarecrow, -3.6, 3.4, -0.3, 1.0, 0.35);
      put(m.crate[0], 3.9, -0.6, 0.3, 1.1, 0.42);
      put(m.barrel[0], 4.1, 0.3, 0.6, 1.05, 0.38);
    } else if (camp.cls === 'ranger') {
      put(buildTarget(seed), -3.2, 2.4, 0.5, 1.3, 0.55);
      put(buildTarget(seed + 9), -4.4, 0.6, 0.9, 1.3, 0.55);
      put(m.orcHide, 4.2, -1.2, -0.5, 1.0, 0.5);
      put(m.barrel[1], -1.9, 0.9, 0.2, 1.0, 0.38);
      put(m.logs[1], -0.6, 3.6, 0.1, 1, 0.5);
    } else if (camp.cls === 'mage') {
      put(buildBookTable(seed), -2.6, 1.4, 0.35, 1.25, 0.75);
      const c1 = put(m.crystals[0], -3.9, 2.9, 0.4, 0.8, 0.4);
      const c2 = put(m.crystals[1], 4.2, -0.4, 1.3, 0.65, 0.35);
      put(m.crystals[2], -0.9, 3.9, 2.1, 0.5, 0.3);
      for (const c of [c1, c2]) world.lightSpots.push({ x: c.x, y: world.heightAt(c.x, c.z) + 1, z: c.z, color: 0xb86bff });
      put(m.pots[1], -1.6, 0.4, 0.4, 1.1, 0.28);
    } else if (camp.cls === 'rogue') {
      // Everything sits on the uphill side: the downhill side is Tobin's fence.
      put(buildKnifeBoard(seed), -2.9, 1.6, 0.35, 1.25, 0.6);
      put(m.scarecrow, -1.4, 3.6, 0.3, 1.0, 0.35);
      put(m.orcHide, -4.3, -1.2, 0.5, 1.0, 0.5);
      put(m.pots[2], -1.6, 0.5, 0.4, 1.0, 0.28);
    } else {
      const s = put(buildShrine(seed), -2.9, 1.6, 0.35, 1.3, 0.8);
      world.lightSpots.push({ x: s.x, y: world.heightAt(s.x, s.z) + 1.6, z: s.z, color: 0xffe6a8 });
      put(buildBanner(seed + 5, camp.accent, camp.main), -4.3, -1.6, 0, 1.1, 0.2);
      put(m.pots[3], -1.4, 3.0, 0.4, 1.1, 0.28);
      put(m.crate[1], 4.0, -0.4, 0.3, 1.05, 0.4);
    }

    spots[camp.id] = { x: camp.x, z: camp.z };
    world.trainerCamps.push({ ...camp, face, r: 6 });
  });
  return spots;
}
