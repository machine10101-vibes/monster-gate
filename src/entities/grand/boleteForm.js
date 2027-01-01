import { both, carveForm, clamp01, ell, hoop, joinForms, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { fist, lit, palm, worked } from '../manForm.js';
import { BARK, BRASS, FLESH, FUNGUS, IRON, LAMP, LEATHER, LINEN, MOSS, RED, SPOT, WOOD, bark, brass, capOf, flesh, iron, leather, moss, nub, root, shingles, sprout, wood, wool } from './sporePaint.js';

/**
 * Grandfather Bolete, the Reeve of Mossbury, carved in pieces. He is the oldest thing in the village and the village has been built on him: a stalk as broad as a
 * haystack, on short legs; his cap is thatched, and has a window in it and a chimney; his beard is roots. Shelves of orange bracket stand out from his shoulders, and
 * they have hung their lanterns on those. A waistcoat of moss; the chain of his office over it; and the post of the village gate in his hand, with the earth still on the
 * end of it, and one hinge. One unit is BOLETE_U metres; +z is the way he faces. (How he goes about it: src/entities/grand/bolete.js.)
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const BOLETE_U = 0.036;
export const BOLETE_BONES = { hip: 13, waist: 1, neck: [0, 15, 1], shoulder: [12.4, 11, 0.4], arm: 11, grip: 11.4, wrist: 11.4, leg: [5.8, 0, 0], thigh: 5.4, shin: 5.2, sole: 2.4 };
const H = { hard: true };
const wrap = (v) => v - floor(v);
const STRAW = [0x170e07, 0x35230f, 0x5a3f1c, 0x7e5c2c, 0xa37c42, 0xc6a266];
const BROWN = [0x140a05, 0x2c1a0c, 0x4a2c15, 0x6b4322, 0x8e5f34, 0xb0824e];
/** What is under the cap of one of his kind: no gills, but a sponge. */
const SPONGE = [0x2a2408, 0x4c4212, 0x766820, 0x9c8c36, 0xbcac58, 0xd6c884];
/** The stalk of him: pale, with a brown net over it. */
const stalk = (q, more = 0) => {
  const a = atan2(q.x, q.z);
  const net = abs(sin(a * 13 + q.y * 0.42)) * abs(sin(a * 13 - q.y * 0.42));
  return net < 0.055 ? FLESH[1] : flesh(q, more + 0.04);
};

/* ------------------------------------------------------------ his head, and his roof ------------------------------------------------------------ */

export const ROOF = capOf({ c: [0, 15, -0.4], r: [19.6, 13.4, 19], droop: 2.8, up: 3, n: 30, thick: 1.5, wob: 0.5, pow: 2.25 });
const EAVES = { d: ROOF.dome };
const THATCH = shingles('thatch', EAVES, [[17.4, 6.4, 62], [21, 5.6, 56], [24.2, 5, 46], [26.8, 4.2, 34], [28.6, 3, 20]], { seed: 11, thick: 0.85, lift: 1.5 });
/** The chimney is on his left; the window is over his right eye, and round a little. */
export const CHIMNEY = [8.6, 33.4, -5.6];
const WINDOW = [-12.2, 20.4, 11.6];
/** The thatch is cut up over his face, as it is over a window. */
const browed = (x, y, z) => (z > 4 ? 14.4 - 0.036 * x * x - y : -9);
const trimmed = (s) => ({ ...s, d: (x, y, z) => max(s.d(x, y, z), browed(x, y, z)) });
const EYE = 7.2;
const head = () => ({
  K: 1.75, box: [-22.6, 22.6, -3, 35.6, -22.4, 22.4], blend: 1.2, core: BROWN[1],
  shapes: [
    loft('skin', 'y', [[-3, 0, -0.4, 10.6, 10, 10], [1, 0, -0.2, 10.4, 10.2, 9.8], [5, 0, 0, 10, 9.8, 9.4], [9, 0, 0, 9.4, 9, 9], [17, 0, 0, 8.4, 8, 8.2]]),
    // A nose like a potato; heavy cheeks; bags under his eyes; and a lip that hangs.
    ell('skin', [0, 4.5, 10.6], [2.6, 2.5, 2.7]), ell('skin', [0, 7.4, 9.4], [1.4, 2.4, 1.3]), ...both((s) => ell('skin', [s * 5, 3.6, 8.2], [2.8, 2.3, 2.2])), ...both((s) => ell('skin', [s * 3.9, 5.9, 9], [1.9, 0.8, 1])),
    ...both((s) => ell('eye', [s * 3.8, EYE, 8.9], [1.5, 1.15, 1.2], H)), ...both((s) => ell('lid', [s * 3.8, EYE + 1.2, 8.9], [1.9, 0.75, 1.3], { hard: true, rot: [0.1, 0, s * -0.3] })),
    ...both((s) => path('brow', [[s * 1.5, EYE + 3.7, 10], [s * 4, EYE + 3.5, 10], [s * 7, EYE + 1.9, 8.6], [s * 8.6, EYE - 0.8, 7.8]], 1, 0.6, H)),
    path('mouth', [[-2.6, 0.6, 9.9], [0, 0.2, 10.5], [2.6, 0.6, 9.9]], 0.7, 0.7),
    ...both((s) => root('root', [[s * 0.8, 2.2, 11.6], [s * 3.4, 0.8, 11.8], [s * 6.2, -1.2, 10.6], [s * 7.8, -3, 9.6]], 1.3, 0.5, s + 2)),
    ...both((s) => ell('skin', [s * 10.2, 5.4, -0.6], [1.5, 2.7, 1.8])),
    ...ROOF.shapes().map(trimmed), trimmed(THATCH.shape),
    // A ridge on it, pegged down; the chimney; the window.
    { tag: 'ridge', hard: true, d: (x, y, z) => max(abs(ROOF.dome(x, y, z) - 1.6) - 0.9, abs(z + 0.4) - 2.2 - 0.9 * abs(sin(x * 0.7)), 21 - y) },
    slab('brick', [CHIMNEY[0], 28.6, CHIMNEY[2]], [2, 4, 2], 0.1), slab('brick', [CHIMNEY[0], 31.9, CHIMNEY[2]], [2.5, 0.7, 2.5], 0.1), { tag: 'pot', hard: true, d: (x, y, z) => max(abs(hypot(x - CHIMNEY[0], z - CHIMNEY[2]) - 1.05) - 0.35, abs(y - 33.4) - 1.2) },
    slab('frame', WINDOW, [2.7, 2.6, 2.4], 0.1, { rot: [0, -0.78, 0] }), slab('glass', [WINDOW[0] - 0.9, WINDOW[1] - 0.2, WINDOW[2] + 0.9], [1.9, 1.7, 1.9], 0.1, { rot: [0, -0.78, 0] }), ell('hood', [WINDOW[0] + 0.3, WINDOW[1] + 2.4, WINDOW[2] - 0.3], [4, 1.7, 3.8], { hard: true, rot: [0.3, -0.78, 0] }),
    ...sprout([-4, 29, 6], [-0.1, 1, 0.3], 2.4, 1.7), ...sprout([-6.6, 27.6, 7.6], [-0.3, 1, 0.5], 1.8, 1.2), ...sprout([15.4, 20.6, 6], [0.7, 1, 0.3], 2.2, 1.6),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    const a = atan2(x, z);
    if (tag === 'gill') return vnoise(x * 1.5, 1, z * 1.5, 981) > 0.6 ? SPONGE[1] : toneAt(SPONGE, 0.42 + 0.3 * ROOF.out(x, z) + 0.2 * (vnoise(x, 3, z, 983) - 0.5));
    if (tag === 'cap') return z > 4 && y < 17 && abs(y - 14.6 + 0.036 * x * x) < 1.2 ? STRAW[4] : toneAt(BROWN, lit(q, 0.06));
    if (tag === 'thatch') {
      const [t, c, , row] = THATCH.at(x, y, z);
      // Moss has got into the shaded side of it, and along the bottom of it.
      if (vnoise(x * 0.22, y * 0.3, z * 0.22, 985) + 0.1 * (z < 0) - 0.05 * row > 0.62 && vnoise(x * 1.2, y * 1.2, z * 1.2, 987) > 0.34) return moss(q, 0.04);
      const stalks = vnoise(a * 46, y * 0.12 + row * 3, 2, 989);
      return t > 0.9 ? STRAW[5] : toneAt(STRAW, lit(q, 0.1 + (stalks - 0.5) * 0.4 + (vnoise(c * 1.3, row, 5, 991) - 0.5) * 0.24 - 0.22 * (t < 0.2), { base: 0.46, top: 0.24, fold: 0.34, mottle: 0.1 }));
    }
    if (tag === 'ridge') return abs(wrap(x * 0.32 + 0.5) - 0.5) < 0.1 ? WOOD[1] : toneAt(STRAW, lit(q, 0.2 + 0.2 * (vnoise(x * 0.3, 1, z * 3, 993) - 0.5)));
    if (tag === 'brick') { const r = floor(y / 1.3); return wrap(y / 1.3) < 0.2 || wrap((x + z) / 2.2 + r * 0.5) < 0.14 ? LINEN[1] : [RED[2], RED[3], BROWN[4], RED[3]][floor(vnoise(r * 3.1, floor((x + z) / 2.2 + r * 0.5) * 2.3, 1, 995) * 3.99)]; }
    if (tag === 'pot') return y > 34.2 ? IRON[0] : FUNGUS[2];
    if (tag === 'frame') return wood(q, x - z, y, 0.1);
    if (tag === 'hood') return toneAt(STRAW, lit(q, 0.14 + 0.3 * (vnoise(x * 2.4, y * 0.3, z * 2.4, 997) - 0.5)));
    if (tag === 'glass') return abs(y - WINDOW[1] + 0.2) < 0.34 || abs((x - WINDOW[0]) * 0.71 + (z - WINDOW[2]) * 0.71) < 0.34 ? WOOD[1] : LAMP[2];
    if (tag === 'sprout') return BROWN[4];
    if (tag === 'stem') return FLESH[4];
    if (tag === 'root') return bearded(q);
    if (tag === 'brow') return moss(q, 0.14);
    if (tag === 'eye') return abs(abs(x) - 3.7) < 0.6 && abs(y - EYE + 0.1) < 0.66 ? (abs(abs(x) - 3.5) < 0.3 && y > EYE ? 0xfff0c8 : 0x1c1008) : LAMP[3];
    if (tag === 'mouth') return 0x3a1c12;
    if (tag === 'lid') return flesh(q, -0.14);
    if (z > 4) {
      // All the lines there are in it.
      const brow = y > EYE + 2.8 && y < EYE + 6 && wrap((y + 0.16 * abs(x)) * 0.62) < 0.24;
      const crow = abs(x) > 5.6 && abs(x) < 9 && abs(y - EYE) < 1.8 && wrap((y + (abs(x) - 5.6) * 0.3 * Math.sign(y - EYE)) * 0.9) < 0.26;
      if (brow || crow) return flesh(q, -0.34);
      if (hypot(x, y - 4.3, z - 12) < 2.6) return toneAt([FLESH[0], FLESH[1], 0xa0684a, 0xb87e5c, 0xcf9a74, 0xe2b892], lit(q, 0.14));
      return flesh(q, 0.1);
    }
    return stalk(q);
  },
});
/** His beard, from BEARD_AT of his head: roots, and they have gone down as far as roots do. */
export const BEARD_AT = [0, 1, 9.4];
const GREY = [0x2c1f15, 0x4e3a28, 0x745a40, 0x98795a, 0xb89a78, 0xd4ba98];
const bearded = (q) => toneAt(GREY, lit(q, 0.16 + 0.3 * (vnoise(q.x * 2.4, q.y * 0.2, q.z, 1025) - 0.5), { base: 0.5, top: 0.2, front: 0.1, fold: 0.4, mottle: 0.1 }));
const STRANDS = [-8.2, -6.4, -4.7, -3, -1.5, 0, 1.5, 3.1, 4.8, 6.5, 8.1];
const beard = () => ({
  K: 2, box: [-10.6, 10.6, -18.4, 2.2, -6, 5.6], blend: 0.5, core: BARK[0],
  shapes: STRANDS.flatMap((x, i) => {
    const long = 15.6 - 0.1 * x * x + 1.8 * sin(i * 2.1), back = -0.045 * x * x;
    const at = (t, s) => [x * (1 - 0.3 * t) + 0.9 * sin(t * 5 + i) * t, -0.4 - long * t, back + 1.2 + 1.4 * sin(t * 2.4) + 0.5 * sin(i * 1.7 + t * 4) + s];
    return [root('root', [at(0, 0), at(0.35, 0.4), at(0.7, 0.2), at(1, -0.4)], 1.35, 0.32, i), ...(i % 2 ? [path('hair', [at(0.3, 0.6), [at(0.5, 0)[0] + 1.1, at(0.5, 0)[1], at(0.5, 1)[2]], [at(0.74, 0)[0] + 1.3, at(0.74, 0)[1], at(0.74, 0.8)[2]]], 0.5, 0.26, H)] : [])];
  }),
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'hair' ? toneAt(GREY, lit(q, 0.26)) : q.y < -11 && vnoise(q.x, q.y * 0.6, q.z, 999) > 0.6 ? moss(q, 0.1) : bearded(q)),
});

/* ------------------------------------------------------------ the breadth of him ------------------------------------------------------------ */

const TRUNK = loft('moss', 'y', [[-3, 0, 0.4, 14, 14, 12.6], [2, 0, 0.6, 14.2, 14.6, 12.6], [7, 0, 0.2, 13.4, 13.2, 12], [11.4, 0, 0, 12.6, 11.4, 11.4], [15, 0, 0.2, 10.8, 10.2, 10.4], [18, 0, 0.4, 10, 9.4, 9.6]]);
const KNIT = worked(TRUNK, (x, y, z) => 0.3 * vnoise(x * 1.3, y * 1.3, z * 1.3, 1001));
const openAt = (y) => 2.4 + 0.3 * max(0, y - 3);
/** The chain: over his shoulders, and down to what hangs on the front of him. */
const chainAt = (y) => 10.6 - 0.05 * (16 - y) ** 2;
const LINKS = [0, 1, 2, 3, 4, 5, 6].map((i) => { const t = i / 6, y = 15 - 10.2 * t; return [10 - 8.6 * t ** 1.5, y]; });
const onTrunk = (x, y, out) => { let z = 18; for (let i = 0; i < 60 && TRUNK.d(x, y, z) > out; i++) z -= 0.2; return [x, y, z]; };
const chest = () => ({
  K: 1.8, box: [-15.6, 15.6, -3.6, 18.6, -14, 17.6], blend: 0.6, core: MOSS[0],
  shapes: [
    { ...KNIT, d: (x, y, z) => max(KNIT.d(x, y, z), z > 0 ? openAt(y) - abs(x) : -9) }, { ...TRUNK, tag: 'shirt', d: (x, y, z) => TRUNK.d(x, y, z) + 0.9 },
    // A yoke of it, turned back; pockets; and the buttons: three, and the thread of one.
    { tag: 'lapel', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.7) - 0.6, abs(abs(x) - openAt(y) - 1) - 1.1, 2.6 - y, y - 15, -z) },
    ...both((s) => ({ tag: 'pocket', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.6) - 0.6, abs(x - s * 8) - 2.4, abs(y - 1.6) - 1.5, -z) })),
    ...[[2.9, 12.2], [2.9, 7.6], [3, 3]].map(([x, y]) => ell('button', onTrunk(x + 0.3, y > 11 ? y - 6 : y - 2, 0.9), [0.95, 0.95, 0.6], H)),
    { tag: 'belt', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 0.8) - 0.9, abs(y + 1.6) - 1.5) }, slab('buckle', onTrunk(0, -1.6, 1.8), [2.4, 2, 0.6], 0.2),
    ...LINKS.flatMap(([x, y], i) => both((s) => { const p = onTrunk(s * x, y, 1.1); return hoop('gold', p, 1.25, 0.42, i % 2 ? 'z' : 'y', { hard: true, sq: 0.8 }); })),
    ...both((s) => hoop('gold', [s * 10.8, 15.8, 1.4], 1.25, 0.42, 'x', H)),
    { ...ell('badge', onTrunk(0, 4, 1.7), [2.7, 2.7, 0.9], H) }, hoop('gold', onTrunk(0, 4, 1.9), 2.6, 0.5, 'z', H),
    // A collar of bark round the neck of it.
    ...Array.from({ length: 15 }, (_, i) => { const a = (i / 15) * 2 * PI; return slab('bark', [10.4 * sin(a), 16 + 0.5 * sin(i * 2.3), 0.4 + 10.2 * cos(a)], [2.2, 2 + 0.5 * sin(i * 1.9), 0.55], 0.2, { rot: [0.24, a, 0.1 * sin(i * 3)] }); }).filter((_, i) => i > 1 && i < 14),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'shirt') return wrap(atan2(x, z) * 9) < 0.14 ? LINEN[1] : wool(LINEN, q, -0.1);
    if (tag === 'lapel') return moss(q, 0.26);
    if (tag === 'pocket') return y > 2.3 ? MOSS[5] : moss(q, -0.1);
    if (tag === 'button') return WOOD[5];
    if (tag === 'belt') return leather(q, 0.06);
    if (tag === 'buckle' || tag === 'gold') return brass(q, 0.1);
    if (tag === 'badge') { const c = onTrunk(0, 4, 1.7); const [u, v] = [x - c[0], y - c[1]]; return (v > 0 && hypot(u, v) < 1.7) || (abs(u) < 0.5 && v < 0 && v > -1.7) ? BROWN[1] : BRASS[4]; }
    if (tag === 'bark') return bark(q, x * 1.2 + z, y, 0.16);
    // Some of it is in flower.
    const f = vnoise(x * 0.9, y * 0.9, z * 0.9, 1003);
    return f > 0.83 ? SPOT[4] : f < 0.13 ? FUNGUS[4] : moss(q, 0.02);
  },
});
const hips = () => ({
  K: 1.7, box: [-15.4, 15.4, -6, 3, -14, 15.6], blend: 0.8, core: MOSS[0],
  shapes: [
    loft('cord', 'y', [[-6, 0, 0.2, 9.6, 8.6, 8.6], [-3, 0, 0.3, 12.6, 11.8, 11.4], [0, 0, 0.4, 13.8, 13.6, 12.4], [3, 0, 0.5, 13.8, 14, 12.4]]),
    // The skirts of his waistcoat, scalloped where things have been at it.
    { tag: 'moss', hard: true, d: (x, y, z) => { const a = atan2(x, z); return max(abs(hypot(x / 14.6, (z - 0.5) / 14.2) - 1 - 0.006 * -y) * 14 - 0.7, y - 2, -3.6 - 1.2 * abs(sin(a * 8)) - y, z > 0 ? 3 - 0.5 * y - abs(x) : -9); } },
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'moss' ? moss(q, 0.04) : wrap(q.x * 0.5) < 0.24 ? BROWN[1] : wool(BROWN, q, 0.04)),
});
/** What has grown out from his shoulder on side `s`, from SHELF_AT: three of them, one over another. LAMPS: where a lantern can be hung from their edges. */
export const SHELF_AT = [9.6, 11.4, 0];
export const LAMPS = [[10.8, 1.5, 3.6], [9.6, 5.2, -3.4]];
const TIERS = [[2, 11.6, 7.8, 0.4], [5.8, 10.4, 7, -0.6], [9.4, 7.6, 5.4, 0.6]];
const shelves = (s) => () => ({
  K: 1.8, box: s > 0 ? [-2, 13.4, -1, 13, -9, 9] : [-13.4, 2, -1, 13, -9, 9], blend: 0.3, core: FUNGUS[0],
  shapes: TIERS.map(([y, out, deep, z0]) => ({ tag: 'shelf', hard: true, d: (x, v, z) => { const u = x * s; const r = hypot(max(0, u) / out, (z - z0) / deep) - 1 + 0.05 * sin(atan2(z - z0, u) * 9); return max(r * deep * 0.8, abs(v - y - 0.1 * u + 0.5 * r) - 1.5 + 0.7 * clamp01(r + 1), -1.6 - u); } })),
  paint(q) {
    if (q.d > 0) return 0;
    const [y, out, deep, z0] = TIERS.reduce((b, t) => (abs(q.y - t[0] - 0.1 * abs(q.x)) < abs(q.y - b[0] - 0.1 * abs(q.x)) ? t : b));
    const r = hypot(max(0, q.x * s) / out, (q.z - z0) / deep);
    // In bands, as they are: pale at the edge, where it is still growing.
    if (q.ny < -0.3) return vnoise(q.x * 2, 1, q.z * 2, 1005) > 0.6 ? FUNGUS[3] : FUNGUS[4];
    return r > 0.97 ? FUNGUS[5] : toneAt(FUNGUS, lit(q, 0.1 + 0.16 * sin(r * 19 + y)));
  },
});
/** A lantern, and the cord that it hangs by, from where that is tied. */
export const LAMP_LOW = -7.4;
const lantern = () => ({
  K: 2.1, box: [-2.4, 2.4, LAMP_LOW - 0.4, 0.8, -2.4, 2.4], blend: 0.2, core: IRON[0],
  shapes: [path('cord', [[0, 0.4, 0], [0, -2.4, 0]], 0.3, 0.3, H), { tag: 'iron', hard: true, d: (x, y, z) => max(hypot(x, z) - 0.3 - 1.9 * clamp01((-2.2 - y) / 1.4), y + 2.2, -3.7 - y) }, slab('pane', [0, -5.3, 0], [1.25, 1.5, 1.25], 0.2), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => path('iron', [[a * 1.35, -3.5, b * 1.35], [a * 1.35, -6.9, b * 1.35]], 0.34, 0.34, H)), slab('iron', [0, -7, 0], [1.7, 0.4, 1.7], 0.1)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'pane' ? LAMP[abs(q.y + 5.3) < 0.8 ? 3 : 2] : q.tag === 'cord' ? WOOD[4] : iron(q, 0.06)),
});

/* ------------------------------------------------------------ arms, hands, legs ------------------------------------------------------------ */

const arm = () => ({
  K: 1.8, box: [-5.4, 5.4, -12.6, 5, -5.4, 5.4], blend: 0.6, core: LINEN[0],
  shapes: [worked(loft('shirt', 'y', [[-11.4, 0, 0, 3.3, 3.4, 3.3], [-6, 0, 0, 3.8, 3.9, 3.8], [0, 0, 0, 4.5, 4.5, 4.5], [4, 0, 0, 3.4, 3.6, 3.6]]), (x, y, z) => 0.24 * sin(y * 1.3 + atan2(x, z) * 2)), hoop('shirt', [0, -10.6, 0], 3.3, 1, 'y', { h: 2.4, hard: true })],
  paint: (q) => (q.d > 0 ? 0 : q.y < -9.2 && q.y > -9.7 ? LINEN[1] : wrap(atan2(q.x, q.z) * 3) < 0.12 ? LINEN[2] : wool(LINEN, q, -0.06)),
});
/** Like the limb of a tree, and as sure. */
const fore = () => ({
  K: 1.9, box: [-4.8, 4.8, -13, 3, -4.8, 4.8], blend: 0.8, core: FLESH[0],
  shapes: [loft('skin', 'y', [[-12, 0, 0, 2.6, 2.7, 2.7], [-7, 0, 0, 3.5, 3.7, 3.5], [-3, 0, 0, 3.7, 3.9, 3.7], [1.4, 0, 0, 3.1, 3.2, 3.2]]), ...[0, 1.6, 3.2, 4.8].map((a, i) => root('vein', [[3 * sin(a), -1, 3 * cos(a)], [3.5 * sin(a + 0.3), -5, 3.6 * cos(a + 0.3)], [2.5 * sin(a + 0.1), -11.4, 2.6 * cos(a + 0.1)]], 0.8, 0.5, i)), ...sprout([2.8, -4, 2], [0.8, 0.5, 0.6], 1.6, 1.2)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'vein' ? bark(q, q.x * 2, q.y, 0.2) : q.tag === 'sprout' ? BROWN[4] : q.tag === 'stem' ? FLESH[4] : stalk(q, 0.02)),
});
const BIG = 1.72;
const hand = (s) => () => ({ K: 1.9, box: [-4.6, 4.6, -7.6, 4, -5, 5], blend: 0.7, core: FLESH[0], shapes: fist(s, BIG).map((f) => (f.tag === 'finger' ? f : { ...f, tag: 'skin' })), paint: (q) => (q.d > 0 ? 0 : q.tag === 'finger' ? flesh(q, 0.1) : flesh(q, -0.02)) });
/** His left, open. */
const openL = () => ({ K: 1.9, box: [-4.6, 4.6, -8.4, 4, -5, 5], blend: 0.7, core: FLESH[0], shapes: palm(-1, BIG).map((f) => (f.tag === 'finger' ? f : { ...f, tag: 'skin' })), paint: (q) => (q.d > 0 ? 0 : flesh(q, q.tag === 'finger' ? 0.1 : -0.02)) });
const thigh = () => ({ K: 1.3, box: [-6, 6, -7.4, 3.6, -6, 6], blend: 0.8, core: BROWN[0], shapes: [loft('cord', 'y', [[-6.6, 0, 0, 4.3, 4.4, 4.3], [-2, 0, 0, 5, 5, 5], [2.6, 0, 0, 4.9, 5, 5]])], paint: (q) => (q.d > 0 ? 0 : wrap(q.x * 0.5) < 0.24 ? BROWN[1] : wool(BROWN, q, 0.04)) });
const shin = () => ({
  K: 1.8, box: [-5.6, 5.6, -6.6, 3, -5.6, 5.6], blend: 0.8, core: BROWN[0],
  shapes: [loft('cord', 'y', [[-2, 0, 0, 4.3, 4.3, 4.2], [2, 0, 0, 4.1, 4.3, 4.1]]), loft('boot', 'y', [[-6.4, 0, 0, 3.6, 3.6, 3.6], [-2, 0, 0, 4, 4, 4]]), hoop('fold', [0, -1.6, 0], 4.2, 0.7, 'y', { h: 1.8, hard: true }), slab('patch', [0.6, 0.6, 4.3], [1.7, 1.5, 0.5], 0.2)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'patch' ? MOSS[3] : q.tag === 'cord' ? (wrap(q.x * 0.5) < 0.24 ? BROWN[1] : wool(BROWN, q, 0.04)) : q.tag === 'fold' ? leather(q, 0.26) : leather(q)),
});
const foot = () => ({
  K: 1.8, box: [-5.6, 5.6, -3.2, 3, -6, 10.4], blend: 0.9, core: LEATHER[0],
  shapes: [ell('boot', [0, 0.2, -0.6], [4, 2.6, 4.2]), ell('boot', [0, -0.5, 4.4], [4.5, 2.3, 4.6]), { tag: 'sole', hard: true, d: (x, y, z) => max(hypot(x / 4.9, (z - 2.2) / 7.4) * 4.9 - 4.9, abs(y + 1.9) - 0.5) }, slab('strap', [0, 1.2, 2.6], [4.2, 0.9, 1], 0.3), nub('gold', [3.4, 1.4, 3], 0.9)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'sole' ? WOOD[2] : q.tag === 'gold' ? BRASS[4] : q.tag === 'boot' && q.y < -0.6 && vnoise(q.x, q.y, q.z, 1007) > 0.5 ? BARK[3] : leather(q, q.tag === 'strap' ? 0.2 : 0.04)),
});

/* ------------------------------------------------------------ what he has with him ------------------------------------------------------------ */

/** The post of the gate, by where the middle of it is: the thin end that he has hold of, and the end that was in the ground. It is fat from `thick` up. */
export const POST = { butt: -22, thick: 2, top: 25, half: 2.5, hinge: 15 };
const post = () => ({
  K: 2, box: [-7.4, 7.4, POST.butt - 0.6, POST.top + 1.4, -7.4, 15], blend: 0.2, core: WOOD[0],
  shapes: [
    { tag: 'wood', hard: true, d: (x, y, z) => { const k = clamp01((y - POST.thick + 5) / 8); const h = 1.3 + (POST.half - 1.3) * k; const sq = max(abs(x), abs(z)) - h, r = hypot(x, z) - h * 1.06; return max(r + (sq - r) * k, POST.butt - y, y - 22) + 0.16 * (vnoise((x + z) * 1.6, y * 0.14, 3, 1009) - 0.5); } },
    hoop('iron', [0, POST.butt + 1, 0], 1.5, 0.5, 'y', { h: 2, hard: true }), ...[-16, -10, -4].map((y) => hoop('wrap', [0, y, 0], 1.3, 0.5, 'y', { h: 2.6, hard: true })),
    // What came up with it.
    { tag: 'earth', hard: true, d: (x, y, z) => hypot(x, (y - 20.6) * 0.95, z) - 4.6 - 1.5 * (vnoise(x * 0.5, y * 0.5, z * 0.5, 1011) - 0.4) }, ...[[4, 19.4, 2], [-3.6, 22.6, 2.6], [1, 23.6, -3.4], [-4.2, 18.6, -1.6], [2.4, 21.6, 4.2]].map((p, i) => ell('stone', p, [2, 1.6, 1.8], { hard: true, rot: [i, i * 2, 0] })),
    ...[0.4, 1.9, 3.4, 5].map((a, i) => root('root', [[3 * sin(a), 20, 3 * cos(a)], [5.6 * sin(a), 20 - 2 * sin(i * 2), 5.6 * cos(a)], [6 * sin(a + 0.4), 16.8 + i * 0.5, 6 * cos(a + 0.4)]], 0.8, 0.34, i)),
    // The one hinge: a strap of iron, and it still has a mind to swing.
    slab('iron', [0, 9.6, 1.6], [2.9, 1.3, 1.8], 0.1), slab('iron', [0, 9.6, 7.6], [0.5, 1, 5], 0.1), hoop('iron', [0, 9.6, 12.6], 1.4, 0.55, 'y', { h: 2.4, hard: true }), nub('stud', [0.5, 9.6, 5.4], 0.6), nub('stud', [0.5, 9.6, 8.6], 0.6), ...both((s) => nub('stud', [s * 1.6, 9.6, 3.4], 0.6)),
    // And the number of the house.
    slab('plate', [0, 4.4, 2.6], [1.5, 1.7, 0.4], 0.1), ...sprout([-2.4, 6, 1], [-1, 0.7, 0.2], 2, 1.5),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'iron') return vnoise(x, y, z, 1013) > 0.66 ? FUNGUS[1] : iron(q, 0.06);
    if (tag === 'stud') return IRON[4];
    if (tag === 'wrap') return wrap(y * 0.9 + atan2(x, z) * 0.16) < 0.3 ? LEATHER[1] : leather(q, 0.16);
    if (tag === 'earth') return toneAt(BARK, lit(q, 0.06 + 0.4 * (vnoise(x * 1.4, y * 1.4, z * 1.4, 1015) - 0.5)));
    if (tag === 'stone') return iron(q, 0.16);
    if (tag === 'root') return FLESH[2];
    if (tag === 'plate') return abs(x) < 0.4 && abs(y - 4.4) < 1.1 ? IRON[0] : LINEN[4];
    if (tag === 'sprout') return BROWN[4];
    if (tag === 'stem') return FLESH[4];
    // It was painted white once, as gateposts are.
    return y > 3 && vnoise(x * 0.9, y * 0.5, z * 0.9, 1017) > 0.56 && y < 16 ? LINEN[3] : y > 15 ? wood(q, x + z, y, -0.16) : wood(q, x + z, y, 0.06);
  },
});
/** His bell, by where the handle is held: it goes down from there. */
export const BELL_LOW = -9.6;
const bell = () => ({
  K: 1.9, box: [-5, 5, BELL_LOW - 0.6, 3.4, -5, 5], blend: 0.3, core: BRASS[0],
  shapes: [
    path('wood', [[0, 2.4, 0], [0, -2.4, 0]], 0.85, 0.7, H), nub('wood', [0, 2.6, 0], 1.1), hoop('gold', [0, -2.6, 0], 0.6, 0.5, 'y', { h: 1, hard: true }),
    { tag: 'gold', hard: true, d: (x, y, z) => { const t = clamp01((-2.8 - y) / 6); const r = 1.5 + 1.2 * t ** 0.6 + 1.6 * t ** 5; return max(abs(hypot(x, z) - r + 0.3) - 0.42, y + 2.8, -8.8 - y); } }, { tag: 'gold', hard: true, d: (x, y, z) => max(hypot(x, z) - 1.6, abs(y + 3) - 0.4) },
    hoop('gold', [0, -7.4, 0], 2.7, 0.35, 'y', H), path('iron', [[0, -3.4, 0], [0, -8.6, 0]], 0.3, 0.3, H), nub('iron', [0, -8.8, 0], 0.95),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wood' ? wood(q, q.x, q.y, 0.14) : q.tag === 'iron' ? iron(q) : hypot(q.x, q.z) < 2 && q.y > -8 && q.y < -4 ? BRASS[1] : brass(q, 0.1)),
});
/** The roll of everybody who was here. */
const roll = () => ({
  K: 1.7, box: [-6.4, 6.4, -9.4, 6.4, -2, 2], blend: 0.2, core: LINEN[1],
  shapes: [{ tag: 'paper', hard: true, d: (x, y, z) => max(abs(z - 0.9 * sin((y + 3) * 0.28)) - 0.42, abs(x) - 4.4, abs(y + 1.4) - 6.6) }, path('pin', [[-5.6, 5.2, 0.6], [5.6, 5.2, 0.6]], 1, 1, H), path('paper', [[-4.5, 5.2, 0.6], [4.5, 5.2, 0.6]], 1.3, 1.3, H), path('paper', [[-4.5, -8, -0.8], [4.5, -8, -0.8]], 1, 1, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'pin' ? WOOD[4] : q.y < 3.4 && q.y > -6.6 && wrap(q.y * 0.5) < 0.36 && abs(q.x) < 3.6 && vnoise(q.x * 1.6, floor(q.y * 0.5) * 3, 1, 1019) > 0.3 ? (abs(q.x + 3.3) < 0.5 ? RED[4] : BROWN[1]) : toneAt(LINEN, lit(q, 0.06))),
});
/** Roots that come up where he says: an arch of it, and a spike. */
const arch = (i) => () => ({
  K: 2.2, box: [-8, 8, -3, 14, -5, 5], blend: 0.6, core: BARK[1],
  shapes: i
    ? [
      root('root', [[-5.4, -2.6, 0], [-5.2, 2.8, 0.5], [-3.4, 7, 0.8], [0, 8.8, 0.4], [3.4, 7.2, -0.2], [5.2, 3.4, -0.4], [5.6, -2.6, -0.4]], 1.7, 1.1, 1),
      root('root', [[-2.4, -2.6, 1.8], [-3, 1.4, 2.6], [-1.6, 4.6, 2.6], [0.6, 4.8, 1.8], [2, 2.4, 1.2], [2.2, -2.6, 1]], 1, 0.7, 2), root('root', [[-5, 4, 0.6], [-3.8, 8.4, -0.8], [0.4, 11, -0.6], [2.6, 9, -0.2], [3.6, 6.6, 0]], 0.9, 0.5, 3),
    ]
    : [
      root('root', [[0, -2.6, 0], [-1.4, 2.6, 0.5], [-0.4, 6.4, 0.4], [1.6, 9.4, 0.2], [1.2, 12.2, 0.6], [-0.6, 13, 0.8]], 2, 0.34, 1),
      root('root', [[1.6, -2.4, 0.6], [4, 1.6, 1.2], [4.4, 5, 1.8], [2.9, 7.2, 2.2], [1.9, 6.4, 2.4]], 1.3, 0.3, 2), root('root', [[-1.4, -2.4, -0.6], [-4.4, 1.2, -1], [-5.6, 4.6, -0.8], [-4.5, 7.4, -0.4], [-3.3, 7.4, 0]], 1.2, 0.3, 3),
    ],
  // Earth still on them at the foot, moss where they are thick, and pale at the ends, where they are new.
  paint: (q) => (q.d > 0 ? 0 : q.y < 0.9 + sin(q.x * 2) * 0.5 ? BARK[2] : vnoise(q.x * 0.7, q.y * 0.4, q.z * 0.7, 1021) > 0.66 && q.y < 7.4 ? moss(q, 0.12) : toneAt(GREY, lit(q, -0.26 + 0.34 * clamp01((q.y - 7.5) / 5) + 0.24 * (vnoise(q.x * 2.2, q.y * 0.4, q.z * 2.2, 1025) - 0.5), { base: 0.48, top: 0.2, fold: 0.34, mottle: 0.1 }))),
});
/** What is owed him, in a sack; and what is left of a sack. */
const sack = () => ({
  K: 1.7, box: [-5.4, 5.4, -5.2, 8, -5.4, 5.4], blend: 0.6, core: LINEN[0],
  shapes: [ell('sack', [0, -0.4, 0], [4.6, 4.5, 4.5]), ell('sack', [0, 4.6, 0], [1.5, 1.6, 1.5]), { tag: 'sack', hard: true, d: (x, y, z) => max(abs(hypot(x, z) - 1.2 - 0.5 * (y - 4.4)) - 0.5, 4.4 - y, y - 7 - 0.5 * sin(atan2(x, z) * 5)) }, hoop('cord', [0, 4.4, 0], 1.5, 0.45, 'y', { h: 1, hard: true }), slab('tag', [2.6, 2.6, 3.6], [1, 1.4, 0.3], 0.1, { rot: [-0.5, 0.5, 0] })],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'cord' ? WOOD[4] : q.tag === 'tag' ? (abs(q.y - 2.6) < 0.4 ? RED[3] : LINEN[5]) : vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 1023) > 0.7 ? SPONGE[3] : wool(LINEN, q, -0.08)),
});
/** One of his kind, as they are at first. */
const young = () => { const C = capOf({ c: [0, 7, 0], r: [4.6, 3.6, 4.6], droop: 0.5, up: 0.5, n: 12, thick: 0.8, wob: 0.16 }); return { K: 1.7, box: [-5.4, 5.4, -1, 11.4, -5.4, 5.4], blend: 0.6, core: FLESH[0], shapes: [ell('stem', [0, 1.8, 0], [2.3, 3, 2.3]), path('stem', [[0, 2, 0], [0, 7.6, 0]], 1.9, 1.5), ...C.shapes()], paint: (q) => (q.d > 0 ? 0 : q.tag === 'cap' ? toneAt(BROWN, lit(q, 0.2)) : q.tag === 'gill' ? SPONGE[3] : flesh(q, 0.06)) }; };

let form = null;
export function boleteForm() {
  return (form ||= joinForms([], BOLETE_U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['head', () => carveForm(head())], ['beard', () => carveForm(beard())], ['shelfR', () => carveForm(shelves(1)())], ['shelfL', () => carveForm(shelves(-1)())], ['lantern', () => carveForm(lantern())],
    ['armR', () => carveForm(arm()), { twin: 'armL' }], ['foreR', () => carveForm(fore()), { twin: 'foreL' }], ['handR', () => carveForm(hand(1)())], ['handL', () => carveForm(hand(-1)())], ['openL', () => carveForm(openL())],
    ['thighR', () => carveForm(thigh()), { twin: 'thighL' }], ['shinR', () => carveForm(shin()), { twin: 'shinL' }], ['footR', () => carveForm(foot()), { twin: 'footL' }],
    ['post', () => carveForm(post())], ['bell', () => carveForm(bell())], ['roll', () => carveForm(roll())], ['root0', () => carveForm(arch(0)())], ['root1', () => carveForm(arch(1)())], ['sack', () => carveForm(sack())], ['young', () => carveForm(young())],
  ]));
}
