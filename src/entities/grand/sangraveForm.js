import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, less, loft, path, slab, toneAt, vnoise, web } from '../giantForm.js';
import { cut, fist, lit, metal, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { wave } from './housePaint.js';

/**
 * Lord Vorkhail Sangrave, the Undying, carved in pieces over the kit's man. A tall man and a thin one, and he was handsome: white, with his black hair combed back from
 * a peak and two white streaks in that; a crown of thorns, in iron; black plate drawn out into spikes, with the wind let in at the breast, where there is a heart of red glass behind
 * his ribs; and a collar like a bat's two ears. His cloak is in ten pieces, and each is the skin of a wing between one long bone and the next (GORE): folded they hang about him and
 * open they are as wide as the table. One unit is LORD_U metres; +z is the way he faces, Sangrave is on +x.
 */
const { abs, atan2, cos, exp, floor, hypot, max, min, PI, sin } = Math;
export const LORD_U = 0.036;
export const LORD_BONES = { hip: 34, waist: 1.5, neck: [0, 15.4, -0.2], shoulder: [6.7, 12.2, -0.3], arm: 11.4, grip: 11.6, wrist: 11.6, leg: [2.9, 0, 0], thigh: 15.6, shin: 15.2, sole: 3.2 };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

/** Black that was lacquered; the red of his linings; his skin, that has had no sun on it; his hair; and thorns. */
const LACQUER = [0x040308, 0x0b0910, 0x15121c, 0x221d2c, 0x383146, 0x635a78];
const BLOOD = [0x180104, 0x330208, 0x56040e, 0x7a0815, 0x9a0d1e, 0xb8182a];
const PALE = [0x2e2634, 0x5c5464, 0x8e8696, 0xbab4c0, 0xd8d4da, 0xeeecf0];
const HAIR = [0x030306, 0x0a090f, 0x14121b, 0x211d2b, 0x3a344a];
const STREAK = [0x6a6674, 0x9a96a4, 0xc4c0cc, 0xe4e2e8, 0xf8f8fa];
const IRON = [0x050508, 0x0e0d13, 0x1a1821, 0x2b2834, 0x4a4558];
/** It has been in the family for three hundred years and nobody has polished it for two. */
const SILVER = [0x12151f, 0x2a303f, 0x4a5369, 0x6f7991, 0x9aa5bc, 0xd4dbea];
const TALON = [0x2c2c38, 0x565868, 0x868a9c, 0xb8bccb, 0xe8ebf4];
const EMBER = [0xc80a1c, 0xff2236, 0xff8a80, 0xffe0d4].map((c) => c | GLOW);
const H = { hard: true };

const plate = (q, more = 0) => toneAt(LACQUER, clamp01(0.3 + 0.36 * max(0, q.ny) + 0.12 * q.nz - 0.36 * q.crease + 0.1 * (vnoise(q.x * 0.5, q.y * 0.5, q.z * 0.5, 401) - 0.5) + more));
const velvet = (q, more = 0) => toneAt(BLOOD, lit(q, more, { base: 0.5, top: 0.24, front: 0.12, fold: 0.42, mottle: 0.08 }));
const skin = (q, more = 0) => toneAt(PALE, lit(q, more, { base: 0.64, top: 0.14, front: 0.12, fold: 0.5, mottle: 0.05, size: 1.8 }));
const silver = (q, more = 0) => metal(SILVER, q, more);
const iron = (q, more = 0) => metal(IRON, q, more);
const talon = (t) => toneAt(TALON, 0.2 + 0.78 * t);
/** A tapering spike, silver at the end of it. */
const spike = (tag, pts, r, end = 0.12) => path(tag, pts, r, end, H);
const spikeC = (q, from = 0.52) => { const t = q.shape.along(q.x, q.y, q.z); return t > from ? talon((t - from) / (1 - from)) : plate(q, 0.1); };

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const K = 2.1;
const TRUNK = loft('plate', 'y', [[-3.8, 0, 0, 4.2, 3, 3.1], [0.2, 0, 0, 3.5, 2.5, 2.5], [4, 0, 0.1, 4.4, 3.2, 2.9], [8.4, 0, 0.2, 5.6, 4.1, 3.5], [11, 0, 0, 6, 3.7, 3.6], [13.2, 0, -0.1, 5, 2.9, 3.1], [15, 0, -0.2, 2.7, 2.1, 2.3]]);
/** Where the wind comes in, and what is in there. */
export const HEART = [0, 8.3, 2.7];
const HOLE = ell('hole', [0, 8.2, 4.4], [2.7, 3.9, 3.4]);
const inHole = (x, y, z) => hypot(x / 2.7, (y - 8.2) / 3.9, (z - 4.4) / 3.4) < 1.12;
const lameAt = (x, y) => { const v = (y + 0.42 * abs(x)) / 2; return v - floor(v); };
const chest = () => ({
  K, box: [-8.4, 8.4, -4, 16.6, -5.6, 7.2], blend: 0.4, core: LACQUER[0],
  shapes: [
    less(worked(TRUNK, (x, y, z) => (y < 4.6 && y > -3.6 ? 0.42 * lameAt(x, y) * clamp01((4.6 - y) * 2) : 0)), HOLE),
    // Two plates of it over his breast, and they do not meet.
    { tag: 'breast', hard: true, d: (x, y, z) => max(TRUNK.d(x, y, z) - 0.72, 2.5 + 0.16 * (y - 8.2) ** 2 * 0.5 - abs(x), 4.8 + 0.5 * max(0, 5 - abs(x)) - y, y - 12.6, -0.4 - z) },
    // His ribs, in silver: they go round it as fingers would.
    ...[[11, 0.9], [9.5, 1], [8, 1], [6.5, 0.86]].flatMap(([y, w]) => both((s) => path('silver', [[s * 3.1, y + 0.5, 3.4], [s * 2.5 * w, y + 0.1, 5.2], [s * 1.4 * w, y - 0.5, 6.1], [s * 0.42, y - 0.9, 6]], 0.44, 0.2, H))),
    path('silver', [[0, 11.9, 4.4], [0, 11.2, 5.4], [0, 10.4, 6]], 0.6, 0.3, H), path('silver', [[0, 4.4, 3.8], [0, 5, 5]], 0.62, 0.24, H),
    hoop('silver', [0, 14.7, -0.1], 2.4, 0.42, 'y', { hard: true, h: 1.2 }), path('skin', [[0, 13.6, -0.2], [0, 18, -0.1]], 1.7, 1.45),
    // What his cloak hangs on: across his shoulders behind, a knuckle to each bone of it; and it is held in front.
    path('yoke', [[-7.4, 12.6, -0.8], [-4.4, 13.4, -3.4], [0, 13.6, -4.2], [4.4, 13.4, -3.4], [7.4, 12.6, -0.8]], 1.05, 1.05, H),
    path('silver', [[-5.2, 12.9, 2.6], [-2.6, 12.1, 4.1], [0, 11.7, 4.6], [2.6, 12.1, 4.1], [5.2, 12.9, 2.6]], 0.3, 0.3, H),
    ...both((s) => [ell('silver', [s * 5.3, 12.9, 2.5], [1.15, 1.15, 0.8], H), ell('stone', [s * 5.4, 12.9, 3], [0.62, 0.62, 0.6], H)]),
  ].flat(),
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'stone') return EMBER[y > 12.9 ? 1 : 0];
    if (tag === 'silver') return silver(q, 0.08);
    if (tag === 'skin') return skin(q, -0.06);
    if (tag === 'yoke') return wave(atan2(x, -z) * 2.6 + 0.5, 1) < 0.34 ? silver(q, 0.1) : plate(q, 0.08);
    if (inHole(x, y, z)) return BLOOD[q.nz > 0.3 ? 1 : 0];
    if (tag === 'breast') {
      const [edge, foot] = [abs(x) - 2.5 - 0.08 * (y - 8.2) ** 2, y - 4.8 - 0.5 * max(0, 5 - abs(x))];
      if (edge < 0.5 || foot < 0.55) return SILVER[q.ny > 0.2 ? 4 : 3];
      // A vine of it, and there are no leaves on that.
      return abs(edge - 1.5 - 0.5 * sin(y * 1.5)) < 0.22 ? SILVER[2] : plate(q, 0.06);
    }
    if (y < 4.6 && lameAt(x, y) < 0.24) return z > 0 || abs(x) > 2 ? SILVER[2] : LACQUER[4];
    if (z < 0 && abs(x) < 0.4) return LACQUER[4];
    return plate(q);
  },
});
/** It is glass, and it still goes. It is made to be let swell from the middle of it. */
const heart = () => ({
  K: 2.8, box: [-2.4, 2.4, -2.6, 2.8, -1.9, 1.9], blend: 0.7, core: BLOOD[1],
  shapes: [ell('glass', [0.55, 0.5, 0], [1.4, 1.4, 1.3]), ell('glass', [-0.65, 0.4, 0], [1.3, 1.25, 1.2]), path('glass', [[0, 0, 0], [0.1, -2.1, 0.2]], 1.3, 0.3), path('vein', [[0.3, 1.2, 0], [0.5, 2.5, -0.4]], 0.5, 0.34, H), path('vein', [[-0.5, 1.2, 0], [-1.1, 2.3, -0.2]], 0.4, 0.28, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'vein' ? BLOOD[4] : hypot(q.x + 0.5, q.y - 0.9) < 0.62 && q.nz > 0.2 ? EMBER[3] : EMBER[hypot(q.x, q.y - 0.2) < 1.3 ? 2 : abs(q.x * 0.9 - q.y - 0.4) < 0.24 ? 0 : 1]),
});

/** A bat's two ears, and he has his head between them. */
const COLLAR = loft('collar', 'y', [[11, 0, -0.6, 4.4, 3, 3.6], [14, 0, -0.6, 4.2, 3.2, 3.6], [18, 0, -0.9, 5.4, 3.8, 4.5], [23, 0, -1.6, 7, 4.6, 6], [28.4, 0, -2.4, 8.6, 5.4, 7.4]]);
const roundNeck = (x, z) => atan2(x, -(z + 0.9));
const EAR = 1.08;
const collarTop = (a) => { const u = abs(a); const e = clamp01(1 - abs(u - EAR) / (u < EAR ? 0.94 : 0.8)); return 17.2 + 10.4 * e ** 1.35 - (u > EAR + 0.5 ? 2.4 * (u - EAR - 0.5) / 0.4 : 0); };
const collar = () => ({
  K: 2, box: [-9.4, 9.4, 11.4, 28.2, -10.4, 5.4], blend: 0.1, core: LACQUER[0],
  shapes: [{ tag: 'collar', hard: true, d: (x, y, z) => { const a = roundNeck(x, z); return max((abs(COLLAR.d(x, y, z)) - 0.46) * 0.8, 11.6 - y, (y - collarTop(a)) * 0.42, (abs(a) - 2) * 3); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = roundNeck(x, z);
    const up = collarTop(a) - y;
    if (up < 0.8 || abs(a) > 1.88) return SILVER[4];
    // The bones of them.
    const bone = min(abs(abs(a) - EAR), abs(abs(a) - 0.52) + 0.02, abs(abs(a) - 1.52) + 0.02) * (3 + 0.24 * (y - 12));
    if (COLLAR.d(x, y, z) < 0) return bone < 0.4 ? BLOOD[1] : velvet(q, 0.02 + 0.14 * sin(abs(a) * 11) - 0.012 * (24 - y));
    return bone < 0.36 ? SILVER[3] : plate(q, 0.05 + 0.1 * sin(abs(a) * 11));
  },
});

/** On his shoulder: three plates, one under another, and out of that what would be the fingers of a wing. */
const pauldron = (s) => () => {
  const cap = (y, r, from, to) => { const o = ell('plate', [s * 0.7, y, 0], r); return { ...o, hard: true, d: (x, v, z) => max(o.d(x, v, z), from - v, v - to, -2.6 - x * s) }; };
  const fingers = [[[1.2, 2.6, -1], [4.4, 6.4, -1.8], [6.4, 11.4, -2.8]], [[2.2, 2.2, 0], [6, 4.8, -0.6], [9.2, 8.4, -1.4]], [[3, 1, 0.8], [6.8, 2.2, 0.6], [10, 4.2, 0]]].map((list) => list.map(([x, y, z]) => [s * x, y, z]));
  return {
    K, box: s > 0 ? [-3.4, 10.6, -6.4, 12, -5.2, 5.2] : [-10.6, 3.4, -6.4, 12, -5.2, 5.2], blend: 0.1, core: LACQUER[0],
    shapes: [
      cap(0.2, [3.7, 3.4, 4], -0.6, 9), cap(-1.4, [4.1, 3.6, 4.4], -3, 0), cap(-3.2, [4, 3.4, 4.1], -5.4, -2),
      ...fingers.map((pts, i) => spike('spike', pts, [0.95, 0.85, 0.75][i])),
      ...[0, 1].map((i) => web('web', fingers[i][0], fingers[i][2], fingers[i + 1][0], fingers[i + 1][2], 0.26, { dip: 0.46 })),
      ell('silver', [s * 2.2, 1.6, 2.7], [0.8, 0.8, 0.8], H),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { y, tag } = q;
      if (tag === 'silver') return silver(q, 0.14);
      if (tag === 'spike') return spikeC(q, 0.6);
      if (tag === 'web') return q.nz > 0 ? velvet(q) : LACQUER[2];
      // What is under it is not seen by lamplight.
      if (q.ny < -0.7) return LACQUER[1];
      const foot = q.shape === undefined ? 1 : min(...[-0.6, -3, -5.4].map((v) => (y >= v ? y - v : 9)));
      return foot < 0.62 ? SILVER[3] : foot < 1 ? LACQUER[1] : plate(q, 0.05);
    },
  };
};

const arm = (s) => () => ({
  K, box: [-3.6, 3.6, -12.4, 2.6, -3.6, 3.6], blend: 0.5, core: LACQUER[0],
  shapes: [
    loft('mail', 'y', [[-12, 0, 0, 1.7, 1.8, 1.8], [-7, 0, 0, 2.05, 2.1, 2.1], [-2, 0, 0, 2.4, 2.4, 2.4], [1.6, 0, 0, 1.9, 2, 2]]),
    { ...worked(loft('plate', 'y', [[-9.6, 0, 0, 2.2, 2.3, 2.3], [-3, 0, 0, 2.75, 2.75, 2.75]]), (x, y) => (y > -9.2 && y < -3 ? 0 : -3)), hard: true },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'mail') return wave(y + 0.5 * wave(atan2(x, z) * 2.86, 1), 0.86) < 0.36 ? SILVER[2] : LACQUER[2];
    if (abs(q.ny) > 0.7) return LACQUER[1];
    if (y < -8.9 || y > -3.5) return SILVER[3];
    return abs(atan2(x * s, z) - 1.2 - 0.3 * sin(y * 1.4)) < 0.13 ? SILVER[2] : plate(q, 0.05);
  },
});
const CUFF = loft('plate', 'y', [[-9.4, 0, 0, 1.75, 1.85, 1.85], [-6, 0, 0, 2.1, 2.2, 2.2], [-1.6, 0, 0, 2.7, 2.8, 2.8], [0.4, 0, 0, 3.2, 3.1, 3.4]]);
const fore = (s) => () => ({
  K: 2.3, box: [-6.2, 6.2, -10.4, 3.4, -6.4, 4], blend: 0.2, core: LACQUER[0],
  shapes: [
    { ...CUFF, hard: true, d: (x, y, z) => max(CUFF.d(x, y, z), y - 0.2 - 0.3 * max(0, -z), -9.2 - y) }, ell('plate', [0, 0.2, -0.4], [2.3, 2.3, 2.5], H),
    // Behind his elbow, and three down the outside of it.
    spike('spike', [[0, 0.6, -2], [0, 1.4, -4.2], [0, 2.8, -6]], 0.9), ...[[-1.6, 2.4], [-4, 2], [-6.4, 1.6]].map(([y, l]) => spike('spike', [[s * 1.6, y, 0], [s * (2.4 + 0.5 * l), y + 0.9, -0.2], [s * (2.6 + 1.3 * l), y + 2.7, -0.6]], 0.72)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'spike') return spikeC(q, 0.4);
    if (q.ny < -0.7) return LACQUER[1];
    if (y < -8.5) return SILVER[4];
    const lip = 0.2 + 0.3 * max(0, -z) - y;
    if (lip < 0.6 && hypot(x, z) > 2.4) return SILVER[4];
    return abs(atan2(-x * s, z) - 0.5) < 0.1 || abs(y + 5 + 0.5 * z) < 0.24 ? SILVER[2] : plate(q, 0.06);
  },
});
/** Mail over his palm, a plate on the back of his hand, and a ring of silver at each joint. */
const gaunt = (q) => {
  if (q.tag === 'finger') return q.crease > 0.5 ? LACQUER[1] : wave(q.shape.along(q.x, q.y, q.z), 0.34) < 0.4 ? SILVER[4] : plate(q, 0.3);
  if (q.y > 1.2 && q.ny > 0.2) return SILVER[3];
  return abs(q.y + 1.5) < 0.42 || abs(q.y - 0.7) < 0.3 ? SILVER[3] : plate(q, 0.26);
};
const hand = (s) => () => ({ K: 2.8, box: [-2.6, 2.6, -2.8, 2.4, -2.7, 2.7], blend: 0.3, core: LACQUER[0], shapes: fist(s, 0.84), paint: (q) => (q.d > 0 ? 0 : gaunt(q)) });
/** His left, open; and he does not cut his nails. */
const claw = () => ({
  K: 2.8, box: [-3.4, 3, -8, 2, -3.4, 4], blend: 0.4, core: LACQUER[0],
  shapes: [
    path('hand', [[0, 1.4, 0], [0, 0, 0]], 0.95, 1.05), slab('hand', [0, -0.9, 0.05], [0.66, 1.3, 1.4], 0.5),
    ...[[-1.25, -0.5], [-0.42, -0.1], [0.42, 0.1], [1.2, 0.5]].flatMap(([z, out], i) => { const [a, b, c, d] = [[0, -2, z], [0.3, -3.7 + 0.2 * abs(i - 1.6), z + out * 0.5], [0.9, -5 + 0.3 * abs(i - 1.6), z + out * 0.9], [1.9, -6.8 + 0.4 * abs(i - 1.6), z + out * 1.1]]; return [path('finger', [a, b, c], 0.5, 0.4, H), path('nail', [c, d], 0.4, 0.08, H)]; }),
    path('finger', [[0, -0.2, 1.1], [0.4, -1.2, 2.3], [0.9, -2.3, 2.9]], 0.52, 0.4, H), path('nail', [[0.9, -2.3, 2.9], [1.7, -3.9, 3.1]], 0.38, 0.08, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'nail' ? talon(q.shape.along(q.x, q.y, q.z)) : gaunt(q)),
});

/* ------------------------------------------------------------ from the waist down ------------------------------------------------------------ */

const hips = () => ({
  K, box: [-6, 6, -5.6, 3, -5, 6], blend: 0.5, core: LACQUER[0],
  shapes: [
    loft('mail', 'y', [[-5, 0, 0, 4, 2.9, 3.2], [-1, 0, 0, 3.9, 2.8, 2.9], [2.4, 0, 0, 3.5, 2.5, 2.5]]),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(hypot(x / 4, z / 3) * 3.5 - 3.8) - 0.55, abs(y - 0.5 + 0.1 * abs(x)) - 1) },
    // A bat with its wings out, for a buckle.
    { tag: 'silver', hard: true, d: (x, y, z) => { const u = abs(x); const top = 1.5 + 0.3 * u - 0.09 * u * u; const foot = 0.1 + 0.34 * u - 1.1 * wave(u + 0.7, 1.5); return max(abs(z - 3.6 + 0.12 * u * u) - 0.5, (y - top) * 0.7, (foot - y - 0.4) * 0.4, u - 3.5); } },
    ell('silver', [0, 0.4, 3.9], [0.8, 1.4, 0.7], H), ell('stone', [0, 0.7, 4.4], [0.46, 0.5, 0.4], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'stone') return EMBER[1];
    if (q.tag === 'silver') return silver(q, 0.14);
    if (q.tag === 'belt') return abs(abs(q.y - 0.5 + 0.1 * abs(q.x)) - 0.8) < 0.24 ? SILVER[3] : plate(q, 0.02);
    return wave(q.y + 0.5 * wave(q.x * 1.2 + q.z, 1), 0.86) < 0.36 ? SILVER[1] : LACQUER[1];
  },
});
/** At each hip, in four lames, and it goes with that leg. */
export const TASSET = { at: [3.1, -0.6, 0.6], long: 12.6 };
const SKIRT = loft('plate', 'y', [[-13, 0, 0, 3.7, 3.9, 3.9], [-6, 0, 0, 3.6, 3.7, 3.7], [1, 0, 0, 3.1, 3.1, 3.1]]);
const tasset = (s) => () => ({
  K, box: s > 0 ? [-2, 4.8, -13.4, 1.4, -4.4, 4.8] : [-4.8, 2, -13.4, 1.4, -4.4, 4.8], blend: 0.1, core: LACQUER[0],
  shapes: [{ tag: 'plate', hard: true, d: (x, y, z) => { const a = atan2(z, s * x); const k = clamp01(-y / 12.6); const v = -y / 3.2; return max(abs(SKIRT.d(x, y, z) - 0.34 * (v - floor(v))) - 0.42, y - 0.8, -12.8 + 1.5 * abs(a - 0.3) ** 1.6 - y, abs(a - 0.24) - 1.36 + 0.3 * k); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (SKIRT.d(x, y, z) < -0.1) return LACQUER[1];
    const a = atan2(z, s * x);
    const v = -y / 3.2;
    if (v - floor(v) > 0.84 || abs(a - 0.24) > 1.24 - 0.3 * clamp01(-y / 12.6) || y < -11.9 + 1.5 * abs(a - 0.3) ** 1.6) return SILVER[3];
    return abs(a - 0.24) < 0.1 && v > 0.3 ? SILVER[2] : plate(q, 0.05);
  },
});
/** Between them, his colours; and that swings. */
export const TABARD = { at: [0, -0.9, 3.2], long: 19 };
const tabEdge = (x, y) => min(2.7 - 0.02 * -y - abs(x), y + TABARD.long - 1.7 * abs(x));
const tabard = () => ({
  K: 2.2, box: [-3.2, 3.2, -19.6, 1, -1.2, 1.4], blend: 0.1, core: BLOOD[0],
  shapes: [{ tag: 'tabard', hard: true, d: (x, y, z) => max(abs(z - 0.22 * sin(x * 1.9) * clamp01(-y / 8)) - 0.36, -tabEdge(x, y) * 0.6, y - 0.8) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y } = q;
    const e = tabEdge(x, y);
    if (e < 0.5) return SILVER[4];
    if (q.z < 0) return BLOOD[1];
    // The bat again, and what it is over: three drops.
    const [u, v] = [abs(x), y + 7];
    if (v < 1.5 + 0.34 * u - 0.2 * u * u && v > 0.3 + 0.5 * u - 1.2 * wave(u + 0.55, 1.1)) return SILVER[4];
    if (u < 0.5 && v > -1.5 && v < 2.1) return SILVER[4];
    if ([[0, -11.2], [0, -13.2], [0, -15]].some(([a, b]) => hypot(x - a, (y - b) * 0.7) < 0.46)) return SILVER[3];
    return velvet(q, 0.04 + 0.1 * sin(x * 1.9));
  },
});
const thigh = (s) => () => ({
  K: 2, box: [-4.2, 4.2, -16.8, 2.6, -4.2, 4.2], blend: 0.5, core: LACQUER[0],
  shapes: [
    loft('mail', 'y', [[-16.2, 0, 0, 1.85, 1.95, 1.95], [-13, 0, 0.1, 2.15, 2.3, 2.2], [-6, s * 0.1, 0, 2.6, 2.7, 2.6], [0, 0, 0, 2.9, 2.9, 3], [1.8, 0, 0, 2.5, 2.6, 2.7]]),
    { ...worked(loft('plate', 'y', [[-14, 0, 0.2, 2.35, 2.6, 2.3], [-8, 0, 0.2, 2.8, 3, 2.6], [-3, 0, 0.2, 3.1, 3.2, 2.8]]), (x, y, z) => (z > -0.4 && y > -13.6 && y < -4 ? 0 : -3)), hard: true },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'mail') return wave(y + 0.5 * wave(atan2(x, z) * 2.86, 1), 0.86) < 0.36 ? SILVER[1] : LACQUER[1];
    if (y < -13 || y > -4.7 || z < 0.1) return SILVER[3];
    return abs(x) < 0.3 ? LACQUER[5] : plate(q, 0.04);
  },
});
const shin = (s) => () => ({
  K: 2.1, box: [-4.6, 4.6, -15.8, 4.4, -3.8, 5], blend: 0.3, core: LACQUER[0],
  shapes: [
    { ...loft('plate', 'y', [[-15.4, 0, 0, 1.6, 1.7, 1.7], [-12, 0, 0, 1.7, 1.8, 1.9], [-6, 0, -0.2, 2.35, 2.2, 2.7], [-2, 0, 0, 2.3, 2.4, 2.3], [0.8, 0, 0, 2.1, 2.2, 2.1]]), hard: true },
    // A shin like the keel of something; and over his knee a fan of it, with a point.
    path('ridge', [[0, -1, 2.2], [0, -7, 2.3], [0, -14.4, 1.6]], 0.5, 0.3, H), ell('cop', [0, 0.3, 0.7], [2.5, 2.4, 2.3], H), spike('spike', [[0, 0.6, 2.4], [0, 2, 3.4], [0, 4, 3.8]], 0.8),
    { tag: 'cop', hard: true, d: (x, y, z) => { const a = atan2(y - 0.2, x * s); return max(abs(x * s - 2.4 - 0.2 * z) - 0.36, hypot(y - 0.4, z) - 2.6 - 0.6 * wave(a * 3 + z, 1)); } },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'spike') return spikeC(q, 0.3);
    if (tag === 'ridge') return SILVER[y < -12 ? 4 : 3];
    if (tag === 'cop') return hypot(y - 0.4, z) > 2.2 ? SILVER[3] : plate(q, 0.1);
    if (y < -14.4 || abs(y + 2.6) < 0.36) return SILVER[3];
    return z < -1 && abs(x) < 0.24 ? LACQUER[4] : plate(q, 0.05);
  },
});
/** Long in the toe, and it turns up. */
const foot = () => ({
  K: 2.4, box: [-2.7, 2.7, -3.4, 2, -3.6, 9.6], blend: 0.4, core: LACQUER[0],
  shapes: [
    path('mail', [[0, 1, 0], [0, -0.8, 0]], 1.5, 1.6),
    ...[worked(path('shoe', [[0, -0.9, -1.4], [0, -1.1, 1.4], [0, -1.8, 4.2], [0, -2.3, 6.6]], 1.75, 0.7), (x, y, z) => 0.2 * (z / 1.6 - floor(z / 1.6))), path('heel', [[0, -1.8, -1.7], [0, -3.4, -1.9]], 1.3, 1, H)].map((o) => cut(o, (x, y) => -3.2 - y)),
    spike('spike', [[0, -2.5, 6.2], [0, -2.4, 7.8], [0, -1.6, 9.2]], 0.62), spike('spike', [[0, -0.8, -2.4], [0, -0.4, -3.4]], 0.42),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'spike') return spikeC(q, 0.1);
    if (tag === 'mail') return wave(y, 0.8) < 0.4 ? SILVER[1] : LACQUER[1];
    if (y < -2.8) return LACQUER[4];
    const v = z / 1.6;
    return tag === 'shoe' && v - floor(v) > 0.76 ? SILVER[3] : abs(x) < 0.24 ? LACQUER[5] : plate(q, 0.1);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const EYE = [1.24, 4.5];
const eyeAt = (x, y) => { const u = abs(x) - EYE[0]; return hypot(u / 0.72, (y - EYE[1] - 0.3 * u) / 0.34); };
const head = () => ({
  K: 3, box: [-4.2, 4.2, -2.6, 9.8, -4.6, 5.2], blend: 0.8, core: PALE[1],
  shapes: [
    ell('skin', [0, 5.7, -0.6], [2.95, 3.7, 3.7]), ell('skin', [0, 3.4, 0.6], [2.2, 3, 2.7]), path('skin', [[0, -2.4, -0.2], [0, 1.4, -0.4]], 1.4, 1.5),
    // All of it bones: they stand out over his cheeks, and there is not much under those.
    ...both((s) => [path('skin', [[s * 2.55, 4, 0.2], [s * 2, 3.55, 1.9], [s * 1.1, 3.3, 2.9]], 0.62, 0.5), path('brow', [[s * 0.4, 5, 3.45], [s * 1.3, 5.5, 3.2], [s * 2.5, 6, 2]], 0.5, 0.36, H), path('ear', [[s * 2.6, 3.4, -0.3], [s * 3.1, 4.8, -0.9], [s * 3.6, 7, -1.9]], 0.72, 0.12, H), path('fang', [[s * 0.78, 1.9, 3.2], [s * 0.74, 0.5, 3.3]], 0.3, 0.09, H)]).flat(),
    path('nose', [[0, 5, 3.4], [0, 4.3, 4.2], [0, 3.3, 4.6], [0, 2.85, 4.2]], 0.42, 0.5), ell('nose', [0, 2.9, 3.8], [0.82, 0.4, 0.5]),
    path('lip', [[-1.3, 1.95, 2.4], [0, 2.12, 3.25], [1.3, 1.95, 2.4]], 0.34, 0.34, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const u = abs(x);
    if (tag === 'fang') return TALON[4];
    if (tag === 'lip') return BLOOD[3];
    if (tag === 'brow') return HAIR[1];
    if (tag === 'ear') return u < 3.2 && y > 3.6 && z > -0.9 ? PALE[1] : skin(q, -0.04);
    if (z > 1.4 && tag !== 'nose') {
      const e = eyeAt(x, y);
      if (e < 1) return EMBER[hypot(u - EYE[0] - 0.04, y - EYE[1]) < 0.24 ? 3 : 1];
      if (e < 1.5) return 0x140308;
      if (e < 2.3) return PALE[1];
    }
    // The hollows of his cheeks, and of his temples.
    if (z > 0 && z < 2.7 && y < 3 && y > 0.8 && u > 1.3) return skin(q, -0.26);
    if (tag === 'nose') return y < 2.9 && u > 0.24 ? PALE[1] : skin(q, 0.06);
    if (y < 1.7 && z > 1) return 0x20040a;
    return skin(q);
  },
});
/** It is hung from under his ears. */
export const JAW = [0, 2, 0.2];
const jaw = () => ({
  K: 3, box: [-2.8, 2.8, -4.6, 1, -1.2, 4.2], blend: 0.6, core: PALE[1],
  shapes: [
    ...both((s) => path('skin', [[s * 2, 0.2, 0.1], [s * 1.6, -0.9, 1.4], [0, -1.5, 2.7]], 0.62, 0.72)), ell('skin', [0, -1.7, 2.6], [0.95, 0.8, 0.8]), ell('skin', [0, -0.9, 1.3], [1.4, 0.6, 1.4]),
    path('lip', [[-1.2, -0.16, 2.1], [0, -0.26, 2.95], [1.2, -0.16, 2.1]], 0.32, 0.32, H), path('tooth', [[0.36, -0.2, 2.7], [0.36, 0.26, 2.7]], 0.2, 0.12, H), path('tooth', [[-0.36, -0.2, 2.7], [-0.36, 0.26, 2.7]], 0.2, 0.12, H),
    // A beard, to a point: it makes his face longer.
    path('beard', [[0, -1.7, 3], [0, -3, 3.4], [0, -4.4, 3.3]], 0.72, 0.1, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'tooth') return TALON[3];
    if (tag === 'lip') return BLOOD[4];
    if (tag === 'beard') return wave(x * 2 + y * 0.3, 1) < 0.3 ? HAIR[4] : HAIR[2];
    if (y > -0.5 && z < 2.6 && abs(x) < 1.4) return 0x20040a;
    return skin(q, z < 1.6 ? -0.2 : 0);
  },
});
const strands = (x, z) => 0.12 * sin(x * 4.4 + 0.7 * sin(z * 0.8));
const hairC = (q, more = 0) => { const [u, k] = [abs(q.x), 0.36 + 0.4 * max(0, q.ny) + 0.34 * (vnoise(q.x * 2.4, q.y * 0.4, q.z * 0.4, 611) - 0.5) - 0.3 * q.crease + more]; return u > 1.9 && u < 2.7 && q.y > 2 && q.y < 9 ? toneAt(STREAK, clamp01(k + 0.24)) : toneAt(HAIR, clamp01(k)); };
const hair = () => ({
  K: 2.6, box: [-3.8, 3.8, 0, 10.4, -5.2, 3.4], blend: 0.3, core: HAIR[0],
  shapes: [{ ...cut(worked(ell('hair', [0, 5.8, -0.8], [3.35, 4.15, 4]), (x, y, z) => strands(x, z)), (x, y, z) => { const u = abs(x); const line = 7.6 - 1.7 * exp(-((u / 0.6) ** 2)) + 0.3 * u - 0.9 * max(0, u - 2.2); return max(z > -0.6 ? line - y : -9, z < -0.6 && y < 1.2 ? 1.2 - y : -9, u > 2.4 && z > -1.4 && y < 6.4 ? 1 : -9); }), hard: true }],
  paint: (q) => (q.d > 0 ? 0 : hairC(q)),
});
/** And the rest of it, down his back. */
export const MANE = { at: [0, 3.6, -3.6], long: 16 };
const mane = () => ({
  K: 2.4, box: [-3.4, 3.4, -16.2, 1.6, -2, 2], blend: 0.3, core: HAIR[0],
  shapes: [{ tag: 'hair', hard: true, d: (x, y, z) => { const t = clamp01(-y / MANE.long); const w = 3 - 1.5 * t ** 1.6; const lock = 0.24 * sin(x * 3.4 + 0.5 * sin(y * 0.5)); return max((hypot(x / w, (z + 0.2 * sin(y * 0.3)) / (1.2 - 0.5 * t)) - 1) * (1 - 0.4 * t) - lock * 0.4, y - 1.2, -MANE.long + 2.6 * wave(x + 0.3, 1.5) - y); } }],
  paint: (q) => (q.d > 0 ? 0 : abs(abs(q.x) - 1.9) < 0.42 && q.y < 0 ? toneAt(STREAK, clamp01(0.5 + 0.3 * q.ny + 0.3 * (vnoise(q.x * 2, q.y * 0.4, 1, 613) - 0.5))) : hairC({ x: 0, y: q.y, z: q.z, ny: q.ny, crease: q.crease }, 0.1 * sin(q.x * 3.4 + 0.5 * sin(q.y * 0.5)))),
});
/** Nobody gave it to him. */
export const CROWN = [0, 7.7, -0.7];
const THORNS = Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * PI * 2; const tall = 2.6 + 2.6 * (0.5 + 0.5 * cos(a)) + 1.5 * (0.5 + 0.5 * cos(a * 2)) + (i % 2 ? -0.9 : 0.3); return { a, tall }; });
const crown = () => ({
  K: 2.6, box: [-5.4, 5.4, -1.6, 8.4, -5.6, 6], blend: 0.1, core: IRON[0],
  shapes: [
    // Two bines of it, wound about one another; and what is on them.
    ...[0, PI].map((f) => ({ tag: 'bine', hard: true, d: (x, y, z) => { const a = atan2(x, z); const r = hypot(x / 0.92, z / 1.08); return (hypot(r - 3.42 - 0.2 * cos(a * 6 + f), y - 0.3 * sin(a * 6 + f)) - 0.32) * 0.8; } })),
    ...THORNS.map(({ a, tall }) => spike('thorn', [[sin(a) * 3.2, 0, cos(a) * 3.7], [sin(a) * 4, tall * 0.5, cos(a) * 4.5], [sin(a + 0.1) * 3.8, tall, cos(a + 0.1) * 4.3]], 0.46, 0.2)),
    ...THORNS.map(({ a }) => { const b = a + 0.24; return spike('thorn', [[sin(b) * 3.4, 0, cos(b) * 3.9], [sin(b) * 4.5, -0.5 + 0.7 * sin(b * 5), cos(b) * 5]], 0.36, 0.2); }),
    ell('stone', [0, 0.5, 4.3], [0.62, 0.95, 0.6], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'stone') return EMBER[q.x + q.y > 0.9 ? 2 : 1];
    if (q.tag === 'thorn') { const t = q.shape.along(q.x, q.y, q.z); return t > 0.62 ? talon((t - 0.62) / 0.38) : iron(q, 0.06); }
    return iron(q);
  },
});

/* ------------------------------------------------------------ his cloak ------------------------------------------------------------ */

/** One of the ten: its bone goes down from where it hangs, and its skin is on the inner side of that (to -x, on his right) by `wide`; red within (+z). Folded it is as `folds` has it. */
export const GORE = { long: 42, wide: 0.54, claw: 3.4, each: 5 };
const goreEdge = (r, a) => { const t = a / GORE.wide; return GORE.long * (1 - 0.17 * sin(clamp01(t) * PI) ** 0.8 - 0.03 * t) - r; };
const dish = (r, a) => -2.2 * sin(clamp01(a / GORE.wide) * PI) * (r / GORE.long) ** 1.2;
const goreSkin = (s) => ({ tag: 'skin', hard: true, d: (x, y, z) => { const [r, a] = [hypot(x, y), atan2(-x * s, -y)]; return max((abs(z - dish(r, a)) - 0.64) * 0.9, -goreEdge(r, a) * 0.8, -a * r, (a - GORE.wide) * r, 2 - r); } });
const gore = (s) => () => ({
  K: 1.7, box: s > 0 ? [-22.4, 2.4, -GORE.long - GORE.claw - 0.4, 2, -3.6, 2.2] : [-2.4, 22.4, -GORE.long - GORE.claw - 0.4, 2, -3.6, 2.2], blend: 0.1, core: LACQUER[0],
  shapes: [goreSkin(s), path('bone', [[0, 0.6, 0], [0, -20, 0], [0, -GORE.long, 0]], 0.95, 0.42, H), ell('silver', [0, 0, 0], 1.3, H), ell('silver', [0, -21, 0], [1, 1.3, 1], H), path('claw', [[0, -GORE.long + 0.4, 0], [s * 0.4, -GORE.long - 1.8, 0.3], [s * 1.4, -GORE.long - GORE.claw, 0.7]], 0.62, 0.1, H)],
  paint(q) {
    if (q.d > 0) return 0;
    const { y, z, tag } = q;
    const x = q.x * s;
    if (tag === 'silver') return silver(q, 0.12);
    if (tag === 'claw') return talon(0.2 + 0.8 * q.shape.along(q.x, y, z));
    if (tag === 'bone') return z > 0.2 || x > 0.42 ? SILVER[3] : LACQUER[4];
    const [r, a] = [hypot(x, y), atan2(-x, -y)];
    const e = goreEdge(r, a);
    if (e < 0.7) return SILVER[3];
    const fold = sin((a / GORE.wide) * PI * 5);
    const low = clamp01(r / GORE.long);
    // Veins in it, going out from the bone, on the side the light comes through.
    const vein = abs(vnoise(r * 0.17 - a * 9, a * 7 + 3, 1, 733) - 0.5) < 0.035;
    if (z > dish(r, a)) return vein ? BLOOD[1] : toneAt(BLOOD, clamp01(0.62 - 0.3 * low + 0.16 * fold + 0.1 * (vnoise(x * 0.5, y * 0.2, 2, 735) - 0.5)));
    return e > 1.5 && e < 2.1 ? LACQUER[5] : toneAt(LACQUER, clamp01(0.34 + 0.14 * fold + 0.1 * low + 0.12 * (vnoise(x * 0.5, y * 0.2, 4, 737) - 0.5)));
  },
});
/** Where a place on one goes when it is folded: up against its bone, in pleats. */
export const folds = (s) => (x, y, z, out) => {
  const [r, a] = [hypot(x, y), atan2(-x * s, -y)];
  if (a < 0.02 || x * s > -0.4) return;
  const t = clamp01(a / GORE.wide);
  const low = r / GORE.long;
  out[0] = -x * 0.6;
  // (So that its hem is level with the end of its bone, or nearly.)
  out[1] = -(r - -y) * 0.8 - 1.6 * t * low;
  out[2] = (sin(t * PI * 5) * 1.7 - 1.1 * t) * low + 2.2 * sin(t * PI) * low ** 1.2;
};

/* ------------------------------------------------------------ what he holds ------------------------------------------------------------ */

/** Sangrave: y is up it, 0 the middle of his right fist; `left` where the other one goes. */
export const BLADE = { tip: 50, guard: 4.6, left: -5.6, foot: -10 };
const wideAt = (y) => { const t = clamp01((y - BLADE.guard) / (BLADE.tip - BLADE.guard)); return (3.1 - 1.3 * t) * min(1, (BLADE.tip - y) / 7.5) ** 0.8 + (y < 14 ? 0.7 * wave(y, 2.4) * clamp01((14 - y) / 4) : 0); };
const steel = { tag: 'blade', hard: true, d: (x, y, z) => { const w = max(0.05, wideAt(y)); return max((abs(x) / w + abs(z) / (0.34 * w + 0.3) - 1) * min(0.9, w * 0.5), BLADE.guard - 0.6 - y, y - BLADE.tip); } };
const RUNES = [[0, 0.5], [0.62, 1.4], [0, 2.4], [-0.62, 3.2]];
const sword = () => ({
  K: 2.3, box: [-10.6, 10.6, -13, BLADE.tip + 0.3, -2.6, 2.8], blend: 0.1, core: LACQUER[0],
  shapes: [
    steel, path('grip', [[0, -8.6, 0], [0, 3.4, 0]], 0.8, 0.92, H), hoop('silver', [0, -2.6, 0], 0.86, 0.34, 'y', H),
    // For a guard it has the house's bat, looking at whoever is in front of it.
    ...both((s) => [spike('wing', [[s * 0.8, 3.8, 0], [s * 5, 5.6, 0], [s * 9.8, 4.2, 0]], 0.72, 0.16), spike('wing', [[s * 4.6, 5.4, 0], [s * 6.4, 2.4, 0], [s * 6.8, 0.2, 0]], 0.5, 0.12), spike('wing', [[s * 2.6, 4.6, 0], [s * 3.2, 2.2, 0], [s * 3.1, 0.6, 0]], 0.46, 0.12), web('web', [s * 1, 4, 0], [s * 3, 1.6, 0], [s * 4.6, 5.2, 0], [s * 6.6, 1.2, 0], 0.2, { dip: 0.3 }), web('web', [s * 4.6, 5.2, 0], [s * 6.6, 1.4, 0], [s * 5.4, 5.6, 0], [s * 9.4, 4.2, 0], 0.2, { dip: 0.2 }), path('ear', [[s * 0.7, 5, 1], [s * 1.2, 6.9, 1]], 0.46, 0.1, H)]).flat(),
    ell('silver', [0, 4.2, 0.6], [1.3, 1.6, 1.3], H), ell('eye', [0.5, 4.5, 1.8], 0.3, H), ell('eye', [-0.5, 4.5, 1.8], 0.3, H),
    ...both((s) => path('silver', [[0, -8.4, 0], [s * 1.7, -9.7, 0], [s * 1.3, -11.6, 0], [0, -12.6, 0]], 0.4, 0.34, H)), ell('stone', [0, -10.3, 0], [1.05, 1.3, 1], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'stone') return EMBER[x + y > -9.6 ? 2 : 1];
    if (tag === 'eye') return EMBER[2];
    if (tag === 'silver' || tag === 'wing' || tag === 'ear') return silver(q, 0.12);
    if (tag === 'web') return LACQUER[3];
    if (tag === 'grip') return wave(y + 0.3 * atan2(x, z), 1) < 0.3 ? SILVER[3] : BLOOD[2];
    const w = wideAt(y);
    // What runs down the middle of it, and what is written there.
    if (y < 30 && abs(x) < 0.26) return EMBER[wave(y, 5) < 0.24 ? 2 : 1];
    if (y < 32 && abs(x) < 0.7) return BLOOD[2];
    if (y > 9 && y < 34) { const v = (y - 9) % 5; if (RUNES.some(([a, b]) => abs(x - a * 2.2) < 0.24 && abs(v - b) < 0.4)) return EMBER[0]; }
    if (w - abs(x) < 0.52) return SILVER[z * x > 0 ? 5 : 4];
    return z * x > 0 ? LACQUER[3] : LACQUER[4];
  },
});
/** The cup the bargain was drunk from: by the stem of it, and 0 is there. */
export const CUP = { lip: 5.6 };
const cup = () => ({
  K: 3, box: [-3.6, 3.6, -4, 7, -3.6, 3.6], blend: 0.1, core: SILVER[1],
  shapes: [
    lathe('silver', [0, 5.4, 0], [[0, 2.9], [1.8, 2.9], [3.3, 2], [4, 0.8], [4.6, 0.6], [5.2, 1], [5.8, 0.6], [7.6, 0.6], [8.4, 1.4], [9, 2.2]]), hoop('silver', [0, 5.4, 0], 2.8, 0.3, 'y', H),
    ell('wine', [0, 5.3, 0], [2.55, 0.5, 2.55], H), ...[0, 1, 2, 3].map((i) => { const a = (i / 4) * PI * 2 + PI / 4; return path('talon', [[cos(a) * 0.8, 1, sin(a) * 0.8], [cos(a) * 2.7, 2.4, sin(a) * 2.7], [cos(a) * 3.2, 4.6, sin(a) * 3.2], [cos(a) * 2.9, 6.4, sin(a) * 2.9]], 0.42, 0.12, H); }), ...[0, 1, 2, 3].map((i) => { const a = (i / 4) * PI * 2; return ell('stone', [cos(a) * 2.75, 3.6, sin(a) * 2.75], 0.5, H); }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wine' ? EMBER[hypot(q.x + 0.7, q.z - 0.6) < 0.6 ? 2 : 1] : q.tag === 'stone' ? EMBER[0] : q.tag === 'talon' ? talon(q.shape.along(q.x, q.y, q.z)) : silver(q, 0.16)),
});
const drop = () => ({ K: 3.2, box: [-0.7, 0.7, -0.8, 1.4, -0.7, 0.7], blend: 0.2, core: BLOOD[3], shapes: [ell('drop', [0, 0, 0], [0.5, 0.6, 0.5]), path('drop', [[0, 0.2, 0], [0, 1.2, 0]], 0.4, 0.08)], paint: (q) => (q.d > 0 ? 0 : EMBER[1]) });

/* ------------------------------------------------------------ and those that come with him ------------------------------------------------------------ */

/** A bat, flying to +z: the middle of it, and then its wings, that are hung from BAT.wing. */
export const BAT = { wing: [0.8, 0.5, 0.4], span: 9.6 };
const batBody = () => ({
  K: 2.6, box: [-1.9, 1.9, -1.8, 3.8, -4, 4], blend: 0.5, core: HAIR[1],
  shapes: [ell('fur', [0, 0, -0.8], [1.1, 1.1, 2.4]), ell('fur', [0, 0.5, 1.9], [1.15, 1.1, 1.2]), ell('snout', [0, 0.1, 2.9], [0.55, 0.45, 0.6]), ...both((s) => [path('ear', [[s * 0.6, 1.2, 1.7], [s * 1.2, 3.4, 1.4]], 0.62, 0.12, H), ell('eye', [s * 0.56, 0.72, 2.85], 0.34, H), path('claw', [[s * 0.4, -0.6, -2.6], [s * 0.5, -0.9, -3.7]], 0.24, 0.08, H)]).flat()],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'eye') return EMBER[1];
    if (q.tag === 'claw') return TALON[2];
    if (q.tag === 'ear') return q.nz > 0.3 ? 0x6e2434 : 0x4a4056;
    if (q.tag === 'snout') return 0x5a4a58;
    return toneAt([0x120e18, 0x1e1826, 0x2c2436, 0x40364c, 0x5a4e68], clamp01(0.42 + 0.34 * q.ny + 0.5 * (vnoise(q.x * 1.6, q.y * 1.6, q.z * 0.8, 811) - 0.5)));
  },
});
const batWing = (s) => () => {
  const front = (u) => 1.4 + 2.4 * sin(min(1, u / 0.44) * PI / 2) - max(0, u - 0.44) * 6.4;
  const back = (u) => -4.6 * (1 - u ** 2.2) - 0.4 + 2.2 * wave(u * 3 + 0.5, 1) - 1.1;
  const rise = (u) => 0.9 * sin(u * PI);
  return {
    K: 2.2, box: s > 0 ? [-0.4, 9.8, -0.8, 2, -7, 4.4] : [-9.8, 0.4, -0.8, 2, -7, 4.4], blend: 0.1, core: HAIR[1],
    shapes: [{ tag: 'wing', hard: true, d: (x, y, z) => { const u = clamp01((s * x) / BAT.span); return max(abs(y - rise(u)) - 0.34, (z - front(u)) * 0.7, (back(u) - z) * 0.4, -s * x, s * x - BAT.span); } }],
    paint(q) {
      if (q.d > 0) return 0;
      const u = clamp01((s * q.x) / BAT.span);
      if (front(u) - q.z < 0.7) return 0x5c5070;
      if (wave(u * 3 + 0.5, 1) < 0.16 && u > 0.2) return 0x453a56;
      return q.y > rise(u) ? 0x2a2236 : 0x7a1222;
    },
  };
};

let kit = null;
export function sangraveForm() {
  kit ||= joinForms([], LORD_U, [
    ['hips', hips], ['chest', chest], ['heart', heart], ['collar', collar], ['head', head], ['jaw', jaw], ['hair', hair], ['mane', mane], ['crown', crown], ['tabard', tabard], ['claw', claw], ['sword', sword], ['cup', cup], ['drop', drop], ['bat', batBody],
    ...[['L', -1], ['R', 1]].flatMap(([k, s]) => [[`arm${k}`, arm(s)], [`fore${k}`, fore(s)], [`hand${k}`, hand(s)], [`paul${k}`, pauldron(s)], [`thigh${k}`, thigh(s)], [`shin${k}`, shin(s)], [`foot${k}`, foot], [`tasset${k}`, tasset(s)], [`wing${k}`, batWing(s)], [`gore${k}`, gore(s)]]),
  ].map(([id, spec]) => [id, () => carveForm(spec())]));
  return kit;
}
