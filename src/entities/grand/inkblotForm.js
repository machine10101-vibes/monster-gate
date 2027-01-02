import { carveEven, carveForm, ell, joinForms, path, slab, toneAt, vnoise, web } from '../giantForm.js';
import { cut } from '../manForm.js';
import { INK, LIGHT, SHADE, WASH, blot, ink, word, written } from './inkPaint.js';

/**
 * The Blot, carved: a page of writing that was spilled over, got up, and has not stopped moving since. It stands on four legs that run together at
 * the top into a back like a wave, and the waves of it break forward over a low head with two holes in it where the paper shows through. Whatever it has on
 * the one side it has on the other, as a blot has when the page is folded. Where it is thin the light comes through it; and on its sides there is
 * still some of what was written, if anybody could read it.
 *
 * In units of INKBLOT_U metres, the floor at 0 and it facing ahead (z). It is carved on the one side and mirrored.
 */
export const INKBLOT_U = 0.05;
export const INKBLOT = {
  body: [0, 24, 0], hull: [0, 24, 0], head: [0, 25, 18], jaw: [0, 21.4, 23.4], eye: [4.2, 26.4, 31.3],
  crest: [[3, 33, 8.5], [3, 32, -2], [3, 30, -12]], tail: [[0, 26, -20], [0, 25, -28.5]],
  // (Its legs are carved straight down, and stand out to its sides by `wide`: the fore ones, the middle ones and the hind ones.)
  fore: [[8.6, 22, 11], [8.6, 12.6, 18.4], [8.6, 2.6, 13]], mid: [[9.4, 21, -1], [9.4, 12, -9], [9.4, 2.6, -1]], hind: [[8.6, 22, -13], [8.6, 12.6, -20.6], [8.6, 2.6, -16]], wide: [15.2, 16, 15],
  figure: [0, 32.6, 3.4], sole: 2.6, splat: 20, pool: 24,
};
const V = INKBLOT;
const { abs, hypot, max, min, sin } = Math;
const rel = (ps, p) => ps.map((q) => q.map((v, i) => v - p[i]));
const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const part = (o) => () => carveForm({ K: 1.9, blend: 3.2, shell: 0, core: SHADE, ...o });
const even = (o) => () => carveEven({ K: 1.9, blend: 3.2, shell: 0, core: SHADE, ...o });

/** A run of ink that has nearly let go: a thread, and the drop at the end of it. */
const run = (p, len, r = 1, lean = 0) => [path('run', [p, [p[0] + lean * 0.4, p[1] - len * 0.6, p[2]], [p[0] + lean, p[1] - len, p[2]]], r * 1.1, r * 0.42), ell('run', [p[0] + lean, p[1] - len - r * 0.3, p[2]], [r * 0.86, r * 1.25, r * 0.86])];
/** What was written on it, where it has not quite gone. */
const inked = (q) => {
  const { x, y, z } = q;
  const worn = vnoise(x * 0.18, y * 0.18, z * 0.18, 1301);
  if (abs(q.nx) > 0.45 && worn > 0.44 && written(z + y * 0.16 + 60, y + 1.6 * sin(z * 0.22) + 60, { line: 2.7, seed: 3 })) return toneAt(WASH, 0.3 + (worn - 0.44) * 1.5 + 0.2 * q.ny);
  return ink(q, 0, q.tag === 'run' ? 0.4 : 0.12);
};

const hull = () => {
  const o = V.hull;
  const at = (c, r, tag = 'ink') => ell(tag, c.map((v, i) => v - o[i]), r);
  const shapes = [
    at([0, 25.4, 9], [11.4, 10.4, 11.4]), at([0, 24, -2], [10.2, 8.6, 11]), at([0, 25, -12.6], [10.6, 9.6, 10.4]), at([0, 32, 4], [6, 5.4, 9]), at([0, 30.4, -9], [5.2, 4.4, 9]),
    at([8.6, 21, 11], [5.6, 6.4, 6]), at([8.6, 21, -13], [5.6, 6.2, 6]),
    ...[[2.4, 17.6, 6, 6.4, 1.3], [6, 17, 1.4, 4.4, 1], [1.6, 17, -4, 5.4, 1.2], [5.2, 17, -8.6, 7, 1.3], [0.9, 18, 13, 4.6, 1], [9.4, 20, 4, 6, 0.9], [10, 21, -6, 4.4, 0.8]].flatMap(([x, y, z, len, r]) => run([x, y - o[1], z - o[2]], len, r, 0.3)),
  ];
  return { box: [-18, 18, -18, 16, -25, 23], shapes, paint: inked };
};

/** Low, and heavy in front, with nothing on it but two holes; and it runs at the chin. */
const head = () => {
  const o = V.head;
  const at = (c, r, tag = 'ink', more) => ell(tag, c.map((v, i) => v - o[i]), r, more);
  const [ex, ey, ez] = rel([V.eye], o)[0];
  const shapes = [
    at([0, 26, 20], [8.4, 7.8, 8]), at([0, 26.4, 26], [7.4, 6.6, 7.4]), at([0, 24, 31], [5, 4, 4.6]), at([3.6, 29.8, 29], [3.8, 1.7, 3], 'ink', { rot: [0.1, 0.3, -0.42] }),
    // The wave it has for a forelock, that breaks over its brow.
    path('ink', rel([[2.4, 31, 20], [3.6, 36, 22.4], [4, 37.6, 27], [3.6, 35.4, 30]], o), 3, 1), ell('run', [3.5 - o[0], 33.8 - o[1], 30.6 - o[2]], [0.9, 1.3, 0.9]),
    path('ink', rel([[6.6, 29, 17], [10, 31.6, 18.4], [12, 31, 21.6]], o), 2.4, 0.9), ell('run', [12.1 - o[0], 30.2 - o[1], 22.2 - o[2]], [1, 1.2, 1]),
    ...run([5.8, -4, 6], 6, 1.1, 0.3), ...run([7.2, -2.4, 1.4], 4.4, 0.9, 0.2), ...run([2.8, -3, 12.4], 3.2, 0.7),
  ];
  const hole = ell('hole', [ex, ey, ez + 1.2], [3.5, 4, 3.8], { rot: [0, 0, -0.34] });
  // Where its mouth is, when it has one.
  const mouth = (x, y, z) => max(abs(y + 3.4 - 0.05 * x * x) - 0.42, 4 - z, abs(x) - 4.4);
  return {
    box: [-15, 15, -13, 15, -9, 20], shapes: shapes.map((s) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), -hole.d(x, y, z), -mouth(x, y, z)) })),
    // Dark down in the holes, and the rim of them thin.
    paint: (q) => { const d = hole.d(q.x, q.y, q.z); return d < 0.3 ? SHADE : d < 0.9 ? toneAt(WASH, 0.34 + 0.24 * q.ny) : ink(q, 0.02, q.tag === 'run' ? 0.4 : 0.08); },
  };
};
/** One of the two holes: what shows in it is the page. It hangs at the outside, as the eyes do of somebody who is sorry. */
const eye = () => ({ K: 2.4, blend: 0.5, box: [-4, 4, -4.4, 4.4, -2, 2], shapes: [cut(ell('eye', [0, 0, 0], [3, 3.5, 1.3]), (x, y) => y - 1.5 + 0.5 * x)], paint: (q) => (q.z > -0.4 ? LIGHT : SHADE) });
const jaw = () => ({
  box: [-7, 7, -9, 3, -5, 10], shapes: [ell('ink', [0, -0.9, 3.4], [4.4, 2, 5.2]), ...run([1.7, -2, 6], 3.6, 0.9, 0.2), ...run([3.4, -1.6, 2], 2.6, 0.7), ...run([0, -2, 3.4], 5, 0.8)],
  paint: (q) => (q.ny > 0.7 && hypot(q.x, q.z - 3.4) < 3.6 ? INK[0] : ink(q, 0, q.tag === 'run' ? 0.4 : 0.05)),
});

/**
 * One of the waves along its back, the one side of it: it goes up and out, and curls over ahead, and comes to fingers with a drop at the end of each, and between the fingers
 * there is a skin of ink so thin that the light comes through. Both sides of it together are what anybody sees in a blot: a moth, or two people talking.
 */
const wave = (k, tips) => {
  const root = [0, -2, 0];
  const ribs = tips.map(([x, y, z, bow = 3]) => [root, [x * 0.45 + 0.4, y * 0.5, z * 0.3 - bow], [x * 0.85, y * 0.9, z * 0.7 - bow * 0.5], [x, y, z]]);
  const shapes = [
    ell('ink', [-0.6, -1, 0], [4.4 * k, 4 * k, 5.4 * k]), ...ribs.map((r, i) => path('ink', r, 2.5 * k, 0.8 - 0.06 * i)),
    ...tips.map(([x, y, z], i) => ell('run', [x, y - 0.5, z + 0.3], [1.2 - 0.1 * i, 1.6 - 0.12 * i, 1.2 - 0.1 * i])),
    ...ribs.slice(1).flatMap((r, i) => [web('thin', r[0], r[2], ribs[i][0], ribs[i][2], 0.62, { dip: 0.16 }), web('thin', lerp3(r[1], r[2], 0.3), lerp3(r[2], r[3], 0.8), lerp3(ribs[i][1], ribs[i][2], 0.3), lerp3(ribs[i][2], ribs[i][3], 0.8), 0.52, { dip: 0.3 })]),
  ];
  const xs = tips.map((p) => p[0]);
  const ys = tips.map((p) => p[1]);
  const zs = tips.map((p) => p[2]);
  return part({
    K: 1.9, blend: 2, box: [-6, max(...xs) + 4, min(-8, ...ys) - 3, max(...ys) + 4, min(...zs) - 8, max(...zs) + 5], shapes,
    paint: (q) => {
      if (q.tag !== 'thin') return ink(q, 0.04, q.tag === 'run' ? 0.5 : 0.1);
      // Ink that has run and dried on itself: veins of it, dark where two meet.
      const v = vnoise(q.x * 0.34, q.y * 0.34, q.z * 0.34, 1303 + k * 10);
      return abs(v - 0.5) < 0.05 ? INK[1] : toneAt(WASH, 0.18 + 0.6 * abs(v - 0.5) + 0.2 * max(0, q.ny) + 0.02 * q.y);
    },
  });
};

const tailA = () => ({ box: [-6, 6, -8, 8, -12, 5], shapes: [path('ink', rel([V.tail[0], V.tail[1]], V.tail[0]), 5, 3), ...run([1.4, -3, -5], 4.6, 0.9, 0.2)], paint: (q) => ink(q, 0, 0.14) });
const tailB = () => ({
  box: [-8, 8, -6, 12, -16, 4], shapes: [path('ink', [[0, 0, 0], [0, 1.4, -5], [0, 5, -9], [0, 8.4, -9]], 3, 1.2), path('ink', [[0.6, 1, -4], [3.6, 2.6, -8], [4.6, 5.6, -10.4]], 1.8, 0.8), ell('run', [4.7, 6.2, -10.5], [1.2, 1.5, 1.2]), ell('run', [0, 9.2, -8.6], [1.5, 1.8, 1.5])],
  paint: (q) => ink(q, 0.04, 0.3),
});

/** Its legs: thick where they come out of it, and thinner, and then they let go and lie on the floor. */
const limb = (pts, r0, r1, o = [0, 0, 0]) => part({
  box: (() => { const a = rel(pts, pts[0]); const r = max(r0, r1) + 2.6; return [0, 1, 2].flatMap((i) => [min(...a.map((p) => p[i])) - r, max(...a.map((p) => p[i])) + r]); })(),
  shapes: [path('ink', rel(pts, pts[0]), r0, r1), ...run([o[0] + 1, o[1] - 3, o[2]], 3.6, 0.8, 0.3)], paint: (q) => ink(q, 0, 0.1),
});
const foot = part({
  K: 1.7, blend: 2, box: [-8, 8, -3, 5, -7.6, 8.6],
  shapes: [ell('ink', [0, -0.2, 0], [3.2, 3.6, 3.2]), ...[[0, 5.6, 1.7], [0.95, 5, 1.5], [-0.95, 5, 1.5], [1.9, 4.6, 1.3], [-1.9, 4.6, 1.3], [2.9, 4, 1.2], [-2.9, 4, 1.2]].flatMap(([a, d, r]) => { const [s, c] = [sin(a), Math.cos(a)]; return [path('pad', [[0, -1.2, 0], [s * d, -1.9, c * d]], 2, r * 0.66), ell('pad', [s * (d + 0.5), -2, c * (d + 0.5)], [r, 0.9, r])]; })],
  paint: (q) => (q.y < -2.6 ? 0 : ink(q, 0.02, q.tag === 'pad' ? 0.26 : 0.06)),
});

/** Somebody it nearly remembers: the head and shoulders, and a face, just for as long as it can keep it. */
const figure = even({
  K: 2, blend: 1.4, box: [0, 9, -4, 17, -5, 6],
  shapes: [
    ell('ink', [0, -1, 0], [5.6, 4, 4]), path('ink', [[1, 4.4, 0], [6, 3, 0], [7, -3, 0]], 2, 1.6), path('ink', [[0, 3, 0], [0, 8, 0.3]], 1.9, 1.7), ell('face', [0, 11, 0.6], [3.3, 4.2, 3.6]), ell('face', [0, 8.2, 1.6], [1.9, 1.6, 2]),
    ell('face', [0, 10.4, 4.1], [0.55, 1.3, 0.9]), path('face', [[0.5, 12.2, 3.9], [2.4, 12.1, 3.2]], 0.42, 0.3), path('hair', [[0.3, 15, 0], [3, 13.6, 0], [3.9, 9.6, -0.6], [4.2, 6, -0.6]], 1.2, 0.8),
  ],
  paint: (q) => {
    const { x, y, z } = q;
    if (q.tag !== 'face') return ink(q, 0.06, 0.2);
    // Shut eyes, and a mouth about to say something.
    if (z > 2.4 && abs(y - 11.1 + 0.16 * (x - 1.7) ** 2) < 0.28 && abs(x - 1.7) < 1) return INK[0];
    if (z > 2.4 && abs(y - 8.3) < 0.3 && x < 1) return INK[0];
    return toneAt(WASH, 0.62 + 0.3 * q.nz * 0.6 + 0.3 * q.ny - 0.4 * q.crease);
  },
});

/* ------------------------------ what it leaves about ------------------------------ */

/** A pool of it, V.pool across. */
const pool = even({
  K: 1.3, blend: 0.1, box: [0, 31, 0, 2.4, -31, 31], core: INK[1],
  shapes: [{ tag: 'pool', hard: true, d: (x, y, z) => { const e = blot(x, z, V.pool * 1.12, { arms: 12, seed: 4, deep: 0.26 }); return max(-e * 0.7, y - min(1.5, 0.35 + max(0, e) * 0.2)); } }],
  paint: (q) => { if (q.y < 0.1) return INK[0]; const e = blot(q.x, q.z, V.pool * 1.12, { arms: 12, seed: 4, deep: 0.26 }); const v = vnoise(q.x * 0.16, 1, q.z * 0.1, 1305); return e < 1.4 ? toneAt(WASH, 0.24 + 0.1 * v) : v > 0.66 ? INK[4] : v > 0.58 ? INK[3] : INK[2]; },
});
/** And a splash, as it is on the one half of a folded page: its middle V.splat * 1.6 out from the fold (x = 0), V.splat across, with its arms in to the fold and out. */
const OUT = V.splat * 1.6;
const splashed = (x, z) => max(
  blot(z, x - OUT, V.splat * 1.2, { arms: 10, seed: 9, deep: 0.4 }), min(2.6 + 1.4 * sin(x * 0.34) - abs(z), OUT - x), min(1.5 + 0.9 * sin(x * 0.5 + 1) - abs(abs(z) - 5 - x * 0.16), OUT - x),
  ...[[52, 9, 3.2], [50, -11, 2.4], [30, 23, 2.8], [34, -24, 3.2], [12, 11, 2.2], [55, 0, 2]].map(([a, b, r]) => r - hypot(x - a, z - b)),
);
const splat = part({
  K: 1, blend: 0.1, box: [-1, 60, 0, 2.6, -29, 29], core: INK[1],
  shapes: [{ tag: 'splat', hard: true, d: (x, y, z) => { const e = splashed(x, z); return max(-e * 0.7, y - min(2, 0.9 + max(0, e) * 0.2), -x); } }],
  paint: (q) => { const v = vnoise(q.x * 0.13, 1, q.z * 0.13, 1307); return splashed(q.x, q.z) < 1.3 ? toneAt(WASH, 0.3) : abs(v - 0.5) < 0.035 ? WASH[1] : v > 0.66 ? INK[4] : v > 0.58 ? INK[3] : INK[1]; },
});
const drop = part({ K: 1.6, blend: 1, box: [-4, 4, -4, 7, -4, 4], shapes: [ell('ink', [0, 0, 0], [2.8, 3, 2.8]), path('ink', [[0, 1, 0], [0, 6, 0]], 2, 0.3)], paint: (q) => ink(q, 0.08, 0.1) });
/** A length of an arm, or of its tongue: they lie end to end and run into one another. */
const length = part({ K: 1.4, blend: 2, box: [-7, 7, -0.1, 7, -9, 9], shapes: [path('ink', [[0, 1.6, -6], [0, 2, 0], [0, 1.6, 6]], 4, 4, { flat: 1.3 }), ell('pad', [0, 0.4, 0], [6, 1.2, 7])], paint: (q) => ink(q, 0.05, q.tag === 'pad' ? 0.3 : 0.06) });
/** And the end of one: a hand, as near as it can get. */
const hand = part({
  K: 1.6, blend: 1.6, box: [-12, 12, -0.1, 7, -6, 16],
  shapes: [ell('ink', [0, 1.8, 1], [5, 3, 5]), ...[[-1.15, 7.4], [-0.5, 10.4], [0, 11.6], [0.5, 10.4], [1.15, 7.4]].flatMap(([a, d]) => [path('ink', [[sin(a) * 2, 2, 1 + Math.cos(a) * 2], [sin(a) * d * 0.7, 3.4, 1 + Math.cos(a) * d * 0.7], [sin(a) * d, 1.2, 1 + Math.cos(a) * d]], 1.7, 0.8), ell('run', [sin(a) * d, 1.1, 1 + Math.cos(a) * d + 0.3], [1.3, 1, 1.5])])],
  paint: (q) => ink(q, 0.06, q.tag === 'run' ? 0.4 : 0.06),
});
/** The one word it can write, and what it always writes. */
const sorry = (() => {
  const w = word('sorry');
  return part({ K: 1.6, blend: 0.1, box: [-(w.w + 1), w.w + 1, 0, 1.3, -8, 8], shapes: [slab('word', [0, 0, 0], [w.w, 1.1, 7.4], 0.1)], paint: (q) => (w.ink((q.x + w.w) / 2, (-q.z + 7) / 2) ? (q.ny > 0.5 && vnoise(q.x * 0.4, 2, q.z * 0.4, 1309) > 0.6 ? INK[3] : INK[1]) : 0) });
})();

let made = null;
export const inkblotForm = () => (made ||= joinForms([], INKBLOT_U, [
  ['hull', even({ ...hull(), box: [0, ...hull().box.slice(1)] })], ['head', even({ ...head(), box: [0, ...head().box.slice(1)] })], ['jaw', even({ ...jaw(), box: [0, ...jaw().box.slice(1)] })], ['eyeL', part(eye()), { twin: 'eyeR' }],
  ['waveAL', wave(1, [[5, 15, 13, 5], [11, 13.6, 11.6, 4], [15.6, 8.4, 9, 2.4], [16, 2.4, 6, 1]]), { twin: 'waveAR' }], ['waveBL', wave(0.92, [[4.4, 13.6, 10.6, 5], [10.4, 11, 9, 3.6], [14, 5, 6, 1.6]]), { twin: 'waveBR' }], ['waveCL', wave(0.8, [[3.6, 10.4, 7.4, 4], [8.6, 7.4, 6, 2.6], [11, 2.4, 3.6, 1]]), { twin: 'waveCR' }],
  ['tailA', even({ ...tailA(), box: [0, ...tailA().box.slice(1)] })], ['tailB', even({ ...tailB(), box: [0, ...tailB().box.slice(1)] })],
  ['foreL', limb([V.fore[0], V.fore[1]], 6, 3.9), { twin: 'foreR' }], ['shinL', limb([V.fore[1], V.fore[2]], 3.9, 2.7), { twin: 'shinR' }], ['midL', limb([V.mid[0], V.mid[1]], 5, 3.2), { twin: 'midR' }], ['midshinL', limb([V.mid[1], V.mid[2]], 3.2, 2.5), { twin: 'midshinR' }],
  ['hindL', limb([V.hind[0], V.hind[1]], 6, 3.9), { twin: 'hindR' }], ['hindshinL', limb([V.hind[1], V.hind[2]], 3.9, 2.7), { twin: 'hindshinR' }], ['footL', foot, { twin: 'footR' }],
  ['figure', figure], ['pool', pool], ['splatL', splat, { twin: 'splatR' }], ['drop', drop], ['length', length], ['hand', hand], ['sorry', sorry],
]));
