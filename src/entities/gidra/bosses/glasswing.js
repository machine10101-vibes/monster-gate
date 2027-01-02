import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, loft, path } from '../../giantForm.js';
import { monsterEvents } from '../../monsterDice.js';
import { beam, boom, chime, edge, gather, hoop as ringOf, lane, later, rise, scatter, thud } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AMBER_L, AQUA_L, GLASS, NIGHT, VIOLET_L, crystal, fur, glowing, lights, over, plain, vnoise } from '../paint.js';
import { TAU, puppetBoss } from '../puppet.js';
import { PAIR, SEVEN, last } from '../vault.js';

/**
 * Ysolune Glasswing: the vault's one window, until a moth came to the light behind it and would not be put off. It wears the window now. It goes about upright, all
 * four panes of it spread, and wherever it has been the floor is covered in colours.
 */
const KIT = GRAND_KITS.glasswing.kit;
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
const [L, DUST, GLASSY, WARM] = [GIDRA_LOOKS.prism, GIDRA_LOOKS.dust, GIDRA_LOOKS.glass, GIDRA_LOOKS.burn];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const joints = {
  body: [null, [0, 30, 0]],
  head: ['body', [0, 36.4, 1.6]],
  'plume*': ['head', [1.5, 41.4, 3]],
  tongue: ['head', [0, 37, 5.6]],
  tail1: ['body', [0, 25, -0.6]],
  tail2: ['tail1', [0, 18.6, -1.4]],
  'fore*': ['body', [2.6, 32.4, -1.8]], 'edge*': ['fore*', [20, 42, -1.8]],
  'after*': ['body', [2.4, 28.4, -2.8]], 'train*': ['after*', [24, 10.4, -2.8]],
  'hand*': ['body', [2.2, 32, 2.8]], 'reach*': ['hand*', [5.4, 28.6, 6.6]],
  'leg*': ['body', [2, 29, 2.6]], 'toe*': ['leg*', [5, 24, 5.6]],
};
/** The signed distance to an outline, each corner [x, y]. */
const outline = (pts) => (x, y) => {
  let d = 1e9;
  let odd = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i];
    const [ex, ey] = [pts[j][0] - ax, pts[j][1] - ay];
    const [wx, wy] = [x - ax, y - ay];
    const k = max(0, min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    d = min(d, (wx - ex * k) ** 2 + (wy - ey * k) ** 2);
    if (ay > y !== pts[j][1] > y && x < (ex * (y - ay)) / ey + ax) odd = !odd;
  }
  return odd ? -Math.sqrt(d) : Math.sqrt(d);
};
/**
 * A wing: glass in lead. Ribs run out from its root `at`, `ribs` radians apart; bars cross them every `bars` units, each bay's its own; and it has an eye in it.
 * `glass(x, y)` is which pane of it a place is in: { lead, band, bay, rim, eye }.
 */
function wing(pts, z, { at, ribs, bars, eye: [ex, ey, er], off = 0 }) {
  const out = outline(pts);
  const o = {};
  const glass = (x, y) => {
    const [dx, dy] = [x - at[0], y - at[1]];
    const r = hypot(dx, dy);
    const a = atan2(dy, dx) / ribs + off + 0.16 * sin(r * 0.16);
    const bay = floor(a);
    const across = (0.5 - abs(a - bay - 0.5)) * ribs * r;
    const b = r / bars + 0.36 * ((bay * 7 + 21) % 3);
    o.band = floor(b);
    o.bay = bay;
    const along = (0.5 - abs(b - o.band - 0.5)) * bars;
    o.rim = -out(x, y);
    o.eye = hypot(x - ex, y - ey) / er;
    o.lead = o.rim < 1 || (o.eye < 1.12 ? abs(o.eye - 1) * er < 0.55 : min(across, along) < 0.46);
    return o;
  };
  return { tag: 'glass', hard: true, glass, d: (x, y, zz) => max(out(x, y), abs(zz - z) - (out(x, y) < 0.5 && glass(x, y).lead ? 0.78 : 0.3)) };
}
const FORE = [[1.8, 30.6], [3, 35.4], [10, 43.6], [20, 50.6], [30, 55], [37.6, 56.6], [39.6, 54], [36.6, 47.4], [34.4, 41], [30, 35.6], [23, 31.8], [14, 29.4], [6, 28.6]];
const HIND = [[1.8, 30.4], [9, 29.6], [18, 30.4], [26, 29], [31, 23.6], [30.6, 16], [26.8, 9.6], [22.4, 8.4], [17, 11.4], [11, 16.6], [6, 22], [3, 26.4]];
const foreWing = wing(FORE, -1.8, { at: [1, 29.6], ribs: 0.21, bars: 7.6, eye: [25.4, 43.6, 4.6] });
const hindWing = wing(HIND, -2.8, { at: [1.4, 31], ribs: 0.26, bars: 7.4, eye: [21.6, 19.6, 4], off: 0.3 });
const half = (s, sign, k) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), sign * ((x - 20) * 0.84 + (y - 42) * 0.2 - k)) });
const tuft = (x, y, z, d, l, r = 1) => ({ ...path('ruff', [[x, y, z], [x + d[0] * l * 0.5, y + d[1] * l * 0.5, z + d[2] * l * 0.5], [x + d[0] * l, y + d[1] * l - 0.8, z + d[2] * l]], r, 0.4, { hard: true }) });
const pieces = {
  body: [
    ell('fur', [0, 30.4, -0.2], [4, 5, 3.9]), ell('fur', [0, 33.8, 0.4], [3.6, 3, 3.4]),
    // The ruff: two rows of it.
    ...Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * TAU; return tuft(sin(a) * 2.6, 35, 0.8 + cos(a) * 2.4, [sin(a), -0.5 - 0.1 * (i % 2), cos(a)], 4.4 + (i % 3) * 0.7, 1.35); }),
    ...Array.from({ length: 10 }, (_, i) => { const a = ((i + 0.5) / 10) * TAU; return tuft(sin(a) * 3.2, 32.6, cos(a) * 3, [sin(a) * 0.7, -0.9, cos(a) * 0.7], 4.4, 1.2); }),
    shard('gem', [0, 31, 3.6], [0, 0, 1], 1.8, 1.5, { n: 6, back: 1, tip: 0.6 }),
  ],
  head: [
    ell('fur', [0, 39, 2], [2.7, 2.6, 2.5]), ell('face', [0, 38.2, 4], [1.6, 1.8, 1.3]),
    ...[-1, 1].flatMap((s) => [ell('eye', [s * 2.3, 39.4, 3.6], [1.6, 2, 1.7], { hard: true }), tuft(s * 1, 41, 1.6, [s * 0.5, 0.9, -0.2], 2.4, 0.8)]), ...[-0.9, 0, 0.9].map((x) => tuft(x, 40.9, 3, [x * 0.3, 0.7, 0.5], 1.9, 0.7)),
  ],
  tongue: [path('leadwork', [[0, 37, 5], [0, 35, 6.6], [0, 33, 6], [0, 33.4, 4.9], [0, 34.4, 5.4]], 0.42, 0.34, { hard: true })],
  // Feathers, each of them a comb.
  'plume*': [path('leadwork', [[1.4, 41, 3], [4, 46, 4.4], [8.6, 50.4, 4.8], [13.4, 52, 3.6]], 0.5, 0.34, { hard: true }), ...Array.from({ length: 11 }, (_, i) => { const t = i / 10, x = 2.6 + t * 10, y = 43.4 + 8.4 * (1 - (1 - t) ** 1.9), l = 4.2 * sin(0.5 + t * 2.3); return [-1, 1].map((s) => path('comb', [[x, y, 4.3], [x + s * l * -0.62 + 0.6, y + s * l * 0.7 + 0.3, 4 - 0.2 * l]], 0.42, 0.3, { hard: true })); }).flat()],
  tail1: [loft('tail', 'y', [[17.4, 0, -1.4, 3, 2.8, 2.8], [20, 0, -1.2, 3.8, 3.4, 3.4], [23, 0, -0.8, 3.7, 3.3, 3.3], [26.4, 0, -0.4, 2.8, 2.8, 2.8]]), ...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * TAU; return tuft(sin(a) * 2.6, 25.6, -0.5 + cos(a) * 2.4, [sin(a) * 0.5, -1, cos(a) * 0.5], 3, 1); })],
  tail2: [loft('tail', 'y', [[8.4, 0, -0.6, 0.6, 0.6, 0.6], [11, 0, -1.2, 1.9, 1.8, 1.8], [15, 0, -1.6, 2.9, 2.6, 2.6], [19, 0, -1.4, 3.1, 2.8, 2.8]]), ...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * TAU; return tuft(sin(a) * 1, 10.4, -0.9 + cos(a), [sin(a) * 0.5, -1, cos(a) * 0.5], 3.6, 0.8); })],
  'fore*': { K: 1.5, shapes: [half(foreWing, 1, 0)] }, 'edge*': { K: 1.5, shapes: [half(foreWing, -1, -0.8)] }, 'after*': { K: 1.5, shapes: [hindWing] },
  'train*': { K: 1.5, shapes: [path('ribbon', [[24, 10.6, -2.8], [26, 5, -2.8], [25, -0.4, -2.8], [28, -4.8, -2.8]], 1.2, 0.8, { hard: true, flat: 1.5 }), ell('bead', [28.4, -5.4, -2.8], [2.2, 2.6, 0.8], { hard: true })] },
  'hand*': [path('leadwork', [[2.2, 32, 2.8], [4.6, 31.4, 5.4], [5.4, 28.6, 6.6]], 0.8, 0.56, { hard: true }), tuft(2.6, 31.8, 3.4, [0.5, -0.6, 0.4], 2.4, 0.9)], 'reach*': [path('leadwork', [[5.4, 28.6, 6.6], [4.2, 25.6, 8.4], [3.4, 24, 9.6]], 0.56, 0.3, { hard: true })],
  'leg*': [path('leadwork', [[2, 29, 2.6], [5, 27, 5], [5, 24, 5.6]], 0.76, 0.5, { hard: true })], 'toe*': [path('leadwork', [[5, 24, 5.6], [4.4, 19.6, 5.2], [5, 17, 6.4]], 0.5, 0.28, { hard: true })],
};
const FUZZ = [0x2c2338, 0x4a3c58, 0x74647e, 0xa292a4, 0xc8bac4, 0xe8dee4];
/** The glass, [dark, light] of each: what light would make of it if there were any behind it; and there is. */
const PANES = [[0x4a2c9c, 0x6a48c4], [0x2848a4, 0x3c66c8], [0xa03078, 0xc8509a], [0xb8681c, 0xdc9434], [0x1c8690, 0x38b0b4], [0x6a54b4, 0x8c78d4]].map((p) => lights(...p));
const glass = (q) => {
  const o = q.shape.glass(q.x, q.y);
  if (o.lead) return q.ny > 0.4 ? 0x2c2838 : 0x16121f;
  // The eye of it.
  if (o.eye < 1) return o.eye < 0.34 ? 0x1a0f2c : o.eye < 0.58 ? AMBER_L[3] : o.eye < 0.8 ? AMBER_L[1] : PANES[2][1];
  const two = PANES[o.rim < 3 ? 4 : [0, 1, 5, 2, 3, 1, 2, 4][(o.band * 2 + o.bay + 24) % 8]];
  return two[(o.bay * 5 + o.band * 3) % 4 === 0 || vnoise(q.x / 3, q.y / 3, 0, 9) > 0.66 ? 1 : 0];
};
const paint = {
  fur: fur(FUZZ, 0.02, 1.1), ruff: over((q) => q.shape.along(q.x, q.y, q.z) > 0.72, plain([0x8a3a74, 0xb45890, 0xd884ae, 0xf0b4cc]), fur(FUZZ, 0.16, 1.2)), face: plain(NIGHT, 0.1), eye: (q) => ((floor(q.x * 1.4) + floor(q.y * 1.4) + floor(q.z * 1.4)) % 3 ? AQUA_L[2] : AQUA_L[3]),
  tail: over((q) => abs(sin(q.y * 0.9)) < 0.34, glowing(AMBER_L, -0.1), fur(FUZZ, -0.12, 1)), gem: glowing(VIOLET_L, 0.2), leadwork: plain(NIGHT, 0.06), comb: plain([0x8a6a3a, 0xb8904c, 0xdcb66a, 0xf4dc9c], 0.06), glass,
  ribbon: (q) => (abs(sin(q.y * 0.7)) < 0.3 ? 0x1a1626 : PANES[q.y < 1 ? 2 : 4][1]), bead: crystal(GLASS, { more: 0.2, heart: VIOLET_L, from: 0.4 }),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
/** All four wings swept `k` forward (back, below zero), and turned `lift` up at the ends. */
const sweep = (k, lift = 0, hind = k) => ({ 'fore*': [0, -k, lift], 'edge*': [0, -k * 0.34, 0], 'after*': [0, -hind, -lift * 0.6] });
/** How hard it beats them: 1 is as it hangs in the air, 0 is not at all. */
const beat = (k, rate = 1) => ({ beat: k - 1, rate: rate - 1 });
const CURL = { tail1: [0.3, 0, 0], tail2: [0.4, 0, 0] };
const moves = {
  // Both panes drawn right back; and clapped to, with all the air in the hall between them.
  wingbuffet: {
    wind: 1,
    rows: [
      [-1, null], [-0.5, { ...sweep(-0.7, 0.1), ...beat(0), up: 0.1, fwd: -0.3, pitch: -0.3, tail1: [-0.3, 0, 0], head: [0.2, 0, 0] }, 'io'], [-0.18, { ...sweep(-1.05, 0.16), ...beat(0), up: 0.16, fwd: -0.5, pitch: -0.44, tail1: [-0.5, 0, 0], head: [0.3, 0, 0], shake: 0.01 }, 'out'],
      [0.02, { ...sweep(1.15, 0), ...beat(0), fwd: 0.4, pitch: 0.34, ...CURL, head: [-0.3, 0, 0], glow: 0.4 }, 'in'], [0.14, { ...sweep(1.3, 0), ...beat(0), fwd: 0.2, pitch: 0.3, ...CURL, glow: 0.3 }, 'out'],
      [0.36, { ...sweep(-0.4, 0.1), ...beat(0.3), fwd: -0.3, pitch: -0.1 }, 'io'], [0.9, null, 'io'],
    ],
  },
  // Up, and a shiver all through it: and what it sheds comes down.
  scaledust: {
    wind: 1.35,
    rows: [
      [-1.35, null], [-0.8, { ...sweep(0.5), up: 0.4, ...beat(0.7, 1.6), ...CURL }, 'io'], ...[0, 1, 2, 3, 4, 5, 6].map((i) => [-0.7 + i * 0.1, { ...sweep(0.56 + (i % 2) * 0.16), ...beat(0), up: 0.56 + i * 0.02, roll: i % 2 ? 0.1 : -0.1, tail1: [0.4, i % 2 ? 0.3 : -0.3, 0], tail2: [0.5, 0, 0], glow: 0.1 * i }, 'io']),
      [0, { ...sweep(-0.3, 0.24), ...beat(0), up: 0.5, pitch: -0.3, tail1: [-0.5, 0, 0], 'plume*': [-0.5, 0, 0], glow: 1 }, 'snap'], [0.5, { ...sweep(-0.1, 0.1), ...beat(0.6), up: 0.34, pitch: -0.14, glow: 0.4 }, 'io'], [1.2, null, 'io'],
    ],
  },
  // It folds, and it is a needle.
  needledive: {
    wind: 1.05,
    rows: [
      [-1.05, null], [-0.5, { up: 0.5, fwd: -0.5, pitch: -0.5, ...sweep(0.3, 0.1), ...beat(1.2, 1.8), ...CURL }, 'io'], [-0.2, { up: 0.66, fwd: -0.7, pitch: 0.5, ...sweep(-1.1, 0.2), ...beat(0), 'plume*': [-0.7, 0, 0], head: [-0.4, 0, 0], glow: 0.3 }, 'out'],
      [0, { up: -0.2, pitch: 1.5, ...sweep(-1.4, 0.3, -1.42), ...beat(0), 'plume*': [-1.1, 0, 0], head: [-0.7, 0, 0], 'hand*': [0.9, 0, 0], 'leg*': [0.9, 0, 0], gone: 0.3, glow: 0.8 }, 'in'], [0.34, { up: -0.26, pitch: 1.42, ...sweep(-1.4, 0.3, -1.42), ...beat(0), 'plume*': [-1.1, 0, 0], head: [-0.7, 0, 0], 'hand*': [0.9, 0, 0], 'leg*': [0.9, 0, 0], gone: 0.96, glow: 0.8 }, 'lin'],
      [0.56, { up: 0.3, pitch: -0.5, ...sweep(0.5, 0.1), ...beat(0), gone: 1, tail1: [-0.5, 0, 0] }, 'out'], [1.2, null, 'io'],
    ],
  },
  // Round on its own tail, its colours going out from it like spokes.
  prismspiral: {
    wind: 1.25,
    rows: [
      [-1.25, null], [-0.6, { up: 0.1, turn: 0.6, ...sweep(0.8), ...beat(0), ...CURL, glow: 0.2 }, 'io'], [-0.2, { up: 0.04, turn: 0.9, sq: 0.3, ...sweep(1.1), ...beat(0), tail1: [0.5, 0, 0], tail2: [0.6, 0, 0], glow: 0.5 }, 'io'],
      [0.04, { up: 0.2, spin: -TAU * 0.6, ...sweep(0.1, 0.2), ...beat(0), 'plume*': [0, 0, -0.3], glow: 1 }, 'in'], [0.66, { up: 0.34, spin: -TAU * 2.6, ...sweep(0.06, 0.24), ...beat(0), 'plume*': [0, 0, -0.4], glow: 0.9 }, 'lin'], [1, { up: 0.1, spin: -TAU * 3, ...sweep(-0.2, 0.1), ...beat(0.3), glow: 0.2 }, 'out'], [1.5, { spin: -TAU * 3 }, 'io'],
    ],
  },
  // Quite still, and every pane alight: who would not come and see? Then it closes.
  mothlight: {
    wind: 1.2,
    rows: [
      [-1.2, null], [-0.7, { up: 0.16, ...sweep(-0.06, 0.1), ...beat(0), 'hand*': [-0.5, 0.5, 0], 'plume*': [0.1, 0, 0.2], tail1: [-0.1, 0, 0], glow: 0.5 }, 'io'], [-0.14, { up: 0.22, ...sweep(-0.16, 0.16), ...beat(0), 'hand*': [-0.8, 0.8, 0], 'plume*': [0.1, 0, 0.4], tail1: [-0.2, 0, 0], glow: 1.6 }, 'io'],
      [0.03, { up: -0.04, pitch: 0.24, ...sweep(1.44, 0), ...beat(0), 'hand*': [0.2, -0.3, 0], head: [0.4, 0, 0], ...CURL, glow: 2 }, 'in'], [0.4, { up: -0.02, pitch: 0.26, ...sweep(1.5, 0), ...beat(0), 'hand*': [0.2, -0.3, 0], head: [0.5, 0, 0], ...CURL, glow: 0.2, shake: 0.01 }], [0.62, { ...sweep(-0.3, 0.1), ...beat(0), up: 0.14 }, 'out'], [1.2, null, 'io'],
    ],
  },
};
const habits = [
  // Each of its feathers drawn through its hands.
  ['combs', [[0.3, null], [0.9, { head: [0.3, 0, 0.3], plumeL: [1, 0, -0.3], handL: [-1.1, -0.3, 0], reachL: [-0.8, 0, 0], ...beat(0.8) }, 'io'], [1.5, { head: [0.3, 0, 0.3], plumeL: [0.7, 0, -0.5], handL: [-0.7, -0.1, 0], reachL: [-0.7, 0, 0], ...beat(0.8) }, 'io'], [2.1, { head: [0.3, 0, -0.3], plumeR: [1, 0, 0.3], handR: [-1.1, 0.3, 0], reachR: [-0.8, 0, 0], ...beat(0.8) }, 'io'], [2.7, { head: [0.3, 0, -0.3], plumeR: [0.7, 0, 0.5], handR: [-0.7, 0.1, 0], reachR: [-0.7, 0, 0], ...beat(0.8) }, 'io'], [3.4, null, 'io']]],
  // The sun on it, if there were one.
  ['basks', [[0.3, null], [1, { ...sweep(1.1), ...beat(0), up: -0.1 }, 'io'], [2, { ...sweep(-0.2, 0.14), ...beat(0), up: 0, glow: 0.5, head: [-0.2, 0, 0] }, 'io'], [2.8, { ...sweep(-0.24, 0.14), ...beat(0), glow: 0.6, head: [-0.2, 0, 0] }], [3.6, null, 'io']]],
  ['sips', [[0.3, null], [0.9, { up: -0.3, pitch: 0.6, tongue: [-0.9, 0, 0], ...sweep(-0.5), ...beat(0.7, 1.5) }, 'io'], [2, { up: -0.3, pitch: 0.62, tongue: [-1.1, 0, 0], head: [0.1, 0.2, 0], ...sweep(-0.5), ...beat(0.7, 1.5) }, 'io'], [2.8, null, 'io']]],
];

const LIMP = { 'hand*': [0.5, 0.3, 0], 'leg*': [0.6, 0.3, 0], 'plume*': [0.8, 0, 0] };
export const SPEC = {
  U: 0.05, K: 1.9, joints, pieces, paint, bounds: [-6, 42, -14, 60, -10, 14],
  chains: [
    { joints: ['tail1', 'tail2'], sway: 0.05, lift: 0.1, lag: 0.9, rate: 2.2, trail: 0.3, weight: 0.5 }, { joints: ['trainL'], sway: 0.3, lift: 0.14, rate: 2.6, stiff: 24, damp: 3, trail: 0.4, weight: 0.5 }, { joints: ['trainR'], sway: -0.3, lift: 0.14, rate: 2.6, stiff: 24, damp: 3, trail: 0.4, weight: 0.5 },
    { joints: ['plumeL'], sway: 0.08, lift: 0.14, rate: 2.9, stiff: 50, trail: 0.3 }, { joints: ['plumeR'], sway: -0.08, lift: 0.14, rate: 3.1, stiff: 50, trail: 0.3 }, { joints: ['legL', 'toeL'], sway: 0.05, lift: 0.1, rate: 1.7, trail: -0.3 }, { joints: ['legR', 'toeR'], sway: -0.05, lift: 0.1, rate: 1.9, trail: -0.3 },
  ],
  gait: { hover: 0.86, drift: 0.09, lean: 2.4 }, every: 10,
  neck: [['head', 0.7]],
  stand: { ...sweep(0.16, 0.02), pitch: 0.06, 'hand*': [0.1, 0, 0] },
  hunt: { ...sweep(-0.1, 0.1), pitch: -0.08, 'hand*': [-0.4, 0.3, 0], 'plume*': [0.24, 0, 0] },
  light: { calm: 0.8, hunt: 1, rage: 1.3, dead: 0.3 },
  moves, habits,
  tick(m, dt, k) {
    // Its wings: how fast they go round in their stroke is counted up, so that they never jump.
    const P = m.pup;
    const on = k.dead ? 0 : Math.max(0, 1 + k.v('beat.x'));
    P.beat = (P.beat || 0) + dt * (4.6 + 3.4 * k.pace) * (1 + k.v('rate.x'));
    P.stroke = (P.stroke ?? 1) + (on - (P.stroke ?? 1)) * min(1, dt * 14);
    const [a, b] = [sin(P.beat), sin(P.beat - 0.9)];
    const by = P.stroke * (0.34 + 0.12 * k.pace);
    for (const [side, s] of [['L', -1], ['R', 1]]) {
      k.p[`fore${side}`].rotation.y += s * a * by;
      k.p[`edge${side}`].rotation.y += s * b * by * 0.5;
      k.p[`after${side}`].rotation.y += s * sin(P.beat - 0.5) * by * 0.8;
    }
    if (!k.dead) k.p.body.position.y -= b * P.stroke * 0.035;
  },
  dies: {
    gone: 2.8, falls: 0.9,
    rows: [
      [0, null], [0.2, { up: 0.9, pitch: -0.5, ...sweep(-0.5, 0.2), glow: 1.6 }, 'out'], [0.9, { up: -0.5, spin: 5, pitch: 0.8, roll: 0.3, ...sweep(-0.7, 0.3), ...LIMP, glow: 0.8 }, 'in'], [0.96, { up: -1.1, spin: 5.4, pitch: 1.42, ...sweep(-0.1, 0), ...LIMP, 'edge*~': -1, 'train*~': -1, glow: 0.4 }, 'in'],
      [1.16, { up: -1.06, spin: 5.5, pitch: 1.36, ...sweep(-0.22, 0), ...LIMP, 'edge*~': -1, 'train*~': -1, head: [-0.3, 0, 0], glow: 0.1 }, 'out'], [1.5, { up: -1.1, spin: 5.5, pitch: 1.44, ...sweep(-0.06, 0), ...LIMP, 'edge*~': -1, 'train*~': -1, head: [-0.1, 0.2, 0] }, 'in'], [2.8, { up: -1.1, spin: 5.5, pitch: 1.46, ...sweep(-0.04, 0), ...LIMP, 'edge*~': -1, 'train*~': -1, head: [-0.06, 0.3, 0], glow: -0.3 }, 'io'],
    ],
    balls: [['body', 0, 0, 1, 4], ['head', 0, 2.4, 1, 2.6], ['tail2', 0, -4, 0, 2.4]],
    // A window, dropped.
    then: last([0.95, (g, m, at) => { const p = at(); for (const e of [-1, 1]) SEVEN.forEach((K, n) => later(g, 0.02 * n, () => scatter(g, p.x + cos(m.yaw + n) * e * 3, m.y + 0.5, p.z + sin(m.yaw + n) * e * 3, [...K.chips, 0x1a1626], 10, 7, 0.2, 1.5, 9, 6))); boom(g, GLASSY, p.x, m.y, p.z, 4.4, { k: 1, light: 6 }); chime(g, 1568, 0.14, 4); thud(g, 70, 900, 0.18); }]),
  },
  strikers: [['edge*', 'blade']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
const ahead = (p, a, d, up = 0) => ({ x: p.x + sin(a) * d, y: p.y + up, z: p.z + cos(a) * d });
/** One scale of a wing, as light: a patch of colour on the floor, as under a window. */
const patch = (g, K, x, y, z, r) => { g.vfx.ring(x, y + 0.1, z, { color: K.hue, r0: r * 0.7, r1: r, life: 1.1, thick: 0.5, fill: 0.5, gain: 0.6 }); };
export default puppetBoss('glasswing', SPEC, {
  look: L, rageText: 'Every pane of it is burning!', height: 3.1, flare: [0.5, 0.4, 0.7], head: { fwd: 0.3, up: 2.6 },
  tones: { wingbuffet: [140, 0.7, 'triangle'], scaledust: [988, 1, 'sine'], needledive: [700, 0.7, 'sawtooth'], prismspiral: [494, 0.9, 'triangle'], mothlight: [370, 1.1, 'sine'] },
  live(m, i) {
    for (const { R } of monsterEvents(m, 'glitter', 7)) { const p = i.point((R() - 0.5) * 0.6, 1.2 + R() * 1.6, (R() - 0.5) * 3); m.game.fx.emit?.(p.x, p.y, p.z, 0, -0.5, 0, L.chips[(R() * 6) | 0], 0.07, 1.4, 0.3, 1); }
    if (i.wind === 'scaledust' && i.at > -0.8) for (const { R } of monsterEvents(m, 'sheds', 50)) { const p = i.point((R() - 0.5), 1.8 + R() * 2, (R() - 0.5) * 3.4); m.game.fx.emit?.(p.x, p.y, p.z, (R() - 0.5) * 3, 2 + R() * 3, (R() - 0.5) * 3, L.chips[(R() * 6) | 0], 0.13, 1.3, 2, 1); }
    if (i.wind === 'mothlight') { const p = i.point(0.3, 2, 0); gather(m, WARM, p, { rate: 46, r: 6.6, size: 0.14 }); m.game.vfx.glowNow?.(p.x, p.y, p.z, WARM.hue, 3 + 3 * (1.2 + i.at), 0.34); }
    if (i.wind === 'prismspiral') gather(m, L, i.point(0, 1.6, 0), { rate: 30, r: 3.4 });
    if (i.wind === 'wingbuffet' && i.at > -0.6) gather(m, DUST, i.point(0.8, 1.4, 0), { rate: 26, r: 3 });
  },
  strikes: {
    wingbuffet(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      const looks = [PAIR[1], L, PAIR[0]];
      lines.forEach((a, n) => {
        lane(g, { ...DUST, hue: looks[n % 3].hue }, x, y, z, a, 1, s.l, s.w, { secs: 0.3, k: 0.5, tear: false, streak: false });
        for (let j = 0; j < 4; j++) later(g, 0.07 * j, () => { const q = ahead({ x, y, z }, a, 2.6 + j * 3.6); edge(g, looks[(n + j) % 3], q.x, y + 1, q.z, a, 2.4 + j * 0.34, { sweep: 1.5, thick: 1, life: 0.3 }); g.vfx.plume(q.x, y + 0.2, q.z, { color: [L.dust], count: 3, spread: 0.9, out: 3, up: 0.8, size: 0.9, life: 0.8, grow: 2, alpha: 0.3 }); });
      });
      sfx(90, 0.5, 'sawtooth', 0.16, -40);
      thud(g, 50, 200, 0.2);
      shake(0.6);
    },
    scaledust(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('scaledust', x, z, yaw).forEach((q, n) => {
        const K = SEVEN[n % 7];
        // Each comes down as it ought, and goes off as it should not.
        later(g, 0.03 * n, () => {
          beam(g, K, { x: q.x + 0.6, y: y + 7, z: q.z }, { x: q.x, y, z: q.z }, 0.7, 0.24);
          boom(g, K, q.x, y, q.z, s.r, { k: 0.6, crack: false, light: 2 });
          patch(g, K, q.x, y, q.z, s.r);
          scatter(g, q.x, y + 0.5, q.z, K.chips, 10, 3.4, 0.15, 1.3, 3, 4);
          sfx(880 * [1, 1.125, 1.25, 1.5, 1.667][n % 5], 0.3, 'triangle', 0.07, -60);
        });
      });
      shake(0.4);
    },
    needledive(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, GLASSY, x, y, z, yaw, 0, s.l, s.w, { secs: 0.34, k: 0.6 });
      SEVEN.forEach((K, n) => { const e = (n - 3) * 0.16 * s.w * 0.8; const o = { x: x + cos(yaw) * e, y: y + 0.9 + 0.1 * (n % 2), z: z - sin(yaw) * e }; later(g, 0.03 * n, () => beam(g, K, o, ahead(o, yaw, s.l), 0.26, 0.5)); });
      sfx(1400, 0.5, 'sawtooth', 0.12, -1000);
      thud(g, 64, 320, 0.2);
      shake(0.6);
    },
    prismspiral(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, n) => {
        const K = SEVEN[n % 7];
        lane(g, K, x, y, z, a, 1, s.l, s.w, { secs: 0.34, k: 0.5, tear: false });
        // And round: beads of it going out along the spokes, each a little after the last.
        for (let j = 1; j < 6; j++) later(g, 0.09 * j, () => { const q = ahead({ x, y, z }, a, (j / 6) * s.l); g.vfx.ring(q.x, y + 0.14, q.z, { color: SEVEN[(n + j) % 7].hue, r0: 0.3, r1: s.w * 0.9, life: 0.4, thick: 0.34 }); scatter(g, q.x, y + 0.6, q.z, SEVEN[(n + j) % 7].chips, 5, 3, 0.13, 0.9, 3, 3); });
      });
      for (let j = 0; j < 6; j++) later(g, 0.1 * j, () => edge(g, SEVEN[j], x, y + 1 + j * 0.24, z, m.yaw - j * 2, 3.4, { sweep: 2.4, thick: 1, life: 0.3 }));
      chime(g, 740, 0.12, 4);
      sfx(300, 0.7, 'triangle', 0.13, 500);
      shake(0.5);
    },
    mothlight(m, { g, s, x, y, z, sfx, shake }) {
      // It is all drawn in: and then there is a great deal of light in a very small place.
      for (let n = 0; n < 3; n++) g.vfx.ring(x, y + 0.14 + n * 0.3, z, { color: [WARM.hue, L.hi, PAIR[0].hue][n], r0: s.r * (1 - n * 0.1), r1: 0.6, life: 0.34 + n * 0.08, thick: 0.3 });
      for (let n = 0; n < 12; n++) { const a = (n / 12) * TAU; beam(g, n % 2 ? WARM : L, ahead({ x, y, z }, a, s.r, 0.3), { x, y: y + 2.4, z }, 0.7, 0.3); }
      later(g, 0.12, () => { boom(g, WARM, x, y, z, s.r, { k: 1, light: 8 }); ringOf(g, L, x, y, z, 1, s.r, { secs: 0.16, n: 10, k: 0.35, heave: false }); });
      sfx(1200, 0.5, 'sine', 0.14, -900);
      thud(g, 48, 240, 0.22);
      shake(0.6);
    },
  },
});
