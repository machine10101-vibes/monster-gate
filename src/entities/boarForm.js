import { carveEven, carveForm, ell, horn, joinForms, loft, path, shine, toneAt, vnoise, clamp01 } from './giantForm.js';
import { fur } from './coat.js';
import { GLOW } from './piratePaint.js';

/**
 * The Thorn Boar, carved in pieces: a wild boar with the high shoulders, the narrow hips and the long wedge of a head
 * that they have, gone wrong at the gate. Thorns stand out of his back and a briar has grown round him. One unit is
 * 0.05 m; +z is the way he faces. Every piece is carved about the joint it hangs from (src/entities/boar.js).
 */
const { sin, cos, sqrt, abs, floor, atan2, PI } = Math;
const K = 2.1;

const COAT = [0x1c110e, 0x2d1b14, 0x422719, 0x5a3620, 0x744a2b, 0x90643c, 0xab8053];
const SOCK = [0x120c0c, 0x1d1412, 0x2b1d17, 0x3d2a1e, 0x523927];
const BRISTLE = [0x0f0b0d, 0x1b1315, 0x2a1d1b, 0x413026, 0x6a523a];
const SKIN = [0x3c2426, 0x5a3634, 0x784c46, 0x95655a, 0xb08474];
const TUSK = [0x7d6a4e, 0xa99470, 0xd0be96, 0xece0c2, 0xfcf6e4];
const THORN = [0x1f1310, 0x331f16, 0x4d311d, 0x6e4a2a, 0x977043, 0xc8a872, 0xefdcb0];
const VINE = [0x14301a, 0x1f4a22, 0x33692c, 0x4c8c38, 0x74b04c];
const LEAF = [0x1d4a24, 0x2f6e2e, 0x4b963c, 0x76bb50, 0xa5d86e];
const HOOF = [0x0e0b0d, 0x1a1516, 0x2a2322, 0x443a36];
const MOUTH = 0x3a1014;

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.5, top: 0.26, fold: 0.32, mottle: 0.16, size: 2.4, seed: 5, ...o }) + more);
/** His coat: darkest along the back, warm on the flank, paler under him. */
const coat = (q, run, round, o = {}) => fur(q, run, round, { ramp: COAT, size: 2.3, wide: 1.25, lip: 0.5, seed: 3, ...o });
/** A thorn: bark at its root, bone at its tip. */
const thornC = (q) => (q.d > 0.02 ? 0 : toneAt(THORN, clamp01(0.06 + q.shape.along(q.x, q.y, q.z) ** 1.7 * 0.9 + q.nx * 0.1 + q.ny * 0.08)));
const thorn = (p, d, len, r, bend) => horn('thorn', p, d, len, r, bend);

/** Shoulders and chest, from the neck to the small of his back. */
const chest = () => carveEven({
  K, box: [-10, 10, -9, 17, -9, 13], shell: 0.6, blend: 2.6, core: COAT[2],
  shapes: [
    loft('hide', 'z', [[-7.5, 0, 0.2, 4.6, 4.6, 5], [-5, 0, 0.1, 5.9, 6.2, 6.3], [-1, 0, 0, 6.6, 7.8, 7], [3, 0, 0, 6.8, 9.2, 7.2], [7, 0, 0.2, 6, 8.8, 6.6], [10, 0, 0.6, 4.7, 6.6, 5], [11.5, 0, 0.8, 3.4, 4.8, 3.6]]),
    ell('hide', [0, 6.2, 3.6], [3.4, 4.4, 6.2]),
    // The shield over his shoulder, where the hide is thickest.
    ell('shield', [4.7, -0.8, 5], [2.7, 5.6, 4.3], { rot: [0.2, 0, 0.08] }),
    ...[[3.1, 8, 7, 5.4, 1.35], [3.7, 7.6, 1.6, 7.6, 1.7], [3.3, 6.6, -3.4, 5.4, 1.35]].map(([x, y, z, len, r]) => thorn([x, y - 1.4, z], [0.7, 1, -0.3], len, r, [0.7, 0.2, -2.8])),
    thorn([6.2, 3, 4.6], [1, 0.62, -0.3], 5.8, 1.45, [0.2, 1.4, -2.2]),
    thorn([6.5, -0.6, -1], [1, 0.3, -0.5], 3.6, 1, [0, 1, -1]),
  ],
  paint(q) {
    if (q.tag === 'thorn') return thornC(q);
    const round = atan2(abs(q.x), q.y + 1) * 7;
    const back = clamp01((q.y - 4) / 6);
    const under = clamp01((-3.5 - q.y) / 3);
    return coat(q, 14 - q.z * 0.9 - q.y * 0.55, round, { more: 0.14 - back * 0.36 + under * 0.1 + (q.tag === 'shield' ? 0.06 : 0), lip: 0.5 + back * 0.12 });
  },
});

/** The briar that has grown round him, wound over one shoulder and under his chest. Joined to his chest. */
const briar = () => {
  const at = (u) => {
    const a = u * 2 * PI + 0.9;
    const c = [cos(a), sin(a)];
    return [c[0] * 7.1, c[1] > 0 ? c[1] * 9.6 : c[1] * 7.4, 2.2 + sin(a * 1 + 2.4) * 3.6 + sin(a * 3) * 0.5];
  };
  const N = 22;
  const pts = Array.from({ length: N + 1 }, (_, i) => at(i / N));
  const out = (i) => [pts[i][0] / 7.1, pts[i][1] / 9];
  return carveForm({
    K: 2.4, box: [-11, 11, -11, 14, -6, 10], blend: 0.4, core: VINE[1],
    shapes: [
      path('vine', pts, 0.62, 0.62),
      path('vine', Array.from({ length: 12 }, (_, i) => {
        const p = at(i / 11 * 0.55 + 0.1);
        const w = i * 1.7;
        return [p[0] * 1.05, p[1] * 1.05, p[2] + cos(w) * 0.9];
      }), 0.42, 0.3),
      ...[1, 4, 6, 9, 12, 15, 18, 20].map((i) => horn('spur', pts[i], [out(i)[0], out(i)[1], i % 2 ? 0.7 : -0.7], 1.7, 0.42)),
      ...[2, 5, 7, 8, 10, 13, 17, 21].map((i, n) => {
        const [x, y] = out(i);
        const a = atan2(y, x);
        return ell('leaf', [pts[i][0] + x * 0.9, pts[i][1] + y * 0.9, pts[i][2] + (n % 2 ? 1.5 : -1.5)], [0.3, 0.95, 1.75], { rot: [n % 2 ? 0.4 : -0.4, 0, a + 0.35], hard: true });
      }),
    ],
    paint(q) {
      if (q.d > 0) return 0;
      if (q.tag === 'spur') return toneAt(THORN, clamp01(0.3 + q.shape.along(q.x, q.y, q.z) * 0.7));
      if (q.tag === 'leaf') return toneAt(LEAF, lit(q, 0.02 + (abs(q.crease) > 0.9 ? 0.1 : 0), { mottle: 0.4, size: 0.8 }));
      return toneAt(VINE, lit(q, (floor(q.x * 0.9 + q.y * 0.7 + q.z) & 1) * 0.12 - 0.05));
    },
  });
};

/**
 * The crest of stiff bristles down his back, in three lengths: laid flat as he feeds, up on end when he means it. `len`
 * of it runs back from its joint, falling away by `fall`, `tall` at one end and at the other.
 */
const crest = (len, fall, [from, to]) => () => carveEven({
  K, box: [-2.4, 2.4, -3, 6.6, -len - 5, 3], blend: 0.3, core: BRISTLE[1],
  shapes: Array.from({ length: Math.ceil(len / 0.5) }, (_, i) => {
    const u = (i * 0.5) / len;
    return horn('hair', [(i % 2) * 0.62 + 0.2, -fall * u - 0.7, 1.4 - i * 0.5], [(i % 3) * 0.13, 1, -0.8 - (i % 4) * 0.12], from + (to - from) * u + 0.8 + (i % 3) * 0.4, 0.52, [0, -0.2, -0.7]);
  }),
  paint: (q) => (q.d > 0 ? 0 : toneAt(BRISTLE, clamp01(0.06 + q.shape.along(q.x, q.y, q.z) * 0.72 + q.nx * 0.1 + q.ny * 0.08))),
});

/** Loins, rump and the tops of his hind legs. */
const rump = () => carveEven({
  K, box: [-9, 9, -9, 12, -14, 7], shell: 0.6, blend: 2.4, core: COAT[2],
  shapes: [
    loft('hide', 'z', [[-9.6, 0, -0.8, 1.8, 2, 2], [-8, 0, -0.6, 3.6, 3.8, 3.8], [-4.5, 0, -0.4, 5.3, 5.5, 5.4], [-1, 0, -0.3, 5.9, 6.3, 6.1], [2.5, 0, -0.4, 5.9, 6.4, 6.4], [5.5, 0, -0.4, 5, 5.2, 5.6]]),
    ell('ham', [3.9, -2.4, -4.2], [2.5, 5, 4.1], { rot: [-0.24, 0, 0] }),
    ...[[2.6, 5, -2.2, 4.8, 1.25], [1.9, 3.6, -6.2, 3.6, 1]].map(([x, y, z, len, r]) => thorn([x, y - 1.2, z], [0.66, 1, -0.5], len, r, [0.5, 0, -1.8])),
    thorn([5.2, 1.4, -3.4], [1, 0.4, -0.5], 3.4, 0.95, [0.1, 0.8, -0.9]),
  ],
  paint(q) {
    if (q.tag === 'thorn') return thornC(q);
    const round = atan2(abs(q.x), q.y + 1) * 6;
    const back = clamp01((q.y - 3) / 4);
    return coat(q, 12 - q.z * 0.8 - q.y * 0.7, round, { more: 0.12 - back * 0.34 + (q.tag === 'ham' ? 0.05 : 0) });
  },
});

/** Neck and skull, running down in one long wedge to the disc of his snout. */
const head = () => carveEven({
  K: 2.5, box: [-7, 7, -8, 9, -6, 17], shell: 0.55, blend: 1.5, core: COAT[2],
  shapes: [
    loft('hide', 'z', [[-5, 0, 0.6, 4.9, 6.2, 5.2], [-2, 0, 0.5, 4.9, 6, 5.2], [1.6, 0, 0, 4.4, 4.9, 4.6], [5, 0, -0.9, 3.5, 3.7, 2.8], [8, 0, -1.8, 2.6, 2.7, 1.5], [11.4, 0, -2.6, 2.1, 2.1, 1.4], [14, 0, -3, 2.05, 1.9, 1.6]]),
    // Cheek, brow and the wart under his eye.
    ell('cheek', [2.9, -1.6, 2.6], [1.9, 2.8, 2.7]),
    path('brow', [[0.8, 2.5, 5.7], [2.4, 2.5, 5.1], [3.6, 1.8, 3.4]], 0.62, 0.6),
    ell('wart', [2.9, -0.9, 7], [0.62, 0.6, 0.8]),
    ell('disc', [0, -3.05, 14.5], [2.35, 2.2, 0.82], { hard: true }),
    // The short whetters of his upper jaw.
    path('tusk', [[1.7, -3.1, 10.4], [2.9, -2.9, 11], [3.3, -1.5, 11.3]], 0.66, 0.26, { hard: true }),
    ...Array.from({ length: 13 }, (_, i) => horn('hair', [(i % 2) * 0.55 + 0.2, 5.4 - (i > 4 ? (i - 4) ** 2 * 0.045 : (4 - i) * -0.05), -3.4 + i * 0.62], [(i % 3) * 0.16, 1, -1], 2.9 - i * 0.1, 0.5, [0, -0.1, -0.7])),
  ],
  paint(q) {
    if (q.tag === 'tusk') return q.d > 0 ? 0 : toneAt(TUSK, clamp01(0.2 + q.shape.along(q.x, q.y, q.z) * 0.7));
    if (q.tag === 'hair') return q.d > 0 ? 0 : toneAt(BRISTLE, clamp01(0.04 + q.shape.along(q.x, q.y, q.z) * 0.7));
    if (q.tag === 'disc') {
      if (q.d > 0) return 0;
      // Two nostrils in it, wet round their rims.
      const n = ((abs(q.x) - 0.95) / 0.55) ** 2 + ((q.y + 3.05) / 0.85) ** 2;
      if (q.z > 14.6 && n < 1) return 0x2a1012;
      return toneAt(SKIN, lit(q, n < 1.9 ? 0.16 : -0.02));
    }
    // The eye, small and burning under the brow.
    const e = sqrt(((q.y - 1.05) / 0.62) ** 2 + ((q.z - 5.5) / 0.8) ** 2);
    if (abs(q.x) > 2 && e < 1.25) {
      if (q.d > 0.06) return 0;
      return e < 0.42 ? 0xffd27a | GLOW : e < 0.85 ? 0xd8321a | GLOW : 0x150809;
    }
    if (q.tag === 'wart') return q.d > 0 ? 0 : toneAt(SOCK, lit(q, 0.08, { mottle: 0.4, size: 0.6 }));
    const bare = clamp01((q.z - 9.6) / 3.4);
    if (bare > 0.35 + vnoise(q.x, q.y, q.z, 4) * 0.4) return q.d > 0 ? 0 : q.y < -3.6 ? MOUTH : toneAt(SKIN, lit(q, -0.1 + ((q.z * 1.3) % 1 < 0.24 && q.y > -2 ? -0.16 : 0)));
    if (q.y < -3.3 && q.z > 4.2 && abs(q.x) < 1.6) return q.d > 0 ? 0 : MOUTH;
    const round = atan2(abs(q.x), q.y + 1.5) * 4;
    // Grizzled along the cheek.
    const pale = q.tag === 'cheek' ? 0.16 : q.z > 5 ? 0.05 : 0;
    return coat(q, 20 - q.z - q.y * 0.35, round, { size: q.z > 5 ? 1.2 : 1.9, wide: q.z > 5 ? 0.8 : 1.1, lip: q.z > 5 ? 0.16 : 0.5, more: pale - (q.tag === 'brow' ? 0.16 : 0) - clamp01((q.y - 3) / 3) * 0.16 });
  },
});

/** The lower jaw, with the great tusks that he fights with. */
const jaw = () => carveEven({
  K: 2.5, box: [-5.4, 5.4, -2.6, 6.4, -2, 11.4], shell: 0.3, blend: 0.8, core: COAT[1],
  shapes: [
    loft('hide', 'z', [[-1.4, 0, -0.3, 2.6, 1, 1.7], [2, 0, -0.3, 2.5, 0.9, 1.7], [6, 0, -0.1, 1.7, 0.7, 1.2], [9.6, 0, 0.2, 1.4, 0.7, 0.8]]),
    path('tusk', [[1.5, 0, 7.4], [3.5, 0.5, 8.6], [4.5, 2.4, 8.9], [4.2, 4.6, 7.9]], 0.98, 0.22, { hard: true }),
  ],
  paint(q) {
    if (q.tag === 'tusk') return q.d > 0 ? 0 : toneAt(TUSK, clamp01(0.12 + q.shape.along(q.x, q.y, q.z) * 0.84 + q.nx * 0.06));
    if (q.ny > 0.62 && q.y > 0.2) return q.d > 0 ? 0 : abs(q.x) > 1.05 - q.z * 0.02 && floor(q.z * 1.25) % 2 ? TUSK[2] : MOUTH;
    if (q.z > 8.6) return q.d > 0 ? 0 : toneAt(SKIN, lit(q, -0.1));
    return coat(q, 14 - q.z, atan2(q.x, -q.y) * 2.4, { size: 1.3, wide: 0.8, lip: 0.3, more: -0.08 });
  },
});

/** An ear, a ragged cup of fur open to the front. The left one. */
const ear = () => carveForm({
  K: 2.6, box: [-1.8, 4.6, -1, 7, -2, 1.6], shell: 0.24, blend: 0.6, core: COAT[1],
  shapes: [
    ell('hide', [0.8, 2, -0.1], [1.45, 2.6, 0.66], { rot: [-0.1, 0.2, -0.36] }),
    path('hide', [[1.4, 3.4, -0.2], [2.3, 5.6, -0.6]], 0.86, 0.2),
  ],
  paint(q) {
    const c = q.x - 0.8 - (q.y - 2) * 0.36;
    if (q.nz > 0.3 && abs(c) < 0.95 - q.y * 0.1 && q.y > 0.6) return q.d > -0.24 ? 0 : toneAt(SKIN, lit(q, -0.2));
    return coat(q, 10 + q.y, c * 1.2, { size: 1.5, wide: 0.7, lip: 0.4, more: -0.14 });
  },
});

/** A foreleg down to the knee, and a hind one to the hock. They hang straight down from their joints. */
const upper = (rows, seed) => () => carveForm({
  K, box: [-3.8, 3.8, -7.8, 4, -4.2, 4.2], shell: 0.5, blend: 1.2, core: COAT[2],
  shapes: [loft('hide', 'y', rows)],
  paint: (q) => coat(q, 8 - q.y, atan2(q.x, q.z) * 2.2 + 9, { size: 1.9, wide: 1, seed, lip: 0.42, more: 0.06 - clamp01((-q.y - 2) / 5) * 0.2 }),
});
const arm = upper([[-7.2, 0, 0, 1.2, 1.2, 1.2], [-6.2, 0, 0.05, 1.45, 1.5, 1.4], [-3.6, 0, 0.1, 1.8, 1.9, 1.9], [-0.6, 0, 0, 2.5, 2.7, 2.9], [2.6, 0, 0, 2.2, 2.6, 2.7]], 11);
const thigh = upper([[-7.2, 0, -0.1, 1, 1.05, 1.3], [-6.2, 0, -0.1, 1.2, 1.25, 1.6], [-3.6, 0, 0.3, 1.9, 2.2, 2], [-0.6, 0, 0.4, 2.7, 3.2, 3], [2.6, 0, 0.2, 2.3, 2.8, 2.8]], 12);

const shin = () => carveForm({
  K, box: [-2, 2, -5.8, 1.4, -2.2, 2.2], shell: 0.28, blend: 0.8, core: SOCK[2],
  shapes: [loft('hide', 'y', [[-5.2, 0, 0, 1.12, 1.15, 1.1], [-3.4, 0, 0, 0.98, 1, 1.05], [-1.2, 0, 0, 1.16, 1.2, 1.2], [0.5, 0, 0, 1.25, 1.3, 1.25]])],
  paint: (q) => coat(q, 8 - q.y, atan2(q.x, q.z) * 1.3 + 9, { ramp: SOCK, size: 1.5, wide: 0.75, lip: 0.24, seed: 13, more: 0.1 }),
});

/** Two cleaves and the dew claws behind them. */
const hoof = () => carveEven({
  K: 2.6, box: [-1.9, 1.9, -1.3, 1.4, -2, 2.8], shell: 0.1, blend: 0.5, core: HOOF[1],
  shapes: [
    ell('sock', [0, 0.25, 0], [1.2, 0.95, 1.2]),
    loft('hoof', 'y', [[-1.2, 0.82, 0.55, 0.78, 1.5, 1.2], [-0.4, 0.74, 0.35, 0.7, 1.15, 1], [0.3, 0.6, 0.1, 0.55, 0.7, 0.7]], { hard: true }),
    ell('hoof', [0.75, 0.05, -1.35], [0.36, 0.5, 0.36], { hard: true }),
  ],
  paint(q) {
    if (q.d > 0 || q.x < 0.14 && q.z > 0.3 && q.y < 0.3) return 0;
    return q.tag === 'sock' ? toneAt(SOCK, lit(q, 0.1)) : toneAt(HOOF, lit(q, q.y > -0.55 ? 0.2 : 0));
  },
});

/** Down to the tassel. */
const tail = () => carveForm({
  K: 2.4, box: [-1.6, 1.6, -9, 1, -2.6, 1], blend: 0.4, core: COAT[1],
  shapes: [
    path('hide', [[0, 0.2, 0.2], [0, -1.4, -1], [0, -5, -1.2]], 0.72, 0.42),
    ...[[0, 0], [0.5, 0.3], [-0.5, 0.2], [0.1, -0.5], [-0.2, 0.55]].map(([x, z], i) => path('hair', [[x * 0.4, -4.6, -1.2 + z * 0.4], [x, -6.4, -1.3 + z], [x * 0.8, -8.2 + i * 0.25, -1.4 + z * 0.8]], 0.5, 0.2, { hard: true })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hair' ? toneAt(BRISTLE, lit(q, -0.1)) : toneAt(COAT, lit(q, -0.1))),
});

/** Where his joints are, in units: his chest over the ground, and everything else from what it hangs on. */
export const BOAR = {
  chest: 15.6, crests: [[0, 10.5, 4.4], [0, 8.6, -1.4], [0, 6.6, 0.4]], rump: [0, 0.6, -5.4], tail: [0, 2.4, -9.2], head: [0, 2.2, 10.2], jaw: [0, -3.7, 2.6], ear: [2.9, 3.4, 0.4],
  fore: [4.3, -3.7, 5.6], hind: [3.9, -4.5, -4.4], upper: 6.3, shin: 5, sole: 1.2,
};

let form = null;
export function boarForm() {
  return (form ||= joinForms([], 0.05, [
    ['chest', chest], ['chest', briar], ['crestA', crest(6, 1.6, [3.4, 4.6])], ['crestB', crest(5, 1.2, [4.4, 3])], ['crestC', crest(7, 1.8, [2.8, 1.2])], ['rump', rump], ['head', head], ['jaw', jaw], ['earL', ear, { twin: 'earR' }],
    ['arm', arm], ['thigh', thigh], ['shin', shin], ['hoof', hoof], ['tail', tail],
  ]));
}
