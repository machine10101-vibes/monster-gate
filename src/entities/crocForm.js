import { carveEven, carveForm, clamp01, ell, horn, joinForms, loft, pair, path, plates, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { scaled } from './scales.js';

/**
 * The Oasis Crocodile, carved in pieces: a long low barrel of a body in two parts, a neck as broad as its head, a skull that
 * tapers to a knob of nostrils with the teeth standing out along both jaws, four short bent legs, and a tail of six links as
 * long as all of the rest. Rows of keeled plates run from its neck down its back, and up into two crests along the tail that
 * meet in one. One unit is 0.05 m; +z is the way it faces. The legs are carved hanging straight down.
 */
const { abs, atan2, floor, max, min, sin } = Math;
const K = 2.1;

const BACK = [0x100f0a, 0x1d1b11, 0x302d1b, 0x474328, 0x635e3a, 0x857d52];
const FLANK = [0x201f10, 0x36341c, 0x4e4a2a, 0x69633a, 0x877e50, 0xa89d6c];
const BAND = [0x0a0a07, 0x13140c, 0x202013, 0x32321e, 0x494a2d, 0x666742];
const BELLY = [0x5b5033, 0x80734c, 0xa3956a, 0xc4b78b, 0xddd3ae];
const MOUTH = [0x4a1f1a, 0x7a3c30, 0xa8604c, 0xc98b72, 0xe0b49a];
const TOOTH = [0x7d6c48, 0xb09c6e, 0xdccb9e, 0xf4ecd2];
const EYE = [0x7a4a08, 0xb87812, 0xe0a020, 0xf8cf5a];
const CLAW = [0x120f0b, 0x2a231a, 0x4c4233, 0x786a53];

/** Where the pieces hang, in units: `chest` over the ground, the rest from what they hang on. */
export const CROC = {
  chest: [0, 8.8, 3], rump: [0, 0, -8], neck: [0, 0.4, 8.6], head: [0, 0.5, 6.4], jaw: [0, -0.9, 0.4],
  arm: [6.3, -1.4, 4.2], fore: 5.2, hand: 4.9, handSole: 1,
  thigh: [6, -1.2, -8.6], shank: 6, foot: 5.6, footSole: 1.1,
  tail: [0, -0.2, -13.4], links: [8, 8, 7.6, 7, 6.6, 7.4],
  /** How far the belly is below the middle of it, and the tail's under side at each of its joints. */
  belly: 4.7, under: [4.2, 3.6, 3, 2.4, 1.8, 1.3, 0.6],
};

const lit = (q, more = 0) => clamp01(shine(q, { base: 0.46, top: 0.28, fold: 0.4, mottle: 0.16, size: 3.4, seed: 21 }) + more);
const flat = (q, ramp, more = 0) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more)));
/** Where the dark bands go across it, in the length of the whole animal: 1 in the middle of one. */
const band = (x, y, z) => ramp01(0.1, 0.5, sin(z * 0.62 + vnoise(x * 0.24, y * 0.24, z * 0.16, 33) * 3.4) + (vnoise(x * 0.5, y * 0.5, z * 0.5, 34) - 0.5) * 1.2);

/**
 * Its hide at a point `z` along the whole animal, `cy` the middle of it and `R` its girth: keeled plates in rows over the
 * back, out to `wide`; small round scales on the flank; broad pale plates under it.
 */
function hide(q, z, { cy = 0, R = 7, wide = 8, belly = 2.05, keel = 0.95 } = {}) {
  const ang = atan2(q.x, q.y - cy);
  const round = abs(ang) * R;
  const dark = band(q.x, q.y, z);
  if (round < wide) {
    const c = round / 2.6;
    const col = floor(c);
    const u = abs(c - col - 0.5) * 2;
    const run = z / 2.7 + (col & 1) * 0.5;
    const v = run - floor(run);
    // Each plate has a ridge down the middle, highest at the back of it.
    const tall = (col === floor(wide / 2.6) ? 0.6 : 1) * keel;
    const high = u > 0.84 || v < 0.12 ? 0 : 0.3 + tall * 1.25 * max(0, 1 - u * 1.5) * (1.1 - v);
    if (q.d > high) return 0;
    const groove = u > 0.84 || v < 0.13;
    const ridge = u < 0.3 && q.d > high - 0.6;
    return toneAt(dark > 0.45 ? BAND : BACK, lit(q, groove ? -0.4 : ridge ? 0.2 : -0.1));
  }
  const under = ramp01(belly - 0.16, belly + 0.16, abs(ang) + (vnoise(q.x * 0.4, q.y * 0.4, z * 0.4, 35) - 0.5) * 0.3);
  if (under > 0.5) {
    if (q.d > 0) return 0;
    const v = z / 2 - floor(z / 2);
    const u = abs(q.x) / 1.9;
    return toneAt(BELLY, lit(q, v < 0.16 || abs(u - floor(u + 0.5)) < 0.09 ? -0.12 : 0.2));
  }
  return scaled(q, -z, round, { ramp: dark > 0.5 ? BAND : FLANK, size: 1.5, wide: 1.5, lip: 0.2, more: dark > 0.5 ? 0.14 : -0.08 + under * 0.3, vary: 0.24, seed: 5 });
}

const chest = () => carveEven({
  K, box: [-10.4, 10.4, -7, 7.4, -10.4, 12], shell: 1.4, blend: 1.4, core: BACK[1],
  shapes: [
    loft('trunk', 'z', [[-10, 0, 0, 8.7, 4.3, 4.7], [-4, 0, 0, 8.9, 4.5, 4.8], [2, 0, 0, 8, 4.5, 4.6], [7, 0, 0.1, 6.8, 4.2, 4.2], [11, 0, 0.3, 6, 3.6, 3.9]]),
    pair(ell('trunk', [5.8, -0.4, 4.2], [2.9, 3.4, 3.6])),
  ],
  paint: (q) => hide(q, q.z + 3, { R: 7.2, wide: 10.2 }),
});
const rump = () => carveEven({
  K, box: [-10, 10, -7, 7.6, -16.4, 2.4], shell: 1.5, blend: 1.4, core: BACK[1],
  shapes: [
    loft('trunk', 'z', [[-15.6, 0, -0.2, 4.9, 4.2, 4.2], [-12, 0, 0, 5.9, 4.4, 4.5], [-7, 0, 0, 7.1, 4.4, 4.6], [-2, 0, 0, 8.5, 4.4, 4.7], [2, 0, 0, 8.6, 4.2, 4.7]]),
    pair(ell('trunk', [5.2, -0.6, -8.6], [2.9, 3.6, 4.2])),
  ],
  paint: (q) => hide(q, q.z - 5, { R: 7, wide: 10.2 }),
});
const neck = () => carveEven({
  K, box: [-8.6, 8.6, -6.4, 6.6, -2.4, 9], shell: 1.4, blend: 1.2, core: BACK[1],
  shapes: [
    loft('trunk', 'z', [[-2.2, 0, 0, 6.4, 3.8, 4.1], [2, 0, 0.1, 6, 3.5, 4.2], [5.4, 0, 0.2, 5.8, 3.4, 4.2], [8.4, 0, 0, 5, 2.9, 3.6]]),
    pair(ell('trunk', [4.6, -1, 5], [2.3, 2.6, 3.4])),
  ],
  // Four great plates stand on the back of its neck, and the small ones go round them.
  paint: (q) => hide(q, q.z + 11.6, { R: 5.6, wide: q.z > 1 && q.z < 6.4 ? 5.2 : 7.8, belly: 1.9, keel: q.z > 1 && q.z < 6.4 ? 1.35 : 0.7 }),
});

/** Half the breadth of its jaws at `z`: broad at the hinge, drawn in behind the nostrils, and the knob they sit on. */
const EDGE = [[-2.4, 5.8], [1, 6.1], [5, 5.6], [8.4, 4.2], [11.5, 3.75], [14.5, 3.4], [16.6, 2.75], [18.6, 3.2], [20.4, 2.9], [21.6, 1.6]];
const edge = (z) => {
  for (let i = 1; i < EDGE.length; i++) if (z <= EDGE[i][0]) return EDGE[i - 1][1] + (EDGE[i][1] - EDGE[i - 1][1]) * ((z - EDGE[i - 1][0]) / (EDGE[i][0] - EDGE[i - 1][0]));
  return 1;
};
const CRACK = plates(1.7, 71);
const FINE = plates(1.05, 72);
/** The skin of its head has no rows: it is one shield, cracked. */
const skull = (q, more = 0) => {
  if (q.d > 0) return 0;
  const c = q.z > 9 || q.y < 0.6 ? FINE(q.x, q.y, q.z) : CRACK(q.x, q.y, q.z);
  const dark = band(q.x * 1.6, q.y, q.z * 0.9 + 40);
  const low = ramp01(1, -0.8, q.y);
  return toneAt(dark > 0.7 ? BAND : low > 0.5 ? FLANK : BACK, lit(q, more + (c.edge < 0.2 ? -0.2 : 0.06) + (c.id - 0.5) * 0.16 + (dark > 0.7 ? 0.14 : 0)));
};
const tooth = (q) => (q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.3 + (1 - q.shape.along(q.x, q.y, q.z)) * -0.1 + q.shape.along(q.x, q.y, q.z) * 0.55 + q.nz * 0.12 + q.nx * 0.12)));
/** How long each tooth is, from the front. */
const UPPER = [1.2, 0.8, 1.7, 2.5, 0.9, 0.7, 1.4, 2.2, 1.2, 0.9, 0.8, 0.7];
const LOWER = [1.5, 0.8, 0.8, 2.6, 0.9, 0.7, 1, 1.5, 1.2, 0.8, 0.7];

const head = () => carveEven({
  K: 2.4, box: [-7.4, 7.4, -3.4, 7, -3.4, 23], shell: 0.3, blend: 0.9, core: BACK[1],
  shapes: [
    loft('skull', 'z', [[-3, 0, 0.4, 4.8, 2.6, 2], [0, 0, 0.3, 5.9, 3.5, 1.7], [4, 0, 0.2, 5.7, 3.6, 1.2], [7.4, 0, 0, 4.4, 2.8, 0.9], [11, 0, 0, 3.7, 2.1, 0.8], [15, 0, 0, 3.2, 1.8, 0.8], [17, 0, 0, 2.8, 1.8, 0.8], [19, 0, 0, 3.2, 2.2, 0.9], [21, 0, 0, 2.6, 1.7, 0.9], [22.4, 0, 0, 1.2, 0.8, 0.6]]),
    // The square table of its skull, the muscle that shuts its jaws, and the ridges from its eyes to its nose.
    pair(ell('skull', [2.8, 3.2, 0.4], [1.9, 1.1, 2.4])),
    pair(ell('skull', [4.9, -0.2, 0.6], [2.1, 2.6, 3.2])),
    pair(path('ridge', [[2.9, 3.4, 6], [2.3, 2.4, 9], [1.8, 1.9, 12.6]], 0.8, 0.4)),
    pair(ell('lid', [3.1, 4.1, 4.4], [1.6, 1.5, 2])),
    pair(ell('eye', [3.95, 4.15, 5.1], [1.2, 1.1, 1.3], { hard: true })),
    pair(ell('nose', [1.05, 2, 19.6], [1.05, 0.95, 1.4])),
    ...UPPER.map((l, i) => { const z = 21.2 - i * 1.62; return pair(horn('tooth', [edge(z) * 0.9, -0.2, z], [0.2, -1, i ? 0 : 0.2], l + 0.3, l > 1.6 ? 0.56 : 0.4)); }),
  ],
  paint(q) {
    const x = abs(q.x);
    if (q.tag === 'tooth') return tooth(q);
    if (q.tag === 'eye') {
      if (q.d > 0) return 0;
      if (q.y > 4.9) return flat(q, BACK, 0);
      if (abs(q.z - 5.35) < 0.24) return 0x070604;
      return q.y > 4.5 && q.z > 5.6 && q.z < 6 ? 0xfff6da : toneAt(EYE, clamp01(0.66 + q.ny * 0.2 - (abs(q.z - 5.35) > 1.1 ? 0.3 : 0)));
    }
    if (q.tag === 'nose' && x > 0.7 && x < 1.5 && q.z > 19.6 && q.ny > 0.2) return q.d > -0.3 ? 0 : 0x0c0a08;
    // The roof of its mouth, ribbed across.
    if (q.ny < -0.5 && q.y < 0.4 && q.z > 1.4 && x < edge(q.z) - 0.7) return q.d > 0 ? 0 : toneAt(MOUTH, clamp01(0.5 + (sin(q.z * 3.6) > 0.5 ? -0.16 : 0.06) - ramp01(8, 1, q.z) * 0.3));
    if (q.tag === 'lid' && q.z > 4 && q.y < 4 && q.y > 3.2) return flat(q, BAND, -0.1);
    // The ear: a slit behind the eye. And the lip: pale, where the teeth come out of it.
    if (q.z > -0.8 && q.z < 2.6 && x > 3.9 && abs(q.y - 2.7 - (q.z - 1) * 0.12) < 0.26) return q.d > -0.2 ? 0 : 0x0c0b07;
    if (q.y < -0.1 && q.z > 2) return flat(q, BELLY, -0.08);
    return skull(q, q.tag === 'ridge' || q.tag === 'lid' ? 0.1 : 0);
  },
});
const jaw = () => carveEven({
  K: 2.4, box: [-7, 7, -5.4, 3.4, -3, 22], shell: 0.3, blend: 0.9, core: MOUTH[1],
  shapes: [
    loft('jaw', 'z', [[-2.6, 0, -0.8, 4.6, 0.9, 2.2], [1, 0, -0.8, 5.5, 0.8, 2.9], [5, 0, -0.7, 5.1, 0.7, 2.7], [8.4, 0, -0.6, 3.8, 0.6, 2.2], [12, 0, -0.5, 3.2, 0.6, 1.7], [16.6, 0, -0.5, 2.6, 0.6, 1.5], [19, 0, -0.5, 2.7, 0.6, 1.6], [20.8, 0, -0.5, 1.8, 0.5, 1.2]]),
    ell('tongue', [0, -0.3, 8], [2.3, 0.9, 6]),
    ...LOWER.map((l, i) => { const z = 20 - i * 1.62; return pair(horn('tooth', [edge(z) * 0.84, -0.4, z], [0.16, 1, i ? 0 : 0.24], l + 0.3, l > 1.6 ? 0.54 : 0.4)); }),
  ],
  paint(q) {
    const x = abs(q.x);
    if (q.tag === 'tooth') return tooth(q);
    if (q.tag === 'tongue') return flat(q, MOUTH, x < 0.3 ? -0.1 : 0.14);
    if (q.ny > 0.5 && x < edge(q.z) * 0.92 - 0.7) return q.d > 0 ? 0 : toneAt(MOUTH, clamp01(0.42 - ramp01(8, 1, q.z) * 0.26 + (vnoise(q.x, 0, q.z, 73) - 0.5) * 0.2));
    if (q.y > -0.7) return flat(q, BELLY, -0.08);
    if (q.d > 0) return 0;
    const c = FINE(q.x, q.y, q.z);
    const under = ramp01(-1.7, -2.6, q.y + (vnoise(q.x, q.y, q.z * 0.6, 74) - 0.5));
    const blot = band(q.x * 1.6, 0, q.z * 1.5 + 60) > 0.8;
    return toneAt(under > 0.5 ? BELLY : blot ? BAND : FLANK, lit(q, (c.edge < 0.18 ? -0.16 : 0.08) + (blot && under < 0.5 ? 0.16 : 0)));
  },
});

/** The bones of its legs, all hanging: scales in rings, a fringe of them down the back edge. The left ones. */
const bone = (tag, rows, box, more = 0, fringe = null) => () => carveEven({
  K, box, shell: 0.5, blend: 0.8, core: BACK[1],
  shapes: [loft(tag, 'y', rows), ...(fringe ? [0, 1, 2, 3, 4].map((i) => horn('comb', [0, fringe[0] - i * 1.1, fringe[1] + i * fringe[2]], [0, -0.5, -1], 1.3, 0.62)) : [])],
  paint(q) {
    if (q.tag === 'comb') return flat(q, BACK, 0.06);
    const dark = band(q.x, q.y * 1.4 + 9, q.z + 20);
    const round = atan2(q.x, q.z) * 2.4;
    return scaled(q, -q.y, round, { ramp: dark > 0.55 ? BAND : FLANK, size: 1.35, wide: 1.4, lip: 0.24, more: more + (dark > 0.55 ? 0.18 : 0), vary: 0.24, seed: 8 });
  },
});
const arm = bone('leg', [[-6, 0, 0, 1.5, 1.6, 1.6], [-4.6, 0, 0, 1.9, 2, 2], [-2, 0, 0, 2.3, 2.6, 2.4], [0.4, 0, 0, 2.2, 2.6, 2.4], [2, 0, 0, 1.3, 1.6, 1.5]], [-3.4, 3.4, -7, 3, -4, 4], 0);
const fore = bone('leg', [[-5.4, 0, 0, 1.35, 1.3, 1.3], [-3.4, 0, 0, 1.4, 1.5, 1.5], [-1, 0, 0, 1.9, 2, 1.9], [0.9, 0, 0, 1.5, 1.6, 1.6]], [-3, 3, -6.4, 2, -4.4, 3], 0, [-0.4, -1.5, 0.12]);
const thigh = bone('leg', [[-6.9, 0, 0, 1.6, 1.7, 1.8], [-5.2, 0, 0, 2, 2.2, 2.2], [-2.2, 0, 0, 2.7, 3.2, 3], [0.6, 0, 0, 2.6, 3.2, 3], [2.4, 0, 0, 1.6, 2, 2]], [-3.8, 3.8, -8, 3.4, -4.6, 4.6], 0);
const shank = bone('leg', [[-6.2, 0, 0, 1.4, 1.4, 1.5], [-3.8, 0, 0, 1.6, 1.6, 1.8], [-1, 0, 0, 2, 2.2, 2.2], [1, 0, 0, 1.6, 1.8, 1.8]], [-3, 3, -7.2, 2.2, -4.8, 3.2], 0, [-0.6, -1.9, 0.14]);
/** A paw: `toes` = [x at the tip, z at the tip, thick], a web between them, and a claw on the inner three. */
const paw = (toes, sole, back) => () => carveForm({
  K: 2.4, box: [-6, 6, -sole - 0.4, 2.4, back - 1.4, 10.4], shell: 0.3, blend: 0.7, core: BACK[1],
  shapes: [
    ell('foot', [0, 0.1, back * 0.4], [1.8, 1.2, 1.9 - back * 0.3]),
    ell('foot', [0, -sole + 0.75, 1.6], [2.1, 0.8, 2]),
    ...toes.map(([x, z, r]) => path('toe', [[x * 0.24, -sole + 0.8, 1], [x * 0.7, -sole + r + 0.35, z * 0.62], [x, -sole + r, z]], r + 0.12, r)),
    ...toes.slice(0, 3).map(([x, z, r]) => path('claw', [[x, -sole + r + 0.1, z], [x * 1.06, -sole + r, z + 0.9], [x * 1.1, -sole + 0.25, z + 1.6]], 0.42, 0.2, { hard: true })),
    ...toes.slice(1).map(([x, z], i) => ell('web', [(x + toes[i][0]) * 0.36, -sole + 0.5, min(z, toes[i][1]) * 0.55], [1.1, 0.36, 1.6])),
  ],
  paint(q) {
    if (q.y < -sole - 0.05) return 0;
    if (q.tag === 'claw') return flat(q, CLAW, 0.12);
    if (q.tag === 'web') return flat(q, BAND, 0.2);
    return scaled(q, q.z, q.x, { ramp: q.tag === 'toe' ? BACK : FLANK, size: 1, wide: 1.1, lip: 0.16, more: 0.06, vary: 0.24, seed: 9 });
  },
});
const HAND = [[-1.5, 3.4, 0.6], [-0.5, 4.3, 0.62], [0.7, 4.4, 0.62], [1.8, 3.8, 0.56], [2.7, 2.6, 0.5]];
const FOOT = [[-1.7, 5, 0.7], [-0.4, 6.4, 0.72], [1.1, 6.4, 0.7], [2.5, 5.2, 0.6]];

/** A link of the tail: `a` and `b` its half breadth, reach up and reach down at the near and the far end; `z0` where it is on the whole. */
const link = (n, long, a, b, z0) => () => {
  const crest = [];
  const count = max(2, Math.round(long / 2));
  for (let i = 0; i < count; i++) {
    const t = (i + 0.4) / count;
    const at = (j) => a[j] + (b[j] - a[j]) * t;
    // Two crests to the fourth link, and one from there, the plates standing taller as they come together.
    const tall = n < 3 ? 1.5 + n * 0.55 + t * 0.4 : 3 - (n - 3) * 0.6;
    const out = n < 3 ? max(0.5, at(0) * (0.52 - n * 0.1)) : 0;
    const up = at(1) * (n < 3 ? 0.84 - n * -0.03 : 0.9);
    const z = -t * long;
    const plate = path('crest', [[out, up - 0.6, z + 0.5], [out + 0.12, up + tall * 0.6, z - 0.4], [out + 0.1, up + tall, z - 1.1]], 1.05, 0.3);
    crest.push(n < 3 ? pair(plate) : plate);
  }
  return carveEven({
    K, box: [-a[0] - 1.6, a[0] + 1.6, -a[2] - 1.2, a[1] + 4.4, -long - 2, 2], shell: 1, blend: 0.8, core: BACK[1],
    shapes: [loft('trunk', 'z', [[-long - 1, 0, 0, b[0] * 0.93, b[1] * 0.96, b[2] * 0.96], [-long, 0, 0, ...b], [0, 0, 0, ...a], [1.4, 0, 0, a[0] * 0.92, a[1] * 0.94, a[2] * 0.94]]), ...crest],
    paint(q) {
      const z = q.z + z0;
      if (q.tag === 'crest') return flat(q, band(q.x, q.y, z) > 0.5 ? BAND : BACK, q.shape.along(q.x, q.y, q.z) > 0.6 ? 0.2 : 0.04);
      // Down its sides the scales are square, in rings.
      const ring = z / 2.1 - floor(z / 2.1);
      const row = q.y / 1.5 - floor(q.y / 1.5);
      const dark = band(q.x, q.y, z);
      const side = abs(q.nx) > 0.5 && q.y > -a[2] * 0.5;
      if (side) return q.d > (ring < 0.14 || row < 0.12 ? 0 : 0.2) ? 0 : toneAt(dark > 0.55 ? BAND : FLANK, lit(q, (ring < 0.17 || row < 0.16 ? -0.24 : 0.02) + (dark > 0.55 ? 0.14 : 0)));
      return hide(q, z, { R: (a[0] + a[1]) / 2, wide: 1.5, belly: 2 });
    },
  });
};
/** Its girth at each joint of the tail: half breadth, up, down. */
const GIRTH = [[4.7, 3.9, 4.2], [3.7, 3.4, 3.6], [2.8, 2.9, 3], [2, 2.4, 2.4], [1.4, 1.9, 1.8], [0.95, 1.4, 1.3], [0.35, 0.5, 0.5]];

let form = null;
export function crocForm() {
  if (form) return form;
  let z = CROC.chest[2] + CROC.rump[2] + CROC.tail[2];
  const tail = CROC.links.map((long, n) => {
    const piece = [`tail${n}`, link(n, long, GIRTH[n], GIRTH[n + 1], z)];
    z -= long;
    return piece;
  });
  form = joinForms([], 0.05, [
    ['chest', chest], ['rump', rump], ['neck', neck], ['head', head], ['jaw', jaw], ...tail,
    ['armL', arm, { twin: 'armR' }], ['foreL', fore, { twin: 'foreR' }], ['handL', paw(HAND, CROC.handSole, -1), { twin: 'handR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['footL', paw(FOOT, CROC.footSole, -2.2), { twin: 'footR' }],
  ]);
  return form;
}
