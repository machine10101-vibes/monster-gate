import { GLOW } from './piratePaint.js';
import { carveEven, carveForm, clamp01, ell, joinForms, loft, path, slab, vnoise } from './giantForm.js';
import { blade, dragonPaint, fan, frac, girth, h1, spike, tone } from './dragonPaint.js';

/**
 * The Budge Dragon, carved: a young one of the brood whose mother is src/entities/giantBudgeForm.js. All that will be
 * hers is there and none of it grown: a head too big for its neck, great amber eyes under a short snout, horns with their
 * first fork, paws it has yet to grow into, a fawn's pale spots along its back, and wings like leaves just out.
 *
 * Units are the rig's own (U metres). Every joint is carved in a frame of its own: the neck runs up +z, the tail down -z,
 * a limb down -y and a wing out along +x; src/entities/dragonBody.js hangs them together.
 */
const U = 0.05;

/** How long each bone is, joint to joint. */
const NECK = [3, 2.9, 2.8, 2.6, 2.4];
const TAIL = [4.6, 4.5, 4.3, 4, 3.6, 3.2, 2.8];
const FORE = { upper: 6.5, lower: 5.9, palm: 2.5, sole: 1.6 };
const HIND = { upper: 7.2, lower: 6.6, palm: 3.5, sole: 1.6 };
const WING = { arm: 7.4, fore: 9.8 };
/** How each bone of the neck and the tail lies at rest, from level. */
const NECK_LIE = [-0.5, -0.82, -0.88, -0.54, -0.1];
const TAIL_LIE = [-0.12, -0.3, -0.34, -0.2, 0.04, 0.24, 0.36, 0.42];
const NECK_R = [5, 4.6, 4.3, 4.1, 4, 4];
const TAIL_R = [3.9, 3.4, 2.9, 2.4, 2, 1.6, 1.3, 1.05];
const JAW = [0, -1.9, 1.2];
const EYE = [4.3, 2.9, 6.9];

const { abs, hypot, sin, floor, max, min } = Math;

const GREEN = {
  HIDE: [0x0a3a36, 0x0e5142, 0x136c4c, 0x1d8c56, 0x34aa62, 0x5cc774, 0x92dc8c, 0xc6f0ae],
  HORN: [0x4a2d1a, 0x6d4222, 0x98683a, 0xc49658, 0xe4c288, 0xf6deb0, 0xfff4dc],
  PLATE: [0x8c6234, 0xb88c48, 0xdab064, 0xf2ce86, 0xffe4aa, 0xfff2d0],
  TEETH: [0x9a7a48, 0xd6ba80, 0xf4e4b8, 0xfffaea],
  LEAF: [0x0b2f4c, 0x115068, 0x197680, 0x2a9e86, 0x5cc27e, 0xaade70],
  RIM: 0xeef4a0, SPOT: 0xd8f4b4, CORE: 0x0c2c26, MAW: [0x4a1420, 0x7e2632, 0xb2444c, 0xe07a80],
  IRIS: [0xb4540a, 0xff8408, 0xffb41c, 0xffe684].map((c) => c | GLOW), PUPIL: 0x1c0c04,
};

/** All its pieces, in the colours of one kind. */
function carve(P) {
  const { MAW, CORE } = P;
  const { scales, ladder, hornOf, claw, tooth, bladeOf, leafSkin } = dragonPaint(P);
  const RING4 = hornOf(4);
  const RING8 = hornOf(8, 0.16);
  const HIDE = P.HIDE;
  const fine = (q, s, w, o) => {
    const c = scales(q, s, w, o);
    // Spots like a fawn's, in rows along its back.
    if (!c || !o.spots) return c;
    const [i, j] = [floor(s / 3.1), floor(w / 3)];
    const k = i * 31 + j * 7;
    const [u, v] = [s / 3.1 - i - 0.3 - h1(k, 71) * 0.4, w / 3 - j - 0.3 - h1(k, 72) * 0.4];
    return h1(k, 73) < o.spots && hypot(u, v) < 0.17 + h1(k, 74) * 0.12 ? P.SPOT : c;
  };

  /** So small a leaf has a hem no wider than one of its own veins. */
  const hem = (q, seed) => {
    const c = leafSkin(q, seed);
    return c === P.RIM && q.shape.at(q.x, q.y, q.z).edge > 0.12 ? P.LEAF[5] : c;
  };

  /* ---- the body ---- */
  function trunk(q, wide) {
    const t = q.shape.along?.(q.x, q.y, q.z) ?? 0;
    if (q.tag === 'blade') return bladeOf(q);
    if (q.tag === 'spur') return RING4(q, t);
    if (q.x < wide && q.ny < -0.4 && q.tag !== 'limb') return ladder(q, 60 - q.z, { len: 2, lip: 0.5 });
    const back = clamp01((q.y + 1) / 9);
    return fine(q, 60 - q.z, girth(q.x, q.y - 3.8, 5.2), { len: 2.7, wide: 2.9, lip: 0.55, lvl: 0.2 - back * 0.3, band: 0.24, seed: q.tag === 'limb' ? 3 : 0, spots: q.y > 3.6 ? 0.62 : 0 });
  }
  const chest = () => carveEven({
    K: 1.6, box: [0, 9.6, -4.6, 14.6, -9.4, 13.6], pivot: [0, 3, -1.4], blend: 2.4, shell: 0.8, core: CORE,
    shapes: [
      ell('hide', [0, 3.6, 2.6], [5.4, 5.8, 6.6]), ell('hide', [0, 4.2, 6.4], [4.8, 5.4, 4.4]), ell('hide', [0, 3, -2.8], [5.3, 5.3, 5.6]),
      path('hide', [[0, 5.6, 4.6], [0, 8, 7.4]], 5, 4.9),
      ell('limb', [4.6, 4, 4.4], [2.6, 4.3, 3.5], { rot: [0.22, 0, 0] }), ell('limb', [3.4, 7.4, 2.4], [2.3, 2.4, 3.8]),
      blade(8.9, 6.4, 3.4, 1.7), blade(9.1, 3.2, 4.3, 2.1), blade(8.8, -0.6, 4.7, 2.3), blade(8.1, -4.4, 4.4, 2.2),
    ],
    paint(q) {
      if (q.tag === 'hide' && q.z > 5.4 && q.nz > 0.24 && q.x < 4 - clamp01((q.y - 4) / 5) * 0.8 && q.y < 9) return ladder(q, 60 + q.y - q.x * 0.24, { len: 2, lip: 0.55 });
      return trunk(q, 3.8);
    },
  });
  const haunch = () => carveEven({
    K: 1.6, box: [0, 8.8, -3.4, 13.4, -16.6, 4.4], blend: 2.2, shell: 0.8, core: CORE,
    shapes: [
      ell('hide', [0, 3.2, -1.6], [5.1, 5, 5]), ell('hide', [0, 3.8, -6.8], [4.9, 4.9, 5.2]), path('hide', [[0, 4, -7.4], [0, 3.6, -12.8]], 4.5, 3.8),
      ell('limb', [4.1, 3.8, -6.8], [2.9, 4.6, 4.4]),
      blade(8.3, -5.6, 4, 2), blade(8, -9, 3.6, 1.9), blade(7, -12.2, 3.2, 1.7),
    ],
    paint: (q) => trunk(q, 3.6),
  });

  /* ---- neck and tail ---- */
  function neckPart(i) {
    const L = NECK[i];
    const [a, b] = [NECK_R[i], NECK_R[i + 1]];
    return carveEven({
      K: 1.65, box: [0, 6.8, -6, 9.4, -4.4, L + 4.4], blend: 1.2, shell: 0.65, core: CORE,
      shapes: [
        // Rounded ends reach into the joints either side, so the neck bends without opening.
        path('hide', [[0, 0, -0.4], [0, 0, L + 0.3]], a, b, { flat: 0.96 }),
        blade(a * 0.92, L * 0.55, 3 - i * 0.16, 1.6 - i * 0.1),
      ],
      paint(q) {
        if (q.tag === 'blade') return bladeOf(q);
        if (q.z < -0.5 || q.z > L + 0.5) return q.d > -0.3 ? 0 : HIDE[2];
        if (q.x < a * 0.64 && q.y < -a * 0.3) return ladder(q, 40 * L + L * 0.86 - q.z, { len: L / 2 + 0.3, lip: 0.55 });
        return fine(q, 40 - q.z, girth(q.x, q.y, a), { len: L / 2 + 0.7, wide: 2.6, lip: 0.45, lvl: 0.08 - (q.y / a) * 0.14, band: 0.16, seed: i, spots: q.y > a * 0.2 ? 0.45 : 0 });
      },
    });
  }
  function tailPart(i) {
    const L = TAIL[i];
    const [a, b] = [TAIL_R[i], TAIL_R[i + 1]];
    const h = 3.1 - i * 0.24;
    return carveEven({
      K: 1.7, box: [0, a + 1, -a - 1, a + h + 1, -L - 3.6, a + 0.6], blend: 0.9, shell: 0.6, core: CORE,
      shapes: [path('hide', [[0, 0, 0.4], [0, 0, -L - 0.2]], a, b), blade(a * 0.9, -L * 0.24, h, 1.6 - i * 0.12), blade((a + b) * 0.45, -L * 0.74, h * 0.9, 1.5 - i * 0.12)],
      paint(q) {
        if (q.tag === 'blade') return bladeOf(q);
        if (q.z > 0.7 || q.z < -L - 0.7) return q.d > 0 ? 0 : HIDE[2];
        if (q.x < a * 0.6 && q.y < -a * 0.42) return ladder(q, 40 - q.z, { len: L / 3, lip: 0.4 });
        return fine(q, 40 - q.z, girth(q.x, q.y, a), { len: L / 2, wide: max(1.8, a * 0.75), lip: 0.45, lvl: 0.06 - (q.y / a) * 0.12, band: 0.34, seed: i + 7, spots: i < 5 && q.y > a * 0.2 ? 0.4 : 0 });
      },
    });
  }
  /** The leaf its tail ends in: a bud's, still half folded. */
  function tailLeaf() {
    const ribs = [
      [[0, 0, -0.6], [0, 0.4, -6], [0, 0.2, -11.6]], [[0.3, 0, -0.8], [2.2, 0.6, -5.4], [3.4, 0.7, -9.8]],
      [[0.5, 0, -0.8], [3.4, 0.6, -3.9], [5.4, 0.6, -6.8]], [[0.5, 0, -0.6], [2.8, 0.4, -1.8], [4.8, 0, -3]],
    ];
    return carveEven({
      K: 1.8, box: [0, 6.4, -2, 3, -12.8, 2], blend: 0.7, shell: 0.4, core: CORE,
      shapes: [path('hide', [[0, 0, 0.6], [0, 0, -2.4]], 1.15, 0.95), ...fan(ribs, 0.6, 0.26, 0.2)],
      paint(q) {
        if (q.tag === 'rib') return RING4(q, 0.3 + q.shape.along(q.x, q.y, q.z) * 0.7);
        if (q.tag === 'leaf') return hem(q, 1);
        return scales(q, 40 - q.z, girth(q.x, q.y, 1.1), { len: 1.4, wide: 1.4, lip: 0.35, seed: 15 });
      },
    });
  }

  /* ---- the head ---- */
  function skull() {
    const teeth = [[5, 4.4, 0.6], [4.9, 6, 1.1], [4.7, 7.6, 0.7], [4.4, 9.2, 1.7], [4, 10.8, 0.8], [3.5, 12.5, 2], [2.5, 14, 0.8], [1, 14.8, 1]].map(([x, z, l]) => spike('tooth', [[x - 0.6, -1, z], [x, -1.8 - l * 0.4, z + 0.1], [x - 0.25, -1.8 - l, z]], 0.46 + l * 0.1, 0.18));
    return carveEven({
      K: 1.95, box: [0, 10.4, -6, 9, -8, 17.4], blend: 1.2, shell: 0.5, core: CORE,
      shapes: [
        loft('hide', 'z', [
          [-3, 0, 0.4, 3.6, 3.8, 3.2], [0, 0, 1, 4.9, 4.7, 3.4], [3.2, 0, 1.3, 5.3, 4.9, 2.9], [6.2, 0, 0.9, 5, 4.1, 2.4],
          [9, 0, 0.2, 4.3, 2.9, 2.1], [12, 0, -0.1, 3.9, 2.5, 2], [14.2, 0, -0.4, 3.2, 2.1, 1.8], [15.5, 0, -0.8, 1.8, 1.2, 1.3],
        ]),
        path('brow', [[2.2, 3.6, 10.2], [4.2, 4.9, 7.6], [5.3, 5.5, 2.8]], 0.8, 1.3, { hard: true }),
        ell('hide', [4.3, -0.4, 3], [1.8, 2.5, 3.6]), ell('hide', [2, 1.7, 13], [1.35, 1.1, 1.8]),
        path('hide', [[4.4, -0.6, 5], [4.1, -0.8, 9.8], [2.9, -0.7, 14]], 0.8, 0.65),
        slab('ridge', [0, 2.9, 10.6], [0.9, 0.6, 2.7], 0.35, { rot: [0.12, 0, 0] }), slab('ridge', [0, 4.7, 6.2], [1.15, 0.75, 1.9], 0.35, { rot: [0.3, 0, 0] }),
        // The tooth it broke its egg with, not shed yet.
        spike('horn', [[0, 1.4, 13.4], [0, 3.5, 14.2], [0, 5.2, 13]], 1.05, 0.26),
        blade(5.4, 2.4, 2.8, 1.5), blade(4.6, -1.2, 2.4, 1.4),
        spike('spur', [[4.7, 0.4, 2.2], [6.8, 0.3, 0], [8.2, 1.1, -3]], 0.95), spike('spur', [[4.4, -1.8, 2.4], [6, -2.8, 0.6], [7, -3, -2.2]], 0.8),
        // The frill: it goes up like a pair of ears.
        ...fan([[[3.6, 3.2, -0.6], [5.6, 6, -2.6], [7, 8.4, -4.8]], [[4, 1.8, -0.6], [7, 3.6, -3.6], [9.4, 5.4, -6.2]], [[4, 0.2, -0.6], [7.2, 0.6, -3.8], [9.8, 1.2, -6.8]], [[3.8, -1.4, -0.4], [6.4, -2.4, -2.8], [8.4, -3, -5.2]]], 0.6, 0.24, 0.26),
        ell('eye', EYE, [1.35, 1.75, 2.05], { hard: true }),
        ...teeth,
      ],
      paint(q) {
        const { x, y, z } = q;
        const t = q.shape.along?.(x, y, z) ?? 0;
        if (q.tag === 'tooth') return tooth(q, t);
        if (q.tag === 'horn') return RING4(q, 0.36 + t * 0.6);
        if (q.tag === 'spur') return RING4(q, 0.1 + t * 0.9);
        if (q.tag === 'rib') return RING4(q, 0.08 + t * 0.62);
        if (q.tag === 'leaf') return hem(q, 5);
        if (q.tag === 'blade') return bladeOf(q);
        if (q.tag === 'eye') {
          if (q.d > 0) return 0;
          const off = abs(Math.atan2((z - EYE[2]) / 2.05, (x - EYE[0]) / 1.35) - 0.5);
          const h = y - EYE[1];
          if (h > 0.35 && h < 1.05 && off > 0.24 && off < 0.6 && z > EYE[2] + 0.6) return 0xfffff4 | GLOW;
          return off < 0.24 && abs(h) < 1.45 ? P.PUPIL : off < 0.44 ? P.IRIS[3] : h > 0.7 || off > 1 ? P.IRIS[1] : P.IRIS[2];
        }
        if (hypot((y - EYE[1]) / 2.15, (z - EYE[2]) / 2.6) < 1 && x > 2.7 && q.tag !== 'brow') return q.d > 0 ? 0 : HIDE[0];
        if (q.tag === 'brow') return q.d > 0.15 ? 0 : tone(HIDE, 0.24 + q.ny * 0.22 + (frac(t * 5) > 0.8 ? -0.14 : 0.04));
        if (q.tag === 'ridge') return q.d > 0.15 ? 0 : tone(P.PLATE, 0.3 + q.ny * 0.26 + (frac(z * 0.6) > 0.74 ? -0.28 : 0));
        if (y < -0.8 && q.ny < -0.55 && z > 1.6 && x < 3.5) return q.d > 0 ? 0 : tone(MAW, 0.34 + q.ny * 0.1 + (frac(z * 0.5) > 0.6 ? 0.26 : 0));
        if (hypot((y - 1.95) / 0.62, (z - 14.1) / 0.8) < 1 && x > 1.2) return q.d > -0.3 ? 0 : 0x0a1a14;
        if (y < -0.3 && y > -1.7 && q.nx > 0.4 && z > 3) return q.d > 0.2 ? 0 : tone(HIDE, 0.86 + (frac(z * 0.55) > 0.8 ? -0.2 : 0));
        const s = z > 8.6 ? 1.5 : 1.9;
        return fine(q, 40 - z, girth(x, y, 4), { len: s, wide: s, lip: 0.32, lvl: 0.12 - (y / 5) * 0.16, seed: 21, spots: y > 2 && z < 9 ? 0.4 : 0 });
      },
    });
  }
  function jawbone() {
    const teeth = [4.6, 6.2, 7.8, 9.4, 11].map((z, i) => spike('tooth', [[3.3 - i * 0.16, -0.3, z], [3.4 - i * 0.16, 0.7 + [0.2, 0.6, 0.2, 0.8, 0.3][i], z + 0.1]], 0.44, 0.14));
    return carveEven({
      K: 1.9, box: [0, 6.4, -5.6, 3, -4.4, 15], blend: 1, shell: 0.45, core: CORE,
      shapes: [
        loft('hide', 'z', [[-1.4, 0, -0.4, 4, 0.9, 1.9], [1.8, 0, -0.5, 4.6, 0.8, 2.5], [5, 0, -0.7, 4.2, 0.7, 2.3], [8.2, 0, -0.7, 3.6, 0.6, 2], [11, 0, -0.6, 3, 0.6, 1.7], [12.8, 0, -0.5, 1.6, 0.5, 1.1]]),
        ell('tongue', [0, 0.2, 5.8], [1.8, 0.7, 4.8]),
        spike('tusk', [[2.9, -0.8, 11.6], [3.6, 0.8, 12], [3.6, 2.4, 11.4]], 0.7, 0.2),
        spike('spur', [[0, -2, 11.4], [0, -3.6, 11.6], [0, -4.6, 10]], 0.85, 0.24), spike('spur', [[3.6, -1.2, 3.8], [4.8, -2.2, 2], [5.4, -2.8, -0.6]], 0.75),
        ...teeth,
      ],
      paint(q) {
        const t = q.shape.along?.(q.x, q.y, q.z) ?? 0;
        if (q.tag === 'tooth' || q.tag === 'tusk') return tooth(q, t);
        if (q.tag === 'spur') return RING4(q, 0.1 + t * 0.9);
        if (q.tag === 'tongue') return q.d > 0 ? 0 : tone(MAW, 0.72 + q.ny * 0.2 - (q.x < 0.4 ? 0.3 : 0));
        if (q.ny > 0.5 && q.y > -0.7 && q.x < 3.2) return q.d > 0 ? 0 : tone(MAW, 0.24 + q.ny * 0.1);
        if (q.y > -1.2 && q.nx > 0.4 && q.z > 2) return q.d > 0.2 ? 0 : tone(HIDE, 0.86 + (frac(q.z * 0.55) > 0.8 ? -0.2 : 0));
        if (q.ny < -0.34 && q.x < 3) return ladder(q, 40 - q.z, { len: 1.8, lip: 0.4 });
        return scales(q, 40 - q.z, q.y, { len: 1.7, wide: 1.6, lip: 0.3, lvl: 0.14, seed: 23 });
      },
    });
  }
  /** Its horns, swept back like its mother's in her youth, each with the first tine of an antler on it. */
  const horns = () => carveEven({
    K: 1.9, box: [0, 9.6, 2, 16.4, -11, 4.6], blend: 0.7, shell: 0.45, core: P.HORN[1],
    shapes: [
      spike('horn', [[2.7, 4.2, 1.4], [4.6, 8, 0.9], [6.4, 11.2, -1.8], [7.5, 13.2, -6], [7.4, 13.4, -9.8]], 1.75, 0.28),
      spike('tine', [[5.2, 9.2, 0], [6.6, 11.8, 1.6], [7.6, 15, 1.4]], 1.05, 0.26),
    ],
    paint: (q) => RING8(q, q.shape.along(q.x, q.y, q.z)),
  });

  /* ---- limbs ---- */
  function bone(L, r0, r1, flesh, guard, spurs, seed = 0) {
    const r = max(r0, ...flesh.map((f) => max(...f[1])));
    return carveForm({
      K: 1.65, box: [-r - 1, r + 1, -L - r1 - 1, r + 1.2, -r - 2.8, r + 2.8], blend: 1.3, shell: 0.6, core: CORE,
      shapes: [path('hide', [[0, 0.2, 0], [0, -L, 0]], r0, r1), ...flesh.map(([c, s]) => ell('hide', c, s)), ...guard.map(([c, s]) => ell('guard', c, s, { hard: true })), ...spurs.map(([at, w]) => spike('spur', at, w, 0.26))],
      paint(q) {
        if (q.tag === 'spur') return RING4(q, q.shape.along(q.x, q.y, q.z));
        if (q.tag === 'guard') return ladder(q, 40 - q.y, { len: 1.4, lip: 0.25 });
        return scales(q, 40 - q.y, girth(q.x, q.z, (r0 + r1) / 2), { len: 2.3, wide: 2.3, lip: 0.45, lvl: 0.1 + (q.y / L) * 0.12, band: 0.16, seed });
      },
    });
  }
  function foot(k) {
    const y0 = -FORE.sole / k;
    const toes = [[-2.2, 0.94], [0, 1.06], [2.2, 0.94]].flatMap(([x, l]) => [
      path('toe', [[x * 0.6, 0.2, 0.4], [x * 1.2, 0.5, 2.6 * l], [x * 1.42, -0.3, 4.5 * l]], 1.6, 1.4, { hard: true }),
      path('claw', [[x * 1.42, 0.2, 4.2 * l], [x * 1.52, 0.9, 6 * l], [x * 1.56, y0 + 0.34, 7.4 * l]], 1.05, 0.24, { hard: true, flat: 0.9 }),
    ]);
    const M = carveForm({
      K: 1.6, box: [-5.6, 5.6, y0, 4, -5.8, 8.6], blend: 1, shell: 0.45, core: CORE,
      shapes: [ell('hide', [0, 0, 0.2], [2.9, 2.1, 2.9]), ...toes, path('toe', [[0, 0.2, -1.2], [0, -0.1, -2.4]], 1.2, 1, { hard: true }), path('claw', [[0, 0.1, -2.2], [0, 0.6, -3.7], [0, y0 + 0.32, -4.7]], 0.85, 0.2, { hard: true })],
      paint(q) {
        if (q.tag === 'claw') return claw(q, q.shape.along(q.x, q.y, q.z));
        return scales(q, 20 + q.z, q.x + 20.9, { len: 1.8, wide: 1.8, lip: 0.35, lvl: 0.16, seed: 17 });
      },
    });
    M.res /= k;
    return M;
  }

  /* ---- the wings ---- */
  function wingBone(L, r0, r1, spurs, seed) {
    return carveForm({
      K: 1.7, box: [-r0 - 0.8, L + r1 + 0.8, -2.8, 4, -4.4, 4.4], blend: 0.7, shell: 0.45, core: CORE,
      shapes: [path('hide', [[0, 0, 0], [L, 0, 0]], r0, r1), ...spurs.map(([pts, r]) => spike('spur', pts, r, 0.24))],
      paint(q) {
        if (q.tag === 'spur') return RING4(q, q.shape.along(q.x, q.y, q.z));
        return scales(q, 40 + q.x, girth(q.z, q.y, (r0 + r1) / 2) + 20, { len: 1.9, wide: 1.6, lip: 0.32, lvl: 0.06, seed });
      },
    });
  }
  const wingHand = () => carveForm({
    K: 1.7, box: [-3, 5.4, -2.4, 4.4, -3.2, 7], blend: 0.7, shell: 0.4, core: CORE,
    shapes: [ell('hide', [0.2, 0, 0], [1.55, 1.3, 1.55]), path('hide', [[0.2, 0, 0], [2.5, 0, -0.7]], 1.05, 0.8), spike('claw', [[0.4, 0.2, 0.7], [1.2, 1.2, 3], [2.9, 0.8, 5.2]], 0.85, 0.2)],
    paint: (q) => (q.tag === 'claw' ? claw(q, q.shape.along(q.x, q.y, q.z)) : scales(q, 20 + q.x, girth(q.z, q.y, 1.4) + 20, { len: 1.4, wide: 1.4, lip: 0.3, lvl: 0.08, seed: 23 })),
  });

  return [
    ['haunch', haunch], ['chest', chest], ...NECK.map((_, i) => [`neck${i}`, () => neckPart(i), { angle: NECK_LIE[i] }]),
    ['head', skull], ['head', horns], ['jaw', jawbone],
    ...TAIL.map((_, i) => [`tail${i}`, () => tailPart(i), { angle: TAIL_LIE[i] }]), ['blade', tailLeaf, { angle: TAIL_LIE[7] }],
    ['upperArm', () => bone(FORE.upper, 2.7, 2.1, [[[0.2, -1.6, 0.2], [2.9, 3.5, 3.2]]], [], [[[[0, -5.4, -1.3], [0, -5.1, -3.2], [0, -4, -4.8]], 0.85]], 11)],
    ['lowerArm', () => bone(FORE.lower, 2.2, 1.7, [[[0, -1.4, 0.2], [2.3, 2.5, 2.4]]], [[[0, -2.5, 1.6], [1.4, 2.3, 1.05]]], [], 12)],
    ['palm', () => bone(FORE.palm, 1.8, 1.05, [], [[[0, -0.9, 1.3], [1.15, 1.2, 0.65]]], [], 13)],
    ['thigh', () => bone(HIND.upper, 3.3, 2.3, [[[0.2, -2.1, -0.1], [3.3, 4.2, 4.1]]], [[[0, -6.8, 1.7], [1.8, 1.6, 1.25]]], [[[[0, -6.5, 2.4], [0, -5.7, 4], [0, -4.3, 4.9]], 0.8]], 14)],
    ['shank', () => bone(HIND.lower, 2.3, 1.65, [[[0, -1.5, -0.5], [2.1, 2.7, 2.4]]], [[[0, -3, 1.25], [1.3, 2.4, 0.9]]], [], 15)],
    ['hock', () => bone(HIND.palm, 1.75, 1.05, [], [[[0, -1.7, 1.2], [1.1, 1.5, 0.65]]], [[[[0, -0.1, -0.9], [0, 0.6, -2.4], [0, 1.9, -3.5]], 0.72]], 16)],
    ['paw', () => foot(FEET.fore)], ['foot', () => foot(FEET.hind)],
    ['wingArm', () => wingBone(WING.arm, 1.9, 1.45, [[[[6.6, 0.5, -0.5], [7.2, 1.5, -1.9], [7.5, 2.9, -3.6]], 0.78]], 21)],
    ['wingFore', () => wingBone(WING.fore, 1.45, 1.05, [[[[2.6, 0.5, 0.6], [2.2, 1.5, 1.7], [1.3, 2.9, 2.3]], 0.62]], 22)],
    ['wingHand', wingHand],
  ];
}

/** How big its paws are, beside its mother's, and how far the claws reach before and behind the joint. */
const FEET = { fore: 0.88, hind: 0.94 };
const CLAWS = [5, 7.9];

/** The skin of its wings: the blue of a bud by the bones, the green of a new leaf at the hem, with a moth's eye on each broad panel. */
const EYES = { 0: [0.5, 0.56, 0.17], 1: [0.5, 0.5, 0.2] };
const wingsOf = (P) => ({
  ...WING, long: [20.6, 20, 17.8, 14.8], wide: [0.02, 0.56, 1.12, 1.7], shut: [-0.05, 0.12, 0.3, 0.5], thick: (t) => 0.82 - 0.5 * t,
  flank: [4.2, 2.6, -8.4], web: [7.4, 12.4], apron: [8.6, 8.6], torn: 0,
  skin({ p, i, j, u, v }) {
    const eye = EYES[p];
    if (eye) {
      const far = hypot((u - eye[0]) * 0.62, v - eye[1]) / eye[2];
      if (far < 0.36) return P.LEAF[0];
      if (far < 0.66) return P.RIM;
      if (far < 0.9) return P.LEAF[0];
      if (far < 1.12) return P.LEAF[4];
    }
    if (v > 0.93) return h1(i + p * 13, 48) < 0.8 ? P.RIM : P.LEAF[5];
    const veined = (i + floor(v * 6)) % 4 === 0;
    return tone(P.LEAF, 0.08 + v * 0.72 + sin(u * Math.PI) * 0.12 + (h1((i >> 1) + (j >> 1) * 17 + p * 97, 43) - 0.5) * 0.2 + (vnoise(i * 0.4, j * 0.4, p, 44) - 0.5) * 0.14 - (veined ? 0.15 : 0));
  },
  horn: ({ r, j, f }) => tone(P.HIDE, min(0.9, 0.1 + j * 0.06 + h1(r * 13 + j * 7 + f, 45) * 0.1 + (f === 0 ? 0.1 : 0))),
});

const PALETTES = { green: GREEN };
const KINDS = {};
/** One kind of it, carved the first time one is needed and shared: { geos: { id: { solid, glow } }, frame }. */
export function budgeForm(kind = 'green') {
  if (KINDS[kind]) return KINDS[kind];
  const P = PALETTES[kind];
  KINDS[kind] = joinForms([], U, carve(P));
  KINDS[kind].frame = {
    neck: NECK, neckLie: NECK_LIE, neckR: NECK_R, tail: TAIL, tailLie: TAIL_LIE, tailR: Object.assign([...TAIL_R], { end: 1.2 }), fore: FORE, hind: HIND, wing: wingsOf(P), jaw: JAW,
    at: { body: [0, 10.8, 0], chest: [0, 3, -1.4], neck: [0, 4.6, 8.2], tail: [0, 3.6, -12.4], fore: [4.4, 0.2, 5.6], hind: [4.2, 3.2, -6.8], wing: [3.7, 5.6, 3.4] },
    ground: 0, stance: { fore: [5.1, 6.6], hind: [5.1, -8.4] },
    claws: { fore: CLAWS.map((v) => v * FEET.fore), hind: CLAWS.map((v) => v * FEET.hind) },
    skull: 7.4, throat: 4.8, wrist: 2.6, fall: 10.4, gape: 0.8,
  };
  return KINDS[kind];
}
