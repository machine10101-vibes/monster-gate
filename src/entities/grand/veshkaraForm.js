import { hash3 } from '../../engine/voxel.js';
import { carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { lit, metal, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * Veshkara, the Chandelier Widow, carved in pieces. +z is the way she faces, +y up, x > 0 her left; one unit is 0.05 m at her own size, and the
 * game draws her larger (GRAND_BOSSES). The front of her is carved where it stands, and so is her back; each leg hangs straight down from the hip
 * with its outer side towards +z (src/entities/crabLegs.js), and each arm reaches straight ahead from where it is hung.
 *
 * She came in with the coal, the size of a button, and nobody had said how large anyone was allowed to get. She is dressed for the evening: black
 * lacquer, a ruff that stands up behind her face, lace to the knee on every leg and a red garter over it, and long gloves on the two small arms
 * at her mouth. She has the chandelier on her head, all eight lights of it; what she has caught hangs from it done up in silk, and it is not always
 * people. On the round of her back are the ends of the candles of three hundred winters, and all that has run down off them; and under it, where
 * one sees it last, the glass that says how long one has. She stands on her knitting.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, sqrt, PI } = Math;
const TAU = PI * 2;
export const WIDOW_U = 0.05;
const U = WIDOW_U;
const H = { hard: true };
const fract = (v) => v - floor(v);

/** The eight arms of her crown: which way each points, and how far out and how high its flame stands, from where the crown is hung. */
export const armAt = (i) => ((i + 0.5) / 8) * TAU;
export const WIDOW = {
  body: [0, 17, 6], back: [0, 19, -6.4], ruff: [0, 19.4, 8.6], crown: [0, 32, 2.6],
  eye: [3.4, 19.8, 17], glasses: [0, 22.6, 19.4], jaw: [2.7, 14, 17], fang: [0.2, -8, 3], fangLong: 8, palp: [5.8, 13.6, 14.6], palpLong: 9.4, gloveLong: 9.6,
  /** The middle of her back, how large it is, and where her thread comes from. */
  hub: [0, 28.4, -26], round: [13, 12, 15.2], spinner: [0, 20.4, -43],
  flame: { r: 13, y: 24.6 },
  /** What hangs from under the pans of her crown: of which arm, what, on how long a thread, and how long it is with that; and how high it is hung. */
  hung: [[1, 'book', 5, 13.4], [2, 'shoe', 7.4, 16.8], [5, 'bottle', 5.8, 14.6], [6, 'bat', 7, 17.6]], pan: 12.6,
  /** Where the hips of her legs are, which way each points from straight ahead, and how far out she stands on it; from the front. */
  legs: [
    { hip: [8, 15.4, 12.6], out: 0.76, stand: 31, upper: 24, lower: 25 },
    { hip: [9.4, 15.4, 7.8], out: 1.26, stand: 29, upper: 24, lower: 25 },
    { hip: [9.4, 15.4, 2.8], out: 1.86, stand: 28, upper: 24, lower: 25 },
    { hip: [7.8, 15.6, -1.6], out: 2.46, stand: 31, upper: 24, lower: 25 },
  ],
  /** How high her ankle is off the ground: a needle's length. And how long the stocking is that she knits with them. */
  sole: 9.6, sock: 14,
};
const W = WIDOW;
/** The ends of candles on her back, from the foremost: [across, along, how tall, how thick]. None of it is where her crown comes. */
const STUBS = [[-4.4, -21.4, 4.6, 1.7], [4.6, -22, 6.4, 1.8], [0.2, -25, 8.2, 2.2], [-7, -27, 3.4, 1.7], [7.2, -28.4, 4.2, 1.6], [-3, -31, 5.6, 1.9], [3.4, -33.4, 3.2, 1.7]];
const topOf = (x, z) => W.hub[1] + W.round[1] * sqrt(max(0, 1 - ((x - W.hub[0]) / W.round[0]) ** 2 - ((z - W.hub[2]) / W.round[2]) ** 2));
/** Where the wicks on her back stand, from the joint of it. */
export const WICKS = STUBS.map(([x, z, tall]) => [x - W.back[0], topOf(x, z) + tall + 0.5 - W.back[1], z - W.back[2]]);

/* ------------------------------------------------------------ what she is made of ------------------------------------------------------------ */

const LACQUER = [0x08060c, 0x120e18, 0x1e1826, 0x302839, 0x4e4460, 0x8a7ea0, 0xccc4dc];
const SILVER = [0x1c2030, 0x3c4258, 0x666e88, 0x98a0ba, 0xc6cce0, 0xf4f7ff];
const LINEN = [0x4c4650, 0x867e8a, 0xb8b0b8, 0xdcd6da, 0xf6f2f2];
const WAX = [0x8c7a58, 0xbcaa82, 0xe0d2b0, 0xf3e9d2, 0xfffaf0];
const RED = [0x2c0208, 0x560610, 0x86101e, 0xb41c2c, 0xdc4048];
const COAL = [0x8c0a18, 0xd01c2c, 0xff4a34, 0xffc664].map((c) => c | GLOW);
const FLAME = [0xff8a24, 0xffb84a, 0xffe08a, 0xfff8dc].map((c) => c | GLOW);
const GILT = [0x2e1a02, 0x6a4408, 0xb07c18, 0xe4b43c, 0xfae490];
const GLASS = [0x8494bc, 0xb8c8ec, 0xe8f0ff, 0xffffff];

const lacquer = (q, more = 0) => toneAt(LACQUER, min(0.99, lit(q, more + (q.ny > 0.84 ? 0.13 : 0), { base: 0.3, top: 0.32, front: 0.12, fold: 0.3, mottle: 0.05, size: 6 })));
const silver = (q, more = 0) => metal(SILVER, q, 0.04 + more);
const linen = (q, more = 0) => toneAt(LINEN, lit(q, more, { base: 0.62, top: 0.2, front: 0.08, fold: 0.4, mottle: 0.05, size: 2.4 }));
const wax = (q, more = 0) => toneAt(WAX, lit(q, more, { base: 0.56, top: 0.28, front: 0.06, fold: 0.34, mottle: 0.06, size: 3 }));
const red = (q, more = 0) => toneAt(RED, lit(q, more, { base: 0.5, top: 0.26, front: 0.08, fold: 0.34, mottle: 0.06, size: 3 }));
const gilt = (q, more = 0) => metal(GILT, q, more);
const stuff = (q, more = 0) => {
  switch (q.tag) {
    case 'silver': return silver(q, more);
    case 'bright': return silver(q, 0.16 + more);
    case 'linen': return linen(q, more);
    case 'wax': return wax(q, more);
    case 'red': return red(q, more);
    case 'gilt': return gilt(q, more);
    case 'wick': return 0x17110e;
    case 'dark': case 'lash': return LACQUER[0];
    case 'gem': return q.ny > 0.3 ? COAL[2] : COAL[1];
    case 'eye': return q.ny > 0.3 && q.nz > 0.4 ? COAL[3] : q.nz > 0.6 ? COAL[2] : COAL[1];
    case 'glass': return GLASS[q.ny > 0.4 ? 3 : q.ny < -0.4 ? 0 : 1];
    default: return lacquer(q, more);
  }
};
const plain = (q) => (q.d > 0 ? 0 : stuff(q));
/** As `lathe`, but written from the foot of it up. */
const turned = (tag, [x, y, z], rows, o) => { const top = rows.at(-1)[0]; return lathe(tag, [x, y + top, z], rows.map(([t, r]) => [top - t, r]).reverse(), 'y', o); };

/* ------------------------------------------------------------ the front of her ------------------------------------------------------------ */

const FRONT = [[-6.4, 18.6, 3.2, 3, 2.8], [-2.4, 18, 7.4, 5, 4.6], [3, 17.6, 9.8, 6.8, 5.4], [9, 17.6, 9.8, 7.2, 5.6], [14.4, 17.6, 8.4, 6.8, 5.2], [18.6, 17.2, 5, 4.4, 4], [20.2, 16.8, 2.4, 2.6, 2.6]];
/** Her other eyes, that do not move: [across, up, ahead, how large]. */
const EYES = [[7.5, 20.4, 13.4, 1.6], [2.2, 24, 13.2, 1.25], [5.6, 23.6, 10.8, 1.1]];
const body = () => carveEven({
  K: 2.2, pivot: W.body, box: [-14, 14, 8, 34, -10, 23], blend: 1.6, shell: 1, core: LACQUER[0],
  shapes: [
    loft('lac', 'z', FRONT.map(([z, y, w, up, down]) => [z, 0, y, w, up, down])),
    // The sockets of her two great eyes, and a peak of silver between them that comes down to a point, as a widow's does.
    pair(hoop('silver', [3.4, 19.8, 17], 2.9, 0.62, 'z')), path('silver', [[0, 25, 11.4], [0, 23.4, 16.6], [0, 19.8, 20], [0, 17.4, 20.6]], 1.3, 0.4, H), pair(path('silver', [[0.4, 24.2, 14.6], [3.4, 24.4, 14.8], [6.6, 22.8, 14.2], [9.4, 19.4, 12.6]], 0.72, 0.5, H)),
    // Lashes: she is a lady.
    ...[[5, 22.4, 18, 0.5], [6.2, 21.4, 17.4, 0.95], [6.6, 20.2, 17, 1.4]].map(([x, y, z, a]) => pair(horn('lash', [x, y, z], [sin(a), cos(a) + 0.4, 0.7], 3, 0.42))),
    ...EYES.flatMap(([x, y, z, r]) => [pair(ell('eye', [x, y, z], r, H)), pair(hoop('silver', [x - 0.3, y - 0.1, z - 0.4], r + 0.15, 0.4, 'z'))]),
    // Where her crown sits; and the wax that has come down round it.
    turned('silver', [0, 23, W.crown[2]], [[0, 6], [1.6, 5.6], [2.8, 3.2], [7, 2.6], [8, 3.6], [9.4, 5]]), ...[1.7, 2.3, 2.9].map((a, i) => pair(path('wax', [[sin(a) * 4.4, 31.6, 2.6 + cos(a) * 4.4], [sin(a) * 4, 26.4, 2.6 + cos(a) * 4], [sin(a) * 6.4, 24, 2.6 + cos(a) * 6], [sin(a) * 9.4, 21 - (i % 2) * 2.4, 2.6 + cos(a) * 7.6]], 1, 0.9, H))),
    ...W.legs.map(({ hip: [x, y, z] }) => pair(ell('ball', [x - 1, y, z], [2.7, 2.6, 2.6], H))), pair(hoop('silver', [6.2, 13.8, 13.8], 1.5, 0.5, 'z')),
    ell('dark', [0, 13.4, 17], [4, 2.4, 3], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'lac') return stuff(q);
    // Lace drawn over the top of her, in to where the crown is; and a seam of silver along where it stops.
    const a = (atan2(q.x, q.z - W.crown[2]) / TAU) * 16;
    const r = hypot(q.x, q.z - W.crown[2]);
    if (q.y > 19.4 && q.ny > 0.25 && r > 6 && q.z < 12) {
      const [t, sag] = [abs(fract(a) - 0.5) * 2, r - 1.1 * (1 - (2 * abs(fract(a) - 0.5)) ** 2)];
      if (t > 1 - 1 / max(3, r * 0.42) || fract(sag / 2.9) < 0.2) return SILVER[q.ny > 0.7 ? 3 : 2];
    }
    if (abs(q.y - 19.2) < 0.35 && q.z < 11) return silver(q, 0);
    return q.y < 13.6 ? LACQUER[q.ny < -0.5 ? 0 : 1] : lacquer(q, q.z > 13 ? 0.04 : 0);
  },
});

/** One of her two great eyes, a coal behind glass; it is cut with a slit, and turns. */
const eye = () => carveEven({
  K: 2.6, box: [-3.4, 3.4, -3.4, 3.4, -3.4, 3.6], core: COAL[0], shapes: [ell('ball', [0, 0, 0], 2.6, H)],
  paint: (q) => (q.d > 0 ? 0 : q.z < 0.6 ? COAL[0] : hypot(q.x, q.y) < 0.9 ? 0x18020a | GLOW : abs(q.x) + abs(q.y) * 0.3 < 1.35 ? COAL[3] : q.y > 0.9 ? COAL[1] : COAL[2]),
});
/** The lid of it, that comes down over it from above: a shell of black, and a silver edge. */
const lid = () => carveEven({
  K: 2.6, box: [-4, 4, -1.4, 4, -4, 4], core: LACQUER[0],
  shapes: [{ tag: 'lac', hard: true, d: (x, y, z) => { const r = hypot(x, y, z); return max(r - 3.3, 2.7 - r, -y, -z - 1.6); } }, { tag: 'silver', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 3.1) - 0.55, abs(y - 0.2) - 0.5, -z) }],
  paint: plain,
});
/** What she reads with: two rounds of gilt, the bridge, and the chain that goes back over her ears, had she any. */
const glasses = () => carveEven({
  K: 2.6, box: [-8, 8, -4, 4, -6.4, 2], core: GILT[1],
  shapes: [pair(hoop('gilt', [3.7, 0, 0], 3.2, 0.42, 'z')), path('gilt', [[-0.8, 0.4, 0], [0, 1.2, 0.3], [0.8, 0.4, 0]], 0.42, 0.42, H), pair(path('gilt', [[6.9, 0.4, 0], [7.4, 0.4, -3], [7, 0, -5.8]], 0.36, 0.36, H)), pair({ tag: 'pane', hard: true, d: (x, y, z) => max(abs(z) - 0.16, abs(x - 4.4 - y * 0.8) - 0.4, hypot(x - 3.7, y) - 2.4, 0.4 - y) })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'pane' ? 0xe8f0ff : gilt(q, 0.12)),
});

/** One half of her jaw, the left one, and the fang that folds out of the end of it. */
const jaw = () => carveForm({
  K: 2.4, box: [-3.4, 4, -9.6, 2.4, -3, 5], blend: 1, core: LACQUER[0],
  shapes: [ell('lac', [0, -1.6, 0.4], [2.5, 3.4, 2.6]), path('lac', [[0, -2, 0.6], [0.4, -5, 2], [0.2, -8, 2.6]], 2.3, 1.7), hoop('silver', [0.4, -5.2, 2], 2.15, 0.5, 'y'), hoop('silver', [0.2, -7.6, 2.6], 1.75, 0.6, 'y'), horn('silver', [2, -3.4, 2], [1, -0.4, 0.4], 1.8, 0.5)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lac' && q.nz > 0.5 && abs(q.x - 0.3) < 0.36 ? RED[3] : stuff(q)),
});
const fang = () => carveForm({
  K: 2.8, box: [-3.2, 2, -8.8, 1.8, -3, 2.4], core: SILVER[1], shapes: [ell('lac', [0, 0, 0], 1.3, H), horn('fang', [0, 0, 0], [0, -1, 0.3], 8, 1.15, [-1.5, 0, -2.6])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lac' ? lacquer(q) : q.y < -6.4 ? RED[4] : q.y < -5 ? RED[3] : silver(q, 0.1)),
});
/** Her left small arm to the elbow; and from there the glove, a cuff of lace at the top of it, three fingers, and a ring over one of them. */
const palp = () => carveForm({
  K: 2.4, box: [-2.6, 2.6, -2.6, 2.8, -2, W.palpLong + 2], blend: 0.8, core: LACQUER[0],
  shapes: [ell('lac', [0, 0, 0], 1.7), path('lac', [[0, 0, 0], [0, 0.6, W.palpLong * 0.5], [0, 0, W.palpLong]], 1.5, 1.2), hoop('silver', [0, 0.3, 2.4], 1.45, 0.42, 'z')], paint: plain,
});
const glove = () => carveForm({
  K: 2.6, box: [-3.4, 3.4, -3.4, 3.4, -1.8, W.gloveLong + 3.6], blend: 0.7, core: LACQUER[0],
  shapes: [
    ell('lac', [0, 0, 0], 1.35), path('lac', [[0, 0, 0], [0, 0.5, W.gloveLong * 0.5], [0, 0, W.gloveLong]], 1.2, 0.95),
    { tag: 'linen', hard: true, d: (x, y, z) => { const a = atan2(x, y); return max(abs(z - 1.5 - 0.5 * sin(a * 9)) - 0.36, hypot(x, y) - 2.7, 1 - hypot(x, y)); } },
    ell('lac', [0, 0, W.gloveLong], [1.4, 1.1, 1.5]), ...[[-0.9, 0.2], [0, 0.6], [0.9, 0.2]].map(([x, y]) => path('lac', [[x * 0.8, 0, W.gloveLong + 0.6], [x * 1.3, y, W.gloveLong + 2], [x * 1.2, y - 0.7, W.gloveLong + 3]], 0.55, 0.36, H)), path('lac', [[-1, -0.3, W.gloveLong], [-1.8, -1.1, W.gloveLong + 1.4]], 0.5, 0.36, H),
    hoop('gilt', [0, 0.45, W.gloveLong + 1.5], 0.6, 0.3, 'z'), ell('ruby', [0, 1.4, W.gloveLong + 1.5], 0.5, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ruby' ? 0xf03040 : stuff(q)),
});

/** Her ruff: a sheet of linen in deep pleats that stands up round the back of her head, open below, with a thread of silver along the edge of it. */
const RUFF = 14.2;
const ruff = () => carveEven({
  K: 2.4, box: [-15, 15, -5, 15, -3.4, 3.6], core: LINEN[1],
  shapes: [{ tag: 'linen', hard: true, d(x, y, z) {
    const r = hypot(x, y);
    const a = atan2(abs(x), y);
    const k = clamp01((r - 4.4) / 6);
    const fold = 1.7 * k * sin(a * 13);
    // The points of the lace are where the pleats are.
    const rim = RUFF - 1.2 * (1 - abs(sin(a * 13))) - max(0, a - 1.1) * 5;
    return max((abs(z + 0.09 * r * k - 0.6 - fold) - 0.42) * 0.6, r - rim, 4 - r, (a - 1.52) * r);
  } }],
  paint(q) {
    if (q.d > 0) return 0;
    const [r, a] = [hypot(q.x, q.y), atan2(abs(q.x), q.y)];
    const deep = sin(a * 13) * (q.nz > 0 ? 1 : -1);
    if (r > RUFF - 2.3) return r > RUFF - 1.5 ? SILVER[4] : fract(a * 13 / PI) < 0.5 ? LINEN[1] : LINEN[4];
    if (r > RUFF - 5.4 && r < RUFF - 4.6) return LINEN[1];
    return toneAt(LINEN, clamp01(0.62 + 0.28 * deep + 0.1 * q.ny - (r < 6 ? 0.3 : 0)));
  },
});

/* ------------------------------------------------------------ her back ------------------------------------------------------------ */

const [HX, HY, HZ] = W.hub;
const [RX, RY, RZ] = W.round;
/** How far round from the top of her the wax has got, by how far back it is: a sheet of it with a ragged hem, and each run of that ends in a drop. */
function hem(z, side) {
  const c = (z - HZ) / 2.5;
  const i = floor(c);
  return 0.62 + hash3(i, 3, side, 62) * 1.06 - max(0, abs(z - HZ) - 8.4) * 0.09 - (2 * abs(fract(c) - 0.5)) ** 2.4 * 0.36;
}
/** The glass on her: under her as she stands. `t` is how far round behind from straight down it is. */
const GLASSY = 0.5;
const back = () => carveForm({
  K: 2.2, pivot: W.back, box: [-17, 17, 12, 51, -47, -4], blend: 4, shell: 1.1, core: LACQUER[0],
  shapes: [
    ell('back', W.hub, W.round), ell('back', [0, 23, -36.6], [7.2, 6.8, 7.6]), path('back', [[0, 19, -5], [0, 21, -12]], 2.8, 5),
    ...[[0, 1.4], [1.8, -0.4], [-1.8, -0.4]].map(([x, y]) => horn('silver', [x, 20.6 + y, -41.6], [x * 0.1, -0.24, -1], 3.8, 0.95)), hoop('silver', [0, 20.8, -41.4], 2.9, 0.62, 'z'), hoop('silver', [0, 19.2, -6.6], 3.2, 0.7, 'z'),
    ...STUBS.flatMap(([x, z, tall, r]) => { const y = topOf(x, z); return [turned('stub', [x, y - 1.4, z], [[0, r * 1.5], [1.6, r * 1.12], [tall + 0.8, r], [tall + 1.4, r * 0.8]]), path('wick', [[x, y + tall - 0.4, z], [x + 0.2, y + tall + 1, z]], 0.34, 0.3, H)]; }),
    // And what is running down the sides of those.
    ...STUBS.flatMap(([x, z, tall, r], i) => [0, 1, 2].map((k) => { const a = k * 2.2 + i * 1.3; const [y, l] = [topOf(x, z) + tall, 1.6 + hash3(i, k, 1, 64) * tall * 0.7]; return path('stub', [[x + sin(a) * r * 0.8, y - 0.2, z + cos(a) * r * 0.8], [x + sin(a) * r * 1.1, y - 1, z + cos(a) * r * 1.1], [x + sin(a) * r * 1.2, y - 1 - l, z + cos(a) * r * 1.2]], 0.5, 0.56, H); })),
  ],
  paint(q) {
    if (q.tag === 'stub') return q.d > 0 ? 0 : wax(q, q.ny > 0.8 ? 0.1 : 0.02);
    if (q.tag !== 'back') return q.d > 0 ? 0 : stuff(q);
    const [x, y, z] = [q.x - HX, q.y - HY, q.z - HZ];
    const round = abs(atan2(x / RX, y / RY));
    const edge = hem(q.z, x > 0 ? 1 : 2);
    const waxy = round < edge && z > -13 && z < 12.6;
    if (q.d > 0) return waxy ? wax(q, round > edge - 0.16 ? 0.12 : (vnoise(q.x * 0.2, 0, q.z * 0.5, 4) - 0.5) * 0.3) : 0;
    if (waxy) return WAX[1];
    // The glass that says how long one has.
    const t = atan2(-z / RZ, -y / RY);
    if (y < 2 && t > -1 && t < 1.8) {
      const a = abs((t - GLASSY) * 13);
      if (a < 7.8 && abs(x) < 0.8 + a * 0.62) return COAL[a > 6.9 || abs(x) > a * 0.62 - 0.1 ? 0 : t > GLASSY && a > 3.4 ? 2 : 1];
      if (a < 8.7 && abs(x) < 1.7 + a * 0.62) return LACQUER[0];
    }
    // White web over black: twelve lines drawn in to the middle of her, and rings hung from each to the next.
    const far = hypot(x, y);
    const turn = (atan2(x, y) / TAU) * 12;
    const off = abs(turn - Math.round(turn));
    const sag = z - 2.1 * (1 - (2 * off) ** 2) * min(1, far / 9);
    if (q.y > HY - 11 && ((off * (TAU / 12) * far < 0.5 && (far > 5.4 || Math.round(turn) % 3 === 0)) || (far > 3 && abs(fract(sag / 5.2) - 0.5) * 5.2 < 0.48))) return SILVER[q.ny > 0.2 ? 4 : 3];
    return lacquer(q);
  },
});

/* ------------------------------------------------------------ her crown ------------------------------------------------------------ */

/** The chandelier, from where it sits on her: a stem with a red glass heart in it, eight arms, a pan and a candle to each, and glass from each to the next. */
const crown = () => {
  const at = (r, y, a) => [sin(a) * r, y, cos(a) * r];
  const R = W.flame.r;
  const shapes = [
    turned('silver', [0, 0, 0], [[0, 4.6], [1.2, 3.6], [2.4, 1.6], [6, 1.5], [7, 2.8], [8.4, 3.4], [9.8, 2.6], [11, 1.3], [12, 1.2]]), ell('gem', [0, 14.2, 0], [2.4, 3, 2.4], H),
    ...[0, 1, 2, 3].map((k) => path('silver', [at(1, 11.4, k * TAU / 4), at(2.8, 14.2, k * TAU / 4), at(1, 17.4, k * TAU / 4)], 0.42, 0.42, H)),
    turned('silver', [0, 17, 0], [[0, 1.2], [1, 2.2], [2.4, 1.1], [5, 0.9], [6, 1.9], [7.2, 1], [10, 0.3]]),
  ];
  for (let i = 0; i < 4; i++) {
    const a = armAt(i);
    const b = armAt(i + 1);
    const mid = (a + b) / 2;
    const of = (s) => pair(s);
    shapes.push(...[
      path('silver', [at(1.8, 7.6, a), at(5, 5.4, a), at(9, 5.6, a), at(12, 9, a), at(R, 14, a)], 0.8, 0.6, H), path('silver', [at(4.6, 5.4, a), at(4, 2.8, a), at(6, 2, a), at(6.8, 3.6, a)], 0.55, 0.4, H), path('silver', [at(9, 5.8, a), at(8.6, 9, a), at(10.2, 10, a)], 0.5, 0.36, H),
      turned('silver', at(R, 13.4, a), [[0, 0.8], [1.2, 1.2], [2, 2.7], [2.7, 2.9]]), turned('wax', at(R, 16.4, a), [[0, 1.5], [6.8, 1.35], [7.3, 1]]), path('wick', [at(R, 23.4, a), at(R, 24.6, a)], 0.34, 0.3, H),
      ell('glass', at(R, 11.6, a), [0.85, 1.9, 0.85], H),
      ...[0, 1].map((k) => { const t = a + 2 + k * 2.4 + hash3(i, k, 0, 63); const c = at(R, 0, a); const drop = (r, y) => [c[0] + sin(t) * r, y, c[2] + cos(t) * r]; return path('wax', [drop(1, 23.2), drop(1.5, 21.4), drop(1.7, 18.6 - hash3(i, k, 1, 63) * 2.2)], 0.55, 0.6, H); }),
    ].map(of));
    // A string of glass from each arm to the next: but not before her face.
    if (i === 3 || i === 0) continue;
    shapes.push(...[path('silver', [at(10.8, 7.8, a), at(10.4, 4.8, (a + mid) / 2), at(10.3, 3.9, mid), at(10.4, 4.8, (b + mid) / 2), at(10.8, 7.8, b)], 0.34, 0.34, H), ell('glass', at(10.3, 2.2, mid), [0.8, 1.9, 0.8], H), ell('glass', at(10.5, 3.6, (a + mid) / 2), [0.55, 1.1, 0.55], H), ell('glass', at(10.5, 3.6, (b + mid) / 2), [0.55, 1.1, 0.55], H)].map(of));
  }
  return carveEven({ K: 2.2, box: [-17, 17, -0.6, 28, -17, 17], shapes, core: SILVER[1], paint: plain });
};
/** A candle's flame, on its wick. */
const flame = () => carveEven({
  K: 2.6, box: [-2.2, 2.2, -1, 7.8, -2.2, 2.2], core: FLAME[2], shapes: [path('flame', [[0, 0.8, 0], [0, 2, 0], [0, 6.6, 0]], 1.4, 0.24, { hard: true, pow: 0.8 })],
  paint: (q) => (q.d > 0 ? 0 : FLAME[q.y < 0.5 ? 0 : q.y < 1.7 ? 1 : q.y < 3.6 ? 3 : 2]),
});

/* ------------------------------------------------------------ what hangs from it, done up in silk ------------------------------------------------------------ */

/** Whatever it was, it goes round and round it; and it hangs by a thread `long` over it. What still shows is painted by `bare`. */
const parcel = (long, shapes, box, bare = () => 0, step = 1.3) => carveForm({
  K: 2.4, box: [...box, -2.8, 2.8], core: LINEN[1], blend: 0.8, shapes: [path('thread', [[0, 0.4, 0], [0, -long - 0.8, 0]], 0.24, 0.24, H), ...shapes.map((s) => worked(s, (x, y, z) => (s.tag === 'silk' ? 0.16 * sin((y + x * 0.5 + z * 0.4) * (TAU / step)) : 0)))],
  paint: (q) => (q.d > 0 ? 0 : (q.tag !== 'silk' && q.tag !== 'thread' && bare(q)) || (q.tag === 'thread' ? LINEN[3] : fract((q.y + q.x * 0.5 + q.z * 0.4) / step) < 0.26 ? LINEN[1] : linen(q, 0.02))),
});
const HUNG = {
  book: (l) => parcel(l, [slab('silk', [0, -l - 4, 0], [2.8, 3.6, 1.2], 0.3, { rot: [0, 0, 0.2] }), slab('leaf', [2.4, -l - 6.4, 0], [1.6, 1.8, 0.9], 0.1, { rot: [0, 0, 0.2] }), slab('cover', [2.6, -l - 6.6, 0], [1.6, 1.8, 1.3], 0.1, { rot: [0, 0, 0.2], hard: true })], [-5, 6, -l - 10.4, 1], (q) => (q.tag === 'leaf' ? LINEN[4] : RED[2])),
  shoe: (l) => parcel(l, [path('silk', [[0, -l - 1, -0.4], [0, -l - 4.2, 0]], 1.5, 1.7), path('sole', [[0, -l - 5.6, -0.6], [0, -l - 7.4, 1.4], [0, -l - 9, 1.9]], 1.5, 0.8, H), path('sole', [[0, -l - 5.2, -1.6], [0, -l - 6.6, -2.2]], 0.7, 0.5, H)], [-3, 3, -l - 11, 1], (q) => (q.ny < -0.6 ? 0x3a1a10 : red(q, 0.04))),
  bottle: (l) => parcel(l, [turned('silk', [0, -l - 8.6, 0], [[0, 1.8], [0.6, 2.2], [5, 2.2], [6.4, 1.2]]), turned('glassy', [0, -l - 2.6, 0], [[0, 0.8], [1.8, 0.7], [2, 1], [2.6, 0.9]])], [-3, 3, -l - 9.6, 1], (q) => (q.y > -l - 1 ? RED[3] : q.nx > 0.3 ? 0x4c8a5c : 0x1c4a34)),
  bat: (l) => parcel(l, [ell('silk', [0, -l - 4, 0], [2, 3.4, 1.8]), path('foot', [[0.5, -l - 0.2, 0], [0.6, -l - 1.4, 0]], 0.4, 0.4, H), ell('fur', [0, -l - 7.6, 0.3], [1.5, 1.5, 1.4], H), pair(horn('fur', [0.9, -l - 8.6, 0.1], [0.5, -1, 0], 2.4, 0.8)), pair(ell('peep', [0.6, -l - 7.7, 1.6], 0.36, H))], [-3, 3, -l - 11.6, 1], (q) => (q.tag === 'peep' ? 0xf4e8a0 : q.nz > 0.5 ? 0x5c4a4e : 0x3a2c34)),
};

/* ------------------------------------------------------------ her legs ------------------------------------------------------------ */

const { upper: UPPER, lower: LOWER } = W.legs[0];
/** Lacquer over lacquer; a red garter, and lace from there down. */
const laced = (q, seam) => {
  const a = atan2(q.x, q.z) * 1.6;
  const [u, v] = [fract((q.y + seam) / 3.6 + a / 2.6), fract((q.y + seam) / 3.6 - a / 2.6)];
  return min(u, v) < 0.14 ? SILVER[q.ny > 0 || q.nz > 0.3 ? 2 : 1] : lacquer(q, 0.02);
};
const thigh = () => carveEven({
  K: 2.2, box: [-4, 4, -UPPER - 3, 3.4, -4.4, 4.8], blend: 0.8, core: LACQUER[0],
  shapes: [
    loft('lac', 'y', [[-UPPER, 0, 0, 1.6, 1.8, 1.7], [-UPPER * 0.8, 0, 0.2, 1.9, 2.3, 1.9], [-UPPER * 0.44, 0, 0.5, 2.3, 2.9, 2.2], [-3, 0, 0, 1.9, 2.2, 1.9], [1.4, 0, 0, 1.5, 1.6, 1.5]]), ell('lac', [0, -UPPER, 0], 2.1, H),
    hoop('silver', [0, -2.6, 0], 2.1, 0.55, 'y'),
    // The garter: a red band, a frill of linen on either side, a bow to the front.
    lathe('red', [0, -UPPER + 8.4, 0.3], [[0, 2.7], [1.9, 2.7]], 'y'), ...[-UPPER + 9, -UPPER + 6].map((y) => ({ tag: 'linen', hard: true, d: (x, yy, z) => { const a = atan2(x, z); return max(abs(yy - y - 0.4 * sin(a * 8)) - 0.34, hypot(x, z - 0.3) - 3.5, 1.6 - hypot(x, z - 0.3)); } })),
    pair(ell('red', [1.3, -UPPER + 7.4, 3.3], [1.3, 0.9, 0.6], H)), ell('gilt', [0, -UPPER + 7.4, 3.6], 0.6, H), horn('silver', [0, -UPPER + 0.6, 1.4], [0, 0.5, 1], 2.4, 0.7),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lac' && q.y < -UPPER + 6 ? laced(q, 0) : stuff(q)),
});
const shin = () => carveEven({
  K: 2.4, box: [-2.8, 2.8, -LOWER - 2, 2.6, -2.8, 3.4], blend: 0.6, core: LACQUER[0],
  shapes: [loft('lac', 'y', [[-LOWER, 0, 0, 1, 1.1, 1], [-LOWER * 0.7, 0, 0.1, 1.2, 1.4, 1.2], [-LOWER * 0.26, 0, 0.3, 1.6, 2, 1.5], [0.8, 0, 0, 1.3, 1.4, 1.3]]), hoop('silver', [0, -LOWER * 0.56, 0.1], 1.45, 0.45, 'y'), hoop('silver', [0, -LOWER + 1, 0], 1.2, 0.5, 'y')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'lac' ? laced(q, 1.3) : stuff(q)),
});
/** What she stands on: a needle of steel, with the knob of it at the top. */
const nail = () => carveEven({
  K: 2.8, box: [-1.9, 1.9, -W.sole, 1.9, -1.9, 1.9], core: SILVER[2], shapes: [ell('red', [0, 0, 0], 1.45, H), path('needle', [[0, 0, 0], [0, -W.sole + 0.3, 0]], 0.78, 0.26, H), hoop('gilt', [0, -1.5, 0], 0.8, 0.35, 'y')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'needle' ? SILVER[q.nz > 0.4 ? 5 : q.nz < -0.4 ? 2 : 4] : stuff(q, 0.06)),
});

/* ------------------------------------------------------------ what she has by her ------------------------------------------------------------ */

/** A book, open, hung by the top of its back; and one leaf of it, by the inner edge, lying to her right. */
const PAGE = [5.2, 7.2];
const written = (q) => { const [u, v] = [abs(q.x), q.y]; return u > 0.9 && u < PAGE[0] - 0.7 && abs(v) < PAGE[1] - 1 && fract(v / 1.3) < 0.36 && hash3(floor(u * 1.4), floor(v / 1.3), q.x > 0 ? 1 : 2, 71) > 0.24; };
const book = () => carveForm({
  K: 2.4, box: [-7, 7, -9, 9, -2.4, 2], core: LINEN[2],
  shapes: [pair(slab('cover', [3, 0, -0.9], [3, 7.9, 0.45], 0.2, { rot: [0, 0.12, 0] })), pair(slab('leaf', [2.8, 0, -0.1], [2.6, PAGE[1], 0.6], 0.2, { rot: [0, 0.12, 0] })), path('red', [[0.4, 7, 0.2], [0.6, -8.6, 0.6]], 0.3, 0.3, H), ell('gilt', [0, 0, -1.5], [0.9, 1.4, 0.5], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'leaf' ? (q.nz > 0.5 && written(q) ? 0x4a3c48 : LINEN[q.nz > 0.4 ? 4 : 2]) : q.tag === 'cover' ? (abs(q.y) > 6.8 || abs(abs(q.x) - 5.4) < 0.4 ? gilt(q) : toneAt([0x16242c, 0x223c48, 0x345a68, 0x5a8894], lit(q))) : stuff(q)),
});
const leaf = () => carveForm({
  K: 2.4, box: [-0.4, 6, -7.6, 7.6, -0.5, 0.5], core: LINEN[3], shapes: [slab('leaf', [2.7, 0, 0], [2.6, 7, 0.16], 0.05, H)],
  paint: (q) => (q.d > 0 ? 0 : written(q) ? 0x4a3c48 : LINEN[4]),
});
/** What she knits: a stocking, for somebody with a very thin leg. It hangs from its top. */
const knit = () => carveForm({
  K: 2.4, box: [-3, 3, -14, 0.6, -1.6, 4.6], core: LINEN[1], shapes: [path('wool', [[0, 0, 0], [0, -8, 0], [0, -11.4, 0.4], [0, -12.4, 3]], 1.7, 0.9, H), hoop('red', [0, -0.6, 0], 1.6, 0.5, 'y')],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'red' ? RED[3] : fract(q.y / 3.4) < 0.36 ? RED[fract(q.y * 1.2) < 0.4 ? 2 : 3] : LINEN[fract(q.y * 1.2) < 0.4 ? 2 : 4]),
});
/** The size of a button, and a light on it: one of her own, and what is left of her. Its body, and four of its legs. */
const CHILD = { high: 3.4 };
const child = () => carveEven({
  K: 2.8, box: [-4, 4, -3, 11, -7.4, 5], core: LACQUER[1], blend: 0.8,
  shapes: [ell('lac', [0, 0, 1], [2, 1.7, 2.2]), ell('lac', [0, 1.2, -3.4], [2.9, 2.6, 3.2]), pair(ell('eye', [0.95, 0.7, 3], 0.72, H)), pair(ell('eye', [1.9, 0.5, 2.2], 0.4, H)), turned('wax', [0, 3, -3.4], [[0, 1.6], [0.6, 1.1], [3.2, 1], [3.5, 0.8]]), hoop('red', [0, 1.2, -3.4], 2.9, 0.3, 'z'), path('flame', [[0, 6.6, -3.4], [0, 7.6, -3.4], [0, 10.4, -3.4]], 0.95, 0.2, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'flame' ? FLAME[q.y < 7.2 ? 1 : q.y < 8.6 ? 3 : 2] : stuff(q)),
});
const steps = (set) => () => carveForm({
  K: 2.8, box: [-11, 11, -4, 5, -10, 11], core: LACQUER[1],
  shapes: [0, 1, 2, 3].map((i) => { const s = (i + set) % 2 ? 1 : -1; const [a, r] = [[0.5, 9], [1.2, 8.6], [1.9, 8.6], [2.6, 9.2]][i]; const p = (d, y) => [s * sin(a) * d, y, 1 + cos(a) * d]; return path('lac', [p(1.4, 0), p(r * 0.52, 3.6), p(r, -CHILD.high + 0.3)], 0.52, 0.3, H); }),
  paint: (q) => (q.d > 0 ? 0 : q.y < -1.4 ? SILVER[3] : lacquer(q, 0.06)),
});
export const CHILD_HIGH = CHILD.high;

/** A length of her silk, one unit of it, hanging down. */
const strand = () => carveForm({ K: 3, box: [-0.6, 0.6, -1.2, 0.2, -0.6, 0.6], core: LINEN[4], shapes: [slab('silk', [0, -0.5, 0], [0.24, 0.5, 0.24], 0, H)], paint: (q) => (q.d > 0 ? 0 : 0xf4f0f4 | GLOW) });

let made = null;
export const veshkaraForm = () => (made ||= joinForms([], U, [
  ['body', body], ['ruff', ruff], ['back', back], ['crown', crown], ['flame', flame], ['eye', eye], ['lid', lid], ['glasses', glasses],
  ['jawL', jaw, { twin: 'jawR' }], ['fangL', fang, { twin: 'fangR' }], ['palpL', palp, { twin: 'palpR' }], ['gloveL', glove, { twin: 'gloveR' }],
  ...W.hung.map(([, k, long]) => [k, () => HUNG[k](long)]),
  ['thigh', thigh], ['shin', shin], ['nail', nail],
  ['read', book], ['leaf', leaf], ['knit', knit], ['child', child], ['stepsA', steps(0)], ['stepsB', steps(1)], ['strand', strand],
]));
