import { ell, path } from '../entities/giantForm.js';
import { GLOW } from './horseCrests.js';

/**
 * What each token warhorse wears that no other horse does, for the sculpt (horseForm.js) to put in its place:
 *   ridge(top)          down the crest of the neck, in the neck's own frame (z up it, y out of the crest; top(z) how high that is)
 *   plume()             on the poll, in the head's frame; points come through `hung`
 *   foot(cx, zf, hind)  on the fetlock of a leg whose middle is at (cx, zf)
 *   wing                a pair of their own joint over the quarters, the left one: { box, shapes }
 *   hair                how the hair round the fetlocks is cut: { n locks, y how high it begins }
 *   mane, tail          how those are: { n locks, left the share on that side, long, fall and back how it hangs, thick }, { end, wide }
 *   crown()             on the poll too, but of metal: it goes with the head and does not blow about
 * Lengths are the horse's own centimetres. Every shape brings its paint: paint(F, q, up) a colour (GLOW drawn unlit), F the look's
 * finishes and q the point as the form kit gives it.
 */

const { PI } = Math;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const frac = (v) => v - Math.floor(v);
const h1 = (i, s) => frac(Math.sin(i * 127.1 + s * 311.7) * 43758.5453);
/** A shape with its own paint. */
const own = (s, paint) => Object.assign(s, { tag: 'own', hard: true, paint });
/** From the poll, `up` and `fore` as the horse stands, into the head's own frame: [y, z]. */
const [COS, SIN] = [41 / Math.hypot(46, 41), 46 / Math.hypot(46, 41)];
const hung = (up, fore) => [up * COS + fore * SIN, fore * COS - up * SIN];

/* ------------------------------ Dash: everything on it swept back ------------------------------ */

/**
 * A feather of plate from `pts[0]` to the last: enamel, brighter toward its end, a white quill down it and a lit tip.
 * `r` is half its width; `tone` lets one behind another be the darker.
 */
function feather(pts, r, tone = 0, { tip = 0.84, flat = 0.3, pow = 3.4 } = {}) {
  const vane = path('own', pts, r, 0.5, { flat, hard: true, pow });
  // (Its distances are the flat way across it, or the form kit would take its middle for the depth of something thick.)
  const s = { ...vane, d: (x, y, z) => vane.d(x, y, z) * flat };
  const quill = path('', pts, 0, 0).d;
  return own(s, (F, q) => {
    const { T } = F;
    const t = s.along(q.x, q.y, q.z);
    const mid = quill(q.x, q.y, q.z) / r;
    // The tip is cut slantwise.
    if (t + mid * 0.05 > tip) return T.fin;
    if (mid * r < Math.max(0.95, r * 0.2) && t > 0.08) return 0xffffff;
    if (mid > 0.8 && t > 0.12) return T.steelDeep;
    return F.steel(q.gx ?? q.x, 130, 60, 0.34 + tone + t * 0.42 + (frac(t * 6 - mid * 0.5) < 0.24 ? -0.12 : 0));
  });
}
const dash = {
  hair: { n: 9, y: 19.5 },
  ridge(top) {
    const out = [];
    for (let i = 0; i < 7; i++) {
      const z = 11 + i * 8.6;
      const y = top(z);
      const long = 20 + Math.sin(((i + 0.8) / 7.6) * PI) * 8;
      out.push(feather([[0, y - 3, z + 3], [0, y + 6.4, z - 1], [0, y + 12.4, z - long * 0.5], [0, y + 14.4, z - long]], 4.6, i % 2 ? 0 : 0.12, { flat: 0.32 }));
    }
    return out;
  },
  plume() {
    // A comet: up between the ears, and streaming back over the neck.
    return Array.from({ length: 23 }, (_, i) => {
      const a = i * 2.39996;
      const ring = Math.sqrt((i + 0.5) / 23);
      const [px, pz] = [Math.cos(a) * ring, Math.sin(a) * ring];
      const [tall, long] = [23 - ring * 4 + h1(i, 131) * 4, 33 + h1(i, 132) * 15];
      const at = (x, up, fore) => { const [y, z] = hung(up, fore); return [px * x, y, z]; };
      const s = path('own', [
        at(1, 6.4, 5.4 + pz), at(2.2, tall * 0.68, 7 + pz * 3), at(3.8, tall, -1 + pz * 3), at(5.6, tall + 0.6, -14), at(7, tall * 0.8, -14 - long * 0.5), at(5.4, tall * 0.42, -14 - long),
      ], 1.9, 0.5, { hard: true, pow: 1.8 });
      return own(s, (F, q) => F.T.plume(s.along(q.x, q.y, q.z), h1(i * 5 + Math.floor(q.x * 0.7), 134)));
    });
  },
  foot(cx, zf) {
    // Wings at its heels.
    return [
      feather([[cx + 4.4, 16, zf + 0.6], [cx + 7.2, 23, zf - 5], [cx + 9, 30.4, zf - 10.6], [cx + 9.8, 35, zf - 15.4]], 3.1, 0.12, { flat: 0.4 }),
      feather([[cx + 4.8, 15, zf], [cx + 8, 19, zf - 7], [cx + 10, 23.4, zf - 12.6], [cx + 10.6, 26.4, zf - 17]], 3, 0, { flat: 0.4 }),
      feather([[cx + 5, 14, zf - 0.4], [cx + 8.4, 15, zf - 7], [cx + 10.2, 16.8, zf - 11.6], [cx + 10.8, 18, zf - 15.4]], 2.7, -0.1, { flat: 0.4 }),
      own(ell('own', [cx + 5.4, 16.4, zf + 1], [2, 3.1, 3.1], { hard: true }), (F, q) => (Math.hypot(q.y - 16.4, q.z - zf - 1) < 1.5 ? F.gem : F.T.brass)),
    ];
  },
  wing: {
    box: [12, 38, 118, 176, -124, -44],
    shapes: [
      feather([[20.5, 141, -54], [25.4, 150, -68], [28, 158.6, -90], [28.8, 164, -118]], 6.2, 0.14),
      feather([[21.2, 138, -55], [26.8, 143.6, -71], [29.6, 149, -91], [30.4, 152.4, -111]], 6, 0.05),
      feather([[21.8, 135, -56], [27.8, 137, -72], [30.6, 139.4, -89], [31.4, 141, -104]], 5.6, -0.05),
      feather([[22, 132, -57], [28, 130.6, -71], [30.6, 130, -84], [31.2, 130, -95]], 5, -0.14),
      own(ell('own', [21.6, 138.4, -54], [4.8, 9, 7.2], { hard: true, rot: [0.25, 0, 0] }), (F, q, up) => {
        const r = Math.hypot((q.y - 138.4) / 9, (q.z + 54) / 7.2);
        return r > 0.84 ? 0xffffff | GLOW : r > 0.72 ? F.T.steelDeep : r < 0.24 ? F.gem : r < 0.36 ? F.T.brassHi : F.steel(q.x, 130, 60, 0.6 + up * 0.35);
      }),
    ],
  },
};

/* ------------------------------ Solana: a night horse with the northern lights for hair ------------------------------ */

const solana = {
  hair: { n: 15, y: 26 },
  // Long and loose, over both sides of its plates, most of it on the right.
  mane: { n: 44, left: 0.28, long: 50, fall: 0.86, back: 0.56, thick: 3, over: 2.6 },
  tail: { end: 11, wide: 1.3 },
  ridge: () => [],
  /** The rising sun behind its brow: a half ring on the poll, and seven rays out of it. */
  crown() {
    const at = (a, r, fore) => { const [y, z] = hung(5.6 + Math.cos(a) * r, fore); return [Math.sin(a) * r, y, z]; };
    const rays = Array.from({ length: 7 }, (_, i) => {
      const a = (i - 3) * 0.4;
      const long = [12.4, 16, 21, 25.6, 21, 16, 12.4][i];
      const s = path('own', [at(a, 6, -7.4), at(a, 6 + long * 0.5, -8.4), at(a, 6 + long, -11)], 1.75, 0.5, { hard: true, pow: 1.5 });
      return own(s, (F, q) => {
        const t = s.along(q.x, q.y, q.z);
        return F.T.ray(t, i % 2);
      });
    });
    const ring = path('own', Array.from({ length: 13 }, (_, i) => at((i / 12 - 0.5) * 3.1, 8, -7.4)), 1.7, 1.7, { hard: true });
    return [...rays, own(ring, (F, q, up) => (up > 0.45 ? F.T.trimAt(q.x, 0, 74, true) : F.T.steelDeep))];
  },
  /** ... and its forelock, parted by the horn and falling behind its eyes. */
  plume() {
    const out = [];
    for (const s of [1, -1]) {
      for (let i = 0; i < 6; i++) {
        const [a, b] = [h1(i + (s > 0 ? 0 : 20), 141), h1(i + (s > 0 ? 0 : 20), 142)];
        const at = (x, up, fore) => [s * x, ...hung(up, fore)];
        const lock = path('hair', [at(0.8, 7, -1.5), at(4.4, 11 + b, i * 0.6 - 1), at(9.2, 8.6, i * 0.8 - 1.4), at(12 + a, -2, i * 0.8 - 2), at(12 + a * 2, -17 - b * 9, i * 0.7 - 4 - a * 3)], 1.9, 0.4, { hard: true, pow: 2 });
        out.push(Object.assign(lock, { k: 100 + i + (s > 0 ? 0 : 10) }));
      }
    }
    return out;
  },
};

/* ------------------------------ Klever: crystals grown through its plates ------------------------------ */

/**
 * A six-sided crystal from `a` to its point `b`, `r` through to a face; its faces are lit from inside, each its own shade, and those
 * of its point paler. `hue` puts one beside another a little on in the mark's colours.
 */
function crystal(a, b, r, hue = 0, { point = 0.3, turn = 0.3 } = {}) {
  const v = b.map((c, i) => c - a[i]);
  const len = Math.hypot(...v);
  const u = v.map((c) => c / len);
  const side = Math.abs(u[0]) > 0.8 ? [0, 1, 0] : [1, 0, 0];
  const e1 = side.map((c, i) => c - u[i] * (side[0] * u[0] + side[1] * u[1]));
  const n1 = Math.hypot(...e1);
  e1.forEach((c, i) => { e1[i] = c / n1; });
  const e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
  const faces = [0, 1, 2].map((k) => { const w = turn + (k * PI) / 3; return e1.map((c, i) => c * Math.cos(w) + e2[i] * Math.sin(w)); });
  const at = { t: 0, k: 0, d: 0 };
  const find = (x, y, z) => {
    const p = [x - a[0], y - a[1], z - a[2]];
    at.t = (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / len;
    at.d = -1;
    faces.forEach((f, i) => {
      const s = p[0] * f[0] + p[1] * f[1] + p[2] * f[2];
      const m = Math.abs(s);
      if (m > at.d) Object.assign(at, { d: m, k: s > 0 ? i : i + 3 });
    });
    return at;
  };
  const s = {
    d(x, y, z) {
      const q = find(x, y, z);
      const w = r * (q.t > 1 - point ? Math.max(0, (1 - q.t) / point) : 0.8 + (0.2 * Math.max(0, q.t)) / (1 - point));
      return Math.max((q.d - w) * (q.t > 1 - point ? 0.92 : 1), -q.t * len, (q.t - 1) * len);
    },
    along: (x, y, z) => Math.min(1, Math.max(0, find(x, y, z).t)),
  };
  return own(s, (F, q) => {
    const { t, k } = find(q.x, q.y, q.z);
    return F.T.crystal(t, k, t > 1 - point, hue);
  });
}
const klever = {
  hair: { n: 9, y: 20 },
  ridge(top) {
    // One tall one to each lame of its crinet and small ones round its foot, leaning back.
    const out = [];
    for (let i = 0; i < 6; i++) {
      const z = 9 + i * 10.4;
      const y = top(z);
      const tall = 14 + Math.sin(((i + 0.6) / 6) * PI) * 10;
      const lean = i % 2 ? 1 : -1;
      out.push(crystal([lean * 0.6, y - 3, z + 3], [lean * 2.2, y + tall, z - tall * 0.52], 4, i / 6));
      out.push(crystal([-lean * 2, y - 3, z - 1], [-lean * 6, y + tall * 0.5, z - tall * 0.42], 2.6, i / 6 + 0.25, { turn: 0.8 }));
    }
    return out;
  },
  foot(cx, zf) {
    return [
      crystal([cx + 1.6, 18, zf - 2.4], [cx + 3.6, 27.4, zf - 13.6], 2.2, 0.2),
      crystal([cx - 1.4, 16, zf - 2.4], [cx - 2.4, 20.4, zf - 12.4], 1.8, 0.5),
      crystal([cx + 3.8, 15.4, zf - 1.6], [cx + 9.4, 21, zf - 7.6], 1.7, 0),
    ];
  },
  wing: {
    box: [10, 50, 124, 180, -106, -38],
    shapes: [
      crystal([19, 138, -60], [31, 175, -78], 5.4, 0.1),
      crystal([21, 136, -67], [37, 157, -96], 4.5, 0.4, { turn: 0.7 }),
      crystal([20, 140, -53], [27.4, 162, -54.6], 3.9, 0.6),
      crystal([23.4, 134, -57], [43, 148, -66], 3.7, 0.8, { turn: 0.1 }),
    ],
  },
};

/* ------------------------------ Cronos: a titan's horse, in hexagon shields under a standing crest ------------------------------ */

/** Hair clipped to stand on edge, as on a helmet: `high(z)` how far it stands over `top(z)`, `at` turning a point into [across, up, along]. */
const brush = (from, to, top, high, wide, at = (x, y, z) => [x, y, z]) => {
  const strand = (y, z) => Math.floor((z + (y - top(z)) * 0.3) / 1.5);
  const tall = (y, z) => high(z) * (0.93 + h1(strand(y, z), 151) * 0.14);
  const s = {
    d(x, y, z) {
      const [a, b, c] = at(x, y, z);
      const u = (b - top(c)) / high(c);
      return Math.max(Math.abs(a) - wide * (1.12 - 0.42 * clamp(u, 0, 1)) - h1(strand(b, c), 152) * 0.7, (b - top(c) - tall(b, c)) * 0.8, top(c) - 3 - b, from - c, c - to);
    },
    along: (x, y, z) => { const [, b, c] = at(x, y, z); return clamp((b - top(c)) / high(c), 0, 1); },
  };
  return own(s, (F, q) => { const [, b, c] = at(q.x, q.y, q.z); return F.T.brush(s.along(q.x, q.y, q.z), h1(strand(b, c), 153)); });
};
/** A six-sided shield, `r` to its edge, facing `n` from `c`; its rim, its ring and its boss are the mark's. */
function shield(c, n, r) {
  const len = Math.hypot(...n);
  const w = n.map((v) => v / len);
  // Level along the horse, and up the face.
  const l0 = Math.hypot(w[2], w[0]);
  const u = [-w[2] / l0, 0, w[0] / l0];
  const v = [w[1] * u[2], w[2] * u[0] - w[0] * u[2], -w[1] * u[0]];
  const on = (x, y, z) => {
    const p = [x - c[0], y - c[1], z - c[2]];
    const [a, b] = [Math.abs(p[0] * u[0] + p[1] * u[1] + p[2] * u[2]), Math.abs(p[0] * v[0] + p[1] * v[1] + p[2] * v[2])];
    return [Math.max(b, b * 0.5 + a * 0.866), p[0] * w[0] + p[1] * w[1] + p[2] * w[2]];
  };
  // Dished, with a raised rim and a boss.
  const s = {
    d(x, y, z) {
      const [h, k] = on(x, y, z);
      const face = k - 1.5 - (h > r - 1.8 ? 0.9 : 0) + (h / r) ** 2 * 1.5 - (h < r * 0.3 ? 1.2 : 0);
      return Math.max(h - r, face, -k - 1.6 - (h / r) ** 2 * 1.5);
    },
    along: () => 0,
  };
  return own(s, (F, q, up) => {
    const [h, k] = on(q.x, q.y, q.z);
    if (k < 0) return F.T.steelDeep;
    if (h > r - 1.8) return F.trim(q.x, q.y, q.z, true);
    if (h > r - 2.7) return F.T.steelDeep;
    if (h < r * 0.3) return F.gem;
    if (h < r * 0.42) return F.T.steelDeep;
    if (h < r * 0.42 + 1.1) return F.T.trim;
    return F.steel(q.x, 130, 60, 0.5 + up * 0.35);
  });
}
const cronos = {
  hair: { n: 13, y: 22 },
  mane: { n: 14, left: 0.5, long: 9 },
  ridge: (top) => [brush(3, 66, top, (z) => 9 + 8.5 * Math.sin(clamp(z / 66, 0, 1) ** 0.75 * PI * 0.92), 2.7)],
  /** The same crest carried on over its poll, in an arch between the ears. */
  plume() {
    // Round the poll: along is how far round, up how far out from it.
    const round = (x, y, z) => { const [u, f] = [y * COS - z * SIN - 3, y * SIN + z * COS + 1]; return [x, Math.hypot(u, f), Math.atan2(f, Math.max(u, -20)) * 14]; };
    return [brush(-24, 13, () => 7, (a) => 12.6 + 3.4 * Math.cos(a / 15), 2.5, round)];
  },
  wing: {
    box: [8, 42, 116, 166, -112, -42],
    shapes: [shield([24.4, 146.6, -59], [0.72, 0.72, 0.1], 10.4), shield([27, 142, -76], [0.8, 0.62, -0.12], 8.9), shield([26.4, 135.6, -91], [0.82, 0.5, -0.34], 7.4)],
  },
};

export const REGALIA = { dash, solana, klever, cronos };
