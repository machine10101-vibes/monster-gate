import { carveForm, clamp01, ell, hoop, joinForms, loft, path, toneAt, vnoise } from '../giantForm.js';
import { cloth, fist, lit, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BRASS, PIT, brass, enamel } from './clockPaint.js';

/**
 * A Lost Star-Reader of the Starfall Orrery, carved in pieces over the kit's man. There is a robe, a hood, a pair of slippers, and in all of
 * that nobody: only the sky it was reading, which has come in and stayed. So its face is a globe of night with the stars on it, its hands
 * are night with a star at every joint, and it goes out into stars at the hem. Behind the hood it has its chart, as wide as a shield and
 * turning; in its left hand an astrolabe, hung from the thumb as they are; and its staff is a sextant with the pole star at the top. One
 * unit is READER_U metres; +z is the way it faces, the staff is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const READER_U = 0.034;
export const READER_BONES = { hip: 27, waist: 1.4, neck: [0, 13.4, 0.2], shoulder: [5.2, 10.4, 0], arm: 10, grip: 10.6, wrist: 10.2, leg: [2.5, 0, 0], thigh: 12.6, shin: 12, sole: 2.4 };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const NIGHT = [0x060820, 0x0a0f32, 0x111a48, 0x1a2664, 0x283a84, 0x4056a6];
const VELVET = [0x0a0820, 0x140f36, 0x20184e, 0x32266c, 0x4a3a90];
const VELLUM = [0x5c4326, 0x8f7044, 0xbf9f68, 0xe0c790, 0xf4e4b8];
const INK = 0x1c2c6c;
const RED = 0x9a2c24;
const WOOD = [0x170c08, 0x2c1810, 0x46281a, 0x643c26, 0x875a3a];
/** What there is inside it: the dark, and what is lit there. Neither takes any light from the hall. */
const VOID = 0x05081e | GLOW;
const DEEP = 0x0b1236 | GLOW;
const STARS = [0xffffff, 0xd8e8ff, 0xa4c8ff, 0xffe2a8].map((c) => c | GLOW);

const wave = (v, n = 1) => abs(((((v * n) % 1) + 1) % 1) - 0.5) * 2;
const turn = (a) => a - 2 * PI * Math.round(a / (2 * PI));
/** The same number for the same three, from 0 to 1. */
const chance = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** A star here, if there is one: one in so many places, `s` apart. */
const speck = (x, y, z, one = 0.05, s = 0.55, n = 0) => { const c = chance(floor(x / s) + 71 * n, floor(y / s), floor(z / s)); return c < one ? STARS[floor((c / one) * 4)] : 0; };
/** The sky, where there ought to be somebody. */
const sky = (q, one = 0.05, n = 0) => speck(q.x, q.y, q.z, one, 0.6, n) || (vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 1201 + n) > 0.62 ? DEEP : VOID);
const nightC = (q, more = 0) => cloth(NIGHT, q, more, { base: 0.46, top: 0.22, front: 0.06, fold: 0.24 });
const velvetC = (q, more = 0) => cloth(VELVET, q, more, { base: 0.48, top: 0.3, front: 0.06, fold: 0.26 });
const vellum = (q, more = 0) => toneAt(VELLUM, lit(q, more, { base: 0.76, top: 0.1, front: 0.06, fold: 0.24, mottle: 0.12, size: 1.6 }));
const gold = (q, more = 0) => brass(q, 0.16 + more);
const inward = (q) => q.nx * q.x + q.nz * (q.z + 0.4) < -0.2 * hypot(q.x, q.z);
/** How far (u, v) is from the nearest of the lines between `P`, by twos in `L`; and from the nearest of `P`. */
const threads = (P, L) => (u, v) => {
  let d = 9;
  for (const [i, j] of L) {
    const [[ax, ay], [bx, by]] = [P[i], P[j]];
    const t = clamp01(((u - ax) * (bx - ax) + (v - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
    d = min(d, hypot(u - ax - (bx - ax) * t, v - ay - (by - ay) * t));
  }
  return d;
};
const near = (P, u, v) => { let d = 9; for (const [a, b] of P) d = min(d, hypot(u - a, v - b)); return d; };
const H = { hard: true };
const K = 1.8;
const FINE = 2.3;

/* ------------------------------------------------------------ its body ------------------------------------------------------------ */

const TRUNK = loft('robe', 'y', [[-2.6, 0, 0, 3.5, 2.6, 2.6], [1, 0, 0, 3.2, 2.4, 2.5], [5, 0, 0, 3.9, 2.9, 2.9], [9, 0, 0, 4.8, 3.1, 3.1], [11.6, 0, 0, 4.4, 2.6, 2.7], [13.4, 0, 0.2, 2.5, 2, 2.2]]);
/** The cape over its shoulders, cut in seven long points, with a star on each. */
const CAPE = loft('cape', 'y', [[2, 0, 0.1, 6.6, 4.6, 4.3], [7, 0, 0.1, 7, 4.6, 4.2], [10.4, 0, 0.1, 6.7, 4.1, 3.7], [12.6, 0, 0.2, 4.8, 3.5, 3.1], [14.4, 0, 0.3, 3.2, 3, 2.7]]);
const POINTS = 9;
const capeEnd = (a) => 4.4 + 4.2 * wave(a + PI / POINTS, POINTS / (2 * PI)) ** 0.8;
const PANEL = 2.5;
const chest = () => ({
  K, box: [-8, 8, -3, 15.4, -7, 6.4], blend: 0.6, shell: 0.3, core: NIGHT[0],
  shapes: [
    worked(TRUNK, (x, y, z) => 0.16 * sin(atan2(x, z) * 9)),
    { tag: 'cape', hard: true, d: (x, y, z) => max(abs(worked(CAPE, (a, b, c) => 0.18 * sin(atan2(a, c) * POINTS * 2) * clamp01((12 - b) / 4)).d(x, y, z)) - 0.42, capeEnd(atan2(x, z)) - y, y - 14.4) },
    { tag: 'chart', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.5) - 0.4, abs(x) - PANEL, abs(y - 5) - 7, -z) },
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.8) - 0.5, abs(y - 0.5) - 1.1) },
    // The collar the hood turns in, and the bracket at its back.
    hoop('gold', [0, 14.2, 0.3], 2.9, 0.5, 'y', H), ell('dark', [0, 13.8, 0.2], [2.6, 1.8, 2.4], H),
    ell('sun', [0, 0.5, 3.9], [1.7, 1.7, 0.6], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gold') return gold(q);
    if (tag === 'dark') return sky(q);
    if (tag === 'sun') { const r = hypot(x, y - 0.5); return r < 0.8 ? STARS[0] : wave(atan2(x, y - 0.5), 4 / PI) > 0.4 || r < 1.2 ? BRASS[5] : BRASS[2]; }
    if (tag === 'belt') return abs(y - 0.5) > 0.7 ? gold(q) : wave(atan2(x, z), 7 / PI) < 0.3 ? BRASS[4] : enamel(q, 0.1);
    if (tag === 'chart') return drawn(q, PANEL - abs(x));
    if (tag === 'cape') {
      const e = y - capeEnd(atan2(x, z));
      if (inward(q) && y < 11) return VELVET[0];
      if (e < 0.75) return gold(q);
      if (e < 1.3) return VELVET[0];
      return speck(x, y, z, 0.02, 0.6, 3) || velvetC(q, 0.1);
    }
    return nightC(q, 0.04);
  },
});
/** The chart down the front of it, `w` in from the edge: one figure under another, ruled off in red. */
const FIGURE = [[-1.2, 1.2], [0.2, 2.2], [1.3, 3.4], [0.1, 4.6], [-1.1, 5.7], [1.1, 6.2]];
const FIG_LINES = threads(FIGURE, [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5]]);
function drawn(q, w) {
  if (w < 0.55) return gold(q, -0.1);
  const n = floor(-q.y / 7.4);
  const v = -q.y - n * 7.4;
  const u = q.x * (n % 2 ? -1 : 1);
  if (v < 0.5) return RED;
  if (near(FIGURE, u, v) < 0.42) return BRASS[5];
  if (FIG_LINES(u, v) < 0.24) return INK;
  return vellum(q);
}

const hips = () => ({
  K, box: [-5, 5, -5, 2, -4.6, 4.6], blend: 0.7, core: NIGHT[0],
  shapes: [loft('robe', 'y', [[-4.6, 0, 0, 3.9, 3, 3.2], [-1, 0, 0, 3.7, 2.8, 2.8], [1.6, 0, 0, 3.3, 2.5, 2.6]])],
  paint: (q) => (q.d > 0 ? 0 : nightC(q, -0.2)),
});

/** To the floor in folds, longer behind; and there it leaves off being cloth. */
const HEM = -25.4;
const BELL = loft('robe', 'y', [[HEM - 1, 0, -1.6, 8.4, 6.6, 10], [-18, 0, -0.8, 6.8, 5.4, 6.8], [-9, 0, -0.1, 5.2, 4.3, 4.7], [-2.6, 0, 0, 4.2, 3.5, 3.5], [0.8, 0, 0, 3.7, 2.8, 2.9]]);
const PLEATS = 11;
const HUNG = worked(BELL, (x, y, z) => (0.62 * sin(atan2(x, z) * PLEATS) + 0.2 * sin(atan2(x, z) * 4 + 1)) * clamp01(-y / 14));
const hemAt = (x, z) => HEM + 1.2 * wave(atan2(x, z), 9 / PI) * (0.3 + vnoise(atan2(x, z) * 3, 1, 2, 1203));
const panel = (y) => PANEL - y * 0.04;
/** The Archer, across the back of it, in silver thread. */
const ARCHER = [[-0.4, -4.2], [0.6, -7], [-1.8, -8], [3.6, -6.6], [-4.4, -10], [5, -9.4], [4.4, -12.6], [0.4, -11.4], [-2, -15.4], [2.4, -15.8], [-2.6, -18.6], [3.2, -19]];
const ARCHED = threads(ARCHER, [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [5, 6], [3, 6], [1, 7], [7, 8], [7, 9], [8, 10], [9, 11]]);
const skirts = () => ({
  K: 1.7, box: [-10, 10, HEM - 0.4, 1.2, -12.6, 8.8], blend: 0.2, core: DEEP,
  shapes: [
    { tag: 'robe', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) + 0.3) - 0.74, y - 0.7, hemAt(x, z) - y) },
    { tag: 'chart', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 0.95) - 0.42, abs(x) - panel(y), y - 0.4, -19.6 + 0.6 * abs(x) - y, -z) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'chart') return drawn(q, min(panel(y) - abs(x), (y + 19.6 - 0.6 * abs(x)) * 0.9));
    if (inward(q)) return sky(q, 0.03);
    const a = atan2(x, z);
    // It wears through from the bottom up, first between the folds.
    const worn = -y - 17.4 - 2.4 * vnoise(a * 4, y * 0.3, 1, 1205) + 0.9 * sin(a * PLEATS);
    if (worn > 3) return sky(q, 0.1);
    if (worn > 0) return speck(x, y, z, 0.07, 0.6, 1) || (vnoise(a * 9, y * 0.8, 2, 1206) * 3 < worn ? VOID : nightC(q, -0.24));
    if (z < 0) {
      const u = turn(a - PI) * hypot(x, z) * 0.92;
      if (near(ARCHER, u, y) < 0.62) return STARS[0];
      if (ARCHED(u, y) < 0.3) return 0x9fb2dc;
    }
    return nightC(q, 0.12 * sin(a * PLEATS) + 0.06);
  },
});

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

const OUT = ell('hood', [0, 5.2, -0.3], [4.9, 5.7, 5.1]);
const INN = ell('hood', [0, 5.2, 0.2], [4, 4.8, 4.5]);
/** How far outside the opening of it (x, y) is. */
const mouth = (x, y) => (hypot(x / 3.5, (y - 5) / 4.4) - 1) * 3.8;
/** The globe of stars in it, about the middle of the hood. */
export const GLOBE_AT = [0, 5.1, 0.3];
export const GLOBE = 3.9;
const head = () => ({
  K: 2.1, box: [-6, 6, -2.4, 14.4, -6.8, 6.4], blend: 0.5, core: VELVET[0],
  shapes: [
    { tag: 'hood', d: (x, y, z) => max(min(worked(OUT, (a, b, c) => 0.16 * sin(atan2(a, c) * 7 + b * 0.3)).d(x, y, z), COWL.d(x, y, z), PEAK.d(x, y, z)), -INN.d(x, y, z), -max(mouth(x, y), 0.4 - z), 0.7 - hypot(x / 1.6, (y + 1) * 0.9, z / 1.6)) },
    { tag: 'rim', hard: true, d: (x, y, z) => max(abs(mouth(x, y) - 0.45) - 0.55, abs(OUT.d(x, y, z) - 0.05) - 0.7, 0.4 - z) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'rim') return abs(mouth(x, y) - 0.45) < 0.24 ? BRASS[2] : gold(q);
    if (INN.d(x, y, z) < 0.5 || (mouth(x, y) < 0.1 && z > 0.4)) return VOID;
    if (abs(abs(x) - 0.1) < 0.4 && y > 9.4) return gold(q, -0.1);
    return speck(x, y, z, 0.014, 0.6, 5) || velvetC(q, 0.12);
  },
});
const PEAK = path('hood', [[0, 9, -0.6], [0, 11.6, -1.2], [0, 13.4, -2.6]], 3, 0.5);
const COWL = loft('hood', 'y', [[-1.8, 0, 0.1, 3.9, 3.7, 3.4], [0.6, 0, 0, 4.3, 3.9, 4], [3, 0, -0.2, 4.6, 4.2, 4.6]]);

/** The sky it has for a face: a ball of dark with the stars on it, and the river of small ones that goes round it. */
const globe = () => ({
  K: 2.6, box: [-4.2, 4.2, -4.2, 4.2, -4.2, 4.2], core: VOID,
  shapes: [ell('sky', [0, 0, 0], [GLOBE, GLOBE, GLOBE], H)],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const river = abs((x * 0.5 + y * 0.74 - z * 0.45) / GLOBE + 0.18 * sin(atan2(x, z) * 3));
    const s = speck(x, y, z, river < 0.2 ? 0.12 : 0.035, 0.42, 9);
    if (s) return s;
    return river < 0.13 + 0.1 * vnoise(x, y, z, 1207) ? 0x1b2a66 | GLOW : river < 0.28 ? DEEP : VOID;
  },
});

/** The chart behind its head: [how far across, where its middle is on the hood]. */
export const CHART = { r: 9.6, at: [0, 8.4, -5.7] };
const WAY = [1.5, 1.1, 4.7];
const PLOT = [[-2.6, 6.4], [-0.2, 7.6], [2.2, 6.8], [4.8, 4.8], [6.2, 1.8], [-5.4, 4.2], [-7, 1], [-6.6, -2.4], [-4.4, -4.8], [-1.4, -6.8], [1.8, -6.6], [4.6, -4.4], [6.8, -1.8], [-2.2, 3], [3, 2.6], [2.4, -3], [-3, -1.6]];
const PLOTTED = threads(PLOT, [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [9, 10], [10, 11], [11, 12], [0, 13], [3, 14], [8, 16], [10, 15]]);
const chart = () => ({
  K: 2, box: [-11.4, 11.4, -11.4, 11.4, -1.2, 1.2], core: VELLUM[1],
  shapes: [
    { tag: 'leaf', hard: true, d: (x, y, z) => max(hypot(x, y) - CHART.r + 0.6, abs(z) - 0.42) },
    { tag: 'gold', hard: true, d: (x, y, z) => max(abs(hypot(x, y) - CHART.r) - 0.62, abs(z) - 0.74) },
    // A tooth for every other hour of it, and a longer one for each quarter.
    { tag: 'ray', hard: true, d(x, y, z) { const a = atan2(x, y); const n = Math.round(a / (PI / 6)); const b = a - n * (PI / 6); const r = hypot(x, y); const far = CHART.r + (n % 3 ? 1.2 : 1.8); return max(abs(b) * r - 0.75 * (far - r) / 1.2 - 0.1, CHART.r - r, r - far, abs(z) - 0.42); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ray') return BRASS[4];
    const r = hypot(x, y);
    if (tag === 'gold') return abs(z) > 0.6 && abs(r - CHART.r) < 0.34 && wave(atan2(x, y), 12 / PI) < 0.34 ? BRASS[0] : gold(q);
    // Behind, dark, with one great star on it.
    if (z < 0) { const a = atan2(x, y); const k = 7.4 * max(0.2, (1 - 1.5 * wave(a + PI / 4, 2 / PI)) ** 1, (0.62 * (1 - 1.6 * wave(a, 2 / PI)))); return r < k ? (turn(a * 4) > 0 ? BRASS[4] : BRASS[2]) : speck(x, y, 0, 0.05, 0.6, 11) || enamel(q, -0.1); }
    if (near(PLOT, x, y) < 0.5) return BRASS[4];
    if (PLOTTED(x, y) < 0.22) return INK;
    // The rings of it, and the way the sun goes.
    if (abs(hypot(x - WAY[0], y - WAY[1]) - WAY[2]) < 0.3) return RED;
    if (abs(r - 8.1) < 0.24 || abs(r - 5.4) < 0.2) return INK;
    if (r > 8.1 && wave(atan2(x, y), 6 / PI) < 0.16) return INK;
    return vellum(q, r > 8.1 ? -0.14 : 0);
  },
});

/* ------------------------------------------------------------ its arms ------------------------------------------------------------ */

const arm = (s) => () => ({
  K, box: [-3.2, 3.2, -11, 3, -3.2, 3.2], blend: 0.8, shell: 0.3, core: NIGHT[0],
  shapes: [worked(loft('robe', 'y', [[-10.2, 0, 0, 1.75, 1.85, 1.85], [-6, 0, 0, 1.75, 1.85, 1.85], [-2, s * 0.1, 0, 2, 2.1, 2.1], [1, 0, 0, 1.9, 1.9, 1.9], [2.2, 0, 0, 1.1, 1.3, 1.3]]), (x, y, z) => 0.16 * sin(atan2(x, z) * 5 + y * 0.5))],
  paint: (q) => (q.d > 0 ? 0 : nightC(q, 0.04)),
});
/** Buttoned to the wrist, and after that there is nobody in it. */
const fore = () => () => ({
  K: 2, box: [-2.4, 2.4, -11, 2, -2.4, 2.4], blend: 0.4, shell: 0.3, core: VELVET[0],
  shapes: [
    loft('sleeve', 'y', [[-8.6, 0, 0, 1.15, 1.25, 1.25], [-4, 0, 0, 1.35, 1.45, 1.45], [0.8, 0, 0, 1.6, 1.7, 1.7]]), hoop('gold', [0, -8.4, 0], 1.25, 0.42, 'y', { h: 1.1, hard: true }),
    loft('sky', 'y', [[-10.4, 0, 0, 0.75, 0.85, 0.85], [-8, 0, 0, 0.85, 0.95, 0.95]], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sky' ? sky(q) : q.tag === 'gold' ? gold(q) : abs(q.x) < 0.5 && q.z < 0 && wave(q.y, 0.6) < 0.4 ? BRASS[4] : velvetC(q, 0.16)),
});
/** A sleeve to its knees, cut open down the front of it, that hangs from the elbow whichever way it points. */
const SLEEVE = 15;
const FALL = loft('robe', 'y', [[-SLEEVE - 1, 0, -2.4, 3.2, 2, 3.6], [-8, 0, -1.4, 3, 2.3, 3.3], [-3, 0, -0.4, 2.4, 2.1, 2.4], [0.6, 0, 0, 1.95, 2, 2], [1.8, 0, 0, 1.4, 1.5, 1.5]]);
const FALLS = worked(FALL, (a, b, c) => 0.24 * sin(atan2(a, c) * 6) * clamp01(-b / 6));
const sleeveEnd = (x, z) => -SLEEVE + 1.1 * max(0, z + 4.6) + 0.5 * abs(x);
const sleeve = () => ({
  K, box: [-4.4, 4.4, -SLEEVE - 0.6, 2.2, -6.8, 3.6], blend: 0.2, core: DEEP,
  shapes: [{ tag: 'robe', hard: true, d: (x, y, z) => max(abs(FALLS.d(x, y, z) + 0.3) - 0.74, y - 1.4, sleeveEnd(x, z) - y, z > 0.4 && y < -1.6 ? 1.1 - abs(x) : -9) }],
  paint(q) {
    if (q.d > 0) return 0;
    const v = q.y - sleeveEnd(q.x, q.z);
    if (inward(q)) return sky(q, 0.08, 2);
    if (v < 0.9 || (q.z > 0.4 && q.y < -1.2 && abs(q.x) < 1.9)) return gold(q, -0.04);
    return v < 1.5 ? NIGHT[0] : nightC(q, 0.1 * sin(atan2(q.x, q.z) * 6) + 0.06);
  },
});
/** Its hands are the dark, with a star at the end of every finger. */
const handC = (q) => {
  if (q.d > 0) return 0;
  const t = q.shape.along?.(q.x, q.y, q.z);
  if (t != null && q.tag === 'finger') return t > 0.9 ? STARS[0] : t > 0.74 ? 0x2a4488 | GLOW : abs(t - 0.4) < 0.06 ? 0x3a5aa8 | GLOW : VOID;
  return sky(q, 0.03, 4);
};
const handR = () => ({ K: FINE, box: [-2.6, 2.6, -2.8, 2.4, -2.8, 2.8], blend: 0.5, core: VOID, shapes: fist(1, 0.8), paint: (q) => (q.d > 0 ? 0 : speck(q.x, q.y, q.z, 0.05, 0.6, 6) || DEEP) });
/** The left is open and long. Its palm looks along -x, toward it. */
const handL = () => ({
  K: FINE, box: [-3.4, 3.4, -8, 2, -3.4, 3.8], blend: 0.6, core: VOID,
  shapes: [
    path('sky', [[0, 1.6, 0], [0, 0, 0]], 0.75, 0.85), ell('sky', [0, -1.2, 0], [0.7, 1.6, 1.2]),
    ...[-0.95, 0, 0.95].map((z) => path('finger', [[0, -2.2, z * 0.95], [0.1, -4.2, z * 1.45], [0.8, -6, z * 1.9], [1.5, -7 + abs(z) * 0.5, z * 2]], 0.46, 0.34, H)),
    path('finger', [[0.1, -0.6, 1], [0.6, -1.9, 2.3], [1.4, -3.2, 2.9]], 0.48, 0.34, H),
  ],
  paint: handC,
});

const thigh = () => () => ({ K: 1.5, box: [-3, 3, -13.6, 2.4, -3, 3], blend: 0.8, core: NIGHT[0], shapes: [loft('cloth', 'y', [[-12.8, 0, 0, 1.5, 1.6, 1.6], [-6, 0, 0, 1.8, 1.9, 1.9], [1, 0, 0, 2.1, 2.2, 2.2]])], paint: (q) => (q.d > 0 ? 0 : sky(q, 0.02)) });
const shin = () => () => ({ K: 1.6, box: [-2.6, 2.6, -12.8, 2, -2.6, 2.6], blend: 0.8, core: NIGHT[0], shapes: [loft('cloth', 'y', [[-12, 0, 0, 1.05, 1.1, 1.2], [-6, 0, 0, 1.3, 1.3, 1.6], [0.8, 0, 0, 1.5, 1.6, 1.5]])], paint: (q) => (q.d > 0 ? 0 : sky(q, 0.03)) });
/** A slipper with its toe turned up, and a bead on that. */
const foot = () => () => ({
  K: 2.1, box: [-2.2, 2.2, -2.6, 2, -2.8, 7.4], blend: 0.5, core: VELVET[0],
  shapes: [
    path('slip', [[0, 0.6, -0.6], [0, -0.8, -0.4]], 1.25, 1.5), path('slip', [[0, -1.2, -1.1], [0, -1.2, 1.8], [0, -1.1, 4]], 1.3, 0.8), path('slip', [[0, -1.2, 3.6], [0, -0.8, 5.4], [0, 0.4, 6.4]], 0.8, 0.4), ell('gold', [0, 0.9, 6.5], [0.55, 0.55, 0.55], H),
    { tag: 'sole', hard: true, d: (x, y, z) => max(abs(y + 2.1) - 0.3, hypot(x / 1.45, (z - 0.9) / 3.6) - 1) },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'gold' ? gold(q) : q.tag === 'sole' ? PIT : q.y > 0.2 && q.z < 2 ? gold(q, -0.06) : velvetC(q, 0.2)),
});

/* ------------------------------------------------------------ what it carries ------------------------------------------------------------ */

/** The staff, from its fist: the foot of it, the star at the top, and how far below that the scale is. */
export const STAFF = { foot: -24, star: 31, arc: 12.4, wide: 0.74 };
const staff = () => ({
  K: 2, box: [-10, 10, STAFF.foot - 0.6, STAFF.star + 1.4, -2, 2], blend: 0.2, core: WOOD[0],
  shapes: [
    path('wood', [[0, STAFF.foot + 2, 0], [0, 0, 0], [0, STAFF.star - 1.6, 0]], 0.82, 0.62, H),
    // Shod and ringed in brass; velvet where it holds it.
    path('gold', [[0, STAFF.foot + 2.4, 0], [0, STAFF.foot, 0]], 0.95, 0.4, H), ...[-15, -5, 5, 17].map((y) => hoop('gold', [0, y, 0], 0.72, 0.44, 'y', { h: 0.8, hard: true })), { tag: 'velvet', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.12 - 0.1 * sin(y * 4), abs(y) - 4.2) },
    // The scale: a sixth of a circle about the star, on two arms from it.
    { tag: 'scale', hard: true, d(x, y, z) { const v = STAFF.star - y; const r = hypot(x, v); return max(abs(r - STAFF.arc) - 1.05, abs(atan2(x, v)) - STAFF.wide, abs(z) - 0.5); } },
    ...[-1, 1].map((s) => path('gold', [[0, STAFF.star - 1.4, 0], [s * sin(STAFF.wide) * STAFF.arc * 0.98, STAFF.star - cos(STAFF.wide) * STAFF.arc * 0.98, 0]], 0.42, 0.55, H)),
    ...[-1, 1].map((s) => ell('gold', [s * sin(STAFF.wide) * (STAFF.arc + 0.5), STAFF.star - cos(STAFF.wide) * (STAFF.arc + 0.5), 0], [1.05, 1.05, 0.95], H)), ...[-1, 1].map((s) => path('gold', [[0, 14, 0], [s * 2.4, 15.6, 0], [s * 3.4, 18.6, 0]], 0.5, 0.36, H)),
    hoop('gold', [0, STAFF.star, 0], 2, 0.42, 'z', H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'velvet') return wave(y * 0.8 + atan2(x, z) / 6.28) < 0.3 ? BRASS[3] : velvetC(q, 0.2);
    if (tag === 'scale') {
      const r = hypot(x, STAFF.star - y);
      const a = atan2(x, STAFF.star - y);
      if (abs(r - STAFF.arc) > 0.66 || abs(z) < 0.3) return gold(q);
      return wave(a, 15) < 0.34 && (r > STAFF.arc || wave(a, 7.5) < 0.2) ? INK : VELLUM[4];
    }
    if (tag === 'gold') return gold(q);
    return toneAt(WOOD, lit(q, wave(atan2(x, z) * 0.5 + y * 0.03) < 0.24 ? -0.24 : 0.06));
  },
});
/** The arm that is read off it: hung at the star, down past the scale. */
const rule = () => ({
  K: 2.2, box: [-1.6, 1.6, -15.4, 1.6, 0.2, 2], core: BRASS[1],
  shapes: [
    path('gold', [[0, 0, 1.05], [0, -14, 1.05]], 0.44, 0.36, H), hoop('gold', [0, -12.4, 1.1], 0.95, 0.36, 'z', H), path('gold', [[0, -13.6, 1.05], [0, -15, 1.05]], 0.7, 0.14, H), ell('gold', [0, 0, 1.05], [1, 1, 0.55], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : gold(q, 0.06)),
});
/** A star with a long point each way, `r` to the end of one. */
const spike = (x, y, z, r) => {
  const [a, b, c] = [abs(x), abs(y), abs(z)];
  const way = (u, v, w) => max(hypot(v, w) - 0.3 * r * max(0, 1 - u / r), u - r);
  return min(way(a, b, c), way(b, c, a), way(c, a, b), hypot(a, b, c) - 0.36 * r);
};
const pole = () => ({
  K: 2.6, box: [-3.4, 3.4, -3.4, 3.4, -3.4, 3.4], core: STARS[0],
  shapes: [{ tag: 'star', hard: true, d: (x, y, z) => spike(x, y, z, 3.1) }],
  paint: (q) => { if (q.d > 0) return 0; const r = hypot(q.x, q.y, q.z); return STARS[r < 1.5 ? 0 : r < 2.3 ? 1 : 2]; },
});
/** One of the stars that go about in it. */
const mote = () => ({
  K: 3.4, box: [-1.5, 1.5, -1.5, 1.5, -1.5, 1.5], core: STARS[0],
  shapes: [{ tag: 'star', hard: true, d: (x, y, z) => spike(x, y, z, 1.3) }],
  paint: (q) => (q.d > 0 ? 0 : STARS[hypot(q.x, q.y, q.z) < 0.7 ? 0 : 1]),
});
/** The line that is drawn from one to another, one unit of it. */
const thread = () => ({ K: 5, box: [-0.4, 0.4, -0.1, 1.1, -0.4, 0.4], core: STARS[2], shapes: [{ tag: 'thread', hard: true, d: (x, y, z) => max(abs(x) - 0.2, abs(z) - 0.2, -y, y - 1) }], paint: (q) => (q.d > 0 ? 0 : 0x5a86d8 | GLOW) });

/** The astrolabe, from the ring it hangs by: how far down its middle is, and how big. */
export const ASTRO = { mid: -7.4, r: 4.3 };
const astro = () => ({
  K: 2.5, box: [-5.2, 5.2, ASTRO.mid - ASTRO.r - 0.6, 1.4, -1.2, 1.2], blend: 0.2, core: BRASS[1],
  shapes: [
    hoop('gold', [0, 0, 0], 1.25, 0.3, 'z', H), path('gold', [[0, -1.3, 0], [0, -2.4, 0]], 0.5, 0.6, H), hoop('gold', [0, -2.2, 0], 0.85, 0.32, 'z', H),
    { tag: 'plate', hard: true, d: (x, y, z) => max(hypot(x, y - ASTRO.mid) - ASTRO.r + 0.5, abs(z) - 0.36) }, { tag: 'limb', hard: true, d: (x, y, z) => max(abs(hypot(x, y - ASTRO.mid) - ASTRO.r + 0.3) - 0.62, abs(z) - 0.62) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const v = y - ASTRO.mid;
    if (tag === 'limb') return abs(z) > 0.5 && wave(atan2(x, v), 12 / PI) < 0.36 ? BRASS[0] : gold(q);
    if (tag === 'plate') return abs(hypot(x, v - 1) - 2.2) < 0.16 || abs(hypot(x, v + 6) - 5.6) < 0.16 || abs(hypot(x, v + 9) - 10) < 0.16 ? BRASS[4] : enamel(q, 0.1);
    return gold(q);
  },
});
/** The net of stars over it, that turns: a ring and a ring off the middle of that, and a flame for every star it knows. */
const rete = () => ({
  K: 2.6, box: [-4, 4, -4, 4, 0.2, 1.7], core: BRASS[1],
  shapes: [
    { tag: 'gold', hard: true, d: (x, y, z) => max(min(abs(hypot(x, y) - 3) - 0.32, abs(hypot(x, y - 1.1) - 1.6) - 0.3, max(abs(x) - 0.26, abs(y) - 3)), abs(z - 0.9) - 0.32) }, ell('gold', [0, 0, 0.95], [0.75, 0.75, 0.6], H),
    ...[[0.7, 2.2, 1.7], [2.4, 2.3, 1.4], [3.7, 2.2, 1.6], [5.2, 2.3, 1.5]].map(([a, r, l]) => path('gold', [[sin(a) * 2.9, cos(a) * 2.9, 0.9], [sin(a + 0.2) * (2.9 - l * 0.6), cos(a + 0.2) * (2.9 - l * 0.6), 0.95], [sin(a) * (2.9 - l) * 1.05, cos(a) * (2.9 - l) * 1.05, 0.95]], 0.42, 0.2, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : hypot(q.x, q.y) < 0.5 ? STARS[0] : gold(q, 0.08)),
});

/** What it has read, rolled up across the small of its back; and the one that has come undone. */
const scrolls = () => ({
  K: 2, box: [-8, 8, -3, 3.6, -3.4, 2.4], blend: 0.1, core: VELLUM[0],
  shapes: [
    path('roll', [[-6.4, -0.5, -0.2], [6.6, 0.5, -0.2]], 1.15, 1.15, H), path('roll', [[-5.4, 1.5, 0], [5.6, 1.1, 0]], 1, 1, H), path('roll', [[-6.6, 0.3, -1.8], [5, -0.7, -1.8]], 1.05, 1.05, H),
    ...[-3.4, 3.4].map((x) => ({ tag: 'strap', hard: true, d: (a, y, z) => max(abs(a - x) - 0.5, hypot((y - 0.4) / 2.7, (z + 0.6) / 2.3) - 1) })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'strap') return abs(q.x) > 3.7 || abs(q.x) < 3.1 ? VELVET[1] : VELVET[3];
    const t = q.shape.along(q.x, q.y, q.z);
    if (t < 0.03 || t > 0.97) return wave(hypot(q.y, q.z + 0.8), 1.4) < 0.4 ? VELLUM[1] : VELLUM[3];
    return t < 0.1 || t > 0.9 ? RED : vellum(q, 0.04);
  },
});
export const RIBBON = 17;
const ribbon = () => ({
  K: 1.9, box: [-2.4, 2.4, -RIBBON - 1.6, 0.8, -2.4, 2.4], core: VELLUM[1],
  shapes: [
    { tag: 'leaf', hard: true, d: (x, y, z) => max(abs(z - 0.35 * sin(y * 0.42)) - 0.4, abs(x) - 1.9, y - 0.4, -RIBBON - y) },
    // Its end has curled up again.
    { tag: 'curl', hard: true, d: (x, y, z) => max(hypot(y + RIBBON, z + 0.5) - 1.1, abs(x) - 1.9) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'curl') return abs(q.x) > 1.5 ? RED : vellum(q, 0);
    return drawn(q, 1.9 - abs(q.x) + 0.3);
  },
});

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, head, globe, chart, handL, handR, staff, rule, pole, mote, thread, astro, rete, scrolls, ribbon, sleeve };
const SIDES = { arm, fore, thigh, shin, foot };
let form = null;
export function starReaderForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], READER_U, list));
}
