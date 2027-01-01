import { both, carveForm, clamp01, ell, hoop, joinForms, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { fist, lit, worked } from '../manForm.js';
import { FLESH, LINEN, RED, SPOT, WOAD, WOOD, MOSS, LEATHER, IRON, brass, capC, capOf, flesh, gillC, iron, leather, nub, wood, wool } from './sporePaint.js';

/**
 * A Capling Billman, carved in pieces. A mushroom from the hat down, and as broad as he is high: the cap is half of him, and there is a ribbon on it;
 * his face is low in the stalk, and the stalk goes down into a smock. Apron, clogs, and a belt with everything on it that one could want. His hedging bill
 * was made for somebody a good deal taller. One unit is CAP_U metres; +z is the way he faces. (How he goes about it: src/entities/grand/mobs/capling.js.)
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const CAP_U = 0.04;
export const CAP_BONES = { hip: 10.8, waist: 0.8, neck: [0, 8.2, 0.2], shoulder: [6.2, 5.9, 0.3], arm: 5.4, grip: 5.8, wrist: 5.8, leg: [3.1, 0, 0], thigh: 4.5, shin: 4.1, sole: 2.2 };
const H = { hard: true };
const wrap = (v) => v - floor(v);

/* ------------------------------ his hat, and the face under it ------------------------------ */

export const HAT = capOf({ c: [0, 6.4, -0.2], r: [12.4, 8.6, 12], droop: 1.5, up: 1.5, n: 36, thick: 1, wob: 0.34, pow: 2, nick: (x, y, z) => 1.9 - hypot(x - 10.6, z + 6.4) });
const SPOTS = [[0.35, 0.3, 2.3], [1.5, 0.52, 1.9], [-0.75, 0.56, 2.2], [2.7, 0.5, 2.1], [-1.9, 0.5, 1.7], [-2.7, 0.24, 1.6], [0.55, 0.86, 1.5], [1.15, 0.9, 1.1], [-0.25, 0.9, 1.3], [-1.35, 0.9, 1.5], [2.1, 0.88, 1.5], [3.1, 0.9, 1.3], [-2.3, 0.88, 1.2]];
const RIBBON = 9.1;
/** His hat comes off; what is under it is more of him. */
export const CAP_AT = { brim: [-10.4, 5.4, 4.4] };
const FACE = loft('skin', 'y', [[-3, 0, -0.2, 4.6, 4.3, 4.6], [-1, 0, 0, 5, 4.7, 4.8], [1.4, 0, 0, 5.2, 5, 4.9], [3.6, 0, 0, 4.9, 4.7, 4.8], [6, 0, 0, 4.4, 4.2, 4.4], [8.4, 0, 0, 4.6, 4.4, 4.6]]);
const FRILL = worked(hoop('frill', [0, -1.7, 0], 5.2, 0.75, 'y', { h: 1, hard: true }), (x, y, z) => 0.3 * sin(atan2(x, z) * 13));
const head = () => ({
  K: 2.2, box: [-6.6, 6.6, -3.6, 9.4, -6.2, 6.8], blend: 0.9, core: FLESH[0],
  shapes: [
    FACE, ell('skin', [0, 7.2, 0], [4.2, 1.9, 4.1]), FRILL, ...both((s) => ell('skin', [s * 2.7, 1.2, 3.6], [1.9, 1.5, 1.6])), ell('nose', [0, 1.9, 5.1], [0.95, 0.85, 0.8]),
    ...both((s) => path('brow', [[s * 1, 4.5, 4.6], [s * 2, 4.9, 4.4], [s * 3, 4.4, 3.9]], 0.34, 0.26, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'frill') return toneAt(SPOT, lit(q, 0.08 - 0.3 * (sin(atan2(x, z) * 13) < -0.3)));
    if (tag === 'brow') return FLESH[1];
    if (z > 2 && y > -1.4) {
      const u = abs(x);
      // Round dark eyes, far apart, with a light in each; the mouth goes up at both ends; and there is colour in his cheeks.
      const e = hypot(u - 1.95, (y - 2.95) * 0.82);
      if (e < 0.86) return hypot(x - (x > 0 ? 2.2 : -1.7), y - 3.35) < 0.36 ? 0xfff8e8 : 0x120c0a;
      const m = y - 0.05 - 0.13 * u * u;
      if (u < 2.3 && abs(m) < 0.27) return 0x3a1a12;
      if (u < 1.2 && m < -0.2 && m > -0.62) return 0x7a3626;
      if (hypot(u - 3.1, (y - 1.1) * 1.1) < 0.95) return q.nz > 0.2 ? 0xc07a5a : 0xa86448;
    }
    return flesh(q, tag === 'nose' ? 0.16 : 0.06 - 0.3 * clamp01((y - 4.8) / 2));
  },
});
const hat = () => ({
  K: 2, box: [-13.6, 15, -3.4, 15.4, -16, 13], blend: 0.2, core: RED[0],
  shapes: [
    ...HAT.shapes(), ...HAT.spots(SPOTS), HAT.band('ribbon', RIBBON, 1.05),
    // The bow, over one ear (if he had one), and two ends of it.
    ell('bow', [9.6, RIBBON + 1.5, -6.6], [1.5, 1.4, 2.6], { rot: [0.5, -0.5, 0.4], hard: true }), ell('bow', [7, RIBBON + 1.3, -9.6], [2.6, 1.4, 1.5], { rot: [0.3, 0.3, 0.3], hard: true }), nub('bow', [8.6, RIBBON + 0.6, -8.4], 1.15),
    path('bow', [[8.8, RIBBON, -8.6], [11.2, 6.6, -10.4], [11.4, 3.4, -10.8]], 0.95, 0.7, { hard: true, flat: 1.5 }), path('bow', [[8.4, RIBBON, -9], [8.8, 6.4, -12.4], [8.2, 4, -13]], 0.95, 0.7, { hard: true, flat: 1.5 }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'cap') return y < HAT.under(x, z) + 1.5 && HAT.out(x, z) > 0.9 ? RED[1] : capC(q, RED, 0.02);
    if (tag === 'gill') return gillC(q, HAT);
    if (tag === 'spot') return toneAt(SPOT, lit(q, 0.16, { mottle: 0.16 }));
    if (tag === 'ribbon' || tag === 'bow') return tag === 'ribbon' && abs(abs(y - RIBBON) - 0.75) < 0.26 ? WOAD[5] : wool(WOAD, q, 0.22);
    return 0;
  },
});

/* ------------------------------ his smock, and what is under it ------------------------------ */

const TORSO = loft('smock', 'y', [[-2.4, 0, 0.3, 7.1, 6.9, 6.4], [0, 0, 0.4, 7.3, 7.3, 6.5], [3, 0, 0.3, 7.2, 7, 6.3], [5.6, 0, 0, 6.6, 6, 5.9], [7.4, 0, 0, 5.6, 5.2, 5.2], [8.8, 0, 0, 4.6, 4.4, 4.5]]);
const gather = (x, y, z) => 0.16 * sin(atan2(x, z) * 26);
const bib = (x, y) => max(abs(x) - 3.7 + 0.12 * max(0, y - 2), y - 5.2, -3 - y);
const chest = () => ({
  K: 2, box: [-8.4, 8.4, -2.8, 9.6, -7.6, 8.8], blend: 0.6, core: WOAD[0],
  shapes: [
    worked(TORSO, gather),
    { tag: 'apron', hard: true, d: (x, y, z) => max(abs(TORSO.d(x, y, z) - 0.35) - 0.42, bib(x, y), -z) },
    ...both((s) => ({ tag: 'strap', hard: true, d: (x, y, z) => max(abs(TORSO.d(x, y, z) - 0.35) - 0.42, abs(x - s * (3.1 - 0.02 * (z + 7))) - 0.7, 4.6 - y, y - 8) })),
    ...both((s) => nub('button', [s * 3, 4.6, 6.7], 0.62)),
    // A turned-down collar, open in front.
    { tag: 'collar', hard: true, d: (x, y, z) => max(hypot(hypot(x, z * 1.03) - 5.7 + 0.5 * (y - 7.6), 0) - 0.7, abs(y - 7.4) - 1.2, z > 0 ? 0.6 + 0.5 * (7.8 - y) - abs(x) : -9) },
    // A patch, sewn on in a hurry; and a carrot in the front of it.
    { tag: 'patch', hard: true, d: (x, y, z) => max(abs(TORSO.d(x, y, z) - 0.9) - 0.3, abs(x + 1.3 + 0.2 * y) - 1.3, abs(y - 0.6 - 0.1 * x) - 1.3, -z) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'button') return brass(q, 0.12);
    if (tag === 'strap') return wool(LINEN, q, -0.06);
    if (tag === 'collar') return wool(LINEN, q, 0.06);
    if (tag === 'patch') return max(abs(x + 1.3 + 0.2 * y), abs(y - 0.6 - 0.1 * x)) > 0.95 && wrap((x + y) * 0.7) < 0.4 ? LINEN[5] : wool(MOSS, q, 0.06);
    if (tag === 'apron') return bib(x, y) > -0.5 ? LINEN[2] : wool(LINEN, q, -0.04 - 0.26 * (vnoise(x * 0.7, y * 0.7, 4, 921) > 0.72));
    // Smocking: two rows of pale stitches round the yoke.
    if (q.nz > -2 && y > 3.9 && y < 5.9 && abs(x) > 3.9 && abs(wrap(y) - 0.5) < 0.3 && wrap(atan2(x, z) * 5 + 0.5 * floor(y)) < 0.45) return LINEN[3];
    return wool(WOAD, q, 0.1 + 0.16 * sin(atan2(x, z) * 26));
  },
});
const SKIRT = loft('smock', 'y', [[-6.4, 0, 0.3, 8.6, 8.4, 7.9], [-3, 0, 0.3, 7.9, 7.7, 7.2], [0, 0, 0.3, 7.2, 7, 6.5], [1.6, 0, 0.3, 7, 6.8, 6.3]]);
const folds = (x, z) => 0.34 * sin(atan2(x, z) * 15);
const skirts = () => ({
  K: 2, box: [-9.6, 9.6, -7, 1.4, -9, 9.6], blend: 0.2, core: WOAD[0],
  shapes: [
    { tag: 'smock', hard: true, d: (x, y, z) => max(abs(SKIRT.d(x, y, z) - folds(x, z) * clamp01(-y / 4)) - 0.45, -5.2 - y, y - 1) },
    { tag: 'apron', hard: true, d: (x, y, z) => max(abs(SKIRT.d(x, y, z) - 0.6) - 0.4, abs(x) - 4.6 - 0.1 * y, -4.3 + 0.3 * sin(x * 1.6) - y, y - 1, -z) },
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'apron') return q.y < -3.6 || abs(q.x) > 4 + 0.1 * q.y ? LINEN[2] : wool(LINEN, q, -0.04 - 0.28 * (vnoise(q.x * 0.6, q.y * 0.6, 9, 923) > 0.66));
    return q.y < -4.5 ? MOSS[3] : wool(WOAD, q, 0.08 + 0.4 * folds(q.x, q.z));
  },
});
/** The belt: a mallet, a trowel, a ball of twine, a billhook's stone in its horn, a purse, a key; and a radish. */
const BELT = loft('belt', 'y', [[-1.4, 0, 0.3, 7.7, 7.6, 6.9], [1.6, 0, 0.3, 7.6, 7.5, 6.8]]);
const hips = () => ({
  K: 2, box: [-11.4, 11.4, -7.8, 2.4, -9.6, 10.2], blend: 0.4, core: LEATHER[0],
  shapes: [
    loft('smock', 'y', [[-3.4, 0, 0.2, 5.6, 5.4, 5.2], [0, 0, 0.3, 6.8, 6.6, 6], [1.8, 0, 0.3, 7, 6.8, 6.2]]),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(BELT.d(x, y, z)) - 0.5, abs(y) - 1.05) },
    hoop('buckle', [0, 0, 8.1], 1.2, 0.36, 'z', { sq: 0.9, hard: true }),
    // By his right hand: the mallet, head down. By his left: the trowel.
    path('haft', [[7.4, 1.6, 3.4], [8.2, -4, 4]], 0.5, 0.5, H), { ...slab('mallet', [8.4, -5, 4.1], [1.2, 1.3, 2.3], 0.4, { rot: [0, 0.3, 0.1] }) },
    path('haft', [[-7, 1.5, 4], [-7.5, -1.2, 4.5]], 0.55, 0.5, H), { tag: 'iron', hard: true, d: (x, y, z) => max(abs(x + 7.9 + 0.12 * y) - 0.3, abs(z - 4.7) - 1.5 * clamp01((y + 6.6) / 3), -6.5 - y, y + 1) },
    nub('twine', [-4.6, -1.8, 7.4], [1.6, 1.5, 1.4]), nub('purse', [4.3, -2.3, 7.5], [1.5, 1.9, 1.3]), nub('button', [4.3, -1.2, 8.7], 0.4),
    path('horn', [[6.6, 0.8, -4.8], [7.6, -2.6, -5.2], [7.2, -4.6, -5.4]], 1.3, 0.5, H),
    hoop('ring', [-6.6, -1.9, -4.9], 1.2, 0.26, 'x', H), path('key', [[-6.9, -2.8, -4.6], [-7.3, -5.6, -4.6]], 0.34, 0.34, H), path('key', [[-7.3, -5.4, -4.6], [-7.3, -5.4, -3.6]], 0.3, 0.3, H),
    nub('radish', [0.4, -2.6, -7.4], [1.1, 1.2, 1.1]), path('leaf', [[0.4, -1.5, -7.4], [0, 0.9, -8.2], [-0.9, 2, -8.6]], 0.5, 0.2, H), path('leaf', [[0.5, -1.5, -7.4], [1.2, 0.8, -8.3], [2, 1.6, -8.6]], 0.5, 0.2, H), path('leaf', [[0.4, -3.6, -7.4], [0.5, -5, -7.5]], 0.3, 0.14, H),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'belt') return wrap(atan2(x, z) * 3.2) < 0.13 && abs(y) < 0.35 ? LEATHER[0] : leather(q, 0.1);
    if (tag === 'buckle' || tag === 'ring' || tag === 'key' || tag === 'button') return brass(q, 0.06);
    if (tag === 'haft') return wood(q, x + z, y, 0.1);
    if (tag === 'mallet') return wood(q, y * 1.4, z, 0.16);
    if (tag === 'iron') return iron(q, 0.1);
    if (tag === 'twine') return wrap(y * 1.1 + x * 0.7) < 0.3 ? LINEN[1] : LINEN[3];
    if (tag === 'purse') return leather(q, 0.16);
    if (tag === 'horn') return y > 0 ? brass(q) : toneAt(SPOT, lit(q, -0.1));
    if (tag === 'radish') return y < -3.3 ? 0xd8c8c0 : 0x9a2c40;
    if (tag === 'leaf') return y < -3 ? 0xc8b8b0 : MOSS[4];
    return wool(WOAD, q, -0.1);
  },
});

/* ------------------------------ his arms and legs ------------------------------ */

const arm = (s) => () => ({
  K: 2.1, box: [-3.6, 3.6, -7.4, 3, -3.6, 3.6], blend: 0.6, core: WOAD[0],
  shapes: [worked(loft('smock', 'y', [[-5.6, 0, 0, 2.5, 2.5, 2.5], [-3, 0, 0, 2.5, 2.6, 2.5], [0, 0, 0, 2.6, 2.7, 2.6], [1.8, -s * 0.5, 0, 1.9, 2, 1.9]]), (x, y, z) => 0.18 * sin((y + 0.5 * x) * 2.4)), worked(hoop('cuff', [0, -5, 0], 2, 1, 'y', { h: 1, hard: true }), (x, y, z) => 0.14 * sin(atan2(x, z) * 9)), ell('skin', [0, -5.6, 0], [1.9, 1.7, 1.9])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'skin' ? flesh(q, 0.02) : q.tag === 'cuff' ? wool(LINEN, q, 0.02) : wool(WOAD, q, 0.14 + 0.18 * sin((q.y + 0.5 * q.x) * 2.4))),
});
const fore = () => ({ K: 2.1, box: [-3, 3, -6, 2.6, -3, 3], blend: 0.6, core: FLESH[0], shapes: [loft('skin', 'y', [[-5.6, 0, 0, 1.5, 1.6, 1.6], [-3.4, 0, 0, 1.95, 2.05, 2], [-1, 0, 0, 2.05, 2.1, 2.1], [1.2, 0, 0, 1.7, 1.7, 1.7]])], paint: (q) => (q.d > 0 ? 0 : flesh(q, 0.05 - 0.16 * (abs(sin(q.y * 1.2)) < 0.12))) });
const hand = (s) => () => ({ K: 2.3, box: [-2.9, 2.9, -2.9, 2.6, -2.9, 2.9], blend: 0.5, core: FLESH[0], shapes: fist(s, 1.12), paint: (q) => (q.d > 0 ? 0 : flesh(q, q.tag === 'finger' ? 0.14 : 0.02)) });
const thigh = () => ({ K: 1.9, box: [-4, 4, -6, 2.6, -4, 4], blend: 0.8, core: LEATHER[0], shapes: [loft('breeks', 'y', [[-5.4, 0, 0.1, 2.9, 2.9, 2.9], [-2, 0, 0, 3.3, 3.4, 3.4], [1.4, 0, 0, 3.1, 3.2, 3.2]])], paint: (q) => (q.d > 0 ? 0 : wool(LEATHER, q, 0.06)) });
const shin = () => ({
  K: 2.1, box: [-3.5, 3.5, -5.2, 2.8, -3.5, 3.5], blend: 0.5, core: LEATHER[0],
  shapes: [loft('sock', 'y', [[-4.6, 0, 0, 2.2, 2.2, 2.3], [-2, 0, -0.1, 2.5, 2.4, 2.6], [0.6, 0, 0, 2.5, 2.5, 2.5]]), loft('breeks', 'y', [[-0.6, 0, 0, 2.9, 2.9, 2.9], [0.8, 0, 0, 3.1, 3.1, 3.1], [2, 0, 0, 2.6, 2.6, 2.6]])],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'breeks' ? wool(LEATHER, q, q.y < 0 ? -0.1 : 0.08) : wrap(q.y * 0.42) < 0.42 ? wool(RED, q, 0.02) : wool(LINEN, q, 0)),
});
/** Clogs: cut from the one block, and turned up at the toe. */
const foot = () => ({
  K: 2.1, box: [-3.2, 3.2, -2.3, 1.8, -3.6, 6.2], blend: 0.6, core: WOOD[0],
  shapes: [
    loft('clog', 'z', [[-3, 0, -0.9, 1.6, 1.4, 1.2], [-1.6, 0, -0.8, 2.3, 1.7, 1.3], [0.8, 0, -0.9, 2.5, 1.6, 1.2], [3, 0, -0.8, 2.6, 1.5, 1.2], [4.8, 0, -0.3, 1.8, 1, 1.1], [5.8, 0, 0.4, 0.8, 0.5, 0.6]]),
    slab('sole', [0, -1.85, -1.6], [1.9, 0.38, 1.3], 0.2), slab('sole', [0, -1.85, 2.4], [2.1, 0.38, 1.5], 0.2), path('sock', [[0, 1.6, -0.2], [0, 0, -0.2]], 2, 2),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sock' ? wool(LINEN, q, -0.1) : q.tag === 'sole' ? WOOD[1] : hypot(q.x, q.z - 3.4) < 0.9 && q.y > 0 ? RED[3] : wood(q, q.x * 1.3 + q.y, q.z, 0.14)),
});

/* ------------------------------ the bill ------------------------------ */

/** The hedging bill, its middle at the origin: how far down it goes and up, and where its edge is, before it. */
export const BILL = { butt: -27, top: 36, from: 20, to: 33, edge: 5.4 };
const blade = (y, z) => {
  // A broad leaf of iron with a straight edge, that hooks over at the top; and a short beak behind.
  const t = clamp01((y - 20) / 13);
  const front = 3.2 + 1.9 * sin(t * 2.4) + 2.6 * clamp01((t - 0.7) / 0.3) ** 1.6;
  const back = -1.1 + 0.3 * t;
  return max(z - front, back - z, 19.6 + 0.16 * (z - 1) ** 2 * 0.4 - y, y - 33.4 - 0.12 * z + 0.5 * max(0, 4.4 - z) * clamp01((z - 1) / 4));
};
const bill = () => ({
  K: 2, box: [-1.9, 1.9, BILL.butt - 1, BILL.top + 1, -5.4, 8.8], blend: 0.2, core: IRON[1],
  shapes: [
    { tag: 'blade', hard: true, d: (x, y, z) => max(blade(y, z), abs(x) - 0.28 - 0.5 * clamp01((5.6 - z) / 4)) },
    path('beak', [[0, 26, -0.6], [0, 27.4, -3], [0, 26.6, -4.8]], 0.9, 0.3, H), path('blade', [[0, 32, 0.4], [0, 36.2, 0.2]], 0.8, 0.24, H),
    path('socket', [[0, 14.6, 0], [0, 21, 0]], 1, 1.25, H), hoop('socket', [0, 15, 0], 0.9, 0.42, 'y', { h: 1.5, hard: true }), ...[16.4, 18.4].map((y) => nub('rivet', [1, y, 0], 0.42)),
    worked(path('haft', [[0, BILL.butt, 0], [0, -8, 0.25], [0, 6, -0.15], [0, 19, 0]], 0.95, 0.85, H), (x, y, z) => 0.08 * sin(y * 0.9 + x * 2)),
    nub('knob', [0, BILL.butt + 0.5, 0], [1.25, 1, 1.25]), ...[-9.5, -3.5, 4.5].map((y) => hoop('bind', [0, y, 0], 0.85, 0.36, 'y', { h: 2.4, hard: true })),
    // Somebody has tied a rag to it, so that it can be seen in the dusk.
    path('rag', [[0, 13.4, -0.6], [0.2, 11.4, -2], [-0.2, 8, -2.4]], 0.8, 0.5, { hard: true, flat: 1.5 }), hoop('rag', [0, 13.2, 0], 0.95, 0.4, 'y', { h: 1.3, hard: true }),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'rag') return wool(RED, q, 0.18);
    if (tag === 'bind') return wrap(y * 0.9) < 0.3 ? LEATHER[1] : leather(q, 0.2);
    if (tag === 'rivet') return brass(q);
    if (tag === 'haft' || tag === 'knob') return wood(q, x + z, y, 0.06);
    if (tag === 'blade' && q.nz > 0.35 && z > 2.4) return IRON[5];
    if (tag === 'blade' && blade(y, z + 1) > -0.1 && z > 2.6) return IRON[5];
    // It has been in the hedge.
    return tag === 'blade' && vnoise(y * 0.5, z * 0.5, 2, 925) > 0.64 ? MOSS[3] : iron(q, 0.06);
  },
});

let form = null;
export function caplingForm() {
  const spec = [];
  return (form ||= joinForms(spec, CAP_U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())], ['hat', () => carveForm(hat())],
    ['armR', () => carveForm(arm(1)())], ['armL', () => carveForm(arm(-1)())], ['foreR', () => carveForm(fore())], ['foreL', () => carveForm(fore())], ['handR', () => carveForm(hand(1)())], ['handL', () => carveForm(hand(-1)())],
    ['thighR', () => carveForm(thigh()), { twin: 'thighL' }], ['shinR', () => carveForm(shin()), { twin: 'shinL' }], ['footR', () => carveForm(foot()), { twin: 'footL' }],
    ['bill', () => carveForm(bill())],
  ]));
}
