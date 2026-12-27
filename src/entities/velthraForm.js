import { carveEven, carveForm, clamp01, ell, horn, joinForms, less, loft, pair, path, sleeves, table, toneAt, vnoise } from './giantForm.js';
import { BARK, CANE, HORN, LEAF, LIT, QUEEN, ROSES, SAP, THORN, YOUNG, bark, cane, leaf, leafBy, moss, petals, rose, spike, thorn, tri } from './briarPaint.js';

/**
 * Velthra, the Briar Queen, carved in pieces: a mantis as tall as a house, grown and not born. Lapped elm bark over a pod of
 * woven briar canes with her brood's seeds glowing in a row inside it; a long throat in five sleeves of bark, a collar of
 * leaves standing up behind her face, and on her face a mask of pale bark with amber eyes; a coronet of black thorns with roses
 * grown through it; scythes of blackthorn with red edges; two leaves folded along her back for wings, and under them two fans
 * of petal with an eye on each, which nobody sees until she opens them; and a train of roots behind her.
 *
 * One unit is 0.05 m (and she is drawn twice as large), +z the way she faces, x > 0 her left. She is carved where she stands over
 * the ground, but for her legs and her scythes, which hang straight down from the joint; her wings, which lie straight back
 * from the hinge; and a rose, which stands up on its stem.
 */
const { PI, abs, cos, hypot, max, min, sin, atan2, sqrt } = Math;
const mix = (a, b, t) => a + (b - a) * t;

export const VELTHRA = {
  body: [0, 34, 0], chest: [0, 38, 6], head: [0, 64, 14], crown: [0, 73, 14.6], jaw: [1.9, 59.4, 21.6], feeler: [2.2, 72.6, 18.8],
  tail: [[0, 33.4, -8], [0, 31.4, -25], [0, 28, -42], [0, 21, -56]],
  wing: [3.4, 45, -1], hind: [2.6, 43.4, -2],
  arm: [6.6, 57, 13], elbow: [10.6, 50, 24], wrist: [12.6, 64.4, 35.4],
  legs: [
    { on: 'body', hip: [8, 31, 4], out: 1.06, stand: 29.5, upper: 24, lower: 44 },
    { on: 'body', hip: [7, 30, -6], out: 2.36, stand: 35, upper: 25, lower: 46 },
  ],
  /** How far the joint of her foot is off the ground: she stands on roots. */
  sole: 3,
  /** The point of a scythe, from the joint it hangs from. */
  point: [0, -30.6, -6],
  /** Where the roses are that open when she is angry: what each hangs from, where, which way it faces, how big it is. */
  blooms: [
    ['chest', [6.4, 60.6, 8.6], [0.7, 0.6, -0.5], 1], ['chest', [-6.4, 60.6, 8.6], [-0.7, 0.6, -0.5], 1], ['chest', [0, 47.6, 4], [0, 0.6, -1], 0.86],
    ['body', [7.4, 40.4, -1.4], [0.9, 0.7, 0], 0.9], ['body', [-7.4, 40.4, -1.4], [-0.9, 0.7, 0], 0.9],
    ['train', [1.6, 25, -56], [0.3, 1, -0.5], 0.8],
  ],
};
const S = VELTHRA;

/** Her own bark: in the deepest of its cracks the sap shows. */
function skin(q, more = 0) {
  if (q.d > 0) return 0;
  const crack = tri(vnoise(q.x * 0.34, q.y * 0.11, q.z * 0.34, 611) * 5);
  if (crack < 0.06 && vnoise(q.x * 0.1, q.y * 0.1, q.z * 0.1, 40) > 0.7) return SAP[1];
  if (crack < 0.1) return BARK[1];
  return toneAt(BARK, clamp01(0.42 + q.ny * 0.24 + q.nz * 0.08 - q.crease * 0.3 + more));
}

/* ------------------------------------------------------------ the pod ------------------------------------------------------------ */

const POD = table([[-62, 16, 2.2], [-57, 20.4, 4.4], [-51, 24, 7.4], [-43, 27.4, 10.4], [-35, 29.6, 12.2], [-26, 31.2, 12.8], [-17, 32.6, 11.4], [-10, 33.4, 8.8], [-4, 33.8, 6.2]]);
/** The middle of the pod and how far it is through, at `z`. */
const across = (z) => {
  const [a, b, f] = POD.at(z);
  return [mix(a[1], b[1], f), mix(a[2], b[2], f)];
};
const TALL = 0.86;
/** The seeds in it: where, and how big. */
const SEEDS = [[-13, 5.4], [-21, 7.4], [-29.4, 8.4], [-38, 7.8], [-46.4, 6], [-53.4, 3.8]].map(([z, r]) => [across(z)[0] - 1.6, z, r]);
/** Where each of the plates along its back begins; each lies over the one behind it. */
const LAP = 8.4;
const lapAt = (z) => (-7.6 - z) / LAP;

/** The bark along her back, from `z1` back to `z0`. */
const plates = (z0, z1) => ({
  tag: 'plate', hard: true,
  d(x, y, z) {
    const [cy, R] = across(z);
    const up = (y - cy) / TALL;
    const r = sqrt(x * x + up * up);
    const lap = lapAt(z) - Math.floor(lapAt(z));
    // Each flares at its hinder edge, and comes to a point low on her side.
    const d = abs(r - R - 0.5 - 1.7 * lap * lap) - 0.75;
    const rim = 1.34 + 0.5 * (1 - abs(lap * 2 - 1));
    return max(d * 0.9, (atan2(abs(x), up) - rim) * R * 0.85, z - z1, z0 - z);
  },
});
const pod = (i) => () => {
  const [z1, z0] = [S.tail[i][2] + 1, S.tail[i + 1][2] - 1];
  const at = (a, z, more = 0) => { const [cy, R] = across(z); return [sin(a) * (R + more), cy + cos(a) * (R + more) * TALL, z]; };
  const steps = (n) => Array.from({ length: n + 1 }, (_, k) => k / n);
  const laps = [0, 1, 2, 3, 4, 5].map((k) => -7.6 - (k + 1) * LAP).filter((z) => z > z0 && z < z1);
  return carveForm({
    K: 1.3, pivot: S.tail[i], box: [-17, 17, 10, 50, z0 - 2, z1 + 2], blend: 0.5, core: CANE[0], skin: 0.9,
    shapes: [
      ...SEEDS.filter(([, z, r]) => z - r * 0.6 < z1 && z + r * 0.6 > z0).map(([y, z, r]) => ({ ...less(ell('seed', [0, y, z], [r, r * 0.8, 4.6], { hard: true }), { d: (a, b) => y + r * 0.34 - b }), at: [y, z] })),
      plates(z0, z1),
      // The canes run from end to end of her under the bark, over and under one another.
      ...[1.86, 2.34, 2.84, -2.84, -2.34, -1.86].map((a, k) => Object.assign(path('cane', steps(9).map((t) => {
        const z = mix(z1, z0, t);
        return at(a + 0.26 * sin(z * 0.3 + k * 2.1), z, 0.3 + 0.7 * sin(z * 0.6 + k * PI));
      }), 1.1, 1.1, { hard: true }), { n: 5 })),
      ...[z1 - 1.2, ...laps, z0 + 1.2].map((z, k) => Object.assign(path('cane', steps(12).map((t) => at(1.5 + t * 3.28, z + 1.1 * sin(t * 9 + k), 0.4)), 1.15, 1.15, { hard: true }), { n: 5 })),
      ...laps.concat(z0 + 1).flatMap((z) => { const [cy, R] = across(z); return [spike([0, cy + (R + 1.6) * TALL, z + 1.6], [0, 1, -0.7], 2.4 + R * 0.3, 0.6 + R * 0.075), ...[1, -1].map((s) => spike(at(s * 1.05, z + 2, 1.4), [s, 0.5, -0.8], 1.8 + R * 0.24, 0.5 + R * 0.06))]; }),
    ],
    paint(q) {
      const { x, y, z, tag } = q;
      if (tag === 'seed') {
        if (q.d > 0) return 0;
        const [cy, cz] = q.shape.at;
        const split = tri((atan2(x, y - cy) / PI) * 3 + (z - cz) * 0.05);
        return split < 0.18 ? SAP[0] : SAP[split < 0.34 ? 1 : split < 0.6 ? 2 : split < 0.86 ? 3 : 4];
      }
      if (q.d > 0) return 0;
      if (tag === 'thorn') return thorn(q);
      // Whatever faces the seeds is lit by them.
      const [cy, R] = across(z);
      if (tag === 'cane') {
        const inside = -(q.nx * x + q.ny * (y - cy)) / (hypot(x, y - cy) || 1);
        if (inside > 0.25) return toneAt(LIT, clamp01(inside - 0.1));
        return cane(q);
      }
      const r = hypot(x, (y - cy) / TALL);
      const lap = lapAt(z) - Math.floor(lapAt(z));
      if (r < R + 0.2 + 1.7 * lap * lap) return toneAt(LIT, 0.2);
      // Green at the edge it is growing by.
      if (lap > 0.88) return toneAt(YOUNG, clamp01(0.42 + q.ny * 0.34));
      return skin(q, lap < 0.16 ? -0.2 : lap * 0.12);
    },
  });
};
/** What she trails: the end of the pod, and roots. */
const ROOTS = [[0, 74, 1.6], [4.6, 77, 1.5], [-5, 78, 1.5], [9.6, 73, 1.3], [-9.2, 71, 1.3], [2.4, 82, 1.1], [-2.8, 80, 1.1]];
const train = () => carveForm({
  K: 1.36, pivot: S.tail[3], box: [-14, 14, 0, 34, -85, -53], blend: 1.4, core: BARK[0], skin: 0.9,
  shapes: [
    loft('stump', 'z', [[-64, 0, 15.4, 2.2, 2, 2], [-60, 0, 18, 3.6, 3.2, 3.2], [-55, 0, 21.4, 5.4, 4.8, 4.8]]),
    ...ROOTS.map(([x, z, r], k) => path('root', [[x * 0.2, 18, -58], [x * 0.34, 12.6 - (k % 3), -63], [x * 0.7 + sin(k * 2) * 1.2, 5.6, -mix(63, z, 0.5)], [x + sin(k * 3) * 1.4, 2.4, -z + 1.6], [x * 1.16, 1.2 + (k % 2), -z - 2]], r + 0.5, 0.42)),
    spike([0, 25, -58], [0, 1, -0.7], 4.4, 1.1), ...[1, -1].map((s) => spike([s * 3.6, 22.4, -58], [s, 0.6, -0.7], 3.6, 0.9)),
    leafBy([1.6, 24, -57.4], [6.4, 26.4, -62], 1.9, [0.2, 1, 0.2]), leafBy([-1.6, 24, -57.4], [-5.6, 27, -61.4], 1.9, [-0.2, 1, 0.2]), leafBy([0, 23, -59], [0.6, 23.4, -65.4], 1.9, [0, 1, 0.1]),
  ],
  paint(q) {
    if (q.tag === 'thorn') return thorn(q);
    if (q.tag === 'leaf') return leaf(q);
    if (q.tag !== 'root') return skin(q);
    if (q.d > 0) return 0;
    const t = q.shape.along(q.x, q.y, q.z);
    return tri(t * 13) < 0.16 ? BARK[1] : toneAt(BARK, clamp01(0.26 + q.ny * 0.24 + t * 0.3 - q.crease * 0.24));
  },
});

/* ------------------------------------------------------------ trunk and throat ------------------------------------------------------------ */

const body = () => carveEven({
  K: 1.38, pivot: S.body, box: [-15, 15, 22, 50, -15, 13], blend: 1.4, core: BARK[0], skin: 0.9,
  shapes: [
    loft('hull', 'z', [[-13, 0, 33.6, 5.4, 5, 5.2], [-7, 0, 33.4, 6.8, 6, 5.8], [-1, 0, 33.8, 6.8, 6.2, 5.8], [5, 0, 35.4, 5.8, 5.6, 5], [11, 0, 38.4, 4.2, 4.4, 4]]),
    ...S.legs.map((l) => pair(ell('hip', l.hip, 3.5, { hard: true }))),
    ell('plate', [0, 35.6, -5.4], [8.2, 7.2, 6.8], { hard: true }), ell('plate', [0, 37.2, 1.4], [7.4, 6.6, 6.2], { hard: true }), ell('plate', [0, 39.2, 7], [5.8, 5.6, 5.2], { hard: true }),
    // She is laced up underneath.
    ...[[7, 1], [1, -5], [-4, -10]].map(([a, b]) => Object.assign(path('cane', [[7.6, 33, a], [5, 28.8, (a * 2 + b) / 3], [0, 27, (a + b) / 2]], 1, 1, { hard: true }), { n: 3 })),
    ...[[1, 7], [-5, 1], [-10, -4]].map(([a, b]) => Object.assign(path('cane', [[7.6, 32.6, a], [5, 28.4, (a * 2 + b) / 3], [0, 26.8, (a + b) / 2]], 0.9, 0.9, { hard: true }), { n: 3 })),
    pair(ell('sap', [2.8, 28, 1], [1.3, 1.1, 1.5], { hard: true })), pair(ell('sap', [2.8, 27.8, -4.8], [1.3, 1.1, 1.5], { hard: true })),
    spike([0, 44, 5], [0, 1, -0.7], 5, 1.2), spike([0, 42.8, -2], [0, 1, -0.7], 5.4, 1.3),
    ...[[3.6, 42.8, 6.6, 0.6, 4.6], [5.2, 41.4, 1.6, 0.9, 5.6], [6.4, 39.6, -5, 1, 5.6]].map(([x, y, z, o, len]) => pair(spike([x, y, z], [o, 0.9, -0.6], len, 1.2))),
    pair(ell('moss', [3.8, 41.6, -2.2], [2.6, 1.3, 2.4], { hard: true })), pair(ell('moss', [7.6, 34.4, -1.4], [1.6, 2, 2.2], { hard: true })),
    // Leaves over her hips, like the skirts of a coat.
    pair(leafBy([8.4, 36, 0.6], [15, 26.4, -1.6], 2.8, [1, 0.5, 0])), pair(leafBy([7.6, 36, -3.6], [13.4, 25, -7.6], 2.8, [1, 0.5, -0.2])), pair(leafBy([7.2, 36.4, -8], [11.4, 27, -13.6], 2.5, [1, 0.5, -0.4])),
  ],
  paint(q) {
    switch (q.tag) {
      case 'cane': return cane(q);
      case 'thorn': return thorn(q);
      case 'moss': return moss(q);
      case 'leaf': return leaf(q);
      case 'sap': return q.d > 0 ? 0 : SAP[2];
      case 'hip': return bark(q, 0.06);
      case 'plate': return q.d > 0 ? 0 : q.crease > 0.75 ? toneAt(YOUNG, clamp01(0.4 + q.ny * 0.3)) : skin(q, 0.06);
      default: return skin(q, -0.08);
    }
  },
});

/** Her throat, her shoulders and the collar behind her face. */
const COLLAR = [0, 0.4, 0.8, 1.2, 1.6].map((a) => [a, 12.6 - 2.4 * (a / 1.6) ** 2]);
const chest = () => carveEven({
  K: 1.5, pivot: S.chest, box: [-20, 20, 33, 80, -9, 21], blend: 1, core: BARK[0], skin: 0.9,
  shapes: [
    sleeves('throat', [[0, 37, 5.4], [0, 45, 9.4], [0, 54, 11.6], [0, 62.6, 13.4]], 4.5, 3.1, 5, 1.1),
    loft('yoke', 'y', [[51, 0, 11, 3.6, 3.4, 4], [55, 0, 12, 6.4, 4, 4.6], [58, 0, 12.6, 6.8, 3.8, 4.4], [61, 0, 13, 4, 3.2, 3.6]], { hard: true }),
    pair(ell('hip', S.arm, 3, { hard: true })),
    ell('sap', [0, 56, 16], [1.5, 2.3, 1.2], { hard: true }), pair(path('setting', [[0, 59.4, 16], [2.4, 57.4, 16.4], [2.2, 54.4, 16], [0, 52, 15]], 0.7, 0.6, { hard: true })),
    // The collar: leaves standing up behind her head, a long thorn between each and the next.
    ...COLLAR.map(([a, high]) => {
      const [s, c] = [sin(a), cos(a)];
      const l = leafBy([s * 4.6, 58.6, 12 - c * 4], [s * 17, 59 + high, 11 - c * 13], 3.4, [s * 0.8, 1, -c * 0.8]);
      return a ? pair(l) : l;
    }),
    ...COLLAR.slice(1).map(([a, high]) => { const [s, c] = [sin(a - 0.2), cos(a - 0.2)]; return pair(spike([s * 5, 60, 11.6 - c * 4.4], [s * 0.95, 0.95, -c * 0.85], high + 5.6, 0.95)); }),
    ...[[41, 3.6], [46.4, 5.4], [51.6, 7]].map(([y, z], k) => pair(spike([1.8, y, z - 1.4], [0.6, 0.5, -1], 4.2 - k * 0.3, 1))),
    pair(spike([6, 60, 13.4], [0.8, 1, 0.1], 4.2, 1.05)), pair(ell('moss', [3.2, 60.4, 9.8], [2, 1, 1.6], { hard: true })),
  ],
  paint(q) {
    switch (q.tag) {
      case 'thorn': return thorn(q);
      case 'moss': return moss(q);
      case 'sap': return q.d > 0 ? 0 : SAP[q.y > 57 ? 4 : q.y > 55.4 ? 3 : 2];
      case 'setting': return q.d > 0 ? 0 : THORN[q.nz > 0.5 ? 4 : 2];
      case 'leaf': {
        if (q.d > 0) return 0;
        // Reddened at the tips, as if the frost had been at them.
        const t = q.shape.along(q.x, q.y, q.z);
        return t > 0.84 ? ROSES.crimson[t > 0.93 ? 3 : 2] : leaf(q, 0.06);
      }
      case 'throat': {
        const t = q.shape.along(q.x, q.y, q.z) * 5;
        const lap = t - Math.floor(t);
        if (q.d > 0) return 0;
        return lap < 0.1 && t > 0.5 ? toneAt(YOUNG, clamp01(0.4 + q.ny * 0.3)) : skin(q, lap > 0.84 ? 0.16 : 0.02);
      }
      default: return bark(q, 0.08);
    }
  },
});

/* ------------------------------------------------------------ her face ------------------------------------------------------------ */

const EYE = [6, 67.2, 18.4];
const EYED = [3, 4.5, 3.2];
/** Round her head, `a` from the front of it: where a thing in her crown stands. */
const ringAt = (a, r, y = 73) => [sin(a) * r, y, 14 + cos(a) * r * 0.86];
const SPIRES = [[0, 7.4, 1.1], [0.52, 6.4, 1], [1.38, 9.4, 1.15], [2.2, 13.4, 1.3], [PI, 15, 1.4]];
const head = () => carveEven({
  K: 2, pivot: S.head, box: [-13, 13, 52, 92, 0, 28], blend: 1, core: BARK[0], skin: 0.7,
  shapes: [
    loft('mask', 'y', [[55.6, 0, 22.4, 0.9, 1, 1], [57.6, 0, 21.8, 2, 2, 2], [60.6, 0, 20.4, 3.4, 2.8, 3.4], [64.4, 0, 18.8, 4.6, 3.2, 5], [68.4, 0, 17.2, 5.4, 3, 5], [71.8, 0, 16, 4.8, 2.4, 4], [74, 0, 15, 3, 1.4, 2.6]]),
    pair(ell('eye', EYE, EYED, { hard: true, rot: [0.1, 0, -0.5] })),
    pair(less(ell('lid', EYE, EYED.map((r) => r + 0.75), { hard: true, rot: [0.1, 0, -0.5] }), { d: (x, y, z) => (y - EYE[1]) * 0.86 - (x - EYE[0]) * 0.5 - (z - EYE[2]) * 0.3 - 0.5 })),
    // Her brows come down to a nose, and there are bones under her cheeks.
    path('ridge', [[0, 72.6, 18.4], [0, 67, 20.9], [0, 60, 23.2], [0, 57, 23.6]], 0.95, 0.6, { hard: true }), pair(path('ridge', [[0.4, 70, 20], [2.6, 71.4, 19], [5, 73.4, 16.4]], 0.85, 0.5, { hard: true })),
    pair(path('ridge', [[4.6, 63.2, 20.6], [3.3, 60.6, 22.2], [1.6, 58, 23]], 0.85, 0.5, { hard: true })),
    ell('gem', [0, 71, 19.6], [1, 1.4, 0.8], { hard: true }), pair(ell('gem', [2.2, 69.4, 20], [0.66, 0.9, 0.6], { hard: true })),
    // The coronet: black thorns out of a wound cane.
    ...[0, 1].map((k) => Object.assign(pair(path('band', Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * PI; const p = ringAt(a, 5.5); return [p[0], p[1] + 0.8 * sin(a * 5 + k * PI), p[2]]; }), 0.8, 0.8, { hard: true })), { n: 6 })),
    ...SPIRES.map(([a, long, r]) => { const h = horn('thorn', ringAt(a, 5.4, 73.4), [sin(a) * 0.5, 1, cos(a) * 0.42], long, r, [sin(a) * 1.4, 0, cos(a) * 1.2]); return a && a < 3 ? pair(h) : h; }),
    ...SPIRES.slice(2, 4).map(([a, long]) => pair(horn('thorn', ringAt(a, 5.4 + long * 0.24, 73.4 + long * 0.45), [sin(a) + 0.5, 0.7, cos(a) * 0.6], long * 0.34, 0.6))),
    ...[0.24, 0.96, 1.7, 2.6].map((a) => pair(leafBy(ringAt(a, 5.2, 73), ringAt(a, 10.6, 74.4), 1.7, [0, 1, 0]))),
    pair(path('palp', [[1.1, 57.6, 23], [1.7, 55.4, 24.6], [1.4, 53.6, 24.2]], 0.55, 0.34, { hard: true })), pair(horn('thorn', [4.4, 62.4, 18.4], [1, -0.3, -0.2], 2.6, 0.8)),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (q.d > 0) return 0;
    if (tag === 'thorn') return thorn(q, -0.04);
    if (tag === 'leaf') return leaf(q, 0.06);
    if (tag === 'band') return cane(q);
    if (tag === 'palp') return YOUNG[2];
    if (tag === 'ridge') return BARK[q.nz > 0.35 || q.ny > 0.35 ? 6 : 4];
    if (tag === 'lid') return bark(q, 0.2);
    if (tag === 'gem') return SAP[q.nz > 0.8 ? 4 : 3];
    if (tag !== 'eye') return y < 57.4 ? HORN[1] : bark(q, 0.2);
    // Amber, paler in the middle, with the dark spot that seems to follow whoever looks at her.
    if (z < EYE[2] - 1) return SAP[0];
    const [a, b] = [abs(x) - EYE[0], y - EYE[1]];
    const [u, v] = [(a * 0.88 + b * 0.48) / 2.2, (b * 0.88 - a * 0.48) / 3.7];
    const r = hypot(u, v);
    if (hypot(a + 0.7, (b + 0.3) * 0.7) < 0.56) return 0x1a0602;
    // In facets.
    const facet = (Math.floor(x * 1.1) + Math.floor(y * 1.1)) & 1;
    return SAP[r > 1.02 ? 0 : r > 0.8 ? 1 : r > 0.46 ? 2 : 3 - facet];
  },
});
/** The roses in her crown. */
const ROSED = [[0.92, 4.7, 5.6], [1.82, 4.4, 6], [2.7, 4.7, 5.6]];
const crown = () => carveEven({
  K: 1.76, pivot: S.crown, box: [-14, 14, 69, 85, 0, 27], blend: 0.3, core: QUEEN[0], skin: 0.6,
  shapes: ROSED.map(([a, r, far]) => pair(rose('rose', ringAt(a, far, 73), [sin(a) * 1.1, 1, cos(a)], r))),
  paint: (q) => petals(q, QUEEN),
});
/** One that opens on her when she is angry, standing up on its stem in its sepals. */
const bloom = () => carveForm({
  K: 1.6, box: [-5, 5, -1.4, 5, -5, 5], blend: 0.3, core: QUEEN[0], skin: 0.6,
  shapes: [rose('rose', [0, 0, 0], [0, 1, 0], 4.2), ...Array.from({ length: 5 }, (_, i) => leafBy([0, 0, 0], [sin((i + 0.5) * 1.2566) * 4, 0.2, cos((i + 0.5) * 1.2566) * 4], 1.1, [0, 1, 0])), path('stem', [[0, 0.4, 0], [0, -1.4, 0]], 1, 0.9, { hard: true })],
  paint: (q) => (q.tag === 'rose' ? petals(q, QUEEN) : q.tag === 'leaf' ? leaf(q, 0.1) : q.d > 0 ? 0 : YOUNG[1]),
});
/** The left jaw: a thorn as long as an arm, hooked in, toothed. */
const jaw = () => carveForm({
  K: 1.9, pivot: S.jaw, box: [-1, 8, 51, 63, 19.6, 35], blend: 0.3, core: HORN[0], skin: 0.6,
  shapes: [
    ell('root', [2.3, 59.4, 21.8], [1.7, 1.8, 1.7], { hard: true }), path('hook', [[2.3, 59, 22.2], [5, 57.6, 25], [4.9, 56, 29], [2, 55, 32.4]], 1.5, 0.36, { hard: true }),
    ...[[4.4, 56.8, 26, 2], [4.5, 56.3, 28, 2.4], [3.6, 55.6, 30.2, 1.6]].map(([x, y, z, len]) => horn('tooth', [x, y, z], [-1, -0.1, 0.35], len, 0.7)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'root' ? bark(q, 0.1) : q.tag === 'tooth' ? THORN[4] : toneAt(THORN, clamp01(q.shape.along(q.x, q.y, q.z) * 0.72 + q.ny * 0.16))),
});
/** The left feeler: a tendril, with leaves up it. */
const FEELER = [S.feeler, [4.6, 80.6, 22.6], [8.8, 88, 21.6], [13.6, 93.4, 16.6], [18, 96, 9.6]];
const feeler = () => carveForm({
  K: 1.6, pivot: S.feeler, box: [0, 23, 71, 100, 1, 26], blend: 0.2, core: YOUNG[0], skin: 0.7,
  shapes: [
    Object.assign(path('cane', FEELER, 0.95, 0.44, { hard: true }), { n: 7 }), leafBy(FEELER[1], [8.6, 80, 24.6], 1.3, [0, 1, 0.4]), leafBy(FEELER[2], [9.4, 92, 24.4], 1.3, [1, 0, 0.6]), leafBy(FEELER[3], [18.4, 92.4, 18.4], 1.3, [0, 1, 0.4]),
    ell('bud', [18.6, 96.4, 8.6], [1.3, 1.3, 1.7], { hard: true }),
  ],
  paint: (q) => (q.tag === 'leaf' ? leaf(q, 0.1) : q.d > 0 ? 0 : q.tag === 'bud' ? QUEEN[q.ny > 0.2 ? 3 : 1] : cane(q, 0.6)),
});

/* ------------------------------------------------------------ scythes and legs ------------------------------------------------------------ */

const coxa = () => carveForm({
  K: 1.6, pivot: S.arm, box: [0, 18, 43, 65, 8, 30], blend: 0.9, core: BARK[0], skin: 0.9,
  shapes: [
    sleeves('sleeve', [S.arm, [9, 53.4, 18.4], S.elbow], 3, 2.5, 3, 0.8), ell('knob', S.elbow, [2.7, 2.7, 2.7], { hard: true }),
    // Leaves over her shoulder.
    leafBy([6.6, 60.4, 12.4], [14, 55.6, 14.4], 2.6, [0.6, 1, 0]), leafBy([7.2, 60, 14.4], [13.4, 53.6, 18.6], 2.4, [0.8, 0.8, -0.2]), leafBy([6.4, 60, 10.6], [13, 56.4, 8.4], 2.4, [0.5, 1, 0.2]),
    spike([10.4, 53.4, 18.6], [1, 0.4, -0.4], 3.6, 0.95), spike([11.6, 51.4, 22], [1, 0.1, -0.3], 3, 0.85), spike([8.6, 50.6, 19.4], [-0.1, -1, 0.1], 3.2, 0.9),
  ],
  paint(q) {
    if (q.tag === 'thorn') return thorn(q);
    if (q.tag === 'leaf') return leaf(q, 0.06);
    if (q.tag === 'knob') return bark(q, 0.1);
    if (q.d > 0) return 0;
    const t = q.shape.along(q.x, q.y, q.z) * 3;
    return t - Math.floor(t) < 0.12 && t > 0.4 ? toneAt(YOUNG, clamp01(0.4 + q.ny * 0.3)) : skin(q, 0.02);
  },
});
const femur = () => {
  const [a, b] = [S.elbow, S.wrist];
  const at = (t, up = 0, out = 0) => [mix(a[0], b[0], t) + out, mix(a[1], b[1], t) + up * 0.62, mix(a[2], b[2], t) - up * 0.78];
  return carveForm({
    K: 1.6, pivot: S.elbow, box: [5, 18, 44, 71, 18, 41], blend: 0.9, core: CANE[0], skin: 0.9,
    shapes: [
      path('thigh', [a, at(0.3, 0.5), at(0.62, 0.3), b], 3.1, 2.1), ell('thigh', at(0.32, 0.3), [3, 4.6, 4.4], { rot: [-0.7, 0, 0] }), ell('knob', b, [2.5, 2.5, 2.5], { hard: true }),
      // What the scythe shuts against: two rows of spines.
      ...[0.14, 0.27, 0.4, 0.53, 0.66, 0.79].flatMap((t, k) => [1, -1].map((s) => horn('thorn', at(t, -2.6, s * 1.4), [s * 0.4, -0.72, 0.8], k % 2 ? 2.6 : 3.8, 0.8))),
      ...[0.3, 0.55, 0.8].map((t) => spike(at(t, 3, 0.6), [0.3, 0.6, -0.8], 3.2, 0.9)), Object.assign(path('cane', Array.from({ length: 13 }, (_, i) => { const w = i * 1.15; return at(0.06 + i * 0.074, cos(w) * 3.4, sin(w) * 3); }), 0.6, 0.5, { hard: true }), { n: 8 }),
    ],
    paint(q) {
      if (q.tag === 'thorn') return thorn(q, -0.12);
      if (q.tag === 'cane') return cane(q, 0.3);
      if (q.tag === 'knob') return bark(q, 0.1);
      if (q.d > 0) return 0;
      const crack = tri(vnoise(q.x * 0.5, q.y * 0.18, q.z * 0.5, 212) * 5);
      return crack < 0.08 ? THORN[0] : toneAt(HORN, clamp01(0.4 + q.ny * 0.3 + q.nx * q.nx * 0.12 - q.crease * 0.2));
    },
  });
};
/** A scythe, hanging from the wrist with its edge towards her. */
const EDGE = [[0, 0.8, 0.4], [0, -5, 3.6], [0, -13, 5], [0, -21, 3.4], [0, -27, -0.8], S.point];
const scythe = () => carveForm({
  K: 1.7, box: [-3.4, 3.4, -32, 3.4, -11, 11.4], blend: 0.4, core: HORN[0], skin: 0.7,
  shapes: [
    path('blade', EDGE, 3, 0.3, { hard: true, flat: 0.46, pow: 1.5 }), ell('knob', [0, 0, 0], [2.3, 2.5, 2.5], { hard: true }),
    ...[0.2, 0.31, 0.42, 0.53, 0.64, 0.75].map((t, k) => { const f = t * 5; const i = Math.floor(f); const p = EDGE[i].map((v, j) => mix(v, EDGE[i + 1][j], f - i)); return horn('tooth', [0, p[1], p[2] - 2.4 + t * 1.8], [0, -0.7, -1], k % 2 ? 2 : 3, 0.72); }),
    horn('spur', [0, -4.4, 5.6], [0, 0.2, 1], 4, 1), horn('spur', [0, -12, 7.2], [0, 0.1, 1], 3.4, 0.9), horn('spur', [0, -19.4, 6], [0, -0.1, 1], 2.6, 0.7),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'tooth') return THORN[q.shape.along(q.x, q.y, q.z) > 0.6 ? 4 : 3];
    if (q.tag === 'spur') return thorn(q);
    if (q.tag === 'knob') return bark(q, 0.06);
    const t = q.shape.along(q.x, q.y, q.z);
    if (t < 0.1) return bark(q, 0.06);
    // Horn along the back, and an edge as red as if it had been used.
    if (q.nz < -0.42 || t > 0.9) return THORN[t > 0.72 ? 5 : 4];
    if (abs(q.nx) < 0.75 && q.nz < 0) return THORN[2];
    return toneAt(HORN, clamp01(0.36 + q.nz * 0.34 + t * 0.16 + (tri(q.y * 0.21 + q.z * 0.1) < 0.2 ? 0.16 : 0)));
  },
});

const thigh = (long, r) => () => carveForm({
  K: 1.6, box: [-5, 5, -long - 3.4, 3.4, -5, 8], blend: 0.8, core: CANE[0], skin: 0.9,
  shapes: [
    Object.assign(path('cane', [[0, 0.6, 0], [0, -long * 0.5, 0.9], [0, -long, 0]], r, r * 0.76, { hard: true }), { n: 3 }), ell('knee', [0, -long, 0], [r * 1.05, r * 1.1, r * 1.16], { hard: true }),
    ell('cuff', [0, -1, 0], [r * 1.22, 3.2, r * 1.22], { hard: true }), Object.assign(path('vine', Array.from({ length: 15 }, (_, i) => [sin(i * 1.2) * (r + 0.3), -3 - (i / 14) * (long - 7), cos(i * 1.2) * (r + 0.3) + 0.5]), 0.56, 0.5, { hard: true }), { n: 9 }),
    horn('thorn', [0, -long + 0.4, 1.6], [0, -0.2, 1], 5.4, 1.3), horn('thorn', [0, -long * 0.62, 2.2], [0, -0.4, 1], 3.4, 1), horn('thorn', [0, -long * 0.34, 2.4], [0, -0.4, 1], 3, 0.95), leafBy([0, -long * 0.5, 2.6], [2.6, -long * 0.5 + 1, 7], 1.4, [1, 0, -0.4]),
  ],
  paint: (q) => (q.tag === 'thorn' ? thorn(q) : q.tag === 'knee' || q.tag === 'cuff' ? bark(q, 0.06) : q.tag === 'leaf' ? leaf(q, 0.06) : cane(q, q.tag === 'vine' ? 1 : 0)),
});
const shin = (long) => () => carveForm({
  K: 1.6, box: [-3.4, 3.4, -long - 2, 2.4, -3.4, 7], blend: 0.6, core: CANE[0], skin: 0.9,
  shapes: [
    Object.assign(path('shin', [[0, 0, 0], [0, -long * 0.3, 1.5], [0, -long * 0.66, 1.2], [0, -long, 0]], 1.9, 0.95, { hard: true }), { n: 5 }), ell('heel', [0, -long, 0], [1.5, 1.6, 1.5], { hard: true }),
    horn('thorn', [0, -long * 0.2, 2.6], [0, -0.7, 1], 3.6, 1), horn('thorn', [0, -long * 0.42, 2.6], [0, -0.7, 1], 3, 0.9), horn('thorn', [0, -long * 0.62, 2.2], [0, -0.7, 1], 2.4, 0.76),
  ],
  paint(q) {
    if (q.tag === 'thorn') return thorn(q);
    if (q.tag === 'heel') return bark(q, 0);
    if (q.d > 0) return 0;
    const t = q.shape.along(q.x, q.y, q.z);
    return t < 0.45 ? cane(q) : toneAt(THORN, clamp01(0.03 + (t - 0.45) * 0.6 + q.nz * 0.12 + (tri(t * 9) < 0.16 ? 0.16 : 0)));
  },
});
/** A foot: five roots that take hold of the ground. */
const foot = () => carveForm({
  K: 1.8, box: [-6, 6, -S.sole, 2, -5, 7.4], blend: 0.7, core: BARK[0], skin: 0.8,
  shapes: [ell('root', [0, -0.8, 0], [1.6, 1.8, 1.6]), ...[[0, 6], [0.8, 5.2], [-0.8, 5.2], [2.3, 4], [-2.3, 4]].map(([a, r]) => path('root', [[0, -0.6, 0], [sin(a) * r * 0.5, -1.3, cos(a) * r * 0.5], [sin(a) * r, -S.sole + 0.6, cos(a) * r]], 1.15, 0.5))],
  paint: (q) => (q.d > 0 ? 0 : hypot(q.x, q.z) > 3.6 ? THORN[q.ny > 0 ? 2 : 1] : toneAt(BARK, clamp01(0.3 + q.ny * 0.3)))
});

/* ------------------------------------------------------------ her wings ------------------------------------------------------------ */

const FORE = 57;
/** How a folded wing lies along the pod: its height over the hinge, `u` back from it. */
const LIE = table([[0, 0, 0], [8, 2, 0], [18, 3, 0], [28, 1.8, 0], [38, -1.6, 0], [48, -7, 0], [58, -14, 0]]);
const lies = (u) => { const [a, b, f] = LIE.at(max(0, min(57.9, u))); return mix(a[1], b[1], f); };
/** The left wing: a leaf, veined, bitten here and there, and turning at the edges. */
const fore = () => carveForm({
  K: 1.28, box: [-5, 19, -20, 6, -FORE - 1, 2], blend: 0.3, core: LEAF[1], skin: 0.5,
  shapes: [{
    tag: 'wing', hard: true,
    at(x, z) {
      const u = -z / FORE;
      const mid = 1.6 + 5.6 * sin(min(1, max(0, u)) * PI * 0.62);
      const wide = 9.8 * max(0, sin(PI * min(1, 0.05 + u * 0.93))) ** 0.62;
      return [u, x - mid, wide];
    },
    d(x, y, z) {
      const [u, side, wide] = this.at(x, z);
      const teeth = 0.7 * tri(z * 0.24 + (side > 0 ? 0 : 0.5));
      const rib = abs(side) < 0.9 - u * 0.4 ? 0.7 : tri(abs(side) * 0.09 - z * 0.13) < 0.13 ? 0.28 : 0;
      const high = lies(-z) - 0.034 * x * x - (rib ? 0 : 0.14);
      let d = max((abs(y - high) - 0.5 - rib) * 0.8, abs(side) - wide - teeth, -u * FORE, u * FORE - FORE);
      for (const [a, b, r] of [[7.6, -31, 1.7], [2.2, -41, 1.3], [11, -21, 1.2], [-1.6, -24, 1]]) d = max(d, r - hypot(side - a + 4, z - b));
      return d;
    },
  }],
  paint(q) {
    if (q.d > 0) return 0;
    const [u, side, wide] = q.shape.at(q.x, q.z);
    if (abs(side) < 1 - u * 0.4) return YOUNG[4];
    const rim = wide - abs(side);
    if (rim < 0.7) return ROSES.crimson[rim < 0 ? 3 : 2];
    if (tri(abs(side) * 0.09 - q.z * 0.13) < 0.13) return LEAF[4];
    if (tri(abs(side) * 0.21 + q.z * 0.05) < 0.1) return LEAF[1];
    return toneAt(LEAF, clamp01(0.5 + q.ny * 0.1 - rim * 0.012 + (vnoise(q.x * 0.2, 0, q.z * 0.2, 9) - 0.5) * 0.5 - (rim < 2 ? 0.14 : 0)));
  },
});
/** What is folded up under it: a fan of petal, on ribs, with an eye on it. */
const FAN = 1.34;
const HIND = 47;
const SPOT = [0.7, 30];
const hind = () => carveForm({
  K: 1.2, box: [-6, HIND + 1, -4, 4, -HIND - 1, 3], blend: 0.3, core: ROSES.dusk[1], skin: 0.6,
  shapes: [{
    tag: 'fan', hard: true,
    at(x, z) {
      const a = atan2(x, -z);
      const r = hypot(x, z);
      const rib = tri((a / FAN) * 7);
      return [a, r, rib, HIND * (0.8 + 0.2 * rib ** 0.6) * (1 - 0.16 * (a / FAN) ** 2)];
    },
    d(x, y, z) {
      const [a, r, rib, far] = this.at(x, z);
      const high = (rib - 0.5) * min(3.4, r * 0.11);
      return max((abs(y - high) - 0.5 - (rib > 0.9 ? 0.4 : 0)) * 0.7, r - far, (a - FAN) * r * 0.9, (-0.1 - a) * r * 0.9 - 0.6);
    },
  }],
  paint(q) {
    if (q.d > 0) return 0;
    const [a, r, rib, far] = q.shape.at(q.x, q.z);
    const [ex, ez] = [sin(SPOT[0]) * SPOT[1], -cos(SPOT[0]) * SPOT[1]];
    const e = hypot(q.x - ex, q.z - ez);
    if (e < 10.6) {
      if (e < 4.2) return hypot(q.x - ex + 1.6, q.z - ez + 1.6) < 1.3 ? SAP[4] : 0x120408;
      return e < 5.4 ? SAP[1] : e < 7.2 ? SAP[3] : e < 8 ? SAP[1] : e < 9.6 ? 0x1c060c : ROSES.blush[4];
    }
    if (rib > 0.9 && r < far - 1.4) return THORN[r < 20 ? 1 : 3];
    const t = r / far + (vnoise(a * 9, r * 0.12, 0, 5) - 0.5) * 0.12;
    if (t > 0.94) return QUEEN[4];
    return t > 0.84 ? QUEEN[3] : t > 0.7 ? ROSES.crimson[3] : t > 0.45 ? ROSES.crimson[2] : t > 0.2 ? ROSES.crimson[1] : ROSES.crimson[0];
  },
});

let form = null;
export function velthraForm() {
  return (form ||= joinForms([], 0.05, [
    ['body', body], ['chest', chest], ['head', head], ['crown', crown], ['bloom', bloom], ['jawL', jaw, { twin: 'jawR' }], ['feelerL', feeler, { twin: 'feelerR' }],
    ['pod0', pod(0)], ['pod1', pod(1)], ['pod2', pod(2)], ['train', train],
    ['coxaL', coxa, { twin: 'coxaR' }], ['femurL', femur, { twin: 'femurR' }], ['scytheL', scythe, { twin: 'scytheR' }],
    ['foreL', fore, { twin: 'foreR' }], ['hindL', hind, { twin: 'hindR' }], ['foot', foot],
    ...S.legs.flatMap(({ upper, lower }, i) => [[`thighL${i}`, thigh(upper, 2.7), { twin: `thighR${i}` }], [`shinL${i}`, shin(lower), { twin: `shinR${i}` }]]),
  ]));
}
