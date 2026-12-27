import { hash3, shade } from '../engine/voxel.js';
import { Joiner, SKIN, pieces } from './joinery.js';
import { cross, go, lerp3, sub, unit } from './cutKit.js';
import { IRON_C, IRON_DARK } from './furnish.js';

/**
 * Houses built the way houses are: a footing of laid stone, a timber frame filled with boards or daub, shingled or
 * thatched slopes over rafters, framed windows with shutters and flower boxes, plank doors on iron straps, a stone
 * chimney. The parts (`Wall`, `gable`, `slope`, `door`, `windowSet`, `chimney`, `signBoard`) also serve the other towns.
 */

const UP = [0, 1, 0];
export const FRAME = 0x4a2f1c;
export const STONES = [0x8a8f96, 0x9aa0a6, 0x7c8288, 0xa6a39a];
const EDGE = [1, 1, 1, 1];

/** A wall as a field to work on: `o` its lower corner, `u` along it (its outside is to the right of up), `len` long. */
export class Wall {
  constructor(o, u, len) {
    this.o = o;
    this.u = unit(u);
    this.n = unit(cross(this.u, UP));
    this.len = len;
    this.holes = [];
  }

  /** A point `l` along, `y` up and `d` before the wall. */
  at(l, y, d = 0) {
    return go(go(go(this.o, this.u, l), UP, y), this.n, d);
  }

  /** Leave a door or a window open. */
  hole(l0, y0, l1, y1) {
    this.holes.push([l0, y0, l1, y1]);
    return this;
  }

  /** What is left of a course from y0 to y1 between the holes, each as [l0, l1, y0, y1]. */
  course(y0, y1) {
    const cut = [y0, y1];
    for (const h of this.holes) for (const y of [h[1], h[3]]) if (y > y0 + 0.01 && y < y1 - 0.01) cut.push(y);
    cut.sort((a, b) => a - b);
    const out = [];
    for (let k = 1; k < cut.length; k++) {
      const [a, b] = [cut[k - 1], cut[k]];
      let from = [[0, this.len]];
      for (const h of this.holes) {
        if (h[3] <= a + 0.005 || h[1] >= b - 0.005) continue;
        from = from.flatMap(([l, r]) => (h[2] <= l || h[0] >= r ? [[l, r]] : [[l, h[0]], [h[2], r]].filter(([p, q]) => q - p > 0.02)));
      }
      for (const [l, r] of from) out.push([l, r, a, b]);
    }
    return out;
  }
}

/** The four walls round a block of w by d, from height y. */
export const fourWalls = (w, d, y = 0, cx = 0, cz = 0) => ({
  front: new Wall([cx - w / 2, y, cz + d / 2], [1, 0, 0], w),
  back: new Wall([cx + w / 2, y, cz - d / 2], [-1, 0, 0], w),
  right: new Wall([cx + w / 2, y, cz + d / 2], [0, 0, -1], d),
  left: new Wall([cx - w / 2, y, cz - d / 2], [0, 0, 1], d),
});

/** Lapped boards along a wall from y0 to y1, `row` showing of each; long courses are pieced from several boards. */
export function clad(K, wall, y0, y1, color, { row = 0.24, thick = 0.035, long = 2.6, stuff = SKIN.WOOD, seed = 1, shape = null } = {}) {
  const n = Math.max(1, Math.round((y1 - y0) / row));
  const h = (y1 - y0) / n;
  for (let r = 0; r < n; r++) {
    for (const [l0, l1, a, b] of wall.course(y0 + r * h, y0 + (r + 1) * h)) {
      const s0 = shape ? Math.max(l0, shape(a, 0)) : l0;
      const s1 = shape ? Math.min(l1, shape(a, 1)) : l1;
      if (s1 - s0 < 0.03) continue;
      const m = Math.max(1, Math.round((s1 - s0) / long));
      const cut = Array.from({ length: m + 1 }, (_, k) => (k === 0 ? 0 : k === m ? 1 : (k + (hash3(r, k, seed, 660) - 0.5) * 0.6) / m));
      for (let k = 0; k < m; k++) {
        K.next();
        const [p, q] = [s0 + (s1 - s0) * cut[k], s0 + (s1 - s0) * cut[k + 1]];
        const [P, Q] = shape ? [Math.max(p, shape(b, 0)), Math.min(q, shape(b, 1))] : [p, q];
        const low = thick * (b - a < h * 0.8 ? 0.8 : 1);
        const c = shade(color, 0.94 + hash3(r, k, seed, 661) * 0.13);
        K.of(stuff, wall.u);
        if (Q > P + 0.01) K.face([wall.at(p, a, low), wall.at(q, a, low), wall.at(Q, b, low * 0.35), wall.at(P, b, low * 0.35)], wall.n, c, { rims: [1, m > 1 && k < m - 1 ? -1 : 0, -1, m > 1 && k ? -1 : 0] });
        else K.face([wall.at(p, a, low), wall.at(q, a, low), wall.at((p + q) / 2, b, low * 0.35)], wall.n, c, { rims: [1, 0, 0] });
        K.face([wall.at(p, a, low), wall.at(q, a, low), wall.at(q, a, 0), wall.at(p, a, 0)], [0, -1, 0], shade(c, 0.6));
      }
    }
  }
  K.of();
}

/** Daub or dressed stone in one skin from y0 to y1. */
export function plaster(K, wall, y0, y1, color, { stuff = SKIN.PLASTER, out = 0.004, shape = null } = {}) {
  K.next();
  K.of(stuff);
  const ys = [y0, y1, ...wall.holes.flatMap((h) => [h[1], h[3]]).filter((y) => y > y0 && y < y1)].sort((a, b) => a - b);
  for (let k = 1; k < ys.length; k++) for (const [l0, l1, a, b] of wall.course(ys[k - 1], ys[k])) {
    const q = shape ? [Math.max(l0, shape(a, 0)), Math.min(l1, shape(a, 1)), Math.min(l1, shape(b, 1)), Math.max(l0, shape(b, 0))] : [l0, l1, l1, l0];
    const pts = [wall.at(q[0], a, out), wall.at(q[1], a, out), wall.at(q[2], b, out), wall.at(q[3], b, out)];
    K.face(q[2] - q[3] < 0.02 ? pts.slice(0, 3) : pts, wall.n, color);
  }
  K.of();
}

/** Laid stone along a wall from y0 to y1, open where the wall is. */
export function laid(K, wall, y0, y1, color = STONES, o = {}) {
  const holes = wall.holes.filter((h) => h[3] > y0 && h[1] < y1);
  K.stones(wall.at(0, y0), go([0, 0, 0], wall.u, wall.len), [0, y1 - y0, 0], color, { mortar: 0x57534c, ...o, hole: holes.length ? (a, b, c, d) => holes.some((h) => c > h[0] + 0.02 && a < h[2] - 0.02 && y0 + d > h[1] + 0.02 && y0 + b < h[3] - 0.02) : null });
}

/** A squared timber lying on a wall between two of its points, standing `out` before it. */
export function timber(K, wall, a, b, w = 0.22, out = 0.05, color = FRAME) {
  K.next();
  const d = unit([b[0] - a[0], b[1] - a[1], 0]);
  const s = [-d[1] * (w / 2), d[0] * (w / 2)];
  const P = [[a[0] + s[0], a[1] + s[1]], [a[0] - s[0], a[1] - s[1]], [b[0] - s[0], b[1] - s[1]], [b[0] + s[0], b[1] + s[1]]];
  K.of(SKIN.WOOD, sub(wall.at(b[0], b[1]), wall.at(a[0], a[1])));
  const F = P.map(([l, y]) => wall.at(l, y, out));
  const B = P.map(([l, y]) => wall.at(l, y, -0.01));
  K.face(F, wall.n, color, { rims: EDGE });
  const m = P.reduce((q, p) => [q[0] + p[0] / 4, q[1] + p[1] / 4], [0, 0]);
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    const o = sub(wall.at((P[k][0] + P[j][0]) / 2, (P[k][1] + P[j][1]) / 2), wall.at(m[0], m[1]));
    K.face([F[k], F[j], B[j], B[k]], o, shade(color, 0.9), { end: false });
  }
  K.of();
}

/** A corner post seen from both sides, standing `out` before the walls. */
export function post(K, x, z, y0, y1, w = 0.26, color = FRAME) {
  K.of(SKIN.WOOD).box(x - w / 2, y0, z - w / 2, x + w / 2, y1, z + w / 2, color, { grain: 'y', skip: 'nf' });
  K.of();
}

const FLOWERS = [0xff6f91, 0xffd23f, 0xfff4f4, 0xb678f0, 0xff8a4a];

/** A trough of flowers with its lower back edge at [l, y] on the wall. */
export function flowerBox(K, wall, l0, l1, y, { wood = 0x7a4e2c, seed = 1, deep = 0.22, high = 0.18 } = {}) {
  const P = (l, yy, d) => wall.at(l, yy, d);
  K.next();
  K.of(SKIN.WOOD, wall.u);
  K.hexa([P(l0, y, 0.02), P(l1, y, 0.02), P(l1, y, deep), P(l0, y, deep), P(l0, y + high, 0.02), P(l1, y + high, 0.02), P(l1, y + high, deep + 0.03), P(l0, y + high, deep + 0.03)], wood, { skip: 'f' });
  K.of(SKIN.EARTH).face([P(l0, y + high * 0.86, 0.02), P(l1, y + high * 0.86, 0.02), P(l1, y + high * 0.86, deep + 0.02), P(l0, y + high * 0.86, deep + 0.02)], UP, 0x4a3524);
  K.of(SKIN.LEAF);
  const n = Math.max(4, Math.round((l1 - l0) / 0.12));
  for (let k = 0; k < n; k++) {
    const q = (i) => hash3(k, i, seed, 662);
    const l = l0 + 0.05 + ((k + 0.5) / n) * (l1 - l0 - 0.1);
    const d = 0.07 + q(1) * (deep - 0.1);
    const h = high + 0.07 + q(2) * 0.12;
    const c = P(l, y + h, d);
    const g = [0x4f9a44, 0x3f8a3c, 0x66aa4a][k % 3];
    // A tuft of leaves with a flower standing in it, or trailing over the front.
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + q(3) * 6;
      const e = P(l + Math.cos(a) * 0.1, y + h - 0.03 + (i % 2) * 0.05, d + Math.sin(a) * 0.09);
      const b = P(l, y + high * 0.8, d);
      const s = go([0, 0, 0], unit(cross(sub(e, b), wall.n)), 0.035);
      K.face([b, go(lerp3(b, e, 0.6), s, 1), e, go(lerp3(b, e, 0.6), s, -1)], [wall.n[0] * 0.6, 1, wall.n[2] * 0.6], shade(g, 0.9 + i * 0.1));
    }
    if (q(4) > 0.28) K.orb(c, 0.042 + q(5) * 0.02, FLOWERS[Math.floor(q(6) * FLOWERS.length)], { rows: 3, sides: 5 });
    if (q(7) > 0.6) {
      const e = P(l, y - 0.02 - q(8) * 0.1, deep + 0.07);
      K.face([P(l - 0.03, y + high, deep), P(l + 0.03, y + high, deep), e], wall.n, g);
    }
  }
  K.of();
}

/**
 * A window: a frame and sill standing out of the wall, glass lit from within set back in it, bars across, a shutter to each
 * side and flowers below. (l, y) is the lower left corner of its glass. `form` 'arch' gives it a round head.
 */
export function windowSet(K, W, wall, l, y, w, h, { frame = 0x3a2415, shutters = null, flowers = false, glass = 0xffc866, seed = 1, cross: bars = [1, 1], sill = true, deep = 0.09, wood = 0x7a4e2c, trim = 0.1 } = {}) {
  W.next();
  W.of(SKIN.BARE).face([wall.at(l, y, -deep), wall.at(l + w, y, -deep), wall.at(l + w, y + h, -deep), wall.at(l, y + h, -deep)], wall.n, glass);
  // The reveal: the wall's thickness round the glass.
  K.next();
  K.of(SKIN.WOOD);
  const R = [[l, y], [l + w, y], [l + w, y + h], [l, y + h]];
  for (let k = 0; k < 4; k++) {
    const [a, b] = [R[k], R[(k + 1) % 4]];
    const m = wall.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    K.face([wall.at(...a, 0.04), wall.at(...b, 0.04), wall.at(...b, -deep), wall.at(...a, -deep)], sub(wall.at(l + w / 2, y + h / 2), m), shade(frame, 0.8), { end: false });
  }
  const t = trim;
  timber(K, wall, [l - t / 2, y - t], [l - t / 2, y + h + t], t, 0.07, frame);
  timber(K, wall, [l + w + t / 2, y - t], [l + w + t / 2, y + h + t], t, 0.07, frame);
  timber(K, wall, [l - t * 1.5, y + h + t / 2], [l + w + t * 1.5, y + h + t / 2], t, 0.09, frame);
  if (sill) {
    K.next();
    K.of(SKIN.WOOD, wall.u);
    const S = (a, yy, d) => wall.at(a, yy, d);
    K.hexa([S(l - t * 1.4, y - t, 0), S(l + w + t * 1.4, y - t, 0), S(l + w + t * 1.4, y - t, 0.13), S(l - t * 1.4, y - t, 0.13), S(l - t * 1.4, y, 0), S(l + w + t * 1.4, y, 0), S(l + w + t * 1.4, y - 0.02, 0.15), S(l - t * 1.4, y - 0.02, 0.15)], shade(frame, 1.25));
  }
  const thin = 0.045;
  for (let k = 1; k <= bars[0]; k++) timber(K, wall, [l + (w * k) / (bars[0] + 1), y], [l + (w * k) / (bars[0] + 1), y + h], thin, -deep + 0.045, frame);
  for (let k = 1; k <= bars[1]; k++) timber(K, wall, [l, y + (h * k) / (bars[1] + 1)], [l + w, y + (h * k) / (bars[1] + 1)], thin, -deep + 0.05, frame);
  if (shutters != null) {
    const sw = Math.min(0.42, w * 0.42);
    for (const s of [0, 1]) {
      const a = s ? l + w + t + 0.02 : l - t - 0.02 - sw;
      const [b0, b1] = [y - t * 0.6, y + h + t * 0.6];
      // Open, and leaning a little off the wall at its free edge.
      const D = (q) => 0.03 + (s ? q : 1 - q) * 0.05;
      const P = (q, yy, d) => wall.at(a + sw * q, yy, D(q) + d);
      K.next();
      K.of(SKIN.WOOD, UP);
      const n = 3;
      for (let k = 0; k < n; k++) {
        K.next();
        K.face([P(k / n, b0, 0.025), P((k + 1) / n, b0, 0.025), P((k + 1) / n, b1, 0.025), P(k / n, b1, 0.025)], wall.n, shade(shutters, 0.95 + hash3(k, s, seed, 663) * 0.12), { rims: [1, k === n - 1 ? 1 : -1, 1, k ? -1 : 1] });
      }
      for (const [p, q, r, o] of [[[0, b0], [0, b1], 0, -1], [[1, b0], [1, b1], 0, 1]]) K.face([wall.at(a + sw * p[0], p[1], 0), wall.at(a + sw * q[0], q[1], 0), P(q[0], q[1], 0.025), P(p[0], p[1], 0.025)], go([0, 0, 0], wall.u, o), shade(shutters, 0.8 + r));
      for (const yy of [b0 + (b1 - b0) * 0.16, b0 + (b1 - b0) * 0.84]) {
        K.next();
        K.of(SKIN.WOOD, wall.u);
        const e = 0.045;
        K.hexa([P(0.06, yy - e, 0.02), P(0.94, yy - e, 0.02), P(0.94, yy - e, 0.05), P(0.06, yy - e, 0.05), P(0.06, yy + e, 0.02), P(0.94, yy + e, 0.02), P(0.94, yy + e, 0.05), P(0.06, yy + e, 0.05)], shade(shutters, 0.8));
      }
    }
    K.of();
  }
  if (flowers) flowerBox(K, wall, l - t, l + w + t, y - t - 0.19, { seed, wood });
}

/** A plank door on iron straps in its frame; (l, y) is the lower left corner of the leaf. `pair` hangs two leaves. */
export function door(K, wall, l, y, w, h, { wood = 0x6b4325, frame = FRAME, pair = false, seed = 1, knob = 0xe0b244, deep = 0.06, iron = IRON_DARK, trim = 0.24, arch = false } = {}) {
  const P = (a, b, d) => wall.at(l + a, y + b, d);
  const n = pair ? 6 : 4;
  for (let k = 0; k < n; k++) {
    K.next();
    K.of(SKIN.WOOD, UP);
    const g = 0.006;
    K.face([P((w * k) / n + g, 0, -deep), P((w * (k + 1)) / n - g, 0, -deep), P((w * (k + 1)) / n - g, h, -deep), P((w * k) / n + g, h, -deep)], wall.n, shade(wood, 0.92 + hash3(k, 1, seed, 664) * 0.16), { rims: [1, 1, 0, 1] });
  }
  K.next();
  K.of(SKIN.DARK).face([P(0, 0, -deep - 0.01), P(w, 0, -deep - 0.01), P(w, h, -deep - 0.01), P(0, h, -deep - 0.01)], wall.n, 0x1c120a);
  // Side reveals and head.
  K.of(SKIN.WOOD);
  for (const [a, o] of [[0, 1], [w, -1]]) K.face([P(a, 0, 0.03), P(a, h, 0.03), P(a, h, -deep), P(a, 0, -deep)], go([0, 0, 0], wall.u, o), shade(frame, 0.8));
  K.face([P(0, h, 0.03), P(w, h, 0.03), P(w, h, -deep), P(0, h, -deep)], [0, -1, 0], shade(frame, 0.7));
  const t = trim;
  timber(K, wall, [l - t / 2, y], [l - t / 2, y + h], t, 0.09, frame);
  timber(K, wall, [l + w + t / 2, y], [l + w + t / 2, y + h], t, 0.09, frame);
  timber(K, wall, [l - t * 1.25, y + h + t / 2], [l + w + t * 1.25, y + h + t / 2], t, 0.12, frame);
  if (arch) for (const s of [0, 1]) timber(K, wall, [l + (s ? w : 0), y + h - w * 0.28], [l + (s ? w * 0.72 : w * 0.28), y + h], 0.1, 0.02, frame);
  // Straps, studs and a ring.
  const strap = (a0, a1, b) => {
    K.next();
    K.of(SKIN.IRON, wall.u);
    const e = 0.045;
    const d = -deep;
    K.hexa([P(a0, b - e, d), P(a1, b - e * 0.6, d), P(a1, b - e * 0.6, d + 0.02), P(a0, b - e, d + 0.02), P(a0, b + e, d), P(a1, b + e * 0.6, d), P(a1, b + e * 0.6, d + 0.02), P(a0, b + e, d + 0.02)], iron);
    for (let k = 0; k < 3; k++) {
      const a = a0 + (a1 - a0) * (0.12 + k * 0.36);
      const c = P(a, b, d + 0.02);
      K.box(c[0] - 0.014, c[1] - 0.014, c[2] - 0.014, c[0] + 0.014, c[1] + 0.014, c[2] + 0.014, shade(iron, 1.5), { stuff: SKIN.IRON });
    }
  };
  for (const b of [h * 0.22, h * 0.76]) {
    if (pair) {
      strap(0.01, w * 0.4, b);
      strap(w - 0.01, w * 0.6, b);
    } else strap(0.01, w * 0.82, b);
  }
  const ring = (a) => {
    const c = P(a, h * 0.47, -deep + 0.03);
    K.turn(c, wall.n, [[0.035, -0.015], [0.065, -0.015, knob, SKIN.BRASS], [0.065, 0.015, knob, SKIN.BRASS], [0.035, 0.015, knob, SKIN.BRASS], [0.035, -0.015, knob, SKIN.BRASS]], { sides: 8, smooth: false });
    K.orb(go(c, UP, 0.065), 0.028, shade(knob, 1.1), { rows: 3, sides: 6, stuff: SKIN.BRASS });
  };
  if (pair) {
    ring(w * 0.43);
    ring(w * 0.57);
    K.next();
    K.of(SKIN.DARK).face([P(w / 2 - 0.012, 0, -deep + 0.002), P(w / 2 + 0.012, 0, -deep + 0.002), P(w / 2 + 0.012, h, -deep + 0.002), P(w / 2 - 0.012, h, -deep + 0.002)], wall.n, 0x1c120a);
  } else ring(w * 0.86);
  K.of();
}

/** Two worn steps before a door, their back against the wall. */
export function steps(K, wall, l0, l1, { color = 0x969ba2, rises = [[0.25, 0.5], [0.5, 0.3]], y = 0 } = {}) {
  K.of(SKIN.STONE, wall.u);
  let from = y;
  rises.forEach(([h, d], i) => {
    const s = i * 0.14;
    const n = 2;
    for (let k = 0; k < n; k++) {
      K.next();
      const [a, b] = [l0 + s + ((l1 - l0 - s * 2) * k) / n + 0.005, l0 + s + ((l1 - l0 - s * 2) * (k + 1)) / n - 0.005];
      const P = (l, yy, dd) => wall.at(l, yy, dd);
      K.hexa([P(a, from, 0), P(b, from, 0), P(b, from, d), P(a, from, d), P(a, y + h, 0), P(b, y + h, 0), P(b, y + h - 0.01, d - 0.02), P(a, y + h - 0.01, d - 0.02)], shade(color, 0.96 + k * 0.05 + i * 0.05), { skip: 'n' });
    }
    from = y + h - 0.01;
  });
  K.of();
}

/**
 * A pitched roof over a block: ridge along `along` ('z' or 'x'), eaves at height `ey` and half-width `ew` from the ridge,
 * ridge at `ry`, `len` long. Rafters show under the eaves, boards line it, barge boards close its ends, a ridge caps it.
 */
export function gableRoof(K, { ew, ey, ry, len, along = 'z', tiles, tile = {}, wood = FRAME, ridge = null, thick = 0.1, cx = 0, cz = 0, rafters = 0.75, barge = true, finial = false } = {}) {
  const P = (a, y, l) => (along === 'z' ? [cx + a, y, cz + l] : [cx + l, y, cz + a]);
  const h = len / 2;
  for (const s of [-1, 1]) {
    const E = (l, d = 0) => P(s * ew, ey + d, l);
    const R = (l, d = 0) => P(0, ry + d, l);
    // The boards under the tiles.
    K.next();
    K.of(SKIN.WOOD, along === 'z' ? [0, 0, 1] : [1, 0, 0]);
    const out = unit(P(s * (ry - ey), ew, 0).map((v, i) => v - [cx, 0, cz][i]));
    K.face([E(-h, -thick), E(h, -thick), R(h, -thick), R(-h, -thick)], out.map((v) => -v), shade(wood, 0.82));
    K.face([E(-h, -thick), E(h, -thick), E(h, 0), E(-h, 0)], [out[0], -0.2, out[2]], wood, { rims: EDGE });
    K.tiles(E(-h - 0.02), E(h + 0.02), R(h + 0.02), R(-h - 0.02), tiles, { row: 0.34, wide: 0.4, thick: 0.05, seed: (tile.seed ?? K.seed) + (s > 0 ? 7 : 0), ...tile });
    if (rafters) {
      const n = Math.max(2, Math.round(len / rafters));
      const t = Math.min(0.45, 0.7 / Math.hypot(ew, ry - ey));
      for (let k = 0; k <= n; k++) {
        const l = -h + 0.1 + ((len - 0.2) * k) / n;
        K.bar(go(lerp3(E(l), R(l), 0.01), UP, -thick - 0.05), go(lerp3(E(l), R(l), t), UP, -thick - 0.05), 0.09, 0.12, shade(wood, 1.1), { up: out, stuff: SKIN.WOOD });
      }
    }
    if (barge) for (const e of [-1, 1]) K.bar(go(E(e * (h + 0.03)), UP, -0.05), go(R(e * (h + 0.03)), UP, -0.05), 0.07, 0.2, wood, { up: out, stuff: SKIN.WOOD });
  }
  // The ridge: saddle tiles nose to tail.
  const n = Math.max(2, Math.round(len / 0.5));
  const c = ridge ?? shade(Array.isArray(tiles) ? tiles[0] : 0x6a5a4a, 0.78);
  K.of(tile.stuff ?? SKIN.CLAY, along === 'z' ? [0, 0, 1] : [1, 0, 0]);
  const q = 0.17;
  const drop = (q * (ry - ey)) / ew;
  for (let k = 0; k < n; k++) {
    K.next();
    const [a, b] = [-h - 0.03 + ((len + 0.06) * k) / n, -h - 0.03 + ((len + 0.06) * (k + 1)) / n + 0.03];
    const up = 0.075 + (k % 2) * 0.012;
    for (const s of [-1, 1]) K.face([P(0, ry + up, a), P(0, ry + up, b), P(s * q, ry + up - drop, b), P(s * q, ry + up - drop, a)], P(s, 1, 0).map((v, i) => v - [cx, 0, cz][i]), shade(c, 0.94 + (k % 3) * 0.05), { rims: EDGE });
    for (const [l, o] of [[a, -1], [b, 1]]) K.face([P(-q, ry + up - drop, l), P(q, ry + up - drop, l), P(0, ry + up, l)], P(0, 0, o).map((v, i) => v - [cx, 0, cz][i]), shade(c, 0.7));
  }
  K.of();
  if (finial) for (const e of [-1, 1]) {
    K.bar(P(-0.28, ry - 0.2, e * (h + 0.05)), P(0.2, ry + 0.42, e * (h + 0.05)), 0.07, 0.12, wood, { stuff: SKIN.WOOD });
    K.bar(P(0.28, ry - 0.2, e * (h + 0.06)), P(-0.2, ry + 0.42, e * (h + 0.06)), 0.07, 0.12, wood, { stuff: SKIN.WOOD });
  }
}

/** A square stack of laid stone with a cap and a dark flue. */
export function chimney(K, x, z, w, y0, y1, { color = STONES, cap = 0x6d7178, pots = 0 } = {}) {
  const h = w / 2;
  K.masonry(x - h, y0, z - h, x + h, y1, z + h, color, { row: 0.24, long: 0.38, mortar: 0x55524c });
  K.of(SKIN.STONE).box(x - h - 0.09, y1, z - h - 0.09, x + h + 0.09, y1 + 0.14, z + h + 0.09, cap, { skip: 'f' });
  const r = h * 0.62;
  for (const [a, b, c, d] of [[-h - 0.09, -h - 0.09, h + 0.09, -r], [-h - 0.09, r, h + 0.09, h + 0.09], [-h - 0.09, -r, -r, r], [r, -r, h + 0.09, r]]) K.face([[x + a, y1 + 0.14, z + b], [x + c, y1 + 0.14, z + b], [x + c, y1 + 0.14, z + d], [x + a, y1 + 0.14, z + d]], UP, shade(cap, 1.06));
  K.of(SKIN.DARK);
  for (const [a, b, o] of [[[-r, -r], [r, -r], [0, 0, 1]], [[-r, r], [r, r], [0, 0, -1]], [[-r, -r], [-r, r], [1, 0, 0]], [[r, -r], [r, r], [-1, 0, 0]]]) K.face([[x + a[0], y1 + 0.14, z + a[1]], [x + b[0], y1 + 0.14, z + b[1]], [x + b[0], y1 - 0.2, z + b[1]], [x + a[0], y1 - 0.2, z + a[1]]], o, 0x2a2624);
  K.face([[x - r, y1 - 0.2, z - r], [x + r, y1 - 0.2, z - r], [x + r, y1 - 0.2, z + r], [x - r, y1 - 0.2, z + r]], UP, 0x121012);
  K.of();
  for (let k = 0; k < pots; k++) K.turn([x + (k - (pots - 1) / 2) * w * 0.45, y1 + 0.1, z], 'y', [[w * 0.16, 0], [w * 0.13, 0.3, 0xa8603e, SKIN.CLAY], [w * 0.17, 0.34, 0xa8603e, SKIN.CLAY], [w * 0.16, 0.4, 0xa8603e, SKIN.CLAY], [w * 0.1, 0.38, 0x2a1a14, SKIN.DARK]], { sides: 8 });
}

/** A framed board with raised letters; `c` is the middle of its lower edge, `out` before the wall. */
export function signBoard(K, wall, l, y, text, glyphs, { px = 0.125, out = 0.13, board = 0x5a3820, frame = 0x2d1c10, ink = 0xf0dfb2, pad = 0.31 } = {}) {
  let cols = 0;
  for (const ch of text) cols += (glyphs[ch] ? glyphs[ch][0].length : 2) + 1;
  const w = (cols - 1) * px + pad * 2;
  const h = 7 * px + pad * 1.5;
  const l0 = l - w / 2;
  K.boards(wall.at(l0, y, out + 0.1), go([0, 0, 0], wall.u, w), [0, h, 0], 4, 0.1, (k) => shade(board, 0.94 + (k % 3) * 0.06), { warp: 0 });
  const t = 0.12;
  const F = (a, b) => timber(K, { at: (p, q, d = 0) => wall.at(p, q, d + out + (d > 0 ? 0.06 : -0.04)), n: wall.n }, a, b, t, 0.12, frame);
  F([l0 - t, y - t / 2], [l0 + w + t, y - t / 2]);
  F([l0 - t, y + h + t / 2], [l0 + w + t, y + h + t / 2]);
  F([l0 - t / 2, y], [l0 - t / 2, y + h]);
  F([l0 + w + t / 2, y], [l0 + w + t / 2, y + h]);
  K.letters(text, glyphs, wall.at(l0 + pad, y + pad * 0.75, out + 0.1), wall.u, UP, px, ink, { deep: 0.07 });
  for (const s of [l0 - t / 2, l0 + w + t / 2]) for (const q of [y - t / 2, y + h + t / 2]) K.orb(wall.at(s, q, out + 0.19), 0.035, IRON_C, { rows: 3, sides: 6, stuff: SKIN.IRON });
}

/** The letters a sign can carry. */
export const FONT = {
  G: ['.XXX.', 'X...X', 'X....', 'X.XXX', 'X...X', 'X...X', '.XXX.'],
  U: ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
  H: ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  I: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', 'XXXXX'],
  L: ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
  D: ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
  A: ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  N: ['X...X', 'XX..X', 'X.X.X', 'X..XX', 'X...X', 'X...X', 'X...X'],
  T: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
  R: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
  E: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
};

/** A timber house `w` by `d` metres, its walls `wh`/8 high, its front and its gables along z. */
export function buildHouse(opts) {
  const {
    w = 5, d = 4, wh = 24, seed = 1,
    wall = 0x8a5a34, roof = [0x3f7d79, 0x4a8c86, 0x356b68, 0x59a19a, 0x8a4b38],
    sign = null, signOut = 0, bigDoor = false, chimney: stack = true, pitch = 1.1, shutters = 0x3f7d79, flowers = true, stone = STONES,
  } = opts;
  const K = new Joiner(seed * 17 + 3);
  const G = new Joiner(seed);
  G.foot = 1;
  const wallTop = wh / 8;
  const base = 0.625;
  const eave = 0.375;
  const rise = (w / 2 + eave) * pitch;
  const walls = fourWalls(w, d);
  const { front, back, left, right } = walls;

  // Openings, set out before anything is built round them.
  const dw = bigDoor ? 2 : 1.5;
  const dh = bigDoor ? 2.75 : 2.25;
  const doorL = (w - dw) / 2;
  front.hole(doorL, base, doorL + dw, base + dh);
  const gap = (w - dw) * 4;
  const lights = [];
  const open = (side, l, y) => {
    side.hole(l, y, l + 1, y + 1.125);
    lights.push([side, l, y]);
  };
  if (gap >= 10) {
    open(front, (Math.floor(gap / 2) - 3) / 8, 1.375);
    open(front, w - (Math.floor(gap / 2) + 5) / 8, 1.375);
  }
  for (let k = 0; k < Math.max(1, Math.floor((d * 8) / 20)); k++) {
    const l = 0.75 + k * 2.25;
    if (l + 1 < d - 0.25) {
      open(left, l, 1.5);
      open(right, d - l - 1, 1.5);
    }
  }

  // Footing.
  const f = fourWalls(w + 0.16, d + 0.16);
  const footing = Array.isArray(stone) ? stone : [stone, shade(stone, 1.1), shade(stone, 0.9), shade(stone, 1.04)];
  f.front.hole(doorL + 0.08, 0.5, doorL + dw + 0.08, 2);
  for (const s of Object.values(f)) laid(K, s, 0, base, footing, { row: 0.21, long: 0.5, out: 0.03 });
  for (const s of Object.values(walls)) {
    const P = (l, dd) => s.at(l, base, dd);
    K.next();
    K.of(SKIN.STONE).face([P(-0.11, 0.11), P(s.len + 0.11, 0.11), P(s.len, 0), P(0, 0)], UP, shade(footing[0], 1.06));
  }
  K.of();

  // Walls between the timbers.
  const pale = K.constructor && ((wall >> 16) + ((wall >> 8) & 255) + (wall & 255)) / 3 > 150;
  const body = (s, y0, y1, o = {}) => (pale ? plaster(K, s, y0, y1, wall, o) : clad(K, s, y0, y1, wall, { seed: seed + s.len, ...o }));
  for (const s of Object.values(walls)) body(s, base, wallTop);

  // The frame.
  for (const s of Object.values(walls)) {
    const free = (l) => s.holes.every((h) => l < h[0] - 0.2 || l > h[2] + 0.2);
    timber(K, s, [0, base + 0.1], [doorL, base + 0.1].slice(0, 1).concat(base + 0.1).map((v, i) => (i ? v : s === front ? doorL - 0.24 : s.len)), 0.2);
    if (s === front) timber(K, s, [doorL + dw + 0.24, base + 0.1], [s.len, base + 0.1], 0.2);
    timber(K, s, [0, wallTop - 0.17], [s.len, wallTop - 0.17], 0.34, 0.06);
    const n = Math.max(1, Math.round(s.len / 2));
    for (let k = 1; k < n; k++) {
      const l = (s.len * k) / n;
      if (free(l)) timber(K, s, [l, base + 0.2], [l, wallTop - 0.34], 0.2);
    }
    // Braces in the corner bays where nothing else is.
    for (const e of [0, 1]) {
      const q = (v) => (e ? s.len - v : v);
      if ([0.2, 0.5, 0.8].every((v) => free(q(v)))) timber(K, s, [q(0.16), wallTop - 1.2], [q(0.85), wallTop - 0.36], 0.15, 0.045);
    }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) post(K, x * (w / 2 - 0.05), z * (d / 2 - 0.05), base, wallTop, 0.27);

  // Gables: boards or daub up to the slope, a king post, a round-the-corner light.
  const reach = (y) => (w / 2 + eave) - (y - wallTop) / pitch;
  const eaveIn = (y, side) => (side ? w / 2 + Math.min(w / 2, reach(y)) : w / 2 - Math.min(w / 2, reach(y)));
  const lift = Math.floor(rise * 8 * 0.42) / 8 + 0.25;
  for (const s of [front, back]) {
    s.holes = [];
    const top = wallTop + rise - 0.16;
    body(s, wallTop, top, { shape: eaveIn });
    const m = w / 2;
    timber(K, s, [m, wallTop], [m, top - 0.1], 0.2, 0.05);
    const cy = wallTop + lift;
    const tie = Math.min(cy - 0.7, wallTop + rise * 0.3);
    if (tie > wallTop + 0.3) timber(K, s, [m - reach(tie) + 0.1, tie], [m + reach(tie) - 0.1, tie], 0.17, 0.045);
    if (s === front) {
      const r = 0.52;
      const D = [[0, -r], [r, 0], [0, r], [-r, 0]];
      G.next();
      G.of(SKIN.BARE).face(D.map(([a, b]) => s.at(m + a, cy + b, 0.07)), s.n, 0xffc866);
      for (let k = 0; k < 4; k++) timber(K, s, [m + D[k][0] * 1.08, cy + D[k][1] * 1.08], [m + D[(k + 1) % 4][0] * 1.08, cy + D[(k + 1) % 4][1] * 1.08], 0.13, 0.12, 0x3a2415);
      timber(K, s, [m, cy - r], [m, cy + r], 0.05, 0.1, 0x3a2415);
      timber(K, s, [m - r, cy], [m + r, cy], 0.05, 0.1, 0x3a2415);
    }
  }
  gableRoof(K, { ew: w / 2 + eave, ey: wallTop, ry: wallTop + rise, len: d + eave * 2, tiles: (r, k) => shade(roof[Math.floor(hash3(k, r, seed, 665) * (hash3(k, r, seed, 666) > 0.1 ? Math.min(4, roof.length) : roof.length))], 0.92 + hash3(r, k, seed, 667) * 0.16), ridge: shade(roof[0], 0.76), finial: seed % 2 === 1 });

  for (const [s, l, y] of lights) windowSet(K, G, s, l, y, 1, 1.125, { shutters, flowers, seed: seed * 7 + Math.round(l * 8) });
  door(K, front, doorL, base, dw, dh, { pair: bigDoor, seed });
  steps(K, front, doorL - 0.35, doorL + dw + 0.35, { color: shade(footing[1], 0.98) });
  if (sign) {
    // A sign wider than the gable where it hangs would run behind the roof's end boards: it is carried out in front of them on arms.
    const y = base + dh + 0.5;
    const half = [...sign].reduce((n, ch) => n + (FONT[ch] ? FONT[ch][0].length : 2) + 1, -1) * 0.0625 + 0.43;
    const clear = half > reach(y + 1.5) ? eave + 0.1 : 0;
    signBoard(K, front, w / 2, y, sign, FONT, { out: Math.max(0.13 + signOut / 8, clear) });
    if (clear) for (const e of [-1, 1]) K.bar(front.at(w / 2 + e * (half - 0.7), y - 0.16, -0.05), front.at(w / 2 + e * (half - 0.7), y - 0.16, clear + 0.14), 0.12, 0.12, 0x3a2415, { stuff: SKIN.WOOD });
  }
  if (stack) {
    const x = Math.floor(w * 2) / 8 + 0.375;
    const z = -d / 2 + 1;
    const y = wallTop + (w / 2 + eave - Math.abs(x)) * pitch;
    chimney(K, x, z, 0.75, wallTop - 0.25, y + 1.25);
  }
  return pieces(K, null, G);
}
