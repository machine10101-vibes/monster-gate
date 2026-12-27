import {
  BONE, EYE, FACE, HAIR, HIDE, JAW, K, TRUNK, armOf, belt, bulk, eyeball, faceC, footC, footOf, foreOf, furC, handOf, jawOf, joinCyclops, lidOf, on, shaggy, shinOf, skinOf, skullAt, skullC, skullOf, thighOf, turns, way, woundOn,
} from './cyclopsForm.js';
import { ell, horn, hoop, loft, path, toneAt, vnoise } from './giantForm.js';
import { cut, hide, lit, metal } from './manForm.js';
import { crackAt, solid, steel } from './plateForm.js';

/**
 * The One-Eyed Brute, carved in pieces over the cyclops of src/entities/cyclopsForm.js: sun-browned hide crossed with old cuts, a
 * bear's skin over his left shoulder with the head still on it, a kilt of whatever he could stitch together, a hunter's helmet
 * swinging at his hip, and a club that was a tree last year and has not noticed that it is dead.
 */
const { abs, atan2, floor, hypot, max, min, sin, PI } = Math;

const TAN = [0x2a150c, 0x4f2b18, 0x774626, 0x9a6437, 0xb8834f, 0xd5a76f];
const PELT = [0x0e0907, 0x1e130d, 0x322016, 0x4a3021, 0x654530, 0x836044];
const BARK = [0x150d08, 0x26190f, 0x3b2818, 0x523a24, 0x6c5034, 0x8a6b48];
const PALE = [0x4a3118, 0x6f4d27, 0x966e39, 0xb58c4e, 0xcfaa6c];
const FLINT = [0x1c1814, 0x332d26, 0x4e463b, 0x6c6353, 0x8f8571, 0xb8ae98];
const RUST = [0x24180f, 0x40291a, 0x5e4430, 0x7c685a, 0x9c9288, 0xc4beb6];
const LEAF = [0x1c3a10, 0x33611a, 0x568c28, 0x86b53c];
const RED = [0x3a0c08, 0x64150d, 0x8e2415, 0xb03a20];

const skin = skinOf(TAN, { furry: 0.62, scars: [
  { pts: [[-1.4, 12.2], [0.6, 9.6], [3.4, 7.4], [6.2, 6.2]], w0: 0.42, w1: 0.2 }, { pts: [[1.2, 12.4], [3, 10.2], [5.8, 8.6]], w0: 0.34, w1: 0.16 }, { pts: [[2.4, 4.6], [4.6, 2.6], [5.2, 0.8]], w0: 0.36, w1: 0.16 },
] });

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

/** How far a point is across the strap that holds the bear on, from his left shoulder to his right hip. */
const across = (x, y) => (y - 8 + 0.86 * x) * 0.76;
const bearIn = (x, y, z) => max(x + 2.6 - (y - 8) * 0.42 - 1.6 * vnoise(y * 0.8, z * 0.4, 0, 3), (z > 0 ? 5 : 1.6) + 2.4 * vnoise(x * 0.9, 1, z * 0.9, 5) - y);
const BODY = bulk();
/** Where his skin is in front, at (x, y). */
const breastAt = (x, y) => { for (let z = 11; z > 0; z -= 0.1) if (BODY.some((s) => s.d(x, y, z) < 0)) return z; return 0; };
/** The claws of the bear that had them, on a cord. */
const CLAWS = [-3, -2, -1, 0, 1, 2, 3].map((i) => { const [x, y] = [i * 1.75, 9.9 + 0.32 * i * i]; return [x, y, breastAt(x, y) + 0.35, 2.7 - abs(i) * 0.25]; });
const chest = () => ({
  K: 1.8, box: [-13.4, 13.4, -2.8, 18.4, -9.6, 11.4], blend: 1.5, core: TAN[0], skin: 1.5,
  shapes: [
    ...BODY, solid('bear', shaggy({ ...TRUNK, d: (x, y, z) => min(TRUNK.d(x, y, z), BODY[2].d(x, y, z) + 0.2, BODY[1].d(x, y, z), BODY[3].d(x, y, z)) }, 1.1, 6), 1, bearIn),
    { tag: 'strap', hard: true, d: (x, y, z) => max(min(...BODY.slice(0, 5).map((s) => s.d(x, y, z))) - 0.85 - (bearIn(x, y, z) < 0 ? 0.5 : 0), abs(across(x, y)) - 1.05, -0.4 - y) },
    ...CLAWS.map(([x, y, z, l]) => path('claw', [[x, y, z], [x * 1.02, y - l * 0.6, z + 0.55], [x * 1.04, y - l, z + 0.2]], 0.5, 0.16, { hard: true })),
    path('cord', [[-7.4, 13.8, 2.6], ...CLAWS.map(([x, y, z]) => [x, y + 0.3, z]), [7.4, 13.8, 2.6]], 0.36, 0.36, { hard: true }),
  ],
  paint: on('chest', (q) => {
    const { x, y, z } = q;
    switch (q.tag) {
      case 'bear': return furC(PELT, q, q.shape.edge(x, y, z) < 0.7 ? 0.2 : 0);
      case 'strap': { const a = across(x, y); const u = (x * 0.62 - y * 0.5) * 0.42 + 40; return abs(a) < 0.62 && abs((u % 1) - 0.5) < 0.17 ? toneAt(BONE, lit(q, 0.1)) : hide(HIDE, q, abs(a) > 0.72 ? -0.26 : 0.1); }
      case 'claw': return toneAt(BONE, lit(q, 0.2 - q.shape.along(x, y, z) * 0.7));
      case 'cord': return HIDE[1];
      default: return skin(q, z < 0 && y > 6 && x > 0 ? -0.04 : 0);
    }
  }),
});

const hips = () => ({
  K: 1.8, box: [-11.4, 11.4, -7.4, 3, -8, 12.2], blend: 1.1, core: HIDE[0], skin: 1.4,
  shapes: [
    loft('cloth', 'y', [[-6, 0, 0.1, 6.6, 5, 5.2], [-2.6, 0, 0.4, 8, 6.8, 5.6], [2.4, 0, 0.6, 8.4, 7.6, 5.4]]), belt(0, 1.7, 0.9), skullAt([0.4, 0.3, 9.7], 1.75),
    path('thong', [[-1.6, 0.9, 9.4], [0.4, 2.2, 9.6], [2.4, 0.9, 9.4]], 0.4, 0.4, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'skull') return skullC(q);
    if (q.tag === 'belt') return abs(q.y) > 1.2 ? HIDE[1] : abs(((way(q) / 3 + 40) % 1) - 0.5) < 0.1 && abs(q.y) < 0.8 ? toneAt(BONE, lit(q, 0)) : hide(HIDE, q, 0.06);
    return q.tag === 'thong' ? HIDE[4] : hide(HIDE, q, -0.24);
  },
});

/** The kilt: nine skins, no two off the same beast, stitched to one another, and a ragged fleece under them. */
const HEM = -10.6;
const SKINS = [HIDE, [0x2a2320, 0x453a33, 0x64574c, 0x877868, 0xa99a88, 0xc8bcaa], [0x2c1408, 0x4e2510, 0x74391a, 0x985327, 0xb87139, 0xd29353], PELT, HIDE, [0x3a2c16, 0x5f4a26, 0x876b39, 0xab8c50, 0xc8aa6c, 0xe0c890]];
const PATCHES = 9;
const skirts = () => {
  const bell = loft('kilt', 'y', [[HEM - 1, 0, 0.2, 11, 9.8, 8.4], [-6, 0, 0.3, 10.2, 9.2, 8], [-2.6, 0, 0.5, 9.2, 8.5, 6.9], [1, 0, 0.7, 8.6, 8.2, 5.9]]);
  const nth = (x, z) => (atan2(x, z) / (2 * PI) + 0.5) * PATCHES;
  const id = (x, z) => ((floor(nth(x, z)) % PATCHES) + PATCHES) % PATCHES;
  const off = (x, z) => abs(nth(x, z) - floor(nth(x, z)) - 0.5);
  const low = (x, z) => { const n = id(x, z); return -7.4 - ((n * 7) % 5) * 0.55 + 1.5 * off(x, z) + 1.5 * vnoise(x * 0.9, n, z * 0.9, 6); };
  return {
    K: 1.75, box: [-12, 12, HEM - 0.6, 1.2, -10, 11.6], blend: 0.2, core: HIDE[0],
    shapes: [
      { tag: 'fleece', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) + 0.5) - 0.62, y + 4.4, HEM + 2.6 * vnoise(x * 1.2, 3, z * 1.2, 8) - y) },
      { tag: 'kilt', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.5 - (id(x, z) % 2) * 0.35) - 0.52, y - 0.6, low(x, z) - y) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'fleece') return furC(PELT, q, y < HEM + 3 ? 0.16 : -0.06);
      const n = id(x, z);
      const o = off(x, z);
      if (o > 0.4 && floor(y * 1.3 + 40) % 2) return BONE[2];
      if (o > 0.45) return HIDE[0];
      const R = SKINS[(n * 5) % SKINS.length];
      if (y - low(x, z) < 0.7) return R[1];
      // Some of them were spotted, some striped.
      if (n % 4 === 1 && vnoise(x * 0.9, y * 0.9, z * 0.9, 9) > 0.66) return R[0];
      if (n % 4 === 2 && abs(((y * 0.42 + 0.3 * sin(o * 9) + 20) % 1) - 0.5) < 0.14) return R[0];
      return R === PELT ? furC(PELT, q, 0.1) : hide(R, q, 0.02);
    },
  };
};

/** The bear's head, lying over the shoulder with its muzzle outward, and the fur that hangs from it over his arm. */
const BEAR_AT = [-9.6, 13.4, 0.2];
const SNOUT = [[-3, 1, 2.2], [-5.6, 0.1, 4], [-7.2, -0.9, 5.2]];
const bear = () => ({
  K, box: [-9.4, 5.6, -7.6, 7, -7.4, 8], blend: 1.3, core: PELT[0], skin: 1.5,
  shapes: [
    shaggy(ell('fur', [-0.6, -1.2, -0.6], [5.2, 4.8, 5.8]), 1.3, 7), ell('head', [-1.8, 1.3, 0.8], [4.2, 3, 4]), path('head', SNOUT, 2.3, 1.45), ell('ear', [0.2, 4.4, 3.4], [1.25, 1.4, 0.9]), ell('ear', [-3.6, 4.4, -1.8], [0.9, 1.4, 1.25]),
    ell('nose', [-7.8, -0.4, 5.7], [0.85, 0.7, 0.9], { hard: true }), ...[[-6.4, -1.8, 5.9], [-7.8, -1.9, 4.4], [-5, -1.3, 5.2], [-6.6, -1.3, 3]].map((p, i) => horn('fang', p, [0, -1, 0], i < 2 ? 1.9 : 1.2, 0.42)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'nose') return 0x0c0a0a;
    if (q.tag === 'fang') return BONE[4];
    if (min(hypot(x + 3.2, y - 2.6, z - 3.4), hypot(x + 5, y - 2.6, z - 0.9)) < 0.85) return 0x0c0706;
    if (q.tag === 'ear') return q.crease < 0.4 && q.nz - q.nx > 0.7 ? PELT[1] : furC(PELT, q, 0.06);
    if (q.tag === 'head') return furC(PELT, q, x + 2.6 - z * 0.4 < -4.6 ? 0.24 : 0.06);
    return furC(PELT, q, y < -4 ? 0.18 : 0);
  },
});

/** A hunter's helmet, the last thing he had of one, on a thong at his hip. */
const TROPHY_AT = [8.6, -0.4, 4.2];
const DOME = loft('helm', 'y', [[-7.4, 0, 0, 2.2, 2.6, 2.3], [-5.8, 0, 0, 2.35, 2.7, 2.4], [-4.2, 0, 0, 2.3, 2.5, 2.4], [-2.8, 0, 0, 1.6, 1.7, 1.7], [-2.2, 0, 0, 0.7, 0.8, 0.8]]);
const trophy = () => ({
  K: 2.4, box: [-3.4, 3.6, -8.4, 0.8, -4.2, 3.6], blend: 0.3, core: 0x120c0a, skin: 1.4,
  shapes: [
    path('thong', [[0, 0.4, -0.4], [0.1, -1.4, 0], [0, -2.6, 0]], 0.36, 0.36, { hard: true }), { ...DOME, hard: true }, { tag: 'comb', hard: true, d: (x, y, z) => max(abs(x) - 0.34, DOME.d(x, y, z) - 0.55, -5.8 - y) }, { tag: 'band', hard: true, d: (x, y, z) => max(DOME.d(x, y, z) - 0.35, abs(y + 5) - 0.42) },
    ...[-0.4, 0.4].map((x) => path('plume', [[x, -2.3, -0.8], [x * 1.6, -1.9, -2.4], [x * 2.4, -4, -3.4], [x * 2, -6.2, -3.4]], 0.62, 0.4, { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'thong') return HIDE[3];
    if (q.tag === 'plume') return toneAt(RED, lit(q, 0.12 * sin(y * 5)));
    // The slit he saw by, and the dent that was the end of him.
    if (z > 0 && ((abs(y + 5.6) < 0.34 && abs(x) < 1.7) || (abs(x) < 0.3 && y < -5.4))) return 0x0a0808;
    if (hypot(x + 1.3, y + 3.9, z - 1.6) < 1.05) return RUST[1];
    return q.tag === 'band' ? metal(RUST, q, -0.06) : steel(RUST, q, vnoise(x, y, z, 11) > 0.62 ? -0.2 : 0.06);
  },
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

const KNOT = [0, 10, -4];
const strand = (q, u) => toneAt(HAIR, lit(q, 0.05 + 0.22 * sin(u)));
const head = () => ({
  K: FACE, box: [-7.4, 7.4, -3.4, 14, -10.8, 7.8], blend: 0.9, core: TAN[0], skin: 1.4,
  shapes: [
    ...skullOf(), hoop('ring', [6, 2.4, -0.6], 0.95, 0.32, 'x'),
    // What hair he has: up in a knot on a finger bone, and down his neck.
    ell('hair', [0, 9, -3.4], [2.8, 2, 2.8], { hard: true }), path('hair', [KNOT, [0, 12, -5.2], [0.4, 12, -7.2], [0.9, 9.6, -8.8], [1, 6.4, -9.2]], 1.35, 0.4, { hard: true }), path('hair', [KNOT, [-0.6, 11.2, -6.2], [-1.4, 10, -8], [-1.7, 7.4, -8.6]], 1.1, 0.35, { hard: true }),
    ...[-2.4, 0, 2.4].map((x) => path('hair', [[x, 7, -5], [x * 1.1, 3.4, -6.4], [x * 1.2, 0.2, -6.6], [x, -2.6, -6]], 1.35, 0.4, { hard: true })),
    hoop('tie', [0, 10.7, -4.4], 1.3, 0.45, 'y'), path('pin', [[-3.6, 9.8, -4], [3.4, 11.2, -4.6]], 0.36, 0.36, { hard: true }), ell('pin', [-3.7, 9.8, -4], [0.7, 0.6, 0.6], { hard: true }), ell('pin', [3.5, 11.2, -4.6], [0.7, 0.6, 0.6], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    switch (q.tag) {
      case 'hair': return strand(q, atan2(x, z + 4) * 9 + (z < -6 ? x * 6 : 0));
      case 'tie': return HIDE[floor(atan2(x, z + 4.4) * 3 + 20) % 2 ? 3 : 1];
      case 'pin': return toneAt(BONE, lit(q, 0.12));
      case 'ring': return metal([0x3a1a08, 0x6a3512, 0x9c5a22, 0xc98338, 0xe8b060], q, 0.1);
      // A cut through the brow, from before he learned to duck.
      default: return faceC(TAN, q, { mark: () => (z > 1 && y > 6.6 && q.tag !== 'bag' ? ((c) => (c < 0.6 ? TAN[5] : c < 1.5 ? TAN[1] : 0))(crackAt([{ pts: [[1.4, 11.4], [2.4, 9], [3, 6.8]], w0: 0.34, w1: 0.34 }], x, y)) : 0) });
    }
  },
});

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

const arm = (s) => () => ({ K, box: [-5.4, 5.4, -11.4, 4.4, -5, 5], blend: 1.2, core: TAN[0], skin: 1.4, shapes: armOf('skin', s), paint: on('arm', skin) });
const fore = (s) => () => {
  const bones = foreOf('skin');
  const [low, high] = s > 0 ? [-9.6, -1.4] : [-9.4, -5.8];
  return {
    K, box: [-4.6, 4.6, -10.8, 2.8, -4.6, 4.6], blend: 1, core: TAN[0], skin: 1.4,
    shapes: [...bones, s > 0 ? woundOn('wrap', bones[0], low, high, 0.75) : { tag: 'beads', hard: true, d: (x, y, z) => max(bones[0].d(x, y, z) - 0.75, low - y, y - high) }],
    paint: on('fore', (q) => {
      if (q.tag === 'wrap') { const t = turns(q); return t < 0.16 ? HIDE[0] : hide(HIDE, q, 0.24 * t - 0.04); }
      // Finger bones in a row round his wrist.
      if (q.tag === 'beads') { const u = (atan2(q.x, q.z) * 2.6 + 40) % 1; return abs(q.y + 7.6) > 1.35 ? HIDE[1] : u < 0.24 ? HIDE[0] : toneAt(BONE, lit(q, abs(abs(q.y + 7.6) - 1) < 0.35 ? 0.14 : -0.04)); }
      return skin(q);
    }),
  };
};
const leg = (s) => () => ({ K, box: [-5.4, 5.4, -10, 3.4, -5.6, 5.6], blend: 1.2, core: TAN[0], skin: 1.4, shapes: thighOf('skin', s), paint: on('thigh', skin) });
const shin = () => () => {
  const bones = shinOf('skin');
  return {
    K, box: [-4.8, 4.8, -8.6, 2.8, -5, 4.8], blend: 1.1, core: TAN[0], skin: 1.4,
    shapes: [...bones, { ...shaggy({ tag: 'fur', d: (x, y, z) => max(bones[0].d(x, y, z) - 0.9, y + 1.2 + 0.5 * vnoise(x * 1.4, 0, z * 1.4, 12), -7.6 - y) }, 0.8, 9), hard: true }, ...[-2.8, -5.8].map((h) => ({ tag: 'tie', hard: true, d: (x, y, z) => max(bones[0].d(x, y, z) - 1.35, abs(y - h - x * 0.14) - 0.42) }))],
    paint: on('shin', (q) => (q.tag === 'fur' ? furC(PELT, q, 0.04) : q.tag === 'tie' ? hide(HIDE, q, 0.3) : skin(q))),
  };
};
const foot = (s) => () => ({ K, box: [-4.4, 4.4, -3.2, 2.8, -4.4, 7.2], blend: 0.8, core: TAN[0], skin: 1.4, shapes: footOf(s), paint: footC(TAN) });
const hand = handOf(TAN);

/* ------------------------------------------------------------ his club ------------------------------------------------------------ */

/** From his fist: where the trunk is thickest, and how far out the end of it is. */
const HEAD = 17;
const TIP = 23.4;
const TREE = loft('bark', 'y', [[-9.8, 0, 0, 1.55, 1.55, 1.55], [-6, 0, 0, 1.3, 1.3, 1.3], [3, 0, 0, 1.4, 1.4, 1.4], [7, 0.2, 0, 2, 2, 2], [11, 0.2, 0.1, 2.9, 2.8, 2.9], [HEAD, -0.2, 0, 3.6, 3.7, 3.5], [21.4, -0.1, 0, 3.4, 3.5, 3.4], [TIP, 0, 0, 2.7, 2.8, 2.7]]);
const STUBS = [[0.7, 8.4, 2.4, 1], [2.9, 11.6, 2.6, 1.15], [4.7, 14.8, 3, 1.3], [1.7, 18.4, 2.6, 1.1]];
const KNAPPED = [[0.1, 14, 0.1], [1.35, 16.4, -0.2], [2.45, 19.6, 0.15], [3.5, 14.6, -0.1], [4.1, 19.4, 0.2], [5.45, 17.6, -0.15]];
const club = () => ({
  K, box: [-7.6, 7.6, -11.2, 26, -7.6, 7.6], blend: 0.9, core: PALE[1], skin: 1.5,
  shapes: [
    // Where the wind broke it off: splinters standing up out of the end.
    { ...TREE, d: (x, y, z) => max(TREE.d(x, y, z), y - TIP + 2.6 * vnoise(x * 1.1, 0, z * 1.1, 13) - 0.4) }, ell('butt', [0, -9.8, 0], [2.1, 1.2, 2.1]),
    ...STUBS.map(([a, y, l, r]) => path('stub', [[sin(a) * 1.4, y, Math.cos(a) * 1.4], [sin(a) * (2.6 + l * 0.5), y + 0.9, Math.cos(a) * (2.6 + l * 0.5)], [sin(a) * (2.6 + l), y + 2, Math.cos(a) * (2.6 + l)]], r, r * 0.72)),
    ...KNAPPED.map(([a, y, t]) => ell('flint', [sin(a) * 3.9, y, Math.cos(a) * 3.9], [0.62, 1.7, 2.3], { hard: true, rot: [t, a, 0] })),
    ...[13.2, 20.6].map((h) => ({ tag: 'rope', hard: true, d: (x, y, z) => max(TREE.d(x, y, z) - 0.62, abs(y - h) - 0.95) })),
    // One twig of it is still trying.
    path('twig', [[2.6, 19.2, 2.2], [4, 21, 3.4], [4.4, 23, 3.6]], 0.38, 0.3, { hard: true }), ...[[4.6, 23.6, 3.8], [3.4, 22.4, 4.6], [5.4, 21.8, 3]].map((p, i) => ell('leaf', p, [0.95, 0.42, 0.7], { hard: true, rot: [0.4 * i, i, 0.5 - 0.5 * i] })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = atan2(x, z);
    switch (q.tag) {
      case 'flint': return steel(FLINT, q, 0.12 * sin(x * 3 + y * 4));
      case 'rope': return abs(((y * 0.9 + a * 1.6 + 40) % 1) - 0.5) < 0.16 ? HIDE[1] : hide(HIDE, q, 0.28);
      case 'leaf': return toneAt(LEAF, lit(q, 0.1));
      case 'twig': return BARK[3];
      case 'stub': return q.shape.along(x, y, z) > 0.97 ? PALE[3] : toneAt(BARK, lit(q, 0.05));
      default: {
        // Bare wood where the bark has gone: at the end of it and in one long wound; hide where he holds it.
        if (y > TIP - 3 + vnoise(a * 2, 0, 0, 14) * 1.6) return toneAt(PALE, lit(q, 0.2 * sin(a * 9)));
        if (y < 5.4 && y > -8.4) { const t = y / 1.5 + a / (2 * PI); return t - floor(t) < 0.18 ? HIDE[0] : hide(HIDE, q, 0.1); }
        if (abs(a - 0.6 - y * 0.05) < 0.26 && y > 6.4 && y < 17) return toneAt(PALE, lit(q, -0.1 + 0.2 * sin(a * 14)));
        const split = abs(sin(a * 4.5 + sin(y * 0.5) * 0.8));
        return split < 0.26 ? BARK[0] : toneAt(BARK, lit(q, 0.06 + (vnoise(a * 4, y * 0.4, 0, 15) - 0.5) * 0.5));
      }
    }
  },
});

/** Where the pieces that are his own hang; `club`: from where to where along it he strikes with it. */
export const BRUTE_AT = { jaw: JAW, eye: EYE, bear: BEAR_AT, trophy: TROPHY_AT, club: [HEAD - 5, TIP] };
const PIECES = { chest, hips, skirts, bear, trophy, head, jaw: jawOf(TAN, { stubble: 0.34, tusk: 2 }), eye: eyeball(), lid: lidOf(TAN), club, arm, fore, thigh: leg, shin, foot, handR: hand(1), handL: hand(-1) };

let form = null;
export function cyclopsBruteForm() {
  return (form ||= joinCyclops(PIECES, ['chest', 'hips', 'skirts', 'bear', 'trophy', 'head', 'jaw', 'eye', 'lid', 'club']));
}

