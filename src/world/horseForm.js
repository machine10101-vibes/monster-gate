import { mix, shade, clamp } from '../engine/voxel.js';
import { GLOW as LIT } from '../entities/piratePaint.js';
import { carveForm, carveEven, ell, path, hoop, slab, loft, table, pair, joinSteps, plates, toneAt, vnoise } from '../entities/giantForm.js';
import { CREST, GLOW } from './horseCrests.js';
import { REGALIA } from './horseRegalia.js';

/**
 * The riding horses' sculpt: a bay in riding tack, and the big stallion in barding that the alpha and the token
 * warhorses share (horseModels.js has their palettes, rig and gaits).
 *
 * A horse is carved joint by joint with the form kit (giantForm.js): muscles are simple shapes blended where they
 * meet, and everything worn over them (blanket, straps, plate) is painted a little outside their skin, so it stands
 * proud by its own thickness. Each piece has its own grain: the head and the tack are carved finest, the smooth
 * barrel coarsest. The neck and the head are carved square to themselves and then turned into place, so a strap,
 * a blaze or a lame runs straight along them instead of in steps.
 *
 * Design units are centimetres: +z forward, +y up, x > 0 the horse's left, hooves on y = 0, the saddle's seat over z = 0.
 * Only the left legs and ear are carved; the right ones are their mirror.
 */

/* ------------------------------------------------------------ anatomy ------------------------------------------------------------ */

/**
 * How much higher the body stands on its legs than it is carved: everything above the elbow and the hip is carved as if the
 * ground were this far below y = 0, and the legs are that much longer.
 */
export const RISE = 5;
/** Behind the saddle the trunk is carved long and drawn in by this much, so plates and cloth are drawn in with it. */
const SHORT = 0.9;
const LOIN = -26;
const drawnOut = (z) => (z < LOIN ? LOIN + (z - LOIN) / SHORT : z);

/** Where each piece of a leg hangs as the horse stands, from the ground up. */
const FORE = { blade: [12, 143, 34], elbow: [14.5, 102, 46.5], knee: [13, 55.5, 48.6], fetlock: [13, 20, 48.4], coffin: [13, 7.6, 55] };
const HIND = { hip: [15.5, 122, -58], stifle: [16.6, 97, -46], hock: [15.6, 60, -82], fetlock: [15.5, 21, -80.8], coffin: [15.5, 7.6, -74.2] };
/** ... and where that joint is in what it was carved as. */
const CARVED = {
  legF: [14.5, 97, 46.5], lowF: [13, 53, 48.6], footF: [13, 19, 48.4], hoofF: [13, 7.6, 55],
  legB: HIND.hip, gasB: HIND.stifle, lowB: [15.6, 57, -84.3], footB: [15.5, 19, -82.8], hoofB: [15.5, 7.6, -76.2],
};

/** The saddle: seat height at z = 0 and where each stirrup's tread hangs (x is the left one; mirrored). */
export const SEAT = { y: 152.5, z: 0 };
export const STIRRUP = { x: 26.5, y: 87, z: 11 };

/** The second medallion, on top of the croup where a rider behind sees it: its centre (cm) and its size beside the chest's. */
export const CROUP = { z: -57, scale: 0.86 };

/**
 * A frame a part is carved in, square to itself: its origin, and how far it is pitched about x to stand in the horse.
 * `to` takes a point of the horse into it, `from` brings one back, `up` is how far a facing there looks at the sky.
 */
function frame(o, cos, sin) {
  return {
    cos, sin,
    angle: Math.atan2(sin, cos),
    to: ([x, y, z]) => [x, (y - o[1]) * cos + (z - o[2]) * sin, (z - o[2]) * cos - (y - o[1]) * sin],
    from: ([x, y, z]) => [x, o[1] + y * cos - z * sin, o[2] + y * sin + z * cos],
    up: (q) => q.ny * cos - q.nz * sin,
  };
}
const len = Math.hypot(46, 41);
/** The head's frame: from the poll, z runs down the face to the muzzle and y out of the forehead. */
const HEAD = frame([0, 182, 100], 41 / len, 46 / len);
const nlen = Math.hypot(42, 45);
/** The neck's: from its root, z runs up to the poll and y out of the crest. */
const NECK = frame([0, 130, 50], 45 / nlen, -42 / nlen);
/** From the neck's root to the poll it goes this way, (y, z), and is this long: a bend of the neck runs along it. */
const reach = [180 - 136, 99 - 50];
export const SPINE = { long: Math.hypot(...reach), y: reach[0] / Math.hypot(...reach), z: reach[1] / Math.hypot(...reach) };
/** Where the back gives, behind the saddle: the croup, the hind legs and the tail turn about it. */
export const GIVE = [0, 126, -30];
/** Where the tail's joints are in what it was carved as. */
const DOCK = [[146, -90], [130, -104], [107, -112.5], [84, -115.5], [60, -115]];
const TAILS = ['tail', 'tail2', 'tail3', 'tail4', 'tail5'];
const LEVEL = { cos: 1, sin: 0 };
/** Where a rein is buckled on, in horse space (x is the left one). */
export const BIT = HEAD.from([7.4, -6.5, 53.5]);
/** ... and where it breathes out. */
export const NOSE = HEAD.from([0, 0, 58]);

/** The joints, parent first; the saddle and the medallions' drums are part of the body's. A joint with no piece of its own only carries others. */
export const SPEC = [
  { id: 'body', parent: null, pivot: [0, 118, -8] },
  { id: 'croup', parent: 'body', pivot: GIVE },
  // The loose cloth of a warhorse, hung under the plates over the quarters and under the breastplate.
  { id: 'capeL', parent: 'croup', pivot: [22, 108, -56] },
  { id: 'capeR', parent: 'croup', pivot: [-22, 108, -56] },
  { id: 'bib', parent: 'body', pivot: [0, 97, 46] },
  // What a token warhorse has over its quarters (horseRegalia.js).
  { id: 'wingL', parent: 'croup', pivot: [18, 141, -56] },
  { id: 'wingR', parent: 'croup', pivot: [-18, 141, -56] },
  { id: 'neck', parent: 'body', pivot: [0, 136, 50] },
  { id: 'mane', parent: 'neck', pivot: [0, 136, 50] },
  { id: 'head', parent: 'neck', pivot: [0, 180, 99] },
  { id: 'jaw', parent: 'head', pivot: HEAD.from([0, -4, 10]) },
  { id: 'lock', parent: 'head', pivot: HEAD.from([0, 6.4, -2]) },
  { id: 'earL', parent: 'head', pivot: [5.2, 188, 101] },
  { id: 'earR', parent: 'head', pivot: [-5.2, 188, 101] },
  ...[1, -1].flatMap((s) => {
    const n = s > 0 ? 'L' : 'R';
    const at = ([x, y, z]) => [s * x, y - RISE, z];
    const lid = HEAD.from([8.6, 4.8, 16.6]);
    return [
      { id: `lid${n}`, parent: 'head', pivot: [s * lid[0], lid[1], lid[2]] },
      { id: `stir${n}`, parent: 'body', pivot: [s * 19, 139, 9] },
      { id: `bladeF${n}`, parent: 'body', pivot: at(FORE.blade) },
      { id: `legF${n}`, parent: `bladeF${n}`, pivot: at(FORE.elbow) },
      { id: `lowF${n}`, parent: `legF${n}`, pivot: at(FORE.knee) },
      { id: `footF${n}`, parent: `lowF${n}`, pivot: at(FORE.fetlock) },
      { id: `hoofF${n}`, parent: `footF${n}`, pivot: at(FORE.coffin) },
      { id: `legB${n}`, parent: 'croup', pivot: at(HIND.hip) },
      { id: `gasB${n}`, parent: `legB${n}`, pivot: at(HIND.stifle) },
      { id: `lowB${n}`, parent: `gasB${n}`, pivot: at(HIND.hock) },
      { id: `footB${n}`, parent: `lowB${n}`, pivot: at(HIND.fetlock) },
      { id: `hoofB${n}`, parent: `footB${n}`, pivot: at(HIND.coffin) },
    ];
  }),
  ...TAILS.map((id, i) => ({ id, parent: i ? TAILS[i - 1] : 'croup', pivot: [0, DOCK[i][0], DOCK[i][1] + 6.4] })),
];

const pivotOf = (id) => SPEC.find((p) => p.id === id).pivot;

/* ------------------------------------------------------------ shapes ------------------------------------------------------------ */

const { PI } = Math;
const frac = (v) => v - Math.floor(v);
/** 0 at a whole number, 1 halfway between two. */
const tri = (v) => 1 - Math.abs(frac(v) * 2 - 1);
const h1 = (i, s) => frac(Math.sin(i * 127.1 + s * 311.7) * 43758.5453);

/** Body cross-sections along z: [z, top, bottom, half width, squareness]. */
const BODY = table([
  [-101, 128, 121, 4, 2.0],
  [-98, 137, 108, 13, 2.1],
  [-91, 145, 99, 20, 2.2],
  [-81, 150.5, 95, 24.5, 2.25],
  [-69, 153, 98, 26.5, 2.25],
  [-58, 152.6, 99, 26, 2.3],
  [-46, 150, 96.5, 25.4, 2.4],
  [-32, 147, 90.5, 26.6, 2.5],
  [-16, 145.4, 84.5, 28.2, 2.5],
  [0, 145, 80.5, 28.5, 2.5],
  [16, 146.4, 78.5, 27.5, 2.4],
  [30, 148.4, 80, 25.5, 2.3],
  [44, 146.5, 83, 23.5, 2.2],
  [56, 142, 86, 22, 2.2],
  [66, 134, 90, 18.5, 2.1],
  [73, 124, 96, 12.5, 2.0],
  [76, 113, 105, 5, 2.0],
]);
/** The barrel, a rounded box at each z, narrower toward the spine. */
const barrel = {
  tag: 'coat', hard: false,
  d(x, y, z) {
    const [a, b, f] = BODY.at(z);
    const g = (j) => a[j] + (b[j] - a[j]) * f;
    const top = g(1);
    const bot = g(2);
    const hh = (top - bot) / 2;
    const v = y - (top + bot) / 2;
    const dy = clamp(v / hh, -1.4, 1.4);
    const w = g(3) * (dy > 0 ? 1 - 0.3 * Math.min(1, dy * dy) : 1 - 0.08 * Math.min(1, dy * dy));
    const n = g(4);
    const k = ((Math.abs(x) / w) ** n + Math.abs(v / hh) ** n) ** (1 / n);
    const r = Math.sqrt(x * x + v * v);
    let d = k < 1e-4 ? -Math.min(w, hh) : r * (1 - 1 / k);
    const slope = Math.max(Math.abs(b[3] - a[3]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])) * 2;
    d /= Math.sqrt(1 + slope * slope);
    const past = Math.max(BODY.from - z, z - BODY.to);
    return past <= 0 ? d : d > 0 ? Math.sqrt(d * d + past * past) : Math.max(d, past);
  },
};
/** The trunk's muscles over the barrel: withers, shoulder and upper arm, breast, point of the hip, haunch, buttock. */
const TRUNK = [
  barrel,
  path('coat', [[0, 146, 44], [0, 147.6, 28], [0, 143.5, 6]], 4.6, 3),
  path('coat', [[0, 121, 47], [0, 137, 61]], 17, 12.5),
  ...[
    ell('coat', [15.6, 119, 48], [8.8, 25, 11.5], { rot: [-0.42, 0, 0] }), // the shoulder blade and what lies over it
    ell('coat', [16.8, 103, 39], [7.6, 10.5, 9.5]), // the thick of the upper arm
    ell('coat', [8.8, 107, 62.5], [8.6, 13, 11.5]), // the breast
    ell('coat', [18, 139, -42], [6.2, 4.6, 7.4]), // the point of the hip
    ell('coat', [13.4, 130, -62], [12.4, 19, 18]), // the rump
    ell('coat', [14.6, 118, -78], [11.4, 22, 15], { rot: [0.2, 0, 0] }), // down to the back of the thigh
    ell('coat', [15, 106, -56], [9, 14, 13]), // ... and to the stifle
    ell('coat', [9, 124, -91], [8.4, 14, 8.6]),
  ].map(pair),
];
/** The trunk's skin: how far out along (dx, dz) from a point inside it the skin is (its own blend, near enough). */
function skinFrom([x, y, z], [dx, dy, dz]) {
  let s = 0;
  while (s < 90) {
    let d = 1e9;
    for (const m of TRUNK) d = Math.min(d, m.d(x + dx * s, y + dy * s, z + dz * s));
    if (d > -0.05) return s;
    s += Math.max(0.1, -d * 0.7);
  }
  return s;
}

/**
 * The lines between one muscle and the next, down the side of the trunk, each as (y, z): where the coat dips and is darker.
 * The last number is how deep.
 */
const LINES = [
  [[[140, 27], [126, 31], [111, 26], [98, 32]], 0.2], // behind the shoulder and the upper arm
  [[[139, 47], [124, 57], [111, 60]], 0.13], // before the blade
  [[[137, 38], [124, 45], [113, 52]], 0.07], // down the middle of it
  [[[99, 30], [92, 44], [94, 55]], 0.12],
  [[[122, -39], [111, -40], [100, -34]], 0.1], // the fold of the flank
  [[[140, -50], [126, -63], [106, -68], [98, -66]], 0.12],
  [[[147, -80], [130, -86], [110, -84]], 0.11], // between the two at the back of the thigh
  ...[-3, -9.5, -16, -22.5, -29].map((z) => [[[128, z + 3], [112, z + 1], [101, z - 4]], 0.06]), // ribs
].map(([pts, deep]) => ({ deep, d: path('', pts.map(([y, z]) => [0, y, z]), 0, 0).d }));
/** How much darker the coat is there for those. */
const lineAt = (y, z) => {
  let o = 0;
  for (const l of LINES) {
    const d = l.d(0, y, z);
    if (d < 4) o = Math.max(o, l.deep * (1 - (d / 4) ** 1.4));
  }
  return o;
};

/** A lock of hair through `pts`, `r` thick, thinning to a point; `k` numbers it for its colour. */
const lock = (pts, r, k, tip = 0.35, pow = 2) => Object.assign(path('hair', pts, r, tip, { hard: true, pow }), { k });

/** A hoof: a horn wall flaring to the ground, its heels lower than its toe. */
function hoof(cx, cz) {
  return {
    tag: 'hoof', hard: true,
    d(x, y, z) {
      const t = clamp(y / 9.6, 0, 1);
      const back = cz + (1 - t) * 1.6 - z;
      const d = Math.sqrt((x - cx) ** 2 + (back / 1.1) ** 2) - (6.5 - t * 1.5);
      return Math.max(d * 0.95, y - 9.6 + Math.max(0, back - 1) * 0.55, -0.2 - y);
    },
  };
}

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const lit = (c) => (c & GLOW ? (c & 0xffffff) | LIT : c);

/** Everything a look's painters need, worked out once: its ramps and the finishes that several pieces share. */
function finishes(look) {
  const { alpha, C, T } = look;
  const COAT = [mix(C.coatDeep, C.coatLo, 0.45), C.coatLo, mix(C.coatLo, C.coat, 0.5), C.coat, mix(C.coat, C.coatHi, 0.45), C.coatHi, mix(C.coatHi, C.sheen ?? (alpha ? 0x8a93a8 : 0xd99a68), 0.42)];
  const POINT = [C.pointLo, C.point, mix(C.point, C.pointHi, 0.5), C.pointHi, mix(C.pointHi, C.coatHi, 0.3)];
  const LEATHER = [T.leatherDeep, T.leatherLo, mix(T.leatherLo, T.leather, 0.5), T.leather, mix(T.leather, T.leatherHi, 0.6), T.leatherHi];
  // (A token coat keeps its bright colour for whole locks, so its plain ones stay near the mane's own.)
  const pale = C.strandAt || C.streak != null ? 0.35 : 1;
  const HAIR = [shade(C.mane, 0.62), C.mane, mix(C.mane, C.maneHi, 0.3 * pale), mix(C.mane, C.maneHi, 0.62 * pale), mix(C.mane, C.maneHi, pale)];
  const CLOTH = [shade(T.clothLo, 0.8), T.clothLo, mix(T.clothLo, T.cloth, 0.5), T.cloth, mix(T.cloth, T.clothHi, 0.5), T.clothHi];
  const BRASS = [shade(T.brassLo, 0.75), T.brassLo, mix(T.brassLo, T.brass, 0.6), T.brass, mix(T.brass, T.brassHi, 0.5), T.brassHi];
  const IRON = [T.steelLo, T.steel, mix(T.steel, T.steelHi, 0.5), T.steelHi];
  // How rare a bright lock is: a token coat has more of them than the bay's or the alpha's.
  const streak = C.streak == null ? 0.9 : C.streak - 0.04;
  const F = { alpha, C, T, POINT, LEATHER, R: REGALIA[look.id] ?? {} };
  // A dappled coat: paler rounds in a darker net, over the barrel, the quarters and the neck.
  const spots = C.dapple ? plates(7.4, 31) : null;
  const dappled = (q) => { const p = spots(q.x, q.y, q.z); return p.edge > 1.5 ? C.dapple * Math.min(1, (p.edge - 1.5) / 1.4) : -C.dapple * 0.8; };
  /** The coat's tone at a point: lit from above, softly dark where two muscles meet, in broad soft patches. */
  const lum = (C.coat >> 16) * 0.3 + ((C.coat >> 8) & 255) * 0.59 + (C.coat & 255) * 0.11;
  // A dark coat shows its muscles by its shine, so its tones are spread wider.
  const [mid, lift] = lum < 90 && alpha ? [0.56, 0.4] : [0.5, 0.27];
  F.coatTone = (q, up, o = 0) => mid + up * lift + q.nz * 0.05 - q.crease * 0.08 + (vnoise(q.x / 15, q.y / 15, q.z / 15, 11) - 0.5) * 0.15 + o + (spots ? dappled(q) : 0);
  // A night coat: here and there a star in it.
  const night = C.stars ? (q) => {
    const [i, j, k] = [q.x, q.y, q.z].map((v) => Math.floor(v / 6.5));
    const n = i * 7 + j * 57 + k * 113;
    if (h1(n, 81) > C.stars) return 0;
    const r = Math.hypot(...[q.x - i * 6.5, q.y - j * 6.5, q.z - k * 6.5].map((v, a) => v - 2 - h1(n, 82 + a) * 2.5));
    return r < 0.75 + h1(n, 86) * 0.55 ? C.starAt(h1(n, 87)) : 0;
  } : null;
  F.coat = (q, up, o) => lit((night && night(q)) || toneAt(COAT, clamp(F.coatTone(q, up, o), 0, 1)));
  F.point = (q, up, o = 0) => toneAt(POINT, clamp(0.4 + up * 0.3 - q.crease * 0.1 + (vnoise(q.x / 7, q.y / 9, q.z / 7, 14) - 0.5) * 0.35 + o, 0, 1));
  F.leather = (up, o = 0) => toneAt(LEATHER, clamp(0.5 + up * 0.32 + o, 0, 1));
  F.brass = (up, o = 0) => toneAt(BRASS, clamp(0.56 + up * 0.4 + o, 0, 1));
  F.iron = (up, o = 0) => toneAt(IRON, clamp(0.5 + up * 0.42 + o, 0, 1));
  F.cloth = (q, up, o = 0) => {
    const v = clamp(0.5 + up * 0.26 + o, 0, 1);
    return T.clothAt ? shade(T.clothAt(q.x, q.y, q.z, 1), 0.72 + Math.round(v * 5) * 0.12) : toneAt(CLOTH, v);
  };
  /** Plate: blued steel (or a token's own enamel at that point), brightest where it faces the light. */
  F.steel = (x, y, z, tone) => {
    if (T.steelAt) return T.steelAt(tone, x, y, z);
    const v = Math.round(clamp(tone, 0, 1) * 6) / 6;
    return v < 0.5 ? mix(T.steelDeep, T.steel, v * 2) : mix(T.steel, T.steelHi, (v - 0.5) * 2);
  };
  F.trim = (x, y, z, hi) => (T.trimAt ? T.trimAt(x, y, z, hi) : hi ? T.trim2 : T.trim);
  F.gem = T.gem ?? T.clothHi;
  /**
   * Hair: each lock its own shade, combed in strands along its length, paler toward the tip. `at` is where the lock is
   * on the horse, for the coats whose bright locks run through a token's colours.
   */
  F.hair = (q, on = LEVEL, z = q.z) => {
    const s = q.shape;
    // How far it faces the sky, from this one lock: asking the whole head of hair costs many times more.
    const up = (s.d(q.x, q.y + 0.4 * on.cos, q.z - 0.4 * on.sin) - s.d(q.x, q.y, q.z)) / 0.4;
    const t = s.along(q.x, q.y, q.z);
    const own = h1(s.k, 52);
    const comb = vnoise(q.x * 0.9 + s.k * 7, t * 1.6, q.z * 0.5, 53);
    if (C.hairAt) return lit(C.hairAt(t, own, comb, up));
    if (own > streak) return shade((C.strandAt ? C.strandAt(q.x, q.y, z) : C.maneHi) & 0xffffff, comb > 0.62 ? 1.12 : comb > 0.36 ? 0.92 : 0.7);
    return toneAt(HAIR, clamp(0.34 + up * 0.24 + (own - 0.5) * 0.3 + (comb - 0.5) * 0.8 + t * 0.14, 0, 0.99));
  };
  return F;
}

/**
 * One plate of armour at a point: `e` is how far inside its edge that is and `run` how far along the edge (null leaves
 * out the rivets). Plates that lap are `deep` from lip to lip, `lap` is how far above its lower lip the point is, and each
 * stands out from under the one above it. `flute` 0..1 is where the point is between one groove hammered into it and the next.
 * Returns its colour, or 0 outside the plate.
 */
function plateAt(F, q, up, th, e, run, { tone = 0, lap = null, deep = 9, flute = null } = {}) {
  const { T } = F;
  const [x, y, z] = [q.gx ?? q.x, q.gy ?? q.y, q.gz ?? q.z];
  if (T.relief) flute = null;
  const down = lap == null ? 0 : lap / deep;
  const t = (lap == null ? th : th + 1.3 * (1 - down)) - (flute != null && flute < 0.2 && e > 2.4 ? 0.9 : 0);
  if (e <= 0 || q.d > t - (e < 0.7 ? 0.8 : 0)) return 0;
  const proud = q.d > t - 1.15;
  if (e < 2.1) return F.trim(x, y, z, proud && e > 0.7);
  if (e < 3.1) return T.steelDeep;
  if (run != null && e > 4 && e < 5.4 && frac(run / 7.6) < 0.17) return T.brassHi;
  // The lip catches the light; under it the next plate is in its shadow.
  if (lap != null && lap < 1.1) return F.steel(x, y, z, 0.8 + up * 0.2);
  if (lap != null && deep - lap < 1.6) return T.steelDeep;
  const ridge = flute == null ? 0 : flute < 0.2 ? -0.26 : (flute - 0.6) * 0.34;
  return F.steel(x, y, z, 0.42 + up * 0.36 + tone + ridge - down * 0.2 + (T.relief ? T.relief(x, y, z) : 0));
}

/* ------------------------------------------------------------ trunk ------------------------------------------------------------ */

/** The breastplate's lower edge, which sweeps up toward each side. */
const peytralLow = (a) => 92.5 + (a / 26) ** 2 * 7;
/** How far inside it a point is: cut away under the neck, its back edge raked with the shoulder. */
const inPeytral = (x, y, z) => {
  const a = Math.abs(x);
  return Math.min(z - 50.5 + (a / 26) ** 2 * 12 - (y - 116) * 0.2, y - peytralLow(a), (a < 15 ? 125 + a * 0.83 : 137.5 - (a - 15) * 0.62) - y);
};
/** ... and inside the plates over the quarters, which leave the tail its place. */
const inCrupper = (x, y, z) => Math.min(-26 - z, y - 106, Math.max(Math.abs(x) - 7.5, z + 84, 127 - y));
/** The roundel on each quarter, clear of the moving thigh: a sun on the alpha, the token's mark on a token warhorse. */
const ROUNDEL = { y: 125, z: -46, r: 11.6 };

/** The barding over the trunk at a point, or 0 where there is none. */
function bardingAt(F, q, up) {
  const { T } = F;
  const { x, y, z, d } = q;
  const a = Math.abs(x);
  const pe = inPeytral(x, y, z);
  if (pe > 0 && d < 4.2) {
    // A keeled plate at the centre, and lames that sweep up over each shoulder, grooved from the breast outward.
    if (a < 11.5) {
      if (a < 1 && pe > 2.1) return d < 3.8 ? F.steel(x, y, z, 1) : 0;
      return plateAt(F, q, up, 3 - a * 0.05, Math.min(pe, y > 121 ? 9 : 12.3 - a), y + a, { tone: 0.12 - a * 0.012, flute: tri((a + (y - 92) * 0.14) / 5.6) });
    }
    return plateAt(F, q, up, 1.9, pe, z, { tone: 0.08, lap: frac((y + (z - 42) * 0.46) / 9.6) * 9.6, deep: 9.6 });
  }
  const cr = inCrupper(x, y, z);
  if (cr > 0 && d < 4.2) {
    const [u, v] = [(z - ROUNDEL.z) * SHORT, y - ROUNDEL.y];
    const r = Math.hypot(u, v);
    if (a > 14 && r < ROUNDEL.r + 2.6) {
      if (d > 3.8 - (r > ROUNDEL.r + 1.8 ? 0.8 : 0)) return 0;
      if (r > ROUNDEL.r) return F.trim(x, y, z, d > 2.2 && r < ROUNDEL.r + 1.8);
      if (T.motif) return T.motif(u * 0.88, v * 0.88) ?? F.steel(x, y, z, 0.16);
      const ray = tri((Math.atan2(v, u) / Math.PI) * 6);
      if (r < 3) return T.brassHi;
      if (r < 3.9) return T.brassLo;
      return r < 5 + ray * 5.6 ? (ray > 0.72 ? T.brassHi : T.brass) : T.steelDeep;
    }
    // Down the middle a keel, edged; from it the grooves run down over each side.
    if (cr > 2.1 && a < 3.2) return d > (a < 1.1 ? 4 : 3) ? 0 : a < 1.1 ? F.steel(x, y, z, 1) : F.trim(x, y, z, false);
    const n = (-26 - z) / 19.5 + 0.02 - a * 0.004;
    const last = n > 2.95;
    return plateAt(F, q, up, 1.9, cr, z < -84 ? null : y + a * 0.7, { tone: 0.1, lap: last ? 9 : (1 - frac(n)) * 19.5, deep: 19.5, flute: tri((T.swept ? y + (z + 60) * 0.1 : z + (y - 126) * 0.18) / 6.5) });
  }
  return 0;
}

/* ------------------------------------------------------------ cloth ------------------------------------------------------------ */

/** Cloth is dagged: cut into points at its hem, `wide` from one to the next, and how far down each is. */
const dag = (u, wide, deep) => (1 - tri(u / wide)) ** 0.8 * deep;
const DAG = 13.4;
const capeHem = (z) => 74 + dag(z + 26, DAG, 9);
/** How far out the skin is where it hangs from, along the quarters and round the breast. */
const CAPE = table(Array.from({ length: 17 }, (_, i) => {
  const z = -94 + i * 4.25;
  return [z, skinFrom([0, 107, z], [1, 0, 0]) + 1.6];
}));
const BIB = { z: 44, y: 98 };
const breast = table(Array.from({ length: 21 }, (_, i) => {
  const a = (i / 20) * 1.75;
  return [a, skinFrom([0, BIB.y - 3, BIB.z], [Math.sin(a), 0, Math.cos(a)]) + 1.4];
}));
const cape = {
  tag: 'cape', hard: true,
  d(x, y, z) {
    const [a, b, f] = CAPE.at(z);
    const slope = (b[1] - a[1]) * 2;
    const drop = clamp((109 - y) / 34, 0, 1);
    // Folds that begin where it is hung and deepen on the way down.
    const hang = a[1] + (b[1] - a[1]) * f + Math.sin(z * 0.94) * 1.5 * drop + drop * 2.6;
    return Math.max(Math.abs(Math.abs(x) - hang) / Math.sqrt(1 + slope * slope) - 0.95, capeHem(z) - y, y - 109, -93 - z, z + 27.4);
  },
};
const bib = {
  tag: 'bib', hard: true,
  d(x, y, z) {
    const a = Math.abs(Math.atan2(x, z - BIB.z));
    const [p, n, f] = breast.at(a);
    const drop = clamp((BIB.y - y) / 24, 0, 1);
    const hang = p[1] + (n[1] - p[1]) * f + Math.sin(a * 15) * 1.1 * drop + drop * 2.4;
    return Math.max(Math.abs(Math.hypot(x, z - BIB.z) - hang) * 0.9 - 0.95, bibHem(a) - y, y - peytralLow(Math.min(26, Math.abs(x))) - 1.5, (a - 1.6) * 20);
  },
};
const bibHem = (a) => 74 + a * 4.6 + dag(a, 0.524, 8);
/** The cloth itself at a point `low` over the hem and `side` from the middle of a point of it, `fold` 0 in the depth of a fold. */
function clothPaint(F, q, low, side, fold, braid = true) {
  const { T } = F;
  const { x, z } = q;
  if (low < 2) return frac((x + z) * 0.5) < 0.5 ? T.fringe ?? T.trim : T.fringe2 ?? T.trim2;
  if (low < 3) return T.clothLo;
  if (low < 4.6) return T.trim;
  // A stone set in each point, in a diamond of braid.
  const dia = Math.hypot(side * 1.25, (low - 12.5) * 0.8);
  if (dia < 1.5) return F.gem;
  const round = Math.abs(side) * 1.1 + Math.abs(low - 12.5) * 0.72;
  if (braid && round > 3.3 && round < 4.6) return T.trim;
  return F.cloth(q, 0, (fold - 0.5) * 0.62 - 0.02);
}
function capePiece(F) {
  return carveForm({
    K: 1, pivot: pivotOf('capeL'), box: [10, 34, 72, 111, -88, -26], shapes: [{ ...cape, d: (x, y, z) => cape.d(x, y, drawnOut(z)) }], core: F.T.clothLo, skin: 1.4,
    paint: (q) => {
      const z = drawnOut(q.z);
      if (q.d > 0) return 0;
      if (q.y > 106.6) return lit(F.trim(q.x, q.y, z, false));
      q.z = z;
      // The inside of it is in shadow.
      return lit(q.nx < -0.3 ? F.T.clothLo : clothPaint(F, q, q.y - capeHem(z), (frac((z + 26) / DAG) - 0.5) * DAG, (Math.sin(z * 0.94) + 1) / 2));
    },
  });
}
function bibPiece(F) {
  return carveForm({
    K: 1, pivot: pivotOf('bib'), box: [-36, 36, 72, 108, 40, 88], shapes: [bib], core: F.T.clothLo, skin: 1.4,
    paint: (q) => {
      if (q.d > 0) return 0;
      const a = Math.abs(Math.atan2(q.x, q.z - BIB.z));
      const inside = q.nx * Math.sign(q.x) * Math.sin(a) + q.nz * Math.cos(a) < -0.3;
      return lit(inside ? F.T.clothLo : clothPaint(F, q, q.y - bibHem(a), (frac(a / 0.524) - 0.5) * 0.524 * 30, (Math.sin(a * 15) + 1) / 2, false));
    },
  });
}

/* ------------------------------------------------------------ tack ------------------------------------------------------------ */

/** The saddle blanket and the leather over it, both ways: the bay's green wool, the warhorses' cloth and studs. */
function saddleryAt(F, q, up) {
  const { T, alpha } = F;
  const { x, y, z, d } = q;
  const a = Math.abs(x);
  if (d > 3.2) return 0;
  // Skirts: a leather flap each side, tooled inside a stitched border, a concho at each lower corner.
  const zs = Math.abs(z - 2);
  const low = 121 + Math.max(0, zs - 14) ** 2 / 6;
  const e = Math.min(22 - zs, y - low);
  if (e > 0 && a > 5) {
    if (d > (e < 0.8 ? 2.2 : 3)) return 0;
    const c = Math.hypot(zs - 14.2, y - 128.6);
    if (c < 3.2) return c < 1.3 ? T.brassHi : c < 2.4 ? T.brass : T.brassLo;
    if (e < 0.9) return T.leatherLo;
    if (e > 1.8 && e < 2.8) return frac((zs > 19 ? y : z) / 3) < 0.6 ? T.stitch : F.leather(up, 0.02);
    if (e > 3.6 && e < 4.6) return T.leatherDeep;
    // Quilted: a lattice of stitched-down seams with a stud where they cross.
    if (e > 4.6) {
      const [m, n] = [tri((z - 2 + (y - 135)) / 10), tri((z - 2 - (y - 135)) / 10)];
      if (Math.max(m, n) < 0.24) return T.brass;
      if (Math.min(m, n) < 0.13) return T.leatherLo;
      return F.leather(up, 0.02 + Math.min(m, n) * 0.36);
    }
    return F.leather(up, 0.08 + clamp((y - 134) / 40, -0.1, 0.16));
  }
  // Blanket: wool, bound at the edge, with a woven border of diamonds.
  const zb = Math.abs(z - 3);
  const hem = 106 + Math.max(0, zb - 22) ** 2 / 7;
  const w = Math.min(29 - zb, y - hem);
  if (w > 0 && d < (w < 0.8 ? 1.2 : 2)) {
    if (w < 2.2) return T.trim;
    if (w < 3.4) return T.trim2;
    if (w < 4.4) return T.clothLo;
    const dia = Math.abs(frac((z - 3) / 9.6 + 0.5) - 0.5) * 9.6 + Math.abs(y - hem - 9.4) * 0.92;
    if (y < 121 && dia < 1.3) return T.trim2;
    if (y < 121 && dia > 2.3 && dia < 3.4) return T.trim;
    if (Math.abs(w - 15.2) < 0.5) return T.trim;
    return F.cloth(q, up, 0.05);
  }
  // Girth, buckled to its billets on each side.
  if (z > 7.6 && z < 15.6 && y < 124 && d < 1.7) {
    const edge = Math.min(z - 7.6, 15.6 - z);
    if (a > 14 && Math.abs(y - 100) < 2.6 && edge > 0.8) return Math.abs(y - 100) < 1.3 && edge > 2.2 ? T.leatherDeep : F.brass(q.nx * x > 0 ? 0.4 : 0);
    return edge < 1.2 ? T.leatherLo : Math.abs(edge - 4) < 0.6 ? T.leatherDeep : F.leather(up, -0.04);
  }
  // Breast collar: from the saddle down round the shoulders to a ring on the chest.
  const u = clamp((z - 22) / 48, 0, 1);
  const line = 133 - u * 25 - Math.sin(u * Math.PI) * 6;
  const off = Math.abs(y - line);
  if (z > 22 && off < 2.7 && a > 12 * (1 - u) && d < (off > 2 ? 1.1 : 1.7)) {
    if (off > 1.8) return T.leatherLo;
    if (!alpha && frac(z / 9.5) < 0.2) return T.brassHi;
    return F.leather(up, 0.08);
  }
  return 0;
}

function trunk(F) {
  const { alpha, C } = F;
  const dapples = plates(8, 31);
  const shapes = TRUNK.map((s) => ({ ...s, d: (x, y, z) => s.d(x, y, drawnOut(z)) }));
  return carveEven({
    K: 0.92, pivot: SPEC[0].pivot, box: [-34, 34, 74, 160, -100, 82], shapes, blend: 8, shell: 4.2, core: C.coatDeep, skin: 1.5,
    paint: (q) => {
      q.z = drawnOut(q.z);
      if (q.d > 4.2) return 0;
      const up = q.ny;
      const worn = (alpha && bardingAt(F, q, up)) || saddleryAt(F, q, up);
      if (worn) return lit(worn);
      if (q.d > 0) return 0;
      let o = 0;
      if (!alpha && q.z < 6 && q.y > 100) {
        // Faint dapples over the barrel and quarters: paler rounds in a darker net.
        const p = dapples(q.x, q.y, q.z);
        o = p.edge > 1.7 && p.id > 0.25 ? 0.075 * clamp((6 - q.z) / 26, 0, 1) : 0;
      }
      if (Math.abs(q.x) > 7) o -= lineAt(q.y, q.z);
      return F.coat(q, up, o - clamp((96 - q.y) / 30, 0, 0.5) * 0.4);
    },
  });
}

/* ------------------------------------------------------------ saddle ------------------------------------------------------------ */

/** The seat: dished between pommel and cantle, rolled over at its sides. */
const seat = {
  tag: 'seat', hard: true,
  d(x, y, z) {
    const a = Math.abs(x);
    const half = 13.6 - Math.max(0, z - 4) * 0.28 - Math.max(0, -z - 10) * 0.2;
    const top = SEAT.y + (z / 15) ** 2 * 3 + (a / half) ** 4 * 1.2 - Math.max(0, a - half + 3) ** 2 * 0.35;
    return Math.max((y - top) * 0.92, a - half, 143 - y, Math.abs(z) - 18);
  },
};

/** A stirrup leather with its keeper and buckle, and an iron hung where the rider's foot rests. */
const stirrup = [
  path('strap', [[17, 140, 9], [28, 128, 9.6], [31.6, 116, 10], [30.6, 106, 10.6], [27, 98.6, 11]], 2.7, 2.1, { flat: 0.42, hard: true }),
  slab('buckle', [31.8, 112, 10.2], [1.5, 2.6, 3], 0.8),
  hoop('iron', [STIRRUP.x, 92.6, STIRRUP.z], 5, 0.85, 'z', { h: 2.1 }),
  hoop('iron', [STIRRUP.x, 98.4, STIRRUP.z], 1.7, 0.7, 'z', { h: 1.6 }),
  slab('tread', [STIRRUP.x, 87.4, STIRRUP.z], [4.7, 0.85, 3.4], 0.5),
];
function stirrupPiece(F) {
  const { T } = F;
  return carveForm({
    K: CREST.cells / (CREST.r * 2), pivot: pivotOf('stirL'), box: [14, 37, 84, 146, 4, 18], shapes: stirrup, blend: 0.5, core: T.leatherDeep,
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const up = q.ny;
      if (tag === 'buckle') return Math.abs(y - 112) < 1.3 && Math.abs(z - 10.2) < 1.6 ? T.leatherLo : F.brass(up, 0.1);
      if (tag === 'iron') return F.iron(up, 0.06);
      if (tag === 'tread') return frac(z / 1.7) < 0.4 && up > 0.5 ? T.steelLo : F.iron(up, 0);
      const t = q.shape.along(x, y, z);
      return Math.abs(q.nz) > 0.8 ? T.leatherLo : t > 0.5 && frac(t * 12) < 0.18 && Math.abs(z - 10.6) < 0.7 ? T.leatherDeep : F.leather(up, 0.08);
    },
  });
}

function saddle(F, look) {
  const { alpha, T, C } = F;
  const shapes = [
    seat,
    ell('cantle', [0, 155, -17.6], [12.4, alpha ? 11 : 8, 2.5], { hard: true }),
    path('bind', [[-12, 153.5, -14.6], [-9.4, alpha ? 161.6 : 159.4, -18], [0, alpha ? 166.6 : 163.6, -19.4], [9.4, alpha ? 161.6 : 159.4, -18], [12, 153.5, -14.6]], 1.35, 1.35, { hard: true }),
    ell('pommel', [0, 155, 18.6], [10.4, 5.6, 3.6], { hard: true }),
    path('bind', [[-10, 152.6, 18.8], [-6, 158.8, 19.4], [0, 160.9, 19.8], [6, 158.8, 19.4], [10, 152.6, 18.8]], 1.2, 1.2, { hard: true }),
    path('horn', [[0, 158, 19.4], [0, 163, 21]], 2, 1.5, { hard: true }),
    ell('knob', [0, 164.4, 21.4], [3.1, 1.5, 3.3], { hard: true, rot: [-0.25, 0, 0] }),
  ];
  if (!alpha) {
    const bed = path('bed', [[-17, 157, -26.4], [17, 157, -26.4]], 5.3, 5.3, { hard: true });
    // Cut square, so the rolled ends show their coil.
    shapes.push({ ...bed, d: (x, y, z) => Math.max(bed.d(x, y, z), Math.abs(x) - 17.6) });
    for (const s of [1, -1]) {
      shapes.push(slab('bag', [s * 28.6, 124, -29], [4.2, 10.5, 9], 3), slab('flap', [s * 29.4, 131, -29], [4.6, 5, 9.6], 2.4), ell('clasp', [s * 33.8, 126.4, -29], [1.1, 1.7, 1.7], { hard: true }));
      for (const z of [-1, 1]) shapes.push(path('tie', [[s * 32.6, 135, -29 + z * 5.6], [s * 34, 129, -29 + z * 5.6], [s * 33.2, 121, -29 + z * 5.6]], 0.95, 0.8, { hard: true }));
      shapes.push(path('roll', [[s * 9, 151.4, -22.4], [s * 9, 160, -20.6], [s * 9, 162.9, -26.4], [s * 9, 158, -32.2], [s * 9, 150, -31]], 0.9, 0.9, { hard: true }));
    }
    // The ornament on the ring at the breast.
    const zc = skinFrom([0, 108, 40], [0, 0, 1]) + 40;
    shapes.push(ell('leaf', [0, 101.5, zc + 0.4], [2.8, 6.4, 1.3], { hard: true }), hoop('ring', [0, 108, zc + 1.6], 4.4, 1.05, 'z', { h: 1.1 }), ell('stone', [0, 108, zc + 1.8], [3.5, 3.5, 1.4], { hard: true }));
  }
  const out = {};
  if (look.crest) {
    // The seats of the two medallions: shallow drums with a studded rim. The logo is a finer face laid on each floor.
    out.crestZ = skinFrom([5, CREST.y, 40], [0, 0, 1]) + 40 + 3.4;
    out.croupY = skinFrom([4, 120, drawnOut(CROUP.z)], [0, 1, 0]) + 120 + 3.2;
    shapes.push(boss('z', CREST.y, out.crestZ, CREST.r, 11), boss('y', CROUP.z, out.croupY, CREST.r * CROUP.scale, 8));
  } else if (alpha) {
    // The alpha wears a gold boss on each shoulder.
    for (const s of [1, -1]) {
      const [dx, dz] = [s * 0.48, 0.877];
      const k = skinFrom([s * 6, 115, 40], [dx, 0, dz]);
      const at = (o) => [s * 6 + dx * (k + o), 115, 40 + dz * (k + o)];
      const rot = [0, s * 0.5, 0];
      shapes.push(ell('disc', at(3.1), [6.8, 6.8, 2.2], { hard: true, rot }), ell('dome', at(4.7), [4.3, 4.3, 2.2], { hard: true, rot }), ell('ruby', at(6.8), [1.9, 1.9, 1.3], { hard: true, rot }));
    }
  }
  // Fine enough that a cell of the drum is a cell of the logo laid on it.
  out.M = carveEven({
    K: CREST.cells / (CREST.r * 2), pivot: SPEC[0].pivot, box: [-37, 37, 84, 170, -80, 98], shapes, blend: 0.5, core: T.leatherDeep,
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const up = q.ny;
      switch (tag) {
        case 'boss': return lit(bossPaint(F, q));
        case 'seat': {
          // Quilted, with a row of stitches just inside its edge.
          if (alpha) {
            if (up < 0.45) return Math.abs(y - SEAT.y + 0.6) < 0.6 ? lit(T.trim) : T.leather;
            return lit(Math.min(tri((x + z) / 7), tri((x - z) / 7)) < 0.16 ? T.trim : F.cloth(q, up, 0.1));
          }
          const e = 13.6 - Math.max(0, z - 4) * 0.28 - Math.max(0, -z - 10) * 0.2 - Math.abs(x);
          if (Math.abs(e - 2.4) < 0.5) return frac(z / 2.6) < 0.6 ? T.stitch : F.leather(up);
          return F.leather(up, 0.12);
        }
        case 'cantle':
          if (!alpha) return z < -18 && Math.hypot(x, y - 156.4) < 2.4 ? F.brass(0.5) : F.leather(up, 0.02);
          if (z < -18) {
            const r = Math.hypot(x, y - 158);
            return lit(r < 2.2 ? F.gem : r < 3.4 ? T.brassHi : tri((Math.atan2(y - 158, x) / Math.PI) * 7) < 0.24 ? T.steelDeep : F.steel(x, y, z, 0.4 + r * 0.02));
          }
          return lit(F.cloth(q, up, 0.02));
        case 'pommel': return alpha ? lit(F.steel(x, y, z, 0.5 + up * 0.3)) : F.leather(up, 0.02);
        case 'bind': return alpha ? lit(F.trim(x, y, z, false)) : F.leather(up, -0.22);
        case 'horn': return alpha ? F.brass(up) : F.leather(up, -0.1);
        case 'knob': return alpha ? F.brass(up, 0.12) : up > 0.4 && Math.hypot(x, z - 21.4) < 1.5 ? T.brassHi : F.leather(up, 0.14);
        case 'bed': {
          const r = Math.hypot(y - 157, z + 26.4);
          if (Math.abs(x) > 16.6) return frac(r * 0.42 - Math.atan2(y - 157, z + 26.4) / (Math.PI * 2)) < 0.36 ? shade(T.roll, 0.7) : T.rollHi;
          return frac(x / 6.8 + 0.5) < 0.14 ? T.trim2 : up > 0.35 ? T.rollHi : up > -0.3 ? mix(T.roll, T.rollHi, 0.4) : T.roll;
        }
        case 'roll': return F.leather(up, -0.1);
        case 'bag': return Math.abs(z + 29) > 8 ? T.leatherLo : toneAt([shade(T.bag, 0.8), T.bag, mix(T.bag, T.bagHi, 0.6), T.bagHi], clamp(0.5 + up * 0.4, 0, 1));
        case 'flap': {
          const e = Math.min(9.6 - Math.abs(z + 29), y - 126);
          return e < 0.9 ? T.leatherLo : e > 1.6 && e < 2.5 && frac((z + y) / 2.4) < 0.6 ? T.stitch : mix(T.bag, T.bagHi, up > 0.3 ? 1 : 0.7);
        }
        case 'tie': return Math.abs(y - 126) < 1.1 ? T.brass : T.leatherDeep;
        case 'clasp': return T.brassHi;
        case 'leaf': return Math.abs(x) < 0.6 ? T.stitch : F.leather(up, 0.1);
        case 'ring': return F.brass(up, 0.05);
        case 'stone': return Math.hypot(x, y - 108) < 1.4 ? T.brassHi : q.nx + up > 0.5 ? T.clothHi : T.cloth;
        case 'disc': return lit(q.crease > 0.5 ? T.brassLo : F.trim(x, y, z, up > 0.1));
        case 'dome': return F.steel(x, y, z, 0.6 + up * 0.4);
        case 'ruby': return lit(up > 0.4 ? shade(F.gem & 0xffffff, 1.5) : F.gem);
        default: return C.coatDeep;
      }
    },
  });
  return out;
}

/** A medallion's drum: facing `axis`, its floor at `floor`, `r` the logo's radius and `deep` how far it reaches back. */
function boss(axis, at, floor, r, deep) {
  const chest = axis === 'z';
  return {
    tag: 'boss', hard: true, chest, r, at, floor,
    d(x, y, z) {
      const out = chest ? z : y;
      const rad = Math.hypot(x, (chest ? y : z) - at);
      const back = floor - out;
      // It widens toward the plate, so its side slopes instead of standing like a drum's; the rim stands over the floor.
      return Math.max((rad - r - 2.7 - Math.max(0, back) * 0.45) * 0.9, back - deep, -back - (rad > r - 0.2 ? 0.9 : 0));
    },
  };
}
function bossPaint(F, q) {
  const { T } = F;
  const { chest, r, at, floor } = q.shape;
  const [u, v] = [q.x, (chest ? q.y : q.z) - at];
  const rad = Math.hypot(u, v);
  const back = floor - (chest ? q.z : q.y);
  if (rad < r - 0.2) return T.steelDeep;
  if (back < 1) return Math.abs(rad - r - 1.2) < 0.85 && tri((Math.atan2(v, u) / Math.PI) * 8) > 0.55 ? T.brassHi : F.trim(q.x, q.y, q.z, back < 0);
  if (back < 2) return T.steelDeep;
  if (back < 3.2) return F.trim(q.x, q.y, q.z, false);
  return F.steel(q.x, q.y, q.z, 0.5 + q.ny * 0.3);
}

/* ------------------------------------------------------------ neck ------------------------------------------------------------ */

/** The neck at each step up it: [z, half its width, how deep its throat is, how high its crest], arched on a stallion. */
const neckRows = (alpha) => (alpha
  ? [[-16, 20, 25, 19], [0, 18, 23.8, 21.5], [15, 14.4, 19.6, 23], [30, 11.4, 15.6, 22.4], [45, 9.2, 12.4, 19.8], [60, 8, 10.6, 15.4], [72, 7.2, 8.6, 9.6]]
  : [[-16, 19, 25, 19], [0, 16.8, 23.4, 20.5], [15, 12.9, 18.8, 20.2], [30, 9.9, 14.8, 18.8], [45, 8.1, 11.8, 16.6], [60, 7.4, 10.2, 13.4], [72, 6.8, 8.6, 9]]);
/** ... as numbers at a place along it: { half, low, top }. */
const neckAt = (alpha) => {
  const T = table(neckRows(alpha));
  return (z) => {
    const [a, b, f] = T.at(z);
    const g = (j) => a[j] + (b[j] - a[j]) * f;
    return { half: g(1), low: g(2), top: g(3) };
  };
};

/**
 * The mane, in locks from the middle of the crest that fall down the side of the neck, longer in the middle of it and most of
 * them to the one side: { M, joints } in the neck's own frame.
 */
function mane(F, look) {
  const { alpha, C } = F;
  const at = neckAt(alpha);
  const shapes = [];
  let k = 1;
  // (A warhorse's falls to the right of its plates; that of a token warhorse with a ridge of blades stands short between them.)
  const cut = F.R.mane ?? (look.crest ? { n: 24, left: 0.5, long: 10 } : alpha ? { n: 40, left: 0.06, long: 31 } : { n: 38, left: 0.92, long: 25 });
  const { n: N, left, fall = 0.73, back = 0.66, thick: wide = 2.7, over = 0 } = cut;
  const fringe = !look.crest || !!F.R.mane;
  const off = left > 0.5 ? -1 : 1;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const z = 5 + u * 64;
    const { half, top } = at(z);
    const s = h1(i, 41) < left ? 1 : -1;
    const long = cut.long * (F.R.mane ? clamp(0.3 + u * 1.9, 0, 1) * (1 - 0.25 * u) : 0.55 + 0.45 * Math.sin(PI * clamp(0.1 + u * 0.8, 0, 1))) * (0.74 + h1(i, 7) * 0.5);
    const out = (y) => half * Math.sqrt(Math.max(0, 1 - (clamp(y, 0, top) / top) ** 2));
    const pts = [[0, top - 1.6, z], [s * (1.8 + over * 0.4), top + 1.9 + over * 0.5, z - 1.4]];
    for (const [t, thick] of [[0.24, 2.1], [0.5, 2.6], [0.76, 2.4], [1, 1.5]]) {
      const y = top + 1.4 - long * fall * t;
      pts.push([s * (Math.max(3.4, out(y)) + thick + over * Math.min(1, t * 2.4) + (h1(i, 11 + t * 7) - 0.5) * 1.6), y, z - 1.6 - long * back * t]);
    }
    shapes.push(lock(pts, wide, k++, 0.4, 2.6));
    if (fringe) {
      // The shorter hair on the off side, a fringe all along the crest.
      const low = top - 5 - h1(i, 23) * 6;
      shapes.push(lock([[0, top - 1.5, z + 1.4], [off * 0.8, top + 2.4, z - 1], [off * 3, top + 1.4, z - 4], [off * (out(top - 3) + 1.7), top - 3, z - 7.5], [off * (out(low) + 1.4), low, z - 11 - h1(i, 29) * 3]], 2.4, k++, 0.4, 2.4));
    }
  }
  return carveForm({
    K: 1.02, pivot: NECK.to(pivotOf('neck')), box: F.R.mane ? [-27, 27, -32, 36, -52, 76] : [-24, 24, -14, 32, -24, 76], shapes, core: shade(C.mane, 0.6), skin: 1.6,
    paint: (q) => (q.d > 0 ? 0 : F.hair(q, NECK, q.z + 62)),
  });
}

function neck(F, look) {
  const { alpha, C, T } = F;
  const at = neckAt(alpha);
  const top = (z) => at(z).top;
  const w = alpha ? 1.07 : 1;
  const shapes = [
    loft('coat', 'z', neckRows(alpha).map(([z, half, low, high]) => [z, 0, 0, half, high, low])),
    // The long muscle down each side, over the groove of the throat.
    pair(path('coat', [[9.6, 2.4, -4], [6.8, 1.8, 30], [5, 1.4, 62]], 7.6 * w, 3.8)),
    pair(path('coat', [[7.6, -14, -6], [4.8, -9.6, 28], [3.2, -5.8, 62]], 7, 3.6)),
    pair(path('coat', [[6.4, 14, -6], [3.6, 13.2, 24], [2, 10, 56]], 6, 3.2)),
  ];
  if (F.R.ridge) shapes.push(...F.R.ridge(top));
  else if (look.crest) {
    // A token warhorse's crinet carries a ridge of blades, one to a lame, swept back off the crest.
    for (let i = 0; i < 6; i++) {
      const z = 13 + i * 9;
      const y = top(z);
      const tall = 11.5 + Math.sin((i / 5) * Math.PI) * 4.5;
      shapes.push(path('fin', [[0, y - 1, z + 1.6], [0, y + tall * 0.42, z], [0, y + tall * 0.8, z - 4.4], [0, y + tall, z - 11]], 4.7, 0.5, { flat: 0.34, hard: true, pow: 0.85 }));
    }
  }
  return carveEven({
    K: 1.02, pivot: NECK.to(pivotOf('neck')), box: [-24, 24, -29, 42, -18, 74], shapes, blend: 5, shell: alpha ? 3.4 : 0, core: C.coatDeep, skin: 1.6,
    paint: (q) => {
      const { x, y, z, tag, d } = q;
      const up = NECK.up(q);
      if (tag === 'own') return d > 0 ? 0 : lit(q.shape.paint(F, q, up));
      if (tag === 'fin') {
        if (d > 0) return 0;
        const t = q.shape.along(x, y, z);
        return lit(t > 0.7 || (q.nz > 0.62 && Math.abs(q.nx) < 0.5) ? T.fin ?? T.trim2 : F.steel(x, y + 150, 50 + z * 0.73, 0.5 + t * 0.4));
      }
      if (alpha) {
        // Crinet: seven lames over the top of the neck, each lapping the one below.
        const a = Math.abs(x);
        const e = Math.min(y - 0.8 - a * 0.42 + Math.min(0, z - 8) * 0.3 - tri((z - 2.5) / 9.1) * 3.4, z - 2.5, 66 - z);
        if (e > 0) {
          Object.assign(q, { gx: x, gy: y + 150, gz: 50 + z * 0.73 });
          const c = plateAt(F, q, up, 1.7, e, null, { tone: 0.1, lap: frac((z - 2.5) / 9.1 + a * 0.012) * 9.1, deep: 9.1 });
          if (c) return lit(c);
        }
      }
      if (d > 0) return 0;
      // Between the muscles: the groove down the throat, and the one under the crest.
      const v = Math.min(Math.abs(y + 6.2 - z * 0.055), Math.abs(y - 8.2 + z * 0.02) + 0.8);
      return F.coat(q, up, -0.02 - (Math.abs(x) > 3 ? 0.17 * clamp(1 - v / 2.6, 0, 1) : 0));
    },
  });
}

/* ------------------------------------------------------------ head ------------------------------------------------------------ */

/** The line of the lips, in the head's frame: under it is the lower jaw, which opens. */
const lipAt = (z) => -6.4 - (57 - z) * 0.1;

const EYE = [8.3, 2.2, 16.6];

/** The skull and the muzzle, before anything on them. */
const skull = (alpha) => [
    loft('coat', 'z', [
      [-6, 0, 0, 5.4, 4, 7], [0, 0, 0, 7.4, 6.6, 9.4], [8, 0, 0, 8.7, 7.8, 13], [16, 0, 0, 8.2, 7.8, 14.6], [24, 0, 0, 7, 7.1, 13], [32, 0, 0, 6, alpha ? 7.4 : 6.5, 10.4],
      [40, 0, 0, 5.4, alpha ? 7 : 6, 9], [48, 0, 0, 5.2, 5, 8.6], [54, 0, 0, 5, 3.9, 7.8], [58.5, 0, 0, 3.4, 1.8, 5.8],
    ]),
    ell('coat', [0, -8.8, 49.4], [3.6, 3.2, 4.4]),
    ell('coat', [0, -3, 55.6], [4.8, 3.8, 4]),
];
function head(F, look) {
  const { alpha, C, T } = F;
  const shapes = skull(alpha);
  shapes.push(...[
    ell('coat', [5.2, -8.4, 14], [4.6, 8.8, 9.6]), // the round jowl
    path('coat', [[7.8, -0.8, 21], [5.6, -1.8, 36]], 2, 0.9), // the ridge down the cheek
    ell('coat', [7, 5, 14.8], [2.7, 2.4, 4.4]), // the bone over the eye
    ell('coat', [4.4, 1, 53.2], [2.6, 3.2, 3.4]), // the flare of the nostril
    ell('eye', EYE, [1.8, 2.5, 3.2], { hard: true }),
    path('lid', [[8.6, 2, 12.6], [9.7, 4.5, 15], [9.4, 4.5, 18], [8.2, 2.3, 20.8]], 0.95, 0.8, { hard: true }),
    path('lid', [[8.6, 1.6, 12.8], [9.3, -0.6, 16], [8.2, 1.6, 20.6]], 0.62, 0.55, { hard: true }),
    hoop('iron', [7.2, -6.5, 53.5], 2.7, 0.66, 'x'),
    path('iron', [[3, -6.3, 53.5], [7.4, -6.5, 53.5]], 0.75, 0.75, { hard: true }),
    ell('rose', [9.2, -0.2, 7.4], [1.3, 2.7, 2.7], { hard: true, rot: [0, 0, 0.12] }),
  ].map(pair));
  const spike = T.horn ? 25 : 19;
  if (alpha) {
    const at = (t) => [0, 8.4 + t * spike * 0.94, 12 - t * spike * 0.34];
    shapes.push(ell('socket', at(0.02), [3.4, 1.9, 3.4], { hard: true }), path('spike', [at(0), at(1)], 2.6, 0.55, { hard: true }));
  }
  if (look.crest) shapes.push(ell('socket', [0, 7, -0.6], [2.8, 2.6, 2.8], { hard: true }));
  if (F.R.crown) shapes.push(...F.R.crown());
  const nostril = (x, y, z) => Math.hypot((Math.abs(x) - 6.4) / 1.8, (y - 1.4 - (z - 54) * 0.5) / 2.3, (z - 54.6) / 1.8);
  return carveEven({
    K: 1.34, pivot: HEAD.to(pivotOf('head')), box: F.R.crown ? [-24, 24, -20, 38, -40, 62.5] : [-13, 13, -20, 36, -32, 62.5], shapes, blend: 3.4, shell: alpha ? 2.8 : 1.7, core: C.coatDeep, skin: 1.1,
    paint: (q) => {
      const { x, y, z, tag, d } = q;
      if (tag !== 'coat' && d > 0) return 0;
      const up = HEAD.up(q);
      const a = Math.abs(x);
      switch (tag) {
        case 'own': return lit(q.shape.paint(F, q, up));
        case 'eye': return lit(eyePaint(C, q));
        case 'lid': return y > 2.6 ? C.lid : mix(C.lid, C.muzzleHi, 0.4);
        case 'iron': return F.iron(up, 0.1);
        case 'rose': {
          const r = Math.hypot(y + 0.2, z - 7.4);
          return lit(r < 1.2 ? F.gem : r > 2 ? T.brassLo : T.brassHi);
        }
        case 'socket': return lit(F.trim(x, y + 150, 100 + z * 0.67, up > 0.6));
        case 'spike': {
          const t = q.shape.along(x, y, z);
          if (T.horn) return lit(T.horn(t));
          // Twisted, with a thread of gold laid in the twist.
          const turn = frac(t * 4.2 + Math.atan2(x, y - 8 - t * spike * 0.94) / (Math.PI * 2));
          return t > 0.82 ? T.steelHi : lit(turn < 0.3 ? T.brass : turn < 0.45 ? T.steelDeep : F.steel(x, y, z, 0.62 + up * 0.3));
        }
        default:
      }
      // Bridle: crownpiece, browband, noseband, cheekpieces and throatlatch, flat straps a finger thick.
      const gz = 100 + z * 0.67;
      const cheek = Math.abs(y + 3.6 + z * 0.045);
      const nose = Math.abs(z - 39);
      const e = Math.max(
        a > 4 && z > 0 && z < 53 ? 1.15 - cheek : -1, 1.4 - Math.abs(z - 0.2), y > -3 ? 1.2 - Math.abs(z - 7.4) : -1,
        2.3 - nose, y < 0 ? 1 - Math.abs(z - 1.6 - Math.max(0, -y) * 0.34) : -1,
      );
      if (e > 0 && d < 1.45 && !(alpha && y > -2.4 && z > 3.6 && z < 36.2)) {
        if (nose < 2.3) {
          if (a < 1.6 && y > 0) return lit(nose < 1.3 ? F.gem : T.brassHi);
          return nose > 1.35 ? F.brass(up, 0.06) : F.leather(up, -0.3);
        }
        return e < 0.35 ? T.leatherLo : F.leather(up, 0.08);
      }
      if (alpha) {
        // Chanfron: a plate down the face, open round the eyes, ridged, with lapped plates over the nose.
        const eye = Math.hypot(a - EYE[0], (y - EYE[1]) * 1.1, z - EYE[2]) - 4.3;
        const pe = Math.min(z - 3.6, 36.4 - z, y + 2.6, eye);
        if (pe > 0) {
          const dia = Math.abs(z - 17) * 0.8 + a * 1.2;
          if (d < 2.3 && dia < 4.4 && pe > 2) return lit(dia < 1.9 ? F.gem : F.trim(x, y + 150, gz, dia > 3));
          if (a < 0.75 && pe > 1.6 && d < 2.6) return lit(F.steel(x, y + 150, gz, 1));
          Object.assign(q, { gx: x, gy: y + 150, gz });
          const nose = z - a * 0.4 - 21.4;
          const c = plateAt(F, q, up, nose > 0 ? 1.1 : 1.9, pe * 1.3, null, { tone: 0.12, lap: nose > 0 ? 7 - (nose % 7) : null, deep: 7, flute: nose > 0 ? null : tri((a * 1.4 - (z - 17) * 0.2) / 4.6) });
          if (c) return lit(c);
        }
      }
      if (d > 0) return 0;
      if (z > 47 && nostril(x, y, z) < 1) return z > 53 && nostril(x, y, z) < 0.62 && d > -1 ? 0 : C.nostril;
      if (z > 45.5 && y < lipAt(z) + 0.3) {
        // Cut away along the lips: over the lower jaw a row of teeth, and the dark of the mouth.
        if (y < lipAt(z) - 0.3) return 0;
        return d > -1 ? C.lip : z > 54.4 ? 0xcfc4a2 : C.nostril;
      }
      const soft = clamp((z - 41) / 9, 0, 1);
      const noise = (vnoise(x / 5, y / 5, z / 5, 27) - 0.5) * 2;
      if (!alpha && y > 1.6 && z > 8 && z < 50) {
        // The bay's blaze: a star on the forehead running into a stripe down the nose, pink where it meets the muzzle.
        const w = z < 17 ? 1 + 3.2 * Math.sin((z - 8) * 0.29) : 1.9 + (z - 17) * 0.03;
        if (a < Math.max(w, 1.9) + noise * 0.5) return z > 47 ? C.pink : a > w - 0.4 && up < 0.3 ? C.whiteLo : C.white;
      }
      if (soft > 0.25 + noise * 0.12) return soft > 0.7 ? toneAt([shade(C.muzzle, 0.8), C.muzzle, mix(C.muzzle, C.muzzleHi, 0.5), C.muzzleHi], clamp(0.45 + up * 0.42, 0, 1)) : mix(C.coat, C.muzzle, 0.6);
      // Darker round the eyes and down the bridge of the nose, paler over the cheek.
      const ring = Math.hypot(a - EYE[0], y - EYE[1], z - EYE[2]);
      return F.coat(q, up, (ring < 5 ? -0.16 : 0) + (y < -4 ? 0.05 : 0) - soft * 0.4);
    },
  });
}

/** The lower jaw as far as it shows when the mouth opens: lip, chin, teeth and tongue. */
function jaw(F) {
  const { alpha, C } = F;
  return carveEven({
    K: 1.34, pivot: HEAD.to(pivotOf('jaw')), box: [-9, 9, -16, -4, 30, 61], shapes: skull(alpha), blend: 3.4, core: C.nostril, skin: 1.1,
    paint: (q) => {
      const { x, y, z, d } = q;
      const line = lipAt(z);
      // Back of the corner of the mouth it lies just inside the head's own skin.
      if (d > (z < 46 ? -1 : 0) || y > line - 0.2) return 0;
      if (y > line - 1.1) {
        if (d > -1) return C.lip;
        return z > 54 ? 0xcfc4a2 : Math.abs(x) < 2.2 && z > 40 ? 0x8d4a4c : C.nostril;
      }
      return toneAt([shade(C.muzzle, 0.8), C.muzzle, mix(C.muzzle, C.muzzleHi, 0.5), C.muzzleHi], clamp(0.4 + HEAD.up(q) * 0.42, 0, 1));
    },
  });
}

/** The upper lid, as it lies over the eye when that is shut. */
function lid(F) {
  const { C } = F;
  const [x0, y0, z0] = HEAD.to(pivotOf('lidL'));
  return carveForm({
    K: 1.6, pivot: [x0, y0, z0], box: [6, 12, -2, 7, 11, 23], shapes: [ell('lid', [EYE[0], EYE[1], EYE[2]], [2.35, 2.9, 3.6], { hard: true })], core: C.lid, skin: 1,
    paint: (q) => (q.d > 0 || q.y > y0 ? 0 : q.y < EYE[1] - 1.5 ? C.lid : toneAt([C.coatLo, C.coat], clamp(0.3 + HEAD.up(q) * 0.5, 0, 1))),
  });
}

/** The forelock, from between the ears down over the forehead; on a token warhorse the plume that stands there instead. */
function topknot(F, look) {
  const { alpha, C, T } = F;
  const shapes = [];
  if (F.R.plume) shapes.push(...F.R.plume());
  else if (look.crest) {
    // Horsehair that rises from its socket on the poll and falls back over the neck.
    for (let i = 0; i < 19; i++) {
      // A fountain of it: the middle locks stand highest, the outer ones spread and fall sooner.
      const a = i * 2.39996;
      const ring = Math.sqrt((i + 0.5) / 19);
      const [px, pz] = [Math.cos(a) * ring, Math.sin(a) * ring];
      const tall = 15.5 - ring * 4 + h1(i, 131) * 3;
      const s = lock([[px, 8, -0.6 + pz], [px * 3.4, 8 + tall * 0.7, -4.4 + pz * 3.4], [px * 7, 8 + tall, -11.6 + pz * 4], [px * 9.4, 6 + tall * 0.72, -19.6 + pz * 4], [px * 9.6, 1 + tall * 0.3, -26 - h1(i, 132) * 4]], 1.75, i, 0.5, 1.6);
      shapes.push(Object.assign(s, { tag: 'plume' }));
    }
  } else if (alpha) {
    // Parted by the horn: down over the straps on either side, behind the eyes.
    for (const s of [1, -1]) {
      for (let i = 0; i < 7; i++) {
        const [a, b] = [h1(i + (s > 0 ? 0 : 20), 55), h1(i + (s > 0 ? 0 : 20), 56)];
        const z = 0.4 + i * 1.3;
        shapes.push(lock([[s * 0.8, 5.4, z * 0.4 - 3], [s * 4.6, 9.4 + b, z - 1.4], [s * 9.4, 6 - i * 0.2, z + 0.6], [s * (11.6 + a), -1.5, z + 1 + b * 2], [s * (11 + a), -9.5 - b * 6, z + 0.4 + a * 5]], 1.9, 100 + i + (s > 0 ? 0 : 10), 0.35));
      }
    }
  } else {
    for (let i = -5; i <= 5; i++) {
      const out = i * 0.9;
      const long = 23 - Math.abs(i) * 1.7 + h1(i + 9, 55) * 4;
      const lift = 1.5 + h1(i + 9, 56) * 0.8;
      shapes.push(lock([[out * 0.6, 4.6, -4], [out, 9.6 + lift * 0.4, 1], [out * 1.35, 9.2 + lift, long * 0.5], [out * 1.6 + (h1(i + 9, 57) - 0.5) * 2, 7.6 + lift * 0.8, long]], 1.8, 100 + i + 5, 0.3));
    }
  }
  return carveForm({
    K: 1.34, pivot: HEAD.to(pivotOf('lock')), box: F.R.plume ? [-16, 16, -34, 32, -50, 24] : look.crest ? [-13, 13, 0, 36, -34, 6] : alpha ? [-16, 16, -19, 14, -8, 18] : [-11, 11, 2, 16, -9, 36], shapes, core: shade(C.mane, 0.6), skin: 1.1,
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'hair') return F.hair(q, HEAD, 90);
      if (q.tag === 'own') return lit(q.shape.paint(F, q, HEAD.up(q)));
      const t = q.shape.along(q.x, q.y, q.z);
      return lit((T.plume ?? (() => T.trim2))(t, h1(q.shape.k * 5 + Math.floor(vnoise(q.x, t * 2, q.z * 0.5, 133) * 3), 134)));
    },
  });
}

/** A dark, wet eye: a level pupil, the iris under it, and the sky caught in its upper corner. */
function eyePaint(C, q) {
  const [u, v] = [q.z - EYE[2], q.y - EYE[1]];
  if (Math.hypot(u + 1, v - 1) < 0.72) return C.glint;
  if (Math.abs(v) < 0.95 && Math.abs(u) < 1.7) return C.eye;
  if (Math.hypot(u / 2.7, v / 2) > 1) return C.lid;
  return v < -0.5 ? C.irisHi : C.iris;
}

function ear(F) {
  const { C } = F;
  const [bx, by, bz] = [5.6, 185.4, 102.6];
  const rows = [[0, 2.5, 2.4], [4, 3.3, 2.7], [8, 3.2, 2.5], [12, 2.3, 1.9], [15.4, 1.2, 1.1], [18, 0.4, 0.5]];
  const outer = loft('ear', 'y', rows.map(([y, w, d]) => [by + y, bx + y * 0.1, bz - y * 0.13, w, d, d]), { hard: true });
  const inner = loft('in', 'y', rows.slice(0, 5).map(([y, w, d]) => [by + y + 1.2, bx + y * 0.1 + 0.2, bz - y * 0.13 + 2, w * 0.62, d * 0.8, d * 0.8]));
  return carveForm({
    K: 1.6, pivot: pivotOf('earL'), box: [1, 11, 183, 205, 97, 108], shapes: [outer], core: C.coatDeep, skin: 1.4,
    paint: (q) => {
      const { x, y, z } = q;
      const cup = inner.d(x, y, z);
      if (q.d > 0 || cup < -0.7) return 0;
      if (y > by + 15.2) return C.pointLo;
      if (cup < 0.35 && z > bz - (y - by) * 0.13 - 0.4) return vnoise(x * 1.2, y * 0.3, 0, 33) > 0.62 ? mix(C.earIn, C.coatHi, 0.35) : y > by + 9 ? shade(C.earIn, 0.8) : C.earIn;
      if (cup < 0.8 && z > bz - 1) return C.point;
      return F.coat(q, q.ny, 0.02);
    },
  });
}

/* ------------------------------------------------------------ legs ------------------------------------------------------------ */

/** Lower legs go to black points above the knee and hock, the edge ragged; the bay's hind pasterns are white. */
function legPaint(F, q, hind) {
  const { alpha, C } = F;
  const up = q.ny;
  const rag = (vnoise(q.x / 2.6, q.y / 5, q.z / 2.6, hind ? 23 : 21) - 0.5) * 11;
  if (!alpha && hind && q.y < 22.5 + rag * 0.3) return q.crease > 0.75 || q.y < 11 ? C.whiteLo : C.white;
  const line = (hind ? 65 : 60) + rag;
  if (q.y < line) return F.point(q, up);
  return F.coat(q, up, -clamp((line + 9 - q.y) / 9, 0, 1) * 0.22);
}

function foreleg(F) {
  return carveForm({
    K: 0.96, pivot: CARVED.legF, box: [4, 25, 48, 115, 34, 60], blend: 4, core: F.C.coatDeep, skin: 2,
    shapes: [
      loft('coat', 'y', [[50, 13, 48.6, 4.6, 4.8, 4.6], [58, 13, 48.6, 4.6, 4.9, 4.6], [67, 13.4, 48.2, 5, 5.2, 5], [78, 14, 47.8, 6, 6.4, 6.2], [89, 14.7, 47.2, 7, 7.6, 7.8], [100, 15, 47, 6.8, 8, 8.2], [112, 15, 48, 4.4, 5.6, 5.6]]),
      ell('coat', [15.8, 84, 50.8], [4.6, 11.5, 4.4]), // the muscle down the front
      ell('coat', [15.6, 86, 42.6], [4.4, 10, 3.8]),
      ell('coat', [14.8, 95, 39.6], [4.2, 4.6, 3.6]), // the point of the elbow
    ],
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.x < 10.4 && Math.hypot((q.y - 71) / 2.4, (q.z - 47.6) / 1.4) < 1) return F.C.chestnut;
      return legPaint(F, q, false);
    },
  });
}

/** The hind leg above the hock, from the ground up: the thigh to the stifle, and the gaskin from there. */
const THIGH = [
  ell('coat', [15.8, 112, -61], [6.8, 18.5, 14], { rot: [0.12, 0, 0] }),
  ell('coat', [16.4, 99, -49.5], [6, 8.6, 7.6]), // the stifle
  path('coat', [[15.4, 116, -76], [15.7, 102, -73], [16, 90, -66]], 9.4, 4.6, { flat: 0.68 }), // the back of it, down over the gaskin
];
const GASKIN = [
  path('coat', [[16.4, 97, -48], [16.4, 82, -61.5], [15.8, 60, -81.6]], 8.4, 4.4, { flat: 0.78 }),
  path('coat', [[16.2, 94, -60], [16, 76, -74]], 7, 4.4, { flat: 0.84 }), // the muscle behind
  path('coat', [[15.8, 84, -69], [15.6, 74, -80], [15.6, 64, -87]], 3.6, 2.1), // the great tendon to the point of the hock
];
function thigh(F) {
  return carveForm({
    K: 0.96, pivot: CARVED.legB, box: [5, 28, 82, 134, -90, -36], blend: 6, core: F.C.coatDeep, skin: 2, shapes: THIGH,
    paint: (q) => (q.d > 0 ? 0 : legPaint(F, q, true)),
  });
}
function gaskin(F) {
  return carveForm({
    K: 0.96, pivot: CARVED.gasB, box: [6, 27, 54, 108, -94, -37], blend: 4.4, core: F.C.coatDeep, skin: 2, shapes: GASKIN,
    paint: (q) => (q.d > 0 ? 0 : legPaint(F, q, true)),
  });
}

/** Leg wear at a point: the bay's green wraps, the warhorses' greaves with a guard over the joint. */
function legWear(F, q, hind) {
  const { alpha, T } = F;
  const { x, y, z, d } = q;
  const [cx, cz] = hind ? [15.5, -83.6] : [13, 48.4];
  if (!alpha) {
    if (y < 26 || y > 44 || d > 1.5) return 0;
    const e = Math.min(y - 26, 44 - y);
    if (e < 0.8 && d > 0.8) return 0;
    if (e < 1.8) return T.trim;
    const turn = frac((y + (Math.atan2(z - cz, x - cx) / (Math.PI * 2)) * 5) / 5);
    if (turn < 0.16) return T.clothLo;
    // The lap of each turn stands a little proud of the last.
    return d > 1.6 - turn * 0.7 ? 0 : F.cloth(q, q.ny, 0.1 + turn * 0.18);
  }
  const out = x - cx;
  const front = hind ? -(z - cz) : z - cz;
  const cop = Math.hypot(y - (hind ? 57.5 : 53.5), out * 0.7);
  if (front > 0.4 && cop < 7 && d < 2.1) {
    if (cop < 1.6) return F.gem;
    if (cop < 2.7) return T.brassHi;
    if (cop > 5.5) return d > 1.4 && cop > 6.3 ? 0 : F.trim(x, y, z, false);
    return F.steel(x, y, z, 0.62 + q.ny * 0.36);
  }
  if (y < 25 || y > 46.6 || d > 2.1) return 0;
  const e = Math.min(y - 25, 46.6 - y);
  if (e < 0.7 && d > 1.2) return 0;
  if (e < 1.9) return F.trim(x, y, z, d > 1 && e > 0.7);
  if (Math.abs(out) < 0.7 && front > 2) return T.band ?? T.trim2;
  if (d > 1.7) return 0;
  if (Math.abs(y - 36) < 0.6) return T.steelDeep;
  // Grooved down their length.
  const groove = tri((Math.atan2(out, front) / Math.PI) * 4.5) < 0.22;
  return F.steel(x, y, z, (groove ? 0.16 : 0.5) + front * 0.045 + (y > 36 ? 0.12 : 0));
}

function shin(F, hind) {
  const [cx, top] = hind ? [15.5, 57] : [13, 53];
  const zc = hind ? -84 : 48.8;
  const shapes = hind
    ? [
      ell('coat', [15.6, 56.6, -83.6], [4.9, 6.4, 6]),
      ell('coat', [15.6, 61, -89.8], [3, 4.4, 3.2]), // the point of the hock
      loft('coat', 'y', [[17, 15.5, -82.8, 3.9, 4, 4.4], [24, 15.5, -82.8, 3.5, 3.6, 3.4], [36, 15.5, -83.2, 3.4, 3.6, 3], [48, 15.5, -83.9, 4, 4, 3.8]]),
      path('coat', [[15.5, 50, -88.6], [15.5, 34, -87.6], [15.5, 21, -86.8]], 2.2, 2.3),
    ]
    : [
      ell('coat', [13, 53, 49], [5, 5.8, 5.2]),
      ell('coat', [13, 51.6, 44.4], [3.2, 4, 2.8]),
      loft('coat', 'y', [[17, 13, 48.6, 3.9, 4, 4.2], [24, 13, 48.6, 3.4, 3.5, 3.2], [36, 13, 48.6, 3.3, 3.5, 3], [48, 13, 48.6, 4.2, 4.2, 4]]),
      path('coat', [[13, 47, 44.8], [13, 34, 44.6], [13, 21, 44.6]], 2.1, 2.3),
    ];
  return carveForm({
    K: 1.06, pivot: hind ? CARVED.lowB : CARVED.lowF, box: [cx - 9, cx + 9, 14, top + 12, zc - 13, zc + 10], blend: 1.9, shell: 2.3, core: F.C.coatDeep, skin: 1.8, shapes,
    paint: (q) => {
      const c = legWear(F, q, hind);
      if (c) return lit(c);
      return q.d > 0 ? 0 : legPaint(F, q, hind);
    },
  });
}

/** Under the fetlock: the sloping pastern, with the feathering of a heavy horse. */
function foot(F, hind) {
  const { alpha, C } = F;
  const cx = hind ? 15.5 : 13;
  const zf = hind ? -83 : 48.2;
  const shapes = [
    ell('coat', [cx, 18.8, zf - 0.4], [4.5, 4.9, 5.2]),
    path('coat', [[cx, 17, zf + 0.8], [cx, 7.6, zf + 6.6]], 3.7, 4.6),
    ell('ergot', [cx, 14.8, zf - 4.6], [1.8, 2, 1.8], { hard: true }),
  ];
  if (alpha) {
    // Feathering: long hair from the back and sides of the fetlock, falling over the hoof.
    const { n, y: high } = F.R.hair ?? { n: 13, y: 23.5 };
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * 3.9;
      const [sx, sz] = [Math.sin(a), -Math.cos(a)];
      const y0 = high - Math.abs(a) * 2 - h1(i, 72) * 2;
      const low = 4 + Math.abs(a) * 1.5 + h1(i, 73) * 2;
      shapes.push(lock([[cx + sx * 3.4, y0, zf + sz * 3.6], [cx + sx * 6.4, y0 * 0.62, zf + sz * 6 + 1.6], [cx + sx * 8, low, zf + 5.4 + sz * 9]], 2.1, 200 + i + (hind ? 40 : 0), 0.35, 1.4));
    }
  }
  const own = F.R.foot?.(cx, zf, hind);
  if (own) shapes.push(...own);
  return carveForm({
    K: 1.06, pivot: hind ? CARVED.footB : CARVED.footF, box: own ? [cx - 11, cx + 14, 1, 37, zf - 20, zf + 15] : [cx - 11, cx + 11, 1, 27, zf - 12, zf + 15], blend: 2.4, core: C.coatDeep, skin: 1.8, shapes,
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'hair' ? F.hair(q) : q.tag === 'own' ? lit(q.shape.paint(F, q, q.ny)) : q.tag === 'ergot' ? C.ergot : legPaint(F, q, hind)),
  });
}

/** The hoof, under the band the horn grows from. */
function hoofPiece(F, hind) {
  const { alpha, C, T } = F;
  const cx = hind ? 15.5 : 13;
  const zh = hind ? -75 : 56.2;
  const pale = hind && !alpha;
  const shapes = [
    ell('coat', [cx, 9.4, zh - 1.4], [4.7, 2.6, 5], { hard: true }),
    hoop('band', [cx, 9.4, zh - 0.4], 4.6, 1.1, 'y', { sq: 1.08 }),
    hoof(cx, zh),
    ell('heel', [cx - 2.5, 3.8, zh - 5.4], [2.3, 2.9, 2], { hard: true }), ell('heel', [cx + 2.5, 3.8, zh - 5.4], [2.3, 2.9, 2], { hard: true }),
  ];
  return carveForm({
    K: 1.06, pivot: hind ? CARVED.hoofB : CARVED.hoofF, box: [cx - 9, cx + 9, 0, 13, zh - 9, zh + 9.5], blend: 1, core: C.coatDeep, skin: 1.8, shapes,
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'coat') return legPaint(F, q, hind);
      if (tag === 'band') return pale ? C.whiteLo : F.point(q, q.ny, 0.24);
      if (tag === 'heel') return pale ? C.pinkLo : C.hoof;
      // An iron shoe, then the horn, ringed with growth and streaked where it is pale.
      if (y < 1.1) return lit(q.ny < -0.5 && Math.hypot(x - cx, z - zh - 1.4) < 4 ? C.sole : T.shoe ?? T.steel);
      const ring = tri(y / 2.9 + 0.2) < 0.26;
      const c = pale ? (vnoise(x * 0.9, 3, z * 0.9, 44) > 0.68 ? C.hoofPaleLo : C.hoofPale) : mix(C.hoof, C.hoofHi, y < 4.5 ? 0.9 : 0.45);
      return ring ? shade(c, 0.84) : c;
    },
  });
}

/* ------------------------------------------------------------ tail ------------------------------------------------------------ */

/** Where the tail's five bones part it, from the dock down: [top, bottom] of each, a little lapped. */
const CUTS = [[160, 126], [133.5, 103], [110.5, 80], [87.5, 56], [63.5, 0]];

function tail(F, n) {
  const { alpha, C, T } = F;
  const { end = alpha ? 22 : 34, wide = 1 } = F.R.tail ?? {};
  const [hi, lo] = CUTS[n];
  const cut = (s) => ({ ...s, d: (x, y, z) => Math.max(s.d(x, y, z), y - hi, lo - y) });
  const shapes = [];
  const N = alpha ? 24 : 21;
  for (let i = 0; i < N; i++) {
    // Locks in rings round the middle of the tail: short outside, long inside.
    const a = i * 2.39996;
    const ring = Math.sqrt((i + 0.5) / N);
    const [px, pz] = [Math.cos(a) * ring, Math.sin(a) * ring];
    const low = end + ring * 22 + h1(i, 61) * 9;
    shapes.push(cut(lock([
      [px * 3, 143, -94 + pz * 2.6], [px * 5 * wide, 132, -106.5 + pz * 4], [px * 7.4 * wide, 108, -114 + pz * 6 * wide], [px * 7.6 * wide + (h1(i, 64) - 0.5) * 2, 76, -116 + pz * 6 * wide], [px * 5.4 * wide + (h1(i, 62) - 0.5) * 4, low, -112.5 + pz * 4.4 + (h1(i, 63) - 0.5) * 4],
    ], 3.5, 300 + i, 0.45, 3.4)));
  }
  if (n === 0) {
    shapes.push(path('dock', [[0, 146.5, -89], [0, 137, -101]], 5.6, 5, { hard: true }));
    if (alpha) shapes.push(path('guard', [[0, 147, -89.6], [0, 140.6, -97.4]], 7, 6.2, { hard: true }));
  }
  return carveForm({
    K: 0.92, pivot: [0, ...DOCK[n]], box: [-14 * wide, 14 * wide, Math.max(lo - 1, end - 8), Math.min(hi, 156) + 1, -122 - 6 * wide, -80], shapes, core: shade(C.mane, 0.6), skin: 1.8,
    paint: (q) => {
      if (q.d > 0) return 0;
      if (q.tag === 'dock') return F.point(q, q.ny, 0.1);
      if (q.tag === 'guard') {
        const t = q.shape.along(q.x, q.y, q.z);
        return lit(Math.abs(t - 0.5) > 0.38 || Math.abs(t - 0.5) < 0.08 ? F.trim(q.x, q.y, q.z, q.ny > 0.5) : F.steel(q.x, q.y, q.z, 0.55 + q.ny * 0.36));
      }
      return F.hair(q);
    },
  });
}

/** What a token warhorse has over its quarters, the left one of the two. */
function wing(F) {
  const { box, shapes } = F.R.wing;
  return carveForm({ K: 1.06, pivot: pivotOf('wingL'), box, shapes, core: F.T.steelDeep, skin: 1.4, paint: (q) => (q.d > 0 ? 0 : lit(q.shape.paint(F, q, q.ny))) });
}

/* ------------------------------------------------------------ assembly ------------------------------------------------------------ */

/**
 * Carves a horse in the given look, a piece at every `next()`, so it can be done between frames. The last returns
 * { spec, geos, size, tris } as beastKit's instantiate reads it, and where the medallions' floors are.
 */
export function* horseSteps(look, size) {
  const F = finishes(look);
  let tack;
  const leg = (id, make, hind) => [`${id}L`, () => make(F, hind), { twin: `${id}R` }];
  const k = yield* joinSteps(SPEC, size, [
    ['body', () => trunk(F)], ['body', () => (tack = saddle(F, look)).M],
    ['stirL', () => stirrupPiece(F), { twin: 'stirR' }],
    ...(look.alpha ? [['capeL', () => capePiece(F), { twin: 'capeR' }], ['bib', () => bibPiece(F)]] : []),
    ...(F.R.wing ? [['wingL', () => wing(F), { twin: 'wingR' }]] : []),
    ['neck', () => neck(F, look), { angle: NECK.angle }], ['mane', () => mane(F, look), { angle: NECK.angle }],
    ['head', () => head(F, look), { angle: HEAD.angle }], ['jaw', () => jaw(F), { angle: HEAD.angle }], ['lidL', () => lid(F), { angle: HEAD.angle, twin: 'lidR' }],
    ['lock', () => topknot(F, look), { angle: HEAD.angle }], ['earL', () => ear(F), { twin: 'earR' }],
    leg('legF', foreleg), leg('lowF', shin, false), leg('footF', foot, false), leg('hoofF', hoofPiece, false),
    leg('legB', thigh), leg('gasB', gaskin), leg('lowB', shin, true), leg('footB', foot, true), leg('hoofB', hoofPiece, true),
    ...TAILS.map((id, n) => [id, () => tail(F, n)]),
  ]);
  return { ...k, crestZ: tack.crestZ, croupY: tack.croupY };
}
