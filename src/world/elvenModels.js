import { VoxelModel, hash3, shade } from '../engine/voxel.js';
import { J } from './models.js';

/**
 * Silverleaf, the elven village on the western peninsula: round houses of white stone under swept,
 * leaf-tipped roofs of green-silver tile, a great hall with a colonnade and a long upturned roof,
 * a slender watchtower, the glowing moonwell, an arched gate, a low silver-capped wall, lanterns,
 * benches, flower planters and two memorial spires for the founders. Built with the jungle voxel kit.
 */

let K = null;
const flo = Math.floor;
const TAU = Math.PI * 2;

const STONE = [0xeeeae0, 0xe4e0d4, 0xf4f2ea, 0xdad6ca];
const STONE_SHADE = [0xcfcabe, 0xc4c0b4, 0xd8d4c8];
const SILVER = 0xd8dee8;
const SILVER_DK = 0xa8b0bc;
const WOOD = [0xd8c8a0, 0xcab890, 0xe2d4ae];
const WOOD_DK = [0x9a8460, 0x8a7652];
const ROOF = [0x3e7a6a, 0x467f70, 0x35705f, 0x4a8676];
const ROOF_DK = [0x2a5a4c, 0x25503f];
const GOLD = 0xd8b04a;
const GLASS = 0xbfeaff;
const LAMP = 0xdff6ff;
const MOON = 0x8ad4ff;
const MOON_HI = 0xc8f0ff;
const LEAF = [0x3a8a4a, 0x4aa458, 0x2e7a40];
const FLOWERS = [0xf0f0ff, 0xb8a0e8, 0x8ab8f0, 0xf0c8e0, 0xf6e27a];

const pick = (arr, x, y, z, s) => arr[flo(hash3(x, y, z, s) * arr.length) % arr.length];
const tone = (arr, x, y, z, s, a = 0.05) => J(pick(arr, x, y, z, s), x, y, z, s, a);
/** White stone laid in courses: a darker joint line every fourth row and between blocks. */
const masonry = (x, y, z, s, u) => {
  const course = y % 4 === 0;
  const block = (flo(u / 5) + (flo(y / 4) & 1)) % 2 === 0 && flo(u) % 5 === 0;
  return course || block ? tone(STONE_SHADE, x, y, z, s, 0.03) : tone(STONE, x >> 1, y >> 1, z >> 1, s, 0.03);
};

/**
 * A swept roof: the radius falls off as a concave curve to a needle point, with an upturned lip at
 * the eave, courses of tile, eight silver ribs and a glowing finial.
 */
function sweptRoof(M, cx, cz, y0, height, r0, seed, finial = true) {
  for (let y = 0; y <= height; y++) {
    const t = y / height;
    const r = r0 * Math.pow(1 - t, 1.7) + 0.5;
    const rIn = Math.max(0, r - 2.4);
    const R = Math.ceil(r) + 1;
    for (let z = flo(cz - R); z <= Math.ceil(cz + R); z++)
      for (let x = flo(cx - R); x <= Math.ceil(cx + R); x++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (d > r || d < rIn) continue;
        const a = Math.atan2(z + 0.5 - cz, x + 0.5 - cx);
        const rib = Math.abs(((a / TAU) * 8 + 8) % 1 - 0.5) > 0.46;
        const course = (y + flo(d)) % 3 === 0;
        const col = rib ? J(SILVER, x, y, z, seed, 0.04) : course ? pick(ROOF_DK, x, y, z, seed) : tone(ROOF, x >> 1, y, z >> 1, seed);
        M.set(x, y0 + y, z, col);
      }
  }
  // Upturned eave lip.
  const n = flo(r0 * 7);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const x = flo(cx + Math.cos(a) * (r0 + 0.8));
    const z = flo(cz + Math.sin(a) * (r0 + 0.8));
    M.set(x, y0, z, J(SILVER_DK, x, 0, z, seed, 0.04));
    M.set(x, y0 + 1, z, J(SILVER, x, 1, z, seed, 0.04));
  }
  if (finial) {
    const top = y0 + height;
    M.box(flo(cx), top, flo(cz), flo(cx) + 1, top + 6, flo(cz) + 1, SILVER);
    K.blob(M, cx, top + 7.5, cz, 1.6, 1.6, 1.6, MOON_HI, seed, 0.1, true);
  }
}

/** A round wall shell of masonry; windows(u, v) may carve glowing arched windows. */
function roundWall(M, cx, cz, y0, y1, r, seed, windows) {
  for (let y = y0; y < y1; y++)
    for (let z = flo(cz - r - 1); z <= Math.ceil(cz + r + 1); z++)
      for (let x = flo(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
        const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
        if (d > r || d < r - 2) continue;
        const a = Math.atan2(z + 0.5 - cz, x + 0.5 - cx);
        const u = (a + Math.PI) * r;
        const win = windows ? windows(a, y - y0) : null;
        if (win === 'hole') continue;
        if (win === 'glass') M.set(x, y, z, d > r - 1 ? J(GLASS, x, y, z, seed, 0.03) : 0x2a3440, d > r - 1);
        else if (win === 'frame') M.set(x, y, z, J(SILVER, x, y, z, seed, 0.03));
        else M.set(x, y, z, masonry(x, y, z, seed, u));
      }
}

/** Pointed (lancet) arch test: width w at the base, springing at height s, apex at height top. */
function inLancet(du, v, w, s, top) {
  if (v < 0 || v > top) return false;
  if (v <= s) return Math.abs(du) <= w;
  // Two circular arcs meeting at the apex.
  const t = (v - s) / (top - s);
  return Math.abs(du) <= w * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - t * 0.35);
}

function windowsAt(count, offset, sill, s, top, w, doorA = null) {
  return (a, v) => {
    if (doorA !== null) {
      const dd = Math.atan2(Math.sin(a - doorA), Math.cos(a - doorA));
      if (Math.abs(dd) < 0.5) return null;
    }
    for (let k = 0; k < count; k++) {
      const wa = offset + (k / count) * TAU;
      const du = Math.atan2(Math.sin(a - wa), Math.cos(a - wa)) * 16;
      if (inLancet(du, v - sill, w, s, top)) return 'glass';
      if (inLancet(du, v - sill + 1, w + 1, s, top + 1.5)) return 'frame';
    }
    return null;
  };
}

/** An arched doorway on the +z side: carved opening, pale wood door set back, silver frame and a leaf keystone. */
function doorway(M, cx, y0, zFace, halfW, height, seed) {
  for (let y = y0; y < y0 + height + 2; y++)
    for (let x = cx - halfW - 1; x <= cx + halfW + 1; x++) {
      const du = x + 0.5 - cx;
      const v = y - y0;
      if (inLancet(du, v, halfW, height * 0.6, height)) {
        for (let z = zFace - 3; z <= zFace + 1; z++) M.clear(x, y, z);
        M.set(x, y, zFace - 3, (x + y) % 5 === 0 ? J(WOOD_DK[0], x, y, 0, seed) : tone(WOOD, x, y >> 1, 0, seed));
      } else if (inLancet(du, v, halfW + 1.2, height * 0.6, height + 1.6)) {
        M.set(x, y, zFace, J(SILVER, x, y, zFace, seed, 0.03));
        M.set(x, y, zFace - 1, J(SILVER_DK, x, y, zFace, seed, 0.03));
      }
    }
  M.box(cx - 1, y0 + height + 1, zFace - 1, cx + 1, y0 + height + 4, zFace + 1, GOLD);
  // Door handle.
  M.set(cx + 1, y0 + flo(height * 0.45), zFace - 2, GOLD);
}

/** Round house: stepped plinth, white walls with lancet windows, a swept roof. Two storeys when tall. */
function house(seed, tall) {
  const M = new VoxelModel(58, tall ? 96 : 78, 58);
  const c = 29;
  const r = 15;
  K.cyl(M, c, c, 0, 2, 19, (x, y, z) => tone(STONE_SHADE, x >> 1, y, z >> 1, seed));
  K.cyl(M, c, c, 2, 3, 17.5, (x, y, z) => tone(STONE, x >> 1, y, z >> 1, seed));
  const wallTop = tall ? 38 : 22;
  roundWall(M, c, c, 3, wallTop, r, seed, (a, v) => {
    const lower = windowsAt(4, Math.PI / 4, 5, 6, 12, 2.2, Math.PI / 2)(a, v);
    if (lower) return lower;
    return tall ? windowsAt(5, 0.3, 21, 5, 11, 2, null)(a, v) : null;
  });
  // A silver band under the eave and between the storeys.
  K.cyl(M, c, c, wallTop - 1, wallTop, r + 0.6, (x, y, z) => J(SILVER, x, y, z, seed, 0.03));
  if (tall) K.cyl(M, c, c, 19, 20, r + 0.6, (x, y, z) => J(SILVER_DK, x, y, z, seed, 0.03));
  K.cyl(M, c, c, 3, 4, r - 2, 0x3a3630);
  doorway(M, c, 3, c + r - 1, 3, 13, seed);
  // Steps up to the door.
  M.box(c - 5, 0, c + r + 1, c + 5, 2, c + r + 4, (x, y, z) => tone(STONE, x, y, z, seed));
  sweptRoof(M, c, c, wallTop - 1, tall ? 40 : 34, 22, seed);
  // Ivy climbing one side of the wall.
  for (let i = 0; i < 70; i++) {
    const a = -2.2 + hash3(i, 1, 0, seed) * 1.2;
    const y = 4 + flo(hash3(i, 2, 0, seed) * (wallTop - 8));
    const x = flo(c + Math.cos(a) * (r + 0.4));
    const z = flo(c + Math.sin(a) * (r + 0.4));
    M.set(x, y, z, tone(LEAF, x, y, z, seed));
  }
  return K.bundle([[M, 0.125, c, 0, c]]);
}

/** The great hall: a long colonnaded hall on a stepped platform, under one long roof that sweeps up at both ends. */
function hall(seed) {
  const M = new VoxelModel(108, 96, 76);
  const cx = 54;
  const cz = 34;
  const hw = 42;
  const hd = 18;
  // Stepped platform.
  for (let s = 0; s < 3; s++) M.box(cx - hw - 8 + s * 2, s, cz - hd - 6 + s * 2, cx + hw + 8 - s * 2, s + 1, cz + hd + 14 - s * 2, (x, y, z) => tone(s === 2 ? STONE : STONE_SHADE, x >> 1, y, z >> 1, seed));
  const y0 = 3;
  const wallTop = 34;
  // Walls with tall lancet windows.
  for (let y = y0; y < wallTop; y++)
    for (let z = cz - hd; z <= cz + hd; z++)
      for (let x = cx - hw; x <= cx + hw; x++) {
        const edgeX = x === cx - hw || x === cx - hw + 1 || x === cx + hw || x === cx + hw - 1;
        const edgeZ = z === cz - hd || z === cz - hd + 1 || z === cz + hd || z === cz + hd - 1;
        if (!edgeX && !edgeZ) continue;
        const v = y - y0;
        const u = edgeZ ? x : z;
        // Windows every 12 along the long sides, two on each end.
        const span = edgeZ ? 12 : 14;
        const du = ((u - (edgeZ ? cx : cz) + 600 + span / 2) % span) - span / 2;
        const front = z >= cz + hd - 1;
        const doorZone = front && Math.abs(x - cx) < 9;
        if (!doorZone && inLancet(du, v - 7, 2.4, 9, 20)) {
          M.set(x, y, z, edgeX ? J(GLASS, x, y, z, seed, 0.03) : J(GLASS, x, y, z, seed, 0.03), true);
          continue;
        }
        if (!doorZone && inLancet(du, v - 6, 3.6, 9, 21.6)) {
          M.set(x, y, z, J(SILVER, x, y, z, seed, 0.03));
          continue;
        }
        M.set(x, y, z, masonry(x, y, z, seed, u));
      }
  M.box(cx - hw + 2, y0, cz - hd + 2, cx + hw - 1, y0 + 1, cz + hd - 1, 0x3a3630);
  doorway(M, cx, y0, cz + hd, 6, 22, seed);
  // Silver cornice.
  M.box(cx - hw - 1, wallTop, cz - hd - 1, cx + hw + 2, wallTop + 2, cz + hd + 2, (x, y, z) => J(y === wallTop ? SILVER_DK : SILVER, x, y, z, seed, 0.03));
  // Colonnade along the front: slender pillars with leaf capitals, carrying a portico roof.
  const porchZ = cz + hd + 9;
  for (let k = -3; k <= 3; k++) {
    const px = cx + k * 11;
    if (Math.abs(k) === 0) continue;
    K.cyl(M, px, porchZ, y0, wallTop - 4, 2.1, (x, y, z) => (y % 7 === 0 ? J(SILVER_DK, x, y, z, seed) : tone(STONE, x, y >> 2, z, seed)));
    K.blob(M, px, wallTop - 4, porchZ, 3, 2, 3, (x, y, z) => tone(LEAF, x, y, z, seed), seed, 0.4);
    K.cyl(M, px, porchZ, y0, y0 + 2, 3, (x, y, z) => tone(STONE_SHADE, x, y, z, seed));
  }
  // Portico roof and the main roof: a long gabled roof whose ends sweep upward like leaf tips.
  const roof = (zA, zB, yBase, rise, over) => {
    const half = (zB - zA) / 2;
    const zc = (zA + zB) / 2;
    for (let x = cx - hw - over; x <= cx + hw + over; x++) {
      const ex = Math.abs(x - cx) / (hw + over);
      const lift = Math.pow(ex, 4) * 9;
      for (let z = zA - 3; z <= zB + 3; z++) {
        const dz = Math.abs(z - zc) / (half + 3);
        if (dz > 1) continue;
        const y = flo(yBase + lift + (1 - dz) * rise);
        const ridge = dz < 0.06;
        const course = (z + x) % 4 === 0;
        const col = ridge ? J(SILVER, x, y, z, seed, 0.04) : course ? pick(ROOF_DK, x, y, z, seed) : tone(ROOF, x >> 1, y, z >> 1, seed);
        M.set(x, y, z, col);
        M.set(x, y - 1, z, pick(ROOF_DK, x, y, z, seed + 1));
      }
    }
  };
  roof(cz - hd, cz + hd, wallTop + 2, 26, 4);
  roof(cz + hd + 2, porchZ + 4, wallTop - 3, 5, 2);
  // Gable ends filled, a crescent emblem over the door, and a central spire.
  for (const sx of [cx - hw, cx + hw]) {
    for (let z = cz - hd; z <= cz + hd; z++) {
      const dz = Math.abs(z - cz) / hd;
      for (let y = wallTop + 2; y < wallTop + 2 + (1 - dz) * 26; y++) M.set(sx, y, z, masonry(sx, y, z, seed, z));
    }
  }
  for (let i = 0; i < 18; i++) {
    const a = -1.2 + (i / 17) * 2.4;
    const x = flo(cx + Math.sin(a) * 5);
    const y = flo(y0 + 27 + Math.cos(a) * 5);
    M.set(x, y, cz + hd + 1, MOON_HI, true);
    M.set(x, y - 1, cz + hd + 1, MOON, true);
  }
  K.cyl(M, cx, cz, wallTop + 20, wallTop + 34, 3, (x, y, z) => J(SILVER, x, y, z, seed, 0.03));
  sweptRoof(M, cx, cz, wallTop + 33, 24, 6, seed);
  return K.bundle([[M, 0.125, cx, 0, cz]]);
}

/** A slender watchtower: tapering white shaft, a balcony with a silver rail, a glass lantern room and a tall roof. */
function tower(seed) {
  const M = new VoxelModel(40, 140, 40);
  const c = 20;
  K.cyl(M, c, c, 0, 3, 12, (x, y, z) => tone(STONE_SHADE, x >> 1, y, z >> 1, seed));
  for (let y = 3; y < 74; y++) {
    const r = 9.5 - (y / 74) * 2;
    for (let z = c - 11; z <= c + 11; z++)
      for (let x = c - 11; x <= c + 11; x++) {
        const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
        if (d > r || d < r - 2) continue;
        const a = Math.atan2(z + 0.5 - c, x + 0.5 - c);
        const slit = (y % 18 > 8 && y % 18 < 14) && Math.abs(Math.atan2(Math.sin(a - (y / 18) * 1.7), Math.cos(a - (y / 18) * 1.7))) < 0.14;
        M.set(x, y, z, slit ? J(GLASS, x, y, z, seed, 0.03) : masonry(x, y, z, seed, (a + Math.PI) * r), slit);
      }
  }
  doorway(M, c, 3, c + 9, 2, 10, seed);
  // Balcony and rail.
  K.cyl(M, c, c, 74, 76, 14, (x, y, z) => (Math.hypot(x + 0.5 - c, z + 0.5 - c) > 12.6 ? J(SILVER_DK, x, y, z, seed) : tone(STONE, x, y, z, seed)));
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    const x = flo(c + Math.cos(a) * 13.4);
    const z = flo(c + Math.sin(a) * 13.4);
    M.box(x, 76, z, x + 1, 80, z + 1, i % 2 ? SILVER : SILVER_DK);
  }
  K.cyl(M, c, c, 80, 81, 13.8, SILVER);
  // Lantern room: slim pillars with glowing glass between them.
  for (let y = 76; y < 94; y++)
    for (let z = c - 9; z <= c + 9; z++)
      for (let x = c - 9; x <= c + 9; x++) {
        const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
        if (d > 8 || d < 6.6) continue;
        const a = Math.atan2(z + 0.5 - c, x + 0.5 - c);
        const pillar = Math.abs(((a / TAU) * 6 + 6) % 1 - 0.5) > 0.42;
        if (pillar) M.set(x, y, z, J(SILVER, x, y, z, seed, 0.03));
        else M.set(x, y, z, J(LAMP, x, y, z, seed, 0.02), true);
      }
  K.cyl(M, c, c, 94, 96, 10, (x, y, z) => J(SILVER, x, y, z, seed, 0.03));
  sweptRoof(M, c, c, 95, 36, 13, seed);
  return K.bundle([[M, 0.125, c, 0, c]]);
}

/** The moonwell: a round white basin of glowing water with a crystal spire, silver leaves on the rim. */
function moonwell(seed) {
  const M = new VoxelModel(46, 46, 46);
  const c = 23;
  K.cyl(M, c, c, 0, 2, 21, (x, y, z) => tone(STONE_SHADE, x >> 1, y, z >> 1, seed));
  for (let y = 2; y < 7; y++)
    for (let z = 0; z < 46; z++)
      for (let x = 0; x < 46; x++) {
        const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
        if (d > 18 || d < 15) continue;
        M.set(x, y, z, y === 6 ? J(SILVER, x, y, z, seed, 0.03) : masonry(x, y, z, seed, Math.atan2(z - c, x - c) * 18));
      }
  // The water, glowing pale blue with brighter ripples.
  K.cyl(M, c, c, 4, 5, 15, (x, y, z) => {
    const d = Math.hypot(x + 0.5 - c, z + 0.5 - c);
    return Math.sin(d * 1.6) > 0.6 ? MOON_HI : MOON;
  }, true);
  // Crystal spire on a little island of stone.
  K.cyl(M, c, c, 2, 6, 4, (x, y, z) => tone(STONE, x, y, z, seed));
  for (let y = 6; y < 34; y++) {
    const r = 2.6 * (1 - (y - 6) / 30) + 0.4;
    K.cyl(M, c, c, y, y + 1, r, (x, yy, z) => (hash3(x, yy, z, seed) > 0.7 ? MOON_HI : 0x9ae6ff), true);
  }
  // Silver leaves round the rim.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    for (let k = 0; k < 4; k++) {
      const x = flo(c + Math.cos(a) * (18 + k * 0.6));
      const z = flo(c + Math.sin(a) * (18 + k * 0.6));
      M.set(x, 7 + flo(k / 2), z, k === 3 ? GOLD : SILVER);
    }
  }
  return K.bundle([[M, 0.125, c, 0, c]]);
}

/** The gate: two slender pillars and a pointed arch of silver leaves, a lantern hanging at the apex. */
function arch(seed) {
  const M = new VoxelModel(60, 64, 12);
  const c = 30;
  const zc = 6;
  for (const s of [-1, 1]) {
    const px = c + s * 23;
    M.box(px - 2, 0, zc - 3, px + 2, 3, zc + 3, (x, y, z) => tone(STONE_SHADE, x, y, z, seed));
    M.box(px - 1, 3, zc - 2, px + 2, 38, zc + 2, (x, y, z) => (y % 8 === 0 ? J(SILVER_DK, x, y, z, seed) : masonry(x, y, z, seed, y)));
  }
  // The arch: two curved silver-and-stone ribs meeting in a point.
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    for (const s of [-1, 1]) {
      const a = t * (Math.PI / 2) * 0.9;
      const x = c + s * (23 - Math.sin(a) * 23 * 1.02);
      const y = 38 + (1 - Math.cos(a)) * 0 + Math.sin(a) * 20;
      M.box(flo(x) - 1, flo(y), zc - 1, flo(x) + 1, flo(y) + 2, zc + 1, (xx, yy, zz) => (zz === zc - 1 ? J(SILVER, xx, yy, zz, seed) : masonry(xx, yy, zz, seed, i)));
      if (i % 6 === 0) {
        const lx = flo(x + s * 1.5);
        M.set(lx, flo(y) + 2, zc, tone(LEAF, lx, i, 0, seed));
        M.set(lx, flo(y) + 3, zc, J(SILVER, lx, i, 0, seed));
      }
    }
  }
  // Hanging lantern.
  M.box(c, 50, zc, c + 1, 56, zc + 1, SILVER_DK);
  K.blob(M, c + 0.5, 48, zc + 0.5, 1.8, 2.4, 1.8, LAMP, seed, 0.05, true);
  return K.bundle([[M, 0.125, c, 0, zc]]);
}

/** A length of low white wall with a silver cap and a running leaf inlay. */
function wall(seed) {
  const M = new VoxelModel(34, 12, 6);
  M.box(0, 0, 0, 34, 8, 5, (x, y, z) => (y === 4 && (x % 4 === 1 || x % 4 === 2) && (z === 0 || z === 4) ? tone(LEAF, x, y, z, seed) : masonry(x, y, z, seed, x)));
  M.box(0, 8, 0, 34, 9, 5, (x, y, z) => J(x % 8 === 0 ? SILVER_DK : SILVER, x, y, z, seed, 0.03));
  for (let x = 0; x < 34; x += 8) M.box(x, 9, 1, x + 2, 11, 4, (xx, yy, zz) => J(SILVER, xx, yy, zz, seed, 0.03));
  return K.bundle([[M, 0.125, 17, 0, 2.5]]);
}

/** A lamp post: a slim silver stem curling over at the top to hold a glass lantern. */
function lantern(seed) {
  const M = new VoxelModel(14, 32, 14);
  M.box(5, 0, 5, 9, 2, 9, (x, y, z) => tone(STONE, x, y, z, seed));
  M.box(6, 2, 6, 8, 24, 8, (x, y, z) => J(y % 6 === 0 ? SILVER_DK : SILVER, x, y, z, seed, 0.03));
  M.box(7, 24, 6, 11, 26, 8, SILVER);
  M.box(10, 21, 6, 12, 24, 8, SILVER_DK);
  K.blob(M, 11, 19, 7, 1.8, 2.4, 1.8, LAMP, seed, 0.05, true);
  M.box(10, 16, 6, 12, 17, 8, SILVER_DK);
  return K.bundle([[M, 0.125, 7, 0, 7]]);
}

function bench(seed) {
  const M = new VoxelModel(24, 10, 10);
  for (const x of [3, 18]) M.box(x, 0, 2, x + 3, 4, 8, (xx, y, z) => tone(STONE_SHADE, xx, y, z, seed));
  M.box(1, 4, 2, 23, 6, 8, (x, y, z) => tone(STONE, x, y, z, seed));
  M.box(1, 6, 7, 23, 10, 9, (x, y, z) => (y === 9 ? J(SILVER, x, y, z, seed) : tone(STONE, x, y, z, seed)));
  for (const x of [1, 22]) M.box(x, 6, 2, x + 1, 8, 9, J(SILVER_DK, x, 0, 0, seed));
  return K.bundle([[M, 0.125, 12, 0, 5]]);
}

function planter(seed) {
  const M = new VoxelModel(14, 14, 14);
  K.cyl(M, 7, 7, 0, 5, 5.5, (x, y, z) => (y === 4 ? J(SILVER, x, y, z, seed) : tone(STONE, x, y, z, seed)));
  K.cyl(M, 7, 7, 4, 5, 4.4, 0x4a3a2a);
  for (let i = 0; i < 26; i++) {
    const a = hash3(i, 1, 2, seed) * TAU;
    const r = hash3(i, 3, 4, seed) * 4;
    const x = flo(7 + Math.cos(a) * r);
    const z = flo(7 + Math.sin(a) * r);
    const h = 5 + flo(hash3(i, 5, 6, seed) * 5);
    M.box(x, 5, z, x + 1, h, z + 1, tone(LEAF, x, i, z, seed));
    M.set(x, h, z, FLOWERS[i % FLOWERS.length]);
  }
  return K.bundle([[M, 0.125, 7, 0, 7]]);
}

/**
 * A memorial spire for the founders: a slender four-sided white shaft on a stepped base, banded in
 * silver, crowned with silver leaves cupping a glowing crystal. One crystal is moon blue, one gold.
 */
function spire(seed, gold) {
  const M = new VoxelModel(20, 76, 20);
  const c = 10;
  for (let s = 0; s < 3; s++) M.box(2 + s * 2, s * 2, 2 + s * 2, 18 - s * 2, s * 2 + 2, 18 - s * 2, (x, y, z) => (y === s * 2 + 1 && s === 2 ? J(SILVER, x, y, z, seed, 0.03) : tone(s === 0 ? STONE_SHADE : STONE, x, y, z, seed)));
  for (let y = 6; y < 56; y++) {
    const hw = 3.2 - (y - 6) * 0.03;
    const x0 = flo(c - hw);
    const x1 = Math.ceil(c + hw);
    M.box(x0, y, x0, x1, y + 1, x1, (x, yy, z) => {
      const band = yy % 12 === 0;
      const rune = (yy % 12 > 3 && yy % 12 < 9) && ((x === x0 || x === x1 - 1) ? z === c : (z === x0 || z === x1 - 1) && x === c);
      if (rune) return MOON;
      return band ? J(SILVER, x, yy, z, seed, 0.03) : tone(STONE, x, yy >> 1, z, seed, 0.03);
    });
  }
  // Runes glow: re-set them as glow voxels.
  for (let y = 6; y < 56; y++) if (y % 12 > 3 && y % 12 < 9) {
    const hw = 3.2 - (y - 6) * 0.03;
    const x0 = flo(c - hw);
    const x1 = Math.ceil(c + hw) - 1;
    for (const [x, z] of [[x0, c], [x1, c], [c, x0], [c, x1]]) M.set(x, y, z, gold ? GOLD : MOON, true);
  }
  // Silver leaves round the top, cupping the crystal.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    for (let k = 0; k < 5; k++) {
      const x = flo(c + Math.cos(a) * (1.5 + k * 0.8));
      const z = flo(c + Math.sin(a) * (1.5 + k * 0.8));
      M.set(x, 56 + flo(k * 0.9), z, k > 2 ? SILVER : SILVER_DK);
    }
  }
  K.blob(M, c, 63, c, 2.6, 4.4, 2.6, (x, y) => (y > 64 ? (gold ? 0xffe9a0 : MOON_HI) : gold ? GOLD : MOON), seed, 0.05, true);
  return K.bundle([[M, 0.125, c, 0, c]]);
}

export const ELVEN_LODS = {
  elvenHouse: [{ k: 2, thr: 0.3 }, { k: 2, thr: 0.3 }],
  elvenHall: { k: 2, thr: 0.3 },
  elvenTower: { k: 2, thr: 0.3 },
  elvenMoonwell: { k: 1.5, thr: 0.25 },
  elvenArch: { k: 1.5, thr: 0.25 },
  elvenWall: { k: 1.5, thr: 0.3 },
  elvenLantern: { k: 1.5, thr: 0.25 },
  elvenBench: { k: 1.5, thr: 0.3 },
  elvenPlanter: { k: 1.5, thr: 0.25 },
  elvenStatue: [{ k: 1.5, thr: 0.3 }, { k: 1.5, thr: 0.3 }],
};

export function buildElvenModels(kit) {
  K = kit;
  const L = kit.setLod;
  return {
    elvenHouse: L('elvenHouse', () => [house(151, false), house(152, true)]),
    elvenHall: L('elvenHall', () => [hall(153)]),
    elvenTower: L('elvenTower', () => [tower(154)]),
    elvenMoonwell: L('elvenMoonwell', () => [moonwell(155)]),
    elvenArch: L('elvenArch', () => [arch(156)]),
    elvenWall: L('elvenWall', () => [wall(157)]),
    elvenLantern: L('elvenLantern', () => [lantern(158)]),
    elvenBench: L('elvenBench', () => [bench(159)]),
    elvenPlanter: L('elvenPlanter', () => [planter(160)]),
    elvenStatue: L('elvenStatue', () => [spire(161, false), spire(162, true)]),
  };
}

void shade;
