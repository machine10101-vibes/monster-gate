import {
  BARREL, EMBER, FINE, JAW, K, LEATHER, WOOD, belt, bootC, bootOf, gloveOf, hairC, joinDwarf, leather, neck, plait, plaitC, shinOf, skullOf, thighOf, way,
} from './dwarfForm.js';
import { BRONZE, black, bronze, mark, peak } from './delvePaint.js';
import { ell, hoop, horn, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, cloth, cut, fist, foreArm, lit, skinC, upperArm, worked } from './manForm.js';
import { crackAt, edged, keeled, lapped, solid, steel } from './plateForm.js';

/**
 * Gorrim, the Slagmaster, carved in pieces over the dwarf of src/entities/dwarfForm.js: the King's smith, bare to the waist
 * under an iron-plated apron, his right arm cast new after the slag took the old one, an iron mask with a burning slit and two
 * iron horns, a beard like forge fire in three braids bound with hot rings, a crucible of live slag slung on his back, and an
 * axe with two heads.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

const BURNT = [0x2a1210, 0x54261d, 0x7f4130, 0xa35e45, 0xbf8062, 0xd6a484];
const FLAME = [0x240705, 0x470f06, 0x6e1d07, 0x92300a, 0xb4480f, 0xd06a1e];
const HOT = [0x0a0809, 0x151113, 0x221b1d, 0x332a2b, 0x4c4041, 0x776867];

const cast = (q, more = 0) => steel(HOT, q, more);
/** Slag: a black crust that breaks over the fire. */
const slag = (x, y, z, seed = 3) => { const v = vnoise(x * 0.9, y * 0.9, z * 0.9, seed) * 0.65 + vnoise(x * 2.1, y * 2.1, z * 2.1, seed + 1) * 0.35; return v > 0.62 ? HOT[2] : v > 0.54 ? EMBER[0] : v > 0.46 ? EMBER[1] : v > 0.34 ? EMBER[2] : EMBER[3]; };
/** Iron with a hot rim: bronze would run. */
const hotEdge = (q, w = 0.5) => edged(q, (p, m) => cast(p, m), (p) => (p.shape.edge(p.x, p.y, p.z) < w * 0.45 ? EMBER[1] : bronze(p, 0)), w);
/** What the slag did to him: seams across his chest and shoulder that still glow. */
const BURNS = [
  { pts: [[8.4, 9.6], [6.2, 8.4], [5.6, 6.6], [3.4, 5.8], [2.8, 4]], w0: 0.5, w1: 0.12 }, { pts: [[6.2, 8.4], [4.2, 9], [2.6, 8.2]], w0: 0.36, w1: 0.1 }, { pts: [[8.6, 5.4], [7, 4.4], [6.8, 2.4]], w0: 0.4, w1: 0.12 },
];

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const breast = keeled(BARREL, 0.4, 2.4);
const HIGH_ON = (x) => 7.6 + 1.2 * (abs(x) / 5) ** 2;
const chest = () => ({
  K, box: [-11, 11, -3, 16, -9.6, 9.8], blend: 1.2, core: BURNT[0], skin: 1.6,
  shapes: [
    { ...BARREL, tag: 'skin' }, neck(), pair(ell('skin', [4, 8.2, 4.4], [4, 2.7, 1.9])), pair(ell('skin', [6.4, 11.2, -0.8], [3.4, 2.4, 3.6])),
    // The bib of his apron, its plate riveted on, the Delve's mark on the plate.
    solid('apron', BARREL, 0.7, (x, y, z) => max(abs(x) - 5.8 - (y < 3 ? (3 - y) * 0.5 : 0), y - HIGH_ON(x), 0.6 - z)),
    solid('plate', breast, 1.5, (x, y, z) => max(abs(x) - 4.9 + max(0, y - 4.6) * 0.5, y - 6.6, 0.2 - y, 0.6 - z)),
    { tag: 'mark', hard: true, d: (x, y, z) => { const r = breast.d(x, y, z); return max(r - 2.1, 1.2 - r, peak(x, y - 0.9, 0.86), 2 - z); } },
    // The harness that carries the crucible: over both shoulders, across his back, a ring of bronze where it meets.
    pair(path('strap', [[4.6, 4.4, 6.8], [5.8, 8.6, 6.4], [6.3, 11.8, 3], [6.2, 12.4, -1], [5.6, 10, -5.2], [4.4, 5, -6.4]], 1.15, 1.15, { hard: true, flat: 0.5 })),
    pair(hoop('ring', [5.5, 7.8, 7.3], 1.25, 0.42, 'z')),
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(BARREL.d(x, y, z) - 0.7) - 0.45, abs(y - 5.4) - 0.95, z + 1) },
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'apron': return edged(q, (p, m) => leather(p, m + (vnoise(x, y, 0, 12) > 0.6 ? -0.24 : -0.02)), (p) => leather(p, 0.26), 0.55);
      case 'plate': return edged(q, (p, m) => cast(p, m + 0.06), bronze, 0.5);
      case 'mark': return mark(q, x, y - 0.9, 0.86) || black(q);
      case 'strap': return abs(((y * 0.5 + z * 0.3 + 20) % 1) - 0.5) < 0.1 ? bronze(q, 0.08) : leather(q, 0.1);
      case 'ring': return bronze(q, 0.1);
      default: {
        const c = z > 0 ? crackAt(BURNS, x, y) : 9;
        if (c < 1) return EMBER[c < 0.45 ? 2 : c < 0.75 ? 1 : 0];
        // Hair on his chest, singed off on the side the slag took.
        const curl = z > 2 && y > 6 && abs(x) < 5 && x < 1.4 && vnoise(x * 2.4, y * 2.4, 0, 7) > 0.58;
        return curl ? FLAME[1] : skinC(BURNT, q, c < 2.4 ? -0.3 : x > 2.6 && y > 3 ? -0.1 : 0.04);
      }
    }
  },
});

/** The crucible, its lip at `LIP` over where it hangs: iron staves in bronze hoops, the slag risen over the rim and run down it. */
const CRUCIBLE_AT = [0, 4.4, -7.4];
const LIP = 9.4;
const POT = loft('pot', 'y', [[-6.4, 0, -4.4, 3.6, 3.4, 3.6], [-4.4, 0, -4.6, 5.4, 4.6, 5.2], [0, 0, -4.8, 6.4, 5, 6.2], [5, 0, -4.8, 6.2, 4.8, 6], [8, 0, -4.8, 5.4, 4.6, 5.4], [LIP, 0, -4.8, 6, 5, 6]]);
const RUNS = [[-4.4, 2.2, 0.9], [-1.4, 5.6, 1.15], [2.2, 3.4, 0.8], [4.8, 6.4, 1]];
const crucible = () => ({
  K: 1.8, box: [-8.6, 8.6, -7.4, 16.6, -12.4, 1.4], blend: 0.4, core: HOT[0], skin: 1.6,
  shapes: [
    cut({ ...POT, hard: true }, (x, y, z) => min(LIP - 0.8 - y, 0) < 0 ? 4.4 - hypot(x, z + 4.8) : -9), { tag: 'slag', hard: true, d: (x, y, z) => max(hypot(x, (z + 4.8) * 1.02) - 5, y - LIP + 0.6 - 0.9 * vnoise(x * 0.7, 0, z * 0.7, 5), LIP - 4 - y) },
    ...RUNS.map(([x, low, r]) => { const z = -4.8 - Math.sqrt(max(0, 36 - x * x)); return path('slag', [[x * 0.8, LIP + 0.1, z * 0.8 - 0.9], [x, LIP - 0.4, z - 0.1], [x * 1.04, 6, z - 0.4], [x * 1.05, LIP - 2.4 - low, z - 0.3]], r, r * 1.15, { hard: true }); }),
    ...[-3.6, 1.6, 6.2].map((y) => ({ tag: 'hoop', hard: true, d: (x, yy, z) => max(POT.d(x, yy, z) - 0.55, -0.4 - POT.d(x, yy, z), abs(yy - y) - 0.72) })), { tag: 'lip', hard: true, d: (x, y, z) => max(POT.d(x, min(LIP, y), z) - 0.7, 4.9 - hypot(x, z + 4.8), abs(y - LIP + 0.2) - 0.75) },
    // The two pipes it breathes through, and the ears it hangs by.
    pair(path('pipe', [[6, 1.6, -4.6], [7, 6, -4.8], [6.8, 11, -5.2], [6.2, 14.6, -5.6]], 1.15, 1.25, { hard: true })), pair(hoop('hoop', [6.25, 14.4, -5.6], 1.35, 0.5, 'y')), pair(ell('fire', [6.2, 15, -5.6], [0.9, 0.8, 0.9], { hard: true })),
    pair(slab('ear', [3.8, 6.6, -0.4], [1, 1.5, 1.2], 0.4)), slab('ear', [0, -1, 0], [4.8, 0.9, 0.8], 0.3),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'slag': return slag(x, y * 0.8, z);
      case 'fire': return EMBER[y > 15 ? 3 : 2];
      case 'hoop': return abs(((atan2(x, z + 4.8) * 2.6 + 40) % 1) - 0.5) < 0.13 ? BRONZE[1] : bronze(q, 0);
      case 'lip': return cast(q, 0.2);
      case 'pipe': return cast(q, y > 11 ? -0.2 : 0.1);
      case 'ear': return bronze(q, -0.1);
      // It glows through between the staves.
      default: return abs(((atan2(x, z + 4.8) * 2.2 + 40) % 1) - 0.5) < 0.07 && y > -4 && y < 5.6 ? EMBER[vnoise(x, y, z, 9) > 0.5 ? 1 : 0] : cast(q, 0.02);
    }
  },
});

/** Tongs and a hammer through his belt. */
const hips = () => ({
  K, box: [-11.4, 11.6, -9.4, 3.6, -7.6, 9.8], blend: 1.1, core: LEATHER[0], skin: 1.4,
  shapes: [
    loft('hose', 'y', [[-5, 0, 0.1, 6.6, 4.8, 5], [-2, 0, 0.2, 7.2, 5.8, 5.2], [2.4, 0, 0.3, 7.2, 6.2, 5.2]]), belt(0.1, 1.9, 1.2),
    { tag: 'buckle', hard: true, d: (x, y, z) => max(abs(z - 8.5) - 0.7, hypot(x, y - 0.1) - 2.6) }, ell('coal', [0, 0.1, 9.1], [1.3, 1.3, 0.7], { hard: true }),
    // The tongs: two bars crossed at a rivet.
    path('tool', [[-8.2, 1.8, 3.2], [-9.2, -2.4, 1.6], [-10, -6.4, 1.4], [-9.6, -8.6, 2]], 0.55, 0.5, { hard: true }), path('tool', [[-8.6, 1.8, 0.8], [-9.3, -2.4, 1.8], [-9.8, -6.4, 3], [-9.6, -8.6, 2.6]], 0.55, 0.5, { hard: true }), ell('rivet', [-9.6, -2.4, 1.7], [0.7, 0.8, 0.8], { hard: true }),
    path('haft', [[8.8, 2.2, -0.6], [9.8, -5.6, 0.4]], 0.6, 0.6, { hard: true }), slab('tool', [8.8, 1.9, -0.6], [1.3, 1.25, 2.6], 0.4),
  ],
  paint(q) {
    const { x, y, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'belt': return abs(y - 0.1) > 1.4 ? bronze(q, -0.16) : abs(((way(q) / 2.4 + 40) % 1) - 0.5) < 0.16 && abs(y - 0.1) < 0.6 ? cast(q, 0.3) : leather(q, 0);
      case 'buckle': return floor((atan2(x, y - 0.1) / PI) * 8 + 40) % 2 && hypot(x, y - 0.1) > 1.8 ? bronze(q, -0.2) : bronze(q, 0.08);
      case 'coal': return EMBER[hypot(x, y - 0.1) < 0.7 ? 3 : 2];
      case 'tool': return cast(q, y < -7.4 ? 0.3 : 0.12);
      case 'rivet': return bronze(q, 0.1);
      case 'haft': return toneAt(WOOD, lit(q, 0));
      default: return leather(q, -0.18);
    }
  },
});

/** The apron to his shins before him, shod with iron and burnt through at the hem, and thick tabs round the rest of him. */
const HEM = -11;
const TABS = 11;
const skirts = () => {
  const bell = loft('apron', 'y', [[HEM, 0, 0.4, 9.3, 8.8, 7.5], [-6, 0, 0.1, 8.9, 7.8, 7.1], [-3, 0, 0.1, 8.1, 6.9, 6.1], [0.8, 0, 0.2, 7.4, 6.2, 5.4]]);
  const nth = (x, z) => (atan2(x, z) / (2 * PI) + 0.5) * TABS;
  const off = (x, z) => abs(nth(x, z) - floor(nth(x, z)) - 0.5);
  const low = (x) => HEM + 1.6 * vnoise(x * 1.1, 2, 0, 6) + 0.05 * x * x;
  const holes = (x, y) => hypot((x - 3.2) * 0.9, y + 8.6) - 0.9;
  return {
    K, box: [-10.8, 10.8, HEM - 0.4, 1.2, -9.4, 10.6], blend: 0.2, core: LEATHER[0],
    shapes: [
      { tag: 'tab', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.2) - 0.5, y - 0.6, -7.2 - 1.2 * ((floor(nth(x, z)) * 5) % 2) - y, (off(x, z) - 0.44) * 3) },
      { tag: 'apron', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 1.1) - 0.5, abs(x) - 5.6 + y * 0.04, y - 0.6, low(x) - y, -z, -holes(x, y)) },
      ...[-3, -6.2].map((v) => ({ tag: 'bar', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 1.9) - 0.5, abs(y - v + abs(x) * 0.12) - 0.85, abs(x) - 4.8, -z) })),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'bar') return abs(((x / 3.2 + 40.5) % 1) - 0.5) < 0.13 ? bronze(q, 0.06) : cast(q, 0.08);
      if (q.tag === 'tab') return y < -5.6 ? cast(q, 0.1) : off(x, z) < 0.13 && y > -4.4 && abs(((y * 0.5 + 20) % 1) - 0.5) < 0.22 ? bronze(q, 0.08) : leather(q, 0.02);
      const e = min(y - low(x), holes(x, y));
      // Still smouldering where it burnt.
      if (e < 0.45) return EMBER[e < 0.2 ? 1 : 0];
      return cloth(LEATHER, q, e < 1.8 ? -0.42 : abs(x) > 4.6 ? 0.08 : -0.02);
    },
  };
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const MASK = loft('mask', 'y', [[-0.6, 0, 0.4, 4.1, 4.9, 4.4], [1.6, 0, 0.3, 4.6, 5.2, 4.8], [4.4, 0, 0, 4.9, 5, 5], [7, 0, -0.4, 4.7, 4.6, 4.9], [9.4, 0, -0.6, 3.4, 3.2, 3.6], [10.6, 0, -0.6, 1.6, 1.5, 1.7]]);
/** The slit: `u` across from the middle of his face, down toward the nose. */
const slit = (x, y) => max(abs(y - 4.5 - (abs(x) - 2.2) * 0.26) - 0.62, abs(abs(x) - 2.15) - 1.45);
const HORNS = [[3.9, 7.4, 0.2], [6.4, 8.4, -0.2], [8.2, 11, 0], [8.5, 14.2, 1], [7.6, 17, 2.4]];
const head = () => ({
  K: 2.5, box: [-10, 10, -3.6, 18, -7, 7.4], shell: 0.5, blend: 0.6, core: HOT[0], skin: 1.6,
  shapes: [
    ...skullOf(),
    solid('mask', MASK, 0.35, (x, y, z) => max(0.4 + (z < 1 ? -1.6 : 0) - y, y - 10.4, z > 0 ? 0.25 - slit(x, y) : -9)),
    // A brow like an anvil's edge, a ridge for a nose, a comb of rivets over the crown.
    path('ridge', [[-3.9, 6.4, 3.4], [-2.2, 5.7, 5], [0, 5.1, 5.8], [2.2, 5.7, 5], [3.9, 6.4, 3.4]], 0.62, 0.62, { hard: true }), path('ridge', [[0, 5, 5.6], [0, 3, 6], [0, 1, 5.8]], 0.62, 0.8, { hard: true }),
    { tag: 'comb', hard: true, d: (x, y, z) => max(abs(x) - 0.75, MASK.d(x, y, z) - 1.1, 0.2 - MASK.d(x, y, z), 6 - y) }, { tag: 'band', hard: true, d: (x, y, z) => max(MASK.d(x, y, z) - 0.9, 0.1 - MASK.d(x, y, z), abs(y - 7.3) - 0.62) },
    ...[-1, 1].flatMap((s) => [[4.6, 2, 1.8], [4, 2, 3.4]].map(([x, y, z]) => ell('rivet', [s * x, y, z], [0.55, 0.55, 0.55], { hard: true }))),
    pair(path('horn', HORNS, 1.75, 0.4, { hard: true })), pair(hoop('ring', [5.4, 8, -0.1], 1.75, 0.5, 'x')),
    // What is left of his hair, out from under the back of it.
    ...[-2.6, 0, 2.6].map((x) => path('hair', [[x, 1.4, -4.4], [x * 1.3, -1.2, -5.6], [x * 1.4, -3, -5]], 1.5, 0.4, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'mask': {
        const s = z > 0 ? slit(x, y) : 9;
        if (s < 0.75) return s < 0.45 ? EMBER[1] : EMBER[0];
        // Hammered, and one long scar across the cheek of it.
        return z > 0 && abs(y - 2 - (x + 3) * 0.5) < 0.2 && x < -0.8 ? HOT[0] : edged(q, (p, m) => cast(p, m + (vnoise(x * 1.1, y * 1.1, z * 1.1, 14) - 0.5) * 0.4 + 0.06), bronze, 0.5);
      }
      case 'ridge': return cast(q, 0.24);
      case 'comb': case 'rivet': case 'ring': return bronze(q, abs(((y + z) * 0.7 + 40) % 1 - 0.5) < 0.12 ? -0.24 : 0.06);
      case 'band': return bronze(q, -0.06);
      case 'horn': { const t = q.shape.along(abs(x), y, z); return t > 0.9 ? EMBER[3] : t > 0.8 ? EMBER[2] : t > 0.7 ? EMBER[0] : cast(q, floor(t * 14) % 2 ? -0.12 : 0.12); }
      case 'hair': return hairC(FLAME, q, x * 7, 0.04);
      // Behind the slit there is no face, only what he sees by.
      default: return z > 0 && slit(x, y) < 1.4 ? EMBER[abs(abs(x) - 1.9) < 0.6 ? 4 : 3] : HOT[0];
    }
  },
});
/** The lower half of the mask, hinged under his ears, a grate in it like a stove's. */
const jaw = () => ({
  K: 2.5, box: [-5.6, 5.6, -5.4, 1.6, -4, 6.8], blend: 0.5, core: HOT[0], skin: 1.5,
  shapes: [
    solid('mask', loft('', 'y', [[-4.6, 0, 1, 2.6, 3.6, 2.6], [-2.6, 0, 0.6, 3.9, 4.8, 3.4], [-0.4, 0, 0.2, 4.4, 5.2, 4]]), 0.3, (x, y, z) => max(y + 0.5 - max(0, -z) * 0.4, -4.4 - y, -1 - z)),
    pair(ell('rivet', [4.5, -0.5, 0.6], [0.9, 1, 1], { hard: true })), ...[-2.2, 0, 2.2].map((x) => path('bar', [[x, -0.9, 5.7 - x * x * 0.16], [x, -3.2, 5.1 - x * x * 0.14]], 0.4, 0.4, { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'rivet') return bronze(q, 0.1);
    if (q.tag === 'bar') return cast(q, 0.24);
    if (z > 2.4 && abs(x) < 3.2 && y < -1 && y > -3.2) return EMBER[abs(((x / 1.1 + 40) % 1) - 0.5) < 0.24 ? 2 : 1];
    return edged(q, (p, m) => cast(p, m + 0.06), bronze, 0.45);
  },
});

/** His beard, out from under the grate: the middle braid down past his belt, hot iron rings on all three, the ends alight. */
const BEARD_AT = [0, -4, 3];
const beard = () => {
  const mid = [[0, 2, 0.8], [0, -1.6, 3.2], [0, -5.4, 4.9], [0, -9.2, 5.4], [0, -12.8, 5.2]];
  const out = [[2.8, 2, 0.4], [3.8, -1.4, 2.4], [4.3, -4.8, 3.8], [4.7, -8, 4.2]];
  const at = (pts, ts, r) => ts.map((t) => { const s = path('', pts, r, r * 0.62); return { tag: 'ring', hard: true, d: (x, y, z) => max(s.d(x, y, z), abs(s.along(x, y, z) - t) * 14 - 0.7) }; });
  return {
    K: 2.2, box: [-6.8, 6.8, -15.8, 3.8, -2, 8], blend: 0.4, core: FLAME[0], skin: 1.4,
    shapes: [
      loft('root', 'y', [[-3.4, 0, 3.4, 3.4, 1.6, 1.8], [-1, 0, 2.4, 4.2, 2, 2.2], [1.8, 0, 1, 3.8, 1.8, 2]]), plait('plait', mid, 2.5, 1.5, 7), pair(plait('plait', out, 1.9, 1.1, 5)),
      ...at(mid, [0.5, 0.86], 2.9), ...at(out, [0.84], 2.2).map(pair), horn('wisp', [0, -12.4, 5.2], [0, -1, 0.1], 3, 1.3), pair(horn('wisp', [4.7, -7.8, 4.2], [0.1, -1, 0.1], 2.2, 0.95)),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'ring') return EMBER[abs(((atan2(x, z) * 3 + y) % 1)) < 0.3 ? 1 : 2];
      if (q.tag === 'wisp') return q.shape.along(abs(x), y, z) > 0.4 ? EMBER[2] : EMBER[0];
      if (q.tag === 'root') return hairC(FLAME, q, x * 5 + sin(y) * 0.8, 0);
      return plaitC(FLAME, abs(x) > 2.6 ? { ...q, x: abs(x) } : q, abs(x) > 2.6 ? 5 : 7);
    },
  };
};

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

const CAP = [9.9, 11, 0.2];
/** Over the iron arm: a dome of cast plates with three spikes as long as a hand, fire in the joints between them. */
const pauldronR = () => {
  const top = ell('cast', [1.3, 0.9, 0], [5.6, 4.9, 5.9]);
  return {
    K, box: [-5.4, 11.4, -8.4, 11, -7.4, 7.4], blend: 0.4, core: HOT[0], skin: 1.6,
    shapes: [
      solid('cast', top, 0.5, (x, y, z) => max(-0.6 - y + abs(z) * 0.2, (-3.2 - x) * 0.9)), solid('cast', ell('', [1.9, -1.8, 0], [5.1, 4.6, 5.3]), 0.4, (x, y, z) => max(-4 - y + abs(z) * 0.24, y + 0.4, (-0.8 - x) * 0.9)),
      solid('cast', ell('', [1.6, -4.2, 0], [4.6, 4, 4.8]), 0.3, (x, y, z) => max(-6.8 - y + abs(z) * 0.24, y + 3.6, (-0.4 - x) * 0.9)),
      ...[[-0.6, 5.2, 0, -0.15, 1, 4.8], [3.8, 4.4, 0, 0.55, 0.85, 5.2], [6.6, 1.2, 0, 1, 0.25, 4]].map(([x, y, z, a, b, l]) => horn('spike', [x, y, z], [a, b, 0], l, 1.35)), ...[[-0.6, 5.4], [3.8, 4.5], [6.5, 1.2]].map(([x, y]) => ell('ring', [x, y, 0], [1.75, 1.6, 1.75], { hard: true })),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'spike' ? (q.shape.along(q.x, q.y, q.z) > 0.72 ? EMBER[q.shape.along(q.x, q.y, q.z) > 0.88 ? 2 : 0] : cast(q, 0.24)) : q.tag === 'ring' ? bronze(q, 0.04) : hotEdge(q, 0.6)),
  };
};
/** On the other, a pad of scorched hide buckled over the bare muscle. */
const pauldronL = () => {
  const pad = ell('hide', [-0.4, 1.2, 0], [4.2, 3.4, 4.5]);
  return {
    K, box: [-7, 5, -5.4, 6.4, -6.4, 6.4], blend: 0.5, core: LEATHER[0], skin: 1.5,
    shapes: [solid('hide', pad, 0.4, (x, y, z) => max(-0.4 - y + abs(z) * 0.3, (x - 3.4) * 0.9)), ...[-2.6, 0, 2.6].map((z) => ell('stud', [-3.4 + abs(z) * 0.2, 3.2, z], [0.95, 0.95, 0.95], { hard: true })), path('strap', [[-2, -1.6, 4.7], [-0.6, 3, 4.6], [2.4, 4.4, 2.6]], 0.8, 0.8, { hard: true, flat: 0.5 })],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'stud' ? cast(q, 0.3) : q.tag === 'strap' ? leather(q, 0.2) : edged(q, (p, m) => leather(p, m), (p) => leather(p, 0.3), 0.6)),
  };
};
const joints = (y) => abs(((y * 0.34 + 20) % 1) - 0.5);
const arm = (side) => () => ({
  K, box: [-5, 5, -10, 3.8, -5, 5], shell: 0.5, blend: 1.2, core: side > 0 ? HOT[0] : BURNT[0], skin: 1.4,
  shapes: side > 0
    ? [...upperArm('cast', side, 1.42).map((s) => worked(s, (x, y) => 0.4 * (joints(y) < 0.36 ? 1 : 0))), ...[-6.6, -2.8].map((y) => ell('bolt', [3.3, y, 0], [0.7, 0.8, 0.8], { hard: true }))]
    : [...upperArm('skin', side, 1.52), hoop('band', [0, -5.8, 0], 3.5, 0.62, 'y', { h: 1 })],
  paint(q) {
    if (q.d > 0) return 0;
    if (side > 0) return q.tag === 'bolt' ? bronze(q, 0.08) : joints(q.y) > 0.41 ? EMBER[joints(q.y) > 0.46 ? 1 : 0] : cast(q, 0.06);
    return q.tag === 'band' ? bronze(q, 0.02) : skinC(BURNT, q, 0.06);
  },
});
const fore = (side) => () => {
  const bar = loft('cast', 'y', [[-7.8, 0, 0, 3, 3, 3], [-4.6, 0, 0, 3.7, 3.6, 3.6], [-1.4, 0, 0, 4.1, 3.9, 4], [1, 0, 0, 4, 3.7, 3.9]]);
  const bands = lapped(bar, 2.8, 0.5, { from: -7.6 });
  const cuff = loft('hide', 'y', [[-7.8, 0, 0, 2.9, 2.9, 2.9], [-5.8, 0, 0, 3.4, 3.4, 3.4], [-3.4, 0, 0, 3.9, 3.9, 3.9]]);
  return {
    K, box: [-5.8, 5.8, -8.8, 3.8, -6.8, 5.8], blend: 0.9, core: side > 0 ? HOT[0] : BURNT[0], skin: 1.4,
    shapes: side > 0
      ? [solid('cast', bands, 0.2, (x, y) => max(-7.7 - y, y - 0.4)), ell('ball', [0, 0.2, -0.2], [3.5, 3.3, 3.5], { hard: true }), ...[-5.6, -2.6].map((y) => horn('spike', [0.6, y, -3.6], [0.1, 0.25, -1], 2.6, 0.95))]
      : [...foreArm('skin', 1.5), ell('skin', [0, 0, -0.2], [3.1, 2.8, 3.1]), solid('hide', cuff, 0.2, (x, y) => max(-7.7 - y, y + 4)), ...[-6.6].map((y) => ({ tag: 'band', hard: true, d: (x, Y, z) => max(abs(cuff.d(x, Y, z) - 0.35) - 0.45, abs(Y - y) - 0.62) }))],
    paint(q) {
      if (q.d > 0) return 0;
      switch (q.tag) {
        case 'cast': { const v = bands.lame(q.x, q.y, q.z); return v < 0.1 ? EMBER[1] : v > 0.86 ? HOT[0] : cast(q, 0.08); }
        case 'ball': return vnoise(q.x * 1.4, q.y * 1.4, q.z * 1.4, 4) > 0.56 ? EMBER[1] : cast(q, -0.1);
        case 'spike': return cast(q, 0.3);
        case 'band': return bronze(q, 0.02);
        case 'hide': return leather(q, vnoise(q.x, q.y, q.z, 12) > 0.62 ? -0.3 : 0.06);
        default: return skinC(BURNT, q, 0.06);
      }
    },
  };
};
const hand = (side) => gloveOf(() => [...fist(side, 1.42), slab('plate', [side * 1.95, 0.1, 0], [0.5, 1.4, 1.9], 0.3), ...[-1.5, -0.5, 0.5, 1.5].map((z) => ell('knuckle', [side * 1.65, -1.5, z], [0.55, 0.6, 0.48], { hard: true }))], (q) => (side > 0 ? (q.tag === 'knuckle' ? bronze(q, 0.1) : cast(q, 0.1)) : q.tag === 'plate' ? leather(q, 0.24) : leather(q, 0.04)), (q) => (side > 0 ? cast(q, 0.16) : leather(q, 0.1)));

const leg = (side) => () => ({ K, box: [-5.4, 5.4, -9.6, 3.6, -5.2, 5.2], shell: 0.45, blend: 1.1, core: LEATHER[0], shapes: thighOf('hose', side, 0.98), paint: (q) => (q.d > 0 ? 0 : leather(q, abs(((around(q) * 1.6 + 20) % 1) - 0.5) < 0.08 ? -0.4 : -0.14)) });
const calf = () => () => {
  const on = shinOf('hose', 1.1)[0];
  const plates = lapped(on, 2.5, 0.5, { from: -6.9, dip: 0.25 });
  return {
    K, box: [-5, 5, -8.4, 4.8, -4.8, 6], blend: 0.8, core: LEATHER[0], skin: 1.4,
    shapes: [on, solid('cast', plates, 0.6, (x, y, z) => max(-6.8 - y, y + 0.2, (-0.6 - z) * 0.9)), solid('knee', ell('', [0, 0.6, 0.9], [3.2, 3.2, 3]), 0.4, (x, y, z) => max(0.9 - z, abs(x) - 3, y - 3.4)), horn('spike', [0, 1, 4], [0, 0.5, 1], 2.4, 1.05), hoop('ring', [0, -6.9, 0], 2.8, 0.5, 'y')],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'hose' ? leather(q, -0.1) : q.tag === 'ring' ? bronze(q, 0) : q.tag === 'spike' ? cast(q, 0.3) : q.tag === 'knee' ? edged(q, (p, m) => cast(p, m), bronze, 0.5) : plates.lame(q.x, q.y, q.z) < 0.18 ? bronze(q, -0.06) : cast(q, 0.04)),
  };
};
const foot = (side) => () => ({ K, box: [-4.2, 4.2, -3.1, 3, -3.8, 6.4], blend: 0.8, core: LEATHER[0], shapes: bootOf(side, { toe: 5.4, wide: 1.12 }), skin: 1.4, paint: bootC(cast) });

/* ------------------------------------------------------------ his axe ------------------------------------------------------------ */

const HEAD = 18.6;
/** How far inside a blade a point is, seen from its side: `z` out from the haft toward the edge, `v` up from the middle of the head. Each hooks down in a beard. */
const blade = (z, v) => {
  const k = max(0, min(1, (z - 0.8) / 9.2));
  return { rim: max(v - 2.2 - 5.2 * k ** 1.6, -2.4 - 6.8 * k ** 1.5 - v, 0.6 - z), arc: hypot(z + 2.8, (v + 0.8) * 0.76) - 12.6 };
};
/** The axe, his fist at the origin and its head up along y: two bearded blades back to back, slagglass burning between them. */
const axe = () => ({
  K: FINE, box: [-3.6, 3.6, -14.6, 29, -11, 11], blend: 0.3, core: HOT[0], skin: 1.6,
  shapes: [
    { tag: 'haft', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.05 - 0.1 * sin(y * 0.8), -12.6 - y, y - 24.6) },
    ...[-11.8, -5.6, 7.2, 12.6].map((y) => hoop('ring', [0, y, 0], 1.15, 0.5, 'y')), ell('pommel', [0, -13, 0], [1.6, 1.5, 1.6], { hard: true }), horn('spike', [0, 23.6, 0], [0, 1, 0], 4.6, 1.3),
    { tag: 'blade', hard: true, d: (x, y, z) => { const { rim: r, arc } = blade(abs(z), y - HEAD); return max(r, arc, abs(x) - 0.5 - 0.7 * min(1, max(0, -arc) / 7)); } },
    slab('socket', [0, HEAD, 0], [1.9, 4, 1.9], 0.5), pair(ell('glass', [1.6, HEAD, 0], [1.1, 2, 1.3], { hard: true })),
    ...[1, -1].map((s) => ({ tag: 'cheek', hard: true, d: (x, y, z) => max(abs(x) - 1.4 + abs(z) * 0.08, abs(y - HEAD) - 2.4 + abs(z) * 0.5, -z * s, abs(z) - 4.8) })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'haft': return y > -5 && y < 6.6 ? leather(q, abs(((y * 0.42 + atan2(x, z) / (2 * PI) + 20) % 1) - 0.5) < 0.12 ? -0.28 : 0.06) : cast(q, 0);
      case 'ring': return EMBER[abs(((atan2(x, z) * 2 + 40) % 1) - 0.5) < 0.2 ? 1 : 2];
      case 'glass': { const r = hypot((y - HEAD) / 2, z / 1.3); return EMBER[r < 0.35 ? 4 : r < 0.65 ? 3 : 2]; }
      case 'socket': case 'cheek': return bronze(q, abs(abs(y - HEAD) - 3) < 0.3 ? -0.3 : 0);
      case 'pommel': return bronze(q, 0.06);
      case 'blade': {
        const { rim: r, arc } = blade(abs(z), y - HEAD);
        const e = -arc + 0.5 * (vnoise(z, y, 0, 8) - 0.5);
        if (e < 3) return EMBER[e < 0.5 ? 4 : e < 1 ? 3 : e < 1.7 ? 2 : e < 2.4 ? 1 : 0];
        // Runs of fire from the glass out toward the edge.
        const vein = abs((y - HEAD) - 0.9 * sin(abs(z) * 1.1) - (y > HEAD ? 1 : -1) * abs(z) * 0.24);
        if (vein < 0.26 && e < 8) return EMBER[1];
        return cast(q, r > -0.6 ? 0.3 : e < 4.2 ? -0.2 : 0.04);
      }
      default: return cast(q, 0.24);
    }
  },
});

/** Where the pieces that are his own hang; `head`: the middle of the axe's head; `slag`: the top of the crucible, from where it hangs; `pipe`: the end of the left pipe. */
export const SLAG_AT = { jaw: JAW, beard: BEARD_AT, cap: CAP, crucible: CRUCIBLE_AT, head: [0, HEAD, 0], slag: [0, LIP, -4.8], pipe: [-6.2, 15.4, -5.6] };
const PIECES = { chest, hips, skirts, crucible, head, jaw, beard, pauldronR, pauldronL, axe, arm, fore, thigh: leg, shin: calf, foot, handR: hand(1), handL: hand(-1) };

let form = null;
export function slagmasterForm() {
  return (form ||= joinDwarf(PIECES, ['chest', 'hips', 'skirts', 'crucible', 'head', 'jaw', 'beard', 'pauldronR', 'pauldronL', 'axe']));
}
