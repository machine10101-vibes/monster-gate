import * as THREE from 'three';
import { keepPainted } from '../../engine/graphicsLoss.js';
import { hash2 } from '../../engine/voxel.js';

/** What the painters of the coliseums' floors, walls and cloth share. Colours are [r, g, b] from 0 to 255. */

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

export function pixels(data, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const image = new ImageData(data, w, h);
  c.getContext('2d').putImageData(image, 0, 0);
  // The pixels are kept, to put back when the browser wipes the canvas (engine/graphicsLoss.js).
  const t = keepPainted(new THREE.CanvasTexture(c), image);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

/**
 * A flat thing `w` by `h` metres, painted `per` pixels to the metre. `at(u, v, i, j)` is asked with u from the middle and
 * v from the foot, and answers { c, h: how far it stands out, e: its own light } or null for nothing there. Lit from
 * above and a little to the left, the relief worked into the colour. Returns the maps for its material.
 */
export function sheet(w, h, at, per = 16) {
  const [n, m] = [Math.round(w * per), Math.round(h * per)];
  const col = new Float32Array(n * m * 3);
  const high = new Float32Array(n * m);
  const face = new Uint8ClampedArray(n * m * 4);
  let glow = null;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const out = at((i + 0.5) / per - w / 2, h - (j + 0.5) / per, i, j);
    if (!out) continue;
    const o = j * n + i;
    col.set(out.c, o * 3);
    high[o] = out.h || 0;
    face[o * 4 + 3] = 255;
    if (out.e) (glow ||= new Uint8ClampedArray(n * m * 4)).set(out.e, o * 4);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const o = j * n + i;
    const [a, b] = [j ? o - n : o, j < m - 1 ? o + n : o];
    const [c, d] = [i ? o - 1 : o, i < n - 1 ? o + 1 : o];
    const k = Math.min(1.5, Math.max(0.5, 1 + ((high[b] - high[a]) * 0.62 + (high[d] - high[c]) * 0.3) * per)) * (0.97 + hash2(i, j, 5) * 0.06);
    for (let q = 0; q < 3; q++) face[o * 4 + q] = col[o * 3 + q] * k;
  }
  if (glow) for (let k = 3; k < glow.length; k += 4) glow[k] = 255;
  return { map: pixels(face, n, m), ...(glow && { emissiveMap: pixels(glow, n, m), emissive: new THREE.Color(0xffffff) }) };
}
