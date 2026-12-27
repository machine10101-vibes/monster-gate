import { BARREL, EMBER, FACE, FINE, JAW, K, LEATHER, belt, bootC, bootOf, dwarfEye, gloveOf, hairC, jawOf, joinDwarf, mawAt, neck, plait, plaitC, shinOf, skullOf, thighOf } from './dwarfForm.js';
import { COAL, peak } from './delvePaint.js';
import { ell, hoop, horn, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { cloth, fist, foreArm, lit, metal, skinC, upperArm } from './manForm.js';
import { crackAt, edged, keeled, lapped, mail, solid, steel } from './plateForm.js';

/**
 * Black Rock, the Dark Dwarf King, carved in pieces over the dwarf of src/entities/dwarfForm.js: black plate rimmed with gold,
 * the crags of his own mountain on his shoulders with fire in their seams, a crown that is the mountain itself, split from its
 * peak to its foot, a beard like a fall of coal with the coals still live in it, a blood-dark mantle under grey fur, and a
 * warhammer whose head is a block of the rock he is named for.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

const NIGHT = [0x0b090a, 0x161215, 0x241e22, 0x393036, 0x5c5056, 0x9d9088];
const GOLD = [0x311904, 0x5c3607, 0x8a580d, 0xb67d1b, 0xdaa336, 0xf6cf6c];
const ROCK = [0x0c0a0b, 0x181416, 0x272123, 0x3b3334, 0x574d4b, 0x847872];
const BLOOD = [0x120203, 0x260507, 0x3f090a, 0x5c0f0e, 0x7c1814, 0xa02c1e];
const FUR = [0x1d1a1a, 0x38332f, 0x5a5249, 0x82786b, 0xaca08f, 0xd8cdb9];
/** His face might have been cut from the wall behind him. */
const STONE = [0x2a2021, 0x4c3f3c, 0x74645c, 0x9b897c, 0xbdab9a, 0xdccbb6];
/** His brows and moustache have burnt out: ash, over the coal of his beard. */
const ASH = [0x2c2827, 0x4a4442, 0x6d6662, 0x918983, 0xb4aca3, 0xd6cec2];

const night = (q, more = 0) => steel(NIGHT, q, more);
const gold = (q, more = 0) => metal(GOLD, q, more);
const chain = (q, more = 0) => mail(NIGHT, q, more);
/** Black plate, its rim turned over in gold. */
const plate = (q, w = 0.6, more = 0) => edged(q, (p, m) => night(p, m + more), gold, w);
const hollow = (q, at = 0.9) => q.shape.deep?.(q.x, q.y, q.z) > at;

/** Rock as it breaks: flat faces and sharp steps, and fire far down in the seams. */
const broken = (x, y, z, s = 0) => 0.9 * (vnoise(x * 0.42, y * 0.42, z * 0.42, 31 + s) - 0.5) + 0.7 * abs(vnoise(x * 0.85, y * 0.6, z * 0.85, 37 + s) - 0.5);
const seam = (x, y, z, s = 0) => abs(vnoise(x * 0.34, y * 0.24, z * 0.34, 41 + s) - 0.5);
const rock = (q, w = 0.02, s = 0, more = 0) => {
  const v = seam(q.x, q.y, q.z, s);
  if (v < w) return EMBER[v < w * 0.45 ? 2 : 1];
  return toneAt(ROCK, lit(q, more + (v < w * 2.4 ? -0.24 : 0) + 0.18 * (vnoise(q.x * 1.6, q.y * 1.6, q.z * 1.6, 5) - 0.5), { base: 0.42, top: 0.34, fold: 0.5, mottle: 0.2, size: 1.4 }));
};
const crag = (at, way, long, r, s = 0) => { const h = horn('rock', at, way, long, r); return { ...h, hard: true, seed: s, d: (x, y, z) => h.d(x, y, z) - broken(x, y, z, s) * min(1.3, r * 0.5) }; };

/** The mark of the Delve in gold, the split in it burning. */
const SPLIT = [{ pts: [[0, 5.2], [0.6, 4.1], [-0.55, 3], [0.5, 1.9], [-0.4, 0.9], [0.15, -0.2]], w0: 0.26, w1: 0.7 }];
const seal = (q, u, v, r = 1) => {
  const d = peak(u, v, r);
  if (d > 0) return 0;
  const c = crackAt(SPLIT, u / r, v / r);
  if (c < 1) return EMBER[c < 0.5 ? 3 : 2];
  return c < 1.9 ? NIGHT[0] : gold(q, d > -0.8 ? 0.16 : -0.06);
};

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const breast = keeled(BARREL, 0.5, 2.6);
const lames = lapped(BARREL, 2.3, 0.6, { from: -2.8, dip: 0.12 });
const chest = () => ({
  K, box: [-12.4, 12.4, -3, 21.6, -10.6, 9.8], blend: 1.1, core: NIGHT[0], skin: 1.6,
  shapes: [
    BARREL, neck(),
    solid('lame', lames, 1, (x, y) => max(y - 4.8, -2.8 - y)),
    solid('breast', breast, 1.9, (x, y, z) => max((z > 0 ? 3.4 + abs(x) * 0.12 : 4.4) - y, y - 12.4 + abs(x) * 0.05, abs(x) - 8.6)),
    // Two plates over the breast, folded like the wings of a gate.
    pair(solid('gate', keeled(BARREL, 0.3, 2.6), 2.6, (x, y, z) => max(1.6 - x, 5.4 + (8.2 - x) * 0.42 - y, y - 11.2 + x * 0.14, x - 8, 0.6 - z))),
    // The crest that stands up behind his head: the range his mountain stands in.
    ...[[0, 20.6, 2.5], [4, 18.4, 2.1], [-4, 18.4, 2.1], [6.9, 15.8, 1.7], [-6.9, 15.8, 1.7]].map(([x, top, w]) => {
      const f = (X, y, z) => max(abs(X - x) - w * min(1, max(0, (top - y) / 4.6)) - 0.1, 9.6 - y, z + 1.6);
      return { tag: 'crest', hard: true, d: (X, y, z) => max(abs(hypot(X / 1.24, z - 0.6) - 7.5 - (y - 10) * 0.12) - 0.55, f(X, y, z)), edge: (X, y, z) => -f(X, y, z) };
    }),
    // Grey fur round it and over both shoulders to the chain that holds the mantle.
    { tag: 'fur', d: (x, y, z) => { const a = path('', [[-6.4, 9.6, 5.4], [-7.8, 12.2, 1.4], [-6.4, 13, -4.4], [0, 13, -7.2], [6.4, 13, -4.4], [7.8, 12.2, 1.4], [6.4, 9.6, 5.4]], 2.1, 2.1); return a.d(x, y, z) - 0.9 * (vnoise(x * 1.25, y * 0.42, z * 1.25, 9) - 0.4); } },
    ...[-1, 1].map((s) => ell('stone', [s * 6.2, 9.4, 7.5], [1.5, 1.5, 1.1], { hard: true })), ...[-1, 1].map((s) => hoop('gold', [s * 6.2, 9.4, 7.6], 1.75, 0.5, 'z')),
  ],
  paint(q) {
    const { x, y, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'skin': return skinC(STONE, q, -0.2);
      case 'crest': return plate(q, 0.7, 0.04);
      case 'fur': return toneAt(FUR, lit(q, (vnoise(x * 2.1, y * 0.5, q.z * 2.1, 17) - 0.5) * 0.7, { mottle: 0.1, fold: 0.34 }));
      case 'stone': return EMBER[hypot(x - Math.sign(x) * 5.8, y - 9.9) < 0.7 ? 3 : 2];
      case 'gold': return gold(q, 0.04);
      case 'gate': return hollow(q, 0.7) ? NIGHT[0] : plate(q, 0.62, 0.08);
      case 'breast': return hollow(q) ? NIGHT[0] : plate(q, 0.6, -0.04);
      case 'lame': return hollow(q) ? NIGHT[0] : lames.lame(x, y, q.z) < 0.2 ? night(q, 0.3) : night(q, 0);
      default: return chain(q);
    }
  },
});

const hips = () => ({
  K, box: [-10.6, 10.6, -6.6, 3.4, -9, 10.4], blend: 1.1, core: NIGHT[0], skin: 1.4,
  shapes: [
    loft('mail', 'y', [[-5, 0, 0.1, 6.6, 4.6, 4.8], [-2, 0, 0.2, 7.2, 5.6, 5], [2.4, 0, 0.3, 7.1, 6, 5]]), belt(0.2, 1.9, 1.1),
    // The buckle is a heartcoal as big as a hunter's fist, in a square of gold turned on its corner.
    { tag: 'gold', hard: true, d: (x, y, z) => max(abs(z - 8.6) - 0.9, abs(x) + abs(y - 0.1) - 4.1) }, ell('stone', [0, 0.1, 9.4], [1.9, 1.9, 0.9], { hard: true }),
    ...[-1, 1].flatMap((s) => [3.9, 6.6].map((x) => slab('gold', [s * x, 0.2, 7.4 - x * x * 0.075], [0.8, 1.35, 0.9], 0.3))),
  ],
  paint(q) {
    const { x, y, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'belt': return abs(y - 0.2) > 1.4 ? gold(q, -0.1) : night(q, 0.02);
      case 'gold': return gold(q, abs(abs(x) + abs(y - 0.1) - 3) < 0.35 ? -0.3 : 0.04);
      case 'stone': { const r = hypot(x + 0.4, y - 0.6); return EMBER[r < 0.7 ? 4 : r < 1.2 ? 3 : 2]; }
      default: return chain(q);
    }
  },
});

/** Faulds of black plate, each row edged in gold; blood-dark wool beneath them to his knees; and a broad tabard before him with the mark on it. */
const HEM = -10.2;
const skirts = () => {
  const bell = loft('wool', 'y', [[HEM, 0, 0, 9.6, 8.2, 8], [-6, 0, 0, 9, 7.4, 7.2], [-3, 0, 0.1, 8.2, 6.7, 6.2], [0.8, 0, 0.2, 7.3, 5.9, 5.3]]);
  const rows = lapped(bell, 3.5, 0.8, { from: -7.2, dip: 0.1 });
  const fold = (x, z) => sin(atan2(x, z) * 11);
  const low = (x) => HEM - 0.4 + abs(x) * 0.5;
  return {
    K, box: [-11.4, 11.4, HEM - 1, 1.2, -10.2, 11], blend: 0.2, core: BLOOD[0],
    shapes: [
      { tag: 'wool', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.25 * fold(x, z) * ramp01(-4, -10, y)) - 0.44, y - 0.4, HEM + 0.5 * vnoise(x, 0, z, 6) - y) },
      { tag: 'fauld', hard: true, d: (x, y, z) => max(abs(rows.d(x, y, z) - 1) - 0.55, y - 0.4, -7 + abs(x) * 0.1 - y, z > 0 ? 3.6 - abs(x) : -9) },
      { tag: 'tabard', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 1.5) - 0.5, abs(x) - 4.7 + y * 0.03, y - 0.4, low(x) - y, -z) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'fauld') return rows.lame(x, y, z) < 0.2 ? gold(q, -0.02) : night(q, 0);
      if (q.tag === 'tabard') {
        const w = min(4.7 - y * 0.03 - abs(x), y - low(x));
        if (w < 0.7) return gold(q, 0.04);
        return (z > 0 && seal(q, x, y + 8.6, 1.12)) || cloth(BLOOD, q, w < 1.2 ? -0.26 : 0.02);
      }
      return y < HEM + 1.7 ? gold(q, -0.16) : cloth(BLOOD, q, 0.12 * fold(x, z));
    },
  };
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const DOME = loft('helm', 'y', [[-1, 0, -0.5, 4.5, 4.5, 4.8], [4, 0, -0.5, 4.85, 4.6, 5.1], [6.8, 0, -0.5, 4.7, 4.6, 4.9], [8.8, 0, -0.5, 3.9, 3.8, 4], [10.2, 0, -0.5, 2.4, 2.4, 2.5]]);
const opening = (x, y, z) => (z > 0 ? max(abs(x) - 3.7, y - 6.3) : 9);
/** The crown: peaks round his brow, the highest before him. [how far round, how high, how steep]. */
const PEAKS = [[0, 8.8, 1.7], [0.62, 5.4, 1.75], [1.22, 6.6, 1.75], [1.8, 4.6, 1.7], [2.4, 5.2, 1.7], [PI, 4.6, 1.6]];
const FOOT = 6.6;
const crownTop = (x, z) => {
  const a = abs(atan2(x, z + 0.5));
  let top = 1.6;
  for (const [at, high, steep] of PEAKS) top = max(top, high - steep * abs(a - at) * 5.7);
  return FOOT + top;
};
const CROWN_SPLIT = [{ pts: [[0, 14.6], [0.5, 13], [-0.5, 11.6], [0.42, 10.2], [-0.2, 9.2]], w0: 0.2, w1: 0.6 }];
const head = () => ({
  K: FACE, box: [-8, 8, -5.2, 16, -8.2, 11], shell: 0.45, blend: 0.7, core: STONE[0], skin: 1.5,
  shapes: [
    ...skullOf(),
    // Brows like a ledge with snow blown off it.
    pair(path('ash', [[0.8, 5.35, 4.2], [2, 5.95, 4.1], [3.2, 5.8, 3.4], [4.3, 5, 3]], 0.8, 0.4)),
    solid('helm', DOME, 0.4, (x, y, z) => max((z > 0 ? 0.6 : -1) - y, 0.55 - opening(x, y, z), y - 10.4)),
    { tag: 'crown', hard: true, d: (x, y, z) => max(abs(hypot(x, (z + 0.5) * 0.98) - 5.75 - (y - FOOT) * 0.13 - 0.3 * abs(vnoise(x * 0.9, y * 0.7, z * 0.9, 3) - 0.5)) - 0.62, FOOT - y, y - crownTop(x, z)), edge: (x, y, z) => (crownTop(x, z) - y) * 0.55 },
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x, (z + 0.5) * 0.98) - 5.9) - 0.75, abs(y - FOOT - 0.5) - 0.85) },
    ell('stone', [0, 8.1, 5.9], [1.35, 1.35, 1], { hard: true }), ...[1.22, 2.4].map((a) => pair(ell('stone', [sin(a) * 6.5, FOOT + 1.5, cos(a) * 6.5 - 0.5], [1, 1.1, 1], { hard: true }))),
    // Plates down over his cheeks, and mail over his neck.
    pair({ tag: 'cheek', hard: true, d: (x, y, z) => max(abs(DOME.d(x, max(0.4, y), z) - 0.6) - 0.6, y - 6.2, -3 + max(0, z - 1.4) * 0.9 - y, 3.6 - x, abs(z - 0.4) - 3), edge: (x, y, z) => min(y + 3 - max(0, z - 1.4) * 0.9, 3 - abs(z - 0.4)) }),
    { tag: 'mail', hard: true, d: (x, y, z) => max(abs(hypot(x, (z + 0.5) * 0.96) - 4.9 + y * 0.16) - 0.45, y - 1.4, -3.4 - y, z + 0.4 - abs(x) * 0.2) },
    // A moustache that goes down either side of his mouth like two ropes, gold on the ends.
    pair(path('ash', [[0.3, 1.8, 4.9], [1.5, 1.6, 6.2], [3, 0.7, 7.6], [4.1, -1.3, 8.7], [4.4, -4.4, 9.4]], 1.3, 0.66, { hard: true })), pair(hoop('gold', [4.25, -2.7, 9.1], 1.05, 0.5, 'y')),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    const eye = z > 1.6 && !/helm|crown|band|cheek|ash|gold|stone/.test(q.tag) && dwarfEye(x, y, EMBER, { wide: 1, high: 0.54 });
    if (eye) return eye;
    switch (q.tag) {
      case 'helm': return opening(x, y, z) < 0.9 ? gold(q, -0.1) : night(q, -0.06);
      case 'crown': {
        const c = z > 3 ? crackAt(CROWN_SPLIT, x, y) : 9;
        if (c < 1) return EMBER[c < 0.5 ? 3 : 2];
        return hypot(x, z + 0.5) < 5.6 + (y - FOOT) * 0.13 ? gold(q, -0.2) : edged(q, (p, m) => toneAt(ROCK, lit(p, m + (c < 2 ? -0.24 : 0.02), { base: 0.42, top: 0.2, front: 0.16, mottle: 0.24, size: 1.3 })), gold, 0.5);
      }
      case 'band': return abs(((atan2(x, z + 0.5) * 3.2 + 40.5) % 1) - 0.5) < 0.12 ? gold(q, -0.26) : gold(q, 0.06);
      case 'stone': return EMBER[y > 8.3 ? 3 : 2];
      case 'cheek': return edged(q, night, gold, 0.6);
      case 'mail': return chain(q);
      case 'gold': return gold(q, 0.06);
      case 'ash': return hairC(ASH, q, abs(x) * 5 + y * 1.6, 0.06);
      case 'brow': return hairC(ASH, q, x * 7, -0.1);
      default: {
        if (mawAt(x, y, z)) return 0x140809;
        // Lines in it as if the frost had been at it.
        const line = abs(vnoise(x * 0.9 + 7, y * 0.55, z * 0.9, 51) - 0.5) < 0.035;
        return skinC(STONE, q, (q.tag === 'nose' ? 0.24 : 0.14) + (line ? -0.24 : 0));
      }
    }
  },
});

/** The beard: a wall of coal from ear to ear, three ropes of it down past his belt and two shorter, in cuffs of gold; low in it the coals are live. */
const BEARD_AT = [0, -4, 3];
const MID = [[0, 2, 1], [0, -2, 3.6], [0, -6.4, 5.4], [0, -10.8, 5.9], [0, -15.4, 5.6]];
const NEXT = [[2.9, 2, 0.6], [3.7, -2, 3], [4.1, -6.2, 4.6], [4.4, -10, 5], [4.5, -12.6, 4.9]];
const LAST = [[5, 2.2, -0.4], [6.4, -0.6, 1.6], [7, -4, 3], [7.4, -7.6, 3.6]];
const beard = () => {
  const cuff = (pts, t, r, h = 0.9) => { const s = path('', pts, r, r * 0.72); return { tag: 'gold', hard: true, d: (x, y, z) => max(s.d(x, y, z), abs(s.along(x, y, z) - t) * 15 - h) }; };
  return {
    K: 2.4, box: [-9.8, 9.8, -19.2, 4.4, -2.6, 9.2], blend: 0.5, core: COAL[0], skin: 1.4,
    shapes: [
      loft('root', 'y', [[-7, 0, 4.6, 3.6, 1.6, 1.8], [-4.4, 0, 3.9, 5.2, 2.4, 2.4], [-1.4, 0, 2.4, 5.5, 2.6, 2.4], [1.4, 0, 0.8, 4.9, 2.2, 2.2], [2.6, 0, 0.2, 4.2, 1.4, 1.8]]),
      plait('plait', MID, 2.9, 1.9, 7), pair(plait('plait', NEXT, 2.3, 1.4, 6)), pair(plait('plait', LAST, 1.8, 1, 4)),
      cuff(MID, 0.52, 3.3, 1.1), cuff(MID, 0.9, 2.95, 1.1), pair(cuff(NEXT, 0.9, 2.6)), pair(cuff(LAST, 0.88, 2)),
      horn('tail', [0, -15, 5.6], [0, -1, 0], 3.4, 1.7), pair(horn('tail', [4.5, -12.4, 4.9], [0.05, -1, 0], 2.6, 1.2)), pair(horn('tail', [7.4, -7.4, 3.6], [0.1, -1, 0.1], 2.4, 0.95)),
      ell('stone', [0, -6.9, 8.2], [1.1, 1.1, 0.8], { hard: true }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'gold') return gold(q, abs(((atan2(abs(x) - (abs(x) > 5.6 ? 7.2 : abs(x) > 2.4 ? 4.3 : 0), z - 4) * 2 + 40) % 1) - 0.5) < 0.12 ? -0.2 : 0.08);
      if (q.tag === 'stone') return EMBER[3];
      // Deep in the folds, and more of them the lower you look, coals that have not gone out.
      const live = vnoise(x * 0.9, y * 0.9, z * 0.9, 61) + 0.24 * ramp01(-5, -16, y);
      if (q.tag === 'plait' && q.crease > 0.45 && live > 0.72) return EMBER[live > 0.8 ? 2 : 1];
      if (q.tag === 'tail') return q.shape.along(abs(x), y, z) > 0.62 ? EMBER[q.shape.along(abs(x), y, z) > 0.8 ? 1 : 0] : hairC(COAL, q, x * 6, 0);
      if (q.tag === 'root') return hairC(COAL, q, x * 3.6 + 0.5 * sin(y * 0.8), 0.04);
      const k = abs(x) > 5.6 ? 4 : abs(x) > 2.4 ? 6 : 7;
      return plaitC(COAL, k < 7 ? { ...q, x: abs(x) } : q, k);
    },
  };
};

/* ------------------------------------------------------------ what he wears ------------------------------------------------------------ */

/** The mantle, from his shoulders to his heels, the mark across the back of it in gold. */
const CAPE_AT = [0, 11.6, -7.4];
const cape = () => {
  const LOW = -25;
  const half = (y) => 8.2 + 5.2 * ramp01(0, LOW, y);
  const fold = (x, y) => cos(x * 0.86 + 0.9 * vnoise(y * 0.07, 0, 0, 5)) * (0.25 + 0.75 * ramp01(-3, -18, y));
  const mid = (x, y) => -0.8 - 3.4 * ramp01(-1, LOW, y) + max(0, abs(x) - 6) ** 2 * 0.075 + 0.6 * fold(x, y);
  // Torn along the hem, from years of being walked on by himself.
  const hem = (x) => LOW + 2 * vnoise(x * 0.7, 0, 0, 8) + max(0, abs(x) - 9) * 0.4 + (abs(x - 5.6) < 0.7 ? 2.4 : 0);
  return {
    K: 1.8, box: [-13.8, 13.8, LOW - 0.2, 1.4, -6.6, 5], blend: 0.2, core: BLOOD[0],
    shapes: [{ tag: 'cape', hard: true, d: (x, y, z) => max(abs(z - mid(x, y)) - 0.56, (abs(x) - half(y)) * 0.8, y - 1, hem(x) - y) }],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      if (z > mid(x, y) + 0.18) return toneAt(FUR, lit(q, -0.26 - 0.12 * fold(x, y)));
      const v = min(y - hem(x), half(y) - abs(x));
      if (v < 1) return gold(q, 0);
      if (v > 1.8 && v < 2.4) return gold(q, -0.16);
      const s = seal(q, x, y + 19.4, 1.95);
      return s || cloth(BLOOD, q, 0.04 - 0.18 * fold(x, y));
    },
  };
};

/** Over his left shoulder a crag of the mountain itself, in a cradle of black plate; over the right the crag is broken away, and the hammer lies where it was. */
const CAP = [10.2, 11, 0.2];
const pauldron = (side) => () => {
  const top = ell('', [1.4, 0, 0], [5.9, 4.7, 6.3]);
  const under = [[2, -2.6, 5.4], [1.8, -5, 4.9]];
  const crags = side < 0
    ? [crag([0.2, 1.6, 0.2], [0, 1, 0.02], 11.4, 3.9, 1), crag([3.9, 1.2, 2.6], [0.4, 1, 0.22], 8.2, 3, 2), crag([3.7, 1.2, -2.8], [0.38, 1, -0.3], 7.6, 3, 3), crag([5.4, -0.4, 0], [1, 0.8, 0], 6.6, 2.8, 4)]
    : [crag([4.6, 1, 2.6], [0.8, 1, 0.3], 6.4, 2.8, 5), crag([4.8, 0.8, -2.4], [0.8, 1, -0.3], 6, 2.7, 6), crag([5.8, -0.8, 0.2], [1, 0.5, 0], 5.8, 2.7, 7)];
  return {
    K, box: [-6.4, 12, -8.8, 13.4, -7.8, 7.8], blend: 0.4, core: NIGHT[0], skin: 1.6,
    shapes: [
      solid('cap', top, 0.5, (x, y, z) => max(-1 - y + abs(z) * 0.16, (-3.6 - x) * 0.9)),
      ...under.map(([x, y, r], i) => solid(i ? 'cap' : 'lame', ell('', [x, y, 0], [r, r - 0.6, r + 0.4]), 0.4, (X, Y, z) => max(y - 2.4 - Y + abs(z) * 0.22, Y - y - 1.6, (-0.7 - X) * 0.9))),
      ...crags, path('gold', [[-2.6, 2.6, 5.2], [2, 2.2, 6.6], [6, 0.6, 5]], 0.7, 0.7, { hard: true }), path('gold', [[-2.6, 2.6, -5.2], [2, 2.2, -6.6], [6, 0.6, -5]], 0.7, 0.7, { hard: true }),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'rock' ? rock(q, 0.024, q.shape.seed, 0.06) : q.tag === 'gold' ? gold(q, 0.04) : hollow(q, 0.8) ? NIGHT[0] : q.tag === 'lame' ? edged(q, night, (e) => night(e, 0.34), 0.6) : plate(q, 0.75, 0.04)),
  };
};
/** The same piece turned over for his left. */
const flip = (form) => ({
  ...form, box: [-form.box[1], -form.box[0], ...form.box.slice(2)], shapes: form.shapes.map((s) => ({ ...s, d: (x, y, z) => s.d(-x, y, z) })),
  paint: (q) => form.paint({ ...q, x: -q.x, nx: -q.nx }),
});

const arm = (side) => () => {
  const on = upperArm('plate', side, 1.5);
  return {
    K, box: [-5.4, 5.4, -10, 3.8, -5.4, 5.4], shell: 0.5, blend: 1.1, core: NIGHT[0], skin: 1.4,
    shapes: [...on, hoop('gold', [0, -6.8, 0], 3.3, 0.5, 'y')],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'gold' ? gold(q, 0) : q.y > -4 ? chain(q) : night(q, 0)),
  };
};
/** Bracers cut with runes that burn. */
const RUNES = [[[0, 0], [0, 2.4]], [[0, 2.4], [1, 1.5]], [[0, 1.3], [1, 0.4]]];
const runeAt = (u, v) => { let best = 9; for (const [a, b] of RUNES) { const [vx, vy] = [b[0] - a[0], b[1] - a[1]]; const k = min(1, max(0, ((u - a[0]) * vx + (v - a[1]) * vy) / (vx * vx + vy * vy))); best = min(best, hypot(u - a[0] - vx * k, v - a[1] - vy * k)); } return best; };
const rune = (u, v, step = 3.4) => { const n = floor(u / step); const w = u - n * step - step * 0.36; return runeAt(n % 2 ? w : 0.8 - w, n % 3 ? v : 2.4 - v); };
const fore = (side) => () => {
  const bar = loft('brace', 'y', [[-7.8, 0, 0, 3.1, 3.1, 3.1], [-4.6, 0, 0, 3.8, 3.7, 3.7], [-1.2, 0, 0, 4.5, 4.3, 4.4], [0.6, 0, 0, 4.7, 4.4, 4.6]]);
  return {
    K: 2.2, box: [-6.8, 6.8, -8.8, 4.4, -7.8, 5.6], blend: 0.9, core: NIGHT[0], skin: 1.4,
    shapes: [
      ...foreArm('mail', 1.5), solid('brace', bar, 0.2, (x, y) => max(-7.7 - y, y - 0.6)), ell('mail', [0, 0.4, 0], [3.6, 3.4, 3.6]),
      ...[-7, -0.2].map((y, i) => ({ tag: 'gold', hard: true, d: (x, Y, z) => max(abs(bar.d(x, Y, z) - 0.4) - 0.5, abs(Y - y) - 0.6 - i * 0.1) })), crag([0, 0.2, -3.4], [side * 0.15, 0.5, -1], 4.2, 1.9, 8),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'gold') return gold(q, 0.02);
      if (q.tag === 'rock') return rock(q, 0.02, 8, 0.1);
      if (q.tag !== 'brace') return chain(q);
      const r = 1.5 * rune((atan2(q.x, q.z) * 3.9 + 40.8) / 1.5, (q.y + 5.6) / 1.5);
      return r < 0.36 ? EMBER[2] : night(q, r < 0.8 ? -0.34 : 0.04);
    },
  };
};
const hand = (side) => gloveOf(() => [...fist(side, 1.5), slab('plate', [side * 2.05, 0.1, 0], [0.55, 1.5, 2], 0.3), ...[-1.6, -0.55, 0.55, 1.6].map((z) => horn('knuckle', [side * 1.7, -1.5, z], [side, -0.6, 0], 1.5, 0.62)), hoop('knuckle', [0, 2.4, 0], 2.2, 0.55, 'y')], (q) => (q.tag === 'knuckle' ? gold(q, 0.08) : night(q, 0.08)), (q) => night(q, 0.12));

const leg = (side) => () => ({ K, box: [-5.6, 5.6, -9.6, 3.6, -5.4, 5.4], shell: 0.45, blend: 1.1, core: NIGHT[0], shapes: thighOf('mail', side, 1.02), paint: (q) => (q.d > 0 ? 0 : chain(q, -0.06)) });
const calf = () => () => {
  const on = shinOf('mail', 1.16)[0];
  const greave = keeled(on, 0.6, 1.6);
  return {
    K, box: [-5.4, 5.4, -8.4, 5.6, -5, 7], blend: 0.8, core: NIGHT[0], skin: 1.4,
    shapes: [
      on, solid('greave', greave, 0.9, (x, y, z) => max(-6.9 - y, y + 0.4 - abs(x) * 0.3, (-1.6 - z) * 0.9)), solid('greave', ell('', [0, 0.9, 0.9], [3.6, 3.6, 3.3]), 0.4, (x, y, z) => max(0.6 - z, abs(x) - 3.3, y - 4, -2 - y)),
      crag([0, 2, 3.6], [0, 0.9, 1], 3.4, 1.7, 9), hoop('gold', [0, -6.8, 0], 3.1, 0.6, 'y'),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'mail' ? chain(q) : q.tag === 'gold' ? gold(q, 0) : q.tag === 'rock' ? rock(q, 0.02, 9, 0.1) : hollow(q, 0.8) ? NIGHT[0] : plate(q, 0.6, 0.04)),
  };
};
const foot = (side) => () => ({ K, box: [-4.6, 4.6, -3.1, 3, -4, 6.8], blend: 0.8, core: LEATHER[0], shapes: bootOf(side, { toe: 5.8, wide: 1.2 }), skin: 1.4, paint: (q) => (q.tag === 'cap' && q.d <= 0 ? (q.z < 2.4 ? gold(q, 0) : night(q, 0)) : q.tag === 'boot' && q.d <= 0 ? night(q, -0.02) : bootC(gold)(q)) });

/* ------------------------------------------------------------ his hammer ------------------------------------------------------------ */

const HEAD = 21.5;
const HALF = [4.7, 5.2, 8.6];
/** The hammer, his fist at the origin and its head up along y: a block of black rock bound in gold, a face of iron at either end, the fire of it showing through both cheeks, and a spike on top. */
const hammer = () => {
  const block = (x, y, z) => { const w = 1 - 0.16 * cos(min(1, abs(z) / 6.4) * PI * 0.5) ** 2; return max(abs(x) - HALF[0] * w, abs(y - HEAD) - HALF[1] * w, (abs(x) + abs(y - HEAD) - (HALF[0] + HALF[1]) * 0.8 * w) * 0.72, abs(z) - 6.6); };
  const die = (x, y) => max(abs(x) - 5.3, abs(y - HEAD) - 5.8, (abs(x) + abs(y - HEAD) - 8.6) * 0.72);
  return {
    K: 2.2, box: [-6, 6, -14, 33.4, -9.6, 9.6], blend: 0.3, core: NIGHT[0], skin: 1.6,
    shapes: [
      { tag: 'haft', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.25, -11.8 - y, y - HEAD) },
      ...[-10.4, -5.6, 7, 11.4].map((y) => hoop('gold', [0, y, 0], 1.4, 0.55, 'y')), ell('gold', [0, -12, 0], [2, 1.7, 2], { hard: true }), ell('stone', [0, -13, 0], [1.1, 0.9, 1.1], { hard: true }),
      { tag: 'rock', hard: true, d: (x, y, z) => block(x, y, z) - 0.9 * broken(x, y, z, 11) },
      ...[-1, 1].map((s) => ({ tag: 'die', hard: true, d: (x, y, z) => max(die(x, y) + max(0, z * s - 8.6) * 0.8, 6.9 - z * s, z * s - 9.2), edge: (x, y) => -die(x, y) })), ...[-1, 1].map((s) => ({ tag: 'gold', hard: true, d: (x, y, z) => max(die(x, y) - 0.25, abs(z * s - 6.6) - 0.72) })),
      // The mark on either cheek.
      pair({ tag: 'mark', hard: true, d: (x, y, z) => max(peak(z, y - HEAD + 3.3, 1.1), abs(x - 4.5) - 0.75) }),
      ...[-1, 1].map((s) => slab('gold', [0, HEAD - 6.9, s * 1.1], [1.5, 2.6, 0.7], 0.3)), slab('gold', [0, HEAD + 5.1, 0], [2.3, 0.9, 2.3], 0.4), horn('spike', [0, HEAD + 5.4, 0], [0, 1, 0], 7.6, 1.9),
    ],
    paint(q) {
      const { x, y, z, d } = q;
      if (d > 0) return 0;
      switch (q.tag) {
        case 'haft': return y > -5 && y < 6.4 ? toneAt(BLOOD, lit(q, abs(((y * 0.4 + atan2(x, z) / (2 * PI) + 20) % 1) - 0.5) < 0.12 ? -0.2 : 0.1)) : night(q, 0.06);
        case 'gold': return gold(q, abs(((atan2(x, y - HEAD) * 3 + 40) % 1) - 0.5) < 0.1 && y > HEAD - 6 ? -0.24 : 0.04);
        case 'stone': return EMBER[2];
        case 'die': {
          if (abs(z) < 8.8) return night(q, 0.24);
          const e = q.shape.edge(x, y, z);
          if (e < 0.8) return night(q, 0.4);
          // A ring of fire where it strikes.
          const r = abs(x) + abs(y - HEAD);
          return abs(r - 3.2) < 0.42 ? EMBER[2] : r < 1.1 ? EMBER[3] : night(q, 0.1);
        }
        case 'mark': return seal(q, z, y - HEAD + 3.3, 1.1) || gold(q);
        case 'spike': return q.shape.along(x, y, z) > 0.3 ? night(q, 0.34) : gold(q, 0);
        default: return rock(q, 0.05, 11, 0);
      }
    },
  };
};

/** The block he tears out of the floor and throws. */
const BLOCK = 8.4;
const boulder = () => {
  const b = ell('rock', [0, 0, 0], [BLOCK, BLOCK * 0.86, BLOCK * 0.94]);
  const flat = [[1, 0.3, 0.2, 6.6], [-0.7, 0.6, 0.4, 6.4], [0.2, -0.9, 0.5, 6], [-0.3, 0.2, -1, 6.4], [0.4, 0.9, -0.3, 6.2], [-0.8, -0.5, 0.6, 6.8]].map(([x, y, z, r]) => { const l = hypot(x, y, z); return [x / l, y / l, z / l, r]; });
  return {
    K: 1.6, box: [-10, 10, -9, 9, -10, 10], blend: 0.4, core: ROCK[0], skin: 1.8,
    shapes: [{ ...b, hard: true, d: (x, y, z) => max(b.d(x, y, z), ...flat.map(([a, c, e, r]) => a * x + c * y + e * z - r)) - 1.2 * broken(x, y, z, 21) }],
    paint: (q) => (q.d > 0 ? 0 : rock(q, 0.045, 21, 0.04)),
  };
};

/** Where the pieces that are his own hang; `head`: the middle of the hammer's head; `spike`: its point; `block`: how big the block he throws is. */
export const KING_AT = { jaw: JAW, beard: BEARD_AT, cap: CAP, cape: CAPE_AT, head: [0, HEAD, 0], spike: [0, HEAD + 13, 0], block: BLOCK };
const PIECES = {
  chest, hips, skirts, cape, head, jaw: jawOf(COAL, [], gold), beard, hammer, boulder, arm, fore, thigh: leg, shin: calf, foot, handR: hand(1), handL: hand(-1), pauldronR: pauldron(1), pauldronL: () => flip(pauldron(-1)()),
};

let form = null;
export function blackRockForm() {
  return (form ||= joinDwarf(PIECES, ['chest', 'hips', 'skirts', 'cape', 'head', 'jaw', 'beard', 'pauldronR', 'pauldronL', 'hammer', 'boulder']));
}
