import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ell, hoop, loft } from '../../giantForm.js';
import { monsterEvents } from '../../monsterDice.js';
import { beam, boom, gather, hoop as ringOf, lane, later, rise, scatter, thud } from '../../grand/looks.js';
import { shard } from '../carve.js';
import { GIDRA_LOOKS } from '../looks.js';
import { AQUA_L, GEODE, GLASS, VIOLET_L, crystal, glowing, over, veins, worn } from '../paint.js';
import { puppetBoss } from '../puppet.js';

/**
 * Veinmaw, the Seam Worm: what made the vault, before there was anybody to put anything in it. A hide of grey stone with the crystal grown through every joint
 * of it, no eyes, and four jaws that open like a flower. It eats its way; where it has eaten, there is a hall.
 */
const KIT = GRAND_KITS.veinworm.kit;
const { abs, atan2, cos, PI, sin } = Math;
const [L, GLASSY, LIT] = [GIDRA_LOOKS.geode, GIDRA_LOOKS.glass, GIDRA_LOOKS.prism];

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */
const SEGS = 11;
const LEN = 7.4;
/** How thick it is, `k` of the way down it. */
const thick = (k) => 7.4 * (1 - 0.1 * (1 - k) ** 2) * (1 - 0.82 * k ** 2.6) + 0.5;
const joints = {
  body: [null, [0, 8, 0]],
  neck1: ['body', [0, 9.6, 5]],
  neck2: ['neck1', [0, 15.6, 10.4]],
  neck3: ['neck2', [0, 23, 13.4]],
  head: ['neck3', [0, 29.6, 17]],
  jawU: ['head', [0, 33.4, 21]], jawD: ['head', [0, 25.8, 21]], 'jaw*': ['head', [3.8, 29.6, 21]],
  ...Object.fromEntries(Array.from({ length: SEGS }, (_, i) => [`seg${i}`, [null, [0, 0, 0]]])),
};
/** Crystals standing out of a ring of it: `r` from the middle at `c`, leaning back. */
const ruff = (c, r, n, size, from = 0, ax = [0, 0, 1]) => Array.from({ length: n }, (_, i) => {
  const a = from + (i / n) * 2 * PI;
  const [x, y] = [cos(a), sin(a)];
  // None of them underneath: it lies on that.
  if (y < -0.45) return null;
  return shard('spike', [c[0] + x * r * 0.8, c[1] + y * r * 0.8, c[2]], [x + ax[0] * 0.2, y, -0.9 * ax[2]], size * (0.8 + 0.35 * ((i * 7) % 3)), size * 0.17, { n: 4, turn: i, back: size * 0.24, tip: 0.72 });
}).filter(Boolean);
const ring = (r0, r1, len) => [
  loft('hide', 'z', [[-len - 1.2, 0, 0, r1 * 0.9, r1 * 0.9, r1 * 0.84], [-len * 0.66, 0, 0, r1 * 1.02, r1 * 1.02, r1 * 0.9], [-len * 0.2, 0, 0, r0 * 1.06, r0 * 1.08, r0 * 0.9], [0.8, 0, 0, r0 * 0.88, r0 * 0.88, r0 * 0.82]]),
  hoop('seam', [0, 0, -0.1], r0 * 0.86, 0.9, 'z'),
];
const pieces = {
  body: { bounds: [-12, 12, -2, 20, -12, 14], shapes: [loft('hide', 'z', [[-7, 0, 7.4, 6.6, 6.6, 6.6], [-2, 0, 7.8, 7.4, 7.6, 7.2], [4, 0, 8.6, 7, 7.2, 7], [8, 0, 9.6, 5.8, 6, 5.6]]), ...ruff([0, 8, -1], 7.4, 9, 7)] },
  neck1: [loft('hide', 'y', [[5, 0, 6, 5.4, 5, 5], [9, 0, 7.4, 6.6, 6.2, 6.2], [13, 0, 9.4, 6.4, 6, 6], [17, 0, 11, 5.6, 5.2, 5.4]]), hoop('seam', [0, 14.6, 10], 5.6, 0.9, 'y'), ...[-1, 0, 1].map((s) => shard('spike', [s * 4, 12, 4.4], [s * 0.7, 0.7, -1], 8 - 2 * abs(s), 1.4, { n: 4, back: 2, tip: 0.72, turn: s }))],
  neck2: [loft('hide', 'y', [[13.6, 0, 10, 5, 4.8, 4.8], [17, 0, 11.2, 6, 5.6, 5.7], [21, 0, 12.6, 5.8, 5.4, 5.6], [25, 0, 13.8, 5, 4.8, 5]]), hoop('seam', [0, 22.4, 13], 5.2, 0.9, 'y'), ...[-1, 0, 1].map((s) => shard('spike', [s * 3.6, 20, 7.6], [s * 0.7, 0.8, -1], 8 - 2 * abs(s), 1.4, { n: 4, back: 2, tip: 0.72, turn: s }))],
  neck3: [loft('hide', 'y', [[21, 0, 12.8, 4.6, 4.4, 4.4], [25, 0, 14.4, 5.8, 5.2, 5.4], [29, 0, 16.4, 5.8, 5.2, 5.4], [32.4, 0, 17.6, 4, 3.6, 4]]), ...[-1, 0, 1].map((s) => shard('spike', [s * 3.6, 28, 10.8], [s * 0.7, 0.9, -1], 9 - 2 * abs(s), 1.5, { n: 4, back: 2, tip: 0.72, turn: s }))],
  head: [
    loft('hide', 'z', [[13, 0, 29.6, 4.6, 4.6, 4.6], [16, 0, 29.6, 6.2, 6.2, 6.2], [19.6, 0, 29.6, 6, 6, 6], [22, 0, 29.6, 5, 5, 5]]),
    { tag: 'gullet', hard: true, d: (x, y, z) => Math.max(Math.hypot(x, y - 29.6) - 4.4, 21.4 - z, z - 23.2) },
    ...Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 2 * PI; return shard('tooth', [cos(a) * 4.2, 29.6 + sin(a) * 4.2, 22.4], [-cos(a) * 0.8, -sin(a) * 0.8, 0.9], 3, 0.7, { n: 4, back: 0.6, tip: 0.8 }); }),
    ...ruff([0, 29.6, 16], 6.4, 9, 9, 0.35),
  ],
};
// Four jaws, each a quarter of the way round from the next: the same one, turned.
const petal = (a) => {
  const [c, s] = [cos(a), sin(a)];
  const turned = (q) => ({ ...q, d: (x, y, z) => { const [u, v] = [x, y - 29.6]; return q.d(u * c + v * s, -u * s + v * c, z); }, ...(q.along && { along: (x, y, z) => { const [u, v] = [x, y - 29.6]; return q.along(u * c + v * s, -u * s + v * c, z); } }) });
  return [
    loft('jaw', 'z', [[18.6, 0, 4.4, 2.6, 1.6, 2], [22, 0, 4.6, 3.8, 1.8, 1.8], [26, 0, 4.2, 3.3, 1.6, 1.4], [30, 0, 2.8, 1.9, 1.3, 1], [33, 0, 1.4, 0.6, 0.6, 0.5]]),
    ...[[-2.4, 23.4], [2.4, 23.4], [-1.9, 26.2], [1.9, 26.2], [-1.1, 29], [1.1, 29]].map(([x, z]) => shard('tooth', [x, 3, z], [-x * 0.14, -1, 0.3], 3.4, 0.66, { n: 4, back: 0.8, tip: 0.8 })),
    shard('spike', [0, 5.2, 22.4], [0, 1, 0.3], 5, 1.2, { n: 4, back: 1.4, tip: 0.7 }), shard('spike', [0, 1.6, 32], [0, -0.5, 1], 4, 0.8, { n: 4, back: 0.8, tip: 0.8 }),
  ].map(turned);
};
Object.assign(pieces, { jawU: petal(0), jawL: petal(-PI / 2), jawD: petal(PI), jawR: petal(PI / 2) });
joints.jawL = ['head', [3.8, 29.6, 21]];
joints.jawR = ['head', [-3.8, 29.6, 21]];
delete joints['jaw*'];
for (let i = 0; i < SEGS; i++) {
  const [a, b] = [thick(i / SEGS), thick((i + 1) / SEGS)];
  pieces[`seg${i}`] = { bounds: [-16, 16, -12, 18, -26, 8], K: 1.6, shapes: [...ring(a, b, LEN), ...ruff([0, 0, -LEN * 0.3], a, 6, 4 + a * 0.8, i * 0.4), ...(i === SEGS - 1 ? [shard('spike', [0, 0, -LEN], [0, 0.1, -1], 13, 1.9, { n: 5, back: 3, tip: 0.8 })] : [])] };
}
const rough = worn(GEODE, 0.02, 0.26, 2.2);
const paint = {
  hide: veins(VIOLET_L, over((q) => abs(sin(q.z * 0.85 + q.y * 0.3)) < 0.16, worn(GEODE, -0.16), rough), { size: 3.6, wide: 0.045 }),
  jaw: over((q) => q.nz * 0 + q.ny < -0.3 && q.tag === 'jaw', worn(GEODE, 0.02), rough), seam: glowing(VIOLET_L, 0.05), spike: crystal(GLASS, { more: 0.02, heart: VIOLET_L, from: 0.76 }),
  gullet: glowing(AQUA_L, 0.1), tooth: crystal(GLASS, { more: 0.3, heart: AQUA_L, from: 0.8 }),
};

/* ------------------------------------------------------------ what it does ------------------------------------------------------------ */
/** How far its flower is open. */
const gape = (k) => ({ jawU: [-k, 0, 0], jawD: [k, 0, 0], jawL: [0, k, 0], jawR: [0, -k, 0] });
const REAR = { neck1: [-0.3, 0, 0], neck2: [-0.34, 0, 0], neck3: [0.1, 0, 0], head: [0.5, 0, 0] };
const DOWN = { neck1: [0.5, 0, 0], neck2: [0.5, 0, 0], neck3: [0.3, 0, 0], head: [0.1, 0, 0] };
const moves = {
  // Up, open, and down over whoever is there.
  swallow: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.5, { ...REAR, ...gape(0.5), fwd: -0.5 }, 'io'], [-0.2, { ...REAR, neck1: [-0.4, 0, 0], ...gape(1), fwd: -0.56, glow: 0.6, shake: 0.02 }, 'out'],
      [0, { ...DOWN, ...gape(0.8), up: 0.26, fwd: 1.2, glow: 0.6 }, 'in'], [0.1, { ...DOWN, neck2: [0.3, 0, 0], ...gape(0.1), up: 0.3, fwd: 1.3, shake: 0.03 }, 'snap'], [0.45, { ...DOWN, neck1: [0.2, 0, 0], ...gape(0), up: 0.2, fwd: 1.1 }], [1, null, 'io'],
    ],
  },
  // Into the floor, and along under it, and out of it all the way down the hall.
  seamburst: {
    wind: 1.25,
    rows: [
      [-1.25, null], [-0.8, { ...REAR, ...gape(0.3) }, 'io'], [-0.45, { ...DOWN, up: -0.5, fwd: 0.4, ...gape(0.5) }, 'in'], [-0.2, { ...DOWN, up: -1.5, fwd: 0.6, flow: 1 }, 'in'], [-0.04, { ...DOWN, up: -1.6, fwd: 0.6, flow: 1, gone: 0.2, glow: 0.8 }],
      [0.34, { ...REAR, up: 0.1, gone: 0.9, flow: 1, glow: 1, ...gape(0.9) }, 'out'], [0.62, { neck1: [0.1, 0, 0], gone: 1, ...gape(0.4) }, 'io'], [1.1, null, 'io'],
    ],
  },
  // All of it round in a ring; and then tighter.
  coilcrush: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.4, { neck1: [-0.1, 0.3, 0], neck2: [-0.1, 0.3, 0], coil: 0.9, flow: 1, ...gape(0.2) }, 'io'], [-0.14, { ...REAR, coil: 1, flow: 1, up: 0.2, ...gape(0.7) }, 'out'],
      [0.02, { neck1: [0.5, 0, 0], neck2: [0.2, 0, 0], coil: 1, sq: 0.5, up: -0.1, glow: 0.8, ...gape(0.9) }, 'in'], [0.4, { neck1: [0.3, 0, 0], coil: 0.9, sq: 0.2, ...gape(0.3) }], [1.1, null, 'io'],
    ],
  },
  // What it had for dinner.
  gravelspit: {
    wind: 1.15,
    rows: [
      [-1.15, null], [-0.55, { neck1: [-0.2, 0, 0], neck2: [-0.5, 0, 0], neck3: [-0.2, 0, 0], head: [0.5, 0, 0], sq: 0.3, glow: 0.2 }, 'io'], [-0.16, { neck1: [-0.3, 0, 0], neck2: [-0.56, 0, 0], neck3: [-0.3, 0, 0], head: [0.6, 0, 0], sq: 0.4, glow: 0.8, shake: 0.03 }, 'out'],
      [0, { neck1: [0.2, 0, 0], neck2: [0.34, 0, 0], neck3: [0.2, 0, 0], head: [-0.24, 0, 0], ...gape(1.1), fwd: 0.4, glow: 1 }, 'in'], [0.5, { neck1: [0.2, 0, 0], neck2: [0.3, 0, 0], neck3: [0.2, 0, 0], head: [-0.24, 0, 0], ...gape(0.9), fwd: 0.3, shake: 0.03, glow: 0.6 }], [1.05, null, 'io'],
    ],
  },
  // It goes down, and it is the floor that comes up.
  understone: {
    wind: 1.45,
    rows: [
      [-1.45, null], [-1, { ...REAR, ...gape(0.6) }, 'io'], [-0.66, { ...DOWN, neck1: [0.8, 0, 0], up: -0.6, fwd: 0.3, ...gape(0.3) }, 'in'], [-0.4, { ...DOWN, up: -1.9, fwd: 0.4, flow: 1 }, 'in'], [0.1, { ...DOWN, up: -1.9, fwd: 0.4, flow: 1 }],
      [0.5, { ...REAR, up: 0.1, ...gape(0.9), glow: 0.6 }, 'out'], [1.15, null, 'io'],
    ],
  },
};
const habits = [
  ['tastes', [[0.3, null], [0.9, { neck1: [0.3, 0.3, 0], neck2: [0.5, 0, 0], neck3: [0.3, 0, 0], ...gape(0.3) }, 'io'], [1.6, { neck1: [0.3, -0.3, 0], neck2: [0.5, 0, 0], neck3: [0.3, 0, 0], ...gape(0.1) }, 'io'], [2.4, null, 'io']]],
  ['yawns', [[0.3, null], [1.1, { neck2: [-0.4, 0, 0], neck3: [-0.3, 0, 0], ...gape(1), glow: 0.4 }, 'io'], [1.7, { neck2: [-0.4, 0, 0], neck3: [-0.3, 0, 0], ...gape(1.1), shake: 0.01, glow: 0.4 }], [2.3, { neck2: [0.1, 0, 0], ...gape(0) }, 'in'], [2.9, null, 'io']]],
];

export const SPEC = {
  U: 0.05, K: 1.8, joints, pieces, paint, bounds: [-20, 20, 0, 52, -8, 40],
  ropes: [{ joints: Array.from({ length: SEGS }, (_, i) => `seg${i}`), from: ['body', [0, -0.6, -5]], len: LEN, high: Array.from({ length: SEGS + 1 }, (_, i) => thick(i / SEGS) * 0.86), wave: 5, n: 1.3, rate: 0.9, bend: 0.42, ring: 34, up: 1 }],
  chains: [{ joints: ['neck1', 'neck2', 'neck3'], sway: 0.07, rate: 0.9, lag: 0.8, lift: 0.05, stiff: 40, turn: 0.3 }],
  gait: { drift: 0.03, sway: 1 },
  neck: [['neck1', 0.3], ['neck2', 0.3], ['head', 0.5]],
  stand: gape(0.02), hunt: { neck1: [0.14, 0, 0], ...gape(0.3) },
  moves, habits,
  dies: {
    gone: 3, falls: 0.8,
    rows: [
      [0, null], [0.5, { ...REAR, ...gape(1.2), glow: 1.2, shake: 0.05, flow: 2 }, 'out'], [0.9, { ...REAR, neck1: [-0.3, 0, 0.3], ...gape(1), glow: 0.9, shake: 0.06, flow: 2 }], [1.3, { neck1: [0.8, 0.2, 0.3], neck2: [0.66, 0, 0], neck3: [0.1, 0, 0], head: [-0.1, 0, 0.3], ...gape(0.8), up: -0.06, glow: 0.2 }, 'in'],
      [1.44, { neck1: [0.74, 0.2, 0.3], neck2: [0.62, 0, 0], neck3: [0.1, 0, 0], head: [-0.1, 0, 0.3], ...gape(0.7), up: -0.04 }, 'out'], [3, { neck1: [0.8, 0.2, 0.3], neck2: [0.66, 0, 0], neck3: [0.12, 0, 0], head: [-0.1, 0, 0.3], ...gape(0.5), up: -0.06, glow: -0.25 }, 'io'],
    ],
    balls: [['head', 0, 0, 3, 5.4], ['neck2', 0, 4, 1, 4.6]],
  },
  strikers: [['jawU', 'claw'], ['jawD', 'claw']],
};

/* ------------------------------------------------------------ what the hall sees of it ------------------------------------------------------------ */
export default puppetBoss('veinworm', SPEC, {
  look: L, rageText: 'The whole seam is moving!', height: 2.5, flare: [0.5, 0.4, 0.7],
  tones: { swallow: [70, 0.9, 'sawtooth'], seamburst: [50, 1, 'sawtooth'], coilcrush: [90, 0.8, 'triangle'], gravelspit: [120, 0.8, 'sawtooth'], understone: [46, 1.2, 'sawtooth'] },
  live(m, i) {
    const under = (i.wind === 'understone' || i.wind === 'seamburst') && i.at < -0.1;
    if (under) for (const { R } of monsterEvents(m, 'digs', 26)) { const p = i.point(1 * (R() - 0.3), 0.1, (R() - 0.5) * 1.4); m.game.fx.emit?.(p.x, p.y, p.z, (R() - 0.5) * 4, 3 + 3 * R(), (R() - 0.5) * 4, L.chips[(R() * 4) | 0], 0.1 + 0.1 * R(), 0.9, 11, 2); }
    if (i.wind === 'gravelspit') gather(m, LIT, i.head(), { rate: 16, r: 2 });
    if (i.wind === 'swallow') gather(m, L, i.head(), { rate: 22, r: 3.4, size: 0.13 });
  },
  strikes: {
    swallow(m, { g, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1 });
      ringOf(g, GLASSY, q.x, q.y, q.z, q.r, 1, { secs: 0.2, n: 9, k: 0.35 });
      later(g, 0.1, () => { thud(g, 40, 160, 0.3); sfx(1600, 0.1, 'square', 0.06, -1100); });
      shake(0.8);
    },
    seamburst(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 0, s.l, s.w, { secs: 0.34, k: 0.8 });
      for (let n = 0; n < 8; n++) later(g, 0.04 * n, () => { const d = 2 + n * 2.7, a = (n % 2 ? 1 : -1) * 0.9; boom(g, n % 2 ? LIT : GLASSY, x + sin(yaw) * d + cos(yaw) * a, y, z + cos(yaw) * d - sin(yaw) * a, 1.5, { k: 0.5, crack: false, light: 1 }); });
      thud(g, 34, 110, 0.3);
      sfx(60, 0.7, 'sawtooth', 0.16, 90);
      shake(0.9);
    },
    coilcrush(m, { g, s, x, y, z, sfx, shake }) {
      ringOf(g, L, x, y, z, s.r, 1.5, { secs: 0.22, n: 12, k: 0.6 });
      later(g, 0.12, () => boom(g, LIT, x, y, z, s.r * 0.7, { k: 0.7 }));
      thud(g, 44, 150, 0.26);
      shake(0.7);
    },
    gravelspit(m, { g, s, x, y, z, lines, head, sfx, shake }) {
      const h = head();
      lines.forEach((a, n) => later(g, 0.03 * n, () => {
        beam(g, GLASSY, h, { x: x + sin(a) * s.l, y: y + 0.4, z: z + cos(a) * s.l }, 0.4, 0.24);
        lane(g, L, x, y, z, a, 2, s.l, s.w, { secs: 0.24, k: 0.45, tear: false });
        scatter(g, x + sin(a) * 4, y + 1.4, z + cos(a) * 4, L.chips, 10, 9, 0.16, 0.8, 10, 2);
      }));
      sfx(190, 0.5, 'sawtooth', 0.14, -120);
      shake(0.5);
    },
    understone(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('understone', x, z, yaw).forEach((q, n) => later(g, 0.03 * n, () => {
        boom(g, L, q.x, y, q.z, s.r, { k: 0.8 });
        for (let j = 0; j < 4; j++) { const a = j * 1.6 + n, r = j ? s.r * 0.45 : 0; g.vfx.prism?.(q.x + cos(a) * r, y, q.z + sin(a) * r, { w: 0.5, h: j ? 2 : 3.4, color: GLASSY.hue, core: GLASSY.hi, rise: 0.06, hold: 0.24, fall: 0.4, taper: 0.1 }); }
        sfx(80 + n * 9, 0.3, 'sawtooth', 0.1, 40);
      }));
      thud(g, 32, 90, 0.3);
      shake(0.8);
    },
  },
});
