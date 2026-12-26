import * as THREE from 'three';
import { hash2 } from '../../engine/voxel.js';

export * from './pigment.js';

/** A picture `w` by `h` as a texture, its first row at the top. What is clear in it keeps its colour, so edges stay clean. */
export function pixels(data, w, h) {
  const row = new Uint8Array(w * 4);
  for (let j = 0; j < h >> 1; j++) {
    const [a, b] = [j * w * 4, (h - 1 - j) * w * 4];
    row.set(data.subarray(a, a + w * 4));
    data.copyWithin(a, b, b + w * 4);
    data.set(row, b);
  }
  const t = new THREE.DataTexture(data, w, h);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/**
 * A flat thing `w` by `h` metres, painted `per` pixels to the metre. `at(u, v, i, j)` is asked with u from the middle and
 * v from the foot, and answers { c, h: how far it stands out, e: its own light } or null for nothing there. Lit from
 * above and a little to the left, the relief worked into the colour. Returns the maps for its material.
 */
export function sheet(w, h, at, per = 40) {
  const [n, m] = [Math.round(w * per), Math.round(h * per)];
  const col = new Float32Array(n * m * 3);
  const high = new Float32Array(n * m);
  const face = new Uint8ClampedArray(n * m * 4);
  const bare = [];
  let glow = null;
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const out = at((i + 0.5) / per - w / 2, h - (j + 0.5) / per, i, j);
    const o = j * n + i;
    if (!out) { bare.push(o); continue; }
    col.set(out.c, o * 3);
    high[o] = out.h || 0;
    face[o * 4 + 3] = 255;
    if (out.e) (glow ||= new Uint8ClampedArray(n * m * 4)).set(out.e, o * 4);
  }
  // Colour runs on a little past the edge of the thing, so that nothing dark shows along it.
  const held = new Uint8Array(n * m).fill(1);
  for (const o of bare) held[o] = 0;
  for (let pass = 0, edge = bare; pass < 3 && edge.length; pass++) {
    const near = (o) => [o - 1, o + 1, o - n, o + n].find((q) => held[q]);
    const run = edge.filter((o) => near(o) !== undefined);
    for (const o of run) col.copyWithin(o * 3, near(o) * 3, near(o) * 3 + 3);
    for (const o of run) held[o] = 1;
    edge = edge.filter((o) => !held[o]);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const o = j * n + i;
    const [a, b] = [j ? o - n : o, j < m - 1 ? o + n : o];
    const [c, d] = [i ? o - 1 : o, i < n - 1 ? o + 1 : o];
    const k = Math.min(1.5, Math.max(0.5, 1 + ((high[b] - high[a]) * 0.62 + (high[d] - high[c]) * 0.3) * per)) * (0.975 + hash2(i, j, 5) * 0.05);
    for (let q = 0; q < 3; q++) face[o * 4 + q] = col[o * 3 + q] * k;
  }
  if (glow) for (let k = 3; k < glow.length; k += 4) glow[k] = 255;
  return { map: pixels(face, n, m), ...(glow && { emissiveMap: pixels(glow, n, m), emissive: new THREE.Color(0xffffff) }) };
}
