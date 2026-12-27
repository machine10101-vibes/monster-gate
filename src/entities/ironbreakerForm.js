import {
  BARREL, BONE, EMBER, FACE, FINE, IRON, JAW, K, LEATHER, WOOD, belt, bootC, bootOf, dwarfEye, faceC, gloveOf, hairC, jawOf, joinDwarf, leather, mailC, mawAt, neck, riveted, shinOf, skullOf, thighOf, way,
} from './dwarfForm.js';
import { ell, hoop, horn, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { around, fist, foreArm, lit, metal, skinC, upperArm } from './manForm.js';
import { crackAt, edged, keeled, lapped, solid, steel } from './plateForm.js';

/**
 * The Blackrock Ironbreaker, carved in pieces over the dwarf of src/entities/dwarfForm.js: blued plate rimmed with bronze, a
 * plate as big as a shield on his left shoulder with the Delve's mark on it (a black mountain split by fire), a helm like a
 * blunt cone with one horn whole and the other broken off and capped, a beard as black as coal clasped with coals, and a
 * broad axe that is still red from the forge along its edge.
 */
const { abs, atan2, floor, hypot, max, min, sin, PI } = Math;

const BLUED = [0x090c13, 0x111924, 0x1b2737, 0x2a3b4f, 0x435a70, 0x7f98a8];
const BRONZE = [0x2a1607, 0x522f0d, 0x7f4f1a, 0xa46c28, 0xc48c42, 0xdcb06a];
const COAL = [0x08070a, 0x121116, 0x201e25, 0x34313a, 0x504c57, 0x7d7884];
/** What the heat has left on iron behind a red edge: straw, then purple, then blue. */
const TEMPER = [0x7a5a2c, 0x64372e, 0x4a2c50, 0x2c3f66];

const blue = (q, more = 0) => steel(BLUED, q, more);
const black = (q, more = 0) => steel(IRON, q, more - 0.1);
const bronze = (q, more = 0) => metal(BRONZE, q, more);
/** Blued plate with a bronze rim and rivets inside it. */
const edge = (q, w = 0.55, u = q.y) => edged(q, (p, m) => (riveted(q, u, { step: 2.6 }) ? bronze(q, 0.12) : blue(p, m)), bronze, w);

/* The Delve's mark: a mountain with a shoulder on either side of it, split by fire from its peak to its foot. `u` across, `v` up from its foot, `r` how big. */
const peak = (u, v, r = 1) => max(-v, v - max(5.4 * r - 1.5 * abs(u), 3.2 * r - 1.5 * abs(abs(u) - 2.3 * r)));
const SPLIT = [{ pts: [[0, 5.2], [0.55, 4.1], [-0.5, 3], [0.45, 1.9], [-0.35, 0.9], [0.1, -0.2]], w0: 0.22, w1: 0.6 }];
/** Its colour, or 0 beside it. */
const mark = (q, u, v, r = 1) => {
  const d = peak(u, v, r);
  if (d > 0) return 0;
  const c = crackAt(SPLIT, u / r, v / r);
  if (c < 1) return EMBER[c < 0.5 ? 3 : 2];
  return d > -1.1 ? bronze(q, 0.12) : black(q, c < 2.2 ? -0.3 : -0.04);
};

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const breast = keeled(BARREL, 0.5, 2.2);
const lames = lapped(BARREL, 2.2, 0.6, { from: -2.8, dip: 0.1 });
/** Three slits either side of the beard, where the heat he carries shows. */
const vent = (x, y) => { const v = y - 5.4 - (abs(x) - 5.4) * 0.35; return abs(x) > 4.6 && abs(x) < 7.4 && v > 0 && v < 3.9 && abs(((v / 1.3) % 1) - 0.5) < 0.2; };
const chest = () => ({
  K, box: [-11, 11, -3, 16, -9, 9.4], blend: 1.1, core: IRON[0], skin: 1.6,
  shapes: [
    BARREL, neck(),
    solid('lame', lames, 0.75, (x, y) => max(y - 5, -2.8 - y)),
    solid('breast', breast, 1.4, (x, y, z) => max((z > 0 ? 3.9 : 4.6) - y, y - 11.9 + abs(x) * 0.05, abs(x) - 8.5)),
    // A collar that stands up round his neck, higher behind.
    { tag: 'collar', hard: true, d: (x, y, z) => { const r = hypot(x / 1.12, z + 0.1) - 6.1 + (y - 10.6) * 0.1; return max(abs(r) - 0.55, 10.4 - y, y - (z > 0 ? 12.2 : 13.2 + min(2, -z * 0.45))); }, edge: (x, y, z) => (z > 0 ? 12.2 : 13.2 + min(2, -z * 0.45)) - y },
    // The mark on his back.
    { tag: 'mark', hard: true, d: (x, y, z) => { const r = breast.d(x, y, z); return max(r - 2, 1 - r, peak(x, y - 5.4, 1.05), z + 2); } },
    // Two straps over his shoulders that carry the plate on the left one.
    ...[-1, 1].map((s) => path('strap', [[s * 5.4, 6, 6.6], [s * 5.8, 10.2, 5.4], [s * 6, 12.2, 1], [s * 5.8, 10.4, -5], [s * 5.4, 6, -6.4]], 0.7, 0.7, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'skin': return skinC([0x231a28, 0x3c2d3d, 0x594453, 0x795f68], q, -0.2);
      case 'collar': return edged(q, blue, bronze, 0.6);
      case 'mark': return mark(q, x, y - 5.4, 1.05) || black(q);
      case 'strap': return abs(((y * 0.42 + z * 0.3 + 20) % 1) - 0.5) < 0.12 ? bronze(q, 0.1) : leather(q, 0.04);
      case 'breast': return z > 0 && vent(x, y) ? EMBER[q.shape.deep(x, y, z) < 0.5 ? 2 : 1] : edge(q, 0.6, abs(x) > 6 ? y : x);
      case 'lame': return q.shape.deep(x, y, z) > 0.9 ? IRON[0] : lames.lame(x, y, z) < 0.18 ? bronze(q, -0.02) : blue(q, 0.02);
      default: return mailC(q);
    }
  },
});

const hips = () => ({
  K, box: [-10.4, 10.4, -6.4, 3.2, -9.4, 9.6], blend: 1.1, core: IRON[0], skin: 1.4,
  shapes: [
    loft('mail', 'y', [[-5, 0, 0.1, 6.6, 4.6, 4.8], [-2, 0, 0.2, 7.2, 5.6, 5], [2.4, 0, 0.3, 7.1, 6, 5]]),
    belt(0.1, 1.7, 0.7),
    { tag: 'buckle', hard: true, d: (x, y, z) => max(abs(z - 7.9) - 0.75, peak(x, y + 2.3, 0.86) - 0.55) },
    // Three wedges for splitting iron through a loop on one side, and the short hammer that drives them at his back.
    ...[[-8.4, 2.6], [-8.8, 0.9], [-8.6, -0.8]].flatMap(([x, z], i) => [horn('wedge', [x, 0.9, z], [-0.12, -1, 0.04], 5.4 - i * 0.4, 0.8), slab('wedge', [x + 0.05, 1.5, z], [0.95, 0.5, 0.85], 0.35)]),
    path('loop', [[-8.2, -0.4, 3.6], [-9.5, -0.5, 1], [-8.4, -0.4, -1.8]], 0.42, 0.42, { hard: true }),
    path('haft', [[5.6, 1.6, -7.2], [-0.6, -1.6, -7]], 0.62, 0.62, { hard: true }), slab('tool', [6.4, 2, -7.2], [1.15, 1.9, 1.1], 0.35),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'belt': return abs(y - 0.1) > 1.3 ? bronze(q, -0.12) : abs(((way(q) / 2.2 + 40) % 1) - 0.5) < 0.17 && abs(y - 0.1) < 0.55 ? bronze(q, 0.12) : leather(q, 0.02);
      case 'buckle': return (z > 7.9 && mark(q, x, y + 2.3, 0.86)) || bronze(q, 0.02);
      case 'wedge': return y > 1 ? steel(IRON, q, 0.24) : steel(IRON, q, -0.02 - y * 0.04);
      case 'loop': return leather(q, -0.12);
      case 'haft': return toneAt(WOOD, lit(q, 0));
      case 'tool': return steel(IRON, q, abs(y - 2) > 1.4 ? 0.22 : 0);
      default: return mailC(q);
    }
  },
});

/** A kilt of leather straps shod with iron over his mail, and a longer apron before him. */
const HEM = -5.6;
const STRAPS = 15;
const skirts = () => {
  const bell = loft('mail', 'y', [[-11, 0, 0, 9.4, 8.6, 7.6], [HEM, 0, 0, 8.6, 7.4, 6.9], [-3, 0, 0.1, 8, 6.7, 6], [0.8, 0, 0.2, 7.2, 5.8, 5.2]]);
  const nth = (x, z) => (atan2(x, z) / (2 * PI) + 0.5) * STRAPS;
  const off = (x, z) => abs(nth(x, z) - floor(nth(x, z)) - 0.5);
  const low = (x, z) => HEM - 2.2 - 0.5 * ((floor(nth(x, z)) * 7) % 3) + 1.6 * max(0, off(x, z) - 0.2);
  return {
    K, box: [-10.6, 10.6, -11.8, 1, -9.4, 10.2], blend: 0.2, core: IRON[0],
    shapes: [
      { tag: 'mail', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z)) - 0.42, y - 0.8, HEM - y) },
      { tag: 'strap', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.85) - 0.42, y - 0.4, low(x, z) - y, (off(x, z) - 0.41) * 3) },
      { tag: 'apron', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 1.55) - 0.42, abs(x) - 2.9 + y * 0.02, y - 0.4, -10.4 + abs(x) * 0.34 - y, -z) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'mail') return bell.d(x, y, z) < -0.12 ? IRON[0] : y < HEM + 1.2 ? bronze(q, -0.24) : mailC(q, 0);
      if (q.tag === 'apron') {
        const w = min(2.9 - y * 0.02 - abs(x), y + 10.4 - abs(x) * 0.34);
        if (w < 0.65) return bronze(q, 0);
        // Three chevrons for three halls held.
        const v = (y + abs(x) * 0.55 + 9) / 1.9;
        return v > 0 && v < 3 && v % 1 < 0.42 ? blue(q, 0.16) : leather(q, vnoise(x, y * 0.6, 3, 9) > 0.62 ? -0.2 : 0);
      }
      const up = y - low(x, z);
      if (up < 1.7) return up < 0.5 ? steel(IRON, q, 0.26) : blue(q, 0.1);
      return off(x, z) < 0.16 && abs(((y * 0.52 + 20) % 1) - 0.5) < 0.2 ? bronze(q, 0.1) : leather(q, 0.06 * sin(x * 3 + z * 2));
    },
  };
};

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const DOME = loft('helm', 'y', [[0, 0, -0.5, 4.5, 4.5, 4.8], [4, 0, -0.5, 4.75, 4.6, 5], [6.8, 0, -0.5, 4.6, 4.5, 4.8], [8.8, 0, -0.5, 3.7, 3.6, 3.8], [10.4, 0, -0.5, 2.5, 2.4, 2.5], [11.8, 0, -0.5, 1.3, 1.3, 1.3], [12.6, 0, -0.5, 0.7, 0.7, 0.7]]);
const opening = (x, y, z) => (z > 0 ? max(abs(x) - 3, y - 5.9) : 9);
const rib = (x, z) => { const a = atan2(x, z + 0.5); return min(abs(a), abs(abs(a) - PI / 2), PI - abs(a)) * hypot(x, z + 0.5); };
/** The whole horn, out from his temple and round to the front, as a bull's; and what is left of the other. */
const HORN = [[4.2, 6.9, -0.6], [6.9, 6.8, -0.9], [9.2, 7.9, 0.4], [10, 10, 2.8], [9.4, 12, 5]];
const STUB = [[-4.2, 6.9, -0.6], [-6.4, 6.8, -0.8], [-7.8, 7.5, -0.2]];
const head = () => ({
  K: FACE, box: [-9.6, 11.4, -3.6, 15.4, -8, 7], shell: 0.45, blend: 0.7, core: IRON[0], skin: 1.5,
  shapes: [
    ...skullOf(),
    solid('helm', DOME, 0.4, (x, y, z) => max((z > 0 ? 0.6 : -1) - y, 0.55 - opening(x, y, z), y - 12.6)),
    { tag: 'rib', hard: true, d: (x, y, z) => max(DOME.d(x, y, z) - 0.95, -DOME.d(x, y, z), rib(x, z) - 0.72, 6.2 - y, y - 12.4) },
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(DOME.d(x, y, z) - 0.85) - 0.5, abs(y - 6.4) - 0.8) },
    horn('spike', [0, 11.6, -0.5], [0, 1, -0.05], 3.2, 1.1), hoop('ring', [0, 12, -0.5], 0.95, 0.4, 'y'),
    // Rings of bronze round his eyes, joined to the bar over his nose.
    pair(hoop('guard', [1.62, 4.3, 4.35], 1.45, 0.46, 'z')), path('guard', [[0, 6.4, 4.7], [0, 4.8, 5.1], [0, 3.6, 5.6], [0, 2.7, 6]], 0.68, 0.5, { hard: true }),
    // Plates over his cheeks, and mail from the helm down over his neck.
    pair({ tag: 'cheek', hard: true, d: (x, y, z) => max(abs(DOME.d(x, max(0.4, y), z) - 0.5) - 0.55, y - 4.4, -2.6 + max(0, z - 1.4) * 0.8 - y, 2.9 - x, abs(z - 0.9) - 2.8), edge: (x, y, z) => min(y + 2.6 - max(0, z - 1.4) * 0.8, 2.8 - abs(z - 0.9)) }),
    { tag: 'mail', hard: true, d: (x, y, z) => max(abs(hypot(x, (z + 0.5) * 0.96) - 4.9 + y * 0.16) - 0.45, y - 1.4, -3.4 - y, z + 0.4 - abs(x) * 0.2) },
    path('horn', HORN, 1.6, 0.24, { hard: true }), hoop('ring', [5.3, 6.85, -0.75], 1.6, 0.46, 'x'), hoop('ring', [8.6, 7.5, 0], 1.1, 0.3, 'x'),
    path('horn', STUB, 1.6, 1.1, { hard: true }), hoop('ring', [-5.3, 6.85, -0.75], 1.6, 0.46, 'x'), ell('cap', [-7.9, 7.6, -0.2], [1.1, 1.4, 1.4], { hard: true }),
    // A moustache waxed up at the ends, a cuff of bronze on each side of it.
    pair(path('tash', [[0.4, 2.35, 4.3], [2, 1.7, 5], [3.8, 1.3, 5.2], [5.3, 1.9, 4.9], [6.1, 3.2, 4.6]], 1, 0.28, { hard: true })), pair(hoop('ring', [3.6, 1.35, 5.2], 0.75, 0.32, 'x')),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'helm': return edged(q, (p, m) => (y > 7.3 && y < 11 && abs(rib(x, z) - 1.35) < 0.28 && abs(((y * 0.62 + 20) % 1) - 0.5) < 0.24 ? bronze(q, 0.08) : blue(p, m)), bronze, 0.45);
      case 'cheek': return edged(q, (p, m) => (abs(((y + z * 0.4) * 0.6 + 20) % 1 - 0.5) < 0.12 ? IRON[0] : blue(p, m)), bronze, 0.5);
      case 'band': return abs(((atan2(x, z) * 4.4 + 40) % 1) - 0.5) < 0.17 && abs(y - 6.4) < 0.34 ? IRON[1] : bronze(q, 0);
      case 'rib': case 'ring': case 'guard': case 'cap': return bronze(q, q.tag === 'cap' && floor(x * 1.6 + 40) % 2 ? -0.14 : 0.08);
      case 'spike': return steel(IRON, q, 0.22);
      case 'mail': return mailC(q, 0.14);
      case 'horn': { const t = q.shape.along(x, y, z); return toneAt(BONE, lit(q, (floor(t * 15) % 2 ? -0.1 : 0.05) + 0.55 * t - 0.34)); }
      case 'tash': return hairC(COAL, q, (y - q.shape.along(x, y, z) * 3) * 6, 0.06);
      default: {
        if (mawAt(x, y, z)) return 0x1c090c;
        if (z > 1.6 && q.tag !== 'nose') { const e = dwarfEye(x, y, EMBER); if (e) return e; }
        return faceC(q, COAL);
      }
    }
  },
});

/** What hangs from his jaw: as broad as a shovel, down to his belt, clasped three times with bronze and a live coal in each clasp. */
const BEARD_AT = [0, -3.6, 3.4];
const CLASPS = [-2.4, -5.4, -8.2];
const beard = () => {
  const hang = loft('beard', 'y', [[-11, 0, 5, 2.3, 0.9, 0.9], [-8.4, 0, 5.2, 3, 1.2, 1.1], [-5.4, 0, 5.2, 3.6, 1.5, 1.3], [-2.4, 0, 4.7, 4, 1.8, 1.6], [0, 0, 2.6, 3.6, 1.9, 1.8], [2, 0, 0.6, 2.8, 1.5, 1.6]]);
  const mid = (y) => 5.2 - 0.18 * max(0, y + 5.4);
  return {
    K: 2.3, box: [-5.4, 5.4, -12, 3.6, -1.6, 8.2], blend: 0.3, core: COAL[0], skin: 1.4,
    shapes: [
      { ...hang, d: (x, y, z) => max(hang.d(x, y, z) - 0.16 * sin(x * 4.4 + sin(y * 0.6) * 0.8), -11 + 1.1 * vnoise(x * 1.3, 0, 0, 5) + abs(x) * 0.2 - y) },
      ...CLASPS.map((c) => ({ tag: 'clasp', hard: true, d: (x, y, z) => max(abs(hang.d(x, y, z) - 0.25) - 0.4, abs(y - c) - 0.75 - 0.35 * max(0, 1 - abs(x) / 1.6)) })),
      ...CLASPS.map((c) => ell('coal', [0, c, mid(c) + 1.75 + 0.1 * (c + 5)], [0.95, 0.85, 0.8], { hard: true })),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y } = q;
      if (q.tag === 'coal') { const c = CLASPS.reduce((a, b) => (abs(b - y) < abs(a - y) ? b : a)); return EMBER[hypot(x, y - c) < 0.5 ? 3 : 2]; }
      if (q.tag === 'clasp') return hypot(x, min(...CLASPS.map((c) => abs(y - c)))) < 1.35 ? bronze(q, -0.2) : bronze(q, 0.06);
      return hairC(COAL, q, x * 6.4 + sin(y * 0.6) * 1.4, 0.04);
    },
  };
};

/* ------------------------------------------------------------ his arms and legs ------------------------------------------------------------ */

const CAP = [9.8, 10.8, 0.4];
/** His right shoulder: three lames, and a guard that stands up beside his neck. */
const pauldronR = () => {
  const low = (y, r) => ell('blue', [1.3, y, 0], [r, 4.2, r]);
  const top = ell('blue', [0.9, 0.6, 0], [4.9, 4.1, 5]);
  return {
    K, box: [-5, 7.8, -7.6, 7.4, -6.8, 6.8], blend: 0.4, core: IRON[0], skin: 1.5,
    shapes: [
      solid('blue', top, 0.6, (x, y, z) => max(-0.4 - y + abs(z) * 0.2, (-3 - x) * 0.9)),
      solid('blue', low(-1.4, 4.7), 0.45, (x, y, z) => max(-3.4 - y + abs(z) * 0.24, y - 0.2, (-0.8 - x) * 0.9)),
      solid('blue', low(-3.6, 4.3), 0.35, (x, y, z) => max(-6 - y + abs(z) * 0.28, y + 2.8, (-0.2 - x) * 0.9)),
      { tag: 'guard', hard: true, d: (x, y, z) => max(abs(top.d(x, y - 1.6, z) - 0.4) - 0.5, abs(x + 1.6 - y * 0.2) - 0.95, 1.6 - y, abs(z) - 3.8) },
      ...[-3, 0, 3].map((z) => horn('spike', [3.6, 3.7 - abs(z) * 0.35, z], [0.8, 0.75, z * 0.05], 2, 0.75)),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'spike' ? steel(IRON, q, 0.22) : q.tag === 'guard' ? bronze(q, 0.02) : edge(q, 0.55, q.z)),
  };
};

/* His left: the plate he puts his weight behind. `turn`: how far round it a point lies, 0 straight out from him; `R` its bend. */
const R = 6.4;
const FACES = 0.55;
const turn = (x, z) => atan2(z, -x - 0.4) - FACES;
const rim = (x, y, z) => { const a = turn(x, z); return max(abs(a) * R - 7.2 + max(0, abs(y + 1) - 6) * 0.4, y - 6.4 + a * a * 1.7, -9.6 + abs(a) * 2.6 - y); };
const GOUGES = [{ pts: [[-5.2, 4.4], [-2.8, 5.2]], w0: 0.18, w1: 0.42 }, { pts: [[3, -5], [5.6, -2.6]], w0: 0.4, w1: 0.2 }, { pts: [[-5.6, -3.6], [-3.4, -5.8]], w0: 0.36, w1: 0.2 }, { pts: [[2.6, 4.8], [5, 3.2]], w0: 0.2, w1: 0.34 }];
const pauldronL = () => {
  const bent = loft('plate', 'y', [[-10, 0.4, 0, R - 1.3, R - 1, R - 1], [-6, 0, 0, R - 0.4, R - 0.2, R - 0.2], [-1, 0, 0, R, R, R], [4, 0.6, 0, R - 0.4, R - 0.3, R - 0.3], [7.6, 2, 0, R - 1, R - 1.2, R - 1.2]]);
  const seat = ell('blue', [-0.6, 0.6, 0.2], [5, 4.6, 5.2]);
  return {
    K, box: [-9.4, 5, -10.4, 8, -8, 8], blend: 0.4, core: IRON[0], skin: 1.5,
    shapes: [
      solid('blue', seat, 0.4, (x, y, z) => max(-3 - y + abs(z) * 0.2, x - 3)),
      { tag: 'plate', hard: true, d: (x, y, z) => max(abs(bent.d(x, y, z)) - 0.62, rim(x, y, z), x - 2.4), edge: (x, y, z) => -rim(x, y, z) },
      { tag: 'mark', hard: true, d: (x, y, z) => { const r = bent.d(x, y, z); return max(r - 1.5, -r, peak(turn(x, z) * R, y + 4.4, 1.35) * 0.8, x - 2.4); } },
      { tag: 'bar', hard: true, d: (x, y, z) => { const r = bent.d(x, y, z); return max(r - 1.15, -r, abs(y + 5.6 - abs(turn(x, z)) * 1.4) - 0.55, abs(turn(x, z)) * R - 6.2, x - 2.4); } },
      // Bolts through it, with heads like fists.
      ...[-0.86, 0.86].flatMap((a) => [3.6, -2.2].map((y) => ell('bolt', [-0.4 - (R + 0.6) * Math.cos(a + FACES), y, (R + 0.6) * sin(a + FACES)], [0.95, 0.95, 0.95], { hard: true }))),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      const [u, v] = [turn(x, z) * R, y];
      switch (q.tag) {
        case 'mark': return mark(q, u, v + 4.4, 1.35) || black(q);
        case 'bar': case 'bolt': return bronze(q, 0.08);
        case 'plate': {
          if (bent.d(x, y, z) < 0) return leather(q, -0.3);
          const c = crackAt(GOUGES, u, v);
          if (c < 1) return toneAt(IRON, lit(q, c < 0.6 ? 0.42 : -0.3));
          return edge(q, 0.85, abs(u) > 6 ? y : u);
        }
        default: return edge(q, 0.5, z);
      }
    },
  };
};

const arm = (side) => () => ({
  K, box: [-4.6, 4.6, -9.8, 3.6, -4.6, 4.6], shell: 0.5, blend: 1.2, core: IRON[0],
  shapes: [...upperArm('mail', side, 1.38), hoop('strap', [0, -6, 0], 2.75, 0.42, 'y')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'strap' ? bronze(q, -0.1) : mailC(q)),
});
/** A vambrace of three bands, each a little wider than the next toward the elbow, and a blunt cop. */
const fore = () => () => {
  const bar = loft('iron', 'y', [[-7.8, 0, 0, 2.6, 2.7, 2.7], [-4.6, 0, 0, 3.2, 3.2, 3.2], [-1.4, 0, 0, 3.7, 3.6, 3.7], [1, 0, 0, 3.9, 3.7, 3.9]]);
  const bands = lapped(bar, 2.6, 0.55, { from: -7.6 });
  return {
    K, box: [-5.4, 5.4, -8.6, 3.6, -5.8, 5.2], blend: 0.8, core: IRON[0], skin: 1.4,
    shapes: [
      ...foreArm('mail', 1.24), solid('iron', bands, 0.3, (x, y, z) => max(-7.6 - y, y - 0.6 + max(0, z) * 0.5)),
      ell('cop', [0, 0.1, -0.3], [3.75, 3.3, 3.75], { hard: true }), pair(horn('spike', [0.9, 0.4, -3.6], [0.1, 0.3, -1], 1.5, 0.7)),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'mail' ? mailC(q) : q.tag === 'cop' ? (abs(q.y - 0.1) < 0.45 ? bronze(q, 0.02) : blue(q, -0.08)) : q.tag === 'spike' ? steel(IRON, q, 0.22) : bands.lame(q.x, q.y, q.z) < 0.2 ? bronze(q, 0) : abs(((around(q) * 1.4 + 20) % 1) - 0.5) < 0.1 && abs(bands.lame(q.x, q.y, q.z) - 0.55) < 0.14 ? bronze(q, 0.14) : blue(q, 0.02)),
  };
};
const hand = (side) => gloveOf(() => [...fist(side, 1.32), slab('plate', [side * 1.75, 0.1, 0], [0.42, 1.2, 1.7], 0.3), ...[-1.4, -0.45, 0.5, 1.4].map((z) => ell('knuckle', [side * 1.5, -1.45, z], [0.5, 0.55, 0.42], { hard: true }))], (q) => (q.tag === 'knuckle' ? bronze(q, 0.1) : q.tag === 'plate' ? blue(q, 0.12) : leather(q, 0)));

const leg = (side) => () => {
  const on = thighOf('blue', side, 0.94)[0];
  return {
    K, box: [-5.4, 5.4, -9.6, 3.4, -5, 5.4], shell: 0.45, blend: 1.1, core: IRON[0], skin: 1.4,
    shapes: [...thighOf('mail', side, 0.92), solid('blue', lapped(on, 2.4, 0.45, { from: -7.6 }), 0.35, (x, y, z) => max(-7.4 - y, y + 1, (0.4 - z) * 0.9))],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'mail' ? mailC(q, -0.04) : abs((((q.y + 7.6) / 2.4 + 20) % 1) - 0.1) < 0.12 ? bronze(q, -0.04) : blue(q, 0)),
  };
};
const calf = (side) => () => {
  const on = shinOf('iron', 1.02)[0];
  return {
    K, box: [-4.6, 4.6, -8.4, 4.6, -4.4, 5.8], blend: 0.8, core: IRON[0], skin: 1.4,
    shapes: [
      ...shinOf('hide', 0.95), solid('iron', keeled(on, 0.6, 1.4), 0.5, (x, y, z) => max(-6.6 - y, y + 0.4, (-0.8 - z) * 0.9)),
      // A little mountain on his knee.
      { tag: 'knee', hard: true, d: (x, y, z) => max(ell('', [0, 0, 0.6], [3.1, 3.2, 3.5]).d(x, y, z), peak(x, y + 2, 0.9) - 0.2, 0.6 - z) }, hoop('ring', [0, -6.4, 0], 2.5, 0.42, 'y'),
    ],
    paint: (q) => (q.d > 0 ? 0 : q.tag === 'hide' ? leather(q, abs(((q.y * 0.55 + q.x * side * 0.12 + 20) % 1) - 0.5) < 0.13 ? -0.24 : 0.02) : q.tag === 'ring' ? bronze(q, 0) : q.tag === 'knee' ? (peak(q.x, q.y + 2, 0.9) > -0.5 ? bronze(q, -0.24) : black(q, 0.06)) : edge(q, 0.55, q.y)),
  };
};
const foot = (side) => () => ({ K, box: [-4, 4, -3.1, 3, -3.8, 6.2], blend: 0.8, core: LEATHER[0], shapes: bootOf(side, { toe: 5.2, wide: 1.06 }), skin: 1.4, paint: bootC(blue) });

/* ------------------------------------------------------------ his axe ------------------------------------------------------------ */

const HEAD = 17.6;
/** How far inside the blade a point is, seen from its side: `z` out from the haft toward the edge, `v` up from the middle of the head. */
const blade = (z, v) => {
  const k = max(0, min(1, (z - 0.6) / 9.4));
  return { rim: max(v - 2.3 - 4.6 * k ** 1.5, -2.5 - 8 * k ** 1.7 - v, 0.4 - z), arc: hypot(z + 2.6, (v + 1.6) * 0.72) - 12.4 };
};
/**
 * The axe, his fist at the origin and its head up along y, its edge toward +z: black iron let into a bronze socket, a square
 * poll behind it for driving wedges, and the edge red from the forge, white where it is thinnest.
 */
const axe = () => ({
  K: FINE, box: [-3.4, 3.4, -13, 27, -6.6, 11], blend: 0.3, core: IRON[0], skin: 1.6,
  shapes: [
    { tag: 'haft', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.95 - 0.1 * sin(y * 0.7), -11.4 - y, y - 23.4) },
    ...[-10.6, -4.8, 6.4, 11.4].map((y) => hoop('ring', [0, y, 0], 1, 0.42, 'y')), horn('spike', [0, -11, 0], [0, -1, 0], 2, 1), horn('spike', [0, 22.8, 0], [0, 1, 0], 3.4, 1.05),
    { tag: 'blade', hard: true, d: (x, y, z) => { const { rim: r, arc } = blade(z, y - HEAD); return max(r, arc, abs(x) - 0.46 - 0.62 * min(1, max(0, -arc) / 7)); } },
    // The socket, its cheeks run out over the blade in a point.
    slab('socket', [0, HEAD, 0], [1.75, 3.7, 1.75], 0.5), { tag: 'socket', hard: true, d: (x, y, z) => max(abs(x) - 1.35 + z * 0.06, abs(y - HEAD) - 2.5 + z * 0.55, -z, z - 4.6) },
    slab('neck', [0, HEAD, -2.6], [1.2, 1.7, 1.2], 0.3), slab('poll', [0, HEAD, -4.6], [2, 2.6, 1.3], 0.45),
  ],
  paint(q) {
    const { x, y, z, d } = q;
    if (d > 0) return 0;
    switch (q.tag) {
      case 'haft': return y > -4.4 && y < 6 ? leather(q, abs(((y * 0.42 + atan2(x, z) / (2 * PI) + 20) % 1) - 0.5) < 0.12 ? -0.28 : 0.1) : toneAt(WOOD, lit(q, (vnoise(x * 2, y * 0.3, z * 2, 3) - 0.5) * 0.4 - 0.12));
      case 'ring': return bronze(q, 0.06);
      case 'socket': return abs(((y - HEAD) / 1.5 + 20) % 1 - 0.5) < 0.12 && abs(x) > 1.2 ? BRONZE[0] : bronze(q, 0.02);
      case 'blade': {
        const v = y - HEAD;
        const { rim: r, arc } = blade(z, v);
        const e = -arc + 0.5 * (vnoise(z, v, 0, 8) - 0.5);
        if (e < 2.8) return EMBER[e < 0.42 ? 4 : e < 0.85 ? 3 : e < 1.5 ? 2 : e < 2.2 ? 1 : 0];
        if (e < 4.6) return TEMPER[min(3, floor((e - 2.8) * 2.2))];
        // A line of bronze let into it along its rim, and the mark within.
        if (abs(r + 1) < 0.28 && z > 4) return bronze(q, 0.1);
        return steel(IRON, q, r > -0.5 ? 0.2 : -0.04);
      }
      default: return steel(IRON, q, q.tag === 'spike' ? 0.2 : q.tag === 'poll' && z < -5.3 ? 0.16 : 0);
    }
  },
});

/** Where the pieces that are his own hang; `head`: the middle of the axe's blade. */
export const BREAKER_AT = { jaw: JAW, beard: BEARD_AT, cap: CAP, head: [0, HEAD, 6] };
const PIECES = { chest, hips, skirts, head, jaw: jawOf(COAL), beard, pauldronR, pauldronL, axe, arm, fore, thigh: leg, shin: calf, foot, handR: hand(1), handL: hand(-1) };

let form = null;
export function ironbreakerForm() {
  return (form ||= joinDwarf(PIECES, ['chest', 'hips', 'skirts', 'head', 'jaw', 'beard', 'axe', 'pauldronR', 'pauldronL']));
}
