import { clamp01, ell, hoop, horn, less, loft, pair, path, ramp01, slab, toneAt, vnoise } from './giantForm.js';
import { cut, fist, lit } from './manForm.js';
import { joinCinder } from './cinderForm.js';
import { BLACKENED, BLOOD, FIRE, GATE, HIDE, HOT, KERATIN, LEATHER, PALE, PIT_U, RAW, SCAR, bolt, gateC, gulletC, hairC, hideC, isBolt, keratinC, leatherC, toothAt, toothC } from './pitForm.js';

/**
 * The Hellmaw Ravager, carved in pieces of the stuff of src/entities/pitForm.js. It is nearly all shoulder: a hump of black quills,
 * arms that reach its shins, a small head slung low before them with horns that sweep forward past its snout. The mouth it
 * eats with is the other one, from hip to hip across its belly, and that one never quite shuts. It was behind the gate of the pit
 * when the gate was broken, and it has a leaf of it still: iron off it bolted over its scars, and the rest ground to an edge,
 * hinges, knocker and all, for a cleaver.
 */
const { abs, atan2, cos, floor, hypot, max, min, sin } = Math;

/** Each joint from the one it hangs on. */
export const RAVAGER_BONES = {
  hip: 16.64, waist: 1.2, neck: [0, 13.4, 8.4], shoulder: [13.2, 13, -0.6], arm: 10.4, grip: 12, wrist: 12, leg: [5.8, 0, -0.6], thigh: 7.2, shin: 6.6, sole: 2.84,
};

/* ------------------------------------------------------------ the mouth in it ------------------------------------------------------------ */

const HULL = loft('hide', 'y', [[-4.4, 0, 0.8, 7.6, 7, 5.8], [-1.4, 0, 1.2, 9.8, 9.6, 7], [2.6, 0, 1.2, 11, 10.4, 7.8], [7, 0, 0.4, 11.4, 9.2, 9], [11.6, 0, -1, 11, 7.4, 10], [15.4, 0, -2.6, 8.8, 5.2, 9], [18.4, 0, -3.8, 5, 3, 6]]);
const HUMP = ell('hide', [0, 14.2, -5.4], [9.4, 6.2, 6.4]);
/** How far (x, y, z) is from it, in the space of its chest: what an arm must stay out of. */
export const girth = (x, y, z) => min(HULL.d(x, y, z), HUMP.d(x, y, z));

/** The line its lips meet along: it grins. */
export const lipLine = (x) => 3.1 + 0.03 * x * x;
/** Where the arc of the teeth is centred, and how far out it runs. */
const ARC = [0, 1.2];
const [ARC_X, ARC_Z] = [10.3, 10];
/** The jaw of it turns on this. All that is before `SPLIT` and under the lip goes with it. */
export const GOB_AT = [0, -1, 1.4];
const SPLIT = 0.6;
const WIDE = 9.7;
const GULLET = ell('', [0, 2.6, 2.8], [8.4, 5, 7.2]);
const THROAT = ell('', [0, 3.6, -2.4], [3.6, 2.6, 2.7]);
const PLACE = { d: (x, y, z) => max(y - lipLine(x) - 0.9, SPLIT - z, abs(x) - WIDE) };
const inside = (x, y, z) => min(GULLET.d(x, y, z), THROAT.d(x, y, z));
/** How bright it is in there: hottest down the throat. */
const glare = (x, y, z) => 1.34 - hypot(x / 10, (y - 2.6) / 9, (z + 4) / 14) * 0.95;

const lips = (y, z0 = 1.6) => [-1.3, -0.95, -0.6, -0.3, 0, 0.3, 0.6, 0.95, 1.3].map((a) => { const x = ARC[0] + sin(a) * ARC_X * 0.985; return [x, lipLine(x) + y, max(z0, ARC[1] + cos(a) * ARC_Z)]; });

const UPPER = [[0.17, 4.4, 1.25], [0.5, 6.4, 1.55], [0.84, 4.8, 1.3], [1.14, 3.8, 1.05]];
const LOWER = [[0, 3.9, 1.2], [0.34, 4.4, 1.3], [0.68, 3.8, 1.2], [1, 3.4, 1]];

/** Something burnt into its left breast: the gate, and what looks out of it. */
const MARK = ['..#####..', '.#.....#.', '#..#.#..#', '#.......#', '#.#####.#', '#..#.#..#', '#.......#', '#########'];
const mark = (x, y) => MARK[floor((11.6 - y) * 1.62)]?.[floor((x + 8.6) * 1.62)] === '#';

const chest = () => ({
  K: 1.62, box: [-18, 18, -5, 21.4, -14, 14], blend: 1.5, shell: 0.1, core: HIDE[0], skin: 1.3,
  shapes: [
    less(HULL, PLACE, GULLET, THROAT), less(HUMP, THROAT),
    pair(ell('hide', [12.2, 13, -0.8], [5.4, 5, 5.6])), pair(path('hide', [[12, 16, -1.4], [6, 18.2, -2.6], [0, 17.6, -3]], 3.4, 3.8)), pair(less(ell('hide', [5.2, 9.4, 6.6], [5.4, 2.9, 3]), GULLET)),
    pair(path('hide', [[11.4, 9, -2], [9.6, 3.6, -1.4], [7.4, -2, -0.6]], 3.4, 2)), path('hide', [[0, 13, 1], [0, 13.6, 6.4]], 5, 4.2), pair(path('hide', [[4, 17, 0], [3.4, 15, 5.4]], 1.5, 1.2)),
    // What is under its tongue: a floor that hides its belt when the jaw comes down.
    { tag: 'floor', hard: true, d: (x, y, z) => max(HULL.d(x, y, z) + 0.8, y - 0.5 - 0.03 * x * x, -3.6 - y, SPLIT - 1.4 - z, abs(x) - WIDE + 0.4) },
    path('gum', lips(1.7), 1.2, 1.2),
    ...UPPER.map(([a, len, r]) => pair(toothAt(ARC, [ARC_X, ARC_Z], a, lipLine(sin(a) * ARC_X) + 2.2, -len, r))),
    // Iron off the gate, bolted across its back where something once got in.
    { tag: 'iron', hard: true, d: (x, y, z) => max(abs(y - 6.4 + x * 0.24) - 2, abs(x + 2) - 5.4, girth(x, y, z) - 0.9 - bolt(x + 2, abs(y - 6.4 + x * 0.24) - 1.3, 2.4, 0.5), z + 2) },
  ],
  paint(q) {
    const { x, y, z, tag } = q;
    if (tag === 'iron') {
      return isBolt(x + 2, abs(y - 6.4 + x * 0.24) - 1.3, 2.4, 0.5) ? gateC(q, 0.34, 1) : gateC(q, 0.1, 0.62);
    }
    if (q.d > 0) return 0;
    if (tag === 'tooth') return toothC(q);
    if (tag === 'gum') return toneAt(RAW, lit(q, 0.08, { mottle: 0.2 }));
    if (tag === 'floor') return gulletC(q, 1.3 - hypot(x / 10, (z + 2) / 13));
    if (inside(x, y, z) < 0.7 && y < lipLine(x) + 5 && !(z > 8.6 && y > lipLine(x) + 1.6)) return gulletC(q, glare(x, y, z));
    if (PLACE.d(x, y, z) < 0.4) return toneAt(RAW, lit(q, -0.1));
    // The hide has gone tight and raw round the mouth, and the mark is on the breast that has no plate on it.
    if (z > 3 && mark(x, y)) return q.d > -0.5 ? SCAR[0] : SCAR[2];
    return hideC(q, 0.86 * ramp01(1, -5, z) + 0.4 * ramp01(14, 18, y) + 0.2 * ramp01(9, 13, abs(x)), 0.02, { raw: z > 2 ? 0.94 - (y - lipLine(x) - 1.6) * 0.34 : 0 });
  },
});

/** Its lower jaw is the front of its belly. */
const gob = () => ({
  K: 1.7, box: [-13.8, 13.8, -5.4, 11, 0, 13.6], blend: 1, shell: 0.1, core: RAW[0], skin: 1.2, pivot: GOB_AT,
  shapes: [
    { tag: 'hide', d: (x, y, z) => max(HULL.d(x, y, z), y - lipLine(x) + 1.3, SPLIT + 0.4 - z, abs(x) - WIDE + 0.4, -GULLET.d(x, y, z)) },
    cut(path('gum', lips(-1.5, 2.4), 1.15, 1.15), (x) => abs(x) - WIDE - 0.6),
    ...LOWER.flatMap(([a, len, r]) => (a ? [pair(toothAt(ARC, [ARC_X - 1, ARC_Z - 1], a, lipLine(sin(a) * ARC_X) - 1.9, len, r, 0.2))] : [toothAt(ARC, [ARC_X - 1, ARC_Z - 1], a, lipLine(0) - 1.9, len, r, 0.2)])),
    // Two great tusks at the corners of it.
    pair(path('tooth', [[9, 3.4, 4], [11.2, 4.8, 6], [12.2, 7.4, 6.8], [11.6, 10, 6.4]], 1.5, 0.3, { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'tooth') return toothC(q);
    if (tag === 'gum') return toneAt(RAW, lit(q, 0.06, { mottle: 0.2 }));
    if (GULLET.d(x, y, z) < 0.7 && HULL.d(x, y, z) < -0.5) return gulletC(q, glare(x, y, z) - 0.04);
    if (z < SPLIT + 0.9) return toneAt(RAW, lit(q, -0.16));
    return hideC(q, 0.1 * ramp01(4, 0, z), 0.04, { raw: 0.94 - (lipLine(x) - 1.6 - y) * 0.36 });
  },
});

/** The tongue, from its root forward: each length of it on the end of the last. */
export const TONGUE = { at: [0, 1.5, 0.8], lengths: [4, 4, 3.8, 3.6, 3.2] };
const TONGUE_R = [2.7, 2.4, 2.1, 1.75, 1.35, 0.7];
const tongue = (i) => () => {
  const L = TONGUE.lengths[i];
  const [a, b] = [TONGUE_R[i], TONGUE_R[i + 1]];
  const last = i === TONGUE.lengths.length - 1;
  return {
    K: 1.8, box: [-3.6, 3.6, -2.4, 2.4, -2.6, L + 2.2], blend: 0.6, core: RAW[1], skin: 0.9,
    shapes: last ? [-1, 1].map((s) => path('tongue', [[0, 0, 0], [s * 0.7, 0, L * 0.45], [s * 1.6, 0.2, L + 1]], a, 0.35, { flat: 1.2 })) : [path('tongue', [[0, 0, 0], [0, 0, L]], a, b, { flat: 1.35 })],
    // Wet along the top, with a furrow down it.
    paint: (q) => (q.d > 0 ? 0 : q.ny > 0.4 && abs(q.x) < 0.5 && !last ? RAW[1] : toneAt(RAW, lit(q, 0.1, { top: 0.34, mottle: 0.24, size: 1 }))),
  };
};

/* ------------------------------------------------------------ the quills ------------------------------------------------------------ */

export const QUILLS_AT = [0, 13.4, -6];
/** Down its spine and out over the shoulders: [across, up, back, how long, how far it stands up]. */
const SPINES = [
  [0, 6.4, 1.6, 9, 0.9], [2.7, 6.2, 0.6, 12.4, 0.82], [5.6, 5.2, 0.8, 8.4, 0.9], [8.4, 3.8, 1, 10.6, 0.72], [1.5, 4.8, -2.6, 13.4, 0.5], [4.6, 4, -2.4, 9.6, 0.6], [7.6, 2.4, -2.2, 11.4, 0.42],
  [0, 2.6, -4.6, 10.4, 0.32], [3.2, 1.8, -4.8, 12, 0.2], [6.2, 0.2, -4, 8.2, 0.16], [1.6, -1.2, -5.8, 8.8, -0.06], [4.4, -2.4, -5, 6.8, -0.14],
];
const quills = () => ({
  K: 1.8, box: [-17, 17, -8, 18, -19, 5.4], blend: 0.1, core: KERATIN[0], skin: 1,
  shapes: SPINES.flatMap(([x, y, z, len, up], i) => [1, -1].slice(0, x ? 2 : 1).map((s) => {
    const [n, l] = [(vnoise(i * 3.1 + s, 2.7, 1, 621) - 0.5) * 1.6, len * (0.84 + 0.32 * vnoise(i * 1.7, s * 2.1, 5, 622))];
    const out = s * (0.05 * x + 0.12 * n);
    const back = -Math.sqrt(max(0, 1 - up * up));
    return path('quill', [[s * x, y, z], [s * x + out * l * 0.4, y + up * l * 0.55, z + back * l * 0.42], [s * x + out * l, y + up * l * 0.92, z + back * l * 0.98]], 1.02, 0.16, { hard: true });
  })),
  paint: (q) => (q.d > 0 ? 0 : keratinC(q, 0.62 * 11, 0.04, 0.92)),
});

/* ------------------------------------------------------------ the head ------------------------------------------------------------ */

const EYES = [[2.2, 3, 0.98], [4.05, 3.9, 0.74]];
const head = () => ({
  K: 2, box: [-17.4, 17.4, -3.6, 16, -6, 18], blend: 1, shell: 0.1, core: HIDE[0], skin: 1.1,
  shapes: [
    ell('hide', [0, 2.6, 0.6], [5.2, 4.5, 5.6]), ell('hide', [0, 0.4, 4.6], [3.7, 2.6, 4]), ell('nose', [0, 1.7, 7.7], [2.7, 1.4, 1.5]), pair(ell('hide', [3.6, 0.6, 2.6], [2, 2, 2.8])),
    path('hide', [[-5, 5.4, 2.4], [-3.2, 4.9, 5], [0, 3.9, 6.4], [3.2, 4.9, 5], [5, 5.4, 2.4]], 0.95, 0.95),
    // The horns meet over its brow in one great boss, split down the middle, and sweep out and forward from that.
    pair(ell('boss', [2.75, 6.5, 1.6], [2.7, 1.9, 4.2], { hard: true, rot: [0.36, 0, -0.16] })),
    pair(path('horn', [[3.4, 6.2, 0.4], [8.4, 7.4, -2], [13, 7, 0.4], [14.6, 7.4, 6], [12.8, 10, 11.6], [10.4, 13.6, 15]], 2.8, 0.3, { hard: true, pow: 1.15 })), pair(horn('horn', [4.8, 2.4, -1.6], [1, -0.1, -0.5], 4.6, 1.1, [0, 1.4, -0.6])),
    // One of them is banded where it split.
    { tag: 'iron', hard: true, d: (x, y, z) => max(hypot(y - 7.2, z + 0.7) - 3.1, abs(x - 10.6 + (z + 0.7) * 0.3) - 0.75) }, { tag: 'iron', hard: true, d: (x, y, z) => max(hypot(y - 7.2, z - 0.4) - 2.9, abs(x - 13 + (z - 0.4) * 0.9) - 0.75) },
    ...[-2.2, -1.1, 0, 1.1, 2.2].map((x) => path('tooth', [[x, -0.9, 6.9 - x * x * 0.24], [x * 1.04, -2.6, 7.1 - x * x * 0.24]], 0.56, 0.2, { hard: true })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'horn') return keratinC(q, 15, 0.1, 0.96);
    // Ridged and chipped, like the edge of a slate.
    if (tag === 'boss') return abs(x) < 0.5 ? KERATIN[0] : toneAt(KERATIN, clamp01(lit(q, -0.02, { top: 0.32, mottle: 0.16 }) + (sin((z + 0.4 * abs(x)) * 2.6) > 0.5 ? -0.16 : 0.04)));
    if (tag === 'iron') return gateC(q, 0.2);
    if (tag === 'tooth') return toothC(q);
    const ax = abs(x);
    if (z > 1.6) {
      for (const [ex, ey, r] of EYES) { const e = hypot((ax - ex) * 0.74, y - ey - (ax - ex) * 0.4); if (e < r) return e < r * 0.52 ? PALE : HOT; if (e < r + 0.6) return BLACKENED[0]; }
      if (tag === 'nose' && hypot((ax - 1.1) * 0.8, y - 1.5) < 0.66) return BLACKENED[0];
      if (y < -0.8 && z > 3) return RAW[0];
    }
    return hideC(q, 0.8 * ramp01(1.5, -3, z) + 0.7 * ramp01(2.6, 5, y), tag === 'nose' ? 0 : 0.04, { raw: tag === 'nose' ? 0.8 : 0.5 * ramp01(1.4, -0.6, y), scars: 1.3 });
  },
});
/** Its own mouth, that it bellows with: an underbite, and two tusks up past its eyes. */
export const JAW = [0, -0.4, 1];
const jaw = () => ({
  K: 2.1, box: [-6.8, 6.8, -4.4, 7, -2, 10], blend: 0.8, core: RAW[0], skin: 0.9,
  shapes: [
    path('hide', [[-4.4, 0.4, 0], [-3.8, -1.6, 4], [0, -2, 7], [3.8, -1.6, 4], [4.4, 0.4, 0]], 1.5, 1.5), ell('hide', [0, -2, 4.4], [3.2, 1.5, 3.4]),
    pair(path('tooth', [[2.9, -1, 6.2], [4.5, 1.4, 7.8], [4.6, 5.4, 7.2]], 1.05, 0.2, { hard: true })), ...[-1.65, -0.55, 0.55, 1.65].map((x) => path('tooth', [[x, -1.1, 7.2 - x * x * 0.2], [x, 0.7, 7.5 - x * x * 0.2]], 0.5, 0.18, { hard: true })),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'tooth' ? toothC(q) : q.ny > 0.6 && q.z < 6.6 && abs(q.x) < 3 ? RAW[1] : hideC(q, 0.1, -0.02)),
});

/* ------------------------------------------------------------ below ------------------------------------------------------------ */

/** A helmet the dwarfs of the Obsidian Works wear, about (0, 0, 0), its open face to +z. Three of them did not get out in time. */
export const HELM_R = 2.7;
const helmet = ([cx, cy, cz], s = 1) => {
  const at = (x, y, z) => [(x - cx) / s, (y - cy) / s, (z - cz) / s];
  const dome = ell('', [0, 0, 0], [HELM_R, 2.7, HELM_R + 0.2]);
  const hole = ell('', [0, -0.8, 1.6], [2, 2.6, 2.6]);
  return [
    { tag: 'helm', hard: true, at: [cx, cy, cz], s, d: (X, Y, Z) => { const [x, y, z] = at(X, Y, Z); return max(dome.d(x, y, z) - (abs(x) < 0.4 ? 0.4 : 0), -hole.d(x, y, z), -1.9 - y) * s; } },
    { tag: 'helmrim', hard: true, d: (X, Y, Z) => { const [x, y, z] = at(X, Y, Z); return max(dome.d(x, y, z) - 0.45, -hole.d(x, y, z) - 0.1, abs(y + 1.3) - 0.62) * s; } },
  ];
};
const HELM_C = [0x33291c, 0x5a472c, 0x86693d, 0xb08d52, 0xd8b878];
const helmC = (q) => { if (q.d > 0) return 0; if (q.tag === 'helmrim') return toneAt(HELM_C, lit(q, 0.06)); const { at, s } = q.shape; return abs((q.x - at[0]) / s) < 0.5 ? toneAt(HELM_C, lit(q, 0.1)) : toneAt(GATE, lit(q, 0.16, { mottle: 0.2 })); };
/** What it has in its hand when it feeds itself. */
const snack = () => ({ K: 1.9, box: [-3.8, 3.8, -2.6, 3.8, -3.8, 3.8], blend: 0.1, core: GATE[0], skin: 0.8, shapes: helmet([0, 0, 0]), paint: helmC });

const HIPS = loft('hide', 'y', [[-6, 0, -0.4, 6, 4.4, 5.4], [-3, 0, 0, 9, 6.6, 6.8], [0.6, 0, 0.2, 9.4, 7, 7], [2.4, 0, 0.4, 8, 6, 6]]);
const belt = (x, y, z) => max(HIPS.d(x, y, z) - 1.5, abs(y + 0.5 + (z > 0 ? z * 0.24 : 0)) - 1.15);
/** They stop short of the floor of the mouth. */
const FLOOR = -0.4;
const SLUNG = [[10.6, -3, 2.6], [10.2, -2.8, -3.4], [-10.8, -3, -2.4]];
const hips = () => ({
  K: 1.62, box: [-14.8, 14.8, -7.4, 3.2, -10, 10], blend: 1, core: HIDE[0], skin: 1.2,
  shapes: [cut(HIPS, (x, y) => y - FLOOR), { tag: 'belt', hard: true, d: belt }, hoop('ring', [0, -2.3, 8.6], 1.7, 0.5, 'z'), ...SLUNG.flatMap((at) => helmet(at, 0.98)), ...SLUNG.map(([x, y, z]) => path('cord', [[x * 0.94, 0.2, z], [x, y + 2.6, z]], 0.4, 0.4, { hard: true }))],
  paint(q) {
    if (q.tag === 'helm' || q.tag === 'helmrim') return helmC(q);
    if (q.tag === 'belt') return isBolt(atan2(q.x, q.z) * 9.4, q.y + 0.5 + (q.z > 0 ? q.z * 0.24 : 0), 2.95, 0.55) ? gateC(q, 0.36, 1) : leatherC(q, 0.02);
    if (q.tag === 'ring') return gateC(q, 0.24, 1);
    if (q.tag === 'cord') return leatherC(q, 0.14);
    return hideC(q, 0.8 * ramp01(1, -5, q.z), -0.04);
  },
});
/** The skin of something it did not finish, tied on with the hair out. */
const HEM = -9.6;
const KILT = loft('fur', 'y', [[HEM - 1, 0, -0.4, 12.2, 8.6, 9.4], [-5, 0, -0.2, 11, 8, 8.4], [0, 0, 0, 9.8, 7.4, 7.4]]);
const tatters = (x, z) => { const a = atan2(x, z); return HEM + 1.2 + 2.2 * vnoise(a * 2.6 + 9, 1, 0, 631) + 1.5 * max(0, sin(a * 7 + 1)) ** 3 + (abs(a) < 0.9 && abs(a) > 0.34 ? 2.4 : 0); };
const skirts = () => ({
  K: 1.62, box: [-14, 14, HEM - 1, 1, -11.4, 10.4], blend: 0.1, core: LEATHER[0],
  shapes: [{ tag: 'fur', hard: true, d: (x, y, z) => max(abs(KILT.d(x, y, z) - 0.32 * sin(atan2(x, z) * 13)) - 0.62, y + 0.9 + 0.24 * max(0, z), tatters(x, z) - y) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = atan2(x, z);
    if (KILT.d(x, y, z) < -0.2) return leatherC(q, -0.12);
    // Tufts, each lying over the next one down.
    const row = ((y + 40 + 0.8 * sin(a * 9)) / 2.3) % 1;
    return hairC(q, a * 9, row < 0.22 ? -0.2 : 0.08 + (y - tatters(x, z) < 0.8 ? -0.12 : 0));
  },
});

const thigh = (s) => ({
  K: 1.6, box: [-6.6, 6.6, -9.4, 5, -6.4, 7], blend: 1.2, core: HIDE[0], skin: 1.2,
  shapes: [loft('hide', 'y', [[-8.6, 0, 0, 3.8, 4, 3.8], [-5, s * 0.2, 0.4, 4.7, 5.2, 4.6], [0, s * 0.2, 0, 5.2, 5.4, 5.4], [3.4, 0, 0, 4, 4, 4.2]])],
  paint: (q) => hideC(q, 0.34 + 0.4 * ramp01(1, -4, q.z), 0),
});
/** Below the knee it is all hair, down to the hoof. */
const shin = () => ({
  K: 1.66, box: [-7, 7, -9.2, 4.4, -7.4, 7.4], blend: 1, shell: 0.1, core: KERATIN[0], skin: 1.1,
  shapes: [
    loft('hide', 'y', [[-7.4, 0, 0, 3, 3.1, 3.2], [-3, 0, 0, 3.7, 3.8, 4], [0.6, 0, 0.2, 4.2, 4.4, 4.2], [2.6, 0, 0.2, 3.4, 3.6, 3.4]]), ell('hide', [0, 0.8, 2.8], [2.9, 2.5, 2.4]),
    ...[-1.9, -0.9, 0, 0.9, 1.9, 2.8, -2.8].map((a, i) => path('hair', [[sin(a) * 3.2, -2.4 - (i % 3) * 0.6, cos(a) * 3.3], [sin(a) * 4.2, -4.9, cos(a) * 4.1], [sin(a) * 4.3, -5.9 + (i % 2) * 0.7, cos(a) * 4.5]], 1.7, 0.35, { hard: true })),
  ],
  paint: (q) => (q.tag === 'hair' ? hairC(q, q.x * 0.9 + q.z * 0.7) : hideC(q, 0.3 + 0.5 * ramp01(-1, -4, q.y), 0.03)),
});
const foot = (s) => ({
  K: 1.75, box: [-5.6, 5.6, -3.2, 3, -5.2, 8], blend: 0.4, core: KERATIN[0], skin: 1,
  shapes: [
    ell('hair', [0, 0.6, -0.2], [3.7, 2.4, 3.7]),
    // Two broad toes of black horn, spread by what stands on them, and the spurs behind.
    ...[-1, 1].map((k) => loft('hoof', 'y', [[-3.1, k * 2.45, 1.6, 2.35, 5, 3.8], [-1.4, k * 2.2, 1.2, 2.1, 4.4, 3.6], [0.8, k * 1.7, 0.6, 1.6, 2.8, 2.8]], { hard: true })), ...[-1, 1].map((k) => horn('spur', [k * 1.9, -0.4, -3.2], [k * 0.3, -0.5, -1], 2.4, 0.8)),
  ].map((o) => cut(o, (x, y) => -2.85 - y)),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hair' ? hairC(q, q.x + q.z * 0.7 * s) : q.tag === 'spur' ? keratinC(q, 0, 0.1, 0.6) : toneAt(KERATIN, clamp01(lit(q, 0.02, { top: 0.3 }) - (((q.y + 9) * 0.8) % 1 < 0.28 ? 0.1 : 0) + (q.y < -2.5 ? 0.14 : 0)))),
});

/* ------------------------------------------------------------ arms ------------------------------------------------------------ */

const ARM = loft('hide', 'y', [[-11.4, 0, 0, 3.7, 3.8, 3.7], [-6, 0, 0.2, 4.6, 5, 4.6], [-1, 0, 0, 5, 5.2, 5.2], [3, 0, 0, 4.2, 4.2, 4.4]]);
/** Over its right shoulder, the strap of a hinge as broad as a man, with the bolts still in it. */
const strapped = (x, y, z) => max(ARM.d(x, y, z) - 1.1 - bolt(z, y + 1.4, 2.9, 0.72) * (x > 0 ? 1 : 0) - bolt(z, y - 2.6, 2.9, 0.72) * (x > 0 ? 1 : 0), -x + 0.6 - y * 0.24, abs(y - 0.8) - 3.9);
const arm = (s) => ({
  K: 1.6, box: [-7, 7, -12.6, 6, -7, 7], blend: 1.2, shell: 0.1, core: HIDE[0], skin: 1.2,
  shapes: [ARM, ell('hide', [s * 0.8, 0.6, 0], [4.9, 5, 5.2]), ...(s > 0 ? [{ tag: 'iron', hard: true, d: strapped }] : [])],
  paint(q) {
    if (q.tag === 'iron') return q.d > 0 ? 0 : isBolt(q.z, q.y + 1.4, 2.9, 0.72) || isBolt(q.z, q.y - 2.6, 2.9, 0.72) ? gateC(q, 0.34, 1) : gateC(q, abs(q.y - 0.8) > 3.2 ? 0.24 : 0.06, 0.64);
    return hideC(q, 0.4 + 0.3 * ramp01(1, -4, q.z) - 0.3 * ramp01(-3, -8, q.y) * ramp01(-1, 2, q.z), 0.02, { scars: 1.2 });
  },
});
const FORE = loft('hide', 'y', [[-12, 0, 0, 2.7, 2.9, 2.8], [-9, 0, 0, 3.7, 3.9, 3.8], [-4.4, 0, 0, 5.3, 5.5, 5.3], [-0.6, 0, 0, 4.6, 4.8, 4.8], [1.8, 0, 0, 3.6, 3.8, 3.8]]);
const BANDS = [-2.6, -5.6, -8.6];
const plate = (y0) => (x, y, z) => max(FORE.d(x, y, z) - 1 - 0.34 * ramp01(1.2, -1.2, y - y0) - bolt(atan2(x, z) * 5, y - y0 + 0.5, 2.62, 0.56), abs(y - y0) - 1.32);
const fore = (s) => ({
  K: 1.62, box: [-7.6, 7.6, -13.4, 5.6, -10.4, 7.6], blend: 1, shell: 0.1, core: HIDE[0], skin: 1.2,
  shapes: [
    FORE, ell('hide', [0, 0.4, -0.6], [4.9, 4.6, 5]), path('hide', [[0, 0.6, -2.6], [0, 0.4, -4]], 2.6, 2), horn('spur', [0, 0.4, -4.6], [0, 0.34, -1], 5, 1.5, [0, 1.2, 0]), horn('spur', [s * 1.6, -2.4, -4.4], [s * 0.3, 0.2, -1], 3.4, 1, [0, 0.8, 0]),
    // The arm it has no cleaver in goes first, and is plated to the wrist; round the other is a turn of the chain it was led by.
    ...(s < 0 ? BANDS.map((y0) => ({ tag: 'iron', hard: true, y0, d: plate(y0) })) : [-9.2, -10.6].map((y0, k) => ({ tag: 'chain', hard: true, y0, k, d: (x, y, z) => { const a = atan2(x, z) * 3.8 + k; const u = abs(((a / 1.7 + 9) % 1) - 0.5) * 1.7; const w = y - y0 - x * 0.1; return max(FORE.d(x, y, z) - 1, abs(w) - 0.9, 0.35 - hypot(u * 0.9, w)); } }))),
  ],
  paint(q) {
    if (q.tag === 'iron') return q.d > 0 ? 0 : isBolt(atan2(q.x, q.z) * 5, q.y - q.shape.y0 + 0.5, 2.62, 0.56) ? gateC(q, 0.32, 1) : gateC(q, q.y - q.shape.y0 < -0.8 ? 0.26 : 0.04, 0.66);
    if (q.tag === 'chain') return gateC(q, 0.2, 0.8);
    if (q.tag === 'spur') return keratinC(q, 5, 0.12, 0.92);
    return hideC(q, 0.2 + 0.62 * ramp01(-6, -11, q.y) + 0.24 * ramp01(0, -4, q.z), 0.02);
  },
});
const HAND = 2.25;
/** The right is shut on the cleaver; the left is three claws and a thumb. */
const CLAWS = [[-2.6, 0.3], [0, 0], [2.6, 0.3]];
const claw = () => ({
  K: 1.75, box: [-6.4, 6.8, -11.4, 4, -6, 7.4], blend: 0.8, core: KERATIN[0], skin: 1,
  shapes: [
    path('hide', [[0, 2.6, 0], [0, 0, 0]], 2.7, 2.9), slab('hide', [0, -1.6, 0], [1.9, 2.7, 3.7], 1.1, { hard: false }),
    ...CLAWS.flatMap(([z, up]) => [path('finger', [[0, -3.2, z], [-0.4, -5.4 + up, z * 1.18], [0.5, -7.2 + up, z * 1.24]], 1.35, 1.1), path('claw', [[0.5, -7 + up, z * 1.24], [1.5, -8.3 + up, z * 1.26], [2.9, -9.2 + up, z * 1.28]], 1.05, 0.2, { hard: true })]),
    path('finger', [[0.4, -0.6, 2.8], [1.4, -2.6, 4.4]], 1.4, 1.15), path('claw', [[1.4, -2.4, 4.4], [2.4, -4.2, 5.2], [3.8, -5.6, 5.2]], 1, 0.2, { hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'claw' ? keratinC(q, 0, 0.1, 1) : q.nx > 0.6 && q.y < 0 ? toneAt(RAW, lit(q, -0.12)) : hideC(q, 0.8, 0.04)),
});
const hand = (s) => (s < 0 ? claw() : { K: 1.75, box: [-5.6, 5.6, -8.6, 5, -5.4, 5.8], blend: 0.5, core: KERATIN[0], shapes: fist(1, HAND), paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' && q.shape.along(q.x, q.y, q.z) > 0.86 ? KERATIN[1] : hideC(q, 0.8, q.crease > 0.5 ? -0.2 : 0.06)) });

/* ------------------------------------------------------------ the cleaver ------------------------------------------------------------ */

/** A leaf of the gate: from its hinges (`BACK`, behind) to the side that has been ground (`EDGE`, before), and from its heel up to where it broke. */
const [HEEL, TOP] = [6.4, 33.4];
const BACK = -4.6;
const EDGE = 8.6;
/** Out of true where it has met something harder. */
const NICKS = [[11.6, 1.1, 0.9], [16.4, 0.8, 0.6], [20.8, 1.5, 1.3], [27, 0.9, 0.7], [30.2, 1.2, 0.8]];
const edgeAt = (y) => EDGE - 4.8 * ramp01(HEEL + 2.6, HEEL - 0.6, y) ** 2 + 0.5 * sin(y * 0.16) - max(0, ...NICKS.map(([at, w, deep]) => deep * (1 - ((y - at) / w) ** 2)));
const breakAt = (z) => TOP - 0.3 * (z - 2) - 1.5 * vnoise(z * 0.55, 2, 0, 641) + 0.9 * (z > 4 ? 1 : 0);
const STRAPS = [12.4, 26.4];
export const RING_AT = [1.9, 21.6, 1.4];
const KEY = (y, z) => min(hypot(y - 16.4, z - 1.2) - 0.95, max(abs(z - 1.2) - 0.42 - (16.4 - y) * 0.12, abs(y - 15) - 1.3));
export const CLEAVER = { tip: TOP - 0.6, edge: [HEEL + 3, TOP - 1, EDGE], heel: HEEL, butt: -8.4 };
const cleaver = () => ({
  K: 1.85, box: [-3.4, 3.4, -9.4, 34.6, -7.8, 9.8], blend: 0.1, core: GATE[0], skin: 0.9,
  shapes: [
    { tag: 'leaf', hard: true, d: (x, y, z) => { const e = edgeAt(y) - z; return max(abs(x) - 0.28 - 0.82 * clamp01(e / 3.2), -e, BACK - z, HEEL - y, y - breakAt(z), 0.3 - KEY(y, z)); } },
    // The frame of it, the hinge straps right across with their bolts, and what is left of the hinges.
    { tag: 'frame', hard: true, d: (x, y, z) => max(abs(x) - 1.55, abs(z - BACK - 0.8) - 0.9, HEEL - y, y - breakAt(z)) }, { tag: 'frame', hard: true, d: (x, y, z) => max(abs(x) - 1.45, abs(y - HEEL - 0.7) - 0.8, BACK - z, z - edgeAt(y) + 1.8) },
    ...STRAPS.map((y0) => ({ tag: 'strap', hard: true, y0, d: (x, y, z) => max(abs(x) - 1.42 - bolt(z, y - y0, 2.4, 0.56), abs(y - y0) - 1.25 * clamp01((6 - z) / 3 + 0.12) - 0.2, BACK - 0.6 - z, z - 5.6) })),
    ...STRAPS.map((y0) => path('hinge', [[0, y0 - 1.7, BACK - 1.2], [0, y0 + 1.7, BACK - 1.2]], 1.45, 1.45, { hard: true })),
    // The knocker is a face that has the ring in its teeth.
    ell('boss', [1.2, RING_AT[1], RING_AT[2]], [1.3, 1.9, 1.7], { hard: true }), ...[-1, 1].map((k) => path('boss', [[1.5, RING_AT[1] + 1.2, RING_AT[2] + k * 1], [2, RING_AT[1] + 2.6, RING_AT[2] + k * 2]], 0.55, 0.2, { hard: true })),
    // A bar of it is the haft, bound in hide.
    slab('bar', [0, 0.2, 0], [1.15, 7.4, 1.15], 0.35), path('wrap', [[0, -5.6, 0], [0, 4.6, 0]], 1.5, 1.5, { hard: true }), slab('frame', [0, HEEL - 0.9, 0], [1.7, 0.8, 2.2], 0.3), hoop('ring', [0, -8, 0], 1.15, 0.42, 'x'),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'leaf') {
      if (KEY(y, z) < 0.75) return abs(x) < 0.4 ? BLOOD : GATE[4];
      const e = edgeAt(y) - z;
      // Ground bright, and stained behind the edge.
      if (e < 0.9) return GATE[6];
      if (e < 2.3) return toneAt(GATE, 0.72 + (vnoise(y * 2.2, z * 0.4, 0, 642) - 0.5) * 0.3);
      if (e < 4.4 + 1.6 * vnoise(y * 0.6, 3, 0, 643)) return HIDE[vnoise(y * 0.7, z * 0.7, 0, 644) > 0.5 ? 1 : 0];
      if (y > breakAt(z) - 0.8) return GATE[5];
      return gateC(q, abs(((z + 20) / 2.1) % 1 - 0.5) < 0.07 ? -0.24 : 0, 0.66);
    }
    if (tag === 'strap') return isBolt(z, y - q.shape.y0, 2.4, 0.56) ? gateC(q, 0.36, 1) : gateC(q, 0.14, 0.72);
    if (tag === 'boss') return hypot(y - RING_AT[1] - 0.3, abs(z - RING_AT[2]) - 0.7) < 0.42 && x > 1.6 ? FIRE : gateC(q, 0.26, 1);
    if (tag === 'wrap') return toneAt(LEATHER, lit(q, 0.06) - (((y + z * 0.3 + 40) / 1.3) % 1 < 0.26 ? 0.24 : 0));
    return gateC(q, tag === 'hinge' ? 0.2 : 0.12, 0.7);
  },
});
/** The knocker's ring, hung from its teeth. */
const ring = () => ({ K: 2.1, box: [-1, 1.2, -5.4, 1, -3.2, 3.2], blend: 0.1, core: GATE[0], shapes: [hoop('ring', [0, -2.3, 0], 2.3, 0.52, 'x')], paint: (q) => gateC(q, 0.26, 1) });

/** Where the pieces that are its own hang. */
export const RAVAGER_AT = { jaw: JAW, gob: GOB_AT, quills: QUILLS_AT, ring: RING_AT, snack: [2.4, -6.4, 0] };
const PIECES = {
  chest, gob, quills, head, jaw, hips, skirts, cleaver, ring, snack, tongue0: tongue(0), tongue1: tongue(1), tongue2: tongue(2), tongue3: tongue(3), tongue4: tongue(4), arm, fore, hand, thigh, shin, foot,
};
let form = null;
export function ravagerForm() {
  return (form ||= joinCinder(PIECES, ['chest', 'gob', 'quills', 'head', 'jaw', 'hips', 'skirts', 'cleaver', 'ring', 'snack', ...TONGUE.lengths.map((_, i) => `tongue${i}`)], ['arm', 'fore', 'thigh', 'shin', 'foot', 'hand']));
}
export { PIT_U };
