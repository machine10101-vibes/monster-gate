/**
 * Wilhelmina Weftwood's corner of Oakhollow: a floor loom with a cloth half made on it, a spinning wheel, a basket of
 * wool and a line of finished cloth hung out in the colours of six flocks. She stands in front of it, facing the well.
 */
import { VoxelModel, hash3, jitter, shade } from '../engine/voxel.js';
import { SHEEP_LIST } from '../data/weaving.js';
import * as M from './models.js';
import { TOWN } from './terrain.js';

const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));
const wood = (c, s) => (x, y, z) => J(shade(c, (y + z) % 5 === 0 ? 0.92 : 1), x, y, z, s, 0.05);

/** Where she stands, and the way she and her loom face. */
export const WEAVER_SPOT = { x: 68, z: 65.5 };
export const WEAVER_FACING = Math.atan2(TOWN.x - WEAVER_SPOT.x, TOWN.z - WEAVER_SPOT.z);

const SIZE = 0.0625;

/** A floor loom: four posts, two beams, the warp stretched between them and rose cloth growing from the front beam. */
export function buildLoom(seed = 3) {
  const m = new VoxelModel(34, 34, 30);
  const w = wood(0x7a4e2c, seed);
  const pale = wood(0xb98a52, seed + 1);
  for (const x of [2, 29]) {
    m.box(x, 0, 3, x + 3, 32, 6, w);
    m.box(x, 0, 22, x + 3, 18, 25, w);
    m.box(x, 14, 3, x + 3, 17, 25, w);
    m.box(x, 0, 2, x + 3, 2, 28, w);
  }
  m.box(1, 29, 3, 33, 32, 6, w);
  m.box(4, 15, 23, 30, 18, 26, pale);
  m.box(4, 25, 2, 30, 28, 5, pale);
  // The warp: threads down from the back beam and forward to the breast beam.
  for (let x = 6; x < 28; x += 2) {
    for (let k = 0; k <= 18; k++) m.set(x, 26 - Math.round(k * 0.5), 5 + k, k < 10 ? 0xf3ead2 : 0xe6d9ba);
  }
  // Two heddle frames, one lifted.
  for (const [z, lift] of [[11, 2], [14, 0]]) {
    m.box(5, 27 + lift, z, 29, 29 + lift, z + 1, pale);
    m.box(5, 18 + lift, z, 29, 19 + lift, z + 1, pale);
    for (let x = 6; x < 28; x += 3) m.box(x, 19 + lift, z, x + 1, 27 + lift, z + 1, 0xd9cba6);
  }
  // The beater, and the cloth: stripes of rose and cream rolling onto the front beam.
  m.box(5, 17, 18, 29, 24, 19, (x, y) => (y === 17 || y === 23 ? J(0x9a6a38, x, y, 18, seed) : x % 2 ? 0xc9a878 : null));
  const stripe = (k) => (k % 7 < 2 ? 0xf3ead2 : k % 7 === 4 ? 0x7f9f5a : 0xc4607e);
  for (let x = 6; x < 28; x++) {
    for (let z = 19; z < 26; z++) m.set(x, 18, z, J(stripe(z), x, 18, z, seed, 0.04));
    for (let y = 7; y < 18; y++) m.set(x, y, 26, J(y === 7 ? 0xf3ead2 : stripe(40 - y), x, y, 26, seed, 0.04));
  }
  // Treadles under it.
  for (const x of [12, 16, 20]) m.box(x, 1, 10, x + 2, 2, 24, pale);
  return M.bundle([[m, SIZE, 17, 0, 14]]);
}

/** A spinning wheel: a spoked wheel on a slanted bench, the flyer in front and a hank of fleece on the distaff. */
export function buildSpinningWheel(seed = 5) {
  const m = new VoxelModel(12, 30, 34);
  const w = wood(0x8a5a32, seed);
  const pale = wood(0xb98a52, seed + 1);
  const [cy, cz, r] = [15, 11, 9.4];
  for (let z = 0; z < 24; z++) for (let y = 4; y < 27; y++) {
    const d = Math.hypot(y + 0.5 - cy, z + 0.5 - cz);
    if (d <= r && d > r - 1.7) m.box(5, y, z, 7, y + 1, z + 1, (x, yy, zz) => J(0x7a4a28, x, yy, zz, seed, 0.05));
    else if (d < 1.8) m.box(4, y, z, 8, y + 1, z + 1, 0x5a3820);
    else if (d < r) {
      const a = Math.atan2(y + 0.5 - cy, z + 0.5 - cz);
      const off = Math.abs((((a / (Math.PI / 4)) % 1) + 1) % 1 - 0.5);
      if (off > 0.5 - 0.55 / d) m.box(5, y, z, 7, y + 1, z + 1, (x, yy, zz) => J(0xb98a52, x, yy, zz, seed, 0.05));
    }
  }
  for (const x of [3, 8]) m.box(x, 6, 10, x + 1, 17, 13, w);
  for (let z = 6; z < 31; z++) m.box(3, 5 + Math.floor((z - 6) * 0.14), z, 9, 7 + Math.floor((z - 6) * 0.14), z + 1, w);
  for (const [x, z, h] of [[3, 7, 5], [8, 7, 5], [5, 29, 8]]) m.box(x, 0, z, x + 1, h, z + 2, w);
  m.box(4, 1, 14, 8, 2, 24, pale);
  // The maidens and flyer, wound with new thread.
  for (const x of [3, 8]) m.box(x, 8, 25, x + 1, 14, 26, pale);
  m.box(4, 11, 24, 8, 13, 27, (x, y, z) => J((x + z) % 2 ? 0xf1ead9 : 0xd6cbb2, x, y, z, seed));
  // The drive band.
  for (let z = 12; z < 26; z++) m.set(6, Math.round(24 - (z - 12) * 0.85), z, 0xe6d9ba);
  // The distaff and its fleece.
  m.box(5, 10, 29, 6, 28, 30, w);
  for (let y = 19; y < 28; y++) for (let x = 2; x < 9; x++) for (let z = 26; z < 33; z++) {
    if (Math.hypot(x + 0.5 - 5.5, (y - 23.5) * 0.72, z + 0.5 - 29.5) < 3.2 + (hash3(x, y, z, seed) - 0.5)) m.set(x, y, z, J(hash3(x, y, z, 2) > 0.4 ? 0xf1ead9 : 0xd6cbb2, x, y, z, seed));
  }
  return M.bundle([[m, SIZE, 6, 0, 17]]);
}

/** A round basket heaped with balls of wool, one in each breed's colour. */
export function buildWoolBasket(seed = 7) {
  const m = new VoxelModel(18, 16, 18);
  for (let y = 0; y < 8; y++) for (let z = 0; z < 18; z++) for (let x = 0; x < 18; x++) {
    const d = Math.hypot(x + 0.5 - 9, z + 0.5 - 9);
    const r = 6.4 + y * 0.22;
    if (d > r || (d < r - 1.3 && y > 0)) continue;
    m.set(x, y, z, J(y === 7 ? 0x8a5a32 : (Math.floor(Math.atan2(z - 9, x - 9) * 5) + y) & 1 ? 0xc79a5c : 0x9a6c38, x, y, z, seed));
  }
  SHEEP_LIST.forEach((s, i) => {
    const a = (i / SHEEP_LIST.length) * Math.PI * 2;
    const [cx, cy, cz] = i === 0 ? [9, 11, 9] : [9 + Math.cos(a) * 4.3, 8.6, 9 + Math.sin(a) * 4.3];
    for (let y = 0; y < 16; y++) for (let z = 0; z < 18; z++) for (let x = 0; x < 18; x++) {
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy, z + 0.5 - cz) > 2.9) continue;
      m.set(x, y, z, J((x + y * 2 + z) % 4 === 0 ? s.look.woolLo : s.look.wool, x, y, z, seed + i, 0.05));
    }
  });
  return M.bundle([[m, SIZE, 9, 0, 9]]);
}

/** A line between two posts with six lengths of cloth on it. */
export function buildClothLine(seed = 9) {
  const m = new VoxelModel(70, 34, 7);
  const w = wood(0x6b4325, seed);
  for (const x of [1, 66]) {
    m.box(x, 0, 2, x + 3, 33, 5, w);
    m.box(x - 1, 0, 1, x + 4, 2, 6, w);
  }
  const sag = (x) => Math.round(30 - Math.sin(((x - 3) / 63) * Math.PI) * 2.4);
  for (let x = 3; x < 67; x++) m.set(x, sag(x), 3, 0xd9cba6);
  SHEEP_LIST.forEach((s, i) => {
    const x0 = 6 + i * 10;
    const len = 15 + ((i * 5) % 7);
    for (let x = x0; x < x0 + 8; x++) for (let k = 0; k < len; k++) {
      const y = sag(x0 + 4) - k;
      const z = 3 + Math.round(Math.sin((x - x0) * 0.9 + k * 0.18) * 0.7 * Math.min(1, k / 6));
      const hem = k >= len - 2 || x === x0 || x === x0 + 7;
      m.set(x, y, z, J(hem ? s.look.trim : (x + k) % 5 === 0 ? s.look.clothLo : s.look.cloth, x, y, z, seed + i, 0.04), hem && !!s.glow && k === len - 1 && x % 3 === 0);
    }
    for (const x of [x0 + 1, x0 + 6]) m.box(x, sag(x0 + 4), 2, x + 1, sag(x0 + 4) + 2, 5, 0xb98a52);
  });
  return M.bundle([[m, SIZE, 35, 0, 3.5]]);
}

/** Set the corner up round WEAVER_SPOT. Returns the trainer's spot, for world.npcSpots. */
export function buildWeaverCorner(world) {
  const { x, z } = WEAVER_SPOT;
  const f = WEAVER_FACING;
  // From her: `ahead` toward the well, `side` to her left.
  const at = (ahead, side) => [x + Math.sin(f) * ahead + Math.cos(f) * side, z + Math.cos(f) * ahead - Math.sin(f) * side];
  const put = (parts, ahead, side, turn, r) => {
    const [px, pz] = at(ahead, side);
    world.putAt(parts, px, pz, f + turn, 1);
    world.circle(px, pz, r);
  };
  put(buildLoom(), -1.9, 0.9, 0, 1.0);
  put(buildSpinningWheel(), -0.4, -1.9, 0.35, 0.72);
  put(buildWoolBasket(), 0.35, 1.45, 0, 0.5);
  const [lx, lz] = at(-3.6, -0.6);
  world.putAt(buildClothLine(), lx, lz, f, 1);
  for (const s of [-2, 2]) world.circle(lx + Math.cos(f) * s, lz - Math.sin(f) * s, 0.3);
  world.occupy(...at(-1.4, 0), 4.2);
  return { otr_weaver: { x, z } };
}
