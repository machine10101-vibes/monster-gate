import { carveForm, clamp01, ell, horn, joinForms, less, loft, pair, path, shine, toneAt, vnoise } from '../giantForm.js';
import { metal } from '../manForm.js';
import { GLOW } from '../piratePaint.js';

/**
 * The Kennel Hound of Castle Sangrave, carved in pieces: a coursing hound of the long-nosed kind, that has not been fed for longer than hounds
 * live. Everything that holds it together is to be seen through its coat: every rib, the knuckles of its back, the points of its hips, and the
 * two blades of its shoulders, which stand higher than its head. Its neck has shrunk inside the collar it was given, and every link of that has a
 * thorn on the inside. Hounds are kept by couples, two on one chain: the other collar of the pair is still there, and there is nobody in it.
 *
 * One unit is 0.05 m; +z is the way it faces. Every piece is carved about the joint it hangs from (src/entities/wolfRig.js, which moves it, and
 * src/entities/grand/mobs/kennelhound.js for what no wolf has); of two that match it is the left one.
 */
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
const K = 2;
const H = { hard: true };

/** Where the pieces hang, in units: over the ground for the chest, and from what each hangs on for the rest. */
export const KENNEL = {
  chest: [0, 24.6, 6], loin: [0, 1.5, -8], rump: [0, -1, -7.8], neck: [0, 1.4, 8], head: [0, 3.2, 11.2], jaw: [0, -0.9, 2.2], ear: [1.5, 2.3, -0.6], big: 1.12,
  hackle: [0, 5.2, -0.6], mane: [0, 3, 1.6],
  blade: [2.5, 1.2, 3], arm: [0.5, -4.2, 1.5], fore: 9, wrist: 11.2, thigh: [2.4, -0.8, -2.8], shank: 9.8, hock: 11.2, toes: [0, -6.2, 2.4],
  tail: [0, 1.2, -6.4], tails: [7, 7.4, 7], paw: 2.8, pad: 1.2,
  // Where its feet belong as it stands (how far out, how far forward), how far down it lies, and how high its spine is on its side.
  under: [[0.8, 10.8], [0.96, -16.8]], lie: 9.6, flat: 9,
  /** Its collar: the middle of it on its neck, how far across it is, and the lie of it; the links of the chain. */
  ring: [0, 0.7, 4.8], R: 3.7, slope: 0.28, link: 3.7, links: 4,
};

/* ------------------------------------------------------------ what it is made of ------------------------------------------------------------ */

const VELVET = [0x09070d, 0x130f19, 0x211a2a, 0x342b41, 0x564b68, 0x9a8eb0];
const RAW = [0x22050a, 0x480a14, 0x761222, 0xa82238, 0xd8566a];
const BONE = [0x5a4a34, 0x8c785a, 0xbca783, 0xe2d1ac, 0xf8eed2];
const IRON = [0x15161c, 0x2c2e38, 0x4c505e, 0x7a8090, 0xb2b8c8, 0xe6eaf4];
const SCAR = 0x8a5f74;

/** Its coat, black and wet, lying in long streaks from nose to tail: where the light runs along it, it is silver. */
function coat(q, more = 0) {
  if (q.d > 0) return 0;
  const streak = vnoise(q.x * 1.2, q.y * 0.34, q.z * 0.3, 41);
  const lvl = shine(q, { base: 0.37, top: 0.27, front: 0.05, fold: 0.3, mottle: 0.1, size: 3, seed: 17 }) + (streak - 0.5) * 0.26 + more;
  return streak > 0.6 && q.ny > 0.34 ? VELVET[streak > 0.72 ? 5 : 4] : toneAt(VELVET, clamp01(lvl));
}
const raw = (q, more = 0) => (q.d > 0 ? 0 : toneAt(RAW, clamp01(shine(q, { base: 0.46, top: 0.24, fold: 0.3, mottle: 0.3, size: 1, seed: 5 }) + more)));
const bone = (q, more = 0) => (q.d > 0 ? 0 : toneAt(BONE, clamp01(shine(q, { base: 0.56, top: 0.26, fold: 0.4, mottle: 0.16, size: 1.4, seed: 9 }) + more)));
const iron = (q, more = 0) => (q.d > 0 ? 0 : metal(IRON, q, more));
/** Bone that pushes the coat up, and here and there has come through it. */
const knuckle = (q, seed, thin = 0.6) => (vnoise(q.x * 0.5, q.y * 0.4, q.z * 0.42, seed) > thin && q.ny > -0.4 ? bone(q, 0.02) : coat(q, 0.16));
const plain = (q) => (q.tag === 'bone' ? bone(q) : q.tag === 'knob' ? knuckle(q, 61) : q.tag === 'cord' ? coat(q, 0.12) : coat(q));

/* ------------------------------------------------------------ the body ------------------------------------------------------------ */

const RIBS = 8;
const chest = () => {
  const ribs = Array.from({ length: RIBS }, (_, i) => {
    const z = -8.2 + i * 1.85;
    const w = [2.5, 2.95, 3.3, 3.5, 3.55, 3.45, 3.2, 2.85][i];
    const low = [-4.4, -6, -7.4, -8.4, -8.8, -8.6, -7.8, -6.6][i];
    return pair(path('rib', [[0.4, 4.9, z + 0.8], [w * 0.8, 3.5, z + 0.5], [w * 1.04, 0.2, z - 0.4], [w * 0.92, low * 0.56, z + 0.1], [0.7, low, z + 1.6]], 0.6, 0.48, H));
  });
  return {
    K, box: [-5, 5, -11, 7, -10.6, 12], blend: 1.2, core: VELVET[1],
    shapes: [
      // Drawn in between the ribs, and as deep as a keel.
      loft('hide', 'z', [[-9.6, 0, 0.5, 1.9, 3.4, 2.8], [-6, 0, 0.2, 2.4, 4, 5.4], [-2, 0, 0, 2.9, 4.3, 7.8], [2, 0, 0, 3, 4.4, 8.6], [5.6, 0, 0.2, 2.8, 4.2, 7.8], [8.6, 0, 0.6, 2.3, 3.5, 5.6], [11, 0, 0.9, 1.7, 2.4, 3.2]], H),
      ell('hide', [0, -5, 7.4], [1.9, 4, 2.6]), path('cord', [[0, -9.6, 4.6], [0, -9.9, 0.6], [0, -7.8, -4.6], [0, -5, -8.6]], 0.9, 0.6, H),
      ...ribs, ...Array.from({ length: 7 }, (_, i) => ell('knob', [0, 4.7 + 0.35 * sin((i / 6) * PI), 5 - i * 2.4], [0.85, 1.25, 0.8], { hard: true, rot: [-0.4, 0, 0] })),
    ],
    paint(q) {
      const { x, y, z, tag } = q;
      if (q.d > 0) return 0;
      // It has bled down its breast.
      if (z > 7.4 && y < 1.4 && y > -7.6 && vnoise(x * 1.6, y * 0.12, 3, 71) > 0.5 + (-y - 1) * 0.03) return raw(q, -0.06);
      if (tag === 'rib') return vnoise((x > 0 ? 9 : 0) + Math.round((z + 8.2) / 1.85) * 3.7, y * 0.34, 2, 63) > 0.66 && y < 3.4 && y > -6 ? bone(q, 0.04) : coat(q, 0.15);
      if (tag === 'knob') return knuckle(q, 61);
      if (tag === 'cord') return coat(q, 0.1);
      // The hollows of its side: hardly any coat is left in them.
      if (abs(q.nx) > 0.5 && z < 6 && y < 3.4 && y > -7) return q.crease > 0.3 || vnoise(x, y * 0.4, z, 67) > 0.5 ? RAW[0] : VELVET[0];
      return coat(q, -0.02);
    },
  };
};
const loin = () => ({
  K, box: [-4, 4, -5, 7, -9.4, 6.6], blend: 1.2, core: VELVET[1],
  shapes: [
    loft('hide', 'z', [[-8.8, 0, 0.3, 2.2, 3, 2.2], [-4, 0, 0.8, 1.75, 2.8, 1.5], [0, 0, 0.8, 1.7, 2.8, 1.8], [3, 0, 0.4, 1.9, 3.1, 3], [5.8, 0, 0, 2, 3.5, 4]], H),
    // What is left of the muscle on either side of its back.
    pair(path('cord', [[1.3, 3.2, 5], [1.7, 3, 0], [1.6, 2.6, -8]], 0.8, 0.8)),
    ...Array.from({ length: 6 }, (_, i) => ell('knob', [0, 3.7 + 0.5 * sin(((i + 0.5) / 6) * PI), 4.4 - i * 2.4], [0.8, 1.3, 0.8], { hard: true, rot: [-0.3, 0, 0] })),
    // The points at the side of each bone of it, and the fold of skin between its belly and its thigh.
    ...[0, 1, 2, 3].map((i) => pair(path('knob', [[0.8, 2.6, 2.6 - i * 2.4], [2.5, 1.9, 2.4 - i * 2.4]], 0.5, 0.5, H))),
    pair(path('cord', [[1.4, -2.6, 4.6], [1.3, -1, -1], [1.9, -1.2, -7]], 0.5, 0.7, H)),
  ],
  paint: plain,
});
const rump = () => ({
  K, box: [-4.6, 4.6, -5, 6, -9, 4.4], blend: 1.4, core: VELVET[1],
  shapes: [
    loft('hide', 'z', [[-8, 0, 0.8, 0.9, 1.2, 1.4], [-6, 0, 0.5, 1.7, 2.2, 2.6], [-3, 0, 0.1, 2.5, 3, 3.6], [0, 0, 0, 2.6, 3.1, 3.3], [3.6, 0, 0.1, 2.2, 3, 2.4]]),
    // The points of its hips, and of its seat.
    pair(ell('hip', [2.3, 2.7, 0.6], [1, 1.2, 1.9], { hard: true, rot: [-0.4, 0, -0.5] })), pair(ell('hip', [1.5, 1.2, -6.2], [0.8, 0.9, 1.1], H)), pair(path('cord', [[2.2, 2.4, 0], [1.5, 1.6, -5.6]], 0.7, 0.55, H)),
    ...Array.from({ length: 4 }, (_, i) => ell('knob', [0, 3.2 - i * 0.3, 1.8 - i * 2.2], [0.75, 1.1, 0.75], { hard: true, rot: [-0.4, 0, 0] })),
  ],
  paint: (q) => (q.tag === 'hip' ? knuckle(q, 73, 0.46) : plain(q)),
});

/* ------------------------------------------------------------ its legs ------------------------------------------------------------ */

/** Its shoulder: a blade, and stands up like one. */
const blade = () => ({
  K, box: [-2.6, 3.4, -8.4, 9, -6, 5.2], blend: 1.2, core: VELVET[1],
  shapes: [
    ell('hide', [-0.5, 1.6, -0.9], [1.1, 6, 3], { hard: true, rot: [-0.36, 0, 0.14] }), ell('hide', [0.3, -2.6, 1], [1.6, 3.8, 2.4]), ell('hide', [0.4, -5, 1.4], [1.6, 2.2, 2]),
    path('ridge', [[-0.5, 7.6, -3.4], [0.6, 4, -1.8], [1.2, 0.6, -0.2], [1.5, -3.4, 1.4]], 0.72, 0.6, H),
  ],
  paint: (q) => (q.tag === 'ridge' ? (q.y > 3.6 ? knuckle(q, 77, 0.44) : coat(q, 0.2)) : coat(q)),
});
/** A leg's piece, hanging straight down from its joint. */
const limb = (box, shapes, paint = plain) => () => ({ K, box, blend: 1, core: VELVET[1], shapes, paint });
const arm = limb([-2.4, 2.4, -10.6, 2.8, -3.4, 3.2], [
  loft('hide', 'y', [[-9.4, 0, 0, 1.15, 1.3, 1.5], [-6, 0, 0, 1.2, 1.6, 1.6], [-2.4, 0, 0.1, 1.45, 2, 2.1], [0.4, 0, 0, 1.4, 1.9, 2.1], [2, 0, 0, 0.9, 1.2, 1.4]]),
  path('cord', [[0.8, 0.4, -1], [0.7, -5, -1.4], [0.2, -8.8, -1.5]], 0.7, 0.55), path('cord', [[0.7, 0, 1.2], [0.6, -8.6, 0.9]], 0.6, 0.5),
]);
const fore = limb([-2.2, 2.2, -12.6, 2.2, -3.2, 2.4], [
  loft('hide', 'y', [[-11.6, 0, 0.1, 0.95, 1, 1], [-9.8, 0, 0.1, 0.8, 0.85, 0.85], [-4, 0, 0, 0.95, 1.05, 1.15], [-1, 0, -0.1, 1.25, 1.35, 1.6], [1.2, 0, -0.3, 0.9, 1, 1.3]]),
  // The point of its elbow; the cords down the front and the back; the knob of its wrist.
  ell('knob', [0, 0.4, -1.6], [0.85, 1.5, 0.9], H), path('cord', [[0.35, -1, 0.9], [0.1, -10.6, 0.75]], 0.45, 0.4, H), path('cord', [[0, -1.6, -1.3], [0, -10.6, -0.9]], 0.42, 0.42, H), ell('knob', [0, -10.9, 0.3], [1.15, 1, 1.15], H),
]);
/** Where the hounds of the house are marked: a V, and a coronet over it. */
const mark = (y, z) => { const [a, b] = [y + 2.4, abs(z + 0.3)]; return (a > -2.2 && a < 1.6 && abs(b - (a + 2.2) * 0.46) < 0.42) || (a > 2.1 && a < 2.7 && b < 2) || (a >= 2.7 && a < 3.8 && b < 2 && abs(((b + 0.45) % 0.9) - 0.45) < 0.3); };
const thigh = limb([-2.8, 3, -11, 4.4, -5, 5], [
  loft('hide', 'y', [[-10, 0, 0.2, 1.1, 1.3, 1.3], [-6.6, 0, 0.3, 1.35, 2.1, 1.9], [-3, 0, 0.2, 1.7, 3.2, 3], [0, 0, 0, 1.8, 3.4, 3.3], [2.2, 0, 0, 1.4, 2.5, 2.6], [3.6, 0, 0, 0.8, 1.4, 1.5]]),
  path('cord', [[1.1, 2.4, 1.6], [1.4, -3, 2.4], [0.8, -8.8, 1.3]], 0.75, 0.55), path('cord', [[1, 1.6, -2.2], [1, -4.4, -2.2], [0.5, -9, -1]], 0.7, 0.5), ell('knob', [0, -9.6, 1.2], [1.05, 1.3, 0.9], H),
], (q) => (q.d <= 0 && q.nx > 0.35 && mark(q.y, q.z) ? RAW[q.ny > 0 ? 4 : 3] : plain(q)));
const shank = limb([-2, 2, -12.8, 2.2, -3, 2.4], [
  loft('hide', 'y', [[-11.4, 0, -0.2, 0.8, 0.85, 1], [-7.4, 0, -0.1, 0.8, 0.9, 1.05], [-3, 0, 0, 1.2, 1.3, 1.6], [0.4, 0, 0, 1.2, 1.4, 1.6], [1.4, 0, 0, 0.8, 0.9, 1]]),
  path('cord', [[0, -3.4, -1.5], [0, -11.2, -1.7]], 0.46, 0.42, H), path('ridge', [[0.2, -0.6, 1.2], [0.1, -10.6, 0.6]], 0.42, 0.36, H),
], (q) => (q.tag === 'ridge' ? knuckle(q, 81, 0.5) : plain(q)));
const hock = limb([-2, 2, -7.6, 2.4, -3, 4.6], [
  path('hide', [[0, 0, -0.2], [0, -3, 0.9], [0, -6, 2.3]], 1, 0.9, H), path('knob', [[0, 1.3, -1.9], [0, -0.8, -0.8]], 0.85, 0.75, H), path('cord', [[0, -0.8, -1.3], [0, -5.4, 1]], 0.42, 0.42, H),
]);
/** A paw: long in the toe, and the claws worn to hooks. `y0` is where the ground is. */
const pad = (y0, z0, big) => {
  const toe = [-1.25, -0.42, 0.42, 1.25];
  return [
    ell('hide', [0, y0 + 1 * big, z0 + 0.1], [1.45 * big, 1 * big, 1.7 * big]),
    ...toe.map((x, i) => { const far = i % 3 ? 0.7 : 0; return path('toe', [[x * 0.7 * big, y0 + 1.4 * big, z0 + 0.8 * big], [x * big, y0 + 1.6 * big, z0 + (1.9 + far) * big], [x * 1.1 * big, y0 + 0.7 * big, z0 + (3 + far) * big]], 0.56 * big, 0.5 * big, H); }),
    ...toe.map((x, i) => { const far = i % 3 ? 0.7 : 0; return path('claw', [[x * 1.1 * big, y0 + 1 * big, z0 + (3.2 + far) * big], [x * 1.16 * big, y0 + 0.9 * big, z0 + (4.2 + far) * big], [x * 1.2 * big, y0 + 0.3, z0 + (4.9 + far) * big]], 0.4, 0.16, H); }),
  ];
};
const padPaint = (y0) => (q) => (q.y < y0 || q.d > 0 ? 0 : q.tag === 'claw' ? BONE[q.ny > 0.2 ? 3 : 1] : coat(q, q.tag === 'toe' ? 0.12 : 0));
const paw = () => ({ K: 2.2, box: [-2.9, 2.9, -KENNEL.paw, 1.7, -2.4, 7.2], blend: 0.7, core: VELVET[1], shapes: [path('hide', [[0, 0.3, 0], [0, -1.4, 0.4]], 1, 1.1), ...pad(-KENNEL.paw, 0.5, 1.12)], paint: padPaint(-KENNEL.paw) });
const toes = () => ({ K: 2.2, box: [-2.7, 2.7, -KENNEL.pad, 1.7, -2, 6.6], blend: 0.7, core: VELVET[1], shapes: [ell('hide', [0, 0, 0], [1, 1.1, 1.2]), ...pad(-KENNEL.pad, 0, 1.04)], paint: padPaint(-KENNEL.pad) });

/* ------------------------------------------------------------ its neck and its head ------------------------------------------------------------ */

const { slope: LIE, ring: RING, R } = KENNEL;
/** How far along its neck a place is from where the collar sits. */
const along = (y, z) => (y - RING[1]) * sin(LIE) + (z - RING[2]) * cos(LIE);
const neck = () => ({
  K, box: [-3.8, 3.8, -5.4, 7, -5.6, 13], blend: 1.2, core: VELVET[1],
  shapes: [
    path('hide', [[0, -0.8, -4.4], [0, 0, 0], [0, 1.4, 5], [0, 3, 10.8]], 3, 1.55, { flat: 0.82 }),
    // Its windpipe, ring by ring; the cords of its throat; the knuckles of its neck.
    ...Array.from({ length: 6 }, (_, i) => ell('cord', [0, -2.6 + i * 0.86, 0.4 + i * 1.75], [0.9, 0.62, 0.62], H)), pair(path('cord', [[1.6, -1.8, -1.4], [1.5, 0, 4.4], [1, 2, 10]], 0.7, 0.45, H)),
    ...Array.from({ length: 4 }, (_, i) => ell('knob', [0, 2.7 + i * 0.6, 0.6 + i * 2.5], [0.7, 0.95, 0.9], { hard: true, rot: [-0.3, 0, 0] })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const v = along(q.y, q.z);
    const n = vnoise(q.x * 0.9, q.y * 0.9, q.z * 0.9, 85);
    // Rubbed to the quick where the collar goes, and what has run from there.
    if (abs(v) < 1.1 + n * 1.1) return raw(q, n > 0.66 ? 0.16 : -0.02);
    if (v < 0 && q.ny < -0.1 && vnoise(q.x * 1.7, 2, q.z * 0.1, 87) > 0.5) return raw(q, -0.1);
    return plain(q);
  },
});
/** Hair in wet points, that stands up along its back. */
const crest = (n, len, tall) => () => ({
  K, box: [-2, 2, -2, tall + 2, -len / 2 - tall - 1, len / 2 + 1.6], core: VELVET[1],
  shapes: Array.from({ length: n }, (_, i) => horn('lock', [i & 1 ? 0.5 : -0.5, -0.8, len * (0.5 - i / (n - 1))], [i & 1 ? 0.12 : -0.12, 1, -0.9], tall * (0.7 + 0.3 * sin((i / (n - 1)) * PI) + (i % 3) * 0.12), 0.74, [0, 0, -0.6])),
  paint: (q) => (q.d > 0 ? 0 : q.shape.along(q.x, q.y, q.z) > 0.6 ? VELVET[4] : coat(q)),
});

const EYE = [1.42, 1.5, 3.6];
const head = () => {
  const orbit = pair(ell('hole', [2, 1.5, 3.7], [1, 0.85, 1.25]));
  const teeth = Array.from({ length: 7 }, (_, i) => pair(path('tooth', [[1.36 - i * 0.09, -0.5, 3.9 + i * 0.96], [1.42 - i * 0.09, -1.4 - (i === 1 ? 0.5 : 0) - (i % 2) * 0.2, 4 + i * 0.96]], 0.36, 0.12, H)));
  return {
    K: 2.6, box: [-3.8, 3.8, -4.2, 4.8, -3.8, 13.6], blend: 0.9, core: VELVET[1],
    shapes: [
      less(ell('hide', [0, 1.2, 0.6], [2.05, 2.1, 3.3]), orbit), less(path('hide', [[0, 0.9, 3], [0, 0.6, 6.4], [0, 0.3, 11.2]], 1.5, 0.92, { flat: 0.96 }), orbit),
      path('ridge', [[0, 3, 0.6], [0, 2.5, 3.6], [0, 1.7, 5.4], [0, 1, 11]], 0.55, 0.42, H), ell('nose', [0, 0.75, 12], [0.92, 0.8, 0.8], H),
      // The bones of its cheeks and its brows; its gums, that its lips have drawn back from.
      pair(path('bony', [[1.7, 0.1, 0], [2.35, 0.3, 2.2], [1.9, 0.4, 4.6], [1.2, 0.4, 6.4]], 0.48, 0.3, H)), pair(path('bony', [[0.8, 2.6, 4.9], [1.75, 2.6, 4], [2, 2, 2.2]], 0.5, 0.42, H)), pair(path('gum', [[1.4, -0.3, 3.4], [1.05, -0.4, 7.6], [0.7, -0.25, 11]], 0.52, 0.42, H)),
      pair(ell('eye', EYE, [0.62, 0.52, 0.8], H)), pair(path('tooth', [[0.8, -0.4, 10], [0.97, -1.8, 10.4], [0.88, -2.9, 10]], 0.5, 0.14, H)), pair(path('tooth', [[0.3, -0.3, 11.4], [0.34, -1.1, 11.7]], 0.28, 0.12, H)), ...teeth,
    ],
    paint(q) {
      if (q.d > 0) return 0;
      const x = abs(q.x);
      const { y, z, tag } = q;
      if (tag === 'eye') return (hypot(x - EYE[0] - 0.4, y - EYE[1]) < 0.34 ? 0xffe0b0 : 0xff2e24) | GLOW;
      if (tag === 'tooth') return BONE[y < -1 ? 4 : 2];
      if (tag === 'gum') return raw(q, 0.1);
      if (tag === 'nose') return VELVET[q.ny > 0.4 ? 3 : 0];
      if (orbit.d(x, y, z) < 0.25) return RAW[0];
      // The roof of its mouth; what it has been at; old scars across its nose.
      if (y < -0.2 && q.ny < -0.5) return RAW[1];
      if (z > 6 && y < 1 && vnoise(q.x * 1.4, y * 0.8, z * 0.9, 91) > 0.62) return raw(q, -0.04);
      if (tag !== 'bony' && y > 0.6 && (abs(z - 7.4 - q.x * 0.9) < 0.28 || abs(z - 9 + q.x * 0.5) < 0.24)) return SCAR;
      return tag === 'bony' || tag === 'ridge' ? knuckle(q, 93, 0.6) : coat(q, 0.03);
    },
  };
};
const jaw = () => ({
  K: 2.6, box: [-2.6, 2.6, -2.4, 2.4, -1.4, 10.4], blend: 0.6, core: VELVET[1],
  shapes: [
    pair(path('hide', [[1.5, 0.5, 0], [1.35, -0.5, 1.8], [0.95, -0.7, 5.6], [0.45, -0.5, 8.6]], 0.6, 0.5, H)), path('gum', [[0, -0.5, 1], [0, -0.5, 8.2]], 0.9, 0.5, H), ell('hide', [0, -0.5, 8.7], [0.8, 0.56, 0.8], H),
    ...Array.from({ length: 6 }, (_, i) => pair(path('tooth', [[1.14 - i * 0.1, -0.2, 2.2 + i * 0.94], [1.18 - i * 0.1, 0.7 + (i % 2) * 0.2, 2.3 + i * 0.94]], 0.34, 0.12, H))), pair(path('tooth', [[0.56, -0.2, 8.3], [0.72, 1.1, 8.6], [0.66, 1.9, 8.3]], 0.42, 0.13, H)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? BONE[4] : q.tag === 'gum' ? raw(q) : coat(q, 0.04)),
});
const tongue = () => ({ K: 2.4, box: [-1.4, 1.4, -1.2, 1.2, -1, 7.8], core: RAW[2], shapes: [path('gum', [[0, 0, 0], [0, 0.1, 2.9], [0, -0.2, 5.6]], 0.72, 0.6, { hard: true, flat: 1.3 })], paint: (q) => (q.d > 0 ? 0 : abs(q.x) < 0.3 && q.ny > 0.4 ? RAW[2] : RAW[q.ny > 0 ? 4 : 3]) });
/** Its ears: the left one whole, long and folded back; and the right, of which somebody has had the most part. */
const ear = (torn) => () => {
  const leaf = loft('hide', 'y', [[-1.2, 0, 0, 1.2, 0.6, 0.8], [0.8, 0.1, -0.1, 1.75, 0.42, 0.5], [2.6, 0.4, -0.5, 1.7, 0.34, 0.4], [4.4, 0.8, -1.2, 1.2, 0.3, 0.32], [6, 1.2, -2, 0.36, 0.26, 0.26]], H);
  const s = torn ? -1 : 1;
  const bites = torn ? [ell('hole', [1.9, 5.7, -1], [3.2, 2.7, 4], H), ell('hole', [-0.6, 6.6, -1], [3, 2.6, 4], H)] : [ell('hole', [2, 3.4, -0.6], [0.6, 0.4, 2], H)];
  const whole = less(leaf, ...bites);
  return {
    K: 2.6, box: [torn ? -3 : -2, torn ? 2 : 3, -1.6, 7, -3, 1.2], core: VELVET[1], shapes: [{ ...whole, d: (x, y, z) => whole.d(x * s, y, z) }],
    paint(q) {
      if (q.d > 0) return 0;
      if (torn && q.y > 2.4 && q.ny > 0.45) return raw(q, -0.1);
      const mid = abs(q.x * s - 0.1 - max(0, q.y) * 0.16);
      return q.nz > 0.3 && mid < 0.9 && q.y > -0.2 ? mid < 0.4 ? RAW[1] : RAW[0] : coat(q, 0.08);
    },
  };
};

/* ------------------------------------------------------------ its tail ------------------------------------------------------------ */

const [A, B, C] = KENNEL.tails;
/** Skin over a string of bones; at the end of it, a few wet hairs. */
const string = (len, r0, r1, n, hairs = 0) => () => ({
  K, box: [-1.9, 1.9, -2.6, 2, -len - 1.2 - (hairs ? 3 : 0), 1.6], blend: 0.4, core: VELVET[1],
  shapes: [
    path('hide', [[0, 0, 0.4], [0, 0, -len]], r0, r1), ...Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n; return ell('knob', [0, 0.1, -len * u], [(r0 + (r1 - r0) * u) * 1.12, (r0 + (r1 - r0) * u) * 1.24, 0.62], H); }),
    ...Array.from({ length: hairs }, (_, i) => horn('lock', [i & 1 ? 0.3 : -0.3, -0.2, -len * (0.36 + i * 0.14)], [i & 1 ? 0.16 : -0.16, -0.6, -1], 3 - i * 0.1, 0.5, [0, -0.5, 0])),
  ],
  paint: (q) => (q.tag === 'knob' ? knuckle(q, 97, 0.7) : coat(q, 0.04)),
});

/* ------------------------------------------------------------ the iron ------------------------------------------------------------ */

/**
 * Half a collar, hanging from the hinge at the top of it, with the way through it along z: five links, and on the inside of every one a thorn.
 * Two of them are on its neck, and two more at the far end of the chain.
 */
const half = () => {
  const shapes = [path('pin', [[0, 0, -1.1], [0, 0, 1.1]], 0.55, 0.55, H)];
  for (let i = 0; i < 5; i++) {
    const f = ((i + 0.5) / 5) * PI;
    const out = [sin(f), cos(f)];
    const at = (r) => [out[0] * r, -R + out[1] * r, 0];
    shapes.push(ell('iron', at(R), [1.2, 0.52, 1.05], { hard: true, rot: [0, 0, -f] }), horn('thorn', at(R - 0.3), [-out[0], -out[1], 0], 1.7, 0.46), ell('rivet', at(R + 0.5), 0.45, H));
    if (i) { const g = (i / 5) * PI; shapes.push(ell('pin', [sin(g) * R, -R + cos(g) * R, 0], 0.62, H)); }
  }
  return { K: 2.4, box: [-0.9, R + 1.4, -2 * R - 1.4, 1.2, -1.6, 1.6], core: IRON[1], shapes: shapes.map((s) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), -x - (s.tag === 'pin' ? 0.8 : 0.02)) })), paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'thorn') return q.shape.along(q.x, q.y, q.z) > 0.45 ? RAW[3] : IRON[4];
    return q.tag === 'rivet' ? IRON[q.ny > 0 ? 5 : 3] : iron(q, q.tag === 'pin' ? -0.12 : 0.06);
  } };
};
/** Two links of the chain. */
const chain = () => ({
  K: 2.4, box: [-1.4, 1.4, -KENNEL.link - 0.6, 0.6, -1.4, 1.4], core: IRON[1],
  shapes: [0, 1].map((i) => { const c = [0, -KENNEL.link * (i + 0.5) * 0.5, 0]; return { tag: 'iron', hard: true, d(x, y, z) { const [u, w] = i ? [z, x] : [x, z]; const v = max(0, abs(y - c[1]) - 0.5); return hypot(hypot(u, v) - 0.62, w) - 0.34; } }; }),
  paint: (q) => iron(q, 0.08),
});
/** The house's own silver, with the number of the hound on it. */
const tag = () => ({
  K: 2.8, box: [-1.6, 1.6, -3.2, 0.6, -0.7, 0.7], core: IRON[2], shapes: [ell('plate', [0, -1.6, 0], [1.3, 1.4, 0.42], H), { tag: 'ring', hard: true, d: (x, y, z) => hypot(hypot(x, y) - 0.4, z) - 0.24 }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'plate' && abs(q.nz) > 0.6 && abs(abs(q.x) - (q.y + 2.4) * 0.5) < 0.24 && q.y > -2.4 && q.y < -0.8 ? RAW[1] : IRON[q.ny > -0.2 ? 5 : 3]),
});

/* ------------------------------------------------------------ all of it ------------------------------------------------------------ */

/** Its head was carved at the size it had in life; here it is bigger, to be seen from a hunter's height. */
const big = (f) => () => ({ ...f(), grown: KENNEL.big });
const PIECES = {
  chest, loin, rump, bladeL: blade, armL: arm, foreL: fore, pawL: paw, thighL: thigh, shankL: shank, hockL: hock, toesL: toes, neck, head: big(head), jaw: big(jaw), tongue: big(tongue), earL: big(ear(false)), earR: big(ear(true)),
  hackle: crest(8, 12, 2.6), mane: crest(5, 6, 2.2), tailA: string(A, 1, 0.8, 5), tailB: string(B, 0.78, 0.58, 6), tailC: string(C, 0.56, 0.3, 6, 5), halfL: half, chain, tag,
};
const TWINS = Object.fromEntries(['blade', 'arm', 'fore', 'paw', 'thigh', 'shank', 'hock', 'toes', 'half'].map((k) => [`${k}L`, `${k}R`]));
const carved = ({ grown, ...f }) => { const m = carveForm(f); return grown ? { ...m, res: m.res / grown } : m; };
let form = null;
export const kennelHoundForm = () => (form ||= joinForms([], 0.05, Object.entries(PIECES).map(([k, f]) => [k, () => carved(f()), ...(TWINS[k] ? [{ twin: TWINS[k] }] : [])])));
