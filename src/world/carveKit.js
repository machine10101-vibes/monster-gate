import { cross, dot, go, hash3, len3, lerp3, sub, unit } from './formKit.js';

/**
 * Rock carved out of a field, for what no turned or swept shape can be: ledges that break off, arches, overhangs, holes.
 */

/**
 * Carves the solid where `field(x, y, z)` is below 0 (about metres from its face) out of `box` [x0, y0, z0, x1, y1, z1] and
 * adds it to K. `step` is how wide a facet is; `levels` lists the heights it is cut at, so two that lie close together
 * (just under and just over a bed) give a crisp ledge there. `color(p, n)` is the tone of a facet that faces `n`, `[number]`
 * for one that glows in G. `corner(p, n)` is told each corner of every facet, in the order they are added to K.
 */
export function carve(K, field, [x0, y0, z0, x1, y1, z1], { step = 0.45, levels = null, color, smooth = 0.5, stuff = K.stuff, G = null, corner = null, seed = 1 } = {}) {
  K.next();
  // The lines of the grid, a little uneven, so that the facets are.
  const lines = (a, b, salt) => {
    const n = Math.max(2, Math.ceil((b - a) / step));
    return Array.from({ length: n + 1 }, (_, k) => a + ((k + (k && k < n ? (hash3(k, salt, seed, 951) - 0.5) * 0.4 : 0)) / n) * (b - a));
  };
  const X = lines(x0, x1, 1);
  const Z = lines(z0, z1, 3);
  const Y = levels ? levels.filter((y) => y > y0 + 1e-4 && y < y1 - 1e-4) : lines(y0, y1, 2);
  if (levels) {
    Y.unshift(y0);
    Y.push(y1);
  }
  const [nx, ny, nz] = [X.length, Y.length, Z.length];
  const F = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => (j * nz + k) * nx + i;
  for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const v = field(X[i], Y[j], Z[k]);
    F[id(i, j, k)] = v || 1e-6;
  }
  // One corner to every cell the face passes through, in the middle of where it crosses the cell's edges.
  const at = new Map();
  const cell = (i, j, k) => {
    const key = id(i, j, k);
    if (at.has(key)) return at.get(key);
    const p = [0, 0, 0];
    let n = 0;
    const cut = (a, b, c, d, e, f) => {
      const u = F[id(a, b, c)];
      const v = F[id(d, e, f)];
      if (u < 0 === v < 0) return;
      const t = u / (u - v);
      p[0] += X[a] + (X[d] - X[a]) * t;
      p[1] += Y[b] + (Y[e] - Y[b]) * t;
      p[2] += Z[c] + (Z[f] - Z[c]) * t;
      n++;
    };
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      cut(i, j + a, k + b, i + 1, j + a, k + b);
      cut(i + a, j, k + b, i + a, j + 1, k + b);
      cut(i + a, j + b, k, i + a, j + b, k + 1);
    }
    const v = { p: p.map((c) => c / Math.max(1, n)), n: [0, 0, 0] };
    at.set(key, v);
    return v;
  };
  const quads = [];
  const quad = (a, b, c, d, out) => {
    const q = [a, b, c, d];
    const n = cross(sub(c.p, a.p), sub(d.p, b.p));
    if (len3(n) < 1e-7) return;
    const s = dot(n, out) < 0 ? -1 : 1;
    if (s < 0) q.reverse();
    const m = go([0, 0, 0], n, s);
    for (const v of q) v.n = go(v.n, m, 1);
    quads.push([q, unit(m)]);
  };
  for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const v = F[id(i, j, k)] < 0;
    if (i + 1 < nx && j && k && j < ny - 1 && k < nz - 1 && v !== F[id(i + 1, j, k)] < 0) quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), [v ? 1 : -1, 0, 0]);
    if (j + 1 < ny && i && k && i < nx - 1 && k < nz - 1 && v !== F[id(i, j + 1, k)] < 0) quad(cell(i - 1, j, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i - 1, j, k), [0, v ? 1 : -1, 0]);
    if (k + 1 < nz && i && j && i < nx - 1 && j < ny - 1 && v !== F[id(i, j, k + 1)] < 0) quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), [0, 0, v ? 1 : -1]);
  }
  for (const [q, n] of quads) {
    const mid = q.reduce((s, v) => go(s, v.p, 0.25), [0, 0, 0]);
    const c = color(mid, n);
    if (c == null) continue;
    const lit = Array.isArray(c);
    // The skin lies on the facet from the side it faces most.
    const uv = q.map(({ p }) => (Math.abs(n[1]) > 0.7 ? [p[0], p[2]] : Math.abs(n[0]) > Math.abs(n[2]) ? [p[2], p[1]] : [p[0], p[1]]));
    const norms = q.map((v) => {
      const w = unit(v.n);
      return dot(w, n) > 0 ? unit(lerp3(n, w, smooth)) : n;
    });
    (lit ? G : K).cutFace(q.map((v) => v.p), n, lit ? c[0] : c, { norms, uv, end: false, stuff });
    if (corner && !lit) q.forEach((v, k) => corner(v.p, norms[k]));
  }
  return quads.length;
}

/** The heights to cut at for beds that end at `ends`: just under and just over each, and between where a bed is thick. */
export const bedLevels = (ends, { crisp = 0.05, thick = 1 } = {}) => ends.flatMap((y, k) => {
  const up = k + 1 < ends.length ? ends[k + 1] - y : 0;
  const n = Math.max(1, Math.round(up / thick));
  return [y - crisp, y + crisp, ...Array.from({ length: n - 1 }, (_, i) => y + (up * (i + 1)) / n)];
}).sort((a, b) => a - b).filter((y, k, a) => !k || y - a[k - 1] > 0.02);
