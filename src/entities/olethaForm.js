import { both, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, less, loft, pair, path, slab, toneAt, vnoise } from './giantForm.js';
import { cloth, fist, foreArm, lit, metal, palm, sheet, skinC as skinOf, worked } from './manForm.js';
import { GLOW } from './piratePaint.js';

/**
 * Mother Oletha, the Silk Abbess, carved in pieces over the kit's man, and drawn out half as tall again as one. She is in white silk and violet, antlers of
 * silver thread on her brow with a web between them, a cloth bound over her eyes with six others sewn along it. From the hips down she is wound up, as she wound
 * up her sisters, and her feet are not on the floor. What is on her back does the walking: it is as big as a child, black and silver, it has six
 * legs, and it is never far from her ear. One unit is OLE_U metres; +z is the way she faces.
 */
const { abs, atan2, floor, hypot, max, min, PI, sin } = Math;
export const OLE_U = 0.035;
export const OLE_BONES = { hip: 26, waist: 1.5, neck: [0, 15.2, 1], shoulder: [5.5, 11.6, -0.3], arm: 9.6, grip: 10, wrist: 8.6, leg: [1.6, 0, 0], thigh: 12, shin: 11, sole: 3 };

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

export const SILK = [0x5e5878, 0x7f7996, 0xa09ab4, 0xbeb8ce, 0xd8d2e4, 0xeeeaf6];
/** Her veil is a shade nearer to violet. */
const GAUZE = [0x584a80, 0x786a9e, 0x988ab8, 0xb6a8d0, 0xd0c4e4];
const INNER = [0x1c1630, 0x2e2648, 0x463a68, 0x62548a];
export const VIOLET = [0x180930, 0x2a1054, 0x431e7a, 0x6034a2, 0x8054c2];
export const SILVER = [0x3a3d50, 0x5c6078, 0x868aa2, 0xb0b4c8, 0xdadeec];
const SKIN = [0x564a62, 0x7c6e88, 0xa496ac, 0xc6b8ca, 0xe0d6e2];
const CHITIN = [0x0a0710, 0x171122, 0x282038, 0x403252, 0x5c4c78];
const WOOD = [0x140c1a, 0x261a30, 0x3c2a48, 0x563e64];
/** What is lit in her, and in what she spins. */
export const LIGHT = [0xffffff, 0xe0ccff, 0xaa66ff, 0x7434cc].map((c) => c | GLOW);
const DEW = 0xeaf6ff | GLOW;

const H = { hard: true };
const K = 1.75;
const FINE = 2.3;
export const wave = (v, n = 1) => abs(((((v * n) % 1) + 1) % 1) - 0.5) * 2;
export const silkC = (q, more = 0) => toneAt(SILK, lit(q, more, { base: 0.56, top: 0.2, front: 0.06, fold: 0.26, mottle: 0.05, size: 4 }));
const violetC = (q, more = 0) => cloth(VIOLET, q, more, { base: 0.52, top: 0.24, front: 0.08, fold: 0.3 });
export const silverC = (q, more = 0) => metal(SILVER, q, more);
const chitinC = (q, more = 0) => toneAt(CHITIN, lit(q, more, { base: 0.42, top: 0.36, front: 0.08, fold: 0.4, mottle: 0.1, size: 1.4 }));
/** Silk wound round and round, one way and then the other: how far it is to the edge of the winding on top, and which that is. */
function windings(x, y, z, wide = 2.9) {
  const a = atan2(x, z) / (2 * PI);
  const one = y / wide + a;
  const two = y / (wide * 1.5) - a * 2 + 0.3;
  const over = vnoise(x * 0.5, y * 0.4, z * 0.5, 1201) > 0.5;
  const v = over ? two : one;
  return { e: 1 - wave(v + 0.5), id: vnoise(floor(v) * 3.7, over ? 5 : 1, 0.5, 1203) };
}
const woundC = (q, more = 0, wide = 2.9) => { const w = windings(q.x, q.y, q.z, wide); return w.e < 0.2 ? SILK[1] : silkC(q, more + (w.id - 0.5) * 0.24); };
/** An orb web about (0, 0): how far (u, v) is from the nearest thread of it. */
export function orb(u, v, spokes, step, r0 = 0) {
  const r = hypot(u, v);
  const a = atan2(v, u);
  const w = abs((((a / (2 * PI)) * spokes + spokes + 0.5) % 1) - 0.5);
  // The threads that go round sag in, from one spoke to the next.
  const R = r + (0.25 - w * w) * step * 1.5;
  return { spoke: (w * 2 * PI * r) / spokes, ring: R < r0 ? 9 : abs((((R - r0) / step + 0.5) % 1) - 0.5) * step, r };
}

/* ------------------------------------------------------------ her body ------------------------------------------------------------ */

const TRUNK = loft('silk', 'y', [[-2.6, 0, 0, 4, 3.1, 3], [0.6, 0, 0.1, 3.6, 2.9, 2.6], [4, 0, 0.1, 4.2, 3.5, 2.9], [7.4, 0, 0.2, 5.1, 4.3, 3.2], [10, 0, -0.1, 5.5, 3.6, 3.4], [11.9, 0, -0.4, 5, 2.8, 3.2], [13.3, 0, -0.3, 2.9, 2.2, 2.5], [14.6, 0, 0.1, 2, 2, 2]]);
const chest = () => ({
  K, box: [-7.4, 7.4, -3, 18.4, -5.4, 6.8], blend: 0.6, shell: 0.2, core: SILK[0],
  shapes: [
    TRUNK, path('skin', [[0, 13, -0.2], [0, 17.4, 0.5]], 1.7, 1.5), hoop('collar', [0, 13.4, 0], 2.8, 0.9, 'y', { h: 1.3, hard: true }),
    // Her stole, over her shoulders and down to a point before her, and what they all wore, to hold it.
    pair(path('stole', [[3.6, 6, -3.2], [4.1, 12.3, -1.6], [3.5, 11.9, 1.9], [2, 8, 4.5], [0.7, 4, 3.9]], 1.7, 1.5, { hard: true, flat: 1 })),
    ell('brooch', [0, 4.6, 4.6], [1.9, 2.3, 1.3], H), ell('stone', [0, 4.6, 5.5], [1.1, 1.5, 0.9], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'stone') return hypot(x, y - 4.9) < 0.6 ? LIGHT[1] : LIGHT[2];
    if (tag === 'brooch') return silverC(q, 0.16);
    if (tag === 'skin') return skinOf(SKIN, q, 0.04);
    if (tag === 'collar') return violetC(q, 0.1);
    if (tag === 'stole') return q.shape.d(abs(x), y, z) > -0.3 && q.nz < 0.45 && q.ny < 0.6 ? SILVER[3] : violetC(q, 0.04);
    return y < 3.4 ? woundC(q, 0, 2.9) : silkC(q);
  },
});

const hips = () => ({
  K, box: [-8.6, 7.4, -15, 2.6, -5.4, 8.2], blend: 0.7, core: SILK[0],
  shapes: [
    loft('silk', 'y', [[-5.4, 0, 0, 4.7, 3.9, 4], [-1, 0, 0, 4.6, 3.6, 3.7], [2.2, 0, 0, 3.9, 3, 2.9]]),
    hoop('cord', [0, 0.9, 0], 4.3, 0.55, 'y', { sq: 0.8, hard: true }), hoop('cord', [0, -0.5, 0], 4.6, 0.55, 'y', { sq: 0.8, hard: true }), ell('knot', [3.6, 0.2, 2.9], [1.1, 1.1, 0.9], H), path('cord', [[3.6, -0.4, 3.4], [4, -5, 4.6], [3.9, -9.6, 5]], 0.5, 0.5, H), path('tassel', [[3.9, -9.8, 5], [4, -13.4, 5.1]], 0.6, 1.1, H),
    // The keys, for there is a door. She has three, and does not know which.
    hoop('ring', [-4.8, -1.6, 4.6], 1.8, 0.45, 'z', H),
    ...[[-6.2, -0.2], [-4.8, 0], [-3.5, 0.14]].flatMap(([x, l], i) => [path('key', [[x, -3, 5.1 + i * 0.4], [x + l * 5, -8.8 + i, 6.2 + i * 0.4]], 0.5, 0.5, H), slab('key', [x + l * 5 - 0.9, -8.2 + i, 6.2 + i * 0.4], [0.9, 0.7, 0.4], 0.1), hoop('key', [x, -3.2, 5.1 + i * 0.4], 0.9, 0.42, 'z', H)]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cord' || q.tag === 'knot') return wave(q.x * 0.5 + q.y * 0.5 + q.z * 0.5) < 0.34 ? VIOLET[1] : violetC(q, 0.24);
    if (q.tag === 'tassel') return q.y > -10.6 ? SILVER[4] : wave(atan2(q.x - 4, q.z - 5) * 1.4) < 0.4 ? VIOLET[1] : violetC(q, 0.2);
    if (q.tag === 'ring' || q.tag === 'key') return silverC(q, q.tag === 'key' ? 0.16 : -0.06);
    return woundC(q);
  },
});

/** From her hips down: wound, tighter and tighter, and the ends of it left loose. */
const BOUND = loft('silk', 'y', [[-25, 0, 0.5, 1.9, 2, 1.7], [-20.6, 0, 0.1, 2.6, 2.4, 2.3], [-13, 0, 0, 3.9, 3.4, 3.4], [-6, 0, 0, 4.9, 4.1, 4.2], [0, 0, 0, 4.6, 3.7, 3.8]]);
const bound = () => ({
  K, box: [-7.4, 7.4, -31, 1.2, -5.4, 7], blend: 0.4, shell: 0.3, core: SILK[0],
  shapes: [
    worked(BOUND, (x, y, z) => 0.42 * clamp01((windings(x, y, z).e - 0.1) * 2.4) - 0.2),
    // Her feet, one over the other, and pointed: there is nothing for them to stand on.
    path('silk', [[0.6, -24, 0.4], [0.7, -27.4, 1.7], [0.3, -29.8, 3.1]], 1.45, 0.6), path('silk', [[-0.7, -24, 0.2], [-0.8, -26.6, 0.9], [-0.5, -28.6, 2.4]], 1.4, 0.6),
    hoop('cord', [0, -20.4, 0.1], 2.6, 0.5, 'y', H), hoop('cord', [0, -21.6, 0.2], 2.45, 0.5, 'y', H), hoop('cord', [0, -12, 0], 4, 0.45, 'y', { sq: 0.9, hard: true }), hoop('cord', [0, -13.2, 0], 3.85, 0.45, 'y', { sq: 0.9, hard: true }),
    path('end', [[2.4, -21, 1.4], [3.8, -23.6, 2.4], [3.4, -27, 2]], 0.6, 0.28, H), path('end', [[-3.6, -13.4, 1.8], [-5.2, -17, 3], [-4.8, -21.6, 2.6]], 0.6, 0.28, H), path('end', [[1, -21.4, -2], [1.6, -25, -3.6], [0.8, -28.4, -3.2]], 0.6, 0.28, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'cord') return wave(q.x * 0.5 + q.z * 0.5 + q.y * 0.4) < 0.34 ? VIOLET[1] : violetC(q, 0.24);
    if (q.tag === 'end') return SILK[4];
    return woundC(q, -0.12 * clamp01((-q.y - 14) / 12));
  },
});

/** Her habit: it hangs in folds to where the floor would be if she stood on it, open low down before, and is edged with violet and with silver. */
const HEM = -25.4;
const BELL = loft('silk', 'y', [[HEM - 4, 0, -1.4, 10.6, 6.4, 9.6], [-16, 0, -0.7, 8, 5.6, 7.2], [-8, 0, -0.2, 6.5, 5, 5.7], [-2, 0, 0, 5.3, 4.3, 4.5], [1, 0, 0, 4.7, 3.9, 3.9]]);
const FOLDS = 8;
const HUNG = worked(BELL, (x, y, z) => 0.95 * sin(atan2(x, z) * FOLDS + 0.6) * clamp01((-y - 1) / 12));
const points = (a) => HEM - 2.6 * (1 - wave(a, FOLDS / PI));
const parts = (y) => (-y - 13) * 0.42;
const habit = () => ({
  K: 1.65, box: [-12.6, 12.6, -29, 1.4, -12.4, 8.4], blend: 0.2, core: INNER[1],
  shapes: [{ tag: 'silk', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z)) - 0.66, y - 0.9, points(atan2(x, z)) - y, z > 0 ? parts(y) - abs(x) : -9) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = atan2(x, z);
    if (HUNG.d(x, y, z) < -0.3 && q.nx * x + q.nz * (z + 0.6) < -0.3 * hypot(x, z)) return toneAt(INNER, lit(q, -0.04));
    const v = y - points(a);
    if (v < 1.1 || (z > 0 && abs(x) - parts(y) < 1 && y < -12.6)) return SILVER[4];
    if (v < 4.6) return violetC(q, 0.12);
    return v < 5.6 ? SILVER[3] : silkC(q, 0.12 * sin(a * FOLDS + 0.6) * clamp01(-y / 10) - 0.12 * clamp01((-y - 12) / 14));
  },
});
/** The end of the stole, down before her, with a web on it, and another. */
const stole = () => ({
  K, box: [-4.6, 4.6, -20.4, 1, 3, 7.4], blend: 0.1, core: VIOLET[0],
  shapes: [
    { tag: 'stole', hard: true, d: (x, y, z) => max(abs(x) - 3.4 + 0.03 * y, abs(z - 5.2 + 0.02 * y - 0.05 * x * x * -1) - 0.5, y - 0.4, -16.4 - y - abs(x) * 0.7) },
    { tag: 'fringe', hard: true, d: (x, y, z) => max(abs(x) - 3.7, abs(z - 5.5) - 0.4, y + 16.6 - abs(x) * 0.7, -19.8 - y + abs(x) * 0.3, 0.26 - abs((((x * 0.55) % 1) + 1) % 1 - 0.5)) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'fringe') return SILVER[4];
    if (abs(q.x) > 2.5 - 0.03 * q.y || q.y < -15.2 + abs(q.x) * 0.7) return SILVER[4];
    const o = orb(q.x, (((q.y + 40.2) % 6.4) + 0) - 3.2, 6, 1.6);
    return o.r < 2.5 && (o.spoke < 0.3 || o.ring < 0.3) ? LIGHT[1] : violetC(q, 0.04);
  },
});

/** Her veil, in two, one down each side of what she has on her back; and it ends in web. */
const VEIL = -31;
const FALL = loft('silk', 'y', [[VEIL - 1, 0, -3, 12.4, 3, 9], [-18, 0, -2.6, 10.4, 3, 7.4], [-6, 0, -2, 8.4, 3, 6], [5, 0, -1.6, 7.4, 2, 5], [11, 0, -1.2, 6.6, 2, 4.6], [14, 0, -0.8, 4.6, 2, 4]]);
const slit = (y) => 2.6 + 0.13 * max(0, 8 - y);
const LACE = -15;
const scallop = (x) => 3 * wave(x, 0.2);
const veil = () => ({
  K: 1.6, box: [-13.4, 13.4, VEIL - 0.4, 13.6, -12.6, 0.6], blend: 0.1, core: GAUZE[1],
  shapes: [pair({ tag: 'silk', hard: true, d(x, y, z) {
    const v = y - VEIL - scallop(x);
    const o = orb(x - 7.6, y - LACE + 1, 14, 4.2);
    const open = y < LACE ? min(o.spoke, o.ring) - 0.62 : -9;
    return max(abs(FALL.d(x, y, z) - 0.4 * sin(x * 1.1)) - 0.5, z + 0.2, slit(y) - x, -v, y - 13.2, min(open, x - slit(y) - 1.1, v - 1.2));
  } })],
  paint(q) {
    if (q.d > 0) return 0;
    const [x, y] = [abs(q.x), q.y];
    if (x - slit(y) < 1.1 || y - VEIL - scallop(x) < 1.2 || abs(y - LACE) < 0.7) return SILVER[4];
    return toneAt(GAUZE, lit(q, y < LACE ? 0.2 : 0.1 * sin(x * 1.1), { base: 0.56, top: 0.2, front: 0.04, fold: 0.2, mottle: 0.05, size: 4 }));
  },
});
const lerpTo = (a, b, k) => a + (b - a) * k;

/* ------------------------------------------------------------ her head ------------------------------------------------------------ */

/** The six of them, along the cloth: [across, up, how big]. */
const EYES = [[0.8, 5.35, 0.8], [2.2, 5.25, 0.7], [3.2, 5.1, 0.56]];
const head = () => ({
  K: 2.4, box: [-5.4, 5.4, -4.4, 11.6, -6.6, 6], blend: 0.6, core: SKIN[0],
  shapes: [
    ell('skin', [0, 5.4, -0.3], [3, 3.8, 3.6]), ell('skin', [0, 3.2, 1.1], [2.4, 1.8, 2.5]), pair(ell('skin', [1.5, 3.1, 2.2], [0.9, 0.75, 1])), path('skin', [[0, -2.8, -0.5], [0, 1.8, -0.3]], 1.5, 1.7),
    path('nose', [[0, 4.4, 3.4], [0, 3.4, 3.9], [0, 2.8, 4.3]], 0.4, 0.66), ell('lip', [0, 1.75, 3.2], [1.15, 0.42, 0.7], H), ell('mouth', [0, 1.3, 1.7], [1.5, 0.9, 1.6], H),
    less(ell('wimple', [0, 5.2, -0.9], [4.2, 5.6, 4.6], H), { d: (x, y, z) => max(-z + 0.4, hypot(x / 2.8, (y - 4.1) / 4.6) * 2.8 - 2.8) }), less(loft('wimple', 'y', [[-4, 0, 0, 3.4, 3, 3], [-1, 0, 0, 3.2, 2.9, 3], [2, 0, -0.6, 3.6, 2.6, 3.6]], H), { d: (x, y, z) => max(-z + 0.8, 1.2 - y) }),
    path('bind', [[-3.4, 5, -0.6], [-3, 5.1, 1.2], [-1.9, 5.2, 2.9], [0, 5.3, 3.5], [1.9, 5.2, 2.9], [3, 5.1, 1.2], [3.4, 5, -0.6]], 1.15, 1.15, H), ...both((s) => EYES.map(([x, y, r], i) => ell('eye', [s * x, y, [4.5, 3.7, 2.4][i]], [r, r, r], H))).flat(),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const ax = abs(x);
    if (tag === 'eye') { const [ex, ey, r] = EYES.reduce((a, b) => (hypot(ax - b[0], y - b[1]) < hypot(ax - a[0], y - a[1]) ? b : a)); return hypot(ax - ex, y - ey) < r * 0.6 ? LIGHT[0] : LIGHT[1]; }
    if (tag === 'bind') return violetC(q, abs(y - 5 + ax * 0.06) > 0.9 ? -0.24 : 0);
    if (tag === 'lip') return 0x3a1448;
    if (tag === 'mouth') return LIGHT[3];
    if (tag === 'wimple') return silkC(q, 0.06);
    // It has got into her: thin dark veins, up from the throat.
    const v = vnoise(x * 0.9, y * 0.7, z * 0.9, 1213);
    if (abs(v - 0.5) < 0.03 && y < 4.4) return SKIN[1];
    return skinOf(SKIN, q, tag === 'nose' ? 0.24 : 0.16);
  },
});
/** Her chin, by where it is jointed. */
export const JAW = [0, 2, 0.6];
const jaw = () => ({
  K: 2.4, box: [-2.8, 2.8, -3.4, 1, -1.6, 4], blend: 0.5, core: SKIN[0],
  shapes: [ell('skin', [0, -1.1, 0.8], [2.1, 1.4, 2.2]), ell('skin', [0, -1.9, 2], [1, 0.8, 0.9]), ell('lip', [0, -0.5, 2.7], [1, 0.42, 0.6], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lip' ? 0x3a1448 : skinOf(SKIN, q, 0.14)),
});
/** Antlers, wound of silver thread, by the middle of her brow; and somebody has hung a web between them. */
export const CROWN_AT = [0, 8.4, -0.4];
const BEAM = [[1.4, -0.4, 0.8], [4.6, 3.4, 0], [7.4, 8.4, -0.6], [7.2, 14, 0], [5.2, 18.4, 1.2]];
const beamAt = (y) => { for (let i = 1; i < BEAM.length; i++) if (y <= BEAM[i][1]) { const [a, b] = [BEAM[i - 1], BEAM[i]]; return lerpTo(a[0], b[0], (y - a[1]) / (b[1] - a[1])); } return 5; };
const CENTRE = 8.6;
const crown = () => ({
  K: 2.1, box: [-12.6, 12.6, -2, 20.6, -3.4, 5.4], blend: 0.2, core: SILVER[0],
  shapes: [
    pair(path('silver', BEAM, 1.05, 0.45, H)), pair(path('silver', [[4.6, 3.4, 0], [8.4, 5, 0.8], [10.4, 8, 1.2]], 0.7, 0.3, H)), pair(path('silver', [[7.5, 9.8, -0.5], [10.4, 11.6, 0], [11.6, 15, 0.4]], 0.66, 0.3, H)), pair(path('silver', [[2.6, 1.2, 0.6], [3, 3.6, 3], [2.2, 5.8, 3.8]], 0.55, 0.3, H)), pair(path('silver', [[7, 14.4, 0.1], [9, 16.8, 0.8], [9, 19.4, 1.2]], 0.5, 0.26, H)),
    hoop('band', [0, -0.7, -0.4], 3.7, 0.62, 'y', { h: 1.2, sq: 1.02, hard: true }), ell('stone', [0, 0, 3.4], [0.85, 1.1, 0.7], H),
    { tag: 'web', hard: true, d(x, y, z) { const o = orb(x, y - CENTRE, 10, 3.1, 1.6); return max(abs(z + 0.1) - 0.32, min(o.spoke, o.ring) - 0.25, abs(x) - beamAt(y), 1.4 - y, y - 18 + 0.05 * x * x); } },
    ...[[0, 8.6, 0.8], [2.7, 11.4, 0.5], [-3.4, 9.6, 0.55], [-1.6, 13.8, 0.5], [3.6, 6.6, 0.5], [-2, 5.4, 0.55], [0.7, 16, 0.5], [5.2, 10.4, 0.45], [-5, 12.4, 0.45]].map(([x, y, r]) => ell('dew', [x, y, 0.1], [r, r, r], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'dew') return DEW;
    if (q.tag === 'web') return LIGHT[1];
    if (q.tag === 'stone') return q.nz > 0.7 ? LIGHT[1] : LIGHT[2];
    if (q.tag === 'band') return wave(atan2(q.x, q.z) * 4) < 0.2 ? VIOLET[3] : silverC(q, 0.1);
    return silverC(q, 0.1);
  },
});

/* ------------------------------------------------------------ her arms ------------------------------------------------------------ */

const arm = (s) => () => ({
  K, box: [-4, 4, -10.8, 3.2, -4, 4], blend: 0.8, shell: 0.2, core: SILK[0],
  shapes: [worked(loft('silk', 'y', [[-10, 0, 0, 1.5, 1.6, 1.6], [-7, 0, 0, 1.6, 1.7, 1.7], [-5, 0, 0, 1.9, 1.9, 1.9], [-2, s * 0.3, 0, 2.7, 2.7, 2.7], [0.6, s * 0.2, 0, 2.5, 2.6, 2.6], [2.3, 0, 0, 1.4, 1.6, 1.6]]), (x, y, z) => 0.2 * sin(atan2(x, z) * 4) * clamp01((y + 5) / 3)), hoop('band', [0, -5.2, 0], 1.95, 0.5, 'y', { h: 1.3, hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'band' ? violetC(q, 0.16) : q.y < -5 ? woundC(q, -0.02, 2.4) : silkC(q, 0.02)),
});
const fore = () => () => ({
  K, box: [-3.4, 3.4, -10, 2.6, -3.4, 3.4], blend: 0.5, shell: 0.2, core: VIOLET[0],
  shapes: [...foreArm('sleeve', 0.82), hoop('band', [0, -8.2, 0], 1.3, 0.45, 'y', { h: 1.4, hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'band' ? silverC(q, 0.2) : wave(q.y, 0.42) < 0.24 ? SILVER[2] : violetC(q)),
});
/** The great sleeve that hangs from her forearm, by the elbow: along it, and down toward -z. */
const CUFF = loft('silk', 'y', [[-9.4, 0, -2, 3.2, 4.4, 6.4], [-6.4, 0, -1.2, 2.9, 3.7, 4.8], [-3, 0, -0.4, 2.6, 2.8, 3.2], [0.6, 0, 0, 2, 2, 2.2]]);
const lip = (y, z) => y + 9.4 + 0.24 * z;
const sleeve = () => ({
  K, box: [-4.4, 4.4, -12, 1, -9.6, 3.6], blend: 0.1, core: INNER[1],
  shapes: [less(sheet(CUFF, 0.55), { d: (x, y, z) => lip(y, z) })],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (CUFF.d(x, y, z) < 0 && q.nx * x + q.nz * (z + 2) < 0) return violetC(q, -0.06);
    const e = lip(y, z);
    return e < 0.9 ? SILVER[4] : e < 2.6 ? violetC(q, 0.1) : silkC(q);
  },
});
const hand = (s) => () => ({
  K: FINE, box: [-2.8, 2.8, -5.4, 2.6, -2.9, 2.9], blend: 0.5, core: SKIN[0], shapes: s > 0 ? fist(s, 0.84) : palm(s, 0.86),
  paint: (q) => (q.d > 0 ? 0 : s < 0 && q.tag === 'finger' && q.y < -3 ? SILVER[4] : skinOf(SKIN, q, q.tag === 'finger' ? 0.16 : 0.06)),
});

/* ------------------------------------------------------------ what she carries ------------------------------------------------------------ */

/** The distaff, from her fist: its foot; the silk on it; and the point. */
export const DISTAFF = { foot: -24, low: 15, wool: 23, high: 32, top: 47 };
const WOOL = lathe('wool', [0, DISTAFF.high, 0], [[0, 1], [2, 2.6], [6, 4.2], [10, 4.6], [13, 3.8], [15.6, 2.2], [17, 1.2]], 'y', H);
const distaff = () => ({
  K: 1.85, box: [-6.4, 6.4, DISTAFF.foot - 0.8, DISTAFF.top + 0.6, -6.4, 6.4], blend: 0.2, core: WOOD[0],
  shapes: [
    path('wood', [[0, DISTAFF.foot + 2, 0], [0, 15, 0]], 0.85, 0.95, H), worked(WOOL, (x, y, z) => 0.34 * sin(atan2(x, z) * 9 + y * 0.8)),
    path('point', [[0, 31, 0], [0, 37, 0], [0, DISTAFF.top, 0]], 1.05, 0.12, H), hoop('eye', [0, 36.4, 0], 1.5, 0.45, 'x', { h: 0.9, hard: true }), path('foot', [[0, -20, 0], [0, DISTAFF.foot, 0]], 1.2, 0.3, H),
    ...[13.6, -5.6, 5.6, -19.6].map((y) => hoop('ring', [0, y, 0], 1.05, 0.5, 'y', { h: 1.6, hard: true })), { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.3 - 0.1 * sin(y * 5), abs(y) - 5) },
    // Tied on with violet, crosswise.
    { tag: 'ribbon', hard: true, d(x, y, z) { const a = atan2(x, z); const w = min(abs(hypot(x, z)), 9); const u = min(wave(a / (2 * PI) * 2 + y * 0.09), wave(a / (2 * PI) * 2 - y * 0.09)); return max(WOOL.d(x, y, z) - 0.55, (u - 0.16) * w, y - 31, 16 - y); } },
    path('ribbon', [[1.6, 16, 1.2], [3.4, 12.4, 2.6], [2.8, 8.6, 2.2]], 0.7, 0.4, H), path('ribbon', [[-1.4, 16, -1.2], [-3, 13, -2], [-3.4, 9.6, -1.4]], 0.7, 0.4, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ribbon') return violetC(q, 0.24);
    if (tag === 'wool') return wave(atan2(x, z) * 1.5 + y * 0.13) < 0.16 ? LIGHT[1] : cloth(SILK, q, 0.24);
    if (tag === 'point') return y > DISTAFF.top - 3.4 ? LIGHT[0] : silverC(q, 0.16);
    if (tag === 'grip') return wave(y * 0.7 + atan2(x, z) / 6.28) < 0.3 ? VIOLET[1] : violetC(q, 0.14);
    if (tag === 'wood') return toneAt(WOOD, lit(q, wave(atan2(x, z) * 0.6 + y * 0.06) < 0.2 ? -0.2 : 0.06));
    return silverC(q, 0.12);
  },
});
/** Her spindle, by the top of it: it hangs from the thread, and turns. */
export const SPINDLE = { low: -10.6 };
const spindle = () => ({
  K: 2.1, box: [-3.4, 3.4, SPINDLE.low - 0.4, 0.8, -3.4, 3.4], blend: 0.1, core: WOOD[0],
  shapes: [path('wood', [[0, 0.2, 0], [0, -9.4, 0]], 0.42, 0.42, H), path('point', [[0, -9, 0], [0, SPINDLE.low, 0]], 0.5, 0.2, H), lathe('whorl', [0, -1.2, 0], [[0, 2], [0.4, 3], [1, 3], [1.4, 2]], 'y', H), lathe('cop', [0, -2.8, 0], [[0, 0.7], [1.2, 1.8], [2.8, 2.1], [4.6, 1.3], [5.8, 0.5]], 'y', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cop' ? (wave(q.y, 0.9) < 0.3 ? SILK[2] : SILK[5]) : q.tag === 'whorl' ? (wave(atan2(q.x, q.z) * 1.2) < 0.3 ? VIOLET[3] : silverC(q, 0.16)) : q.tag === 'point' ? silverC(q, 0.1) : toneAt(WOOD, lit(q, 0.2))),
});

/* ------------------------------------------------------------ what is on her back ------------------------------------------------------------ */

/** Its middle, where its legs come out; and its eyes, before that. */
export const RIDER = { hip: [2.3, 0.2, 0], femur: 21, tibia: 32, claw: 36, eyes: [0, 2.6, 4.4] };
const rider = () => ({
  K: 1.9, box: [-5.4, 5.4, -15.6, 6, -8.6, 5.6], blend: 0.5, core: CHITIN[0],
  shapes: [
    ell('shell', [0, 0, 0], [3, 3.4, 2.7]), ell('shell', [0, 2.6, 1.9], [2.2, 2, 2.4]), path('shell', [[0, -2, -0.6], [0, -4.4, -1.4]], 1, 1.1), ell('egg', [0, -9, -3], [4.4, 5.8, 4.6]),
    pair(ell('hip', [2.4, 1.8, 0.4], [1.2, 1.2, 1.2], H)), pair(ell('hip', [2.6, 0, 0], [1.2, 1.2, 1.2], H)), pair(ell('hip', [2.4, -1.8, -0.2], [1.2, 1.2, 1.2], H)),
    pair(path('fang', [[0.9, 1.6, 3.8], [1.1, 0.2, 4.9], [0.6, -1, 4.8]], 0.7, 0.26, H)), pair(path('palp', [[1.7, 1.9, 3.2], [2.8, 1.4, 5], [2.4, -0.4, 5.2]], 0.5, 0.42, H)), path('point', [[0, -13.6, -3.6], [0, -15.2, -3.4]], 0.9, 0.4, H),
    ...both((s) => [[0.7, 3.6, 0.52], [1.6, 3.5, 0.4], [0.6, 2.5, 0.36], [1.5, 2.5, 0.32]].map(([x, y, r]) => ell('eye', [s * x, y, 4.2 - x * 0.35], [r, r, r * 0.8], H))).flat(),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'eye') return LIGHT[0];
    if (tag === 'point') return SILK[5];
    if (tag === 'fang') return y < -0.2 ? LIGHT[2] : chitinC(q, 0.2);
    if (tag === 'egg') {
      // A web in silver all over it, and down its back a mark like a loom's shuttle, that is lit.
      const v = y + 9;
      if (z < -3 && abs(x) < 0.9 * (1 - abs(v) / 3.6) + 0.1) return LIGHT[2];
      if (z < -3 && abs(x) < 1.7 * (1 - abs(v) / 4.4)) return SILVER[4];
      const o = orb(x, v, 12, 2.2);
      return o.r > 2 && (o.spoke < 0.3 || o.ring < 0.32) ? SILVER[2] : chitinC(q);
    }
    if (tag === 'hip') return q.nx * x > 1.4 ? SILVER[3] : chitinC(q, 0.1);
    return abs(x) < 0.5 && z < 0 ? SILVER[3] : vnoise(x * 2, y * 2, z * 2, 1217) > 0.72 ? CHITIN[4] : chitinC(q, 0.06);
  },
});
/** One of its legs, from where it is jointed, out along +x with its back up: to the knee, from there down, and the last of it, that is silver and ends in nothing. */
const bone = (len, r0, r1, more) => ({ K: 1.9, box: [-2.6, len + 2, -2.8, 2.8, -2.6, 2.6], blend: 0.3, core: CHITIN[0], shapes: [loft('shell', 'y', [[0, 0, 0, 1, 1, 1], [1, 0, 0, 1, 1, 1]]), ...more], paint: legC(len), r0, r1 });
const legC = (len) => (q) => {
  if (q.d > 0) return 0;
  const { x, tag } = q;
  if (tag === 'light') return LIGHT[2];
  if (tag === 'ring') return silverC(q, 0.16);
  if (tag === 'hair') return SILVER[2];
  return wave(x / len, 3.5) < 0.16 ? SILVER[2] : chitinC(q, 0.04);
};
const limb = (len, r0, r1, hairs, lift = 0) => () => {
  const f = bone(len, r0, r1, []);
  f.shapes = [
    path('shell', [[0, 0, 0], [len * 0.35, lift, 0], [len, 0, 0]], r0, r1, H), ell('ring', [0, 0, 0], [r0 + 0.35, r0 + 0.35, r0 + 0.35], H), hoop('light', [1.5, 0, 0], r0 + 0.1, 0.36, 'x', H),
    ...Array.from({ length: hairs }, (_, i) => horn('hair', [len * (0.3 + (0.6 * i) / hairs), r1 * 0.8, (i % 2 ? 1 : -1) * 0.5], [0.7, 1, (i % 2 ? 1 : -1) * 0.5], 1.7, 0.34)),
  ];
  return f;
};
const claw = () => ({
  K: 1.9, box: [-1.8, RIDER.claw - 0.1, -1.9, 1.9, -1.9, 1.9], blend: 0.1, core: SILVER[0],
  shapes: [path('shell', [[0, 0, 0], [RIDER.claw * 0.4, 0.5, 0], [RIDER.claw - 0.6, 0, 0]], 1.05, 0.14, H), ell('ring', [0, 0, 0], [1.4, 1.4, 1.4], H), hoop('light', [1.4, 0, 0], 1, 0.34, 'x', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'light' ? LIGHT[2] : q.x > RIDER.claw * 0.42 ? silverC(q, 0.2) : q.tag === 'ring' ? silverC(q, 0.1) : q.x > RIDER.claw * 0.36 ? SILVER[4] : chitinC(q, 0.04)),
});

/* ------------------------------------------------------------ what she makes ------------------------------------------------------------ */

/** One of the Webs that fall, flat, by the middle of it: WEB units across from there. */
export const WEB = 28;
const fallen = () => ({
  K: 0.85, box: [-WEB - 1, WEB + 1, -1, 3.6, -WEB - 1, WEB + 1], blend: 0.1, core: SILK[2],
  shapes: [
    { tag: 'web', hard: true, d(x, y, z) { const o = orb(x, z, 12, 4.4); const R = WEB * (0.9 + 0.1 * Math.cos(atan2(z, x) * 12)); return max(abs(y - 0.5 - 0.002 * o.r * o.r) - 0.62, min(o.spoke - 0.75, o.ring - 0.6, abs(o.r - R + 1) - 1), o.r - R); } },
    ell('dew', [0, 0.8, 0], [2.6, 1.4, 2.6], H), ...Array.from({ length: 18 }, (_, i) => { const [a, r] = [i * 2.39996, 5 + 21 * Math.sqrt((i + 0.5) / 18)]; return ell('dew', [sin(a) * r, 1.4, Math.cos(a) * r], [1.15, 1, 1.15], H); }),
  ],
  paint: (q) => { if (q.d > 0) return 0; if (q.tag === 'dew') return DEW; const o = orb(q.x, q.z, 12, 4.4); return o.r > WEB * 0.86 ? LIGHT[1] : o.spoke < 1.1 ? SILK[5] : LIGHT[1]; },
});
/** A twelfth of the Binding Ring, about its middle: from RING[0] to RING[1] units out, along +z. */
export const RING = [40, 115];
const [IN, OUT] = RING;
const bond = () => {
  const half = PI / 12;
  const far = OUT * sin(half) + 1;
  return {
    K: 0.55, box: [-far, far, -1, 5, IN * 0.94, OUT + 1], blend: 0.1, core: SILK[2],
    shapes: [
      { tag: 'web', hard: true, d(x, y, z) {
        const [r, a] = [hypot(x, z), atan2(x, z)];
        const u = a / half;
        const sag = r + 3.6 * (1 - u * u);
        const round = abs((((sag - IN) / 12.6 + 0.5) % 1) - 0.5) * 12.6;
        const spoke = min(abs(a), half - abs(a)) * r;
        return max(abs(y - 0.8) - 1, min(round - 1, spoke - 0.9), r - OUT, IN - r, abs(a) * r - half * r - 0.4);
      } },
      // Barbs, that have you.
      ...Array.from({ length: 9 }, (_, i) => { const [a, r] = [(((i * 0.618) % 1) * 2 - 1) * half * 0.86, IN + 6 + (i / 9) * (OUT - IN - 10)]; return horn('barb', [sin(a) * r, 0.6, Math.cos(a) * r], [sin(i * 2.3) * 0.4, 1, Math.cos(i * 2.3) * 0.4], 4, 0.95); }),
    ],
    paint: (q) => { if (q.d > 0) return 0; if (q.tag === 'barb') return q.y > 2.6 ? LIGHT[0] : SILVER[4]; const r = hypot(q.x, q.z); return r < IN + 3 || r > OUT - 3 ? LIGHT[2] : vnoise(q.x, 0, q.z, 1223) > 0.62 ? SILK[5] : LIGHT[1]; },
  };
};
/** One of the needles, by the middle of it, its point toward +z. */
export const NEEDLE = 13;
const needle = () => ({
  K: 1.7, box: [-2.2, 2.2, -2.8, 2.8, -NEEDLE - 4, NEEDLE + 0.6], blend: 0.1, core: SILVER[0],
  shapes: [path('silver', [[0, 0, -NEEDLE + 4], [0, 0, -2], [0, 0, NEEDLE]], 1.05, 0.12, H), hoop('silver', [0, 0, -NEEDLE + 2.4], 1.5, 0.55, 'x', H), path('thread', [[0, 0, -NEEDLE + 2.4], [0.8, 0.6, -NEEDLE], [-0.4, -0.5, -NEEDLE - 3.6]], 0.6, 0.4, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'thread' ? LIGHT[1] : q.z > NEEDLE - 5 ? LIGHT[0] : silverC(q, 0.2)),
});
/** Once round her, of what she will be wound in: ten units from the middle, and WIND high. */
export const WIND = 3.4;
const wind = () => ({
  K: 1.7, box: [-11.6, 11.6, -WIND / 2 - 0.4, WIND / 2 + 0.4, -11.6, 11.6], blend: 0.1, core: SILK[2],
  shapes: [{ tag: 'silk', hard: true, d(x, y, z) { const a = atan2(x, z); return max(abs(hypot(x, z) - 10 - 0.5 * clamp01(1 - abs(y - 0.5 * sin(a)) * 0.9)) - 0.75, abs(y - 0.26 * sin(a * 2)) - WIND / 2); } }],
  paint: (q) => (q.d > 0 ? 0 : wave(q.y / 1.7 + atan2(q.x, q.z) / (2 * PI)) < 0.24 ? SILK[2] : silkC(q, 0.12)),
});

/* ------------------------------------------------------------ all of her ------------------------------------------------------------ */

const ONCE = {
  chest, hips, bound, habit, stole, veil, head, jaw, crown, distaff, spindle, rider, femur: limb(RIDER.femur, 1.7, 1.35, 5, 1.2), tibia: limb(RIDER.tibia, 1.35, 1, 7), claw, web: fallen, bond, needle, wind,
};
const SIDES = { arm, fore, hand };
let form = null;
export function olethaForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  list.push(['sleeveR', () => carveForm(sleeve()), { twin: 'sleeveL' }]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  form = joinForms([], OLE_U, list);
  // She has no legs to be seen, only what they are wound in.
  for (const k of ['thigh', 'shin', 'foot']) for (const s of 'LR') form.geos[k + s] = { solid: null, glow: null };
  return form;
}
