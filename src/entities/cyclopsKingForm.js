import {
  AMBER, BONE, CYC_BONES, EYE, HIDE, JAW, armOf, belt, eyeball, faceC, footC, footOf, foreOf, furC, handOf, jawOf, joinCyclops, lidOf, on, shaggy, shinOf, skinOf, skullOf, thighOf, turns, way, woundOn,
} from './cyclopsForm.js';
import { ell, horn, hoop, less, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { cut, hide, lit, metal, skinC } from './manForm.js';
import { crackAt, solid, steel } from './plateForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Urgoth, the Cyclops King, carved in pieces over the cyclops of src/entities/cyclopsForm.js, and broader than any of them: a gut
 * like a hill, with an eye painted round the navel so that he is always looking; tusks bound in copper and a grizzled beard
 * between them; a crown of beaten shields, each off somebody who came for it; for a shoulder piece the skull of a wild ox, and on
 * the other a saddle (he ate the horse); a knight's breastplate bent round one arm; arrows in his back that he has not noticed;
 * a haunch at his belt; and for a club an oak pulled up whole, the boulder it grew round still in its roots.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, sqrt, PI } = Math;

/** Wider at the shoulder and the hip than his kin; the rest of the joints are theirs. */
export const KING_BONES = { ...CYC_BONES, shoulder: [11.8, 12.2, 0], leg: [5.6, 0.5, 0] };

const CLAY = [0x26110a, 0x482414, 0x69391f, 0x89522e, 0xa66d42, 0xc28f62];
const OX = [0x0e0705, 0x1e100a, 0x331c10, 0x4a2c19, 0x634025, 0x805837];
const GRIZZLE = [0x18110d, 0x32261d, 0x524234, 0x776452, 0x9f8c77, 0xc9b8a2];
const COPPER = [0x33150a, 0x632b13, 0x944a20, 0xbf6d33, 0xdd9556, 0xf6c78e];
const IRON = [0x140f0b, 0x271e17, 0x3e3126, 0x5a493a, 0x7e6a55, 0xad967a];
const ASH = [0x8d8069, 0xb0a287, 0xcfc2a5, 0xe6dcc3];
const MADDER = [0x240705, 0x420d08, 0x60160d, 0x7d2415, 0x994028];
const WOAD = [0x0d131c, 0x151f2c, 0x20303f, 0x304656, 0x486071];
const OCHRE = [0x3a2206, 0x5f3b0b, 0x865814, 0xa97826, 0xc69a4c];
const OAK = [0x17100b, 0x291c13, 0x40301f, 0x5a4530, 0x776045, 0x977f61];
const HEART = [0x4a3118, 0x6f4d27, 0x966e39, 0xb58c4e, 0xcfaa6c];
const STONE = [0x251d16, 0x382d23, 0x4f4031, 0x695743, 0x867158, 0xa58e72];
const MOSS = [0x26300f, 0x3a4a17, 0x546722, 0x738532];
const MEAT = [0x1c0a05, 0x351509, 0x52240f, 0x71371a, 0x934f2a, 0xb77444];

const skin = skinOf(CLAY, { furry: 0.7, hair: GRIZZLE.slice(0, 5), scars: [
  { pts: [[-7.6, 13], [-5, 10.4], [-2.8, 9.4]], w0: 0.44, w1: 0.2 }, { pts: [[2.2, 12.8], [4.6, 10.6], [7.8, 9.8]], w0: 0.4, w1: 0.18 },
] });
const copper = (q, more = 0) => metal(COPPER, q, more);
const iron = (q, more = 0) => steel(IRON, q, more + (vnoise(q.x * 1.1, q.y * 1.1, q.z * 1.1, 61) > 0.7 ? -0.16 : 0));

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const TRUNK = loft('body', 'y', [
  [-2.8, 0, 0.2, 9, 7, 6], [0, 0, 0.4, 10.2, 8, 6.6], [3, 0, 0.4, 10.8, 8.4, 7], [6.4, 0, 0, 11, 7.8, 7.8], [9.4, 0, -0.4, 11.4, 6.8, 8.6], [11.8, 0, -0.8, 10.8, 5.8, 8.8], [13.8, 0, -0.8, 8.4, 5.2, 7.6], [15.8, 0, 0, 5, 4.4, 5.4],
]);
const BULK = [
  { ...TRUNK, tag: 'skin' }, pair(ell('skin', [5, 9.6, 4.6], [5.4, 3.6, 3.4])), pair(ell('skin', [9.8, 12.4, -0.4], [4.8, 3.6, 4.8])), pair(ell('skin', [5.2, 10.2, -6.2], [4.2, 4.9, 3])),
  pair(ell('skin', [8.8, 1, 0.4], [3, 2.4, 5.4])), pair(path('skin', [[9.4, 13.8, -1.4], [4, 16.2, 0]], 2.3, 2.6)), path('skin', [[0, 13, 0.2], [0, 15.6, 4.4]], 5.2, 4.3),
];
const BODY = (x, y, z) => { let d = 99; for (const s of BULK) d = min(d, s.d(x, y, z)); return d; };
/** What came at him from behind, and is still there. */
const ARROWS = [[[-3.4, 9.4, -9], [-0.25, 0.42, -0.88], 12.4, 0], [[-5.4, 6.6, -8.4], [-0.42, 0.2, -0.88], 11, 1], [[4.4, 11.6, -8.8], [0.3, 0.5, -0.82], 11.4, 1], [[1.2, 4, -8.4], [0.1, 0.24, -0.96], 10, 2]];
const FLETCH = [MADDER, GRIZZLE, OCHRE];
/** The hoop of a chain he wears for a baldric: `u` along it. */
const chainAt = (x, y) => [(y - 7.4 - 0.72 * x) * 0.81, (x * 0.81 + y * 0.58)];
const chest = () => ({
  K: 2, box: [-15.4, 15.4, -2.8, 20, -11, 11], blend: 1.6, core: CLAY[0], skin: 1.5,
  shapes: [
    ...BULK,
    { tag: 'chain', hard: true, d: (x, y, z) => { const [a, u] = chainAt(x, y); const k = abs(((u / 2.3 + 40) % 1) - 0.5); return max(BODY(x, y, z) - (0.95 + 0.35 * (k < 0.25 ? 1 : 0)), abs(a) - (k < 0.27 ? 0.95 : 0.6), -1 - y); } },
  ],
  paint: on('chest', (q) => {
    const { x, y, z } = q;
    if (q.tag === 'chain') { const [a, u] = chainAt(x, y); const k = abs(((u / 2.3 + 40) % 1) - 0.5); return k < 0.25 && abs(a) < 0.34 ? IRON[0] : iron(q, 0.08); }
    // Dried blood where they went in.
    if (z < -5) for (const [[ax, ay]] of ARROWS) if (hypot(x - ax, y - ay + 0.6) < 1.3 && y < ay + 0.5) return MADDER[0];
    return skin(q);
  }),
});

/** What he ate: it hangs over his belt, and shakes a moment after the rest of him. About the middle of it, before his ribs. */
const GUT_AT = [0, 2.4, 1];
const GUT = [ell('skin', [0, 0.4, 2.8], [10.2, 7, 8.6]), ell('skin', [0, -2.8, 4], [9.2, 5, 7.8])];
const NAVEL = -1.4;
/** How far a point of his chest is outside him, the gut and all. */
export const girth = (x, y, z) => min(BODY(x, y, z), GUT[0].d(x, y - GUT_AT[1], z - GUT_AT[2]), GUT[1].d(x, y - GUT_AT[1], z - GUT_AT[2]));
/** The painted eye, laid over the gut as over a ball: across it, up it from the navel, and how far a point is outside its lids. */
const drawn = (x, y, z) => { const u = atan2(x, z - 2) * 9.4; const v = (atan2(y - NAVEL, hypot(x, z - 2)) - 0.02) * 9.4; return [u, v, abs(v) - 3.9 * max(0, 1 - (u / 7.8) ** 2) ** 0.8]; };
const STRETCH = [-1, 1].flatMap((s) => [{ pts: [[s * 8.6, 4], [s * 9, 1], [s * 8.4, -3]], w0: 0.3, w1: 0.2 }]);
const gut = () => ({
  K: 2, box: [-11, 11, -8.6, 8.2, -7, 12.6], blend: 2.4, core: CLAY[0], skin: 1.5,
  shapes: [less({ ...GUT[0] }, ell('', [0, NAVEL, 12.2], [0.9, 1.1, 1.6])), less({ ...GUT[1] }, ell('', [0, NAVEL, 12.2], [0.9, 1.1, 1.6]))],
  paint: on('gut', (q) => {
    const { x, y, z } = q;
    if (z > 1) {
      if (hypot(x, y - NAVEL) < 1.1 && z > 9) return CLAY[0];
      const [u, v, l] = drawn(x, y, z);
      const r = hypot(u, v);
      if (vnoise(x * 1.1, y * 1.1, z * 1.1, 62) > 0.26) {
        if (r > 2 && r < 2.9) return toneAt(ASH, lit(q, -0.06));
        if (r < 2 && r > 1.4) return OX[1];
        if (abs(l) < 0.46 && abs(u) < 8.4) return toneAt(ASH, lit(q, 0.12));
        // Lashes, all the way round it.
        const k = abs((((atan2(u, v * 1.5) / (2 * PI)) * 12 + 40.5) % 1) - 0.5);
        if (l > 1 && l < 2.8 && k < 0.42 / r && abs(u) < 9) return toneAt(ASH, lit(q, 0.02));
      }
      const c = crackAt(STRETCH, x, y);
      if (c < 1) return CLAY[4];
    }
    // A line of hair from the navel down.
    if (z > 4 && y < NAVEL - 1 && abs(x) < 0.8 && vnoise(x * 2, y * 1.4, 0, 63) < 0.5) return GRIZZLE[2];
    return skinC(CLAY, q, (vnoise(x * 0.5, y * 0.5, z * 0.5, 41) - 0.5) * 0.2 + (y < -4 ? -0.1 : 0.03));
  }),
});

/* ------------------------------------------------------------ what he took ------------------------------------------------------------ */

/** Shapes of shields, `u` across and `v` up from the middle: how far outside, for one `r` big. */
const ROUND = (u, v, r) => hypot(u, v) - r;
const HEATER = (u, v, r) => max(v - r * 0.95, abs(u) - r * 0.86 * sqrt(max(0, min(1, (v + r * 1.25) / (r * 1.3)))));
const KITE = (u, v, r) => (v > r * 0.3 ? hypot(u, v - r * 0.3) - r * 0.75 : abs(u) * 0.95 - r * 0.72 * max(0, (v + r * 1.35) / (r * 1.65)));
/** Whose they were: outline, field, charge and what is drawn on it. */
const ARMS = [
  { out: HEATER, field: MADDER, on: ASH, sign: (u, v) => max(min(abs(u), abs(v - 0.1)) - 0.2, abs(u) - 2, abs(v) - 2) },
  { out: ROUND, field: WOAD, on: OCHRE, sign: (u, v) => min(hypot(u, v) - 0.34, max(abs(hypot(u, v) - 0.62) - 0.1, abs(((atan2(u, v) / PI) * 4 + 8) % 1 - 0.5) - 0.3)) },
  { out: KITE, field: OCHRE, on: OX, sign: (u, v) => max(abs(v + 0.1 + abs(u) * 0.9) - 0.17, abs(u) - 2) },
  { out: ROUND, field: IRON, on: COPPER, sign: (u, v) => hypot(u, v) - 0.36 },
  { out: HEATER, field: WOAD, on: ASH, sign: (u, v) => max(abs(u + v * 0.7) - 0.24, abs(v) - 2) },
  { out: KITE, field: MADDER, on: OCHRE, sign: (u, v) => (u > 0) === (v > 0.1) ? 0.4 : -0.1 },
];
/** The paint on one: its rim is what it was made of, and what hit it shows. */
const armsC = (q, S, u, v, r) => {
  const e = -S.out(u, v, r);
  if (e < 0.62) return S.on === COPPER ? copper(q, 0.06) : iron(q, 0.14);
  const hurt = vnoise(u * 1.4 + r * 7, v * 1.4, r, 64);
  if (hurt > 0.8) return iron(q, 0.02);
  if (e < 1.1) return toneAt(S.field, lit(q, -0.24));
  return toneAt(S.sign(u / r, v / r) < 0 ? S.on : S.field, lit(q, hurt < 0.24 ? -0.2 : 0.1));
};

const BELT_Y = -0.4;
const hips = () => ({
  K: 2, box: [-13, 13, -7.4, 3, -9.4, 12], blend: 1.1, core: HIDE[0], skin: 1.4,
  shapes: [loft('cloth', 'y', [[-6, 0, 0, 7.8, 5.8, 6], [-2.6, 0, 0.2, 9.4, 7.4, 6.6], [2.4, 0, 0.3, 10, 8, 6.6]]), belt(BELT_Y, 1.9, 1, TRUNK), hoop('ring', [-10.8, -1.6, 4.4], 1.5, 0.5, 'x')],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'ring') return iron(q, 0.1);
    if (q.tag !== 'belt') return hide(HIDE, q, -0.24);
    const u = ((way(q) / 3.2 + 40) % 1) - 0.5;
    return abs(q.y - BELT_Y) > 1.35 ? HIDE[1] : hypot(u * 3.2, q.y - BELT_Y) < 0.75 ? copper(q, 0.16) : hide(HIDE, q, 0.04);
  },
});

/** The kilt: strips of ox hide, hair outward, and over them five more of the shields; the biggest hangs under the gut. */
const HEM = -11.4;
const HUNG = [[0, -6.4, 4.7, 1], [1.02, -5.6, 3.7, 2], [-1.02, -5.6, 3.7, 0], [2.15, -5.4, 3.5, 5], [-2.15, -5.4, 3.5, 4]];
const skirts = () => {
  const bell = loft('kilt', 'y', [[HEM - 1, 0, 0.2, 13, 11.6, 9.8], [-6, 0, 0.3, 12.2, 11, 9.4], [-2.6, 0, 0.4, 11, 10, 8.2], [1, 0, 0.5, 10.3, 9.6, 7]]);
  const PARTS = 15;
  const nth = (x, z) => (atan2(x, z) / (2 * PI) + 0.5) * PARTS;
  const off = (x, z) => abs(nth(x, z) - floor(nth(x, z)) - 0.5);
  const low = (x, z) => HEM + ((floor(nth(x, z)) * 5) % 4) * 0.7 + 2.4 * off(x, z) ** 2 + 1.1 * vnoise(x * 1.1, 0, z * 1.1, 6);
  /** Where a point is on the shield hung at `a` round him. */
  const local = (x, y, z, [a, v0]) => { let d = atan2(x, z) - a; d -= 2 * PI * Math.round(d / (2 * PI)); return [d * 11, y - v0]; };
  return {
    K: 2, box: [-14.4, 14.4, HEM - 0.8, 1.2, -12.4, 14], blend: 0.2, core: HIDE[0],
    shapes: [
      { tag: 'kilt', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - (floor(nth(x, z)) % 2) * 0.5) - 0.55 - 0.3 * vnoise(x * 1.3, y * 0.4, z * 1.3, 8), y - 0.6, low(x, z) - y) },
      ...HUNG.map((h, i) => ({ tag: 'shield', hard: true, i, d: (x, y, z) => { const [u, v] = local(x, y, z, h); return abs(u) > 7 ? 9 : max(abs(bell.d(x, y, z) - 1.75 - 0.5 * max(0, 1 - hypot(u, v) / h[2])) - 0.55, ARMS[h[3]].out(u, v, h[2])); } })),
      ...HUNG.map((h) => ({ tag: 'strap', hard: true, d: (x, y, z) => { const [u, v] = local(x, y, z, h); return max(abs(bell.d(x, y, z) - 1.3) - 0.45, abs(abs(u) - 1.5) - 0.45, y - 0.7, h[2] * 0.6 - v); } })),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'strap') return hide(HIDE, q, 0.2);
      if (q.tag === 'shield') { const h = HUNG[q.shape.i]; const [u, v] = local(x, y, z, h); return bell.d(x, y, z) < 1.4 ? OAK[1] : armsC(q, ARMS[h[3]], u, v, h[2]); }
      if (off(x, z) > 0.45) return OX[0];
      return furC(floor(nth(x, z)) % 3 === 1 ? HIDE : OX, q, y - low(x, z) < 1 ? 0.24 : 0.06);
    },
  };
};

/** The hide of the ox down his back, the mane of it along his spine and round his neck; torn, and heavy. */
const CAPE_AT = [0, 14.4, -6.6];
const LOW = -24;
const cape = () => {
  const half = (y) => 9.6 + 3 * min(1, -y / 14) - 5.6 * max(0, (-y - 15) / 9) ** 1.6;
  const mid = (x, y) => -1.6 - 3 * min(1, max(0, -y) / 9) + 1.2 * max(0, (-y - 9) / 15) + max(0, abs(x) - 5) ** 2 * 0.085 + 0.5 * cos(x * 0.7 + 0.6 * sin(y * 0.2)) * min(1, max(0, -y) / 10);
  const hem = (x) => LOW + 2.6 * vnoise(x * 0.8, 0, 0, 8) + abs(x) * 0.2;
  const mane = path('mane', [[0, 1, -1.4], [0, -5, -5.4], [0, -12, -5.4], [0, -18, -4.6]], 2.5, 1.1);
  return {
    K: 2, box: [-13.8, 13.8, LOW - 0.4, 3.8, -9.8, 7.4], blend: 0.3, core: OX[0],
    shapes: [
      { tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - mid(x, y)) - 0.6 - 0.75 * vnoise(x * 1.1, y * 0.4, z * 0.5, 9), (abs(x) - half(y) + 1.6 * vnoise(y * 0.7, x > 0 ? 3 : 7, 0, 10)) * 0.8, y - 1.6, hem(x) - y) },
      shaggy(mane, 1.6, 11), shaggy(path('mane', [[-10, -1.6, 6], [-8.4, 0.6, 1.4], [0, 1.2, -1.2], [8.4, 0.6, 1.4], [10, -1.6, 6]], 1.9, 1.9), 1.5, 12),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'mane') return furC(GRIZZLE, q, -0.24 + 0.1 * sin(x * 3));
      if (z > mid(x, y) + 0.3) return hide(HIDE, q, 0.02);
      return furC(OX, q, y - hem(x) < 1.4 ? 0.3 : 0.1);
    },
  };
};

/** The skull of the ox it was, on his left shoulder, its horns out and up; one of them broke, and he had it mended in copper. */
const SKULL_AT = [-10.4, 14.4, 0.2];
const skullPad = () => {
  const face = loft('bone', 'z', [[-4.6, 0, 0, 2.9, 1.7, 2], [-1.6, 0, 0.2, 3.7, 2.2, 2.4], [2, 0, 0, 3, 2.1, 1.9], [5.6, 0, -0.6, 2, 1.5, 1.3], [8.4, 0, -1, 1.8, 1.1, 1]]);
  const HR = [[2.6, 1.2, -2.6], [6, 2.2, -3.4], [9.2, 5, -2.4], [9.8, 9, 0.2]];
  const holes = [-1, 1].map((s) => ell('', [s * 3.1, 0.7, 0.6], [1.3, 1.25, 1.7]));
  return {
    K: 2.1, box: [-13.4, 12.6, -6.4, 11, -7, 10.2], blend: 0.9, core: BONE[0], skin: 1.4, pivot: [0, 0, 0],
    shapes: [
      less(face, ...holes, ell('', [0, -0.4, 9], [0.95, 0.9, 1.5])), pair(ell('bone', [3.1, 1.7, -0.3], [1.3, 0.9, 1.7])),
      { ...path('horn', HR.map(([x, y, z]) => [-x, y, z]), 1.95, 0.4), side: -1 }, { ...path('horn', [[2.6, 1.2, -2.6], [4.6, 1.8, -3.2]], 1.95, 1.7), side: 1 },
      // It sits in a cap of its own hair, over his arm.
      { ...shaggy(ell('fur', [0, -2, -0.4], [6, 3, 5.4]), 1.5, 13), hard: true }, ...[-1.4, 0.6, 2.6].map((x) => slab('tooth', [x * 0.8 - 0.4, -2.2, 6.4], [0.5, 0.7, 1.2], 0.2)),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'fur') return furC(OX, q, 0.12);
      if (q.tag === 'horn') { const t = q.shape.along(x, y, z); if (q.shape.side < 0 && t > 0.62) return t < 0.7 ? copper(q, -0.1) : copper(q, 0.12); if (q.shape.side > 0) return x > 5.6 ? BONE[1] : toneAt(BONE, lit(q, 0)); return toneAt(t > 0.84 ? OX : BONE, lit(q, t > 0.84 ? 0.1 : 0.12 - 0.4 * t + (floor(t * 22) % 2 ? -0.08 : 0))); }
      if (min(hypot(x - 3.1, y - 0.7, (z - 0.6) * 0.8), hypot(x + 3.1, y - 0.7, (z - 0.6) * 0.8)) < 1.5) return 0x140d09;
      if (z > 7.4 && hypot(x, y + 0.4) < 1.1) return 0x1c130d;
      // A red ring and a line down it: his mark.
      if (y > 0.4 && (abs(hypot(x, z - 0.4) - 1.7) < 0.36 || (abs(x) < 0.36 && z > 2.6 && z < 6))) return toneAt(MADDER, lit(q, 0.14));
      return toneAt(BONE, lit(q, 0.1 + (vnoise(x, y, z, 14) - 0.5) * 0.24));
    },
  };
};

/** And a saddle on his right, for the oak to lie on. Its stirrup still swings. */
const SADDLE_AT = [10.8, 13.6, -0.2];
const saddle = () => {
  const over = loft('seat', 'z', [[-6.4, 0.6, -1, 4.8, 3.6, 5], [-3, 0.6, -0.6, 5.6, 3, 5], [0.6, 0.6, -0.6, 5.8, 2.8, 5], [4.4, 0.6, -0.4, 5, 3.6, 5]]);
  return {
    K: 2.1, box: [-6.4, 7.8, -8.6, 5.6, -8, 6.8], blend: 0.7, core: HIDE[0], skin: 1.4,
    shapes: [
      { tag: 'cloth', hard: true, d: (x, y, z) => max(abs(over.d(x, y, z) - 0.25) - 0.5, -6.4 - y + 0.12 * abs(z) - (x < 0 ? 3.4 : 0), abs(z + 0.8) - 6.2) },
      { tag: 'seat', hard: true, d: (x, y, z) => max(abs(over.d(x, y, z) - 1.1) - 0.6, -3.4 - y + 0.3 * abs(z + 0.4) - (x < 0 ? 2 : 0), abs(z + 0.8) - 4.8) },
      // The bow of it before, the higher board behind.
      path('bow', [[-2.8, 2.4, 4.4], [0.6, 4, 4.9], [4, 2.4, 4.4]], 1.05, 1.05), path('bow', [[-3.4, 2.2, -5.8], [0.6, 4.3, -6.4], [4.6, 2.2, -5.8]], 1.15, 1.15), ell('knob', [0.6, 4.7, 5.1], [0.95, 0.95, 0.95], { hard: true }),
      slab('girth', [6.2, -4.4, 0.8], [0.6, 3.6, 0.75], 0.2, { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      switch (q.tag) {
        case 'cloth': { const e = 6.2 - abs(z + 0.8); return e < 0.8 || y < -5.6 ? toneAt(OCHRE, lit(q, 0.02)) : toneAt(MADDER, lit(q, floor(z * 0.8 + 40) % 3 ? 0.04 : -0.16)); }
        case 'bow': return hide(HIDE, q, 0.16);
        case 'knob': return copper(q, 0.1);
        case 'girth': return HIDE[floor(y * 1.3 + 40) % 2 ? 2 : 3];
        default: return abs(((z + 0.8) * 0.5 + 40) % 1 - 0.5) < 0.08 || abs(x - 0.6) < 0.28 ? HIDE[1] : hide(HIDE, q, 0.12);
      }
    },
  };
};
const STIRRUP_AT = [7, -7.6, 0.8];
const stirrup = () => ({
  K: 2, box: [-1.6, 1.6, -6.4, 0.8, -2.6, 2.6], blend: 0.3, core: IRON[0],
  shapes: [slab('strap', [0, -0.8, 0], [0.5, 1.5, 0.7], 0.2, { hard: true }), path('iron', [[0, -2, 0], [0, -3, 1.4], [0, -5, 1.8], [0, -5.6, 0], [0, -5, -1.8], [0, -3, -1.4], [0, -2, 0]], 0.5, 0.5, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'strap' ? hide(HIDE, q, 0.1) : iron(q, 0.16)),
});

/** A haunch he has not finished, by the bone of it, from the ring at his belt. The bone is up, his teeth have been at the low side. */
const MEAT_AT = [-11.6, -2.4, 4.4];
const BITES = [[1.6, -7.4, 2.4, 1.7], [-1, -8.6, 2.9, 1.5]];
const haunch = () => ({
  K: 2, box: [-4.6, 4.6, -11.6, 3.6, -4.8, 4.6], blend: 1, core: MEAT[1], skin: 1.4,
  shapes: [
    path('bone', [[0, 2.2, 0], [0, -3.4, 0]], 0.75, 0.75), pair(ell('bone', [0.7, 2.6, 0], [0.8, 0.75, 0.8])),
    less(loft('meat', 'y', [[-10.6, 0, 0, 1.4, 1.4, 1.4], [-9, 0, 0, 3.2, 3.1, 3.1], [-6.4, 0, 0, 3.9, 3.7, 3.7], [-3.4, 0, 0, 2.7, 2.6, 2.6], [-1.2, 0, 0, 1.3, 1.3, 1.3]]), ...BITES.map(([x, y, z, r]) => ell('', [x, y, z], r))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'bone') return toneAt(BONE, lit(q, 0.14));
    for (const [bx, by, bz, r] of BITES) { const d = hypot(x - bx, y - by, z - bz); if (d < r + 0.5) return d < r + 0.05 ? MEAT[4] : BONE[3]; }
    const fat = vnoise(x * 0.7, y * 0.34, z * 0.7, 15);
    return fat > 0.72 ? toneAt(BONE, lit(q, -0.1)) : toneAt(MEAT, lit(q, (floor(y * 0.8 + 40) % 3 ? 0 : -0.14) + 0.04));
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const head = () => ({
  K: 2.6, box: [-8.6, 8.6, -4, 11.6, -8, 8.6], blend: 0.9, core: CLAY[0], skin: 1.4,
  shapes: [
    ...skullOf({ nose: 1.3, brow: 1.16 }), hoop('ring', [6.1, 2.2, -0.6], 1.1, 0.4, 'x'), hoop('ring', [-6.1, 2.2, -0.6], 1.1, 0.4, 'x'), hoop('nosering', [0, 0.6, 6.7], 1.05, 0.38, 'z'),
    // Eyebrows like a hedge, and hair from under the crown down his neck.
    ...[-3.6, -2.2, -0.8, 0.8, 2.2, 3.6].map((x) => path('bristle', [[x, 9 - abs(x) * 0.36, 4.9 - abs(x) * 0.4], [x * 1.2, 10 - abs(x) * 0.3, 6 - abs(x) * 0.46]], 0.6, 0.24, { hard: true })),
    ...[-4.4, -2.2, 0, 2.2, 4.4].map((x) => path('hair', [[x, 7.4, -4], [x * 1.2, 3.4, -5.6 + abs(x) * 0.3], [x * 1.3, -0.4, -5.8 + abs(x) * 0.36], [x * 1.1, -3.2, -5]], 1.5, 0.5, { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    switch (q.tag) {
      case 'hair': return furC(GRIZZLE, q, -0.2 + 0.12 * sin(x * 4));
      case 'bristle': return toneAt(GRIZZLE, lit(q, -0.08));
      case 'ring': case 'nosering': return copper(q, 0.12);
      default: return faceC(CLAY, q, { brows: GRIZZLE, mark: () => {
        if (z > 1 && q.tag !== 'bag') { const c = crackAt([{ pts: [[-4, 10.6], [-2.6, 8.4], [-3.4, 3], [-2.6, 0.6]], w0: 0.36, w1: 0.3 }], x, y); if (c < 0.7) return CLAY[5]; if (c < 1.5) return CLAY[1]; }
        // Red clay down his cheeks.
        return q.tag === 'cheek' && abs(abs(abs(x) - 3.6) - 0.7) < 0.3 && y < 3.6 ? toneAt(MADDER, lit(q, 0.1)) : 0;
      } });
    }
  },
});

/** His beard hangs from the jaw: out past the tusks on both sides like a lion's, and down to his gut in one thick plait bound in copper. */
const TUFTS = [[1.2, 6], [2.6, 5.6], [3.8, 4.4], [4.7, 2.4], [5, 0.2]];
const beard = [
  ...TUFTS.flatMap(([x, z], i) => [-1, 1].map((s) => shaggy(path('beard', [[s * x, -1.8 - (i > 2 ? -0.8 : 0), z], [s * (x + 0.9 + i * 0.36), -4.4 + i * 0.3, z + 0.6 - i * 0.2], [s * (x + 0.8 + i * 0.6), -7.4 + i * 0.7, z + 0.2 - i * 0.3]], 1.4, 0.3), 0.4, 15 + i))),
  { ...path('plait', [[0, -2.8, 5.6], [0, -5.6, 7.6], [0, -7.8, 9.6]], 1.8, 1.4, { hard: true }) }, path('tail', [[0, -7.8, 9.6], [0, -9.8, 11.2]], 1.6, 0.4, { hard: true }), hoop('band', [0, -7.6, 9.4], 1.4, 0.6, 'y'), hoop('band', [0, -4.4, 6.8], 1.75, 0.5, 'y'),
];
const beardC = (q) => {
  const { x, y, z } = q;
  switch (q.tag) {
    case 'beard': return furC(GRIZZLE, q, 0.02 + 0.18 * sin(x * 5) - (abs(x) < 3 ? 0.1 : 0));
    case 'plait': { const k = y * 0.8 + (x > 0 ? 0.5 : 0) + 40; return abs(x) < 0.24 || k % 1 < 0.2 ? GRIZZLE[0] : toneAt(GRIZZLE, lit(q, 0.02 + 0.2 * sin((k % 1) * PI) + (z > 7.4 ? 0.1 : 0))); }
    case 'tail': return furC(GRIZZLE, q, 0.1);
    case 'band': return copper(q, 0.1);
    default: return 0;
  }
};
const TUSK = { tag: 'tusk', ...pair(path('tusk', [[3.2, -1, 4.2], [4.9, 0.3, 5.6], [6.1, 2.2, 5.6], [6.5, 4.4, 4.9]], 1.3, 0.34, { hard: true })) };
const jaw = jawOf(CLAY, { tusk: 1.6, more: [TUSK, ...beard], wear: (q) => beardC(q), box: [-9.4, 9.4, -10.6, 6.4, -3, 12.4], band: (q) => copper(q, 0.14) });

/** The crown: a hoop of iron with six shields standing round it, hammered to one another, and what the owners carried between them. About the middle of the hoop. */
const CROWN_AT = [0, 9.8, -2];
const SHIELDS = 6;
const RISE = [4, 3.5, 3.7, 3.4, 3.7, 3.5];
const crown = () => {
  // It leans outward as it goes up.
  const cone = (x, y, z) => (hypot(x / 1.02, z / 1.06) - 5.3 - y * 0.26) * 0.96;
  const slot = (x, z) => { const a = (atan2(x, z) / (2 * PI)) * SHIELDS; const i = Math.round(a); return [((i % SHIELDS) + SHIELDS) % SHIELDS, (a - i) * ((2 * PI) / SHIELDS)]; };
  const mid = (i) => RISE[i] - 0.4;
  const uv = (x, y, z) => { const [i, a] = slot(x, z); return [i, a * (6 + y * 0.26), y - mid(i)]; };
  const spike = (n) => { const a = ((n + 0.5) / SHIELDS) * 2 * PI; const at = (r, y) => [sin(a) * r, y, cos(a) * r * 1.04]; return n % 2 ? { ...path('spear', [at(5.6, 0), at(7.2, 8)], 0.5, 0.42, { hard: true }), n } : { ...path('sword', [at(5.6, 0), at(7, 7.4)], 0.95, 0.8, { hard: true }), n }; };
  const tips = [1, 3, 5].map((n) => { const a = ((n + 0.5) / SHIELDS) * 2 * PI; return path('tip', [[sin(a) * 7.1, 7.4, cos(a) * 7.4], [sin(a) * 7.4, 9, cos(a) * 7.7], [sin(a) * 7.9, 12.4, cos(a) * 8.2]], 1.3, 0.2, { hard: true }); });
  return {
    K: 2.3, box: [-10.4, 10.4, -2, 13, -10.6, 10.6], blend: 0.2, core: IRON[0],
    shapes: [
      { tag: 'hoop', hard: true, d: (x, y, z) => max(abs(cone(x, y, z)) - 0.6, abs(y) - 1.25) }, { tag: 'rim', hard: true, d: (x, y, z) => max(abs(cone(x, y, z)) - 0.95, abs(abs(y) - 1.1) - 0.36) },
      { tag: 'shield', hard: true, d: (x, y, z) => { const [i, u, v] = uv(x, y, z); return max(abs(cone(x, y, z) - 0.9 - 0.6 * max(0, 1 - hypot(u, v) / RISE[i])) - 0.55, ARMS[i].out(u, v, RISE[i] * (i ? 0.92 : 1))); } },
      ...[0, 1, 2, 3, 4, 5].map(spike), ...tips,
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'shield') {
        const [i, u, v] = uv(x, y, z);
        const r = RISE[i] * (i ? 0.92 : 1);
        if (cone(x, y, z) < 0.6) return OAK[2];
        // The one in front was split from its top to its middle, and stitched up again with wire.
        if (!i) { const c = abs(u - 0.7 - 0.3 * sin(v * 2.2)); if (v > -0.6 && c < 0.26) return OX[0]; if (v > -0.6 && c < 1 && floor(v * 1.4 + 40) % 2) return COPPER[4]; }
        return armsC(q, ARMS[i], u, v, r);
      }
      if (q.tag === 'hoop') { const a = (atan2(x, z) / (2 * PI)) * 18 + 40; return hypot((a % 1) - 0.5, y * 0.36) < 0.26 ? copper(q, 0.2) : iron(q, -0.04); }
      if (q.tag === 'rim') return copper(q, 0);
      if (q.tag === 'spear') return HEART[1];
      return iron(q, q.tag === 'tip' ? 0.22 : 0.1);
    },
  };
};

/** What comes out of his eye when he is angry enough: tongues of it, up and back over the brow. About the middle of the ball. */
const blaze = () => ({
  K: 2, box: [-5.4, 5.4, -1.6, 9.4, -1, 7.4], core: AMBER[2], blend: 0.5,
  shapes: [[-3.2, 4.6, 0.9], [-1.7, 6.6, 1.1], [0, 8.2, 1.25], [1.6, 6.2, 1.1], [3.1, 5, 0.9]].map(([x, h, r], i) => ({ ...path('flame', [[x * 0.7, 0.6, 3.4], [x, h * 0.42, 5.2 - abs(x) * 0.3], [x * 1.25 + (i % 2 ? 0.5 : -0.4), h, 4 - abs(x) * 0.5]], r, 0.24, { hard: true }) })),
  paint: (q) => { if (q.d > 0) return 0; const t = q.shape.along(q.x, q.y, q.z); return AMBER[t < 0.3 ? 4 : t < 0.55 ? 3 : t < 0.8 ? 2 : 1]; },
});

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

const FAT = 1.14;
const arm = (s) => () => {
  const bones = armOf('skin', s, FAT);
  return {
    K: 2.05, box: [-6.4, 6.4, -11.4, 5.2, -5.8, 5.8], blend: 1.2, core: CLAY[0], skin: 1.4, shapes: [...bones, { tag: 'ring', hard: true, d: (x, y, z) => max(min(...bones.map((b) => b.d(x, y, z))) - 0.7, abs(y + 7 - x * 0.1) - 0.8) }],
    paint: on('arm', (q) => (q.tag === 'ring' ? copper(q, abs(q.y + 7 - q.x * 0.1) < 0.3 ? -0.2 : 0.1) : abs(abs(q.y + 3.4) - 0.8) < 0.36 && q.z > -1 && vnoise(q.x, q.y, q.z, 66) > 0.34 ? toneAt(ASH, lit(q, 0)) : skin(q))),
  };
};
/** On his left arm the breastplate of a knight, opened at the back and bent round; on his right the tyre of a cart wheel, wound twice. */
const fore = (s) => () => {
  const bones = foreOf('skin', FAT);
  const shell = bones[0];
  const plate = solid('plate', { ...shell, d: (x, y, z) => shell.d(x, y, z) - 0.55 * max(0, 1 - abs(x) / 1.2) * (z > 0 ? 1 : 0) }, 0.95, (x, y, z) => max(-9.6 - y, y + 0.9 - 0.7 * cos(x * 0.8), z < 0 ? 1.1 - abs(x) : -9));
  const strap = { tag: 'strap', hard: true, d: (x, y, z) => max(shell.d(x, y, z) - 0.7, min(abs(y + 7.6), abs(y + 3.2)) - 0.5, z) };
  return {
    K: 2.05, box: [-5.4, 5.4, -10.8, 3, -5.4, 5.6], blend: 1, core: CLAY[0], skin: 1.4,
    shapes: [...bones, ...(s > 0 ? [woundOn('tyre', shell, -9.4, -3, 1, 2.6)] : [plate, strap])],
    paint: on('fore', (q) => {
      if (q.tag === 'tyre') { const t = turns(q, 2.6); const a = (atan2(q.x, q.z) / PI) * 3 + 40; return t < 0.14 ? IRON[0] : hypot((a % 1) - 0.5, (t - 0.55) * 1.6) < 0.16 ? COPPER[4] : metal(IRON, q, 0.12 + 0.14 * t); }
      if (q.tag === 'strap') return hide(HIDE, q, 0.1);
      if (q.tag === 'plate') { const e = q.shape.edge(q.x, q.y, q.z); return e < 0.6 ? copper(q, 0.1) : abs(q.x) < 0.3 && q.z > 0 ? IRON[5] : metal(IRON, q, abs(((q.y * 0.4 + 0.3 * abs(q.x)) + 40) % 1 - 0.5) < 0.1 ? -0.1 : 0.26); }
      return skin(q);
    }),
  };
};
const leg = (s) => () => ({ K: 2, box: [-6.4, 6.4, -10, 3.6, -6.2, 6.4], blend: 1.2, core: CLAY[0], skin: 1.4, shapes: thighOf('skin', s, FAT), paint: on('thigh', skin) });
/** Ox hair to the ankle, tied; on the left knee somebody's helmet. */
const HELM = [0, 0.6, 4.1];
const shin = (s) => () => {
  const bones = shinOf('skin', FAT);
  const dome = ell('helm', HELM, [2.9, 3.1, 2]);
  return {
    K: 2, box: [-5.4, 5.4, -8.6, 4.2, -5.6, 6.8], blend: 1.1, core: CLAY[0], skin: 1.4,
    shapes: [
      ...bones, { ...shaggy({ tag: 'fur', d: (x, y, z) => max(bones[0].d(x, y, z) - 1, y + 0.6 + 0.6 * vnoise(x * 1.4, 0, z * 1.4, 12), -7.8 - y) }, 1, 9), hard: true }, ...[-2.6, -5.8].map((h) => ({ tag: 'tie', hard: true, d: (x, y, z) => max(bones[0].d(x, y, z) - 1.6, abs(y - h - x * 0.14) - 0.5) })),
      ...(s < 0 ? [{ ...dome, hard: true }, { tag: 'comb', hard: true, d: (x, y, z) => max(dome.d(x, y, z) - 0.7, abs(x) - 0.42) }] : []),
    ],
    paint: on('shin', (q) => {
      const [x, y] = [q.x, q.y - HELM[1]];
      if (q.tag === 'helm') return y > -0.7 && y < 0.1 && abs(x) > 0.5 && abs(x) < 2.1 ? OX[0] : y < -1 && abs(x) > 0.6 && floor(x * 1.8 + 40) % 2 && y > -2 ? OX[1] : iron(q, 0.14);
      return q.tag === 'comb' ? copper(q, 0.1) : q.tag === 'fur' ? furC(OX, q, 0.1) : q.tag === 'tie' ? hide(HIDE, q, 0.3) : skin(q);
    }),
  };
};
const foot = (s) => () => ({ K: 2.1, box: [-4.8, 4.8, -3.2, 2.8, -4.4, 7.2], blend: 0.8, core: CLAY[0], skin: 1.4, shapes: footOf(s), paint: footC(CLAY) });
const hand = handOf(CLAY, 1.62);

/* ------------------------------------------------------------ the oak ------------------------------------------------------------ */

/** From his fist: the middle of the boulder in its roots, and how far out the last of them reach. */
const BALL_AT = 20.5;
const BALL_R = 5;
const TIP = 27;
const TREE = loft('bark', 'y', [[-12.6, 0.3, 0, 1.9, 1.9, 1.9], [-8, 0.1, 0, 1.6, 1.6, 1.6], [-2, 0, 0, 1.5, 1.5, 1.5], [4, 0, 0, 1.8, 1.8, 1.8], [9, 0.2, 0, 2.6, 2.6, 2.6], [13, 0, 0.1, 3.5, 3.5, 3.5], [16.4, 0, 0, 4, 4, 4], [18, 0, 0, 3.4, 3.4, 3.4]]);
const ball = ell('ball', [0, BALL_AT, 0], [BALL_R, BALL_R * 0.94, BALL_R]);
/** The roots go down round the boulder and past it; three have broken loose and stand out from it. */
const ROOTS = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * 2 * PI + 0.3 * sin(i * 5);
  const w = 0.24 * sin(i * 3.7);
  const at = (r, y, t = 0) => [sin(a + t) * r, y, cos(a + t) * r];
  return i % 3 === 1 ? [[at(2.4, 13), at(4.6, 15.6), at(7.2, 17.6, w), at(9.4, 20.6, w * 2), at(9.8, 23, w * 2)], 1.35, 0.35]
    : [[at(2.2, 13), at(4.4, 16), at(5.7, 19, w), at(5.5, 22.4, w * 2), at(3.6, 25, w * 3), at(3.6 + (i % 2) * 1.6, TIP - (i % 2), w * 3)], 1.35, 0.42];
});
const HOOPS = [[14.6, 1.1], [9.4, 0.8]];
const oak = () => ({
  K: 2.05, box: [-11, 11, -15, 28.4, -11, 11], blend: 0.8, core: HEART[1], skin: 1.5,
  shapes: [
    TREE, { ...ball, hard: true, d: (x, y, z) => ball.d(x, y, z) - 0.9 * abs(vnoise(x * 0.42, y * 0.42, z * 0.42, 31) - 0.5) }, ...ROOTS.map(([pts, r0, r1]) => path('root', pts, r0, r1)),
    ...HOOPS.map(([h, w]) => ({ tag: 'hoop', hard: true, d: (x, y, z) => max(abs(min(TREE.d(x, y, z), ...ROOTS.map(([p, r0, r1], i) => (h > 12 ? hypot(x - 0, z - 0) - 5 : 9))) - 0.5) - 0.6, abs(y - h) - w) })),
    // Spikes driven through the band.
    ...[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * 2 * PI + 0.5; return horn('spike', [sin(a) * 5, 14.6, cos(a) * 5], [sin(a), 0.1, cos(a)], 3.2, 0.85); }),
    // The other end, where the crown of it was: two boughs broken short, and a leaf or two that will not give in.
    path('bark', [[0.4, -11, 0], [1.8, -13, 1], [2.4, -14.6, 1.6]], 1.2, 0.8), path('bark', [[-0.2, -10.6, 0], [-1.8, -12.4, -0.8]], 1, 0.7), ...[[3, -14.2, 2.6], [1.6, -14.4, 2.8], [3.4, -13, 1]].map((p, i) => ell('leaf', p, [1.1, 0.5, 0.8], { hard: true, rot: [0.5 * i, i, 0.4] })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = atan2(x, z);
    switch (q.tag) {
      case 'ball': { const v = abs(vnoise(x * 0.4, y * 0.4, z * 0.4, 32) - 0.5); return q.ny < -0.1 && vnoise(x * 0.8, y, z * 0.8, 33) > 0.5 ? toneAt(MOSS, lit(q, 0.06)) : v < 0.03 ? STONE[0] : toneAt(STONE, lit(q, 0.08 + (vnoise(x * 1.4, y * 1.4, z * 1.4, 34) - 0.5) * 0.36)); }
      case 'hoop': return hypot((((a / PI) * 5 + 40) % 1) - 0.5, 0) < 0.12 ? COPPER[4] : iron(q, 0.08);
      case 'spike': return iron(q, 0.3 * q.shape.along(x, y, z) + 0.1);
      case 'leaf': return toneAt(MOSS, lit(q, 0.24));
      case 'root': { const t = q.shape.along(x, y, z); return vnoise(x * 0.9, y * 0.9, z * 0.9, 35) > 0.74 ? MOSS[2] : toneAt(OAK, lit(q, 0.08 + 0.18 * t + 0.14 * sin(a * 7 + y))); }
      default: {
        if (y < -11.8 + vnoise(a * 2, 0, 0, 14)) return toneAt(HEART, lit(q, 0.1 * sin(a * 9)));
        // Bound where his hands go, with the reins of the horse.
        if (y > -7.4 && y < 4) { const t = y / 1.9 + a / (2 * PI); return t - floor(t) < 0.16 ? HIDE[0] : hide(HIDE, q, 0.12); }
        return abs(sin(a * 4 + sin(y * 0.5) * 0.8)) < 0.24 ? OAK[0] : toneAt(OAK, lit(q, 0.08 + (vnoise(a * 4, y * 0.4, 0, 15) - 0.5) * 0.5));
      }
    }
  },
});

/** What he pulls up out of the floor and throws: a piece of the mesa, with the paving still on top of it. */
const BLOCK = 7;
const boulder = () => {
  const b = ell('rock', [0, 0, 0], [BLOCK, BLOCK * 0.88, BLOCK * 0.94]);
  return {
    K: 1.6, box: [-9, 9, -8.6, 8.4, -9, 9], blend: 0.4, core: STONE[0], skin: 1.8,
    shapes: [{ ...b, hard: true, d: (x, y, z) => max(b.d(x, y, z) - 1.5 * abs(vnoise(x * 0.3, y * 0.3, z * 0.3, 71) - 0.5) + 0.5 * vnoise(x * 0.8, y * 0.8, z * 0.8, 72), y - 4.6) }],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (y > 3.6) return min(abs(((x * 0.3 + 0.2 * sin(z) + 20) % 1) - 0.5), abs(((z * 0.3 + 20) % 1) - 0.5)) < 0.07 ? STONE[0] : toneAt(STONE, lit(q, 0.16));
      const v = abs(vnoise(x * 0.3, y * 0.5, z * 0.3, 73) - 0.5);
      return v < 0.03 ? STONE[0] : toneAt(STONE, lit(q, -0.04 + (vnoise(x * 1.2, y * 1.2, z * 1.2, 74) - 0.5) * 0.4 - (y < -3 ? 0.1 : 0)));
    },
  };
};

/** What is left in his back of the last company that came for him. They hang on his chest by themselves: he lies down on them in the end. */
const arrows = () => ({
  K: 2, box: [-11, 9.4, 2, 19.4, -21.4, -7], blend: 0.1, core: HEART[1],
  shapes: [
    ...ARROWS.flatMap(([p, d, l, n]) => { const at = (t) => p.map((v, i) => v + d[i] * t); return [path('shaft', [at(-1), at(l)], 0.36, 0.36, { hard: true }), { ...path('fletch', [at(l - 2.1), at(l + 0.1)], 0.95, 0.8, { hard: true }), n }]; }),
  ],
  paint(q) {
    if (q.tag === 'fletch') return FLETCH[q.shape.n][floor(q.y * 2.4 + 60) % 2 ? 3 : 2];
    return HEART[2];
  },
});

/** Where the pieces that are his own hang; `oak`: from where to where along it he strikes with it; `ball`: the middle of the boulder in it; `block`: how big the one he throws is. */
export const URGOTH_AT = {
  jaw: JAW, eye: EYE, gut: GUT_AT, cape: CAPE_AT, skull: SKULL_AT, saddle: SADDLE_AT, stirrup: STIRRUP_AT, meat: MEAT_AT, crown: CROWN_AT, oak: [BALL_AT - 6, TIP], ball: BALL_AT, block: BLOCK,
};
const PIECES = {
  chest, arrows, gut, hips, skirts, cape, skull: skullPad, saddle, stirrup, meat: haunch, head, jaw, crown, eye: eyeball({ slit: 2.1 }), lid: lidOf(CLAY), blaze, oak, boulder, arm, fore, thigh: leg, shin, foot, handR: hand(1), handL: hand(-1),
};

let form = null;
export function cyclopsKingForm() {
  return (form ||= joinCyclops(PIECES, ['chest', 'arrows', 'gut', 'hips', 'skirts', 'cape', 'skull', 'saddle', 'stirrup', 'meat', 'head', 'jaw', 'crown', 'eye', 'lid', 'blaze', 'oak', 'boulder']));
}
