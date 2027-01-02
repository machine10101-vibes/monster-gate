import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop, lathe, links, path, slab } from '../../giantForm.js';
import { monsterEvents } from '../../monsterDice.js';
import { beam, boom, chime, drip, edge, gather, hoop as ringOf, lane, later, rise, scatter, thud } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AMBER, AMBER_L, AQUA, AQUA_L, GLASS, ROSE, ROSE_L, VIOLET_L, crystal, glowing, metal, over, plain, vnoise } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';
import { SEVEN, carved, last } from '../vault.js';

/**
 * The Thousand-Light: it hung in the middle of the vault for nine hundred years and was lit every evening, and nobody ever once looked at it and not at what it shone on.
 * So it came down. It goes about on its own arms, and there is some of the ceiling still on the end of its chain.
 */
const KIT = GRAND_KITS.candelabrum.kit;
const { atan2, cos, hypot, max, min, PI, sin } = Math;
const [L, WAX, LIT] = [GIDRA_LOOKS.burn, GIDRA_LOOKS.wax, GIDRA_LOOKS.prism];
const SMOKE = { ...GIDRA_LOOKS.geode, hi: 0x6a5a84, hue: 0x3a3050, deep: 0x1a1428 };

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const BRASS = [0x1a0e0a, 0x38200f, 0x60401a, 0x8c642c, 0xb89050, 0xecd098];
const joints = {
  body: [null, [0, 30, 0]],
  head: ['body', [0, 40, 0]],
  'brow*': ['head', [1.2, 43.8, 8]],
  jaw: ['head', [0, 35.6, 7]],
  tier2: ['body', [0, 51, 0]],
  tier3: ['tier2', [0, 61, 0]],
  crown: ['tier3', [0, 68, 0]],
  chain1: ['crown', [0, 71, 0]], chain2: ['chain1', [0, 77, -0.6]], chain3: ['chain2', [0, 83, -2.6]], chain4: ['chain3', [0, 88, -6.4]], chain5: ['chain4', [0, 91, -11.6]],
  plumb: ['body', [0, 22, 0]],
  fringe: ['tier2', [0, 50, 0]],
};
/** A candle: a cup, a collar of wax run down over it, and a stick of crystal. */
const candle = (tag, x, y, z, h, r = 1.5) => [
  lathe('brass', [x, y + 1.4, z], [[0, r + 1], [0.9, r + 0.9], [1.6, r * 0.6], [2.6, r * 0.5]]), ell('wax', [x, y + 1.9, z], [r + 0.6, 0.9, r + 0.6], { hard: true }),
  ...[0.4, 2.3, 4.1].map((a, i) => path('wax', [[x + sin(a) * (r + 0.6), y + 1.9, z + cos(a) * (r + 0.6)], [x + sin(a) * (r + 1.1), y - 0.6 - i, z + cos(a) * (r + 1.1)]], 0.6, 0.44, { hard: true })),
  shard(tag, [x, y + 1.6, z], [0, 1, 0], h, r, { n: 6, tip: 0.12, r0: 1 }),
];
const flame = (x, y, z, k = 1) => [shard('flame', [x, y - 0.3, z], [0, 1, 0], 5.4 * k, 1.35 * k, { n: 5, tip: 0.72, r0: 0.5 })];
const STICKS = ['violet', 'rose', 'aqua', 'amber'];
/** Every flame of it is its own, so that it can be put out. */
const FLAMES = [];
const lit = (on, x, y, z, k) => { const id = `flame${FLAMES.length}`; joints[id] = [on, [x, y, z]]; FLAMES.push(id); return [id, flame(x, y, z, k)]; };
const pieces = {
  body: [
    lathe('brass', [0, 52, 0], [[0, 1.6], [1.4, 3], [2.6, 1.7], [5, 1.5], [7.4, 2.4], [8.4, 3.6], [16.6, 3.6], [17.6, 4.6], [18.6, 2.6], [20, 2.2], [21.6, 6.2], [23.4, 6.8], [25, 5], [26.4, 2.6], [28.6, 2], [30, 1]]),
    // The lamp in the middle of it, in its cage.
    ell('lamp', [0, 40, 0], [5.2, 4.6, 5.2], { hard: true }), ...[0.9, 1.7, 2.5, 3.14, 3.78, 4.58, 5.38].map((a) => path('brass', [[sin(a) * 3.6, 44.6, cos(a) * 3.6], [sin(a) * 6.1, 40, cos(a) * 6.1], [sin(a) * 4, 35, cos(a) * 4]], 0.6, 0.6, { hard: true })),
    hoop('bright', [0, 29.6, 0], 6.9, 0.8, 'y', { h: 1.4 }), ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * TAU + 0.5; return ell('gem', [sin(a) * 6.8, 31, cos(a) * 6.8], [0.9, 0.9, 0.9], { hard: true }); }),
  ],
  // The face that was on it, as there is on such things: a sun, and a stupid one. It has learnt.
  head: [
    ell('sun', [0, 40, 6.4], [6.8, 7.2, 2.6], { hard: true }), ell('brass', [0, 39.4, 9.4], [1.2, 2.8, 1.4], { hard: true }), slab('brass', [0, 37.2, 9.8], [1.8, 0.8, 1], 0.5),
    ...[-1, 1].flatMap((s) => [ell('dark', [s * 3, 41.8, 8.4], [2.2, 1.9, 1.1], { hard: true }), ell('eye', [s * 3, 41.6, 9], [1.3, 1.2, 0.9], { hard: true }), ell('sun', [s * 4.3, 38, 8], [1.9, 1.6, 1.2], { hard: true })]), ell('mouth', [0, 35.4, 7.9], [3.3, 1.7, 1.3], { hard: true }),
    ...[-2.2, -0.8, 0.8, 2.2].map((x) => shard('tooth', [x, 36.9, 8.9], [0, -1, 0], 2, 0.66, { n: 4, back: 0.4 })),
    ...Array.from({ length: 15 }, (_, i) => { const a = -2.5 + (i / 14) * 5; return shard(i % 2 ? 'brass' : 'sun', [sin(a) * 6.2, 40 + cos(a) * 6.6, 5.8], [sin(a), cos(a), 0.14], i % 2 ? 4 : 6.8, 1.35, { n: 4, back: 1, tip: 0.8, turn: PI / 4, flat: 0.7 }); }),
  ],
  'brow*': [path('brass', [[1.1, 43.8, 9], [3.4, 44.9, 9], [5.6, 43.6, 7.9]], 0.9, 0.6, { hard: true })],
  jaw: [path('sun', [[-3.6, 35, 7.6], [0, 32.4, 9.4], [3.6, 35, 7.6]], 1.1, 1.1, { hard: true }), ...[-1.4, 0, 1.4].map((x) => shard('tooth', [x, 33.2, 9.1], [0, 1, 0], 1.9, 0.6, { n: 4, back: 0.3 })), shard('wax', [0, 32.4, 9], [0, -1, 0.06], 5, 1, { n: 5, back: 0.4, tip: 0.8 })],
  tier2: [
    hoop('bright', [0, 51, 0], 4, 0.9, 'y', { h: 1.5 }), lathe('brass', [0, 62, 0], [[0, 1.3], [2, 2.6], [3.4, 1.2], [6, 1.2], [8, 2.8], [10.6, 3.2]]), hoop('brass', [0, 52.4, 0], 10.4, 0.7, 'y'),
  ],
  tier3: [hoop('bright', [0, 61, 0], 2.8, 0.8, 'y', { h: 1.3 }), lathe('brass', [0, 69, 0], [[0, 1.2], [1.6, 2], [3, 1], [5, 1.1], [7, 2.2], [8.4, 2.2]])],
  crown: [hoop('bright', [0, 68.6, 0], 3.2, 0.7, 'y', { h: 1.2 }), ...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * TAU; return shard('spike', [sin(a) * 3.2, 68.8, cos(a) * 3.2], [sin(a) * 0.4, 1, cos(a) * 0.4], 4.2, 0.9, { n: 4, back: 0.6, tip: 0.7 }); }), hoop('brass', [0, 70.6, 0], 1.5, 0.6, 'x', { h: 1 })],
  // What it came down on.
  ...Object.fromEntries([[[0, 71, 0], [0, 77, -0.6]], [[0, 77, -0.6], [0, 83, -2.6]], [[0, 83, -2.6], [0, 88, -6.4]], [[0, 88, -6.4], [0, 91, -11.6]], [[0, 91, -11.6], [0, 91.4, -17]]].map(([a, b], i) => [`chain${i + 1}`, [...links('iron', a, b, 0, 1.7).slice(0, -1), ...(i < 4 ? [] : [slab('stone', [0, 91.6, -19.4], [3.4, 2.6, 3], 0.4, { rot: [0.3, 0.4, 0.2] }), slab('stone', [1.4, 93.6, -20.4], [2, 1.6, 2], 0.3, { rot: [0.5, 0.1, 0.6] }), hoop('brass', [0, 91.6, -17], 1.8, 0.8, 'x')])]])),
  plumb: [ell('brass', [0, 21.6, 0], [2.4, 1.4, 2.4], { hard: true }), shard('drop', [0, 21.4, 0], [0, -1, 0], 11, 3.1, { n: 6, tip: 0.6, r0: 0.4 }), ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * TAU; return shard('drop', [sin(a) * 3.4, 21.6, cos(a) * 3.4], [sin(a) * 0.24, -1, cos(a) * 0.24], 5.4, 1, { n: 4, tip: 0.7, r0: 0.4 }); })],
  fringe: { K: 1.5, shapes: Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU + 0.196; const r = 10.4; return [shard('drop', [sin(a) * r, 51.6, cos(a) * r], [0, -1, 0], i % 2 ? 4.4 : 6.6, i % 2 ? 0.8 : 1.05, { n: 4, tip: 0.55, r0: 0.3 })]; }).flat() },
};
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * TAU + TAU / 16;
  const [s, c] = [sin(a), cos(a)];
  const at = (r, y) => [s * r, y, c * r];
  pieces.tier2.push(path('brass', [at(2.4, 54), at(7, 50), at(12, 50), at(15, 54)], 1, 0.8, { hard: true }), path('brass', [at(7, 50.4), at(9.4, 53.4), at(7.6, 54.4)], 0.7, 0.4, { hard: true }), ...candle(STICKS[i % 4], ...at(15, 55), 6 + (i % 3) * 1.4));
  const [id, f] = lit('tier2', s * 15, 62.8 + (i % 3) * 1.4, c * 15, 0.95);
  pieces[id] = f;
}
for (let i = 0; i < 5; i++) {
  const a = (i / 5) * TAU;
  const [s, c] = [sin(a), cos(a)];
  const at = (r, y) => [s * r, y, c * r];
  pieces.tier3.push(path('brass', [at(1.6, 63), at(5, 60.4), at(8.4, 64)], 0.9, 0.7, { hard: true }), ...candle(STICKS[(i + 1) % 4], ...at(8.6, 65), 4.6 + (i % 2) * 1.4, 1.2));
  const [id, f] = lit('tier3', s * 8.6, 71.4 + (i % 2) * 1.4, c * 8.6, 0.8);
  pieces[id] = f;
}
/* The six it walks on, carved going straight ahead of where they hang: each is turned to its own foot. */
const LEGS = [[0.78, 1], [1.66, 1.1], [2.62, 1.04]];
LEGS.forEach(([a, k], i) => {
  const [x, z] = [sin(a) * 6.4, cos(a) * 6.4];
  const box = [-4, 16, -2, 64, -12, 40];
  joints[`coxa${i}*`] = ['body', [x, 30, z]];
  joints[`hip${i}*`] = [`coxa${i}*`, [x, 29.6, z + 1]];
  joints[`shin${i}*`] = [`hip${i}*`, [x, 38, z + 13 * k]];
  joints[`foot${i}_*`] = [`shin${i}*`, [x, 3, z + 21 * k]];
  pieces[`coxa${i}*`] = [ell('bright', [x, 29.8, z], [1.9, 1.9, 1.9], { hard: true })];
  pieces[`hip${i}*`] = { K: 1.55, bounds: box, shapes: [path('brass', [[x, 29.6, z + 1], [x, 27, z + 5 * k], [x, 30.6, z + 10 * k], [x, 38, z + 13 * k]], 1.7, 1.5, { hard: true }), path('brass', [[x, 28, z + 7.4 * k], [x, 32.4, z + 6 * k], [x, 34.4, z + 8 * k], [x, 33, z + 9 * k]], 1, 0.5, { hard: true }), ...[4, 8].map((d) => shard('drop', [x, 26.8 + (d - 4) * 0.4, z + d * k], [0, -1, 0], 4.4, 0.9, { n: 4, tip: 0.6, r0: 0.3 })), ...candle(STICKS[i], x, 39, z + 13 * k, 7.4, 1.7)] };
  pieces[`shin${i}*`] = { K: 1.45, bounds: box, shapes: [ell('bright', [x, 37.4, z + 13 * k], [2, 1.6, 2], { hard: true }), path('brass', [[x, 38, z + 13 * k], [x, 32, z + 18.6 * k], [x, 20, z + 22.6 * k], [x, 9, z + 20.6 * k], [x, 3.4, z + 21 * k]], 1.6, 1, { hard: true }), path('brass', [[x, 22, z + 22.4 * k], [x, 19, z + 26 * k], [x, 22.6, z + 26.8 * k], [x, 23.4, z + 25 * k]], 0.9, 0.5, { hard: true }), hoop('bright', [x, 9.4, z + 20.7 * k], 1.4, 0.6, 'y'), path('wax', [[x, 36, z + 15.4 * k], [x + 0.6, 29, z + 20.8 * k]], 1, 0.6, { hard: true })] };
  pieces[`foot${i}_*`] = { bounds: box, shapes: [ell('bright', [x, 4, z + 21 * k], [1.7, 1.2, 1.7], { hard: true }), shard('spike', [x, 3.6, z + 21 * k], [0, -1, 0], 3.6, 1.1, { n: 5, back: 0.4, tip: 0.8 }), ...[0.5, 2.6, 4.7].map((t) => shard('spike', [x + sin(t), 3.4, z + 21 * k + cos(t)], [sin(t) * 0.9, -0.7, cos(t) * 0.9], 3, 0.7, { n: 4, back: 0.4, tip: 0.8 }))] };
  for (const [side, e] of [['L', 1], ['R', -1]]) { const id = `flame${FLAMES.length}`; joints[id] = [`hip${i}${side}`, [e * x, 47.8, z + 13 * k]]; pieces[id] = flame(e * x, 47.8, z + 13 * k, 1.1); FLAMES.push(id); }
});
const TARNISH = [0x10201c, 0x1c3a32, 0x2e5a4c, 0x4a7c68, 0x6ea08a, 0x9cc8b0];
const stick = (ramp, heart) => crystal(ramp, { more: 0.16, heart, from: 0.6 });
const paint = {
  brass: over((q) => q.ny < 0.3 && vnoise(q.x / 2.4, q.y / 3, q.z / 2.4, 31) > 0.66, metal(TARNISH, 0), metal(BRASS, -0.02)), bright: metal(BRASS, 0.14), sun: metal([0x3a2010, 0x70481c, 0xa87830, 0xd4a850, 0xf0d488, 0xfff0c8], 0.06), iron: metal([0x0c0c14, 0x1c1c28, 0x32323f, 0x50505e, 0x787886, 0xa8a8b6], 0.06), stone: plain([0x1a1628, 0x302a46, 0x4c4468, 0x6e6490, 0x948ab4, 0xbcb4d4], 0.06),
  wax: plain([0x5a3e3a, 0x86645a, 0xaa8a78, 0xc8ac96, 0xe0c8b0, 0xf4e6d2], 0.1), dark: () => 0x100818, eye: () => AMBER_L[4], mouth: glowing(AMBER_L, -0.1), tooth: () => 0xd8c090, lamp: glowing(AMBER_L, 0),
  gem: glowing(ROSE_L, 0.1), drop: crystal(GLASS, { more: 0.26, heart: VIOLET_L, from: 0.74 }), spike: crystal(GLASS, { more: 0.2, heart: VIOLET_L, from: 0.7 }),
  violet: stick(GLASS, VIOLET_L), rose: stick(ROSE, ROSE_L), aqua: stick(AQUA, AQUA_L), amber: stick(AMBER, AMBER_L),
  flame: (q) => { const t = q.shape.along(q.x, q.y, q.z); return t < 0.16 ? VIOLET_L[1] : t < 0.44 ? AMBER_L[4] : t < 0.7 ? AMBER_L[2] : AMBER_L[1]; },
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
/** Its six feet `k` metres further out from it and `y` metres up; `by` gives each its own share. */
const reach = (k, y = 0, by = () => 1) => Object.fromEntries(LEGS.flatMap(([a], i) => [1, -1].map((e, n) => [`foot${i * 2 + n}`, [e * sin(a) * k * by(i * 2 + n), y * by(i * 2 + n), cos(a) * k * by(i * 2 + n), 0]])));
/** All its flames, grown by `k`: or only as many of them as `n`. */
const burn = (k, n = FLAMES.length) => Object.fromEntries(FLAMES.map((id, i) => [`${id}~`, i < n ? k : 0]));
const NOCHAIN = { 'chain1~': -1 };
const moves = {
  // Wound up on its own feet like a toy; and let go.
  armsweep: {
    wind: 1.1,
    rows: [
      [-1.1, null], [-0.5, { turn: 0.7, up: -0.24, tier2: [0, 0.5, 0], head: [0, -0.5, 0], ...burn(-0.3) }, 'io'], [-0.14, { turn: 1, up: -0.44, tier2: [0, 0.9, 0], head: [0, -0.8, 0], shake: 0.014, ...reach(0.12), ...burn(-0.4) }, 'io'],
      [0, { spin: -1.4, up: 0.2, whole: 1, free: 1, tier2: [0, -0.5, 0], ...reach(0.5, 0.56), ...burn(0.5), glow: 0.6 }, 'in'], [0.44, { spin: -TAU * 1.7, up: 0.24, whole: 1, free: 1, tier2: [0, -0.7, 0], ...reach(0.54, 0.6), ...burn(0.6), glow: 0.5 }, 'lin'],
      [0.7, { spin: -TAU * 2, up: -0.3, whole: 1, tier2: [0, 0.3, 0], ...reach(0.2, 0) }, 'out'], [0.72, { spin: -TAU * 2, up: -0.3, tier2: [0, 0.3, 0], ...reach(0.2, 0) }, 'snap'], [1.25, { spin: -TAU * 2 }, 'io'],
    ],
  },
  // It fills; it shakes it all up into the air; and is down again by the time that it is.
  hotwax: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.86, { up: -0.4, head: [0.4, 0, 0], tier2: [0.06, 0, 0], ...reach(0.1), glow: 0.5, ...burn(0.3) }, 'io'], [-0.62, { up: -0.46, shake: 0.03, head: [0.5, 0, 0], ...reach(0.12), glow: 1, ...burn(0.6) }, 'io'],
      [-0.42, { up: 0.4, head: [-0.5, 0, 0], jaw: [0.6, 0, 0], tier2: [-0.1, 0.3, 0], tier3: [-0.1, 0.3, 0], ...reach(-0.3), ...burn(-0.4) }, 'out'], [-0.16, { up: 0.34, head: [-0.5, 0, 0], jaw: [0.5, 0, 0], ...reach(-0.28), ...burn(-0.5) }, 'io'],
      [0, { up: -0.5, head: [0.2, 0, 0], jaw: [0.2, 0, 0], tier2: [0.1, 0, 0], ...reach(0.4), glow: 1, ...burn(0.3) }, 'in'], [0.3, { up: -0.42, head: [0.1, 0, 0], ...reach(0.4), glow: 0.3 }, 'out'], [1, null, 'io'],
    ],
    // What it throws.
    stage(put, s, { m }) {
      if (s < -0.44 || s > 0) return;
      const u = (s + 0.44) / 0.44;
      const o = from(m);
      KIT.spots('hotwax', o.x, o.z, o.yaw).forEach((q, n) => { const k = m.baseScale; put(`glob${n}`, glob, o.x + (q.x - o.x) * u, m.y + 2.9 * k * (1 - u) + 4.4 * sin(u * PI) + 0.2, o.z + (q.z - o.z) * u, { rx: u * 9 + n, ry: n, s: 1 + 0.3 * sin(u * 20 + n) }); });
    },
  },
  // Every light of it goes out. It is surprising how much dark there was in there.
  snufflight: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-1, { up: 0.2, pitch: -0.1, head: [-0.3, 0, 0], jaw: [0.7, 0, 0], ...burn(0.3), ...reach(-0.1) }, 'io'], ...[0, 1, 2, 3].map((i) => [-0.86 + i * 0.09, { up: 0.16 - i * 0.08, head: [-0.3 + i * 0.16, 0, 0], jaw: [0.5, 0, 0], ...Object.fromEntries(FLAMES.map((id, n) => [`${id}~`, n % 4 <= i ? -1 : 0.3])), glow: -0.24 * (i + 1), ...reach(-0.1 - i * 0.05) }, 'snap']),
      [-0.1, { up: -0.3, pitch: 0.08, head: [0.5, 0, 0], ...burn(-1), glow: -1, ...reach(-0.44), tier2: [0, 0.6, 0], tier3: [0, 0.5, 0] }, 'io'],
      [0.02, { up: 0.16, head: [-0.4, 0, 0], jaw: [0.9, 0, 0], ...burn(1.3), glow: 2, ...reach(0.34), tier2: [0, -0.5, 0], tier3: [0, -0.5, 0] }, 'snap'], [0.5, { up: 0.08, head: [-0.2, 0, 0], jaw: [0.4, 0, 0], ...burn(0.5), glow: 0.7, ...reach(0.3), tier2: [0, -0.9, 0] }, 'out'], [1.1, null, 'io'],
    ],
  },
  // Up on its points, and round go all the little lights; and stop.
  spokesoflight: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.8, { up: 0.42, ...reach(-0.5), tier2: [0, 1, 0], tier3: [0, -1, 0], head: [0.1, 0, 0], ...burn(0.2), glow: 0.4 }, 'io'], [-0.16, { up: 0.52, ...reach(-0.58), tier2: [0, 3.4, 0], tier3: [0, -3.4, 0], head: [0.2, 0, 0], ...burn(0.6), glow: 1.2, shake: 0.008 }, 'io'],
      [0, { up: -0.2, ...reach(0.3), tier2: [0, PI, 0], tier3: [0, -PI, 0], head: [-0.3, 0, 0], jaw: [0.5, 0, 0], ...burn(1.2), glow: 2.2 }, 'in'], [0.56, { up: -0.16, ...reach(0.3), tier2: [0, PI + 0.3, 0], tier3: [0, -PI, 0], head: [-0.3, 0, 0], jaw: [0.5, 0, 0], ...burn(0.8), glow: 1.2, shake: 0.012 }, 'lin'], [1.25, null, 'io'],
    ],
  },
  // There is a piece of the ceiling on the end of that.
  dropchain: {
    wind: 1.1,
    rows: [
      [-1.1, null], [-0.8, { up: -0.1, pitch: 0.1, tier2: [0.1, 0, 0], ...NOCHAIN }, 'io'], [-0.24, { up: 0.12, fwd: -0.5, pitch: -0.42, tier2: [-0.2, 0, 0], tier3: [-0.24, 0, 0], head: [0.3, 0, 0], jaw: [0.3, 0, 0], foot0: [0.1, 0.5, 0.2, 0], foot1: [-0.1, 0.5, 0.2, 0], ...NOCHAIN, glow: 0.3 }, 'io'],
      [0, { up: -0.34, fwd: 0.5, pitch: 0.5, tier2: [0.24, 0, 0], tier3: [0.3, 0, 0], head: [-0.5, 0, 0], jaw: [0.7, 0, 0], foot0: [0.1, 0, 0.5, 0], foot1: [-0.1, 0, 0.5, 0], ...NOCHAIN, glow: 0.8 }, 'in'], [0.34, { up: -0.32, fwd: 0.46, pitch: 0.46, tier2: [0.2, 0, 0], tier3: [0.24, 0, 0], head: [-0.5, 0, 0], jaw: [0.4, 0, 0], foot0: [0.1, 0, 0.5, 0], foot1: [-0.1, 0, 0.5, 0], ...NOCHAIN }],
      [0.66, { up: 0, fwd: -0.14, pitch: -0.14, ...NOCHAIN }, 'io'], [0.8, NOCHAIN, 'io'], [1.1, null, 'out'],
    ],
    stage(put, s, { m }) { if (s > -1 && s < 0.84) lash(put, s, m); },
  },
};
const habits = [
  // One of them has gone out. It sees to it.
  ['trims', [[0.3, null], [0.9, { 'flame13~': -1, head: [0, 0.5, 0.1] }, 'snap'], [1.5, { 'flame13~': -1, head: [0, 0.6, 0.1], foot0: [-0.1, 0.9, 0.34, 0], roll: -0.05 }, 'io'], [2.1, { 'flame13~': -1, head: [-0.1, 0.5, 0], foot0: [-0.34, 1, 0.24, 0], jaw: [0.5, 0, 0], roll: -0.05 }, 'io'], [2.4, { 'flame13~': 0.6, head: [0, 0.4, 0], foot0: [-0.3, 1, 0.24, 0], roll: -0.05 }, 'snap'], [3.3, null, 'io']]],
  // And counts them.
  ['counts', [[0.3, null], [0.7, burn(-0.5), 'io'], ...[5, 10, 15, FLAMES.length].map((n, i) => [1 + i * 0.4, { ...Object.fromEntries(FLAMES.map((id, k) => [`${id}~`, k < n ? 0.3 : -0.5])), head: [-0.2, 0.3 * (i % 2 ? 1 : -1), 0], tier2: [0, 0.4 * (i + 1), 0], up: 0.03 * i }, 'io']), [3.3, null, 'io']]],
  ['chimes', [[0.3, null], [0.7, { roll: 0.08, up: 0.1, ...reach(-0.1) }, 'out'], [1, { roll: -0.08, up: 0.1, ...reach(-0.1) }, 'io'], [1.3, { roll: 0.07, up: 0.1, ...reach(-0.1) }, 'io'], [1.6, { roll: -0.06, up: 0.08, ...reach(-0.1) }, 'io'], [2.4, null, 'io']]],
];
const HEAP = { fwd: 0.3, up: -1.12, pitch: 0.5, roll: 0.34, ...NOCHAIN, tier2: [0.3, 0, 0.2], tier3: [0.3, 0, 0.24], head: [0.3, 0, 0.3], jaw: [0.5, 0, 0], ...reach(0.5) };

export const SPEC = {
  U: 0.05, K: 1.55, joints, pieces, paint, bounds: [-24, 24, -2, 100, -26, 26],
  legs: LEGS.map(([a], i) => ({ swivel: `coxa${i}*`, splay: a, hip: `hip${i}*`, knee: `shin${i}*`, foot: `foot${i}_*`, bend: 1, sole: 3, toe: 0.6, heel: 0.6, wide: 0.5 })),
  feet: { lift: 0.3, stride: 0.8 }, every: 10,
  chains: [
    { joints: ['tier2', 'tier3'], axis: 'z', sway: 0.03, rate: 0.9, stiff: 40, damp: 3, jolt: 0.6 }, { joints: ['chain1', 'chain2', 'chain3', 'chain4', 'chain5'], sway: 0.12, lift: 0.12, rate: 1.1, lag: 0.7, stiff: 26, damp: 4, trail: 0.16, axis: 'z', weight: 0.2 },
    { joints: ['plumb'], axis: 'z', sway: 0.08, rate: 1.9, stiff: 24, damp: 1.6, trail: 0.16, weight: 1 }, { joints: ['fringe'], axis: 'z', sway: 0.04, rate: 2.4, stiff: 60, damp: 2, trail: 0.06, weight: 0.5 },
  ],
  gait: { sway: 0.8, bob: 1.4, roll: 1.2, lean: 0.3 },
  neck: [['head', 0.8]],
  stand: { head: [0.1, 0, 0] },
  hunt: { up: 0.08, pitch: 0.08, head: [-0.06, 0, 0], jaw: [0.3, 0, 0], browL: [0, 0, -0.3], browR: [0, 0, 0.3] },
  light: { calm: 0.85, hunt: 1, rage: 1.3, dead: 0.2 },
  moves, habits,
  tick(m, dt, k) {
    // No two of them burn alike.
    FLAMES.forEach((id, i) => { const o = k.p[id]; const s = max(0.001, 1 + (m.pup.own[id]?.s || 0)); o.scale.set(s, s * (1 + 0.14 * sin(k.t * 9 + i * 2.3) + 0.08 * sin(k.t * 23 + i)), s); o.visible = s > 0.03; });
  },
  dies: {
    gone: 2.8, falls: 0.9,
    rows: [
      // Hauled half way home; and then the chain goes.
      [0, null], [0.34, { up: 0.66, pitch: -0.1, free: 1, whole: 1, ...reach(-0.3, -0.1), head: [-0.4, 0, 0], jaw: [0.8, 0, 0], ...burn(0.6), glow: 1.4 }, 'out'], [0.5, { up: 0.72, pitch: -0.06, free: 1, whole: 1, ...reach(-0.34, -0.14), head: [-0.3, 0, 0.1], jaw: [0.8, 0, 0], ...burn(0.2), glow: 1, ...NOCHAIN }, 'snap'],
      [0.8, { ...HEAP, roll: 0.1, pitch: 0.1, ...Object.fromEntries(FLAMES.map((id, n) => [`${id}~`, n % 3 ? -1 : 0])), glow: 0.4 }, 'in'], [0.96, { ...HEAP, up: -1, pitch: 0.24, roll: 0.2, ...Object.fromEntries(FLAMES.map((id, n) => [`${id}~`, n % 5 ? -1 : 0])), glow: 0.1 }, 'out'],
      [1.3, { ...HEAP, ...Object.fromEntries(FLAMES.map((id, n) => [`${id}~`, n === 8 ? 0.3 : -1])), glow: 0 }, 'in'], [2.3, { ...HEAP, ...Object.fromEntries(FLAMES.map((id, n) => [`${id}~`, n === 8 ? 0 : -1])), glow: -0.1 }], [2.44, { ...HEAP, ...burn(-1), glow: -0.2 }, 'snap'], [2.8, { ...HEAP, ...burn(-1), glow: -0.2 }],
    ],
    balls: [['body', 0, 0, 0, 7], ['head', 0, 0, 5, 4.6], ['tier2', 0, 4, 15, 3], ['tier2', 13, 4, 8, 3], ['tier3', 0, 4, 8, 3]],
    then: last([0.5, (g, m, at) => { const p = at(0, 4); scatter(g, p.x, p.y, p.z, [0x50505e, 0xa8a8b6], 12, 5, 0.2, 1, 9, 4); g.audio?.tone?.(1400, 0.2, 'square', 0.1, -900); }], [0.79, (g, m, at) => { const p = at(); boom(g, L, p.x, m.y, p.z, 5.4, { k: 1.2, light: 7 }); SEVEN.forEach((K, n) => later(g, 0.03 * n, () => scatter(g, p.x + sin(n) * 2, m.y + 0.6, p.z + cos(n) * 2, K.chips, 9, 8, 0.19, 1.5, 9, 6))); thud(g, 36, 900, 0.3); chime(g, 1046, 0.14, 4); }], [2.42, (g, m, at) => { const p = at(0.4, 1.6); g.vfx.plume(p.x, p.y, p.z, { color: [0x6a5a84], count: 5, spread: 0.2, out: 0.2, up: 1.6, size: 0.4, life: 1.6, grow: 2, alpha: 0.5 }); }]),
  },
  strikers: [['foot1_*', 'blade']],
};

/* ------------------------------------------------------------ what it throws ------------------------------------------------------------ */
const from = (m) => ({ x: m.x, z: m.z, yaw: m.yaw });
/** A gob of wax, still alight. */
const glob = carved([ell('wax', [0, 0, 0], [3, 3, 3]), path('wax', [[0, 0, 0], [0.6, 0.4, -6]], 2, 0.8), ell('wax', [2, -1.4, 1], [1.8, 1.6, 1.8]), shard('flame', [0, 1, -1], [0, 0.8, -1], 8, 2.2, { n: 5, tip: 0.7, r0: 0.6 })], paint);
const link = carved([path('iron', [[1.6, 0, -2.6], [1.6, 0, 2.6]], 0.8, 0.8, { hard: true }), path('iron', [[-1.6, 0, -2.6], [-1.6, 0, 2.6]], 0.8, 0.8, { hard: true }), ...[-3, 3].map((z) => path('iron', [[-1.6, 0, z], [1.6, 0, z]], 0.8, 0.8, { hard: true }))], paint, { K: 0.8 });
/** The rose out of the ceiling, and as much of the ceiling as came with it. Its broken side is up (+y). */
const rosette = carved([
  slab('stone', [0, 1, 0], [6.4, 4.6, 6], 1, { rot: [0.1, 0.3, 0.1] }), slab('stone', [3.6, 2.6, 2.4], [4, 4.4, 3.6], 0.8, { rot: [0.4, 0.5, 0.3] }), slab('stone', [-4, 1.6, -2], [3.8, 3.4, 4.6], 0.8, { rot: [-0.3, 0.9, 0.2] }),
  hoop('brass', [0, -3.6, 0], 7.4, 1.1, 'y', { h: 1.4 }), hoop('bright', [0, -4.4, 0], 4.6, 0.9, 'y', { h: 1.2 }), ell('bright', [0, -4.6, 0], [2.4, 1.8, 2.4], { hard: true }), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return path('brass', [[sin(a) * 2, -4.6, cos(a) * 2], [sin(a) * 7.4, -3.6, cos(a) * 7.4]], 0.7, 0.7, { hard: true }); }),
  shard('spike', [3, 5, -1], [0.5, 1, -0.2], 7, 1.8, { n: 5, back: 2 }), shard('spike', [-3, 4, 2], [-0.6, 1, 0.4], 5.4, 1.5, { n: 5, back: 2 }), shard('spike', [0, 5, 3], [0.1, 1, 0.6], 4.6, 1.3, { n: 5, back: 2 }),
], paint, { U: 0.14 });
/** Its chain, in the world and not on it: back over its crown, and over, and down. */
function lash(put, s, m) {
  const e = m.model.parts.crown.matrixWorld.elements;
  const u = (a, b) => { const t = max(0, min(1, (s - a) / (b - a))); return t * t * (3 - 2 * t); };
  const top = { y: e[13] + 0.3, along: (e[12] - m.x) * sin(m.yaw) + (e[14] - m.z) * cos(m.yaw) };
  const off = KIT.skills.dropchain.off;
  const [dx, dy] = [off - top.along, m.y + 0.9 - top.y];
  const turned = -0.2 - 1.15 * u(-1, -0.2) + (atan2(dx, dy) + 1.35) * max(0, min(1, (s + 0.2) / 0.2)) ** 1.6 * (1 - u(0.34, 0.8)) + 1.2 * u(0.34, 0.8);
  const long = 2.4 + 2.6 * u(-1, -0.3) + (hypot(dx, dy) - 5) * max(0, min(1, (s + 0.2) / 0.2)) * (1 - u(0.34, 0.8)) - 2.2 * u(0.34, 0.8);
  const at = (t) => {
    // Bowed the way it has come from: the end of it is last.
    const bow = sin(t * PI) * long * (s < 0 ? -0.16 * u(-0.3, -0.05) + 0.12 : 0.1 * (1 - u(0, 0.3)));
    const [a, d] = [turned, long * t];
    const [f, h] = [top.along + sin(a) * d - cos(a) * bow, top.y + cos(a) * d + sin(a) * bow];
    return [m.x + sin(m.yaw) * f, max(m.y + 0.2, h), m.z + cos(m.yaw) * f];
  };
  const n = 17;
  for (let i = 0; i < n; i++) {
    const [p, q] = [at(i / n), at((i + 1) / n)];
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    put(`link${i}`, link, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, { ry: atan2(d[0], d[2]), rx: -atan2(d[1], hypot(d[0], d[2])), rz: i % 2 ? PI / 2 : 0, s: 1, sz: max(0.5, hypot(...d) / 0.68) });
  }
  const w = at(1);
  put('rose', rosette, w[0], w[1], w[2], { ry: m.yaw, rx: turned - PI, s: 0.6 + 0.65 * u(-0.8, -0.1) * (1 - u(0.4, 0.84)) });
}

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
const ahead = (p, a, d, up = 0) => ({ x: p.x + sin(a) * d, y: p.y + up, z: p.z + cos(a) * d });
const place = (m, id) => { const e = m.model.parts[id].matrixWorld.elements; return { x: e[12], y: e[13], z: e[14] }; };
export default puppetBoss('candelabrum', SPEC, {
  look: L, rageText: 'Every candle of it burns white!', height: 3.4, flare: [0.7, 0.5, 0.3], head: { fwd: 0.6, up: 2 },
  tones: { armsweep: [180, 0.8, 'square'], hotwax: [240, 1, 'triangle'], snufflight: [440, 1.1, 'sine'], spokesoflight: [587, 1, 'triangle'], dropchain: [90, 0.9, 'sawtooth'] },
  live(m, i) {
    drip(m, WAX, i.point(0.9 * sin(i.at * 9), 2, 0.9 * cos(i.at * 7)), { rate: i.wind === 'hotwax' ? 40 : 6, r: 0.5, size: 0.11 });
    if (i.wind === 'hotwax') gather(m, L, i.point(0, 2.2, 0), { rate: 34, r: 4, size: 0.13 });
    if (i.wind === 'snufflight' && i.at > -0.8) for (const { R } of monsterEvents(m, 'snuffed', 60)) { const p = place(m, FLAMES[(R() * FLAMES.length) | 0]); m.game.fx.emit?.(p.x, p.y, p.z, (R() - 0.5) * 0.6, 1.6 + R(), (R() - 0.5) * 0.6, [SMOKE.hi, SMOKE.hue, SMOKE.deep][(R() * 3) | 0], 0.2, 1, -0.6); }
    if (i.wind === 'spokesoflight') rise(m, LIT, i.point(0, 3, 0), { rate: 40, r: 2, up: 2 });
  },
  strikes: {
    armsweep(m, { g, marks: [q], x, y, z, yaw, sfx, shake }) {
      for (let n = 0; n < 7; n++) later(g, n * 0.065, () => { const K = n % 2 ? L : LIT; edge(g, K, x, y + 1 + (n % 3) * 0.7, z, yaw + 1.2 - n * 1.5, q.r * (0.86 + 0.06 * (n % 3)), { sweep: 2.2, thick: 1.7, life: 0.3 }); const p = ahead({ x, y, z }, yaw - n * 1.5, q.r * 0.7); scatter(g, p.x, y + 0.6, p.z, WAX.chips, 7, 5, 0.15, 0.9, 8, 4); });
      boom(g, L, x, y, z, q.r, { k: 0.7, light: 4 });
      sfx(300, 0.6, 'sawtooth', 0.12, -160);
      thud(g, 54, 500, 0.2);
      shake(0.6);
    },
    hotwax(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('hotwax', x, z, yaw).forEach((q, n) => later(g, 0.02 * n, () => {
        boom(g, WAX, q.x, y, q.z, q.r, { k: 1, crack: false, light: 2 });
        boom(g, L, q.x, y, q.z, q.r * 0.7, { k: 0.5, crack: false, light: 0 });
        // And it lies there, and sets.
        g.vfx.scorch?.(q.x, q.z, q.r * 0.9, 0xc8a878, 0.5, 3);
        sfx(200 + 24 * n, 0.3, 'sawtooth', 0.07, -120);
      }));
      thud(g, 48, 240, 0.2);
      shake(0.5);
    },
    snufflight(m, { g, s, x, y, z, sfx, shake }) {
      ringOf(g, L, x, y, z, s.r0, s.r, { secs: 0.2, n: 14, k: 0.5 });
      for (let n = 0; n < 16; n++) { const a = (n / 16) * TAU; const d = s.r0 + 1.5 + (n % 3) * ((s.r - s.r0 - 3) / 2); later(g, 0.015 * n, () => { const q = ahead({ x, y, z }, a, d); g.vfx.prism(q.x, y, q.z, { w: 0.9, h: 3.4, color: L.hue, core: L.hi, rise: 0.05, hold: 0.2, fall: 0.4, taper: 0.1, kind: 'light', alpha: 0.8 }); }); }
      const p = place(m, 'head');
      g.vfx.flash(p.x, p.y, p.z, L.hi, 9, 0.5, 30);
      sfx(70, 0.9, 'sawtooth', 0.2, 60);
      chime(g, 784, 0.12, 4);
      shake(0.7);
    },
    spokesoflight(m, { g, s, x, y, z, lines, sfx, shake }) {
      const p = { ...place(m, 'tier2') };
      lines.forEach((a, n) => {
        const K = SEVEN[n % 7];
        for (const t of [0, 0.22, 0.44]) later(g, t + 0.02 * n, () => beam(g, K, ahead(p, a, 1.6, 0.6), ahead({ x, y, z }, a, s.l, 0.2), s.w * (0.5 - t * 0.5), 0.3));
        lane(g, K, x, y, z, a, 1, s.l, s.w, { secs: 0.34, k: 0.42, tear: false, streak: false });
        sfx(392 * 2 ** (n / 8), 0.6, 'triangle', 0.07, 20);
      });
      g.vfx.flash(p.x, p.y, p.z, LIT.hi, 8, 0.5, 30);
      shake(0.6);
    },
    dropchain(m, { g, marks: [q], sfx, shake }) {
      boom(g, GIDRA_LOOKS.geode, q.x, q.y, q.z, q.r, { k: 1.6, light: 5 });
      ringOf(g, GIDRA_LOOKS.geode, q.x, q.y, q.z, 0.8, q.r, { secs: 0.1, n: 7, k: 0.5 });
      scatter(g, q.x, q.y + 0.8, q.z, LIT.chips, 16, 8, 0.2, 1.4, 9, 6);
      sfx(900, 0.4, 'square', 0.1, -700);
      thud(g, 32, 420, 0.3);
      shake(0.9);
    },
  },
});
