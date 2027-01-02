import { Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, loft, path, web } from '../../giantForm.js';
import { beam, boom, chime, drip, gather, hoop as ringOf, lane, later, rise, scatter, thud, tone } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { BONE, GUM, KELP, PALE, RUST, SEA_L, glowing, only, over, plain, toneAt, vnoise, worn } from '../paint.js';
import { puppetBoss, ramp } from '../puppet.js';
import { ABYSS, barnacled, barnacles, clears, pointed, slimed, thing } from '../reef.js';

/**
 * Lanternjaw: a thing of the deepest floor there is, that got tired of waiting for its dinner to come to it and grew legs. Nine tenths of it is mouth. The
 * light on the stalk is the prettiest thing for miles; everybody it has ever eaten thought so. It has been hooked once, and kept the harpoon.
 */
const KIT = GRAND_KITS.lanternjaw.kit;
const { abs, cos, PI, sin, sqrt } = Math;
const [L, SEA, BONEY] = [GIDRA_LOOKS.coldlight, GIDRA_LOOKS.tide, GIDRA_LOOKS.bone];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const joints = {
  body: [null, [0, 21, -4]],
  head: ['body', [0, 21, -3]],
  jaw: ['head', [0, 19, -0.6]],
  tongue: ['jaw', [0, 16.6, 4]],
  stalk1: ['head', [0, 35.4, 7]],
  stalk2: ['stalk1', [0, 43.4, 7.6]],
  stalk3: ['stalk2', [0, 48.4, 13]],
  lure: ['stalk3', [0, 47.6, 20.4]],
  'arm*': ['body', [10.4, 19, 2]],
  'fin*': ['arm*', [14.6, 15.4, 4.4]],
  'thigh*': ['body', [6.6, 16.4, -5]],
  'shin*': ['thigh*', [8, 9.4, -2.2]],
  'foot*': ['shin*', [8.2, 2.5, -4.2]],
  tail1: ['body', [0, 21, -14]],
  tail2: ['tail1', [0, 21.4, -21]],
  tail3: ['tail2', [0, 22.4, -27]],
};
/** Round the front of a jaw `w` wide that comes out to `z1`: [x, z, how far round it is, -1 to 1]. */
const lip = (n, w, z0, z1) => Array.from({ length: n }, (_, i) => { const k = (i / (n - 1)) * 2 - 1; return [sin(k * 1.5) * w, z0 + (z1 - z0) * cos(k * 1.5), k]; });
const long = (i) => [1, 0.58, 0.82, 0.5, 0.94, 0.66][i % 6];
const photophores = (list) => list.map((p, i) => ell('spot', p, i % 3 ? 0.55 : 0.8, { hard: true }));
const wart = (list) => list.map(([x, y, z, r]) => ell('hide', [x, y, z], r));
const sides = (list) => list.flatMap(([x, ...o]) => [[x, ...o], [-x, ...o]]);
const sail = (z0, z1, n, base, high) => {
  const at = (i) => { const k = i / (n - 1); const z = z0 + (z1 - z0) * k; const h = high * (0.5 + 0.5 * sin(0.5 + k * 2.4)); return [[0, base(z) - 1, z], [0.4 * (i % 2 ? 1 : -1), base(z) + h, z - h * 0.55]]; };
  return [...Array.from({ length: n }, (_, i) => path('spine', at(i), 0.85, 0.35, { hard: true })), ...Array.from({ length: n - 1 }, (_, i) => web('web', ...at(i), ...at(i + 1), 0.45, { dip: 0.34 }))];
};
const pieces = {
  body: { K: 1.6, shapes: [
    loft('hide', 'z', [[-16, 0, 21, 3.6, 4, 4], [-12, 0, 21, 7.4, 7, 6.4], [-6, 0, 21.4, 10.4, 10, 8.4], [0, 0, 21.4, 11, 11, 8.6], [3, 0, 21.4, 9, 9.6, 7]]), ell('hide', [7, 17.6, -5], [5, 5, 5.4]), ell('hide', [-7, 17.6, -5], [5, 5, 5.4]),
    ...wart(sides([[8.6, 26.6, -7, 1.5], [6, 29.6, -4, 1.3], [10.4, 23.4, -2, 1.4], [5.4, 27.4, -11, 1.3], [9.6, 21, -9, 1.3]])),
    ...sail(-1, -13, 5, (z) => 32 + 0.9 * Math.min(0, z + 3), 9),
    ...photophores(sides([[11.3, 19.6, 1], [11, 18.6, -3], [9.6, 18.4, -7.4], [7.4, 18.6, -11]])),
    // The one that got away with it: most of a harpoon, and some of its rope.
    path('wood', [[-5.4, 27, -6], [-11.6, 37, -11.4]], 0.72, 0.72, { hard: true }), path('iron', [[-4, 25, -5], [-7.4, 30.4, -7.8]], 1.05, 0.9, { hard: true }), path('rope', [[-9, 32.8, -9], [-11.4, 30, -11], [-12, 24.6, -12], [-11, 20, -11.6]], 0.6, 0.4, { hard: true }), ell('rope', [-9, 32.8, -9], [1.3, 1, 1.3], { hard: true }),
  ] },
  head: { K: 1.7, shapes: [
    loft('hide', 'z', [[-6, 0, 24.4, 9, 8.6, 4], [-1, 0, 25, 11.4, 10.8, 4.6], [5, 0, 25.4, 12, 10.4, 3.6], [10, 0, 25.4, 11, 8, 2.8], [14, 0, 24.8, 8.4, 5.2, 2.4], [17, 0, 24, 5, 2.6, 1.8], [18.4, 0, 23.8, 1.6, 0.8, 0.8]]),
    ell('gum', [0, 22.6, 6], [10.2, 1.6, 9.4], { hard: true }),
    // Small eyes, high up, and a heavy brow over them: it has never had to look far.
    ...[-1, 1].flatMap((s) => [ell('hide', [s * 7.6, 31.4, 9], [3.2, 3, 3.2]), ell('socket', [s * 8.2, 31.2, 11], [1.9, 1.7, 1.5], { hard: true }), ell('eye', [s * 8.3, 31.1, 11.9], [1.1, 1, 1], { hard: true }), path('brow', [[s * 4.8, 32.4, 12.6], [s * 7.4, 34.2, 12], [s * 11, 33, 8.6]], 1.25, 0.9, { hard: true })]),
    ...[-1, 1].map((s) => ell('nostril', [s * 2.2, 27.4, 16.2], [0.7, 0.6, 0.7], { hard: true })),
    ...wart(sides([[5, 34.4, 3, 1.7], [9.6, 30, 3, 1.6], [3.4, 31.6, 12.6, 1.2], [11, 26.6, 6.4, 1.3], [8.4, 28, 13, 1.1]])),
    ell('stalk', [0, 35, 6.6], [2.4, 1.8, 2.6]),
    ...lip(13, 10.6, 3, 15.6).map(([x, z, k], i) => shard('tooth', [x, 23.4, z], [-x * 0.02 + 0.06 * sin(i * 5), -1, 0.1 * (1 - abs(k))], 4.6 + 5 * long(i + 2), 0.74, { n: 4, back: 1.4, tip: 0.85, turn: i })),
    ...barnacles('barn', [[[-9.8, 32, 2], [-0.8, 1, 0], 1.6], [[-10.8, 30, 4], [-1, 0.5, 0.2], 1.2], [[6.4, 35, -1], [0.4, 1, 0], 1.4]]),
    ...photophores(sides([[11.8, 24.6, 3], [11.4, 24.4, 7.4], [9.2, 24, 12]])),
  ] },
  // And this is the other half of it: wider than the top, and it sticks out in front.
  jaw: { K: 1.7, shapes: [
    loft('belly', 'z', [[-4, 0, 16.4, 8.4, 3, 4], [1, 0, 15, 12, 3, 5.4], [7, 0, 14.4, 13, 2.8, 6], [12, 0, 14.6, 11.6, 3, 5.4], [16.4, 0, 15.6, 8.4, 3, 4.4], [19.4, 0, 16.6, 5, 2.4, 2.8], [21, 0, 16.8, 1.4, 0.8, 0.9]]),
    { tag: 'gum', hard: true, d: (x, y, z) => Math.max(sqrt((x / 10.4) ** 2 + ((z - 6) / 11) ** 2) * 10 - 10, abs(y - 17.2) - 0.7) },
    ell('gullet', [0, 17.4, 0.6], [5.4, 1.6, 3.6], { hard: true }),
    path('lip', lip(15, 12.2, 2.4, 18.6).map(([x, z]) => [x, 17.4, z]), 1.5, 1.5, { hard: true }),
    ...lip(15, 11.8, 2.8, 18.4).map(([x, z, k], i) => shard('tooth', [x, 17.6, z], [x * 0.014, 1, 0.16 * (1 - abs(k))], 5 + 7.4 * long(i), 0.82, { n: 4, back: 1.6, tip: 0.85, turn: i })),
    ...lip(8, 8.6, 3, 14).map(([x, z], i) => shard('tooth', [x, 17.4, z], [-x * 0.05, 1, -0.3], 2.6 + 2 * long(i + 1), 0.6, { n: 4, back: 1, tip: 0.85, turn: i })),
    ...photophores(sides([[12.6, 15, 5], [11.8, 14.6, 10.6], [9, 14.6, 15.4], [4.6, 15, 19]])),
    // What it has for whiskers.
    ...[[-5, -1], [-2, 0.4], [1.6, 1], [5.2, -0.4]].map(([x, l], i) => path('barbel', [[x, 11.4, 15 - abs(x) * 0.5], [x * 1.1, 7.6 - l, 16.4 - abs(x) * 0.5], [x * 1.3, 5.4 - l, 15.4 - abs(x) * 0.4]], 0.7, 0.36 + 0.06 * i, { hard: true })),
  ] },
  tongue: [loft('tongue', 'z', [[1, 0, 18, 2.6, 1.3, 1.2], [6, 0, 18.4, 3.6, 1.4, 1.2], [11, 0, 18.4, 2.8, 1.1, 1], [13.6, 0, 18, 1.4, 0.7, 0.7]])],
  stalk1: [path('stalk', [[0, 34.6, 6.6], [0, 39.6, 6.4], [0, 43.4, 7.6]], 1.5, 1.05), ...[37.4, 40.4].map((y) => ell('spot', [0, y, 8], 0.5, { hard: true }))],
  stalk2: [path('stalk', [[0, 43.4, 7.6], [0, 46.8, 9.4], [0, 48.4, 13]], 1.05, 0.85), ell('spot', [0, 47.2, 11.2], 0.5, { hard: true })],
  stalk3: [path('stalk', [[0, 48.4, 13], [0, 49, 17], [0, 47.6, 20.4]], 0.85, 0.7)],
  lure: { K: 2.2, shapes: [
    ell('light', [0, 45, 20.8], [2.9, 3.2, 2.9]), ell('stalk', [0, 47.6, 20.6], [1.9, 1.5, 1.9]), ...[0, 1, 2, 3, 4].map((i) => { const a = i * 1.257; return path('frond', [[sin(a) * 1.8, 43.2, 20.8 + cos(a) * 1.8], [sin(a) * 3, 41, 20.8 + cos(a) * 3], [sin(a) * 2.2, 38.4 - (i % 2), 20.8 + cos(a) * 2.2]], 0.6, 0.34, { hard: true }); }),
    ...[0, 1, 2].map((i) => { const a = i * 2.1 + 0.4; return path('stalk', [[sin(a) * 1.6, 47, 20.6 + cos(a) * 1.6], [sin(a) * 3.4, 45, 20.8 + cos(a) * 3.4], [sin(a) * 2.9, 42.8, 20.8 + cos(a) * 2.9]], 0.55, 0.4, { hard: true }); }),
  ] },
  'arm*': [path('hide', [[10, 19, 2], [13, 17.4, 3], [14.6, 15.4, 4.4]], 3.2, 2.1)],
  'fin*': [
    ell('hide', [14.8, 15, 4.6], [2.1, 2, 2.2]),
    ...(() => { const r = [[20.6, 14.6, 8.4], [21.6, 10.6, 7], [20.4, 7.4, 4], [17.4, 6, 1]]; const c = [14.8, 15, 4.4]; return [...r.map((p) => path('spine', [c, p], 0.9, 0.35, { hard: true })), ...r.slice(1).map((p, i) => web('web', c, r[i], c, p, 0.45, { dip: 0.24 }))]; })(),
  ],
  'thigh*': { K: 1.6, shapes: [path('hide', [[6.6, 17, -5], [8, 12.6, -2.8], [8, 9.4, -2.2]], 5.4, 3.8), ...wart([[11.4, 14, -3.4, 1.3], [10.4, 11.6, 0, 1]])] },
  'shin*': { K: 1.6, shapes: [path('hide', [[8, 9.6, -2.2], [8.2, 3, -4]], 3.7, 2.8), ell('hide', [8, 9.8, 0], [2.6, 2.4, 2]), web('web', [8, 9, -5.4], [8, 9.4, -8.6], [8.2, 4, -6.2], [8.2, 4.8, -9.6], 0.45)] },
  'foot*': { K: 1.8, shapes: [
    ell('hide', [8.2, 2.3, -3.6], [3.4, 2.3, 3.6]),
    ...(() => { const r = [[3.4, 0.9, 3.4], [7.2, 1, 5.8], [11.6, 1, 5], [14.4, 0.9, 1.4]]; const c = [8.2, 1.4, -3.4]; return [...r.flatMap((p, i) => [path('toe', [c, p], 1.7, 1.05), shard('claw', p, [p[0] - c[0], -0.6, p[2] - c[2]], 2.6, 0.7, { n: 4, back: 0.8, turn: i, tip: 0.8 })]), ...r.slice(1).map((p, i) => web('web', c, [r[i][0], 0.9, r[i][2]], c, [p[0], 0.9, p[2]], 0.5, { dip: 0.2 }))]; })(),
  ] },
  tail1: { K: 1.6, shapes: [loft('hide', 'z', [[-22, 0, 21.4, 3, 3.6, 3.2], [-18, 0, 21.2, 4.4, 5, 4.4], [-13, 0, 21, 6.4, 6.6, 6]]), ...sail(-14, -21, 3, (z) => 26 + (z + 14) * 0.2, 4.6)] },
  tail2: [loft('hide', 'z', [[-28, 0, 22.4, 1.7, 2.3, 2.1], [-24, 0, 22, 2.4, 3, 2.7], [-20.4, 0, 21.4, 3.1, 3.6, 3.2]])],
  tail3: (() => { const c = [0, 22.4, -27]; const r = [[0, 33.6, -33], [0.5, 31.6, -38.6], [-0.5, 25.6, -40], [0.5, 19.4, -39.6], [-0.4, 14, -36.4], [0, 12.6, -31]]; return [loft('hide', 'z', [[-31, 0, 22.6, 0.9, 1.6, 1.4], [-26.4, 0, 22.4, 1.8, 2.3, 2.1]]), ...r.map((p) => path('spine', [c, p], 0.9, 0.35, { hard: true })), ...r.slice(1).map((p, i) => web('web', c, r[i], c, p, 0.45, { dip: 0.22 }))]; })(),
  orb: { at: [0, 0, 0], bounds: [-6, 6, -6, 8, -6, 6], shapes: [ell('orb', [0, 0, 0], [3, 3.2, 3], { hard: true }), ell('stalk', [0, 3.4, 0], [1.7, 1, 1.7], { hard: true })] },
};
const hide = over((q) => q.y < 17 + 1.5 * sin(q.z * 0.7) && q.ny < 0.1, plain(GUM, -0.04, { mottle: 0.3 }), over((q) => vnoise(q.x / 2.6, q.y / 2.6, q.z / 2.6, 12) > 0.7, plain(ABYSS, 0.16), plain(ABYSS, 0.02, { mottle: 0.2 })));
const ribbed = (q) => { const t = q.shape.at ? q.shape.at(q.x, q.y, q.z) : { t: 0.5, s: 0.5 }; const edge = t.t > 0.84; return edge ? SEA_L[1] : toneAt(GUM, 0.22 + t.t * 0.4 + (abs((t.s * 5) % 1 - 0.5) < 0.16 ? -0.14 : 0) + q.ny * 0.1); };
const paint = {
  hide, belly: over((q) => vnoise(q.x / 3, q.y / 3, q.z / 3, 8) > 0.62, plain(ABYSS, 0.12), slimed(KELP, plain(GUM, -0.02, { mottle: 0.3 }), { much: 0.1 })), lip: plain(GUM, 0.12), gum: plain(GUM, 0.02, { mottle: 0.3 }), gullet: glowing(SEA_L, -0.25), tongue: plain(GUM, 0.28),
  brow: plain(ABYSS, 0.2), socket: only(0x08060a), eye: (q) => SEA_L[q.ny > 0.5 ? 2 : 4], nostril: only(0x08060a), tooth: pointed(PALE, 0.02), claw: pointed(BONE, 0), spine: pointed(BONE, -0.1), web: ribbed, toe: plain(ABYSS, 0.06), stalk: plain(ABYSS, 0.14), barbel: pointed(GUM, 0.1),
  light: glowing(SEA_L, 0.3), orb: glowing(SEA_L, -0.06), frond: (q) => SEA_L[1 + Math.floor(q.shape.along(q.x, q.y, q.z) * 2.9)], spot: () => SEA_L[2], barn: barnacled(BONE), wood: worn(BONE, -0.3), iron: worn(RUST, 0.04), rope: plain(BONE, -0.1),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
const V = new Vector3();
const lureAt = (m) => m.model.parts.lure.localToWorld(V.set(0, -0.14, 0)).clone();
const orb = thing(() => SPEC, 'orb');
const WIDE = { head: [-0.5, 0, 0], jaw: [0.66, 0, 0] };
const DANGLE = { stalk1: [0.5, 0, 0], stalk2: [0.3, 0, 0], stalk3: [0.2, 0, 0] };
/** The light goes from side to side in front of it, and it with its light. */
const sway = (k) => ({ stalk1: [0.56, 0, -0.5 * k], stalk2: [0.3, 0, -0.5 * k], stalk3: [0.1, 0.4 * k, 0], head: [0.1, -0.24 * k, 0.1 * k], turn: 0.1 * k });
const moves = {
  // It opens. It goes on opening. What is in front of it is in it.
  gulp: {
    wind: 1.05,
    rows: [
      [-1.05, null], [-0.6, { up: -0.14, fwd: -0.3, pitch: 0.04, head: [-0.3, 0, 0], jaw: [0.4, 0, 0], 'arm*': [0, 0, 0.5], tail1: [0.2, 0, 0], stalk1: [-0.4, 0, 0] }, 'io'],
      [-0.2, { up: -0.1, fwd: -0.46, pitch: -0.1, head: [-0.64, 0, 0], jaw: [0.84, 0, 0], tongue: [-0.2, 0, 0], 'arm*': [0, 0, 0.9], tail1: [0.4, 0, 0], stalk1: [-0.7, 0, 0], glow: 0.6, shake: 0.02 }, 'out'],
      [-0.03, { up: 0.1, fwd: 0.7, pitch: 0.14, head: [-0.54, 0, 0], jaw: [0.8, 0, 0], 'arm*': [0, 0, 1], tail1: [-0.3, 0, 0], stalk1: [-0.8, 0, 0], foot0: [0, 0, 0.5, 0], glow: 0.6 }, 'in'],
      [0.06, { up: -0.1, fwd: 0.84, pitch: 0.26, head: [0.06, 0, 0], jaw: [-0.02, 0, 0], sq: 0.3, 'arm*': [0, 0, -0.3], tail1: [-0.4, 0, 0], stalk1: [0.4, 0, 0], foot0: [0, 0, 0.56, 0], shake: 0.03 }, 'snap'],
      [0.24, { up: 0, fwd: 0.6, pitch: -0.1, head: [-0.14, 0, 0], jaw: [0.06, 0, 0], sq: -0.1, foot0: [0, 0, 0.5, 0] }, 'io'], [0.4, { up: -0.04, fwd: 0.5, pitch: 0, head: [-0.1, 0, 0], jaw: [-0.02, 0, 0], sq: 0.16, foot0: [0, 0, 0.5, 0] }, 'io'], [0.9, null, 'io'],
    ],
  },
  // Look. Look how pretty. Look there, and there.
  luresway: {
    wind: 1.2,
    rows: [
      [-1.2, null], [-0.9, { ...sway(1), up: -0.1, jaw: [0.1, 0, 0], glow: 0.3 }, 'io'], [-0.6, { ...sway(-1), up: -0.12, jaw: [0.14, 0, 0], glow: 0.5 }, 'io'], [-0.34, { ...sway(0.9), up: -0.14, jaw: [0.18, 0, 0], glow: 0.8 }, 'io'],
      [-0.14, { up: 0, fwd: -0.2, head: [-0.2, 0, 0], jaw: [0.1, 0, 0], stalk1: [-0.6, 0, 0], stalk2: [-0.3, 0, 0], glow: 1 }, 'out'],
      [0, { up: -0.2, fwd: 0.3, pitch: 0.12, head: [0.06, 0, 0], jaw: [0.5, 0, 0], stalk1: [0.86, 0, 0], stalk2: [0.5, 0, 0], 'arm*': [0, 0, 0.6], glow: 1.6, foot0: [0, 0, 0.3, 0] }, 'in'],
      [0.5, { up: -0.2, fwd: 0.26, pitch: 0.1, head: [0.06, 0, 0], jaw: [0.44, 0, 0], stalk1: [0.8, 0, 0], stalk2: [0.44, 0, 0], 'arm*': [0, 0, 0.5], glow: 0.9, foot0: [0, 0, 0.3, 0] }], [1.05, null, 'io'],
    ],
  },
  // Down on its chin, and along the floor like a boat down a slip.
  bellyslide: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.6, { up: 0.1, fwd: -0.4, pitch: -0.3, head: [0.2, 0, 0], jaw: [0.2, 0, 0], 'arm*': [0, 0, 1.1], 'fin*': [0, 0, 0.5], tail1: [0.5, 0, 0], tail2: [0.2, 0, 0] }, 'io'],
      [-0.24, { up: 0.16, fwd: -0.5, pitch: -0.4, head: [0.24, 0, 0], jaw: [0.34, 0, 0], 'arm*': [0, 0, 1.3], 'fin*': [0, 0, 0.5], tail1: [0.6, 0, 0], tail2: [0.3, 0, 0], shake: 0.02 }, 'out'],
      [-0.02, { up: -0.34, fwd: 0.5, pitch: 0.1, free: 1, head: [-0.2, 0, 0], jaw: [0.1, 0, 0], 'arm*': [0.4, -0.6, 0], tail1: [-0.2, 0, 0], stalk1: [-0.7, 0, 0], 'feet*': [0.1, 0.3, -0.8, 0.9], gone: 0.12 }, 'in'],
      [0.4, { up: -0.36, pitch: 0.04, free: 1, head: [-0.24, 0, 0], jaw: [0.24, 0, 0], 'arm*': [0.5, -0.9, 0.2], tail1: [0, 0.4, 0], tail2: [0, 0.3, 0], stalk1: [-0.9, 0, 0], 'feet*': [0.1, 0.5, -0.9, 0.9], gone: 0.9 }, 'out'],
      [0.64, { up: -0.34, pitch: 0.06, free: 1, head: [-0.1, 0, 0], jaw: [0.1, 0, 0], 'arm*': [0.1, -0.3, 0.3], tail1: [0, -0.3, 0], stalk1: [0.3, 0, 0], 'feet*': [0.1, 0.36, -0.5, 0.5], gone: 1 }, 'out'],
      [0.9, { up: -0.2, pitch: -0.1, 'arm*': [0, 0, 0.5], gone: 1 }, 'io'], [1.25, null, 'io'],
    ],
  },
  // Up, arms and all. What goes up that size comes down.
  finstomp: {
    wind: 1,
    rows: [
      [-1, null], [-0.5, { up: -0.3, sq: 0.5, head: [0.14, 0, 0], jaw: [0.1, 0, 0], 'arm*': [0, 0, -0.5], tail1: [0.3, 0, 0], 'feet*': [0.16, 0, 0, 0] }, 'io'],
      [-0.24, { up: 0.94, pitch: -0.14, free: 1, head: [-0.24, 0, 0], jaw: [0.5, 0, 0], 'arm*': [0, 0, 1.2], 'fin*': [0, 0, 0.6], tail1: [-0.6, 0, 0], tail2: [-0.3, 0, 0], 'feet*': [0.24, 0.7, 0.3, -0.5], stalk1: [-0.5, 0, 0] }, 'out'],
      [-0.12, { up: 1, pitch: 0, free: 1, head: [-0.2, 0, 0], jaw: [0.5, 0, 0], 'arm*': [0, 0, 1.4], 'fin*': [0, 0, 0.6], tail1: [-0.3, 0, 0], 'feet*': [0.3, 0.8, 0.3, 0.3] }],
      [0, { up: -0.34, sq: 0.9, pitch: 0.1, head: [0.1, 0, 0], jaw: [-0.02, 0, 0], 'arm*': [0, 0, -0.2], tail1: [0.5, 0, 0], tail2: [0.3, 0, 0], 'feet*': [0.3, 0, 0.1, 0], stalk1: [0.5, 0, 0], shake: 0.04 }, 'drop'],
      [0.2, { up: -0.2, sq: 0.2, head: [-0.1, 0, 0], jaw: [0.2, 0, 0], 'arm*': [0, 0, 0.3], 'feet*': [0.26, 0, 0.1, 0] }, 'out'], [0.34, { up: -0.26, sq: 0.36, 'feet*': [0.26, 0, 0.1, 0] }, 'io'], [0.84, null, 'io'],
    ],
  },
  // It puts its light up, and all the lights it ever put out come down to it.
  drownedlights: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.86, { up: -0.26, pitch: 0.16, head: [0.3, 0, 0], ...DANGLE, 'arm*': [0, 0, -0.5], glow: -0.5 }, 'io'],
      [-0.5, { up: 0.04, pitch: -0.24, head: [-0.34, 0, 0], jaw: [0.2, 0, 0], stalk1: [-0.2, 0, 0], stalk2: [-0.5, 0, 0], stalk3: [-0.5, 0, 0], 'arm*': [0, 0, 0.6], glow: 0.6, tail1: [0.3, 0, 0] }, 'io'],
      [0, { up: 0.1, pitch: -0.36, head: [-0.44, 0, 0], jaw: [0.46, 0, 0], stalk1: [-0.1, 0, 0], stalk2: [-0.6, 0, 0], stalk3: [-0.6, 0, 0], 'arm*': [0, 0, 1], glow: 1.6, shake: 0.02, tail1: [0.5, 0, 0] }, 'io'],
      [0.46, { up: 0.08, pitch: -0.3, head: [-0.4, 0, 0], jaw: [0.6, 0, 0], stalk1: [-0.1, 0, 0], stalk2: [-0.5, 0, 0], stalk3: [-0.5, 0, 0], 'arm*': [0, 0, 0.9], glow: 0.9, tail1: [0.5, 0, 0] }], [1.1, null, 'io'],
    ],
    stage(put, s, { m }) {
      if (s < -1 || s > 0.16) return;
      const o = m.windAt || m;
      const size = (m.baseScale || 2.1);
      KIT.spots('drownedlights', o.x, o.z, o.yaw).forEach((q, n) => {
        const k = ramp(-1, -0.7, s) * (1 - ramp(0.02, 0.14, s - n * 0.02));
        const fall = Math.max(0, Math.min(1, (s + 0.34 - n * 0.02) / 0.34)) ** 2;
        put(`orb${n}`, orb, q.x + 0.2 * sin(s * 3 + n) * (1 - fall), m.y + 0.5 + (6.4 + 0.5 * sin(n * 2 + s * 4)) * (1 - fall), q.z + 0.2 * cos(s * 2.6 + n * 2) * (1 - fall), { ry: n, s: size * 1.2 * k });
      });
    },
  },
};
const habits = [
  // It looks at its own light. It is not immune either.
  ['gazes', [[0.3, null], [0.9, { ...DANGLE, stalk1: [0.66, 0, 0], head: [-0.1, 0, 0], jaw: [0.16, 0, 0], glow: 0.3 }, 'io'], [1.6, { ...sway(0.7), head: [-0.1, -0.2, 0.1], jaw: [0.26, 0, 0], glow: 0.4 }, 'io'], [2.2, { ...sway(-0.7), head: [-0.1, 0.2, -0.1], jaw: [0.34, 0, 0], tongue: [-0.1, 0, 0], glow: 0.4 }, 'io'], [2.5, { ...DANGLE, head: [-0.3, 0, 0], jaw: [0.5, 0, 0], glow: 0.4 }, 'out'], [2.62, { ...DANGLE, stalk1: [-0.4, 0, 0], jaw: [-0.02, 0, 0], head: [0.06, 0, 0] }, 'snap'], [3.3, null, 'io']]],
  ['yawns', [[0.3, null], [1.2, { ...WIDE, 'arm*': [0, 0, 0.9], 'fin*': [0, 0, 0.3], tail1: [0.3, 0, 0], tongue: [-0.3, 0, 0], up: 0.05 }, 'io'], [1.8, { ...WIDE, jaw: [0.8, 0, 0], 'arm*': [0, 0, 1], 'fin*': [0, 0, 0.3], tail1: [0.3, 0, 0], tongue: [-0.34, 0, 0], shake: 0.01, up: 0.05 }], [2.3, { jaw: [-0.02, 0, 0], sq: 0.1 }, 'in'], [3, null, 'io']]],
  // The harpoon itches.
  ['scratches', [[0.3, null], [0.9, { roll: 0.16, head: [0, -0.5, -0.1], armR: [0, 0, -1.1], finR: [0, 0, -0.6] }, 'io'], ...[1.1, 1.26, 1.42, 1.58, 1.74].map((t, i) => [t, { roll: 0.16, head: [0, -0.5, -0.1], armR: [0.3 * (i % 2 ? 1 : -1), 0, -1.2], finR: [0, 0, -0.7] }, 'io']), [2.6, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 2, joints, pieces, paint, bounds: [-26, 26, -1, 54, -44, 28],
  legs: [{ hip: 'thigh*', knee: 'shin*', foot: 'foot*', bend: 1, sole: 2.5, toe: 9, heel: 3, wide: 0.5 }],
  feet: { lift: 0.3 },
  chains: [
    { joints: ['tail1', 'tail2', 'tail3'], sway: 0.16, lift: 0.06, lag: 0.7, weight: 0.5 }, { joints: ['stalk1', 'stalk2', 'stalk3', 'lure'], sway: 0.08, lift: 0.12, rate: 1.3, lag: 0.6, stiff: 34, damp: 3.4, trail: 0.12, weight: 0.3, jolt: 0.8 },
    { joints: ['armL', 'finL'], axis: 'z', sway: 0.1, lag: 0.5 }, { joints: ['armR', 'finR'], axis: 'z', sway: -0.1, lag: 0.5 },
  ],
  neck: [['head', 0.5]],
  gait: { roll: 2, sway: 1.6, bob: 1.2, lean: 0.2 },
  stand: { jaw: [0.06, 0, 0] }, hunt: { up: -0.06, head: [-0.1, 0, 0], jaw: [0.3, 0, 0], 'arm*': [0, 0, 0.3], stalk1: [0.14, 0, 0] },
  moves, habits,
  tick(m) { clears(m, 0.05, [['jaw', [-5, -15, 16.4], -17], ['jaw', [5, -15, 16.4], -17], ['tail3', [0, -10, -7], 24], ['finL', [2, -9, -3], 0], ['finR', [-2, -9, -3], 0], ['lure', [0, -9, 0], 0]]); },
  light: { dead: 0.9 },
  dies: {
    gone: 3, falls: 0.8,
    rows: [
      [0, null], [0.3, { up: 0.04, pitch: -0.3, head: [-0.5, 0, 0], jaw: [0.8, 0, 0], 'arm*': [0, 0, 1.2], stalk1: [-0.5, 0, 0], tail1: [0.3, 0, 0], glow: 0.6, shake: 0.04 }, 'out'],
      // Over it goes, belly up, as fish do; and the light is the last of it to go.
      [0.74, { up: -0.2, roll: 1.3, free: 1, head: [-0.3, 0, 0], jaw: [0.5, 0, 0], 'arm*': [0, 0, 0.9], stalk1: [0, 0, 0.7], 'feet*': [0.3, 0.3, 0.3, 0.5], glow: 0.3 }, 'in'],
      [1, { up: -0.1, roll: 2.66, free: 1, head: [-0.1, 0, 0], jaw: [0.1, 0, 0], 'arm*': [0, 0, -0.9], stalk1: [0.5, 0, 1.5], stalk2: [0.2, 0, 0.5], tail1: [-0.3, 0.2, 0], tail2: [-0.2, 0, 0], 'feet*': [0.3, 0.3, 0.3, 0.5], glow: 0.2 }, 'out'],
      [1.3, { up: -0.1, roll: 2.46, free: 1, head: [-0.1, 0, 0], jaw: [0.2, 0, 0], 'arm*': [0, 0, -0.9], stalk1: [0.5, 0, 1.5], stalk2: [0.2, 0, 0.5], tail1: [-0.3, 0.2, 0], tail2: [-0.2, 0, 0], 'feet*': [0.3, 0.3, 0.3, 0.5], glow: 0 }, 'io'],
      [1.7, { up: -0.1, roll: 2.54, free: 1, head: [-0.1, 0, 0], jaw: [0.14, 0, 0], 'arm*': [0, 0, -0.9], stalk1: [0.5, 0, 1.5], stalk2: [0.2, 0, 0.5], tail1: [-0.3, 0.2, 0], tail2: [-0.2, 0, 0], 'feet*': [0.3, 0.3, 0.3, 0.5], glow: -0.7 }, 'in'],
      [1.9, { up: -0.1, roll: 2.54, free: 1, head: [-0.1, 0, 0], jaw: [0.14, 0, 0], 'arm*': [0, 0, -0.9], stalk1: [0.5, 0, 1.5], stalk2: [0.2, 0, 0.5], tail1: [-0.3, 0.2, 0], tail2: [-0.2, 0, 0], 'feet*': [0.3, 0.3, 0.3, 0.5], glow: 0.1 }, 'snap'],
      [2.3, { up: -0.1, roll: 2.54, free: 1, head: [-0.1, 0, 0], jaw: [0.1, 0, 0], 'arm*': [0, 0, -0.9], stalk1: [0.5, 0, 1.5], stalk2: [0.2, 0, 0.5], tail1: [-0.3, 0.2, 0], tail2: [-0.2, 0, 0], 'feet*': [0.3, 0.3, 0.3, 0.5], glow: -0.9 }, 'in'],
    ],
    balls: [['body', 0, 0, -3, 11], ['head', 0, 4, 8, 9], ['stalk1', 0, 0, 0, 2], ['stalk3', 0, 0, 0, 2], ['jaw', 0, -4, 8, 6], ['jaw', 10, -3, 6, 2.4], ['jaw', -10, -3, 6, 2.4], ['footL', 0, 0, 0, 2.2], ['footR', 0, 0, 0, 2.2], ['lure', 0, -2.6, 0, 3], ['finL', 5, -5, 1, 1], ['finR', -5, -5, 1, 1], ['tail3', 0, -9, -5, 1]],
    then(m, u, { fl }) { if (u > 0.84 && !fl.down) { fl.down = true; boom(m.game, SEA, m.x, m.y, m.z, 4, { k: 0.8 }); thud(m.game, 34, 100, 0.3); } if (u > 2.1 && !fl.out) { fl.out = true; tone(m.game, 1200, 0.5, 'sine', 0.07, -900); } },
  },
  strikers: [['jaw', 'claw']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
export default puppetBoss('lanternjaw', SPEC, {
  look: L, rageText: 'The light goes out!', height: 2.7, flare: [0.1, 0.5, 0.5],
  tones: { gulp: [80, 0.9, 'sawtooth'], luresway: [660, 1, 'sine'], bellyslide: [110, 0.9, 'sawtooth'], finstomp: [130, 0.6, 'triangle'], drownedlights: [440, 1.2, 'sine'] },
  live(m, i) {
    const l = lureAt(m);
    rise(m, L, l, { rate: 5, r: 0.4, up: 0.5, size: 0.07 });
    drip(m, SEA, i.head(), { rate: 4, r: 0.8, size: 0.1 });
    if (i.wind === 'gulp' && i.at > -0.6) gather(m, SEA, i.point(1, 0.9), { rate: 46, r: 4.6, size: 0.12 });
    if (i.wind === 'luresway' || i.wind === 'drownedlights') gather(m, L, l, { rate: 24, r: 2.2 });
    if (i.hit === 'bellyslide') rise(m, SEA, i.point(0.2, 0.1), { rate: 80, r: 1.4, up: 3, size: 0.16, g: 8, key: 'spray' });
  },
  strikes: {
    gulp(m, { g, marks: [q], sfx, shake }) {
      boom(g, SEA, q.x, q.y, q.z, q.r, { k: 0.7, crack: false });
      later(g, 0.05, () => { boom(g, BONEY, q.x, q.y, q.z, q.r * 0.7, { k: 0.6 }); thud(g, 60, 420, 0.3); });
      g.vfx.ring(q.x, q.y + 0.3, q.z, { color: L.hi, r0: q.r, r1: 0.6, life: 0.3, thick: 0.2 });
      later(g, 0.4, () => sfx(90, 0.4, 'sine', 0.16, -40));
      shake(0.8);
    },
    luresway(m, { g, s, x, y, z, lines, sfx, shake }) {
      const h = lureAt(m);
      lines.forEach((a, n) => later(g, 0.035 * abs(n - 2), () => {
        beam(g, L, h, { x: x + sin(a) * s.l, y: y + 0.3, z: z + cos(a) * s.l }, 0.9, 0.34);
        lane(g, L, x, y, z, a, 1.6, s.l, s.w, { secs: 0.18, k: 0.45, tear: false, streak: false });
      }));
      chime(g, 740, 0.1, 4);
      sfx(660, 0.6, 'sine', 0.12, 300);
      shake(0.35);
    },
    bellyslide(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, SEA, x, y, z, yaw, 0, s.l, s.w, { secs: 0.42, k: 0.6, tear: false });
      lane(g, BONEY, x, y, z, yaw, 1, s.l, s.w * 0.6, { secs: 0.46, k: 0.3, streak: false });
      later(g, 0.5, () => { const d = s.l - 3; boom(g, SEA, x + sin(yaw) * d, y, z + cos(yaw) * d, s.w * 0.6, { k: 0.8, crack: false }); });
      sfx(140, 0.6, 'sawtooth', 0.14, -60);
      thud(g, 46, 130, 0.2);
      shake(0.6);
    },
    finstomp(m, { g, s, x, y, z, sfx, shake }) {
      boom(g, BONEY, x, y, z, s.r, { k: 1 });
      ringOf(g, SEA, x, y, z, s.r * 0.45, s.r, { secs: 0.14, n: 10, k: 0.35 });
      thud(g, 32, 120, 0.34);
      sfx(260, 0.3, 'triangle', 0.1, -160);
      shake(0.9);
    },
    drownedlights(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('drownedlights', x, z, yaw).forEach((q, n) => later(g, 0.02 * n, () => {
        boom(g, L, q.x, y, q.z, s.r, { k: 0.7, light: 2 });
        scatter(g, q.x, y + 0.5, q.z, SEA.chips, 10, 5, 0.13, 0.8, 9, 4);
        sfx(1180 - n * 90, 0.4, 'sine', 0.05, -500);
      }));
      thud(g, 70, 260, 0.14);
      shake(0.5);
    },
  },
});
