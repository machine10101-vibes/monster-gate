import * as THREE from 'three';
import { LAYER } from '../engine/groundSheet.js';
import { hash2, valueNoise } from '../engine/voxel.js';
import { Cutter, partsOf } from './cutKit.js';

/**
 * A swell of loose ground as one smooth skin over a grid of (nx + 1) by (nz + 1) points: `at(i, j)` gives a point,
 * `tone(i, j)` its colour (linear light). Its light runs on smoothly but for a true edge along the row `crest`, and at the
 * hem its faces turn to the sky, as the ground's do, so there is no line where the one ends and the other begins. `wears` is
 * the ground sheet it is heaped from (wearGround.js).
 */
export function swell(nx, nz, at, tone, crest, wears) {
  const [p, n, c, idx] = [[], [], [], []];
  const P = Array.from({ length: nz + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => at(i, j)));
  const half = (from, to) => {
    const N = new Map();
    const add = (i, j, v) => {
      const m = N.get(i + j * 100) || [0, 0, 0];
      N.set(i + j * 100, m.map((q, k) => q + v[k]));
    };
    for (let j = from; j < to; j++) for (let i = 0; i < nx; i++) {
      const [a, b, d, e] = [P[j][i], P[j][i + 1], P[j + 1][i], P[j + 1][i + 1]];
      const [u, w] = [e.map((q, k) => q - a[k]), d.map((q, k) => q - b[k])];
      const f = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
      for (const [x, y] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) add(x, y, f);
    }
    const base = p.length / 3;
    for (let j = from; j <= to; j++) for (let i = 0; i <= nx; i++) {
      p.push(...P[j][i]);
      c.push(...tone(i, j));
      const m = N.get(i + j * 100);
      const l = Math.hypot(...m) || 1;
      const flat = j === 0 || j === nz || i === 0 || i === nx ? 0.8 : 0;
      const v = [(m[0] / l) * (1 - flat), (m[1] / l) * (1 - flat) + flat, (m[2] / l) * (1 - flat)];
      const o = Math.hypot(...v);
      n.push(v[0] / o, v[1] / o, v[2] / o);
    }
    for (let j = from; j < to; j++) for (let i = 0; i < nx; i++) {
      const a = base + (j - from) * (nx + 1) + i;
      const [b, d, e] = [a + 1, a + nx + 1, a + nx + 2];
      // Split along the shorter diagonal, so a crest stays a crest.
      if (Math.abs(p[a * 3 + 1] - p[e * 3 + 1]) <= Math.abs(p[b * 3 + 1] - p[d * 3 + 1])) idx.push(a, d, e, a, e, b);
      else idx.push(a, d, b, b, d, e);
    }
  };
  half(0, crest);
  half(crest, nz);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  g.userData.wears = wears;
  return { geo: g, kind: 'solid' };
}

/** Colours a swell from its hem over its crest to its lee: `rows` gives for each row how far it goes from the first tone to one of the others. */
export function swellTone([hem, crest, lee], rows, nx, seed) {
  const [H, T, L] = [hem, crest, lee].map((q) => new THREE.Color(q));
  return (i, j) => {
    const [to, k] = rows[j];
    const ends = Math.min(1, Math.min(i, nx - i) / 3);
    const o = H.clone().lerp(to === 'lee' ? L : T, k * ends);
    // What the wind has left unevenly, along the slope.
    const f = 1 + (valueNoise(i * 0.8, j * 1.7, seed + 6121) - 0.5) * 0.07 * ends;
    return [o.r * f, o.g * f, o.b * f];
  };
}

/** Snow and ash: the mean colour of the ground's own sheet (`SHEET_MEAN`), a little brighter on a crest and darker in its lee. */
export const SNOW_SHEET = LAYER.SNOW;
export const ASH_SHEET = LAYER.ASH;
export const SNOW_TONES = [0xdee7f2, 0xe9f2fc, 0xced9ea];
export const ASH_TONES = [0x57575e, 0x63636b, 0x47474e];

/**
 * A drift the wind has laid: a low crescent with a long slope to windward and a short one to leeward, its horns
 * trailing off downwind. `tones` are those of the ground it lies on, of its crest and of its lee, and its hem runs out below
 * the surface, so it reads as a swell of that ground and not as a disc set down on it.
 */
export function buildDrift(seed, tones, wears, spark = null) {
  const long = 1.9 + hash2(seed, 1, 61) * 0.6;
  const wide = 0.85 + hash2(seed, 2, 61) * 0.36;
  const tall = 0.27 + hash2(seed, 3, 61) * 0.13;
  const bend = 0.5 + hash2(seed, 4, 61) * 0.5;
  const NX = 16;
  // Across the crest: windward hem, three steps up, the crest, two down the lee and its hem.
  const rows = [[-1.1, -0.05], [-0.84, 0.08], [-0.5, 0.42], [-0.2, 0.84], [0, 1], [0.2, 0.52], [0.38, 0.12], [0.56, -0.05]];
  const at = (i, j) => {
    const u = (i / NX) * 2 - 1;
    const body = Math.max(0, 1 - u * u);
    const [v, h] = rows[j];
    const w = wide * (0.28 + body * 0.72) * (0.9 + valueNoise(i * 0.8, j * 0.8, seed + 6103) * 0.25);
    const crest = u * u * bend + (valueNoise(i * 0.48, seed * 7, 6101) - 0.5) * 0.36 - 0.2;
    const y = h < 0 ? h : tall * body ** 0.8 * h * (0.86 + valueNoise(i * 0.7, j * 0.6, seed + 6107) * 0.28) - (body <= 0 ? 0.06 : 0);
    return [u * long, y, crest + v * w];
  };
  const parts = [swell(NX, 7, at, swellTone(tones, [['crest', 0], ['crest', 0.12], ['crest', 0.45], ['crest', 0.85], ['crest', 1], ['lee', 0.9], ['lee', 0.55], ['lee', 0]], NX, seed), 4, wears)];
  if (!spark) return parts;
  const G = new Cutter();
  for (let k = 0; k < 2; k++) {
    const p = at(4 + Math.floor(hash2(k, seed, 6113) * 6), k ? 2 : 5);
    G.lump([p[0], p[1] + 0.015, p[2]], [0.045, 0.03, 0.04], spark, { n: 5, seed: seed + k, foot: 1 });
  }
  return [...parts, ...partsOf(new Cutter(), G)];
}
