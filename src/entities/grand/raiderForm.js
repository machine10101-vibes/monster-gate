import { both, carveForm, clamp01, ell, hoop, joinForms, less, loft, path, slab, vnoise } from '../giantForm.js';
import { around, boot, cut, fist, foreArm, lit, shin as shinOf, skull, thigh as thighOf, trunk, upperArm, worked } from '../manForm.js';
import { DROWNED, HOAR, ICE, LEATHER, MADDER, PELT, SEA_IRON, WOAD, bronze, drowned, glow, ice, icicle, leather, nub, pelt, plait, rimed, rings, seaIron, tufts, wood, wool } from './rimePaint.js';

/**
 * A Rimewake Raider, carved in pieces over the kit's man: broad, and stooped with the weight of the water. A spectacle helm of sea-iron with the ice
 * grown down over one side of it, two green lights a long way back in it, his beard frozen in three plaits; ring mail under wet furs, a round
 * shield of painted planks with a mere's worth of ice hung from its rim, and a bearded axe. (How he goes about it: src/entities/grand/mobs/rimeraider.js.)
 */
const { abs, atan2, cos, hypot, max, min, PI, sin } = Math;
export const RAID_U = 0.036;
const U = RAID_U;
export const RAID_BONES = { hip: 26.6, waist: 1.5, neck: [0, 13.4, 1.5], shoulder: [7.7, 11.4, 0.3], arm: 9.4, grip: 10.4, wrist: 9.4, leg: [3.2, 0, 0], thigh: 12.4, shin: 11.2, sole: 2.8 };
const H = { hard: true };
const TAU = PI * 2;

/* ------------------------------ his trunk ------------------------------ */

const TRUNK = trunk('mail', 1.2, 1.2, 0.7);
const across = (x, y) => (x * 0.72 + (y - 6) * 0.7);
const chest = () => ({
  K: 1.75, box: [-11.6, 11.6, -3.4, 17.4, -9.4, 8.8], blend: 0.8, core: SEA_IRON[0],
  shapes: [
    ...TRUNK,
    // The skin of something, over both shoulders, and shut with a pin.
    loft('fur', 'y', [[8.4, 0, -1, 9.6, 5.6, 6.6], [11.2, 0, -0.8, 9.7, 5.4, 6.4], [13.6, 0, -0.6, 7, 4.6, 5.4], [15.6, 0, -0.4, 4.2, 3.6, 4.2]]),
    ...tufts(22, (t, i) => { const a = -2.75 + t * 5.5; const w = 1 - 0.36 * Math.exp(-((a / 0.5) ** 2)); return [[9.2 * sin(a), 9.8 + 0.9 * (i % 2) + 1.4 * (1 - abs(sin(a))), -1 + 5.7 * cos(a) * w + (cos(a) < 0 ? -0.9 : 0)], 4 + 1.5 * ((i * 7) % 3) / 2, 1.5, 0.8 * sin(a), 0.5 * cos(a)]; }),
    ...tufts(13, (t, i) => { const a = -2.6 + t * 5.2; return [[6.4 * sin(a), 13.4 + 0.5 * (i % 2), -0.5 + 4.4 * cos(a)], 3.2, 1.3, 1.5 * sin(a), 1.1 * cos(a)]; }),
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(min(...TRUNK.map((s) => s.d(x, y, z))) - 0.35) - 0.4, abs(across(x, y)) - 1.05, -y - 1.4) },
    hoop('pin', [2.9, 9.4, 6.4], 1.15, 0.36, 'z', H), path('pin', [[2.2, 8, 6.9], [3.6, 11.1, 7]], 0.3, 0.22, H),
    ell('ice', [-7.6, 13.3, -1.4], [3.7, 2.1, 3.9]), ell('ice', [-4.8, 14, -3.4], [2.6, 1.8, 2.4]),
    icicle([-9.8, 11.6, 0.4], 4.6, 0.75, -0.4), icicle([-8.6, 11.4, 2.8], 3, 0.6, -0.2, 0.3), icicle([-9.6, 11.4, -2.6], 3.4, 0.65, -0.4), icicle([-6.8, 12, -5.4], 3.8, 0.7, 0, -0.5),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { tag } = q;
    if (tag === 'ice') return ice(q);
    if (tag === 'pin') return bronze(q, 0.12);
    if (tag === 'strap') return abs(abs(across(q.x, q.y)) - 0.78) < 0.2 ? LEATHER[4] : leather(q, 0.06);
    if (tag === 'fur' || tag === 'lock') return rimed(q, pelt(q, tag === 'lock' ? 0.04 : -0.1), 0.42);
    return rings(q);
  },
});

const BELT = loft('belt', 'y', [[-2.4, 0, 0, 7.4, 5.5, 5], [0.4, 0, 0, 6.9, 5.3, 4.8], [2.4, 0, 0, 6.6, 5.1, 4.7]]);
const hips = () => ({
  K: 1.8, box: [-9.4, 9.4, -8.4, 2.8, -7.6, 7.6], blend: 0.6, core: SEA_IRON[0],
  shapes: [
    loft('mail', 'y', [[-4, 0, 0, 6.2, 4.4, 4.4], [0, 0, 0, 6.2, 4.6, 4.3], [2.4, 0, 0, 5.9, 4.5, 4.1]]),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(BELT.d(x, y, z)) - 0.5, abs(y + 0.4 + 0.12 * x) - 1.15) },
    slab('buckle', [-0.2, -0.4, 5.5], [1.5, 1.4, 0.5], 0.4), hoop('buckle', [-0.2, -0.4, 6], 0.8, 0.3, 'z', H),
    // A seax, slung flat across the small of his back; a purse with nothing in it; and the tongue of the belt.
    slab('sheath', [-0.6, -1.4, -5.8], [5.4, 0.95, 0.6], 0.5, { rot: [0, 0, 0.16] }), slab('hilt', [6.2, -0.3, -5.8], [2, 0.6, 0.55], 0.4, { rot: [0, 0, 0.16] }), nub('buckle', [8, 0, -5.8], 0.85),
    ell('purse', [6.6, -3.2, 2.4], [1.5, 2, 1.7], H), path('strap', [[1.6, -1, 5.4], [2.2, -3.6, 5.8], [2, -6.6, 5.6]], 0.55, 0.42, { hard: true, flat: 1.6 }), nub('buckle', [2, -6.8, 5.7], 0.6),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { tag } = q;
    if (tag === 'buckle') return bronze(q, 0.12);
    if (tag === 'hilt') return wood(q, q.y, q.x, 0.1);
    if (tag === 'sheath' || tag === 'purse') return leather(q, abs(q.x) > 3.9 && tag === 'sheath' ? 0.24 : 0.02);
    if (tag === 'belt') return leather(q, 0.12);
    if (tag === 'strap') return leather(q, 0.16);
    return rings(q);
  },
});

/** His mail to the thighs, with the tunic under it to the knees and what the water has left of its hem; and wet all of it, so that it hangs in folds. */
const torn = (x, z) => { const a = atan2(x, z); return -14.6 + 1.5 * sin(a * 7 + 0.6) + 2 * vnoise(a * 4, 1, 1, 661); };
const HANG = loft('skirt', 'y', [[-16, 0, 0.2, 9.6, 8.9, 8.2], [-8, 0, 0.1, 8.8, 7.8, 7], [-1, 0, 0, 7.2, 5.8, 5.3], [1.6, 0, 0, 6.2, 4.8, 4.5]]);
const fold = (x, z) => 0.42 * sin(atan2(x, z) * 11);
const skirts = () => ({
  K: 1.6, box: [-10.6, 10.6, -17, 1.8, -9.4, 9.4], blend: 0.2, core: WOAD[0],
  shapes: [
    { tag: 'tunic', hard: true, d: (x, y, z) => max(abs(HANG.d(x, y, z) - fold(x, z) * clamp01(-y / 9) + 0.55) - 0.4, torn(x, z) - y, y - 1) },
    { tag: 'mail', hard: true, d: (x, y, z) => max(abs(HANG.d(x, y, z) - 0.35 - fold(x, z) * 0.6 * clamp01(-y / 9)) - 0.5, -8.6 + 0.9 * abs(sin(atan2(x, z) * 6)) - y, y - 1) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'mail') return q.y < -7.4 ? bronze(q, -0.05) : rings(q);
    const e = q.y - torn(q.x, q.z);
    return e < 1.1 ? (vnoise(q.x, 0, q.z, 663) > 0.45 ? HOAR[2] : HOAR[3]) : e < 3 && e > 2 ? wool(MADDER, q, 0.2) : wool(WOAD, q, 0.3 * sin(atan2(q.x, q.z) * 11) - 0.02);
  },
});

/* ------------------------------ his head ------------------------------ */

const DOME = ell('helm', [0, 5.7, -0.4], [4.5, 4.9, 4.9]);
const RIM = 5.2;
const socket = (x, y) => hypot((abs(x) - 1.72) / 1.2, (y - 4.45) / 0.92);
const head = () => ({
  K: 2.5, box: [-6, 6, -7.6, 12.4, -6.6, 6.8], blend: 0.5, core: DROWNED[0],
  shapes: [
    ...skull({ nose: 1.1, brow: 1.2, ears: false, wide: 1.04 }),
    path('skin', [[0, -2.4, -1.2], [0, 2, -0.6]], 2.6, 2.4),
    cut(DOME, (x, y, z) => RIM - 0.2 - y), { tag: 'crest', hard: true, d: (x, y, z) => max(abs(DOME.d(x, y, z) - 0.35) - 0.55, abs(x) - 0.62, 5 - y) }, path('crest', [[0, 10.2, 0.4], [0, 12, -0.6]], 0.85, 0.3, H),
    { tag: 'crest', hard: true, d: (x, y, z) => max(abs(DOME.d(x, y, z) - 0.3) - 0.5, abs(z + 0.4) - 0.6, 5 - y) },
    { tag: 'band', hard: true, d: (x, y, z) => max(abs(hypot(x / 4.62, (z + 0.4) / 5.05) - 1) * 4.7 - 0.46, abs(y - RIM - 0.4) - 0.75) },
    // The spectacles of it, and down over his nose.
    { tag: 'mask', hard: true, d: (x, y, z) => max(abs(ell('', [0, 4.6, -0.4], [4.35, 4.6, 5.2]).d(x, y, z)) - 0.42, 0.98 - socket(x, y) > 0 ? 0.98 - socket(x, y) : socket(x, y) - 1.72, -z + 0.4) },
    path('mask', [[0, 5.4, 4.9], [0, 3.6, 5.15], [0, 2.2, 5.2]], 0.72, 0.8, H),
    ...both((s) => slab('cheek', [s * 4, 2.4, 1], [0.42, 2.7, 1.7], 0.4, { rot: [0.1, 0, s * 0.06] })), ...both((s) => nub('rivet', [s * 4.5, 4, 1], 0.42)),
    { tag: 'mail', hard: true, d: (x, y, z) => max(abs(loft('', 'y', [[-4, 0, -1.4, 5.8, 4, 4.9], [0, 0, -0.8, 5, 4, 4.7], [5, 0, -0.4, 4.4, 4, 4.7]]).d(x, y, z)) - 0.4, z - 0.6 + 0.2 * y, -3.6 - y, y - 5.2) },
    // His beard: over his mouth, and down in three.
    ell('beard', [0, 0.9, 3], [3, 2.3, 2]), ell('beard', [0, 2, 4.2], [2.3, 0.75, 0.9], H), ...both((s) => path('beard', [[s * 0.7, 2, 4.5], [s * 2.3, 1.3, 4.3], [s * 3, -0.7, 3.7]], 0.72, 0.34, H)),
    plait('plait', [[0, 0, 3.9], [0, -3, 5], [0.1, -6, 5.4]], 1.15, 0.6, 5), ...both((s) => plait('plait', [[s * 1.7, 0.4, 3.3], [s * 2.5, -2.2, 4.4], [s * 2.8, -4.4, 4.8]], 0.95, 0.5, 4)),
    ell('bead', [0.1, -5, 5.3], [0.92, 0.6, 0.92], H), ...both((s) => ell('bead', [s * 2.75, -3.6, 4.7], [0.76, 0.5, 0.76], H)), icicle([0.1, -6.2, 5.4], 1.3, 0.5), ...both((s) => icicle([s * 2.8, -4.6, 4.8], 1.2, 0.44)),
    // And it has grown down one side of him.
    { tag: 'ice', d: (x, y, z) => max(DOME.d(x, y, z) - 0.95, -y + 5.4 + 0.8 * sin(z * 2), x + 0.9 + 0.7 * sin(y * 1.3 + z)) }, icicle([-4.6, 5.6, 1.8], 2.8, 0.55, -0.1, 0.1), icicle([-4.9, 5.7, -0.3], 3.8, 0.62, -0.2), icicle([-4.5, 5.8, -2.4], 2.6, 0.55, -0.1), icicle([-3.4, 5.6, 3.6], 1.5, 0.42),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (z > 1.4 && y > 3.4 && y < 5.5) { const s = socket(x, y); if (s < 0.98 && tag !== 'mask' && tag !== 'ice') return s < 0.46 ? glow(3) : s < 0.7 ? glow(1) : DROWNED[0]; }
    if (tag === 'ice') return ice(q);
    if (tag === 'bead' || tag === 'rivet') return bronze(q, 0.16);
    if (tag === 'crest' || tag === 'band') return rimed(q, bronze(q, -0.03), 0.16);
    if (tag === 'mask') return socket(x, y) < 1.2 && z > 1 ? bronze(q, 0.1) : seaIron(q, 0.08);
    if (tag === 'helm') return rimed(q, seaIron(q, 0.02), 0.3);
    if (tag === 'cheek') return seaIron(q, 0.04);
    if (tag === 'mail') return rings(q);
    if (tag === 'beard') return rimed(q, pelt(q, 0.14), 0.52);
    if (tag === 'plait') return q.shape.strand(x, y, z) > 0.8 ? PELT[1] : rimed(q, pelt(q, 0.2), 0.4 + 0.4 * clamp01(-y / 6));
    return drowned(q, y < 3.6 && y > 2.6 ? -0.12 : 0);
  },
});

/* ------------------------------ his arms and legs ------------------------------ */

/** Mail to over the elbow. */
const arm = (s) => () => ({
  K: 1.8, box: [-4.8, 4.8, -11.6, 3.6, -4.8, 4.8], blend: 0.6, core: SEA_IRON[0],
  shapes: [...upperArm('mail', s, 1.12), ell('fur', [s * 0.5, 0.6, -0.1], [3.5, 2.5, 3.6]), ...tufts(9, (t) => { const a = -1.2 + t * 4.4; return [[s * (0.5 + 3 * sin(a)), -0.2, 3 * cos(a) - 0.1], 3.6, 1.15, s * 0.7 * sin(a), 0.5 * cos(a)]; }), loft('mail', 'y', [[-7.4, 0, 0, 3.2, 3.2, 3.1], [-4, s * 0.1, 0, 3, 3, 2.9], [0.6, s * 0.3, 0, 3.1, 3.2, 3.1]]), loft('wool', 'y', [[-10.6, 0, 0, 2.4, 2.4, 2.4], [-7, 0, 0, 2.6, 2.6, 2.5]])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'fur' || q.tag === 'lock' ? rimed(q, pelt(q), 0.42) : q.tag === 'mail' ? (q.y < -6.5 ? bronze(q, -0.05) : rings(q)) : wool(WOAD, q, 0.24 * sin(q.y * 2.1 + q.x))),
});
const wraps = (y) => { const v = y * 0.62; return abs(v - Math.floor(v) - 0.5) * 2; };
const fore = (s) => () => ({
  K: 2.1, box: [-3.8, 3.8, -10.6, 2.6, -3.8, 3.8], blend: 0.5, core: DROWNED[0],
  shapes: [
    ...foreArm('skin', 1.18).map((o) => worked(o, (x, y, z) => 0.12 * sin(y * 1.1 + atan2(x, z) * 2))), path('skin', [[0, -7, 0], [0, -9.6, 0]], 1.4, 1.3),
    { tag: 'bracer', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 1.95 - 0.07 * (y + 9)) - 0.42, abs(y + 6.4) - 2.5) }, hoop('ring', [0, -2.2, 0], 2.55, 0.46, 'y', { h: 1.2, hard: true }),
    ...(s < 0 ? [ell('ice', [-1.4, -2.6, 0.6], [2.1, 3, 2.3]), icicle([-2.6, -4.6, 0.4], 2.4, 0.5, -0.2)] : []),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'ice') return ice(q);
    if (q.tag === 'ring') return bronze(q, 0.12);
    if (q.tag === 'bracer') return wraps(q.y + 0.4 * around(q)) < 0.22 ? LEATHER[0] : leather(q, abs(q.y + 6.4) > 2 ? 0.22 : 0.04);
    return drowned(q, vnoise(q.x, q.y * 0.4, q.z, 667) > 0.7 ? -0.16 : 0);
  },
});
const hand = (s) => () => ({ K: 2.3, box: [-2.8, 2.8, -2.9, 2.6, -2.9, 2.9], blend: 0.4, core: DROWNED[0], shapes: fist(s, 1.06), paint: (q) => (q.d > 0 ? 0 : drowned(q, q.tag === 'finger' && q.y > -0.4 ? 0.1 : -0.04)) });

const thigh = () => ({ K: 1.6, box: [-4, 4, -14.4, 2.4, -4, 4], blend: 0.8, core: PELT[0], shapes: [...thighOf('breeks', 1, 1.08), loft('breeks', 'y', [[-14, 0, 0.1, 2.2, 2.4, 2.1], [-10, 0, 0.1, 2.4, 2.6, 2.3]])], paint: (q) => (q.d > 0 ? 0 : wool(PELT, q, 0.2 * sin(q.y * 1.4 + q.x) - 0.02)) });
/** Bound with strips to the knee, and a cross of thong over those. */
const shin = () => ({
  K: 1.9, box: [-3.6, 3.6, -12.6, 2.2, -3.8, 3.6], blend: 0.6, core: PELT[0],
  shapes: [
    ...shinOf('wrap', 1.14), path('wrap', [[0, -9, 0], [0, -12, 0]], 1.8, 1.7), ell('knee', [0, 0.4, 0.8], [2.3, 1.9, 2]), hoop('fur', [0, -8.2, -0.1], 2.3, 0.85, 'y', { h: 1.4, hard: true }),
    ...tufts(9, (t) => { const a = t * TAU * 0.89; return [[2.5 * sin(a), -8, 2.5 * cos(a)], 2.8, 0.85, 0.4 * sin(a), 0.4 * cos(a)]; }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'fur' || q.tag === 'lock') return rimed(q, pelt(q, 0.04), 0.4);
    if (q.tag === 'knee') return wool(PELT, q, 0);
    const v = (q.y * 0.6 + around(q) * 0.16) % 1;
    return abs(v < 0 ? v + 1 : v) < 0.24 ? PELT[1] : rimed(q, wool(PELT, q, 0.2), 0.2);
  },
});
const foot = () => ({ K: 2, box: [-2.9, 2.9, -2.8, 2, -3, 5.6], blend: 0.5, core: LEATHER[0], shapes: boot(1, { toe: 5, wide: 1.12 }), paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? LEATHER[1] : rimed(q, leather(q, abs(q.y + 0.3) < 0.22 ? 0.3 : 0), 0.36)) });

/* ------------------------------ what he has in his hands, and on his back ------------------------------ */

/** The axe: from its foot to the top of the haft; how far before that its edge is, and from where to where. */
export const AXE = { butt: -9, top: 18.4, edge: 7.4, from: 8.8, to: 18.2 };
const beard = (y, z) => { const t = clamp01((z - 1) / 5.8); const top = 16.4 + 1.9 * t ** 1.5; const low = 13.6 - 4.8 * t ** 2.2; return max(y - top, low - y, z - 6.9 - 0.7 * cos((y - 13.6) * 0.32), 0.4 - z); };
const axe = () => ({
  K: 2.4, box: [-1.7, 1.7, -9.6, 19.4, -2.8, 8.2], blend: 0.2, core: SEA_IRON[1],
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => max(beard(y, z), abs(x) - 0.95 * clamp01((7.7 - z) / 5) - 0.16) },
    slab('eye', [0, 15, 0], [1.05, 2, 1.35], 0.4), slab('poll', [0, 15, -1.7], [0.7, 1.2, 0.7], 0.3),
    path('haft', [[0, AXE.butt, -0.4], [0, -2, 0.1], [0, 8, 0], [0, AXE.top, 0]], 0.82, 0.72, H), ell('knob', [0, AXE.butt + 0.3, -0.4], [1, 0.8, 1.15], H), hoop('bind', [0, 12.2, 0], 0.7, 0.34, 'y', { h: 1.8, hard: true }),
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.98, abs(y) - 3.4) },
    icicle([0, 9.4, 5.6], 2, 0.42), icicle([0, 10.4, 4.2], 1.6, 0.38), ell('ice', [0.4, 16.2, -0.6], [1, 1.5, 1.6], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ice') return ice(q, 0.1);
    if (tag === 'blade') { const e = 7.6 + 0.7 * (cos((y - 13.6) * 0.32) - 1) - z; return e < 0.95 ? SEA_IRON[5] : e < 1.5 ? SEA_IRON[4] : abs(sin(y * 1.1 + z * 0.9) * sin(y * 0.6 - z * 1.3)) > 0.62 && z < 4.6 ? bronze(q, 0.1) : seaIron(q, 0.06); }
    if (tag === 'eye' || tag === 'poll') return seaIron(q, 0.02);
    if (tag === 'grip') return wraps(y * 1.6) < 0.3 ? LEATHER[1] : leather(q, 0.14);
    if (tag === 'bind') return leather(q, 0.2);
    return wood(q, x + z, y, 0.04);
  },
});

/** The shield: `r` round, and so far before his fist; and it is a little hollow. */
export const TARGE = { r: 11.4, face: 3 };
const dish = (x, y) => TARGE.face - 0.012 * (x * x + y * y);
const chop = slab('', [7.4, 9.6, 1], [0.7, 3, 4], 0.1, { rot: [0, 0, -0.6] });
const shield = () => ({
  K: 1.75, box: [-12.4, 12.4, -17, 12.4, -1.8, 6.6], blend: 0.2, core: LEATHER[1],
  shapes: [
    less({ tag: 'plank', hard: true, d: (x, y, z) => max(hypot(x, y) - TARGE.r + 0.3, abs(z - dish(x, y)) - 0.62) }, chop),
    less({ tag: 'rim', hard: true, d: (x, y, z) => hypot(hypot(x, y) - TARGE.r + 0.1, (z - dish(x, y)) * 0.8) - 0.85 }, chop),
    { tag: 'boss', hard: true, d: (x, y, z) => max(ell('', [0, 0, TARGE.face - 0.2], [3.2, 3.2, 3.1]).d(x, y, z), TARGE.face - z) }, hoop('boss', [0, 0, TARGE.face + 0.5], 3.4, 0.62, 'z', H), nub('boss', [0, 0, TARGE.face + 3], 0.7),
    ...Array.from({ length: 6 }, (_, i) => nub('rivet', [3.5 * sin((i * TAU) / 6), 3.5 * cos((i * TAU) / 6), TARGE.face + 0.9], 0.48)),
    ...Array.from({ length: 4 }, (_, i) => { const a = (i * TAU) / 4 + 0.785; return slab('clamp', [10.6 * sin(a), 10.6 * cos(a), dish(10.6, 0) + 0.2], [0.9, 1.7, 1.1], 0.3, { rot: [0, 0, -a] }); }),
    slab('grip', [0, 0, 0], [0.7, 5.6, 0.7], 0.3), slab('grip', [0, 5, 1.2], [0.7, 0.7, 1.4], 0.2), slab('grip', [0, -5, 1.2], [0.7, 0.7, 1.4], 0.2),
    // What has frozen on the lower edge of it.
    { tag: 'ice', hard: true, d: (x, y, z) => max(hypot(hypot(x, y) - TARGE.r + 0.4, (z - dish(x, y)) * 0.8) - 1.3, y + 5.6 + 0.9 * sin(x * 1.7)) },
    ...[-7.8, -5.4, -3.2, -0.6, 1.8, 4.4, 6.9].map((x, i) => icicle([x, -Math.sqrt(TARGE.r ** 2 - x * x) + 0.2, dish(TARGE.r, 0) + 0.1], [2, 3.4, 2.6, 4.6, 3, 3.9, 1.8][i], 0.72)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'ice') return ice(q);
    if (tag === 'rim') return leather(q, 0.06);
    if (tag === 'boss') return rimed(q, seaIron(q, 0.04), 0.14);
    if (tag === 'rivet' || tag === 'clamp') return bronze(q, 0.04);
    if (tag === 'grip') return wood(q, x, y, 0);
    if (z < dish(x, y)) return wood(q, y * 0.4 + 30, x, -0.12);
    // Planks; and quarters of old paint on them, in a whorl, with most of it gone.
    const v = x / 2.7;
    if (abs(v - Math.round(v - 0.5) - 0.5) > 0.44) return LEATHER[0];
    const r = hypot(x, y);
    const turn = ((atan2(x, y) + r * 0.13) / TAU) * 6;
    const worn = vnoise(x * 0.8, y * 0.35, 3, 673) > 0.66;
    const red = ((Math.floor(turn) % 2) + 2) % 2;
    return rimed(q, worn ? wood(q, x, y, 0.06) : red ? wool(MADDER, q, 0.1) : wool(PELT, q, 0.3), 0.1 + 0.5 * clamp01(-(y + 3) / 7));
  },
});

/** The rest of the skin, down his back; its edge is ice. */
const back = (y) => 7.6 - 0.1 * (y + 4) - 0.16 * max(0, -y - 8);
const cape = () => ({
  K: 1.5, box: [-10, 10, -20, 2, -5, 2.4], blend: 0.4, core: PELT[0],
  shapes: [
    { tag: 'fur', hard: true, d: (x, y, z) => max(abs(z + 1.4 - 0.022 * x * x + 0.4 * sin(x * 1.1) * clamp01(-y / 6)) - 0.7 - 0.5 * clamp01(1 + y / 5), abs(x) - back(y) + 0.09 * max(0, y + 5) ** 2, -15.6 - y, y - 1.4 + 0.03 * x * x) },
    ...tufts(9, (t, i) => [[-7 + 14 * t, -4.4 - (i % 2), -2.2 + 1.1 * (2 * t - 1) ** 2], 4.4, 1.2, 0, -0.5]), ...tufts(8, (t, i) => [[-6.4 + 12.8 * t, -8.6 - (i % 2), -2.3 + 1 * (2 * t - 1) ** 2], 4.6, 1.2, 0, -0.5]), ...tufts(7, (t, i) => [[-5.8 + 11.6 * t, -13.2, -2.1 + 0.8 * (2 * t - 1) ** 2], 3.4 + (i % 3), 1.25, 0.2 * (t - 0.5), -0.4]),
    icicle([-4.6, -16.6, -2], 2.4, 0.6), icicle([-1.2, -16.2, -2.2], 3, 0.66), icicle([2.4, -16.8, -2.2], 2.2, 0.58), icicle([5, -15.6, -1.8], 2.6, 0.6),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'ice' ? ice(q) : q.z > -1.2 + 0.022 * q.x * q.x ? PELT[1] : rimed(q, pelt(q, q.tag === 'lock' ? 0.05 : -0.1), 0.34 + 0.4 * clamp01(-(q.y + 8) / 8))),
});
export const RAID_AT = { cape: [0, 12.2, -5.6] };

let form = null;
export function raiderForm() {
  const spec = [];
  return (form ||= joinForms(spec, U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())],
    ['armR', () => carveForm(arm(1)())], ['armL', () => carveForm(arm(-1)())], ['foreR', () => carveForm(fore(1)())], ['foreL', () => carveForm(fore(-1)())], ['handR', () => carveForm(hand(1)())], ['handL', () => carveForm(hand(-1)())],
    ['thighR', () => carveForm(thigh()), { twin: 'thighL' }], ['shinR', () => carveForm(shin()), { twin: 'shinL' }], ['footR', () => carveForm(foot()), { twin: 'footL' }],
    ['axe', () => carveForm(axe())], ['shield', () => carveForm(shield())], ['cape', () => carveForm(cape())],
  ]));
}
