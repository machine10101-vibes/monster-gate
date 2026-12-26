import { clamp, hash2, shade, valueNoise } from '../engine/voxel.js';
import { Cutter, partsOf } from './cutKit.js';

/**
 * A drift the wind has laid: a low crescent with a long slope to windward and a short one to leeward, its horns
 * trailing off downwind. It is coloured as the ground it lies on, its crest a shade brighter and its lee in shadow, and
 * its hem runs out below the surface, so it reads as a swell of that ground and not as a disc set down on it.
 */
export function buildDrift(seed, tones, spark = null) {
  const S = new Cutter();
  const G = new Cutter();
  const long = 1.9 + hash2(seed, 1, 61) * 0.6;
  const wide = 0.85 + hash2(seed, 2, 61) * 0.36;
  const tall = 0.27 + hash2(seed, 3, 61) * 0.13;
  const bend = 0.5 + hash2(seed, 4, 61) * 0.5;
  const NX = 14;
  // Across the crest: windward hem, two steps up, the crest, the lee and its hem.
  const rows = [[-1, -0.06], [-0.62, 0.36], [-0.28, 0.8], [0, 1], [0.24, 0.46], [0.5, -0.06]];
  const at = (i, j) => {
    const u = (i / NX) * 2 - 1;
    const body = Math.max(0, 1 - u * u);
    const [v, h] = rows[j];
    const w = wide * (0.28 + body * 0.72) * (0.9 + valueNoise(i * 0.9, j * 1.3, seed + 6103) * 0.25);
    const crest = u * u * bend + (valueNoise(i * 0.55, seed * 7, 6101) - 0.5) * 0.36 - 0.2;
    const y = h < 0 ? h : tall * body ** 0.8 * h * (0.86 + valueNoise(i * 0.8, j, seed + 6107) * 0.28) - (body <= 0 ? 0.06 : 0);
    return [u * long, y, crest + v * w];
  };
  S.sheet(NX, 5, at, (i, j) => shade(tones[Math.floor(hash2(i, j, seed + 6109) * tones.length) % tones.length], [1, 1.01, 1.04, 0.93, 0.95][j]));
  // Ripples the last wind left on the long slope.
  for (let k = 0; k < 5; k++) {
    const i = 3 + k * 1.8;
    const a = at(Math.floor(i), 1);
    const b = at(Math.floor(i) + 1, 1);
    const c = at(Math.floor(i), 2);
    const l = clamp(0.3 + hash2(k, seed, 6111) * 0.5, 0, 0.8);
    const p = (q) => [a[0] + (b[0] - a[0]) * q + (c[0] - a[0]) * l, a[1] + (b[1] - a[1]) * q + (c[1] - a[1]) * l + 0.012, a[2] + (b[2] - a[2]) * q + (c[2] - a[2]) * l];
    const [m, n] = [p(0.05), p(0.95)];
    S.flat([m, [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2 + 0.008, (m[2] + n[2]) / 2 - 0.03], n, [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2, (m[2] + n[2]) / 2 + 0.02]], [0, 1, 0], shade(tones[0], 1.06));
  }
  if (spark) for (let k = 0; k < 2; k++) {
    const p = at(4 + Math.floor(hash2(k, seed, 6113) * 6), k ? 1 : 4);
    G.lump([p[0], p[1] + 0.015, p[2]], [0.045, 0.03, 0.04], spark, { n: 5, seed: seed + k, foot: 1 });
  }
  return partsOf(S, G);
}
