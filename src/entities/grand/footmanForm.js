import { carveForm, clamp01, ell, hoop, joinForms, less, loft, pair, path, slab, toneAt } from '../giantForm.js';
import { cut, fist, lit, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { GARNET, JET, LINEN, SILK, SILVER, WAX, WINE, garnet, jet, lace, linen, silk, silver, velvet, wave, wax } from './housePaint.js';

/**
 * The Sangrave Footman, carved in pieces over the kit's man: ten feet of livery, wine velvet and silver lace, black breeches,
 * white silk stockings and red heels, and at the top of all that a candle. His head is wax, poured hollow, with a light in it, which is what one
 * sees at his eyes; under the powdered wig there is the wick. He has been burning for three hundred years and has begun to run.
 *
 * On the fingers of his left hand is a silver salver: a glass, full to the brim, a candle in a stick, and a card with a name on it. In his right he
 * has the sabre. One unit is FOOT_U metres; +z is the way he faces, the sabre is on +x.
 */
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
export const FOOT_U = 0.036;
export const FOOT_BONES = { hip: 31, waist: 1.6, neck: [0, 16, 0.4], shoulder: [6.2, 11.4, 0], arm: 11.4, grip: 12, wrist: 11.2, leg: [2.7, 0, 0], thigh: 14.4, shin: 14.2, sole: 2.4 };
const K = 1.9;
const FINE = 2.4;
const H = { hard: true };
const inward = (q) => q.nx * q.x + q.nz * q.z < -0.2 * hypot(q.x, q.z);
/** The hand he carries the salver on, from its wrist: where the middle of it rests on his fingers. */
export const TIPS = { up: 1.9, along: 2.5 };
export const JAW = [0, 2.5, 0.3];
/** Where his wick is, from the joint of his head; and what is on the salver, from the middle of the underside of it. */
export const WICK = [0.1, 10, -0.3];
export const SALVER = { r: 5.6, flame: [-2.5, 7.6, -1.5], glass: [1.8, 1, 0.5], full: 6.5, brim: 2 };
const lights = (list) => list.map((c) => c | GLOW);
const FLAME = lights([0xfffbe0, 0xffe08a, 0xffb040, 0xf0701c]);
/** What is in his head, as it is seen at his eyes, and in his mouth. */
const EMBER = lights([0xffe6b0, 0xff8a3a, 0xf03418, 0x9c0c10]);

/* ------------------------------------------------------------ his coat ------------------------------------------------------------ */

const TRUNK = loft('vest', 'y', [[-2.8, 0, 0, 3.8, 3, 2.9], [0.6, 0, 0, 3.7, 3.1, 2.8], [4, 0, 0, 4.5, 3.9, 3.1], [8, 0, 0.1, 5.4, 4.3, 3.5], [10.6, 0, 0, 5.5, 3.8, 3.5], [12.4, 0, -0.2, 4.3, 3, 3.1], [14.4, 0, -0.1, 2.3, 2, 2.2]]);
/** How far from the middle the edge of the coat is: buttoned to nobody's order, it is cut away from the breast down. */
const open = (y) => 1.5 + 0.17 * max(0, 11.5 - y);
const BARS = 2.7;
const chest = () => ({
  K, box: [-8.6, 8.6, -3.2, 17.6, -6.2, 7.6], blend: 0.5, shell: 0.3, core: WINE[0],
  shapes: [
    TRUNK,
    { tag: 'coat', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.62 - 0.1 * sin(y * 0.9 + abs(x))) - 0.5, y - 13.2, z > 0 ? open(y) - abs(x) : -9) },
    // The collar stands up to his ears; it is black, and laced.
    { tag: 'collar', hard: true, d: (x, y, z) => { const r = hypot(x, z - 0.1); return max(abs(r - 3 - (y - 12) * 0.16) - 0.45, 12 - y, y - 16.8 + (z > 0 ? 0.5 * z : 0), z > 1 ? 1.5 - abs(x) + 0.2 * (y - 12) : -9); } },
    // His neckcloth, and the lace that falls out of it, one fall over another.
    path('linen', [[0, 12.4, 0.2], [0, 15.8, 0.3]], 2.35, 2.2, H),
    ...[[13.3, 3, 1.9, 1.5], [11.4, 4.2, 2.3, 1.5], [9.3, 4.9, 2.1, 1.5], [7.3, 5, 1.5, 1.3]].map(([y, z, w, h]) => worked(ell('fall', [0, y, z], [w, h, 1.1], H), (a, b) => 0.24 * sin(a * 3.4) * clamp01((y - b) / h + 0.4))),
    ell('gem', [0, 13.4, 4.4], [0.95, 1.05, 0.7], H),
    // A bar of lace to every button, four a side; and those of the waistcoat.
    ...[1.4, 4.1, 6.8, 9.5].map((y) => pair(ell('button', [open(y) + 1.9, y, 3.5 - 0.09 * (y - 6) ** 2 * 0.3], [0.6, 0.6, 0.7], H))),
    ...[-1.6, 0.4, 2.4, 4.4].map((y) => ell('button', [0, y, 3 + 0.22 * max(0, y)], [0.5, 0.5, 0.62], H)),
    pair(ell('puff', [5.9, 12, 0], [1.9, 1.4, 2.5])), pair(ell('button', [1.7, -0.4, -3.7], [0.62, 0.62, 0.5], H)),
    // The knot on his right shoulder, that says whose man he is.
    path('cord', [[6.2, 13.1, -0.4], [7.6, 11.6, 1.6], [6.9, 8.8, 3.4], [4.8, 8.6, 4.6], [3, 10.6, 4.4]], 0.36, 0.36, H), path('cord', [[6.2, 13.1, 0], [7, 10.6, 2.8], [5.6, 7.2, 4.5], [3.9, 7.6, 4.9], [2.9, 10.4, 4.5]], 0.36, 0.36, H), ell('cord', [6.2, 13.2, -0.2], [1, 0.7, 1], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'button' || tag === 'cord') return silver(q, 0.16);
    if (tag === 'gem') return garnet(q);
    if (tag === 'linen') return wave(y, 1.1) < 0.24 ? LINEN[1] : linen(q);
    if (tag === 'fall') return linen(q, 0.1 * sin(x * 3.4) + 0.04);
    if (tag === 'puff') return abs(x) > 7.3 ? lace(q) : velvet(q, 0.1);
    if (tag === 'collar') { const top = 16.8 - (z > 0 ? 0.5 * z : 0) - y; return top < 0.75 || (z > 1 && abs(x) < 2.3) ? lace(q) : inward(q) ? JET[1] : jet(q, 0.1); }
    if (tag === 'coat') {
      const e = z > 0 ? abs(x) - open(y) : 9;
      if (e < 0.75) return lace(q);
      if (e < 2.4 && abs(((y - 1.4 + BARS / 2 + 27) % BARS) - BARS / 2) < 0.34 && y < 10.4) return SILVER[4];
      // Its seams, down the back.
      if (z < 0 && abs(abs(x) - 1.7 - 0.02 * y * y * 0.6) < 0.24) return WINE[1];
      return velvet(q, 0.06);
    }
    // Ivory silk, sprigged with silver.
    return wave(x + (Math.round(y / 1.6) % 2) * 0.9, 1.8) < 0.2 && wave(y, 1.6) < 0.36 ? SILVER[3] : abs(x) < 0.28 ? SILK[1] : silk(q, -0.02);
  },
});

const hips = () => ({
  K, box: [-5.4, 5.4, -5.4, 2.2, -4.6, 4.6], blend: 0.8, core: JET[0],
  shapes: [loft('breech', 'y', [[-5, 0, 0, 4.1, 3, 3.3], [-1, 0, 0, 4, 2.9, 3.2], [1.9, 0, 0, 3.7, 2.8, 2.8]])],
  paint: (q) => (q.d > 0 ? 0 : jet(q)),
});

/** The skirts of the coat, to the calf behind; cut away in front, and the corners of them buttoned back so that one sees what they are lined with. */
const HEM = -22;
const BELL = loft('coat', 'y', [[HEM - 1, 0, -1.8, 7.4, 4.6, 7], [-13, 0, -1.2, 6.4, 4.3, 6], [-6, 0, -0.5, 5.3, 3.9, 4.6], [-2, 0, 0, 4.6, 3.6, 3.7], [1, 0, 0, 4.1, 3.3, 3.2]]);
const PLEATS = 10;
const HUNG = worked(BELL, (x, y, z) => 0.5 * sin(atan2(x, z) * PLEATS + 0.6) * clamp01(-y / 9) * clamp01(1.4 - z * 0.3));
/** How far out of the gap in front of it, and out of the one behind, a point is: below zero on the cloth. */
const front = (x, y, z) => (z > 0 ? 2.9 + 0.34 * max(0, -y) - abs(x) : z > -4.5 && -y > 12 ? (z + 4.5) * 0.9 + 0.34 * (-y - 12) - 4.4 : -9);
const vent = (x, y, z) => (z < 0 && y < -3 ? 0.42 + 0.06 * (-y - 3) - abs(x) : -9);
const gap = (x, y, z) => max(front(x, y, z), vent(x, y, z));
const flapEnd = (x) => -6.6 + 0.9 * abs(abs(x) - 2.2);
const skirts = () => ({
  K: 1.7, box: [-9.2, 9.2, HEM - 0.4, 1.8, -9.8, 6.4], blend: 0.2, core: WINE[0],
  shapes: [
    { tag: 'coat', hard: true, d: (x, y, z) => max(abs(HUNG.d(x, y, z)) - 0.5, y - 1, HEM - y, gap(x, y, z)) },
    // The points of his waistcoat, over his thighs.
    { tag: 'vest', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) + 0.72) - 0.42, 0.6 - z, y - 1, flapEnd(x) - y, abs(x) - 4.6, y < -1 ? 0.2 + 0.1 * (-1 - y) - abs(x) : -9) },
    pair(slab('pocket', [5.1, -4.4, 1.1], [0.5, 0.9, 1.9], 0.2, { rot: [0, 0.35, 0] })), ...[-0.3, 0.95, 2.2].map((z) => pair(ell('button', [5.75 - z * 0.24, -5.8, z], [0.5, 0.5, 0.5], H))),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'button') return silver(q, 0.16);
    if (tag === 'pocket') return y < -4.9 || abs(z - 1.1) > 1.5 ? lace(q) : velvet(q, 0.1);
    if (tag === 'vest') { const e = min(y - flapEnd(x), abs(x) - 0.2 - 0.1 * max(0, -1 - y)); return e < 0.7 ? lace(q) : wave(x + (Math.round(y / 1.6) % 2) * 0.9, 1.8) < 0.2 && wave(y, 1.6) < 0.36 ? SILVER[3] : silk(q, -0.02); }
    if (HUNG.d(x, y, z) < -0.12 && inward(q)) return silk(q, -0.16);
    const e = -gap(x, y, z);
    const low = y - HEM;
    // Turned back at the corners.
    const turned = e + low * 0.52;
    if (turned < 3.9) return turned > 3.2 ? lace(q) : silk(q, 0.02);
    if (e < 0.7 || low < 0.75) return lace(q);
    return velvet(q, 0.12 * sin(atan2(x, z) * PLEATS + 0.6) + 0.05);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const EYE = [1.3, 4.75, 2.55];
const DOME = ell('wax', [0, 5.5, -0.3], [2.9, 4.1, 3.4]);
/** The line his mouth opens along. */
const LIP = 1.75;
const sockets = [-1, 1].map((s) => ell('', [s * EYE[0], EYE[1], 3.3], [0.92, 0.7, 1.1]));
const head = () => ({
  K: 2.8, box: [-4, 4, -4.4, 11, -4.4, 5.4], blend: 0.5, core: WAX[1],
  shapes: [
    path('wax', [[0, -4, -0.6], [0, 1.6, -0.5]], 1.65, 1.6),
    ...[DOME, ell('wax', [0, 3.5, 1], [2.25, 2.3, 2.2]), path('wax', [[-2, 5.75, 2], [0, 6, 2.9], [2, 5.75, 2]], 0.5, 0.5)].map((s) => less(cut(s, (x, y, z) => (z > -1 ? LIP - y : -9)), ...sockets, ell('', [0, 9.7, -0.3], [1.7, 0.8, 1.7]))),
    pair(ell('wax', [1.65, 3.9, 2.05], [0.85, 0.55, 0.8])), path('nose', [[0, 5.5, 2.8], [0, 4.3, 3.6], [0, 3.1, 4.4]], 0.4, 0.58), pair(ell('nose', [0.42, 2.95, 3.7], [0.42, 0.36, 0.5])),
    path('wax', [[-1, 2.1, 2.6], [0, 2.05, 2.95], [1, 2.1, 2.6]], 0.42, 0.42), pair(ell('wax', [2.85, 4.2, -0.4], [0.45, 1.1, 0.75])),
    ...[-1, 1].map((s) => ell('eye', [s * EYE[0], EYE[1], EYE[2] - 0.1], [0.72, 0.56, 0.6], H)),
    // Where he has run: from under the wig, down past the one eye, and at the temple.
    path('run', [[-2.35, 7.4, 1.6], [-2.4, 5.4, 2], [-2.25, 3.2, 2.3]], 0.42, 0.3), ell('run', [-2.22, 3, 2.35], [0.42, 0.62, 0.42]), path('run', [[1.9, 8, 1.6], [2.35, 6.6, 1.5]], 0.4, 0.32), ell('run', [2.4, 6.3, 1.5], [0.4, 0.5, 0.4]),
    // The top of him, round the wick.
    ...Array.from({ length: 7 }, (_, i) => { const a = i * 0.9 + 0.2; return path('run', [[1.7 * sin(a), 9.1, -0.3 + 1.7 * cos(a)], [2.6 * sin(a), 8, -0.3 + 2.8 * cos(a)], [2.95 * sin(a), 6.6 - (i % 3) * 0.6, -0.3 + 3.4 * cos(a)]], 0.55, 0.34); }), path('wick', [[0, 8.4, -0.3], [0.05, 9.4, -0.3], [0.2, 10.3, -0.3]], 0.3, 0.26, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'wick') return y > 9.9 ? 0xff7a20 | GLOW : 0x17110e;
    if (tag === 'eye') { const r = hypot((abs(x) - EYE[0]) / 0.72, (y - EYE[1]) / 0.56); return EMBER[r < 0.36 ? 0 : r < 0.72 ? 1 : 2]; }
    // Hollow: from below one sees the light in it.
    if (z > -1 && y < LIP + 0.3 && q.ny < -0.5) return hypot(x / 1.7, (z - 0.8) / 2) < 1 ? EMBER[1] : EMBER[3];
    if (tag === 'run') return wax(q, 0.2);
    if (z > 0.6) {
      const e = hypot((abs(x) - EYE[0]) / 1.2, (y - EYE[1]) / 0.98);
      // It is thin there, and the light comes through.
      if (e < 1) return e < 0.86 ? 0x7c1c12 : 0xb8512c;
      // His eyebrows are drawn on, and a little higher than anybody's are.
      if (abs(y - 6.75 + 0.3 * (abs(x) - 1.4) ** 2) < 0.22 && abs(abs(x) - 1.55) < 0.95) return JET[2];
      if (hypot(x - 1.55, y - 2.9) < 0.3 && z > 2.2) return JET[0];
      // A small smile, that goes further up than it need.
      if (z > 1.6 && abs(x) < 1.55 && abs(y - 2 - 0.5 * max(0, abs(x) - 0.8)) < 0.21) return WINE[abs(x) < 0.7 ? 3 : 2];
      if (hypot((abs(x) - 1.8) / 1.1, (y - 3.5) / 0.75) < 1) return 0xe08a72;
    }
    return wax(q, tag === 'nose' ? 0.12 : 0.04);
  },
});
/** The lower half of it, from the hinge: a small chin, which has got longer. */
const jaw = () => {
  const [, hy, hz] = JAW;
  const low = [loft('wax', 'y', [[-0.6, 0, 1.7, 0.9, 1, 0.9], [0.3, 0, 1.5, 1.5, 1.5, 1.6], [1.8, 0, 1.1, 2.05, 1.9, 2.4], [3, 0, 0.9, 2.2, 2, 2.4]]), ell('wax', [0, 0.35, 2.7], [0.85, 0.75, 0.7])];
  const from = (s) => ({ ...s, d: (x, y, z) => s.d(x, y + hy, z + hz) });
  return {
    K: 2.8, box: [-2.8, 2.8, -5.6, -0.6, -2, 4], blend: 0.4, core: WAX[1],
    shapes: [
      ...low.map((s) => cut(from(s), (x, y) => y + hy - LIP + 0.12)),
      from(path('run', [[0.5, 0.1, 3.05], [0.55, -1, 3.1], [0.5, -2, 3.05]], 0.4, 0.26, H)), from(ell('run', [0.5, -2.1, 3.05], [0.42, 0.62, 0.42], H)), from(path('run', [[-0.7, 0, 2.8], [-0.75, -0.9, 2.8]], 0.36, 0.28, H)),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (abs(q.x) < 0.8 && q.z + hz > 2 && abs(q.y + hy - 1.42) < 0.2) return WINE[3];
      if (q.y + hy > LIP - 0.5 && q.ny > 0.5) return hypot(q.x / 1.5, (q.z + hz - 1) / 1.6) < 1 ? EMBER[1] : wax(q);
      return wax(q, q.tag === 'run' ? 0.2 : 0);
    },
  };
};
/** Powder on somebody else's hair. It comes off in one. */
const HAIR = [0x5e5b6c, 0x92909f, 0xc0bdc9, 0xe4e2e9, 0xfcfbfd];
const powder = (q, more = 0) => toneAt(HAIR, lit(q, more, { base: 0.62, top: 0.22, front: 0.06, fold: 0.5, mottle: 0.06, size: 1.2 }));
const CAP = ell('hair', [0, 6.2, -0.7], [3.55, 4.4, 4.1]);
const wig = () => ({
  K: FINE, box: [-5.4, 5.4, -0.8, 12.6, -6.2, 4.4], blend: 0.3, core: HAIR[1],
  shapes: [
    { ...CAP, d: (x, y, z) => max(CAP.d(x, y, z), -DOME.d(x, y, z) + 0.12, z > 0.4 ? 7.7 - 0.1 * x * x - y : 1.4 - y) },
    // Swept up off his forehead; two rolls over each ear; and tied behind.
    path('up', [[-2.9, 7.9, 1.3], [-1.6, 9.4, 2.1], [0, 10, 2.4], [1.6, 9.4, 2.1], [2.9, 7.9, 1.3]], 1.15, 1.15),
    ...[-1, 1].flatMap((s) => [path('roll', [[s * 3.75, 5.7, -2.2], [s * 3.85, 5.6, 1.3]], 1.12, 1.12, H), path('roll', [[s * 3.8, 3.5, -2.2], [s * 3.75, 3.4, 1]], 1.02, 1.02, H)]),
    path('hair', [[0, 6, -3.6], [0, 3, -4.3], [0, 0.8, -4.4]], 2, 1.3),
    ell('bow', [0, 0.9, -5.1], [0.7, 0.8, 0.7], H), pair(ell('bow', [1.9, 1.1, -5], [1.5, 1, 0.55], { hard: true, rot: [0, 0, 0.3] })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'bow') return jet(q, abs(x) > 0.7 && wave(x, 0.9) < 0.3 ? -0.1 : 0.12);
    if (tag === 'roll') {
      const [cy, end] = [y > 4.5 ? 5.65 : 3.45, z > (y > 4.5 ? 1.2 : 0.9)];
      const r = hypot(abs(x) - 3.8, y - cy);
      // One sees the curl of it from in front.
      if (end) return wave(r + atan2(y - cy, abs(x) - 3.8) / (2 * PI) * 0.8, 0.8) < 0.36 ? HAIR[1] : HAIR[4];
      return powder(q, wave(z + 0.2 * y, 1.2) < 0.22 ? -0.16 : 0.08);
    }
    if (tag === 'up') return powder(q, wave(x + 0.1 * y, 1) < 0.26 ? -0.14 : 0.1);
    return inward(q) && y < 2 ? HAIR[1] : powder(q, wave(atan2(x, z) * 3, 1) < 0.22 ? -0.14 : 0.04);
  },
});
const bag = () => ({
  K: 2.1, box: [-3, 3, -6.8, 0.8, -1.8, 1.8], blend: 0.4, core: JET[0],
  shapes: [loft('bag', 'y', [[-6.2, 0, 0, 2.3, 0.8, 0.8], [-4.6, 0, -0.1, 2.5, 1.1, 1.1], [-2, 0, 0, 1.8, 1, 1], [0.4, 0, 0, 1.1, 0.8, 0.8]], H), pair(path('tail', [[0.6, 0, -0.8], [1.6, -2.6, -1.2], [1.9, -5, -1.2]], 0.5, 0.4, { hard: true, flat: 0.6 }))],
  paint: (q) => (q.d > 0 ? 0 : jet(q, q.tag === 'tail' ? 0.2 : 0.1 * sin(q.x * 3))),
});

/* ------------------------------------------------------------ his arms ------------------------------------------------------------ */

const arm = (s) => () => ({
  K, box: [-3, 3, -12.4, 2.6, -3, 3], blend: 0.8, shell: 0.3, core: WINE[0],
  shapes: [worked(loft('coat', 'y', [[-11.8, 0, 0, 1.75, 1.85, 1.85], [-7, 0, 0, 1.85, 1.95, 1.95], [-2, s * 0.1, 0, 2.15, 2.25, 2.25], [0.8, 0, 0, 2, 2.1, 2.1], [2.2, 0, 0, 1.2, 1.4, 1.4]]), (x, y, z) => 0.14 * sin(y * 1.1 + x * 0.6))],
  paint: (q) => (q.d > 0 ? 0 : q.x * s > 0 && abs(q.z) < 0.36 ? SILVER[4] : velvet(q, 0.05)),
});
/** A cuff as deep as a bucket, with three buttons, and lace out of that over his glove. */
const fore = (s) => () => ({
  K: 2, box: [-3.4, 3.4, -12.4, 2, -3.6, 3.6], blend: 0.3, shell: 0.3, core: WINE[0],
  shapes: [
    loft('coat', 'y', [[-7, 0, 0, 1.5, 1.6, 1.6], [-3, 0, 0, 1.7, 1.8, 1.8], [1, 0, 0, 1.75, 1.85, 1.85]]),
    loft('cuff', 'y', [[-9.4, 0, 0, 2, 2.15, 2.15], [-7, 0, 0, 2.3, 2.5, 2.5], [-4.6, 0, 0, 2.6, 2.8, 2.8]], H), ...[-1.4, 0, 1.4].map((z) => ell('button', [s * (2.5 - 0.1 * z * z), -6, z], [0.5, 0.5, 0.5], H)),
    worked(loft('lace', 'y', [[-11.9, 0, 0, 2.2, 2.4, 2.4], [-10.6, 0, 0, 1.7, 1.9, 1.9], [-9, 0, 0, 1.5, 1.6, 1.6]], H), (x, y, z) => 0.34 * sin(atan2(x, z) * 8) * clamp01((-9.4 - y) / 1.6)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'button') return silver(q, 0.16);
    if (q.tag === 'lace') return linen(q, 0.12 * sin(atan2(q.x, q.z) * 8) - (q.y < -11.3 && wave(atan2(q.x, q.z), PI / 8) < 0.3 ? 0.3 : 0));
    if (q.tag === 'cuff') return q.y > -5.5 || q.y < -9 ? lace(q) : jet(q, 0.12);
    return velvet(q, 0.04);
  },
});
const glove = (q) => (q.d > 0 ? 0 : linen(q, 0.08));
const handR = () => ({ K: FINE, box: [-2.4, 2.4, -2.6, 2.4, -2.6, 2.6], blend: 0.4, core: LINEN[2], shapes: fist(1, 0.88), paint: glove });
/** The left is laid flat, for what is on it: its palm looks along +x, and it goes by the ends of the fingers. */
const handL = () => ({
  K: FINE, box: [-1.8, 2.6, -5.4, 2.2, -3, 3.8], blend: 0.4, core: LINEN[2],
  shapes: [
    path('hand', [[0, 1.8, 0], [0, 0, 0]], 0.95, 1), slab('hand', [0, -0.9, 0], [0.6, 1.3, 1.25], 0.5),
    ...[-1.05, -0.35, 0.35, 1.05].map((z, i) => path('finger', [[0, -1.9, z], [0, -3, z * 1.5], [0.7, -4 + abs(i - 1.6) * 0.3, z * 1.8], [1.5, -4.2 + abs(i - 1.6) * 0.4, z * 1.9]], 0.46, 0.36, H)), path('finger', [[0, -0.4, 1.1], [0.4, -1, 2.3], [1.5, -1.5, 2.9]], 0.48, 0.38, H),
  ],
  paint: glove,
});

/* ------------------------------------------------------------ his legs ------------------------------------------------------------ */

const thigh = (s) => () => ({
  K: 1.7, box: [-3.4, 3.4, -15.4, 2.4, -3.4, 3.4], blend: 0.8, core: JET[0],
  shapes: [loft('breech', 'y', [[-14.8, 0, 0, 1.75, 1.85, 1.8], [-8, 0, 0, 2.1, 2.3, 2.2], [-2, 0, 0, 2.45, 2.75, 2.8], [1.4, 0, 0, 2.1, 2.4, 2.6]])],
  paint: (q) => (q.d > 0 ? 0 : q.x * s > 0 && abs(q.z) < 0.4 ? SILVER[3] : jet(q, 0.04)),
});
const shin = (s) => () => ({
  K: 2, box: [-2.9, 2.9, -14.8, 2, -3.2, 2.9], blend: 0.6, core: LINEN[1],
  shapes: [
    loft('stocking', 'y', [[-14.2, 0, 0, 1.05, 1.1, 1.2], [-10.6, 0, 0, 1.2, 1.2, 1.45], [-5.4, 0, -0.1, 1.8, 1.65, 2.3], [-1.4, 0, 0, 1.65, 1.8, 1.7], [0.8, 0, 0.1, 1.5, 1.7, 1.5]]),
    loft('breech', 'y', [[-2.6, 0, 0, 1.8, 1.95, 1.9], [0, 0, 0, 1.85, 2, 1.9], [1.4, 0, 0, 1.5, 1.7, 1.6]], H), { tag: 'garter', hard: true, d: (x, y, z) => max(hypot(x / 2.05, z / 2.15) - 1, abs(y + 2.5) - 0.5) }, slab('buckle', [s * 2.1, -2.5, 0.2], [0.4, 0.85, 0.95], 0.2),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'breech') return jet(q, 0.06);
    if (q.tag === 'garter') return SILVER[3];
    if (q.tag === 'buckle') return silver(q, 0.16);
    // A clock up each ankle, in the colours of the house.
    if (q.x * s > 0 && q.y < -8.4 && abs(q.z) < 0.24 + 0.09 * (-8.4 - q.y) * (q.y < -12.4 ? 0 : 1)) return wave(q.y, 1.4) < 0.4 ? WINE[3] : WINE[2];
    return linen(q, 0.04);
  },
});
/** A black pump with a silver buckle, and a heel that is red so that one can see he does not walk in the mud. */
const foot = (s) => () => ({
  K: 2.1, box: [-2.4, 2.4, -2.5, 2, -3, 6.6], blend: 0.4, core: JET[0],
  shapes: [
    path('stocking', [[0, 1.4, 0], [0, -0.4, 0.2]], 1.2, 1.4), loft('shoe', 'z', [[-2.2, 0, -0.5, 1, 0.8, 0.8], [-0.9, 0, -0.3, 1.5, 1, 1.1], [1.6, s * 0.05, -0.7, 1.5, 1.3, 1], [4, s * 0.15, -1.35, 1.6, 0.85, 0.75], [5.9, s * 0.1, -1.65, 0.75, 0.42, 0.5]]),
    path('tongue', [[0, 0.2, 1.7], [0, 1.3, 1.9]], 0.8, 0.7, { hard: true, flat: 0.5 }), slab('buckle', [0, 0.35, 2.3], [1.15, 0.8, 0.45], 0.2, { rot: [0.6, 0, 0] }),
    slab('sole', [s * 0.1, -2.15, 3.6], [1.3, 0.25, 1.9], 0.2), { tag: 'heel', hard: true, d: (x, y, z) => max(hypot(x / 1.1, (z + 0.9) / 1.05) - 1 + 0.16 * (y + 2.4) * (y < -1.4 ? -1 : 0), -2.4 - y, y + 0.9) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    switch (q.tag) {
      case 'stocking': return linen(q, 0.04);
      case 'heel': return WINE[3];
      case 'sole': return JET[0];
      case 'buckle': return abs(q.x) < 0.5 && q.nz > 0 ? JET[1] : silver(q, 0.2);
      default: return jet(q, 0.16);
    }
  },
});

/* ------------------------------------------------------------ what he carries ------------------------------------------------------------ */

/** The sabre, from the middle of its grip up: where the blade begins, where its point is, and how far back it is curved by then. The edge is ahead. */
export const SABRE = { from: 2.8, point: 27.5, back: 3.2, low: -3.2 };
const along = (y) => clamp01((y - SABRE.from) / (SABRE.point - SABRE.from));
const mid = (y) => -SABRE.back * along(y) ** 2;
const sabre = () => ({
  K: 3.1, box: [-1.6, 1.6, -3.6, 28, -5, 4], blend: 0.15, core: SILVER[1],
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => { const t = along(y); const w = 1.05 - 0.25 * t; const v = z - mid(y); const tip = max(0, (t - 0.86) / 0.14); return max(abs(x) - 0.46 + 0.14 * clamp01(v), v - w + tip * w * 0.5, -w + tip * w * 1.5 - v, SABRE.from - y, y - SABRE.point); } },
    path('grip', [[0, -2.2, -0.2], [0, 0, 0.1], [0, 2.4, 0]], 0.62, 0.66, H),
    // A stirrup of silver over his knuckles; the pommel is somebody's head.
    path('silver', [[0, -2.4, 0.2], [0, -2.5, 1.9], [0, -0.6, 2.9], [0, 1.5, 2.6], [0, 2.6, 1]], 0.4, 0.46, H), path('silver', [[0, 2.6, 1.2], [0, 2.7, 0], [0, 2.9, -1.7], [0, 3.6, -2.5]], 0.55, 0.42, H), ell('silver', [0, -2.7, -0.3], [0.85, 0.75, 1], H), slab('silver', [0, 3.2, -0.1], [0.62, 0.9, 1.15], 0.2),
    ell('gem', [0.55, 3, 0], [0.42, 0.55, 0.55], H), ell('gem', [-0.55, 3, 0], [0.42, 0.55, 0.55], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'grip') return wave(y + 0.3 * z, 0.9) < 0.3 ? SILVER[3] : JET[2];
    if (tag === 'gem') return garnet(q);
    if (tag === 'silver') return silver(q, 0.12);
    const v = z - mid(y);
    if (v > 0.5) return SILVER[5];
    // Engraved for the first hand's breadth of it, and blued.
    if (y < 10 && v < 0.3 && v > -0.6) return wave(y + 1.2 * abs(v), 1.5) < 0.42 ? SILVER[5] : 0x2a3050;
    return abs(v + 0.2) < 0.22 && y < 22 ? SILVER[2] : v < -0.6 ? SILVER[3] : SILVER[4];
  },
});
const tassel = () => ({
  K: 2.4, box: [-0.9, 0.9, -5.4, 0.4, -0.9, 0.9], core: WINE[1],
  shapes: [path('cord', [[0, 0, 0], [0, -2.8, 0]], 0.28, 0.28, H), ell('silver', [0, -2.9, 0], [0.55, 0.5, 0.55], H), path('fringe', [[0, -3.2, 0], [0, -5, 0]], 0.42, 0.72, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'silver' ? SILVER[4] : q.tag === 'cord' ? SILVER[3] : wave(atan2(q.x, q.z), PI / 4) < 0.4 ? WINE[2] : WINE[4]),
});
const [gx, gy, gz] = SALVER.glass;
const [cx, cy, cz] = SALVER.flame;
/** The glass, `v` up from its foot: how wide it is there. */
const bowl = (v) => (v < 0.5 ? 1.35 - v * 0.9 : v < 2.2 ? 0.36 : v < 3.2 ? 0.36 + (v - 2.2) * 1.3 : 1.66 + (v - 3.2) * 0.12);
const salver = () => ({
  K: 2.2, box: [-6.4, 6.4, -0.4, 8.2, -6.4, 6.4], blend: 0.1, core: SILVER[1],
  shapes: [
    { tag: 'dish', hard: true, d: (x, y, z) => max(hypot(x, z) - SALVER.r + 0.3, abs(y - 0.5) - 0.42) }, hoop('rim', [0, 1.05, 0], SALVER.r, 0.52, 'y', H), hoop('rim', [0, 0.1, 0], 2.6, 0.4, 'y', H),
    // The glass.
    { tag: 'glass', hard: true, d: (x, y, z) => { const v = y - gy; return max(hypot(x - gx, z - gz) - bowl(v), -v, y - SALVER.full - 0.5, v > 2.9 ? 1.45 - hypot(x - gx, z - gz) - (y < SALVER.full - 0.5 ? 9 : 0) : -9); } },
    // The candle, in its stick.
    { tag: 'stick', hard: true, d: (x, y, z) => { const r = hypot(x - cx, z - cz); const v = y - 1; return max(r - (v < 0.5 ? 1.7 : v < 1.6 ? 0.6 : v < 2.3 ? 1.05 : 0), -v, v - 2.3); } }, path('wax', [[cx, 2.6, cz], [cx, cy - 0.8, cz]], 0.78, 0.72, H), path('wax', [[cx - 0.6, cy - 1, cz + 0.4], [cx - 0.8, cy - 2.8, cz + 0.4]], 0.32, 0.24, H), path('wick', [[cx, cy - 0.9, cz], [cx, cy, cz]], 0.2, 0.2, H),
    // The card.
    { tag: 'card', hard: true, d: (x, y, z) => max(abs(x + 1) - 1.7, abs(abs(z - 3.4) - 0.62 * (2.9 - y)) - 0.26, y - 2.9, 0.8 - y) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'wick') return 0x17110e;
    if (tag === 'wax') return y > cy - 1.6 ? WAX[4] : wax(q, 0.1);
    if (tag === 'card') return z > 3.4 && y < 2.3 && y > 1.2 && wave(y, 0.8) < 0.4 && abs(x + 1) < 1.2 ? JET[1] : LINEN[4];
    if (tag === 'glass') {
      const v = y - gy;
      if (v < 2.6) return q.nx + q.ny > 0.5 ? SILVER[5] : 0xa8bcd0;
      if (y > SALVER.full - 0.05) return 0xdcecf6;
      // The light in it, on the one side.
      return q.nx * 0.7 + q.nz * 0.5 > 0.76 ? 0xff8a80 : q.nx < -0.6 ? GARNET[0] : v < 3.2 ? GARNET[1] : 0xa00c22;
    }
    if (tag === 'dish' && q.ny > 0.4) {
      const r = hypot(x, z);
      if (abs(r - 4.4) < 0.24 || (r > 4.4 && wave(atan2(x, z), PI / 12) < 0.24)) return SILVER[2];
      // Engraved: the letter of the house.
      if (r < 3.2 && abs(abs(x - 0.2) - 0.42 * (z + 1.9)) < 0.36 && z > -1.9 && z < 1.8) return SILVER[1];
      return SILVER[4];
    }
    return tag === 'rim' && wave(atan2(x, z), PI / 14) < 0.34 ? SILVER[2] : silver(q, 0.1);
  },
});
/** The top of what is in the glass, by itself, for it does not keep as still as he does. */
const blood = () => ({
  K: 3, box: [-1.6, 1.6, -0.5, 0.4, -1.6, 1.6], core: GARNET[1], shapes: [{ tag: 'blood', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.42, abs(y + 0.05) - 0.3) }],
  paint: (q) => (q.d > 0 ? 0 : hypot(q.x - 0.5, q.z - 0.5) < 0.42 ? 0xff9a90 : hypot(q.x, q.z) > 1.1 ? GARNET[1] : 0xb4102a),
});
/** A flame, from the end of its wick. */
const flame = () => ({
  K: 3, box: [-1, 1, -0.6, 3.4, -1, 1], core: FLAME[0],
  shapes: [{ tag: 'flame', hard: true, d: (x, y, z) => { const t = clamp01((y + 0.4) / 3.5); return max(hypot(x, z) - 0.78 * sin(PI * min(1, 0.2 + 0.8 * t) ** 0.8) - 0.04, -0.4 - y, y - 3.1); } }],
  paint: (q) => (q.d > 0 ? 0 : FLAME[q.y > 2.3 ? 3 : q.y > 1.5 ? 2 : q.y < 0 ? 2 : hypot(q.x, q.z) < 0.4 ? 0 : 1]),
});

/* ------------------------------------------------------------ all of him ------------------------------------------------------------ */

const ONCE = { chest, hips, skirts, head, jaw, wig, bag, handL, handR, sabre, tassel, salver, blood, flame };
const SIDES = { arm, fore, thigh, shin, foot };
let form = null;
export function footmanForm() {
  if (form) return form;
  const list = Object.entries(ONCE).map(([k, f]) => [k, () => carveForm(f())]);
  for (const [k, f] of Object.entries(SIDES)) for (const s of [1, -1]) list.push([`${k}${s > 0 ? 'R' : 'L'}`, () => carveForm(f(s)())]);
  return (form = joinForms([], FOOT_U, list));
}
