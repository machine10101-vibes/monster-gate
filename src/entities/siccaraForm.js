import { carveEven, carveForm, clamp01, ell, horn, joinForms, loft, pair, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Siccara, the Pale Reaper, carved in pieces. An orchid mantis that has been an orchid for so long that she is most of one: seven
 * petals grow round her waist, and shut they are a white bud with a stalk going up out of it, and nobody looks at it twice. All that
 * is white is outside. The inside of the petals, of her arms and of the lip on her breast is a deep rose, and it is not seen until
 * she opens.
 *
 * One unit is 0.05 m (the game makes her more than two and a half times as big); +z is the way she faces. A leg is carved straight
 * down from its hip, its outer side towards +z; her breast stands straight up from her waist, an arm's pieces run forward from their
 * joints with the edge that cuts underneath, and a petal runs back from where it grows, its inside uppermost.
 */
const { abs, sin, cos, hypot, sqrt, max, min, floor } = Math;

const PETAL = [0x7d3a58, 0xa85c7e, 0xcd8aa4, 0xe6b6c6, 0xf4dce2, 0xffffff];
const IVORY = [0x5c4a44, 0x86706a, 0xb29c90, 0xd6c6b6, 0xeee4d4, 0xfffaf0];
const ROSE = [0x3a0620, 0x640c36, 0x921a52, 0xbc3672, 0xd96092, 0xf09cba];
const GOLD = [0xa86c10, 0xdc9c1c, 0xffd050];
const LEAF = [0x1e3818, 0x325a28, 0x4e8038, 0x7aa850];
const STEEL = [0x4c505e, 0x7c8294, 0xaab2c2, 0xd8dee8, 0xffffff];
const JADE = [0x145a3c, 0x26885a, 0x4cb884, 0x8ee2b0, 0xd2fae0];
const DARK = 0x140810;

const K = 1.7;
export const SICC = {
  body: [0, 25, 0], chest: [0, 3, 5.4], head: [0, 27, 1.4], arm: [3.4, 21.4, 2.6], upper: 15, fore: 20.6, blade: 34, lip: [0, 13.4, 3], jaw: [1.4, -1.4, 5.4], feeler: [1.6, 6.6, 3.4],
  tail: [0, 1.2, -7], links: [8.4, 8.4, 7.6, 7],
  /** Her petals, from the one over her back: where each grows from, how long, how wide, and which way round it goes (0 up, to her left). Of the pairs, the left. */
  petals: { back: { at: [0, 4.4, -1.6], long: 31, wide: 10.4, round: 0 }, wing: { at: [2.4, 3.8, -2.4], long: 37, wide: 12.4, round: 0.98 }, side: { at: [3, 0.8, -3], long: 29, wide: 9.2, round: 2.16 }, under: { at: [2, 2.6, -4.6], long: 29, wide: 9.6, round: 0.5 } },
  /** The middle of an eye, from her head, and how far off its middle the dark spot in it lies. */
  eye: [5.7, 5.7, 3.1], spot: 2.5,
  legs: [
    { hip: [3.8, 24, 4.6], out: 0.8, stand: 26, upper: 19.6, lower: 34.4 },
    { hip: [3.8, 24, -3.6], out: 2.34, stand: 29, upper: 21, lower: 37 },
  ],
};

const LIGHT = { base: 0.44, top: 0.26, front: 0.06, fold: 0.42, mottle: 0.08, size: 4, seed: 41 };
const flat = (q, ramp, more = 0) => (q.d > 0 ? 0 : toneAt(ramp, clamp01(shine(q, LIGHT) + more)));
/** Ringed, as anything is that has cast its skin: a rose line where one ring goes in under the next. */
const ringed = (q, at, size, more = 0) => {
  if (q.d > 0) return 0;
  const f = at / size - floor(at / size);
  return f < 0.16 ? flat(q, PETAL, -0.2) : flat(q, IVORY, more + f * 0.14);
};

/* ------------------------------------------------------------ petals ------------------------------------------------------------ */

/**
 * A petal, from its foot at the pivot back to z = -`long`: `wide` to either side at its widest, `cup` how far its edges turn up, `arch` how far its
 * end does, and a wave along its edge. `at` is where on it a point is: { t } along it, { s } across, -1 to 1, { edge } how far in from its edge.
 */
function petal(tag, long, wide, { cup = 0.16, arch = 0, full = 0.6, thick = 0.78, wave = 0.9, foot = 0.2, point = 0 } = {}) {
  const out = { t: 0, s: 0, edge: 0, d: 0 };
  const find = (x, y, z) => {
    const t = clamp01(-z / long);
    const w = wide * (t < full ? foot + (1 - foot) * ramp01(0, full, t) : sqrt(max(0, 1 - ((t - full) / (1 - full)) ** 2)) * (1 - point * ramp01(full, 1, t)));
    const s = x / max(w, 0.8);
    const y0 = cup * x * x / wide + arch * long * t * t + wave * sin(z * 0.62 + (x > 0 ? 0 : 1.9)) * ramp01(0.45, 1, abs(s));
    out.t = t;
    out.s = s;
    out.edge = min(w - abs(x), z + long);
    out.d = max(abs(y - y0) * 0.86 - thick, (abs(x) - w) * 0.7, z - 1, -z - long);
    return out;
  };
  return { tag, hard: true, d: (x, y, z) => find(x, y, z).d, at: find };
}
/** White, with the veins of it running out from its foot; `inside`, what is only seen when she opens: rose, and deepest where it grows. */
const petalPaint = (q, inside = 0) => {
  if (q.d > 0) return 0;
  const { t, s, edge } = q.shape.at(q.x, q.y, q.z);
  const vein = abs(s * 3.5 - Math.round(s * 3.5)) < 0.16 && t < 0.9;
  if (inside && q.ny > 0) {
    // Freckles in towards the foot of it.
    if (t < 0.4 && vnoise(q.x * 0.42, 3, q.z * 0.42, 43) > 0.74) return ROSE[0];
    const deep = 1 - ramp01(0.2, 0.2 + 0.7 * inside, t);
    if (deep > 0.02) return toneAt(ROSE, clamp01(0.96 - deep * 0.66 - (vein ? 0.16 : 0) + (abs(s) > 0.8 ? 0.12 : 0)));
  }
  if (edge < 0.9) return PETAL[2];
  return toneAt(PETAL, clamp01(0.44 + ramp01(0, 0.6, t) * 0.4 + (q.ny > 0 ? 0.1 : -0.02) - (vein ? 0.2 : 0) + (vnoise(q.x * 0.2, 0, q.z * 0.2, 44) - 0.5) * 0.14));
};
const bloom = ({ long, wide }, inside, o) => () => {
  const reach = (o.cup ?? 0.16) * wide + (o.arch || 0) * long;
  return (o.lean ? carveForm : carveEven)({ K: 1.34, box: [-wide - 1, wide + 1, -3 + min(0, reach), 3 + max(0, reach), -long - 1, 1.4], shapes: [petal('petal', long, wide, o)], core: PETAL[3], paint: (q) => petalPaint(q, inside) });
};

/* ------------------------------------------------------------ her body ------------------------------------------------------------ */

const waist = () => carveEven({
  K, box: [-8, 8, -7, 8, -10, 10], blend: 2.4, core: IVORY[1],
  shapes: [loft('waist', 'z', [[-9, 0, 0.8, 3.4, 3.4, 3.4], [-4, 0, 0, 5, 4.4, 4.4], [2, 0, 0, 4.6, 4.2, 4.2], [6, 0, 1.2, 3.8, 3.8, 3.6], [9, 0, 2, 2.6, 2.6, 2.6]]), ...[4.6, -3.6].map((z) => pair(ell('socket', [3.6, -1, z], [2.4, 2.5, 2.3])))],
  paint: (q) => (q.tag === 'socket' ? flat(q, PETAL, -0.06) : ringed(q, q.z + 40, 3.6)),
});
/** The stalk of her: as thin as a stalk, with a plate down the back of it, and across that the one green band. */
const breast = () => carveEven({
  K: 1.9, box: [-9, 9, -3, 31, -6, 8], blend: 1.6, core: IVORY[1],
  shapes: [
    loft('stalk', 'y', [[-2.6, 0, 0, 3.4, 3.2, 3.4], [3, 0, 0, 2.9, 2.7, 2.9], [10, 0, 0.3, 2.5, 2.5, 2.4], [16, 0, 0.6, 2.9, 2.9, 2.6], [21.4, 0, 1, 4.2, 3.9, 3], [25, 0, 1.2, 3.1, 3.2, 2.6], [29, 0, 1.4, 1.8, 1.9, 1.8]]),
    // The plate, and its edge standing out on either side at her shoulders.
    ell('plate', [0, 18, -1.6], [5.4, 9.6, 1.9], { hard: true }), pair(ell('plate', [4.8, 21.6, -1.4], [3.4, 3.6, 1.1], { rot: [0, 0.3, -0.5], hard: true })),
    pair(ell('socket', [3, 21.4, 2.4], [2.3, 2.5, 2.3])),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'plate') {
      if (abs(q.y - 21.6 + abs(q.x) * 0.3) < 1.5) return flat(q, LEAF, 0.1);
      return abs(q.x) < 0.6 ? PETAL[1] : flat(q, PETAL, 0.2 - (q.y > 26 ? 0.2 : 0));
    }
    if (q.tag === 'socket') return flat(q, ROSE, 0.1);
    // What is between her arms is the throat of the flower.
    if (q.nz > 0.35 && q.y > 9 && q.y < 25) return vnoise(q.x * 0.8, q.y * 0.8, 0, 45) > 0.66 ? ROSE[1] : flat(q, GOLD, q.y > 15 ? 0.1 : -0.2);
    return ringed(q, q.y + 40, 4.6, 0.02);
  },
});
/** The lip of it: three lobes, hanging, that come forward when she opens. */
const lip = () => carveEven({
  K: 1.8, box: [-6.4, 6.4, -14, 1.6, -2.6, 4], blend: 0.8, core: ROSE[2],
  shapes: [pair(ell('lobe', [2.7, -3.6, 0.9], [2.9, 3.4, 1], { rot: [0, 0.4, 0.5] })), ell('lobe', [0, -8.4, 0.7], [4, 4.6, 0.95]), path('ridge', [[0, 0.4, 0.4], [0, -4, 1.6], [0, -7.4, 1.6]], 1, 0.7)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'ridge') return flat(q, GOLD, 0.3);
    if (hypot(q.x, q.y + 4) < 4.4 && vnoise(q.x * 0.9, q.y * 0.9, 1, 46) > 0.6) return ROSE[0];
    return toneAt(ROSE, clamp01(0.4 + ramp01(3, 9, hypot(q.x, q.y + 3)) * 0.4 + q.nz * 0.08));
  },
});
/** One ring of what goes back from her waist, tapering, with a frill along each side. */
const link = (long, r0, r1, i) => () => carveEven({
  K, box: [-r0 - 5, r0 + 5, -r0 - 1.4, r0 + 1.6, -long - 2, 1.8], blend: 1.2, core: IVORY[1],
  shapes: [
    loft('ring', 'z', [[-long - 0.8, 0, 0, r1 * 0.8, r1 * 0.76, r1 * 0.8], [-long * 0.55, 0, 0, (r0 + r1) / 2 + 0.6, (r0 + r1) / 2, (r0 + r1) / 2 + 0.5], [0, 0, 0, r0 * 0.94, r0 * 0.86, r0 * 0.94], [1.4, 0, 0, r0 * 0.6, r0 * 0.6, r0 * 0.6]]),
    pair(ell('frill', [r0 * 0.9, -0.2, -long * 0.56], [3, 0.8, long * 0.5], { rot: [0, 0.24, 0.2], hard: true })),
    ...(i === 3 ? [pair(horn('cercus', [1.4, 0, -long], [0.5, 0.3, -1], 5.4, 0.8))] : []),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'frill') return toneAt(PETAL, clamp01(0.9 - ramp01(0.6, 3.4, abs(q.x) - r0) * 0.5));
    if (q.tag === 'cercus') return flat(q, PETAL, -0.1);
    if (q.z < -long + 1.5) return flat(q, PETAL, -0.12);
    return q.ny < -0.5 ? flat(q, PETAL, 0.1) : flat(q, IVORY, abs(q.x) < 0.7 && q.ny > 0 ? -0.16 : 0.1);
  },
});

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

const face = () => carveEven({
  K: 2.3, box: [-11, 11, -5, 14, -3, 9], blend: 1.4, core: IVORY[1],
  shapes: [
    ell('face', [0, 3, 2.2], [5.4, 3.5, 3.4]), path('chin', [[0, 1.4, 3.8], [0, -2.4, 5.2]], 2.6, 1.2), ell('brow', [0, 5.6, 3.6], [3.2, 1.6, 1.7]),
    // Her eyes stand out from it to either side, and come to a point.
    pair(path('eye', [[4.4, 4, 3], [6.8, 7, 3], [8.8, 10, 2.4]], 2.9, 0.5, { hard: true })),
    horn('horn', [0, 6.4, 3], [0, 1, 0.1], 4.2, 1),
    pair(ell('crown', [2.7, 9, 0.4], [1.8, 4, 0.75], { rot: [-0.3, 0, -0.42], hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'eye') {
      const f = q.shape.along(q.x, q.y, q.z);
      return (f > 0.9 ? 0x9a3c64 : toneAt(JADE, clamp01(0.36 + q.ny * 0.26 + q.nz * 0.1 + (sin((q.x + q.y * 0.7) * 2.6) > 0.55 ? -0.2 : 0.08)))) | GLOW;
    }
    if (q.tag === 'horn') return flat(q, LEAF, 0.14);
    if (q.tag === 'crown') return toneAt(PETAL, clamp01(0.3 + (q.y - 5.4) * 0.09 + q.nz * 0.1));
    if (abs(q.x) < 0.5 && q.nz > 0.1) return flat(q, PETAL, -0.2);
    if (q.tag === 'chin' && q.y < -0.6) return flat(q, PETAL, -0.08);
    return flat(q, IVORY, 0.16);
  },
});
const spot = () => carveForm({ K: 2.6, box: [-1.6, 1.6, -1.6, 1.6, -1.2, 1.2], shapes: [ell('spot', [0, 0, 0], [1.05, 1.25, 0.7])], core: DARK, paint: (q) => (q.d > 0 ? 0 : DARK | GLOW) });
const jaw = () => carveForm({
  K: 2.4, box: [-3.4, 2, -5, 1.4, -1.6, 2.4], core: IVORY[0], shapes: [path('jaw', [[0, 0, 0], [0.7, -1.8, 0.8], [-1, -3.8, 0.6]], 1.05, 0.35)],
  paint: (q) => (q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.6 ? ROSE[1] : flat(q, PETAL, -0.1)),
});
/** Half a feeler, forward from its joint. */
const feeler = (r0, r1) => () => carveForm({
  K: 1.8, box: [-1.6, 1.6, -1.6, 3, -0.8, 14], core: PETAL[1], shapes: [path('feeler', [[0, 0, 0], [0, 0.6, 6.4], [0, 0.4, 13]], r0, r1, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : (q.z / 2.4) % 1 < 0.3 ? PETAL[1] : IVORY[4]),
});

/* ------------------------------------------------------------ her arms ------------------------------------------------------------ */

const upper = () => carveForm({
  K, box: [-4, 4, -5, 4, -3, SICC.upper + 2.6], blend: 1.2, core: IVORY[1],
  shapes: [loft('arm', 'z', [[-2, 0, 0, 1.8, 2, 2], [2, 0, 0, 2, 2.2, 2.2], [SICC.upper * 0.7, 0, 0, 2.2, 2.5, 2.3], [SICC.upper + 1, 0, 0, 1.8, 2, 2]]), ell('knob', [0, 0, SICC.upper], [2.2, 2.3, 2.2])],
  paint: (q) => (q.tag === 'knob' ? flat(q, PETAL, -0.14) : q.nx < -0.45 || q.ny < -0.6 ? flat(q, ROSE, 0.14) : ringed(q, q.z + 1, 7.4, 0.08)),
});
/** Between elbow and wrist: deep and flat, with two rows of teeth for the blade to shut on; and inside it the eye she shows. */
const fore = () => carveForm({
  K: 1.8, box: [-4, 4, -8.6, 5, -3, SICC.fore + 3], blend: 1.2, core: IVORY[1],
  shapes: [
    loft('arm', 'z', [[-2, 0, 0, 1.6, 2, 2], [2.4, 0, 0, 2.1, 2.7, 3.2], [8, 0, 0.2, 2.2, 3.1, 4], [15, 0, 0.1, 1.9, 2.4, 2.8], [SICC.fore + 1, 0, 0, 1.6, 1.8, 1.8]]),
    ell('knob', [0, 0, SICC.fore], [2, 2.2, 2.2]),
    ...[-1, 1].flatMap((s) => [0, 1, 2, 3, 4].map((i) => horn('tooth', [s * 1.2, -2.9 + abs(i - 1.6) * 0.3, 4 + i * 3.1], [s * 0.26, -1, 0.2], i % 2 ? 4.4 : 3.2, 0.95))),
  ],
  paint(q) {
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(STEEL, 0.3 + q.shape.along(q.x, q.y, q.z) * 0.7);
    if (q.tag === 'knob') return flat(q, PETAL, -0.14);
    if (q.d <= 0 && q.nx < -0.4) {
      const r = hypot(q.y - 0.2, (q.z - 8.4) * 0.86);
      if (r < 2.7) return r < 0.9 ? 0xffffff : r < 1.9 ? DARK : GOLD[2];
      return flat(q, ROSE, 0.2);
    }
    return q.ny < -0.5 ? flat(q, ROSE, 0.2) : flat(q, IVORY, 0.16);
  },
});
/** And the scythe: longer than a man is tall, bone along the back of it, and ground to an edge along the inside. */
const blade = () => {
  const L = SICC.blade;
  const bow = path('blade', [[0, 0, -0.6], [0, 3, L * 0.28], [0, 3.1, L * 0.56], [0, 0, L * 0.82], [0, -4.8, L]], 3.4, 0.3, { flat: 0.34, hard: true, pow: 1.5 });
  return carveForm({
    K: 1.9, box: [-3, 3, -7, 7.4, -3.4, L + 1.6], core: IVORY[1],
    shapes: [bow, ell('knob', [0, 0, 0], [2, 2.5, 2.5]), path('spine', [[0, 2.6, 0.6], [0, 5.9, L * 0.28], [0, 5.3, L * 0.56], [0, 1.4, L * 0.82]], 1.15, 0.6)],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'knob') return flat(q, PETAL, -0.14);
      if (q.tag === 'spine') return flat(q, (q.z / 5) % 1 < 0.2 ? PETAL : IVORY, 0.06);
      const t = bow.along(q.x, q.y, q.z);
      // How far below the middle of it: the edge is all along the inside.
      const under = -q.ny;
      if (t > 0.86 || (under > 0.35 && t > 0.08)) return toneAt(STEEL, clamp01(0.84 + q.ny * 0.1));
      if (t < 0.13) return flat(q, PETAL, 0);
      return toneAt(STEEL, clamp01(0.5 + t * 0.2 + q.ny * 0.12 + (vnoise(q.z * 0.4, q.y * 1.4, 0, 47) - 0.5) * 0.24));
    },
  });
};

/* ------------------------------------------------------------ her legs ------------------------------------------------------------ */

/** The upper half of a leg, with a round petal along the under side of it. */
const thigh = (long) => () => carveForm({
  K, box: [-3.4, 3.4, -long - 2, 3, -13, 4], blend: 1, core: IVORY[1],
  shapes: [
    loft('leg', 'y', [[-long - 1, 0, 0, 1.2, 1.3, 1.3], [-long * 0.6, 0, 0, 1.5, 1.6, 1.7], [-long * 0.2, 0, 0, 1.8, 2, 2], [1.6, 0, 0, 1.6, 1.8, 1.8]]),
    { ...ell('lobe', [0, -long * 0.56, -3.6], [0.95, long * 0.36, 8]), hard: true },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'lobe') {
      // Rose where it comes off the leg, and white at its edge.
      const r = hypot((q.y + long * 0.56) / (long * 0.36), (q.z + 3.6) / 8);
      return r > 0.9 ? PETAL[2] : toneAt(PETAL, clamp01(0.3 + ramp01(0.6, -6.4, q.z) * 0.72));
    }
    return q.y < -long + 0.6 ? flat(q, PETAL, -0.16) : flat(q, IVORY, 0.12);
  },
});
const shin = (long) => () => carveForm({
  K, box: [-2.4, 2.4, -long - 1, 2.4, -5.4, 3], core: IVORY[1], blend: 0.8,
  shapes: [
    ell('knee', [0, 0, 0], [1.6, 1.8, 1.7]), path('leg', [[0, 0, 0], [0, -long * 0.3, 0.8], [0, -long * 0.7, 0.4], [0, -long, 0]], 1.35, 0.72, { hard: true }),
    { ...ell('lobe', [0, -6.4, -1.4], [0.85, 4.6, 3.2]), hard: true }, ...[0.5, 0.66].map((t) => horn('spur', [0, -long * t, -0.6], [0, -0.7, -1], 2.4, 0.6)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'lobe') return toneAt(PETAL, clamp01(0.94 - ramp01(-2, -4.4, q.z) * 0.4));
    if (q.tag === 'knee' || q.tag === 'spur') return flat(q, PETAL, -0.12);
    return ringed(q, -q.y, 9, 0.12);
  },
});
/** What she stands on, upright whatever the leg over it does: a last joint and two hooks. */
const foot = () => carveForm({
  K: 2.1, box: [-2.2, 2.2, -0.2, 4.4, -2, 4.6], core: PETAL[1],
  shapes: [path('toe', [[0, 3.6, 0], [0, 1.4, 0.4], [0, 0.9, 1.8]], 0.85, 0.8), ...[-1, 1].map((s) => path('hook', [[0, 1, 1.4], [s * 0.9, 1.1, 2.6], [s * 1.2, 0.4, 3.9]], 0.62, 0.36, { hard: true }))],
  paint: (q) => (q.d > 0 ? 0 : flat(q, q.tag === 'hook' ? ROSE : PETAL, q.tag === 'hook' ? 0 : -0.1)),
});

/* ------------------------------------------------------------ and what comes and goes ------------------------------------------------------------ */

/** One of the petals that come off her. */
const shed = () => carveForm({ K: 1.6, box: [-3, 3, -1.4, 2.4, -6, 1], shapes: [petal('petal', 5.4, 2.3, { cup: 0.5, arch: 0.14, thick: 0.5, wave: 0.2 })], core: PETAL[3], paint: (q) => (q.d > 0 ? 0 : q.shape.at(q.x, q.y, q.z).t < 0.3 ? PETAL[2] : PETAL[4]) });
/** A white moth's wing, out to its left; its other is the same, turned over. */
const wing = () => carveForm({
  K: 2.4, box: [-0.8, 5.4, -0.7, 0.7, -3, 3], core: IVORY[3], shapes: [ell('wing', [2.4, 0, 0.8], [2.7, 0.4, 1.4], { rot: [0, 0.5, 0], hard: true }), ell('wing', [1.7, 0, -1.2], [1.8, 0.4, 1.3], { hard: true }), ell('back', [0, 0, 0], [0.6, 0.6, 2.2], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : (q.tag === 'back' ? 0x5a4a50 : q.x > 4 ? 0xb8a0b4 : 0xf4f0ff) | GLOW),
});
/** One flower more than they had planted: a stalk with a bend at the top of it, and one white orchid. */
const orchid = () => {
  const at = [0, 13.4, 2.6];
  const lobe = (a, r, l) => ell('petal', [at[0] + sin(a) * l, at[1] + cos(a) * l, at[2] - 0.2], [r, l * 0.86, 0.62], { rot: [0, 0, -a], hard: true });
  return carveEven({
    K: 2.2, box: [-6.4, 6.4, 0, 20, -3, 5], core: PETAL[3],
    shapes: [path('stem', [[0, 0, 0], [0, 7, -1], [0, 13, -0.4], [0, 13.6, 1.8]], 0.62, 0.5), pair(ell('leaf', [2.2, 1.8, 0.4], [2.4, 0.6, 1.2], { rot: [0, 0, 0.5], hard: true })), lobe(0, 1.5, 2.8), pair(lobe(1.2, 2, 2.9)), pair(lobe(2.5, 1.4, 2.7)), ell('lip', [0, 12.6, 3.4], [1, 1.3, 1], { hard: true })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'stem' || q.tag === 'leaf' ? flat(q, LEAF, 0.1) : q.tag === 'lip' ? ROSE[3] | GLOW : toneAt(PETAL, clamp01(0.62 + hypot(q.x, q.y - at[1]) * 0.08)) | GLOW),
  });
};

let form = null;
export function siccaraForm() {
  if (form) return form;
  const { petals: P, links, legs } = SICC;
  const thick = [4.8, 4.7, 4, 3, 1.8];
  form = joinForms([], 0.05, [
    ['body', waist], ['chest', breast], ['lip', lip], ['head', face], ['spot', spot], ['jawL', jaw, { twin: 'jawR' }],
    ['feelerL', feeler(0.7, 0.55), { twin: 'feelerR' }], ['tipL', feeler(0.55, 0.36), { twin: 'tipR' }],
    ...links.map((l, i) => [`tail${i}`, link(l, thick[i], thick[i + 1], i)]),
    ['back', bloom(P.back, 0.46, { cup: 0.3, arch: 0.1, full: 0.56 })],
    ['wingL', bloom(P.wing, 0.34, { cup: 0.2, arch: 0.12, full: 0.6, wave: 1.1, lean: true }), { twin: 'wingR' }],
    ['sideL', bloom(P.side, 0.5, { cup: 0.26, arch: 0.08, full: 0.5, point: 0.2, lean: true }), { twin: 'sideR' }],
    ['underL', bloom(P.under, 1.4, { cup: 0.14, arch: 0.06, full: 0.66, wave: 1.3, lean: true }), { twin: 'underR' }],
    ['upperL', upper, { twin: 'upperR' }], ['foreL', fore, { twin: 'foreR' }], ['bladeL', blade, { twin: 'bladeR' }],
    ...legs.flatMap((l, i) => [[`thighL${i}`, thigh(l.upper), { twin: `thighR${i}` }], [`shinL${i}`, shin(l.lower - 3.4), { twin: `shinR${i}` }]]), ['nail', foot],
    ['shed', shed], ['moth', wing], ['orchid', orchid],
  ]);
  return form;
}
