import { carveEven, carveForm, clamp01, ell, horn, joinForms, loft, pair, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { fur, tuft } from './coat.js';
import { GLOW } from './piratePaint.js';

/**
 * The Timberfang Wolf, carved in pieces: long legs under a narrow, deep chest, a belly tucked up behind it, a ruff that
 * makes its neck as thick as its body, a long muzzle with fangs that show past the lip, and a brush of a tail. One unit
 * is 0.05 m; +z is the way it faces. Every piece is carved about the joint it hangs from (src/entities/wolfRig.js)
 * and painted by where it lies on the whole wolf, so its dark cape runs on from one piece to the next.
 */
const { sin, cos, abs, sqrt, atan2, hypot, PI } = Math;
const K = 2;

const CAPE = [0x100f10, 0x1c1b1a, 0x2b2927, 0x3d3a36, 0x58524b];
const GREY = [0x34312d, 0x4c4842, 0x655f57, 0x7e766b, 0x988f82, 0xb5ab9c];
const CREAM = [0x6e6456, 0x968a78, 0xbbaf9c, 0xd9cfbd, 0xf3ebdc];
const TAWNY = [0x36291c, 0x50402d, 0x6c583f, 0x877053, 0xa58d6d];
const RAMPS = { cape: CAPE, grey: GREY, cream: CREAM, tawny: TAWNY };
const PINK = [0x4b2127, 0x74363c, 0x9d5053, 0xc07472];
const MOUTH = [0x1c080c, 0x3a1016, 0x641f27, 0x8b3a42];
const TOOTH = [0x917a50, 0xcab78a, 0xece0bd, 0xfffae6];
const HORN = [0x0e0c0b, 0x221d1a, 0x3d3530, 0x6a5e54];
const NOSE = [0x050505, 0x0e0d0d, 0x1c1a1a, 0x3b3838];

/** Where the pieces hang, in units: over the ground for the chest, and from what each hangs on for the rest. */
export const TWOLF = {
  chest: [0, 22.4, 6], loin: [0, 0.2, -7.6], rump: [0, 0, -7.4], neck: [0, 2.2, 6.6], head: [0, 3.6, 6.2], jaw: [0, -0.85, 3.2], ear: [1.9, 3, 0.2], big: 1.34,
  hackle: [0, 4.4, 2], mane: [0, 4, -1.4],
  blade: [3, 0.6, 3], arm: [0.4, -3.4, 1.6], fore: 7.8, wrist: 10, thigh: [2.9, -0.4, -3.2], shank: 8.6, hock: 9.8, toes: [0, -5.8, 2.6],
  tail: [0, 2.6, -6.6], tails: [4.4, 5, 5.2], paw: 2.8, pad: 1.2,
  // Where its feet belong as it stands (how far out, how far forward), how far down it lies, and how high its spine is on its side.
  under: [[0.8, 10], [0.96, -15.6]], lie: 8, flat: 13,
};
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const CHEST = TWOLF.chest;
const LOIN = add(CHEST, TWOLF.loin);
const RUMP = add(LOIN, TWOLF.rump);
const BLADE = add(CHEST, TWOLF.blade);
const NECK = add(CHEST, TWOLF.neck);

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.52, top: 0.24, fold: 0.3, mottle: 0.14, size: 2.6, seed: 4, ...o }) + more);
const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));

/**
 * The coat at a point: which of the furs is there, lying `run` back and `round` across. A wolf's grey is not one colour:
 * its long hairs are pale with black ends, so tufts of the one show through the other.
 */
function pelt(q, kind, run, round, { size = 2.3, wide = 1, lip = 0.5, more = 0, salt = 0.36 } = {}) {
  const f = tuft(run / size, round / wide, 6);
  let hue = kind;
  if (kind === 'grey' && f.id < salt && f.at > 0.56) hue = 'cape';
  else if (kind === 'cape' && f.id > 1 - salt * 0.55 && f.at < 0.5) hue = 'grey';
  else if (kind === 'tawny' && f.id < salt * 0.5 && f.at > 0.6) hue = 'grey';
  return fur(q, run, round, { ramp: RAMPS[hue], size, wide, lip, seed: 6, tip: 0.14, light: { base: 0.5, top: 0.26, fold: 0.28, mottle: 0.14 }, more: more + (hue === 'cape' ? 0 : hue === 'cream' ? 0.08 : 0.02) });
}

/** The body: a dark cape over its back, torn along its edge; grey flanks, warm behind the shoulder; pale underneath. */
const trunk = (at) => (q) => {
  const [x, y, z] = [q.x + at[0], q.y + at[1], q.z + at[2]];
  const round = atan2(abs(x), y - 22.4);
  const run = 60 - z + (y < 22 ? (22 - y) * 0.45 : 0);
  const f = tuft(run / 2.3, round * 4.6, 6);
  const rag = (f.id - 0.5) * 0.5 + (vnoise(z * 0.22, round * 1.4, x > 0 ? 3 : 8, 21) - 0.5) * 0.7;
  // The cape comes down furthest just behind the shoulder and over the loin.
  const cape = 0.86 + 0.34 * Math.exp(-(((z - 3) / 4.6) ** 2)) + 0.16 * Math.exp(-(((z + 8) / 4) ** 2));
  const kind = round < cape + rag * 0.7 ? 'cape' : round > 2.16 + rag * 0.4 ? 'cream' : f.id > 0.76 && round > 1.5 ? 'tawny' : 'grey';
  return pelt(q, kind, run, round * 4.6, { more: kind === 'grey' ? ramp01(1, 1.9, round) * 0.14 : 0, salt: 0.36 - ramp01(1, 1.8, round) * 0.26 });
};

const chest = () => carveForm({
  K, box: [-6, 6, -9.4, 7.4, -10, 12], shell: 0.6, blend: 2, core: GREY[1],
  shapes: [
    loft('hide', 'z', [[-9, 0, -0.1, 3.4, 4.3, 4.5], [-6, 0, 0, 3.9, 4.7, 5.6], [-2, 0, 0, 4.3, 5.1, 6.7], [2, 0, -0.1, 4.4, 5.5, 7.1], [5.5, 0, -0.1, 4.2, 5.4, 6.7], [8.4, 0, 0.3, 3.5, 4.8, 5.4], [10.4, 0, 0.7, 2.5, 3.5, 3.9]]),
    // The keel of its breast, and the long hair that hangs from it.
    ell('hide', [0, -4.4, 7], [2.5, 3.6, 2.8]),
    ell('hide', [0, -6.6, 3], [1.7, 1.9, 4.2]),
  ],
  paint: trunk(CHEST),
});
const loin = () => carveForm({
  K, box: [-5, 5, -6.4, 6.2, -9, 7.4], shell: 0.6, blend: 1.8, core: GREY[1],
  shapes: [loft('hide', 'z', [[-8.4, 0, 0, 3.2, 4.3, 3.5], [-4, 0, 0, 3.4, 4.4, 3.5], [0, 0, 0, 3.6, 4.5, 4.1], [4, 0, 0, 3.8, 4.6, 4.9], [6.8, 0, 0, 3.4, 4.3, 4.6]])],
  paint: trunk(LOIN),
});
const rump = () => carveForm({
  K, box: [-5.2, 5.2, -6, 6.4, -9, 6.4], shell: 0.6, blend: 1.8, core: GREY[1],
  shapes: [
    loft('hide', 'z', [[-8, 0, 1.2, 1.3, 1.5, 1.8], [-6.2, 0, 0.8, 2.6, 2.7, 3.4], [-3, 0, 0.2, 3.6, 4.1, 4.4], [0, 0, 0, 3.8, 4.5, 4.2], [3.4, 0, 0, 3.6, 4.4, 3.8], [5.8, 0, 0, 3.1, 4, 3.4]]),
    pair(ell('hide', [1.6, 2.8, -1.8], [1.6, 1.9, 2.8])),
  ],
  paint: trunk(RUMP),
});

/** A shoulder: the blade under the skin and the muscle on it. The left one. */
const blade = () => carveForm({
  K, box: [-3.4, 3.8, -8.6, 7, -5.4, 6], shell: 0.6, blend: 1.8, core: GREY[1],
  shapes: [
    ell('hide', [-0.7, 1.2, -0.8], [2, 4.7, 3.5], { rot: [-0.34, 0, 0.18] }),
    ell('hide', [0.4, -1.8, 1.1], [2.4, 4.4, 3.5]),
    ell('hide', [0.3, -4.6, 1], [2.1, 2.8, 2.7]),
  ],
  paint: trunk(BLADE),
});

/** A leg's piece, hanging straight down from its joint: grey outside, cream within, tawny lower down, a dark line in front. */
const limb = (rows, box, top, { inside = 1.95, warm = 9, white = 99, blend = 1.2, line = false, extra = [], lip = 0.3 } = {}) => () => carveForm({
  K, box, shell: 0.45, blend, core: GREY[1],
  shapes: [loft('hide', 'y', rows), ...extra],
  paint(q) {
    const a = abs(atan2(q.z, q.x));
    const down = top - q.y;
    const round = a * 2 + (q.z < 0 ? 9 : 0);
    const rag = tuft((down + 20) / 1.9, round / 0.85, 6).id - 0.5;
    const front = atan2(abs(q.x), q.z);
    const kind = line && front < 0.4 + rag * 0.3 && down < white + 1.5 ? 'cape' : a > inside + rag * 0.4 || down > white + rag * 2 ? 'cream' : down > warm + rag * 3 ? 'tawny' : 'grey';
    return pelt(q, kind, down + 20, round, { size: 1.9, wide: 0.85, lip, salt: down > warm ? 0.12 : 0.34 });
  },
});
const arm = limb([[-9, 0, 0, 1.6, 1.8, 2], [-6, 0, 0, 1.95, 2.3, 2.4], [-2.6, 0, 0.1, 2.3, 2.9, 2.8], [0.4, 0, 0, 2.4, 3.1, 3], [2.4, 0, 0, 1.8, 2.2, 2.3]], [-3, 3, -9.6, 3.2, -4, 4], 2, { warm: 8 });
const foreleg = limb([[-11, 0, 0, 1.3, 1.3, 1.35], [-9.4, 0, 0, 1.42, 1.45, 1.45], [-5, 0, 0, 1.45, 1.5, 1.65], [-1.6, 0, 0, 1.75, 1.9, 2.3], [0.8, 0, -0.2, 1.75, 1.7, 2.5], [2, 0, -0.4, 1.1, 1.1, 1.7]], [-2.6, 2.6, -11.6, 2.6, -3.4, 2.8], 9.8, { inside: 1.85, warm: 9, white: 17.4, line: true, extra: [ell('hide', [0, -1.6, -1.9], [0.9, 3.2, 1.1])] });
const thigh = limb([[-9.6, 0, 0.1, 1.6, 1.8, 1.9], [-7, 0, 0.3, 2, 2.5, 2.5], [-3.6, 0, 0.2, 2.6, 3.6, 3.5], [-0.4, 0, 0, 2.8, 4, 4], [1.8, 0, 0, 2.2, 3.1, 3.2], [3.2, 0, 0, 1.2, 1.8, 1.9]], [-3.6, 3.6, -10.2, 4, -5.6, 5], 3, { inside: 2.2, warm: 10, lip: 0.45, extra: [ell('hide', [0, -5, -2.4], [1.5, 3.6, 1.7])] });
const shank = limb([[-10.4, 0, -0.2, 1.05, 1.05, 1.3], [-7.8, 0, -0.3, 1.15, 1.2, 1.45], [-4, 0, -0.3, 1.5, 1.7, 2.1], [-0.8, 0, 0, 1.9, 2.1, 2.3], [1.6, 0, 0.2, 1.7, 1.7, 1.7]], [-2.5, 2.5, -11, 2.4, -3.2, 2.8], 12, { inside: 2.05, warm: 13, white: 99, blend: 0.9 });

/** From the hock down: the long bone of the foot, with the point of the heel behind it. */
const hock = () => carveForm({
  K: 2.2, box: [-1.9, 1.9, -7, 1.7, -2, 4.4], shell: 0.3, blend: 0.8, core: TAWNY[1],
  shapes: [path('hide', [[0, 0, -0.3], [0, -2.8, 0.7], [0, -5.8, 2.4]], 1.18, 1.24), ell('hide', [0, 0.1, -0.7], [0.9, 1.1, 0.9])],
  paint(q) {
    const a = abs(atan2(q.z - 0.4 + q.y * 0.4, q.x));
    return pelt(q, a > 2 || q.y < -4.4 ? 'cream' : 'tawny', 22 - q.y, a * 1.4, { size: 1.5, wide: 0.7, lip: 0.18, salt: 0.1 });
  },
});

/** A paw: big for the wolf, four toes with their blunt black claws always out. `y0` is where the ground is. */
const pad = (y0, z0, big) => {
  const toe = [-1.32, -0.46, 0.46, 1.32];
  return [
    ell('hide', [0, y0 + 1.15 * big, z0 + 0.3], [1.9 * big, 1.2 * big, 2.1 * big]),
    ...toe.map((x, i) => ell('toe', [x * big, y0 + 0.8 * big, z0 + (i % 3 ? 2.75 : 2.1) * big], [0.6 * big, 0.8 * big, 1.25 * big])),
    ...toe.map((x, i) => path('claw', [[x * big, y0 + 0.86 * big, z0 + (i % 3 ? 3.6 : 2.95) * big], [x * 1.05 * big, y0 + 0.3, z0 + (i % 3 ? 4.7 : 4) * big]], 0.3, 0.14, { hard: true })),
  ];
};
const padPaint = (y0, z0) => (q) => {
  if (q.y < y0) return 0;
  if (q.tag === 'claw') return q.d > 0 ? 0 : toneAt(HORN, clamp01(0.7 - q.shape.along(q.x, q.y, q.z) * 0.5));
  if (q.y < y0 + 0.42 && q.ny < -0.3) return flat(q, NOSE, 0);
  if (q.tag === 'toe' && q.crease > 0.84 && q.z > z0 + 1.4) return flat(q, CREAM, -0.52);
  return pelt(q, 'cream', 30 + q.z, q.x + q.y + 9, { size: 1.3, wide: 0.7, lip: 0.12, salt: 0 });
};
const paw = () => carveForm({
  K: 2.4, box: [-2.9, 2.9, -TWOLF.paw, 1.7, -2.4, 6.6], shell: 0.16, blend: 0.8, core: CREAM[1],
  shapes: [path('hide', [[0, 0.3, 0], [0, -1.3, 0.5]], 1.36, 1.5), ...pad(-TWOLF.paw, 0.6, 1.24)],
  paint: padPaint(-TWOLF.paw, 0.6),
});
const toes = () => carveForm({
  K: 2.4, box: [-2.7, 2.7, -TWOLF.pad, 1.7, -2, 5.6], shell: 0.16, blend: 0.8, core: CREAM[1],
  shapes: [ell('hide', [0, 0, 0], [1.3, 1.3, 1.4]), ...pad(-TWOLF.pad, 0.1, 1.08)],
  paint: padPaint(-TWOLF.pad, 0.1),
});

/** Its neck, and the ruff that stands out all round it in long points. */
const neck = () => {
  const ruff = [];
  for (let row = 0; row < 3; row++) {
    const n = 5 + (row & 1);
    for (let i = 0; i < n; i++) {
      const a = 0.62 + ((i + (row & 1 ? 0 : 0.5)) / (n - 0.5)) * 2.3;
      const R = [4, 3.9, 3.4][row];
      const c = [-0.2, 0.9, 2.2][row];
      const under = ramp01(1.7, 2.9, a);
      ruff.push(horn('ruff', [sin(a) * R, c + cos(a) * (R + 0.7), [0.8, 3.4, 6][row]], [sin(a) * 0.55, cos(a) * 0.5 - 0.34, -1 + under * 0.45], 4.4 + under * 1 + (i % 2) * 0.7, 1.25, [0, -0.7, 0]));
    }
  }
  return carveEven({
    K, box: [-8, 8, -9.6, 8.6, -7.4, 9], shell: 0.6, blend: 1.4, core: GREY[1],
    shapes: [
      loft('hide', 'z', [[-5.4, 0, -0.8, 3.9, 4.3, 5], [-2, 0, -0.1, 4.5, 4.9, 5.7], [2, 0, 1, 4.4, 4.6, 5.4], [5.2, 0, 2.3, 3.8, 3.9, 4.8], [7.8, 0, 3.1, 2.9, 3, 3.6]]),
      ...ruff,
    ],
    paint(q) {
      const z = q.z + NECK[2];
      const c = q.z * 0.32;
      const round = atan2(abs(q.x), q.y - c);
      const run = 60 - z;
      const f = tuft(run / 2.6, round * 4.6, 6);
      const rag = (f.id - 0.5) * 0.6;
      let kind = round < 0.82 + rag * 0.5 ? 'cape' : round > 2.02 + rag * 0.4 ? 'cream' : 'grey';
      if (q.tag === 'ruff') {
        if (q.d > 0) return 0;
        const at = q.shape.along(q.x, q.y, q.z);
        kind = at > 0.72 && kind === 'grey' ? 'cape' : kind;
        return toneAt(RAMPS[kind], clamp01(0.3 + at * 0.34 + q.ny * 0.2 + q.nx * 0.12 - q.crease * 0.2 + (kind === 'cream' ? 0.12 : 0)));
      }
      return pelt(q, kind, run, round * 4.6, { size: 2.6, wide: 1.1, lip: 0.6 });
    },
  });
};

/** The hair along its spine, that it puts up when it means it: a double row of points, lying back. `n` of them over `len`. */
const crest = (len, n, tall, w) => () => {
  const hair = [];
  for (let i = 0; i < n; i++) {
    const z = len * (0.5 - i / (n - 1));
    const up = tall * (0.66 + 0.34 * sin((i / (n - 1)) * PI));
    for (const side of [0.34, 1.05]) hair.push(horn('hair', [side * w, -0.9 - side * 0.3, z + side * 0.4], [side * 0.3, 0.7, -1], up * (1.2 - side * 0.2), 0.95, [0, -0.3, 0]));
  }
  return carveEven({
    K, box: [-3.6, 3.6, -2.6, tall + 1.6, -len / 2 - tall - 1.6, len / 2 + 2], blend: 0.5, core: CAPE[1],
    shapes: hair,
    paint(q) {
      if (q.d > 0) return 0;
      const at = q.shape.along(q.x, q.y, q.z);
      return toneAt(CAPE, clamp01(0.2 + at * 0.5 + q.ny * 0.24 - q.crease * 0.2 + (vnoise(q.x, q.y, q.z, 3) - 0.5) * 0.2));
    },
  });
};

/** Where its eye is: |x| out, y up, z forward; and how far from the middle of it a point lies, its rim at 1. */
const EYE = [1.74, 1.3, 4.7];
const eyeAt = (x, y, z, w, h) => sqrt(((x - EYE[0]) / w) ** 2 + ((y - EYE[1] - (x - EYE[0]) * 0.34) / h) ** 2 + ((z - EYE[2]) / 2.4) ** 2);

/** What is on its face at a point: |x| out from the middle, y up, z forward. */
function mask(x, y, z, rag) {
  if (eyeAt(x, y, z, 1.5, 1.06) < 1) return 'cape';
  // The dark line that runs down from the corner of the eye beside its nose.
  if (z > 5.2 && z < 6.8 && abs(x - 1.24 + (z - 5.2) * 0.12) < 0.2 && y > 0.3 && y < 1.3) return 'cape';
  // Pale spots over its eyes, and pale cheeks.
  if (z > 3.6 && x > 1 && x < 2.3 && y > 2.4 && y < 3) return 'cream';
  if (z > 5.4) return y < 0.2 + rag * 0.5 ? 'cream' : x < 0.5 && z > 7 ? 'grey' : 'tawny';
  if (x > 1.7 && y < 0.6 + rag * 0.8) return y < -0.2 && x > 3.2 ? 'grey' : 'cream';
  if (y > 2.4 || x < 0.8) return rag > 0.02 ? 'grey' : 'cape';
  return y < -1 ? 'cream' : rag > 0.3 ? 'cape' : 'grey';
}

const head = () => {
  const cheek = [];
  for (let i = 0; i < 6; i++) {
    const a = -0.3 + i * 0.3;
    cheek.push(horn('cheek', [2.1 + cos(a) * 0.5, 0.4 - sin(a) * 2, 1.6 - i * 0.14], [cos(a), -sin(a) - 0.1, -0.86], 2.5 + sin((i / 5) * PI) * 1.1 + (i % 2) * 0.3, 0.86, [0.05, -0.5, -0.2]));
  }
  return carveEven({
    K: 2.8, box: [-6, 6, -5.4, 5, -4.6, 12.2], shell: 0.26, blend: 0.9, core: GREY[1],
    shapes: [
      ell('hide', [0, 1, 1.4], [3, 2.7, 3.4]),
      ell('hide', [0, 1.6, 3.4], [2.3, 1.8, 2.2]),
      pair(ell('hide', [1.7, -0.3, 2.8], [1.35, 1.8, 2.3])),
      // The long muzzle: the bridge stepping down from the brow, and the lips hanging a little over the jaw.
      path('hide', [[0, 1.5, 5], [0, 0.95, 7.4], [0, 0.62, 9.9]], 1.12, 0.86),
      loft('hide', 'z', [[3.4, 0, -0.1, 2, 1.1, 1.2], [6, 0, -0.1, 1.62, 1, 1.15], [8.6, 0, -0.1, 1.36, 0.95, 1.1], [10, 0, -0.05, 1.12, 0.8, 0.95]]),
      pair(path('brow', [[0.5, 1.95, 5.5], [1.5, 2.55, 4.9], [2.6, 2.8, 3.4]], 0.5, 0.42)),
      ell('nose', [0, 0.75, 10.4], [0.86, 0.66, 0.66], { hard: true }),
      ...cheek,
      // Its fangs: longer than any wolf's ought to be, and out past the lip.
      path('tooth', [[1, -0.8, 9.1], [1.14, -1.9, 9.4], [1.04, -2.9, 9.1]], 0.54, 0.16, { hard: true }),
      ...[0.18, 0.56].map((x) => path('tooth', [[x, -0.8, 10], [x, -1.5, 10.1]], 0.22, 0.14, { hard: true })),
      ...[7.9, 6.9, 5.8].map((z, i) => path('tooth', [[1.3 + i * 0.1, -0.9, z], [1.34 + i * 0.1, -1.75 - (i === 2 ? 0.2 : 0), z]], 0.36, 0.13, { hard: true })),
    ],
    paint(q) {
      const x = abs(q.x);
      const { y, z } = q;
      if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.3 + q.shape.along(q.x, y, z) * 0.7));
      if (q.tag === 'nose') return q.d > 0.02 ? 0 : z > 10.5 && hypot((x - 0.46) / 0.26, (y - 0.66) / 0.24) < 1 ? 0x020202 : flat(q, NOSE, y > 1 ? 0.2 : 0);
      // The line under its nose, the black lip, and the roof of its mouth.
      if (z > 9.4 && x < 0.16 && y < 0.3) return q.d > 0 ? 0 : NOSE[0];
      if (z > 3 && y < -0.7 && q.ny < -0.4 && x < 1.9) return q.d > 0 ? 0 : x > 1.1 || z > 9.6 ? NOSE[1] : toneAt(MOUTH, clamp01(0.45 + ((z * 1.4) % 1 < 0.4 ? 0.2 : 0)));
      if (z > 4 && y < -0.72) return flat(q, NOSE, 0.05);
      if (q.tag === 'cheek') {
        if (q.d > 0) return 0;
        const at = q.shape.along(q.x, y, z);
        const kind = y > 0.4 ? 'grey' : 'cream';
        return toneAt(at > 0.78 && y > -1.4 ? CAPE : RAMPS[kind], clamp01(0.36 + at * 0.44 + q.ny * 0.16 + q.nx * 0.08));
      }
      // The eye: amber, set on the slant under a heavy brow.
      const eye = q.tag === 'brow' ? 9 : eyeAt(x, y, z, 1.16, 0.74);
      if (eye < 1) {
        if (q.d > 0.02) return 0;
        return eyeAt(x, y, z, 0.2, 0.46) < 1 ? 0x050404 : y > EYE[1] + 0.16 ? 0xffe07a | GLOW : 0xffa616 | GLOW;
      }
      const run = 30 - z + (x > 2 ? x * 0.4 : 0);
      const round = atan2(x, y + 1) * 3.4;
      const face = z > 4.4;
      const size = face ? 1 : 1.5;
      const rag = tuft(run / size, round / 0.7, 6).id - 0.5;
      return pelt(q, q.tag === 'brow' ? (x > 1 && x < 2 ? 'cream' : 'grey') : mask(x, y, z, rag), run, round, { size, wide: 0.7, lip: face ? 0.06 : 0.26, salt: 0.2 });
    },
  });
};

const jaw = () => carveEven({
  K: 2.8, box: [-2.6, 2.6, -2.6, 2.6, -2, 7.6], shell: 0.14, blend: 0.6, core: CREAM[1],
  shapes: [
    loft('hide', 'z', [[-1.5, 0, -0.45, 1.7, 0.6, 1.4], [1.4, 0, -0.4, 1.6, 0.55, 1.3], [4.4, 0, -0.3, 1.2, 0.5, 1.05], [6.3, 0, -0.2, 0.85, 0.42, 0.8]]),
    path('tongue', [[0, 0.2, 0.2], [0, 0.3, 2.8], [0, 0.12, 5.4]], 0.6, 0.42, { flat: 1.4 }),
    path('tooth', [[0.72, 0, 6], [0.84, 1.1, 6.3], [0.78, 1.9, 6.05]], 0.34, 0.13, { hard: true }),
    ...[4.7, 3.5, 2.4].map((z) => path('tooth', [[1.05, 0, z], [1.08, 0.85, z]], 0.34, 0.13, { hard: true })),
  ],
  paint(q) {
    const x = abs(q.x);
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.3 + q.shape.along(q.x, q.y, q.z) * 0.7));
    if (q.tag === 'tongue') return q.d > 0 ? 0 : x < 0.1 ? PINK[0] : flat(q, PINK, 0.06);
    if (q.ny > 0.5 && q.y > -0.5) return q.d > 0 ? 0 : x > 0.95 ? NOSE[1] : MOUTH[1];
    if (q.y > -0.55 && (q.z > 1 || x > 1.2)) return flat(q, NOSE, 0);
    return pelt(q, 'cream', 20 - q.z, atan2(q.x, -q.y) * 2, { size: 1.2, wide: 0.65, lip: 0.16, more: -0.04, salt: 0 });
  },
});

/** An ear: tall and pointed, black round its edge, cream hair inside it. The left one. */
const ear = () => carveForm({
  K: 2.8, box: [-1.9, 2.2, -1.4, 4.6, -1.4, 1.3], shell: 0.1, blend: 0.5, core: CAPE[1],
  shapes: [loft('hide', 'y', [[-1.1, 0, 0, 1.4, 0.75, 0.9], [0.3, 0.05, 0, 1.44, 0.6, 0.72], [1.6, 0.16, -0.05, 1.04, 0.44, 0.5], [2.7, 0.3, -0.12, 0.5, 0.28, 0.32], [3.3, 0.36, -0.16, 0.16, 0.14, 0.16]])],
  paint(q) {
    const c = 0.04 + max0(q.y) * 0.08;
    const w = 1.44 - max0(q.y - 0.3) * 0.4;
    const r = abs(q.x - c) / Math.max(0.1, w);
    if (q.nz > 0.12 && q.y > -0.6 && q.y < 2.4) {
      if (r < 0.62) return q.d > -0.2 ? 0 : flat(q, q.y < 1.2 && r < 0.36 ? PINK : CREAM, -0.4);
      return flat(q, CAPE, 0.2);
    }
    return q.d > 0 ? 0 : q.y > 2.2 || r > 0.84 ? flat(q, CAPE, 0) : flat(q, q.y > 1.4 ? GREY : TAWNY, 0.04);
  },
});
const max0 = (v) => (v > 0 ? v : 0);

/** One length of its brush: thickest in the middle, black at the tip and in a patch on top. `from` is how far down it starts. */
const tail = (len, rows, from, last) => () => carveForm({
  K, box: [-3.8, 3.8, -4.4, 3.6, -len - 2.6, 2], shell: 0.6, blend: 0.8, core: GREY[1],
  shapes: [loft('hide', 'z', rows)],
  paint(q) {
    const s = from - q.z;
    const a = abs(atan2(q.x, q.y));
    const rag = tuft(s / 2.6, a * 2.6, 6).id - 0.5;
    const kind = last && s > 12.4 + rag * 1.8 ? 'cape' : a < 0.9 + rag * 0.8 ? 'cape' : a > 2.2 + rag * 0.6 ? 'cream' : 'grey';
    return pelt(q, kind, s + 20, a * 2.6, { size: 2.6, wide: 1, lip: 0.7 });
  },
});

/** Its head was carved at the size it has in life; here it is bigger, to be seen from a hunter's height. */
const big = (part) => () => {
  const m = part();
  return { ...m, res: m.res / TWOLF.big };
};

let form = null;
export function timberWolfForm() {
  if (form) return form;
  const [a, b, c] = TWOLF.tails;
  form = joinForms([], 0.05, [
    ['chest', chest], ['loin', loin], ['rump', rump], ['neck', neck], ['head', big(head)], ['jaw', big(jaw)], ['earL', big(ear), { twin: 'earR' }],
    ['hackle', crest(13, 7, 3.4, 1.5)], ['mane', crest(9, 5, 3.6, 1.5)],
    ['bladeL', blade, { twin: 'bladeR' }], ['armL', arm, { twin: 'armR' }], ['foreL', foreleg, { twin: 'foreR' }], ['pawL', paw, { twin: 'pawR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['hockL', hock, { twin: 'hockR' }], ['toesL', toes, { twin: 'toesR' }],
    ['tailA', tail(a, [[-a - 1, 0, 0, 2.1, 1.9, 2.5], [-a * 0.4, 0, 0, 1.7, 1.5, 2.1], [1.4, 0, 0, 1, 1, 1.1]], 0)],
    ['tailB', tail(b, [[-b - 1, 0, 0, 2.3, 2.1, 2.7], [-b * 0.4, 0, 0, 2.5, 2.2, 3], [1.2, 0, 0, 1.7, 1.5, 2.1]], a)],
    ['tailC', tail(c, [[-c - 1.4, 0, 0, 0.3, 0.3, 0.4], [-c * 0.7, 0, 0, 1.5, 1.4, 1.7], [-c * 0.25, 0, 0, 2.2, 2, 2.6], [1.2, 0, 0, 1.8, 1.7, 2.2]], a + b, true)],
  ]);
  return form;
}
