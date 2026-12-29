import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { cut, fist, lit, metal, sheet, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { JET, SILVER, jet, silver, wave } from './housePaint.js';

/**
 * Count Lucent Vey, the Masked Duellist of Castle Sangrave, carved in pieces over the kit's man. All leg, and drawn in at the waist: a black tail coat lined
 * with scarlet over a waistcoat of lozenges, lace, a collar to the backs of his ears; one stocking white and the other a harlequin's; red heels; half a cloak off the one
 * shoulder; a white wig in a bow, a hat with three points and three plumes, and a white mask with a long nose. There is black silk where his face should be. He has six
 * more to wear (MASKS), and they are of people. One unit is VEY_U metres; +z is the way he faces, the Compliment is on +x and the Reply on -x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const VEY_U = 0.034;
export const VEY_BONES = { hip: 32.8, waist: 1.4, neck: [0, 14, -0.1], shoulder: [5.4, 11.3, -0.2], arm: 10.8, grip: 11.2, wrist: 11.2, leg: [2.5, 0, 0], thigh: 15.4, shin: 14.3, sole: 3.1 };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const SCARLET = [0x200105, 0x3e020a, 0x620410, 0x880718, 0xaa0c20, 0xca1a2c];
const IVORY = [0x6c6670, 0x9c969e, 0xc8c2c6, 0xe8e4e4, 0xfaf7f5, 0xffffff];
const WIG = [0x5c5866, 0x8a8694, 0xb8b4c0, 0xdcd8e0, 0xf4f2f6, 0xffffff];
const GILT = [0x2a1a08, 0x5a3a12, 0x92661e, 0xc89636, 0xecc45e, 0xfff0a8];
const NIGHT = [0x05060c, 0x0c0f1c, 0x171c30, 0x262e4a, 0x3c486c, 0x5e6e98];
const MOON = [0x2c3a58, 0x51658c, 0x8096bc, 0xb0c2de, 0xdce8f6, 0xffffff];
const GREEN = [0x06160e, 0x0c2e1e, 0x14503a, 0x1c7858, 0x34a47c, 0x7cd6ae];
const EMBER = [0xff2438, 0xff8a7c].map((c) => c | GLOW);
const H = { hard: true };

const satin = (q, more = 0) => toneAt(SCARLET, lit(q, more, { base: 0.5, top: 0.3, front: 0.1, fold: 0.4, mottle: 0.05 }));
const white = (q, more = 0) => toneAt(IVORY, lit(q, more, { base: 0.62, top: 0.2, front: 0.08, fold: 0.44, mottle: 0.03 }));
const gilt = (q, more = 0) => metal(GILT, q, more);
const curlC = (q, more = 0) => toneAt(WIG, clamp01(0.42 + 0.3 * (vnoise(q.x * 2.2, q.y * 0.5, q.z * 2.2, 1709) - 0.4) + 0.24 * q.ny - 0.4 * q.crease + more));
/** Lozenges, `u` across and `v` up: 0 and 1 for the two of them, 2 for the line between. */
const lozenge = (u, v, line) => { const [a, b] = [u + v, u - v]; return min(a - floor(a), b - floor(b)) < line ? 2 : (floor(a) + floor(b)) & 1; };
const harlequin = (q, u, v, line = 0.1) => { const k = lozenge(u, v, line); return k === 2 ? SILVER[3] : k ? satin(q, 0.04) : jet(q, 0.02); };

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const K = 2.2;
const TRUNK = loft('vest', 'y', [[-3.6, 0, 0, 3.8, 2.8, 2.9], [0.2, 0, 0, 3.1, 2.3, 2.3], [3.6, 0, 0.1, 3.7, 2.9, 2.6], [7.4, 0, 0.1, 4.7, 3.5, 3], [10, 0, 0, 5.2, 3.2, 3.1], [12, 0, 0, 4.5, 2.6, 2.7], [13.6, 0, -0.1, 2.5, 1.9, 2.1]]);
/** How far to a side his coat stands open: shut to the lace, and cut away below that. */
const opens = (y) => 1.1 + 0.15 * max(0, 8.6 - y) + 0.2 * max(0, 1.6 - y);
const COLLAR = loft('collar', 'y', [[11, 0, -0.1, 3.3, 2.4, 2.7], [13, 0, -0.2, 3.2, 2.5, 2.8], [15.4, 0, -0.4, 3.7, 3, 3.3], [18.4, 0, -0.9, 4.7, 3.6, 4.3]]);
const chest = () => ({
  K, box: [-7.4, 7.4, -4, 18.6, -5.8, 6], blend: 0.5, shell: 0.3, core: JET[0],
  shapes: [
    TRUNK, path('silk', [[0, 11, 0.1], [0, 15.6, 0]], 1.8, 1.3),
    { tag: 'coat', hard: true, d: (x, y, z) => max(TRUNK.d(x, y, z) - 0.62, z > 0 ? opens(y) - abs(x) : -9, -0.4 - y - (z < 0 ? 3 : 0)) }, both((s) => path('coat', [[s * 1.6, 12.2, -0.2], [s * 5.4, 11.4, -0.3]], 1.5, 1.9)),
    { tag: 'lapel', hard: true, d: (x, y, z) => { const u = abs(x) - opens(y); const w = 2.5 * clamp01((y - 2.4) / 5) * (y > 9.4 ? 1 - 0.34 * clamp01((y - 9.4) * 3) + 0.2 * clamp01((y - 9.8) / 2) : 1); return max(abs(TRUNK.d(x, y, z) - 1.02) - 0.42, -0.1 - u, u - w, y - 12.6, 2.4 - y, 0.2 - z); } },
    { ...COLLAR, tag: 'collar', hard: true, d: (x, y, z) => max(abs(COLLAR.d(x, y, z)) - 0.42, 11.6 - y, y - 17.4 + 0.42 * z + (z > 0 ? 0.5 * z : 0), z > 0 ? 1.5 + 0.42 * (y - 12) - abs(x) : -9) },
    // Lace, in three falls, and a stone to hold it.
    ...[[11.2, 3, 1.7, 1.3], [9.4, 3.9, 2.1, 1.5], [7.3, 4.2, 1.5, 1.7]].map(([y, z, w, h]) => ({ ...worked(ell('lace', [0, y, z - 0.3], [w, h, 1]), (x, u) => 0.24 * sin(x * 4.6 + u) * clamp01((y - u) / h + 0.6)), hard: true })),
    hoop('silver', [0, 12.7, 3], 0.95, 0.3, 'z', H), ell('stone', [0, 12.7, 3.1], 0.72, H),
    // What his cloak hangs by; and a rose, that is fresh.
    path('silver', [[-4.9, 12.5, 2.1], [-2.6, 10.4, 4.1], [0.6, 9.6, 5.1], [3, 10.6, 4.4]], 0.3, 0.3, H), ell('silver', [-5, 12.7, 1.9], [1.1, 1.1, 0.7], H),
    ell('rose', [3.3, 10.2, 4.3], [1.2, 1.2, 0.9], H), path('leaf', [[3.3, 9.4, 4.4], [4.6, 8.2, 4.2]], 0.62, 0.12, H), path('leaf', [[3.2, 9.4, 4.4], [2.5, 8, 4.7]], 0.56, 0.12, H),
  ].flat(),
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const u = abs(x);
    if (tag === 'stone') return EMBER[hypot(x + 0.2, y - 12.9) < 0.34 ? 1 : 0];
    if (tag === 'silver') return silver(q, 0.1);
    if (tag === 'lace') return wave(x * 1.6 + y * 0.8, 1.2) < 0.2 ? IVORY[2] : white(q, 0.14);
    if (tag === 'rose') { const [a, r] = [atan2(x - 3.3, y - 10.2), hypot(x - 3.3, y - 10.2)]; return toneAt(SCARLET, 0.5 + 0.34 * wave(r * 1.1 + a / PI, 1)); }
    if (tag === 'leaf') return GREEN[z > 4.4 ? 4 : 3];
    if (tag === 'silk') return JET[1];
    if (tag === 'lapel') { const w = 2.5 * clamp01((y - 2.4) / 5); return w - (u - opens(y)) < 0.5 || y < 3.4 ? SILVER[4] : satin(q, 0.06); }
    if (tag === 'collar') { const top = 17.4 - 0.42 * z - (z > 0 ? 0.5 * z : 0) - y; return top < 0.5 || (z > 0 && u - 1.5 - 0.42 * (y - 12) < 0.4) ? SILVER[4] : COLLAR.d(x, y, z) < 0 ? satin(q) : jet(q, 0.04); }
    if (tag === 'coat') {
      if (z > 0 && u - opens(y) < 0.46) return SILVER[3];
      // A seam down the middle of his back, and one to each side of that, with a curve to them.
      if (z < 0 && (u < 0.24 || abs(u - 1.6 - 0.16 * max(0, y - 1)) < 0.2)) return JET[0];
      return jet(q, 0.05);
    }
    if (z > 1 && u < 0.36 && wave(y, 1.7) < 0.42) return SILVER[5];
    return harlequin(q, atan2(x, z + 1.4) * 1.75 + 0.5, y / 3.6);
  },
});

/** Where the Reply lives when it has nothing to say: on his other hip, its point down and back. */
export const SHEATH = { at: [-5, 2.2, 2.4], way: [-0.14, -0.9, -0.42] };
const hips = () => ({
  K: 2, box: [-7.6, 6.8, -11.6, 2.6, -4.6, 5.4], blend: 0.6, core: JET[0],
  shapes: [
    loft('breech', 'y', [[-5, 0, 0, 3.8, 2.8, 3.1], [-1, 0, 0, 3.6, 2.7, 2.8], [1.8, 0, 0, 3.1, 2.3, 2.3]]),
    // The two points of his waistcoat.
    { tag: 'vest', hard: true, d: (x, y, z) => max(abs(hypot(x / 3.7, z / 2.9) * 3.2 - 3.5 + 0.12 * y) - 0.44, y - 1.6, -3.6 - y + 1.5 * abs(abs(x) - 1.4), 0.6 - z) },
    { tag: 'sash', hard: true, d: (x, y, z) => max(abs(hypot(x / 3.8, z / 3) * 3.4 - 3.9 + 0.14 * y) - 0.5, abs(y - 0.4 - 0.12 * x) - 1) },
    ell('sash', [4, -0.2, 1.6], [1.1, 1.3, 1.1], H), path('sash', [[4.2, -0.8, 1.7], [4.8, -5, 1.9], [4.9, -9, 1.2]], 0.7, 1, { hard: true, flat: 0.6 }), path('sash', [[4.4, -0.8, 1], [5.3, -4, 0.4], [5.6, -7.4, -0.6]], 0.7, 0.95, { hard: true, flat: 0.6 }),
    path('sheath', [[-4.9, 1.2, 2], [-5.6, -4, -0.4], [-6.4, -9.4, -3]], 1.05, 0.62, H), ell('silver', [-6.5, -10, -3.3], [0.7, 0.9, 0.7], H), hoop('silver', [-5, 0.4, 1.7], 1, 0.34, 'y', H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'silver') return silver(q, 0.06);
    if (tag === 'sheath') return wave(y, 3.4) < 0.16 ? SILVER[3] : jet(q, 0.1);
    if (tag === 'sash') return y < -6.4 && x > 3 ? GILT[wave(x + z, 0.9) < 0.4 ? 2 : 4] : satin(q, 0.04 - (wave(y - 0.12 * x, 0.9) < 0.3 && y > -1.4 ? 0.14 : 0));
    if (tag === 'vest') return -3.6 - y + 1.5 * abs(abs(x) - 1.4) > -0.6 ? SILVER[4] : harlequin(q, atan2(x, z + 1.4) * 1.75 + 0.5, y / 3.6);
    return jet(q, 0.02);
  },
});

/** The tails of his coat, a swallow's: each hangs from the back of his waist, and is lined. */
export const TAIL = { at: [1.9, 0.6, -2.3], long: 23 };
const tailZ = (x, y, s) => { const t = clamp01(-y / TAIL.long); return 0.1 * (x * s + 1.4) ** 2 * (1 - 0.4 * t) * (x * s > -1.4 ? 1 : 0.4) - 0.6 * t + (0.16 + 0.3 * t) * sin(x * s * 1.5 + 0.6); };
const tailEdge = (x, y, s) => { const t = clamp01(-y / TAIL.long); const u = x * s; return min(u + 1.9 - 0.7 * t, 3.4 - 0.9 * t ** 2 - u, y + TAIL.long - 2.6 * abs(u - 0.6) * (u > 0.6 ? 0.7 : 0.3)); };
const tail = (s) => () => ({
  K: 1.9, box: [-4.6, 4.6, -23.4, 1.2, -3, 3.4], blend: 0.2, core: JET[0],
  shapes: [{ tag: 'tail', hard: true, d: (x, y, z) => max((abs(z - tailZ(x, y, s)) - 0.44) * 0.9, -tailEdge(x, y, s) * 0.9, y - 0.9) }, ell('silver', [s * 0.4, -0.4, -0.7], [0.7, 0.7, 0.5], H)],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'silver') return silver(q, 0.2);
    const e = tailEdge(q.x, q.y, s);
    if (e < 0.56) return SILVER[4];
    if (q.z > tailZ(q.x, q.y, s) + 0.1) return satin(q, 0.06 + 0.1 * sin(q.x * 1.5));
    return e > 1 && e < 1.4 ? SILVER[2] : jet(q, 0.06);
  },
});

/** Half a cloak: off his left shoulder and round behind, longest where it hangs from. */
const CAPE = loft('cloak', 'y', [[-27, -1.4, -0.6, 10.6, 8, 10], [-14, -1.1, -0.4, 9, 7, 8.6], [-2, -0.8, -0.3, 7.6, 5.8, 6.6], [6, -0.5, -0.2, 6.9, 4.8, 5.1], [10, -0.4, -0.2, 6.6, 4.2, 4.4], [12, -0.3, -0.2, 5.8, 3.6, 3.7], [13.4, -0.2, -0.2, 3.9, 3, 3]]);
/** How far round him a place on it is, 0 straight behind and less to his left; and how far that is from the nearest edge. */
const roundBack = (x, z) => atan2(x + 1, -z);
const capeEdge = (x, y, z) => { const a = roundBack(x, z); const t = clamp01((12 - y) / 38); return min((a + 1.42 + 0.7 * clamp01((y - 9.4) / 2)) * (6 + 3 * t), (0.86 - 0.3 * t - a) * (6 + 3 * t), y + 26 - 9 * max(0, a + 0.5)); };
const cloak = () => ({
  K: 1.6, box: [-13, 8, -26.6, 13.8, -12, 5], blend: 0.2, core: JET[0],
  shapes: [{ tag: 'cloak', hard: true, d: (x, y, z) => { const t = clamp01((12 - y) / 38); return max((abs(CAPE.d(x, y, z) - 0.9 - (0.12 + 1.1 * t) * sin(roundBack(x, z) * 8.5)) - 0.72) * 0.72, -capeEdge(x, y, z), y - 13.2); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const e = capeEdge(x, y, z);
    if (e < 0.62) return SILVER[4];
    const t = clamp01((12 - y) / 38);
    const fold = sin(roundBack(x, z) * 8.5);
    if (CAPE.d(x, y, z) - 0.9 - (0.12 + 1.1 * t) * fold < 0) return satin(q, 0.02 - 0.14 * fold * t);
    return e > 1.3 && e < 1.9 ? SILVER[2] : jet(q, 0.04 + 0.2 * fold * t);
  },
});

/* ------------------------------------------------------------ his head, and what is on it ------------------------------------------------------------ */

/** Silk, and two sparks a long way in. */
const head = () => ({
  K: 2.6, box: [-4.4, 4.4, -2.6, 8.8, -4.6, 4], blend: 0.4, core: JET[0],
  shapes: [
    path('silk', [[0, -2.2, -0.1], [0, 1.6, -0.1]], 1.3, 1.4), ell('silk', [0, 4.1, 0], [2.7, 3.9, 3]), ell('silk', [0, 1.6, 1.4], [1.7, 1.5, 1.5]),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.z > 1 && hypot(abs(q.x) - 1.3, q.y - 4.7) < 0.36 ? EMBER[0] : JET[q.ny > 0.5 ? 2 : 1]),
});
const wig = () => ({
  K: 2.6, box: [-4.4, 4.4, -2.6, 8.8, -4.6, 4], blend: 0.3, core: WIG[0],
  shapes: [
    { ...cut(ell('wig', [0, 4.7, -0.5], [3.5, 3.9, 3.7]), (x, y, z) => max(z - 1.4 + 0.3 * abs(y - 5), 1.4 - y)), hard: true },
    ...both((s) => [[1.4, 0.9], [3, 0.95], [4.6, 0.85]].map(([y, r]) => path('curl', [[s * (3.2 + 0.1 * r), y, -1.9], [s * 3.3, y, 1.1]], r, r, H))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'wig') return curlC(q);
    { const c = y > 3.8 ? 4.6 : y > 2.2 ? 3 : 1.4; const r = hypot(abs(x) - 3.3, y - c); return z > 0.7 && wave(r * 1.3 + atan2(y - c, abs(x) - 3.3) / (2 * PI), 1) < 0.34 ? WIG[1] : curlC(q, 0.06); }
  },
});
/** What is left of it is tied behind. */
export const QUEUE = [0, 2.6, -3.7];
const queue = () => ({
  K: 2.4, box: [-3.2, 3.2, -9.6, 1.8, -2, 1.6], blend: 0.2, core: WIG[0],
  shapes: [path('wig', [[0, 0.4, 0.2], [0.2, -2.6, -0.4], [0.1, -6, -0.3], [-0.2, -9.2, 0.2]], 1.1, 0.3), ...both((s) => [path('bow', [[0, -0.2, -0.4], [s * 1.5, 0.7, -0.6], [s * 2.6, 0.5, -0.5]], 0.4, 0.95, { hard: true }), path('bow', [[0, -0.2, -0.6], [s * 0.9, -2.4, -1.1], [s * 1.3, -4.4, -1]], 0.4, 0.62, H)]), ell('bow', [0, -0.1, -0.7], 0.72, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bow' ? satin(q, 0.12) : curlC(q, wave(q.y + q.x, 1.8) < 0.24 ? -0.24 : 0)),
});

/** A hat with three points to it, `at` where the crown sits: the brim of it is turned up on three sides, and one of the points is before him. */
const SIDES3 = [PI / 3, PI, -PI / 3];
const toBrim = (x, z) => { let d = 0; for (const a of SIDES3) d += max(0, x * sin(a) + z * cos(a)) ** 3; return Math.cbrt(d) - 4.4; };
const brimHigh = (x, z) => { const [r, a] = [hypot(x, z), atan2(x, z)]; let c = 0; for (const s of SIDES3) c = max(c, cos(a - s)); return r < 0.1 ? 0 : 0.9 + 3.3 * clamp01((c - 0.6) / 0.4) ** 0.7; };
const tricorne = (dy = 0) => [
  { tag: 'brim', hard: true, d: (x, y, z) => { const v = y - dy; const d = toBrim(x, z) - 0.24 * max(0, v); return max(max(abs(d) - 0.42, -v - 0.4), v - brimHigh(x, z)); } },
  { tag: 'brim', hard: true, d: (x, y, z) => max(toBrim(x, z), abs(y - dy) - 0.42) },
  { ...cut(ell('crown', [0, dy + 0.2, -0.1], [3.4, 3.4, 3.7]), (x, y) => dy - y), hard: true },
];
const hatC = (q, dy = 0) => {
  const v = q.y - dy;
  if (q.tag === 'crown') return v < 1.1 ? SCARLET[3] : jet(q, 0.06);
  if (brimHigh(q.x, q.z) - v < 0.62 && v > 0.5) return SILVER[4];
  return toBrim(q.x, q.z) - 0.24 * max(0, v) < -0.05 && v > 0.3 ? jet(q, 0.14) : jet(q, 0.04);
};
export const HAT = [0, 7.2, -0.2];
const hat = () => ({
  K: 2.2, box: [-7, 7, -1, 5, -7.4, 7.4], blend: 0.1, core: JET[0],
  shapes: [...tricorne(), ell('knot', [-3.9, 1.6, 1.6], [0.8, 1.5, 1.5], { hard: true }), ell('stone', [-4.6, 1.7, 1.7], 0.7, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'stone' ? EMBER[0] : q.tag === 'knot' ? satin(q, 0.1) : hatC(q)),
});
/** A feather along `pts`, `w` across half of it. */
const feather = (tag, pts, w) => { const o = path(tag, pts, 0.24, 0.16, { hard: true, flat: 0.62 }); return { ...o, d(x, y, z) { const t = o.along(x, y, z); return (o.d(x, y, z) - w * sin(PI * min(1, 0.06 + 0.9 * t ** 0.8)) ** 0.8 * (0.86 + 0.14 * wave(t * 15))) * 0.8; } }; };
export const PLUMES = [-3.6, 1.6, 0.6];
const plumes = () => ({
  K: 2, box: [-5.4, 7.6, -1, 13, -16.6, 3], blend: 0.1, core: IVORY[1],
  shapes: [
    feather('red', [[0, 0.4, 0], [-0.6, 5.6, -0.6], [0, 9.8, -4], [1.4, 10.6, -9], [2.6, 8.4, -13.6]], 1.9),
    feather('white', [[0.2, 0.4, -0.4], [0.6, 4, -2.4], [1.8, 6.2, -6.6], [3.2, 5.4, -11], [4.4, 2.6, -14.4]], 1.7),
    feather('black', [[-0.2, 0.4, 0.4], [-1.8, 5, 0.6], [-2.6, 8.4, -2.4], [-2.6, 9.2, -6.6], [-2.2, 7.4, -10.4]], 1.6),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const t = q.shape.along(q.x, q.y, q.z);
    const lvl = clamp01(0.4 + 0.34 * t + 0.22 * q.ny - (wave(t * 15) < 0.24 ? 0.2 : 0));
    return toneAt({ red: SCARLET, white: IVORY, black: JET }[q.tag], q.tag === 'white' ? min(0.99, lvl + 0.1) : lvl);
  },
});

/* ------------------------------------------------------------ faces ------------------------------------------------------------ */

const VISAGE = loft('face', 'y', [[-4.9, 0, -2.6, 0.6, 1.9, 1], [-3.9, 0, -2.6, 1.8, 2.9, 1], [-1.4, 0, -2.6, 2.7, 3.4, 1], [1.4, 0, -2.6, 3.3, 3.6, 1], [3.4, 0, -2.6, 3.1, 3.3, 1], [4.7, 0, -2.6, 2, 2.5, 1], [5.1, 0, -2.6, 0.6, 1.4, 1]]);
const FACE = { ...sheet(VISAGE, 0.4), tag: 'face', d: (x, y, z) => max(abs(VISAGE.d(x, y, z)) - 0.4, -1.9 - z) };
/** Slanted, and black, with a spark in it: 0 the spark, 1 black, or -1. */
const eyeAt = (x, y, up = 0.24, tall = 0.62) => { const u = abs(x) - 1.45; const r = hypot(u / 1.02, (y - 0.9 - up * u) / tall); return r > 1 ? -1 : hypot(u, y - 0.9) < 0.34 ? 0 : 1; };
/** Where its mouth is: under 0 in it. `s` how it is turned up at the ends. */
const mouth = (x, y, s, wide = 1.5, thick = 0.42) => { const u = abs(x) / wide; return u > 1 ? 1 : abs(y + 2.3 - s * u * u * 0.9) - thick * (1.1 - u); };
const rim = (x, y, z) => VISAGE.d(x, y, z) > -0.1 && (z < -1.3 || y > 4.8 || y < -4.6);
const brows = (tag, up) => both((s) => path(tag, [[s * 0.5, 1.9, 1.2], [s * 1.6, 2.4 + up * 0.5, 0.9], [s * 2.8, 2.5 + up, -0.2]], 0.42, 0.2, H));
const spikes = (tag, list, r = 0.6) => list.map(([a, b]) => path(tag, [a, b], r, 0.1, H));
const rays = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * PI * 2; const l = i % 2 ? 1.36 : 1.72; return [[sin(a) * 3, 0.2 + cos(a) * 4.4, -1.4], [sin(a) * 3.3 * l, 0.2 + cos(a) * 4.4 * l, -1.6]]; });
/** What each of them is: more shapes than a face has, and how a place on it is painted. `base` is the paint of the face, `s` its smile. */
const FACES = {
  // His own.
  vey: {
    s: 1, base: (q) => white(q, 0.08), lip: SCARLET[3], box: [-4, 4, -5.6, 5.6, -2.4, 8.4],
    more: [path('nose', [[0, 1.5, 0.4], [0, 0.7, 2.6], [0, -0.9, 5.4], [0, -2.9, 7.4]], 1.05, 0.3, H), ...brows('silver', 0.6), ell('stone', [0, 3.2, 0.8], [0.5, 0.8, 0.4], H)],
    on: ({ x, y }) => (abs(x - 1.45) / 1.1 + abs(y - 0.7) / 3 < 1 ? SCARLET[4] : 0),
  },
  // She laughed at everything.
  sun: { s: 1.4, base: (q) => gilt(q, 0.04), lip: GILT[0], box: [-6.2, 6.2, -8, 8.4, -2.4, 2], more: [...spikes('gilt', rays, 0.85), path('gilt', [[0, 1.4, 0.8], [0, -0.7, 1.7]], 0.5, 0.62, H)], on: ({ x, y }) => (hypot(abs(x) - 2, y + 0.9) < 0.6 ? 0xe88a3a : 0) },
  // He did not.
  tear: {
    s: -1.2, base: (q) => jet(q, 0.16), lip: SILVER[4], box: [-4, 4, -5.6, 8, -2.4, 2.4],
    more: [...brows('silver', -0.9), path('silver', [[0, 1.4, 0.8], [0, -0.6, 1.6]], 0.4, 0.5, H), path('silver', [[-1.6, 0, 1.2], [-1.8, -1.5, 1]], 0.24, 0.52, H), ...spikes('silver', [[[0, 4.4, -0.6], [0, 7.4, -1]], [[1.7, 4, -0.8], [2.4, 6.4, -1.2]], [[-1.7, 4, -0.8], [-2.4, 6.4, -1.2]]], 0.7)],
    on: ({ x, y, z }) => (z > 0 && abs(x) < 0.7 && abs(x) / 0.7 + abs(y - 3) / 1.1 < 1 ? SILVER[4] : 0),
  },
  // Nor would he stop.
  devil: {
    s: 1.7, base: (q) => satin(q, 0.12), lip: IVORY[4], box: [-5.8, 5.8, -8.2, 10, -2.6, 4], grin: true,
    more: [...both((s) => path('horn', [[s * 2, 3.8, -0.4], [s * 3.8, 5.6, 0.6], [s * 4.6, 7.8, 0.4], [s * 3.9, 9.6, -0.8]], 1.05, 0.14, H)), ...brows('gilt', 1.5), path('nose', [[0, 1.4, 0.8], [0, -0.4, 2.7], [0, -1, 2.2]], 0.5, 0.62, H), path('beard', [[0, -4.2, 0], [0, -6, 0.9], [0.2, -7.8, 0.6]], 0.85, 0.12, H)],
  },
  // She was never there for more than half of it.
  moon: {
    s: 0.4, base: (q) => (q.x > 0.1 + 0.3 * sin(q.y) ? toneAt(NIGHT, 0.5 + 0.3 * q.ny + 0.1 * q.nz) : toneAt(MOON, lit(q, 0.06, { base: 0.62, top: 0.2, fold: 0.4, mottle: 0.04 }))), lip: 0x7a90c0, box: [-7.6, 4.4, -7.8, 7.8, -2.6, 2.2],
    more: [{ tag: 'moon', hard: true, d: (x, y, z) => max(hypot(x, y) - 7.1, 5.9 - hypot(x - 2.4, y), abs(z + 1.5) - 0.44) }, path('moon', [[-0.1, 1.4, 0.7], [-0.1, -0.6, 1.6]], 0.42, 0.52, H)],
    on: ({ x, y, z }) => (x > 1 && z > -1 && [[2, 3], [2.5, -1.4], [1.3, -3]].some(([a, b]) => abs(x - a) + abs(y - b) < 0.42) ? MOON[5] : 0),
  },
  // She told him that he led too much.
  peacock: {
    s: 0.8, base: (q) => (q.y > -0.7 - 0.24 * abs(q.x) ? toneAt(GREEN, lit(q, 0.04, { base: 0.5, top: 0.3, fold: 0.3 })) : white(q, 0.02)), lip: SCARLET[4], box: [-7.6, 7.6, -5.6, 13, -3.4, 2.2],
    more: [...[-1, -0.5, 0, 0.5, 1].map((a, i) => feather('plume', [[a * 1.6, 3.4, -1], [a * 3.4, 7, -1.5 - 0.2 * (i % 2)], [a * 5, 11.6 - 2.4 * abs(a), -2]], 1.5)), ...brows('gilt', 1.1), path('gilt', [[0, 1.4, 0.8], [0, -0.6, 1.5]], 0.4, 0.44, H)],
    on: ({ x, y }) => (abs(y + 0.7 + 0.24 * abs(x)) < 0.3 ? GILT[4] : 0),
  },
  // Nobody asked it.
  cat: {
    s: 0.9, base: (q) => (hypot(q.x - 1.9, q.y - 1.8) < 2.3 ? jet(q, 0.16) : white(q, 0.1)), lip: 0x3a2430, box: [-4.8, 4.8, -5.6, 8.4, -2.8, 3],
    more: [...both((s) => cut(path('ear', [[s * 2.1, 3.4, -1.2], [s * 3, 7.6, -1.4]], 1.7, 0.16, H), (x, y, z) => abs(z + 1.3) - 0.62)), ell('muzzle', [0, -1.5, 0.9], [1.5, 1, 1], H), ell('snout', [0, -0.8, 1.8], [0.5, 0.36, 0.4], H)],
    on: ({ x, y, z }) => (z > -0.6 && abs(x) > 1.5 && abs(x) < 3 && y < -0.6 && y > -2.4 && wave(y - 0.24 * abs(x), 0.8) < 0.24 ? JET[3] : 0),
  },
};
export const MASKS = Object.keys(FACES);
const face = (id) => {
  const F = FACES[id];
  return () => ({
    K: 2.7, box: F.box, blend: 0.1, core: JET[0], shapes: [FACE, ...F.more],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      if (tag === 'stone') return EMBER[0];
      if (tag === 'silver') return silver(q, 0.14);
      if (tag === 'gilt') return gilt(q, 0.08);
      if (tag === 'horn') return JET[wave(q.shape.along(x, y, z) * 9) < 0.3 ? 1 : 3];
      if (tag === 'beard') return JET[2];
      if (tag === 'ear') return z > -1.1 && abs(abs(x) - 2.5) < 0.6 && y < 6 ? 0xd88a96 : F.base(q);
      if (tag === 'snout') return 0xd87a88;
      if (tag === 'moon') return hypot(x, y) > 6.6 ? MOON[5] : toneAt(MOON, 0.44 + 0.2 * vnoise(x * 0.7, y * 0.7, 3, 77) + 0.16 * q.nz);
      if (tag === 'plume') { const t = q.shape.along(x, y, z); return t > 0.62 && t < 0.86 ? (abs(t - 0.74) < 0.05 && q.shape.d(x, y, z) < -0.5 ? NIGHT[1] : q.shape.d(x, y, z) < -0.35 ? 0x1c5ab0 : GILT[4]) : toneAt(GREEN, 0.36 + 0.4 * t - (wave(t * 15) < 0.24 ? 0.18 : 0)); }
      // The inside of it.
      if (tag === 'face' && VISAGE.d(x, y, z) < 0) return JET[1];
      if (tag === 'face' && z > -1.2) {
        const e = eyeAt(x, y);
        if (e >= 0) return e ? 0x060308 : EMBER[0];
        const u = mouth(x, y, F.s, F.grin ? 2 : 1.5, F.grin ? 0.72 : 0.4);
        if (u < 0) return F.grin && wave(x + 0.2, 0.7) < 0.22 ? 0x1a0208 : F.lip;
        if (abs(x) < 0.2 && F.grin && y > -2 && y < 0) return SCARLET[1];
      }
      if (tag === 'face' && rim(x, y, z)) return id === 'sun' ? GILT[5] : id === 'devil' ? GILT[3] : SILVER[3];
      return F.on?.(q) || F.base(q);
    },
  });
};
/** A length of the ribbons they were tied on with. */
export const RIBBON = 2.6;
const ribbon = () => ({ K: 2.4, box: [-0.9, 0.9, -RIBBON - 0.4, 0.4, -0.5, 0.5], blend: 0.1, core: SCARLET[1], shapes: [slab('silk', [0, -RIBBON / 2, 0], [0.62, RIBBON / 2 + 0.3, 0.26], 0.1, H)], paint: (q) => (q.d > 0 ? 0 : SCARLET[abs(q.x) > 0.34 ? 3 : 5]) });

/* ------------------------------------------------------------ arms and legs ------------------------------------------------------------ */

const arm = (s) => () => ({
  K, box: [-3.8, 3.8, -11.8, 3.4, -3.6, 3.6], blend: 0.6, shell: 0.3, core: JET[0],
  shapes: [
    worked(loft('coat', 'y', [[-11.4, 0, 0, 1.45, 1.5, 1.5], [-6, 0, 0, 1.6, 1.7, 1.65], [-3, s * 0.1, 0, 2.2, 2.2, 2.2], [0, s * 0.2, 0, 2.5, 2.4, 2.4], [1.8, 0, 0, 1.5, 1.6, 1.6], [2.4, 0, 0, 0.8, 0.9, 0.9]]), (x, y, z) => (y > -4 ? 0.12 * sin(atan2(x, z) * 9) : 0.1 * sin((y + 0.4 * x) * 2.2))),
    hoop('silver', [0, -4.4, 0], 1.95, 0.3, 'y', { hard: true, h: 0.7 }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'silver') return silver(q, 0.06);
    // Slashed at the shoulder, and there is scarlet under it.
    if (q.y > -4 && q.y < 0.8 && wave(atan2(q.x, q.z) * 1.43 + 0.5) < 0.3) return satin(q, 0.16);
    return jet(q, 0.07);
  },
});
const CUFF = loft('cuff', 'y', [[-8.6, 0, 0, 2.9, 3, 3], [-6, 0, 0, 2.5, 2.6, 2.6], [-3.6, 0, 0, 1.9, 2, 2]]);
const fore = (s) => () => ({
  K: 2.4, box: [-3.8, 3.8, -11.4, 2.4, -3.8, 3.8], blend: 0.4, core: JET[0],
  shapes: [
    loft('coat', 'y', [[-8, 0, 0, 1.3, 1.4, 1.4], [-4, 0, 0, 1.5, 1.6, 1.6], [0, 0, 0, 1.6, 1.7, 1.7], [1.6, 0, 0, 1.2, 1.3, 1.3]]), path('glove', [[0, -8, 0], [0, -10.8, 0]], 1.2, 1.25),
    { ...CUFF, hard: true, d: (x, y, z) => max(abs(CUFF.d(x, y, z)) - 0.42, -8.2 - y, y + 3.8) },
    // Lace out of it, in points.
    { tag: 'lace', hard: true, d: (x, y, z) => { const a = atan2(x, z); return max(abs(hypot(x, z) - 1.9 + 0.14 * (y + 8) * 1.4 - 0.2 * sin(a * 9)) - 0.36, y + 7.4, -10.5 + 0.7 * wave(a * 1.43) - y); } },
    ...[-4.9, -6.2, -7.5].map((y) => ell('silver', [s * (2.5 + 0.13 * (-4.9 - y)), y, 0.5], 0.5, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'silver') return SILVER[5];
    if (tag === 'lace') return wave(atan2(x, z) * 2.86) < 0.2 ? IVORY[2] : white(q, 0.12);
    if (tag === 'glove') return white(q, 0.06);
    if (tag === 'cuff') return y < -7.6 || y > -4.3 ? SILVER[4] : CUFF.d(x, y, z) < -0.1 ? jet(q) : satin(q, 0.08);
    return jet(q, 0.08);
  },
});
const hand = (s) => () => ({ K: 2.9, box: [-2.4, 2.4, -2.6, 2.4, -2.6, 2.6], blend: 0.5, core: IVORY[1], shapes: fist(s, 0.76), paint: (q) => (q.d > 0 ? 0 : white(q, 0.06)) });

const thigh = (s) => () => ({
  K: 2, box: [-3.8, 3.8, -16.6, 2.4, -3.8, 3.8], blend: 0.7, core: JET[0],
  shapes: [
    loft('breech', 'y', [[-16, 0, 0, 1.6, 1.75, 1.7], [-13.4, 0, 0.1, 1.95, 2.1, 1.95], [-6, s * 0.1, 0, 2.3, 2.4, 2.35], [0, 0, 0, 2.5, 2.65, 2.75], [1.6, 0, 0, 2.2, 2.4, 2.5]]),
    hoop('garter', [0, -14.6, 0], 1.95, 0.42, 'y', { hard: true, h: 0.8 }), ell('garter', [s * 2.1, -14.6, 0.5], [0.8, 0.8, 0.8], H), path('garter', [[s * 2.3, -14.8, 0.5], [s * 2.8, -16.4, 0.9]], 0.5, 0.36, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'garter') return satin(q, 0.12);
    const a = atan2(q.z, s * q.x);
    if (abs(a) < 0.16) return SILVER[wave(q.y, 1.6) < 0.4 ? 5 : 3];
    return jet(q, 0.05 + (wave(q.y * 0.4 + q.x * 0.5, 1.9) < 0.14 ? -0.1 : 0));
  },
});
/** One of his stockings is white, with a clock up the side of it; the other is not. */
const shin = (s) => () => ({
  K: 2.3, box: [-3, 3, -15, 2.4, -3.4, 3], blend: 0.5, core: JET[0],
  shapes: [loft('hose', 'y', [[-14.6, 0, 0, 1, 1.15, 1.1], [-11, 0, -0.1, 1.15, 1.25, 1.35], [-5.4, 0, -0.3, 1.75, 1.6, 2.15], [-1.4, 0, 0, 1.6, 1.75, 1.65], [0.6, 0, 0.1, 1.65, 1.9, 1.65], [1.6, 0, 0, 1.2, 1.4, 1.2]])],
  paint(q) {
    if (q.d > 0) return 0;
    if (s < 0) return harlequin(q, atan2(q.x, q.z) * 0.477 + 0.5, q.y / 5.2);
    const a = atan2(q.z, q.x);
    if (abs(a) < 0.3 && q.y < -7 && abs(a) < 0.3 * clamp01((q.y + 14.6) / 5)) return SILVER[2];
    return white(q, 0.02);
  },
});
/** Black pumps, a red heel to them, and a buckle with a stone. */
const foot = () => ({
  K: 2.6, box: [-2.6, 2.6, -3.3, 2.4, -3.6, 7], blend: 0.4, core: JET[0],
  shapes: [
    path('hose', [[0, 1, 0], [0, -0.8, 0]], 1.05, 1.2),
    ...[path('shoe', [[0, -1, -1], [0, -1.4, 1.6], [0, -2, 4], [0, -2.2, 5.6]], 1.35, 0.6), path('heel', [[0, -1.8, -1.5], [0, -3.2, -1.7]], 1.1, 0.72, H)].map((o) => cut(o, (x, y) => -3.1 - y)),
    slab('silver', [0, -0.5, 2.2], [1.3, 0.34, 0.9], 0.2, { hard: true, rot: [0.42, 0, 0] }), ell('stone', [0, -0.2, 2.3], [0.5, 0.42, 0.42], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'stone') return EMBER[0];
    if (q.tag === 'silver') return silver(q, 0.2);
    if (q.tag === 'hose') return JET[2];
    if (q.tag === 'heel') return satin(q, 0.2);
    return q.y < -2.6 ? SCARLET[2] : jet(q, 0.18);
  },
});

/* ------------------------------------------------------------ what he has in his hands ------------------------------------------------------------ */

/** The Compliment: where each length of the blade of it bends, from the middle of his fist; how far its point is. */
export const RAPIER = { bends: [10, 19.6, 29.2], tip: 39.4, guard: 3 };
/** The Reply. */
export const REPLY = { tip: 19.6 };
const wideAt = (y) => 0.86 - 0.5 * clamp01((y - RAPIER.guard) / (RAPIER.tip - RAPIER.guard));
/** From `a` to `b` of the blade, by its own lengths. */
const steel = (a, b, end) => ({ tag: 'blade', hard: true, d: (x, y, z) => { const w = wideAt(y) * (end ? clamp01((RAPIER.tip - y) / 3) ** 0.7 + 0.05 : 1); return max((abs(x) / w + abs(z) / (0.62 * w + 0.14) - 1) * 0.5, a - y, y - b); } });
const bladeC = ({ x, y, z }) => (y < 9.4 && abs(x) < 0.3 ? SCARLET[4] : abs(x) < 0.24 ? SILVER[5] : x * z > 0 ? SILVER[3] : SILVER[4]);
const HILT = [
  path('grip', [[0, -2.8, 0], [0, 2, 0]], 0.62, 0.74, H), ell('silver', [0, -3.9, 0], [0.95, 1.2, 0.95], H), ell('stone', [0, -5, 0], 0.5, H),
  // The cup, pierced; the bow over his knuckles; the ring for his finger; and the bar.
  { ...cut(sheet(ell('cup', [0, 0.4, 0], [3.1, 3.1, 3.1]), 0.34), (x, y) => 1.7 - y), hard: true }, path('silver', [[0, 2.6, 2.2], [0, 0.6, 3.3], [0, -1.8, 2.6], [0, -3.7, 0.6]], 0.36, 0.34, H), hoop('silver', [0, 3.9, 0], 1.5, 0.3, 'z', H),
  path('silver', [[-4.6, 2.9, 0], [4.6, 2.9, 0]], 0.36, 0.36, H), ell('silver', [4.8, 2.9, 0], 0.66, H), ell('silver', [-4.8, 2.9, 0], 0.66, H),
];
const hiltC = (q) => {
  if (q.tag === 'stone') return EMBER[0];
  if (q.tag === 'grip') return wave(q.y + 0.24 * atan2(q.x, q.z), 0.86) < 0.3 ? SILVER[3] : JET[1];
  if (q.tag === 'cup') { const a = atan2(q.x, q.z); return wave(a * 1.27 + 0.5) + wave(q.y, 1.5) < 0.62 ? SCARLET[3] : silver(q, 0.16); }
  return q.tag === 'blade' ? bladeC(q) : silver(q, 0.16);
};
const hilt = () => ({ K: 2.9, box: [-5.6, 5.6, -5.8, 10.2, -3.8, 3.8], blend: 0.1, core: SILVER[1], shapes: [...HILT, steel(2, RAPIER.bends[0])], paint: (q) => (q.d > 0 ? 0 : hiltC(q)) });
const length = (i) => { const [a, b] = [RAPIER.bends[i], RAPIER.bends[i + 1] ?? RAPIER.tip]; return () => { const s = steel(a - 0.2, b, i === 2); return { K: 2.9, box: [-1, 1, -0.3, b - a + 0.1, -1, 1], blend: 0, core: SILVER[3], shapes: [{ ...s, d: (x, y, z) => s.d(x, y + a, z) }], paint: (q) => (q.d > 0 ? 0 : bladeC({ x: q.x, y: q.y + a, z: q.z })) }; }; };
/** The whole of one, for the air to hold. */
const rapier = () => ({ K: 2, box: [-5.6, 5.6, -5.8, RAPIER.tip + 0.2, -3.8, 3.8], blend: 0.1, core: SILVER[1], shapes: [...HILT, steel(2, RAPIER.tip, true)], paint: (q) => (q.d > 0 ? 0 : hiltC(q)) });
const dagger = () => ({
  K: 2.8, box: [-4.6, 4.6, -4.6, REPLY.tip + 0.2, -2.6, 3.6], blend: 0.1, core: SILVER[1],
  shapes: [
    path('grip', [[0, -2.4, 0], [0, 1.8, 0]], 0.6, 0.7, H), ell('silver', [0, -3.4, 0], [0.85, 1.05, 0.85], H), path('silver', [[-3.8, 2.3, 0], [3.8, 2.3, 0]], 0.38, 0.38, H), ell('silver', [3.9, 2.3, 0], 0.6, H), ell('silver', [-3.9, 2.3, 0], 0.6, H),
    // A sail of it over the back of his hand.
    { tag: 'cup', hard: true, d: (x, y, z) => max(abs(hypot(x * 0.6, z - 0.2) - 2.6) - 0.34, 0.9 - z, y - 2.6, abs(x) - 0.7 - 0.62 * (y + 3.4)) },
    { tag: 'blade', hard: true, d: (x, y, z) => { const w = 1.15 * (1 - clamp01((y - 2) / 17.6)) ** 0.6 + 0.06; return max((abs(x) / w + abs(z) / (0.5 * w + 0.16) - 1) * 0.5, 1.9 - y, y - REPLY.tip); } },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'blade' ? (abs(q.x) < 0.26 && q.y < 9 ? SCARLET[4] : q.x * q.z > 0 ? SILVER[3] : SILVER[5]) : hiltC(q)),
});
/** What he looks at, now and then, to see that it is still the same time. */
const watch = () => ({
  K: 3.4, box: [-2, 2, -2.2, 3, -1, 1], blend: 0.1, core: GILT[0],
  shapes: [{ ...lathe('gilt', [0, 0, -0.6], [[0, 1.5], [0.3, 1.8], [0.9, 1.8], [1.2, 1.5]], 'z') }, hoop('gilt', [0, 2.3, 0], 0.5, 0.2, 'z', H)],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (z > 0.3 && hypot(x, y) < 1.4) return (abs(x) < 0.17 && y > -0.1 && y < 1.1) || (abs(x + 0.24 * y) < 0.15 && y > 0 && y < 0.8) ? JET[0] : hypot(x, y) > 1.1 && wave((atan2(x, y) / (2 * PI)) * 12 + 0.5) < 0.4 ? JET[2] : 0xfff2d8 | GLOW;
    return gilt(q, 0.1);
  },
});
const fob = () => ({ K: 3, box: [-0.4, 0.4, -0.1, 1.1, -0.4, 0.4], blend: 0, core: GILT[2], shapes: [slab('gilt', [0, 0.5, 0], [0.2, 0.34, 0.2], 0.05, H)], paint: (q) => (q.d > 0 ? 0 : GILT[4]) });

/* ------------------------------------------------------------ those he has danced with ------------------------------------------------------------ */

/** One of them: a cloak, a hat, an arm to hold a blade out with, and nobody in it. It hangs from where the face goes (GUEST.face), which is where it starts. */
export const GUEST = { long: 47, face: [0, 0, 2.7], hand: [4, -12.4, 15], hat: 3.4 };
const GOWN = loft('gown', 'y', [[-47.4, 0, -1, 12, 10.6, 12.4], [-38, 0, -0.6, 9.8, 8.6, 9.6], [-24, 0, -0.2, 7, 5.8, 6.2], [-14, 0, 0, 6, 4.4, 4.6], [-9.4, 0, 0, 6.4, 3.9, 3.9], [-7, 0, 0, 4.4, 3, 3], [-5, 0, 0, 2.2, 2, 2]]);
const pleat = (x, z, y) => (0.1 + 1.2 * clamp01((-14 - y) / 33)) * sin(atan2(x, z) * 10);
const guest = () => ({
  K: 1.5, box: [-13.4, 13.4, -47, 9, -14, 17], blend: 0.4, core: JET[0],
  shapes: [
    { ...GOWN, hard: true, d: (x, y, z) => max((GOWN.d(x, y, z) - pleat(x, z, y)) * 0.8, -46.6 + 1.2 * wave(atan2(x, z) * 3.2) - y) }, ell('dark', [0, 0, 0], [2.8, 4, 3]), path('dark', [[0, -3, 0], [0, -7, 0]], 1.4, 1.8),
    path('sleeve', [[5.2, -9.4, 0], [6.8, -14.4, 5], [4.6, -12.8, 12]], 2, 1.7, H), hoop('silver', [4.4, -12.7, 12.4], 1.9, 0.42, 'z', H), ell('glove', [4, -12.4, 14.6], [1.6, 1.8, 1.8], H),
    ...tricorne(GUEST.hat), feather('red', [[-3.6, 5, 0.4], [-3.6, 8.4, -1], [-1.4, 8.6, -6], [0.6, 6, -10.4]], 1.5),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'dark') return JET[0];
    if (tag === 'silver') return silver(q, 0.1);
    if (tag === 'glove') return white(q, 0.06);
    if (tag === 'red') return satin(q, 0.14);
    if (tag === 'brim' || tag === 'crown') return hatC(q, GUEST.hat);
    if (tag === 'sleeve') return jet(q, 0.08);
    const a = abs(atan2(x, z));
    const wide = 0.06 + 0.5 * clamp01((-9 - y) / 38);
    if (a < wide) return satin(q, 0.02 - (a < 0.05 ? 0.24 : 0));
    if (a < wide + 0.07 || y < -45.4 + 1.2 * wave(atan2(x, z) * 3.2)) return SILVER[4];
    return jet(q, 0.04 + 0.2 * sin(atan2(x, z) * 10) * clamp01((-14 - y) / 20));
  },
});

let kit = null;
export function veyForm() {
  kit ||= joinForms([], VEY_U, [
    ['hips', hips], ['chest', chest], ['head', head], ['wig', wig], ['queue', queue], ['hat', hat], ['plumes', plumes], ['cloak', cloak], ['hilt', hilt], ...[0, 1, 2].map((i) => [`steel${i}`, length(i)]), ['dagger', dagger], ['rapier', rapier],
    ['ribbon', ribbon], ['watch', watch], ['fob', fob], ['guest', guest], ...MASKS.map((id) => [id, face(id)]),
    ...[['L', -1], ['R', 1]].flatMap(([k, s]) => [[`arm${k}`, arm(s)], [`fore${k}`, fore(s)], [`hand${k}`, hand(s)], [`thigh${k}`, thigh(s)], [`shin${k}`, shin(s)], [`foot${k}`, foot], [`tail${k}`, tail(s)]]),
  ].map(([id, spec]) => [id, () => carveForm(spec())]));
  return kit;
}
