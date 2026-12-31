import { both, carveForm, clamp01, ell, hoop, joinForms, less, loft, path, slab, vnoise } from '../giantForm.js';
import { boot, fist, foreArm, palm, skull, trunk, upperArm } from '../manForm.js';
import { DRIFT, DROWNED, HOAR, ICE, LEATHER, PALLID, SEAL, bronze, glow, ice, icicle, leather, pallid, plait, rimed, seal, wood, wool } from './rimePaint.js';

/**
 * A Rimewake Skald, carved in pieces over the kit's man: a long thin one in sealskin to the floor, white along every edge, with a hood that stands up to
 * a point as a wave does. A drawn face a long way back in it, with the green light in his eyes, and in his mouth when he opens that. He has a harp of
 * driftwood up against his shoulder, strung with ice, and ice has grown out of the top of it like horns. (How he goes about it: src/entities/grand/mobs/rimesinger.js.)
 */
const { abs, atan2, cos, hypot, max, PI, sin } = Math;
export const SKALD_U = 0.036;
const U = SKALD_U;
export const SKALD_BONES = { hip: 32, waist: 1.4, neck: [0, 14.2, 0.9], shoulder: [5.4, 11.4, 0], arm: 11, grip: 11.2, wrist: 11.2, leg: [2.5, 0, 0], thigh: 15.2, shin: 14.4, sole: 2.4 };
const H = { hard: true };
const NIGHT = [0x05080c, 0x0b1118, 0x141d27, 0x202d3a, 0x324352, 0x4e6474];

/* ------------------------------ what he has on ------------------------------ */

const YOKE = loft('mantle', 'y', [[2, 0, -0.4, 6.6, 5, 5.6], [6, 0, -0.4, 7.2, 5, 5.6], [10, 0, -0.5, 7, 4.6, 5.2], [13, 0, -0.2, 4.6, 3.9, 4.4], [15.6, 0, 0.2, 3.2, 3.4, 3.4]]);
const scallop = (x, z) => 3.6 + 1.5 * abs(sin(atan2(x, z) * 3.5)) + 2.6 * clamp01(1 - abs(x) / 5) * (z > 0 ? 1 : 0.2);
const chest = () => ({
  K: 1.8, box: [-8.6, 8.6, -3.4, 16.6, -7.4, 7], blend: 0.6, core: NIGHT[0],
  shapes: [
    ...trunk('robe', 0.86, 0.9),
    { tag: 'mantle', hard: true, d: (x, y, z) => max(abs(YOKE.d(x, y, z) - 0.24 * sin(atan2(x, z) * 9) * clamp01((11 - y) / 5)) - 0.55, scallop(x, z) - y, y - 15.4) },
    // Teeth, and the pegs of other harps, on a string.
    ...Array.from({ length: 9 }, (_, i) => { const t = (i - 4) / 4; const y = 6.4 + 4.4 * t * t; const z = 5.5 - 0.9 * t * t; return i % 2 ? path('peg', [[4.4 * t, y, z], [4.4 * t, y - 1.8, z + 0.3]], 0.36, 0.5, H) : path('tooth', [[4.4 * t, y, z], [4.5 * t, y - 1.5, z + 0.4], [4.8 * t, y - 2.8, z + 0.1]], 0.62, 0.16, H); }),
    path('cord', Array.from({ length: 9 }, (_, i) => { const t = (i - 4) / 4; return [4.8 * t, 6.6 + 4.7 * t * t, 5.3 - 0.9 * t * t]; }), 0.32, 0.32, H),
    icicle([-7.2, 6.2, 0.6], 2.6, 0.5), icicle([7.2, 6.4, 0.4], 2.2, 0.46), icicle([-5.8, 4.8, -4], 2.8, 0.5), icicle([5.6, 4.9, -4.2], 3.2, 0.52), icicle([0.4, 4.4, -5.8], 2.2, 0.46),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ice') return ice(q);
    if (tag === 'tooth') return pallid(q, 0.2);
    if (tag === 'peg') return bronze(q, 0.06);
    if (tag === 'cord') return LEATHER[2];
    if (tag === 'mantle') return y - scallop(x, z) < 1 ? HOAR[2 + (vnoise(x * 1.4, y, z * 1.4, 701) > 0.5 ? 1 : 0)] : rimed(q, seal(q, 0.2 * sin(atan2(x, z) * 9) * clamp01((11 - y) / 5)), 0.34);
    return wool(NIGHT, q);
  },
});
const hips = () => ({
  K: 1.6, box: [-6.6, 6.6, -5.4, 2.6, -5.4, 6], blend: 0.6, core: NIGHT[0],
  shapes: [
    loft('robe', 'y', [[-5, 0, 0, 4.4, 3.3, 3.4], [0, 0, 0, 4.7, 3.5, 3.4], [2.4, 0, 0, 4.3, 3.3, 3.2]]), hoop('belt', [0, 0.4, 0], 4.6, 0.75, 'y', { sq: 0.8, h: 1.3, hard: true }), slab('buckle', [0, 0.4, 4], [1.2, 1.2, 0.5], 0.4),
    path('belt', [[1, 0, 4.1], [1.7, -2.6, 4.7], [1.4, -5, 4.6]], 0.55, 0.45, { hard: true, flat: 1.5 }), ell('horn', [-4.8, -2, 1.6], [0.9, 1.5, 0.9], { hard: true, rot: [0.2, 0, 0.3] }), path('horn', [[-4.6, -2.6, 1.6], [-5.1, -4.2, 2.2], [-4.6, -4.9, 3.4]], 0.72, 0.25, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'buckle' ? bronze(q, 0.1) : q.tag === 'belt' ? leather(q, 0.12) : q.tag === 'horn' ? wood(q, q.x, q.y, 0.2) : wool(NIGHT, q)),
});

/** The robe down to his ankles, and the edge of it: that has stood in the ice. */
const HEM = -29.4;
const ragged = (x, z) => { const a = atan2(x, z); return HEM + 0.9 + 0.9 * sin(a * 6 + 1) + 1.7 * vnoise(a * 5, 0, 2, 703); };
const pleat = (x, z) => 0.55 * sin(atan2(x, z) * 9 + 0.4);
const BELL = loft('robe', 'y', [[HEM - 1, 0, 0.2, 9.4, 8.8, 9], [-18, 0, 0.1, 7.6, 7, 7], [-8, 0, 0, 6, 5.2, 5.2], [-1, 0, 0, 5, 4, 3.9], [1.8, 0, 0, 4.5, 3.5, 3.4]]);
const skirts = () => ({
  K: 1.4, box: [-10.6, 10.6, HEM - 0.8, 2, -10.4, 10.4], blend: 0.2, core: NIGHT[0],
  shapes: [{ tag: 'robe', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - pleat(x, z) * clamp01(-y / 12)) - 0.6, ragged(x, z) - y, y - 1.4) }],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z } = q;
    const e = y - ragged(x, z);
    if (e < 1.5) return HOAR[2 + (vnoise(x, y, z, 705) > 0.5 ? 1 : 0)];
    if (e < 5.4 && vnoise(x * 0.9, y * 0.5, z * 0.9, 707) > 0.3 + e * 0.1) return ICE[e < 3 ? 4 : 3];
    if (e > 7 && e < 8.4) return abs(((atan2(x, z) * 8 + 50) % 1) - 0.5) < 0.2 ? HOAR[2] : wool(NIGHT, q, 0.24);
    return wool(NIGHT, q, 0.24 * sin(atan2(x, z) * 9 + 0.4));
  },
});

/** The sealskin over that, from his shoulders to his calves, open before. */
const CLOAK = loft('seal', 'y', [[-38, 0, 0, 12.4, 6, 9], [-22, 0, 0, 10, 5, 6.6], [-8, 0, 0, 8.2, 4, 4.6], [0, 0, 0, 6.8, 3, 3.2], [2.4, 0, 0, 5, 2.4, 2.6]]);
const edge = (x) => -37 + 1.4 * sin(x * 0.8) + 0.05 * x * x + 1.6 * vnoise(x * 0.6, 3, 1, 709);
const wide = (y) => 1.6 + 0.06 * y;
const cloak = () => ({
  K: 1.35, box: [-13.4, 13.4, -38, 2.4, -10.4, 4], blend: 0.2, core: SEAL[0],
  shapes: [
    { tag: 'seal', hard: true, d: (x, y, z) => max(abs(CLOAK.d(x, y, z) - 0.5 * sin(x * 1.3) * clamp01(-y / 14)) - 0.62, z - wide(y), edge(x) - y, y - 1.6) },
    ...[-9.6, -6, -2, 2.6, 6.6, 10].map((x, i) => icicle([x, edge(x) + 0.9, -8.6 * Math.sqrt(Math.max(0.05, 1 - (x / 12) ** 2))], 1.6, 0.5)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ice') return ice(q);
    if (CLOAK.d(x, y, z) - 0.5 * sin(x * 1.3) * clamp01(-y / 14) < -0.3) return NIGHT[2];
    if (wide(y) - z < 1.3 || y - edge(x) < 1.4) return HOAR[2 + (vnoise(x, y, z, 711) > 0.55 ? 1 : 0)];
    // The spots of the beast it came off.
    const spot = vnoise(x * 0.62, y * 0.42, z * 0.62, 713);
    return rimed(q, spot > 0.7 ? SEAL[4] : seal(q, 0.22 * sin(x * 1.3) + 0.04), 0.16 + 0.5 * clamp01((-y - 22) / 16));
  },
});

/* ------------------------------ his head ------------------------------ */

const HOOD = [
  loft('hood', 'y', [[-2.4, 0, -0.6, 4.6, 4.6, 4.9], [1, 0, -0.4, 4.6, 4.7, 4.9], [5, 0, -0.5, 4.7, 5, 5.2], [8.6, 0, -1.2, 4, 4.7, 4.9], [11.6, 0, -2.4, 2.7, 3.6, 3.6]]),
  path('hood', [[0, 10, -2.2], [0, 14.4, -3.8], [0, 17.8, -6.6], [0, 18.2, -9.6]], 3.1, 0.6),
];
const mouthOf = ell('', [0, 3.6, 5.4], [3.1, 4.9, 4.4]);
const head = () => ({
  K: 2.4, box: [-5.8, 5.8, -3, 19.4, -11, 6.2], blend: 0.7, core: NIGHT[0],
  shapes: [
    ...skull({ nose: 1.1, brow: 1.25, ears: false, wide: 0.86 }), path('skin', [[0, -2.8, -0.6], [0, 2, -0.4]], 1.8, 1.7),
    ...HOOD.map((s) => less(s, mouthOf)),
    { tag: 'trim', hard: true, d: (x, y, z) => { const r = Math.min(...HOOD.map((s) => s.d(x, y, z))); return max(abs(r) - 0.6, abs(mouthOf.d(x, y, z)) - 0.55); } },
    ...[-2.2, -1.1, 0.1, 1.2, 2.3].map((x, i) => icicle([x, 8.1 - 0.2 * x * x, 4.7 - 0.1 * x * x], [1.5, 2.2, 1.4, 2.4, 1.3][i], 0.42)),
    icicle([0, 18, -9.8], 2.6, 0.52),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ice') return ice(q, 0.1);
    if (tag === 'trim') return rimed(q, HOAR[2], 0.6);
    if (tag === 'hood') return mouthOf.d(x, y, z) < 0.7 || (z > 0 && Math.min(...HOOD.map((s) => s.d(x, y, z))) < -0.8) ? SEAL[0] : rimed(q, seal(q, 0.04), 0.3);
    const [u, v] = [abs(x) - 1.35, y - 4.25];
    const e = hypot(u / 0.95, v / 0.75);
    if (z > 1.4 && e < 1.2) return e < 0.44 ? glow(3) : e < 0.68 ? glow(1) : DROWNED[0];
    // Gone hollow under the bones.
    if (z > 1.4 && y < 3.1 && abs(x) > 1.4) return DROWNED[2];
    return pallid(q, tag === 'nose' ? 0.06 : -0.2);
  },
});
/** His jaw, and the light behind it; and a beard that is all ice by the end of it. */
export const JAW = [0, 2.4, 0.4];
const jaw = () => ({
  K: 2.5, box: [-3.2, 3.2, -11.4, 1.6, -2, 6], blend: 0.5, core: DROWNED[0],
  shapes: [
    loft('skin', 'y', [[-2.2, 0, 1.8, 1.2, 1.3, 1.6], [-0.8, 0, 1.4, 2, 1.9, 2], [0.3, 0, 1, 2.2, 2.1, 2]]), ell('mouth', [0, 0.32, 2.2], [1.25, 0.42, 1.1], H),
    plait('beard', [[0, -1.6, 2.9], [0, -4.4, 4], [0.2, -7, 4]], 1.05, 0.62, 5), ...both((s) => path('beard', [[s * 1, -1, 2.7], [s * 1.5, -2.8, 3.5], [s * 1.1, -4.6, 4]], 0.7, 0.32, H)), icicle([0.2, -7.2, 4], 3.2, 0.6),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'mouth') return glow(2);
    if (q.tag === 'ice') return ice(q);
    if (q.tag === 'beard') return rimed(q, HOAR[q.shape.strand && q.shape.strand(q.x, q.y, q.z) > 0.8 ? 0 : 1], 0.3 + 0.5 * clamp01(-q.y / 6));
    return pallid(q, -0.2);
  },
});

/* ------------------------------ his arms and legs ------------------------------ */

const arm = (s) => () => ({
  K: 1.8, box: [-3.4, 3.4, -13, 3, -3.4, 3.4], blend: 0.6, core: NIGHT[0],
  shapes: [...upperArm('robe', s, 0.86), loft('robe', 'y', [[-12, 0, 0, 1.8, 1.9, 1.9], [-6, 0, 0, 2, 2.1, 2.1], [0, 0, 0, 2.2, 2.3, 2.3]])],
  paint: (q) => (q.d > 0 ? 0 : wool(NIGHT, q, 0.2 * sin(q.y * 1.9 + q.x))),
});
const fore = () => ({
  K: 2, box: [-2.4, 2.4, -11.4, 2.2, -2.4, 2.4], blend: 0.5, core: DROWNED[0],
  shapes: [...foreArm('skin', 0.76), path('skin', [[0, -7, 0], [0, -10.6, 0]], 0.95, 0.9), { tag: 'wrap', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.5 - 0.04 * (y + 8), abs(y + 6.6) - 2.8) }, hoop('ring', [0, -9.6, 0], 1.25, 0.32, 'y', H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ring' ? bronze(q, 0.1) : q.tag === 'wrap' ? (abs(((q.y * 0.7 + q.x * 0.1 + 20) % 1) - 0.5) < 0.12 ? NIGHT[1] : wool(NIGHT, q, 0.2)) : pallid(q, -0.12)),
});
/** What hangs from under his forearm. */
const sleeve = () => ({
  K: 1.5, box: [-3.4, 3.4, -14.6, 1.8, -3.2, 3.2], blend: 0.2, core: NIGHT[0],
  shapes: [{ tag: 'robe', hard: true, d: (x, y, z) => max(abs(loft('', 'y', [[-15, 0, 0, 2.5, 2.7, 2.7], [-7, 0, 0, 2.5, 2.7, 2.7], [1.6, 0, 0, 2, 2.1, 2.1]]).d(x, y, z) - 0.24 * sin(atan2(x, z) * 6)) - 0.5, -12.6 + 1.3 * sin(atan2(x, z) * 4) - y, y - 1.4) }, icicle([0, -13, 2], 1.4, 0.45), icicle([1.6, -12.6, -1.6], 1.2, 0.42), icicle([-1.8, -12.8, -1.2], 1.5, 0.45)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ice' ? ice(q) : q.y < -10.6 ? HOAR[1 + (vnoise(q.x, q.y, q.z, 717) > 0.45 ? 1 : 0)] : wool(NIGHT, q, 0.18 * sin(atan2(q.x, q.z) * 6))),
});
const bony = (q) => (q.d > 0 ? 0 : pallid(q, q.tag === 'finger' ? 0.06 : -0.08));
const handL = () => ({ K: 2.3, box: [-2.4, 2.4, -2.6, 2.2, -2.6, 2.6], blend: 0.4, core: DROWNED[1], shapes: fist(-1, 0.84), paint: bony });
const handR = () => ({ K: 2.4, box: [-2.4, 2.6, -5.4, 2.2, -2.8, 3.2], blend: 0.4, core: DROWNED[1], shapes: palm(1, 0.92), paint: bony });
const thigh = () => ({ K: 1.4, box: [-3, 3, -16.6, 2.2, -3, 3], blend: 0.8, core: NIGHT[0], shapes: [loft('robe', 'y', [[-16, 0, 0, 1.5, 1.6, 1.6], [-7, 0, 0, 1.9, 2, 2], [1.4, 0, 0, 2.3, 2.4, 2.4]])], paint: (q) => (q.d > 0 ? 0 : wool(NIGHT, q)) });
const shin = () => ({ K: 1.6, box: [-2.4, 2.4, -14.8, 2, -2.6, 2.6], blend: 0.8, core: NIGHT[0], shapes: [loft('wrap', 'y', [[-14.4, 0, 0, 1.2, 1.3, 1.3], [-7, 0, -0.1, 1.5, 1.5, 1.8], [1, 0, 0, 1.6, 1.7, 1.7]])], paint: (q) => (q.d > 0 ? 0 : abs(((q.y * 0.6 + 20) % 1) - 0.5) < 0.14 ? SEAL[0] : wool(SEAL, q, 0.1)) });
const foot = () => ({ K: 1.9, box: [-2.4, 2.4, -2.6, 2, -2.8, 5.8], blend: 0.4, core: SEAL[0], shapes: boot(1, { toe: 5.2, wide: 0.9 }).map((s) => ({ ...s, d: (x, y, z) => s.d(x, y - 0.6, z) })), paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? LEATHER[1] : rimed(q, seal(q, 0.1), 0.5)) });

/* ------------------------------ the harp ------------------------------ */

/** The harp, from his left fist, which is round one side of it: how far over the middle is; its strings, from where to where, and how far before the wood. */
export const HARP = { x: 4.2, low: -9, high: 11.6, z: 1.5, at: [-1.5, -0.5, 0.5, 1.5], yoke: 12.2 };
const box2 = (x, y, hw, hh, r) => { const a = abs(x) - hw + r; const b = abs(y) - hh + r; return hypot(max(a, 0), max(b, 0)) + Math.min(0, max(a, b)) - r; };
const harp = () => ({
  K: 2, box: [-2.2, 10.8, -16.6, 21.6, -2.4, 3.6], blend: 0.3, core: DRIFT[0],
  shapes: [
    // The box of it, that was a plank of the ship; and up from that its two arms, and what they carry.
    { tag: 'wood', hard: true, d: (x, y, z) => max(box2(x - HARP.x, y + 9.4, 3.7 + 0.05 * (y + 9.4), 6.4, 2.2), abs(z) - 1.25) }, { tag: 'lip', hard: true, d: (x, y, z) => max(abs(box2(x - HARP.x, y + 9.4, 3.7 + 0.05 * (y + 9.4), 6.4, 2.2)) - 0.4, abs(z) - 1.6) },
    path('wood', [[0.3, -4, 0], [0, 0, 0], [-0.2, 6, 0], [0.4, 12.2, 0]], 0.95, 0.9, H), path('wood', [[8.1, -4, 0], [8.5, 0, 0], [8.7, 6, 0], [8.2, 12.4, 0]], 0.95, 0.9, H),
    path('wood', [[-0.9, 11.4, 0], [2, 12.8, 0], [6.4, 12.9, 0], [9.6, 11.2, 0]], 1.15, 1.05, H), ...HARP.at.map((x) => path('peg', [[HARP.x + x * 1.25, 12.4, -1.7], [HARP.x + x * 1.25, 12.4, 1.9]], 0.36, 0.42, H)),
    slab('bridge', [HARP.x, HARP.low - 1.6, 1.6], [2.4, 0.45, 0.6], 0.2), slab('tail', [HARP.x, -14.4, 1.4], [1.4, 1, 0.5], 0.3),
    // What has grown out of the top of it.
    path('ice', [[0, 11.6, 0], [-0.6, 15.4, -0.2], [0.8, 20.8, -0.5]], 1.25, 0.2, H), path('ice', [[8.4, 11.6, 0], [9.2, 15, -0.3], [8.4, 18.6, -0.4]], 1.2, 0.2, H), path('ice', [[2, 12.6, 0], [1.9, 16.8, 0.2]], 0.8, 0.16, H), path('ice', [[6.2, 12.6, 0], [6.8, 15.8, 0.2]], 0.75, 0.16, H),
    icicle([1.8, -15.2, 0.4], 1.2, 0.5), icicle([5.4, -15.4, 0.2], 1.1, 0.5),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ice') return ice(q);
    if (tag === 'peg') return pallid(q, 0.1);
    if (tag === 'bridge' || tag === 'tail') return bronze(q, 0.06);
    if (tag === 'lip') return wood(q, x, y, 0.26);
    // A ship is cut in the face of it, under the strings.
    if (z > 0.7 && y < -4) { const [a, b] = [x - HARP.x, y + 12.4]; if (abs(b - 0.12 * a * a) < 0.36 && abs(a) < 3) return DRIFT[0]; const r = hypot(a, y + 7.4); if (r < 1.2) return NIGHT[0]; if (r < 1.7) return DRIFT[5]; }
    return rimed(q, wood(q, x, y, 0), 0.2 + 0.3 * clamp01((y - 8) / 6));
  },
});
const strings = () => ({
  K: 2.6, box: [HARP.x - 3, HARP.x + 3, HARP.low - 5.2, HARP.high + 1.2, 0.6, 2.6], blend: 0.1, core: ICE[4],
  shapes: HARP.at.map((x) => path('string', [[HARP.x + x * 0.5, -14, 1.5], [HARP.x + x * 0.9, HARP.low - 1.6, 1.9], [HARP.x + x * 1.25, HARP.high + 0.8, 1.3]], 0.2, 0.2, H)), paint: (q) => (q.d > 0.06 ? 0 : glow(1)), shell: 0.1,
});
/** What he throws: `long` of ice, its point up, with splinters of itself at the foot of it. */
export const SHARD = { long: 12 };
const shard = () => ({
  K: 2.2, box: [-3, 3, -5, 9.6, -3, 3], blend: 0.1, core: ICE[3],
  shapes: [
    path('ice', [[0, -3.6, 0], [0, 0.6, 0], [0, 9, 0]], 1.45, 0.12, { hard: true, pow: 1.5 }), path('ice', [[0.4, -3, 0.4], [1.7, 2.8, 0.9]], 0.75, 0.12, H), path('ice', [[-0.5, -3, 0.2], [-1.9, 1.6, -0.5]], 0.72, 0.12, H), path('ice', [[0, -3, -0.5], [0.3, 1.9, -1.8]], 0.66, 0.12, H), path('ice', [[0, -2.8, 0.4], [-0.5, 1.4, 1.7]], 0.56, 0.12, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : abs(q.x) < 0.34 && q.y < 4.6 ? glow(q.y > 0 ? 2 : 1) : ice(q, 0.12)),
});
export const SKALD_AT = { cloak: [0, 12.4, -2.4], sleeve: [0, -0.6, 0] };

let form = null;
export function skaldForm() {
  return (form ||= joinForms([], U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['cloak', () => carveForm(cloak())], ['head', () => carveForm(head())], ['jaw', () => carveForm(jaw())],
    ['armR', () => carveForm(arm(1)())], ['armL', () => carveForm(arm(-1)())], ['foreR', () => carveForm(fore()), { twin: 'foreL' }], ['sleeve', () => carveForm(sleeve())], ['handR', () => carveForm(handR())], ['handL', () => carveForm(handL())],
    ['thighR', () => carveForm(thigh()), { twin: 'thighL' }], ['shinR', () => carveForm(shin()), { twin: 'shinL' }], ['footR', () => carveForm(foot()), { twin: 'footL' }],
    ['harp', () => carveForm(harp())], ['strings', () => carveForm(strings())], ['shard', () => carveForm(shard())],
  ]));
}
