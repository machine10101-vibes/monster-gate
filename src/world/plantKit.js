import * as THREE from 'three';
import { mix, shade } from '../engine/voxel.js';

/**
 * Shared building blocks for the world's smaller plants: stems, blades of grass that bend over, leaves with a rib down
 * the middle, fronds and petals. Each is a run of slim flat-shaded blocks laid along a curve, stepped in width like
 * drawn pixels, so a plant keeps the look of the voxel world at the drawing cost of a few boxes.
 *
 * Everything is in world units, on the `PX` grid of the ground's own texels. Nothing here is random: a plant takes its
 * choices from its own seeded RNG, so every player sees the same one.
 */

/** One texel of the ground: the smallest step a plant is drawn in. */
export const PX = 0.0625;

const linear = new THREE.Color();
const lins = new Map();
export const lin = (hex) => {
  let v = lins.get(hex);
  if (!v) {
    linear.setHex(hex);
    v = [linear.r, linear.g, linear.b];
    if (lins.size > 4000) lins.clear();
    lins.set(hex, v);
  }
  return v;
};

const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const at3 = (v, t) => (typeof v === 'function' ? v(t) : v);

/** Collects the pieces of a plant into one coloured geometry. */
export class Sprout {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.i = [];
    /** The finest leaves, which only plants near the hunter draw (leafRing.js). While `fine` is set, pieces go here. */
    this.f = [];
    this.fine = false;
  }

  quad(a, b, c, d, n, color, tones) {
    const [r, g, bl] = lin(color);
    const base = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) {
      this.n.push(n[0], n[1], n[2]);
      this.c.push(r * tones[k], g * tones[k], bl * tones[k]);
    }
    (this.fine ? this.f : this.i).push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  tri(a, b, c, n, color, tones) {
    const [r, g, bl] = lin(color);
    const base = this.p.length / 3;
    this.p.push(...a, ...b, ...c);
    for (let k = 0; k < 3; k++) {
      this.n.push(n[0], n[1], n[2]);
      this.c.push(r * tones[k], g * tones[k], bl * tones[k]);
    }
    (this.fine ? this.f : this.i).push(base, base + 1, base + 2);
  }

  /** A face that runs to a point of another colour: `a` and `b` its foot in `color`, `t` its tip. */
  tip(a, b, t, n, color, end, tone) {
    const base = this.p.length / 3;
    const [lo, hi] = [lin(color).map((c) => c * tone), lin(end)];
    this.p.push(...a, ...b, ...t);
    this.n.push(...n, ...n, ...n);
    this.c.push(...lo, ...lo, ...hi);
    (this.fine ? this.f : this.i).push(base, base + 1, base + 2);
  }

  /** A flat face with any number of corners, in order round it; one tone to a corner. */
  poly(points, n, color, tones) {
    const [r, g, bl] = lin(color);
    const base = this.p.length / 3;
    points.forEach((v, k) => {
      this.p.push(v[0], v[1], v[2]);
      this.n.push(n[0], n[1], n[2]);
      this.c.push(r * tones[k], g * tones[k], bl * tones[k]);
    });
    const to = this.fine ? this.f : this.i;
    for (let k = 1; k < points.length - 1; k++) to.push(base, base + k, base + k + 1);
  }

  /** A box centred on (x, z) from y0 to y1, `w` by `d`, turned by `yaw` and leaning (lx, lz) at its top. Its foot is shaded. */
  add(x, z, y0, y1, w, d, color, { yaw = 0, lx = 0, lz = 0, foot = 0.62, cap = true } = {}) {
    const co = Math.cos(yaw);
    const si = Math.sin(yaw);
    const at = (sx, sz, top) => {
      const px = (sx * w) / 2;
      const pz = (sz * d) / 2;
      return [x + px * co + pz * si + (top ? lx : 0), top ? y1 : y0, z - px * si + pz * co + (top ? lz : 0)];
    };
    const tones = [foot, foot, 1, 1];
    this.quad(at(-1, 1, false), at(1, 1, false), at(1, 1, true), at(-1, 1, true), [si, 0, co], color, tones);
    this.quad(at(1, -1, false), at(-1, -1, false), at(-1, -1, true), at(1, -1, true), [-si, 0, -co], color, tones);
    this.quad(at(1, 1, false), at(1, -1, false), at(1, -1, true), at(1, 1, true), [co, 0, -si], color, tones);
    this.quad(at(-1, -1, false), at(-1, 1, false), at(-1, 1, true), at(-1, -1, true), [-co, 0, si], color, tones);
    if (cap) this.quad(at(-1, 1, true), at(1, 1, true), at(1, -1, true), at(-1, -1, true), [0, 1, 0], color, [1.08, 1.08, 1.08, 1.08]);
    return this;
  }

  /**
   * A leaf, a blade of grass or a petal (`point` cuts it to a leaf's outline, one-sided): it leaves `at` heading `yaw`, rising at `up` radians and bending to `down`
   * by its tip over `len` units. `w` lists its width at each step; `color(t)` tones it from root (0) to tip (1).
   * `fold` lifts the two halves into a shallow V about the rib, `roll` tips it onto one side, `dark` shades the underside.
   * A leaf is thin enough for light to come through it, so it is lit more as part of the plant than by its own tilt:
   * `soft` says how far its light leans to the open sky. `under: false` leaves the underside out, for leaves that lie on
   * a solid crown. Returns the tip.
   */
  leaf({ at, yaw, up = 0.9, down = 0.2, len, w, color, fold = 0, roll = 0, turn = 0, dark = 0.62, rib = null, curve = 1, soft = 0.62, under = true, point = false }) {
    const n = w.length;
    let [x, y, z] = at;
    for (let k = 0; k < n; k++) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      const pitch = up + (down - up) * ((k + 0.5) / n) ** curve;
      const a = yaw + turn * ((k + 0.5) / n);
      const cp = Math.cos(pitch);
      const f = [Math.cos(a) * cp, Math.sin(pitch), Math.sin(a) * cp];
      const step = len / n;
      const nx = x + f[0] * step;
      const ny = y + f[1] * step;
      const nz = z + f[2] * step;
      // Across the leaf, and out of its face.
      const s0 = [-Math.sin(a), 0, Math.cos(a)];
      const u0 = [-Math.cos(a) * Math.sin(pitch), cp, -Math.sin(a) * Math.sin(pitch)];
      const cr = Math.cos(roll);
      const sr = Math.sin(roll);
      const side = [0, 1, 2].map((q) => s0[q] * cr + u0[q] * sr);
      const face = [0, 1, 2].map((q) => u0[q] * cr - s0[q] * sr);
      const half = w[k] / 2;
      const c = at3(color, (t0 + t1) / 2);
      if (point) {
        // Cut to a leaf's outline: each step runs from its own width to the next one's, the last to a point.
        const h1 = k + 1 < n ? w[k + 1] / 2 : 0;
        const lit = norm([face[0] * (1 - soft), face[1] * (1 - soft) + soft * (Math.sign(face[1]) || 1), face[2] * (1 - soft)]);
        const a0 = side.map((v, q) => [x, y, z][q] - v * half);
        const b0 = side.map((v, q) => [x, y, z][q] + v * half);
        const a1 = side.map((v, q) => [nx, ny, nz][q] - v * h1);
        const b1 = side.map((v, q) => [nx, ny, nz][q] + v * h1);
        const lo = 0.82 + 0.18 * t0;
        const hi = 0.82 + 0.18 * t1;
        if (h1) this.quad(a0, b0, b1, a1, lit, c, [lo, lo, hi, hi]);
        else this.tri(a0, b0, a1, lit, c, [lo, lo, hi]);
        x = nx;
        y = ny;
        z = nz;
        continue;
      }
      const sheets = fold ? [-1, 1] : [0];
      for (const sg of sheets) {
        const cf = Math.cos(fold);
        const sf = Math.sin(fold);
        // A folded half runs from the rib outward and up; a flat sheet runs from edge to edge.
        const e = sg ? [0, 1, 2].map((q) => (side[q] * sg * cf + face[q] * sf) * half) : side.map((v) => v * half);
        const i0 = sg ? [0, 0, 0] : side.map((v) => -v * half);
        const nn = sg ? [0, 1, 2].map((q) => face[q] * cf - side[q] * sg * sf) : face;
        const A = [x + i0[0], y + i0[1], z + i0[2]];
        const B = [x + e[0], y + e[1], z + e[2]];
        const C = [nx + e[0], ny + e[1], nz + e[2]];
        const D = [nx + i0[0], ny + i0[1], nz + i0[2]];
        const tone = 0.82 + 0.18 * t0;
        const tone1 = 0.82 + 0.18 * t1;
        // Edges catch the light, the rib lies in the fold.
        const inn = sg && rib != null ? rib : 1;
        const top = [tone * inn, tone, tone1, tone1 * inn];
        const bot = [dark * tone * inn, dark * tone1 * inn, dark * tone1, dark * tone];
        const up1 = Math.sign(nn[1]) || 1;
        const lit = norm([nn[0] * (1 - soft), nn[1] * (1 - soft) + soft * up1, nn[2] * (1 - soft)]);
        const back = norm([-nn[0] * (1 - soft), -nn[1] * (1 - soft) + soft * 0.35 * up1, -nn[2] * (1 - soft)]);
        // The underside lies a hair below the face, so neither shades the other.
        const u = (v) => [v[0] - nn[0] * 0.008, v[1] - nn[1] * 0.008, v[2] - nn[2] * 0.008];
        if (sg >= 0) {
          this.quad(A, B, C, D, lit, c, top);
          if (under) this.quad(u(A), u(D), u(C), u(B), back, c, bot);
        } else {
          this.quad(A, D, C, B, lit, c, [top[0], top[3], top[2], top[1]]);
          if (under) this.quad(u(A), u(B), u(C), u(D), back, c, [bot[0], bot[3], bot[2], bot[1]]);
        }
      }
      x = nx;
      y = ny;
      z = nz;
    }
    return [x, y, z];
  }

  /** A stem of `n` boxes through `pts`, `w` thick at the root and `w1` at the tip. */
  stem(pts, w, color, { w1 = w, yaw = 0.4, foot = 0.6 } = {}) {
    const n = pts.length - 1;
    for (let k = 0; k < n; k++) {
      const a = pts[k];
      const b = pts[k + 1];
      const t = k / n;
      const ww = w + (w1 - w) * t;
      this.add(a[0], a[2], a[1], b[1], ww, ww, at3(color, (k + 0.5) / n), { yaw, lx: b[0] - a[0], lz: b[2] - a[2], foot: k ? 0.9 : foot, cap: k === n - 1 });
    }
    return pts[n];
  }

  /** A round flower head: `petals` leaves about (x, y, z), held at `up` and curling to `down`, round a `heart`. */
  bloom(x, y, z, { petals = 6, len, w, color, heart, up = 0.35, down = -0.1, yaw = 0, hw = PX * 1.2, hh = PX * 0.8, tilt = 0 }) {
    for (let k = 0; k < petals; k++) {
      const a = yaw + (k / petals) * Math.PI * 2;
      this.leaf({ at: [x, y, z], yaw: a, up: up + Math.cos(a - yaw) * tilt, down: down + Math.cos(a - yaw) * tilt, len, w, color: typeof color === 'function' ? color : (t) => shade(color, 0.86 + t * 0.2), dark: 0.78 });
    }
    if (heart != null) this.add(x, z, y - PX * 0.15, y + hh, hw, hw, heart, { yaw: yaw + 0.4, foot: 0.8 });
  }

  /**
   * A crystal, a thorn or a splinter: a prism of `sides` faces from `at` along `dir`, `r` thick at its root and drawing in
   * a little to its shoulder, then to a point. Its faces take the light in turn, so it reads as cut. Returns the point.
   */
  prism(at, dir, len, r, color, { sides = 5, shoulder = 0.74, neck = 0.86, turn = 0, tip = null, foot = 0.7 } = {}) {
    const f = norm(dir);
    const a = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = norm([f[1] * a[2] - f[2] * a[1], f[2] * a[0] - f[0] * a[2], f[0] * a[1] - f[1] * a[0]]);
    const v = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
    const ring = (d, rr) => Array.from({ length: sides }, (_, k) => {
      const q = turn + (k / sides) * Math.PI * 2;
      return [0, 1, 2].map((i) => at[i] + f[i] * d + (u[i] * Math.cos(q) + v[i] * Math.sin(q)) * rr);
    });
    const A = ring(0, r);
    const B = ring(len * shoulder, r * neck);
    const T = [0, 1, 2].map((i) => at[i] + f[i] * len);
    const c1 = tip ?? shade(color, 1.25);
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      const q = turn + ((k + 0.5) / sides) * Math.PI * 2;
      const n = [0, 1, 2].map((i) => u[i] * Math.cos(q) + v[i] * Math.sin(q));
      const facet = k % 2 ? 0.88 : 1.06;
      this.quad(A[k], A[j], B[j], B[k], n, color, [foot * facet, foot * facet, facet, facet]);
      const nt = norm([0, 1, 2].map((i) => n[i] * 0.8 + f[i] * 0.6));
      this.tip(B[k], B[j], T, nt, color, c1, facet);
    }
    return T;
  }

  /** A round bud or floret: `prism` widest at its middle, `r` at the waist, with a tip only a little paler than its sides. */
  bud(at, dir, len, r, color, { sides = 5, turn = 0, foot = 0.74 } = {}) {
    return this.prism(at, dir, len, r * 0.66, color, { sides, shoulder: 0.52, neck: 1.5, turn, tip: shade(color, 1.1), foot });
  }

  /** A bell hung by its crown at `at` with its mouth along `dir`: `r` wide at the waist, its lobes flared and pointed. */
  bell(at, dir, len, r, color, { sides = 4, turn = 0, flare = 1.5 } = {}) {
    const f = norm(dir);
    const a = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = norm([f[1] * a[2] - f[2] * a[1], f[2] * a[0] - f[0] * a[2], f[0] * a[1] - f[1] * a[0]]);
    const v = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
    const point = (k, d, rr) => {
      const q = turn + (k / sides) * Math.PI * 2;
      return [0, 1, 2].map((i) => at[i] + f[i] * d + (u[i] * Math.cos(q) + v[i] * Math.sin(q)) * rr);
    };
    const crown = [];
    for (let k = 0; k < sides; k++) {
      const [A, B] = [point(k, 0, r * 0.6), point(k + 1, 0, r * 0.6)];
      const [C, D] = [point(k, len * 0.66, r), point(k + 1, len * 0.66, r)];
      const q = turn + ((k + 0.5) / sides) * Math.PI * 2;
      const n = [0, 1, 2].map((i) => u[i] * Math.cos(q) + v[i] * Math.sin(q));
      const facet = k % 2 ? 0.9 : 1.06;
      // Wound from the mouth up, as `prism` is from its root.
      this.quad(D, C, A, B, n, color, [facet, facet, facet * 0.8, facet * 0.8]);
      this.tip(C, D, point(k + 0.5, len, r * flare), norm(n.map((c, i) => c + f[i] * -0.3)), color, shade(color, 1.22), facet);
      crown.push(A);
    }
    this.poly(crown.reverse(), f.map((c) => -c), color, crown.map(() => 0.84));
    return this;
  }

  /** A round head of small florets: `r` wide and `h` high over (x, y, z), its facets in turn the one colour and the other. */
  globe(x, y, z, r, h, colors, { sides = 6, turn = 0 } = {}) {
    const ring = (k, half, rr, yy) => {
      const q = turn + ((k + half) / sides) * Math.PI * 2;
      return [x + Math.cos(q) * rr, y + h * yy, z + Math.sin(q) * rr];
    };
    const top = [x, y + h, z];
    const face = (a, b, c, n, low, tone) => {
      const m = [0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3);
      this.tri(a, b, c, norm([(m[0] - x) / r, ((m[1] - y) / h - 0.42) * 1.5, (m[2] - z) / r]), colors[n % colors.length], [low * tone, low * tone, tone]);
    };
    for (let k = 0; k < sides; k++) {
      const [a, b] = [ring(k, 0, r * 0.5, 0), ring(k + 1, 0, r * 0.5, 0)];
      const [c, d] = [ring(k, 0.5, r, 0.4), ring(k + 1, 0.5, r, 0.4)];
      const [e, f] = [ring(k + 1, 0, r * 0.7, 0.8), ring(k + 2, 0, r * 0.7, 0.8)];
      face(b, a, c, k, 0.62, 0.86);
      face(c, d, b, k + 1, 0.9, 0.8);
      face(d, c, e, k, 0.86, 1.06);
      face(e, f, d, k + 1, 1, 0.94);
      face(f, e, top, k, 0.96, 1.14);
    }
    return this;
  }

  get empty() {
    return this.p.length === 0;
  }

  part(kind = 'solid') {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i.concat(this.f));
    if (this.f.length) g.userData.core = this.i.length;
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return { geo: g, kind };
  }
}

/**
 * Joins the parts of one kind into one, so a plant made of several grids and leaves is still one draw. Its finest
 * leaves stay last in the index: `userData.core` is where they start.
 */
export function join(parts) {
  const out = [];
  for (const kind of new Set(parts.map((p) => p.kind))) {
    const geos = parts.filter((p) => p.kind === kind).map((p) => p.geo);
    if (geos.length === 1) {
      out.push({ geo: geos[0], kind });
      continue;
    }
    let nv = 0;
    let ni = 0;
    for (const g of geos) {
      nv += g.attributes.position.count;
      ni += g.index.count;
    }
    const geo = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) {
      const all = new Float32Array(nv * 3);
      let at = 0;
      for (const g of geos) {
        all.set(g.attributes[name].array.subarray(0, g.attributes.position.count * 3), at);
        at += g.attributes.position.count * 3;
      }
      geo.setAttribute(name, new THREE.BufferAttribute(all, 3));
    }
    // What each face is made of and its worn sides (engine/skins.js): plain where a part does not say.
    if (geos.some((g) => g.attributes.aSkin)) {
      const skin = new Float32Array(nv * 3);
      const rim = new Int16Array(nv * 4).fill(32767);
      let v = 0;
      for (const g of geos) {
        if (g.attributes.aSkin) {
          skin.set(g.attributes.aSkin.array, v * 3);
          rim.set(g.attributes.aRim.array, v * 4);
        }
        v += g.attributes.position.count;
      }
      geo.setAttribute('aSkin', new THREE.BufferAttribute(skin, 3));
      geo.setAttribute('aRim', new THREE.BufferAttribute(rim, 4, true));
    }
    const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let at = 0;
    const copy = (from) => {
      let base = 0;
      for (const g of geos) {
        const src = g.index.array;
        const core = g.userData.core ?? g.index.count;
        for (let i = from ? core : 0; i < (from ? g.index.count : core); i++) index[at++] = src[i] + base;
        base += g.attributes.position.count;
      }
    };
    copy(0);
    const core = at;
    copy(1);
    if (core < ni) geo.userData.core = core;
    for (const g of geos) g.dispose();
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    out.push({ geo, kind });
  }
  return out;
}

/** A tone that runs from the root's colour to the tip's. */
export const fade = (lo, hi, k = 1) => (t) => mix(lo, hi, Math.min(1, t * k));
