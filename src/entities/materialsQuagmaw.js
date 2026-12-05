import { VoxelModel, hash3, jitter } from '../engine/voxel.js';
import { meshFrom } from './humanoid.js';
import { QUAG } from '../data/quagmaw.js';
import { curvedClaw } from './materialsJungle.js';

/**
 * Catalog, bag and Exchange models for the parts taken from Quagmaw, the Mire Hydra, and her Boglings: moss-slick
 * scaled hide, yellowed gator fangs, bundles of grave reed, drowned lanterns still burning, bladders of glowing marsh
 * gas, cakes of bog clay and the glowing lures off a Bogling's antennae.
 */

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));
const SZ = 0.06;

/** A flap of mirehide: overlapping olive scales with a wet sheen, ragged at the edges, moss in the creases. */
function mirehide(mat) {
  const M = new VoxelModel(24, 26, 6);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 22; x++) {
      const ex = Math.abs(x + 0.5 - 11) / 10.5;
      const ey = Math.abs(y + 0.5 - 12) / 11.5;
      if (ex ** 2.5 + ey ** 2.5 > 1 - hash3(x >> 1, y >> 1, 0, 2700) * 0.15) continue;
      const cx = Math.floor(x / 3);
      const fy = (y + (cx & 1 ? 1.5 : 0)) / 3;
      const edge = fy - Math.floor(fy) < 0.3;
      const h = hash3(cx, Math.floor(fy), 0, 2701);
      const top = edge ? 1 : 2;
      for (let z = 0; z <= top; z++) {
        let c = z < top ? QUAG.hideLo : h > 0.88 ? QUAG.slick : h > 0.55 ? QUAG.hideMid : h > 0.2 ? QUAG.hide : QUAG.hideHi;
        if (z === top && edge && hash3(x, y, z, 2702) > 0.7) c = QUAG.moss;
        M.set(x + 1, y + 1, z, J(c, x, y, z, 2703, 0.04));
      }
    }
  return meshFrom(M, 12, 13, 2, mat, SZ);
}

/** A bundle of grave reeds tied with weed, some with a cattail head. */
function graveReed(mat) {
  const M = new VoxelModel(14, 34, 14);
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2;
    const r = 1.2 + (k % 3) * 0.8;
    const lean = (hash3(k, 1, 1, 2710) - 0.5) * 0.12;
    const h = 24 + Math.round(hash3(k, 2, 1, 2711) * 8);
    for (let y = 0; y < h; y++) {
      const x = 7 + Math.cos(a) * r * (1 + y * 0.012) + y * lean;
      const z = 7 + Math.sin(a) * r * (1 + y * 0.012);
      M.set(x, y, z, J(y > h - 3 ? QUAG.reedHi : y < 3 ? QUAG.reedLo : QUAG.reed, k, y, 0, 2712, 0.05));
      if (k % 4 === 0 && y > h - 7 && y < h - 2) for (const [dx, dz] of [[1, 0], [0, 1], [1, 1]]) M.set(x + dx, y, z + dz, y === h - 7 ? QUAG.cattailHi : QUAG.cattail);
    }
  }
  for (let a = 0; a < 20; a++) {
    const ang = (a / 20) * Math.PI * 2;
    for (const y of [10, 11]) M.set(7 + Math.cos(ang) * 3.4, y, 7 + Math.sin(ang) * 3.4, a % 3 ? QUAG.weed : QUAG.mossHi);
  }
  return meshFrom(M, 7, 15, 7, mat, SZ);
}

/** A drowned lantern: a rusted iron cage, its glass green with age, a candle of wisp-light still burning in it. */
function drownedLantern(mat) {
  const M = new VoxelModel(16, 28, 16);
  for (let y = 0; y < 22; y++)
    for (let x = 0; x < 16; x++)
      for (let z = 0; z < 16; z++) {
        const r = Math.max(Math.abs(x + 0.5 - 8), Math.abs(z + 0.5 - 8));
        const cap = y < 2 || y > 19;
        if (cap) {
          if (r < 7.5 - (y > 19 ? (y - 19) * 2 : 0)) M.set(x, y, z, J(hash3(x, y, z, 2720) > 0.6 ? QUAG.rust : QUAG.iron, x, y, z, 2721));
          continue;
        }
        const corner = r > 6.5 && Math.abs(Math.abs(x + 0.5 - 8) - Math.abs(z + 0.5 - 8)) < 1;
        if (corner) M.set(x, y, z, J(QUAG.rustHi, x, y, z, 2722, 0.05));
        else if (r > 6.5 && r < 7.5 && y % 5 === 0) M.set(x, y, z, QUAG.iron);
        else if (r < 4) {
          const flame = Math.hypot(x + 0.5 - 8, (y - 8) * 0.55, z + 0.5 - 8);
          if (flame < 3.6 - Math.max(0, y - 9) * 0.3) M.set(x, y, z, flame < 1.8 ? QUAG.wispHi : QUAG.wisp, true);
          else if (y < 6) M.set(x, y, z, QUAG.lantern, true);
        }
      }
  for (let y = 22; y < 28; y++) M.set(8, y, 8, y % 2 ? QUAG.iron : QUAG.ironHi);
  for (let x = 5; x < 11; x++) M.set(x, 27, 8, QUAG.ironHi);
  // Weed and a barnacle or two on it.
  for (let y = 4; y < 14; y++) M.set(1, y, 6 + (y % 2), QUAG.weed);
  M.set(14, 5, 3, QUAG.barnacleHi);
  M.set(14, 6, 4, QUAG.barnacle);
  return meshFrom(M, 8, 13, 8, mat, SZ);
}

/** A gas bladder from her gill: a translucent sac of pale hide swollen with glowing marsh gas, veined in green. */
function wispBladder(mat) {
  const M = new VoxelModel(20, 22, 20);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 20; x++)
      for (let z = 0; z < 20; z++) {
        const dx = (x + 0.5 - 10) / 8;
        const dz = (z + 0.5 - 10) / 7;
        const dy = (y + 0.5 - 9) / 9;
        const d = Math.hypot(dx, dy, dz);
        if (d > 1) continue;
        const skin = d > 0.82;
        const vein = skin && Math.abs(Math.sin(Math.atan2(dz, dx) * 4 + dy * 3)) < 0.15;
        M.set(x, y, z, skin ? (vein ? QUAG.wispLo : J(QUAG.bellyHi, x, y, z, 2730, 0.05)) : d < 0.45 ? QUAG.wispHi : QUAG.wisp, !skin || vein);
      }
  for (let y = 19; y < 22; y++) for (const x of [9, 10]) M.set(x, y, 10, QUAG.hideLo);
  return meshFrom(M, 10, 10, 10, mat, SZ);
}

/** A cake of bog clay: black peat and grey-green clay pressed in layers, a reed stem and a snail shell caught in it. */
function bogClay(mat) {
  const M = new VoxelModel(20, 12, 18);
  for (let y = 0; y < 9; y++)
    for (let x = 0; x < 20; x++)
      for (let z = 0; z < 18; z++) {
        const d = Math.hypot((x + 0.5 - 10) / 9.5, (z + 0.5 - 9) / 8.5);
        if (d > 1 - y * 0.04 + hash3(x >> 1, y, z >> 1, 2740) * 0.08) continue;
        const band = (y + Math.round(Math.sin(x * 0.5) * 0.8)) % 3;
        M.set(x, y, z, J(band === 0 ? QUAG.peatLo : band === 1 ? QUAG.muckHi : QUAG.peatMid, x, y, z, 2741, 0.05));
      }
  for (let x = 3; x < 17; x++) M.set(x, 9, 6 + Math.round(x * 0.2), QUAG.reedLo);
  M.set(13, 9, 12, QUAG.barnacleHi);
  M.set(14, 9, 12, QUAG.barnacle);
  return meshFrom(M, 10, 4, 9, mat, SZ);
}

/** A Bogling's lure: a glowing bulb of lantern-light on a curled stalk of hide. */
function boglingLure(mat) {
  const M = new VoxelModel(16, 28, 12);
  for (let k = 0; k < 18; k++) {
    const t = k / 17;
    const x = 4 + Math.sin(t * 2.6) * 5;
    const y = k;
    for (const dx of [0, 1]) M.set(x + dx, y, 6, J(t > 0.7 ? QUAG.peatHi : QUAG.hideMid, k, dx, 0, 2750, 0.05));
  }
  for (let y = 0; y < 10; y++)
    for (let x = 0; x < 10; x++)
      for (let z = 0; z < 10; z++) {
        const d = Math.hypot(x + 0.5 - 5, y + 0.5 - 5, z + 0.5 - 5);
        if (d > 4.6) continue;
        M.set(x + 4, y + 17, z + 1, d < 2.2 ? QUAG.lanternHi : d < 3.6 ? QUAG.lantern : QUAG.wisp, true);
      }
  return meshFrom(M, 8, 14, 6, mat, SZ);
}

export const QUAG_MATERIALS = {
  quaghide: mirehide,
  quagfang: (mat) => curvedClaw(mat, { base: QUAG.toothLo, tip: QUAG.toothHi, claw: QUAG.tooth, clawLo: QUAG.toothLo }, 1.3, 1.1, 2760),
  quagreed: graveReed,
  quaglantern: drownedLantern,
  quagwisp: wispBladder,
  boglingclay: bogClay,
  boglinglure: boglingLure,
};
