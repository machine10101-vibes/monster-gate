import {
  BONE, EYE, FACE, HIDE, JAW, TRUNK, armOf, belt, bulk, eyeball, faceC, footC, footOf, foreOf, handOf, jawOf, joinCyclops, lidOf, on, shinOf, skinOf, skullOf, thighOf,
} from './cyclopsForm.js';
import { clamp01, ell, horn, hoop, loft, path, toneAt, vnoise } from './giantForm.js';
import { hash3 } from '../engine/voxel.js';
import { cut, hide, lit, metal, worked } from './manForm.js';
import { steel } from './plateForm.js';

/**
 * Brakk, the Herdmaster, carved in pieces over the cyclops of src/entities/cyclopsForm.js: russet hide under the fleece of the
 * greatest ram he ever had, its forelegs knotted on his breast and its skull on his head with the horns still curling, a grey beard
 * in three plaits, a crook cut from a whole ash and shod in iron, and at his hip a pouch with this spring's lamb in it.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin, PI } = Math;

const K = 2.15;
const RUSSET = [0x26120a, 0x482414, 0x6b3a21, 0x8a5232, 0xa76d46, 0xc48e63];
const FLEECE = [0x33281c, 0x5c4a35, 0x877153, 0xad9674, 0xcdb995, 0xe6d8b8];
const GREY = [0x221d19, 0x3b342d, 0x5a5147, 0x7c7265, 0xa09587, 0xc2b8a8];
const COPPER = [0x2e1206, 0x5c270d, 0x93441a, 0xc26a2c, 0xe59a54, 0xffd096];
const IRON = [0x16130f, 0x2b2620, 0x453e36, 0x645b50, 0x8b8072, 0xb9ad9b];
const ASH = [0x2c1d10, 0x4a321c, 0x6c4c2c, 0x8e683f, 0xad8656, 0xc9a574];
const HOOF = [0x0c0908, 0x1a1412, 0x2c2320, 0x453833];
const FACED = [0x0d0b0b, 0x1b1716, 0x2d2725, 0x433a36, 0x5e534c];

/** Wool, in round curls that lie as they like: 0 between them, 1 at the top of one. `size`: how big they are. */
const wool = (x, y, z, size = 1.9, seed = 1) => {
  const [u, v, w] = [x / size, y / size, z / size];
  const [i, j, k] = [floor(u - 0.5), floor(v - 0.5), floor(w - 0.5)];
  let near = 9;
  for (let a = i; a < i + 2; a++) for (let b = j; b < j + 2; b++) for (let c = k; c < k + 2; c++) {
    const h = hash3(a, b, c, 700 + seed);
    near = min(near, hypot(u - a - 0.5 - 0.62 * (h - 0.5), v - b - 0.5 - 0.62 * ((h * 37) % 1 - 0.5), w - c - 0.5 - 0.62 * ((h * 91) % 1 - 0.5)));
  }
  return max(0, 1 - near * near * 1.5);
};
const woolly = (s, amp = 1.2, size = 1.9, seed = 1) => worked(s, (x, y, z) => amp * (wool(x, y, z, size, seed) - 0.45));
const woolC = (ramp, q, more = 0, size = 1.9, seed = 1) => toneAt(ramp, lit(q, more + (wool(q.x, q.y, q.z, size, seed) - 0.62) * 0.75 + (vnoise(q.x * 0.22, q.y * 0.22, q.z * 0.22, 69) - 0.5) * 0.4, { mottle: 0.1, fold: 0.2 }));

const skin = skinOf(RUSSET, { furry: 0.5 });

/* ------------------------------------------------------------ his body ------------------------------------------------------------ */

const BODY = bulk();
const bodyD = (x, y, z) => { let d = 9; for (const s of BODY) d = min(d, s.d(x, y, z)); return d; };
const breastAt = (x, y) => { for (let z = 11; z > 0; z -= 0.1) if (bodyD(x, y, z) < 0) return z; return 0; };
/** Where the fleece lies: over his shoulders and down his back, open over the breast; below 0 where it is. */
const fleeceIn = (x, y, z) => max(z > -1 ? 2.2 + (16 - y) * 0.52 - abs(x) + 0.7 * vnoise(y, x, 0, 71) : -9, (z > 0 ? 9.4 - 0.4 * (abs(x) - 6) : -1) + 1.4 * vnoise(x * 0.8, 2, z * 0.8, 72) - y);
/** The forelegs of it, crossed and knotted through a copper ring. */
const KNOT = [0, 8.6, breastAt(0, 8.6) + 1.3];
const SHANKS = [1, -1].map((s) => [[s * 7, 13.6, 5.2], [s * 3.6, 10.8, breastAt(s * 3.6, 10.8) + 0.8], [KNOT[0], KNOT[1], KNOT[2]], [-s * 1.9, 6, KNOT[2] + 0.5], [-s * 2.5, 2.8, breastAt(-s * 2.5, 2.8) + 1.1]]);
/** The strap of the pouch, from his right shoulder to his left hip. */
const across = (x, y) => (y - 6.4 - 0.78 * x) * 0.78;
const chest = () => ({
  K, box: [-13.6, 13.6, -2.8, 19, -10.6, 11.6], blend: 1.5, core: RUSSET[0], skin: 1.6,
  shapes: [
    ...BODY, // (Under the pelt that hangs down his back there is nothing to see of it.)
    { tag: 'fleece', hard: true, d: (x, y, z) => max(bodyD(x, y, z) - 0.8 - (z < -4 && y < 9 ? 0 : 1.3 * (wool(x, y, z) - 0.4)), fleeceIn(x, y, z)) },
    { tag: 'strap', hard: true, d: (x, y, z) => max(bodyD(x, y, z) - (fleeceIn(x, y, z) < 0.6 ? 2 : 0.75), abs(across(x, y)) - 0.95, -0.6 - y) },
    ...SHANKS.map((p) => path('shank', p, 1.25, 0.85, { hard: true })), ell('shank', KNOT, [1.6, 1.5, 1.1], { hard: true }),
    ...SHANKS.map((p) => { const [x, y, z] = p.at(-1); return { ...ell('hoof', [x, y - 1, z], [1.15, 1.5, 1.05], { hard: true }), x }; }),
    hoop('ring', [KNOT[0], KNOT[1], KNOT[2] + 0.2], 1.7, 0.5, 'z'),
  ],
  paint: on('chest', (q) => {
    const { x, y, z } = q;
    switch (q.tag) {
      case 'fleece': return fleeceIn(x, y, z) > -0.5 ? toneAt(FLEECE, lit(q, -0.3)) : woolC(FLEECE, q, z < 0 ? -0.02 : 0.04);
      case 'strap': { const a = across(x, y); const u = ((x * 0.6 + y * 0.5) * 0.36 + 40) % 1; return hypot(a, (u - 0.5) * 2.8) < 0.42 ? metal(COPPER, q, 0.1) : hide(HIDE, q, abs(a) > 0.62 ? -0.28 : 0.04); }
      case 'shank': return y > 9.6 && abs(x) > 3 ? woolC(FLEECE, q, -0.1, 1.4) : toneAt(FACED, lit(q, 0.1 + 0.16 * sin(y * 5 + x * 3)));
      case 'hoof': return abs(x - q.shape.x) < 0.2 && z > 0 ? HOOF[0] : toneAt(HOOF, lit(q, 0.1));
      case 'ring': return metal(COPPER, q, 0.12);
      default: return skin(q);
    }
  }),
});

/** The fleece where it hangs from his shoulders over his arms, and down his back with its hind legs and its tail. */
const cap = (s) => () => {
  const shell = ell('fleece', [s * 0.6, -0.4, 0], [5, 4.8, 5.1]);
  const low = (x, y, z) => -2.2 + 1.8 * vnoise(x * 0.9, 1, z * 0.9, 73) + (x * s < 0 ? 1.6 : 0) - y;
  return {
    K, box: [-7.4, 7.4, -4, 6.6, -7, 7], core: FLEECE[0], shapes: [{ tag: 'fleece', hard: true, d: (x, y, z) => max(shell.d(x, y, z) - 1.1 * (wool(x + s * 9, y, z) - 0.4), -shell.d(x * 1.18, y * 1.18, z * 1.18) - 0.2, low(x, y, z)) }],
    paint: (q) => (q.d > 0 ? 0 : low(q.x, q.y, q.z) > -0.5 ? toneAt(FLEECE, lit(q, -0.3)) : woolC(FLEECE, { ...q, x: q.x + s * 9 }, 0.02)),
  };
};
const PELT_AT = [0, 11.4, -8.4];
const pelt = () => {
  const wide = (y) => 9.6 - 2 * sin(clamp01(-y / 17) * PI) - 1.4 * clamp01((-y - 19) / 3);
  const mid = (x, y) => 0.045 * x * x - 0.5 * sin(-y * 0.12);
  const foot = (x) => -20.6 + 1.6 * vnoise(x * 0.7, 4, 0, 74) + 0.022 * x * x;
  return {
    K: 1.9, box: [-12, 12, -27, 1.6, -3.4, 7], core: FLEECE[0],
    shapes: [
      { tag: 'fleece', hard: true, d: (x, y, z) => max(abs(z - mid(x, y)) - 0.75 - 1.2 * (z < mid(x, y) ? wool(x, y, z + 5, 1.9, 2) - 0.3 : 0), abs(x) - wide(y) - 0.9 * vnoise(y * 0.9, x > 0 ? 1 : 2, 0, 75), y - 0.8, foot(x) - y) },
      ...[1, -1].flatMap((s) => [path('shank', [[s * 7.4, -18, 2.4], [s * 8, -21.4, 2.6], [s * 7.6, -24.4, 2.2]], 1.25, 0.8, { hard: true }), ell('hoof', [s * 7.6, -25.4, 2.4], [1.1, 1.2, 1.2], { hard: true })]),
      { ...woolly(path('tail', [[0, -19.4, -0.6], [0, -23.4, -0.9]], 1.7, 1), 0.7, 1.6, 3), hard: true },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'shank') return toneAt(FACED, lit(q, 0.1 + 0.16 * sin(q.y * 5)));
      if (q.tag === 'hoof') return toneAt(HOOF, lit(q, 0.1));
      if (q.tag === 'tail') return woolC(FLEECE, q, 0.06, 1.6, 3);
      return q.z > mid(q.x, q.y) ? hide(HIDE, q, 0.16) : woolC(FLEECE, { ...q, z: q.z + 5 }, -0.02, 1.9, 2);
    },
  };
};

const hips = () => ({
  K, box: [-11.4, 11.4, -7.4, 3.4, -8, 12], blend: 1.1, core: HIDE[0], skin: 1.4,
  shapes: [
    loft('cloth', 'y', [[-6, 0, 0.1, 6.6, 5, 5.2], [-2.6, 0, 0.4, 8, 6.8, 5.6], [2.4, 0, 0.6, 8.4, 7.6, 5.4]]), belt(0.2, 2, 0.9),
    // The plate of it: the King's eye, beaten out of a kettle.
    ell('plate', [0, 0.2, 9.2], [3, 2.5, 0.9], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y } = q;
    if (q.tag === 'plate') { const r = hypot(x, (y - 0.2) * 1.2); return r < 0.75 ? 0x1c0c06 : abs(hypot(x * 0.72, (y - 0.2) * 1.5) - 1.5) < 0.22 ? COPPER[0] : metal(COPPER, q, r < 1.3 ? 0.24 : 0.04); }
    if (q.tag === 'belt') { const u = (atan2(x, q.z) * 3.2 + 40) % 1; return abs(y - 0.2) > 1.5 ? HIDE[1] : hypot((u - 0.5) * 2.6, y - 0.2) < 0.62 ? metal(COPPER, q, 0.06) : hide(HIDE, q, 0.08); }
    return hide(HIDE, q, -0.24);
  },
});

/** Two fleeces, the one over the other, and strips of hide under them. */
const HEM = -12;
const skirts = () => {
  const bell = loft('kilt', 'y', [[HEM - 1, 0, 0.2, 11.2, 10, 8.6], [-6, 0, 0.3, 10.2, 9.2, 8], [-2.6, 0, 0.5, 9.2, 8.5, 6.9], [1, 0, 0.7, 8.6, 8.2, 5.9]]);
  const strip = (x, z) => (atan2(x, z) / (2 * PI) + 0.5) * 22;
  const off = (x, z) => abs(strip(x, z) - floor(strip(x, z)) - 0.5);
  const low = (x, z) => HEM + ((floor(strip(x, z)) * 7) % 5) * 0.42 + 1.8 * off(x, z);
  const hem = (x, z) => -8.2 + 1.9 * vnoise(x * 0.7, 5, z * 0.7, 76);
  return {
    K: 2, box: [-13, 13, HEM - 0.6, 1.2, -11, 12.4], blend: 0.2, core: HIDE[0],
    shapes: [
      { tag: 'strip', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) + 0.5) - 0.5, y + (z > 0 && abs(x) < 4.4 ? 0.2 : 5.4), low(x, z) - y, off(x, z) > 0.44 && y < -8 ? 0.4 : -9) },
      { tag: 'fleece', hard: true, d: (x, y, z) => max(abs(bell.d(x, y, z) - 0.5) - 0.62 - 0.95 * max(0, wool(x, y, z, 1.8, 4) - 0.35), y - 0.6, hem(x, z) - y, 1.3 - abs(x) - 0.12 * y - (z < 0 ? 9 : 0)) },
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      if (q.tag === 'fleece') return y - hem(x, z) < 0.6 ? toneAt(FLEECE, lit(q, -0.3)) : woolC(FLEECE, q, -0.06, 1.8, 4);
      return y - low(x, z) < 0.6 ? HIDE[0] : vnoise(x, y * 0.6, z, 77) > 0.68 ? HIDE[0] : hide(HIDE, q, 0.06 + 0.12 * (floor(strip(x, z)) % 2));
    },
  };
};

/** The bell of the ram that wore the fleece, as big as a bucket, at his right hip. */
const BELL = loft('bell', 'y', [[-7.4, 0, 0, 2.7, 2.3, 2.3], [-6.6, 0, 0, 2.5, 2.1, 2.1], [-3.4, 0, 0, 1.9, 1.7, 1.7], [-2, 0, 0, 1.2, 1.1, 1.1]]);
const bell = () => ({
  K: 2.3, box: [-3.4, 3.4, -9.2, 0.8, -3, 3], blend: 0.2, core: COPPER[0],
  shapes: [
    hoop('thong', [0, -0.9, 0], 1.1, 0.34, 'z'), { tag: 'bell', hard: true, d: (x, y, z) => max(BELL.d(x, y, z), -BELL.d(x * 1.28, y - 0.7, z * 1.32)) }, { tag: 'band', hard: true, d: (x, y, z) => max(BELL.d(x, y, z) - 0.28, abs(y + 6.7) - 0.42, -BELL.d(x * 1.28, y - 0.7, z * 1.32)) },
    path('clapper', [[0, -3, 0], [0.2, -7.4, 0.2]], 0.32, 0.4, { hard: true }), ell('clapper', [0.2, -8, 0.2], [0.85, 0.85, 0.85], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'thong') return HIDE[3];
    if (q.tag === 'clapper') return metal(IRON, q, 0.04);
    return vnoise(q.x * 0.9, q.y * 0.7, q.z * 0.9, 78) > 0.7 ? 0x57492c : metal(COPPER, q, q.tag === 'band' ? 0.12 : -0.1);
  },
});

/* ------------------------------------------------------------ the lamb ------------------------------------------------------------ */

/** The pouch it rides in, about where it hangs from his belt: open at the top, a flap of hide turned down over the rim. */
const POUCH_AT = [-10.6, 2, 7];
const SACK = loft('sack', 'y', [[-11, 0.6, -0.2, 2, 2.6, 2.6], [-9, 0.3, 0, 3.4, 4.4, 4.4], [-5, 0, 0, 4, 5.2, 5], [-1.4, 0, 0, 3.8, 5, 4.8], [0.4, 0, 0, 3.6, 4.8, 4.6]]);
const pouch = () => ({
  K: 2, box: [-5.4, 5.4, -12, 3.2, -6.6, 6.8], core: HIDE[0],
  shapes: [
    { tag: 'sack', hard: true, d: (x, y, z) => max(SACK.d(x, y, z), -SACK.d(x * 1.24, y * 1.1, z * 1.2), y - 0.2) }, { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(SACK.d(x, y, z) - 0.25) - 0.55, y - 0.5, -2.6 + 1.1 * vnoise(x, 1, z, 79) - y) },
    path('strap', [[2.6, 0.2, -4.4], [3.6, 2.6, -3.2]], 0.8, 0.8, { hard: true }), path('strap', [[2.6, 0.2, 4.2], [3.6, 2.6, 2.4]], 0.8, 0.8, { hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'strap') return hide(HIDE, q, 0.04);
    if (q.tag === 'cuff') return y > 0 ? HIDE[4] : woolC(FLEECE, q, -0.12, 1.4, 5);
    // Stitched up the side, and a patch where a hoof went through it.
    if (abs(atan2(x, z) + PI / 2) < 0.07) return floor(y * 1.6 + 40) % 2 ? BONE[2] : HIDE[0];
    const patch = max(abs(z + 1.4) - 1.7, abs(y + 6.6) - 1.5);
    return x < 0 && patch < 0 ? (patch > -0.4 ? HIDE[0] : hide(ASH, q, -0.2)) : hide(HIDE, q, 0.2);
  },
});
/** This spring's lamb, about its own middle: no higher at the back than a hunter's belt. */
const LAMB = { head: [0, 1.7, 3.5], legs: [[1.35, -1.6, 2.2], [-1.35, -1.6, 2.2], [1.35, -1.6, -2.4], [-1.35, -1.6, -2.4]], leg: 4.6 };
const lamb = () => ({
  K: 2.4, box: [-3.8, 3.8, -3.6, 4.2, -5.6, 4.6], blend: 0.8, core: FLEECE[1],
  shapes: [woolly(ell('wool', [0, 0, 0], [2.5, 2.4, 3.7]), 0.8, 1.35, 6), woolly(ell('wool', [0, 1.2, 2.8], [1.7, 1.8, 1.6]), 0.6, 1.35, 6), woolly(path('wool', [[0, 0.9, -3.4], [0, -0.7, -4.6]], 0.85, 0.7), 0.4, 1.2, 6)],
  paint: (q) => (q.d > 0 ? 0 : woolC(FLEECE, q, 0.3, 1.35, 6)),
});
const lambHead = () => ({
  K: 2.6, box: [-3.4, 3.4, -2, 3.2, -1.8, 4.4], blend: 0.5, core: FACED[0],
  shapes: [
    ell('face', [0, 0.6, 0.6], [1.45, 1.5, 1.6]), path('face', [[0, 0.3, 1.2], [0, -0.35, 3.1]], 1.15, 0.85), { ...woolly(ell('wool', [0, 1.7, -0.2], [1.35, 0.95, 1.3]), 0.5, 1.1, 7), hard: true },
    ...[1, -1].flatMap((s) => [path('ear', [[s * 1.2, 0.9, 0], [s * 2.3, 0.7, -0.1], [s * 2.9, 0.1, 0]], 0.72, 0.5, { hard: true }), ell('eye', [s * 1.22, 0.85, 1.35], [0.42, 0.5, 0.5], { hard: true })]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'eye') return y > 1 && z > 1.2 ? 0xf4ead0 : 0xb87a1c;
    if (q.tag === 'wool') return woolC(FLEECE, q, 0.3, 1.1, 7);
    if (z > 3.4 && y > -0.5 && abs(abs(x) - 0.4) < 0.2) return 0x0a0707;
    return toneAt(FACED, lit(q, q.tag === 'ear' ? 0.2 : z > 2.9 ? 0.26 : 0.08));
  },
});
const lambLeg = () => ({
  K: 2.6, box: [-1.1, 1.1, -LAMB.leg - 0.2, 0.9, -1.1, 1.2], core: FACED[0],
  shapes: [woolly(ell('wool', [0, -0.2, 0], [0.8, 1.2, 0.9]), 0.3, 1.1, 8), path('leg', [[0, 0, 0], [0, -2, 0.1], [0, -LAMB.leg + 0.4, 0]], 0.62, 0.5)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wool' ? woolC(FLEECE, q, 0.26, 1.1, 8) : q.y < -LAMB.leg + 0.9 ? HOOF[1] : toneAt(FACED, lit(q, 0.14))),
});

/* ------------------------------------------------------------ his head ------------------------------------------------------------ */

/** The ram's horns: out of the skull behind its sockets, back and down, forward by his jaw and out again, once and a quarter round. */
const COIL = [1, -1].map((s) => {
  const pts = [[s * 2.4, 11.4, 0.6], [s * 3.8, 13.4, -0.2]];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const a = 0.25 + t * 5;
    const r = 5.3 - 2.7 * t;
    pts.push([s * (5.2 + 4.8 * t), 9.2 + r * cos(a) - 0.8 * t, -2.8 - r * sin(a) * 0.96]);
  }
  return path('horn', pts, 2.3, 0.45, { hard: true });
});
const CROWN = ell('ram', [0, 10, -1.6], [5.4, 3.7, 5.6]);
const MUZZLE = loft('ram', 'z', [[1, 0, 11.4, 3.7, 2.5, 2.4], [4, 0, 11.2, 3.1, 2.1, 2.1], [7, 0, 10.5, 2.1, 1.6, 1.5], [9.4, 0, 9.9, 1.5, 1.1, 1.1]]);
const head = () => ({
  K: FACE, box: [-12.4, 12.4, -3.4, 17.6, -10.6, 10.4], blend: 0.9, core: RUSSET[0], skin: 1.4,
  shapes: [
    ...skullOf({ ears: false, brow: 1.06 }), { ...MUZZLE, hard: true }, { tag: 'ram', hard: true, d: (x, y, z) => max(CROWN.d(x, y, z), (z > 0 ? 8.7 : 8.7 + z * 0.5) - y) }, ...COIL,
    // Its teeth, along the edge over his brow.
    ...[4, 5.2, 6.4, 7.6].flatMap((z, i) => [1, -1].map((s) => ell('tooth', [s * (2.7 - i * 0.4), 9 - i * 0.16, z], [0.42, 0.75, 0.5], { hard: true }))),
    ...[1, -1].map((s) => path('thong', [[s * 4.6, 8.8, -1], [s * 5, 5.4, 0.2], [s * 4.4, 1.6, 0.8]], 0.55, 0.5, { hard: true })), hoop('nosering', [0, 0.7, 6.2], 1.15, 0.36, 'z'),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    switch (q.tag) {
      case 'horn': { const t = q.shape.along(x, y, z); const u = (t * 27) % 1; return t > 0.95 ? BONE[1] : toneAt([0x2c2116, 0x4a3a28, 0x6d5a40, 0x93805f, 0xb7a582, 0xd6c8a6], lit(q, (u < 0.3 ? -0.34 : 0.1) + 0.2 * t)); }
      case 'tooth': return BONE[4];
      case 'thong': return hide(HIDE, q, 0.1);
      case 'nosering': return metal(COPPER, q, 0.14);
      case 'ram': {
        // The dead ram's sockets, the seam between them, and the hole where its nose was.
        if (min(hypot(x - 2.9, y - 12, z - 3), hypot(x + 2.9, y - 12, z - 3)) < 1.35) return 0x150d08;
        if (z > 8.4 && abs(x) > 0.18 && abs(x) < 0.9 && y > 9.4) return 0x1c120b;
        const seam = abs(x + 0.4 * sin(y * 2 + z * 2)) < 0.22 && y > 10.6;
        const crack = abs(vnoise(x * 0.7, y * 0.7, z * 0.7, 80) - 0.5) < 0.02;
        return seam || crack ? BONE[1] : toneAt(BONE, lit(q, -0.04, { mottle: 0.3 }));
      }
      default: return faceC(RUSSET, q, { brows: GREY });
    }
  },
});

/** His beard: iron grey, over the jaw and down in three plaits, each bound in copper; about its root, on the jaw. */
const BEARD_AT = [0, -2, 4.2];
const PLAITS = [[0, 1.1, 10.6], [-2.7, 0.5, 7.4], [2.7, 0.5, 7.4]].map(([x, z, l]) => ({ x, l, s: path('plait', [[x * 0.8, -1.4, z], [x, -l * 0.5, z + 1.1], [x * 0.94, -l, z + 0.5]], 1.45, 0.75, { hard: true }) }));
const beard = () => ({
  K: 2.3, box: [-6.4, 6.4, -13, 3.6, -5, 4.8], blend: 0.8, core: GREY[0],
  shapes: [
    ...[[0, -0.7, 0.4, 3.4, 2, 1.9], [3.1, 0.2, -1.4, 1.8, 2.2, 2.2], [-3.1, 0.2, -1.4, 1.8, 2.2, 2.2]].map(([x, y, z, a, b, c]) => worked(ell('beard', [x, y, z], [a, b, c]), (u, v, w) => 0.7 * (vnoise(u * 1.5, v * 0.5, w * 1.5, 81) - 0.35))),
    ...PLAITS.map(({ x: x0, s, l }) => ({ ...s, d: (x, y, z) => s.d(x, y, z) - 0.2 + (y < -l + 1.2 ? 0.4 : 0), x: x0 })), ...PLAITS.map(({ x, l }) => ({ ...ell('band', [x * 0.95, -l + 1.4, x ? 1.2 : 1.8], [1.2, 0.62, 1.2], { hard: true }) })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    if (q.tag === 'band') return metal(COPPER, q, 0.1);
    if (q.tag === 'plait') { const u = x - q.shape.x * 0.95; const w = (y * 0.62 + (u > 0 ? 0.5 : 0) + abs(u) * 0.55 + 40) % 1; return w < 0.2 || abs(u) < 0.16 ? GREY[1] : toneAt(GREY, lit(q, 0.3 - 0.4 * w)); }
    return toneAt(GREY, lit(q, (vnoise(x * 2.2, y * 0.5, z * 2.2, 82) - 0.5) * 0.8));
  },
});

/* ------------------------------------------------------------ his limbs ------------------------------------------------------------ */

const arm = (s) => () => {
  const bones = armOf('skin', s, 1.04);
  return {
    K, box: [-5.6, 5.6, -11.4, 4.6, -5.2, 5.2], blend: 1.2, core: RUSSET[0], skin: 1.4,
    shapes: [...bones, { tag: 'band', hard: true, d: (x, y, z) => max(min(...bones.map((b) => b.d(x, y, z))) - 0.6, abs(y + 7.8) - 0.85) }],
    paint: on('arm', (q) => {
      if (q.tag === 'band') return abs(q.y + 7.8) > 0.5 ? metal(COPPER, q, 0.12) : metal(COPPER, q, -0.16);
      // The King's brand, burnt into him as he burns it into the rams.
      const [u, v] = [q.z * s, q.y + 4];
      if (q.x * s > 1.6) { const e = abs(hypot(u * 0.7, v * 1.15) - 1.5); if (e < 0.32 || hypot(u, v) < 0.55 || (abs(u) < 0.3 && v > 1.4 && v < 2.8)) return RUSSET[e < 0.32 && e > 0.2 ? 5 : 0]; }
      return skin(q);
    }),
  };
};
const fore = (s) => () => {
  const bones = foreOf('skin', 1.04);
  const spikes = [0, 1, 2, 3, 4].map((i) => { const a = -1 + i * 1.26 + (s > 0 ? 0 : 0.3); return horn('spike', [sin(a) * 2.7, -5.6, cos(a) * 2.7], [sin(a), 0.2, cos(a)], 2.4, 0.75); });
  return {
    K, box: [-6, 6, -10.8, 2.8, -6, 6], blend: 1, core: RUSSET[0], skin: 1.4,
    shapes: [...bones, { tag: 'bracer', hard: true, d: (x, y, z) => max(bones[0].d(x, y, z) - 0.7, abs(y + 6) - 2.8) }, ...spikes],
    paint: on('fore', (q) => {
      if (q.tag === 'spike') return toneAt(BONE, lit(q, 0.06));
      if (q.tag === 'bracer') return abs(abs(q.y + 6) - 2.3) < 0.36 ? metal(COPPER, q, 0) : abs(((atan2(q.x, q.z) * 3 + q.y * 0.6 + 40) % 1) - 0.5) < 0.09 ? HIDE[0] : hide(HIDE, q, 0.08);
      return skin(q);
    }),
  };
};
const leg = (s) => () => ({ K, box: [-5.4, 5.4, -10, 3.4, -5.6, 5.6], blend: 1.2, core: RUSSET[0], skin: 1.4, shapes: thighOf('skin', s), paint: on('thigh', skin) });
const shin = () => () => {
  const bones = shinOf('skin');
  const wrap = { tag: 'wool', d: (x, y, z) => max(bones[0].d(x, y, z) - 0.7, y + 0.8 + 0.7 * vnoise(x, 0, z, 83), -8 - y) };
  return {
    K, box: [-5.2, 5.2, -9, 2.8, -5.4, 5.2], blend: 1.1, core: RUSSET[0], skin: 1.4,
    shapes: [...bones, { ...worked(wrap, (x, y, z) => 1 * (wool(x, y, z, 1.6, 9) - 0.4)), hard: true }, ...[-3, -5.9].map((h, i) => ({ tag: 'tie', hard: true, d: (x, y, z) => max(bones[0].d(x, y, z) - 1.45, abs(y - h - x * (i ? -0.2 : 0.2)) - 0.42) }))],
    paint: on('shin', (q) => (q.tag === 'wool' ? woolC(FLEECE, q, -0.08, 1.6, 9) : q.tag === 'tie' ? hide(HIDE, q, 0.16) : skin(q))),
  };
};
const foot = (s) => () => ({ K, box: [-4.4, 4.4, -3.2, 2.8, -4.4, 7.2], blend: 0.8, core: RUSSET[0], skin: 1.4, shapes: footOf(s), paint: footC(RUSSET) });
const hand = handOf(RUSSET);

/* ------------------------------------------------------------ his crook ------------------------------------------------------------ */

/** From his fist: how far down the foot of it is, and where the hook is. */
export const BUTT = 16;
const BEND = [[0, 15, 0], [0, 19.6, 0.2], [0, 23.6, 2], [0, 25.4, 5.4], [0, 24.2, 9], [0, 20.8, 10.6], [0, 17.6, 9.4]];
const SHAFT = path('ash', [[0, -BUTT + 1, 0], [0.2, -8, 0.1], [-0.1, 0, 0], [0.15, 8, -0.1], [0, 15, 0], ...BEND.slice(1, 4)], 1.05, 1.3, { hard: true });
const SHOE = path('iron', [[0, 25.2, 4.8], ...BEND.slice(4), [0, 15.8, 7.4], [0, 16, 5.4]], 1.55, 0.3, { hard: true });
const NOTCHES = [7.2, 8, 8.8, 9.6, 10.4, 12, 12.8];
const crook = () => ({
  K, box: [-3.4, 3.4, -BUTT - 2, 27.6, -3, 13], blend: 0.4, core: ASH[0], skin: 1.4,
  shapes: [
    SHAFT, SHOE, horn('iron', [0, 24, 9.8], [0, 0.5, 1], 2.6, 0.8), ...[[0, 25.2, 4.4], [0, 24, 9.2]].map((p) => ell('collar', p, [1.75, 1.6, 1.6], { hard: true })),
    path('iron', [[0, -BUTT + 2.6, 0], [0, -BUTT, 0]], 1.35, 0.7, { hard: true }), ell('knob', [0.5, 11.2, -0.7], [1.1, 1.2, 1], { hard: true }),
    { ...woolly(ell('wool', [0, 15.4, 0], [1.9, 1.5, 1.9]), 0.6, 1.3, 10), hard: true }, ...[14, 16.8].map((y) => hoop('tie', [0, y, 0], 1.35, 0.42, 'y')),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = atan2(x, z);
    switch (q.tag) {
      case 'iron': return steel(IRON, q, vnoise(x, y, z, 84) > 0.66 ? -0.2 : 0.1);
      case 'collar': return metal(COPPER, q, 0);
      case 'wool': return woolC(FLEECE, q, 0.08, 1.3, 10);
      case 'tie': return HIDE[2];
      case 'knob': return ASH[1];
      default:
        if (y < 4.4 && y > -5) { const t = y / 1.4 + a / (2 * PI); return t - floor(t) < 0.2 ? HIDE[0] : hide(HIDE, q, 0.14); }
        // One notch for each he has lost, and who to.
        if (z > 0.2 && NOTCHES.some((n) => abs(y - n) < 0.17)) return ASH[0];
        return toneAt(ASH, lit(q, 0.02 + 0.24 * sin(a * 5 + sin(y * 0.4) * 2)));
    }
  },
});
/** Two bells in the bend of it, about where they hang. */
const BELLS_AT = [0, 24, 5.6];
const bells = () => {
  const one = (cx, cz, y, r) => [path('thong', [[0, 0.4, 0], [cx, y + r * 1.4, cz]], 0.28, 0.28, { hard: true }), { ...cut(loft('b', 'y', [[y - r, cx, cz, r * 1.1, r * 1.1, r * 1.1], [y, cx, cz, r, r, r], [y + r * 1.3, cx, cz, r * 0.5, r * 0.5, r * 0.5]]), (u, v) => v - y - r * 1.4), tag: 'bell', hard: true }, ell('drop', [cx, y - r * 1.05, cz], [r * 0.4, r * 0.4, r * 0.4], { hard: true })];
  return { K: 2.4, box: [-2.8, 2.8, -6.6, 1, -2.6, 2.8], core: COPPER[0], shapes: [...one(0.5, 0.2, -3.4, 1.45), ...one(-0.9, -0.4, -2, 0.95)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'thong' ? HIDE[3] : q.tag === 'drop' ? IRON[1] : metal(COPPER, q, 0.08)) };
};

/** Where the pieces that are his own hang; `crook`: from where to where along it he strikes. */
export const HERD_AT = { jaw: JAW, eye: EYE, pelt: PELT_AT, bell: [9.4, -0.4, 6], pouch: POUCH_AT, lamb: LAMB, beard: BEARD_AT, bells: BELLS_AT, crook: [16, 25] };
const PIECES = { chest, hips, skirts, pelt, bell, pouch, lamb, lambHead, lambLeg, head, beard, jaw: jawOf(RUSSET, { tusk: 3.2, band: (q) => metal(COPPER, q, 0.1) }), eye: eyeball(), lid: lidOf(RUSSET), crook, bells, arm, fore, thigh: leg, shin, foot, cap, handR: hand(1), handL: hand(-1) };

let form = null;
export function herdmasterForm() {
  if (form) return form;
  form = joinCyclops({ ...PIECES, capR: cap(1), capL: cap(-1) }, ['chest', 'hips', 'skirts', 'pelt', 'bell', 'pouch', 'lamb', 'lambHead', 'lambLeg', 'head', 'beard', 'jaw', 'eye', 'lid', 'crook', 'bells', 'capR', 'capL']);
  // What is in his fist is the crook, wherever along it he has hold of it.
  form.geos.haft = {};
  return form;
}
