import { both, carveForm, clamp01, ell, hoop, joinForms, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { cloth, cut, fist, lit, skinC, skull, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { GARNET, JET, LINEN, SILVER, WINE, garnet, jet, linen, silver, velvet, wave } from './housePaint.js';

/**
 * The Crimson Handmaid, carved in pieces over the kit's man. She is in black, over a crimson petticoat, with a white cap and a white apron, and everything
 * about her is as it should be but for the red. Her sleeves are rolled above the elbow and her arms are red to there; she has wiped her hands on the
 * apron, and one sees where; and it has come up her hem from the floor. She has a band of lace over her eyes, so that she shall not look at who is in the bath.
 * That has come through as well.
 *
 * In her left hand is the basin, and in her right the ewer; the towel is over her arm. One unit is MAID_U metres; +z is the way she faces, the ewer is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const MAID_U = 0.0345;
export const MAID_BONES = { hip: 27.2, waist: 1.4, neck: [0, 13.6, -0.2], shoulder: [5.1, 11.2, -0.2], arm: 9.2, grip: 9.8, wrist: 9.6, leg: [2.5, 0, 0], thigh: 12.7, shin: 11.9, sole: 2.6 };
const FLOOR = -MAID_BONES.hip;
const H = { hard: true };
const SKIN = [0x6a525c, 0x9c808a, 0xccb4b8, 0xe8d6d4, 0xf8ece8];
const HAIR = [0x08060a, 0x130e16, 0x221824, 0x382636, 0x5a4256];
/** It never dries. (And it is deep: the game's light makes coral of a red that is not.) */
const RED = [0x1c0206, 0x3c030c, 0x600612, 0x820a1a, 0xa61626, 0xd44848];
const wet = (q, more = 0) => toneAt(RED, lit(q, more, { base: 0.42, top: 0.36, front: 0.16, fold: 0.34, mottle: 0.1, size: 1.4 }));
/** What is in the basin: 0 is the light on it. */
const BATH = [0xfff0ea, 0xff8078, 0xff2a38, 0xcc0a20, 0x860514].map((c) => c | GLOW);
const DEEP = [0x16030a, 0x2c0510, 0x480818, 0x6a0c20];
const wrap = (v, n) => ((v % n) + n) % n;
const skinOf = (q, more = 0) => skinC(SKIN, q, more);

/* ------------------------------------------------------------ her gown ------------------------------------------------------------ */

const TRUNK = loft('bodice', 'y', [[-3.4, 0, 0, 4.6, 3.6, 3.4], [-1, 0, 0, 3.7, 3, 2.8], [1.4, 0, 0, 3.3, 2.8, 2.6], [5, 0, 0, 4.1, 3.5, 2.9], [8, 0, 0.1, 4.8, 4.1, 3.1], [10, 0, 0, 4.9, 3.6, 3.1], [11.8, 0, -0.1, 4.2, 2.7, 2.7], [13.2, 0, -0.1, 2.3, 2, 2.1]]);
/** Half of how wide the bib of her apron is, at `y`. */
const bib = (y) => 2 + 0.17 * max(0, y);
const BIB = 9.4;
const chest = () => ({
  K: 1.9, box: [-6.9, 6.9, -3.8, 15.6, -7, 6.2], blend: 0.6, shell: 0.3, core: JET[0],
  shapes: [
    TRUNK, path('skin', [[0, 12, -0.4], [0, 15.2, -0.1]], 1.7, 1.45), pair(ell('bodice', [4.7, 11, -0.2], [1.6, 1.5, 1.9])),
    { tag: 'bib', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.42) - 0.42, 0.4 - z, abs(x) - bib(y), y - BIB, -1 - y) },
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.55) - 0.55, abs(y + 0.4) - 0.85) },
    // The strings of it go over her shoulders, and are tied behind.
    ...both((s) => path('string', [[s * 3, 9.4, 3.6], [s * 3.5, 11.6, 2], [s * 3.4, 12.2, -0.6], [s * 2, 8.6, -3.2], [s * 0.8, 3.6, -3.1]], 0.5, 0.5, H)),
    ...both((s) => ell('bow', [s * 1.9, -0.2, -4.1], [1.9, 1.25, 0.8], { hard: true, rot: [0, 0, s * 0.35] })), ell('bow', [0, -0.3, -4.2], [0.7, 0.75, 0.9], H),
    // A collar, starched, and turned down.
    { tag: 'collar', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.75) - 0.4, 10.9 + 0.22 * cos(atan2(x, z) * 14) - y, y - 13.4, z > 1.2 ? 0.34 + 0.3 * (12.9 - y) - abs(x) : -9) },
    ell('gem', [0, 12.7, 2.6], [0.75, 0.9, 0.6], H), ...both((s) => ell('pin', [s * (bib(8.6) - 0.3), 8.7, 4.2], [0.46, 0.46, 0.5], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin') return skinOf(q, y < 13.6 ? -0.1 : 0);
    if (tag === 'pin') return SILVER[5];
    if (tag === 'gem') return garnet(q, 0.1);
    if (tag === 'collar') return y < 11.5 ? (wave(atan2(x, z) * 14, 2 * PI) < 0.3 ? LINEN[1] : LINEN[4]) : linen(q, 0.1);
    if (tag === 'bib') {
      if (min(bib(y) - abs(x), BIB - y) < 0.62) return wave(abs(x) > bib(y) - 0.62 ? y : x, 0.9) < 0.4 ? LINEN[1] : LINEN[4];
      // Where some of it went.
      return hypot(x + 1.3, (y - 5.2) * 0.8) < 0.75 || hypot(x - 0.6, y - 2.6) < 0.5 || (abs(x + 1.3) < 0.3 && y < 5 && y > 1.4) ? RED[3] : linen(q, 0.1);
    }
    if (tag === 'band' || tag === 'string' || tag === 'bow') return linen(q, tag === 'band' ? 0.12 : 0.04);
    // Laced at the sides, in the colour of the house.
    const a = atan2(x, z);
    return abs(abs(a) - 1.45) < 0.2 && y < 9 ? (wave(y, 1.3) < 0.5 ? WINE[4] : JET[0]) : abs(abs(a) - 2.5) < 0.05 ? JET[1] : jet(q, 0.06);
  },
});

const hips = () => ({
  K: 1.5, box: [-6, 6, -5.4, 2.4, -5, 5], blend: 0.7, core: JET[0],
  shapes: [loft('gown', 'y', [[-5, 0, 0, 4.6, 3.4, 3.6], [-1, 0, 0, 4.2, 3, 3.1], [2, 0, 0, 3.4, 2.6, 2.5]])],
  paint: (q) => (q.d > 0 ? 0 : jet(q)),
});

const HEM = FLOOR + 0.5;
const BELL = loft('gown', 'y', [[HEM - 1, 0, -1.2, 11.4, 9.4, 11.6], [-19, 0, -0.7, 10.4, 8.2, 9.6], [-11, 0, -0.3, 9.1, 6.9, 7.6], [-5, 0, 0, 7.6, 5.5, 5.8], [-2, 0, 0, 5.9, 4.4, 4.5], [0.4, 0, 0, 4, 3.3, 3.1], [2, 0, 0, 3.5, 2.8, 2.6]]);
const PLEATS = 12;
const HUNG = worked(BELL, (x, y, z) => (0.62 * sin(atan2(x, z) * PLEATS) + 0.26 * sin(atan2(x, z) * 5 + 1)) * clamp01((-y - 0.6) / 12) * (z > 0 ? clamp01(abs(x) / 5 - 0.4) : 1));
/** The gown is open in front, over the petticoat; how far to the side its edge is, and that of the apron, and how low that goes. */
const parted = (y) => 4.4 + 0.16 * max(0, -y);
const side = (y) => 3.7 + 0.075 * max(0, -y);
const APRON = -21;
const lowest = (x) => APRON - 0.5 * abs(cos(x * 1.5)) + 0.02 * x * x;
/** How far up the red has come, by which way round her. */
const wetAt = (x, z) => { const a = atan2(x, z); return HEM + 3.4 + 1.5 * sin(a * 7 + 0.6) + 1.1 * sin(a * 17) + 2.6 * (vnoise(sin(a) * 4, 1, cos(a) * 4, 1403) - 0.5); };
/** A hand, wiped: its palm at (0, 0), its fingers up, and what it left on the way down. */
const print = (u, v) => {
  if (hypot(u / 1.4, (v + 0.2) / 1.35) < 1) return true;
  for (let i = 0; i < 4; i++) { const f = -1.2 + i * 0.8; const w = u - f * (1 + 0.14 * v); if (abs(w) < 0.27 && v > 0.6 && v < 3.3 + 0.6 * sin(1 + i)) return true; }
  if (abs(v - 0.2 - (u - 1.2) * 0.9) < 0.42 && u > 1 && u < 2.5) return true;
  return v < -0.6 && v > -5 && abs(u) < 1.2 && vnoise(u * 2.2, v * 0.1, 0, 1405) > 0.4 - v * 0.07;
};
const skirts = () => ({
  K: 1.4, box: [-13.4, 13.4, HEM - 0.2, 2, -14.2, 11.6], blend: 0.2, core: DEEP[0],
  shapes: [
    { tag: 'gown', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z)) - 0.54, y - 1.4, HEM - y, z > 0 ? parted(y) - abs(x) : -9) },
    { tag: 'petticoat', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) + 0.8) - 0.5, y - 1, HEM - y, -z - 1, abs(x) - parted(y) - 3) },
    { tag: 'apron', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) - 0.24) - 0.5, y - 0.6, lowest(x) - y, 0.4 - z, abs(x) - side(y)) },
    // The ends of the bow, down the back of her.
    ...both((s) => ({ tag: 'string', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z) - 0.62) - 0.44, z, abs(x - s * (0.9 - 0.13 * y)) - 0.85, y + 0.4, (s > 0 ? -14.4 : -12.6) + 0.5 * abs(x - s * (0.9 - 0.13 * y)) - y) })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = atan2(x, z);
    const w = y - wetAt(x, z);
    const inside = HUNG.d(x, y, z) < (tag === 'petticoat' ? -1 : -0.16) && tag !== 'apron';
    if (inside) return w < 0 ? DEEP[2] : DEEP[0];
    if (tag === 'apron') {
      const e = min(side(y) - abs(x), y - lowest(x));
      if (y - lowest(x) < 1.7) return e < 0.6 ? RED[3] : wave(x, 1.05) < 0.36 ? RED[1] : LINEN[3];
      if (e < 0.62) return wave(y, 1) < 0.4 ? LINEN[1] : LINEN[4];
      // The one of them laid flat, so that one can count its fingers; and the other wiped down it, more than once.
      const [u, v] = [(x - 1.7) / 1.32, (y + 9.2) / 1.32];
      if (print(u * 0.98 + v * 0.2, v * 0.98 - u * 0.2)) return v < -1.4 ? RED[4] : RED[3];
      if (x < -0.9 && y < -2.6 && y > -13 - 3 * sin(x * 2.3) && vnoise(x * 1.9, y * 0.1, 0, 1407) > 0.46 + 0.02 * max(0, -8 - y)) return vnoise(x * 1.9, y * 0.1, 0, 1407) > 0.7 ? RED[2] : RED[3];
      if (vnoise(x * 0.9, y * 0.5, 0, 1409) > 0.79 && y < -9) return RED[4];
      return linen(q, 0.1 + 0.05 * sin(x * 2.2));
    }
    if (tag === 'string') return linen(q, 0.02);
    // Wet, and wicked up: bright at the edge of the floor, and dark for as far again.
    if (w < 0) return y < HEM + 0.75 ? RED[4] : vnoise(a * 11, y * 0.2, 3, 1411) > 0.6 ? RED[3] : wet(q, -0.02);
    const damp = clamp01(1 - w / 5) * 0.3;
    if (tag === 'petticoat') return wave(y + 2, 7) < 0.13 ? WINE[4] : velvet(q, 0.08 - damp);
    const e = z > 0 ? abs(x) - parted(y) : 9;
    return e < 0.7 ? WINE[4] : jet(q, 0.1 + 0.12 * sin(a * PLEATS) - damp);
  },
});

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

/** The band over her eyes goes right round, over her ears: how far out it is. */
const round = (x, z) => (hypot(x / 3.3, (z + 0.1) / 3.95) - 1) * 3.4;
const EYE = 4.3;
const head = () => ({
  K: 2.4, box: [-4.7, 4.7, -2.6, 9.6, -5.2, 5], blend: 0.6, core: SKIN[1],
  shapes: [
    path('neck', [[0, -2.2, -0.2], [0, 1.6, -0.2]], 1.4, 1.35), ...skull({ nose: 0.6, brow: 0.4, wide: 0.88 }), ell('skin', [0, 0.95, 2.6], [0.95, 0.75, 0.9]), path('lip', [[-0.62, 1.95, 3.2], [0, 1.9, 3.5], [0.62, 1.95, 3.2]], 0.32, 0.32),
    // Parted in the middle, and drawn down over her ears.
    { tag: 'hair', d: (x, y, z) => max((hypot(x / 3.5, (y - 5.6) / 3.95, (z + 0.6) / 4.15) - 1) * 3.6, z > 1 ? 6.5 - 0.2 * x * x - y : -9) }, ...both((s) => ell('hair', [s * 3, 4.1, -0.4], [0.85, 2.1, 1.7])), ell('hair', [0, 3.2, -4], [2, 1.7, 1.3]),
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(round(x, z) - 0.12) - 0.36, abs(y - EYE - 0.1) - 1.12 - 0.12 * cos(atan2(x, z) * 16)) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const u = abs(x);
    if (tag === 'band') {
      if (z > 1) {
        const r = hypot((u - 1.4) / 0.95, (y - EYE) / 0.72);
        if (r < 0.7) return RED[2];
        if (r < 1.05 || (abs(u - 1.45) < 0.34 && y < EYE)) return RED[4];
      }
      if (abs(abs(y - EYE - 0.1) - 1.05) < 0.28) return LINEN[4];
      // Lace: a flower, and a hole.
      return wave(atan2(x, z) * 3.6 + (floor(y * 1.6) % 2) * 0.5, 1) < 0.28 ? 0x6c5a68 : LINEN[3];
    }
    if (tag === 'hair') return abs(x) < 0.16 && z > 0 ? SKIN[2] : toneAt(HAIR, lit(q, 0.06 + (sin(atan2(x, z) * 17 + y) > 0.6 ? 0.2 : 0), { fold: 0.4 }));
    if (z > 1.4) {
      // From under it, down to her chin; and further on the one side.
      if (abs(u - 1.55) < 0.2 && y < EYE && y > (x > 0 ? 1.1 : 2.4)) return RED[3];
      if (tag === 'lip' || (u < 0.75 - abs(y - 1.95) * 0.8 && abs(y - 1.95) < 0.4)) return y > 2 ? 0x5c0c1a : 0x8c1c2e;
      if (hypot(u - 2.1, (y - 2.9) * 0.8) < 0.8) return 0xecc8c4;
    }
    return skinOf(q, tag === 'neck' ? -0.12 : 0.08);
  },
});

/** Her cap: a caul over the knot of her hair, and before that a fan of lace that stands up from ear to ear, with a ribbon through it. */
const FRILL = { from: 3.5, wide: 1.95, pleats: 9 };
const rim = (a) => 7.1 - 0.55 * a * a + 0.3 * abs(cos(a * FRILL.pleats));
export const CAP_AT = [0, 4.6, -0.2];
const cap = () => ({
  K: 2.1, box: [-7.6, 7.6, -5, 8, -5.6, 2.6], blend: 0.3, core: LINEN[1],
  shapes: [
    { tag: 'caul', d: (x, y, z) => max((hypot(x / 3.9, (y - 0.9) / 4.3, (z + 1) / 4.3) - 1) * 4 - 0.14 * sin(atan2(x, y) * 15), z + 0.4, -3.6 - y) },
    { tag: 'frill', hard: true, d: (x, y, z) => { const r = hypot(x, y); const a = atan2(x, y); return max(abs(z - 0.9 - 0.42 * sin(a * FRILL.pleats * 2) * clamp01((r - FRILL.from) / 2) + 0.1 * (r - 4)) * 0.86 - 0.36, r - rim(a), FRILL.from - r, (abs(a) - FRILL.wide) * r); } },
    { tag: 'ribbon', hard: true, d: (x, y, z) => { const r = hypot(x, y); const a = atan2(x, y); return max(hypot(r - 4.3, z - 0.5) - 0.62, (abs(a) - FRILL.wide) * r); } }, ...both((s) => ell('ribbon', [s * 4.3, -1.6, 0.4], [0.85, 0.85, 0.75], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    if (tag === 'ribbon') return velvet(q, 0.26);
    if (tag === 'caul') return linen(q, 0.06 + 0.1 * sin(atan2(x, y) * 15));
    const [r, a] = [hypot(x, y), atan2(x, y)];
    const e = rim(a) - r;
    if (e < 0.5) return LINEN[4];
    return abs(e - 1.25) < 0.36 && wave(a, PI / 26) < 0.46 ? 0x6c5a68 : linen(q, 0.08 + 0.12 * sin(a * FRILL.pleats * 2));
  },
});
/** One of the two ends of it, that hang down her back. They have been in the bath. */
const lappet = () => ({
  K: 2, box: [-1.7, 1.7, -14.6, 0.8, -0.9, 0.9], blend: 0.1, core: LINEN[1],
  shapes: [{ tag: 'lace', hard: true, d: (x, y, z) => max(abs(z - 0.24 * sin(y * 0.7)) - 0.36, abs(x) - 1.02 - 0.03 * -y - 0.16 * cos(y * 3.2), y - 0.5, -14.2 + 0.5 * abs(x) - y) }],
  paint(q) {
    if (q.d > 0) return 0;
    const e = 1.02 - 0.03 * q.y - abs(q.x);
    const up = q.y + 14.2 + 1.2 * vnoise(q.x * 2, 0, 0, 1413);
    if (up < 3.2) return up < 0.9 ? RED[4] : RED[3];
    return e < 0.4 ? LINEN[4] : wave(q.y, 1.3) < 0.34 && abs(q.x) < 0.4 ? LINEN[0] : linen(q, 0.04);
  },
});

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const arm = (s) => () => ({
  K: 1.9, box: [-4, 4, -10.6, 3.2, -3.8, 3.8], blend: 0.4, shell: 0.4, core: JET[0],
  shapes: [
    worked(ell('puff', [s * 0.4, -1.2, 0], [3, 3.5, 3]), (x, y, z) => 0.3 * cos(atan2(x - s * 0.4, z) * 8)), loft('sleeve', 'y', [[-7, 0, 0, 2, 2.1, 2.1], [-3, 0, 0, 2, 2.1, 2.1]]),
    // Rolled, over and over.
    worked(hoop('roll', [0, -6.3, 0], 1.75, 0.95, 'y', { hard: true, h: 1.1 }), (x, y, z) => 0.16 * sin(atan2(x, z) * 5 + y * 2)), worked(hoop('roll', [0, -7.9, 0], 1.55, 0.8, 'y', { hard: true, h: 0.8 }), (x, y, z) => 0.14 * sin(atan2(x, z) * 6 - y * 2)),
    loft('skin', 'y', [[-10, 0, 0, 1.3, 1.4, 1.45], [-7, 0, 0, 1.4, 1.5, 1.5]]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'roll') return y < -7.6 && vnoise(x * 1.1, y, z * 1.1, 1415) > 0.6 ? RED[3] : linen(q, 0.08);
    if (tag === 'skin') return skinOf(q, -0.02);
    const u = abs(wrap((atan2(x - s * 0.4, z) / (2 * PI)) * 8, 1) - 0.5);
    return tag === 'puff' && u > 0.42 && abs(y + 1.2) < 2.5 ? velvet(q, 0.2) : jet(q, 0.1);
  },
});
/** Red to the elbow, or near it: and it has run back from there. */
const redTo = (x, y, z) => y + 2.6 + 1.7 * sin(atan2(x, z) * 3 + 1) + 1.2 * sin(atan2(x, z) * 7);
const fore = () => () => ({
  K: 2.1, box: [-2.2, 2.2, -10.4, 2, -2.2, 2.2], blend: 0.5, shell: 0.2, core: RED[0],
  shapes: [loft('skin', 'y', [[-9.8, 0, 0, 0.88, 0.95, 0.95], [-6, 0, 0, 1.1, 1.18, 1.18], [-2.4, 0, 0, 1.42, 1.5, 1.5], [0.8, 0, 0, 1.36, 1.46, 1.5]])],
  paint: (q) => (q.d > 0 ? 0 : redTo(q.x, q.y, q.z) < 0 ? (redTo(q.x, q.y, q.z) > -0.5 ? RED[4] : wet(q, 0.06)) : skinOf(q, 0.02)),
});
const red = (q) => (q.d > 0 ? 0 : wet(q, 0.1));
const handR = () => ({ K: 2.4, box: [-2.4, 2.4, -2.6, 2.2, -2.6, 2.6], blend: 0.4, core: RED[0], shapes: fist(1, 0.8), paint: red });
/** A hand laid flat, for what is on it: its palm looks along `s`. The right one is for when she has nothing in that. */
export const TIPS = { up: 1.7, along: 2.2 };
const flat = (s) => () => ({
  K: 2.4, box: [-2.4, 2.4, -5, 2.2, -2.8, 3.4], blend: 0.4, core: RED[0],
  shapes: [
    path('hand', [[0, 1.8, 0], [0, 0, 0]], 0.86, 0.92), slab('hand', [0, -0.8, 0], [0.54, 1.2, 1.12], 0.5),
    ...[-0.96, -0.32, 0.32, 0.96].map((z, i) => path('finger', [[0, -1.7, z], [0, -2.7, z * 1.4], [s * 0.55, -3.7 + abs(i - 1.6) * 0.3, z * 1.65], [s * 1.2, -4 + abs(i - 1.6) * 0.4, z * 1.7]], 0.42, 0.33, H)), path('finger', [[0, -0.3, 1], [s * 0.35, -0.9, 2.1], [s * 1.2, -1.4, 2.6]], 0.44, 0.35, H),
  ],
  paint: red,
});

const thigh = () => () => ({ K: 1.4, box: [-3, 3, -13.6, 2.4, -3, 3], blend: 0.8, core: JET[0], shapes: [loft('stocking', 'y', [[-13, 0, 0, 1.5, 1.6, 1.6], [-6, 0, 0, 1.9, 2, 2], [1, 0, 0, 2.3, 2.4, 2.4]])], paint: (q) => (q.d > 0 ? 0 : linen(q, -0.1)) });
const shin = () => () => ({ K: 1.6, box: [-2.4, 2.4, -12.6, 2, -2.6, 2.6], blend: 0.8, core: JET[0], shapes: [loft('stocking', 'y', [[-12, 0, 0, 0.9, 1, 1], [-7, 0, -0.1, 1.2, 1.2, 1.6], [0.8, 0, 0, 1.5, 1.6, 1.5]])], paint: (q) => (q.d > 0 ? 0 : q.y < -7 + 2 * vnoise(q.x, 0, q.z, 1417) ? RED[2] : jet(q, 0.1)) });
const foot = (s) => () => ({
  K: 2, box: [-2, 2, -2.7, 2, -2.6, 5.2], blend: 0.4, core: JET[0],
  shapes: [
    path('stocking', [[0, 1, 0], [0, -0.4, 0.2]], 0.9, 0.95), path('shoe', [[0, -0.7, -1], [s * 0.06, -1.1, 1], [s * 0.1, -1.9, 3], [s * 0.06, -2.1, 4.4]], 1.08, 0.5), slab('sole', [0, -2, -1.1], [0.8, 0.6, 0.8], 0.2), slab('buckle', [s * 0.06, -0.5, 1.5], [0.7, 0.5, 0.5], 0.2, H),
  ].map((o) => cut(o, (x, y) => -2.61 - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'buckle' ? SILVER[4] : q.y < -1.5 ? RED[2] : jet(q, 0.14)),
});

/* ------------------------------------------------------------ what she carries ------------------------------------------------------------ */

/** The basin, from the middle of the underside of it: how wide, how high its rim is, how high it is full to, and how wide that is. */
export const BASIN = { r: 7.2, brim: 3.5, floor: 0.9, full: 2.6, wet: 5.35 };
const bowl = (v) => (v < 0.4 ? 3.1 : v < 0.9 ? 3.1 + (v - 0.4) * 2.6 : v < 2 ? 4.4 + (v - 0.9) * 1.1 : v < 3 ? 5.6 + (v - 2) * 0.5 : 6.1 + (v - 3) * 2.4);
const basin = () => ({
  K: 1.9, box: [-7.7, 7.7, -0.3, 4.1, -7.7, 7.7], blend: 0.1, core: SILVER[1],
  shapes: [
    { tag: 'bowl', hard: true, d: (x, y, z) => { const r = hypot(x, z); return max(r - bowl(y), y < 3 && y > BASIN.floor ? bowl(y) - 0.72 - r : y >= 3 ? 5.4 - r : -9, -y, y - BASIN.brim) * 0.8; } }, hoop('rim', [0, BASIN.brim - 0.1, 0], BASIN.r, 0.42, 'y', H),
    ...both((s) => hoop('ring', [s * 7.1, 2.2, 0], 1.1, 0.32, 'x', H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const [r, a] = [hypot(x, z), atan2(x, z)];
    if (tag === 'ring') return silver(q, 0.2);
    if (q.ny > 0.4 && r < 5.5 && y < 2) return DEEP[2];
    if (q.nx * x + q.nz * z < 0 && y < BASIN.brim - 0.3) return y < BASIN.full + 0.35 ? RED[1] : SILVER[2];
    // Where it has gone over the edge.
    const ran = vnoise(sin(a) * 2.6 + 7, 0, cos(a) * 2.6, 1419);
    if (ran > 0.66 && y > (0.86 - ran) * 14) return y > 3 ? RED[4] : RED[3];
    if (tag === 'rim') return SILVER[wave(a, PI / 8) < 0.16 ? 2 : 4];
    return abs(y - 1.9) < 0.3 ? SILVER[2] : silver(q, 0.14);
  },
});
/** What is in it, with its own light. */
const bath = () => ({
  K: 1.9, box: [-5.8, 5.8, -0.6, 0.6, -5.8, 5.8], blend: 0.1, core: BATH[4], shapes: [{ tag: 'bath', hard: true, d: (x, y, z) => max(hypot(x, z) - BASIN.wet, abs(y) - 0.3) }],
  paint(q) {
    if (q.d > 0) return 0;
    const [r, a] = [hypot(q.x, q.z), atan2(q.x, q.z)];
    if (r > BASIN.wet - 0.6) return BATH[3];
    const ring = wrap(r + 0.7 * sin(a * 3 + r * 0.6), 2.5);
    const lights = vnoise(sin(a) * 2 + r * 0.2, 2, cos(a) * 2, 1421);
    return ring < 0.62 && lights > 0.42 ? BATH[lights > 0.62 ? 1 : 2] : ring < 1.2 ? BATH[3] : BATH[4];
  },
});

/** The ewer, from the middle of its handle: how far before that its own middle is, where its foot is, and where it is poured from. */
export const EWER = { mid: 5, foot: -6.4, lip: [0, 6.2, 10.1], top: 7.4 };
const VASE = [[-6.4, 2], [-5.9, 2.1], [-5.5, 1.1], [-5, 1], [-4.4, 2], [-3, 3.1], [-1.2, 3.35], [0.4, 2.7], [2, 1.55], [3.4, 1.2], [4.8, 1.5], [6, 2.1]];
const belly = (v) => { for (let i = 1; i < VASE.length; i++) if (v <= VASE[i][0]) { const [[a, p], [b, r]] = [VASE[i - 1], VASE[i]]; return p + ((r - p) * max(0, v - a)) / (b - a); } return 2.1; };
const ewer = () => ({
  K: 2, box: [-3.9, 3.9, -6.6, 8.6, -1.6, 11], blend: 0.3, core: SILVER[1],
  shapes: [
    { tag: 'vase', hard: true, d: (x, y, z) => { const a = atan2(x, z - EWER.mid); return max(hypot(x, z - EWER.mid) - belly(y) + (y < 0.6 && y > -4.6 ? 0.13 * (1 + cos(a * 10)) : 0), EWER.foot - y, y - 6) * 0.86; } },
    // Its lip, drawn out like a beak, and hollow.
    { tag: 'lip', hard: true, d: (x, y, z) => { const v = z - EWER.mid; const w = 2 - 0.26 * max(0, v); const top = 5.6 + 0.16 * max(0, v); return max(abs(x) - w, -v - 1.8, v - 5, y - top, top - 1.5 - 0.12 * (5 - v) - y, min(y - top + 0.7, w - 0.6 - abs(x)) * (v > -1.2 ? 1 : 0) - (v > -1.2 ? 0 : 9)) * 0.86; } },
    // A lady leans back, and is what one takes it by.
    path('handle', [[0, 5.6, 3.4], [0, 7.3, 2], [0, 6.7, 0.3], [0, 4.2, 0], [0, 0, 0], [0, -2.6, 0.3], [0, -3.4, 2]], 0.52, 0.56, H), ell('handle', [0, 7.6, 1.6], [0.78, 0.9, 0.8], H), ell('handle', [0, 5.9, 0.2], [0.8, 1.05, 0.85], H), path('handle', [[0, 1.9, 0], [0, 2.6, 0]], 0.72, 0.72, H),
    hoop('ring', [0, 1.1, EWER.mid], 2.25, 0.42, 'y', H), hoop('ring', [0, 3.5, EWER.mid], 1.2, 0.36, 'y', H), ...[0, 1, 2, 3, 4, 5].map((i) => { const a = 0.52 + i * 1.047; return ell('gem', [sin(a) * 2.5, 1.1, EWER.mid + cos(a) * 2.5], [0.56, 0.56, 0.56], H); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'gem') return GARNET[q.ny > 0.2 ? 3 : 2];
    if (tag === 'handle') return y > 5 && y < 6.4 && wave(y, 0.7) < 0.4 ? SILVER[1] : silver(q, 0.16);
    const v = z - EWER.mid;
    if (tag === 'lip' && ((v > 3.6 && y > 4.6) || (q.ny > 0.4 && abs(x) < 1.6))) return v > 4.4 ? RED[4] : RED[2];
    // It has run down the front of it.
    if (v > 0 && abs(x + 0.2 * sin(y)) < 0.36 + (y > 3 ? 0.2 : 0) && y > -3.2) return RED[3];
    return tag === 'ring' ? SILVER[5] : wave(atan2(x, v), PI / 5) < 0.2 && y < 0.6 && y > -4.6 ? SILVER[1] : silver(q, 0.14);
  },
});
/** A drop of it, for a stream and for whatever is spilt. */
const drop = () => ({ K: 2.6, box: [-0.9, 0.9, -0.9, 0.9, -0.9, 0.9], blend: 0.1, core: BATH[3], shapes: [ell('drop', [0, 0, 0], [0.62, 0.62, 0.62])], paint: (q) => (q.d > 0 ? 0 : BATH[q.ny > 0.6 ? 1 : q.ny > -0.4 ? 2 : 3]) });
/** And all of it. */
export const POOL = { r: 18, deep: 0.6 };
const edge = (a) => POOL.r * (0.84 + 0.08 * sin(a * 3 + 0.5) + 0.05 * sin(a * 5 + 2) + 0.03 * sin(a * 9));
const pool = () => ({
  K: 1.2, box: [-18.6, 18.6, 0, 0.76, -18.6, 18.6], blend: 0.1, core: DEEP[1], shapes: [{ tag: 'pool', hard: true, d: (x, y, z) => max(y - POOL.deep, hypot(x, z) - edge(atan2(x, z))) }],
  paint(q) {
    if (q.d > 0) return 0;
    const [r, a] = [hypot(q.x, q.z), atan2(q.x, q.z)];
    if (edge(a) - r < 0.85) return BATH[3];
    const ring = wrap(r + 0.9 * sin(a * 3 + r * 0.2), 4.4);
    const lights = vnoise(sin(a) * 3 + r * 0.1, 2, cos(a) * 3, 1423);
    return ring < 0.85 && lights > 0.44 ? BATH[lights > 0.66 ? 2 : 3] : ring < 1.7 && lights > 0.6 ? BATH[4] : DEEP[vnoise(q.x * 0.3, 0, q.z * 0.3, 1425) > 0.5 ? 3 : 2];
  },
});
/** The towel, over her forearm; and what it is once she has been at the floor with it. */
const towel = () => ({
  K: 1.8, box: [-2.9, 2.9, -10.4, 2.4, -3.6, 3.6], blend: 0.1, core: LINEN[1],
  shapes: [{ tag: 'cloth', hard: true, d: (x, y, z) => { const v = y < 0 ? abs(x) - 1.6 - 0.05 * -y : hypot(x, y) - 1.6; return max(abs(v - 0.2 * sin(z * 2.1 + 1) * clamp01(-y / 5 + 0.3)) - 0.36, abs(z + 0.04 * y) - 2.9, (x > 0 ? -9.8 : -7.4) - y); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const low = q.y - (q.x > 0 ? -9.8 : -7.4);
    if (low < 0.55) return wave(q.z, 0.7) < 0.5 ? LINEN[1] : LINEN[4];
    return abs(low - 1.7) < 0.4 ? WINE[4] : vnoise(q.x, q.y * 0.5, q.z, 1427) > 0.8 ? RED[4] : linen(q, 0.08);
  },
});
const rag = () => ({
  K: 1.8, box: [-5, 5, 0, 2.6, -4, 4], blend: 0.4, core: RED[1],
  shapes: [worked(ell('cloth', [0, 0.6, 0], [4, 1.1, 2.9]), (x, y, z) => 0.5 * sin(x * 1.5 + z) * cos(z * 1.7 - x * 0.4))].map((o) => cut(o, (x, y) => -y)),
  paint: (q) => (q.d > 0 ? 0 : q.y < 0.5 + 1.3 * vnoise(q.x * 0.7, 0, q.z * 0.7, 1429) ? wet(q, 0.14) : linen(q, 0.02)),
});

const ONCE = { chest, hips, skirts, head, cap, lappet, handR, basin, bath, ewer, drop, pool, towel, rag };
const SIDES = { arm, fore, thigh, shin, foot };
let form = null;
export function handmaidForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  list.push(['handL', () => carveForm(flat(1)())], ['openR', () => carveForm(flat(-1)())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], MAID_U, list));
}
