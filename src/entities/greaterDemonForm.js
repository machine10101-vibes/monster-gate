import { carveForm, clamp01, ell, hoop, horn, joinForms, lathe, less, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { BURNT, CLAW, DIM, EMBER, GUM, HORN, HOT, IRON, RAG, SOOT, grown, hide, iron, rag, tooth } from './lesserDemonForm.js';
import { lit } from './manForm.js';
import { crackAt } from './plateForm.js';

/**
 * The Greater Demon, carved in pieces for the rig of src/entities/man.js: a hill of a thing on cloven hooves, blood red in front
 * and crusted over its back, its shoulders, its forearms and its shins with black rock. Its breast is split down the middle
 * and there is fire in the split. Great horns go out and up from its temples, bone spurs stand through its shoulders and down
 * its spine, a mane of quills burns at the roots, and there are the stumps of two wings on its back. It was chained once: a
 * shackle on each wrist and a collar, with what is left of the chains. One unit is 0.05 m; +z is the way it faces. What there
 * are two of is carved for its right side (+x) and turned over for its left.
 */
const { sin, cos, abs, atan2, hypot, max, min, PI } = Math;
export const GREATER_U = 0.05;
const K = 1.8;

const RED = [0x1a0407, 0x33080a, 0x520d0c, 0x741410, 0x982317, 0xbb3e27];
const BRASS = [0x3a2208, 0x6e4712, 0xa8741f, 0xd9a53a, 0xf6d47c];
const OF = { red: RED };

/** Its bones, for the rig; where whatever else it has hangs, and how long the lengths of its tail and its chains are. */
export const GREATER = {
  bones: { hip: 23, waist: 1.5, neck: [0, 13.6, 3.2], shoulder: [9.4, 11.4, -0.8], arm: 9.4, grip: 9.6, wrist: 9.6, leg: [4.1, 0, 0], thigh: 9.8, shin: 8 },
  jaw: [0, 1.5, 1.4], finger: [0.1, -3.9, 0.1], sole: 5.2,
  tail: [0, -0.6, -4.2], tails: [6.4, 6, 5.6, 5.2],
  /** The staple of its shackle, from the elbow, and the chain on it. */
  staple: [4, -7.5, -0.5], lengths: 6, length: 4.7,
};

/* ------------------------------------------------------------ paint ------------------------------------------------------------ */

const skin = (q, burnt = 0, more = 0, o) => hide(q, burnt, more, o ? { ...OF, ...o } : OF);
/** Black rock, with fire still in the cracks of it. */
const slag = (q, more = 0, fire = 1) => {
  if (q.d > 0) return 0;
  const { x, y, z } = q;
  if (fire) {
    const crack = abs(vnoise(x * 0.4, y * 0.36, z * 0.4, 67) - 0.5);
    if (crack < 0.03 * fire) return q.d > -0.36 ? 0 : crack < 0.014 ? EMBER : DIM;
  }
  return toneAt(SOOT, lit(q, more + 0.07 + (vnoise(x * 0.8, y * 0.8, z * 0.8, 71) > 0.62 ? 0.12 : 0), { base: 0.44, top: 0.34, front: 0.1, fold: 0.4, mottle: 0.16, size: 1.2 }));
};
const spur = (q) => grown(q, HORN, { rings: 7, from: 0.04, to: 0.86 });
const claw = (q) => grown(q, CLAW, { from: 0.06, to: 1 });
/** A quill of its mane: alight where it grows and black at the point. */
const quill = (q) => { if (q.d > 0) return 0; const t = q.shape.along(q.x, q.y, q.z); return t < 0.16 ? EMBER : t < 0.3 ? DIM : toneAt(SOOT, clamp01(0.16 + t * 0.5 + q.ny * 0.2)); };
/** A band of iron round something that leans forward by `tip`: `r` its middle, `h` half how high and `w` half how thick it is. */
const band = (tag, [cx, cy, cz], r, h, w, tip) => {
  const [c, s] = [cos(tip), sin(tip)];
  return { tag, hard: true, d: (x, y, z) => { const [Y, Z] = [y - cy, z - cz]; const [v, u] = [Y * c + Z * s, Z * c - Y * s]; return max(abs(hypot(x - cx, u) - r) - w, abs(v) - h); } };
};
/** `n` links from `a` downward, each a quarter turn from the last. */
const hung = (tag, [x, y, z], n, pitch = 1.7, w = 0.75, r = 0.32) => Array.from({ length: n }, (_, i) => {
  const cy = y - (i + 0.5) * pitch;
  return path(tag, Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * PI * 2; const u = sin(a) * w; return [x + (i % 2 ? 0 : u), cy + cos(a) * (pitch * 0.5 + 0.22), z + (i % 2 ? u : 0)]; }), r, r, { hard: true });
});

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

/** Where its breast is split. */
const SPLIT = [
  { pts: [[0.2, 12], [0.9, 9.6], [-0.6, 7.2], [0.5, 4.6], [-0.3, 1.8], [0.3, -0.8]], w0: 0.95, w1: 0.45 },
  { pts: [[0.8, 9.6], [3, 10.6], [5.2, 9.2], [7.6, 10.2]], w0: 0.44, w1: 0.12 },
  { pts: [[-0.6, 7.2], [-3, 6.4], [-5, 7.4], [-7, 6.2]], w0: 0.44, w1: 0.12 },
  { pts: [[0.5, 4.6], [2.6, 3.4], [4.4, 4]], w0: 0.34, w1: 0.12 }, { pts: [[-0.3, 1.8], [-2.4, 2.4], [-4, 1.2]], w0: 0.32, w1: 0.12 },
  { pts: [[0.6, 11], [-2, 11.6], [-4, 10.4]], w0: 0.36, w1: 0.12 },
];
/** The slabs of rock on its back: where, how big, how turned. */
const CRUST = [
  [[3, 13, -6.6], [2.5, 1.9, 1.2], [-0.5, 0.2, 0.2]], [[6.2, 10.6, -6.4], [2.3, 2.3, 1.1], [-0.15, 0.5, -0.2]], [[2.6, 9.4, -7.6], [2, 1.9, 1], [0, 0.15, 0.1]], [[5.4, 6.4, -6.4], [2.2, 1.9, 1], [0.2, 0.4, 0.2]],
  [[2.4, 5.6, -6.4], [1.8, 1.8, 0.9], [0.25, 0.1, -0.15]], [[4.6, 2.6, -4.9], [1.9, 1.6, 0.9], [0.3, 0.5, 0]], [[1.8, 2, -5], [1.6, 1.6, 0.8], [0.2, 0, 0.1]], [[7.4, 12.4, -2.2], [2.2, 0.9, 2.6], [0, 0, -0.35]],
];
const chest = () => carveForm({
  K, box: [-14.4, 14.4, -4, 21, -15.4, 9.6], shell: 0.4, blend: 1.3, core: RED[1], skin: 1.7,
  shapes: [
    loft('hide', 'y', [[-3.6, 0, 0, 5.6, 4.2, 4], [0, 0, 0.3, 5.8, 4.5, 4.2], [3.4, 0, 0.2, 6.8, 4.8, 5], [7, 0, -0.2, 8.6, 5.4, 6.2], [10.4, 0, -0.8, 9.2, 5.2, 6.6], [13, 0, -1.2, 7.4, 4.2, 6], [15, 0, -0.8, 4.6, 3.6, 4.6]]),
    pair(ell('hide', [4.1, 8.9, 3.4], [4.3, 3, 2.7])), ...[0, 1, 2].map((i) => pair(ell('hide', [1.75, 0.1 + i * 2.2, 4.3 + i * 0.25], [1.75, 1.25, 1.1]))), ...[0, 1, 2].map((i) => pair(ell('hide', [5.6 + i * 0.5, 1.6 + i * 1.7, 2.8 - i * 0.1], [1.7, 0.75, 2]))),
    pair(path('hide', [[8.2, 9, -1.2], [6.8, 4, -0.8], [5.2, 0, 0.2]], 2.5, 1.5)), pair(path('hide', [[2.2, 15.4, -1], [6.2, 13.8, -1.4], [9.2, 12, -1]], 2.3, 2.1)), ell('hide', [0, 13, -4.4], [6.4, 3.8, 3.2]),
    path('hide', [[0, 12.4, -0.6], [0, 14.8, 2.4]], 3.5, 3.1), pair(path('hide', [[1, 15.4, 3.9], [2.4, 12.6, 4]], 0.8, 0.6)),
    ...CRUST.map(([at, h, rot]) => pair(slab('slag', at, h, 0.45, { rot, hard: true }))),
    // The knobs of its spine have grown through.
    ...[[13.4, -7.4, 5.6, 1.15], [10.6, -8.2, 5.2, 1.1], [7.8, -7.6, 4.6, 1], [5, -6.4, 4, 0.9], [2.2, -5, 3.2, 0.8]].map(([y, z, l, r]) => horn('spur', [0, y, z], [0, 0.55, -1], l, r, [0, 0.55, 0])),
    // What is left of its wings: two stumps, broken off short, a staple driven through each.
    pair(path('stump', [[3.8, 11, -6.4], [6.8, 14.4, -10], [9, 17.6, -11.2]], 1.55, 1.05)), pair(path('splint', [[8.6, 17, -11], [9.4, 18.6, -11.5], [9.8, 19.8, -11.4]], 0.62, 0.24, { hard: true })), pair(path('splint', [[9.4, 17, -11.4], [10.6, 18, -12.2]], 0.5, 0.2, { hard: true })),
    pair(hoop('iron', [7.4, 14.6, -10.4], 1.75, 0.38, 'y')), ...hung('iron', [8.9, 14, -11.4], 3).map(pair), pair({ tag: 'web', hard: true, d: (x, y, z) => { const t = clamp01((y - 9.4) / 6); return max(abs(z + 7 + t * 3.4 + 0.3 * sin(x * 2)) - 0.34, x - 5 - t * 3.6, 3.4 + t * 2.8 - x, y - 15, 9 + 2.4 * vnoise(x * 1.2, 0, 0, 5) + 1.2 * abs(sin(x * 1.6)) - y); } }),
    // Its collar.
    band('iron', [0, 13.9, 1.5], 3.9, 1.05, 0.5, 0.72), ...[0, 0.95, 1.9, -0.95, -1.9].map((a) => horn('stud', [sin(a) * 4.2, 13.9 - cos(a) * 2.8, 1.5 + cos(a) * 3.2], [sin(a), -cos(a) * 0.62, cos(a) * 0.8], 2.2, 0.62)),
  ],
  paint(q) {
    const { x, y, z } = q;
    switch (q.tag) {
      case 'slag': return slag(q);
      case 'spur': return spur(q);
      case 'splint': return q.d > 0 ? 0 : grown(q, [0x4a3a30, 0x7a6450, 0xab9474, 0xd8c6a0], { from: 0.2, to: 1 });
      case 'iron': return iron(q, 0.06);
      case 'stud': return iron(q, 0.3 * q.shape.along(x, y, z));
      case 'web': return q.d > 0 ? 0 : toneAt(BURNT, clamp01(lit(q, 0.1) - 0.3 * ramp01(11.6, 9.4, y)));
      case 'stump': return skin(q, 0.5 + 0.3 * ramp01(13, 17, y));
      default:
    }
    if (z > 0) {
      const c = crackAt(SPLIT, x, y);
      if (c < 1) return q.d > -0.62 ? 0 : c < 0.42 ? HOT : EMBER;
      if (c < 1.9) return q.d > 0 ? 0 : toneAt(BURNT, lit(q, -0.12));
    }
    return skin(q, 0.62 * ramp01(-1.6, -5, z) + 0.3 * ramp01(11.4, 14.6, y) * ramp01(3, 0, z), 0.02, { pale: z > 2 && y < 7 && abs(x) < 3.6 ? 0.4 : 0 });
  },
});

/** A beast's skull on its girdle, about (0, 0, 0) and facing forward. */
const skullAt = ([cx, cy, cz], s) => [ell('skull', [cx, cy, cz], [1.75 * s, 1.6 * s, 1.5 * s], { hard: true }), ell('skull', [cx, cy - 1.5 * s, cz + 0.5 * s], [1.05 * s, 1.1 * s, 1.1 * s], { hard: true })].map((o) => ({ ...o, at: [cx, cy, cz], s }));
const skullC = (q) => {
  if (q.d > 0) return 0;
  const { at, s } = q.shape;
  const [u, v, w] = [(abs(q.x) - abs(at[0]) || 0) / s, (q.y - at[1]) / s, (q.z - at[2]) / s];
  const side = abs(at[0]) > 0.1 ? abs(u) : abs(q.x) / s;
  if (w > 0.3 && hypot(side - 0.72, v + 0.12) < 0.46) return 0x0c0708;
  if (w > 0.8 && side < 0.3 && abs(v + 0.95) < 0.3) return 0x0c0708;
  if (w > 0.5 && v < -1.75) return abs(((side * 2.4 + 9) % 1) - 0.5) < 0.18 ? 0x241712 : 0xe8d8b0;
  return toneAt([0x3a2a20, 0x6b523c, 0x9c805e, 0xc8ae86, 0xe8d8b4], lit(q, -0.06));
};
const hips = () => carveForm({
  K, box: [-9.4, 9.4, -6.6, 4, -7.6, 8.4], shell: 0.3, blend: 1.2, core: RED[1], skin: 1.6,
  shapes: [
    loft('hide', 'y', [[-4.6, 0, 0, 4.4, 3.4, 3.8], [-1.6, 0, 0, 6.5, 4.5, 5], [1.4, 0, 0.2, 6.2, 4.5, 4.5], [3.2, 0, 0.3, 5.6, 4.3, 4.1]]), pair(ell('hide', [3.1, -2, -3.2], [3.1, 3.2, 2.6])),
    { tag: 'girdle', hard: true, d: (x, y, z) => max(abs(hypot(x / 6.8, (z - 0.1) / 5.1) - 1) * 5.2 - 0.62, abs(y - 0.5 + 0.02 * z * z * (z > 0 ? 1 : 0)) - 1.45) },
    { tag: 'rim', hard: true, d: (x, y, z) => max(abs(hypot(x / 6.8, (z - 0.1) / 5.1) - 1) * 5.2 - 0.95, abs(abs(y - 0.5 + 0.02 * z * z * (z > 0 ? 1 : 0)) - 1.35) - 0.3) },
    ...skullAt([0, 0.4, 6.2], 1.25), pair(path('spur', [[1.6, 1.2, 6], [3.6, 1.6, 6.2], [4.6, 3.2, 6.2]], 0.7, 0.16, { hard: true })),
    ...skullAt([5, -2.6, 4.6], 0.85), ...skullAt([-5.2, -2.9, 4.3], 0.8), ...[[5, -0.6, 4.8], [-5.2, -0.9, 4.5]].map((p) => path('iron', [p, [p[0], p[1] - 1, p[2]]], 0.3, 0.3, { hard: true })),
  ],
  paint(q) {
    switch (q.tag) {
      case 'girdle': return q.d > 0 ? 0 : abs(((atan2(q.x, q.z) * 2.6 + 40) % 1) - 0.5) < 0.07 ? RAG[0] : toneAt([0x140c09, 0x271811, 0x40291c, 0x5d3f2b, 0x7d5a3e], lit(q, 0));
      case 'rim': case 'iron': return iron(q, 0.1);
      case 'skull': return skullC(q);
      case 'spur': return spur(q);
      default: return skin(q, 0.4 * ramp01(-1, -4.6, q.z));
    }
  },
});

/** Torn hide before and behind, still smouldering at the hem. */
const skirts = () => {
  const bell = loft('rag', 'y', [[-12, 0, 0, 8.4, 6.8, 6.8], [-5, 0, 0, 7.6, 6, 6], [1, 0, 0.1, 6.9, 5.2, 5.2]]);
  const hem = (a, back) => (back ? -12 : -10.6) + 2.2 * vnoise(a * 5, back ? 3 : 0, 0, 6) + 2.4 * abs(sin(a * (back ? 5.3 : 6.7)));
  return carveForm({
    K, box: [-9.4, 9.4, -12.6, 1.6, -7.8, 7.8], shell: 0, blend: 0.2, core: RAG[1],
    shapes: [{ tag: 'rag', hard: true, d: (x, y, z) => { const a = atan2(x, z); const back = z < 0; return max(abs(bell.d(x, y, z)) - 0.42, y - 1, hem(a, back) - y, abs(x) - (back ? 5.2 : 3.7) - 0.1 * y * (back ? 1 : 0.4)); } },
      ...[-1, 1].flatMap((s) => [[1.35, -4.6], [1.75, -5.6], [2.1, -4.4]].map(([a, low]) => ({ tag: 'strap', hard: true, d: (x, y, z) => { const b = atan2(x * s, z); return max(abs(bell.d(x, y, z)) - 0.5, y - 0.6, low - y, (abs(b - a) - 0.15) * 6); } })))],
    paint(q) {
      if (q.d > 0) return 0;
      const { x, y, z } = q;
      const a = atan2(x, z);
      if (q.tag === 'strap') return abs(((y * 0.6 + 9) % 1) - 0.5) < 0.18 && abs(abs(((a + 9) * 2.9) % 1) - 0.5) < 0.2 ? iron(q, 0.24) : toneAt([0x140c09, 0x271811, 0x40291c, 0x5d3f2b, 0x7d5a3e], lit(q, -0.02));
      const v = y - hem(a, z < 0);
      if (v < 0.5 && vnoise(x * 1.1, y, z, 13) > 0.42) return v < 0.26 ? EMBER : DIM;
      return v < 1.7 ? toneAt(SOOT, lit(q, -0.1)) : rag(q, 0.06 - 0.02 * abs(y + 5));
    },
  });
};

const TAIL = [2.7, 2.15, 1.7, 1.3, 0.95];
const tail = (i) => () => {
  const len = GREATER.tails[i];
  const tip = i === GREATER.tails.length - 1;
  return carveForm({
    K, box: [-4.2, 4.2, -3.6, 5.4, -len - (tip ? 6 : 1.8), 2.6], shell: 0.2, blend: 0.8, core: RED[1], skin: 1.4,
    shapes: [
      path('hide', [[0, 0, 0], [0, 0, -len]], TAIL[i], TAIL[i + 1]), ...[0.28, 0.76].map((t) => horn('spur', [0, TAIL[i] * 0.7, -len * t], [0, 1, -0.8], 3 - i * 0.4, 0.8 - i * 0.08, [0, 0, -0.5])),
      // A club of rock on the end of it, and spikes in that.
      ...(tip ? [ell('slag', [0, 0, -len - 1.4], [2.1, 1.9, 2.8], { hard: true }), pair(horn('spur', [1.4, 0.3, -len - 0.6], [1, 0.3, -0.4], 2.8, 0.75)), pair(horn('spur', [1.1, 0, -len - 2.8], [0.8, 0, -1], 2.6, 0.7)), horn('spur', [0, 1.2, -len - 2], [0, 1, -0.5], 2.8, 0.75)] : []),
    ],
    paint(q) {
      if (q.tag === 'spur') return spur(q);
      if (q.tag === 'slag') return slag(q);
      const at = (i + clamp01(-q.z / len)) / GREATER.tails.length;
      return skin(q, ramp01(0.1, 0.9, at) * 0.8 + 0.14 * clamp01(q.ny), (-q.z * 0.62 + 9) % 1 < 0.22 ? -0.14 : 0, { pale: q.ny < -0.5 && at < 0.6 ? 0.62 : 0 });
    },
  });
};

/* ------------------------------------------------------------ its head ------------------------------------------------------------ */

const EYE = [1.95, 3.75, 4.85];
const HORNS = [[2.7, 6.6, 0.6], [6.4, 8, 0], [9.9, 11, -0.8], [11, 15.2, -0.8], [9.4, 19.6, 0.6]];
const head = () => carveForm({
  K: 2.4, box: [-13.4, 13.4, -4.4, 20.6, -9, 9.4], shell: 0.4, blend: 0.8, core: RED[1], skin: 1.5,
  shapes: [
    ell('hide', [0, 4.4, 0.9], [3.8, 3.7, 4.2]), ell('hide', [0, 2, -0.4], [3.3, 3.2, 3]), loft('muzzle', 'z', [[2, 0, 2.3, 3.1, 1.9, 1.5], [4.6, 0, 2.2, 2.7, 1.6, 1.35], [6.3, 0, 2, 2.1, 1.1, 1.1]]),
    // One heavy ridge of a brow, dragged down over its nose.
    pair(path('brow', [[0.5, 4.5, 5.9], [2.1, 5.35, 5.3], [3.9, 6.5, 3.1]], 0.72, 0.8)), pair(ell('eye', EYE, [1.12, 0.62, 0.7], { rot: [0, 0.3, 0.42], hard: true })), pair(ell('bone', [3.05, 3, 3.6], [1.15, 1, 1.4])), path('hide', [[0, 5.2, 4.6], [0, 3.6, 6.2]], 0.8, 0.95), ell('nose', [0, 2.9, 6.7], [1.75, 0.95, 0.95]),
    pair(path('ear', [[3.4, 4.4, -0.4], [5.6, 4.7, -1.6], [7.6, 4, -2.6]], 1.15, 0.2, { hard: true, flat: 0.55 })),
    pair(path('horn', HORNS, 2.1, 0.3, { hard: true })), pair(horn('horn', [1.6, 7, 3.2], [0.4, 1, 0.3], 3, 0.72, [0, 0, -0.4])), pair(horn('horn', [3.6, 2.4, 1.4], [1, -0.35, 0.35], 2.6, 0.7, [0, 0.7, 0])),
    // An iron ring round the root of each horn, and one through its nose.
    pair({ tag: 'iron', hard: true, d: (x, y, z) => { const s = path('', HORNS, 2.1, 0.3); return max(s.d(x, y, z) - 0.32, abs(s.along(x, y, z) - 0.2) * 24 - 0.62); } }), hoop('brass', [0, 1.5, 7.6], 1.05, 0.34, 'z', { hard: true }),
    // Its mane.
    ...[[0, 8, 0.4, 3], [0, 7.6, -1.6, 4], [0, 6.2, -3.2, 4.4], [0, 4, -3.8, 4.2], [0, 1.8, -3.4, 3.6]].map(([x, y, z, l]) => horn('quill', [x, y, z], [0, 0.7 - (0.4 - z) * 0.14, -1], l, 0.72, [0, -0.4, 0])),
    ...[[1.7, 7.8, -0.6, 3.2], [1.9, 6.8, -2.4, 3.8], [2.2, 5, -3.2, 3.8], [2.2, 2.8, -3, 3.4], [2, 0.8, -2.4, 3]].map(([x, y, z, l]) => pair(horn('quill', [x, y, z], [0.36, 0.6 - (0.4 - z) * 0.14, -1], l, 0.62, [0.1, -0.4, 0]))),
    // The fangs that hang over its lip, and the teeth between them.
    pair(path('tooth', [[2.05, 1.5, 5.9], [2.3, -0.7, 6.5], [2.15, -3.4, 6.3]], 0.66, 0.16, { hard: true })), ...[[0.4, 0.9], [1.05, 1.1]].map(([x, l]) => pair(path('tooth', [[x, 1.1, 6.6], [x, 1.1 - l, 6.7]], 0.32, 0.12, { hard: true }))), ...[[2.35, 5, 1.1], [2.6, 3.8, 0.9]].map(([x, z, l]) => pair(path('tooth', [[x, 0.9, z], [x, 0.9 - l, z]], 0.32, 0.12, { hard: true }))),
  ],
  paint(q) {
    const { y, z } = q;
    const x = abs(q.x);
    switch (q.tag) {
      case 'horn': return grown(q, HORN, { rings: x > 3 && y > 5 ? 13 : 5, from: 0.02, to: 0.92 });
      case 'tooth': return tooth(q);
      case 'iron': return iron(q, 0.14);
      case 'brass': return q.d > 0 ? 0 : toneAt(BRASS, lit(q, 0.1));
      case 'quill': return quill(q);
      case 'ear': return skin(q, 0.2 + ramp01(4, 7.4, x) * 0.7, q.nz > 0.3 ? -0.16 : 0, { fire: 0 });
      default:
    }
    if (z > 1 && y < 1.4 && q.ny < -0.45) return q.d > 0 ? 0 : z < 3.6 ? DIM : GUM[1];
    const [ex, ey] = [x - EYE[0], y - EYE[1] - (x - EYE[0]) * 0.46];
    if (q.tag === 'eye') return q.d > 0 ? 0 : hypot((ex + 0.2) / 0.3, ey / 0.62) < 1 ? 0x1a0502 : abs(ex) < 0.72 ? HOT : EMBER;
    if (q.tag !== 'brow' && hypot(ex / 1.9, ey / 1.25, (z - EYE[2]) / 2.4) < 1) return q.d > 0 ? 0 : toneAt(SOOT, lit(q, -0.14));
    if (q.tag === 'nose') return q.d > 0 ? 0 : z > 6.6 && hypot((x - 0.85) / 0.44, (y - 2.75) / 0.36) < 1 ? 0x080304 : toneAt(BURNT, lit(q, 0.12));
    if (y < 1.5 && z > 2) return q.d > 0 ? 0 : toneAt(y < 0.9 ? GUM : BURNT, lit(q, 0.06));
    const crease = z > 4 && x < 2.2 && y > 2.6 && y < 4.8 && (y * 1.25 + x * 0.7) % 1 < 0.26 ? -0.24 : 0;
    return skin(q, z < -0.6 ? 0.5 : 0.1 * clamp01(q.ny), crease + (q.tag === 'bone' || q.tag === 'brow' ? 0.14 : 0), { pale: q.tag === 'muzzle' ? 0.5 : 0 });
  },
});

const jaw = () => carveForm({
  K: 2.4, box: [-4.4, 4.4, -6.6, 3.6, -2.6, 7], shell: 0.2, blend: 0.6, core: GUM[0], skin: 1.4,
  shapes: [
    loft('hide', 'z', [[-1.6, 0, -0.8, 2.9, 1, 1.5], [1.2, 0, -0.9, 2.7, 0.85, 1.4], [3.4, 0, -1, 2.3, 0.7, 1.3], [5.1, 0, -1, 1.5, 0.55, 1.1]]), ell('bone', [0, -1.6, 4.5], [1.35, 0.85, 1]),
    pair(path('tooth', [[1.2, -0.5, 4.4], [1.35, 0.5, 5], [1.4, 1.5, 5]], 0.42, 0.14, { hard: true })), ...[[0.5, 5]].map(([x, z]) => pair(path('tooth', [[x, -0.6, z], [x, 0.4, z + 0.1]], 0.32, 0.12, { hard: true }))),
    path('tongue', [[0, -0.4, -0.4], [0, -0.05, 2], [0, -0.3, 4]], 0.95, 0.4, { flat: 1.3 }),
    // Spurs for a beard.
    horn('spur', [0, -2, 4.6], [0, -1, 0.3], 3.8, 0.8, [0, 0, 0.5]), pair(horn('spur', [1.4, -1.9, 3.8], [0.25, -1, 0.1], 2.8, 0.62, [0, 0, 0.4])), pair(horn('spur', [2.5, -1.6, 1.6], [0.5, -1, -0.2], 2.4, 0.6)),
  ],
  paint(q) {
    if (q.tag === 'tooth') return tooth(q);
    if (q.tag === 'spur') return spur(q);
    if (q.tag === 'tongue') return q.d > 0 ? 0 : q.z < 1.2 ? EMBER : toneAt([0x5a1512, 0x8e2a20, 0xb84a34], lit(q, 0.1));
    if (q.ny > 0.5 && q.y > -1) return q.d > 0 ? 0 : q.z < 1.6 ? DIM : GUM[abs(q.x) > 1.4 ? 2 : 1];
    return skin(q, 0.2, q.tag === 'bone' ? 0.1 : -0.04, { pale: 0.2 });
  },
});

/* ------------------------------------------------------------ its limbs ------------------------------------------------------------ */

const arm = () => carveForm({
  K, box: [-5, 9.4, -11, 9.6, -6.4, 6.4], shell: 0.3, blend: 1.2, core: RED[1], skin: 1.6,
  shapes: [
    ell('hide', [0.9, -0.5, 0], [3.8, 3.9, 3.8]), loft('hide', 'y', [[-10.2, 0, 0, 2.2, 2.3, 2.2], [-7, 0, 0.1, 2.7, 2.8, 2.7], [-3.6, 0.2, 0.2, 3, 3.2, 3.1], [0, 0.3, 0, 2.9, 3, 3.1]]), ell('hide', [-0.1, -5.2, 1.5], [2.1, 3.2, 1.9]), ell('hide', [0.3, -5, -1.5], [2.1, 3.4, 1.9]),
    ...[[[1.5, 2.9, 0.1], [2.7, 1, 3], [0, 0.1, -0.35]], [[4, 0.9, 1.9], [0.9, 2.1, 1.8], [0, -0.35, 0.25]], [[4.1, 0.7, -1.7], [0.9, 2.2, 1.8], [0, 0.35, 0.25]], [[3.7, -2.6, 0.2], [0.8, 1.6, 2], [0, 0, -0.06]]].map(([at, h, rot]) => slab('slag', at, h, 0.45, { rot, hard: true })),
    // Bone has come through the shoulder.
    horn('spur', [1.6, 3, 0.2], [0.3, 1, -0.1], 6, 1.35, [-0.5, 0, 0]), horn('spur', [3.7, 2, -1.8], [1, 0.8, -0.35], 4.8, 1.1, [0, 0.7, 0]), horn('spur', [3.8, 1.6, 1.9], [1, 0.65, 0.4], 3.6, 0.95, [0, 0.6, 0]),
  ],
  paint(q) {
    if (q.tag === 'slag') return slag(q);
    if (q.tag === 'spur') return spur(q);
    return skin(q, 0.5 * ramp01(1.6, 4, q.x) * ramp01(-6, 0, q.y) + 0.3 * ramp01(-1.4, -3.4, q.z), 0.02);
  },
});
const fore = () => carveForm({
  K, box: [-4.6, 6.4, -10.6, 3.4, -6.6, 4.8], shell: 0.2, blend: 1, core: SOOT[1], skin: 1.5,
  shapes: [
    loft('hide', 'y', [[-9.8, 0, 0, 1.8, 1.9, 1.8], [-6.4, 0, 0, 2.4, 2.5, 2.4], [-2.8, 0.1, 0, 3, 3.1, 3], [0, 0, 0, 2.6, 2.6, 2.7], [1.4, 0, 0, 1.9, 2, 2.1]]),
    ...[[[2.8, -1.4, -0.6], [0.9, 1.9, 2.1], [0, 0, 0.05]], [[2.7, -4.3, -0.6], [0.85, 1.4, 1.9], [0, 0, -0.12]], [[0.3, -2, -2.8], [1.9, 2.2, 0.8], [-0.05, 0, 0]]].map(([at, h, rot]) => slab('slag', at, h, 0.4, { rot, hard: true })),
    horn('spur', [0.3, -0.2, -2.6], [0.1, 0.55, -1], 3.8, 0.95, [0, 0.6, 0]), horn('spur', [3.2, -1.6, -0.8], [1, 0.5, -0.4], 2.6, 0.75),
    // The shackle: a band as thick as a door hinge, a rim top and bottom, bolted shut before and hinged behind.
    lathe('cuff', [0, -7.6, 0], [[-1.45, 3], [1.45, 3.15]], 'y', { wall: 0.75 }), ...[-6.1, -9.1].map((y) => hoop('rim', [0, y, 0], y < -7 ? 2.8 : 2.95, 0.46, 'y', { hard: true })), path('rim', [[0, -9, -3.1], [0, -6.2, -3.2]], 0.62, 0.62, { hard: true }),
    slab('rim', [0, -7.6, 3.2], [0.8, 1.2, 0.8], 0.15, { hard: true }), path('bolt', [[-1.4, -7.6, 3.4], [1.4, -7.6, 3.4]], 0.46, 0.46, { hard: true }), ...[0.8, 2.3, -0.8, -2.3].flatMap((a) => [-6.9, -8.3].map((y) => ell('bolt', [sin(a) * 3.05, y, cos(a) * 3.05], 0.42, { hard: true }))),
    hoop('rim', [3.7, -7.5, -0.5], 0.95, 0.4, 'z', { hard: true }),
  ],
  paint(q) {
    if (q.tag === 'slag') return slag(q);
    if (q.tag === 'spur') return spur(q);
    if (q.tag === 'bolt') return iron(q, 0.24);
    if (q.tag === 'rim') return iron(q, 0.1);
    if (q.tag === 'cuff') {
      // The word that held it, cut into the band and still hot.
      const a = atan2(q.x, q.z);
      const n = ((a * 2.8 + 40) % 1) - 0.5;
      const v = q.y + 7.6;
      if (q.d <= 0 && abs(v) < 0.75 && hypot(q.x, q.z) > 2.7 && abs(abs(a) - 1.55) < 0.5 && (abs(n) < 0.15 || (abs(v) < 0.22 && abs(n) < 0.36))) return DIM;
      return iron(q, -0.04);
    }
    return skin(q, 0.24 + ramp01(-1, -8, q.y) * 0.7, 0);
  },
});
/** Its hand hangs with the palm in, the thumb before. */
const hand = () => carveForm({
  K: 2, box: [-4.2, 3, -8.2, 2, -3.4, 5], shell: 0, blend: 0.8, core: SOOT[1], skin: 1.4,
  shapes: [
    path('hide', [[0, 1, 0], [0, -1, 0]], 1.75, 1.8), slab('hide', [0, -2.3, 0.1], [1.25, 1.9, 2.3], 0.9), ...[-1.8, -0.6, 0.6, 1.8].map((z) => ell('cord', [0.35, -3.8, z + 0.1], [1.1, 0.95, 0.72])),
    path('hide', [[-0.3, -0.8, 1.9], [-1, -2.2, 3.1], [-1.6, -3.6, 3.1]], 0.98, 0.76), path('claw', [[-1.6, -3.4, 3.1], [-2.2, -5, 3.3], [-3.2, -6.6, 2.8]], 0.74, 0.16, { hard: true }),
  ],
  paint: (q) => (q.tag === 'claw' ? claw(q) : skin(q, 0.95, q.tag === 'cord' ? 0.24 : 0.1)),
});
/** Its fingers from the knuckles down, a black claw as long again on each. */
const fingers = () => carveForm({
  K: 2, box: [-4.6, 2, -10.4, 1.2, -3.8, 3.8], shell: 0, blend: 0.5, core: SOOT[1], skin: 1.4,
  shapes: [-1.8, -0.6, 0.6, 1.8].flatMap((z, i) => {
    const l = [3.4, 3.9, 3.8, 3.2][i];
    return [
      path('hide', [[0.1, 0, z], [0.35, -l * 0.55, z * 1.14], [-0.2, -l, z * 1.2]], 0.86, 0.7), ell('cord', [0.4, -l * 0.55, z * 1.14], [0.86, 0.8, 0.8]),
      path('claw', [[-0.1, -l + 0.4, z * 1.2], [-0.4, -l - 2, z * 1.24], [-1.4, -l - 4, z * 1.26], [-3, -l - 5.4, z * 1.24]], 0.76, 0.16, { hard: true }),
    ];
  }),
  paint: (q) => (q.tag === 'claw' ? claw(q) : skin(q, 1, q.tag === 'cord' ? 0.26 : 0.12, { fire: 0.6 })),
});

const thigh = () => carveForm({
  K, box: [-5, 6, -11.8, 4, -5.6, 6], shell: 0.3, blend: 1.2, core: RED[1], skin: 1.5,
  shapes: [
    loft('hide', 'y', [[-10.6, 0, 0.2, 2.2, 2.4, 2.2], [-7.4, 0.1, 0.3, 2.9, 3.1, 2.8], [-3.4, 0.3, 0.2, 3.6, 3.9, 3.6], [0, 0.2, 0, 3.7, 3.8, 4.1], [1.8, 0, 0, 3, 3.1, 3.3]]),
    ell('hide', [1.5, -4.6, 2], [2, 4.2, 2]), ell('hide', [-1.1, -6, 2], [1.7, 3.4, 1.8]), ell('hide', [0.2, -4.4, -2.2], [2.4, 4, 1.9]), slab('slag', [3.5, -3.4, 0], [0.8, 2.4, 2.1], 0.4, { rot: [0, 0, 0.04], hard: true }), slab('slag', [3.1, -7.2, 0.4], [0.75, 1.5, 1.7], 0.4, { rot: [0, 0, -0.08], hard: true }),
  ],
  paint: (q) => (q.tag === 'slag' ? slag(q) : skin(q, ramp01(-5, -11, q.y) * 0.44 + 0.24 * ramp01(-1.4, -4, q.z))),
});
const shin = () => carveForm({
  K, box: [-4.4, 4.4, -10.4, 3.6, -6, 6.4], shell: 0.2, blend: 1, core: SOOT[1], skin: 1.5,
  shapes: [
    loft('hide', 'y', [[-8.8, 0, -0.1, 1.55, 1.6, 1.7], [-6, 0, 0, 1.8, 1.8, 2], [-3, 0, -0.1, 2.3, 2.2, 2.7], [0, 0, 0, 2.5, 2.6, 2.4], [1.4, 0, 0.1, 2, 2.1, 1.9]]), ell('hide', [0.4, -3, -1.6], [1.9, 2.9, 1.9]),
    slab('slag', [0, 0.2, 2.5], [1.8, 1.8, 0.85], 0.45, { hard: true }), slab('slag', [0, -3.4, 1.9], [1.5, 2, 0.75], 0.4, { rot: [0.08, 0, 0], hard: true }), horn('spur', [0, 0.8, 3], [0, 0.5, 1], 2.6, 0.85, [0, 0.6, 0]),
    // The string of its heel, and a spur on the point of the hock.
    path('cord', [[0, -4.6, -2.4], [0, -8, -1.7]], 0.75, 0.85), horn('spur', [0, -7.8, -1.7], [0, 0.65, -1], 3.4, 0.95, [0, 0.7, 0]),
  ],
  paint: (q) => (q.tag === 'slag' ? slag(q) : q.tag === 'spur' ? spur(q) : skin(q, 0.4 + ramp01(0, -7, q.y) * 0.56, q.tag === 'cord' ? 0.12 : 0)),
});
/** From the hock down: a short thick shank and a cloven hoof, coals in the cleft of it. */
const foot = () => {
  const y0 = -GREATER.sole;
  return carveForm({
    K, box: [-4, 4, y0, 2.4, -4, 6.4], shell: 0, blend: 0.8, core: SOOT[1], skin: 1.4,
    shapes: [
      path('hide', [[0, 0.8, -0.2], [0, -1.6, 0.5], [0, -3, 1.6]], 1.7, 1.75), ...[0.5, 1.4, -0.5, -1.4, 2.4, -2.4].map((a) => horn('quill', [sin(a) * 1.4, -2, 1.2 + cos(a) * 1.4], [sin(a) * 0.7, -1, cos(a) * 0.7], 2.4, 0.66)),
      pair(loft('hoof', 'y', [[y0, 1.5, 2.6, 1.4, 2.9, 2.2], [y0 + 1.2, 1.4, 2.3, 1.3, 2.4, 1.9], [y0 + 2.4, 1.2, 2, 1, 1.6, 1.5]], { hard: true })), pair(horn('claw', [1, -3, -0.2], [0.35, -0.6, -1], 1.9, 0.55)),
      slab('coal', [0, y0 + 0.9, 1.6], [0.5, 0.7, 1.4], 0.1, { hard: true }),
    ],
    paint(q) {
      if (q.y < y0) return 0;
      if (q.tag === 'coal') return q.d > 0 ? 0 : DIM;
      if (q.tag === 'quill') return quill(q);
      if (q.tag === 'claw') return claw(q);
      if (q.tag === 'hoof') return q.d > 0 ? 0 : toneAt(CLAW, clamp01(0.3 + 0.3 * q.ny + 0.1 * q.nz + ((q.y * 1.4 + 20) % 1 < 0.3 ? -0.14 : 0) + (q.y < y0 + 0.8 ? 0.16 : 0)));
      return skin(q, 1, 0);
    },
  });
};

/* ------------------------------------------------------------ its chains ------------------------------------------------------------ */

/** Three heavy links to a length; the last of all wrenched open. */
const chain = (open) => () => {
  const pitch = GREATER.length / 3;
  return carveForm({
    K: 2.1, box: [-1.6, 1.6, -GREATER.length - 0.9, 0.9, -1.6, 1.6], shell: 0, blend: 0.1, core: IRON[1],
    shapes: [0, 1, 2].map((n) => {
      const gone = open && n === 2;
      const y = -(n + 0.5) * pitch;
      const at = (a) => { const [u, v] = [sin(a) * 0.84, y + cos(a) * (pitch * 0.5 + 0.26)]; return n % 2 ? [0, v, u] : [u, v, 0]; };
      return path('iron', Array.from({ length: gone ? 9 : 13 }, (_, i) => at((i / 12) * PI * 2 + (gone ? 1.4 : 0))), 0.4, gone ? 0.28 : 0.4, { hard: true });
    }),
    paint: (q) => iron(q, 0.04),
  });
};

let form = null;
export function greaterDemonForm() {
  const both = (id, fn) => [`${id}R`, fn, { twin: `${id}L` }];
  return (form ||= joinForms([], GREATER_U, [
    ['hips', hips], ['chest', chest], ['head', head], ['jaw', jaw], ['skirts', skirts], ...GREATER.tails.map((_, i) => [`tail${i}`, tail(i)]),
    both('arm', arm), both('fore', fore), both('hand', hand), both('finger', fingers), both('thigh', thigh), both('shin', shin), both('foot', foot), ['chain', chain(false)], ['chainEnd', chain(true)],
  ]));
}
