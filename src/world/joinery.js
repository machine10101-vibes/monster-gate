import * as THREE from 'three';
import { hash3, mix, shade } from '../engine/voxel.js';
import { RIM_REACH, SKIN, stuffOf } from '../engine/skins.js';
import { Cutter, cross, dot, go, len3, lerp3, sub, unit } from './cutKit.js';

/**
 * The joinery: a cutter that knows what each piece is made of (src/engine/skins.js). It builds the way hands would, out
 * of whole pieces: squared timbers, boards, turned barrels and pots, spoked wheels, laid stone, shingles, thatch, cloth,
 * rope and chain. Each piece carries its stuff, its grain, its worn corners and its joints.
 *
 * Sizes are in metres, y is up. Nothing is left to chance at play: `seed` settles every choice, so all players see the
 * same piece.
 */

const val = (v, ...a) => (typeof v === 'function' ? v(...a) : v);
const mid = (a, b) => lerp3(a, b, 0.5);
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const AXES = { x: X, y: Y, z: Z };
const axisOf = (a) => (typeof a === 'string' ? AXES[a] : unit(a));
/** Two directions square to `f` and to each other. */
const across = (f, up = null) => {
  let u = up ? go(up, f, -dot(up, f)) : cross(Math.abs(f[1]) > 0.9 ? X : Y, f);
  if (len3(u) < 0.05) u = cross(Math.abs(f[0]) > 0.9 ? Z : X, f);
  u = unit(u);
  return [u, cross(f, u)];
};
const TAU = Math.PI * 2;
const CORNER = 1;
const JOINT = -1;
const NONE = 0;

export class Joiner extends Cutter {
  constructor(seed = 1) {
    super();
    this.seed = seed;
    /** What the faces cut next are made of (null tells it from their colour), and the way their grain runs. */
    this.stuff = null;
    this.grain = null;
    this.s = [];
    this.r = [];
    this.piece = 0;
    /** How much one piece differs from the next in shade. */
    this.vary = 0.07;
    /** The shade at the ground, and how high it reaches. */
    this.foot = 0.74;
    this.footHigh = 0.4;
    this.frame = null;
  }

  /** What the pieces after this are made of and which way its grain runs (an axis' name or a direction); `of()` goes back to telling it from their colour. */
  of(stuff = null, grain = null) {
    this.stuff = stuff;
    this.grain = grain && axisOf(grain);
    return this;
  }

  /** A share from 0 to 1 that only this piece has. */
  luck(k = 0) {
    return hash3(this.piece, k, this.seed, 611);
  }

  /** Begin another piece: its own shade, its own part of the sheet. */
  next() {
    this.piece++;
    this.tone = 1 + (this.luck(1) - 0.5) * 2 * this.vary;
    return this;
  }

  /** Build inside a frame: moved to `at`, turned by `yaw`, then tipped by `pitch` (about x) and `roll` (about z), `size` times as large. */
  in(at, turn, fn) {
    const { yaw = 0, pitch = 0, roll = 0, size = 1 } = typeof turn === 'number' ? { yaw: turn } : turn || {};
    const [cy, sy, cx, sx, cz, sz] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
    // yaw * pitch * roll
    const R = [
      cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx,
      cx * sz, cx * cz, -sx,
      -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx,
    ];
    const old = this.frame;
    this.frame = old ? {
      R: [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => old.R[i * 3] * R[j] + old.R[i * 3 + 1] * R[3 + j] + old.R[i * 3 + 2] * R[6 + j])),
      t: this.point(at),
      s: old.s * size,
    } : { R, t: at, s: size };
    fn(this);
    this.frame = old;
    return this;
  }

  point(p) {
    const f = this.frame;
    if (!f) return p;
    const { R, t, s } = f;
    return [0, 1, 2].map((i) => t[i] + s * (R[i * 3] * p[0] + R[i * 3 + 1] * p[1] + R[i * 3 + 2] * p[2]));
  }

  way(n) {
    if (!this.frame) return n;
    const { R } = this.frame;
    return [0, 1, 2].map((i) => R[i * 3] * n[0] + R[i * 3 + 1] * n[1] + R[i * 3 + 2] * n[2]);
  }

  /** How much light a point gets: less near the ground. */
  lit(p) {
    return this.foot >= 1 ? 1 : this.foot + (1 - this.foot) * Math.min(1, Math.max(0, p[1]) / this.footHigh);
  }

  /* ------------------------------ one face ------------------------------ */

  quad(a, b, c, d, n, color, tones) {
    this.cutFace([a, b, c, d], n, color, { tones });
  }

  tri(a, b, c, n, color, tones) {
    this.cutFace([a, b, c], n, color, { tones });
  }

  tip(a, b, t, n, color, end, tone) {
    this.cutFace([a, b, t], n, color, { tones: [tone, tone, 1] });
    // The last corner put is the point.
    const [was, is] = [linear(color), linear(end)];
    const at = this.c.length - 3;
    const lit = was[0] > 0.001 ? this.c[at] / was[0] : 1;
    for (let i = 0; i < 3; i++) this.c[at + i] = is[i] * lit;
  }

  poly(points, n, color, tones) {
    this.cutFace(points, n, color, { tones, rims: this.worn ? points.map(() => CORNER) : null });
  }

  /** A face that looks the way `out` points: `rims` says what each of its sides is (a corner, a joint or nothing). */
  face(points, out, color, o = {}) {
    let n = [0, 0, 0];
    for (let k = 1; k < points.length - 1; k++) n = go(n, cross(sub(points[k], points[0]), sub(points[k + 1], points[0])), 1);
    if (len3(n) < 1e-9) return this;
    n = unit(n);
    if (dot(n, out) >= 0) return this.cutFace(points, n, color, o);
    const m = points.length;
    const back = (a) => a && a.slice().reverse();
    return this.cutFace(back(points), go([0, 0, 0], n, -1), color, {
      ...o,
      tones: back(o.tones),
      norms: back(o.norms),
      uv: back(o.uv),
      rims: o.rims && o.rims.map((_, k) => o.rims[(m * 2 - 2 - k) % m]),
    });
  }

  cutFace(points, n, color, { tones = null, rims = null, norms = null, uv = null, stuff = this.stuff, grain = this.grain, end = true } = {}) {
    let id = stuff ?? stuffOf(color);
    const size = this.frame ? this.frame.s : 1;
    const m = points.length;
    // The grain as it lies on this face.
    let g = grain || (Math.abs(n[1]) > 0.9 ? X : Y);
    if (!grain && id !== SKIN.CLOTH && id !== SKIN.BONE && Math.abs(n[1]) <= 0.9) g = cross(Y, n);
    let u = go(g, n, -dot(g, n));
    if (len3(u) < 0.45) {
      if (end && (id === SKIN.WOOD || id === SKIN.ROUGH)) id = SKIN.END;
      u = across(n)[0];
    }
    u = unit(u);
    const v = cross(n, u);
    const ou = this.luck(2) * 4;
    const ov = this.luck(3) * 4;
    const rgb = linear(color);
    const tone = this.tone || 1;
    const nn = this.way(n);
    const put = (p, k, edge) => {
      const w = this.point(p);
      const t = (tones ? tones[k] : 1) * tone * this.lit(w) * (nn[1] < -0.5 ? 0.8 : 1);
      const q = norms ? this.way(norms[k]) : nn;
      this.p.push(w[0], w[1], w[2]);
      this.n.push(q[0], q[1], q[2]);
      this.c.push(rgb[0] * t, rgb[1] * t, rgb[2] * t);
      this.s.push((uv ? uv[k][0] : dot(p, u)) * size + ou, (uv ? uv[k][1] : dot(p, v)) * size + ov, id);
      for (let i = 0; i < 4; i++) {
        const e = edge[i];
        this.r.push(!e ? 1 : (e[2] > 0 ? 1 : -1) * (Math.min(RIM_REACH, away(p, e[0], e[1]) * size) / RIM_REACH + (e[2] > 0 ? 0 : 0.00007)));
      }
    };
    const edges = [];
    if (rims) for (let k = 0; k < m; k++) if (val(rims[k])) edges.push([points[k], points[(k + 1) % m], rims[k]]);
    const base = this.p.length / 3;
    if (edges.length <= 4) {
      points.forEach((p, k) => put(p, k, edges));
      for (let k = 1; k < m - 1; k++) (this.fine ? this.f : this.i).push(base, base + k, base + k + 1);
      return this;
    }
    // More worn sides than a face can tell: cut it like a cake, each slice with its own side.
    const c = points.reduce((s, p) => go(s, p, 1 / m), [0, 0, 0]);
    const cuv = uv && [uv.reduce((s, q) => s + q[0] / m, 0), uv.reduce((s, q) => s + q[1] / m, 0)];
    for (let k = 0; k < m; k++) {
      const j = (k + 1) % m;
      const o = { t: tones, u: uv, n: norms };
      const e = rims[k] ? [[points[k], points[j], rims[k]]] : [];
      if (tones) tones = [(o.t.reduce((s, q) => s + q, 0)) / m, o.t[k], o.t[j]];
      if (uv) uv = [cuv, o.u[k], o.u[j]];
      if (norms) norms = [n, o.n[k], o.n[j]];
      const b = this.p.length / 3;
      put(c, 0, e);
      put(points[k], 1, e);
      put(points[j], 2, e);
      (this.fine ? this.f : this.i).push(b, b + 1, b + 2);
      tones = o.t;
      uv = o.u;
      norms = o.n;
    }
    return this;
  }

  /* ------------------------------ timbers and blocks ------------------------------ */

  /** Eight corners: 0-3 round the near end, 4-7 round the far end, in the same turn. `skip` leaves faces out (n f a b c d). */
  hexa(P, color, { skip = '', end = null, rims = [1, 1, 1, 1], stuff = this.stuff } = {}) {
    const O = P.reduce((s, p) => go(s, p, 0.125), [0, 0, 0]);
    const f = (q, c, name) => {
      if (skip.includes(name)) return;
      const pts = q.map((k) => P[k]);
      const m = pts.reduce((s, p) => go(s, p, 0.25), [0, 0, 0]);
      this.face(pts, sub(m, O), c, { rims, stuff });
    };
    f([0, 1, 5, 4], color, 'a');
    f([1, 2, 6, 5], color, 'b');
    f([2, 3, 7, 6], color, 'c');
    f([3, 0, 4, 7], color, 'd');
    f([0, 1, 2, 3], end ?? color, 'n');
    f([4, 5, 6, 7], end ?? color, 'f');
    return this;
  }

  /** A box between two corners. Its grain runs along its longest side unless told; what lies on the ground is left out. */
  box(x0, y0, z0, x1, y1, z1, color, { stuff = this.stuff, grain = null, skip = null, rims, end = null, keep = false } = {}) {
    if (!keep) this.next();
    const [a, b, c] = [x1 - x0, y1 - y0, z1 - z0].map(Math.abs);
    const old = [this.stuff, this.grain];
    this.stuff = stuff;
    this.grain = grain ? axisOf(grain) : old[1] || (a >= b && a >= c ? X : b >= c ? Y : Z);
    const s = skip ?? (!this.frame && Math.min(y0, y1) <= 0.004 ? 'n' : '');
    this.hexa([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], color, { skip: s, end, rims });
    [this.stuff, this.grain] = old;
    return this;
  }

  /** A squared timber from a to b, `w` wide and `h` high; `up` is the way its height runs; `to` narrows its far end ([w, h] shares). */
  bar(a, b, w, h, color, { up = null, to = null, stuff = this.stuff, skip = '', end = null } = {}) {
    this.next();
    const f = unit(sub(b, a));
    const [u, s] = across(f, up);
    const [tw, th] = to || [1, 1];
    const at = (p, x, y, kx, ky) => go(go(p, s, (x * w * kx) / 2), u, (y * h * ky) / 2);
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const old = [this.stuff, this.grain];
    this.stuff = stuff;
    this.grain = f;
    this.hexa([...P.map(([x, y]) => at(a, x, y, 1, 1)), ...P.map(([x, y]) => at(b, x, y, tw, th))], color, { skip, end });
    [this.stuff, this.grain] = old;
    return this;
  }

  /** Boards side by side over a flat field: `o` its corner, `u` along the boards, `v` across them, `thick` behind them. Each has its own shade and end. */
  boards(o, u, v, n, thick, color, { gap = 0.006, ragged = 0, stuff = SKIN.WOOD, both = true, warp = 0.004, skip = '' } = {}) {
    const back = unit(cross(u, v));
    const L = len3(u);
    const f = unit(u);
    for (let k = 0; k < n; k++) {
      this.next();
      const e0 = (hash3(k, this.piece, 5, 612) - 0.5) * ragged;
      const e1 = (hash3(k, this.piece, 6, 612) - 0.5) * ragged;
      const lift = (hash3(k, this.piece, 7, 612) - 0.5) * warp * 2;
      const g = gap / 2 / (len3(v) || 1);
      const p = (l, t, d) => go(go(go(o, f, l), v, t), back, d);
      const [t0, t1] = [k / n + g, (k + 1) / n - g];
      const old = [this.stuff, this.grain];
      this.stuff = stuff;
      this.grain = f;
      this.hexa([p(-e0, t0, lift), p(-e0, t1, lift), p(-e0, t1, lift - thick), p(-e0, t0, lift - thick), p(L + e1, t0, lift), p(L + e1, t1, lift), p(L + e1, t1, lift - thick), p(L + e1, t0, lift - thick)], val(color, k), { skip: skip + (both ? '' : 'c') });
      [this.stuff, this.grain] = old;
    }
    return this;
  }

  /* ------------------------------ turned things ------------------------------ */

  /**
   * A turned thing about an axis through `o`. `profile` lists [r, y, color, stuff] from its foot up, each colour being the
   * band below it (a number, or (side, sides) => number). `staves` parts its sides with joints; `smooth` rounds its light;
   * `from`/`to` (in turns) cut a slice of it.
   */
  turn(o, axis, profile, { sides = 12, color = 0x8a5a30, stuff = this.stuff, staves = false, smooth = true, spin = 0, grain = 'round', from = 0, to = 1, inside = false, squash = 1, vary = staves } = {}) {
    this.next();
    const f = axisOf(axis);
    const [u, v] = f[1] === 1 ? [X, Z] : across(f);
    const n = profile.length;
    const full = to - from >= 0.999;
    const at = (r, y, j) => {
      const q = (spin + from + ((to - from) * j) / sides) * TAU;
      return go(go(go(o, f, y), u, Math.cos(q) * r), v, Math.sin(q) * r * squash);
    };
    // The way each band faces, out and up.
    const lean = [];
    for (let k = 1; k < n; k++) {
      const dr = profile[k][0] - profile[k - 1][0];
      const dy = profile[k][1] - profile[k - 1][1];
      const l = Math.hypot(dr, dy) || 1;
      lean.push([dy / l, -dr / l, l]);
    }
    const flip = inside ? -1 : 1;
    let run = 0;
    for (let k = 1; k < n; k++) {
      const [r0, y0] = profile[k - 1];
      const [r1, y1, c, st] = profile[k];
      const [ho, vo, l] = lean[k - 1];
      if (l < 1e-6) continue;
      const bend = (q) => (q < 0 || q >= n - 1 ? 1 : lean[q][0] * ho + lean[q][1] * vo);
      const [lo, hi] = [bend(k - 2), bend(k)];
      const soft = (q, b) => (smooth && b > 0.72 && q >= 0 && q < n - 1 ? [(lean[q][0] + ho) / 2, (lean[q][1] + vo) / 2] : [ho, vo]);
      const [a, b] = [soft(k - 2, lo), soft(k, hi)];
      const old = [this.stuff, this.grain, this.tone];
      this.stuff = st ?? stuff;
      for (let j = 0; j < sides; j++) {
        const q0 = (spin + from + ((to - from) * j) / sides) * TAU;
        const q1 = (spin + from + ((to - from) * (j + 1)) / sides) * TAU;
        const qm = (q0 + q1) / 2;
        const norm = (q, [h, w]) => unit(go(go(go([0, 0, 0], u, Math.cos(q) * h * flip), v, (Math.sin(q) * h * flip) / squash), f, w * flip));
        const pts = [at(r0, y0, j), at(r0, y0, j + 1), at(r1, y1, j + 1), at(r1, y1, j)];
        const ns = smooth ? [norm(q0, a), norm(q1, a), norm(q1, b), norm(q0, b)] : null;
        const wide = ((q1 - q0) * (r0 + r1)) / 2;
        const uv = grain === 'round' ? [[wide * j, run], [wide * (j + 1), run], [wide * (j + 1), run + l], [wide * j, run + l]] : [[run, wide * j], [run, wide * (j + 1)], [run + l, wide * (j + 1)], [run + l, wide * j]];
        const side = staves ? JOINT : NONE;
        const edge = (e) => (e > 0.72 ? NONE : CORNER);
        const rims = [k === 1 && r0 > 0 ? CORNER : edge(lo), full || j < sides - 1 ? side : CORNER, k === n - 1 && r1 > 0 ? CORNER : edge(hi), full || j ? side : CORNER];
        if (vary) this.tone = old[2] * (1 + (hash3(j, this.piece, 9, 613) - 0.5) * 0.16);
        const out = norm(qm, [ho, vo]);
        const cc = val(c ?? color, j, sides);
        const keep = [0, 1, 2, 3].filter((q) => !(q === 1 && r0 < 1e-4) && !(q === 3 && r1 < 1e-4));
        if (keep.length === 4) this.face(pts, out, cc, { rims, norms: ns, uv, end: false });
        else this.face(keep.map((q) => pts[q]), out, cc, { norms: ns && keep.map((q) => ns[q]), uv: keep.map((q) => uv[q]), rims: keep.map(() => 0), end: false });
      }
      [this.stuff, this.grain, this.tone] = old;
      run += l;
    }
    return this;
  }

  /** A round plate facing along `axis`, of one piece or of `boards` laid side by side. */
  disc(o, axis, r, color, { sides = 12, boards = 0, stuff = this.stuff, spin = 0, turn = 0, squash = 1 } = {}) {
    const f = axisOf(axis);
    const [u0, v0] = Math.abs(f[1]) > 0.99 ? [X, Z] : across(f);
    const old = [this.stuff, this.grain];
    this.stuff = stuff;
    const pt = (x, y) => go(go(o, u0, x), v0, y * squash);
    if (!boards) {
      this.next();
      const pts = Array.from({ length: sides }, (_, j) => pt(Math.cos((spin + j / sides) * TAU) * r, Math.sin((spin + j / sides) * TAU) * r));
      this.face(pts, f, color, { rims: pts.map(() => CORNER) });
    } else {
      const g = go(go([0, 0, 0], u0, Math.cos(turn)), v0, Math.sin(turn));
      this.grain = g;
      const at = (x, y) => pt(x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn));
      for (let k = 0; k < boards; k++) {
        this.next();
        const [y0, y1] = [-r + (2 * r * k) / boards, -r + (2 * r * (k + 1)) / boards];
        const half = (y) => Math.sqrt(Math.max(0, r * r - y * y));
        const ys = [y0, (y0 + y1) / 2, y1];
        const pts = [...ys.map((y) => at(half(y), y)), ...ys.reverse().map((y) => at(-half(y), y))];
        const p = pts.filter((q, i) => len3(sub(q, pts[(i + 1) % pts.length])) > 1e-5);
        this.face(p, f, val(color, k), { rims: p.map((q, i) => (Math.abs(dot(unit(sub(p[(i + 1) % p.length], q)), g)) > 0.98 ? JOINT : NONE)) });
      }
    }
    [this.stuff, this.grain] = old;
    return this;
  }

  /** A ball; `r` a number or [x, y, z]. */
  orb(c, r, color, { rows = 6, sides = 10, stuff = this.stuff, from = 0, to = 1, smooth = true } = {}) {
    const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
    const P = [];
    for (let k = 0; k <= rows; k++) {
      const a = (from + ((to - from) * k) / rows) * Math.PI;
      P.push([Math.abs(Math.sin(a)) < 1e-6 ? 0 : Math.sin(a) * rx, -Math.cos(a) * ry, color, stuff]);
    }
    return this.turn(c, Y, P, { sides, squash: rz / rx, smooth, stuff });
  }

  /** A straight round rod from a to b, `r` (or [ra, rb]) thick, with its ends closed. */
  rod(a, b, r, color, { sides = 7, stuff = this.stuff, ends = 'ab', smooth = true } = {}) {
    const [r0, r1] = typeof r === 'number' ? [r, r] : r;
    const L = len3(sub(b, a));
    const f = unit(sub(b, a));
    this.turn(a, f, [[r0, 0], [r1, L, color, stuff]], { sides, grain: 'along', smooth });
    const old = [this.stuff, this.grain];
    this.stuff = stuff;
    this.grain = f;
    const [u, v] = f[1] === 1 ? [X, Z] : across(f);
    const ring = (o, l, r) => Array.from({ length: sides }, (_, j) => go(go(go(o, f, l), u, Math.cos((j / sides) * TAU) * r), v, Math.sin((j / sides) * TAU) * r));
    if (ends.includes('a') && r0 > 0.001) this.face(ring(a, 0, r0), go([0, 0, 0], f, -1), color, { rims: Array(sides).fill(sides > 4 ? CORNER : CORNER) });
    if (ends.includes('b') && r1 > 0.001) this.face(ring(a, L, r1), f, color, { rims: Array(sides).fill(CORNER) });
    [this.stuff, this.grain] = old;
    return this;
  }

  /** A rope, a pipe, a tentacle: a round line through points. */
  line(pts, r, color, { sides = 5, stuff = SKIN.ROPE, ends = true } = {}) {
    this.next();
    const n = pts.length - 1;
    let u = null;
    let run = 0;
    const rings = pts.map((p, k) => {
      const f = unit(sub(pts[Math.min(n, k + 1)], pts[Math.max(0, k - 1)]));
      u = u ? unit(go(u, f, -dot(u, f))) : across(f)[0];
      const v = cross(f, u);
      const rr = val(r, k / n);
      if (k) run += len3(sub(p, pts[k - 1]));
      return { run, f, r: rr, p, q: Array.from({ length: sides }, (_, j) => go(go([0, 0, 0], u, Math.cos((j / sides) * TAU)), v, Math.sin((j / sides) * TAU))) };
    });
    const old = this.stuff;
    this.stuff = stuff;
    for (let k = 0; k < n; k++) {
      const [A, B] = [rings[k], rings[k + 1]];
      for (let j = 0; j < sides; j++) {
        const i = (j + 1) % sides;
        const w = (TAU * A.r) / sides;
        this.face([go(A.p, A.q[j], A.r), go(A.p, A.q[i], A.r), go(B.p, B.q[i], B.r), go(B.p, B.q[j], B.r)], go(A.q[j], A.q[i], 1), val(color, (k + 0.5) / n, j), {
          norms: [A.q[j], A.q[i], B.q[i], B.q[j]],
          uv: [[A.run, w * j], [A.run, w * (j + 1)], [B.run, w * (j + 1)], [B.run, w * j]],
          end: false,
        });
      }
    }
    if (ends) {
      this.face(rings[0].q.map((q) => go(rings[0].p, q, rings[0].r)), go([0, 0, 0], rings[0].f, -1), val(color, 0, 0));
      this.face(rings[n].q.map((q) => go(rings[n].p, q, rings[n].r)), rings[n].f, val(color, 1, 0));
    }
    this.stuff = old;
    return this;
  }

  /** A chain through points: links by turns flat and on edge, `size` long. */
  chain(pts, size, color = 0x4a4e56, { stuff = SKIN.IRON } = {}) {
    const at = [];
    let left = size / 2;
    for (let k = 1; k < pts.length; k++) {
      const L = len3(sub(pts[k], pts[k - 1]));
      const f = unit(sub(pts[k], pts[k - 1]));
      let l = left;
      for (; l < L; l += size * 0.78) at.push([go(pts[k - 1], f, l), f]);
      left = l - L;
    }
    at.forEach(([p, f], k) => {
      const [u, v] = across(f);
      const s = k % 2 ? u : v;
      const t = size * 0.16;
      const w = size * 0.3;
      for (const d of [-1, 1]) this.bar(go(go(p, f, -size * 0.42), s, d * w), go(go(p, f, size * 0.42), s, d * w), t, t, color, { stuff, skip: 'nf' });
      for (const d of [-1, 1]) this.bar(go(go(p, f, d * size * 0.42), s, -w - t / 2), go(go(p, f, d * size * 0.42), s, w + t / 2), t, t, color, { stuff });
    });
    return this;
  }

  /* ------------------------------ masonry ------------------------------ */

  /**
   * Laid stone over a flat field: `o` its lower corner, `u` along the course, `v` up it, both with their full length; stones
   * stand `out` before the mortar. `row` and `long` are the size of a stone; `hole(a, b, c, d)` (metres along u and v) keeps
   * one from being laid there. `color` is a list of shades or (row, k) => tone.
   */
  stones(o, u, v, color, { row = 0.25, long = 0.45, out = 0.025, mortar = null, seed = this.seed, stuff = SKIN.STONE, hole = null, ends = true, bare = 0, back = 0 } = {}) {
    const [W, H] = [len3(u), len3(v)];
    const [f, g] = [unit(u), unit(v)];
    const n = unit(cross(f, g));
    const rows = Math.max(1, Math.round(H / row));
    const h = H / rows;
    const at = (x, y, d) => go(go(go(o, f, x), g, y), n, d);
    const old = [this.stuff, this.grain];
    this.stuff = stuff;
    this.grain = f;
    const list = Array.isArray(color) ? (r, k) => color[Math.floor(hash3(r, k, seed, 620) * color.length)] : (r, k) => val(color, r, k);
    if (mortar != null) {
      this.next();
      if (!hole) this.face([at(0, 0, 0), at(W, 0, 0), at(W, H, 0), at(0, H, 0)], n, mortar, {});
    }
    for (let r = 0; r < rows; r++) {
      let x = 0;
      for (let k = 0; x < W - 1e-4 && k < 200; k++) {
        let x1 = x + long * (k === 0 && r % 2 ? 0.55 : 0.78 + hash3(r, k, seed, 621) * 0.44);
        if (x1 > W - long * 0.4) x1 = W;
        const [a, b, c, d] = [x + (x > 0 ? 0.007 : 0), x1 - (x1 < W ? 0.007 : 0), r * h + (r ? 0.006 : 0), (r + 1) * h - (r < rows - 1 ? 0.006 : 0)];
        const x0 = x;
        x = x1;
        if (hole && hole(x0, r * h, x1, (r + 1) * h)) continue;
        if (mortar != null && hole) {
          this.next();
          this.face([at(x0, r * h, 0), at(x1, r * h, 0), at(x1, (r + 1) * h, 0), at(x0, (r + 1) * h, 0)], n, mortar, {});
        }
        if (bare && hash3(r, k, seed, 622) < bare) continue;
        this.next();
        const p = out * (0.55 + hash3(r, k, seed, 623) * 0.9);
        const t = Math.min(0.012, (b - a) * 0.2);
        const c0 = list(r, k);
        const F = [at(a + t, c + t, p), at(b - t, c + t, p), at(b - t, d - t, p), at(a + t, d - t, p)];
        const B = [at(a, c, -back), at(b, c, -back), at(b, d, -back), at(a, d, -back)];
        this.face(F, n, c0, { rims: [1, 1, 1, 1] });
        this.face([B[3], F[3], F[2], B[2]], go(g, n, 0.4), c0);
        this.face([B[0], B[1], F[1], F[0]], go(go([0, 0, 0], g, -1), n, 0.4), c0, { tones: [0.62, 0.62, 0.8, 0.8] });
        if (ends || (a > 0.01 && b < W - 0.01)) {
          this.face([B[0], F[0], F[3], B[3]], go(go([0, 0, 0], f, -1), n, 0.4), c0, { tones: [0.7, 0.9, 0.9, 0.7] });
          this.face([B[1], B[2], F[2], F[1]], go(f, n, 0.4), c0, { tones: [0.7, 0.7, 0.9, 0.9] });
        }
      }
    }
    [this.stuff, this.grain] = old;
    return this;
  }

  /** Four walls of laid stone round a block, with its top if `top` is given. */
  masonry(x0, y0, z0, x1, y1, z1, color, { top = null, sides = 'xXzZ', ...o } = {}) {
    const H = [0, y1 - y0, 0];
    if (sides.includes('Z')) this.stones([x0, y0, z1], [x1 - x0, 0, 0], H, color, o);
    if (sides.includes('z')) this.stones([x1, y0, z0], [x0 - x1, 0, 0], H, color, o);
    if (sides.includes('X')) this.stones([x1, y0, z1], [0, 0, z0 - z1], H, color, o);
    if (sides.includes('x')) this.stones([x0, y0, z0], [0, 0, z1 - z0], H, color, o);
    if (top != null) {
      this.next();
      const p = o.out ?? 0.025;
      this.of(o.stuff ?? SKIN.STONE).face([[x0 - p, y1, z0 - p], [x0 - p, y1, z1 + p], [x1 + p, y1, z1 + p], [x1 + p, y1, z0 - p]], Y, top, { rims: [1, 1, 1, 1] });
      this.of();
    }
    return this;
  }

  /** A round wall of laid stone, `r` through, from y0 to y1. With `inner` it is a ring with a rim, like a well. */
  drum(c, r, y0, y1, color, { row = 0.24, long = 0.4, out = 0.02, inner = 0, mortar = 0x55524c, seed = this.seed, stuff = SKIN.STONE, r1 = r, top = true, per = null } = {}) {
    const rows = Math.max(1, Math.round((y1 - y0) / row));
    const list = Array.isArray(color) ? (a, b) => color[Math.floor(hash3(a, b, seed, 624) * color.length)] : (a, b) => val(color, a, b);
    const n = per ?? Math.max(6, Math.round((TAU * r) / long));
    const R = (y) => r + ((r1 - r) * (y - y0)) / (y1 - y0 || 1);
    this.turn([c[0], 0, c[2]], Y, [[r - 0.004, y0], [r1 - 0.004, y1, mortar]], { sides: n * 2, stuff });
    if (inner) this.turn([c[0], 0, c[2]], Y, [[inner, y1], [inner, y0, shade(val(list(0, 0)), 0.7)]], { sides: Math.max(10, n), stuff });
    const old = this.stuff;
    this.stuff = stuff;
    for (let q = 0; q < rows; q++) {
      const [ya, yb] = [y0 + ((y1 - y0) * q) / rows, y0 + ((y1 - y0) * (q + 1)) / rows];
      const last = q === rows - 1;
      for (let k = 0; k < n; k++) {
        this.next();
        const w0 = ((k + (q % 2) * 0.5 + (hash3(q, k, seed, 625) - 0.5) * 0.3) / n) * TAU;
        const w1 = ((k + 1 + (q % 2) * 0.5 + (hash3(q, (k + 1) % n, seed, 625) - 0.5) * 0.3) / n) * TAU;
        const g = 0.007 / r;
        const p = out * (0.5 + hash3(q, k, seed, 626));
        const at = (a, rr, y) => [c[0] + Math.cos(a) * rr, y, c[2] + Math.sin(a) * rr];
        const c0 = list(q, k);
        const [a, b] = [w0 + g, w1 - g];
        const m = (a + b) / 2;
        const [lo, hi] = [ya + (q ? 0.005 : 0), yb - (last ? 0 : 0.005)];
        const [f0, f1] = [R(lo) + p, R(hi) + p];
        // Two flats to a stone, so that few stones still make a round wall.
        for (const [s, e] of [[a, m], [m, b]]) {
          this.face([at(s, f0, lo), at(e, f0, lo), at(e, f1, hi), at(s, f1, hi)], [Math.cos((s + e) / 2), 0, Math.sin((s + e) / 2)], c0, { rims: [1, e === b ? 1 : 0, 1, s === a ? 1 : 0], norms: [s, e, e, s].map((q2) => [Math.cos(q2), 0, Math.sin(q2)]) });
          const deep = last && inner ? inner : R(hi) - 0.01;
          this.face([at(s, f1, hi), at(e, f1, hi), at(e, deep, hi), at(s, deep, hi)], Y, c0, { rims: [1, e === b ? 1 : 0, last && inner ? 1 : 0, s === a ? 1 : 0] });
        }
        this.face([at(a, f0, lo), at(a, f1, hi), at(a, R(hi) - 0.01, hi), at(a, R(lo) - 0.01, lo)], [Math.sin(a), 0, -Math.cos(a)], c0, { tones: [0.8, 0.8, 0.6, 0.6] });
        this.face([at(b, f0, lo), at(b, f1, hi), at(b, R(hi) - 0.01, hi), at(b, R(lo) - 0.01, lo)], [-Math.sin(b), 0, Math.cos(b)], c0, { tones: [0.8, 0.8, 0.6, 0.6] });
      }
    }
    this.stuff = old;
    if (top && !inner) this.disc([c[0], y1, c[2]], 'y', r1, val(list(rows, 0)), { sides: n * 2, stuff });
    return this;
  }

  /* ------------------------------ roofs and cloth ------------------------------ */

  /**
   * Shingles, slates or thatch over a slope: A and B the ends of its eaves, C and D the ends of its ridge (C above B).
   * `row` is how much of each course shows, `wide` one tile, `thick` its butt. `color` is a list of shades or (row, k) => tone.
   */
  tiles(A, B, C, D, color, { row = 0.26, wide = 0.3, thick = 0.035, stuff = SKIN.CLAY, seed = this.seed, ragged = 0.02, gap = 0.006, round = false, sides = false, hole = null } = {}) {
    const slope = Math.max(len3(sub(D, A)), len3(sub(C, B)));
    const rows = Math.max(1, Math.round(slope / row));
    let out = unit(cross(sub(B, A), sub(D, A)));
    if (out[1] < 0) out = go([0, 0, 0], out, -1);
    const list = Array.isArray(color) ? (r, k) => color[Math.floor(hash3(r, k, seed, 630) * color.length)] : (r, k) => val(color, r, k);
    const old = [this.stuff, this.grain];
    this.stuff = stuff;
    // The boards they are nailed to, dark in every joint: without them daylight shows between one tile and the next.
    const bed = (t0, t1, a, b, r) => {
      const [p, q] = [t0, t1].map((t) => [lerp3(A, D, t), lerp3(B, C, t)].map((e) => go(e, out, -0.004)));
      this.next();
      this.face([lerp3(...p, a), lerp3(...p, b), lerp3(...q, b), lerp3(...q, a)], out, shade(list(r, 0), 0.42));
    };
    if (!hole) bed(0, 1, 0, 1, 0);
    for (let r = 0; r < rows; r++) {
      const [t0, t1] = [r / rows, Math.min(1, (r + 1.12) / rows)];
      const [l0, r0, l1, r1] = [lerp3(A, D, t0), lerp3(B, C, t0), lerp3(A, D, t1), lerp3(B, C, t1)];
      const W = Math.max(len3(sub(r0, l0)), 1e-4);
      const f = unit(sub(r0, l0));
      const down = unit(sub(l0, l1));
      this.grain = down;
      const n = Math.max(1, Math.round(W / wide));
      const cut = [0];
      for (let k = 1; k < n; k++) cut.push((k + (r % 2 ? 0.5 : 0) + (hash3(r, k, seed, 631) - 0.5) * 0.4) / (n + (r % 2 ? 0.5 : 0)));
      cut.push(1);
      for (let k = 0; k < n; k++) {
        const [a, b] = [cut[k], cut[k + 1]];
        if (hole && hole(lerp3(l0, r0, (a + b) / 2), r, k)) continue;
        if (hole) bed(t0, Math.min(1, (r + 1) / rows), a, b, r);
        this.next();
        const g = gap / 2 / W;
        const drop = (hash3(r, k, seed, 632) - 0.3) * ragged;
        const lift = thick * (0.8 + hash3(r, k, seed, 633) * 0.5);
        const c = list(r, k);
        const lo = (t) => go(go(lerp3(l0, r0, t), down, drop), out, lift);
        const hi = (t) => go(lerp3(l1, r1, t), out, thick * 0.12);
        const under = (t) => go(lerp3(l0, r0, t), down, drop * 0.6);
        const [p, q] = [lo(a + (k ? g : 0)), lo(b - (k < n - 1 ? g : 0))];
        const front = round ? [p, go(lerp3(p, q, 0.28), down, wide * 0.16), go(lerp3(p, q, 0.72), down, wide * 0.16), q] : [p, q];
        const top = [...front, hi(b), hi(a)];
        this.face(top, out, c, { rims: top.map((_, i) => (i < front.length - 1 ? CORNER : i === front.length - 1 || i === top.length - 1 ? JOINT : NONE)), tones: top.map((_, i) => (i < front.length ? 1.04 : 0.8)) });
        for (let i = 0; i < front.length - 1; i++) this.face([front[i], front[i + 1], go(front[i + 1], out, -lift), go(front[i], out, -lift)], down, shade(c, 0.86), { tones: [0.9, 0.9, 0.6, 0.6] });
        if (sides || k === 0) this.face([p, hi(a), lerp3(l1, r1, a), under(a)], go([0, 0, 0], f, -1), shade(c, 0.8));
        if (sides || k === n - 1) this.face([q, hi(b), lerp3(l1, r1, b), under(b)], f, shade(c, 0.8));
      }
    }
    [this.stuff, this.grain] = old;
    return this;
  }

  /**
   * Cloth over a grid of `nu` by `nv`: `at(i, j)` gives its corners, `color(i, j)` the tone of each cell. Rounded light, and a
   * back of its own, `thin` behind the front.
   */
  cloth(nu, nv, at, color, { stuff = SKIN.CLOTH, thin = 0.01, out = null, back = 0.72, seams = false, along = 'v' } = {}) {
    this.next();
    const P = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(at(i, j));
    const id = (i, j) => P[j * (nu + 1) + i];
    const N = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = sub(id(Math.min(nu, i + 1), j), id(Math.max(0, i - 1), j));
      const b = sub(id(i, Math.min(nv, j + 1)), id(i, Math.max(0, j - 1)));
      let n = cross(a, b);
      n = len3(n) < 1e-9 ? [0, 0, 1] : unit(n);
      N.push(n);
    }
    // Which side is the front?
    const m = N[Math.floor(N.length / 2)];
    const flip = out ? (dot(m, val(out)) < 0 ? -1 : 1) : 1;
    const [U, V] = [[0], [0]];
    for (let i = 1; i <= nu; i++) U.push(U[i - 1] + len3(sub(id(i, 0), id(i - 1, 0))));
    for (let j = 1; j <= nv; j++) V.push(V[j - 1] + len3(sub(id(0, j), id(0, j - 1))));
    const old = this.stuff;
    this.stuff = stuff;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const c = val(color, i, j);
      if (c == null) continue;
      const k = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const ps = k.map(([a, b]) => id(a, b));
      const ns = k.map(([a, b]) => go([0, 0, 0], N[b * (nu + 1) + a], flip));
      const uv = k.map(([a, b]) => (along === 'v' ? [V[b], U[a]] : [U[a], V[b]]));
      const side = (o) => (o == null ? CORNER : seams && o !== c ? JOINT : NONE);
      const cell = (a, b) => (a < 0 || b < 0 || a >= nu || b >= nv ? null : val(color, a, b));
      const rims = [side(cell(i, j - 1)), side(cell(i + 1, j)), side(cell(i, j + 1)), side(cell(i - 1, j))];
      const n = go(go([0, 0, 0], ns[0], 1), ns[2], 1);
      // A cell that is not flat is cut in two.
      const flat = Math.abs(dot(unit(cross(sub(ps[1], ps[0]), sub(ps[2], ps[0]))), sub(ps[3], ps[0]))) < 0.003;
      const cutUp = flat ? [[0, 1, 2, 3]] : [[0, 1, 2], [0, 2, 3]];
      for (const q of cutUp) {
        const r = q.length === 4 ? rims : q[1] === 1 ? [rims[0], rims[1], 0] : [0, rims[2], rims[3]];
        this.face(q.map((x) => ps[x]), n, c, { norms: q.map((x) => ns[x]), uv: q.map((x) => uv[x]), rims: r, end: false });
        if (thin) this.face(q.map((x) => go(ps[x], ns[x], -thin)), go([0, 0, 0], n, -1), shade(c, back), { norms: q.map((x) => go([0, 0, 0], ns[x], -1)), uv: q.map((x) => uv[x]), rims: r, end: false });
      }
    }
    this.stuff = old;
    return this;
  }

  /* ------------------------------ odd lumps ------------------------------ */

  /** A broken stone, a sack, a coal: Cutter's lump with worn edges, of the stuff in hand. */
  chunk(c, r, color, { stuff = this.stuff, ...o } = {}) {
    this.next();
    const old = [this.stuff, this.grain];
    this.stuff = stuff;
    this.worn = true;
    this.lump(c, r, color, { foot: 0.8, ...o });
    this.worn = false;
    [this.stuff, this.grain] = old;
    return this;
  }

  /** Raised letters: `glyphs[ch]` lists rows of X and dots. (o) is the lower left corner, `u` along the line, `v` up. */
  letters(text, glyphs, o, u, v, px, color, { deep = 0.03, space = 1, stuff = SKIN.WOOD } = {}) {
    const n = unit(cross(u, v));
    let x = 0;
    for (const ch of text) {
      const g = glyphs[ch];
      if (!g) {
        x += 3;
        continue;
      }
      const H = g.length;
      const W = g[0].length;
      const used = new Set();
      for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) {
        if (g[r][q] !== 'X' || used.has(r * 32 + q)) continue;
        // The longest stroke from here, along or down.
        let a = 1;
        while (q + a < W && g[r][q + a] === 'X' && !used.has(r * 32 + q + a)) a++;
        let b = 1;
        while (r + b < H && g[r + b][q] === 'X' && !used.has((r + b) * 32 + q)) b++;
        if (a >= b) b = 1;
        else a = 1;
        for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) used.add((r + j) * 32 + q + i);
        const at = (i, j, d) => go(go(go(o, u, (x + i) * px), v, (H - j) * px), n, d);
        this.next();
        const old = [this.stuff, this.grain];
        this.stuff = stuff;
        this.grain = a >= b ? u : v;
        this.hexa([at(q, r + b, 0), at(q + a, r + b, 0), at(q + a, r, 0), at(q, r, 0), at(q, r + b, deep), at(q + a, r + b, deep), at(q + a, r, deep), at(q, r, deep)], color, { skip: 'n' });
        [this.stuff, this.grain] = old;
      }
      x += W + space;
    }
    return this;
  }

  get empty() {
    return !this.p.length;
  }

  part(kind = 'solid') {
    const g = new THREE.BufferGeometry();
    const n = this.p.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (kind === 'solid') {
      g.setAttribute('aSkin', new THREE.Float32BufferAttribute(this.s, 3));
      g.setAttribute('aRim', new THREE.BufferAttribute(Int16Array.from(this.r, (v) => Math.round(v * 32767)), 4, true));
    }
    // The finest leaves come last: only plants near the hunter draw them (leafRing.js).
    const order = this.f.length ? this.i.concat(this.f) : this.i;
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? Uint32Array.from(order) : Uint16Array.from(order), 1));
    if (this.f.length) g.userData.core = this.i.length;
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return { geo: g, kind };
  }
}

/** How far p lies from the line through a and b. */
function away(p, a, b) {
  const d = sub(b, a);
  const l = len3(d);
  if (l < 1e-9) return 99;
  return len3(cross(sub(p, a), d)) / l;
}

const lins = new Map();
const tint = new THREE.Color();
function linear(hex) {
  let v = lins.get(hex);
  if (!v) {
    tint.setHex(hex);
    v = [tint.r, tint.g, tint.b];
    if (lins.size > 4000) lins.clear();
    lins.set(hex, v);
  }
  return v;
}

/** The parts of a piece: what is solid, what glows, and what is lit from within (a window). */
export const pieces = (S, G = null, W = null) => [
  ...(S && !S.empty ? [S.part()] : []),
  ...(G && !G.empty ? [G.part('glow')] : []),
  ...(W && !W.empty ? [W.part('window')] : []),
];

export { SKIN, mid, mix, shade };
