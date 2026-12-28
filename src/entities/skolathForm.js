import { both, carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, pair, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Skolath, the Hundredfold, carved in pieces. A centipede, rust red over yellow, with a violet seam in every joint; and of nearly all of it
 * there is only one of each: one ring of its back (and the shorter one that comes between), one upper leg and one lower, and as many of them
 * are put down as there are of him to be seen (src/entities/skolath.js). What there is one of is his head, and, though he has never
 * seen it, his other end.
 *
 * One unit is 0.05 m (the game makes it more than two and a half times as big). A ring is carved round its middle, +z the way he goes, +y his back;
 * the head from the neck forward; a leg from its joint outward, along +x. The holes that he goes by lie on y = 0.
 */
const { abs, sin, cos, atan2, hypot, max, min, floor, PI } = Math;

const RUST = [0x1c0604, 0x3a0e06, 0x5e1808, 0x822409, 0xa2340c, 0xc04e14];
const NIGHT = [0x120a10, 0x1e1018, 0x301a20, 0x4a2a28];
const GOLD = [0x33200a, 0x5a390a, 0x80560c, 0xa27410, 0xbe9018, 0xd4ac30];
const VIOLET = [0x221a34, 0x382a54, 0x54407a, 0x7862a0];
const CLAW = [0x100a0c, 0x241418, 0x40262a, 0x6a4640];
const STONE = [0x1a1826, 0x2a2838, 0x3e3a50, 0x565068, 0x706a80];
const EARTH = [0x140e12, 0x241a1c, 0x382a28, 0x4e3c36];
const VENOM = [0x566a06, 0x8ea80e, 0xc4dc26, 0xeafc6e, 0xfbffd2].map((c) => c | GLOW);
/** What is lit in a ring: the colour of it is put on ring by ring. */
const LIT = 0xffffff | GLOW;
const PIT = 0x040206 | GLOW;

export const SKOL = {
  /** From one ring to the next; how high the middle of one is over the floor as he walks. */
  pitch: 7, high: 10.5,
  /** Where a leg comes out of a ring, for the left side; how long it is above the knee and below; how far out he puts it down. */
  hip: [7.8, -2, 0.4], thigh: 10.4, shin: 16.4, foot: 20.6,
  jaw: [7.2, -3.6, 4], brow: [3.6, 4.2, 10.4], mouth: [0, -2.6, 11], bead: 2.5,
  hole: { r: 13, rim: 21 }, prong: [4.2, -0.6, -2.4],
};

const LIGHT = { base: 0.5, top: 0.26, front: 0.05, fold: 0.42, mottle: 0.12, size: 3, seed: 61 };
const flat = (q, ramp, more = 0) => (q.d > 0 ? 0 : toneAt(ramp, clamp01(shine(q, LIGHT) + more)));

/* ------------------------------------------------------------ a ring of him ------------------------------------------------------------ */

/**
 * The plate over his back, `w` wide and `h` high, from `a` behind its middle to `b` before it. It lies over the one behind it: there it is
 * wider, and stands off, and is drawn out at the corners.
 */
const plate = (w, h, a, b) => ({
  tag: 'plate', hard: true,
  d(x, y, z) {
    const back = ramp01(1.5, -a, z);
    const wide = w * (1 + 0.1 * back) - 1.5 * ramp01(b - 1.8, b, z);
    const tall = h * (1 + 0.13 * back) - 0.8 * ramp01(b - 1.8, b, z);
    const ax = abs(x);
    const k = Math.pow(Math.pow(ax / wide, 2.5) + Math.pow(max(0, y) / tall, 2.1), 0.44);
    const skin = (k - 1) * min(wide, tall);
    // Hollow under the lip of it.
    const under = z < 0.4 - a ? -(skin + 1.3) : -9;
    return max(skin, under, -y - 0.5 - 0.9 * back, z - b + 0.06 * ax * ax / w, -z - a - 0.9 * ramp01(w * 0.6, w, ax) + (ax < 2 ? 0.5 : 0));
  },
});
const worn = (q, seed, more = 0) => {
  const { x, y, z } = q;
  const pit = vnoise(x * 1.1, y * 1.1, z * 1.1, seed) > 0.8 ? -0.16 : 0;
  // A glint along the turn of it, as there is on a beetle.
  const glint = q.ny > 0.62 && q.ny < 0.86 && vnoise(x * 0.3, y, z * 0.24, seed + 1) > 0.5 ? 0.16 : 0;
  return 0.42 + 0.34 * q.ny + 0.05 * q.nz - 0.3 * q.crease + pit + glint + 0.12 * (vnoise(x * 0.3, y * 0.3, z * 0.3, seed + 2) - 0.5) + more;
};
/** `long` for the greater of the two kinds. */
const ring = (long) => () => {
  const [w, h, a, b] = long ? [9.6, 6.4, 5, 4.2] : [8.9, 5.4, 4.2, 3.6];
  return {
    K: 1.1, box: [-14, 14, -7.6, 8.4, -9, 5.4], blend: 0.7, core: RUST[0],
    shapes: [
      plate(w, h, a, b),
      ell('core', [0, 0, 0.4], [w * 0.84, h * 0.72, 4.3]),
      ell('belly', [0, -2.8, 0], [6.6, 3.2, 3.6]),
      pair(ell('hip', [7, -1.9, 0.4], [2.6, 2.3, 2.9])),
      pair(ell('lamp', [8.6, 0.2, 2.6], [1.15, 1.05, 1.15], { hard: true })),
      ...both((s) => [
        horn('spur', [s * (w - 0.4), 0.6, -a + 0.8], [s * 0.42, 0.12, -1], long ? 4.6 : 3, 1.25),
        ...(long ? [horn('spur', [s * 5.2, h * 0.86, -a + 0.8], [s * 0.1, 0.5, -1], 2.8, 0.9)] : []),
      ]),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      const ax = abs(x);
      if (q.tag === 'lamp') return LIT;
      if (q.tag === 'spur') return toneAt(RUST, 0.5 + 0.5 * q.shape.along(x, y, z));
      if (q.tag === 'hip') return flat(q, GOLD, 0.02);
      if (q.tag === 'belly') return z > 2.4 || z < -2.4 ? VIOLET[1] : flat(q, GOLD, ax < 1 ? -0.3 : -0.06);
      if (q.tag === 'core') return y > -0.4 ? (z > 3.4 && ax < 7.4 ? LIT : VIOLET[z < -3 ? 0 : 1]) : flat(q, VIOLET, 0.1);
      if (z < -a + 0.9) return toneAt(RUST, clamp01(0.82 + 0.2 * q.ny));
      // Two furrows down his back, and it is dark between them.
      if (q.ny > 0.2 && abs(ax - 3.3 - 0.05 * z * z) < 0.45) return RUST[0];
      if (ax < 3 && q.ny > 0.2) return toneAt(NIGHT, clamp01(worn(q, 63, 0.16)));
      if (z > b - 1) return RUST[1];
      return toneAt(RUST, clamp01(worn(q, 63, long ? 0.08 : -0.04) - 0.012 * ax));
    },
  };
};
/** The last of them: it comes to an end, and there is a pair of legs on it that he does not walk on. */
const end = () => ({
  K: 1.7, box: [-9.4, 9.4, -5.4, 6.6, -9.6, 5], blend: 0.8, core: RUST[0],
  shapes: [
    ell('plate', [0, 0.6, -1], [7.4, 4.6, 5.6], { hard: true }), ell('belly', [0, -1.8, -1], [5.4, 2.8, 5]), pair(ell('hip', [4.2, -0.8, -3.6], [2.5, 2.3, 2.6])),
    ...both((s) => [horn('spur', [s * 5.6, 1.4, -3.4], [s * 0.4, 0.3, -1], 4, 1.1), horn('spur', [s * 1.9, 3.4, -5], [s * 0.1, 0.4, -1], 3.4, 1)]),
    pair(ell('lamp', [6.6, 0.6, 1.4], [1, 1, 1], { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'lamp') return LIT;
    if (q.tag === 'spur') return toneAt(RUST, 0.5 + 0.5 * q.shape.along(q.x, q.y, q.z));
    if (q.tag === 'plate') return abs(q.x) < 1.4 && q.ny > 0.3 ? NIGHT[2] : toneAt(RUST, clamp01(worn(q, 64, q.z < -4.6 ? 0.3 : 0.06)));
    return flat(q, GOLD, -0.04);
  },
});
/** One of that pair, for the left: thick, and hooked down the inside, and with a claw on it like a pair of tongs. */
const prong = () => carveForm({
  K: 1.7, box: [-4, 9, -4.4, 5, -27, 3], blend: 0.5, core: GOLD[0],
  shapes: [
    path('leg', [[0, 0, 0.4], [2.6, 1.8, -5], [4.4, 2, -11], [4.6, 0.6, -17], [2.8, -0.6, -22]], 2.5, 1.2, { hard: true }), ell('joint', [3, 1.8, -6.2], [2.5, 2.4, 2]), ell('joint', [4.7, 1.4, -13.2], [2.2, 2.1, 1.8]),
    ...[[3.2, -9.4], [3.6, -15], [2.8, -19]].map(([x, z]) => horn('hook', [x - 1.4, 1, z], [-1, -0.1, -0.5], 2.6, 0.8)), horn('claw', [2.8, -0.6, -21.6], [-0.7, -0.1, -1], 5, 1.3),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'claw') return toneAt(CLAW, 0.3 + 0.5 * q.shape.along(q.x, q.y, q.z));
    if (q.tag === 'hook') return RUST[1];
    if (q.tag === 'joint') return flat(q, RUST, 0.04);
    return flat(q, GOLD, q.shape.along(q.x, q.y, q.z) > 0.8 ? -0.24 : 0.02);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const EYES = [[7.2, 1.9, 8.4, 1.9], [8.2, 0.9, 4.6, 1.35]];
const head = () => ({
  K: 1.9, box: [-13.4, 13.4, -8, 10, -5.6, 15.4], blend: 0.8, core: RUST[0],
  shapes: [
    // One shield of a plate, and that is all of the top of it.
    { tag: 'shield', hard: true, d(x, y, z) {
      const u = clamp01((z + 3.6) / 17);
      const wide = 9.4 * Math.pow(sin(PI * (0.16 + 0.74 * u)), 0.5);
      const tall = 4.8 * Math.pow(sin(PI * (0.2 + 0.7 * u)), 0.6);
      const k = Math.pow(Math.pow(abs(x) / wide, 2.4) + Math.pow(max(0, y - 0.2) / tall, 2), 0.45);
      return max((k - 1) * tall, -y - 0.5 - 0.05 * abs(x), -z - 3.6 - 0.08 * abs(x), z - 13.2 + 0.03 * x * x);
    } },
    ell('face', [0, -1.4, 5], [8, 3.6, 7.8]),
    ...EYES.map(([x, y, z, r]) => pair(ell('eye', [x, y, z], [r, r * 0.94, r * 1.05], { hard: true }))),
    ...EYES.map(([x, y, z, r]) => pair(hoop('socket', [x - 0.5, y, z], r + 0.5, 0.62, 'x', { hard: true }))),
    pair(ell('root', [3.6, 3.9, 10], [1.9, 1.7, 1.9])),
    // The great plate that his fangs are hung on, toothed along the front.
    ell('bib', [0, -4.4, 3], [7.8, 2.9, 5.8], { hard: true }), ...both((s) => [1.1, 3.1].map((x) => horn('tooth', [s * x, -3.8, 8], [s * 0.1, 0.1, 1], 2.4, 0.85))),
    pair(path('palp', [[2.4, -2.8, 10.6], [3.4, -3.6, 13], [1.4, -3.8, 14.4]], 1.05, 0.55, { hard: true })),
    ell('maw', [0, -2.3, 11.2], [2.5, 1.7, 2.1], { hard: true }),
    ...both((s) => [horn('spur', [s * 8.2, 1.6, -1.6], [s * 0.62, 0.35, -1], 7.4, 1.6, [0, 0.2, 0]), horn('spur', [s * 4.2, 4.2, -1.8], [s * 0.2, 0.6, -1], 5.4, 1.25)]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const ax = abs(x);
    if (q.tag === 'eye') {
      const [ex, ey, ez, r] = q.shape.c || EYES[hypot(ax - EYES[0][0], z - EYES[0][2]) < 2.4 ? 0 : 1];
      const off = hypot(y - ey - 0.5 * r * 0.8, z - ez - 0.3) / (r || 1);
      return off < 0.42 ? VENOM[4] : VENOM[off < 1 ? 3 : off < 1.5 ? 2 : 1];
    }
    if (q.tag === 'socket') return NIGHT[1];
    if (q.tag === 'maw') return VENOM[ax < 1 ? 1 : 0];
    if (q.tag === 'spur') return toneAt(RUST, 0.34 + 0.66 * q.shape.along(x, y, z));
    if (q.tag === 'tooth') return CLAW[1];
    if (q.tag === 'palp') return flat(q, GOLD, -0.1);
    if (q.tag === 'root') return flat(q, NIGHT, 0.2);
    if (q.tag === 'bib') return flat(q, GOLD, ax < 0.5 ? -0.34 : z > 6.6 ? -0.2 : 0.04);
    if (q.tag === 'face') return z > 8 ? flat(q, NIGHT, 0.06) : flat(q, VIOLET, 0);
    if (z < -2.4) return toneAt(RUST, clamp01(0.8 + 0.2 * q.ny));
    if (q.ny > 0.1 && abs(ax - 2.9 - 0.02 * (z - 4) ** 2) < 0.4 && z < 11) return RUST[0];
    if (ax < 2.6 && q.ny > 0.1) return toneAt(NIGHT, clamp01(worn(q, 65, 0.18)));
    return toneAt(RUST, clamp01(worn(q, 65, 0.1) - (z > 11 ? 0.22 : 0)));
  },
});
/** A fang, the left one: it was a leg once. Round, and in; black at the point, and wet. */
const jaw = () => carveForm({
  K: 1.9, box: [-10, 7.4, -5, 4, -3, 17], blend: 0.6, core: GOLD[0],
  shapes: [
    path('fang', [[0, 0, 0], [3.6, 0, 4], [3.2, -0.6, 8.6], [-0.6, -1.4, 12], [-6.6, -2, 13.4]], 3.1, 0.5, { hard: true }), ell('knob', [2.6, 0, 2.4], [3.2, 2.9, 3]), hoop('cuff', [3.5, -0.4, 6.4], 2.5, 0.6, 'z', { h: 0.9 }),
    horn('tooth', [1.2, -0.7, 9.2], [-1, 0, 0.1], 2.6, 0.9), horn('tooth', [2, -0.3, 6.6], [-1, 0, 0], 2, 0.8),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'knob') return flat(q, RUST, 0.08);
    if (q.tag === 'cuff') return flat(q, RUST, 0.2);
    if (q.tag === 'tooth') return CLAW[1];
    const t = q.shape.along(q.x, q.y, q.z);
    return t > 0.93 ? VENOM[3] : t > 0.84 ? VENOM[q.y > -1.6 ? 2 : 1] : t > 0.62 ? toneAt(CLAW, clamp01(0.3 + 0.5 * q.ny)) : flat(q, GOLD, 0.06);
  },
});
/** One bead of a feeler, along +z. */
const bead = () => carveForm({
  K: 2, box: [-1.7, 1.7, -1.7, 1.7, -1.7, 1.7], blend: 0.1, core: RUST[0],
  shapes: [ell('bead', [0, 0, 0], [1.25, 1.25, 1.5], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.z < -0.7 ? NIGHT[1] : flat(q, RUST, 0.2)),
});

/* ------------------------------------------------------------ his legs ------------------------------------------------------------ */

/** Both are the same before and behind, so that one will do for either side. */
const thigh = () => carveForm({
  K: 1, box: [-2.6, SKOL.thigh + 2.6, -2.8, 2.8, -2.8, 2.8], blend: 0.5, core: GOLD[0],
  shapes: [path('leg', [[0, 0, 0], [SKOL.thigh * 0.5, 0.5, 0], [SKOL.thigh, 0, 0]], 1.9, 1.5, { hard: true }), ell('joint', [0.6, 0, 0], [2.1, 2.1, 2.1]), horn('spur', [SKOL.thigh - 1, 1, 0], [0.6, 1, 0], 2.6, 0.8)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'spur' ? RUST[1] : q.tag === 'joint' ? flat(q, RUST, 0.08) : q.x > SKOL.thigh - 2 ? flat(q, GOLD, -0.24) : flat(q, GOLD, 0.06)),
});
const shin = () => carveForm({
  K: 1, box: [-2.2, SKOL.shin + 0.8, -2.6, 2.6, -2.2, 2.2], blend: 0.4, core: GOLD[0],
  shapes: [
    ell('joint', [0, 0, 0], [1.8, 1.8, 1.8]), path('leg', [[0, 0, 0], [SKOL.shin * 0.34, 0.9, 0], [SKOL.shin * 0.7, 0.8, 0], [SKOL.shin, 0, 0]], 1.5, 0.45, { hard: true }),
    ...[0.42, 0.62].map((t) => horn('spur', [SKOL.shin * t, -0.4, 0], [0.5, -1, 0], 1.9, 0.6)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'joint') return flat(q, RUST, 0.12);
    if (q.tag === 'spur') return RUST[1];
    const t = q.x / SKOL.shin;
    return t > 0.72 ? toneAt(CLAW, clamp01(0.34 + 0.4 * q.ny)) : flat(q, GOLD, abs(t - 0.5) < 0.05 ? -0.3 : 0.04);
  },
});

/* ------------------------------------------------------------ the ways that he goes by ------------------------------------------------------------ */

/** The floor, where he has come up through it: flags stood on edge all round, and what was under them. */
const FLAGS = Array.from({ length: 10 }, (_, i) => {
  const r = (n) => (abs(sin((i + 1) * 12.9898 + n * 78.233)) * 43758.5453) % 1;
  return { a: ((i + 0.5 * (r(1) - 0.5)) / 10) * 2 * PI, out: 15.2 + 1.6 * r(2), lean: 0.5 + 0.34 * r(3), wide: 3.1 + 1.5 * r(4), high: 3.6 + 2.8 * r(5), roll: 0.5 * (r(6) - 0.5), tone: r(7) };
});
const hole = () => carveForm({
  K: 0.95, box: [-24, 24, 0, 10, -24, 24], blend: 0.8, core: EARTH[0],
  shapes: [
    { tag: 'earth', d(x, y, z) { const r = hypot(x, z); const a = atan2(z, x); const top = 3.6 + 0.7 * sin(a * 5) + 0.5 * sin(a * 11 + 1); const u = (r - 16.4) / (r < 16.4 ? 3.4 : 5 + 0.8 * sin(a * 7)); return max((y - top * (1 - u * u)) * 0.7, SKOL.hole.r - r, -y); } },
    ...FLAGS.map(({ a, out, lean, wide, high, roll }) => {
      const [c, s, cl, sl, cr, sr] = [cos(a), sin(a), cos(lean), sin(lean), cos(roll), sin(roll)];
      return { tag: 'flag', hard: true, a, d(x, y, z) {
        const [r0, t0] = [x * c + z * s - out, -x * s + z * c];
        const [v0, n] = [y * cl + r0 * sl, r0 * cl - y * sl];
        const [t, v] = [t0 * cr - v0 * sr, t0 * sr + v0 * cr];
        return max(abs(t) - wide + 0.12 * v, abs(n) - 0.95, v - high, -v - 2, -y);
      } };
    }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'flag') {
      const F = FLAGS[floor((((atan2(z, x) / (2 * PI) + 1) % 1) * 10 + 0.5) % 10)] || FLAGS[0];
      return toneAt(STONE, clamp01(0.34 + 0.3 * q.ny + 0.2 * F.tone + 0.2 * (vnoise(x * 0.5, y * 0.5, z * 0.5, 66) - 0.5)));
    }
    return toneAt(EARTH, clamp01(0.3 + 0.4 * q.ny * vnoise(x * 0.6, y, z * 0.6, 67) + 0.3 * vnoise(x * 0.3, y, z * 0.3, 68) - (hypot(x, z) < 14.4 ? 0.3 : 0)));
  },
});
const pit = () => carveForm({ K: 0.95, box: [-15, 15, 0.4, 2.4, -15, 15], core: PIT, shapes: [{ tag: 'pit', hard: true, d: (x, y, z) => max(hypot(x, z) - 14, y - 1.4, 0.4 - y) }], paint: (q) => (q.d > 0 ? 0 : PIT) });
const stone = () => carveForm({
  K: 1.3, box: [-3, 3, -2.4, 2.4, -2.6, 2.6], core: STONE[0],
  shapes: [{ tag: 'stone', hard: true, d: (x, y, z) => max(abs(x + 0.3 * y) - 2.2, abs(y - 0.2 * z) - 1.4, abs(z + 0.2 * x) - 1.7, abs(x) * 0.7 + abs(y) + abs(z) * 0.6 - 2.9) }],
  paint: (q) => (q.d > 0 ? 0 : toneAt(STONE, clamp01(0.44 + 0.34 * q.ny + 0.2 * (vnoise(q.x, q.y, q.z, 69) - 0.5)))),
});

/* ------------------------------------------------------------ and what is in his fangs ------------------------------------------------------------ */

const drop = () => carveForm({ K: 1.6, box: [-1.7, 1.7, -1.7, 1.7, -3.4, 3], core: VENOM[1], shapes: [{ tag: 'drop', hard: true, d: (x, y, z) => hypot(x, y) - 1.35 * Math.sqrt(max(0, 1 - ((z - 0.6) / (z > 0.6 ? 2 : 3.8)) ** 2)) }], paint: (q) => (q.d > 0 ? 0 : VENOM[q.z > 1.2 ? 4 : q.z > -0.8 ? 3 : 2]) });
/** Where it has come down: thickest at the rim, and in the middle it has begun to eat the floor. */
const splash = () => carveForm({
  K: 0.9, box: [-13.6, 13.6, 0, 2.6, -13.6, 13.6], core: VENOM[1],
  shapes: [{ tag: 'pool', hard: true, d(x, y, z) { const [r, a] = [hypot(x, z), atan2(z, x)]; const e = 1 - r / (12.4 * (0.8 + 0.12 * sin(a * 5 + 1) + 0.09 * sin(a * 9))); return max(-e * 8, y - (e < 0.16 ? 1.7 : e < 0.4 ? 1.1 : 0.7), -y); } }],
  paint(q) { if (q.d > 0) return 0; const { x, z } = q; const [r, a] = [hypot(x, z), atan2(z, x)]; const e = 1 - r / (12.4 * (0.8 + 0.12 * sin(a * 5 + 1) + 0.09 * sin(a * 9))); return e < 0.16 ? VENOM[3] : e < 0.4 ? VENOM[2] : vnoise(x * 0.7, 1, z * 0.7, 70) > 0.6 ? VENOM[1] : VENOM[0]; },
});

let form = null;
export function skolathForm() {
  if (form) return form;
  const even = (f) => () => carveEven(f());
  form = joinForms([], 0.05, [
    ['ringA', even(ring(true))], ['ringB', even(ring(false))], ['end', even(end)], ['prongL', prong, { twin: 'prongR' }], ['head', even(head)], ['jawL', jaw, { twin: 'jawR' }], ['bead', bead],
    ['thigh', thigh], ['shin', shin], ['hole', hole], ['pit', pit], ['stone', stone], ['drop', drop], ['splash', splash],
  ]);
  return form;
}
