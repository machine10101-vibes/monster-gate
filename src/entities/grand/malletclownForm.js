import { both, carveForm, clamp01, ell, hoop, joinForms, lathe, loft, path, slab, vnoise } from '../giantForm.js';
import { around, cut, fist, foreArm, sheet, upperArm, worked } from '../manForm.js';
import { AMBER, BROWN, CREAM, GREASE, NIGHT, PLUM, RED, TEAL, gilt, grease, iron, leather, pale, spotted, star5, striped, wool } from './showPaint.js';
import { nub, wood } from './squibPaint.js';

/**
 * A Midnight Clown, carved in pieces over the kit's man: a round man in a ruff as wide as his shoulders, and trousers that stand off him all the way
 * round on a hoop, one leg of them striped and the other spotted; a long red shoe and a boot that is not the other one of it. His face is white as far as it goes, and
 * the smile is painted on over that and goes on, round past his ears. His mallet has a head as big as a keg, and a star on
 * each end of it to show you where. (How he goes about it: src/entities/grand/mobs/malletclown.js.)
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const CLOWN_U = 0.036;
const U = CLOWN_U;
export const CLOWN_BONES = { hip: 19.6, waist: 1.4, neck: [0, 13.9, 0.9], shoulder: [6.3, 10.4, 0], arm: 7.8, grip: 9, wrist: 7.7, leg: [3.3, 0, 0], thigh: 8.6, shin: 8.2, sole: 2.8 };
const H = { hard: true };

/* ------------------------------ his trunk ------------------------------ */

const TRUNK = loft('shirt', 'y', [[-2.6, 0, 0.4, 5.6, 5.2, 4], [0.4, 0, 0.6, 6.1, 6.2, 4.1], [3.4, 0, 0.6, 6.1, 6.1, 4.2], [6.6, 0, 0.3, 5.9, 5, 4.3], [9.4, 0, 0, 5.9, 4, 4], [11.4, 0, 0, 4.8, 3.1, 3.5], [13, 0, 0.5, 2.8, 2.4, 2.6]]);
/** His coat was made for somebody narrower: it is held by one button, and it is that button that holds it. */
const gap = (y) => 1.3 + 0.34 * abs(y - 6.4) ** 1.25;
const POMS = [[9, 4.5], [3.1, 7.1], [-0.3, 6.9]];
/** The ruff, by how far round and how far out: it is in flutes, and there are two of it. */
const FLUTES = 10;
const ruffle = (x, y, z, c, R, amp, at) => { const r = hypot(x, z - 0.6); const k = clamp01((r - 2.4) / (R - 2.4)); return max(abs(y - c + 0.16 * (r - 2.4) - amp * k * sin(atan2(x, z) * FLUTES + at)) * 0.62 - 0.36, r - R, 2.1 - r); };
const chest = () => ({
  K: 2, box: [-10, 10, -3.4, 16.4, -9.4, 10.6], blend: 0.8, core: CREAM[0],
  shapes: [
    worked(TRUNK, (x, y, z) => 0.1 * sin(y * 1.6 + x * 0.5)), path('skin', [[0, 11.5, 0.4], [0, 15, 0.9]], 2.1, 2),
    cut({ ...TRUNK, tag: 'coat', hard: true, d: (x, y, z) => abs(TRUNK.d(x, y, z) - 0.5) - 0.44 }, (x, y, z) => max(z > 0 ? gap(y) - abs(x) : -9, 2.6 - y)), ...both((s) => ell('coat', [s * 5.9, 10.6, 0], [2.2, 2, 2.3])),
    // His lapels, and the flower in the one of them that will squirt at you.
    ...both((s) => slab('lapel', [s * 2.9, 9.4, 4.3], [1.2, 2.2, 0.35], 0.3, { rot: [0.26, s * 0.42, s * 0.3] })),
    ...Array.from({ length: 6 }, (_, i) => ell('petal', [-4.3 + 1.05 * cos(i * 1.05), 8.6 + 1.05 * sin(i * 1.05), 4.9], [0.75, 0.75, 0.4], H)), nub('eye', [-4.3, 8.6, 5.25], 0.62),
    { tag: 'pom', hard: true, d: (x, y, z) => min(...POMS.map(([h, k]) => hypot(x, y - h, z - k) - 1.15 - 0.12 * sin(x * 5) * sin(y * 5) * sin(z * 5))) },
    slab('button', [0, 6.3, 6.2], [1.25, 1.25, 0.45], 0.4),
    { tag: 'ruff', hard: true, d: (x, y, z) => ruffle(x, y, z, 13.1, 8.6, 1, 0) }, { tag: 'ruff', hard: true, d: (x, y, z) => ruffle(x, y, z, 14.5, 6.6, 0.8, 1.6) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'skin') return pale(q, -0.1);
    if (tag === 'ruff') { const r = hypot(x, z - 0.6); return r > (y > 13.6 ? 5.9 : 7.7) ? wool(RED, q, 0.1) : wool(GREASE, q, -0.02 - 0.05 * clamp01((6 - r) / 4)); }
    if (tag === 'pom') return wool(RED, q, 0.16);
    if (tag === 'petal') return wool(TEAL, q, 0.2);
    if (tag === 'eye') return gilt(q, 0.1);
    if (tag === 'button') return hypot(abs(x) - 0.4, abs(y - 6.3) - 0.4) < 0.24 ? NIGHT[0] : gilt(q, 0.08);
    if (tag === 'lapel') return wool(TEAL, q, 0.02);
    if (tag === 'coat') return z > 0 && abs(x) < gap(y) + 0.5 ? gilt(q, -0.1) : abs(y - 2.9) < 0.4 ? gilt(q, -0.1) : wool(PLUM, q, 0.1 + 0.06 * sin(y * 1.2 + x));
    return striped(q, x + 30.75, 1.5, 0.02, CREAM, CREAM);
  },
});

/** The hoop of his trousers, and the braces that hold it up: how far out it is, and how high. */
export const HOOP = { r: 9, y: 1.5, deep: 0.9 };
const BAG = loft('breeks', 'y', [[-5.4, 0, 0, 5.9, 4.2, 4.3], [-3.4, 0, 0.1, 7.4, 6.2, 6.2], [-1, 0, 0.3, 8.5, 8, 7.8], [HOOP.y + 0.2, 0, 0.5, HOOP.r, 8.7, 8.3]]);
const legPaint = (q, x, y, z, more = 0) => (q.x + x > 0 ? striped(q, atan2(x - (x > 0 ? 3.3 : -3.3) * 0.4, z) * 3.4 + 40, 1.35, more) : spotted(q, atan2(x, z) * 4 + 40, y + 40, 2.3, 0.33, more));
const hips = () => ({
  K: 2, box: [-10.4, 10.4, -6.4, 3.2, -9.4, 10.6], blend: 0.6, core: PLUM[0],
  shapes: [
    worked({ ...BAG, d: (x, y, z) => max(BAG.d(x, y, z), y > -2.2 ? -BAG.d(x, y, z) - 0.9 : -9, y - HOOP.y) }, (x, y, z) => 0.24 * sin(atan2(x, z) * 9) * clamp01((-y + 0.6) / 3)),
    { tag: 'hoop', hard: true, d: (x, y, z) => hypot(BAG.d(x, HOOP.y, z), (y - HOOP.y) * 0.8) - 0.55 }, loft('belly', 'y', [[-4, 0, 0.3, 4.8, 4.6, 3.8], [2.4, 0, 0.5, 5.8, 5.4, 4]]),
    // A patch behind, and it is not the same spots.
    slab('patch', [2.6, -1.9, -7.3], [1.7, 1.5, 0.5], 0.3, { rot: [0.1, -0.4, 0.14] }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'hoop') return gilt(q, 0);
    if (tag === 'belly') return wool(CREAM, q, -0.16);
    if (tag === 'patch') return spotted(q, x + 30, y + 30, 1.3, 0.3, 0.1, TEAL, CREAM);
    if (abs(x) < 0.3) return NIGHT[1];
    return x > 0 ? striped(q, atan2(x, z) * 6 + 40, 1.5) : spotted(q, atan2(x, z) * 6 + 40, y + 40, 2.5, 0.33);
  },
});
/** His braces, which come off the hoop to his shoulders, over his coat. */
const braces = () => ({
  K: 2, box: [-8, 8, -1.2, 13.4, -9, 10.2], blend: 0.1, core: RED[0],
  shapes: [
    ...both((s) => path('brace', [[s * 3.5, -0.2, 8.5], [s * 3.6, 3.6, 7.3], [s * 3.7, 7, 5.7], [s * 3.9, 10.2, 3.9], [s * 4.1, 12, 1.4], [s * 4, 11.8, -1.4], [s * 3.4, 9.4, -4.2], [s * 3.1, 4, -5.7], [s * 3, -0.2, -7.6]], 0.72, 0.72, { hard: true, flat: 0.6 })),
    ...both((s) => nub('stud', [s * 3.5, 0, 9], 0.85)), ...both((s) => nub('stud', [s * 3, 0, -8], 0.7)),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'stud' ? gilt(q, 0.1) : wool(RED, q, 0.06)),
});

/* ------------------------------ his head ------------------------------ */

const EYE = [1.95, 6.1, 3.85];
/** Where the white stops, by how far round from the front; and the line of the smile, which takes no notice of it. */
const EDGE = 1.24;
const grin = (a) => 1.75 + 1.9 * (1 - cos(min(a, 1.5) * 1.15)) + (a > 1.5 ? 0.9 * (a - 1.5) : 0);
const thick = (a) => 0.98 * (1 - clamp01((a - 1) / 1.5)) + 0.3;
const way = (x, z) => abs(atan2(x, z + 0.4));
const HAT = { at: [1.5, 11.2, -0.2], tip: [4.1, 17.9, -1.4] };
const head = () => ({
  K: 2.6, box: [-8.6, 8.6, -2.6, 19.4, -6.6, 8], blend: 0.8, core: 0x62423a,
  shapes: [
    ell('skin', [0, 6.6, -0.4], [4.2, 4.9, 4.4]), ell('skin', [0, 3.2, 0.3], [4.9, 3.7, 4.3]), ...both((s) => ell('skin', [s * 2.7, 3.4, 2.5], [2, 1.7, 1.9])), ell('skin', [0, 0.6, 2.2], [2.3, 1.4, 1.9]),
    ...both((s) => ell('eye', [s * EYE[0], EYE[1], EYE[2]], [1.15, 1.35, 0.85], H)), ...both((s) => path('brow', [[s * 1, 8.1, 3.9], [s * 2.1, 9.2, 3.3], [s * 3.3, 8.4, 2.5]], 0.3, 0.2, H)),
    nub('nose', [0, 4.9, 5.4], 1.5), ...both((s) => ell('ear', [s * 4.85, 4.6, -0.8], [0.6, 1.3, 0.95], { rot: [0.1, s * 0.4, 0] })),
    { tag: 'lip', hard: true, d: (x, y, z) => { const a = way(x, z); const c = grin(a); return max(min(ell0.d(x, y, z), ell1.d(x, y, z)) - 0.2, abs(y - c) - thick(a) * 0.9, a - 2.5); } },
    // His hair, which is his own, out on both sides and nowhere else.
    ...both((s) => worked(ell('hair', [s * 5.6, 7.4, -1.5], [2.5, 3, 2.8], H), (x, y, z) => 0.5 * sin(x * 2.1 + y * 1.3) * sin(y * 2.3 + z) * sin(z * 2.2))), ...both((s) => worked(ell('hair', [s * 4.3, 3.2, -3.1], [1.9, 2, 1.8], H), (x, y, z) => 0.4 * sin(x * 2.3 + z) * sin(y * 2.5))),
    path('hat', [[HAT.at[0], HAT.at[1] - 0.7, HAT.at[2]], HAT.at, [2.5, 14.4, -0.7], HAT.tip], 2.9, 0.5, H), hoop('brim', [HAT.at[0] - 0.1, HAT.at[1] - 0.7, HAT.at[2]], 2.8, 0.55, 'y', H), nub('pom', HAT.tip, 1.15), nub('pom', [2.1, 13.3, 1.8], 0.72),
    path('string', [[-1.2, 10.9, 0.6], [-4.4, 7.5, 1.1], [-4.9, 3.6, 1.2], [-2.6, 0.1, 2.2]], 0.24, 0.24, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = way(x, z);
    if (tag === 'hat' || tag === 'brim') return tag === 'brim' ? wool(RED, q, 0.06) : wool(CREAM, q, -0.02 + (abs(y * 0.5 - floor(y * 0.5) - 0.5) < 0.06 ? -0.14 : 0));
    if (tag === 'pom' || tag === 'nose') return tag === 'nose' && hypot(x + 0.5, y - 5.5) < 0.3 ? 0xf0b0a8 : wool(RED, q, 0.22);
    if (tag === 'hair') return wool(AMBER, q, 0.26 * sin(x * 3 + y * 2.4) * sin(z * 2.6 + y));
    if (tag === 'string' || tag === 'brow') return NIGHT[1];
    if (tag === 'eye') {
      if (q.nz < 0.1) return GREASE[2];
      const s = Math.sign(x);
      const [u, v] = [x - s * 1.85, y - 6.05];
      return hypot(u + 0.16, v - 0.16) < 0.14 ? 0xffffff : hypot(u, v) < 0.46 ? 0x0c0808 : hypot(u, v) < 0.62 ? TEAL[3] : 0xd6d0c0;
    }
    if (tag === 'lip') {
      const v = (y - grin(a)) / thick(a);
      // Teeth, all the way along it, and a dark line between them where they meet.
      if (abs(v) < 0.46 && a < 1.7) return abs(v + 0.02) < 0.09 ? NIGHT[0] : abs(a * 4.4 - floor(a * 4.4) - 0.5) < 0.07 ? GREASE[1] : CREAM[4];
      return wool(RED, q, abs(v) > 0.8 ? -0.02 : 0.08);
    }
    if (tag === 'ear') return pale(q, -0.02);
    if (a < EDGE + 0.1 * sin(y * 2.2) && y > -0.6 && y < 10.6) {
      // A diamond over each eye and under it; and round them, where he has rubbed them, or somebody did.
      const [u, v] = [abs(x) - EYE[0], y - EYE[1]];
      if (abs(u) / 0.95 + abs(v) / 3.5 < 1 && z > 1) return wool(TEAL, q, -0.06);
      if (hypot(u / 1.2, v) < 1.75) return grease(q, -0.14);
      if (hypot(abs(x) - 3.5, y - 3.9) < 1.15) return wool(RED, q, 0.26);
      return grease(q);
    }
    return pale(q, -0.06 + (y > 9 ? 0.04 : 0));
  },
});
const ell0 = ell('lip', [0, 3.2, 0.3], [4.95, 3.75, 4.35]);
const ell1 = ell('lip', [0, 6.6, -0.4], [4.25, 4.95, 4.45]);

/* ------------------------------ his arms and legs ------------------------------ */

const arm = (s) => () => ({
  K: 2, box: [-4, 4, -9.6, 3, -3.8, 3.8], blend: 0.6, core: PLUM[0],
  shapes: upperArm('coat', s, 0.98).map((o) => worked(o, (x, y, z) => 0.18 * sin(y * 1.9 + x + z * 0.6))),
  paint: (q) => (q.d > 0 ? 0 : wool(PLUM, q, 0.1 + 0.16 * sin(q.y * 1.9 + q.x + q.z * 0.6))),
});
/** The sleeve gives out half way, with a frill of shirt to it. */
const fore = () => ({
  K: 2.2, box: [-4, 4, -9.6, 2.4, -4, 4], blend: 0.5, core: GREASE[0],
  shapes: [
    ...foreArm('shirt', 1.04), loft('coat', 'y', [[-4, 0, 0, 2.6, 2.7, 2.6], [-1, 0, 0, 2.4, 2.5, 2.4], [1.6, 0, 0, 1.9, 2, 2]], H), hoop('cuff', [0, -4, 0], 2.35, 0.5, 'y', H),
    { tag: 'frill', hard: true, d: (x, y, z) => { const r = hypot(x, z); const a = atan2(x, z); return max(abs(r - 1.5 - 0.5 * (-6.2 - y) - 0.3 * sin(a * 8) * clamp01((-6 - y) / 1.4)) * 0.8 - 0.32, y + 6, -8.4 - y); } },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'coat' ? wool(PLUM, q, 0.06) : q.tag === 'cuff' ? gilt(q, 0) : q.tag === 'frill' ? (q.y < -7.9 ? wool(RED, q, 0.1) : wool(GREASE, q, -0.04)) : wool(CREAM, q, -0.06)),
});
/** White gloves, with the three lines down the back. */
const hand = (s) => () => ({ K: 2.4, box: [-3.2, 3.2, -2.8, 3, -3.2, 3.4], blend: 0.4, core: GREASE[1], shapes: fist(s, 1.24), paint: (q) => (q.d > 0 ? 0 : q.tag === 'hand' && q.x * s > 0.9 && q.y > -0.6 && abs(abs(q.z) - 0.75) < 0.16 ? NIGHT[1] : wool(GREASE, q, q.tag === 'finger' ? 0.04 : -0.04)) });
const wide = (s) => (x, y, z) => 0.26 * sin(atan2(x, z) * 7 + y * 0.3) * clamp01((-y + 1) / 5) + 0.1 * sin(y * 1.5 + x * s);
const thighC = (s) => () => ({
  K: 1.9, box: [-5.6, 5.6, -10.6, 2.2, -5.4, 5.4], blend: 0.8, core: PLUM[0],
  shapes: [worked(loft('breeks', 'y', [[-9.8, s * 0.3, 0.2, 3.5, 3.7, 3.5], [-6, s * 0.5, 0.2, 4.2, 4.3, 4.2], [-2, s * 0.3, 0.1, 4.2, 4.6, 4.5], [1.4, 0, 0, 3.3, 3.6, 3.6]]), wide(s))],
  paint: (q) => (q.d > 0 ? 0 : cloths(s, q, 0)),
});
/** What the one leg of them is made of, and what the other is. */
const cloths = (s, q, down) => (s > 0 ? striped(q, atan2(q.x, q.z) * 3.9 + 41.3, 1.36) : spotted(q, atan2(q.x, q.z) * 4.1 + 40, q.y + down + 40, 2.5, 0.34));
const shinC = (s) => () => ({
  K: 2, box: [-5, 5, -9, 2.6, -5, 5], blend: 0.6, core: PLUM[0],
  shapes: [
    loft('sock', 'y', [[-8.2, 0, 0, 1.5, 1.6, 1.6], [-5, 0, -0.1, 1.9, 1.8, 2.1], [-1, 0, 0, 1.9, 2, 1.9]]),
    { ...worked(loft('breeks', 'y', [[s > 0 ? -5 : -3.4, 0, 0.2, 3.9, 3.9, 3.9], [-1, 0, 0.1, 3.6, 3.8, 3.7], [1.6, 0, 0.1, 2.9, 3.1, 3]], H), wide(s)) }, hoop('hem', [0, s > 0 ? -4.9 : -3.3, 0.2], 3.75, 0.42, 'y', H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sock' ? (s > 0 ? striped(q, q.y + 30, 0.95, 0, TEAL, CREAM) : wool(RED, q, 0.04)) : q.tag === 'hem' ? gilt(q, -0.06) : cloths(s, q, -8.6)),
});
/** A long red shoe with a toe to it like a fist. */
const shoe = () => ({
  K: 2.1, box: [-3.9, 3.9, -3, 2.6, -3.2, 9.6], blend: 0.6, core: RED[0],
  shapes: [
    path('shoe', [[0, 1.2, 0], [0, -0.6, -0.1]], 1.9, 2), loft('shoe', 'z', [[-2.3, 0, -1, 1.6, 1.5, 1.3], [0.6, 0, -0.9, 2.1, 1.7, 1.4], [4, 0.1, -1.4, 2, 1, 1], [6, 0.1, -1.1, 2.6, 1.5, 1.2], [7.6, 0.1, -1, 2.8, 1.7, 1.3], [9, 0.1, -1.2, 1.9, 1, 1]]),
    slab('sole', [0.1, -2.2, 3.2], [2.3, 0.4, 5.6], 0.35), slab('sole', [0.1, -2.2, 7], [2.9, 0.4, 2.2], 0.4), hoop('top', [0, 1.6, 0], 1.75, 0.5, 'y', H),
    ...both((s) => ell('bow', [s * 1.2, 0.9, 1.9], [1.3, 0.8, 0.5], { hard: true, rot: [-0.5, 0, s * 0.3] })), nub('knot', [0, 0.85, 2.1], 0.55),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? wool(CREAM, q, -0.2) : q.tag === 'bow' || q.tag === 'knot' || q.tag === 'top' ? wool(CREAM, q, 0) : q.z > 5.6 ? wool(CREAM, q, -0.04) : leatherish(q)),
});
const leatherish = (q) => wool(RED, q, 0.12);
/** And a boot, laced with string as far as the string went; his toe is out of it. */
const boot = () => ({
  K: 2.1, box: [-3.6, 3.6, -3, 5, -3.2, 6.8], blend: 0.6, core: BROWN[0],
  shapes: [
    loft('boot', 'y', [[-1, 0, 0, 1.9, 2, 2], [2, 0, 0, 1.95, 2, 2.1], [4.4, 0, 0, 2.3, 2.3, 2.3]]), loft('boot', 'z', [[-2.3, 0, -1, 1.5, 1.5, 1.2], [1, 0, -1, 2, 1.6, 1.2], [3.6, -0.1, -1, 2.4, 1.4, 1.1], [5.2, -0.1, -1.1, 2.2, 1.1, 1]]), hoop('top', [0, 4.2, 0], 2.05, 0.5, 'y', H),
    slab('sole', [-0.05, -2.25, 1.6], [2.3, 0.35, 3.9], 0.3), slab('sole', [0, -2.1, -1.3], [1.9, 0.6, 1.2], 0.3), ell('toe', [-0.5, -1.2, 5.5], [0.85, 0.75, 0.8], H),
    ...[0.6, 1.9, 3.2].map((y, i) => path('lace', [[-1.2, y, 1.9 - i * 0.05], [1.2, y + 0.9 * (i % 2 ? -1 : 1) * 0.6, 2.1]], 0.26, 0.26, H)), path('lace', [[1, 3.4, 2], [1.7, 2.6, 2.6], [1.5, 1, 2.9]], 0.26, 0.2, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'toe' ? pale(q, 0.06) : q.tag === 'sole' ? BROWN[0] : q.tag === 'lace' ? CREAM[4] : hypot(q.x + 0.5, q.y + 1.2, (q.z - 5.2) * 0.6) < 1.15 ? NIGHT[0] : leather(q, q.tag === 'top' ? 0.1 : -0.04)),
});

/* ------------------------------ his mallet ------------------------------ */

/** The foot of its haft and where the head is on it; how long the head is either way, and how big round. */
export const MALLET = { butt: -6.4, at: 15.6, half: 6.4, r: 4.9 };
const STAVES = 12;
const KEG = lathe('stave', [0, MALLET.at, -MALLET.half], [[0, 4], [0.6, 4.25], [3.4, 4.75], [MALLET.half, MALLET.r], [2 * MALLET.half - 3.4, 4.75], [2 * MALLET.half - 0.6, 4.25], [2 * MALLET.half, 4]], 'z', H);
const mallet = () => ({
  K: 2, box: [-5.8, 5.8, MALLET.butt - 1, MALLET.at + 5.8, -7.4, 7.4], blend: 0.2, core: BROWN[1],
  shapes: [
    KEG, ...both((s) => hoop('iron', [0, MALLET.at, s * 3.6], 4.72, 0.42, 'z', { h: 1.6, hard: true })), ...both((s) => hoop('iron', [0, MALLET.at, s * 6], 4.2, 0.52, 'z', H)),
    path('haft', [[0, MALLET.butt, 0], [0, 4, 0], [0, MALLET.at, 0]], 0.84, 0.72, H), ell('knob', [0, MALLET.butt, 0], [1.25, 0.9, 1.25], H), lathe('iron', [0, MALLET.at - 4.2, 0], [[0, 1.9], [1, 1.4], [2, 1.1]]),
    { tag: 'grip', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.05, abs(y + 0.4) - 4.6) }, ell('peg', [0, MALLET.at + 4.9, 0], [1, 0.5, 1], H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'iron' || tag === 'knob') return gilt(q, -0.02);
    if (tag === 'peg') return iron(q, 0.1);
    if (tag === 'grip') return striped(q, y * 0.9 + atan2(x, z) * 0.6 + 30, 1.1, -0.04, RED, CREAM);
    if (tag === 'haft') return wood(q, x + z, y, 0.06);
    const [u, v] = [x, y - MALLET.at];
    if (abs(z) > 5.8) { const r = hypot(u, v); return star5(u, v, 3.3) < 1 ? gilt(q, 0.12) : r > 3.7 ? wool(CREAM, q, -0.1) : wool(RED, q, -0.08); }
    const a = (atan2(u, v) / (2 * PI) + 1) * STAVES;
    const e = abs(a - floor(a + 0.5));
    const worn = vnoise(x * 0.7, y * 0.7, z * 0.4, 911) > 0.78;
    return e < 0.05 ? BROWN[0] : worn && e > 0.2 ? wood(q, a * 2, z, 0.06) : wool(floor(a) & 1 ? RED : CREAM, q, floor(a) & 1 ? 0.06 : -0.06);
  },
});

let form = null;
export function malletclownForm() {
  return (form ||= joinForms([], U, [
    ['chest', () => carveForm(chest())], ['braces', () => carveForm(braces())], ['hips', () => carveForm(hips())], ['head', () => carveForm(head())],
    ...[['R', 1], ['L', -1]].flatMap(([k, s]) => [[`arm${k}`, () => carveForm(arm(s)())], [`fore${k}`, () => carveForm(fore())], [`hand${k}`, () => carveForm(hand(s)())], [`thigh${k}`, () => carveForm(thighC(s)())], [`shin${k}`, () => carveForm(shinC(s)())], [`foot${k}`, () => carveForm(s > 0 ? shoe() : boot())]]),
    ['mallet', () => carveForm(mallet())],
  ]));
}
