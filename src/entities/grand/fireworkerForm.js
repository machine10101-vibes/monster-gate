import { both, carveForm, clamp01, ell, hoop, joinForms, loft, path, slab, vnoise } from '../giantForm.js';
import { fist, foreArm, upperArm, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BLUE, BLUSH, CREAM, GOB, HEAD, PITCH, SCARLET, TIMBER, brass, copper, cord, footC, gob, gobEar, gobFace, gobFoot, gobJaw, gobSkull, iron, leather, nub, singed, wood, wool } from './squibPaint.js';

/**
 * A Squibworks Fireworker, carved in pieces over the kit's man with a goblin's bones: somebody else's red coat with half of its braid, ginger
 * whiskers, one eye shut and the other open enough for two, and a tall hat that has been on fire. The tube on his shoulder is as long as he is
 * and has a mouth painted round the end of it; the rockets are at his back with their sticks hanging out. (How he goes about it:
 * src/entities/grand/mobs/squibgunner.js.)
 */
const { abs, atan2, cos, floor, hypot, max, PI, sin } = Math;
export const WORK_U = 0.036;
const U = WORK_U;
export const WORK_BONES = { hip: 17.2, waist: 1.3, neck: [0, 11.9, 1.9], shoulder: [5.5, 9.3, 0.2], arm: 7.8, grip: 8.8, wrist: 8.8, leg: [2.7, 0, 0], thigh: 7.6, shin: 6.8, sole: 2.8 };
const H = { hard: true };
const TAU = PI * 2;
const GINGER = [0x2a0e04, 0x54200a, 0x863812, 0xb0561e, 0xd07e3c, 0xe8ac70];

/* ------------------------------ his trunk ------------------------------ */

const TRUNK = loft('coat', 'y', [[-2.4, 0, 0.1, 4.4, 3.5, 3.2], [1, 0, 0.3, 4.5, 3.9, 3.1], [4.4, 0, 0.3, 4.9, 4, 3.4], [7.4, 0, 0.1, 5.3, 3.8, 3.7], [9.8, 0, -0.1, 4.8, 3, 3.5], [11.8, 0, 0.5, 2.9, 2.4, 2.8], [12.8, 0, 0.9, 2.3, 2, 2.1]]);
const ROWS = [8.4, 6.6, 4.8, 3, 1.2];
const belt = (x, y) => x * 0.6 - (y - 4.6) * 0.8;
const chest = () => ({
  K: 2, box: [-8.2, 8.2, -3.2, 14.4, -6, 6.6], blend: 0.8, core: SCARLET[0],
  shapes: [
    worked(TRUNK, (x, y, z) => 0.1 * sin(y * 1.9 + x * 0.7 + z * 0.4)), ...both((s) => ell('coat', [s * 5, 9.4, 0], [1.9, 1.7, 2.1])), path('skin', [[0, 10, 0.4], [0, 13.8, 1.8]], 2.2, 1.9),
    // The collar stands up, and the one side of it stands better than the other.
    { tag: 'collar', hard: true, d: (x, y, z) => max(abs(hypot(x / 3.1, (z - 0.9) / 2.9) - 1 - 0.05 * (y - 11)) * 3 - 0.42, abs(y - 12.3) - 1.25 - (x > 0 ? 0.3 : -0.35), abs(x) < 0.9 && z > 0 ? 1 : -9) },
    path('cravat', [[-1.2, 11, 3.1], [0, 10.4, 3.9], [1.2, 11, 3.1]], 0.6, 0.6, H), ...both((s) => path('cravat', [[0, 10.4, 3.9], [s * 1.1, 8.6, 4.5]], 0.62, 0.42, { hard: true, flat: 1.4 })),
    // Braid, on the side that still has it; the other has the threads.
    ...ROWS.flatMap((y, i) => [path('braid', [[0.5, y - 0.3, 4.75 - 0.06 * i], [2.2, y, 4.35], [4, y + 0.35, 3.1]], 0.5, 0.5, H), nub('button', [0.3, y - 0.3, 4.8 - 0.05 * i], 0.6)]), ...ROWS.slice(0, 2).map((y) => nub('button', [-1.7, y - 0.2, 4.2], 0.5)),
    // One epaulette.
    ell('braid', [5.6, 10.9, 0], [2.3, 0.6, 2.1], H), ...Array.from({ length: 9 }, (_, i) => { const a = -0.5 + i * 0.52; return path('fringe', [[5.7 + 2.1 * sin(a), 10.8, 1.9 * cos(a)], [5.9 + 2.4 * sin(a), 9.2, 2.1 * cos(a)]], 0.34, 0.26, H); }),
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.35) - 0.36, abs(belt(x, y)) - 0.85) }, slab('button', [-0.9, 3.9, 4.35], [0.8, 0.9, 0.3], 0.25, { rot: [0, 0, 0.6] }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin') return gob(q);
    if (tag === 'braid' || tag === 'fringe') return brass(q, 0.04);
    if (tag === 'button') return brass(q, 0.14);
    if (tag === 'cravat') return singed(q, wool(CREAM, q, 0.04), 0.12);
    if (tag === 'strap') return leather(q, abs(abs(belt(x, y)) - 0.7) < 0.15 ? 0.2 : 0);
    if (tag === 'collar') return y > 13 ? brass(q, 0) : wool(SCARLET, q, 0.12);
    if (x < -0.6 && z > 1 && ROWS.some((r) => abs(y - r - 0.06 * abs(x)) < 0.24) && x > -3.9 && vnoise(x * 1.6, y, 1, 851) > 0.34) return SCARLET[1];
    return singed(q, wool(SCARLET, q, 0.14 * sin(y * 1.9 + x * 0.7)), x < 0 ? 0.13 : 0.05);
  },
});
const hips = () => ({
  K: 1.9, box: [-6.4, 6.4, -6, 2.4, -5.2, 5.8], blend: 0.6, core: CREAM[0],
  shapes: [loft('breeks', 'y', [[-5, 0, 0, 4.5, 3.2, 3.5], [-1.4, 0, 0, 4.6, 3.6, 3.6], [1.6, 0, 0.2, 4.3, 3.6, 3.2]]), { tag: 'belt', hard: true, d: (x, y, z) => max(abs(hypot(x / 4.9, (z - 0.2) / 4.1) - 1) * 4.3 - 0.45, abs(y + 0.2) - 0.9) }, slab('buckle', [0, -0.2, 4.6], [1.2, 1.15, 0.35], 0.3)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'belt' ? leather(q, 0.06) : q.tag === 'buckle' ? brass(q, 0.12) : wool(CREAM, q, -0.2)),
});
/** The skirts of the coat, open before him and burnt off at one corner; the linings of them are cream. */
const FALL = loft('coat', 'y', [[-12, 0, -0.2, 6.6, 5.9, 6.4], [-5, 0, 0, 5.7, 5, 5.2], [0, 0, 0.1, 4.8, 4.2, 4], [1.8, 0, 0.2, 4.6, 4, 3.5]]);
const hem = (x, z) => -10.6 + 0.9 * sin(atan2(x, z) * 5) + 1.2 * vnoise(atan2(x, z) * 3, 2, 1, 853) + 3.4 * clamp01((-x - 1) / 4) * clamp01((z + 3) / 4);
const open = (x, y, z) => (z > 0 ? 1.1 + 0.36 * max(0, -y) - abs(x) : -abs(abs(x) - 0) + 0.28 + 0.1 * max(0, -y - 4));
const fold = (x, z) => 0.32 * sin(atan2(x, z) * 10);
const skirts = () => ({
  K: 1.9, box: [-8, 8, -12.4, 2, -8, 7.6], blend: 0.2, core: SCARLET[0],
  shapes: [{ tag: 'coat', hard: true, d: (x, y, z) => max(abs(FALL.d(x, y, z) - fold(x, z) * clamp01(-y / 5)) - 0.52, hem(x, z) - y, y - 1.2, open(x, y, z)) }, ...both((s) => slab('flap', [s * 5.5, -3.4, 2.2], [0.5, 1, 1.9], 0.3, { rot: [0, s * 0.35, 0] })), ...both((s) => nub('button', [s * 1, -0.2, -4.9], 0.6))],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'button') return brass(q, 0.12);
    const e = y - hem(x, z);
    if (e < 0.6) return PITCH[x < -2 ? 0 : 2];
    if (FALL.d(x, y, z) - fold(x, z) * clamp01(-y / 5) < -0.1) return wool(CREAM, q, -0.16);
    if (open(x, y, z) > -0.7 && z > 0) return brass(q, -0.08);
    return singed(q, wool(SCARLET, q, tag === 'flap' ? 0 : 0.3 * fold(x, z) - 0.12), x < 0 ? max(0.1, 0.52 - 0.11 * e) : 0.06);
  },
});

/* ------------------------------ his head, and what he takes off it ------------------------------ */

const EYE = { open: [2.35, 5.5, 3.3], shut: [-2.35, 5.3, 3.3] };
const head = () => ({
  K: 2.5, box: [-6.6, 6.6, -4.4, 10.6, -6.4, 13.4], blend: 0.7, core: GOB[1],
  shapes: [
    ...gobSkull({ nose: 1.35, droop: 1.7, brow: 0.5, teeth: [-2.95, -1.9, -0.6, 0.55, 2.1, 3.1] }),
    ell('eye', EYE.open, [1.75, 1.85, 1.5]), hoop('ring', [2.35, 5.5, 4.5], 1.95, 0.42, 'z', { h: 1.5, hard: true }), ell('lid', EYE.shut, [1.6, 1.25, 1.35]),
    // The brow over the one is up, and the other is down.
    path('hair', [[0.9, 7.6, 4.5], [2.5, 8.6, 4.2], [4.4, 8, 2.8]], 0.62, 0.42, H), path('hair', [[-0.7, 6, 4.9], [-2.4, 6.7, 4.7], [-4.2, 6.5, 3.2]], 0.7, 0.5, H),
    ...both((s) => [[4.5, 3.4, 1.6, 2.2], [4.3, 2, 2.4, 2.6], [3.7, 0.9, 3.2, 2.3], [4.9, 2.6, 0.6, 2.2]].map(([x, y, z, l]) => path('hair', [[s * (x - 0.5), y + 0.5, z - 0.3], [s * (x + 0.5), y - 0.4, z], [s * (x + 1), y - l, z - 0.5]], 0.95, 0.3, H))),
    ell('hair', [0, 7.6, -3.2], [4.6, 2.2, 2.8]),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    if (tag === 'ring') return brass(q, 0.1);
    if (tag === 'hair') return singed(q, wool(GINGER, q, 0.24 * sin(x * 3 + y * 2)), 0.12);
    if (tag === 'eye') { const [u, v] = [(x - 2.35) / 1.55, (y - 5.5) / 1.55]; return q.nz < 0.2 ? gob(q) : hypot(u + 0.34, v - 0.4) < 0.16 ? 0xffffff : hypot(u * 1.5, v) < 0.36 ? 0x0c0806 : hypot(u, v) < 0.62 ? 0xc87a14 : 0xe8dcae; }
    if (tag === 'lid') return abs(y - 5 + 0.14 * (x + 2.35) ** 2) < 0.26 && q.nz > 0 ? PITCH[1] : gob(q, 0.06);
    return gobFace(q, gob, { red: 7.4 });
  },
});
const jaw = () => ({ K: 2.5, box: [-5.4, 5.4, -4.4, 3.2, -2.4, 6.8], pivot: HEAD.jaw, blend: 0.7, core: GOB[1], shapes: gobJaw({ chin: 0.6, teeth: [-2.4, -0.9, 0.2, 1.9] }), paint: (q) => (q.d > 0 ? 0 : gobFace(q)) });
/** The hat, about the middle of its brim: where it sits on him, and how it is set. */
export const HAT = { at: [0, 8.3, -0.5], tilt: [-0.08, 0, 0.1], high: 11.5 };
const bent = (y) => 0.05 * y * y * 0.16;
const hat = () => ({
  K: 2.1, box: [-7.4, 7.4, -1.6, 13.6, -7.4, 7.4], blend: 0.2, core: PITCH[0],
  shapes: [
    { tag: 'felt', hard: true, d: (x, y, z) => { const r = hypot(x - bent(y), z); const R = 5 - 0.1 * y + 0.022 * y * y + 0.3 * sin(y * 1.2 + x * 0.3); return max(r - R, -y - 0.2, y - HAT.high - 0.25 * sin(atan2(x, z) * 3) + (z > 0 && x < 0 ? 1.3 * clamp01((-x + z - 2) / 3) : 0), R - 0.75 - r > 0 && y > HAT.high - 3 ? R - 0.75 - r : -9); } },
    { tag: 'felt', hard: true, d: (x, y, z) => { const r = hypot(x, z * 0.94); return max(abs(y + 0.1 - 0.018 * x * x * (x * x > 9 ? 1 : 0.3)) - 0.42, r - 6.9 - 0.3 * sin(atan2(x, z) * 4)); } },
    hoop('band', [0, 1.3, 0], 5, 0.5, 'y', { h: 2.1, hard: true }), slab('plate', [0.1, 3.9, 4.9], [1.9, 2.1, 0.42], 0.5),
    // A feather, or what it was.
    path('quill', [[-4.6, 1.6, 1.4], [-5.9, 7, 1], [-5.3, 11.4, -0.4]], 0.34, 0.2, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    if (tag === 'band') return wool(SCARLET, q, 0.12);
    if (tag === 'plate') return hypot(x - 0.1, y - 4) < 0.75 || (abs(x - 0.1) < 0.24 && y > 4) || (abs(y - 5.3) < 0.24 && abs(x - 0.1) < 0.9) ? SCARLET[2] : brass(q, 0.08);
    if (tag === 'quill') return y > 8 ? PITCH[1] : CREAM[3];
    const top = y - HAT.high + 2.2 + 1.6 * vnoise(x * 0.7, 1, q.z * 0.7, 857);
    return top > 1.2 ? (top > 1.9 && vnoise(x * 2, y * 2, q.z * 2, 859) > 0.7 ? 0xa83a10 : PITCH[0]) : top > 0 ? PITCH[1] : wool(BLUE, q, -0.08);
  },
});

/* ------------------------------ his arms and legs ------------------------------ */

const arm = (s) => () => ({
  K: 2, box: [-3.8, 3.8, -9.8, 2.8, -3.6, 3.6], blend: 0.6, core: SCARLET[0],
  shapes: [worked(loft('coat', 'y', [[-8.8, 0, 0, 2.1, 2.1, 2.1], [-5, s * 0.1, 0, 2.2, 2.3, 2.2], [-1, s * 0.25, 0, 2.3, 2.4, 2.4], [1.8, s * 0.1, 0, 1.5, 1.8, 1.8]]), (x, y, z) => 0.14 * sin(y * 2.2 + x + z * 0.5)), ...upperArm('coat', s, 0.68)],
  paint: (q) => (q.d > 0 ? 0 : singed(q, wool(SCARLET, q, 0.16 * sin(q.y * 2.2 + q.x)), s < 0 ? 0.12 : 0.04)),
});
const fore = (s) => () => ({
  K: 2.1, box: [-3.4, 3.4, -9.2, 2.2, -3.4, 3.4], blend: 0.5, core: SCARLET[0],
  shapes: [
    ...foreArm('skin', 0.86), path('skin', [[0, -5.6, 0], [0, -8.2, 0]], 1.2, 1.15), loft('coat', 'y', [[-4, 0, 0, 2.1, 2.1, 2.1], [-1, 0, 0, 2.1, 2.1, 2.1], [1.2, 0, 0, 1.6, 1.7, 1.8]], H),
    { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.25 + 0.07 * (y + 4)) - 0.5, abs(y + 4.6) - 1.5) }, path('lace', [[0, -6, 0], [0, -7.2 - (s > 0 ? 0 : 0.6), 0]], 1.75, 2, H), ...[-0.9, 0.9].map((z) => nub('button', [s * 2.55, -4.5, z], 0.45)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? gob(q) : q.tag === 'cuff' ? (q.y > -3.5 ? brass(q, 0) : wool(BLUE, q, 0)) : q.tag === 'button' ? brass(q, 0.14) : q.tag === 'lace' ? singed(q, wool(CREAM, q, 0), 0.2) : wool(SCARLET, q, 0.04)),
});
const hand = (s) => () => ({ K: 2.4, box: [-3, 3, -2.6, 2.8, -3, 3.2], blend: 0.4, core: GOB[1], shapes: fist(s, 1.12), paint: (q) => (q.d > 0 ? 0 : gob(q, q.tag === 'finger' ? 0.1 : 0.03)) });
const thigh = () => ({ K: 1.8, box: [-3.8, 3.8, -9.4, 2.2, -3.8, 3.8], blend: 0.8, core: CREAM[0], shapes: [worked(loft('breeks', 'y', [[-8.6, 0.3, 0.2, 2, 2.2, 2], [-5, 0.4, 0.2, 2.4, 2.5, 2.3], [-1, 0.2, 0, 2.5, 2.6, 2.8], [1.4, 0, 0, 2.1, 2.3, 2.5]]), (x, y, z) => 0.1 * sin(y * 2 + z))], paint: (q) => (q.d > 0 ? 0 : singed(q, wool(CREAM, q, -0.2), 0.1)) });
/** Gaiters, and the buttons are all there; and under them nothing but his feet. */
const shin = () => ({
  K: 2, box: [-3.2, 3.2, -7.9, 2.2, -3.4, 3.2], blend: 0.5, core: PITCH[0],
  shapes: [loft('gaiter', 'y', [[-7.2, 0, 0.1, 1.8, 2, 1.9], [-4.6, 0.2, 0, 1.6, 1.6, 1.8], [-1.6, 0.35, -0.1, 1.95, 1.85, 2.2], [0.4, 0.3, 0.1, 2, 2, 2]], H), ell('breeks', [0.3, 0.6, 0.5], [1.9, 1.5, 1.9]), hoop('strap', [0.3, -0.1, 0], 2.05, 0.36, 'y', H), ...[-1.6, -3.2, -4.8, -6.3].map((y) => nub('button', [2.1 - 0.06 * abs(y + 3.6) ** 1.4, y, 0.2], 0.42))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'button' ? brass(q, 0.14) : q.tag === 'strap' ? leather(q, 0) : q.tag === 'breeks' ? wool(CREAM, q, -0.2) : singed(q, wool(PITCH, q, 0.14), 0.1)),
});
const foot = (s) => () => ({ K: 2, box: [-3.9, 3.9, -3, 2.4, -3.2, 7.4], blend: 0.6, core: GOB[1], shapes: gobFoot(s, 1), paint: (q) => (q.d > 0 ? 0 : footC(q)) });

/* ------------------------------ the tube, the rockets, and what they are kept in ------------------------------ */

/** The tube along y: its mouth and its tail, how wide it is; its two handles, and how far under it they hang. */
export const TUBE = { mouth: 16.5, tail: -15.5, r: 2.15, right: 1.6, left: 8.4, hang: 3.6, rest: -2.4 };
const lip = (y) => TUBE.r + 1.15 * clamp01((y - 12.4) / 4.1) ** 1.6 + 1 * clamp01((-12 - y) / 3.5) ** 1.4;
const tube = () => ({
  K: 1.9, box: [-3.8, 3.8, -16.2, 17.2, -5.6, 4.6], blend: 0.2, core: 0x120d0a,
  shapes: [
    { tag: 'pipe', hard: true, d: (x, y, z) => { const r = hypot(x, z); return max(r - lip(y), y - TUBE.mouth, TUBE.tail - y, y > TUBE.mouth - 4 || y < TUBE.tail + 3 ? lip(y) - 0.62 - r : -9); } },
    ...[-11.6, -4.6, 5, 11.6].map((y) => hoop('band', [0, y, 0], TUBE.r + 0.1, 0.5, 'y', { h: 1.3, hard: true })), ...[-4.6, 5].flatMap((y) => [0, 1, 2, 3, 4].map((i) => nub('rivet', [(TUBE.r + 0.5) * sin(i * 1.256), y, (TUBE.r + 0.5) * cos(i * 1.256)], 0.36))),
    // Two handles below it, a pad where it lies on him, a ring to look through, and the spring that sets it off. (Below it is -z.)
    ...[TUBE.right, TUBE.left].flatMap((y) => [path('grip', [[0, y, -1.8], [0, y - 0.3, -5.1]], 0.7, 0.8, H), hoop('iron', [0, y, -2.3], 0.8, 0.3, 'z', H)]),
    slab('pad', [0, TUBE.rest, -1.5], [1.9, 3, 1.3], 0.7), hoop('iron', [1.7, 9.6, 2.9], 1, 0.28, 'y', H), slab('iron', [1.5, 9.6, 2], [0.3, 0.4, 0.8], 0.2), path('iron', [[-1.7, 0.4, 1.4], [-2.7, 1.6, 2], [-2.5, 3.2, 1.8]], 0.4, 0.3, H),
    hoop('cord', [0, -8, 0], TUBE.r + 0.05, 0.4, 'y', { h: 3.6, hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'band') return iron(q, 0.06);
    if (tag === 'rivet') return brass(q, 0.1);
    if (tag === 'grip') return wood(q, x + y, z, 0.08);
    if (tag === 'pad') return leather(q, 0.06);
    if (tag === 'iron') return iron(q, 0.14);
    if (tag === 'cord') return cord(q, y * 0.8);
    if (hypot(x, z) < lip(y) - 0.4 && (y > 12 || y < -12)) return PITCH[0];
    // A mouth, all the way round the mouth of it: red, and the teeth in it; and an eye either side.
    if (y > 11.8) { const a = (atan2(x, z) / TAU) * 11; const t = abs(a - floor(a) - 0.5) * 2; return y > 16 ? BLUSH[1] : y - 12.9 > 2.6 * t ? CREAM[4] : y > 12.9 ? SCARLET[1] : wool(SCARLET, q, 0.16); }
    const e = hypot(y - 8.6, (z - 0.9) * 1.1);
    if (abs(x) > 1.1 && e < 1.5) return e < 0.6 ? PITCH[0] : CREAM[4];
    return singed(q, copper(q, 0.02), y > 3 ? 0.14 : 0.06 + 0.3 * clamp01((-9 - y) / 6));
  },
});
/** A rocket, nose along y, about the middle of its case. */
const NOSES = [BLUE, SCARLET, CREAM, GINGER];
const rocketShapes = (at, k, [ax, az] = [0, 0], tag = '') => {
  const p = (y, x = 0, z = 0) => [at[0] + x + ax * y, at[1] + y, at[2] + z + az * y];
  return [
    { ...path(`case${tag}`, [p(-3), p(3)], 1.15, 1.15, H) }, path(`nose${tag}`, [p(3), p(5.6)], 1.5, 0.22, H), path(`stick${tag}`, [p(2, 1.05, 0.2), p(-k, 1.05, 0.2)], 0.4, 0.34, H), path(`tie${tag}`, [p(-1.8, 0.4), p(-1.4, 0.4)], 1.05, 1.05, H),
  ];
};
const rocketC = (q, i, base) => {
  const { tag, y } = q;
  if (tag.startsWith('nose')) return wool(NOSES[i], q, 0.14);
  if (tag.startsWith('stick')) return wood(q, q.x, y, 0.1, TIMBER);
  if (tag.startsWith('tie')) return cord(q, y);
  const v = (y - base) * 0.42 + atan2(q.nx, q.nz) / TAU;
  return wool(v - floor(v) < 0.5 ? CREAM : NOSES[i === 2 ? 1 : i], q, 0.06);
};
const rocket = () => ({ K: 2.3, box: [-2, 2.4, -13.2, 6.2, -2, 2], blend: 0.2, core: CREAM[1], shapes: [...rocketShapes([0, 0, 0], 12.5), ...[0, 1, 2].map((i) => slab('tail', [1.5 * sin(i * 2.1 + 2.6), -3, 1.5 * cos(i * 2.1 + 2.6)], [0.2, 1.1, 0.9], 0.14, { rot: [0, i * 2.1 + 2.6, 0] }))], paint: (q) => (q.d > 0 ? 0 : q.tag === 'tail' ? wool(SCARLET, q, 0.1) : rocketC(q, 0, 0)) });
/** What is behind a rocket in the air: fire, pointing back down y. */
const jet = () => ({ K: 2, box: [-1.8, 1.8, -8.4, 1, -1.8, 1.8], blend: 0.6, core: 0xfff8dc | GLOW, shapes: [path('hot', [[0, 0, 0], [0, -4.4, 0]], 0.8, 0.2), ...[0, 1, 2].map((i) => path('fire', [[0.5 * sin(i * 2.1), 0, 0.5 * cos(i * 2.1)], [0.9 * sin(i * 2.1), -7 + i, 0.9 * cos(i * 2.1)]], 0.75, 0.16))], paint: (q) => (q.d > 0 ? 0 : flameC(q)) });
const flameC = (q) => (q.y > -2 ? 0xfff8dc : q.y > -4 ? 0xffe08a : q.y > -5.6 ? 0xffa62a : 0xe0520c) | GLOW;
export const QUIVER_AT = [-1.6, 4.6, -4.8];
const quiver = () => ({
  K: 1.9, box: [-5.6, 5.6, -14, 14.6, -5.4, 2], blend: 0.2, core: 0x2a1a0f,
  shapes: [
    { tag: 'box', hard: true, d: (x, y, z) => max(hypot(max(0, abs(x) - 2.4), (z + 1.6) * 1.05) - 2.1, y - 3.4 - 0.1 * x, -4.4 - y) }, { tag: 'rim', hard: true, d: (x, y, z) => max(abs(hypot(max(0, abs(x) - 2.4), (z + 1.6) * 1.05) - 2.15) - 0.42, abs(y - 2.9 - 0.1 * x) - 0.7) }, { tag: 'rim', hard: true, d: (x, y, z) => max(abs(hypot(max(0, abs(x) - 2.4), (z + 1.6) * 1.05) - 2.15) - 0.42, abs(y + 3.6) - 0.6) },
    ...[[-3, 5.6, -1.9, -0.13, -0.02], [-0.9, 7.4, -1.1, -0.03, -0.06], [1.2, 6.2, -2.3, 0.05, -0.02], [3.2, 7.8, -1.5, 0.14, -0.06]].flatMap(([x, y, z, ax, az], i) => rocketShapes([x, y, z], [16.5, 18.4, 15.4, 18][i], [ax, az], i)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'box') return leather(q, abs(q.x) > 3.9 ? 0.12 : -0.02);
    if (q.tag === 'rim') return leather(q, 0.16);
    return rocketC(q, +q.tag.slice(-1), 0);
  },
});

let form = null;
export function fireworkerForm() {
  return (form ||= joinForms([], U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())], ['jaw', () => carveForm(jaw())], ['hat', () => carveForm(hat())],
    ['earR', () => gobEar(1, { hang: 0.6 })], ['earL', () => gobEar(-1, { torn: 1, hang: 1.3, ring: 'ring' })],
    ...[['R', 1], ['L', -1]].flatMap(([k, s]) => [[`arm${k}`, () => carveForm(arm(s)())], [`fore${k}`, () => carveForm(fore(s)())], [`hand${k}`, () => carveForm(hand(s)())], [`foot${k}`, () => carveForm(foot(s)())]]),
    ['thighR', () => carveForm(thigh()), { twin: 'thighL' }], ['shinR', () => carveForm(shin()), { twin: 'shinL' }],
    ['tube', () => carveForm(tube())], ['rocket', () => carveForm(rocket())], ['jet', () => carveForm(jet())], ['quiver', () => carveForm(quiver())],
  ]));
}
