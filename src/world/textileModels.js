/**
 * What a weaver carries (src/data/weaving.js): a rolled fleece tied with twine, a skein of wool on its twist, a bolt of
 * cloth with its end hanging loose, and a rolled fur showing its lining. Each in the breed's or beast's own colours.
 * [model, size, ox, oy, oz], like every carried good (gatherModels.js goodsVoxels).
 */
import { VoxelModel, hash3, jitter, mix, shade } from '../engine/voxel.js';
import { FUR_LIST, SHEEP_LIST, clothId, fleeceId, furId, woolId } from '../data/weaving.js';

const J = (c, x, y, z, s = 0, a = 0.05) => jitter(c, a, hash3(x, y, z, s));

function fleece(s) {
  const L = s.look;
  const M = new VoxelModel(22, 16, 18);
  for (let z = 0; z < 18; z++) for (let y = 0; y < 16; y++) for (let x = 0; x < 22; x++) {
    const dx = (x + 0.5 - 11) / 9.6;
    const dy = (y + 0.5 - 7) / 6.6;
    const dz = (z + 0.5 - 9) / 7.6;
    const curl = Math.cos(x * 1.5 + (y >> 1)) * Math.cos(z * 1.6 + y * 0.8) * 0.13;
    // Two ties of twine pinch the bundle.
    const tie = Math.min(Math.abs(x - 6.5), Math.abs(x - 14.5));
    const d = Math.sqrt(dx * dx * dx * dx + dy * dy + dz * dz) + (tie < 1 ? 0.12 : 0);
    if (d > 0.95 + curl) continue;
    M.set(x, y, z, tie < 1 && d > 0.7 ? J(0x8a6a3e, x, y, z, 5) : J(curl < -0.04 ? L.woolLo : mix(L.woolLo, L.wool, 0.6 + 0.4 * Math.max(0, dy)), x, y, z, 3));
  }
  if (s.glow) for (let i = 0; i < 9; i++) {
    const x = 2 + Math.floor(hash3(i, 1, 0, 8) * 18);
    const z = 3 + Math.floor(hash3(i, 2, 0, 8) * 12);
    for (let y = 15; y > 5; y--) if (M.has(x, y, z)) { M.set(x, y, z, L.horn, true); break; }
  }
  return [M, 0.052, 11, 0, 9];
}

/** A skein: strands lying side by side, twisted once about the middle, with a paper band. */
function skein(s) {
  const L = s.look;
  const M = new VoxelModel(24, 12, 12);
  for (let x = 1; x < 23; x++) {
    const u = (x - 11.5) / 11;
    const r = 3.1 + 1.7 * Math.abs(u) - (Math.abs(u) > 0.86 ? 2 : 0);
    for (let y = 0; y < 12; y++) for (let z = 0; z < 12; z++) {
      const d = Math.hypot(y + 0.5 - 6, z + 0.5 - 6);
      if (d > r) continue;
      // The eye at each end where the strands loop round.
      if (Math.abs(u) > 0.72 && d < 1.2) continue;
      const strand = Math.floor((Math.atan2(y - 5.5, z - 5.5) / (Math.PI * 2)) * 12 + x * 0.45);
      const band = Math.abs(x - 11.5) < 2;
      M.set(x, y, z, band ? J(x === 10 || x === 13 ? L.trim : 0xf3ead2, x, y, z, 4, 0.02) : J(((strand % 3) + 3) % 3 === 0 ? L.woolLo : ((strand % 3) + 3) % 3 === 1 ? L.wool : shade(L.wool, 1.06), x, y, z, 6, 0.03));
    }
  }
  if (s.glow) for (const x of [4, 8, 15, 19]) for (let y = 11; y > 4; y--) if (M.has(x, y, 6)) { M.set(x, y, 6, L.horn, true); break; }
  return [M, 0.05, 12, 0, 6];
}

/** A bolt of cloth: rolled round a board, the weave's stripe along it, the loose end folded down in front. */
function bolt(s) {
  const L = s.look;
  const M = new VoxelModel(26, 16, 16);
  const weave = (a, b) => {
    if (s.id === 'highland') return a % 5 === 0 || b % 5 === 0 ? L.trim : L.cloth;
    if (s.id === 'stormfleece') return (b + Math.abs((a % 8) - 4)) % 6 === 0 ? L.wool : L.cloth;
    if (s.id === 'starfleece') return hash3(a, b, 1, 9) > 0.9 ? L.trim : L.cloth;
    if (s.id === 'frostfleece') return b % 5 === 2 ? (a % 3 ? L.trim : 0xffffff) : L.cloth;
    if (s.id === 'moonfleece') return a % 6 === 2 && b % 5 > 1 ? L.trim : L.cloth;
    return (a + b) & 1 ? L.cloth : L.clothLo;
  };
  for (let x = 2; x < 24; x++) for (let y = 0; y < 13; y++) for (let z = 0; z < 13; z++) {
    const d = Math.hypot(y + 0.5 - 6.5, z + 0.5 - 6);
    if (d > 6.1) continue;
    const end = x === 2 || x === 23;
    if (end) {
      // The coil seen from the end, round the wooden core.
      M.set(x, y, z, d < 1.5 ? J(0x8a5a32, x, y, z, 2) : J(Math.floor(d + Math.atan2(y - 6, z - 5.5) / 6.283) % 2 ? L.cloth : L.clothLo, x, y, z, 2, 0.02));
    } else M.set(x, y, z, J(x < 5 || x > 20 ? L.trim : weave(x, Math.floor(Math.atan2(y - 6, z - 5.5) * 6 + 20)), x, y, z, 2, 0.03));
  }
  for (let x = 3; x < 23; x++) {
    for (let y = 0; y < 7; y++) M.set(x, y, 12, J(y === 0 || x < 5 || x > 20 ? L.trim : weave(x, y), x, y, 12, 2, 0.03));
    for (let z = 12; z < 16; z++) M.set(x, 0, z, J(z === 15 || x < 5 || x > 20 ? L.trim : weave(x, z), x, 0, z, 2, 0.03));
  }
  if (s.glow) for (const x of [7, 12, 17]) M.set(x, 3, 12, L.horn, true);
  return [M, 0.048, 13, 0, 7];
}

/** A cured fur, rolled with the hair out, its lining showing at the lip. */
function fur(f) {
  const L = f.look;
  const M = new VoxelModel(26, 16, 18);
  for (let x = 1; x < 25; x++) for (let y = 0; y < 15; y++) for (let z = 0; z < 15; z++) {
    const d = Math.hypot(y + 0.5 - 7, z + 0.5 - 7);
    const shag = (hash3(x, y, z, 7) - 0.5) * 1.3;
    if (d > 6.3 + shag) continue;
    if ((x === 1 || x === 24) && d < 5) { M.set(x, y, z, J(Math.floor(d) % 2 ? L.lining : L.main, x, y, z, 3)); continue; }
    const a = Math.floor(Math.atan2(y - 7, z - 7) * 5 + 20);
    const n = hash3(x >> 1, a, 0, 8);
    const stripe = f.id === 'tiger' && (x + Math.round(Math.sin(a * 0.8) * 2)) % 6 < 2;
    M.set(x, y, z, J(stripe ? L.lo : n > 0.8 ? L.tip : n > 0.28 ? L.main : mix(L.main, L.lo, 0.5), x, y, z, 4, 0.06));
  }
  for (let x = 2; x < 24; x++) for (let z = 11; z < 18; z++) {
    M.set(x, 0, z, J(L.lining, x, 0, z, 5));
    if (z > 15 || x < 4 || x > 21) M.set(x, 1, z, J(L.tip, x, 1, z, 6));
  }
  // Tied round the middle with a leather thong.
  for (let y = 0; y < 15; y++) for (let z = 0; z < 15; z++) {
    const d = Math.hypot(y + 0.5 - 7, z + 0.5 - 7);
    if (d < 7.1 && d > 5.4) for (const x of [12, 13]) M.set(x, y, z, J(0x5a3a22, x, y, z, 9));
  }
  return [M, 0.047, 13, 0, 8];
}

export const TEXTILE_MODELS = {
  ...Object.fromEntries(SHEEP_LIST.flatMap((s) => [
    [fleeceId(s.id), () => fleece(s)],
    [woolId(s.id), () => skein(s)],
    [clothId(s.id), () => bolt(s)],
  ])),
  ...Object.fromEntries(FUR_LIST.map((f) => [furId(f.id), () => fur(f)])),
};
