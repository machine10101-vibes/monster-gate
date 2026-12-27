import { BONE, EYE, FACE, FINE, HIDE, JAW, K, armOf, eyeball, faceC, footC, footOf, foreOf, handOf, jawOf, joinCyclops, lidOf, on, shinOf, skinOf, skullOf, thighOf, turns, woundOn } from './cyclopsForm.js';
import { ell, less, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, hide, lit, metal, palm, skinC, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Mogra, the Stone-Seer, carved in pieces over the cyclops of src/entities/cyclopsForm.js: so old that she has begun to go back to
 * the rock. She is bent double under a ring of standing stones that has come up through her back, with moss for a shawl; more of
 * them stand round her head. Her own eye is all but blind, painted round in white clay. It is the stone that sees: it floats
 * over her left hand with an eye cut in it that burns, and three knucklebones go round it.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

const HOAR = [0x1e1a15, 0x3a332a, 0x5a5145, 0x7c7262, 0x9f947f, 0xc1b69e];
const ROCK = [0x211b15, 0x3a3127, 0x584c3e, 0x7a6c59, 0x9d8d75, 0xbfae92];
const MOSS = [0x10130a, 0x1f2510, 0x343c1a, 0x4d5628, 0x6b723c, 0x8c8f59];
const OCHRE = [0x2a0a05, 0x4e160a, 0x742412, 0x96371e];
const WOOL = [0x23160e, 0x3e2a1c, 0x5c4230, 0x7b5c46, 0x98785f, 0xb39479];
const SOOT = [0x070504, 0x100b09, 0x1c1410, 0x2c2019, 0x402f25, 0x5a4536];
const GREY = [0x2a2620, 0x4a443a, 0x6f675a, 0x958b7a, 0xb9ae9a, 0xd8ceba];
const CLAY = [0x6e6452, 0x9d917a, 0xc9bda3, 0xe6dcc6, 0xf6efdf];
const COPPER = [0x2e1206, 0x5c270d, 0x93441a, 0xc26a2c, 0xe59a54, 0xffd096];
const ASH = [0x1d140d, 0x33251a, 0x4d3a2a, 0x6b533d, 0x8a6e53, 0xa98c6e];
/** What burns in whatever she has cut an eye in. */
const FIRE = [0xb8560a, 0xff9d1c, 0xffcc4c, 0xfff0ae].map((c) => c | GLOW);
/** Her own eye: milk over grey. */
const MILK = [0x6d7468, 0x8d978a, 0xb2bcae, 0xd3dacd, 0xf2f5ec];

/** Lichen on whatever has stood out in the weather. */
const lichen = (x, y, z, much = 0.7) => vnoise(x * 0.62, y * 0.62, z * 0.62, 61) > much;
const old = skinOf(HOAR, { furry: 0, hair: GREY });
const skin = (q, more = 0) => (lichen(q.x + 7, q.y, q.z, 0.77) ? toneAt(MOSS, lit(q, 0.24)) : old(q, more));
/** Standing stone: grained, chipped at the edges, moss on top of it. */
const rockC = (q, more = 0) => {
  const { x, y, z } = q;
  if (q.ny > 0.3 && vnoise(x * 0.7, y * 0.5, z * 0.7, 62) > 0.56) return toneAt(MOSS, lit(q, 0.16));
  return toneAt(ROCK, lit(q, more + (vnoise(x * 0.9, y * 0.35, z * 0.9, 63) - 0.5) * 0.55));
};
const rough = (s, amp = 0.7, n = 0) => ({ ...worked(s, (x, y, z) => amp * (vnoise(x * 0.8 + n, y * 0.6, z * 0.8, 64) - 0.5)), hard: true });

/** An eye, as she cuts it: how far a point is from its rim or from the middle of it. */
const eyeMark = (u, v, r) => min(abs(hypot(u * 0.72, v * 1.15) - r), max(0, hypot(u, v) - r * 0.3));

/* ------------------------------------------------------------ her body ------------------------------------------------------------ */

const BENT = loft('body', 'y', [
  [-2.8, 0, 0.2, 6, 4.8, 4.4], [0, 0, 0.3, 6.1, 5, 4.6], [3, 0, -0.1, 6.4, 4.9, 5.6], [6.2, 0, -0.8, 7.2, 4.9, 6.8], [8.8, 0, -1, 7.7, 4.8, 7.4], [10.8, 0, -0.6, 6.9, 4.6, 6.6], [12.4, 0, 0.8, 4.8, 4.2, 4.8], [13.4, 0, 2, 3.3, 3.2, 3.4],
]);
const BODY = [{ ...BENT, tag: 'skin' }, pair(ell('skin', [7.4, 10, 0], [3.2, 2.8, 3.4])), path('skin', [[0, 10.4, 1.4], [0, 12.2, 6]], 3.3, 2.7), pair(path('skin', [[1.6, 10.6, 4.6], [6.8, 11, 2.4]], 0.8, 0.9))];
const bodyD = (x, y, z) => min(...BODY.map((s) => s.d(x, y, z)));
const breastAt = (x, y) => { for (let z = 10; z > 0; z -= 0.1) if (bodyD(x, y, z) < 0) return z; return 0; };
/** Where the shawl lies: round her neck and over the hump of her back, crossed on her breast; below 0 where it is. */
const shawlIn = (x, y, z) => max(z > 0 ? y - 7.4 - abs(x) * 0.8 : -9, (z > 0 ? 2.6 + 0.62 * abs(x + 1.4) : 0.4 + 0.3 * abs(x)) - y);
const moss = (q, more = 0) => {
  const { x, y, z } = q;
  const knit = abs((((y + 0.5 * sin(around(q) * 24)) * 0.62 + 40) % 1) - 0.5);
  return vnoise(x * 0.9, y * 0.9, z * 0.9, 65) > 0.76 ? toneAt(CLAY, lit(q, -0.2)) : toneAt(MOSS, lit(q, more + 0.5 * (knit - 0.25) + (vnoise(x * 0.3, y * 0.3, z * 0.3, 66) - 0.5) * 0.4));
};
/** The stones that have come up through her: where the middle of each is, how big, and how it leans. */
const RING = [[0, 13, -8.6, 2.1, 6.8, 1.3, -0.56, 0], [5, 14, -6, 1.8, 7.2, 1.25, -0.34, -0.26], [-5, 13.4, -6.2, 1.7, 6.4, 1.2, -0.38, 0.3], [8, 11.8, -3, 1.3, 5, 1.1, -0.16, -0.5], [-7.8, 11.6, -3, 1.4, 4.6, 1.1, -0.16, 0.48], [2.8, 6, -8.6, 1.4, 2.8, 1.1, -0.95, -0.2], [-3, 6.6, -8.7, 1.2, 2.4, 1.1, -0.95, 0.25]];
/** The collar of knucklebones on her breast, and a tooth between each and the next. */
const COLLAR = [-3, -2, -1, 0, 1, 2, 3].map((i) => { const [x, y] = [i * 1.75, 6.5 + 0.34 * i * i]; return { x, y, z: breastAt(x, y) + 0.9, long: 1.5 - abs(i) * 0.16 }; });
const chest = () => ({
  K: 1.75, box: [-11.4, 11.4, -2.8, 22.4, -16, 9.4], blend: 1.3, core: HOAR[0], skin: 1.5,
  shapes: [
    ...BODY, { tag: 'robe', hard: true, d: (x, y, z) => max(BENT.d(x, y, z) - 0.5, y - 7.4) },
    { tag: 'shawl', hard: true, d: (x, y, z) => max(bodyD(x, y, z) - 1 - 0.3 * sin(atan2(x, z) * 9 + y * 0.5), shawlIn(x, y, z)) },
    ...RING.map(([x, y, z, a, b, c, tip, roll], i) => ({ ...rough(slab('stone', [x, y, z], [a, b, c], 0.55, { rot: [tip, 0, roll] }), 0.9, i * 5), i })),
    ...COLLAR.flatMap(({ x, y, z, long }) => [ell('bone', [x - 0.4, y, z], [0.7, 0.8, 0.7], { hard: true }), ell('bone', [x + 0.4, y - 0.1, z], [0.7, 0.8, 0.7], { hard: true }), path('tooth', [[x, y - 0.6, z + 0.1], [x, y - 0.8 - long, z + 0.6]], 0.55, 0.2, { hard: true })]),
  ],
  paint: on('chest', (q) => {
    const { x, y, z } = q;
    switch (q.tag) {
      case 'shawl': { const e = shawlIn(x, y, z); return e > -0.9 ? (floor(around(q) * 14 + 40) % 2 ? toneAt(CLAY, lit(q, -0.1)) : MOSS[1]) : moss(q); }
      case 'stone': return shawlIn(x, y, z) < 0 && bodyD(x, y, z) < 2.2 && vnoise(x, y, z, 69) > 0.4 ? toneAt(MOSS, lit(q, 0.06)) : rockC(q);
      case 'bone': return toneAt(BONE, lit(q, 0.04));
      case 'tooth': return toneAt(BONE, lit(q, 0.2));
      // Under it a shirt of undyed wool, laced across.
      case 'robe': return toneAt(WOOL, lit(q, 0.16 + 0.12 * sin(around(q) * 18) + ((y * 0.62 + 40) % 1 < 0.3 ? -0.2 : 0)));
      default: return skin(q, z > 0 && y > 7 && abs(x) < 4 ? -0.1 : 0);
    }
  }),
});
/** The shawl where it lies over her arms, with a fringe. */
const cap = (s) => () => {
  const shell = ell('shawl', [s * 0.2, -0.2, 0], [4.1, 4.4, 4.4]);
  const low = (x, z) => -3.2 + (x * s < 0 ? 1.6 : 0);
  return {
    K, box: [-5.8, 5.8, -5.4, 5.2, -6, 6], core: MOSS[0], shapes: [{ tag: 'shawl', hard: true, d: (x, y, z) => max(shell.d(x, y, z) - 0.25 * sin(atan2(x, z) * 9), -shell.d(x * 1.24, y * 1.24, z * 1.24) - 0.2, low(x, z) - (floor(atan2(x, z) * 5 + 40) % 2 ? 1.6 : 0) - y) }],
    paint: (q) => (q.d > 0 ? 0 : q.y < low(q.x, q.z) + 0.2 ? toneAt(CLAY, lit(q, -0.24)) : moss({ ...q, x: q.x + s * 9, y: q.y + 9 }, 0.02)),
  };
};

const hips = () => ({
  K: 1.75, box: [-8.6, 8.6, -6.4, 2.6, -7, 8], blend: 1, core: SOOT[0], skin: 1.4,
  shapes: [
    loft('robe', 'y', [[-5.4, 0, 0, 6.2, 4.9, 4.9], [-2.4, 0, 0.2, 6.8, 5.4, 5.3], [2.4, 0, 0.2, 6.2, 5.2, 4.9]]),
    ...[1.1, -0.5].map((y, i) => ({ tag: 'rope', hard: true, d: (x, yy, z) => hypot(BENT.d(x, 0, z) - 0.9 - i * 0.3, yy - y - 0.12 * x * (i ? 1 : -1)) - 0.85 })), ell('knot', [3.4, 0.1, 5.4], [1.5, 1.6, 1.2], { hard: true }),
    path('end', [[3.6, -0.8, 6], [4.2, -3.4, 6.8], [4, -5.8, 6.8]], 0.62, 0.5, { hard: true }), path('end', [[3, -0.8, 6.2], [2.6, -3, 7.2], [2.8, -4.8, 7.2]], 0.62, 0.5, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'robe') return toneAt(SOOT, lit(q, -0.12));
    const u = (around(q) * 11 + q.y * (q.tag === 'end' ? 1.4 : 0.8) + 40) % 1;
    return u < 0.24 ? HIDE[1] : toneAt(CLAY, lit(q, -0.3 + 0.2 * u));
  },
});

/** Her robe, black with soot, clay along the foot of it, and down the front of it what she has foreseen. */
const HEM = -14;
const skirts = () => {
  const bell = loft('robe', 'y', [[HEM - 1, 0, 0.4, 9.6, 8.8, 8.4], [-8, 0, 0.4, 8.6, 7.9, 7.4], [-2.6, 0, 0.3, 7.2, 6.1, 5.9], [1, 0, 0.3, 6.5, 5.7, 5.3]]);
  const fold = (x, z) => sin(atan2(x, z) * 13);
  const hem = (x, z) => HEM + 0.7 * fold(x, z) + 1.6 * vnoise(x * 0.8, 3, z * 0.8, 67);
  const flap = (x) => 3.2 - abs(x);
  return {
    K: 1.75, box: [-11.4, 11.4, HEM - 0.9, 1, -10.2, 11.2], blend: 0.2, core: SOOT[0],
    shapes: [
      { tag: 'robe', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.42 * fold(x, z) * min(1, -y / 6)) - 0.52, y - 0.4, hem(x, z) - y) },
      { tag: 'panel', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 1.2) - 0.52, y - 0.6, -flap(x) - 0.02 * y, HEM + 1.2 + 0.3 * abs(x) - y, 1 - z) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'panel') {
        if (flap(x) < 0.75 || y < HEM + 2.4) return toneAt(CLAY, lit(q, -0.16));
        // An eye that burns; under it a tally of the nights she has thrown for the King, and red under that.
        if (eyeMark(x, y + 4, 1.25) < 0.34) return FIRE[1];
        if (y < -6.8 && y > -10.8 && abs((((y + 0.16 * x) * 0.75 + 40) % 1) - 0.5) < 0.22 && abs(x) < 1.7 - 0.6 * (floor((y + 0.16 * x) * 0.75 + 40) % 2)) return toneAt(CLAY, lit(q, -0.2));
        return toneAt(y < -6 ? OCHRE : SOOT, lit(q, 0.04));
      }
      const up = y - hem(x, z);
      if (up < 0.7) return SOOT[1];
      if (up > 1.5 && up < 2.4) return toneAt(CLAY, lit(q, -0.24));
      // A row of points over the border, as the dens are painted.
      if (up > 2.4 && up < 2.4 + 2.2 * abs(((atan2(x, z) * 5.4 + 40) % 1) - 0.5) * 2) return toneAt(CLAY, lit(q, -0.34));
      return toneAt(SOOT, lit(q, 0.18 * fold(x, z) + (lichen(x, y, z, 0.74) ? 0.24 : 0)));
    },
  };
};
/** Bones on a cord at her hip: a jaw, a tally stick, and a hunter's finger-ring. */
const CHARMS_AT = [-6.6, -0.2, 3.6];
const charms = () => ({
  K: 2.2, box: [-3, 3, -9.4, 0.8, -2, 2.4], blend: 0.1, core: BONE[0],
  shapes: [
    path('cord', [[0, 0.4, 0], [-0.8, -3, 0.5]], 0.32, 0.32, { hard: true }), path('cord', [[0, 0.4, 0], [1, -2.4, 0.7]], 0.32, 0.32, { hard: true }), path('bone', [[-0.8, -2.8, 0.5], [-0.9, -7.6, 0.5]], 0.75, 0.6, { hard: true }), ...[-1.45, -0.35].map((x) => ell('bone', [x, -8.2, 0.5], [0.62, 0.85, 0.7], { hard: true })),
    ell('bead', [1, -2.8, 0.7], [0.85, 0.7, 0.85], { hard: true }), { tag: 'stone', hard: true, d: (x, y, z) => max(hypot(hypot(x - 1.2, y + 4.7) - 1.05, z - 0.7) - 0.55, -9) }, path('tooth', [[1.2, -5.8, 0.7], [1.5, -8.4, 1]], 0.62, 0.22, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cord') return HIDE[2];
    if (q.tag === 'stone') return toneAt(ROCK, lit(q, 0.2));
    if (q.tag === 'bead') return metal(COPPER, q, 0.1);
    return q.tag === 'bone' && q.y > -7.2 && q.y < -3.4 && abs(((q.y * 0.95 + 20) % 1) - 0.5) < 0.16 ? BONE[1] : toneAt(BONE, lit(q, 0.08));
  },
});

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

const strand = (q, u) => toneAt(GREY, lit(q, 0.04 + 0.26 * sin(u)));
/** The stones round her head, the tallest before. */
const CROWN = [-2, -1, 0, 1, 2].map((i) => ({ ...rough(slab('crown', [i * 2.75, 11.4 - abs(i) * 0.9, 0.6 - abs(i) * 1.5], [1.15, 3.7 - abs(i) * 0.75, 0.85], 0.4, { rot: [-0.12 + abs(i) * 0.02, 0, -i * 0.24] }), 0.5, i * 3), i }));
const head = () => ({
  K: 2.4, box: [-8.4, 8.4, -4.4, 16.6, -8.6, 8], blend: 0.9, core: HOAR[0], skin: 1.4,
  shapes: [
    ...skullOf({ nose: 1.22, brow: 0.86 }), ...CROWN,
    ell('hair', [0, 7.6, -2.2], [4.9, 3.6, 4.6], { hard: true }), pair(ell('hair', [4.4, 5.4, -1.8], [1.4, 3.4, 2.6], { hard: true })), path('tress', [[0, 7, -5.4], [0, 3.6, -7], [0, -0.6, -6.6], [0, -3.4, -5.4]], 2.8, 1.2, { flat: 1.4, hard: true }),
    { tag: 'band', hard: true, d: (x, y, z) => max(ell('', [0, 7.2, -1.2], [5, 4.6, 5.4]).d(x, y, z) - 0.55, abs(y - 8.5 - z * 0.22) - 0.85) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    switch (q.tag) {
      case 'crown': return q.shape.i === 0 && q.nz > 0.4 && eyeMark(x, y - 12.4, 0.95) < 0.3 ? FIRE[1] : rockC(q, 0.06);
      case 'hair': return z > 1.6 && abs(x) < 4.4 ? skinC(HOAR, q, -0.2) : strand(q, x * 3.4 + z * 0.6);
      case 'tress': return strand(q, x * 4.2 + 0.6 * sin(y));
      case 'band': return abs((((atan2(x, z) * 4.2) + 40) % 1) - 0.5) < 0.3 ? toneAt(BONE, lit(q, 0.06)) : HIDE[1];
      // Clay round the eye, and where it has run.
      default: return faceC(HOAR, q, {
        brows: GREY, mark: () => {
          const r = hypot(x, (y - EYE[1]) * 1.02);
          if (z > 1.4 && r > 3.5 && r < 4.7 && q.tag !== 'ear' && vnoise(x * 1.6, y * 1.6, 0, 68) > 0.2) return toneAt(CLAY, lit(q, 0.14));
          return z > 2 && y < 2.4 && y > -0.2 && q.tag !== 'nose' && q.tag !== 'lip' && min(abs(abs(x) - 3.2), abs(abs(x) - 1.9) + 0.1) < 0.36 ? CLAY[3] : 0;
        },
      });
    }
  },
});
/** The two long plaits before her shoulders, about the middle of her head. */
const BRAIDS_AT = [0, 3.4, -0.4];
const LONG = 15;
const PLAIT = [1, -1].map((s) => path('plait', [[s * 5, 0.6, 0], [s * 5.6, -4, 1.2], [s * 5, -9.6, 1.8], [s * 4.7, -LONG, 1.6]], 1.45, 0.85, { hard: true }));
const braids = () => ({
  K: 2, box: [-7.4, 7.4, -LONG - 3.6, 2.6, -2.2, 4], blend: 0.1, core: GREY[0],
  shapes: [...PLAIT.map((s, i) => ({ ...s, i: i ? -1 : 1 })), ...[-3.6, -9, -LONG + 0.6].flatMap((y, i) => [1, -1].map((s) => ell('band', [s * [5.55, 5.05, 4.7][i], y, [1.1, 1.8, 1.6][i]], [1.4 - i * 0.12, 0.6, 1.4 - i * 0.12], { hard: true }))), ...[1, -1].map((s) => path('tooth', [[s * 4.7, -LONG - 0.4, 1.6], [s * 4.6, -LONG - 3, 1.8]], 0.7, 0.3, { hard: true }))],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'band') return metal(COPPER, q, 0.08);
    if (q.tag === 'tooth') return toneAt(BONE, lit(q, 0.1));
    const u = abs(q.x) - 5.1;
    const w = (q.y * 0.56 + (u > 0 ? 0.5 : 0) + abs(u) * 0.5 + 40) % 1;
    return w < 0.2 ? GREY[1] : toneAt(GREY, lit(q, 0.32 - 0.4 * w));
  },
});

/* ------------------------------------------------------------ her limbs ------------------------------------------------------------ */

const THIN = 0.8;
const arm = (s) => () => ({
  K, box: [-4.6, 4.6, -11, 4, -4.4, 4.4], blend: 1.1, core: HOAR[0], skin: 1.4, shapes: armOf('skin', s, THIN),
  paint: on('arm', (q) => (abs(q.y + 7) < 0.55 || abs(q.y + 8.6) < 0.55 ? toneAt(CLAY, lit(q, -0.06)) : skin(q))),
});
const fore = (s) => () => {
  const bones = foreOf('skin', THIN);
  return {
    K, box: [-4.2, 4.2, -10.8, 2.4, -4.2, 4.2], blend: 1, core: HOAR[0], skin: 1.4, shapes: [...bones, woundOn('wrap', bones[0], s > 0 ? -9 : -7.6, -2.6, 0.75, 1.7)],
    paint: on('fore', (q) => {
      if (q.tag === 'wrap') { const t = turns(q, 1.7); return t < 0.2 ? SOOT[0] : toneAt(SOOT, lit(q, 0.16 + 0.2 * t)); }
      return s < 0 && abs(q.y + 8.8) < 0.55 ? toneAt(CLAY, lit(q, -0.06)) : skin(q);
    }),
  };
};
const leg = (s) => () => ({ K: 1.7, box: [-4.6, 4.6, -10, 3.2, -4.8, 4.8], blend: 1.2, core: HOAR[0], skin: 1.4, shapes: thighOf('skin', s, 0.8), paint: on('thigh', skin) });
const shin = () => () => {
  const bones = shinOf('skin', 0.8);
  return { K: 1.7, box: [-4, 4, -8.6, 2.6, -4.2, 4.2], blend: 1.1, core: HOAR[0], skin: 1.4, shapes: [...bones, woundOn('wrap', bones[0], -7.6, -0.6, 0.8, 1.8)], paint: on('shin', (q) => { if (q.tag !== 'wrap') return skin(q); const t = turns(q, 1.8); return t < 0.2 ? SOOT[0] : toneAt(SOOT, lit(q, 0.1 + 0.2 * t)); }) };
};
const foot = (s) => () => ({ K, box: [-4.4, 4.4, -3.2, 2.8, -4.4, 7.2], blend: 0.8, core: HOAR[0], skin: 1.4, shapes: footOf(s), paint: footC(HOAR) });
/** The hand under the stone: open, the fingers long and the nails longer. */
const handL = () => ({
  K: FINE, box: [-3.4, 3.8, -6.8, 2.8, -3, 3.8], blend: 0.5, core: HOAR[0], shapes: palm(-1, 1.36),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' && q.shape.along(q.x, q.y, q.z) > 0.86 ? BONE[2] : skinC(HOAR, q, q.tag === 'finger' ? 0.1 : 0)),
});

/* ------------------------------------------------------------ her staff, and the stone ------------------------------------------------------------ */

/** From her fist: how far down the foot of the staff is, and where the stone in its head begins and ends. */
export const BUTT = 16;
const TOP = [16.6, 29];
const SHAFT = path('ash', [[0.2, -BUTT + 1, 0], [-0.2, -8, 0.2], [0.1, 0, 0], [0.4, 7, -0.3], [-0.1, 13, 0.1], [0, 16, 0]], 1, 1.35, { hard: true });
const ROOTS = [0.4, 1.7, 2.9, 4.1, 5.4].map((a, i) => { const [u, v] = [sin(a), cos(a)]; return path('ash', [[u * 0.7, 13.4, v * 0.6], [u * 2.5, 16.6, v * 1.9], [u * (2.7 - (i % 2) * 0.3), 19.4 + (i % 3), v * 2], [u * 1.5, 21.6 + (i % 3) * 1.3, v * 1.6]], 0.95, 0.42, { hard: true }); });
const staff = () => ({
  K: 1.9, box: [-4.2, 4.2, -BUTT - 1.4, 30.4, -3.4, 3.6], blend: 0.4, core: ASH[0], skin: 1.4,
  shapes: [
    SHAFT, ...ROOTS, rough(loft('stone', 'y', [[TOP[0] - 1, 0, 0, 1.6, 1.1, 1.1], [19, 0, 0, 2.7, 1.6, 1.6], [24, 0.2, 0, 2.9, 1.6, 1.6], [27.4, 0.4, 0, 2.2, 1.3, 1.3], [TOP[1], 0.8, 0, 1, 0.8, 0.8]]), 0.6, 9),
    path('ash', [[0, -BUTT + 2.4, 0], [0.4, -BUTT, 0.2]], 1.2, 0.6, { hard: true }), ell('knob', [0.7, 6.4, 0.4], [1.2, 1.3, 1.1], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'stone') return abs(q.nz) > 0.3 && eyeMark(x - 0.2, y - 24, 1.35) < 0.36 ? FIRE[abs(y - 24) < 0.6 && abs(x - 0.2) < 0.6 ? 2 : 1] : rockC(q, 0.04);
    if (q.tag === 'knob') return ASH[1];
    if (y > -4.6 && y < 4.4) { const t = y / 1.4 + atan2(x, z) / (2 * PI); return t - floor(t) < 0.22 ? HIDE[0] : toneAt(CLAY, lit(q, -0.3)); }
    return y > 11 && q.ny > 0.2 && lichen(x, y, z, 0.5) ? toneAt(MOSS, lit(q, 0.16)) : toneAt(ASH, lit(q, 0.02 + 0.26 * sin(atan2(x, z) * 4 + sin(y * 0.5) * 2)));
  },
});
/** What hangs from the head of it: feathers of slate and a knucklebone. */
const TASSEL_AT = [2.2, 15.4, 0.6];
const tassel = () => ({
  K: 2.2, box: [-2.4, 2.4, -7.6, 0.8, -1.6, 1.6], blend: 0.1, core: BONE[0],
  shapes: [
    path('cord', [[0, 0.4, 0], [0.5, -3, 0.2]], 0.32, 0.32, { hard: true }), path('cord', [[0, 0.4, 0], [-0.8, -1.8, 0]], 0.32, 0.32, { hard: true }), ell('bone', [0.2, -3.4, 0.2], [0.75, 0.8, 0.8], { hard: true }), ell('bone', [1, -3.6, 0.2], [0.75, 0.8, 0.8], { hard: true }),
    slab('slate', [0.7, -5.8, 0.2], [0.75, 1.6, 0.4], 0.3), slab('slate', [-0.9, -3.4, 0], [0.7, 1.6, 0.4], 0.3),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cord' ? HIDE[2] : q.tag === 'slate' ? toneAt(ROCK, lit(q, 0.12)) : toneAt(BONE, lit(q, 0.1))),
});

/** The seeing-stone about its own middle, looking out along +z: an eye cut in it, and in that what burns (`sight`, a piece of its own that opens and shuts). */
export const STONE_R = 4;
export const SIGHT_AT = [0, 0.1, 3.1];
const almond = (x, y) => abs(y) / 1.7 + (x / 3) ** 2 - 1;
const stone = () => ({
  K: 2, box: [-5, 5, -4.8, 4.8, -5, 5], core: ROCK[0],
  shapes: [less(rough(ell('stone', [0, 0, 0], [STONE_R, STONE_R * 0.93, STONE_R * 0.95], { rot: [0.3, 0.4, 0] }), 1.5, 3), { d: (x, y, z) => max(almond(x, y) * 1.5, 2.8 - z) })],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = almond(x, y);
    if (z > 1.6 && a < 0.05) return 0x120a06;
    if (z > 1 && a < 0.55) return toneAt(CLAY, lit(q, 0));
    // Lines cut round it, that the fire has got into.
    if (z < 2.4 && abs(y + 0.9 * sin(atan2(x, z) * 2)) < 0.3) return FIRE[0];
    return rockC(q, 0.06);
  },
});
const sight = () => ({
  K: 2.6, box: [-2.2, 2.2, -2.2, 2.2, -0.9, 1.1], core: 0x120a06, shapes: [ell('sight', [0, 0, 0], [1.7, 1.6, 0.8], { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.z < -0.2 ? 0x120a06 : hypot(q.x * 1.9, q.y * 0.7) < 0.72 ? 0x140804 : FIRE[hypot(q.x, q.y) < 1.05 ? 3 : hypot(q.x, q.y) < 1.4 ? 2 : 1]),
});
/** A knucklebone, about its own middle. */
const knuckle = () => ({
  K: 2.2, box: [-2, 2, -1.4, 1.4, -1.5, 1.5], blend: 0.4, core: BONE[1], shapes: [path('bone', [[-0.7, 0, 0], [0.7, 0, 0]], 0.7, 0.7), ...[1, -1].flatMap((a) => [1, -1].map((b) => ell('bone', [a * 1, 0.1 * b, b * 0.55], [0.7, 0.8, 0.72])))],
  paint: (q) => (q.d > 0 ? 0 : toneAt(BONE, lit(q, 0.12))),
});

/** Where the pieces that are her own hang; `staff`: from where to where along it the head of it is. */
export const SEER_AT = { jaw: JAW, eye: EYE, braids: BRAIDS_AT, charms: CHARMS_AT, tassel: TASSEL_AT, sight: SIGHT_AT, staff: TOP };
export const SEER_BONES = { neck: [0, 11.4, 6], shoulder: [8, 10, 0], leg: [3.9, 0.5, 0] };
const PIECES = {
  chest, hips, skirts, charms, head, braids, jaw: jawOf(HOAR, { tusk: 1.6 }), eye: eyeball({ iris: MILK }), lid: lidOf(HOAR), staff, tassel, stone, sight, knuckle, arm, fore, thigh: leg, shin, foot, handR: handOf(HOAR, 1.3)(1), handL,
};

let form = null;
export function stoneSeerForm() {
  if (form) return form;
  form = joinCyclops({ ...PIECES, capR: cap(1), capL: cap(-1) }, ['chest', 'hips', 'skirts', 'charms', 'head', 'braids', 'jaw', 'eye', 'lid', 'staff', 'tassel', 'stone', 'sight', 'knuckle', 'capR', 'capL']);
  // What is in her fist is the staff, wherever along it she has hold of it.
  form.geos.haft = {};
  return form;
}
