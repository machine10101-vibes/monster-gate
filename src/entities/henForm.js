import { hash3 } from '../engine/voxel.js';
import { carveEven, carveForm, ell, horn, joinForms, loft, path, shine, slab, toneAt, vnoise, clamp01 } from './giantForm.js';

/**
 * The hen of the meadows, carved in pieces: a Light Sussex, white all over but for the black laced hackle about her neck,
 * the black fan of her tail and the black tips of her wings. One unit is 0.05 m; +z is the way she faces. Every piece is
 * carved about the joint it hangs from, as she stands at rest (src/entities/hen.js hangs them together).
 */
const { sin, cos, sqrt, abs, floor, atan2, max } = Math;
const K = 2.6;

const WHITE = [0x7f83a0, 0xa0a3bb, 0xbfc0d0, 0xd8d6da, 0xeae5dc, 0xfaf5e8];
const CREAM = [0x94858a, 0xb3a49c, 0xcfc0ae, 0xe2d6c2, 0xf0e6d2];
const JET = [0x0f1218, 0x171c24, 0x212a33, 0x2c3a40, 0x3a5450];
const RED = [0x5c0a16, 0x84101a, 0xaa161c, 0xc72622, 0xdd4030];
const HORN = [0xa8763c, 0xcf9a52, 0xe8bd76, 0xf6dba2];
const SHANK = [0xa36a34, 0xc98a46, 0xe3a95c, 0xf2c680];

/**
 * Feathers lapped like tiles: `s` counts the rows back from the front, `l` the feathers round a row. Which one a point is
 * on, how far along it (`at`, 0 at its root to 1 at its tip) and how near its edge (0) or its quill (1).
 */
const F = { at: 0, mid: 0, id: 0 };
function feather(s, l, seed) {
  for (let up = 0; up < 2; up++) {
    // The one lying on top first; past its rounded tip, the one it covers.
    const row = floor(s) - 1 + up;
    const at = (s - row) / 2;
    const x = l + (row & 1 ? 0.5 : 0);
    const half = 0.56 * sqrt(max(0, 1 - clamp01((at - 0.5) / 0.5) ** 2));
    const off = x - floor(x) - 0.5;
    if (abs(off) < half || up) {
      F.at = clamp01(at);
      F.mid = 1 - abs(off) / max(0.05, half);
      F.id = hash3(row, floor(x), 3, seed);
      return F;
    }
  }
  return F;
}

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.62, top: 0.26, fold: 0.3, mottle: 0.12, size: 2.4, seed: 5, ...o }) + more);

/** White plumage over a rounded body: how it runs back (`run`) and round (`round`) at a point, `size` across a feather. */
function plumage(q, run, round, { ramp = WHITE, size = 1.7, lip = 0.42, seed = 1 } = {}) {
  const f = feather(run / size, round / size, seed);
  // Each stands a little proud of the next at its tip.
  if (q.d > 0.12 + lip * f.at * (0.55 + 0.45 * f.mid)) return 0;
  const edge = f.at > 0.34 && (f.mid < 0.24 || f.at > 0.94) ? -0.3 : 0;
  return toneAt(ramp, lit(q, edge + 0.04 + (f.at - 0.5) * 0.16 + (f.id - 0.5) * 0.14));
}

const body = () => carveEven({
  K, box: [-7, 7, -6.5, 6, -9.5, 8], shell: 0.6, blend: 2.6, core: 0xb7b9ca,
  shapes: [
    // The keel of her breast, the barrel, the fluff under her tail, the rise of her saddle to it, and her thighs.
    ell('hide', [0, -0.2, 0.4], [4.6, 4.3, 5.6], { rot: [-0.16, 0, 0] }),
    ell('hide', [0, 0.2, 3.6], [3.9, 4, 3.5]),
    ell('fluff', [0, -1.6, -3.6], [4.2, 3.7, 3.8]),
    path('hide', [[0, 1.8, -2.2], [0, 3, -5], [0, 4, -7.2]], 3, 1.7),
    ell('fluff', [2.7, -3, -0.6], [2.3, 2.6, 2.7]),
  ],
  paint(q) {
    const round = atan2(q.x, q.y + 0.6) * 4.4;
    if (q.tag === 'fluff') {
      // Down, not feathers: soft and broken.
      const n = vnoise(q.x * 1.3, q.y * 1.1, q.z * 1.3, 8);
      if (q.d > 0.1 + n * 0.5) return 0;
      return toneAt(CREAM, lit(q, (n - 0.5) * 0.3 + 0.12));
    }
    return plumage(q, 9 - q.z * 0.92 + q.y * 0.42, round, { size: 1.75 });
  },
});

/** The fan: tall feathers in two ranks, folded up along the middle like a tent. */
const tail = () => carveEven({
  K, box: [-4, 4, -2, 9, -8.5, 2], shell: 0.12, blend: 0.4, core: JET[1],
  shapes: [
    ...[[0.35, 1.18, 7.6, 1.05], [0.8, 0.98, 7.9, 1.05], [1.2, 0.78, 7.7, 1.05], [1.55, 0.56, 7, 1], [1.85, 0.34, 6, 0.95]].map(([x, a, len, w], i) => ({
      ...ell('quill', [x * 0.9, sin(a) * len * 0.52, -cos(a) * len * 0.52], [0.36, w, len * 0.56], { rot: [a, 0, 0], hard: true }), a, len, i,
    })),
    ell('root', [0, 0.4, -0.8], [2, 2, 2.3]),
    ell('root', [0, 1.7, -2], [1.6, 2, 2]),
  ],
  paint(q) {
    if (q.tag === 'root') return plumage(q, 4 - q.z + q.y, atan2(q.x, q.y) * 2, { size: 1.5 });
    const { a } = q.shape;
    const along = sin(a) * q.y - cos(a) * q.z;
    const across = cos(a) * q.y + sin(a) * q.z;
    const barb = ((along * 1.4 + abs(across) * 1.2) % 1 + 1) % 1;
    const n = clamp01(0.34 + along * 0.04 + (barb > 0.7 ? 0.14 : 0) - q.crease * 0.2 + (abs(across) < 0.16 ? 0.26 : 0));
    return toneAt(JET, n);
  },
});

/** Neck and hackle: a cape of narrow pointed feathers, each black down the middle with a white edge to it. */
const neck = () => carveEven({
  K, box: [-5, 5, -4.4, 8.4, -5, 5], shell: 0.62, blend: 1.4, core: 0x3a3f4a,
  shapes: [
    loft('hackle', 'y', [[-2.6, 0, -0.5, 3.5, 3, 3.3], [-1.4, 0, -0.2, 3.45, 3.2, 3.3], [0.4, 0, 0, 2.9, 2.8, 2.8], [2.6, 0, 0.1, 2.15, 2.1, 2.1], [5, 0, 0.3, 1.6, 1.65, 1.6], [7.2, 0, 0.5, 1.45, 1.5, 1.5]]),
  ],
  paint(q) {
    const a = atan2(q.x, q.z);
    // Sixteen of them to a row, wider as the cape widens, their points hanging uneven at the hem.
    const f = feather((8.4 - q.y) / 1.5, (a / Math.PI) * 9, 21);
    const hem = -2.5 + 1.3 * abs(((a / Math.PI) * 9 + 100) % 1 - 0.5) + f.id * 0.5;
    if (q.y < hem || q.d > 0.1 + 0.5 * f.at * (0.4 + 0.6 * f.mid)) return 0;
    const dark = f.mid > 0.4 && f.at > 0.1 && f.at < 0.9 && q.y < 5.3 - f.id * 1.6;
    return dark ? toneAt(JET, lit(q, -0.2 + f.mid * 0.12)) : toneAt(WHITE, lit(q, 0.06 + (f.at - 0.5) * 0.2));
  },
});

const head = () => carveEven({
  K: 3.4, box: [-2.6, 2.6, -2.6, 5, -2.8, 4.6], shell: 0.3, blend: 0.9, core: 0xd2d2dc,
  shapes: [
    ell('skull', [0, 0.4, 0.1], [1.62, 1.6, 1.9]),
    ell('skull', [0, -0.5, -0.4], [1.5, 1.4, 1.5]),
    ell('face', [0.95, 0.35, 0.95], [0.78, 0.95, 1.1]),
    // The upper half of her beak, hooked a little at its tip.
    path('beak', [[0, 0.15, 1.5], [0, 0.05, 2.7], [0, -0.35, 3.75]], 0.88, 0.2, { hard: true }),
    // A single comb with five points.
    slab('comb', [0, 2, 0], [0.3, 0.62, 1.75], 0.3, { hard: true }),
    ...[[1.35, 1, 0.42], [0.62, 1.55, 0.46], [-0.2, 1.8, 0.48], [-1.02, 1.6, 0.46], [-1.75, 1.05, 0.42]].map(([z, h, r]) => horn('comb', [0, 2.3, z], [0, 1, -0.22], h, r)),
    ell('lobe', [1.35, -0.5, -0.05], [0.34, 0.62, 0.5], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0.02 && q.tag !== 'skull') return 0;
    if (q.tag === 'beak') return toneAt(HORN, lit(q, q.z > 3.1 ? 0.12 : -0.08));
    if (q.tag === 'comb') return toneAt(RED, lit(q, (q.y - 2.6) * 0.14, { mottle: 0.3, size: 0.9 }));
    if (q.tag === 'lobe') return toneAt(RED, lit(q, 0.16));
    // A round eye, amber about a black pupil with the light in it, in the bare red of her face.
    const e = sqrt((q.y - 0.55) ** 2 + (q.z - 1.02) ** 2);
    if (abs(q.x) > 1 && e < 0.72) {
      if ((q.y - 0.8) ** 2 + (q.z - 1.2) ** 2 < 0.04) return 0xffffff;
      return e < 0.36 ? 0x120e12 : e < 0.58 ? 0xd97a14 : 0x2a080e;
    }
    if (q.tag === 'face' || (q.z > 0.7 && q.y < 0.9 && q.y > -1)) return toneAt(RED, lit(q, 0.02, { mottle: 0.36, size: 0.8 }));
    const f = feather((3 - q.z + q.y * 0.3) / 1.1, (atan2(q.x, q.y) * 1.6) / 0.9, 31);
    if (q.d > 0.04 + 0.24 * f.at) return 0;
    return toneAt(WHITE, lit(q, 0.06 + (f.at - 0.5) * 0.1));
  },
});

/** The lower half of her beak. */
const bill = () => carveEven({
  K: 3.4, box: [-1.2, 1.2, -1, 0.8, -0.8, 2.6], blend: 0.5, core: HORN[1],
  shapes: [path('beak', [[0, 0, -0.2], [0, -0.1, 1], [0, 0, 1.9]], 0.62, 0.2)],
  paint: (q) => (q.d > 0 ? 0 : q.y > 0.12 ? 0x8c2a30 : toneAt(HORN, lit(q, -0.1))),
});

const wattle = () => carveEven({
  K: 3.4, box: [-1.4, 1.4, -2.6, 0.6, -1.1, 1.1], blend: 0.5, core: RED[1],
  shapes: [ell('red', [0.62, -1, 0], [0.4, 1.15, 0.72])],
  paint: (q) => (q.d > 0 ? 0 : toneAt(RED, lit(q, 0.04 - q.y * 0.05, { mottle: 0.34, size: 0.7 }))),
});

/** A wing folded to her side, from the shoulder: rows of coverts, the long feathers under them. The left one (+x out). */
const wing = () => carveForm({
  K, box: [-1.4, 2, -4.4, 2.8, -7.4, 2.6], shell: 0.45, blend: 1, core: 0xa0a3bb,
  shapes: [
    ell('covert', [0.15, -0.4, -1], [0.95, 2.6, 3], { rot: [0.12, 0, 0] }),
    ell('flight', [0.05, -1.1, -3.8], [0.66, 1.9, 3.2], { rot: [0.16, 0, 0] }),
  ],
  paint(q) {
    // The hand of it, black, where it lies along her flank under the rest.
    if (q.z < -3.1 && q.y < -1.9 - 0.12 * (q.z + 3)) return q.d > 0.05 ? 0 : toneAt(JET, lit(q, ((q.y * 1.6 + 20) % 1 < 0.3 ? 0.1 : -0.18)));
    if (q.z < -2.6 - 0.25 * q.y) {
      // The long ones lie nearly level, one under the next.
      const n = (q.y + 0.16 * q.z + 6.4) / 0.86;
      const at = n - floor(n);
      if (q.d > 0.36 * at) return 0;
      return toneAt(WHITE, lit(q, at < 0.3 ? -0.42 : 0.04 + at * 0.1));
    }
    const f = feather((3 - q.z - q.y * 0.35) / 1.35, (q.y + 3) / 1.3, 41);
    if (q.d > 0.06 + 0.4 * f.at) return 0;
    return toneAt(WHITE, lit(q, 0.06 + (f.at > 0.34 && (f.mid < 0.26 || f.at > 0.92) ? -0.32 : 0) + (f.id - 0.5) * 0.14));
  },
});

/** The hand of the wing, tucked under the rest until she opens it: black feathers with white edges. */
const wingtip = () => carveForm({
  K, box: [-1, 1, -2.8, 1.6, -5.8, 0.8], shell: 0.1, blend: 0.4, core: JET[1],
  shapes: [0, 1, 2, 3].map((i) => ell('quill', [0.06 * i - 0.1, 0.35 - i * 0.56, -2.4 + i * 0.28], [0.34, 0.54, 2.9 - i * 0.26], { rot: [0.1 + i * 0.09, 0, 0], hard: true })),
  paint: (q) => (q.d > 0 ? 0 : q.crease > 0.62 ? toneAt(WHITE, lit(q, -0.1)) : toneAt(JET, lit(q, -0.16))),
});

/** Down to the hock, and the bare scaled shank under it. Both hang straight down from their joints. */
const drum = () => carveForm({
  K, box: [-2.6, 2.6, -5.2, 1.8, -2.8, 2.8], shell: 0.5, blend: 1, core: 0xc4b7ab,
  shapes: [loft('fluff', 'y', [[-4.3, 0, 0, 0.62, 0.62, 0.62], [-3.4, 0, 0, 1.05, 1, 1.1], [-1.8, 0, 0.1, 1.75, 1.8, 1.9], [0, 0, 0.1, 2.1, 2.2, 2.2], [1.2, 0, 0, 1.7, 1.8, 1.8]])],
  paint(q) {
    const f = feather((2 - q.y) / 1.3, (atan2(q.x, q.z) * 1.9) / 1.1, 51);
    if (q.d > 0.06 + 0.34 * f.at) return 0;
    return toneAt(CREAM, lit(q, (f.at - 0.5) * 0.16 + (f.id - 0.5) * 0.14));
  },
});

const shank = () => carveForm({
  K: 3, box: [-1.2, 1.2, -4.6, 1, -1.2, 1.2], shell: 0.12, blend: 0.6, core: SHANK[1],
  shapes: [path('leg', [[0, 0.1, 0], [0, -2, 0.04], [0, -4.1, 0]], 0.6, 0.5)],
  paint(q) {
    // Scutes down the front of it.
    const n = (q.y + 6) / 0.62;
    const at = n - floor(n);
    if (q.d > (q.z > 0.1 ? 0.12 * at : 0)) return 0;
    return toneAt(SHANK, lit(q, at < 0.24 && q.z > 0 ? -0.26 : 0.02));
  },
});

/** Three toes before and one behind, each with its claw. */
const foot = () => carveForm({
  K: 3, box: [-2.6, 2.6, -0.62, 1, -2, 3.4], blend: 0.5, core: SHANK[1],
  shapes: [
    ell('toe', [0, 0.05, 0], [0.62, 0.6, 0.66]),
    ...[[-0.62, 2.2], [0, 2.7], [0.62, 2.2], [Math.PI, 1.25]].flatMap(([a, len]) => {
      const at = (r, y) => [sin(a) * r, y, cos(a) * r];
      return [path('toe', [at(0.2, 0.02), at(len * 0.5, 0.06), at(len * 0.86, -0.26)], 0.44, 0.3), path('claw', [at(len * 0.82, -0.18), at(len + 0.2, -0.24), at(len + 0.5, -0.5)], 0.24, 0.1, { hard: true })];
    }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'claw') return toneAt(HORN, lit(q, -0.3));
    const r = sqrt(q.x * q.x + q.z * q.z) / 0.55;
    return toneAt(SHANK, lit(q, r - floor(r) < 0.24 && q.y > 0 ? -0.2 : 0.02));
  },
});

/** Where her joints are, in units: the middle of her body over the ground, and everything else from what it hangs on. */
export const HEN = {
  body: 9.8, tail: [0, 3.4, -6.2], neck: [0, 2.1, 3.8], head: [0, 7.4, 0.5], beak: [0, -0.42, 1.55], wattle: [0, -0.95, 1.5],
  wing: [4.62, 1.4, 1.9], tip: [-0.25, -1.5, -2.9], hip: [2.5, -2.9, -0.4], drum: 4.2, shank: 4.1, sole: 0.55,
};

let form = null;
export function henForm() {
  return (form ||= joinForms([], 0.05, [
    ['body', body], ['tail', tail], ['neck', neck], ['head', head], ['bill', bill], ['wattle', wattle],
    ['wingL', wing, { twin: 'wingR' }], ['tipL', wingtip, { twin: 'tipR' }], ['drum', drum], ['shank', shank], ['foot', foot],
  ]));
}
