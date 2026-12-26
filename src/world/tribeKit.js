import { hash3, mix, shade } from '../engine/voxel.js';
import { SKIN } from './joinery.js';
import { cross, go, sub, unit } from './cutKit.js';

/**
 * What the jungle tribes build with: barked poles, jointed cane, cord lashings, thatch laid in ragged courses, daub
 * painted in bands of ochre, soot and chalk, feathers and beads. Each part is drawn with a Joiner (joinery.js) in the
 * frame in hand, in metres.
 */

const TAU = Math.PI * 2;
export const UP = [0, 1, 0];

export const MUD = 0xa87f50;
export const POLE = [0x6b4a2c, 0x5e4026, 0x7a5634, 0x543a22];
export const CUT = 0xc89a62;
export const CANE = [0xc8b462, 0xb8a452, 0xd4c070, 0xa89848];
export const THATCH = [0xc4a95a, 0xb89c4c, 0xd2b866, 0xbfa456, 0xcab05e];
export const THATCH_DARK = [0x8a7434, 0x7a662c, 0x96803a];
export const STONE = [0x7a7a72, 0x8a8a80, 0x6a6a62, 0x94948a];
export const EARTH = 0x6e5034;
export const CORD = 0xd6c394;
export const OCHRE = 0xc8642a;
export const RED = 0xa8281e;
export const CHALK = 0xeee4cc;
export const SOOT = 0x22201c;
export const TEAL = 0x1f8a7a;
export const GOLD = 0xe0a83a;
export const BONE = 0xe8e0c8;
export const FEATHER = [0xd8302c, 0x2a7ad8, 0xf2c23a, 0x2aa85a, 0xf2f2ea];

/** A point `r` out at the angle `a` (0 is +x, a quarter turn is +z), `y` up. */
export const ringAt = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
const far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** A barked trunk from a to b with its cut ends showing. */
export function pole(K, a, b, r, k = 0, { r1 = r * 0.9, sides = 7, ends = 'ab', color = POLE[((k % 4) + 4) % 4] } = {}) {
  const f = unit(sub(b, a));
  const L = far(a, b);
  const spin = (Math.abs(k) % 5) * 0.03;
  K.turn(a, f, [[r, 0], [((r + r1) / 2) * 1.04, L * 0.5, color, SKIN.ROUGH], [r1, L, color, SKIN.ROUGH]], { sides, grain: 'along', spin });
  if (ends.includes('a')) K.disc(a, go([0, 0, 0], f, -1), r, CUT, { sides, stuff: SKIN.END, spin });
  if (ends.includes('b')) K.disc(b, f, r1, CUT, { sides, stuff: SKIN.END, spin });
}

/** A length of cane from a to b: each joint stands out over the one before it; `fine` closes the step (for cane seen on its side). */
export function cane(K, a, b, r, k = 0, { node = 0.42, sides = 6, ends = 'ab', color = CANE[((k % 4) + 4) % 4], point = 0, fine = false } = {}) {
  const f = unit(sub(b, a));
  const L = far(a, b);
  const n = Math.max(1, Math.round(L / node));
  const spin = (Math.abs(k) % 5) * 0.04;
  const o = { sides, grain: 'along', stuff: SKIN.WOOD, spin };
  const Y = (j) => (L * (j + (j > 0 && j < n ? (hash3(j, k, 3, 725) - 0.5) * 0.3 : 0))) / n;
  if (fine) {
    const P = [[r, 0]];
    for (let j = 1; j <= n; j++) P.push([r * 0.92, Y(j), color], ...(j < n ? [[r * 1.12, Y(j), shade(color, 0.7)]] : []));
    K.turn(a, f, P, o);
  } else for (let j = 0; j < n; j++) K.turn(a, f, [[r * (j ? 1.12 : 1), Y(j)], [r * 0.9, Y(j + 1), shade(color, 0.93 + hash3(j, k, 4, 725) * 0.12)]], o);
  if (point) K.turn(b, f, [[r * 0.94, 0], [0, point, shade(color, 1.12), SKIN.END]], { sides, smooth: false, spin });
  else if (ends.includes('b')) K.disc(b, f, r * 0.92, shade(color, 1.1), { sides, stuff: SKIN.END, spin });
  if (ends.includes('a')) K.disc(a, go([0, 0, 0], f, -1), r, shade(color, 1.1), { sides, stuff: SKIN.END, spin });
}

/** Turns of cord round a pole at p, about the way `f`. */
export function lash(K, p, f, r, turns = 3, color = CORD, { sides = 7, thick = 0.022 } = {}) {
  const o = unit(f);
  for (let k = 0; k < turns; k++) K.turn(go(p, o, (k - (turns - 1) / 2) * thick * 1.9), o, [[r, -thick], [r + thick * 0.95, 0, shade(color, 0.9 + (k % 2) * 0.12), SKIN.ROPE], [r, thick, shade(color, 0.9 + (k % 2) * 0.12), SKIN.ROPE]], { sides });
}

/** A crossed lashing where two poles meet at p, seen from `n`. */
export function knot(K, p, r, n = [0, 0, 1], color = CORD) {
  const u = unit(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : UP, n));
  const w = cross(n, u);
  for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) {
    const d = unit(go(w, u, s));
    const o = go(p, unit(cross(d, n)), k * r * 0.45);
    K.line([go(go(o, d, -r * 1.2), n, -r * 0.3), go(o, n, r * (1.02 + (s > 0 ? 0.12 : 0))), go(go(o, d, r * 1.2), n, -r * 0.3)], r * 0.2, color, { sides: 3, ends: false });
  }
}

/** A feather from `at` along `dir`, its flat side to `face`: two vanes folded on a quill (one when `flat`), a tip of another colour. */
export function feather(K, at, dir, len, w, color, { face = [0, 0, 1], tip = null, bend = 0.1, flat = false } = {}) {
  const f = unit(dir);
  const s = unit(cross(f, face));
  const n = unit(cross(s, f));
  K.next();
  K.of(SKIN.LEAF, f);
  const P = (t, x, z = 0) => go(go(go(at, f, len * t), s, x * w), n, -bend * len * t * t + z);
  const both = (pts, c) => {
    K.face(pts, n, c);
    K.face(pts, go([0, 0, 0], n, -1), shade(c, 0.76));
  };
  if (flat) {
    both([P(0.04, 0), P(0.3, 0.46), P(0.7, 0.5), P(0.7, -0.5), P(0.3, -0.46)], color);
    both([P(0.7, 0.5), P(1, 0), P(0.7, -0.5)], tip ?? shade(color, 0.86));
  } else for (const x of [-1, 1]) {
    const c = shade(color, x > 0 ? 1.05 : 0.88);
    both([P(0.04, 0, 0.004), P(0.3, x * 0.5), P(0.72, x * 0.46), P(0.72, 0, 0.012)], c);
    both([P(0.72, 0, 0.012), P(0.72, x * 0.46), P(1, 0)], tip ?? shade(c, 0.86));
  }
  K.of();
}

/** A string of beads hanging `len` from p. */
export function beads(K, p, len, { r = 0.03, n = Math.max(1, Math.floor(len / (r * 2.3))), tones = FEATHER, k = 0, end = null } = {}) {
  const step = len / n;
  for (let j = 0; j < n; j++) {
    const y = p[1] - step * (j + 0.5);
    K.turn([p[0], y, p[2]], 'y', [[0, -r], [r * 0.9, 0, tones[(j + k) % tones.length], SKIN.CLAY], [0, r, tones[(j + k) % tones.length], SKIN.CLAY]], { sides: 4, smooth: false, spin: 0.125 });
  }
  if (end != null) feather(K, [p[0], p[1] - len, p[2]], [0, -1, 0], end, end * 0.36, tones[(k + 2) % tones.length], { tip: SOOT, flat: true });
}

/**
 * A round roof of thatch about the middle, from r0 at y0 to its peak at y1: courses of bundles, each with its own ragged
 * foot, bound down by withies; its underside and the rafters that show under the eave (`wall` is the wall's radius).
 */
export function thatchCone(K, { y0, y1, r0, wall, rows = 9, seed = 1, tones = THATCH, wide = 0.6, thick = 0.1, ragged = 0.09, rafters = 14 } = {}) {
  const top = 0.16;
  const R = (t) => top + (r0 - top) * (1 - Math.min(1, t)) - Math.sin(Math.min(1, t) * Math.PI) * r0 * 0.045;
  const Y = (t) => y0 + (y1 - y0) * Math.min(1, t);
  const slope = unit([-(r0 - top), y1 - y0]);
  // The way the thatch faces: out by nr, up by ny; and down the slope.
  const [nr, ny] = [slope[1], -slope[0]];
  for (let r = 0; r < rows; r++) {
    const [t0, t1] = [r / rows, (r + 1.3) / rows];
    const n = Math.max(7, Math.round((TAU * R(t0)) / wide));
    const cut = Array.from({ length: n }, (_, k) => ((k + (r % 2) * 0.5 + (hash3(r, k, seed, 720) - 0.5) * 0.36) / n) * TAU);
    for (let k = 0; k < n; k++) {
      K.next();
      const [a, b] = [cut[k], k === n - 1 ? cut[0] + TAU : cut[k + 1]];
      const m = (a + b) / 2;
      const c = tones[Math.floor(hash3(r, k, seed, 721) * tones.length)];
      const at = (q, e, big) => {
        const drop = (hash3(r, k * 3 + e, seed, 722) - 0.5) * ragged + (e === 1 ? 0.03 : 0);
        return ringAt(q, R(t0) - slope[0] * drop + nr * thick * big, Y(t0) - slope[1] * drop + ny * thick * big);
      };
      const hi = (q) => ringAt(q, R(t1) + nr * 0.02, Y(t1) + ny * 0.02);
      const q = 0.8 + hash3(r, k, seed, 724) * 0.35;
      const lo = [at(a, 0, q), at(m, 1, q + 0.12), at(b, 2, q)];
      const up = [hi(a), hi(m), hi(b)];
      const N = [a, m, b].map((q) => unit([Math.cos(q) * nr, ny, Math.sin(q) * nr]));
      for (const j of [0, 1]) {
        const g = [a, m, b];
        K.of(SKIN.STRAW, [Math.cos(m) * slope[0], slope[1], Math.sin(m) * slope[0]]);
        K.face([lo[j], lo[j + 1], up[j + 1], up[j]], N[1], c, { norms: [N[j], N[j + 1], N[j + 1], N[j]], tones: [1.06, 1.06, 0.72, 0.72] });
        const under = (q) => ringAt(q, R(t0) - slope[0] * 0.02, Y(t0) - 0.02);
        K.of(SKIN.STRAW, [0, 1, 0]).face([lo[j], lo[j + 1], under(g[j + 1]), under(g[j])], [Math.cos(m) * 0.5, -1, Math.sin(m) * 0.5], shade(c, 0.7), { tones: [0.9, 0.9, 0.5, 0.5] });
      }
    }
  }
  K.of();
  // Loose straws at the eave.
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * TAU + hash3(k, 1, seed, 723) * 0.2;
    const p = ringAt(a, r0 + nr * thick * 0.5, y0 + 0.02);
    K.bar(p, go(p, [Math.cos(a) * 0.35, -1, Math.sin(a) * 0.35], 0.14 + hash3(k, 2, seed, 723) * 0.16), 0.045, 0.02, THATCH_DARK[k % 3], { stuff: SKIN.STRAW, to: [0.3, 0.5], skip: 'nf' });
  }
  // Withies bound over it.
  for (const t of [0.34, 0.7]) {
    const n = 16;
    K.line(Array.from({ length: n + 1 }, (_, k) => ringAt((k / n) * TAU, R(t) + nr * (thick * 0.75 + 0.03), Y(t) + ny * (thick * 0.75 + 0.03))), 0.03, POLE[2], { sides: 4, stuff: SKIN.ROUGH, ends: false });
  }
  if (wall) {
    const t = (r0 - wall) / (r0 - top);
    K.turn([0, 0, 0], 'y', [[wall - 0.12, Y(t) - 0.1], [r0 - 0.04, y0 - 0.01, 0x6a5a30, SKIN.STRAW]], { sides: 20, grain: 'along' });
    for (let k = 0; k < rafters; k++) {
      const a = ((k + 0.5) / rafters) * TAU;
      K.bar(ringAt(a, wall - 0.1, Y(t) - 0.16), ringAt(a, r0 - 0.06, y0 - 0.07), 0.08, 0.08, POLE[k % 4], { up: UP, stuff: SKIN.ROUGH, skip: 'n' });
    }
  }
  return { at: (t, a) => ringAt(a, R(t) + nr * thick, Y(t) + ny * thick) };
}

/**
 * A slope of thatch: `P(u, v)` gives its face, u along the eave (0 to 1) and v from the eave to the ridge. Courses of
 * bundles, each with a foot of its own, `cols` to a course; `n` is about which way it looks. `under` closes it from below.
 * `dress(u, v, tone)` retones a bundle, or leaves it out (null) where the roof has a hole; `under` is then a tone.
 */
export function thatchSlope(K, P, n, { rows = 6, cols = 14, seed = 1, tones = THATCH, thick = 0.1, ragged = 0.09, under = false, dress = null } = {}) {
  if (under && !dress) {
    K.next();
    K.of(SKIN.STRAW, UP).face([P(0, 0), P(1, 0), P(1, 1), P(0, 1)], [-n[0], -n[1], -n[2]], 0x6a5a30);
  }
  for (let r = 0; r < rows; r++) {
    const [v0, v1] = [r / rows, Math.min(1, (r + 1.3) / rows)];
    const cut = (k) => Math.min(1, Math.max(0, (k + (r % 2) * 0.5 + (hash3(r, k, seed, 726) - 0.5) * 0.36) / cols));
    for (let k = -(r % 2); k < cols; k++) {
      const [a, b] = [k + (r % 2) <= 0 ? 0 : cut(k), k === cols - 1 ? 1 : cut(k + 1)];
      if (b - a < 0.004) continue;
      const m = (a + b) / 2;
      const base = tones[Math.floor(hash3(r, k + 1, seed, 727) * tones.length)];
      const c = dress ? dress(m, (v0 + Math.min(1, (r + 1) / rows)) / 2, base) : base;
      if (c == null) continue;
      const up = sub(P(m, v1), P(m, v0));
      const f = unit(up);
      let o = unit(cross(sub(P(b, v0), P(a, v0)), f));
      if (o[0] * n[0] + o[1] * n[1] + o[2] * n[2] < 0) o = go([0, 0, 0], o, -1);
      const q = 0.8 + hash3(r, k + 1, seed, 728) * 0.35;
      const lo = [a, m, b].map((u, e) => go(go(P(u, v0), f, -(hash3(r, k * 3 + e + 3, seed, 729) - 0.5) * ragged - (e === 1 ? 0.03 : 0)), o, thick * (q + (e === 1 ? 0.12 : 0))));
      const hi = [a, m, b].map((u) => go(P(u, v1), o, 0.02));
      const foot = [a, m, b].map((u) => go(P(u, v0), o, -0.01));
      K.next();
      for (const j of [0, 1]) {
        K.of(SKIN.STRAW, f).face([lo[j], lo[j + 1], hi[j + 1], hi[j]], o, c, { tones: [1.06, 1.06, 0.72, 0.72] });
        K.of(SKIN.STRAW, o).face([lo[j], lo[j + 1], foot[j + 1], foot[j]], go([0, 0, 0], f, -1), shade(c, 0.7), { tones: [0.9, 0.9, 0.5, 0.5] });
      }
      if (dress && under) K.of(SKIN.STRAW, f).face([foot[0], foot[2], go(P(b, v1), o, -0.01), go(P(a, v1), o, -0.01)], go([0, 0, 0], o, -1), mix(under, c, 0.3));
    }
  }
  K.of();
}

/** The tuft on a roof's peak: a bound post, a red cloth and a crown of feathers. Its foot is at y. */
export function topknot(K, x, y, z, seed = 0, { n = 9, size = 1 } = {}) {
  K.in([x, y, z], { yaw: seed * 1.3, size }, () => {
    K.turn([0, 0, 0], 'y', [[0.26, -0.24], [0.15, 0.12, THATCH[1], SKIN.STRAW], [0.17, 0.2, THATCH[2], SKIN.STRAW]], { sides: 8, grain: 'along' });
    lash(K, [0, 0.1, 0], UP, 0.16, 3, CORD, { thick: 0.03 });
    pole(K, [0, 0.1, 0], [0, 0.6, 0], 0.075, 1, { ends: 'b', sides: 6 });
    K.turn([0, 0, 0], 'y', [[0.08, 0.28], [0.12, 0.31, RED, SKIN.CLOTH], [0.12, 0.44, RED, SKIN.CLOTH], [0.08, 0.47, RED, SKIN.CLOTH]], { sides: 7 });
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      const d = [Math.cos(a) * 0.95, 0.9 + (k % 2) * 0.35, Math.sin(a) * 0.95];
      feather(K, ringAt(a, 0.08, 0.42), d, 0.6, 0.19, FEATHER[k % 5], { face: [-Math.cos(a) * 0.6, 1, -Math.sin(a) * 0.6], tip: k % 5 === 4 ? RED : CHALK, bend: 0.24 });
    }
  });
}

/** A post carved and painted in bands along its height. */
export function painted(K, x, z, y0, y1, r, tones, { band = 0.42, sides = 8, k = 0, notch = true } = {}) {
  const n = Math.max(2, Math.round((y1 - y0) / band));
  const h = (y1 - y0) / n;
  const P = [[r * 1.02, y0]];
  for (let j = 0; j < n; j++) {
    const a = y0 + h * j;
    const c = (j + k) % 2 ? tones[((j + k) >> 1) % tones.length] : POLE[2];
    const big = (j + k) % 2 ? 1.1 : 0.96;
    if (notch) P.push([r * big, a + h * 0.1, shade(c, 0.6), SKIN.WOOD], [r * big, a + h * 0.9, c, SKIN.WOOD]);
    else P.push([r * big, a + h, c, SKIN.WOOD]);
  }
  P.push([r * 0.98, y1, POLE[2], SKIN.WOOD]);
  K.turn([x, 0, z], 'y', P, { sides, grain: 'along' });
  K.disc([x, y1, z], 'y', r * 0.98, CUT, { sides, stuff: SKIN.END });
}

/** Zigzags of chalk round a wall of `sides` flats, each stroke lying whole on one flat: between y0 and y1 at radius r. */
export function zigzag(K, r, y0, y1, sides, from, to, color = CHALK, { w = 0.1 } = {}) {
  K.of(SKIN.PLASTER);
  for (let j = 0; j < sides; j++) {
    const a = (from + ((to - from) * j) / sides) * TAU;
    const b = (from + ((to - from) * (j + 1)) / sides) * TAU;
    const [s, e] = j % 2 ? [y1 - w, y0] : [y0, y1 - w];
    K.next();
    K.face([ringAt(a, r, s), ringAt(b, r, e), ringAt(b, r, e + w), ringAt(a, r, s + w)], ringAt((a + b) / 2, 1, 0), color);
  }
  K.of();
}

/** A heap of small ground stones or clods round a foot at (x, z). */
export function footing(K, x, z, r, n = 6, seed = 1, tones = [EARTH, STONE[1], EARTH], cuts = 7) {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + seed;
    const c = tones[k % tones.length];
    K.chunk([x + Math.cos(a) * r, 0.03, z + Math.sin(a) * r], [r * 0.42, r * 0.34, r * 0.36], c, { n: cuts, seed: k + seed * 11, stuff: c === EARTH ? SKIN.EARTH : SKIN.STONE });
  }
}

/** A mat of plaited cane lying at y = 0, `w` by `d`. */
export function mat(K, w, d, { a = 0xc8b070, b = 0x9c5a34, y = 0.02 } = {}) {
  const n = 6;
  K.boards([-w / 2, y, d / 2], [w, 0, 0], [0, 0, -d], n, 0.02, (k) => (k % 3 === 1 ? b : a), { stuff: SKIN.STRAW, ragged: 0.03, both: false, warp: 0.002 });
}

/** A woven basket: rows of cane bulging past each other, a rolled lip. `fill` heaps fruit in it. */
export function basket(K, { r = 0.28, h = 0.46, tones = [0xc8b070, 0xa88c50], band = OCHRE, fill = null, sides = 10, seed = 1 } = {}) {
  const n = 5;
  const P = [[r * 0.84, 0]];
  for (let k = 0; k < n; k++) {
    const [y, q] = [(h * (k + 0.5)) / n, r * (0.88 + 0.12 * Math.sin(((k + 0.7) / n) * 2.6))];
    P.push([q + 0.012, y, k === 2 ? band : tones[k % 2], SKIN.STRAW], [q - 0.004, (h * (k + 1)) / n, k === 2 ? band : tones[k % 2], SKIN.STRAW]);
  }
  P.push([r * 1.02, h + 0.02, tones[1], SKIN.ROPE], [r * 0.92, h + 0.035, tones[1], SKIN.ROPE], [r * 0.84, h, tones[1], SKIN.ROPE], [r * 0.78, h * 0.5, shade(tones[1], 0.5), SKIN.STRAW]);
  K.turn([0, 0, 0], 'y', P, { sides, staves: true, vary: true });
  K.disc([0, h * 0.62, 0], 'y', r * 0.86, 0x2c2114, { sides, stuff: SKIN.DARK });
  if (fill) for (let k = 0; k < 6; k++) {
    const a = k * 2.4 + seed;
    const q = r * 0.6 * Math.sqrt(k / 6);
    K.orb([Math.cos(a) * q, h * 0.94 + (1 - q / r) * 0.06, Math.sin(a) * q], r * 0.32, fill[k % fill.length], { rows: 3, sides: 6, from: 0.3, stuff: SKIN.LEAF });
  }
}

/** The skull of a horned beast looking along +z, its muzzle down: `s` from crown to muzzle, the crown at y = s. */
export function beastSkull(K, s, { bone = BONE, mark = null } = {}) {
  const S = [[1, 0.13, 0.0, 0.1], [0.9, 0.25, -0.02, 0.24], [0.66, 0.27, -0.02, 0.27], [0.48, 0.16, 0.0, 0.25], [0.16, 0.13, 0.02, 0.2], [0, 0.11, 0.04, 0.13]].map((v) => v.map((q) => q * s));
  K.next();
  for (let k = 1; k < S.length; k++) {
    const ring = ([y, w, z0, z1]) => [[-w, y, z0], [w, y, z0], [w, y, (z0 + z1) / 2], [w * 0.5, y, z1], [-w * 0.5, y, z1], [-w, y, (z0 + z1) / 2]];
    const [a, b] = [ring(S[k - 1]), ring(S[k])];
    K.of(SKIN.BONE, UP);
    for (let j = 1; j < 6; j++) {
      const i = (j + 1) % 6;
      const m = [(a[j][0] + a[i][0]) / 2, 0, (a[j][2] + a[i][2]) / 2 - s * 0.08];
      K.face([a[j], a[i], b[i], b[j]], m, shade(bone, 1.04 - k * 0.03));
    }
  }
  const [t, u] = [S[0], S[5]];
  K.face([[-t[1], t[0], t[2]], [t[1], t[0], t[2]], [t[1] * 0.5, t[0], t[3]], [-t[1] * 0.5, t[0], t[3]]], UP, bone);
  K.face([[-u[1], 0, u[2]], [u[1], 0, u[2]], [u[1] * 0.5, 0, u[3]], [-u[1] * 0.5, 0, u[3]]], [0, -1, 0], shade(bone, 0.6));
  K.of();
  for (const x of [-1, 1]) {
    K.disc([x * s * 0.205, s * 0.68, s * 0.205], [x * 0.75, 0.05, 0.66], s * 0.095, 0x1c1714, { sides: 7, stuff: SKIN.DARK });
    K.disc([x * s * 0.04, s * 0.1, s * 0.19], [x * 0.3, -0.1, 1], s * 0.034, 0x2a221c, { sides: 5, stuff: SKIN.DARK, squash: 1.7 });
  }
  if (mark != null) K.of(SKIN.PLASTER).face([[0, s * 0.92, s * 0.25], [s * 0.05, s * 0.74, s * 0.275], [0, s * 0.42, s * 0.258], [-s * 0.05, s * 0.74, s * 0.275]], [0, 0, 1], mark);
  K.of();
}

/** A split fish hung by its tail from (x, y, z), `len` long, its side to +z. */
export function fish(K, x, y, z, len, k = 0) {
  const c = [0xb8c4cc, 0xa8b8bc, 0xc8c0b0][k % 3];
  K.line([[x, y, z], [x, y - 0.22, z]], 0.012, CORD, { sides: 4 });
  const P = (t) => y - 0.2 - t * len * 0.78;
  const w = [0.025, 0.03, 0.07, 0.092, 0.085, 0.055, 0.02];
  const ts = [0, 0.1, 0.32, 0.55, 0.76, 0.92, 1];
  K.turn([x, 0, z], [0, -1, 0], ts.map((t, i) => [w[i] || 0.001, -P(t), i > 4 ? shade(c, 0.82) : i < 3 ? shade(c, 0.94) : c, SKIN.LEAF]), { sides: 7, grain: 'along' });
  K.next();
  K.of(SKIN.LEAF);
  for (const [n, q] of [[[0, 0, 1], 1], [[0, 0, -1], 0.8]]) {
    K.face([[x, P(0.06), z], [x - 0.085, P(-0.13), z], [x, P(-0.06), z], [x + 0.085, P(-0.13), z]], n, shade(0x8a9aa8, q));
    K.face([[x, P(0.3), z], [x + 0.13, P(0.44), z], [x + 0.06, P(0.62), z]], n, shade(0x8a9aa8, q));
    // The belly, opened and red.
    K.face([[x, P(0.3), z + n[2] * 0.078], [x + 0.022, P(0.5), z + n[2] * 0.096], [x + 0.012, P(0.76), z + n[2] * 0.09], [x - 0.022, P(0.62), z + n[2] * 0.096]], n, shade(0xb8604a, q));
  }
  for (const s of [-1, 1]) K.disc([x + s * 0.052, P(0.9), z + 0.045], [s, 0, 0.7], 0.014, SOOT, { sides: 5, stuff: SKIN.DARK });
  K.of();
}
