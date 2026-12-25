import { VoxelModel, hash3, jitter, shade } from '../engine/voxel.js';
import { bundle } from './models.js';
import { cyl, ringV, cone, masonry, archHalf } from './keepKit.js';

/**
 * Voxel models for Casindora: the dwarf hold of Durnhal (the great gate carved into the mountain, the stone kings
 * that guard it, the squat stone houses, the great forge, rune stones and braziers), the mines (adits, rails, carts,
 * cranes, scaffolds, ore piles and veins), stone bridges sized to each crossing, camps and waymarks.
 * One voxel is S world units unless a builder says otherwise. Everything faces +z unless noted.
 */

const S = 0.25;
const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
/** The same, by lumps of voxels: rock carved finely, whose faces can still be drawn as one. */
const lumps = (c, x, y, z, s = 0, a = 0.07, n = 2) => J(c, x >> n, y >> n, z >> n, s, a);

const GRANITE = [0x8f8c88, 0x86837f, 0x9a9792, 0x7e7b77];
const DARK = [0x5d5a58, 0x55524f, 0x66635f];
const GOLD = 0xe2b33c;
const BRONZE = 0xa86f32;
const RUNE = 0x7fe8ff;
const FIRE = 0xffa040;
const TIMBER = 0x6a4628;
const PLANK = [0x8a6238, 0x7e5832, 0x94693c];
const IRON = 0x4a4c52;

const granite = masonry(GRANITE, 0x6a6764, 83, 6, 3);
const darkStone = masonry(DARK, 0x45423f, 85, 5, 3);
const plank = (x, y, z) => J(PLANK[(x >> 2) % PLANK.length], x, y, z, 17, 0.05);

/* ------------------------------------------------------------ the hold ------------------------------------------------------------ */

/**
 * The Gate of Durnhal: a carved façade, `w` units wide, the great arched door in bronze and gold, runes burning
 * along the arch, a lintel of dwarf faces and two buttress towers. The back (−z) is meant to sit in the cliff.
 */
export function buildHoldGate(w = 30, h = 22) {
  const W = Math.round(w / S);
  const H = Math.round(h / S);
  const D = 22;
  const m = new VoxelModel(W + 2, H + 12, D + 6);
  const z0 = 2;
  const front = z0 + D;
  // The face: stepped back in three tiers like a ziggurat cut into the rock.
  m.box(0, 0, z0, W, H, front - 8, granite);
  m.box(6, 0, front - 8, W - 6, Math.round(H * 0.82), front - 4, granite);
  m.box(16, 0, front - 4, W - 16, Math.round(H * 0.62), front, granite);
  // Buttress towers either side, with slit windows lit from within.
  for (const bx of [0, W - 22]) {
    m.box(bx, 0, z0, bx + 22, H + 6, front + 2, darkStone);
    for (let y = 12; y < H; y += 16) m.box(bx + 10, y, front + 2, bx + 12, y + 7, front + 3, FIRE, 2);
    // Crenellated tops.
    for (let x = bx; x < bx + 22; x += 4) m.box(x, H + 6, z0 + 2, x + 2, H + 9, front + 2, darkStone);
  }
  // The arch: a tall pointed opening in the middle tier.
  const cx = W / 2;
  const hw = 18;
  const spring = Math.round(H * 0.32);
  const rise = 24;
  for (let y = 0; y < spring + rise; y++) {
    const half = y < spring ? hw : archHalf(hw, y - spring, rise);
    if (half < 0) continue;
    for (let x = Math.floor(cx - half); x < Math.ceil(cx + half); x++) {
      for (let z = z0 + 4; z <= front + 2; z++) m.clear(x, y, z);
      // The doors: bronze leaves with gold studs and a seam down the middle.
      const seam = Math.abs(x + 0.5 - cx) < 1;
      const stud = (x + y) % 6 === 0 && y % 6 === 3;
      m.set(x, y, z0 + 5, seam ? 0x3a2a18 : stud ? GOLD : J(BRONZE, x, y, 0, 3, 0.06));
    }
    // Runes along the arch rim.
    if (y >= spring && half > 0 && y % 3 === 0) {
      m.set(Math.floor(cx - half) - 2, y, front - 3, RUNE, true);
      m.set(Math.ceil(cx + half) + 1, y, front - 3, RUNE, true);
    }
  }
  // The keystone and a lintel of three carved faces with gold beards.
  const top = spring + rise;
  m.box(Math.floor(cx) - 3, top - 2, front - 4, Math.floor(cx) + 3, top + 4, front - 1, GOLD);
  for (const fx of [cx - 30, cx, cx + 30]) {
    const x0 = Math.floor(fx) - 5;
    const y0 = top + 6;
    m.box(x0, y0, front - 6, x0 + 10, y0 + 12, front - 3, granite);
    m.box(x0 + 2, y0 + 7, front - 3, x0 + 4, y0 + 9, front - 2, 0x2a2a2e);
    m.box(x0 + 6, y0 + 7, front - 3, x0 + 8, y0 + 9, front - 2, 0x2a2a2e);
    m.box(x0 + 1, y0 + 1, front - 3, x0 + 9, y0 + 6, front - 2, GOLD);
    m.box(x0 + 3, y0, front - 3, x0 + 7, y0 + 1, front - 2, GOLD);
  }
  // Steps up to the door.
  for (let k = 0; k < 3; k++) m.box(Math.floor(cx - hw - 8 + k * 2), k, front - 2 + k * 3, Math.ceil(cx + hw + 8 - k * 2), k + 1, front + 4, granite);
  return bundle([[m, S, (W + 2) / 2, 0, front + 4]]);
}

/** A stone dwarf king, hands on the haft of a great axe, beard to his belt. About 11 units tall at scale 1. */
export function buildDwarfKing(seed = 1) {
  const m = new VoxelModel(40, 64, 30);
  const stone = (x, y, z) => J(GRANITE[(x + y + z) % GRANITE.length], x, y, z, seed, 0.05);
  // Plinth.
  m.box(4, 0, 3, 36, 8, 27, granite);
  m.box(6, 8, 5, 34, 10, 25, GOLD);
  // Boots and legs, short and thick.
  m.box(9, 10, 10, 17, 22, 20, stone);
  m.box(23, 10, 10, 31, 22, 20, stone);
  // A broad body and belt.
  m.box(7, 22, 8, 33, 42, 22, stone);
  m.box(7, 28, 8, 33, 31, 23, GOLD);
  // Arms down to the axe haft in front.
  m.box(3, 26, 10, 8, 42, 20, stone);
  m.box(32, 26, 10, 37, 42, 20, stone);
  m.box(7, 24, 20, 33, 28, 24, stone);
  // Head, helm and the great beard falling over the chest.
  m.box(12, 42, 10, 28, 54, 22, stone);
  m.box(11, 50, 9, 29, 56, 23, darkStone);
  m.box(18, 56, 14, 22, 62, 18, GOLD);
  m.box(13, 30, 21, 27, 46, 25, (x, y, z) => J(0x9a958c, x, y, z, seed + 3, 0.06));
  m.box(15, 26, 22, 25, 30, 25, (x, y, z) => J(0x9a958c, x, y, z, seed + 3, 0.06));
  m.box(15, 47, 22, 18, 49, 23, 0x2a2a2e);
  m.box(22, 47, 22, 25, 49, 23, 0x2a2a2e);
  // The axe: haft down to the plinth, blade at chest height.
  m.box(19, 10, 25, 21, 44, 27, 0x5a4636);
  m.box(13, 36, 25, 27, 46, 27, (x, y, z) => J(0xb8c0c8, x, y, z, 7, 0.04));
  m.box(12, 38, 25, 13, 44, 27, 0xdfe6ec);
  m.box(27, 38, 25, 28, 44, 27, 0xdfe6ec);
  return bundle([[m, 0.18, 20, 0, 15]]);
}

/** A squat dwarf house of granite with a turf-and-slate roof, a round door and a chimney. `v` varies it. */
export function buildDwarfHouse(v = 0) {
  const w = 22 + (v % 3) * 4;
  const d = 18 + ((v >> 1) % 2) * 4;
  const h = 14;
  const m = new VoxelModel(w + 8, h + 24, d + 8);
  const x0 = 4;
  const z0 = 4;
  m.box(x0, 0, z0, x0 + w, h, z0 + d, v % 2 ? granite : darkStone);
  // Corner quoins in a lighter stone.
  for (const [qx, qz] of [[x0, z0], [x0 + w - 2, z0], [x0, z0 + d - 2], [x0 + w - 2, z0 + d - 2]]) m.box(qx, 0, qz, qx + 2, h, qz + 2, 0xb2aea6);
  // A round-topped door with a gold ring.
  const cx = x0 + w / 2;
  for (let y = 0; y < 10; y++) {
    const half = y < 6 ? 3 : 3 - (y - 6) * 0.7;
    for (let x = Math.floor(cx - half); x < Math.ceil(cx + half); x++) m.set(x, y + 1, z0 + d, J(0x5a3a22, x, y, 0, 4, 0.05));
  }
  m.set(Math.floor(cx) + 1, 5, z0 + d + 1, GOLD);
  // Deep-set lit windows.
  for (const wx of [x0 + 3, x0 + w - 7]) m.box(wx, 6, z0 + d, wx + 4, 10, z0 + d + 1, 0xffc070, 2);
  // Roof: a low hip of slate with turf on the ridge.
  for (let k = 0; k < 7; k++) {
    for (let z = z0 - 1 + k; z < z0 + d + 1 - k; z++)
      for (let x = x0 - 1 + k; x < x0 + w + 1 - k; x++) m.set(x, h + k, z, k >= 5 ? J(0x5e8a3e, x, k, z, 9, 0.08) : J([0x4a5260, 0x434b58, 0x525a68][(x + k) % 3], x, k, z, 6, 0.04));
  }
  // Chimney with a glowing mouth.
  const chx = x0 + w - 6;
  m.box(chx, h, z0 + 3, chx + 4, h + 12, z0 + 7, darkStone);
  m.box(chx + 1, h + 11, z0 + 4, chx + 3, h + 12, z0 + 6, FIRE, true);
  return bundle([[m, S, (w + 8) / 2, 0, (d + 8) / 2]]);
}

/** The great forge of the hold: a stone hearth under a chimney, bellows, an anvil and a quench trough. */
export function buildGreatForge() {
  const m = new VoxelModel(44, 60, 32);
  m.box(4, 0, 4, 40, 3, 28, darkStone);
  // Hearth and chimney.
  m.box(6, 3, 6, 26, 14, 20, granite);
  m.box(9, 8, 19, 23, 13, 21, FIRE, true);
  m.box(10, 14, 8, 22, 14 + 40, 18, granite);
  m.box(12, 50, 10, 20, 54, 16, FIRE, true);
  // Bellows of leather and wood.
  m.box(27, 6, 8, 35, 10, 16, 0x6a4028);
  m.box(27, 10, 9, 35, 12, 15, 0x8a5a36);
  // Anvil and trough.
  m.box(30, 3, 20, 36, 7, 24, IRON);
  m.box(28, 7, 19, 38, 9, 25, 0x5a5c62);
  m.box(6, 3, 22, 18, 7, 27, TIMBER);
  m.box(7, 6, 23, 17, 7, 26, 0x2e6a8a);
  return bundle([[m, S, 22, 0, 16]]);
}

/** A rune stone: a tall slab with a glowing rune carved down it. */
export function buildRuneStone(seed = 1) {
  const m = new VoxelModel(12, 30, 8);
  m.box(2, 0, 2, 10, 26, 6, (x, y, z) => darkStone(x, y, z + seed));
  m.box(4, 26, 2, 8, 28, 6, (x, y, z) => darkStone(x, y, z + seed));
  for (let y = 5; y < 23; y++) {
    const x = 6 + Math.round(Math.sin((y + seed) * 0.9) * 1.5);
    m.set(x, y, 6, RUNE, true);
    if (y % 5 === 0) m.set(x + 1, y, 6, RUNE, true);
  }
  return bundle([[m, S, 6, 0, 4]]);
}

/** A standing iron brazier with a fire in its bowl. */
export function buildBrazier() {
  const m = new VoxelModel(10, 20, 10);
  m.box(4, 0, 4, 6, 12, 6, IRON);
  m.box(2, 0, 2, 8, 1, 8, IRON);
  m.box(1, 12, 1, 9, 14, 9, IRON);
  m.box(2, 14, 2, 8, 17, 8, FIRE, true);
  m.box(3, 17, 3, 7, 19, 7, 0xffe080, true);
  return bundle([[m, S, 5, 0, 5]]);
}

/** A heavy stone pillar with a gold band, for colonnades on the terraces. */
export function buildPillar(h = 9) {
  const H = Math.round(h / S);
  const m = new VoxelModel(14, H + 4, 14);
  m.box(1, 0, 1, 13, 3, 13, granite);
  cyl(m, 7, 7, 3, H, 4.6, granite);
  ringV(m, 7, 7, Math.round(H * 0.6), Math.round(H * 0.6) + 2, 3.5, 5.2, GOLD);
  m.box(1, H, 1, 13, H + 3, 13, granite);
  return bundle([[m, S, 7, 0, 7]]);
}

/* ------------------------------------------------------------ mines ------------------------------------------------------------ */

/** Leave off the faces nobody sees: the flat back of a model that is set into a wall of rock, and its underside. */
function unseen(parts) {
  for (const { geo } of parts) {
    const at = geo.index?.array;
    const n = geo.attributes.normal;
    const p = geo.attributes.position;
    if (!at) continue;
    let back = Infinity;
    for (let i = 0; i < p.count; i++) back = Math.min(back, p.getZ(i));
    const keep = [];
    for (let i = 0; i < at.length; i += 3) {
      const v = at[i];
      if ((n.getZ(v) < -0.5 && p.getZ(v) < back + 0.05) || (n.getY(v) < -0.5 && p.getY(v) < 0.02)) continue;
      keep.push(at[i], at[i + 1], at[i + 2]);
    }
    geo.setIndex(keep);
  }
  return parts;
}

/**
 * A timber-framed mine adit driven into the rock: a brow of broken stone, squared props and a sagging lintel with
 * braces, planks holding back the roof, the dark going in behind, a lamp on its hook and the rails running out.
 */
export function buildMineEntrance(rock = 0x6f6b66, seed = 1) {
  const m = new VoxelModel(40, 37, 26);
  const stone = (x, y, z) => lumps(rock, x, y, z, seed, 0.17);
  // The brow: rock heaped round the mouth, thick at the foot, ragged along the top, stepping back as it climbs.
  for (let x = 0; x < 40; x++) {
    const out = Math.abs(x + 0.5 - 20) / 20;
    const top = Math.round(35 - out * out * 16 - hash3(x >> 1, 0, seed, 5) * 4);
    for (let y = 0; y < top; y++) {
      const front = Math.round(13 - (y >> 2) * 0.7 - out * 3 - hash3(x >> 2, y >> 2, seed, 7) * 3.4);
      for (let z = 0; z < front; z++) m.set(x, y, z, stone(x, y, z));
    }
  }
  // The way in, and the dark at the end of it.
  m.carve(9, 0, 6, 31, 22, 26);
  m.box(9, 0, 6, 31, 22, 7, 0x101012);
  for (const z of [7, 10]) {
    const c = shade(TIMBER, 0.5 + z * 0.03);
    m.box(9, 0, z, 11, 21, z + 2, c);
    m.box(29, 0, z, 31, 21, z + 2, c);
    m.box(9, 20, z, 31, 22, z + 2, c);
  }
  // Props, a heavy lintel that has begun to sag, and the braces under it.
  const beam = (x, y, z) => J(TIMBER, x >> 2, y >> 2, z >> 2, seed + 2, 0.12);
  for (const x of [7, 30]) {
    m.box(x, 0, 12, x + 3, 22, 15, beam);
    m.box(x - 1, 0, 11, x + 4, 2, 16, stone);
    m.box(x - 1, 17, 14, x + 4, 18, 16, IRON);
  }
  for (let x = 4; x < 36; x++) {
    const sag = x > 13 && x < 27 ? 1 : 0;
    m.box(x, 22 - sag, 11, x + 1, 26 - sag, 16, beam);
  }
  m.line(10, 17, 13, 14, 21, 13, TIMBER, 1);
  m.line(29, 17, 13, 25, 21, 13, TIMBER, 1);
  // Lagging laid over it to keep the loose rock back.
  for (let x = 5; x < 35; x += 3) m.box(x, 26, 9 - (hash3(x, 1, seed, 9) > 0.5 ? 1 : 0), x + 2, 27, 15, J(PLANK[(x >> 1) % PLANK.length], x, 0, 0, 17, 0.09));
  // A lamp on an iron hook.
  m.box(32, 19, 16, 33, 20, 19, IRON);
  m.box(31, 15, 17, 34, 18, 20, 0xffd070, 2);
  m.box(31, 18, 17, 34, 19, 20, IRON);
  // Rails on their sleepers, running out of the dark.
  for (let z = 7; z < 26; z += 3) m.box(12, 0, z, 28, 1, z + 1, J(TIMBER, z, 0, 0, 4, 0.1));
  for (const x of [15, 24]) m.box(x, 1, 7, x + 1, 2, 26, 0x6a6a70);
  // Fallen stones at the foot of the brow.
  for (let k = 0; k < 9; k++) {
    const x = (k % 2 ? 34 : 3) + Math.round((hash3(k, 2, seed, 3) - 0.5) * 4);
    const r = 1.4 + hash3(k, 4, seed, 3) * 1.3;
    m.ellipsoid(x, 0.6, 13 + Math.round(hash3(k, 3, seed, 3) * 9), r, r * 0.8, r, J(rock, k, 0, 0, seed, 0.16));
  }
  return bundle([[m, 0.2, 20, 0, 15]]);
}

/** A straight stretch of mine rails `len` units long, along +z. */
export function buildRails(len = 8) {
  const L = Math.round(len / S);
  const m = new VoxelModel(12, 2, L);
  for (let z = 0; z < L; z += 3) m.box(1, 0, z, 11, 1, z + 1, TIMBER);
  for (const rx of [3, 8]) m.box(rx, 1, 0, rx + 1, 2, L, IRON);
  return bundle([[m, S, 6, 0, L / 2]]);
}

/** An ore cart, full of rock and ore. */
export function buildMineCart(ore = 0xd08a3a) {
  const m = new VoxelModel(12, 12, 16);
  m.box(1, 2, 1, 11, 8, 15, (x, y, z) => J(0x6a6a70, x, y, z, 5, 0.05));
  m.box(2, 3, 2, 10, 8, 14, 0x3a3a40);
  for (let x = 2; x < 10; x++) for (let z = 2; z < 14; z++) m.set(x, 8 + (hash3(x, 0, z, 9) > 0.5 ? 1 : 0), z, hash3(x, 1, z, 4) > 0.7 ? ore : J(0x7a756e, x, 8, z, 3, 0.08));
  for (const [wx, wz] of [[0, 3], [11, 3], [0, 12], [11, 12]]) m.box(wx, 0, wz, wx + 1, 3, wz + 2, IRON);
  return bundle([[m, S, 6, 0, 8]]);
}

/** A wooden derrick crane with its rope and a hanging bucket. */
export function buildCrane() {
  const m = new VoxelModel(40, 56, 16);
  m.box(4, 0, 4, 12, 3, 12, darkStone);
  m.box(7, 3, 7, 9, 50, 9, TIMBER);
  m.line(8, 48, 8, 36, 40, 8, TIMBER, 2);
  m.line(8, 30, 8, 30, 42, 8, TIMBER, 1);
  m.box(34, 18, 7, 35, 40, 8, 0xc8b48a);
  m.box(31, 12, 5, 38, 18, 11, (x, y, z) => J(0x6a6a70, x, y, z, 5, 0.05));
  m.box(9, 10, 6, 13, 14, 10, 0x6a4028);
  return bundle([[m, S, 8, 0, 8]]);
}

/** A tier of scaffolding against a canyon wall: posts, planks and a ladder. `w` units wide. */
export function buildScaffold(w = 8, h = 6) {
  const W = Math.round(w / S);
  const H = Math.round(h / S);
  const m = new VoxelModel(W + 2, H + 4, 12);
  for (let x = 0; x < W; x += 8) m.box(x, 0, 1, x + 2, H, 3, TIMBER);
  for (let x = 0; x < W; x += 8) m.box(x, 0, 9, x + 2, H, 11, TIMBER);
  for (const y of [Math.round(H / 2), H]) m.box(0, y, 1, W, y + 1, 11, plank);
  for (let y = 0; y < H; y += 3) m.box(W - 4, y, 11, W - 1, y + 1, 12, TIMBER);
  m.line(0, 0, 10, W - 2, H, 10, TIMBER, 1);
  return bundle([[m, S, W / 2, 0, 6]]);
}

/** A heap of broken spoil tipped from the carts: lumps of rock sliding to its foot, and the ore among them. */
export function buildOrePile(ore = 0xd08a3a, seed = 1, rock = 0x77726b) {
  const m = new VoxelModel(32, 18, 32);
  const lump = (x, y, z, r, c) => m.ellipsoid(x, y, z, r, r * 0.82, r * 0.95, (a, b) => shade(c, b > y ? 1.1 : 0.88));
  for (let k = 0; k < 44; k++) {
    const a = k * 2.399 + seed;
    const out = Math.sqrt((k + 0.5) / 44);
    const r = 1.8 + hash3(k, seed, 1, 3) * 1.9;
    const x = 16 + Math.cos(a) * out * 12.5;
    const z = 16 + Math.sin(a) * out * 11.5;
    const y = Math.max(0.5, (1 - out ** 1.25) * 11.5 - 1 + hash3(k, seed, 2, 3) * 1.5);
    const isOre = hash3(k, seed, 5, 3) > 0.7;
    lump(x, y, z, isOre ? r * 0.8 : r, isOre ? ore : shade(rock, 0.84 + hash3(k, seed, 4, 3) * 0.34));
  }
  return unseen(bundle([[m, 0.1875, 16, 0, 16]]));
}

/**
 * Ore in the rock: a knuckle of the wall with the vein running through it aslant, thick here and pinched out there,
 * bright where the picks have opened it, with a few points of crystal standing out of the seam.
 */
export function buildOreVein(ore = 0x6ad0ff, seed = 1, rock = 0x6b6762) {
  const W = 25;
  const H = 27;
  const D = 16;
  const m = new VoxelModel(W, H, D);
  const slant = seed % 2 ? 0.62 : -0.5;
  for (let x = 0; x < W; x++)
    for (let y = 0; y < H; y++) {
      const px = (x + 0.5 - W / 2) / (W / 2);
      const py = (y + 0.5) / H;
      const bulge = 1 - px * px - (py - 0.42) ** 2 * 2.1 - (hash3(x >> 2, y >> 2, seed, 3) - 0.5) * 0.42;
      if (bulge <= 0) continue;
      const deep = Math.max(2, Math.round(Math.sqrt(bulge) * (D - 4) - hash3(x >> 2, y >> 2, seed, 9) * 2.2));
      const seam = Math.abs(y - H * 0.42 - (x - W / 2) * slant - Math.sin(x * 0.6 + seed) * 1.5);
      const thick = 1.6 + Math.sin(x * 0.4 + seed * 2) * 1.1;
      for (let z = 0; z < deep; z++) {
        const face = z >= deep - 2;
        if (face && seam < thick) m.set(x, y, z, shade(ore, seam < thick * 0.5 ? 1.06 : 0.78), seam < thick * 0.4 && hash3(x, y, 1, seed) > 0.6);
        else m.set(x, y, z, lumps(rock, x, y, z, seed, 0.16));
      }
    }
  for (let k = 0; k < 6; k++) {
    const x = Math.round(4 + k * 3.1 + hash3(k, seed, 1, 3) * 1.6);
    const y = H * 0.42 + (x - W / 2) * slant + (hash3(k, seed, 2, 3) - 0.5) * 3;
    let z = D - 1;
    while (z > 2 && !m.has(x, Math.round(y), z)) z--;
    if (z <= 3) continue;
    const reach = 2 + hash3(k, seed, 4, 3) * 2;
    m.line(x, y, z - 1, x + (hash3(k, seed, 5, 3) - 0.5) * 3, y + 1 + hash3(k, seed, 6, 3) * 2, Math.min(D - 1, z + reach), shade(ore, 1.12), 1);
  }
  return unseen(bundle([[m, 0.125, W / 2, 0, 4]]));
}

/* ------------------------------------------------------------ crossings and shores ------------------------------------------------------------ */

const bridgeCache = new Map();
/**
 * A stone bridge `span` units long (along +x), deck `width` units either side of the middle, its walking surface at
 * local y 0. Arches spring from piers in the water below; parapets run along both sides.
 */
export function buildStoneBridge(span, width) {
  const key = Math.round(span) + ':' + Math.round(width * 2);
  if (bridgeCache.has(key)) return bridgeCache.get(key);
  const L = Math.round(span / S);
  const Wd = Math.round((width * 2) / S);
  const below = 16;
  const m = new VoxelModel(L, below + 8, Wd + 4);
  const z0 = 2;
  const z1 = z0 + Wd;
  const arches = Math.max(1, Math.round(span / 9));
  const each = L / arches;
  for (let x = 0; x < L; x++) {
    const local = (x % each) / each;
    const archTop = below - Math.round(Math.sin(local * Math.PI) * (below - 3));
    const pier = local < 0.08 || local > 0.92;
    const yBot = pier ? 0 : archTop;
    for (let y = yBot; y < below; y++) for (let z = z0; z < z1; z++) m.set(x, y, z, granite(x, y, z));
    // Deck of flags, and parapets with copings.
    for (let z = z0; z < z1; z++) m.set(x, below - 1, z, J(0xa8a29a, x, 0, z, 21, 0.05));
    for (const pz of [z0, z1 - 1]) {
      m.box(x, below, pz, x + 1, below + 4, pz + 1, granite);
      if (x % 6 === 0) m.box(x, below + 4, pz, x + 1, below + 5, pz + 1, 0xb2aea6);
    }
  }
  const parts = bundle([[m, S, L / 2, below, (Wd + 4) / 2]]);
  bridgeCache.set(key, parts);
  return parts;
}

/** A wooden waymark post with arms pointing three ways. */
export function buildWaymark() {
  const m = new VoxelModel(16, 22, 16);
  m.box(7, 0, 7, 9, 20, 9, TIMBER);
  m.box(1, 16, 7, 15, 18, 9, 0xb0884e);
  m.box(7, 13, 1, 9, 15, 15, 0xa07a44);
  m.box(6, 20, 6, 10, 21, 10, 0x5a3a22);
  return bundle([[m, S, 8, 0, 8]]);
}

/** A cairn of stacked stones, the way trail-markers are left in the high country. */
export function buildCairn(seed = 1) {
  const m = new VoxelModel(12, 16, 12);
  let y = 0;
  for (let k = 0; k < 5; k++) {
    const r = 4.5 - k * 0.7;
    const hh = 3;
    m.ellipsoid(6 + (hash3(k, seed, 0) - 0.5) * 1.5, y + hh / 2, 6 + (hash3(k, seed, 1) - 0.5) * 1.5, r, hh / 2 + 0.4, r * 0.9, (x, yy, z) => J(0x8a8680, x, yy, z, seed + k, 0.1));
    y += hh - 0.4;
  }
  return bundle([[m, S, 6, 0, 6]]);
}

/** A broad canvas tent, the kind miners sleep in, with its flap tied open. */
export function buildMinerTent(color = 0xc8b48a) {
  const m = new VoxelModel(24, 16, 20);
  for (let y = 0; y < 13; y++) {
    const half = 10 - y * 0.75;
    for (let x = Math.round(12 - half); x < Math.round(12 + half); x++) for (let z = 2; z < 18; z++) {
      const edge = x === Math.round(12 - half) || x === Math.round(12 + half) - 1 || y === 12;
      if (edge) m.set(x, y, z, J(shade(color, 0.92 + (z % 4 === 0 ? 0.06 : 0)), x, y, z, 7, 0.04));
    }
  }
  for (let y = 0; y < 9; y++) for (let x = 9; x < 15; x++) m.set(x, y, 18, 0x2a2018);
  m.box(11, 0, 1, 13, 15, 3, TIMBER);
  m.box(11, 0, 17, 13, 15, 19, TIMBER);
  return bundle([[m, S, 12, 0, 10]]);
}

/** A stack of cut timber or stone blocks. */
export function buildStack(stone = false) {
  const m = new VoxelModel(20, 10, 14);
  for (let y = 0; y < 3; y++)
    for (let k = 0; k < 4 - y; k++) {
      const x = 2 + k * 4 + y * 2;
      m.box(x, y * 3, 2, x + 4, y * 3 + 3, 12, stone ? (x2, y2, z2) => granite(x2, y2, z2) : (x2, y2, z2) => J(0x9a7044, x2, y2, z2, 4, 0.06));
    }
  return bundle([[m, S, 10, 0, 7]]);
}

/** The rock each canyon is cut in: its colour, and its ore's. */
const ROCKS = { granite: [0x77736e, 0xb8c0d0, 0], basalt: [0x45434a, 0x8a4ad8, 1], red: [0xa8603c, 0xe08a3a, 2], ice: [0x8fa9bd, 0x9ae8ff, 3] };

/** Every Casindora model, made once on first use. */
let cache = null;
export function casindoraModels() {
  if (cache) return cache;
  cache = {
    holdGate: buildHoldGate(),
    dwarfKing: buildDwarfKing(1),
    dwarfHouses: [0, 1, 2, 3, 4].map((v) => buildDwarfHouse(v)),
    greatForge: buildGreatForge(),
    runeStones: [1, 2, 3].map((s) => buildRuneStone(s)),
    brazier: buildBrazier(),
    pillar: buildPillar(9),
    mineEntrance: buildMineEntrance(),
    /** The adits, veins and spoil of each canyon, in its own rock. */
    mines: Object.fromEntries(Object.entries(ROCKS).map(([rock, [color, ore, ci]]) => [rock, { entrance: buildMineEntrance(color, ci + 2), pile: buildOrePile(ore, ci + 1, color), veins: [ci + 1, ci + 2].map((s) => buildOreVein(ore, s, color)), gold: buildOreVein(0xf0c040, ci + 4, color) }])),
    rails: buildRails(8),
    carts: [0xd08a3a, 0x6ad0ff, 0x2a2a30, 0xd8d8e0].map((c) => buildMineCart(c)),
    crane: buildCrane(),
    scaffold: buildScaffold(8, 6),
    orePiles: [0xd08a3a, 0x6ad0ff, 0x8a3ad0, 0xd8d8e0].map((c, i) => buildOrePile(c, i + 1)),
    oreVeins: { copper: buildOreVein(0xe08a3a, 1), ice: buildOreVein(0x9ae8ff, 2), obsidian: buildOreVein(0x8a4ad8, 3), gold: buildOreVein(0xf0c040, 4), iron: buildOreVein(0xb8c0d0, 5) },
    waymark: buildWaymark(),
    cairns: [1, 2].map((s) => buildCairn(s)),
    tents: [0xc8b48a, 0x8a6a4a, 0xa8b8c8].map((c) => buildMinerTent(c)),
    timber: buildStack(false),
    blocks: buildStack(true),
  };
  return cache;
}

export { cone };
