import { ell, loft, pair, path } from '../../giantForm.js';
import { boom, edge, scatter, thud } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { BONE, CORAL, GUM, KELP, SEA_L, glowing, only, over, plain, toneAt, vnoise } from '../paint.js';
import { puppetMob } from '../puppet.js';
import { barnacled, barnacles, bored, clears, coral, coralled, pointed, rib, scuttle, strand } from '../reef.js';

/** The Reef Crawler: somebody's fish supper, a good many oysters, and eight legs that would not otherwise have met. It is always in a hurry, and never to anywhere. */
const [BONEY, SEA] = [GIDRA_LOOKS.bone, GIDRA_LOOKS.tide];
const { PI, abs, atan2, cos, hypot, max, sin } = Math;
const SHELLS = [0x10201e, 0x1e3a34, 0x345a4c, 0x567e66, 0x86a486, 0xc2cca8];
const LEGS = [[7.4, 1.5], [2.4, 0.5], [-2.8, -0.6], [-8, -1.5]].map(([z, out], i) => ({ hip: [4.6, 11.6, z], knee: [12.6, 17.6 - abs(i - 1.5) * 0.6, z + out * 2], toe: [19.4 - abs(out), 1, z + out * 5] }));
const joints = {
  body: [null, [0, 12, 0]],
  head: ['body', [0, 13.4, 9]], jaw: ['head', [0, 11.8, 11]], 'stalk*': ['head', [1.9, 16, 11.6]],
  'arm*': ['body', [4.8, 11.4, 9]], 'claw*': ['arm*', [11.4, 15.6, 14.6]], 'thumb*': ['claw*', [11, 14, 17.6]],
  tail1: ['body', [0, 12.4, -12]], tail2: ['tail1', [0, 13.4, -17.4]], tail3: ['tail2', [0, 15.6, -22.4]],
  ...Object.fromEntries(LEGS.flatMap(({ hip, knee, toe }, i) => [[`hip${i}*`, ['body', hip]], [`knee${i}*`, [`hip${i}*`, knee]], [`toe${i}*`, [`knee${i}*`, toe]]])),
};
/** A scallop laid on its back at `c`, hinge forward, `r` long and as wide. */
const plate = ([cx, cy, cz], r, lean) => ({ tag: 'shell', hard: true, lie: (x, z) => [atan2(x - cx, cz - z), hypot(x - cx, cz - z)], d(x, y, z) {
  const [a, l] = this.lie(x, z);
  return max(abs(y - cy + (cz - z) * lean + 0.045 * (x - cx) ** 2 - 0.35 * cos(a * 7)) - 0.75, l - r + 0.8 * abs(sin(a * 3.5)), (abs(a) - 1.5) * l);
} });
const pieces = {
  body: [
    loft('bone', 'z', [[-13, 0, 12, 2, 1.8, 2], [-6, 0, 11.6, 4, 2.4, 3.4], [2, 0, 11.4, 4.8, 2.8, 3.8], [8, 0, 12, 4, 2.6, 3], [10.6, 0, 12.8, 2.6, 2, 2.2]]), ...[6, 2, -2, -6, -10].map((z) => pair(rib('rib', [1, 11, z], [0.8, 7 + abs(z) * 0.12, z + 1], 4.4 - abs(z) * 0.1, 0.8, { r1: 0.7 }))), ell('light', [0, 9.6, 0], [3, 2, 7], { hard: true }),
    plate([0, 17, -4.4], 10.6, 0.3), plate([0, 17.6, 2], 10, 0.2), plate([0, 17, 8.6], 9, 0.08),
    ...coral('reef', [2.4, 17.6, -2], [0.5, 1, -0.4], 8.4, 1.2, { n: 5, seed: 3 }), ...coral('tube', [-3, 17.4, 2], [-0.4, 1, 0], 4.4, 1.1, { n: 5, seed: 5, wide: 0.3 }), ...barnacles('barn', [[[3.4, 17, 4.6], [0.4, 1, 0], 1.4], [[-1, 18, -5.6], [0, 1, -0.2], 1.3], [[-5, 15.4, -3.6], [-0.7, 0.8, 0], 1.1], [[0.6, 18.2, 6.6], [0.1, 1, 0.2], 1]]),
  ],
  head: [
    loft('bone', 'z', [[7.6, 0, 13.6, 2.4, 2, 1.8], [11, 0, 14, 3.1, 2.4, 1.8], [14, 0, 13.6, 2.5, 1.8, 1.2], [18.4, 0, 12.8, 1.7, 1.1, 0.8], [21.6, 0, 12.4, 1.2, 0.7, 0.6]]), ...[-1, 1].flatMap((s) => [ell('dark', [s * 2.3, 14, 12.6], [0.8, 1, 1.3], { hard: true }), ...[[1.9, 14.8, 1.7], [1.7, 16.8, 2.6], [1.4, 18.8, 1.9], [1, 20.8, 2.9]].map(([x, z, l]) => shard('tooth', [s * x, 12.6, z], [s * 0.1, -1, 0.1], l, 0.45, { n: 4, back: 0.5, tip: 0.8 })), path('bone', [[s * 1.5, 16, 10], [s * 2.8, 15.6, 13], [s * 1.6, 14.4, 16]], 0.6, 0.4, { hard: true })]),
    strand('kelp', [1.8, 12.4, 15], [2.4, 7.6, 14.4], 0.7, { face: [1, 0, 0], seed: 2 }),
  ],
  jaw: [...[-1, 1].flatMap((s) => [path('bone', [[s * 2.5, 12, 10.4], [s * 2.4, 10.4, 12.4], [s * 1.6, 10.4, 17], [s * 0.5, 10.8, 21.6]], 0.8, 0.6, { hard: true }), ...[[1.6, 16, 2], [1.2, 18.6, 2.6], [0.6, 21, 2]].map(([x, z, l]) => shard('tooth', [s * x, 10.8, z], [s * 0.1, 1, 0.1], l, 0.42, { n: 4, back: 0.5, tip: 0.8 }))]), path('gum', [[0, 10.8, 12], [0, 11, 17.4]], 1.1, 0.5, { hard: true })],
  'stalk*': [path('leg', [[1.9, 15.8, 11.6], [2.9, 19, 12], [3.4, 21.6, 13]], 0.7, 0.6, { hard: true }), ell('eye', [3.5, 22.6, 13.4], [1.35, 1.35, 1.35], { hard: true }), { tag: 'leg', hard: true, d: (x, y, z) => max(hypot(abs(x) - 3.5, y - 22.7, z - 13.2) - 1.75, 23 - y + (z - 13.4) * 0.5) }],
  'arm*': [path('leg', [[4.8, 11.4, 9], [9.6, 12, 10.6], [11.4, 15.6, 14.6]], 1.4, 1.2, { hard: true }), shard('spine', [9.8, 12.4, 10.2], [0.8, 0.4, -0.8], 2.6, 0.7, { n: 4, back: 0.6 })],
  'claw*': [loft('claw', 'z', [[13.4, 11.4, 15.6, 1.4, 1.5, 1.5], [16.6, 11.2, 15.4, 2, 2.3, 2.2], [20, 10.6, 15.6, 1.5, 1.7, 1.2]]), path('claw', [[10.8, 16, 19], [10, 16.4, 23], [8.8, 15.2, 26.4]], 1.3, 0.35, { hard: true }), ...[20.6, 22.6, 24.4].map((z) => shard('tooth', [10.2, 15.4, z], [0, -1, 0], 1, 0.45, { n: 4, back: 0.5 }))],
  'thumb*': [path('claw', [[11, 14, 17.6], [10.4, 12.8, 21.6], [8.8, 13.8, 25.4]], 1.1, 0.35, { hard: true })],
  tail1: [loft('bone', 'z', [[-18, 0, 13.4, 1.3, 1.2, 1.2], [-12, 0, 12.4, 2, 1.8, 1.9]]), ...[-13.6, -16.4].map((z) => pair(path('rib', [[0.8, 12.8, z], [3.8, 12.6, z - 1.4], [4.8, 10.8, z - 2.4]], 0.7, 0.4, { hard: true }))), shard('spine', [0, 14, -14.6], [0, 1, -0.6], 3.6, 0.8, { n: 4, back: 0.6 })],
  tail2: [path('bone', [[0, 13.4, -17.4], [0, 15.6, -22.6]], 1.2, 0.95), pair(path('rib', [[0.6, 14.4, -19.4], [3, 15, -20.8], [3.8, 13.6, -22]], 0.6, 0.35, { hard: true })), shard('spine', [0, 15.4, -19.6], [0, 1, -0.5], 3, 0.7, { n: 4, back: 0.6 })],
  tail3: [path('bone', [[0, 15.6, -22.4], [0, 18.6, -25.6]], 0.95, 0.8), ...[-0.9, -0.45, 0, 0.45, 0.9].map((a) => path('fin', [[0, 18, -25], [sin(a) * 4, 18 + cos(a) * 4, -27.6], [sin(a) * 7, 18 + cos(a) * 7.6, -29.4]], 0.75, 0.35, { hard: true })), { tag: 'web', hard: true, d: (x, y, z) => max(abs(z + 25 + 0.58 * (y - 18)) - 0.4, hypot(x, y - 18) - 5.6, 18.4 - y - abs(x) * 0.5) }],
  ...Object.fromEntries(LEGS.flatMap(({ hip, knee, toe }, i) => [
    [`hip${i}*`, [path('leg', [hip, [(hip[0] + knee[0]) / 2, knee[1] - 1.4, (hip[2] + knee[2]) / 2], knee], 1.15, 0.9, { hard: true })]],
    [`knee${i}*`, [ell('leg', knee, [1.2, 1.2, 1.2], { hard: true }), path('leg', [knee, [knee[0] + 4, knee[1] * 0.56, (knee[2] + toe[2]) / 2], toe], 1, 0.6, { hard: true }), ...(i % 2 ? [] : [shard('spine', knee, [0.5, 1, 0], 2.4, 0.6, { n: 4, back: 0.5 })])]],
    [`toe${i}*`, [shard('tip', toe, [0.3, -1, 0], 1.2, 0.65, { n: 4, back: 1, tip: 0.7 })]],
  ])),
};
const paint = {
  bone: bored(BONE[0], plain(BONE, -0.04, { mottle: 0.16 }), { much: 0.12 }), rib: plain(BONE, -0.04), dark: only(0x0a0a0c), tooth: pointed(BONE, 0.2), gum: plain(GUM, 0), light: glowing(SEA_L, 0), eye: glowing(SEA_L, 0.16), reef: coralled(CORAL, 0.06), tube: coralled(GUM, 0.06), barn: barnacled(BONE), kelp: plain(KELP, 0.06, { mottle: 0.4, size: 1.4 }),
  shell(q) { const [a, l] = q.shape.lie?.(q.x, q.z) ?? [0, 0]; return toneAt(SHELLS, 0.36 + 0.14 * cos(a * 7) + (Math.floor(l / 2.1) % 2 ? 0.14 : -0.08) + q.ny * 0.06); },
  leg: (q) => toneAt(CORAL, 0.12 + (Math.floor(hypot(q.x, q.y) / 2.4) % 2 ? 0.24 : 0) + q.ny * 0.14 + 0.1 * vnoise(q.x, q.y, q.z, 4)),
  claw: over((q) => q.ny < -0.2, plain(BONE, 0.06), plain(CORAL, -0.08, { mottle: 0.3 })), spine: pointed(BONE, 0.1), tip: pointed(BONE, -0.3), fin: pointed(GUM, 0.06), web: plain(GUM, -0.16),
};
const FEET = LEGS.flatMap(({ toe: [x, y, z] }, i) => [['L', 1], ['R', -1]].map(([n, s]) => [`hip${i}${n}`, `knee${i}${n}`, `toe${i}${n}`, [s * x, y, z]]));
/** Its claws: `x` up (less than 0), `y` in across it (less than 0) or out, and how far open. */
const claws = (x, y = 0, open = 0) => ({ 'arm*': [x, y, 0], 'claw*': [x * 0.3, y * 0.5, 0], 'thumb*': [open, 0, 0] });
const curled = (hip, knee) => Object.fromEntries(LEGS.flatMap((_, i) => [[`hip${i}*`, [0, 0, hip]], [`knee${i}*`, [0, 0, knee]]]));
const [FOLDED, CURLED] = [curled(0.5, -1.1), curled(0.7, -1.8)];
const moves = {
  // Left, right, and then the end with the teeth in it.
  bite: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.2, { up: -0.12, fwd: -0.3, pitch: -0.16, head: [-0.3, 0, 0], jaw: [0.8, 0, 0], ...claws(-0.8, 0.4, 0.6), tail1: [0.3, 0, 0] }, 'io'], [-0.06, { up: 0, fwd: 0.2, pitch: 0.06, head: [-0.1, -0.3, 0], jaw: [0.9, 0, 0], armL: [0.2, -0.6, 0], clawL: [0.1, -0.5, 0], armR: [-0.9, -0.5, 0], thumbR: [0.6, 0, 0], turn: -0.16 }, 'in'],
      [0, { up: -0.04, fwd: 0.44, pitch: 0.14, head: [0.1, 0, 0], jaw: [0, 0, 0], ...claws(0.16, -0.6, 0), turn: 0.06, tail1: [-0.3, 0, 0] }, 'in'], [0.16, { up: -0.04, fwd: 0.44, pitch: 0.12, head: [0.1, 0, 0.2], jaw: [0.06, 0, 0], ...claws(0.1, -0.5, 0), shake: 0.02 }, 'out'], [0.56, null, 'io'],
    ],
  },
  // It comes off the floor altogether, which nobody is ever ready for.
  pounce: {
    wind: 0.6,
    rows: [
      [-0.6, null], [-0.26, { up: -0.26, fwd: -0.3, pitch: -0.1, head: [-0.1, 0, 0], ...claws(0.1, 0.3, 0.3), tail1: [0.5, 0, 0], tail2: [0.3, 0, 0], shake: 0.014 }, 'io'],
      [-0.12, { ...FOLDED, free: 1, up: 0.8, fwd: 0.1, pitch: -0.5, head: [0.3, 0, 0], jaw: [0.7, 0, 0], ...claws(-1, 0.6, 0.7), tail1: [-0.4, 0, 0], tail2: [-0.3, 0, 0] }, 'out'], [0, { up: -0.2, fwd: 0.7, pitch: 0.2, jaw: [0.2, 0, 0], ...claws(0.1, -0.3, 0), sq: 0.5, tail1: [0.4, 0, 0] }, 'in'], [0.12, { up: -0.1, fwd: 0.7, pitch: 0.1, ...claws(0.06, -0.3, 0), jaw: [0.3, 0, 0], sq: 0.1 }, 'out'], [0.56, null, 'io'],
    ],
  },
};
export const SPEC = {
  U: 0.05, K: 1.5, joints, pieces, paint, bounds: [-26, 26, -1, 34, -36, 32],
  chains: [{ joints: ['tail1', 'tail2', 'tail3'], sway: 0.2, lift: 0.14, rate: 2, lag: 0.7, jolt: 0.6 }, { joints: ['stalkL'], sway: 0.16, lift: 0.16, rate: 1.9, stiff: 90 }, { joints: ['stalkR'], sway: 0.16, lift: 0.16, rate: 2.4, stiff: 90 }, { joints: ['armL', 'clawL'], sway: 0.05, lift: 0.1, rate: 1.7, turn: 0.2 }, { joints: ['armR', 'clawR'], sway: 0.05, lift: 0.1, rate: 2.1, turn: 0.2 }],
  neck: [['head', 0.9]],
  gait: { lean: 0.2, drift: 0.02 },
  stand: { head: [0.06, 0, 0], jaw: [0.1, 0, 0], ...claws(0.06, -0.1, 0.2) }, hunt: { up: 0.06, pitch: -0.08, head: [-0.06, 0, 0], jaw: [0.24, 0, 0], ...claws(-0.4, 0.14, 0.4), tail1: [0.3, 0, 0], tail2: [0.3, 0, 0] },
  moves,
  habits: [
    // It wipes its eyes, one and then the other.
    ['wipes', [[0.3, null], [0.8, { armL: [-1, -0.7, 0], clawL: [-0.5, -0.5, 0], stalkL: [0.5, 0, 0], head: [0.1, 0.2, 0.1] }, 'io'], [1.1, { armL: [-0.7, -0.8, 0], clawL: [-0.2, -0.5, 0], stalkL: [0.7, 0, 0.2], head: [0.1, 0.2, 0.1] }, 'io'], [1.6, { armR: [-1, 0.7, 0], clawR: [-0.5, 0.5, 0], stalkR: [0.5, 0, 0], head: [0.1, -0.2, -0.1] }, 'io'], [1.9, { armR: [-0.7, 0.8, 0], clawR: [-0.2, 0.5, 0], stalkR: [0.7, 0, -0.2], head: [0.1, -0.2, -0.1] }, 'io'], [2.5, null, 'io']]],
    // What was that? It was one of its own legs.
    ['starts', [[0.3, null], [0.44, { up: -0.24, head: [0.2, 0, 0], 'stalk*': [1, 0, 0], ...claws(0.1, -0.6, 0), turn: 0.3 }, 'snap'], [1.2, { up: -0.24, head: [0.2, 0, 0], 'stalk*': [1, 0, 0], ...claws(0.1, -0.6, 0), turn: 0.3 }], [1.6, { up: -0.1, stalkL: [-0.2, 0.4, 0], stalkR: [1, 0, 0], ...claws(0, -0.4, 0), turn: 0.2 }, 'io'], [2.4, null, 'io']]],
  ],
  tick(m, dt, k) {
    scuttle(m, dt, k, FEET, 0.05, { step: 4, high: 2.6, secs: 0.1 });
    clears(m, 0.05, [['clawL', [-2, -1, 10], -10], ['clawR', [2, -1, 10], -10]]);
  },
  dies: {
    gone: 1.5, falls: 0.66,
    rows: [
      [0, null], [0.24, { ...FOLDED, up: 0.7, pitch: -0.3, roll: 0.9, free: 1, jaw: [0.9, 0, 0], ...claws(-0.9, 0.8, 0.8), 'stalk*': [-0.3, 0, 0], glow: 0.6 }, 'out'], [0.6, { ...CURLED, up: 0, roll: PI, free: 1, jaw: [0.6, 0, 0], ...claws(-0.4, 0.4, 0.5), head: [0.3, 0, 0] }, 'in'],
      // Once more, on principle.
      [0.8, { ...FOLDED, up: 0.05, roll: PI + 0.2, free: 1, jaw: [0.4, 0, 0], ...claws(-0.5, 0.6, 0.3), head: [0.2, 0.3, 0], glow: -0.2 }, 'out'], [1.1, { ...CURLED, up: 0, roll: PI, free: 1, jaw: [0.5, 0, 0], ...claws(-0.3, -0.5, 0.1), head: [0.34, 0.1, 0], glow: -0.7 }, 'io'], [1.5, { ...CURLED, up: 0, roll: PI - 0.06, free: 1, jaw: [0.5, 0, 0], ...claws(-0.3, -0.5, 0.1), head: [0.36, 0.1, 0], glow: -0.9 }, 'io'],
    ],
    balls: [['body', 0, 5, 0, 2.4], ['body', 0, 4, -8, 2.4], ['head', 0, 1, 4, 1.8]],
  },
  strikers: [['clawL', 'claw'], ['clawR', 'claw']],
};
export default puppetMob('reefcrawler', SPEC, {
  look: BONEY, height: 1.9, reach: 1.7,
  tones: { bite: [520, 0.16, 'square', 0.06, -200], pounce: [300, 0.3, 'sawtooth', 0.07, 300] },
  land: {
    bite(m, { g, at, sfx }) { for (const s of [-1, 1]) edge(g, s > 0 ? SEA : BONEY, at.x, at.y + 0.6, at.z, m.yaw + s * 0.7, 1.3, { sweep: -s * 1.5, thick: 0.16, life: 0.16 }); scatter(g, at.x, at.y + 0.4, at.z, BONEY.chips, 5, 3, 0.09, 0.5, 9, 2); sfx?.(900, 0.06, 'square', 0.06, -500); sfx?.(700, 0.08, 'square', 0.04, -300); },
    pounce(m, { g, at, sfx }) { boom(g, SEA, at.x, at.y, at.z, 1.5, { k: 0.4, light: 1 }); sfx?.(240, 0.14, 'sawtooth', 0.07, -120); thud(g, 90, 280, 0.1); },
  },
});
