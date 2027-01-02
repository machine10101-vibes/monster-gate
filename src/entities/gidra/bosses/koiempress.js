import * as THREE from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop as band, loft, path, vnoise, web } from '../../giantForm.js';
import { boom, hoop, lane, later, scatter, thud } from '../../grand/looks.js';
import { monsterEvents } from '../../monsterDice.js';
import { blade } from '../carve.js';
import { curl, curled, flip, placeOf, spot } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';
import { GOLD, JADE_R, LACQUER, LAMP_L, clamp01, glowing, lit, metal, plain, scaled, toneAt } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';

/**
 * The Koi Empress. There is a story that a carp which swims up the falls and through the gate at the top becomes a dragon. She did it, looked at the dragons, and
 * came back down. The pond comes with her wherever she goes, because nobody has liked to tell it to stay.
 */
const KIT = GRAND_KITS.koiempress.kit;
const { atan2, cos, max, min, PI, sin } = Math;
const [L, GILT, MIST] = [GIDRA_LOOKS.river, GIDRA_LOOKS.gold, GIDRA_LOOKS.cloud];
const MILK = [0x5c5a5e, 0x88847e, 0xb0a89c, 0xcec6b6, 0xe2dccc, 0xf4f0e4];
const EMBER = [0x300404, 0x5c0c08, 0x8a1a0e, 0xb02c14, 0xce4a20, 0xe67c40];
const WATER = [0x061826, 0x0c3048, 0x14506e, 0x287694, 0x5ca6bc, 0xb4dce4];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const sides = (f) => [1, -1].flatMap(f);
const joints = {
  body: [null, [0, 24, 6]],
  head: ['body', [0, 24, 14]], jaw: ['head', [0, 20.4, 20]],
  mid: ['body', [0, 24, -4]], rear: ['mid', [0, 24, -17]], stem: ['rear', [0, 24, -30]],
  tailU1: ['stem', [0, 26, -39]], tailU2: ['tailU1', [0, 33, -53]], tailD1: ['stem', [0, 22, -39]], tailD2: ['tailD1', [0, 16, -52]],
  'pec*': ['body', [7.6, 18.6, 10]], 'pecT*': ['pec*', [16, 14.6, 2]], 'pel*': ['mid', [4.4, 15.4, -8]], back1: ['body', [0, 34, 4]], back2: ['mid', [0, 33.6, -8]], keel: ['rear', [0, 16.4, -20]],
  'long1*': ['head', [3.4, 20.2, 25]], 'long2*': ['long1*', [8, 15.4, 23.6]], 'short*': ['head', [4, 22, 25]],
  surfL: [null, [9, 5, 2]], surfR: [null, [-9, 5, 2]], surfB: [null, [0, 4, -20]],
};
/** A fin like a hung silk: between each rib and the next from `t0` to `t1` of the way out. A rib is where it leaves her, where it ends, and how far it sags. */
const rib = ([a, b, sag = 0]) => (t) => a.map((v, i) => v + (b[i] - v) * t - (i === 1 ? sag * 4 * t * (1 - t) : 0));
const veil = (ribs, t0, t1, thick = 0.5) => {
  const R = ribs.map(rib);
  const end = t1 > 0.99;
  return R.slice(1).flatMap((r, i) => [Object.assign(web('veil', R[i](t0), R[i](t1), r(t0), r(t1), thick, { dip: end ? 0.16 : 0 }), { t0, t1 })]).concat(R.map((r) => path('ray', [r(t0), r((t0 + t1) / 2), r(t1)], 0.66 - t0 * 0.3, 0.66 - t1 * 0.36, { hard: true })));
};
const UP = [[[0, 27.6, -38], [0, 48, -62], -4], [[0, 27, -40], [0, 42, -76], -4], [[0, 25.4, -41], [0, 32, -82], -3]];
const LOW = [[[0, 20.4, -38], [0, 5, -59], 1], [[0, 21, -40], [0, 9, -73], 1], [[0, 22.8, -41], [0, 17, -81], 1]];
const PEC = [[[7.4, 20, 12], [29, 14.4, 2], -2], [[7.6, 18.4, 9.6], [28, 8, -12], -1], [[7.2, 16.8, 7], [18, 6.4, -21], 0]];
const disc = (x, y, z, r, turn, hand = 1) => curl('wave', [x, y, z], [1.7, r, r], [1, 0, 0], { turns: turn, hand, deep: 0.2 });
const surf = (s) => [
  disc(9.6 * s, 6.4, 11, 5.6, 1.9), disc(11 * s, 5.4, 1, 4.9, 1.7), disc(9.4 * s, 4.2, -8.4, 3.9, 1.6), disc(7.6 * s, 3.4, 18.6, 3, 1.5),
  loft('wave', 'z', [[-14, 7 * s, 1, 1, 0.6, 0.6], [-9, 8.6 * s, 1.8, 2.8, 2, 1.4], [0, 10 * s, 2, 3.4, 2.4, 1.6], [11, 9 * s, 2, 3.2, 2.6, 1.6], [19, 6.4 * s, 1.6, 2, 1.6, 1.2], [22, 5 * s, 1, 0.6, 0.6, 0.6]], { hard: true }),
  ...[[10.6, 12.2, 9], [11.6, 10.6, 13], [11.8, 10.2, 2.4], [12.6, 8.6, -1], [10.2, 8.2, -7], [8.6, 6.4, 20]].map(([x, y, z], i) => ell('foam', [x * s, y, z], 1 + (i % 3) * 0.24, { hard: true })),
];
const pieces = {
  body: { K: 1.6, shapes: [
    loft('koi', 'z', [[-9, 0, 24, 5.4, 7.4, 7], [-5, 0, 24, 7.9, 10.1, 9.6], [2, 0, 24, 8.9, 11, 10.4], [9, 0, 24, 8.6, 10.4, 9.8], [14, 0, 24, 7.4, 8.6, 8.6], [16.4, 0, 24, 5, 6, 6]]),
    // What an empress has in place of a neck.
    band('trim', [0, 24, 12.2], 9, 0.8, 'z', { sq: 1.13 }), ...Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * 0.3; return ell(i === 4 ? 'pearl' : 'jade', [sin(a) * 9.4, 24 - cos(a) * 10.4, 12.6], i === 4 ? 1.7 : 1.05, { hard: true }); }),
  ] },
  head: { K: 1.75, shapes: [
    loft('face', 'z', [[12, 0, 24, 6, 7, 7], [15, 0, 24, 7.7, 8.8, 8.4], [19, 0, 23.8, 7, 7.5, 7], [23, 0, 23, 5.4, 5.6, 4.6], [26.4, 0, 22, 3.6, 3.7, 2.2], [28.4, 0, 21.4, 2.2, 2, 1], [29, 0, 21.2, 0.8, 0.8, 0.6]]),
    ...sides((s) => [
      path('gill', [[6 * s, 31, 15.6], [8 * s, 27.6, 14], [8.6 * s, 23, 13], [7.6 * s, 18.4, 13.8], [5 * s, 15.6, 15.6]], 0.95, 0.8, { hard: true }),
      ell('socket', [6 * s, 25.6, 20.4], [1.5, 2.3, 2.4], { hard: true }), ell('eye', [6.9 * s, 25.7, 20.7], [1.05, 1.6, 1.7], { hard: true }), ell('pupil', [7.8 * s, 25.7, 21], [0.5, 0.9, 1], { hard: true }),
      path('rouge', [[5.6 * s, 28, 22.6], [7 * s, 28.3, 20], [7.4 * s, 28, 17]], 0.6, 0.4, { hard: true }), ell('nostril', [2 * s, 24.9, 25.6], [0.7, 0.5, 0.8], { hard: true }),
    ]),
    path('lip', [[-3.4, 20.8, 25.6], [-2, 21.2, 28], [0, 21.4, 29.2], [2, 21.2, 28], [3.4, 20.8, 25.6]], 0.95, 0.95, { hard: true }), ell('throat', [0, 20.6, 25], [2.8, 0.7, 3], { hard: true }),
    // The crown is small. It had to be let out twice all the same.
    band('trim', [0, 32.4, 17], 3.6, 0.7, 'y', { h: 1 }), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * TAU; return blade('trim', [sin(a) * 3.5, 32.4, 17 + cos(a) * 3.5], [sin(a) * 4.3, i % 2 ? 36 : 37.6, 17 + cos(a) * 4.3], 1, 0.5, [sin(a), 0, cos(a)], { at: 0.3, root: 0.8 }); }), ...[0, 2, 4, 6].map((i) => { const a = (i / 8) * TAU; return ell('pearl', [sin(a) * 4.5, 38, 17 + cos(a) * 4.5], 0.85, { hard: true }); }), ell('lacquer', [0, 33.8, 17], [2.9, 1.9, 2.9], { hard: true }), ell('jade', [0, 34, 21.2], [0.8, 1.1, 0.6], { hard: true }),
  ] },
  jaw: [loft('face', 'z', [[18.6, 0, 19.4, 3.8, 1.4, 1.2], [22, 0, 19.4, 3.7, 1, 1.8], [25.4, 0, 19.7, 2.8, 0.7, 1.4], [27.2, 0, 20, 1.2, 0.5, 0.6]]), path('lip', [[-2.8, 20, 24.8], [-1.6, 20, 26.9], [0, 20, 27.8], [1.6, 20, 26.9], [2.8, 20, 24.8]], 0.8, 0.8, { hard: true })],
  mid: { K: 1.6, shapes: [loft('koi', 'z', [[-22, 0, 24, 4.6, 6.4, 6], [-18, 0, 24, 6.7, 8.7, 8.3], [-11, 0, 24, 7.9, 10.1, 9.6], [-4, 0, 24, 8.4, 10.6, 10], [0, 0, 24, 6.4, 8.4, 8]])] },
  rear: { K: 1.6, shapes: [loft('koi', 'z', [[-34, 0, 24, 2.2, 3.4, 3.2], [-31, 0, 24, 3.6, 5.2, 4.9], [-25, 0, 24, 5.3, 7.2, 6.8], [-18, 0, 24, 6.8, 8.8, 8.4], [-14, 0, 24, 5, 7, 6.6]])] },
  stem: { K: 1.6, shapes: [loft('koi', 'z', [[-43, 0, 24, 0.7, 4, 4], [-40, 0, 24, 1.8, 4.1, 4.1], [-35, 0, 24, 2.7, 4.2, 4], [-31, 0, 24, 3.5, 5, 4.8], [-28, 0, 24, 2.4, 3.6, 3.4]]), band('trim', [0, 24, -36], 3.3, 0.5, 'z', { sq: 1.25 })] },
  tailU1: veil(UP, 0, 0.5), tailU2: veil(UP, 0.47, 1), tailD1: veil(LOW, 0, 0.5), tailD2: veil(LOW, 0.47, 1),
  'pec*': { K: 1.6, shapes: veil(PEC, 0, 0.52) }, 'pecT*': { K: 1.5, shapes: veil(PEC, 0.49, 1) },
  'pel*': { K: 1.5, shapes: veil([[[4.2, 16, -5.4], [13, 7.4, -13]], [[4.4, 15.2, -8], [11, 4.6, -21]], [[3.6, 15, -10.6], [6, 7, -25]]], 0, 1) },
  back1: veil([[[0, 33.8, 8], [0, 44.4, 3]], [[0, 34.4, 3], [0, 46, -6]], [[0, 34, -3], [0, 43.6, -12]]], 0, 1), back2: veil([[[0, 34, -4], [0, 43.4, -13]], [[0, 33.6, -9], [0, 40.6, -18.6]], [[0, 32.6, -14], [0, 37, -23]], [[0, 31.4, -18], [0, 33.4, -25]]], 0, 1),
  keel: veil([[[0, 16.6, -18], [0, 7, -27]], [[0, 17.4, -22], [0, 7.4, -33]], [[0, 18.6, -26], [0, 12, -35]]], 0, 1),
  'long1*': [path('beard', [[3.2, 20.4, 25.4], [6, 18.6, 25.4], [8.2, 15, 23.4]], 0.75, 0.55, { hard: true })], 'long2*': [path('beard', [[8, 15.4, 23.6], [9.6, 11.4, 21], [9.4, 7.8, 17]], 0.55, 0.28, { hard: true }), ell('trim', [8.2, 15, 23.5], 0.8, { hard: true })],
  'short*': [path('beard', [[3.8, 22.2, 24.8], [6.2, 22.4, 26], [8.4, 20.8, 25.6]], 0.55, 0.26, { hard: true })],
  surfL: { K: 1.4, bounds: [2, 16, 0, 15, -16, 24], shapes: surf(1), at: [9, 5, 2] }, surfR: { K: 1.4, bounds: [-16, -2, 0, 15, -16, 24], shapes: surf(1).map(flip), at: [-9, 5, 2] },
  surfB: { K: 1.4, bounds: [-9, 9, 0, 13, -36, -8], shapes: [disc(3.4, 5, -18, 4.4, 1.8), disc(-3.4, 4.2, -23, 3.6, 1.6), disc(0.6, 3, -29, 2.6, 1.5), loft('wave', 'z', [[-35, 0, 0.9, 0.6, 0.5, 0.5], [-28, 0, 1.4, 2.8, 1.4, 1], [-18, 0, 1.8, 5, 2, 1.4], [-11, 0, 1.2, 4, 1.2, 1], [-9, 0, 1, 1, 0.5, 0.5]], { hard: true }), ...[[3.4, 9.6, -19.6], [4.4, 8.6, -16], [-3.4, 8, -24.4], [0.6, 5.8, -30]].map((p, i) => ell('foam', p, 1 + (i % 2) * 0.3, { hard: true }))] },
};
/** Her own pattern: red over the back in islands, a gilt edge to some of them, and white for the rest. */
const isle = (q) => vnoise(q.x / 11 + 4, q.y / 12, q.z / 9 + 2.2, 11) + clamp01((q.y - 22) / 24) * 0.34 - 0.06;
const row = { u: (q) => atan2(q.x, q.y - 24) * 9, v: (q) => q.z, size: 2.8, edge: 0.2 };
const [white, red, gilt] = [scaled(MILK, { ...row, more: -0.14 }), scaled(EMBER, { ...row, more: -0.06 }), scaled(GOLD, { ...row, more: 0 })];
const silk = (q) => {
  const { s, t } = q.shape.at(q.x, q.y, q.z);
  const k = q.shape.t0 + (q.shape.t1 - q.shape.t0) * t;
  const fold = 0.1 * sin(s * PI * 4);
  if (k > 0.94 - 0.03 * sin(s * 9)) return toneAt(GOLD, lit(q, 0.1));
  return toneAt(k < 0.34 + 0.12 * sin(s * 7 + q.z * 0.2) ? EMBER : MILK, lit(q, fold + (k < 0.34 ? 0.04 - k * 0.2 : -0.08), { mottle: 0.05 }));
};
const paint = {
  koi: (q) => { const k = isle(q); return (k > 0.66 ? red : k > 0.62 ? gilt : white)(q); },
  face: (q) => (Math.hypot(q.x, (q.z - 17) * 0.7) < 5.2 && q.y > 26 ? plain(EMBER, -0.04, { mottle: 0.1 }) : plain(MILK, -0.1, { mottle: 0.08 }))(q), gill: plain(EMBER, 0.1, { mottle: 0.04 }), lip: plain(EMBER, 0.1), throat: plain(LACQUER, -0.3), rouge: plain(LACQUER, 0.06), nostril: () => 0x2a1612,
  socket: metal(GOLD, -0.06), eye: glowing(LAMP_L, 0.06), pupil: () => 0x0a0608, trim: metal(GOLD, 0.1), jade: metal(JADE_R, 0.16), pearl: metal(MILK, 0.14), lacquer: metal(LACQUER, 0.06),
  veil: silk, ray: (q) => toneAt(GOLD, lit(q, -0.02)), beard: plain(EMBER, 0.1), wave: curledWater(), foam: plain(MILK, 0.12, { mottle: 0.05 }),
};
function curledWater() { const c = curled(WATER, { inlay: MILK, more: 0.02 }); return (q) => (q.shape.coil ? c(q) : toneAt(WATER, lit(q, 0.04 + 0.16 * sin(q.z * 0.9 + q.y * 1.6)))); }

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
/** How far the tail of her is bent: up or down (`x`), and round to one side (`y`). */
const bent = (x, y = 0) => ({ mid: [x, y, 0], rear: [x * 1.2, y * 1.1, 0], stem: [x * 1.3, y * 1.2, 0] });
/** Her side fins: out and up (1), or laid back along her (-1). */
const fins = (k) => ({ 'pec*': [0, k < 0 ? 0.7 : 0, k * 0.7], 'pecT*': [0, k < 0 ? 0.3 : 0, k * 0.4], 'pel*': [0, 0, k * 0.5] });
const DRY = { 'surfL~': -0.99, 'surfR~': -0.99, 'surfB~': -0.99 };
const moves = {
  // She looks where she is going, and it is the other end one ought to be looking at.
  tailslap: {
    wind: 0.85,
    rows: [
      [-0.85, null], [-0.4, { ...bent(0.3), ...fins(0.6), pitch: 0.24, up: 0.1, head: [-0.3, 0, 0] }, 'io'], [-0.14, { ...bent(0.44), ...fins(0.8), pitch: 0.34, up: 0.12, head: [-0.4, 0, 0], tailU1: [0.3, 0, 0], tailD1: [0.3, 0, 0], shake: 0.008 }, 'out'],
      [0.01, { ...bent(-0.12), ...fins(-0.3), pitch: -0.14, up: 0.2, fwd: -0.24, head: [0.2, 0, 0], tailU1: [0.3, 0, 0], tailD1: [0.66, 0, 0], tailD2: [0.2, 0, 0], jaw: [0.4, 0, 0] }, 'in'], [0.14, { ...bent(-0.1), ...fins(-0.2), pitch: -0.13, up: 0.2, fwd: -0.24, tailU1: [0.1, 0, 0], tailD1: [0.6, 0, 0], tailD2: [0.2, 0, 0], shake: 0.016 }],
      [0.46, { ...bent(0.1, 0.1), ...fins(0.3), pitch: 0.06, up: 0.06 }, 'io'], [0.95, null, 'io'],
    ],
  },
  // Down into the water like a bow; up over a gate that is not there, and that she has been over before.
  leapthegate: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.8, { ...bent(0.2), ...fins(-0.6), pitch: 0.1, up: -0.24, fwd: -0.3, sq: 0.2, head: [-0.3, 0, 0] }, 'io'], [-0.66, { ...bent(0.26), ...fins(-0.8), pitch: 0, up: -0.3, fwd: -0.36, sq: 0.3, head: [-0.3, 0, 0] }],
      [-0.5, { ...bent(0.1), ...fins(-1), pitch: -0.24, up: 1, gone: 0.14, head: [-0.2, 0, 0], ...DRY }, 'in'], [-0.38, { ...bent(0.1), ...fins(-1), pitch: -0.6, up: 1.7, gone: 0.38, head: [-0.1, 0, 0], ...DRY }, 'out'], [-0.2, { ...bent(0.34), ...fins(0.9), pitch: 0.1, up: 2, gone: 0.72, head: [0.2, 0, 0], ...DRY }, 'io'], [-0.08, { ...bent(0.3), ...fins(1), pitch: 0.74, up: 1.4, gone: 0.92, head: [-0.2, 0, 0], ...DRY }, 'io'],
      [0.01, { ...bent(0.1), ...fins(1), pitch: 0.16, up: -0.42, gone: 1, head: [-0.3, 0, 0], jaw: [0.5, 0, 0], sq: 0.3 }, 'in'], [0.12, { ...bent(0.3), ...fins(1.1), pitch: -0.06, up: -0.44, gone: 1, head: [-0.3, 0, 0], sq: 0.5, shake: 0.016 }, 'out'], [0.4, { ...bent(0.1, 0.2), ...fins(0.4), up: 0.1, gone: 1 }, 'io'], [0.76, { ...bent(0, -0.14), ...fins(0.1), up: 0.02, gone: 1 }, 'io'], [1.25, null, 'io'],
    ],
  },
  // She blows them for her own amusement.
  bubblecourt: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.9, { ...bent(-0.1), ...fins(0.5), pitch: 0.16, head: [0.3, 0, 0], jaw: [0.2, 0, 0], 'body~': 0.04 }, 'io'], [-0.66, { ...bent(0.2), ...fins(0.8), pitch: -0.5, up: 0.3, head: [-0.3, 0, 0], jaw: [0.75, 0, 0], glow: 0.3 }, 'out'], [-0.1, { ...bent(0.24), ...fins(1), pitch: -0.56, up: 0.36, head: [-0.36, 0, 0], jaw: [0.6, 0, 0], shake: 0.006 }],
      [0.04, { ...bent(0.1), ...fins(-0.4), pitch: -0.1, up: 0.16, head: [0.3, 0, 0], jaw: [0.05, 0, 0] }, 'in'], [0.4, { ...bent(0.04, 0.16), ...fins(0.3), head: [0.1, 0, 0.1] }, 'io'], [1.05, null, 'io'],
    ],
    stage(put, s, { m }) {
      const w = m.windAt || m;
      KIT.spots('bubblecourt', w.x, w.z, w.yaw).forEach((q, n) => {
        const t = s + 0.66 - n * 0.045;
        const end = 0.03 + n * 0.02;
        if (t < 0 || s > end) return;
        const k = min(1, t / (0.66 - n * 0.045 + end));
        const from = spot(w.x, w.z, w.yaw, 3);
        const e = k * k * (3 - 2 * k);
        put(`b${n}`, BUBBLE, from[0] + (q.x - from[0]) * e, m.y + 4 + sin(PI * min(1, k * 1.1)) * 3 - 3.2 * k ** 4, from[1] + (q.z - from[1]) * e, { ry: n + s * 2, s: min(1, 0.3 + k * 1.6) * (1 + 0.05 * sin(s * 18 + n)) * (0.84 + (n % 3) * 0.14) });
      });
    },
  },
  // Her sleeves, if she had any, out before her; and the pond goes where they point.
  silkcurrent: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.6, { ...bent(0.06, 0.4), ...fins(0.9), fwd: -0.4, turn: -0.3, up: 0.1, head: [0, 0.3, 0] }, 'io'], [-0.16, { ...bent(0.06, 0.55), ...fins(1.1), fwd: -0.6, turn: -0.44, up: 0.14, head: [0, 0.44, 0], jaw: [0.2, 0, 0], glow: 0.3 }, 'out'],
      [0.03, { ...bent(0, -0.3), ...fins(-1), fwd: 0.5, turn: 0.1, pitch: 0.12, head: [-0.1, 0, 0], jaw: [0.6, 0, 0], tailU1: [0, -0.5, 0], tailD1: [0, -0.5, 0] }, 'in'], [0.28, { ...bent(0, 0.3), ...fins(-0.8), fwd: 0.4, turn: -0.06, pitch: 0.1, jaw: [0.5, 0, 0], tailU1: [0, 0.4, 0], tailD1: [0, 0.4, 0] }, 'io'], [0.5, { ...bent(0, -0.26), ...fins(-0.6), fwd: 0.3, turn: 0.06, pitch: 0.06, jaw: [0.4, 0, 0] }, 'io'], [1.1, null, 'io'],
    ],
  },
  // Round after her own tail until the whole room is going round after it.
  goldenwhirl: {
    wind: 1.2,
    rows: [
      [-1.2, null], [-0.6, { ...bent(0, 0.5), ...fins(0.6), up: 0.14, turn: 0.3, roll: -0.16, head: [0, -0.3, 0] }, 'io'], [-0.2, { ...bent(0, 0.68), ...fins(0.8), up: 0.2, spin: 0.9, roll: -0.24, head: [0, -0.4, 0], glow: 0.5 }, 'io'],
      [0.04, { ...bent(0.02, 0.74), ...fins(1), up: 0.24, spin: PI, roll: -0.3, head: [0, -0.4, 0], glow: 1 }, 'in'], [0.5, { ...bent(0.02, 0.7), ...fins(1), up: 0.24, spin: TAU * 2, roll: -0.26, head: [0, -0.4, 0], glow: 0.8 }, 'lin'], [0.74, { ...bent(0, 0.2), ...fins(0.6), up: 0.1, spin: TAU * 2, roll: 0.06 }, 'out'], [1.25, null, 'io'],
    ],
  },
};
const habits = [
  ['looks for crumbs', [[0.3, null], [1, { pitch: 0.34, up: -0.02, head: [0.3, 0, 0], ...bent(-0.14), ...fins(0.3) }, 'io'], ...[1.3, 1.6, 1.9, 2.2].map((t, i) => [t, { pitch: 0.36, up: -0.04, head: [0.34, 0, 0], jaw: [i % 2 ? 0 : 0.5, 0, 0], ...bent(-0.14, i % 2 ? 0.1 : -0.1), ...fins(0.3) }, 'io']), [3, null, 'io']]],
  ['shows a fin', [[0.3, null], [1, { roll: 0.5, up: 0.16, tailD1: [0.3, 0, 0], ...bent(0, 0.24), ...fins(1.2), head: [0, 0.3, 0] }, 'io'], [2, { roll: 0.56, up: 0.16, tailD1: [0.3, 0, 0], ...bent(0, 0.3), ...fins(1), head: [0, 0.4, 0] }, 'io'], [2.5, { roll: -0.3, up: 0.1, tailD1: [0.2, 0, 0], ...bent(0, -0.2), ...fins(0.6) }, 'io'], [3.2, null, 'io']]],
  ['yawns', [[0.3, null], [1, { pitch: -0.2, head: [-0.3, 0, 0], jaw: [0.9, 0, 0], ...fins(0.9), ...bent(0.1), 'long1*': [-0.5, 0, 0.3] }, 'io'], [1.7, { pitch: -0.22, head: [-0.34, 0, 0], jaw: [1, 0, 0], ...fins(1), ...bent(0.12), 'long1*': [-0.6, 0, 0.3] }], [2.1, { jaw: [0, 0, 0], head: [0.1, 0, 0], ...fins(0) }, 'in'], [2.7, null, 'io']]],
];
const wag = (ids, o) => ids.map((id) => ({ joints: [id], ...o }));
export const SPEC = {
  U: 0.05, K: 1.7, joints, pieces, paint, bounds: [-30, 30, 0, 52, -84, 32],
  chains: [
    { joints: ['mid', 'rear', 'stem'], sway: 0.17, lag: 0.8, rate: 1.9, stiff: 50, damp: 6, turn: 1.3 }, { joints: ['tailU1', 'tailU2'], sway: 0.24, lag: 1, rate: 1.9, lift: 0.08, stiff: 30, damp: 5, weight: 0.3 }, { joints: ['tailD1', 'tailD2'], sway: 0.24, lag: 1.1, rate: 1.9, lift: -0.08, stiff: 30, damp: 5, weight: 0.3 },
    { joints: ['pecL', 'pecTL'], axis: 'z', sway: 0.2, lag: 0.9, rate: 1.5, lift: 0.06, stiff: 40 }, { joints: ['pecR', 'pecTR'], axis: 'z', sway: -0.2, lag: 0.9, rate: 1.5, lift: 0.06, stiff: 40 }, { joints: ['pelL'], axis: 'z', sway: 0.18, rate: 1.5, lag: 1.6, stiff: 40 }, { joints: ['pelR'], axis: 'z', sway: -0.18, rate: 1.5, lag: 1.6, stiff: 40 },
    ...wag(['back1', 'back2', 'keel'], { axis: 'z', sway: 0.08, rate: 1.9, lag: 1.2, stiff: 40 }), { joints: ['long1L', 'long2L'], sway: 0.16, lift: 0.16, rate: 1.3, trail: -0.3, stiff: 30, damp: 4 }, { joints: ['long1R', 'long2R'], sway: 0.16, lift: 0.16, rate: 1.4, trail: -0.3, stiff: 30, damp: 4 },
  ],
  gait: { drift: 0.07, pace: 0.4, lean: 0.8 },
  neck: [['head', 0.5]],
  stand: fins(0.05), hunt: { up: 0.02, head: [0.06, 0, 0], ...fins(0.2), jaw: [0.14, 0, 0] },
  moves, habits,
  tick(m, dt, k) {
    // The water keeps to the floor, and goes round her feet, or would.
    const [l, r, b] = [k.p.surfL, k.p.surfR, k.p.surfB];
    for (const [i, o] of [l, r, b].entries()) {
      o.position.y += 0.03 * sin(k.t * 2.3 + i * 2);
      o.position.z += (m.pup.ahead || 0) + 0.05 * sin(k.t * 1.7 + i * 1.4);
      o.rotation.x += 0.05 * sin(k.t * 2.1 + i * 1.7);
      if (k.dead) o.scale.multiplyScalar(max(0.001, 1 - k.u * 0.9));
    }
  },
  dies: {
    gone: 3.2, falls: 1.1,
    rows: [
      [0, {}], [0.3, { ...bent(-0.2, 0.3), ...fins(1), pitch: -0.4, up: 0.24, jaw: [0.8, 0, 0], head: [-0.2, 0, 0] }, 'out'], [0.7, { ...bent(0.2, -0.3), ...fins(0.4), pitch: 0.1, up: 0.3, roll: 0.5, jaw: [0.3, 0, 0] }, 'io'],
      // On her side on the dry floor, which has not happened to her since the falls.
      [1.1, { ...bent(0, 0.14), ...fins(-0.3), up: -0.72, roll: 1.44, jaw: [0.6, 0, 0], sq: 0.3 }, 'in'], [1.3, { ...bent(0, 0.5), ...fins(0.2), up: -0.66, roll: 1.44, jaw: [0.1, 0, 0] }, 'out'], [1.5, { ...bent(0, 0.06), ...fins(-0.3), up: -0.74, roll: 1.46, jaw: [0.5, 0, 0], sq: 0.1 }, 'in'], [1.74, { ...bent(0, 0.3), ...fins(0), up: -0.72, roll: 1.46, jaw: [0.1, 0, 0] }, 'out'], [1.9, { ...bent(0, 0.04), ...fins(-0.3), up: -0.75, roll: 1.48, jaw: [0.4, 0, 0] }, 'in'], [2.8, { ...bent(0, 0.02), ...fins(-0.3), up: -0.76, roll: 1.48, jaw: [0.2, 0, 0], glow: -0.1 }, 'io'],
    ],
    balls: [['body', 0, 0, 0, 8.6], ['mid', 0, 0, -6, 7.8], ['head', 0, 0, 4, 7]],
  },
  strikers: [['head', 'claw']],
};

/** One bubble, with the light of the hall sliding about on it. */
const BUBBLE = () => {
  const g = new THREE.Group();
  const skin = (color, opacity, side) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side, depthWrite: false });
  const ball = new THREE.IcosahedronGeometry(1.25, 2);
  g.add(new THREE.Mesh(ball, skin(0x9ad4e8, 0.24, THREE.FrontSide)), new THREE.Mesh(ball, skin(0xe8fbff, 0.2, THREE.BackSide)));
  for (const [x, y, z, r] of [[0.5, 0.7, 0.72, 0.2], [0.24, 0.96, 0.6, 0.1], [-0.6, -0.5, 0.8, 0.13], [-0.4, 0.5, -0.98, 0.16]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(r * 2, r * 2, r * 2), skin(0xffffff, 0.9, THREE.FrontSide)); o.position.set(x, y, z); g.add(o); }
  return g;
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
/** Water where it lands: a wall of it up, and the rest of it everywhere. */
const splash = (g, x, y, z, r, k = 1) => {
  g.vfx.ring(x, y + 0.1, z, { color: L.hi, r0: r * 0.2, r1: r, life: 0.4, thick: 0.3 });
  for (let n = 0; n < 8; n++) { const a = (n / 8) * TAU; const [px, pz] = spot(x, z, a, r * 0.55); g.vfx.geyser?.(px, y, pz, { height: 2.2 * k, color: L.hue }); scatter(g, px, y + 0.4, pz, [L.hi, L.hue, 0x9ad4e8], 5, 4 * k, 0.15, 1, 11, 6 * k); }
  g.vfx.plume(x, y + 0.5, z, { color: [L.hi, MIST.hue], count: 8, spread: r * 0.4, out: 1.5, up: 2.4, size: 1.1, life: 0.9, grow: 2, alpha: 0.4 });
};
export default puppetBoss('koiempress', SPEC, {
  look: L, rageText: 'The pond is rising!', height: 2.9, flare: [0.2, 0.4, 0.5], head: { up: 0, fwd: 0.8 },
  tones: { tailslap: [200, 0.6, 'triangle'], leapthegate: [320, 1, 'sine'], bubblecourt: [620, 0.8, 'sine'], silkcurrent: [240, 1, 'sine'], goldenwhirl: [440, 1, 'triangle'] },
  live(m, i) {
    const g = m.game;
    for (const { R } of monsterEvents(m, 'drips', i.wind || i.hit ? 16 : 5)) { const id = ['stem', 'pecTL', 'pecTR', 'mid', 'keel'][(R() * 5) | 0]; const p = placeOf(m, SPEC, id, [0, -4, 0]); g.fx.emit?.(p.x, p.y, p.z, (R() - 0.5) * 1.4, 0.4, (R() - 0.5) * 1.4, [L.hi, 0x9ad4e8][(R() * 2) | 0], 0.11, 1, 9); }
    if (i.hit === 'goldenwhirl' && i.at < 0.6) for (const { R } of monsterEvents(m, 'whirls', 70)) { const a = R() * TAU; const r = 8 - 4 * R(); g.fx.emit?.(m.x + sin(a) * r, m.y + 0.3 + R() * 1.6, m.z + cos(a) * r, -sin(a) * 9 + cos(a) * 9, 1, -cos(a) * 9 - sin(a) * 9, [GILT.hue, GILT.hi, L.hue][(R() * 3) | 0], 0.14, 0.6, 0); }
  },
  strikes: {
    tailslap(m, { g, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1 });
      splash(g, q.x, q.y, q.z, q.r);
      thud(g, 50, 240, 0.3);
      sfx(520, 0.4, 'sawtooth', 0.08, -380);
      shake(0.7);
    },
    leapthegate(m, { g, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.2 });
      splash(g, q.x, q.y, q.z, q.r, 1.5);
      hoop(g, GILT, q.x, q.y, q.z, 1, q.r, { secs: 0.2, n: 10, k: 0.5, heave: false });
      thud(g, 36, 110, 0.38);
      sfx(900, 0.7, 'sawtooth', 0.08, -700);
      shake(1);
    },
    bubblecourt(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('bubblecourt', x, z, yaw).forEach((q, n) => later(g, 0.02 + 0.02 * n, () => { boom(g, L, q.x, y, q.z, s.r, { k: 0.6, crack: false, light: n % 3 ? 0 : 2 }); scatter(g, q.x, y + 1, q.z, [L.hi, 0x9ad4e8, L.hue], 10, 5, 0.13, 0.9, 9, 3); g.vfx.ring(q.x, y + 1, q.z, { color: L.hi, r0: 1.2, r1: 2.4, life: 0.24, thick: 0.1 }); sfx(880 + (n * 167) % 620, 0.1, 'sine', 0.1, 500); }));
      shake(0.35);
    },
    silkcurrent(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (let n = 0; n < 3; n++) later(g, 0.12 * n, () => lane(g, L, x, y, z, yaw, 1, s.l, s.w * (1 - n * 0.2), { secs: 0.26, k: 0.8 - n * 0.2, tear: n === 0, streak: n === 0 }));
      for (let n = 0; n < 22; n++) later(g, 0.014 * n, () => { const [px, pz] = spot(x, z, yaw, 1 + n, sin(n * 0.8) * s.w * 0.34); scatter(g, px, y + 0.7 + 0.5 * cos(n * 0.8), pz, [L.hi, L.hue, 0x9ad4e8, EMBER[4]], 6, 4, 0.16, 0.9, 8, 3); if (n % 3 === 0) g.vfx.plume(px, y + 0.3, pz, { color: [L.hi, L.hue], count: 3, spread: 1, out: 0.5, up: 1.2, size: 1, life: 0.7, grow: 2, alpha: 0.45, dir: { x: sin(yaw) * 9, z: cos(yaw) * 9 } }); });
      sfx(260, 0.9, 'sawtooth', 0.09, 420);
      thud(g, 46, 320, 0.24);
      shake(0.6);
    },
    goldenwhirl(m, { g, s, x, y, z, yaw, sfx, shake }) {
      // It closes: what was at the edge of it comes in.
      for (let n = 0; n < 4; n++) later(g, 0.11 * n, () => { g.vfx.ring(x, y + 0.2 + n * 0.3, z, { color: n % 2 ? GILT.hue : L.hi, r0: s.r, r1: 1.4, life: 0.36, thick: 0.4 }); g.vfx.slashArc(x, y + 0.5 + n * 0.5, z, yaw + n * 1.7, { radius: s.r * (0.98 - n * 0.16), thick: 1.5, sweep: 5.6, color: n % 2 ? L.hue : GILT.hue, life: 0.4 }); });
      for (let n = 0; n < 10; n++) later(g, 0.03 * n, () => { const [px, pz] = spot(x, z, yaw + n * 1.26, s.r * (0.86 - 0.05 * n)); boom(g, n % 2 ? L : GILT, px, y, pz, 1.9, { k: 0.5, crack: n % 3 === 0, light: 0 }); });
      sfx(180, 1, 'triangle', 0.16, 420);
      sfx(660, 0.8, 'sine', 0.1, -300);
      shake(0.65);
    },
  },
});
