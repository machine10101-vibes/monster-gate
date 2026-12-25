import { clamp } from '../engine/voxel.js';
import { GLOW } from './piratePaint.js';
import { carveForm, carveEven, ell, path, hoop, slab, horn, lock, sleeves, pair, joinForms, toneAt } from './giantForm.js';
import { VARK as C } from '../data/varkarn.js';

/**
 * The Battle Beetle: a Tusk Beetle (varkarnModel.js) broken to the saddle, on the wild one's joints and in its
 * proportions, carved finer. Its shell is polished like lacquer, broad deep reds with one bright glint, and gold is
 * kept to thin edges and inlay so each plate reads; ivory horns and tusks, ruby eyes, a fringe of fur below. It wears
 * a midnight cloth worked with suns, a tufted saddle with its irons, and a bridle set with a ruby.
 *
 * Design units are 5 cm; +z forward, +y up, x > 0 its left. Left limbs are carved, right ones mirrored.
 */

const frac = (v) => v - Math.floor(v);
const tri = (v) => 1 - Math.abs(frac(v) * 2 - 1);
const h1 = (i, s) => frac(Math.sin(i * 127.1 + s * 311.7) * 43758.5453);

/* ------------------------------------------------------------ colours and finishes ------------------------------------------------------------ */

const LACQUER = [0x14060a, 0x280a0f, 0x431015, 0x64181c, 0x862326, 0xa93430, 0xc9503f];
const GOLD = [0x452e0e, 0x6d4c16, 0x986f22, 0xbc8d30, 0xd9a942, 0xf0ca70];
const IVORY = [0x8f7748, 0xb89f6c, 0xd8c493, 0xecdcb4, 0xf8efd4];
const FUR = [0x54442a, 0x7a6640, 0xa08a5c, 0xc2ab7a, 0xdcc99c];
const HIDE = [0x120c0a, 0x1f1512, 0x30221c, 0x453229];
const RUBY = [0x3a040e, 0x6a0a18, 0xa01226, 0xd42a3c];
const AMBER = [C.crystalLo, C.crystal, C.crystalHi].map((c) => c | GLOW);
const CLOTH = [0x10122e, 0x191e48, 0x252d66, 0x344086, 0x4a5aa8];
const LEATHER = [0x23110c, 0x3a1e15, 0x553020, 0x744530, 0x966043];
const IRON = [0x6c747c, 0xa2abb2, 0xd6dcdf];
const WOOL = [0x8c7a58, 0xb8a67e, 0xd9c9a2, 0xeee2c4];

const t1 = (ramp, v) => toneAt(ramp, clamp(v, 0, 0.999));
/** Lacquer: smooth deep tones rolling with the form, and one hard glint where it faces the sun. */
function gloss(q, o = 0) {
  const s = q.nx * 0.3 * Math.sign(q.x || 1) + q.ny * 0.84 + q.nz * 0.45;
  return t1(LACQUER, 0.3 + Math.max(-0.25, q.ny) * 0.3 + q.nz * 0.05 - q.crease * 0.1 + (s > 0.955 ? 0.34 : s > 0.86 ? 0.14 : 0) + o);
}
const gold = (q, o = 0) => t1(GOLD, 0.5 + q.ny * 0.32 + o - q.crease * 0.1);
const leather = (q, o = 0) => t1(LEATHER, 0.5 + q.ny * 0.32 + o);
const hide = (q) => t1(HIDE, 0.45 + q.ny * 0.3 - (tri(q.y * 0.5 + Math.sin(q.x * 0.6) * 0.2) < 0.24 ? 0.22 : 0));
const fur = (q) => t1(FUR, 0.22 + q.shape.along(q.x, q.y, q.z) * 0.44 + (h1(q.shape.k ?? 0, 403) - 0.5) * 0.4 + q.ny * 0.14 - q.crease * 0.2);
/** Ivory: ringed near the root where it grew slowly, polished pale to the tip, set in a gold cuff. */
function ivory(q, rings, cuff = 0.13) {
  const t = q.shape.along(q.x, q.y, q.z);
  if (t < cuff) return t > cuff * 0.68 ? GOLD[5] : t > cuff * 0.5 ? GOLD[1] : gold(q);
  return t1(IVORY, 0.36 + t * 0.44 + q.ny * 0.22 - (t < 0.72 && tri(t * rings) < 0.26 ? 0.2 : 0));
}
/** A cut stone: dark at its girdle, a facet lit across the top. */
const ruby = (q) => (q.ny * 0.8 + q.nz * 0.3 + q.nx * 0.2 > 0.86 ? 0xffa6a4 : t1(RUBY, 0.4 + q.ny * 0.5 + q.nz * 0.16));

/* ------------------------------------------------------------ body ------------------------------------------------------------ */

const CASE = { c: [0, 13.5, -6], r: [11.6, 9.6, 16.6] };
const grown = (o) => ell('case', CASE.c, [CASE.r[0] + o, CASE.r[1] + o, CASE.r[2] + o * 0.8]);
const chest = (o) => ell('thorax', [0, 13.4, 11], [10.4 + o, 8.7 + o, 7.4 + o]);

/** The wing cases: two shells meeting on a raised seam, in lapped bands, each with three soft ridges. */
const BAND = (z) => frac((z + 24.4) / 7);
const round = (x, y) => Math.atan2(Math.abs(x) / CASE.r[0], (y - CASE.c[1]) / CASE.r[1]);
function wingCases() {
  const base = grown(0);
  return {
    tag: 'case', hard: true,
    d(x, y, z) {
      const lift = 0.95 * (1 - BAND(z)) ** 1.5 - 0.1 + 0.34 * Math.sin(round(x, y) * 8) ** 2 + 0.7 * Math.max(0, 1 - Math.abs(x)) + (y < 10.9 ? 0.5 : 0);
      return Math.max(base.d(x, y, z) - lift, 9.2 - y);
    },
  };
}
function casePaint(q) {
  const { x, y, z } = q;
  const f = BAND(z);
  if (Math.abs(x) < 0.7) return gold(q, 0.12);
  if (y < 10.8) return y > 10.4 ? GOLD[1] : gold(q, 0.1);
  if (f < 0.12) return f < 0.055 ? GOLD[5] : gold(q);
  if (f < 0.16 || f > 0.95) return LACQUER[0];
  if (f > 0.9) return AMBER[1];
  // Inlaid on the last band, which shows behind the cloth: a drop of amber each side of the seam, set in gold.
  if (z < -17.8) {
    const drop = Math.hypot((Math.abs(x) - 4.6) / 1.9, (y - 14.2) / (y > 14.2 ? 3.2 : 2.3));
    if (drop < 0.5) return AMBER[y > 14.8 ? 2 : 1];
    if (drop < 0.7) return LACQUER[0];
    if (drop < 1) return gold(q, 0.24);
  }
  return gloss(q, (0.5 - f) * 0.1);
}

/** The cloth: midnight velvet from behind the shoulders to well back on the wing cases, its hem in points. */
const WRAP = { z: -2.8, half: 11.2 };
const SUN = [18.4, -8.4];
const wrapHem = (z) => 13 + tri((z - WRAP.z + WRAP.half) / 5.6 + 0.5) * 2.4;
function cloth() {
  const [a, b] = [grown(1.5), chest(0.9)];
  return {
    tag: 'cloth', hard: true,
    d(x, y, z) {
      const fall = clamp((18 - y) / 6, 0, 1);
      return Math.max(Math.min(a.d(x, y, z), b.d(x, y, z)) - Math.sin(z * 1.12) * 0.34 * fall, Math.abs(z - WRAP.z) - WRAP.half, wrapHem(z) - y);
    },
  };
}
function clothPaint(q) {
  const { x, y, z } = q;
  const low = y - wrapHem(z);
  const rim = Math.min(low, WRAP.half - Math.abs(z - WRAP.z));
  if (low < 1) return frac(z * 1.05) < 0.5 ? GOLD[2] : GOLD[4];
  if (rim < 1.5) return CLOTH[0];
  if (rim < 2.3) return gold(q, 0.16);
  // A sun worked in gold over each flank: a disc, a ring and twelve rays.
  const [u, v] = [z - SUN[1], (y - SUN[0]) * 1.08];
  const r = Math.hypot(u, v);
  if (Math.abs(x) > 5) {
    if (r < 1.1) return AMBER[1];
    if (r < 1.7) return GOLD[5];
    const ray = tri((Math.atan2(v, u) / Math.PI) * 6);
    if (r > 2.2 && r < 2.4 + ray * 1.7) return ray > 0.6 ? GOLD[5] : GOLD[3];
  }
  return t1(CLOTH, 0.46 + q.ny * 0.28 + Math.cos(z * 1.12) * 0.16 * clamp((19 - y) / 6, 0, 1));
}

function body() {
  const shapes = [
    ell('hide', [0, 10, -4], [9, 5.4, 15]), ell('hide', [0, 10, 10], [8, 5.4, 7]), wingCases(),
    ell('thorax', [0, 13.4, 11], [10.4, 8.7, 7.4], { hard: true }),
    hoop('rim', [0, 12.6, 16], 7.4, 0.75, 'z', { sq: 0.9 }),
    path('keel', [[0, 21.8, 7.4], [0, 22.7, 11], [0, 18.8, 17.4]], 0.95, 0.6, { hard: true }),
    cloth(),
    horn('horn', [0, 21, -17.4], [0, 1, -0.35], 5.2, 1.7, [0, 0, -2.4]),
    pair(horn('horn', [7.5, 18, 11.6], [0.8, 0.7, -0.05], 7.8, 1.85, [0, 1.2, -3.2])),
    pair(horn('horn', [9.4, 14.4, 12.6], [1, 0.2, 0.2], 4.4, 1.35, [0, 1, -1])),
    pair(hoop('rim', [5.2, 20.5, 13.2], 1.5, 0.5, 'y')), pair(ell('gem', [5.2, 20.8, 13.2], [1.3, 1.2, 1.3], { hard: true })),
  ];
  let n = 500;
  for (let z = -18; z <= 14; z += 1.9) shapes.push(pair(lock([8.8 - Math.abs(z + 2) * 0.14, 10.6, z], 4.8 + h1(n, 441) * 2.6, 1.35, 0.8, -1.2, n++)));
  // Tassels off the corners of the cloth.
  for (const z of [-13.4, 7.6]) shapes.push(pair(path('tassel', [[10.6, 15.6, z], [11.7, 13.4, z], [11.9, 10.2, z]], 0.7, 1.05, { hard: true })));
  return carveEven({
    K: 2.3, pivot: [0, 10, 0], box: [-20, 20, 2, 32, -27, 22], shapes, blend: 1, core: LACQUER[0], skin: 0.9,
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      switch (tag) {
        case 'case': return casePaint(q);
        case 'cloth': return clothPaint(q);
        case 'thorax': {
          if (y < 9.8) return y < 8.6 ? hide(q) : gold(q, 0.08);
          if (z < 9.4 && z > 8.9) return GOLD[3];
          // A scroll of gold inlay on each shoulder, open toward the front.
          const [u, v] = [z - 13, y - 14.6];
          const r = Math.hypot(u, v);
          if (Math.abs(x) > 5 && r > 2.5 && r < 3 && u - v * 0.4 > -2.2) return GOLD[4];
          return gloss(q);
        }
        case 'rim': case 'keel': return y < 8 ? hide(q) : gold(q, 0.06);
        case 'horn': return ivory(q, 6, 0.2);
        case 'gem': return ruby(q);
        case 'lock': return fur(q);
        case 'tassel': {
          const t = q.shape.along(Math.abs(x), y, z);
          return t < 0.3 ? gold(q, 0.1) : t < 0.36 ? GOLD[0] : frac(Math.atan2(q.nx, q.nz) * 2.4) < 0.4 ? CLOTH[2] : CLOTH[4];
        }
        default: return hide(q);
      }
    },
  });
}

/** The saddle: the rider sits at (0, 26, 0), each foot at (±12, 13, 4). */
const halfSeat = (z) => 6.5 - Math.max(0, z - 1) * 0.24 - Math.max(0, -z - 3) * 0.14;
const seat = {
  tag: 'seat', hard: true,
  d(x, y, z) {
    const a = Math.abs(x);
    const top = 25.6 + (z / 7) ** 2 * 1.5 - Math.max(0, a - halfSeat(z) + 1.8) ** 2 * 0.42;
    return Math.max((y - top) * 0.9, a - halfSeat(z), 21.4 - y, Math.abs(z) - 7.6);
  },
};
/** The skirts: leather that lies on the cloth, square to the rider's leg. */
const skirtEdge = (y, z) => Math.min(6.4 - Math.abs(z - 1), y - 16 - Math.max(0, Math.abs(z - 1) - 3.6) ** 2 * 0.3);
function skirts() {
  const [a, b] = [grown(2.3), chest(1.7)];
  return { tag: 'skirt', hard: true, d: (x, y, z) => Math.max(Math.min(a.d(x, y, z), b.d(x, y, z)), -skirtEdge(y, z), 4 - Math.abs(x)) };
}
function saddle() {
  const shapes = [
    seat, skirts(),
    ell('cantle', [0, 25.9, -7.6], [6.5, 3.6, 1.3], { hard: true }),
    path('bind', [[-6.2, 25.4, -7.2], [-4.6, 28.6, -8.2], [0, 30, -8.8], [4.6, 28.6, -8.2], [6.2, 25.4, -7.2]], 0.68, 0.68, { hard: true }),
    ell('pommel', [0, 25.4, 7.4], [5, 2.6, 1.6], { hard: true }),
    path('bind', [[-4.9, 24.6, 7.4], [-2.8, 27.1, 7.8], [0, 28, 8], [2.8, 27.1, 7.8], [4.9, 24.6, 7.4]], 0.6, 0.6, { hard: true }),
    ell('boss', [0, 25.8, 8.6], [1.6, 1.6, 0.8], { hard: true }), ell('gem', [0, 25.8, 9.3], [1.05, 1.05, 0.7], { hard: true }),
    // The bedroll strapped behind the cantle.
    { ...path('roll', [[-7.4, 25.2, -12], [7.4, 25.2, -12]], 2.3, 2.3, { hard: true }) },
    ...[-4, 4].map((x) => hoop('tie', [x, 25.2, -12], 2.36, 0.42, 'x', { h: 1.5 })),
    pair(slab('buckle', [4, 26.6, -14.1], [0.9, 0.7, 0.5], 0.2)),
    pair(path('strap', [[8.8, 22.6, 2], [11.6, 19, 3], [12.6, 16.6, 3.8]], 0.95, 0.85, { hard: true, flat: 0.5 })),
    pair(slab('buckle', [12.2, 18.2, 3.3], [0.6, 1, 1.15], 0.25)),
    pair(hoop('iron', [12, 14.7, 4], 1.75, 0.38, 'z', { h: 2.1 })),
    pair(slab('iron', [12, 12.9, 4], [1.9, 0.36, 1.4], 0.2)),
  ];
  return carveEven({
    K: 2.7, pivot: [0, 10, 0], box: [-15, 15, 12, 31.5, -15.5, 11], shapes, blend: 0.3, core: LEATHER[0], skin: 0.8,
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const a = Math.abs(x);
      switch (tag) {
        case 'seat': {
          if (q.ny < 0.4) return Math.abs(y - 23.6) < 0.3 ? GOLD[3] : leather(q, -0.12);
          const e = halfSeat(z) - a;
          if (Math.abs(e - 1.3) < 0.24) return GOLD[4];
          if (e < 1.3) return leather(q, 0.06);
          // Tufted: a button at each crossing of the seams.
          const [m, n] = [tri((x + z) / 3.4), tri((x - z) / 3.4)];
          if (Math.max(m, n) < 0.24) return GOLD[5];
          return t1(CLOTH, 0.62 + Math.min(m, n) * 0.24 - (Math.min(m, n) < 0.16 ? 0.36 : 0));
        }
        case 'skirt': {
          const e = skirtEdge(y, z);
          if (e < 0.5) return LEATHER[0];
          if (e > 0.9 && e < 1.4) return frac((e === 6.4 - Math.abs(z - 1) ? y : z) / 1.2) < 0.6 ? GOLD[4] : leather(q);
          return leather(q, 0.12);
        }
        case 'cantle': {
          const r = Math.hypot(x, y - 26.4);
          return z > -8.4 ? leather(q, 0.02) : r < 1 ? AMBER[1] : r < 1.6 ? GOLD[5] : r < 2.4 && tri((Math.atan2(y - 26.4, x) / Math.PI) * 4) > 0.5 ? GOLD[3] : leather(q, 0.02);
        }
        case 'pommel': return leather(q, 0.02);
        case 'bind': return gold(q, 0.04);
        case 'boss': return gold(q, 0.1);
        case 'gem': return ruby(q);
        case 'roll': {
          const r = Math.hypot(y - 25.2, z + 12);
          if (a > 8.4) return frac(r * 0.72 - Math.atan2(y - 25.2, z + 12) / 6.2832) < 0.38 ? WOOL[0] : WOOL[3];
          return frac(a / 2.7) < 0.24 ? CLOTH[3] : t1(WOOL, 0.45 + q.ny * 0.4);
        }
        case 'tie': return leather(q, -0.12);
        case 'strap': return Math.abs(q.nz) > 0.8 ? LEATHER[0] : leather(q, -0.04);
        case 'buckle': return a > 10 && Math.hypot(y - 18.2, z - 3.3) < 0.55 ? LEATHER[0] : GOLD[4];
        default: return y < 13.4 && q.ny > 0.5 && frac(z / 0.8) < 0.4 ? IRON[0] : t1(IRON, 0.5 + q.ny * 0.4);
      }
    },
  });
}

/* ------------------------------------------------------------ head ------------------------------------------------------------ */

const EYE = [6.1, 12.8, 21.6];

function head() {
  const shapes = [
    ell('skull', [0, 11.2, 19.5], [6.7, 5.5, 5.8]), ell('skull', [0, 9.8, 23], [4.7, 3.8, 3.8]),
    path('nose', [[0, 14.4, 20.6], [0, 19, 25], [0, 23.6, 26.6], [0, 28.6, 24.8]], 2.45, 0.32, { hard: true, pow: 1.1 }),
    path('keel', [[0, 13.8, 24.9], [0, 11.6, 26.4], [0, 8.4, 26.9]], 0.75, 0.6, { hard: true }),
    pair(ell('skull', [5, 12.6, 20.9], [2.7, 3.1, 3.1])),
    pair(ell('eye', EYE, [2, 2.1, 2.35], { hard: true })),
    pair(path('brow', [[4.6, 14.8, 24.2], [7, 15.6, 22], [7.7, 14.4, 18.8]], 0.72, 0.55, { hard: true })),
    pair(path('brow', [[5.6, 10.8, 23.6], [7.5, 10.5, 21.4], [7.5, 11.6, 18.8]], 0.5, 0.45, { hard: true })),
    pair(ell('socket', [3.9, 9, 23.2], [2.55, 2.55, 2.4], { hard: true })),
    // The two forward tusks its kind is named for, mandibles between them, and feelers that end in a fan.
    pair(path('tusk', [[3.8, 9, 23], [7.8, 6.8, 30.5], [6.8, 8.4, 37], [3.6, 13.2, 42]], 2.35, 0.3, { hard: true, pow: 1.2 })),
    pair(path('jaw', [[2, 7.4, 24.4], [3.2, 6.2, 27.6], [0.9, 5.8, 29.6]], 1.1, 0.35, { hard: true })),
    pair(path('horn', [[5.4, 14.6, 18.2], [8.4, 17, 16.8], [10, 20.4, 14.6]], 1.4, 0.3, { hard: true })),
    pair(path('feeler', [[3.4, 14.6, 23.4], [6.6, 17.8, 27], [10.2, 18.8, 28.8]], 0.52, 0.45, { hard: true })),
    ...[-1, 0, 1].map((i) => pair(ell('fan', [12, 19 + i * 1.25, 29.6 + i * 0.5], [2.3, 0.5, 1.15], { hard: true, rot: [0, -0.35, i * 0.34] }))),
    // The bridle: a band over the crown and one across the nose, a cheekpiece to each bit ring, a ruby on the brow.
    hoop('strap', [0, 11, 16.9], 6.7, 0.6, 'z', { sq: 0.86, h: 1.3 }),
    path('strap', [[-6, 9.6, 22.4], [-3.4, 12.8, 25], [0, 13.6, 25.6], [3.4, 12.8, 25], [6, 9.6, 22.4]], 0.62, 0.62, { hard: true }),
    pair(path('strap', [[6.8, 12.2, 17.2], [7.1, 9.8, 20], [6.3, 9.5, 22.4]], 0.58, 0.58, { hard: true })),
    pair(hoop('ring', [6.5, 9.5, 22.8], 1.15, 0.4, 'x')),
    ell('mount', [0, 16.4, 18.2], [2.4, 1.1, 2.3], { hard: true }), ell('gem', [0, 17.1, 18.2], [1.5, 1.1, 1.5], { hard: true }),
  ];
  for (let i = 0; i < 5; i++) shapes.push(lock([-3.6 + i * 1.8, 7.4, 20.6], 4.2 + h1(i, 443) * 1.8, 1.25, 0, 0.8, i + 600));
  return carveEven({
    K: 2.35, pivot: [0, 11.5, 15.5], box: [-15.5, 15.5, 1, 30, 12.6, 44], shapes, blend: 1.6, core: LACQUER[0], skin: 0.9,
    paint: (q) => {
      if (q.d > 0) return 0;
      const { x, y, z, tag } = q;
      const a = Math.abs(x);
      switch (tag) {
        case 'nose': return ivory(q, 8, 0.15);
        case 'horn': return ivory(q, 6, 0.2);
        case 'tusk': {
          // A band of gold with a dark line each side of it, half way along.
          const m = Math.abs(q.shape.along(a, y, z) - 0.42);
          return m < 0.028 ? gold(q, 0.12) : m < 0.04 ? GOLD[0] : ivory(q, 12, 0.13);
        }
        case 'strap': return frac((a + y + z) * 0.42) < 0.2 ? GOLD[4] : leather(q, 0.04);
        case 'ring': return t1(IRON, 0.5 + q.ny * 0.4);
        case 'mount': return gold(q, 0.14);
        case 'gem': return ruby(q);
        case 'jaw': return t1(HIDE, 0.6 + q.ny * 0.4);
        case 'eye': {
          // A ruby dome of facets with the sky in it.
          const [u, v] = [z - EYE[2], y - EYE[1]];
          if (Math.hypot(u - 0.7, v - 0.85) < 0.5) return 0xffe2dc | GLOW;
          const seam = Math.min(tri(v / 2.2 + 0.25), tri((u + v * 0.5) / 2.2 + 0.25)) < 0.2;
          return seam ? RUBY[1] : v > 0 ? RUBY[3] | GLOW : RUBY[2] | GLOW;
        }
        case 'brow': case 'keel': return gold(q, 0.06);
        case 'socket': return q.crease > 0.5 ? GOLD[1] : gold(q, 0.02);
        case 'feeler': return tri(q.shape.along(a, y, z) * 6) < 0.3 ? GOLD[4] : LACQUER[2];
        case 'fan': return a > 13.4 ? GOLD[4] : t1(LACQUER, 0.62 + q.ny * 0.3);
        case 'lock': return fur(q);
        default: {
          if (y < 7.6) return hide(q);
          // The face plate: a gold line down each side of the brow.
          const line = Math.abs(a - 2.6 - Math.max(0, 21 - z) * 0.16);
          if (y > 12 && line < 0.24) return GOLD[3];
          return gloss(q, 0.02);
        }
      }
    },
  });
}

/* ------------------------------------------------------------ legs ------------------------------------------------------------ */

function limbPaint(q) {
  if (q.d > 0) return 0;
  if (q.tag === 'horn') return ivory(q, 4, 0.2);
  if (q.tag === 'claw') return ivory(q, 4, 0);
  if (q.tag === 'cuff') return gold(q, 0.04);
  if (q.tag === 'sleeve') {
    // Each sleeve ends in a gold lip over the shadow of the next.
    const f = frac(q.shape.along(q.x, q.y, q.z) * q.shape.n);
    if (f > 0.86) return f > 0.95 ? GOLD[2] : gold(q, 0.16);
    if (f < 0.09) return LACQUER[0];
  }
  return gloss(q, 0.04);
}
function thigh({ z, dz }) {
  const knee = [16, 13.5, z + dz];
  return carveForm({
    K: 2.1, pivot: [7.5, 9, z], box: [4, 20, 5, 20, Math.min(z, z + dz) - 5, Math.max(z, z + dz) + 5], blend: 0.6, core: LACQUER[0], skin: 0.9,
    shapes: [
      sleeves('sleeve', [[7, 8.8, z], [11.6, 12.6, z + dz * 0.45], knee], 2.55, 1.95, 3, 0.7), hoop('cuff', [15.1, 13.4, z + dz * 0.9], 2, 0.5, 'x', { h: 1.2 }), ell('cap', knee, 2.4, { hard: true }),
      horn('horn', [12.6, 14.2, z + dz * 0.55], [0.2, 1, 0], 3, 0.85), horn('horn', knee, [0.5, 1, 0], 5, 1.15),
    ],
    paint: limbPaint,
  });
}
function shin({ z, dz }) {
  const knee = [16, 13.5, z + dz];
  const foot = [20, 2, z + dz * 1.9];
  const at = (t) => knee.map((v, i) => v + (foot[i] - v) * t);
  const shapes = [sleeves('sleeve', [at(0.02), at(1)], 1.95, 1.2, 3, 0.65), ell('cap', at(1), [1.7, 1.4, 1.7], { hard: true })];
  for (const t of [0.42, 0.7]) shapes.push(horn('horn', at(t), [1, 0.1, 0], 3, 0.75));
  for (const k of [-1, 0, 1]) shapes.push(path('claw', [[foot[0], 2, foot[2]], [foot[0] + (k ? 0.7 : 1.4), 1.7, foot[2] + k * 1.7 + 1.1], [foot[0] + (k ? 0.9 : 1.9), 0.4, foot[2] + k * 2.6 + 2.2]], 1.05, 0.28, { hard: true }));
  return carveForm({ K: 2.1, pivot: knee, box: [12, 25, 0, 17, Math.min(knee[2], foot[2]) - 4, Math.max(knee[2], foot[2]) + 7], blend: 0.5, core: LACQUER[0], skin: 0.9, shapes, paint: limbPaint });
}

/* ------------------------------------------------------------ assembly ------------------------------------------------------------ */

/** Carves the ridden beetle on the wild one's joints: `spec` and `legs` as varkarnModel.js lists them. */
export function battleBeetleForm(spec, size, legs) {
  return joinForms(spec, size, [
    ['body', body()], ['body', saddle()], ['head', head()],
    ...legs.filter((L) => L.s > 0).flatMap((L) => {
      const twin = L.id.replace('L', 'R');
      return [[`${L.id}u`, thigh(L), { twin: `${twin}u` }], [`${L.id}l`, shin(L), { twin: `${twin}l` }]];
    }),
  ]);
}
