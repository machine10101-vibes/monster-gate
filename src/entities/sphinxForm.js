import { feather, fur } from './coat.js';
import { carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, less, loft, pair, path, shine, toneAt, vnoise } from './giantForm.js';
import { GLOW } from './piratePaint.js';
import { vane } from './skyrendForm.js';
import { CARN, GOLD, LAPIS, TURQ, collarTone, glyph, gold } from './tombModel.js';

/**
 * Ankharet, the Great Sphinx, carved in pieces: a lioness eleven metres high at the crown, with a queen's face. It is a face, and
 * not a mask of one: she has lids to it, painted blue, and lips, and what is behind them is a lion's. A cloth of gold and lapis in
 * pleats stands out to either side of it, and out of the band on her brow a cobra stands that is as awake as she is. A broad collar
 * lies on her shoulders with a winged scarab hung from it, holding up the sun; a mantle of gold feathers on her withers, where the
 * wings go in; and her name is cut on both her haunches. Her claws are sheathed in gold.
 *
 * The wings are a falcon's, on the bones Skyrend's are (src/entities/skyrendForm.js): an arm, a forearm and a hand, and the feathers
 * hung from each on joints of their own. Behind her, unseen until she is hurt, is the sun; and at her feet, unseen, what comes down
 * out of the dark when she looks up.
 *
 * One unit is 0.05 m, +z the way she faces, x > 0 her left. She is carved where she stands over the ground; but for her legs, which hang
 * straight down from the joint each piece turns on, and her wings, carved flat: x out along the bone, y up.
 */
const { PI, abs, atan2, cos, floor, hypot, max, sin } = Math;
const K = 1.4;
/** For her body, which is so much bigger than the rest. */
const BIG = 1.2;
const frac = (v) => v - floor(v);

/** Where the joints are, over the ground; the legs and the wings from what they hang on: how long each bone is, and where the next one hangs. */
export const SPHINX = {
  body: [0, 45, 9], rump: [0, 44, -15], neck: [0, 53, 16], head: [0, 66, 22], jaw: [0, 66.6, 27], eye: [3.9, 74, 32.2], cobra: [0, 81.6, 33.4], snake: [0, 90.6, 34.6],
  lappet: [10.8, 63, 24.6], braid: [0, 64, 11.4], scarab: [0, 37.4, 26.4], sun: [0, 75, 9],
  wing: [10.4, 56, 9], arm: 16, forearm: 20, hand: 7,
  /** Where the feathers hang: on which bone (0 the arm, 1 the forearm, 2 the hand), and how far out along it. */
  lots: { tert: [0, [2.4, 1.7, -1]], secA: [1, [2.4, 0.4, -1]], priA: [2, [-0.6, -1.2, -1]], priB: [2, [3.6, -2, -0.4]], priC: [2, [7.2, -2.8, 0.6]] },
  tail: [[0, 47, -43], [0, 39, -56], [0, 30, -67.5]],
  fore: { hip: [10.4, 40.6, 15.5], upper: 18.4, lower: 18.6, sole: 5, claws: [0, -2.8, 8.2], rest: [10.8, 17] },
  hind: { hip: [10, 38.6, -32], upper: 17, lower: 16.4, toes: [0, -12, 4.6], pad: 3, rest: [11.8, -38.5] },
};
const S = SPHINX;

/* ------------------------------------------------------------ colours, dark to light ------------------------------------------------------------ */

const COAT = [0x6a3e1a, 0x8c5a28, 0xa8723a, 0xc08a4a, 0xd4a262, 0xe6bc80];
const CREAM = [0x7a5432, 0xa67e50, 0xc9a472, 0xe2c696, 0xf4e2be];
const SKIN = [0x43200f, 0x6c3a1e, 0x935630, 0xb67644, 0xd2965e, 0xe8b884];
const RED = [0x2a060a, 0x4c0e14, 0x7a1e22, 0xa83a34];
const TUFT = [0x1e0f08, 0x3a2010, 0x5c3518, 0x82502a];
const STONE = [0x5c4226, 0x84633c, 0xa88656, 0xc8a874, 0xe2c896];
const IVORY = [0xb09468, 0xdcc79c, 0xf8ecd0];
const KOHL = 0x0e0a14;
export const SUNLIT = [0xe8860c, 0xffb020, 0xffd860, 0xfff6c8].map((c) => c | GLOW);

/** How the light falls on her: in broad patches, as on a thing so big. */
const BROAD = { base: 0.5, size: 7, mottle: 0.12, top: 0.24, fold: 0.34, seed: 601 };
const SLEEK = { base: 0.52, size: 11, mottle: 0.08, top: 0.2, fold: 0.34, seed: 601 };
const lit = (q, more = 0, o) => clamp01(shine(q, { ...BROAD, ...o }) + more);
const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));
/** Her coat: short, and lying close. */
const coat = (q, run, round, more = 0, o) => fur(q, run, round, { ramp: COAT, size: 3.2, wide: 1.7, lip: 0.12, tip: 0.05, seed: 6, light: SLEEK, ...o, more });
/** Feathers of beaten gold, in rows, some of them stones. */
function mail(q, run, round, { size = 3.4, wide = 2.8, lip = 0.9 } = {}) {
  const f = feather(run / size, round / wide, 602);
  if (q.d > 0.06 + lip * f.at * (0.5 + 0.5 * f.mid)) return 0;
  if (f.at > 0.8) return GOLD[4];
  if (f.mid < 0.2) return GOLD[1];
  const ramp = [GOLD, LAPIS, GOLD, TURQ][floor(run / size) & 3];
  return toneAt(ramp, lit(q, (f.at < 0.3 ? -0.2 : 0) + (ramp === GOLD ? 0.04 : -0.06)));
}
/** A band of gold about a limb with stones let into it: `v` how far a point is from its middle, `h` half its breadth, `a` round it. */
function cuff(q, v, h, a) {
  if (q.d > (abs(v) > h - 0.9 ? 1.3 : 0.8)) return 0;
  if (abs(v) > h - 0.9) return gold(q, 0.1);
  const n = floor(a);
  return frac(a) < 0.2 ? GOLD[1] : toneAt([LAPIS, CARN, TURQ][((n % 3) + 3) % 3], clamp01(0.5 + q.ny * 0.2 + (frac(a) < 0.5 ? 0.14 : 0)));
}

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** Round her neck, how far out over her shoulders a point is; the collar lies from NECKLINE to HEM. */
const outOf = (x, y, z) => hypot(x * 0.96, (y - 57) * 0.94, (z - 16) * 0.74);
const [NECKLINE, HEM] = [8.4, 20.6];
function trunk(q) {
  const { x, y, z } = q;
  const ax = abs(x);
  const r = outOf(x, y, z);
  if (z > 9 - (y > 52 ? 5 : 0) && r > NECKLINE && r < HEM) {
    const row = (r - NECKLINE) / (HEM - NECKLINE);
    return q.d > (frac(row * 5) < 0.18 ? 0.9 : 1.5) ? 0 : collarTone(row, atan2(x, 58 - y) * 7.6, q.ny * 0.16);
  }
  const round = atan2(ax, y - 44);
  // The mantle: from the collar's edge back over her withers, and down to where the wings go in.
  const edge = 17 - abs(z - 5) * 0.9;
  if (z > -13 && z < 20 && round * 12 < edge) return mail(q, 40 - z + ax * 0.24, x + 60);
  const pale = round > 2.2 + (vnoise(z * 0.2, x > 0 ? 1 : 2, 3, 603) - 0.5) * 0.5;
  return coat(q, 100 - z + (y < 44 ? (44 - y) * 0.24 : 0), round * 11 + 40, pale ? 0.02 : 0.02 - 0.16 * clamp01(0.7 - round) * 1.4, pale ? { ramp: CREAM } : undefined);
}
const body = () => carveEven({
  K: BIG, pivot: S.body, box: [-20, 20, 24, 64, -22, 31], shell: 1.6, blend: 6, core: COAT[1], skin: 1.7,
  shapes: [
    loft('hide', 'z', [[-21, 0, 45, 10, 9.6, 9.2], [-14, 0, 45, 10.4, 9.8, 9.6], [-6, 0, 45, 11.4, 10.4, 11.8], [2, 0, 45, 12.2, 11, 13.6], [10, 0, 45.4, 12.8, 11.4, 14.6], [17, 0, 46.8, 11.8, 10.6, 13.8], [23, 0, 49.4, 8.6, 8.6, 11], [27, 0, 51, 5, 6, 7]]),
    pair(ell('hide', [8.4, 43.4, 14.6], [6.8, 12.6, 9])), pair(ell('hide', [6.2, 54.6, 7], [4, 4.4, 8.6])), ell('hide', [0, 38.4, 19], [6.4, 7.6, 6.8]), pair(ell('hide', [4.8, 42, 23], [4.8, 7.4, 4.6])),
  ],
  paint: trunk,
});
const rump = () => carveEven({
  K: BIG, pivot: S.rump, box: [-15, 15, 26, 62, -48, -11], shell: 0.7, blend: 5, core: COAT[1], skin: 1.7,
  shapes: [
    loft('hide', 'z', [[-46, 0, 46.6, 3.8, 4.2, 4.8], [-42, 0, 46, 7.8, 7.2, 8], [-35, 0, 45.8, 10.8, 10.2, 10.6], [-25, 0, 45.2, 10, 9.6, 8.8], [-12, 0, 45, 10, 9.6, 9.2]]),
    pair(ell('hide', [8, 42, -32], [6, 12, 10])), pair(ell('hide', [5.4, 51.4, -36], [4, 4.6, 7])),
  ],
  paint: trunk,
});
const neck = () => carveEven({
  K: 1.5, pivot: S.neck, box: [-11, 11, 44, 71, 5, 32], shell: 0.5, blend: 3, core: SKIN[1], skin: 1.4,
  shapes: [
    path('skin', [[0, 47, 13], [0, 57, 18], [0, 68, 23]], 9.4, 6.2),
    ...[0, 1, 2, 3].map((i) => ({ ...hoop('ring', [0, 0, 0], 7.7 - i * 0.24, 0.96, 'y', { h: 1.15 }), d: ((h) => (x, y, z) => h.d(x, y - (56.4 + i * 2.5) + (z - 18) * 0.3, z - (17.8 + i * 1.12)))(hoop('ring', [0, 0, 0], 7.7 - i * 0.24, 0.96, 'y', { h: 1.15 })) })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? (frac(atan2(q.x, q.z - 19) * 2.6) < 0.1 ? GOLD[0] : gold(q, 0.12)) : flat(q, SKIN, 0.06)),
});

/* ------------------------------------------------------------ her face ------------------------------------------------------------ */

const E = S.eye;
/** Where her mouth opens, and what of her face goes with her chin. */
const LIPS = 67.7;
const CHIN = { d: (x, y, z) => max(y - LIPS, 26.4 - z, abs(x) - 6.6) };
const face = (o) => [
  ell('skin', [0, 75.2, 26.4], [8, 9.4, 8.6], o), pair(ell('skin', [4.5, 71.2, 30.4], [2.9, 2.8, 3], o)), ell('skin', [0, 69.2, 28.8], [6, 6.2, 6.2], o), ell('skin', [0, 65.4, 31.6], [3.2, 2.6, 3.2], o), ell('skin', [0, 69.4, 33], [3, 2.4, 2], o),
];
/** The left eye's own measure at a point: `u` out along it, `v` up, and how far out of its opening (1 at the rim). */
const LOOK = { u: 0, v: 0, rim: 0 };
function almond(x, y) {
  LOOK.u = abs(x) - E[0];
  LOOK.v = y - E[1] - LOOK.u * 0.13;
  LOOK.rim = hypot(LOOK.u / 2.8, LOOK.v / (LOOK.v > 0 ? 1.65 : 1.3));
  return LOOK;
}
/** The cloth's pleats: gold and lapis by turns, falling from over her brow; each stands off the one before it. */
const RUN = 2.3;
function pleat(q, run, more = 0) {
  const f = frac(run / RUN);
  if (q.d > 0.75 * sin(f * PI)) return 0;
  const g = floor(run / RUN) & 1;
  return f < 0.12 ? (g ? GOLD[1] : LAPIS[0]) : g ? gold(q, 0.02 + more) : toneAt(LAPIS, lit(q, more - 0.02, { size: 4 }));
}
const head = () => carveEven({
  K: 2, pivot: S.head, box: [-20, 20, 56, 90, 8, 40], shell: 0.8, blend: 1.8, core: RED[1], skin: 0.9,
  shapes: [
    ...face().map((s) => less(s, CHIN)),
    // The nose, narrow and long, and the wings of it.
    path('skin', [[0, 77, 34.4], [0, 73.6, 35.9], [0, 71.3, 37.3]], 0.9, 1.3), pair(ell('skin', [1.2, 70.8, 36], [0.85, 0.8, 1.05])),
    pair(path('brow', [[1.9, 77.5, 34.7], [4.4, 78.2, 33.8], [6.8, 77.9, 30.6], [7.9, 77, 28.4]], 0.55, 0.32)),
    pair(ell('eye', E, [2.9, 1.9, 2.2], { hard: true })),
    pair(path('lip', [[0, 68.2, 35.45], [0.8, 68.45, 35.2], [2.4, 67.9, 33.9]], 0.66, 0.36, { hard: true })),
    pair(horn('tooth', [1.7, 68, 32.7], [0, -1, 0.04], 2.6, 0.56)), pair(path('tooth', [[0.5, 67.3, 33.2], [1.2, 67.3, 33]], 0.5, 0.44, { hard: true })),
    // The cloth: over her crown, and out to either side of her face as far as her shoulders.
    loft('cloth', 'y', [[56.6, 0, 18.4, 13, 2.6, 4], [60, 0, 19, 17, 3.4, 6], [66, 0, 20.2, 17.4, 4, 8], [73, 0, 21.2, 14.8, 5, 9.6], [79, 0, 22.8, 11.4, 7.6, 10.6], [83.4, 0, 23.6, 8.6, 8.2, 9.4], [86.6, 0, 23.8, 4.4, 4.8, 5.4]], { hard: true }),
    path('band', [[-9.2, 79.4, 24.4], [-7.4, 80.2, 30.4], [-3.6, 80.8, 34.2], [0, 81, 35.2], [3.6, 80.8, 34.2], [7.4, 80.2, 30.4], [9.2, 79.4, 24.4]], 1.5, 1.5, { hard: true }),
    // Where the cobra comes out of it.
    path('coil', [[-2.6, 82, 34], [0, 82.8, 35.4], [2.6, 82, 34]], 1.1, 1.1, { hard: true }), pair(hoop('drop', [8.9, 66.4, 27.4], 1.9, 0.6, 'x')), pair(ell('stone', [8.9, 64.2, 27.4], [0.9, 1.3, 1], { hard: true })),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'cloth') return pleat(q, atan2(abs(x) + 0.4, 112 - y) * 32, -0.02);
    if (q.d > 0) return 0;
    // (Where the bridge of her nose comes over the corner of an eye, the eye goes on over it.)
    if (tag === 'eye' || (tag === 'skin' && z > 27.4 && almond(x, y).rim < 0.98)) {
      const { u, v, rim } = almond(x, y);
      // Two small suns, and a cat's slit in each.
      if (rim > (u < -1.4 ? 1 : 1.16)) return u < -2.7 ? SKIN[3] : KOHL;
      if (hypot(u + 0.1, v * 0.5) < 0.5 && abs(v) < 1.3) return KOHL;
      const r = hypot(u + 0.1, v);
      return SUNLIT[r < 1 ? 3 : r < 1.6 ? 2 : r < 2.1 ? 1 : 0];
    }
    if (tag === 'band') return abs(y - 80.4) < 0.7 && frac(x / 2.4) < 0.62 && z > 27 ? (floor(x / 2.4) & 1 ? CARN[2] : TURQ[2]) : gold(q, 0.12);
    if (tag === 'coil' || tag === 'drop') return gold(q, 0.12);
    if (tag === 'stone') return toneAt(CARN, lit(q, 0.1));
    if (tag === 'tooth') return IVORY[1 + (q.nz > 0.4 ? 1 : 0)];
    if (tag === 'lip') return toneAt([0x5c1712, 0x84281c, 0xa8402c, 0xc65c40], lit(q, 0.02));
    if (tag === 'brow') return KOHL;
    if (z > 27.6 && y < 68.4 && q.ny < -0.6) return RED[0];
    if (z > 27.4) {
      const { u, v, rim } = almond(x, y);
      if (rim < (u < -1.4 ? 1.14 : 1.24)) return KOHL;
      // Kohl, drawn out past her temple; the falcon's mark under each eye; and blue on the lid.
      if (u > 1.8 && u < 5.4 && abs(v + 0.1) < 0.5 - (u - 1.8) * 0.05) return KOHL;
      if (v < 0 && v > -5.4 && abs(u + 0.5 + v * 0.16) < 0.48 + (v < -4.4 ? 0.5 : 0)) return KOHL;
      if (v > 0 && rim < 1.75 && y < 77.4) return LAPIS[3];
    }
    return toneAt(SKIN, clamp01(0.6 + q.ny * 0.16 + q.nz * 0.08 - q.crease * 0.18 + (vnoise(x * 0.24, y * 0.24, z * 0.24, 604) - 0.5) * 0.1));
  },
});
const jaw = () => carveEven({
  K: 2, pivot: S.jaw, box: [-7, 7, 59, 70, 25, 39], blend: 1.8, core: RED[1], skin: 0.9,
  shapes: [
    ...face().map((s) => less(s, { d: (x, y) => LIPS - 0.1 - y }, { d: (x, y, z) => z - 26.2 })),
    pair(path('lip', [[0, 66.95, 35.25], [1, 66.95, 34.9], [2.3, 67.35, 33.8]], 0.74, 0.38, { hard: true })),
    path('tongue', [[0, 67.2, 28.6], [0, 67.6, 32.4]], 1.7, 1.2, { hard: true, flat: 1.4 }), pair(horn('tooth', [2.3, 66.8, 31.9], [0, 1, 0.04], 1.9, 0.5)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'tooth') return IVORY[1];
    if (q.tag === 'tongue') return RED[3];
    if (q.tag === 'lip') return toneAt([0x5c1712, 0x84281c, 0xa8402c, 0xc65c40], lit(q, 0.12));
    if (q.ny > 0.6 && q.y > 66.6) return RED[0];
    return toneAt(SKIN, clamp01(0.6 + q.ny * 0.16 + q.nz * 0.08 + (vnoise(q.x * 0.24, q.y * 0.24, q.z * 0.24, 604) - 0.5) * 0.1));
  },
});
/** A lid over the left eye: half a shell, turned down over it to shut. Blue, and kohl along the edge. */
const lid = () => carveForm({
  K: 2.2, pivot: E, box: [E[0] - 3.8, E[0] + 3.8, E[1] - 0.8, E[1] + 3.2, E[2] - 3.2, E[2] + 3.2], blend: 0.2, core: LAPIS[1], skin: 0.7,
  shapes: [less(ell('lid', E, [3.3, 2.5, 2.7], { hard: true }), { d: (x, y) => y - E[1] + 0.2 }, ell('eye', E, [2.9, 1.95, 2.25]))],
  paint: (q) => (q.d > 0 ? 0 : q.y - E[1] < 0.5 && q.z > E[2] ? KOHL : toneAt(LAPIS, clamp01(0.5 + q.ny * 0.2))),
});
/** The cobra: up out of the band with its hood spread; and its head, that turns by itself. */
const cobra = () => carveForm({
  K: 2.2, pivot: S.cobra, box: [-5, 5, 80, 93, 30, 42], core: GOLD[1], blend: 1, skin: 0.8,
  shapes: [path('neck', [[0, 81, 33.6], [0, 84, 37.6], [0, 87, 36.6], [0, 91, 34.8]], 1.35, 1.1), ell('hood', [0, 87.6, 36], [3.6, 3.9, 1.05], { rot: [-0.34, 0, 0] })],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.nz > 0.2 && abs(q.x) < 1.2) return frac(q.y / 1.3) < 0.4 ? GOLD[1] : GOLD[4];
    if (q.nz > 0.2 && abs(q.x) < 3) return toneAt(frac((q.y + abs(q.x) * 0.6) / 2) < 0.5 ? LAPIS : TURQ, 0.6);
    return gold(q, 0.06);
  },
});
const snake = () => carveForm({
  K: 2.4, pivot: S.snake, box: [-2.4, 2.4, 88, 93.4, 32, 41], core: GOLD[1], blend: 0.8, skin: 0.7,
  shapes: [ell('skull', [0, 91, 36], [1.7, 1.25, 2.6]), ell('skull', [0, 90.8, 38], [1.1, 0.9, 1.5]), pair(ell('eye', [1.35, 91.5, 37], [0.5, 0.5, 0.6], { hard: true }))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'eye' ? SUNLIT[1] : q.y < 90.7 && q.y > 90.2 && q.z > 36.6 ? CARN[0] : gold(q, 0.1)),
});
/** A lappet of the headcloth, down over the collar in front; and the tail of it behind, bound. They hang as she moves her head. */
const L = S.lappet;
const lappet = () => carveForm({
  K: 1.7, pivot: L, box: [5, 17, 42, 67, 18, 36], shell: 0.7, core: LAPIS[1], skin: 1,
  shapes: [path('cloth', [[11.6, 65, 23.4], [11.4, 58, 27.6], [10.6, 51, 30.6], [10, 45.6, 31.4]], 2.5, 1.9, { hard: true, flat: 1.7, pow: 0.8 })],
  paint: (q) => (q.y < 49 ? (q.d > 0.3 ? 0 : q.y < 45 ? GOLD[2] : q.y < 46.2 ? CARN[2] : q.y < 47.4 ? GOLD[4] : TURQ[1]) : pleat(q, q.y + 40)),
});
const braid = () => carveForm({
  K: 1.6, pivot: S.braid, box: [-5, 5, 36, 68, 2, 18], shell: 0.7, core: LAPIS[1], skin: 1, shapes: [path('cloth', [[0, 65, 12.4], [0, 54, 8.4], [0, 45, 7.4], [0, 39, 7.6]], 3.8, 1.9, { hard: true })],
  paint: (q) => (q.y < 42 ? (q.d > 0 ? 0 : gold(q, 0.1)) : pleat(q, q.y + 40)),
});
/** Hung from her collar: a scarab with its wings out, and the sun over its head. */
const B = S.scarab;
const scarab = () => carveEven({
  K: 1.9, pivot: B, box: [-13, 13, 24, 40, 22, 32], core: LAPIS[1], skin: 0.8,
  shapes: [
    path('chain', [[0, 38.4, 26.4], [0, 36.6, 27.2]], 0.8, 0.8, { hard: true }), ell('sun', [0, 34.4, 27.6], [2.3, 2.3, 1.2], { hard: true }), hoop('ring', [0, 34.4, 27.5], 2.6, 0.62, 'z'),
    ell('case', [0, 28.4, 27.6], [2.7, 3.2, 1.9], { hard: true }), ell('case', [0, 31.4, 27.6], [1.9, 1.1, 1.4], { hard: true }),
    ...[0, 1, 2, 3].map((i) => pair(path('wing', [[1.8, 30.4 - i * 1.1, 27.2], [6.4 - i * 0.5, 31.4 - i * 1.7, 26.8], [11.6 - i * 1.6, 33.4 - i * 2.9, 26]], 0.86, 0.5, { hard: true }))),
    ...[0, 1].map((i) => pair(path('leg', [[1.8, 26.6 - i * 1.2, 27.6], [3.4, 26 - i * 1.4, 28], [3.4 - i * 0.4, 24.6 - i * 0.6, 28]], 0.42, 0.36, { hard: true }))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'sun') return hypot(q.x, q.y - 34.4) < 1.2 ? SUNLIT[2] : SUNLIT[1];
    if (q.tag === 'wing') return frac(q.shape.along(q.x, q.y, q.z) * 4) < 0.3 ? GOLD[4] : toneAt([LAPIS, TURQ, CARN, TURQ][floor((33 - q.y + abs(q.x) * 0.26) / 1.5) & 3], 0.6);
    if (q.tag === 'case') return abs(q.x) < 0.3 || abs(q.y - 30.4) < 0.36 ? GOLD[4] : toneAt(LAPIS, 0.5 + q.ny * 0.24 + q.nz * 0.12);
    return gold(q, 0.1);
  },
});

/** The sun that stands behind her when she is hurt: the ring of it, and its rays. */
const SUN = S.sun;
const sun = () => carveForm({
  K: 1.1, pivot: SUN, box: [-24, 24, 51, 99, 6, 12], core: 0xffd060, shapes: [hoop('ring', SUN, 21, 1.5, 'z'), hoop('thin', SUN, 17.4, 0.7, 'z')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'thin' ? SUNLIT[1] : SUNLIT[abs(hypot(q.x, q.y - SUN[1]) - 21) < 0.8 ? 3 : 2]),
});
const rays = () => carveForm({
  K: 1.1, pivot: SUN, box: [-36, 36, 39, 111, 6, 12], core: 0xffb020,
  shapes: Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * PI * 2;
    const at = (r) => [sin(a) * r, SUN[1] + cos(a) * r, SUN[2]];
    return path('ray', [at(23.6), at(i & 1 ? 28.6 : 34.6)], 1.3, 0.4, { hard: true });
  }),
  paint: (q) => (q.d > 0 ? 0 : SUNLIT[q.shape.along(q.x, q.y, q.z) > 0.5 ? 0 : 1]),
});

/* ------------------------------------------------------------ the wings ------------------------------------------------------------ */

/** What a feather of hers is painted: three rows of them, carnelian, turquoise and lapis, hemmed in gold. */
function vanePaint(q) {
  if (q.d > 0) return 0;
  const { t, c } = q.shape.at(q.x, q.y, q.z);
  const { kind, k } = q.shape;
  const own = frac(k * 0.37) - 0.5;
  const edge = abs(c) > 0.8;
  // (The short ones are scales: hemmed all round their ends.)
  const hem = hypot(c, max(0, t - 0.38) / 0.62) > 0.84;
  if (kind === 'marginal') return hem ? GOLD[4] : toneAt(CARN, 0.5 + own * 0.24 - (t < 0.4 ? 0.2 : 0));
  if (kind === 'covert') return hem ? GOLD[4] : abs(c) < 0.16 ? GOLD[2] : toneAt(TURQ, 0.42 + own * 0.2 + (t > 0.6 ? 0.24 : 0));
  if (t > 0.94) return GOLD[4];
  if (t > 0.89) return CARN[2];
  if (t > 0.86) return GOLD[3];
  if (abs(c) < 0.15) return GOLD[3];
  if (q.ny < -0.3) return frac(t * 5.6 + own * 0.2) < 0.4 ? LAPIS[2] : GOLD[edge ? 4 : 3];
  if (frac(t * 4.6 + own * 0.24) < 0.17) return TURQ[2];
  return LAPIS[edge ? 3 : own > 0.1 ? 2 : 1];
}
/**
 * A lot of feathers lying back from where they hang, side by side: `n` of them `gap` apart out along the wing, `fan` between one and
 * the next, from `long[0]` to `long[1]`; over them their coverts, in rows: [length, how high, breadth].
 */
const lot = (n, gap, fan, long, wide, rows) => () => {
  const far = max(...long) + 3;
  const lay = (k, len, high, w, kind, off, square) => {
    const x = (k + off) * gap;
    const a = (k - (n - 1) / 2) * fan;
    const y = high + (k & 1 ? 0.34 : -0.34);
    return Object.assign(vane([x, y, 1.4], [x + sin(a) * len, y - len * 0.02, -cos(a) * len], w, { thick: 0.72, bow: len * 0.03, square }), { kind, k: k * 1.7 + len });
  };
  const all = [];
  for (let k = 0; k < n; k++) all.push(lay(k, long[0] + ((long[1] - long[0]) * k) / max(1, n - 1), 0, wide, 'long', 0, 0.13));
  rows.forEach(([len, high, w], j) => { for (let k = 0; k < n + (j ? 1 : 0); k++) all.push(lay(k, len, high, w, j ? 'marginal' : 'covert', j ? -0.4 : 0.1, 0.62)); });
  return carveForm({ K, box: [-5, (n - 1) * gap + 6 + max(0, sin(((n - 1) / 2) * fan) * far), -3.4, 5, -far, 3], blend: 0.4, core: GOLD[1], skin: 1, shapes: all, paint: vanePaint });
};
/** The bones, in small gold feathers, a rib of lapis along the edge that meets the wind. */
const bone = (pts, r0, r1, extra = []) => () => {
  const end = pts[pts.length - 1][0];
  return carveForm({
    K, box: [-6, end + 6, -7, 7, -9, 9], shell: 0.8, blend: 2, core: GOLD[1], skin: 1.2, shapes: [path('hide', pts, r0, r1), ...extra],
    paint(q) {
      if (q.tag === 'vane') return vanePaint(q);
      if (q.tag === 'disc') return q.d > 0 ? 0 : hypot(q.x, q.z - 0.4) < 1.7 ? CARN[3] : gold(q, 0.1);
      if (q.z > r1 * 0.66) return q.d > 0.4 ? 0 : frac(q.x / 3) < 0.24 ? GOLD[4] : toneAt(LAPIS, lit(q, 0.06));
      return mail(q, 40 - q.z, q.x + 40, { size: 2.9, wide: 2.4, lip: 0.6 });
    },
  });
};
const disc = [ell('disc', [0, 2.4, 0.4], [3.1, 1.7, 3.1], { hard: true })];
const wingBone = bone([[-1, 0, 0], [8, 0.4, 0.8], [S.arm, 0, 0]], 5, 3.7);
const forearm = bone([[0, 0, 0], [10, 0.4, 0.8], [S.forearm, 0, 0]], 3.7, 3, disc);
const hand = bone([[0, 0, 0], [4, 0, 0.6], [S.hand + 2, -0.6, 0]], 3.1, 1.9, [...disc, ...[0, 1, 2].map((k) => Object.assign(vane([2 + k * 1.3, 1.6 - k * 0.7, 2.6 - k], [10 - k * 1.4, 1.4 - k * 0.7, 4.6 - k * 1.8], 1.6, { square: 0.4 }), { kind: 'covert', k }))]);
const LOTS = {
  tert: lot(5, 3.5, 0.05, [19, 24], 3.2, [[13, 1.5, 2.8], [8, 2.6, 2.4], [4.4, 3.4, 2.3]]),
  secA: lot(6, 3.4, 0.05, [28, 36], 3, [[17, 1.4, 2.7], [10.6, 2.4, 2.4], [5.6, 3.3, 2.2]]),
  priA: lot(3, 2.8, 0.1, [42, 48], 2.9, [[14.6, 1.3, 2.5]]),
  priB: lot(3, 2.4, 0.11, [53, 58], 2.8, [[15.4, 1.3, 2.4]]),
  priC: lot(3, 2, 0.12, [60, 55], 2.6, [[14.6, 1.3, 2.2]]),
};

/* ------------------------------------------------------------ the tail ------------------------------------------------------------ */

const T = S.tail;
const tail = (i, r0, r1) => () => carveEven({
  K, pivot: T[i], box: [-5, 5, T[i + 1][1] - 5, T[i][1] + 5, T[i + 1][2] - 4, T[i][2] + 5], shell: 0.6, blend: 1, core: COAT[1], skin: 1.2,
  shapes: [path('hide', [T[i], T[i].map((v, k) => (v + T[i + 1][k]) / 2 + (k === 1 ? 0.8 : 0)), T[i + 1]], r0, r1)],
  paint: (q) => coat(q, 140 - q.z, atan2(q.x, q.y - 40) * 3 + 20, 0, { size: 3.2, wide: 1.8}),
});
const brush = () => {
  const [, y, z] = T[2];
  return carveEven({
    K, pivot: T[2], box: [-7, 7, y - 9, y + 9, z - 20, z + 4], shell: 0.6, blend: 1.6, core: TUFT[1], skin: 1.2,
    shapes: [
      path('hide', [[0, y, z], [0, y - 1, z - 5]], 2.1, 1.9), hoop('ring', [0, y - 1, z - 4.6], 2.3, 1, 'z', { h: 1.4 }), ell('tuft', [0, y - 1, z - 10], [3.6, 3.8, 5]),
      ...[[0, 1.4, -10, 0, 0.36, 8.6], [2, 0, -10, 0.26, 0.1, 8.4], [1.2, -2.4, -10, 0.14, -0.3, 8], [0, -1, -13, 0, -0.06, 7]].map(([x, h, back, dx, dy, len]) => pair(horn('lock', [x, y + h, z + back], [dx, dy, -1], len, 1.9))),
    ],
    paint: (q) => (q.tag === 'ring' ? (q.d > 0 ? 0 : gold(q, 0.12)) : q.tag === 'hide' ? coat(q, 140 - q.z, q.x + 20, 0, { size: 3 }) : q.d > 0 ? 0 : toneAt(TUFT, lit(q, -0.1 + (q.shape.along ? q.shape.along(q.x, q.y, q.z) * 0.2 : 0)))),
  });
};

/* ------------------------------------------------------------ the legs ------------------------------------------------------------ */

const { fore: F, hind: H } = S;
const inner = (q) => (q.x < -1.4 ? 0.1 : 0);
const arm = () => carveForm({
  K: BIG, box: [-11, 11, -24, 14, -11, 12], shell: 0.6, blend: 3, core: COAT[1], skin: 1.7,
  shapes: [path('hide', [[0, 4, -0.6], [0, -7, 0.6], [0, -F.upper, 0]], 7.6, 4.3, { flat: 0.82 }), ell('hide', [0.8, -1, 1.6], [5.8, 9.6, 7.6]), ell('hide', [0.4, -9, -2.4], [4, 6, 4.4])],
  paint: (q) => coat(q, 60 - q.y - q.z * 0.2, atan2(q.x, q.z) * 7 + 40, inner(q)),
});
const shin = () => carveForm({
  K: 1.4, box: [-6, 6, -F.lower - 3, 5, -7, 7], shell: 1.4, blend: 2, core: COAT[1], skin: 1.3,
  shapes: [path('hide', [[0, 0.6, -0.4], [0, -F.lower * 0.45, 0], [0, -F.lower, 0]], 4.6, 3.5), ell('hide', [0.2, -4, -1.2], [4, 5.6, 4])],
  paint(q) {
    const v = q.y + F.lower - 5;
    if (abs(v) < 3.1) return cuff(q, v, 3.1, atan2(q.x, q.z) * 2.5 + 9);
    return coat(q, 60 - q.y, atan2(q.x, q.z) * 4.4 + 40, inner(q), { size: 3.4, wide: 1.9});
  },
});
/** A lion's paw, broad and round. `y0` is where the ground is. */
const PADS = [[-3.9, 5.6], [-1.35, 7.2], [1.35, 7.2], [3.9, 5.6]];
const pad = (y0, g) => [ell('hide', [0, y0 + 3.2, 1.4], [5.2 * g, 3.6, 5.6]), ...PADS.map(([x, z]) => ell('toe', [x * g, y0 + 2.5, z * g], [1.9 * g, 2.5, 3.1]))];
const padPaint = (y0) => (q) => (q.y < y0 || q.d > 0 ? 0 : q.y < y0 + 0.9 && q.ny < -0.3 ? TUFT[1] : q.crease > 0.74 && q.z > 5.4 ? COAT[0] : q.tag === 'claw' ? gold(q, 0.1) : flat(q, q.z > 6.6 ? CREAM : COAT, 0.12));
const paw = () => carveForm({
  K: 1.5, box: [-7.6, 7.6, -F.sole, 5, -6, 12.4], blend: 1.8, core: COAT[1], skin: 1, shapes: [path('hide', [[0, 0.6, 0], [0, -2, 0.6]], 3.7, 4.2), ...pad(-F.sole, 1.12)], paint: padPaint(-F.sole),
});
/** The gold on her claws, out of the paw as far as they go. */
const claws = () => carveForm({
  K: 1.8, pivot: F.claws, box: [-7, 7, -F.sole - 0.4, 0.6, 5.6, 18], core: GOLD[1], skin: 0.8,
  shapes: PADS.map(([x, z]) => path('claw', [[x * 1.12, -2.6, z * 1.12 + 1.4], [x * 1.16, -2.1, z * 1.12 + 4.2], [x * 1.2, -3.2, z * 1.12 + 6.6], [x * 1.2, -4.6, z * 1.12 + 7.4]], 1.05, 0.36, { hard: true })),
  paint: (q) => (q.d > 0 || q.y < -F.sole ? 0 : q.shape.along(q.x, q.y, q.z) < 0.12 ? GOLD[1] : gold(q, 0.12 + q.shape.along(q.x, q.y, q.z) * 0.14)),
});
/** Her name, in its ring, on the outside of each haunch. */
const NAME = { y: 2.6, z: -1, w: 3.4, h: 7.4 };
const thigh = () => carveForm({
  K: 1.3, box: [-12, 12, -24, 17, -14, 14], shell: 0.6, blend: 3.4, core: COAT[1], skin: 1.7,
  shapes: [path('hide', [[0, 3, -0.4], [0.4, -6, 2], [0, -H.upper, 0]], 11.6, 5.2, { flat: 0.66 }), ell('hide', [0.6, 1, -1.6], [6.8, 11, 9.6])],
  paint(q) {
    if (q.nx > 0.45) {
      const [u, v] = [q.z - NAME.z, q.y - NAME.y];
      const ring = hypot(u / NAME.w, max(0, abs(v) - NAME.h + NAME.w) / NAME.w);
      if (ring < 1.16) return q.d > (ring > 0.86 ? 0.4 : 0) ? 0 : ring > 0.86 ? GOLD[4] : glyph(u * 0.74, v * 0.74 + 9, 21) ? LAPIS[2] : GOLD[ring > 0.7 ? 1 : 2];
      if (abs(v + NAME.h + 1.6) < 0.7 && abs(u) < 3) return q.d > 0.4 ? 0 : GOLD[4];
    }
    return coat(q, 60 - q.y - q.z * 0.3, atan2(q.x, q.z) * 7 + 40, inner(q));
  },
});
const shank = () => carveForm({
  K, box: [-7, 7, -H.lower - 4, 6, -8, 8], shell: 0.6, blend: 2.4, core: COAT[1], skin: 1.3,
  shapes: [path('hide', [[0, 0, 0], [0, -H.lower * 0.45, -0.9], [0, -H.lower, 0]], 5.8, 3.3, { flat: 0.84 })],
  paint: (q) => coat(q, 60 - q.y, atan2(q.x, q.z) * 4.4 + 40, inner(q), { size: 3.6, wide: 2}),
});
const hock = () => carveForm({
  K, box: [-6, 6, H.toes[1] - 4, 5, -6.4, 9.6], shell: 1.4, blend: 1.6, core: COAT[1], skin: 1.2,
  shapes: [path('hide', [[0, 0, 0], [0, H.toes[1] * 0.5, 1.5], [0, H.toes[1] + 1.4, H.toes[2] - 0.3]], 3.3, 3, { flat: 0.92 }), ell('hide', [0, 0.4, -2], [2.2, 2.4, 2.2])],
  paint(q) {
    const v = q.y + 5.4 + (q.z - 1.4) * 0.24;
    if (abs(v) < 2.7) return cuff(q, v, 2.7, atan2(q.x, q.z - 1.4) * 2.5 + 9);
    return coat(q, 60 - q.y, atan2(q.x, q.z) * 3.4 + 40, inner(q), { size: 2.8, wide: 1.6});
  },
});
const foot = () => carveForm({
  K: 1.5, box: [-7, 7, -H.pad - 0.4, 6, -6, 14], blend: 1.8, core: COAT[1], skin: 1,
  shapes: [...pad(-H.pad, 1), ell('hide', [0, 0.6, 0.4], [3.6, 3.4, 4]), ...PADS.map(([x, z]) => path('claw', [[x, -0.4, z + 2.2], [x, -0.4, z + 3.9], [x, -2, z + 4.8]], 0.8, 0.36, { hard: true }))], paint: padPaint(-H.pad),
});

/* ------------------------------------------------------------ what comes down ------------------------------------------------------------ */

/** An obelisk of pale stone with the question cut in all four sides of it, capped in gold. */
export const TALL = 46;
const obelisk = () => carveForm({
  K: 1.1, box: [-9, 9, -1, TALL + 1, -9, 9], core: STONE[1], skin: 1.2,
  shapes: [
    { tag: 'stone', hard: true, d: (x, y, z) => { const w = y > TALL - 9 ? ((TALL - y) / 9) * 4.7 : 7 - (y / (TALL - 9)) * 2.3; return max(abs(x) - w, abs(z) - w, -y, y - TALL); } },
    { tag: 'foot', hard: true, d: (x, y, z) => max(abs(x) - 8.2, abs(z) - 8.2, -y, y - 3 + max(0, max(abs(x), abs(z)) - 7) * 0.8) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'foot') return gold(q, -0.04);
    if (q.y > TALL - 9.6) return q.y < TALL - 8.4 ? GOLD[1] : toneAt(GOLD, clamp01(0.66 + q.nz * 0.2 + q.ny * 0.1));
    const u = abs(q.nz) > 0.6 ? q.x : q.z;
    const w = 7 - (q.y / (TALL - 9)) * 2.3;
    if (abs(q.ny) < 0.6 && abs(u) < 2.4 && q.y > 5 && glyph(u * 0.7, q.y * 0.62, abs(q.nz) > 0.6 ? 31 : 32)) return SUNLIT[1];
    if (abs(abs(u) - 3.4) < 0.5) return STONE[0];
    return toneAt(STONE, clamp01(0.5 + q.nz * 0.12 + (abs(u) > w - 0.9 ? 0.2 : 0) + (vnoise(q.x * 0.3, q.y * 0.2, q.z * 0.3, 605) - 0.5) * 0.5));
  },
});

let form = null;
export function sphinxForm() {
  return (form ||= joinForms([], 0.05, [
    ['body', body], ['rump', rump], ['neck', neck], ['head', head], ['jaw', jaw], ['lidL', lid, { twin: 'lidR' }], ['cobra', cobra], ['snake', snake],
    ['lappetL', lappet, { twin: 'lappetR' }], ['braid', braid], ['scarab', scarab], ['sun', sun], ['rays', rays],
    ['boneL', wingBone, { twin: 'boneR' }], ['forearmL', forearm, { twin: 'forearmR' }], ['handL', hand, { twin: 'handR' }],
    ...Object.entries(LOTS).map(([id, make]) => [`${id}L`, make, { twin: `${id}R` }]),
    ['tailA', tail(0, 3.6, 2.6)], ['tailB', tail(1, 2.6, 2)], ['brush', brush],
    ['armL', arm, { twin: 'armR' }], ['shinL', shin, { twin: 'shinR' }], ['pawL', paw, { twin: 'pawR' }], ['clawsL', claws, { twin: 'clawsR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['hockL', hock, { twin: 'hockR' }], ['footL', foot, { twin: 'footR' }],
    ['obelisk', obelisk],
  ]));
}
