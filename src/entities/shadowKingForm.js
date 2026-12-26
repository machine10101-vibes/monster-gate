import { clamp01, ell, horn, less, links, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { cloth, cut, foreArm, lit, shin, thigh, upperArm } from './manForm.js';
import { GLOW } from './piratePaint.js';
import { edged, gauntlet, joinKnight, keeled, KNIGHT_BONES, lapped, plate, solid, steel } from './plateForm.js';

/**
 * The Shadow King, carved in pieces over the kit's man: a king's armour with nobody in it. The breast of it stands open on violet
 * light; under that there is no waist, only a twist of the dark; and the dark shows wherever two plates do not meet. He is tall and
 * narrow, with a long blank mask for a face and nine black spikes behind it like the sun in eclipse, and a raven's wing in black iron on
 * either shoulder. The hands that hold the cloak on him are those of the king before him, whose crown hangs from his belt. In his
 * fist is Duskreaver, split down its length by the same light (the hunters' own is `nightfallVoxels` in src/entities/weaponsThrone.js).
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
const TAU = PI * 2;
const K = 2.05;
const FINE = 2.7;
/** Taller than his Marshal and not so broad, and long in the arm and the shin. */
export const KING_BONES = { ...KNIGHT_BONES, hip: 26.6, waist: 1.5, neck: [0, 15.4, 1.2], shoulder: [9.2, 12.4, -0.2], arm: 9.8, grip: 11, wrist: 9.4, leg: [3.7, 0, 0], thigh: 12.2, shin: 11.6 };

/* ------------------------------------------------------------ what he is made of ------------------------------------------------------------ */

const NIGHT = [0x07060a, 0x0e0c13, 0x171420, 0x231e2e, 0x332c42, 0x4c4461, 0x786d95, 0xb9abda];
const RIM = [0x2c263a, 0x4a4062, 0x6f638e, 0x978bb9, 0xc0b4e0, 0xe9e2fc];
export const VIOLET = [0x35108a, 0x5c22c8, 0x8c40f4, 0xb274ff, 0xd9b4ff, 0xf8f0ff].map((c) => c | GLOW);
const DARK = [0x050408, 0x0a0810, 0x110d19, 0x1a1426, 0x261d38];
const ASH = [0x141216, 0x2e2b30, 0x4c484a, 0x716b69, 0x9a928b, 0xcac0b4];
const GOLD = [0x2a1a07, 0x573a10, 0x8c641f, 0xbc9038, 0xe4c064, 0xfde9a8];
const SHROUD = [0x08060c, 0x110d18, 0x1c1626, 0x2a2238, 0x3a304c];
const SKIRT = [0x0e0818, 0x1a0e2c, 0x2a1846, 0x3c2462, 0x523482];
const LINING = [0x130a22, 0x200f38, 0x321852, 0x48246e];

const night = (q, more = 0) => steel(NIGHT, q, more);
const rim = (q, more = 0) => steel(RIM, q, more);
const edge = (q, w = 0.5) => edged(q, night, rim, w);
/** Violet light, `k` 0 at its heart and 1 where the dark begins. */
const violet = (k, more = 0) => VIOLET[max(0, min(5, floor((1 - k) * 5.4 + more)))];
/** The dark he is filled with, a thread of the light in it here and there. */
const dark = (q) => {
  const w = vnoise(q.x * 0.34, q.y * 0.26 + 0.3 * sin(q.x), q.z * 0.34, 51);
  return abs(w - 0.5) < 0.035 ? VIOLET[1] : DARK[max(0, min(4, floor((lit(q, 0, { base: 0.4, top: 0.3, front: 0.12, mottle: 0.2 })) * 5)))];
};
const ash = (q, more = 0) => steel(ASH, q, more + 0.1);

const part = (v) => v - floor(v);
/**
 * A long blade like a feather, through `pts`: `wide` half across, lying the way `side` points, `th` thick along its quill, and its
 * edges cut into `n` barbs. `edge` is how far in from its rim a point is, `along` how far out along it.
 */
function feather(tag, pts, wide, th, side, { n = 4, from = 0.3, barb = 0.12, root = 0.6, pow = 1.7 } = {}) {
  let total = 0;
  const seg = pts.slice(1).map((b, i) => {
    const a = pts[i];
    const len = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const T = b.map((v, j) => (v - a[j]) / len);
    const dot = side[0] * T[0] + side[1] * T[1] + side[2] * T[2];
    const w = side.map((v, j) => v - T[j] * dot);
    const l = hypot(...w);
    const W = w.map((v) => v / l);
    const s = { a, len, T, W, N: [T[1] * W[2] - T[2] * W[1], T[2] * W[0] - T[0] * W[2], T[0] * W[1] - T[1] * W[0]], from: total };
    total += len;
    return s;
  });
  const o = { t: 0, u: 0, d: 0, w: 0 };
  const find = (x, y, z) => {
    let best = 1e9;
    for (const s of seg) {
      const [px, py, pz] = [x - s.a[0], y - s.a[1], z - s.a[2]];
      const f = px * s.T[0] + py * s.T[1] + pz * s.T[2];
      const k = max(0, min(s.len, f));
      const over = abs(f - k);
      const u = px * s.W[0] + py * s.W[1] + pz * s.W[2];
      const v = px * s.N[0] + py * s.N[1] + pz * s.N[2];
      const far = u * u + v * v * 4 + over * over * 4;
      if (far >= best) continue;
      best = far;
      const t = (s.from + k) / total;
      const w = wide * (t < from ? root + (1 - root) * sin((t / from) * PI * 0.5) : (1 - ((t - from) / (1 - from)) ** pow)) * (1 - barb * part(t * n)) + 0.12;
      o.t = t;
      o.u = u;
      o.w = w;
      o.d = max((abs(u) - w) * 0.85, abs(v) - 0.26 - th * max(0, 1 - abs(u) / w), over);
    }
    return o;
  };
  return { tag, hard: true, d: (x, y, z) => find(x, y, z).d, along: (x, y, z) => find(x, y, z).t, edge: (x, y, z) => { const f = find(x, y, z); return f.w - abs(f.u); }, off: (x, y, z) => abs(find(x, y, z).u) };
}
/** Black, its rim bright and its quill a line of light down it. */
const plumed = (q) => {
  const e = q.shape.edge(q.x, q.y, q.z);
  const t = q.shape.along(q.x, q.y, q.z);
  if (e < 0.5) return rim(q, -0.42 + 0.5 * t);
  return night(q, (q.shape.off(q.x, q.y, q.z) < 0.3 ? 0.1 : -0.16) - 0.06 * (1 - t));
};

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const ROWS = [[1, 0, 0, 5.2, 4.3, 4], [5, 0, 0, 7, 6, 4.8], [8.6, 0, 0, 8.4, 6.9, 5.4], [11.4, 0, -0.1, 8.4, 6.2, 5.5], [13.6, 0, -0.3, 6.4, 4.6, 4.8], [15.2, 0, -0.4, 4.2, 3.2, 3.7]];
const BREAST = loft('iron', 'y', ROWS);
const front = (x, y) => {
  let i = 0;
  while (i < ROWS.length - 2 && y > ROWS[i + 1][0]) i++;
  const [a, b] = [ROWS[i], ROWS[i + 1]];
  const k = clamp01((y - a[0]) / (b[0] - a[0]));
  return (a[4] + (b[4] - a[4]) * k) * sqrt(max(0, 1 - (x / (a[3] + (b[3] - a[3]) * k)) ** 2));
};
/** How far open his breast is at that height, to either side; each plate reaches over the light in four claws. */
const open = (x, y) => {
  const v = y + abs(x) * 0.5;
  const k = clamp01((y - 1.6) / 11.4);
  return (2.9 * sin(PI * k ** 0.8) ** 0.6 + 0.2) - 1.75 * max(0, 1 - abs(part((v - 2.1) / 2.7) - 0.5) / 0.3) * ramp01(0, 0.12, k) * (1 - ramp01(0.86, 0.96, k));
};
/** Strands of the dark wound about each other from `y0` to `y1`. */
const twist = (y0, y1, r, fat, n = 4, turn = 2.6) => Array.from({ length: n }, (_, i) => path('dark', Array.from({ length: 9 }, (_, k) => {
  const t = k / 8;
  const a = (i / n) * TAU + t * turn;
  const w = r * (1 - 0.34 * sin(PI * t));
  return [sin(a) * w * 1.15, y0 + (y1 - y0) * t, cos(a) * w * 0.92];
}), fat, fat, { hard: true }));
/** The hand of the king before him, laid over his collarbone from behind. */
const CLASP = [[[4.4, 13.7], [3.1, 12.3], [2.2, 10.9]], [[5.2, 13.2], [4.4, 10.4], [3.9, 7.8]], [[6.1, 13], [6, 9.8], [5.9, 6.8]], [[7, 13], [7.4, 10.4], [7.6, 8]]].map((on) => {
  const at = ([x, y], out) => [x, y, front(x, y) + out];
  const [a, b, c] = on;
  return path('dead', [[a[0] * 0.5 + 2.8, 14.9, 1], at(a, 2), at(b, 1.7), at([(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], 1.2), at(c, 0.3)], 0.86, 0.4, { hard: true });
});
const chest = () => ({
  K: 2.15, box: [-10, 10, -4.6, 21, -9.6, 10], blend: 0.9, core: DARK[0], skin: 1.6,
  shapes: [
    path('dark', [[0, 12, -0.4], [0, 16.6, 0.9]], 2.6, 2.2, { hard: true }),
    { tag: 'light', hard: true, d: (x, y, z) => max(BREAST.d(x, y, z) + 1.5, 4 + abs(x) * 0.3 - y, y - 13.4) },
    solid('iron', keeled(BREAST, 0.4, 5), 0.6, (x, y, z) => max((z > 0 ? 3.9 + abs(abs(x) - 3) * 0.5 : 4.8 + abs(x) * 0.14) - y, (abs(x) - 7.8) * 0.9, y - 14.2 + abs(x) * 0.08, z > 0.4 ? open(x, y) - abs(x) : -9)),
    // A high collar, whole behind and open before.
    plate('collar', loft('iron', 'y', [[12.6, 0, -0.4, 5, 4.4, 4.6], [15, 0, -0.5, 5.1, 4.8, 5.2], [20.6, 0, -1.6, 7, 6, 7]]), 0, 0.42, (x, y, z) => {
      const a = abs(atan2(x, z + 0.4));
      return max(12.8 - y, (y - 14.6 - 5.4 * ramp01(1, 2, a) + 1.1 * ramp01(2.3, 3.1, a)) * 0.8, (0.9 - a) * 3);
    }),
    pair(slab('dead', [5.2, 14.7, -0.8], [2.3, 1, 3.2], 0.9, { rot: [0.14, 0, -0.34], hard: true })),
    ...CLASP.map(pair), pair(path('dead', [[3.8, 15, -0.6], [2.6, 15, 1.8], [1.7, 14, 4.2]], 0.8, 0.45, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'dark') return dark(q);
    if (q.tag === 'light') {
      if (z < 1) return DARK[0];
      const k = abs(x) / 3.4 + 0.5 * abs(y - 7.6) / 6 + (vnoise(x * 0.7, y * 0.4, 0, 52) - 0.5) * 0.7;
      return violet(clamp01(k), 0.2);
    }
    if (q.tag === 'dead') return !q.shape.along ? ash({ ...q, crease: 0 }, -0.04) : q.crease > 0.55 ? ASH[0] : ash(q, abs(part(q.shape.along(x, y, z) * 3.4 + 0.3) - 0.5) < 0.12 ? 0.16 : -0.08);
    if (q.tag === 'collar') return q.shape.edge(x, y, z) < 0.5 ? rim(q, -0.2) : night(q, -0.1);
    if (d < -0.8) return z > 0 && abs(x) < 4 ? VIOLET[0] : NIGHT[0];
    return edge(q, 0.55);
  },
});

/** A wing on his shoulder: five black feathers fanned from straight up to out before him. */
const FAN = [
  [[[-1, 3, -2.6], [4, 7, -3.6], [8.6, 12.2, -4.8], [11.4, 19, -5.6]], 2.7], [[[0, 2.4, -1.2], [5.6, 5, -1.9], [11, 8.8, -3], [15.4, 14.4, -3.9]], 2.8],
  [[[0.6, 1.2, 0.6], [6.2, 2.4, 0.2], [11.8, 4.8, -0.7], [16.4, 8.8, -1.6]], 2.7], [[[1, -0.2, 2], [6, -0.3, 2], [10.8, 0.8, 1.4], [14.8, 3.2, 0.5]], 2.4], [[[1.2, -1.8, 3], [4.8, -3, 3.4], [8.4, -3.4, 3.1], [11.4, -2.6, 2.4]], 2],
];
const pauldron = () => ({
  K, box: [-5, 17.6, -7.4, 20, -8.6, 7.6], blend: 0.3, core: NIGHT[0],
  shapes: [
    solid('iron', keeled(ell('iron', [2.2, 0, 0], [4.3, 4.1, 4.8]), 0.4, 1.4, true), 0.4, (x, y, z) => max(-2.4 - y + abs(z) * 0.3 - max(0, x - 2) * 0.3, (-1.2 - x) * 0.9)),
    ...FAN.map(([pts, w]) => feather('wing', pts, w, 0.55, [0.5, -0.62, 0.62])),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'wing') return plumed(q);
    // Small feathers lie over the root of them, row on row.
    const v = q.y * 0.8 + 40;
    const u = q.z * 0.7 + 40 + (floor(v / 1.5) % 2) * 0.5;
    const k = part(v / 1.5) - 0.42 * (2 * part(u) - 1) ** 2;
    return k < 0.14 ? night(q, 0.02) : night(q, -0.3 + 0.12 * k);
  },
});

const upper = (side) => () => ({
  K, box: [-4.4, 4.4, -11.4, 3.4, -4.2, 4.2], blend: 0.8, core: DARK[0],
  shapes: [
    ...upperArm('dark', side, 0.86).map((s) => ({ ...s, d: (x, y, z) => s.d(x, y * 0.88, z) })),
    solid('iron', keeled(loft('iron', 'y', [[-9.4, 0, 0, 2.1, 2.3, 2.3], [-6, side * 0.2, 0, 2.7, 2.8, 2.8], [-1, side * 0.3, 0, 2.9, 3, 3]]), 0.4, 1.2, true), 0.42, (x, y, z) => max(-8.2 - y + abs(z) * 0.7, y + 1.4, (-x * side - 1.2) * 0.9)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'dark' ? dark(q) : edge(q, 0.45)),
});
const lower = (side) => () => ({
  K, box: [-6, 6, -11, 10.6, -11.6, 4.4], blend: 0.8, core: DARK[0],
  shapes: [
    ...foreArm('dark', 0.88).map((s) => ({ ...s, d: (x, y, z) => s.d(x, y * 0.84, z) })),
    solid('iron', keeled(loft('iron', 'y', [[-9.8, 0, 0, 2.5, 2.6, 2.6], [-8.6, 0, 0, 1.8, 1.9, 1.9], [-5.8, 0, 0, 2.2, 2.3, 2.4], [-2.4, 0, 0, 2.9, 2.9, 3.1], [0.4, 0, 0, 3.3, 3, 3.5]]), 0.5, 1.2, true), 0.42, (x, y, z) => max(-9.4 - y + abs(z) * 0.2, y + 1.2 - max(0, -z) * 0.5)),
    solid('iron', ell('iron', [0, 0.4, -0.7], [2.9, 2.6, 2.6]), 0.4, (x, y, z) => z - 0.2),
    // Two feathers up and back from his elbow.
    feather('wing', [[side * 0.4, -3.4, -2.6], [side * 1, 0.6, -5], [side * 1.6, 4.8, -7.6], [side * 2, 9.8, -10.4]], 1.7, 0.5, [0.75 * side, 0.3, -0.5], { n: 4 }),
    feather('wing', [[side * 1.4, -6, -1.4], [side * 2.4, -2.8, -3.4], [side * 3.4, 1.4, -5.6]], 1.25, 0.45, [0.75 * side, 0.3, -0.5], { n: 3 }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'dark' ? dark(q) : q.tag === 'wing' ? plumed(q) : edge(q, 0.45)),
});

/** His left hand is empty, and long: four claws and a thumb, half shut on something that is not there. */
const claws = () => {
  const bones = [-1.5, -0.5, 0.5, 1.45].map((z, i) => {
    const l = [0.9, 1.06, 1, 0.82][i];
    return path('finger', [[0, -1.6, z], [-0.5, -1.6 - 2.3 * l, z * 1.5], [0.4, -1.6 - 4.2 * l, z * 1.8], [2.1, -1.6 - 5.8 * l, z * 1.9]], 0.62, 0.2, { hard: true, pow: 1.5 });
  });
  return [
    path('hand', [[0, 1.8, 0], [0, 0.2, 0]], 1.2, 1.4), slab('hand', [0, -0.5, 0], [0.85, 1.6, 1.9], 0.5), ...bones,
    path('finger', [[0.1, 0.2, 1.5], [0.6, -1.4, 3], [1.5, -3, 3.4], [2.7, -4.3, 2.9]], 0.62, 0.2, { hard: true, pow: 1.5 }),
    cut({ ...loft('cuff', 'y', [[0.9, 0, 0, 1.8, 1.8, 1.8], [2.4, 0, 0, 2, 2.1, 2.1], [3.8, 0, 0, 2.6, 2.7, 2.8]]), hard: true }, (x, y) => max(0.9 - y, y - 3.7)),
  ];
};
const hand = (side) => () => ({
  K: FINE, box: [-4.4, 4.4, -8.6, 4, -4, 4.4], blend: 0.4, core: NIGHT[0], shapes: side > 0 ? gauntlet(1, 1.2, 1.1) : claws(),
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cuff') return q.y > 3.1 ? rim(q) : night(q);
    if (q.tag === 'spike') return rim(q, 0.1);
    if (q.tag !== 'finger') return night(q, 0.04);
    if (side > 0) return night(q, floor((q.y + q.x * 0.6) * 1.4 + 40) % 2 ? 0.14 : -0.1);
    const t = q.shape.along(q.x, q.y, q.z);
    return t > 0.66 ? rim(q, 0.1 + 0.3 * t) : night(q, abs(t - 0.36) < 0.05 ? 0.3 : 0.04);
  },
});

const hips = () => ({
  K, box: [-8, 8, -8.6, 3.4, -6.6, 7.8], blend: 0.8, core: DARK[0], skin: 1.2,
  shapes: [
    loft('dark', 'y', [[-5, 0, 0, 4.6, 3.2, 3.4], [-1.6, 0, 0, 5.2, 3.6, 3.7], [0.6, 0, 0, 4.4, 3.4, 3.3]]),
    lapped(loft('lame', 'y', [[-4.6, 0, 0, 7, 5, 4.9], [-1.6, 0, 0, 6.1, 4.5, 4.4], [0.8, 0, 0, 5.2, 4, 3.9]], { hard: true }), 1.8, 0.5, { from: -4.6, dip: 0.2 }),
    loft('belt', 'y', [[-0.1, 0, 0, 6, 4.8, 4.5], [1.9, 0, 0, 5.7, 4.6, 4.3]], { hard: true }),
    // An eye of the light for a buckle, in black lids, and one long feather down from it.
    slab('lid', [0, 0.9, 5], [2.5, 1.7, 0.8], 0.6, { rot: [0, 0, PI / 4], hard: true }), ell('eye', [0, 0.9, 5.7], [1.5, 1.1, 0.7], { hard: true }),
    feather('wing', [[0, -0.6, 4.9], [0, -3.4, 5.7], [0, -8, 6.2]], 1.9, 0.5, [1, 0, 0], { n: 3 }),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    if (q.tag === 'dark') return dark(q);
    if (q.tag === 'wing') return plumed(q);
    if (q.tag === 'eye') return abs(x) < 0.4 ? DARK[0] : violet(hypot(x / 1.5, (y - 0.9) / 1.1));
    if (q.tag === 'lid') return hypot(x / 1.6, (y - 0.9) / 1.2) > 1 && abs(x) + abs(y - 0.9) > 2.6 ? rim(q) : NIGHT[1];
    if (q.tag === 'belt') return y > 1.4 || y < 0.4 ? rim(q, -0.1) : night(q, part(atan2(x, z) * 4) < 0.5 ? 0.12 : -0.1);
    const l = q.shape.lame(x, y, z);
    return y < -4.5 ? 0 : l < 0.22 ? rim(q, -0.12) : night(q, l > 0.8 ? -0.2 : 0);
  },
});

/** All the waist he has: the dark, going round and round, and the light in the middle of it. */
const waist = () => ({
  K, box: [-4.8, 4.8, -1.2, 8, -4.6, 4.6], blend: 0.1, core: DARK[0], shapes: [...twist(-1, 7.6, 2.9, 1.05, 4, 3.4), path('light', [[0, -1, 0], [0, 7.6, 0]], 1.9, 1.9, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'light' ? violet(0.45 + 0.4 * (vnoise(q.x, q.y * 0.6, q.z, 59) - 0.5)) : dark(q)),
});

/** Over either thigh three long feathers hang. */
const tasset = () => ({
  K, box: [-4.6, 7.4, -17.4, 2.4, -5.4, 7.4], blend: 0.3, core: NIGHT[0],
  shapes: [
    feather('wing', [[2.6, 0.6, -1.6], [4.1, -4.6, -2.4], [4.6, -10, -2.9], [4.2, -14.4, -3.2]], 2.3, 0.5, [0.25, 0, -1], { n: 5 }), feather('wing', [[2.4, 1, 1.4], [4.2, -5, 2], [4.7, -11, 2.2], [4.2, -16.6, 2]], 2.4, 0.5, [0.45, 0, -1], { n: 6 }),
    feather('wing', [[0.6, 0.8, 3.4], [1.6, -4.4, 4.9], [2, -9.4, 5.4], [1.9, -13.6, 5.2]], 2.3, 0.5, [1, 0, -0.3], { n: 5 }),
    ell('iron', [1.8, 0, 1.2], [2.8, 1.8, 3.4], { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wing' ? plumed(q) : night(q)),
});

/** What the hem of his cloth comes apart into: how far (u, up) is outside what is left there, `deep` how high it begins. */
const wisps = (u, up, deep, s) => (up > deep ? -9 : (0.94 - 0.94 * clamp01(up / deep) ** 0.75 - vnoise(u * 0.62 + s, up * 0.24 + s * 3, 0, 54) * 1.02 + 0.02) * 3.2);
const shroud = (q, fold, up, deep, ramp = SHROUD) => {
  if (up < deep && abs(vnoise(q.x * 0.5, up * 0.3, 0, 55) - 0.5) < 0.022 + 0.03 * (1 - up / deep)) return VIOLET[up < deep * 0.5 ? 2 : 1];
  return cloth(ramp, q, fold * 0.18 + 0.02 - 0.2 * (1 - clamp01(up / deep)), { base: 0.46 });
};
/** A skirt of the same stuff as his cloak: open before him, long behind. */
const skirts = () => {
  const LOW = -23;
  const at = (x, z) => atan2(x, z);
  const R = (y) => [5.3 - y * 0.12, 4.5 - y * 0.13];
  const fold = (a, y) => cos(a * 9) * (0.3 + 0.7 * ramp01(-1, -14, y));
  return {
    K: 1.95, box: [-9.6, 9.6, -23.6, 1, -9.6, 9.6], blend: 0.2, core: DARK[1],
    shapes: [{ tag: 'skirt', hard: true, d: (x, y, z) => {
      const [rx, rz] = R(y);
      const a = at(x / rx, z / rz);
      const r = hypot(x / rx, z / rz) - 1 - 0.09 * fold(a, y);
      const gape = 0.16 + 0.42 * ramp01(-2, -16, y);
      return max(abs(r) * min(rx, rz) - 0.42, y - 0.8, (gape - abs(a)) * 5, wisps(a * 7, y - LOW, 12, 3), LOW - y);
    } }],
    paint(q) {
      if (q.d > 0) return 0;
      const [rx, rz] = R(q.y);
      const a = at(q.x / rx, q.z / rz);
      const f = fold(a, q.y);
      if (hypot(q.x / rx, q.z / rz) < 1 + 0.09 * f) return toneAt(LINING, lit(q, f * -0.16));
      return shroud({ ...q, x: a * 7 }, f, q.y - LOW, 12, SKIRT);
    },
  };
};

const cuisse = (side) => () => ({
  K, box: [-4.2, 4.2, -14, 3, -4.2, 4.6], blend: 0.8, core: DARK[0],
  shapes: [
    ...thigh('dark', side, 0.92).map((s) => ({ ...s, d: (x, y, z) => s.d(x, y * 0.95, z) })),
    solid('iron', keeled(lapped(loft('iron', 'y', [[-12, 0, 0.1, 2.3, 2.6, 2.3], [-8, side * 0.05, 0.1, 2.7, 3, 2.7], [-4, side * 0.15, 0.1, 3.1, 3.4, 3], [0, side * 0.1, 0, 3.3, 3.5, 3.4]]), 4, 0.35, { from: -12, dip: 0.5 }), 0.6, 1.3), 0.4, (x, y, z) => max(-11.4 - y - abs(x) * 0.3, y + 0.4, (-1.2 - z) * 0.9)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'dark' ? dark(q) : edge(q, 0.45)),
});
const greave = (side) => () => ({
  K, box: [-4.8, 4.8, -12.4, 9.4, -4.8, 8.6], blend: 0.7, core: DARK[0],
  shapes: [
    ...shin('dark', 0.92).map((s) => ({ ...s, d: (x, y, z) => s.d(x, y * 0.92, z) })),
    solid('iron', keeled(loft('iron', 'y', [[-11.6, 0, 0, 2.2, 2.6, 2.4], [-9.8, 0, 0, 1.8, 2.1, 2.1], [-7, 0, 0, 2.1, 2.4, 2.6], [-3.6, 0, -0.1, 2.7, 2.9, 3.2], [-1, 0, 0, 2.9, 3.2, 2.8], [1, 0, 0, 2.9, 3.4, 2.7]]), 1, 1.3), 0.42, (x, y, z) => max(-11.4 - y + abs(x) * 0.2, y - (z > 0 ? 0.2 - abs(x) * 0.8 : -2))),
    solid('iron', keeled(ell('iron', [0, 0.5, 0.9], [2.7, 2.7, 2.7]), 0.5, 1.2), 0.42, (x, y, z) => -0.2 - z),
    // A feather stands up off his knee.
    feather('wing', [[0, -1.6, 3.6], [0, 1.8, 4.7], [0, 5, 5.6], [0, 8.6, 6.2]], 1.9, 0.5, [1, 0, 0], { n: 3 }),
    feather('wing', [[side * 2, -4, -0.6], [side * 3, -0.4, -1.6], [side * 3.8, 3.8, -3]], 1.2, 0.45, [0.3 * side, 0.2, -1], { n: 3 }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wing' ? plumed(q) : q.tag === 'dark' ? dark(q) : edge(q, 0.45)),
});
/** Long in the toe, and pointed. */
const sabaton = (side) => () => ({
  K, box: [-3.4, 3.4, -2.8, 3.2, -4.4, 10.4], blend: 0.6, core: NIGHT[0],
  shapes: [
    lapped(loft('iron', 'z', [[-2.8, 0, -0.8, 1.2, 1.7, 1.8], [-1.4, 0, -0.5, 1.8, 2.3, 2.2], [1, side * 0.1, -0.8, 2, 2.1, 1.9], [4, side * 0.15, -1.2, 1.9, 1.4, 1.5], [7, side * 0.1, -1.7, 1, 0.9, 1], [9.4, 0, -1.8, 0.3, 0.5, 0.7]], { hard: true }), 1.75, 0.35, { axis: 'z', from: 9.4, dip: 0.4 }),
    loft('iron', 'y', [[-1.6, 0, 0, 1.8, 1.9, 2], [1.4, 0, 0, 1.7, 1.9, 2], [2.8, 0, 0, 2.1, 2.3, 2.2]], { hard: true }),
    slab('sole', [side * 0.1, -2.5, 1.4], [1.8, 0.3, 4.2], 0.25), horn('spike', [0, -0.6, -2.3], [0, 0.3, -1], 2.2, 0.6),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'spike') return rim(q);
    if (q.tag === 'sole') return NIGHT[0];
    if (!q.shape.lame) return q.y > 2.1 ? rim(q, -0.06) : night(q);
    const l = q.shape.lame(q.x, q.y, q.z);
    return l > 0.8 ? rim(q, -0.12) : night(q, l < 0.16 ? -0.22 : 0);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** How far (x, y) of the mask is from the slit of an eye, below zero inside it: long, and drawn up at its outer end. */
const slit = (x, y) => { const u = (abs(x) - 1.85) / 1.5; return max(abs(y - 4 - u * 0.66) - 0.62 * sqrt(max(0, 1 - u * u)), (abs(u) - 1) * 1.4); };
const head = () => {
  const skull = loft('iron', 'y', [[-2.4, 0, 0.8, 1.7, 2.2, 2.4], [0, 0, 0.2, 3, 3.3, 3.6], [3, 0, 0, 3.8, 3.9, 4.2], [6.4, 0, -0.2, 3.9, 3.9, 4.4], [9.4, 0, -0.8, 2.9, 2.8, 3.6], [11.6, 0, -1.4, 1, 1, 1.7]]);
  const mask = keeled(loft('mask', 'y', [[-4.4, 0, 1.6, 0.8, 2, 1], [-2, 0, 0.8, 2, 3, 2], [1, 0, 0.3, 3.2, 3.9, 3], [4, 0, 0, 3.8, 4.4, 3], [7, 0, -0.2, 3.7, 4.2, 3], [10, 0, -0.8, 2.6, 3, 3], [12.4, 0, -1.4, 1, 1.4, 2]]), 0.7, 1.5);
  // An almond, its points at his chin and high on his brow.
  const almond = (x, y) => abs(x) - 3.25 * sqrt(max(0, 1 - ((y - 3.8) / 8.4) ** 2)) ** 1.15;
  return {
    K: FINE, box: [-5.4, 5.4, -5, 13.2, -6.6, 6.8], blend: 0.5, core: NIGHT[0], skin: 1.6,
    shapes: [
      less(skull, ell('hollow', [0, -3, -0.4], [2.6, 2.6, 2.8])),
      solid('mask', mask, 0.5, (x, y, z) => max(almond(x, y), 0.4 - z)),
      // Its brow frowns, and a ridge goes back over the helm from it.
      pair(path('brow', [[0.2, 4.6, 5.1], [1.6, 5.4, 4.9], [3.1, 6.6, 3.5]], 0.5, 0.36, { hard: true })),
      path('crest', [[0, 9.6, 2.8], [0, 12, 0.2], [0, 11.4, -3.2], [0, 7.4, -5.2]], 0.6, 0.5, { hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'crest') return rim(q, -0.04);
      const e = slit(x, y);
      if (z > 1 && e < 0) return d > -0.4 && q.tag !== 'iron' ? 0 : VIOLET[e < -0.2 ? 5 : 4];
      if (q.tag === 'brow') return night(q, -0.1);
      if (q.tag === 'mask') {
        if (e < 0.5) return NIGHT[0];
        const a = -almond(x, y);
        if (a < 0.42) return rim(q, -0.1);
        // Its ridge is bright, and its cheeks are hollow.
        return night(q, abs(x) < 0.3 ? 0.44 : a < 0.9 ? -0.26 : 0.1 - 0.34 * clamp01(1 - hypot((abs(x) - 2.1) / 1.1, (y - 0.9) / 2.2)));
      }
      return night(q, part(y / 2.6 + abs(x) * 0.1) < 0.14 ? -0.2 : -0.06);
    },
  };
};

/** The black sun behind it: a ring, bright along the inside, and nine spikes, the longest straight up. */
export const SUN_AT = [0, 5, -4.4];
const RAYS = [[0, 19.6, 1.75], [0.42, 16.6, 1.6], [0.84, 14.8, 1.5], [1.26, 13, 1.4], [1.7, 11.6, 1.3]].flatMap(([a, r, w]) => (a ? [[a, r, w], [-a, r, w]] : [[a, r, w]]));
const sun = () => ({
  K: 2.3, box: [-15, 15, -7.8, 20.4, -2.6, 2], blend: 0.2, core: NIGHT[0],
  shapes: [
    { tag: 'ring', hard: true, d: (x, y, z) => max(abs(hypot(x, y) - 6.3) - 0.95, abs(z) - 0.62) },
    ...RAYS.map(([a, r, w]) => feather('ray', [[sin(a) * 5.8, cos(a) * 5.8, 0], [sin(a) * (r * 0.6 + 2), cos(a) * (r * 0.6 + 2), -0.3], [sin(a) * r, cos(a) * r, -1.1]], w, 0.55, [cos(a), -sin(a), 0], { n: 1, barb: 0, from: 0.24, root: 0.55, pow: 1.15 })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const r = hypot(q.x, q.y);
    if (q.tag === 'ring') return r < 5.95 ? VIOLET[r < 5.65 ? 4 : 3] : r > 6.9 ? rim(q) : night(q);
    const t = q.shape.along(q.x, q.y, q.z);
    const off = q.shape.off(q.x, q.y, q.z);
    if (off < 0.42 * (1 - t / 0.62)) return VIOLET[t < 0.25 ? 3 : 2];
    return q.shape.edge(q.x, q.y, q.z) < 0.44 ? rim(q, 0.1) : night(q, 0.02);
  },
});

/* ------------------------------------------------------------ what hangs on him ------------------------------------------------------------ */

export const CLOAK_AT = [0, 14.2, -5.4];
/** The mark on his cloak, at (u, v) from its middle: a black sun with nine rays. Above 0 where it is lit, by how brightly. */
const eclipse = (u, v) => {
  const r = hypot(u, v);
  if (r < 2.7) return -1;
  if (r < 3.5) return 2;
  const a = part((atan2(u, v) / TAU) * 9 + 0.5) - 0.5;
  const t = (r - 4) / 5;
  return t > 0 && t < 1 && abs(a) * r * 0.7 < 0.85 * (1 - t) + 0.16 ? 1 : 0;
};
const cloak = () => {
  const LOW = -38.6;
  const half = (y) => 7 + 7 * ramp01(1, LOW, y);
  const fold = (x, y) => cos(x * 0.86 + 0.8 * vnoise(y * 0.07, 0, 0, 5)) * (0.25 + 0.75 * ramp01(-3, -26, y)) * (0.25 + 0.75 * ramp01(8, 12, hypot(x, y + 14.4)));
  const back = (x, y) => -1.4 - 3.4 * ramp01(-2, LOW, y) + (x / half(y)) ** 2 * (5.4 - 2 * ramp01(0, LOW, y)) + 0.8 * fold(x, y);
  const hem = (x) => LOW + (x / 13) ** 2 * 5;
  return {
    K: 1.9, box: [-14.6, 14.6, -39, 2.6, -7, 6.4], blend: 0.2, core: DARK[1],
    shapes: [{ tag: 'cloak', hard: true, d: (x, y, z) => max(abs(z - back(x, y)) - 0.56, (abs(x) - half(y) + 1.4 * vnoise(y * 0.5, x > 0 ? 3 : 9, 0, 6)) * 0.8, y - 1.8 + (x / 7) ** 2 * 1.4, wisps(x, y - hem(x), 15, 0), hem(x) - y) }],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      const f = fold(x, y);
      if (z > back(x, y)) return toneAt(LINING, lit(q, f * -0.16 - 0.2 * (1 - clamp01((y - hem(x)) / 10))));
      const b = eclipse(x, y + 14.4);
      if (b < 0) return DARK[0];
      if (b) return VIOLET[b > 1 ? 3 : 2];
      return shroud(q, -f, y - hem(x), 15);
    },
  };
};

/** The crown of the king before him, on a chain at his left hip. */
export const RELIC_AT = [-6.8, 0.6, 7];
const relic = () => {
  const [Y, R] = [-7.6, 3.3];
  const tilt = 0.42;
  const to = (x, y, z) => { const v = y - Y; return [x * cos(tilt) - v * sin(tilt), x * sin(tilt) + v * cos(tilt), z]; };
  const set = (s) => ({ ...s, hard: true, d: (x, y, z) => s.d(...to(x, y, z)) });
  const points = [0, 1, 2, 3, 4].map((i) => (i * TAU) / 6 + 0.5);
  return {
    K: 2.4, box: [-5.6, 5.6, -12.6, 1.4, -5, 5], blend: 0.2, core: GOLD[0],
    shapes: [
      ...links('chain', [0, 0.4, 0], [0.6, -5.4, 0], 0, 0.72),
      // One of its six points is gone, and the band is broken there.
      set({ tag: 'band', d: (x, y, z) => { const a = atan2(x, z); const gone = abs(part((a + 0.75 + TAU) / TAU - 0.02) - 0.5) - 0.045; return max(abs(hypot(x, z) - R) - 0.5, abs(y) - 1.1, -gone * 14); } }),
      ...points.map((a) => set(path('point', [[sin(a) * R, 0.6, cos(a) * R], [sin(a) * (R + 0.5), 3.6, cos(a) * (R + 0.5)]], 0.86, 0.3))),
      ...points.map((a) => set(ell('stone', [sin(a) * (R + 0.45), 0, cos(a) * (R + 0.45)], [0.62, 0.62, 0.62]))),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'chain') return night(q, 0.24);
      if (q.tag === 'stone') return 0x7a1420;
      return steel(GOLD, q, vnoise(q.x, q.y, q.z, 56) > 0.66 ? -0.16 : 0.08);
    },
  };
};

/** Duskreaver, its grip at the origin and its point up along y: two edges that do not match, and the light between them. */
export const [EDGE, POINT] = [6, 45];
const sword = () => {
  const half = (y, s) => {
    const t = (y - EDGE) / (POINT - EDGE);
    const taper = t < 0.8 ? 1 - t * 0.14 : (1 - ((t - 0.8) / 0.2) ** 1.5) * 0.888;
    const k = part((y + (s > 0 ? 0 : 4.3)) / 8.6) * 8.6;
    return max(0.2, 3.3 * taper + s * 0.32 * sin(y * 0.38)) + (t > 0.07 && t < 0.84 && k < 1.9 ? (1.9 - k) * 0.72 : 0);
  };
  const rift = (y) => (0.95 * (1 - (y - EDGE) / (POINT - EDGE)) ** 0.7 + 0.24) * (0.7 + 0.6 * vnoise(y * 0.42, 0, 0, 57));
  const mid = (y) => (vnoise(y * 0.24, 3, 0, 58) - 0.5) * 1.3;
  return {
    K, box: [-2.8, 2.8, -11.4, 46, -9.4, 9.4], blend: 0.3, core: NIGHT[0], skin: 1.4,
    shapes: [
      { tag: 'blade', hard: true, d: (x, y, z) => { const e = half(y, z < 0 ? -1 : 1) - abs(z); return max(-e * 0.8, abs(x) - 0.95 * clamp01(e / 1.5) ** 0.6 - 0.14, EDGE - 2 - y, y - POINT); } },
      path('grip', [[0, -8, 0], [0, 3, 0]], 0.95, 0.95, { hard: true }), ...[-0.6, -4.6, -7.6].map((y) => ell('ring', [0, y, 0], [1.2, 0.45, 1.2], { hard: true })),
      // A stone of the light in four claws, for a pommel.
      ell('stone', [0, -9.4, 0], [1.3, 1.3, 1.3], { hard: true }), ...[0, 1, 2, 3].map((i) => { const a = (i / 4) * TAU + 0.78; return path('spike', [[sin(a) * 0.9, -7.6, cos(a) * 0.9], [sin(a) * 1.7, -9.2, cos(a) * 1.7], [sin(a) * 0.9, -11.2, cos(a) * 0.9]], 0.5, 0.22, { hard: true }); }),
      // The guard is a crown on its side, swept up round the root of the blade.
      ...[-1, 1].flatMap((s) => [
        path('guard', [[0, 3.6, 0], [0, 3, s * 3.4], [0, 4.2, s * 6], [0, 7, s * 8]], 1.3, 0.6, { hard: true, flat: 0.74 }), horn('spike', [0, 6.6, s * 7.8], [0, 1, s * 0.3], 5, 0.8),
        horn('spike', [0, 4, s * 5.4], [0, 1, s * 0.3], 4, 0.72), horn('spike', [0, 3.6, s * 5.8], [0, -1, s * 0.7], 3.2, 0.66),
      ]),
      slab('lid', [0, 4.2, 0], [1.5, 1.9, 1.9], 0.3, { rot: [PI / 4, 0, 0], hard: true }),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (q.tag === 'grip') return toneAt([0x140f1c, 0x241c34, 0x3a2f52, 0x54466f], lit(q, abs(((y + z * 0.4 + 40) % 1.5) - 0.75) > 0.5 ? -0.26 : 0.08));
      if (q.tag === 'ring') return rim(q);
      if (q.tag === 'stone') return violet(abs(q.ny) * 0.5 + 0.1);
      if (q.tag === 'spike') return rim(q, -0.1 + 0.3 * q.shape.along(x, y, z));
      if (q.tag === 'guard') return abs(x) > 0.62 ? night(q, 0.1) : rim(q, -0.12);
      if (q.tag === 'lid') { const k = hypot(z / 1.15, (y - 4.2) / 2); return k < 1 ? violet(k * 0.8) : rim(q); }
      const w = half(y, z < 0 ? -1 : 1);
      const e = w - abs(z);
      const [r, off] = [rift(y), abs(z - mid(y))];
      if (off < r) return abs(x) > 0.62 && r > 0.5 ? 0 : violet((off / r) * 0.8);
      if (off < r + 0.44) return 0x2a1450;
      if (e < 0.5) return RIM[5];
      if (e < 1) return RIM[2];
      // Cracks of it run out toward the edges.
      if (off < w * 0.75 && part((y + off * 0.9) / 6.4) < 0.07) return VIOLET[2];
      return toneAt(NIGHT, clamp01(0.4 + (x > 0 ? 0.06 : -0.02) + (vnoise(y * 0.8, z * 0.9, x, 4) - 0.5) * 0.36));
    },
  };
};

/** Where the pieces that are his own hang. */
export const KING_AT = { pauldron: KING_BONES.shoulder, tasset: [4.2, -1, 0.6] };
export const KING_PIECES = { chest, hips, waist, skirts, head, sun, cloak, relic, sword, pauldron, tasset, arm: upper, fore: lower, hand, thigh: cuisse, shin: greave, foot: sabaton };

let form = null;
export function shadowKingForm() {
  return (form ||= joinKnight(KING_PIECES, ['chest', 'hips', 'waist', 'skirts', 'head', 'sun', 'cloak', 'relic', 'sword']));
}
