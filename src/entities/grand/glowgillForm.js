import { carveForm, clamp01, ell, hoop, joinForms, loft, path, slab, toneAt, vnoise } from '../giantForm.js';
import { fist, lit, worked } from '../manForm.js';
import { BARK, FLESH, GILLS, IRON, LAMP, LEATHER, SHINE, VIOLET, WOOD, bark, brass, capC, capOf, gillC, iron, leather, moss, nub, root, shingles, sprout, wood } from './sporePaint.js';

/**
 * A Glowgill Lampbearer, carved in pieces. He came up in the dark, and too fast: as thin as a rake and bent over at the top, in a robe of bark and old gill that
 * has grown where it was put. His cap is a bell, pulled down over where his eyes are, and what light there is in him comes down out of it over his chin. Long
 * fingers; and a horn lantern on a crook. One unit is GLOW_U metres; +z is the way he faces. (How he goes about it: src/entities/grand/mobs/glowgill.js.)
 */
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
export const GLOW_U = 0.036;
export const GLOW_BONES = { hip: 27, waist: 1.2, neck: [0, 16, 2.4], shoulder: [4.5, 13.4, 0.9], arm: 10.6, grip: 11.4, wrist: 11.4, leg: [2.2, 0, 0], thigh: 12.4, shin: 12.4, sole: 2.2 };
const H = { hard: true };
const wrap = (v) => v - floor(v);
/** The skin of them that grow in the dark. */
const PALE = [0x2a2a3a, 0x4a4a62, 0x70708a, 0x9696ac, 0xb6b6c6, 0xd6d8e0];
const skin = (q, more = 0) => toneAt(PALE, lit(q, more + (vnoise(q.x * 1.6, q.y * 0.3, q.z * 1.6, 931) - 0.5) * 0.24, { base: 0.5, top: 0.22, front: 0.12, fold: 0.34, mottle: 0.08 }));

/* ------------------------------ his cap, and what can be seen under it ------------------------------ */

const bell = (t) => 0.66 * max(0, 1 - t ** 2.2) ** 0.55 + 0.34 * (1 - t) ** 3.6 + 0.05 * clamp01((t - 0.9) * 10) * clamp01((1 - t) * 30);
export const COWL = capOf({ c: [0, 5.2, 0.4], r: [9.4, 13, 9.6], droop: 1.4, up: 3.4, n: 26, thick: 0.8, wob: 0.6, bell, hang: 1.9, nick: (x, y, z) => 1.5 - hypot(x + 7.4, (y - 3.4) * 0.5, z - 3.4) });
const head = () => ({
  K: 2.1, box: [-9.8, 9.8, -4.6, 18.6, -9.4, 10.6], blend: 0.9, core: VIOLET[0],
  shapes: [
    // A long stalk of a neck, a chin, a nose that has nothing over it but dark.
    loft('skin', 'y', [[-4, 0, -1.2, 2.1, 2, 2], [-1, 0, -0.4, 2.2, 2.3, 2.2], [1, 0, 0.3, 2.9, 3.3, 2.7], [3.4, 0, 0.3, 3.3, 3.7, 3.1], [7, 0, 0, 3.1, 3.3, 3], [9, 0, 0, 2.4, 2.4, 2.4]]),
    ell('skin', [0, -1, 2.9], [1.5, 1.7, 1.3]), path('skin', [[0, 4.8, 3.6], [0, 3.6, 5], [0, 2.2, 5.3]], 0.75, 0.85), ell('skin', [-2.2, 2.2, 2.4], [1.1, 1, 1.1]), ell('skin', [2.2, 2.2, 2.4], [1.1, 1, 1.1]),
    ...COWL.shapes(),
    ...COWL.spots([[0.5, 0.5, 0.9], [-0.9, 0.62, 1.1], [1.9, 0.56, 1], [3, 0.6, 1.2], [-2, 0.5, 0.8], [0.1, 0.72, 0.8], [1.2, 0.74, 0.9], [-1.6, 0.74, 0.8], [2.5, 0.76, 0.7]], 'star'),
    ...sprout([4.2, 15, -3.4], [0.5, 1, -0.5], 2.6, 1.3), ...sprout([5.4, 12.6, -3.2], [1, 0.9, -0.4], 1.9, 1),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'star') return SHINE[2];
    if (tag === 'gill') return gillC(q, COWL, { hot: 0.9 });
    if (tag === 'sprout') return y > 15 ? VIOLET[5] : SHINE[3];
    if (tag === 'stem') return PALE[3];
    if (tag === 'cap') {
      // Dark at its crown and lighter down the flare of it, with a line of light in its ragged edge.
      const t = (y - 3) / 14.8;
      if (t < 0.02 && COWL.out(x, z) > 0.86) return SHINE[1];
      return capC(q, VIOLET, 0.24 - 0.34 * t + (abs(wrap((atan2(x, z) / (2 * PI)) * 26) - 0.5) < 0.1 && t < 0.5 ? -0.16 : 0));
    }
    // (The light falls on what is out from under it.)
    const near = clamp01((z - 1.5) / 3) * (q.nz > -0.2);
    if (abs(y - 0.5 - 0.1 * abs(x)) < 0.26 && abs(x) < 1.7 && z > 2.4) return 0x12121e;
    if (abs(y - 1.5) < 0.2 && abs(abs(x) - 1.9) < 0.5 && z > 2) return PALE[1];
    const c = skin(q, 0.1);
    return near > 0.5 && q.ny > 0.1 ? 0x88b0dc : c;
  },
});

/* ------------------------------ his robe: bark, and gill, and bark ------------------------------ */

const TRUNK = loft('under', 'y', [[-2, 0, 0, 4, 3.4, 3.2], [3, 0, -0.4, 3.9, 3.3, 3.4], [8, 0, -0.5, 4.5, 3.4, 4], [12, 0, 0.2, 4.6, 3, 4], [15, 0, 1.4, 3.2, 2.6, 3], [17.4, 0, 2, 2.3, 2.2, 2.2]]);
const COAT = shingles('bark', TRUNK, [[15.4, 5.6, 9], [11.4, 5.6, 10], [7.4, 5.4, 10], [3.6, 5.4, 11]], { seed: 1, lift: 1.1 });
const COLLAR = worked(hoop('frill', [0, 15.6, 1.6], 3.9, 0.7, 'y', { h: 1.7, hard: true }), (x, y, z) => 0.5 * sin(atan2(x, z - 1.6) * 12));
/** Every other row is old gill, in pleats, with a little of the blue still in it. */
const gillRow = (q, t, c, u) => (t > 0.9 ? VIOLET[4] : wrap(u * 5 + 0.5) < 0.34 ? GILLS[1] : toneAt(GILLS, lit(q, 0.1 - 0.3 * (t < 0.2) + 0.16 * (vnoise(c * 1.7, 2, 1, 939) - 0.5))));
/** Bark, each piece by its own light; its lower edge is worn pale, and some of it has moss on it. */
const slabC = (q, at) => {
  const [t, c, u, row] = at(q.x, q.y, q.z);
  if (row % 2) return gillRow(q, t, c, u);
  const own = vnoise(c * 2.3, row * 3.1, 5, 933);
  if (t > 0.86) return WOOD[3 + (own > 0.5)];
  if (own > 0.72 && t > 0.3 && vnoise(q.x, q.y, q.z, 935) > 0.42) return moss(q, 0.06);
  return bark(q, u * 9 + c * 3, q.y, (own - 0.5) * 0.34 + 0.08 - 0.16 * (t < 0.14));
};
const under = (q) => (wrap((atan2(q.x, q.z) / (2 * PI)) * 34) < 0.42 ? VIOLET[1] : toneAt(GILLS, lit(q, -0.08)));
const chest = () => ({
  K: 1.9, box: [-8, 8, -3.4, 18.4, -7.4, 7.4], blend: 0.5, core: BARK[0],
  shapes: [
    TRUNK, COAT.shape, COLLAR,
    // What has come up on his shoulders since.
    ...sprout([-4.6, 13.6, -1], [-0.5, 1, -0.2], 3, 1.6), ...sprout([-3.2, 14, -2.6], [-0.2, 1, -0.7], 2, 1.1), ...sprout([-5.6, 12.6, 0.8], [-1, 1, 0.5], 1.8, 0.9),
    // A strap across him, with wicks in it.
    { tag: 'strap', hard: true, d: (x, y, z) => max(abs(TRUNK.d(x, y, z) - 1.5) - 0.55, abs(x * 0.74 + (y - 6.4) * 0.66) - 0.95, 0.5 - y, y - 14, -z - 2) },
    ...[-2.2, 0, 2.2].map((t) => path('wick', [[t * 0.9, 6.8 - t, 5.2], [t * 0.9 + 0.5, 8.6 - t, 5.5]], 0.55, 0.45, H)),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    const { x, y, z, tag } = q;
    if (tag === 'bark') return slabC(q, COAT.at);
    if (tag === 'frill') return sin(atan2(x, z - 1.6) * 12) < -0.2 ? GILLS[1] : toneAt(GILLS, lit(q, 0.16));
    if (tag === 'sprout') return y > 15.6 || (y > 14 && x < -5.4) ? VIOLET[5] : SHINE[2];
    if (tag === 'stem') return PALE[3];
    if (tag === 'strap') return leather(q, 0.16);
    if (tag === 'wick') return y > 8.2 - x ? LAMP[2] : FLESH[3];
    return under(q);
  },
});
const hips = () => ({
  K: 1.8, box: [-6.4, 6.4, -7, 2.8, -5.6, 7], blend: 0.5, core: BARK[0],
  shapes: [
    loft('under', 'y', [[-4, 0, 0, 3.8, 3.1, 3], [0, 0, 0, 4.1, 3.3, 3.2], [2.4, 0, 0, 3.9, 3.2, 3.1]]),
    worked(hoop('rope', [0, 0.6, 0.1], 5, 0.8, 'y', { h: 1.6, hard: true }), (x, y, z) => 0.16 * sin(atan2(x, z) * 16 + y * 3)), path('rope', [[1, 0.2, 4.9], [1.8, -3, 5.6], [1.5, -6, 5.5]], 0.5, 0.42, H), nub('rope', [1.5, -6, 5.5], 0.75), path('rope', [[0.4, 0.2, 5], [-0.2, -2.4, 5.6], [0.2, -4.4, 5.5]], 0.48, 0.4, H),
    // A tinder-box, and a flask of oil.
    slab('box', [-3.4, -1.6, 4.1], [1.3, 1.1, 0.8], 0.25, { rot: [0, -0.5, 0] }), ell('flask', [4.4, -2, 2.6], [1.2, 1.5, 1.1], H), path('flask', [[4.4, -1, 2.6], [4.3, 0.6, 2.5]], 0.5, 0.5, H),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'rope' ? (wrap(atan2(q.x, q.z) * 4 + q.y * 0.7) < 0.3 ? WOOD[1] : WOOD[4]) : q.tag === 'box' ? brass(q, 0) : q.tag === 'flask' ? (q.y > 0 ? WOOD[3] : LAMP[1]) : under(q)),
});

/** And down to his ankles, every row of it longer. */
const HEM = -23.6;
const BELL = loft('under', 'y', [[HEM - 2, 0, 0.3, 7.4, 7, 7.4], [-15, 0, 0.1, 6.2, 5.7, 6], [-7, 0, 0, 5, 4.4, 4.4], [-1, 0, 0, 4.3, 3.5, 3.4], [1.6, 0, 0, 4.1, 3.3, 3.2]]);
const ragged = (x, z) => { const a = atan2(x, z); return HEM + 0.3 + 0.8 * sin(a * 7 + 1) + 1.5 * vnoise(a * 4, 0, 3, 937); };
const ROWS = shingles('bark', BELL, [[1, 7.4, 9], [-4.6, 7.6, 10], [-10.2, 7.6, 11], [-15.8, 7.4, 12]], { seed: 2, lift: 1.2, from: HEM - 0.2 });
const skirts = () => ({
  K: 1.6, box: [-9.8, 9.8, HEM - 0.8, 2, -9.8, 9.8], blend: 0.2, core: BARK[0],
  shapes: [{ tag: 'under', hard: true, d: (x, y, z) => max(abs(BELL.d(x, y, z) - 0.3 * sin(atan2(x, z) * 17)) - 0.5, ragged(x, z) - y, y - 1.3) }, ROWS.shape],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bark' ? slabC(q, ROWS.at) : q.y < ragged(q.x, q.z) + 0.9 ? VIOLET[3] : under(q)),
});

/* ------------------------------ arms, hands, feet ------------------------------ */

const arm = (s) => () => ({
  K: 2, box: [-3.6, 3.6, -11.6, 3.2, -3.6, 3.6], blend: 0.5, core: PALE[0],
  shapes: [loft('skin', 'y', [[-11, 0, 0, 1.05, 1.1, 1.05], [-5, 0, 0, 1.2, 1.3, 1.2], [0.6, 0, 0, 1.5, 1.6, 1.5]]), ...[[1.8, 4, 2.4, 0.3], [-1, 4, 2.1, 1.6], [-3.6, 4.2, 1.8, 0.8]].map(([y, l, r, a]) => worked({ tag: 'bark', hard: true, d: (x, v, z) => max(abs(hypot(x, z) - r - 0.16 * (y - v) + 0.5 * clamp01(v - y + 1.6)) - 0.42, v - y, y - l + 1.1 * abs(sin(atan2(x, z) * 1.5 + a)) - v) }, () => 0))],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'bark' ? bark(q, atan2(q.x, q.z) * 4 + q.y * 0.2, q.y, 0.12 * s * sin(q.y)) : skin(q)),
});
const fore = () => ({
  K: 2.1, box: [-2.4, 2.4, -12, 2, -2.4, 2.4], blend: 0.5, core: PALE[0],
  shapes: [loft('skin', 'y', [[-11.4, 0, 0, 0.9, 0.95, 0.95], [-7, 0, 0, 1.05, 1.1, 1.1], [-2.4, 0, 0, 1.3, 1.4, 1.35], [0.9, 0, 0, 1.25, 1.35, 1.3]]), ...[-4, -5.4, -6.8, -8.2].map((y, i) => hoop('wrap', [0, y, 0], 1.12 - 0.05 * i, 0.42, 'y', { h: 1, hard: true })), path('wrap', [[0.7, -8.4, 0.9], [1.3, -10, 1.3], [1.2, -11.4, 1.6]], 0.3, 0.2, H)],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'wrap' ? toneAt(GILLS, lit(q, 0)) : skin(q)),
});
/** Fingers longer than the rest of it; and one with a little light at the end of it, where it has been in the lamp. */
const open = (s) => [
  path('skin', [[0, 1.4, 0], [0, -0.6, 0]], 0.85, 0.95), slab('skin', [0, -1, 0.05], [0.6, 1.2, 1.2], 0.5),
  ...[-1, -0.35, 0.32, 0.96].map((z, i) => path('finger', [[0, -1.9, z], [-s * -0.25, -3.8 + 0.2 * abs(i - 1.5), z * 1.5], [-s * 0.5, -6.1 + 0.5 * abs(i - 1.5), z * 1.5]], 0.42, 0.26, H)), path('finger', [[0, -0.4, 1], [-s * 0.5, -1.8, 2], [-s * 0.9, -3.4, 2.1]], 0.44, 0.28, H),
];
const hand = (s) => () => ({ K: 2.4, box: [-2.6, 2.6, -7.2, 2.3, -3, 3], blend: 0.5, core: PALE[0], shapes: s < 0 ? open(s) : fist(s, 1).map((f) => (f.tag === 'finger' ? f : { ...f, tag: 'skin' })), paint: (q) => (q.d > 0 ? 0 : s < 0 && q.y < -4.9 ? SHINE[2] : skin(q, q.tag === 'finger' ? 0.16 : 0.02)) });
const thigh = () => ({ K: 1.5, box: [-3, 3, -13.4, 2.4, -3, 3], blend: 0.6, core: PALE[0], shapes: [loft('skin', 'y', [[-12.6, 0, 0, 1.3, 1.4, 1.3], [-6, 0, 0, 1.6, 1.7, 1.6], [1.4, 0, 0, 1.9, 2, 1.9]])], paint: (q) => (q.d > 0 ? 0 : q.y > -7 ? under(q) : skin(q, -0.1)) });
const shin = () => ({ K: 1.7, box: [-2.8, 2.8, -13.2, 2, -2.8, 2.8], blend: 0.6, core: PALE[0], shapes: [loft('skin', 'y', [[-12.4, 0, 0, 1, 1, 1.1], [-5, 0, 0, 1.25, 1.2, 1.4], [0.8, 0, 0, 1.3, 1.5, 1.3]]), ...[-8, -9.3, -10.6].map((y) => hoop('wrap', [0, y, 0], 1.1, 0.42, 'y', { h: 0.9, hard: true }))], paint: (q) => (q.d > 0 ? 0 : q.tag === 'wrap' ? toneAt(GILLS, lit(q, -0.06)) : skin(q, -0.06)) });
/** Feet like roots: he was not meant to take them up. */
const foot = () => ({
  K: 2, box: [-3.8, 3.8, -2.3, 1.8, -3.2, 6.6], blend: 0.7, core: PALE[0],
  shapes: [path('skin', [[0, 1.4, 0], [0, -0.8, 0.2]], 1.15, 1.5), ...[[-0.5, 5.4], [0.05, 6], [0.55, 5]].map(([a, l], i) => root('skin', [[0, -0.7, 0.4], [sin(a) * l * 0.55, -0.9, cos(a) * l * 0.55], [sin(a) * l, -1.75, cos(a) * l]], 1, 0.42, i)), root('skin', [[0, -0.7, 0], [0.2, -1.1, -1.6], [0, -1.8, -2.7]], 0.95, 0.4, 4)],
  paint: (q) => (q.d > 0 ? 0 : q.y < -1.3 ? BARK[2] : skin(q, -0.04)),
});

/* ------------------------------ the crook and the lamp on it ------------------------------ */

/** His crook, by where his fist is on it: its foot, its top, and where the lamp hangs. And how far down the lamp goes from that, and where its light is. */
export const CROOK = { butt: -21, top: 30.4, hook: [0, 26.4, 8.6] };
export const LAMPS = { low: -9.4, light: -5.6 };
const crook = () => ({
  K: 1.9, box: [-2, 2, CROOK.butt - 1, 32, -3.6, 10.6], blend: 0.2, core: WOOD[0],
  shapes: [
    root('wood', [[0, CROOK.butt, 0.3], [0, -10, -0.4], [0, 4, 0.2], [0, 16, -0.5], [0, 24, -0.6]], 0.95, 0.9, 1), root('wood', [[0, 23, -0.6], [0, 28, 0.2], [0, 30.2, 3.4], [0, 29.2, 7], [0, 26.8, 8.6], [0, 25.6, 7.6]], 0.9, 0.6, 2),
    nub('iron', [0, CROOK.butt + 0.3, 0.3], [1.15, 1.2, 1.15]), ...[-2.4, 3].map((y) => hoop('wrap', [0, y, 0], 0.95, 0.4, 'y', { h: 1.6, hard: true })),
    // Shelves of small fungus up the back of it.
    ...[[14, -1.3, 1.5], [17, -1.5, 1.9], [20.4, -1.6, 1.4]].map(([y, z, r]) => ({ tag: 'shelf', hard: true, d: (x, v, w) => max(hypot(x, w - z) - r, abs(v - y - 0.14 * (z - w)) - 0.5, w - z - 0.7) })),
  ],
  paint(q) {
    if (q.d > 0) return 0;
    if (q.tag === 'iron') return iron(q);
    if (q.tag === 'wrap') return wrap(q.y * 1.1) < 0.3 ? LEATHER[1] : leather(q, 0.14);
    if (q.tag === 'shelf') return q.ny < -0.2 ? SHINE[1] : hypot(q.x, q.z + 1.5) > 1.1 ? VIOLET[5] : VIOLET[3];
    return wood(q, q.x + q.z, q.y, 0.04, BARK);
  },
});
/** A lamp of horn in a cage of black iron, with a cap of its own; what is in it is not a candle. It hangs from where it is hung. */
const lamp = () => ({
  K: 2.2, box: [-4, 4, LAMPS.low - 1, 1.4, -4, 4], blend: 0.3, core: IRON[0],
  shapes: [
    hoop('iron', [0, 0, 0], 0.85, 0.3, 'x', H), path('iron', [[0, -0.8, 0], [0, -2, 0]], 0.3, 0.3, H),
    { tag: 'roof', hard: true, d: (x, y, z) => max(hypot(x, z) - 3.3 * clamp01((-1.3 - y) / 2) - 0.3, y + 1.3, -3.5 - y) * 0.8 },
    { tag: 'pane', hard: true, d: (x, y, z) => max(hypot(x, z) - 2.2 - 0.25 * sin((y + 3.4) * 0.6), abs(y + 5.8) - 2.5) },
    ...[0, 1, 2, 3].map((i) => path('iron', [[2.6 * sin(i * PI / 2 + 0.78), -3.2, 2.6 * cos(i * PI / 2 + 0.78)], [2.7 * sin(i * PI / 2 + 0.78), -8.4, 2.7 * cos(i * PI / 2 + 0.78)]], 0.36, 0.36, H)),
    hoop('iron', [0, -5.8, 0], 2.55, 0.3, 'y', H), { tag: 'iron', hard: true, d: (x, y, z) => max(hypot(x, z) - 2.9, abs(y + 8.7) - 0.55) }, nub('iron', [0, LAMPS.low, 0], 0.6),
  ],
  paint: (q) => (q.d > 0 ? 0 : q.tag === 'pane' ? SHINE[min(4, 2 + floor(2.6 * clamp01(1 - abs(q.y + 5.8) / 2.6)))] : q.tag === 'roof' ? (q.y < -2.9 ? IRON[1] : capC(q, VIOLET, 0.1)) : iron(q, 0.04)),
});
/** What he sends: a ball of it, with a skin that has come open. */
export const BALL = 3.4;
const ball = () => ({
  K: 2, box: [-BALL - 0.8, BALL + 0.8, -BALL - 0.8, BALL + 0.8, -BALL - 0.8, BALL + 0.8], blend: 0.2, core: SHINE[2],
  shapes: [{ tag: 'ball', hard: true, d: (x, y, z) => hypot(x, y, z) - BALL + 0.9 * (vnoise(x * 0.7, y * 0.7, z * 0.7, 941) - 0.5) }],
  paint: (q) => (q.d > 0 ? 0 : SHINE[1 + floor(3.9 * clamp01(vnoise(q.x * 0.6, q.y * 0.6, q.z * 0.6, 943) * 1.3 - 0.15))]),
});

export const GLOW_AT = { lamp: CROOK.hook };
let form = null;
export function glowgillForm() {
  return (form ||= joinForms([], GLOW_U, [
    ['chest', () => carveForm(chest())], ['hips', () => carveForm(hips())], ['skirts', () => carveForm(skirts())], ['head', () => carveForm(head())],
    ['armR', () => carveForm(arm(1)())], ['armL', () => carveForm(arm(-1)())], ['foreR', () => carveForm(fore()), { twin: 'foreL' }], ['handR', () => carveForm(hand(1)())], ['handL', () => carveForm(hand(-1)())],
    ['thighR', () => carveForm(thigh()), { twin: 'thighL' }], ['shinR', () => carveForm(shin()), { twin: 'shinL' }], ['footR', () => carveForm(foot()), { twin: 'footL' }],
    ['crook', () => carveForm(crook())], ['lamp', () => carveForm(lamp())], ['ball', () => carveForm(ball())],
  ]));
}
