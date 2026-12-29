import { both, carveForm, clamp01, ell, hoop, joinForms, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { cut, fist, hide, lit, metal, skull, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { wave } from './housePaint.js';

/**
 * Rosaline Thorne, the Red Huntress of Castle Sangrave, carved in pieces over the kit's man. A pale woman, narrow and long in the leg, in a
 * red hood with a crown of briar on it and black lace over her eyes, under a cape that is six great petals and as many again; a coat of oxblood leather cut
 * like the skirts of a rose, longest behind; one long white plait, and red has started to come up it from the end. Black briar has grown up the arm she holds
 * the bow with and out of her back, and there are roses on it. Her bow is a living cane, and what she shoots are roses too. One unit is ROSALINE_U metres; +z
 * is the way she faces, the bow is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
export const ROSALINE_U = 0.034;
export const ROSALINE_BONES = { hip: 31.4, waist: 1.4, neck: [0, 13.6, -0.1], shoulder: [4.9, 11, -0.2], arm: 10.2, grip: 10.8, wrist: 10.8, leg: [2.5, 0, 0], thigh: 14.8, shin: 13.6, sole: 3 };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const OXBLOOD = [0x120305, 0x220609, 0x380a0f, 0x521018, 0x6e1822, 0x902832];
const VELVET = [0x120203, 0x240306, 0x3a0408, 0x52060c, 0x6a0810, 0x840e14];
const BLACK = [0x07060a, 0x100e14, 0x1b1720, 0x2a2430, 0x3e3544, 0x5a4e5e];
const CANE = [0x0d0a0a, 0x1b1514, 0x2c2320, 0x43352d, 0x5e4a3c, 0x7c6450];
const GREEN = [0x06140a, 0x0c2611, 0x153c1a, 0x245826, 0x3c7a36, 0x62a050];
const RED = [0x240104, 0x420207, 0x64030a, 0x86050d, 0xa40810, 0xc21218];
const WHITE = [0x6a5a5e, 0x9c8a8c, 0xc8b8b6, 0xe8dcd8, 0xfbf4f0, 0xffffff];
const SKIN = [0x745452, 0xa27e7a, 0xccaaa2, 0xe6cabe, 0xf6e4da, 0xfff4ec];
const HAIR = [0x4c4652, 0x7e7682, 0xaea6ae, 0xd4ccd2, 0xf2ecee, 0xffffff];
const GILT = [0x24170a, 0x4c3214, 0x80591f, 0xb48536, 0xdcb45a, 0xf8e09a];
const LACE = 0x0a080c;
/** What is alight in her: the heart of a rose. */
const EMBER = [0xff2a36, 0xff6a5e].map((c) => c | GLOW);
const H = { hard: true };

const leather = (q, more = 0) => hide(OXBLOOD, q, more);
const black = (q, more = 0) => hide(BLACK, q, more);
const velvet = (q, more = 0) => toneAt(VELVET, lit(q, more, { base: 0.5, top: 0.26, front: 0.08, fold: 0.4, mottle: 0.08 }));
const gilt = (q, more = 0) => metal(GILT, q, more);
const skinC = (q, more = 0) => toneAt(SKIN, lit(q, more, { base: 0.66, top: 0.14, front: 0.1, fold: 0.3, mottle: 0.03 }));
const caneC = (q, more = 0) => toneAt(CANE, lit(q, more + (wave(q.y * 0.6 + q.x * 0.5 + q.z * 0.4) < 0.24 ? -0.14 : 0), { base: 0.46, top: 0.34, fold: 0.3, mottle: 0.16, size: 1 }));

/* ------------------------------------------------------------ what she grows ------------------------------------------------------------ */

/** A smooth way through `pts`, in `n` steps between each two. */
const curve = (pts, n = 6) => {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(pts.length - 1, i + 2)]];
    for (let k = 0; k < n; k++) { const u = k / n; out.push(b.map((q, j) => 0.5 * (2 * q + (c[j] - a[j]) * u + (2 * a[j] - 5 * q + 4 * c[j] - d[j]) * u * u + (3 * q - a[j] - 3 * c[j] + d[j]) * u ** 3))); }
  }
  out.push(pts[pts.length - 1]);
  return out;
};
const unit = (v) => { const l = hypot(...v) || 1; return v.map((c) => c / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** A cane of briar through `pts`, thick `r0` where it comes from and `r1` at the end: a thorn every `every` units of it, `long`, one round from the last. */
const cane = (pts, r0, r1, every = 3.4, long = 1.5, seed = 0) => {
  const way = curve(pts);
  const out = [path('cane', way, r0, r1, H)];
  let [left, n, gone] = [every * 0.6, 0, 0];
  const all = way.slice(1).reduce((s, p, i) => s + hypot(...p.map((c, j) => c - way[i][j])), 0);
  for (let i = 1; i < way.length; i++) {
    const v = way[i].map((c, j) => c - way[i - 1][j]);
    const l = hypot(...v);
    if ((left -= l) > 0) { gone += l; continue; }
    left = every;
    gone += l;
    const t = unit(v);
    const [a, b] = [unit(cross(t, abs(t[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]))].flatMap((u) => [u, cross(t, u)]);
    const q = (n++ + seed) * 2.4;
    const r = r0 + ((r1 - r0) * gone) / all;
    const out1 = a.map((c, j) => c * cos(q) + b[j] * sin(q) + t[j] * 0.35);
    out.push(path('thorn', [way[i], way[i].map((c, j) => c + out1[j] * (r + long * 0.5)), way[i].map((c, j) => c + (out1[j] + t[j] * 0.3) * (r + long))], 0.42 * min(1, 0.6 + r0 * 0.4), 0.07, H));
  }
  return out;
};
/** A leaf from `a` to `b`, `wide`, its face turned along `n`. */
const leaf = (a, b, n, wide = 1.1) => {
  const v = b.map((c, i) => c - a[i]);
  const long = hypot(...v);
  const u = v.map((c) => c / long);
  const w = unit(cross(u, n));
  const m = cross(w, u);
  const at = (x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]]; return [w, u, m].map((e) => p[0] * e[0] + p[1] * e[1] + p[2] * e[2]); };
  return { tag: 'leaf', hard: true, on: (x, y, z) => { const [s, t] = at(x, y, z); return [s / wide, t / long]; }, d(x, y, z) { const [s, t, h] = at(x, y, z); const k = clamp01(t / long); return max((abs(s) - wide * sin(PI * min(1, 0.1 + 0.92 * k) ** 0.8)) * 0.8, abs(h + 0.3 * k * k * wide - 0.16 * abs(s)) - 0.3, -t, t - long); } };
};
const leafC = (q) => { const [s, t] = q.shape.on(q.x, q.y, q.z); return abs(s) < 0.16 ? GREEN[4] : toneAt(GREEN, 0.28 + 0.3 * q.ny + (s > 0 ? 0.16 : 0) - (wave(t * 3 + abs(s) * 0.6) < 0.2 ? 0.14 : 0)); };

/** The cups a rose is made of, from the outside in: how wide, from how low, how high, how many petals, and how far round they are turned. In half a rose's width. */
const CUPS = [[1, -0.42, 0.56, 5, 0], [0.8, -0.36, 0.78, 5, 0.7], [0.57, -0.3, 0.94, 4, 1.5], [0.35, -0.2, 0.92, 3, 0.4], [0.15, -0.1, 0.8, 2, 1.1]];
/** A rose, open, that looks up from `c`, `R` across half of it. */
const rose = (c, R, more = {}) => {
  const into = (x, y, z) => {
    const [px, py, pz] = [(x - c[0]) / R, (y - c[1]) / R, (z - c[2]) / R];
    const [r, a] = [hypot(px, pz), atan2(px, pz)];
    let [d, cup, t] = [9, 0, 0];
    for (let i = 0; i < CUPS.length; i++) {
      const [w, b, h, n, o] = CUPS[i];
      const lobe = sqrt(abs(sin((a * n) / 2 + o)));
      const k = clamp01((py - b) / h);
      const at = w * (0.26 + 0.74 * k ** (i ? 0.42 : 0.62)) + (i < 2 ? 0.1 * max(0, k - 0.6) : 0);
      const e = max(abs(r - at) - 0.062 - 0.05 * (1 - k), py - b - h * (0.66 + 0.34 * lobe), b - py);
      if (e < d) [d, cup, t] = [e, i, k];
    }
    return [d * R, cup, t, r, py];
  };
  return { tag: 'rose', hard: true, into, d: (x, y, z) => into(x, y, z)[0], ...more };
};
const roseC = (q, ramp = RED, heart = EMBER) => {
  const [, cup, t, r, y] = q.shape.into(q.x, q.y, q.z);
  if (heart && r < 0.2 && y > 0.1) return heart[y > 0.5 ? 1 : 0];
  // The lip of every petal catches the light; down between them it is dark.
  return toneAt(ramp, clamp01(0.24 + 0.56 * t ** 2 - 0.06 * (4 - cup) * (1 - t) + 0.14 * q.ny + (cup === 0 ? 0.06 : 0)));
};
/** The green under it. */
const calyx = (R) => [0, 1, 2, 3, 4].map((i) => { const a = i * PI * 0.4 + 0.3; const [s, c] = [sin(a), cos(a)]; return path('calyx', [[0, -0.42 * R, 0], [s * 0.62 * R, -0.5 * R, c * 0.62 * R], [s * 1.06 * R, -0.24 * R, c * 1.06 * R]], 0.34, 0.08, H); });
export const ROSE = 3;
const bloom = (ramp, heart) => () => ({
  K: 2.6, box: [-3.7, 3.7, -2.8, 3, -3.7, 3.7], blend: 0.1, core: ramp[0],
  shapes: [rose([0, 0, 0], ROSE), ...calyx(ROSE), path('calyx', [[0, -1.2, 0], [0, -2.6, 0]], 0.62, 0.4, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rose' ? roseC(q, ramp, heart) : toneAt(GREEN, 0.5 + 0.3 * q.ny)),
});
/** The same, that has not opened. */
const bud = () => ({
  K: 3, box: [-1.7, 1.7, -2, 3.4, -1.7, 1.7], blend: 0.1, core: RED[0],
  shapes: [{ ...ell('bud', [0, 0.7, 0], [1.2, 2.3, 1.2]), hard: true }, ...[0, 1, 2, 3].map((i) => { const a = i * PI * 0.5; return path('calyx', [[0, -1.6, 0], [sin(a) * 1.1, -0.5, cos(a) * 1.1], [sin(a) * 1.5, 1, cos(a) * 1.5]], 0.36, 0.08, H); })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'calyx' ? toneAt(GREEN, 0.5 + 0.3 * q.ny) : toneAt(RED, 0.3 + 0.16 * q.y - (wave(atan2(q.x, q.z) / 6.28 + q.y * 0.22, 0.5) < 0.2 ? 0.26 : 0))),
});

/* ------------------------------------------------------------ her body ------------------------------------------------------------ */

const K = 2.2;
const TRUNK = loft('coat', 'y', [[-3.4, 0, 0, 3.8, 3, 3], [0.4, 0, 0, 2.95, 2.3, 2.3], [3.8, 0, 0, 3.4, 2.7, 2.5], [7.2, 0, 0.1, 4.25, 3.5, 2.8], [9.6, 0, 0, 4.7, 3.2, 2.9], [11.6, 0, 0, 4.1, 2.6, 2.6], [13.2, 0, -0.1, 2.4, 1.9, 1.9]]);
/** How far to a side the coat stands open over the black she is laced into: wide on her breast, and nothing at the waist. */
const open = (y) => 0.7 + 0.24 * max(0, y - 0.6) - 0.16 * max(0, y - 8);
const chest = () => ({
  K, box: [-7, 7, -4, 16.6, -4.6, 5.4], blend: 0.6, shell: 0.3, core: OXBLOOD[0],
  shapes: [
    TRUNK, path('skin', [[0, 11, 0.5], [0, 12.4, -0.2], [0, 15.4, 0]], 1.7, 1.2), pair(path('coat', [[1.4, 12, -0.2], [4.9, 11.3, -0.3]], 1.4, 1.85)),
    // Its lapels are turned back, and are petals too.
    { tag: 'lapel', hard: true, d: (x, y, z) => { const u = abs(x) - open(y); return max(abs(TRUNK.d(x, y, z) - 0.36) - 0.4, -u, u - 1.5 * sin(clamp01((y - 1) / 11) * PI) ** 0.7, abs(y - 6.6) - 5.8, 0.4 - z); } },
    // The calyx of it all: a collar of long green points.
    ...[-1, 1].flatMap((s) => [0.5, 1.15, 1.9, 2.7].map((a, i) => leaf([sin(a) * 2.3 * s, 12.2, cos(a) * 2 - 0.2], [sin(a) * (4.6 + 0.3 * i) * s, 16 - 0.3 * i, cos(a) * 3.8 - 0.4], [sin(a) * s, 0.2, cos(a)], 1))),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.5) - 0.5, abs(y + 0.1 - 0.1 * x) - 0.95) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'leaf') return leafC(q);
    if (tag === 'lapel') { const u = abs(x) - open(y); return 1.5 * sin(clamp01((y - 1) / 11) * PI) ** 0.7 - u < 0.42 ? VELVET[5] : velvet(q, 0.04); }
    if (tag === 'belt') return abs(abs(y + 0.1 - 0.1 * x) - 0.76) < 0.24 ? BLACK[4] : wave(atan2(x, z) * 3) < 0.16 ? GILT[3] : BLACK[1];
    const u = abs(x);
    if (z > 0 && u < open(y) && y > 0.6) {
      if (y > 9.6 + 0.5 * u) return skinC(q);
      if (y > 9 + 0.5 * u) return BLACK[4];
      // Laced with something red, that is not all ribbon.
      if (u < 0.95) { const v = wave(y, 2.2); return abs(u - 0.9 * v) < 0.26 ? RED[3] : BLACK[0]; }
      return black(q, 0.02);
    }
    if (tag === 'skin') return skinC(q);
    // Quilted in the shape of thorns, with a seam down each side.
    if (abs(u - 2.9 - 0.12 * abs(y - 5)) < 0.22 && y > 1) return OXBLOOD[0];
    return leather(q, (z < 0 && wave(y + (x > 0 ? x : -x) * 0.7, 2.6) < 0.16 ? -0.2 : 0) + 0.05);
  },
});

const hips = () => ({
  K: 1.8, box: [-6.6, 6.6, -7.4, 2.4, -4.6, 5], blend: 0.6, core: BLACK[0],
  shapes: [
    loft('black', 'y', [[-5, 0, 0, 3.9, 3, 3.1], [-1, 0, 0, 3.6, 2.8, 2.8], [1.8, 0, 0, 3.05, 2.35, 2.35]]),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(hypot(x / 3.9, z / 3.2) * 3.5 - 3.9 + 0.2 * y) - 0.5, abs(y + 1.3 + 0.24 * x) - 0.8) },
    // Her shears, open a little, on the side of the bow.
    path('steel', [[4.4, -2.4, 1.4], [4.9, -6.8, 2.3]], 0.62, 0.12, H), path('steel', [[4.6, -2.4, 0.9], [5.3, -6.6, 0.2]], 0.62, 0.12, H), hoop('gilt', [4.6, -0.7, 1.9], 0.75, 0.3, 'x', H), hoop('gilt', [4.7, -0.7, 0.2], 0.75, 0.3, 'x', H), ell('gilt', [4.8, -2.4, 1.1], [0.6, 0.6, 0.6], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'steel' ? metal([0x1a1c26, 0x3a3f50, 0x6a7288, 0x9aa4ba, 0xd2dae8, 0xffffff], q, 0.1) : q.tag === 'gilt' ? gilt(q) : q.tag === 'belt' ? (abs(abs(q.y + 1.3 + 0.24 * q.x) - 0.62) < 0.2 ? OXBLOOD[4] : BLACK[1]) : black(q)),
});

/** The skirts of her coat: petals in two rounds, that stand off from her at the edge and are longest behind. */
const FLARE = loft('petal', 'y', [[-22, 0, -3, 8.6, 6, 8.4], [-12, 0, -1.4, 7.2, 5.6, 6.6], [-5, 0, -0.3, 5.3, 4.5, 4.7], [0.4, 0, 0, 3.8, 3, 3], [1.4, 0, 0, 3.4, 2.7, 2.7]]);
const ROUNDS = [[5, 0.5, 1], [6, 0, 0.72]];
/** The petal of round `k` that is at (x, z): how far from the middle of it, -1 to 1, and how long it is. */
const petalAt = (x, z, k) => { const [n, turn, by] = ROUNDS[k]; const a = (atan2(x, z) / (PI * 2)) * n + turn; const i = floor(a); const mid = ((i + 0.5 - turn) / n) * PI * 2; return { o: (a - i - 0.5) * 2, long: (9 + 9.4 * clamp01(0.42 - 0.62 * cos(mid))) * by, i }; };
/** How much of its half breadth it has at `t` of its length: round at the end, with a point to it. */
const round = (t) => min(1.04, 1.1 * sqrt(max(0, 1 - max(0, (t - 0.42) / 0.58) ** 2.4)) + 0.02);
const skirts = () => ({
  K: 1.7, box: [-9.6, 9.6, -21.6, 1.4, -12, 7], blend: 0.2, core: OXBLOOD[0],
  shapes: [0, 1].map((k) => ({ tag: 'petal', hard: true, k, d(x, y, z) {
    const { o, long } = petalAt(x, z, k);
    const t = clamp01(-y / long);
    // Open before, where her knees go.
    return max(abs(FLARE.d(x, y, z) - 0.9 * k - 0.9 * t ** 3 - 0.5 * o * o * t) - 0.42, y - 0.9, -long - y, (abs(o) - round(t)) * 1.7, z > 0 ? 0.9 + 0.18 * -y - abs(x) : -9);
  } })),
  paint(q) {
    if (q.d > 0) return 0;
    const { o, long } = petalAt(q.x, q.z, q.shape.k);
    const t = clamp01(-q.y / long);
    const e = round(t) - abs(o);
    const inside = FLARE.d(q.x, q.y, q.z) < 0.9 * q.shape.k + 0.9 * t ** 3 + 0.5 * o * o * t;
    if (e < 0.16 || t > 0.95) return VELVET[inside ? 3 : 5];
    if (inside) return VELVET[wave(o * 3) < 0.3 ? 1 : 2];
    // Veins, from the root of it to the edge.
    const vein = wave((o * 2.6) / (0.5 + 0.7 * t)) < 0.14 && t > 0.1;
    return leather(q, (vein ? -0.2 : 0.02) + 0.16 * t);
  },
});

/** Over her shoulders the same again: six great ones, and small ones over the tops of those. */
const CAPE = loft('petal', 'y', [[3.4, 0, -0.9, 9, 6, 6.6], [6.4, 0, -0.7, 8.4, 5.5, 6], [9.4, 0, -0.5, 7, 4.5, 5], [12, 0, -0.2, 4.9, 3.3, 3.6], [14.2, 0, -0.1, 2.7, 2.2, 2.4]]);
const SHINGLES = [[0, 14.6, 5, 6], [0.5, 13, 9.4, 6]];
const shingle = (a, y, k) => { const [turn, top, long, n] = SHINGLES[k]; const u = (a / (PI * 2)) * n + turn; const o = (u - floor(u) - 0.5) * 2; const t = (top - y) / long; return { o, t, e: round(clamp01(t)) - abs(o) }; };
const mantle = () => ({
  K: 2, box: [-10, 10, 3, 15, -8.4, 7], blend: 0.2, core: VELVET[0],
  shapes: [0, 1].map((k) => ({ tag: 'petal', hard: true, k, d(x, y, z) {
    const { t, e, o } = shingle(atan2(x, z), y, k);
    const h = clamp01(t);
    return max(abs(CAPE.d(x, y, z) - (k ? 0 : 0.9) - 1.2 * h ** 3 - 0.4 * o * o * h) - 0.42, -t * 5, (t - 1) * 6, -e * 2.4, z > 0 ? 1.6 + 0.34 * max(0, 13 - y) - abs(x) : -9);
  } })),
  paint(q) {
    if (q.d > 0) return 0;
    const { t, e, o } = shingle(atan2(q.x, q.z), q.y, q.shape.k);
    if (e < 0.13 || t > 0.94) return VELVET[5];
    return velvet(q, 0.14 * t - 0.06 + (wave((o * 2.4) / (0.5 + 0.6 * t)) < 0.16 ? -0.14 : 0));
  },
});

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

const FACE = skull({ nose: 0.4, brow: 0.3, wide: 0.82, ears: false });
export const EYE = [1.36, 4.15];
/** The lace over her eyes: a band of it, scalloped at the foot, cut up over her nose, with small holes in rows. */
const laceAt = (x, y) => {
  const [u, v] = [abs(x), y - EYE[1] - 0.16 * abs(x)];
  if (v > 0.8 - 0.3 * wave(x, 1.4) * (u > 0.6 ? 1 : 0) || v < (u < 0.7 ? 0 : -0.75 - 0.34 * wave(x, 1.36))) return false;
  return !(wave(x + 0.34, 1.36) > 0.72 && abs(v + 0.62) < 0.2);
};
const head = () => ({
  K: 3, box: [-4, 4, -3.4, 9.6, -4.8, 4.8], blend: 0.6, core: SKIN[1],
  shapes: [
    path('neck', [[0, -2.4, -0.1], [0, 1.6, -0.1]], 1.2, 1.25), ...FACE, ell('skin', [0, 0.9, 2.3], [0.9, 0.8, 1]), path('lip', [[-0.7, 1.95, 3.1], [0, 1.88, 3.42], [0.7, 1.95, 3.1]], 0.36, 0.36),
    // Her hair, parted, and drawn back to where it is plaited.
    ...both((s) => path('hair', [[s * 0.2, 8.6, 2], [s * 1.8, 7.4, 2.7], [s * 2.7, 5, 2.4], [s * 2.8, 2.2, 2.1], [s * 2.6, -0.4, 2.3]], 0.9, 0.5)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'hair') return hairC(q);
    const u = abs(x);
    if (z > 1) {
      if (tag === 'lip' || (u < 0.8 - abs(y - 1.94) * 0.7 && abs(y - 1.94) < 0.4)) return y > 1.98 ? 0x5a040e : 0x860814;
      const v = y - EYE[1];
      // What looks out through it.
      if (hypot((u - 1.4) * 0.8, v * 1.5) < 0.52) return EMBER[hypot(u - 1.4, v) < 0.3 ? 1 : 0];
      if (laceAt(x, y)) return LACE;
      if (abs(u - 1.4) < 0.85 && abs(v) < 0.5) return 0x4a1018;
      // One tear of it has run.
      if (abs(x - 1.5) < 0.2 && y < 2.9 && y > 1.6) return 0x740812;
    } else if (abs(y - EYE[1] - 0.3) < 0.7) return LACE;
    return skinC(q, 0.08);
  },
});
const hairC = (q, more = 0) => toneAt(HAIR, clamp01(0.56 + 0.34 * (vnoise(q.x * 2.4, q.y * 0.3, q.z * 2.4, 1503) - 0.3) + 0.24 * q.ny - 0.4 * q.crease + more));

/** The hood: it comes forward to a point over her brow, falls in folds on her shoulders, and there is a long tail to it behind. */
const COWL = [ell('hood', [0, 4.9, -0.8], [4.1, 5.2, 4.7]), path('hood', [[0, 8, 0.6], [0, 8.5, 3], [0, 7.9, 4.9]], 2.2, 0.5), path('hood', [[0, 6.6, -2.4], [0, 6.2, -5.2], [0, 3.6, -7.2], [0.4, -0.6, -7.8], [0.2, -4.6, -7.4]], 3.3, 0.5), loft('hood', 'y', [[-3.8, 0, -0.4, 4.7, 3.7, 4.4], [-1.6, 0, -0.4, 3.7, 3.3, 3.9], [1.4, 0, -0.6, 3.7, 3.4, 4.3]])];
const mouthOf = (x, y) => abs(x) - (y > 1.4 ? 2.95 * (1 - clamp01((y - 1.4) / 7) ** 2.2) : 2.95 - 0.16 * (1.4 - y) ** 1.3);
const CROWN = curve([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const a = (i / 8) * PI * 2; return [sin(a) * 4.5, 7 + 0.7 * sin(a * 3) + 0.9 * cos(a), cos(a) * 4.9 - 0.8]; }), 4);
const hood = () => ({
  K: 2.3, box: [-7.4, 7.4, -5, 11.4, -11, 8.4], blend: 0.8, core: VELVET[0],
  shapes: [
    ...COWL.map((s) => cut(s, (x, y, z) => (z > 0.2 ? -mouthOf(x, y) : -9))),
    { tag: 'edge', hard: true, d: (x, y, z) => { let d = 9; for (const s of COWL) d = min(d, s.d(x, y, z)); return max(abs(d - 0.05) - 0.45, abs(mouthOf(x, y) - 0.34) - 0.4, 0.4 - z); } },
    // The crown: two canes, one wound about the other, and the thorns of both stand out.
    ...cane(CROWN, 0.55, 0.55, 2.1, 2.5, 1), ...cane(CROWN.map(([x, y, z], i) => [x * 1.03, y + 0.75 * sin(i * 0.95), z * 1.03]), 0.42, 0.42, 3.2, 1.9, 4),
    leaf([4.2, 6.6, 1.6], [6.4, 8.6, 2], [0.4, -0.3, 1], 1), leaf([4.2, 5.8, 2], [6.2, 4.2, 2.4], [0.4, 0, 1], 1),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'leaf') return leafC(q);
    if (tag === 'cane') return caneC(q, 0.12);
    if (tag === 'thorn') return CANE[q.shape.along(x, y, z) > 0.6 ? 5 : 3];
    if (tag === 'edge') return VELVET[wave(y * 0.8 + abs(x)) < 0.24 ? 3 : 5];
    if (mouthOf(x, y) < -0.05 && z > -1) return VELVET[0];
    if (abs(x) < 0.24 && y > 7.4) return VELVET[1];
    return velvet(q, 0.05);
  },
});

/** A length of her plait, and the end of it: white, and further down it is not. */
export const PLAIT = { at: [-4.4, -0.6, 3.6], long: 4, links: 5 };
const strand = (k, y0, y1, r) => { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; const a = t * PI * 2 + (k / 3) * PI * 2; pts.push([cos(a) * 0.74 * r, y0 + (y1 - y0) * t, sin(a) * 0.5 * r]); } return path('hair', pts, 0.8 * r, 0.8 * r, H); };
const stained = (q, far) => { const k = far + 0.3 * (vnoise(q.x * 1.5, q.y * 0.7, q.z * 1.5, 1409) - 0.5); return k > 0.72 ? toneAt(RED, clamp01(0.44 + 0.3 * q.ny - 0.4 * q.crease)) : k > 0.4 ? [0x7c3a44, 0xb8707a, 0xe0a6a8][q.ny > 0.2 ? 2 : q.crease > 0.3 ? 0 : 1] : hairC(q, 0.06); };
const plait = (i) => () => ({ K: 2.4, box: [-1.9, 1.9, -PLAIT.long - 0.8, 0.8, -1.7, 1.7], blend: 0.1, core: HAIR[0], shapes: [0, 1, 2].map((k) => strand(k, 0.2, -PLAIT.long - 0.2, 0.8 - 0.03 * i)), paint: (q) => (q.d > 0 ? 0 : stained(q, (i - q.y / PLAIT.long) / PLAIT.links - 0.14)) });
const tuft = () => ({
  K: 2.4, box: [-1.6, 1.6, -4.6, 0.8, -1.5, 1.5], blend: 0.4, core: RED[0],
  shapes: [path('hair', [[0, -0.6, 0], [0.3, -2.4, 0.1], [-0.1, -4.4, -0.1]], 0.76, 0.16), hoop('black', [0, -0.4, 0], 0.66, 0.4, 'y', { hard: true, h: 0.8 })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'black' ? BLACK[1] : toneAt(RED, clamp01(0.5 + 0.3 * q.ny - 0.4 * q.crease))),
});

/* ------------------------------------------------------------ what grows out of her back ------------------------------------------------------------ */

/** A bough of it, the one on +x: where it comes out of her, where the end of it bends on its own, and where there are roses. [part, at, the way it looks, how big, kind of it] */
export const BOUGH = { at: [1.3, 8.6, -3], tip: [10.6, 17.4, -3.4] };
const BIG = [[-1, -5.4, 1.4], [0.4, -1, -0.8], [2.6, 4.6, -3], [6.8, 11.4, -4.4], [10.6, 17.4, -3.4]];
const LOW = [[-0.6, -4, 0.6], [2.4, -1, -2], [7.4, 1.6, -4], [13.4, 4, -3.6], [18, 9.4, -1.4]];
const SPRIG = [[0, 0, 0], [2.2, 5.4, 1], [2.2, 11, 3.6], [-0.8, 15.4, 6.4], [-4.4, 16.6, 8]];
const TWIG = [[1.6, 4, 0.6], [5.6, 7.4, 0.4], [9, 8, 2]];
export const ROSES = [
  ['bough', [18.4, 11, -0.8], [0.4, 0.8, 0.6], 1], ['bough', [7.6, 3.6, -3.6], [0.3, 0.7, 0.7], 0.72], ['bough', [5.4, 10.6, -2.4], [-0.3, 0.5, 0.8], 0.6],
  ['sprig', [-5.6, 16.4, 9.2], [-0.5, 0.1, 1], 1.1], ['sprig', [10.4, 8.6, 2.8], [0.8, 0.5, 0.7], 0.86],
];
/** And two in her crown, on the side of the bow. */
export const CROWNED = [[[4.7, 7.4, 2.4], [0.8, 0.4, 0.8], 0.6], [[4.9, 5.4, 0.4], [1, 0.1, 0.4], 0.44]];
const bough = () => ({
  K: 2, box: [-3.4, 21, -8, 20, -8, 4.6], blend: 0.1, core: CANE[0],
  shapes: [
    ...cane(BIG, 1.35, 0.85, 3.2, 1.9, 0), ...cane(LOW, 1.05, 0.5, 2.9, 1.7, 3), ...cane([[2.6, 4.6, -3], [4.6, 7.6, -3.6], [5.4, 9.8, -2.8]], 0.55, 0.4, 2.6, 1.3, 5),
    leaf([15.2, 6, -2.8], [17.6, 3.4, -1], [0.3, 0.9, 0.4]), leaf([8.4, 14, -4.2], [12.4, 13, -5], [0.1, 0.9, -0.3], 1.2), leaf([4.4, 0.6, -3], [6.6, -2.2, -2.4], [0.5, 0.2, -0.8]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'leaf' ? leafC(q) : q.tag === 'thorn' ? CANE[q.shape.along(q.x, q.y, q.z) > 0.6 ? 5 : 3] : caneC(q)),
});
const sprig = () => ({
  K: 2.1, box: [-7, 12, -1.6, 19, -2, 11], blend: 0.1, core: CANE[0],
  shapes: [...cane(SPRIG, 0.85, 0.4, 2.8, 1.6, 1), ...cane(TWIG, 0.55, 0.36, 2.8, 1.4, 2), leaf([2.4, 8, 2], [5.6, 10, 3.6], [-0.3, 0.8, 0.5]), leaf([0.8, 13.4, 5], [2.4, 16.8, 6.6], [0.8, 0, 0.6]), leaf([-1.6, 15.8, 6.6], [-3.6, 13, 6.4], [0, 0.2, 1], 0.9)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'leaf' ? leafC(q) : q.tag === 'thorn' ? CANE[q.shape.along(q.x, q.y, q.z) > 0.6 ? 5 : 3] : caneC(q, 0.04)),
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

/** Round and round it: a cane that has grown up a limb `long` units, `r` off its middle. */
const wound = (y0, y1, r0, r1, turns, from = 0) => { const pts = []; const n = Math.ceil(turns * 8); for (let i = 0; i <= n; i++) { const t = i / n; const a = from + t * turns * PI * 2; const r = r0 + (r1 - r0) * t; pts.push([sin(a) * r, y0 + (y1 - y0) * t, cos(a) * r]); } return pts; };
const arm = (s) => () => ({
  K, box: [-4.6, 4.6, -11.2, 4, -4.6, 4.6], blend: 0.6, shell: 0.3, core: OXBLOOD[0],
  shapes: [
    worked(loft('coat', 'y', [[-10.6, 0, 0, 1.4, 1.5, 1.5], [-6, 0, 0, 1.55, 1.7, 1.65], [-2, s * 0.1, 0, 1.85, 1.95, 1.95], [1, 0, 0, 1.75, 1.85, 1.85], [2.2, 0, 0, 1, 1.2, 1.2]]), (x, y, z) => 0.1 * sin((y + 0.4 * x + 0.3 * z) * 2.4)),
    ...(s > 0 ? [...cane(wound(-11, 1, 1.7, 2.3, 1.6), 0.55, 0.7, 2.6, 1.6, 2), leaf([1.6, -4.6, 1.8], [3.6, -3, 3], [0.2, 0.5, 0.8], 0.9)] : [hoop('black', [0, -5.4, 0], 1.68, 0.3, 'y', { hard: true, h: 0.5 }), hoop('black', [0, -7, 0], 1.62, 0.3, 'y', { hard: true, h: 0.5 })]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'black' ? BLACK[2] : q.tag === 'leaf' ? leafC(q) : q.tag === 'cane' ? caneC(q) : q.tag === 'thorn' ? CANE[q.shape.along(q.x, q.y, q.z) > 0.6 ? 5 : 3] : leather(q, 0.08)),
});
/** Gloves to the elbow, cut there like a flower; one laced, and the other held shut by what grows on it. */
const cuff = (x, z) => -2.6 + 1.5 * abs(sin(atan2(x, z) * 2.5)) ** 0.7;
const fore = (s) => () => ({
  K: 2.5, box: [-4, 4, -11, 2.8, -4, 4], blend: 0.4, core: BLACK[0],
  shapes: [
    loft('glove', 'y', [[-9.7, 0, 0, 1.1, 1.2, 1.2], [-8.6, 0, 0, 1.25, 1.35, 1.35], [-5, 0, 0, 1.4, 1.5, 1.55], [-0.6, 0, 0, 1.65, 1.75, 1.8], [0.4, 0, 0, 1.75, 1.85, 1.9]]), loft('coat', 'y', [[-0.4, 0, 0, 1.4, 1.5, 1.5], [1.4, 0, 0, 1.4, 1.5, 1.5]], H),
    { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 1.95 - 0.3 * (y + 4)) - 0.36, -4.5 - y, y - cuff(x, z)) },
    ...(s > 0 ? cane(wound(-10.4, -1.4, 1.5, 1.9, 1.7, 1), 0.5, 0.55, 2.4, 1.5, 6) : [hoop('gilt', [0, -9.2, 0], 1.2, 0.34, 'y', { hard: true, h: 0.5 })]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'gilt') return gilt(q);
    if (q.tag === 'cane') return caneC(q);
    if (q.tag === 'thorn') return CANE[q.shape.along(q.x, q.y, q.z) > 0.6 ? 5 : 3];
    if (q.tag === 'coat') return leather(q, 0.06);
    if (q.tag === 'cuff') return cuff(q.x, q.z) - q.y < 0.5 ? VELVET[5] : velvet(q, 0.06);
    const a = atan2(q.z, -s * q.x) * 1.5;
    if (s < 0 && abs(a) < 0.62) return abs(abs(a) - 0.6 * wave(q.y, 1.3)) < 0.2 ? RED[3] : BLACK[0];
    return black(q, 0.12);
  },
});
/** The ends of the fingers of the one glove are cut off, to feel the string with. */
const hand = (s) => () => ({ K: 2.9, box: [-2.4, 2.4, -2.6, 2.4, -2.6, 2.6], blend: 0.5, core: BLACK[0], shapes: fist(s, 0.76), paint: (q) => (q.d > 0 ? 0 : s < 0 && q.tag === 'finger' && q.x * s < -0.2 && q.y > -0.9 ? skinC(q, 0.06) : black(q, q.tag === 'finger' ? 0.2 : 0.12)) });

const thigh = (s) => () => ({
  K: 1.9, box: [-4.2, 4.2, -15.4, 2.4, -4.2, 4.2], blend: 0.7, core: BLACK[0],
  shapes: [
    loft('black', 'y', [[-15, 0, 0, 1.55, 1.7, 1.65], [-12, 0, 0, 1.75, 1.9, 1.8], [-6, s * 0.1, 0, 2.2, 2.35, 2.3], [0, 0, 0, 2.5, 2.7, 2.75], [1.6, 0, 0, 2.2, 2.4, 2.5]]),
    // A garter; and it is a briar.
    ...(s > 0 ? cane(wound(-9.4, -8.4, 2.2, 2.25, 1), 0.5, 0.5, 2.6, 1.3, 1) : [hoop('strap', [0, -8.8, 0], 2.05, 0.3, 'y', { hard: true, h: 0.7 })]),
  ],
  paint: (q) => { if (q.d > 0) return 0; if (q.tag === 'cane') return caneC(q); if (q.tag === 'thorn') return CANE[4]; if (q.tag === 'strap') return OXBLOOD[3]; const a = atan2(q.z, s * q.x); return abs(a) < 0.34 ? (abs(abs(a) - 0.3 * wave(q.y, 1.9)) < 0.11 ? RED[2] : BLACK[0]) : black(q, 0.06); },
});
/** Boots to the knee, turned down there like the lip of a petal, and laced behind. */
const BOOT = loft('boot', 'y', [[-13.8, 0, 0, 1.15, 1.25, 1.25], [-10, 0, 0, 1.3, 1.35, 1.5], [-5, 0, -0.1, 1.75, 1.75, 2.1], [-0.6, 0, 0, 1.8, 1.95, 1.85], [0.4, 0, 0, 1.75, 1.9, 1.8]]);
const fold = (x, z) => -3 - 2.4 * clamp01(cos(atan2(x, z)) * 0.9) ** 1.5;
const shin = (s) => () => ({
  K: 2.3, box: [-3.4, 3.4, -14.4, 4, -3.8, 3.6], blend: 0.5, core: OXBLOOD[0],
  shapes: [
    worked(BOOT, (x, y, z) => 0.13 * clamp01((-y - 7) / 3) * sin(y * 2.2 + 0.5 * x + 0.4 * z)), { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(BOOT.d(x, y, z) - 0.5 + 0.12 * (y + 0.8)) - 0.36, y + 0.7, fold(x, z) - y) }, ell('black', [0, 0.1, 0.1], [1.85, 1.95, 2]),
    ...[-11.6, -9.4].map((y) => hoop('strap', [0, y, 0], y < -11 ? 1.4 : 1.55, 0.28, 'y', { hard: true, h: 0.55 })), slab('gilt', [s * 1.5, -9.4, 0.4], [0.3, 0.6, 0.6], 0.2, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'gilt') return gilt(q, 0.1);
    if (q.tag === 'strap') return BLACK[2];
    if (q.tag === 'black') return black(q, 0.08);
    if (q.tag === 'cuff') return q.y - fold(q.x, q.z) < 0.5 ? VELVET[5] : velvet(q);
    const a = atan2(q.x, -q.z);
    if (abs(a) < 0.4 && q.y > -9) return abs(abs(a) - 0.36 * wave(q.y, 1.7)) < 0.13 ? RED[2] : BLACK[0];
    return leather(q, 0.12);
  },
});
/** A narrow toe, a heel to it, and a thorn for a spur. */
const foot = (s) => () => ({
  K: 2.6, box: [-3, 3, -3.1, 3, -5.6, 7], blend: 0.4, core: OXBLOOD[0],
  shapes: [
    ...[path('boot', [[0, 0.9, -0.3], [0, -0.9, -0.2]], 1.2, 1.4), path('boot', [[0, -1.2, -0.9], [0, -1.5, 1.8], [0, -2, 4.4], [0, -2.1, 6]], 1.3, 0.55), path('heel', [[0, -1.8, -1.4], [0, -3, -1.5]], 1.1, 0.8, H)].map((o) => cut(o, (x, y) => -2.99 - y)),
    path('thorn', [[0, -0.7, -1.2], [0, -0.3, -3], [0, 0.6, -5]], 0.6, 0.08, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'thorn' ? CANE[q.z < -3.4 ? 5 : 3] : q.tag === 'heel' || q.y < -2.6 ? BLACK[0] : q.z > 4 ? black(q, 0.2) : leather(q, 0.14 + 0 * s)),
});

/* ------------------------------------------------------------ what she carries ------------------------------------------------------------ */

/**
 * Her bow, from the grip of it: string to -z. `CURVE`: how far forward a limb is at each height; where the string is tied; where the arrow goes by; and how far
 * back and in the tips come at the end of a whole draw.
 */
const CURVE = [[0, 0], [4, 0.4], [9, 2.2], [15, 2.6], [21, 0.4], [26, -3.4], [30, -7], [32.4, -7.4], [34.4, -5.6]];
export const BOW = { tip: [30.6, -7.4], rest: 2, long: 34.4, back: 5.2, down: 2.2 };
const curveAt = (y) => { const v = abs(y); let i = 1; while (i < CURVE.length - 1 && CURVE[i][0] < v) i++; const [a, b] = [CURVE[i - 1], CURVE[i]]; const t = clamp01((v - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t); };
/** Two canes, the one wound about the other from end to end of it. */
const limb = (s) => { const [a, b] = [[], []]; for (let i = 0; i <= 20; i++) { const v = (i / 20) * BOW.long; const w = v * 0.36 + (s > 0 ? 0 : 2); const r = 0.75 * (1 - 0.5 * (v / BOW.long)); a.push([sin(w) * r * 0.5, v * s, curveAt(v) + cos(w) * r * 0.5]); b.push([-sin(w) * r, v * s, curveAt(v) - cos(w) * r]); } return [a, b]; };
/** Where the rose on it is, before her fist. */
export const GRIP = { rose: [0, 5.4, 3], way: [0, 0.35, 1] };
const bow = () => ({
  K: 2.5, box: [-3.4, 3.4, -BOW.long - 1.8, BOW.long + 1.8, -10, 6.4], blend: 0.1, core: CANE[0],
  shapes: [
    ...both((s) => { const [a, b] = limb(s); return [...cane(a, 1.15, 0.5, 3.6, 1.7, s > 0 ? 0 : 3), ...cane(b, 0.72, 0.36, 4.6, 1.4, s > 0 ? 2 : 6)]; }),
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.12, abs(y) - 3) }, path('cane', [[0, 3.4, 0.6], [0, 4.8, 1.8], [0, 5.2, 2.6]], 0.6, 0.42, H),
    leaf([0, 10, 3], [1, 13.6, 5.2], [1, 0, 0.2]), leaf([0, 19.6, 1.8], [-0.8, 23, 3.2], [1, 0, 0.2], 1), leaf([0, -8, 2.4], [0.8, -10.8, 5], [1, 0, 0.2]), leaf([0, -17, 2.4], [-0.8, -20.4, 4.4], [1, 0, 0.2], 1), leaf([0, 32.6, -7], [0, 36, -4.6], [1, 0, 0], 0.9),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { tag, x, y, z } = q;
    if (tag === 'leaf') return leafC(q);
    if (tag === 'grip') return wave(y * 0.8 + atan2(x, z) / 6.28) < 0.3 ? OXBLOOD[4] : OXBLOOD[2];
    if (tag === 'thorn') return CANE[q.shape.along(x, y, z) > 0.6 ? 5 : 3];
    // Green yet, at the ends of it.
    return abs(y) > 24 && vnoise(x * 0.8, y * 0.5, z * 0.8, 1411) < (abs(y) - 22) / 12 ? toneAt(GREEN, lit(q, 0.06)) : caneC(q, 0.08);
  },
});
/** Her string, a unit of it: a tendril. */
const string = () => ({ K: 4, box: [-0.4, 0.4, -1, 0, -0.4, 0.4], blend: 0.1, core: GREEN[4], shapes: [{ tag: 'string', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.2, abs(y + 0.5) - 0.6) }], paint: () => GREEN[5] });

/** What she shoots: a rose, shut, on a stem; the end of the stem at (0, 0, 0) and the point of the bud along +z. Its own leaves fletch it. */
export const ARROW = 28;
const arrow = () => ({
  K: 2.8, box: [-2.6, 2.6, -2.6, 2.6, -0.6, ARROW + 0.8], blend: 0.1, core: GREEN[0],
  shapes: [
    path('stem', [[0, 0, 0], [0, 0, ARROW - 4]], 0.34, 0.34, H), ...[9, 13, 17, 20.6].map((z, i) => path('thorn', [[0, 0, z], [cos(i * 2.4) * 1.3, sin(i * 2.4) * 1.3, z - 0.9]], 0.32, 0.06, H)),
    ...[0, 1, 2].map((k) => { const a = (k / 3) * PI * 2 + PI / 2; return leaf([cos(a) * 0.2, sin(a) * 0.2, 6.6], [cos(a) * 2, sin(a) * 2, 0.8], [-sin(a), cos(a), 0], 0.95); }),
    { ...path('bud', [[0, 0, ARROW - 5.2], [0, 0, ARROW - 3.4], [0, 0, ARROW]], 1.35, 0.12), hard: true }, ...[0, 1, 2, 3].map((k) => { const a = (k * PI) / 2; return path('calyx', [[0, 0, ARROW - 6.2], [cos(a) * 1.4, sin(a) * 1.4, ARROW - 4.8], [cos(a) * 1.6, sin(a) * 1.6, ARROW - 3]], 0.36, 0.08, H); }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'leaf' ? leafC(q) : q.tag === 'bud' ? (q.z > ARROW - 1.1 ? EMBER[1] : toneAt(RED, 0.46 + 0.2 * q.ny - (wave(atan2(q.x, q.y) / 6.28 + q.z * 0.2, 0.5) < 0.24 ? 0.26 : 0))) : q.tag === 'thorn' ? CANE[4] : toneAt(GREEN, 0.5 + 0.3 * q.ny)),
});
/** Her notes: the book as it hangs at her side, and as it is when she has it open. */
const shut = () => ({
  K: 2.6, box: [-1.3, 1.3, -5.4, 1.4, -2, 2], blend: 0.1, core: BLACK[0],
  shapes: [slab('cover', [0, -2.8, 0], [0.75, 2.1, 1.6], 0.2, H), slab('page', [0.1, -2.8, 0.12], [0.5, 1.9, 1.62], 0.1, H), path('strap', [[0, 1, 0], [0, -0.8, 0]], 0.3, 0.3, H), hoop('strap', [0, -2.8, 0], 1.7, 0.2, 'x', { hard: true, h: 0.3 })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'page' ? WHITE[2] : q.tag === 'strap' ? GILT[3] : black(q, 0.2)),
});
const book = () => ({
  K: 2.6, box: [-4.2, 4.2, -1, 1.8, -2.8, 2.8], blend: 0.1, core: WHITE[1],
  shapes: both((s) => [{ tag: 'cover', hard: true, d: (x, y, z) => max(abs(y - 0.24 * x * s) - 0.24, -x * s, x * s - 3.8, abs(z) - 2.5) }, { tag: 'page', hard: true, d: (x, y, z) => max(abs(y - 0.24 * x * s - 0.55 - 0.3 * sin(clamp01((x * s) / 3.5) * PI)) - 0.3, 0.1 - x * s, x * s - 3.5, abs(z) - 2.2) }]),
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cover') return black(q, 0.2);
    // Lines and lines of it; and on the one side something has been pressed.
    if (q.ny > 0.4 && abs(q.z) < 1.8 && abs(q.x) > 0.6 && abs(q.x) < 3.1) return q.x > 0 && hypot(q.x - 1.9, q.z - 0.5) < 0.8 ? RED[hypot(q.x - 1.9, q.z - 0.5) < 0.4 ? 2 : 3] : wave(q.z, 0.8) < 0.4 && vnoise(q.x * 2, q.z, 3, 1420) > 0.3 ? 0x5a4450 : WHITE[4];
    return WHITE[3];
  },
});

/* ------------------------------------------------------------ the pack ------------------------------------------------------------ */

/** One of the pack, from the floor under it, its nose to +z: a lean thing of briar, wound about a light, and roses for a mane. Where its legs, its head and its jaw are jointed. */
export const HOUND = { head: [0, 23, 9.4], jaw: [0, 0.4, 2.2], fore: [2.6, 15, 6.2], hind: [2.4, 15, -8] };
const barkC = (q) => (q.tag === 'leaf' ? leafC(q) : q.tag === 'thorn' ? CANE[q.shape.along(q.x, q.y, q.z) > 0.6 ? 5 : 3] : caneC(q, 0.1));
const hound = () => ({
  K: 1.9, box: [-6.4, 6.4, 8, 30, -20, 12.4], blend: 0.1, core: CANE[0],
  shapes: [
    // Its ribs, and what is in them.
    ...[6.4, 3.8, 1.2, -1.4, -4].map((z, i) => hoop('cane', [0, 16.4 - 0.1 * i, z], 3.5 - 0.34 * i, 0.62, 'z', H)), ell('heart', [0, 16.2, 2], [1.9, 2, 4], H),
    ...cane([[0, 19.4, 8.6], [0.4, 20.4, 3], [-0.4, 19, -4], [0, 18, -9.4]], 1.25, 1, 2.6, 2, 1), ...cane([[0, 13, 7.6], [0.3, 12.6, 2], [-0.3, 14, -4.6], [0, 15.8, -9]], 0.9, 0.8, 4, 0.9, 2),
    ...cane([[-2, 17.6, 7], [0, 20.6, 8.2], [0.4, 23, 9.2]], 1.4, 1.2, 3, 1.2, 3), ...cane([[2, 17.6, 7], [0, 20.2, 8.8], [-0.4, 22.6, 9.8]], 1.3, 1.1, 3, 1.2, 5),
    ...both((s) => cane([[s * 2.6, 17.4, 6.6], [s * 3, 16.4, 0], [s * 2.6, 16.4, -8]], 0.8, 0.8, 3.4, 1.1, s + 3)),
    ...cane([[0, 17.6, -9], [0.4, 18, -13], [-0.4, 20.6, -16], [0.6, 25, -17.4]], 0.95, 0.24, 2.4, 1.4, 4),
    ...[[0, 23, 6.6, 2.4], [2, 20.6, 5.2, 1.9], [-2, 20.8, 4.8, 2], [0, 21.4, 2.2, 1.7]].map(([x, y, z, r]) => rose([x, y, z], r)), leaf([1, 21, 1], [3.8, 22.4, -1], [0, 1, 0.3]), leaf([-1, 20.4, -3], [-3.6, 21.8, -4.6], [0, 1, 0.3]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'heart' ? EMBER[vnoise(q.x, q.y, q.z, 1430) > 0.5 ? 1 : 0] : q.tag === 'rose' ? roseC(q) : barkC(q)),
});
const muzzle = () => ({
  K: 2.2, box: [-4.4, 4.4, -2.6, 7.4, -4, 9.6], blend: 0.1, core: CANE[0],
  shapes: [
    ell('cane', [0, 1.6, 0.4], [2.2, 2.1, 2.9]), path('cane', [[0, 1.8, 2], [0, 1.3, 5], [0, 0.7, 8.4]], 1.6, 0.8), ...both((s) => [
      ...cane([[s * 1.2, 2.8, -0.6], [s * 2.6, 5, -1.8], [s * 2.8, 6.8, -3]], 0.85, 0.2, 3, 0.9, 2), ell('eye', [s * 1.35, 2.4, 2.5], [0.55, 0.5, 0.75], H),
      ...[[7.6, 1.3], [6, 1], [4.4, 1.1]].map(([z, l]) => path('tooth', [[s * 0.85, 0.5, z], [s * 0.95, 0.4 - l, z + 0.1]], 0.32, 0.08, H)),
    ]), ...cane([[0, 3.4, 2.4], [0, 3.8, -0.6], [0, 2.6, -2.6]], 0.6, 0.6, 1.8, 1.2, 3),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? EMBER[1] : q.tag === 'tooth' ? 0xe8dccc : barkC(q)),
});
const mandible = () => ({
  K: 2.2, box: [-2, 2, -1.8, 1.6, -1.6, 6], blend: 0.1, core: CANE[0],
  shapes: [path('cane', [[0, -0.2, -0.6], [0, -0.7, 2.4], [0, -0.4, 5.2]], 1.1, 0.6), ...both((s) => [[4.8, 1], [3.2, 0.8]].map(([z, l]) => path('tooth', [[s * 0.6, 0, z], [s * 0.7, l, z + 0.1]], 0.3, 0.08, H)))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? 0xe8dccc : barkC(q)),
});
const forepaw = () => ({ K: 2, box: [-3, 3, -15.4, 3, -3.6, 4.4], blend: 0.1, core: CANE[0], shapes: [...cane([[0, 1.4, 0], [0.2, -4, -1.6], [-0.2, -9.4, 0.4], [0, -13.8, 0]], 1.35, 0.6, 3, 1.2, 1), ...cane([[0, 0, 0.6], [-0.6, -5, -0.6], [0.4, -10, 0.8]], 0.7, 0.4, 4, 0.8, 3), ...[-0.8, 0, 0.8].map((x) => path('thorn', [[x * 0.6, -13.6, 0], [x, -14.2, 1.8], [x * 1.3, -14.8, 3.2]], 0.6, 0.14, H))], paint: (q) => (q.d > 0 ? 0 : barkC(q)) });
const hindpaw = () => ({ K: 2, box: [-3, 3, -15.4, 4, -5, 5], blend: 0.1, core: CANE[0], shapes: [...cane([[0, 2, 0], [0.2, -3, 2.4], [0, -8.4, -2.8], [0, -13.8, -1]], 1.7, 0.6, 3, 1.2, 2), ...cane([[0, 1, -1], [-0.6, -4, 1.2], [0.2, -8, -2.4]], 0.9, 0.4, 4, 0.8, 4), ...[-0.8, 0, 0.8].map((x) => path('thorn', [[x * 0.6, -13.6, -1], [x, -14.2, 0.8], [x * 1.3, -14.8, 2.2]], 0.6, 0.14, H))], paint: (q) => (q.d > 0 ? 0 : barkC(q)) });

/* ------------------------------------------------------------ what comes up out of the garden ------------------------------------------------------------ */

const growth = (canes, roses, leaves, box, K1 = 1.25) => () => ({
  K: K1, box, blend: 0.1, core: CANE[0],
  shapes: [...canes.flatMap(([r, seed, ...pts]) => cane(pts, r, r * 0.42, 5.4, 3, seed)), ...roses.map(([x, y, z, r]) => rose([x, y, z], r)), ...leaves.map(([a, b]) => leaf(a, b, [0.2, 0.5, 0.8], 2))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rose' ? roseC(q) : barkC(q)),
});
/** Two clumps of canes, that have come up together and leaned over; and two lengths of hedge. */
const clumps = [
  growth([[1.9, 0, [1, -2, -2], [-3, 9, -1], [-2, 20, 4], [4, 27, 9], [9, 24, 13]], [1.6, 3, [2, -2, -1], [6, 9, 0], [3, 17, 4], [-5, 21, 8], [-10, 16, 10]], [1.4, 5, [-2, -2, 0], [-7, 7, 2], [-10, 14, 3], [-11, 22, 2]]], [[9.4, 24.6, 14, 3.2], [-11, 24, 2, 2.8], [-10.4, 16.6, 11, 2.5]], [[[-2, 18, 4], [-6, 16, 7]], [[5, 12, 1], [9, 13, 3]]], [-15, 14, -3, 31, -6, 18]),
  growth([[1.9, 1, [-1, -2, -2], [3, 10, -1], [2, 22, 3], [-3, 30, 7], [-8, 28, 10]], [1.6, 4, [-2, -2, -1], [-6, 7, 1], [-3, 15, 5], [5, 19, 9], [10, 15, 10]], [1.4, 6, [3, -2, 0], [8, 6, 1], [11, 13, 1], [10, 20, 1]]], [[-8.4, 28.6, 11, 3.2], [10, 22, 1, 2.8], [10.6, 15.6, 11, 2.5]], [[[2, 20, 3], [6, 19, 6]], [[-5, 10, 2], [-9, 12, 4]]], [-13, 15, -3, 33, -6, 16]),
];
const hedges = [
  growth([[1.8, 0, [-26, -2, 0], [-19, 16, 2], [-4, 29, -1], [11, 27, -3], [22, 13, 1], [26, -2, 0]], [1.4, 3, [-27, 16, -2], [-16, 8, -4], [-4, 11, 4], [8, 21, 4], [17, 33, -3], [25, 30, -4]], [1.2, 5, [-10, -2, -1], [-13, 12, 4], [-6, 24, 5], [-12, 34, 4], [-19, 31, 2]], [1.2, 7, [9, -2, 1], [15, 7, 4], [26, 12, 3]]], [[-19, 32, 3, 3], [-5, 24.6, 7, 3.4], [25, 31, -3, 2.8], [15, 8.6, 6, 2.6]], [[[-4, 28, 0], [-8, 32, 2]], [[8, 21, 4], [12, 18, 7]], [[-17, 14, 2], [-21, 18, 4]], [[18, 20, 0], [23, 24, 2]], [[-12, 24, 4], [-15, 21, 7]], [[24, 6, 1], [28, 9, 3]]], [-31, 31, -3, 38, -8, 11], 1.1),
  growth([[1.7, 1, [-26, -2, 0], [-22, 12, -3], [-10, 26, -3], [3, 33, 3], [14, 24, 4], [11, 15, 3]], [1.6, 4, [26, -2, 0], [21, 14, 2], [8, 19, -2], [-6, 14, -4], [-16, 19, 3], [-25, 28, 3]], [1.2, 6, [-3, -2, 0], [-7, 7, 5], [-19, 7, 3], [-28, 14, 0]], [1.2, 2, [14, -2, -1], [19, 13, -4], [17, 27, -2], [24, 35, 2]]], [[4, 34, 4, 3.4], [-17, 20, 5, 3], [24, 36, 2.6, 2.8], [-8, 8, 7, 2.6]], [[[-9, 25, -2], [-13, 29, 0]], [[20, 12, 2], [24, 15, 4]], [[6, 19, -2], [4, 23, 0]], [[-20, 14, -2], [-25, 18, 0]], [[12, 24, 4], [16, 20, 6]], [[-14, 7, 4], [-17, 3.6, 6]]], [-31, 30, -3, 41, -8, 11], 1.1),
];
/** What closes over her at the end: canes from all round, up and over, as thick with leaves as it can be; and one that comes up to her hand. */
export const BUSH = { high: 37, wide: 18 };
const round1 = (a, r, y) => [sin(a) * r, y, cos(a) * r];
const overhead = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * PI * 2; const h = i % 3; return [1.5, i, round1(a, 15, -1), round1(a + 0.25, 17.6, 11 + h), round1(a + 0.7, 12.6, 25 + 2 * h), round1(a + 1.4, 5 + h, 34 + h), round1(a + 2.6, 4 - h, 31)]; });
const thick = Array.from({ length: 34 }, (_, i) => { const y = 3 + ((i * 7.3) % 29); const a = i * 2.4; const r = 17 * sqrt(max(0.1, 1 - (y / 40) ** 2.4)) + 0.4; return [round1(a, r - 1, y), round1(a + 0.34, r + 2.4, y + (i % 3 ? 4.4 : -3))]; });
const bush = growth(overhead, [], thick, [-23, 23, -2, 41, -23, 23], 0.95);
const sprout = growth([[0.8, 2, [0, -1.4, 0], [0.8, 3, 0.4], [-0.4, 7, 0.4], [0.2, 9.6, 1]]], [], [[[0.6, 4, 0.4], [4.4, 5.6, 1]], [[-0.2, 6.4, 0.4], [-3.6, 8.4, 0]]], [-5, 6, -2, 11.6, -3, 4], 2);
/** One open on the floor, as wide as a table. */
const wide = () => ({ K: 1, box: [-16, 16, -7, 13, -16, 16], blend: 0.1, core: RED[0], shapes: [rose([0, 4.4, 0], 13), ...[0, 1, 2, 3, 4].map((i) => { const a = i * PI * 0.4 + 0.5; return leaf([sin(a) * 7, 0.6, cos(a) * 7], [sin(a) * 15.6, 2, cos(a) * 15.6], [0, 1, 0], 3.4); })], paint: (q) => (q.d > 0 ? 0 : q.tag === 'leaf' ? leafC(q) : roseC(q)) });

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const ONCE = {
  chest, hips, skirts, mantle, head, hood, plait0: plait(0), plait1: plait(1), plait2: plait(2), plait3: plait(3), plait4: plait(4), tuft, bow, string, arrow, bloom: bloom(RED, EMBER), white: bloom(WHITE, null), bud, shut, book,
  hound, muzzle, mandible, forepaw, hindpaw, clump0: clumps[0], clump1: clumps[1], hedge0: hedges[0], hedge1: hedges[1], wide, bush, sprout,
};
const SIDES = { arm, fore, hand, thigh, shin, foot };
let form = null;
export function rosalineForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  list.push(['boughR', () => carveForm(bough()), { twin: 'boughL' }], ['sprigR', () => carveForm(sprig()), { twin: 'sprigL' }]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], ROSALINE_U, list));
}
