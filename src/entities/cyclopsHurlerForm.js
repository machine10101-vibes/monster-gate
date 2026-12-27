import { BONE, CYC_BONES, EYE, FINE, HAIR, HIDE, JAW, K, belt, eyeball, faceC, footC, footOf, jawOf, joinCyclops, lidOf, on, shinOf, skinOf, skullOf, thighOf, turns, woundOn } from './cyclopsForm.js';
import { ell, hoop, loft, pair, path, toneAt, vnoise } from './giantForm.js';
import { around, hide, lit, palm, skinC, worked } from './manForm.js';
import { steel } from './plateForm.js';

/**
 * The One-Eyed Hurler, carved in pieces: a cyclops who has thrown stones all his life and nothing else. He is long and lean,
 * nothing at the waist, and everything he has eaten has gone to his right arm, which is painted, bound at the wrist and half as
 * thick again as the other. On his back is a creel of withies full of boulders, and the next one is always in his hand.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

export const HURLER_BONES = { ...CYC_BONES, hip: 19.85, waist: 1, neck: [0, 12.6, 3.6], shoulder: [9.2, 11.6, 0], arm: 10.4, grip: 12.4, wrist: 12.4, leg: [4.1, 0.5, 0], thigh: 8.8, shin: 8.2 };

const DUN = [0x2b1f15, 0x4e3b28, 0x755b40, 0x9a7a57, 0xbd9a72, 0xdcbd96];
const RED = [0x240605, 0x420c08, 0x62130c, 0x831e12, 0xa3321d, 0xbe5038];
const WRAP = [0x221c18, 0x3c332c, 0x5a4e44, 0x7a6c5e, 0x9a8b7a, 0xb8aa96];
const WITHY = [0x24170c, 0x422c18, 0x644627, 0x87633a, 0xa98452, 0xc8a672];
/** The stones he throws: whatever the mesa is made of. */
const STONES = [[0x322a23, 0x42392f, 0x574c41, 0x786a5a, 0x9a8a75, 0xbcab93], [0x36281f, 0x4a3529, 0x664a39, 0x8a6750, 0xaa866b, 0xc7a88c], [0x2c2a27, 0x3b3834, 0x4d4a46, 0x6b6761, 0x8b867e, 0xaca69b]];
const MOSS = [0x2c3a12, 0x4a5a1e, 0x6d7e30];
const FLINT = [0x1c1814, 0x332d26, 0x4e463b, 0x6c6353, 0x8f8571, 0xb8ae98];

const skin = skinOf(DUN, { furry: 0.22 });
/** War paint: red ochre, worn thin where it creases. */
const ochre = (q, more = 0) => (vnoise(q.x * 1.8, q.y * 1.8, q.z * 1.8, 31) > 0.84 ? 0 : skinC(RED, q, more + 0.1));

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const LEAN = loft('body', 'y', [
  [-2.8, 0, 0.2, 5.7, 4.4, 4.3], [0, 0, 0.4, 5.7, 4.7, 4.4], [3, 0, 0.3, 6.1, 5, 4.9], [6.4, 0, 0, 7.4, 5.4, 6], [9.4, 0, -0.4, 8.5, 5, 7], [11.6, 0, -0.9, 8.2, 4.5, 7.2], [13.6, 0, -0.8, 6, 4.1, 6], [15.2, 0, 0, 3.8, 3.5, 4.2],
]);
const BODY = [
  { ...LEAN, tag: 'skin' }, pair(ell('skin', [4, 9.3, 3.6], [4.1, 2.6, 2.3])), ell('skin', [8.2, 12.2, -0.4], [4.4, 3.5, 4.3]), ell('skin', [-7.8, 11.8, -0.4], [3.3, 2.7, 3.4]), pair(ell('skin', [5.7, 7.2, -2.8], [2.7, 4.8, 3.2])),
  path('skin', [[8.6, 13.8, -1], [3.4, 15.2, 0]], 2.3, 2.3), path('skin', [[-7.6, 13, -1], [-3.4, 15, 0]], 1.7, 2.1), path('skin', [[0, 12.4, 0.2], [0, 14.6, 4.2]], 4, 3.4),
];
/** The straps of the creel: over both shoulders and down under his arms. */
const STRAP = 5.6;
const strapAt = (x, y, z) => min(abs(abs(x) - STRAP - max(0, 9 - y) * 0.16) - 1, 40);
/** How far a point is from the print of a red hand on his breast, below zero on it. */
function handAt(x, y) {
  const [u, v] = [x + 0.2, y - 4.6];
  let d = hypot(u / 1.7, v / 1.5) - 1;
  for (const [i, l] of [[-1.5, 3], [-0.5, 3.6], [0.5, 3.4], [1.5, 2.7]]) d = min(d, max(abs(u - i * (1 + max(0, v) * 0.12)) - 0.4, v - l, -v));
  return min(d, max(abs(v - 0.3 - (u - 1.6) * 0.5) - 0.42, u - 3.1, 1 - u));
}
const chest = () => ({
  K: 1.75, box: [-12, 13.4, -2.8, 17.6, -9.4, 8.4], blend: 1.4, core: DUN[0], skin: 1.5,
  shapes: [
    ...BODY, { tag: 'strap', hard: true, d: (x, y, z) => max(min(...BODY.slice(0, 7).map((s) => s.d(x, y, z))) - 0.8, strapAt(x, y, z), 0.6 - y) },
    // Sling stones with a hole through them, on a cord round his neck.
    ...[-2, -1, 0, 1, 2].map((i) => ({ ...ell('bead', [i * 1.5, 11.7 + 0.42 * i * i, 5 - abs(i) * 0.42], [0.95, 1.05, 0.7], { hard: true }), n: abs(i) })),
  ],
  paint: on('chest', (q) => {
    const { x, y, z } = q;
    if (q.tag === 'strap') { const e = strapAt(x, y, z); return e > -0.36 ? HIDE[1] : abs((((y + abs(z) * 0.6) * 0.5 + 20) % 1) - 0.5) < 0.12 ? BONE[3] : hide(HIDE, q, 0.12); }
    if (q.tag === 'bead') return toneAt(STONES[q.shape.n], lit(q, 0.1));
    if (z > 1 && handAt(x, y) < 0) { const c = ochre(q); if (c) return c; }
    // His ribs, and the hollow under them.
    if (z > -4 && abs(x) > 3 && y > 1.6 && y < 7.2) { const u = (y - abs(x) * 0.34 + 20) / 1.55; if (abs((u % 1) - 0.5) < 0.2) return skinC(DUN, q, -0.34); }
    if (z > 2 && abs(x) < 2.8 && y > 0.4 && y < 7 && (abs(x) < 0.3 || abs(((y / 2.1 + 20) % 1) - 0.5) < 0.12)) return skinC(DUN, q, -0.26);
    return skin(q);
  }),
});

const hips = () => ({
  K: 1.75, box: [-9.4, 9.4, -6.8, 2.8, -7.4, 8.6], blend: 1, core: RED[0], skin: 1.4,
  shapes: [
    loft('cloth', 'y', [[-5.6, 0, 0, 6, 4.4, 4.6], [-2.4, 0, 0.2, 6.6, 5, 5], [2.4, 0, 0.3, 6, 5, 4.7]]), belt(0.2, 1.5, 0.7, LEAN),
    ell('knot', [-3.6, 0.2, 6], [1.7, 1.5, 1.1], { hard: true }), path('end', [[-3.8, -0.6, 6.4], [-4.4, -3.4, 6.8], [-4.2, -6, 6.6]], 0.8, 0.5, { hard: true }), path('end', [[-3, -0.6, 6.6], [-2.6, -3, 7.2], [-2.9, -4.8, 7]], 0.75, 0.5, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cloth') return toneAt(RED, lit(q, -0.12));
    // A rope of hide wound three times round.
    const u = q.tag === 'belt' ? q.y * 0.98 + 0.5 : 0;
    if (q.tag === 'belt' && abs(u - floor(u) - 0.5) > 0.36) return HIDE[0];
    return hide(HIDE, q, 0.2 * sin(around(q) * 22 + q.y * 5) + 0.14);
  },
});

/** A red loincloth, long before and behind, with a border of teeth; strips of hide at his sides. */
const HEM = -11.4;
const skirts = () => {
  const bell = loft('kilt', 'y', [[HEM - 0.6, 0, 0.2, 8.8, 8, 7], [-6, 0, 0.3, 8.2, 7.4, 6.6], [-2.4, 0, 0.3, 7.2, 6.2, 5.8], [1, 0, 0.3, 6.4, 5.7, 5]]);
  const turn = (x, z) => abs(atan2(x, z));
  const flap = (x, y, z) => min(turn(x, z) - 0.62 + (y + 6) * 0.012, PI - 0.66 - turn(x, z)) * 7;
  const hem = (x, z) => HEM + 0.5 + 0.34 * abs(x) + 1.3 * vnoise(x * 1.1, 2, z * 0.4, 21);
  const strip = (x, z) => ((atan2(x, z) * 5.2 + 40) % 1);
  return {
    K: 1.75, box: [-10, 10, HEM - 0.8, 1, -8.6, 9.4], blend: 0.2, core: RED[0],
    shapes: [
      { tag: 'strip', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) + 0.6) - 0.52, y - 0.4, -6.4 + 1.6 * vnoise(floor(atan2(x, z) * 5.2 + 40), 5, 0, 22) - y, (abs(strip(x, z) - 0.5) - 0.42) * 1.4) },
      { tag: 'cloth', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.4 - 0.35 * sin(x * 1.5 + 0.4)) - 0.52, y - 0.5, flap(x, y, z), hem(x, z) - y) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'strip') return hide(HIDE, q, 0.04 + 0.2 * (abs(strip(x, z) - 0.5) < 0.3));
      const up = y - hem(x, z);
      const f = flap(x, y, z);
      if (f > -0.55) return RED[0];
      // A row of teeth along the foot of it, drawn in bone ash.
      const v = (abs(((x * 0.62 + 20) % 1) - 0.5) * 2) * 1.7;
      if (up > 1 && up < 1.5) return BONE[2];
      if (up > 1.5 && up < 1.5 + v) return toneAt(BONE, lit(q, -0.2));
      return toneAt(RED, lit(q, 0.02 + 0.16 * sin(x * 1.5 + 0.4)));
    },
  };
};

/* ------------------------------------------------------------ what he throws ------------------------------------------------------------ */

const boulder = (tag, at, r, n) => { const e = ell(tag, at, [r, r * 0.9, r * 1.04], { hard: true, rot: [n, n * 2, n * 3] }); return { ...worked(e, (x, y, z) => (vnoise(x * 0.5 + n * 9, y * 0.5, z * 0.5, 23) - 0.5) * r * 0.62), n }; };
const stoneC = (q, n) => {
  const { x, y, z } = q;
  if (q.ny > 0.35 && vnoise(x * 0.8, y * 0.8, z * 0.8, 24 + n) > 0.62) return MOSS[min(2, floor((lit(q, 0.1) * 3)))] || MOSS[0];
  return abs(vnoise(x * 0.62, y * 0.62, z * 0.62, 25 + n) - 0.5) < 0.035 ? STONES[n % 3][0] : toneAt(STONES[n % 3], lit(q, (vnoise(x * 1.6, y * 1.6, z * 1.6, 26) - 0.5) * 0.4 + 0.06));
};
/** The one in his hand, about its own middle. */
export const ROCK_R = 3.7;
const rock = () => ({ K: 1.7, box: [-5.2, 5.2, -5, 5, -5.2, 5.2], core: STONES[0][1], shapes: [boulder('rock', [0, 0, 0], ROCK_R, 0)], paint: (q) => (q.d > 0 ? 0 : stoneC(q, 0)) });

/** The creel: withies woven round staves, a rope through the rim, and more boulders than it was made for. `y` 0 is its rim. */
const CREEL = loft('creel', 'y', [[-14, 0, 0, 3.8, 3.4, 3.4], [-11, 0, 0, 5, 4.4, 4.4], [-6, 0, 0, 5.9, 5.1, 5.2], [-2, 0, 0, 6.3, 5.4, 5.5], [0.6, 0, 0, 6.1, 5.2, 5.4]]);
const PILE = [[-3, 1.8, 0.6, 3.1], [2.8, 1.4, -0.8, 3.1]];
/** The two on top, which are not made fast: how big each is by the one in his hand. */
export const LOOSE = [[-0.6, 3.6, 2.4, 0.74], [1.4, 4.6, -1.8, 0.8]];
const bag = () => ({
  K: 1.5, box: [-7.6, 7.6, -14.8, 7.6, -7, 7], blend: 0.1, core: WITHY[0], skin: 1.4,
  shapes: [
    { ...worked(CREEL, (x, y, z) => 0.24 * sin(atan2(x, z) * 12) * (floor(y / 1.5 + 40) % 2 ? 1 : -1)), hard: true, tag: 'creel', d: (x, y, z) => max(CREEL.d(x, y, z) - 0.24 * sin(atan2(x, z) * 12) * (floor(y / 1.5 + 40) % 2 ? 1 : -1), -14 - y, y - 0.5) },
    { tag: 'rim', hard: true, d: (x, y, z) => hypot(CREEL.d(x, 0, z), y - 0.2) - 0.85 }, { tag: 'rim', hard: true, d: (x, y, z) => hypot(CREEL.d(x, y, z), y + 9) - 0.7 },
    ...PILE.map(([x, y, z, r], i) => boulder('stone', [x, y, z], r, i + 1)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const a = atan2(q.x, q.z);
    if (q.tag === 'stone') return stoneC(q, q.shape.n);
    if (q.tag === 'rim') return abs((((a * 5 + q.y * 0.6) + 40) % 1) - 0.5) < 0.16 ? HIDE[1] : hide(HIDE, q, 0.24);
    // Over one stave and under the next.
    const row = floor(q.y / 1.5 + 40);
    const v = q.y / 1.5 + 40 - row;
    const over = sin(a * 12) * (row % 2 ? 1 : -1);
    if (v < 0.2) return WITHY[0];
    return toneAt(WITHY, lit(q, over * 0.22 + 0.04, { mottle: 0.2 }));
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const strand = (q, u) => toneAt(HAIR, lit(q, 0.05 + 0.22 * sin(u)));
const ROPES = [[-3.6, 0], [-1.3, 1], [1.2, 2], [3.5, 3]];
const head = () => ({
  K: 2.35, box: [-7.2, 7.2, -5.8, 11.6, -9.6, 7.6], blend: 0.9, core: DUN[0], skin: 1.4,
  shapes: [
    ...skullOf({ nose: 0.92, brow: 0.9 }), pair(ell('plug', [5.9, 2.8, -0.2], [0.75, 0.95, 0.95], { hard: true })),
    // Hair in ropes down his back, a bead of bone on each, held in by a red band.
    ell('hair', [0, 8.6, -2.6], [4.3, 2.4, 3.6], { hard: true }), ...ROPES.map(([x, i]) => path('rope', [[x * 0.8, 8.6, -4.4], [x, 4.8, -6.8], [x * 1.14, 0.4, -7.6], [x * 1.2, -3.6 - (i % 2) * 1.2, -7]], 1.35, 0.6, { hard: true })),
    ...ROPES.map(([x, i]) => ell('bead', [x * 1.18, -2.6 - (i % 2) * 1.2, -7.2], [1.05, 0.7, 1.05], { hard: true })),
    { tag: 'band', hard: true, d: (x, y, z) => max(ell('', [0, 7.4, -1.4], [4.9, 4.2, 5.2]).d(x, y, z) - 0.5, abs(y - 8.7 - z * 0.3) - 0.9) }, ell('flint', [0, 9.9, 4], [1.1, 1.3, 0.9], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    switch (q.tag) {
      case 'hair': return strand(q, atan2(x, z + 3) * 9);
      case 'rope': { const t = q.shape.along(x, y, z) * 7; return abs(t - floor(t) - 0.5) > 0.4 ? HAIR[0] : strand(q, t * 5 + x * 5); }
      case 'bead': return toneAt(BONE, lit(q, 0.06));
      case 'plug': return toneAt(STONES[2], lit(q, 0.1));
      case 'band': return abs(y - 8.7 - z * 0.3) > 0.58 ? RED[1] : toneAt(RED, lit(q, 0.12 * sin(atan2(x, z) * 16)));
      case 'flint': return steel(FLINT, q, 0.12);
      // Two fingers of soot drawn down under the eye.
      default: return faceC(DUN, q, { mark: () => (z > 1.4 && y < 3.4 && y > 0.2 && abs(abs(x) - 3) < 1.2 && abs(abs(x) - 3) > 0.32 && q.tag !== 'nose' ? [0x1c1613, 0x2c2420][q.ny > 0 ? 1 : 0] : 0) });
    }
  },
});
/** The ends of his headband, loose at the side of his head. */
export const TAILS_AT = [4.7, 7.7, -3.4];
const tails = () => ({
  K: 2.1, box: [-1.6, 3, -8.8, 0.9, -3.8, 1.4], blend: 0.1, core: RED[1],
  shapes: [path('tail', [[0, 0, 0], [0.8, -2.6, -0.8], [0.8, -5.4, -1], [1.4, -8, -1.6]], 0.8, 0.95, { hard: true }), path('tail', [[0, 0, 0], [0.2, -2, -1.6], [0.3, -4.2, -2.4], [0.2, -6, -2.6]], 0.75, 0.85, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : toneAt(RED, lit(q, 0.14 * sin(q.y * 2.4 + q.z)))),
});

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

/** The arm he throws with, and the one he points with. */
const THICK = (s) => (s > 0 ? 1.24 : 0.88);
const armShape = (s, r) => [
  ell('skin', [s * 0.7, -0.9, 0], [4 * r, 4.4 * r, 4.2 * r]), ell('skin', [s * 0.2, -5.4, 1.1], [2.8 * r, 4, 2.7 * r]), ell('skin', [s * 0.3, -4.8, -1.4], [2.7 * r, 4.2, 2.5 * r]),
  loft('skin', 'y', [[-11.4, 0, 0, 2.3 * r, 2.4 * r, 2.4 * r], [-8.6, 0, 0, 2.4 * r, 2.5 * r, 2.5 * r], [-4, 0, 0, 2.8 * r, 2.8 * r, 2.8 * r], [0, 0, 0, 3 * r, 3 * r, 3 * r]]),
];
const foreShape = (r) => [loft('skin', 'y', [[-11.4, 0, 0, 1.8 * r, 1.9 * r, 1.8 * r], [-8.4, 0, 0.1, 2.1 * r, 2.2 * r, 2 * r], [-3.8, 0, 0.2, 3.2 * r, 3.2 * r, 3 * r], [0, 0, 0, 2.7 * r, 2.7 * r, 2.8 * r], [1.4, 0, 0, 2.2 * r, 2.2 * r, 2.3 * r]])];
/** A whorl of ochre on the point of that shoulder. */
const whorl = (q) => { if (q.nx < 0.2) return false; const r = hypot(q.z, q.y + 1.2); return r < 4.1 && r > 0.5 && abs((((r * 0.52 - atan2(q.y + 1.2, q.z) / (2 * PI)) + 20) % 1) - 0.5) < 0.2; };
const arm = (s) => () => ({
  K, box: [-5.8, 5.8, -12, 5, -5.8, 5.8], blend: 1.2, core: DUN[0], skin: 1.4, shapes: armShape(s, THICK(s)),
  paint: on('arm', (q) => (s > 0 && ((whorl(q) && ochre(q)) || (abs(q.y + 7.4) < 0.5 && ochre(q)) || (abs(q.y + 8.9) < 0.5 && ochre(q)))) || skin(q)),
});
const fore = (s) => () => {
  const bones = foreShape(THICK(s));
  return {
    K, box: [-5, 5, -11.8, 2.8, -5, 5], blend: 1, core: DUN[0], skin: 1.4,
    // The throwing wrist is bound; on the other, rings of stone.
    shapes: [...bones, ...(s > 0 ? [woundOn('wrap', bones[0], -10.8, -3.6, 0.8, 1.7)] : [-9.6, -7.4].map((h, i) => ({ tag: 'ring', hard: true, n: i, d: (x, y, z) => max(bones[0].d(x, y, z) - 1, abs(y - h) - 0.8) })))],
    paint: on('fore', (q) => {
      if (q.tag === 'wrap') { const t = turns(q, 1.7); return t < 0.17 ? WRAP[0] : toneAt(WRAP, lit(q, 0.2 * t + (vnoise(q.x * 2, q.y * 2, q.z * 2, 27) - 0.5) * 0.3)); }
      return q.tag === 'ring' ? toneAt(STONES[q.shape.n * 2], lit(q, 0.04)) : skin(q);
    }),
  };
};
const leg = (s) => () => ({ K: 1.75, box: [-5, 5, -10, 3.4, -5.2, 5.2], blend: 1.2, core: DUN[0], skin: 1.4, shapes: thighOf('skin', s, 0.84), paint: on('thigh', skin) });
const shin = () => () => {
  const bones = shinOf('skin', 0.84);
  return { K: 1.75, box: [-4.2, 4.2, -9.2, 2.8, -4.4, 4.4], blend: 1.1, core: DUN[0], skin: 1.4, shapes: [...bones, loft('skin', 'y', [[-8.8, 0, 0, 1.9, 1.9, 2], [-6, 0, 0, 2, 2, 2.2]]), woundOn('wrap', bones[0], -7.8, -1.6, 0.8, 1.8)], paint: on('shin', (q) => { if (q.tag !== 'wrap') return skin(q); const t = turns(q, 1.8); return t < 0.18 ? HIDE[0] : hide(HIDE, q, 0.24 * t); }) };
};
const foot = (s) => () => ({ K, box: [-4.4, 4.4, -3.2, 2.8, -4.4, 7.2], blend: 0.8, core: DUN[0], skin: 1.4, shapes: footOf(s), paint: footC(DUN) });

/** Where the middle of the stone is, from the middle of the hand that has it. */
export const HOLD = [0, -4.9, 0.3];
/** A hand as wide as a shield, open round a stone: four fingers over it and the thumb behind. */
const FINGERS = [-1.05, -0.35, 0.35, 1.05, PI];
const handR = () => ({
  K: FINE, box: [-5.6, 5.6, -7, 3.6, -6, 6.4], blend: 0.6, core: DUN[0],
  shapes: [
    path('hand', [[0, 2.4, 0], [0, 0, 0.1]], 2.3, 2.6), ell('hand', [0, -0.5, 0.2], [3, 1.5, 3]),
    ...FINGERS.map((a, i) => { const [u, v] = [sin(a), cos(a)]; const l = i === 4 ? 0.82 : 1 - abs(i - 1.5) * 0.05; const p = (r, y) => [u * r, y * l, v * r + 0.3]; return { ...path('finger', [p(2, -0.4), p(3.9, -1.5), p(4.7, -3.8), p(4.3, -5.9)], i === 4 ? 1.25 : 1.1, 0.72, { hard: true }), way: [u, v] }; }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'finger') return skinC(DUN, q, q.y < -0.9 ? -0.24 : 0.02);
    const t = q.shape.along(q.x, q.y, q.z);
    const [u, v] = q.shape.way;
    return t > 0.88 && q.nx * u + q.nz * v > 0.3 ? BONE[2] : abs(t - 0.4) < 0.05 || abs(t - 0.7) < 0.04 ? skinC(DUN, q, -0.26) : skinC(DUN, q, 0.08);
  },
});
const handL = () => ({ K: FINE, box: [-4, 4, -5.8, 3.2, -3, 4], blend: 0.5, core: DUN[0], shapes: palm(-1, 1.42), paint: (q) => (q.d > 0 ? 0 : skinC(DUN, q, q.tag === 'finger' ? 0.1 : 0)) });

/** Where the pieces that are his own hang. */
export const HURLER_AT = { jaw: JAW, eye: EYE, bag: [0, 9.6, -12.2], tails: TAILS_AT, rock: HOLD };
const PIECES = { chest, hips, skirts, bag, rock, head, tails, jaw: jawOf(DUN, { stubble: 0.12, tusk: 2.2 }), eye: eyeball(), lid: lidOf(DUN), arm, fore, thigh: leg, shin, foot, handR, handL };

let form = null;
export function cyclopsHurlerForm() {
  return (form ||= joinCyclops(PIECES, ['chest', 'hips', 'skirts', 'bag', 'rock', 'head', 'tails', 'jaw', 'eye', 'lid']));
}
