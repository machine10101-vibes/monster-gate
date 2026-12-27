import * as THREE from 'three';
import { SKIN } from '../engine/skins.js';

/**
 * Grown things (crowns, boughs, trunks, roots) are laid out in voxels, as treeKit.js does it, and drawn from here as what
 * they are: one rounded skin drawn over the voxels instead of a stack of cubes. Each face keeps the colour of the voxel
 * under it, a hollow is darker than a swelling, and the painted grain of bark or leaves lies over all of it.
 */

const GLOW = 1 << 25;
const linear = new THREE.Color();
const LINS = new Map();
const lin = (hex) => {
  let v = LINS.get(hex);
  if (!v) LINS.set(hex, (v = linear.setHex(hex).toArray()));
  return v;
};

/**
 * One voxel model as geometry parts, `{ geo, kind }`. `stuff(color)` says what a face is made of; `ease` is how round it
 * is drawn (rounds of smoothing), `swell` how much of a voxel it is let out again after, `flat` how far each face keeps
 * its own light.
 */
export function grownParts([m, size, ox, oy, oz], { stuff = SKIN.ROUGH, ease = 2, swell = 0.16, flat = 0.35, sink = false } = {}) {
  const [sx, sy, sz] = [m.sx, m.sy, m.sz];
  const [nx, ny] = [sx + 1, sy + 1];
  const cell = (x, y, z) => x + 1 + nx * (y + 1 + ny * (z + 1));
  const at = new Int32Array(nx * ny * (sz + 1)).fill(-1);
  const pos = [];
  const full = [];
  const vert = (x, y, z) => {
    const c = cell(x, y, z);
    if (at[c] >= 0) return at[c];
    // The corner lies in the middle of the cell's cut edges.
    let [px, py, pz, n, solid] = [0, 0, 0, 0, 0];
    const has = [];
    for (let k = 0; k < 8; k++) {
      has.push(m.has(x + (k & 1), y + ((k >> 1) & 1), z + (k >> 2)));
      if (has[k]) solid++;
    }
    for (let k = 0; k < 8; k++) for (const bit of [1, 2, 4]) {
      if (k & bit || has[k] === has[k | bit]) continue;
      px += (k & 1) + (bit === 1 ? 0.5 : 0);
      py += ((k >> 1) & 1) + (bit === 2 ? 0.5 : 0);
      pz += (k >> 2) + (bit === 4 ? 0.5 : 0);
      n++;
    }
    at[c] = pos.length / 3;
    pos.push(x + 0.5 + px / n, y + 0.5 + py / n, z + 0.5 + pz / n);
    full.push(solid);
    return at[c];
  };
  const quads = [];
  const add = (v, a, b, c, d) => quads.push([v, a, b, c, d]);
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
    const v = m.get(x, y, z);
    if (!v) continue;
    if (!m.has(x + 1, y, z)) add(v, vert(x, y - 1, z - 1), vert(x, y, z - 1), vert(x, y, z), vert(x, y - 1, z));
    if (!m.has(x - 1, y, z)) add(v, vert(x - 1, y - 1, z - 1), vert(x - 1, y - 1, z), vert(x - 1, y, z), vert(x - 1, y, z - 1));
    if (!m.has(x, y + 1, z)) add(v, vert(x - 1, y, z - 1), vert(x - 1, y, z), vert(x, y, z), vert(x, y, z - 1));
    if (!m.has(x, y - 1, z) && !(sink && y === 0)) add(v, vert(x - 1, y - 1, z - 1), vert(x, y - 1, z - 1), vert(x, y - 1, z), vert(x - 1, y - 1, z));
    if (!m.has(x, y, z + 1)) add(v, vert(x - 1, y - 1, z), vert(x, y - 1, z), vert(x, y, z), vert(x - 1, y, z));
    if (!m.has(x, y, z - 1)) add(v, vert(x - 1, y - 1, z - 1), vert(x - 1, y, z - 1), vert(x, y, z - 1), vert(x, y - 1, z - 1));
  }
  const count = pos.length / 3;
  let P = Float64Array.from(pos);
  for (let r = 0; r < ease; r++) {
    const sum = new Float64Array(count * 3);
    const n = new Uint16Array(count);
    for (const q of quads) for (let e = 1; e < 5; e++) {
      const [i, j] = [q[e], q[e === 4 ? 1 : e + 1]];
      for (let k = 0; k < 3; k++) {
        sum[i * 3 + k] += P[j * 3 + k];
        sum[j * 3 + k] += P[i * 3 + k];
      }
      n[i]++;
      n[j]++;
    }
    P = P.map((v, i) => v * 0.45 + (sum[i] / Math.max(1, n[(i / 3) | 0])) * 0.55);
  }
  // The way each face and each corner looks.
  const N = new Float64Array(count * 3);
  const faces = quads.map(([, a, b, c, d]) => {
    const [ux, uy, uz] = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]);
    const [vx, vy, vz] = [0, 1, 2].map((k) => P[d * 3 + k] - P[b * 3 + k]);
    const f = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const l = Math.hypot(...f) || 1;
    for (let k = 0; k < 3; k++) {
      for (const i of [a, b, c, d]) N[i * 3 + k] += f[k];
      f[k] /= l;
    }
    return f;
  });
  for (let i = 0; i < count; i++) {
    const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1;
    for (let k = 0; k < 3; k++) P[i * 3 + k] += (N[i * 3 + k] /= l) * swell;
  }
  const make = (glow) => {
    const list = quads.map((q, i) => i).filter((i) => !!(quads[i][0] & GLOW) === glow);
    if (!list.length) return null;
    const n = list.length;
    const [p, no, co, sk] = [0, 0, 0, 0].map(() => new Float32Array(n * 12));
    const index = n * 4 > 65535 ? new Uint32Array(n * 6) : new Uint16Array(n * 6);
    list.forEach((id, f) => {
      const q = quads[id];
      const face = faces[id];
      const c = lin(q[0] & 0xffffff);
      const kind = typeof stuff === 'function' ? stuff(q[0] & 0xffffff) : stuff;
      const [ax, ay, az] = face.map(Math.abs);
      for (let e = 0; e < 4; e++) {
        const i = q[e + 1];
        const o = f * 12 + e * 3;
        const w = [(P[i * 3] - ox) * size, (P[i * 3 + 1] - oy) * size, (P[i * 3 + 2] - oz) * size];
        const d = [0, 1, 2].map((k) => N[i * 3 + k] * (1 - flat) + face[k] * flat);
        const l = Math.hypot(...d) || 1;
        const tone = glow ? 1 : 1.1 - 0.075 * (full[i] - 4) - (full[i] > 6 ? 0.06 : 0);
        for (let k = 0; k < 3; k++) {
          p[o + k] = w[k];
          no[o + k] = d[k] / l;
          co[o + k] = c[k] * tone;
        }
        // Grain runs up a stem and along what lies flat.
        sk[o] = ay > 0.8 ? w[0] : w[1];
        sk[o + 1] = ay > 0.8 || ax > az ? w[2] : w[0];
        sk[o + 2] = kind;
      }
      index.set([0, 1, 2, 0, 2, 3].map((k) => f * 4 + k), f * 6);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(no, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(co, 3));
    if (!glow) {
      geo.setAttribute('aSkin', new THREE.BufferAttribute(sk, 3));
      geo.setAttribute('aRim', new THREE.BufferAttribute(new Int16Array(n * 16).fill(32767), 4, true));
    }
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    return { geo, kind: glow ? 'glow' : 'solid' };
  };
  return [make(false), make(true)].filter(Boolean);
}

/** Leaf, snow or wood, told by the colour alone. */
export const growthOf = (c) => {
  const [r, g, b] = [c >> 16, (c >> 8) & 255, c & 255];
  if (Math.min(r, g, b) > 190) return SKIN.BARE;
  return g > r * 1.04 && g > b ? SKIN.LEAF : SKIN.ROUGH;
};

/** Grids of plants and wood as parts. */
export const grownAll = (entries, o = {}) => entries.flatMap((e) => grownParts(e, { stuff: growthOf, ease: 2, swell: 0.28, flat: 0.3, sink: true, ...o }));

/** A tree's grids as parts: those of a quarter unit or more are its crown, the finer ones its wood. `wood` lists the colours of boughs inside the crown. */
export const grown = (entries, wood = []) => entries.flatMap((e) => (e[1] >= 0.2
  ? grownParts(e, { stuff: (c) => (wood.includes(c) ? SKIN.ROUGH : SKIN.LEAF), ease: 2, swell: 0.22, flat: 0.4 })
  : grownAll([e], { stuff: (c) => (growthOf(c) === SKIN.LEAF ? SKIN.LEAF : SKIN.ROUGH), flat: 0.25 })));
