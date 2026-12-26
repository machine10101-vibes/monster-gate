import { hash3, mix, shade } from '../engine/voxel.js';
import { Sprout } from './plantKit.js';
import { facesOf } from './facetRock.js';

/**
 * The cutter: Sprout's bench for hard things. Lumps of stone and metal, cut crystals and ice, bones, tusks and logs along a
 * curve, squared timbers with their grain, slabs of any outline, sheets of cloth and drifts of snow. Every face is flat,
 * one shade or a few, so what is made of them reads as cut and laid by hand, like the ground's own painted texels.
 *
 * Sizes are in metres; `seed` settles every choice, so all players see the same piece.
 */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (v) => {
  const l = len3(v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const go = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const val = (v, ...a) => (typeof v === 'function' ? v(...a) : v);

/** Points along a bent line from a over b to c, `n` steps. */
export const arc = (a, b, c, n) => Array.from({ length: n + 1 }, (_, k) => lerp3(lerp3(a, b, k / n), lerp3(b, c, k / n), k / n));

export class Cutter extends Sprout {
  /** A flat face, turned to look the way `out` points. */
  flat(points, out, color, tones = null) {
    let n = [0, 0, 0];
    for (let k = 1; k < points.length - 1; k++) n = go(n, cross(sub(points[k], points[0]), sub(points[k + 1], points[0])), 1);
    if (len3(n) < 1e-9) return;
    n = unit(n);
    const back = dot(n, out) < 0;
    const p = back ? points.slice().reverse() : points;
    const t = tones ? (back ? tones.slice().reverse() : tones) : p.map(() => 1);
    this.poly(p, back ? [-n[0], -n[1], -n[2]] : n, color, t);
  }

  /** A broken lump about `c`, `r` its half-sizes ([x, y, z] or one number), of about `n` faces. `color` is a tone or (up, k) => tone. */
  lump(c, r, color, { n = 9, seed = 1, foot = 0.62, turn = 0, under = 0.5 } = {}) {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
    const planes = [];
    const put = (m, k) => planes.push({ n: m, d: Math.hypot(m[0] * rx, m[1] * ry, m[2] * rz) * k });
    for (let k = 0; k < n; k++) {
      const y = 0.94 - ((k + 0.5) / n) * 1.5;
      const a = k * 2.399 + turn + (hash3(k, seed, 1, 501) - 0.5) * 0.7;
      const h = Math.sqrt(1 - y * y);
      put([Math.cos(a) * h, y, Math.sin(a) * h], 0.78 + hash3(k, seed, 2, 502) * 0.24);
    }
    for (let k = 0; k < 4; k++) put([Math.cos(k * 1.571 + turn), 0, Math.sin(k * 1.571 + turn)], 1.06);
    put([0, 1, 0], 1);
    planes.push({ n: [0, -1, 0], d: ry * under });
    for (const f of facesOf(planes)) {
      if (f.n[1] < -0.95 && under >= 0.4) continue;
      const base = val(color, f.n[1], f.i);
      const tone = 0.93 + hash3(f.i, seed, 3, 503) * 0.14;
      this.poly(f.poly.map((p) => [p[0] + c[0], p[1] + c[1], p[2] + c[2]]), f.n, base, f.poly.map((p) => tone * (foot + (1 - foot) * Math.min(1, (p[1] + ry * under) / (ry * 0.9)))));
    }
  }

  /**
   * A cut crystal: a prism of `sides` faces from `at` along `dir`, `r` thick, chiselled to a point that sits off its middle.
   * `color(t, side)` tones it along its length; `bands` breaks its faces into lengths. Returns the point.
   */
  crystal(at, dir, len, r, color, { sides = 6, seed = 1, bands = 3, shoulder = 0.72, neck = 0.84, foot = 0.72, tip = null, flat = 1 } = {}) {
    const f = unit(dir);
    const u = unit(cross(f, Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const v = cross(f, u);
    const spin = hash3(seed, 4, 0, 510) * 6.283;
    // Uneven sides: a grown thing, not a turned one.
    const wide = Array.from({ length: sides }, (_, k) => 0.82 + hash3(k, seed, 5, 511) * 0.34);
    const ring = (t, rr) => wide.map((w, k) => {
      const q = spin + (k / sides) * 6.283;
      return go(go(go(at, f, len * t), u, Math.cos(q) * rr * w), v, Math.sin(q) * rr * w * flat);
    });
    const rows = [];
    for (let b = 0; b <= bands; b++) rows.push([(b / bands) * shoulder, r * (1 - (1 - neck) * (b / bands))]);
    const rings = rows.map(([t, rr]) => ring(t, rr));
    const lean = hash3(seed, 6, 0, 512) * 6.283;
    const T = go(go(go(at, f, len), u, Math.cos(lean) * r * 0.3), v, Math.sin(lean) * r * 0.3);
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      const q = spin + ((k + 0.5) / sides) * 6.283;
      const out = go(go([0, 0, 0], u, Math.cos(q)), v, Math.sin(q));
      const side = [1.08, 0.88, 1, 0.8, 1.04, 0.92][k % 6];
      for (let b = 0; b < bands; b++) {
        const t = ((b + 0.5) / bands) * shoulder;
        const tone = side * (0.94 + hash3(k, b, seed, 513) * 0.14);
        const lo = foot + (1 - foot) * Math.min(1, (b / bands) * 1.6);
        const hi = foot + (1 - foot) * Math.min(1, ((b + 1) / bands) * 1.6);
        this.flat([rings[b][k], rings[b][j], rings[b + 1][j], rings[b + 1][k]], out, val(color, t, k), [lo * tone, lo * tone, hi * tone, hi * tone]);
      }
      this.flat([rings[bands][k], rings[bands][j], T], go(out, f, 0.4), tip ?? val(color, 0.95, k), [side, side, 1.12]);
    }
    return T;
  }

  /**
   * A round thing along a line of points: a bone, a tusk, a log, a rope. `r` is its thickness, a number or (t) => number;
   * `color(t, up, k, j)` tones each of its faces. `cap` closes its ends with that tone (`capA`, `capB` one end only).
   */
  tube(pts, r, color, { sides = 6, seed = 1, cap = null, capA = cap, capB = cap, rough = 0.1, foot = 1, squash = 1, spin = 0 } = {}) {
    const n = pts.length - 1;
    let f = unit(sub(pts[1], pts[0]));
    let u = unit(cross(f, Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const rings = pts.map((p, k) => {
      f = unit(sub(pts[Math.min(n, k + 1)], pts[Math.max(0, k - 1)]));
      u = unit(go(u, f, -dot(u, f)));
      const v = cross(f, u);
      const rr = val(r, k / n);
      return Array.from({ length: sides }, (_, j) => {
        const q = spin + (j / sides) * 6.283;
        const w = rr * (1 - rough / 2 + hash3(k, j, seed, 520) * rough);
        return go(go(p, u, Math.cos(q) * w), v, Math.sin(q) * w * squash);
      });
    });
    for (let k = 0; k < n; k++) {
      const mid = lerp3(pts[k], pts[k + 1], 0.5);
      for (let j = 0; j < sides; j++) {
        const i = (j + 1) % sides;
        const poly = [rings[k][j], rings[k][i], rings[k + 1][i], rings[k + 1][j]];
        const out = sub(lerp3(lerp3(poly[0], poly[1], 0.5), lerp3(poly[2], poly[3], 0.5), 0.5), mid);
        const up = out[1] / (len3(out) || 1);
        const lit = foot + (1 - foot) * (up * 0.5 + 0.5);
        const tone = lit * (0.94 + hash3(k, j, seed, 521) * 0.12);
        this.flat(poly, out, val(color, (k + 0.5) / n, up, k, j), poly.map(() => tone));
      }
    }
    if (capA != null) this.flat(rings[0], sub(pts[0], pts[1]), capA);
    if (capB != null) this.flat(rings[n], sub(pts[n], pts[n - 1]), capB);
    return rings;
  }

  /** The cut end of a log: rings of paler and darker wood round a pith, split by a crack or two. */
  rings(at, out, r, { wood = 0xd0a46a, bark = 0x5a4232, seed = 1, sides = 8, count = 3 } = {}) {
    const f = unit(out);
    const u = unit(cross(f, Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const v = cross(f, u);
    const ring = (rr, k) => Array.from({ length: sides }, (_, j) => {
      const q = (j / sides) * 6.283 + seed;
      return go(go(go(at, f, 0.003 + k * 0.0035), u, Math.cos(q) * rr), v, Math.sin(q) * rr);
    });
    this.flat(ring(r, 0), f, bark);
    for (let k = 0; k < count; k++) this.flat(ring(r * (0.86 - (k / count) * 0.72), k + 1), f, shade(wood, k % 2 ? 0.8 : 1.04));
    const q = seed * 1.7;
    const s = go(go([0, 0, 0], u, Math.cos(q)), v, Math.sin(q));
    const w = cross(f, s);
    const o = go(at, f, 0.004 + (count + 1) * 0.0035);
    this.flat([go(o, w, r * 0.05), go(o, w, -r * 0.05), go(o, s, r * 0.8)], f, shade(wood, 0.5));
  }

  /**
   * A squared timber from `a` to `b`, `w` wide and `h` high (`up` is the way its height runs). Its faces are laid in `grain`
   * strips of uneven length and shade; `ends` tones the cut ends. A `wear` bevel along its edges catches the light.
   */
  beam(a, b, w, h, color, { up = [0, 1, 0], seed = 1, grain = 2, step = 0.7, ends = null, wear = 0.012, foot = 1, strong = 1 } = {}) {
    const L = len3(sub(b, a));
    const f = unit(sub(b, a));
    let u = go(up, f, -dot(up, f));
    if (len3(u) < 0.05) u = go([1, 0, 0], f, -f[0]);
    u = unit(u);
    const s = cross(f, u);
    const at = (l, x, y) => go(go(go(a, f, l), s, x), u, y);
    const e = Math.min(wear, w * 0.2, h * 0.2);
    const hw = w / 2;
    const hh = h / 2;
    const faces = [[u, (l, q) => at(l, q * (hw - e), hh), w], [go([0, 0, 0], u, -1), (l, q) => at(l, q * (hw - e), -hh), w], [s, (l, q) => at(l, hw, q * (hh - e)), h], [go([0, 0, 0], s, -1), (l, q) => at(l, -hw, q * (hh - e)), h]];
    faces.forEach(([n, p, across], i) => {
      const strips = Math.max(1, Math.round(grain * Math.min(1.5, across / Math.max(w, h) + 0.3)));
      for (let q = 0; q < strips; q++) {
        const q0 = -1 + (q / strips) * 2;
        const q1 = -1 + ((q + 1) / strips) * 2;
        let l = 0;
        for (let k = 0; l < L - 1e-4 && k < 40; k++) {
          let m = l + step * (0.6 + hash3(k, q + i * 7, seed, 530) * 0.9);
          if (m > L - step * 0.35) m = L;
          const tone = (n[1] > 0.5 ? 1.05 : n[1] < -0.5 ? 0.74 : 0.96) * (1 + (hash3(k, q + i * 7, seed, 531) - 0.5) * 0.24 * strong);
          const lo = foot < 1 ? Math.min(1, foot + Math.max(0, p(l, q0)[1]) * 0.8) : 1;
          const hi = foot < 1 ? Math.min(1, foot + Math.max(0, p(m, q0)[1]) * 0.8) : 1;
          this.flat([p(l, q0), p(l, q1), p(m, q1), p(m, q0)], n, val(color, l / L, i), [tone * lo, tone * lo, tone * hi, tone * hi]);
          l = m;
        }
      }
    });
    if (e > 0.003) for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const n = go(go([0, 0, 0], s, x), u, y);
      const t = y * u[1] > 0 ? 1.18 : 0.86;
      this.flat([at(0, x * hw, y * (hh - e)), at(0, x * (hw - e), y * hh), at(L, x * (hw - e), y * hh), at(L, x * hw, y * (hh - e))], n, val(color, 0.5, 4), [t, t, t, t]);
    }
    const end = ends ?? shade(val(color, 0.5, 5), 1.12);
    for (const [l, d] of [[0, -1], [L, 1]]) {
      const out = go([0, 0, 0], f, d);
      this.flat([at(l, -hw, -hh), at(l, hw, -hh), at(l, hw, hh), at(l, -hw, hh)], out, end);
      const o = l + d * 0.003;
      if (Math.min(w, h) > 0.07) this.flat([at(o, -hw * 0.5, -hh * 0.55), at(o, hw * 0.55, -hh * 0.45), at(o, hw * 0.45, hh * 0.55), at(o, -hw * 0.55, hh * 0.5)], out, shade(end, 0.84));
    }
  }

  /** A slab of any convex outline ([[x, z], ...]) from y0 to y1; `place` moves its points (a tilt, a turn); `bevel` breaks its upper edge. */
  slab(outline, y0, y1, top, side, { place = (p) => p, bevel = 0, tones = null, under = null } = {}) {
    const n = outline.length;
    const cx = outline.reduce((s, p) => s + p[0], 0) / n;
    const cz = outline.reduce((s, p) => s + p[1], 0) / n;
    const inn = outline.map(([x, z]) => {
      const l = Math.hypot(x - cx, z - cz) || 1;
      return [x - ((x - cx) / l) * bevel, z - ((z - cz) / l) * bevel];
    });
    const O = place([cx, (y0 + y1) / 2, cz]);
    const U = sub(place([cx, y1, cz]), O);
    this.flat(inn.map(([x, z]) => place([x, y1, z])), U, val(top, 0), tones);
    if (under != null) this.flat(outline.map(([x, z]) => place([x, y0, z])), go([0, 0, 0], U, -1), under);
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      const [a, b] = [outline[k], outline[j]];
      const m = place([(a[0] + b[0]) / 2, (y0 + y1) / 2, (a[1] + b[1]) / 2]);
      const out = sub(m, O);
      const c = val(side, k);
      this.flat([place([a[0], y0, a[1]]), place([b[0], y0, b[1]]), place([b[0], y1 - bevel, b[1]]), place([a[0], y1 - bevel, a[1]])], out, c, [0.74, 0.74, 1, 1]);
      if (bevel) this.flat([place([a[0], y1 - bevel, a[1]]), place([b[0], y1 - bevel, b[1]]), place([inn[j][0], y1, inn[j][1]]), place([inn[k][0], y1, inn[k][1]])], go(out, U, len3(out) / (len3(U) || 1)), mix(c, val(top, 0), 0.6), [1.12, 1.12, 1.12, 1.12]);
    }
  }

  /**
   * A sheet over a grid of `nx` by `nz` cells: snow, sand, ash, cloth. `at(i, j)` gives each corner, or null where there is
   * none; `color(i, j, up)` tones each cell; `both` shows it from beneath as well.
   */
  sheet(nx, nz, at, color, { out = [0, 1, 0], both = false, tone = null } = {}) {
    const P = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) P.push(at(i, j));
    const lit = (p) => (tone ? tone(p) : 1);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const q = [P[j * (nx + 1) + i], P[j * (nx + 1) + i + 1], P[(j + 1) * (nx + 1) + i + 1], P[(j + 1) * (nx + 1) + i]];
      const have = q.filter(Boolean);
      if (have.length < 3) continue;
      const O = val(out, i, j);
      const nn = unit(cross(sub(have[1], have[0]), sub(have[2], have[0])));
      const c = val(color, i, j, Math.abs(nn[1]));
      // Split along the shorter diagonal, so a crest stays a crest.
      const sheets = have.length === 3 ? [have] : Math.abs(q[0][1] - q[2][1]) <= Math.abs(q[1][1] - q[3][1]) ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [[q[0], q[1], q[3]], [q[1], q[2], q[3]]];
      for (const s of sheets) {
        this.flat(s, O, c, s.map(lit));
        if (both) this.flat(s.map((p) => go(p, O, -0.006)), go([0, 0, 0], O, -1), shade(c, 0.6), s.map(lit));
      }
    }
  }

  /**
   * A low heap about (cx, cz), `r` across and `h` high, that runs out into the ground at its hem. `tones` are its shades;
   * `hollow` (0..1) sinks its middle by that share of its height; `shape(t)` gives its height from middle (0) to hem (1).
   */
  mound(cx, cz, r, h, tones, { seed = 1, rings = 3, sides = 10, y = 0, rough = 0.3, shape = (t) => 1 - t * t, hem = 0.05 } = {}) {
    const [rx, rz] = typeof r === 'number' ? [r, r] : r;
    const at = (k, j) => {
      const t = k / rings;
      const q = j % sides;
      const a = ((q + (hash3(k, q, seed, 560) - 0.5) * 0.5) / sides) * 6.283;
      const w = t * (1 - (k === rings ? hash3(q, seed, 3, 561) * rough : 0));
      return [cx + Math.cos(a) * rx * w, y + (k === rings ? -hem : h * shape(t) * (0.82 + hash3(k, q, seed, 562) * 0.36)), cz + Math.sin(a) * rz * w];
    };
    const top = [cx, y + h * shape(0), cz];
    const tone = (k, j) => tones[Math.floor(hash3(k, j, seed, 563) * tones.length) % tones.length];
    for (let j = 0; j < sides; j++) {
      this.flat([top, at(1, j), at(1, j + 1)], [0, 1, 0], tone(0, j));
      for (let k = 1; k < rings; k++) {
        const q = [at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j)];
        this.flat([q[0], q[1], q[2]], [0, 1, 0], tone(k, j));
        this.flat([q[0], q[2], q[3]], [0, 1, 0], tone(k, j));
      }
    }
  }

  /** A ball, `r` through ([x, y, z] or a number), in `rows` belts of `sides` faces; `from` leaves out the lowest of them. */
  ball(c, r, color, { rows = 5, sides = 8, seed = 1, rough = 0.06, foot = 0.8, from = 0 } = {}) {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
    const at = (k, j) => {
      const a = (k / rows) * Math.PI;
      const q = ((j % sides) / sides) * 6.283 + seed;
      const w = k === 0 || k === rows ? 1 : 1 - rough / 2 + hash3(k, j % sides, seed, 570) * rough;
      return [c[0] + Math.sin(a) * Math.cos(q) * rx * w, c[1] - Math.cos(a) * ry * w, c[2] + Math.sin(a) * Math.sin(q) * rz * w];
    };
    for (let k = from; k < rows; k++) for (let j = 0; j < sides; j++) {
      const q = k === 0 ? [at(0, 0), at(1, j), at(1, j + 1)] : k === rows - 1 ? [at(k, j), at(k, j + 1), at(rows, 0)] : [at(k, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j)];
      const m = q.reduce((s, p) => go(s, p, 1 / q.length), [0, 0, 0]);
      const tone = (foot + (1 - foot) * ((k + 0.5) / rows)) * (0.96 + hash3(k, j, seed, 571) * 0.08);
      this.flat(q, sub(m, c), val(color, (k + 0.5) / rows, j), q.map(() => tone));
    }
  }

  /** Snow (or moss, or ash) lying along the top of a tube: a ridge over its back with a broken hem. */
  lying(pts, r, color, { thick = 0.05, seed = 1, gap = 0.12, wide = 0.86 } = {}) {
    const n = pts.length - 1;
    for (let k = 0; k < n; k++) {
      if (hash3(k, seed, 1, 540) < gap) continue;
      const [a, b] = [pts[k], pts[k + 1]];
      const s = unit(cross(sub(b, a), [0, 1, 0]));
      const ra = val(r, k / n);
      const rb = val(r, (k + 1) / n);
      const c = val(color, k);
      const row = (p, rr) => [[-wide, 0.45], [-0.55, 0.85], [0, 1], [0.55, 0.85], [wide, 0.45]].map(([x, y], q) => {
        const lift = q === 0 || q === 4 ? 0 : thick;
        return go([p[0], p[1] + rr * y + lift, p[2]], s, x * rr * 1.04);
      });
      const A = row(a, ra);
      const B = row(b, rb);
      for (let q = 0; q < 4; q++) this.flat([A[q], A[q + 1], B[q + 1], B[q]], [s[0] * (q - 1.5), 1.2, s[2] * (q - 1.5)], c, [1, 1, 1, 1].map((t) => (q === 0 || q === 3 ? 0.9 : t)));
      this.flat([...A], sub(a, b), shade(c, 0.88));
      this.flat([...B], sub(b, a), shade(c, 0.88));
    }
  }
}

/** The parts of a piece from its solid cutter and its glowing one. */
export const partsOf = (S, G = null) => [...(S && !S.empty ? [S.part()] : []), ...(G && !G.empty ? [G.part('glow')] : [])];

/** A convex-ish outline of `n` corners about a middle, `r` across (a number or [x, z]), uneven by `rough`. */
export const outline = (cx, cz, r, n, seed, rough = 0.25) => {
  const [rx, rz] = typeof r === 'number' ? [r, r] : r;
  return Array.from({ length: n }, (_, k) => {
    const a = ((k + (hash3(k, seed, 1, 550) - 0.5) * 0.5) / n) * 6.283;
    const w = 1 - rough / 2 + hash3(k, seed, 2, 551) * rough;
    return [cx + Math.cos(a) * rx * w, cz + Math.sin(a) * rz * w];
  });
};

export { cross, dot, go, len3, lerp3, sub, unit };
