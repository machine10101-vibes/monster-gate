import { both, carveForm, clamp01, ell, hoop, joinForms, loft, path, plates, slab, toneAt, vnoise } from '../giantForm.js';
import { around, boot, cut, fist, foreArm, lit, shin as shinOf, skull, thigh as thighOf } from '../manForm.js';
import { DRIFT, DROWNED, FLAX, HOAR, ICE, LEATHER, MADDER, PELT, SEA_IRON, WOAD, bronze, drowned, glow, gold, ice, icicle, leather, nub, pelt, rimed, rings, seaIron, tufts, wood, wool } from './rimePaint.js';

/**
 * Jarl Hrodvar, the Icebound, carved in pieces over the kit's man: twice as tall as a hunter and as broad as a door, and half of him has not come up out of the sea. The ice
 * has his left shoulder and all that arm; there is a skull in it, and a sword that was somebody's, and the hand of a man who was trying to get out. The rest is
 * mail with gold at the hem of it, a black bear's fur, rings on his arm for every ship he took, and for a cloak the sail of the last. On his helm is the
 * dragon off the prow. His beard has frozen as it dripped. One unit is HRODVAR_U metres; +z is the way he faces, the axe is on +x.
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
export const HRODVAR_U = 0.036;
const U = HRODVAR_U;
export const HRODVAR_BONES = { hip: 28.6, waist: 1.6, neck: [0, 15.4, 0.7], shoulder: [8.8, 12.4, -0.2], arm: 10.8, grip: 11.4, wrist: 10.4, leg: [3.8, 0, 0], thigh: 13.4, shin: 12.4, sole: 2.8 };
const H = { hard: true };
const TAU = PI * 2;
const FUR = [0x0a0909, 0x171413, 0x272220, 0x3b3431, 0x554b45, 0x7a6d64];
const SAIL = [0x3c3a36, 0x58554e, 0x787468, 0x989384, 0xb4ae9c];

/** A crystal of ice from `a` to its point at `b`, `r` through: six sides, no two alike. */
const crystal = (a, b, r, i = 0, tag = 'ice') => {
  const v = b.map((c, k) => c - a[k]);
  const long = hypot(...v);
  const u = v.map((c) => c / long);
  const w = abs(u[1]) > 0.9 ? [0, -u[2], u[1]] : [u[2], 0, -u[0]];
  const wl = hypot(...w);
  for (let k = 0; k < 3; k++) w[k] /= wl;
  const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const sides = Array.from({ length: 6 }, (_, k) => { const n = (k + 0.3 * sin(i * 3.1 + k * 2.3)) * (PI / 3) + i; return [cos(n), sin(n), r * (0.86 + 0.14 * sin(i * 1.7 + k * 4.1)), 1.5 + 0.7 * sin(i + k * 1.9)]; });
  return { tag, hard: true, i, d(x, y, z) {
    const p = [x - a[0], y - a[1], z - a[2]];
    const t = p[0] * u[0] + p[1] * u[1] + p[2] * u[2];
    const [c, e] = [p[0] * w[0] + p[1] * w[1] + p[2] * w[2], p[0] * m[0] + p[1] * m[1] + p[2] * m[2]];
    let d = -t;
    for (const [cn, sn, h, steep] of sides) { const o = c * cn + e * sn; d = max(d, o - h, (o * steep + t - long) / sqrt(1 + steep * steep)); }
    return d;
  } };
};
/** Mail, and more of the frost on it the nearer it is to what has his arm. */
const mail = (q, more = 0) => rimed(q, rings(q, more - 0.1), clamp01(0.05 - 0.05 * q.x));
const sealed = (q, more = 0) => pelt(q, more, FUR);

/* ------------------------------ the ice he is in ------------------------------ */

/** What is in the ice on his shoulder: how near a point is to any of it. */
const DROWNED_IN = [
  ell('in', [-3.4, 4.6, 5], [2.5, 2.8, 2.2], H), slab('in', [-3.4, 2, 5.6], [1.3, 1.1, 1.3], 0.3), path('in', [[-8.6, 9, 1], [-7, -3, 4]], 0.7, 0.5, H), path('in', [[-10.6, 5.6, 1.8], [-6.4, 6.4, 3]], 0.6, 0.6, H),
  path('in', [[-1, 10, -4], [-6, 2, -5.6], [-4, -3, -5]], 1.1, 0.8, H), hoop('in', [-6.6, 3, -5.4], 3.4, 0.8, 'z', H),
];
const inIt = (x, y, z) => { let d = 99; for (const s of DROWNED_IN) d = min(d, s.d(x, y, z)); return d; };
/** Clear, and by its faces: dark where they turn from the light, and white along the edge of one here and there. */
const FLAW = plates(5.4, 805, 1.6);
const clear = (q, more = 0) => { const f = FLAW(q.x, q.y, q.z); return f.edge < 0.035 ? ICE[4] : toneAt(ICE, clamp01(0.36 + 0.24 * q.ny + 0.13 * q.nz + 0.09 * q.nx + (f.id - 0.5) * 0.18 - 0.3 * q.crease + more)); };
const berg = (q, more = 0) => {
  const d = inIt(q.x, q.y, q.z);
  return d < 0.5 ? WOAD[1] : d < 1.4 ? ICE[0] : d < 2.1 ? ICE[1] : clear(q, more);
};
/** In place about the top of his left arm (that is out to -x). */
const SHOULDER = [
  ell('ice', [-1.6, 1.4, 0], [7, 6.4, 7.2]), crystal([-2, -1, 1], [-13.4, 12.6, -1], 4, 1), crystal([-1, 0, -1], [-5.4, 18.6, -3.6], 4.2, 2), crystal([-2, 0, 1], [-10.4, 5.2, 9.4], 3.7, 3), crystal([-2, 0, -2], [-12, 4.2, -8.6], 3.6, 4),
  crystal([0, 0, 2], [-1.4, 11.4, 7.6], 3.2, 5), crystal([0, 1, -3], [2.4, 12, -7], 3, 6), crystal([-3, 2, 0], [-15.2, 1.6, 1.4], 3.2, 7), crystal([-1, 3, 0], [-9.4, 15.8, 3.6], 2.5, 8), crystal([-2, 3, -1], [-12.4, 9, -5.4], 2.3, 9), crystal([-2, 0, 0], [-8.6, -7.4, 4.4], 2.8, 10), crystal([-2, 0, 0], [-8, -7, -5], 2.8, 11),
];
const shoulder = () => ({
  K: 1.75, box: [-17, 6.4, -9.4, 22, -11, 12.4], blend: 0.3, core: ICE[0],
  shapes: [
    ...SHOULDER, ...[[-6, -5, 5, 5], [-9.6, -2, 1.4, 6.4], [-8, -4, -3.6, 5], [-3.4, -4, 6.2, 4]].map(([x, y, z, l]) => icicle([x, y, z], l, 1)),
    // A sword that is in it to the grip; and he nearly had his arm out.
    path('grip', [[-9.2, 11.8, 0], [-10.2, 17.4, -1.4]], 0.62, 0.62, H), slab('hilt', [-9.1, 11.8, 0.1], [2.9, 0.62, 0.7], 0.2, { rot: [0, 0, 0.18] }), ell('hilt', [-10.4, 18.4, -1.6], [1.4, 1.1, 1], H),
    path('dead', [[-0.8, 9, 3.4], [0.4, 14.6, 4.6], [0, 16.4, 5.2]], 1.05, 0.95, H), slab('dead', [0, 17.4, 5.4], [1.25, 1.2, 0.62], 0.3, { rot: [-0.3, 0, 0] }), ...[-1.05, -0.35, 0.35, 1.05].map((x, i) => path('dead', [[x, 18.3, 5.5], [x * 1.25, 19.9 + (i % 3) * 0.35, 5.9], [x * 1.3, 20.8 + (i % 2) * 0.5, 7]], 0.42, 0.3, H)), path('dead', [[1.1, 17, 5.4], [2.3, 17.8, 6], [2.5, 18.8, 6.6]], 0.45, 0.32, H),
    hoop('cuff', [0.3, 13.8, 4.5], 1.35, 0.4, 'y', { h: 1.1, hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { tag } = q;
    if (tag === 'grip') return abs((q.y * 0.9) % 1 - 0.5) < 0.17 ? LEATHER[1] : leather(q, 0.08);
    if (tag === 'hilt') return gold(q, -0.1);
    if (tag === 'cuff') return bronze(q, 0.04);
    if (tag === 'dead') return rimed(q, toneAt(DROWNED, lit(q, 0.02)), 0.16);
    return rimed(q, berg(q), -0.1);
  },
});
/** Where it goes when it goes: cracks right through it, and what is in there shows. */
const CRACK = plates(5.2, 811, 1.3);
const veined = (of, box, K = 1.6) => () => ({
  K, box, blend: 0.1, core: glow(1),
  shapes: [{ tag: 'vein', hard: true, d: (x, y, z) => { let d = 99; for (const s of of) d = min(d, s.d(x, y, z)); return abs(d) > 1.2 ? max(abs(d) - 0.5, 0.2) : max(abs(d - 0.12) - 0.42, (CRACK(x, y, z).edge - 0.1) * 3); } }],
  paint: (q) => (q.d > 0 ? 0 : glow(CRACK(q.x, q.y, q.z).edge < 0.07 ? 3 : 2)),
});

const FOREICE = [
  loft('ice', 'y', [[-9.4, 0, 0, 2.5, 2.6, 2.6], [-6, 0, 0, 3.4, 3.5, 3.2], [-2, 0, 0, 3.6, 3.7, 3.6], [1.4, 0, 0, 3, 3.2, 3.2]]), crystal([-1, -3, 0], [-7.8, 3.6, -2.6], 2.4, 21), crystal([-1, -6, 0], [-6.6, -1, 3.4], 2, 22), crystal([0, -4, -1], [-2.6, 1.8, -7.6], 2.3, 23), crystal([0, -7, 0], [-1, -2.6, 5.6], 1.8, 24), crystal([-1, -7.6, 0], [-5.6, -5.6, -2.4], 1.6, 25),
];
const foreL = () => ({
  K: 1.9, box: [-9, 4.6, -12.2, 5, -9, 7], blend: 0.4, core: ICE[0],
  shapes: [...FOREICE, path('skin', [[0, -8, 0], [0, -11, 0]], 1.7, 1.5), ...[[-2.2, -8.6, 1.4], [1.6, -8.4, -1.6]].map((p) => icicle(p, 3, 0.7)), hoop('gold', [0, -4.6, 0], 3.2, 0.62, 'y', { h: 1.3, hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? drowned(q) : q.tag === 'gold' ? rimed(q, gold(q, -0.1), 0.24) : rimed(q, clear(q), -0.06)),
});

/* ------------------------------ his trunk ------------------------------ */

const TRUNK = loft('mail', 'y', [[-4, 0, 0, 6.7, 5.6, 5], [0, 0, 0.1, 6.5, 5.9, 4.9], [4, 0, 0.1, 7, 5.7, 5], [8, 0, 0, 8.2, 5.8, 5.4], [11, 0, -0.2, 8.6, 5.3, 5.3], [13.2, 0, -0.3, 6.8, 4.2, 4.6], [15, 0, 0, 3.8, 3, 3.2]]);
const FROST = [ell('ice', [-6.4, 11, 0.6], [4.6, 5, 6.4]), crystal([-5, 11, 3], [-1.8, 4.6, 7.4], 2.7, 31), crystal([-6, 9, 3], [-6.4, 0.6, 7], 2.5, 32), crystal([-6, 10, -3], [-3.4, 3, -7.4], 2.8, 33), crystal([-5, 12, 2], [1.6, 9.6, 6.6], 2.1, 34)];
const strap = (x, y) => x * 0.78 - (y - 6) * 0.62;
const chest = () => ({
  K: 1.75, box: [-13, 14.4, -4.4, 20.4, -10.6, 10], blend: 0.6, core: SEA_IRON[0],
  shapes: [
    TRUNK, path('skin', [[0, 13.4, -0.2], [0, 17.6, 0.6]], 2.7, 2.35), ...both((s) => path('mail', [[s * 3, 13.2, -0.2], [s * 8.8, 12.4, -0.2]], 2.4, 2.7)), ...FROST,
    // A black bear over his shoulders; what is on the right of it is dry.
    loft('fur', 'y', [[9.8, 1, -1.2, 11, 4.4, 6.8], [12.4, 0.8, -1.2, 11, 4.9, 6.8], [15, 0.4, -1, 8, 4.8, 5.8], [17.4, 0.2, -0.8, 5, 3.6, 4.6]]),
    ...tufts(26, (t, i) => { const a = -0.2 + t * (TAU - 1.5); return [[1 + 10.8 * sin(a), 11.4 + 0.9 * (i % 2), -1.2 + 6 * cos(a)], 5 + 1.4 * ((i * 5) % 3), 1.9, 1 * sin(a), 0.7 * cos(a)]; }),
    ...tufts(18, (t, i) => { const a = 0.4 + t * (TAU - 0.8); return [[0.4 + 7.8 * sin(a), 15.6 + 0.5 * (i % 2), -1 + 4.9 * cos(a)], 3.6, 1.5, 1.7 * sin(a), 1.1 * cos(a)]; }),
    // Gold on a strap from his right shoulder, and a ship on the clasp.
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.4) - 0.5, abs(strap(x, y)) - 1.3, -y - 2, y - 13, -z) }, ell('gold', [1.2, 7.4, 6.4], [2.5, 2.5, 0.9], H), hoop('gold', [1.2, 7.4, 6.9], 2.2, 0.42, 'z', H), nub('gem', [1.2, 7.4, 7.3], 0.95),
    ...[[4.6, 11.4], [-1.6, 3.6], [-4, 0.8]].map(([x, y]) => nub('gold', [x, y, y > 9 ? 5.9 : 6.4], 0.85)),
    ...[[-3.4, 7.6, 6.8, 3], [-5.2, 6.4, 6.6, 4.4], [-7, 7, 5.6, 3.6]].map(([x, y, z, l]) => icicle([x, y, z], l, 0.62)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { tag } = q;
    if (tag === 'skin') return drowned(q);
    if (tag === 'ice') return rimed(q, clear(q), -0.06);
    if (tag === 'gem') return glow(2);
    if (tag === 'gold') return gold(q, -0.06);
    if (tag === 'strap') return abs(abs(strap(q.x, q.y)) - 0.98) < 0.24 ? gold(q, -0.2) : leather(q, 0.08);
    if (tag === 'fur' || tag === 'lock') return rimed(q, sealed(q, tag === 'lock' ? 0.14 : 0), clamp01(0.12 - 0.05 * q.x));
    return mail(q, 0.04);
  },
});

const BELT = loft('belt', 'y', [[-3, 0, 0, 7.2, 6.1, 5.6], [0.6, 0, 0, 6.7, 5.9, 5.2], [3, 0, 0, 6.4, 5.7, 5]]);
const hips = () => ({
  K: 1.75, box: [-10.6, 10.6, -13, 3.4, -8.4, 9.2], blend: 0.6, core: SEA_IRON[0],
  shapes: [
    loft('mail', 'y', [[-5.6, 0, 0, 6.6, 5.2, 5.2], [-1, 0, 0, 6.4, 5.5, 5], [2.6, 0, 0, 6, 5.1, 4.6]]),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(BELT.d(x, y, z)) - 0.6, abs(y + 0.1) - 1.7) },
    // A ship on the buckle: her hull, her mast; and a ring for each of her shields.
    slab('gold', [0, -0.1, 6.5], [2.9, 2.2, 0.5], 0.4), hoop('dark', [0, 0.9, 7], 1.9, 0.36, 'z', { h: 0.5, hard: true }), slab('dark', [0, 0.6, 7], [0.24, 1.6, 0.4], 0.1), ...both((s) => nub('gold', [s * 4.7, -0.1, 5.4], 0.95)), ...both((s) => nub('gold', [s * 6.6, -0.1, 2.6], 0.9)),
    path('strap', [[-1.4, -1.6, 6.5], [-2, -6, 7.6], [-1.7, -11.6, 8]], 0.75, 0.6, { hard: true, flat: 1.7 }), nub('gold', [-1.7, -11.8, 8], 0.85),
    // His knife, crossways; and a dead man's keys.
    path('sheath', [[6.2, -2.8, 4.8], [2.4, -5.2, 7]], 0.9, 0.7, H), path('grip', [[6.2, -2.8, 4.8], [8.4, -1.5, 3.4]], 0.6, 0.72, H), hoop('gold', [6, -2.9, 4.9], 0.95, 0.3, 'x', { h: 0.8, hard: true }),
    crystal([-6, 0, 0], [-8.4, -8.6, 2.2], 2.3, 41), crystal([-5.6, 0, -2], [-7.2, -6.6, -4.8], 2, 42), icicle([-6, -4, 3.4], 5, 0.8),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'gold') return gold(q, -0.08);
    if (q.tag === 'dark') return LEATHER[1];
    if (q.tag === 'ice') return rimed(q, clear(q), -0.06);
    if (q.tag === 'belt') return leather(q, abs(abs(q.y + 0.1) - 1.36) < 0.24 ? 0.3 : 0.04);
    return q.tag === 'mail' ? mail(q) : q.tag === 'grip' ? wood(q, q.y, q.x) : leather(q, 0.12);
  },
});

/** Mail to his knees with gold along the hem, and under it madder wool, with a band woven on it. */
const HANG = loft('skirt', 'y', [[-18, 0, 0, 10.8, 10, 9.4], [-9, 0, 0, 9, 8.3, 7.7], [-1, 0, 0, 7, 6, 5.7], [2, 0, 0, 6.2, 5.2, 4.8]]);
const fold = (x, z) => 0.5 * sin(atan2(x, z) * 10);
const hem = (x, z) => -17 + 1.1 * sin(atan2(x, z) * 10 + 1) + (vnoise(x * 0.5, 1, z * 0.5, 821) > 0.62 ? 1.8 : 0);
const edge = (x, z) => -12.4 + 0.7 * sin(atan2(x, z) * 5);
const skirts = () => ({
  K: 1.6, box: [-12, 12, -19.4, 2, -11, 11.4], blend: 0.2, core: MADDER[0],
  shapes: [
    { tag: 'wool', hard: true, d: (x, y, z) => max(abs(HANG.d(x, y, z) - fold(x, z) * clamp01(-y / 9) + 0.6) - 0.45, hem(x, z) - y, y - 1) },
    { tag: 'mail', hard: true, d: (x, y, z) => max(abs(HANG.d(x, y, z) - 0.5 - fold(x, z) * 0.6 * clamp01(-y / 9)) - 0.55, edge(x, z) - y, y - 1, (z > 0 ? 0.9 - 0.1 * (y + 4) : -9) - abs(x)) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'mail') return q.y - edge(q.x, q.z) < 1.3 ? gold(q, -0.16) : mail(q);
    const e = q.y - hem(q.x, q.z);
    const n = atan2(q.x, q.z) * 7;
    if (e < 0.8) return toneAt(HOAR, lit(q, -0.1));
    return e > 1.6 && e < 3.4 ? toneAt(FLAX, lit(q, abs(n - floor(n) - 0.5) * 2 > (e - 1.6) / 1.8 ? -0.12 : -0.42)) : wool(MADDER, q, 0.04 + 0.3 * sin(atan2(q.x, q.z) * 10));
  },
});

/* ------------------------------ his head ------------------------------ */

const DOME = ell('helm', [0, 6.2, -0.3], [4.7, 5.3, 5.3]);
const EYE = [1.55, 4.4];
const SCRUFF = [[0, 6.4, -5.2], [0, 11, -4], [0, 13.2, 0], [0, 14, 3.8], [0, 16.6, 6.2], [0, 19.6, 6.4]];
const NECK = path('drake', SCRUFF, 1.8, 1.6);
const head = () => ({
  K: 2.25, box: [-7, 7, -5.4, 25.6, -8, 15.4], blend: 0.5, core: DROWNED[0],
  shapes: [
    path('skin', [[0, -2.6, -0.2], [0, 2, -0.2]], 2.2, 2.2), ...skull({ nose: 0.9, brow: 0.9, wide: 1.1, ears: false }), ell('skin', [0, 1, 2.4], [1.7, 1.2, 1.3]),
    // White hair out from under it, in ropes.
    ...both((s) => [path('hair', [[s * 3.7, 5, 0.6], [s * 4.5, 1, 1], [s * 4.8, -4.6, 2.2]], 1.15, 0.5), path('hair', [[s * 3, 5, -3], [s * 4.4, 0, -3.4], [s * 5, -4.4, -2.6]], 1.4, 0.6)]).flat(), ell('hair', [0, 1.6, -3], [3.9, 4.2, 2.4]),
    cut(DOME, (x, y, z) => 5.9 - 0.2 * max(0, z) - y),
    { tag: 'crown', hard: true, d: (x, y, z) => max(abs(DOME.d(x, y, z) - 0.4) - 0.6, abs(y - 6.7) - 0.95) },
    { tag: 'crown', hard: true, d: (x, y, z) => max(abs(DOME.d(x, y, z) - 0.35) - 0.5, abs(z) - 0.6, 6 - y) },
    // Round each eye, and down his nose.
    ...both((s) => hoop('mask', [s * 1.62, 4.35, 3.95], 1.35, 0.44, 'z', { h: 0.9, hard: true })), slab('mask', [0, 3.9, 4.7], [0.5, 1.9, 0.45], 0.2, { rot: [-0.14, 0, 0] }), ...both((s) => slab('cheek', [s * 3.85, 2.9, 1.1], [0.42, 2.9, 1.9], 0.4, { rot: [0.1, s * -0.1, s * 0.12] })),
    ...both((s) => nub('gold', [s * 4.8, 6.7, 1.2], 0.85)), nub('gem', [0, 7, 5.3], 0.95), hoop('gold', [0, 7, 5.05], 1, 0.36, 'z', H),
    // The dragon off his ship: up the back of the helm and over it, and looking where he looks.
    NECK, ell('drake', [0, 20.4, 7.2], [2.3, 2.2, 2.9]), path('drake', [[0, 20.9, 8.4], [0, 21.2, 11.4], [0, 22.1, 13.8]], 1.75, 0.95, { hard: true, flat: 1.15 }), path('drake', [[0, 19, 8], [0, 17.7, 10.2], [0, 17.8, 12.2]], 1.15, 0.6, H),
    ...both((s) => path('fang', [[s * 0.8, 20.6, 11.4], [s * 0.8, 19, 11.7]], 0.36, 0.14, H)), ...both((s) => path('fang', [[s * 0.55, 18.3, 10.8], [s * 0.55, 19.6, 10.9]], 0.3, 0.12, H)), path('tongue', [[0, 19.4, 8.6], [0, 19.6, 11], [0, 19, 13.2]], 0.4, 0.22, H),
    ...both((s) => path('horn', [[s * 1.1, 21.8, 6.6], [s * 1.9, 23.6, 4.4], [s * 1.7, 24.2, 1.8]], 0.72, 0.2, H)), ...both((s) => nub('eye', [s * 1.95, 21.3, 8.8], 0.72)),
    ...[[8.6, -5.6], [11.4, -4.7], [13.8, -2.4], [15.2, 1.2], [17.2, 3.9], [19.6, 4.7]].map(([y, z], i) => path('mane', [[0, y - 0.6, z + 0.8], [0, y + 1.1, z - 0.9 - 0.1 * i]], 0.95, 0.24, { hard: true, flat: 0.6 })),
    ...[[0, 17.4, 11, 3], [0.5, 12.4, 2.6, 2.4], [-0.9, 14.6, 5, 2.6]].map(([x, y, z, l]) => icicle([x, y, z], l, 0.4)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'hair') return toneAt(FLAX, clamp01(0.36 + 0.34 * vnoise(x * 2.2, y * 0.4, z * 2.2, 823) + 0.2 * q.ny - 0.4 * q.crease));
    if (tag === 'crown' || tag === 'gold') return gold(q, tag === 'crown' && y < 7.6 && y > 5.8 && abs(((atan2(x, z) * 4.2) % 1 + 1) % 1 - 0.5) < 0.16 ? -0.4 : -0.06);
    if (tag === 'gem' || tag === 'eye') return glow(tag === 'eye' ? 3 : 2);
    if (tag === 'mask') return bronze(q, 0.12);
    if (tag === 'fang' || tag === 'horn') return toneAt(FLAX, lit(q, 0.04));
    if (tag === 'tongue') return toneAt(MADDER, lit(q, 0.2));
    if (tag === 'mane') return gold(q, -0.14);
    if (tag === 'ice') return ice(q, 0.1);
    if (tag === 'drake') { const n = NECK.along(x, y, z) * 15; return rimed(q, y > 18.4 ? wood(q, x, z, abs(y - 19.6) < 0.3 ? -0.4 : 0.06) : abs(n - floor(n) - 0.5) > 0.4 ? DRIFT[0] : wood(q, x, y, 0.02), 0.3); }
    if (tag === 'helm') return rimed(q, seaIron(q, 0.02), 0.2);
    if (tag === 'cheek') return rimed(q, seaIron(q, 0.06), 0.1);
    if (z > 1.5) {
      const u = abs(x) - EYE[0];
      const v = y - EYE[1];
      if (hypot(u, v) < 1.25) return hypot(u * 0.8, v * 1.4) < 0.62 ? glow(3) : hypot(u * 0.8, v * 1.2) < 0.92 ? glow(1) : DROWNED[0];
    }
    return drowned(q, 0.02);
  },
});
/** His beard: it was running with water. It hangs from his lip to his breast. */
export const BEARD = { at: [0, 2.2, 3.6], long: 13 };
const beard = () => ({
  K: 2.1, box: [-5.4, 5.4, -BEARD.long - 0.8, 2.4, -2.8, 4.6], blend: 0.3, core: ICE[0],
  shapes: [
    ell('hair', [0, -1.8, 0.4], [3.5, 2.6, 1.7]), ...both((s) => path('hair', [[s * 0.3, 0.8, 1.5], [s * 2, 0.2, 1.4], [s * 3.4, -1.8, 0.6]], 0.85, 0.5)), ...both((s) => path('hair', [[s * 3.6, 1.8, -1.6], [s * 3.4, -1.4, -0.4]], 1, 1)),
    ...[[0, 11.4, 1.35], [-1.5, 10, 1.15], [1.6, 9.2, 1.15], [-3, 7.4, 1], [3.1, 6.6, 1], [-0.8, 7.6, 0.9], [0.9, 8.4, 0.95], [-4.1, 4.6, 0.75], [4.1, 4.2, 0.75], [2.4, 5.6, 0.7], [-2.2, 5.8, 0.7]].map(([x, l, r], i) => ({ ...icicle([x, -1.7 + 0.12 * abs(x), 0.9 - 0.14 * abs(x) + (i > 4 ? 0.7 : 0)], l, r, x * 0.12, 0.5), i })),
    hoop('ring', [0, -6.4, 1.2], 1.1, 0.42, 'y', { h: 1.3, hard: true }), hoop('ring', [-3.05, -4.6, 0.6], 0.85, 0.36, 'y', { h: 1, hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'ring') return gold(q, -0.04);
    if (q.tag === 'hair') return toneAt(FLAX, clamp01(0.3 + 0.4 * vnoise(q.x * 2.4, q.y * 0.4, q.z * 2, 827) + 0.2 * q.ny - 0.3 * q.crease));
    return toneAt(ICE, lit(q, 0.16 - 0.03 * q.y + (vnoise(q.x * 2, q.y * 0.3, q.z * 2, 829) - 0.5) * 0.3));
  },
});

/* ------------------------------ his arms and legs ------------------------------ */

/** His right arm is his own, and there is a ring on it for every ship. */
const armR = () => ({
  K: 1.9, box: [-5, 5.6, -12.4, 4.6, -5, 5], blend: 0.8, core: DROWNED[0],
  shapes: [
    ell('skin', [0.5, -1, 0], [3.7, 4.2, 3.7]), loft('skin', 'y', [[-11.6, 0, 0, 2.5, 2.6, 2.6], [-8.6, 0, 0.1, 2.7, 2.9, 2.7], [-5, 0.2, 0.3, 3.2, 3.6, 3], [0, 0.2, 0, 3.2, 3.4, 3.3]]),
    loft('mail', 'y', [[-4.6, 0.3, 0, 4, 4.2, 4], [-1, 0.3, 0, 4.1, 4.3, 4.1], [2.4, 0.2, 0, 3.6, 3.8, 3.7], [4, 0, 0, 2.2, 2.4, 2.4]]),
    ...[[-6.4, 3.35], [-7.7, 3.15], [-10.1, 2.9]].map(([y, r]) => hoop('gold', [0.1, y, 0.15], r, 0.52, 'y', { h: y > -9 ? 0.8 : 1.5, hard: true })), ...both((s) => nub('gold', [s * 0.9, -6.4, 3.8], 0.75)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'gold') return gold(q, -0.04);
    if (q.tag === 'mail') return q.y < -3.6 ? gold(q, -0.2) : rings(q, 0.04);
    // What was put on him with a needle, in the south: it goes round and round.
    const n = q.y * 0.36 + around(q) * 0.32;
    return q.y < -4.6 && abs(n - floor(n) - 0.5) < 0.11 ? WOAD[2] : drowned(q, 0.04);
  },
});
const armL = () => ({
  K: 1.75, box: [-6, 5, -12.6, 4, -5.4, 5.4], blend: 0.6, core: ICE[0],
  shapes: [loft('ice', 'y', [[-12, 0, 0, 3, 3.2, 3.2], [-8, 0, 0, 3.4, 3.7, 3.5], [-3, -0.3, 0, 4.1, 4.2, 4.2], [2.6, 0, 0, 3.3, 3.4, 3.4]]), crystal([0, -6, 0], [-4.6, -12, 3.2], 2, 51), crystal([0, -5, 0], [-4.4, -11, -3.4], 2, 52)],
  paint: (q) => (q.d > 0 ? 0 : rimed(q, clear(q, -0.04), -0.06)),
});
const foreR = () => ({
  K: 2, box: [-3.8, 3.8, -12.2, 2.8, -3.8, 4], blend: 0.6, core: LEATHER[0],
  shapes: [
    ...foreArm('skin', 1.36), path('skin', [[0, -8, 0], [0, -11, 0]], 1.65, 1.5),
    { tag: 'brace', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 2.2 - 0.09 * (y + 9)) - 0.5, abs(y + 6.2) - 3) }, hoop('gold', [0, -9.4, 0], 2.2, 0.5, 'y', { h: 1, hard: true }), hoop('gold', [0, -3, 0], 2.85, 0.5, 'y', { h: 1, hard: true }),
    slab('plate', [0, -6.2, 2.5], [1.3, 2.4, 0.5], 0.4),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? drowned(q, 0.04) : q.tag === 'gold' ? gold(q, -0.06) : q.tag === 'plate' ? (abs(q.x) < 0.3 || abs(q.y + 6.2) < 0.3 ? gold(q, -0.1) : seaIron(q, 0.04)) : leather(q, 0.04)),
});
const handR = () => ({ K: 2.2, box: [-3.6, 3.6, -3.8, 3.2, -3.8, 3.8], blend: 0.4, core: DROWNED[0], shapes: [...fist(1, 1.22), hoop('gold', [-1.1, -0.5, 0.45], 0.62, 0.26, 'z', H)], paint: (q) => (q.d > 0 ? 0 : q.tag === 'gold' ? gold(q) : drowned(q, q.tag === 'finger' ? 0.06 : -0.02)) });
/** It has made him another of what there was: four hooks of it, round whatever he takes hold of. */
const handL = () => ({
  K: 2.1, box: [-4.4, 4.4, -4.6, 3.6, -4.6, 4.8], blend: 0.4, core: ICE[0],
  shapes: [...fist(-1, 1.28), crystal([-0.6, 1, 0], [-4, 3.2, -3.6], 1.3, 61), crystal([-0.6, 0.6, 1], [-4.1, 1.6, 3.8], 1.2, 62), ...[-1.4, -0.45, 0.5, 1.4].map((z, i) => path('ice', [[1.2, 0, z], [1.5, 1.2 + 0.2 * (i % 2), z]], 0.5, 0.12, H))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? toneAt(ICE, lit(q, 0.12)) : clear(q, 0.04)),
});

const thigh = () => ({ K: 1.55, box: [-4.6, 4.6, -15.2, 3, -5, 5], blend: 0.8, core: LEATHER[0], shapes: [...thighOf('breeks', 1, 1.16), loft('breeks', 'y', [[-14.6, 0, 0.1, 2.5, 2.7, 2.5], [-10, 0, 0.1, 2.7, 3, 2.7]])], paint: (q) => (q.d > 0 ? 0 : wool(WOAD, q, 0.2 * sin(q.y * 1.4 + q.x) - 0.06)) });
/** Bound to the knee; and iron over the shins, and bear's fur at the top. */
const shin = () => ({
  K: 1.8, box: [-4.8, 4.8, -13.2, 3.2, -4.8, 5], blend: 0.6, core: LEATHER[0],
  shapes: [
    ...shinOf('bound', 1.26), path('bound', [[0, -9, 0], [0, -12.4, 0]], 2.1, 2.1), hoop('fur', [0, -1.2, 0], 2.9, 1.1, 'y', { h: 2, hard: true }),
    ...tufts(12, (t) => { const a = t * TAU * 0.92; return [[3.2 * sin(a), -1.2, 3.2 * cos(a)], 3.8, 1.05, 0.4 * sin(a), 0.4 * cos(a)]; }),
    slab('plate', [0, -7.4, 2.7], [1.6, 3.9, 0.55], 0.45, { rot: [0.05, 0, 0] }), slab('gold', [0, -7.4, 3.2], [0.36, 3.7, 0.4], 0.2, { rot: [0.05, 0, 0] }), nub('gold', [0, -3.4, 3.5], 0.85),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'fur' || q.tag === 'lock') return rimed(q, sealed(q, 0.04), 0.2);
    if (q.tag === 'gold') return gold(q, -0.1);
    if (q.tag === 'plate') return rimed(q, seaIron(q, 0.02), 0.14);
    const v = q.y * 0.36 + around(q) * 0.16;
    return abs(v - floor(v) - 0.5) > 0.38 ? PELT[1] : wool(PELT, q, 0.14);
  },
});
const foot = () => ({ K: 1.9, box: [-3.4, 3.4, -2.9, 2.6, -3.6, 6.8], blend: 0.5, core: LEATHER[0], shapes: [...boot(1, { toe: 5.6, wide: 1.26 }), hoop('strap', [0, -0.9, 1.6], 2.3, 0.36, 'z', { h: 0.8, hard: true })], paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? LEATHER[1] : q.tag === 'strap' ? leather(q, 0.2) : rimed(q, leather(q), 0.4)) });

/* ------------------------------ what he has in his hands, and on his back ------------------------------ */

/** His axe: from the foot of the haft to the top of it; the middle of the blade; and how far out before the haft the edge is. */
export const AXE = { butt: -22, top: 27, blade: 20.5, edge: 14.4 };
const HALF = 11;
/** How far out the blade goes at `v` up from its middle, and how deep it is there from the top edge to the bottom one. */
const beardOf = (z) => { const t = clamp01((z - 1) / (AXE.edge - 1)); return [2 + (HALF - 3.6) * t ** 1.8, -2 - (HALF - 1) * t ** 1.4]; };
const bite = (v) => AXE.edge - 0.046 * (v + 1) ** 2;
/** A dragon, that has hold of its own tail: over 0 off it. */
const worm = (z, v) => { const a = atan2(v + 0.6, z - 8.2); const r = hypot(z - 8.2, (v + 0.6) * 0.8); return abs(r - 2.5 - 0.65 * sin(a * 3)) - 0.42; };
const axe = () => ({
  K: 2.1, box: [-2.4, 2.4, AXE.butt - 1, AXE.top + 1.8, -6.6, AXE.edge + 0.8], blend: 0.2, core: DRIFT[1],
  shapes: [
    path('haft', [[0, AXE.butt + 1, 0], [0, 0, 0], [0, 25, 0]], 0.98, 0.9, H), path('iron', [[0, AXE.butt + 4, 0], [0, AXE.butt, 0]], 1.25, 0.7, H), ...[AXE.butt + 4, -7, 7, 15.6].map((y) => hoop('gold', [0, y, 0], 1.12, 0.4, 'y', { h: 1.1, hard: true })),
    { tag: 'blade', hard: true, d: (x, y, z) => { const v = y - AXE.blade; const [up, down] = beardOf(z); return max((v - up) * 0.8, (down - v) * 0.8, z - bite(v), 0.4 - z, abs(x) - 0.3 - 0.95 * clamp01((bite(v) - z) / 9)); } },
    slab('iron', [0, AXE.blade, 0], [1.5, 2.9, 1.7], 0.5), path('iron', [[0, AXE.blade, -1], [0, AXE.blade + 0.4, -3.6], [0, AXE.blade - 0.6, -6]], 1.3, 0.4, H), path('iron', [[0, 25, 0], [0, AXE.top + 1, 0]], 0.95, 0.2, H),
    // It has been in the water as long as he has.
    crystal([0, 15, 0], [-1.6, 9.6, 1.8], 1.2, 71), crystal([0, 15.4, 0], [1.7, 11, -1.4], 1.1, 72), ...[[0, AXE.blade - 8, 9, 4.4], [0, AXE.blade - 5, 6, 3.4], [0, AXE.blade - 9.8, 11, 2.6], [0, AXE.blade - 1.2, -4.6, 2.4]].map(([x, y, z, l]) => icicle([x, y, z], l, 0.5)),
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.25, min(abs(y) - 4, abs(y + 13) - 3)) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { y, z, tag } = q;
    if (tag === 'blade') {
      const v = y - AXE.blade;
      const e = bite(v) - z;
      if (e < 1.2) return SEA_IRON[5];
      const d = worm(z, v);
      if (d < 0) return glow(hypot(z - 10.8, v - 0.6) < 0.9 ? 3 : 2);
      if (d < 0.36) return SEA_IRON[0];
      const [up, down] = beardOf(z);
      return min(up - v, v - down) < 0.8 ? gold(q, -0.12) : rimed(q, seaIron(q, 0.02), 0.06);
    }
    if (tag === 'gold') return gold(q, -0.06);
    if (tag === 'iron') return seaIron(q, 0.04);
    if (tag === 'ice') return ice(q, 0.06);
    if (tag === 'grip') return abs(((y * 0.62) % 1 + 1) % 1 - 0.5) < 0.16 ? LEATHER[1] : leather(q, 0.14);
    return wood(q, q.x, y, 0.04);
  },
});

/** The sail of his ship, for a cloak: in stripes, and the wind has been at it. */
export const SAILS = { at: [0, 12.6, -6], long: 37 };
const wide = (y) => 9 + 5.6 * clamp01(-y / 32);
const lies = (x, y) => -1.4 + 0.012 * x * x - 0.03 * min(22, -y) + 0.95 * sin(x * 0.82) * clamp01(-y / 12);
const torn = (x) => -SAILS.long + 3.2 * vnoise(x * 0.42, 2, 1, 831) + (abs(((x * 0.21) % 1 + 1) % 1 - 0.5) < 0.07 ? 7 + 3 * sin(x) : 0);
const HOLES = [[5.4, -22, 1.5, 2.3], [-7.6, -17, 1.3, 2], [-2.4, -28, 1.2, 2.6]];
const sail = () => ({
  K: 1.35, box: [-16, 16, -SAILS.long - 2.4, 2, -6, 5], blend: 0.2, core: SAIL[0],
  shapes: [
    { tag: 'wool', hard: true, d: (x, y, z) => { let d = max(abs(z - lies(x, y)) - 0.52, abs(x) - wide(y), torn(x) - y, y - 1.2); for (const [a, b, r, h] of HOLES) d = max(d, 1 - hypot((x - a) / r, (y - b) / h)); return d; } },
    ...both((s) => path('rope', [[s * 9, 1, lies(9, 0)], [s * 11.6, -12, lies(11.6, -12)], [s * 14.2, -30, lies(14.2, -30)]], 0.7, 0.6, H)),
    ...Array.from({ length: 9 }, (_, i) => { const x = -12.6 + i * 3.1; return icicle([x, torn(x) + 1, lies(x, -34)], 2 + (i * 5) % 3, 0.55); }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'rope') return toneAt(DRIFT, lit(q, abs(((q.y * 0.7 + q.x) % 1 + 1) % 1 - 0.5) < 0.2 ? -0.24 : 0.08));
    if (q.tag === 'ice') return ice(q, 0.1);
    const n = (q.x * 1.0) / (1 + 0.6 * clamp01(-q.y / 32)) / 4.4 + 0.5;
    const red = (((floor(n) % 2) + 2) % 2) === 0;
    const more = 0.3 * sin(q.x * 0.82 + 1.2) - (q.z > lies(q.x, q.y) ? 0.3 : 0);
    return rimed(q, red ? wool(MADDER, q, 0.2 + more) : wool(SAIL, q, 0.02 + more), 0.05 + 0.5 * clamp01((-q.y - 24) / 14));
  },
});

/* ------------------------------ and what is not his, but the hall's ------------------------------ */

/** Ice that has been broken up out of the floor, leaning the way it was going (+z). */
const fangs = () => ({
  K: 1.3, box: [-11, 11, -1.4, 21, -7, 13], blend: 0.2, core: ICE[0],
  shapes: [crystal([0, -5, -1], [0.6, 19.6, 7], 4.2, 81), crystal([-3, -5, 0], [-7.4, 12, 5.6], 3.3, 82), crystal([3, -5, 0], [7.6, 13.6, 4.4], 3.4, 83), crystal([0, -5, 1], [2.6, 9, 10.4], 2.8, 84), crystal([0, -5, -2], [-3.4, 10, -3.6], 2.8, 85)],
  paint: (q) => (q.d > 0 ? 0 : q.y < 1.6 ? glow(q.y < 0.6 ? 2 : 1) : rimed(q, clear(q, 0.02 + 0.012 * q.y), 0)),
});
/** One of his bergs, and there is somebody in it. */
export const BERG = 21;
const seg = (x, y, [ax, ay, bx, by, r]) => { const [dx, dy] = [bx - ax, by - ay]; const t = clamp01(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); return hypot(x - ax - dx * t, y - ay - dy * t) - r; };
/** He is beating on it with one hand. */
const HIM = [[0.2, 12.2, 0.3, 11.4, 1.35], [0, 8.6, 0, 5.2, 1.7], [-1.4, 9.2, -3.4, 10.6, 0.6], [-3.4, 10.6, -3.2, 13.4, 0.75], [1.4, 9.2, 3, 7, 0.65], [3, 7, 2.8, 4.4, 0.6], [-0.8, 4.4, -1.4, 0.4, 0.8], [0.9, 4.4, 1.3, 0.4, 0.8]];
const bergy = () => ({
  K: 1.9, box: [-13, 13, -1, BERG + 1, -12, 12], blend: 0.2, core: ICE[0],
  shapes: [crystal([0, -6, 0], [1.4, BERG, -1.6], 6.6, 91), crystal([-3, -5, 1], [-9, 14.6, 1.6], 5, 92), crystal([4, -5, -1], [9.4, 16.4, -2.6], 4.8, 93), crystal([0, -5, -4], [-3.4, 15, -9], 4.8, 94), crystal([0, -5, 3], [0.6, 15.6, 7.2], 6, 95), crystal([3, -4, 3], [8.4, 8, 8], 3.6, 96), crystal([-3, -4, 3], [-8, 6.4, 8.4], 3.4, 97)],
  paint(q) {
    if (q.d > 0) return 0;
    let d = 99;
    for (const s of HIM) d = min(d, seg(q.x, q.y, s));
    return q.z > 1 && d < 0 ? WOAD[2] : q.z > 1 && d < 1 ? ICE[4] : rimed(q, clear(q, 0.02), 0.06);
  },
});
/** An oar, and nobody has hold of it: its blade is at +z. */
export const OAR = 60;
const oar = () => ({
  K: 1, box: [-3.4, 3.4, -1.6, 1.6, -1, OAR + 1], blend: 0.1, core: glow(0),
  shapes: [path('oar', [[0, 0, 0], [0, 0, OAR - 15]], 0.95, 0.8, H), { tag: 'blade', hard: true, d: (x, y, z) => max(abs(y) - 0.55, abs(x) - 0.8 - 2 * clamp01((z - OAR + 17) / 6), OAR - 17 - z, z - OAR) }],
  paint: (q) => (q.d > 0 ? 0 : glow(q.tag === 'oar' ? (q.z < 12 ? 0 : 1) : abs(q.x) < 0.5 ? 3 : 2)),
});
/** The hands of those who are still down there. They want company. */
const grasp = () => ({
  K: 1.5, box: [-5, 5, -1, 18, -4, 7], blend: 0.5, core: glow(0),
  shapes: [path('arm', [[0, -2, 0], [0, 6, -0.6], [0, 10.4, 0.8]], 1.7, 1.15), slab('arm', [0, 11.8, 1.4], [1.7, 1.6, 0.8], 0.5, { rot: [0.3, 0, 0] }), ...[-1.5, -0.5, 0.5, 1.5].map((x, i) => path('finger', [[x, 13, 1.8], [x * 1.5, 15.2 + 0.4 * (i % 2), 2.8], [x * 1.6, 15.4 + 0.3 * (i % 2), 5]], 0.55, 0.32, H)), path('finger', [[1.6, 11.4, 1.6], [3.2, 12.6, 2.6], [3.4, 13.4, 4.2]], 0.6, 0.34, H)],
  paint: (q) => (q.d > 0 ? 0 : glow(q.tag === 'finger' ? 2 : q.y < 3 ? 0 : 1)),
});
/** The chain of his anchor, from his fist down into the floor. */
export const CHAIN = 34;
const chain = () => ({
  K: 1.6, box: [-2.4, 2.4, -CHAIN - 1, 1.6, -2.4, 2.4], blend: 0.1, core: SEA_IRON[0],
  shapes: Array.from({ length: 12 }, (_, i) => ({ tag: 'iron', hard: true, d: (x, y, z) => { const v = y + 1 + i * 2.9; const [a, b] = i % 2 ? [x, z] : [z, x]; return hypot(hypot(max(0, abs(v) - 0.95), a) - 1.05, b) - 0.48; } })),
  paint: (q) => (q.d > 0 ? 0 : rimed(q, seaIron(q, 0.16), 0.34)),
});

export const HRODVAR_AT = { ice: [-8.8, 12.4, -0.2] };
let form = null;
export function hrodvarForm() {
  return (form ||= joinForms([], U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())], ['beard', () => carveForm(beard())],
    ['armR', () => carveForm(armR())], ['armL', () => carveForm(armL())], ['foreR', () => carveForm(foreR())], ['foreL', () => carveForm(foreL())], ['handR', () => carveForm(handR())], ['handL', () => carveForm(handL())],
    ['ice', () => carveForm(shoulder())], ['cracksA', () => carveForm(veined(SHOULDER, [-17, 6.4, -9.4, 20, -11, 12.4])())], ['cracksB', () => carveForm(veined(FOREICE, [-9, 4.6, -10.4, 5, -9, 7], 1.8)())], ['cracksC', () => carveForm(veined(FROST, [-12, 4, -1, 17, -9, 9], 1.7)())],
    ['thighR', () => carveForm(thigh()), { twin: 'thighL' }], ['shinR', () => carveForm(shin()), { twin: 'shinL' }], ['footR', () => carveForm(foot()), { twin: 'footL' }],
    ['axe', () => carveForm(axe())], ['sail', () => carveForm(sail())],
    ['fangs', () => carveForm(fangs())], ['berg', () => carveForm(bergy())], ['oar', () => carveForm(oar())], ['grasp', () => carveForm(grasp())], ['chain', () => carveForm(chain())],
  ]));
}
