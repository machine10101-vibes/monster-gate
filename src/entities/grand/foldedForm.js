import { carveForm, clamp01, ell, joinForms, toneAt, vnoise } from '../giantForm.js';
import { cut, fist, lit } from '../manForm.js';
import { BLANK, GILT, INK, PAPER, PENCIL, WAX, flip, folded, gilt, leather, mirrored, printed, sheetC, wax, written, zig } from './foldPaint.js';

/**
 * Sir Crease, folded in pieces. He is one sheet of paper: every part of him has flat faces, and there is a line of gilt wherever two of them meet. What is printed on the
 * sheet runs over him any way up. His middle is pleated like a bellows, for he has to bend somewhere; his helm is six folds and a beak; the red is the back of the page,
 * where a corner of it has been turned. One unit is FOLD_U metres; +z is the way he faces. (How he goes about it: src/entities/grand/foldedknight.js.)
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const FOLD_U = 0.04;
export const FOLD_BONES = { hip: 26, waist: 1.2, neck: [0, 15, 0.2], shoulder: [7.9, 12.4, -0.2], arm: 9, grip: 10.4, wrist: 8.8, leg: [3.3, 0, 0], thigh: 12, shin: 11.4, sole: 2.6 };
const H = { hard: true };
const PLAIN = { print: 0, gold: 0 };
const RED = { ramp: WAX, print: 0, more: 0.02, gold: 0 };
/** A corner of the sheet turned back on itself: three points of it, and how thick. */
const corner = (tag, a, b, c, t = 0.34) => { const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]; const l = hypot(...n) || 1; const o = n.map((v) => (v / l) * t); return folded(tag, [a, b, c].flatMap((p) => [p.map((v, i) => v + o[i]), p.map((v, i) => v - o[i])])); };

/* ------------------------------ what is under the plate, which is more of it ------------------------------ */

/** Four folds of a bellows, in and out. */
const BELLOWS = [-2.2, 0, 2.2, 4.4, 6.4];
const bellows = { tag: 'pleat', hard: true, d: (x, y, z) => { const k = zig((y + 2.2) / 2.2); return max((abs(x) / (4.1 + 0.9 * k + 0.12 * y) + abs(z - 0.2) / (3.1 + 0.9 * k) - 1) * 2.6, BELLOWS[0] - y, y - BELLOWS[4]); } };
const PROW = folded('plate', mirrored([[0, 3.6, 3.6], [0, 8.4, 4.4], [0, 13.6, 1.9], [3.4, 15, 0.2], [8.6, 11.6, 0.1], [5.2, 4.2, 0], [0, 14.8, -1.9], [0, 9, -2.6], [0, 4, -2.1]]));
const SEAL = [0, 13, 2.8];
const chest = () => ({
  K: 2.5, box: [-9.4, 9.4, -3, 17.4, -6.4, 7], blend: 0.3, core: PAPER[1],
  shapes: [
    bellows, PROW,
    // The two flaps of it that come over his shoulders and are tucked in under one another, as the back of a letter is.
    corner('flap', [-8.2, 13.2, 0.9], [7.4, 13.4, 0.9], [-0.6, 5.2, 4.7], 0.3), corner('back', [8.2, 13, -1], [-8.2, 13, -1], [0, 3.4, -3.7], 0.3),
    // A standing collar: a corner to each side, with the red of its back showing.
    ...[-1, 1].map((s) => corner('collar', [s * 1, 13.6, 2.9], [s * 4.4, 14, -0.6], [s * 4.7, 17, 1.9], 0.34)), ...[-1, 1].map((s) => corner('collar', [s * 1, 13.9, -2.6], [s * 4.4, 14, 0.4], [s * 3.4, 16.9, -3.3], 0.34)),
    { ...ell('seal', SEAL, [2.3, 2.3, 0.9], { hard: true, rot: [-0.35, 0, 0] }) }, ell('seal', [1.1, 11.3, 3.5], [0.8, 1.1, 0.5], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'seal') { const r = hypot(x, y - SEAL[1]); return r > 1.45 && r < 1.8 ? WAX[1] : r < 1.45 && (abs(abs(x) - 0.55) < 0.24 || abs(y - SEAL[1] - 0.1) < 0.24) ? WAX[1] : wax(q, 0.05); }
    if (tag === 'pleat') return zig((y + 2.2) / 2.2) > 0.86 ? gilt(q, 0.06) : toneAt(PAPER, 0.42 + q.ny * 0.34 + q.nx * 0.12 + 0.1 * q.nz - 0.2 * clamp01(0.3 - zig((y + 2.2) / 2.2)));
    if (tag === 'collar') return q.nz * (z > 0 ? 1 : -1) > 0.2 ? sheetC(q, { ...PLAIN }) : sheetC(q, RED);
    if (tag === 'flap') return sheetC(q, { seed: 3, gold: 0.3, print: 1.1 });
    if (tag === 'back') return sheetC(q, { seed: 5, gold: 0.3, print: 1.1 });
    return sheetC(q, { seed: 1, print: 0.9 });
  },
});
const LOIN = folded('plate', mirrored([[0, 2.4, 3.2], [4.4, 1.8, 0], [0, 2.4, -2.8], [5.2, -2.4, 0], [0, -3, 3.9], [0, -3, -3.4], [0, -6.2, 1.2]]));
const hips = () => ({
  K: 2.3, box: [-6.6, 6.6, -7, 3.4, -5, 6.6], blend: 0.3, core: PAPER[1],
  shapes: [
    LOIN, { tag: 'belt', hard: true, d: (x, y, z) => max((abs(x) / 5.9 + abs(z - 0.1) / 4.6 - 1) * 3.2, abs(y - 0.9) - 0.95) },
    // His scabbard would be there. He has only a paper clip.
    ell('clasp', [0, 0.9, 4.6], [1.6, 1.3, 0.7], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'belt') return abs(q.y - 0.9) > 0.62 ? gilt(q) : toneAt(WAX, lit(q, 0.04));
    if (q.tag === 'clasp') return hypot(q.x, q.y - 0.9) < 0.7 ? WAX[3] : gilt(q, 0.14);
    return sheetC(q, { seed: 2, print: 0 });
  },
});
/** Strips of it cut from the one hem, each creased down its middle and cut to a point. */
const STRIPS = 11;
const hemAt = (x, z) => { const k = zig((atan2(x, z) / (2 * PI)) * STRIPS + 0.5); return -7.2 - 3.9 * (1 - k) + 1.5 * (abs(atan2(x, z)) < 0.3); };
const skirts = () => ({
  K: 2.2, box: [-11, 11, -11.6, 1.2, -9, 9], blend: 0.2, core: PAPER[1],
  shapes: [{ tag: 'strip', hard: true, d: (x, y, z) => { const t = clamp01(-y / 11); const k = zig((atan2(x, z) / (2 * PI)) * STRIPS + 0.5); const r = hypot(x / (5.2 + 4.4 * t), z / (3.9 + 3 * t)); return max(abs((r - 1) * (4.6 + 4 * t) - 1.1 * (1 - k) * (0.3 + t)) - 0.36, hemAt(x, z) - y, y - 0.9); } }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const a = (atan2(x, z) / (2 * PI)) * STRIPS + 0.5;
    const k = zig(a);
    const i = floor(a);
    if (y - hemAt(x, z) < 0.62 || k < 0.09) return gilt(q, 0.02);
    if (x * q.nx + z * q.nz < 0) return toneAt(WAX, 0.3 + 0.2 * k);
    if (k > 0.93) return PAPER[1];
    if (k > 0.24 && k < 0.84 && y < -1.6 && printed((a - i - 0.5) * 9, y, i + 40, 1.6, 4)) return INK[2];
    return toneAt(PAPER, 0.58 + ((a - i) > 0.5 ? 0.1 : -0.13) + 0.1 * y / 11 + (vnoise(x * 0.3, y * 0.3, z * 0.3, 631) - 0.5) * 0.1);
  },
});

/* ------------------------------ his helm ------------------------------ */

const HELM = folded('helm', mirrored([[0, 11.4, -1.6], [0, 9.8, 3.2], [3.7, 7.8, -1.9], [3.9, 2.2, -1.5], [0, 3.1, 8.2], [0, -0.9, 3.6], [2.6, -0.9, -0.6], [0, 8.4, -4.7], [0, 0.4, -4]]));
/** The slit, ruled from the ridge of the beak back to the corner of it. */
const slit = (x, y, z) => abs(y - 6.3 - 0.24 * abs(x)) < 0.42 && z > -0.9 && abs(x) > 0.3;
const head = () => ({
  K: 2.8, box: [-5.4, 5.4, -3, 12.4, -6, 9.2], blend: 0.3, core: INK[0],
  shapes: [
    folded('neck', mirrored([[1.9, -3, 0], [0, -3, 1.8], [0, -3, -1.8], [1.9, 1, 0], [0, 1, 1.8], [0, 1, -1.8]])), HELM,
    // A corner folded up at each cheek.
    ...[-1, 1].map((s) => corner('cheek', [s * 2.2, 0.4, 3.9], [s * 4.3, 3.4, -1.4], [s * 4.9, 7.8, -3.4], 0.34)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'neck') return sheetC(q, { ...PLAIN, more: -0.2 });
    if (tag === 'cheek') return q.nx * x > 0 ? sheetC(q, { ...PLAIN, more: 0.05 }) : sheetC(q, RED);
    if (slit(x, y, z)) return INK[0];
    if (slit(x, y - 0.7, z) || slit(x, y + 0.7, z)) return GILT[3];
    // Holes to breathe by, pricked with a pin.
    if (z > 3 && y < 3.6 && y > 0.7 && abs(x) > 0.7) { const [u, v] = [(z + y * 0.5) / 1.35, y / 1.2]; if (hypot(u - floor(u) - 0.5, v - floor(v) - 0.5) < 0.24) return INK[1]; }
    return sheetC(q, { seed: 4, print: z < 1 ? 1 : 0, gold: 0.26 });
  },
});
/** One strip, curled over a knife: up and over, and round and in. */
const curl = (r, turns, up) => { const at = [[0, 0]]; for (let i = 1; i <= 6; i++) at.push([-0.5 * (i / 6) ** 2 * up * 0.3, (up * i) / 6]); const [a, b] = at[6]; for (let i = 1; i <= 22; i++) { const t = i / 22, w = t * turns * PI * 2, R = r * (1 - 0.62 * t); at.push([a - r + R * cos(w), b + R * sin(w)]); } return at; };
const ribbon = (tag, pts, wide, x0, lean) => ({
  tag, hard: true, pts,
  d(x, y, z) {
    let best = 1e9;
    for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]]; const [vz, vy] = [b[0] - a[0], b[1] - a[1]]; const k = clamp01(((z - a[0]) * vz + (y - a[1]) * vy) / (vz * vz + vy * vy || 1e-6)); const e = hypot(z - a[0] - vz * k, y - a[1] - vy * k); if (e < best) best = e; }
    return max(best - 0.36, abs(x - x0 - lean * y) - wide);
  },
});
const plume = () => ({
  K: 2.5, box: [-5.4, 5.4, -1, 17, -13.4, 3], blend: 0.1, core: PAPER[2],
  shapes: [ribbon('strip', curl(4.2, 1.35, 9.4), 1.35, 0, 0), ribbon('strip', curl(3.3, 1.25, 7), 1, -1.5, -0.14), ribbon('strip', curl(3.3, 1.25, 7), 1, 1.5, 0.14)],
  paint(q) { if (q.d > 0) return 0; const inner = (q.z + 4) * q.nz + (q.y - 8) * q.ny < 0; return inner || q.y < 0.6 ? toneAt(WAX, 0.5 + q.ny * 0.25 + q.nz * 0.1) : toneAt(PAPER, 0.5 + q.ny * 0.3 + q.nx * 0.1); },
});

/* ------------------------------ arms and legs: tubes of it, creased ------------------------------ */

/** A tube with four or six creases, from `a` (half as wide, half as deep, at the top) to `b`. */
const tube = (tag, y0, [w0, f0, k0], y1, [w1, f1, k1]) => folded(tag, mirrored([[w0, y0, 0], [0, y0, f0], [0, y0, -k0], [w1, y1, 0], [0, y1, f1], [0, y1, -k1]]));
const arm = (s) => ({
  K: 2.5, box: s > 0 ? [-3, 8.6, -10.4, 5.4, -4.6, 4.6] : [-8.6, 3, -10.4, 5.4, -4.6, 4.6], blend: 0.3, core: PAPER[1],
  shapes: [
    tube('tube', 1.4, [2, 2.2, 2.2], -9.6, [1.5, 1.7, 1.6]),
    // Three leaves over the shoulder, one under another, and each with a corner turned.
    folded('leaf', flip([[-1.4, 2.8, 0], [1.6, 4.6, 0.9], [1.6, 4.6, -1], [7.4, 4.4, -0.2], [4.6, -0.8, 2.5], [4.6, -0.8, -2.6], [0.2, -0.4, 2.7], [0.2, -0.4, -2.6], [4.8, -1.6, 0]], s)),
    folded('leaf', flip([[0.4, 0, 2.9], [0.4, 0, -2.9], [5.4, 0.2, 0], [4.9, -3.4, 2.4], [4.9, -3.4, -2.6], [0.6, -3.2, 2.9], [0.6, -3.2, -2.8], [5.4, -4.2, 0]], s)),
    folded('leaf', flip([[0.5, -3, 2.5], [0.5, -3, -2.5], [4, -3, 0], [3.8, -6, 1.9], [3.8, -6, -2], [0.6, -5.8, 2.4], [0.6, -5.8, -2.3], [4.2, -6.8, 0]], s)),
    corner('turned', [s * 4.8, 1, 3], [s * 7.8, 5.2, 0], [s * 3.4, 3.8, 3], 0.32),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'turned' ? sheetC(q, RED) : q.tag === 'tube' ? sheetC(q, { ...PLAIN, more: -0.1 }) : sheetC(q, { seed: 6 + s, print: 0.8, pitch: 1.5 })),
});
/** What was written about him in pencil, where only he would see it. */
const NOTE = ['KIND'];
const fore = (s) => ({
  K: 2.5, box: [-4.2, 4.2, -10, 3.2, -5, 4], blend: 0.3, core: PAPER[1],
  shapes: [
    tube('tube', 1.6, [1.6, 1.7, 1.8], -9.4, [1.2, 1.2, 1.2]), folded('cuff', mirrored([[1.7, -0.8, 1.2], [1.7, -0.8, -1.4], [3, -8.4, 1.5], [3, -8.4, -1.7], [0, -8.9, 3], [0, -8.9, -2.9], [0, -0.4, 2.1], [0, -0.4, -2.2]])),
    corner('elbow', [s * 1, 2.4, 1.2], [s * 1, -2.2, 1.2], [s * 3.9, 0.8, -3.9], 0.5),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'tube') return sheetC(q, { ...PLAIN, more: -0.1 });
    if (q.tag === 'elbow') return sheetC(q, { ...PLAIN, gold: 0.28 });
    // The inside of the left one.
    if (s < 0 && q.nx > 0.5) return written(NOTE, q.y + 4.7, 1.1 - q.z, 0.44) ? PENCIL : q.shape.at(q.x, q.y, q.z).edge < 0.3 ? gilt(q) : toneAt(PAPER, 0.66);
    return sheetC(q, { seed: 9 + s, print: 0.8, pitch: 1.5, wide: 3 });
  },
});
const hand = (s) => ({ K: 2.3, box: [-2.8, 2.8, -2.4, 2.9, -2.6, 2.6], blend: 0.3, core: PAPER[0], shapes: [...fist(s, 1.1), folded('back', flip([[0.5, 2.2, 1.6], [0.5, 2.2, -1.6], [2.1, 0.6, 1.4], [2.1, 0.6, -1.4], [1.2, -1, 1.5], [1.2, -1, -1.5], [0.2, 0.6, 0]], s))], paint: (q) => (q.d > 0 ? 0 : q.tag === 'back' ? sheetC(q, { ...PLAIN }) : toneAt(PAPER, lit(q, -0.1, { base: 0.5, top: 0.26, fold: 0.5, mottle: 0.04 }))) });
const thigh = () => ({ K: 2.3, box: [-4, 4, -13.2, 2.8, -4.4, 4.4], blend: 0.3, core: PAPER[1], shapes: [tube('tube', 2, [2.9, 3, 3.1], -12.6, [1.9, 2.1, 2]), folded('cuisse', mirrored([[3.1, -1.6, -0.4], [0, -1, 3.7], [2.6, -11, -0.2], [0, -11.8, 3.1], [0, -6, -1]]))], paint: (q) => (q.d > 0 ? 0 : sheetC(q, { seed: q.tag === 'tube' ? 12 : 13, print: q.tag === 'tube' ? 0 : 0.9, more: q.tag === 'tube' ? -0.08 : 0 })) });
const shin = () => ({
  K: 2.4, box: [-4.2, 4.2, -12.4, 4, -4.6, 5], blend: 0.3, core: PAPER[1],
  shapes: [
    tube('tube', 1.4, [1.8, 1.9, 1.9], -11.6, [1.3, 1.3, 1.5]), folded('greave', mirrored([[2.3, -1.6, -0.3], [0, -1, 2.9], [0, -4, -3.3], [2.5, -4.4, -0.7], [1.7, -10.8, -0.2], [0, -11, 2], [0, -10.6, -2]])),
    // The knee, folded to a point, with a wing to it.
    folded('knee', mirrored([[0, 3.2, 1.5], [0, -2.8, 2], [2.5, 0.4, 0.7], [0, 0.4, 4.5], [0, 0.4, 0]])), ...[-1, 1].map((s) => corner('wing', [s * 1.4, 1.8, 1], [s * 1.4, -1.6, 1], [s * 3.7, 1.4, -1.9], 0.32)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'greave' ? sheetC(q, { seed: 15, print: 0.8, pitch: 1.5 }) : sheetC(q, { ...PLAIN, gold: 0.28, more: q.tag === 'tube' ? -0.1 : 0.04 })),
});
const foot = () => ({
  K: 2.4, box: [-3.2, 3.2, -2.7, 2.2, -4.2, 8.4], blend: 0.3, core: PAPER[1],
  shapes: [folded('foot', mirrored([[1.2, 1.4, -1], [0, 1.6, 1.1], [1.9, -2.6, -2.4], [2.3, -2.6, 1.8], [0, -2.6, 7.9], [0, -0.3, 4.2], [0, -2.6, -3]])), cut(folded('lap', mirrored([[2.2, -1.8, 0.4], [0, 1, 2.1], [2.5, -2.4, 2.2], [0, -1.2, 5.4], [0, -1, 0]])), (x, y) => -2.5 - y)],
  paint: (q) => (q.d > 0 ? 0 : q.y < -2 ? BLANK[1] : sheetC(q, { ...PLAIN, gold: 0.24, more: q.tag === 'lap' ? 0.05 : -0.05 })),
});

/* ------------------------------ his sword: a page and a half, folded eleven times ------------------------------ */

/** By where his fist is on it. */
export const SWORD = { tip: 37, guard: 3.2, butt: -5.4 };
const BLADE = folded('blade', [[0, SWORD.tip, 0], [0, 3, 2.5], [0, 3, -2.5], [0.85, 3, 0], [-0.85, 3, 0], [0, 31, 1.9], [0, 31, -1.9], [0.6, 31, 0], [-0.6, 31, 0]]);
const sword = () => ({
  K: 2.5, box: [-2.2, 2.2, SWORD.butt - 0.6, SWORD.tip + 0.6, -7, 7], blend: 0.2, core: PAPER[2],
  shapes: [
    BLADE,
    // The guard is a paper boat.
    folded('guard', [[0, 1.6, 0.6], [0, 1.6, -0.6], [1.2, 2.6, 0], [-1.2, 2.6, 0], [0, 4.6, 6.4], [0, 4.6, -6.4], [0.9, 3.6, 0], [-0.9, 3.6, 0], [0, 2.4, 4.4], [0, 2.4, -4.4]]),
    folded('grip', mirrored([[0.9, 2.4, 0], [0, 2.4, 1.1], [0, 2.4, -1.1], [0.9, -4, 0], [0, -4, 1.1], [0, -4, -1.1]])), folded('knob', mirrored([[1.3, -4.5, 0], [0, -4.5, 1.7], [0, -4.5, -1.7], [0, -3.4, 0], [0, SWORD.butt, 0]])),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'grip') return zig((y + z * 0.5) / 1.5) < 0.3 ? GILT[3] : leather(q, 0.1);
    if (tag === 'knob') return wax(q);
    if (tag === 'guard') return sheetC(q, { ...PLAIN, gold: 0.28 });
    // Along the flat of it, one line of writing, and the point is dipped in ink.
    if (abs(z) > (y > 31 ? 1.9 * (SWORD.tip - y) / 6 : 2.5 - (y - 3) * 0.0214) - 0.5) return gilt(q, 0.12);
    if (abs(x) > 0.1 && abs(z) < 0.95 && y > 6 && y < 30 && printed(z, y + 0.4, x > 0 ? 3 : 8, 0.98, 1)) return INK[2];
    return toneAt(PAPER, 0.6 + (z * q.nx > 0 ? 0.12 : -0.1) + (y > 30 ? 0.06 : 0));
  },
});

/* ------------------------------ what he can be instead ------------------------------ */

/** A dart, as anybody folds one: a keel to hold it by, and a wing either side that is hinged along the top of that. */
export const DART = { nose: 22, tail: -15, span: 15, keel: 5.4 };
const keel = () => ({
  K: 1.9, box: [-1.6, 1.6, -DART.keel - 0.6, 1, DART.tail - 0.6, DART.nose + 0.6], blend: 0.2, core: PAPER[2],
  shapes: [folded('keel', [[0, 0.3, DART.nose], [0.7, 0.3, DART.tail], [-0.7, 0.3, DART.tail], [0, -DART.keel, DART.tail], [0, -DART.keel + 0.6, 4], [0.35, 0.3, 8], [-0.35, 0.3, 8]]), ell('seal', [0, -1.9, -2], [1.1, 1.7, 1.7], H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'seal' ? wax(q) : q.y < -DART.keel + 0.9 + max(0, q.z - 4) * 0.3 || q.z < DART.tail + 0.6 ? gilt(q) : printed(q.z, q.y, 21, 1.5, 12) ? INK[2] : toneAt(PAPER, 0.44 + 0.2 * sin(q.z * 0.3) * 0.4)),
});
const wing = () => ({
  K: 1.7, box: [-0.6, DART.span + 0.6, -0.8, 1.6, DART.tail - 0.6, DART.nose + 0.6], blend: 0.2, core: PAPER[2],
  shapes: [folded('wing', [[0, 0.32, DART.nose], [0, -0.32, DART.nose], [0, 0.32, DART.tail], [0, -0.32, DART.tail], [DART.span, 0.9, DART.tail], [DART.span, 0.3, DART.tail]])],
  paint(q) {
    if (q.d > 0) return 0;
    const lead = (DART.nose - q.z) * (DART.span / (DART.nose - DART.tail)) - q.x;
    if (lead < 0.7 || q.z < DART.tail + 0.6 || (q.x < 0.4 && q.ny > 0)) return gilt(q, 0.06);
    if (q.ny < -0.3) return toneAt(WAX, 0.4);
    // The corners that were turned in first, and his visor.
    const inner = lead < 3.6;
    if (q.z > 8 && abs(lead - 1.9) < 0.44 && q.z < 15) return INK[0];
    return !inner && printed(q.z * 0.94 + q.x * 0.3, q.x, 23, 1.7, 16) ? INK[2] : toneAt(PAPER, inner ? 0.46 : 0.7 - q.x * 0.012);
  },
});
/** One sail of a windmill, out along x from the pin that it goes round on; and bent, to catch the air. */
export const SAIL = { from: 5, to: 69 };
const sail = () => ({
  K: 0.95, box: [0, SAIL.to + 2, -6, 8, -13, 13], blend: 0.2, core: PAPER[2],
  shapes: [folded('sail', [[4, 0.7, 0.6], [4, -0.7, 0.6], [SAIL.to, 0.8, 1], [SAIL.to, -0.5, 1], [34, -3.4, -11.4], [34, -4.6, -11.4], [60, -3.4, -11.4], [60, -4.6, -11.4]]), folded('back', [[4, 0.7, 0.6], [4, -0.7, 0.6], [SAIL.to, 0.8, 1], [SAIL.to, -0.5, 1], [26, 5, 9], [26, 3.9, 9]])],
  paint(q) {
    if (q.d > 0) return 0;
    const f = q.shape.at(q.x, q.y, q.z);
    if (f.edge < 1 && q.tag === 'sail') return GILT[3];
    if (q.tag === 'back') return f.edge < 1 ? WAX[2] : WAX[3 + (q.ny > 0)];
    return q.ny > 0 && printed(q.x - 46, q.z, 27, 3.4, 16) ? INK[2] : toneAt(PAPER, q.ny > 0 ? 0.6 - q.z * 0.014 : 0.34);
  },
});

/* ------------------------------ and what he was to begin with ------------------------------ */

/** The whole sheet, in nine, as a letter is folded: half as wide and as long is the middle of it; the two sides come out, and then the top and the foot, corners and all. */
export const SHEET = { x: 19, z: 21, side: 21, end: 19 };
const BACK = ['GIVE HIM', 'SOMETHING', 'TO DO'];
/** The creases that are left in it, whichever they are. */
const creased = (x, z) => min(abs(x + z * 0.9 - 4), abs(x - z * 0.9 + 6), abs(x - z * 0.34 - 17) + 0.1, abs(z + x * 0.24 + 15)) * 0.72;
const leafOf = (x0, x1, z0, z1, ox, oz, paint) => () => ({
  K: 1.4, box: [x0, x1, -0.2, 1.2, z0, z1], blend: 0.1, core: BLANK[3],
  shapes: [{ tag: 'sheet', hard: true, d: (x, y, z) => max(abs(y - 0.5) - 0.7, x0 - x, x - x1, z0 - z, z - z1) }],
  paint(q) {
    if (q.d > 0) return 0;
    const [x, z] = [q.x + ox, q.z + oz];
    if (q.y < 0.5) return toneAt(BLANK, 0.6);
    const own = paint(x, z);
    if (own) return own;
    const c = creased(x, z);
    if (c < 0.5) return GILT[2];
    const shade = 0.68 + (x + z * 0.9 > 4 ? 0.07 : -0.05) + (x - z * 0.9 > -6 ? 0.04 : -0.06);
    if (c > 1.3 && printed(x - floor((x + 44) / 29) * 29 + 29.5, z, floor((x + 44) / 29) + 51, 2.1, 11)) return INK[2];
    return toneAt(PAPER, shade);
  },
});
const { x: X, z: Z } = SHEET;
const middle = leafOf(-X, X, -Z, Z, 0, 0, (x, z) => { const near = abs(z) < 9.6; return !near ? 0 : written(BACK, x, -z - 7.4, 0.74) ? PENCIL : hypot(x / 17.6, z / 9.6) < 1 ? PAPER[4] : 0; });
/** A page of the floor: half of a round one, in three strips, each hinged on the one before it; and a bite out of it, where he stands. */
export const PAGE = { r: 35, hole: 3.6, at: [0, 11.6, 23.4, 35] };
const strip = (i) => () => {
  const [a, b] = [PAGE.at[i], PAGE.at[i + 1]];
  return {
    K: 2.4, box: [-PAGE.r - 0.6, PAGE.r + 0.6, -0.42, 0.42, 0, b - a + 0.1], blend: 0.1, core: BLANK[3],
    shapes: [{ tag: 'page', hard: true, d: (x, y, z) => max(abs(y) - 0.4, hypot(x, z + a) - PAGE.r, PAGE.hole - hypot(x, z + a)) }],
    paint(q) {
      if (q.d > 0) return 0;
      const [r, z] = [hypot(q.x, q.z + a), q.z + a];
      const over = q.y < 0;
      if (r > PAGE.r - 1.1 || (r < PAGE.r - 2.2 && r > PAGE.r - 2.9)) return over ? INK[2] : GILT[3];
      if (over) return toneAt(PAPER, 0.66);
      if (r > PAGE.r - 4) return PAPER[3];
      if (q.x < -14 && q.x > -24 && z > 10 && z < 20) return (floor(q.x / 1.4) + floor(z / 1.4)) % 2 ? WAX[3] : GILT[3];
      return printed(q.x, z, 61 + i, 2.3, 27) ? INK[2] : toneAt(PAPER, 0.58 + 0.14 * (1 - r / PAGE.r));
    },
  };
};
/** The corner that he turns down, and a slip that comes off the edge of his sword. */
export const TURN = 13;
const dog = () => ({ K: 1.6, box: [-TURN, TURN, -0.6, 1, -0.2, TURN + 0.2], blend: 0.1, core: BLANK[2], shapes: [{ tag: 'dog', hard: true, d: (x, y, z) => max(abs(y - 0.2) - 0.45, (abs(x) + z - TURN) * 0.7, -z) }], paint: (q) => (q.d > 0 ? 0 : (abs(q.x) + q.z - TURN) * 0.7 > -0.8 || q.z < 0.6 ? GILT[3] : q.y > 0.2 ? toneAt(WAX, 0.56) : printed(q.x, q.z, 71, 2, 9) ? INK[2] : toneAt(PAPER, 0.6)) });
const slip = () => ({
  K: 2.2, box: [-4.2, 4.2, -1.2, 2.6, -7.6, 7.6], blend: 0.1, core: PAPER[2],
  // Creased once down the middle, and pointed.
  shapes: [{ tag: 'slip', hard: true, d: (x, y, z) => max(abs(y + 0.4 - 0.55 * abs(x)) - 0.36, abs(x) - min(3.6, (7.2 - z) * 0.5), abs(z) - 7.2) }],
  paint(q) {
    if (q.d > 0) return 0;
    if (abs(q.x) < 0.34) return GILT[3];
    if (abs(q.x) < 3 && q.z < 3 && printed(q.z, abs(q.x) * 1.2, q.x > 0 ? 5 : 11, 1.2, 9)) return INK[2];
    return toneAt(PAPER, q.ny > 0 ? 0.74 : 0.5);
  },
});

let form = null;
export function foldedForm() {
  const twins = [['thigh', thigh], ['shin', shin], ['foot', foot]].map(([k, f]) => [`${k}R`, () => carveForm(f()), { twin: `${k}L` }]);
  return (form ||= joinForms([], FOLD_U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())], ['plume', () => carveForm(plume())],
    ['armR', () => carveForm(arm(1))], ['armL', () => carveForm(arm(-1))], ['foreR', () => carveForm(fore(1))], ['foreL', () => carveForm(fore(-1))], ['handR', () => carveForm(hand(1))], ['handL', () => carveForm(hand(-1))], ...twins,
    ['sword', () => carveForm(sword())], ['keel', () => carveForm(keel())], ['wingR', () => carveForm(wing()), { twin: 'wingL' }], ['sail', () => carveForm(sail())],
    ['sheet', () => carveForm(middle())], ['sheetR', () => carveForm(leafOf(0, SHEET.side, -Z, Z, X, 0, () => 0)()), { twin: 'sheetL' }], ['sheetF', () => carveForm(leafOf(-X, X, 0, SHEET.end, 0, Z, () => 0)())], ['sheetB', () => carveForm(leafOf(-X, X, -SHEET.end, 0, 0, -Z, () => 0)())],
    ['cornerFR', () => carveForm(leafOf(0, SHEET.side, 0, SHEET.end, X, Z, () => 0)()), { twin: 'cornerFL' }], ['cornerBR', () => carveForm(leafOf(0, SHEET.side, -SHEET.end, 0, X, -Z, () => 0)()), { twin: 'cornerBL' }],
  ]));
}
let bits = null;
/** What he brings into the hall with him, for a little while. */
export const foldedBits = () => (bits ||= joinForms([], FOLD_U, [...[0, 1, 2].map((i) => [`page${i}`, () => carveForm(strip(i)())]), ['dog', () => carveForm(dog())], ['slip', () => carveForm(slip())]]));
