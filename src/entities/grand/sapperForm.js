import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, loft, path, slab, vnoise } from '../giantForm.js';
import { around, cut, fist, foreArm, upperArm, worked } from '../manForm.js';
import { CORD, CREAM, GOB, HEAD, LEATHER, MOSS, PITCH, SCARLET, brass, copper, cord, ember, footC, girdle, glassEye, gob, gobEar, gobFace, gobFoot, gobJaw, gobSkull, goggle, iron, leather, nub, singed, suede, wood, wool } from './squibPaint.js';

/**
 * A Squibworks Sapper, carved in pieces over the kit's man with a goblin's bones: short legs, long arms, and a head as broad as his shoulders with
 * an ear out of either side of it. A copper bowl out of somebody's kitchen for a helmet, goggles that make his eyes three times what they are, an
 * apron that has stood too near things, a coil of fuse over his shoulder and a bundle of charges at his back; a short pick, and a stick with a
 * charge on the end of it that is always lit. (How he goes about it: src/entities/grand/mobs/squibsapper.js.)
 */
const { abs, atan2, cos, floor, hypot, max, sin } = Math;
export const SAP_U = 0.036;
const U = SAP_U;
export const SAP_BONES = { hip: 15.6, waist: 1.2, neck: [0, 11.1, 2.1], shoulder: [5.7, 8.6, 0.4], arm: 7.2, grip: 8.6, wrist: 8.6, leg: [2.9, 0, 0], thigh: 6.8, shin: 6, sole: 2.8 };
const H = { hard: true };

/* ------------------------------ his trunk ------------------------------ */

const TRUNK = loft('shirt', 'y', [[-2.4, 0, 0.2, 4.7, 3.9, 3.1], [0.6, 0, 0.5, 5.1, 4.8, 3.1], [3.6, 0, 0.4, 5.1, 4.6, 3.4], [6.6, 0, 0.1, 5.4, 3.9, 3.8], [9, 0, -0.1, 4.8, 3.1, 3.7], [11, 0, 0.5, 2.9, 2.4, 2.9], [12, 0, 0.9, 2.4, 2, 2.2]]);
/** The coil hangs from his left shoulder to his right hip, in three turns. */
const slung = (x, y) => x * 0.66 + (y - 4.4) * 0.75;
const bib = (x, y) => max(abs(x) - 3.7 + 0.12 * max(0, y - 3), y - 8.2, -3 - y);
const STICKS = [[-2.9, 0.1, 0.2], [-1.1, 0.8, 0.05], [0.8, 0.3, -0.08], [2.6, 1, -0.22]];
const chest = () => ({
  K: 2, box: [-8, 8, -3.4, 15.6, -10.4, 7.2], blend: 0.8, core: MOSS[0],
  shapes: [
    worked(TRUNK, (x, y, z) => 0.16 * sin(y * 1.7 + x * 0.6 + z * 0.4)), ell('shirt', [5.2, 8.9, 0], [1.9, 1.7, 2.2]), ell('shirt', [-5.2, 8.9, 0], [1.9, 1.7, 2.2]),
    path('skin', [[0, 9.4, 0.4], [0, 13, 1.8]], 2.3, 2), hoop('collar', [0, 11, 0.8], 2.7, 0.7, 'y', { h: 0.8, hard: true }),
    cut({ ...TRUNK, tag: 'apron', hard: true, d: (x, y, z) => abs(TRUNK.d(x, y, z) - 0.42) - 0.34 }, (x, y, z) => max(bib(x, y), 0.6 - z)),
    ...both((s) => ({ tag: 'strap', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.4) - 0.32, abs(x * s - 2.7 + (z < 0 ? 0.34 * (y - 8) + 1.2 : 0)) - 0.62, 6.8 - y - (z < 0 ? 6 : 0)) })),
    ...both((s) => nub('stud', [s * 2.75, 7.2, 4.35], 0.55)),
    ...[-1.15, 0, 1.15].map((v) => ({ ...girdle('fuse', TRUNK, (x, y) => slung(x, y) - v, 0.02, 0.62), d: (x, y, z) => hypot(slung(x, y) - v, TRUNK.d(x, y, z) - 0.7 - 0.25 * (v === 0)) - 0.62 })),
    // A bag of somebody's mail at his back, and what is in it is not mail.
    slab('bag', [0, 4.2, -5.4], [4.1, 3.5, 1.7], 0.9), slab('flap', [0, 6, -7], [4.2, 1.5, 0.5], 0.35, { rot: [0.16, 0, 0] }), nub('stud', [0, 4.9, -7.5], 0.5),
    ...STICKS.flatMap(([x, up, tilt], i) => [path('charge', [[x, 5, -5.3], [x - tilt * 7.5, 10.6 + up, -5.5 - 0.3 * (i % 2)]], 0.98, 0.98, H), path('wick', [[x - tilt * 7.5, 10.4 + up, -5.5], [x - tilt * 9 + 0.3, 12.6 + up, -5.9], [x - tilt * 9 + 1, 13.5 + up, -5.3]], 0.3, 0.22, H)]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin') return gob(q);
    if (tag === 'apron') return abs(bib(x, y)) < 0.4 ? leather(q, 0.16) : singed(q, suede(q, 0.08), 0.06 + 0.3 * clamp01((2 - y) / 6));
    if (tag === 'strap') return leather(q, 0.1);
    if (tag === 'stud') return brass(q, 0.1);
    if (tag === 'fuse') return cord(q, (x - y) * 0.4, 0.2);
    if (tag === 'bag') return wool(CREAM, q, -0.2 + (floor(x * 1.1) & 1 ? -0.06 : 0));
    if (tag === 'flap') return leather(q, 0.04);
    if (tag === 'charge') return y > 9.6 || (y > 7 && y < 7.8) ? wool(CREAM, q, -0.06) : wool(SCARLET, q, 0.12);
    if (tag === 'wick') return CORD[3];
    return wool(MOSS, q, tag === 'collar' ? 0.14 : 0.16 * sin(y * 1.7 + x * 0.6));
  },
});

const WAIST = loft('belt', 'y', [[-4, 0, 0.2, 5, 4.2, 4], [-1, 0, 0.3, 5.3, 4.8, 4], [1.6, 0, 0.3, 5, 4.6, 3.5]]);
const hips = () => ({
  K: 2, box: [-8.6, 8.6, -6.4, 2.4, -6.4, 7.2], blend: 0.6, core: LEATHER[0],
  shapes: [
    loft('breeks', 'y', [[-4.4, 0, 0, 4.9, 3.6, 3.8], [-1, 0, 0.1, 4.9, 4.2, 3.7], [1.6, 0, 0.3, 4.7, 4.3, 3.2]]),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(WAIST.d(x, y, z) - 0.5) - 0.5, abs(y + 0.3 + 0.1 * x) - 0.95) }, slab('buckle', [0.2, -0.4, 5.9], [1.3, 1.25, 0.4], 0.35), hoop('buckle', [0.2, -0.4, 6.2], 0.66, 0.26, 'z', H),
    // A pouch of caps, a tin of something, and a hammer's loop with no hammer in it.
    slab('pouch', [-5.6, -2, 2.2], [1.4, 1.8, 1.7], 0.6, { rot: [0, -0.5, 0.1] }), slab('pouch', [-5.9, -1.2, 2.5], [1.5, 0.7, 1.8], 0.4, { rot: [0, -0.5, 0.1] }),
    lathe('tin', [5.9, -0.6, 1.8], [[0, 1.3], [0.5, 1.5], [3, 1.5], [3.2, 1.3]]), hoop('strap', [3.2, -2.6, -4.4], 1.3, 0.32, 'x', H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'belt' || q.tag === 'strap') return leather(q, 0.1);
    if (q.tag === 'buckle') return brass(q, 0.12);
    if (q.tag === 'pouch') return leather(q, q.y > -1.6 ? 0.2 : 0);
    if (q.tag === 'tin') return q.y < -1.4 && q.y > -2.8 ? wool(SCARLET, q, 0.1) : copper(q, 0.1);
    return wool(PITCH, q, 0.06);
  },
});

/** His shirt-tails, and the apron over the front of them, to his shins; half of its hem is gone. */
const FALL = loft('hem', 'y', [[-12, 0, 0.6, 7, 6.6, 5.6], [-6, 0, 0.5, 6.2, 5.9, 4.8], [-1, 0, 0.3, 5.3, 4.8, 4], [1.4, 0, 0.3, 4.9, 4.5, 3.4]]);
const pleat = (x, z) => 0.36 * sin(atan2(x, z) * 9);
const burnt = (x) => -9.6 + 1.3 * vnoise(x * 0.5, 2, 1, 831) + 0.5 * sin(x * 2.3) + 2.2 * clamp01((-x - 1.4) / 3);
const skirts = () => ({
  K: 1.9, box: [-8, 8, -11.6, 1.6, -7, 8.6], blend: 0.2, core: MOSS[0],
  shapes: [
    { tag: 'tail', hard: true, d: (x, y, z) => max(abs(FALL.d(x, y, z) - pleat(x, z) * clamp01(-y / 5)) - 0.36, -4.4 - 0.9 * vnoise(atan2(x, z) * 3, 1, 1, 833) - y, y - 1) },
    { tag: 'apron', hard: true, d: (x, y, z) => max(abs(FALL.d(x, y, z) - 0.72 - 0.4 * pleat(x, z) * clamp01(-y / 5)) - 0.36, burnt(x) - y, y - 0.6, abs(x) - 4.9, 0.8 - z) },
    { tag: 'pocket', hard: true, d: (x, y, z) => max(abs(FALL.d(x, y, z) - 1.3) - 0.3, abs(x + 0.4) - 2.5, abs(y + 4.2) - 1.3, -z) }, path('chalk', [[-1.4, -4, 7.4], [-1.9, -1.9, 7.5]], 0.36, 0.36, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    if (tag === 'chalk') return CREAM[4];
    if (tag === 'pocket') return abs(abs(y + 4.2) - 1.05) < 0.2 ? LEATHER[1] : leather(q, 0.1);
    if (tag === 'tail') return wool(MOSS, q, 0.06 + 0.3 * pleat(x, q.z));
    const e = y - burnt(x);
    if (e < 0.5) return vnoise(x * 1.4, 1, 1, 835) > 0.7 ? ember(0) : PITCH[0];
    return e < 1.5 ? PITCH[2] : 4.9 - abs(x) < 0.5 ? leather(q, 0.16) : singed(q, suede(q, 0.08), 0.5 - 0.075 * e);
  },
});

/* ------------------------------ his head ------------------------------ */

const LENS = { c: [2.72, 5.4, 4.9], r: 2.2 };
const TILT = (x, y) => y - 0.08 * x;
const dents = (x, y, z) => -0.55 * max(0, 1 - hypot(x - 3.6, y - 10.4, z - 3) / 2.2) - 0.5 * max(0, 1 - hypot(x + 3, y - 11.2, z + 2.4) / 2.4);
const BOWL = lathe('bowl', [0, 13.3, -0.7], [[0, 2.4], [0.25, 3.3], [1.2, 4.6], [2.8, 5.6], [4.6, 6.1], [5.6, 6.3]]);
const head = () => ({
  K: 2.6, box: [-7.6, 7.6, -4.6, 15, -8, 12.6], blend: 0.7, core: GOB[1],
  shapes: [
    ...gobSkull({ nose: 1.5, droop: 1 }),
    cut(worked({ ...BOWL, d: (x, y, z) => BOWL.d(x, TILT(x, y), z) }, dents), (x, y, z) => 7.75 - TILT(x, y)),
    { tag: 'lip', hard: true, d: (x, y, z) => hypot(hypot(x, z + 0.7) - 6.4, (TILT(x, y) - 7.9) * 0.9) - 0.55 }, hoop('lip', [1.05, 13.5, -0.7], 2.2, 0.5, 'y', H),
    { tag: 'handle', hard: true, d: (x, y, z) => max(hypot(hypot(y - 9.1, z + 0.6) - 1.5, (x + 7.1) * 0.9) - 0.42, x + 5.6) }, nub('rivet', [-5.8, 9.6, 1.4], 0.45), nub('rivet', [-5.8, 9.6, -2.6], 0.45),
    ...both((s) => goggle([s * LENS.c[0], LENS.c[1], LENS.c[2]], LENS.r, 1.5)), slab('bridge', [0, 5.4, 5.4], [0.9, 0.4, 0.5], 0.3),
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(hypot(x / 5.3, (z + 0.7) / 5.1) - 1) * 5.2 - 0.4, abs(y - 5.3) - 0.85, abs(x) - 5.2 + (z > 4 ? 9 : 0), abs(hypot(x - 4.9 * Math.sign(x), (y - 5.1))) < 1.3 && z < 0.6 && z > -2.4 ? 9 : -9) },
    // The string that keeps the bowl on.
    ...both((s) => path('string', [[s * 5.7, 8, 1.2], [s * 5, 3, 2], [s * 3, -1.2, 2.4]], 0.3, 0.3, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'glass') return glassEye(q, [x > 0 ? LENS.c[0] : -LENS.c[0], LENS.c[1]], LENS.r, { to: [x > 0 ? -0.14 : 0.1, 0.02] });
    if (tag === 'rim' || tag === 'bridge') return brass(q, 0.06);
    if (tag === 'strap') return leather(q, 0.06);
    if (tag === 'string') return CORD[2];
    if (tag === 'rivet' || tag === 'handle') return iron(q, 0.2);
    if (tag === 'bowl') return y < 8 && q.ny < -0.5 ? PITCH[0] : singed(q, copper(q, dents(x, y, z) < -0.14 ? -0.12 : vnoise(x * 0.9, y * 0.5, z * 0.9, 837) > 0.78 ? 0.16 : 0), 0.16);
    if (tag === 'lip') return copper(q, 0.14);
    return gobFace(q, gob, { red: 8 });
  },
});
const jaw = () => ({ K: 2.3, box: [-5, 5, -4.6, 3.2, -2.4, 6.4], pivot: HEAD.jaw, blend: 0.7, core: GOB[1], shapes: gobJaw(), paint: (q) => (q.d > 0 ? 0 : gobFace(q)) });

/* ------------------------------ his arms and legs ------------------------------ */

const arm = (s) => () => ({
  K: 2.1, box: [-4, 4, -9.4, 2.8, -3.8, 3.8], blend: 0.6, core: MOSS[0],
  shapes: [...upperArm('skin', s, 0.72).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 1.12, z) })), worked(loft('sleeve', 'y', [[-5, 0, 0, 2.5, 2.5, 2.4], [-3, s * 0.1, 0, 2.5, 2.5, 2.4], [0, s * 0.2, 0, 2.3, 2.4, 2.4], [1.8, s * 0.1, 0, 1.6, 1.8, 1.8]], H), (x, y, z) => 0.2 * sin(y * 2.4 + x + z * 0.5)), hoop('roll', [0, -4.9, 0], 2.3, 0.62, 'y', { h: 1.2, hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? gob(q) : wool(MOSS, q, q.tag === 'roll' ? 0.16 : 0.18 * sin(q.y * 2.4 + q.x))),
});
const fore = (s) => () => ({
  K: 2.3, box: [-3.2, 3.2, -9, 2.2, -3.2, 3.2], blend: 0.5, core: GOB[1],
  shapes: [...foreArm('skin', 0.92), path('skin', [[0, -5.6, 0], [0, -8, 0]], 1.25, 1.2), ...(s > 0 ? [{ tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 1.75 - 0.05 * (y + 7)) - 0.4, abs(y + 5) - 2) }] : [-3.6, -4.5, -5.4, -6.3].map((y) => hoop('wrap', [0, y, 0], 1.62 + (y + 6.3) * 0.09, 0.42, 'y', { h: 1.1, hard: true }))), ell('elbow', [0, 0.2, -1.2], [1.1, 1.2, 1.1])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? leather(q, abs(q.y + 5) > 1.5 ? 0.2 : 0.02) : q.tag === 'wrap' ? wool(CREAM, q, -0.24) : gob(q, 0.03)),
});
const hand = (s) => () => ({ K: 2.4, box: [-3, 3, -2.6, 2.8, -3, 3.2], blend: 0.4, core: GOB[1], shapes: fist(s, 1.18), paint: (q) => (q.d > 0 ? 0 : gob(q, q.tag === 'finger' ? 0.1 : 0.03)) });
/** His knees go out to the sides, and his breeches stop short of them on one leg. */
const thigh = (s) => () => ({
  K: 1.9, box: [-4.4, 4.4, -8.6, 2.2, -4, 4], blend: 0.8, core: PITCH[0],
  shapes: [worked(loft('breeks', 'y', [[-7.6, s * 0.5, 0.3, 2.5, 2.7, 2.4], [-4.5, s * 0.7, 0.3, 2.7, 2.9, 2.6], [-1, s * 0.3, 0, 2.7, 2.9, 3], [1.4, 0, 0, 2.3, 2.6, 2.8]]), (x, y, z) => 0.16 * sin(y * 2 + x * 0.8)), ...(s > 0 ? [slab('patch', [1.1, -5.6, 2.9], [1.5, 1.5, 0.7], 0.3, { rot: [0.1, 0.3, 0.1] })] : [])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'patch' ? wool(SCARLET, q, 0.02) : wool(PITCH, q, 0.1 + 0.16 * sin(q.y * 2 + q.x * 0.8))),
});
const shin = (s) => () => ({
  K: 2.1, box: [-3.6, 3.6, -7.2, 2.4, -3.6, 3.6], blend: 0.6, core: GOB[1],
  shapes: [
    loft('skin', 'y', [[-6.8, 0, 0, 1.3, 1.35, 1.4], [-4.6, s * 0.35, 0, 1.45, 1.4, 1.7], [-2, s * 0.6, 0, 1.75, 1.7, 2.1], [0.6, s * 0.45, 0.2, 1.7, 1.8, 1.7]]), ell('skin', [s * 0.45, 0.2, 1.1], [1.7, 1.6, 1.5]),
    worked(loft('breeks', 'y', [[-2.9 + (s > 0 ? 0.9 : 0), s * 0.5, 0.1, 2.5, 2.5, 2.7], [0, s * 0.5, 0.2, 2.4, 2.5, 2.4], [1.8, s * 0.4, 0.2, 1.8, 2, 1.9]], H), (x, y, z) => (y < -1.2 ? 0.3 * sin(atan2(x, z) * 6) : 0)),
    hoop('wrap', [0, -5.6, 0], 1.5, 0.42, 'y', { h: 1.4, hard: true }),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? gob(q) : q.tag === 'wrap' ? wool(CREAM, q, -0.24) : singed(q, wool(PITCH, q, 0.1), q.y < -1.4 ? 0.4 : 0)),
});
const foot = (s) => () => ({ K: 2.1, box: [-3.9, 3.9, -3, 2.4, -3.2, 7.4], blend: 0.6, core: GOB[1], shapes: gobFoot(s, 1.05), paint: (q) => (q.d > 0 ? 0 : footC(q)) });

/* ------------------------------ what he has in his hands ------------------------------ */

/** The pick: the foot of its haft and the top of it; how high its points are, and how far before the haft the one is and behind it the other. */
export const PICK = { butt: -4.4, top: 11.6, at: 10.2, point: 7.4, back: -5.6 };
const bow = (z) => PICK.at + 0.5 - 0.034 * z * z;
const pick = () => ({
  K: 2.5, box: [-1.6, 1.6, -5, 12.6, -6.4, 8], blend: 0.2, core: 0x1c1c21,
  shapes: [
    { tag: 'head', hard: true, d: (x, y, z) => { const t = z > 0 ? z / PICK.point : z / PICK.back; return max(abs(y - bow(z)) - (z > 0 ? 1.15 * (1 - t) + 0.24 : 1.1 - 0.3 * t), abs(x) - (z > 0 ? 0.72 * (1 - t) + 0.2 : 0.72 - 0.44 * t * t), z - PICK.point, PICK.back - z) * 0.9; } },
    slab('eye', [0, 10.4, 0], [1.05, 1.35, 1.25], 0.35), path('haft', [[0, PICK.butt, -0.3], [0, 3, 0.1], [0, PICK.top, 0]], 0.74, 0.66, H), ell('knob', [0, PICK.butt + 0.2, -0.3], [0.95, 0.7, 1], H),
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.9, abs(y) - 2.5) }, hoop('bind', [0, 8.3, 0], 0.66, 0.34, 'y', { h: 1.7, hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { y, z, tag } = q;
    if (tag === 'head') return z > 5.4 || z < -4.8 ? 0xa4a4b0 : iron(q, 0.12 + (vnoise(q.x, y, z * 0.8, 839) > 0.7 ? -0.16 : 0));
    if (tag === 'eye') return iron(q, 0);
    if (tag === 'grip') return cord(q, y * 1.4, -0.04);
    if (tag === 'bind') return copper(q, 0.14);
    return wood(q, q.x + z, y, 0.04);
  },
});
/** The charge on its stick: the foot of it, the top, and where the end of its fuse burns. */
export const CHARGE = { butt: -4.6, top: 11, lit: [1.5, 13.8, 0.3] };
const charge = () => ({
  K: 2.4, box: [-2.8, 2.8, -5.2, 14.6, -2.8, 2.8], blend: 0.2, core: SCARLET[0],
  shapes: [
    path('haft', [[0, CHARGE.butt, 0.2], [0, 2, 0], [0, 6, 0]], 0.68, 0.62, H),
    lathe('paper', [0, 10.7, 0], [[0, 1.7], [0.3, 2], [5, 2], [5.3, 1.7]]), lathe('cap', [0, 11.2, 0], [[0, 1.5], [0.4, 1.9], [1.1, 1.95]]), lathe('cap', [0, 6.1, 0], [[0, 1.9], [0.8, 1.7], [1.3, 0.9]]),
    hoop('band', [0, 8.4, 0], 1.98, 0.3, 'y', { h: 1.4, hard: true }), path('wick', [[0, 11, 0], [0, 12.4, 0], [0.9, 12.9, 0.2], CHARGE.lit], 0.34, 0.26, H), ...both((s) => hoop('bind', [0, 4.6 + s * 0.5, 0], 0.62, 0.3, 'y', H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { y, tag } = q;
    if (tag === 'haft') return wood(q, q.x + q.z, y, 0);
    if (tag === 'wick') return y > 13.4 ? PITCH[0] : CORD[3];
    if (tag === 'cap') return copper(q, 0.06);
    if (tag === 'bind' || tag === 'band') return cord(q, around(q) * 2);
    // What it says on it, in paint: a skull, as he draws one.
    const [u, v] = [around(q) * 2, y - 8.9];
    if (abs(u) < 1.5 && hypot(u / 1.1, v) < 1.1) return (abs(abs(u) - 0.45) < 0.27 && abs(v - 0.2) < 0.3) || (abs(u) < 0.2 && v < -0.3 && v > -0.55) ? SCARLET[0] : CREAM[4];
    return wool(SCARLET, q, 0.14);
  },
});
/** The fire at the end of a fuse. */
const fizz = () => ({
  K: 2.6, box: [-1.8, 1.8, -1.8, 1.8, -1.8, 1.8], blend: 0.1, core: ember(4),
  shapes: [ell('core', [0, 0, 0], [0.72, 0.72, 0.72], H), ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4; const y = 1 - (2 * (i + 0.5)) / 9; const r = Math.sqrt(1 - y * y); return path('ray', [[0, 0, 0], [1.5 * r * cos(a), 1.5 * y, 1.5 * r * sin(a)]], 0.36, 0.14, H); })],
  paint: (q) => (q.d > 0 ? 0 : ember(q.tag === 'core' ? 4 : hypot(q.x, q.y, q.z) > 1.1 ? 1 : 3)),
});

let form = null;
export function sapperForm() {
  return (form ||= joinForms([], U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())], ['jaw', () => carveForm(jaw())],
    ['earR', () => gobEar(1, { torn: 1 })], ['earL', () => gobEar(-1, { ring: 'ring' })],
    ...[['R', 1], ['L', -1]].flatMap(([k, s]) => [[`arm${k}`, () => carveForm(arm(s)())], [`fore${k}`, () => carveForm(fore(s)())], [`hand${k}`, () => carveForm(hand(s)())], [`thigh${k}`, () => carveForm(thigh(s)())], [`shin${k}`, () => carveForm(shin(s)())], [`foot${k}`, () => carveForm(foot(s)())]]),
    ['pick', () => carveForm(pick())], ['charge', () => carveForm(charge())], ['fizz', () => carveForm(fizz())],
  ]));
}
