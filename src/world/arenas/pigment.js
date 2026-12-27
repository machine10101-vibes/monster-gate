import { hash2 } from '../../engine/dice.js';

/**
 * What the painters of the coliseums' floors, walls and cloth share. Colours are [r, g, b] from 0 to 255.
 * Free of three, so that a floor can be painted in a worker (floorWorker.js).
 */

export const TAU = Math.PI * 2;
export const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
export const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const blend = (a, b, t) => { const k = clamp(t); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
export const dim = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
/** An edge worn round: 0 at the joint, `high` once `wide` in from it. */
export const worn = (edge, wide, high) => high * Math.min(1, Math.max(0, edge) / wide);
/** A stone's own lean, so no two of them take the light alike. */
export const lean = (x, z, id, k = 0.05) => (x * (hash2(id * 9973, 1, 7) - 0.5) + z * (hash2(id * 9973, 2, 7) - 0.5)) * k;

/** Scattered plates `size` metres across: metres to the nearest joint, a number of the plate's own, and its middle. */
export function plates(x, z, size, seed) {
  const px = x / size;
  const pz = z / size;
  const ix = Math.floor(px);
  const iz = Math.floor(pz);
  let [a, b, id, mx, mz] = [99, 99, 0, 0, 0];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ix + i + 0.15 + 0.7 * hash2(ix + i, iz + j, seed);
    const cz = iz + j + 0.15 + 0.7 * hash2(ix + i, iz + j, seed + 1);
    const d = (px - cx) ** 2 + (pz - cz) ** 2;
    if (d < a) { b = a; a = d; id = hash2(ix + i, iz + j, seed + 2); mx = cx; mz = cz; } else if (d < b) b = d;
  }
  return [(Math.sqrt(b) - Math.sqrt(a)) * size, id, x - mx * size, z - mz * size];
}

/** Stones laid in courses `w` by `h` metres: metres to the joint, the stone's number, and where on it this is. */
export function courses(u, v, w, h, seed) {
  const row = Math.floor(v / h);
  const a = u / w + 60 + (row % 2) * 0.5 + hash2(row, 3, seed) * 0.2;
  const i = Math.floor(a);
  const [f, g] = [(a - i) * w, v - row * h];
  return [Math.min(f, w - f, g, h - g), hash2(i, row, seed), f - w / 2, g - h / 2];
}
