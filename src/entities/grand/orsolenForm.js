import { hash3 } from '../../engine/voxel.js';
import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, less, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { cloth, cut, fist, hide, lit, metal, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { helix, wheel } from './clockPaint.js';

/**
 * Orsolen, the Mad Starwright of the Starfall Orrery, carved in pieces over the kit's man: a very old elf, who was tall once and is bent now.
 * Midnight velvet, with the constellations sewn on it in brass as far as he got and chalked from there on; a toothed wheel for a collar;
 * half a globe of the night on either shoulder, with rings to it that worlds ride on; spectacles of five lenses, three of them on arms of their
 * own, and behind them two eyes that are not the same size; hair in every direction, and a beard in two, with a wheel in it that it caught once.
 * He has the Armillary in the one hand and the Master Spanner in the other, plans on his back, and whatever he is in the middle of goes round
 * him on nothing. One unit is ORSOLEN_U metres; +z is the way he faces, and the staff's hand is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const TAU = PI * 2;
export const ORSOLEN_U = 0.042;
export const ORSOLEN_BONES = { hip: 27, waist: 1.4, neck: [0, 13.2, 2.4], shoulder: [6.2, 11.2, 0], arm: 10, grip: 10.4, wrist: 10.4, leg: [2.8, 0, 0], thigh: 12.6, shin: 11.6, sole: 2.8 };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const glow = (list) => list.map((c) => c | GLOW);
const VELVET = [0x0a1034, 0x131e58, 0x1d2d7c, 0x2a41a2, 0x3f5cc4, 0x6a88e6];
const LINING = [0x3a0812, 0x64101e, 0x92202c, 0xbc3a3c];
const BRASS = [0x261000, 0x522400, 0x844000, 0xb46602, 0xe0900a, 0xffcc40];
const COPPER = [0x2c0c06, 0x5a1c0e, 0x8a3418, 0xb85428, 0xe07c42, 0xffb078];
const STEEL = [0x0c1220, 0x1e2a40, 0x34486a, 0x547094, 0x84a2c2, 0xd0e4f4];
const HIDE = [0x261008, 0x44200e, 0x683616, 0x8c5024, 0xae7038, 0xcc9456];
const WOOD = [0x1a0c06, 0x341a0a, 0x54300f, 0x784818, 0x9c6426, 0xc0863e];
const HAIR = [0x5a5e74, 0x8c90a4, 0xbabeca, 0xe0e2e6, 0xfcfaf4];
const SKIN = [0x5a2c28, 0x8c5246, 0xb87a66, 0xd8a288, 0xeec2a8, 0xfadcc6];
const PAPER = [0x8a7448, 0xc4ac78, 0xe6d6aa, 0xf8eed0];
const HOSE = [0x7c7464, 0xb4aa94, 0xdcd4bc, 0xf6f0dc];
const NIGHT = [0x040822, 0x0a1240, 0x122066, 0x20368e, 0x3a58bc];
const SEA = [0x0a3a4c, 0x10606c, 0x1c8a88, 0x46b4a4];
const RED = [0x3c0610, 0x700c1a, 0xa41826, 0xd03234, 0xf0645a];
const CHALK = 0xe8ecf4;
export const SUN = glow([0xffffff, 0xfff4c0, 0xffd860, 0xffa828, 0xe87010]);
export const STAR = glow([0xffffff, 0xd4ecff, 0x9accff, 0x5c9cf0]);
const H = { hard: true };

const wrap = (v, n) => ((v % n) + n) % n;
const wave = (v) => abs(wrap(v, 1) - 0.5) * 2;
const rnd = (a, b, s) => hash3(a, b, s * 7 + 3, 131);
/** (Where the light falls straight on it brass goes to cream: it is kept down there.) */
const brass = (q, more = 0) => metal(BRASS, q, more - 0.3 * max(0, q.ny - 0.45));
const copper = (q, more = 0) => metal(COPPER, q, more - 0.2 * max(0, q.ny - 0.45));
const steel = (q, more = 0) => metal(STEEL, q, more);
const red = (q, more = 0) => toneAt(RED, lit(q, more, { base: 0.5, top: 0.26, fold: 0.34, mottle: 0.06 }));
const night = (q, more = 0) => toneAt(NIGHT, lit(q, more, { base: 0.5, top: 0.3, fold: 0.3, mottle: 0.08, size: 3 }));
const velvet = (q, more = 0) => cloth(VELVET, q, more);
const leather = (q, more = 0) => hide(HIDE, q, more);
const wood = (q, more = 0) => toneAt(WOOD, lit(q, more + (vnoise(q.x * 2, q.y * 0.3, q.z * 2, 64) - 0.5) * 0.4));
/** Hair combed along `u`, the same number all down a strand. */
const hair = (q, u, more = 0) => toneAt(HAIR, lit(q, more + 0.2 * sin(u) + 0.08 * sin(u * 2.7 + 1), { base: 0.6, top: 0.24, fold: 0.42, mottle: 0.05 }));
const skinC = (q, more = 0) => toneAt(SKIN, lit(q, more, { base: 0.58, top: 0.16, front: 0.1, fold: 0.44, mottle: 0.1, size: 1.4 }));

/**
 * The heavens he sews on, at (u, v) of a cloth: 2 on a star, 1 on the thread from one to the next, 0 off them; and 3 where one is only chalked yet, which
 * they are from `sewn` on (a share of them that goes up with `late`).
 */
const CELL = 4.3;
const starOf = (i, j, s) => [(i + 0.2 + 0.6 * rnd(i, j, s)) * CELL, (j + 0.2 + 0.6 * rnd(i, j, s + 1)) * CELL];
function heavens(u, v, s, late = 0.2) {
  const [i, j] = [floor(u / CELL), floor(v / CELL)];
  let on = 0;
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
    if (rnd(a, b, s + 2) > 0.82) continue;
    const [x, y] = starOf(a, b, s);
    const chalked = rnd(a, b, s + 3) < late;
    const [p, q] = [abs(u - x), abs(v - y)];
    const big = rnd(a, b, s + 4) > 0.6 ? 1.25 : 0.8;
    if (chalked ? abs(hypot(p, q) - 0.72) < 0.24 : p + q < big * 0.75 || (min(p, q) < 0.2 && max(p, q) < big)) return chalked ? 3 : 2;
    for (const [da, db, k] of [[1, 0, 5], [0, 1, 6]]) {
      if (rnd(a, b, s + k) > 0.56 || rnd(a + da, b + db, s + 2) > 0.82) continue;
      const [x1, y1] = starOf(a + da, b + db, s);
      const [dx, dy] = [x1 - x, y1 - y];
      const t = clamp01(((u - x) * dx + (v - y) * dy) / (dx * dx + dy * dy));
      if (hypot(u - x - dx * t, v - y - dy * t) < 0.2) on = chalked ? (wrap(t * 9, 1) < 0.55 ? 3 : on) : 1;
    }
  }
  return on;
}
const sewn = (q, u, v, s, more = 0, late = 0.2) => { const on = heavens(u, v, s, late); return on === 3 ? CHALK : on === 2 ? BRASS[5] : on ? BRASS[3] : velvet(q, more); };

/* ------------------------------------------------------------ wheels and worlds ------------------------------------------------------------ */

/** A wheel (clockPaint.js) about any point, lying across `axis`. */
const wheelAt = (tag, [cx, cy, cz], R, thick, n, arms, { axis = 'x', ...o } = {}) => {
  const w = wheel(tag, R, thick, n, arms, o);
  const d = axis === 'x' ? (x, y, z) => w.d(x - cx, y - cy, z - cz) : axis === 'y' ? (x, y, z) => w.d(y - cy, x - cx, z - cz) : (x, y, z) => w.d(z - cz, x - cx, y - cy);
  return { ...w, d, of: [cx, cy, cz, R] };
};
/** A world: seas, land, ice at its poles, and maybe a band of brass round the middle of it. */
const world = (tag, [x, y, z], r, o = {}) => ({ ...ell(tag, [x, y, z], r, H), at: [x, y, z, r], ...o });
const worldC = (q, more = 0) => {
  const { at: [cx, cy, cz, r], sea = NIGHT, land = SEA, n = 1, band } = q.shape;
  const [x, y, z] = [(q.x - cx) / r, (q.y - cy) / r, (q.z - cz) / r];
  if (band && abs(y) < 0.2) return brass(q, 0.1);
  if (abs(y) > 0.8) return HAIR[4];
  return toneAt(sin(x * 4 + n) + sin(y * 3.4 + n * 2.3) + sin(z * 4 + n * 0.7) > 0.5 ? land : sea, lit(q, more + 0.1, { base: 0.5, top: 0.3, mottle: 0.05 }));
};
const plainly = (q) => {
  switch (q.tag) {
    case 'copper': return copper(q);
    case 'steel': return steel(q);
    case 'red': return red(q);
    case 'bright': return brass(q, 0.14);
    case 'dark': return BRASS[1];
    case 'world': return worldC(q);
    case 'wood': return wood(q);
    case 'leather': return leather(q);
    case 'sun': return SUN[q.nz * 0.3 + q.ny > 0.4 ? 1 : 2];
    default: return brass(q);
  }
};
const plain = (q) => (q.d > 0 ? 0 : plainly(q));

/** What of `s` is between `a` and `b` of its skin, and where `f` is under zero. */
const over = (tag, s, a, b, f, o) => ({ tag, hard: true, ...o, d: (x, y, z) => { const e = s.d(x, y, z); return max(e - b, a - e, f(x, y, z)); } });

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const K = 2.8;
/** He has a back like a question mark, and not much in front of it. */
const TRUNK = loft('velvet', 'y', [[-3.6, 0, 0.2, 4.9, 3.6, 3.6], [0, 0, 0, 4.4, 3.3, 3.3], [4, 0, -0.3, 4.7, 3.4, 4], [8, 0, -0.5, 5.3, 3.5, 5], [10.4, 0, -0.1, 5.1, 3.2, 5], [12.4, 0, 0.8, 3.7, 2.6, 3.8], [14, 0, 1.6, 2.4, 1.9, 2.4]]);
const BIB = 3.7;
const chest = () => ({
  K, box: [-8.6, 8.6, -3.8, 15, -6.8, 5.4], blend: 0.7, core: VELVET[0], shell: 0.3,
  shapes: [
    TRUNK, pair(path('velvet', [[1.4, 11.8, 0.2], [6.2, 11, 0]], 1.7, 2)), path('skin', [[0, 12.4, 1.6], [0, 15, 2.6]], 1.7, 1.4),
    // A leather apron over it, and its straps, which go up over his shoulders and cross behind on a wheel.
    over('leather', TRUNK, -0.2, 0.75, (x, y, z) => max(abs(x) - BIB, y - 8.4, -z)),
    over('strap', TRUNK, -0.2, 0.7, (x, y, z) => max(z > 0 ? abs(abs(x) - 3) - 0.72 : abs(abs(x) - 0.42 * abs(y - 4.4)) - 0.72, z > 0 ? 7.6 - y : -9, y - 12.6)),
    wheelAt('wheel', [0, 4.4, -5.2], 2.1, 0.6, 12, 5, { axis: 'z', deep: 0.6, arm: 0.34 }),
    // A pocket at the foot of the bib, and in it a rule that folds, the dividers and a stick of chalk.
    slab('pocket', [0, 2.2, 3.7], [2.9, 1.7, 0.8], 0.4), slab('rule', [-1.7, 4.6, 4.05], [0.5, 2.4, 0.3], 0.1, { rot: [0, 0, 0.1] }), path('steel', [[0.2, 6, 4], [-0.3, 3.4, 4.2]], 0.3, 0.24, H), path('steel', [[0.2, 6, 4], [0.9, 3.4, 4.2]], 0.3, 0.24, H),
    path('chalk', [[2, 3.2, 4.1], [2.1, 5.1, 4.1]], 0.42, 0.42, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin') return skinC(q);
    if (tag === 'wheel') return brass(q, 0.1);
    if (tag === 'steel') return steel(q, 0.1);
    if (tag === 'chalk') return CHALK;
    if (tag === 'rule') return wrap(y, 0.8) < 0.3 ? WOOD[1] : WOOD[5];
    if (tag === 'strap') return abs(y - 7.9) < 0.5 && z > 0 ? BRASS[5] : leather(q, 0.06);
    if (tag === 'pocket') return y > 3.4 ? HIDE[1] : wave(x * 0.9) < 0.3 && abs(y - 0.9) < 0.3 ? HIDE[5] : leather(q, 0.08);
    if (tag === 'leather') { const e = min(BIB - abs(x), 8.4 - y); return e < 0.34 ? HIDE[1] : e < 0.68 ? (wave((abs(x) > BIB - 0.7 ? y : x) * 1.1) < 0.5 ? HIDE[5] : HIDE[2]) : leather(q); }
    return sewn(q, atan2(x, z) * 5, y, 1);
  },
});

/** What he has round his neck: a wheel, a hand's breadth wide, cut on the slant to lie over his shoulders. It turns. */
const NECK = { in: 3.7, out: 8.6, teeth: 18, rise: 0.2 };
const collar = () => ({
  K, box: [-9.8, 9.8, -1.2, 3, -9.8, 9.8], blend: 0.1, core: VELVET[0],
  shapes: [
    {
      tag: 'collar', hard: true, d(x, y, z) {
        const r = hypot(x, z);
        const tooth = clamp01(1.7 - abs(wrap((atan2(x, z) / TAU) * NECK.teeth, 1) - 0.5) * 5);
        return max(abs(y - (r - NECK.in) * NECK.rise) - 0.5, NECK.in - r, r - NECK.out - 1.1 * tooth);
      },
    },
    hoop('rim', [0, 0.1, 0], NECK.in, 0.62, 'y', { hard: true, h: 1.3 }), hoop('rim', [0, 0.94, 0], NECK.out - 0.6, 0.42, 'y', { hard: true, h: 1.7 }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const r = hypot(q.x, q.z);
    if (q.tag === 'rim') return brass(q, 0.12);
    if (r > NECK.out - 0.8) return brass(q, r > NECK.out ? 0.1 : -0.1);
    if (q.y < (r - NECK.in) * NECK.rise) return toneAt(LINING, lit(q, 0.1));
    // Eighteen hours to it, for a clock he had an idea about.
    const n = wrap((atan2(q.x, q.z) / TAU) * NECK.teeth + 0.5, 1) - 0.5;
    const e = abs(n) * (TAU / NECK.teeth) * r;
    return abs(r - 6.1) < 0.85 && e < 0.26 ? BRASS[5] : abs(r - 7.4) < 0.2 || abs(r - 4.9) < 0.2 ? BRASS[4] : velvet(q, 0.06);
  },
});

/** His hips, the belt with too much on it, and for a buckle a dial (`DIAL`: where its hands turn). */
const PELVIS = loft('velvet', 'y', [[-5.4, 0, 0.2, 5, 4, 4], [-2, 0, 0.2, 5.2, 4, 4], [2.6, 0, 0.1, 4.7, 3.6, 3.6]]);
export const DIAL = [0, -1.3, 6];
const hips = () => ({
  K, box: [-9.4, 9.4, -9.4, 4.4, -8.4, 7.4], blend: 0.5, core: VELVET[0], shell: 0.3,
  shapes: [
    PELVIS, over('belt', PELVIS, -0.3, 0.95, (x, y, z) => abs(y + 0.4 + 0.07 * z) - 1.25),
    lathe('dial', [DIAL[0], DIAL[1], DIAL[2] - 1.9], [[0, 2.7], [1.5, 2.7], [1.8, 2.4]], 'z'), hoop('bright', [DIAL[0], DIAL[1], DIAL[2] - 0.1], 2.5, 0.42, 'z'),
    // Pouches, a can of oil, pliers and a hammer, and a bag of whatever was over.
    slab('pouch', [5.4, -2.3, 2.7], [1.5, 1.9, 1.7], 0.5, { rot: [0, 0.9, 0] }), slab('flap', [5.5, -1.1, 2.8], [1.7, 0.9, 1.9], 0.4, { rot: [0, 0.9, 0] }),
    ell('bag', [-5.9, -3.4, 1.5], [1.8, 2.2, 1.9]), hoop('cord', [-5.7, -1.4, 1.5], 1, 0.36, 'y'),
    lathe('steel', [6.6, -1, -2], [[0, 0.5], [0.8, 1.6], [3.4, 1.7], [3.7, 1.2]]), path('steel', [[6.6, -1.2, -2], [7, 0.8, -1.8], [8.2, 2, -1.2]], 0.4, 0.2, H),
    path('wood', [[-5, 0.4, -3.6], [-5.6, -7.6, -3.8]], 0.55, 0.6, H), slab('steel', [-5, 1.2, -3.6], [0.9, 0.8, 1.9], 0.2),
    path('red', [[2.2, -1.2, -4.9], [2.6, -5.4, -5.2]], 0.5, 0.42, H), path('red', [[3.4, -1.2, -4.6], [3.3, -5.4, -5]], 0.5, 0.42, H), slab('steel', [2.8, 0.4, -4.8], [0.8, 1.5, 0.5], 0.2),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    if (tag === 'belt') { const e = 1.25 - abs(y + 0.4 + 0.07 * q.z); return e < 0.34 ? HIDE[5] : wrap(atan2(x, q.z) * 5, 1.7) < 0.42 && e > 0.8 ? BRASS[5] : leather(q, -0.14); }
    if (tag === 'pouch' || tag === 'bag') return leather(q, 0.04);
    if (tag === 'flap') return hypot(x - 6.4, y + 1.4) < 0.5 ? BRASS[5] : leather(q, 0.16);
    if (tag === 'cord') return PAPER[1];
    if (tag === 'dial') {
      const [u, v] = [x - DIAL[0], y - DIAL[1]];
      const r = hypot(u, v);
      if (q.nz < 0.5 || r > 2.35) return brass(q);
      return r < 0.5 ? BRASS[4] : r > 1.6 && r < 2.2 && wrap((atan2(u, v) / TAU) * 12 + 0.5, 1) < 0.34 ? NIGHT[1] : r < 1.3 && wrap((atan2(u, v) / TAU) * 9, 1) < 0.4 ? BRASS[3] : HOSE[3];
    }
    return tag === 'velvet' ? velvet(q) : plainly(q);
  },
});
/** The hands of it. They go the wrong way. */
const hands = () => ({
  K: 4.4, box: [-0.8, 1.9, -0.8, 2.4, -0.4, 0.4], blend: 0.1, core: NIGHT[0],
  shapes: [path('hand', [[0, -0.5, 0], [0, 2, 0]], 0.26, 0.14, H), path('hand', [[-0.2, -0.1, 0], [1.4, 0.7, 0]], 0.28, 0.18, H), ell('boss', [0, 0, 0.1], [0.4, 0.4, 0.3], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'boss' ? RED[3] : NIGHT[0]),
});

/** Three skirts, one under another, each cut away in front so that a man can get up a ladder; and the leather over them, which is parted. */
const LONG = 19;
const TIERS = [[-1, -8.6, 0.9], [-7, -13.8, 0.45], [-12, -LONG, 0]];
const FLARE = loft('velvet', 'y', [[-LONG - 0.6, 0, -0.6, 9.8, 8.4, 9.6], [-13, 0, -0.3, 8.3, 7, 7.8], [-6, 0, 0, 6.6, 5.4, 5.8], [1, 0, 0.1, 5, 3.9, 4]]);
const flute = (x, z, y) => 0.55 * clamp01((-y - 3) / 10) * sin(atan2(x, z) * 11);
const LEATHER = 12.4;
const skirt = () => ({
  K: 2.4, box: [-11.2, 11.2, -LONG - 0.8, 0.8, -11.4, 10.4], blend: 0.2, core: VELVET[0],
  shapes: [
    ...TIERS.map(([y0, y1, out], i) => ({
      tag: 'velvet', hard: true, i, y1,
      d: (x, y, z) => max(abs(FLARE.d(x, y, z) - flute(x + i, z, y) - out) - 0.42, y - y0, y1 - y, z > 0 ? 0.5 + (0.1 + 0.05 * i) * max(0, -y - 4) - abs(x) : -9),
    })),
    { tag: 'leather', hard: true, d: (x, y, z) => max(abs(FLARE.d(x, y, z) - 1.8) - 0.4, y - 0.2, -LEATHER - y + 0.05 * x * x, abs(x) - 4.6 + 0.04 * y, 0.3 + 0.05 * max(0, -y - 2) - abs(x), -z) },
    // Its pockets, and what will not go into them: a world, and the end of a plan.
    ...both((s) => over('pocket', FLARE, 1.9, 2.8, (x, y, z) => max(abs(x - s * 2.8) - 1.6, abs(y + 6.4) - 1.7, -z))), world('world', [3, -4.7, 7.6], 1.3, { n: 4 }), path('paper', [[-2.4, -5.6, 7.7], [-2.7, -2.8, 7.4]], 0.62, 0.62, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'world') return worldC(q);
    if (tag === 'paper') return y > -3 ? PAPER[1] : PAPER[3];
    if (tag === 'pocket') return y > -5.2 ? HIDE[1] : abs(y + 7.7) < 0.24 ? HIDE[5] : leather(q, 0.1);
    if (tag === 'leather') { const e = min(4.6 - 0.04 * y - abs(x), y + LEATHER - 0.05 * x * x, abs(x) - 0.3 - 0.05 * max(0, -y - 2)); return e < 0.42 ? HIDE[1] : e < 0.84 ? (wave((abs(x) > 3.6 ? y : x) * 0.8) < 0.5 ? HIDE[5] : HIDE[2]) : leather(q, 0.02 - 0.25 * (vnoise(x, y, 3, 41) > 0.72 ? 1 : 0)); }
    const { i, y1 } = q.shape;
    if (y - y1 < 0.55) return brass(q, 0.06);
    if (FLARE.d(x, y, z) - flute(x + i, z, y) - TIERS[i][2] < -0.1) return toneAt(LINING, lit(q));
    if (y - y1 < 1.7) return y - y1 > 1.3 ? BRASS[2] : wrap(atan2(x, z) * 9, 1.8) < 0.5 ? BRASS[5] : velvet(q, 0.14);
    return sewn(q, atan2(x, z) * (6 + i * 1.6), y, 11 + i * 8, 0.02 - 0.2 * clamp01(0.5 - flute(x + i, z, y) * 2) * clamp01((-y - 3) / 8) - 0.1 * i, 0.12 + 0.24 * i);
  },
});
/** A chart that has got loose from its rod, and is not done unrolling. `CHART`: where the rod is, from his hips, and how long it is. */
export const CHART = { at: [-4.8, -1.4, 4.6], long: 13, wide: 2.9 };
const chart = () => {
  const { long, wide } = CHART;
  return {
    K: 3, box: [-wide - 1, wide + 1, -long - 1.8, 1, -1.4, 2], blend: 0.1, core: PAPER[0],
    shapes: [slab('paper', [0, -long / 2, 0], [wide, long / 2, 0.26], 0.1), path('brass', [[-wide - 0.6, 0, 0], [wide + 0.6, 0, 0]], 0.5, 0.5, H), path('roll', [[-wide, -long - 0.4, 0.5], [wide, -long - 0.4, 0.5]], 1, 1, H)],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, tag } = q;
      if (tag === 'brass') return brass(q, 0.1);
      if (tag === 'roll') { const r = hypot(y + long + 0.4, q.z - 0.5); return abs(x) > wide - 0.1 + 0.9 ? 0 : r < 0.6 ? PAPER[1] : toneAt(PAPER, lit(q, 0.1)); }
      if (q.nz < 0) return PAPER[1];
      // Circles, one in another, with a world on each; and further down what does not agree with it.
      const r = hypot(x, y + 4.6);
      if ([0.9, 1.7, 2.4].some((R, i) => abs(r - R) < 0.17 || hypot(x - R * cos(i * 2.1 + 1), y + 4.6 - R * sin(i * 2.1 + 1)) < 0.42)) return NIGHT[2];
      if (r < 0.4) return RED[3];
      if (y < -8 && y > -12 && wrap(y, 1) < 0.36 && abs(x) < 2.3 && rnd(floor(x / 0.5), floor(y), 77) > 0.3) return y > -9.1 ? RED[2] : NIGHT[2];
      return wide - abs(x) < 0.3 ? PAPER[1] : toneAt(PAPER, lit(q, 0.24));
    },
  };
};

/** On his back: a case of plans, more than it holds, and a rule and a set square. */
const AXIS = [[3.2, 0.6, -6.6], [-4.8, 13.4, -7.8]];
const alongCase = (t, a = 0, b = 0) => [AXIS[0][0] + (AXIS[1][0] - AXIS[0][0]) * t + a * 0.85, AXIS[0][1] + (AXIS[1][1] - AXIS[0][1]) * t + a * 0.52, AXIS[0][2] + (AXIS[1][2] - AXIS[0][2]) * t + b];
const plans = () => ({
  K: 2.4, box: [-15.4, 7.4, -3.4, 25, -12.4, -3.4], blend: 0.1, core: HIDE[0],
  shapes: [
    path('case', [alongCase(-0.04), alongCase(1)], 2.9, 3.1, H), ...[0, 0.5, 1].map((t) => ({ ...path('band', [alongCase(t - 0.03), alongCase(t + 0.03)], 3.25 + 0.12 * t, 3.25 + 0.12 * t, H) })),
    ...[[-1.2, 0.8, 1.62], [1.3, 0.6, 1.82], [0.1, -1.4, 1.44]].map(([a, b, t], i) => ({ ...path('roll', [alongCase(0.8, a, b), alongCase(t, a * 1.5, b * 1.4)], 1.3, 1.3, H), i, end: alongCase(t, a * 1.5, b * 1.4) })),
    path('rule', [alongCase(0.8, 2.4, -0.6), alongCase(1.96, 3.4, -0.8)], 0.42, 0.42, H),
    { tag: 'square', hard: true, d: (x, y, z) => { const [u, v] = [x + 14.2, y - 11.4]; const f = max(-u, -v, (u + v - 9.6) * 0.71); return max(f, -max(1.5 - u, 1.5 - v, (u + v - 6.6) * 0.71), abs(z + 9.6) - 0.42); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { tag } = q;
    if (tag === 'band') return brass(q, 0.06);
    if (tag === 'square') return brass(q, 0.1);
    if (tag === 'rule') return wrap(q.shape.along(q.x, q.y, q.z) * 13, 1) < 0.3 ? WOOD[1] : WOOD[5];
    if (tag === 'roll') {
      const t = q.shape.along(q.x, q.y, q.z);
      const [a, b, c] = q.shape.end;
      if (t > 0.985) return hypot(q.x - a, q.y - b, q.z - c) < 0.7 ? PAPER[0] : PAPER[1];
      return abs(t - 0.62) < 0.05 ? [RED[2], NIGHT[2], BRASS[4]][q.shape.i] : toneAt(PAPER, lit(q, 0.2));
    }
    const t = q.shape.along(q.x, q.y, q.z);
    return t > 0.94 ? HIDE[0] : wave(t * 9) < 0.12 ? HIDE[1] : leather(q);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** Where his eyes are: half as far apart as this, how high, and the glass before them. The one on -x is the greater. */
export const EYES = [{ x: 1.75, y: 4.5, z: 4.5, r: 1.45 }, { x: -2, y: 4.7, z: 4.6, r: 1.95 }];
const CAP = ell('cap', [0, 6.4, -0.9], [4.1, 3.7, 4.4], H);
const head = () => ({
  K: 3.2, box: [-6.2, 6.2, -2.6, 11.8, -6, 8], blend: 0.5, core: SKIN[0], shell: 0.3,
  shapes: [
    ell('skin', [0, 5, -0.5], [3.3, 3.9, 3.8]), cut(ell('skin', [0, 2.2, 0.9], [2.6, 2.5, 2.7]), (x, y) => 0.7 - y), path('skin', [[0, -2, -1.2], [0, 1.6, -0.6]], 1.6, 1.9),
    ...both((s) => ell('cheek', [s * 2.1, 3, 2.4], [1.05, 0.8, 1])),
    // A nose that has been in most things.
    path('nose', [[0, 4.8, 3.4], [0, 4, 4.9], [0, 2.9, 6], [0, 1.9, 5.9]], 0.72, 0.8), ell('nose', [0, 2.3, 5.7], [1, 0.9, 0.95]), ...both((s) => ell('nose', [s * 0.8, 2.2, 4.8], [0.5, 0.48, 0.56])),
    ...both((s) => path('lip', [[s * 0.3, 1, 4.4], [s * 2, 0.8, 4.4], [s * 3.4, 0.1, 3.7], [s * 5, 0.5, 3.2]], 0.95, 0.25)),
    // The two glasses that are always before his eyes, and as much of the eyes as shows in them.
    ...EYES.map(({ x, y, z, r }, i) => ({ ...lathe('eye', [x, y, z - 1.7], [[0, r], [1.3, r], [1.5, r * 0.8]], 'z'), i })), ...EYES.map(({ x, y, z, r }) => hoop('rim', [x, y, z - 0.3], r + 0.2, 0.42, 'z', { hard: true, h: 1.4 })),
    path('rim', [[0.1, 5, 4.5], [-0.1, 5.1, 4.5]], 0.42, 0.42, H), ...both((s) => path('rim', [[s * 3.4, 5, 4.1], [s * 3.9, 4.8, 1.6], [s * 3.6, 4.4, -1]], 0.36, 0.36, H)),
    cut(CAP, (x, y) => 6.4 - y), wheelAt('band', [0, 6.7, -0.9], 5.1, 0.62, 20, 0, { axis: 'y', deep: 0.7 }), ell('button', [0, 10.2, -0.9], [0.9, 0.6, 0.9], H),
    // The post that three more glasses swing on.
    slab('rim', [-4.1, 6, 2.9], [0.5, 1.1, 0.5], 0.2), slab('rim', [3.6, 6.1, 3.3], [0.5, 1, 0.5], 0.2),
    // A stick of chalk behind his ear, and one behind the other that he put there because he had lost that one.
    ...both((s) => path('chalk', [[s * 3.9, 5.6, -2.4], [s * 4.3, 5.4, 1.6]], 0.42, 0.42, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'eye') {
      const o = EYES[q.shape.i];
      const [u, v] = [x - o.x, y - o.y];
      if (q.nz < 0.4) return SKIN[1];
      // (A glint in the corner of either glass, and red round the edge of what is behind it.)
      return hypot(u - o.r * 0.45, v - o.r * 0.5) < o.r * 0.2 ? 0xffffff : hypot(u, v) > o.r * 0.82 ? SKIN[2] : HOSE[3];
    }
    if (tag === 'rim' || tag === 'band') return brass(q, 0.1);
    if (tag === 'button') return red(q, 0.1);
    if (tag === 'chalk') return z > 1.2 ? 0xffffff : CHALK;
    if (tag === 'cap') { const a = wrap((atan2(x, z + 0.9) / TAU) * 8, 1); return min(a, 1 - a) * TAU / 8 * hypot(x, z + 0.9) < 0.26 ? BRASS[4] : heavens(x * 1.6 + 20, z * 1.6, 5, 0) === 2 ? BRASS[5] : velvet(q, 0.04); }
    if (tag === 'lip') return hair(q, (x > 0 ? 1 : -1) * y * 3 + x * 2 + z, 0.05);
    return skinC(q, tag === 'nose' ? (y < 3 ? -0.12 : 0.08) : tag === 'cheek' ? 0.02 : y > 5.4 && z > 2 && wrap(y, 0.8) < 0.3 ? -0.2 : 0);
  },
});
/** What of an eye moves: the ring of it, and the hole in the middle. */
const iris = (r) => () => ({
  K: 4.4, box: [-r - 0.2, r + 0.2, -r - 0.2, r + 0.2, -0.3, 0.4], blend: 0.1, core: NIGHT[0], shapes: [lathe('iris', [0, 0, -0.2], [[0, r], [0.4, r]], 'z')],
  paint(q) { if (q.d > 0) return 0; const d = hypot(q.x, q.y); return (hypot(q.x - r * 0.35, q.y - r * 0.4) < r * 0.24 ? 0xffffff : d < r * 0.5 ? 0x060814 : d > r * 0.84 ? 0x1c3a7c : d < r * 0.7 ? 0x9accff : 0x5c9cf0) | GLOW; },
});
const brow = () => ({
  K: 3.4, box: [-2.4, 3, -1.2, 2.2, -1.2, 1.4], blend: 0.4, core: HAIR[0],
  shapes: [[-0.9, 0.5, 1], [0, 0.9, 1.2], [0.9, 0.6, 1.5]].map(([x, y, l], i) => path('hair', [[x - 0.5, -0.2, 0], [x + 0.3, y * 0.6, 0.3], [x + 0.4 + l * 0.6, y + 0.5 * l, 0.1 - 0.2 * i]], 0.72, 0.24)),
  paint: (q) => (q.d > 0 ? 0 : hair(q, q.y * 4 - q.x * 2, 0.06)),
});
/** An ear, out to +x from where it is on. */
const ear = () => ({
  K: 3.4, box: [-1, 8.6, -1.8, 4.6, -4.8, 1.6], blend: 0.3, core: SKIN[0],
  shapes: [path('ear', [[0, 0, 0], [2.4, 0.5, -0.9], [5, 1.7, -2.1], [7.8, 3.4, -3.6]], 1.3, 0.24, { flat: 1 })],
  paint(q) { if (q.d > 0) return 0; const t = q.shape.along(q.x, q.y, q.z); return q.nz > 0.5 && q.d > -0.6 && t > 0.08 && t < 0.62 && abs(q.ny) < 0.55 ? SKIN[1] : t > 0.86 ? SKIN[2] : skinC(q, 0.04); },
});
/** A glass on an arm, hung from its hinge: the ring of it, and a glint. */
const lensOf = (r, out, tint) => () => ({
  K: 3.8, box: [-r - 0.8, r + 0.8, -out - r - 0.8, 0.8, -0.8, 0.8], blend: 0.1, core: BRASS[0],
  shapes: [
    hoop('rim', [0, -out, 0], r, 0.4, 'z', { hard: true, h: 1.2 }), path('rim', [[0, 0, 0], [0, -out + r, 0]], 0.34, 0.34, H), ell('screw', [0, 0, 0], [0.6, 0.6, 0.7], H),
    // (Only so much of the glass as the light is on: what is behind it is to be seen through the rest.)
    { tag: 'glass', hard: true, d: (x, y, z) => { const [u, v] = [x, y + out]; const e = hypot(u, v); return max(e - r, abs(z) - 0.2, min(abs(u + v - r * 0.75) - 0.24, abs(u + v - r * 0.2) - 0.14)); } },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'glass' ? tint : q.tag === 'screw' ? steel(q, 0.1) : brass(q, 0.14)),
});
/** `LENSES`: where the hinge of each is on his head; the first comes down over the greater eye, the second over the lesser, the third goes out to the side. */
export const LENSES = { A: { at: [-2, 7.7, 5.9], r: 1.5, out: 3 }, B: { at: [1.75, 7.4, 5.6], r: 1.2, out: 2.9 }, C: { at: [-4.7, 6.6, 3.1], r: 1.7, out: 2.9 } };

/** Hair, which goes where it likes: a tuft of it out to +x, from over an ear; and what he has behind. */
const strands = (list, r0, r1) => list.map((pts) => path('hair', pts, r0, r1));
const tuft = () => ({
  K: 3, box: [-1.6, 8.4, -4.4, 6.2, -5.4, 3], blend: 0.4, core: HAIR[0],
  shapes: strands([
    [[0, 0.4, 0.6], [2, 1.6, 0.8], [4, 3.4, 0.4], [5.2, 5.2, -0.6]], [[0, 0.2, -0.6], [2.6, 1, -0.6], [5, 1.8, -1.4], [7.4, 1.4, -2.6]], [[0, -0.6, 0], [2.2, -0.8, -0.2], [4.4, -1.4, -0.8], [6, -3, -1.2]],
    [[0, 0.4, -1.8], [1.6, 1.6, -2.4], [3.4, 3.6, -3.4], [4, 5.2, -4.4]], [[-0.2, -0.8, -1.4], [1.6, -1.4, -2.2], [3.4, -2.2, -3.4], [4.4, -3.8, -4]],
  ], 1.3, 0.24),
  paint: (q) => (q.d > 0 ? 0 : hair(q, q.shape.along(q.x, q.y, q.z) * 3 + atan2(q.y, q.z) * 3, 0.05)),
});
const mane = () => ({
  K: 3, box: [-5.4, 5.4, -6.8, 4.8, -7, 1.6], blend: 0.4, core: HAIR[0],
  shapes: strands([
    [[-1.8, 0.8, 0], [-2.4, 1, -2], [-3.4, 2.4, -4], [-3.8, 3.8, -5]], [[0, 1, -0.4], [0.2, 1.6, -2.6], [0.8, 3, -4.8], [0.4, 4, -6]], [[1.8, 0.8, 0], [2.6, 0.6, -2.2], [4, 1.4, -4], [4.6, 0.6, -5.2]],
    [[-1.4, -0.6, 0], [-2, -1.6, -1.6], [-3.2, -3.6, -2.4], [-4.4, -5, -2.8]], [[0, -0.8, 0], [0.2, -2.2, -1.8], [-0.4, -4.4, -2.8], [0.4, -6.2, -4]], [[1.4, -0.6, 0], [2, -2, -1.4], [2.8, -4, -2.2], [4.2, -5, -3]],
  ], 1.6, 0.26),
  paint: (q) => (q.d > 0 ? 0 : hair(q, q.shape.along(q.x, q.y, q.z) * 3 + atan2(q.x, q.y) * 4, 0.02)),
});
/** On a wire round his cap a world goes, with a hoop of its own. */
const capWorld = () => ({
  K: 3.6, box: [-0.9, 7.9, -3.4, 1.2, -1.9, 1.9], blend: 0.1, core: BRASS[0],
  shapes: [path('brass', [[0, 0.3, 0], [2.6, 0.4, 0], [5, -0.6, 0], [6.2, -1.8, 0]], 0.26, 0.22, H), world('world', [6.2, -2, 0], 1.05, { n: 2 }), hoop('bright', [6.2, -2, 0], 1.55, 0.2, 'y')],
  paint: plain,
});

/** His jaw, about its hinge, with the top of the beard on it; and the two halves of the rest. */
export const JAW = [0, 1.4, 0.4];
const jaw = () => ({
  K: 3.2, box: [-4.6, 4.6, -5.4, 1.2, -2, 6.4], blend: 0.8, core: HAIR[0],
  shapes: [loft('beard', 'y', [[-5, 0, 3.6, 2.2, 1.6, 1.5], [-3.2, 0, 3, 3, 2.2, 2.2], [-1.4, 0, 2.4, 3.2, 2.1, 2.6], [0.3, 0, 1.3, 2.9, 1.7, 2.4]]), path('lips', [[-1.1, -0.3, 3.7], [0, -0.42, 4.1], [1.1, -0.3, 3.7]], 0.4, 0.4, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lips' ? 0x9c5048 : q.y > -0.1 && abs(q.x) < 1.5 && q.z > 1 ? 0x24090c : hair(q, atan2(q.x, q.z - 0.6) * 10 + q.y * 0.35, 0.03)),
});
export const BEARD = { R: { at: [1, -3.2, 3.6], long: 13.2 }, L: { at: [-1, -3.2, 3.6], long: 10.6 } };
const half = (k) => () => {
  const { long } = BEARD[k];
  const s = k === 'R' ? 1 : -1;
  const lock = path('hair', [[0, 0.6, -0.3], [s * 0.5, -3, 0.5], [s * 1.7, -7, 0.6], [s * 1.3, -long, 1.2]], 2, 0.3);
  return {
    K: 3, box: [-4.6, 4.6, -long - 0.8, 2.8, -2.8, 3.8], blend: 0.4, core: HAIR[0],
    // On the one there is a wheel, which it caught once; the end of the other was in a flame.
    shapes: [worked(lock, (x, y, z) => 0.22 * sin(atan2(x - s * 0.8, z - 0.4) * 5 + y * 0.5)), ...(k === 'R' ? [wheelAt('brass', [1.3, -5.2, 2.5], 1.9, 0.45, 10, 4, { axis: 'z', deep: 0.6, arm: 0.34 })] : [])],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'brass' ? brass(q, 0.12) : k === 'L' && lock.along(q.x, q.y, q.z) > 0.82 ? [0x2c1e1a, 0x5a463c, 0x8c7a6c][floor(vnoise(q.x * 2, q.y * 2, q.z * 2, 12) * 2.99)] : hair(q, atan2(q.x - s * 0.8, q.z - 0.4) * 5 + q.y * 0.5, 0.05)),
  };
};

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

/** Chalk on his sleeves, where he has wiped things out. */
const chalky = (q, s) => vnoise(q.x * 0.8, q.y * 0.5, q.z * 0.8, s) > 0.66 && vnoise(q.x * 3, q.y * 3, q.z * 3, s + 1) > 0.36;
const arm = () => ({
  K, box: [-3.6, 3.6, -11.8, 3, -3.6, 3.6], blend: 0.5, core: VELVET[0],
  shapes: [worked(loft('velvet', 'y', [[-10.8, 0, 0, 2.6, 2.7, 2.9], [-8.4, 0, 0, 2.8, 2.9, 3], [-4, 0, 0, 2.2, 2.3, 2.3], [0, 0, 0, 2, 2.1, 2.1], [1.4, 0, 0, 1.6, 1.7, 1.7]]), (x, y, z) => 0.24 * sin(atan2(x, z) * 8 + y * 0.3) * clamp01((-y - 1) / 5))],
  paint: (q) => (q.d > 0 ? 0 : chalky(q, 71) && q.y < -5 ? HAIR[2] : sewn(q, atan2(q.x, q.z) * 2.6, q.y, 41, 0.02)),
});
const CUFF = -7.4;
const fore = () => ({
  K, box: [-4.2, 4.2, -10.6, 3.4, -4.6, 4.2], blend: 0.4, core: VELVET[0],
  shapes: [
    // The sleeve, which is all in folds over the elbow; the cuff it is gathered into has teeth; and his keys hang from that.
    worked(loft('velvet', 'y', [[-7.2, 0, -0.1, 2, 2, 2.1], [-4.8, 0, -0.5, 3, 2.7, 3.4], [-1.6, 0, -0.4, 3, 2.8, 3.5], [1, 0, 0, 2.4, 2.5, 2.7], [2.2, 0, 0, 1.7, 1.8, 1.8]]), (x, y, z) => 0.24 * sin(atan2(x, z) * 7) + 0.16 * sin(y * 2.4 + x)),
    lathe('cuff', [0, CUFF + 1.2, 0], [[0, 2], [2.2, 2.1]]), wheelAt('cuff', [0, CUFF + 0.9, 0], 2.9, 0.5, 14, 0, { axis: 'y', deep: 0.5 }), hoop('cuff', [0, CUFF - 1, 0], 2, 0.4),
    hoop('key', [0, CUFF - 0.8, -2.6], 0.8, 0.2, 'x'), path('key', [[0.3, CUFF - 1.4, -2.8], [0.5, CUFF - 3.2, -3]], 0.26, 0.26, H), path('key', [[-0.3, CUFF - 1.4, -2.9], [-0.6, CUFF - 2.8, -3.2]], 0.26, 0.26, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? brass(q, 0.06) : q.tag === 'key' ? steel(q, 0.14) : chalky(q, 73) ? (q.crease > 0.3 ? HAIR[2] : CHALK) : velvet(q, 0.06)),
});
/** Work gloves, and a thimble on every finger. */
const hand = (s) => () => ({ K: 3.4, box: [-2.8, 2.8, -3, 2.8, -3, 3], blend: 0.5, core: HIDE[0], shapes: fist(s, 1), paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' && q.x * s < -0.5 && q.y > -0.5 ? brass(q, 0.14) : leather(q, 0.14)) });

/** Half a globe of the night on the point of his shoulder, in ribs of brass. */
export const GLOBE = { r: 4, at: [0.7, 0.4, 0] };
const globe = () => ({
  K, box: [-4, 5.2, -2.8, 5.2, -5.2, 5.2], blend: 0.1, core: NIGHT[0],
  shapes: [
    { ...cut(ell('globe', GLOBE.at, GLOBE.r, H), (x, y) => (GLOBE.at[1] - 1.6 - y - 0.5 * (x - GLOBE.at[0])) * 0.9), hard: true }, { ...hoop('rim', [0, 0, 0], GLOBE.r, 0.46, 'y'), d: (x, y, z) => { const [u, v] = [x - GLOBE.at[0], y - GLOBE.at[1]]; const h = (v + 1.6 + 0.5 * u) * 0.894; const r = hypot(u, v, z); return max(abs(h) - 0.55, r - GLOBE.r - 0.5, GLOBE.r - 1 - r); } },
    ...both((s) => ell('pin', [GLOBE.at[0], GLOBE.at[1], s * 4.3], [0.8, 0.8, 0.8], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'globe') return brass(q, 0.1);
    const [x, y, z] = [q.x - GLOBE.at[0], q.y - GLOBE.at[1], q.z];
    // Ribs from pin to pin, and one across them.
    const a = atan2(x, y);
    if (abs(wrap((a / PI) * 5 + 0.5, 1) - 0.5) * (PI / 5) * hypot(x, y) < 0.24 || abs(z) < 0.24) return brass(q, 0.12);
    const n = rnd(floor(x / 0.72 + 30) * 31 + floor(z / 0.72 + 30), floor(y / 0.72 + 30), 91);
    return n > 0.93 ? STAR[1] : n > 0.86 ? NIGHT[4] : night(q, 0.02);
  },
});
/** Two bows over it, from the one pin to the other, and a world on either. Straight up as they are carved. */
const bow = (R, r, o, at) => () => ({
  K, box: [-2.2, 2.2, -1, R + 2.4, -R - 1, R + 1], blend: 0.1, core: BRASS[0],
  shapes: [{ tag: 'brass', hard: true, d: (x, y, z) => { const e = hypot(y, z); return max(abs(e - R) - 0.42, abs(x) - 0.62, -y - 0.6); } }, world('world', [0, R * cos(at), R * sin(at)], r, o)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'world' ? worldC(q) : wrap(atan2(q.z, q.y) * 7, 1) < 0.24 ? BRASS[1] : brass(q, 0.1)),
});
export const BOWS = { A: 5, B: 6 };

const hose = (q) => toneAt(wrap(q.y, 2.6) < 1.1 ? VELVET : HOSE, lit(q, wrap(q.y, 2.6) < 1.1 ? 0.2 : 0.16));
const thigh = () => ({ K: 2.4, box: [-3.4, 3.4, -15.2, 2.2, -3.4, 3.4], blend: 0.6, core: HOSE[0], shapes: [loft('hose', 'y', [[-13.2, 0, 0, 1.7, 1.8, 1.7], [-6, 0, 0, 2.2, 2.3, 2.2], [1, 0, 0, 2.6, 2.6, 2.7]]), ell('patch', [0, -12.6, 0.1], [2.15, 2.3, 2.15])], paint: (q) => (q.d > 0 ? 0 : q.tag === 'patch' ? red(q, 0.1) : hose(q)) });
const shin = () => ({
  K, box: [-3.4, 3.4, -12.2, 3.2, -3.4, 4.8], blend: 0.4, core: HOSE[0],
  shapes: [
    loft('hose', 'y', [[-11.8, 0, 0, 1.3, 1.4, 1.4], [-8, 0, 0, 1.4, 1.5, 1.7], [-3.6, 0, -0.1, 1.8, 1.7, 2.3], [0, 0, 0, 1.9, 2, 1.8], [2, 0, 0, 1.8, 1.9, 1.8]]),
    // A garter, and over the knee a wheel with a smaller one riding on it.
    hoop('garter', [0, -2.6, -0.1], 2, 0.42, 'y', { hard: true, h: 1.5 }), wheelAt('bright', [0, 0.2, 2.5], 2.6, 0.5, 12, 5, { axis: 'z', deep: 0.7, arm: 0.36 }), wheelAt('copper', [0.3, 0.4, 3.5], 1.4, 0.4, 8, 0, { axis: 'z', deep: 0.5 }), path('dark', [[0, 0.2, 1.4], [0, 0.2, 3.2]], 0.7, 0.7, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hose' ? hose(q) : q.tag === 'garter' ? red(q, 0.1) : plainly(q)),
});
/** Ladder shoes: round in the toe, a square buckle, and brass under them cut across to hold a rung. */
const foot = () => ({
  K: 3, box: [-3, 3, -2.9, 2.6, -3.6, 7.8], blend: 0.5, core: HIDE[0],
  shapes: [
    path('hose', [[0, 2, 0], [0, -0.4, 0]], 1.4, 1.5), loft('shoe', 'z', [[-2.8, 0, -1, 1.5, 1.3, 1.1], [-1, 0, -0.7, 2, 1.6, 1.4], [2, 0, -0.9, 2.1, 1.3, 1.2], [5, 0, -1, 2.3, 1.2, 1.1], [6.6, 0, -0.7, 1.7, 1, 1]]), path('shoe', [[0, -0.9, 5.4], [0, -0.2, 7], [0, 0.7, 6.9]], 1.1, 0.5),
    slab('tongue', [0, 0.9, 1.6], [1.1, 1.4, 0.4], 0.3, { rot: [-0.5, 0, 0] }), less(slab('buckle', [0, 0.5, 2.4], [1.3, 1, 0.5], 0.2, { rot: [-0.7, 0, 0] }), slab('buckle', [0, 0.5, 2.4], [0.7, 0.4, 2], 0.1, { rot: [-0.7, 0, 0] })),
    { tag: 'sole', hard: true, d: (x, y, z) => max(abs(y + 2.3) - 0.5 + (wrap(z, 1.4) < 0.5 && y < -2.3 ? 0.4 : 0), abs(x) - 2.05 - 0.05 * z, abs(z - 1.8) - 4.4) },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hose' ? hose(q) : q.tag === 'buckle' ? brass(q, 0.14) : q.tag === 'sole' ? brass(q, -0.06) : leather(q, q.tag === 'tongue' ? 0.12 : -0.08)),
});

/* ------------------------------------------------------------ what he has in his hands ------------------------------------------------------------ */

/** The Armillary, up y through his fist. `STAFF`: how far up the middle of the rings is, how far out the greatest of them goes, and the other end. */
export const STAFF = { up: 23, butt: -26.6, r: 7.4, rings: [7.2, 5.7, 4.2], sun: 1.9, pin: 8.6 };
const staff = () => ({
  K, box: [-9.4, 9.4, STAFF.butt - 0.4, STAFF.up + 2, -4, 4], blend: 0.1, core: WOOD[0],
  shapes: [
    path('wood', [[0, STAFF.butt + 2, 0], [0, 0, 0], [0, STAFF.up - 11, 0]], 0.62, 0.86, H), path('bright', [[0, STAFF.butt + 0.3, 0], [0, STAFF.butt + 2.4, 0]], 0.3, 0.9, H), path('grip', [[0, -3.4, 0], [0, 3.4, 0]], 0.92, 0.92, H),
    ...[-3.6, 3.6, 7].map((y) => hoop('bright', [0, y, 0], 0.8, 0.42)),
    // The wheel it is turned by, and a smaller one that nobody has been able to find a reason for.
    wheelAt('brass', [0, STAFF.up - 12, 0], 3, 0.55, 14, 5, { axis: 'y', deep: 0.8, arm: 0.4 }), wheelAt('copper', [3.4, STAFF.up - 13.4, 0], 1.6, 0.45, 8, 0, { axis: 'y', deep: 0.6 }), path('copper', [[0, STAFF.up - 14.4, 0], [3.4, STAFF.up - 14, 0], [3.4, STAFF.up - 12.6, 0]], 0.3, 0.3, H),
    lathe('bright', [0, STAFF.up - 9.4, 0], [[0, 0.8], [1.2, 1.7], [2.2, 1]]),
    // The fork that carries the outermost ring.
    ...both((s) => path('brass', [[0, STAFF.up - 10, 0], [s * 3.8, STAFF.up - 9.6, 0], [s * 7.4, STAFF.up - 6, 0], [s * 8.5, STAFF.up, 0]], 0.8, 0.56, H)), ...both((s) => ell('bright', [s * 8.4, STAFF.up, 0], [0.95, 1.1, 1.1], H)), ...both((s) => path('bright', [[s * 3.8, STAFF.up - 9.6, 0], [s * 4.6, STAFF.up - 11.2, 0], [s * 3.4, STAFF.up - 11.6, 0]], 0.5, 0.26, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'grip' ? (wave(q.y * 0.5 + atan2(q.x, q.z) / TAU) < 0.3 ? BRASS[4] : HIDE[2]) : plainly(q)),
});
/** One of its rings, about the middle of it, turning on x; the pins of it stick out. */
const ring = (R, w, tag, load = []) => () => ({
  K, box: [-R - 1.6, R + 1.6, -R - 1.6, R + 1.6, -R - 1.6, R + 1.6], blend: 0.1, core: BRASS[0],
  shapes: [{ tag, hard: true, d: (x, y, z) => { const e = hypot(x, y); return max(abs(e - R) - 0.4, abs(z) - w); } }, ...both((s) => ell('bright', [s * (R + 0.5), 0, 0], [0.8, 0.5, 0.5], H)), ...load],
  paint: (q) => (q.d > 0 ? 0 : q.tag === tag ? (abs(q.z) > w - 0.3 || wrap(atan2(q.x, q.y) * R * 0.9, 1) > 0.26 ? plainly(q) : BRASS[1]) : plainly(q)),
});
const sun = () => ({ K: 3.4, box: [-2.6, 2.6, -2.6, 2.6, -2.6, 2.6], blend: 0.1, core: SUN[2], shapes: [ell('sun', [0, 0, 0], STAFF.sun, H)], paint: (q) => (q.d > 0 ? 0 : SUN[max(0, min(4, floor(1.6 + 1.2 * vnoise(q.x * 1.2, q.y * 1.2, q.z * 1.2, 59) * 2 - q.ny * 0.8)))]) });
/** And over it all, from one pin, worlds on wires, each with its own notion of how far out it belongs. */
const mobile = () => {
  const list = [[0.4, 7.6, 4.4, 1.35, { n: 3, band: true }], [2.5, 5.6, 2.6, 1.05, { sea: COPPER, land: BRASS, n: 5 }], [4.5, 9, 3.2, 1.2, { sea: HOSE, land: RED, n: 1 }]];
  return {
    K, box: [-10.4, 10.4, -6, 2, -10.4, 10.4], blend: 0.1, core: STEEL[0],
    shapes: [ell('bright', [0, 0, 0], [0.9, 0.9, 0.9], H), ...list.flatMap(([a, r, low, s, o]) => { const [x, z] = [cos(a) * r, sin(a) * r]; return [path('steel', [[0, 0.2, 0], [x * 0.5, 0.9, z * 0.5], [x * 0.92, -low * 0.3, z * 0.92], [x, -low + s, z]], 0.27, 0.2, H), world('world', [x, -low, z], s, o)]; })],
    paint: plain,
  };
};

/** The Master Spanner: the bar of it up y through his other fist, the jaw at the end of that open to the front of it and up. */
export const SPANNER = { up: 17.4, butt: -6.6, jaw: 4.6, thick: 1.5 };
const LEAN = 0.32;
const spanner = () => {
  const o = SPANNER.up;
  // (In the plane of it, x and y, turned as much as they always are.)
  const turned = (x, y) => [x * cos(LEAN) + (y - o) * sin(LEAN), -x * sin(LEAN) + (y - o) * cos(LEAN)];
  const mouth = (x, y) => { const [u, v] = turned(x, y); return max(abs(u) - 2, -v - 1.2, (abs(u) + -v * 0.6 - 2.2) * 0.8); };
  const hex = (x, y) => { const [u, v] = [x, y - SPANNER.butt]; const a = wrap(atan2(v, u), PI / 3) - PI / 6; return hypot(u, v) * cos(a) - 1; };
  return {
    K, box: [-6.4, 6.4, SPANNER.butt - 2.8, SPANNER.up + 7.4, -2.4, 2.4], blend: 0.1, core: STEEL[0],
    shapes: [
      { tag: 'bar', hard: true, d: (x, y, z) => max(abs(x) - 1.25 - 0.02 * max(0, y), abs(z) - (abs(x) < 0.8 ? 0.62 : 0.95), y - o + 2, SPANNER.butt + 1 - y) },
      { tag: 'jaw', hard: true, d: (x, y, z) => { const [u, v] = turned(x, y); const r = hypot(u, v); return max(v > 0 ? max(abs(u) - SPANNER.jaw, v - 5.4 + 0.3 * max(0, abs(u) - 2.6)) : r - SPANNER.jaw, -mouth(x, y), abs(z) - SPANNER.thick + 0.12 * max(0, r - 3)); } },
      { tag: 'eye', hard: true, d: (x, y, z) => max(hypot(x, y - SPANNER.butt) - 2.2, -hex(x, y), abs(z) - 1) },
      // The screw that takes up what play there is; and the maker's wheel on either cheek.
      helix('screw', [-2.4, o - 5.8, 0], [2.4, o - 5.8, 0], 1, 0.34, 5), path('screw', [[-2.6, o - 5.8, 0], [2.6, o - 5.8, 0]], 1, 1, H), ...both((s) => ({ ...wheelAt('bright', [0.9, o - 2.6, s * 1.5], 1.7, 0.3, 10, 0, { axis: 'z', deep: 0.5 }), star: s })),
      path('grip', [[0, -3, 0], [0, 3, 0]], 1.15, 1.15, H), hoop('bright', [0, 3.3, 0], 1, 0.45), hoop('bright', [0, -3.3, 0], 1, 0.45),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, tag } = q;
      if (tag === 'grip') return wave((y + atan2(x, q.z) * 1.4) * 0.6) < 0.24 || wave((y - atan2(x, q.z) * 1.4) * 0.6) < 0.24 ? BRASS[1] : brass(q);
      if (tag === 'bright') return q.shape.star && hypot(x - 0.9, y - o + 2.6) < 0.6 ? RED[4] : brass(q, 0.12);
      if (tag === 'screw') return copper(q);
      if (tag === 'jaw') return mouth(x, y) < 0.42 ? STEEL[5] : steel(q, 0.08);
      // Along the bar the names of everyone who has borrowed it.
      if (tag === 'bar' && abs(x) < 0.8) return y > 5 && y < 11 && wrap(y, 1) < 0.6 && rnd(floor(x / 0.36), floor(y), 95) > 0.4 ? BRASS[4] : STEEL[1];
      return steel(q);
    },
  };
};

/* ------------------------------------------------------------ what he is in the middle of ------------------------------------------------------------ */

/** Small wheels, lying across x, and worlds; what goes round him. */
const smallWheel = (tag, R, n, arms, boss) => () => ({ K: 2.6, box: [-1.4, 1.4, -R - 0.3, R + 0.3, -R - 0.3, R + 0.3], blend: 0.1, core: BRASS[0], shapes: [wheel(tag, R, 0.6, n, arms, { deep: 0.9, arm: 0.46 }), ell(boss, [0, 0, 0], [1.2, 1, 1], H)], paint: plain });
const smallWorld = (r, o, hooped) => () => ({ K: 2.6, box: [-r * 1.8, r * 1.8, -r * 1.8, r * 1.8, -r * 1.8, r * 1.8], blend: 0.1, core: NIGHT[0], shapes: [world('world', [0, 0, 0], r, o), ...(hooped ? [{ ...hoop('bright', [0, 0, 0], r * 1.56, 0.3), d: (x, y, z) => { const e = hypot(x, z); return max(abs(e - r * 1.5) - 0.42, abs(y - 0.4 * x) - 0.26); } }] : [])], paint: plain });

/** What is in his robe, and has been all the time: how to stop it. */
const paper = () => ({
  K: 4, box: [-2.4, 2.4, -3.2, 3.2, -0.6, 0.6], blend: 0.1, core: PAPER[1],
  shapes: [{ tag: 'paper', hard: true, d: (x, y, z) => max(abs(z - 0.16 * sin(y * 1.6)) - 0.16, abs(x) - 1.9 + 0.12 * sin(y * 5), abs(y) - 2.7 + 0.14 * sin(x * 4)) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y } = q;
    if (y > 1.7) return abs(y - 2.1) < 0.2 && abs(x) < 1.3 ? NIGHT[1] : PAPER[3];
    const r = hypot(x, y + 0.7);
    // A wheel, an arrow, and round it, in red, a ring.
    return abs(r - 1.5) < 0.17 ? RED[2] : abs(r - 0.7) < 0.17 || (abs(x) < 0.16 && y > -0.2 && y < 1.4) ? NIGHT[1] : PAPER[3];
  },
});

/* ------------------------------------------------------------ and what he lets fall ------------------------------------------------------------ */

/** `GREAT`: how large the wheels he sends round the hall are; `SPHERE`, `LINK`, `POST`: the sphere, a length of the chain, and one of his terminals. */
export const GREAT = 26;
export const SPHERE = 39;
export const LINK = 40;
export const POST = 28;
const big = (tag, n, arms, boss) => () => ({
  K: 1.5, box: [-5, 5, -GREAT - 0.5, GREAT + 0.5, -GREAT - 0.5, GREAT + 0.5], blend: 0.1, core: BRASS[0],
  shapes: [
    wheel(tag, GREAT, 2.1, n, arms, { deep: 4, arm: 1.8, rim: 0.72, hub: 0.24 }),
    ...both((s) => ({ ...wheelAt(boss, [s * 2.8, 0, 0], 7.4, 1.1, 12, 0, { deep: 1.6 }) })), ell('hub', [0, 0, 0], [5, 2.6, 2.6], H),
    { tag: 'groove', hard: true, d: (x, y, z) => { const r = hypot(y, z); return max(abs(r - GREAT * 0.79) - 0.7, abs(x) - 2.6); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'hub') return SUN[2];
    if (q.tag === 'groove') return tag === 'steel' ? STEEL[5] : BRASS[5];
    const r = hypot(q.y, q.z);
    // (Numbered, as wheels are, and one number left out.)
    if (q.tag === tag && abs(q.nx) > 0.6 && r > GREAT * 0.8 && r < GREAT * 0.83 && wrap(atan2(q.y, q.z) * 9, 1) < 0.4) return NIGHT[0];
    return plainly(q);
  },
});
/** A heaven that is plated on the one side and not yet on the other, and lit from within. */
const sphere = () => {
  const R = SPHERE;
  const face = (x, y, z) => {
    const r = hypot(x, y, z);
    const a = atan2(x, z);
    const lat = Math.asin(max(-1, min(1, y / r)));
    const c = cos(lat);
    const rib = abs(wrap((a / TAU) * 12 + 0.5, 1) - 0.5) * (TAU / 12) * c * R;
    const lap = abs(wrap(lat / 0.52 + 0.5, 1) - 0.5) * 0.52 * R;
    const [pa, pl] = [floor((a / TAU) * 12), floor(lat / 0.52)];
    return { r, rib, lap, plated: sin(a + 0.8) + (y / R) * 0.5 > 0.05 && rnd(pa, pl, 71) < 0.86 };
  };
  return {
    K: 0.86, box: [-R - 1.4, R + 1.4, -R - 1.4, R + 4.4, -R - 1.4, R + 1.4], blend: 0.1, core: BRASS[0], skin: 3,
    shapes: [
      { tag: 'shell', hard: true, d(x, y, z) { const f = face(x, y, z); const e = min(f.rib, f.lap) - 1.5; return max(f.r - R - (e < 0 ? 0.4 : -0.6), R - 2.6 - f.r, f.plated ? -9 : e); } },
      ell('sun', [0, 0, 0], 11, H), path('steel', [[0, -R + 1, 0], [0, R - 1, 0]], 1.3, 1.3, H), path('steel', [[-R + 1, 0, 0], [R - 1, 0, 0]], 1.3, 1.3, H), hoop('bright', [0, 0, 0], 17, 0.9, 'z'), hoop('copper', [0, 0, 0], 21, 0.9, 'x'),
      // What it hung by.
      hoop('steel', [0, R + 0.4, 0], 3, 1, 'x'),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag !== 'shell') return q.tag === 'sun' ? SUN[floor(vnoise(q.x * 0.3, q.y * 0.3, q.z * 0.3, 60) * 3)] : plainly(q);
      const { x, y, z } = q;
      const f = face(x, y, z);
      if (min(f.rib, f.lap) < 1.5) return max(f.rib, f.lap) < 1.7 ? BRASS[5] : brass(q, 0.06);
      if (f.r < R - 1.6) return COPPER[2];
      return rnd(floor(x / 1.7 + 60) * 83 + floor(z / 1.7 + 60), floor(y / 1.7 + 60), 72) > 0.95 ? STAR[1] : sin(x * 0.11 + 1) + sin(z * 0.13 + 2.3) + sin(y * 0.12) > 0.95 ? toneAt(SEA, lit(q, 0.1)) : night(q, 0.06);
    },
  };
};
const chain = () => ({
  K: 2, box: [-2.4, 2.4, -1.6, LINK + 1.6, -2.4, 2.4], blend: 0.1, core: STEEL[0],
  shapes: Array.from({ length: 11 }, (_, i) => { const y = i * (LINK / 10); const flat = i % 2; return { tag: 'link', hard: true, d: (x, v, z) => { const [u, w] = flat ? [x, z] : [z, x]; const l = max(0, abs(v - y) - 1.5); return hypot(hypot(u, l) - 1.3, w) - 0.52; } }; }),
  paint: (q) => (q.d > 0 ? 0 : steel(q, 0.1)),
});
/** A brass ball on a rod of glass, on a wooden foot, and wire round it. */
const post = () => ({
  K: 2, box: [-5.6, 5.6, -0.2, POST + 4.6, -5.6, 5.6], blend: 0.1, core: WOOD[0],
  shapes: [
    lathe('wood', [0, 2.6, 0], [[0, 3.6], [1, 4.8], [2.6, 5.2]]), hoop('bright', [0, 2.6, 0], 3.6, 0.6), path('glass', [[0, 2, 0], [0, POST - 4, 0]], 1.2, 1.2, H), ...[8, 13, 18].map((y) => ell('glass', [0, y, 0], [2.4, 1, 2.4], H)),
    helix('copper', [0, 3.6, 0], [0, 13, 0], 2.4, 0.5, 7), lathe('bright', [0, POST - 3, 0], [[0, 1.6], [1.4, 2.4]]), ell('ball', [0, POST, 0], [3.8, 3.8, 3.8], H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'glass' ? STAR[q.ny > 0.3 ? 1 : 2] : q.tag === 'ball' ? (abs(q.y - POST) < 0.5 ? STAR[0] : brass(q, 0.16)) : plainly(q)),
});

/** None of it is finished: a clock with its spring out; a world, a third of it still bare; four wheels and a crank that turn each other and nothing else; and a boiler, with a tap in it and no bottom. All stand on y 0. */
const HALVES = [
  () => ({
    K: 2.2, box: [-9, 11.6, -0.2, 22, -5, 5], blend: 0.1, core: BRASS[0],
    shapes: [
      lathe('case', [0, 12.6, -2], [[0, 7], [3.6, 7.4], [4.2, 6.6]], 'z'), hoop('bright', [0, 12.6, 2.1], 6.6, 0.6, 'z'), ...[[-1, 1.6], [1, 1.6]].map(([s, z]) => path('brass', [[s * 3, 7, z], [s * 5.4, 0.8, z * 1.6]], 0.9, 0.6, H)), path('brass', [[0, 7, -1.4], [0, 0.8, -3.6]], 0.9, 0.6, H),
      ...both((s) => cut(ell('bright', [s * 4.6, 19, 0], [2, 1.7, 1.7], H), (x, y) => 18.6 - y)), helix('steel', [2.4, 18.4, 1], [8.4, 20.6, 1.6], 1.4, 0.34, 6), path('red', [[0, 12.6, 2.8], [0, 17, 2.8]], 0.4, 0.3, H), path('red', [[0, 12.6, 2.8], [3.4, 10.6, 2.8]], 0.4, 0.3, H),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag !== 'case' ? plainly(q) : q.nz > 0.5 && hypot(q.x, q.y - 12.6) < 6.2 ? (hypot(q.x, q.y - 12.6) > 4.4 && wrap((atan2(q.x, q.y - 12.6) / TAU) * 13, 1) < 0.3 ? NIGHT[1] : HOSE[3]) : brass(q)),
  }),
  () => ({
    K: 2.2, box: [-8.6, 8.6, -0.2, 22.4, -8.6, 8.6], blend: 0.1, core: BRASS[0],
    shapes: [
      lathe('wood', [0, 2, 0], [[0, 4], [0.8, 5.4], [2, 5.6]]), path('bright', [[0, 2, 0], [0, 6, 0]], 0.9, 0.9, H), less(world('world', [0, 13, 0], 6.6, { n: 6 }), { d: (x, y, z) => max(hypot(x, y - 13, z) - 7.4, 4.4 - hypot(x, y - 13, z), -z + 0.4 * x, abs(wrap(atan2(x, z) * 2.4, 1) - 0.5) < 0.1 ? 0.3 : -9) }), ell('sun', [0, 13, 0], 4, H),
      { ...hoop('bright', [0, 13, 0], 8, 0.5, 'z', { h: 1.6 }) },
    ],
    paint: plain,
  }),
  () => ({
    K: 2.2, box: [-9.6, 11, -0.2, 21, -4.6, 6], blend: 0.1, core: BRASS[0],
    shapes: [
      slab('wood', [0, 1, 0], [9, 1, 3.6], 0.3), wheelAt('brass', [-3.6, 8.8, 0.6], 6, 0.7, 18, 5, { axis: 'z', deep: 1, arm: 0.6 }), wheelAt('red', [5, 6.8, 0.6], 3.8, 0.7, 12, 4, { axis: 'z', deep: 1, arm: 0.5 }), wheelAt('steel', [2.4, 15.6, -0.6], 3.6, 0.6, 11, 4, { axis: 'z', deep: 0.9, arm: 0.5 }), wheelAt('copper', [-5.6, 16.6, -0.6], 2.6, 0.6, 9, 0, { axis: 'z', deep: 0.8 }),
      ...[[-3.6, 8.8], [5, 6.8], [2.4, 15.6], [-5.6, 16.6]].map(([x, y]) => path('bright', [[x, y, -2.6], [x, y, 2.4]], 0.7, 0.7, H)), ...[[-3.6, 8.8], [5, 6.8]].map(([x, y]) => path('steel', [[x, 1.6, -2], [x, y, -2]], 0.7, 0.7, H)), path('steel', [[-3.6, 8.8, -2.2], [-5.6, 16.6, -2.2], [2.4, 15.6, -2.2], [5, 6.8, -2.2]], 0.5, 0.5, H),
      path('copper', [[5, 6.8, 2.4], [9, 7, 2.6], [9, 7, 5]], 0.6, 0.6, H),
    ],
    paint: plain,
  }),
  () => ({
    K: 2.2, box: [-7, 7.6, -0.2, 22, -7, 7.6], blend: 0.1, core: COPPER[0],
    shapes: [
      cut(loft('pot', 'y', [[2.6, 0, 0, 4.8, 4.8, 4.8], [8, 0, 0, 5.7, 5.7, 5.7], [14, 0, 0, 5.2, 5.2, 5.2], [18, 0, 0, 2.6, 2.6, 2.6]], H), (x, y, z) => (y < 6 ? 4 - hypot(x, z) : -9)), hoop('bright', [0, 4.4, 0], 5.2, 0.5), hoop('bright', [0, 13.4, 0], 5.3, 0.5),
      path('brass', [[0, 17.4, 0], [0, 20, 0], [2.6, 21, 0], [5, 19.4, 0]], 0.95, 0.8, H), lathe('dial', [0, 9, 4.6], [[0, 2.6], [1.8, 2.6]], 'z'), hoop('bright', [0, 9, 6.4], 2.5, 0.4, 'z'), path('red', [[-5.4, 8, 0], [-6.6, 8, 0]], 0.7, 1, H),
      ...[0, 1, 2, 3].map((i) => path('steel', [[cos(i * 1.57 + 0.8) * 4, 3.4, sin(i * 1.57 + 0.8) * 4], [cos(i * 1.57 + 0.8) * 5.6, 0.7, sin(i * 1.57 + 0.8) * 5.6]], 0.8, 0.6, H)),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'pot' ? (hypot(q.x, q.z) < 3.9 ? COPPER[0] : wrap(atan2(q.x, q.z) * 1.6, 1) < 0.08 ? COPPER[1] : vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 73) > 0.7 ? SEA[2] : copper(q)) : q.tag === 'dial' ? (q.nz > 0.5 ? (abs(q.x - (q.y - 9) * 0.8) < 0.3 && q.y > 8.8 ? RED[3] : HOSE[3]) : brass(q)) : plainly(q)),
  }),
];
const THINGS = { great: big('brass', 26, 6, 'red'), rose: big('red', 18, 5, 'bright'), steel: big('steel', 20, 4, 'copper'), sphere, chain, post, ...Object.fromEntries(HALVES.map((f, i) => [`half${i}`, f])) };
const things = new Map();
/** One of the things he throws about, by name. (None is carved before he is in a fight, and no two at once: it would be seen.) */
export function orsolenThing(id) {
  if (!things.has(id)) things.set(id, joinForms([], ORSOLEN_U, [[id, () => carveForm(THINGS[id]())]]).geos[id]);
  return things.get(id);
}
/** The next of them that is not carved yet; whether there was one. */
export function readyThing() {
  const id = Object.keys(THINGS).find((k) => !things.has(k));
  if (id) orsolenThing(id);
  return !!id;
}

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

/** What goes round him, by turns a wheel and a world: which of them, how far out, how high from his hips, and how large. */
export const WORK = [['gold', 24, 6, 1.15], ['ringed', 27, 13, 1], ['rose', 22.6, 9.4, 1], ['iron', 25.6, 2.6, 1.05], ['green', 23.6, 12, 0.95], ['gold', 27.4, 8, 0.72], ['ember', 24.4, 4, 1]];

const ONCE = {
  hips, hands, chest, collar, skirt, chart, plans, head, irisR: iris(0.78), irisL: iris(1.25), lensA: lensOf(LENSES.A.r, LENSES.A.out, 0xe4f2ff), lensB: lensOf(LENSES.B.r, LENSES.B.out, 0xffd2ac), lensC: lensOf(LENSES.C.r, LENSES.C.out, 0xc0f6e4), mane, capWorld, jaw, beardR: half('R'), beardL: half('L'),
  handR: hand(1), handL: hand(-1), staff, ringA: ring(STAFF.rings[0], 0.9, 'brass', [world('world', [0, STAFF.rings[0], 0], 1.1, { n: 2 })]), ringB: ring(STAFF.rings[1], 0.75, 'copper'), ringC: ring(STAFF.rings[2], 0.6, 'red', [world('world', [0, -STAFF.rings[2], 0], 0.9, { sea: SEA, land: HOSE, n: 8 })]), sun, mobile, spanner,
  gold: smallWheel('brass', 4, 14, 5, 'bright'), rose: smallWheel('red', 3.1, 11, 4, 'bright'), iron: smallWheel('steel', 3.4, 12, 4, 'copper'), ringed: smallWorld(2.2, { n: 3 }, true), green: smallWorld(1.9, { sea: SEA, land: HOSE, n: 9 }), ember: smallWorld(2.2, { sea: COPPER, land: BRASS, n: 5, band: true }), paper,
};
const TWICE = { ear, brow, tuft, globe, bowA: bow(BOWS.A, 1.2, { n: 7 }, 0.5), bowB: bow(BOWS.B, 1.4, { sea: COPPER, land: HOSE, n: 4 }, -0.45), arm, fore, thigh, shin, foot };
let form = null;
export function orsolenForm() {
  if (form) return form;
  const carved = (f) => () => carveForm(f());
  const list = Object.entries(ONCE).map(([k, f]) => [k, carved(f)]);
  for (const [k, f] of Object.entries(TWICE)) list.push([`${k}R`, carved(f), { twin: `${k}L` }]);
  return (form = joinForms([], ORSOLEN_U, list));
}
