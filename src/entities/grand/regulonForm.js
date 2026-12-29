import { fur } from '../coat.js';
import { carveEven, carveForm, clamp01, ell, hoop, horn, joinForms, lathe, loft, pair, path, slab, toneAt, vnoise } from '../giantForm.js';
import { cut, lit } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { STEEL, fract, helix, wheel } from './clockPaint.js';

/**
 * Regulon, the Clockwork Lion, carved in pieces. +z is the way he faces, +y up, x > 0 his left; one unit is 0.05 m at his own size, and the game
 * draws him larger (GRAND_BOSSES). All of him is carved where he stands, his legs too, and every piece hangs from the joint named for it in REGULON;
 * a quill of his mane is carved by itself, rooted at its origin and pointing along -z, and drawn a hundred times over (src/entities/quills.js).
 *
 * He is a king's toy the height of a gate: a hide of tawny plush, piped with gold along the seams, gone bald where he has been stroked and off the right
 * foreleg altogether, so that the brass of him shows. There is a porthole in either side of him with his wheels going round in it, a key in his
 * back to wind him by, and on a scarlet collar the clock he was to roar the hours by, with both hands stuck at the ninth. The spring that broke has
 * come out through his left haunch. His mane is quills, gold round the face and copper behind, and the star of his name is on his brow.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;
const TAU = PI * 2;
export const REGULON_U = 0.05;

export const REGULON = {
  body: [0, 33, 8], rump: [0, 34, -10], neck: [0, 39, 17], head: [0, 44.6, 25], jaw: [0, 40.2, 29.6], ear: [6, 52, 25.6], lid: [0, 47.6, 33.4],
  blade: [8.2, 40, 13], arm: [9.6, 31, 13.6], fore: [10.4, 18.6, 9.4], paw: [10.2, 4.4, 13], claws: [10.2, 3, 19],
  thigh: [8.6, 34, -17.4], shank: [10.2, 23, -11.8], hock: [10.2, 12, -22], toes: [10.2, 3.6, -18.4],
  key: [0, 45, -3.4], coil: [7.4, 41, -16], dial: [0, 30.6, 26.8], hands: [0, 23.6, 28],
  tail: [[0, 38.8, -29.6], [0, 37.2, -36], [0, 32.4, -41.4], [0, 25.4, -44]], bob: [0, 11, -44.6],
  /** The porthole: its middle, how far across, and how deep the works lie in it. */
  window: { y: 33.6, z: -3.4, r: 6.2, deep: 3.2 },
  /** The train in it: where each wheel is, how large, how many teeth. Each turns the next. */
  train: [[35.4, -5.4, 3.7, 16], [31.7, -0.7, 2.7, 12], [37.8, 0.3, 2.1, 9]],
  /** How high the joint of a forepaw is, and of a hind one's toes. */
  sole: 4.4, pad: 3.6,
};
const V = REGULON;
const WIN = V.window;

/* ------------------------------------------------------------ what he is made of ------------------------------------------------------------ */

const PLUSH = [0x280e02, 0x441a04, 0x662a06, 0x8a3f09, 0xa65410, 0xbe7024];
const DARK = [0x180803, 0x2c1004, 0x461a05, 0x632a08, 0x803a0e, 0x9a4e1a];
const PALE = [0x6e4e2c, 0x9a7446, 0xc09a66, 0xd8b888, 0xeed6ae];
const WEAVE = [0x4c3a20, 0x6c5430, 0x8a7044];
const GILT = [0x1e0e00, 0x432404, 0x7a4a04, 0xb47404, 0xdc9c0a, 0xfccc3a];
const IRON = [0x0b0a0c, 0x17161a, 0x26252c, 0x3a3a44, 0x56566a];
const COPPER = [0x200502, 0x440d04, 0x701c06, 0x9c300a, 0xc44c14];
const NIGHT = [0x03051a, 0x060a30, 0x0a144c, 0x11226c, 0x24429c];
const SCARLET = [0x2c0408, 0x54080e, 0x861016, 0xae1c1e, 0xcc3a30];
const IVORY = [0x8a7048, 0xb89c68, 0xdcc490, 0xf0e2b8];
const MOUTH = [0x240806, 0x48120c, 0x7a2616];
const STAR = [0x86b4ff, 0xc8e0ff, 0xffffff].map((c) => c | GLOW);

const cast = (ramp, q, more = 0) => toneAt(ramp, lit(q, more, { base: 0.46, top: 0.36, front: 0.1, fold: 0.38, mottle: 0.12, size: 3 }));
const gilt = (q, more = 0) => cast(GILT, q, more);
const iron = (q, more = 0) => cast(IRON, q, more);
const steel = (q, more = 0) => cast(STEEL, q, more);
const copper = (q, more = 0) => cast(COPPER, q, more);
const enamel = (q, more = 0) => toneAt(NIGHT, lit(q, more, { base: 0.4, top: 0.3, front: 0.12, fold: 0.3, mottle: 0.05, size: 6 }));
/** Light by how hot it is: 0 a coal, 1 white. */
const fire = (h) => (h > 0.86 ? 0xfff0b8 : h > 0.64 ? 0xffce58 : h > 0.42 ? 0xff9a28 : h > 0.2 ? 0xe85c14 : 0xa03008) | GLOW;
const stuff = (q) => {
  switch (q.tag) {
    case 'steel': return steel(q, 0.04);
    case 'iron': return iron(q);
    case 'copper': return copper(q);
    case 'claw': return toneAt(STEEL, clamp01(0.36 + q.shape.along(q.x, q.y, q.z) * 0.6));
    case 'tooth': return toneAt(IVORY, clamp01(0.36 + q.shape.along(q.x, q.y, q.z) * 0.62));
    case 'blued': return enamel(q, 0.22);
    case 'star': return STAR[q.crease > 0.4 ? 0 : q.ny > 0.2 ? 2 : 1];
    default: return gilt(q, 0.05);
  }
};
const solid = (paint) => (q) => (q.d > 0 ? 0 : paint(q));
const plain = solid(stuff);

/**
 * His plush: `run` how far back along the lie of it a point is and `round` how far across, in units. Where he has been stroked for nine hundred years
 * it is gone, and there is the weave; `worn` is how readily.
 */
function plush(q, run, round, { ramp = PLUSH, worn = 0, size = 2.2, lip = 0.34, more = 0 } = {}) {
  if (worn) {
    const bald = vnoise(q.x / 3.6, q.y / 3.6, q.z / 4.4, 77) + worn - 0.98;
    if (bald > 0) return q.d > 0 ? 0 : bald < 0.03 ? DARK[1] : WEAVE[((floor(run / 0.6) + floor(round / 0.6)) & 1) + (q.ny > 0.2 ? 1 : 0)];
  }
  return fur(q, run, round, { ramp, size, wide: 1.05, lip, more, seed: 5, tip: 0.13, light: { base: 0.5, top: 0.3, fold: 0.3, mottle: 0.14, size: 4 } });
}
/** One of the seams of him, `u` from the middle of it: a gold cord, twisted. */
const cord = (q, u, run) => (abs(u) > 0.55 || q.d > 0.62 ? 0 : gilt(q, fract((run + u * 0.8) / 1.5) < 0.4 ? -0.16 : 0.14));

/* ------------------------------------------------------------ the trunk of him ------------------------------------------------------------ */

const TRUNK = loft('hide', 'z', [
  [1.2, 0, 34, 10.2, 9.8, 10.2], [5, 0, 34, 11.2, 11.2, 11.6], [10, 0, 34, 11.4, 12.2, 12.8], [15, 0, 34, 10.6, 12, 12.8], [19.5, 0, 34.4, 8.8, 10, 11], [23.6, 0, 35.2, 5.6, 6.8, 7.6],
]);
const winR = (y, z) => hypot(y - WIN.y, z - WIN.z);
const holed = (s) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), min(WIN.r - winR(y, z), abs(x) - WIN.deep)) });
/** The collar: how far a point is before or behind the middle of it, down from the withers to the breast. */
const COLLAR = [0, 12 / 25.06, 22 / 25.06];
const collar = (y, z) => (y - 36.4) * COLLAR[1] + (z - 19) * COLLAR[2];
const round = (x, y) => atan2(abs(x), y - 34);

const trunk = () => carveEven({
  K: 1.75, pivot: V.body, box: [-14, 14, 19, 51, -13, 28], blend: 1.6, shell: 1.1, core: DARK[0],
  shapes: [
    holed(TRUNK), ell('hide', [0, 33.2, 18.6], [8.4, 8.8, 7.8]),
    // Between his ribs and his haunches there is no plush, only the drum of his works; and on that what the key goes into.
    { ...holed(lathe('drum', [0, 33.6, -12], [[0, 8.4], [2, 9.4], [8, 10], [13, 9.6], [15, 9]], 'z')), hard: true },
    lathe('socket', [0, 47.2, V.key[2]], [[0, 2.2], [1.2, 2.6], [1.3, 4.2], [4.6, 5]], 'y'),
    pair(hoop('rim', [9.6, WIN.y, WIN.z], WIN.r + 0.7, 1.35, 'x', { h: 1.35 })),
    // The hinge of the glass, and the catch of it.
    pair(slab('rim', [10.4, WIN.y, WIN.z + WIN.r + 1.8], [1.2, 1.9, 1.1], 0.5)), pair(ell('ball', [10.6, WIN.y, WIN.z - WIN.r - 1.9], 1.35, { hard: true })),
  ],
  paint(q) {
    const { x, y, z, d, tag } = q;
    const a = abs(x);
    if (tag === 'socket' || tag === 'ball') return d > 0 ? 0 : gilt(q, y > 45.9 ? 0.16 : 0);
    if (tag === 'rim') {
      const w = atan2(z - WIN.z, y - WIN.y);
      return d > 0 ? 0 : q.nx > 0.5 && fract((w / TAU) * 8) < 0.26 ? STEEL[4] : gilt(q, 0.06);
    }
    const r = winR(y, z);
    if (r < WIN.r + 0.4 && a < 9) {
      if (d > 0) return 0;
      // Down the hole: rings of brass, and the light at the bottom of it.
      if (a < WIN.deep + 0.9 && r < WIN.r) return fire(1.04 - r / 9 + (vnoise(y * 0.5, z * 0.5, 1, 3) - 0.5) * 0.24);
      return fract(a / 1.7) < 0.34 ? GILT[1] : GILT[a < 5 ? 2 : 3];
    }
    if (tag === 'drum') {
      const rib = fract((z + 0.5) / 3.3);
      if (rib < 0.3) return d > 0.5 ? 0 : gilt(q, 0.12);
      return d > 0 ? 0 : rib < 0.42 || rib > 0.92 ? IRON[0] : fract((atan2(x, y - 33.6) * 9.6) / 2.6) < 0.2 ? copper(q, 0.16) : iron(q, 0.1);
    }
    const w = round(x, y);
    // The hem of his hide, over the works.
    if (z < 2.6) return d > 0.7 ? 0 : z < 1.4 ? gilt(q, 0.14) : DARK[1];
    const c = collar(y, z);
    if (abs(c) < 2.5) {
      if (d > (abs(c) > 1.7 ? 1.05 : 0.7)) return 0;
      if (abs(c) > 1.7) return gilt(q, 0.1);
      return hypot((fract((w * 11) / 5.4) - 0.5) * 5.4, c) < 0.9 ? GILT[4] : toneAt(SCARLET, lit(q, 0, { base: 0.5, top: 0.3, mottle: 0.12 }));
    }
    if (w < 0.09 || w > PI - 0.07) return cord(q, w < 1 ? a : a * 0.8, z);
    const belly = w > 2.2 + (vnoise(z * 0.3, a, 3, 5) - 0.5) * 0.3 - (z > 19 ? 0.5 : 0);
    return plush(q, 40 - z + (y < 30 ? (30 - y) * 0.3 : 0), w * 11, { ramp: belly ? PALE : PLUSH, worn: w < 0.8 ? 0.24 : 0.12, more: w < 0.6 ? -0.08 : 0 });
  },
});

const RUMP = loft('hide', 'z', [
  [-31, 0, 38, 2.4, 2.8, 3.2], [-28.4, 0, 37, 6.2, 6, 7], [-24, 0, 35.8, 8.8, 8.2, 9.8], [-18, 0, 34.8, 10, 9.2, 10.4], [-12.6, 0, 34, 9.8, 9.6, 10], [-9.6, 0, 33.8, 9, 9, 9.2],
]);
/** The patch somebody put on him: a bit of night sky, sewn with cream thread. [z, y] of its middle, on his right side. */
const PATCH = [-21.4, 41.4];
const rump = () => carveForm({
  K: 1.75, pivot: V.rump, box: [-12, 12, 22, 47, -33, -8], blend: 1.4, shell: 0.8, core: DARK[0],
  shapes: [RUMP, hoop('lip', [V.coil[0], V.coil[1] - 0.4, V.coil[2]], 2.3, 0.8, 'y', { hard: true })],
  paint(q) {
    const { x, y, z, d, tag } = q;
    if (tag === 'lip') return d > 0 ? 0 : DARK[1];
    const w = atan2(abs(x), y - 34.6);
    if (z > -11.2) return d > 0.7 ? 0 : z > -10.2 ? gilt(q, 0.14) : DARK[1];
    // The slit the spring came out of.
    if (hypot(x - V.coil[0], (z - V.coil[2]) * 0.7) < 2 && y > 38) return d > -0.6 ? 0 : IRON[0];
    const [u, v] = [z - PATCH[0], (w - 0.72) * 9];
    if (x < 0 && max(abs(u), abs(v)) < 3.6) {
      if (max(abs(u), abs(v)) > 2.9) return d > 0.5 ? 0 : fract((abs(u) > abs(v) ? v : u) / 1.5) < 0.5 ? PALE[4] : NIGHT[1];
      return d > 0.3 ? 0 : min(abs(u), abs(v)) < 0.35 && max(abs(u), abs(v)) < 1.7 ? PALE[4] : NIGHT[2];
    }
    if (abs(x) < 0.9 && w < 1) return cord(q, x, z);
    if (w > 0.35 && w < 2.5) { const s = cord(q, z + 25.4 - (y - 35) * 0.2, y); if (s) return s; }
    const under = w > 2.1 || z < -28.6 + (34 - y) * 0.3;
    return plush(q, 40 - z, w * 10, { ramp: under ? PALE : PLUSH, worn: 0.16, more: w < 0.6 ? -0.08 : 0 });
  },
});

/** The spring that broke. */
const coil = () => {
  const [x, y, z] = V.coil;
  return carveForm({
    K: 2.2, pivot: V.coil, box: [x - 5, x + 13, y - 3, y + 18, z - 9, z + 5],
    shapes: [helix('blued', [x, y - 1, z], [x + 4.4, y + 10.6, z - 2.6], 1.9, 0.62, 4.2), path('blued', [[x + 5, y + 10.6, z - 0.8], [x + 8.6, y + 13, z - 2], [x + 9, y + 15.2, z - 4.6]], 0.6, 0.3, { hard: true })],
    paint: plain,
  });
};

/** What he is wound by. */
const key = () => {
  const [, y, z] = V.key;
  return carveEven({
    K: 2.1, pivot: V.key, box: [-10, 10, y - 1, y + 17, z - 3, z + 3],
    shapes: [
      lathe('steel', [0, y + 9, z], [[0, 1.3], [9, 1.3]], 'y'), lathe('brass', [0, y + 9.6, z], [[0, 1.5], [0.8, 2.1], [2, 2.1], [2.8, 1.5]], 'y'),
      pair(hoop('brass', [4.6, y + 11.6, z], 3, 1.25, 'z', { h: 1.1 })), slab('brass', [0, y + 10.6, z], [2.2, 1.2, 1.1], 0.6), ell('brass', [0, y + 12.6, z], [1.5, 1.5, 1.3], { hard: true }),
    ],
    paint: plain,
  });
};

/* ------------------------------------------------------------ the clock on his breast ------------------------------------------------------------ */

const DIAL = V.hands[1];
/** How many strokes there are to each hour: enough of them to be told from one another across a hall. */
const STROKES = [3, 1, 2, 3, 2, 1, 2, 3, 3, 2, 1, 2];
const dial = () => carveForm({
  K: 2.6, pivot: V.dial, box: [-7.4, 7.4, DIAL - 7.6, V.dial[1] + 1.6, V.dial[2] - 1.6, V.dial[2] + 2.4],
  shapes: [
    lathe('face', [0, DIAL, V.dial[2] - 1], [[0, 5], [0.5, 6.4], [1.9, 6.4], [2.4, 5.8]], 'z'), hoop('brass', [0, DIAL, V.dial[2] + 1], 6, 0.85, 'z'),
    path('brass', [[-1.2, DIAL + 6.6, V.dial[2] + 0.3], [0, DIAL + 7.8, V.dial[2] + 0.3], [1.2, DIAL + 6.6, V.dial[2] + 0.3]], 0.7, 0.7, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag !== 'face' || q.nz < 0.4) return gilt(q, 0.05);
    const [x, y] = [q.x, q.y - DIAL];
    const r = hypot(x, y);
    if (r > 5) return gilt(q, 0.1);
    if (r < 1.5) return NIGHT[2];
    const a = fract(atan2(x, y) / TAU + 1) * 12;
    const h = floor(a + 0.5) % 12;
    const off = (a - floor(a + 0.5)) * (TAU / 12) * r;
    const n = STROKES[h];
    if (r > 2.9 && r < 4.7 && abs(off) < n * 0.42) {
      const on = n === 1 || fract((off + n * 0.42) / 0.84) < 0.62;
      if (h === 9) return fire(on ? 0.9 : 0.3);
      if (on) return NIGHT[1];
    }
    return toneAt(IVORY, lit(q, 0.1, { base: 0.62, top: 0.1, mottle: 0.2, size: 3 }));
  },
});
const hand = (long, wide) => () => carveEven({
  K: 3.2, box: [-1.6, 1.6, -1.8, long + 1, -0.4, 0.8],
  shapes: [slab('blued', [0, long / 2 - 0.4, 0.2], [wide, long / 2, 0.32], 0.1), ell('blued', [0, long - 1.3, 0.2], [wide + 0.5, 1.1, 0.34], { hard: true }), ell('brass', [0, 0, 0.3], [0.8, 0.8, 0.5], { hard: true })],
  paint: solid((q) => (q.tag === 'blued' ? NIGHT[0] : GILT[4])),
});

/* ------------------------------------------------------------ neck and head ------------------------------------------------------------ */

const neck = () => carveEven({
  K: 1.6, pivot: V.neck, box: [-10, 10, 27, 53, 9, 31], blend: 1.2, shell: 0.4, core: DARK[0],
  shapes: [path('hide', [[0, 37.6, 14], [0, 41, 19.4], [0, 44.4, 26]], 8.4, 6.8)],
  paint: (q) => plush(q, 40 - q.z, atan2(q.x, q.y - 40) * 8, { ramp: DARK, size: 2.6, more: -0.1 }),
});

const EYE = [3.6, 47.6, 33.4];
const head = () => {
  const [ex, ey, ez] = EYE;
  return carveEven({
    K: 2.5, pivot: V.head, box: [-10, 10, 35, 58, 20, 45], blend: 1.3, shell: 0.32, core: DARK[0],
    shapes: [
      ell('hide', [0, 46.6, 28.8], [7.4, 6.6, 6.8]), pair(ell('hide', [4.7, 43, 30.4], [3.7, 4.4, 4.6])),
      path('bridge', [[0, 49.4, 32.6], [0, 47.8, 37.2], [0, 45.9, 40.6]], 2.7, 2.15),
      ell('muzzle', [0, 42.9, 38.2], [4.3, 3.1, 4.3]), pair(ell('muzzle', [2.3, 42.3, 40.4], [2.65, 2.45, 2.4])),
      ell('nose', [0, 45.6, 42.4], [2.3, 1.45, 1.25], { hard: true }),
      // What he looks out of, and the brow over it.
      pair(ell('eye', EYE, 1.95, { hard: true })), pair(path('brow', [[0.9, 49.9, 35.6], [3.5, 50.5, 34.8], [6.4, 49.2, 31.2]], 1.25, 0.9)),
      pair(path('rim', [[1.7, 46.2, 35.3], [3.7, 45.4, 35.2], [5.9, 46.7, 33.2]], 0.55, 0.45, { hard: true })),
      // The star of his name, on a band across his brow.
      pair(path('brass', [[0, 53, 32.2], [4, 52.4, 31], [7, 50.4, 27.8]], 0.95, 0.8, { hard: true })), pair(horn('brass', [3.4, 53, 31.2], [0.3, 1, 0.1], 2.8, 0.8)),
      ell('star', [0, 54.4, 32.6], [1.5, 2.7, 0.95], { hard: true }), pair(ell('star', [1.6, 53.9, 32.4], [1.4, 0.75, 0.7], { hard: true })),
      // The hinge of his jaw.
      pair(lathe('hinge', [6.3, V.jaw[1], V.jaw[2]], [[0, 2.3], [1.7, 2.3], [1.8, 1.2], [2.6, 1.1]], 'x')),
      pair(path('tooth', [[2.7, 41.2, 41], [2.9, 38.6, 41.6], [2.7, 35.8, 41.1]], 1.05, 0.25, { hard: true })),
      ...[0.55, 1.6].map((x) => pair(path('tooth', [[x, 40.6, 42.2], [x, 39, 42.3]], 0.5, 0.36, { hard: true }))),
      ...[38.4, 36.4, 34.6].map((z) => pair(path('tooth', [[3.2, 41, z], [3.3, 38.9, z]], 0.78, 0.3, { hard: true }))),
      ...[0, 1, 2].map((i) => pair(path('wire', [[3.6, 42 + i * 0.9, 41], [7, 41.6 + i * 1.7, 41.4 - i * 0.6], [10, 40 + i * 2.6, 39.4 - i]], 0.3, 0.24, { hard: true }))),
    ],
    paint(q) {
      const { x, y, z, d, tag } = q;
      const a = abs(x);
      if (tag === 'eye') {
        if (d > 0) return 0;
        const u = hypot(a - ex + 0.35, (y - ey) * 0.95);
        return z < ez + 0.6 ? IRON[0] : u < 0.62 ? 0x140a04 : u < 1.05 ? 0xffe27a | GLOW : 0xf89a1c | GLOW;
      }
      if (tag === 'nose') return d > 0 ? 0 : z > 42.6 && hypot(a - 1.1, (y - 45.3) * 1.2) < 0.55 ? 0x080405 : toneAt(MOUTH, lit(q, y > 46.2 ? 0.2 : -0.1));
      if (tag === 'hinge') return d > 0 ? 0 : hypot(y - V.jaw[1], z - V.jaw[2]) < 1.2 ? STEEL[4] : gilt(q, 0.05);
      if (tag === 'brass' || tag === 'star' || tag === 'tooth') return plain(q);
      if (tag === 'rim') return d > 0 ? 0 : DARK[1];
      if (tag === 'wire') return d > 0 ? 0 : GILT[4];
      // The roof of his mouth is lit from inside.
      if (q.ny < -0.5 && y < 42 && a < 3.4 && z > 27) return d > 0 ? 0 : z < 37 ? fire(0.94 - (z - 27) * 0.05) : MOUTH[1];
      if (tag === 'muzzle') {
        if (a < 0.34 && z > 40.4 && y < 44.6) return d > 0 ? 0 : DARK[0];
        if (a > 2 && z < 42 && hypot((fract((y - 41) / 1.2) - 0.5) * 1.2, (fract(z / 1.6) - 0.5) * 1.6) < 0.34 && q.nx > 0.4) return d > 0 ? 0 : DARK[2];
        return plush(q, 50 - z, atan2(a, y - 42) * 4, { ramp: PALE, size: 1.5, lip: 0.2 });
      }
      if (tag === 'bridge' && a < 0.5 && z > 33) return cord(q, a * 1.1, z) || plush(q, 50 - z, a, { size: 1.5, lip: 0.2 });
      const pale = y < 41.4 - (z - 30) * 0.2;
      return plush(q, 50 - z + a * 0.5, atan2(a, y - 45) * 6, { ramp: pale ? PALE : z < 26.4 ? DARK : PLUSH, size: 1.6, lip: 0.24, worn: tag === 'bridge' ? 0.24 : 0, more: tag === 'brow' ? -0.12 : 0.02 });
    },
  });
};
/** Both of his eyelids, turning together about the line through his eyes. */
const lids = () => carveEven({
  K: 2.8, pivot: V.lid, box: [-6.6, 6.6, V.lid[1] - 0.6, V.lid[1] + 2.8, V.lid[2] - 2.8, V.lid[2] + 2.8],
  shapes: [pair(cut(ell('lid', EYE, 2.4, { hard: true }), (x, y) => V.lid[1] - 0.2 - y))],
  paint: solid((q) => (q.y < V.lid[1] + 0.35 ? GILT[4] : toneAt(PLUSH, lit(q, -0.06)))),
});
const jaw = () => {
  const [, y, z] = V.jaw;
  return carveEven({
    K: 2.5, pivot: V.jaw, box: [-8.4, 8.4, 27.6, 43.6, 26, 44], blend: 1, shell: 0.28, core: DARK[0],
    shapes: [
      loft('chin', 'z', [[30.6, 0, 38.6, 4, 1.4, 2.6], [34, 0, 37.9, 3.9, 1.3, 2.9], [38, 0, 37.7, 3.4, 1.2, 2.9], [41, 0, 37.8, 2.3, 1.1, 2.3]]),
      pair(path('brass', [[6.2, y, z], [5, 38.6, 33.4], [3.7, 37.6, 37.4]], 1.35, 0.8, { hard: true })),
      path('tongue', [[0, 38.8, 31], [0, 39.3, 35], [0, 39, 39.6]], 1.7, 1.2, { flat: 1.3, hard: true }),
      pair(path('tooth', [[2, 38.2, 40.8], [2.15, 40.4, 41.3], [2, 42.2, 41]], 0.8, 0.22, { hard: true })),
      ...[38, 36, 34].map((k) => pair(path('tooth', [[2.9, 38.4, k], [2.95, 40.2, k]], 0.7, 0.28, { hard: true }))),
      ...[[0, 39.6, 7.4], [1.5, 38.6, 6.2], [2.6, 36.4, 5]].map(([x, k, long]) => pair(path('beard', [[x, 36, k], [x * 1.15, 36 - long * 0.5, k + 0.6], [x * 0.9, 36 - long, k - 0.6]], 1.35, 0.3, { hard: true }))),
    ],
    paint(q) {
      const { x, d, tag } = q;
      if (tag === 'brass' || tag === 'tooth') return plain(q);
      if (tag === 'tongue') return d > 0 ? 0 : abs(x) < 0.3 ? COPPER[0] : copper(q, 0.1);
      if (tag === 'beard') return d > 0 ? 0 : toneAt(q.shape.along(x, q.y, q.z) > 0.55 ? PLUSH : DARK, lit(q, 0.06));
      if (q.ny > 0.5 && q.y > 38) return d > 0 ? 0 : q.z < 36.5 ? fire(0.9 - (q.z - 30) * 0.07) : MOUTH[1];
      return plush(q, 50 - q.z, atan2(x, 38 - q.y) * 4, { ramp: PALE, size: 1.5, lip: 0.2 });
    },
  });
};
const ear = () => {
  const [x, y, z] = V.ear;
  return carveForm({
    K: 2.5, pivot: V.ear, box: [x - 3.6, x + 4.4, y - 1.6, y + 6, z - 2.2, z + 2.2], shell: 0.24, core: DARK[0],
    shapes: [ell('hide', [x + 0.5, y + 2, z], [3, 3.3, 1.15], { rot: [-0.1, 0.35, -0.3], hard: true })],
    paint(q) {
      const r = hypot((q.x - x - 0.5) / 3, (q.y - y - 2) / 3.3);
      if (q.nz > 0.2 && r < 0.62) return q.d > 0 ? 0 : toneAt(PALE, lit(q, -0.3 + r * 0.3));
      return r > 0.84 && q.nz > -0.2 ? (q.d > 0 ? 0 : gilt(q, 0.08)) : plush(q, 40 - q.y, q.x, { ramp: DARK, size: 1.4, lip: 0.22 });
    },
  });
};

/* ------------------------------------------------------------ the mane ------------------------------------------------------------ */

/** How long a quill is, from its root. */
export const QUILL = 12.4;
const quill = (ramp, tip) => () => carveForm({
  K: 2, box: [-2, 4, -2, 2, -QUILL - 1, 2.6], core: ramp[1],
  shapes: [{ ...path('quill', [[0, 0, 2], [-0.3, 0, -QUILL * 0.36], [0.4, 0, -QUILL * 0.7], [2.4, 0, -QUILL]], 1, 0.16, { hard: true }), d: blade }],
  paint(q) {
    if (q.d > 0) return 0;
    const t = clamp01((1.4 - q.z) / (QUILL + 1.4));
    // The rib down the middle of it, and the light along its edges.
    if (abs(q.y) < 0.42) return t > 0.82 ? tip : ramp[t < 0.3 ? 1 : 3];
    return t > 0.86 ? tip : ramp[min(4, floor(1 + t * 3.4 + (q.y > 0 ? 0.7 : 0)))];
  },
});
/** A blade as wide as three fingers and hardly as thick as one, bending back towards its point. */
function blade(x, y, z) {
  const t = clamp01((2 - z) / (QUILL + 2));
  const bow = -0.5 * sin(t * PI) + 2.6 * t ** 3;
  const wide = 1.62 * (t < 0.24 ? 0.5 + t * 2.1 : 1 - ((t - 0.24) / 0.76) ** 2.2) + 0.14;
  const thick = 0.62 * (1 - t * 0.6);
  return max(hypot(max(0, abs(y) - wide * 0.5), max(0, abs(x - bow) - thick * 0.3)) - min(wide, thick) * 0.62, abs(y) - wide, z - 2, -QUILL - z);
}
/**
 * The rows of it, from the face back: what each hangs on, the middle of its ring, how far out from that it stands, how many quills, how long, how
 * far back they lean, and which kind. `turn` puts one row's between the last one's.
 */
export const MANE = [
  { on: 'head', at: [0, 45.4, 26.6], out: [7, 6.8], n: 23, size: 0.84, lean: 0.3, gold: true, turn: 0 },
  { on: 'head', at: [0, 45, 24], out: [7, 7], n: 23, size: 1.12, lean: 0.52, gold: true, turn: 0.5 },
  { on: 'neck', at: [0, 43.2, 21.4], out: [7.4, 7.6], n: 25, size: 1.34, lean: 0.74, gold: false, turn: 0 },
  { on: 'neck', at: [0, 41.4, 18.6], out: [8, 8.2], n: 25, size: 1.44, lean: 0.96, gold: false, turn: 0.5 },
  { on: 'neck', at: [0, 39.6, 15.6], out: [8.4, 8.6], n: 22, size: 1.34, lean: 1.16, gold: false, turn: 0 },
];

/* ------------------------------------------------------------ his legs ------------------------------------------------------------ */

/** A rosette of enamel let into the plush: a star of eight points, gold on blue. `c` its middle. */
const rosette = (c, r) => ({ ...ell('rosette', c, [1.7, r, r], { hard: true }), c, r });
const rosy = (q) => {
  if (q.d > 0) return 0;
  const [v, w] = [q.y - q.shape.c[1], q.z - q.shape.c[2]];
  const r = hypot(v, w) / q.shape.r;
  if (r > 0.8) return gilt(q, 0.08);
  return r < 0.16 + 0.56 * abs(cos(atan2(w, v) * 4)) ** 3 ? gilt(q, r < 0.2 ? 0.3 : 0.12) : enamel(q);
};
const limb = (pivot, box, shapes, paint, K = 1.8) => () => carveForm({ K, pivot, box, shapes, blend: 1.6, shell: 0.4, core: DARK[0], paint });
const leg = (q, o = {}) => (['brass', 'steel', 'iron', 'copper', 'claw', 'blued'].includes(q.tag) ? plain(q) : q.tag === 'rosette' ? rosy(q) : plush(q, 60 - q.y, atan2(q.x - 10, q.z - (o.z ?? 12)) * 4.4, o));

const shoulder = limb(V.blade, [2, 16, 26, 49, 2, 22], [
  ell('hide', [8.6, 38, 12.2], [4, 9.6, 7.4], { rot: [-0.16, 0, 0.12] }), ell('hide', [9.6, 33, 13.4], [4.4, 6.6, 6.6]), rosette([13, 36, 12.8], 5),
], (q) => leg(q, { worn: 0.06 }));
const upper = limb(V.arm, [3, 17, 13.6, 38, 2, 21], [
  path('hide', [[9.4, 32, 13.4], [10, 25, 12.2], [10.4, 18.4, 10]], 5.4, 3.9), ell('hide', [10.5, 18.2, 8], [2.8, 3, 2.7]),
  path('brass', [[10.4, 16, 9.6], [10.4, 20, 9.4]], 2.2, 2.2, { hard: true }),
], (q) => (q.tag === 'hide' && q.y < 16.6 ? (q.d > 0.5 ? 0 : gilt(q, 0.1)) : leg(q, { worn: 0.08 })));
const forearm = limb(V.fore, [4, 17, 2, 23, 3, 19], [
  path('hide', [[10.4, 18, 9.8], [10.4, 11.4, 11.4], [10.2, 5, 12.8]], 3.7, 2.9), hoop('brass', [10.3, 8.6, 12.2], 3, 0.75, 'y', { h: 1.2 }),
], (q) => leg(q, { worn: 0.12 }));
/** The one with nothing on it: two brass bones, a spring round a ram between them, and the rags of the hide at the elbow. */
const bare = limb([-V.fore[0], ...V.fore.slice(1)], [-17, -4, 2, 23, 3, 19], [
  ell('steel', [-10.4, 18.6, 9.4], [2.9, 2.7, 2.9], { hard: true }), ell('steel', [-10.2, 5.4, 12.6], [2.6, 2.2, 2.6], { hard: true }),
  path('brass', [[-8.4, 17.8, 9.8], [-8, 11.6, 11.6], [-8.4, 5.6, 12.8]], 1.15, 1, { hard: true }), path('brass', [[-12.4, 17.8, 9.8], [-12.6, 11.6, 11.6], [-12, 5.6, 12.8]], 1.15, 1, { hard: true }),
  path('iron', [[-10.4, 17, 9.8], [-10.2, 6, 12.6]], 0.85, 0.85, { hard: true }), helix('copper', [-10.4, 15.6, 10.4], [-10.2, 7.4, 12.2], 1.7, 0.5, 4),
  hoop('brass', [-10.4, 15.8, 10.2], 2.6, 0.7, 'y'), hoop('brass', [-10.2, 7.4, 12.2], 2.6, 0.7, 'y'),
  ...[[-13, 1.2], [-9, 2.6], [-11.4, 3.4]].map(([x, l], i) => path('hide', [[x, 21, 9.6 + (i - 1) * 2.4], [x - 0.3, 18.6 - l, 10 + (i - 1) * 2.8]], 1, 0.25, { hard: true })),
], (q) => leg(q, {}));

/** A paw as broad as a drum: `x` its middle, `z` where the leg comes down on it. */
const paw = (x, z, r, metal = false) => [
  ell(metal ? 'brass' : 'hide', [x, 3.4, z + 1.6], [r, 3.5, r * 1.02], metal ? { hard: true } : undefined),
  ...[-1.5, -0.5, 0.5, 1.5].flatMap((k) => {
    const at = [x + k * r * 0.5, 2.35, z + r * 1.12 - abs(k) * 0.9];
    return metal ? [ell('steel', at, [1.35, 2.3, 2.6], { hard: true })] : [ell('toe', at, [1.5, 2.35, 2.6])];
  }),
].map((s) => cut(s, (px, py) => -py));
const claws = (x, z, r, long) => [-1.5, -0.5, 0.5, 1.5].map((k) => cut(path('claw', [
  [x + k * r * 0.5, 2.6, z + r * 1.12 - abs(k) * 0.9], [x + k * r * 0.53, 2.6, z + r * 1.12 + long * 0.6 - abs(k) * 0.9], [x + k * r * 0.55, 0.7, z + r * 1.12 + long - abs(k) * 0.9],
], 0.85, 0.2, { hard: true }), (px, py) => -py));
const padded = (z) => (q) => (q.tag === 'toe' ? plush(q, 60 - q.y - q.z, q.x * 1.2, { ramp: PALE, size: 1.5, lip: 0.18 }) : leg(q, { z, size: 1.8, lip: 0.24, worn: 0.06 }));
const PAW = [3, 17.6, 0, 9.6, 6, 24];
const forepaw = limb(V.paw, PAW, paw(V.paw[0], V.paw[2], 4.9), padded(V.paw[2]), 2);
const flip = ([a, b, ...rest]) => [-b, -a, ...rest];
const bright = limb([-V.paw[0], ...V.paw.slice(1)], flip(PAW), [
  ...paw(-V.paw[0], V.paw[2], 4.7, true), hoop('copper', [-V.paw[0], 4, V.paw[2] + 1.6], 4.7, 0.6, 'y'),
], plain, 2);
const reach = (side) => limb([side * V.claws[0], ...V.claws.slice(1)], side > 0 ? [2, 18, 0, 5.4, 14, 25] : [-18, -2, 0, 5.4, 14, 25], claws(side * V.paw[0], V.paw[2], 4.9, 4.6), plain, 2.2);

const thigh = limb(V.thigh, [1, 17, 17, 46, -28, -5], [
  ell('hide', [9, 32.6, -17.2], [5, 10, 8.8]), path('hide', [[9.4, 29, -15.4], [10.2, 22.8, -12]], 5.8, 4), rosette([13.4, 34.4, -18], 5.2),
], (q) => leg(q, { z: -16, worn: 0.06 }));
const shank = limb(V.shank, [4, 16.4, 7, 28, -30, -6], [
  path('hide', [[10.2, 23.2, -11.6], [10.2, 18, -16], [10.2, 12, -21.6]], 4.1, 2.6), ell('hide', [10.2, 12, -22.4], [2.7, 2.6, 2.9]),
  hoop('brass', [10.2, 14.2, -19.6], 2.7, 0.7, 'y', { h: 1.1 }),
  // The spring that does for a tendon.
  helix('blued', [10.2, 21, -20.4], [10.2, 12.8, -26], 1.5, 0.52, 4), path('iron', [[10.2, 22, -15.4], [10.2, 21.2, -20.6]], 1.2, 0.9, { hard: true }), path('iron', [[10.2, 12, -22.4], [10.2, 12.4, -26]], 1.2, 0.9, { hard: true }),
], (q) => leg(q, { z: -17, worn: 0.08 }));
const hock = limb(V.hock, [5, 15.4, 0, 15, -27, -13], [
  path('hide', [[10.2, 12, -22.2], [10.2, 7.6, -20.8], [10.2, 4, -19.4]], 2.6, 2.7), hoop('brass', [10.2, 8, -21], 2.75, 0.7, 'y', { h: 1.1 }),
], (q) => leg(q, { z: -21 }));
const hindpaw = limb(V.toes, [3, 17.6, 0, 8, -26, -8], [...paw(V.toes[0], V.toes[2] - 0.6, 4.4), ...claws(V.toes[0], V.toes[2] - 0.6, 4.4, 2.8)], padded(V.toes[2]), 2);

/* ------------------------------------------------------------ tail, wheels and what he throws ------------------------------------------------------------ */

const tail = (i) => () => {
  const [a, b] = [V.tail[i], V.tail[i + 1]];
  const r = 2.1 - i * 0.2;
  return carveEven({
    K: 2, pivot: a, box: [-4, 4, min(a[1], b[1]) - 3.4, max(a[1], b[1]) + 3.4, b[2] - 3, a[2] + 3], shell: 0.4, core: DARK[0],
    shapes: [path('hide', [a, b], r, r - 0.2), ell('brass', a, r + 0.55, { hard: true })],
    paint: (q) => (q.tag === 'brass' ? plain(q) : plush(q, 20 - q.z + q.y * 0.4, atan2(q.x, q.y - a[1]) * 2, { size: 1.8 })),
  });
};
/** The bob of a pendulum, and what is left of a lion's tail round it. */
const bob = () => {
  const [, y, z] = V.tail[3];
  const [, by, bz] = V.bob;
  return carveEven({
    K: 2.1, pivot: V.tail[3], box: [-6, 6, by - 8, y + 3, bz - 5, bz + 5], shell: 0.3, blend: 0.6, core: DARK[0],
    shapes: [
      ell('brass', V.tail[3], 2, { hard: true }), path('hide', [[0, y, z], [0, y - 4, z - 0.2]], 1.7, 1.9), path('brass', [[0, y - 3.4, z], [0, by, bz]], 0.95, 0.95, { hard: true }),
      ell('bob', V.bob, [4.6, 4.6, 1.7], { hard: true }), ell('brass', [0, by - 5, bz], [1.1, 1.3, 1.1], { hard: true }),
      ...Array.from({ length: 6 }, (_, k) => { const w = (k + 0.5) * (TAU / 6); return path('lock', [[cos(w) * 1.3, y - 3, z + sin(w) * 1.3], [cos(w) * 2.7, y - 6, z + sin(w) * 2.6], [cos(w) * 1.9, y - 9.6 - (k & 1), z + sin(w) * 2.4]], 1.25, 0.25, { hard: true }); }),
    ],
    paint(q) {
      if (q.tag === 'lock') return q.d > 0 ? 0 : toneAt(q.shape.along(q.x, q.y, q.z) > 0.6 ? COPPER : DARK, lit(q, 0.08));
      if (q.tag !== 'bob') return q.tag === 'hide' ? plush(q, 60 - q.y, q.x, { ramp: DARK, size: 1.6 }) : plain(q);
      if (q.d > 0) return 0;
      const r = hypot(q.x, q.y - by);
      return r > 3.6 ? gilt(q, 0.08) : r < 0.8 + 2.3 * abs(cos(atan2(q.x, q.y - by) * 2.5)) ** 4 ? GILT[5] : enamel(q);
    },
  });
};
const gear = (i) => () => {
  const [, , r, n] = V.train[i];
  const ramp = [IRON, COPPER, IRON][i];
  return carveForm({
    K: 2.8, box: [-1.4, 1.4, -r - 0.6, r + 0.6, -r - 0.6, r + 0.6], shapes: [wheel('wheel', r, 0.45, n, i === 2 ? 3 : 5, { deep: 0.8, arm: 0.42 }), lathe('hub', [-0.9, 0, 0], [[0, 0.75], [1.8, 0.75]], 'x')],
    paint: solid((q) => (q.tag === 'hub' ? GILT[4] : cast(ramp, q, i === 1 ? 0 : 0.14))),
  });
};
/** The wheel he has to play with when there is nobody about: he may have it out of himself. */
const toy = () => carveForm({
  K: 2.2, box: [-1.6, 1.6, -4.4, 4.4, -4.4, 4.4], shapes: [wheel('wheel', 4, 0.8, 12, 4, { deep: 1.1, arm: 0.7 }), lathe('hub', [-1.3, 0, 0], [[0, 1.2], [2.6, 1.2]], 'x')],
  paint: solid((q) => (q.tag === 'hub' ? STEEL[4] : gilt(q, 0.12))),
});

let form = null;
export function regulonForm() {
  return (form ||= joinForms([], REGULON_U, [
    ['trunk', trunk], ['rump', rump], ['coil', coil], ['key', key], ['dial', dial], ['hour', hand(3.3, 0.5)], ['minute', hand(4.9, 0.34)],
    ['neck', neck], ['head', head], ['lids', lids], ['jaw', jaw], ['earL', ear, { twin: 'earR' }], ['gold', quill(GILT, 0xffd23c)], ['copper', quill(COPPER, 0xe88a10)],
    ['bladeL', shoulder, { twin: 'bladeR' }], ['armL', upper, { twin: 'armR' }], ['foreL', forearm], ['foreR', bare], ['pawL', forepaw], ['pawR', bright], ['clawsL', reach(1)], ['clawsR', reach(-1)],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['hockL', hock, { twin: 'hockR' }], ['toesL', hindpaw, { twin: 'toesR' }],
    ['tailA', tail(0)], ['tailB', tail(1)], ['tailC', tail(2)], ['bob', bob], ['gear0', gear(0)], ['gear1', gear(1)], ['gear2', gear(2)], ['toy', toy],
  ]));
}

/** What he brings into the hall, each about its own middle: a quill that has left him, point ahead, and the sun he keeps behind his teeth. */
const dart = quill(GILT, 0xffd23c);
const sun = () => carveForm({
  K: 1.8, box: [-6, 6, -6, 6, -6, 6], core: 0xffd060,
  shapes: [ell('sun', [0, 0, 0], 3.3), ...Array.from({ length: 14 }, (_, k) => {
    const y = 1 - (2 * k + 1) / 14;
    const r = Math.sqrt(1 - y * y);
    const d = [cos(k * 2.4) * r, y, sin(k * 2.4) * r];
    return path('ray', [d.map((v) => v * 2.8), d.map((v) => v * (k & 1 ? 5.4 : 4.6))], 0.95, 0.15, { hard: true });
  })],
  paint: solid((q) => (q.tag === 'ray' ? fire(0.5) : fire(0.74 + (vnoise(q.x * 0.7, q.y * 0.7, q.z * 0.7, 9) - 0.5) * 0.7))),
});
let things = null;
export const regulonThings = () => (things ||= joinForms([], REGULON_U, [['dart', dart], ['sun', sun]]));
