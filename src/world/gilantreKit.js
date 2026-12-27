import { hash3 } from '../engine/voxel.js';
import { Joiner, SKIN, pieces, shade } from './joinery.js';
import { go, unit } from './cutKit.js';
import { BRASS_C, IRON_C, IRON_DARK, OAK, OAK_DARK, ROPE_C, column, lantern, sack, sag, sword } from './furnish.js';

/**
 * Gilantre's stone, brick and gilt: the city wall and its towers and gates, the arena, and what stands in its streets.
 * Red brick between pale ashlar, trimmed with gilt and hung with crimson. The bricks and blocks of a field are faces with
 * their joints cut in (`field`), so a wall of a hundred bricks stays light; what stands proud is built whole.
 *
 * Metres, y up, each piece standing on y = 0 about its own middle.
 */

const TAU = Math.PI * 2;
const UP = [0, 1, 0];
export const BRICKS = [0x9a4236, 0xa94c3e, 0x86382e, 0xb4584a, 0x7a342e, 0xa3483c];
export const ASHLAR = [0xc9bfac, 0xd6ccb8, 0xbdb29e, 0xddd3bf, 0xcfc4ae];
const PALE_STONE = 0xd8cebb;
const GILT = BRASS_C;
const CRIMSON = 0x9a2422;
const LEAVES = [0x3f8a3c, 0x55a046, 0x2f7434, 0x68b04e];

const pick = (list, a, b, s) => list[Math.floor(hash3(a, b, s, 700) * list.length)];

/**
 * A field of bricks or blocks: from `o`, `w` along `u` and `h` up, its face the way u × up points. Each is one face with its
 * joints; one in `proud` stands out a little. `open(y)` gives [l, r] of an opening at that height, or null.
 */
export function field(K, o, u, w, h, tones, { row = 0.16, long = 0.36, stuff = SKIN.CLAY, seed = K.seed, open = null, proud = 0.05, out = 0.014, tone = null } = {}) {
  const n = [-u[2] || 0, 0, u[0]];
  const rows = Math.max(1, Math.round(h / row));
  const q = h / rows;
  const at = (x, y, d = 0) => [o[0] + u[0] * x + n[0] * d, o[1] + y, o[2] + u[2] * x + n[2] * d];
  K.of(stuff, u);
  for (let r = 0; r < rows; r++) {
    const [ya, yb] = [r * q, (r + 1) * q];
    const [A, B] = open ? [open(o[1] + ya + 0.004), open(o[1] + yb - 0.004)] : [null, null];
    let spans = [[0, w, 0, w]];
    if (A && B) spans = [[0, A[0], 0, B[0]], [A[1], w, B[1], w]];
    else if (A) spans = [[0, A[0], 0, (A[0] + A[1]) / 2], [A[1], w, (A[0] + A[1]) / 2, w]];
    spans.forEach(([la, ra, lb, rb], s) => {
      if (ra - la + rb - lb < 0.03) return;
      const m = Math.max(1, Math.round((ra - la + rb - lb) / 2 / long));
      const cut = [0];
      for (let k = r % 2 ? 0.5 : 1; k < m; k++) cut.push((k + (hash3(r, k * 2 + s * 40, seed, 701) - 0.5) * 0.16) / m);
      if (r % 2 && m > 0) cut.push((m - 0.5) / m);
      const T = [...new Set(cut)].filter((t) => t < 1).concat(1);
      for (let k = 1; k < T.length; k++) {
        K.next();
        const [t0, t1] = [T[k - 1], T[k]];
        const P = [[la + (ra - la) * t0, ya], [la + (ra - la) * t1, ya], [lb + (rb - lb) * t1, yb], [lb + (rb - lb) * t0, yb]];
        const c = tone?.(P[0][0], P[1][0], r, k) ?? pick(tones, r, k + s * 50, seed);
        const up = proud && P[1][0] < w - 0.001 && P[0][0] > 0.001 && hash3(r, k + s * 30, seed, 702) < proud ? out : 0;
        K.face(P.map(([x, y]) => at(x, y, up)), n, c, { rims: up ? [1, 1, 1, 1] : [-1, -1, -1, -1] });
        if (up) for (const [a, b, d] of [[2, 3, UP], [1, 2, u], [3, 0, [-u[0], 0, -u[2]]]]) K.face([at(...P[a], up), at(...P[b], up), at(...P[b]), at(...P[a])], d, shade(c, 0.9));
      }
    });
  }
  K.of();
}

/** The four sides of a block as fields of bricks or blocks. `sides` picks them; `open` cuts the z faces. */
export function fieldBox(K, x0, y0, z0, x1, y1, z1, tones, { sides = 'zZxX', open = null, ...o } = {}) {
  const h = y1 - y0;
  if (sides.includes('Z')) field(K, [x0, y0, z1], [1, 0, 0], x1 - x0, h, tones, { ...o, open: open && ((y) => open(y, 1)) });
  if (sides.includes('z')) field(K, [x1, y0, z0], [-1, 0, 0], x1 - x0, h, tones, { ...o, seed: (o.seed ?? K.seed) + 1, open: open && ((y) => open(y, -1)) });
  if (sides.includes('X')) field(K, [x1, y0, z1], [0, 0, -1], z1 - z0, h, tones, { ...o, seed: (o.seed ?? K.seed) + 2 });
  if (sides.includes('x')) field(K, [x0, y0, z0], [0, 0, 1], z1 - z0, h, tones, { ...o, seed: (o.seed ?? K.seed) + 3 });
}

/** A course of whole blocks side by side along x, through the wall. */
export function course(K, x0, x1, y0, y1, z0, z1, n, tones, { skip = 'n', ends = true, stuff = SKIN.STONE, top = 0 } = {}) {
  K.of(stuff);
  for (let k = 0; k < n; k++) {
    const t = (i) => (i === 0 || i === n ? i / n : (i + (hash3(i, n, K.seed, 703) - 0.5) * 0.3) / n);
    const [a, b] = [x0 + (x1 - x0) * t(k), x0 + (x1 - x0) * t(k + 1)];
    const s = skip + (k || !ends ? 'd' : '') + (k < n - 1 || !ends ? 'b' : '');
    const c = Array.isArray(tones) ? pick(tones, k, n, K.seed) : tones;
    K.next();
    K.hexa([[a, y0, z0], [b, y0, z0], [b, y0, z1], [a, y0, z1], [a, y1, z0 + top], [b, y1, z0 + top], [b, y1, z1 - top], [a, y1, z1 - top]], c, { skip: s });
  }
  K.of();
}

/** A round arch through a wall between z0 and z1: its wedge stones on both faces, its soffit and its jambs. */
export function arch(K, cx, foot, spring, rx, ry, z0, z1, tones, { n = 9, thick = 0.2, out = 0.03, key = null, jamb = shade(PALE_STONE, 0.86), sides = 'zZ', keyUp = 0.1, deep = null } = {}) {
  const at = (a, r, z) => [cx - Math.cos(a) * (rx + r), spring + Math.sin(a) * (ry + r), z];
  K.of(SKIN.STONE);
  for (let k = 0; k < n; k++) {
    const isKey = key != null && k === (n - 1) / 2;
    const g = 0.006;
    const [a, b] = [(k / n) * Math.PI + g, ((k + 1) / n) * Math.PI - g];
    const m = (a + b) / 2;
    const [a0, b0] = [(k / n) * Math.PI, ((k + 1) / n) * Math.PI];
    const c = isKey ? key : pick(tones, k, 3, K.seed);
    const [t, o] = isKey ? [thick + keyUp, out + 0.035] : [thick, out];
    K.next();
    K.of(isKey ? SKIN.BRASS : SKIN.STONE);
    const rad = [-Math.cos(m), Math.sin(m), 0];
    for (const [z, s] of [[z1, 1], [z0, -1]]) {
      if (!sides.includes(s > 0 ? 'Z' : 'z')) continue;
      const f = z + s * o;
      K.face([at(a, 0, f), at(b, 0, f), at(b, t, f), at(a, t, f)], [0, 0, s], c, { rims: [1, 1, 1, 1] });
      K.face([at(a, t, f), at(b, t, f), at(b, t, z), at(a, t, z)], rad, shade(c, 0.94));
      K.face([at(a0, 0, f), at(b0, 0, f), at(b0, 0, deep ?? 0), at(a0, 0, deep ?? 0)], [-rad[0], -rad[1], 0], shade(c, 0.82), { rims: [1, -1, 0, -1] });
      if (isKey) for (const [q, d] of [[a, -1], [b, 1]]) K.face([at(q, 0, f), at(q, t, f), at(q, t, z), at(q, 0, z)], [Math.sin(q) * d, Math.cos(q) * d, 0], shade(c, 0.85));
    }
  }
  if (jamb != null && spring > foot) {
    K.next();
    K.of(SKIN.STONE);
    for (const s of [-1, 1]) K.face([[cx + s * rx, foot, z0], [cx + s * rx, foot, z1], [cx + s * rx, spring, z1], [cx + s * rx, spring, z0]], [-s, 0, 0], jamb, { rims: [0, 1, 0, 1] });
  }
  K.of();
}
/** The opening under such an arch, for `field`: [l, r] at height y, measured from x0 (or from x1 on the back). */
export const under = (cx, foot, spring, rx, ry, x0, x1) => (y, s) => {
  if (y < foot || y > spring + ry) return null;
  const h = y < spring ? rx : rx * Math.sqrt(Math.max(0, 1 - ((y - spring) / ry) ** 2));
  return s > 0 ? [cx - h - x0, cx + h - x0] : [x1 - cx - h, x1 - cx + h];
};

/** A brick tooth of a parapet under a stone cap. */
function merlon(K, x, z, w, d, y0, y1, { cap = 0.12, tones = BRICKS, over = 0.02, stuff = SKIN.CLAY, row = 0.16 } = {}) {
  fieldBox(K, x - w / 2, y0, z - d / 2, x + w / 2, y1 - cap, z + d / 2, tones, { proud: 0, stuff, row, seed: K.seed + Math.round(x * 31 + z * 17) });
  const [a, b] = [w / 2 + over, d / 2 + over];
  K.next();
  K.of(SKIN.STONE);
  const e = Math.min(a, b) * 0.55;
  K.box(x - a, y1 - cap, z - b, x + a, y1 - cap * 0.55, z + b, PALE_STONE, { skip: 'f', keep: true });
  K.hexa([[x - a, y1 - cap * 0.55, z - b], [x + a, y1 - cap * 0.55, z - b], [x + a, y1 - cap * 0.55, z + b], [x - a, y1 - cap * 0.55, z + b], [x - a + e, y1, z - b + e], [x + a - e, y1, z - b + e], [x + a - e, y1, z + b - e], [x - a + e, y1, z + b - e]], PALE_STONE, { skip: 'n' });
  K.of();
}

/** Gilantre's badge: a gilt sun over a crenelled bar, about a point, `s` across, facing the way z × `f` points. */
function badge(K, x, y, z, s, f = 1, color = GILT) {
  K.of(SKIN.BRASS);
  const t = 0.02 * f;
  K.disc([x, y + s * 0.12, z + t], [0, 0, f], s * 0.24, color, { sides: 8 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const p = (q, r) => [x + Math.cos(q) * r, y + s * 0.12 + Math.sin(q) * r, z + t * 0.8];
    K.face([p(a - 0.24, s * 0.27), p(a, s * 0.42), p(a + 0.24, s * 0.27)], [0, 0, f], shade(color, 1.05));
  }
  K.box(x - s * 0.34, y - s * 0.46, z, x + s * 0.34, y - s * 0.36, z + t, color, { skip: f > 0 ? 'a' : 'c' });
  K.of();
}

/** A few leaves about a point, held out the way `out` points. */
export function tuft(K, at, r, { n = 5, tones = LEAVES, seed = 1, out = UP, wide = 0.4 } = {}) {
  K.of(SKIN.LEAF);
  const f = unit(out);
  const u = unit(Math.abs(f[1]) > 0.8 ? [f[1], -f[0], 0.001] : [f[2], 0, -f[0]]);
  const v = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + hash3(k, seed, 1, 704) * 1.2;
    const l = r * (0.75 + hash3(k, seed, 2, 704) * 0.5);
    const d = go(go([0, 0, 0], u, Math.cos(a)), v, Math.sin(a));
    const s = go(go([0, 0, 0], u, -Math.sin(a) * l * wide), v, Math.cos(a) * l * wide);
    const m = go(go(at, d, l * 0.55), f, l * 0.34);
    const e = go(go(at, d, l), f, l * 0.12);
    K.next();
    K.face([at, go(m, s, 0.5), e, go(m, s, -0.5)], go(f, d, 0.25), pick(tones, k, seed, 5), { tones: [0.75, 1, 1.1, 1] });
  }
  K.of();
}

/* ------------------------------------------------ the wall and its gates ------------------------------------------------ */

/**
 * A length of the curtain wall, 2.1 by 3.3: brick on a stone foot, coped, with a tooth in its middle and one on the stone
 * pier that hides the joint with the next (`both` for a length that stands alone).
 */
export function buildCityWall(seed = 3, both = false) {
  const K = new Joiner(seed);
  K.foot = 0.7;
  K.vary = 0.05;
  const d = 0.262;
  course(K, -1.05, 1.05, 0, 0.27, -0.3, 0.3, 3, ASHLAR, { top: 0.03 });
  // Burnt headers draw a lozenge on the brick.
  const tone = (a, b, r) => {
    const x = (a + b) / 2;
    const s = Math.abs(((x / 0.94 + (r % 14) / 7 + 8) % 2) - 1);
    return Math.abs(s - Math.abs((((r + 7) % 14) / 7 - 1))) < 0.085 ? 0x5c2c2c : null;
  };
  for (const s of [1, -1]) {
    const o = s > 0 ? [-0.98, 0.27, d] : [0.98, 0.27, -d];
    field(K, o, [s, 0, 0], 1.96, 2.24, BRICKS, { row: 0.16, long: 0.33, seed: seed + s, tone });
  }
  for (const s of [-1, 1]) K.of(SKIN.CLAY).face([[s * 0.98, 0.2, -d], [s * 0.98, 0.2, d], [s * 0.98, 2.51, d], [s * 0.98, 2.51, -d]], [s, 0, 0], BRICKS[2]);
  course(K, -1.05, 1.05, 2.5, 2.7, -0.3, 0.3, 3, ASHLAR, { skip: '' });
  merlon(K, 0, 0, 0.42, 0.5, 2.7, 3.3);
  for (const x of both ? [-0.777, 0.777] : [0.777]) {
    const p = 0.292;
    fieldBox(K, x - 0.18, 0.25, -p, x + 0.18, 2.52, p, ASHLAR, { stuff: SKIN.STONE, row: 0.38, long: 0.6, proud: 0, seed: seed + 9 });
    merlon(K, x, 0, 0.42, 0.5, 2.7, 3.3);
  }
  return pieces(K);
}

/** A gate tower, 1.62 square and 5.94 high: brick with stone quoins, arched windows to z, a corbelled crown with a gilt band. */
export function buildCityTower(seed = 5) {
  const K = new Joiner(seed);
  K.vary = 0.05;
  const [a, b] = [0.81, 0.7];
  fieldBox(K, -a, 0, -a, a, 0.36, a, ASHLAR, { stuff: SKIN.STONE, row: 0.36, long: 0.55, proud: 0 });
  course(K, -a, a, 0.36, 0.52, -a, a, 1, PALE_STONE, { top: 0.1 });
  const w = { cx: 0, foot: 3.36, spring: 3.86, r: 0.26 };
  const hole = under(0, w.foot, w.spring, w.r, w.r, -b, b);
  const opts = { row: 0.18, long: 0.37, seed };
  fieldBox(K, -b, 0.5, -b, b, 2.44, b, BRICKS, opts);
  fieldBox(K, -b, 2.6, -b, b, 4.72, b, BRICKS, { ...opts, row: 0.19, seed: seed + 20, open: hole });
  course(K, -b - 0.05, b + 0.05, 2.42, 2.6, -b - 0.05, b + 0.05, 1, ASHLAR[1], { skip: '', top: 0.035 });
  // Quoins, every other one, long and short by turns.
  K.of(SKIN.STONE);
  for (const [y0, n] of [[0.52, 5], [2.62, 5]]) for (let k = 0; k < n; k++) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const y = y0 + k * 0.372;
    const [lx, lz] = k % 2 ? [0.3, 0.19] : [0.19, 0.3];
    const e = 0.02;
    const [x, z] = [sx * (b + e), sz * (b + e)];
    const c = pick(ASHLAR, k + sx, sz + 3, seed);
    const h = 0.2;
    K.next();
    K.face([[x, y, z], [x - sx * lx, y, z], [x - sx * lx, y + h, z], [x, y + h, z]], [0, 0, sz], c, { rims: [1, 1, 1, 1] });
    K.face([[x, y, z], [x, y, z - sz * lz], [x, y + h, z - sz * lz], [x, y + h, z]], [sx, 0, 0], c, { rims: [1, 1, 1, 1] });
    K.face([[x, y + h, z], [x - sx * lx, y + h, z], [x - sx * lx, y + h, z - sz * e], [x, y + h, z - sz * lz]], UP, c);
    K.face([[x - sx * lx, y, z], [x - sx * lx, y + h, z], [x - sx * lx, y + h, z - sz * e], [x - sx * lx, y, z - sz * e]], [-sx, 0, 0], shade(c, 0.8));
  }
  // The windows: a stone arch, a sill, leaded glass set back in it.
  for (const s of [-1, 1]) K.in([0, 0, 0], s > 0 ? 0 : Math.PI, () => {
    arch(K, 0, w.foot, w.spring, w.r, w.r, 0, b, ASHLAR, { n: 7, thick: 0.13, sides: 'Z', deep: b - 0.12, jamb: ASHLAR[2] });
    K.of(SKIN.STONE).box(-0.4, w.foot - 0.1, b - 0.02, 0.4, w.foot, b + 0.07, PALE_STONE, { skip: 'a' });
    const pts = [[-w.r, w.foot], [w.r, w.foot], ...Array.from({ length: 6 }, (_, k) => [Math.cos((k / 5) * Math.PI) * w.r, w.spring + Math.sin((k / 5) * Math.PI) * w.r])].map(([x, y]) => [x, y, b - 0.12]);
    K.of(SKIN.ICE).face(pts, [0, 0, 1], 0x4f86a8);
    K.of(SKIN.IRON);
    K.box(-0.012, w.foot, b - 0.12, 0.012, w.spring + w.r, b - 0.1, IRON_DARK, { skip: 'nfa' });
    for (const y of [3.52, 3.7, 3.88]) K.box(-w.r, y - 0.01, b - 0.12, w.r, y + 0.01, b - 0.1, IRON_DARK, { skip: 'abd'.replace('b', '').replace('d', '') });
    K.of();
  });
  // Arrow loops on the other two sides.
  for (const s of [-1, 1]) K.in([0, 0, 0], (s * Math.PI) / 2, () => {
    K.box(-0.15, 3.3, b - 0.01, 0.15, 4.1, b + 0.03, ASHLAR[1], { stuff: SKIN.STONE, skip: 'a' });
    K.box(-0.035, 3.42, b + 0.03, 0.035, 3.98, b + 0.034, 0x1c1a1e, { stuff: SKIN.DARK, skip: 'anfbd' });
  });
  // Corbels carry the crown out.
  K.of(SKIN.STONE);
  for (let q = 0; q < 4; q++) K.in([0, 0, 0], (q * Math.PI) / 2, () => {
    for (const x of [-0.6, -0.2, 0.2, 0.6]) {
      K.next();
      K.hexa([[x - 0.07, 4.42, b - 0.01], [x + 0.07, 4.42, b - 0.01], [x + 0.07, 4.42, b + 0.02], [x - 0.07, 4.42, b + 0.02], [x - 0.07, 4.76, b - 0.01], [x + 0.07, 4.76, b - 0.01], [x + 0.07, 4.7, b + 0.09], [x - 0.07, 4.7, b + 0.09]], pick(ASHLAR, q, x * 10, seed), { skip: 'fa' });
    }
  });
  course(K, -0.79, 0.79, 4.7, 4.98, -0.79, 0.79, 1, ASHLAR[1], { skip: '' });
  K.of(SKIN.BRASS).box(-a, 4.98, -a, a, 5.08, a, GILT);
  course(K, -0.79, 0.79, 5.08, 5.22, -0.79, 0.79, 1, PALE_STONE);
  for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || z) merlon(K, x * 0.62, z * 0.62, 0.32, 0.32, 5.22, 5.94, { cap: 0.16, over: 0.018, row: 0.19 });
  return pieces(K);
}

/** The beam of masonry over a gate, 12.48 long: brick panels between stone piers, gilt mouldings, a toothed coping, the city's sun. */
export function buildCityLintel(seed = 7) {
  const K = new Joiner(seed);
  K.foot = 1;
  K.vary = 0.05;
  const L = 6.24;
  const n = 8;
  course(K, -L, L, 0.1, 0.32, -0.58, 0.58, 12, ASHLAR, { skip: 'f' });
  K.of(SKIN.BRASS).box(-L, 0, -0.62, L, 0.1, 0.62, GILT, { skip: '' });
  for (const s of [1, -1]) field(K, [-s * (L - 0.02), 0.32, s * 0.53], [s, 0, 0], (L - 0.02) * 2, 0.86, BRICKS, { row: 0.172, long: 0.42, seed: seed + s });
  for (const s of [-1, 1]) K.of(SKIN.CLAY).face([[s * (L - 0.02), 0.3, -0.53], [s * (L - 0.02), 0.3, 0.53], [s * (L - 0.02), 1.2, 0.53], [s * (L - 0.02), 1.2, -0.53]], [s, 0, 0], BRICKS[2]);
  for (let k = 0; k <= n; k++) {
    const x = -L + 0.2 + ((L * 2 - 0.4) * k) / n;
    if (k === n / 2) continue;
    K.of(SKIN.STONE).box(x - 0.17, 0.32, -0.585, x + 0.17, 1.18, 0.585, pick(ASHLAR, k, 1, seed), { skip: 'nf' });
  }
  K.of(SKIN.BRASS).box(-L, 1.16, -0.64, L, 1.26, 0.64, GILT, { skip: '' });
  course(K, -L, L, 1.26, 1.38, -0.6, 0.6, 10, ASHLAR);
  for (let k = 0; k < 12; k++) course(K, -L + 0.08 + k * 1.04, -L + 0.08 + k * 1.04 + 0.64, 1.38, 1.6, -0.52, 0.52, 1, pick(ASHLAR, k, 2, seed), { top: 0.05 });
  // The sun over the way, on a crimson field, to both sides.
  for (const s of [-1, 1]) {
    K.of(SKIN.STONE).box(-0.52, 0.3, s * 0.52, 0.52, 1.2, s * 0.6, PALE_STONE, { skip: s > 0 ? 'a' : 'c' });
    K.of(SKIN.CLOTH).box(-0.42, 0.37, s * 0.6, 0.42, 1.12, s * 0.612, CRIMSON, { skip: s > 0 ? 'a' : 'a' });
    badge(K, 0, 0.75, s * 0.612, 0.62, s);
  }
  return pieces(K);
}

/** The foot of the portcullis as it hangs, 4.8 wide: pointed iron bars through two riveted rails, a gilt beam over them. */
export function buildGrate() {
  const K = new Joiner(8);
  K.foot = 1;
  K.of(SKIN.IRON);
  for (let k = 0; k < 13; k++) {
    const x = -2.28 + k * 0.38;
    K.next();
    K.box(x - 0.045, 0.14, -0.045, x + 0.045, 0.62, 0.045, 0x565b64, { skip: 'nf', keep: true });
    K.turn([x, 0, 0], 'y', [[0.001, 0], [0.064, 0.14, 0x4a4e56]], { sides: 4, spin: 0.125, smooth: false });
    for (const y of [0.235]) for (const s of [-1, 1]) K.box(x - 0.022, y - 0.022, s * 0.08, x + 0.022, y + 0.022, s * 0.095, 0x9aa0a8, { skip: s > 0 ? 'a' : 'a' });
  }
  K.box(-2.4, 0.18, -0.08, 2.4, 0.29, 0.08, 0x6a7079);
  K.box(-2.4, 0.44, -0.065, 2.4, 0.52, 0.065, 0x5c616a);
  K.of(SKIN.BRASS).box(-2.4, 0.62, -0.1, 2.4, 0.8, 0.1, GILT);
  K.of();
  return pieces(K);
}

/** A bay of a drawbridge's deck, 2.2 along x and 1.6 across: planks across it between two kerbs. */
export function buildDeck() {
  const K = new Joiner(9);
  K.foot = 1;
  K.vary = 0.1;
  K.boards([-1.1, 0.2, -0.8], [0, 0, 1.6], [2.2, 0, 0], 8, 0.2, (k) => [0x99653a, 0x8a5a34, 0xa36d40, 0x7f5230][Math.floor(hash3(k, 3, 9, 705) * 4)], { both: false, skip: '', gap: 0.012, warp: 0.006, stuff: SKIN.WOOD });
  for (const s of [-1, 1]) {
    K.of(SKIN.WOOD).box(-1.1, 0.2, s * 0.62, 1.1, 0.3, s * 0.8, 0x5e3c24, { skip: 'n' });
    for (const x of [-0.8, 0.8]) K.of(SKIN.IRON).box(x - 0.03, 0.3, s * 0.68, x + 0.03, 0.306, s * 0.74, IRON_C, { skip: 'nabcd' });
  }
  K.of();
  return pieces(K);
}

/** A bridge post: squared oak with an iron collar and a pale weathered cap. */
export function buildBridgePost() {
  const K = new Joiner(11);
  const w = 0.13;
  K.of(SKIN.WOOD).box(-w, 0, -w, w, 1.1, w, 0x6f4729, { skip: 'nf' });
  K.of(SKIN.IRON).box(-w - 0.012, 0.86, -w - 0.012, w + 0.012, 0.95, w + 0.012, IRON_C, { skip: 'n' });
  K.of(SKIN.WOOD).box(-0.16, 1.1, -0.16, 0.16, 1.17, 0.16, 0xc8b070, { skip: 'f' });
  K.turn([0, 1.17, 0], 'y', [[0.226, 0], [0.03, 0.11, 0xd2bb7c, SKIN.WOOD], [0, 0.11, 0xd2bb7c, SKIN.WOOD]], { sides: 4, spin: 0.125, smooth: false });
  K.of();
  return pieces(K);
}

/** A bollard stone of the quays: a battered block with a dressed head. */
export function buildQuay() {
  const K = new Joiner(31);
  K.of(SKIN.STONE);
  K.next();
  const ring = (r, y) => [[-r, y, -r], [r, y, -r], [r, y, r], [-r, y, r]];
  K.hexa([...ring(0.48, 0), ...ring(0.45, 0.26)], ASHLAR[2], { skip: 'nf' });
  K.next();
  K.hexa([...ring(0.45, 0.26), ...ring(0.42, 0.48)], ASHLAR[0], { skip: 'nf' });
  K.next();
  K.of(SKIN.STONE).turn([0, 0, 0], 'y', [[0.61, 0.27], [0.594, 0.48, ASHLAR[0]], [0.4, 0.5, ASHLAR[1]], [0.33, 0.55, ASHLAR[1]], [0.42, 0.62, ASHLAR[3]], [0.4, 0.69, ASHLAR[3]], [0.3, 0.72, ASHLAR[3]], [0, 0.72, ASHLAR[3]]].slice(2), { sides: 8, spin: 1 / 16 });
  K.face(ring(0.42, 0.48), UP, ASHLAR[0], { rims: [1, 1, 1, 1] });
  K.of();
  return pieces(K);
}

/** A gate chain from [0, 1, .06], sagging to y .12 at the middle and up again to x 4.32. */
export function buildGateChain() {
  const K = new Joiner(14);
  K.foot = 1;
  const pts = sag([0.06, 0.94, 0.06], [4.26, 0.94, 0.06], 0.74, 24);
  // Links by turns flat and on edge.
  const L = 0.5;
  let left = L * 0.4;
  let k = 0;
  for (let q = 1; q < pts.length; q++) {
    const d = Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1]);
    const f = unit([pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1], 0]);
    let l = left;
    for (; l < d; l += L * 0.8, k++) {
      const c = go(pts[q - 1], f, l);
      const s = k % 2 ? [0, 0, 1] : [-f[1], f[0], 0];
      const col = shade(k % 2 ? 0x6a7079 : 0x565b64, 0.95 + hash3(k, 1, 14, 706) * 0.1);
      const e = k % 2 ? 0.044 : 0.085;
      const t = 0.045;
      const at = (a, b) => go(go(c, f, a * L * 0.46), s, b);
      K.of(SKIN.IRON);
      for (const w of [-1, 1]) K.bar(at(-1, w * e), at(1, w * e), t, t, col, { up: s });
      for (const w of [-1, 1]) K.bar(at(w * 0.9, -e), at(w * 0.9, e), t, t, col, { up: f, skip: 'nf' });
    }
    left = l - d;
  }
  K.of();
  return pieces(K);
}

/** A flag on a standing pole: the crimson hangs from a cross-arm on the pole's +x side, y 1.4 to 2.3. */
export function buildCityBanner(seed = 19) {
  const K = new Joiner(seed);
  K.rod([0, 0, 0], [0, 2.3, 0], [0.042, 0.032], 0x6f4729, { sides: 7, stuff: SKIN.WOOD, ends: '' });
  K.turn([0, 2.28, 0], 'y', [[0.034, 0], [0.052, 0.02, GILT, SKIN.BRASS], [0.044, 0.045, GILT, SKIN.BRASS], [0, 0.12, GILT, SKIN.BRASS]], { sides: 7 });
  K.rod([-0.06, 2.24, 0], [0.86, 2.24, 0], 0.018, 0x6f4729, { sides: 5, stuff: SKIN.WOOD });
  K.orb([0.86, 2.24, 0], 0.032, GILT, { rows: 3, sides: 6, stuff: SKIN.BRASS });
  const [nu, nv] = [6, 6];
  const z = (x, y) => Math.sin(x * 9 + 0.6) * 0.03 * (0.3 + y) + Math.sin(y * 5) * 0.018;
  K.cloth(nu, nv, (i, j) => {
    const cut = 1 - Math.abs((i / nu) * 2 - 1);
    const y = (j / nv) * (0.96 - cut * 0.2);
    const x = 0.09 + (i / nu) * 0.72;
    return [x, 2.23 - y, z(x, y)];
  }, (i, j) => (i === 0 || i === nu - 1 || j === nv - 1 ? GILT : CRIMSON), { seams: true, out: [0, 0, 1] });
  for (const s of [1, -1]) badge(K, 0.45, 1.88, z(0.45, 0.35) + (s > 0 ? 0.008 : -0.018), 0.4, s);
  return pieces(K);
}

/** A hanging for the wall's inner face: crimson with gilt bars, from an oak bracket on a post at x = 0. */
export function buildWallCloth(seed = 21) {
  const K = new Joiner(seed);
  K.foot = 1;
  K.of(SKIN.WOOD).box(-0.07, 0, -0.02, 0.05, 1.2, 0.12, 0x6a4328, { skip: '' });
  K.box(-0.08, 1.16, -0.04, 0.88, 1.27, 0.06, 0x5c4038);
  K.bar([0.0, 0.82, 0.05], [0.26, 1.18, 0.02], 0.05, 0.05, 0x5c4038, { stuff: SKIN.WOOD, skip: 'nf' });
  K.cloth(5, 7, (i, j) => {
    const x = 0.1 + (i / 5) * 0.72;
    const y = (j / 7) * 0.76;
    return [x, 1.16 - y, 0.03 + Math.sin(x * 10) * 0.02 * (0.4 + y) + (y > 0.3 ? 0.012 : 0)];
  }, (i, j) => (j === 1 || j === 5 ? GILT : j === 6 ? shade(CRIMSON, 0.86) : CRIMSON), { seams: true, out: [0, 0, 1] });
  for (let k = 0; k < 9; k++) {
    const x = 0.14 + k * 0.08;
    K.bar([x, 0.4, 0.05], [x, 0.33, 0.052], 0.022, 0.014, GILT, { stuff: SKIN.ROPE, skip: 'nf' });
  }
  return pieces(K);
}

/* ------------------------------------------------ the arena ------------------------------------------------ */

/** A bay of the arena's outer ring, 3.6 by 5.8: an open arcade on half-columns, a gallery with a crimson hanging, a toothed attic. */
export function buildArenaBay(seed = 60) {
  const K = new Joiner(seed);
  K.vary = 0.05;
  const [x0, x1, d] = [-1.8, 1.8, 0.4];
  const S = { stuff: SKIN.STONE, proud: 0.05, out: 0.018 };
  const [lo, hi] = [{ foot: 0, spring: 0.86, r: 1.04 }, { foot: 2.86, spring: 3.4, r: 0.68 }];
  fieldBox(K, x0, 0, -d, x1, 2.16, d, ASHLAR, { ...S, row: 0.31, long: 0.6, open: under(0, lo.foot, lo.spring, lo.r, lo.r, x0, x1) });
  arch(K, 0, lo.foot, lo.spring, lo.r, lo.r, -d, d, ASHLAR, { n: 11, thick: 0.2, key: GILT, keyUp: 0.12 });
  course(K, x0, x1, 2.16, 2.38, -d - 0.04, d + 0.04, 4, ASHLAR, { skip: 'f' });
  course(K, x0, x1, 2.38, 2.56, -0.5, 0.5, 3, ASHLAR, { skip: '' });
  fieldBox(K, x0, 2.56, -d, x1, 4.76, d, ASHLAR, { ...S, row: 0.3, long: 0.6, seed: seed + 5, open: under(0, 2.86, hi.spring, hi.r, hi.r, x0, x1) });
  arch(K, 0, hi.foot, hi.spring, hi.r, hi.r, -d, d, [0xe8e0d2, 0xa83c34], { n: 9, thick: 0.16, key: GILT, keyUp: 0.08 });
  K.of(SKIN.STONE).box(-0.86, 2.76, -0.47, 0.86, 2.86, 0.47, PALE_STONE);
  course(K, x0, x1, 4.76, 4.98, -d - 0.04, d + 0.04, 4, ASHLAR, { skip: 'f' });
  course(K, x0, x1, 4.98, 5.2, -0.5, 0.5, 3, ASHLAR, { skip: '' });
  for (const x of [-1.17, 0, 1.17]) {
    course(K, x - 0.3, x + 0.3, 5.2, 5.66, -0.36, 0.36, 1, pick(ASHLAR, x * 10, 4, seed), { skip: 'nf' });
    course(K, x - 0.34, x + 0.34, 5.66, 5.8, -0.41, 0.41, 1, PALE_STONE, { skip: '', top: 0.1 });
  }
  // Half-columns stand before both storeys, outside and in.
  for (const s of [-1, 1]) for (const x of [-1.44, 1.44]) for (const [y0, y1, r] of [[0, 2.16, 0.15], [2.56, 4.76, 0.12]]) {
    K.of(SKIN.STONE).box(x - r * 1.25, y0, s * (d - 0.02), x + r * 1.25, y0 + 0.16, s * 0.5, PALE_STONE, { skip: s > 0 ? 'na' : 'na' });
    const half = s > 0 ? 0 : 0.5;
    const R = Math.min(r, 0.1);
    K.turn([x, 0, s * d], 'y', [[r, y0 + 0.16], [r * 0.86, y1 - 0.2, PALE_STONE], [r * 1.1, y1 - 0.12, GILT, SKIN.BRASS]], { sides: 5, from: half, to: half + 0.5, squash: (R / r) * 0.9, stuff: SKIN.STONE });
    K.box(x - r * 1.3, y1 - 0.12, s * (d - 0.02), x + r * 1.3, y1, s * 0.49, PALE_STONE, { skip: 'a' });
  }
  // The hanging in the gallery's arch.
  K.rod([-hi.r, 3.86, 0], [hi.r, 3.86, 0], 0.025, OAK_DARK, { sides: 5, stuff: SKIN.WOOD, ends: '' });
  const z = (x, y) => Math.sin(x * 8) * 0.03 * (0.4 + y);
  K.cloth(6, 4, (i, j) => {
    const x = (i / 6 - 0.5) * 1.02;
    const y = (j / 4) * (0.86 - (1 - Math.abs((i / 6) * 2 - 1)) * 0.12);
    return [x, 3.85 - y, z(x, y)];
  }, (i, j) => (i === 0 || i === 5 || j === 3 ? GILT : CRIMSON), { seams: true, out: [0, 0, 1] });
  for (const s of [-1, 1]) {
    badge(K, 0, 3.52, z(0, 0.4) + (s > 0 ? 0.008 : -0.018), 0.44, s);
    K.of(SKIN.BRASS).turn([0, 5.0, s * 0.49], [0, 0, s], [[0.17, 0], [0.17, 0.008, GILT], [0.11, 0.01, GILT], [0, 0.01, shade(GILT, 1.15)]], { sides: 8, smooth: false });
  }
  K.of();
  return pieces(K);
}

/** Three steps of the arena's seats, 1.6 wide, rising toward +z; a cushion and a gilt number on them. */
export function buildArenaSeat(seed = 15) {
  const K = new Joiner(seed);
  for (let k = 0; k < 3; k++) {
    const [z, y] = [-0.6 + k * 0.4, k * 0.4];
    course(K, -0.77, 0.77, y, y + 0.31, z + 0.04, 0.58, 2, ASHLAR, { skip: 'nf' });
    course(K, -0.8, 0.8, y + 0.31, y + 0.4, z, 0.6, k % 2 ? 2 : 1, pick(ASHLAR, k, 9, seed), { skip: '' });
  }
  K.of(SKIN.CLOTH);
  K.next();
  K.hexa([[-0.7, 0.4, -0.12], [-0.3, 0.4, -0.12], [-0.3, 0.4, 0.14], [-0.7, 0.4, 0.14], [-0.67, 0.47, -0.09], [-0.33, 0.47, -0.09], [-0.33, 0.47, 0.11], [-0.67, 0.47, 0.11]], CRIMSON, { skip: 'n' });
  K.of(SKIN.BRASS).box(-0.1, 0.86, 0.225, 0.16, 1.04, 0.24, GILT, { skip: 'cn' });
  K.of();
  return pieces(K);
}

/** The imperial box, its front to -z: a hung podium, a gilt chair behind the rail, a crimson canopy on gilt posts. */
export function buildImperialBox(seed = 64) {
  const K = new Joiner(seed);
  course(K, -1.1, 1.1, 0, 0.16, -0.6, 0.6, 3, ASHLAR, { top: 0.03 });
  fieldBox(K, -1.0, 0.16, -0.5, 1.0, 1.02, 0.5, ASHLAR, { stuff: SKIN.STONE, row: 0.29, long: 0.55, proud: 0.08 });
  course(K, -1.08, 1.08, 1.02, 1.16, -0.58, 0.58, 3, ASHLAR, { skip: '' });
  K.of(SKIN.CLOTH).face([[-0.96, 1.164, -0.46], [0.96, 1.164, -0.46], [0.96, 1.164, 0.5], [-0.96, 1.164, 0.5]], UP, 0x8a2020, { rims: [1, 1, 1, 1] });
  // The cloth of state over the front.
  K.cloth(8, 4, (i, j) => {
    const x = (0.5 - i / 8) * 1.4;
    const y = (j / 4) * (0.74 + Math.abs((i / 8) * 2 - 1) * 0.08);
    return [x, 1.13 - y, -0.585 - Math.abs(Math.sin(i * 1.57)) * 0.012 * (1 + j)].map((v, q) => (q === 2 ? Math.max(-0.62, v) : v));
  }, (i, j) => (i === 0 || i === 7 || j === 3 ? GILT : CRIMSON), { seams: true, out: [0, 0, -1] });
  badge(K, 0, 0.76, -0.62, 0.5, -1);
  // The rail: turned balusters and a handrail, open to the rear.
  for (let k = 0; k < 7; k++) K.turn([-0.84 + k * 0.28, 1.16, -0.5], 'y', [[0.04, 0], [0.028, 0.05, PALE_STONE, SKIN.STONE], [0.044, 0.13, PALE_STONE, SKIN.STONE], [0.026, 0.24, PALE_STONE, SKIN.STONE], [0.036, 0.3, PALE_STONE, SKIN.STONE]], { sides: 6 });
  K.of(SKIN.BRASS).box(-1.0, 1.46, -0.56, 1.0, 1.53, -0.44, GILT);
  // The chair.
  K.of(SKIN.BRASS).box(-0.24, 1.17, 0.0, 0.24, 1.42, 0.38, shade(GILT, 0.92), { skip: 'n' });
  K.of(SKIN.CLOTH).box(-0.21, 1.42, -0.01, 0.21, 1.48, 0.34, CRIMSON, { skip: 'n' });
  K.of(SKIN.BRASS).box(-0.25, 1.42, 0.3, 0.25, 2.02, 0.38, GILT);
  K.of(SKIN.CLOTH).box(-0.18, 1.5, 0.29, 0.18, 1.93, 0.3, CRIMSON, { skip: 'c' });
  for (const s of [-1, 1]) {
    K.of(SKIN.BRASS).box(s * 0.25, 1.42, 0.02, s * 0.19, 1.62, 0.32, GILT, { skip: 'n' });
    K.orb([s * 0.22, 2.06, 0.34], 0.045, GILT, { rows: 4, sides: 6, stuff: SKIN.BRASS });
  }
  K.orb([0, 2.08, 0.34], 0.06, 0xb02a28, { rows: 4, sides: 6, stuff: SKIN.ICE });
  // The canopy.
  for (const x of [-0.94, 0.94]) for (const z of [-0.5, 0.48]) K.rod([x, 1.16, z], [x, 2.3, z], 0.032, GILT, { sides: 6, stuff: SKIN.BRASS, ends: '' });
  K.of(SKIN.CLOTH);
  const top = [[-1.06, 2.3], [-0.55, 2.44], [0, 2.5], [0.55, 2.44], [1.06, 2.3]];
  K.next();
  for (let k = 0; k < 4; k++) {
    const [a, b] = [top[k], top[k + 1]];
    const c = k % 2 ? shade(CRIMSON, 0.93) : CRIMSON;
    K.face([[a[0], a[1], -0.58], [b[0], b[1], -0.58], [b[0], b[1], 0.58], [a[0], a[1], 0.58]], [a[1] < b[1] ? -0.3 : 0.3, 1, 0], c, { rims: [1, 0, 1, 0] });
    K.face([[a[0], a[1], -0.58], [b[0], b[1], -0.58], [b[0], b[1], 0.58], [a[0], a[1], 0.58]].map(([x, y, z]) => [x, y - 0.012, z]), [0, -1, 0], shade(c, 0.6));
  }
  for (const s of [-1, 1]) for (let k = 0; k < 8; k++) {
    const x = (i) => -1.06 + (2.12 * i) / 8;
    const y = (q) => 2.3 + (1 - (q / 1.06) ** 2) * 0.2;
    const [a, b] = [x(k), x(k + 1)];
    const z = s * 0.585;
    const c = k % 2 ? GILT : CRIMSON;
    for (const f of [1, -1]) K.face([[a, y(a), z], [b, y(b), z], [b, 2.2, z], [(a + b) / 2, 2.12, z], [a, 2.2, z]], [0, 0, f], f === s ? c : shade(c, 0.7), { rims: [0, 0, 1, 1, 0] });
  }
  for (const s of [-1, 1]) for (const f of [-1, 1]) K.face([[s * 1.06, 2.3, -0.58], [s * 1.06, 2.3, 0.58], [s * 1.06, 2.16, 0.58], [s * 1.06, 2.16, -0.58]], [f, 0, 0], f === s ? CRIMSON : shade(CRIMSON, 0.7), { rims: [0, 0, 1, 0] });
  K.turn([0, 2.48, 0], 'y', [[0.07, 0], [0.09, 0.03, GILT, SKIN.BRASS], [0.03, 0.05, GILT, SKIN.BRASS], [0, 0.12, GILT, SKIN.BRASS]], { sides: 8 });
  K.of();
  return pieces(K);
}

/** A short arena column: pale drums between a square foot and a square head. */
export function buildArenaColumn(seed = 28) {
  const K = new Joiner(seed);
  column(K, { r: 0.17, h: 2.24, stone: PALE_STONE, drums: 3, sides: 9, band: GILT });
  return pieces(K);
}

/** The arena's arms rack: a sword, a gilt trident and an axe on two rails. */
export function buildArenaRack(seed = 30) {
  const K = new Joiner(seed);
  for (const s of [-1, 1]) {
    K.of(SKIN.WOOD).box(s * 0.56, 0.04, -0.045, s * 0.47, 1.06, 0.045, 0x6a4328, { skip: 'n' });
    K.box(s * 0.56, 0, -0.16, s * 0.47, 0.07, 0.16, 0x5c3a24);
  }
  for (const y of [0.3, 0.84]) K.box(-0.47, y, -0.03, 0.47, y + 0.07, 0.03, 0x5c4038, { stuff: SKIN.WOOD, skip: 'bd' });
  K.in([-0.27, 1.06, 0.05], { roll: Math.PI }, () => sword(K, { len: 0.96, wide: 0.08 }));
  const shaft = (x, c) => K.rod([x, 0.08, 0.05], [x, 1.02, 0.05], 0.017, c, { sides: 5, stuff: SKIN.WOOD, ends: 'a' });
  shaft(0.02, 0x7a4e2c);
  K.of(SKIN.BRASS).box(-0.07, 0.88, 0.035, 0.11, 0.91, 0.065, GILT);
  for (const x of [-0.055, 0.02, 0.095]) K.bar([x, 0.9, 0.05], [x, x === 0.02 ? 1.12 : 1.08, 0.05], 0.028, 0.022, GILT, { to: [0.15, 0.4], stuff: SKIN.BRASS, skip: 'n' });
  shaft(0.31, 0x6a4328);
  K.next();
  K.of(SKIN.IRON);
  K.hexa([[0.27, 0.86, 0.035], [0.35, 0.86, 0.035], [0.35, 0.86, 0.065], [0.27, 0.86, 0.065], [0.27, 0.98, 0.035], [0.35, 0.98, 0.035], [0.35, 0.98, 0.065], [0.27, 0.98, 0.065]], 0x7d838c);
  for (const s of [-1, 1]) K.hexa([[0.31 + s * 0.04, 0.87, 0.036], [0.31 + s * 0.04, 0.87, 0.064], [0.31 + s * 0.04, 0.97, 0.064], [0.31 + s * 0.04, 0.97, 0.036], [0.31 + s * 0.14, 0.8, 0.049], [0.31 + s * 0.14, 0.8, 0.051], [0.31 + s * 0.14, 1.05, 0.051], [0.31 + s * 0.14, 1.05, 0.049]], 0xc4cad4, { skip: 'n' });
  K.of();
  return pieces(K);
}

/* ------------------------------------------------ the streets ------------------------------------------------ */

const pair = (seed) => {
  const K = new Joiner(seed);
  const G = new Joiner(seed);
  G.foot = 1;
  G.vary = 0;
  return [K, G];
};

/** A light spoked wheel in the plane across z. */
function lightWheel(K, r, wide = 0.055, wood = 0x8c5c34) {
  const w = wide / 2;
  const [ri, n] = [r * 0.82, 12];
  K.turn([0, 0, 0], 'z', [[ri, -w], [r, -w, wood, SKIN.WOOD], [r, w, IRON_C, SKIN.IRON], [ri, w, wood, SKIN.WOOD], [ri, -w, shade(wood, 0.7), SKIN.WOOD]], { sides: n, smooth: false });
  for (let k = 0; k < 6; k++) {
    const a = ((k + 0.3) / 6) * TAU;
    K.bar([Math.cos(a) * r * 0.1, Math.sin(a) * r * 0.1, 0], [Math.cos(a) * ri, Math.sin(a) * ri, 0], wide * 0.55, r * 0.1, shade(wood, 1.08), { up: [0, 0, 1], stuff: SKIN.WOOD, skip: 'nf' });
  }
  K.turn([0, 0, 0], 'z', [[0, -w * 2], [r * 0.15, -w * 1.8, IRON_C, SKIN.IRON], [r * 0.18, w * 1.8, wood, SKIN.WOOD], [0, w * 2.1, IRON_DARK, SKIN.IRON]], { sides: 6 });
}

/** The market fountain: a moulded round basin, a bowl on a stem, water falling from it and standing at its head. */
export function buildCityFountain(seed = 23) {
  const [K, G] = pair(seed);
  const n = 12;
  const s = (r, y, c = PALE_STONE) => [r, y, c, SKIN.STONE];
  K.turn([0, 0, 0], 'y', [[0.6, 0], s(0.6, 0.07, ASHLAR[2]), s(0.54, 0.1), s(0.52, 0.31), s(0.59, 0.36), s(0.59, 0.42), s(0.49, 0.42, ASHLAR[3]), s(0.46, 0.2, ASHLAR[2])], { sides: n, smooth: false });
  for (let k = 0; k < 6; k++) {
    const a = ((k + 0.5) / 6) * TAU;
    K.in([Math.cos(a) * 0.505, 0.205, Math.sin(a) * 0.505], Math.PI / 2 - a, () => K.of(SKIN.BRASS).disc([0, 0, 0.012], 'z', 0.055, GILT, { sides: 6 }));
  }
  K.of(SKIN.ICE).disc([0, 0.34, 0], 'y', 0.485, 0x3a8ec4, { sides: n });
  K.turn([0, 0, 0], 'y', [[0.15, 0.33], s(0.12, 0.42), s(0.06, 0.5), s(0.055, 0.62), s(0.085, 0.66), s(0.05, 0.7), s(0.1, 0.74), s(0.27, 0.83, ASHLAR[1]), s(0.28, 0.87, ASHLAR[3]), s(0.24, 0.87, ASHLAR[3]), s(0.2, 0.83)], { sides: 10 });
  K.of(SKIN.ICE).disc([0, 0.852, 0], 'y', 0.225, 0x5cb4e4, { sides: 10 });
  K.turn([0, 0, 0], 'y', [[0.05, 0.84], s(0.035, 0.96), [0.05, 1.0, GILT, SKIN.BRASS], [0.055, 1.04, GILT, SKIN.BRASS], [0.03, 1.1, GILT, SKIN.BRASS]], { sides: 8 });
  // Threads of water over the bowl's lip.
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.3;
    const p = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    K.line([p(0.25, 0.875), p(0.32, 0.85), p(0.355, 0.68), p(0.37, 0.35)], (t) => 0.016 + t * 0.006, 0x9fdcf8, { sides: 4, stuff: SKIN.ICE, ends: false });
    K.of(SKIN.ICE).disc([Math.cos(a) * 0.37, 0.344, Math.sin(a) * 0.37], 'y', 0.05, 0xc4ecfc, { sides: 6 });
  }
  // Ivy has got up two sides of the basin.
  for (const z of [-1, 1]) for (let k = 0; k < 5; k++) tuft(K, [(k - 2) * 0.09, 0.4 - (k % 2) * 0.12, z * (0.56 - Math.abs(k - 2) * 0.016)], 0.08, { n: 4, seed: k + z * 7, out: [0, 0.6, z] });
  G.turn([0, 1.08, 0], 'y', [[0.02, 0.0], [0.06, 0.1, 0x9ddcff], [0.2, 0.02 + 0.1, 0x7ec8ff], [0.17, 0.17, 0xbfe8ff], [0.06, 0.18, 0xa8e0ff], [0, 0.22, 0xe4f6ff]], { sides: 8, smooth: false });
  return pieces(K, G);
}

/** A two-wheeled market barrow, its shafts to +x, loaded with grain sacks and a basket of loaves. */
export function buildMarketCart(seed = 25) {
  const K = new Joiner(seed);
  const wood = 0x96643a;
  for (const z of [-0.22, 0.22]) K.bar([-0.6, 0.38, z], [0.72, 0.46, z * 0.86], 0.05, 0.06, OAK_DARK, { stuff: SKIN.WOOD, to: [0.8, 0.8] });
  K.rod([-0.08, 0.3, -0.42], [-0.08, 0.3, 0.42], 0.022, IRON_C, { sides: 5, stuff: SKIN.IRON, ends: '' });
  K.in([0, 0, 0], { roll: 0.06 }, () => {
    K.boards([-0.61, 0.46, 0.3], [1.0, 0, 0], [0, 0, -0.6], 4, 0.03, (k) => shade(wood, 0.92 + (k % 2) * 0.1), { skip: '' });
    for (const s of [-1, 1]) {
      K.boards(s > 0 ? [-0.61, 0.46, 0.3] : [0.39, 0.46, -0.3], [s, 0, 0], [0, 0.2, s * 0.03], 2, 0.022, (k) => shade(wood, 0.96 + k * 0.07));
      for (const x of [-0.5, -0.1, 0.3]) K.bar([x, 0.4, s * 0.317], [x, 0.7, s * 0.35], 0.045, 0.03, OAK_DARK, { up: [0, 0, s], stuff: SKIN.WOOD });
    }
    K.boards([-0.61, 0.46, -0.3], [0, 0, 0.6], [0, 0.16, 0], 2, 0.024, shade(wood, 0.95));
    K.boards([0.39, 0.46, 0.3], [0, 0, -0.6], [0, 0.13, 0], 1, 0.024, shade(wood, 1.02));
    K.in([-0.36, 0.47, 0.06], 0.4, () => sack(K, { r: 0.17, h: 0.4, seed: 2, cloth: 0xcdb285 }));
    K.in([-0.02, 0.47, -0.1], 1.6, () => sack(K, { r: 0.15, h: 0.32, seed: 5, cloth: 0xbfa070, open: 0xe0b848 }));
    K.in([0.2, 0.47, 0.12], 0, () => basket(K, 0.13, 0.14, [0xd29a4e, 0xc4853a, 0xe0b066], 5));
  });
  K.bar([0.5, 0, 0], [0.5, 0.42, 0], 0.045, 0.045, OAK_DARK, { stuff: SKIN.WOOD });
  K.bar([0.5, 0.41, -0.2], [0.5, 0.41, 0.2], 0.045, 0.04, OAK_DARK, { stuff: SKIN.WOOD });
  for (const s of [-1, 1]) K.in([-0.08, 0.3, s * 0.405], { roll: 0.3 + s }, () => lightWheel(K, 0.3));
  return pieces(K);
}

/** A round basket with `n` round things heaped in it. */
function basket(K, r, h, tones, n, stuff = SKIN.LEAF) {
  K.turn([0, 0, 0], 'y', [[r * 0.72, 0], [r * 0.95, h * 0.86, 0xb8894c, SKIN.STRAW], [r * 1.05, h * 0.9, 0x9a6f3a, SKIN.STRAW], [r, h, 0xc89a5a, SKIN.STRAW], [r * 0.85, h * 0.96, 0x9a6f3a, SKIN.STRAW], [r * 0.8, h * 0.6, 0x5c4022, SKIN.STRAW]], { sides: 9 });
  for (let k = 0; k < n; k++) {
    const a = (k / Math.max(1, n - 1)) * TAU;
    const q = k ? r * 0.5 : 0;
    K.orb([Math.cos(a) * q, h * (k ? 0.92 : 1.12), Math.sin(a) * q], r * 0.42, tones[k % tones.length], { rows: 4, sides: 6, stuff });
  }
}

/** Scalloped cloth over four low posts, 2 by 1.4 and 1.1 high: gold and green, a slate-blue valance to z. */
export function buildCanopy(seed = 26) {
  const K = new Joiner(seed);
  for (const x of [-0.92, 0.92]) for (const z of [-0.62, 0.62]) K.rod([x, 0, z], [x, 0.86, z], [0.05, 0.04], 0x6a4328, { sides: 6, stuff: SKIN.WOOD, ends: '' });
  for (const z of [-0.6, 0.6]) K.bar([-0.94, 0.83, z], [0.94, 0.83, z], 0.05, 0.05, OAK_DARK, { stuff: SKIN.WOOD });
  const at = (i, j) => {
    const [x, z] = [(i / 8 - 0.5) * 2, (j / 6 - 0.5) * 1.4];
    const edge = j === 0 || j === 6;
    return [x * (edge ? 1 : 0.985), edge ? 0.84 - (i % 2) * 0.04 : 1.09 - (Math.abs(z) / 0.7) ** 2 * 0.18 - Math.sin((i / 8) * Math.PI * 4) ** 2 * 0.02, edge ? z : z * 1.04];
  };
  K.cloth(8, 6, at, (i, j) => (j === 0 || j === 5 ? 0x4f6d84 : i % 2 ? 0xf2b41c : 0x7fb347), { seams: true, out: UP });
  return pieces(K);
}

/** The town's notice board, its face to -z: papers under a shingled hood, the city's badge over them. */
export function buildNoticeBoard(seed = 27) {
  const K = new Joiner(seed);
  for (const x of [-0.31, 0.31]) K.box(x - 0.035, 0, 0.02, x + 0.035, 1.12, 0.09, 0x6a4328, { stuff: SKIN.WOOD, skip: 'nf' });
  K.box(-0.31, 0.3, 0.035, 0.31, 0.36, 0.075, 0x5c3a24, { stuff: SKIN.WOOD, skip: 'bd' });
  K.boards([0.36, 0.56, 0.015], [-0.72, 0, 0], [0, 0.52, 0], 4, 0.03, (k) => shade(0x9a6b40, 0.92 + (k % 3) * 0.07));
  for (const [x0, y0, x1, y1] of [[-0.39, 0.54, 0.39, 0.59], [-0.39, 1.04, 0.39, 1.09], [-0.39, 0.59, -0.34, 1.04], [0.34, 0.59, 0.39, 1.04]]) K.box(x0, y0, -0.025, x1, y1, 0.02, 0x5c3a24, { stuff: SKIN.WOOD });
  const paper = (x, y, w, h, c, t) => K.in([x, y, -0.022], { roll: t }, () => {
    K.of(SKIN.PLASTER).box(-w / 2, -h / 2, -0.004, w / 2, h / 2, 0, c, { skip: 'c', keep: false });
    for (let k = 0; k < 3; k++) K.of(SKIN.DARK).box(-w * 0.34, h * (0.2 - k * 0.2) - 0.006, -0.0055, w * (0.34 - (k % 2) * 0.16), h * (0.2 - k * 0.2) + 0.006, -0.005, 0x6a5a48, { skip: 'nfbcd' });
    K.of(SKIN.BRASS).box(-0.012, h * 0.38, -0.016, 0.012, h * 0.38 + 0.024, -0.004, GILT, { skip: 'c' });
  });
  paper(0.2, 0.8, 0.2, 0.28, 0xf2ead0, 0.05);
  paper(-0.05, 0.84, 0.2, 0.22, 0xe6d8b4, -0.06);
  paper(-0.24, 0.76, 0.15, 0.22, 0xf4eedc, 0.08);
  K.of(SKIN.CLOTH).box(-0.14, 0.61, -0.02, 0.04, 0.7, -0.018, CRIMSON, { skip: 'cnfbd' });
  // The hood: two slopes of shingles.
  for (const s of [-1, 1]) K.tiles([-0.4 * s, 1.07, 0.03 + s * 0.13], [0.4 * s, 1.07, 0.03 + s * 0.13], [0.4 * s, 1.18, 0.03], [-0.4 * s, 1.18, 0.03], [0x8a4030, 0x97493a, 0x7b3829], { row: 0.09, wide: 0.13, thick: 0.014, ragged: 0.008 });
  K.box(-0.4, 1.17, 0.012, 0.4, 1.2, 0.048, OAK_DARK, { stuff: SKIN.WOOD });
  return pieces(K);
}

/** Broken ore at a mine stall: grey lumps with iron-red veins, a few split to the pale heart, on a plank. */
export function buildOreHeap(seed = 33) {
  const K = new Joiner(seed);
  K.boards([-0.4, 0.035, 0.24], [0.72, 0, 0], [0, 0, -0.5], 3, 0.035, (k) => shade(0x8a5a34, 0.92 + k * 0.05), { both: false });
  const L = [[-0.2, 0.13, 0.02, 0.17, 0], [0.12, 0.12, 0.06, 0.15, 1], [-0.02, 0.1, -0.15, 0.13, 0], [0.2, 0.09, -0.12, 0.1, 2], [-0.27, 0.08, -0.16, 0.09, 1], [-0.02, 0.32, 0.0, 0.15, 1], [0.04, 0.46, -0.02, 0.09, 2]];
  L.forEach(([x, y, z, r, c], k) => K.chunk([x, y, z], [r, r * 0.86, r * 0.92], [0x6e7680, 0x86432e, 0xc9b088][c], { n: 6, seed: k + seed, turn: k, stuff: c === 2 ? SKIN.STONE : SKIN.STONE }));
  return pieces(K);
}

/** Three squared logs from the woodyard, two below and one over them, held by pegs. */
export function buildTimberStack(seed = 35) {
  const K = new Joiner(seed);
  const log = (y, z, r, x0, x1, c) => {
    K.rod([x0, y, z], [x1, y, z], [r, r * 0.94], c, { sides: 9, stuff: SKIN.ROUGH, ends: '' });
    for (const [x, s] of [[x0, -1], [x1, 1]]) {
      const q = s < 0 ? r : r * 0.94;
      K.of(SKIN.END).disc([x, y, z], [s, 0, 0], q, shade(0xd0a468, 0.96 + s * 0.04), { sides: 9 });
    }
  };
  for (const x of [-0.42, 0.42]) K.box(x - 0.04, 0, -0.3, x + 0.04, 0.05, 0.2, OAK_DARK, { stuff: SKIN.WOOD });
  log(0.17, -0.17, 0.125, -0.63, 0.6, 0x7a4e30);
  log(0.165, 0.075, 0.115, -0.58, 0.63, 0x855638);
  log(0.375, -0.045, 0.125, -0.6, 0.58, 0x714628);
  for (const x of [-0.42, 0.42]) for (const z of [-0.29, 0.19]) K.box(x - 0.02, 0.05, z - 0.02, x + 0.02, 0.2, z + 0.02, OAK, { stuff: SKIN.WOOD, skip: 'n' });
  K.line(Array.from({ length: 9 }, (_, k) => [0.1, 0.17 + Math.sin((k / 8) * Math.PI) * 0.345, -0.305 + (k / 8) * 0.505]), 0.014, ROPE_C, { sides: 4, ends: false });
  return pieces(K);
}

/** A street bench, 1.28 long, its low back to +z: shaped oak ends, three slats and a rail. */
export function buildCityBench(seed = 22) {
  const K = new Joiner(seed);
  K.of(SKIN.WOOD);
  for (const x of [-0.5, 0.5]) {
    for (const [z0, z1] of [[-0.2, -0.13], [0.2, 0.13]]) K.bar([x, 0, z0], [x, 0.4, z1], 0.07, 0.08, 0x5c3a22, { up: [0, 0, 1], skip: 'f' });
    K.box(x - 0.04, 0.34, -0.21, x + 0.04, 0.42, 0.2, 0x5c3a22);
    K.bar([x, 0.4, 0.17], [x, 0.63, 0.215], 0.06, 0.04, 0x5c3a22, { up: [0, 0, 1], skip: 'n' });
  }
  K.bar([-0.5, 0.2, 0], [0.5, 0.2, 0], 0.05, 0.07, 0x5c3a22, { up: UP, skip: 'nf' });
  K.boards([-0.64, 0.47, 0.17], [1.28, 0, 0], [0, 0, -0.4], 3, 0.05, (k) => shade(0xa06e42, 0.95 + (k % 2) * 0.08), { gap: 0.02 });
  K.bar([-0.64, 0.585, 0.19], [0.64, 0.585, 0.19], 0.035, 0.11, 0x8a5a34, { up: [0, 1, 0.2] });
  K.of();
  return pieces(K);
}

/** A toy of a mill in the fields, 2.53 to the tip of its sails: a tapered stone tower, a boarded cap, four laths-and-cloth sails to +z. */
export function buildFieldMill(seed = 36) {
  const K = new Joiner(seed);
  K.drum([0, 0, 0], 0.42, 0, 0.3, ASHLAR, { row: 0.15, long: 0.34, out: 0.02, r1: 0.41, top: false });
  K.turn([0, 0, 0], 'y', [[0.44, 0.3], [0.4, 0.31, PALE_STONE, SKIN.STONE], [0.3, 1.62, 0xe2d8c4, SKIN.PLASTER]], { sides: 12 });
  // A door to the sails, a window to each side.
  K.of(SKIN.WOOD).box(-0.11, 0.02, 0.36, 0.11, 0.62, 0.425, 0x6b4325, { skip: 'an' });
  K.box(-0.15, 0.62, 0.35, 0.15, 0.68, 0.44, OAK_DARK);
  K.of(SKIN.IRON).box(0.05, 0.3, 0.425, 0.08, 0.34, 0.44, GILT, { skip: 'a' });
  for (const s of [-1, 1]) K.in([0, 0, 0], s > 0 ? Math.PI : Math.PI / 2, () => {
    K.of(SKIN.WOOD).box(-0.1, 0.98, 0.3, 0.1, 1.24, 0.368, OAK_DARK, { skip: 'a' });
    K.of(SKIN.ICE).box(-0.07, 1.01, 0.36, 0.07, 1.21, 0.372, 0x6fa4c4, { skip: 'anfbd' });
    K.of(SKIN.WOOD).box(-0.01, 1.01, 0.37, 0.01, 1.21, 0.378, OAK_DARK, { skip: 'anfbd' });
  });
  K.turn([0, 0, 0], 'y', [[0.29, 1.58], [0.38, 1.6, OAK_DARK, SKIN.WOOD], [0.38, 1.66, OAK_DARK, SKIN.WOOD]], { sides: 12, smooth: false });
  for (let r = 0; r < 4; r++) {
    const R = (t) => 0.39 * Math.sqrt(1 - (t / 4.15) ** 2);
    K.turn([0, 0, 0], 'y', [[R(r) + 0.012, 1.65 + r * 0.13], [R(r + 1) + 0.012, 1.65 + (r + 1) * 0.13, (j) => shade(0x8a4030, 0.86 + hash3(j, r, seed, 707) * 0.26), SKIN.WOOD]], { sides: 12, staves: true, smooth: false, spin: (r % 2) / 24 });
  }
  K.turn([0, 2.16, 0], 'y', [[0.1, 0], [0.05, 0.05, GILT, SKIN.BRASS], [0, 0.12, GILT, SKIN.BRASS]], { sides: 6 });
  K.rod([0, 1.65, 0.2], [0, 1.65, 0.44], 0.05, OAK_DARK, { sides: 6, stuff: SKIN.WOOD, ends: 'b' });
  for (let q = 0; q < 4; q++) K.in([0, 1.65, 0.415], { roll: (q * Math.PI) / 2 }, () => {
    K.of(SKIN.WOOD).box(-0.018, 0.03, -0.012, 0.018, 0.88, 0.02, 0x6a4a30, { skip: 'n' });
    K.box(0.15, 0.2, -0.008, 0.17, 0.86, 0.008, 0x6a4a30, { skip: '' });
    for (let k = 0; k < 5; k++) K.box(0.018, 0.22 + k * 0.15, -0.006, 0.17, 0.24 + k * 0.15, 0.008, 0x7a5a3c, { skip: 'bd' });
    K.of(SKIN.CLOTH);
    for (const s of [1, -1]) K.face([[0.0, 0.22, -0.01], [0.155, 0.22, -0.01], [0.155, 0.84, -0.01], [0.0, 0.84, -0.01]], [0, 0, s], q % 2 ? 0xf0e6cc : 0xe8dcc0, { rims: [1, 1, 1, 1] });
  });
  K.of();
  return pieces(K);
}

/** A garden arch of dressed stone, 1.44 square: two block piers, a round head with a keystone, roses climbing both sides. */
export function buildGardenArch(seed = 38) {
  const K = new Joiner(seed);
  const [d0, d1] = [-0.1, 0.17];
  for (const s of [-1, 1]) {
    course(K, s * 0.58 - 0.14, s * 0.58 + 0.14, 0, 0.12, d0 - 0.03, d1 + 0.01, 1, ASHLAR[2]);
    for (let k = 0; k < 4; k++) course(K, s * 0.58 - 0.115, s * 0.58 + 0.115, 0.12 + k * 0.17, 0.12 + (k + 1) * 0.17, d0, d1, 1, pick(ASHLAR, k, s + 2, seed), { skip: 'nf' });
    course(K, s * 0.58 - 0.135, s * 0.58 + 0.135, 0.8, 0.86, d0 - 0.02, d1 + 0.01, 1, PALE_STONE, { skip: '' });
  }
  const n = 9;
  for (let k = 0; k < n; k++) {
    const [a, b] = [(k / n) * Math.PI, ((k + 1) / n) * Math.PI];
    const key = k === 4;
    const p = (q, r, z) => [-Math.cos(q) * r, 0.86 + Math.sin(q) * r * 0.82, z];
    const [r0, r1] = [0.47, key ? 0.705 : 0.68];
    const [z0, z1] = key ? [d0 - 0.03, d1 + 0.01] : [d0, d1 - 0.01];
    K.next();
    K.of(SKIN.STONE).hexa([p(a, r0, z0), p(b, r0, z0), p(b, r0, z1), p(a, r0, z1), p(a, r1, z0), p(b, r1, z0), p(b, r1, z1), p(a, r1, z1)], key ? PALE_STONE : pick(ASHLAR, k, 8, seed), { skip: 'bd' });
  }
  for (const s of [-1, 1]) {
    const vine = Array.from({ length: 9 }, (_, k) => {
      const t = k / 8;
      const y = t * 0.86;
      return t < 0.8 ? [s * (0.66 + Math.sin(k * 1.9) * 0.05), y * 1.05, d1 + 0.012 + (k % 2) * 0.012] : [s * (0.66 - (t - 0.8) * 1.4), 0.95 + (t - 0.8) * 1.6, d1 + 0.02];
    });
    K.line(vine, (t) => 0.016 - t * 0.008, 0x5a4a2c, { sides: 4, stuff: SKIN.ROUGH, ends: false });
    vine.forEach((p, k) => {
      if (!k) return;
      tuft(K, [p[0] + (k % 2 ? 0.03 : -0.03) * s, p[1], p[2]], 0.11, { n: 5, seed: k * 3 + s, out: [s * 0.2, 0.25, 1] });
      if (k % 2 === 0) K.orb([p[0], p[1] + 0.03, p[2] + 0.035], 0.032, k % 4 ? 0xe05a78 : 0xf4e4e0, { rows: 3, sides: 6, stuff: SKIN.LEAF });
    });
    for (let k = 1; k < 5; k++) tuft(K, [s * (0.72 - k * 0.012), 0.1 + k * 0.17, d0 - 0.005], 0.1, { n: 4, seed: k * 5 + s, out: [s * 0.4, 0.25, -1] });
  }
  return pieces(K);
}

/** A counter of the larder market, 1.26 by .72: boards, loaves, cheeses and greens under a striped awning. */
export function buildLarder(seed = 41) {
  const K = new Joiner(seed);
  for (const s of [-1, 1]) K.boards(s > 0 ? [-0.6, 0, 0.32] : [0.6, 0, -0.32], [s * 1.2, 0, 0], [0, 0.4, 0], 3, 0.025, (k) => shade(0x8a5a34, 0.93 + k * 0.06), { both: false, skip: 'nf' });
  for (const s of [-1, 1]) K.boards([s * 0.6, 0, s * 0.32], [0, 0, -s * 0.64], [0, 0.4, 0], 3, 0.025, (k) => shade(0x7f5230, 0.93 + k * 0.06), { both: false, skip: 'nf' });
  K.boards([-0.63, 0.45, 0.36], [1.26, 0, 0], [0, 0, -0.72], 4, 0.05, (k) => shade(0xa87244, 0.95 + (k % 2) * 0.07));
  for (const x of [-0.58, 0.58]) for (const z of [-0.31, 0.31]) K.rod([x, 0.45, z], [x, 0.86, z], 0.02, OAK_DARK, { sides: 5, stuff: SKIN.WOOD, ends: '' });
  for (const [x, z, a] of [[-0.42, 0.1, 0.3], [-0.24, 0.14, -0.2], [-0.33, -0.08, 0.8]]) K.in([x, 0.5, z], a, () => K.orb([0, 0, 0], [0.1, 0.05, 0.055], 0xc88a44, { rows: 4, sides: 7, stuff: SKIN.CLAY }));
  K.turn([0.02, 0.45, 0.08], 'y', [[0.11, 0], [0.115, 0.07, 0xf0c04a, SKIN.CLAY], [0.1, 0.085, 0xf4cf6a, SKIN.CLAY], [0, 0.085, 0xf4cf6a, SKIN.CLAY]], { sides: 10, from: 0.12, to: 0.95 });
  K.in([0.32, 0.45, 0.06], 0, () => basket(K, 0.14, 0.12, [0x5fae3c, 0x78c04a, 0x4c9a34], 6));
  K.in([0.12, 0.45, -0.16], 0, () => basket(K, 0.1, 0.09, [0xc83a2c, 0xd8503a, 0xe08a2c], 5));
  K.cloth(8, 4, (i, j) => {
    const [x, z] = [(i / 8 - 0.5) * 1.26, (j / 4 - 0.5) * 0.72];
    const edge = j === 0 || j === 4;
    return [x, edge ? 0.74 - (i % 2) * 0.03 : 0.895 - Math.abs(z) * 0.22, edge ? z : z * 1.12];
  }, (i) => (i % 2 ? 0xf2b41c : CRIMSON), { seams: true, out: UP });
  return pieces(K);
}

/** Washing between two posts, 1.76 long: a shirt's length of each of four colours, pegged to a line. */
export function buildLaundry(seed = 42) {
  const K = new Joiner(seed);
  for (const s of [-1, 1]) {
    K.rod([s * 0.82, 0, 0], [s * 0.82, 0.64, 0], [0.045, 0.035], 0x6a4328, { sides: 6, stuff: SKIN.WOOD });
    K.box(s * 0.82 - 0.09, 0.56, -0.02, s * 0.82 + 0.09, 0.59, 0.02, OAK_DARK, { stuff: SKIN.WOOD });
  }
  const y = (x) => 0.6 - Math.cos((x / 0.82) * (Math.PI / 2)) * 0.03;
  K.line(Array.from({ length: 9 }, (_, k) => [-0.82 + k * 0.205, y(-0.82 + k * 0.205), 0]), 0.008, 0xc8b8a0, { sides: 4, ends: false });
  [[-0.58, 0xf2ead0, 0.34], [-0.2, CRIMSON, 0.4], [0.18, 0x3a6a8a, 0.32], [0.56, 0xc9a14a, 0.38]].forEach(([x, c, h], n) => {
    K.cloth(4, 3, (i, j) => [x + (i / 4 - 0.5) * 0.3, y(x + (i / 4 - 0.5) * 0.3) - (j / 3) * h, Math.sin(i * 1.7 + n) * 0.022 * j * 0.6], (i, j) => (j === 2 ? shade(c, 0.86) : c), { seams: true, out: [0, 0, 1] });
    for (const s of [-1, 1]) K.box(x + s * 0.12 - 0.01, y(x) - 0.03, -0.014, x + s * 0.12 + 0.01, y(x) + 0.025, 0.014, 0xc9a06a, { stuff: SKIN.WOOD });
  });
  return pieces(K);
}

/** A stone birdbath: a turned stem and a scalloped bowl of water, with a wren on its lip. */
export function buildBirdbath(seed = 45) {
  const K = new Joiner(seed);
  const s = (r, y, c = PALE_STONE) => [r, y, c, SKIN.STONE];
  K.turn([0, 0, 0], 'y', [[0.15, 0], s(0.15, 0.05, ASHLAR[2]), s(0.1, 0.08), s(0.055, 0.14), s(0.06, 0.28), s(0.08, 0.32), s(0.06, 0.35)], { sides: 9 });
  K.turn([0, 0, 0], 'y', [[0.05, 0.35], s(0.17, 0.42), s(0.235, 0.49), s(0.24, 0.52), s(0.205, 0.52, ASHLAR[3]), s(0.17, 0.46)], { sides: 11 });
  K.of(SKIN.ICE).disc([0, 0.495, 0], 'y', 0.195, 0x6cc0ec, { sides: 11 });
  K.of(SKIN.LEAF);
  K.orb([0.17, 0.545, 0.1], [0.028, 0.024, 0.02], 0x9a5a34, { rows: 3, sides: 6 });
  K.orb([0.193, 0.565, 0.112], 0.014, 0x7a4426, { rows: 3, sides: 5 });
  K.bar([0.148, 0.552, 0.088], [0.115, 0.57, 0.07], 0.014, 0.006, 0x7a4426, { stuff: SKIN.LEAF });
  K.of();
  return pieces(K);
}

/** The founder in stone, 1.36 high on a stepped plinth: robed, a staff in one hand and the city's charter in the other. */
export function buildCityStatue(seed = 47) {
  const K = new Joiner(seed);
  course(K, -0.24, 0.24, 0, 0.06, -0.24, 0.24, 1, ASHLAR[2], { top: 0.015 });
  course(K, -0.18, 0.18, 0.06, 0.24, -0.18, 0.18, 1, ASHLAR[0], { skip: 'nf' });
  course(K, -0.205, 0.205, 0.24, 0.28, -0.205, 0.205, 1, PALE_STONE, { skip: '' });
  K.of(SKIN.BRASS).box(-0.1, 0.1, 0.18, 0.1, 0.2, 0.188, GILT, { skip: 'a' });
  const c = 0xd2cabb;
  const S = SKIN.STONE;
  const st = (r, y, q = c) => [r, y, q, S];
  // The robe in folds, a mantle over the shoulders, a hood fallen back.
  K.turn([0, 0.28, 0], 'y', [[0.16, 0], st(0.15, 0.05), st(0.115, 0.32), st(0.09, 0.5), st(0.1, 0.56), st(0.12, 0.72), st(0.1, 0.8), st(0.04, 0.84)], { sides: 9, squash: 0.76 });
  for (let k = 0; k < 5; k++) K.bar([(k - 2) * 0.05, 0.29, 0.118 - Math.abs(k - 2) * 0.012], [(k - 2) * 0.028, 0.8, 0.068], 0.022, 0.02, shade(c, 0.94), { stuff: S, skip: 'nf' });
  K.turn([0, 0.28, 0], 'y', [[0.135, 0.52], st(0.15, 0.56, shade(c, 0.9)), st(0.125, 0.76, shade(c, 0.95)), st(0.06, 0.85, shade(c, 0.95))], { sides: 9, squash: 0.72, from: 0.5, to: 1 });
  K.orb([0, 1.195, 0.005], [0.058, 0.075, 0.066], 0xe0d8c8, { rows: 5, sides: 8, stuff: S });
  K.turn([0, 1.2, -0.008], 'y', [[0.068, -0.03], st(0.07, 0.03, shade(c, 0.88)), st(0.045, 0.078, shade(c, 0.88)), st(0, 0.088, shade(c, 0.88))], { sides: 8 });
  K.turn([0, 0, 0.032], 'y', [[0.012, 1.02], st(0.05, 1.12, shade(c, 0.9)), st(0.055, 1.18, shade(c, 0.9)), st(0.03, 1.2, shade(c, 0.9))], { sides: 6, squash: 0.6 });
  for (const s of [-1, 1]) {
    K.rod([s * 0.115, 1.04, 0], [s * 0.15, 0.88, 0.05], [0.04, 0.034], shade(c, 0.97), { sides: 6, stuff: S, ends: '' });
    K.rod([s * 0.15, 0.885, 0.045], [s * (s > 0 ? 0.155 : 0.06), 0.93, 0.125], [0.034, 0.026], c, { sides: 6, stuff: S, ends: 'b' });
  }
  K.rod([0.165, 0.28, 0.12], [0.155, 1.3, 0.135], 0.012, shade(c, 0.88), { sides: 5, stuff: S, ends: '' });
  K.orb([0.155, 1.325, 0.135], 0.032, GILT, { rows: 4, sides: 6, stuff: SKIN.BRASS });
  K.rod([-0.11, 0.93, 0.135], [0.02, 0.96, 0.14], 0.024, 0xe8e0d0, { sides: 6, stuff: S });
  return pieces(K);
}

/** A broken field gate, 1.26 wide: two leaning posts, the rails that still hang on them and one in the grass. */
export function buildRuinGate(seed = 51) {
  const K = new Joiner(seed);
  K.of(SKIN.ROUGH);
  K.rod([-0.54, 0, 0], [-0.58, 0.88, 0.01], [0.062, 0.052], 0x5c4a38, { sides: 6, ends: 'b' });
  K.rod([0.55, 0, 0], [0.59, 0.72, -0.015], [0.062, 0.05], 0x64503c, { sides: 6, ends: 'b' });
  K.of(SKIN.WOOD);
  K.bar([-0.6, 0.62, 0.065], [0.32, 0.55, 0.055], 0.024, 0.1, 0x8a6240, { up: UP });
  K.bar([-0.59, 0.36, 0.065], [0.1, 0.27, 0.06], 0.024, 0.09, 0x7a5434, { up: UP, to: [1, 0.5] });
  K.bar([0.63, 0.6, -0.055], [0.12, 0.78, -0.05], 0.024, 0.09, 0x936a44, { up: UP, to: [1, 0.6] });
  K.bar([-0.42, 0.2, 0.085], [-0.1, 0.72, 0.085], 0.024, 0.075, 0x6e4a2c, { up: [-0.8, 0.5, 0] });
  K.bar([0.0, 0.03, 0.05], [0.56, 0.06, 0.09], 0.09, 0.024, 0x7d5a3a, { up: UP, to: [0.6, 1] });
  K.of(SKIN.IRON);
  for (const [x, y, z] of [[-0.555, 0.615, 0.078], [-0.555, 0.355, 0.078], [0.585, 0.61, -0.07]]) K.box(x - 0.014, y - 0.014, z - 0.004, x + 0.014, y + 0.014, z + 0.006, IRON_DARK, { skip: '' });
  tuft(K, [-0.5, 0.0, 0.07], 0.13, { n: 6, seed: 4, wide: 0.16, tones: [0x6a9a44, 0x7fae50] });
  tuft(K, [0.5, 0.0, 0.06], 0.12, { n: 6, seed: 9, wide: 0.16, tones: [0x6a9a44, 0x5c8c3c] });
  return pieces(K);
}

/** A small street bell in its frame, .96 high: two posts, a hipped cap, a gilt bell with its rope. */
export function buildStreetBell(seed = 53) {
  const K = new Joiner(seed);
  course(K, -0.16, 0.16, 0, 0.05, -0.1, 0.1, 1, ASHLAR[2]);
  for (const s of [-1, 1]) {
    K.box(s * 0.145, 0.05, -0.025, s * 0.1, 0.82, 0.025, 0x6a4328, { stuff: SKIN.WOOD, skip: 'nf' });
    K.bar([s * 0.12, 0.66, 0], [s * 0.04, 0.78, 0], 0.03, 0.025, OAK_DARK, { stuff: SKIN.WOOD, skip: 'nf' });
  }
  K.box(-0.14, 0.77, -0.03, 0.14, 0.82, 0.03, OAK_DARK, { stuff: SKIN.WOOD });
  K.turn([0, 0, 0], 'y', [[0.16, 0.815], [0.225, 0.82, OAK_DARK, SKIN.WOOD], [0.21, 0.845, 0x8a4030, SKIN.WOOD], [0.02, 0.94, 0x97493a, SKIN.WOOD], [0, 0.96, GILT, SKIN.BRASS]], { sides: 4, spin: 0.125, smooth: false });
  K.turn([0, 0, 0], 'y', [[0.088, 0.5], [0.09, 0.515, GILT, SKIN.BRASS], [0.07, 0.56, GILT, SKIN.BRASS], [0.058, 0.65, 0xc79638, SKIN.BRASS], [0.045, 0.7, GILT, SKIN.BRASS], [0.012, 0.72, GILT, SKIN.BRASS], [0.012, 0.77, IRON_C, SKIN.IRON]], { sides: 9 });
  K.of(SKIN.DARK).disc([0, 0.512, 0], [0, -1, 0], 0.085, 0x2c2014, { sides: 9 });
  K.orb([0, 0.49, 0], 0.02, IRON_DARK, { rows: 3, sides: 5, stuff: SKIN.IRON });
  K.line([[0, 0.48, 0], [0.012, 0.36, 0.01], [0, 0.24, 0]], 0.008, ROPE_C, { sides: 4 });
  K.of();
  return pieces(K);
}

/** A straw skep on a stool in the woods, .56 high, a comb of honey broken out before it. */
export function buildHoneyComb(seed = 52) {
  const K = new Joiner(seed);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.5;
    K.bar([Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12], [Math.cos(a) * 0.075, 0.2, Math.sin(a) * 0.075], 0.03, 0.03, 0x6a4328, { stuff: SKIN.WOOD, skip: 'f' });
  }
  K.turn([0, 0.195, 0], 'y', [[0.15, 0], [0.16, 0.03, OAK, SKIN.WOOD], [0, 0.03, OAK, SKIN.WOOD]], { sides: 8, smooth: false });
  const R = [0.13, 0.136, 0.118, 0.078];
  const P = [[R[0] - 0.012, 0.225]];
  R.forEach((r, k) => P.push([r + 0.008, 0.225 + (k + 0.45) * 0.083, k % 2 ? 0xe2b23c : 0xf0c24a, SKIN.STRAW], [k < 3 ? R[k + 1] + 0.006 : 0, 0.225 + (k + 1) * 0.0835, 0xc8942e, SKIN.STRAW]));
  K.turn([0, 0, 0], 'y', P, { sides: 8 });
  // Its door, and a piece of comb on the board before it.
  K.of(SKIN.DARK).disc([0, 0.258, -0.131], [0, 0.1, -1], 0.03, 0x2a1a0c, { sides: 4 });
  K.of(SKIN.WOOD).box(-0.1, 0.2, -0.24, 0.1, 0.215, -0.13, OAK, { skip: 'nc' });
  for (let k = 0; k < 3; k++) {
    const [x, z] = [(k - 1) * 0.045, -0.2 + (k % 2) * 0.03];
    K.turn([x, 0.215, z], 'y', [[0.027, 0], [0.027, 0.03, 0xf6b92a, SKIN.BRASS]], { sides: 6, smooth: false });
    K.of(SKIN.BRASS).disc([x, 0.245, z], 'y', 0.027, k % 2 ? 0xffd24a : 0xd98a1c, { sides: 6 });
  }
  K.of();
  return pieces(K);
}

/** A square's lantern on a short iron stem, its light between y .64 and .88. */
export function buildSquareLantern(seed = 51) {
  const [K, G] = pair(seed);
  K.turn([0, 0, 0], 'y', [[0.1, 0], [0.1, 0.04, IRON_C], [0.05, 0.08, IRON_C], [0.03, 0.14, 0x3e4552], [0.027, 0.52, 0x3e4552], [0.045, 0.55, GILT, SKIN.BRASS], [0.045, 0.575, GILT, SKIN.BRASS], [0.03, 0.6, 0x3e4552], [0.03, 0.63, 0x3e4552]], { sides: 7, stuff: SKIN.IRON });
  K.in([0, 0.6, 0], 0, () => G.in([0, 0.6, 0], 0, () => lantern(K, G, { w: 0.24, h: 0.34, glass: 0xffc870, ring: false })));
  return pieces(K, G);
}

/** A street planter: a banded oak box of greens with gold and rose flowers. */
export function buildPlanter(seed = 44) {
  const K = new Joiner(seed);
  const wood = 0x8a5a34;
  const o = { both: false, skip: 'nf' };
  const tone = (n) => (k) => shade(wood, 0.92 + hash3(k, n, seed, 708) * 0.16);
  for (const s of [-1, 1]) {
    K.boards([-s * 0.3, 0.02, s * 0.22], [s * 0.6, 0, 0], [0, 0.22, 0], 2, 0.02, tone(s + 2), o);
    K.boards([s * 0.3, 0.02, s * 0.22], [0, 0, -s * 0.44], [0, 0.22, 0], 2, 0.02, tone(s + 5), o);
    for (const t of [-1, 1]) K.box(s * 0.32, 0, t * 0.24, s * 0.265, 0.27, t * 0.185, shade(wood, 0.72), { stuff: SKIN.WOOD });
  }
  K.of(SKIN.EARTH).face([[-0.3, 0.215, -0.22], [0.3, 0.215, -0.22], [0.3, 0.215, 0.22], [-0.3, 0.215, 0.22]], UP, 0x4a3524);
  const bloom = [0xffd23f, 0xff6f91, 0xfff4e4];
  for (let k = 0; k < 8; k++) {
    const p = [((k % 4) - 1.5) * 0.14 + (hash3(k, 1, seed, 709) - 0.5) * 0.05, 0.24 + (k % 3) * 0.03, (k < 4 ? -0.09 : 0.09) + (hash3(k, 2, seed, 709) - 0.5) * 0.05];
    tuft(K, p, 0.12, { n: 5, seed: k, tones: LEAVES });
    if (k % 3 !== 1) K.orb([p[0], p[1] + 0.075 + (k % 2) * 0.03, p[2]], 0.04, bloom[(k + (k >> 2)) % 3], { rows: 3, sides: 6, stuff: SKIN.LEAF });
    else tuft(K, [p[0], p[1] + 0.06, p[2]], 0.1, { n: 5, seed: k + 20 });
  }
  return pieces(K);
}

/** All the pieces of the city, by the names src/world/gilantre.js sets them out with. */
export const gilantrePieces = () => ({
  wall: buildCityWall(),
  wallEnd: buildCityWall(4, true),
  tower: buildCityTower(),
  lintel: buildCityLintel(),
  grate: buildGrate(),
  deck: buildDeck(),
  post: buildBridgePost(),
  seat: buildArenaSeat(),
  bay: buildArenaBay(),
  imperial: buildImperialBox(),
  banner: buildCityBanner(),
  chain: buildGateChain(),
  cloth: buildWallCloth(),
  bench: buildCityBench(),
  fountain: buildCityFountain(),
  cart: buildMarketCart(),
  canopy: buildCanopy(),
  board: buildNoticeBoard(),
  rack: buildArenaRack(),
  column: buildArenaColumn(),
  quay: buildQuay(),
  ore: buildOreHeap(),
  timber: buildTimberStack(),
  mill: buildFieldMill(),
  gardenArch: buildGardenArch(),
  larder: buildLarder(),
  laundry: buildLaundry(),
  planter: buildPlanter(),
  birdbath: buildBirdbath(),
  statue: buildCityStatue(),
  lantern: buildSquareLantern(),
  ruinGate: buildRuinGate(),
  comb: buildHoneyComb(),
  bell: buildStreetBell(),
});
