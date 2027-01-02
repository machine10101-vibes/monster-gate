import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { fist, foreArm, lit, shin, skull, thigh, trunk, upperArm, worked } from '../manForm.js';
import { GLOW } from '../piratePaint.js';
import { BROWN, GREASE, NIGHT, PALE, RED, TAN, gilt, leather, oiled as tan, spangled, star5, wool } from './showPaint.js';
import { nub } from './squibPaint.js';

/**
 * Tick and Tumble, the Flying Farrows, carved in pieces: the two of them, one on the other's shoulders. He is over the kit's man, square, and not a hand taller than he need be; red
 * spangles to the ankle, a gilt star on his chest, and on each shoulder a leather pad with the chalk of her shoes on it. She is half his weight, in cream spangles from the neck to
 * the wrist, a stiff little skirt with a gilt edge, a red sash and red slippers, and a red rose in her hair; they have the same nose.
 *
 * And six clubs, alight. (How they go about it: src/entities/grand/farrows.js.)
 */
const { abs, atan2, cos, hypot, max, sin } = Math;
export const FARROW_U = 0.033;
const U = FARROW_U;
export const TICK_BONES = { hip: 22.6, waist: 1.5, neck: [0, 13.4, 0.5], shoulder: [7.8, 11.2, -0.1], arm: 8, grip: 8.8, wrist: 8.8, leg: [3.3, 0, 0], thigh: 10.3, shin: 9.5, sole: 2.8 };
/** Hers: where each joint is from the one before it. */
export const TUMBLE = { waist: 2.2, neck: [0, 11.2, 0.1], shoulder: [4.3, 9.3, 0], arm: 7.4, fore: 7.2, leg: [1.9, -0.6, 0], thigh: 9.8, shin: 9.2, sole: 1.7 };
/** Where she stands, on his chest: the middle of each pad. */
export const STANDS = [5.5, 14.4, -0.4];
const H = { hard: true };
const pale = (q, more = 0) => tan(q, more, PALE);
/** Cream, for under these lights. */
const MILK = [0x3a3024, 0x64553f, 0x8b7a5c, 0xad9c7c, 0xccbd9c, 0xece2ca];
/** Hers are smaller than his, and sewn closer: a few of them have the light, and the rest wait for it. */
const sequins = (q, u, v, more = 0) => { const n = vnoise(Math.floor(u * 1.5) * 3.1 + 0.5, Math.floor(v * 1.5) * 2.3 + 0.5, 4, 957); return n > 0.82 ? MILK[5] : n < 0.1 ? 0xb88a3a : wool(MILK, q, more + (n - 0.5) * 0.3); };

/* ------------------------------------------------------------ Tick ------------------------------------------------------------ */

const TORSO = trunk('suit', 1.12, 1.04, 0.3);
const neckline = (x, y, z) => max((z > 0 ? 10.1 : 12.2) + 0.13 * x * x - y, abs(x) - 7);
const pads = both((s) => worked(ell('pad', [s * 5.5, 12.6, -0.4], [3, 1.9, 3.5], H), (x, y) => -0.3 * max(0, y - 13.9)));
const chest = () => ({
  K: 2.4, box: [-9.4, 9.4, -3, 17, -5.6, 7], blend: 0.8, core: RED[0],
  shapes: [
    ...TORSO, path('skin', [[0, 12, -0.4], [0, 15.6, 0.5]], 2.8, 2.45), ...both((s) => ell('suit', [s * 7.2, 11.4, -0.1], [2.1, 2.3, 2.5])), ...pads,
    ...both((s) => hoop('strap', [s * 6.9, 11, -0.2], 2.9, 0.34, 'x', { h: 0.8, hard: true })), { tag: 'star', hard: true, d: (x, y, z) => max((star5(x, y - 6.6, 2.7) - 1) * 1.2, abs(z - 4.9) - 0.5) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'pad') { const r = hypot(abs(x) - 5.5, (z + 0.2) * 0.62); return y > 13.4 && r < 1.5 && vnoise(x * 1.6, 1, z * 1.6, 951) > 0.34 ? MILK[4] : leather(q, r > 2.4 ? 0.16 : 0.02); }
    if (tag === 'strap') return leather(q, -0.06);
    if (tag === 'star') return gilt(q, 0.2);
    if (tag === 'skin') return tan(q);
    const n = neckline(x, y, z);
    if (n < -0.5) return tan(q, 0.02);
    return n < 0.2 ? gilt(q, 0.02) : spangled(RED, q, atan2(x, z) * 6 + 40, y + 30, 1.25, 0.1);
  },
});
const hips = () => ({
  K: 2.3, box: [-7.4, 7.4, -6, 3.6, -5.4, 6], blend: 0.6, core: RED[0],
  shapes: [
    loft('suit', 'y', [[-5, 0, 0, 5.2, 3.2, 3.4], [-1.6, 0, 0, 5.5, 3.9, 4.1], [1.6, 0, 0.1, 5.3, 3.9, 3.6]]), { tag: 'belt', hard: true, d: (x, y, z) => max(abs(hypot(x / 5.5, (z - 0.1) / 4) - 1.08) * 4.2 - 0.5, abs(y - 0.5) - 1.5) },
    { tag: 'buckle', hard: true, d: (x, y, z) => max(hypot(x, y - 0.5) - 2, abs(z - 4.7) - 0.6) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, tag } = q;
    if (tag === 'belt') return abs(y - 0.5) > 1 ? gilt(q, -0.02) : wool(MILK, q, 0);
    if (tag === 'buckle') return hypot(x, y - 0.5) < 1.2 ? wool(RED, q, 0.3) : gilt(q, 0.12);
    return spangled(RED, q, atan2(x, q.z) * 5 + 40, y + 30, 1.25, 0.06);
  },
});
const eyes = (q, at, y0, iris, brow) => {
  const [u, v] = [abs(q.x) - at, q.y - y0];
  if (!(q.z > 1.6) || abs(u) > 0.78 || abs(v) > 0.46) return null;
  return v > 0.26 ? brow : hypot(u + 0.06, v) < 0.34 ? iris : 0xd4cabc;
};
const head = () => ({
  K: 2.9, box: [-5, 5, -2.2, 10.8, -5.6, 6], blend: 0.7, core: TAN[0],
  shapes: [
    ...skull({ nose: 1.05, brow: 1.1, wide: 1.08 }), slab('skin', [0, 1.4, 1.5], [2.2, 1.1, 1.5], 0.8), path('lip', [[-1.2, 1.75, 3.5], [0, 1.66, 3.9], [1.2, 1.75, 3.5]], 0.3, 0.3, H), ...both((s) => path('brow', [[s * 0.9, 5.7, 3.8], [s * 1.8, 5.95, 3.4], [s * 2.7, 5.6, 2.8]], 0.36, 0.26, H)),
    // Parted in the middle, and flat with pomade.
    worked({ tag: 'hair', hard: true, d: (x, y, z) => max(hypot(x / 3.95, (y - 5.6) / 3.95, (z + 0.55) / 4.1) * 3.95 - 3.95, 5.1 - y + (z > -1 ? 0.95 * (z + 1) : 0.9 * (z + 1)) - 0.35 * abs(x), 0.3 - abs(x) + 0.5 * max(0, 8 - y)) }, (x, y, z) => 0.08 * sin(abs(x) * 5 + z * 0.8)), ...both((s) => path('hair', [[s * 3.6, 5.6, 0.7], [s * 3.55, 3.4, 0.8]], 0.5, 0.36, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'hair') return toneAt(BROWN, lit(q, -0.1 + 0.16 * sin(abs(x) * 5 + z * 0.8), { base: 0.44, top: 0.4 }));
    if (tag === 'brow') return BROWN[1];
    if (tag === 'lip') return 0x8c4a3a;
    if (tag === 'skin' && z > 1.5 && y < 2.4 && y > 0 && vnoise(x * 2, y * 2, z * 2, 953) > 0.62) return TAN[3];
    return (tag === 'skin' && eyes(q, 1.55, 4.3, 0x1c1008, TAN[0])) || tan(q, 0.02);
  },
});
const arm = (s) => () => ({
  K: 2.3, box: [-4.4, 4.4, -9.8, 3.2, -4.2, 4.2], blend: 0.7, core: TAN[1],
  shapes: [...upperArm('skin', s, 1.06), hoop('hem', [s * 0.2, 0.2, 0], 2.9, 0.4, 'y', H), ell('suit', [s * 0.3, 0.9, 0], [3, 2.6, 3])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hem' ? gilt(q, 0.04) : q.tag === 'suit' && q.y > 0 ? spangled(RED, q, atan2(q.x, q.z) * 3 + 40, q.y + 30, 1.25, 0.1) : tan(q, 0.02)),
});
const fore = () => ({
  K: 2.4, box: [-3.4, 3.4, -9.4, 2.4, -3.4, 3.4], blend: 0.5, core: TAN[1],
  shapes: [...foreArm('skin', 1.1), { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 1.75 + 0.1 * (y + 6)) - 0.45, abs(y + 6) - 1.8) }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? (abs(q.y + 6) > 1.3 ? gilt(q, 0.02) : wool(RED, q, 0.1)) : tan(q, 0.02)),
});
const hand = (s) => () => ({ K: 2.5, box: [-3.2, 3.2, -2.6, 3, -3.2, 3.4], blend: 0.4, core: TAN[1], shapes: fist(s, 1.1), paint: (q) => (q.d > 0 ? 0 : tan(q, q.tag === 'finger' ? 0.08 : 0.02)) });
const tights = (s, v) => (q) => (q.d > 0 ? 0 : q.x * s > 0.5 && abs(q.z - 0.1) < 0.55 ? gilt(q, -0.02) : spangled(RED, q, atan2(q.x, q.z) * 2.7 + 40, q.y + v, 1.25, 0.02));
const thighT = (s) => () => ({ K: 2.1, box: [-4.4, 4.4, -12, 2.4, -4.4, 4.4], blend: 0.8, core: RED[0], shapes: thigh('suit', s, 1.12).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 1.08, z) })), paint: tights(s, 30) });
const shinT = (s) => () => ({ K: 2.1, box: [-3.4, 3.4, -10.4, 2.2, -3.6, 3.6], blend: 0.6, core: RED[0], shapes: [...shin('suit', 1.08).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 1.08, z) })), hoop('hem', [0, -7.6, 0], 1.95, 0.4, 'y', H)], paint: (q) => (q.tag === 'hem' && q.d <= 0 ? gilt(q, 0.02) : tights(s, 40)(q)) });
/** Soft boots, with a good deal of floor under them. */
const foot = (s) => () => ({
  K: 2.2, box: [-3.2, 3.2, -2.8, 2.4, -3.2, 6.4], blend: 0.7, core: BROWN[0],
  shapes: [path('boot', [[0, 1.6, 0], [0, -0.5, 0]], 1.9, 2), loft('boot', 'z', [[-2.3, 0, -1, 1.4, 1.4, 1.3], [0, 0, -0.9, 2, 1.8, 1.5], [2.8, s * 0.3, -1.2, 2.5, 1.3, 1.2], [5, s * 0.3, -1.4, 1.9, 0.9, 1.1]]), slab('sole', [s * 0.2, -2.5, 1.3], [2.2, 0.3, 3.5], 0.3)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? MILK[1] : leather(q, q.z > 3.6 ? 0.06 : -0.06)),
});

/* ------------------------------------------------------------ Tumble ------------------------------------------------------------ */

const BUST = [
  loft('suit', 'y', [[-2.4, 0, 0, 3, 2.2, 2.2], [0, 0, 0, 2.75, 2, 2], [3, 0, 0, 3.1, 2.3, 2.2], [6.4, 0, 0, 3.7, 2.7, 2.5], [8.8, 0, -0.1, 4.1, 2.5, 2.5], [10.2, 0, -0.1, 3, 1.9, 2.1], [11.2, 0, 0, 1.5, 1.5, 1.5]]), ...both((s) => ell('suit', [s * 1.5, 6.9, 1.2], [1.8, 1.6, 1.5])),
];
const tChest = () => ({
  K: 2.9, box: [-6, 6, -3, 13.6, -4, 4.4], blend: 0.7, core: MILK[1],
  shapes: [...BUST, path('skin', [[0, 10.4, -0.1], [0, 13, 0.1]], 1.3, 1.2), ...both((s) => ell('suit', [s * 4, 9.4, 0], [1.3, 1.3, 1.5])), hoop('collar', [0, 11, 0], 1.6, 0.36, 'y', H), { tag: 'sash', hard: true, d: (x, y, z) => max(abs(BUST[0].d(x, y, z) - 0.24) - 0.38, abs(y - 0.4) - 1.5) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin') return pale(q, 0.04);
    if (tag === 'collar') return gilt(q, 0.06);
    if (tag === 'sash') return wool(RED, q, 0.16 + 0.1 * sin(y * 5));
    // His star, small.
    if (z > 1 && star5(x, y - 6.1, 1.4) < 1) return gilt(q, 0.2);
    return sequins(q, atan2(x, z) * 3.6 + 30, y + 30, 0.06);
  },
});
/** Stiff as a plate, in eight flutes, and up a little at the edge. */
const tHips = () => ({
  K: 2.6, box: [-8.4, 8.4, -4.6, 3, -8.4, 8.4], blend: 0.5, core: MILK[1],
  shapes: [
    loft('suit', 'y', [[-3.4, 0, 0, 2.7, 1.9, 2], [-1, 0, 0, 3.3, 2.4, 2.6], [2.2, 0, 0, 2.8, 2.1, 2.1]]),
    { tag: 'net', hard: true, d: (x, y, z) => { const [r, a] = [hypot(x, z), atan2(x, z)]; const t = clamp01((r - 2) / 5.6); const at = 1 - 2.3 * t + 0.5 * t * t + (0.25 + 0.5 * t) * sin(a * 8); return max((abs(y - at) - 0.42) * 0.85, r - 7.5 - 0.3 * cos(a * 16), 1.6 - r); } },
    path('sash', [[1.9, 1.2, -2.3], [2.6, -1, -3.6], [3, -3.4, -4]], 0.8, 1, { hard: true, flat: 0.45 }), path('sash', [[1.6, 1.2, -2.4], [1.2, -1, -3.8], [1.1, -3.9, -4.1]], 0.8, 1, { hard: true, flat: 0.45 }), nub('sash', [1.7, 1.3, -2.6], 1),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, z, tag } = q;
    if (tag === 'sash') return wool(RED, q, 0.16);
    if (tag === 'net') { const r = hypot(x, z); return r > 6.6 ? gilt(q, 0.1) : r > 5.9 && r < 6.2 ? wool(RED, q, 0.2) : wool(MILK, q, 0.1 * sin(atan2(x, z) * 8)); }
    return sequins(q, atan2(x, z) * 3 + 30, q.y + 30, 0.04);
  },
});
const ROSE = [2.9, 7.3, -1.2];
const tHead = () => ({
  K: 3.2, box: [-4.4, 5, -1.8, 12, -5.4, 5], blend: 0.6, core: PALE[0],
  shapes: [
    ...skull({ nose: 0.66, brow: 0.3, wide: 0.8 }).map((o) => ({ ...o, d: (x, y, z) => o.d(x * 1.1, y * 1.1, z * 1.1) / 1.1 })), ell('skin', [0, 0.9, 1.8], [1.15, 1, 1.1]), path('lip', [[-0.72, 1.55, 2.85], [0, 1.46, 3.15], [0.72, 1.55, 2.85]], 0.32, 0.32, H), ...both((s) => path('brow', [[s * 0.6, 5.2, 3], [s * 1.2, 5.45, 2.7], [s * 1.9, 5.2, 2.2]], 0.17, 0.12, H)),
    worked({ tag: 'hair', hard: true, d: (x, y, z) => max(hypot(x / 3.15, (y - 5.1) / 3.6, (z + 0.5) / 3.7) * 3.15 - 3.15, 4.6 - y + (z > -0.8 ? 1.05 * (z + 0.8) : 1 * (z + 0.8)) - 0.2 * abs(x)) }, (x, y, z) => 0.07 * sin(x * 5 + z * 1.4)),
    worked(ell('hair', [0, 9.1, -2], [1.9, 1.7, 1.9], H), (x, y, z) => 0.1 * sin(y * 5 + x * 2 + z)), hoop('band', [0, 8.1, -1.7], 1.5, 0.34, 'y', H), ...both((s) => path('hair', [[s * 2.7, 4.6, 0.9], [s * 2.75, 2.6, 1.1], [s * 2.4, 1.7, 1.4]], 0.34, 0.16, H)), ...both((s) => nub('drop', [s * 2.8, 2, -0.1], 0.34)),
    ell('rose', ROSE, [1.15, 1.25, 1.15], H), ell('leaf', [3.1, 6, -1.9], [0.7, 0.9, 0.5], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'hair') return toneAt(BROWN, lit(q, -0.1 + 0.16 * sin(x * 5 + z * 1.4), { base: 0.44, top: 0.4 }));
    if (tag === 'rose') { const r = hypot(x - ROSE[0], y - ROSE[1], z - ROSE[2]); return sin(r * 6 + atan2(y - ROSE[1], z - ROSE[2]) * 2) > 0 ? RED[3] : RED[2]; }
    if (tag === 'leaf') return 0x23401f;
    if (tag === 'band' || tag === 'drop') return gilt(q, 0.14);
    if (tag === 'brow') return BROWN[1];
    if (tag === 'lip') return RED[3];
    if (tag === 'skin' && z > 1.4 && hypot(abs(x) - 1.75, y - 2.9) < 0.62) return 0xb0766a;
    return (tag === 'skin' && eyes(q, 1.2, 3.9, 0x1c1008, BROWN[1])) || pale(q, 0.06);
  },
});
const tArm = (s) => () => ({ K: 2.9, box: [-3, 3, -8.8, 2.4, -3, 3], blend: 0.5, core: MILK[1], shapes: upperArm('suit', s, 0.66).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 1.08, z) })), paint: (q) => (q.d > 0 ? 0 : sequins(q, atan2(q.x, q.z) * 1.7 + 30, q.y + 30, 0.06)) });
const tFore = () => ({
  K: 2.9, box: [-2.4, 2.4, -8.2, 2, -2.4, 2.4], blend: 0.4, core: MILK[1], shapes: [...foreArm('suit', 0.68), { tag: 'cuff', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 1.1) - 0.4, abs(y + 6) - 0.7) }],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cuff' ? gilt(q, 0.06) : q.y < -6.6 ? pale(q) : sequins(q, atan2(q.x, q.z) * 1.4 + 30, q.y + 40, 0.06)),
});
const tHand = (s) => () => ({ K: 3, box: [-2.2, 2.2, -2, 2, -2.2, 2.4], blend: 0.3, core: PALE[0], shapes: fist(s, 0.74), paint: (q) => (q.d > 0 ? 0 : pale(q, q.tag === 'finger' ? 0.08 : 0.04)) });
const hose = (q) => (q.d > 0 ? 0 : wool(MILK, q, 0.04));
const tThigh = (s) => () => ({ K: 2.5, box: [-3, 3, -11.2, 2, -3, 3], blend: 0.6, core: MILK[1], shapes: thigh('hose', s, 0.74).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 1.12, z) })), paint: hose });
const tShin = () => ({ K: 2.5, box: [-2.4, 2.4, -10.2, 1.8, -2.8, 2.6], blend: 0.5, core: MILK[1], shapes: [...shin('hose', 0.74).map((o) => ({ ...o, d: (x, y, z) => o.d(x, y * 1.12, z) })), ...[-6, -7.6].map((y) => hoop('tie', [0, y, 0], 1.28, 0.26, 'y', H))], paint: (q) => (q.tag === 'tie' && q.d <= 0 ? wool(RED, q, 0.14) : hose(q)) });
const tFoot = (s) => () => ({
  K: 2.8, box: [-2, 2, -2, 1.8, -2.2, 5], blend: 0.5, core: RED[0], shapes: [path('hose', [[0, 1.2, 0], [0, -0.2, 0]], 1.05, 1.1), loft('shoe', 'z', [[-1.6, 0, -0.7, 0.9, 1, 0.9], [0, 0, -0.7, 1.15, 1.1, 0.95], [2, s * 0.1, -0.9, 1.3, 0.8, 0.75], [4.2, 0, -1.1, 0.7, 0.5, 0.55]])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hose' ? hose(q) : q.y < -1.4 ? GREASE[1] : wool(RED, q, 0.02)),
});

/* ------------------------------------------------------------ the clubs ------------------------------------------------------------ */

/** One of them, from where it is held: the knob at the end of it, and where the fire starts. */
export const CLUB = { butt: -3, wick: 10.6, tip: 18 };
const club = () => ({
  K: 2.5, box: [-3, 3, -4, 12.6, -3, 3], blend: 0.2, core: BROWN[1],
  shapes: [lathe('club', [0, 11, 0], [[0, 1.5], [1.6, 2.1], [3.6, 2.2], [6, 1.5], [8.4, 0.85], [11.4, 0.66], [13, 0.72]]), ell('knob', [0, CLUB.butt, 0], [1.05, 0.8, 1.05], H), worked(ell('wick', [0, 11, 0], [1.7, 1.3, 1.7], H), (x, y, z) => 0.16 * sin(y * 5 + x * 2 + z * 2))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wick' ? NIGHT[q.y > 11.4 ? 2 : 1] : q.tag === 'knob' ? gilt(q, 0.06) : q.y < 2.4 ? leather(q, -0.1) : abs(q.y - 3) < 0.5 || abs(q.y - 8.9) < 0.5 || abs(q.y - 5.6) < 0.3 ? gilt(q, 0.1) : wool(RED, q, 0.12)),
});
/** And its fire, from the wick: three tongues of it, and it does not keep still (src/entities/grand/farrows.js has which way is up). */
const FIRE = [0xb02c06, 0xe0560c, 0xf8901c, 0xffc040, 0xffe690];
const tongue = (x, z, h, r, k) => path('fire', [[x * 0.4, 0, z * 0.4], [x, h * 0.3, z], [x * 0.5 + 0.5 * sin(k), h * 0.62, z * 0.5 + 0.5 * cos(k)], [x * 0.8 - 0.4 * sin(k), h, z * 0.8]], r, 0.16);
const flame = () => ({
  K: 2.6, box: [-3.6, 3.6, -1.6, 11.4, -3.6, 3.6], blend: 0.7, core: FIRE[2],
  shapes: [ell('fire', [0, 1.2, 0], [2.3, 2.4, 2.3]), tongue(0, 0, 10.6, 1.7, 0.6), tongue(1.5, 0.5, 6.4, 1.1, 2.4), tongue(-1.3, 0.9, 7.6, 1.05, 4.2), tongue(-0.2, -1.6, 5.8, 1.05, 5.4)],
  paint: (q) => { if (q.d > 0) return 0; const k = q.y * 0.9 + hypot(q.x, q.z) * 0.9 + 1.4 * vnoise(q.x, q.y, q.z, 955); return (k < 2.6 ? FIRE[4] : k < 4.4 ? FIRE[3] : k < 6.6 ? FIRE[2] : k < 8.8 ? FIRE[1] : FIRE[0]) | GLOW; },
});

let form = null;
export function farrowsForm() {
  return (form ||= joinForms([], U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['head', () => carveForm(head())],
    ['tChest', () => carveForm(tChest())], ['tHips', () => carveForm(tHips())], ['tHead', () => carveForm(tHead())], ['tFore', () => carveForm(tFore())], ['tShin', () => carveForm(tShin())],
    ...[['R', 1], ['L', -1]].flatMap(([k, s]) => [
      [`arm${k}`, () => carveForm(arm(s)())], [`fore${k}`, () => carveForm(fore())], [`hand${k}`, () => carveForm(hand(s)())], [`thigh${k}`, () => carveForm(thighT(s)())], [`shin${k}`, () => carveForm(shinT(s)())], [`foot${k}`, () => carveForm(foot(s)())],
      [`tArm${k}`, () => carveForm(tArm(s)())], [`tHand${k}`, () => carveForm(tHand(s)())], [`tThigh${k}`, () => carveForm(tThigh(s)())], [`tFoot${k}`, () => carveForm(tFoot(s)())],
    ]),
    ['club', () => carveForm(club())], ['flame', () => carveForm(flame())],
  ]));
}
