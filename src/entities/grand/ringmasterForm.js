import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, less, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { around, boot, cut, fist, foreArm, lit, shin as shank, skinC, skull, thigh as haunch, trunk, upperArm, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BULB, CREAM, ENAMEL, GILT, IRON, NIGHT, PLUM, SCARLET, SILK, TAILCOAT, TEAK, bulb, bulbC, enamel, gilt, leather, lives, moonC, moonShape, silk, striped, wool } from './gildPaint.js';

/**
 * Mister Midnight, the Ringmaster, carved in pieces over the kit's man with longer legs than that, and most of the rest of him hat: a tall black one
 * with a dent in the side of it and a white moon in the band, and the moon is smiling, and so is the mask under the brim. A wine-red tailcoat with black
 * lapels, five rows of gold braid with a bulb to the end of each and a good many of the bulbs gone; epaulettes of cord with more of them for a fringe; and
 * tails to the knee, lined in stars. In his right hand a cane with the same moon on it; in his left a whip. Under the mask there is somebody
 * quite ordinary, who is tired. (How he goes about it: src/entities/grand/ringmaster.js.)
 *
 * With him is what he brings on: what falls out of the hat, the hoops, the tigers and the curtain.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const RING_U = 0.035;
const U = RING_U;
export const RING_BONES = { hip: 28, waist: 1.5, neck: [0, 14.8, 0.3], shoulder: [7, 12, -0.1], arm: 9.4, grip: 10, wrist: 10, leg: [2.7, 0, 0], thigh: 13.1, shin: 12.1, sole: 2.8 };
const H = { hard: true };
const SKIN = [0x36201a, 0x5c3c32, 0x845e4e, 0xa47e6a, 0xbc9a84, 0xd0b4a0];
const HAIR = [0x121014, 0x221e22, 0x383236, 0x524a4c, 0x706666, 0x908684];
const TIGER = [0x5a1c04, 0xa83408, 0xe86a14, 0xffa434, 0xffd070, 0xfff0c0];

/* ------------------------------ his coat ------------------------------ */

const TRUNK = trunk('vest', 0.98, 0.94)[0];
/** How far out the front of him is at (x, y), `off` proud of it. */
function front(x, y, off = 0) {
  let z = 9;
  for (let i = 0; i < 90 && TRUNK.d(x, y, z) > off; i++) z -= 0.1;
  return z;
}
/** The line the coat opens along, and how far across it from there. */
const opening = (y) => 1.5 + 0.17 * max(0, y - 3) + 1.5 * clamp01((3 - y) / 5);
const COAT = { tag: 'coat', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.72) - 0.42, -2.6 - y, y - 14.2, z > 0 ? opening(y) - abs(x) : -9) };
const lapel = (x, y) => abs(x) - opening(y) - (y > 10.6 ? 2.6 - (y - 10.6) * 0.9 : 0.7 + 0.24 * max(0, y - 2));
const LAPEL = { tag: 'lapel', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.3) - 0.36, opening(y) - 0.2 - abs(x), lapel(x, y), 2 - y, y - 13.4, -z) };
/** Five rows of it: where they are, how far out the ends of them go, and the bulb to each. */
export const BRAID = [11.1, 9.2, 7.3, 5.4, 3.5];
const ends = (i) => 6.15 - 0.2 * i;
const row = (y, i) => ({ tag: 'braid', hard: true, d: (x, v, z) => max(hypot(v - y - 0.05 * (abs(x) - 4), (TRUNK.d(x, v, z) - 1.35)) - 0.44, opening(y) + 0.5 - abs(x), abs(x) - ends(i), -z) });
const bulbs = BRAID.flatMap((y, i) => both((s) => { const x = s * ends(i); return bulb([x, y + 0.1, front(x, y, 1.6)], 0.78, lives(i * 2 + (s > 0 ? 1 : 0), 3)); }));
const chest = () => ({
  K: 2.3, box: [-9.6, 9.6, -3.4, 18, -6.4, 7.4], blend: 0.9, core: TAILCOAT[0],
  shapes: [
    ...trunk('vest', 0.98, 0.94), path('neck', [[0, 12.4, -0.3], [0, 16, 0.2]], 2.1, 1.9), COAT, LAPEL, ...both((s) => ell('coat', [s * 6.5, 12.2, -0.1], [2.6, 2.3, 2.9], H)), ...BRAID.map(row), ...bulbs,
    // His collar, his neckcloth, and a pin in it.
    { tag: 'collar', hard: true, d: (x, y, z) => max(abs(hypot(x * 0.96, z + 0.1) - 3.2 - 0.14 * (y - 14)) - 0.38, abs(y - 15.2) - 1.9 - 0.16 * abs(x), z > 1.2 ? z - 1.2 : -9) },
    hoop('linen', [0, 14.9, 0.2], 2.25, 0.5, 'y', { h: 2.4, hard: true }), ell('cravat', [0, 13.6, 2.9], [1.5, 1, 0.9], H), ...both((s) => slab('cravat', [s * 1.2, 11.9, 3.7], [1.2, 1.7, 0.45], 0.35, { rot: [-0.18, 0, s * 0.3] })), bulb([0, 13.6, 3.9], 0.42),
    // Four buttons down the waistcoat, and the chain of his watch across it.
    ...[8.4, 5.9, 3.4, 0.9].map((y) => ell('button', [0, y, front(0, y, 0.15)], [0.44, 0.44, 0.34], H)),
    path('chain', [-1, -0.5, 0, 0.5, 1].map((u) => [u * 2.3, 3.1 - 1.1 * (1 - u * u), front(u * 2.3, 2.6, 0.3)]), 0.3, 0.3, H),
    ...both((s) => slab('pocket', [s * 2, 3.2, front(s * 2, 3.2, 0.1)], [1.1, 0.26, 0.35], 0.2)), ...both((s) => ell('button', [s * 1.5, 0.3, -4.3], [0.62, 0.62, 0.5], H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'bulb' || tag === 'dead') return bulbC(q);
    if (tag === 'braid' || tag === 'button' || tag === 'chain') return gilt(q, tag === 'braid' ? 0.14 * sin((abs(x) - y) * 5) : 0.06);
    if (tag === 'lapel') return lapel(x, y) > -0.34 || opening(y) - abs(x) > -0.1 ? gilt(q, -0.1) : silk(q, 0.04);
    if (tag === 'collar') return y > 16.6 || z > 0.9 ? gilt(q, -0.06) : silk(q, 0.06);
    if (tag === 'linen') return enamel(q, -0.2);
    if (tag === 'neck') return skinC(SKIN, q);
    if (tag === 'cravat') return wool(PLUM, q, 0.1);
    if (tag === 'pocket') return wool(CREAM, q, 0.1);
    if (tag === 'coat') return abs(x) < 0.16 && z < 0 ? TAILCOAT[0] : z > 0 && abs(x) - opening(y) < 0.4 ? gilt(q, -0.1) : wool(TAILCOAT, q, vnoise(x * 0.8, y * 0.5, z * 0.8, 941) > 0.74 ? -0.1 : 0.03);
    return z > 1 ? (abs(abs(x) % 1.5 - 0.75) < 0.16 ? CREAM[2] : wool(CREAM, q, -0.1)) : wool(SILK, q, 0);
  },
});
/** An epaulette: cord, coiled, and a fringe of bulbs all round the outside of it. */
const pad = (s) => () => ({
  K: 2.4, box: [-5.2, 5.2, -3, 2.4, -4.6, 4.6], blend: 0.1, core: GILT[0],
  shapes: [
    ell('board', [s * 0.6, 0.5, 0], [3.7, 0.9, 3.3], H), ...[3.3, 2.1, 0.9].map((r, i) => hoop('cord', [s * 0.6, 0.75 + 0.3 * i, 0], r, 0.5, 'y', H)), slab('board', [s * -2.4, 0.8, 0], [1.8, 0.4, 1.4], 0.3),
    ...Array.from({ length: 9 }, (_, i) => { const a = (-1.22 + (i / 8) * 2.44); const [x, z] = [s * (0.6 + 3.9 * cos(a)), 3.7 * sin(a)]; return [path('cord', [[x, 0.3, z], [x + s * 0.15 * cos(a), -0.9, z * 1.03]], 0.3, 0.26, H), bulb([x + s * 0.2 * cos(a), -1.55, z * 1.05], 0.68, lives(i, s > 0 ? 1 : 4))]; }).flat(),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bulb' || q.tag === 'dead' ? bulbC(q) : q.tag === 'board' ? wool(TAILCOAT, q, -0.04) : gilt(q, 0.12 * sin(atan2(q.x, q.z) * 16))),
});
const hips = () => ({
  K: 2, box: [-7, 7, -6, 2.6, -5.4, 5.6], blend: 0.8, core: SILK[0],
  shapes: [
    loft('breeks', 'y', [[-5, 0, -0.1, 4.9, 3.3, 3.6], [-2, 0, 0, 5, 3.6, 3.9], [1, 0, 0, 4.7, 3.3, 3.3], [2.2, 0, 0, 4.6, 3.3, 3.2]]),
    // The points of his waistcoat, and a strap with a hook for the whip.
    ...both((s) => ({ tag: 'vest', hard: true, d: (x, y, z) => max(abs(hypot(x / 5, z / 3.6) - 1) * 3.8 - 0.5, -1.7 + 1.1 * abs(abs(x) - 2) - y, y - 2, 0.4 - z, -s * x - 0.05) })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'vest' ? (abs(-1.7 + 1.1 * abs(abs(q.x) - 2) - q.y) < 0.4 ? gilt(q) : wool(CREAM, q, -0.1)) : silk(q)),
});

/* ------------------------------ and the tails of it, lined in stars ------------------------------ */

const FALL = loft('tail', 'y', [[-19, 0, -0.6, 8.6, 6, 8.4], [-11, 0, -0.4, 7.3, 5.2, 6.6], [-4, 0, -0.1, 5.9, 4.3, 4.9], [0, 0, 0, 5.2, 3.9, 4.1], [2, 0, 0, 5, 3.8, 3.8]]);
/** How far from the middle of the back of him it is, 0 there and 1 in front; and how long they are there. */
const aside = (x, z) => 1 - abs(atan2(x, -z)) / PI;
const hem = (x, z) => { const a = abs(atan2(x, -z)) / PI; return -18.4 + 9 * clamp01((a - 0.16) / 0.5) ** 1.4 + 0.5 * cos(a * 30); };
const waves = (x, y, z) => 0.5 * sin(atan2(x, z) * 9) * clamp01(-y / 12);
const TAILS = { tag: 'tail', hard: true, d: (x, y, z) => max(abs(FALL.d(x, y, z) - 0.5 - waves(x, y, z)) - 0.48, hem(x, z) - y, y - 1.4, aside(x, z) - 1 + 0.0, z > 0 ? 3.3 + 0.16 * y + 0.9 * z - abs(x) : -9, z < 0 ? 0.3 * clamp01((-3.5 - y) / 2) - abs(x) : -9) };
const skirts = () => ({
  K: 2, box: [-10, 10, -19.4, 1.8, -10.4, 7.4], blend: 0.1, core: TAILCOAT[1], skin: 0.3,
  shapes: [TAILS],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const inside = FALL.d(x, y, z) - 0.5 - waves(x, y, z) < -0.05;
    if (inside) {
      const [u, v] = [atan2(x, z) * 5, y * 0.8];
      const [i, j] = [floor(u), floor(v)];
      const at = [vnoise(i + 0.5, j + 0.5, 1, 943) * 0.5 + 0.25, vnoise(i + 0.5, j + 0.5, 9, 945) * 0.5 + 0.25];
      const r = abs(u - i - at[0]) + abs(v - j - at[1]);
      return (i * 3 + j * 5) % 4 === 0 && r < 0.36 ? GILT[4] : wool(NIGHT, q, 0.06);
    }
    const rim = y - hem(x, z);
    return rim < 0.8 ? gilt(q, -0.1) : wool(TAILCOAT, q, -0.1 + 0.26 * waves(x, y, z));
  },
});

/* ------------------------------ his own head, and what he shows you ------------------------------ */

const head = () => ({
  K: 2.6, box: [-4.6, 4.6, -3, 10, -5, 5.4], blend: 0.7, core: SKIN[1],
  shapes: [
    ...skull({ nose: 1, brow: 1 }), path('skin', [[0, -2.6, -0.3], [0, 1.6, 0]], 1.9, 2.1), ell('skin', [0, 1.4, 2.6], [1.15, 0.9, 1]),
    less(ell('hair', [0, 5.9, -0.9], [3.75, 3.95, 3.9], H), slab('', [0, 3.6, 3.6], [5, 4.3, 2.5], 0.3)), ...both((s) => slab('hair', [s * 3.2, 3.8, 0.5], [0.45, 1.9, 0.8], 0.35)),
    // A moustache, that has given up.
    ...both((s) => path('hair', [[s * 0.25, 2.6, 4], [s * 1.2, 2.35, 3.7], [s * 2, 1.6, 2.9]], 0.42, 0.22, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'hair') return toneAt(HAIR, lit(q, 0.14 * sin(x * 4 + z) + (abs(x) > 2.7 ? 0.14 : 0), { base: 0.44, top: 0.2 }));
    if (z > 1.2) {
      const [u, v] = [(abs(x) - 1.45) / 0.8, (y - 4.3) / 0.42];
      if (abs(u) < 1.1 && v > 0.1 && v < 1.5 - 0.5 * u * u) return toneAt(SKIN, 0.3);
      if (abs(u) < 1 && v <= 0.1 && v > -1 + 0.5 * u * u) return abs(u + 0.05) < 0.42 ? 0x30404c : 0xbcb4a4;
      if (abs(u) < 1.2 && v <= -1 && v > -2.6 + 0.6 * u * u) return skinC(SKIN, q, -0.2);
      if (abs(x) < 1.2 && abs(y - 1.95) < 0.2) return 0x6a3a34;
      if (y < 2.4 && vnoise(x * 3, y * 3, z * 3, 947) > 0.6) return skinC(SKIN, q, -0.16);
    }
    return skinC(SKIN, q, 0);
  },
});
/** The mask: where it goes, and how his smile goes up it. */
export const MASK = { at: [0, 4.9, 0.3] };
const FACE = ell('mask', [0, 0, 0], [4, 4.5, 4.4]);
const grin = (x) => -2.1 + 0.16 * x * x;
const mask = () => ({
  K: 3, box: [-4.8, 4.8, -4.2, 4.4, -0.4, 7.4], blend: 0.5, core: ENAMEL[1],
  shapes: [
    { tag: 'mask', d: (x, y, z) => max(abs(FACE.d(x, y, z) - 0.3) - 0.42, 0.5 + 0.1 * y * y * 0.4 - z, -3.5 + 0.1 * x * x - y, y - 3.8) },
    // The moon's own nose, and its brows; and the cheeks, which are pushed up.
    path('mask', [[0, 1.6, 4.3], [0, 0.4, 5.2], [0, -0.9, 6.1]], 0.5, 0.72), ...both((s) => path('mask', [[s * 0.9, 2, 4.3], [s * 2.2, 2.5, 3.9], [s * 3.4, 1.9, 2.6]], 0.5, 0.36)), ...both((s) => ell('mask', [s * 2.7, -0.9, 3.1], [1.25, 1, 1])),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.nz < -0.3) return SILK[1];
    const a = abs(x);
    // Eyes shut with pleasure; and there is something lit behind them.
    const e = (a - 1.9) / 1.3;
    const v = y - 0.45 - 0.85 * (1 - e * e);
    if (abs(e) < 1 && abs(v) < 0.46) return v < 0 && abs(e) < 0.84 && z > 1.6 ? 0xffe09a | GLOW : SILK[0];
    // From ear to ear; and all of his teeth.
    const k = 1 - (x / 3.5) ** 2;
    const m = (y - grin(x)) / (0.3 + 0.85 * max(0, k));
    if (k > 0 && abs(m) < 1) return abs(m) > 0.62 || k < 0.16 ? SCARLET[2] : abs(y - grin(x)) < 0.13 || a % 0.9 < 0.22 ? SILK[1] : ENAMEL[5];
    if (hypot(a - 3, y + 0.35) < 0.6) return SCARLET[3];
    if (a > 0.7 && abs(a - 2.1) < 1.3 && abs(y - 2.9 + 0.2 * (a - 2.1) ** 2) < 0.26) return SILK[1];
    if (y > 3.4 || z < 1.3 || -3.5 + 0.1 * x * x - y > -0.3) return gilt(q, 0.04);
    return enamel(q, vnoise(x * 1.2, y * 1.2, z, 949) > 0.78 ? -0.12 : 0);
  },
});
/** The hat: where it sits; how high it goes, how wide the brim of it is, and the dent. It is lined like the coat is. */
export const HAT = { at: [0, 8.1, -0.2], tilt: [-0.07, 0, -0.06], high: 18.4, brim: 7 };
const CROWN = lathe('crown', [0, HAT.high, 0], [[0, 4.9], [0.5, 5.35], [3, 5], [9, 4.45], [15, 4.4], [18.6, 4.55]]);
const leansBy = (y) => 0.0042 * y * y;
const dent = (x, y, z) => -1.7 * max(0, 1 - hypot((x - 4.4) / 3.4, (y - 12) / 3.6, (z - 1.6) / 3.4)) ** 0.7 - 0.5 * max(0, 1 - hypot(x + 4, (y - 6.6) / 1.5, z - 2.4) / 2.6);
const hat = () => ({
  K: 1.9, box: [-7.9, 8.2, -1.2, 19.4, -8, 8], blend: 0.2, core: SILK[0],
  shapes: [
    less(worked({ ...CROWN, d: (x, y, z) => CROWN.d(x - leansBy(y), y, z) }, dent), lathe('', [0, 8.6, 0], [[0, 3], [10, 3.6]])),
    { tag: 'brim', hard: true, d: (x, y, z) => { const r = hypot(x, z * 0.96); return max((abs(y - 0.055 * x * x * clamp01((abs(x) - 3) / 3) + 0.25 - 0.1 * (r > 4 ? 1 : 0)) - 0.46) * 0.8, r - HAT.brim, 3.5 - r); } },
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x - leansBy(y), z) - 4.55) - 0.42, abs(y - 2.5) - 1.55) },
    moonShape('moon', [0, 4.2, 5.2], 3.1, 0.55), ...[1.1, 3.9].map((y) => hoop('cord', [leansBy(y), y, 0], 4.75, 0.3, 'y', H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'moon') return moonC(q, [0, 4.2], 3.1);
    if (tag === 'cord') return gilt(q);
    if (tag === 'band') return wool(TAILCOAT, q, 0.16);
    const r = hypot(x - leansBy(y), z);
    if (y < 8.8 && y > -0.6 && r < 3.7) return vnoise(x * 1.7, y * 1.7, z * 1.7, 951) > 0.84 ? 0xb8d8ff | GLOW : NIGHT[1];
    if (tag === 'brim') return r > HAT.brim - 0.55 ? silk(q, 0.26) : silk(q, 0.02);
    // Brushed the one way, and not lately.
    return silk(q, 0.1 * sin(atan2(x, z) * 5 + y * 0.3) + (dent(x, y, z) < -0.5 ? -0.14 : 0.04) + (vnoise(x * 0.6, y * 0.4, z * 0.6, 953) > 0.74 ? 0.12 : 0));
  },
});

/* ------------------------------ his arms and legs ------------------------------ */

const arm = (s) => () => ({
  K: 2, box: [-3.8, 3.8, -10.8, 2.8, -3.6, 3.6], blend: 0.6, core: TAILCOAT[0],
  shapes: [worked(path('sleeve', [[s * 0.2, -0.4, 0], [0, -5, 0], [0, -9.4, 0]], 2.75, 2.1), (x, y, z) => 0.17 * sin(y * 1.9 + x + z * 0.5)), ...upperArm('sleeve', s, 0.95)],
  paint: (q) => (q.d > 0 ? 0 : wool(TAILCOAT, q, 0.03 + 0.16 * sin(q.y * 1.9 + q.x + q.z * 0.5))),
});
const fore = (s) => () => ({
  K: 2.3, box: [-3.9, 3.9, -9.6, 2.4, -3.9, 3.9], blend: 0.4, core: TAILCOAT[0],
  shapes: [
    ...foreArm('sleeve', 1.14), { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.15 - 0.2 * (-4 - y)) - 0.44, abs(y + 5.9) - 2.1) }, ...[-4, -7.8].map((y) => hoop('cord', [0, y, 0], 2.5 + 0.2 * (-4 - y), 0.34, 'y', H)),
    hoop('linen', [0, -8.4, 0], 1.75, 0.4, 'y', { h: 1.5, hard: true }), ...[-5, -6.6].map((y, i) => bulb([s * (2.75 + 0.2 * (-4 - y)), y, 0], 0.55, i === (s > 0 ? 1 : 0))),
    // (There is something up this one.)
    ...(s < 0 ? [slab('card', [0.9, -8.3, 1.7], [0.9, 1.5, 0.16], 0.1, { rot: [0.2, 0.3, 0.2] })] : []),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? silk(q, 0.06) : q.tag === 'cord' ? gilt(q) : q.tag === 'linen' ? enamel(q, -0.14) : q.tag === 'card' ? (hypot(q.x - 0.9, q.y + 8.9) < 0.36 ? SCARLET[3] : ENAMEL[4]) : q.tag === 'bulb' || q.tag === 'dead' ? bulbC(q) : wool(TAILCOAT, q, 0.03)),
});
const hand = (s) => () => ({
  K: 2.6, box: [-3, 3, -2.6, 3, -3, 3.2], blend: 0.4, core: ENAMEL[0],
  shapes: [...fist(s, 1.12), hoop('wrist', [0, 1.9, 0], 1.3, 0.42, 'y', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wrist' ? enamel(q, -0.18) : q.x * s > 0.9 && abs(abs(q.z) - 0.75) < 0.16 && q.y > -0.7 ? ENAMEL[1] : enamel(q, q.tag === 'finger' ? 0 : -0.06)),
});
const thigh = (s) => () => ({
  K: 1.9, box: [-4, 4, -14.6, 2.4, -4, 4], blend: 0.8, core: SILK[0],
  shapes: haunch('breeks', s, 0.92).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 0.86, z) })),
  paint: (q) => (q.d > 0 ? 0 : abs(q.z) < 0.55 && q.x * s > 0 ? gilt(q, 0) : silk(q, 0.02)),
});
/** You can see your face in them, and somebody else standing behind it. */
const shin = () => () => ({
  K: 2, box: [-3.8, 3.8, -12.4, 2.6, -3.8, 3.8], blend: 0.6, core: SILK[0],
  shapes: [...shank('boot', 1.04).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 0.86, z) })), { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.2 - 0.06 * (y + 3)) - 0.42, abs(y + 1.4) - 1.6 - (z > 0 ? 0.5 * (1 - min(1, abs(x) / 2)) : 0)) }, ell('boot', [0, 0.9, 0.4], [1.9, 1.5, 1.9])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? (q.y < -2.5 ? gilt(q, -0.06) : wool(TAILCOAT, q, -0.1)) : silk(q, abs(q.x - 0.7) < 0.3 && q.z > 0 && q.y < -4 ? 0.34 : 0)),
});
const STAR = (x, y, z) => { const a = atan2(z + 3.9, y - 0.2); const w = (PI * 2) / 5; const t = abs(a - w * Math.round(a / w)); const r = hypot(z + 3.9, y - 0.2); return max((r - 1.45 * (0.52 / (0.5 + 1.1 * t)) ) * 0.7, abs(x) - 0.26); };
const foot = (s) => () => ({
  K: 2.1, box: [-2.9, 2.9, -2.8, 2.4, -5.8, 5.8], blend: 0.5, core: SILK[0],
  shapes: [...boot(s, { toe: 5, wide: 1.02 }), hoop('strap', [0, 0.3, -0.2], 1.95, 0.3, 'y', H), path('spur', [[0, 0.3, -2], [0, 0.25, -3.3]], 0.34, 0.3, H), { tag: 'spur', hard: true, d: STAR }],
  paint: (q) => (q.d > 0 || q.y < -2.8 ? 0 : q.tag === 'spur' ? gilt(q, 0.06) : q.tag === 'sole' ? TEAK[1] : q.tag === 'strap' ? leather(q, -0.1) : silk(q, q.z > 4 && q.ny > 0.4 && q.ny < 0.9 ? 0.24 : -0.08)),
});

/* ------------------------------ what he has in his hands ------------------------------ */

/** His cane, by how far up it: the ferrule, the throat, the middle of the moon and how big that is, and the ring of bulbs about it. */
export const CANE = { tip: -25, throat: 5.4, moon: 11.4, r: 3.9, ring: 5.3, top: 17.2 };
const RINGED = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * PI * 2; return [CANE.ring * sin(a), CANE.moon + CANE.ring * cos(a), 0]; });
const cane = () => ({
  K: 2.2, box: [-6.4, 6.4, CANE.tip - 0.8, CANE.top + 0.4, -2.2, 2.2], blend: 0.1, core: SILK[0],
  shapes: [
    path('shaft', [[0, CANE.tip + 2, 0], [0, CANE.throat, 0]], 0.62, 0.84, H), lathe('ferrule', [0, CANE.tip + 3.4, 0], [[0, 0.95], [0.6, 1.02], [0.9, 0.86], [3.4, 0.6]]),
    ...[[4.9, 1.05], [5.6, 1.35], [6.3, 1]].map(([y, r]) => hoop('collar', [0, y, 0], r * 0.62, 0.52, 'y', H)), hoop('rim', [0, CANE.moon, 0], CANE.ring, 0.46, 'z', H), moonShape('moon', [0, CANE.moon, 0], CANE.r, 0.95),
    path('rim', [[0, 6.2, 0], [0, CANE.moon - CANE.r + 0.6, 0]], 0.5, 0.46, H), ...RINGED.map((p) => bulb(p, 0.72, false)),
    // A ribbon, red, in a bow, with the two ends of it down the shaft.
    ...both((s) => ell('ribbon', [s * 1.6, 4, 0.5], [1.5, 0.95, 0.5], { rot: [0, 0, s * 0.35], hard: true })), ...both((s) => path('ribbon', [[s * 0.3, 3.8, 0.8], [s * 1.1, 1.4, 1.1], [s * 0.8, -1, 1]], 0.42, 0.34, H)), ell('ribbon', [0, 4, 0.9], [0.6, 0.6, 0.5], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { y, tag } = q;
    if (tag === 'dead') return bulbC(q);
    if (tag === 'moon') return moonC(q, [0, CANE.moon], CANE.r);
    if (tag === 'ferrule') return toneAt(IRON, lit(q, 0.24, { top: 0.1 }));
    if (tag === 'collar' || tag === 'rim') return gilt(q, 0.04);
    if (tag === 'ribbon') return wool(SCARLET, q, 0.1);
    return silk(q, abs(y % 6) < 0.3 ? 0.14 : 0.06);
  },
});
/** Every third of them, lit; they take it in turns. */
const chase = (n) => () => ({
  K: 2.2, box: [-6.6, 6.6, CANE.moon - 6.6, CANE.moon + 6.6, -1.4, 1.4], blend: 0.1, core: BULB.hi | GLOW,
  shapes: RINGED.filter((_, i) => i % 3 === n).map((p) => bulb(p, 0.94)), paint: (q) => (q.d > 0 ? 0 : bulbC(q)),
});
/** The stock of the whip, and a length of the lash. */
export const WHIP = { butt: -3.4, top: 7.4, link: 5.2, n: 9 };
const stock = () => ({
  K: 2.6, box: [-1.5, 1.5, WHIP.butt - 1, WHIP.top + 0.8, -1.5, 1.5], blend: 0.1, core: TEAK[0],
  shapes: [path('stock', [[0, WHIP.butt, 0], [0, WHIP.top, 0]], 0.78, 0.5, H), ell('knob', [0, WHIP.butt, 0], [1.15, 0.9, 1.15], H), hoop('band', [0, 2.6, 0], 0.72, 0.34, 'y', { h: 1.6, hard: true }), hoop('band', [0, WHIP.top - 0.3, 0], 0.5, 0.34, 'y', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'stock' ? (sin(q.y * 3 + around(q)) > 0.3 && q.y > 2.6 ? TAILCOAT[2] : leather(q, -0.1)) : gilt(q)),
});
const lash = (r0, r1) => () => ({
  K: 2.4, box: [-0.9, 0.9, -WHIP.link - 0.4, 0.5, -0.9, 0.9], blend: 0.1, core: TEAK[0],
  shapes: [path('lash', [[0, 0, 0], [0, -WHIP.link, 0]], r0, r1, H)], paint: (q) => (q.d > 0 ? 0 : sin(q.y * 4 + around(q) * 2) > 0 ? leather(q, 0.1) : TAILCOAT[1]),
});
/** His watch. It has stopped. */
const watch = () => ({
  K: 3.4, box: [-1.8, 1.8, -1.8, 2.6, -0.7, 0.8], blend: 0.1, core: GILT[0],
  shapes: [lathe('case', [0, 0, -0.45], [[0, 1.2], [0.3, 1.5], [0.9, 1.5]], 'z'), hoop('bow', [0, 1.9, 0], 0.4, 0.2, 'z', H), ell('case', [0, 1.55, 0], [0.3, 0.3, 0.3], H)],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y } = q;
    if (q.nz < 0.5 || hypot(x, y) > 1.22) return gilt(q, 0.06);
    // (Both hands of it are straight up.)
    return (abs(x) < 0.16 && y > -0.1 && y < 0.95) ? SILK[0] : hypot(x, y) > 0.95 && abs(sin(atan2(x, y) * 6)) < 0.3 ? SILK[3] : ENAMEL[4];
  },
});

/* ------------------------------ and what he brings on ------------------------------ */

const ball = () => ({
  K: 1.6, box: [-4, 4, -4, 4, -4, 4], blend: 0.1, core: SCARLET[0], shapes: [ell('ball', [0, 0, 0], [3.7, 3.7, 3.7], H)],
  paint: (q) => (q.d > 0 ? 0 : abs(q.y) > 3.2 ? gilt(q) : striped(q, atan2(q.x, q.z) * 4, 2.1, SCARLET, CREAM, 0.1)),
});
const club = () => ({
  K: 1.8, box: [-2.4, 2.4, -6.4, 7, -2.4, 2.4], blend: 0.1, core: CREAM[0],
  shapes: [lathe('club', [0, 6.4, 0], [[0, 0.9], [0.8, 1.7], [4, 2], [7.6, 1], [11, 0.62], [12, 0.95], [12.4, 0.7]])], paint: (q) => (q.d > 0 ? 0 : abs(q.y - 1.2) < 0.6 || q.y < -4.6 ? gilt(q) : abs(q.y - 3.6) < 1.1 ? wool(PLUM, q, 0.14) : wool(CREAM, q, 0)),
});
const trunkP = () => ({
  K: 1.5, box: [-5, 5, -3.6, 4.4, -3.6, 3.6], blend: 0.1, core: TEAK[0],
  shapes: [slab('box', [0, -0.6, 0], [4.5, 2.7, 3], 0.4), { tag: 'lid', hard: true, d: (x, y, z) => max(hypot((y - 1.9) * 1.3, z) - 3.1, abs(x) - 4.6, 1.9 - y) }, ...[-3, 0, 3].map((x) => ({ tag: 'band', hard: true, d: (a, y, z) => max(abs(a - x) - 0.5, hypot(max(0, y - 1.9) * 1.3, z) - 3.35, abs(z) - 3.3, -3.4 - y) })), slab('lock', [0, 1.4, 3.3], [0.9, 0.9, 0.3], 0.2)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'band' || q.tag === 'lock' ? gilt(q) : striped(q, q.x + 9, 1.5, PLUM, CREAM, 0)),
});
/** A hoop, and it is on fire: about its middle. */
export const BLAZE = { r: 13 };
const firehoop = () => ({
  K: 1.3, box: [-16.5, 16.5, -16.5, 17.5, -2, 2], blend: 0.1, core: TIGER[0],
  shapes: [
    hoop('hoop', [0, 0, 0], BLAZE.r, 0.6, 'z', H),
    ...Array.from({ length: 44 }, (_, i) => { const a = (i / 44) * PI * 2; const l = 1.6 + 2.6 * vnoise(i * 1.7, 2, 1, 957); const [x, y] = [BLAZE.r * sin(a), BLAZE.r * cos(a)]; const way = (k, up) => [x * (1 + (l * k) / BLAZE.r), y * (1 + (l * k) / BLAZE.r) + up, 0]; return path('flame', [way(-0.1, 0), way(0.5, 0.5), way(0.9, 1.5)], 1.25, 0.3, H); }),
  ],
  paint: (q) => { if (q.d > 0) return 0; const r = hypot(q.x, q.y) - BLAZE.r + 0.5 * sin(atan2(q.x, q.y) * 31); return q.tag === 'hoop' && r < -0.5 ? GILT[2] : TIGER[r < 0.7 ? 4 : r < 1.7 ? 3 : r < 2.8 ? 2 : 1] | GLOW; },
});
/** A tiger, and there is nothing in it but the fire: at full stretch, going along z. */
const tiger = () => ({
  K: 1.25, box: [-5, 5, -9, 9, -24, 17], blend: 1.3, core: TIGER[3] | GLOW,
  shapes: [
    loft('body', 'z', [[-10, 0, 0.6, 2.6, 2.6, 2.8], [-5, 0, 1, 3, 2.9, 3.1], [0, 0, 0.8, 2.9, 2.8, 2.9], [5, 0, 1.4, 3.4, 3.2, 3.6], [8, 0, 2, 2.9, 2.8, 3.2]]), path('body', [[0, 2.4, 7], [0, 3.6, 10]], 2.7, 2.5), ell('body', [0, 4, 11.4], [2.9, 2.6, 2.7]), ell('jaw', [0, 3.2, 13.6], [1.7, 1.3, 1.8]),
    ...both((s) => ell('body', [s * 2, 6.4, 10.8], [0.95, 1, 0.6])), ...both((s) => path('body', [[s * 2.2, 0, 6.6], [s * 2.4, -2.2, 10.4], [s * 2.4, -2, 14.6]], 1.5, 1)), ...both((s) => path('body', [[s * 2, 0.2, -9], [s * 2.2, -2.8, -12.4], [s * 2.2, -4.2, -17]], 1.9, 0.95)),
    path('tail', [[0, 1.6, -10], [0, 3.6, -15], [0, 2.6, -19], [0, 4.4, -23]], 0.9, 0.7),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (z > 10 && hypot(abs(x) - 1.15, y - 4.7) < 0.55 && q.nz > 0) return 0xffffff | GLOW;
    if (tag === 'jaw') return q.ny < -0.2 ? TIGER[1] | GLOW : TIGER[5] | GLOW;
    if (sin(z * 1.9 + 1.2 * vnoise(x, y, z * 0.3, 959) * 3 + abs(x) * 0.6) > 0.5 && y > -3.4) return 0x7a1c04 | GLOW;
    return TIGER[q.ny < -0.5 ? 5 : q.ny > 0.5 ? 2 : 3] | GLOW;
  },
});
/** A breadth of his curtain, hanging from y 0, with its fringe. */
export const DRAPE = { wide: 15, long: 27 };
const curtain = () => ({
  K: 1.05, box: [-8.2, 8.2, -DRAPE.long - 0.6, 1.2, -2.2, 2.2], blend: 0.1, core: TAILCOAT[1],
  shapes: [{ tag: 'cloth', hard: true, d: (x, y, z) => max(abs(z - (0.5 - y * 0.03) * sin(x * 1.5 + 0.4 * sin(y * 0.2))) * 0.75 - 0.5, abs(x) - DRAPE.wide / 2, -DRAPE.long - 0.3 * sin(x * 4) - y, y) }, slab('rail', [0, 0.3, 0], [DRAPE.wide / 2, 0.6, 0.9], 0.3)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rail' || (q.y < -DRAPE.long + 2.6 && (q.y > -DRAPE.long + 2 || sin(q.x * 6) > -0.2)) ? gilt(q, -0.1) : wool(TAILCOAT, q, -0.16 + 0.16 * sin(q.x * 1.5 + 0.4 * sin(q.y * 0.2)))),
});

let form = null;
export function ringmasterForm() {
  return (form ||= joinForms([], U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())], ['mask', () => carveForm(mask())], ['hat', () => carveForm(hat())],
    ...[['R', 1], ['L', -1]].flatMap(([k, s]) => [[`pad${k}`, () => carveForm(pad(s)())], [`arm${k}`, () => carveForm(arm(s)())], [`fore${k}`, () => carveForm(fore(s)())], [`hand${k}`, () => carveForm(hand(s)())], [`thigh${k}`, () => carveForm(thigh(s)())], [`shin${k}`, () => carveForm(shin(s)())], [`foot${k}`, () => carveForm(foot(s)())]]),
    ['cane', () => carveForm(cane())], ...[0, 1, 2].map((n) => [`chase${n}`, () => carveForm(chase(n)())]), ['stock', () => carveForm(stock())], ['lash', () => carveForm(lash(0.46, 0.42)())], ['cracker', () => carveForm(lash(0.4, 0.16)())], ['watch', () => carveForm(watch())],
    ['ball', () => carveForm(ball())], ['club', () => carveForm(club())], ['trunk', () => carveForm(trunkP())], ['firehoop', () => carveForm(firehoop())], ['tiger', () => carveForm(tiger())], ['curtain', () => carveForm(curtain())],
  ]));
}
