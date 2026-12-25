import { carveEven, carveForm, clamp01, ell, horn, joinForms, loft, path, ramp01, shine, toneAt, vnoise } from './giantForm.js';
import { hash3 } from '../engine/voxel.js';
import { fur, tuft } from './coat.js';
import { GLOW } from './piratePaint.js';

/**
 * The Bengal Tiger, carved in pieces: long and low, deep in the chest and light in the loins, with shoulder blades that
 * ride up past the line of the back, forelegs as thick as a hunter's waist and a great square head in a white ruff. One
 * unit is 0.05 m; +z is the way it faces. Every piece is carved about the joint it hangs from (src/entities/tiger.js),
 * and painted by where it lies on the whole tiger, so a stripe runs on from one piece to the next.
 */
const { sin, abs, sqrt, floor, atan2, hypot, max, min, PI } = Math;
const K = 2.1;

const ORANGE = [0x5e2004, 0x863005, 0xad4406, 0xca5809, 0xdf6d12, 0xee8a2a];
const CREAM = [0x94867a, 0xc0b3a2, 0xe0d7c8, 0xf4ede1, 0xfffcf5];
const INK = [0x060505, 0x0e0a0a, 0x1a1311, 0x2a201c];
const PINK = [0x6a2f33, 0x95494d, 0xbf6a6b, 0xdd8f8b];
const HORN = [0x2a1f19, 0x54433a, 0x8a7868, 0xc4b49c, 0xeee2c8];
const TOOTH = [0x9a8258, 0xcdb789, 0xeadcb4, 0xfcf5de];
const MOUTH = [0x240a10, 0x3f1219, 0x6a222a, 0x93404a];

/** Where the pieces hang, in units: over the ground for the chest, and from what each hangs on for the rest. */
export const TIGER = {
  chest: [0, 19.4, 7], loin: [0, 0, -8.6], rump: [0, 0.1, -8.4], neck: [0, 1.6, 8.2], head: [0, 2.3, 6.4], jaw: [0, -1.35, 4.2], ear: [2.9, 3.9, 1.3], big: 1.3,
  blade: [4.5, 0.4, 3.6], arm: [0.9, -2.7, 2], fore: 7, wrist: 9, thigh: [4.3, -0.2, -3.8], shank: 8, hock: 8.2, toes: [0, -5.4, 2.9],
  tail: [0, 1.6, -8], tails: [5.6, 5.8, 5.8, 5.6], paw: 3.3, pad: 1.35,
};
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const CHEST = TIGER.chest;
const LOIN = add(CHEST, TIGER.loin);
const RUMP = add(LOIN, TIGER.rump);
const BLADE = add(CHEST, TIGER.blade);
const NECK = add(CHEST, TIGER.neck);

const lit = (q, more = 0, o = {}) => clamp01(shine(q, { base: 0.52, top: 0.24, fold: 0.3, mottle: 0.14, size: 2.6, seed: 4, ...o }) + more);
const flat = (q, ramp, more = 0, o) => (q.d > 0 ? 0 : toneAt(ramp, lit(q, more, o)));

/**
 * Whether a point is on a stripe: `z` along the back, `v` from the spine (0) down the flank to the belly (1), `side`
 * which flank. A stripe leans and wavers, comes to a point part way down, and as often as not opens into two on the way
 * and closes again; short ones come up from the belly between them.
 */
function stripe(z, v, side, rag = 0) {
  const P = 4.6;
  const s = z + v * v * 1.9 + (vnoise(z * 0.13, v * 2.1, side * 7, 31) - 0.5) * 3 * min(1, v * 3);
  const c = floor(s / P);
  const r = (k, own = side) => hash3(c, own, k, 41);
  const ph = abs(s - (c + 0.5) * P - (r(1, 0) - 0.5) * 1.2 + rag * 0.34);
  const end = 0.6 + 0.36 * r(2);
  if (v < end) {
    const t = v / end;
    const w = (0.78 + 0.46 * r(3, 0)) * (1 - t ** 3) ** 0.7 * (t < 0.1 ? 0.8 + t * 2 : 1);
    if (r(4) < 0.56 && t > 0.3) {
      const gap = sin(((t - 0.3) / 0.7) * PI) * 1.2;
      if (abs(ph - gap) < w * 0.66) return true;
    } else if (ph < w) return true;
  }
  const c2 = floor(s / P + 0.5);
  if (v > 0.64 && hash3(c2, side, 6, 41) < 0.75) return abs(s - c2 * P + rag * 0.3) < 0.42 * ((v - 0.64) / 0.36) ** 0.5;
  return false;
}

/** Bands round a leg: `y` down it, `a` how far round from the middle of the outside (0) to the inside (PI). */
function band(y, a, seed, { P = 2.5, wide = 0.42, most = 0.9 } = {}) {
  const s = y + (vnoise(y * 0.3, a * 1.3, seed, 32) - 0.5) * 1.2;
  const c = floor(s / P);
  const r = (k) => hash3(c, seed, k, 43);
  const t = abs(a - (r(1) - 0.35) * 1.1) / (PI * (0.45 + most * 0.5 * r(2)));
  return t < 1 && abs(s - (c + 0.5) * P) < wide * (0.8 + r(3) * 0.6) * (1 - t * t) ** 0.6;
}

/** The coat at a point: which of the three furs is there, lying `run` back and `round` across. */
function pelt(q, kind, run, round, o = {}) {
  const ramp = kind === 'ink' ? INK : kind === 'cream' ? CREAM : ORANGE;
  return fur(q, run, round, { ramp, size: 1.9, wide: 0.95, lip: 0.34, seed: 6, tip: kind === 'ink' ? 0.2 : 0.1, light: { base: 0.52, top: 0.24, fold: 0.26, mottle: 0.12 }, ...o, more: (o.more || 0) + (kind === 'ink' ? -0.05 : kind === 'cream' ? 0.1 : 0) });
}

/** The body: orange over the back, running to white under it, striped from the spine down. `at` is where this piece hangs. */
const trunk = (at, front = 1) => (q) => {
  const [x, y, z] = [q.x + at[0], q.y + at[1], q.z + at[2]];
  const round = atan2(abs(x), y - 19.6);
  const side = x >= 0 ? 1 : 2;
  const run = 60 - z + (y < 19 ? (19 - y) * 0.2 : 0);
  const f = tuft(run / 1.9, (round * 5.4) / 0.95, 6);
  const rag = f.id - 0.5;
  const v = clamp01(round / 2.5);
  // White under it, up the brisket and the throat.
  const white = round > 2.05 + (vnoise(z * 0.3, side, 3, 5) - 0.5) * 0.4 - ramp01(12, 18, z) * 0.62 * front + rag * 0.16;
  // No stripes across its breast.
  const kind = !(z > 11 && round > 2.2) && stripe(z, v, side, rag) ? 'ink' : white ? 'cream' : 'orange';
  const more = kind === 'orange' ? 0.05 - ramp01(0.8, 0, round) * 0.12 + ramp01(1.2, 2, round) * 0.12 : 0;
  return pelt(q, kind, run, round * 5.4, { more });
};

const chest = () => carveForm({
  K, box: [-8, 8, -10, 8, -10.4, 12.6], shell: 0.45, blend: 2.4, core: ORANGE[1],
  shapes: [
    loft('hide', 'z', [[-9.8, 0, 0, 4.2, 4, 5], [-7, 0, 0.1, 5.2, 4.8, 6.3], [-3, 0, 0.1, 6, 5.4, 7.6], [1.5, 0, 0, 6.3, 5.8, 8.1], [5.5, 0, -0.1, 5.9, 5.6, 7.6], [8.6, 0, 0, 4.9, 4.9, 6], [11, 0, 0.3, 3.4, 3.7, 4.3]]),
    // The keel of the breast, in front between the forelegs.
    ell('hide', [0, -4.6, 7.4], [3.4, 3.7, 3.2]),
  ],
  paint: trunk(CHEST),
});
const loin = () => carveForm({
  K, box: [-6, 6, -7.4, 6, -9.4, 7], shell: 0.45, blend: 2, core: ORANGE[1],
  shapes: [
    loft('hide', 'z', [[-8.8, 0, 0, 4, 4.3, 4.4], [-5, 0, 0.1, 4.8, 4.7, 5.3], [-1, 0, 0, 5.1, 4.8, 5.8], [3, 0, 0, 5.4, 4.9, 6.4], [6.4, 0, 0, 4.9, 4.5, 5.9]]),
    // The loose skin that swings under a cat's belly.
    ell('hide', [0, -4.8, -3.4], [2.8, 2, 4.8]),
  ],
  paint: trunk(LOIN),
});
const rump = () => carveForm({
  K, box: [-6.4, 6.4, -7, 6.6, -10.6, 6], shell: 0.45, blend: 2.2, core: ORANGE[1],
  shapes: [
    loft('hide', 'z', [[-9.6, 0, 0.6, 1.7, 1.8, 2], [-8, 0, 0.3, 3, 3, 3.6], [-5, 0, 0.1, 4.7, 4.6, 5], [-1.5, 0, 0, 5.3, 5.1, 5.3], [2.4, 0, 0, 5.2, 4.9, 5.3], [5.4, 0, 0, 4.5, 4.3, 4.8]]),
    ell('hide', [2, 3, -2.6], [2, 2, 3.4]), ell('hide', [-2, 3, -2.6], [2, 2, 3.4]),
  ],
  paint: trunk(RUMP),
});

/** The shoulder: the blade under the skin, standing over the back, and the round of the muscle on it. The left one. */
const blade = () => carveForm({
  K, box: [-3.8, 4.4, -8.4, 8.2, -6, 7], shell: 0.45, blend: 2, core: ORANGE[1],
  shapes: [
    ell('hide', [-0.9, 1.4, -1.1], [2.4, 5.4, 4.2], { rot: [-0.34, 0, 0.24] }),
    ell('hide', [0.6, -1.4, 1.1], [3.2, 4.9, 4.4]),
    ell('hide', [0.5, -4.2, 0.4], [2.9, 3.2, 3.6]),
  ],
  paint: trunk(BLADE, 0),
});

/** A leg's piece, hanging straight down from its joint. `top` is how far down the leg its joint is. */
const limb = (rows, box, top, seed, { bands = {}, inside = 1.9, white = 99, blend = 1.4, extra = [] } = {}) => () => carveForm({
  K, box, shell: 0.4, blend, core: ORANGE[1],
  shapes: [loft('hide', 'y', rows), ...extra],
  paint(q) {
    const a = abs(atan2(q.z, q.x));
    const down = top - q.y;
    const f = tuft((down + 20) / 1.7, (a * 2.4 + (q.z < 0 ? 9 : 0)) / 0.85, 6);
    const rag = f.id - 0.5;
    const kind = band(down + rag * 0.5, a, seed + (q.z < 0 ? 1 : 0), bands) ? 'ink' : a > inside + rag * 0.3 || down > white + rag * 1.2 ? 'cream' : 'orange';
    return pelt(q, kind, down + 20, a * 2.4 + (q.z < 0 ? 9 : 0), { size: 1.7, wide: 0.85, lip: 0.24, more: kind === 'orange' ? 0.02 : 0 });
  },
});
const arm = limb([[-8, 0, 0, 2.1, 2.2, 2.4], [-6.4, 0, 0, 2.6, 2.8, 3], [-3, 0, 0.1, 3, 3.4, 3.4], [0, 0, 0, 3.1, 3.6, 3.6], [2.4, 0, 0, 2.4, 2.8, 2.8]], [-3.8, 3.8, -8.6, 3.4, -4.4, 4.4], 2, 3, { bands: { P: 2.9, wide: 0.36, most: 0.4 } });
const foreleg = limb([[-9.7, 0, 0, 1.95, 1.95, 1.95], [-8, 0, 0, 2, 2, 2], [-4.6, 0, 0, 2.35, 2.5, 2.5], [-1.4, 0, 0, 2.75, 3, 3], [0.8, 0, -0.1, 2.6, 2.6, 3], [1.9, 0, -0.3, 1.7, 1.6, 2.2]], [-3.4, 3.4, -10.2, 2.4, -3.6, 3.6], 9, 5, { bands: { P: 2.7, wide: 0.36, most: 0.7 }, inside: 1.75, white: 17.2 });
const thigh = limb([[-9, 0, 0.2, 2, 2.2, 2.2], [-7.4, 0, 0.4, 2.5, 2.9, 2.7], [-4, 0, 0.4, 3.1, 4.1, 3.9], [-0.6, 0, 0, 3.4, 4.7, 4.7], [1.6, 0, 0, 2.7, 3.7, 3.9], [3.2, 0, 0, 1.6, 2.1, 2.3]], [-4.2, 4.2, -9.6, 4, -5.6, 5.6], 3, 7, { bands: { P: 2.7, wide: 0.5, most: 1 }, inside: 2.1 });
const shank = limb([[-8.8, 0, -0.3, 1.3, 1.3, 1.6], [-7, 0, -0.35, 1.5, 1.5, 1.7], [-3.6, 0, -0.35, 2, 2.2, 2.6], [-0.6, 0, 0, 2.4, 2.6, 2.7], [1.6, 0, 0.2, 2.1, 2.1, 2.1]], [-2.9, 2.9, -9.4, 2.4, -3.4, 3.4], 12, 9, { bands: { P: 2.3, wide: 0.44, most: 1 }, inside: 2, blend: 1 });

/** From the hock down: the long bone of the foot, with the point of the heel behind it. */
const hock = () => carveForm({
  K: 2.3, box: [-2.1, 2.1, -6.6, 1.8, -2.2, 4.8], shell: 0.24, blend: 0.9, core: ORANGE[1],
  shapes: [
    path('hide', [[0, 0, -0.35], [0, -2.6, 0.7], [0, -5.4, 2.7]], 1.42, 1.5),
    ell('hide', [0, 0.1, -0.8], [1.1, 1.2, 1]),
  ],
  paint(q) {
    const a = abs(atan2(q.z - 0.5 + q.y * 0.45, q.x));
    const down = 21 - q.y;
    const kind = band(down, a, 11, { P: 2.1, wide: 0.36, most: 0.9 }) ? 'ink' : a > 1.9 || q.y < -4.2 ? 'cream' : 'orange';
    return pelt(q, kind, down, a * 1.5, { size: 1.4, wide: 0.7, lip: 0.14 });
  },
});

/** A paw: four toes with the claws half out of them, spread flat to the ground. `y0` is where the ground is. */
const pad = (y0, z0, big, claws) => {
  const toe = [-1.5, -0.52, 0.52, 1.5];
  const shapes = [
    ell('hide', [0, y0 + 1.25 * big, z0 + 0.5], [2.15 * big, 1.3 * big, 2.35 * big]),
    ...toe.map((x, i) => ell('toe', [x * big, y0 + 0.86 * big, z0 + (i % 3 ? 2.75 : 2.25) * big], [0.68 * big, 0.86 * big, 1.24 * big])),
  ];
  if (claws) shapes.push(...toe.map((x, i) => path('claw', [[x * big, y0 + 0.98 * big, z0 + (i % 3 ? 3.5 : 3) * big], [x * 1.05 * big, y0 + 0.78 * big, z0 + (i % 3 ? 4.35 : 3.85) * big], [x * 1.06 * big, y0 + 0.22, z0 + (i % 3 ? 4.72 : 4.2) * big]], 0.32, 0.12, { hard: true })));
  return shapes;
};
const padPaint = (y0, z0, orangeTo) => (q) => {
  if (q.y < y0) return 0;
  if (q.tag === 'claw') return q.d > 0 ? 0 : toneAt(HORN, clamp01(0.62 - q.shape.along(q.x, q.y, q.z) * 0.6));
  // The dark pads underneath, that show as it lifts them.
  if (q.y < y0 + 0.42 && q.ny < -0.3) return flat(q, PINK, -0.42);
  // Between the toes it is shadow.
  if (q.tag === 'toe' && q.crease > 0.84 && q.z > z0 + 1.7) return flat(q, CREAM, -0.5);
  return pelt(q, q.z > z0 + orangeTo ? 'cream' : 'orange', 30 + q.z, q.x + q.y + 9, { size: 1.3, wide: 0.7, lip: 0.1, more: 0.02 });
};
const paw = () => carveForm({
  K: 2.5, box: [-3.6, 3.6, -TIGER.paw, 1.9, -2.6, 7], shell: 0.12, blend: 1, core: ORANGE[1],
  shapes: [path('hide', [[0, 0.3, 0], [0, -1.6, 0.7]], 1.95, 2.1), ell('hide', [-2.1, -0.5, 0.3], [0.55, 0.7, 0.66]), ...pad(-TIGER.paw, 0.9, 1.4, true)],
  paint: padPaint(-TIGER.paw, 0.9, 1.1),
});
const toes = () => carveForm({
  K: 2.5, box: [-3.1, 3.1, -TIGER.pad, 2, -2.2, 6], shell: 0.12, blend: 0.9, core: ORANGE[1],
  shapes: [ell('hide', [0, 0, -0.1], [1.6, 1.5, 1.6]), ...pad(-TIGER.pad, 0.1, 1.18, true)],
  paint: padPaint(-TIGER.pad, 0.1, 0.9),
});

const neck = () => carveForm({
  K, box: [-7.4, 7.4, -8.8, 7.6, -6, 8.6], shell: 0.5, blend: 2, core: ORANGE[1],
  shapes: [
    loft('hide', 'z', [[-5.4, 0, -0.6, 4.6, 4.5, 5.4], [-2.4, 0, -0.3, 5.3, 5, 6.2], [1.6, 0, 0.4, 5.3, 4.9, 5.8], [5, 0, 1.4, 4.9, 4.3, 5.1], [7.6, 0, 2, 3.8, 3.3, 4]]),
    // The skin of its throat hangs in a bib.
    ell('hide', [0, -4, 2.6], [2.9, 3, 4]),
  ],
  paint(q) {
    const [x, y, z] = [q.x, q.y + NECK[1], q.z + NECK[2]];
    const round = atan2(abs(x), q.y - q.z * 0.2 + 0.4);
    const side = x >= 0 ? 1 : 2;
    const run = 60 - z;
    const rag = tuft(run / 2.1, (round * 5) / 1, 6).id - 0.5;
    const white = round > 1.72 - ramp01(2, 7, q.z) * 0.3 + rag * 0.24;
    const kind = round < 2.35 && stripe(z, clamp01(round / 2.3), side, rag) ? 'ink' : white ? 'cream' : 'orange';
    return pelt(q, kind, run, round * 5, { size: 2.1, wide: 1, lip: 0.5 });
  },
});

/** Where its eye is: |x| out, y up, z forward; and how far from the middle of it a point lies, its rim at 1. */
const EYE = [1.95, 1.45, 6.6];
const eyeAt = (x, y, z, w, h) => sqrt(((x - EYE[0]) / w) ** 2 + ((y - EYE[1] - (x - EYE[0]) * 0.32) / h) ** 2 + ((z - EYE[2]) / 2.6) ** 2);

/** What is on its face at a point: |x| out from the middle, y up, z forward. */
function mask(x, y, z, rag) {
  // White round the eyes, and the black lines that set them off.
  if (eyeAt(x, y, z, 1.5, 1.14) < 1) return 'ink';
  if (z > 6.4 && x > 0.95 && x < 1.75 && y < 1.2 && y > -0.1 && abs(x - 1.2 - (1.2 - y) * 0.16) < 0.22) return 'ink';
  if (z > 4 && x > 0.95 && y > 2 && y < 3.45 - abs(x - 2.1) * 0.4 && x < 3.4) return x > 1.5 && abs(y - 2.85 - (x - 2.2) * 0.2) < 0.2 ? 'ink' : 'cream';
  if (x > 1.9 && y < 0.8 && y > -0.7 && z > 4.4 && z < 8) return 'cream';
  // The muzzle, and rows of black whiskers' roots along it.
  if (z > 7 && y < 0.62 - (x < 0.9 ? 0.5 : 0)) {
    const row = (y + 3) * 1.7;
    if (x > 1.1 && z < 10 && y > -1.7 && abs(row % 1 - 0.5) < 0.2 && abs((z * 1.5 + floor(row) * 0.5) % 1 - 0.5) < 0.24) return 'ink';
    return y < -1.66 ? 'ink' : 'cream';
  }
  // The brow: bars that arch over from side to side, broken in the middle.
  if (y > 2.9 || (z < 4.4 && y > 1.7)) {
    const s = z * 0.78 - y * 0.42 + x * x * 0.1 + rag * 0.3 + 6;
    const c = floor(s / 1.5);
    const w = 0.4 * (1 - min(1, x / (2.6 + 1.6 * hash3(c, 1, 2, 47))) ** 2);
    if (x > 0.25 + 0.3 * hash3(c, 2, 2, 47) && abs(s - (c + 0.5) * 1.5) < w + 0.06) return 'ink';
    if (x < 0.32 && z < 5) return 'ink';
    return 'orange';
  }
  // The cheeks: arcs that follow the edge of its face, black on orange and then on the white of the ruff.
  if (x > 2.2 && z < 6.4) {
    const r = hypot(x - 0.6, (y - 0.8) * 0.9) + rag * 0.26;
    const a = atan2(0.8 - y, x - 0.6);
    const c = floor(r / 1.22);
    if (abs(r / 1.22 - c - 0.5) < 0.2 && a > -0.35 + 0.3 * (c & 1) && a < 1.25 - 0.2 * (c & 1) && r > 2.4) return 'ink';
    return y < 0.5 - (z - 3) * 0.12 || r > 3.9 ? 'cream' : 'orange';
  }
  return y < -1.4 ? 'cream' : 'orange';
}

const head = () => {
  const ruff = [];
  // The ruff stands out from its cheeks in points, longest at the corner of the jaw.
  for (let i = 0; i < 9; i++) {
    const a = -0.35 + i * 0.2;
    const len = 2.3 + sin((i / 8) * PI) * 1.5 + (i % 2) * 0.35;
    ruff.push(horn('ruff', [2.9 + Math.cos(a) * 0.7, 0.2 - sin(a) * 2.6, 2 - i * 0.12], [Math.cos(a) * 1.1, -sin(a) * 1.05 - 0.12, -0.72], len, 0.92, [0.1, -0.5, -0.25]));
  }
  return carveEven({
    K: 2.8, box: [-8, 8, -6.4, 6.4, -5, 13.4], shell: 0.32, blend: 1.1, core: ORANGE[1],
    shapes: [
      ell('hide', [0, 1.1, 2.2], [4.1, 3.7, 4.2]),
      ell('hide', [0, 2.1, 4.8], [3, 2.3, 2.6]),
      // Cheekbone, and the great muscle of the jaw behind it.
      ell('hide', [2.45, -0.1, 4.4], [1.75, 2.1, 2.3]),
      ell('hide', [2.9, -1.2, 1.7], [1.8, 2.8, 2.4]),
      // The bridge of its nose, stepping down from the brow, and a short deep muzzle.
      path('hide', [[0, 2.3, 6.2], [0, 1.75, 8], [0, 1.1, 9.3]], 1.36, 1.1),
      ell('hide', [0, -0.35, 7.4], [2.25, 1.95, 2.5]),
      ell('hide', [1.12, -0.62, 8.75], [1.34, 1.42, 1.42]),
      path('brow', [[0.7, 2, 7.3], [1.8, 2.62, 6.8], [3, 2.75, 5.3]], 0.56, 0.5),
      ell('nose', [0, 0.72, 9.95], [1, 0.74, 0.6], { hard: true }),
      ...ruff,
      path('tooth', [[1.34, -1.5, 9.5], [1.42, -2.8, 9.75], [1.32, -4.2, 9.35]], 0.46, 0.13, { hard: true }),
      ...[0.2, 0.6].map((x) => path('tooth', [[x, -1.6, 9.75], [x, -2.2, 9.8]], 0.2, 0.14, { hard: true })),
      ...[7.6, 6.7].map((z) => path('tooth', [[1.62, -1.7, z], [1.68, -2.6, z]], 0.4, 0.14, { hard: true })),
    ],
    paint(q) {
      const x = abs(q.x);
      const { y, z } = q;
      if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.3 + q.shape.along(q.x, y, z) * 0.7));
      if (q.tag === 'nose') {
        if (q.d > 0.02) return 0;
        const hole = hypot((x - 0.55) / 0.3, (y - 0.62) / 0.24);
        if (z > 9.9 && (hole < 1 || (x < 0.13 && y < 0.7))) return MOUTH[0];
        return flat(q, PINK, y > 1 ? 0.14 : -0.02);
      }
      // The line from its nose to its lip.
      if (z > 9 && x < 0.17 && y < 0.3) return q.d > 0 ? 0 : INK[0];
      // The roof of its mouth, and the black edge of the lip.
      if (z > 4 && y < -1.2 && q.ny < -0.45 && x < 2.3) return q.d > 0 ? 0 : x > 1.65 || z > 9.6 ? INK[1] : toneAt(MOUTH, clamp01(0.45 + ((z * 1.4) % 1 < 0.4 ? 0.2 : 0)));
      if (q.tag === 'ruff') {
        if (q.d > 0) return 0;
        const at = q.shape.along(q.x, y, z);
        const r = hypot(x - 0.6, y - 0.6);
        return at < 0.82 && abs((r / 1.4) % 1 - 0.5) < 0.17 ? toneAt(INK, 0.4) : toneAt(CREAM, clamp01(0.36 + at * 0.5 + q.ny * 0.16 + q.nx * 0.08));
      }
      // The eye: amber, with a round black pupil, under a heavy brow.
      const eye = q.tag === 'brow' ? 9 : eyeAt(x, y, z, 1.1, 0.78);
      if (eye < 1) {
        if (q.d > 0.02) return 0;
        return eyeAt(x, y, z, 0.3, 0.56) < 1 ? 0x070505 : y > EYE[1] + 0.3 ? 0xffe36a | GLOW : 0xffb31c | GLOW;
      }
      const run = 30 - z + (x > 2.4 ? x * 0.4 : 0);
      const round = atan2(x, y + 1) * 4;
      const face = z > 5.6;
      const size = face ? 0.95 : 1.4;
      const rag = tuft(run / size, round / 0.7, 6).id - 0.5;
      return pelt(q, mask(x, y, z, rag), run, round, { size, wide: 0.7, lip: face ? 0.05 : 0.22, more: q.tag === 'brow' ? 0.06 : 0 });
    },
  });
};

/** The bristles of its lip, finer than anything else on it. */
const whiskers = () => carveEven({
  K: 4.6, box: [-6.6, 6.6, -3.4, 2.6, 5, 11], blend: 0.1, core: 0xf4efe4,
  shapes: [0, 1, 2, 3].map((i) => path('hair', [[1.9, -1.2 + i * 0.36, 9 - i * 0.25], [3.7, -1.4 + i * 0.62, 8.9 - i * 0.5], [6, -2.3 + i * 1.05, 7.5 - i * 0.5]], 0.13, 0.1, { hard: true })),
  paint: (q) => (q.d > 0.02 ? 0 : 0xf6f1e6),
});

const jaw = () => carveEven({
  K: 2.8, box: [-3.4, 3.4, -3.6, 2.6, -2.4, 7], shell: 0.2, blend: 0.8, core: CREAM[1],
  shapes: [
    loft('hide', 'z', [[-1.8, 0, -0.5, 2.2, 0.8, 1.5], [1.2, 0, -0.45, 2.25, 0.75, 1.8], [3.6, 0, -0.4, 1.8, 0.7, 1.75], [4.9, 0, -0.35, 1.3, 0.6, 1.4]]),
    ell('hide', [0, -1.15, 4.3], [1.1, 1.05, 1.05]),
    path('tongue', [[0, 0.35, 0.2], [0, 0.5, 2.6], [0, 0.25, 4.7]], 0.86, 0.6, { flat: 1.35 }),
    path('tooth', [[0.86, 0, 5], [0.96, 1.1, 5.3], [0.9, 1.9, 5.1]], 0.38, 0.13, { hard: true }),
    ...[3.6, 2.5].map((z) => path('tooth', [[1.45, 0.1, z], [1.47, 0.95, z]], 0.36, 0.14, { hard: true })),
  ],
  paint(q) {
    const x = abs(q.x);
    if (q.tag === 'tooth') return q.d > 0 ? 0 : toneAt(TOOTH, clamp01(0.3 + q.shape.along(q.x, q.y, q.z) * 0.7));
    if (q.tag === 'tongue') return q.d > 0 ? 0 : x < 0.12 ? PINK[0] : flat(q, PINK, 0.06);
    // The black edge of its lower lip, and the floor of its mouth.
    if (q.y > -0.75 && (q.z > 3.4 || x > 1.3) && q.ny < 0.6) return flat(q, INK, 0);
    if (q.ny > 0.5 && q.y > -0.4) return q.d > 0 ? 0 : x > 1.05 - (q.z > 3.6 ? 0.2 : 0) ? INK[1] : MOUTH[1];
    const ink = q.z < 2.4 && abs(((q.z + q.y) * 0.62) % 1 - 0.5) < 0.18;
    return pelt(q, ink ? 'ink' : 'cream', 20 - q.z, atan2(q.x, -q.y) * 2.4, { size: 1.2, wide: 0.65, lip: 0.2, more: -0.05 });
  },
});

/** An ear: round, black behind with a white spot, white hair inside. The left one. */
const ear = () => carveForm({
  K: 2.8, box: [-1.9, 2.6, -1.2, 3.2, -1.3, 1.3], shell: 0.12, blend: 0.6, core: INK[1],
  shapes: [ell('hide', [0.3, 0.9, 0], [1.6, 1.8, 0.62], { rot: [-0.12, 0.3, -0.2] })],
  paint(q) {
    const r = hypot((q.x - 0.3) / 1.6, (q.y - 0.9) / 1.8);
    if (q.nz > 0.15) {
      if (r < 0.66) return q.d > -0.22 ? 0 : flat(q, r < 0.4 && q.y < 0.9 ? PINK : CREAM, -0.12);
      return flat(q, r > 0.86 ? INK : ORANGE, 0);
    }
    return q.d > 0 ? 0 : hypot(q.x - 0.4, q.y - 1.15) < 0.72 ? toneAt(CREAM, 0.7) : flat(q, INK, 0);
  },
});

/** One length of its tail, ringed; the last is black to the tip. `from` is how far down the whole of it this one starts. */
const tail = (len, r0, r1, from, last) => () => carveForm({
  K: 2.2, box: [-2, 2, -2, 2, -len - 1.6, 1.4], shell: 0.24, blend: 0.6, core: ORANGE[1],
  shapes: [path('hide', [[0, 0, 0.2], [0, 0, -len * 0.5], [0, 0, last ? -len + 0.4 : -len]], r0, r1)],
  paint(q) {
    const s = from - q.z;
    const a = atan2(q.x, q.y);
    const rag = tuft(s / 1.5, (a * 1.5 + 9) / 0.75, 6).id - 0.5;
    const c = floor((s + rag * 0.4) / 2.5);
    const ink = s > 19.6 || abs((s + rag * 0.4) / 2.5 - c - 0.5) < 0.16 + 0.1 * hash3(c, 1, 1, 48) - 0.05 * (abs(a) / PI);
    return pelt(q, ink ? 'ink' : abs(a) > 2.1 + rag * 0.4 ? 'cream' : 'orange', s + 20, a * 1.5 + 9, { size: 1.5, wide: 0.75, lip: 0.2 });
  },
});

/** Its head was carved at the size it has in life; here it is a little bigger, to be seen from a hunter's height. */
const big = (part) => () => {
  const m = part();
  return { ...m, res: m.res / TIGER.big };
};

let form = null;
export function tigerForm() {
  if (form) return form;
  const [a, b, c, d] = TIGER.tails;
  form = joinForms([], 0.05, [
    ['chest', chest], ['loin', loin], ['rump', rump], ['neck', neck], ['head', big(head)], ['head', big(whiskers)], ['jaw', big(jaw)], ['earL', big(ear), { twin: 'earR' }],
    ['bladeL', blade, { twin: 'bladeR' }], ['armL', arm, { twin: 'armR' }], ['foreL', foreleg, { twin: 'foreR' }], ['pawL', paw, { twin: 'pawR' }],
    ['thighL', thigh, { twin: 'thighR' }], ['shankL', shank, { twin: 'shankR' }], ['hockL', hock, { twin: 'hockR' }], ['toesL', toes, { twin: 'toesR' }],
    ['tailA', tail(a, 1.5, 1.32, 0)], ['tailB', tail(b, 1.32, 1.22, a)], ['tailC', tail(c, 1.22, 1.14, a + b)], ['tailD', tail(d, 1.14, 0.9, a + b + c, true)],
  ]);
  return form;
}
