import { carveEven, carveForm, clamp01, ell, horn, joinForms, less, loft, pair, path, sleeves, toneAt } from './giantForm.js';
import { BARK, CANE, HORN, LEAF, LIT, ROSES, SAP, THORN, YOUNG, bark, cane, leaf, leafOn, moss, spike, thorn, tri } from './briarPaint.js';

/**
 * The Thornling, carved in pieces: one of the Briar Queen's own brood, the size of a big dog. A cage of living briar canes
 * woven round a glowing seed; a stalk of lapped bark, and on it the mask of a mantis with amber eyes and two hooked thorns for
 * jaws; forelegs that are little scythes, four canes for the rest; a rose on its back that opens and shuts, and a fern's curl
 * for a tail.
 *
 * One unit is 0.05 m, +z the way it faces, x > 0 its left. It is carved where it stands over the ground, but for its legs, which
 * hang straight down from the hip, their outer side towards +z, and one petal, which stands up from its hinge and faces +z.
 */
const { PI, abs, cos, hypot, max, sin } = Math;
const K = 2;

export const THORNLING_ROSES = Object.keys(ROSES);
/** Where the joints are, over the ground, and the legs, from the front: what each hangs from, its hip, which way it points (from straight ahead), how far out it stands, and its bones. */
export const THORNLING = {
  body: [0, 11, -1], chest: [0, 11.4, 5.6], head: [0, 16.4, 12.4], jaw: [1.5, 13.4, 16.2], feeler: [1.3, 19.4, 13.6], rose: [0, 17.4, -2.8], tail: [0, 12, -11.4], curl: [0, 17.4, -17.4],
  legs: [
    { on: 'chest', hip: [2.9, 11.6, 9], out: 0.62, stand: 10.4, upper: 8.6, lower: 10.8 },
    { on: 'body', hip: [4.2, 9.8, 2.4], out: 1.5, stand: 12.2, upper: 9.4, lower: 11.6 },
    { on: 'body', hip: [3.9, 9.8, -5.6], out: 2.28, stand: 13, upper: 9.8, lower: 12.2 },
  ],
  /** How far the joint of its foot is off the ground: it stands on the point of a thorn. */
  sole: 0.6,
  /** Its petals, a ring at a time from the outside: how many, how far from the middle they are hinged, how big. */
  petals: [[5, 1.5, 1], [4, 0.9, 0.72]],
};

/* ------------------------------------------------------------ the cage and its seed ------------------------------------------------------------ */

const FRONT = [0, 11, 7.4];
const REAR = [0, 11.4, -12.6];
/** A cane from the knot in front to the knot behind, `a` round the cage, and turning `twist` further round it as it goes. */
const ribAt = (a, twist, fat = 1) => Array.from({ length: 9 }, (_, i) => {
  const t = i / 8;
  const out = sin(PI * t) ** 0.62 * fat;
  const w = a + twist * (t - 0.5);
  return [FRONT[0] + sin(w) * 6 * out, FRONT[1] + (REAR[1] - FRONT[1]) * t + cos(w) * (cos(w) > 0 ? 5.6 : 4.6) * out, FRONT[2] + (REAR[2] - FRONT[2]) * t];
});
const RIBS = [
  ...[1, -1].flatMap((s) => [[0.62, 0.6, 0.85], [1.86, 0.8, 0.8], [2.62, 0.5, 0.85], [1.3, -1.1, 0.62]].map(([a, twist, r]) => [s * a, s * twist, r])), [PI, 0.2, 0.8],
];
const body = () => carveForm({
  K, pivot: THORNLING.body, box: [-9, 9, 4, 21, -15, 9], blend: 0.5, core: CANE[0], skin: 0.7,
  shapes: [
    ell('seed', [0, 10.8, -2.6], [4.1, 3.9, 5.2], { hard: true }),
    ...RIBS.map(([a, twist, r]) => Object.assign(path('cane', ribAt(a, twist, r < 0.7 ? 1.08 : 1), r, r * 0.86, { hard: true }), { n: 4 })),
    // What it is tied up with: two canes that go round.
    ...[[-6.4, 0.2], [2, 1.9]].map(([z, from]) => Object.assign(path('cane', Array.from({ length: 13 }, (_, i) => {
      const a = from + (i / 12) * PI * 1.86;
      const t = (FRONT[2] - z) / (FRONT[2] - REAR[2]);
      const R = 1.08 * sin(PI * t) ** 0.62;
      return [sin(a) * 6 * R, 11.2 + cos(a) * (cos(a) > 0 ? 5.6 : 4.6) * R, z + sin(a * 2 + 1) * 1.1];
    }), 0.62, 0.55, { hard: true }), { n: 5 })),
    ell('knot', [0, 11, 6.6], [2.6, 2.6, 2]), ell('knot', [0, 11.6, -11.8], [2.1, 2, 1.8]),
    ell('moss', [0, 16.4, -2.8], [3.5, 1.3, 3.7], { hard: true }), pair(ell('moss', [4, 14.2, -7], [1.5, 1.2, 1.9], { hard: true })), pair(ell('knot', [4.1, 9.8, 2.4], [1.7, 1.7, 1.7])), pair(ell('knot', [3.8, 9.8, -5.6], [1.7, 1.7, 1.7])),
    // Thorns down its back on either side of the rose, and along its flanks.
    ...[[3.1, 15.7, 3.4, 0.4, 3.4], [4.3, 15.6, -0.6, 0.55, 4.2], [4.2, 15.6, -5, 0.5, 4.4], [2.6, 15.3, -8.8, 0.35, 3.6]].flatMap(([x, y, z, o, len]) => [spike([x, y, z], [o, 1, -0.4], len, 1), spike([-x, y, z], [-o, 1, -0.4], len, 1)]),
    ...[[6, 11.6, 0.6, 2.4], [6, 11, -4.4, 2.8], [4.6, 11.6, -9.4, 2.4]].flatMap(([x, y, z, len]) => [spike([x, y, z], [1, 0.3, -0.5], len, 0.8), spike([-x, y, z], [-1, 0.3, -0.5], len, 0.8)]),
    leafOn([4.4, 14.6, 1.6], [8.2, 14, 4], 1.5), leafOn([-5, 13.8, -3], [-8.6, 14.8, -5.2], 1.5), leafOn([4.6, 13.2, -8.4], [7.6, 12.6, -11.6], 1.5), leafOn([-3.4, 15.4, 2.6], [-6.4, 17, 4.6], 1.3), leafOn([-3.4, 14.2, -9], [-6.4, 14, -12], 1.4), leafOn([3.8, 8.4, -7], [7, 7.2, -9], 1.3), leafOn([-4, 7.4, 0.4], [-6.8, 6, 1.8], 1.3),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'seed') {
      if (q.d > 0) return 0;
      // A kernel of light in a husk that is split along its length.
      const split = tri((Math.atan2(x, y - 10.8) / PI) * 3 + z * 0.09);
      return split < 0.2 ? SAP[0] : SAP[split < 0.36 ? 1 : split < 0.6 ? 2 : split < 0.84 ? 3 : 4];
    }
    // What faces the seed is lit by it.
    if (q.d <= 0 && tag !== 'moss' && tag !== 'leaf') {
      const [a, b, c] = [-x, 10.8 - y, (-2.6 - z) * 0.4];
      const l = hypot(a, b, c);
      if (l < 6.6 && (q.nx * a + q.ny * b + q.nz * c) / l > 0.3) return toneAt(LIT, clamp01((q.nx * a + q.ny * b + q.nz * c) / l - 0.2 - max(0, l - 4) * 0.12));
    }
    if (tag === 'cane') return cane(q);
    if (tag === 'thorn') return thorn(q);
    if (tag === 'leaf') return leaf(q);
    if (tag === 'moss') return moss(q);
    return bark(q, -0.06);
  },
});

/** Its stalk: bark in three lapped plates, moss in the laps, and a collar of thorns. */
const chest = () => carveEven({
  K, pivot: THORNLING.chest, box: [-6.6, 6.6, 7, 20.4, 3, 16], blend: 0.8, core: BARK[0], skin: 0.7,
  shapes: [
    sleeves('bark', [[0, 11, 5], [0, 12.6, 9.6], [0, 16.2, 12.6]], 3.3, 1.9, 3, 0.8), pair(ell('hip', [2.8, 11.4, 9], [1.9, 1.9, 1.9], { hard: true })), ell('moss', [0, 14.6, 7], [2, 1, 1.7], { hard: true }),
    pair(spike([1.9, 14.8, 7.6], [0.7, 1, -0.5], 3.6, 1)), pair(spike([1.7, 16.6, 10.8], [0.8, 0.8, -0.6], 2.8, 0.86)), pair(spike([2.8, 10, 5.4], [1, -0.1, 0.4], 2, 0.7)),
  ],
  paint(q) {
    if (q.tag === 'thorn') return thorn(q);
    if (q.tag === 'moss') return moss(q);
    if (q.tag === 'hip') return bark(q, 0.02);
    const t = q.shape.along(q.x, q.y, q.z) * 3;
    const lap = t - Math.floor(t);
    return lap < 0.13 && t > 0.5 ? (q.d > 0 ? 0 : toneAt(YOUNG, clamp01(0.36 + q.ny * 0.3))) : bark(q, lap > 0.84 ? 0.16 : 0);
  },
});

/* ------------------------------------------------------------ its mask ------------------------------------------------------------ */

const EYE = [3.4, 17.6, 15];
const head = () => carveEven({
  K: 2.5, pivot: THORNLING.head, box: [-7, 7, 11, 25, 9.6, 19.4], blend: 0.7, core: BARK[0], skin: 0.6,
  shapes: [
    loft('mask', 'y', [[11.8, 0, 16.4, 0.7, 1, 0.8], [13.2, 0, 15.9, 1.6, 1.5, 1.6], [15, 0, 15.2, 2.3, 1.8, 2.2], [17, 0, 14.4, 2.9, 1.9, 2.6], [18.8, 0, 13.8, 2.9, 1.6, 2.2], [20, 0, 13.2, 1.8, 1, 1.4]]),
    pair(ell('eye', EYE, [1.75, 2.5, 1.8], { hard: true, rot: [0.1, 0, -0.5] })),
    pair(less(ell('lid', EYE, [2.2, 3, 2.25], { hard: true, rot: [0.1, 0, -0.5] }), { d: (x, y, z) => (y - EYE[1]) * 0.86 - (x - EYE[0]) * 0.5 - (z - EYE[2]) * 0.3 - 0.6 })),
    path('ridge', [[0, 20.2, 14], [0, 17.4, 16.5], [0, 13.4, 17.6]], 0.75, 0.5, { hard: true }),
    pair(horn('crest', [2, 19.6, 13], [0.55, 1, -0.5], 4.4, 1, [0.5, 0, -1])), horn('crest', [0, 20, 12.8], [0, 1, -0.5], 3, 0.8),
    pair(horn('crest', [2.2, 14, 15], [1, -0.2, -0.2], 1.7, 0.6)),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'crest') return thorn(q, -0.02);
    if (tag === 'ridge') return q.d > 0 ? 0 : BARK[q.nz > 0.4 || q.ny > 0.4 ? 5 : 4];
    if (tag === 'lid') return bark(q, 0.14);
    if (tag !== 'eye') return y < 13 ? (q.d > 0 ? 0 : HORN[1]) : bark(q, 0.12);
    if (q.d > 0) return 0;
    // An insect's eye: amber, paler in the middle, with the dark spot that seems to follow whoever looks at it.
    const [a, b] = [abs(x) - EYE[0], y - EYE[1]];
    const r = hypot((a * 0.88 + b * 0.48) / 1.2, (b * 0.88 - a * 0.48) / 2);
    if (z < EYE[2] - 0.5) return SAP[0];
    return hypot(a + 0.2, b + 0.4) < 0.5 ? 0x1a0602 : SAP[r > 1 ? 0 : r > 0.76 ? 1 : r > 0.42 ? 2 : 3];
  },
});
/** The left jaw: a thorn as long as a hand, hooked in at the point, with a tooth on its inner side. */
const jaw = () => carveForm({
  K: 2.4, pivot: THORNLING.jaw, box: [-0.6, 6, 9.4, 15.4, 14.6, 25], blend: 0.3, core: HORN[0], skin: 0.5,
  shapes: [
    ell('root', [1.7, 13.4, 16.2], [1.2, 1.2, 1.2], { hard: true }), path('hook', [[1.7, 13.2, 16.4], [3.9, 12.3, 18.8], [3.7, 11.5, 21.4], [1.6, 11.1, 23.6]], 1.15, 0.34, { hard: true }),
    horn('tooth', [3.2, 12, 20.4], [-1, -0.1, 0.4], 1.8, 0.62), horn('tooth', [3.2, 12.6, 18.6], [-1, -0.1, 0.4], 1.4, 0.56),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'root' ? bark(q) : q.tag === 'tooth' ? THORN[4] : toneAt(THORN, clamp01(0.02 + q.shape.along(q.x, q.y, q.z) * 0.72 + q.ny * 0.2))),
});
/** The left feeler: a tendril with a leaf at the end of it. */
const feeler = () => carveForm({
  K, pivot: THORNLING.feeler, box: [0, 11, 18, 30, 7, 17.6], blend: 0.2, core: YOUNG[0], skin: 0.5,
  shapes: [Object.assign(path('cane', [THORNLING.feeler, [2.8, 23, 15.6], [5.2, 26, 14.6], [7, 27.4, 12.6]], 0.55, 0.34, { hard: true }), { n: 4 }), leafOn([6.6, 27.2, 13], [9.6, 27.6, 8.4], 1.5)],
  paint: (q) => (q.tag === 'leaf' ? leaf(q, 0.1) : q.d > 0 ? 0 : toneAt(YOUNG, clamp01(0.5 + q.ny * 0.3))),
});

/* ------------------------------------------------------------ rose and tail ------------------------------------------------------------ */

/** The rose's heart: petals still rolled, on five green sepals. */
const heart = (kind) => () => carveForm({
  K: 2.4, pivot: THORNLING.rose, box: [-4.2, 4.2, 16, 23.4, -7, 1.4], blend: 0.4, core: ROSES[kind][0], skin: 0.5,
  shapes: [
    ell('bud', [0, 19.8, -2.8], [1.9, 2.5, 1.9], { hard: true }),
    ...Array.from({ length: 5 }, (_, i) => leafOn([0, 17.4, -2.8], [sin((i + 0.5) * 1.2566) * 4, 17.2, -2.8 + cos((i + 0.5) * 1.2566) * 4], 1.05)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'leaf') return leaf(q, 0.14);
    const [x, z] = [q.x, q.z + 2.8];
    const roll = tri(Math.atan2(x, z) / (PI * 2) + hypot(x, z) * 0.55 + q.y * 0.12);
    return ROSES[kind][roll < 0.24 ? 0 : q.y > 21.4 ? 3 : roll < 0.6 ? 1 : 2];
  },
});
/** One petal, cupped, standing on its hinge and leaning over the bud behind it. */
const petal = (kind) => () => carveForm({
  K: 2.4, box: [-3, 3, -0.4, 5.6, -2, 3], blend: 0.3, core: ROSES[kind][1], skin: 0.4,
  shapes: [{
    tag: 'petal', hard: true,
    d(x, y, z) {
      const [a, b, c] = [x, y - 2.6, z + 1.2];
      const ball = abs(Math.sqrt(a * a * 0.8 + b * b * 0.7 + c * c) - 2.7) - 0.34;
      return max(ball, -z - 0.6, hypot(x / 2.5, (y - 2.7) / (y > 2.7 ? 2.4 : 2.9)) * 2.4 - 2.4);
    },
  }],
  paint(q) {
    if (q.d > 0) return 0;
    const edge = hypot(q.x / 2.5, (q.y - 2.7) / (q.y > 2.7 ? 2.4 : 2.9));
    return ROSES[kind][edge > 0.82 && q.y > 2 ? 4 : q.y < 1.2 ? 1 : edge > 0.5 ? 3 : 2];
  },
});
/** A fern's curl, in two: the stem, and the roll at the end of it. */
const tail = () => carveForm({
  K, pivot: THORNLING.tail, box: [-3, 3, 9.4, 20.6, -20.4, -9.4], blend: 0.3, core: YOUNG[0], skin: 0.6,
  shapes: [
    Object.assign(path('cane', [THORNLING.tail, [0, 12.4, -14.6], [0, 14.6, -17], THORNLING.curl], 1.5, 1.05, { hard: true }), { n: 3 }), spike([0, 13.4, -14.6], [0, 1, 0.2], 2.6, 0.7), spike([0, 13.6, -17], [0, -0.3, -1], 2.4, 0.7),
    leafOn([0.6, 14.8, -17.2], [2.8, 16.2, -18.8], 0.9), leafOn([-0.6, 14.8, -17.2], [-2.8, 16.2, -18.8], 0.9),
  ],
  paint: (q) => (q.tag === 'thorn' ? thorn(q) : q.tag === 'leaf' ? leaf(q, 0.1) : cane(q, 0.5)),
});
const ROLL = Array.from({ length: 15 }, (_, i) => {
  const a = PI - (i / 14) * PI * 3;
  const r = 3.5 - (i / 14) * 2.7;
  return [0, 20.6 + sin(a) * r, -14 + cos(a) * r];
});
const curl = () => carveForm({
  K, pivot: THORNLING.curl, box: [-2.4, 2.4, 15.4, 26.4, -20.4, -8], blend: 0.2, core: YOUNG[0], skin: 0.6,
  shapes: [
    path('fern', [THORNLING.curl, ...ROLL], 1.1, 0.7, { hard: true }),
    // The leaves it has not opened yet, along the outside of the roll.
    ...ROLL.slice(0, 8).map(([, y, z], i) => ell('frond', [0, 20.6 + (y - 20.6) * 1.28, -14 + (z + 14) * 1.28], [1.5 - i * 0.08, 0.66, 0.66], { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'frond') return LEAF[abs(q.x) > 0.8 ? 4 : 3];
    return toneAt(YOUNG, clamp01(0.4 + q.ny * 0.2 + q.shape.along(q.x, q.y, q.z) * 0.36));
  },
});

/* ------------------------------------------------------------ its legs ------------------------------------------------------------ */

/** From the hip to the knee: a cane, with a thorn over the knee. */
const thigh = (long, r) => () => carveForm({
  K, box: [-2, 2, -long - 1.6, 1.6, -2.4, 4.4], blend: 0.4, core: CANE[0], skin: 0.6,
  shapes: [
    Object.assign(path('cane', [[0, 0.6, 0], [0, -long * 0.5, 0.5], [0, -long, 0]], r, r * 0.8, { hard: true }), { n: 2.5 }), ell('knee', [0, -long, 0], [r * 1.12, r * 1.12, r * 1.16], { hard: true }),
    horn('thorn', [0, -long + 0.2, 0.6], [0, -0.35, 1], 3, 0.85), horn('thorn', [0, -long * 0.48, 1.2], [0, -0.4, 1], 1.8, 0.62),
  ],
  paint: (q) => (q.tag === 'thorn' ? thorn(q) : q.tag === 'knee' ? bark(q, 0.06) : cane(q)),
});
/** From the knee to the ground: a thorn all of it. */
const shin = (long) => () => carveForm({
  K, box: [-1.8, 1.8, -long - 0.5, 1.2, -2, 4], blend: 0.4, core: CANE[0], skin: 0.6,
  shapes: [Object.assign(path('shin', [[0, 0, 0], [0, -long * 0.3, 0.9], [0, -long * 0.66, 0.7], [0, -long - 0.1, 0]], 1, 0.3, { hard: true }), { n: 3 }), horn('thorn', [0, -long * 0.32, 1.6], [0, -0.7, 1], 1.7, 0.6)],
  paint: shinPaint,
});
function shinPaint(q) {
  if (q.d > 0) return 0;
  if (q.tag !== 'shin') return thorn(q);
  const t = q.shape.along(q.x, q.y, q.z);
  return t < 0.5 ? cane(q) : toneAt(THORN, clamp01((t - 0.5) * 1.5 + q.nz * 0.12));
}
/** The forelegs': a scythe, its edge in towards its owner and toothed. */
const scythe = (long) => () => carveForm({
  K: 2.3, box: [-1.6, 1.6, -long - 0.5, 1.4, -2.6, 5], blend: 0.4, core: CANE[0], skin: 0.5,
  shapes: [
    { ...path('shin', [[0, 0, 0], [0, -long * 0.26, 1.7], [0, -long * 0.62, 2], [0, -long - 0.1, 0]], 1.45, 0.3, { hard: true, flat: 0.62 }) },
    ...[0.24, 0.4, 0.56].map((t, i) => horn('tooth', [0, -long * t, 0.7 + i * 0.1], [0, -0.7, -1], 1.7 - i * 0.2, 0.56)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'tooth') return THORN[4];
    const t = q.shape.along(q.x, q.y, q.z);
    // The back of it is horn; the edge is as red as if it had been used.
    return t < 0.14 ? bark(q, 0.1) : q.nz < -0.3 || t > 0.86 ? THORN[t > 0.6 ? 4 : 3] : toneAt(HORN, clamp01(0.4 + q.nz * 0.3 + t * 0.2 + q.nx * q.nx * 0.1));
  },
});

let form = null;
export function thornlingForm() {
  return (form ||= joinForms([], 0.05, [
    ['body', body], ['chest', chest], ['head', head], ['jawL', jaw, { twin: 'jawR' }], ['feelerL', feeler, { twin: 'feelerR' }], ['tail', tail], ['curl', curl],
    ...THORNLING_ROSES.flatMap((kind) => [[`heart-${kind}`, heart(kind)], [`petal-${kind}`, petal(kind)]]),
    ...THORNLING.legs.flatMap(({ upper, lower }, i) => [[`thighL${i}`, thigh(upper, i ? 1.05 : 1.35), { twin: `thighR${i}` }], [`shinL${i}`, (i ? shin : scythe)(lower), { twin: `shinR${i}` }]]),
  ]));
}
