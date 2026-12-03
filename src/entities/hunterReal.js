import { VoxelModel, hash3, jitter, shade } from '../engine/voxel.js';

/**
 * The "real" Hunter body: human proportions (a smaller head, long legs, arms
 * that reach the thigh) dressed in layered leather, in place of the squat
 * block figure. It keeps the block figure's joints, sockets and grid
 * footprints, so every animation and every armour painter still applies:
 * armour is painted on the old limb layout and carried across row by row.
 */
export const REAL = {
  headScale: 0.76,
  headY: 20,
  armX: 9.5,
  legX: 3.6,
  chestSqueeze: 0.84,
  arm: { rows: 34, top: 26, elbow: 14, wrist: 7 },
  leg: { rows: 35, top: 29, knee: 15, ankle: 4 },
};

/** Old limb rows that feed each new row: [new start, old start, new span, old span] per segment. */
const ARM_MAP = [[0, 0, 7, 7], [7, 7, 7, 5], [14, 12, 12, 10], [26, 22, 8, 8]];
const LEG_MAP = [[0, 0, 4, 4], [4, 4, 11, 8], [15, 12, 14, 12], [29, 24, 6, 6]];

const J = (c, x, y, z, s = 0, a = 0.06) => jitter(c, a, hash3(x, y, z, s));
const LEATHER = 0x3b2a20;
const LEATHER_DK = 0x2a1f18;
const WRAP = 0x3d2c21;

function oldRow(map, y) {
  for (const [n0, o0, nSpan, oSpan] of map) if (y >= n0 && y < n0 + nSpan) return o0 + Math.min(oSpan - 1, Math.floor(((y - n0) * oSpan) / nSpan));
  return -1;
}

/** Copies what an armour painter changed on an old-layout limb onto the new limb, stretching it to the new joints. */
export function carryArmor(old, before, next, limb) {
  const map = limb === 'arm' ? ARM_MAP : LEG_MAP;
  for (let y = 0; y < next.sy; y++) {
    const r = oldRow(map, y);
    if (r < 0 || r >= old.sy) continue;
    for (let z = 0; z < old.sz; z++)
      for (let x = 0; x < old.sx; x++) {
        const i = old.idx(x, r, z);
        if (old.data[i] && old.data[i] !== before[i]) next.data[next.idx(x, y, z)] = old.data[i];
      }
  }
}

/** Copies painted chest armour onto the narrower torso, drawn in toward the spine. */
export function carryChest(old, before, next) {
  const k = REAL.chestSqueeze;
  for (let x = 0; x < next.sx; x++) {
    const ox = Math.round(13 + (x + 0.5 - 13) / k - 0.5);
    if (ox < 0 || ox >= old.sx) continue;
    for (let z = 0; z < old.sz; z++)
      for (let y = 0; y < old.sy; y++) {
        const i = old.idx(ox, y, z);
        if (old.data[i] && old.data[i] !== before[i]) next.data[next.idx(x, y, z)] = old.data[i];
      }
  }
}

/** Torso: broad chest tapering to the waist, crossed straps, a buckled belt, a cowl and a short ragged hem. */
export function realTorso(T, ty, c, seed, armored) {
  const cloth = (x, y, z) => shade(J(c.tunic, x, y, z, seed, 0.07), (y + (x >> 1)) % 3 === 0 ? 0.91 : 1);
  const prof = (y) => {
    if (y < -3) return null;
    if (y < 0) return [7.2, 4];
    if (y < 4) return [7, 3.8];
    if (y < 9) return [5.8 + Math.abs(y - 6) * 0.12, 3.5];
    if (y < 14) return [6 + (y - 9) * 0.16, 3.9];
    if (y < 17) return [6.7, 4];
    if (y < 18) return [5.6, 3.8];
    return null;
  };
  const inside = (x, z, hw, hd) => {
    const dx = Math.abs(x + 0.5 - 13);
    const dz = Math.abs(z + 0.5 - 9);
    return dx <= hw && dz <= hd && !(dx > hw - 1 && dz > hd - 1);
  };
  for (let y = -3; y < 18; y++) {
    const p = prof(y);
    if (!p) continue;
    for (let z = 2; z < 16; z++)
      for (let x = 3; x < 23; x++) {
        if (!inside(x, z, p[0], p[1])) continue;
        if (y < 0) {
          // The hem: split at the front, ragged along its edge.
          if (z > 9 && Math.abs(x + 0.5 - 13) < 1) continue;
          if (y === -3 && hash3(x, 1, z, seed + 31) > 0.55) continue;
          T.set(x, ty(y), z, shade(cloth(x, y, z), 0.86));
        } else T.set(x, ty(y), z, cloth(x, y, z));
      }
  }
  // Belt with a square buckle.
  for (let y = 1; y < 4; y++) {
    const p = prof(y);
    for (let z = 2; z < 16; z++)
      for (let x = 3; x < 23; x++) if (inside(x, z, p[0] + 0.8, p[1] + 1)) T.set(x, ty(y), z, shade(J(0x241a14, x, y, z, seed, 0.08), y === 3 ? 1.25 : (x + z) % 4 === 0 ? 1.15 : 1));
  }
  for (let y = 0; y < 5; y++)
    for (let x = 11; x < 15; x++) {
      const ring = x === 11 || x === 14 || y === 0 || y === 4;
      T.set(x, ty(y), 14, ring ? J(c.metal, x, y, 3, seed, 0.05) : 0x17120e);
    }
  for (const x of [8, 17]) T.set(x, ty(2), 13, J(c.metalDark, x, 2, 1, seed, 0.05));

  if (!armored) {
    // Crossed straps front and back, pinned by a diamond plate on the chest.
    for (let y = 4; y <= 16; y++) {
      const t = (16 - y) / 12;
      for (const xc of [13 - 5.5 + t * 10, 13 + 5.5 - t * 10]) {
        for (const z of [13, 4]) {
          for (let k = -1; k <= 1; k++) {
            const x = Math.round(xc - 0.5) + k;
            if (!T.has(x, ty(y), z === 13 ? 12 : 5)) continue;
            T.set(x, ty(y), z, shade(J(c.strap, x, y, z, seed, 0.07), k === 0 ? 1 : 0.78));
          }
        }
      }
    }
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 1; dx++) {
        const d = Math.abs(dx + 0.5) + Math.abs(dy);
        if (d > 2.6) continue;
        T.set(13 + dx, ty(10 + dy), 14, d > 1.2 ? J(c.metal, dx, dy, 1, seed, 0.05) : 0x25252b);
      }
    // A pouch on the belt.
    for (let y = -1; y < 3; y++) for (let x = 16; x < 19; x++) T.set(x, ty(y), 14, y === 2 ? J(WRAP, x, y, 1, seed, 0.06) : J(LEATHER, x, y, 2, seed, 0.08));
    T.set(17, ty(1), 15, c.metal);
  }

  // Cowl round the neck, and the neck itself.
  const cowl = 0x2a211b;
  for (let y = 15; y < 21; y++) {
    const k = (y - 15) / 5;
    const hw = 5.6 - k * 1.4;
    const hd = 4.8 - k * 1.2;
    for (let z = 2; z < 16; z++)
      for (let x = 3; x < 23; x++) {
        if (!inside(x, z, hw, hd)) continue;
        if (y < 17 && T.has(x, ty(y), z)) continue;
        T.set(x, ty(y), z, shade(J(cowl, x, y, z, seed, 0.08), (y + ((x + z) >> 1)) % 3 === 0 ? 0.84 : 1));
      }
  }
  // The cowl's front drape.
  for (let y = 13; y < 16; y++) for (let x = 13 - (y - 12); x < 13 + (y - 12); x++) T.set(x, ty(y), 13, shade(J(cowl, x, y, 13, seed, 0.08), y === 13 ? 0.85 : 1));
  for (let y = 19; y < 23; y++)
    for (let z = 6; z < 12; z++) for (let x = 10; x < 16; x++) if (inside(x, z, 2.6, 2.6)) T.set(x, ty(y), z, shade(J(c.skin, x, y, z, seed + 1, 0.05), 0.88));
}

/** Arm: a plated shoulder, a short sleeve, bare skin at the elbow and a banded bracer down to the fist. */
export function realArm(side, c, seed, armored) {
  const A = new VoxelModel(14, REAL.arm.rows, 14);
  const mx = (x) => (side > 0 ? x : 13 - x);
  const set = (x, y, z, col) => A.set(mx(x), y, z, col);
  const box = (x0, y0, z0, x1, y1, z1, fn) => {
    for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y, z, typeof fn === 'function' ? fn(x, y, z) : fn);
  };
  const skin = (x, y, z) => J(c.skin, x, y, z, seed + 2, 0.05);
  const sleeve = c.sleeve ?? c.tunic;
  const cloth = (x, y, z) => shade(J(sleeve, x, y, z, seed, 0.07), (y + (x >> 1)) % 3 === 0 ? 0.91 : 1);
  box(4, 3, 4, 9, 7, 10, (x, y, z) => shade(skin(x, y, z), y === 3 ? 0.88 : 1));
  box(4, 7, 4, 9, 17, 10, (x, y, z) => shade(skin(x, y, z), y === 14 ? 0.9 : 1));
  box(4, 17, 4, 10, 26, 10, cloth);
  box(4, 16, 4, 10, 17, 10, (x, y, z) => J(shade(sleeve, 0.72), x, y, z, seed, 0.06));
  if (!armored) {
    const leather = (x, y, z) => J(LEATHER, x, y, z, seed, 0.09);
    // Bracer: thick leather with two riveted bands.
    box(3, 7, 4, 10, 13, 10, leather);
    for (const y of [8, 11]) {
      for (let z = 3; z < 11; z++)
        for (let x = 3; x < 10; x++) {
          if (!(x === 3 || x === 9 || z === 3 || z === 10)) continue;
          if ((x === 3 || x === 9) && (z === 3 || z === 10)) continue;
          set(x, y, z, (x + z) % 3 === 0 ? J(c.metal, x, y, z, seed, 0.05) : J(c.metalDark, x, y, z, seed, 0.05));
        }
    }
    box(3, 12, 4, 10, 13, 10, (x, y, z) => J(LEATHER_DK, x, y, z, seed, 0.07));
    // Pauldron: two lapped plates and a cap, edged in metal on the outside.
    const plate = (x, y, z) => J(y >= 24 ? 0x35271e : LEATHER_DK, x, y, z, seed, 0.09);
    box(3, 21, 3, 11, 24, 11, plate);
    box(3, 24, 3, 10, 27, 11, plate);
    box(4, 27, 4, 9, 28, 10, plate);
    for (const [y, xo] of [[21, 10], [24, 9]]) {
      for (let z = 3; z < 11; z++) set(xo, y, z, z % 3 === 1 ? J(c.metalDark, y, z, 1, seed, 0.05) : J(c.metal, y, z, 2, seed, 0.05));
      for (let x = 6; x <= xo; x++) for (const z of [3, 10]) set(x, y, z, x % 3 === 1 ? J(c.metalDark, x, y, 3, seed, 0.05) : J(c.metal, x, y, 4, seed, 0.05));
    }
  }
  return A;
}

/** Leg: trousers with a strapped thigh and a patched knee over tall, wrapped boots. */
export function realLeg(side, c, seed, armor) {
  const L = new VoxelModel(14, REAL.leg.rows, 16);
  const mx = (x) => (side > 0 ? x : 13 - x);
  const set = (x, y, z, col) => L.set(mx(x), y, z, col);
  const box = (x0, y0, z0, x1, y1, z1, fn) => {
    for (let z = z0; z < z1; z++) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y, z, typeof fn === 'function' ? fn(x, y, z) : fn);
  };
  const boot = (x, y, z) => J(c.boots, x, y, z, seed, 0.08);
  const wrap = (x, y, z) => J(WRAP, x, y, z, seed, 0.08);
  box(3, 0, 3, 10, 1, 13, (x, y, z) => J(0x16110d, x, y, z, seed, 0.05));
  box(3, 1, 3, 10, 3, 13, boot);
  box(3, 3, 3, 10, 4, 12, boot);
  box(4, 4, 10, 9, 5, 11, boot);
  box(3, 1, 11, 10, 3, 13, (x, y, z) => shade(boot(x, y, z), 1.18));
  box(3, 4, 3, 10, 12, 10, boot);
  box(3, 12, 3, 10, 29, 10, (x, y, z) => shade(J(c.pants, x, y, z, seed, 0.07), (y + z) % 3 === 0 ? 0.91 : 1));
  if (!armor.boots) {
    for (const y of [5, 8]) {
      box(2, y, 2, 11, y + 1, 11, wrap);
      set(10, y, 6, c.metal);
      set(10, y, 7, c.metalDark);
    }
    box(2, 11, 2, 11, 13, 11, (x, y, z) => shade(wrap(x, y, z), y === 12 ? 1.12 : 0.92));
  }
  if (!armor.legs) {
    // Knee patch, thigh strap and, on one side, a studded strap hanging from the belt.
    box(4, 14, 10, 9, 18, 11, (x, y, z) => J(LEATHER, x, y, z, seed, 0.08));
    set(6, 16, 11, c.metal);
    box(2, 23, 2, 11, 25, 11, wrap);
    set(5, 23, 11, c.metal);
    set(6, 23, 11, c.metal);
    if (side < 0) {
      box(10, 18, 4, 11, 29, 8, (x, y, z) => J(LEATHER_DK, x, y, z, seed, 0.08));
      for (let y = 19; y < 28; y += 2) set(10, y, 6, J(c.metal, y, 6, 2, seed, 0.05));
    }
  }
  return L;
}
