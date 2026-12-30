import { carveEven, carveForm, clamp01, ell, finish, horn, joinSteps, less, loft, path, pair, toneAt, vnoise } from './giantForm.js';
import { AMBER, GOLD, HIDE, LACQUER, facets, frac, fur, gold, hide, ivory, lacquer, shellHorn, tri } from './ironhidePaint.js';

/**
 * The Tusk Beetle, carved in pieces: a horned beetle the size of an ox. A shield of a neck with two horns that reach out
 * over its head, a third horn on its nose, forked, to meet them; ivory tusks hung either side of its mouth, that open and
 * shut; ruby eyes; feelers that end in fans; two wing cases that lift off a pair of amber wings; shovels on its forelegs, and
 * a belly in bands with the light of the amber between them.
 *
 * One unit is 0.05 m, +z the way it faces, x > 0 its left. The body is carved where it stands over the ground; a leg is
 * carved hanging straight down from its hip, its outer side towards +z, and is turned out from the body by its hip
 * (src/entities/tuskBeetle.js).
 */
const { abs, atan2, hypot, max, min, sin } = Math;
const K = 1.9;

/** Where the joints are, over the ground, and the legs, from the front: hip, which way it points (from straight ahead), how far out it stands, and its bones. */
export const BEETLE = {
  body: [0, 12, -2], chest: [0, 13, 7], head: [0, 11.4, 17.5], tusk: [3.6, 8.8, 24], feeler: [4.2, 15.6, 22.6], fan: [10.6, 18, 28.6],
  belly: [0, 12, -3], case: [3.4, 21, 6.2], wing: [3.4, 19.2, 3.4],
  legs: [
    { on: 'chest', hip: [6.4, 8.8, 12.4], out: 0.78, stand: 14.6, upper: 10, lower: 11.6 },
    { on: 'body', hip: [7.6, 9, 2.4], out: 1.45, stand: 15, upper: 11.4, lower: 13 },
    { on: 'body', hip: [7.2, 9, -7.6], out: 2.26, stand: 17, upper: 12.6, lower: 15 },
  ],
  /** How high the ankle is off the ground. */
  sole: 1.2,
};

/* ------------------------------------------------------------ its back ------------------------------------------------------------ */

const DOME = [
  [-25.4, 0, 12.4, 2.6, 3, 2], [-23, 0, 12.6, 6.6, 6.4, 3], [-18, 0, 12.8, 10.6, 10.2, 3.6], [-11, 0, 13, 12.7, 12.4, 4], [-4, 0, 13, 13.1, 12.9, 4],
  [2, 0, 13, 12.3, 12.1, 4], [6.4, 0, 13, 10.4, 10.4, 4], [8.6, 0, 13, 8.8, 9, 3.6],
];
/** How far round the dome from the seam a point is: 0 at the seam, 1.57 at the rim. */
const round = (x, y) => atan2(abs(x), max(0.01, y - 11.6));
const dome = loft('case', 'z', DOME, { hard: true });
/** What a wing case is hollowed by. */
const under = loft('under', 'z', DOME.map(([z, x, y, w, u, d]) => [z, x, y, max(0.6, w - 1.25), max(0.6, u - 1.25), d]));
/** How many ribs there are to a radian of it; between them run rows of pits. */
const RIBS = 5.4;
/** A turned-out rim runs along the bottom of it. */
const shell = {
  tag: 'case', hard: true,
  d(x, y, z) {
    const lip = max(0, 1 - abs(y - 11.2) / 1.5) * 0.7;
    return max(dome.d(x, y, z) - lip, 10.1 - y);
  },
};
const HORNS = [[-15.2, 0.95, 4], [-8.6, 1.02, 5.2], [-1.8, 1.02, 5.8]];
/** Where the dome's skin is, `a` round from the seam at `z`. */
function onDome(a, z, more = 0) {
  let r = 4;
  for (let i = 0; i < 14; i++) r -= dome.d(sin(a) * r, 11.6 + Math.cos(a) * r, z);
  return [sin(a) * (r + more), 11.6 + Math.cos(a) * (r + more), z];
}
/** The left wing case. */
const wingCase = () => ({
  K, pivot: BEETLE.case, box: [0, 16.4, 9, 32, -27, 9.4], blend: 0.4, core: HIDE[0], skin: 0.7,
  shapes: [
    less(shell, under, { d: (x) => x - 0.16 }),
    ell('hump', [7.8, 21, 3], [2.6, 2, 3.2]),
    ...HORNS.map(([z, a, len]) => horn('horn', onDome(a, z, -0.8), [sin(a), Math.cos(a) * 1.1, -0.5], len, 1.55, [0, 0.4, -len * 0.42])),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'horn') return shellHorn(q, 0.3);
    // Inside, it is bare and dark.
    if (dome.d(x, y, z) < -0.7) return HIDE[2];
    if (x < 0.75) return gold(q, 0.12);
    if (y < 12) return y < 10.7 ? GOLD[1] : gold(q, 0.04);
    if (y < 12.5) return LACQUER[0];
    if (tag === 'hump') return lacquer(q, 0.12);
    const a = round(x, y);
    const groove = tri(a * RIBS + 0.5) < 0.2;
    // The amber it was born in shows through the pits of two of the grooves, more of them towards its tail.
    const row = Math.floor(a * RIBS);
    if (groove) return (row === 2 || row === 5) && frac(z / 2.6 + row * 0.4) < 0.42 && z < 3 - row && z > -21 ? AMBER[z < -9 ? 2 : 1] : LACQUER[1];
    // Clouds of black over the wine, as on the backs of the great beetles.
    const cloud = vnoise(x * 0.16, y * 0.16, z * 0.13, 411) + 0.22 * ramp(4, 10, z) + 0.2 * ramp(-19, -24, z);
    return lacquer(q, cloud > 0.6 ? -0.24 : cloud > 0.56 ? -0.1 : 0.03);
  },
});
const ramp = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A wing, folded straight back under its case: a clear honey-coloured leaf on a dark rib, with veins that fan out from its root. The left one. */
const WING = 24;
const wing = () => ({
  K, pivot: [0, 0, 0], box: [-2, 10.4, -1.2, 1.4, -WING - 1, 1.6], blend: 0.2, core: 0x3a1a0a,
  shapes: [{
    tag: 'wing', hard: true,
    d(x, y, z) {
      const t = clamp01(-z / WING);
      const far = 0.8 + 8.6 * sin(t ** 0.8 * Math.PI) ** 0.62;
      const near = -0.7 - 0.5 * sin(t * Math.PI) + 3 * max(0, t - 0.86) * 7;
      const edge = max(x - far, near - x, z - 0.8, -z - WING);
      return max(abs(y - 0.12) - (edge > -0.9 && x < 0.6 ? 0.5 : 0.24), edge * 0.7);
    },
  }],
  paint(q) {
    if (q.d > 0.05) return 0;
    const { x, z } = q;
    const t = -z / WING;
    if (x < 0.35 || z > -1) return LACQUER[2];
    const a = atan2(x + 0.6, -z + 2);
    const vein = [0.13, 0.28, 0.46, 0.7].some((at) => abs(a - at) * hypot(x, z - 2) < 0.29) || (t > 0.3 && abs(frac(hypot(x, z) / 7 + Math.floor((a - 0.13) * 6) * 0.37) - 0.5) < 0.034);
    return vein ? 0x5a2410 : [0xc88a3c, 0xdca650, 0xecc47c, 0xf4dca8][Math.floor(clamp01(t * 0.7 + 0.1 + x * 0.03) * 3.99)];
  },
});

/* ------------------------------------------------------------ its body ------------------------------------------------------------ */

const tuft = (p, d, len, r, k, bend = [0, 0, 0]) => Object.assign(horn('lock', p, d, len, r, bend), { k });
/** What the legs and the wing cases are hung on, and the gold wedge between the cases. */
const trunk = () => ({ even: true,
  K: 1.5, pivot: BEETLE.body, box: [-12, 12, 4, 25.6, -11.5, 10], blend: 1, core: HIDE[0],
  shapes: [
    ell('hide', [0, 11.6, -1.4], [9.6, 5.8, 9.4]), ell('back', [0, 15.6, -1], [8.6, 5.4, 9]),
    ...BEETLE.legs.slice(1).map(({ hip: [x, y, z] }) => pair(ell('socket', [x - 1.2, y - 0.6, z], [2.9, 2.4, 2.7], { hard: true }))),
    ell('keel', [0, 6.6, -1], [1.5, 1.2, 8], { hard: true }),
    { tag: 'wedge', hard: true, d: (x, y, z) => max((abs(x) - (z - 0.6) * 0.42) * 0.9, abs(y - 24.2 + (z - 5) ** 2 * 0.02) - 0.75, z - 7.6) },
    ...Array.from({ length: 4 }, (_, i) => pair(tuft([1 + i * 2.2, 19.6 - i * 0.7, 6.4], [0.2, 0.7, 0.8], 2.6, 1.05, i))),
  ],
  paint(q) {
    if (q.tag === 'lock') return fur(q);
    if (q.tag === 'wedge') return abs(q.x) > (q.z - 0.6) * 0.42 - 0.7 || q.z > 6.8 ? gold(q, 0.1) : lacquer(q, 0.1);
    if (q.tag === 'socket' || q.tag === 'keel') return q.crease > 0.62 ? gold(q, 0.1) : lacquer(q, 0.12);
    return HIDE[q.d > 0 ? 0 : q.tag === 'back' ? (tri(q.z / 3.2) < 0.3 ? 1 : 2) : q.ny > 0 ? 2 : 1];
  },
});

const BELLY = [[-24, 0, 12.6, 3, 3, 2.6], [-21, 0, 12.6, 6.8, 4.6, 4.4], [-15, 0, 12.6, 9.6, 6, 6], [-8, 0, 12.6, 10.4, 6.6, 6.4], [-1, 0, 12.6, 9.4, 6, 6]];
/** Its belly: bands that lap one another, and slide on one another as it breathes. */
const BAND = (z) => frac((z + 25.6) / 3.8);
const belly = () => {
  const base = loft('band', 'z', BELLY, { hard: true });
  return { even: true,
    K: 1.6, pivot: BEETLE.belly, box: [-12, 12, 5, 21, -26, 0], blend: 0.4, core: HIDE[0],
    shapes: [{ ...base, d: (x, y, z) => base.d(x, y, z) - 0.75 * BAND(z) ** 1.6 + (BAND(z) < 0.12 ? 0.3 : 0) }],
    paint(q) {
      if (q.d > 0) return 0;
      const f = BAND(q.z);
      if (q.y > 14.6) return HIDE[f < 0.24 ? 1 : 2];
      if (f < 0.13) return vnoise(q.x * 0.35, q.y * 0.35, q.z * 0.1, 413) > 0.42 ? AMBER[1] : LACQUER[0];
      if (f > 0.86) return gold(q);
      return lacquer(q, f < 0.3 ? -0.2 : q.ny < -0.4 ? 0.2 : 0.06);
    },
  };
};

/* ------------------------------------------------------------ its shield ------------------------------------------------------------ */

const PRO = [[6.6, 0, 13.4, 11.2, 10.6, 4], [8.2, 0, 13.4, 12.4, 12, 4.6], [11.4, 0, 13.2, 12.2, 12.4, 5], [14.8, 0, 12.8, 10.6, 11.2, 5], [17.6, 0, 12.4, 8.4, 8.6, 4.8], [19.4, 0, 12.2, 6.8, 6.6, 4.4]];
const pro = loft('shield', 'z', PRO, { hard: true });
/** Its long horns: up from the shield and out over its head, bent down a little at the tips. */
const BROW = [[4.6, 21.4, 11.6], [6.6, 25.8, 16.2], [8.2, 28, 22], [7.4, 27.6, 28.6], [5, 25.2, 33.8]];
const chest = () => {
  const collar = Array.from({ length: 12 }, (_, i) => {
    const a = 0.1 + (i / 11) * 2.5;
    const long = 2.6 + frac(i * 0.618) * 2.2;
    return pair(tuft([sin(a) * 6.4, 12.2 + Math.cos(a) * 6.2, 18], [sin(a) * 0.32, Math.cos(a) * 0.32 - 0.1, 1], long, 1.35, i + 40, [sin(a) * 0.3, -0.8, 0]));
  });
  return { even: true,
    K, pivot: BEETLE.chest, box: [-18, 18, 4, 31, 4.6, 34.4], blend: 0.8, core: HIDE[0], skin: 0.8,
    shapes: [
      {
        ...pro,
        // A furrow down the middle of it, and a turned-up rim all the way round.
        d: (x, y, z) => max(pro.d(x, y, z) + (y > 16 ? 0.55 * max(0, 1 - abs(x) / 1.3) : 0) - 0.55 * max(0, 1 - abs(z - 7.4) / 1.1) - 0.5 * max(0, 1 - abs(z - 18.9) / 0.9), 8.6 - y),
      },
      ell('hide', [0, 10.4, 12.4], [8.6, 5.2, 6.4]),
      pair(path('horn', BROW, 2.7, 0.2, { hard: true, pow: 0.9 })),
      pair(ell('shoulder', [5, 21.4, 12], [3.3, 2.6, 3.4])),
      pair(horn('spike', [11.4, 13.4, 9.4], [1, 0.1, 0.1], 5, 1.7, [0, 0.8, -2.6])),
      pair(horn('spike', [10.6, 17.6, 9.8], [1, 0.75, 0], 3.2, 1.25, [0, 0.2, -1.4])),
      pair(ell('socket', [5.4, 8.2, 12.4], [2.8, 2.4, 2.7], { hard: true })),
      ...collar,
    ],
    paint(q) {
      const { x, y, z, tag } = q;
      const a = abs(x);
      if (tag === 'lock') return fur(q);
      if (tag === 'horn') {
        const t = q.shape.along(a, y, z);
        return t > 0.4 && t < 0.455 ? (q.d > 0 ? 0 : t < 0.41 || t > 0.446 ? GOLD[0] : gold(q, 0.14)) : t > 0.44 ? ivory(q, 9) : lacquer(q, 0.08);
      }
      if (tag === 'spike') return shellHorn(q, 0.24);
      if (tag === 'socket') return q.crease > 0.62 ? gold(q, 0.1) : lacquer(q, 0.12);
      if (tag === 'hide') return hide(q);
      if (q.d > 0) return 0;
      if (z < 7.9 || z > 18.6 || (y < 9.6 && y > 8.8)) return gold(q, 0.08);
      if (z < 8.5 || z > 18.1) return LACQUER[0];
      if (y < 8.8) return hide(q);
      if (a < 0.5 && y > 16) return LACQUER[0];
      if (tag === 'shoulder') return lacquer(q, 0.1);
      // Black flames down it from back to front, as on the shields of the great beetles.
      const w = round(x, y) * 7.4 + (vnoise(x * 0.3, y * 0.3, z * 0.3, 414) - 0.5) * 1.2;
      const t = clamp01((z - 8.4) / 10);
      const flame = [[1.7, 0.7, 0.8], [5, 1.2, 0.95], [8.6, 1.3, 0.7]].some(([at, wide, long]) => abs(w - at) < wide * (1 - (t / long) ** 1.6));
      return lacquer(q, flame ? -0.3 : 0.05);
    },
  };
};

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

const EYE = [5.7, 12.5, 24];
/** The horn on its nose, and the two prongs it ends in. */
const NOSE = [[0, 13.4, 25.6], [0, 17.4, 29.8], [0, 22, 31.6], [0, 26, 30.6]];
const head = () => ({ even: true,
  K: 2.1, pivot: BEETLE.head, box: [-9.4, 9.4, 4, 31.6, 14.6, 34], blend: 1, core: LACQUER[0], skin: 0.8,
  shapes: [
    ell('skull', [0, 11.6, 20.6], [6, 5.2, 5.6]), ell('skull', [0, 10.8, 25], [4.8, 3.9, 3.6]),
    // The scoop of its nose, turned up at the edge.
    { tag: 'scoop', hard: true, d: (x, y, z) => max(abs(y - 9.6 - (z - 25) ** 2 * 0.05 - x * x * 0.02) - 0.62, hypot(x * 0.86, max(0, z - 25)) - 4.8, 22 - z) },
    path('nose', NOSE, 2.5, 0.95, { hard: true }),
    pair(path('prong', [[0, 25.4, 30.9], [1.2, 27.6, 30.2], [2.7, 29.6, 30.4]], 1.15, 0.34, { hard: true })),
    pair(ell('ring', [EYE[0] - 0.5, EYE[1], EYE[2] - 1.3], [2.5, 2.8, 2.4], { hard: true })),
    pair(ell('eye', EYE, [2.15, 2.15, 2.2], { hard: true })),
    pair(path('brow', [[3, 14.2, 25.6], [5.6, 15.3, 24.6], [7.9, 14.6, 21.4]], 0.85, 0.5, { hard: true })),
    pair(ell('root', [3.7, 8.9, 23.8], [2.7, 2.6, 2.4], { hard: true })),
    pair(path('jaw', [[1.5, 7.4, 24], [2.2, 6.2, 27], [0.7, 5.8, 29]], 1.05, 0.4, { hard: true })),
    ...Array.from({ length: 5 }, (_, i) => pair(tuft([0.7 + i * 1.2, 7.8 + i * 0.2, 22.2 - i * 0.7], [0.1, -1, 0.35], 3.4, 0.95, i + 80))),
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'lock') return fur(q);
    if (tag === 'eye') return facets(q, EYE);
    if (tag === 'ring') return gold(q, -0.04);
    if (tag === 'brow') return gold(q, 0.08);
    if (tag === 'root') return q.crease > 0.6 ? GOLD[1] : gold(q);
    if (tag === 'nose') return shellHorn(q, 0.62);
    if (tag === 'prong') return q.d > 0 ? 0 : toneAt([0xab9160, 0xd0ba88, 0xe9d8ae, 0xf9f0d6], clamp01(0.3 + q.shape.along(abs(x), y, z) * 0.6 + q.ny * 0.2));
    if (tag === 'jaw') return hide(q, 0.2);
    if (tag === 'scoop') return hypot(x * 0.86, max(0, z - 25)) > 4 ? gold(q) : lacquer(q, 0.06);
    if (y < 8) return hide(q);
    const line = abs(abs(x) - 2.9 - max(0, 22 - z) * 0.14);
    return y > 12.6 && line < 0.24 ? gold(q, 0.1) : lacquer(q, 0.06);
  },
});
/** The left tusk: out, down and forward, then in and up, with a spur on the inside to grip by. */
const TUSK = [[3.6, 8.8, 24], [7.6, 6.6, 29], [9.6, 6.4, 34.4], [8.4, 9, 39.4], [4.8, 13.6, 42.8]];
const tusk = () => ({
  K: 2.1, pivot: BEETLE.tusk, box: [0, 13, 2.6, 16, 20.6, 45], blend: 0.4, core: 0x4e3a20,
  shapes: [path('tusk', TUSK, 2.7, 0.34, { hard: true, pow: 1.25 }), horn('spur', [8.6, 6.8, 33.4], [-1, 0.5, 0.5], 3.6, 1.2, [0, 0.6, 0])],
  paint(q) {
    if (q.tag === 'spur') return ivory(q, 3);
    const t = q.shape.along(q.x, q.y, q.z);
    // An old band of gold, where somebody once thought to tame it, and the scratches of a life underground.
    if (t > 0.36 && t < 0.41) return q.d > 0 ? 0 : t < 0.368 || t > 0.402 ? GOLD[0] : gold(q, 0.16);
    const cut = t > 0.45 && t < 0.8 && abs(frac((q.z + q.y * 0.6 + q.x * 0.3) / 3.1) - 0.5) < 0.05 && vnoise(q.x, q.y, q.z * 0.4, 415) > 0.5;
    return cut ? (q.d > 0 ? 0 : 0x8f7748) : ivory(q, 13, 0.12);
  },
});
const feeler = () => ({
  K, pivot: BEETLE.feeler, box: [2.6, 12.4, 13.6, 20, 20.8, 30.2], blend: 0.3, core: LACQUER[0],
  shapes: [path('feeler', [BEETLE.feeler, [6.6, 17.4, 24.4], [8.8, 18.2, 26.4], BEETLE.fan], 0.72, 0.52, { hard: true }), ell('knob', BEETLE.feeler, 1.05, { hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'knob' ? gold(q) : tri(q.shape.along(q.x, q.y, q.z) * 6) < 0.34 ? gold(q) : lacquer(q, 0.1)),
});
/** Three leaves that it spreads to smell with. */
const fan = () => ({
  K: 2.4, pivot: BEETLE.fan, box: [9.6, 17.6, 14, 22, 27, 33.8], blend: 0.2, core: LACQUER[2],
  shapes: [-1, 0, 1].map((i) => ell('leaf', [12.6, 18 + i * 1.7, 30.4 - abs(i) * 0.3], [2.9, 0.46, 1.15], { hard: true, rot: [0, -0.7, i * 0.5] })),
  paint: (q) => (q.d > 0 ? 0 : hypot(q.x - 10.6, q.z - 28.6) > 4.3 ? gold(q, 0.06) : LACQUER[q.ny > 0 ? 3 : 2]),
});

/* ------------------------------------------------------------ its legs ------------------------------------------------------------ */

/** A thigh, `long`: flat and broad in the middle, with a gold rim along the top, a round gold cap at the knee with a spur on it, and a fringe under. */
const femur = (long, n) => () => ({
  K, box: [-2.8, 2.8, -long - 2.6, 2.2, -5.6, 5.4], blend: 0.6, core: LACQUER[0],
  shapes: [
    loft('leg', 'y', [[-long - 0.2, 0, 0, 1, 1.1, 1.1], [-long + 2, 0, 0, 1.35, 1.6, 1.5], [-long * 0.52, 0, 0, 1.9, 2.8, 2.4], [-long * 0.2, 0, 0, 1.7, 2.2, 2], [1.2, 0, 0, 0.9, 1.1, 1.1]]),
    ell('knee', [0, -long, 0], [1.75, 1.85, 2], { hard: true }),
    horn('spur', [0, -long, 1.4], [0, -0.35, 1], 3.6 - n * 0.3, 1.05, [0, 0.9, 0]),
    ...Array.from({ length: 5 }, (_, i) => tuft([(i % 2 ? 0.7 : -0.7), -long * (0.16 + i * 0.15), -1.5], [0, -0.55, -1], 2.9, 0.85, i + n * 9)),
  ],
  paint(q) {
    if (q.tag === 'lock') return fur(q);
    if (q.tag === 'spur') return ivory(q, 4);
    if (q.tag === 'knee') return gold(q, 0.02);
    const t = -q.y / long;
    // The rim of it, and a black flame down its side.
    if (q.z > 1.2 && abs(q.x) < 0.5 && t > 0.2 && t < 0.86) return gold(q, 0.06);
    return lacquer(q, abs(q.z) < 0.9 * (1 - ((t - 0.5) / 0.32) ** 2) ? -0.24 : 0.1);
  },
});
/** A shin, `long`: bowed out, thin at the knee and broad at the end, with spines down its outer edge, and on a foreleg three teeth of a shovel. */
const shin = (long, n) => () => {
  const digs = n === 0;
  const wide = digs ? 2.8 : 1.75;
  const bow = (t) => sin(t * Math.PI) * 1.3;
  const row = (t, w, d) => [-long * t, 0, bow(t), w, d, d * 0.8];
  return {
    K, box: [-2.6, 2.6, -long - 1.4, 2, -4.4, 7.4], blend: 0.5, core: LACQUER[0],
    shapes: [
      loft('leg', 'y', [row(0.98, 0.95, 1.1), row(0.84, 1.15, wide), row(0.6, 1.2, wide * 0.82), row(0.3, 1.05, 1.25), row(0, 0.8, 0.9)]),
      ell('ankle', [0, -long + 0.3, 0], [1.25, 1.2, 1.3], { hard: true }),
      ...(digs
        ? [[0.9, 3.6, 1.5], [0.66, 3.2, 1.35], [0.44, 2.4, 1.1]].map(([t, len, r]) => horn('tooth', [0, -long * t + 0.4, bow(t) + wide * 0.5], [0, -0.55, 1], len, r, [0, -0.6, 0]))
        : [[0.88, 2.7], [0.66, 2.7], [0.44, 2.3]].map(([t, len]) => horn('spine', [0, -long * t + 0.4, bow(t) + 0.8], [0, -0.8, 1], len, 0.74))),
      horn('spine', [0, -long + 1.6, -0.8], [0, -1, -0.8], 2.4, 0.66),
      ...Array.from({ length: 4 }, (_, i) => tuft([0, -long * (0.24 + i * 0.16), bow(0.24 + i * 0.16) - 0.8], [0, -0.8, -1], 2.1, 0.7, i + n * 9 + 50)),
    ],
    paint(q) {
      if (q.tag === 'lock') return fur(q);
      if (q.tag === 'tooth') return ivory(q, 3);
      if (q.tag === 'spine') return shellHorn(q, 0.2);
      if (q.tag === 'ankle') return gold(q, 0.02);
      return lacquer(q, abs(q.x) < 0.5 && q.z > 0 ? 0.24 : 0.08);
    },
  };
};
/** A foot: four beads and a pair of hooks, flat on the ground and pointing out. */
const tarsus = () => ({
  K, box: [-2.4, 2.4, -1.2, 1.6, -1.4, 8], blend: 0.3, core: LACQUER[0],
  shapes: [
    ...[[0.2, 1.1], [1.8, 1], [3.2, 0.92], [4.5, 0.86]].map(([z, r], i) => ell('bead', [0, -1.05 + r, z], [r, r, r * 0.95], { hard: true })),
    ...[-1, 1].map((s) => path('claw', [[s * 0.3, -0.3, 4.9], [s * 1.1, 0.1, 6], [s * 1.4, -0.75, 7.3]], 0.62, 0.26, { hard: true })),
  ],
  paint: (q) => (q.tag === 'claw' ? ivory(q, 3) : q.crease > 0.7 ? GOLD[1] : lacquer(q, 0.1)),
});

/** Every piece of it, to be carved by its joint: the left ones of each pair. One that is dressed adds to these (src/entities/battleBeetleForm.js). */
const PIECES = {
  body: trunk, belly, chest, head, caseL: wingCase, wingL: wing, tuskL: tusk, feelerL: feeler, fanL: fan,
  ...Object.assign({}, ...BEETLE.legs.map(({ upper, lower }, i) => ({ [`femurL${i}`]: femur(upper, i), [`shinL${i}`]: shin(lower, i), [`footL${i}`]: tarsus }))),
};
const cut = (piece) => (piece.even ? carveEven : carveForm)(piece);
/** Carves them a piece at a time; `dress(id, piece)` may add to each, and `more` are pieces besides ([joint, piece, options]). */
export const beetleSteps = (dress = (id, piece) => piece, more = []) => joinSteps([], 0.05, [
  ...Object.entries(PIECES).map(([id, piece]) => [id, () => cut(dress(id, piece())), /L\d?$/.test(id) ? { twin: id.replace(/L(\d?)$/, 'R$1') } : undefined]),
  ...more.map(([id, piece, o]) => [id, () => cut(piece()), o]),
]);

let form = null;
export const tuskBeetleForm = () => (form ??= finish(beetleSteps()));
