import { BOSS_SPECIALS } from '../../../data/bossSpecials.js';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop as band, loft, path } from '../../giantForm.js';
import { boom, chime, gather, hoop, lane, later, thud } from '../../grand/looks.js';
import { monsterEvents } from '../../monsterDice.js';
import { blade } from '../carve.js';
import { BREAKER, MILK, WATER, curl, curled, fork, placeOf, prop, puffs, splash, spot } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';
import { GOLD, INK_R, JADE_L, JADE_R, LACQUER, LAMP_L, clamp01, glowing, lit, metal, plain, scaled, toneAt } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';
import { round } from '../specials/oruyen.js';

/**
 * Oruyen, the Dream of the Second Head: what a river thinks it is, when it is asleep. It has no wings and has never been told that it needs them. What it keeps under its
 * chin is the moon, or it was the moon when it went to fetch it; and where it goes by, it has been raining.
 */
const KIT = GRAND_KITS.oruyen.kit;
const { abs, atan2, cos, max, min, PI, sin } = Math;
const [L, RIVER, STORM, MIST, GILT] = [GIDRA_LOOKS.jade, GIDRA_LOOKS.river, GIDRA_LOOKS.storm, GIDRA_LOOKS.cloud, GIDRA_LOOKS.gold];
const BELLY = [0x3a2c18, 0x64502c, 0x8e7644, 0xb29a60, 0xcebb84, 0xe6d8ae];
const BONE = [0x3c2e1e, 0x6a563c, 0x947c5a, 0xb8a27c, 0xd6c49e, 0xeee2c4];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const sides = (f) => [1, -1].flatMap(f);
const SEGS = 13;
const LEN = 7.7;
/** How thick it is, `k` of the way down it; and how high each length of it goes. */
const thick = (k) => 6.2 * (1 - 0.74 * k ** 1.7) + 0.3;
const HIGH = [32, 31, 28, 25, 23.6, 24, 26, 29, 31.6, 33, 32.6, 31, 29.6, 29.4];
const HANG = [10.8, 15.4, 4.6];
const joints = {
  body: [null, [0, 32, 0]],
  ...Object.fromEntries(Array.from({ length: SEGS }, (_, i) => [`seg${i}`, [null, [0, 0, 0]]])),
  neck1: ['body', [0, 34.6, 6]], neck2: ['neck1', [0, 41.4, 11.6]], neck3: ['neck2', [0, 47, 14.4]],
  head: ['neck3', [0, 51, 18]], jaw: ['head', [0, 47.6, 23]], pearl: ['head', [0, 37, 34]],
  mane1: ['head', [0, 53, 15]], mane2: ['mane1', [0, 54, 5]], beard: ['jaw', [0, 43.6, 31]],
  'wh1*': ['head', [4.4, 49.8, 41]], 'wh2*': ['wh1*', [12.4, 50.6, 43]], 'wh3*': ['wh2*', [20, 47.6, 38]], 'wh4*': ['wh3*', [25.6, 45.6, 29.6]],
  'arm*': ['body', [6.4, 30, 2]], 'fore*': ['arm*', [10.6, 22.6, -3.4]], 'claw*': ['fore*', HANG],
  'thigh*': ['seg4', [4.6, -1.6, -3.6]], 'shin*': ['thigh*', [8.8, -8.6, 1]], 'paw*': ['shin*', [8.8, -14.8, -5]],
};
const HIND = [-2, 20, -26, 8, -18, 10];
/** A lock of it, and a wave of the sea, and there is no saying where it goes from the one to the other. */
const wisp = (pts, r0, r1 = 0.3) => path('mane', pts, r0, r1, { hard: true });
/** Five talons: four before and one behind, about (x, y, z), which is where its wrist is. */
const talons = (x, y, z) => [
  ell('limb', [x, y - 1.4, z + 0.6], [2.2, 1.6, 2.4]),
  ...[-0.62, -0.2, 0.22, 0.64].flatMap((a) => { const [u, v] = [sin(a), cos(a)]; return [path('limb', [[x + u * 1.2, y - 1.6, z + 0.6 + v * 1.2], [x + u * 3.4, y - 1.2, z + 0.8 + v * 3.4], [x + u * 4.4, y - 2.8, z + 0.8 + v * 4.6]], 1, 0.7), path('talon', [[x + u * 4.3, y - 2.5, z + 0.8 + v * 4.5], [x + u * 5.4, y - 3.6, z + 0.8 + v * 5.8], [x + u * 5.2, y - 5.4, z + 0.8 + v * 5.7]], 0.8, 0.2, { hard: true })]; }),
  path('limb', [[x, y - 1.6, z], [x - 0.2, y - 1.6, z - 2.6]], 1, 0.75), path('talon', [[x - 0.2, y - 1.6, z - 2.6], [x - 0.2, y - 2.8, z - 4], [x - 0.2, y - 4.4, z - 3.6]], 0.76, 0.2, { hard: true }),
];
/** The fire a river dragon has at its elbows, which is not fire. */
const licks = (x, y, z, k = 1) => [[1.4, 3.6, -4.4], [2.6, 0.4, -6], [1, -2, -4.6]].map(([a, b, c], i) => wisp([[x, y, z], [x + a * 0.6 * k, y + b * 0.3 * k, z + c * 0.6 * k], [x + a * k, y + b * k, z + c * k]], 1.3 - i * 0.16));
const pieces = {
  body: { bounds: [-14, 14, 20, 46, -14, 16], shapes: [loft('hide', 'z', [[-8, 0, 32, 5.9, 5.9, 5.9], [-3, 0, 32, 6.6, 6.7, 6.6], [3, 0, 32.4, 7, 7, 7], [7.6, 0, 33.4, 6, 6, 5.8], [10.6, 0, 34.6, 4.2, 4.2, 4]]), ...sides((s) => [curl('cloud', [5.9 * s, 33.4, 2], [2.4, 4, 4], [s, 0.1, 0.2], { turns: 1.8, hand: s }), ...licks(7 * s, 35, -1)]), ...crest(32, 6.8, [5, 0.4, -4.4])] },
  neck1: [loft('neck', 'y', [[29.6, 0, 4.4, 5, 5, 4.8], [34, 0, 6.2, 6.5, 6.2, 6.2], [38, 0, 8.6, 6.2, 5.8, 5.8], [42.6, 0, 11.4, 4.6, 4.4, 4.4]]), ...spine([[36, 1.6], [40.4, 5]])],
  neck2: [loft('neck', 'y', [[37.6, 0, 9.4, 4.6, 4.4, 4.4], [41, 0, 11.2, 5.9, 5.5, 5.5], [44.6, 0, 13, 5.6, 5.2, 5.2], [48, 0, 14.4, 4.2, 4, 4]]), ...spine([[44, 7.6]])],
  neck3: [loft('neck', 'y', [[43.6, 0, 12.8, 4.2, 4, 4], [47, 0, 14.4, 5.4, 5, 5], [50.6, 0, 16.4, 5.2, 4.8, 5], [53.6, 0, 18, 3.4, 3.2, 3.4]]), ...spine([[48, 9.4]])],
  head: { K: 1.9, shapes: [
    loft('face', 'z', [[14.6, 0, 51, 4, 4, 3.6], [18, 0, 52, 6.2, 5.6, 5], [23, 0, 52.4, 6.6, 5.4, 4.6], [27.4, 0, 51.4, 5.4, 4.4, 3.2], [31.6, 0, 50.2, 4, 3, 2.2], [37, 0, 49.6, 3.7, 2.6, 1.9], [40.6, 0, 49.6, 4.2, 2.9, 1.9], [43.4, 0, 49.2, 3, 2, 1.4], [44.6, 0, 48.8, 1.2, 0.9, 0.8]]),
    ...sides((s) => [
      curl('boss', [2.9 * s, 52, 41.2], [1.7, 2, 2.1], [s, 0.5, 0.4], { turns: 1.3, hand: s }), ell('nostril', [1.7 * s, 51, 43.8], [0.7, 0.6, 0.6], { hard: true }), path('lip', [[1.2 * s, 47.8, 43.9], [3.8 * s, 47.7, 40], [3.7 * s, 47.6, 35], [4.8 * s, 48.6, 29], [6 * s, 50.2, 24]], 0.7, 0.6, { hard: true }),
      // Brows like the eaves of a temple, and as much weather over them.
      path('brow', [[2 * s, 54.6, 31], [4.6 * s, 56.4, 27.4], [7.4 * s, 57.4, 23], [9 * s, 60.4, 18]], 1.4, 0.5, { hard: true }), ell('socket', [5.2 * s, 53.4, 26.2], [1.5, 1.6, 2.2], { hard: true }), ell('eye', [5.7 * s, 53.3, 26.7], [1.2, 1.1, 1.6], { hard: true }), ell('ink', [6.6 * s, 53.3, 27.2], [0.5, 1, 0.5], { hard: true }),
      ...[[39.4, 4.2, 0.9], [36.4, 2.3, 0.62], [33.8, 2.2, 0.6], [31, 2, 0.6]].map(([z, l, r]) => path('tooth', [[3.3 * s, 48, z], [3.4 * s, 48 - l, z + 0.5]], r, 0.18, { hard: true })), curl('cloud', [6.4 * s, 49.6, 20], [1.6, 2.8, 2.8], [s, 0, 0.3], { turns: 1.6, hand: s }),
      blade('ear', [6 * s, 54.6, 18.6], [14 * s, 57, 12], 2.3, 0.8, [0, 1, 0.5], { at: 0.35 }),
      // And the antlers, out of a deer that it had once been, or had once met.
      path('antler', [[3.4 * s, 56.6, 20.6], [5.4 * s, 62, 15.6], [8.6 * s, 67.4, 10.6], [9.6 * s, 73, 8.4]], 1.5, 0.5, { hard: true }), path('antler', [[5.2 * s, 61.4, 16], [6.2 * s, 65.4, 19], [5.6 * s, 69, 20.4]], 1.05, 0.4, { hard: true }), path('antler', [[7.4 * s, 65.6, 12], [12.4 * s, 68, 9], [14 * s, 72, 7]], 1, 0.36, { hard: true }), path('antler', [[6.4 * s, 63.6, 14], [7 * s, 66, 7], [5.8 * s, 69.6, 3.4]], 1, 0.36, { hard: true }), band('gold', [5 * s, 60.8, 16.7], 1.6, 0.5, 'y'),
    ]),
    ell('gem', [0, 56, 26.6], [1.1, 0.9, 1.7], { hard: true }), path('brow', [[0, 53, 34], [0, 55.2, 30], [0, 57.4, 24], [0, 58.6, 18]], 1, 0.7, { hard: true }),
  ] },
  jaw: { K: 1.9, shapes: [loft('face', 'z', [[20.6, 0, 46.8, 4.4, 1.6, 2], [26, 0, 46, 4.2, 1, 2.2], [32, 0, 45.6, 3.1, 0.8, 1.9], [37.4, 0, 45.8, 2.9, 0.8, 1.7], [40.4, 0, 46.2, 1.8, 0.6, 1]]), path('tongue', [[0, 46.6, 25], [0, 47.2, 33], [0, 47, 38.4]], 1.5, 0.7, { hard: true }), ...sides((s) => [[37.8, 2.6, 0.7], [34.4, 1.8, 0.5], [31.6, 1.7, 0.5]].map(([z, l, r]) => path('tooth', [[2.3 * s, 46, z], [2.6 * s, 46.4 + l, z]], r, 0.16, { hard: true }))), ...sides((s) => wisp([[3.6 * s, 45.4, 25], [5 * s, 42.6, 22.6], [5.4 * s, 38.6, 17.6]], 1.4))] },
  beard: [...sides((s) => [wisp([[1.4 * s, 44.4, 33], [4.4 * s, 41.6, 31], [6.6 * s, 37.4, 26]], 1.3), wisp([[1.8 * s, 44.2, 29.6], [5 * s, 40.4, 25], [5.4 * s, 35, 19]], 1.4)])],
  // The moon, or near enough. There is something in the middle of it, and it is looking too.
  pearl: { K: 2, shapes: [ell('pearl', [0, 37, 34], 3.9, { hard: true }), ell('ink', [0, 37, 37.6], [0.55, 2.2, 0.6], { hard: true }), ...[0.5, 1.5, 2.5, 3.5, 4.5, 5.5].map((i) => { const a = (i / 6) * TAU; return path('halo', [[cos(a) * 3.6, 37 + sin(a) * 3.6, 33], [cos(a + 0.34) * 5.5, 37 + sin(a + 0.34) * 5.5, 30.2], [cos(a + 0.8) * 5, 37 + sin(a + 0.8) * 5, 26.4]], 0.95, 0.24, { hard: true }); })] },
  mane1: { K: 1.35, shapes: Array.from({ length: 13 }, (_, i) => { const a = (i - 6) * 0.36; const [u, v] = [sin(a), cos(a)]; const k = 1 - 0.3 * abs(i - 6) / 6; return wisp([[u * 4.6, 51 + v * 4.6, 18], [u * 9 * k, 51 + v * 8.6 * k + 1, 12.4], [u * 10.6 * k, 51 + v * 9 * k, 5.6], [u * 9.4 * k, 51 + v * 8 * k - 1, 1.4]], 2.1, 1.3); }) },
  mane2: { K: 1.35, shapes: [-4, -2.6, -1.3, 0, 1.3, 2.6, 4].map((i) => { const a = i * 0.36; const [u, v] = [sin(a), cos(a)]; return wisp([[u * 9.6, 51 + v * 8.4, 5], [u * 10.4, 50 + v * 7.4, -2], [u * 8.6, 48.6 + v * 8.4, -8.6], [u * 8, 50 + v * 11, -13]], 1.7); }) },
  'wh1*': [path('whisker', [[4.2, 49.6, 41], [8, 51.6, 43.4], [12.4, 50.6, 43]], 0.8, 0.7, { hard: true })], 'wh2*': [path('whisker', [[12.4, 50.6, 43], [17, 49.4, 41.6], [20, 47.6, 38]], 0.7, 0.6, { hard: true })], 'wh3*': [path('whisker', [[20, 47.6, 38], [23.6, 46, 34], [25.6, 45.6, 29.6]], 0.6, 0.52, { hard: true })], 'wh4*': [path('whisker', [[25.6, 45.6, 29.6], [27.4, 46.4, 24], [30, 50, 19.6]], 0.52, 0.3, { hard: true }), ell('spark', [30, 50, 19.6], 1, { hard: true })],
  'arm*': [path('limb', [[6, 31, 2.4], [8.6, 27.6, 0], [10.6, 22.6, -3.4]], 3.5, 2.1), ...licks(10.8, 23.6, -3.6)],
  'fore*': [path('limb', [[10.6, 22.6, -3.4], [11.2, 19, 0.4], HANG], 2.1, 1.5), band('gold', [10.9, 17, 3], 2.3, 0.6, 'y')], 'claw*': { K: 2, shapes: talons(...HANG) },
  'thigh*': { bounds: HIND, shapes: [path('limb', [[3.6, -0.8, -3.6], [7, -4.8, -1.4], [8.8, -8.6, 1]], 3.6, 2.2), curl('cloud', [6.4, -1.4, -3], [2.4, 3.4, 3.4], [1, 0.3, 0.1], { turns: 1.7 })] }, 'shin*': { bounds: HIND, shapes: [path('limb', [[8.8, -8.6, 1], [9, -11.6, -3], [8.8, -14.8, -5]], 2.4, 1.6), ...licks(8.8, -12, -4, 0.8)] }, 'paw*': { bounds: HIND, K: 2, shapes: talons(8.8, -14.8, -5) },
};
for (let i = 0; i < SEGS; i++) {
  const [a, b] = [thick(i / SEGS), thick((i + 1) / SEGS)];
  const last = i === SEGS - 1;
  pieces[`seg${i}`] = { bounds: [-14, 14, -12, 18, last ? -34 : -17, 6], K: i < 5 ? 1.5 : 1.65, shapes: [
    loft('hide', 'z', [[-LEN - 1.4, 0, 0, b * 0.9, b * 0.9, b * 0.9], [-LEN * 0.5, 0, 0, (a + b) / 2, (a + b) / 2, (a + b) / 2], [1, 0, 0, a * 0.92, a * 0.92, a * 0.92]]), ...crest(0, a, i % 2 ? [-1.4, -5.6] : [-3.4], 1 - i * 0.045),
    // Weather. It gathers on anything this long.
    ...(i % 3 === 1 && !last ? sides((s) => [curl('cloud', [a * 0.72 * s, a * 0.62, -4], a * 0.48, [s, 0.5, 0.1], { turns: 1.7, hand: s }), ...puffs('puff', [[a * 0.9 * s, a * 0.2, -6.4, a * 0.25], [a * 0.94 * s, a * 0.3, -1.2, a * 0.22], [a * 0.5 * s, a * 0.86, -7.2, a * 0.24]], { hard: true })]) : []),
    ...(last ? [-2, -1, 0, 1, 2].map((n) => wisp([[0, n * 0.5, -5], [n * 1.1, 1 + n * n * 0.3 - n, -13], [n * 2.4, 4 - n * n * 0.6, -21], [n * 2, 9 - n * n * 1.6, -28 + abs(n) * 3]], 2.1)) : []),
  ] };
}
/** What stands along the back of it: small waves, each going over, the way it has come from. */
function crest(y, r, zs, k = 1) {
  return zs.flatMap((z) => [path('fin', [[0, y + r * 0.8, z], [0, y + r + 2.6 * k, z - 0.6], [0, y + r + 4.4 * k, z - 2.4], [0, y + r + 3.8 * k, z - 4.8]], 1.6 * k, 0.34, { hard: true }), ell('puff', [0, y + r + 4 * k, z - 4.6], 0.8 * k, { hard: true })]);
}
function spine(at) { return at.map(([y, z]) => path('fin', [[0, y, z + 2], [0, y + 2.4, z - 1], [0, y + 2.4, z - 4.6]], 1.6, 0.34, { hard: true })); }

/** Jade above, and below it the bed of a river. `u` round it and `v` along it; `under` how far underneath a place is, 0 to 1. */
const skin = (u, v, under) => {
  const [top, edge] = [scaled(JADE_R, { u, v, size: 2.5, edge: 0.22, more: 0.02 }), scaled(GOLD, { u, v, size: 2.5, edge: 0.2, more: -0.04 })];
  return (q) => { const k = under(q); if (k > 0.5) return toneAt(BELLY, lit(q, 0.02 + (((v(q) / 1.9) % 1) + 1) % 1 * 0.3 - 0.16, { mottle: 0.04 })); return (k > 0.36 ? edge : top)(q); };
};
const down = (q, y) => clamp01(0.5 + 0.62 * -((q.y - y) / (Math.hypot(q.x, q.y - y) || 1)) - 0.24);
const hide = (y) => skin((q) => atan2(q.x, q.y - y) * 7, (q) => q.z, (q) => down(q, y));
const [long, near] = [hide(0), hide(32)];
const neck = skin((q) => atan2(q.x, q.y * 0.55 - q.z + (q.y > 36 ? -9 : -10)) * 6, (q) => q.y * 0.8 + q.z * 0.6, (q) => clamp01(0.5 + 0.75 * (q.nz * 0.8 - q.ny * 0.6) - 0.2));
const tide = (q) => { const k = q.shape.along(q.x, q.y, q.z); return toneAt(k > 0.82 ? MILK : WATER, lit(q, (k > 0.82 ? -0.04 : -0.1 + 0.4 * k) + 0.14 * sin(q.x * 2.4 + q.y * 1.9), { mottle: 0.05 })); };
const paint = {
  hide: (q) => (q.y > 18 ? near : long)(q), neck, limb: scaled(JADE_R, { u: (q) => atan2(q.x, q.z) * 2.4 + q.x, v: (q) => q.y, size: 1.9, edge: 0.2, more: 0.04 }),
  face: (q) => (q.ny < -0.5 && q.y < 48 ? plain(BELLY, -0.08) : plain(JADE_R, q.z > 36 ? 0.14 : 0.06, { mottle: 0.16, size: 1.3 }))(q), lip: plain(LACQUER, 0.02), brow: metal(GOLD, 0.08), boss: curled(GOLD, { inlay: LACQUER, more: 0 }), socket: plain(INK_R, 0), nostril: () => 0x14100e, ink: () => 0x0a0a10,
  cloud: curled(MILK, { inlay: WATER, more: -0.1 }), puff: plain(MILK, -0.02, { mottle: 0.08 }), mane: tide, fin: tide, ear: plain(JADE_R, 0.16), antler: (q) => toneAt(BONE, lit(q, -0.24 + (q.y - 56) / 34, { mottle: 0.16, size: 0.8 })), gold: metal(GOLD, 0.06), tooth: plain(BONE, 0.2), talon: plain(BONE, 0.04), tongue: plain(LACQUER, 0.1),
  eye: glowing(LAMP_L, 0.16), gem: glowing(JADE_L, 0), pearl: glowing([0x2a8a6a, 0x58c49c, 0x9aecc8, 0xd8fff0, 0xffffff], 0.1), halo: glowing(LAMP_L, -0.06), spark: glowing(JADE_L, 0.2), whisker: metal(GOLD, 0.14),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const nape = (a, b, c, h, y = 0) => ({ neck1: [a, y, 0], neck2: [b, y, 0], neck3: [c, y, 0], head: [h, y, 0] });
const REAR = nape(-0.34, -0.3, 0.06, 0.52);
/** All of it in one line, as a fish goes. */
const LONG = nape(0.4, 0.3, 0.12, -0.72);
/** Its front claws: where the left one is, and the right the same. */
const claws = (x, y, z) => ({ 'claw*>': [x, y, z] });
const TUCKED = claws(8.6, 25, -11);
const lash = (x, y, k = 0.6) => ({ 'wh1*': [x, y, 0], 'wh2*': [x * k, y * k, 0], 'wh3*': [x * k, y * k, 0], 'wh4*': [x * k, y * k, 0] });
const moves = {
  // It takes the whole of it in, and a river is a good deal; and then it has had enough.
  riverbreath: {
    wind: 1.3,
    rows: [
      [-1.3, null], [-0.7, { ...REAR, fwd: -0.7, up: 0.3, ...claws(15, 30, 4), ...lash(-0.2, 0.3), jaw: [0.4, 0, 0], flow: 0.4 }, 'io'], [-0.2, { ...nape(-0.5, -0.4, -0.1, 0.9), fwd: -1, up: 0.46, ...claws(17, 33, 2), ...lash(-0.3, 0.44), jaw: [0.1, 0, 0], sq: 0.3, glow: 0.8, shake: 0.014, flow: 0.6 }, 'out'],
      [0.03, { ...nape(0.5, 0.5, 0.24, -0.84), fwd: 0.5, up: 0.06, ...claws(14, 22, -7), ...lash(0.1, 0.9), jaw: [0.86, 0, 0], glow: 1, flow: 1 }, 'in'], ...[0.25, 0.45, 0.65, 0.85].map((t, i) => [t, { ...nape(0.5, 0.48, 0.22, -0.8, i % 2 ? 0.05 : -0.05), fwd: 0.4, up: 0.08, ...claws(14, 22, -7), ...lash(i % 2 ? 0 : 0.2, 0.9), jaw: [i % 2 ? 0.76 : 0.9, 0, 0], glow: 0.9, shake: 0.01, flow: 1 }, 'io']), [1.02, { ...nape(0.3, 0.3, 0.1, -0.4), jaw: [0.1, 0, 0], fwd: 0.2 }, 'io'], [1.5, null, 'io'],
    ],
    stage(put, s, { m }) {
      const w = m.windAt || m;
      for (let n = 0; n < 3; n++) { const k = (s - 0.02 - n * 0.24) / 0.42; if (k > 0 && k < 1) { const [x, z] = spot(w.x, w.z, w.yaw, 3 + 25 * k); put(`r${n}`, BREAKER, x, m.y - 0.3 - 2.4 * max(0, k - 0.8) * 5, z, { ry: w.yaw, rx: 0.1 * sin(s * 20 + n), s: 1.5 * min(1, 0.4 + k * 4), sx: 1.55 }); } }
    },
  },
  // It lets go of the moon. It does not do that often, and it does not do it for long.
  pearlstrike: {
    wind: 0.9,
    rows: [
      [-0.9, null], [-0.44, { ...REAR, fwd: -0.5, up: 0.24, jaw: [0.3, 0, 0], ...claws(9, 36, 14), ...lash(-0.2, 0.2), glow: 0.6 }, 'io'], [-0.18, { ...nape(-0.44, -0.4, 0, 0.66), fwd: -0.7, up: 0.3, jaw: [0.5, 0, 0], ...claws(7, 42, 12), ...lash(-0.3, 0.2), glow: 1.2 }, 'out'],
      [0, { ...nape(0.42, 0.5, 0.3, -0.5), fwd: 0.6, up: -0.1, jaw: [0.7, 0, 0], ...claws(9, 22, 19), ...lash(0.3, 0.6), glow: 0.8 }, 'in'], [0.14, { ...nape(0.38, 0.44, 0.24, -0.5), fwd: 0.56, up: -0.06, jaw: [0.5, 0, 0], ...claws(9, 21, 19), ...lash(0.2, 0.5), shake: 0.014 }, 'out'], [0.46, { ...nape(0.1, 0.1, 0, 0), fwd: 0.16, ...claws(8, 27, 14) }, 'io'], [1, null, 'io'],
    ],
  },
  // Round, and round, until there is a hole in the middle of the weather and it is sitting in it.
  coilofclouds: {
    wind: 1.25,
    rows: [
      [-1.25, null], [-0.5, { coil: 0.9, flow: 1, ...nape(-0.1, -0.1, 0, 0.2, 0.3), up: 0.1, ...claws(14, 24, 2), ...lash(0, 0.4) }, 'io'], [-0.16, { coil: 1, flow: 1, ...nape(-0.36, -0.3, 0, 0.6, 0.1), up: 0.5, jaw: [0.2, 0, 0], ...claws(16, 34, 2), ...lash(-0.3, 0.5), glow: 0.8 }, 'out'],
      [0.02, { coil: 1, flow: 1, ...nape(0.1, 0.1, 0.1, -0.3), up: -0.24, sq: 0.3, jaw: [0.9, 0, 0], ...claws(17, 17, 8), ...lash(0.3, 1), glow: 1.2, shake: 0.016 }, 'in'], [0.5, { coil: 0.9, flow: 1, ...nape(0, 0, 0, -0.1), up: -0.1, jaw: [0.5, 0, 0], ...claws(16, 18, 7), ...lash(0.1, 0.8), glow: 0.7 }, 'io'], [1.3, null, 'io'],
    ],
    stage(put, s, { m }) {
      const k = (s + 0.02) / 0.5;
      if (k < 0 || k > 1.3) return;
      const w = m.windAt || m;
      for (let n = 0; n < 14; n++) { const a = (n / 14) * TAU + 0.5 * min(1, k); const r = 5.6 + 11.6 * (1 - (1 - min(1, k)) ** 2); const [x, z] = spot(w.x, w.z, a, r); put(`c${n}`, BANK, x, m.y + 1 + 0.5 * sin(n * 2 + s * 5), z, { ry: a, rx: k * 2.4, s: (0.7 + 0.8 * min(1, k)) * (1 + 0.16 * sin(n * 2.6)) * max(0.002, k > 1 ? 1 - (k - 1) / 0.3 : 1) }); }
    },
  },
  // Every one of them finds somebody.
  stormwhiskers: {
    wind: 1.25,
    rows: [
      [-1.25, null], [-0.6, { ...REAR, up: 0.4, fwd: -0.4, ...lash(-0.44, -0.2, 0.8), ...claws(16, 30, -2), glow: 0.5, shake: 0.006 }, 'io'], [-0.16, { ...nape(-0.44, -0.3, 0, 0.7), up: 0.56, fwd: -0.6, ...lash(-0.66, -0.3, 0.9), ...claws(18, 35, -5), jaw: [0.2, 0, 0], glow: 1.2, shake: 0.016 }, 'out'],
      [0.02, { ...nape(0.34, 0.34, 0.14, -0.44), up: 0.14, fwd: 0.44, ...lash(0.3, 1.16, 0.56), ...claws(15, 25, 15), jaw: [0.8, 0, 0], glow: 1.5 }, 'snap'], [0.3, { ...nape(0.3, 0.3, 0.1, -0.4), up: 0.14, fwd: 0.4, ...lash(0.1, 0.9, 0.3), ...claws(15, 24, 13), jaw: [0.6, 0, 0], glow: 1, shake: 0.016 }], [0.55, { ...nape(0.2, 0.2, 0.1, -0.3), fwd: 0.24, ...lash(-0.1, 0.5) }, 'io'], [1.25, null, 'io'],
    ],
  },
  // Up, until it is not clear that it is coming back.
  skydive: {
    wind: 1.45,
    rows: [
      [-1.45, null], [-1, { ...nape(0.2, 0.2, 0, -0.2), up: -0.16, sq: 0.3, ...claws(13, 19, 6), flow: 0.6 }, 'io'], [-0.62, { ...nape(0, -0.1, 0, 0), pitch: -0.9, up: 2.6, gone: 0.14, ...TUCKED, ...lash(0.2, -0.4), flow: 1 }, 'io'], [-0.4, { ...nape(0.2, 0.2, 0.1, -0.2), pitch: -0.3, up: 4, gone: 0.36, ...TUCKED, ...lash(0, -0.4), flow: 1 }, 'out'], [-0.24, { ...LONG, pitch: 0.7, up: 3.8, gone: 0.6, ...claws(13, 30, 10), jaw: [0.4, 0, 0], glow: 0.8, flow: 1 }, 'io'],
      [0, { ...nape(0.1, 0.1, 0, -0.3), pitch: 0.66, up: 0.4, gone: 1, fwd: -0.6, ...claws(13, 21, 17), ...lash(-0.3, -0.3), jaw: [0.9, 0, 0], glow: 1.2, flow: 1 }, 'in'], [0.14, { ...nape(-0.2, -0.1, 0, 0), pitch: 0.24, up: 0.02, gone: 1, ...claws(15, 18, 15), jaw: [0.7, 0, 0], glow: 0.8, shake: 0.02, sq: 0.3, flow: 1 }, 'out'], [0.6, { ...nape(-0.2, -0.14, 0, 0.3), up: 0.1, gone: 1, ...claws(15, 21, 8), jaw: [0.3, 0, 0] }, 'io'], [1.5, null, 'io'],
    ],
  },
  // There are nine of them, and they all come down to the sea, and it is the sea.
  ninerivers: {
    wind: 1.45,
    rows: [
      [-1.45, null], [-0.8, { ...REAR, pitch: -0.4, up: 0.9, ...claws(18, 36, 4), ...lash(-0.3, 0.3), jaw: [0.3, 0, 0], flow: 1 }, 'io'], [-0.2, { ...nape(-0.4, -0.34, 0, 0.7), pitch: -0.66, up: 1.5, ...claws(20, 42, 2), ...lash(-0.5, 0.4), jaw: [0.5, 0, 0], glow: 1.5, flow: 1.6, shake: 0.016 }, 'out'],
      [0, { ...nape(0.1, 0.1, 0.1, -0.4), pitch: 0.1, up: -0.24, ...claws(16, 17, 11), ...lash(0.4, 0.8), jaw: [1, 0, 0], glow: 1.6, sq: 0.4, flow: 2 }, 'in'], [0.16, { ...nape(0.1, 0.06, 0.06, -0.36), pitch: 0.1, up: -0.26, ...claws(16, 17, 11), ...lash(0.2, 0.7), jaw: [0.9, 0, 0], glow: 1.2, sq: 0.24, shake: 0.02, flow: 2 }, 'out'], [0.8, { ...nape(-0.1, 0, 0, 0), up: -0.1, ...claws(15, 18, 9), jaw: [0.4, 0, 0], glow: 0.6, flow: 1 }, 'io'], [1.5, null, 'io'],
    ],
    stage(put, s, { m }) {
      const w = m.windAt || m;
      const k = (s - 0.02) / 0.62;
      if (k < 0 || k > 1) return;
      for (let n = 0; n < 9; n++) { const a = w.yaw + (n / 9) * TAU; const [x, z] = spot(w.x, w.z, a, 3 + 20 * k); put(`n${n}`, BREAKER, x, m.y - 0.2 - 12 * max(0, k - 0.86), z, { ry: a, rx: 0.1 * sin(s * 18 + n), s: 0.8 * min(1, 0.4 + k * 4) }); }
    },
  },
};
const habits = [
  ['looks into the pearl', [[0.3, null], [1.1, { ...nape(0.1, 0.16, 0.2, 0.3), 'clawL>': [6, 28, 24], 'pearl+': [3, -1, 1], ...lash(0.1, 0.1) }, 'io'], [2, { ...nape(0.1, 0.2, 0.24, 0.5), 'clawL>': [5, 30, 25], 'pearl+': [3, -1, 2], head: [0.5, 0.1, 0.2], glow: 0.4 }, 'io'], [2.8, { ...nape(0.1, 0.2, 0.24, 0.5), 'clawL>': [5, 30, 25], 'pearl+': [3, -1, 2], head: [0.5, -0.1, -0.16], glow: 0.4 }, 'io'], [3.8, null, 'io']]],
  ['turns over in its sleep', [[0.3, null], [1.4, { roll: 0.8, up: 0.3, ...nape(0, 0.1, 0.1, 0.2, 0.16), ...claws(11, 24, 10), flow: 1 }, 'io'], [2.4, { roll: -0.6, up: 0.4, ...nape(0, 0.1, 0, 0.1, -0.2), ...claws(13, 22, 2), flow: 1 }, 'io'], [3.6, null, 'io']]],
  ['shakes the river out', [[0.3, null], [0.8, { ...nape(-0.2, -0.1, 0, 0.2), up: 0.1 }, 'io'], ...[1, 1.16, 1.32, 1.48, 1.64, 1.8].map((t, i) => [t, { neck2: [-0.1, 0, i % 2 ? 0.2 : -0.2], neck3: [0, 0, i % 2 ? 0.24 : -0.24], head: [0.1, 0, i % 2 ? -0.5 : 0.5], jaw: [0.2, 0, 0], ...lash(0.2, i % 2 ? 0.4 : -0.3), mane1: [0, 0, i % 2 ? 0.3 : -0.3], up: 0.1 }, 'io']), [2.3, { ...nape(-0.2, -0.2, 0, 0.1), jaw: [0.6, 0, 0], up: 0.1 }, 'io'], [3, null, 'io']]],
];

/* ------------------------------------------------------------ The River Turns Over ------------------------------------------------------------ */
const TURN = BOSS_SPECIALS.oruyen;
const ROUND = 7;
const SHUT = 1.36;
const DROPS = 1.7;
const soft = (u) => { const k = clamp01(u); return k * k * (3 - 2 * k); };
const SWIM = { ...LONG, ...TUCKED, ...lash(0.1, -0.5), flow: 1.4 };
const special = [
  [-1.25, null], [-0.9, { ...REAR, up: 0.5, jaw: [0.4, 0, 0], ...claws(16, 34, 3), ...lash(-0.3, 0.3), glow: 0.8, flow: 1 }, 'io'], [-0.56, { ...SWIM, up: 0.9, pitch: 0.1, roll: -0.3, glow: 0.8 }, 'io'], [0.06, { ...SWIM, up: 0.1, roll: -0.5, jaw: [0.5, 0, 0], glow: 1.2 }, 'io'], [1.24, { ...SWIM, up: 0.16, roll: -0.5, jaw: [0.6, 0, 0], glow: 1.4 }, 'lin'],
  // And up, and over, and down through the eye of it.
  [1.5, { ...nape(0, 0, 0, -0.1), ...TUCKED, pitch: -0.5, up: 3, roll: -0.3, glow: 1.6, flow: 1 }, 'out'], [1.58, { ...LONG, ...claws(13, 29, 10), pitch: 0.6, up: 2.8, jaw: [0.8, 0, 0], glow: 1.8, flow: 1 }, 'io'], [DROPS, { ...nape(0.1, 0.1, 0, -0.3), ...claws(14, 20, 16), pitch: 0.6, up: 0.36, jaw: [1, 0, 0], glow: 2, flow: 1 }, 'in'], [1.84, { ...nape(-0.24, -0.1, 0, 0.1), ...claws(16, 17, 13), pitch: 0.16, up: -0.04, jaw: [0.8, 0, 0], sq: 0.3, glow: 1.4, shake: 0.02 }, 'out'],
  [2.2, { ...REAR, ...claws(16, 30, 5), ...lash(-0.2, 0.5), up: 0.2, jaw: [0.9, 0, 0], glow: 1 }, 'io'], [2.7, null, 'io'],
];

export const SPEC = {
  U: 0.05, K: 1.6, joints, pieces, paint, bounds: [-34, 34, 4, 78, -18, 50],
  ropes: [{ joints: Array.from({ length: SEGS }, (_, i) => `seg${i}`), from: ['body', [0, -0.2, -5]], len: LEN, high: HIGH, wave: 9, n: 1.25, rate: 0.9, bend: 0.5, ring: 34, rise: 2.4, up: 1, heavy: 5 }],
  hands: [{ arm: 'arm*', fore: 'fore*', hand: 'claw*', swing: 2, pole: [0.7, -0.2, -1] }],
  chains: [
    { joints: ['neck1', 'neck2', 'neck3'], sway: 0.07, rate: 0.9, lag: 0.9, lift: 0.05, stiff: 40, turn: 0.3 }, { joints: ['mane1', 'mane2'], sway: 0.08, lift: 0.08, rate: 1.1, trail: -0.16, weight: 0.5, stiff: 34, damp: 4 }, { joints: ['beard'], sway: 0.08, rate: 1.1, trail: 0.3, weight: 0.7, stiff: 40, damp: 4 },
    { joints: ['wh1L', 'wh2L', 'wh3L', 'wh4L'], sway: 0.15, lift: 0.16, rate: 1.1, lag: 0.9, stiff: 34, damp: 5 }, { joints: ['wh1R', 'wh2R', 'wh3R', 'wh4R'], sway: 0.15, lift: 0.16, rate: 1.24, lag: 0.9, stiff: 34, damp: 5 },
    { joints: ['thighL', 'shinL', 'pawL'], sway: 0.08, lift: 0.14, rate: 0.9, lag: 0.8, trail: -0.3 }, { joints: ['thighR', 'shinR', 'pawR'], sway: 0.08, lift: 0.14, rate: 1, lag: 0.8, trail: -0.3 },
  ],
  gait: { hover: 0.1, drift: 0.07, sway: 1, lean: 0.6 },
  neck: [['neck1', 0.2], ['neck2', 0.2], ['neck3', 0.2], ['head', 0.5]],
  stand: { jaw: [0.06, 0, 0] }, hunt: { ...nape(0.12, 0.06, 0, -0.16), jaw: [0.24, 0, 0], ...claws(12.6, 19, 9) },
  moves, habits, special,
  steer(m, now) {
    // How much of its length is down on the floor: all of it, once (`rear` -1).
    if (now.rear) for (let i = 1; i <= SEGS; i++) now[`lift${i}`] = now.rear * ((HIGH[i] - thick((i - 1) / SEGS) - 2.6) * 0.05 + (now.up || 0) * (1 - i / SEGS)) * (m.baseScale || 1);
    const c = m.special;
    if (!c || c.broken || c.sp.name !== TURN.name || c.s < -1 || c.s > DROPS + 0.06) return;
    const { s, b } = c;
    const size = m.baseScale || 1;
    // It starts after them from wherever it was, and closes to where the marks are as it goes round.
    const from = Math.hypot(b.x - b.ax, b.z - b.az);
    const out = s < SHUT ? from + (ROUND - from) * soft((s + 0.53) / 0.5) : ROUND * (1 - soft((s - SHUT) / (DROPS - SHUT - 0.08)));
    const a = b.yaw + round(max(-0.53, s));
    const [x, z] = [b.ax + sin(a) * out - m.x, b.az + cos(a) * out - m.z];
    now.fwd = (x * sin(m.yaw) + z * cos(m.yaw)) / size;
    now.side = (x * cos(m.yaw) - z * sin(m.yaw)) / size;
    const at = s < -0.53 ? (-PI / 2) * soft((s + 0.95) / 0.42) : s < SHUT ? round(s) + PI / 2 : TAU + PI / 2 + PI * 1.5 * soft((s - SHUT) / (DROPS - SHUT + 0.04));
    now.spin = at + b.yaw - m.yaw;
  },
  tick(m, dt, k) {
    const o = k.p.pearl;
    o.rotation.z += 0.3 * sin(k.t * 0.9);
    // Out to where it was aimed, and into the floor there, and home again.
    const go = k.atk !== 'pearlstrike' ? 0 : k.s < 0 ? soft((k.s + 0.13) / 0.13) : 1 - soft((k.s - 0.16) / 0.3);
    o.scale.setScalar(1 + 0.9 * go);
    if (!(go > 0)) return;
    const w = m.windAt || m;
    const [x, z] = spot(w.x, w.z, w.yaw, KIT.skills.pearlstrike.off);
    o.parent.updateWorldMatrix(true, false);
    const there = o.parent.worldToLocal(placeOf(m, SPEC, 'pearl').set(x, m.y + 1.2 + (k.s > 0 ? 2.4 * sin(PI * go) : 0), z));
    o.position.lerp(there, go);
  },
  dies: {
    gone: 3.4, falls: 1.7,
    rows: [
      [0, {}], [0.4, { ...REAR, pitch: -0.4, up: 0.8, jaw: [0.9, 0, 0], ...claws(18, 38, 4), ...lash(-0.4, 0.4), glow: 1.6, flow: 2 }, 'out'], [0.9, { ...nape(-0.3, 0.1, 0.2, 0.4, 0.3), pitch: -0.3, up: 0.9, roll: 0.4, jaw: [0.5, 0, 0], ...claws(15, 28, 9), glow: 1, flow: 2 }, 'io'],
      // It comes down as rain does: the near end first, and the rest of it for some time after.
      [1.7, { ...nape(0.5, 0.34, 0.06, -0.7, 0.1), up: -1.16, roll: 0.14, jaw: [0.3, 0, 0], ...claws(17, 31, 8), ...lash(0.1, 0.3), 'pearl+': [7, 5.4, 3], rear: -0.8, 'thigh*': [-0.3, 0, 1.3], 'shin*': [0, 0, 0.3], glow: 0.2, shake: 0.01 }, 'in'], [1.9, { ...nape(0.46, 0.3, 0.04, -0.7, 0.1), up: -1.12, roll: 0.14, jaw: [0.4, 0, 0], ...claws(17, 31, 8), ...lash(0.1, 0.3), 'pearl+': [7, 5.4, 3], rear: -0.96, 'thigh*': [-0.3, 0, 1.3], 'shin*': [0, 0, 0.3] }, 'out'], [3, { ...nape(0.54, 0.36, 0.1, -0.78, 0.16), up: -1.18, roll: 0.16, jaw: [0.2, 0, 0], ...claws(17, 31, 8), ...lash(0.1, 0.3), 'pearl+': [7, 5.4, 3], rear: -1, 'thigh*': [-0.3, 0, 1.3], 'shin*': [0, 0, 0.3], glow: -0.1 }, 'io'],
    ],
    balls: [['head', 0, -1, 8, 4.6], ['body', 0, 0, 0, 7.2], ['neck2', 0, 2, 1, 5]],
    then(m, u) {
      // And what it was all made of goes back to where it was going.
      if (u > 1.5) for (const { R } of monsterEvents(m, 'rains', 60)) m.game.fx.emit?.(m.x + (R() - 0.5) * 15, m.y + 6 + R() * 2, m.z + (R() - 0.7) * 15, 0, -6, 0, [RIVER.hi, RIVER.hue, L.hue][(R() * 3) | 0], 0.11, 1.1, 8);
    },
  },
  strikers: [['claw*', 'claw'], ['jaw', 'claw']],
};
/** A piece of weather, rolled up. */
const BANK = prop(0.1, 0.9, [-26, 26, -16, 18, -16, 16], () => [curl('cloud', [0, 0, 0], [9, 12, 12], [1, 0, 0], { turns: 1.8 }), curl('cloud', [12, -2, 1], [6, 8.4, 8.4], [1, 0, 0], { turns: 1.6 }), curl('cloud', [-12, -2, 1], [6, 8.4, 8.4], [1, 0, 0], { turns: 1.6, hand: -1 }), ...puffs('puff', [[7, 8, 2, 4.6], [-6, 9, -2, 5], [19, -5, 0, 4], [-19, -5, 2, 4.4]], { hard: true })], { cloud: paint.cloud, puff: paint.puff });

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
export default puppetBoss('oruyen', SPEC, {
  look: L, rageText: 'The river is over its banks!', height: 5.6, flare: [0.24, 0.5, 0.42], head: { up: 1.6, fwd: 2.4 },
  tones: { riverbreath: [150, 1.1, 'sine'], pearlstrike: [660, 0.7, 'sine'], coilofclouds: [90, 1.1, 'triangle'], stormwhiskers: [980, 1, 'sawtooth'], skydive: [300, 1.2, 'sine'], ninerivers: [74, 1.3, 'sawtooth'] },
  live(m, i) {
    const g = m.game;
    // Wherever it is, it is raining a little underneath.
    for (const { R } of monsterEvents(m, 'rain', i.wind || i.hit ? 30 : 12)) { const p = placeOf(m, SPEC, `seg${(R() * SEGS) | 0}`, [(R() - 0.5) * 8, -6, -4]); g.fx.emit?.(p.x, p.y, p.z, 0, -1.4, 0, [RIVER.hi, RIVER.hue][(R() * 2) | 0], 0.1, 1, 9); }
    for (const { R } of monsterEvents(m, 'trails', 3)) { const p = placeOf(m, SPEC, `seg${(R() * SEGS) | 0}`, [0, 5, -4]); g.vfx.plume(p.x, p.y, p.z, { color: [MIST.hue, MIST.hi], count: 1, spread: 0.8, out: 0.4, up: 0.3, size: 1, life: 1.4, grow: 1.8, alpha: 0.28 }); }
    if (i.wind === 'riverbreath') gather(m, RIVER, i.head(), { rate: 54, r: 5, size: 0.17 });
    if (i.wind === 'pearlstrike' || i.wind === 'ninerivers') gather(m, L, placeOf(m, SPEC, 'pearl'), { rate: 40, r: 3.4, size: 0.15 });
    if (i.wind === 'stormwhiskers' || i.enraged) for (const { R } of monsterEvents(m, 'crackles', i.wind ? 16 : 1.4)) { const s = R() < 0.5 ? 'L' : 'R'; const p = placeOf(m, SPEC, `wh4${s}`, [s === 'L' ? 4.4 : -4.4, 4.4, -10]); fork(g, p, { x: p.x + (R() - 0.5) * 3, y: p.y + (R() - 0.3) * 3, z: p.z + (R() - 0.5) * 3 }, 0.1); }
  },
  strikes: {
    riverbreath(m, { g, s, x, y, z, yaw, head, sfx, shake }) {
      for (let n = 0; n < 3; n++) later(g, 0.24 * n, () => { lane(g, RIVER, x, y, z, yaw, 1.5, s.l, s.w * (1 - n * 0.12), { secs: 0.4, k: 0.9 - n * 0.16, tear: n === 0 }); thud(g, 44, 280, 0.24); shake(0.5); });
      for (let n = 0; n < 15; n++) later(g, 0.055 * n, () => {
        const h = head();
        const [px, pz] = spot(x, z, yaw, 7 + (n % 5) * 1.6);
        g.vfx.streak(h, { x: px, y: y + 0.5, z: pz }, { color: n % 2 ? RIVER.hue : RIVER.hi, width: n % 2 ? 1.5 : 0.8, life: 0.16 });
        const d = (n * 7.3) % s.l;
        const [qx, qz] = spot(x, z, yaw, d, sin(n * 2.4) * s.w * 0.4);
        splash(g, qx, y, qz, 1.8, 0.8);
      });
      sfx(210, 1.1, 'sawtooth', 0.12, -90);
      sfx(900, 1, 'sine', 0.06, -500);
    },
    pearlstrike(m, { g, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.1, light: 7 });
      g.vfx.prism?.(q.x, q.y, q.z, { kind: 'light', color: L.hue, core: 0xffffff, w: 2.6, h: 13, taper: 0.4, rise: 0.05, hold: 0.12, fall: 0.35, alpha: 0.7 });
      for (let n = 0; n < 7; n++) { const [px, pz] = spot(q.x, q.z, (n / 7) * TAU, q.r * 0.9); fork(g, { x: q.x, y: q.y + 1, z: q.z }, { x: px, y: q.y + 0.2, z: pz }, 0.2); }
      splash(g, q.x, q.y, q.z, q.r);
      chime(g, 660, 0.14, 5);
      thud(g, 48, 200, 0.3);
      shake(0.75);
    },
    coilofclouds(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, MIST, x, y, z, s.r0, s.r, { secs: 0.45, n: 16, k: 0.8, heave: false });
      later(g, 0.06, () => hoop(g, STORM, x, y, z, s.r0, s.r, { secs: 0.45, n: 10, k: 0.6, heave: false }));
      for (let n = 0; n < 12; n++) later(g, 0.035 * n, () => { const a = yaw + n * 2.4; const d = s.r0 + (s.r - s.r0) * (0.1 + 0.07 * n); const [px, pz] = spot(x, z, a, d); fork(g, { x: px, y: y + 7, z: pz }, { x: px, y: y + 0.1, z: pz }, 0.24); boom(g, STORM, px, y, pz, 1.8, { k: 0.4, crack: n % 3 === 0, light: 0 }); });
      thud(g, 38, 130, 0.34);
      sfx(62, 1.3, 'sawtooth', 0.16, -20);
      shake(0.8);
    },
    stormwhiskers(m, { g, s, x, y, z, lines, head, sfx, shake }) {
      const h = head();
      lines.forEach((a, n) => later(g, 0.018 * abs(n - 3), () => {
        let was = h;
        for (let j = 1; j <= 5; j++) { const [px, pz] = spot(x, z, a, (s.l * j) / 5, (j % 2 ? 0.5 : -0.5) * (j < 5 ? 1 : 0)); const to = { x: px, y: y + (j < 2 ? 1.8 : 0.5), z: pz }; fork(g, was, to, 0.42); was = to; }
        lane(g, STORM, x, y, z, a, 2.5, s.l, s.w, { secs: 0.1, k: 0.55, tear: n % 2 === 0 });
        sfx(1500 - n * 90, 0.16, 'square', 0.05, -1200);
      }));
      later(g, 0.24, () => lines.forEach((a, n) => { if (n % 2) return; const [px, pz] = spot(x, z, a, s.l * 0.7); fork(g, { x: px, y: y + 9, z: pz }, { x: px, y, z: pz }, 0.3); boom(g, STORM, px, y, pz, 1.4, { k: 0.5, light: 0 }); }));
      thud(g, 66, 420, 0.3);
      shake(0.8);
    },
    skydive(m, { g, marks: [q], yaw, sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.4, light: 7 });
      splash(g, q.x, q.y, q.z, q.r, 1.8);
      later(g, 0.05, () => hoop(g, RIVER, q.x, q.y, q.z, 1.4, q.r, { secs: 0.24, n: 14, k: 0.9 }));
      for (let n = 0; n < 8; n++) { const [px, pz] = spot(q.x, q.z, yaw + (n / 8) * TAU, q.r * 0.72); later(g, 0.04 + 0.012 * n, () => g.vfx.prism?.(px, q.y, pz, { kind: 'light', color: RIVER.hue, core: RIVER.hi, w: 1, h: 4 + (n % 3) * 1.4, taper: 0.3, rise: 0.08, hold: 0.1, fall: 0.4, alpha: 0.7 })); }
      thud(g, 32, 90, 0.44);
      sfx(760, 0.8, 'sawtooth', 0.09, -620);
      shake(1.1);
    },
    ninerivers(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      boom(g, L, x, y, z, 4.4, { k: 1.3, light: 8 });
      lines.forEach((a, n) => { later(g, 0.012 * n, () => lane(g, n % 3 ? RIVER : L, x, y, z, a, 2, s.l, s.w, { secs: 0.56, k: 0.8, tear: n % 2 === 0 })); for (let j = 1; j < 6; j++) later(g, 0.11 * j, () => { const [px, pz] = spot(x, z, a, j * 4.1); splash(g, px, y, pz, 1.6, 0.9); }); });
      for (let n = 0; n < 3; n++) later(g, 0.16 * n, () => g.vfx.ring(x, y + 0.2 + n * 0.4, z, { color: n % 2 ? GILT.hue : RIVER.hi, r0: 2, r1: 9 - n, life: 0.5, thick: 0.3 }));
      for (let n = 0; n < 9; n++) sfx(196 * 2 ** ((n * 2) / 12), 0.7, 'triangle', 0.05, 30);
      thud(g, 30, 80, 0.44);
      shake(1.1);
    },
  },
});
