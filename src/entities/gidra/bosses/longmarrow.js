import { Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop, loft, pair, path, web } from '../../giantForm.js';
import { beam, boom, chime, edge, gather, hoop as ringOf, lane, later, rise, scatter, thud, tone } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA_L, BONE, KELP, RUST, clamp01, glowing, lit, only, over, plain, toneAt, vnoise } from '../paint.js';
import { TAU, puppetBoss, ramp } from '../puppet.js';
import { barnacled, barnacles, bored, pointed, rib, slimed, strand, thing } from '../reef.js';

/**
 * Long Marrow: an eel that ate so well for so long that when it starved it took a hundred years over it, and has not noticed being finished. The light in it is
 * what it is hungry with. It once swam through the rose window of the cathedral, and has been wearing it since; it will go through anything, to see if it can.
 */
const KIT = GRAND_KITS.longmarrow.kit;
const { abs, asin, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const [L, BONEY, SEA] = [GIDRA_LOOKS.coldlight, GIDRA_LOOKS.bone, GIDRA_LOOKS.tide];
const FIN = [0x24060a, 0x4a0c10, 0x781818, 0xa42c20, 0xcc5436, 0xec9868];
const HIDE = [0x080c0a, 0x121c16, 0x223022, 0x3a4a2c, 0x646c34, 0xa09c50];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const SEGS = 13;
const LEN = 6.6;
/** How far its ribs reach under it, `k` of the way down it; and how high it carries each part of itself. */
const deep = (k) => 10 * (1 - 0.86 * k ** 1.3);
const HIGH = [24, 23, 20.6, 18, 16, 15, 15, 16, 17.6, 19.6, 21.4, 22.4, 22, 20];
const Y = 24;
const joints = {
  body: [null, [0, Y, 0]],
  'cage*': ['body', [1.2, Y + 0.6, 3]],
  'fin*': ['body', [3.4, Y - 2, 6.6]],
  neck1: ['body', [0, Y, 8]], rose: ['neck1', [0, Y + 2, 11]],
  neck2: ['neck1', [0, Y, 14.6]], neck3: ['neck2', [0, Y, 21.2]],
  head: ['neck3', [0, Y, 27.4]], jaw: ['head', [0, Y - 1.6, 31]],
  ...Object.fromEntries([['M', 0], ['L', 2], ['R', -2]].flatMap(([s, x]) => [[`ray1${s}`, ['head', [x, Y + 5.4, 31]]], [`ray2${s}`, [`ray1${s}`, [x * 1.8, Y + 15, 24]]]])),
  ...Object.fromEntries(Array.from({ length: SEGS }, (_, i) => [`seg${i}`, [null, [0, 0, 0]]])),
};
/** One bone of its back at `z`, `q` the size of it, with the light showing either side. */
const vert = (y, z, q, spine = 5) => [
  ell('bone', [0, y, z], [2.5 * q, 2.3 * q, 1], { hard: true }), hoop('bone', [0, y, z], 1.9 * q, 0.8, 'z'),
  shard('bone', [0, y + 1.2 * q, z], [0, 1, -0.5], spine * q, 0.95 * q, { n: 4, back: 0.6, tip: 0.6 }), pair(path('bone', [[1.4 * q, y + 0.2, z], [4 * q, y + 0.9 * q, z - 1]], 0.9 * q, 0.5 * q, { hard: true })),
];
const ribs = (y, z, r, k = 1) => pair(rib('rib', [1.4, y + 0.4, z], [1, y - r, z + 1.6], r * 0.66, 0.95 * k, { r1: 0.5 }));
/** The fin along its back (`s` 1) or under it (-1), from `z0` to `z1`: rays, and what is left of the skin between them. */
const sail = (z0, z1, y, h0, h1, seed, s = 1) => {
  const n = max(2, Math.round((z1 - z0) / 2.6));
  const tall = (z) => h0 + (h1 - h0) * clamp01((z - z0) / (z1 - z0));
  const lean = -0.34;
  return [
    { tag: 'fin', hard: true, along: (x, q, z) => clamp01(((q - y) * s) / tall(z)), d(x, q, z) {
      const v = (q - y) * s;
      const at = z - v * lean;
      const h = tall(at);
      const cut = 0.9 - 0.2 * abs(sin(((at - z0) / (z1 - z0)) * n * PI)) - 0.5 * max(0, vnoise(at / 3, seed, 0.5, 9) - 0.5);
      const hole = vnoise(at / 1.9, v / 2.4, seed * 3.1, 4) - 0.72;
      return max(abs(x - 0.5 * sin(at * 0.9 + v * 0.5)) - 0.42, z0 - at, at - z1, -v, v - h * cut, hole * 5);
    } },
    ...Array.from({ length: n + 1 }, (_, i) => { const z = z0 + ((z1 - z0) * i) / n; const h = tall(z) * (0.94 + 0.12 * sin(i * 5 + seed)); return path('ray', [[0, y, z], [0, y + s * h * 0.5, z + h * 0.5 * lean], [0, y + s * h, z + h * lean * 1.2]], 0.6, 0.42, { hard: true }); }),
  ];
};
/** Where it still has its skin on: a coat over whatever `under` is, on one side only. */
const coat = (under, where) => ({ tag: 'hide', d: (x, y, z) => max(under.d(x, y, z) - 0.9, where(x, y, z)) });
const ripped = (seed, much) => (x, y, z) => (vnoise(x / 3.4, y / 3.4, z / 3.4, seed) - much) * 5;

const ROSE = { c: [0, Y - 2.6, 11], r: 8, R: 15.6 };
const rose = () => {
  const [cx, cy, cz] = ROSE.c;
  const at = (a, r) => [cx + sin(a) * r, cy + cos(a) * r, cz];
  const N = 12;
  return [
    hoop('lead', ROSE.c, ROSE.R, 1.1, 'z'), hoop('lead', ROSE.c, ROSE.r, 0.9, 'z'),
    ...Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU; if (i === 4) return path('lead', [at(a, ROSE.R), at(a + 0.1, 12.4)], 0.8, 0.5, { hard: true }); return path('lead', [at(a, ROSE.r), at(a, ROSE.R)], 0.75, 0.75, { hard: true }); }),
    ...Array.from({ length: N }, (_, i) => hoop('lead', at(((i + 0.5) / N) * TAU, 12.9), 2.1, 0.5, 'z')),
    // The glass there still is in it, and the jagged ends of what there is not.
    ...[0, 1, 2, 5, 6, 8, 9, 11].map((i) => { const m = ((i + 0.5) / N) * TAU; const broke = [2, 6, 9].includes(i); return { tag: ['aqua', 'ruby', 'amber'][i % 3], hard: true, d: (x, y, z) => { const [p, q] = [x - cx, y - cy]; const r = hypot(p, q); const off = abs(((atan2(p, q) - m + PI * 5) % TAU) - PI); return max(abs(z - cz) - 0.42, r - ROSE.R, ROSE.r - r, (off - PI / N) * r, broke ? r - 11.4 - 2 * sin(p * 2.1 + q * 1.3) : -9); } }; }),
    strand('kelp', at(2.1, 15.6), [at(2.1, 15.6)[0] + 1, cy - 17.6, cz - 1], 1.2, { face: [0, 0, 1], seed: 3, wave: 0.7 }), strand('kelp', at(-2.3, 15.6), [at(-2.3, 15.6)[0] - 1, cy - 19, cz - 1], 1.1, { face: [0, 0, 1], seed: 6, wave: 0.7 }),
    ...barnacles('barn', [[at(0.5, 16.4), [0.4, 0.9, 0.3], 1.3], [at(0.66, 16.4), [0.6, 0.8, 0.2], 1], [at(-1.2, 16.4), [-0.9, 0.3, 0.3], 1.4]]),
  ];
};

const skull = loft('skull', 'z', [[26, 0, Y + 1.6, 3.4, 3, 3], [30, 0, Y + 2, 5.6, 4.8, 3.6], [34, 0, Y + 2, 5.9, 4.6, 3], [38, 0, Y + 1.2, 4.3, 3.6, 2.2], [44, 0, Y + 0.4, 3, 2.5, 1.5], [49, 0, Y - 0.2, 2.5, 2, 1.2], [51.4, 0, Y - 0.5, 1.5, 1.3, 1]]);
const needle = (x, y, z, dy, n, r = 0.62) => shard('tooth', [x, y, z], [x * 0.03, dy, -0.16], n, r, { n: 4, back: 0.8, tip: 0.8 });
const TEETH = [[2.3, 50, 4.6], [2.7, 47.4, 6.4], [2.9, 44.6, 4], [3.2, 42, 5.6], [3.7, 39.4, 3.6], [4.2, 37, 4.4]];
const pieces = {
  body: { K: 1.4, shapes: [
    path('marrow', [[0, Y, -4], [0, Y, 9]], 1.9, 1.9, { hard: true }), ...[-1.6, 1.8, 5.2].flatMap((z) => vert(Y, z, 1.2, 5.4)), ...sail(-4, 8, Y + 4, 7, 9, 1),
    // What it breathed with.
    ell('heart', [0, Y - 4.4, 3], [2.4, 2.6, 3.8]), path('bone', [[0, Y - 10.6, -1], [0, Y - 11.4, 3], [0, Y - 9.8, 8]], 1.1, 0.8, { hard: true }), coat(path('hide', [[0, Y + 0.6, -4], [0, Y + 0.6, 8]], 2.6, 2.8), (x, y, z) => max(ripped(3, 0.56)(x, y, z), 0.4 - x)),
  ] },
  'cage*': { K: 1.4, shapes: [-3, 0.4, 3.8, 7.2].map((z, i) => rib('rib', [1.4, Y + 0.6, z], [0.8, Y - 11 + abs(i - 1.4) * 0.6, z + 1.8], 7.2 - 0.4 * i, 1.15, { r1: 0.55 })) },
  'fin*': { K: 1.45, shapes: [[14, -0.1, 2], [15.6, -0.24, -4], [14, -0.36, -9.4], [10.6, -0.42, -12.6]].flatMap(([r, d, z], i, all) => { const tip = ([q, e, w]) => [3.4 + q, Y - 2 + e * q, 6.6 + w]; const root = (n) => [3.4, Y - 2, 7.4 - n * 1.3]; const mid = (n) => { const [a, b] = [root(n), tip(all[n])]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 1.3, (a[2] + b[2]) / 2 + 0.6]; }; return [path('ray', [root(i), mid(i), tip(all[i])], 0.85, 0.45, { hard: true }), ...(i < 3 ? [web('fin', root(i), mid(i), root(i + 1), mid(i + 1), 0.45, { dip: 0 }), web('fin', mid(i), tip(all[i]), mid(i + 1), tip(all[i + 1]), 0.45, { dip: 0.34 })] : [])]; }).concat(ell('bone', [3.4, Y - 2, 6.6], [1.6, 2, 2.2], { hard: true })) },
  neck1: [path('marrow', [[0, Y, 8], [0, Y, 15]], 1.7, 1.7, { hard: true }), ...[9.4, 12.8].flatMap((z) => vert(Y, z, 1.05)), ...[9.6, 13].map((z) => ribs(Y, z, 5.4, 0.9)), ...sail(8, 14.6, Y + 3.6, 8, 7, 2)],
  rose: { K: 1.4, bounds: [-18, 18, Y - 23, Y + 15, 7, 15], shapes: rose() },
  neck2: [path('marrow', [[0, Y, 14.4], [0, Y, 21.6]], 1.6, 1.6, { hard: true }), ...[16, 19.4].flatMap((z) => vert(Y, z, 0.98)), ...[16.2, 19.6].map((z) => ribs(Y, z, 4.6, 0.85)), ...sail(14.6, 21.2, Y + 3.4, 7, 7, 3)],
  neck3: [path('marrow', [[0, Y, 21], [0, Y, 28]], 1.5, 1.5, { hard: true }), ...[22.6, 26].flatMap((z) => vert(Y, z, 0.95)), ...[22.4, 24.6, 26.8].map((z) => pair(rib('gill', [1.4, Y, z], [0.6, Y - 5, z + 2], 4, 0.8, { r1: 0.6 }))), ...sail(21.2, 27.4, Y + 3.2, 7, 9, 4), coat(path('hide', [[0, Y, 21], [0, Y, 28]], 2.2, 2.6), (x, y, z) => max(ripped(8, 0.6)(x, y, z), -x - 0.4))],
  head: { K: 1.9, bounds: [-9, 9, Y - 9, Y + 20, 20, 56], shapes: [
    skull, ell('brain', [0, Y + 2.4, 31.6], [5.2, 3.6, 3.6], { hard: true }),
    // Eyes: a pit each side, and far down it a light.
    ...[-1, 1].flatMap((s) => [hoop('bone', [s * 4.9, Y + 2.7, 36], 2.5, 0.85, 'x'), ell('pit', [s * 4.5, Y + 2.7, 36], [1.3, 2.3, 2.3], { hard: true }), ell('eye', [s * 5.1, Y + 2.7, 36.3], [0.95, 1.25, 1.25], { hard: true }), path('bone', [[s * 4, Y + 5.6, 32], [s * 5.4, Y + 5.8, 36], [s * 3.6, Y + 4, 41]], 0.9, 0.6, { hard: true }), path('bone', [[s * 5, Y, 33], [s * 5.7, Y - 0.8, 37], [s * 3.4, Y - 0.6, 43]], 1, 0.7, { hard: true }), ell('pit', [s * 1.9, Y + 1.9, 48], [0.9, 0.8, 1.5], { hard: true }), path('hide', [[s * 1.4, Y + 1.6, 50], [s * 2, Y + 2.8, 52]], 0.8, 0.9, { hard: true })]),
    path('crack', [[-1.4, Y + 7, 30], [0.6, Y + 6.6, 33], [-0.6, Y + 5.4, 37], [1, Y + 4, 40.6]], 0.7, 0.4, { hard: true }),
    // Half its face, which it has kept for best.
    coat(skull, (x, y, z) => max(0.9 - x + 0.9 * sin(z * 0.8), 2.9 - hypot(y - Y - 2.7, z - 36), (vnoise(y / 3, z / 3, 2, 6) - 0.68) * 6, y > Y - 1.6 ? -9 : Y - 1.6 - y)),
    ...TEETH.flatMap(([x, z, n]) => [needle(x, Y - 1, z, -1, n), needle(-x, Y - 1, z + 0.4, -1, n * (n > 5 ? 0.9 : 1.1))]), needle(0.8, Y - 1.2, 51, -1, 3.4), needle(-0.8, Y - 1.2, 51, -1, 4),
    ...sail(27, 35, Y + 5.6, 9, 4, 5),
  ] },
  jaw: { K: 1.9, shapes: [
    ...[-1, 1].map((s) => path('bone', [[s * 4.8, Y - 0.8, 31], [s * 5, Y - 3.6, 33.6], [s * 3.4, Y - 4.4, 42], [s * 1, Y - 4, 50.4]], 1.5, 1.1, { hard: true })), ell('bone', [0, Y - 4.1, 50], [2, 1.4, 1.9], { hard: true }),
    ...[[1.2, 50.6, 4.4], [2, 48, 6], [2.5, 45.4, 3.8], [3, 42.8, 5], [3.6, 40, 3.4], [4.1, 37.4, 4]].flatMap(([x, z, n]) => [needle(x, Y - 3.8, z, 1, n), needle(-x, Y - 3.8, z - 0.5, 1, n * 0.95)]),
    web('gum', [4.4, Y - 3.4, 33], [1, Y - 4.4, 49], [-4.4, Y - 3.4, 33], [-1, Y - 4.4, 49], 0.6, { dip: 0 }), path('tongue', [[0, Y - 3.4, 34], [0, Y - 2.6, 39], [0.4, Y - 2.8, 45]], 1.1, 0.5, { hard: true }),
    strand('kelp', [3.4, Y - 4.6, 42], [4.2, Y - 11.4, 40.6], 0.9, { face: [1, 0, 0], seed: 2 }), strand('kelp', [-2.6, Y - 4.6, 45], [-3, Y - 10.4, 43], 0.8, { face: [1, 0, 0], seed: 5 }),
  ] },
  ...Object.fromEntries([['M', 0], ['L', 2], ['R', -2]].flatMap(([s, x]) => [
    [`ray1${s}`, [path('ray', [[x, Y + 5, 31], [x * 1.4, Y + 11, 28.6], [x * 1.8, Y + 15, 24]], 0.8, 0.6, { hard: true })]],
    [`ray2${s}`, [path('ray', [[x * 1.8, Y + 15, 24], [x * 2.2, Y + 17.6, 17], [x * 2.6, Y + 15.6, 9]], 0.65, 0.5, { hard: true }), { tag: 'fin', hard: true, along: (q, w, z) => clamp01((13 - z) / 9), d: (q, w, z) => max(abs(q - x * 2.55) - 0.5, hypot((w - Y - 15.2) / 2.1, (z - 8.4) / 4.4) * 2.1 - 2.1) }]],
  ])),
};
for (let i = 0; i < SEGS; i++) {
  const k = i / SEGS;
  const [r, q] = [deep(k), 1.15 - 0.72 * k];
  const last = i === SEGS - 1;
  const tall = (j) => (j < 8 ? 6.4 - 0.3 * j : 4 + (j - 8) * 0.9);
  pieces[`seg${i}`] = { K: 1.3, bounds: [-10, 10, -14, 14, -14, 5], shapes: [
    path('marrow', [[0, 0, 0.6], [0, 0, last ? -3 : -LEN - 0.6]], 1.7 * q, 1.7 * q, { hard: true }),
    ...[-1.5, -4.9].flatMap((z) => vert(0, z, q)), ...(r > 2.6 ? [-1.5, -4.9].map((z, n) => ribs(0, z, r - n * 0.3, 1.05 - 0.4 * k)) : []),
    ...sail(-LEN, 0, 2.6 * q, tall(i + 1), tall(i), i + 6), ...(i > 7 ? sail(-LEN, 0, -1.4 * q, tall(i + 1) * 0.8, tall(i) * 0.8, i + 31, -1) : []),
    ...(last ? [path('ray', [[0, 0, -3], [0, 0.4, -8], [0, 1.6, -13]], 0.9, 0.5, { hard: true })] : []),
    ...([1, 4, 5, 8].includes(i) ? [coat({ d: (x, y) => abs(hypot(x / (r * 0.62 + 1.2), (y + r * 0.42) / (r * 0.62)) - 1) * r * 0.62 }, (x, y, z) => max(abs(z + 3.3) - 3.4, i % 2 ? -x : x, ripped(i, 0.55)(x, y, z)))] : []),
    ...([2, 6].includes(i) ? [strand('kelp', [4 * q, 0.6, -2], [5, -12.6 + k * 4, -4], 1.1, { face: [1, 0, 0], seed: i, wave: 0.7 }), ...barnacles('barn', [[[-2, 1.6, -1.6], [-0.7, 0.7, 0], 1.3], [[-2.6, 0.6, -3.4], [-1, 0.3, 0], 1]])] : []),
  ] };
}
const spotted = (q) => { const n = vnoise(q.x / 1.7, q.y / 1.7, q.z / 1.7, 12); return n > 0.66 ? toneAt(HIDE, 0.84 + q.ny * 0.1) : n > 0.58 ? HIDE[0] : toneAt(HIDE, lit(q, -0.02, { base: 0.4, top: 0.2, front: 0.06, fold: 0.4, mottle: 0.1 })); };
const old = slimed(KELP, bored(BONE[0], plain(BONE, -0.06, { mottle: 0.16 }), { much: 0.1 }), { much: 0.12, size: 2.2 });
const paint = {
  bone: old, skull: old, rib: over((q) => q.ny < -0.5, plain(BONE, 0), plain(BONE, -0.14, { mottle: 0.2 })), gill: plain(FIN, -0.06), marrow: glowing(AQUA_L, 0), heart: glowing(AQUA_L, 0.12), brain: glowing(AQUA_L, 0), eye: glowing(AQUA_L, 0.3), crack: glowing(AQUA_L, 0), pit: only(0x08080c),
  hide: spotted, fin: (q) => toneAt(FIN, 0.28 + 0.5 * clamp01(q.shape.along?.(q.x, q.y, q.z) ?? 0.4) + 0.06 * sin(q.z * 2.4)), ray: pointed(FIN, 0.1), tooth: pointed(BONE, 0.16), gum: plain(FIN, -0.16), tongue: plain(FIN, 0.06), kelp: plain(KELP, 0.06, { mottle: 0.4, size: 1.4 }), barn: barnacled(BONE),
  lead: over((q) => vnoise(q.x / 1.6, q.y / 1.6, q.z / 1.6, 3) > 0.62, plain(RUST, 0.16), plain(RUST, -0.16)), aqua: glowing(AQUA_L, -0.16), ruby: plain(FIN, 0.14), amber: plain([0x30200a, 0x5a3c10, 0x8a6018, 0xb48428, 0xd4a848, 0xf0d084], 0.1),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const V = new Vector3();
/** Its neck: each of the three, and the head to go with them. */
const neck = (a, b, c, h, y = 0) => ({ neck1: [a, y * 0.5, 0], neck2: [b, y * 0.6, 0], neck3: [c, y * 0.5, 0], head: [h, y * 0.4, 0] });
const fins = (z, x = 0) => ({ 'fin*': [x, 0, z] });
const cage = (k) => ({ 'cage*': [0, 0, k] });
const moves = {
  // It is not the jaws you need to watch. It shows you its heart, and then it shuts the door on you.
  ribsnap: {
    wind: 0.85,
    rows: [
      [-0.85, null], [-0.34, { up: 0.4, fwd: -0.7, pitch: -0.6, ...neck(-0.2, -0.1, 0.3, 0.5), ...cage(0.9), ...fins(0.5), glow: 0.5 }, 'io'], [-0.1, { up: 0.5, fwd: -0.8, pitch: -0.74, ...neck(-0.3, -0.1, 0.3, 0.6), ...cage(1.25), jaw: [0.6, 0, 0], ...fins(0.7), glow: 1, shake: 0.02 }, 'out'],
      [0, { up: -0.2, fwd: 1.3, pitch: 0.12, ...neck(0.36, 0.2, -0.1, -0.1), ...cage(-0.14), jaw: [0, 0, 0], ...fins(-0.5), glow: 0.8 }, 'in'], [0.1, { up: -0.22, fwd: 1.36, pitch: 0.14, ...neck(0.36, 0.2, -0.1, -0.1), ...cage(-0.06), jaw: [0.1, 0, 0], ...fins(-0.5), shake: 0.04 }, 'out'],
      [0.4, { up: -0.2, fwd: 1.1, pitch: 0.1, ...neck(0.3, 0.3, 0, 0), ...cage(0), glow: 0.3 }, 'io'], [0.95, null, 'io'],
    ],
  },
  // It draws itself out straight, and turns round once. There is a good deal of it to get out of the way of.
  spinelash: {
    wind: 1.1,
    rows: [
      [-1.1, null], [-0.5, { up: 0.1, spin: -0.7, taut: 0.6, ...neck(0.1, 0.1, 0.1, 0, 1), flow: 1, ...fins(0.3), glow: 0.3 }, 'io'], [-0.16, { up: 0.14, spin: -1, taut: 0.9, ...neck(0.1, 0.1, 0.1, 0, 1.3), flow: 2, ...fins(0.5), glow: 0.7, shake: 0.02 }, 'out'],
      [0, { up: -0.3, spin: 1.4, taut: 1, roll: -0.3, ...neck(0.3, 0.2, 0, -0.2, -0.4), ...fins(0.1), glow: 0.9 }, 'in'], [0.36, { up: -0.3, spin: 5.2, taut: 1, roll: -0.3, ...neck(0.3, 0.2, 0, -0.2, -0.3), ...fins(0.1), jaw: [0.3, 0, 0], glow: 0.7 }, 'lin'], [0.66, { up: 0, spin: TAU, taut: 0.5, ...neck(0, 0, 0, 0, 0.3) }, 'out'], [1.15, { spin: TAU }, 'io'],
    ],
  },
  // The narrower the better.
  threadtheneedle: {
    wind: 1.1,
    rows: [
      [-1.1, null], [-0.6, { up: 0.2, fwd: -0.7, ...neck(-0.5, -0.3, 0.5, 0.5), flow: 1.4, ...fins(0.5) }, 'io'], [-0.16, { up: -0.2, fwd: -1.1, pitch: 0.04, ...neck(0.6, 0.38, -0.36, -0.56), taut: 0.7, ...fins(-1.1, 0.6), jaw: [-0.06, 0, 0], glow: 1, shake: 0.02 }, 'io'],
      [0.06, { up: -0.1, ...neck(0.64, 0.42, -0.4, -0.62), taut: 1, ...fins(-1.3, 0.8), roll: 1, gone: 0.3, glow: 1.2 }, 'in'], [0.44, { up: -0.1, ...neck(0.64, 0.42, -0.4, -0.62), taut: 1, ...fins(-1.3, 0.8), roll: TAU, gone: 1, glow: 1 }, 'out'],
      [0.46, { up: -0.1, ...neck(0.64, 0.42, -0.4, -0.62), taut: 1, ...fins(-1.3, 0.8), roll: 0, gone: 1, glow: 1 }], [0.74, { up: 0.2, gone: 1, ...neck(-0.4, -0.3, 0.3, 0.3), ...fins(0.6), taut: 0.2 }, 'out'], [1.3, { gone: 1 }, 'io'],
    ],
  },
  // It has more of them than it needs.
  vertebrae: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.9, { up: -0.3, sq: 0.3, ...neck(0.3, 0.3, 0, 0), arch: 0.4, ...fins(-0.3) }, 'io'], [-0.66, { up: 0.1, ...neck(0.1, 0.2, 0.1, 0), arch: 1, ...fins(0.5), glow: 0.5 }, 'out'], [-0.3, { up: 0, ...neck(0.1, 0.2, 0, -0.1), arch: 1, ...fins(0.4), shake: 0.06, glow: 1 }, 'io'],
      [0, { up: -0.16, ...neck(0.3, 0.2, 0, -0.3), arch: 0.7, jaw: [0.5, 0, 0], ...fins(0), glow: 0.7 }, 'in'], [0.3, { up: -0.1, ...neck(0.2, 0.2, 0, -0.2), arch: 0.5, jaw: [0.3, 0, 0], shake: 0.03 }], [1.15, null, 'io'],
    ],
    stage(put, s, { m }) {
      if (s < -0.66 || s > 0.8) return;
      const o = m.windAt || m;
      const size = m.baseScale || 2.2;
      KIT.spots('vertebrae', o.x, o.z, o.yaw).forEach((q, n) => {
        const t = s - 0.03 * n;
        if (s < -0.34) {
          // Off the top of it, and up out of sight.
          const k = ramp(-0.66 + 0.02 * n, -0.34, s);
          if (k > 0 && k < 1) put(`up${n}`, loose, o.x + (q.x - o.x) * 0.3 * k - sin(o.yaw) * 3, m.y + 6.4 + 9 * k, o.z + (q.z - o.z) * 0.3 * k - cos(o.yaw) * 3, { rx: k * 9 + n, ry: n, s: size });
          return;
        }
        const y = t < 0 ? 13 * (1 - (1 + t / 0.34) ** 2) : 0.9 * max(0, sin(min(1, t / 0.3) * PI));
        if (t > -0.34) put(`down${n}`, loose, q.x, m.y + 0.35 + y, q.z, { rx: min(t, 0.3) * 11 + n, ry: n * 2, rz: min(t, 0.3) * 5, s: size * 1.25 * (1 - ramp(0.5, 0.78, t)) });
      });
    },
  },
  // The light it is hungry with, and a look round the room.
  coldlight: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.6, { up: 0.1, fwd: -0.3, ...neck(-0.5, -0.3, -0.1, 0.3), jaw: [0.1, 0, 0], ...cage(0.3), glow: -0.5 }, 'io'], [-0.14, { up: 0.16, fwd: -0.5, pitch: -0.1, ...neck(-0.6, -0.4, 0, 0.5), jaw: [0.3, 0, 0], ...cage(0.5), ...fins(0.6), glow: 1.4, shake: 0.03 }, 'io'],
      [0, { up: -0.1, fwd: 0.3, ...neck(0.3, 0.2, 0.1, -0.5, 0.7), jaw: [0.9, 0, 0], ...cage(0.1), ...fins(0.3), glow: 1.8 }, 'snap'], [0.4, { up: -0.1, fwd: 0.3, ...neck(0.3, 0.2, 0.1, -0.5, -0.7), jaw: [0.96, 0, 0], ...cage(0.1), ...fins(0.3), glow: 1.5, shake: 0.02 }, 'io'], [0.66, { ...neck(0.2, 0.1, 0, -0.1, -0.3), jaw: [0.3, 0, 0], glow: -0.2 }, 'io'], [1.2, null, 'io'],
    ],
  },
};
const habits = [
  // There is something following it. There always is.
  ['tail', [[0.3, null], [1, { ...neck(0, 0, 0.1, 0.1, 1.6), flow: 0.8 }, 'io'], [1.5, { ...neck(0, 0, 0.1, 0.1, 1.9), jaw: [0.5, 0, 0], flow: 0.8, glow: 0.3 }, 'io'], [1.62, { ...neck(0, 0, 0.1, 0.1, 2.2), jaw: [0, 0, 0], flow: 1.4 }, 'snap'], [2, { ...neck(0, 0, 0.1, 0.1, 1.9), jaw: [0.1, 0, 0], flow: 2 }, 'io'], [2.9, null, 'io']]],
  // A rattle, from the neck all the way down, to see that it is all still there.
  ['rattles', [[0.3, null], [0.8, { up: 0.14, ...neck(-0.3, -0.2, 0.2, 0.2), ...cage(0.3) }, 'io'], [1, { up: 0.14, ...neck(-0.3, -0.2, 0.2, 0.2), ...cage(-0.04), shake: 0.03, rattle: 0.01 }, 'in'], [2.1, { up: 0.1, ...neck(-0.2, -0.2, 0.2, 0.2), ...cage(0.1), shake: 0.02, rattle: 1 }, 'lin'], [2.2, { rattle: 0 }], [2.7, null, 'io']]],
  // It tries the window again, to see if it has got any bigger.
  ['window', [[0.3, null], [0.9, { ...neck(-0.1, 0.5, 0.7, 0.8), jaw: [0.2, 0, 0] }, 'io'], [1.2, { ...neck(-0.1, 0.5, 0.8, 0.9), jaw: [-0.03, 0, 0], rose: [0.3, 0, 0.2] }, 'in'], ...[1.4, 1.6, 1.8].map((t, i) => [t, { ...neck(-0.1, 0.5, 0.8, 0.9, i % 2 ? 0.2 : -0.2), rose: [0.3, 0, i % 2 ? 0.5 : -0.4] }, 'io']), [2.3, { ...neck(-0.2, -0.1, 0, 0.3), jaw: [0.4, 0, 0] }, 'io'], [3, null, 'io']]],
];

/** What it does with the length of itself that following its head does not see to: swims, draws itself out straight, throws itself round or over its own back, and comes down. */
function trail(m, k) {
  const { p, t, v } = k;
  const U = 0.05;
  const pts = m.pup.ropes[0].pts;
  const a = pts[0].clone();
  const [taut, arch, spin, down] = [v('taut.x'), v('arch.x'), v('spin'), v('down.x')];
  const live = k.dead ? max(0, 1 - k.u) : 1;
  const c = p.body.position;
  const turn = (i) => { const late = spin - 0.1 * i * sin(clamp01(spin / TAU) * PI); return spin ? late : 0; };
  const out = pts.map((q, i) => {
    const o = q.clone();
    const far = i * LEN * U;
    const n = i / SEGS;
    if (taut) o.lerp(V.set(0, a.y - n * 0.24, a.z - far), taut);
    if (arch) { const w = n * 1.5 * PI; const R = (SEGS * LEN * U) / (1.5 * PI); o.lerp(V.set(0.2 * sin(n * 9), a.y + R * (1 - cos(w)), a.z - R * sin(w)), arch); }
    const swim = live * ramp(0, 0.2, n) * (1 - 0.8 * taut) * (1 - 0.8 * arch);
    o.y += swim * 0.17 * sin(t * (1.5 + k.pace) - n * 7.5);
    o.x += swim * 0.1 * sin(t * 1.1 - n * 5 + 1);
    // The tail of it goes first, and the rest a bone at a time.
    const drop = clamp01(down - (SEGS - i) * 0.5);
    const low = (k.dead ? 0.1 + 0.34 * deep(n) * U : (deep(n) + 1.6) * U) + 0.02;
    if (drop) o.y += (low + 0.24 * abs(sin(clamp01(down - (SEGS - i) * 0.5 - 1) * PI * 2)) * (1 - clamp01((down - (SEGS - i) * 0.5 - 1) / 2)) - o.y) * drop * drop;
    o.y = max(o.y, low);
    if (i && spin) { const s = turn(i); const [x, z] = [o.x - c.x, o.z - c.z]; o.x = c.x + x * cos(s) + z * sin(s); o.z = c.z + z * cos(s) - x * sin(s); }
    return o;
  });
  for (let i = 0; i < SEGS; i++) {
    const o = p[`seg${i}`];
    o.position.copy(out[i]);
    const d = V.subVectors(out[i], out[i + 1]);
    const l = d.length() || 1e-3;
    const drop = clamp01(down - (SEGS - i) * 0.5);
    o.rotation.set(-asin(max(-1, min(1, d.y / l))), atan2(d.x, d.z), (i % 3 ? 1.3 : -1.2) * drop * drop + (k.pace * 0.1 + 0.05) * live * sin(t * 1.3 - i * 0.7) + (v('rattle.x') ? 0.5 * sin(t * 40) * max(0, 1 - abs(v('rattle.x') * SEGS - i) / 2.4) : 0));
    o.scale.set(1, 1, l / (LEN * U));
  }
  // A light that runs down it, and is always on its way somewhere.
  p.rose.rotation.z += 0.09 * sin(t * 0.8) + 0.2 * sin(k.a * 0.5) * k.pace;
  const beat = 1 + 0.12 * max(0, sin(t * 2.6)) ** 6;
  p.cageL.scale.setScalar(beat);
  p.cageR.scale.setScalar(beat);
}

export const SPEC = {
  U: 0.05, K: 1.5, joints, pieces, paint, bounds: [-20, 20, 2, 60, -8, 60],
  ropes: [{ joints: Array.from({ length: SEGS }, (_, i) => `seg${i}`), from: ['body', [0, 0, -3.6]], len: LEN, high: HIGH, bend: 0.36, wave: 5, n: 1.3, rate: 0.9, up: 1 }],
  chains: [
    { joints: ['neck1', 'neck2', 'neck3'], sway: 0.06, rate: 1, lag: 0.8, lift: 0.05, stiff: 40, turn: 0.4 }, { joints: ['finL'], sway: 0, lift: 0, turn: 0 }, { joints: ['finR'], sway: 0, lift: 0, turn: 0 },
    ...['M', 'L', 'R'].map((s, i) => ({ joints: [`ray1${s}`, `ray2${s}`], sway: 0.13, lift: 0.16, rate: 1.5 + 0.2 * i, lag: 0.9, stiff: 34, damp: 4, trail: 0.16, jolt: 0.9 })),
  ],
  neck: [['neck1', 0.25], ['neck2', 0.25], ['head', 0.5]],
  gait: { drift: 0.06, sway: 0.8, hover: 0.1, lean: 0.3 },
  stand: { ...neck(-0.5, -0.42, 0.26, 0.62), jaw: [0.16, 0, 0], ...fins(0.05) }, going: { ...neck(-0.3, -0.3, 0.16, 0.42), ...fins(-0.3, 0.2) }, hunt: { ...neck(-0.14, 0, 0.14, 0), jaw: [0.14, 0, 0], ...fins(0.2) },
  moves, habits,
  tick(m, dt, k) {
    // It rows with what it has for arms.
    const row = k.dead ? 0 : 0.16 + 0.2 * k.pace;
    k.p.finL.rotation.z += row * sin(k.t * 2.2);
    k.p.finR.rotation.z -= row * sin(k.t * 2.2);
    trail(m, k);
  },
  light: { dead: 0.9 },
  dies: {
    gone: 3.3, falls: 1.5,
    rows: [
      [0, null], [0.4, { up: 0.3, ...neck(-0.5, -0.3, -0.3, -0.3), jaw: [0.9, 0, 0], ...cage(0.8), ...fins(0.9), glow: 1.2, shake: 0.04 }, 'out'], [0.6, { up: 0.3, ...neck(-0.5, -0.4, -0.3, -0.2, 0.3), jaw: [0.8, 0, 0], ...cage(0.7), ...fins(0.8), glow: 0.8, shake: 0.04, down: 0.6 }, 'io'],
      [1.5, { up: 0.1, ...neck(-0.3, 0, 0.1, 0.3, -0.3), jaw: [0.4, 0, 0], ...cage(0.3), ...fins(0.2), glow: 0.1, down: 6.6 }, 'lin'], [1.84, { up: -0.8, roll: 0.5, ...neck(0.1, 0.04, 0, -0.04, 0.1), rose: [1, 0, 0.3], jaw: [0.3, 0, 0], ...cage(1), ...fins(0.3), down: 9, glow: -0.2, shake: 0.03 }, 'in'],
      [2.1, { up: -0.74, roll: 0.56, ...neck(0, -0.06, 0.02, 0, 0.1), rose: [1.25, 0, 0.4], jaw: [0.5, 0, 0], ...cage(1.1), ...fins(0.2), down: 10.5, glow: -0.3 }, 'out'], [3, { up: -0.8, roll: 0.6, ...neck(0.1, 0.04, 0, -0.02, 0.12), rose: [1.15, 0, 0.44], jaw: [0.36, 0, 0], ...cage(1.14), ...fins(0.2), down: 13, glow: -0.9 }, 'io'],
    ],
    balls: [['body', 0, -2, 2, 4], ['head', 0, 1, 6, 4.4], ['jaw', 0, -2, 17, 1.4]],
    then(m, u, { fl }) {
      const g = m.game;
      for (let i = SEGS; i > 2; i -= 2) { const at = 0.72 + (SEGS - i) * 0.075; if (u > at && !(fl.seg >= SEGS - i)) { fl.seg = SEGS - i; const o = m.model.parts[`seg${i - 1}`].getWorldPosition(V); boom(g, BONEY, o.x, m.y, o.z, 1.2, { k: 0.4, crack: false }); tone(g, 900 - 60 * (SEGS - i), 0.12, 'square', 0.05, -260); } }
      if (u > 1.8 && !fl.down) { fl.down = true; boom(g, BONEY, m.x, m.y, m.z, 3.6, { k: 0.9 }); thud(g, 50, 170, 0.28); tone(g, 420, 2, 'sine', 0.1, -330); }
    },
  },
  strikers: [['jaw', 'claw']],
};
/** One of the bones of its back, come away. */
const loose = thing(() => SPEC, 'loose');
pieces.loose = { at: [0, 0, 0], K: 1.9, shapes: [...vert(0, 0, 1.5, 4), path('marrow', [[0, 0, -2], [0, 0, 2]], 1.5, 1.5, { hard: true }), pair(rib('rib', [2, 0.4, 0], [3.4, -5, 1.4], 2.6, 0.9, { r1: 0.5 }))] };

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
const maw = (m) => m.model.parts.head.localToWorld(V.set(0, -0.06, 0.75)).clone();
export default puppetBoss('longmarrow', SPEC, {
  look: L, rageText: 'You would fit through. Let us see.', height: 2.6, flare: [0.16, 0.5, 0.56],
  tones: { ribsnap: [240, 0.6, 'square'], spinelash: [110, 0.9, 'sawtooth'], threadtheneedle: [520, 0.9, 'sine'], vertebrae: [300, 1, 'square'], coldlight: [392, 1.1, 'sine'] },
  live(m, i) {
    if (i.wind === 'coldlight') gather(m, L, maw(m), { rate: 46, r: 3.4, size: 0.13 });
    if (i.wind === 'ribsnap') gather(m, L, m.model.parts.body.localToWorld(V.set(0, -0.2, 0.2)).clone(), { rate: 22, r: 2.2, size: 0.11 });
    if (i.hit === 'threadtheneedle' && i.at < 0.5) rise(m, L, i.point(0, 1.6), { rate: 90, r: 0.9, up: 0.4, size: 0.13, life: 0.7, key: 'wake' });
  },
  strikes: {
    ribsnap(m, { g, yaw, marks: [q], sfx, shake }) {
      boom(g, BONEY, q.x, q.y, q.z, q.r, { k: 0.8 });
      // Shut, from both sides.
      for (const s of [-1, 1]) for (let n = 0; n < 4; n++) { const a = yaw + s * (0.6 + n * 0.45); later(g, 0.012 * n, () => edge(g, n % 2 ? L : BONEY, q.x + sin(a) * q.r * 0.3, q.y + 0.5 + n * 0.35, q.z + cos(a) * q.r * 0.3, a, q.r * 0.7, { sweep: s * 1.6, thick: 0.2, life: 0.2 })); }
      for (let n = 0; n < 4; n++) later(g, 0.02 * n, () => sfx(1100 - n * 190, 0.07, 'square', 0.09, -500));
      thud(g, 60, 240, 0.24);
      shake(0.55);
    },
    spinelash(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (let n = 0; n < 8; n++) later(g, 0.045 * n, () => { const a = yaw + PI + 1.4 + n * (TAU / 8); edge(g, n % 2 ? L : BONEY, x, y + 0.9, z, a, s.r * 0.94, { sweep: 0.9, thick: 0.5, life: 0.2 }); scatter(g, x + sin(a) * s.r * 0.8, y + 0.4, z + cos(a) * s.r * 0.8, BONEY.chips, 5, 5, 0.13, 0.6, 10, 2); if (n % 2 === 0) sfx(300 + n * 30, 0.16, 'sawtooth', 0.06, -180); });
      ringOf(g, BONEY, x, y, z, 1.5, s.r, { secs: 0.3, n: 12, k: 0.5 });
      thud(g, 54, 180, 0.24);
      shake(0.6);
    },
    threadtheneedle(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 0, s.l, s.w, { secs: 0.34, k: 0.6, tear: false });
      lane(g, BONEY, x, y, z, yaw, 1, s.l, s.w * 0.6, { secs: 0.36, k: 0.4, streak: false });
      // And the eyes of the needles.
      for (let n = 0; n < 6; n++) later(g, 0.05 * n, () => { const d = 3 + n * 4; g.vfx.ring(x + sin(yaw) * d, y + 0.14, z + cos(yaw) * d, { color: n % 2 ? L.hue : SEA.hue, r0: 0.3, r1: s.w * 0.62, life: 0.4, thick: 0.3 }); sfx(660 + n * 110, 0.3, 'sine', 0.07, 0); });
      later(g, 0.34, () => { const d = s.l - 2.4; boom(g, L, x + sin(yaw) * d, y, z + cos(yaw) * d, s.w * 0.7, { k: 0.8 }); });
      sfx(180, 0.5, 'sawtooth', 0.1, 420);
      shake(0.55);
    },
    vertebrae(m, { g, s, y, x, z, yaw, sfx, shake }) {
      KIT.spots('vertebrae', x, z, yaw).forEach((q, n) => later(g, 0.03 * n, () => { boom(g, n % 3 ? BONEY : L, q.x, y, q.z, s.r, { k: 0.7, light: 1 }); sfx([880, 784, 698, 659, 587, 523, 494, 440, 392, 349][n % 10], 0.12, 'square', 0.06, -60); }));
      thud(g, 64, 210, 0.22);
      shake(0.5);
    },
    coldlight(m, { g, s, x, y, z, lines, sfx, shake }) {
      // One after another across the hall, as it turns its head.
      [...lines].reverse().forEach((a, n) => later(g, 0.06 * n, () => {
        const h = maw(m);
        beam(g, L, h, { x: x + sin(a) * s.l, y: y + 0.3, z: z + cos(a) * s.l }, 0.8, 0.3);
        lane(g, L, x, y, z, a, 2, s.l, s.w, { secs: 0.22, k: 0.55, tear: n % 2 === 0 });
        sfx(523 + n * 70, 0.36, 'sine', 0.1, -120);
      }));
      chime(g, 784, 0.05, 3);
      sfx(98, 0.8, 'sawtooth', 0.1, 30);
      shake(0.5);
    },
  },
});
